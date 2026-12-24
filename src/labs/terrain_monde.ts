// Monde factice de l'atelier du sol : mêmes zones et mêmes conventions que le vrai, calculé en deux secondes.
import type { WorldData } from '../world/types';
import type { ZoneId } from '../sim/types';

const T = 6144, D = T / 2, n = 1025, n2 = 513;
const lis = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const h2 = (x: number, y: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const br = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x: number, y: number, o: number) => { let s = 0, a = 0.5; for (let k = 0; k < o; k++) { s += a * br(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s; };
const crete = (x: number, y: number, o: number) => { let s = 0, a = 0.5, w = 1; for (let k = 0; k < o; k++) { let r = 1 - Math.abs(br(x, y)); r *= r * w; w = Math.min(1, r * 2); s += a * r; x = x * 2.07 + 3.7; y = y * 2.07 + 8.1; a *= 0.5; } return s; };

const Z: [ZoneId, number, number, number, number, number][] = [ // id, x, z, sol, relief, canal du biome
  ['hautebrise', 0, 0, 60, 12, 0], ['valdore', -1700, 1700, 26, 18, 0], ['ambrelune', 200, 1900, 46, 26, 1], ['fangebrume', 1900, 1500, 1, 3, 2],
  ['cendrecarlate', 1900, -400, 84, 22, 3], ['givrefer', -1600, -1500, 176, 60, 4], ['obsidienne', 700, -2000, 138, 34, 5]];
const LAC = { x: -400, z: 40, r: 262, y: 52 };
const cours = (pts: [number, number][], ys: number[], w: number) => ({ pts, ys, w });
const EPI = cours([[-560, 240], [-780, 470], [-1000, 760], [-1330, 1010], [-1560, 1240], [-1900, 1490], [-2330, 1960], [-2960, 2180]], [52, 47, 40, 32, 25, 16, 6, 0], 9);
const LAVE = cours([[1290, -2400], [1240, -2130], [1130, -2040], [1000, -1840], [900, -1700]], [190, 165, 155, 143, 138], 8);
const surCours = (c: typeof EPI, x: number, z: number) => { let d = 1e9, y = 0; for (let i = 0; i < c.pts.length - 1; i++) { const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))), e = Math.hypot(x - ax - ux * t, z - az - uz * t); if (e < d) { d = e; y = mix(c.ys[i], c.ys[i + 1], t); } } return { d, y }; };

export function mondeFactice(): WorldData {
  const g = new Float32Array(n * n), eau = new Float32Array(n * n).fill(-Infinity), p = T / (n - 1), A = new Uint8Array(n2 * n2 * 4), B = new Uint8Array(n2 * n2 * 4);
  const W = new Float32Array(7), ds = new Float32Array(7);
  const zones = (x: number, z: number) => { const wx = x + 190 * fbm(x / 700, z / 700, 3), wz = z + 190 * fbm(x / 700 + 40, z / 700, 3); let m = 1e9, m2 = 1e9, k = 0; for (let i = 0; i < 7; i++) { const q = Z[i], d = ds[i] = Math.sqrt((wx - q[1]) ** 2 + (wz - q[2]) ** 2); if (d < m) { m2 = m; m = d; k = i; } else if (d < m2) m2 = d; } let s = 0; for (let i = 0; i < 7; i++) s += W[i] = Math.exp(-(ds[i] - m) / 90); for (let i = 0; i < 7; i++) W[i] /= s; return { k, bord: (m2 - m) / 2 }; };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const x = i * p - D, z = j * p - D, q = zones(x, z); let sol = 0, rel = 0; for (let a = 0; a < 7; a++) { sol += W[a] * Z[a][3]; rel += W[a] * Z[a][4]; }
    const rive = Math.min(x + 2700, 2700 - z, z > 500 ? 2800 - x : 1e9) + 260 * fbm(x / 600, z / 600, 3), chaine = lis(260, 40, q.bord) * lis(150, 700, Math.hypot(x, z)) * lis(0, 400, rive) * (Z[q.k][0] === 'fangebrume' ? 0.3 : 1);
    let h = sol + rel * fbm(x / 260, z / 260, 5) * 1.4 + chaine * 420 * crete(x / 620, z / 620, 6) * lis(-1900, 900, -z) + 260 * lis(-2500, -3050, z) * crete(x / 500, z / 500, 5);
    if (Z[q.k][0] === 'cendrecarlate') { const f = br(x / 95 + 0.7 * fbm(x / 160, z / 160, 2), z / 210); h += 9 * (1 - Math.abs(f)) ** 2; }
    h = rive < 0 ? Math.max(-40, rive * 0.12) : mix(1.5, h, lis(0, 170, rive)) * Math.min(1, 0.05 + rive / 60);
    const dl = Math.hypot(x - LAC.x, z - LAC.z) + 40 * fbm(x / 90, z / 90, 3); if (dl < LAC.r * 1.6) h = mix(LAC.y - 14 * lis(LAC.r, LAC.r * 0.4, dl) - 1.2 + 5 * lis(LAC.r - 10, LAC.r + 90, dl), h, lis(LAC.r + 40, LAC.r * 1.6, dl));
    for (const c of [EPI, LAVE]) { const e = surCours(c, x, z); if (e.d < 90) { h = mix(e.y + 0.9, h, lis(c.w + 3, 90, e.d)); if (e.d < c.w + 3) h = Math.min(h, e.y + mix(-1.6, 0.9, lis(c.w * 0.4, c.w + 3, e.d))); if (e.d < c.w + 2 && h < e.y) eau[k] = e.y; } }
    g[k] = h; if (dl < LAC.r + 60 && h < LAC.y) eau[k] = LAC.y; if ((rive < 60 || Z[q.k][0] === 'fangebrume') && h < 0 && eau[k] === -Infinity) eau[k] = 0;
  }
  const lire = (x: number, z: number) => { const u = Math.min(n - 1.001, Math.max(0, (x + D) / p)), v = Math.min(n - 1.001, Math.max(0, (z + D) / p)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return mix(mix(g[k], g[k + 1], a), mix(g[k + n], g[k + n + 1], a), b); };
  const ROUTES: [number, number][][] = [[[0, 0], [-300, 420], [-820, 900], [-1700, 1700]], [[0, 0], [90, 700], [200, 1900]], [[0, 0], [700, -80], [1900, -400]], [[0, 0], [-500, -600], [-1600, -1500]], [[0, 0], [300, -900], [700, -2000]], [[200, 1900], [1100, 1750], [1900, 1500]]];
  const route = (x: number, z: number) => { const a = x + 26 * fbm(x / 80, z / 80, 2), b = z + 26 * fbm(x / 80 + 9, z / 80, 2); let d = 1e9; for (const r of ROUTES) for (let i = 0; i < r.length - 1; i++) { const [ax, az] = r[i], ux = r[i + 1][0] - ax, uz = r[i + 1][1] - az, t = Math.min(1, Math.max(0, ((a - ax) * ux + (b - az) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(a - ax - ux * t, b - az - uz * t)); } return Math.max(lis(5.5, 2.5, d), 0.95 * lis(62, 50, Math.hypot(x, z))); };
  const p2 = T / (n2 - 1);
  for (let j = 0, k = 0; j < n2; j++) for (let i = 0; i < n2; i++, k += 4) {
    const x = i * p2 - D, z = j * p2 - D; zones(x, z); const c = [0, 0, 0, 0, 0, 0]; for (let a = 0; a < 7; a++) c[Z[a][5]] += W[a];
    const h = lire(x, z), plage = lis(7, 3, h) * (1 - c[2]); for (let a = 0; a < 6; a++) c[a] *= 1 - plage; c[3] += plage;
    const alt = lis(230, 330, h + 30 * fbm(x / 60, z / 60, 3)) * (1 - c[5]); for (let a = 0; a < 6; a++) c[a] *= 1 - alt; c[4] += alt;
    for (let a = 0; a < 4; a++) A[k + a] = c[a] * 255; B[k] = c[4] * 255; B[k + 1] = c[5] * 255; B[k + 2] = 0; B[k + 3] = route(x, z) * 255;
  }
  const zoneAt = (x: number, z: number) => { let b = Z[0], m = 1e9; for (const q of Z) { const d = Math.hypot(x - q[1], z - q[2]); if (d < m) { m = d; b = q; } } return b[0]; };
  return {
    id: 'monde', size: T, heights: g, n, splatA: A, splatB: B, n2, heightAt: lire, zoneAt,
    waterAt(x, z) { const i = Math.min(n - 1, Math.max(0, Math.round((x + D) / p))), j = Math.min(n - 1, Math.max(0, Math.round((z + D) / p))); return eau[j * n + i]; },
    normalAt(x, z) { const e = 1.5, a = lire(x - e, z) - lire(x + e, z), b = lire(x, z - e) - lire(x, z + e), l = Math.hypot(a, 2 * e, b); return { x: a / l, y: 2 * e / l, z: b / l }; },
    biomeAt: () => ({}), roadAt: route, pois: [{ id: 'hautebrise', kind: 'capitale', name: 'Hautebrise', zone: 'hautebrise', x: 0, z: 0, r: 130 }], settlements: [], spawns: [], roads: [],
    scatter: () => [], collidersNear: () => [], collide: () => false, sight: () => true, ray: (_a, _d, m) => m,
  };
}
