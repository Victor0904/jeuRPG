// Carte des eaux tirée de world.waterAt : niveau, distance à l'eau, courant, lave et vase. Calcul pur, sans three : testable dans Node.
import type { WorldData } from '../../world/types';

/** points par côté : la grille d'eau du monde si elle existe, sinon 6 m */
export const cadrage = (w: WorldData) => w.nw ?? 1025;

export interface Eaux {
  /** RG32F : niveau de l'eau la plus proche (défini partout), distance à l'eau en m (0 = dans l'eau, 99 = trop loin ou terrain plus bas) */
  niveau: Float32Array;
  /** RGBA8 : courant x, courant z (128 = nul), lave, lit (255 = plan d'eau ou milieu de la rivière, 0 = hors du lit) */
  nature: Uint8Array;
  /** niveau là où il y a de l'eau visible, sinon NaN : sert aux bornes du quadtree */
  visible: Float32Array;
  /** plan d'eau calme (lac, mer) le plus proche d'un point : niveau et distance ; distance infinie s'il n'y en a pas */
  calme(x: number, z: number, out: { y: number; d: number }): void;
}

export function cartographier(w: WorldData): Eaux {
  const n = cadrage(w);
  const pas = w.size / (n - 1), D = w.size / 2, N = n * n, brut = new Float32Array(N), pres = new Int32Array(N).fill(-1);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const y = w.waterAt(i * pas - D, j * pas - D); brut[k] = y; if (y > -1e8) pres[k] = k; }
  // eau la plus proche de chaque point : deux balayages
  const d2 = (k: number, p: number) => { const a = (k % n) - (p % n), b = ((k / n) | 0) - ((p / n) | 0); return a * a + b * b; };
  const essai = (k: number, v: number) => { const p = pres[v]; if (p >= 0 && (pres[k] < 0 || d2(k, p) < d2(k, pres[k]))) pres[k] = p; };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (brut[k] > -1e8) continue;
    if (i) essai(k, k - 1); if (j) { essai(k, k - n); if (i) essai(k, k - n - 1); if (i < n - 1) essai(k, k - n + 1); }
  }
  for (let j = n - 1, k = N - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--, k--) {
    if (brut[k] > -1e8) continue;
    if (i < n - 1) essai(k, k + 1); if (j < n - 1) { essai(k, k + n); if (i < n - 1) essai(k, k + n + 1); if (i) essai(k, k + n - 1); }
  }
  const niveau = new Float32Array(N * 2), nature = new Uint8Array(N * 4), visible = new Float32Array(N), plat = new Uint8Array(N);
  const sol = (i: number, j: number) => { const s = (w.n - 1) / (n - 1), a = Math.round(i * s), b = Math.round(j * s); return w.heights[b * w.n + a]; };
  const niv = (i: number, j: number) => { const p = pres[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]; return p < 0 ? -1e3 : brut[p]; };
  const s2 = (w.n2 - 1) / (n - 1);
  // lit des rivières : la nappe rentre sous terre à quelques mètres de l'axe, elle ne flotte pas à côté d'une falaise
  const vitesse = (pente: number) => pente > 1e-4 ? Math.min(1, 0.22 + Math.sqrt(pente) * 1.5) : 0, axe = new Float32Array(N).fill(1e9), cx = new Float32Array(N), cz = new Float32Array(N);
  const lit = new Uint8Array(N).fill(w.rivers ? 0 : 255), pareil = (k: number, q: number) => brut[q] < -1e8 || Math.abs(brut[q] - brut[k]) < 0.05;
  if (w.rivers) {
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i; if (brut[k] < -1e8 || !(pareil(k, k - 1) && pareil(k, k + 1) && pareil(k, k - n) && pareil(k, k + n))) continue;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = k + b * n + a; if (q >= 0 && q < N && Math.abs(niv(i + a, j + b) - brut[k]) < 0.3) lit[q] = 255; }
    }
    for (const { pts } of [...w.rivers, ...(w.lava ?? [])]) for (let s = 1; s < pts.length; s++) {
      const [ax, az, , la] = pts[s - 1], [bx, bz, , lb] = pts[s], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1, m = Math.max(la, lb) / 2 + 14;
      const p0 = pts[Math.max(0, s - 2)], p1 = pts[Math.min(pts.length - 1, s + 1)], v = vitesse((p0[2] - p1[2]) / (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1)) / Math.sqrt(l2);
      for (let j = Math.max(0, Math.ceil((Math.min(az, bz) - m + D) / pas)); j <= Math.min(n - 1, (Math.max(az, bz) + m + D) / pas); j++) for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - m + D) / pas)); i <= Math.min(n - 1, (Math.max(ax, bx) + m + D) / pas); i++) {
        const x = i * pas - D, z = j * pas - D, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2)), d = Math.hypot(x - ax - ex * t, z - az - ez * t) - (la + (lb - la) * t) / 2, k = j * n + i;
        lit[k] = Math.max(lit[k], 255 * Math.min(1, Math.max(0, (7 - d) / 7))); if (d < axe[k]) { axe[k] = d; cx[k] = ex * v; cz[k] = ez * v; }
      }
    }
  }
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const p = pres[k], y = p < 0 ? -1e3 : brut[p], h = sol(i, j), dedans = p === k; let d = p < 0 ? 99 : Math.min(99, Math.sqrt(d2(k, p)) * pas);
    if (!dedans && h < y - 0.05) d = 99;         // hors de l'eau et plus bas qu'elle : la nappe s'arrête ici
    niveau[2 * k] = y; niveau[2 * k + 1] = d; visible[k] = d < 1.5 * pas && h < y + 6 ? y : NaN;
    if (d > 24 && d < 99) continue;
    // courant : tracé des rivières, sinon pente du niveau sur 24 m
    const r = 2, gx = (niv(i - r, j) - niv(i + r, j)) / (2 * r * pas), gz = (niv(i, j - r) - niv(i, j + r)) / (2 * r * pas), g = Math.hypot(gx, gz);
    if (!w.rivers && g > 1e-4) { cx[k] = gx * vitesse(g) / g; cz[k] = gz * vitesse(g) / g; }
    if (dedans && g < 1e-4) plat[k] = 1;
    const q = (Math.round(j * s2) * w.n2 + Math.round(i * s2)) * 4;
    nature[4 * k] = 128 + 127 * cx[k]; nature[4 * k + 1] = 128 + 127 * cz[k]; nature[4 * k + 2] = w.splatB[q + 1] > 110 ? 255 : 0; nature[4 * k + 3] = lit[k];
  }
  // plans d'eau calmes, à 48 m près : grille grossière puis même balayage
  const c = 129, calmes = new Float32Array(c * c).fill(NaN), saut = (n - 1) / (c - 1), src = new Int32Array(c * c).fill(-1);
  for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
    let nb = 0, y = 0; const m = saut >> 1;
    for (let b = -m; b <= m; b += 2) for (let a = -m; a <= m; a += 2) { const u = i * saut + a, v = j * saut + b; if (u < 0 || v < 0 || u >= n || v >= n) continue; const k = v * n + u; if (plat[k] && nature[4 * k + 2] === 0) { nb++; y = brut[k]; } }
    if (nb >= 4) { calmes[j * c + i] = y; src[j * c + i] = j * c + i; }
  }
  return {
    niveau, nature, visible,
    calme(x, z, out) {
      const u = (x + D) / w.size * (c - 1), v = (z + D) / w.size * (c - 1); let best = 1e9; out.d = Infinity;
      const r = 9, i0 = Math.max(0, Math.round(u) - r), i1 = Math.min(c - 1, Math.round(u) + r), j0 = Math.max(0, Math.round(v) - r), j1 = Math.min(c - 1, Math.round(v) + r);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (src[j * c + i] >= 0) { const q = (i - u) ** 2 + (j - v) ** 2; if (q < best) { best = q; out.y = calmes[j * c + i]; out.d = Math.sqrt(q) * w.size / (c - 1); } }
    },
  };
}
