// Grilles d'altitude et opérations de relief (hors ligne, Node). Une grille n × n couvre tout le monde, ligne par ligne en z puis x.
export const TAILLE = 6144, DEMI = TAILLE / 2;
export type G = Float32Array;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Bruit de gradient 2D, environ -1..1. */
export function bruit(seed: number) {
  const r = rng(seed), p = new Uint8Array(512), gx = new Float32Array(256), gz = new Float32Array(256);
  const q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gz[i] = Math.sin(a); }
  const n = (x: number, z: number) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, X = xi & 255, Z = zi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = p[p[X] + Z], b = p[p[X + 1] + Z], c = p[p[X] + Z + 1], d = p[p[X + 1] + Z + 1];
    const s = lerp(gx[a] * fx + gz[a] * fz, gx[b] * (fx - 1) + gz[b] * fz, u), t = lerp(gx[c] * fx + gz[c] * (fz - 1), gx[d] * (fx - 1) + gz[d] * (fz - 1), u);
    return lerp(s, t, v) * 1.5;
  };
  const fbm = (x: number, z: number, oct = 4, gain = 0.5) => { let s = 0, a = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n(x, z); t += a; a *= gain; const nx = x * 1.6 + z * 1.2 + 17.3; z = z * 1.6 - x * 1.2 - 9.1; x = nx; } return s / t; };
  const crete = (x: number, z: number, oct = 4) => { let s = 0, a = 1, t = 0, w = 1; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(n(x, z)); s += a * v * v * w; t += a; w = clamp(v * v * 1.4); a *= 0.5; const nx = x * 1.6 + z * 1.2 + 17.3; z = z * 1.6 - x * 1.2 - 9.1; x = nx; } return s / t; };
  return { n, fbm, crete };
}

export const pas = (n: number) => TAILLE / (n - 1);
export const remplir = (n: number, f: (x: number, z: number) => number) => { const g = new Float32Array(n * n), p = pas(n); for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) g[k] = f(i * p - DEMI, j * p - DEMI); return g; };
/** Lecture bilinéaire. */
export const lire = (g: ArrayLike<number>, n: number, x: number, z: number) => {
  const p = pas(n), u = clamp((x + DEMI) / p, 0, n - 1.001), v = clamp((z + DEMI) / p, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
  return lerp(lerp(g[k], g[k + 1], a), lerp(g[k + n], g[k + n + 1], a), b);
};
/** Double la résolution (n → 2n-1) par Catmull-Rom. */
export function doubler(g: G, n: number): G {
  const m = 2 * n - 1, o = new Float32Array(m * m), id = (i: number) => clamp(i, 0, n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[2 * j * m + 2 * i] = g[j * n + i];
  for (let j = 0; j < n; j++) for (let i = 0; i < n - 1; i++) o[2 * j * m + 2 * i + 1] = (-g[j * n + id(i - 1)] + 9 * g[j * n + i] + 9 * g[j * n + i + 1] - g[j * n + id(i + 2)]) / 16;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < m; i++) o[(2 * j + 1) * m + i] = (-o[2 * id(j - 1) * m + i] + 9 * o[2 * j * m + i] + 9 * o[2 * (j + 1) * m + i] - o[2 * id(j + 2) * m + i]) / 16;
  return o;
}
/** Flou en boîte séparable, r en cellules, répété `fois`. */
export function flou(g: G, n: number, r: number, fois = 2): G {
  let a: G = g.slice(); const b = new Float32Array(n * n), w = 2 * r + 1;
  for (let t = 0; t < fois; t++) {
    for (let j = 0; j < n; j++) { let s = 0; const o = j * n; for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { b[o + i] = s / w; s += a[o + Math.min(n - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } }
    for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, n - 1) * n + i]; for (let j = 0; j < n; j++) { a[j * n + i] = s / w; s += b[Math.min(n - 1, j + r + 1) * n + i] - b[Math.max(0, j - r) * n + i]; } }
  }
  return a;
}
export function pente(g: G, n: number): G {
  const o = new Float32Array(n * n), d = 2 * pas(n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = g[i > 0 ? k - 1 : k], b = g[i < n - 1 ? k + 1 : k], c = g[j > 0 ? k - n : k], e = g[j < n - 1 ? k + n : k]; o[k] = Math.hypot(b - a, e - c) / d; }
  return o;
}

/** File de priorité binaire (clé réelle, valeur entière). */
export class Tas {
  k: Float64Array; v: Int32Array; n = 0;
  constructor(cap: number) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); }
  push(key: number, val: number) { let i = this.n++; const { k, v } = this; while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop() { const { k, v } = this, r = v[0], key = k[--this.n], val = v[this.n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= this.n) break; if (c + 1 < this.n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; return r; }
}

/** Incision fluviale (loi de puissance, schéma implicite) : soulève par U, creuse selon l'aire drainée. K = 0 → sol fixe. Donne crêtes et vallées ramifiées. */
export function incision(h: G, n: number, U: G, K: G, pasTemps: number, m = 0.45, limite = 1.2) {
  const N = n * n, ordre = new Int32Array(N), rec = new Int32Array(N), aire = new Float32Array(N), vu = new Uint8Array(N), tas = new Tas(N + 8), r0 = rng(5), alea = Float32Array.from({ length: N }, () => r0() * 3.5);
  const dx = [1, -1, 0, 0, 1, 1, -1, -1], dz = [0, 0, 1, -1, 1, -1, 1, -1];
  for (let t = 0; t < pasTemps; t++) {
    vu.fill(0); let c = 0;
    for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!vu[k]) { vu[k] = 1; rec[k] = k; tas.push(h[k], k); }
    while (tas.n) {
      const k = tas.pop(), i = k % n, j = (k / n) | 0; ordre[c++] = k;
      for (let q = 0; q < 8; q++) { const a = i + dx[q], b = j + dz[q]; if (a < 0 || b < 0 || a >= n || b >= n) continue; const e = b * n + a; if (vu[e]) continue; vu[e] = 1; rec[e] = k; tas.push(Math.max(h[e] + alea[e] * Math.min(1, U[e]), h[k] + 1e-3), e); }
    }
    aire.fill(1);
    for (let q = N - 1; q >= 0; q--) { const k = ordre[q]; if (rec[k] !== k) aire[rec[k]] += aire[k]; }
    for (let q = 0; q < N; q++) {
      const k = ordre[q], r = rec[k]; if (r === k || K[k] <= 0) continue;
      const diag = Math.abs(k - r) !== 1 && Math.abs(k - r) !== n, F = K[k] * aire[k] ** m * (diag ? 0.7071 : 1) * 1;
      const nh = (h[k] + U[k] + F * h[r]) / (1 + F); h[k] = h[r] > h[k] + U[k] ? h[k] + U[k] : nh;
    }
    eboulement(h, n, limite, 1);
  }
  return aire;
}

/** Éboulement : au-delà de la pente limite, la matière glisse vers le voisin le plus bas. */
export function eboulement(h: G, n: number, limite: G | number, iters: number, taux = 0.25) {
  const p = pas(n), d = [1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1], L = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
  const lim = (k: number) => (typeof limite === 'number' ? limite : limite[k]);
  for (let t = 0; t < iters; t++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i; let b = -1, m = 0; const seuil = lim(k) * p;
    for (let q = 0; q < 8; q++) { const e = h[k] - h[k + d[q]] - seuil * L[q]; if (e > m) { m = e; b = k + d[q]; } }
    if (b >= 0) { const v = m * taux; h[k] -= v; h[b] += v; }
  }
}

/** Érosion hydraulique par gouttes. masque 0..1 module l'effet. */
export function gouttes(h: G, n: number, nb: number, masque: G, seed: number, o: { inertie?: number; capacite?: number; erosion?: number; depot?: number; vie?: number; rayon?: number } = {}) {
  const { inertie = 0.08, capacite = 5, erosion = 0.32, depot = 0.28, vie = 48, rayon = 3 } = o, r = rng(seed), p = pas(n);
  const off: number[] = [], poids: number[] = []; let tot = 0;
  for (let j = -rayon; j <= rayon; j++) for (let i = -rayon; i <= rayon; i++) { const w = rayon - Math.hypot(i, j); if (w > 0) { off.push(j * n + i); poids.push(w); tot += w; } }
  for (let i = 0; i < poids.length; i++) poids[i] /= tot;
  const B = rayon + 2;
  for (let g = 0; g < nb; g++) {
    let x = B + r() * (n - 2 * B - 1), z = B + r() * (n - 2 * B - 1), dx = 0, dz = 0, v = 1, eau = 1, sed = 0;
    if (r() > masque[(z | 0) * n + (x | 0)]) continue;
    for (let t = 0; t < vie; t++) {
      const i = x | 0, j = z | 0, k = j * n + i, u = x - i, w = z - j, a = h[k], b = h[k + 1], c = h[k + n], d = h[k + n + 1];
      const gx = (b - a) * (1 - w) + (d - c) * w, gz = (c - a) * (1 - u) + (d - b) * u, h0 = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w;
      dx = dx * inertie - gx * (1 - inertie); dz = dz * inertie - gz * (1 - inertie); const l = Math.hypot(dx, dz); if (l < 1e-6) break; dx /= l; dz /= l; x += dx; z += dz;
      if (x < B || z < B || x > n - B - 1 || z > n - B - 1) break;
      const I = x | 0, J = z | 0, q = J * n + I, U = x - I, W = z - J, h1 = h[q] * (1 - U) * (1 - W) + h[q + 1] * U * (1 - W) + h[q + n] * (1 - U) * W + h[q + n + 1] * U * W, dh = h1 - h0;
      const cap = Math.max(-dh / p, 0.01) * v * eau * capacite, mk = masque[k];
      if (sed > cap || dh > 0) { const s = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depot; sed -= s; h[k] += s * (1 - u) * (1 - w); h[k + 1] += s * u * (1 - w); h[k + n] += s * (1 - u) * w; h[k + n + 1] += s * u * w; }
      else { const s = Math.min((cap - sed) * erosion, -dh) * mk; for (let e = 0; e < off.length; e++) h[k + off[e]] -= s * poids[e]; sed += s; }
      v = Math.sqrt(Math.max(0.01, v * v - dh / p * 2)); eau *= 0.985;
    }
  }
}

/** Distance (m) à des segments [ax, az, bx, bz], bornée à R, par balayage local. */
export function distanceSegments(n: number, segs: [number, number, number, number][], R: number): G {
  const o = new Float32Array(n * n).fill(R), p = pas(n);
  for (const [ax, az, bx, bz] of segs) {
    const i0 = clamp(Math.floor((Math.min(ax, bx) - R + DEMI) / p), 0, n - 1), i1 = clamp(Math.ceil((Math.max(ax, bx) + R + DEMI) / p), 0, n - 1), j0 = clamp(Math.floor((Math.min(az, bz) - R + DEMI) / p), 0, n - 1), j1 = clamp(Math.ceil((Math.max(az, bz) + R + DEMI) / p), 0, n - 1);
    const ux = bx - ax, uz = bz - az, L = ux * ux + uz * uz || 1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * p - DEMI - ax, z = j * p - DEMI - az, t = clamp((x * ux + z * uz) / L), d = Math.hypot(x - ux * t, z - uz * t); if (d < o[j * n + i]) o[j * n + i] = d; }
  }
  return o;
}
