// Peint les trois textures des effets : node src/view/vfx/outils/textures.mjs [planche.png]
//   grains.webp  8 × 8 cases de 256 px : particules      sceaux.webp  4 × 4 cases de 512 px : marques au sol
//   bruits.webp  512 px, raccordable : nuage, veines, coups de brosse
// Canaux des deux premières : R = couverture, G = ton peint (0 ombre, 1 lumière), B = ordre de disparition (0 s'efface d'abord).
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, lis = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, cos = Math.cos, sin = Math.sin, hyp = Math.hypot, abs = Math.abs;

// ───────────── Bruits. `p` = période en cases (0 = infinie), pour les textures raccordables
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const m_ = (a, p) => (p ? ((a % p) + p) % p : a);
const bruit = (x, y, s = 0, px = 0, py = px) => {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = m_(i, px), b = m_(i + 1, px), c = m_(j, py), d = m_(j + 1, py); return mix(mix(h2(a, c, s), h2(b, c, s), u), mix(h2(a, d, s), h2(b, d, s), u), v);
};
const fbm = (x, y, s = 0, o = 4, px = 0, py = px) => { let r = 0, a = 0.5, t = 0; for (let k = 0; k < o; k++) { r += a * bruit(x, y, s + k * 17, px, py); t += a; a *= 0.5; x *= 2; y *= 2; px *= 2; py *= 2; } return r / t; };
/** Voronoï : [distance au plus proche, écart au second] */
const cellules = (x, y, s, p) => { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const cx = m_(i + u, p), cy = m_(j + v, p), d = hyp(i + u + 0.15 + 0.7 * h2(cx, cy, s) - x, j + v + 0.15 + 0.7 * h2(cx, cy, s + 9) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b - a]; };
let graine = 5; const al = () => { graine = (Math.imul(graine, 48271) >>> 0) % 2147483647; return graine / 2147483647; };

// ───────────── Peinture
/** Filtre de Kuwahara : chaque point prend la moyenne du quart de voisinage le plus uni. Un bruit devient une touche de pinceau. */
function brosse(src, n, r) {
  const out = new Float32Array(n * n), S = new Float64Array((n + 1) * (n + 1)), Q = new Float64Array((n + 1) * (n + 1));
  for (let y = 0; y < n; y++) for (let x = 0, a = 0, b = 0; x < n; x++) { const v = src[y * n + x]; a += v; b += v * v; S[(y + 1) * (n + 1) + x + 1] = S[y * (n + 1) + x + 1] + a; Q[(y + 1) * (n + 1) + x + 1] = Q[y * (n + 1) + x + 1] + b; }
  const som = (T, x0, y0, x1, y1) => T[y1 * (n + 1) + x1] - T[y0 * (n + 1) + x1] - T[y1 * (n + 1) + x0] + T[y0 * (n + 1) + x0];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let bv = 1e9, bm = 0;
    for (let q = 0; q < 4; q++) { const x0 = Math.max(0, q & 1 ? x : x - r), x1 = Math.min(n, q & 1 ? x + r + 1 : x + 1), y0 = Math.max(0, q & 2 ? y : y - r), y1 = Math.min(n, q & 2 ? y + r + 1 : y + 1), k = (x1 - x0) * (y1 - y0), m = som(S, x0, y0, x1, y1) / k, v = som(Q, x0, y0, x1, y1) / k - m * m; if (v < bv) { bv = v; bm = m; } }
    out[y * n + x] = bm;
  }
  return out;
}
class Planche {
  constructor(cote, cases) { this.N = cote; this.n = cote / cases; this.k = cases; this.d = new Uint8Array(cote * cote * 3); }
  /** f(x, y) → [couverture, ton, disparition], x et y de -1 à 1, y vers le haut */
  peindre(i, f, touche = 3) {
    const n = this.n, C = new Float32Array(n * n), T = new Float32Array(n * n), D = new Float32Array(n * n);
    for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q++) { const [c, t, d] = f((x + 0.5) / n * 2 - 1, 1 - (y + 0.5) / n * 2); C[q] = c; T[q] = t; D[q] = d; }
    const t2 = touche ? brosse(T, n, touche) : T, X = (i % this.k) * n, Y = Math.floor(i / this.k) * n;
    for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q++) { const b = Math.min(x, y, n - 1 - x, n - 1 - y), o = ((Y + y) * this.N + X + x) * 3; this.d[o] = clamp(C[q]) * clamp((b - 2) / 5) * 255; this.d[o + 1] = clamp(t2[q]) * 255; this.d[o + 2] = clamp(D[q]) * 255; }
  }
  /** dessin vectoriel (repère -100..100, y vers le bas) : gris = ton, opacité = couverture ; bords et tons repris au pinceau */
  async dessiner(i, corps, o = {}) {
    const n = this.n, g = 2, m = n * g, { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${m}" height="${m}" viewBox="-104 -104 208 208" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${corps}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const s = i * 31 + 7, u = o.usure ?? 0.25, tr = o.tremble ?? 0.006;
    this.peindre(i, (x, y) => {
      const wx = x + (fbm(x * 9, y * 9, s, 3) - 0.5) * tr * 4, wy = y + (fbm(x * 9 + 50, y * 9, s, 3) - 0.5) * tr * 4; let A = 0, L = 0;
      for (let a = 0; a < 4; a++) { const px = Math.round((wx * 0.5 + 0.5) * m - 0.5 + (a & 1) - 0.5), py = Math.round((0.5 - wy * 0.5) * m - 0.5 + (a >> 1) - 0.5); if (px < 0 || py < 0 || px >= m || py >= m) continue; const q = (py * m + px) * 4, al_ = data[q + 3] / 255; A += al_ / 4; L += (data[q] / 255) * al_ / 4; }
      const f = fbm(x * 5, y * 5, s + 3, 4), gr = fbm(x * 26, y * 26, s + 5, 2);
      return [A * (1 - u * lis(0.52, 0.72, gr)), clamp((A > 0 ? L / A : 0) * (0.78 + 0.5 * (f - 0.3))), o.ordre ? o.ordre(x, y, f) : f * 1.5 - 0.25];
    }, o.touche ?? 1);
  }
  async ecrire(nom) { const f = path.join(ICI, nom), r = await sharp(this.d, { raw: { width: this.N, height: this.N, channels: 3 } }).webp({ nearLossless: true, quality: 60, effort: 5 }).toFile(f); console.log(nom, (r.size / 1024).toFixed(0) + ' Ko'); }
}
const quant = (v, n) => { const q = v * n, i = Math.floor(q); return (i + lis(0.35, 0.65, q - i)) / n; };

// ───────────── Formes peintes par calcul
const lueur = (k) => (x, y) => { const r = hyp(x, y); return [Math.exp(-r * r * k) * (1 - lis(0.7, 0.98, r)), 1 - r, 1 - r * 0.8]; };
const fumee = (s) => {
  // bouffées rondes fondues les unes dans les autres : volumes doux, bord effiloché, lumière d'en haut à gauche
  graine = s * 991 + 13; const B = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4 + al(), d = i ? 0.16 + 0.42 * Math.sqrt(i / 22) : 0; return [cos(a) * d, sin(a) * d, i ? 0.34 - 0.13 * al() : 0.5]; });
  return (x, y) => {
    const wx = x + (fbm(x * 2.4, y * 2.4, s, 4) - 0.5) * 0.42, wy = y + (fbm(x * 2.4 + 9, y * 2.4, s + 1, 4) - 0.5) * 0.42; let S = 0, T = 0, H = 0;
    for (const [a, b, r] of B) { const dx = (wx - a) / r, dy = (wy - b) / r, d2 = dx * dx + dy * dy; if (d2 < 1) { const z = Math.sqrt(1 - d2), w = Math.exp(z * r * 26); S += w; T += w * (0.52 + 0.34 * (dx * -0.5 + dy * 0.8)); H = Math.max(H, z * r * 2); } }
    const f = fbm(x * 3, y * 3, s + 7, 4), ton = S ? T / S : 0.5, r = hyp(x, y); return [lis(0.04, 0.62, H - 0.25 * (f - 0.45)) * (1 - lis(0.62, 0.97, r)), clamp(ton + 0.16 * y + (f - 0.5) * 0.3), clamp(0.55 * lis(0, 0.8, H) + 0.95 * (f - 0.26))];
  };
};
const flamme = (s) => {
  graine = s * 733 + 3; const L = [[0, 1, 0.4], [-0.3 - 0.1 * al(), 0.45 + 0.2 * al(), 0.24], [0.28 + 0.1 * al(), 0.5 + 0.25 * al(), 0.24], [0.1, 0.8, 0.2]].map((l) => [...l, al() * TAU, al()]);
  return (x, y) => {
    const Y = (y + 0.92) / 1.84; let d = -1, coeur = 0;
    for (const [cx, haut, w, ph, sg] of L) { const t = Y / haut; if (t < 0 || t > 1) continue; const c = cx * (1 - 0.35 * t) + 0.17 * sin(t * 4.2 + ph) * t * (sg > 0.5 ? 1 : -1) + (fbm(t * 4, ph, s, 2) - 0.5) * 0.25 * t, larg = w * Math.pow(1 - t, 0.72) * Math.pow(lis(-0.12, 0.34, t), 0.8), q = 1 - abs(x - c) / Math.max(larg, 1e-3); d = Math.max(d, q * Math.min(1, larg * 9)); coeur = Math.max(coeur, q * (1.15 - t * 1.05)); }
    const f = fbm(x * 3.4, y * 2.2 - 3, s + 2, 3); return [lis(0, 0.22, d) * lis(-0.01, 0.2, Y + (f - 0.5) * 0.12), clamp(quant(clamp(coeur * 1.25 + (f - 0.5) * 0.4), 4)), clamp(1.02 - 0.72 * Y + (f - 0.5) * 0.7 + 0.16 * d)];
  };
};
const etincelle = (l, tete) => (x, y) => { const t = (y + 1) / 2, w = l * Math.pow(clamp(t / tete), 0.8) * (t > tete ? Math.sqrt(clamp(1 - ((t - tete) / (0.97 - tete)) ** 2)) : 1), q = 1 - abs(x) / Math.max(w, 1e-3); return [lis(0, 0.7, q) * lis(0.02, 0.2, t), clamp(q * 0.7 + t * 0.5), t]; };
const etoile = (n, fin, creux) => (x, y) => { const r = hyp(x, y), a = Math.atan2(x, y), c = Math.pow(abs(cos(a * n / 2)), fin), lim = mix(creux, 0.97, c), q = 1 - r / lim; return [lis(0, 0.35, q) + 0.5 * Math.exp(-r * r * 26), clamp(0.35 + q), 1 - r]; };
const anneau = (r0, w, s) => (x, y) => { const r = hyp(x, y), a = Math.atan2(y, x), f = fbm(cos(a) * 3 + 5, sin(a) * 3 + 5, s, 3), q = 1 - abs(r - r0 - (f - 0.5) * 0.04) / (w * (0.35 + 1.1 * f)); return [lis(0, 0.8, q), clamp(0.3 + q * 0.8), clamp(f * 1.4 - 0.1)]; };
const tache = (s, nb, r0 = 0.42) => {
  graine = s * 577 + 11; const G = Array.from({ length: nb }, () => { const a = al() * TAU, d = 0.42 + 0.46 * al() ** 1.3, r = 0.02 + 0.075 * al() * (1.2 - d); return [cos(a) * d, sin(a) * d, r]; }), R = Array.from({ length: Math.round(nb * 0.6) }, () => [al() * TAU, 0.45 + 0.42 * al(), 0.05 + 0.07 * al()]);
  return (x, y) => {
    const r = hyp(x, y), a = Math.atan2(y, x), f = fbm(cos(a) * 1.7 + 5, sin(a) * 1.7 + 5, s, 3); let q = (r0 * (0.75 + 0.6 * f) - r) * 5;
    for (const [b, l, w] of R) { const da = abs(((a - b + Math.PI * 3) % TAU) - Math.PI), t = r / l; if (t < 1) q = Math.max(q, (w * (1 - t * 0.55) - da * r) * 11); else q = Math.max(q, (w * 0.75 - hyp(r - l, da * r)) * 12); }
    for (const [gx, gy, gr] of G) q = Math.max(q, (gr - hyp(x - gx, y - gy)) * 14);
    const n = fbm(x * 5, y * 5, s + 3, 3); return [lis(0, 0.28, q), clamp(0.28 + 0.25 * lis(0.1, 0.5, q) + 0.55 * lis(0.58, 0.7, n + (y - x) * 0.12)), clamp(1 - r * 0.7 + (n - 0.5) * 0.6)];
  };
};
const poly = (pts) => (x, y) => { let d = 1e9, dedans = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, hyp(x - ax - ex * t, y - ay - ey * t)); if ((ay > y) !== (by > y) && x < (ex * (y - ay)) / ey + ax) dedans = !dedans; } return dedans ? d : -d; };
/** facettes : un cristal ou un éclat, chaque pan a son ton */
const eclat = (pts, arete, s) => { const P = poly(pts); return (x, y) => { const d = P(x, y); let k = 0, q = 1e9; for (let i = 0; i < arete.length; i++) { const [ax, ay, bx, by] = arete[i], c = (x - ax) * (by - ay) - (y - ay) * (bx - ax), l = abs(c) / hyp(bx - ax, by - ay); if (c > 0) k += 1 << i; q = Math.min(q, l); } const ton = [0.35, 0.92, 0.62, 0.22, 0.78, 0.5, 1, 0.42][k % 8], f = fbm(x * 7, y * 7, s, 2); return [lis(-0.005, 0.02, d), clamp(ton + (f - 0.5) * 0.2 + 0.7 * (1 - lis(0.01, 0.045, d)) * (y > x ? 1 : 0.4) + 0.4 * (1 - lis(0.004, 0.02, q))), clamp(0.25 + d * 2.4 + (f - 0.5) * 0.5)]; }; };

// ───────────── Dessins vectoriels
const P = (r, a) => `${(r * sin(a)).toFixed(2)} ${(-r * cos(a)).toFixed(2)}`, rond = (r, w, g = '#fff') => `<circle r="${r}" stroke="${g}" stroke-width="${w}"/>`;
const trait = (d, w, g = '#fff', plus = '') => `<path d="${d}" stroke="${g}" stroke-width="${w}" ${plus}/>`, plein = (d, g = '#fff') => `<path d="${d}" fill="${g}" stroke="none"/>`;
const tour = (n, f, dec = 0) => Array.from({ length: n }, (_, i) => f((i + dec) / n * TAU, i)).join(''), va = (r, a, c, rot = a) => `<g transform="translate(${P(r, a).replace(' ', ',')}) rotate(${(rot * 360 / TAU).toFixed(2)})">${c}</g>`;
const etoilePoly = (n, k, r, w) => trait('M' + Array.from({ length: n }, (_, i) => P(r, i * k / n * TAU)).join('L') + 'Z', w), polyg = (n, r, w, dec = 0) => trait('M' + Array.from({ length: n }, (_, i) => P(r, (i + dec) / n * TAU)).join('L') + 'Z', w);
/** alphabet propre au jeu : une hampe, des branches ; h = demi-hauteur */
const RUNES = ['M0-1V1M0-.6L.6-.1M0 .1L.6.6', 'M-.5-1V1M-.5-1L.5 0L-.5 1', 'M0-1V1M-.6-.4L.6.4M-.6.4L.6-.4', 'M-.5 1V-.6L0-1L.5-.6V1M-.5 .1H.5', 'M0-1V1M0-1L-.6-.4M0-1L.6-.4M-.6 .6H.6', 'M-.5-1L.5-.3L-.5.3L.5 1M0-.1V.1', 'M0-1L.6 0L0 1L-.6 0ZM0-.4V.4', 'M-.5-1V1M.5-1V1M-.5-.5L.5.5',
  'M-.6-1H.6M0-1V1M0 0L.6.6', 'M-.5 1L0-1L.5 1M-.3 .2H.3M0 1V.6', 'M0-1V.2M-.6-.4Q-.6.9 0 1Q.6.9 .6-.4', 'M-.5-1V1L.5 .4V-.4L-.5-1', 'M0-1V1M-.6-1Q0-.2 .6-1M-.6 1Q0 .2 .6 1', 'M-.6-.8L.6 .8M.6-.8L0 0V1', 'M-.5-1H.4L-.4 0H.5L-.5 1', 'M0-1V1M0-.5H.6V.1H0M0 .5H-.6V-.1'];
const rune = (i, h, w, g) => `<g transform="scale(${h})">${trait(RUNES[i % 16], w / h, g)}</g>`;
/** arbre de fentes ou d'éclairs : renvoie des traits qui s'affinent */
const branches = (x, y, a, l, w, prof, tordu, div) => { let d = '', px = x, py = y; const n = Math.max(3, Math.round(l / 9)); for (let i = 0; i < n; i++) { const b = a + (al() - 0.5) * tordu, nx = px + sin(b) * l / n, ny = py - cos(b) * l / n, k = w * (1 - i / n * 0.75); d += trait(`M${px.toFixed(1)} ${py.toFixed(1)}L${nx.toFixed(1)} ${ny.toFixed(1)}`, k.toFixed(2)); px = nx; py = ny; if (prof && al() < div) d += branches(px, py, b + (al() < 0.5 ? -1 : 1) * (0.5 + 0.5 * al()), l * (0.32 + 0.22 * al()) * (1 - i / n * 0.5), k * 0.62, prof - 1, tordu, div); } return d; };
const feuilleV = (l, w, g = '#ddd') => plein(`M0 ${-l}C${w} ${-l * 0.45} ${w} ${l * 0.5} 0 ${l}C${-w} ${l * 0.5} ${-w} ${-l * 0.45} 0 ${-l}`, g) + trait(`M0 ${-l * 0.9}V${l}`, w * 0.16, '#777');
const lancette = (r0, r1, w) => plein(`M0 ${-r1}Q${w} ${-(r0 + r1) / 2} 0 ${-r0}Q${-w} ${-(r0 + r1) / 2} 0 ${-r1}Z`);
const tourne = (a, c) => `<g transform="rotate(${(a * 360 / TAU).toFixed(2)})">${c}</g>`;

// ───────────── Grains
const G = new Planche(2048, 8);
G.peindre(0, lueur(4.2), 0); G.peindre(1, etincelle(0.13, 0.78), 0); G.peindre(2, etoile(4, 26, 0.05), 0); G.peindre(3, anneau(0.82, 0.09, 4), 2);
for (let i = 0; i < 4; i++) G.peindre(4 + i, fumee(i + 1), 3);
for (let i = 0; i < 4; i++) G.peindre(8 + i, flamme(i + 1), 3);
G.peindre(12, (x, y) => { const f = fbm(x * 2 + 3, y * 2, 3, 3), r = hyp(x, y * 1.2), q = 0.62 * (0.6 + f) - r; return [lis(0, 0.08, q), clamp(quant(clamp(1.1 - r * 1.5 + (f - 0.5)), 3)), f]; });
G.peindre(13, (x, y) => { const f = fbm(x * 2.4 + 8, y * 2.4, 9, 3), r = hyp(x * 1.35, y), q = 0.66 * (0.55 + f) - r; return [lis(0, 0.08, q), clamp(quant(clamp(1.05 - r * 1.4 + (f - 0.5)), 3)), f]; });
G.peindre(14, tache(3, 26)); G.peindre(15, tache(8, 34, 0.32));
G.peindre(16, (x, y) => { const t = (y + 0.85) / 1.7, w = 0.36 * Math.sqrt(clamp(t * 2.4)) * Math.pow(clamp(1 - t), 0.75) * 1.35, q = 1 - abs(x) / Math.max(w, 1e-3), hl = 1 - hyp((x + 0.1) * 6, (y + 0.32) * 4); return [lis(0, 0.12, q), clamp(0.3 + 0.35 * lis(0.05, 0.3, q) * (x < 0.05 ? 1 : 0.4) + lis(0, 0.5, hl)), clamp(1 - t)]; }, 1);
G.peindre(17, (x, y) => { const r = hyp(x, y) / 0.62, hl = 1 - hyp((x + 0.2) * 5, (y - 0.22) * 5); return [lis(1, 0.92, r), clamp(0.25 + 0.4 * lis(0.9, 0.3, r) + 0.35 * lis(0.72, 0.95, r) + lis(0, 0.5, hl)), 1 - r]; }, 1);
const FEU = [[0.92, 0.42, 0], [0.8, 0.5, 5], [0.95, 0.3, 0], [0.74, 0.56, 7]];
for (let i = 0; i < 4; i++) { const [l, w, dents] = FEU[i]; G.peindre(18 + i, (x, y) => { const t = (y / l + 1) / 2; if (t < 0 || t > 1) return [abs(x) < 0.025 && y < -l + 0.05 && y > -0.99 ? 1 : 0, 0.3, 0.5]; const c = 0.12 * sin(t * 3 + i), b = w * Math.pow(sin(Math.PI * Math.pow(t, 0.8)), 0.85) * (1 - (dents ? 0.2 * abs(sin(t * Math.PI * dents)) ** 3 : 0)), u = (x - c) / Math.max(b, 1e-3), nerv = abs(((t * 9 - abs(u) * 2.4) % 1 + 1) % 1 - 0.5); return [lis(1, 0.93, abs(u)), clamp((u < 0 ? 0.78 : 0.46) + (nerv < 0.1 ? 0.2 : 0) - (abs(u) < 0.07 ? 0.4 : 0) + (fbm(x * 5, y * 5, i, 3) - 0.5) * 0.35), fbm(x * 4, y * 4, i + 40, 3) * 1.4 - 0.2]; }, 2); }
await G.dessiner(22, plein('M0 -96C30 -70 34 -8 8 40L4 96L-4 96L-6 40C-34 0 -30 -66 0 -96', '#ddd') + trait('M0 -84Q6 0 0 100', 4, '#888') + [...Array(12)].map((_, i) => trait(`M${1.5} ${-60 + i * 9}L${22 - i * 0.7} ${-74 + i * 9}M-1 ${-56 + i * 9}L${-23 + i * 0.7} ${-68 + i * 9}`, 1.6, '#999')).join(''));
G.peindre(23, (x, y) => { const c = 0.24 * sin(x * 2.4 + 1) + (fbm(x * 2, 3, 6, 3) - 0.5) * 0.4, w = 0.3 * (1 - x * x) * (0.4 + fbm(x * 3, 1, 9, 2)), q = 1 - abs(y - c) / Math.max(w, 1e-3), f = fbm(x * 2.2, y * 7, 21, 4); return [lis(0, 0.8, q) * lis(0.25, 0.6, f + q * 0.2), clamp(0.35 + q * 0.4 + (f - 0.5)), f * 1.3 - 0.1]; }, 3);
const ECL = [[[[0, 0.95], [0.26, 0.35], [0.2, -0.7], [-0.02, -0.94], [-0.24, -0.6], [-0.22, 0.42]], [[0, 0.95, 0.02, -0.94], [-0.22, 0.42, 0.26, 0.3]]], [[[0.1, 0.9], [0.42, 0.1], [0.12, -0.85], [-0.36, -0.3], [-0.2, 0.5]], [[0.1, 0.9, 0.05, -0.85], [-0.36, -0.1, 0.42, 0.1]]], [[[-0.6, -0.5], [0.05, 0.75], [0.62, -0.2], [0.1, -0.6]], [[0.05, 0.75, 0.05, -0.6], [-0.6, -0.5, 0.62, -0.1]]], [[[-0.15, 0.94], [0.12, 0.3], [0.1, -0.9], [-0.18, -0.2]], [[-0.15, 0.94, 0.05, -0.9]]]];
ECL.forEach(([p, a], i) => G.peindre(24 + i, eclat(p, a, i + 60), 1));
for (const [i, fins] of [[28, 3], [29, 2]]) await G.dessiner(i, tour(6, (a) => tourne(a, trait('M0 0V-92', 6) + [...Array(fins)].map((_, k) => { const y = -34 - k * 22, l = 26 - k * 6; return trait(`M0 ${y}L${l} ${y - l * 0.7}M0 ${y}L${-l} ${y - l * 0.7}`, 5); }).join('') + (i === 29 ? plein('M0 -96L9 -80L0 -64L-9 -80Z') : ''))) + polyg(6, i === 28 ? 18 : 30, 5), { usure: 0.1 });
G.peindre(30, eclat([[-0.5, 0.3], [-0.1, 0.62], [0.45, 0.42], [0.6, -0.15], [0.2, -0.58], [-0.42, -0.42]], [[-0.1, 0.62, 0.1, -0.58], [-0.5, 0.1, 0.6, 0.05]], 70), 2); G.peindre(31, eclat([[-0.62, -0.1], [-0.2, 0.44], [0.5, 0.36], [0.66, -0.1], [0, -0.42]], [[-0.2, 0.44, 0.2, -0.42]], 71), 2);
for (let i = 0; i < 8; i++) await G.dessiner(32 + i, rune([0, 2, 4, 6, 10, 12, 9, 8][i], 74, 15), { usure: 0.12 });
G.peindre(40, eclat([[-0.75, -0.6], [0.1, 0.85], [0.7, -0.35]], [[-0.75, -0.2, 0.7, 0.5]], 80), 0); G.peindre(41, eclat([[-0.5, -0.82], [-0.32, 0.6], [0.42, 0.85], [0.3, -0.3]], [[-0.5, 0.3, 0.4, -0.5]], 81), 0);
await G.dessiner(42, plein('M0 -98L9 -60L5 -52L7 40L16 62L0 96L-16 62L-7 40L-5 -52L-9 -60Z', '#e8e8e8') + '<circle cy="62" r="6" fill="#555" stroke="none"/>');
await G.dessiner(43, tour(10, (a) => tourne(a, plein('M-11 -96H11L15 -70H-15Z', '#ccc'))) + `<circle r="62" stroke="#ddd" stroke-width="26"/><circle r="50" stroke="#777" stroke-width="3"/><circle r="17" stroke="#eee" stroke-width="11"/>` + tour(5, (a) => tourne(a, trait('M0 -24V-52', 9, '#ccc'))));
await G.dessiner(44, trait('M-46 -88H46M-46 88H46', 12) + trait('M-36 -84C-36 -30 -8 -14 -6 0C-8 14 -36 30 -36 84M36 -84C36 -30 8 -14 6 0C8 14 36 30 36 84', 8) + plein('M-24 -40H24L4 -6V40L28 80H-28L-4 40V-6Z', '#bbb'));
await G.dessiner(45, plein('M30 -92A94 94 0 1 0 30 92A74 74 0 1 1 30 -92Z', '#eee'), { usure: 0.35, tremble: 0.012 });
await G.dessiner(46, plein('M0 -92C44 -92 62 -58 58 -24C56 0 44 10 40 34C36 58 46 76 30 94C28 74 18 70 12 88C6 70 -2 66 -8 96C-14 72 -24 72 -32 84C-28 62 -34 50 -40 32C-46 10 -56 0 -58 -24C-62 -58 -44 -92 0 -92Z', '#ccc') + plein('M-46 -34Q-26 -40 -10 -20Q-22 -2 -38 -10Q-48 -18 -46 -34ZM46 -34Q26 -40 10 -20Q22 -2 38 -10Q48 -18 46 -34Z', '#050505') + plein('M0 6C12 6 15 22 12 38C9 52 -9 52 -12 38C-15 22 -12 6 0 6Z', '#050505'), { tremble: 0.02, ordre: (x, y, f) => clamp(0.3 + y * 0.5 + f * 0.6) });
await G.dessiner(47, plein('M-96 0Q0 -78 96 0Q0 78 -96 0Z', '#999') + '<circle r="34" fill="#fff" stroke="none"/>' + plein('M0 -34Q11 0 0 34Q-11 0 0 -34Z', '#000') + trait('M-96 0Q0 -78 96 0Q0 78 -96 0Z', 6));
G.peindre(48, (x, y) => { const r = hyp(x, y), a = Math.atan2(y, x), f = fbm(cos(a) * 4 + 7, sin(a) * 4 + 7, 5, 2), d = lis(0.42, 0.78, f), q = mix(0.26, 1.02, d) - r; return [lis(0, 0.12 + r * 0.3, q), clamp(quant(clamp(1.25 - r * 1.25), 3)), clamp(r * 0.9 + 0.1)]; }, 2);
G.peindre(49, (x, y) => { const r = hyp(x, y), a = Math.atan2(y, x), k = Math.floor((a / TAU + 0.5) * 15), u = ((a / TAU + 0.5) * 15 % 1) - 0.5, l = 0.5 + 0.48 * h2(k, 3, 9), r0 = 0.16 + 0.16 * h2(k, 5, 9), t = (r - r0) / (l - r0), w = 0.34 * clamp(t * 4) * (1 - t); return [t > 0 && t < 1 ? lis(0, 0.12, w - abs(u)) : 0, clamp(1 - t * 0.7), clamp(t)]; }, 1);
for (const i of [50, 51]) { graine = i * 91; await G.dessiner(i, branches(0, 96, 0, 190, 9, 2, 1.7, 0.34), { usure: 0, tremble: 0.002, ordre: (x, y, f) => clamp(0.5 + f - 0.4) }); }
const dents = (s) => [...Array(5)].map((_, i) => { const x = -56 + i * 28, h = [50, 34, 40, 34, 50][i]; return plein(`M${x - 13} ${s * 66 - s * abs(x) * 0.25}Q${x} ${s * (56 - h)} ${x + 3} ${s * (50 - h) - s * abs(x) * 0.1}Q${x + 11} ${s * 40} ${x + 13} ${s * 66 - s * abs(x) * 0.25}Z`, '#eee'); }).join('');
await G.dessiner(52, dents(-1) + trait('M-82 -40Q0 -112 82 -40', 16, '#aaa') + `<g>${dents(1)}</g>` + trait('M-82 40Q0 112 82 40', 16, '#aaa'));
await G.dessiner(53, [-46, 0, 46].map((x, i) => plein(`M${x + 38} -92Q${x + 6} -10 ${x - 34} ${[78, 96, 74][i]}Q${x - 14} -4 ${x + 38} -92Z`)).join(''), { ordre: (x, y, f) => clamp(0.55 - y * 0.35 + (f - 0.5)) });
G.peindre(54, etincelle(0.3, 0.6), 0);
await G.dessiner(55, trait('M-90 26Q-46 -30 0 4T90 -22', 13) + trait('M-66 50Q-26 14 8 32T70 18', 7, '#aaa'), { usure: 0.5, tremble: 0.02 });
await G.dessiner(56, plein('M-20 -92H20V-20H92V20H20V92H-20V20H-92V-20H-20Z', '#eee') + plein('M-12 -84H12V-12H84V-4H4V84H-12V-4H-84V-12H-12Z', '#fff'), { usure: 0.1 });
await G.dessiner(57, '<circle r="88" fill="#bbb" stroke="none"/><circle r="80" stroke="#fff" stroke-width="10"/><circle r="60" stroke="#666" stroke-width="5"/>' + plein('M0 -44L12 -12L44 0L12 12L0 44L-12 12L-44 0L-12 -12Z'));
G.peindre(58, (x, y) => { const r = hyp(x, y) / 0.86, hl = 1 - hyp((x + 0.38) * 4, (y - 0.42) * 4), h3 = 1 - hyp((x - 0.42) * 8, (y + 0.45) * 8); return [clamp(lis(1, 0.97, r) * (0.16 + 0.84 * lis(0.7, 0.97, r)) + lis(0, 0.4, hl) + lis(0, 0.5, h3)), clamp(0.3 + 0.7 * lis(0.6, 1, r) * (0.5 + 0.5 * (y - x)) + lis(0, 0.4, hl)), 1 - r * 0.6]; }, 1);
await G.dessiner(59, tour(8, (a, i) => tourne(a, trait(`M0 0V-${[96, 84, 92, 80, 96, 86, 90, 82][i]}`, 4))) + [26, 48, 70].map((r) => trait('M' + Array.from({ length: 9 }, (_, i) => (i ? `Q${P(r * 0.74, (i - 0.5) / 8 * TAU)} ` : '') + P(r, i / 8 * TAU)).join(''), 3.4)).join(''), { usure: 0.1 });
await G.dessiner(60, plein('M-10 96Q-16 10 34 -96Q22 14 16 96Z', '#ccc') + trait('M2 90Q0 10 30 -80', 4, '#fff'));
await G.dessiner(61, plein('M0 -10C-30 -90 -96 -70 -90 -20C-86 12 -40 14 0 4C-40 24 -58 70 -30 78C-8 82 0 40 0 14C0 40 8 82 30 78C58 70 40 24 0 4C40 14 86 12 90 -20C96 -70 30 -90 0 -10', '#ddd') + trait('M0 -30V44', 7, '#444'));
G.peindre(62, (x, y) => { const f = fbm(x * 3, y * 3, 33, 4), r = hyp(x, y); return [lis(0.98, 0.3, r) * lis(0.42, 0.62, f), clamp(quant(f * 1.3 - 0.1, 4)), f * 1.6 - 0.3]; }, 3);
await G.dessiner(63, [42, 66, 90].map((r, i) => trait(`M${P(r, -0.72)}A${r} ${r} 0 0 1 ${P(r, 0.72)}`, 13 - i * 3)).join(''), { usure: 0.35 });
await G.ecrire('grains.webp');

// ───────────── Sceaux et marques au sol
const S = new Planche(2048, 4), ord = (x, y, f) => clamp(1 - hyp(x, y) * 0.62 + (f - 0.5) * 0.7);
const cadran = (r, h, n, w, dec = 0) => tour(n, (a, i) => va(r, a, rune(i * 5 + dec, h, w)));
await S.dessiner(0, rond(97, 1.6) + rond(92, 3) + cadran(83.5, 5.2, 28, 1.7) + rond(75, 1.6) + etoilePoly(7, 3, 74, 1.8) + rond(41, 2.2) + tour(7, (a) => va(58, a + TAU / 14, rond(7, 1.6) + rune(Math.round(a * 9), 3.6, 1.3))) + polyg(7, 40, 1.3, 0.5) + rond(25, 1.2) + plein('M0 -20L7 0L0 20L-7 0Z') + trait('M-20 0Q0 -14 20 0Q0 14 -20 0', 1.8) + tour(7, (a) => va(74, a, '<circle r="2.8" fill="#fff" stroke="none"/>')), { ordre: ord });
await S.dessiner(1, tour(12, (a, i) => tourne(a, plein(i % 2 ? 'M-8 -74C-14 -84 -4 -88 -5 -98C6 -92 12 -84 7 -74Z' : 'M-11 -72C-16 -84 2 -86 -2 -100C12 -92 16 -82 9 -72Z'))) + rond(70, 3.4) + rond(65, 1.2) + polyg(3, 64, 3.4) + polyg(3, 53, 1.2) + tour(3, (a) => va(47, a + TAU / 6, rond(9, 1.6) + trait('M0 5C-6 0 2 -2 0 -7C5 -2 5 3 0 5', 1.8), 0)) + tour(18, (a) => tourne(a + 0.17, trait('M0 -65V-61', 1.6))) + rond(30, 2) + tour(8, (a) => tourne(a, trait('M0 -12Q9 -18 2 -27', 3))) + '<circle r="8" fill="#fff" stroke="none"/>', { ordre: ord });
await S.dessiner(2, tour(6, (a) => tourne(a, trait('M0 -8V-96', 3) + [30, 48, 66].map((y, k) => trait(`M0 ${-y}L${20 - k * 3} ${-y - 14}M0 ${-y}L${-20 + k * 3} ${-y - 14}`, 2.2)).join('') + plein('M0 -99L5 -90L0 -81L-5 -90Z') + tourne(TAU / 12, plein('M0 -78L6 -62L0 -46L-6 -62Z', '#bbb') + trait('M0 -46V-24', 1.4)))) + polyg(6, 84, 2) + polyg(6, 36, 2.2, 0.5) + polyg(6, 20, 1.4) + rond(97, 1), { ordre: ord, usure: 0.12 });
graine = 77; await S.dessiner(3, tour(26, (a, i) => tourne(a, plein(`M-7 -88Q${i % 3 - 1} -78 ${(i % 3 - 1) * 3} ${[-46, -62, -54][i % 3]}Q4 -78 7 -88Z`))) + rond(90, 5) + rond(97, 1.4) + trait('M-46 0Q0 -40 46 0Q0 40 -46 0Z', 4.4) + rond(15.5, 2) + plein('M0 -17Q8 0 0 17Q-8 0 0 -17Z') + [-30, -15, 0, 15, 30].map((x) => trait(`M${x} ${-20 + abs(x) * 0.36}L${x * 1.25} ${-33 + abs(x) * 0.4}M${x} ${20 - abs(x) * 0.36}L${x * 1.25} ${33 - abs(x) * 0.4}`, 2.4)).join(''), { ordre: ord, tremble: 0.014, usure: 0.4 });
await S.dessiner(4, tour(12, (a, i) => tourne(a, lancette(38, i % 2 ? 80 : 99, i % 2 ? 7 : 9))) + rond(62, 1.4) + rond(66, 1.4) + tour(24, (a) => va(88, a + TAU / 48, '<circle r="1.7" fill="#fff" stroke="none"/>')) + tour(8, (a) => va(17, a, rond(17, 1.3))) + rond(35, 2.4) + '<circle r="7" fill="#fff" stroke="none"/>' + rond(94, 1), { ordre: ord, usure: 0.15 });
const tresse = (r, amp, n, ph) => 'M' + Array.from({ length: 181 }, (_, i) => P(r + amp * sin(i / 180 * TAU * n + ph), i / 180 * TAU)).join('L');
await S.dessiner(5, trait(tresse(80, 9, 9, 0), 3.6) + trait(tresse(80, 9, 9, Math.PI), 3.6, '#bbb') + tour(9, (a) => va(95, a + 0.17, feuilleV(8, 4.5), a + 1.1)) + rond(58, 1.6) + tour(3, (a) => tourne(a, trait('M0 0C-6 -26 26 -34 22 -10C20 4 6 0 10 -10', 4.4) + va(44, 0.35, feuilleV(12, 6), 0.9) + va(44, -0.35, feuilleV(9, 5), -0.8))) + tour(18, (a) => va(66, a, '<circle r="1.6" fill="#fff" stroke="none"/>')), { ordre: ord });
await S.dessiner(6, tour(36, (a) => tourne(a, plein('M-3.4 -99H3.4L4.6 -91H-4.6Z', '#bbb'))) + rond(90, 2.6) + rond(85, 1) + tour(60, (a, i) => tourne(a, trait(`M0 -84V${i % 5 ? -80 : -74}`, i % 5 ? 0.9 : 2.2))) + tour(12, (a, i) => va(64, a, rune(i + 2, 6.4, 2.1))) + rond(53, 2) + tour(20, (a) => tourne(a, plein('M-2.6 -50H2.6L3.4 -44H-3.4Z', '#aaa'))) + rond(43, 1.4) + va(20, 2.2, rond(15, 1.6) + tour(12, (a) => tourne(a, trait('M0 -14V-11', 1.2))) + trait('M0 0L6 -7', 1.8)) + '<circle r="4.5" fill="#fff" stroke="none"/>', { ordre: ord, usure: 0.12 });
await S.dessiner(7, polyg(4, 96, 4) + polyg(4, 96, 4, 0.5) + rond(62, 4.4) + rond(55, 1.2) + tour(8, (a, i) => va(80, a + TAU / 16, '<circle r="3.4" fill="#fff" stroke="none"/>') + va(84, a, rune(i * 3, 5.4, 2.2))) + plein('M-34 6H26Q36 6 44 -4H52V14H20Q16 26 24 38H-24Q-14 26 -18 16Q-30 16 -34 6Z') + `<g transform="translate(-4,-16) rotate(-24)">${plein('M-22 -14H14V2H-22Z')}${trait('M-4 0V24', 6)}</g>`, { ordre: ord, usure: 0.3 });
graine = 4242; await S.dessiner(8, tour(9, (a) => branches(0, 0, a + (al() - 0.5) * 0.5, 62 + 34 * al(), 4.6, 3, 1.1, 0.4)), { ordre: ord, usure: 0.05, tremble: 0.002 });
graine = 991; await S.dessiner(9, tour(7, (a) => branches(0, 0, a + (al() - 0.5) * 0.7, 66 + 32 * al(), 8, 2, 1.25, 0.36)) + trait('M' + Array.from({ length: 13 }, (_, i) => P(34 + 12 * al(), i / 13 * TAU)).join('L') + 'Z', 2.6), { ordre: ord, usure: 0, tremble: 0.006 });
S.peindre(10, tache(21, 60, 0.5), 3);
S.peindre(11, (x, y) => { const r = hyp(x, y), a = Math.atan2(y, x), f = fbm(cos(a) * 5 + 9, sin(a) * 5 + 9, 51, 3), n = fbm(x * 4, y * 4, 52, 4), q = 0.45 + 0.62 * f - r; return [lis(0, 0.42, q) * (0.7 + 0.5 * n), clamp(0.5 * n + 0.6 * lis(0.6, 0.72, n + 0.12 * lis(0.5, 0, r))), clamp(1 - r * 0.8 + (n - 0.5))]; }, 3);
await S.dessiner(12, tour(14, (a, i) => tourne(a, trait(`M0 0Q${(i % 3 - 1) * 2} -50 0 ${-[98, 86, 94, 82][i % 4]}`, 1.5))) + [14, 27, 40, 53, 66, 79].map((r, k) => trait('M' + Array.from({ length: 15 }, (_, i) => (i ? `Q${P(r * 0.86, (i - 0.5) / 14 * TAU)} ` : '') + P(r + (i % 14 * 7 + k * 5) % 5 - 2, i / 14 * TAU)).join(''), 1.4)).join(''), { ordre: ord, usure: 0.1 });
graine = 313; const ronce = (r, amp, n, ph) => { let d = '', e = ''; for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, q = r + amp * sin(t * n + ph) + (al() - 0.5) * 3; d += (i ? 'L' : 'M') + P(q, t); if (i % 5 === 0) e += va(q, t, plein(`M-2.4 0L${(al() - 0.5) * 8} ${al() < 0.5 ? -10 : 10}L2.4 0Z`)); } return trait(d, 3.4, '#ccc') + e; };
await S.dessiner(13, ronce(78, 10, 4, 0) + ronce(62, 14, 5, 2) + ronce(40, 13, 3, 1) + ronce(20, 9, 2, 0) + tour(10, (a, i) => va([70, 48, 84][i % 3], a + 0.2, feuilleV(8, 4.4), a * 2.3)), { ordre: ord });
await S.dessiner(14, [-46, -16, 16, 46].map((x, i) => plein(`M${x + 14} -96Q${x + 14} -20 ${x - 12} ${[70, 94, 98, 78][i]}Q${x - 6} -10 ${x + 14} -96Z`)).join(''), { usure: 0.15, tremble: 0.014, ordre: (x, y, f) => clamp(0.6 + y * 0.35 + (f - 0.5) * 0.6) });
S.peindre(15, (x, y) => { const r = hyp(x, y), a = Math.atan2(y, x), f = fbm(cos(a) * 6 + 7, sin(a) * 6 + 7, 15, 2), d = lis(0.38, 0.8, f), q = mix(0.3, 1, d) - r; return [lis(0, 0.1 + r * 0.45, q), clamp(quant(clamp(1.2 - r * 1.1), 4)), clamp(1 - r)]; }, 3);
await S.ecrire('sceaux.webp');

// ───────────── Bruits raccordables
const B = new Planche(512, 1);
{ const n = 512; for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 3) {
  const u = x / n, v = y / n, a = fbm(u * 5, v * 5, 1, 5, 5), [, c1] = cellules(u * 7 + (a - 0.5) * 0.8, v * 7 + (fbm(u * 5, v * 5, 8, 3, 5) - 0.5) * 0.8, 3, 7), b = fbm(u * 3, v * 24, 5, 4, 3, 24);
  B.d[q] = clamp((a - 0.5) * 1.7 + 0.5) * 255; B.d[q + 1] = clamp(c1 * 1.5) * 255; B.d[q + 2] = clamp((b - 0.5) * 1.9 + 0.5) * 255;
} }
await B.ecrire('bruits.webp');
if (process.argv[2]) for (const [p, nom] of [[G, 'grains'], [S, 'sceaux'], [B, 'bruits']]) {
  // aperçu : ton × couverture à gauche, ordre de disparition à droite
  const v = Buffer.alloc(p.N * p.N * 3); for (let i = 0; i < p.N * p.N * 3; i += 3) { const c = p.d[i] / 255, t = p.d[i + 1]; if (p === B) { v[i] = p.d[i]; v[i + 1] = p.d[i + 1]; v[i + 2] = p.d[i + 2]; } else { v[i] = 38 * (1 - c) + t * c; v[i + 1] = 40 * (1 - c) + t * c * 0.92; v[i + 2] = 46 * (1 - c) + t * c * 0.8; } }
  await sharp(v, { raw: { width: p.N, height: p.N, channels: 3 } }).resize(1024, 1024).png().toFile(process.argv[2].replace('.png', `_${nom}.png`));
}
