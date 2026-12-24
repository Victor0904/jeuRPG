// Cadence des pièges, partagée par la simulation (dégâts) et la vue (animation) : même horloge, même forme.
import type { Hazard } from '../types';
/** part du cycle où le piège prévient, puis frappe */
export const CYCLE: Record<Hazard['kind'], { avert: number; debut: number; fin: number }> = {
  pics: { avert: 0.5, debut: 0.68, fin: 0.9 }, lames: { avert: 0, debut: 0, fin: 1 }, feu: { avert: 0.42, debut: 0.58, fin: 0.92 }, rochers: { avert: 0.4, debut: 0.72, fin: 0.8 },
  gel: { avert: 0.45, debut: 0.7, fin: 0.82 }, lave: { avert: 0.4, debut: 0.66, fin: 0.86 }, poison: { avert: 0.4, debut: 0.55, fin: 0.97 },
};
/** avancement dans le cycle, 0..1 */
export const cycle = (h: Hazard, t: number) => { const q = (t + h.phase) / h.period; return q - Math.floor(q); };
/** position latérale (-1..1) d'une lame pendulaire */
export const balancier = (h: Hazard, t: number) => Math.sin(((t + h.phase) / h.period) * Math.PI * 2);
/** un corps de rayon r posé en (x, z) est-il touché à l'instant t ? */
export function touche(h: Hazard, x: number, z: number, r: number, t: number): boolean {
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw), dx = x - h.x, dz = z - h.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lx) > h.hx + r || Math.abs(lz) > h.hz + r) return false;
  if (h.kind === 'lames') return Math.abs(lx - balancier(h, t) * (h.hx - 0.4)) < 0.75 + r;
  const q = cycle(h, t), k = CYCLE[h.kind]; return q >= k.debut && q <= k.fin;
}
