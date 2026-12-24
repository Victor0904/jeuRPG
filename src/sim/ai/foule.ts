// La cohue : écart entre les corps, droit d'attaquer au corps à corps (trois jetons par cible) et ronde de ceux qui attendent.
import { TAU, wrap } from '../math';
import type { SimApi } from '../api';
import type { Actor } from '../types';
import { memoire, scene, type Memoire } from './memoire';

export const MAX_CONTACT = 3;
const M = (a: Actor) => a.ai.m as Memoire;
const corps: Actor[] = [], rangs: Actor[] = [], tenants: Actor[] = [], attente: Actor[] = [];
const parAngle = (a: Actor, b: Actor) => M(a).angle - M(b).angle;

/** Appelé dix fois par seconde. */
export function foule(sim: SimApi) {
  const S = scene(sim), L = corps, now = sim.time;
  S.actifs.length = L.length = 0;
  for (const a of sim.actors.values()) if (a.kind === 'monstre' && !a.dead && a.faction !== 'neutre') { memoire(sim, a); L.push(a); if (a.faction === 'ennemi') S.actifs.push(a); }   // les alliés de rencontre se placent aussi, sans compter parmi les ennemis
  // écart entre voisins : chacun prend la moitié du chemin
  for (let i = 0; i < L.length; i++) { const m = M(L[i]); m.sx = 0; m.sz = 0; }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], dx = b.pos.x - a.pos.x, r = a.radius + b.radius + 0.7;
    if (dx > r || dx < -r) continue;
    const dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
    if (d2 > r * r) continue;
    const d = Math.sqrt(d2) || 0.01, k = (r - d) / r / d, x = d2 ? dx * k : 0.5, z = d2 ? dz * k : 0.5, ma = M(a), mb = M(b);
    ma.sx -= x; ma.sz -= z; mb.sx += x; mb.sz += z;
  }
  // une ronde par cible
  rangs.length = 0;
  for (const a of L) { const m = M(a); if (m.etat === 'combat' && !m.p.tireur) rangs.push(a); else m.jeton = false; }
  while (rangs.length) {
    const cible = sim.actors.get(rangs[0].targetId), id = rangs[0].targetId;
    tenants.length = attente.length = 0;
    for (let i = rangs.length - 1; i >= 0; i--) if (rangs[i].targetId === id) {
      const a = rangs[i], m = M(a);
      rangs[i] = rangs[rangs.length - 1]; rangs.pop();
      if (!cible) continue;
      m.angle = Math.atan2(a.pos.x - cible.pos.x, a.pos.z - cible.pos.z);
      if (m.jeton && now > m.finJeton) { m.jeton = false; m.jetonA = now; }     // coup donné ou trop hésitant : il cède sa place
      (m.jeton ? tenants : attente).push(a);
    }
    if (!cible) continue;
    while (tenants.length < MAX_CONTACT && attente.length) {
      let mieux = -1, note = Infinity;
      for (let i = 0; i < attente.length; i++) {
        const a = attente[i], m = M(a);
        if (m.sansJeton > now && attente.length + tenants.length > MAX_CONTACT) continue;
        // le plus proche, avantage à qui attend depuis longtemps ; les assassins guettent un dos tourné
        let n = Math.hypot(a.pos.x - cible.pos.x, a.pos.z - cible.pos.z) - Math.min(6, now - m.jetonA) * 0.7;
        if (m.p.def.ai === 'assassin' && Math.abs(wrap(m.angle - cible.yaw)) > 1.8) n -= 4;
        if (n < note) { note = n; mieux = i; }
      }
      if (mieux < 0) break;
      const a = attente.splice(mieux, 1)[0], m = M(a);
      m.jeton = true; m.finJeton = now + 7; tenants.push(a);
    }
    placer(cible, tenants, 1.75, 0, 0);
    placer(cible, attente, Math.min(0.95, TAU / Math.max(1, attente.length)), 4.9, 0.32);
  }
}

/** Répartit les corps sur un cercle autour de la cible : chacun garde son côté, on n'écarte que les trop proches. */
function placer(cible: Actor, qui: Actor[], ecart: number, rayon: number, avance: number) {
  const n = qui.length;
  if (!n) return;
  qui.sort(parAngle);
  for (let tour = 0; tour < 3 && n > 1; tour++) for (let i = 0; i < n; i++) {
    const a = M(qui[i]), b = M(qui[(i + 1) % n]), trou = (b.angle - a.angle + TAU + 1e-6) % TAU;
    if (trou < ecart) { const k = (ecart - trou) / 2; a.angle -= k; b.angle += k; }
  }
  for (let i = 0; i < n; i++) {
    const a = qui[i], m = M(a), y = m.angle + avance * m.sens;
    const r = rayon ? rayon + a.radius + (i % 2) * 1.2 + (m.p.def.ai === 'assassin' ? 1.4 : 0) : Math.max(a.radius + cible.radius + 0.25, m.p.portee * 0.72 + cible.radius);
    m.bx = cible.pos.x + Math.sin(y) * r; m.bz = cible.pos.z + Math.cos(y) * r;
  }
}
