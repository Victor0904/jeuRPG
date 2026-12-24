// Recherche de chemin du robot joueur : monde (cases de 12 m, routes favorisées), donjon entier (1 m), et proche terrain (1 m, sondé à la demande).
import type { Sim } from '../sim/sim';
import type { Vec3 } from '../sim/types';
import type { DungeonData, WorldData } from '../world/types';

export interface Pt { x: number; z: number }

/** A* sur une grille w × h, huit voisins. cout(vers, de, diagonale) = coût du pas, Infinity = interdit. Chemin d'index, départ compris, ou null. */
export class Grille {
  private g: Float32Array; private de: Int32Array; private vu: Uint32Array; private tour = 0;
  private tas: number[] = []; private f: number[] = [];
  constructor(readonly w: number, readonly h: number) { const n = w * h; this.g = new Float32Array(n); this.de = new Int32Array(n); this.vu = new Uint32Array(n); }
  private pousse(k: number, f: number) {
    const T = this.tas, F = this.f; let i = T.length; T.push(k); F.push(f);
    while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; T[i] = T[p]; F[i] = F[p]; i = p; }
    T[i] = k; F[i] = f;
  }
  private tire(): number {
    const T = this.tas, F = this.f, r = T[0], k = T.pop()!, f = F.pop()!, n = T.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; T[i] = T[c]; F[i] = F[c]; i = c; } T[i] = k; F[i] = f; }
    return r;
  }
  chemin(a: number, b: number, cout: (vers: number, de: number, diag: boolean) => number): number[] | null {
    const { w, h, g, de, vu } = this, t = ++this.tour * 2, bx = b % w, by = (b / w) | 0;                // vu = t : ouvert, t + 1 : fermé
    const H = (k: number) => { const x = Math.abs((k % w) - bx), y = Math.abs(((k / w) | 0) - by); return Math.max(x, y) + 0.414 * Math.min(x, y); };
    this.tas.length = this.f.length = 0; g[a] = 0; de[a] = -1; vu[a] = t; this.pousse(a, H(a));
    while (this.tas.length) {
      const k = this.tire(); if (vu[k] === t + 1) continue; vu[k] = t + 1;
      if (k === b) { const o: number[] = []; for (let q = b; q >= 0; q = de[q]) o.push(q); return o.reverse(); }
      const x = k % w, y = (k / w) | 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if ((!i && !j) || x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue;
        const q = k + j * w + i; if (vu[q] === t + 1) continue;
        const c = cout(q, k, !!(i && j)); if (c === Infinity) continue;
        const n = g[k] + c; if (vu[q] === t && n >= g[q]) continue;
        g[q] = n; de[q] = k; vu[q] = t; this.pousse(q, n + H(q));
      }
    }
    return null;
  }
  /** après un chemin() sans but (b = -1) : coût pour atteindre k, Infinity si hors d'atteinte */
  coutDe(k: number) { return k >= 0 && this.vu[k] === this.tour * 2 + 1 ? this.g[k] : Infinity; }
}

// ───────────── Monde
const PAS = 12;
/** Résumé du monde pour voyager : un point praticable par case (posé sur la route s'il y en a une), pente et eau. */
export class CarteMonde {
  readonly n: number; private x: Float32Array; private z: Float32Array; private y: Float32Array;
  /** surcoût de la case : 0 = route, 1 = pré, plus = pente ou ville hors des rues ; Infinity = falaise */
  private c: Float32Array; private eau: Uint8Array; private ville: Uint8Array; private G: Grille;
  constructor(private w: WorldData) {
    const n = (this.n = Math.floor(w.size / PAS)), D = w.size / 2, N = n * n, o = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]];
    this.G = new Grille(n, n); this.x = new Float32Array(N); this.z = new Float32Array(N); this.y = new Float32Array(N); this.c = new Float32Array(N).fill(1); this.eau = new Uint8Array(N); this.ville = new Uint8Array(N);
    const bord = new Float32Array(N).fill(1e9);
    for (const r of w.roads) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / 3));
      for (let q = 0; q <= m; q++) { const x = ax + ((bx - ax) * q) / m, z = az + ((bz - az) * q) / m, k = this.at(x, z), d = Math.hypot(x - this.cx(k), z - this.cz(k)); if (d < bord[k]) { bord[k] = d; this.x[k] = x; this.z[k] = z; this.c[k] = 0; } }
    }
    for (let k = 0; k < N; k++) {
      if (this.c[k]) { this.x[k] = this.cx(k); this.z[k] = this.cz(k); }
      const x = this.x[k], z = this.z[k], y = (this.y[k] = w.heightAt(x, z));
      if (!this.c[k]) { this.eau[k] = w.waterAt(x, z) - y > 1.2 ? 1 : 0; continue; }
      let e = 0; for (const [i, j] of o) e = Math.max(e, w.waterAt(x + i, z + j) - w.heightAt(x + i, z + j)); this.eau[k] = e > 1.2 ? 1 : 0;
      const p = Math.hypot(w.heightAt(x + 4, z) - w.heightAt(x - 4, z), w.heightAt(x, z + 4) - w.heightAt(x, z - 4)) / 8;
      this.c[k] = p > 1 || Math.abs(x) > D - 30 || Math.abs(z) > D - 30 ? Infinity : p > 0.55 ? 1 + (p - 0.55) * 12 : 1;
    }
    // en ville, on suit les rues : les maisons ne sont pas dans cette grille
    for (const p of w.pois) if (p.kind === 'village' || p.kind === 'capitale') { const R = p.r + 6; for (let z = p.z - R; z <= p.z + R; z += PAS) for (let x = p.x - R; x <= p.x + R; x += PAS) { const k = this.at(x, z); if (Math.hypot(x - p.x, z - p.z) >= R) continue; this.ville[k] = 1; if (this.c[k]) this.c[k] += 5; } }
  }
  private at(x: number, z: number) { const n = this.n, D = this.w.size / 2, i = Math.min(n - 1, Math.max(0, Math.floor((x + D) / PAS))), j = Math.min(n - 1, Math.max(0, Math.floor((z + D) / PAS))); return j * n + i; }
  private cx(k: number) { return ((k % this.n) + 0.5) * PAS - this.w.size / 2; }
  private cz(k: number) { return (Math.floor(k / this.n) + 0.5) * PAS - this.w.size / 2; }
  /** evite : cases à fuir (endroits où le robot est resté coincé) */
  chemin(a: Pt, b: Pt, evite?: ReadonlySet<number>): Pt[] {
    const { x, y, z, c, eau } = this, ka = this.at(a.x, a.z), kb = this.at(b.x, b.z);
    const l = ka === kb ? [ka] : this.G.chemin(ka, kb, (q, k) => {
      const d = Math.hypot(x[q] - x[k], z[q] - z[k]), pente = Math.abs(y[q] - y[k]) / Math.max(d, 4);
      if (q !== kb && (c[q] === Infinity || (pente > 0.95 && c[q] + c[k] > 0))) return Infinity;
      if (q !== kb && c[q] + c[k] > 0 && this.abrupt(k, q)) return Infinity;
      if (this.ville[q] && this.ville[k] && y[q] - y[k] > 0.6 && this.mur(k, q, d)) return Infinity;
      return Math.max((d / PAS) * (1 + 0.35 * Math.min(12, Math.max(c[q], c[k])) + (eau[q] && c[q] ? 5 : 0) + (pente > 0.6 ? 2 : 0)) + (evite?.has(q) ? 25 : 0), 0.05);
    });
    const o: Pt[] = (l ?? []).slice(1, -1).map((k) => ({ x: x[k], z: z[k] }));
    o.push({ x: b.x, z: b.z });
    return o;
  }
  /** en ville, un quai ou une terrasse à monter sans rampe entre deux cases */
  private mur(k: number, q: number, d: number) {
    const { x, z, w } = this, n = Math.ceil(d / 0.6); let y = this.y[k];
    for (let i = 1; i <= n; i++) { const h = w.heightAt(x[k] + ((x[q] - x[k]) * i) / n, z[k] + ((z[q] - z[k]) * i) / n); if (h - y > 0.75) return true; y = h; }
    return false;
  }
  private bords = new Int8Array(0);
  /** entre deux cases voisines, un talus trop raide pour être monté, ou un à-pic */
  private abrupt(k: number, q: number) {
    if (!this.bords.length) this.bords = new Int8Array(this.x.length * 9).fill(-1);
    const { x, z, w, n } = this, i = k * 9 + ((q % n) - (k % n) + 1) * 3 + (Math.floor(q / n) - Math.floor(k / n) + 1);
    if (this.bords[i] < 0) {
      const d = Math.hypot(x[q] - x[k], z[q] - z[k]), m = Math.max(1, Math.round(d / 2)), l = d / m; let y = this.y[k], r = 0;
      for (let j = 1; j <= m && !r; j++) { const h = w.heightAt(x[k] + ((x[q] - x[k]) * j) / m, z[k] + ((z[q] - z[k]) * j) / m); if (h - y > 1.05 * l + 0.2 || y - h > 2.2 * l + 1) r = 1; y = h; }
      this.bords[i] = r;
    }
    return this.bords[i] === 1;
  }
  caseDe(p: Pt) { return this.at(p.x, p.z); }
}
const cartes = new WeakMap<WorldData, CarteMonde>();
export const carteDe = (w: WorldData): CarteMonde => { let c = cartes.get(w); if (!c) cartes.set(w, (c = new CarteMonde(w))); return c; };

/** Garde les seuls points où le chemin tourne vraiment : une ligne droite libre remplace un escalier de cases. */
function tendre(l: number[], w: number, libre: (k: number, de: number) => boolean): number[] {
  if (l.length < 3) return l;
  const droit = (a: number, b: number) => {
    const ax = a % w, ay = (a / w) | 0, dx = (b % w) - ax, dy = ((b / w) | 0) - ay, m = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
    for (let i = 1, d = a; i <= m; i++) { const k = Math.round(ay + (dy * i) / m) * w + Math.round(ax + (dx * i) / m); if (!libre(k, d)) return false; d = k; }
    return true;
  };
  const o = [l[0]]; let i = 0;
  while (i < l.length - 1) { let j = Math.min(l.length - 1, i + 24); while (j > i + 1 && !droit(l[i], l[j])) j--; o.push(l[j]); i = j; }
  return o;
}

// ───────────── Donjon
export class CarteDonjon {
  /** 0 = mur ou obstacle, 1 = libre, 2 = frôle un obstacle, 10 + i = seuil de la porte i */
  private s: Uint8Array; private y: Float32Array; private G: Grille;
  constructor(private d: DungeonData) {
    const { w, h, ox, oz, cell, grid } = d, p: Vec3 = { x: 0, y: 0, z: 0 };
    this.G = new Grille(w, h); this.s = new Uint8Array(w * h); this.y = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) {
      if (grid[k] !== 1 && grid[k] !== 2) continue;
      const x = ox + ((k % w) + 0.5) * cell, z = oz + (Math.floor(k / w) + 0.5) * cell; this.y[k] = d.heightAt(x, z);
      const i = d.doors.findIndex((q) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z; return Math.abs(dx * c - dz * s) < q.w / 2 && Math.abs(dx * s + dz * c) < 1.6; });
      if (i >= 0) { this.s[k] = 10 + i; continue; }
      p.x = x; p.z = z; p.y = this.y[k]; d.collide(p, 0.45, 1.8);
      const e = Math.hypot(p.x - x, p.z - z); if (e > 0.35) continue;
      p.x = x; p.z = z; d.collide(p, 0.9, 1.8); this.s[k] = Math.hypot(p.x - x, p.z - z) > 0.15 ? 2 : 1;
    }
    // les poches isolées entre deux décors ne mènent nulle part : on ne garde que ce qui communique avec l'entrée, portes ouvertes
    const vu = new Uint8Array(w * h), pile = [this.at(d.entry)]; vu[pile[0]] = 1;
    for (let k = pile.pop(); k !== undefined; k = pile.pop()) for (const q of [k - 1, k + 1, k - w, k + w]) if (this.s[q] && !vu[q] && Math.abs(this.y[q] - this.y[k]) <= 1.05) { vu[q] = 1; pile.push(q); }
    for (let k = 0; k < w * h; k++) if (!vu[k]) this.s[k] = 0;
  }
  private at(p: Pt): number {                                             // case libre la plus proche, jamais le seuil d'une porte fermée : on n'en sort pas
    const { w, h, ox, oz, cell, doors, openDoors } = this.d, bon = (v: number) => v > 0 && (v < 10 || !!openDoors?.has(doors[v - 10].id)), i0 = Math.floor((p.x - ox) / cell), j0 = Math.floor((p.z - oz) / cell); let best = -1, bd = 1e9;
    for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) if (i >= 0 && j >= 0 && i < w && j < h && bon(this.s[j * w + i])) { const e = Math.hypot(i - i0, j - j0); if (e < bd) { bd = e; best = j * w + i; } }
    return best;
  }
  private bords = new Int8Array(0);
  /** au ras d'un obstacle, le héros passe-t-il vraiment d'une case à sa voisine ? On le fait glisser de l'une à l'autre. */
  private franchit(k: number, q: number): boolean {
    const { w, ox, oz, cell } = this.d; if (!this.bords.length) this.bords = new Int8Array(this.s.length * 9).fill(-1);
    const i = k * 9 + ((q % w) - (k % w) + 1) * 3 + Math.floor(q / w) - Math.floor(k / w) + 1;
    if (this.bords[i] < 0) {
      const x = ox + ((q % w) + 0.5) * cell, z = oz + (Math.floor(q / w) + 0.5) * cell, p: Vec3 = { x: ox + ((k % w) + 0.5) * cell, y: this.y[k], z: oz + (Math.floor(k / w) + 0.5) * cell }; this.d.collide(p, 0.42, 1.8);
      for (let n = 0; n < 10; n++) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, v = Math.min(0.2, d); p.x += (dx / d) * v; p.z += (dz / d) * v; this.d.collide(p, 0.42, 1.8); }
      this.bords[i] = Math.hypot(p.x - x, p.z - z) < 0.45 ? 1 : 0;
    }
    return this.bords[i] === 1;
  }
  private cherche(a: number, b: number) {
    const { w, openDoors, doors } = this.d, S = this.s, Y = this.y, close = doors.map((q) => !openDoors?.has(q.id));
    const passe = (k: number) => S[k] > 0 && (S[k] < 10 || !close[S[k] - 10]);
    const l = this.G.chemin(a, b, (q, k, diag) => {
      if (!passe(q) || Math.abs(Y[q] - Y[k]) > (diag ? 1.5 : 1.05)) return Infinity;
      if (diag && (!passe(Math.floor(q / w) * w + (k % w)) || !passe(Math.floor(k / w) * w + (q % w)))) return Infinity;
      if ((S[q] === 2 || S[k] === 2) && S[q] < 10 && S[k] < 10 && !this.franchit(k, q)) return Infinity;
      return (diag ? 1.414 : 1) * (S[q] === 2 ? 1.8 : 1);
    });
    return l && tendre(l, w, (k, d) => (S[k] === 1 || (S[k] >= 10 && !close[S[k] - 10])) && Math.abs(Y[k] - Y[d]) <= 1.05);
  }
  /** Chemin par les portes ouvertes, départ non compris ; null si le but est hors d'atteinte. */
  chemin(a: Pt, b: Pt): Pt[] | null {
    const { w, ox, oz, cell } = this.d, ka = this.at(a), kb = this.at(b);
    return ka < 0 || kb < 0 ? null : this.cherche(ka, kb)?.slice(1).map((k) => ({ x: ox + ((k % w) + 0.5) * cell, z: oz + (Math.floor(k / w) + 0.5) * cell })) ?? null;
  }
  /** Longueurs des chemins depuis a (Infinity = derrière une porte fermée). À lire avant le prochain appel. */
  distances(a: Pt): (p: Pt) => number { const k = this.at(a); if (k >= 0) this.cherche(k, -1); return (p) => (k < 0 ? Infinity : this.G.coutDe(this.at(p))); }
}

// ───────────── Proche terrain : une fenêtre de 220 m sondée tous les mètres, à la demande, avec les collisions réelles. Sert en ville et pour se dégager.
const R = 110, W = R * 2 + 1, proche = new Grille(W, W), sonde = new Int8Array(W * W), pente = new Int8Array(W * W), haut = new Float32Array(W * W), Q: Vec3 = { x: 0, y: 0, z: 0 };
export function cheminProche(sim: Sim, but: Pt): Pt[] | null {
  const p = sim.player.pos, sp = sim.space, x0 = p.x, z0 = p.z, d = Math.hypot(but.x - x0, but.z - z0), k = d > R - 3 ? (R - 3) / d : 1;
  const gx = Math.round((but.x - x0) * k), gz = Math.round((but.z - z0) * k), I = (i: number, j: number) => (j + R) * W + i + R;
  sonde.fill(-1); pente.fill(-1);
  const libre = (q: number) => {
    if (sonde[q] >= 0) return sonde[q] > 0;
    const x = x0 + (q % W) - R, z = z0 + Math.floor(q / W) - R; Q.x = x; Q.z = z; Q.y = haut[q] = sp.heightAt(x, z);
    sp.collide(Q, 0.45, 1.8);
    return (sonde[q] = Math.hypot(Q.x - x, Q.z - z) > 0.3 ? 0 : sp.waterAt(x, z) - haut[q] < 1.15 ? 1 : 2) > 0;     // 2 = eau profonde : on y nage, à contrecœur
  };
  // le héros enjambe 0,6 m ; au-delà il faut une vraie pente, pas un mur ; descendre d'un quai est permis
  // au-delà de 48° on glisse vers le bas : on peut en descendre, pas y monter ni la longer
  const glisse = (q: number) => {
    if (pente[q] < 0) { const x = x0 + (q % W) - R, z = z0 + Math.floor(q / W) - R, u = (sp.heightAt(x + 0.45, z) - sp.heightAt(x - 0.45, z)) / 0.9, v = (sp.heightAt(x, z + 0.45) - sp.heightAt(x, z - 0.45)) / 0.9, g = Math.hypot(u, v); pente[q] = g > 1.05 && g < 12 && sp.heightAt(x + (u / g) * 0.45, z + (v / g) * 0.45) - haut[q] > 0.24 ? 1 : 0; }
    return pente[q] === 1;
  };
  const monte = (q: number, k2: number) => {
    const e = haut[q] - haut[k2]; if (e > -0.3 && glisse(q)) return false; if (e <= 0.6) return e > -4; if (e > 1.5) return false;
    const m = sp.heightAt(x0 + ((q % W) + (k2 % W)) / 2 - R, z0 + (Math.floor(q / W) + Math.floor(k2 / W)) / 2 - R); return m - haut[k2] < 0.8 && haut[q] - m < 0.8;
  };
  let b = -1, bd = 1e9;                                                  // le but peut être dans un étal : on vise la case libre la plus proche
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const u = gx + i, v = gz + j; if (Math.abs(u) > R || Math.abs(v) > R || Math.hypot(i, j) >= bd) continue; if (libre(I(u, v))) { bd = Math.hypot(i, j); b = I(u, v); } }
  if (b < 0) return null;
  const a = I(0, 0); libre(a); sonde[a] = 1; haut[a] = Math.min(haut[a], p.y);      // au pied d'un ponton, le sol sondé est celui du ponton : c'est le héros qui dit d'où l'on part
  const l = proche.chemin(a, b, (q, k2, diag) => {
    if (!libre(q) || !monte(q, k2)) return Infinity;
    if (diag && (!libre(Math.floor(q / W) * W + (k2 % W)) || !libre(Math.floor(k2 / W) * W + (q % W)))) return Infinity;
    return (diag ? 1.414 : 1) * (sonde[q] === 2 ? 5 : 1);
  });
  return l && tendre(l, W, (q, k2) => libre(q) && sonde[q] === 1 && monte(q, k2)).slice(1).map((q) => ({ x: x0 + (q % W) - R, z: z0 + Math.floor(q / W) - R }));
}
