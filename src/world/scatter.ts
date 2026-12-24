// Végétation et rochers d'une tuile de 128 m : tirage déterministe sur grilles décalées, densités composées (bosquets, lisières, clairières).
import { hasard } from './settlements';
import type { ZoneId } from '../sim/types';
import type { Placement, Poi } from './types';

export const TUILE = 128, NT = 48;                    // 48 × 48 tuiles, tuile 0 = bord nord-ouest
export interface Terrain {
  sol(x: number, z: number): number; pente(x: number, z: number): number; eau(x: number, z: number): number; route(x: number, z: number): number;
  zone(x: number, z: number): ZoneId;
  /** poids des biomes au point : [prairie, automne, marais, désert, neige, volcan, roche] */
  biome(x: number, z: number, out: Float32Array): void;
  /** vrai si un obstacle fixe (maison, décor de lieu) est à moins de r */
  occupe(x: number, z: number, r: number): boolean;
}
const lisse = (t: number) => t * t * (3 - 2 * t), monte = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return lisse(t); };
function bruit(x: number, z: number, g: number) { const i = Math.floor(x), j = Math.floor(z), u = lisse(x - i), v = lisse(z - j), a = hasard(i, j, g), b = hasard(i + 1, j, g), c = hasard(i, j + 1, g), d = hasard(i + 1, j + 1, g); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; }
/** 0..1, moyenne 0,5 */
const nappe = (x: number, z: number, L: number, g: number) => bruit(x / L, z / L, g) * 0.62 + bruit(x / L * 2.3 + 7, z / L * 2.3 - 3, g + 1) * 0.38;

/** Espèce : [clé sans préfixe nature/ (ou perso/…), échelle min, max, rayon d'encombrement, teintes] */
type Espece = [string, number, number, number, string[]?];
const n5 = (nom: string, a: number, b: number, r: number, t?: string[]): Espece[] => [1, 2, 3, 4, 5].map((i): Espece => [`nature/${nom}_${i}`, a, b, r, t]);
const VERTS = ['#ffffff', '#f2f5d8', '#dff0d0', '#fff3c8'], ORS = ['#e8a23c', '#d9772c', '#c9482a', '#e6c04a', '#b8542c'];
const ARBRES: Espece[][] = [
  n5('CommonTree', 0.95, 2.05, 2, VERTS),
  [...n5('CommonTree', 1.05, 2.1, 2, ORS), ...n5('CommonTree', 1, 1.9, 2, ORS), ...n5('TwistedTree', 0.5, 0.95, 2.6, ORS)],
  [...n5('DeadTree', 0.45, 0.9, 1.3), ['nature/TwistedTree_2', 0.42, 0.6, 2.2, ['#7f8f5a', '#8f8a52']], ['nature/TwistedTree_4', 0.42, 0.62, 2.2, ['#7f8f5a', '#6f8260']], ['perso/champi_geant_1', 0.6, 1.1, 1.6], ['perso/champi_geant_2', 0.55, 0.95, 2]],
  [['perso/cactus_1', 0.7, 1.35, 1.2], ['perso/cactus_1', 0.7, 1.35, 1.2], ['nature/DeadTree_3', 0.32, 0.5, 1.2, ['#d8b48a']]],
  [...n5('Pine', 0.95, 2.3, 2.1, ['#ffffff', '#dfe9ee', '#cfe0dc'])],
  [['perso/arbre_calcine_1', 0.7, 1.2, 1.4], ['perso/arbre_calcine_2', 0.7, 1.2, 1.3], ['perso/arbre_calcine_3', 0.8, 1.3, 1.1]],
  [...n5('Pine', 0.7, 1.5, 1.6)],
];
const SOUS: Espece[][] = [ // sous-bois et lisières
  [['nature/Bush_Common_Flowers', 0.6, 1.1, 0.9], ['nature/Fern_1', 0.16, 0.3, 0.5], ['nature/Bush_Common', 0.6, 1.1, 0.9, ['#7fa84a', '#8fb050']], ['nature/Mushroom_Common', 0.7, 1.3, 0.3], ['nature/Plant_1', 0.6, 1, 0.4]],
  [['nature/Bush_Common', 0.55, 1.1, 0.9, ['#ffffff', '#e8a23c']], ['nature/Fern_1', 0.18, 0.34, 0.5, ['#e0a860', '#ffffff']], ['nature/Mushroom_Common', 0.9, 1.8, 0.3], ['nature/Mushroom_Common', 0.9, 1.8, 0.3, ['#e08a5a']], ['perso/souche', 0.7, 1.1, 1], ['nature/Plant_1_Big', 0.3, 0.5, 0.5, ['#e8b070']]],
  [['nature/Fern_1', 0.2, 0.42, 0.6, ['#a8b878']], ['perso/roseaux_1', 0.7, 1.1, 0.5], ['nature/Plant_1_Big', 0.35, 0.6, 0.6, ['#a0b070']], ['perso/souche', 0.6, 1, 1], ['perso/champi_geant_3', 0.35, 0.7, 0.8], ['nature/Bush_Common_Flowers', 0.5, 0.9, 0.8, ['#8a9a62']]],
  [['perso/buisson_sec', 0.6, 1.25, 0.6], ['perso/cactus_2', 0.7, 1.3, 0.6], ['perso/buisson_sec', 0.6, 1.25, 0.6], ['nature/Grass_Wispy_Tall', 0.6, 1, 0.3, ['#e6c88a']]],
  [['nature/Pine_3', 0.3, 0.5, 0.8], ['nature/Bush_Common', 0.45, 0.8, 0.8, ['#8fa89a']], ['perso/cristal_glace_3', 0.4, 0.9, 0.6], ['perso/souche', 0.7, 1, 1, ['#d8dfe6']]],
  [['perso/basalte_3', 0.4, 0.9, 1.4], ['perso/arbre_calcine_3', 0.5, 0.9, 0.8], ['perso/buisson_sec', 0.5, 0.9, 0.6, ['#6a5a52']], ['perso/rocher_lave', 0.3, 0.6, 1.2]],
  [['nature/Bush_Common', 0.4, 0.8, 0.8, ['#7f9a5a']], ['nature/Fern_1', 0.14, 0.24, 0.5]],
];
const FLEURS: Espece[][] = [
  [['nature/Flower_3_Group', 0.3, 0.45, 0.2], ['nature/Flower_4_Group', 0.28, 0.4, 0.2], ['nature/Flower_3_Single', 0.32, 0.45, 0.2], ['nature/Clover_1', 0.3, 0.45, 0.2], ['nature/Plant_7_Big', 0.7, 1.1, 0.3]],
  [['nature/Plant_7_Big', 0.8, 1.2, 0.3], ['nature/Flower_4_Single', 0.3, 0.42, 0.2, ['#ffb060']], ['nature/Mushroom_Common', 0.8, 1.5, 0.3], ['nature/Clover_2', 0.3, 0.45, 0.2, ['#d8b060']]],
  [['perso/nenuphar_1', 0.6, 1, 0.6], ['perso/roseaux_2', 0.7, 1.15, 0.6], ['perso/roseaux_1', 0.7, 1.15, 0.5]],
];
const ROCS: Record<string, Espece[]> = {
  commun: [['nature/Rock_Medium_1', 0.5, 1.3, 1.3], ['nature/Rock_Medium_2', 0.5, 1.3, 1.3], ['nature/Rock_Medium_3', 0.5, 1.2, 1.5], ['perso/rocher_1', 0.4, 0.9, 2.2]],
  mont: [['perso/rocher_1', 0.6, 1.3, 2.6], ['perso/rocher_2', 0.5, 1.1, 3.4], ['perso/rocher_3', 0.5, 1.1, 2.2], ['nature/Rock_Medium_3', 0.8, 1.6, 1.8]],
  desert: [['perso/pilier_gres_2', 0.45, 1, 2.2], ['nature/Rock_Medium_1', 0.5, 1.2, 1.3, ['#d89a6a']], ['nature/Rock_Medium_3', 0.5, 1.2, 1.5, ['#d89a6a']], ['perso/rocher_1', 0.4, 0.9, 2.2, ['#d89a6a']]],
  volcan: [['perso/basalte_1', 0.5, 1, 2.6], ['perso/basalte_3', 0.6, 1.2, 1.9], ['perso/rocher_lave', 0.5, 1.1, 1.9], ['perso/basalte_2', 0.4, 0.8, 3.6]],
};
const CAILLOUX = [1, 2, 3, 4, 5].flatMap((i) => [`nature/Pebble_Round_${i}`, `nature/Pebble_Square_${i}`]);
/** Grandes pièces rares : une par maille de 256 m au plus, dans les étendues vides. */
const REPERES: Espece[][] = [
  [['nature/CommonTree_1', 1.9, 2.3, 4], ['perso/ruine_arche', 1, 1.2, 4], ['perso/menhir', 1.2, 1.7, 2], ['perso/ruine_mur', 1, 1.2, 4]], [['perso/racine_arche', 0.9, 1.4, 5], ['nature/TwistedTree_1', 0.95, 1.2, 6, ORS], ['perso/ruine_colonne', 1, 1.2, 2], ['perso/statue_brisee', 1, 1.3, 3]],
  [['perso/ruine_colonne_brisee', 1, 1.3, 3], ['perso/champi_geant_2', 1, 1.4, 4], ['perso/barque', 1, 1, 3]], [['perso/arche_gres_2', 0.9, 1.4, 8], ['perso/os_cotes', 0.6, 1.1, 7], ['perso/pilier_gres_1', 0.8, 1.3, 5], ['perso/os_crane', 0.7, 1.2, 5], ['perso/obelisque_brise', 0.9, 1.2, 4]],
  [['perso/cristal_glace_2', 0.7, 1.2, 4], ['perso/menhir', 1.4, 2, 2], ['perso/rocher_3', 1.1, 1.5, 4]], [['perso/basalte_2', 0.9, 1.4, 5], ['perso/os_cotes', 0.6, 1, 7], ['perso/obelisque', 0.7, 1, 3]], [],
];

export function semer(t: Terrain, tx: number, tz: number, pois: Poi[]): Placement[] {
  const o: Placement[] = [], X = tx * TUILE - 3072, Z = tz * TUILE - 3072, w = new Float32Array(7); if (tx < 0 || tz < 0 || tx >= NT || tz >= NT) return o;
  const lieux = pois.filter((p) => p.x > X - p.r * 1.6 && p.x < X + TUILE + p.r * 1.6 && p.z > Z - p.r * 1.6 && p.z < Z + TUILE + p.r * 1.6);
  const chaud = (x: number, z: number) => { const q = t.zone(x, z); return q === 'cendrecarlate' || q === 'obsidienne'; };
  /** 0 au cœur d'un lieu, 1 dehors */
  const libre = (x: number, z: number) => { let m = 1; for (const p of lieux) m = Math.min(m, monte(p.r * (p.kind === 'capitale' ? 1.12 : 0.72), p.r * (p.kind === 'capitale' ? 1.4 : 1.15), Math.hypot(p.x - x, p.z - z))); return m; };
  const domine = () => { let m = 0; for (let i = 1; i < 7; i++) if (w[i] > w[m]) m = i; return m; };
  /** tire un biome au sort selon les poids : les lisières entre zones se mêlent */
  const tire = (r: number) => { for (let i = 0; i < 7; i++) if ((r -= w[i]) <= 0) return i; return domine(); };
  const poser = (e: Espece, x: number, z: number, r: number, dy = 0, y = t.sol(x, z), taille = hasard(x * 10, z * 10, 5)) => { const s = e[1] + (e[2] - e[1]) * taille, c = e[4]?.[Math.floor(hasard(x * 10, z * 10, 6) * e[4].length)], p: Placement = { asset: e[0], x, y: y + dy, z, yaw: r * 6.283, s }; if (c && c !== '#ffffff') p.tint = c; o.push(p); };
  const grille = (m: number, g: number, f: (x: number, z: number, r: number, i: number, j: number) => void) => { const d = TUILE / m; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const I = tx * m + i, J = tz * m + j; f(X + (i + 0.12 + 0.76 * hasard(I, J, g)) * d, Z + (j + 0.12 + 0.76 * hasard(I, J, g + 1)) * d, hasard(I, J, g + 2), I, J); } };
  const bon = (x: number, z: number, r: number, marge = 0) => t.route(x, z) < 0.04 && t.route(x + r, z) < 0.04 && t.route(x - r, z) < 0.04 && t.route(x, z + r) < 0.04 && t.route(x, z - r) < 0.04 && !t.occupe(x, z, r + marge);

  // ── arbres : bosquets denses au cœur, clairsemés en lisière
  grille(17, 100, (x, z, r, I, J) => {
    const l = libre(x, z); if (l <= 0) return; t.biome(x, z, w); const b = tire(hasard(I, J, 110)), y = t.sol(x, z), s = t.pente(x, z), e = t.eau(x, z) - y; if (e > (b === 2 ? 0.9 : -0.35) || s > (b === 6 ? 0.85 : 0.75)) return;
    const f = nappe(x, z, 190, 31), clair = nappe(x, z, 74, 37), amas = 0.3 + 0.7 * monte(0.38, 0.56, nappe(x, z, 21, 47)); let d: number;
    if (b === 0) d = monte(0.5, 0.6, f) * (0.35 + 0.6 * monte(0.32, 0.5, clair)) + 0.012; else if (b === 1) d = (0.14 + 0.72 * monte(0.33, 0.5, f)) * monte(0.26, 0.4, clair) * 0.95; else if (b === 2) d = 0.09 + 0.36 * monte(0.45, 0.62, f);
    else if (b === 3) d = 0.03 + 0.09 * monte(0.5, 0.7, f); else if (b === 4) d = (0.03 + 0.78 * monte(0.42, 0.56, f)) * monte(0.25, 0.42, clair) * monte(335, 270, y); else if (b === 5) d = 0.035 + 0.24 * monte(0.5, 0.68, f); else d = 0.16 * monte(300, 220, y) * (w[3] + w[5] > 0.05 || chaud(x, z) ? 0 : 1);
    if (r > d * l * amas) return; const L = ARBRES[b], groupe = Math.floor(nappe(x, z, 60, 43) * 2.2 * L.length + hasard(I, J, 120) * 2.6) % L.length, sp = L[groupe]; if (!bon(x, z, sp[3], 0.4)) return;
    // vieux arbres au cœur des bois, jeunes pousses en lisière
    poser(sp, x, z, hasard(I, J, 121), -0.12 - s * 0.55, y, hasard(I, J, 125) ** 1.3 * 0.62 + 0.38 * monte(0.05, 0.75, d) * hasard(I, J, 126));
    // au pied : champignons, fougères, racines
    if (b < 2 && hasard(I, J, 122) < 0.3) { const a = hasard(I, J, 123) * 6.283, q = SOUS[b][hasard(I, J, 124) < 0.5 ? 1 : 3], px = x + Math.sin(a) * 1.9, pz = z + Math.cos(a) * 1.9; if (bon(px, pz, 0.5)) poser(q, px, pz, a); }
  });
  // ── sous-bois et lisières
  grille(20, 200, (x, z, r, I, J) => {
    const l = libre(x, z); if (l < 0.15) return; t.biome(x, z, w); const b = tire(hasard(I, J, 210)), y = t.sol(x, z), s = t.pente(x, z), e = t.eau(x, z) - y; if (e > -0.15 || s > 0.8) return;
    const f = nappe(x, z, 190, 31), bord = b === 0 ? monte(0.46, 0.52, f) * (1 - 0.5 * monte(0.6, 0.68, f)) : b === 4 ? monte(0.36, 0.5, f) : 0.6, d = [0.03 + 0.42 * bord, 0.3, 0.32, 0.13, 0.03 + 0.16 * bord, 0.16, 0.1][b];
    if (r > d * l) return; const L = SOUS[b], sp = L[Math.floor((nappe(x, z, 34, 53) * 1.7 + hasard(I, J, 220) * 0.6) * L.length) % L.length]; if (bon(x, z, sp[3])) poser(sp, x, z, hasard(I, J, 221), -0.04 - s * 0.2);
  });
  // ── tapis de fleurs dans les clairières, roseaux et nénuphars au bord de l'eau
  grille(26, 300, (x, z, r, I, J) => {
    const y = t.sol(x, z), e = t.eau(x, z) - y; if (e > -1.1 && e < 1.7) { t.biome(x, z, w); if (w[3] > 0.6 && y < 6 || w[4] + w[5] > 0.35) return; const k = nappe(x, z, 26, 71); if (k < 0.5 || r > 0.55 * (0.4 + w[2])) return; const sp = FLEURS[2][e > 0.5 ? 0 : 1 + Math.floor(hasard(I, J, 320) * 2)]; if ((e <= 0.5 || hasard(I, J, 321) < 0.6) && bon(x, z, 0.8)) { if (e > 0.5) poser(sp, x, z, hasard(I, J, 322), 0.02, t.eau(x, z)); else poser(sp, x, z, hasard(I, J, 322), -0.1); } return; }
    if (e > 0) return; const l = libre(x, z); t.biome(x, z, w); const b = domine(); if (b > 1 || l < 0.2 || t.pente(x, z) > 0.5) return; const k = nappe(x, z, 38, 61), f = nappe(x, z, 190, 31);
    if (r > monte(0.56, 0.74, k) * (b ? 0.45 : 0.7) * (1 - 0.6 * monte(0.55, 0.64, f)) * l) return; const L = FLEURS[b], sp = L[Math.floor(nappe(x, z, 45, 67) * 2.4 * L.length) % L.length]; if (bon(x, z, 0.4)) poser(sp, x, z, hasard(I, J, 330));
  });
  const sec = (x: number, z: number) => t.eau(x, z) - t.sol(x, z) < 0.6;
  // ── rochers : un gros, ses éclats, ses cailloux ; plus nombreux sur les pentes
  grille(9, 400, (x, z, r, I, J) => {
    const l = libre(x, z); if (l < 0.2) return; t.biome(x, z, w); const b = domine(), y = t.sol(x, z), s = t.pente(x, z); if (t.eau(x, z) - y > 0.8 || s > 1.15) return;
    const d = (b === 6 ? 0.5 : b === 3 ? 0.16 : b === 5 ? 0.3 : b === 4 ? 0.16 : 0.07) + 0.4 * monte(0.3, 0.75, s); if (r > d * l) return;
    const L = chaud(x, z) && y > 5 ? (w[5] > w[3] || t.zone(x, z) === 'obsidienne' ? ROCS.volcan : ROCS.desert) : w[3] > 0.5 ? ROCS.commun : b === 6 || s > 0.5 ? ROCS.mont : ROCS.commun, sp = L[Math.floor(hasard(I, J, 420) * L.length)]; if (!bon(x, z, sp[3], 0.5)) return; poser(sp, x, z, hasard(I, J, 421), -0.25 - s * 0.9);
    const m = Math.floor(hasard(I, J, 422) * 4); for (let k = 0; k < m; k++) { const a = hasard(I, J, 430 + k) * 6.283, q = sp[3] + 0.8 + hasard(I, J, 440 + k) * 2, px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q, e = L[(k + 1) % L.length]; if (sec(px, pz) && bon(px, pz, 1.2)) poser([e[0], 0.18, 0.4, 1, e[4]], px, pz, a, -0.1 - t.pente(px, pz) * 0.3); }
    for (let k = 0; k < 3; k++) { const a = hasard(I, J, 450 + k) * 6.283, q = sp[3] + 0.4 + hasard(I, J, 460 + k) * 3, px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; if (sec(px, pz) && bon(px, pz, 0.3)) poser([CAILLOUX[Math.floor(hasard(I, J, 470 + k) * 10)], 1, 2.4, 0.2, L === ROCS.desert ? ['#d89a6a'] : L === ROCS.volcan ? ['#5a5054'] : undefined], px, pz, a); }
  });
  // ── bois tombé en forêt et sur les plages, grand repère isolé
  if (hasard(tx, tz, 500) < 0.8) { const x = X + hasard(tx, tz, 501) * TUILE, z = Z + hasard(tx, tz, 502) * TUILE; t.biome(x, z, w); const y = t.sol(x, z); if ((w[0] + w[1] + w[2] > 0.6 || w[3] > 0.6 && y < 4) && t.eau(x, z) < y && t.pente(x, z) < 0.35 && libre(x, z) > 0.8 && bon(x, z, 4)) poser(['perso/tronc_couche', 0.7, 1.15, 3.5], x, z, hasard(tx, tz, 503), -0.1); }
  if (hasard(tx, tz, 510) < 0.3) { const x = X + (0.15 + 0.7 * hasard(tx, tz, 511)) * TUILE, z = Z + (0.15 + 0.7 * hasard(tx, tz, 512)) * TUILE; t.biome(x, z, w); const L = REPERES[domine()]; if (L.length && t.eau(x, z) < t.sol(x, z) - 0.3 && t.pente(x, z) < 0.3 && libre(x, z) > 0.9) { const sp = L[Math.floor(hasard(tx, tz, 513) * L.length)]; if (bon(x, z, sp[3], 1)) { for (let i = o.length - 1; i >= 0; i--) if (Math.hypot(o[i].x - x, o[i].z - z) < sp[3] + 2) o.splice(i, 1); poser(sp, x, z, hasard(tx, tz, 514), -0.3); } } }
  return o;
}
