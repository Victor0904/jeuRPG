// Boîte à outils des recettes : un seul objet qui sait tout faire apparaître, sur une horloge que la simulation peut ralentir.
import * as THREE from 'three';
import type { School, Shape } from '../../sim/types';
import type { ViewCtx } from '../types';
import { ECOLES, type Ecole } from './ecoles';
import { Formes, Grains, R, Rubans, Sols, TAU, hasard, type Grain, type OptForme, type OptSol, type Ruban, type Uni } from './moteur';
import { Fantomes } from './fantomes';
import { Relief, type Terrain } from './relief';
import { Solides } from './solides';
import { Telegraphes } from './telegraphes';

export type Prof = { uProf: { value: THREE.Texture | null }; uProfForme: { value: THREE.Vector4 } };

/** où et comment jouer une recette ; r = rayon utile de la forme */
export interface Cadre { s: Shape; x: number; y: number; z: number; yaw: number; r: number; e: School; E: Ecole; src: number }
export const rayonDe = (s: Shape) => (s.k === 'ligne' ? s.len : s.k === 'anneau' ? s.r2 : s.r);
export const aireDe = (s: Shape) => (s.k === 'cercle' ? Math.PI * s.r * s.r : s.k === 'anneau' ? Math.PI * (s.r2 * s.r2 - s.r * s.r) : s.k === 'cone' ? (s.angle * Math.PI / 360) * s.r * s.r : s.len * s.w);
export const cadre = (s: Shape, x: number, y: number, z: number, yaw: number, e: School, src = 0): Cadre => ({ s, x, y, z, yaw, r: rayonDe(s), e, E: ECOLES[e], src });
/** point au hasard dans la forme ; ro = part du rayon (0 au départ du coup) */
export const PT = { x: 0, z: 0, ro: 0 };
export function dedans(c: Cadre) {
  const s = c.s; let d: number, a: number;
  if (s.k === 'ligne') { d = Math.random() * s.len; const l = (Math.random() - 0.5) * s.w; PT.x = c.x + Math.sin(c.yaw) * d + Math.cos(c.yaw) * l; PT.z = c.z + Math.cos(c.yaw) * d - Math.sin(c.yaw) * l; PT.ro = d / s.len; return PT; }
  if (s.k === 'anneau') { d = Math.sqrt(s.r * s.r + Math.random() * (s.r2 * s.r2 - s.r * s.r)); a = Math.random() * TAU; } else { d = Math.sqrt(Math.random()) * s.r; a = s.k === 'cone' ? c.yaw + (Math.random() - 0.5) * s.angle * Math.PI / 180 : Math.random() * TAU; }
  PT.x = c.x + Math.sin(a) * d; PT.z = c.z + Math.cos(a) * d; PT.ro = d / c.r; return PT;
}
/** centre de gravité de la forme */
export function centre(c: Cadre) { const k = c.s.k === 'ligne' ? 0.5 : c.s.k === 'cone' && c.s.angle < 200 ? 0.62 : 0; PT.x = c.x + Math.sin(c.yaw) * c.r * k; PT.z = c.z + Math.cos(c.yaw) * c.r * k; PT.ro = k; return PT; }

export class Effets {
  readonly T = { value: 0 }; readonly mat: Grains; readonly lum: Grains; readonly formes: Formes; readonly sols: Sols; readonly rubans: Rubans; readonly solides: Solides; readonly fantomes: Fantomes; readonly annonces: Telegraphes;
  readonly relief = new Relief(); readonly groupe = new THREE.Group();
  /** réglages du prochain jet, remis à zéro ensuite */
  dh = 0; retard = 0; etale = 0; vx = 0; vy = 0; vz = 0;
  /** charge du combat, 0 calme → 1 mêlée : les effets secondaires s'effacent */
  charge = 0;
  constructor(readonly ctx: ViewCtx, tex: { grains: THREE.Texture; sceaux: THREE.Texture; bruits: THREE.Texture }, prof?: Prof) {
    const s = ctx.shared, u: Uni = { uT: this.T, uSoleil: s.uSunColor, uAmbiance: s.uAmbient, uNuit: s.uNight, uGrains: { value: tex.grains }, uSceaux: { value: tex.sceaux }, uBruits: { value: tex.bruits }, uProf: prof?.uProf ?? { value: null }, uProfForme: prof?.uProfForme ?? { value: new THREE.Vector4() } }, m = Grains.materiau(ctx, u);
    this.mat = new Grains(m, 3072, this.T, 'matiere', 22); this.lum = new Grains(m, 5120, this.T, 'lumiere', 25); this.formes = new Formes(ctx, u, this.T); this.sols = new Sols(ctx, u, this.relief, this.T); this.rubans = new Rubans(ctx, u, this.T);
    this.solides = new Solides(ctx, this.T, (x, z) => this.relief.y(x, z)); this.fantomes = new Fantomes(ctx, u, this.T); this.annonces = new Telegraphes(ctx, u, this.relief, this.T);
    this.groupe.name = 'vfx'; this.groupe.matrixAutoUpdate = false; this.groupe.add(this.annonces.mesh, this.annonces.voile, this.sols.mesh, this.fantomes.groupe, this.mat.mesh, this.formes.mesh, this.rubans.mesh, this.lum.mesh, this.solides.groupe); ctx.scene.add(this.groupe); this.qualite(ctx.quality.particles);
  }
  /** p = part des particules (réglage de qualité) ; sous 0,7 les éclats ne portent plus d'ombre */
  qualite(p: number) { this.mat.part = this.lum.part = p; this.solides.ombres(p >= 0.7); }
  jet(f: Grain, n: number, x: number, y: number, z: number, R = 0, k = 1, dx = 0, dy = 0, dz = 0) {
    const g = f.add < 0.5 ? this.mat : this.lum; g.dh = this.dh; g.retard = this.retard; g.etale = this.etale; g.vx = this.vx; g.vy = this.vy; g.vz = this.vz; this.dh = this.retard = this.etale = this.vx = this.vy = this.vz = 0; g.emet(f, n, x, y, z, R, k, dx, dy, dz);
  }
  sol(o: OptSol) { return this.sols.pose(o); }
  forme(o: OptForme) { return this.formes.pose(o); }
  y(x: number, z: number, y0: number) { const y = this.relief.y(x, z); return Math.abs(y - y0) < 6 ? y : y0; }
  lumiere(e: School | string, x: number, y: number, z: number, k = 1, r = 8, ttl = 0.35) { const E = ECOLES[e as School]; this.ctx.light({ pos: { x, y, z }, color: E ? E.lumiere : e, intensity: (E ? E.lum : 8) * k, r, ttl }); }
  /** ligne brisée entre deux points */
  eclair(ax: number, ay: number, az: number, bx: number, by: number, bz: number, e: School, l = 0.12, vie = 0.22, tremble = 0.55, al = 1): Ruban {
    const t = ECOLES[e].t, r = this.rubans.prend(R.eclair, l, l * 0.7, t.c, t.v, e === 'ombre' || e === 'sang' ? 1.7 : 3.6, e === 'ombre' ? 0.6 : 1, vie, al); r.ax = ax; r.ay = ay; r.az = az; r.bx = bx; r.by = by; r.bz = bz; r.tremble = tremble; r.prochain = this.T.value + 0.045; r.sortie = vie * 0.6; r.zigzag(); return r;
  }
  /** gerbe d'éclats solides */
  debris(f: 'roche' | 'cristal', n: number, x: number, y: number, z: number, R: number, s: [number, number], v: number, col: number, lueur = 0, force = 0, vie = 1.3) {
    n = Math.max(1, Math.round(n * (0.4 + 0.6 * this.mat.part) * (1 - 0.5 * this.charge))); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R, w = v * hasard(0.4, 1); this.solides.jette(f, x + Math.sin(a) * d, y + 0.1, z + Math.cos(a) * d, hasard(s[0], s[1]), Math.sin(a) * w * 0.8, w * hasard(0.7, 1.25), Math.cos(a) * w * 0.8, vie * hasard(0.7, 1.2), col, lueur, force); }
  }
  lieu(t: Terrain) { this.vide(); this.relief.lieu(t); }
  vide() { this.T.value = 0; for (const l of [this.mat, this.lum, this.formes, this.sols, this.rubans, this.solides, this.annonces]) l.vide(); this.maj(0); }
  maj(dt: number) {
    this.T.value += dt; this.mat.maj(); this.lum.maj(); this.formes.maj(); this.sols.maj(); this.rubans.maj(this.ctx.camera.position); this.solides.maj(dt); this.fantomes.maj(); this.annonces.maj(); this.charge *= Math.exp(-dt * 1.6);
  }
}
