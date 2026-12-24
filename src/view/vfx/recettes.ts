// Les coups et les déflagrations : une recette par clé `vfx`, écrite pour n'importe quelle forme (cercle, couronne, cône, bande).
// Clé inconnue ou absente : l'école et la forme suffisent à composer un effet complet.
import * as THREE from 'three';
import type { School } from '../../sim/types';
import { ECOLE } from '../palette';
import { ECOLES, FLASH, ANNEAU, G, LUEUR, M, TONS, nuance, type Tons } from './ecoles';
import { F, R, S, TAU, hasard, type Grain } from './moteur';
import { aireDe, centre, dedans, PT, type Cadre, type Effets } from './scene';

export type Recette = (x: Effets, c: Cadre, a: Auteur) => void;
/** celui qui frappe : taille, geste en cours, main et bouche en repère monde */
export interface Auteur { h: number; tag: string; main: THREE.Vector3; bouche: THREE.Vector3; boss: boolean }
const borne = (a: number, b: number, v: number) => Math.max(a, Math.min(b, v)), v1 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion();
const fx = (c: Cadre) => Math.sin(c.yaw), fz = (c: Cadre) => Math.cos(c.yaw);
/** échelle des grains selon la taille de l'effet */
const ech = (c: Cadre) => borne(0.75, 1.9, 0.55 + Math.sqrt(aireDe(c.s)) * 0.09);
const cercle = (c: Cadre) => c.s.k === 'cercle' || (c.s.k === 'cone' && c.s.angle >= 200);
/** couronne, secteur ou bande : ce que la marque au sol doit laisser vide */
export const masque = (c: Cadre) => (c.s.k === 'anneau' ? { trou: c.s.r / c.s.r2 } : c.s.k === 'cone' ? { demi: (c.s.angle * Math.PI) / 360 } : c.s.k === 'ligne' ? { carre: true } : {});
/** pose une matière au sol dans la forme exacte */
export function tapis(x: Effets, c: Cadre, cas: number, a: number, b: number, vie: number, o: Partial<Parameters<Effets['sol']>[0]> = {}) {
  const l = c.s.k === 'ligne' ? c.s : null, d = l ? l.len / 2 : 0; return x.sol({ c: cas, x: c.x + fx(c) * d, y: c.y, z: c.z + fz(c) * d, r: l ? l.w / 2 : c.r, rz: l ? l.len / 2 : undefined, yaw: c.yaw, vie, a, b, ...masque(c), ...o });
}

// ───────────── Briques
export function onde(x: Effets, X: number, y: number, z: number, r: number, e: School, vie = 0.45, k = 1) {
  const t = ECOLES[e].t, a = e === 'physique' ? M.laitonC : t.c, b = e === 'physique' ? M.terre : t.v, add = e === 'physique' ? 0.35 : Math.min(0.85, ECOLES[e].add + 0.1);
  x.sol({ c: S.onde, x: X, y, z, r, vie, a, b, lum: 1.2 * k, add: add * 0.85, al: 0.85, entree: 0.01, sortie: 0.1 }); x.forme({ st: F.onde, x: X, y, z, r0: r, r1: r * 1.04, h1: 0.25 + r * 0.16, s0: 0.01, s1: 1, vie, a, b, lum: 1.1 * k, al: 0.6, add: add * 0.7 });
}
export function eclat(x: Effets, X: number, y: number, z: number, e: School, k = 1) { x.jet(FLASH[e], 1, X, y, z, 0, k); x.jet(LUEUR[e], 1, X, y, z, 0, k * 1.9); }
/** un sceau de feu reste orange : le jaune est réservé au coeur des flammes */
const BRAISE = nuance(ECOLE.feu, 0.16, 0.03), vif = (t: Tons) => (t === TONS.feu ? BRAISE : t.c);
export function sceau(x: Effets, X: number, y: number, z: number, r: number, e: School, vie: number, o: Partial<Parameters<Effets['sol']>[0]> = {}) { const E = ECOLES[e], t = E.t; if (e === 'ombre') x.sol({ c: S.voile, x: X, y, z, r: r * 1.12, vie, a: t.n, b: M.encre, lum: 0.5, al: 0.7, add: 0, entree: 0.2, sortie: 0.4 }); return x.sol({ c: E.sceau, x: X, y, z, r, vie, yaw: hasard(0, TAU), a: vif(t), b: t.v, lum: e === 'ombre' ? 0.95 : E.add > 0.5 ? 1.35 : 1.15, add: Math.min(0.8, E.add + 0.1), spin: 0.35, entree: 0.22, ...o }); }
/** colonne de lumière */
export function colonne(x: Effets, X: number, y: number, z: number, r: number, h: number, e: School | null, vie: number, o: Partial<Parameters<Effets['forme']>[0]> = {}) { const t = e ? TONS[e] : null, vive = !e || ECOLES[e].add > 0.5; return x.forme({ st: F.colonne, x: X, y: y - 0.1, z, r0: r, r1: r * 0.92, h1: h, s0: 0.85, s1: 1, vie, a: t?.c ?? 0, b: t?.v ?? 0, lum: vive ? 1.35 : 1.1, al: 0.85, add: vive ? 0.85 : 0.5, sortie: vie * 0.55, ...o }); }
/** pièces qui jaillissent du sol, inclinées vers l'extérieur */
export function herisse(x: Effets, c: Cadre, f: 'cristal' | 'ronce' | 'pic', n: number, h: [number, number], vie: number, col: number, lueur = 0, force = 0, bord = false) {
  for (let i = 0; i < n; i++) {
    dedans(c); if (bord) { const a = (i / n) * TAU + hasard(-0.1, 0.1); PT.x = c.x + Math.sin(a) * c.r * hasard(0.86, 1); PT.z = c.z + Math.cos(a) * c.r * hasard(0.86, 1); PT.ro = 1; }
    const X = PT.x, Z = PT.z, ro = PT.ro, s = hasard(h[0], h[1]), p = x.solides.prend(f, X, x.y(X, Z, c.y) - (f === 'pic' ? 0.12 : 0.04), Z, s * (f === 'cristal' ? hasard(0.8, 1.15) : 1), vie * hasard(0.8, 1.1), col, lueur, force); p.mode = 2; p.t0 += ro * 0.14; p.reflet = 1; p.sy = f === 'cristal' ? hasard(0.85, 1.3) : 1;
    const dx = X - c.x, dz = Z - c.z, l = Math.hypot(dx, dz) || 1; p.q.setFromUnitVectors(Y, v1.set((dx / l) * 0.45 * ro + hasard(-0.18, 0.18), 1, (dz / l) * 0.45 * ro + hasard(-0.18, 0.18)).normalize()).multiply(q1.setFromAxisAngle(Y, Math.random() * TAU));
  }
}
const seme = (x: Effets, c: Cadre, f: Grain, n: number, h: number, k: number, etale = 0.08) => { n = Math.max(1, Math.round(n * x.lum.part)); for (let i = 0; i < n; i++) { dedans(c); const X = PT.x, Z = PT.z, ro = PT.ro; x.retard = ro * etale + Math.random() * 0.05; x.jet(f, 1, X, x.y(X, Z, c.y) + h * Math.random(), Z, 0, k); } };

// ───────────── Une déflagration par école
const FOND: Record<School, (x: Effets, c: Cadre, n: number, k: number) => void> = {
  physique(x, c, n, k) { seme(x, c, G.poussiere, n * 0.8, 0.2, k); seme(x, c, G.pierre, n * 0.8, 0.2, k); if (cercle(c)) onde(x, c.x, c.y, c.z, c.r, 'physique'); x.debris('roche', n * 0.3, c.x + fx(c) * c.r * 0.4, c.y, c.z + fz(c) * c.r * 0.4, c.r * 0.5, [0.1, 0.24], 5, M.pierre); },
  feu(x, c, n, k) {
    const E = ECOLES.feu; tapis(x, c, S.nappe, TONS.feu.c, TONS.feu.n, 0.9, { lum: 1.5, add: 0.55, p: 1, entree: 0.1, sortie: 0.6 }); seme(x, c, E.corps, n, 0.3, k * 1.15); seme(x, c, E.eclat, n, 0.3, k); x.retard = 0.1; seme(x, c, E.brume, n * 0.35, 0.7, k);
    if (cercle(c)) x.sol({ c: S.brulure, x: c.x, y: c.y, z: c.z, r: c.r * 0.95, vie: 3.2, a: M.braise, b: M.encre, lum: 1.2, al: 0.8, add: 0.12, entree: 0.1, sortie: 1.6, yaw: hasard(0, TAU) });
  },
  givre(x, c, n, k) {
    const E = ECOLES.givre, t = E.t; tapis(x, c, S.gel, t.c, t.v, 2.4, { lum: 1.05, al: 0.7, add: 0.3, entree: 0.22, sortie: 0.9 }); herisse(x, c, 'cristal', borne(4, 20, n * 0.45), [0.35 * k, 0.95 * k], 1.15, t.v, t.v, 0.55);
    seme(x, c, E.corps, n * 0.5, 0.3, k); seme(x, c, E.eclat, n * 0.7, 0.4, k); seme(x, c, E.motif, n * 0.4, 0.8, k);
  },
  arcane(x, c, n, k) { const E = ECOLES.arcane; if (cercle(c)) { sceau(x, c.x, c.y, c.z, c.r, 'arcane', 0.85, { entree: 0.12 }); onde(x, c.x, c.y, c.z, c.r, 'arcane', 0.4); } else tapis(x, c, S.voile, E.t.c, E.t.v, 0.4, { lum: 1.2, al: 0.6, entree: 0.05, sortie: 0.3 }); seme(x, c, E.motif, n * 0.6, 0.8, k); seme(x, c, E.eclat, n * 0.8, 0.6, k); seme(x, c, E.brume, n * 0.3, 0.6, k); },
  ombre(x, c, n, k) {
    const E = ECOLES.ombre, t = E.t; tapis(x, c, S.nappe, t.v, t.n, 1.1, { lum: 1.1, add: 0.1, p: 0.6, entree: 0.12, sortie: 0.7 }); if (cercle(c)) sceau(x, c.x, c.y, c.z, c.r * 0.9, 'ombre', 0.9, { entree: 0.12, spin: -0.5 });
    seme(x, c, E.corps, n, 0.4, k * 1.15); seme(x, c, E.eclat, n * 0.6, 0.4, k); seme(x, c, E.brume, n * 0.4, 0.8, k); seme(x, c, E.motif, Math.min(5, n * 0.18), 1, k);
  },
  sacre(x, c, n, k) {
    const E = ECOLES.sacre; if (cercle(c)) { sceau(x, c.x, c.y, c.z, c.r, 'sacre', 0.9, { entree: 0.1 }); onde(x, c.x, c.y, c.z, c.r, 'sacre', 0.45); } else tapis(x, c, S.voile, E.t.c, E.t.v, 0.5, { lum: 1.4, al: 0.7, entree: 0.05, sortie: 0.35 });
    const m = borne(3, 9, n * 0.3); for (let i = 0; i < m; i++) { dedans(c); colonne(x, PT.x, x.y(PT.x, PT.z, c.y), PT.z, hasard(0.18, 0.4) * k, hasard(2.4, 4.4), 'sacre', hasard(0.4, 0.7), { retard: PT.ro * 0.12 }); } seme(x, c, E.eclat, n * 0.7, 0.8, k); seme(x, c, E.motif, n * 0.35, 1, k);
  },
  nature(x, c, n, k) { const E = ECOLES.nature, t = E.t; tapis(x, c, S.voile, t.v, t.s, 0.8, { lum: 0.9, al: 0.6, add: 0.25, entree: 0.08, sortie: 0.5 }); herisse(x, c, 'ronce', borne(2, 12, n * 0.3), [0.8 * k, 1.4 * k], 0.9, t.s); seme(x, c, E.corps, n, 0.6, k); seme(x, c, E.eclat, n * 0.4, 0.3, k); seme(x, c, E.brume, n * 0.3, 0.4, k); seme(x, c, E.motif, n * 0.4, 0.8, k); },
  sang(x, c, n, k) { const E = ECOLES.sang; if (cercle(c)) x.sol({ c: S.tache, x: c.x, y: c.y, z: c.z, r: c.r * 0.9, vie: 2.6, a: E.t.v, b: E.t.s, lum: 0.9, add: 0, entree: 0.08, sortie: 1.2, yaw: hasard(0, TAU) }); seme(x, c, E.corps, n * 0.4, 0.8, k); seme(x, c, E.eclat, n * 1.2, 0.8, k); seme(x, c, E.brume, n * 0.3, 0.6, k); },
  foudre(x, c, n, k) { const m = borne(1, 6, n * 0.14); for (let i = 0; i < m; i++) { dedans(c); foudre(x, PT.x, x.y(PT.x, PT.z, c.y), PT.z, i ? 0.6 : 1); } if (cercle(c)) { sceau(x, c.x, c.y, c.z, c.r, 'foudre', 0.7, { entree: 0.04, spin: 0, lum: 1.8 }); onde(x, c.x, c.y, c.z, c.r, 'foudre', 0.3); } seme(x, c, ECOLES.foudre.eclat, n, 0.3, k); seme(x, c, ECOLES.foudre.corps, n * 0.3, 0.8, k, 0.2); },
  temps(x, c, n, k) {
    const E = ECOLES.temps, t = E.t; if (cercle(c)) { sceau(x, c.x, c.y, c.z, c.r, 'temps', 1, { entree: 0.12, spin: 2.2 }); x.forme({ st: F.halo, x: c.x, y: c.y + 0.9, z: c.z, r0: c.r * 0.72, r1: c.r * 0.8, s0: 0.3, s1: 1, spin: -2.5, vie: 0.6, a: M.laitonC, b: t.v, lum: 1.8, p: 24, sortie: 0.35 }); } else tapis(x, c, S.voile, t.c, t.v, 0.45, { lum: 1.1, al: 0.6, entree: 0.05 });
    seme(x, c, E.motif, n * 0.5, 0.9, k); seme(x, c, E.eclat, n, 0.6, k); seme(x, c, E.corps, n * 0.2, 0.8, k);
  },
};
export function defaut(x: Effets, c: Cadre, k = 1) {
  const n = borne(5, 34, aireDe(c.s) * 0.5) * k * (1 - 0.45 * x.charge); FOND[c.e](x, c, n, ech(c)); centre(c); const X = PT.x, Z = PT.z; if (c.e !== 'physique') { eclat(x, X, c.y + 0.7, Z, c.e, ech(c) * 1.2); x.lumiere(c.e, X, c.y + 1.2, Z, 1, 5 + c.r, 0.4); }
}
/** coup de foudre venu du ciel */
export function foudre(x: Effets, X: number, y: number, z: number, k = 1) {
  x.eclair(X + hasard(-2, 2), y + 13, z + hasard(-2, 2), X, y, z, 'foudre', 0.2 * k, 0.26, 1.5); x.eclair(X + hasard(-1.5, 1.5), y + 9, z + hasard(-1.5, 1.5), X, y, z, 'foudre', 0.08 * k, 0.18, 1.7, 0.8); x.jet(FLASH.foudre, 1, X, y + 0.3, z, 0, 1.3 * k); if (k > 0.8) x.jet(LUEUR.foudre, 1, X, y + 0.5, z, 0, 2.2 * k); x.jet(ECOLES.foudre.eclat, 12 * k, X, y + 0.1, z, 0.2, 1.1, 0, 1, 0);
  x.sol({ c: S.foudre, x: X, y, z, r: 1.5 * k, vie: 1.4, a: TONS.foudre.c, b: M.suie, lum: 1.7, add: 0.5, entree: 0.03, sortie: 1, yaw: hasard(0, TAU) }); if (k > 0.8) x.lumiere('foudre', X, y + 2, z, 1.4, 14, 0.25);
}
export function explosion(x: Effets, c: Cadre, k = 1) {
  const { e, E } = c, r = c.r, s = borne(0.7, 2, r / 2.4) * k, y = c.y + 0.35, n = borne(8, 30, r * 6) * (1 - 0.4 * x.charge);
  eclat(x, c.x, y + 0.3, c.z, e, s * 1.7); onde(x, c.x, c.y, c.z, r, e, 0.34 + r * 0.02); x.lumiere(e, c.x, y + 0.8, c.z, 1.5, 6 + r * 1.6, 0.45);
  if (e === 'feu') {
    x.jet(E.corps, n, c.x, y, c.z, r * 0.5, s * 1.25); x.jet(E.eclat, n * 1.4, c.x, y, c.z, r * 0.2, s * 1.2); x.retard = 0.06; x.etale = 0.16; x.jet(E.brume, n * 0.55, c.x, y + 0.4, c.z, r * 0.55, s * 1.15); x.jet(E.motif, n * 0.8, c.x, y, c.z, r * 0.5, s);
    x.sol({ c: S.brulure, x: c.x, y: c.y, z: c.z, r: r * 0.95, vie: 4, a: M.braise, b: M.encre, lum: 1.6, al: 0.85, add: 0.12, entree: 0.05, sortie: 2, yaw: hasard(0, TAU) }); x.forme({ st: F.dome, x: c.x, y, z: c.z, r0: r * 0.95, r1: r * 0.95, h0: 0, s0: 0.25, s1: 1, vie: 0.32, a: E.t.c, b: E.t.v, lum: 1.5 });
  } else FOND[e](x, c, n * 0.8, s);
}

// ───────────── Tranchants
interface Tranche { sens?: number; roll?: number; pitch?: number; ep?: number; h?: number; arc?: number; r?: number; vie?: number; retard?: number; lum?: number; al?: number; a?: number; b?: number; add?: number; avance?: number }
export function croissant(x: Effets, c: Cadre, o: Tranche = {}) {
  const t = c.E.t, s = o.sens ?? 1, phys = c.e === 'physique', angle = c.s.k === 'cone' ? c.s.angle : c.s.k === 'cercle' ? 360 : 70, arc = o.arc ?? Math.min(TAU, ((angle + (angle < 300 ? 34 : 0)) * Math.PI) / 180), R1 = (o.r ?? c.r) * 1.04, av = o.avance ?? 0;
  return x.forme({ st: F.taille, x: c.x + fx(c) * av, y: c.y + (o.h ?? 1.05), z: c.z + fz(c) * av, yaw: c.yaw, pitch: o.pitch ?? 0, roll: o.roll ?? 0, r0: R1 * (1 - (o.ep ?? 0.55)), r1: R1, a0: -s * arc * 0.5, arc: s * arc, vie: o.vie ?? 0.3, retard: o.retard, sortie: 0.08, a: o.a ?? (phys ? M.blanc : t.c), b: o.b ?? (phys ? M.acier : t.v), lum: o.lum ?? (phys ? 1.15 : 1.7), al: o.al ?? 0.95, add: o.add ?? (phys ? 0.6 : c.e === 'ombre' ? 0.3 : 0.8) });
}
/** sens et inclinaison du geste, pour que la traînée suive l'animation */
const GESTE: Record<string, [number, number]> = { attaque1: [1, 0.3], attaque2: [-1, 0.2], attaque3: [1, -0.42], attaque4: [-1, -0.3], lourde: [1, 0.62], charge: [-1, 0.12], art: [1, -0.15], balayage: [1, 0.05] };
const taille = (ep: number, large = false): Recette => (x, c, a) => {
  if (c.s.k === 'ligne') return aplomb(x, c, a, false); const [s, roll] = GESTE[a.tag] ?? [1, 0.2], h = a.h * 0.58; croissant(x, c, { sens: s, roll: s * roll, h, ep });
  if (large) { croissant(x, c, { sens: s, roll: s * roll + 0.09, h: h - 0.12, ep: ep * 0.7, r: c.r * 0.84, retard: 0.03, al: 0.5, vie: 0.26 }); x.jet(G.poussiere, 4, c.x + fx(c) * c.r * 0.6, c.y + 0.1, c.z + fz(c) * c.r * 0.6, c.r * 0.4, 0.6); }
};
/** coup vertical : la lame tombe devant soi */
function aplomb(x: Effets, c: Cadre, a: Auteur, sol = true) {
  const h = a.h * 0.62; croissant(x, c, { sens: -1, roll: Math.PI / 2, arc: 2.7, h, ep: 0.5, r: Math.min(c.r, 3.4), vie: 0.3 }); const d = Math.min(c.r * 0.72, 4), X = c.x + fx(c) * d, Z = c.z + fz(c) * d, y = x.y(X, Z, c.y); if (!sol) return;
  const R0 = borne(1.1, 2.6, c.r * 0.5), t = c.E.t; x.sol({ c: S.fissure, x: X, y, z: Z, r: R0 * 1.15, vie: 2.4, a: c.e === 'physique' ? M.terreS : vif(t), b: M.encre, lum: c.e === 'physique' ? 0.9 : 2, add: c.e === 'physique' ? 0 : 0.5, entree: 0.06, sortie: 1.2, yaw: hasard(0, TAU) });
  onde(x, X, y, Z, R0 * 1.3, c.e, 0.34, 0.85); x.jet(G.poussiere, 9, X, y + 0.1, Z, R0 * 0.5, 1); x.jet(G.pierre, 9, X, y + 0.1, Z, 0.4, 1); x.debris('roche', 6, X, y, Z, 0.5, [0.09, 0.2], 5, M.pierre); if (c.e !== 'physique') { x.jet(c.E.eclat, 14, X, y + 0.2, Z, 0.4, 1.1); x.jet(c.E.corps, 7, X, y + 0.2, Z, 0.7, 1); eclat(x, X, y + 0.4, Z, c.e, 1.2); }
}
function estoc(x: Effets, c: Cadre, a: Auteur) {
  const l = c.r, h = a.h * 0.56, X = c.x + fx(c) * 0.5, Z = c.z + fz(c) * 0.5, ex = c.x + fx(c) * l, ez = c.z + fz(c) * l, t = c.E.t, ph = c.e === 'physique', A = ph ? M.blanc : t.c, B = ph ? nuance(M.os, -0.3) : t.v;
  const r = x.rubans.prend(R.trainee, 0.03, 0.3, A, B, ph ? 1.4 : 2.2, 0.6, 0.2); r.tend(X, c.y + h, Z, ex, c.y + h * 0.95, ez, 10); r.sortie = 0.16; const q = x.rubans.prend(R.rayon, 0.02, 0.07, A, A, 2.6, 0.9, 0.12); q.tend(X, c.y + h, Z, ex, c.y + h * 0.95, ez, 6); q.sortie = 0.1;
  for (const [d, k] of [[0.55, 0.42], [0.85, 0.28]]) x.forme({ st: F.halo, x: c.x + fx(c) * l * d, y: c.y + h, z: c.z + fz(c) * l * d, yaw: c.yaw, pitch: Math.PI / 2, r0: k * 0.7, r1: k, s0: 0.4, s1: 1.5, vie: 0.2, a: A, b: B, lum: 1.4, al: 0.7, sortie: 0.15 }); x.jet(ph ? ECOLES.physique.eclat : c.E.eclat, 5, ex, c.y + h, ez, 0.05, 0.8, fx(c), 0, fz(c));
}
function dague(x: Effets, c: Cadre, a: Auteur) {
  if (c.s.k === 'cercle') { croissant(x, c, { h: a.h * 0.6, ep: 0.32, arc: TAU * 0.98, vie: 0.3 }); croissant(x, c, { h: a.h * 0.42, ep: 0.26, arc: TAU * 0.98, r: c.r * 0.86, retard: 0.05, sens: 1, vie: 0.28, al: 0.7 }); x.jet(G.poussiere, 6, c.x, c.y + 0.1, c.z, c.r * 0.5, 0.7); return; }
  const s = a.tag === 'attaque2' ? -1 : 1; croissant(x, c, { sens: s, roll: 0.75 * s, h: a.h * 0.6, ep: 0.34, arc: 2, vie: 0.2 }); if (a.tag !== 'attaque1' && a.tag !== 'attaque2') croissant(x, c, { sens: -s, roll: -0.75 * s, h: a.h * 0.6, ep: 0.34, arc: 2, vie: 0.2, retard: 0.05 });
}
function onde2(x: Effets, c: Cadre, a: Auteur) {
  const k = ech(c), r = c.r, X = c.x + (cercle(c) ? 0 : fx(c) * r * 0.45), Z = c.z + (cercle(c) ? 0 : fz(c) * r * 0.45), t = c.E.t, ph = c.e === 'physique', R0 = cercle(c) ? r : r * 0.6;
  onde(x, X, c.y, Z, R0, c.e, 0.46, 1.15); x.sol({ c: S.fissure, x: X, y: c.y, z: Z, r: R0 * 0.8, vie: 3, a: ph ? M.terreS : vif(t), b: ph ? M.encre : t.v, lum: ph ? 0.9 : 1.3, add: ph ? 0 : 0.5, entree: 0.12, sortie: 1.4, yaw: hasard(0, TAU) });
  for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU; x.vx = Math.sin(an) * r * 1.3; x.vz = Math.cos(an) * r * 1.3; x.jet(G.poussiere, 1, X + Math.sin(an) * R0 * 0.25, c.y + 0.15, Z + Math.cos(an) * R0 * 0.25, 0.2, k * 1.1); }
  x.jet(G.pierre, 14, X, c.y + 0.2, Z, r * 0.3, k); x.debris('roche', 12, X, c.y, Z, r * 0.35, [0.12, 0.32], 7, M.pierre); if (!ph) { x.jet(c.E.corps, 12, X, c.y + 0.3, Z, r * 0.5, k); x.jet(c.E.eclat, 20, X, c.y + 0.3, Z, r * 0.3, k * 1.2); x.jet(c.E.motif, 10, X, c.y + 0.4, Z, r * 0.5, k); eclat(x, X, c.y + 0.6, Z, c.e, k * 1.7); x.lumiere(c.e, X, c.y + 1.4, Z, 1.4, 8 + r); }
  x.ctx.shake(borne(0.12, 0.5, r * 0.07), 0.3); if (a.boss) herisse(x, c, 'pic', 9, [0.5, 1.1], 1, M.pierre);
}
function tourbillon(x: Effets, c: Cadre, a: Auteur) {
  croissant(x, c, { h: a.h * 0.6, ep: 0.5, arc: TAU * 0.97, vie: 0.36 }); croissant(x, c, { h: a.h * 0.34, ep: 0.42, arc: TAU * 0.97, r: c.r * 0.86, retard: 0.06, vie: 0.32, al: 0.7 }); const t = c.E.t, ph = c.e === 'physique';
  x.forme({ st: F.trombe, x: c.x, y: c.y, z: c.z, r0: c.r * 0.42, r1: c.r * 0.86, h1: a.h * 0.9, s0: 0.7, s1: 1, spin: 5, vie: 0.4, a: ph ? M.os : t.c, b: ph ? M.terre : t.v, lum: ph ? 1 : 1.8, al: 0.45, add: ph ? 0.2 : 0.75, sortie: 0.25 }); x.jet(G.poussiere, 9, c.x, c.y + 0.1, c.z, c.r * 0.7, 0.9);
}
/** cassure qui file le long d'une bande : pointes en cascade */
const faille = (piece: 'pic' | 'cristal' | 'ronce', col: number, lueur: number, force: number): Recette => (x, c) => {
  const l = c.s.k === 'ligne' ? c.s.len : c.r, w = c.s.k === 'ligne' ? c.s.w : 1.6, n = borne(5, 18, Math.round(l / 1.05)), t = c.E.t, ph = c.e === 'physique', pas = Math.min(0.05, 0.5 / n);
  if (piece !== 'pic' || !ph) tapis(x, { ...c, s: { k: 'ligne', len: l, w: w * 1.3 } }, piece === 'cristal' ? S.gel : S.nappe, t.c, t.n, 2, { lum: piece === 'cristal' ? 1.2 : 1.7, add: 0.4, p: 1, entree: 0.25, sortie: 1, al: 0.85 });
  for (let d = w * 0.6; piece === 'pic' && d < l; d += w * 1.1) { const X = c.x + fx(c) * d, Z = c.z + fz(c) * d; x.sol({ c: S.fissure, x: X, y: x.y(X, Z, c.y), z: Z, r: w * 0.95, vie: 2.6, retard: (d / l) * 0.5, a: ph ? M.terreS : vif(t), b: M.encre, lum: ph ? 0.8 : 1.5, add: ph ? 0 : 0.4, entree: 0.08, sortie: 1.2, yaw: hasard(0, TAU) }); }
  for (let i = 0; i < n; i++) {
    const d = (i + 0.6) * (l / n), X = c.x + fx(c) * d, Z = c.z + fz(c) * d, y = x.y(X, Z, c.y), T = i * pas;
    for (let j = 0; j < 2; j++) { const u = hasard(-0.4, 0.4) * w, p = x.solides.prend(piece, X + fz(c) * u, y - 0.08, Z - fx(c) * u, hasard(0.55, 1.05) * borne(0.8, 1.8, w * 0.55), 0.9 + T, col, lueur, force); p.mode = 2; p.t0 += T; p.reflet = piece === 'pic' ? 0 : 1; p.sy = hasard(0.9, 1.5); p.q.setFromUnitVectors(Y, v1.set(fx(c) * 0.5 + fz(c) * u * 0.5, 1, fz(c) * 0.5 - fx(c) * u * 0.5).normalize()).multiply(q1.setFromAxisAngle(Y, Math.random() * TAU)); }
    x.retard = T; x.jet(ph || piece === 'pic' ? G.poussiere : c.E.brume, 1.5, X, y + 0.2, Z, w * 0.4, 1); x.retard = T; x.jet(ph ? G.pierre : c.E.eclat, 3, X, y + 0.2, Z, w * 0.3, 1); if (!ph) { x.retard = T; x.jet(c.E.corps, 1.5, X, y + 0.2, Z, w * 0.3, 1); }
  }
  if (!ph) x.lumiere(c.e, c.x + fx(c) * l * 0.5, c.y + 1.4, c.z + fz(c) * l * 0.5, 1, 4 + l * 0.7, 0.6);
};
/** jet conique depuis la bouche (ou la main) */
function souffle(x: Effets, c: Cadre, a: Auteur) {
  const an = c.s.k === 'cone' ? Math.min(c.s.angle, 110) : 40, l = c.r, d = a.boss ? a.bouche : a.main, k = borne(0.8, 2.2, l / 6), n = borne(12, 40, l * 3), v = l / 0.42, t = c.E.t, larg = Math.tan((an * Math.PI) / 360) * l, tx = c.x + fx(c) * l * 0.7 - d.x, ty = c.y + 0.4 - d.y, tz = c.z + fz(c) * l * 0.7 - d.z, tl = Math.hypot(tx, ty, tz) || 1, E = c.E;
  x.forme({ st: F.souffle, x: d.x, y: d.y, z: d.z, yaw: c.yaw, pitch: Math.PI / 2 - Math.asin(ty / tl), r0: 0.12, r1: Math.min(larg, l * 0.6) * 0.8, h1: l, s0: 0.7, s1: 1, vie: 0.42, a: t.c, b: t.v, lum: c.e === 'ombre' ? 1 : 2, al: 0.8, add: E.add, sortie: 0.25 });
  for (let i = 0; i < n; i++) { const y = c.yaw + (Math.random() - 0.5) * (an * Math.PI / 180) * 0.9, w = v * hasard(0.75, 1.15), f = i % 4 === 0 ? E.brume : i % 4 === 1 ? E.eclat : E.corps; x.etale = 0.16; x.vx = Math.sin(y) * w * 0.8; x.vy = (ty / tl) * w * 0.7; x.vz = Math.cos(y) * w * 0.8; x.jet(f, 1, d.x, d.y, d.z, 0.1, k * hasard(0.6, 1)); }
  tapis(x, c, E.nappe === S.gel ? S.gel : S.nappe, t.c, t.n, 1.3, { lum: 1.4, al: 0.7, add: 0.4, p: 0.9, entree: 0.35, sortie: 0.7 }); x.lumiere(c.e, d.x + fx(c) * l * 0.4, c.y + 1.4, d.z + fz(c) * l * 0.4, 1.1, 5 + l, 0.5);
}
function cri(x: Effets, c: Cadre, a: Auteur) {
  const y = c.y + a.h * 0.8, ph = c.e === 'physique', t = c.E.t, A = ph ? M.laitonC : t.c, B = ph ? M.laiton : t.v, large = c.s.k === 'cone' ? 0 : c.r;
  if (large) { onde(x, c.x, c.y, c.z, large, c.e, 0.55, 0.8); for (let i = 0; i < 3; i++) x.forme({ st: F.halo, x: c.x, y: y - 0.2, z: c.z, r0: large * 0.94, r1: large, s0: 0.06, s1: 0.75, vie: 0.5, retard: i * 0.1, a: A, b: B, lum: 1.5, al: 0.6 - i * 0.15, sortie: 0.35 }); }
  else for (let i = 0; i < 4; i++) { const d = c.r * (0.2 + i * 0.22), q = 0.7 + i * 0.5; x.forme({ st: F.onde, x: c.x + fx(c) * d, y, z: c.z + fz(c) * d, yaw: c.yaw, pitch: Math.PI / 2, r0: q, r1: q * 1.25, h1: 0.9 + i * 0.3, s0: 0.3, s1: 1, vie: 0.42, retard: i * 0.06, a: A, b: B, lum: 1.4, al: 0.9, add: ph ? 0.4 : c.E.add }); }
  if (!ph) { seme(x, c, c.E.motif, 7, 1.4, 1.1, 0.35); seme(x, c, c.E.brume, 9, 1, 1, 0.35); } else x.jet(G.rayons, 1, c.x, y, c.z, 0, 1.5); x.jet(G.poussiere, 8, c.x, c.y + 0.1, c.z, 1, 0.9);
}
/** quelque chose d'énorme s'écrase */
const chute = (e: 'feu' | 'roche' | 'givre' | 'astre'): Recette => (x, c) => {
  const k = borne(0.8, 2.4, c.r / 3), y = c.y; x.ctx.shake(borne(0.15, 0.8, c.r * 0.11), 0.4); x.jet(G.poussiere, 12, c.x, y + 0.2, c.z, c.r * 0.5, k * 1.1);
  if (e === 'roche') { onde(x, c.x, y, c.z, c.r, 'physique', 0.42); x.sol({ c: S.fissure, x: c.x, y, z: c.z, r: c.r * 0.95, vie: 3.5, a: M.terreS, b: M.encre, lum: 0.9, add: 0, entree: 0.06, sortie: 1.6, yaw: hasard(0, TAU) }); x.debris('roche', 16, c.x, y, c.z, c.r * 0.35, [0.14 * k, 0.4 * k], 7, M.pierre); x.jet(G.pierre, 18, c.x, y + 0.2, c.z, c.r * 0.3, k * 1.1); herisse(x, c, 'pic', 7, [0.4 * k, 0.8 * k], 1.6, M.pierre); return; }
  if (e === 'givre') { explosion(x, { ...c, e: 'givre', E: ECOLES.givre }); x.debris('cristal', 14, c.x, y, c.z, c.r * 0.3, [0.16 * k, 0.4 * k], 7, TONS.givre.v, TONS.givre.v, 0.6); return; }
  const E = c.E; explosion(x, c, 1.15); x.sol({ c: S.fissure, x: c.x, y, z: c.z, r: c.r, vie: 4, a: vif(E.t), b: E.t.v, lum: 1.5, add: 0.6, entree: 0.1, sortie: 2.6, yaw: hasard(0, TAU) }); x.debris(e === 'feu' ? 'roche' : 'cristal', 18, c.x, y, c.z, c.r * 0.3, [0.14 * k, 0.42 * k], 9, e === 'feu' ? M.suie : E.t.v, E.t.v, e === 'feu' ? 1.6 : 0.8, 1.6);
  colonne(x, c.x, y, c.z, c.r * 0.3, 6 + c.r, c.e, 0.4, { lum: 1.3, al: 0.7 }); if (e === 'feu') { x.forme({ st: F.flammes, x: c.x, y, z: c.z, r0: c.r * 0.85, r1: c.r, h1: 1.2 + c.r * 0.22, s0: 0.25, s1: 1, vie: 0.8, a: E.t.c, b: E.t.v, lum: 1.7, add: 0.4, sortie: 0.45 }); x.retard = 0.1; x.etale = 0.3; x.jet(G.braises, 26, c.x, y + 0.5, c.z, c.r * 0.7, 1.5); }
  else { x.jet(E.motif, 16, c.x, y + 0.5, c.z, c.r * 0.6, 1.3); }
};
function rideau(x: Effets, c: Cadre, h = 2.2, vie = 0.9) {
  const t = c.E.t, n = borne(4, 14, c.r * 0.9); if (c.s.k === 'ligne') { const p = c.s; for (let i = 0; i < n; i++) { const d = ((i + 0.5) / n) * p.len, X = c.x + fx(c) * d, Z = c.z + fz(c) * d; x.retard = (i / n) * 0.18; x.jet(c.E.corps, 3, X, x.y(X, Z, c.y) + 0.3, Z, p.w * 0.4, borne(1, 2, p.w * 0.45)); } return; }
  for (const r of c.s.k === 'anneau' ? [c.s.r, c.s.r2] : [c.r]) x.forme({ st: F.flammes, x: c.x, y: c.y, z: c.z, r0: r * 0.97, r1: r * 1.03, h1: h, s0: c.s.k === 'anneau' ? 0.92 : 0.3, s1: 1, vie, a: t.c, b: t.v, lum: 1.7, add: c.e === 'feu' ? 0.4 : c.E.add, sortie: vie * 0.5 });
}
/** gerbe d'eau qui jaillit */
const geyser = (vase = false): Recette => (x, c) => {
  const k = borne(0.8, 1.8, c.r / 2.4), t = TONS[vase ? 'nature' : 'givre'], A = vase ? nuance(M.terre, 0.25) : t.c, B = vase ? M.terreS : nuance(t.v, -0.35), h = borne(3, 7, c.r * 2);
  if (c.s.k === 'cercle') { x.forme({ st: F.trombe, x: c.x, y: c.y, z: c.z, r0: c.r * 0.5, r1: c.r * 0.72, h1: h, s0: 0.35, s1: 1, spin: 3, vie: 0.65, a: A, b: B, lum: 1.1, add: 0.08, al: 0.95, sortie: 0.4 }); x.forme({ st: F.onde, x: c.x, y: c.y, z: c.z, r0: c.r * 0.9, r1: c.r * 1.15, h1: 0.5 + c.r * 0.28, s0: 0.2, s1: 1, vie: 0.5, a: A, b: B, lum: 1.1, add: 0.1 }); x.sol({ c: S.onde, x: c.x, y: c.y, z: c.z, r: c.r * 1.1, vie: 0.6, a: A, b: B, lum: 1.1, add: 0.2 }); }
  tapis(x, c, S.nappe, A, B, 2, { lum: 1, al: 0.75, add: 0.05, p: 0.5, entree: 0.12, sortie: 1.1 }); const n = borne(8, 30, aireDe(c.s) * 0.7); seme(x, c, vase ? G.poussiere : G.gerbe, n * 0.7, 0.5, k * 1.3); for (let i = 0; i < n; i++) { dedans(c); x.jet(G.eau, 2, PT.x, c.y + 0.3, PT.z, 0.2, k * 1.7); }
};
/** griffes ou crocs : la marque suspendue en l'air, puis le sang sur la cible */
const marque = (cas: number, n: number, taille: number): Recette => (x, c, a) => {
  const d = Math.min(c.r * 0.68, 3.2), X = c.x + fx(c) * d, Z = c.z + fz(c) * d, y = c.y + Math.min(1.5, a.h * 0.55), t = c.E.t, ph = c.e === 'physique', k = borne(1, 2.6, c.r * 0.42) * taille; const f = ph ? CROC[cas] : { ...CROC[cas], a: t.c, b: t.v };
  x.jet(f, n, X, y, Z, 0, k); if (cas === 53) { const s = a.tag === 'attaque2' ? -1 : 1; for (let i = 0; i < 3; i++) croissant(x, c, { sens: s, roll: s * 0.45, h: a.h * 0.55 + (i - 1) * 0.26, ep: 0.2, arc: 1.7, vie: 0.22, al: 0.85 }); } else x.jet(ANNEAU[c.e], 1, X, y, Z, 0, k * 0.5);
};
const CROC: Record<number, Grain> = Object.fromEntries([[52, 0.24], [53, 0.2]].map(([c, v]) => [c, { ...G.cri, c, n: 1, a: M.blanc, b: M.osS, lum: 1.3, add: 0.35, vie: [v, v], s: [0.95, 1.05], f: 0.82, rot: 0.25, er: 0.7 } as Grain]));

// ───────────── Livre des recettes : déflagrations de zone et coups
const par = (e: School): Recette => (x, c) => defaut(x, { ...c, e, E: ECOLES[e] });
export const RECETTES: Record<string, Recette> = {
  // armes et techniques
  taille: taille(0.5), taille_large: taille(0.62, true), estoc, dague, fracas: (x, c, a) => aplomb(x, c, a), onde: onde2, tourbillon: (x, c, a) => (c.e === 'givre' ? geyser()(x, c, a) : tourbillon(x, c, a)), fissure: faille('pic', M.terre, 0, 0), cri, ruee: (x, c, a) => { estoc(x, c, a); onde2(x, { ...c, r: 2.2, s: { k: 'cercle', r: 2.2 } }, a); },
  vapeur(x, c) { const k = ech(c); onde(x, c.x, c.y, c.z, c.r, 'givre', 0.5); x.etale = 0.2; x.jet(ECOLES.givre.corps, 26, c.x, c.y + 0.4, c.z, c.r * 0.55, k * 1.5); x.etale = 0.35; x.jet(ECOLES.givre.brume, 16, c.x, c.y + 0.8, c.z, c.r * 0.6, k * 1.4, 0, 1, 0); x.jet(ECOLES.feu.eclat, 12, c.x, c.y + 0.5, c.z, 0.6, 0.9); tapis(x, c, S.gel, TONS.givre.c, TONS.givre.v, 1.8, { al: 0.7, add: 0.3, entree: 0.2, sortie: 0.9 }); x.jet(LUEUR.givre, 1, c.x, c.y + 1, c.z, 0, 3); },
  taille_temps(x, c, a) { const [s, roll] = GESTE[a.tag] ?? [1, 0.2], h = a.h * 0.58; croissant(x, c, { sens: s, roll: s * roll, h, ep: 0.5 }); for (const [r, al] of [[0.09, 0.55], [0.18, 0.3]]) croissant(x, c, { sens: s, roll: s * roll, h, ep: 0.36, retard: r, al, vie: 0.3, a: M.laitonC }); seme(x, c, ECOLES.temps.eclat, 8, 1.3, 1); seme(x, c, ECOLES.temps.motif, 2, 1.4, 1); },
  aiguille(x, c, a) {
    const l = c.r, h = a.h * 0.5, t = TONS.temps, ex = c.x + fx(c) * l, ez = c.z + fz(c) * l; const r = x.rubans.prend(R.rayon, 0.5, 0.05, t.c, t.v, 2.4, 0.9, 0.34); r.tend(c.x + fx(c) * 0.6, c.y + h, c.z + fz(c) * 0.6, ex, c.y + h, ez, 14); r.sortie = 0.26;
    const p = x.solides.prend('aiguille', c.x, c.y + h, c.z, 2.6, 0.34, 0xffffff, t.v, 0.8); p.reflet = 1; p.mode = 1; p.vx = fx(c) * l * 3; p.vz = fz(c) * l * 3; p.vy = 2.2; p.wx = p.wy = p.wz = 0; x.solides.oriente(p, fx(c), 0, fz(c)); sceau(x, c.x + fx(c) * 0.8, c.y, c.z + fz(c) * 0.8, 1.9, 'temps', 0.8, { spin: 5 });
    for (let i = 0; i < 4; i++) x.forme({ st: F.halo, x: c.x + fx(c) * l * (0.15 + i * 0.25), y: c.y + h, z: c.z + fz(c) * l * (0.15 + i * 0.25), yaw: c.yaw, pitch: Math.PI / 2, r0: 0.62 - i * 0.1, r1: 0.8 - i * 0.1, s0: 0.5, s1: 1.2, spin: 6, vie: 0.4, retard: i * 0.04, a: t.c, b: t.v, lum: 1.8, p: 12, sortie: 0.25 }); seme(x, c, ECOLES.temps.eclat, 14, 1.4, 1, 0.12); x.lumiere('temps', c.x + fx(c) * l * 0.5, c.y + 1.4, c.z + fz(c) * l * 0.5, 1, 9);
  },
  souffle, souffle_feu: souffle, souffle_givre: souffle, venin: souffle, ecume: souffle, silence(x, c) { const t = c.E.t; x.forme({ st: F.halo, x: c.x, y: c.y + 1.9, z: c.z, r0: 0.62, r1: 0.8, s0: 2.2, s1: 1, vie: 0.7, a: t.c, b: t.v, lum: 2.2, p: 8, spin: 2 }); sceau(x, c.x, c.y, c.z, 1.7, c.e, 1.1); x.jet(c.E.motif, 6, c.x, c.y + 1.2, c.z, 0.6, 1); eclat(x, c.x, c.y + 1.3, c.z, c.e, 1); },
  // sorts
  explosion: (x, c) => explosion(x, c), dynamite: (x, c) => explosion(x, c), impact_lave: chute('feu'), meteore: (x, c, a) => chute(c.e === 'feu' ? 'feu' : c.e === 'givre' ? 'givre' : 'astre')(x, c, a), comete: chute('feu'), etoile: chute('astre'), eclat_etoile: chute('astre'), soleil: chute('feu'), impact_soleil: chute('feu'), nova_obsidienne: (x, c, a) => { chute('feu')(x, { ...c, r: Math.min(c.r, 14), s: { k: 'cercle', r: Math.min(c.r, 14) } }, a); rideau(x, c, 4, 1.2); },
  rocher: chute('roche'), impact_roche: chute('roche'), caisse(x, c) { x.jet(G.copeau, 22, c.x, c.y + 0.5, c.z, 0.5, 1.2); x.jet(G.poussiere, 8, c.x, c.y + 0.3, c.z, 0.6, 1); onde(x, c.x, c.y, c.z, c.r, 'physique', 0.3, 0.7); }, dalle: chute('roche'), tombe_glace: par('givre'), impact_glace: chute('givre'), glace: chute('givre'), boule_neige: (x, c) => { x.jet(ECOLES.givre.corps, 14, c.x, c.y + 0.6, c.z, 0.8, 1.3); },
  enclume(x, c, a) { const p = x.solides.prend('enclume', c.x, c.y - 0.05, c.z, 1.5, 2.6, 0xffffff, TONS.feu.v, 0.3); p.sortie = 0.35; p.reflet = 1; p.q.setFromAxisAngle(Y, c.yaw + 0.6); chute('roche')(x, c, a); x.jet(ECOLES.physique.eclat, 26, c.x, c.y + 0.5, c.z, 0.4, 1.5); eclat(x, c.x, c.y + 0.6, c.z, 'feu', 1.5); sceau(x, c.x, c.y, c.z, c.r, 'physique', 1.2, { c: S.forge, a: M.laitonC, b: M.braise, lum: 1.8, add: 0.8 }); x.lumiere('feu', c.x, c.y + 1, c.z, 1, 9); },
  rune(x, c) { sceau(x, c.x, c.y, c.z, c.r, c.e, 0.9, { c: S.forge, entree: 0.05 }); explosion(x, c); colonne(x, c.x, c.y, c.z, c.r * 0.6, 4, c.e, 0.5); }, glyphe: (x, c) => { sceau(x, c.x, c.y, c.z, c.r, c.e, 1); defaut(x, c, 0.6); }, nova(x, c) { const r = c.r; defaut(x, c); if (c.e === 'givre') { herisse(x, c, 'cristal', borne(10, 24, r * 4), [0.6, 1.25], 1.1, TONS.givre.v, TONS.givre.v, 0.7, true); onde(x, c.x, c.y, c.z, r, 'givre', 0.4, 1.2); } else { onde(x, c.x, c.y, c.z, r, c.e, 0.42, 1.2); x.forme({ st: F.dome, x: c.x, y: c.y + 0.4, z: c.z, r0: r, r1: r * 0.7, s0: 0.2, s1: 1, vie: 0.38, a: c.E.t.c, b: c.E.t.v, lum: 1.6, al: c.E.add > 0.5 ? 0.9 : 0.55, add: Math.max(0.5, c.E.add) }); } },
  colonne(x, c) {
    const e = c.e, r = c.r; sceau(x, c.x, c.y, c.z, r, e, 1.3, { entree: 0.12 }); onde(x, c.x, c.y, c.z, r, e, 0.5); const q = Math.min(r * 0.55, 2.4); colonne(x, c.x, c.y, c.z, q, 9 + r, e, 0.85, { lum: 1.2, al: 0.7 }); colonne(x, c.x, c.y, c.z, q * 0.4, 11 + r, e, 0.7, { lum: 1.9 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4; colonne(x, c.x + Math.sin(a) * r * 0.8, c.y, c.z + Math.cos(a) * r * 0.8, 0.26, 4.4, e, 0.6, { retard: 0.06 + i * 0.03, al: 0.7 }); }
    x.jet(c.E.eclat, 24, c.x, c.y + 0.4, c.z, r * 0.6, 1.2); x.etale = 0.4; x.dh = 4; x.jet(c.E.motif, 14, c.x, c.y + 3, c.z, r * 0.6, 1.1); eclat(x, c.x, c.y + 0.8, c.z, e, borne(1.4, 3, r * 0.6)); x.lumiere(e, c.x, c.y + 2, c.z, 1.6, 8 + r * 1.4, 0.7);
  },
  portail(x, c) { sceau(x, c.x, c.y, c.z, c.r, 'ombre', 2.6, { entree: 0.35, spin: -0.8 }); x.sol({ c: S.nappe, x: c.x, y: c.y, z: c.z, r: c.r * 0.72, vie: 2.4, a: TONS.feu.v, b: TONS.ombre.n, lum: 1.5, add: 0.2, p: 1, entree: 0.4, sortie: 0.8 }); x.forme({ st: F.trombe, x: c.x, y: c.y - 0.3, z: c.z, r0: c.r * 0.7, r1: c.r * 0.45, h1: 4.4, s0: 0.5, s1: 1, spin: -3, vie: 1.6, a: TONS.ombre.v, b: TONS.ombre.n, lum: 1.1, add: 0.15, al: 0.9, sortie: 0.9 }); rideau(x, { ...c, r: c.r * 0.75, s: { k: 'cercle', r: c.r * 0.75 } }, 2, 1.5); for (let i = 0; i < 3; i++) { x.retard = i * 0.3; x.jet(ECOLES.ombre.corps, 12, c.x, c.y + 0.4, c.z, c.r * 0.6, 1.6); x.retard = i * 0.3; x.jet(ECOLES.ombre.motif, 3, c.x, c.y + 0.6, c.z, c.r * 0.5, 1.4); } x.jet(ECOLES.feu.eclat, 20, c.x, c.y + 0.4, c.z, c.r * 0.5, 1.3); onde(x, c.x, c.y, c.z, c.r * 1.2, 'ombre', 0.6); eclat(x, c.x, c.y + 1, c.z, 'ombre', 3); x.lumiere('feu', c.x, c.y + 1.5, c.z, 1.2, 12, 1.4); x.ctx.shake(0.4, 0.5); },
  siphon: () => {}, marque(x, c) { const e = c.e; sceau(x, c.x, c.y, c.z, 1.3, e, 1.2); x.jet(ECOLES[e].corps, 6, c.x, c.y + 0.8, c.z, 0.4, 0.8); x.jet({ ...G.cri, c: 47, a: ECOLES[e].t.c, b: ECOLES[e].t.v, vie: [0.8, 0.8], f: 1.15, rot: 0, er: 1 } as Grain, 1, c.x, c.y + 2.2, c.z, 0, 0.8); }, ame(x, c) { x.jet(c.E.motif, 5, c.x, c.y + 0.8, c.z, 0.6, 1.1); x.jet(c.E.corps, 9, c.x, c.y + 0.7, c.z, 0.6, 1); eclat(x, c.x, c.y + 1, c.z, c.e, 1); sceau(x, c.x, c.y, c.z, 1.4, c.e, 0.9); },
  sang(x, c) { par('sang')(x, c, null!); }, suie(x, c) { const k = ech(c); x.etale = 0.12; x.jet(G.suie, 26, c.x, c.y + 0.6, c.z, c.r * 0.55, k * 1.5); x.etale = 0.3; x.jet(ECOLES.ombre.brume, 9, c.x, c.y + 1, c.z, c.r * 0.5, k * 1.3); onde(x, c.x, c.y, c.z, c.r, 'ombre', 0.4, 0.6); }, stase(x, c) { const t = TONS.temps; sceau(x, c.x, c.y, c.z, 1.8, 'temps', 2.5, { spin: 1.2 }); x.jet(ANNEAU.temps, 1, c.x, c.y + 1, c.z, 0, 1.4); x.jet(ECOLES.temps.motif, 5, c.x, c.y + 1.2, c.z, 0.7, 1); x.forme({ st: F.halo, x: c.x, y: c.y + 1, z: c.z, r0: 1.05, r1: 1.2, s0: 1.8, s1: 1, vie: 0.6, spin: -3, a: t.c, b: t.v, lum: 2, p: 12 }); },
  stase_fin(x, c) { explosion(x, { ...c, r: 2.6, s: { k: 'cercle', r: 2.6 } }, 1); x.jet(G.verre, 16, c.x, c.y + 1.1, c.z, 0.5, 1); x.jet(G.engrenage, 6, c.x, c.y + 1, c.z, 0.4, 1); }, plaie(x, c) { const y = c.y + 1.1; for (const s of [1, -1]) croissant(x, { ...c, r: 1.3 }, { sens: s, roll: s * 0.8, arc: 2.4, ep: 0.3, h: 1.1, avance: -0.9, vie: 0.26, retard: s < 0 ? 0.04 : 0 }); x.jet(ECOLES.temps.eclat, 9, c.x, y, c.z, 0.2, 1); x.jet(ANNEAU.temps, 1, c.x, y, c.z, 0, 0.7); if (c.r > 1.5) onde(x, c.x, c.y, c.z, c.r, 'temps', 0.35); },
  minuit(x, c) {
    const t = TONS.temps, r = c.r; x.sol({ c: S.temps, x: c.x, y: c.y, z: c.z, r, vie: 3, a: t.c, b: M.laiton, lum: 2, add: 0.85, entree: 0.5, sortie: 0.6, spin: -0.5 }); x.sol({ c: S.voile, x: c.x, y: c.y, z: c.z, r: r * 1.05, vie: 2.8, a: t.s, b: t.n, lum: 0.7, al: 0.75, add: 0, entree: 0.4, sortie: 0.6 }); onde(x, c.x, c.y, c.z, r, 'temps', 0.7);
    // deux aiguilles géantes tournent et se rejoignent au dernier coup
    for (const [l, tour] of [[0.8, 5.2], [0.5, 1.4]]) { const p = x.solides.prend('aiguille', c.x, c.y + 0.35 + l * 0.25, c.z, r * l, 2.75, 0xffffff, t.v, 0.35); p.reflet = 1; p.wy = -tour / 2.4; p.q.setFromAxisAngle(Y, c.yaw + tour); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, X = c.x + Math.sin(a) * r * 0.86, Z = c.z + Math.cos(a) * r * 0.86; colonne(x, X, x.y(X, Z, c.y), Z, 0.22, 3.4, 'temps', 0.55, { retard: i * 0.19, lum: 2.4 }); x.retard = i * 0.19; x.jet(ECOLES.temps.motif, 2, X, c.y + 1, Z, 0.3, 1.2); }
    x.forme({ st: F.bouclier, x: c.x, y: c.y, z: c.z, r0: r, r1: r * 0.62, h0: 0, s0: 0.2, s1: 1, vie: 2.7, a: t.c, b: t.v, lum: 0.9, al: 0.5, sortie: 0.3 }); x.retard = 2.4; eclat(x, c.x, c.y + 1.2, c.z, 'temps', 4); x.retard = 2.4; x.jet(G.verre, 30, c.x, c.y + 1.4, c.z, r * 0.6, 1.3); x.retard = 2.4; x.jet(G.engrenage, 14, c.x, c.y + 0.6, c.z, r * 0.5, 1.6); x.lumiere('temps', c.x, c.y + 3, c.z, 1.6, 20, 2.8);
  },
  puits: (x, c) => { sceau(x, c.x, c.y, c.z, c.r, c.e, 1.1, { spin: 2.5 }); defaut(x, c, 0.5); }, puits_gravite: (x, c, a) => chute('astre')(x, c, a), arcane: par('arcane'), ombre: par('ombre'), foudre: (x, c) => { if (c.s.k === 'cercle') { foudre(x, c.x, c.y, c.z, 1.3); sceau(x, c.x, c.y, c.z, c.r, 'foudre', 0.7, { spin: 0, lum: 1.8, entree: 0.03 }); } defaut(x, { ...c, e: 'foudre', E: ECOLES.foudre }, 0.8); }, nuage: par('foudre'), nature: par('nature'), givre: par('givre'), feu: par('feu'),
  // terrain et monstres
  morsure: marque(52, 1, 1), croc: marque(52, 1, 0.8), crocs: (x, c) => { sceau(x, c.x, c.y, c.z, 1.8, 'nature', 0.9); herisse(x, { ...c, r: 1, s: { k: 'cercle', r: 1 } }, 'ronce', 6, [0.7, 1.1], 0.9, M.os, 0, 0, true); x.jet({ ...CROC[52], a: TONS.nature.c, b: TONS.nature.v } as Grain, 1, c.x, c.y + 1.1, c.z, 0, 1.7); x.jet(ECOLES.nature.corps, 9, c.x, c.y + 0.4, c.z, 0.6, 1); }, griffe: marque(53, 1, 1), griffes_sol: (x, c, a) => { x.sol({ c: S.griffes, x: c.x, y: c.y, z: c.z, r: c.r, vie: 3, a: M.terreS, b: M.encre, lum: 0.9, add: 0, entree: 0.05, sortie: 1.5, yaw: hasard(0, TAU) }); chute('roche')(x, { ...c, r: c.r * 0.8 }, a); }, trace_griffes(x, c, a) { faille('pic', M.pierre, 0, 0)(x, c, a); for (let i = 0; i < 3; i++) { const d = c.r * (0.2 + i * 0.3); x.sol({ c: S.griffes, x: c.x + fx(c) * d, y: c.y, z: c.z + fz(c) * d, r: 2.4, yaw: c.yaw, vie: 3, a: M.terreS, b: M.encre, lum: 0.9, add: 0, retard: i * 0.12, entree: 0.05, sortie: 1.5 }); } },
  epines: par('nature'), ronces: (x, c) => { herisse(x, c, 'ronce', borne(5, 14, c.r * 3), [0.8, 1.5], 1.1, TONS.nature.s); seme(x, c, ECOLES.nature.corps, 12, 0.5, 1); onde(x, c.x, c.y, c.z, c.r, 'nature', 0.4, 0.7); x.jet(G.poussiere, 6, c.x, c.y + 0.1, c.z, c.r * 0.5, 0.9); }, racines: (x, c) => { herisse(x, c, 'ronce', borne(5, 12, c.r * 3.4), [1.1, 1.9], 1.5, nuance(M.cuir, -0.15)); x.jet(G.poussiere, 10, c.x, c.y + 0.1, c.z, c.r * 0.6, 1.1); seme(x, c, ECOLES.nature.corps, 9, 0.6, 1); x.jet(G.copeau, 10, c.x, c.y + 0.2, c.z, c.r * 0.4, 1); x.sol({ c: S.fissure, x: c.x, y: c.y, z: c.z, r: c.r, vie: 2.4, a: M.terreS, b: M.encre, lum: 0.9, add: 0, entree: 0.05, sortie: 1.2, yaw: hasard(0, TAU) }); },
  spores: (x, c) => { x.etale = 0.2; x.jet(ECOLES.nature.brume, 24, c.x, c.y + 0.6, c.z, c.r * 0.6, 1.5); x.etale = 0.3; x.jet(ECOLES.nature.motif, 26, c.x, c.y + 0.8, c.z, c.r * 0.7, 1.4); eclat(x, c.x, c.y + 0.7, c.z, 'nature', 1.5); }, feuilles: (x, c) => { x.etale = 0.25; x.jet(ECOLES.nature.corps, 40, c.x, c.y + 0.6, c.z, c.r * 0.6, 1.4); tourbillon(x, c, { h: 2.4 } as Auteur); },
  gelee: (x, c) => { const t = TONS.nature; x.sol({ c: S.tache, x: c.x, y: c.y, z: c.z, r: c.r, vie: 2.4, a: t.c, b: t.s, lum: 1, add: 0.15, entree: 0.08, sortie: 1.2, yaw: hasard(0, TAU) }); x.jet(G.bulle, 14, c.x, c.y + 0.3, c.z, c.r * 0.6, 1.4); seme(x, c, { ...ECOLES.sang.eclat, a: t.c, b: t.s } as Grain, 22, 0.5, 1.6); onde(x, c.x, c.y, c.z, c.r, 'nature', 0.35, 0.7); }, acide: (x, c, a) => RECETTES.gelee(x, c, a), poison: (x, c, a) => { RECETTES.gelee(x, c, a); x.jet(ECOLES.nature.brume, 10, c.x, c.y + 0.6, c.z, c.r * 0.5, 1.2); }, fiole: (x, c, a) => RECETTES.poison(x, c, a), resine: (x, c, a) => RECETTES.gelee(x, c, a),
  toile: (x, c) => { x.sol({ c: S.toile, x: c.x, y: c.y, z: c.z, r: c.r, vie: 1.4, a: M.blanc, b: M.os, lum: 1.1, add: 0.15, entree: 0.12, sortie: 0.6, yaw: hasard(0, TAU) }); x.jet(G.toile, 2, c.x, c.y + 0.8, c.z, 0.3, 1.4); }, toile_vibre: (x, c) => { tapis(x, c, S.voile, M.blanc, M.os, 0.5, { al: 0.5, lum: 1, add: 0.4 }); for (const r of c.s.k === 'anneau' ? [c.s.r, c.s.r2] : [c.r * 0.5, c.r]) x.sol({ c: S.toile, x: c.x, y: c.y, z: c.z, r, vie: 0.7, a: M.blanc, b: M.os, lum: 1.6, add: 0.6, entree: 0.05, sortie: 0.5 }); defaut(x, c, 0.4); },
  geyser: (x, c, a) => geyser(c.e === 'nature')(x, c, a), eclaboussure: geyser(true), vague: (x, c, a) => { geyser(true)(x, c, a); vagueDe(x, c, M.terre, M.terreS); }, maree: (x, c, a) => { geyser()(x, c, a); for (const r of c.s.k === 'anneau' ? [c.s.r2] : [c.r]) x.forme({ st: F.onde, x: c.x, y: c.y, z: c.z, r0: r * 0.92, r1: r * 1.05, h1: 2.4, s0: c.s.k === 'anneau' ? 0.5 : 0.15, s1: 1, vie: 0.8, a: TONS.givre.c, b: nuance(TONS.givre.v, -0.35), lum: 1.1, add: 0.12, sortie: 0.4 }); }, grande_maree: (x, c, a) => RECETTES.maree(x, c, a), eau: (x, c, a) => geyser()(x, c, a), bulle: (x, c, a) => { geyser()(x, c, a); x.jet(G.bulleEau, 20, c.x, c.y + 0.6, c.z, c.r * 0.6, 1.5); }, remous: (x, c, a) => geyser()(x, c, a), vanne: () => {}, gueule: (x, c, a) => { geyser(true)(x, c, a); x.jet({ ...CROC[52], a: M.blanc, b: M.osS } as Grain, 1, c.x, c.y + 2, c.z, 0, c.r * 0.9); }, vase: geyser(true),
  onde_feu: (x, c) => { defaut(x, c); rideau(x, c, 2.4); }, onde_soleil: (x, c) => { defaut(x, c); rideau(x, c, 2); }, jugement_soleil: (x, c) => { defaut(x, c); rideau(x, c, 5, 1.2); }, passage_feu: (x, c) => { defaut(x, c); rideau(x, c, 2.4); x.jet(G.braises, 30, c.x + fx(c) * c.r * 0.5, c.y + 1, c.z + fz(c) * c.r * 0.5, 6, 1.4); }, embrasement: (x, c) => { defaut(x, c); rideau(x, c, 6, 1.4); }, flamme_noire: (x, c) => { par('ombre')(x, c, null!); rideau(x, c); seme(x, c, ECOLES.ombre.corps, 18, 1.2, 1.5); }, fissure_lave: faille('pic', M.suie, TONS.feu.v, 1.1), chaine: (x, c, a) => faille('pic', M.suie, TONS.feu.v, 0.5)(x, c, a), marteau_vol: (x, c) => { marteau(x, c, 1); }, marteau_retour: (x, c) => { marteau(x, c, 1); defaut(x, c, 0.5); }, etincelles: (x, c) => { x.jet(ECOLES.physique.eclat, 26, c.x, c.y + 0.4, c.z, c.r * 0.4, 1.5); defaut(x, c, 0.5); }, obsidienne: (x, c, a) => { chute('roche')(x, c, a); },
  onde_glace: (x, c, a) => RECETTES.nova(x, c, a), fissure_glace: faille('cristal', TONS.givre.v, TONS.givre.v, 0.6), loup_spectral: (x, c, a) => { faille('cristal', TONS.givre.v, TONS.givre.v, 0.8)(x, c, a); }, blizzard: (x, c, a) => { RECETTES.nova(x, { ...c, r: Math.min(c.r, 16), s: { k: 'cercle', r: Math.min(c.r, 16) } }, a); x.etale = 0.6; x.dh = 5; x.jet(ECOLES.givre.motif, 90, c.x, c.y + 2.5, c.z, c.r * 0.8, 1.6); x.etale = 0.6; x.jet(ECOLES.givre.corps, 30, c.x, c.y + 1, c.z, c.r * 0.7, 2.4); },
  onde_terre: (x, c, a) => { defaut(x, c); if (c.s.k === 'cercle') onde2(x, c, { ...a, boss: true }); else herisse(x, c, 'pic', 22, [0.5, 1.1], 1, M.pierre); }, tremblement: (x, c, a) => onde2(x, c, a), sable: (x, c) => { x.etale = 0.2; x.jet(G.sable, 24, c.x, c.y + 0.5, c.z, c.r * 0.5, 1.6); onde(x, c.x, c.y, c.z, c.r, 'physique', 0.4, 0.7); }, bandelette: (x, c, a) => { faille('ronce', M.os, TONS.ombre.v, 0.3)(x, c, a); }, rayon_dore: (x, c) => { rayon(x, c, TONS.sacre.c, TONS.sacre.v); defaut(x, c, 0.7); }, rayon: (x, c) => { rayon(x, c, c.E.t.c, c.E.t.v); }, lame_forge: (x, c) => rayon(x, c, TONS.feu.c, TONS.feu.v), jugement: (x, c, a) => { taille(0.7, true)(x, c, { ...a, tag: 'lourde' }); aplomb(x, { ...c, e: 'ombre', E: ECOLES.ombre }, a); }, eclipse: (x, c) => { par('ombre')(x, c, null!); x.sol({ c: S.voile, x: c.x, y: c.y, z: c.z, r: c.r, vie: 1.2, a: TONS.ombre.n, b: M.encre, lum: 0.4, al: 0.9, add: 0, entree: 0.05, sortie: 0.8 }); colonne(x, c.x, c.y, c.z, c.r * 0.4, 12, 'ombre', 0.8); }, glas: (x, c) => { par('ombre')(x, { ...c, r: Math.min(c.r, 16), s: { k: 'cercle', r: Math.min(c.r, 16) } }, null!); for (let i = 0; i < 3; i++) x.forme({ st: F.onde, x: c.x, y: c.y, z: c.z, r0: c.r, r1: c.r * 1.03, h1: 3, s0: 0.05, s1: 1, vie: 0.9, retard: i * 0.18, a: TONS.ombre.c, b: TONS.ombre.n, lum: 1, add: 0.15, al: 0.9 }); },
  epee_spectrale: (x, c) => { const l = c.r; croissant(x, c, { roll: Math.PI / 2, sens: -1, arc: 2.4, r: l * 0.72, h: 1, ep: 0.35, vie: 0.4 }); defaut(x, c, 0.8); }, loup_ombre: (x, c) => { par('ombre')(x, c, null!); x.jet({ ...CROC[52], a: TONS.ombre.c, b: TONS.ombre.v } as Grain, 1, c.x, c.y + 1.3, c.z, 0, 2.6); }, ombre_au_sol: () => {}, onde_lune: (x, c) => { defaut(x, { ...c, e: 'arcane', E: ECOLES.arcane }); x.jet({ ...G.cri, c: 45, a: M.blanc, b: TONS.givre.v, vie: [0.7, 0.7], f: 1.3, rot: 0.3 } as Grain, 1, c.x, c.y + 3, c.z, 0, 2.4); }, vortex: (x, c) => { par('ombre')(x, { ...c, r: Math.min(c.r, 5), s: { k: 'cercle', r: Math.min(c.r, 5) } }, null!); x.sol({ c: S.onde, x: c.x, y: c.y, z: c.z, r: c.r, vie: 0.6, a: TONS.ombre.c, b: TONS.ombre.v, lum: 1.4, add: 0.4 }); }, echo_astral: par('arcane'),
  invocation(x, c) { sceau(x, c.x, c.y, c.z, 2, c.e, 1.2); colonne(x, c.x, c.y, c.z, 0.9, 4, c.e, 0.7); x.jet(c.E.corps, 12, c.x, c.y + 0.4, c.z, 0.8, 1); x.jet(c.E.motif, 8, c.x, c.y + 0.8, c.z, 0.6, 1); eclat(x, c.x, c.y + 0.9, c.z, c.e, 1.6); x.lumiere(c.e, c.x, c.y + 1.2, c.z, 1, 8, 0.6); },
};
function rayon(x: Effets, c: Cadre, a: number, b: number) { const h = 1.2, l = c.r, r = x.rubans.prend(R.rayon, 0.5, 0.6, a, b, 2.6, 0.95, 0.4); r.tend(c.x + fx(c) * 0.6, c.y + h, c.z + fz(c) * 0.6, c.x + fx(c) * l, c.y + h, c.z + fz(c) * l, 16); r.sortie = 0.3; seme(x, c, c.E.eclat, 16, 1.3, 1, 0.1); tapis(x, { ...c, s: { k: 'ligne', len: l, w: 1.4 } }, S.voile, a, b, 0.6, { lum: 1.4, al: 0.7, entree: 0.04, sortie: 0.4 }); x.lumiere(c.e, c.x + fx(c) * l * 0.5, c.y + 1.4, c.z + fz(c) * l * 0.5, 1, 5 + l * 0.6); }
function marteau(x: Effets, c: Cadre, d: number) { const l = c.r, v = l / d / 0.6, p = x.solides.prend('marteau', c.x, c.y + 1.3, c.z, 1.7, 0.6, 0xffffff, TONS.feu.v, 0.35); p.mode = 3; p.vx = fx(c) * v; p.vz = fz(c) * v; p.vy = 0; p.wx = 18; for (let i = 0; i < 10; i++) { const k = i / 10; x.retard = k * 0.6; x.jet(ECOLES.feu.trace, 4, c.x + fx(c) * l * k, c.y + 1.2, c.z + fz(c) * l * k, 0.5, 1.4); } }
function vagueDe(x: Effets, c: Cadre, a: number, b: number) { const n = 8, l = c.s.k === 'ligne' ? c.s : { len: c.r, w: 3 }; for (let i = 0; i < n; i++) { const d = (i / n) * l.len; x.forme({ st: F.onde, x: c.x + fx(c) * d, y: c.y - 0.3, z: c.z + fz(c) * d, yaw: c.yaw, r0: l.w * 0.5, r1: l.w * 0.62, h1: 2.2, a0: -1.4, arc: 2.8, s0: 0.7, s1: 1, vie: 0.5, retard: i * 0.07, a, b, lum: 1.1, add: 0.05, al: 0.9 }); } }

/** déflagration d'une zone, ou coup : la recette de la clé, sinon celle de l'école */
export function joue(x: Effets, vfx: string | undefined, c: Cadre, a: Auteur, arme: boolean) {
  const r = vfx ? RECETTES[vfx] : undefined; if (r) return r(x, c, a);
  if (arme && c.s.k === 'cone' && c.r < 5) return taille(0.5)(x, c, a); if (arme && c.s.k === 'ligne' && c.s.w < 2.2) return estoc(x, c, a); defaut(x, c);
}
