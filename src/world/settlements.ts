// Villes, villages et lieux composés à la main avec les kits village/, props/, nature/ et perso/ (clés du catalogue du décor).
// Repère d'un bâtiment : façade vers +Z, modules de 2 m, étages de 3 m. Aucune dépendance à three ni au DOM.
import { PNJ_QUETES } from '../data/pnj.quetes';
import type { Collider, Npc, Placement, Poi, Settlement } from './types';

type Pt = [number, number];
export type Sol = (x: number, z: number) => number;
/** Entrée du catalogue du décor utile aux collisions. */
export interface Fiche { collider?: { k: 'c'; r: number; h: number; cx?: number; cz?: number } | { k: 'b'; hx: number; hz: number; h: number; cx?: number; cz?: number } }
/** Surface marchable au-dessus du relief (pont, ponton, plancher sur pilotis) : boîte orientée, bombée de `arc` mètres au milieu de sa longueur (z). */
export interface Tablier { x: number; z: number; yaw: number; hx: number; hz: number; y: number; arc?: number }

export const hasard = (a: number, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 - 61); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ═════════════ Plan des rues et des bâtiments
type Type = 'maison' | 'ferme' | 'auberge' | 'forge' | 'chapelle' | 'palais' | 'banque' | 'ecurie' | 'tour' | 'boutique' | 'pilotis' | 'desert' | 'longue';
/** w, d : façade et profondeur en mètres (pairs) ; n : étages ; pignon : la façade porte le pignon ; aile : volume en équerre ; toit/mur : teintes. */
interface Bat { t: Type; x: number; z: number; yaw: number; w: number; d: number; n: number; pignon?: boolean; aile?: boolean; pierre?: boolean; toit?: string; mur?: string; balcon?: boolean; enseigne?: boolean }
export interface Village { poi: string; x: number; z: number; rues: { pts: Pt[]; w: number }[]; entrees: Pt[]; bats: Bat[] }
type Lot = [t: number, cote: -1 | 1, type: Type, w: number, d: number, n: number, o?: Partial<Bat>];

/** Maisons alignées le long d'une rue, façade tournée vers elle. t en mètres depuis a ; côté -1 = à gauche en marchant de a vers b. */
function rangee(a: Pt, b: Pt, largeur: number, lots: Lot[]): Bat[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  return lots.map(([t, c, type, w, d, n, o]) => { const nx = -uz * c, nz = ux * c, r = largeur / 2 + 2.2 + d / 2; return { t: type, x: a[0] + ux * t + nx * r, z: a[1] + uz * t + nz * r, yaw: Math.atan2(-nx, -nz), w, d, n, ...o }; });
}
const polaire = (deg: number, r: number): Pt => [Math.sin(deg * Math.PI / 180) * r, Math.cos(deg * Math.PI / 180) * r];
const cercle = (r: number, n = 32): Pt[] => Array.from({ length: n + 1 }, (_, i) => polaire(i * 360 / n, r));

function capitale(): Bat[] {
  // angles : 0 = sud, 90 = est, 180 = nord, 270 = ouest (port). Couronne extérieure tournée vers la rue ronde, couronne intérieure vers elle ou vers la place.
  const ext = (a: number, t: Type, w: number, d: number, n: number, o: Partial<Bat> = {}): Bat => { const [x, z] = polaire(a, 75.5 + d / 2); return { t, x, z, yaw: (a + 180) * Math.PI / 180, w, d, n, ...o }; };
  const int = (a: number, t: Type, w: number, d: number, n: number, o: Partial<Bat> = {}): Bat => { const [x, z] = polaire(a, 64.5 - d / 2); return { t, x, z, yaw: a * Math.PI / 180, w, d, n, ...o }; };
  const fond = (a: number, w: number, d: number, n: number, o: Partial<Bat> = {}): Bat => { const [x, z] = polaire(a, 100.5 + d / 2); return { t: 'maison', x, z, yaw: (a + 180) * Math.PI / 180, w, d, n, ...o }; };
  const place = (a: number, t: Type, w: number, d: number, n: number, o: Partial<Bat> = {}): Bat => { const [x, z] = polaire(a, 27 + d / 2); return { t, x, z, yaw: (a + 180) * Math.PI / 180, w, d, n, ...o }; };
  return [
    // autour de la place
    place(222, 'palais', 14, 8, 3, { pierre: true }), place(135, 'banque', 8, 8, 2, { pierre: true }), place(45, 'auberge', 12, 8, 2, { balcon: true, enseigne: true }), place(315, 'chapelle', 6, 12, 2, { pierre: true, pignon: true }),
    // couronne extérieure, quart sud-est (Autel du Levant vers 42°)
    ext(9.5, 'boutique', 6, 8, 2, { pignon: true, enseigne: true }), ext(18, 'maison', 8, 6, 2), ext(26.5, 'maison', 6, 8, 2, { pignon: true, pierre: true }), ext(58, 'maison', 6, 6, 2, { pignon: true }), ext(67, 'maison', 10, 6, 2, { aile: true }), ext(77, 'boutique', 6, 8, 2, { pignon: true, enseigne: true, pierre: true }),
    // quart nord-est (Porte des Failles vers 133°)
    ext(103, 'forge', 8, 8, 1, { pierre: true, enseigne: true }), ext(113, 'maison', 6, 8, 2, { pignon: true }), ext(153, 'tour', 4, 4, 4, { pierre: true }), ext(161, 'maison', 8, 6, 2, { pierre: true }), ext(170, 'maison', 6, 6, 3, { pignon: true }),
    // quart nord-ouest
    ext(190, 'ecurie', 12, 6, 1), ext(202, 'maison', 6, 8, 2, { pignon: true }), ext(210.5, 'maison', 8, 6, 2), ext(220, 'maison', 10, 6, 2, { aile: true, pierre: true }), ext(230, 'boutique', 6, 8, 2, { pignon: true, enseigne: true }), ext(238.5, 'maison', 6, 6, 3, { pignon: true }), ext(247, 'maison', 8, 6, 1), ext(257, 'boutique', 6, 8, 2, { pignon: true, pierre: true, enseigne: true }),
    // quart sud-ouest
    ext(283, 'boutique', 8, 6, 2, { enseigne: true }), ext(293, 'maison', 6, 8, 2, { pignon: true }), ext(302, 'maison', 8, 6, 2, { pierre: true }), ext(311.5, 'maison', 10, 6, 2, { aile: true }), ext(321.5, 'maison', 6, 6, 3, { pignon: true, pierre: true }), ext(330, 'maison', 8, 6, 2), ext(339, 'maison', 6, 8, 1, { pignon: true }), ext(349, 'boutique', 6, 8, 2, { pignon: true, enseigne: true }),
    // couronne intérieure
    int(17, 'maison', 8, 6, 2), int(74, 'maison', 8, 6, 2, { pierre: true }), int(106, 'boutique', 8, 6, 2, { enseigne: true }), int(163, 'maison', 8, 6, 2), int(198, 'maison', 6, 6, 2, { pignon: true }), int(253, 'maison', 8, 6, 2, { pierre: true }), int(287, 'boutique', 8, 6, 1, { enseigne: true }), int(343, 'maison', 8, 6, 2),
    // rue du Rempart : petites maisons adossées aux murs
    fond(13, 6, 6, 1, { pignon: true }), fond(18.5, 8, 6, 1), fond(29, 6, 6, 2, { pignon: true }), fond(54, 8, 6, 1, { pierre: true }), fond(60, 6, 6, 1, { pignon: true }), fond(72, 8, 6, 2), fond(103, 6, 8, 1, { pignon: true, pierre: true }), fond(118, 8, 6, 1), fond(152, 6, 6, 1, { pignon: true }), fond(158, 8, 6, 2), fond(166, 6, 6, 1, { pignon: true, pierre: true }),
    fond(196, 8, 6, 1), fond(209, 6, 6, 2, { pignon: true }), fond(215, 8, 6, 1), fond(236, 6, 8, 1, { pignon: true }), fond(242, 8, 6, 2, { pierre: true }), fond(297, 8, 6, 1), fond(303, 6, 6, 2, { pignon: true }), fond(322, 8, 6, 1, { pierre: true }), fond(328, 6, 6, 1, { pignon: true }), fond(342, 8, 6, 2),
  ];
}

const V = (poi: string, x: number, z: number, rues: Village['rues'], entrees: Pt[], bats: Bat[]): Village => ({ poi, x, z, rues, entrees, bats });
export const VILLAGES: Village[] = [
  V('hautebrise', 0, 0, [
    { pts: cercle(9, 20), w: 20 }, { pts: cercle(70), w: 7 }, { pts: cercle(95, 48), w: 4.5 }, { pts: [[0, -18], [0, -132]], w: 9 }, { pts: [[18, 0], [132, 0]], w: 9 }, { pts: [[0, 18], [0, 132]], w: 9 }, { pts: [[-18, 0], [-126, 0]], w: 9 },
    { pts: [polaire(42, 70), polaire(42, 86)], w: 12 }, { pts: [polaire(133, 70), polaire(133, 84)], w: 16 }], [], capitale()),
  V('clairmoulin', -1660, 1620, [{ pts: [[-84, 12], [-40, 2], [0, 0], [40, -5], [84, 8]], w: 6.5 }, { pts: [[0, 0], [6, -40], [2, -84]], w: 5.5 }, { pts: [[0, 0], [-6, 40], [4, 84]], w: 5 }, { pts: cercle(6, 14), w: 13 }],
    [[-84, 12], [84, 8], [2, -84], [4, 84]], [
      ...rangee([-40, 2], [0, 0], 6.5, [[2, 1, 'maison', 8, 6, 2], [4, -1, 'maison', 6, 8, 2, { pignon: true }], [17, 1, 'forge', 8, 6, 1, { pierre: true, enseigne: true }], [18, -1, 'boutique', 8, 6, 2, { enseigne: true }]]),
      ...rangee([0, 0], [40, -5], 6.5, [[20, -1, 'auberge', 12, 8, 2, { balcon: true, enseigne: true }], [20, 1, 'maison', 10, 6, 2, { aile: true }], [36, 1, 'maison', 6, 8, 1, { pignon: true, pierre: true }]]),
      ...rangee([40, -5], [84, 8], 6.5, [[10, -1, 'ecurie', 12, 6, 1], [16, 1, 'maison', 8, 6, 2]]),
      ...rangee([-84, 12], [-40, 2], 6.5, [[16, 1, 'ferme', 10, 6, 1, { aile: true }], [24, -1, 'maison', 8, 6, 1, { pierre: true }]]),
      ...rangee([6, -40], [2, -84], 5.5, [[6, 1, 'maison', 6, 8, 2, { pignon: true }], [12, -1, 'maison', 8, 6, 1]]),
      ...rangee([-6, 40], [4, 84], 5, [[2, 1, 'chapelle', 6, 10, 2, { pierre: true, pignon: true }], [6, -1, 'maison', 8, 6, 2]]),
    ]),
  V('feuillerousse', 140, 1810, [{ pts: [[-78, -10], [-36, -6], [0, 0], [38, 12], [78, 14]], w: 6 }, { pts: [[0, 0], [10, -38], [4, -78]], w: 5.5 }, { pts: [[0, 0], [-14, 36], [-10, 78]], w: 5 }, { pts: cercle(6.5, 14), w: 13 }],
    [[-78, -10], [78, 14], [4, -78], [-10, 78]], [
      ...rangee([-36, -6], [0, 0], 6, [[0, 1, 'maison', 6, 8, 2, { pignon: true }], [2, -1, 'boutique', 6, 8, 2, { pignon: true, enseigne: true }], [16, 1, 'forge', 8, 6, 1, { pierre: true, enseigne: true }], [17, -1, 'maison', 10, 6, 2, { aile: true }]]),
      ...rangee([0, 0], [38, 12], 6, [[21, -1, 'auberge', 12, 8, 2, { balcon: true, enseigne: true }], [18, 1, 'maison', 6, 6, 3, { pignon: true }], [30, 1, 'maison', 8, 6, 2]]),
      ...rangee([38, 12], [78, 14], 6, [[14, -1, 'maison', 8, 6, 1, { pierre: true }], [20, 1, 'ecurie', 12, 6, 1]]),
      ...rangee([10, -38], [4, -78], 5.5, [[2, 1, 'maison', 6, 8, 2, { pignon: true }], [16, -1, 'tour', 4, 4, 3, { pierre: true }]]),
      ...rangee([-14, 36], [-10, 78], 5, [[0, 1, 'maison', 8, 6, 1], [10, -1, 'maison', 6, 8, 2, { pignon: true }]]),
    ]),
  // village sur pilotis : les rues sont des planchers au-dessus de l'eau
  V('pont_vaseux', 1810, 1420, [], [[-66, 0], [66, 4], [2, -66], [-4, 66]], [
    ...rangee([-60, 0], [0, 0], 4, [[14, 1, 'pilotis', 6, 6, 1, { pignon: true }], [18, -1, 'pilotis', 8, 6, 1], [32, 1, 'pilotis', 8, 6, 1, { enseigne: true }], [36, -1, 'pilotis', 6, 8, 2, { pignon: true }]]),
    ...rangee([0, 0], [60, 4], 4, [[23, -1, 'pilotis', 10, 8, 2, { enseigne: true }], [21, 1, 'pilotis', 6, 6, 1, { pignon: true }], [42, 1, 'pilotis', 8, 6, 1], [43, -1, 'pilotis', 6, 6, 1, { pignon: true }]]),
    ...rangee([0, 0], [2, -60], 4, [[36, 1, 'pilotis', 6, 6, 1, { pignon: true }], [44, -1, 'pilotis', 6, 6, 1]]),
    ...rangee([0, 0], [-4, 60], 4, [[34, 1, 'pilotis', 8, 6, 1], [42, -1, 'pilotis', 6, 8, 1, { pignon: true }]]),
  ]),
  V('tamarane', 1770, -330, [{ pts: [[-76, 18], [-34, 22], [0, 14], [36, 4], [76, 0]], w: 6 }, { pts: [[0, 14], [8, -30], [18, -76]], w: 5.5 }, { pts: [[0, 14], [6, 44], [0, 76]], w: 5.5 }, { pts: [...cercle(7, 14)].map(([x, z]): Pt => [x + 2, z + 14]), w: 15 }],
    [[-76, 18], [76, 0], [18, -76], [0, 76]], [
      ...rangee([0, 14], [36, 4], 6, [[23, -1, 'desert', 10, 8, 2, { enseigne: true }], [21, 1, 'desert', 8, 6, 1, { enseigne: true }], [34, 1, 'desert', 6, 6, 2]]),
      ...rangee([36, 4], [76, 0], 6, [[8, -1, 'desert', 6, 6, 1], [16, 1, 'desert', 8, 8, 1], [22, -1, 'desert', 8, 6, 2]]),
      ...rangee([8, -30], [18, -76], 5.5, [[4, -1, 'desert', 6, 8, 1], [16, 1, 'desert', 8, 6, 1], [22, -1, 'desert', 8, 8, 2]]),
      ...rangee([0, 14], [6, 44], 5.5, [[24, -1, 'desert', 6, 6, 1], [24, 1, 'desert', 8, 6, 2]]),
      ...rangee([6, 44], [0, 76], 5.5, [[8, 1, 'desert', 8, 6, 1], [10, -1, 'desert', 6, 8, 2]]),
      ...rangee([-34, 22], [0, 14], 6, [[2, 1, 'desert', 8, 8, 1, { enseigne: true }], [14, 1, 'desert', 6, 6, 2]]),
      ...rangee([-76, 18], [-34, 22], 6, [[18, 1, 'desert', 8, 6, 1]]),
    ]),
  V('hivernelle', -1490, -1260, [{ pts: [[-70, -8], [-34, -4], [0, 0], [36, 8], [70, 6]], w: 6 }, { pts: [[0, 0], [-8, -36], [0, -70]], w: 5.5 }, { pts: [[0, 0], [10, 34], [4, 70]], w: 5.5 }, { pts: cercle(6, 14), w: 13 }],
    [[-70, -8], [70, 6], [0, -70], [4, 70]], [
      ...rangee([-34, -4], [0, 0], 6, [[2, 1, 'longue', 8, 10, 1, { pignon: true, pierre: true }], [4, -1, 'longue', 8, 8, 1, { pignon: true }], [17, 1, 'forge', 8, 6, 1, { pierre: true, enseigne: true }], [17, -1, 'maison', 8, 6, 2, { pierre: true }]]),
      ...rangee([0, 0], [36, 8], 6, [[21, -1, 'longue', 8, 14, 2, { pignon: true, pierre: true, enseigne: true }], [21, 1, 'boutique', 8, 6, 2, { pierre: true, enseigne: true }], [34, -1, 'maison', 6, 8, 1, { pignon: true }]]),
      ...rangee([-70, -8], [-34, -4], 6, [[19, 1, 'maison', 8, 6, 1, { pierre: true }], [21, -1, 'longue', 8, 8, 1, { pignon: true }]]),
      ...rangee([36, 8], [70, 6], 6, [[4, 1, 'ecurie', 12, 6, 1], [12, -1, 'maison', 8, 6, 1, { pierre: true }]]),
      ...rangee([-8, -36], [0, -70], 5.5, [[0, -1, 'longue', 8, 8, 1, { pignon: true }], [6, 1, 'maison', 6, 6, 2, { pignon: true, pierre: true }]]),
      ...rangee([10, 34], [4, 70], 5.5, [[2, -1, 'tour', 4, 4, 3, { pierre: true }], [6, 1, 'longue', 8, 8, 1, { pignon: true }]]),
    ]),
  V('dernier_feu', 480, -1720, [{ pts: [[-62, 6], [-28, 2], [0, 0], [30, -6], [62, -4]], w: 6 }, { pts: [[0, 0], [4, 32], [-2, 62]], w: 5.5 }, { pts: [[0, 0], [-6, -30], [2, -62]], w: 5 }, { pts: cercle(6, 14), w: 13 }],
    [[-62, 6], [62, -4], [-2, 62], [2, -62]], [
      ...rangee([-28, 2], [0, 0], 6, [[10, -1, 'forge', 8, 6, 1, { pierre: true, enseigne: true }], [8, 1, 'maison', 8, 6, 2, { pierre: true }]]),
      ...rangee([0, 0], [30, -6], 6, [[20, 1, 'auberge', 10, 8, 2, { pierre: true, enseigne: true }], [22, -1, 'tour', 4, 4, 4, { pierre: true }]]),
      ...rangee([4, 32], [-2, 62], 5.5, [[2, 1, 'maison', 6, 8, 1, { pierre: true, pignon: true }]]),
      ...rangee([-62, 6], [-28, 2], 6, [[19, 1, 'maison', 8, 6, 1, { pierre: true }], [22, -1, 'longue', 8, 8, 1, { pignon: true, pierre: true }]]),
      ...rangee([30, -6], [62, -4], 6, [[11, -1, 'longue', 8, 8, 1, { pignon: true, pierre: true }], [10, 1, 'maison', 6, 6, 2, { pignon: true, pierre: true }]]),
      ...rangee([-6, -30], [2, -62], 5, [[5, 1, 'maison', 6, 6, 2, { pignon: true, pierre: true }], [7, -1, 'maison', 8, 6, 1, { pierre: true }]]),
    ]),
];
const STYLES: Record<string, { toit?: string; mur?: string; bois?: string }> = {
  hautebrise: { toit: '#d6bcc0' }, clairmoulin: {}, feuillerousse: { toit: '#d9a05a' }, pont_vaseux: { toit: '#8f9a78', mur: '#c4cbb2' }, tamarane: { mur: '#f0c894' }, hivernelle: { toit: '#8f9cab' }, dernier_feu: { toit: '#6d6266', mur: '#a3979a' },
};
export const village = (poi: string) => VILLAGES.find((v) => v.poi === poi);
/** Rayon des remparts de Hautebrise : 92 pans de 8 m. */
const REMPART = 117.2;

/** Emprises au sol à aplanir par le générateur de relief (repère monde). */
export function emprises(): { x: number; z: number; yaw: number; hx: number; hz: number }[] {
  return VILLAGES.flatMap((v) => v.bats.map((b) => ({ x: v.x + b.x, z: v.z + b.z, yaw: b.yaw, hx: b.w / 2 + (b.aile ? 1 : 0), hz: b.d / 2 + (b.aile ? 2 : 0) })));
}
/** Hauteur des planchers de Pont-Vaseux au-dessus de l'eau. */
export const PLANCHER = 1.35;

// ═════════════ Repère local
class Pose {
  private c: number; private s: number;
  constructor(public m: Chantier, public x: number, public y: number, public z: number, public yaw: number, public v?: Village) { this.c = Math.cos(yaw); this.s = Math.sin(yaw); }
  mx(lx: number, lz: number) { return this.x + lx * this.c + lz * this.s; }
  mz(lx: number, lz: number) { return this.z - lx * this.s + lz * this.c; }
  /** pièce de bâtiment : altitude relative au bâtiment, sans collision propre */
  p(asset: string, lx: number, ly: number, lz: number, yaw = 0, s = 1, tint?: string) { this.m.props.push(place(asset, this.mx(lx, lz), this.y + ly, this.mz(lx, lz), this.yaw + yaw, s, tint)); }
  /** objet posé sur le sol, avec sa collision du catalogue */
  o(asset: string, lx: number, lz: number, yaw = 0, s = 1, o: { tint?: string; dy?: number; y?: number } = {}) {
    const x = this.mx(lx, lz), z = this.mz(lx, lz), y = (o.y ?? this.m.sol(x, z)) + (o.dy ?? 0), q = place(asset, x, y, z, this.yaw + yaw, s, o.tint);
    this.m.props.push(q); this.m.solide(q);
  }
  boite(lx: number, lz: number, hx: number, hz: number, h: number, y = this.y - 1) { this.m.colliders.push({ k: 'b', x: this.mx(lx, lz), z: this.mz(lx, lz), y, hx, hz, yaw: this.yaw, h: h + this.y - y }); }
  lum(lx: number, ly: number, lz: number, color = '#ffb25e', r = 11) { this.m.lights.push({ x: this.mx(lx, lz), y: this.y + ly, z: this.mz(lx, lz), color, r }); }
  tablier(lx: number, lz: number, hx: number, hz: number, y: number, arc?: number) { this.m.tabliers.push({ x: this.mx(lx, lz), z: this.mz(lx, lz), yaw: this.yaw, hx, hz, y, arc }); }
}
const place = (asset: string, x: number, y: number, z: number, yaw: number, s: number, tint?: string): Placement => (tint ? { asset, x, y, z, yaw, s, tint } : { asset, x, y, z, yaw, s });

class Chantier {
  props: Placement[] = []; colliders: Collider[] = []; lights: Settlement['lights'] = []; tabliers: Tablier[] = [];
  constructor(public sol: Sol, private cat: Record<string, Fiche>) {}
  solide(q: Placement) { const c = this.cat[q.asset]?.collider; if (c) this.colliders.push(collisionDe(q, c)); }
}
/** Collision monde d'un objet posé, d'après sa fiche. */
export function collisionDe(q: Placement, c: NonNullable<Fiche['collider']>): Collider {
  const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), cx = (c.cx ?? 0) * q.s, cz = (c.cz ?? 0) * q.s, x = q.x + cx * cs + cz * sn, z = q.z - cx * sn + cz * cs;
  return c.k === 'c' ? { k: 'c', x, z, y: q.y - 1, r: c.r * q.s, h: c.h * q.s + 1 } : { k: 'b', x, z, y: q.y - 1, hx: c.hx * q.s, hz: c.hz * q.s, yaw: q.yaw, h: c.h * q.s + 1 };
}

// ═════════════ Bâtiments
const W = 'village/Wall_', PI = Math.PI;
const FENETRES: Record<string, string> = { Window_Wide_Flat: 'Window_Wide_Flat1', Window_Wide_Flat2: 'Window_Wide_Flat1', Window_Wide_Round: 'Window_Wide_Round1', Window_Thin_Round: 'Window_Thin_Round1' };

/** Murs d'un volume rectangulaire de n étages. porte : colonne de façade (−1 = aucune). */
function murs(p: Pose, lx: number, lz: number, w: number, d: number, n: number, g: number, o: { pierre?: boolean; mur?: string; porte: number; rond?: boolean; sansFond?: boolean; arches?: boolean; fenetres?: number; y0?: number }) {
  for (let e = 0; e < n; e++) {
    const pierre = o.pierre && e === 0 || (o.pierre && n > 2 && e < n - 1), y = (o.y0 ?? 0) + e * 3, mat = pierre ? 'UnevenBrick_' : 'Plaster_', haut = !pierre && e > 0;
    const cotes: [number, number, number, number, number][] = [[w / 2, 0, d / 2, 0, 0], [d / 2, w / 2, 0, PI / 2, 1], [w / 2, 0, -d / 2, PI, 2], [d / 2, -w / 2, 0, -PI / 2, 3]];
    for (const [k, ox, oz, yaw, cote] of cotes) for (let i = 0; i < k; i++) {
      const u = -k + 1 + 2 * i, x = lx + ox + u * Math.cos(yaw), z = lz + oz - u * Math.sin(yaw), r = hasard(g + e * 31 + cote * 7, i, 3), bord = i === 0 || i === k - 1;
      if (e === 0 && cote === 0 && o.arches) { p.p('village/Wall_Arch', x, y, z, yaw); continue; }
      if (e === 0 && cote === 0 && i === o.porte) {
        const rond = o.rond ?? r > 0.4, f = rond ? 'Round' : 'Flat';
        p.p(W + mat + 'Door_' + f, x, y, z, yaw, 1, o.mur); p.p('village/DoorFrame_' + f + (pierre ? '_Brick' : '_WoodDark'), x, y, z, yaw);
        p.p('village/Door_' + (r > 0.7 ? 8 : r > 0.35 ? 1 : 4) + '_' + f, x - 0.51 * Math.cos(yaw), y, z + 0.51 * Math.sin(yaw) - 0.1, yaw);
        if (n > 1) p.p('village/Window_Roof_Wide', x, y + 1.35, z, yaw, 1.05);
        continue;
      }
      const seuil = (o.fenetres ?? 1) * (cote === 0 ? 0.78 : cote === 2 ? 0.35 : 0.5) * (bord && k > 2 ? 0.75 : 1);
      if (r < seuil) {
        const v = haut ? 'Window_Wide_Flat2' : r < seuil * 0.45 ? 'Window_Wide_Flat' : r < seuil * 0.75 ? 'Window_Wide_Round' : 'Window_Thin_Round';
        p.p(W + mat + v, x, y, z, yaw, 1, o.mur); p.p('village/' + FENETRES[v], x, y, z, yaw);
        if (v !== 'Window_Thin_Round' && hasard(g, i + e * 9, cote + 40) < 0.45) p.p(v === 'Window_Wide_Round' ? 'village/WindowShutters_Wide_Round_Open' : 'village/WindowShutters_Wide_Flat_Open', x, y, z, yaw);
      } else p.p(W + mat + (pierre ? 'Straight' : haut ? 'Straight' : ['Straight_Base', 'Straight_L', 'Straight_R'][Math.floor(hasard(g + 5, i, cote + e * 4) * 3)]), x, y, z, yaw, 1, o.mur);
    }
    for (const [sx, sz, yaw] of [[1, -1, 0], [-1, -1, PI / 2], [-1, 1, PI], [1, 1, -PI / 2]]) p.p(pierre ? 'village/Corner_Exterior_Brick' : 'village/Corner_Exterior_Wood', lx + sx * w / 2, y, lz + sz * d / 2, yaw, 1, pierre ? o.mur : undefined);
  }
}
/** Toit à deux pans : portée 4, 6 ou 8, faîtage de longueur `len`, le long de z si axeZ. */
function toit(p: Pose, lx: number, y: number, lz: number, portee: number, len: number, axeZ: boolean, teinte?: string, mur?: string) {
  const yaw = axeZ ? 0 : PI / 2, dec = portee === 6 && len === 4 ? -2.36 : 0;
  p.p(`village/Roof_RoundTiles_${portee}x${len}`, lx + dec * Math.sin(yaw), y, lz + dec * Math.cos(yaw), yaw, 1, teinte);
  for (const s of [1, -1]) p.p('village/Roof_Front_Brick' + portee, lx + Math.sin(yaw) * s * (len / 2 - 0.02), y, lz + Math.cos(yaw) * s * (len / 2 - 0.02), yaw + (s < 0 ? PI : 0), 1, mur);
}
/** Porche en bois devant la façade : appentis porté par des poteaux. */
function appentis(p: Pose, x0: number, x1: number, z: number, y: number, prof = 1) {
  for (let x = x0 + 1; x < x1; x += 2) p.p(x === x0 + 1 && x === x1 - 1 ? 'village/Roof_Wooden_2x1' : x === x0 + 1 ? 'village/Roof_Wooden_2x1_L' : x === x1 - 1 ? 'village/Roof_Wooden_2x1_R' : 'village/Roof_Wooden_2x1_Center', x, y, z, 0, prof);
  for (const x of [x0, x1]) p.p('village/Corner_Exterior_Wood', x, y - 3 * prof, z + 1.35 * prof, 0, prof);
}
function enseigne(p: Pose, x: number, z: number, g: number) { p.p(hasard(g, 77) < 0.5 ? 'props/Banner_1' : 'props/Banner_2', x, 3.4, z, -PI / 2, 0.8); }
function lanterne(p: Pose, x: number, z: number, y = 1.5) { p.p('props/Lantern_Wall', x, y, z + 0.08, 0, 0.8); p.lum(x, y + 0.4, z + 0.95); }

function batir(m: Chantier, v: Village, b: Bat, index: number) {
  const x = v.x + b.x, z = v.z + b.z, g = index * 53 + v.poi.length * 911, st = STYLES[v.poi], teinte = b.toit ?? st.toit, mur = b.mur ?? st.mur, { w, d, n } = b;
  const p = new Pose(m, x, b.t === 'pilotis' ? PLANCHER : m.sol(x, z) - 0.06, z, b.yaw), H = n * 3, porte = Math.floor(w / 4) - (w % 4 === 0 && hasard(g) < 0.5 ? 1 : 0);
  const pignon = b.pignon ?? false, r = (k: number) => hasard(g, k, 9);
  if (b.t === 'desert') return maisonDesert(p, b, g, mur, porte);
  if (b.t === 'pilotis') { // plancher, poteaux, puis la maison ordinaire dessus
    const fx = w / 2 + 1, fz = d / 2 + 1;
    for (let i = -fx + 1; i < fx; i += 2) for (let k = -fz + 1; k <= fz + 1; k += 2) p.p('village/Floor_WoodDark', i, -0.02, k);
    for (const i of [-fx, 0, fx]) for (const k of [-fz, 0, fz]) p.p('village/Corner_Exterior_Wood', i, -3.1, k, 0, 1.03);
    for (let i = -fx + 1; i < fx; i += 2) { p.p('village/HoleCover_Straight', i, -0.12, -fz + 1); p.p('village/HoleCover_Straight', i, -0.12, fz + 1, PI, 1); if (Math.abs(i) > 1.5 && r(i + 60) < 0.7) p.p('village/Balcony_Cross_Straight', i, 0.05, fz + 1); }
    p.tablier(0, 1, fx, fz + 1, PLANCHER);
  }
  murs(p, 0, 0, w, d, n, g, { pierre: b.pierre, mur, porte: b.t === 'ecurie' || b.t === 'chapelle' ? -1 : porte, arches: b.t === 'ecurie', fenetres: b.t === 'ferme' ? 0.6 : b.t === 'tour' || b.t === 'ecurie' ? 0.45 : 1, rond: b.t === 'chapelle' || b.t === 'palais' ? true : undefined });
  p.boite(0, 0, w / 2 + 0.15, d / 2 + 0.15, H + 2.5);
  if (b.t === 'tour') { p.p('village/Roof_Tower_RoundTiles', 0, H + 0.1, 0, 0, 1, teinte); lanterne(p, 1.2, d / 2); return; }
  if (pignon) toit(p, 0, H, 0, w, d, true, teinte, mur); else toit(p, 0, H, 0, d, w, false, teinte, mur);
  const portee = pignon ? w : d, faite = H + { 4: 3.4, 6: 4.4, 8: 5.4 }[portee]!;
  if (b.aile) { // volume en équerre, pignon sur rue
    const ax = w / 2 - 2; murs(p, ax, d / 2 + 1, 4, 2, n, g + 400, { pierre: b.pierre, mur, porte: -1, fenetres: 1.2 }); toit(p, ax, H, d / 2 - 1, 4, 6, true, teinte, mur); p.boite(ax, d / 2 + 1, 2.15, 1.15, H + 2);
  }
  // cheminée sur un pan du toit
  if (b.t !== 'ecurie' && b.t !== 'chapelle') { const q = portee * 0.24, l = ((pignon ? d : w) / 2 - 1.4) * (r(1) < 0.5 ? 1 : -1); p.p(r(2) < 0.5 ? 'village/Prop_Chimney' : 'village/Prop_Chimney2', pignon ? q : l, faite - 2.75, pignon ? l : -q, pignon ? 0 : PI / 2, 1, mur); }
  // lucarnes sur le pan visible de la rue
  if (!pignon && portee >= 6 && n > 1 && !b.aile) for (const lx of w >= 10 ? [-w / 4, w / 4] : [r(3) < 0.5 ? -1.4 : 1.4]) p.p('village/Roof_Dormer_RoundTile', lx, H + 0.55, d / 2 - 2.05, -PI / 2, 0.9, teinte);
  const px = -w / 2 + 1 + 2 * porte, dz = d / 2;
  if (b.t !== 'ecurie' && b.t !== 'chapelle') lanterne(p, px + 1.05, dz);
  if (b.enseigne) enseigne(p, Math.min(w / 2 - 0.2, px + 2.4), dz + 0.1, g);
  // lierre, bacs, banc, bûches : chaque maison a son désordre
  if (b.t !== 'pilotis' && b.t !== 'chapelle') {
    if (r(4) < 0.5) p.p(['village/Prop_Vine1', 'village/Prop_Vine2', 'village/Prop_Vine5'][Math.floor(r(5) * 3)], w / 2 + 0.12, Math.min(H, 5) - 0.6, d / 4 - 0.5, PI / 2);
    if (r(6) < 0.45) p.o('props/Bench', px + (px > 0 ? -2.6 : 2.6), dz + 0.7);
    if (r(7) < 0.4) p.o('perso/tas_buches', -w / 2 - 0.8, -d / 5, PI / 2);
    if (r(8) < 0.6) { p.o('props/Barrel', w / 2 - 0.5, dz + 0.6); if (r(9) < 0.5) p.o('props/Bucket_Wooden_1', w / 2 - 1.2, dz + 0.6); }
    if (r(10) < 0.55) for (const s of [-1, 1]) if (r(11 + s) < 0.7) p.o('nature/Bush_Common_Flowers', px + s * 1.7, dz + 0.75, r(12) * 6, 0.45);
  }
  if (b.balcon || b.t === 'palais') { // balcon au-dessus de la porte, sur jambes de force
    for (const s of [-1, 0, 1]) { const bx = px + s * 2; if (Math.abs(bx) > w / 2) continue; p.p('village/Floor_WoodDark', bx, 3.05, dz + 1); p.p('village/Balcony_Simple_Straight', bx, 3.15, dz + 1); }
    for (const s of [-1.5, 1.5]) if (Math.abs(px + s * 2) < w / 2 + 0.5) p.p('village/Prop_Support', px + s * 1.9, 0.05, dz);
  }
  switch (b.t) {
    case 'auberge':
      for (let i = 0; i < 2; i++) { p.o('props/Table_Large', -w / 2 + 1.8 + i * (w - 3.6), dz + 3.2, 0.1 * i); for (const s of [-1, 1]) p.o('props/Bench', -w / 2 + 1.8 + i * (w - 3.6), dz + 3.2 + s * 1, 0.1 * i); p.p('props/Mug', -w / 2 + 1.5 + i * (w - 3.6), 0.86, dz + 3.1); }
      p.o('props/Barrel_Holder', -w / 2 - 0.9, 0, -PI / 2); p.o('props/Barrel', -w / 2 - 0.8, 1.6); p.o('props/Barrel', -w / 2 - 1.3, 2.3); break;
    case 'boutique':
      p.o('props/Stall_Empty', px + (px > 0 ? -3 : 3), dz + 1.5); p.o('props/FarmCrate_Apple', px + (px > 0 ? -3.4 : 2.7), dz + 2.6, 0.2); p.o('props/FarmCrate_Carrot', px + (px > 0 ? -2.6 : 3.5), dz + 2.7, -0.1); p.o('props/Crate_Wooden', -w / 2 + 0.6, dz + 0.8, 0.3); p.o('props/Bag', -w / 2 + 1.5, dz + 0.7, 1); break;
    case 'forge': { // atelier ouvert sous appentis
      const s = px > 0 ? -1 : 1, x0 = s > 0 ? px + 1.6 : -w / 2 - 0.4, x1 = s > 0 ? w / 2 + 0.4 : px - 1.6, c = (x0 + x1) / 2;
      appentis(p, c - 2, c + 2, dz + 0.1, 3.9, 1.5); p.o('props/Anvil_Log', c + 0.7, dz + 2, 0.4); p.o('props/Whetstone', c - 1.4, dz + 2.1, 0.3); p.o('props/WeaponStand', c + s * 3.2, dz + 1.4, -s * 0.5); p.o('props/Workbench', c - 0.3, dz + 0.75); p.o('props/Cauldron', c + 1.8, dz + 0.9, 0, 0.8); p.o('props/Barrel', -w / 2 - 0.7, dz - 1);
      p.lum(c + 1.6, 1.2, dz + 1.4, '#ff8a3a', 13); break; }
    case 'ecurie':
      for (const i of [-w / 2 - 1.4, w / 2 + 1.4]) p.o('perso/botte_foin', i, dz - 1, i); for (let i = -w / 2 + 1; i <= w / 2 - 1; i += 2) if (Math.abs(i) > 2) p.o('village/Prop_WoodenFence_Extension1', i, dz + 2); for (const s of [-1, 1]) p.o('village/Prop_WoodenFence_Extension1', s * w / 2, dz + 1, PI / 2);
      p.o('perso/meule_foin', w / 2 - 2, -d / 2 - 2); p.o('props/Bucket_Metal', -w / 2 + 1.5, dz + 1); lanterne(p, 0, dz, 2.1); break;
    case 'ferme': p.o('village/Prop_Wagon', -w / 2 - 2.6, 1, 0.3); p.o('perso/meule_foin', -w / 2 - 2.8, -d / 2 - 1); p.o('perso/botte_foin', w / 2 + 1.6, -1, 1); break;
    case 'chapelle': // clocher contre la façade
      murs(p, 0, dz + 2, 4, 4, n + 2, g + 60, { pierre: true, mur, porte: 0, rond: true, fenetres: 0.9 }); p.p('village/Roof_Tower_RoundTiles', 0, (n + 2) * 3 + 0.1, dz + 2, 0, 1, teinte); p.boite(0, dz + 2, 2.15, 2.15, H + 8);
      for (const s of [-1, 1]) { p.o('nature/Bush_Common_Flowers', s * 3, dz + 1.2, s, 0.5); p.o('props/CandleStick_Stand', s * 1.7, dz + 4.6); } p.lum(0, 1.6, dz + 4.8); break;
    case 'palais': { // deux tours d'angle, perron, bannières, gardes de pierre
      for (const s of [-1, 1]) { const q = new Pose(m, p.mx(s * (w / 2 + 1), dz - 1), p.y, p.mz(s * (w / 2 + 1), dz - 1), p.yaw); murs(q, 0, 0, 4, 4, 4, g + 90 + s, { pierre: true, mur, porte: -1, fenetres: 0.7 }); q.p('village/Roof_Tower_RoundTiles', 0, 12.1, 0, 0, 1, teinte); q.boite(0, 0, 2.15, 2.15, 15); p.o('perso/statue_garde', s * 3.4, dz + 3.4, 0, 0.75); p.o('perso/banniere', s * 5.4, dz + 3.6); }
      break; }
    case 'banque': for (const s of [-1, 1]) p.o('perso/lampadaire', px + s * 2.6, dz + 1.6, s < 0 ? 0 : PI); p.o('props/Chest_Wood', w / 2 - 1.1, dz + 0.7, 0.1); break;
    case 'longue': p.o('perso/tas_buches', w / 2 + 0.8, 0, PI / 2); p.p('perso/os_defense', px - 1.3, 0.2, dz + 0.5, PI / 2, 0.42); p.p('perso/os_defense', px + 1.3, 0.2, dz + 0.5, -PI / 2, 0.42); break;
  }
}
/** Maison du désert : murs de pierre ocre, toit-terrasse à parapet, vélum devant la porte. */
function maisonDesert(p: Pose, b: Bat, g: number, mur: string | undefined, porte: number) {
  const { w, d, n } = b, H = n * 3, dz = d / 2, px = -w / 2 + 1 + 2 * porte;
  for (let e = 0; e < n; e++) { // l'étage est en retrait : terrasse sur le devant
    const D = e ? d - 2 : d, z0 = e ? -1 : 0;
    murs(p, 0, z0, w, D, 1, g + e * 97, { pierre: true, mur, porte, rond: true, y0: e * 3, fenetres: 0.7 });
    for (let i = -w / 2 + 1; i < w / 2; i += 2) for (let k = -D / 2 + 1; k < D / 2; k += 2) p.p('village/Floor_Brick', i, e * 3 + 3.1, z0 + k, 0, 1, mur);
    const y = e * 3 + 3.02; // parapet et poutres apparentes
    for (let i = -w / 2 + 1; i < w / 2; i += 2) { p.p('village/HoleCover_Straight', i, y + 0.28, z0 + D / 2 - 1.0, PI, 1, mur); p.p('village/HoleCover_Straight', i, y + 0.28, z0 - D / 2 + 1.0, 0, 1, mur); }
    for (let k = -D / 2 + 1; k < D / 2; k += 2) { p.p('village/HoleCover_Straight', w / 2 - 1.0, y + 0.28, z0 + k, -PI / 2, 1, mur); p.p('village/HoleCover_Straight', -w / 2 + 1.0, y + 0.28, z0 + k, PI / 2, 1, mur); }
  }
  p.boite(0, 0, w / 2 + 0.15, dz + 0.15, H + 0.4); lanterne(p, px + 1.05, dz);
  if (hasard(g, 5) < 0.6) p.p('props/Stall_Empty', px + (px > 0 ? -2.4 : 2.4), 0, dz + 0.7, 0, 1); else p.o('props/Vase_2', px + (px > 0 ? -1.6 : 1.6), dz + 0.6);
  if (n > 1) { p.p('props/Vase_4', w / 2 - 0.7, 3.12, dz - 0.7); p.p('props/Bench', 0, 3.12, dz - 1.4); }
  p.o('props/Vase_2', -w / 2 + 0.5, dz + 0.6, 0, 1.2); p.o('props/Vase_4', -w / 2 + 1.1, dz + 0.7, 0, 1.3); if (hasard(g, 6) < 0.5) p.o('props/Bag', w / 2 + 0.7, 0.4, 1);
  if (b.enseigne) enseigne(p, Math.min(w / 2 - 0.2, px + 2.4), dz + 0.1, g);
}

// ═════════════ Décors des lieux (repère du lieu : +Z = son orientation)
const FEU = '#ff8a3a';
const feu = (s: Pose, x: number, z: number, k = 1) => { s.o('perso/feu_camp', x, z, x, k); s.lum(x, 1.2, z, FEU, 15 * k); };
/** n objets sur un arc (degrés, 0 = devant), tournés vers le centre ou vers l'extérieur. */
function arc(s: Pose, asset: string, r: number, a0: number, a1: number, n: number, o: { s?: number; dehors?: boolean; tint?: string; jeu?: number; dy?: number } = {}) {
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (n > 1 ? i / (n - 1) : 0), j = (hasard(i, r * 10, 7) - 0.5) * (o.jeu ?? 0), [x, z] = polaire(a + j * 8, r + j * 2); s.o(asset, x, z, (a + (o.dehors ? 0 : 180)) * PI / 180 + j, (o.s ?? 1) * (1 + j * 0.25), { tint: o.tint, dy: o.dy }); }
}
/** Entrée de mine ou de donjon : porte adossée au rocher, falaises et éboulis sur les côtés. */
function antre(s: Pose, porte: string, o: { roc?: string; petits?: string[]; tint?: string; cote?: number } = {}) {
  const c = o.cote ?? 15.5, roc = o.roc ?? 'perso/falaise';
  s.o(porte, 0, -5.6);
  for (const k of [-1, 1]) { s.o(roc, k * c, -8, k * -0.32, 1, { tint: o.tint, dy: -0.8 }); s.o(roc, k * (c + 13), -2, k * -0.85, 0.75, { tint: o.tint, dy: -1 }); (o.petits ?? ['perso/rocher_1', 'perso/rocher_3']).forEach((a, i) => s.o(a, k * (c - 5 + i * 5), 0.6 + i * 2.4, k * i, 0.5 - i * 0.1, { tint: o.tint, dy: -0.4 })); }
}
const autel = (s: Pose) => { s.o('perso/autel_teleport', 0, 0); s.lum(0, 2.5, 0, '#ffd97a', 14); arc(s, 'perso/borne', 5.4, 45, 315, 4, { dehors: true }); };
const coffre = (s: Pose, x = 0, z = 0, yaw = 0) => s.o('props/Chest_Wood', x, z, yaw);
const caisses = (s: Pose, x: number, z: number, k = 0) => { s.o('props/Crate_Wooden', x, z, k); s.o('props/Crate_Wooden', x + 1, z + 0.2, k + 0.4, 0.9); s.o('props/Barrel', x + 0.3, z + 1.1); s.p('props/Bag', x + 0.1, 0.86, z, k + 1, 0.8); };

const DECORS: Record<string, (s: Pose) => void> = {
  // ── Hautebrise
  autel_hautebrise: (s) => { s.o('perso/autel_teleport', 0, 0); s.lum(0, 2.5, 0, '#ffd97a', 14); for (const k of [-1, 1]) { s.o('perso/statue_dame', k * 5.2, -3.4, k * -0.3, 0.8); s.o('nature/Bush_Common_Flowers', k * 5, 0.8, k, 0.6); } },
  porte_failles: (s) => { s.o('perso/portail_failles', 0, -1); s.lum(0, 4, 0.5, '#5cc4a8', 20); for (const k of [-1, 1]) { s.o('perso/obelisque', k * 8, 2, 0, 0.6); s.o('perso/lampadaire', k * 5.5, 5.5, k < 0 ? 0 : PI); } },
  ponton_reflets: (s) => { arc(s, 'nature/CommonTree_2', 13, 110, 250, 4, { jeu: 1 }); s.o('props/Bench', -4, -3, 0.2); s.o('props/Bench', 4.5, -3.4, -0.3); s.o('perso/lampadaire', 0, -4.5); s.lum(0.6, 3.4, -4.5); s.o('props/Bucket_Wooden_1', 2, -2); s.o('nature/Rock_Medium_2', -9, 2, 1, 0.9); },
  ilot_noye: (s) => { coffre(s, 0, 0, 2.6); s.o('perso/statue_brisee', -3.4, -2.2, 0.7, 0.9); s.o('nature/CommonTree_5', 4, -3.6, 1, 0.9); s.o('perso/barque', -6, 6.5, 0.8, 1); s.o('perso/roseaux_1', 7, 4); s.o('perso/roseaux_2', -8.5, 2); s.o('nature/Bush_Common_Flowers', 2.4, 3, 1, 0.8); },
  tour_guetteur: (s) => { s.o('perso/ruine_tour', 0, -5, 0.4); s.o('perso/ruine_mur', -8.5, 0, 1.1); s.o('perso/ruine_mur', 8.8, -2, -1.2); coffre(s, 2, 2.2, 0.4); s.o('perso/tronc_couche', -5, 6.6, 0.5); feu(s, -1, 6); s.o('perso/tente_1', 6.4, 5.6, -0.9, 0.85); },
  arche_serments: (s) => { s.o('perso/arche_elfique', 0, 0, 0, 1.25); s.lum(0, 3, 0, '#ffd97a', 15); arc(s, 'perso/menhir', 14, 30, 330, 6, { jeu: 0.6 }); for (const k of [-1, 1]) s.o('perso/ruine_colonne', k * 7.5, 1.5); s.o('perso/ruine_colonne_brisee', -6, 9, 0.8); s.o('perso/statue_brisee', 9.6, -8, 2); },
  camp_ecorcheurs: (s) => { feu(s, 0, 0); arc(s, 'perso/tente_1', 9, 130, 235, 3, { jeu: 0.5 }); s.o('perso/tour_guet', -11, 8, 0.6); arc(s, 'perso/palissade', 17, 70, 290, 14, { dehors: true, jeu: 0.3 }); arc(s, 'perso/pieux', 18, 20, 50, 2, { dehors: true }); arc(s, 'perso/pieux', 18, 310, 340, 2, { dehors: true }); s.o('village/Prop_Wagon', 8, 6, 2.1); caisses(s, 5, -9.6); caisses(s, 10.4, 2, 0.5); s.o('perso/banniere_camp', 4.4, 14); s.o('props/Cage_Small', -6.5, -3, 0.4, 1.5); s.o('perso/tronc_couche', 0, 4.2, 1.5, 0.6); s.o('props/WeaponStand', -3.8, -7, 0.3); },
  gue_vieux_croc: (s) => { s.o('perso/rocher_2', -9, -9, 0.6, 1.1, { dy: -0.6 }); s.o('perso/rocher_1', 0, -13, 2, 1, { dy: -0.4 }); s.o('perso/os_cotes', 5, 2, 0.8, 0.35); s.o('perso/os_crane', -4, 4, 2, 0.28); s.o('perso/tronc_couche', 9, -6, 0.9); arc(s, 'nature/DeadTree_3', 17, 120, 230, 3, { s: 0.6, jeu: 1 }); },
  moulin_quatre_vents: (s) => { moulin(s, 0, -4); s.o('village/Prop_Wagon', -7.4, 2, 0.5); s.o('perso/meule_foin', 6.6, 0.6); s.o('perso/botte_foin', 7.6, 3, 1); s.o('props/Bag', 2.6, 1.6, 1); s.o('props/Bag', 3.3, 1.3, 2.2); champ(s, 16, 6, 9, 14, 0.1); cloture(s, [[11, -2], [21.5, -2], [21.5, 14.5], [11, 14.5]]); },
  // ── Valdoré
  mine_cuivre_creux: (s) => { antre(s, 'perso/entree_mine'); s.o('village/Prop_Wagon', -7.5, 7, 0.7); caisses(s, 6.4, 4.4, 0.3); s.o('perso/tas_buches', 8.4, 8, 0.4); s.o('perso/panneau', 4.6, 10, 0.3); for (const k of [-1, 1]) { s.o('perso/lampadaire', k * 5, 2.4, k < 0 ? 0 : PI); s.lum(k * 4.4, 3.3, 2.4); } s.o('perso/tente_1', -12.5, 11, 1.2); feu(s, -8, 13, 0.8); s.p('props/Pickaxe_Bronze', 7.5, 1.2, 4.6, 0.4); },
  entree_crypte: (s) => { antre(s, 'perso/porte_crypte', { cote: 12, petits: ['nature/Rock_Medium_1', 'nature/Rock_Medium_3'] }); for (const k of [-1, 1]) { s.o('perso/statue_garde', k * 5.4, 1.6); s.o('props/CandleStick_Stand', k * 3.4, 1.8); s.lum(k * 3.4, 1.6, 1.8, '#ffc46a', 8); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (hasard(i, j, k + 3) < 0.8) s.o('perso/borne', k * (7 + i * 3.1), 6.5 + j * 4, (hasard(i, j, 5) - 0.5) * 0.5, 0.95); s.o('nature/DeadTree_' + (k + 3), k * 15, 11, k, 0.62); } cloture(s, [[-18, 4], [-18, 20], [-4, 20]], 'village/Prop_MetalFence_Simple'); cloture(s, [[4, 20], [18, 20], [18, 4]], 'village/Prop_MetalFence_Simple'); },
  camp_groinefosse: (s) => { feu(s, 0, 1); s.o('props/Cauldron', 0, 1, 0, 1.3); arc(s, 'perso/tente_2', 10, 110, 250, 3, { s: 0.8, jeu: 0.6 }); s.o('perso/totem_2', -5, 9, 0.2); s.o('perso/totem_2', 5, 9, -0.2); arc(s, 'perso/pieux', 16, 25, 335, 12, { dehors: true, jeu: 0.6 }); s.o('perso/os_crane', -7, 4, 1, 0.3); caisses(s, 6, -3, 0.8); s.o('perso/banniere_camp', 7.6, 7.6); s.o('village/Prop_Wagon', -9, -1.5, 2.6); s.o('props/FarmCrate_Carrot', 3, 4, 1); },
  chapelle_sans_cloche: (s) => { s.o('perso/ruine_tour', 0, -9, 0.2, 0.9); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) s.o(i === 1 && k > 0 ? 'perso/ruine_arche' : 'perso/ruine_mur', k * 5.4, -2 + i * 6, PI / 2, 1); s.o('perso/ruine_arche', 0, 14, 0); for (let i = 0; i < 3; i++) s.o('props/Bench', (i - 1) * 0.3, 1 + i * 3, (i - 1) * 0.15); s.o('props/CandleStick_Stand', 0, -3.2); s.lum(0, 1.7, -3.2, '#ffc46a', 9); s.o('nature/CommonTree_4', 2.2, 5.4, 1, 0.9); arc(s, 'perso/borne', 14, 60, 120, 4, { jeu: 1 }); },
  trois_epouvantails: (s) => { for (let i = 0; i < 3; i++) s.o('perso/epouvantail', -6 + i * 6, -2 - (i % 2) * 3, (i - 1) * 0.4, 1.1); champ(s, -8, -9, 11, 12); champ(s, 8, -9, 11, 12); champ(s, 15, 6, 8, 9); s.o('perso/meule_foin', -14, 3); s.o('perso/meule_foin', -10.4, 5, 1, 0.85); s.o('perso/panneau', 1.6, 7, 0.2); s.o('props/Bench', -3, 6, PI); },
  clos_sanglier_roi: (s) => { cloture(s, [[-15, 10], [-15, -13], [4, -15]]); cloture(s, [[15, -6], [14, 12]]); s.o('village/Prop_Wagon', 11, 3, 1.9); s.o('perso/tronc_couche', -7, -7, 0.3); s.o('perso/souche', 6, -9); s.o('perso/os_cotes', -4, 3, 0.4, 0.28); arc(s, 'nature/CommonTree_1', 20, 130, 230, 4, { jeu: 1 }); },
  crique_contrebande: (s) => { coffre(s, 2, -5, 0.3); s.o('perso/barque', -4, 6, 0.4); s.o('perso/barque', 6, 8, -0.5); caisses(s, 5, -3); caisses(s, -6, -5, 1); feu(s, -1, -1, 0.8); s.o('perso/rocher_1', -12, -6, 1, 1.1, { dy: -0.5 }); s.o('perso/rocher_3', 11, -8, 0.4, 0.9, { dy: -0.4 }); s.o('perso/lampadaire', 0, 3, 0, 0.8); s.lum(0.5, 2.8, 3); },
  phare_dernier_regard: (s) => { const q = new Pose(s.m, s.mx(0, -4), s.y, s.mz(0, -4), s.yaw); murs(q, 0, 0, 4, 4, 6, 808, { pierre: true, porte: 0, rond: true, fenetres: 0.35 }); q.p('village/Roof_Tower_RoundTiles', 0, 18.1, 0); q.boite(0, 0, 2.15, 2.15, 22); s.lum(0, 17, -4, '#ffd97a', 34); s.o('perso/barque', -8, 5, 0.8); caisses(s, 5, 0); s.o('props/Bench', 4, 5, 0.4); arc(s, 'nature/Rock_Medium_1', 15, 100, 260, 6, { jeu: 1 }); },
  // ── Bois d'Ambrelune
  mine_ambre_noir: (s) => { antre(s, 'perso/entree_mine', { petits: ['perso/rocher_1', 'perso/champi_geant_3'] }); s.o('perso/tronc_couche', -9, 6, 0.4); s.o('village/Prop_Wagon', 8, 6.5, -0.6); caisses(s, -6.5, 4, 0.5); for (const k of [-1, 1]) { s.o('perso/lampadaire', k * 5, 2.4, k < 0 ? 0 : PI); s.lum(k * 4.4, 3.3, 2.4, '#ffa03c'); } s.o('perso/champi_geant_1', 13, 8, 1, 0.8); s.o('perso/panneau', 4.6, 11, 0.3); },
  entree_racines: (s) => { antre(s, 'perso/entree_racines', { petits: ['perso/racine_arche', 'perso/champi_geant_1'] }); arc(s, 'nature/TwistedTree_2', 25, 115, 245, 4, { jeu: 1, dehors: true }); for (const k of [-1, 1]) { s.o('perso/arche_elfique', 0, 13 + k * 4, 0, 0.75); s.o('perso/champi_geant_2', k * 12, 8, k, 0.6); s.lum(k * 6, 2, 4, '#ffb04a', 12); } arc(s, 'nature/Mushroom_Common', 7, 0, 330, 11, { jeu: 1, s: 1.6 }); },
  soeurs_muettes: (s) => { for (let i = 0; i < 9; i++) { const [x, z] = polaire(i * 40, 11); s.o('perso/menhir', x, z, i * 40 * PI / 180, 1 + hasard(i, 4) * 0.35); } s.o('perso/statue_dame', 0, 0, 0, 1.05); s.lum(0, 2.5, 1.6, '#ffd97a', 12); arc(s, 'nature/TwistedTree_4', 24, 0, 300, 5, { jeu: 1 }); arc(s, 'nature/Plant_7_Big', 5, 0, 315, 8, { jeu: 1 }); },
  bivouac_coupe_seve: (s) => { feu(s, 0, 0); arc(s, 'perso/tente_1', 9.5, 140, 260, 3, { jeu: 0.6 }); for (let i = 0; i < 6; i++) s.o(i % 2 ? 'perso/souche' : 'perso/tronc_couche', 8 + (i % 3) * 5, 5 - i * 3.4, i * 0.8); arc(s, 'perso/tas_buches', 13, 70, 105, 3, { jeu: 0.3 }); s.o('village/Prop_Wagon', -10, 7, 2.4); s.o('perso/banniere_camp', 4, 11); s.o('props/Workbench', -4, -8, 0.2); s.o('props/Whetstone', -6.5, -6); arc(s, 'perso/pieux', 18, 300, 345, 3, { dehors: true }); arc(s, 'perso/pieux', 18, 15, 60, 3, { dehors: true }); },
  clairiere_cerf_lige: (s) => { s.o('perso/arche_elfique', 0, -15, 0, 1); arc(s, 'nature/TwistedTree_1', 27, 60, 330, 7, { jeu: 1, dehors: true }); arc(s, 'nature/Flower_4_Group', 15, 0, 340, 14, { jeu: 1, s: 0.6 }); arc(s, 'perso/champi_geant_3', 19, 40, 300, 5, { jeu: 1, s: 0.7 }); s.o('perso/os_crane', 5, 5, 0.6, 0.25); },
  cascade_fil_or: (s) => { s.o('props/Bench', -3, 2, 0.3); s.o('perso/panneau', 3.4, 4, 0.2); arc(s, 'perso/rocher_1', 14, 110, 250, 4, { jeu: 1, s: 0.8, dy: -0.4 }); arc(s, 'nature/TwistedTree_3', 19, 60, 290, 4, { jeu: 1 }); s.o('perso/tronc_couche', 6, -3, 1.1); s.o('perso/lampadaire', -5.5, 1); s.lum(-5, 3.4, 1); },
  souche_offrandes: (s) => { s.o('perso/souche', 0, 0, 0, 2.6); coffre(s, 0, 3.6, 0.1); for (let i = 0; i < 5; i++) s.p('props/Candle_' + (1 + i % 2), Math.cos(i * 1.3) * 1.2, 2.55, Math.sin(i * 1.3) * 1.2, i, 1.5); s.lum(0, 3.4, 0, '#ffc46a', 10); arc(s, 'nature/Mushroom_Common', 4.4, 60, 300, 7, { jeu: 1, s: 1.5 }); arc(s, 'perso/racine_arche', 9, 100, 260, 3, { jeu: 0.6 }); },
  tour_veuve_rousse: (s) => { s.o('perso/ruine_tour', 0, -4, 1.2, 1.05); arc(s, 'perso/ruine_mur', 12, 70, 290, 5, { jeu: 0.6, dehors: true }); s.o('perso/statue_dame', -5, 6, 0.4, 0.8); coffre(s, 3.4, 3.4, -0.4); s.o('nature/TwistedTree_5', 10, 5, 1); s.o('nature/Bush_Common', -8, 1, 1, 1.1); },
  // ── Marais de Fangebrume
  galeries_noyees: (s) => { antre(s, 'perso/entree_mine', { petits: ['perso/rocher_1', 'perso/souche'], tint: '#a9b39a' }); s.o('perso/barque', -8, 9, 0.8); caisses(s, 6.5, 4, 1); for (const k of [-1, 1]) { s.o('perso/lampadaire', k * 5, 2.4, k < 0 ? 0 : PI); s.lum(k * 4.4, 3.3, 2.4, '#d8e07a'); s.o('perso/roseaux_2', k * 10, 8, k); s.o('perso/roseaux_1', k * 12, 11, k); } s.o('perso/panneau', 4.6, 11, -0.4); },
  temple_englouti: (s) => { s.o('perso/entree_temple', 0, -6); for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) s.o(i % 3 === 1 ? 'perso/ruine_colonne_brisee' : 'perso/ruine_colonne', k * 7.5, 2 + i * 6, i, 1.15); s.o('perso/statue_dame', k * 4, 24, 0, 1.05); s.o('perso/ruine_mur', k * 13, -4, k * 0.3, 1.2); s.o('perso/ruine_mur', k * 19, -1, k * 0.6, 1.1); s.o('nature/DeadTree_1', k * 21, 8, k, 0.8); s.lum(k * 5, 2.4, 3, '#7fd0c0', 14); s.o('perso/roseaux_2', k * 15, 16, k); } },
  clocher_englouti: (s) => { s.o('perso/ruine_tour', 0, -3, 0.7, 1.15, { dy: -2.6 }); s.o('perso/ruine_mur', -9, 3, 0.8, 1, { dy: -0.8 }); s.o('perso/ruine_arche', 7, 5, -0.6, 1, { dy: -0.7 }); s.o('perso/barque', 3, 9, 1.4); s.o('nature/DeadTree_2', -10, -9, 1, 0.8); arc(s, 'perso/roseaux_2', 13, 30, 330, 9, { jeu: 1 }); arc(s, 'perso/borne', 9, 200, 260, 4, { jeu: 1 }); },
  radeaux_ecailles: (s) => { feu(s, 0, 0); arc(s, 'perso/tente_2', 10, 130, 240, 3, { s: 0.85, jeu: 0.6, tint: '#a8b890' }); arc(s, 'perso/totem_1', 14, 20, 340, 4, {}); arc(s, 'perso/pieux', 17, 60, 300, 8, { dehors: true, jeu: 0.6 }); s.o('perso/barque', 9, 8, 0.7); s.o('perso/barque', -11, 9, -0.4); caisses(s, 6, -3); s.o('props/Cage_Small', -5, 4, 0.4, 1.4); arc(s, 'perso/roseaux_1', 20, 0, 330, 10, { jeu: 1 }); },
  mare_mere_crapaude: (s) => { arc(s, 'perso/nenuphar_2', 9, 0, 300, 5, { jeu: 1 }); arc(s, 'perso/roseaux_2', 16, 20, 340, 12, { jeu: 1 }); arc(s, 'nature/DeadTree_4', 22, 70, 290, 4, { s: 0.7, jeu: 1 }); s.o('perso/os_crane', 6, -9, 2.4, 0.4); s.o('perso/tronc_couche', -9, -7, 0.4); arc(s, 'perso/champi_geant_1', 19, 130, 230, 3, { jeu: 1, tint: '#b8c890' }); },
  arbre_lanternes: (s) => { s.o('nature/TwistedTree_2', 0, -3, 0.4, 1.5, { tint: '#9db07a' }); for (let i = 0; i < 7; i++) { const [x, z] = polaire(i * 51, 4 + (i % 3) * 2.2); s.p('props/Lantern_Wall', x, 4.4 + (i % 4) * 1.1, z - 3, i, 0.9); s.lum(x, 4.6 + (i % 4) * 1.1, z - 3, '#ffcf6a', 9); } s.o('props/Bench', 0, 5, PI); s.o('perso/panneau', 4, 6, 0.4); arc(s, 'nature/Fern_1', 9, 40, 320, 6, { jeu: 1, s: 0.45 }); },
  barque_personne: (s) => { s.o('perso/barque', 0, 1, 0.7, 1.1); coffre(s, 2.6, -1, -0.3); s.o('perso/lampadaire', -2.4, -1.6, 0, 0.8); s.lum(-2, 2.7, -1.6, '#d8e07a', 12); s.o('nature/DeadTree_5', -7, -6, 2, 0.6); arc(s, 'perso/roseaux_1', 8, 40, 320, 7, { jeu: 1 }); },
  // ── Dunes de Cendrécarlate
  carriere_sang_soleil: (s) => { antre(s, 'perso/entree_mine', { roc: 'perso/pilier_gres_1', petits: ['perso/pilier_gres_2', 'perso/rocher_1'], cote: 14 }); s.o('village/Prop_Wagon', -8, 7, 0.4); s.o('village/Prop_Wagon', 9, 9, -2.2); caisses(s, 6.4, 4, 0.2); s.o('perso/tente_1', -13, 12, 1.1, 1, { tint: '#e8c890' }); for (const k of [-1, 1]) { s.o('perso/lampadaire', k * 5, 2.4, k < 0 ? 0 : PI); s.lum(k * 4.4, 3.3, 2.4); } s.o('perso/panneau', 4.6, 12, 0.2); },
  tombeau_scarabee: (s) => { antre(s, 'perso/entree_tombeau', { roc: 'perso/pilier_gres_1', petits: ['perso/obelisque_brise'], cote: 15 }); for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) s.o(i === 1 ? 'perso/statue_garde' : 'perso/obelisque', k * 7, 5 + i * 9, k > 0 ? -PI / 2 : PI / 2, i === 1 ? 1.1 : 0.8, { tint: '#e8c48a' }); s.o('perso/feu_camp', k * 4.6, 2.2, 0, 0.9); s.lum(k * 4.6, 1.4, 2.2, FEU, 14); } },
  colonnes_khemsar: (s) => { for (let i = 0; i < 6; i++) for (const k of [-1, 1]) s.o(hasard(i, k + 2, 8) < 0.62 ? 'perso/ruine_colonne' : 'perso/ruine_colonne_brisee', k * 6, -15 + i * 6, i, 1.25, { tint: '#eccb96' }); s.o('perso/obelisque', 0, -21, 0, 1); s.o('perso/obelisque_brise', 0, 21, 0.4); s.o('perso/statue_brisee', 11, 6, 1, 1.3, { tint: '#eccb96' }); s.o('perso/ruine_arche', 0, 12, 0, 1.3, { tint: '#eccb96' }); s.o('perso/ruine_mur', -13, -8, 1.3, 1.1, { tint: '#eccb96' }); s.o('perso/ruine_mur', 14, -10, -1.1, 1.1, { tint: '#eccb96' }); },
  fosse_dards: (s) => { s.o('perso/os_cotes', 0, -4, 0.3, 0.9); s.o('perso/os_crane', 9, 5, -0.8, 0.8); s.o('perso/tente_1', -11, 4, 1.8, 1, { tint: '#d8b98a' }); s.o('village/Prop_Wagon', -7, 10, 2.8); caisses(s, -10, -3, 0.7); arc(s, 'perso/pilier_gres_2', 21, 110, 260, 5, { jeu: 1, dehors: true }); arc(s, 'perso/cactus_1', 17, 0, 90, 4, { jeu: 1 }); s.o('perso/banniere_camp', 6, 12); },
  arene_ver_roi: (s) => { arc(s, 'perso/pilier_gres_2', 30, 30, 330, 11, { jeu: 1, dehors: true }); arc(s, 'perso/pilier_gres_1', 38, 60, 300, 6, { jeu: 1, dehors: true, s: 0.85, dy: -1 }); s.o('perso/os_colonne', -9, 9, 0.7, 1.1); s.o('perso/os_cotes', 12, -7, 2.2, 0.8); s.o('perso/os_crane', 3, -15, 0.2, 1); arc(s, 'perso/os_defense', 24, 10, 350, 2, { s: 1.2 }); },
  arche_rouge: (s) => { s.o('perso/arche_gres_1', 0, -4, 0, 1.25, { dy: -1 }); s.o('perso/pilier_gres_1', -20, -8, 1, 1, { dy: -0.6 }); s.o('perso/pilier_gres_2', 19, 3, 0.4); s.o('perso/panneau', 4, 10, 0.2); s.o('props/Bench', -4, 9, PI); arc(s, 'perso/cactus_1', 15, 20, 90, 3, { jeu: 1 }); },
  cage_leviathan: (s) => { s.o('perso/os_cotes', 0, 0, 0, 1.5); s.o('perso/os_crane', 0, 17, 0, 1.7); s.o('perso/os_colonne', 0, -16, 0, 1.4); coffre(s, 0, -2, 0.2); s.o('perso/os_defense', -8, 12, 0.6, 1); s.o('perso/buisson_sec', 6, 6); s.o('perso/buisson_sec', -7, -6, 1); },
  // ── Cimes de Givrefer
  mine_givrefer: (s) => { antre(s, 'perso/entree_glace', { petits: ['perso/cristal_glace_1', 'perso/rocher_1'], tint: '#c9d6e2' }); s.o('village/Prop_Wagon', -7.5, 7, 0.7); caisses(s, 6.4, 5, 0.3); for (const k of [-1, 1]) { s.o('perso/lampadaire', k * 5.4, 3, k < 0 ? 0 : PI); s.lum(k * 4.8, 3.3, 3); } s.o('perso/panneau', 4.6, 12, 0.3); feu(s, -11, 11, 0.9); s.o('perso/tente_2', -14.5, 13, 1.2, 0.8); },
  citadelle_loup_blanc: (s) => { s.o('perso/entree_glace', 0, -9, 0, 1.15, { tint: '#c9d6e2' }); for (const k of [-1, 1]) { s.o('perso/rempart', k * 12.5, -6, 0); s.o('perso/rempart_tour', k * 19, -5, 0, 1.2); s.o('perso/rempart', k * 21, 3.5, k * PI / 2); s.o('perso/rempart', k * 21, 11.5, k * PI / 2); s.o('perso/rempart_tour', k * 20.5, 18.5, 0); s.o('perso/statue_garde', k * 6, 4, 0, 1.15); s.o('perso/banniere', k * 9, 1, 0, 1.1); s.o('perso/feu_camp', k * 5.4, 11, 0, 1.2); s.lum(k * 5.4, 1.6, 11, FEU, 16); s.o('perso/rempart', k * 13, 20, 0); s.o('perso/cristal_glace_2', k * 29, -4, k, 1); } s.o('perso/rempart_porte', 0, 20); },
  table_geants: (s) => { for (const k of [-1, 1]) s.o('perso/rocher_1', k * 5, 0, k, 0.85, { dy: -0.3 }); s.o('perso/rocher_2', 0, 0, PI / 2, 1.35, { dy: 3 }); arc(s, 'perso/rocher_3', 17, 30, 330, 6, { s: 0.5, jeu: 0.8, dy: -0.4 }); s.o('perso/os_crane', 9, 9, -0.6, 0.6); s.o('props/Chalice', 0, 8, 0, 6); feu(s, -8, 9, 1.2); },
  camp_dents_longues: (s) => { feu(s, 0, 0, 1.3); arc(s, 'perso/tente_2', 11, 105, 255, 4, { jeu: 0.4 }); arc(s, 'perso/palissade', 20, 35, 325, 22, { dehors: true, jeu: 0.2 }); for (const k of [-1, 1]) { s.o('perso/os_defense', k * 4, 19.5, k > 0 ? PI : 0, 0.9); s.o('perso/tour_guet', k * 14, 12, 0); } s.o('perso/totem_1', 0, -5, 0, 1.2); s.o('props/WeaponStand', 6, 4, -0.8); s.o('perso/banniere_camp', -7, 15); caisses(s, -12, 1, 0.4); s.o('props/Cauldron', 3, -3, 0, 1.4); },
  lac_suspendu: (s) => { arc(s, 'perso/cristal_glace_2', 38, 40, 320, 6, { jeu: 1, s: 0.8 }); arc(s, 'perso/cristal_glace_1', 31, 20, 340, 8, { jeu: 1, s: 0.8 }); arc(s, 'perso/cristal_glace_3', 23, 0, 330, 9, { jeu: 1 }); s.o('perso/epave', 18, -20, 0.6, 0.6, { dy: -1 }); },
  dent_silence: (s) => { s.o('perso/rocher_3', 0, -11, 0, 2.2, { dy: -1 }); s.o('props/Bench', 0, 4, PI); s.o('perso/borne', 3, 5); arc(s, 'perso/rocher_1', 16, 110, 250, 4, { s: 0.8, jeu: 1, dy: -0.5 }); s.o('perso/banniere', -4, 1, 0.2); },
  epave_gel: (s) => { s.o('perso/epave', 0, -3, 0.3, 1.2, { dy: -0.8 }); coffre(s, 6.8, 3, -0.5); arc(s, 'perso/cristal_glace_1', 14, 40, 320, 7, { jeu: 1 }); caisses(s, -7, 6, 0.4); s.o('perso/barque', 9, 8, 1.2); s.o('perso/cristal_glace_2', -10, -9, 1, 0.8); },
  // ── Désolation d'Obsidienne
  forge_obsidienne: (s) => { antre(s, 'perso/entree_obsidienne', { roc: 'perso/basalte_2', petits: ['perso/basalte_1', 'perso/rocher_lave'], cote: 14 }); for (const k of [-1, 1]) { s.o('perso/statue_garde', k * 6.6, 3, 0, 1.1, { tint: '#6a5c5c' }); s.lum(k * 5, 2, 3, '#ff5a22', 16); s.o('props/Chain_Coil', k * 4, 6, k, 1.5); } s.o('props/Anvil_Log', -8, 8, 0.6, 1.6); s.o('props/WeaponStand', 9, 7, -0.6, 1.2); s.o('perso/panneau', 4.6, 13, 0.2); },
  trone_braise: (s) => { antre(s, 'perso/entree_obsidienne', { roc: 'perso/basalte_2', petits: ['perso/rocher_lave', 'perso/basalte_1'], cote: 15 }); for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) { s.o('perso/obelisque', k * 8, 5 + i * 8, 0, 0.75, { tint: '#5a4c50' }); s.lum(k * 8, 2, 5 + i * 8, '#ff5a22', 14); } s.o('perso/os_defense', k * 5, 3, k > 0 ? PI : 0, 1.5); s.o('perso/rocher_lave', k * 13, 16, k); } s.o('perso/os_crane', 0, 27, 0.2, 1.1); },
  porte_ashkarn: (s) => { s.o('perso/rempart_porte', 0, 0, 0, 1.25, { tint: '#6d6266' }); for (const k of [-1, 1]) { s.o('perso/rempart_tour', k * 11.5, 0, 0, 1.1, { tint: '#6d6266' }); s.o('perso/ruine_mur', k * 18, 1, k * 0.2, 1.4, { tint: '#6d6266' }); s.o('perso/ruine_mur', k * 25, 4, k * 0.5, 1.2, { tint: '#6d6266' }); s.o('perso/statue_brisee', k * 7, 11, k, 1.2, { tint: '#7a6e70' }); } s.o('perso/arbre_calcine_1', 9, 16, 1); s.o('perso/basalte_3', -11, 14); },
  cercle_encapuchonnes: (s) => { for (let i = 0; i < 7; i++) { const [x, z] = polaire(i * 51.4, 12); s.o('perso/menhir', x, z, i * 51.4 * PI / 180, 1.3, { tint: '#5a4c50' }); s.o('props/CandleStick_Stand', x * 0.72, z * 0.72, i); } s.o('perso/statue_brisee', 0, 0, 0, 1.3, { tint: '#5a4c50' }); s.lum(0, 2, 0, '#ff5a22', 20); arc(s, 'perso/tente_1', 21, 120, 240, 3, { tint: '#8a4a42', jeu: 0.6 }); arc(s, 'perso/banniere_camp', 16, 25, 335, 4, {}); s.o('props/BookStand', 0, 4, PI); },
  champ_quarante: (s) => { for (let i = 0; i < 40; i++) { const a = i * 137.5, r = 7 + 4.6 * Math.sqrt(i), [x, z] = polaire(a, r); if (i % 4 === 3) s.o('perso/borne', x, z, i, 0.9, { tint: '#7a6e70' }); else s.p(i % 4 ? 'props/Sword_Bronze' : 'props/Shield_Wooden', x, i % 4 ? s.m.sol(s.mx(x, z), s.mz(x, z)) - s.y + 0.75 : s.m.sol(s.mx(x, z), s.mz(x, z)) - s.y + 0.1, z, i, 1.1); } s.o('perso/banniere', 0, 0, 0.3, 1.1); s.lum(0, 1, 1, FEU, 10); arc(s, 'perso/arbre_calcine_2', 36, 60, 300, 5, { jeu: 1 }); },
  bord_monde: (s) => { s.o('perso/rocher_lave', -8, -4, 0.6); s.o('perso/basalte_2', 11, -9, 0.4, 0.9); s.o('perso/statue_garde', 0, -6, 0, 1.3, { tint: '#6a5c5c' }); s.o('props/Bench', 0, 4, PI); s.o('perso/arbre_calcine_1', -11, 6, 2); },
  coulee_pendu: (s) => { s.o('perso/arbre_calcine_1', 0, -3, 0.4, 1.4); s.p('props/Rope_3', 1.6, 0.1, -1, 0.4, 1.2); coffre(s, 3, 1, -0.6); s.o('perso/basalte_1', -8, -5, 1, 0.9); s.o('perso/rocher_lave', 8, -6, 0.4, 0.9); s.o('perso/os_crane', -3, 4, 0.6, 0.25); },
};
/** Moulin et ses ailes (les ailes tournent dans la vue : pièce distincte, axe devant la façade). */
function moulin(s: Pose, x: number, z: number) { s.o('perso/moulin', x, z); s.o('perso/moulin_ailes', x, z + 4.6, 0, 1, { y: s.m.sol(s.mx(x, z), s.mz(x, z)), dy: 9.6 }); }
/** Champ de blé rectangulaire, centré, dents de scie évitées par un léger désordre. */
function champ(s: Pose, x: number, z: number, w: number, d: number, yaw = 0) { for (let i = 0; i * 1.45 < w; i++) for (let j = 0; j * 1.45 < d; j++) { const r = hasard(i + x * 7, j + z * 3, 2); s.o('perso/ble', x - w / 2 + i * 1.45 + r * 0.3, z - d / 2 + j * 1.45 + (r * 7 % 1) * 0.3, yaw + r * 6, 0.92 + r * 0.25); } }
/** Clôture le long d'une ligne brisée, pièces de 2 m. */
function cloture(s: Pose, pts: Pt[], asset = 'village/Prop_WoodenFence_Extension1') {
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 2), a = Math.atan2(-(bz - az), bx - ax); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; s.o(asset, ax + (bx - ax) * t, az + (bz - az) * t, a, L / n / 2); } }
}

/** Plancher sur pilotis entre deux points (repère s), largeur w ; marchable. */
function passerelle(s: Pose, a: Pt, b: Pt, w: number, y: number, garde = 0.35) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2)), q = new Pose(s.m, s.mx((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 0, s.mz((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), s.yaw + Math.atan2(b[0] - a[0], b[1] - a[1]));
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (i + 0.5) * (L / n);
    for (let x = -w / 2 + 1; x < w / 2; x += 2) q.p('village/Floor_WoodDark', x, y - 0.01, z);
    for (const k of [-1, 1]) { q.p('village/HoleCover_Straight', k * (w / 2 - 1), y - 0.12, z, -k * PI / 2); if (hasard(i, Math.round(a[0]), k + 5) < garde && i > 0 && i < n - 1) q.p('village/Balcony_Cross_Straight', k * (w / 2 - 1), y + 0.05, z, k * PI / 2); if (i % 2 === 0) q.p('village/Corner_Exterior_Wood', k * (w / 2 - 0.05), y - 3, z, 0, 1.12); }
  }
  q.tablier(0, 0, w / 2, L / 2, y);
}
/** Vrai si un disque de rayon R est loin des bâtiments, des rues et des bornes du village (repère du village). */
const vide = (v: Village, x: number, z: number, R: number) => v.bats.every((b) => { const c = Math.cos(b.yaw), k = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * k) - b.w / 2 - 0.4), Math.max(0, Math.abs(dx * k + dz * c) - b.d / 2 - 0.4)) > R; })
  && v.rues.every((r) => r.pts.every(([bx, bz], i) => { if (!i) return true; const [ax, az] = r.pts[i - 1], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); return Math.hypot(x - ax - ux * t, z - az - uz * t) > r.w / 2 + R; }));
/** Pose un végétal si la place est libre. */
const planter = (s: Pose, x: number, z: number, asset: string, k: number, tint?: string) => { if (vide(s.v!, x, z, asset.includes('Bush') ? 0.8 : 1.6)) s.o(asset, x, z, x * 7 + z, k * (0.85 + 0.3 * hasard(x * 9, z * 9)), { tint }); };
/** Verdure et désordre dans les vides du village, entre r0 et r1 du centre, sans toucher à ce qui est déjà posé. */
function verdure(s: Pose, liste: [asset: string, taille: number, encombrement: number, tint?: string][], n: number, r0: number, r1: number) {
  for (let i = 0; i < n; i++) {
    const [a, k, R, tint] = liste[Math.floor(hasard(i, n, 2) * liste.length)], [x, z] = polaire(hasard(i, n, 3) * 360, Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * hasard(i, n, 4))), X = s.mx(x, z), Z = s.mz(x, z);
    if (vide(s.v!, x, z, R) && s.v!.entrees.every(([ex, ez]) => Math.hypot(ex - x, ez - z) > 9) && s.m.colliders.every((c) => Math.hypot(c.x - X, c.z - Z) > R + (c.k === 'c' ? c.r : Math.hypot(c.hx, c.hz)))) s.o(a, x, z, i, k * (0.8 + 0.45 * hasard(i, n, 5)), { tint });
  }
}
/** Derrière chaque maison qui a de la place : potager clos ou petit verger. */
function jardins(s: Pose, arbre: string, tint?: string) {
  const v = s.v!, faits: Pt[] = [];
  v.bats.forEach((b, i) => {
    const lz = -b.d / 2 - 4, x = b.x + lz * Math.sin(b.yaw), z = b.z + lz * Math.cos(b.yaw); if (!vide(v, x, z, 2.7) || faits.some(([a, c]) => Math.hypot(a - x, c - z) < 8.4)) return; faits.push([x, z]);
    const q = new Pose(s.m, s.mx(x, z), s.m.sol(s.mx(x, z), s.mz(x, z)), s.mz(x, z), s.yaw + b.yaw), w = 6;
    if (hasard(i, x, 3) < 0.3) { for (const [a, c] of [[-2.2, -0.6], [1.9, 0.5]]) q.o(arbre + (1 + (i + (a > 0 ? 1 : 2)) % 3), a, c, i, 0.72, { tint }); q.o('nature/Bush_Common_Flowers', 0, -1.6, i, 0.6); return; }
    cloture(q, [[-w / 2, 2.4], [-w / 2, -2.4], [w / 2, -2.4], [w / 2, 2.4]]);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 5; k++) { const g = (i + j) % 3; q.o(['nature/Plant_1', 'nature/Plant_7_Big', 'perso/ble'][g], -2.2 + k * 1.1, -1.7 + j * 1.1, k + j, [0.5, 0.7, 0.55][g]); }
    if (hasard(i, z, 4) < 0.5) q.o(hasard(i, 6) < 0.5 ? 'props/Bucket_Wooden_1' : 'props/FarmCrate_Carrot', 2.5, 2, i);
  });
}
/** Lampadaires des deux côtés d'une rue, en quinconce. */
function eclairer(s: Pose, a: Pt, b: Pt, ecart: number, pas: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  for (let t = pas / 2, i = 0; t < L; t += pas, i++) { const c = i % 2 ? 1 : -1, x = a[0] + ux * t - uz * c * ecart, z = a[1] + uz * t + ux * c * ecart; s.o('perso/lampadaire', x, z, Math.atan2(ux * c, uz * c)); const y = s.m.sol(s.mx(x, z), s.mz(x, z)) - s.y; s.lum(x + uz * c * 0.5, y + 3.3, z - ux * c * 0.5, '#ffc26a', 13); }
}
const etal = (s: Pose, x: number, z: number, yaw: number, k: number) => { const q = new Pose(s.m, s.mx(x, z), s.m.sol(s.mx(x, z), s.mz(x, z)), s.mz(x, z), s.yaw + yaw); q.o(k % 3 === 2 ? 'props/Stall_Cart_Empty' : 'props/Stall_Empty', 0, 0); const v = [['props/FarmCrate_Apple', 'props/FarmCrate_Carrot'], ['props/Pot_1_Lid', 'props/Vase_4'], ['props/SmallBottles_1', 'props/Potion_2'], ['props/Book_Stack_1', 'props/Scroll_1']][k % 4]; q.p(v[0], -0.4, 0.95, 0.1, 0.1, v[0].includes('Farm') ? 0.8 : 1.4); q.p(v[1], 0.4, 0.95, 0.1, -0.2, v[1].includes('Farm') ? 0.8 : 1.4); q.o('props/Crate_Wooden', 1.5, -0.3, 0.3); q.o('props/Stool', 0, -1.1); };

/** Remparts de Hautebrise : 92 pans, trois portes, une ouverture sur le port, une tour tous les huit pans. */
function remparts(s: Pose) {
  const N = 92;
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) * 360 / N, port = Math.abs(a - 270) < 11, porte = [0, 90, 180, 360].some((q) => Math.abs(a - q) < 3.95);
    if (!port && !porte) { const [x, z] = polaire(a, REMPART); s.o('perso/rempart', x, z, a * PI / 180, 1, { dy: -0.5 }); if (i % 4 === 2) s.p('props/Banner_2', x * 0.987, s.m.sol(x, z) - s.y + 5, z * 0.987, a * PI / 180 + PI / 2, 1.1); }
  }
  for (const a of [0, 90, 180]) { const [x, z] = polaire(a, REMPART); s.o('perso/rempart_porte', x, z, a * PI / 180, 1, { dy: -0.3 }); for (const k of [-1, 1]) { const [tx, tz] = polaire(a + k * 4.65, REMPART), [lx, lz] = polaire(a + k * 3.2, REMPART + 5); s.o('perso/rempart_tour', tx, tz, a * PI / 180, 1, { dy: -0.4 }); s.o('perso/banniere', lx, lz, a * PI / 180); const [fx, fz] = polaire(a + k * 2.5, REMPART - 3); s.lum(fx, 3, fz, FEU, 14); } }
  for (let a = 22.5; a < 360; a += 22.5) if (a % 90 && Math.abs(a - 270) > 12) { const [x, z] = polaire(a, REMPART + 0.5); s.o('perso/rempart_tour', x, z, a * PI / 180, 1, { dy: -0.5 }); }
  for (const a of [257.5, 282.5]) { const [x, z] = polaire(a, REMPART); s.o('perso/rempart_tour', x, z, a * PI / 180, 1.08, { dy: -0.8 }); s.lum(x + 4, 4, z, FEU, 14); }
}

const HABILLAGE: Record<string, (s: Pose) => void> = {
  hautebrise: (s) => {
    remparts(s); jardins(s, 'nature/CommonTree_'); s.o('perso/fontaine', 0, 0); s.lum(0, 3, 0, '#ffd9a0', 16);
    for (let i = 0; i < 8; i++) { const a = 22.5 + i * 45, [x, z] = polaire(a, 21.5); s.o('perso/lampadaire', x, z, (a + 90) * PI / 180); s.lum(x * 0.97, 3.4, z * 0.97, '#ffc26a', 14); }
    for (const a of [12, 78, 102, 168, 192, 258, 282, 348]) { const [x, z] = polaire(a, 25); s.o('nature/CommonTree_' + (1 + (a % 5)), x, z, a, 0.8); }
    for (const a of [33, 57, 147, 213, 303, 327]) { const [x, z] = polaire(a, 15.5); s.o('props/Bench', x, z, a * PI / 180); }
    [[14, 24], [66, 20], [108, 20], [157, 21], [288, 21], [246, 20]].forEach(([a, r], i) => { const [x, z] = polaire(a, r); etal(s, x, z, (a + 180) * PI / 180, i); });
    for (const [a, b] of [[[0, 26], [0, 112]], [[26, 0], [112, 0]], [[0, -26], [0, -112]], [[-26, 0], [-112, 0]]] as [Pt, Pt][]) eclairer(s, a, b, 5.4, 15);
    for (let a = 11; a < 360; a += 22.5) { const [x, z] = polaire(a, 65.6); if (a % 90 > 9) { s.o('perso/lampadaire', x, z, (a - 90) * PI / 180); s.lum(x * 1.01, 3.4, z * 1.01, '#ffc26a', 13); } }
    // jardins de la couronne intérieure, marché du port, arbres de la rue du Rempart
    for (let i = 0; i < 40; i++) { const a = i * 9 + 4 + hasard(i, 4) * 4, r = 37 + hasard(i, 8) * 15, [x, z] = polaire(a, r); if (a % 90 > 12 && a % 90 < 78) s.o(hasard(i, 3) < 0.5 ? 'nature/CommonTree_' + (1 + i % 5) : 'nature/Bush_Common_Flowers', x, z, i, 0.75); }
    [[-34, 7.4], [-41, -7.4], [-48, 7.6], [-55, -7.6], [-88, 7.6], [-101, -7.4], [-104, 7.6]].forEach(([x, z], i) => etal(s, x, z, z > 0 ? PI : 0, i + 1));
    for (let a = 3; a < 360; a += 5.6) { const [x, z] = polaire(a, 101 + hasard(a * 7, 5) * 8); if (Math.abs(a - 270) > 20 && a % 90 > 6 && a % 90 < 84 && hasard(a * 3, 6) < 0.75) planter(s, x, z, hasard(a * 5, 7) < 0.6 ? 'nature/CommonTree_' + (1 + Math.floor(a) % 5) : 'nature/Bush_Common', 0.85); }
    verdure(s, [['nature/CommonTree_1', 1.1, 2.2], ['nature/CommonTree_3', 1, 2.2], ['nature/CommonTree_5', 1.1, 2.2], ['nature/Bush_Common_Flowers', 0.8, 1], ['nature/Bush_Common', 0.8, 1], ['nature/Flower_4_Group', 0.35, 0.6], ['nature/Flower_3_Group', 0.35, 0.6], ['nature/CommonTree_2', 1.1, 2.2], ['props/Bench', 1, 1.2]], 460, 27, 111);
    // port : quais, barques, marchandises
    for (const [z, n] of [[0, 4], [-13, 3], [13, 3]]) for (let i = 0; i < n; i++) quai(s, -127 - i * 7.9, z, PI / 2, LAC_NIVEAU + 1.05);
    for (const [x, z, a] of [[-138, 5, 0.1], [-146, -5, 1.4], [-136, -18.5, 1.7], [-143, 18.5, 1.5], [-152, 8, 0.6]]) s.o('perso/barque', x, z, a, 1, { y: LAC_NIVEAU - 0.25 });
    caisses(s, -117, 8); caisses(s, -118, -9, 0.6); s.o('props/Barrel_Holder', -113, 9.5, PI); s.o('perso/tas_buches', -114, -9); s.o('props/Rope_2', -121, 3.4);
  },
  clairmoulin: (s) => {
    jardins(s, 'nature/CommonTree_'); s.o('perso/puits', 0, 0); s.lum(0, 2.6, 0, '#ffc26a', 12); eclairer(s, [-80, 11], [-14, 0], 4.6, 17); eclairer(s, [14, -2], [80, 7], 4.6, 17); etal(s, -9, 7.5, PI, 0); etal(s, 9.5, 8, PI + 0.2, 1); s.o('props/Bench', -7.5, -6.5, 0.7); s.o('nature/CommonTree_1', 9, -8.5, 1, 1.05); s.o('perso/panneau', 7.4, 4.4, 0.6);
    moulin(s, -58, -44); champ(s, -52, 48, 26, 20, 0.05); champ(s, 52, 48, 24, 22); champ(s, 46, -52, 26, 16); champ(s, -30, -52, 16, 16);
    cloture(s, [[-68, 36], [-37, 36], [-37, 60]]); cloture(s, [[38, 35], [66, 35], [66, 61]]); cloture(s, [[31, -42], [61, -42], [61, -62]]); for (const [x, z] of [[-66, 40], [56, 34], [66, -48]]) { s.o('perso/meule_foin', x, z); s.o('perso/botte_foin', x + 3, z + 1, 1); } s.o('perso/epouvantail', -52, 48, 0.4); s.o('perso/epouvantail', 52, 47, -0.5); s.o('village/Prop_Wagon', 24, 24, 0.4);
    verdure(s, [['nature/CommonTree_1', 1.1, 2.2], ['nature/CommonTree_4', 1.1, 2.2], ['nature/Bush_Common_Flowers', 0.8, 1], ['nature/Bush_Common', 0.8, 1], ['nature/Flower_3_Group', 0.4, 0.5], ['perso/botte_foin', 1, 1.2]], 110, 14, 72);
  },
  feuillerousse: (s) => {
    jardins(s, 'nature/CommonTree_', '#e0953a'); s.o('perso/puits', 0, 0); s.lum(0, 2.6, 0, '#ffb04a', 12); eclairer(s, [-74, -10], [-14, -2], 4.4, 16); eclairer(s, [14, 5], [74, 14], 4.4, 16); etal(s, -8, 9, PI - 0.4, 2); etal(s, 9, -6, -0.9, 0); s.o('perso/grand_arbre', -44, 44, 0.5, 0.62, { tint: '#f0a83c' }); s.lum(-44, 6, 44, '#ffb04a', 22); arc(new Pose(s.m, s.x - 44, s.y, s.z + 44, 0), 'props/Bench', 6.5, 0, 270, 4, { dehors: true });
    arc(s, 'nature/TwistedTree_3', 60, 20, 330, 9, { jeu: 1.4, s: 0.8, tint: '#e0742c' }); s.o('perso/tas_buches', 24, 22, 0.3); s.o('perso/tronc_couche', 30, 26, 1.2); s.o('perso/tronc_couche', 31, 29, 1.25); s.o('village/Prop_Wagon', 46, -14, 2); s.o('nature/Bush_Common', 8, 11, 1, 0.8); s.o('perso/panneau', -7, -6, 0.4); s.o('perso/champi_geant_1', -26, -30, 1, 0.8);
    verdure(s, [['nature/CommonTree_2', 1.2, 2.2, '#e8a23c'], ['nature/CommonTree_3', 1.1, 2.2, '#d9772c'], ['nature/CommonTree_5', 1.2, 2.2, '#c9482a'], ['nature/Bush_Common', 0.8, 1, '#e8a23c'], ['nature/Mushroom_Common', 1.6, 0.5], ['perso/souche', 0.9, 1.1], ['nature/Fern_1', 0.3, 0.6]], 120, 14, 70);
  },
  pont_vaseux: (s) => {
    const y = PLANCHER, q = new Pose(s.m, s.x, 0, s.z, 0);
    passerelle(q, [-66, 0], [-7, 0], 4, y); passerelle(q, [7, 0.5], [66, 4], 4, y); passerelle(q, [0.4, -7], [2, -66], 4, y); passerelle(q, [-0.4, 7], [-4, 66], 4, y); passerelle(q, [-8, 0], [8, 0], 16, y, 0);
    s.o('perso/feu_camp', 0, 0, 0, 1, { y }); q.lum(0, y + 1.4, 0, FEU, 18); for (const [x, z] of [[-6.5, -6.5], [6.5, 6.5], [-30, 2.6], [34, 0.2], [-1.6, -34], [0.4, 36]]) { s.o('perso/lampadaire', x, z, x, 1, { y }); q.lum(x, y + 3.3, z, '#e2e48a', 13); }
    for (const [x, z, a] of [[5.5, -5.6, -0.8], [-5.8, 5.4, 2.2]]) s.o('props/Stall_Empty', x, z, a, 1, { y }); for (const [x, z] of [[-4.6, -6.6], [6.8, 4.4], [12, 1.8], [-40, -1.4]]) s.o('props/Barrel', x, z, 0, 1, { y }); s.o('props/Bench', 5, 5, -2.4, 1, { y }); s.o('props/Crate_Wooden', -6.8, 3.2, 0.4, 1, { y });
    for (const [x, z, a] of [[-20, 3.6, 1.5], [18, -4.6, 1.7], [5, -24, 0.2], [-7, 30, 0.1], [40, 8, 1.4]]) s.o('perso/barque', x, z, a, 1, { y: -0.2 }); arc(s, 'perso/roseaux_2', 56, 12, 350, 22, { jeu: 2 }); arc(s, 'perso/nenuphar_1', 40, 12, 350, 13, { jeu: 2, dy: 0.72 }); arc(s, 'nature/DeadTree_3', 62, 25, 340, 7, { s: 0.7, jeu: 1.4 });
  },
  tamarane: (s) => {
    s.o('perso/fontaine', 2, 14, 0, 0.6, { tint: '#f0c894' }); s.lum(2, 2.4, 14, '#ffc26a', 13); for (let i = 0; i < 5; i++) { const [x, z] = polaire(100 + i * 58, 12.5); etal(s, 2 + x, 14 + z, (280 + i * 58) * PI / 180, i); } eclairer(s, [-74, 18], [-22, 20], 4.6, 17); eclairer(s, [18, 9], [74, 0], 4.6, 17);
    for (let i = 0; i < 15; i++) { const [x, z] = polaire(i * 24 + 6, 21 + hasard(i, 5) * 7); if (i % 7 !== 3) s.o('perso/palmier_' + (1 + i % 2), x - 34, z - 38, i, 0.85 + hasard(i, 6) * 0.35); if (i % 2) s.o('perso/roseaux_1', x * 0.72 - 34, z * 0.72 - 38, i, 0.9); }
    for (const [x, z, a] of [[50, 48, 0.4], [58, 40, -0.8], [44, 58, 1.4]]) s.o('perso/tente_1', x, z, a, 1.1, { tint: '#e8c890' }); feu(s, 51, 50); s.o('village/Prop_Wagon', 62, 52, 1.2); s.o('village/Prop_Wagon', 38, 50, 2.4); caisses(s, 46, 51, 0.5); arc(s, 'perso/cactus_1', 68, 20, 340, 6, { jeu: 2 }); s.o('perso/obelisque', -52, 0, 0, 0.8, { tint: '#f0c894' });
    verdure(s, [['perso/palmier_2', 1, 1.8], ['perso/palmier_1', 0.9, 1.8], ['perso/buisson_sec', 0.9, 0.8], ['perso/cactus_2', 1, 0.8], ['nature/Grass_Wispy_Tall', 0.9, 0.5, '#e6c88a']], 90, 18, 70);
  },
  hivernelle: (s) => {
    feu(s, 0, 0, 1.4); arc(s, 'props/Bench', 4.6, 30, 330, 4); eclairer(s, [-66, -8], [-14, -2], 4.6, 17); eclairer(s, [14, 3], [66, 6], 4.6, 17); etal(s, 8, 9.5, PI + 0.6, 1); s.o('perso/totem_1', -7, 7, 2.4, 1.2);
    for (let a = 8; a < 360; a += 4) { const v = VILLAGES.find((q) => q.poi === 'hivernelle')!, [x, z] = polaire(a, 62); if (v.entrees.every(([ex, ez]) => Math.hypot(x - ex * 0.9, z - ez * 0.9) > 8.5)) s.o('perso/palissade', x, z, a * PI / 180, 1.08, { dy: -0.2 }); }
    for (const [x, z] of v4('hivernelle', 0.88, 6.5)) s.o('perso/tour_guet', x, z); for (const [x, z] of [[24, -28], [-26, 24], [-30, -34], [32, 34]]) { s.o('nature/Pine_' + (1 + Math.abs(x) % 5), x, z, x, 1.1); s.o('perso/tas_buches', x + 4, z + 1, 0.4); } s.o('perso/tente_2', 38, 32, 0.4, 0.9);
    verdure(s, [['nature/Pine_1', 1.2, 2.4], ['nature/Pine_4', 1.1, 2.6], ['nature/Pine_3', 0.5, 1.2], ['perso/souche', 0.9, 1.1], ['nature/Rock_Medium_1', 0.6, 1.2, '#d8dfe6'], ['perso/tas_buches', 1, 1.6]], 70, 16, 56);
  },
  dernier_feu: (s) => {
    feu(s, 0, 0, 1.8); arc(s, 'props/Bench', 5, 30, 330, 4); for (const [x, z] of [[-10, 7], [10, 8], [-9, -9], [13, -11]]) { s.o('perso/lampadaire', x, z, x); s.lum(x, 3.3, z, '#ff9a4a', 13); } etal(s, -11, -6, 0.9, 3);
    for (let a = 5; a < 360; a += 8.4) { const v = VILLAGES.find((q) => q.poi === 'dernier_feu')!, [x, z] = polaire(a, 54), l = v.entrees.every(([ex, ez]) => Math.hypot(x - ex * 0.87, z - ez * 0.87) > 9.5), r = hasard(a * 10, 4); if (l) s.o(r < 0.55 ? 'perso/rempart' : r < 0.8 ? 'perso/ruine_mur' : 'perso/palissade', x, z, a * PI / 180, r < 0.55 ? 1 : 1.35, { dy: r < 0.55 ? -2.6 * r - 0.5 : -0.2, tint: '#8a7e80' }); }
    for (const [x, z] of v4('dernier_feu', 0.87, 7.5)) s.o('perso/rempart_tour', x, z, 0, 0.9, { tint: '#8a7e80', dy: -1 });
    for (const [x, z, a] of [[-24, 26, 2.4], [-32, 18, 1.8], [-16, 34, 2.8], [26, 28, -2.3], [34, 18, -1.7]]) s.o('perso/tente_2', x, z, a, 0.95, { tint: '#a8806a' }); feu(s, -21, 17); feu(s, 25, 17); caisses(s, -12, 14, 0.4); caisses(s, 16, 12, 1); s.o('props/WeaponStand', 11, -15, 0.4); s.o('props/Dummy', -30, -16, 0.5); s.o('props/Dummy', -27, -18, 0.2); s.o('perso/banniere', 5.5, -10, 0.2); s.o('perso/basalte_2', -36, -30, 0.4, 0.8); s.o('perso/basalte_1', 36, 33, 1, 0.8);
    verdure(s, [['perso/basalte_3', 0.6, 1.4], ['perso/arbre_calcine_2', 0.9, 1.4], ['perso/arbre_calcine_3', 0.8, 1.2], ['props/Crate_Wooden', 1, 0.9], ['props/Barrel', 1, 0.8], ['perso/pieux', 0.9, 1.5]], 60, 16, 47);
  },
};
const LAC_NIVEAU = 52;
/** Paires de points encadrant chaque entrée de village (tours de garde). */
const v4 = (poi: string, k: number, e: number): Pt[] => village(poi)!.entrees.flatMap(([x, z]) => { const L = Math.hypot(x, z); return [-1, 1].map((c): Pt => [x * k - z / L * c * e, z * k + x / L * c * e]); });
/** Quai de 4 × 8 m (kit perso) : plancher marchable à l'altitude y. */
function quai(s: Pose, x: number, z: number, yaw: number, y: number) { s.p('perso/quai', x, y - s.y - QUAI_PLANCHER, z, yaw); const q = new Pose(s.m, s.mx(x, z), 0, s.mz(x, z), s.yaw + yaw); q.tablier(0, 0, 2, 4, y); }
const QUAI_PLANCHER = 2;

// ═════════════ Habitants
const TENUES: Record<string, string[]> = {
  paysan: ['tissu_a_torse', 'tissu_a_jambes', 'cuir_a_pieds'], bourgeois: ['tissu_b_torse', 'tissu_b_jambes', 'cuir_a_pieds', 'tissu_b_ceinture'], noble: ['tissu_c_torse', 'tissu_c_jambes', 'tissu_c_pieds', 'tissu_c_epaules', 'cape_c'],
  garde: ['mailles_a_torse', 'mailles_a_jambes', 'plaques_a_epaules', 'plaques_a_tete', 'plaques_a_mains', 'plaques_a_pieds', 'cape_a'], capitaine: ['plaques_b_torse', 'plaques_b_jambes', 'plaques_b_epaules', 'plaques_b_mains', 'plaques_b_pieds', 'cape_b'],
  forge: ['cuir_a_torse', 'tissu_a_jambes', 'cuir_b_mains', 'cuir_b_pieds', 'cuir_a_ceinture'], chasse: ['cuir_b_torse', 'cuir_b_jambes', 'cuir_b_pieds', 'cape_b'], moine: ['tissu_a_torse', 'tissu_a_jambes', 'tissu_a_tete', 'cuir_a_pieds'], mage: ['tissu_c_torse', 'tissu_c_jambes', 'tissu_c_pieds', 'tissu_c_mains', 'cape_a'],
};
type Tenue = keyof typeof TENUES; type Couleurs = [string, string];
/** Donneurs de quêtes (identité dans src/data/pnj.quetes.ts) : lieu, position locale, regard en degrés, tenue, cheveux. */
const POSTES: Record<string, [poi: string, x: number, z: number, deg: number, tenue: Tenue, cheveux: number, teinte: string, couleurs?: Couleurs]> = {
  perrin: ['hautebrise', 7, 20.5, 180, 'paysan', 2, '#5a4632', ['#8a6a35', '#3a2e22']], isaure: ['hautebrise', -19.5, -17.5, 45, 'noble', 5, '#d9c49a', ['#7a2f2a', '#c9963f']], corvin: ['hautebrise', 24, -61, 200, 'mage', 1, '#b9b2a3', ['#3f4a5a', '#c9963f']],
  odeline: ['clairmoulin', 13, -8.4, 200, 'bourgeois', 4, '#a5522f', ['#8a3a2a', '#ece0c4']], bastien: ['clairmoulin', 45, 2.6, 180, 'chasse', 3, '#6b4a2f'], grelot: ['clairmoulin', -12.5, 6.2, 150, 'paysan', 0, '#262a2e', ['#6b7a3a', '#4a3a28']],
  ysolene: ['feuillerousse', -7, 5.4, 130, 'chasse', 6, '#e0b46a', ['#5a6a3a', '#a5622f']], aubin: ['feuillerousse', -26, 3, 180, 'moine', 1, '#7d7466', ['#5f7a3f', '#6b4a2f']],
  mahaut: ['pont_vaseux', 6.6, -2.6, 250, 'chasse', 4, '#3a2e22', ['#4a5a4a', '#6b4a2f']], anselme: ['pont_vaseux', -6.4, -1.8, 90, 'moine', 0, '#b9b2a3', ['#4a5560', '#d9c49a']],
  naim: ['tamarane', 48, 45, 200, 'bourgeois', 2, '#1b1510', ['#b0522f', '#ece0c4']], safira: ['tamarane', -14, -16, 60, 'chasse', 5, '#ece0c4', ['#a5622f', '#5a3a2a']],
  sigrune: ['hivernelle', 5.6, -3.4, 300, 'capitaine', 3, '#d9c49a'], torvald: ['hivernelle', -6, -5, 40, 'chasse', 1, '#8a6a45'],
  braisine: ['dernier_feu', -13, 9.2, 200, 'forge', 5, '#a5281f', ['#5a3028', '#262a2e']], eudes: ['dernier_feu', 6.4, 5, 230, 'garde', 2, '#7d7466'],
};
type Hab = [id: string, name: string, title: string, role: Npc['role'], race: Npc['look']['race'], sex: 'f' | 'm', x: number, z: number, deg: number, tenue: Tenue, cheveux: number, teinte: string, couleurs: Couleurs | null, ...lines: string[]];
const HABITANTS: Record<string, Hab[]> = {
  hautebrise: [
    ['ombeline', 'Ombeline Trois-Sous', 'Marchande générale', 'marchand', 'humain', 'f', 7.4, 27, 200, 'bourgeois', 4, '#a5522f', ['#5a6a7a', '#c9963f'], 'Trois sous la chandelle, deux sous la vérité. La vérité brûle moins longtemps.', 'Tout se vend, sauf la fontaine. J’ai essayé.'],
    ['fulbert', 'Fulbert Grosselance', 'Armurier', 'marchand', 'humain', 'm', 86, 14, 260, 'forge', 1, '#3a2e22', null, 'Une bonne lame te sauve une fois. Une bonne botte, tous les jours.', 'Regarde, soupèse, et si tu saignes, tu achètes.'],
    ['hadewige', 'Hadewige Frappe-Juste', 'Maîtresse de forge', 'forge', 'humain', 'f', 71.5, -17.6, 250, 'forge', 3, '#262a2e', ['#6b3a28', '#262a2e'], 'L’acier garde la mémoire de celui qui l’a frappé. Tâche de lui plaire.', 'Pose ça là. Non, là. Le feu n’attend pas qu’on cause.'],
    ['celestin', 'Célestin Faux-Semblant', 'Tailleur d’apparences', 'transmo', 'elfe', 'm', -61, 23.5, 120, 'noble', 5, '#ece0c4', ['#5a3a4a', '#c9963f'], 'On te jugera sur ton manteau. Autant que ce soit moi qui le juge d’abord.', 'La laine ment, la soie aussi, mais avec plus de tenue.'],
    ['aldric', 'Aldric Bride-d’Argent', 'Maître d’écurie', 'ecurie', 'humain', 'm', -15, -73, 160, 'chasse', 2, '#7d7466', null, 'Parle-lui à l’oreille gauche. La droite, c’est pour le vent.', 'Un cheval fatigué connaît toujours le chemin de l’avoine.'],
    ['vesper', 'Vesper Sans-Ombre', 'Gardienne des Failles', 'failles', 'elfe', 'f', 57, -49, 305, 'mage', 6, '#bfe0ff', ['#2f4a50', '#5cc4a8'], 'Derrière cette porte, chaque pas est le premier. C’est épuisant.', 'J’ai laissé mon ombre de l’autre côté, en gage. Elle m’écrit parfois.'],
    ['gontran', 'Gontran Compte-Juste', 'Gardien du coffre', 'habitant', 'humain', 'm', 16.8, -21, 330, 'bourgeois', 0, '#b9b2a3', ['#3a4a3a', '#c9963f'], 'Je compte tout. Les pièces, les pas, les soupirs. Il en manque toujours un.', 'La confiance, c’est bien. Trois serrures, c’est mieux.'],
    ['rosemonde', 'Rosemonde Tire-Bouchon', 'Aubergiste du Dernier Verre', 'habitant', 'humain', 'f', 23.5, 15.5, 225, 'bourgeois', 4, '#6b4a2f', ['#8a3a2a', '#ece0c4'], 'Le dernier verre, c’est toujours l’avant-dernier. C’est écrit sur l’enseigne, en petit.', 'Chambre au lac, chambre à la cour. Au lac, on entend chanter ceux qui n’en sont pas revenus.'],
    ['thibaut', 'Capitaine Thibaut Mur-Droit', 'Capitaine de la garde', 'garde', 'humain', 'm', -5.6, -40, 90, 'capitaine', 1, '#5a4632', null, 'Les remparts tiennent. Les hommes dessus aussi, quand on leur raconte des histoires.', 'Au nord, la neige. À l’est, le sable. Ici, la soupe à six heures.'],
    ['lison', 'Lison Veille-Tard', 'Garde de la porte sud', 'garde', 'humain', 'f', 5.4, 121, 0, 'garde', 5, '#a5522f', null, 'Valdoré est au sud-ouest, les ennuis sont partout ailleurs.', 'Je compte les voyageurs. Il en revient toujours moins qu’il n’en part, mais mieux habillés.'],
    ['gauvain', 'Gauvain Pied-Ferme', 'Garde de la porte est', 'garde', 'orque', 'm', 121, 5.4, 90, 'garde', 0, '#262a2e', null, 'Désert tout droit. Emporte de l’eau. Puis encore de l’eau.', 'On m’a dit de ne laisser passer personne de suspect. J’ai demandé un miroir.'],
    ['berthe', 'Berthe Froid-aux-Doigts', 'Garde de la porte nord', 'garde', 'humain', 'f', 5.4, -121, 180, 'garde', 3, '#d9c49a', null, 'La route des Cimes est ouverte. C’est elle qui referme sur les gens.', 'Si tu entends un loup, c’est qu’il est loin. Quand il se tait, cours.'],
    ['mathurin', 'Vieux Mathurin', 'Pêcheur du Lac-Miroir', 'habitant', 'humain', 'm', -119, 1.8, 270, 'paysan', 1, '#ece0c4', ['#4a5a6a', '#3a2e22'], 'Le lac te renvoie ton visage, avec un peu de retard. À mon âge, c’est une politesse.', 'J’ai pris une carpe qui m’a appelé par mon prénom. Je l’ai remise à l’eau, évidemment.'],
    ['colette', 'Colette Pieds-Nus', 'Porteuse de nouvelles', 'habitant', 'humain', 'f', -13, 11, 130, 'paysan', 4, '#a5522f', ['#c9963f', '#6b4a2f'], 'Je cours plus vite que les mauvaises nouvelles. Les bonnes, je les laisse gagner.', 'Il y a une pièce au fond de la fontaine qui fait face des deux côtés.'],
    ['blaise', 'Blaise Haut-Verbe', 'Crieur public', 'habitant', 'humain', 'm', 12.5, -10.5, 310, 'bourgeois', 2, '#3a2e22', ['#7a2f2a', '#ece0c4'], 'Oyez ! Le pain augmente, la nuit rallonge, et la Régente dément les deux !', 'Je crie ce qu’on me donne. Ce que je sais, je le murmure, et c’est plus cher.'],
    ['clarence', 'Mère Clarence', 'Gardienne de la chapelle', 'habitant', 'humain', 'f', -22, 17.5, 135, 'moine', 6, '#b9b2a3', ['#ece0c4', '#c9963f'], 'On prie les six Serments. Le septième, on l’a oublié, alors on laisse une chaise vide.', 'Entre, assieds-toi. Les dieux n’écoutent pas mieux debout.'],
    ['enguerrand', 'Enguerrand Sans-Refrain', 'Ménestrel', 'habitant', 'elfe', 'm', 17, 11.5, 240, 'noble', 5, '#e0b46a', ['#3f5a3f', '#c9963f'], 'J’ai une ballade sur toi. Il manque la fin, alors ne te presse pas.', 'Tous les refrains se ressemblent. C’est pour ça que je les ai vendus.'],
  ],
  clairmoulin: [
    ['paulin', 'Paulin Besace', 'Colporteur', 'marchand', 'humain', 'm', -9, 5.4, 0, 'bourgeois', 2, '#a5522f', ['#6b7a3a', '#c9963f'], 'J’ai des clous, des rubans et des regrets. Les regrets sont offerts.', 'Achète avant la pluie. Après, je raconte que c’est de l’étanche.'],
    ['gerbaude', 'Gerbaude Main-Lourde', 'Forgeronne', 'forge', 'humain', 'f', -20.2, 10.4, 200, 'forge', 3, '#3a2e22', null, 'Socs, fers, épées : tout sort du même feu. C’est l’intention qui refroidit autrement.', 'Rapporte-moi du bon cuivre et je te rendrai une bonne raison de te battre.'],
    ['josse', 'Josse l’Endormi', 'Garde champêtre', 'garde', 'humain', 'm', 62, 8.4, 90, 'garde', 1, '#6b4a2f', null, 'Je ne dors pas, je surveille l’intérieur de mes paupières.', 'Des puglins dans les blés. Des petits. Enfin, petits par rapport aux grands.'],
    ['alix', 'Alix Fleur-de-Meule', 'Meunière', 'habitant', 'humain', 'f', -52, -37, 60, 'paysan', 4, '#d9c49a', ['#ece0c4', '#6b4a2f'], 'Le moulin tourne même sans vent, les nuits de lune. On fait semblant de ne pas voir.', 'La farine, c’est du temps en poudre.'],
    ['tiphaine', 'Tiphaine Coquelicot', 'Bergère', 'habitant', 'humain', 'f', 31, 13, 200, 'paysan', 5, '#a5281f', ['#a5281f', '#ece0c4'], 'J’avais douze moutons. J’en ai treize. Le treizième ne mange pas d’herbe.', 'Quand les coquelicots se ferment à midi, rentre chez toi.'],
  ],
  feuillerousse: [
    ['elwenn', 'Elwenn Sève-d’Or', 'Marchande de simples', 'marchand', 'elfe', 'f', 7.2, -4.6, 310, 'bourgeois', 6, '#e0b46a', ['#5f7a3f', '#c9963f'], 'L’ambre retient tout : une mouche, une saison, un mot de trop.', 'Ne cueille rien qui te regarde.'],
    ['rodric', 'Rodric l’Écorce', 'Forgeron', 'forge', 'humain', 'm', -20.5, 6.2, 190, 'forge', 1, '#6b4a2f', null, 'Du fer dans une forêt qui n’aime pas le fer. Je frappe doucement, la nuit.', 'Ton arme a soif d’huile. Toi aussi, à te regarder.'],
    ['maelis', 'Maëlis Crin-Roux', 'Palefrenière', 'ecurie', 'humain', 'f', 52, 21, 200, 'chasse', 4, '#a5522f', null, 'Ils n’ont pas peur du bois. Ils ont peur de ce qui a peur du bois.', 'Tiens-le court près des racines, elles bougent la nuit.'],
    ['faelis', 'Faëlis Pas-de-Mousse', 'Sentinelle', 'garde', 'elfe', 'm', -62, -4, 270, 'garde', 5, '#d9c49a', null, 'Les arbres ont changé de place depuis hier. Trois pas. Vers nous.', 'Si tu vois une toile, ne la touche pas. Si tu ne la vois pas, c’est trop tard.'],
    ['garance', 'Mamie Garance', 'Conteuse', 'habitant', 'humain', 'f', -37.5, 38.5, 220, 'paysan', 3, '#ece0c4', ['#7a2f2a', '#d9c49a'], 'Cet arbre était déjà vieux quand la nuit était jeune. Il s’en souvient mal, il radote un peu.', 'Assieds-toi. Une histoire ne mord pas. Sauf la mienne.'],
  ],
  pont_vaseux: [
    ['crespin', 'Crespin Deux-Sangsues', 'Apothicaire', 'marchand', 'humain', 'm', 4.4, -4.4, 320, 'moine', 2, '#262a2e', ['#4a5a3a', '#8a6a35'], 'Une sangsue pour le mal, une pour le remède. Ne les confonds pas.', 'Mes potions ont bon goût. C’est leur seul défaut, on en abuse.'],
    ['oda', 'Oda Rouille-Vite', 'Forgeronne', 'forge', 'orque', 'f', -4.6, 4.2, 40, 'forge', 5, '#3a2e22', null, 'Ici, tout rouille avant de servir. Alors je forge vite et je jure beaucoup.', 'Graisse d’anguille sur la lame. Ne demande pas, étale.'],
    ['gildas', 'Gildas Bottes-Pleines', 'Garde des pontons', 'garde', 'humain', 'm', -52, 1, 270, 'garde', 1, '#6b4a2f', null, 'Marche au milieu. Les bords appartiennent à d’autres.', 'Les feux sur l’eau ne sont pas des lanternes. Les lanternes clignotent moins.'],
    ['nolwenn', 'Nolwenn Tresse-Jonc', 'Vannière', 'habitant', 'humain', 'f', 30, 0.6, 180, 'paysan', 6, '#a5622f', ['#5f6a4a', '#d9c49a'], 'Je tresse des nasses, des paniers et des berceaux. C’est la même maille.', 'Le jonc plie, la vase attend. Moi, je fais les deux.'],
  ],
  tamarane: [
    ['zahra', 'Zahra Mille-Tissus', 'Marchande du souk', 'marchand', 'humain', 'f', 11.6, 10, 260, 'bourgeois', 4, '#1b1510', ['#a5281f', '#e6c65a'], 'Touche, touche ! Ce qu’on n’a pas touché, on le regrette deux déserts plus loin.', 'Le prix ? Regarde-moi dans les yeux et dis-moi le tien. Voilà, c’était trop.'],
    ['idris', 'Idris Cuit-l’Acier', 'Forgeron', 'forge', 'humain', 'm', 33, 14.2, 200, 'forge', 0, '#1b1510', ['#8a5a35', '#262a2e'], 'À midi, je n’allume pas la forge. Je pose le fer dehors.', 'Le sable aiguise tout, même les langues.'],
    ['ismene', 'Ismène Longue-Selle', 'Loueuse de montures', 'ecurie', 'elfe', 'f', 56, 34, 220, 'chasse', 5, '#e0b46a', ['#b0522f', '#ece0c4'], 'Le désert se traverse de nuit. De jour, c’est lui qui te traverse.', 'Il boude. Donne-lui une datte et une excuse.'],
    ['qadir', 'Qadir Œil-de-Midi', 'Garde de l’oasis', 'garde', 'orque', 'm', -62, 15, 270, 'garde', 2, '#262a2e', null, 'L’eau est à tout le monde. L’ombre, on la loue.', 'Quand le sable se soulève sans vent, ne cours pas. Grimpe.'],
    ['samara', 'Samara Compte-Étoiles', 'Astronome', 'habitant', 'humain', 'f', -45, 5, 60, 'mage', 6, '#7d7466', ['#3f4a5a', '#e6c65a'], 'Il y a une étoile de trop, juste au-dessus du Tombeau. Elle ne scintille pas. Elle regarde.', 'Le Roi-Scarabée a fait bâtir sa tombe avant son palais. Un homme organisé.'],
  ],
  hivernelle: [
    ['ragna', 'Ragna Peau-d’Ours', 'Fourreuse', 'marchand', 'humain', 'f', 6.6, 7.2, 220, 'chasse', 3, '#a5522f', ['#6b4a2f', '#ece0c4'], 'Une fourrure de moins, un doigt de moins. À toi de voir.', 'Celle-là était à un roi. Celle-ci était un roi.'],
    ['hallvard', 'Hallvard Souffle-Braise', 'Forgeron', 'forge', 'orque', 'm', -19.2, 5.6, 190, 'forge', 1, '#7d7466', null, 'Le givrefer se travaille à froid. C’est le forgeron qu’il faut chauffer.', 'Écoute-la chanter. Une lame muette casse toujours le mauvais jour.'],
    ['ylva', 'Ylva Trois-Traîneaux', 'Maîtresse d’attelage', 'ecurie', 'humain', 'f', 49, 9.4, 250, 'chasse', 4, '#d9c49a', null, 'Un cheval des Cimes ne glisse pas. Il décide d’aller plus vite.', 'Brosse-lui les sabots, sinon il ramène l’hiver à l’intérieur.'],
    ['bjarni', 'Bjarni Nez-Bleu', 'Guetteur', 'garde', 'humain', 'm', 56, 9, 90, 'garde', 2, '#ece0c4', null, 'La citadelle s’est allumée, là-haut. Personne n’y habite. Enfin, personne qui allume.', 'Si je tombe endormi, laisse-moi. Si je tombe gelé, prends mes gants.'],
    ['solveig', 'Solveig Chante-Neige', 'Gardienne du feu', 'habitant', 'humain', 'f', -2, 6.4, 170, 'paysan', 5, '#ece0c4', ['#4a5a6a', '#ece0c4'], 'Ce feu n’a pas dormi depuis quatre-vingts hivers. Moi non plus, à quelques siestes près.', 'Les nuits d’aurore, on laisse un bol dehors. Au matin, il est lavé.'],
  ],
  dernier_feu: [
    ['basile', 'Basile Fond-de-Sac', 'Vivandier', 'marchand', 'humain', 'm', -9.4, -4.8, 60, 'bourgeois', 1, '#6b4a2f', ['#5a4a3a', '#a5622f'], 'Prix du bout du monde. Tu peux aller comparer plus loin, il n’y a plus de loin.', 'Biscuit, bandage, bougie. Dans cet ordre, si tout se passe bien.'],
    ['cendrin', 'Cendrin Marteau-Las', 'Forgeron du camp', 'forge', 'orque', 'm', -16.4, 9, 190, 'forge', 0, '#7d7466', ['#4a3a34', '#262a2e'], 'Je répare. Je ne promets pas. Braisine promet, elle a encore l’âge.', 'L’obsidienne coupe celui qui la porte avant celui qui l’affronte.'],
    ['ursule', 'Ursule Garde-Cendre', 'Sentinelle', 'garde', 'humain', 'f', -45, 7.4, 270, 'garde', 6, '#b9b2a3', null, 'On relève la garde quand la cendre atteint la cheville.', 'Le dragon passe à l’aube. On s’y règle pour le petit déjeuner.'],
    ['hector', 'Hector Bras-Dessus', 'Vétéran', 'habitant', 'humain', 'm', 10.6, 13, 210, 'garde', 1, '#ece0c4', null, 'J’ai tenu la Porte d’Ashkarn onze jours. Le douzième, il n’y avait plus de porte.', 'Bois un coup avec nous. Le feu est plus vieux que la peur.'],
    ['philippa', 'Philippa Plume-Noire', 'Chroniqueuse', 'habitant', 'elfe', 'f', -6.2, 5.6, 140, 'mage', 5, '#262a2e', ['#3a3440', '#c9963f'], 'J’écris le nom de ceux qui montent. J’ai appris à laisser de la place pour la date.', 'Comment veux-tu finir ? Je parle de la phrase.'],
  ],
};

// ═════════════ Assemblage
export interface Construction { settlements: Settlement[]; colliders: Collider[]; tabliers: Tablier[] }
/** y = altitude du tablier aux deux bouts, len = longueur, s = échelle du modèle */
export interface Pont { x: number; z: number; yaw: number; len: number; y: number; s: number; pierre: boolean }
const npc = (v: { x: number; z: number }, h: Hab): Npc => { const [id, name, title, role, race, sex, x, z, deg, tenue, hair, hairColor, tint, ...lines] = h; return { id, name, title, role, x: v.x + x, z: v.z + z, yaw: deg * PI / 180, look: { race, sex, hair, hairColor, outfit: TENUES[tenue], ...(tint ? { tint } : {}) }, lines }; };

/** Construit toutes les villes, tous les lieux et le mobilier des routes. sol = relief nu. */
export function construire(sol: Sol, cat: Record<string, Fiche>, pois: Poi[], routes: { pts: Pt[]; w: number }[], ponts: Pont[]): Construction {
  const colliders: Collider[] = [], tabliers: Tablier[] = [], settlements: Settlement[] = [];
  const clore = (m: Chantier, poi: string, npcs: Npc[] = []) => { colliders.push(...m.colliders); tabliers.push(...m.tabliers); settlements.push({ poi, props: m.props, npcs, lights: m.lights }); };
  for (const v of VILLAGES) {
    const m = new Chantier(sol, cat), s = new Pose(m, v.x, sol(v.x, v.z), v.z, 0, v);
    v.bats.forEach((b, i) => batir(m, v, b, i)); HABILLAGE[v.poi](s);
    const qs = PNJ_QUETES.filter((q) => POSTES[q.id]?.[0] === v.poi).map((q) => { const [, x, z, deg, tenue, hair, col, tint] = POSTES[q.id]; return npc(v, [q.id, q.name, q.title, 'quete', q.race, q.sex, x, z, deg, tenue, hair, col, tint ?? null, ...q.lines]); });
    clore(m, v.poi, [...qs, ...HABITANTS[v.poi].map((h) => npc(v, h))]);
  }
  for (const p of pois) { const f = DECORS[p.id] ?? (p.kind === 'autel' ? autel : undefined); if (!f) continue; const m = new Chantier(sol, cat); f(new Pose(m, p.x, sol(p.x, p.z), p.z, p.yaw ?? 0));
    if (p.zone === 'ambrelune') for (const q of m.props) if (/Twisted|CommonTree/.test(q.asset)) q.tint ??= ['#e8a23c', '#d9772c', '#c9482a'][Math.floor(hasard(q.x * 10, q.z * 10) * 3)];
    clore(m, p.id); }
  // routes : ponts, bornes tous les 260 m, panneaux aux carrefours
  const m = new Chantier(sol, cat);
  for (const p of ponts) pont(m, p);
  routes.forEach((r, i) => {
    let reste = 130; const loin = (x: number, z: number) => pois.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 12) && ponts.every((p) => Math.hypot(p.x - x, p.z - z) > p.len / 2 + 6);
    for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L; reste -= L;
      if (reste > 0) continue; reste = 260; const c = k % 2 ? 1 : -1, x = bx + nx * c * (r.w / 2 + 1), z = bz + nz * c * (r.w / 2 + 1);
      if (r.w >= 5 && loin(x, z)) new Pose(m, x, 0, z, Math.atan2(-nx * c, -nz * c)).o(r.w >= 6 ? 'perso/borne' : 'nature/Rock_Medium_2', 0, 0, 0, r.w >= 6 ? 1.1 : 0.4);
    }
    const [ax, az] = r.pts[0], [bx, bz] = r.pts[Math.min(3, r.pts.length - 1)], L = Math.hypot(bx - ax, bz - az) || 1; // panneau au départ
    const x = ax + (bx - ax) / L * 7 - (bz - az) / L * (r.w / 2 + 1.4), z = az + (bz - az) / L * 7 + (bx - ax) / L * (r.w / 2 + 1.4);
    if (loin(x, z) && i > 0) { const q = new Pose(m, x, 0, z, Math.atan2(bx - ax, bz - az) + 0.6); q.o('perso/panneau', 0, 0); if (r.w >= 5) { q.o('perso/lampadaire', 1.8, 0.6); m.lights.push({ x: q.mx(1.8, 0.6), y: sol(x, z) + 3.3, z: q.mz(1.8, 0.6), color: '#ffc26a', r: 12 }); } }
  });
  clore(m, 'routes');
  return { settlements, colliders, tabliers };
}
/** Pont du kit perso (pierre 22 m, bois 12 m), mis à l'échelle de la traversée. Tablier et garde-corps suivent le modèle (tools/decor/perso.py). */
function pont(m: Chantier, p: Pont) {
  const q = new Pose(m, p.x, p.y, p.z, p.yaw), [L, w, y0, arc, garde] = p.pierre ? [22, 4.9, 2.4, 1.2, 2.6] : [12, 3.2, 1.2, 0.4, 1.6];
  q.p(p.pierre ? 'perso/pont_pierre' : 'perso/pont_bois', 0, -y0 * p.s, 0, 0, p.s);
  q.tablier(0, 0, (garde - 0.1) * p.s, L / 2 * p.s, p.y, arc * p.s);
  for (const k of [-1, 1]) { m.colliders.push({ k: 'b', x: q.mx(k * garde * p.s, 0), z: q.mz(k * garde * p.s, 0), y: p.y - 6, hx: 0.25 * p.s, hz: L / 2 * p.s, yaw: p.yaw, h: 6.9 + arc * p.s }); if (p.pierre) for (const e of [-1, 1]) { const x = k * (w / 2 * p.s + 1.3), z = e * (L / 2 * p.s + 0.8); q.o('perso/lampadaire', x, z, k > 0 ? PI : 0); q.lum(x - k * 0.5, 3.2, z, '#ffc26a', 13); } }
}
