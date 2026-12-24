// Végétation d'une tuile prête à trier : poses serrées sur 8 nombres, rangées par amas de 32 m puis par modèle. Se calcule dans un fil à part (semis.worker.ts).
import type { Placement, WorldData } from '../../world/types';
import { ecrirePose, PAS } from './pose';

/** nombres par pose serrée : x, y, z, échelle ; lacet, teinte (3 octets, racine de la couleur), couverture (3 octets), souplesse + 256 × force */
export const SERRE = 8, AMAS = 32, NA = 7, NG = 4;
export interface Fiche { taille: number; haut: number; lierre: boolean; sway?: 'herbe' | 'feuilles' }
export type Fiches = Record<string, Fiche>;
export interface Semis {
  d: Float32Array; cles: string[];
  /** NA nombres par amas : centre x, y, z, rayon, portée (remplie plus tard), premier groupe, dernier groupe + 1 */ amas: Float32Array;
  /** NG nombres par groupe : numéro du modèle dans cles, début dans d, nombre, plus grande échelle */ groupes: Float32Array;
}
const o8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))), trois = (a: number, b: number, c: number) => o8(a) + 256 * o8(b) + 65536 * o8(c), r2 = Math.sqrt;
/** couleur linéaire d'une pose serrée */
export const teinte = (v: number, c: 0 | 1 | 2) => ((Math.floor(v / 256 ** c) % 256) / 255) ** 2;

export function trier(l: Placement[], fiches: Fiches, w: WorldData, inconnues?: Set<string>): Semis {
  const par = new Map<string, Map<string, Placement[]>>(), cles = new Map<string, number>(); let n = 0, ng = 0;
  for (const p of l) {
    if (!fiches[p.asset]) { inconnues?.add(p.asset); continue; } const k = Math.floor(p.x / AMAS) + ',' + Math.floor(p.z / AMAS); let a = par.get(k); if (!a) par.set(k, (a = new Map()));
    const g = a.get(p.asset); if (g) g.push(p); else { a.set(p.asset, [p]); ng++; } n++; if (!cles.has(p.asset)) cles.set(p.asset, cles.size);
  }
  const d = new Float32Array(n * SERRE), amas = new Float32Array(par.size * NA), groupes = new Float32Array(ng * NG), q = new Float32Array(PAS); let o = 0, ia = 0, ig = 0;
  for (const a of par.values()) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [k, g] of a) for (const p of g) { const y = p.y + fiches[k].haut * p.s * 0.5; [p.x, y, p.z].forEach((v, c) => { lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); }); }
    const [x, y, z] = lo.map((v, c) => (v + hi[c]) / 2); let r = 0; amas[ia + 5] = ig / NG;
    for (const [k, g] of a) {
      const f = fiches[k], piece = { e: { sway: f.sway }, lierre: f.lierre }; let s = 0; groupes[ig] = cles.get(k)!; groupes[ig + 1] = o; groupes[ig + 2] = g.length;
      for (const p of g) {
        ecrirePose(q, 0, w, p, piece); d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3]; d[o + 4] = Math.atan2(q[5], q[4]);
        d[o + 5] = trois(r2(q[8]), r2(q[9]), r2(q[10])); d[o + 6] = trois(q[12], q[13], q[14]); d[o + 7] = o8(q[11]) + 256 * o8(q[15]); o += SERRE; s = Math.max(s, p.s);
        r = Math.max(r, Math.hypot(p.x - x, p.y + f.haut * p.s * 0.5 - y, p.z - z) + f.taille * 0.62 * p.s);
      }
      groupes[ig + 3] = s; ig += NG;
    }
    amas[ia] = x; amas[ia + 1] = y; amas[ia + 2] = z; amas[ia + 3] = r; amas[ia + 6] = ig / NG; ia += NA;
  }
  return { d, cles: [...cles.keys()], amas, groupes };
}
