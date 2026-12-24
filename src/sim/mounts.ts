// Montures : le cheval a du poids (virages larges au galop, dérapage) ; le dragon vole à l'énergie (piquer accélère, remonter ralentit).
import { busy, stunned } from './combat';
import { approach, clamp, turn, wrap } from './math';
import { dropAction, GRAVITY, refuse } from './player';
import type { ActionSlot, CmdResult } from './types';
import type { Sim } from './sim';

export const HORSE = { cruise: 12, gallop: 16, accel: 9, brake: 15, jump: 8.5 };
export const DRAGON = { walk: 6, cruise: 42, max: 65, min: 12, ceiling: 520 };
const ATTACKS: ReadonlySet<ActionSlot> = new Set<ActionSlot>(['leger', 'lourd', 'art', 's1', 's2', 's3', 's4', 'ult']);

export function mount(s: Sim, kind: 'cheval' | 'dragon'): CmdResult {
  const a = s.player, c = s.ctl, no = (why: string): CmdResult => { refuse(s, why); return { ok: false, why }; };
  if (c.mount === kind) return { ok: true };
  if (!s.state.mounts[kind]) return no(kind === 'cheval' ? 'Vous n’avez pas encore de cheval' : 'Vous n’avez pas encore de dragon');
  if (a.dead || stunned(s, a)) return no('Impossible maintenant');
  if (s.dungeon) return no('Pas de monture sous terre');
  if (c.airborne) return no('Posez d’abord le dragon');
  if (c.swimming) return no('Impossible en nageant');
  if (a.combatUntil > s.time) return no('Impossible en combat');
  if (!c.mount && !a.onGround) return no('Posez d’abord le pied à terre');
  if (busy(s, a)) return no('Occupé');
  dropAction(s);
  c.mount = kind; c.speed = Math.hypot(a.vel.x, a.vel.z); c.drift = 0; c.airborne = false; c.mountAt = s.time; c.buf = c.suite = null;
  a.pitch = 0; a.radius = kind === 'cheval' ? 0.7 : 1.5; a.loco = kind === 'cheval' ? 'cheval' : 'dragon_sol';
  s.state.stats.monture = kind === 'cheval' ? 1 : 2;
  s.playAnim(a, 'invoque', 0.5);
  s.emit({ t: 'monture', id: a.id, mount: kind });
  return { ok: true };
}
export function dismount(s: Sim) {
  const a = s.player, c = s.ctl;
  if (!c.mount) return;
  // sauter d'un dragon en vol : la chute est freinée jusqu'au sol
  if (c.airborne) { a.onGround = false; c.softFall = true; a.vel.x = clamp(a.vel.x, -9, 9); a.vel.z = clamp(a.vel.z, -9, 9); a.vel.y = Math.min(a.vel.y, 0); }
  c.mount = null; c.airborne = false; c.speed = 0; c.drift = 0; a.pitch = 0; a.radius = 0.4; a.loco = 'repos';
  s.emit({ t: 'monture', id: a.id, mount: null });
}
export function toggleMount(s: Sim) {
  const m = s.state.mounts, c = s.ctl;
  if (c.mount) { dismount(s); return; }
  mount(s, m.dragon && (s.state.stats.monture ?? 2) !== 1 ? 'dragon' : 'cheval');
}

export function stepMount(s: Sim, dt: number) {
  const a = s.player, c = s.ctl, it = s.intent;
  if (!c.mount) return;
  a.stamina = Math.min(a.stats.endurance, a.stamina + 28 * dt);
  if (stunned(s, a)) { dismount(s); return; }
  if (c.buf && ATTACKS.has(c.buf)) { dismount(s); return; }              // attaquer fait mettre pied à terre ; l'attaque reste en mémoire
  if (!c.mount) return;
  const jump = c.buf === 'saut'; c.buf = c.suite = null;
  let mx = it.mx, mz = it.mz; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
  if (a.root) mx = mz = 0;
  if (c.mount === 'cheval') horse(s, dt, mx, mz, jump);
  else if (c.airborne) fly(s, dt, mx, mz);
  else dragonWalk(s, dt, mx, mz, jump);
}

function horse(s: Sim, dt: number, mx: number, mz: number, jump: boolean) {
  const a = s.player, c = s.ctl, it = s.intent, v = a.vel, p = a.pos, m = Math.min(1, Math.hypot(mx, mz)), want = Math.atan2(mx, mz), off = m > 0.1 ? wrap(want - a.yaw) : 0;
  const top = (it.sprint ? HORSE.gallop : HORSE.cruise) * Math.min(1.4, a.speedMul);
  const back = Math.abs(off) > 1.9, skid = a.onGround && c.speed > 7 && (back || it.down);   // demi-tour lancé ou touche « descendre » : dérapage
  if (a.onGround) {
    // au pas, il pivote sur place ; au galop, il prend large
    const rate = (skid ? 3.4 : 3.6 - 2.1 * clamp(c.speed / HORSE.gallop, 0, 1)) * dt;
    if (m > 0.1) a.yaw = turn(a.yaw, want, back && c.speed > 7 && !it.down ? 1.2 * dt : rate);
    const goal = skid && back ? 0 : m > 0.1 ? top * m * (1 - 0.35 * clamp(Math.abs(off) / 1.6, 0, 1)) : 0;
    c.speed = approach(c.speed, goal, (skid ? 22 : goal < c.speed ? HORSE.brake : HORSE.accel) * dt);
  }
  // la vitesse réelle rattrape le cap : adhérence faible en dérapage
  const hx = Math.sin(a.yaw) * c.speed, hz = Math.cos(a.yaw) * c.speed, grip = 1 - Math.exp(-(a.onGround ? (skid ? 2.2 : 9) : 0.6) * dt);
  v.x += (hx - v.x) * grip; v.z += (hz - v.z) * grip;
  c.drift = wrap(Math.atan2(v.x, v.z) - a.yaw) * clamp(Math.hypot(v.x, v.z) / 8, 0, 1);
  if (jump && a.onGround) { a.onGround = false; v.y = HORSE.jump; s.emit({ t: 'saut', id: a.id }); }
  const x0 = p.x, z0 = p.z, y0 = p.y;
  s.slide(a, (v.x + a.kx) * dt, (v.z + a.kz) * dt, 0.8);
  const real = Math.hypot(p.x - x0, p.z - z0) / dt, g = s.space.heightAt(p.x, p.z), w = s.space.waterAt(p.x, p.z);
  if (real < Math.hypot(v.x, v.z) * 0.4 && c.speed > 3) { c.speed = real; v.x *= 0.4; v.z *= 0.4; }   // arrêté par un obstacle
  if (w - g > 1.7) { p.x = x0; p.z = z0; c.speed = 0; v.x = v.z = 0; dismount(s); return; }             // refuse l'eau profonde
  if (a.onGround) {
    if (g >= p.y - 0.6 - real * dt * 1.2) {
      const climb = real > 1 ? (g - y0) / (real * dt) : 0;
      if (climb > 0.35) c.speed = Math.max(3, c.speed - (climb - 0.35) * 26 * dt);                       // une côte raide l'essouffle
      p.y = g; v.y = 0;
    } else { a.onGround = false; v.y = 0; }
  } else {
    v.y -= GRAVITY * dt; p.y += v.y * dt;
    if (p.y <= g) { const force = -v.y; p.y = g; v.y = 0; a.onGround = true; s.emit({ t: 'atterrit', id: a.id, force }); if (force > 22) s.hurtFall(force - 4); }
  }
  a.loco = 'cheval'; a.pitch = 0;
  if (a.onGround && real > 0.5) { a.stride += real * dt; if (a.stride > 1.4 + real * 0.11) { a.stride = 0; s.emit({ t: 'pas', id: a.id }); } }
}

function dragonWalk(s: Sim, dt: number, mx: number, mz: number, jump: boolean) {
  const a = s.player, c = s.ctl, it = s.intent, v = a.vel, p = a.pos, m = Math.hypot(mx, mz);
  if (m > 0.1) a.yaw = turn(a.yaw, Math.atan2(mx, mz), 2.6 * dt);
  c.speed = approach(c.speed, m > 0.1 ? DRAGON.walk * (it.sprint ? 1.6 : 1) * m : 0, 14 * dt);
  v.x = Math.sin(a.yaw) * c.speed; v.z = Math.cos(a.yaw) * c.speed; v.y = 0;
  s.slide(a, v.x * dt, v.z * dt, 1);
  p.y = Math.max(s.space.heightAt(p.x, p.z), s.space.waterAt(p.x, p.z));
  a.pitch = 0; a.onGround = true; a.loco = 'dragon_sol';
  if (c.speed > 1) { a.stride += c.speed * dt; if (a.stride > 2.4) { a.stride = 0; s.emit({ t: 'pas', id: a.id }); } }
  if (jump || it.up) { c.airborne = true; a.onGround = false; c.speed = Math.max(c.speed, 16); a.pitch = 0.75; s.emit({ t: 'saut', id: a.id }); s.playAnim(a, 'saut_attaque', 0.6); }
}

function fly(s: Sim, dt: number, mx: number, mz: number) {
  const a = s.player, c = s.ctl, it = s.intent, v = a.vel, p = a.pos, m = Math.min(1, Math.hypot(mx, mz));
  const floor = Math.max(s.space.heightAt(p.x, p.z), s.space.waterAt(p.x, p.z)), alt = p.y - floor;
  // cap : virage plus large à haute vitesse
  const rate = 2 - 1.15 * clamp((c.speed - 15) / (DRAGON.max - 15), 0, 1);
  if (m > 0.1) a.yaw = turn(a.yaw, Math.atan2(mx, mz), rate * dt);
  // assiette : touches d'abord, puis regard franchement levé ou baissé ; sans rien, il plane
  const look = m > 0.1 ? (it.aimPitch > 0.12 ? it.aimPitch - 0.12 : it.aimPitch < -0.45 ? it.aimPitch + 0.45 : 0) : 0;
  let want = it.up ? 0.7 : it.down ? -0.95 : clamp(look, -0.95, 0.6);
  if (it.up && c.speed < DRAGON.min + 3) want = 0.35;                    // sans vitesse, pas de chandelle
  const ground = c.speed * Math.max(0, -Math.sin(a.pitch));             // redresse à temps : on se pose, on ne s'écrase pas
  if (!it.down && a.pitch < 0 && alt < ground * 0.9 + 2) want = Math.max(want, 0);
  if (it.down && alt < ground * 0.55 + 3) want = -0.22;
  if (p.y > DRAGON.ceiling) want = Math.min(want, -0.15);
  a.pitch = approach(a.pitch, want, (want > a.pitch ? 1.5 : 1.25) * dt);
  // énergie : la pesanteur accélère en piqué et freine en montée ; les ailes ramènent vers l'allure de croisière
  const cruise = m > 0.1 || it.up ? DRAGON.cruise * (it.sprint ? 1.12 : 1) : 11;
  c.speed += -Math.sin(a.pitch) * (a.pitch < 0 ? 24 : 15) * dt;
  c.speed += (cruise - c.speed) * (c.speed < cruise ? (it.up || a.pitch >= 0 ? 0.42 : 0.3) : m > 0.1 ? 0.1 : 0.32) * dt;
  c.speed = clamp(c.speed, 9, DRAGON.max);
  const sink = m > 0.1 || it.up ? 0 : 1.6 + (it.down ? 3 : 0);           // plané : perd doucement de l'altitude
  const cp = Math.cos(a.pitch), k = 1 - Math.exp(-4.5 * dt);            // inertie : le corps suit le cap avec un temps de retard
  v.x += (Math.sin(a.yaw) * cp * c.speed - v.x) * k; v.z += (Math.cos(a.yaw) * cp * c.speed - v.z) * k;
  v.y += (Math.sin(a.pitch) * c.speed - sink - v.y) * Math.min(1, k * 1.6);
  const x0 = p.x, z0 = p.z;
  p.y += v.y * dt;
  s.slide(a, v.x * dt, v.z * dt, 6);
  if (Math.hypot(p.x - x0, p.z - z0) < Math.hypot(v.x, v.z) * dt * 0.4) c.speed = Math.max(9, c.speed * 0.9);
  const g = s.space.heightAt(p.x, p.z), w = s.space.waterAt(p.x, p.z);
  a.onGround = false; a.loco = 'dragon_vol';
  if (p.y > Math.max(g, w) + 0.05) return;
  p.y = Math.max(g, w);
  if (it.up || w > g + 0.3) { v.y = Math.max(v.y, 1); a.pitch = Math.max(a.pitch, 0.1); return; }                 // rase le relief ou l'eau
  const force = Math.max(0, -v.y);
  c.airborne = false; a.onGround = true; a.pitch = 0; c.speed = Math.min(c.speed, 14); v.y = 0; a.loco = 'dragon_sol';
  s.emit({ t: 'atterrit', id: a.id, force });
}
