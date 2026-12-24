// Géométrie des sols, murs, voûtes, portiques, gouffres et escaliers d'un donjon, tirée des mêmes champs que les collisions.
import * as THREE from 'three';
import { sdSalle, yLien, type Donjon, type Lien, type Salle } from '../../world/dungeons/generer';
import { bruit, bruit2 } from '../../world/dungeons/hasard';
import type { Cuisson } from './cuisson';
import { ACCENT, METAL, MUR, ROCHE, SOL, SOL2, TAILLE } from './matieres';
import type { ThemeVue } from './themes';

const CASE = 28;                                                          // m : côté d'un morceau (tri par le champ de la caméra)
class Tas { p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; g: number[] = []; b: number[] = []; s: number[] = []; i: number[] = []; }
interface Pt { x: number; y: number; z: number; u: number; v: number; A: number; B?: number; mix?: number; ao?: number; haut?: number; t?: number; em?: number }
interface Pas { x: number; z: number; nx: number; nz: number; u: number; sol: number; top: number; vide: boolean }
const lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, borne = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const h1 = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Coque {
  private tas = new Map<number, Tas>(); readonly vide: boolean; private r: boolean; private D: number[];
  /** entrées de couloir vues des salles : sert à poser rideaux, lierre, etc. */
  constructor(readonly d: Donjon, readonly t: ThemeVue) {
    this.vide = d.theme === 'faille'; this.r = d.roche; this.D = d.salles.map((s) => Math.min(s.hx, s.hz));
    this.sols(); for (const c of d.contours) if (c.mur) (this.vide ? this.falaise(c.pts, c.ferme) : this.murs(c.pts, c.ferme)); else this.gouffre(c.pts, c.ferme);
    if (!this.vide) { for (const s of d.salles) if (!s.ouvert) this.voute(s); for (const l of d.liens) this.couloir(l); }
    for (const s of d.salles) if (s.kind === 'boss') this.sceau(s.x, s.z, Math.min(s.hx, s.hz) * 0.46, s); else if (s.kind === 'repos' && !s.plan.estrades) this.sceau(s.x, s.z, Math.min(s.hx, s.hz) * 0.42, s);
  }

  // ───────────── briques de base
  private en(x: number, z: number) { const k = Math.floor(x / CASE) * 4096 + Math.floor(z / CASE); let t = this.tas.get(k); if (!t) this.tas.set(k, (t = new Tas())); return t; }
  private s(t: Tas, q: Pt, nx: number, ny: number, nz: number, sol = false) {
    t.p.push(q.x, q.y, q.z); t.n.push(nx, ny, nz); t.uv.push(q.u, q.v); t.c.push(borne(q.ao ?? 1), 0, 0, q.em ?? 0); const c = borne((q.t ?? 1) * 100, 0, 255); t.g.push(c, c, c, q.A); t.b.push(q.B ?? q.A, borne(q.mix ?? 0) * 255, borne((q.haut ?? 2) / 12) * 255, 0); t.s.push(sol ? 1 : 0);
    return t.p.length / 3 - 1;
  }
  private tri(t: Tas, a: number, b: number, c: number) {
    const p = t.p, n = t.n, ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2], bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2];
    const d = (ay * bz - az * by) * (n[a * 3] + n[b * 3] + n[c * 3]) + (az * bx - ax * bz) * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + (ax * by - ay * bx) * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (d >= 0) t.i.push(a, b, c); else t.i.push(a, c, b);
  }
  /** surface réglée (nu × nv) ; normales calculées, orientées vers « vers » ; f peut renvoyer null (trou) */
  nappe(nu: number, nv: number, f: (i: number, j: number) => Pt | null, vers: (p: Pt) => [number, number, number], o: { ferme?: boolean; sol?: boolean } = {}) {
    const P: (Pt | null)[] = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(f(i, j));
    const at = (i: number, j: number) => (i < 0 || j < 0 || i > nu || j > nv ? null : P[i * (nv + 1) + j]), N: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = at(i, j); if (!p) { N.push(0, 1, 0); continue; }
      const a = (o.ferme && i === 0 ? at(nu - 1, j) : at(i - 1, j)) ?? p, b = (o.ferme && i === nu ? at(1, j) : at(i + 1, j)) ?? p, c = at(i, j - 1) ?? p, e = at(i, j + 1) ?? p;
      const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z, bx = e.x - c.x, by = e.y - c.y, bz = e.z - c.z; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1, q = vers(p), s = x * q[0] + y * q[1] + z * q[2] < 0 ? -1 / l : 1 / l; N.push(x * s, y * s, z * s);
    }
    const vus = new Map<Tas, Map<number, number>>();
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const k = [i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1]; if (k.some((q) => !P[q])) continue;
      const t = this.en((P[k[0]]!.x + P[k[2]]!.x) / 2, (P[k[0]]!.z + P[k[2]]!.z) / 2); let m = vus.get(t); if (!m) vus.set(t, (m = new Map()));
      const v = k.map((q) => { let r = m!.get(q); if (r === undefined) m!.set(q, (r = this.s(t, P[q]!, N[q * 3], N[q * 3 + 1], N[q * 3 + 2], o.sol))); return r; });
      this.tri(t, v[0], v[1], v[2]); this.tri(t, v[0], v[2], v[3]);
    }
  }
  /** boîte orientée, posée : front vers (nx, nz) ; faces : devant, côtés, dessus, dessous */
  bloc(x: number, z: number, nx: number, nz: number, hw: number, prof: number, y0: number, y1: number, A = TAILLE, o: { ao?: number; haut?: number; em?: number; t?: number; dos?: boolean } = {}) {
    const tx = nz, tz = -nx, t = this.en(x, z), P = (a: number, b: number, y: number): Pt => ({ x: x + tx * a + nx * b, y, z: z + tz * a + nz * b, u: 0, v: 0, A, ao: o.ao ?? 0.9, haut: (o.haut ?? 0) + y - y0, em: o.em, t: o.t });
    const face = (q: Pt[], n: [number, number, number], uv: (p: Pt, k: number) => [number, number]) => { const v = q.map((p, k) => { [p.u, p.v] = uv(p, k); return this.s(t, p, ...n); }); this.tri(t, v[0], v[1], v[2]); this.tri(t, v[0], v[2], v[3]); };
    face([P(-hw, prof, y0), P(hw, prof, y0), P(hw, prof, y1), P(-hw, prof, y1)], [nx, 0, nz], (p, k) => [x + (k === 0 || k === 3 ? -hw : hw), p.y]);
    for (const c of [-1, 1]) face([P(c * hw, 0, y0), P(c * hw, prof, y0), P(c * hw, prof, y1), P(c * hw, 0, y1)], [tx * c, 0, tz * c], (p, k) => [z + (k === 0 || k === 3 ? 0 : prof), p.y]);
    face([P(-hw, 0, y1), P(hw, 0, y1), P(hw, prof, y1), P(-hw, prof, y1)], [0, 1, 0], (p) => [p.x, p.z]); face([P(-hw, 0, y0), P(hw, 0, y0), P(hw, prof, y0), P(-hw, prof, y0)], [0, -1, 0], (p) => [p.x, p.z]);
    if (o.dos) face([P(-hw, 0, y0), P(hw, 0, y0), P(hw, 0, y1), P(-hw, 0, y1)], [-nx, 0, -nz], (p, k) => [x + (k === 0 || k === 3 ? -hw : hw), p.y]);
  }

  // ───────────── sols, estrades et escaliers
  private solMix(x: number, z: number, S: number) {
    const n = bruit2(x / 5.5, 2, z / 5.5, 17) * 0.5 + 0.5, bord = 1 - lisse(0.2, this.r ? 2.4 : 1.1, S); return this.t.sol2 <= 0 ? 0 : borne(lisse(1 - this.t.sol2 - 0.18, 1 - this.t.sol2 + 0.18, n) + bord * (this.r ? 0.75 : 0.35) * (0.6 + n * 0.6));
  }
  private sols() {
    const { d } = this, { w, h, ox, oz, S, T, Y, W } = d.champs, e = d.espace, N = 2, M = w * N + 1, vus = new Map<Tas, Map<number, number>>();
    const sommet = (t: Tas, x: number, z: number, cle: number, y?: number) => {
      let m = vus.get(t); if (!m) vus.set(t, (m = new Map())); let i = m.get(cle); if (i !== undefined && y === undefined) return i;
      const s = e.bil(S, x, z), yy = y ?? e.hauteur(x, z), q = 0.6, gx = (e.hauteur(x - q, z) - e.hauteur(x + q, z)) / (2 * q), gz = (e.hauteur(x, z - q) - e.hauteur(x, z + q)) / (2 * q), l = Math.hypot(gx, 1, gz), rel = this.r && y === undefined ? bruit2(x / 1.7, 5, z / 1.7, 3) * 0.045 : 0;
      i = this.s(t, { x, y: yy + rel, z, u: x, v: -z, A: SOL, B: SOL2, mix: this.solMix(x, z, s), ao: 0.42 + 0.58 * lisse(-0.1, this.r ? 1.9 : 1.5, s), haut: Math.max(0, s) }, gx / l, 1 / l, gz / l, true);
      if (y === undefined) m.set(cle, i); return i;
    };
    for (let J = 0; J < h; J++) for (let I = 0; I < w; I++) {
      const k = J * (w + 1) + I, c = [k, k + 1, k + w + 1, k + w + 2]; if (Math.max(...c.map((q) => S[q])) < -0.8) continue; const ys = c.map((q) => Y[q]);
      if (!this.r && Math.max(...ys) - Math.min(...ys) > 0.08 && Math.max(...c.map((q) => T[q])) < -0.2 && Math.max(...c.map((q) => W[q])) < Math.min(...ys)) { this.marches(I, J); continue; }
      const t = this.en(ox + I + 0.5, oz + J + 0.5);
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
        const i = I * N + a, j = J * N + b, q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => { const x = ox + u / N, z = oz + v / N; return { x, z, f: Math.min(-e.bil(T, x, z), this.vide ? e.bil(S, x, z) : 9), k: v * M + u }; });
        if (q.every((p) => p.f > 0)) { const v = q.map((p) => sommet(t, p.x, p.z, p.k)); this.tri(t, v[0], v[1], v[2]); this.tri(t, v[0], v[2], v[3]); continue; }
        if (q.every((p) => p.f <= 0)) continue;
        const v: number[] = [];
        for (let s = 0; s < 4; s++) { const p = q[s], n = q[(s + 1) % 4]; if (p.f > 0) v.push(sommet(t, p.x, p.z, p.k)); if (p.f > 0 !== n.f > 0) { const g = p.f / (p.f - n.f); v.push(sommet(t, p.x + (n.x - p.x) * g, p.z + (n.z - p.z) * g, -(Math.min(p.k, n.k) * 2 + +(Math.abs(p.k - n.k) > 1)) - 1)); } }
        for (let s = 2; s < v.length; s++) this.tri(t, v[0], v[s - 1], v[s]);
      }
    }
  }
  /** découpe une cellule en pente en marches droites, le long des courbes de niveau */
  private marches(I: number, J: number) {
    const { d } = this, { w, ox, oz, Y, S } = d.champs, e = d.espace, own = d.proprio[J * (w + 1) + I], l = own < 0 ? d.liens[-1 - own] : null, s = l ? null : d.salles[own], est = s?.plan.estrades?.[0];
    const base = l ? l.ya : s!.y, H = Math.abs(l ? l.yb - l.ya : est?.h ?? 1) || 1, hs = H / Math.max(1, Math.round(H / 0.2)), t = this.en(ox + I + 0.5, oz + J + 0.5), x = ox + I, z = oz + J;
    const C = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ x: x + a, z: z + b, y: Y[(J + b) * (w + 1) + I + a] }));
    for (const T of [[C[0], C[1], C[2]], [C[0], C[2], C[3]]]) {
      const lo = Math.min(...T.map((p) => p.y)), hi = Math.max(...T.map((p) => p.y)), k0 = Math.round((lo - base) / hs), k1 = Math.round((hi - base) / hs);
      const det = (T[1].x - T[0].x) * (T[2].z - T[0].z) - (T[2].x - T[0].x) * (T[1].z - T[0].z), gx = ((T[1].y - T[0].y) * (T[2].z - T[0].z) - (T[2].y - T[0].y) * (T[1].z - T[0].z)) / det, gz = ((T[1].x - T[0].x) * (T[2].y - T[0].y) - (T[2].x - T[0].x) * (T[1].y - T[0].y)) / det, G = Math.hypot(gx, gz) || 1;
      for (let k = k0; k <= k1; k++) {
        const a = base + (k - 0.5) * hs, b = base + (k + 0.5) * hs, y = base + k * hs; let P = T.map((p) => ({ ...p }));
        const coupe = (niv: number, sg: number) => { const Q: typeof P = []; P.forEach((p, i) => { const n = P[(i + 1) % P.length], f = (p.y - niv) * sg, g = (n.y - niv) * sg; if (f >= 0) Q.push(p); if (f >= 0 !== g >= 0) { const q = f / (f - g); Q.push({ x: p.x + (n.x - p.x) * q, z: p.z + (n.z - p.z) * q, y: niv }); } }); P = Q; };
        if (k > k0) coupe(a, 1); if (k < k1) coupe(b, -1); if (P.length < 3) continue;
        const bord = (p: { x: number; z: number; y: number }) => borne(0.62 + ((p.y - a) / hs) * -0.0 + 0.38 * borne((b - p.y) / hs)), v = P.map((p) => this.s(t, { x: p.x, y, z: p.z, u: p.x, v: -p.z, A: SOL, B: SOL2, mix: this.solMix(p.x, p.z, e.bil(S, p.x, p.z)) * 0.6, ao: (0.45 + 0.55 * lisse(0, 1.4, e.bil(S, p.x, p.z))) * bord(p), haut: 9 }, 0, 1, 0, true));
        for (let q = 2; q < v.length; q++) this.tri(t, v[0], v[q - 1], v[q]);
        // contremarche vers la marche suivante
        const E = P.filter((p) => Math.abs(p.y - b) < 1e-6); if (k < k1 && E.length === 2) {
          const q = (p: { x: number; z: number }, yy: number, ao: number) => this.s(t, { x: p.x, y: yy, z: p.z, u: p.x * (gz / G) - p.z * (gx / G), v: yy, A: TAILLE, ao: ao * (0.5 + 0.5 * lisse(0, 1.2, e.bil(S, p.x, p.z))), haut: 0.3 }, -gx / G, 0, -gz / G), v4 = [q(E[0], y, 0.5), q(E[1], y, 0.5), q(E[1], y + hs, 1), q(E[0], y + hs, 1)]; this.tri(t, v4[0], v4[1], v4[2]); this.tri(t, v4[0], v4[2], v4[3]);
        }
      }
    }
  }

  // ───────────── contours : tronçons lisses, coins francs, décalage en onglet
  private troncons(pts: Float32Array, ferme: boolean, pas: number, mur = true): { own: number; P: Pas[]; boucle: boolean }[] {
    const { d } = this, e = d.espace, c = d.champs; let Q: [number, number][] = []; for (let i = 0; i < pts.length; i += 2) Q.push([pts[i], pts[i + 1]]);
    if (ferme) Q.pop(); const n0 = Q.length, ang = (a: number[], b: number[], q: number[]) => Math.abs(Math.atan2((b[0] - a[0]) * (q[1] - b[1]) - (b[1] - a[1]) * (q[0] - b[0]), (b[0] - a[0]) * (q[0] - b[0]) + (b[1] - a[1]) * (q[1] - b[1])));
    for (let k = 0; k < 2; k++) Q = Q.map((q, i) => { if (!ferme && (i === 0 || i === n0 - 1)) return q; const a = Q[(i + n0 - 1) % n0], b = Q[(i + 1) % n0], g = ang(a, q, b); return g > 0.02 && g < 0.55 ? [q[0] * 0.5 + (a[0] + b[0]) * 0.25, q[1] * 0.5 + (a[1] + b[1]) * 0.25] : q; });
    Q = Q.filter((q, i) => (!ferme && (i === 0 || i === Q.length - 1)) || ang(Q[(i + Q.length - 1) % Q.length], q, Q[(i + 1) % Q.length]) > 0.02 || Math.hypot(q[0] - Q[(i + Q.length - 1) % Q.length][0], q[1] - Q[(i + Q.length - 1) % Q.length][1]) > 3); const n = Q.length, m = ferme ? n : n - 1; if (n < 2) return [];
    const seg = Array.from({ length: m }, (_, i) => { const a = Q[i], b = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, x = (a[0] + b[0]) / 2 + nx * 0.6, z = (a[1] + b[1]) / 2 + nz * 0.6; return { a, b, L, nx, nz, own: d.proprio[borne(Math.round(z - c.oz), 0, c.h) * (c.w + 1) + borne(Math.round(x - c.ox), 0, c.w)] }; });
    const onglet = (i: number): { x: number; z: number; vif: boolean } => { const A = seg[ferme ? (i + m - 1) % m : borne(i - 1, 0, m - 1)], B = seg[ferme ? i % m : Math.min(m - 1, i)], x = A.nx + B.nx, z = A.nz + B.nz, l = Math.hypot(x, z) || 1, k = 1 / Math.max(0.45, (x * A.nx + z * A.nz) / l); return { x: (x / l) * k, z: (z / l) * k, vif: A.nx * B.nx + A.nz * B.nz < 0.82 }; };
    const O = Array.from({ length: n + 1 }, (_, i) => onglet(i)), out: { own: number; P: Pas[]; boucle: boolean }[] = []; let cour: { own: number; P: Pas[]; boucle: boolean } | null = null, u = 0;
    const pas_ = (x: number, z: number, nx: number, nz: number, own: number): Pas => { const l = Math.hypot(nx, nz) || 1, ix = x + (nx / l) * 0.45, iz = z + (nz / l) * 0.45, sol = e.hauteur(ix, iz), li = own < 0 ? d.liens[-1 - own] : null; return { x, z, nx, nz, u, sol, top: sol + (li ? li.haut : d.salles[own].y - sol + d.salles[own].haut), vide: mur && e.bil(c.T, ix, iz) > -0.35 }; };
    for (let i = 0; i < m; i++) {
      const s = seg[i], A = O[i], B = O[(i + 1) % (n + 1)], k = Math.max(1, Math.ceil(s.L / pas)); if (!cour || A.vif || cour.own !== s.own) { cour = { own: s.own, P: [pas_(s.a[0], s.a[1], A.x, A.z, s.own)], boucle: false }; out.push(cour); }
      for (let q = 1; q <= k; q++) { const g = q / k; u += s.L / k; const dr = k > 1 && q < k; cour.P.push(pas_(s.a[0] + (s.b[0] - s.a[0]) * g, s.a[1] + (s.b[1] - s.a[1]) * g, dr ? s.nx : B.x, dr ? s.nz : B.z, s.own)); }
    }
    if (out.length === 1 && ferme && !O[0].vif) out[0].boucle = true;
    return out;
  }
  /** profil extrudé le long d'un tronçon : suite de points (décalage vers la salle, altitude), arêtes franches entre les bandes */
  private moulure(T: { P: Pas[]; boucle: boolean }, prof: [(p: Pas) => number, number][], A: number, o: { B?: number; mix?: (p: Pas, y: number) => number; ao?: (p: Pas, y: number) => number; pas?: number; t?: (p: Pas, y: number) => number } = {}) {
    for (let k = 1; k < prof.length; k++) {
      const [f0, o0] = prof[k - 1], [f1, o1] = prof[k], nv = o.pas ? Math.max(1, Math.ceil((f1(T.P[0]) - f0(T.P[0])) / o.pas)) : 1, dh = Math.abs(o1 - o0);
      this.nappe(T.P.length - 1, nv, (i, j) => { const p = T.P[i], g = j / nv, y = f0(p) + (f1(p) - f0(p)) * g, r = o0 + (o1 - o0) * g; return { x: p.x + p.nx * r, y, z: p.z + p.nz * r, u: p.u, v: y + (dh > 0.05 ? r : 0), A, B: o.B, mix: o.mix?.(p, y), ao: o.ao?.(p, y) ?? this.aoMur(p, y), haut: y - p.sol, t: o.t?.(p, y) }; }, (q) => { const dy = f1(T.P[0]) - f0(T.P[0]), dr = o1 - o0; const p = T.P.reduce((a, b) => (Math.abs(b.x - q.x) + Math.abs(b.z - q.z) < Math.abs(a.x - q.x) + Math.abs(a.z - q.z) ? b : a)); return [p.nx * dy, -dr, p.nz * dy]; }, { ferme: T.boucle });
    }
  }
  private aoMur(p: Pas, y: number) { const b = y - p.sol, h = p.top - y; return (p.vide ? Math.exp(Math.min(0, b + 1) / 4) : 0.5 + 0.5 * lisse(-0.1, 1.5, b)) * (0.55 + 0.45 * lisse(-0.2, 1.8, h)); }
  private depot = (p: Pas, y: number) => (this.t.depot ? borne((1 - lisse(0, 2.6, y - p.sol)) * 0.75 + bruit2(p.u / 2.2, y / 5, 1, 9) * 0.75 - 0.35 + this.t.depot * 0.35) * this.t.depot : 0);

  private murs(pts: Float32Array, ferme: boolean) {
    const fond = (p: Pas) => (p.vide ? p.sol - 13 : p.sol - 0.6);
    for (const T of this.troncons(pts, ferme, this.r ? 0.75 : 1.1)) {
      const s = T.own >= 0 ? this.d.salles[T.own] : null; if (this.r) { this.paroi(T, s); continue; }
      this.moulure(T, [[fond, 0.14], [(p) => p.sol + 0.52, 0.14], [(p) => p.sol + 0.64, 0.02]], TAILLE, { pas: 2 });
      this.moulure(T, [[(p) => p.sol + 0.6, 0.02], [(p) => p.top - 0.6, 0.02]], MUR, { B: ACCENT, mix: this.depot, pas: 1.2 });
      if (s && s.haut > 6) this.moulure(T, [[(p) => p.sol + 3.62, 0.02], [(p) => p.sol + 3.7, 0.13], [(p) => p.sol + 3.9, 0.13], [(p) => p.sol + 3.98, 0.02]], TAILLE);
      this.moulure(T, s ? [[(p) => p.top - 0.85, 0.02], [(p) => p.top - 0.72, 0.14], [(p) => p.top - 0.5, 0.14], [(p) => p.top - 0.3, 0.3], [(p) => p.top + 0.3, 0.3]] : [[(p) => p.top - 1.0, 0.02], [(p) => p.top - 0.9, 0.14], [(p) => p.top - 0.6, 0.14]], TAILLE);
      if (s?.ouvert) this.creneaux(T); if (s && this.t.pilastre && !s.plan.secret) this.pilastres(T, s);
    }
  }
  private creneaux(T: { P: Pas[] }) {
    this.moulure({ ...T, boucle: false }, [[(p) => p.top + 0.3, 0.3], [(p) => p.top + 0.31, -0.8]], TAILLE);
    let r = 0.6; for (let i = 1; i < T.P.length; i++) { const a = T.P[i - 1], b = T.P[i], L = b.u - a.u; r += L; if (r > 2.1) { r = 0; const l = Math.hypot(b.nx, b.nz); this.bloc(b.x, b.z, b.nx / l, b.nz / l, 0.55, 0.28, b.top + 0.28, b.top + 1.35 + 0.2 * h1(b.x, b.z), TAILLE, { ao: 1, dos: true }); } }
  }
  private pilastres(T: { P: Pas[] }, s: Salle) {
    const L = T.P[T.P.length - 1].u - T.P[0].u, n = Math.floor(L / this.t.pilastre), { d } = this; if (L < 2.4) return;
    for (let k = 0; k < Math.max(1, n); k++) {
      const u = T.P[0].u + ((k + 0.5) / Math.max(1, n)) * L; let i = 1; while (i < T.P.length - 1 && T.P[i].u < u) i++; const a = T.P[i - 1], b = T.P[i], g = (u - a.u) / Math.max(1e-3, b.u - a.u); let x = a.x + (b.x - a.x) * g, z = a.z + (b.z - a.z) * g; const nx0 = -(b.z - a.z), nz0 = b.x - a.x, l = Math.hypot(nx0, nz0) || 1, nx = nx0 / l, nz = nz0 / l;
      const gene = d.props.find((p) => Math.abs(p.x - x) < 0.8 && Math.abs(p.z - z) < 0.8) ?? d.levers!.find((p) => Math.hypot(p.x - x, p.z - z) < 1.1); if (gene) { const sg = (gene.x - x) * nz - (gene.z - z) * nx > 0 ? -1 : 1; x += nz * sg * 1.15; z -= nx * sg * 1.15; }
      if (d.liens.some((q) => [q.pts[0], q.pts[q.pts.length - 1]].some((p) => Math.hypot(p[0] - x, p[1] - z) < q.larg / 2 + 1.5)) || a.vide) continue;
      const y = a.sol, top = a.top; this.bloc(x, z, nx, nz, 0.52, 0.4, y - 0.3, y + 0.75); this.bloc(x, z, nx, nz, 0.36, 0.27, y + 0.75, top - 0.85); this.bloc(x, z, nx, nz, 0.45, 0.36, top - 0.95, top - 0.7); this.bloc(x, z, nx, nz, 0.56, 0.48, top - 0.7, top - 0.1);
      if (!s.ouvert) this.nervure(s, x, z, nx, nz, 0.3, 0.38);
    }
  }
  /** arc de pierre qui suit la voûte depuis le mur jusqu'au faîte */
  private nervure(s: Salle, x: number, z: number, nx: number, nz: number, hw: number, ep: number) {
    const C: [number, number, number][] = []; let av = -1;
    for (let q = 0.02; q < 40; q += 0.7) { const X = x + nx * q, Z = z + nz * q, D = sdSalle(s, X, Z); if (D < av - 1e-3) break; av = D; C.push([X, this.plafond(s, X, Z) - 0.02, Z]); }
    if (C.length < 3) return; const tx = nz, tz = -nx;
    const bande = (a0: number, b0: number, a1: number, b1: number, v: [number, number, number]) => this.nappe(C.length - 1, 1, (i, j) => { const [X, Y, Z] = C[i], a = j ? a1 : a0, b = j ? b1 : b0; return { x: X + tx * a, y: Y - b, z: Z + tz * a, u: i * 0.8, v: a + b, A: this.t.voute === 'plate' && this.d.theme === 'tombeau' ? TAILLE : TAILLE, ao: 0.75, haut: 7 }; }, () => v);
    bande(-hw, ep, hw, ep, [0, -1, 0]); bande(-hw, ep, -hw, -0.1, [-tx, 0, -tz]); bande(hw, ep, hw, -0.1, [tx, 0, tz]);
  }

  // ───────────── voûtes
  /** altitude du plafond d'une salle fermée */
  plafond(s: Salle, x: number, z: number): number {
    const D = this.D[s.id], q = borne((sdSalle(s, x, z) + (this.r ? 1.5 : 0)) / D), f = this.t.voute === 'plate' ? 0 : Math.min(9, this.t.fleche * D);
    return s.y + s.haut + f * Math.sqrt(1 - (1 - q) ** 2) + (this.r ? 0.5 + bruit2(x / 3.4, 1, z / 3.4, 21) * 1.0 + bruit(x / 1.3, 2, z / 1.3, 22) * 0.28 - Math.max(0, -1.5 - sdSalle(s, x, z)) * 0.7 : 0);
  }
  private voute(s: Salle) {
    const m = this.r ? 4 : 0, pas = this.r ? 0.9 : 1, nx = Math.ceil((s.hx * 2 + 2 * m) / pas), nz = Math.ceil((s.hz * 2 + 2 * m) / pas), px = (s.hx * 2 + 2 * m) / nx, pz = (s.hz * 2 + 2 * m) / nz, D = this.D[s.id];
    this.nappe(nx, nz, (i, j) => { let x = s.x - s.hx - m + i * px, z = s.z - s.hz - m + j * pz; const q = sdSalle(s, x, z); if (q < (this.r ? -m : -1.5)) return null; return { x, y: this.plafond(s, x, z), z, u: x, v: z, A: this.r ? ROCHE : MUR, B: ACCENT, mix: this.t.depot ? borne(bruit2(x / 4, 6, z / 4, 9) - 0.1) * this.t.depot : 0, ao: 0.5 + 0.5 * lisse(0, D * 0.4, q), haut: 8 }; }, () => [0, -1, 0]);
    if (this.r) return;
    // salle bâtie : bandeau qui ferme la voûte, clef sculptée
    if (this.t.voute === 'dome') { const y = this.plafond(s, s.x, s.z); this.anneau(s.x, y - 0.25, s.z, Math.min(1.6, D * 0.16), 0.5, TAILLE); }
  }
  private anneau(x: number, y: number, z: number, r: number, ep: number, A: number) { const n = 20; for (const [a, b, c, e, v] of [[r, 0, r + ep, 0, -1], [r, 0, r, 0.6, 0], [r + ep, 0, r + ep, 0.6, 1]] as const) this.nappe(n, 1, (i, j) => { const g = (i / n) * 6.2832, R = j ? c : a; return { x: x + Math.cos(g) * R, y: y + (j ? e : b), z: z + Math.sin(g) * R, u: g * r, v: j, A, ao: 0.85, haut: 8 }; }, (p) => (v < 0 ? [0, -1, 0] : [(p.x - x) * (v || -1), 0, (p.z - z) * (v || -1)]), { ferme: true }); }

  // ───────────── couloirs : voûte en berceau, arcs, portiques
  /** ligne d'axe échantillonnée, avec onglets aux coudes */
  axe(l: Lien, t0: number, t1: number, pas: number) {
    const P: { x: number; z: number; tx: number; tz: number; t: number }[] = []; let s = 0;
    const seg = l.pts.slice(1).map((b, i) => { const a = l.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = { a, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, L, s }; s += L; return r; }), at = (t: number) => { let k = seg.findIndex((q) => t < q.s + q.L - 1e-6); if (k < 0) k = seg.length - 1; const q = seg[k], v = seg[Math.max(0, k - 1)]; let tx = q.dz, tz = -q.dx; if (Math.abs(t - q.s) < 1e-4 && k) { const x = tx + v.dz, z = tz - v.dx, m = Math.hypot(x, z), c = (x * tx + z * tz) / m; tx = x / m / c; tz = z / m / c; } return { x: q.a[0] + q.dx * (t - q.s), z: q.a[1] + q.dz * (t - q.s), tx, tz, t }; };
    const arr = new Set<number>([t0, t1]); for (let t = t0; t < t1; t += pas) arr.add(t); for (const q of seg) if (q.s > t0 + 0.05 && q.s < t1 - 0.05) arr.add(q.s); for (const t of [...arr].sort((a, b) => a - b)) if (!P.length || t - P[P.length - 1].t > 0.05) P.push(at(t)); return P;
  }
  /** abscisses où le couloir quitte ses deux salles */
  bornes(l: Lien): [number, number] {
    const A = this.d.salles[l.de], B = this.d.salles[l.a], P = this.axe(l, 0, l.long, 0.2), ex = (s: Salle, p: { x: number; z: number }) => (this.r ? this.d.proprio[borne(Math.round(p.z - this.d.champs.oz), 0, this.d.champs.h) * (this.d.champs.w + 1) + borne(Math.round(p.x - this.d.champs.ox), 0, this.d.champs.w)] === s.id : sdSalle(s, p.x, p.z) > 0);
    let a = 0; while (a < P.length - 1 && ex(A, P[a])) a++; let b = P.length - 1; while (b > a && ex(B, P[b])) b--; return [P[a].t, P[b].t];
  }
  private couloir(l: Lien) {
    const [a, b] = this.bornes(l), hw = l.larg / 2, e = this.d.espace, n = 12; if (b - a < 0.5) return;
    const y = (t: number) => yLien(l, t), R = this.r, H = l.haut, P = this.axe(l, a - (R ? 0.6 : 0.05), b + (R ? 0.6 : 0.05), 1);
    const arc = (g: number): [number, number] => (R ? [-Math.cos(g) * (hw + 3.2), H - 1.3 + Math.sin(g) * 2.9] : [-Math.cos(g) * hw, H - 0.8 + Math.sin(g) * 1.7]);
    this.nappe(P.length - 1, n, (i, j) => { const p = P[i], [c, h] = arc((j / n) * Math.PI), x = p.x + p.tx * c, z = p.z + p.tz * c, br = R ? bruit2(x / 2.6, h / 2.6, z / 2.6, 31) * 0.7 : 0; return { x, y: y(p.t) + h + Math.max(-0.25, br), z, u: p.t, v: (j / n) * (hw * 2 + 2), A: R ? ROCHE : MUR, B: ACCENT, mix: this.t.depot ? borne(bruit2(x / 3, 6, z / 3, 9) - 0.1) * this.t.depot : 0, ao: 0.55 + 0.35 * Math.sin((j / n) * Math.PI), haut: 6 }; }, (p) => { const q = P.reduce((u, v) => (Math.hypot(v.x - p.x, v.z - p.z) < Math.hypot(u.x - p.x, u.z - p.z) ? v : u)); return [q.x - p.x, y(q.t) + 2 - p.y, q.z - p.z]; });
    for (const [t, sg] of [[a, -1], [b, 1]] as const) if (R) this.gueule(l, t, sg); else this.portique(l, t, sg);
    if (!R) for (let t = a + 4.2; t < b - 2.5; t += 4.2) { if (l.porte && Math.abs(t - 3.6) < 1.6) continue; const [p] = this.axe(l, t, t, 1), q = this.axe(l, t, t + 0.3, 0.3)[1]; const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz); if (Math.abs(p.tx * dx + p.tz * dz) / L > 0.05) continue; this.arceau(p.x, p.z, dx / L, dz / L, hw, e.hauteur(p.x, p.z), H - 0.8, 1.7, 0.24, 0.26); }
  }
  /** chemin jambage, arc, jambage dans un plan : (écart latéral, hauteur, normale vers l'ouverture) */
  private chemin(hw: number, hs: number, fl: number, bas = -0.4) {
    const C: { a: number; b: number; na: number; nb: number; u: number }[] = [], n = 14; let u = 0; const put = (a: number, b: number, na: number, nb: number) => { const p = C[C.length - 1]; if (p) u += Math.hypot(a - p.a, b - p.b); C.push({ a, b, na, nb, u }); };
    for (const b of [bas, 1.2, 2.6]) put(-hw, b, 1, 0); for (let i = 0; i <= n; i++) { const g = Math.PI * (1 - i / n), na = -Math.cos(g) / hw, nb = -Math.sin(g) / fl, l = Math.hypot(na, nb); put(Math.cos(g) * hw, hs + Math.sin(g) * fl, na / l, nb / l); } for (const b of [2.6, 1.2, bas]) put(hw, b, -1, 0); return C;
  }
  private arceau(x: number, z: number, dx: number, dz: number, hw: number, y: number, hs: number, fl: number, de: number, ep: number) {
    const C = this.chemin(hw, hs, fl), lx = dz, lz = -dx, f = (r0: number, f0: number, r1: number, f1: number, v: (c: (typeof C)[0]) => [number, number, number]) => this.nappe(C.length - 1, 1, (i, j) => { const c = C[i], r = j ? r1 : r0, w = j ? f1 : f0, a = c.a + c.na * r, b = c.b + c.nb * r; return { x: x + lx * a + dx * w, y: y + b, z: z + lz * a + dz * w, u: c.u, v: r + w, A: TAILLE, ao: 0.8 * (0.6 + 0.4 * lisse(0, 1.2, c.b)), haut: c.b }; }, (p) => { const c = C.reduce((q, r) => (Math.hypot(r.a - ((p.x - x) * lx + (p.z - z) * lz), r.b - (p.y - y)) < Math.hypot(q.a - ((p.x - x) * lx + (p.z - z) * lz), q.b - (p.y - y)) ? r : q)); return v(c); });
    f(ep, -de, ep, de, (c) => [lx * c.na, c.nb, lz * c.na]); for (const s of [-1, 1]) f(-0.05, s * de, ep, s * de, () => [dx * s, 0, dz * s]);
  }
  private portique(l: Lien, t: number, sg: number) {
    const s = this.d.salles[sg < 0 ? l.de : l.a], [p] = this.axe(l, t, t, 1), q = this.axe(l, Math.max(0, t - 0.2), t + 0.2, 0.4), L = Math.hypot(q[1].x - q[0].x, q[1].z - q[0].z), dx = ((q[1].x - q[0].x) / L) * sg, dz = ((q[1].z - q[0].z) / L) * sg, lx = dz, lz = -dx, y = this.d.espace.hauteur(p.x, p.z), hw = l.larg / 2, hs = l.haut - 1.7, fl = 1.65, C = this.chemin(hw, hs, fl), top = s.y + s.haut - y + (s.ouvert ? 0 : 0.35);
    const bande = (r0: number, f0: number, r1: number, f1: number, dir: (c: (typeof C)[0]) => [number, number, number]) => this.nappe(C.length - 1, 1, (i, j) => { const c = C[i], r = -(j ? r1 : r0), w = j ? f1 : f0; return { x: p.x + lx * (c.a + c.na * r) + dx * w, y: y + c.b + c.nb * r, z: p.z + lz * (c.a + c.na * r) + dz * w, u: c.u * 1.0, v: (j ? r1 : r0) + w, A: TAILLE, ao: 0.62 + 0.38 * lisse(0, 1.3, c.b), haut: Math.max(0, c.b) }; }, (v) => { const a = (v.x - p.x) * lx + (v.z - p.z) * lz, b = v.y - y; return dir(C.reduce((m, r) => (Math.hypot(r.a - a, r.b - b) < Math.hypot(m.a - a, m.b - b) ? r : m))); });
    const vers = (c: (typeof C)[0], k: number): [number, number, number] => [lx * c.na * k, c.nb * k, lz * c.na * k], face = (): [number, number, number] => [dx, 0, dz];
    bande(0, -0.75, 0, 0.34, (c) => vers(c, 1)); bande(0, 0.34, 0.34, 0.34, face); bande(0.34, 0.34, 0.4, 0.24, face); bande(0.4, 0.24, 0.62, 0.24, face); bande(0.62, 0.24, 0.62, 0.0, (c) => vers(c, -1)); bande(0, -0.75, -0.0, -0.75, face);
    // clef d'arc et impostes
    this.bloc(p.x + dx * 0.2, p.z + dz * 0.2, dx, dz, 0.34, 0.3, y + hs + fl - 0.12, y + hs + fl + 0.95, TAILLE, { haut: 5 }); for (const c of [-1, 1]) this.bloc(p.x + lx * c * (hw + 0.3), p.z + lz * c * (hw + 0.3), dx, dz, 0.42, 0.46, y + hs - 0.3, y + hs, TAILLE, { haut: 4 }); for (const c of [-1, 1]) this.bloc(p.x + lx * c * (hw + 0.32), p.z + lz * c * (hw + 0.32), dx, dz, 0.44, 0.5, y - 0.3, y + 0.5, TAILLE);
    const W = hw + 1.2, pas = 0.4, na = Math.ceil((W * 2) / pas), nb = Math.ceil(top / pas), dans = (a: number, b: number) => (b < hs ? Math.abs(a) < hw + 0.05 : (a / (hw + 0.05)) ** 2 + ((b - hs) / (fl + 0.05)) ** 2 < 1);
    this.nappe(na, nb, (i, j) => { const a = -W + (i / na) * 2 * W, b = (j / nb) * top; return dans(a, b) ? null : { x: p.x + lx * a + dx * 0.04, y: y + b, z: p.z + lz * a + dz * 0.04, u: a, v: y + b, A: MUR, B: ACCENT, mix: 0, ao: (0.55 + 0.45 * lisse(0, 1.5, b)) * (0.6 + 0.4 * lisse(0, 1.5, top - b)), haut: b }; }, face);
    if (sg < 0 && l.porte) this.tympan(l, hw + 0.05, 5.0);
  }
  /** mur percé au-dessus d'une porte de couloir bâti */
  private tympan(l: Lien, W: number, h: number) { const [p] = this.axe(l, 3.6, 3.6, 1), dx = -p.tz, dz = p.tx, y = this.d.espace.hauteur(p.x, p.z); for (const sg of [-1, 1]) this.bloc(p.x, p.z, dx * sg, dz * sg, W, 0.42, y + h, y + 7.2, TAILLE, { haut: 5, ao: 0.7 }); }

  // ───────────── roche
  private paroi(T: { P: Pas[]; boucle: boolean; own: number }, s: Salle | null) {
    const arene = !!s && s.kind === 'boss' && this.t.gradins, out = arene ? 3.4 : 0;
    if (arene) { // gradins taillés dans la roche
      const g: [(p: Pas) => number, number][] = [[(p) => p.sol - 0.6, 0.05], [(p) => p.sol + 2.3, 0]]; this.moulure(T, g, TAILLE, { pas: 1.2 }); this.moulure(T, [[(p) => p.sol + 2.2, 0.0], [(p) => p.sol + 2.24, 0.16], [(p) => p.sol + 2.5, 0.16], [(p) => p.sol + 2.52, -1.1], [(p) => p.sol + 3.2, -1.1], [(p) => p.sol + 3.22, -2.2], [(p) => p.sol + 3.9, -2.2], [(p) => p.sol + 3.92, -3.6]], TAILLE, { ao: (p, y) => 0.75 + 0.25 * Math.sin(p.u * 3 + y) });
    }
    const top = T.P.map((p) => p.top + (s?.ouvert ? 0.6 + bruit2(p.x / 5, 3, p.z / 5, 41) * 2.4 : 1.6)), nv = Math.ceil((Math.max(...top) - Math.min(...T.P.map((p) => p.sol)) + 1) / 0.75), fond = T.P.map((p) => (p.vide ? p.sol - 13 : p.sol - 0.7));
    this.nappe(T.P.length - 1, nv, (i, j) => {
      const p = T.P[i], y = fond[i] + (top[i] - fond[i]) * (j / nv), b = y - p.sol, H = p.top - p.sol, n = bruit2(p.x / 2.6 + y / 9, y / 2.4, p.z / 2.6, 51), n2 = bruit(p.x / 0.95, y / 0.9, p.z / 0.95, 52);
      // jamais en avant de la collision à hauteur d'homme ; au-dessus la roche avance et se referme
      const r = -out + (b < 2.3 ? 0.12 - (n * 0.5 + 0.5) * 0.5 * lisse(-0.2, 1.4, b) - (n2 * 0.5 + 0.5) * 0.2 : 0.12 - (n * 0.5 + 0.5) * 0.5 - (n2 * 0.5 + 0.5) * 0.2 + lisse(2.3, 5, b) * (0.35 + n * 0.75) + (s?.ouvert ? -lisse(3, 8, b) * 1.2 : lisse(H * 0.55, H + 0.5, b) * 0.9));
      const strate = this.t.s[ROCHE].f === 'strates' ? Math.round(y / 1.25 + n * 0.15) % 2 ? 0.22 : -0.1 : 0;
      return { x: p.x + p.nx * (r + strate * lisse(0.6, 1.6, b)), y, z: p.z + p.nz * (r + strate * lisse(0.6, 1.6, b)), u: p.u, v: y, A: ROCHE, B: this.t.depot ? MUR : ACCENT, mix: this.t.depot ? borne(bruit2(p.x / 2, y / 2.5, p.z / 2, 61) * 0.8 + 0.35 - b * 0.05) * this.t.depot : 0, ao: this.aoMur(p, y) * (0.86 + 0.2 * n2), haut: b };
    }, (q) => { const p = T.P.reduce((a, b) => (Math.abs(b.x - q.x) + Math.abs(b.z - q.z) < Math.abs(a.x - q.x) + Math.abs(a.z - q.z) ? b : a)); return [p.nx, -0.1, p.nz]; }, { ferme: T.boucle });
  }
  /** bouche de galerie : bourrelet de roche qui raccorde la voûte du couloir à celle de la salle */
  private gueule(l: Lien, t: number, sg: number) {
    const s = this.d.salles[sg < 0 ? l.de : l.a], [p] = this.axe(l, t, t, 1), dx = -p.tz * sg, dz = p.tx * sg, lx = p.tx, lz = p.tz, y = this.d.espace.hauteur(p.x, p.z), ha = l.larg / 2 + 1.7, hb = l.haut - 1.75, y0 = 2.0, top = s.y + s.haut - y + (s.ouvert ? 2.5 : 3), n = 18;
    const R: [number, number][] = [[-0.1, -1.6], [-0.2, -0.5], [0.05, 0.25], [0.6, 0.5], [1.3, 0.35], [2.4, 0.1], [4, -0.1], [Math.max(6, top - hb - y0 + 1), -0.3]];
    this.nappe(n, R.length - 1, (i, j) => { const g = Math.PI * (i / n), [r, f] = R[j], a = -Math.cos(g) * (ha + r), b = y0 + Math.sin(g) * (hb + r) - (i === 0 || i === n ? 2.6 : 0), x = p.x + lx * a, z = p.z + lz * a, k = bruit2(x / 1.8, (y + b) / 1.8, z / 1.8, 71); return { x: x + dx * (f + k * 0.35), y: y + Math.min(b, top) + k * 0.15, z: z + dz * (f + k * 0.35), u: a, v: y + b, A: ROCHE, ao: j < 2 ? 0.6 : 0.85, haut: Math.max(0, b) }; }, (q) => { const a = (q.x - p.x) * lx + (q.z - p.z) * lz, b = q.y - y - y0, m = Math.hypot(a, b) || 1; return [dx * 1.2 - (lx * a) / m, -b / m, dz * 1.2 - (lz * a) / m]; });
    if (sg < 0 && l.porte) { // cadre maçonné autour de la porte
      const [q] = this.axe(l, 3.6, 3.6, 1), ex = -q.tz, ez = q.tx, Y = this.d.espace.hauteur(q.x, q.z), w = l.larg / 2 + 0.55; for (const c of [-1, 1]) { for (const g of [-1, 1]) { this.bloc(q.x + q.tx * g * (w + 1.6), q.z + q.tz * g * (w + 1.6), ex * c, ez * c, 1.6, 0.5, Y - 0.5, Y + 8, MUR, { ao: 0.8 }); this.bloc(q.x + q.tx * g * (w + 0.25), q.z + q.tz * g * (w + 0.25), ex * c, ez * c, 0.4, 0.68, Y - 0.3, Y + 5.2); } this.bloc(q.x, q.z, ex * c, ez * c, w + 0.7, 0.72, Y + 5.0, Y + 5.7, TAILLE, { haut: 5 }); this.bloc(q.x, q.z, ex * c, ez * c, w + 0.2, 0.5, Y + 5.6, Y + 8.5, MUR, { haut: 5, ao: 0.7 }); }
    }
  }

  // ───────────── gouffres et îles
  private gouffre(pts: Float32Array, ferme: boolean) {
    const liq = !!this.d.liquide, f = liq ? 2.6 : 13;
    for (const T of this.troncons(pts, ferme, 0.8, false)) {
      const nuit = (p: Pas, y: number) => (liq ? 1 : Math.exp(Math.min(0, y - p.sol + 1) / 4.5)), ao = (p: Pas, y: number) => (liq ? 0.8 : 0.25 + 0.75 * nuit(p, y));
      if (this.r) this.nappe(T.P.length - 1, liq ? 5 : 14, (i, j) => { const p = T.P[i], g = j / (liq ? 5 : 14), y = p.sol + 0.02 - f * g ** (liq ? 1 : 1.4), n = bruit2(p.x / 1.9, y / 1.9, p.z / 1.9, 81), r = j ? -0.1 - 0.5 * (n * 0.5 + 0.5) * Math.min(1, j / 2) - g * 0.8 : 0.35; return { x: p.x + p.nx * r, y: j ? y : p.sol + 0.03, z: p.z + p.nz * r, u: p.u, v: y, A: ROCHE, ao: ao(p, y), haut: 0, t: nuit(p, y) }; }, (q) => { const p = T.P.reduce((a, b) => (Math.abs(b.x - q.x) + Math.abs(b.z - q.z) < Math.abs(a.x - q.x) + Math.abs(a.z - q.z) ? b : a)); return [-p.nx, 0.2, -p.nz]; }, { ferme: T.boucle });
      else {
        this.moulure(T, [[(p) => p.sol - 0.05, 0.42], [(p) => p.sol + 0.2, 0.4], [(p) => p.sol + 0.24, -0.12]], TAILLE, { ao: () => 0.85 });
        const nez = { P: T.P.map((p) => ({ ...p, nx: -p.nx, nz: -p.nz })), boucle: T.boucle }; this.moulure(nez, [[(p) => p.sol - 0.35, 0.12], [(p) => p.sol + 0.24, 0.12]], TAILLE, { ao: () => 0.85 }); this.moulure(nez, [[(p) => p.sol - f, 0], [(p) => p.sol - 0.3, 0]], MUR, { pas: 1.3, ao, t: nuit, B: ACCENT, mix: this.depot });
      }
    }
  }
  /** faille : bord de dalle ébréché, muret brisé, dessous rocheux de l'île */
  private falaise(pts: Float32Array, ferme: boolean) {
    for (const T of this.troncons(pts, ferme, 0.8)) {
      const muret = (p: Pas) => { const n = bruit2(p.x / 3.1, 0, p.z / 3.1, 91); return p.sol + (n > -0.12 ? 0.75 + 0.2 * h1(Math.round(p.x), Math.round(p.z)) : n > -0.3 ? 0.35 : 0.1); }, dos = { P: T.P.map((p) => ({ ...p, nx: -p.nx, nz: -p.nz })), boucle: T.boucle };
      this.moulure(T, [[(p) => p.sol - 0.1, 0.24], [muret, 0.24], [(p) => muret(p) + 0.06, 0.2], [(p) => muret(p) + 0.07, -0.18]], TAILLE, { ao: (p, y) => 0.6 + 0.4 * lisse(0, 0.8, y - p.sol) });
      this.moulure(dos, [[(p) => p.sol - 0.75, 0.2], [muret, 0.18]], TAILLE, { ao: () => 1 }); this.moulure(dos, [[(p) => p.sol - 0.72, -0.35], [(p) => p.sol - 0.74, 0.2]], TAILLE, { ao: () => 0.6 });
      const nv = 9; this.nappe(T.P.length - 1, nv, (i, j) => { const p = T.P[i], g = j / nv, y = p.sol - 0.7 - 11 * g ** 1.3, n = bruit2(p.x / 2.4, y / 2.4, p.z / 2.4, 95), r = 0.15 + g * 5.5 + g * n * 1.8 - (1 - g) * n * 0.3; return { x: p.x + p.nx * r, y: y - g * n * 2, z: p.z + p.nz * r, u: p.u, v: y, A: ROCHE, B: ACCENT, mix: borne(bruit2(p.x / 1.5, y / 1.5, p.z / 1.5, 97) * 2.2 - 0.9), ao: 0.9 - 0.35 * g, haut: 9, t: 1 - 0.3 * g }; }, (q) => { const p = T.P.reduce((a, b) => (Math.abs(b.x - q.x) + Math.abs(b.z - q.z) < Math.abs(a.x - q.x) + Math.abs(a.z - q.z) ? b : a)); return [-p.nx, -0.5, -p.nz]; }, { ferme: T.boucle });
    }
  }

  // ───────────── sceau incrusté au sol
  private sceau(cx: number, cz: number, R: number, s: Salle) {
    const e = this.d.espace, ok = (x: number, z: number) => e.bil(this.d.champs.T, x, z) < -0.1 && e.bil(this.d.champs.S, x, z) > 0.2 && Math.abs(e.hauteur(x, z) - s.y) < 0.03;
    const anneau = (r0: number, r1: number, A: number, em = 0, t = 1, n = 72, h = 0.02, a0 = 0, a1 = 6.28319) => this.nappe(n, 1, (i, j) => { const g = a0 + ((a1 - a0) * i) / n, r = j ? r1 : r0, x = cx + Math.cos(g) * r, z = cz + Math.sin(g) * r; return ok(x, z) ? { x, y: s.y + h + (this.r ? 0.05 : 0), z, u: g * r1, v: r, A, ao: 1, haut: 9, em, t } : null; }, () => [0, 1, 0], { sol: true });
    const trait = (a: number, r0: number, b: number, r1: number, w: number, A: number, h = 0.024) => { const x0 = cx + Math.cos(a) * r0, z0 = cz + Math.sin(a) * r0, x1 = cx + Math.cos(b) * r1, z1 = cz + Math.sin(b) * r1, L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, n = Math.max(2, Math.ceil(L)); this.nappe(n, 1, (i, j) => { const g = i / n, k = j ? w : -w, x = x0 + (x1 - x0) * g + nx * k, z = z0 + (z1 - z0) * g + nz * k; return ok(x, z) ? { x, y: s.y + h + (this.r ? 0.05 : 0), z, u: g * L, v: k, A, ao: 1, haut: 9 } : null; }, () => [0, 1, 0], { sol: true }); };
    const boss = s.kind === 'boss', nb = boss ? 8 : 6; anneau(R * 0.94, R, METAL); anneau(R * 0.72, R * 0.94, TAILLE, 0, 0.9); anneau(R * 0.7, R * 0.72, METAL, 0, 1, 72, 0.024); anneau(R * 0.3, R * 0.33, METAL, 0, 1, 40, 0.026); anneau(0.01, R * 0.3, ACCENT, 0, 1, 40, 0.02);
    for (let i = 0; i < nb; i++) { const a = (i / nb) * 6.28319; trait(a, R * 0.33, a, R * 0.7, 0.07, METAL); trait(a, R * 0.7, a + (6.28319 / nb) * 3, R * 0.7, 0.055, METAL); if (boss) for (let k = 0; k < 3; k++) trait(a + (k + 1) * (6.28319 / nb / 4), R * 0.76, a + (k + 1.35) * (6.28319 / nb / 4), R * 0.9, 0.09, METAL, 0.026); }
  }

  // ───────────── sortie : un maillage par morceau, lumière cuite dans les sommets
  maillages(c: Cuisson, mat: THREE.Material): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const t of this.tas.values()) {
      const n = t.p.length / 3; if (!t.i.length) continue; const g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), L = new Uint8Array(n * 4), D = new Int8Array(n * 4);
      for (let i = 0; i < n; i++) {
        const x = t.n[i * 3], y = t.n[i * 3 + 1], z = t.n[i * 3 + 2], o = c.eclaire(t.p[i * 3], t.p[i * 3 + 1], t.p[i * 3 + 2], x, y, z); N[i * 4] = x * 127; N[i * 4 + 1] = y * 127; N[i * 4 + 2] = z * 127;
        for (let k = 0; k < 3; k++) { L[i * 4 + k] = Math.min(255, Math.sqrt(o[k] / 8) * 255 + 0.5); D[i * 4 + k] = o[3 + k] * 127; } D[i * 4 + 3] = t.s[i] ? -127 : 127;
      }
      const u8 = (a: number[]) => { const r = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] + 0.5; return r; }, u8n = (a: number[]) => { const r = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) r[i] = a[i] * 255 + 0.5; return r; };
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(t.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(t.uv), 2));
      g.setAttribute('aC', new THREE.BufferAttribute(u8n(t.c), 4, true)); g.setAttribute('aG', new THREE.BufferAttribute(u8(t.g), 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(u8(t.b), 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(L, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(D, 4, true));
      g.setIndex(n > 65535 ? new THREE.BufferAttribute(Uint32Array.from(t.i), 1) : new THREE.BufferAttribute(Uint16Array.from(t.i), 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.name = 'donjon-coque'; out.push(m);
    }
    this.tas.clear(); return out;
  }
}
