// Du Placement du monde à la pose affichée : teinte du feuillage selon le biome, mousse, neige ou sable posés dessus, souplesse au vent.
import { Color } from 'three';
import type { Biome, Placement, WorldData } from '../../world/types';

/** 16 nombres par pose : x, y, z, échelle ; cos et sin du lacet, phase 0..1, libre ; teinte et souplesse ; couverture et force. Version serrée pour la carte graphique : semis.ts. */
export const PAS = 16;
const lin = (h: string) => { const c = new Color(h); return [c.r, c.g, c.b] as const; }, srgb = (h: string) => { const c = new Color(h).convertLinearToSRGB(); return [c.r, c.g, c.b] as const; };
type C3 = readonly [number, number, number];
type Palette = { feuille: C3[]; torse: C3[]; aiguille: C3[]; plante: C3[]; roc: C3; couvre: C3; force: number };
const P = (feuille: string[], torse: string[], aiguille: string[], plante: string[], roc: string, couvre: string, force: number): Palette => ({ feuille: feuille.map(lin), torse: torse.map(lin), aiguille: aiguille.map(lin), plante: plante.map(lin), roc: lin(roc), couvre: srgb(couvre), force });
const PALETTES: Record<Biome, Palette> = {
  prairie: P(['#86a63c', '#6b9738', '#a0ad42', '#5c8a3c'], ['#8aa93e', '#b3b046'], ['#4f7d3c', '#5f8a42', '#42703e'], ['#93ad4a', '#7fa044'], '#ece6d8', '#74893a', 0.34),
  automne: P(['#d68a2c', '#c4622a', '#e2b044', '#b84a28', '#a8923a'], ['#e59a34', '#d9702a', '#e8b84a', '#c2502a'], ['#7c7a3a', '#8f7034'], ['#c89a48', '#b5803a'], '#efdcc0', '#b3722e', 0.38),
  marais: P(['#6a7a3a', '#59703a', '#7d8242'], ['#6f7d40', '#5d7244'], ['#4a6240', '#55694a'], ['#7f8f4c', '#6c8048'], '#c3cab0', '#5e7a2f', 0.62),
  desert: P(['#9aa050', '#b0a458'], ['#a89a4c'], ['#7c8a48'], ['#b5ab60', '#a08f4e'], '#dcecee', '#e0b070', 0.5),
  neige: P(['#7f9a92', '#91a8a4'], ['#8aa39c'], ['#4d7466', '#5b8272', '#43695f'], ['#9db0a6'], '#d9e4f0', '#eef4fa', 0.86),
  volcan: P(['#6b4a34', '#7c4a2a'], ['#5f4636'], ['#4c423a'], ['#6e5a40'], '#8d827e', '#5a4c46', 0.45),
  montagne: P(['#7c9a42', '#8f9c48'], ['#8f9f46'], ['#527a46', '#466c44'], ['#98a656'], '#e2e2e0', '#7d8c48', 0.36),
  plage: P(['#9aac50', '#86a048'], ['#a0aa4c'], ['#6c8a4a'], ['#aeb45e'], '#f2e4cc', '#e2c48e', 0.34),
  ville: P(['#86a63c', '#93a840'], ['#a8ad44'], ['#4f7d3c'], ['#93ad4a'], '#ece6d8', '#74893a', 0.18),
};
/** hasard déterministe 0..1 */
export const hasard = (x: number, z: number, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const onde = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.021 + 1.3 * Math.sin(z * 0.017)) + 0.25 * Math.sin(z * 0.027 + 1.1 * Math.sin(x * 0.013 + 2));

export function biomeDominant(w: WorldData, x: number, z: number): Biome { let b: Biome = 'prairie', m = 0; const o = w.biomeAt(x, z); for (const k in o) { const v = o[k as Biome]! * (k === 'montagne' ? 0.7 : k === 'ville' ? 0.2 : 1); if (v > m) { m = v; b = k as Biome; } } return b; }

const T: [number, number, number] = [1, 1, 1], teintes = new Map<string, C3>();
/** Écrit la pose dans d à partir de o. */
export function ecrirePose(d: Float32Array, o: number, w: WorldData, p: Placement, piece: { e: { sway?: 'herbe' | 'feuilles' }; lierre: boolean }, pose = false) {
  const b = biomeDominant(w, p.x, p.z), pal = PALETTES[b], cle = p.asset, h1 = hasard(p.x, p.z), h2 = hasard(p.z, p.x, 1);
  const arbre = piece.e.sway === 'feuilles', plante = piece.e.sway === 'herbe', torse = /Twisted|grand_arbre/.test(cle), pin = /Pine/.test(cle), nature = arbre || plante;
  T[0] = T[1] = T[2] = 1;
  let t: C3 | undefined; if (p.tint) { t = teintes.get(p.tint); if (!t) teintes.set(p.tint, (t = lin(p.tint))); }
  // une teinte vive (feuillage doré) remplace celle du biome ; une teinte pâle la nuance
  if (t && nature && Math.min(...t) < 0.42 * Math.max(...t)) { const k = 0.88 + 0.26 * h2; for (let c = 0; c < 3; c++) T[c] = t[c] * k; t = undefined; }
  else if ((nature || piece.lierre) && !/\/Flower|Mushroom|Plant_7|palmier|roseaux|nenuphar|buisson_sec|ble|champi/.test(cle)) {
    // les bosquets voisins partagent un ton, chaque arbre s'en écarte un peu
    const l = arbre ? (pin ? pal.aiguille : torse || cle === 'perso/grand_arbre' ? pal.torse : pal.feuille) : pal.plante, u = (onde(p.x, p.z) * 0.75 + h1 * 0.55) * l.length, i = Math.floor(u) % l.length, j = (i + 1) % l.length, f = u - Math.floor(u), k = 0.88 + 0.26 * h2;
    for (let c = 0; c < 3; c++) T[c] = (l[i][c] * (1 - f) + l[j][c] * f) * k;
  } else if (/Rock|rocher|falaise|menhir|RockPath|Pebble/.test(cle)) { if (b === 'desert' || b === 'volcan') t = undefined; const k = 0.86 + 0.2 * h2; for (let c = 0; c < 3; c++) T[c] = pal.roc[c] * k; }
  if (t) for (let c = 0; c < 3; c++) T[c] *= t[c];
  const gres = /gres|obelisque|tombeau|os_/.test(cle);
  d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.s; d[o + 4] = Math.cos(p.yaw); d[o + 5] = Math.sin(p.yaw); d[o + 6] = hasard(p.x, p.z, 3); d[o + 7] = 0;
  d[o + 8] = T[0]; d[o + 9] = T[1]; d[o + 10] = T[2]; d[o + 11] = arbre ? (/calcine|Dead/.test(cle) ? 0.35 : 1) : 0;
  const c = gres && b !== 'neige' ? PALETTES.desert : pal; d[o + 12] = c.couvre[0]; d[o + 13] = c.couvre[1]; d[o + 14] = c.couvre[2]; d[o + 15] = c.force * (pose && b !== 'neige' ? 0.35 : 1) * (0.8 + 0.4 * h1);
}
