// Carte peinte du monde, style parchemin (2048 px, 3 m par pixel). npx tsx tools/monde/carte.ts
import fs from 'node:fs';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { bruit, clamp, lerp, smooth } from './grille';
import { ZONES } from './plan';
import { loadWorld } from '../../src/world/world';

const w = await loadWorld(), N = 2048, px = Buffer.alloc(N * N * 3), B = bruit(5), B2 = bruit(6), T = (i: number) => (i + 0.5) * 3 - 3072;
const LAVIS: Record<string, number[]> = { prairie: [168, 178, 104], automne: [206, 142, 74], marais: [134, 144, 106], desert: [233, 194, 120], neige: [240, 240, 234], volcan: [126, 104, 100], montagne: [190, 170, 138], plage: [238, 218, 166], ville: [214, 190, 146] };
const PARCHE = [233, 214, 172], ENCRE = [74, 46, 28], MER = [138, 166, 166];
// terre ou eau, puis distance à la rive (balayage en deux passes)
const h = new Float32Array(N * N), etat = new Uint8Array(N * N), d = new Float32Array(N * N);
for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const x = T(i), z = T(j); h[k] = w.terrainAt!(x, z); const e = w.waterAt(x, z); etat[k] = e > h[k] + 0.05 ? (e > 60 && w.zoneAt(x, z) === 'obsidienne' ? 2 : 1) : 0; }
for (let k = 0; k < N * N; k++) { const i = k % N; d[k] = (i && etat[k] !== etat[k - 1]) || (i < N - 1 && etat[k] !== etat[k + 1]) || (k >= N && etat[k] !== etat[k - N]) || (k < N * N - N && etat[k] !== etat[k + N]) ? 0.5 : 1e3; }
for (let j = 1; j < N; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - N] + 1, d[k - N - 1] + 1.41, d[k - N + 1] + 1.41); }
for (let j = N - 2; j >= 0; j--) for (let i = N - 2; i > 0; i--) { const k = j * N + i; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + N] + 1, d[k + N + 1] + 1.41, d[k + N - 1] + 1.41); }
const at = (i: number, j: number) => h[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
  const fibre = 1 + 0.035 * B.fbm(i / 5, j / 40, 2) + 0.03 * B2.fbm(i / 60, j / 60, 4) + 0.02 * (((i * 7919 + j * 104729) % 97) / 97 - 0.5), c = PARCHE.map((v) => v * fibre), tache = 0.5 + 0.5 * B.fbm(i / 130, j / 130, 4);
  const mele = (t: number[], a: number) => { for (let q = 0; q < 3; q++) c[q] = lerp(c[q], t[q], a); };
  if (etat[k] === 1) { mele(MER, 0.35 + 0.3 * smooth(0, 60, d[k]) + 0.12 * tache); for (const [r, a] of [[6, 0.5], [13, 0.32], [22, 0.2], [33, 0.1]]) mele([70, 96, 104], a * Math.max(0, 1 - Math.abs(d[k] + 1.4 * B.n(i / 14, j / 14) - r) / 0.9)); }
  else if (etat[k] === 2) mele([214, 84, 36], 0.85);
  else {
    const m = [0, 0, 0]; let s = 0; for (const [b, v] of Object.entries(w.biomeAt(T(i), T(j)))) { for (let q = 0; q < 3; q++) m[q] += LAVIS[b][q] * v; s += v; } mele(m.map((v) => v / s), 0.55 + 0.3 * tache);
    // relief au lavis d'encre : ombre large, puis plume fine
    const gx = (at(i + 1, j) - at(i - 1, j)) / 6, gz = (at(i, j + 1) - at(i, j - 1)) / 6, Gx = (at(i + 6, j) - at(i - 6, j)) / 36, Gz = (at(i, j + 6) - at(i, j - 6)) / 36, o = -(0.55 * (gx + gz) + 0.9 * (Gx + Gz)), grain = 0.72 + 0.5 * B2.fbm(i / 2.2, j / 2.2, 2);
    if (o > 0) mele(ENCRE, clamp(o * 0.62) * 0.72 * grain); else mele([252, 244, 220], clamp(-o * 0.5) * 0.5);
    mele(ENCRE, 0.16 * smooth(0.5, 1.4, Math.hypot(gx, gz)) * grain); mele(ENCRE, 0.22 * Math.max(0, 1 - d[k] / 9) ** 2);
  }
  if (d[k] < 1.1 && etat[k] !== 2) mele(ENCRE, 0.78);
  const b = Math.min(i, j, N - 1 - i, N - 1 - j) + 26 * B.fbm(i / 60, j / 60, 4); mele([112, 72, 38], 0.55 * smooth(120, 10, b)); // bords roussis
  for (let q = 0; q < 3; q++) px[k * 3 + q] = clamp(c[q], 0, 255);
}
const fond = await sharp(px, { raw: { width: N, height: N, channels: 3 } }).png().toBuffer();
// arbres du vrai semis, un sur quelques-uns
const arbres: [number, number, string][] = [], pris = new Set<number>(), routes = new Set<number>(), P = (v: number) => (v + 3072) / 3;
for (const r of w.roads) for (const [x, z] of r.pts) for (let a = -2; a <= 2; a++) for (let b = -1; b <= 2; b++) routes.add((Math.floor(P(z) / 6) + b) * 400 + Math.floor(P(x) / 6) + a);
for (let tz = 0; tz < 48; tz++) for (let tx = 0; tx < 48; tx++) for (const p of w.scatter(tx, tz)) {
  const f = w.biomeAt(p.x, p.z), g = /Pine/.test(p.asset) ? 'pin' : /CommonTree|TwistedTree/.test(p.asset) ? ((f.automne ?? 0) > 0.45 ? 'roux' : (f.marais ?? 0) > 0.5 ? 'tors' : 'rond') : /cactus_1/.test(p.asset) ? 'cactus' : /DeadTree|calcine_[12]/.test(p.asset) ? 'mort' : ''; if (!g) continue;
  const x = P(p.x), y = P(p.z), L = g === 'mort' || g === 'cactus' ? 27 : 18, c = Math.floor(y / L) * 400 + Math.floor((x + (Math.floor(y / L) % 2) * L / 2) / L) + (L === 27 ? 1e6 : 0); if (pris.has(c) || routes.has(Math.floor(y / 6) * 400 + Math.floor(x / 6)) || w.pois.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + (/ville|vill|capit/.test(q.kind) ? 70 : 10))) continue; pris.add(c); arbres.push([Math.round(x), Math.round(y), g]);
}
arbres.sort((a, b) => a[1] - b[1]);
const police = (f: string) => 'data:font/woff2;base64,' + fs.readFileSync('node_modules/@fontsource-variable/texturina/files/' + f).toString('base64');
const donnees = { fond: 'data:image/png;base64,' + fond.toString('base64'), arbres, routes: w.roads.map((r) => ({ w: r.w, pts: r.pts.map(([x, z]) => [P(x), P(z)]) })), pois: w.pois.map((p) => ({ ...p, x: P(p.x), y: P(p.z) })), rivieres: w.rivers!.map((r) => ({ name: r.name, pts: r.pts.map(([x, z]) => [P(x), P(z)]) })), zones: ZONES.map((z) => ({ id: z.id, x: P(z.x), y: P(z.z) })) };
const nav = await chromium.launch({ channel: 'chromium' }), page = await nav.newPage({ viewport: { width: N, height: N } });
await page.setContent(`<style>@font-face{font-family:T;src:url(${police('texturina-latin-wght-normal.woff2')});font-weight:100 900}@font-face{font-family:T;font-style:italic;src:url(${police('texturina-latin-wght-italic.woff2')});font-weight:100 900}body{margin:0}</style><canvas id=c width=${N} height=${N}></canvas>`);
await page.evaluate('globalThis.__name = (f) => f'); // esbuild annote les fonctions nommées
await page.evaluate(dessiner, donnees);
await sharp(await page.locator('#c').screenshot({ type: 'png' })).webp({ quality: 88 }).toFile('public/assets/monde/carte.webp'); await nav.close();
console.log('carte.webp', (fs.statSync('public/assets/monde/carte.webp').size / 1e6).toFixed(2), 'Mo,', arbres.length, 'arbres');

/** Exécuté dans la page : dessin à la plume par-dessus le fond. */
async function dessiner(D: typeof donnees) {
  const c = (document.getElementById('c') as HTMLCanvasElement).getContext('2d')!, img = new Image(), encre = '#4a2e1c', clair = 'rgba(240,224,186,'; img.src = D.fond; await img.decode(); await Promise.all(['700 40px T', '500 20px T', 'italic 500 20px T'].map((f) => document.fonts.load(f))); c.drawImage(img, 0, 0); c.lineJoin = c.lineCap = 'round';
  const trait = (pts: number[][], l: number, coul: string, tirets: number[] = []) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.setLineDash(tirets); c.lineWidth = l; c.strokeStyle = coul; c.stroke(); c.setLineDash([]); };
  for (const r of D.routes) trait(r.pts, r.w >= 5 ? 5 : 4, clair + '.55)'); for (const r of D.routes) trait(r.pts, r.w >= 5 ? 2.6 : 1.8, '#7a3f22', r.w >= 5 ? [9, 5] : [4, 5]);
  const forme = (pts: number[][], coul: string, l = 1.1) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = coul; c.fill(); c.lineWidth = l; c.strokeStyle = encre; c.stroke(); };
  for (const [x, y, g] of D.arbres) {
    const s = 0.85 + ((x * 31 + y * 17) % 10) / 22, l = (pts: number[][]) => pts.map(([a, b]) => [x + a * s, y + b * s]); c.fillStyle = 'rgba(70,44,26,.28)'; c.beginPath(); c.ellipse(x + 3, y + 1, 5 * s, 2 * s, 0, 0, 7); c.fill();
    if (g === 'pin') { forme(l([[0, -15], [4.6, -6], [2.4, -6], [5.4, 0], [-5.4, 0], [-2.4, -6], [-4.6, -6]]), '#7d9486'); trait(l([[0, 0], [0, 2.5]]), 1.4, encre); }
    else if (g === 'mort' || g === 'cactus') { trait(l([[0, 2], [0, -10]]), g === 'cactus' ? 3 : 1.5, g === 'cactus' ? '#6f8a50' : encre); trait(l([[0, -5], [4, -9]]), g === 'cactus' ? 2.2 : 1.1, g === 'cactus' ? '#6f8a50' : encre); trait(l([[0, -4], [-4, -8]]), g === 'cactus' ? 2.2 : 1.1, g === 'cactus' ? '#6f8a50' : encre); }
    else { trait(l([[0, 2], [0, -5]]), 1.8, encre); c.beginPath(); for (const [a, b, r] of [[-3, -6, 3.6], [3, -6, 3.6], [0, -10, 4.4]]) { c.moveTo(x + (a + r) * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, 7); } c.strokeStyle = encre; c.lineWidth = 2; c.stroke(); c.fillStyle = g === 'roux' ? ['#cf7a35', '#b9542c', '#d9a044'][(x + y) % 3] : g === 'tors' ? '#76805a' : ['#8b9a52', '#7d9048'][(x + y) % 2]; c.fill(); }
  }
  const texte = (t: string, x: number, y: number, f: string, o: { esp?: number; halo?: number; coul?: string; angle?: number } = {}) => { c.save(); c.translate(x, y); c.rotate(o.angle ?? 0); c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = (o.esp ?? 0) + 'px'; c.lineWidth = o.halo ?? 6; c.strokeStyle = clair + '.8)'; c.strokeText(t, 0, 0); c.fillStyle = o.coul ?? encre; c.fillText(t, 0, 0); c.restore(); };
  // villes à la plume
  const maison = (x: number, y: number, k: number, t = '#b4532f') => { forme([[x - 6 * k, y], [x - 6 * k, y - 6 * k], [x + 6 * k, y - 6 * k], [x + 6 * k, y]], '#f0dfb8', 1.3); forme([[x - 8 * k, y - 5.5 * k], [x - 4 * k, y - 12 * k], [x + 4 * k, y - 12 * k], [x + 8 * k, y - 5.5 * k]], t, 1.3); };
  const tour = (x: number, y: number, k: number, H: number, t = '#5f7596') => { forme([[x - 4 * k, y], [x - 4 * k, y - H * k], [x + 4 * k, y - H * k], [x + 4 * k, y]], '#eadbb6', 1.4); forme([[x - 6 * k, y - H * k], [x, y - (H + 12) * k], [x + 6 * k, y - H * k]], t, 1.4); };
  for (const p of D.pois) {
    if (p.kind === 'village') { const t = ({ pont_vaseux: '#7d8560', tamarane: '#d99a4e', hivernelle: '#8496ab', dernier_feu: '#6a5458', feuillerousse: '#c4702c' } as Record<string, string>)[p.id] ?? '#b4532f'; maison(p.x - 11, p.y - 5, 1, t); maison(p.x + 10, p.y - 4, 1, t); tour(p.x, p.y - 2, 0.9, 13, t); maison(p.x - 2, p.y + 6, 1.15, t); texte(p.name, p.x, p.y + 27, '700 27px T'); }
    if (p.kind === 'capitale') { const q = p.x, r = p.y; tour(q - 9, r - 14, 1.4, 20); tour(q + 12, r - 12, 1.2, 15); maison(q - 26, r - 4, 1.3); maison(q + 28, r - 3, 1.3); tour(q + 1, r - 4, 1.9, 24); maison(q - 13, r + 8, 1.4); maison(q + 15, r + 8, 1.4); for (const k of [-1, 1]) forme([[q + k * 8, r + 24], [q + k * 8, r + 10], [q + k * 44, r + 4], [q + k * 44, r + 18]], '#d8c69c', 1.5); for (const k of [-44, -9, 9, 44]) tour(q + k, r + (Math.abs(k) > 20 ? 19 : 26), 0.9, 16); texte(p.name, q, r + 56, '700 44px T', { halo: 8 }); }
  }
  // noms des contrées, du lac, des rivières et de la mer
  const NOMS: Record<string, [string, number, number, number]> = { valdore: ['VALDORÉ', 60, -190, -0.05], ambrelune: ['AMBRELUNE', 60, 150, 0.03], fangebrume: ['FANGEBRUME', 20, 175, 0], cendrecarlate: ['CENDRÉCARLATE', 0, 150, 0.03], givrefer: ['GIVREFER', -20, -150, -0.04], obsidienne: ['OBSIDIENNE', -40, -110, 0.02] };
  for (const z of D.zones) { const n = NOMS[z.id]; if (n) texte(n[0], z.x + n[1], z.y + n[2], '700 58px T', { esp: 13, halo: 9, coul: 'rgba(92,40,24,.92)', angle: n[3] }); }
  const lac = D.pois.find((p) => p.id === 'hautebrise')!; texte('Lac-Miroir', lac.x - 146, lac.y + 18, 'italic 600 27px T', { coul: '#2f4f5c', halo: 4 });
  for (const r of D.rivieres) { const m = Math.floor(r.pts.length * 0.56), a = r.pts[m - 6], b = r.pts[m + 6], g = Math.atan2(b[1] - a[1], b[0] - a[0]), an = Math.abs(g) > Math.PI / 2 ? g + Math.PI : g; texte(r.name, r.pts[m][0] - Math.sin(an) * -20, r.pts[m][1] - Math.cos(an) * 20, 'italic 600 21px T', { coul: '#2f4f5c', halo: 4, angle: an }); }
  texte('Mer des Soupirs', 940, 2000, 'italic 600 30px T', { esp: 5, coul: '#2f4f5c', halo: 4 }); texte('Mer des Soupirs', 38, 830, 'italic 600 26px T', { esp: 4, coul: '#2f4f5c', halo: 4, angle: -Math.PI / 2 });
  // rose des vents
  c.save(); c.translate(150, 1888); for (const r of [62, 56, 30]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = r === 62 ? 2.4 : 1.2; c.strokeStyle = encre; if (r === 62) { c.fillStyle = clair + '.62)'; c.fill(); } c.stroke(); }
  for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * Math.PI / 8); const L = i % 4 === 0 ? 82 : i % 2 === 0 ? 56 : 38, l = i % 4 === 0 ? 11 : i % 2 === 0 ? 8 : 5; if (i % 2 === 0 || i % 4) { for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0, -L); c.lineTo(k * l, -l * 1.4); c.lineTo(0, 0); c.closePath(); c.fillStyle = k < 0 ? (i ? '#8a3a24' : '#b0522f') : '#f0dfb8'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = encre; c.stroke(); } } c.restore(); } c.restore();
  texte('N', 150, 1792, '700 26px T', { halo: 5 });
  // cartouche
  const X = 1500, Y = 1986, l = 330, e = 38; c.beginPath(); c.moveTo(X - l, Y - e); c.lineTo(X + l, Y - e); c.quadraticCurveTo(X + l - 18, Y, X + l, Y + e); c.lineTo(X - l, Y + e); c.quadraticCurveTo(X - l + 18, Y, X - l, Y - e); c.fillStyle = 'rgba(238,220,178,.94)'; c.fill(); c.lineWidth = 3; c.strokeStyle = encre; c.stroke(); c.lineWidth = 1.2; c.strokeRect(X - l + 24, Y - e + 7, 2 * l - 48, 2 * e - 14); texte('Les Marches d’Ambrelune', X, Y + 1, '700 42px T', { coul: '#6e2c1a', halo: 0.01, esp: 1 });
  // cadre
  c.strokeStyle = encre; c.lineWidth = 5; c.strokeRect(9, 9, 2030, 2030); c.lineWidth = 1.6; c.strokeRect(18, 18, 2012, 2012); for (let i = 0; i < 48; i++) { c.fillStyle = i % 2 ? encre : clair + '.85)'; const a = 18 + i * 2012 / 48, L = 2012 / 48; for (const [x, y, W, H] of [[a, 12, L, 5], [a, 2031, L, 5], [12, a, 5, L], [2031, a, 5, L]]) c.fillRect(x, y, W, H); }
}
