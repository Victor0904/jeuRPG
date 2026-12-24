// Étape 3 : biomes, apparitions, fichiers binaires de public/assets/monde. npx tsx tools/monde/cuire.ts
import fs from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { bruit, clamp, DEMI, distanceSegments, flou, lerp, lire, pas, pente, rng, smooth } from './grille';
import { LAC, LIEUX } from './plan';
import { zones } from './zones';
import { rivage } from './etape1';
import { VILLAGES } from '../../src/world/settlements';
import type { SpawnArea } from '../../src/world/types';
import type { ZoneId } from '../../src/sim/types';

const lit = (f: string) => { const b = fs.readFileSync('captures/monde/' + f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const n = 2049, N = n * n, p = pas(n), h = lit('etape2.f32'), eau = lit('eau.f32'), dRiv = lit('driv.f32'), J = JSON.parse(fs.readFileSync('captures/monde/etape2.json', 'utf8'));
const B = bruit(61), B2 = bruit(62), t0 = Date.now();

// ───────── Biomes : [prairie, automne, marais, désert] [neige, volcan, roche, route]
const A = new Uint8Array(N * 4), S = new Uint8Array(N * 4), pt = pente(h, n), large = flou(pt, n, 2, 1), dr = new Float32Array(N).fill(99), zg = new Uint8Array(513 * 513);
for (const r of J.routes as { pts: [number, number][]; w: number }[]) { const g = distanceSegments(n, r.pts.slice(1).map((q, i) => [...r.pts[i], ...q] as [number, number, number, number]), r.w / 2 + 6); for (let k = 0; k < N; k++) { const e = g[k] - r.w / 2; if (e < dr[k]) dr[k] = e; } }
const IDX: Record<string, number> = { prairie: 0, automne: 1, marais: 2, desert: 3, neige: 4, volcan: 5, roche: 6 };
const BIOME: Record<ZoneId, string> = { hautebrise: 'prairie', valdore: 'prairie', ambrelune: 'automne', fangebrume: 'marais', cendrecarlate: 'desert', givrefer: 'neige', obsidienne: 'volcan' };
const v = new Float64Array(7);
for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
  const x = i * p - DEMI, z = j * p - DEMI, y = h[k], { d, a } = zones(x, z), s = Math.max(pt[k] * 0.6 + large[k] * 0.4, large[k]); v.fill(0); let t = 0;
  for (const q of d) if (q.d < a.d + 320) { const w = Math.exp(-(q.d - a.d + 430 * B.fbm(x / 420 + q.i * 17, z / 420, 4) + 26 * B2.n(x / 26, z / 26 + q.i * 9)) / 20); v[IDX[BIOME[q.id]]] += w; t += w; } for (let c = 0; c < 6; c++) v[c] /= t;
  if (i % 4 === 0 && j % 4 === 0) zg[(j / 4) * 513 + i / 4] = a.i;
  const vers = (c: number, w: number) => { if (w <= 0) return; for (let q = 0; q < 7; q++) v[q] *= 1 - w; v[c] += w; };
  // neige : cimes partout, moins sur les versants raides ; au ras de la mer elle fond
  vers(4, smooth(235, 330, y + 30 * B2.fbm(x / 90, z / 90, 3) - (v[5] > 0.4 ? 260 : v[3] > 0.4 ? 90 : 0)) * 0.95); if (v[4] > 0.2) vers(0, v[4] * smooth(46, 12, y + 10 * B.n(x / 40, z / 40)) * 0.8);
  // en bas des chaînes, les zones chaudes gardent leur sol ; roche sur les pentes
  const seuil = v[4] > 0.5 ? 0.78 : v[3] > 0.5 ? 0.6 : v[5] > 0.5 ? 0.7 : 0.62; vers(6, smooth(seuil, seuil + 0.34, s + 0.12 * B2.fbm(x / 24, z / 24, 2)) * (v[4] > 0.5 ? 0.85 : 0.96));
  // plages, berges, fonds
  const mer = eau[k] === 0 && v[2] < 0.5, r = mer || y < 5 ? rivage(x, z) : 99; if (y < 4.2 && r < 90) vers(3, smooth(4.2, 1.6, y + 1.2 * B.n(x / 30, z / 30)) * (1 - v[2]) * 0.96);
  if (dRiv[k] < 4 && v[5] < 0.4) vers(v[3] > 0.4 ? 3 : 2, 0.7 * smooth(4, 0, dRiv[k])); if (eau[k] === LAC.niveau) vers(3, 0.8 * smooth(LAC.niveau + 0.9, LAC.niveau - 0.6, y)); else if (Math.abs(y - LAC.niveau) < 1.2 && Math.hypot(x - LAC.x, z - LAC.z) < LAC.r * 1.35) vers(3, 0.7 * smooth(1.2, 0.2, y - LAC.niveau));
  if (eau[k] > 60 && a.id === 'obsidienne') vers(5, 1); // lave
  const br = 0.7 * B2.n(x / 7, z / 7) + 0.5 * B.n(x / 19, z / 19), rt = eau[k] > y + 0.2 ? 0 : smooth(0.9, -0.9, dr[k] + br);
  let q = 0; for (let c = 0; c < 7; c++) q += v[c]; for (let c = 0; c < 4; c++) A[k * 4 + c] = Math.round((v[c] / q) * (1 - rt) * 255); for (let c = 4; c < 7; c++) S[k * 4 + c - 4] = Math.round((v[c] / q) * (1 - rt) * 255); S[k * 4 + 3] = Math.round(rt * 255);
}
console.log('biomes', Date.now() - t0, 'ms');

// ───────── Apparitions : grille lâche, niveau croissant du village vers le donjon
const MEUTES: Record<ZoneId, [number, number, string[]][]> = { // part de zone [de, à], famille
  hautebrise: [], // selon le niveau, voir plus bas
  valdore: [[0, 0.35, ['slime', 'slime_petit', 'guepe']], [0, 0.6, ['loup']], [0.15, 0.7, ['puglin', 'puglin_mineur', 'puglin_soigneur']], [0.45, 1, ['bandit', 'bandit_arbaletrier']], [0.65, 1, ['squelette', 'zombie', 'squelette_mage']], [0.8, 1, ['imp', 'squelette_guerrier']]],
  ambrelune: [[0, 0.4, ['bandit', 'bandit_arbaletrier']], [0, 0.6, ['guepe', 'araignee_petite']], [0.1, 0.8, ['loup_ombre']], [0.2, 0.9, ['araignee', 'araignee_petite', 'veuve_ambre']], [0.45, 1, ['treant', 'pousse_mousse']], [0.4, 0.9, ['slime_ambre']], [0.7, 1, ['cultiste', 'loup_ombre']]],
  fangebrume: [[0, 0.5, ['zombie_noye', 'feu_follet']], [0, 0.6, ['slime_vase', 'slime_vase_petit']], [0.2, 0.9, ['salamandre']], [0.35, 1, ['naga', 'naga_oracle']], [0.6, 1, ['zombie_noye', 'squelette_guerrier', 'squelette']], [0.3, 1, ['pousse_mousse', 'feu_follet']]],
  cendrecarlate: [[0, 0.5, ['bandit_sables']], [0, 0.6, ['scarabee', 'scarabee_solaire']], [0.1, 0.8, ['scorpion']], [0.4, 1, ['ver']], [0.5, 1, ['momie', 'embaumeur']], [0.6, 1, ['golem', 'scarabee_solaire']]],
  givrefer: [[0, 0.6, ['loup_givre']], [0.1, 0.8, ['orc_guerrier', 'orc_chaman']], [0.3, 0.9, ['elementaire_givre']], [0.5, 1, ['lycan', 'loup_givre']], [0.6, 1, ['givre_geant']]],
  obsidienne: [[0, 0.5, ['orc_guerrier', 'orc_chaman']], [0, 0.7, ['imp_braise', 'salamandre_lave']], [0.3, 0.9, ['elementaire', 'imp_braise']], [0.4, 1, ['cultiste_braise', 'imp_braise']], [0.6, 1, ['chevalier_demon']], [0.7, 1, ['golem_obsidienne', 'salamandre_lave']]],
};
const PORTES_NIV: Record<string, number> = { valdore: 4, ambrelune: 6, fangebrume: 9, cendrecarlate: 13, givrefer: 17, obsidienne: 20 };
const bassin = (L: number) => (L < 6 ? ['loup', 'slime', 'guepe'] : L < 8 ? ['bandit', 'bandit_arbaletrier'] : L < 11 ? ['loup_ombre', 'treant'] : L < 15 ? ['bandit_sables', 'scorpion'] : ['loup_givre', 'orc_guerrier']);
const NIV: Record<ZoneId, [number, number]> = { hautebrise: [4, 20], valdore: [1, 5], ambrelune: [5, 10], fangebrume: [10, 15], cendrecarlate: [15, 20], givrefer: [20, 25], obsidienne: [25, 30] };
const CAMPS: Record<string, string[]> = { camp_ecorcheurs: ['bandit', 'bandit_arbaletrier'], camp_groinefosse: ['puglin', 'puglin_mineur', 'puglin_soigneur'], bivouac_coupe_seve: ['bandit', 'bandit_arbaletrier'], radeaux_ecailles: ['naga', 'naga_oracle'], fosse_dards: ['scorpion', 'scarabee'], camp_dents_longues: ['orc_guerrier', 'orc_chaman'], cercle_encapuchonnes: ['cultiste_braise', 'imp_braise'],
  chapelle_sans_cloche: ['squelette', 'zombie', 'squelette_mage'], tour_guetteur: ['bandit', 'bandit_arbaletrier'], tour_veuve_rousse: ['araignee', 'araignee_petite', 'veuve_ambre'], clocher_englouti: ['zombie_noye', 'squelette'], colonnes_khemsar: ['momie', 'scarabee', 'embaumeur'], table_geants: ['givre_geant'], porte_ashkarn: ['chevalier_demon', 'imp_braise'] };
const r = rng(2026), spawns: SpawnArea[] = [], lieu = (id: string) => LIEUX.find((l) => l.id === id)!, eauEn = (x: number, z: number) => { const e = eau[Math.round((z + DEMI) / p) * n + Math.round((x + DEMI) / p)]; return e; };
const donjon = (z: ZoneId) => LIEUX.find((l) => l.zone === z && l.kind === 'donjon'), bourg = (z: ZoneId) => LIEUX.find((l) => l.zone === z && (l.kind === 'village' || l.kind === 'capitale'))!;
for (const l of LIEUX) { const m = CAMPS[l.id]; if (!m) continue; const [a, b] = NIV[l.zone], v0 = bourg(l.zone), L = l.level ?? clamp(Math.round(lerp(a, b, 0.35 + 0.5 * Math.hypot(l.x - v0.x, l.z - v0.z) / 900)), a, b); spawns.push({ id: 'a_' + l.id, zone: l.zone, x: l.x, z: l.z, r: Math.round(l.r * 0.9 + 6), level: [Math.max(1, L - 1), L], monsters: m, count: l.kind === 'camp' ? 9 : 6, respawn: 240 }); }
const praticable = (x: number, z: number, R: number) => { let ok = 0, c = 0; for (let a = 0; a < 16; a++) for (const q of [0.3, 0.7, 1]) { const px = x + Math.cos(a / 2.55) * R * q, pz = z + Math.sin(a / 2.55) * R * q; c++; const y = lire(h, n, px, pz), k = Math.round((pz + DEMI) / p) * n + Math.round((px + DEMI) / p); if (eauEn(px, pz) < y + 0.4 && large[k] < 0.5) ok++; } return ok / c; };
for (let gz = -2900; gz < 2900; gz += 300) for (let gx = -2900; gx < 2900; gx += 300) {
  const x = Math.round(gx + r() * 230), z = Math.round(gz + r() * 230), R = Math.round(38 + r() * 22), tir = r(); if (rivage(x, z) < 60 || praticable(x, z, R) < 0.72) continue;
  if (LIEUX.some((l) => Math.hypot(l.x - x, l.z - z) < R + l.r + (l.kind === 'village' ? 60 : l.kind === 'capitale' ? 90 : l.kind === 'camp' || CAMPS[l.id] ? 45 : l.kind === 'autel' ? 35 : 5))) continue;
  const { d, a } = zones(x, z), zone = a.id, [lo, hi] = NIV[zone], dv = Math.hypot(x - bourg(zone).x, z - bourg(zone).z); let L: number, m: string[];
  if (zone === 'hautebrise') { const b = d.filter((q) => q !== a).sort((u, w) => u.d - w.d)[0]; L = Math.round(lerp(4, PORTES_NIV[b.id], smooth(320, 1000, dv) * smooth(700, 60, b.d - a.d))); m = bassin(L); }
  else { const dj = donjon(zone)!, dd = Math.hypot(x - dj.x, z - dj.z), t = clamp(dv / (dv + dd) * 1.2 - 0.12 + 0.12 * B.n(x / 300, z / 300)), ch = MEUTES[zone].filter(([q, w]) => t >= q - 0.05 && t <= w + 0.05); L = clamp(Math.round(lerp(lo, hi, t)), lo, hi); m = ch[Math.floor(tir * ch.length)][2]; }
  spawns.push({ id: `a${spawns.length}`, zone, x, z, r: R, level: [Math.max(1, L - (L > lo ? 1 : 0)), L], monsters: m, count: 5 + Math.floor(r() * 4), respawn: 150 });
}
console.log('apparitions', spawns.length, Object.entries(spawns.reduce((o, s) => ({ ...o, [s.zone]: (o[s.zone] ?? 0) + 1 }), {} as Record<string, number>)).join(' '), 'niveaux', [...new Set(spawns.map((s) => s.level[1]))].sort((a, b) => a - b).join(','));

// ───────── Fichiers : prédiction par le voisinage, octets séparés par plans, deflate
const MIN = -64, PAS = 1 / 64; // altitude = MIN + q × PAS
function planer16(q: Uint16Array, m: number) { const o = new Uint8Array(m * m * 2), D = m * m; for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k++) { const g = i ? q[k - 1] : 0, u = j ? q[k - m] : 0, c = i && j ? q[k - m - 1] : 0, e = (q[k] - (i && j ? g + u - c : i ? g : u)) << 16 >> 16, zz = ((e << 1) ^ (e >> 15)) & 0xffff; o[k] = zz & 255; o[D + k] = zz >> 8; } return o; }
function planer8(q: Uint8Array, m: number, canaux: number) { const D = m * m, o = new Uint8Array(D * canaux); for (let c = 0; c < canaux; c++) for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k++) { const at = (a: number) => q[a * canaux + c]; o[c * D + k] = at(k) - (i && j ? clamp(at(k - 1) + at(k - m) - at(k - m - 1), Math.min(at(k - 1), at(k - m)), Math.max(at(k - 1), at(k - m))) : i ? at(k - 1) : j ? at(k - m) : 0); } return o; }
const ecrire = (f: string, o: Uint8Array) => { const z = deflateRawSync(o, { level: 9 }); fs.writeFileSync('public/assets/monde/' + f, z); console.log(f, (z.length / 1e6).toFixed(2), 'Mo'); };
const q16 = Uint16Array.from(h, (y) => Math.round((y - MIN) / PAS)); ecrire('relief.bin', planer16(q16, n));
for (let k = 0; k < N * 4; k++) { A[k] = Math.round(A[k] / 5) * 5; S[k] = Math.round(S[k] / 5) * 5; } // 51 paliers : invisible une fois mélangé, deux fois plus léger
ecrire('biomes_a.bin', planer8(A, n, 4)); ecrire('biomes_b.bin', planer8(S, n, 4));
const nw = 1025, w16 = new Uint16Array(nw * nw); for (let j = 0; j < nw; j++) for (let i = 0; i < nw; i++) { let e = -1e4; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1]]) { const x = clamp(2 * i + a, 0, n - 1), z = clamp(2 * j + b, 0, n - 1); e = a || b ? Math.max(e, e === -1e4 ? eau[z * n + x] : e) : eau[z * n + x]; } w16[j * nw + i] = e < -100 ? 0 : Math.round((e - MIN) / PAS); }
ecrire('eau.bin', planer16(w16, nw)); ecrire('zones.bin', planer8(zg, 513, 1));
const typo = (s: string) => s.replace(/'/g, '’');
const c1 = (l: number[][]) => l.map((q) => q.map((u) => Math.round(u * 100) / 100));
fs.writeFileSync('public/assets/monde/monde.json', JSON.stringify({ n, nw, nz: 513, min: MIN, pas: PAS, zones: ['hautebrise', 'valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'],
  pois: LIEUX.map((l) => ({ ...l, name: typo(l.name) })), spawns, routes: J.routes.map((o: { w: number; pts: number[][] }) => ({ w: o.w, pts: o.pts })), ponts: J.ponts.map((o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, u]) => [k, Math.round(u * 1000) / 1000]))),
  rivieres: J.rivieres.map((o: { name: string; pts: number[][] }) => ({ name: typo(o.name), pts: c1(o.pts) })), lave: J.lave.map((o: { name: string; pts: number[][] }) => ({ name: o.name, pts: c1(o.pts) })) }));
console.log('monde.json', (fs.statSync('public/assets/monde/monde.json').size / 1e6).toFixed(2), 'Mo,', Date.now() - t0, 'ms', VILLAGES.length, 'villages');
