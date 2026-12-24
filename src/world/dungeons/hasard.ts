// Hasard et bruit déterministes des donjons (partagés par les données et la vue).
export type Rng = () => number;
export const rng = (seed: number): Rng => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const graine = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const h3 = (x: number, y: number, z: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const f = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** bruit de valeur 3D lissé, -1..1 */
export function bruit(x: number, y: number, z: number, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), w = f(z - k);
  const c = (a: number, b: number, d: number) => h3(i + a, j + b, k + d, s);
  return 2 * mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
/** deux octaves, environ -1..1 */
export const bruit2 = (x: number, y: number, z: number, s = 0) => (bruit(x, y, z, s) * 2 + bruit(x * 2.1, y * 2.1, z * 2.1, s + 7)) / 3;
