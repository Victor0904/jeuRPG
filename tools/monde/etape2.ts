// Étape 2 : styles de zone, érosion fine, lac, rivières, lieux, routes. 513² → 2049² (3 m). npx tsx tools/monde/etape2.ts
import fs from 'node:fs';
import { bruit, clamp, DEMI, doubler, eboulement, flou, gouttes, lerp, lire, pas, pente, smooth, Tas, type G } from './grille';
import { COULEES, LAC, LIAISONS, LIEUX, PORTES, RIVIERES, VOLCAN } from './plan';
import { zones } from './zones';
import { rivage } from './etape1';
import { emprises, PLANCHER, village, VILLAGES } from '../../src/world/settlements';
import type { Poi } from '../../src/world/types';
import type { Pont } from '../../src/world/settlements';

type P2 = [number, number]; type P4 = [number, number, number, number];
const t0 = Date.now(), dit = (s: string) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', s);
const lit = (f: string) => { const b = fs.readFileSync('captures/monde/' + f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const B = bruit(3), B2 = bruit(8), C = bruit(21), D = bruit(34);
const poi = (id: string) => LIEUX.find((l) => l.id === id)!;

// ───────── 1025² : styles de zone
let n = 1025, h: G = doubler(lit('etape1.f32'), 513);
const pentes = flou(pente(h, n), n, 3, 1), proche = new Float32Array(n * n).fill(0); // 1 près d'un lieu ou d'un axe de circulation
{
  const segs: [P2, P2, number][] = []; const pt = (id: string): P2 => PORTES[id] ?? [poi(id).x, poi(id).z];
  for (const [a, b, w, via] of LIAISONS) { const l = [pt(a), ...(via ?? []), pt(b)]; for (let i = 1; i < l.length; i++) segs.push([l[i - 1], l[i], w >= 5 ? 70 : 40]); }
  const p = pas(n), tache = (x: number, z: number, R: number) => { const i0 = Math.max(0, Math.floor((x - 2 * R + DEMI) / p)), i1 = Math.min(n - 1, (x + 2 * R + DEMI) / p), j0 = Math.max(0, Math.floor((z - 2 * R + DEMI) / p)), j1 = Math.min(n - 1, (z + 2 * R + DEMI) / p); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = 1 - smooth(R, 2 * R, Math.hypot(i * p - DEMI - x, j * p - DEMI - z)), k = j * n + i; if (v > proche[k]) proche[k] = v; } };
  for (const l of LIEUX) tache(l.x, l.z, l.r * 1.25 + 10);
  for (const [a, b, R] of segs) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= L; t += R * 0.7) tache(lerp(a[0], b[0], t / L), lerp(a[1], b[1], t / L), R); }
}
const poids = (x: number, z: number, e = 90) => { const { d, a } = zones(x, z); let t = 0; const w: Record<string, number> = {}; for (const q of d) { const v = Math.exp(-(q.d - a.d) / e); w[q.id] = v; t += v; } for (const k in w) w[k] /= t; return w; };
const masque = new Float32Array(n * n);
const marche = (v: number, H: number, k: number) => { const q = Math.floor(v / H), f = v / H - q; return (q + smooth(k, 1, f)) * H; };
for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
  const x = i * pas(n) - DEMI, z = j * pas(n) - DEMI, r = rivage(x, z), loin = 1 - proche[k]; if (r < -30) continue;
  const w = poids(x, z), mont = smooth(0.12, 0.45, pentes[k]), c = smooth(0, 90, r); let y = h[k];
  // rugosité générale : petites bosses partout, arêtes en montagne
  y += c * ((B.crete(x / 120, z / 120, 4) - 0.45) * 26 * mont + B.fbm(x / 75, z / 75, 3) * (1.6 + 4 * mont) * (1 - w.fangebrume));
  // collines rondes de Valdoré et du bassin
  y += c * (w.valdore + w.hautebrise) * loin * 9 * smooth(-0.1, 0.5, B2.fbm(x / 260, z / 260, 2));
  // Ambrelune : vallons serrés
  y += c * w.ambrelune * loin * (B.crete(x / 330, z / 330, 3) - 0.5) * 24;
  // désert : mesas à gradins, canyons, dunes asymétriques
  if (w.cendrecarlate > 0.02) {
    const e = w.cendrecarlate * c, m = C.fbm(x / 340 + 2, z / 340, 3) + 0.10 * C.n(x / 60, z / 60), t1 = smooth(0.02, 0.1, m - 0.08 * (1 - loin)), t2 = smooth(0.2, 0.26, m), t3 = smooth(0.34, 0.39, m);
    const mesa = (t1 * 19 + t2 * 21 + t3 * 16) * loin, can = smooth(0.05, 0.018, Math.abs(D.fbm(x / 1150, z / 1150, 3))) * 24 * smooth(-0.12, 0.12, D.n(x / 520 + 9, z / 520)) * loin * (1 - t2);
    const u = (x * 0.8 + z * 0.6) / 62 + 1.3 * D.fbm(x / 260, z / 260, 2), f = u - Math.floor(u), dune = (f < 0.72 ? f / 0.72 : (1 - f) / 0.28) * (2.5 + 4 * smooth(-0.3, 0.4, D.n(x / 300, z / 300)));
    const roc = marche(y + mesa, 8.5, 0.45); y = lerp(y, lerp(y + mesa, roc, 0.75 * smooth(0.2, 0.5, pentes[k] + t1 * (1 - t3)) * loin) - can + dune * (1 - t1) * (0.35 + 0.65 * loin) * (1 - mont), e);
  }
  // marais : à fleur d'eau, buttes et mares
  if (w.fangebrume > 0.02) { const m = 0.22 + 1.5 * B.fbm(x / 95, z / 95, 3) + 0.8 * B2.fbm(x / 28, z / 28, 2) + 0.75 * proche[k], q = smooth(0.35, 0.7, w.fangebrume) * smooth(26, 9, y); y = lerp(y, Math.max(-2.2, m), q); }
  // Obsidienne : coulées figées en marches, orgues
  if (w.obsidienne > 0.02) { const m = B2.crete(x / 170, z / 170, 3); y += w.obsidienne * loin * (marche((m - 0.35) * 34, 6, 0.6)) * (0.4 + 0.6 * mont); }
  // volcan
  { const dv = Math.hypot(x - VOLCAN.x, z - VOLCAN.z) + 34 * B.fbm(x / 150, z / 150, 3), q = dv / VOLCAN.r;
    if (q < 1.25) {
      const ang = Math.atan2(z - VOLCAN.z, x - VOLCAN.x), rav = (0.5 + 0.5 * B.n(ang * 5.1, q * 1.3)) * 26 * smooth(0.12, 0.45, q) * smooth(1.2, 0.6, q);
      const cone = lerp(150, VOLCAN.sommet + 16 * B2.n(ang * 1.7, 3), clamp(1.08 - q * 1.02) ** 1.55) - rav, dc = VOLCAN.cratere * (1 + 0.12 * B.n(ang * 1.4, 9));
      let v = Math.max(y * smooth(0.55, 1.2, q) + cone * (1 - smooth(0.55, 1.2, q)), cone);
      if (dv < dc) v = Math.min(v, lerp(VOLCAN.lave - 14, VOLCAN.sommet - 6, smooth(0.55, 1, dv / dc))); y = lerp(v, y, smooth(1.0, 1.25, q));
    } }
  // hautes parois : strates douces, lisibles de loin
  y = lerp(y, marche(y, 14, 0.35), 0.35 * mont * smooth(120, 200, y) * (1 - w.cendrecarlate));
  h[k] = y; masque[k] = c * (0.18 + 0.82 * mont) * (1 - w.fangebrume) * (1 - 0.8 * w.cendrecarlate);
}
dit('styles'); gouttes(h, n, 420000, masque, 4, { capacite: 4.5, vie: 60 }); eboulement(h, n, 1.25, 6); dit('érosion 1025²');

// ───────── 2049²
h = doubler(h, n); { const m2 = doubler(masque, n); n = 2049; const p = pas(n); for (let k = 0; k < h.length; k++) if (m2[k] > 0.02) { const x = (k % n) * p - DEMI, z = ((k / n) | 0) * p - DEMI; h[k] += m2[k] * B.fbm(x / 21, z / 21, 2) * 1.7; } gouttes(h, n, 900000, m2, 9, { capacite: 3.2, vie: 36, rayon: 2 }); eboulement(h, n, 1.5, 3); }
dit('érosion 2049²');
const p = pas(n), N = n * n, ix = (v: number) => clamp(Math.round((v + DEMI) / p), 0, n - 1);
/** Parcourt les cellules à moins de R de (x, z). */
const autour = (x: number, z: number, R: number, f: (k: number, d: number, cx: number, cz: number) => void) => { for (let j = ix(z - R); j <= ix(z + R); j++) for (let i = ix(x - R); i <= ix(x + R); i++) { const cx = i * p - DEMI, cz = j * p - DEMI, d = Math.hypot(cx - x, cz - z); if (d <= R) f(j * n + i, d, cx, cz); } };

// ───────── Lac-Miroir
const NIL = -1e4, eau = new Float32Array(N).fill(NIL);
const lacQ = (x: number, z: number) => { const a = Math.atan2(z - LAC.z, x - LAC.x); return Math.hypot(x - LAC.x, z - LAC.z) / (LAC.r * (1 + 0.16 * B.n(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4) + 0.05 * B.n(x / 60, z / 60))); };
autour(LAC.x, LAC.z, LAC.r * 2, (k, _d, x, z) => {
  const q = lacQ(x, z), i = poi('ilot_noye'), di = Math.hypot(x - i.x, z - i.z);
  if (q < 1) h[k] = Math.max(LAC.niveau - LAC.fond * (1 - q ** 2.4) - 0.2, LAC.niveau + 3.2 * (1 - (di / 23) ** 2)); else h[k] = lerp(LAC.niveau + 0.1 + (q - 1) * 9, h[k], smooth(1, 1.5, q));
  if (q < 1.1) eau[k] = LAC.niveau;
});

// ───────── Rivières et lave : polylignes lissées, méandres, profil décroissant
function courbe(pts: P2[], ecart: number): P2[] { const o: P2[] = [], g = (i: number) => pts[clamp(i, 0, pts.length - 1)]; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / ecart)); for (let q = 0; q < m; q++) { const t = q / m, f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); } } o.push(pts.at(-1)!); return o; }
const meandres = (l: P2[], amp: number, seed: number): P2[] => l.map(([x, z], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = amp * B.fbm(i / 11 + seed, seed * 3.7, 2) * smooth(0, 8, i) * smooth(0, 8, l.length - 1 - i); return [x - (b[1] - a[1]) / L * e, z + (b[0] - a[0]) / L * e]; });
const dRiv = new Float32Array(N).fill(1e4); // distance au bord de l'eau courante (négatif = dedans)
const rivieres = RIVIERES.map((r, ri) => {
  const l = meandres(courbe(r.pts, 9), 95, ri + 1), nn = l.length, y = l.map(([x, z]) => lire(h, n, x, z) - 1.1), w = l.map((_, i) => lerp(r.w[0], r.w[1], i / nn));
  if (r.depart !== undefined) y[0] = r.depart; for (let i = 1; i < nn; i++) y[i] = Math.min(y[i], y[i - 1] - 0.004); if (r.arrivee !== undefined) for (let i = 0; i < nn; i++) y[i] = Math.max(y[i], r.arrivee);
  for (let t = 0; t < 14; t++) for (let i = 1; i < nn - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
  const pts = l.map(([x, z], i): P4 => [x, z, y[i], w[i]]), R = 62, dm = new Map<number, [number, number]>();
  for (let i = 0; i < nn; i++) autour(l[i][0], l[i][1], w[i] / 2 + R, (k, d) => { const e = d - w[i] / 2, o = dm.get(k); if (!o || e < o[0]) dm.set(k, [e, i]); });
  for (const [k, [e, i]] of dm) {
    if (eau[k] === LAC.niveau && e > 0) continue; const hw = w[i] / 2, prof = 0.9 + hw * 0.16;
    if (e < 0) h[k] = Math.min(h[k], y[i] - prof * (1 - (1 + e / hw) ** 2) - 0.25);
    else { const berge = y[i] + 0.35 + Math.max(0, e - 2) * 0.09 + Math.max(0, e - 10) ** 1.35 * 0.06; h[k] = e < 9 && h[k] < berge ? lerp(berge, h[k], smooth(3, 9, e)) : Math.min(h[k], lerp(berge, h[k], smooth(22, R, e))); }
    if (e < 7) { if (eau[k] !== LAC.niveau || y[i] < LAC.niveau - 0.05) eau[k] = eau[k] === NIL ? y[i] : Math.max(eau[k], y[i]); } if (e < dRiv[k]) dRiv[k] = e;
  }
  return { name: r.name, pts };
});
const lave = COULEES.map((r, ri) => {
  const l = meandres(courbe(r.pts, 9), 50, ri + 20), nn = l.length, y = l.map(([x, z]) => lire(h, n, x, z) - 1.5), w = l.map((_, i) => lerp(r.w[0], r.w[1], i / nn)); for (let i = 1; i < nn; i++) y[i] = Math.min(y[i], y[i - 1] - 0.02);
  for (let t = 0; t < 8; t++) for (let i = 1; i < nn - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
  for (let i = 0; i < nn; i++) autour(l[i][0], l[i][1], w[i] / 2 + 20, (k, d) => { const e = d - w[i] / 2; if (e < 5) eau[k] = Math.max(eau[k], y[i]); h[k] = e < 0 ? Math.min(h[k], y[i] - 0.8) : Math.min(h[k], lerp(y[i] + 0.7 + e * 0.15, h[k], smooth(5, 20, e))); if (e < dRiv[k]) dRiv[k] = e; });
  return { name: r.name, pts: l.map(([x, z], i): P4 => [x, z, y[i], w[i]]) };
});
autour(VOLCAN.x, VOLCAN.z, VOLCAN.cratere * 0.9, (k) => { if (h[k] < VOLCAN.lave + 2) eau[k] = VOLCAN.lave; h[k] = Math.max(h[k], VOLCAN.lave - 1); });
dit('eaux');

// ───────── Lieux : replats, puis falaise derrière les entrées
const moyenne = (x: number, z: number, R: number) => { let s = 0, c = 0; autour(x, z, R, (k) => { s += h[k]; c++; }); return s / c; };
const replat = (x: number, z: number, r: number, bord: number, y0: number, garde: number, f?: (k: number) => boolean) => autour(x, z, r + bord, (k, d) => { if (f && !f(k)) return; const w = 1 - smooth(r, r + bord, d); h[k] = lerp(h[k], y0 + (h[k] - y0) * garde, w); });
for (const l of LIEUX) {
  if (['autel_hautebrise', 'porte_failles', 'ilot_noye'].includes(l.id)) continue;
  const v = VILLAGES.some((q) => q.poi === l.id), marais = l.zone === 'fangebrume', gr = { capitale: 0.1, village: 0.22, donjon: 0.06, mine: 0.06, autel: 0.1, camp: 0.15, champion: 0.12, ruines: 0.15 }[l.kind as string] ?? 0.25;
  let y0 = moyenne(l.x, l.z, l.r * 0.9); if (l.id === 'hautebrise') y0 = 60; if (l.id === 'lac_suspendu') y0 -= 3; if (marais) y0 = ({ mare_mere_crapaude: 0.1, galeries_noyees: 2.6, clocher_englouti: -0.75, radeaux_ecailles: -0.35, barque_personne: -0.3 } as Record<string, number>)[l.id] ?? 1.15;
  if (l.id === 'ponton_reflets' || l.id === 'crique_contrebande') y0 = Math.min(y0, l.id === 'crique_contrebande' ? 1.8 : LAC.niveau + 2);
  const lacOk = (k: number) => eau[k] !== LAC.niveau || h[k] > LAC.niveau; // jamais de remblai dans le lac
  replat(l.x, l.z, l.r * (v ? 1.02 : 0.95), l.r * (v ? 0.7 : 0.9) + 14, y0, l.id === 'lac_suspendu' ? 0.01 : gr, lacOk);
  if (l.id === 'pont_vaseux') autour(l.x, l.z, l.r, (k, d) => { h[k] = lerp(-0.95 + 0.25 * B.n(k % 97 / 6, k / n / 6), h[k], smooth(l.r - 14, l.r - 3, d + 5 + 9 * B2.n((k % n) / 7, k / n / 7))); });
  if (l.kind === 'mine' || l.kind === 'donjon') falaise(l, y0);
}
function falaise(l: Poi, y0: number) {
  const s = Math.sin(l.yaw!), c = Math.cos(l.yaw!), temple = l.id === 'temple_englouti', H = temple ? 5 : l.kind === 'donjon' ? 21 : 17;
  autour(l.x, l.z, 120, (k, _d, x, z) => {
    const dx = x - l.x, dz = z - l.z, f = dx * s + dz * c, u = dx * c - dz * s, au = Math.abs(u);
    // cour plate devant l'entrée, massif rocheux derrière et sur les côtés
    const cour = (1 - smooth(20, 34, au)) * smooth(-9, -6, f) * (1 - smooth(24, 44, f)); h[k] = lerp(h[k], y0, cour);
    const fond = smooth(-7.5, -15, f + 0.012 * au * au * (au < 40 ? 1 : 0) - 1.5) * (1 - smooth(30, 78, au)) * (1 - smooth(46, 110, -f)); if (fond <= 0) return;
    const v = y0 + H * fond * (0.82 + 0.4 * B.fbm(x / 26, z / 26, 3)) + 2.5 * B2.n(x / 11, z / 11) * fond; h[k] = Math.max(h[k], v);
  });
}
// port de Hautebrise : la berge descend au lac devant l'ouverture des remparts
autour(-128, 0, 34, (k, d, x, z) => { if (eau[k] === LAC.niveau) { const t = smooth(-122, -134, x) * (1 - smooth(16, 30, Math.abs(z))); h[k] = Math.min(h[k], lerp(h[k], LAC.niveau - 2.2, t)); } else if (x < -112) h[k] = lerp(h[k], LAC.niveau + 1.2, smooth(-108, -124, x) * (1 - smooth(18, 32, d))); });
// socles des bâtiments
for (const e of emprises()) { if (Math.hypot(e.x - 1810, e.z - 1420) < 70) continue; const s = Math.sin(e.yaw), c = Math.cos(e.yaw), y0 = lire(h, n, e.x, e.z); autour(e.x, e.z, Math.hypot(e.hx, e.hz) + 9, (k, _d, x, z) => { const dx = x - e.x, dz = z - e.z, a = Math.abs(dx * c - dz * s) - e.hx, b = Math.abs(dx * s + dz * c) - e.hz, d = Math.max(a, b); if (d < 8) h[k] = lerp(y0, h[k], smooth(2.6, 8, d)); }); }
// étang de l'oasis de Tamarane
{ const o = poi('tamarane'), x0 = o.x - 34, z0 = o.z - 38; let niv = 0, c = 0; autour(x0, z0, 60, (k) => { niv += h[k]; c++; }); niv = niv / c - 0.4; autour(x0, z0, 70, (k, d, x, z) => { const q = d / (19 + 3.5 * B.n(x / 14, z / 14)); if (q < 1) h[k] = niv - 2.4 * (1 - q * q) - 0.1; else h[k] = lerp(niv + 0.35, h[k], smooth(1, 3.2, q)); if (q < 1.25) eau[k] = niv; }); }
dit('lieux');

// ───────── Routes : A* sur 513², coût de pente, réutilisation du réseau, lissage, déblai-remblai
const M = 513, q = pas(M), f4 = (n - 1) / (M - 1), hp = new Float32Array(M * M), interdit = new Uint8Array(M * M), riv = new Float32Array(M * M).fill(1), reseau = new Uint8Array(M * M);
const rafraichir = () => { for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) hp[j * M + i] = h[j * f4 * n + i * f4]; };
rafraichir();
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const x = i * q - DEMI, z = j * q - DEMI, k = j * f4 * n + i * f4, m = j * M + i, w = poids(x, z); let e = 1e4; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) e = Math.min(e, dRiv[clamp(k + b * n + a, 0, N - 1)]);
  if (e < 3) riv[m] = 26; else if (dRiv[k] < 26) riv[m] = 2.2;
  if (eau[k] === LAC.niveau || lacQ(x, z) < 1.06 && dRiv[k] > 14 || (w.fangebrume < 0.45 && h[k] < 1)) interdit[m] = 1; else if (w.fangebrume > 0.45 && h[k] < 0.35) riv[m] = Math.max(riv[m], h[k] < -1.8 ? 9 : 2);
}
for (const l of lave) for (const [x, z, , w] of l.pts) autourM(x, z, w / 2 + 16, (m) => { interdit[m] = 1; });
for (const v of VILLAGES) autourM(v.x, v.z, v.poi === 'hautebrise' ? 126 : Math.max(...v.entrees.map(([a, b]) => Math.hypot(a, b))) - 6, (m) => { interdit[m] = 2; });
for (const l of LIEUX) if (l.kind === 'mine' || l.kind === 'donjon') { const s = Math.sin(l.yaw!), c = Math.cos(l.yaw!); autourM(l.x, l.z, 60, (m, x, z) => { const f = (x - l.x) * s + (z - l.z) * c; if (f < 6) interdit[m] = 1; }); }
function autourM(x: number, z: number, R: number, f: (m: number, x: number, z: number) => void) { for (let j = 0; j < M; j++) { const cz = j * q - DEMI; if (Math.abs(cz - z) > R) continue; for (let i = 0; i < M; i++) { const cx = i * q - DEMI; if (Math.hypot(cx - x, cz - z) <= R) f(j * M + i, cx, cz); } } }
const cell = (x: number, z: number) => clamp(Math.round((z + DEMI) / q), 0, M - 1) * M + clamp(Math.round((x + DEMI) / q), 0, M - 1);
const PASDIR: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
function chemin(dep: P2[], arr: P2[]): number[] {
  const g = new Float64Array(M * M).fill(Infinity), pr = new Int32Array(M * M).fill(-1), tas = new Tas(M * M * 8), buts = new Set(arr.map((a) => cell(...a))), ferme = new Uint8Array(M * M), [bx, bz] = arr[0], eps = 0.38 * q;
  const heur = (m: number) => Math.hypot((m % M) - (bx + DEMI) / q, ((m / M) | 0) - (bz + DEMI) / q) * eps;
  for (const d of dep) { const m = cell(...d); g[m] = 0; tas.push(heur(m), m); }
  while (tas.n) {
    const m = tas.pop(); if (ferme[m]) continue; ferme[m] = 1; if (buts.has(m)) { const o = [m]; let a = m; while (pr[a] >= 0) o.push(a = pr[a]); return o.reverse(); }
    const i = m % M, j = (m / M) | 0;
    for (const [dx, dz] of PASDIR) { const a = i + dx, b = j + dz; if (a < 1 || b < 1 || a >= M - 1 || b >= M - 1) continue; const e = b * M + a; if (ferme[e] || (interdit[e] && !buts.has(e))) continue;
      const L = Math.hypot(dx, dz) * q, s = Math.abs(hp[e] - hp[m]) / L, c = L * (1 + (s / 0.1) ** 2 + (s > 0.45 ? 60 * s : 0)) * Math.max(riv[e], riv[m]) * (reseau[e] && reseau[m] ? 0.4 : 1), v = g[m] + c; if (v < g[e]) { g[e] = v; pr[e] = m; tas.push(v + heur(e), e); } }
  }
  return [];
}
interface Route { pts: P2[]; w: number; y?: number[]; fixe?: boolean }
const routes: Route[] = [], ponts: Pont[] = [];
for (const v of VILLAGES) for (const r of v.rues) routes.push({ pts: r.pts.map(([x, z]): P2 => [x + v.x, z + v.z]), w: r.w, fixe: true });
const acces = (id: string, versId: string): P2[] => {
  if (PORTES[id]) return [PORTES[id]]; const v = village(id), l = poi(id); if (v) return v.entrees.map(([x, z]): P2 => [x + v.x, z + v.z]);
  if (l.kind === 'mine' || l.kind === 'donjon') return [[l.x + Math.sin(l.yaw!) * 26, l.z + Math.cos(l.yaw!) * 26]];
  const o = PORTES[versId] ?? [poi(versId).x, poi(versId).z], d = Math.hypot(o[0] - l.x, o[1] - l.z), k = Math.min(l.r * 0.75, 24); return [[l.x + (o[0] - l.x) / d * k, l.z + (o[1] - l.z) / d * k]];
};
const projeter = (x: number, z: number, filtre: (r: Route) => boolean): [number, number, number, Route | null] => { let b: [number, number, number, Route | null] = [x, z, 1e9, null]; for (const r of routes) if (filtre(r)) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], ux = r.pts[i][0] - ax, uz = r.pts[i][1] - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)), px = ax + ux * t, pz = az + uz * t, d = Math.hypot(px - x, pz - z); if (d < b[2]) b = [px, pz, d, r]; } return b; };
const plan: { l: P2[]; w: number }[] = [];
for (const [a, b, w, via] of LIAISONS) {
  const etapes: P2[][] = [acces(a, b), ...(via ?? []).map((v): P2[] => [v]), acces(b, a)]; let m: number[] = [], dep = etapes[0];
  for (let i = 1; i < etapes.length; i++) { const s = chemin(dep, etapes[i]); if (!s.length) { console.log('PAS DE CHEMIN', a, b, i); m = []; break; } m.push(...(m.length ? s.slice(1) : s)); dep = [[(s.at(-1)! % M) * q - DEMI, ((s.at(-1)! / M) | 0) * q - DEMI]]; }
  if (!m.length) continue;
  // ne garder que les tronçons neufs, raccordés au réseau existant
  let tr: number[] = []; const fin = (suivant?: number) => { if (tr.length > 1) { if (suivant !== undefined) tr.push(suivant); plan.push({ l: tr.map((c): P2 => [(c % M) * q - DEMI, ((c / M) | 0) * q - DEMI]), w }); tracer(plan.at(-1)!, a, b); } tr = []; };
  for (let i = 0; i < m.length; i++) { if (reseau[m[i]] && (i === 0 || reseau[m[i - 1]])) { fin(); tr = [m[i]]; } else { tr.push(m[i]); if (reseau[m[i]]) { const c = m[i]; tr.pop(); fin(c); tr = [c]; } } }
  fin();
  for (const c of m) for (const o of [0, 1, -1, M, -M]) reseau[c + o] = 1;
}
function tracer(t: { l: P2[]; w: number }, a: string, b: string) {
  let l = t.l; const r: Route = { pts: l, w: t.w };
  // extrémités : porte ou entrée exacte, sinon accroche sur la route existante
  const bouts = [...acces(a, b), ...acces(b, a)]; for (const i of [0, l.length - 1]) { const e = bouts.find((o) => Math.hypot(o[0] - l[i][0], o[1] - l[i][1]) < q * 1.2); if (e) l[i] = [...e]; else { const s = projeter(l[i][0], l[i][1], (o) => !o.fixe); if (s[2] < 30) l[i] = [s[0], s[1]]; } }
  // rééchantillonner à 8 m puis lisser
  const lisse = (it: number) => { for (let k = 0; k < it; k++) l = l.map((p, i) => (i && i < l.length - 1 ? [(l[i - 1][0] + 2 * p[0] + l[i + 1][0]) / 4, (l[i - 1][1] + 2 * p[1] + l[i + 1][1]) / 4] : p)); };
  const ech = (e: number) => { let L = 0; const s = [0]; for (let i = 1; i < l.length; i++) s.push(L += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const m = Math.max(2, Math.round(L / e)); let c = 1; l = Array.from({ length: m + 1 }, (_, i): P2 => { const d = L * i / m; while (c < s.length - 1 && s[c] < d) c++; const u = (d - s[c - 1]) / (s[c] - s[c - 1] || 1); return [lerp(l[c - 1][0], l[c][0], u), lerp(l[c - 1][1], l[c][1], u)]; }); };
  ech(8); lisse(22); ech(6); lisse(4);
  // ponts : là où la route passe au-dessus de l'eau courante, tronçon redressé
  const sur = l.map(([x, z]) => lire(dRiv, n, x, z)); for (let i = 1; i < l.length - 1; i++) if (sur[i] < 2.5) {
    let e = i; while (e < l.length - 2 && (sur[e + 1] < 2.5 || sur[Math.min(l.length - 1, e + 2)] < 2.5)) e++; const i0 = Math.max(0, i - 2), i1 = Math.min(l.length - 1, e + 2), A = l[i0], Z = l[i1], len = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
    for (let k = i0; k <= i1; k++) l[k] = [lerp(A[0], Z[0], (k - i0) / (i1 - i0)), lerp(A[1], Z[1], (k - i0) / (i1 - i0))];
    const mx = (A[0] + Z[0]) / 2, mz = (A[1] + Z[1]) / 2; let niv = -1e9; for (let k = i0; k <= i1; k++) niv = Math.max(niv, lire2(eau, l[k][0], l[k][1])); if (!ponts.some((o) => Math.hypot(o.x - mx, o.z - mz) < 18) && len < 90) { const pierre = t.w >= 5 || len > 19, L = pierre ? 22 : 12, m = Math.max(1, Math.round(len / L / 1.1)), s = Math.max(len / m / L, 0.9), a = Math.atan2(Z[0] - A[0], Z[1] - A[1]); for (let o = 0; o < m; o++) { const e = (o - (m - 1) / 2) * L * s; ponts.push({ x: mx + Math.sin(a) * e, z: mz + Math.cos(a) * e, yaw: a, len: L * s, y: niv + (pierre ? 1.35 : 0.85) * s, s, pierre }); } } i = e + 2;
  }
  r.pts = l;
  // profil en long : lissé, pente limitée, raccord aux routes déjà posées
  const y = l.map(([x, z]) => lire(h, n, x, z)), pt = l.map(([x, z]) => ponts.find((o) => Math.hypot(o.x - x, o.z - z) < o.len / 2 + 5)); const cale = () => l.forEach((_, i) => { const o = pt[i]; if (o) y[i] = Math.max(o.y - 0.05, y[i] > o.y + 3 ? o.y : o.y - 0.05); if (poids(l[i][0], l[i][1]).fangebrume > 0.4) y[i] = Math.max(y[i], 0.95); });
  cale(); const y0 = [...y], k0 = projeter(l[0][0], l[0][1], (o) => !!o.y)[2] < 6 || a[0] === '@', k1 = projeter(l.at(-1)![0], l.at(-1)![1], (o) => !!o.y)[2] < 6;
  for (let it = 0; it < 60; it++) { for (let i = 1; i < y.length - 1; i++) if (!pt[i]) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; if (k0) y[0] = y0[0]; if (k1) y[y.length - 1] = y0.at(-1)!; for (let i = 1; i < y.length; i++) { const s = 0.19 * 6; if (!pt[i]) y[i] = clamp(y[i], y[i - 1] - s, y[i - 1] + s); } for (let i = y.length - 2; i >= 0; i--) { const s = 0.19 * 6; if (!pt[i]) y[i] = clamp(y[i], y[i + 1] - s, y[i + 1] + s); } if (it % 10 === 9) cale(); }
  r.y = y; routes.push(r); terrasser(r); rafraichir();
}
/** Altitude de l'eau dans la cellule la plus proche ayant de l'eau. */
function lire2(g: G, x: number, z: number) { return Math.max(g[ix(z) * n + ix(x)], g[ix(z) * n + Math.min(n - 1, ix(x) + 1)], g[Math.min(n - 1, ix(z) + 1) * n + ix(x)]); }
function terrasser(r: Route) {
  const { pts, y, w } = r, m = new Map<number, [number, number]>();
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], ux = pts[i][0] - ax, uz = pts[i][1] - az, L = ux * ux + uz * uz || 1; autour(ax + ux / 2, az + uz / 2, w / 2 + 30, (k, _d, x, z) => { const t = clamp(((x - ax) * ux + (z - az) * uz) / L), d = Math.hypot(x - ax - ux * t, z - az - uz * t), o = m.get(k); if (!o || d < o[0]) m.set(k, [d, lerp(y![i - 1], y![i], t)]); }); }
  for (const [k, [d, c]] of m) { if (dRiv[k] < 1.5 || eau[k] === LAC.niveau) continue; const e = d - w / 2 - 1.6, dh = Math.abs(h[k] - c), bord = 5 + dh * 1.5; if (e < bord) h[k] = lerp(c, h[k], e <= 0 ? 0 : smooth(0, bord, e)); }
}
dit(`routes : ${routes.length} tronçons, ${ponts.length} ponts`);
eboulement(h, n, 1.9, 2);

// ───────── eau de mer et marais : partout où le relief est à moins de 12 m d'une cellule basse
{ const bas = new Uint8Array(N); for (let k = 0; k < N; k++) if (h[k] < 0.02) bas[k] = 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (eau[k] !== NIL) continue; let v = 0; for (let b = -3; b <= 3 && !v; b += 1) for (let a = -3; a <= 3; a++) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < n && z < n && bas[z * n + x]) { v = 1; break; } } if (v && h[k] < 14) eau[k] = 0; } }
fs.writeFileSync('captures/monde/etape2.f32', Buffer.from(h.buffer)); fs.writeFileSync('captures/monde/eau.f32', Buffer.from(eau.buffer)); fs.writeFileSync('captures/monde/driv.f32', Buffer.from(dRiv.buffer));
const c1 = (v: number) => Math.round(v * 10) / 10;
fs.writeFileSync('captures/monde/etape2.json', JSON.stringify({ routes: routes.map((r) => ({ w: r.w, fixe: r.fixe, pts: r.pts.map(([x, z]) => [c1(x), c1(z)]) })), ponts, rivieres, lave, plancher: PLANCHER }));
let mx = -1e9, mi = 1e9; for (const v of h) { mx = Math.max(mx, v); mi = Math.min(mi, v); } dit(`fini, altitudes ${mi.toFixed(0)} à ${mx.toFixed(0)} m`);
