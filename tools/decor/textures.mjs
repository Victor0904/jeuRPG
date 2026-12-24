// node tools/decor/textures.mjs dossierPeint : écrit public/assets/decor/tex/<matière>{,_n,_orm}.webp (1024) et la liste des couches.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { FEUILLAGES, SOLIDES } from './regles.mjs';
const peint = process.argv[2], OUT = 'public/assets/decor/tex', T = 1024;
fs.mkdirSync(OUT, { recursive: true });
const src = (f) => (f[0] === '@' ? path.join(peint, f.slice(1)) : f), img = (f) => sharp(src(f)).resize(T, T, { fit: 'fill', kernel: 'lanczos3' });
// matières trop sombres une fois l'occlusion appliquée : exposant < 1 = plus clair
const TON = { ecorce: [1, 1.17, 1.16], rochers_desert: [0.95, 0.9, 0.95] }; // ces textures du pack tirent trop sur le rouge
const CLARTE = { ecorce: 0.92, roche: 0.68, ecorce_torse: 0.74, ecorce_morte: 0.69, rochers: 0.66, rochers_desert: 0.55, paves: 0.7, moellon: 0.76, brique: 0.72, pierre: 0.82, basalte: 0.9 };
for (const [nom, c, n, orm, rug = 0.85, metal = 0] of SOLIDES) {
  const px = await img(c).removeAlpha().raw().toBuffer(), g = CLARTE[nom] ?? 1, t = TON[nom] ?? [1, 1, 1]; if (g !== 1) for (let i = 0; i < px.length; i++) px[i] = Math.min(255, 255 * (px[i] / 255) ** g * t[i % 3]);
  await sharp(px, { raw: { width: T, height: T, channels: 3 } }).webp({ quality: 86, smartSubsample: true, effort: 6 }).toFile(`${OUT}/${nom}.webp`);
  if (n) await img(n).removeAlpha().webp({ quality: 88, smartSubsample: true, effort: 6 }).toFile(`${OUT}/${nom}_n.webp`);
  if (orm) { // occlusion, rugosité, métal ; les cartes « Roughness » grises n'ont ni occlusion ni métal
    const { data } = await img(orm).removeAlpha().raw().toBuffer({ resolveWithObject: true }), complet = /ORM|_orm/.test(orm), ch = data.length / T / T, o = Buffer.alloc(T * T * 3);
    for (let i = 0; i < T * T; i++) { o[i * 3] = complet ? data[i * ch] : 255; o[i * 3 + 1] = data[i * ch + (ch > 1 ? 1 : 0)]; o[i * 3 + 2] = metal ? Math.min(255, data[i * ch + (ch > 2 ? 2 : 0)] * metal) : 0; }
    await sharp(o, { raw: { width: T, height: T, channels: 3 } }).webp({ quality: 82, effort: 6 }).toFile(`${OUT}/${nom}_orm.webp`);
  }
}
for (const [nom, f, peindre] of FEUILLAGES) {
  const { data } = await img(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (peindre) peindreFeuilles(data);
  baver(data);
  await sharp(data, { raw: { width: T, height: T, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, smartSubsample: true, effort: 6, exact: true }).toFile(`${OUT}/${nom}.webp`);
}
fs.writeFileSync('public/assets/decor/couches.json', JSON.stringify({ solides: SOLIDES.map(([n, , nn, o, r = 0.85]) => ({ n, nor: !!nn, orm: o ? true : r })), feuillages: FEUILLAGES.map(([n]) => n) }));

/** Les feuilles des packs sont des taches blanches unies : on peint chaque tache (nervure, base sombre, bord clair, ton propre). */
function peindreFeuilles(d) {
  const id = new Int32Array(T * T).fill(-1), taches = [], pile = [];
  for (let s = 0; s < T * T; s++) {
    if (id[s] >= 0 || d[s * 4 + 3] < 128) continue;
    const t = { n: 0, x: 0, y: 0, xx: 0, yy: 0, xy: 0 }, k = taches.push(t) - 1; id[s] = k; pile.push(s);
    while (pile.length) { const p = pile.pop(), x = p % T, y = (p / T) | 0; t.n++; t.x += x; t.y += y; t.xx += x * x; t.yy += y * y; t.xy += x * y;
      for (const q of [x > 0 ? p - 1 : -1, x < T - 1 ? p + 1 : -1, y > 0 ? p - T : -1, y < T - 1 ? p + T : -1]) if (q >= 0 && id[q] < 0 && d[q * 4 + 3] >= 128) { id[q] = k; pile.push(q); } }
  }
  for (const t of taches) { t.x /= t.n; t.y /= t.n; const a = t.xx / t.n - t.x * t.x, b = t.yy / t.n - t.y * t.y, c = t.xy / t.n - t.x * t.y; t.a = 0.5 * Math.atan2(2 * c, a - b); t.L = 2 * Math.sqrt((a + b) / 2 + Math.hypot((a - b) / 2, c)); t.l = 2 * Math.sqrt(Math.max(1, (a + b) / 2 - Math.hypot((a - b) / 2, c)));
    if (Math.cos(t.a) * (t.x - T / 2) + Math.sin(t.a) * (t.y - T / 2) < 0) t.a += Math.PI; t.ton = 0.84 + 0.16 * Math.abs(Math.sin(t.x * 12.9 + t.y * 7.3)); }
  const seul = taches.length < 4; // une seule grande palme (pin) : nervures en chevrons
  for (let p = 0; p < T * T; p++) {
    if (id[p] < 0) continue;
    const t = taches[id[p]], x = p % T - t.x, y = ((p / T) | 0) - t.y, u = (Math.cos(t.a) * x + Math.sin(t.a) * y) / t.L, v = (-Math.sin(t.a) * x + Math.cos(t.a) * y) / t.l;
    let k;
    if (seul) { const yy = ((p / T) | 0) / T, xx = Math.abs(p % T / T - 0.5), ch = Math.abs(((yy + xx * 0.7) * 22) % 1 - 0.5) * 2; k = 0.62 + 0.22 * ch + 0.22 * Math.min(1, xx * 3) - 0.12 * Math.exp(-xx * 90); }
    else k = t.ton * (0.80 + 0.13 * u + 0.10 * Math.abs(v) - 0.17 * Math.exp(-Math.abs(v) * 14) + (v < 0 ? 0.07 : 0));
    d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = Math.max(0, Math.min(255, 255 * k));
  }
}
/** Étend la couleur sous les bords transparents, sinon les mipmaps bavent en noir ou en blanc. */
function baver(d) {
  let front = []; const vu = new Uint8Array(T * T);
  for (let p = 0; p < T * T; p++) if (d[p * 4 + 3] > 100) { vu[p] = 1; front.push(p); }
  while (front.length) { const suiv = [];
    for (const p of front) { const x = p % T; for (const q of [x > 0 ? p - 1 : -1, x < T - 1 ? p + 1 : -1, p - T, p + T]) if (q >= 0 && q < T * T && !vu[q]) { vu[q] = 1; d[q * 4] = d[p * 4]; d[q * 4 + 1] = d[p * 4 + 1]; d[q * 4 + 2] = d[p * 4 + 2]; suiv.push(q); } }
    front = suiv; }
}
