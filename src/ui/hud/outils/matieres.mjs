// Peint les matières de l'interface (laiton, cuir, parchemin, ardoise, cire, encre) dans src/ui/hud/matieres/*.webp.
// node src/ui/hud/outils/matieres.mjs [nom…]     Tout est calculé : formes en champs de distance, relief éclairé depuis le haut-gauche.
// Les cadres sont dessinés au double de leur taille affichée en 1080p.
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SORTIE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'matieres');
const { min, max, abs, hypot, floor, sin, cos, sqrt, PI, exp } = Math;
const borne = (x, a = 0, b = 1) => min(b, max(a, x));
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ───────────── Bruits périodiques
const alea = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
/** bruit de valeur ; c = taille de cellule en px, p = période en px (multiple de c) */
function bruit(x, y, c, p, s = 1) {
  const u = x / c, v = y / c, i = floor(u), j = floor(v), n = p / c, f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (di, dj) => alea(mod(i + di, n), mod(j + dj, n), s);
  return mix(mix(q(0, 0), q(1, 0), a), mix(q(0, 1), q(1, 1), a), b);
}
function fbm(x, y, c, p, s = 1, oct = 4) { let t = 0, a = 0.5, n = 0; for (let k = 0; k < oct; k++) { t += a * bruit(x, y, c, p, s + k); n += a; a *= 0.5; c /= 2; } return t / n; }
/** cellules de Worley : [distance au plus proche, écart avec le second, identifiant] */
function cellules(x, y, c, p, s) {
  const n = p / c, i = floor(x / c), j = floor(y / c); let a = 9e9, b = 9e9, id = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const I = mod(i + di, n), J = mod(j + dj, n), px = (i + di + 0.15 + 0.7 * alea(I, J, s)) * c, py = (j + dj + 0.15 + 0.7 * alea(I, J, s + 9)) * c, d = hypot(px - x, py - y);
    if (d < a) { b = a; a = d; id = alea(I, J, s + 5); } else if (d < b) b = d;
  }
  return [a / c, (b - a) / c, id];
}

// ───────────── Champs de distance (négatif à l'intérieur)
const boite = (cx, cy, hx, hy, r = 0) => (x, y) => { const dx = abs(x - cx) - hx + r, dy = abs(y - cy) - hy + r; return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - r; };
const rond = (cx, cy, r) => (x, y) => hypot(x - cx, y - cy) - r;
const losange = (cx, cy, rx, ry) => (x, y) => (abs(x - cx) / rx + abs(y - cy) / ry - 1) * (rx * ry) / hypot(rx, ry);
const trait = (x1, y1, x2, y2, r) => (x, y) => { const vx = x2 - x1, vy = y2 - y1, t = borne(((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy)); return hypot(x - x1 - vx * t, y - y1 - vy * t) - r; };
const poly = (...p) => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i], [bx, by] = p[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = borne((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); };
const union = (...f) => (x, y) => { let d = 1e9; for (const g of f) d = min(d, g(x, y)); return d; };
const moins = (a, b) => (x, y) => max(a(x, y), -b(x, y));
const inter = (a, b) => (x, y) => max(a(x, y), b(x, y));
const gonfle = (a, r) => (x, y) => a(x, y) - r;
const coque = (a, e) => (x, y) => abs(a(x, y)) - e;
/** répète une forme dans les quatre coins d'une image L × H */
const coins = (f, L, H) => (x, y) => f(min(x, L - x), min(y, H - y));

// ───────────── Matières : rampe de couleur du creux à l'arête, reflet, patine
const METAUX = {
  laiton: { rampe: ['#1f140a', '#5a3b17', '#9a6b28', '#c9963f', '#edc877', '#fff2c6'], patine: '#33331f', reflet: 0.85 },
  argent: { rampe: ['#14161a', '#3c4249', '#6f7880', '#a9b1b6', '#dde3e4', '#ffffff'], patine: '#2b3034', reflet: 0.9 },
  or: { rampe: ['#2a1505', '#7a4310', '#c17d1c', '#ecb93f', '#ffe28a', '#fffbe0'], patine: '#6b3a10', reflet: 1 },
  fer: { rampe: ['#0c0d0f', '#23272b', '#3d4348', '#5b6268', '#8c9499', '#c4cacc'], patine: '#3a2a1c', reflet: 0.55 },
  sang: { rampe: ['#1a0405', '#4c0d0d', '#8a1f18', '#b8352a', '#e2705a', '#ffd2bd'], patine: '#2a0a0a', reflet: 0.7 },
  cire: { rampe: ['#1c0404', '#430b0a', '#6d1512', '#8f2019', '#b8453a', '#f7b7a6'], patine: '#5a100e', reflet: 0.6 },
  ardoise: { rampe: ['#0b0d0e', '#161a1c', '#20262a', '#2c3338', '#48525a', '#7d8a92'], patine: '#1b1510', reflet: 0.25 },
  cuir: { rampe: ['#140c07', '#2a1a10', '#3f2919', '#573a24', '#7c5736', '#b08758'], patine: '#1b1510', reflet: 0.22 },
};
for (const [r, c] of Object.entries({ commun: '#b9b2a3', inhabituel: '#5fae3f', rare: '#3f86c9', epique: '#a45bc4', legendaire: '#e58a2b', relique: '#e6c65a' })) {
  const b = rgb(c), k = (t, w = 0) => '#' + b.map((v) => Math.round(borne(v * t + w, 0, 255)).toString(16).padStart(2, '0')).join('');
  METAUX[r] = { rampe: [k(0.1), k(0.32), k(0.62), k(0.95), k(1.15, 35), k(1.1, 110)], patine: k(0.22), reflet: 0.85 };
}
const rampe = (m) => (m._r ??= m.rampe.map(rgb));
function couleur(m, t) { const r = rampe(m), u = borne(t) * (r.length - 1), i = min(r.length - 2, floor(u)), f = u - i; return [0, 1, 2].map((k) => mix(r[i][k], r[i + 1][k], f)); }

const LUM = (() => { const l = [-0.52, -0.68, 0.72], n = hypot(...l); return l.map((v) => v / n); })();
/** couches de bas en haut : { f, m, biseau, haut, grain, use, ombre, profil } → image RGBA */
function peindre(L, H, couches, o = {}) {
  const im = new Float32Array(L * H * 4), h = new Float32Array(L * H), D = new Float32Array(L * H), P = o.periode ?? 256, S = o.graine ?? 3;
  for (const c of couches) {
    const m = METAUX[c.m], B = c.biseau ?? 4, haut = c.haut ?? 3, grain = c.grain ?? 0.5, om = c.ombre ?? 4;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = y * L + x, d = (D[i] = c.f(x + 0.5, y + 0.5)), t = borne(-d / B), prof = c.profil === 'dome' ? sqrt(1 - (1 - t) ** 2) : c.profil === 'gorge' ? sin(t * PI) : t * t * (3 - 2 * t);
      h[i] = prof * haut + (d < 2 ? grain * (fbm(x, y, 16, P, S, 3) - 0.5) * 2 + (c.coups ?? 0) * -doux(0.42, 0, cellules(x, y, 16, P, S + 40)[0]) + (c.grave ? -c.grave(x + 0.5, y + 0.5) : 0) : 0);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = y * L + x, k = i * 4;
      if (om) { const d = c.f(x + 0.5 - om * 0.45, y + 0.5 - om * 0.8), a = 0.62 * (1 - doux(-om * 0.4, om, d)); im[k] *= 1 - a; im[k + 1] *= 1 - a; im[k + 2] *= 1 - a; im[k + 3] = im[k + 3] + (1 - im[k + 3]) * a * (o.ombreDehors ?? 0.75); }
      const a = doux(0.7, -0.7, D[i]) * (c.alpha ?? 1);
      if (a <= 0) continue;
      const g = (dx, dy) => { const X = borne(x + dx, 0, L - 1), Y = borne(y + dy, 0, H - 1), j = Y * L + X; return D[j] > 1.5 ? h[i] - haut * 0.25 : h[j]; };
      const nx = (g(-1, 0) - g(1, 0)) * 0.5, ny = (g(0, -1) - g(0, 1)) * 0.5, n = 1 / hypot(nx, ny, 1), dif = max(0, (nx * LUM[0] + ny * LUM[1] + LUM[2]) * n), spec = max(0, 2 * dif * n - LUM[2]) ** 14 * m.reflet;
      let v = 0.08 + dif * 0.66 + spec * 0.62 + (c.clair ?? 0);
      const creux = doux(0.62, 0.25, bruit(x, y, 32, P, S + 20) * 0.5 + fbm(x, y, 8, P, S + 11, 2) * 0.5), use = (c.use ?? 0.5) * creux;
      v += (fbm(x, y, 4, P, S + 31, 2) - 0.5) * 0.1 - use * 0.12;
      let q = couleur(m, v); const p = (m._p ??= rgb(m.patine)); q = q.map((w, z) => mix(w, p[z], use * 0.42 * (1 - spec)));
      if (c.teinte) q = c.teinte(x, y, q);
      const bord = doux(-1.6, 0.2, D[i]) * (c.lisere ?? 0.5);                                     // filet d'encre au bord : sépare chaque pièce de la suivante
      q = q.map((w) => w * (1 - bord));
      const A = a + im[k + 3] * (1 - a);
      for (let z = 0; z < 3; z++) im[k + z] = (q[z] * a + im[k + z] * im[k + 3] * (1 - a)) / A;
      im[k + 3] = A;
    }
  }
  return im;
}
async function ecrit(nom, L, H, im, o = {}) {
  const b = Buffer.alloc(L * H * 4);
  for (let i = 0; i < L * H; i++) { for (let z = 0; z < 3; z++) b[i * 4 + z] = borne(im[i * 4 + z], 0, 255); b[i * 4 + 3] = borne(im[i * 4 + 3]) * 255; }
  const r = await sharp(b, { raw: { width: L, height: H, channels: 4 } }).webp({ quality: o.q ?? 90, alphaQuality: 95, effort: 6 }).toFile(path.join(SORTIE, nom + '.webp'));
  console.log(nom.padEnd(20), `${L}×${H}`, (r.size / 1024).toFixed(1) + ' ko');
}
/** image calculée pixel par pixel : f(x, y) → [r, g, b, a 0..1] */
const calcul = (L, H, f) => { const im = new Float32Array(L * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) im.set(f(x, y), (y * L + x) * 4); return im; };
/** relief éclairé d'une hauteur périodique : renvoie la lumière 0..1 */
const eclaire = (h, x, y, k) => { const nx = (h(x - 1, y) - h(x + 1, y)) * k, ny = (h(x, y - 1) - h(x, y + 1)) * k, n = 1 / hypot(nx, ny, 1); return max(0, (nx * LUM[0] + ny * LUM[1] + LUM[2]) * n); };

const rivet = (x, y, r = 5) => ({ f: rond(x, y, r), m: 'laiton', biseau: r, haut: r * 0.95, profil: 'dome', grain: 0.15, use: 0.25, ombre: 4 });
const quatre = (x, y, L, H) => [[x, y], [L - x, y], [x, H - y], [L - x, H - y]];

// ───────────── Les images
const OEUVRES = {
  // champs répétables
  cuir: async () => { const P = 512, h = (x, y) => { const [a, b] = cellules(x + 3 * bruit(x, y, 32, P, 6), y, 16, P, 2); return (doux(0, 0.3, b) * 1.15 - a * 0.5) * (0.35 + 0.9 * fbm(x, y, 64, P, 51, 2)) + 5 * fbm(x, y, 128, P, 8, 4) + 0.7 * fbm(x, y, 8, P, 12, 2); };
    await ecrit('cuir', P, P, calcul(P, P, (x, y) => { const l = eclaire(h, x, y, 1), t = fbm(x, y, 256, P, 21, 4), rayure = doux(0.76, 0.8, fbm(x + y * 0.2, y * 0.12, 32, P, 33, 2)); const v = 0.42 + (l - LUM[2]) * 0.95 + (t - 0.5) * 0.55 + rayure * 0.08; const a = rgb('#1c120b'), b = rgb('#49301d'), c = rgb('#6d4a2e'), u = borne(v) * 2; return [...[0, 1, 2].map((z) => u < 1 ? mix(a[z], b[z], u) : mix(b[z], c[z], u - 1)), 1]; }), { q: 82 }); },
  ardoise: async () => { const P = 512, h = (x, y) => { const w = 14 * (fbm(x, y, 64, P, 3, 3) - 0.5), [, b] = cellules(x + w, y * 2 + w, 128, 1024, 5), s = fbm(x * 0.5, y * 2, 64, P * 2, 7, 4); return 5 * s + 1.8 * doux(0, 0.045, b) + 0.6 * fbm(x, y, 8, P, 9, 2); };
    await ecrit('ardoise', P, P, calcul(P, P, (x, y) => { const v = 0.5 + (eclaire(h, x, y, 1) - LUM[2]) * 0.9 + (fbm(x, y, 128, P, 17, 3) - 0.5) * 0.4, u = borne(v) * 2, a = rgb('#101315'), b = rgb('#242a2e'), c = rgb('#454f56'); return [...[0, 1, 2].map((z) => u < 1 ? mix(a[z], b[z], u) : mix(b[z], c[z], u - 1)), 1]; }), { q: 80 }); },
  parchemin: async () => { const P = 512, h = (x, y) => 1.4 * fbm(x, y, 64, P, 3, 5) + 0.35 * bruit(x, y * 6, 16, P * 6, 5);
    await ecrit('parchemin', P, P, calcul(P, P, (x, y) => { const t = fbm(x, y, 256, P, 2, 4), f = fbm(x, y, 8, P, 14, 2), fibre = bruit(x, y * 8, 32, P * 8, 23), tache = doux(0.62, 0.8, fbm(x + 90, y, 128, P, 44, 4)), v = 0.62 + (eclaire(h, x, y, 1.1) - LUM[2]) * 0.7 + (t - 0.5) * 0.55 + (f - 0.5) * 0.1 + (fibre - 0.5) * 0.06 - tache * 0.13, a = rgb('#a98a57'), b = rgb('#d9c49a'), c = rgb('#ecdfbd'), u = borne(v) * 2; return [...[0, 1, 2].map((z) => u < 1 ? mix(a[z], b[z], u) : mix(b[z], c[z], u - 1)), 1]; }), { q: 84 }); },
  // remplissage peint des barres : niveaux de gris, multiplié par la couleur (background-blend-mode)
  plein: async () => { const L = 512, H = 64; await ecrit('plein', L, H, calcul(L, H, (x, y) => { const v = y / H, coup = fbm(x * 0.35 + 8 * sin(y / 11), y * 2.4, 32, 1024, 5, 4), veine = doux(0.6, 0.75, fbm(x + y * 1.6, y * 3, 64, 1024, 9, 3)); const l = mix(1.02, 0.6, doux(0.1, 1, v)) + 0.2 * exp(-(((v - 0.2) / 0.1) ** 2)) + (coup - 0.5) * 0.36 + veine * 0.1; const g = borne(l) * 255; return [g, g, g, 1]; }), { q: 85 }); },
  // lavis d'encre derrière les textes posés sur l'image du jeu
  encre: async () => { const L = 1024, H = 256; await ecrit('encre', L, H, calcul(L, H, (x, y) => { const u = x / L, v = y / H, b = fbm(x * 0.5, y * 2.6, 64, 1024, 4, 5), g = fbm(x * 0.4, y * 5, 32, 2048, 14, 3), bx = doux(0, 0.3, u + (b - 0.5) * 0.18) * doux(1, 0.7, u - (b - 0.5) * 0.18), by = doux(0.02, 0.36, v + (g - 0.5) * 0.3) * doux(0.98, 0.64, v - (b - 0.5) * 0.3); const a = borne(bx * by * (0.86 + (b - 0.5) * 0.5)); return [17, 12, 8, a * 0.92]; }), { q: 70 }); },
  // vie basse : bords gorgés de sang

  // cadre de fenêtre : filet de laiton, coins rivetés, piqûre dans le cuir. 9 tranches, 84 px (affiché 42 px)
  cadre: async () => { const L = 240, C = 84, t = 24;                                              // la tranche du milieu (72 px) se répète
    const bord = coque(boite(L / 2, L / 2, L / 2 - 8, L / 2 - 8, 6), 5), coin = coins(union(moins(boite(38, 38, 36, 36, 5), rond(80, 80, 40)), rond(30, 30, 24)), L, L);
    const filet = coins((x, y) => abs(moins(boite(38, 38, 36, 36, 5), rond(80, 80, 40))(x, y) + 7) - 1, L, L), piq = (x, y) => { const q = (p) => { const m = mod(p - C, t); return abs(m - t / 2) - 7.5; }, e = 25; return coins((a, b) => (a > C - 2 || b > C - 2) ? min(hypot(max(0, q(x)), abs(b - e)) - 2, hypot(max(0, q(y)), abs(a - e)) - 2) : 9, L, L)(x, y); };
    await ecrit('cadre', L, L, peindre(L, L, [
      { f: moins(boite(L / 2, L / 2, L / 2 - 4, L / 2 - 4, 7), boite(L / 2, L / 2, L / 2 - 19, L / 2 - 19, 3)), m: 'cuir', biseau: 5, haut: 1.5, clair: -0.24, grain: 0.3, ombre: 6 },
      { f: bord, m: 'laiton', biseau: 5, haut: 4.4, profil: 'dome', grain: 0.5, use: 0.75, ombre: 5 },
      { f: piq, m: 'cuir', biseau: 2, haut: 2, profil: 'dome', clair: 0.5, use: 0, grain: 0, ombre: 3, lisere: 0.2 },
      { f: coin, m: 'laiton', biseau: 5, haut: 4, grain: 0.5, coups: 0.5, use: 0.7, ombre: 7, grave: (x, y) => 2.4 * doux(1.2, -0.6, filet(x, y)) },
      ...quatre(28, 28, L, L).map(([x, y]) => rivet(x, y, 8.5)),
    ], { periode: 96, ombreDehors: 0.5 })); },
  // petit cadre : infobulles, invites, encarts. Tranche de 40 px (affiché 20 px)
  'cadre-fin': async () => { const L = 128; await ecrit('cadre-fin', L, L, peindre(L, L, [
      { f: coque(boite(64, 64, 58, 58, 4), 3.6), m: 'laiton', biseau: 3.6, haut: 3.2, profil: 'dome', grain: 0.4, use: 0.8, ombre: 4 },
      { f: coins(moins(boite(18, 18, 16, 16, 3), rond(38, 38, 15)), L, L), m: 'laiton', biseau: 4, haut: 3, grain: 0.4, use: 0.6, ombre: 5 },
      ...quatre(13.5, 13.5, L, L).map(([x, y]) => rivet(x, y, 4.6)),
    ], { periode: 64, ombreDehors: 0.5 })); },
  // bouton de cuir cerclé de laiton. Tranche de 32 px (affiché 16 px)
  bouton: async () => { for (const [nom, m, metal] of [['bouton', 'cuir', 'laiton'], ['bouton-cire', 'cire', 'laiton'], ['bouton-pierre', 'ardoise', 'fer']]) { const L = 128, H = 104, f = moins(boite(64, 52, 60, 48, 5), coins(rond(2, 2, 11), L, H)); await ecrit(nom, L, H, peindre(L, H, [
      { f, m: metal, biseau: 6, haut: 5, profil: 'dome', grain: 0.4, use: 0.7, ombre: 5 },
      { f: gonfle(f, -7), m, biseau: 9, haut: 5, grain: 1.3, coups: 0.7, clair: m === 'cuir' ? 0.02 : 0, use: 0.5, ombre: 0, lisere: 0.75 },
    ], { periode: 64, ombreDehors: 0.55 })); } },
  // rainure de barre : ardoise creusée, embouts de laiton. Tranches 28 / 14 px
  barre: async () => { const L = 160, H = 64, bout = (s) => poly([s ? L : 0, 4], [s ? L - 20 : 20, 1], [s ? L - 27 : 27, H / 2], [s ? L - 20 : 20, H - 1], [s ? L : 0, H - 4], [s ? L - 6 : 6, H / 2]); await ecrit('barre', L, H, peindre(L, H, [
      { f: coque(boite(L / 2, H / 2, L / 2 - 10, H / 2 - 5, 2), 4), m: 'laiton', biseau: 4, haut: 3.8, profil: 'dome', grain: 0.4, use: 0.85, ombre: 4 },
      { f: bout(0), m: 'laiton', biseau: 5, haut: 4, grain: 0.4, use: 0.5, ombre: 5 }, { f: bout(1), m: 'laiton', biseau: 5, haut: 4, grain: 0.4, use: 0.5, ombre: 5 },
    ], { periode: 64, ombreDehors: 0.6 })); },
  // emplacement : creux d'ardoise et cadre de la rareté
  case: async () => { const L = 144, c = L / 2; for (const [nom, m] of [['case', 'fer'], ['case-laiton', 'laiton'], ...['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'].map((r) => ['case-' + r, r])]) {
      const riche = ['epique', 'legendaire', 'relique', 'case-laiton'].includes(m), ext = moins(boite(c, c, c - 5, c - 5, 7), coins(rond(0, 0, 13), L, L)), dedans = boite(c, c, c - 14, c - 14, 3);
      await ecrit(nom, L, L, peindre(L, L, [
        { f: moins(ext, dedans), m, biseau: 5, haut: 4.4, profil: 'dome', grain: 0.4, use: 0.55, ombre: 4 },
        ...(riche ? [{ f: coins(poly([7, 7], [34, 9], [25, 16], [17, 17], [16, 25], [9, 34]), L, L), m, biseau: 5, haut: 4, grain: 0.3, use: 0.2, clair: 0.05, ombre: 4 }] : []),
        ...(m === 'relique' || m === 'legendaire' ? [[c, 9], [c, L - 9], [9, c], [L - 9, c]].map(([x, y]) => ({ f: losange(x, y, 10, 10), m, biseau: 6, haut: 5, grain: 0, use: 0, clair: 0.08, ombre: 4 })) : []),
      ], { periode: 48, ombreDehors: 0.4 })); } },
  // médaillon du portrait : anneau, crans, écusson du niveau
  portrait: async () => { const L = 288, c = 144, R = 118, an = coque(rond(c, c, R), 11);
    const crans = (x, y) => { const a = Math.atan2(y - c, x - c), k = PI / 12, m = mod(a + k / 2, k) - k / 2, r = hypot(x - c, y - c); return hypot(abs(m) * r, max(0, abs(r - R) - 4)) - 1.6; };
    const pointe = (a) => { const s = sin(a), k = cos(a), p = (r, w) => [c + s * r + k * w, c - k * r + s * w]; return poly(p(R + 24, 0), p(R + 7, 13), p(R - 13, 7), p(R - 17, 0), p(R - 13, -7), p(R + 7, -13)); };
    await ecrit('portrait', L, L, peindre(L, L, [
      { f: coque(rond(c, c, R - 13), 5), m: 'fer', biseau: 5, haut: 3, profil: 'dome', clair: -0.12, grain: 0.3, ombre: 8 },
      { f: an, m: 'laiton', biseau: 9, haut: 8, profil: 'dome', grain: 0.6, coups: 0.3, use: 0.7, ombre: 7, grave: (x, y) => 3 * doux(1, -1, crans(x, y)) },
      ...[0, PI / 2, -PI / 2].map((a) => ({ f: pointe(a), m: 'laiton', biseau: 7, haut: 6, grain: 0.3, use: 0.3, ombre: 6 })),
    ], { periode: 96, ombreDehors: 0.6 })); },
  ecusson: async () => { const L = 112, H = 96, f = poly([6, 10], [30, 5], [56, 10], [82, 5], [106, 10], [100, 56], [56, 92], [12, 56]); await ecrit('ecusson', L, H, peindre(L, H, [
      { f, m: 'laiton', biseau: 7, haut: 6, profil: 'dome', grain: 0.4, use: 0.6, ombre: 5 }, { f: gonfle(f, -9), m: 'ardoise', biseau: 5, haut: -3, grain: 0.8, use: 0.3, ombre: 0, lisere: 0.8 }], { periode: 48, ombreDehors: 0.6 })); },
  // anneau de la mini-carte
  carte: async () => { const L = 480, c = 240, R = 212, crans = (x, y) => { const a = Math.atan2(y - c, x - c), r = hypot(x - c, y - c), k = PI / 36, m = mod(a + k / 2, k) - k / 2, gros = abs(mod(a + PI / 8, PI / 4) - PI / 8) < 0.02; return hypot(abs(m) * r, max(0, abs(r - R + 1) - (gros ? 7 : 3))) - (gros ? 2 : 1.3); };
    const griffe = (a) => { const s = sin(a), k = cos(a), p = (r, w) => [c + s * r + k * w, c - k * r + s * w]; return union(poly(p(R + 24, 0), p(R + 12, 26), p(R - 8, 34), p(R - 13, 18), p(R - 20, 0), p(R - 13, -18), p(R - 8, -34), p(R + 12, -26))); };
    await ecrit('carte', L, L, peindre(L, L, [
      { f: coque(rond(c, c, R - 13), 5), m: 'fer', biseau: 5, haut: 3, profil: 'dome', clair: -0.15, grain: 0.3, ombre: 14 },
      { f: coque(rond(c, c, R), 12), m: 'laiton', biseau: 9, haut: 8, profil: 'dome', grain: 0.7, coups: 0.3, use: 0.8, ombre: 6, grave: (x, y) => 2.6 * doux(1, -1, crans(x, y)) },
      ...[0.25, 0.75, 1.25, 1.75].flatMap((q) => [{ f: griffe(q * PI), m: 'laiton', biseau: 7, haut: 6, grain: 0.4, use: 0.5, ombre: 7 }, rivet(c + sin(q * PI) * (R + 1), c - cos(q * PI) * (R + 1), 8)]),
    ], { periode: 96, ombreDehors: 0.6 })); },
  // cadre des grandes barres de boss : embouts en fer de lance. Tranches gauche et droite de 120 px
  boss: async () => { const L = 360, H = 104, y = H / 2, bout = (s) => { const X = (v) => (s ? L - v : v); return [
        { f: poly([X(0), y], [X(34), y - 15], [X(58), y - 44], [X(84), y - 30], [X(116), y - 30], [X(104), y], [X(116), y + 30], [X(84), y + 30], [X(58), y + 44], [X(34), y + 15]), m: 'laiton', biseau: 9, haut: 8, grain: 0.7, coups: 0.4, use: 0.6, ombre: 8, grave: (a, b) => 2.6 * doux(1.2, -0.8, abs(poly([X(18), y], [X(42), y - 10], [X(62), y - 31], [X(84), y - 21], [X(98), y - 21], [X(90), y], [X(98), y + 21], [X(84), y + 21], [X(62), y + 31], [X(42), y + 10])(a, b)) - 0.8) },
        { f: losange(X(66), y, 16, 20), m: 'sang', biseau: 12, haut: 10, grain: 0, use: 0, clair: 0.06, ombre: 5 }]; };
    await ecrit('boss', L, H, peindre(L, H, [
      { f: coque(boite(L / 2, y, L / 2 - 70, 27, 2), 5), m: 'laiton', biseau: 5, haut: 4.6, profil: 'dome', grain: 0.4, use: 0.8, ombre: 5 }, ...bout(0), ...bout(1)], { periode: 96, ombreDehors: 0.6 })); },
  // filet ornemental sous les titres
  filet: async () => { const L = 960, H = 48, c = L / 2, y = H / 2, fin = (x, b) => abs(b - y) - 2.1 * sqrt(borne(1 - abs(x - c) / (c - 4))), petits = [70, 96].flatMap((d) => [-1, 1].map((s) => losange(c + s * d, y, 8 - d / 24, 8 - d / 24)));
    await ecrit('filet', L, H, peindre(L, H, [
      { f: moins(fin, boite(c, y, 34, 20)), m: 'laiton', biseau: 2.1, haut: 2.4, profil: 'dome', grain: 0.1, use: 0.2, clair: 0.08, ombre: 3 },
      ...petits.map((f) => ({ f, m: 'laiton', biseau: 5, haut: 4, grain: 0, use: 0.1, ombre: 3 })),
      { f: coque(losange(c, y, 26, 20), 2.4), m: 'laiton', biseau: 2.6, haut: 3, profil: 'dome', grain: 0.1, use: 0.2, ombre: 4 }, { f: losange(c, y, 13, 10.5), m: 'laiton', biseau: 9, haut: 8, grain: 0, use: 0, clair: 0.05, ombre: 3 }], { periode: 64, ombreDehors: 0.5 })); },
  // sceau de cire
  cire: async () => { const L = 176, c = 88, f = (x, y) => { const a = Math.atan2(y - c, x - c); return hypot(x - c, y - c) - 70 - 5 * sin(a * 3 + 1) - 4 * sin(a * 5 + 2.2) - 2.5 * sin(a * 9); }; await ecrit('cire', L, L, peindre(L, L, [
      { f, m: 'cire', biseau: 20, haut: 13, profil: 'dome', grain: 0.9, use: 0.2, ombre: 9, lisere: 0.3 }, { f: rond(c, c, 50), m: 'cire', biseau: 7, haut: -6, grain: 0.7, use: 0.1, ombre: 0, lisere: 0.25 }, { f: coque(rond(c, c, 41), 2), m: 'cire', biseau: 2.4, haut: 2.6, profil: 'dome', grain: 0, clair: 0.12, use: 0, ombre: 2, lisere: 0.1 }], { periode: 88, ombreDehors: 0.6 })); },
  // feuille de parchemin aux bords usés. Tranche de 64 px (affiché 32 px), milieu répété
  feuille: async () => { const L = 384, P = 128, m = 14, dent = (t, s) => 5 * (bruit(t, 7.5, 32, P, s) - 0.5) + 5 * (bruit(t, 3.5, 8, P, s + 1) - 0.5) + 3 * doux(0.74, 0.86, bruit(t, 11.5, 16, P, s + 2));
    const d = (x, y) => max(m + dent(y, 1) - x, x - (L - m - dent(y, 11)), m + dent(x, 21) - y, y - (L - m - dent(x, 31))), lisse = boite(L / 2, L / 2, L / 2 - m, L / 2 - m, 16);
    const p = await sharp(path.join(SORTIE, 'parchemin.webp')).ensureAlpha().raw().toBuffer();
    // le milieu (256 px) se répète : on fond ses bords l'un dans l'autre pour qu'aucune couture ne se voie
    const lit = (x, y, z) => p[(mod(y, 512) * 512 + mod(x, 512)) * 4 + z], raccord = (x, y, z) => { const u = mod(x, 256), v = mod(y, 256), a = doux(176, 256, u), b = doux(176, 256, v); return mix(mix(lit(u, v, z), lit(u - 256, v, z), a), mix(lit(u, v - 256, z), lit(u - 256, v - 256, z), a), b); };
    await ecrit('feuille', L, L, calcul(L, L, (x, y) => { const e = d(x, y), a = doux(0.8, -0.8, e), brun = doux(-40, 0, lisse(x, y)) * 0.6 + doux(-9, 0, e) * 0.5, lum = 1 + 0.14 * doux(-6, -3, d(x + 2, y + 3)) * doux(0, -3, e); const o = 0.5 * doux(9, -3, d(x - 3, y - 6)); const q = [0, 1, 2].map((z) => mix(raccord(x, y, z) * lum, [64, 38, 16][z], borne(brun) * 0.72)); const A = a + o * (1 - a); return A <= 0 ? [0, 0, 0, 0] : [...q.map((v) => (v * a) / A), A]; }), { q: 86 }); },
};
const voulu = process.argv.slice(2);
for (const [n, f] of Object.entries(OEUVRES)) if (!voulu.length || voulu.includes(n)) await f();
