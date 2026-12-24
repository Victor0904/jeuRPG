// Découpage en zones : diagramme de Voronoï aux frontières ondulées, partagé par toutes les étapes.
import { bruit } from './grille';
import { ZONES } from './plan';
const B = bruit(77);
export function zones(x: number, z: number) {
  const wx = x + 170 * B.fbm(x / 800, z / 800, 3), wz = z + 170 * B.fbm(x / 800 + 40, z / 800 - 13, 3);
  const d = ZONES.map((q, i) => ({ ...q, i, d: Math.hypot(wx - q.x, wz - q.z) }));
  let a = d[0]; for (const q of d) if (q.d < a.d) a = q;
  return { d, a };
}
