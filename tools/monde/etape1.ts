// Étape 1 : grandes formes et chaînes de montagnes par incision fluviale, grille de 513² (12 m). npx tsx tools/monde/etape1.ts
import fs from 'node:fs';
import { bruit, clamp, distanceSegments, eboulement, incision, remplir, smooth, type G } from './grille';
import { CHAINES, LAC, LIAISONS, LIEUX, PORTES } from './plan';
import { zones } from './zones';

const n = 513, B = bruit(11), B2 = bruit(29);
export const point = (id: string): [number, number] => { if (PORTES[id]) return PORTES[id]; const p = LIEUX.find((l) => l.id === id); if (!p) throw new Error('lieu inconnu ' + id); return [p.x, p.z]; };

/** Rivage signé (m, positif = terre). Océan à l'ouest, au sud, et à l'est du marais ; montagnes au nord et à l'est. */
export const rivage = (x: number, z: number) => {
  const est = 2860 - x + smooth(900, 250, z) * 4000;
  const r = Math.min(x + 2760 + 120 * smooth(-600, -1400, z), 2760 - z, est) + 330 * B.fbm(x / 780 + 3, z / 780, 3) + 95 * B2.fbm(x / 210, z / 210, 3);
  let m = 1e9; for (const l of LIEUX) m = Math.min(m, Math.hypot(x - l.x, z - l.z) - l.r); // jamais de lieu dans la mer
  return Math.max(r, 150 - m * 0.8);
};

if (process.argv[1]?.includes('etape1')) {
  const t0 = Date.now();
  const segs = LIAISONS.flatMap(([a, b, , via]) => { const l = [point(a), ...(via ?? []), point(b)]; return l.slice(1).map((p, i) => [l[i][0], l[i][1], p[0], p[1]] as [number, number, number, number]); });
  const dc = distanceSegments(n, segs, 460), dl = remplir(n, (x, z) => { let m = 1e9; for (const l of LIEUX) m = Math.min(m, Math.hypot(x - l.x, z - l.z) - l.r * 1.3); return m; });
  let k = 0;
  const U = remplir(n, (x, z) => {
    const { d, a } = zones(x, z); let u = 0;
    for (let b = 0; b < d.length; b++) if (b !== a.i) { const c = CHAINES[`${a.id}-${d[b].id}`] ?? CHAINES[`${d[b].id}-${a.id}`]; if (c) { const e = (d[b].d - a.d) / 2; u = Math.max(u, c[0] * Math.exp(-((e / c[1]) ** 2))); } }
    u *= 0.8 + 0.75 * B.fbm(x / 520, z / 520, 3);
    const dedans = { hautebrise: 0.05, valdore: 0.05, ambrelune: 0.12, fangebrume: 0, cendrecarlate: 0.06, givrefer: 0.75, obsidienne: 0.3 }[a.id]!;
    u = Math.max(u, dedans * smooth(-0.05, 0.42, B2.fbm(x / 560, z / 560, 3)));
    // murs du bout du monde : nord entier, est au-dessus du marais
    const f = 0.82 + 0.4 * B2.n(x / 300, z / 300);
    u = Math.max(u, f * 0.9 * smooth(-2560, -2900, z), f * 0.62 * smooth(2620, 2900, x) * smooth(620, 250, z));
    const m = Math.min(smooth(40, 380, dc[k]), smooth(0, 300, dl[k])); k++;
    u *= 0.13 + 0.87 * m;
    u *= smooth(30, 260, rivage(x, z)) * smooth(LAC.r * 1.15, LAC.r * 2, Math.hypot(x - LAC.x, z - LAC.z));
    return a.id === 'fangebrume' ? u : Math.max(u, 0.02 * (1 + B.n(x / 150, z / 150)));
  });
  const h: G = remplir(n, (x, z) => {
    const { d, a } = zones(x, z); let s = 0, t = 0;
    for (const q of d) { const w = Math.exp(-(q.d - a.d) / 110); s += w * (q.sol + q.relief * 1.5 * B.fbm(x / 640 + q.i * 7, z / 640, 3)); t += w; }
    const r = rivage(x, z), sol = s / t; // falaises où le bruit le veut, plages ailleurs
    const fal = smooth(0.0, 0.35, B2.n(x / 520 + 5, z / 520)) + (a.id === 'givrefer' ? 1 : 0), large = 70 + 190 * clamp(1 - fal);
    return r < 0 ? Math.max(-46, r * (0.09 + 0.1 * clamp(fal)) - 0.6) : -0.6 + (sol + 0.6) * smooth(-10, large, r) * 0.96 + 0.04 * sol * clamp(r / large);
  });
  const K = remplir(n, (x, z) => 0.17 * (1 + 0.45 * B.n(x / 210, z / 210) + 0.5 * B2.n(x / 47, z / 47)));
  for (let i = 0; i < U.length; i++) { K[i] *= 0.012 + 0.988 * smooth(0.0, 0.2, U[i]); U[i] *= 9.2; }
  for (let i = 0; i < h.length; i++) h[i] += Math.min(1, U[i]) * 5 * (B.n((i % n) / 2.3, ((i / n) | 0) / 2.3) + 1);
  const aire = incision(h, n, U, K, 70, 0.42, 1.15);
  eboulement(h, n, 1.0, 20);
  fs.mkdirSync('captures/monde', { recursive: true });
  fs.writeFileSync('captures/monde/etape1.f32', Buffer.from(h.buffer)); fs.writeFileSync('captures/monde/aire1.f32', Buffer.from(aire.buffer));
  let mx = 0; for (const v of h) mx = Math.max(mx, v);
  console.log('étape 1', Date.now() - t0, 'ms, max', mx.toFixed(0));
}
