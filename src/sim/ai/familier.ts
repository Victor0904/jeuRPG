// Alliés : compagnons d'un maître (suivent, attaquent sa cible, reviennent s'ils s'éloignent) ou, sans maître, gardiens de leur poste (caravaniers).
import type { AiFn } from '../api';
import type { Actor } from '../types';
import { flat, turn, yawTo } from '../math';
import { chemin } from './chemin';
import { ecart, incapable, memoire, occupe } from './memoire';

export const familier: AiFn = (sim, a, dt) => {
  if (a.dead || incapable(sim, a)) return;
  const m = memoire(sim, a), now = sim.time, o = sim.actors.get(a.ownerId);
  if (now >= m.prochaine) {
    m.prochaine = now + 0.15;
    const poste = o?.pos ?? m.camp;
    if (o && flat(a.pos, o.pos) > 30) { a.pos.x = a.prev.x = o.pos.x - Math.sin(o.yaw) * 2; a.pos.z = a.prev.z = o.pos.z - Math.cos(o.yaw) * 2; a.pos.y = a.prev.y = sim.space.heightAt(a.pos.x, a.pos.z); }
    // cible : celle que le maître vise, sinon ce qui s'en prend à lui (ou au poste)
    let c: Actor | undefined;
    const id = !o ? 0 : o === sim.player ? sim.lockId || sim.softTargetId : o.targetId, v = id ? sim.actors.get(id) : undefined;
    if (o && v && !v.dead && sim.hostile(a, v) && (o.combatUntil > now || v.combatUntil > now)) c = v;
    if (!c && (!o || o.combatUntil > now)) { let dm = o ? 16 : 9; for (const b of sim.near(poste, dm)) if (!b.dead && sim.hostile(a, b) && b.combatUntil > now) { const d = flat(b.pos, a.pos); if (d < dm) { dm = d; c = b; } } }
    if (c && flat(c.pos, poste) > 24) c = undefined;
    a.targetId = c?.id ?? 0; m.regard = a.targetId;
    if (c) {
      const d = ecart(a, c);
      if (!occupe(sim, a) && now >= m.pause) for (const ab of m.p.def.abilities) if (d <= ab.range && d >= (ab.ia?.min ?? 0)) {
        const r = sim.use(a, ab, { yaw: yawTo(a.pos, c.pos), point: { ...c.pos }, targetId: c.id });
        if (r.ok) { m.pause = now + ab.lock + (ab.cast ?? 0) + 0.15; break; }
      }
      m.va = d > m.p.portee * 0.8; m.bx = c.pos.x; m.bz = c.pos.z; m.allure = 1;
    } else {
      const cote = a.id % 2 ? 0.8 : -0.8;
      m.bx = o ? o.pos.x - Math.sin(o.yaw + cote) * 2.6 : m.camp.x; m.bz = o ? o.pos.z - Math.cos(o.yaw + cote) * 2.6 : m.camp.z;
      const d = Math.hypot(m.bx - a.pos.x, m.bz - a.pos.z);
      m.va = d > (m.va ? 0.6 : 2); m.allure = d > 5 ? 1.6 : d > 3 ? 1 : 0.6;
    }
    if (m.va) m.cap = chemin(sim, a, { x: m.bx, y: a.pos.y, z: m.bz });
  }
  if (occupe(sim, a)) return;
  const v = m.va ? Math.max(m.p.def.speed, 6) * m.allure : 0, k = Math.min(1, 9 * dt);
  m.vx += (Math.sin(m.cap) * v - m.vx) * k; m.vz += (Math.cos(m.cap) * v - m.vz) * k;
  const s2 = m.vx * m.vx + m.vz * m.vz, c = m.regard ? sim.actors.get(m.regard) : undefined;
  if (s2 > 0.02) sim.move(a, m.vx, m.vz, dt);
  if (c) a.yaw = turn(a.yaw, yawTo(a.pos, c.pos), 9 * dt); else if (s2 > 0.1) a.yaw = turn(a.yaw, Math.atan2(m.vx, m.vz), 9 * dt);
};
