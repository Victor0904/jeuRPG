// L'identité de chaque école : ses couleurs (toutes tirées de palette.ts) et ses particules. Règle de lecture, dans le noir comme en plein soleil :
//   feu     langues qui montent, braises, fumée noire        givre   arêtes droites, cristaux, brume qui coule au sol
//   arcane  runes et cercles gravés, tout converge            ombre   encre opaque qui boit la lumière, visages, spirales
//   sacré   rais verticaux, plumes, halos fins                nature  feuilles, épines, spores
//   sang    gouttes lourdes, filets                           foudre  lignes brisées, étincelles, brûlures
//   temps   cadrans, aiguilles, sable de laiton               physique étincelles, poussière, éclats de matière
import * as THREE from 'three';
import type { School } from '../../sim/types';
import { ECOLE, FEU, MATIERE } from '../palette';
import { grain, S, type Fiche, type Grain } from './moteur';

const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
/** nuance d'une couleur de la palette : dl éclaircit (> 0) ou assombrit (< 0), en part de ce qui reste ; dh décale la teinte */
export const nuance = (hex: string | number, dl: number, dh = 0, ds = 0): number => { c.set(hex).getHSL(hsl, THREE.SRGBColorSpace); return c.setHSL((hsl.h + dh + 1) % 1, Math.min(1, Math.max(0, hsl.s + ds)), dl > 0 ? hsl.l + (1 - hsl.l) * dl : hsl.l * (1 + dl), THREE.SRGBColorSpace).getHex(THREE.SRGBColorSpace); };
export interface Tons { c: number; v: number; s: number; n: number }   // clair, vif, sombre, presque noir
const tons = (hex: string, dc = 0, ds = 0): Tons => ({ c: nuance(hex, 0.36, dc, 0.04), v: nuance(hex, -0.12, 0, 0.05), s: nuance(hex, -0.5, ds, 0.08), n: nuance(hex, -0.84, ds) });
export const TONS: Record<School, Tons> = {
  physique: tons(ECOLE.physique), feu: { ...tons(ECOLE.feu, 0.06, -0.035), c: nuance(ECOLE.feu, 0.34, 0.05) }, givre: { ...tons(ECOLE.givre, 0, 0.03), c: nuance(ECOLE.givre, 0.5, 0.01, -0.1), v: nuance(ECOLE.givre, -0.06, 0.015, -0.14) }, arcane: tons(ECOLE.arcane, 0.02, -0.02), ombre: { ...tons(ECOLE.ombre, 0.02, -0.03), c: nuance(ECOLE.ombre, 0, 0.005, 0.04), v: nuance(ECOLE.ombre, -0.38, -0.01, 0.04) },
  sacre: tons(ECOLE.sacre, -0.018, -0.035), nature: tons(ECOLE.nature, -0.025, 0.05), sang: { ...tons(ECOLE.sang, 0.01, -0.01), c: nuance(ECOLE.sang, 0.04, 0) }, foudre: tons(ECOLE.foudre, 0, 0.02), temps: tons(ECOLE.temps, -0.02, 0.02),
};
export const M = {
  terre: nuance(MATIERE.terre, 0.42), terreS: nuance(MATIERE.terre, 0.08), pierre: nuance(MATIERE.pierre, 0.15), pierreS: nuance(MATIERE.pierre, -0.45), cuir: nuance(MATIERE.cuir, 0.12), os: nuance(MATIERE.os, 0), osS: nuance(MATIERE.os, -0.4),
  acier: nuance(MATIERE.pierre, 0.5), laiton: nuance(MATIERE.laiton, 0), laitonC: nuance(MATIERE.laiton, 0.55), laitonS: nuance(MATIERE.laiton, -0.5), encre: nuance(MATIERE.encre, 0), suie: nuance(MATIERE.ardoise, -0.1), braise: nuance(FEU.lave, 0.1), torche: nuance(FEU.torche, 0), blanc: nuance(MATIERE.os, 0.7),
};
/** cadre commun d'une école : ce que les recettes par défaut combinent */
export interface Ecole {
  t: Tons; add: number; sceau: number; nappe: number;
  eclat: Grain; corps: Grain; motif: Grain; brume: Grain; trace: Grain;     // gerbe d'impact, volume, signe distinctif, fumée, sillage
  lum: number; lumiere: string;
}
const g = (t: Tons, f: Omit<Fiche, 'a' | 'b'> & { a?: number; b?: number }) => grain({ a: t.c, b: t.v, ...f });

const fumee = (a: number, b: number, o: Partial<Fiche> = {}) => grain({ c: 4, n: 4, a, b, add: 0, lit: 0.85, al: 0.6, vie: [0.6, 1.2], s: [0.5, 0.9], f: 2.1, v: [0.4, 1.4], plat: 0.4, h: [0.3, 0.9], tr: 2.4, rot: 6.28, spin: 0.5, fi: 0.1, er: 0.9, ...o });
const etinc = (t: Tons, o: Partial<Fiche> = {}) => g(t, { c: 1, lum: 3.4, vie: [0.22, 0.5], s: [0.1, 0.2], f: 0.35, v: [4, 11], tr: 3.6, g: -11, et: 0.22, er: 0, ...o });
const T = TONS;
export const ECOLES: Record<School, Ecole> = {
  physique: {
    t: T.physique, add: 0.75, sceau: S.fissure, nappe: S.voile, lum: 4, lumiere: FEU.torche,
    eclat: etinc({ ...T.physique, c: M.laitonC, v: M.braise }), corps: fumee(M.terre, M.terreS, { al: 0.55 }), motif: g(T.physique, { c: 12, n: 2, a: M.pierre, b: M.pierreS, add: 0, lit: 1, vie: [0.4, 0.8], s: [0.05, 0.13], f: 0.7, v: [2, 6], h: [1, 4], g: -14, or: 2, spin: 9, er: 0 }),
    brume: fumee(M.terre, M.terreS, { al: 0.4, vie: [0.7, 1.4] }), trace: fumee(M.terre, M.terreS, { al: 0.28, s: [0.2, 0.4], vie: [0.4, 0.8] }),
  },
  feu: {
    t: T.feu, add: 0.55, sceau: S.feu, nappe: S.nappe, lum: 8, lumiere: ECOLE.feu,
    eclat: g(T.feu, { c: 12, n: 2, b: T.feu.v, lum: 4.5, vie: [0.4, 1], s: [0.05, 0.13], f: 0.3, v: [2.5, 8], h: [1, 4], tr: 2.2, g: -3, tu: 0.35, er: 0 }),
    corps: g(T.feu, { c: 8, n: 4, b: T.feu.v, lum: 1.9, add: 0.42, al: 0.95, vie: [0.3, 0.62], s: [0.6, 1.15], f: 1.25, v: [0.4, 1.8], plat: 0.3, h: [1, 2.6], tr: 1.8, rot: 0.6, di: 0.22, fi: 0.08, er: 1 }),
    motif: g(T.feu, { c: 12, n: 2, b: T.feu.v, lum: 5, vie: [0.8, 1.9], s: [0.03, 0.08], f: 0.3, v: [0.3, 1.4], h: [1.2, 3.4], tr: 0.9, tu: 0.7, er: 0 }),
    brume: fumee(M.suie, T.feu.n, { al: 0.55, lit: 0.6, vie: [0.8, 1.6], h: [1.1, 2.2], f: 2.4 }), trace: g(T.feu, { c: 8, n: 4, b: T.feu.v, lum: 1.8, add: 0.5, vie: [0.18, 0.36], s: [0.35, 0.6], f: 0.6, v: [0.1, 0.6], h: [0.4, 1.4], di: 0.2, rot: 0.8, er: 1 }),
  },
  givre: {
    t: T.givre, add: 0.6, sceau: S.givre, nappe: S.gel, lum: 4.5, lumiere: ECOLE.givre,
    eclat: g(T.givre, { c: 24, n: 4, b: T.givre.s, lum: 1.7, add: 0.35, vie: [0.35, 0.8], s: [0.1, 0.28], f: 0.6, v: [3, 9], h: [0.5, 3], tr: 2, g: -11, or: 2, spin: 8, er: 0 }),
    corps: fumee(T.givre.c, T.givre.v, { al: 0.42, lit: 0.7, lum: 1.15, vie: [0.6, 1.3], h: [-0.4, 0.4], g: -0.8, v: [0.8, 2.6], plat: 0.15, f: 2.3 }),
    motif: g(T.givre, { c: 28, n: 2, b: T.givre.v, lum: 2.2, add: 0.8, vie: [0.7, 1.5], s: [0.08, 0.22], f: 0.8, v: [0.6, 2], h: [0.2, 1.2], tr: 1.6, g: -0.9, tu: 0.4, spin: 2, er: 0.2 }),
    brume: fumee(T.givre.c, T.givre.v, { al: 0.3, lit: 0.7, lum: 1.1, vie: [1, 2], h: [-0.3, 0.2], v: [0.4, 1.4], plat: 0.1, f: 2.4 }), trace: g(T.givre, { c: 28, n: 2, b: T.givre.v, lum: 2, add: 0.8, vie: [0.25, 0.6], s: [0.06, 0.14], f: 0.5, v: [0.2, 0.9], g: -1.5, er: 0 }),
  },
  arcane: {
    t: T.arcane, add: 0.9, sceau: S.arcane, nappe: S.voile, lum: 5.5, lumiere: ECOLE.arcane,
    eclat: g(T.arcane, { c: 2, lum: 3, vie: [0.25, 0.6], s: [0.16, 0.4], f: 0.3, v: [2, 7], tr: 3, spin: 4, er: 0 }), corps: g(T.arcane, { c: 0, b: T.arcane.v, lum: 1.1, vie: [0.25, 0.5], s: [0.6, 1.1], f: 1.3, v: [0.2, 1.4], tr: 2, er: 0.3, al: 0.6 }),
    motif: g(T.arcane, { c: 32, n: 8, b: T.arcane.v, lum: 2.4, vie: [0.6, 1.2], s: [0.16, 0.3], f: 0.9, v: [0.6, 2.4], h: [0.3, 1.4], tr: 2.2, rot: 0.3, er: 1 }),
    brume: g(T.arcane, { c: 62, b: T.arcane.s, lum: 0.9, add: 0.55, al: 0.5, vie: [0.6, 1.1], s: [0.7, 1.2], f: 1.8, v: [0.3, 1], tr: 2, spin: 0.8 }), trace: g(T.arcane, { c: 32, n: 8, lum: 2.4, vie: [0.25, 0.5], s: [0.08, 0.16], f: 0.6, v: [0.1, 0.6], rot: 0.4, er: 1 }),
  },
  ombre: {
    t: T.ombre, add: 0.25, sceau: S.ombre, nappe: S.nappe, lum: 4, lumiere: ECOLE.ombre,
    eclat: g(T.ombre, { c: 54, a: T.ombre.v, b: T.ombre.n, lum: 1.6, add: 0.2, vie: [0.3, 0.6], s: [0.16, 0.3], f: 0.3, v: [3, 8], tr: 3, et: 0.18, er: 0.3 }),
    corps: grain({ c: 4, n: 4, a: T.ombre.v, b: T.ombre.n, lum: 0.8, add: 0, al: 0.78, vie: [0.4, 0.95], s: [0.5, 0.95], f: 1.7, v: [0.4, 1.8], plat: 0.5, h: [0.2, 1.2], tr: 2.2, spin: 1.4, tu: 0.3, er: 1 }),
    motif: g(T.ombre, { c: 46, a: T.ombre.c, b: T.ombre.v, lum: 1.7, add: 0.6, al: 0.8, vie: [0.7, 1.3], s: [0.3, 0.55], f: 1.25, v: [0.3, 1], h: [0.7, 1.7], tr: 1, tu: 0.3, rot: 0.5, er: 1 }),
    brume: grain({ c: 23, a: T.ombre.v, b: T.ombre.n, lum: 0.75, add: 0, al: 0.7, vie: [0.6, 1.3], s: [0.7, 1.3], f: 1.5, v: [0.3, 1.1], h: [0.2, 1], tr: 1.4, spin: 1.2, tu: 0.4, er: 1 }),
    trace: grain({ c: 4, n: 4, a: T.ombre.v, b: T.ombre.n, lum: 0.8, add: 0, al: 0.7, vie: [0.25, 0.55], s: [0.25, 0.45], f: 1.3, v: [0.1, 0.5], h: [0, 0.5], spin: 1, er: 1 }),
  },
  sacre: {
    t: T.sacre, add: 0.95, sceau: S.sacre, nappe: S.voile, lum: 7, lumiere: ECOLE.sacre,
    eclat: g(T.sacre, { c: 2, lum: 3.4, vie: [0.3, 0.7], s: [0.2, 0.5], f: 0.3, v: [1.5, 5], h: [0.5, 2.5], tr: 2.6, rot: 0, er: 0 }), corps: g(T.sacre, { c: 54, b: T.sacre.v, lum: 1.5, al: 0.5, vie: [0.45, 0.9], s: [0.7, 1.5], f: 1.4, h: [0.6, 1.8], v: [0.1, 0.5], rot: 0, or: 3, er: 0.2 }),
    motif: g(T.sacre, { c: 22, a: M.blanc, b: T.sacre.v, lum: 1.5, add: 0.3, lit: 0.3, vie: [1.2, 2.2], s: [0.16, 0.3], f: 1, v: [0.8, 2.2], h: [1, 2.6], tr: 1.8, g: -1.3, tu: 0.5, or: 2, spin: 2.4, er: 0.3 }),
    brume: g(T.sacre, { c: 0, b: T.sacre.v, lum: 0.7, al: 0.4, vie: [0.6, 1.2], s: [1, 1.8], f: 1.3, v: [0.1, 0.5], er: 0 }), trace: g(T.sacre, { c: 2, lum: 2.8, vie: [0.25, 0.6], s: [0.1, 0.24], f: 0.3, v: [0.1, 0.6], rot: 0, er: 0 }),
  },
  nature: {
    t: T.nature, add: 0.4, sceau: S.nature, nappe: S.ronces, lum: 3.5, lumiere: ECOLE.nature,
    eclat: g(T.nature, { c: 60, a: T.nature.c, b: T.nature.s, lum: 1.4, add: 0.1, lit: 0.6, vie: [0.35, 0.7], s: [0.14, 0.3], f: 0.7, v: [3, 8], h: [0.5, 3], tr: 2.4, g: -9, et: 0.1, er: 0 }),
    corps: g(T.nature, { c: 18, n: 4, a: T.nature.c, b: T.nature.s, lum: 1.25, add: 0, lit: 0.8, vie: [0.7, 1.5], s: [0.13, 0.28], f: 0.85, v: [1.2, 4], h: [0.6, 2.6], tr: 2, g: -1.6, tu: 0.7, or: 2, spin: 5, er: 0.2 }),
    motif: g(T.nature, { c: 0, a: T.nature.c, b: T.nature.v, lum: 2.6, vie: [0.8, 1.7], s: [0.07, 0.15], f: 0.5, v: [0.3, 1.3], h: [0.3, 1.2], tr: 1, tu: 0.8, er: 0 }),
    brume: fumee(T.nature.v, T.nature.s, { al: 0.36, lum: 1.05, vie: [0.8, 1.6], f: 2 }), trace: g(T.nature, { c: 18, n: 4, b: T.nature.s, lum: 1.2, add: 0, lit: 0.8, vie: [0.35, 0.7], s: [0.09, 0.17], v: [0.3, 1], g: -1.5, or: 2, spin: 6, tu: 0.3, er: 0 }),
  },
  sang: {
    t: T.sang, add: 0.12, sceau: S.tache, nappe: S.nappe, lum: 3, lumiere: ECOLE.sang,
    eclat: g(T.sang, { c: 16, a: T.sang.c, b: T.sang.s, lum: 1.15, add: 0, lit: 0.5, vie: [0.35, 0.7], s: [0.07, 0.17], f: 0.7, v: [2, 6], h: [0.8, 3.4], g: -13, et: 0.12, er: 0 }), corps: g(T.sang, { c: 14, n: 2, a: T.sang.c, b: T.sang.s, lum: 1.05, add: 0, lit: 0.5, al: 0.9, vie: [0.2, 0.38], s: [0.5, 0.9], f: 1.4, er: 1 }),
    motif: g(T.sang, { c: 16, a: T.sang.c, b: T.sang.v, lum: 1.5, add: 0.3, vie: [0.5, 1], s: [0.06, 0.12], f: 0.6, v: [0.2, 1], h: [0.5, 1.5], tu: 0.4, er: 0 }),
    brume: fumee(T.sang.v, T.sang.n, { al: 0.42, lit: 0.6, vie: [0.4, 0.9] }), trace: g(T.sang, { c: 16, a: T.sang.c, b: T.sang.s, lum: 1.2, add: 0, lit: 0.4, vie: [0.25, 0.5], s: [0.05, 0.11], g: -7, v: [0.1, 0.6], et: 0.1, er: 0 }),
  },
  foudre: {
    t: T.foudre, add: 1, sceau: S.foudre, nappe: S.voile, lum: 7, lumiere: ECOLE.foudre,
    eclat: etinc(T.foudre, { lum: 5, vie: [0.15, 0.4], v: [5, 15], g: -8 }), corps: g(T.foudre, { c: 50, n: 2, b: T.foudre.v, lum: 3.6, vie: [0.06, 0.15], s: [0.7, 1.5], f: 1.1, fi: 0, er: 0.4 }),
    motif: g(T.foudre, { c: 2, lum: 4, vie: [0.08, 0.2], s: [0.3, 0.8], f: 0.3, v: [0.5, 2], er: 0 }), brume: fumee(T.foudre.v, M.suie, { al: 0.25, vie: [0.4, 0.8] }), trace: g(T.foudre, { c: 50, n: 2, b: T.foudre.v, lum: 3.4, vie: [0.05, 0.12], s: [0.35, 0.7], er: 0.3 }),
  },
  temps: {
    t: T.temps, add: 0.85, sceau: S.temps, nappe: S.voile, lum: 4.5, lumiere: ECOLE.temps,
    eclat: g(T.temps, { c: 1, a: M.laitonC, b: T.temps.v, lum: 3, vie: [0.3, 0.7], s: [0.07, 0.15], f: 0.4, v: [2.5, 7], tr: 4.5, et: 0.16, er: 0 }), corps: g(T.temps, { c: 3, lum: 1.9, vie: [0.3, 0.55], s: [0.4, 0.8], f: 1.9, er: 0.9 }),
    motif: g(T.temps, { c: 42, n: 2, a: T.temps.c, b: M.laiton, lum: 1.9, add: 0.65, vie: [0.6, 1.1], s: [0.18, 0.36], f: 0.8, v: [0.5, 1.8], h: [0.2, 1], tr: 2.4, spin: 4, er: 1 }),
    brume: g(T.temps, { c: 0, b: T.temps.v, lum: 0.7, al: 0.45, vie: [0.5, 0.9], s: [0.8, 1.4], f: 1.2, er: 0 }), trace: g(T.temps, { c: 0, a: M.laitonC, b: T.temps.v, lum: 2.4, vie: [0.35, 0.8], s: [0.04, 0.08], f: 0.6, v: [0.1, 0.5], g: -1, er: 0 }),
  },
};

// ───────────── Grains communs
export const FLASH = Object.fromEntries((Object.keys(TONS) as School[]).map((e) => { const o = e === 'ombre' ? { add: 0.7, lum: 1.5 } : e === 'sang' ? { add: 0.5, lum: 1.4 } : { add: 1, lum: 2.3 }; return [e, grain({ c: 48, a: TONS[e].c, b: TONS[e].v, vie: [0.1, 0.15], s: [1, 1.3], f: 1.5, fi: 0, er: 0.7, ...o })]; })) as Record<School, Grain>;
export const LUEUR = Object.fromEntries((Object.keys(TONS) as School[]).map((e) => [e, grain({ c: 0, a: TONS[e].v, b: TONS[e].v, lum: e === 'ombre' || e === 'sang' ? 0.8 : 1.1, al: 0.75, vie: [0.18, 0.28], s: [1, 1.2], f: 1.2, fi: 0, er: 0 })])) as Record<School, Grain>;
export const ANNEAU = Object.fromEntries((Object.keys(TONS) as School[]).map((e) => [e, grain({ c: 3, a: TONS[e].c, b: TONS[e].v, lum: 2, vie: [0.2, 0.3], s: [0.5, 0.6], f: 3.4, fi: 0, er: 1 })])) as Record<School, Grain>;
export const G = {
  poussiere: ECOLES.physique.corps, pas: fumee(M.terre, M.terreS, { al: 0.3, vie: [0.3, 0.6], s: [0.12, 0.24], v: [0.2, 0.7], plat: 0.2, h: [0.1, 0.5], f: 2.2 }), neige: fumee(TONS.givre.c, TONS.givre.v, { al: 0.5, vie: [0.35, 0.7], s: [0.12, 0.24], v: [0.3, 0.9], plat: 0.2, h: [0.2, 0.7], f: 2 }),
  eau: grain({ c: 16, a: TONS.givre.c, b: nuance(ECOLE.givre, -0.35), lum: 1.1, add: 0.1, lit: 0.6, vie: [0.3, 0.6], s: [0.05, 0.13], f: 0.7, v: [0.8, 3], h: [1.4, 4], g: -12, et: 0.12, er: 0 }), gerbe: fumee(TONS.givre.c, nuance(ECOLE.givre, -0.2), { al: 0.5, vie: [0.3, 0.65], v: [0.4, 1.6], h: [0.6, 2.6], g: -5, f: 1.7 }),
  verre: grain({ c: 40, n: 2, a: M.blanc, b: M.laiton, lum: 1.7, add: 0.5, vie: [0.6, 1.3], s: [0.16, 0.5], f: 0.75, v: [3, 10], h: [0.5, 4.5], tr: 1.6, g: -9, or: 2, spin: 9, er: 0.1 }),
  piece: grain({ c: 57, a: M.laitonC, b: M.laitonS, lum: 1.5, add: 0.1, lit: 0.4, vie: [0.45, 0.8], s: [0.12, 0.17], f: 0.8, v: [0.8, 2.2], h: [2.4, 4], g: -9, or: 2, spin: 12, er: 0 }),
  brillant: grain({ c: 2, a: M.blanc, b: M.laitonC, lum: 3.2, vie: [0.2, 0.5], s: [0.14, 0.4], f: 0.25, v: [0, 0.4], rot: 0.4, spin: 1, er: 0 }),
  etoiles: grain({ c: 2, a: M.laitonC, b: M.laiton, lum: 3, vie: [0.6, 0.62], s: [0.34, 0.44], f: 0.9, rot: 0.3, spin: 3, orb: [4.6, 4.6], er: 0 }),
  soin: grain({ c: 56, a: TONS.nature.c, b: TONS.nature.v, lum: 1.9, add: 0.75, vie: [0.6, 1.1], s: [0.1, 0.22], f: 0.8, v: [0.1, 0.4], h: [0.8, 1.7], rot: 0, er: 0.4 }), soinOr: grain({ c: 2, a: TONS.sacre.c, b: TONS.sacre.v, lum: 2.6, vie: [0.6, 1.2], s: [0.12, 0.3], f: 0.3, v: [0.1, 0.4], h: [0.9, 2.1], rot: 0, er: 0 }),
  bulle: grain({ c: 58, a: TONS.nature.c, b: TONS.nature.v, lum: 1.2, add: 0.35, vie: [0.5, 1.2], s: [0.07, 0.24], f: 1.4, v: [0, 0.3], h: [0.3, 0.9], tu: 0.2, rot: 0.4, er: 0 }), bulleEau: grain({ c: 58, a: TONS.givre.c, b: TONS.givre.v, lum: 1.1, add: 0.35, vie: [0.5, 1.2], s: [0.07, 0.26], f: 1.3, v: [0.1, 0.6], h: [0.4, 1.4], tu: 0.3, rot: 0.4, er: 0 }),
  braises: ECOLES.feu.motif, copeau: grain({ c: 60, a: M.cuir, b: M.terreS, add: 0, lit: 1, vie: [0.4, 0.9], s: [0.08, 0.22], v: [2, 6], h: [0.6, 3], g: -13, or: 2, spin: 12, er: 0 }), os: grain({ c: 30, n: 2, a: M.os, b: M.osS, add: 0, lit: 1, vie: [0.4, 0.9], s: [0.06, 0.16], v: [2, 6], h: [0.6, 3], g: -13, or: 2, spin: 12, er: 0 }),
  pierre: grain({ c: 30, n: 2, a: M.pierre, b: M.pierreS, add: 0, lit: 1, vie: [0.4, 0.9], s: [0.06, 0.17], v: [2, 7], h: [0.8, 4], g: -14, or: 2, spin: 10, er: 0 }), sable: fumee(nuance(MATIERE.parchemin, 0), nuance(MATIERE.cuir, 0.2), { al: 0.5, vie: [0.5, 1.1], v: [0.8, 3], plat: 0.2, f: 2.2 }),
  toile: grain({ c: 59, a: M.blanc, b: M.osS, lum: 1.1, add: 0.15, lit: 0.5, vie: [0.4, 0.6], s: [0.5, 0.8], f: 2, fi: 0.02, er: 0.8 }), suie: fumee(M.suie, M.encre, { al: 0.85, lit: 0.55, vie: [0.6, 1.3], v: [0.8, 2.8], plat: 0.35, f: 2 }), papillon: grain({ c: 61, a: TONS.nature.c, b: TONS.nature.v, lum: 1.6, add: 0.4, vie: [0.9, 1.6], s: [0.1, 0.18], v: [0.4, 1.2], h: [0.5, 1.4], tu: 0.9, or: 2, spin: 7, er: 0 }),
  cri: grain({ c: 63, a: M.blanc, b: M.laiton, lum: 1.6, add: 0.7, vie: [0.25, 0.4], s: [0.7, 0.9], f: 2.6, fi: 0.02, er: 0.8 }), rayons: grain({ c: 49, a: M.blanc, b: M.laitonC, lum: 2.6, vie: [0.16, 0.24], s: [0.8, 1.1], f: 1.9, fi: 0, er: 0.7 }), engrenage: grain({ c: 43, a: M.laitonC, b: M.laitonS, lum: 1.3, add: 0.3, lit: 0.3, vie: [0.7, 1.3], s: [0.18, 0.4], v: [0.6, 2.4], h: [0.6, 2.6], tr: 1.5, g: -4, spin: 5, er: 0.6 }),
};
