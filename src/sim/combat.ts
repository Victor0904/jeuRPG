// Combat : capacités, actions, touches, statuts, Rupture, zones, projectiles, chaînes, mort.
import { registry, type Aim } from './api';
import { armorReduction, levelFactor } from './curves';
import { clamp, DEG, flat, vec, wrap, yawTo } from './math';
import { Act, matches, refresh, scaleEffect, statusDef, type Ctx, type Proc } from './stats';
import type { AbilityDef, Action, Effect, ProcTrigger, School, Shape, TelegraphKind, Vec3 } from './types';
import type { Sim } from './sim';

const GRAVITY_ARROW = 9;
/** fenêtre d'esquive parfaite et de parade, s */
export const PERFECT = 0.18, PARRY = 0.15, SHIELD_PARRY = 0.2;
const MAX_RUPTURE: Record<Act['rank'], number> = { normal: 0, elite: 60, rare: 80, ultra: 120, boss: 200 };
export const maxRuptureOf = (r: Act['rank']) => MAX_RUPTURE[r];

type Res = { ok: boolean; why?: string };
const YES: Res = { ok: true }, no: Record<string, Res> = {};
const refuse = (why: string): Res => (no[why] ??= { ok: false, why });

// ───────────── Recharges : charges = disponibles ; ready = retour de la prochaine
export function cooldown(s: Sim, a: Act, ab: AbilityDef) {
  const max = ab.charges ?? 1;
  let c = a.cds.get(ab.id);
  if (!c) a.cds.set(ab.id, (c = { ready: 0, charges: max }));
  while (c.charges < max && s.time >= c.ready) { c.charges++; c.ready += ab.cd; }
  if (c.charges > max) c.charges = max;
  return c;
}
export function spend(s: Sim, a: Act, ab: AbilityDef) {
  if (!ab.cd) return;
  const c = cooldown(s, a, ab);
  if (c.charges === (ab.charges ?? 1)) c.ready = s.time + ab.cd;
  c.charges--;
}

// ───────────── Utiliser une capacité
export const busy = (s: Sim, a: Act) => !!a.cast || a.busyUntil > s.time;
export const stunned = (s: Sim, a: Act) => a.stun || a.fear || a.rompuUntil > s.time;

/** Raison qui empêche d'utiliser ab, ou null. */
export function cannot(s: Sim, a: Act, ab: AbilityDef, aim: Aim | null): string | null {
  if (a.dead) return 'Mort';
  if (stunned(s, a)) return 'Étourdi';
  if (busy(s, a)) return 'Occupé';
  if (a.silence && ab.school !== 'physique') return 'Réduit au silence';
  if (ab.cd && cooldown(s, a, ab).charges < 1) return 'Pas encore prêt';
  if (a.maxRes && ab.cost && a.res < ab.cost) return `${s.cls.res.name} : pas assez`;
  if (a.maxRes2 && ab.cost2 && a.res2 < ab.cost2) return `${s.cls.res2!.name} : pas assez`;
  if (aim && ab.target === 'ennemi') {
    const t = aim.targetId ? s.actors.get(aim.targetId) as Act | undefined : undefined;
    if (!t || t.dead || !s.hostile(a, t)) return 'Aucune cible';
    if (s.dist(a, t) > ab.range + 0.5) return 'Hors de portée';
    if (!s.sees(a, t)) return 'Cible masquée';
  }
  return null;
}

export function use(s: Sim, a: Act, ab: AbilityDef, aim: Aim): Res {
  const why = cannot(s, a, ab, aim);
  if (why) return refuse(why);
  a.yaw = wrap(aim.yaw);
  a.moveMul = ab.move ?? 0.6;
  if (ab.cast) {
    const dur = ab.cast / haste(a);
    a.cast = { ability: ab, start: s.time, end: s.time + dur, channel: false, nextTick: 0, targetId: aim.targetId ?? 0, aim: aimPoint(s, a, ab, aim) };
    s.playAnim(a, 'incante', dur);
    s.emit({ t: 'incante', id: a.id, ability: ab.id, dur });
  } else launch(s, a, ab, aim);
  return YES;
}
export const haste = (a: Act) => 1 + a.stats.hate / 100;

/** Paie, lance la recharge et déclenche. */
function launch(s: Sim, a: Act, ab: AbilityDef, aim: Aim) {
  spend(s, a, ab);
  if (ab.cost && a.maxRes) a.res = Math.max(0, a.res - ab.cost);
  if (ab.cost2 && a.maxRes2) a.res2 = Math.max(0, a.res2 - ab.cost2);
  const h = haste(a), lock = ab.lock / h, ctx: Ctx = { ab, gained: false, mul: 1, seq: a.seq, bind: true };
  if (!ab.actions.some(touches)) gains(a, ctx);
  if (a.stealth && ab.actions.some(touches)) for (const st of [...a.statuses]) if (st.def.stealth) s.after(0.3, () => removeStatus(s, a, st.def.id));
  if (ab.channel) {
    const dur = ab.channel.dur;
    a.cast = { ability: ab, start: s.time, end: s.time + dur, channel: true, nextTick: s.time + ab.channel.tick / h, targetId: aim.targetId ?? 0, aim: aimPoint(s, a, ab, aim) };
    s.playAnim(a, ab.anim, dur);
    s.emit({ t: 'incante', id: a.id, ability: ab.id, dur });
  } else {
    a.busyUntil = s.time + lock;
    s.playAnim(a, ab.anim, lock);
  }
  run(s, a, ab.actions, aim, ctx, h);
  s.emit({ t: 'lance', id: a.id, ability: ab.id, yaw: aim.yaw, target: aim.targetId ?? 0 });
  if (a === s.player) {
    if (!ab.tags?.includes('leger')) proc(s, 'sort', ab, aim.targetId ? s.actors.get(aim.targetId) as Act : null);
    s.echoes(ab, aim);
  }
}
const touches = (x: Action) => x.t === 'coup' || x.t === 'projectile' || x.t === 'chaine' || (x.t === 'zone' && x.effects.length > 0) || (x.t === 'elan' && !!x.hit);
function gains(a: Act, ctx: Ctx) {
  if (ctx.gained || !ctx.ab) return;
  ctx.gained = true;
  if (ctx.ab.gain) a.res = clamp(a.res + ctx.ab.gain, 0, a.maxRes);
  if (ctx.ab.gain2) a.res2 = clamp(a.res2 + ctx.ab.gain2, 0, a.maxRes2);
}

/** Point visé au sol, ramené à portée. */
export function aimPoint(s: Sim, a: Act, ab: AbilityDef | null, aim: Aim): Vec3 {
  const t = aim.targetId ? s.actors.get(aim.targetId) : undefined, range = Math.max(ab?.range ?? 20, 1);
  const p = aim.point ?? (t && !t.dead ? t.pos : null);
  if (!p) return s.groundAt(a.pos.x + Math.sin(aim.yaw) * Math.min(range, 8), a.pos.z + Math.cos(aim.yaw) * Math.min(range, 8));
  const d = flat(a.pos, p), max = range + (t?.radius ?? 0);
  if (d <= max) return vec(p);
  return s.groundAt(a.pos.x + ((p.x - a.pos.x) / d) * max, a.pos.z + ((p.z - a.pos.z) / d) * max);
}

/** Interrompt l'action en cours (roulade, étourdissement, mort…). */
export function cancelAct(s: Sim, a: Act) {
  a.seq++;
  a.elan = null;
  if (a.cast) { s.emit({ t: 'incante_fin', id: a.id, ability: a.cast.ability.id, ok: false }); a.cast = null; }
  a.busyUntil = Math.min(a.busyUntil, s.time);
  for (const z of s.zones) if (z.src === a && z.bound && !z.fired && z.ctx.seq !== a.seq) cancelZone(s, z.id);
}

export function stepCast(s: Sim, a: Act) {
  const c = a.cast;
  if (!c) return;
  const t = c.targetId ? s.actors.get(c.targetId) as Act | undefined : undefined, ab = c.ability;
  // la visée suit la cible, ou la caméra du joueur pour une canalisation dirigée
  const aim: Aim = a === s.player && (!t || t.dead) ? s.playerAim(ab) : { yaw: t && !t.dead ? yawTo(a.pos, t.pos) : a.yaw, targetId: t && !t.dead ? t.id : 0, point: ab.target === 'visee' ? c.aim : undefined };
  if (a === s.player || !c.channel) a.yaw = turnTo(a.yaw, aim.yaw, 8 * s.dt);
  if (c.channel) {
    if (t?.dead && ab.target === 'ennemi') { endCast(s, a, true); return; }
    const h = haste(a);
    while (a.cast === c && c.nextTick <= s.time && c.nextTick < c.end - 1e-6) {
      c.nextTick += ab.channel!.tick / h;
      run(s, a, ab.actions, aim, { ab, gained: true, mul: 1, seq: a.seq, bind: true }, h);
    }
    if (a.cast === c && s.time >= c.end) endCast(s, a, true);
  } else if (s.time >= c.end) {
    a.cast = null;
    s.emit({ t: 'incante_fin', id: a.id, ability: ab.id, ok: true });
    if (ab.target === 'ennemi' && (!t || t.dead)) return;           // la cible est tombée : rien n'est dépensé
    launch(s, a, ab, ab.target === 'visee' ? { ...aim, point: c.aim } : aim);
  }
}
const turnTo = (yaw: number, to: number, k: number) => wrap(yaw + wrap(to - yaw) * Math.min(1, k));
function endCast(s: Sim, a: Act, ok: boolean) {
  const ab = a.cast!.ability;
  a.cast = null; a.busyUntil = s.time + ab.lock / haste(a);
  s.emit({ t: 'incante_fin', id: a.id, ability: ab.id, ok });
}

// ───────────── Actions
/** Exécute des actions ; les coups et tirs différés d'une capacité sont annulés si l'acteur est interrompu. */
export function run(s: Sim, a: Act, actions: readonly Action[], aim: Aim, ctx: Ctx, h = 1) {
  for (const x of actions) {
    const delay = x.t === 'coup' || x.t === 'projectile' ? (x.delay ?? 0) / h : 0;
    if (delay > 0) s.after(delay, () => { if (!a.gone && (!ctx.bind || (a.seq === ctx.seq && !a.dead))) act(s, a, x, ctx.bind ? retarget(s, a, aim) : aim, ctx); });
    else act(s, a, x, aim, ctx);
  }
}
/** au moment de frapper, la visée d'un tir suit encore la cible */
function retarget(s: Sim, a: Act, aim: Aim): Aim {
  const t = aim.targetId ? s.actors.get(aim.targetId) : undefined;
  return t && !t.dead && a === s.player ? { ...aim, yaw: yawTo(a.pos, t.pos) } : aim;
}
const schoolOf = (ab: AbilityDef | null, effects?: readonly Effect[]): School => {
  if (effects) for (const e of effects) if (e.t === 'degats' || e.t === 'execute') return e.school;
  return ab?.school ?? 'physique';
};

function act(s: Sim, a: Act, x: Action, aim: Aim, ctx: Ctx) {
  const ab = ctx.ab, vfx = 'vfx' in x ? x.vfx : undefined, school = schoolOf(ab, 'effects' in x ? x.effects : undefined);
  if (x.t !== 'projectile' && x.t !== 'zone')
    s.emit({ t: 'capacite', id: a.id, ability: ab?.id ?? '', school, vfx, pos: vec(a.pos), yaw: a.yaw, aim: aim.point && vec(aim.point), action: x });
  switch (x.t) {
    case 'coup': {
      const heavy = !!ab?.tags?.includes('lourd'), parryable = !!ab?.tags?.includes('parade');
      for (const t of s.shapeQuery(x.shape, a.pos, a.yaw)) if (s.hostile(a, t) && (x.shape.k !== 'cone' && x.shape.k !== 'ligne' || s.sees(a, t))) hitWith(s, a, t, x.effects, ctx, { heavy, parryable, melee: true });
      s.free();
      s.breakNear(a, x.shape);
      break;
    }
    case 'projectile': {
      const n = x.count ?? 1, spread = (x.spread ?? 0) * DEG;
      for (let i = 0; i < n; i++) shoot(s, a, { yaw: aim.yaw + (n > 1 ? spread * (i / (n - 1) - 0.5) : 0), aim, speed: x.speed, radius: x.radius, range: x.range, homing: x.homing, targetId: aim.targetId,
        pierce: x.pierce, effects: x.effects, school, vfx, explode: x.explode, arc: x.arc }, ctx);
      break;
    }
    case 'zone': {
      const own = x.at === 'soi' || ((x.shape.k === 'cone' || x.shape.k === 'ligne') && x.at !== 'cible');
      const pos = own ? vec(a.pos) : aimPoint(s, a, ab, x.at === 'cible' ? { yaw: aim.yaw, targetId: aim.targetId, point: aim.targetId ? undefined : aim.point } : aim);
      addZone(s, a, { shape: x.shape, pos, yaw: aim.yaw, delay: x.delay ?? 0, kind: x.telegraph, school, effects: x.effects, allies: x.allies, dur: x.dur, tick: x.tick, vfx,
        follow: x.follow ? (own ? a.id : aim.targetId || a.id) : undefined }, ctx, own && ctx.bind && a !== s.player);
      break;
    }
    case 'elan': {
      const k = x.back ? -1 : 1;
      let dist = x.dist;
      const t = !x.back && aim.targetId ? s.actors.get(aim.targetId) : undefined;
      if (t && !x.hit) dist = clamp(s.dist(a, t) - 0.5, 0, dist);     // un bond d'approche s'arrête au contact ; une charge traverse
      a.elan = { x: Math.sin(aim.yaw) * k, z: Math.cos(aim.yaw) * k, left: dist, speed: x.speed, ctx, hit: x.hit ?? null, r: x.hitRadius ?? 1.2, done: [], mul: 1, targetId: aim.targetId ?? 0 };
      if (x.iframes) { a.iframeUntil = Math.max(a.iframeUntil, s.time + x.iframes); a.dodgeAt = s.time; }
      break;
    }
    case 'teleporte': {
      const t = aim.targetId ? s.actors.get(aim.targetId) : undefined;
      if (t && (x.toTarget || x.behind)) {
        const y = x.behind ? t.yaw + Math.PI : yawTo(t.pos, a.pos), d = t.radius + a.radius + 0.4;
        s.blink(a, t.pos.x + Math.sin(y) * d - a.pos.x, t.pos.z + Math.cos(y) * d - a.pos.z);
        a.yaw = yawTo(a.pos, t.pos);
      } else s.blink(a, Math.sin(aim.yaw) * x.dist, Math.cos(aim.yaw) * x.dist);
      break;
    }
    case 'soi': hitWith(s, a, a, x.effects, ctx, {}); break;
    case 'chaine': chain(s, a, x, aim, ctx, school); break;
    case 'invoque':
      for (let i = 0; i < x.count; i++) {
        const y = a.yaw + (i - (x.count - 1) / 2) * 1.1 + 0.9;
        s.spawn(x.def, s.groundAt(a.pos.x + Math.sin(y) * 1.8, a.pos.z + Math.cos(y) * 1.8), { level: a.level, ownerId: a.id, faction: a.faction, dur: x.dur, yaw: a.yaw });
      }
      break;
    case 'special': {
      const f = registry.specials[x.id];
      if (f) f(s, a, ab, aim, x.n ?? 1); else warnOnce(`Action spéciale inconnue : ${x.id}`);
    }
  }
}
const warned = new Set<string>();
const warnOnce = (m: string) => { if (!warned.has(m)) { warned.add(m); console.warn(m); } };

function chain(s: Sim, a: Act, x: Extract<Action, { t: 'chaine' }>, aim: Aim, ctx: Ctx, school: School) {
  let t = (aim.targetId ? s.actors.get(aim.targetId) : undefined) as Act | undefined, mul = 1, from = eye(a);
  if (!t || t.dead) t = s.bestTarget(a, aim.yaw, ctx.ab?.range ?? x.range, 60) ?? undefined;
  const done: Act[] = [];
  for (let i = 0; t && i <= x.jumps; i++) {
    const to = eye(t);
    s.emit({ t: 'eclair', from, to, school, vfx: x.vfx });
    hitWith(s, a, t, x.effects, ctx, { mul });
    done.push(t); mul *= x.falloff; from = to;
    let best: Act | undefined, bd = Infinity;
    for (const o of s.query(t.pos.x, t.pos.z, x.range)) if (s.hostile(a, o) && !done.includes(o)) { const d = flat(t.pos, o.pos); if (d < bd) { bd = d; best = o; } }
    s.free();
    t = best;
  }
}
const eye = (a: Act): Vec3 => ({ x: a.pos.x, y: a.pos.y + a.height * 0.65, z: a.pos.z });

// ───────────── Touches
export interface HitOpts { heavy?: boolean; mul?: number; parryable?: boolean; dodgeable?: boolean; melee?: boolean; tick?: boolean; from?: Vec3 }

/** La cible évite-t-elle ? Gère roulade, esquive parfaite, parade. Renvoie 1 si le coup porte, 0 sinon, ou la part bloquée au bouclier. */
function defend(s: Sim, src: Act, dst: Act, o: HitOpts): number {
  if (dst.invul) { if (!o.tick) s.emit({ t: 'evite', dst: dst.id, how: 'immunise', perfect: false, pos: vec(dst.pos) }); return 0; }
  if (o.dodgeable === false) return 1;
  if (dst.iframeUntil > s.time) {
    if (!o.tick) {
      const perfect = s.time - dst.dodgeAt <= PERFECT;
      s.emit({ t: 'evite', dst: dst.id, how: 'roulade', perfect, pos: vec(dst.pos) });
      if (perfect) perfectDodge(s, dst, src);
    }
    return 0;
  }
  if (o.tick) return 1;
  if (dst === s.player && s.time < s.ctl.graceUntil) return 0;         // un gros coup vient de porter : pas d'enchaînement injuste
  const p = o.from ?? src.pos, front = Math.abs(wrap(yawTo(dst.pos, p) - dst.yaw)) < 75 * DEG || flat(dst.pos, p) < 0.5;
  if (front && ((dst.parryUntil > s.time && o.parryable) || (dst.blocking && s.time - dst.blockAt <= SHIELD_PARRY && (o.parryable || o.melee)))) { parry(s, dst, src); return 0; }
  if (front && dst.blocking) {
    dst.stamina -= 18; s.staminaUsed();
    if (dst.stamina > 0) return 0.25;
    dst.stamina = 0; dst.blocking = false; addStatus(s, src, dst, 'etourdi', { dur: 0.9 }); return 0.5;
  }
  return 1;
}
function perfectDodge(s: Sim, a: Act, from: Act) {
  a.dodgeAt = -9;                                                    // une seule récompense par esquive
  s.emit({ t: 'esquive_parfaite', id: a.id });
  addStatus(s, a, a, 'elan_parfait');
  addRupture(s, from, 18, a);
  if (a === s.player) { s.slowmo(0.4, 0.3); proc(s, 'esquiveParfaite', null, from); }
}
function parry(s: Sim, a: Act, from: Act) {
  a.parryUntil = 0; a.blockAt = -9;
  s.emit({ t: 'evite', dst: a.id, how: 'parade', perfect: true, pos: vec(a.pos) });
  s.emit({ t: 'parade', id: a.id, from: from.id });
  s.playAnim(a, 'pare', 0.35);
  addRupture(s, from, 25, a);
  if (from.rank !== 'boss' && !from.dead) { cancelAct(s, from); addStatus(s, a, from, 'etourdi', { dur: 1.4 }); }
  if (a === s.player) { s.slowmo(0.15, 0.25); proc(s, 'parade', null, from); }
}

/** Applique les effets d'une touche. Renvoie faux si la cible a évité. */
export function hitWith(s: Sim, src: Act, dst: Act, effects: readonly Effect[], ctx: Ctx, o: HitOpts): boolean {
  if (dst.dead || dst.gone) return false;
  const foe = s.hostile(src, dst);
  let through = 1;
  if (foe) { through = defend(s, src, dst, o); if (!through) return false; }
  const mul = (o.mul ?? 1) * ctx.mul, ability = ctx.ab?.id;
  let hurtAny = false, crit = false;
  for (const e of effects) {
    const self = 'self' in e && e.self, to = self ? src : dst;
    if (to.dead) continue;
    switch (e.t) {
      case 'degats': case 'execute': {
        if (!foe || (e.t === 'execute' && (dst.hp / dst.maxHp) * 100 >= e.under)) break;
        const c = !(e.t === 'degats' && e.noCrit) && s.chance(src.stats.critique / 100);
        const pct = e.t === 'degats' && e.pctMax ? (dst.maxHp * e.pctMax) / 100 : 0;
        hurt(s, src, dst, e.coef * mul * through * outgoing(src, e.school) * (c ? 1 + src.stats.degatsCrit / 100 : 1) * (0.95 + 0.1 * s.rand()) + pct * through, e.school, { crit: c, ability, heavy: o.heavy, blocked: through < 1 });
        hurtAny = true; crit ||= c;
        if (e.t === 'degats' && e.rupture) addRupture(s, dst, e.rupture * mul, src);
        break;
      }
      case 'soin': heal(s, src, foe ? src : dst, e.coef * mul * src.stats.puissance + ((e.pctMax ?? 0) / 100) * (foe ? src : dst).maxHp, true); break;
      case 'bouclier': {
        const k = foe ? src : dst;
        k.shield = Math.max(k.shield, 0) + e.coef * mul * src.stats.puissance; k.shield = Math.min(k.shield, k.maxHp); k.shieldUntil = Math.max(k.shieldUntil, s.time + e.dur);
        addStatus(s, src, k, 'bouclier', { dur: e.dur }); break;
      }
      case 'statut': if (through === 1 || self) addStatus(s, src, to, e.id, { dur: e.dur, stacks: e.stacks, mul: (e.mul ?? 1) * ctx.mul }); break;
      case 'purge': {
        let n = e.n;
        for (let i = to.statuses.length - 1; i >= 0 && n > 0; i--) { const st = to.statuses[i]; if (st.def.kind === e.kind && !st.def.hidden && st.def.id !== 'rompu') { removeStatus(s, to, st.def.id); n--; } }
        break;
      }
      case 'ressource': { const k = foe || self ? src : dst; if (e.which === 2) k.res2 = clamp(k.res2 + e.amount, 0, k.maxRes2); else k.res = clamp(k.res + e.amount, 0, k.maxRes); break; }
      case 'repousse': case 'attire': {
        if (dst.rank === 'boss' || dst.unstoppable || through < 1) break;
        const y = yawTo(src.pos, dst.pos), far = flat(src.pos, dst.pos) - src.radius - dst.radius;
        const f = (e.t === 'repousse' ? e.force : -Math.min(e.force, Math.max(0, far))) * 5 / (dst.rank === 'normal' || dst === s.player ? 1 : 1.6);
        dst.kx = Math.sin(y) * f; dst.kz = Math.cos(y) * f; break;           // décroît de 5 par s : force = mètres parcourus
      }
      case 'interrompt': if (dst.cast && !dst.cast.ability.tags?.includes('ininterruptible')) { cancelAct(s, dst); s.playAnim(dst, 'touche', 0.4); addRupture(s, dst, 10, src); } break;
      case 'recharge': { const c = src.cds.get(e.ability); if (c) c.ready -= e.amount; }
    }
  }
  if (foe && hurtAny) {
    gains(src, ctx);
    if (dst.def?.inerte !== true && o.heavy && dst.rank === 'normal' && !dst.dead && !dst.unstoppable) { cancelAct(s, dst); dst.busyUntil = s.time + 0.35; s.playAnim(dst, 'touche', 0.35); }
    if (src === s.player && (ctx.bind || (ctx.ab && src.mods!.book.has(ctx.ab.id)))) { proc(s, 'touche', ctx.ab, dst); if (crit) proc(s, 'critique', ctx.ab, dst); }
    if (ctx !== AFFIX_CTX) for (const id of src.affixes) { const x = registry.data.affixes[id]; if (x?.onHit && !dst.dead) hitWith(s, src, dst, x.onHit, AFFIX_CTX, { dodgeable: false }); }
  } else if (!foe || !effects.length) gains(src, ctx);
  return true;
}
export const freeCtx = (ab: AbilityDef | null = null, mul = 1): Ctx => ({ ab, gained: true, mul, seq: 0, bind: false });
const PROC_CTX = freeCtx(), AFFIX_CTX = freeCtx();

/** puissance × bonus de dégâts */
const outgoing = (a: Act, school: School) => a.stats.puissance * a.dmg * Math.max(0.1, 1 + a.school[school] / 100);

export function hurt(s: Sim, src: Act, dst: Act, raw: number, school: School, o: { crit?: boolean; ability?: string; heavy?: boolean; blocked?: boolean; dot?: boolean; pure?: boolean }) {
  if (dst.dead) return 0;
  let n = raw;
  if (!o.pure) {
    const armor = armorReduction(Math.max(0, dst.stats.armure), src.level);   // l'armure protège pleinement du physique, à moitié du reste
    n *= levelFactor(src.level, dst.level) * dst.taken * (1 - (school === 'physique' || school === 'sang' ? armor : armor / 2)) * (1 - dst.stats.reduction / 100);
    const res = dst.def?.resist?.[school];
    if (res) n *= 1 - res / 100;
    if (dst.rompuUntil > s.time && !o.dot && s.time >= dst.peelAt) { dst.peelAt = s.time + 0.25; n += dst.maxHp * 0.0035; }
  }
  n = Math.max(1, Math.round(n));
  let absorbed = 0;
  if (dst.shield > 0) { absorbed = Math.min(dst.shield, n); dst.shield -= absorbed; if (dst.shield < 1) { dst.shield = 0; removeStatus(s, dst, 'bouclier'); } }
  const before = dst.hp;
  dst.hp -= n - absorbed;
  s.emit({ t: 'degats', src: src.id, dst: dst.id, amount: n, crit: !!o.crit, school, pos: { x: dst.pos.x, y: dst.pos.y + dst.height * 0.7, z: dst.pos.z }, blocked: o.blocked, absorbed: absorbed || undefined, ability: o.ability, heavy: o.heavy });
  if (src !== dst) {
    src.combatUntil = dst.combatUntil = s.time + 5;
    const boss = root(s, src); if (boss !== src) boss.combatUntil = src.combatUntil;
    if (!dst.targetId) dst.targetId = src.id;
    if (src.stats.volDeVie > 0) src.leech += (n - absorbed) * src.stats.volDeVie / 100;
  }
  if (dst === s.player && src !== dst) s.playerHurt(src, n, before, o.dot);
  else if (!o.dot && !dst.cast && dst.busyUntil <= s.time && s.time >= dst.flinchAt && dst.rank !== 'boss') { dst.flinchAt = s.time + 0.5; s.playAnim(dst, 'touche', 0.3); }
  if (dst.hp <= 0) kill(s, dst, src);
  return n;
}

export function heal(s: Sim, src: Act, dst: Act, raw: number, canCrit = false) {
  if (dst.dead || raw <= 0) return;
  const crit = canCrit && s.chance(src.stats.critique / 100);
  const n = Math.round(raw * (crit ? 1.5 : 1) * Math.max(0, 1 + dst.stats.soinsRecus / 100)), got = Math.min(n, dst.maxHp - dst.hp);
  dst.hp += got;
  if (n > 0) s.emit({ t: 'soin', src: src.id, dst: dst.id, amount: n, crit });
  if (canCrit && src === s.player) proc(s, 'soin', null, dst);
}

/** L'acteur à qui attribuer coups et victoires d'un familier. */
export const root = (s: Sim, a: Act): Act => { let r = a; for (let i = 0; i < 3 && r.ownerId; i++) { const o = s.actors.get(r.ownerId) as Act | undefined; if (!o) break; r = o; } return r; };

export function kill(s: Sim, a: Act, killer?: Act) {
  if (a.dead) return;
  cancelAct(s, a);
  a.dead = true; a.hp = 0; a.diedAt = s.time; a.shield = 0; a.blocking = false; a.rompuUntil = 0; a.kx = a.kz = 0;
  for (const st of a.statuses) s.emit({ t: 'statut', id: a.id, status: st.def.id, on: false, stacks: 0 });
  a.statuses.length = 0; refresh(a);
  s.playAnim(a, 'mort', 1.2);
  for (const z of s.zones) if (z.src === a && !z.fired) cancelZone(s, z.id);
  const by = killer ? root(s, killer) : null;
  s.emit({ t: 'mort', id: a.id, killer: by?.id ?? 0, pos: vec(a.pos) });
  if (a === s.player) { s.playerDied(); return; }
  a.endAt = s.time + (a.rank === 'boss' ? 14 : a.kind === 'monstre' ? 6 : 1.2);
  for (const id of a.affixes) { const x = registry.data.affixes[id]; if (x?.onDeath) run(s, a, x.onDeath, { yaw: a.yaw, targetId: a.targetId }, freeCtx()); }
  if (a.kind === 'boss') registry.bosses[a.defId]?.end?.(s, a, true);
  if (by === s.player && a.def && !a.def.inerte) proc(s, 'tue', null, a);
}

// ───────────── Déclencheurs de talents (jamais en cascade)
let inProc = false;
export function proc(s: Sim, on: ProcTrigger, ab: AbilityDef | null, dst: Act | null) {
  const list = s.player.mods?.procs;
  if (!list || !list.length || inProc) return;
  inProc = true;
  try { for (const p of list) if (p.on === on) fire(s, p, ab, dst); } finally { inProc = false; }
}
function fire(s: Sim, p: Proc, ab: AbilityDef | null, dst: Act | null) {
  if (p.next > s.time || (p.ability && !(ab && matches(ab, p.ability)))) return;
  // le rang augmente la probabilité ; si elle est déjà certaine, il augmente les montants
  if (p.chance < 1 && !s.chance(p.chance * p.rank)) return;
  const k = p.chance < 1 ? 1 : p.rank;
  p.next = s.time + (p.icd ?? 0);
  const a = s.player, to = p.self || !dst ? a : dst;
  if (p.effects) hitWith(s, a, to, k > 1 ? p.effects.map(e => scaleEffect(e, k)) : p.effects, PROC_CTX, { dodgeable: false });
  if (p.actions) run(s, a, p.actions, { yaw: dst && dst !== a ? yawTo(a.pos, dst.pos) : a.yaw, targetId: dst && dst !== a ? dst.id : 0, point: dst ? vec(dst.pos) : undefined }, freeCtx(null, k));
}

// ───────────── Statuts
export function addStatus(s: Sim, src: Act, dst: Act, id: string, o: { dur?: number; stacks?: number; mul?: number } = {}) {
  const def = statusDef(id);
  if (!def || dst.dead) return;
  let dur = o.dur ?? def.dur;
  const control = def.stun || def.fear || def.root || def.silence;
  if (control && id !== 'rompu') {
    const n = dst.drUntil > s.time ? dst.dr : 0;                    // rendement décroissant : 100 %, 50 %, 25 %, puis rien
    if (dst.unstoppable || dst.invul || dst.rank === 'boss' || n >= 3) {
      if (s.time >= dst.immuneMsgAt) { dst.immuneMsgAt = s.time + 1; s.emit({ t: 'evite', dst: dst.id, how: 'immunise', perfect: false, pos: vec(dst.pos) }); }
      return;
    }
    dur *= [1, 0.5, 0.25][n] * (dst.rank === 'rare' || dst.rank === 'ultra' ? 0.6 : 1);
    dst.dr = n + 1; dst.drUntil = s.time + dur + 10;
    if (def.stun || def.fear) { cancelAct(s, dst); dst.blocking = false; dst.fearYaw = yawTo(src.pos, dst.pos); s.playAnim(dst, 'etourdi', dur); }
    else if (def.silence && dst.cast && dst.cast.ability.school !== 'physique') cancelAct(s, dst);
  }
  let st = dst.statuses.find(x => x.def.id === id);
  const power = outgoing(src, def.dot?.school ?? def.school ?? 'physique') * (o.mul ?? 1), every = def.dot?.every ?? def.hot?.every ?? 0;
  if (!st) dst.statuses.push((st = { def, until: 0, start: s.time, stacks: 0, src: src.id, power, nextTick: s.time + every }));
  const before = st.stacks;
  st.stacks = Math.min(def.maxStacks ?? 1, st.stacks + (o.stacks ?? 1));
  st.until = Math.max(st.until, s.time + dur); st.src = src.id; st.power = power;
  if (before !== st.stacks) refresh(dst);
  s.emit({ t: 'statut', id: dst.id, status: id, on: true, stacks: st.stacks });
}

export function removeStatus(s: Sim, a: Act, id: string) {
  const i = a.statuses.findIndex(x => x.def.id === id);
  if (i < 0) return;
  a.statuses.splice(i, 1);
  if (id === 'bouclier') { a.shield = 0; a.shieldUntil = 0; }
  if (id === 'rompu') a.rompuUntil = a.rupture = 0;
  refresh(a);
  s.emit({ t: 'statut', id: a.id, status: id, on: false, stacks: 0 });
}

export function stepStatuses(s: Sim, a: Act) {
  for (let i = a.statuses.length - 1; i >= 0; i--) {
    const st = a.statuses[i], d = st.def;
    if (!st) continue;
    while ((d.dot || d.hot) && st.nextTick <= s.time && st.nextTick <= st.until + 1e-6 && !a.dead) {
      const src = (s.actors.get(st.src) as Act | undefined) ?? a;
      if (d.dot) {
        st.nextTick += d.dot.every;
        const c = src !== a && s.chance(src.stats.critique / 100);
        if (!a.invul) hurt(s, src, a, d.dot.coef * st.power * st.stacks * (c ? 1 + src.stats.degatsCrit / 100 : 1), d.dot.school, { dot: true, crit: c, ability: d.id });
      } else { st.nextTick += d.hot!.every; heal(s, src, a, d.hot!.coef * st.power * st.stacks); }
    }
    if (a.dead) return;
    if (s.time >= st.until && a.statuses[i] === st) removeStatus(s, a, d.id);
  }
}

// ───────────── Rupture
export function addRupture(s: Sim, dst: Act, amount: number, src?: Act) {
  if (!dst.maxRupture || dst.dead || dst.rompuUntil > s.time) return;
  dst.rupture += amount * (1 + (src?.stats.rupture ?? 0) / 100);
  dst.ruptureAt = s.time;
  if (dst.rupture < dst.maxRupture) return;
  const dur = dst.rank === 'boss' ? 6 : 4;
  dst.rupture = dst.maxRupture;
  cancelAct(s, dst);
  dst.rompuUntil = s.time + dur;
  addStatus(s, src ?? dst, dst, 'rompu', { dur });
  s.playAnim(dst, 'etourdi', dur);
  s.emit({ t: 'rompu', id: dst.id });
  proc(s, 'rupture', null, dst);
}
/** La jauge se vide pendant l'ouverture, et s'érode après 8 s sans pression. */
export function stepRupture(s: Sim, a: Act) {
  if (!a.maxRupture) return;
  if (a.rompuUntil > 0) {
    a.rupture = Math.max(0, a.maxRupture * (a.rompuUntil - s.time) / (a.rank === 'boss' ? 6 : 4));
    if (s.time >= a.rompuUntil) { a.rompuUntil = a.rupture = 0; removeStatus(s, a, 'rompu'); }
  } else if (a.rupture > 0 && s.time - a.ruptureAt > 8) a.rupture = Math.max(0, a.rupture - 3 * s.dt);
}

// ───────────── Zones et télégraphes
export interface Zone {
  id: number; src: Act; shape: Shape; pos: Vec3; yaw: number; fireAt: number; dur: number; tick: number; next: number; effects: readonly Effect[]; allies?: readonly Effect[];
  follow: number; vfx: string; school: School; kind: TelegraphKind; onFire?: (hit: Act[]) => void; ctx: Ctx; bound: boolean; fired: boolean; gone: boolean; ghost: boolean;
}
export interface ZoneOpts { shape: Shape; pos: Vec3; yaw?: number; delay: number; kind?: TelegraphKind; school?: School; effects?: readonly Effect[]; allies?: readonly Effect[]; follow?: number; dur?: number; tick?: number; vfx?: string; onFire?: (hit: any[]) => void }

export function addZone(s: Sim, src: Act, o: ZoneOpts, ctx: Ctx, bound = false): number {
  const kind = o.kind ?? (src.faction === 'heros' ? 'allie' : 'esquive'), id = s.nextId();
  const z: Zone = { id, src, shape: o.shape, pos: vec(o.pos), yaw: o.yaw ?? src.yaw, fireAt: s.time + o.delay, dur: o.dur ?? 0, tick: o.tick ?? 1, next: 0, effects: o.effects ?? [], allies: o.allies,
    follow: o.follow ?? 0, vfx: o.vfx ?? '', school: o.school ?? schoolOf(ctx.ab, o.effects), kind, onFire: o.onFire, ctx, bound, fired: false, gone: false, ghost: src.dead };
  s.zones.push(z);
  if (o.delay > 0) s.emit({ t: 'telegraphe', zid: id, src: src.id, shape: z.shape, pos: vec(z.pos), yaw: z.yaw, delay: o.delay, kind, school: z.school, follow: z.follow || undefined });
  else stepZone(s, z);
  return id;
}
export function cancelZone(s: Sim, id: number) {
  const z = s.zones.find(x => x.id === id);
  if (z && !z.gone) { z.gone = true; s.emit({ t: 'zone_fin', zid: id }); }
}
export function stepZones(s: Sim) {
  const list = s.zones;
  for (let i = 0, n = list.length; i < n; i++) if (!list[i].gone) stepZone(s, list[i]);
  let k = 0;
  for (const z of list) if (!z.gone) list[k++] = z;
  list.length = k;
}
function stepZone(s: Sim, z: Zone) {
  if (z.follow) {
    const f = s.actors.get(z.follow);
    if (f && !f.dead) { z.pos.x = f.pos.x; z.pos.y = f.pos.y; z.pos.z = f.pos.z; if (f === z.src && (z.shape.k === 'cone' || z.shape.k === 'ligne')) z.yaw = f.yaw; }
    else if (!z.ghost && z.fired) { z.gone = true; s.emit({ t: 'zone_fin', zid: z.id }); return; }
  }
  if (!z.fired) {
    if (s.time < z.fireAt - 1e-6) return;
    z.fired = true; z.next = s.time;
    s.emit({ t: 'zone', zid: z.id, src: z.src.id, shape: z.shape, pos: vec(z.pos), yaw: z.yaw, dur: z.dur, vfx: z.vfx, school: z.school, follow: z.follow || undefined });
    pulse(s, z, true);
    z.next += z.tick;
  } else while (z.next <= s.time + 1e-6 && z.next < z.fireAt + z.dur - 1e-6 && !z.gone) { pulse(s, z, false); z.next += z.tick; }
  if (!z.gone && s.time >= z.fireAt + z.dur - 1e-6) { z.gone = true; s.emit({ t: 'zone_fin', zid: z.id }); }
}
function pulse(s: Sim, z: Zone, first: boolean) {
  const o: HitOpts = { heavy: !!z.ctx.ab?.tags?.includes('lourd'), parryable: z.kind === 'parade', tick: !first, from: z.shape.k === 'cercle' || z.shape.k === 'anneau' ? undefined : z.pos };
  const hit: Act[] | null = z.onFire && first ? [] : null;
  for (const t of s.shapeQuery(z.shape, z.pos, z.yaw)) {
    if (s.hostile(z.src, t)) { if ((z.effects.length || hit) && hitWith(s, z.src, t, z.effects, z.ctx, o)) hit?.push(t); }
    else if (z.allies && t.faction === z.src.faction) hitWith(s, z.src, t, z.allies, z.ctx, o);
  }
  s.free();
  if (hit) z.onFire!(hit);
}

// ───────────── Projectiles
export interface Proj {
  id: number; src: Act; pos: Vec3; seen: Vec3; vel: Vec3; radius: number; left: number; homing: number; targetId: number; pierce: number; effects: readonly Effect[]; school: School;
  explode?: Shape; arc: boolean; ctx: Ctx; hit: number[]; gone: boolean;
}
export interface ShootOpts { pos?: Vec3; yaw: number; pitch?: number; aim?: Aim; speed: number; radius: number; range: number; homing?: number; targetId?: number; pierce?: number; effects: readonly Effect[]; school: School; vfx?: string; explode?: Shape; arc?: boolean }
const pool: Proj[] = [];

export function shoot(s: Sim, src: Act, o: ShootOpts, ctx: Ctx): number {
  const p = pool.pop() ?? ({ pos: { x: 0, y: 0, z: 0 }, seen: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, hit: [] as number[] } as unknown as Proj);
  const from = o.pos, h = src.height * 0.62;
  p.pos.x = from ? from.x : src.pos.x + Math.sin(o.yaw) * (src.radius + 0.2); p.pos.y = from ? from.y : src.pos.y + h; p.pos.z = from ? from.z : src.pos.z + Math.cos(o.yaw) * (src.radius + 0.2);
  p.seen.x = src.pos.x; p.seen.y = p.pos.y; p.seen.z = src.pos.z;
  const t = o.targetId ? s.actors.get(o.targetId) : undefined, point = t && !t.dead ? null : o.aim?.point;
  let pitch = o.pitch ?? o.aim?.pitch ?? 0;
  if (o.pitch === undefined && (t || point)) {
    const tx = t ? t.pos.x : point!.x, tz = t ? t.pos.z : point!.z, ty = t ? t.pos.y + t.height * 0.55 : point!.y + 0.8, d = Math.max(0.5, Math.hypot(tx - p.pos.x, tz - p.pos.z));
    pitch = Math.atan2(ty - p.pos.y + (o.arc ? GRAVITY_ARROW * (d / o.speed) ** 2 / 2 : 0), d);
  } else if (o.arc) pitch += 0.03;
  pitch = clamp(pitch, -1.2, 1.2);
  p.vel.x = Math.sin(o.yaw) * Math.cos(pitch) * o.speed; p.vel.y = Math.sin(pitch) * o.speed; p.vel.z = Math.cos(o.yaw) * Math.cos(pitch) * o.speed;
  p.id = s.nextId(); p.src = src; p.radius = o.radius; p.left = o.range; p.homing = o.homing ?? 0; p.targetId = o.targetId ?? 0; p.pierce = o.pierce ?? 0; p.effects = o.effects;
  p.school = o.school; p.explode = o.explode; p.arc = !!o.arc; p.ctx = ctx; p.hit.length = 0; p.gone = false;
  s.projs.push(p);
  s.emit({ t: 'projectile', pid: p.id, src: src.id, vfx: o.vfx ?? '', school: o.school, pos: vec(p.pos), vel: vec(p.vel), radius: p.radius, arc: o.arc });
  return p.id;
}

export function stepProjs(s: Sim, dt: number) {
  const list = s.projs;
  for (let i = 0, n = list.length; i < n; i++) stepProj(s, list[i], dt);
  let k = 0;
  for (const p of list) if (p.gone) pool.push(p); else list[k++] = p;
  list.length = k;
}
function stepProj(s: Sim, p: Proj, dt: number) {
  const v = p.vel, a = p.pos;
  if (p.homing) {
    const t = s.actors.get(p.targetId);
    if (t && !t.dead) {
      const sp = Math.hypot(v.x, v.z) || 1, y = Math.atan2(v.x, v.z), ny = y + clamp(wrap(yawTo(a, t.pos) - y), -p.homing * dt, p.homing * dt), d = Math.max(1, flat(a, t.pos));
      v.x = Math.sin(ny) * sp; v.z = Math.cos(ny) * sp;
      if (!p.arc) v.y += clamp(((t.pos.y + t.height * 0.55 - a.y) / d) * sp - v.y, -p.homing * sp * dt, p.homing * sp * dt);
    }
  }
  if (p.arc) v.y -= GRAVITY_ARROW * dt;
  const x0 = a.x, y0 = a.y, z0 = a.z, dx = v.x * dt, dy = v.y * dt, dz = v.z * dt, step = Math.hypot(dx, dz), l2 = dx * dx + dz * dz || 1e-9;
  a.x += dx; a.y += dy; a.z += dz; p.left -= Math.hypot(step, dy);
  // cibles touchées par le segment parcouru, de la plus proche à la plus lointaine (une par tour)
  const q = s.query(x0 + dx / 2, z0 + dz / 2, p.radius + step / 2 + 0.1);
  for (;;) {
    let best: Act | null = null, bk = 2;
    for (const t of q) {
      if (t.dead || !s.hostile(p.src, t) || p.hit.includes(t.id)) continue;
      const k = clamp(((t.pos.x - x0) * dx + (t.pos.z - z0) * dz) / l2, 0, 1), y = y0 + dy * k, r = p.radius + t.radius;
      if ((x0 + dx * k - t.pos.x) ** 2 + (z0 + dz * k - t.pos.z) ** 2 > r * r || y < t.pos.y - 0.4 - p.radius || y > t.pos.y + t.height + 0.3 + p.radius || k >= bk) continue;
      best = t; bk = k;
    }
    if (!best) break;
    p.hit.push(best.id);
    const from = { x: x0 - dx, y: y0, z: z0 - dz };
    if (!hitWith(s, p.src, best, p.explode ? [] : p.effects, p.ctx, { from, heavy: !!p.ctx.ab?.tags?.includes('lourd') })) continue;   // évité : le tir passe au travers
    if (p.explode) { a.x = x0 + dx * bk; a.y = y0 + dy * bk; a.z = z0 + dz * bk; }
    if (p.explode || p.pierce-- <= 0) { finish(s, p, true); break; }
  }
  s.free();
  if (p.gone) return;
  if (p.left <= 0 || a.y < s.space.heightAt(a.x, a.z)) { finish(s, p, false); return; }
  if ((s.tick + p.id) % 3 === 0) {                                        // murs : un rayon tous les trois pas suffit
    if (!s.space.sight(p.seen, a)) finish(s, p, false);
    else { p.seen.x = a.x; p.seen.y = a.y; p.seen.z = a.z; }
  }
}
function finish(s: Sim, p: Proj, hit: boolean) {
  p.gone = true;
  s.emit({ t: 'projectile_fin', pid: p.id, pos: vec(p.pos), hit });
  if (!p.explode) return;
  const at = { x: p.pos.x, y: p.pos.y - 1, z: p.pos.z };
  s.emit({ t: 'zone', zid: s.nextId(), src: p.src.id, shape: p.explode, pos: vec(p.pos), yaw: 0, dur: 0, vfx: 'explosion', school: p.school });
  for (const t of s.shapeQuery(p.explode, at, 0)) if (s.hostile(p.src, t)) hitWith(s, p.src, t, p.effects, p.ctx, { from: p.pos, tick: false });
  s.free();
}

/** Affixes périodiques (« toutes les s secondes, en combat »). */
export function stepAffixes(s: Sim, a: Act) {
  for (let i = 0; i < a.affixes.length; i++) {
    const e = registry.data.affixes[a.affixes[i]]?.every;
    if (!e) continue;
    a.every[i] ??= s.time + e.s * (0.5 + 0.5 * s.rand());
    if (s.time < a.every[i] || a.combatUntil < s.time || stunned(s, a)) continue;
    a.every[i] = s.time + e.s;
    run(s, a, e.actions, { yaw: a.yaw, targetId: a.targetId }, freeCtx());
  }
}
