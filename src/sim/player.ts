// Contrôleur du héros : déplacement, tampon d'entrées, combos, garde, roulade, dash, saut, nage, visée et verrouillage.
import type { Aim } from './api';
import { busy, cancelAct, cannot, cooldown, haste, hurt, PARRY, proc, spend, stunned, use } from './combat';
import { approach, clamp, DEG, flat, TAU, turn, vec, wrap, yawTo } from './math';
import { toggleMount } from './mounts';
import { findAbility, type Act } from './stats';
import type { AbilityDef, ActionSlot, Intent, Vec3 } from './types';
import type { Sim } from './sim';

export const RUN = 7, SPRINT = 9.5, GRAVITY = 22;
const JUMP = 8, ROLL_TIME = 0.55, ROLL_IFRAMES = 0.32, ROLL_COST = 25, DASH_DIST = 7, DASH_SPEED = 38, BUFFER = 0.2, COYOTE = 0.1;
/** durée de vie d'un appui trop précoce : un coup ou un sort attend la fin du geste en cours ; une esquive ou un saut, moins, pour ne pas partir par surprise */
const ATTEND = 0.5, ATTEND_FUITE = 0.3;
const FUITES: ReadonlySet<ActionSlot> = new Set<ActionSlot>(['roulade', 'dash', 'saut']);
const STEEP = Math.tan(48 * DEG);
const pseudo = (id: string, name: string, desc: string, o: Partial<AbilityDef> = {}): AbilityDef =>
  ({ id, name, desc, icon: 'ui/' + id, school: 'physique', level: 1, cd: 0, lock: 0, range: 0, target: 'aucune', anim: 'roulade', actions: [], ...o });
export const ROLL = pseudo('roulade', 'Roulade', 'Esquive : 0,32 s d’invulnérabilité pour 25 d’endurance.');
export const DASH = pseudo('dash', 'Dash', 'File sur 7 m. Deux charges.', { cd: 5, charges: 2, anim: 'dash' });

export class Ctl {
  buf: ActionSlot | null = null; suite: ActionSlot | null = null; bufUntil = 0;   // appui en attente, puis le suivant
  combo = 0; comboUntil = 0;
  chargeAt = 0;                         // > 0 : attaque lourde en cours de charge depuis cet instant
  rollUntil = 0; rollX = 0; rollZ = 0;
  coyote = 0; airDash = false; softFall = false; slideX = 0; slideZ = 0; sliding = false; swimming = false;
  lungeUntil = 0; lungeX = 0; lungeZ = 0;
  regenAt = 0; refusAt = 0; refusWhy = '';
  graceUntil = 0;                       // après un gros coup, le suivant ne porte pas
  // monture : allure et inertie (mounts.ts)
  mount: 'cheval' | 'dragon' | null = null; speed = 0; drift = 0; mountAt = 0; airborne = false;
}

export function refuse(s: Sim, why: string) {
  const c = s.ctl;
  if (why === c.refusWhy && s.time < c.refusAt) return;
  c.refusWhy = why; c.refusAt = s.time + 0.6;
  s.emit({ t: 'refus', why });
}

// ───────────── Visée
/** Meilleure cible devant : l'angle compte plus que la distance, la cible en cours est favorisée. */
export function bestTarget(s: Sim, a: Act, yaw: number, range: number, coneDeg: number): Act | null {
  let best: Act | null = null, score = Infinity;
  for (const t of s.query(a.pos.x, a.pos.z, range)) {
    if (!s.hostile(a, t) || t.stealth || t.invul) continue;
    const d = s.dist(a, t); if (d > range) continue;
    const off = Math.abs(wrap(yawTo(a.pos, t.pos) - yaw)) / DEG;
    if (off > coneDeg && d > 1.2) continue;
    const v = off / coneDeg + (d / range) * 0.8 - (t.id === s.softTargetId ? 0.15 : 0) + (t.def?.inerte ? 1 : 0);
    if (v < score && s.sees(a, t)) { score = v; best = t; }
  }
  s.free();
  return best;
}

const moving = (it: Intent) => it.mx * it.mx + it.mz * it.mz > 0.01;
const moveYaw = (it: Intent) => Math.atan2(it.mx, it.mz);
const isMelee = (ab: AbilityDef) => ab.range <= 7;

/** Point du sol sous le réticule : la caméra tourne autour de la tête, son axe passe donc par elle. */
export function aimGround(s: Sim, range: number): Vec3 {
  const it = s.intent, p = s.player.pos, cp = Math.cos(it.aimPitch), dx = Math.sin(it.aimYaw) * cp, dz = Math.cos(it.aimYaw) * cp, dy = Math.sin(it.aimPitch);
  let x = p.x, z = p.z, y = p.y + 1.7;
  for (let d = 0; d < range; d += 0.75) { x += dx * 0.75; z += dz * 0.75; y += dy * 0.75; if (y <= s.space.heightAt(x, z)) break; }
  return s.groundAt(x, z);
}

export function playerAim(s: Sim, ab: AbilityDef): Aim {
  const a = s.player, it = s.intent, melee = isMelee(ab), dir = melee && moving(it) ? moveYaw(it) : it.aimYaw;
  let t = s.lockId ? (s.actors.get(s.lockId) as Act | undefined) ?? null : null;
  if (!t || t.dead) {
    if (ab.target === 'visee') {
      const p = aimGround(s, ab.range);                                // le sort vise le sol, et s'accroche à l'ennemi tout proche du point ou placé sous le réticule
      let near: Act | null = null;
      for (const o of s.query(p.x, p.z, 2.5)) if (s.hostile(a, o) && !o.stealth) { near = o; break; }
      s.free();
      if (!near) { near = bestTarget(s, a, it.aimYaw, ab.range, 8); if (near && flat(a.pos, near.pos) > flat(a.pos, p)) near = null; }
      return { yaw: yawTo(a.pos, near ? near.pos : p), point: near ? vec(near.pos) : p, targetId: near?.id ?? 0 };
    }
    t = melee ? bestTarget(s, a, dir, Math.max(ab.range + 2.2, 4.5), 105) : bestTarget(s, a, dir, ab.range, ab.target === 'ennemi' ? 60 : 16);
    if (!t && ab.target === 'ennemi') t = bestTarget(s, a, dir, ab.range, 180);
  }
  if (t) return { yaw: yawTo(a.pos, t.pos), targetId: t.id, point: vec(t.pos) };
  return { yaw: dir, pitch: melee ? 0 : it.aimPitch, targetId: 0 };
}

function lock(s: Sim) {
  if (s.lockId) { s.lockId = 0; return; }
  const t = bestTarget(s, s.player, s.intent.aimYaw, 35, 70);
  if (t) s.lockId = t.id; else refuse(s, 'Aucune cible');
}
/** side = 1 : à gauche (yaw croissant), -1 : à droite */
function cycle(s: Sim, side: 1 | -1) {
  const a = s.player, cur = s.actors.get(s.lockId || s.softTargetId), from = cur ? yawTo(a.pos, cur.pos) : s.intent.aimYaw;
  let best = 0, bd = Infinity;
  for (const t of s.query(a.pos.x, a.pos.z, 35)) {
    if (t.id === cur?.id || !s.hostile(a, t) || t.stealth) continue;
    let d = wrap(yawTo(a.pos, t.pos) - from) * side;
    if (d <= 0) d += TAU;                                                // tour complet : la suivante peut être dans le dos
    if (d < bd && s.sees(a, t)) { bd = d; best = t.id; }
  }
  s.free();
  if (best) s.lockId = best;
}
function stepTargets(s: Sim) {
  const a = s.player;
  if (s.lockId) {
    const t = s.actors.get(s.lockId) as Act | undefined;
    if (!t || t.dead || t.stealth || s.dist(a, t) > 45) s.lockId = t?.dead && a.combatUntil > s.time ? bestTarget(s, a, s.intent.aimYaw, 20, 180)?.id ?? 0 : 0;
  }
  if (s.tick % 4 === 0) {
    const w = s.weapon, melee = !w.ranged, it = s.intent, dir = melee && moving(it) ? moveYaw(it) : it.aimYaw;
    s.softTargetId = s.lockId || (bestTarget(s, a, dir, melee ? 8 : 32, melee ? 100 : 20)?.id ?? 0);
  }
}

// ───────────── Capacités
const BAR: Partial<Record<ActionSlot, number>> = { s1: 0, s2: 1, s3: 2, s4: 3 };
export function slotAbility(s: Sim, slot: ActionSlot): AbilityDef | null {
  const a = s.player, w = s.weapon, c = s.ctl;
  if (slot === 'leger') return s.resolve(a, w.light[s.time < c.comboUntil ? c.combo : 0].id);
  if (slot === 'lourd') return s.resolve(a, w.heavy.id);
  if (slot === 'art') return s.resolve(a, w.art.id);
  if (slot === 'ult') return s.resolve(a, s.cls.ult.id);
  if (slot === 'roulade') return ROLL;
  if (slot === 'dash') return DASH;
  const i = BAR[slot], id = i === undefined ? '' : s.state.bar[i];
  return id && findAbility(s, a, id) ? s.resolve(a, id) : null;
}
export const locked = (s: Sim, ab: AbilityDef) => ab.level > s.state.level && !s.player.mods!.unlocked.has(ab.id);

/** File de deux appuis. Une esquive passe devant et vide la file ; un sort remplace un coup léger en attente ; marteler la même touche ne l'empile pas. */
function retient(s: Sim, k: ActionSlot) {
  const c = s.ctl;
  if (c.buf && c.buf !== k && c.buf !== 'leger' && !FUITES.has(k)) { c.suite = k; return; }
  if (c.buf !== k) { c.buf = k; c.suite = null; }
  c.bufUntil = s.time + (FUITES.has(k) ? ATTEND_FUITE : ATTEND);
}
/** Tente l'action. Faux = pas encore possible, on la garde en mémoire. */
function attempt(s: Sim, slot: ActionSlot): boolean {
  const a = s.player, c = s.ctl;
  if (slot === 'roulade') return roll(s);
  if (slot === 'dash') return dash(s);
  if (slot === 'saut') return jump(s);
  if (s.time < c.rollUntil - 0.1 || a.elan || (c.chargeAt && (slot === 'leger' || slot === 'lourd'))) return false;   // un sort prend la place d'une charge
  if (c.swimming) { refuse(s, 'Impossible en nageant'); return true; }
  if (slot === 'lourd') return heavy(s);
  const ab = slotAbility(s, slot);
  if (!ab) { refuse(s, 'Aucun sort dans cette case'); return true; }
  if (locked(s, ab)) { refuse(s, `Se débloque au niveau ${ab.level}`); return true; }
  return perform(s, ab, slot === 'leger');
}

export function perform(s: Sim, ab: AbilityDef, light: boolean): boolean {
  const a = s.player, c = s.ctl, aim = playerAim(s, ab), why = cannot(s, a, ab, aim);
  if (why === 'Occupé') return false;
  if (why === 'Étourdi') { refuse(s, why); return false; }              // retenu : part dès la fin de l'étourdissement s'il est bref
  if (why === 'Pas encore prêt' && cooldown(s, a, ab).ready - s.time < BUFFER) return false;
  if (why) { refuse(s, why); return true; }
  if (light) {
    const n = s.weapon.light.length, i = s.time < c.comboUntil ? c.combo : 0;
    c.combo = (i + 1) % n;
    a.parryUntil = s.time + PARRY;
  }
  a.blocking = false; c.chargeAt = 0;
  use(s, a, ab, aim);
  if (light) c.comboUntil = a.busyUntil + 0.6;
  // pas d'accroche : comble jusqu'à 2,5 m pour que le coup porte
  if (isMelee(ab) && ab.range > 0 && !a.root && !ab.cast && !ab.actions.some(x => x.t === 'elan' || x.t === 'teleporte')) {
    const t = aim.targetId ? s.actors.get(aim.targetId) : undefined, gap = t ? s.dist(a, t) - ab.range * 0.5 : light && moving(s.intent) ? 0.6 : 0;
    if (gap > 0.05) { const v = Math.min(gap, 2.5) / 0.12; c.lungeX = Math.sin(aim.yaw) * v; c.lungeZ = Math.cos(aim.yaw) * v; c.lungeUntil = s.time + 0.12; }
  }
  return true;
}

/** Lourde : appui bref = coup, maintien = charge (ou garde avec un bouclier). */
function heavy(s: Sim): boolean {
  const a = s.player, c = s.ctl, held = s.intent.held.has('lourd');
  if (busy(s, a)) return false;
  if (!held) return perform(s, s.resolve(a, s.weapon.heavy.id), false);
  if (s.state.equip.gauche?.offhand === 'bouclier' && a.stamina > 5) { a.blocking = true; a.blockAt = s.time; s.playAnim(a, 'bloque', 60); return true; }
  c.chargeAt = s.time; s.playAnim(a, 'charge', s.weapon.chargeTime);
  return true;
}
function stepHeavy(s: Sim) {
  const a = s.player, c = s.ctl, held = s.intent.held.has('lourd');
  if (a.blocking && !held) {
    a.blocking = false;
    if (s.time - a.blockAt < 0.2) perform(s, s.resolve(a, s.weapon.heavy.id), false); else s.playAnim(a, 'bloque', 0);
  }
  if (c.chargeAt && (!held || s.time - c.chargeAt > s.weapon.chargeTime + 1)) {
    const full = s.time - c.chargeAt >= s.weapon.chargeTime / haste(a);
    c.chargeAt = 0;
    perform(s, s.resolve(a, (full ? s.weapon.heavyCharged : s.weapon.heavy).id), false);
  }
}
/** interruption propre au joueur : efface aussi charge, garde et élan d'accroche */
export function dropAction(s: Sim) { const c = s.ctl; cancelAct(s, s.player); c.chargeAt = 0; c.lungeUntil = 0; s.player.blocking = false; }

function dodgeDir(s: Sim): number { return moving(s.intent) ? moveYaw(s.intent) : s.player.yaw; }
function roll(s: Sim): boolean {
  const a = s.player, c = s.ctl;
  if (stunned(s, a)) { refuse(s, 'Étourdi'); return false; }
  if (a.root) { refuse(s, 'Enraciné'); return true; }
  if (c.swimming) { refuse(s, 'Impossible en nageant'); return true; }
  if (s.time < c.rollUntil - 0.08 || a.elan || (!a.onGround && s.time > c.coyote)) return false;
  if (a.stamina < ROLL_COST) { refuse(s, 'Endurance insuffisante'); return true; }
  dropAction(s);
  a.stamina -= ROLL_COST; staminaUsed(s);
  const y = dodgeDir(s);
  c.rollX = Math.sin(y); c.rollZ = Math.cos(y); c.rollUntil = s.time + ROLL_TIME;
  a.yaw = y; a.iframeUntil = s.time + ROLL_IFRAMES; a.dodgeAt = s.time;
  s.playAnim(a, 'roulade', ROLL_TIME);
  s.emit({ t: 'roulade', id: a.id });
  proc(s, 'roulade', null, null);
  return true;
}
function dash(s: Sim): boolean {
  const a = s.player, c = s.ctl;
  if (stunned(s, a)) { refuse(s, 'Étourdi'); return false; }
  if (a.root) { refuse(s, 'Enraciné'); return true; }
  if (c.swimming) { refuse(s, 'Impossible en nageant'); return true; }
  if (a.elan) return false;
  if (!a.onGround && c.airDash) { refuse(s, 'Un seul dash en l’air'); return true; }
  const cd = cooldown(s, a, DASH);
  if (cd.charges < 1) { if (cd.ready - s.time < BUFFER) return false; refuse(s, 'Dash pas encore prêt'); return true; }
  dropAction(s); spend(s, a, DASH);
  const y = dodgeDir(s), dur = DASH_DIST / DASH_SPEED;
  c.rollUntil = 0; c.airDash = !a.onGround;
  a.elan = { x: Math.sin(y), z: Math.cos(y), left: DASH_DIST, speed: DASH_SPEED, ctx: null, hit: null, r: 0, done: [], mul: 1, targetId: 0 };
  a.yaw = y; a.vel.y = 0; a.iframeUntil = Math.max(a.iframeUntil, s.time + dur + 0.02); a.dodgeAt = s.time;
  s.playAnim(a, 'dash', dur + 0.08);
  s.emit({ t: 'dash', id: a.id });
  proc(s, 'dash', null, null);
  return true;
}
function jump(s: Sim): boolean {
  const a = s.player, c = s.ctl;
  if (busy(s, a) || a.root || c.sliding || s.time < c.rollUntil || a.elan) return false;
  if (!a.onGround && s.time > c.coyote) return false;
  a.onGround = false; c.coyote = 0; a.vel.y = c.swimming ? JUMP * 0.75 : JUMP; c.swimming = false; c.chargeAt = 0; a.blocking = false;
  s.emit({ t: 'saut', id: a.id });
  return true;
}
export function staminaUsed(s: Sim) { s.ctl.regenAt = s.time + 0.6; }

// ───────────── Un pas
export function stepPlayer(s: Sim, dt: number) {
  const a = s.player, c = s.ctl, it = s.intent;
  stepTargets(s);
  if (a.dead) { c.buf = c.suite = null; fall(s, a, dt); return; }
  if (it.pressed.size) for (const p of it.pressed) {
    if (p === 'verrou') lock(s);
    else if (p === 'cibleG') cycle(s, 1);
    else if (p === 'cibleD') cycle(s, -1);
    else if (p === 'interagir') s.interact();
    else if (p === 'potion') s.potion();
    else if (p === 'monture') toggleMount(s);
    else retient(s, p);
  }
  if (c.mount) return;                                                   // la suite appartient à mounts.ts
  const stun = stunned(s, a);
  if (stun && (c.chargeAt || a.blocking)) { c.chargeAt = 0; a.blocking = false; }
  if (!stun) stepHeavy(s);
  if (!c.buf && it.held.has('leger') && !busy(s, a)) { c.buf = 'leger'; c.bufUntil = s.time; }   // clic maintenu : le combo continue
  if (c.buf && (attempt(s, c.buf) || s.time >= c.bufUntil)) { c.buf = c.suite; c.suite = null; c.bufUntil = s.time + ATTEND; }

  const max = a.stats.endurance;
  const sprint = it.sprint && moving(it) && !busy(s, a) && !a.blocking && !c.chargeAt && !stun && (a.combatUntil < s.time || a.stamina > 0);
  if (sprint && a.combatUntil > s.time) { a.stamina = Math.max(0, a.stamina - 11 * dt); staminaUsed(s); }
  else if (s.time >= c.regenAt) a.stamina = Math.min(max, a.stamina + 28 * (a.blocking ? 0.35 : 1) * dt);
  if (a.stamina > max) a.stamina = max;
  drive(s, a, dt, sprint, stun);
}

function drive(s: Sim, a: Act, dt: number, sprint: boolean, stun: boolean) {
  const c = s.ctl, it = s.intent, v = a.vel, x0 = a.pos.x, z0 = a.pos.z;
  let mx = it.mx, mz = it.mz;
  const m = Math.hypot(mx, mz);
  if (m > 1) { mx /= m; mz /= m; }
  let top = (sprint ? SPRINT : RUN) * a.speedMul;
  if (c.chargeAt || a.blocking) top *= 0.5; else if (busy(s, a)) top *= a.moveMul;
  if (c.swimming) top = (sprint ? 5.6 : 4.4) * a.speedMul;
  if (a.fear && !a.stun) { mx = Math.sin(a.fearYaw); mz = Math.cos(a.fearYaw); top = 4.5; } else if (stun || a.root) mx = mz = 0;

  if (s.time < c.rollUntil) {                                            // roulade : vive au départ, amortie à la fin
    const k = 1 - (c.rollUntil - s.time) / ROLL_TIME, sp = (11.5 - 6 * k) * Math.max(0.8, a.speedMul);
    v.x = c.rollX * sp; v.z = c.rollZ * sp;
  } else if (!a.elan) {
    const wx = mx * top, wz = mz * top, dx = wx - v.x, dz = wz - v.z, need = Math.hypot(dx, dz);
    if (a.onGround || c.swimming) {
      const acc = (RUN / (c.swimming ? 0.25 : 0.08)) * dt;               // pleine vitesse en 0,08 s
      if (v.x * wx + v.z * wz < 0) { v.x = wx * 0.5; v.z = wz * 0.5; }   // demi-tour : aucun glissement
      else if (need <= acc) { v.x = wx; v.z = wz; }
      else { v.x += (dx / need) * acc; v.z += (dz / need) * acc; }
    } else if (need > 0) { const acc = Math.min(need, 30 * dt); v.x += (dx / need) * acc; v.z += (dz / need) * acc; }
  }
  let ax = v.x + a.kx, az = v.z + a.kz;
  if (s.time < c.lungeUntil && !stun) { ax += c.lungeX; az += c.lungeZ; }
  slopes(s, a, dt);
  if (c.sliding) { ax = ax * 0.25 + c.slideX; az = az * 0.25 + c.slideZ; }
  if (!a.elan) s.slide(a, ax * dt, az * dt, c.swimming ? 1.9 : 0.6);      // un nageur se hisse sur une berge basse
  fall(s, a, dt);

  // orientation
  const aimT = s.actors.get(a.cast?.targetId || s.lockId), h = Math.hypot(v.x, v.z);
  if (s.time < c.rollUntil || a.elan || stun) { /* gardée */ }
  else if (a.cast) { /* tournée par stepCast */ }
  else if (busy(s, a)) { const t = s.actors.get(s.lockId || s.softTargetId); if (t && s.weapon && !t.dead && s.dist(a, t) < 6) a.yaw = turn(a.yaw, yawTo(a.pos, t.pos), 5 * dt); }
  else if (c.chargeAt || a.blocking) { const t = aimT ?? s.actors.get(s.softTargetId); a.yaw = turn(a.yaw, t && !t.dead ? yawTo(a.pos, t.pos) : it.aimYaw, 14 * dt); }
  else if (aimT && !aimT.dead && !sprint) a.yaw = turn(a.yaw, yawTo(a.pos, aimT.pos), 16 * dt);
  else if (h > 0.4 && (mx || mz)) a.yaw = turn(a.yaw, Math.atan2(mx, mz), 18 * dt);

  const real = Math.hypot(a.pos.x - x0, a.pos.z - z0) / dt;
  a.loco = c.swimming ? 'nage' : !a.onGround ? (v.y > 0 ? 'saut' : 'chute') : real < 0.4 || h < 0.4 ? 'repos' : h < 3.4 ? 'marche' : sprint && h > RUN ? 'sprint' : 'course';
  if (a.onGround && !c.swimming && real > 0.5 && s.time >= c.rollUntil) { a.stride += real * dt; if (a.stride > (h > 3.4 ? 2.1 : 1.1)) { a.stride = 0; s.emit({ t: 'pas', id: a.id }); } }
}

/** Pente au-delà de 48° : on glisse vers le bas. */
function slopes(s: Sim, a: Act, dt: number) {
  const c = s.ctl;
  c.sliding = false;
  if (a.onGround && !c.swimming) {
    const sp = s.space, e = 0.45, gx = (sp.heightAt(a.pos.x + e, a.pos.z) - sp.heightAt(a.pos.x - e, a.pos.z)) / (2 * e), gz = (sp.heightAt(a.pos.x, a.pos.z + e) - sp.heightAt(a.pos.x, a.pos.z - e)) / (2 * e);
    const g = Math.hypot(gx, gz);
    // au bord d'une falaise, le sol est plat côté montagne : on ne glisse pas
    if (g > STEEP && g < 12 && sp.heightAt(a.pos.x + (gx / g) * e, a.pos.z + (gz / g) * e) - a.pos.y > STEEP * e * 0.5) {
      c.sliding = true;
      c.slideX = clamp(c.slideX - (gx / g) * 16 * dt, -11, 11); c.slideZ = clamp(c.slideZ - (gz / g) * 16 * dt, -11, 11);
      return;
    }
  }
  c.slideX = approach(c.slideX, 0, 40 * dt); c.slideZ = approach(c.slideZ, 0, 40 * dt);
}

/** Gravité, sol, eau, chute. */
function fall(s: Sim, a: Act, dt: number) {
  const c = s.ctl, p = a.pos, v = a.vel, g = s.space.heightAt(p.x, p.z), w = s.space.waterAt(p.x, p.z);
  if (w - g > 1.3 && p.y <= w - 0.9 && v.y <= 0.01) {                    // nage : flotte, épaules hors de l'eau
    if (!c.swimming) { c.swimming = true; if (v.y < -6) s.emit({ t: 'atterrit', id: a.id, force: 1 }); if (!a.dead) dropAction(s); }
    v.y = 0; a.onGround = true; c.airDash = c.softFall = false;
    p.y = approach(p.y, w - 1.15, 3 * dt);
    return;
  }
  c.swimming = false;
  if (a.onGround) {
    if (g >= p.y - 0.45 - Math.hypot(v.x, v.z) * dt * 1.2) { p.y = g; v.y = 0; return; }
    a.onGround = false; c.coyote = s.time + COYOTE; v.y = 0;
  }
  if (a.elan) v.y = 0; else v.y = Math.max(c.softFall ? -14 : -45, v.y - GRAVITY * dt);
  p.y += v.y * dt;
  if (p.y > g) return;
  const force = -v.y;
  p.y = g; v.y = 0; a.onGround = true; c.airDash = false;
  s.emit({ t: 'atterrit', id: a.id, force });
  if (force > 18 && !c.softFall && !a.dead) hurt(s, a, a, a.maxHp * Math.min(0.9, (force - 18) * 0.04), 'physique', { pure: true });
  c.softFall = false;
}
