// Du plan (salles reliées, écrit à la main ou tiré au sort) au donjon complet : relief, murs, décor, monstres, pièges.
// Tout est déterministe : même plan et même graine, même donjon.
import type { Vec3 } from '../../sim/types';
import type { Collider, DungeonData, DungeonRoom, DungeonSpawn, DungeonTheme, Hazard, Placement } from '../types';
import type { DungeonId } from '../../sim/types';
import { Espace, type Champs, type Segments } from './espace';
import { bruit2, rng, type Rng } from './hasard';
import { GABARITS } from './gabarits';

export type Forme = 'rect' | 'rond' | 'octo' | 'grotte';
/** Repère local d'une salle : u = vers l'avant (sens d'arrivée), v = vers la droite. */
export interface Trou { u: number; v: number; hu: number; hv: number; rond?: boolean; interieur?: number }
export interface Estrade { u: number; v: number; hu: number; hv: number; rond?: boolean; h: number; pente: number; eau?: number }
export interface PlanSalle {
  nom: string; kind: DungeonRoom['kind']; forme: Forme; hx: number; hz?: number;
  de?: string; cap?: number; long?: number; dy?: number; larg?: number; haut?: number; hautLien?: number; ouvert?: boolean; courbe?: number;
  porte?: 'pack' | 'levier' | 'boss';                       // porte au départ du couloir qui mène ici
  secret?: boolean;                                          // couloir étroit, sans lumière
  trous?: Trou[]; estrades?: Estrade[]; groupes?: string[];  // « puglin*3 imp*2 golem! » (! = élite)
  pieges?: { kind: Hazard['kind']; u: number; v: number; hu: number; hv: number; periode: number; phase?: number; force?: number }[];
  coffres?: { u: number; v: number; big?: boolean }[]; leviers?: number; autel?: { u: number; v: number };
  deco?: (c: Chantier, s: Salle) => void;
}
export interface Raccourci { de: string; a: string; larg?: number; porte: 'pack' | 'levier'; coude: 'x' | 'z' | 'droit' }
export interface Plan {
  id: DungeonId; name: string; theme: DungeonTheme; level: number; boss: string; salles: PlanSalle[]; raccourcis?: Raccourci[];
  /** murs de roche (contour bruité) ou bâtis ; liquide profond des trous : lave/eau ou gouffre */
  roche: boolean; liquide?: 'lave' | 'eau'; fixtures: string; feu: string; portion?: number; bordure?: string[]; casse?: string[]; deco?: (c: Chantier, s: Salle) => void;
}

export interface Salle extends DungeonRoom { nom: string; forme: Forme; haut: number; ouvert: boolean; cap: number; plan: PlanSalle; packs: number[] }
export interface Lien { de: number; a: number; pts: [number, number][]; larg: number; ya: number; yb: number; long: number; haut: number; secret: boolean; porte?: string }
export interface Contour { pts: Float32Array; ferme: boolean; mur: boolean }
export interface Pose extends Placement { sy?: number }
export interface Luminaire { x: number; y: number; z: number; color: string; r: number; flicker?: boolean; kind: string }

/** DungeonData complété de ce dont la vue a besoin pour construire la géométrie. */
export interface Donjon extends DungeonData {
  champs: Champs; proprio: Int16Array; salles: Salle[]; liens: Lien[]; contours: Contour[]; espace: Espace; roche: boolean; liquide?: 'lave' | 'eau';
  props: Pose[]; lights: Luminaire[];
}

const RAD = Math.PI / 180;
const extent = (s: { forme: Forme; hx: number; hz: number }, cap: number) => {
  const a = Math.abs(Math.sin(cap * RAD)), b = Math.abs(Math.cos(cap * RAD));
  if (s.forme === 'rect') return Math.min(a > 1e-6 ? s.hx / a : Infinity, b > 1e-6 ? s.hz / b : Infinity);
  if (s.forme === 'octo') { const k = 0.586 * Math.min(s.hx, s.hz); return Math.min(a > 1e-6 ? s.hx / a : Infinity, b > 1e-6 ? s.hz / b : Infinity, (s.hx + s.hz - k) / (a + b)); }
  return 1 / Math.hypot(a / s.hx, b / s.hz);
};
export const sdSalle = (s: Salle, x: number, z: number) => {
  const dx = Math.abs(x - s.x), dz = Math.abs(z - s.z);
  if (s.forme === 'rect') return Math.min(s.hx - dx, s.hz - dz);
  if (s.forme === 'octo') return Math.min(s.hx - dx, s.hz - dz, (s.hx + s.hz - 0.586 * Math.min(s.hx, s.hz) - dx - dz) * Math.SQRT1_2);
  if (s.hx === s.hz) return s.hx - Math.hypot(dx, dz);
  return (1 - Math.hypot(dx / s.hx, dz / s.hz)) * Math.min(s.hx, s.hz);
};

/** positions des salles : chaque salle part du bord de sa mère dans la direction « cap » */
export function placer(plan: Plan): { salles: Salle[]; liens: Lien[] } {
  const salles: Salle[] = [], liens: Lien[] = [];
  for (const p of plan.salles) {
    const hx = p.hx, hz = p.hz ?? p.hx, id = salles.length, cap = p.cap ?? 0;
    const s: Salle = { id, kind: p.kind, x: 0, z: 0, hx, hz, y: 0, nom: p.nom, forme: p.forme, haut: p.haut ?? 7, ouvert: !!p.ouvert, cap, plan: p, packs: [] };
    if (id) {
      const m = p.de ? salles.find((q) => q.nom === p.de)! : salles[id - 1], ea = extent(m, cap), eb = extent(s, cap), L = p.long ?? 10, D = ea + L + eb, dx = Math.sin(cap * RAD), dz = Math.cos(cap * RAD);
      s.x = m.x + dx * D; s.z = m.z + dz * D; s.y = m.y + (p.dy ?? 0);
      if (!plan.roche) { s.x = Math.round(s.x); s.z = Math.round(s.z); }
      const n = Math.max(2, Math.round((L + 5) / 1.5)), pts: [number, number][] = [];
      const ax = m.x + dx * (ea - 2.5), az = m.z + dz * (ea - 2.5), bx = s.x - dx * (eb - 2.5), bz = s.z - dz * (eb - 2.5), c = plan.roche ? p.courbe ?? 0 : 0;
      for (let i = 0; i <= n; i++) { const t = i / n, o = c * Math.sin(Math.PI * t); pts.push([ax + (bx - ax) * t + dz * o, az + (bz - az) * t - dx * o]); }
      liens.push({ de: m.id, a: id, pts: c ? pts : [pts[0], pts[n]], larg: p.larg ?? (plan.roche ? 5 : 5), ya: m.y, yb: s.y, long: L + 5, haut: p.hautLien ?? 5.6, secret: !!p.secret, porte: p.porte });
    }
    salles.push(s);
  }
  for (const r of plan.raccourcis ?? []) {
    const a = salles.find((s) => s.nom === r.de)!, b = salles.find((s) => s.nom === r.a)!;
    const k: [number, number] = r.coude === 'x' ? [b.x, a.z] : [a.x, b.z];
    const bout = (s: Salle, p: [number, number]): [number, number] => { const c = Math.atan2(p[0] - s.x, p[1] - s.z) / RAD, e = extent(s, c) - 2.5; return [s.x + Math.sin(c * RAD) * e, s.z + Math.cos(c * RAD) * e]; };
    const pts: [number, number][] = r.coude === 'droit' ? [bout(a, [b.x, b.z]), bout(b, [a.x, a.z])] : [bout(a, k), k, bout(b, k)];
    let long = 0; for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    liens.push({ de: a.id, a: b.id, pts, larg: r.larg ?? 3, ya: a.y, yb: b.y, long, haut: 5, secret: false, porte: r.porte });
  }
  return { salles, liens };
}

/** distance signée au couloir (positive dedans) et abscisse le long de son axe */
let abscisse = 0;
const sdLien = (l: Lien, x: number, z: number, roche: boolean) => {
  let best = -Infinity, s = 0;
  for (let i = 1; i < l.pts.length; i++) {
    const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, px = x - ax, pz = z - az, t = px * ux + pz * uz, q = Math.abs(px * uz - pz * ux), hw = l.larg / 2;
    const c = Math.max(0, Math.min(L, t));
    const d = roche ? hw - Math.hypot(q, t - c) : Math.min(hw - q, Math.min(t, L - t) + (i > 1 || i < l.pts.length - 1 ? hw : 0));
    if (d > best) { best = d; abscisse = s + c; }
    s += L;
  }
  return best;
};
export const yLien = (l: Lien, t: number) => l.ya + (l.yb - l.ya) * Math.max(0, Math.min(1, (t - 3.5) / Math.max(1, l.long - 7)));

export function valide(plan: Plan): string | null {
  const { salles, liens } = placer(plan);
  const boite = (s: Salle, m: number) => [s.x - s.hx - m, s.x + s.hx + m, s.z - s.hz - m, s.z + s.hz + m];
  for (const a of salles) for (const b of salles) if (a.id < b.id) {
    const lie = liens.some((l) => (l.de === a.id && l.a === b.id) || (l.de === b.id && l.a === a.id));
    const m = (a.kind === 'boss' || b.kind === 'boss' ? 10 : 5) * (lie ? 0.6 : 1), A = boite(a, m / 2), B = boite(b, m / 2), droit = (s: Salle) => s.forme === 'rect' || s.forme === 'octo';
    const cap = Math.atan2(b.x - a.x, b.z - a.z) / RAD, loin = Math.hypot(b.x - a.x, b.z - a.z) - extent(a, cap) - extent(b, cap) > m;
    if (droit(a) || droit(b) ? A[0] < B[1] && B[0] < A[1] && A[2] < B[3] && B[2] < A[3] : !loin) return `${a.nom} chevauche ${b.nom}`;
  }
  for (const l of liens) {
    if (Math.abs(l.yb - l.ya) / Math.max(1, l.long - 7) > 0.62) return `couloir ${salles[l.de].nom}→${salles[l.a].nom} trop raide`;
    let t = 0;
    for (let i = 1; i < l.pts.length; i++) {
      const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], L = Math.hypot(bx - ax, bz - az);
      for (let q = 0; q <= L; q += 1) {
        const x = ax + ((bx - ax) * q) / L, z = az + ((bz - az) * q) / L;
        for (const s of salles) if (s.id !== l.de && s.id !== l.a && sdSalle(s, x, z) > -(l.larg / 2 + 2.5)) return `couloir ${salles[l.de].nom}→${salles[l.a].nom} touche ${s.nom}`;
        for (const m of liens) if (m !== l && sdLien(m, x, z, true) > -(l.larg / 2 + 2)) { const c = [l.de, l.a].find((e) => e === m.de || e === m.a); if (c === undefined || sdSalle(salles[c], x, z) < -3) return `couloirs ${salles[l.de].nom}→${salles[l.a].nom} et ${salles[m.de].nom}→${salles[m.a].nom} trop proches`; }
      }
      t += L;
    }
  }
  return null;
}

export class Chantier {
  props: Pose[] = []; lights: Luminaire[] = []; hazards: Hazard[] = []; chests: Donjon['chests'] = []; levers: NonNullable<DungeonData['levers']> = [];
  altars: NonNullable<DungeonData['altars']> = []; breakables: NonNullable<DungeonData['breakables']> = []; colBris = new Map<number, Collider>();
  constructor(readonly plan: Plan, readonly r: Rng, readonly e: Espace, readonly salles: Salle[], readonly liens: Lien[], readonly contours: Contour[], readonly proprio: (x: number, z: number) => number) {}

  loc(s: Salle, u: number, v: number): [number, number] { const c = s.cap * RAD, a = Math.sin(c), b = Math.cos(c); return [s.x + a * u - b * v, s.z + b * u + a * v]; }
  /** demi-longueur de la salle vers l'avant et sur le côté */
  dims(s: Salle): [number, number] { const q = Math.abs(Math.sin(s.cap * RAD)) > 0.7; return q ? [s.hx, s.hz] : [s.hz, s.hx]; }
  capYaw(s: Salle) { return s.cap * RAD; }
  /** distance à l'axe de passage le plus proche (couloirs prolongés jusqu'au centre des salles) */
  axe(x: number, z: number): number {
    let d = Infinity;
    for (const l of this.liens) {
      const P: [number, number][] = [[this.salles[l.de].x, this.salles[l.de].z], ...l.pts, [this.salles[l.a].x, this.salles[l.a].z]];
      for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / q)); d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz)); }
    }
    return d;
  }
  bouche(x: number, z: number): number { let d = Infinity; for (const l of this.liens) for (const p of [l.pts[0], l.pts[l.pts.length - 1]]) d = Math.min(d, Math.hypot(x - p[0], z - p[1]) - Math.max(0, l.larg - 5) / 2); return d; }
  libre(x: number, z: number, r: number, axe = 2.4): boolean {
    if (this.e.bil(this.e.c.S, x, z) < r || this.e.bil(this.e.c.T, x, z) > -r - 0.3) return false;
    if (axe > 0 && this.axe(x, z) < axe + r) return false;
    for (const o of this.e.colliders) if (Math.hypot(o.x - x, o.z - z) < r + (o.k === 'c' ? o.r : Math.max(o.hx, o.hz)) + 0.25) return false;
    for (const c of this.chests) if (Math.hypot(c.x - x, c.z - z) < r + 1.8) return false;
    for (const c of [...this.altars, ...this.levers]) if (Math.hypot(c.x - x, c.z - z) < r + 2) return false;
    for (const h of this.hazards) if (Math.hypot(h.x - x, h.z - z) < r + Math.hypot(h.hx, h.hz)) return false;
    return true;
  }

  /** pose un objet au sol, avec son obstacle (gabarits.ts) ; casse = destructible */
  pose(asset: string, x: number, z: number, o: { yaw?: number; s?: number; sy?: number; dy?: number; tint?: string; casse?: boolean; nu?: boolean } = {}): Pose {
    const s = o.s ?? 1, y = this.e.hauteur(x, z) + (o.dy ?? 0), yaw = o.yaw ?? this.r() * 6.283, g = GABARITS[asset];
    const p: Pose = { asset, x, y, z, yaw, s, tint: o.tint, ...(o.sy ? { sy: o.sy } : {}) };
    let col: Collider | undefined;
    if (g && !o.nu) this.e.ajoute((col = 'r' in g ? { k: 'c', x, z, y: y - 0.5, r: g.r * s, h: g.h * (o.sy ?? s) + 0.5 } : { k: 'b', x, z, y: y - 0.5, hx: g.hx * s, hz: g.hz * s, yaw, h: g.h * s + 0.5 }));
    if (o.casse) { const i = this.breakables.length; this.breakables.push({ i, asset, x, y, z, yaw, s, r: g && 'r' in g ? g.r * s : 0.5 }); if (col) this.colBris.set(i, col); }
    else this.props.push(p);
    return p;
  }
  lum(kind: string, x: number, y: number, z: number, color: string, r: number, flicker = true) { this.lights.push({ x, y, z, color, r, flicker, kind }); }
  /** luminaire posé au sol : objet + lumière */
  feu(kind: 'brasero' | 'bougies' | 'vasque' | 'lanterne_sol', x: number, z: number, color = this.plan.feu, s = 1) {
    const h = { brasero: 1.35, bougies: 0.55, vasque: 1.7, lanterne_sol: 0.9 }[kind] * s; this.pose(kind, x, z, { s });
    this.lum(kind, x, this.e.hauteur(x, z) + h, z, color, { brasero: 11, bougies: 6, vasque: 12, lanterne_sol: 8 }[kind] * Math.sqrt(s));
  }

  /** parcourt les murs d'une salle (ou de tout le donjon) tous les « pas » mètres : point sur le mur et yaw vers l'intérieur */
  murs(filtre: (p: number) => boolean, pas: number, f: (x: number, z: number, yaw: number, i: number) => void, bouche = 2.8, decal = 0.5) {
    let n = 0;
    for (const c of this.contours) if (c.mur) {
      let reste = pas * decal; const P = c.pts;
      for (let i = 2; i < P.length; i += 2) {
        const ax = P[i - 2], az = P[i - 1], dx = P[i] - ax, dz = P[i + 1] - az, L = Math.hypot(dx, dz); let t = 0;
        while (t + reste <= L) {
          t += reste; reste = pas; const nx = -dz / L, nz = dx / L, x = ax + (dx * t) / L, z = az + (dz * t) / L, p = this.proprio(x + nx * 0.6, z + nz * 0.6);
          if (filtre(p) && this.bouche(x, z) > bouche + 1.5) f(x, z, Math.atan2(nx, nz), n++); else reste = 1;
        }
        reste -= L - t;
      }
    }
  }
  /** rangées de piliers régulières, alignées sur la salle ; saute ce qui gêne le passage */
  piliers(s: Salle, asset: string, nu: number, nv: number, o: { ku?: number; kv?: number; s?: number; axe?: number } = {}) {
    const [hu, hv] = this.dims(s), g = o.s ?? 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = nu === 1 ? 0 : ((2 * i) / (nu - 1) - 1) * hu * (o.ku ?? 0.62), v = nv === 1 ? 0 : ((2 * j) / (nv - 1) - 1) * hv * (o.kv ?? 0.62), [x, z] = this.loc(s, u, v);
      this.pilier(s, asset, x, z, g, o.axe ?? 1.6);
    }
  }
  /** pilier isolé, étiré jusqu'à la voûte */
  pilier(s: Salle, asset: string, x: number, z: number, g = 1, axe = 1.6, h = s.ouvert ? 7 * g : Math.min(s.haut + 3, 14)) {
    const r = (GABARITS[asset] as { r: number }).r * g; if (!this.libre(x, z, r, axe)) return false;
    this.pose(asset, x, z, { s: g, sy: h / 7, yaw: this.plan.roche ? this.r() * 6.283 : this.capYaw(s) }); return true;
  }
  anneau(s: Salle, n: number, rayon: number, f: (x: number, z: number, versCentre: number, i: number) => void, dec = 0.5) {
    for (let i = 0; i < n; i++) { const a = s.cap * RAD + ((i + dec) / n) * Math.PI * 2, x = s.x + Math.sin(a) * rayon, z = s.z + Math.cos(a) * rayon; f(x, z, a + Math.PI, i); }
  }
  /** petits objets en tas le long des murs, dont une part se casse */
  bordure(s: Salle, liste: string[], n: number, casse: string[] = []) {
    const pts: [number, number, number][] = []; this.murs((p) => p === s.id, 1.4, (x, z, yaw) => pts.push([x, z, yaw]), 2.2, this.r());
    for (let k = 0; k < n && pts.length; k++) {
      const [x, z, yaw] = pts.splice(Math.floor(this.r() * pts.length), 1)[0], nb = 1 + Math.floor(this.r() * 3);
      for (let q = 0; q < nb; q++) {
        const asset = liste[Math.floor(this.r() * liste.length)], g = GABARITS[asset], r = g ? ('r' in g ? g.r : Math.max(g.hx, g.hz)) : 0.35, sc = 0.9 + this.r() * 0.25;
        const px = x + Math.sin(yaw) * (r * sc + 0.15) + Math.cos(yaw) * (q - 0.5) * 1.1, pz = z + Math.cos(yaw) * (r * sc + 0.15) - Math.sin(yaw) * (q - 0.5) * 1.1;
        if (this.libre(px, pz, r * sc * 0.9, 1.7)) this.pose(asset, px, pz, { yaw: yaw + (this.r() - 0.5) * 0.7, s: sc, casse: casse.includes(asset) });
      }
    }
  }
  /** objets dispersés dans la salle, hors des passages */
  seme(s: Salle, asset: string, n: number, o: { min?: number; max?: number; axe?: number; casse?: boolean; r?: number; tint?: string } = {}) {
    const g = GABARITS[asset], r = o.r ?? (g ? ('r' in g ? g.r : Math.max(g.hx, g.hz)) : 0.3);
    for (let k = 0, q = 0; q < n && k < n * 14; k++) {
      const x = s.x + (this.r() * 2 - 1) * s.hx, z = s.z + (this.r() * 2 - 1) * s.hz, sc = (o.min ?? 0.85) + this.r() * ((o.max ?? 1.25) - (o.min ?? 0.85));
      if (this.proprio(x, z) === s.id && this.libre(x, z, r * sc, o.axe ?? 1.8)) { this.pose(asset, x, z, { s: sc, casse: o.casse, tint: o.tint }); q++; }
    }
  }
}

const NB = (s: string) => s.split(' ').map((m) => { const [, monster, n, e] = /^([a-z_]+)(?:\*(\d+))?(!?)$/.exec(m)!; return { monster, n: +(n ?? 1), elite: !!e }; });

export function generer(plan: Plan, seed: number): Donjon {
  const { salles, liens } = placer(plan), r = rng(seed), M = 5;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of salles) { x0 = Math.min(x0, s.x - s.hx); x1 = Math.max(x1, s.x + s.hx); z0 = Math.min(z0, s.z - s.hz); z1 = Math.max(z1, s.z + s.hz); }
  for (const l of liens) for (const [x, z] of l.pts) { x0 = Math.min(x0, x - l.larg); x1 = Math.max(x1, x + l.larg); z0 = Math.min(z0, z - l.larg); z1 = Math.max(z1, z + l.larg); }
  const ox = Math.floor(x0) - M, oz = Math.floor(z0) - M, w = Math.ceil(x1) + M - ox, h = Math.ceil(z1) + M - oz, N = (w + 1) * (h + 1);
  const c: Champs = { w, h, ox, oz, S: new Float32Array(N).fill(-9), T: new Float32Array(N).fill(-9), Y: new Float32Array(N), H: new Float32Array(N), W: new Float32Array(N).fill(-Infinity) }, P = new Int16Array(N);
  const amp = plan.roche ? 1 : 0;

  // ── champs : distance aux murs, altitude, voûte, trous
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
    const k = j * (w + 1) + i, x = ox + i, z = oz + j; let S = -Infinity, own = 0, y = 0, haut = 0, SR = -Infinity, sr = 0;
    const n = amp ? 0.5 + 0.5 * bruit2(x / 4.2, 3, z / 4.2, seed & 255) : 0;
    for (const s of salles) { let d = sdSalle(s, x, z); if (s.forme === 'grotte') d += n * 2.2 * amp; else if (amp) d += n * 0.8; if (d > SR) { SR = d; sr = s.id; } }
    let SL = -Infinity, sl = 0, tl = 0;
    liens.forEach((l, q) => { const d = sdLien(l, x, z, plan.roche) + n * (l.secret ? 0.5 : 1.3); if (d > SL) { SL = d; sl = q; tl = abscisse; } });
    S = Math.max(SR, SL);
    if (SR > -0.01 || SR >= SL) { own = sr; y = salles[sr].y; haut = salles[sr].ouvert ? 1e3 : salles[sr].haut; }
    else { own = -1 - sl; y = yLien(liens[sl], tl); haut = liens[sl].haut; }
    c.S[k] = S; c.Y[k] = y; P[k] = own; c.H[k] = y + haut;
  }
  const local = (s: Salle, x: number, z: number): [number, number] => { const a = s.cap * RAD, dx = x - s.x, dz = z - s.z, si = Math.sin(a), co = Math.cos(a); return [dx * si + dz * co, -dx * co + dz * si]; };
  const chantier0 = new Chantier(plan, r, null as unknown as Espace, salles, liens, [], () => 0);
  for (const s of salles) {
    if (!s.plan.trous && !s.plan.estrades) continue;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const x = ox + i, z = oz + j; if (Math.abs(x - s.x) > s.hx + 4 || Math.abs(z - s.z) > s.hz + 4) continue;
      const k = j * (w + 1) + i; if (P[k] !== s.id) continue; const [u, v] = local(s, x, z);
      for (const t of s.plan.trous ?? []) {
        const d0 = Math.hypot(u - t.u, v - t.v); let d = t.rond ? Math.min(t.hu - d0, t.interieur ? d0 - t.interieur : Infinity) : Math.min(t.hu - Math.abs(u - t.u), t.hv - Math.abs(v - t.v));
        if (plan.roche) d += bruit2(x / 3, 9, z / 3, 5) * 0.8;
        c.T[k] = Math.max(c.T[k], Math.min(d, chantier0.axe(x, z) - 2.3));
      }
      for (const e of s.plan.estrades ?? []) {
        const d = e.rond ? e.hu - Math.hypot(u - e.u, v - e.v) : Math.min(e.hu - Math.abs(u - e.u), e.hv - Math.abs(v - e.v)), t = Math.max(0, Math.min(1, d / e.pente));
        c.Y[k] += e.h * t; if (e.eau !== undefined && d > -1.5) c.W[k] = s.y + e.eau;
      }
    }
  }

  // ── contours (marching squares) : murs = S, bords de trou = T
  const seg = { x1: [] as number[], z1: [] as number[], x2: [] as number[], z2: [] as number[], mur: [] as number[], a: [] as number[], b: [] as number[] }, debut = new Int32Array(w * h + 1);
  const passe = (F: Float32Array, signe: number, i: number, j: number, mur: number) => {
    const k = j * (w + 1) + i, v = [F[k], F[k + 1], F[k + w + 2], F[k + w + 1]].map((q) => (q * signe === 0 ? 1e-5 : q * signe)), H = N; // clé d'arête : horizontale k, verticale N + k
    const ar: [number, number, number][] = [], e = (a: number, b: number, x: number, z: number, dx: number, dz: number, cle: number) => { if (v[a] > 0 !== v[b] > 0) { const t = v[a] / (v[a] - v[b]); ar.push([x + dx * t, z + dz * t, cle]); } };
    e(0, 1, ox + i, oz + j, 1, 0, k); e(1, 2, ox + i + 1, oz + j, 0, 1, H + k + 1); e(3, 2, ox + i, oz + j + 1, 1, 0, k + w + 1); e(0, 3, ox + i, oz + j, 0, 1, H + k);
    const lie = (p: number[], q: number[]) => {
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, nx = -(q[1] - p[1]), nz = q[0] - p[0];
      const g = (x: number, z: number) => { const a = x - ox - i, b = z - oz - j; return (v[0] * (1 - a) + v[1] * a) * (1 - b) + (v[3] * (1 - a) + v[2] * a) * b; }, l = Math.hypot(nx, nz) || 1;
      const [A, B] = g(mx + (nx / l) * 0.05, mz + (nz / l) * 0.05) >= g(mx - (nx / l) * 0.05, mz - (nz / l) * 0.05) ? [p, q] : [q, p];
      if (!mur) { const a = mx - ox - i, b = mz - oz - j, S = c.S; if ((S[k] * (1 - a) + S[k + 1] * a) * (1 - b) + (S[k + w + 1] * (1 - a) + S[k + w + 2] * a) * b < -0.6) return; }
      seg.x1.push(A[0]); seg.z1.push(A[1]); seg.x2.push(B[0]); seg.z2.push(B[1]); seg.mur.push(mur); seg.a.push(A[2]); seg.b.push(B[2]);
    };
    if (ar.length === 2) lie(ar[0], ar[1]);
    else if (ar.length === 4) { const m = v[0] + v[1] + v[2] + v[3] > 0 === v[0] > 0; if (m) { lie(ar[0], ar[1]); lie(ar[2], ar[3]); } else { lie(ar[0], ar[3]); lie(ar[1], ar[2]); } }
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { debut[j * w + i] = seg.mur.length; passe(c.S, 1, i, j, 1); passe(c.T, -1, i, j, 0); }
  debut[w * h] = seg.mur.length;
  const segments: Segments = { debut, x1: Float32Array.from(seg.x1), z1: Float32Array.from(seg.z1), x2: Float32Array.from(seg.x2), z2: Float32Array.from(seg.z2), mur: Uint8Array.from(seg.mur) };
  const contours: Contour[] = [];
  for (const mur of [1, 0]) {
    const dep = new Map<number, number>(), arr = new Set<number>(); seg.mur.forEach((m, q) => { if (m === mur) { dep.set(seg.a[q], q); arr.add(seg.b[q]); } });
    const suit = (q0: number) => { const pts = [seg.x1[q0], seg.z1[q0]]; let q: number | undefined = q0, ferme = false; while (q !== undefined) { dep.delete(seg.a[q]); pts.push(seg.x2[q], seg.z2[q]); if (seg.b[q] === seg.a[q0]) { ferme = true; break; } q = dep.get(seg.b[q]); } contours.push({ pts: Float32Array.from(pts), ferme, mur: !!mur }); };
    for (const [a, q] of [...dep]) if (!arr.has(a) && dep.has(a)) suit(q);
    while (dep.size) suit(dep.values().next().value!);
  }

  // ── grille du contrat
  const grid = new Uint8Array(w * h), floorY = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * (w + 1) + i, m = (F: Float32Array) => (F[k] + F[k + 1] + F[k + w + 1] + F[k + w + 2]) / 4, y = [c.Y[k], c.Y[k + 1], c.Y[k + w + 1], c.Y[k + w + 2]];
    floorY[j * w + i] = m(c.Y);
    grid[j * w + i] = m(c.S) <= 0 ? 0 : m(c.T) > 0 ? (plan.liquide ? 4 : 3) : Math.max(...y) - Math.min(...y) > 0.12 ? 2 : 1;
  }

  // ── décor
  const e = new Espace(c, segments);
  const proprio = (x: number, z: number) => P[Math.max(0, Math.min(h, Math.round(z - oz))) * (w + 1) + Math.max(0, Math.min(w, Math.round(x - ox)))];
  const ch = new Chantier(plan, r, e, salles, liens, contours, proprio);
  const doors: DungeonData['doors'] = [];
  liens.forEach((l, i) => {
    if (!l.porte) return; const a = salles[l.de], [px, pz] = l.pts[0], [qx, qz] = l.pts[1], yaw = Math.atan2(qx - px, qz - pz), d = 3.6;
    const id = `porte_${i}`, x = px + Math.sin(yaw) * d, z = pz + Math.cos(yaw) * d;
    doors.push({ id, x, z, yaw, w: l.larg, opensOn: l.porte as 'pack' }); e.porte({ id, x, z, yaw, w: l.larg + (plan.roche ? 2 : 0) }, e.hauteur(x, z)); void a; l.porte = id;
  });
  let nPiege = 0, nCoffre = 0;
  for (const s of salles) {
    const p = s.plan;
    for (const q of p.pieges ?? []) { const [x, z] = ch.loc(s, q.u, q.v); ch.hazards.push({ id: `piege_${nPiege++}`, kind: q.kind, x, z, yaw: ch.capYaw(s), hx: q.hv, hz: q.hu, period: q.periode, phase: q.phase ?? 0, dmg: q.force ?? 2 }); }
    for (const q of p.coffres ?? []) { const [x, z] = ch.loc(s, q.u, q.v); const cx = s.x - x, cz = s.z - z; ch.chests.push({ id: `${plan.id}_coffre_${nCoffre++}`, x, z, yaw: Math.hypot(cx, cz) > 0.5 ? Math.atan2(cx, cz) : ch.capYaw(s) + Math.PI, big: !!q.big }); e.ajoute({ k: 'c', x, z, y: e.hauteur(x, z) - 0.5, r: q.big ? 0.9 : 0.65, h: 1.6 }); }
    if (p.autel) { const [x, z] = ch.loc(s, p.autel.u, p.autel.v); ch.altars.push({ id: `autel_${s.id}`, x, z, yaw: ch.capYaw(s) + Math.PI }); e.ajoute({ k: 'c', x, z, y: e.hauteur(x, z) - 0.5, r: 1.1, h: 3 }); }
    if (p.leviers) {
      const door = doors.find((d) => d.opensOn === 'levier' && salles[liens[+d.id.slice(6)].de] === s)!, pts: [number, number, number][] = [], n = p.leviers;
      ch.murs((q) => q === s.id, 2, (x, z, yaw) => { if (ch.axe(x, z) > 3 && e.bil(c.T, x + Math.sin(yaw), z + Math.cos(yaw)) < -1) pts.push([x, z, yaw]); }, 3);
      const ordre = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [ordre[i], ordre[k]] = [ordre[k], ordre[i]]; }
      for (let i = 0; i < n; i++) {
        const [x, z, yaw] = pts[Math.floor(((i + 0.5) / n) * pts.length)], lx = x + Math.sin(yaw) * 0.55, lz = z + Math.cos(yaw) * 0.55;
        ch.levers.push({ id: `levier_${s.id}_${i}`, x: lx, z: lz, yaw, door: door.id, order: ordre[i] }); e.ajoute({ k: 'c', x: lx, z: lz, y: s.y - 0.5, r: 0.4, h: 1.5 });
        for (let q = 0; q <= ordre[i]; q++) { const v = (q - ordre[i] / 2) * 0.62; ch.lum('chandelle', x + Math.sin(yaw) * 0.16 + Math.cos(yaw) * v, s.y + 2.35, z + Math.cos(yaw) * 0.16 - Math.sin(yaw) * v, '#ffd97a', 4); }
      }
    }
  }
  // luminaires des murs : d'abord eux (ils guident), puis le décor de salle, puis les objets de bordure
  const pasL = 7.5 * (plan.portion ?? 1);
  for (const f of [(p: number) => p >= 0 && !['tresor'].includes(salles[p].kind), (p: number) => p < 0 && !liens[-1 - p].secret])
    ch.murs(f, f(0) ? pasL : pasL * 1.9, (x, z, yaw) => {
      if (ch.levers.some((l) => Math.hypot(l.x - x, l.z - z) < 2.6)) return;
      const y = e.hauteur(x + Math.sin(yaw) * 0.6, z + Math.cos(yaw) * 0.6) + 2.7;
      ch.props.push({ asset: plan.fixtures, x: x + Math.sin(yaw) * 0.05, y, z: z + Math.cos(yaw) * 0.05, yaw, s: 1 });
      ch.lum(plan.fixtures, x + Math.sin(yaw) * 0.42, y + (plan.fixtures === 'lanterne' ? -0.1 : 0.42), z + Math.cos(yaw) * 0.42, plan.feu, 10);
    }, 1.2);
  for (const s of salles) { s.plan.deco?.(ch, s); plan.deco?.(ch, s); }
  for (const s of salles) if (plan.bordure) ch.bordure(s, plan.bordure, Math.round((s.hx + s.hz) * (s.kind === 'boss' ? 0.2 : s.kind === 'couloir' ? 0.15 : 0.42)), plan.casse);

  // ── monstres
  const spawns: DungeonSpawn[] = []; let pack = 0;
  for (const s of salles) {
    const groupes = s.plan.groupes ?? [], ancres: [number, number][] = [], ent = liens.find((l) => l.a === s.id), [ex, ez] = ent ? ent.pts[ent.pts.length - 1] : [s.x, s.z];
    for (const g of groupes) {
      let best = -Infinity, bx = s.x, bz = s.z;
      for (let k = 0; k < 90; k++) {
        const x = s.x + (r() * 2 - 1) * s.hx * 0.85, z = s.z + (r() * 2 - 1) * s.hz * 0.85; if (proprio(x, z) !== s.id || e.bil(c.S, x, z) < 1.6 || e.bil(c.T, x, z) > -1.6) continue;
        const d = Math.min(11, Math.hypot(x - ex, z - ez)) * 1.2 + Math.min(12, ...ancres.map((a) => Math.hypot(a[0] - x, a[1] - z))) + Math.min(3, e.bil(c.S, x, z)) + r() * 2; if (d > best) { best = d; bx = x; bz = z; }
      }
      ancres.push([bx, bz]); const id = pack++; s.packs.push(id); const poses: [number, number][] = [];
      for (const m of NB(g)) for (let n = 0; n < m.n; n++) {
        let x = bx, z = bz, bon = false;
        for (let k = 0; k < 80 && !bon; k++) { const a = r() * 6.283, d = poses.length ? 1.2 + r() * (1.6 + k * 0.06) : r() * 0.06 * k; x = bx + Math.sin(a) * d; z = bz + Math.cos(a) * d; bon = e.bil(c.S, x, z) > 1.1 && e.bil(c.T, x, z) < -1.1 && !poses.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.5) && !e.colliders.some((o) => Math.hypot(o.x - x, o.z - z) < 0.9 + (o.k === 'c' ? o.r : Math.max(o.hx, o.hz))) && !ch.hazards.some((q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(q.hx, q.hz) + 0.5); }
        if (!bon) { const p: Vec3 = { x, y: s.y, z }; e.collide(p, 0.7, 2); x = p.x; z = p.z; }
        poses.push([x, z]); spawns.push({ x, z, yaw: Math.atan2(ex - x, ez - z) + (r() - 0.5) * 0.9, monster: m.monster, pack: id, ...(m.elite ? { rank: 'elite' as const } : {}) });
      }
    }
  }
  for (const d of doors) if (d.opensOn === 'pack') { const s = salles[liens[+d.id.slice(6)].de]; d.pack = s.packs[s.packs.length - 1]; }

  const bs = salles.find((s) => s.kind === 'boss')!, [bx, bz] = ch.loc(bs, bs.hx * 0.3, 0), S0 = salles[0], [enx, enz] = ch.loc(S0, -ch.dims(S0)[0] + 3, 0), fin = salles.find((s) => s.nom === 'sortie') ?? bs, [sx, sz] = ch.loc(fin, ch.dims(fin)[0] - 2.2, 0);
  const pulled = new Set<string>(), broken = new Set<number>();
  return {
    id: plan.id, name: plan.name, theme: plan.theme, level: plan.level, seed, rooms: salles, cell: 1, w, h, ox, oz, grid, floorY,
    props: ch.props, lights: ch.lights, spawns, hazards: ch.hazards, chests: ch.chests, doors, levers: ch.levers, altars: ch.altars, breakables: ch.breakables,
    entry: { x: enx, z: enz, yaw: S0.plan.cap ? S0.plan.cap * RAD : (liens[0].pts[1][0] - liens[0].pts[0][0] || liens[0].pts[1][1] - liens[0].pts[0][1] ? Math.atan2(S0.x - enx, S0.z - enz) : 0) },
    boss: { id: plan.boss, x: bx, z: bz, yaw: ch.capYaw(bs) + Math.PI, arena: Math.min(bs.hx, bs.hz, ...(bs.plan.trous ?? []).map((t) => t.interieur ?? Infinity)) }, exit: { x: sx, z: sz, yaw: ch.capYaw(fin) + Math.PI },
    openDoors: e.ouvertes, openDoor: (id, open = true) => { if (open) e.ouvertes.add(id); else e.ouvertes.delete(id); },
    broken, breakProp: (i) => { if (broken.has(i)) return; broken.add(i); const o = ch.colBris.get(i); if (o) e.retire(o); },
    pulled, pull: (id) => {
      const l = ch.levers.find((q) => q.id === id); if (!l || pulled.has(id) || e.ouvertes.has(l.door)) return 'deja';
      const freres = ch.levers.filter((q) => q.door === l.door);
      if (l.order !== freres.filter((q) => pulled.has(q.id)).length) { for (const f of freres) pulled.delete(f.id); return 'faux'; }
      pulled.add(id); if (l.order < freres.length - 1) return 'ok'; e.ouvertes.add(l.door); return 'ouvert';
    },
    heightAt: (x, z) => e.hauteur(x, z), waterAt: (x, z) => e.eau(x, z), collide: (p, a, b) => e.collide(p, a, b), sight: (a, b) => e.sight(a, b), ray: (a, d, m) => e.ray(a, d, m),
    champs: c, proprio: P, salles, liens, contours, espace: e, roche: plan.roche, liquide: plan.liquide,
  };
}

/** cellules atteignables depuis l'entrée (corps de 0,5 m de rayon), portes ouvertes ou non */
export function atteignable(d: Donjon, portes = true): (x: number, z: number) => boolean {
  const { w, h, ox, oz } = d, vu = new Uint8Array(w * h), avant = new Set(d.openDoors), p: Vec3 = { x: 0, y: 0, z: 0 };
  if (portes) for (const q of d.doors) d.openDoor!(q.id);
  const ok = (i: number, j: number) => { p.x = ox + i + 0.5; p.z = oz + j + 0.5; p.y = d.heightAt(p.x, p.z); const x = p.x, z = p.z; d.collide(p, 0.5, 1.8); return Math.hypot(p.x - x, p.z - z) < 0.55 && d.espace.libre(p.x, p.z); };
  const i0 = Math.floor(d.entry.x - ox), j0 = Math.floor(d.entry.z - oz), file = [j0 * w + i0]; vu[file[0]] = 1;
  while (file.length) {
    const k = file.pop()!, i = k % w, j = (k / w) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, K = J * w + I; if (I < 0 || J < 0 || I >= w || J >= h || vu[K] || !d.grid[K] || !ok(I, J) || (!portes && !ok(i + a / 2, j + b / 2))) continue; vu[K] = 1; file.push(K); }
  }
  d.openDoors!.clear(); for (const q of avant) d.openDoors!.add(q);
  return (x, z) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (vu[(j + b) * w + i + a]) return true; return false; };
}
