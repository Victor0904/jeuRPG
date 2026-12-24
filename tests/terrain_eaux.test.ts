import { describe, expect, it } from 'vitest';
import { cartographier } from '../src/view/terrain/eaux';
import type { WorldData } from '../src/world/types';

// petit monde à la main : un lac rond (niveau 52, rayon 200 m) et une rivière qui descend vers l'est le long de z = 1500
const S = 6144, n = 1025, D = S / 2, pas = S / (n - 1), heights = new Float32Array(n * n), NIL = -1e9;
const lac = (x: number, z: number) => Math.hypot(x, z) < 200, lit = (x: number, z: number) => Math.abs(z - 1500) < 12 && x > -900 && x < 900, niveau = (x: number) => 40 - (x + 900) * 0.02;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * pas - D, z = j * pas - D; heights[j * n + i] = lac(x, z) ? 45 : Math.abs(z - 1500) < 6 && x > -900 && x < 900 ? niveau(x) - 1.5 : 60; }
const w = { size: S, n, n2: n, nw: n, heights, splatA: new Uint8Array(n * n * 4), splatB: new Uint8Array(n * n * 4), rivers: [{ name: 'essai', pts: Array.from({ length: 61 }, (_, i) => [-900 + i * 30, 1500, niveau(-900 + i * 30), 12]) }], waterAt: (x: number, z: number) => lac(x, z) ? 52 : lit(x, z) ? niveau(x) : NIL } as unknown as WorldData;
const e = cartographier(w), k = (x: number, z: number) => Math.round((z + D) / pas) * n + Math.round((x + D) / pas);

describe('carte des eaux', () => {
  it('donne le niveau et une distance nulle dans l’eau, et prolonge le niveau sur la rive', () => {
    expect(e.niveau[2 * k(0, 0)]).toBe(52); expect(e.niveau[2 * k(0, 0) + 1]).toBe(0);
    expect(e.niveau[2 * k(228, 0)]).toBe(52); expect(e.niveau[2 * k(228, 0) + 1]).toBeGreaterThan(15); expect(e.niveau[2 * k(228, 0) + 1]).toBeLessThan(45);
    expect(e.niveau[2 * k(2500, -2500) + 1]).toBe(99);
  });
  it('un lac est calme et plein, une rivière coule dans le sens de la pente et son lit s’arrête', () => {
    const a = 4 * k(0, 0), b = 4 * k(0, 1500), c = 4 * k(0, 1530);
    expect([...e.nature.slice(a, a + 2)]).toEqual([128, 128]); expect(e.nature[a + 3]).toBe(255);
    expect(e.nature[b]).toBeGreaterThan(160); expect(Math.abs(e.nature[b + 1] - 128)).toBeLessThan(3); expect(e.nature[b + 3]).toBe(255);
    expect(e.nature[c + 3]).toBe(0);
  });
  it('ne reflète que les plans calmes', () => {
    const o = { y: 0, d: 0 }; e.calme(150, 60, o); expect(o.y).toBe(52); expect(o.d).toBeLessThan(80);
    e.calme(0, 1500, o); expect(o.d).toBe(Infinity);
  });
});
