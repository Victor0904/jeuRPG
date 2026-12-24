import { describe, expect, it } from 'vitest';
import { Bornes, DEBUT_FONDU, MAILLES, Selection } from '../src/view/terrain/quadtree';

const n = 257, g = new Float32Array(n * n);
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = 60 * Math.sin(i / 9) * Math.cos(j / 13) + i * 0.4;
const bornes = new Bornes(g, n, [-50, 600]);

/** position d'un sommet après fondu : même calcul que le shader */
function sommet(q: number[], i: number, j: number, ox: number, oz: number, h: number, k: number): [number, number] {
  const x = q[0] + i * q[2], z = q[1] + j * q[2], d = Math.hypot(x - ox, z - oz, h), R = k * MAILLES * 2 * q[2];
  const f = Math.min(1, Math.max(0, (d / R - DEBUT_FONDU) / (0.99 - DEBUT_FONDU)));
  return [x - (i % 2) * q[2] * f, z - (j % 2) * q[2] * f];
}

describe('sol : niveaux de détail', () => {
  for (const [ox, oz, h, k] of [[0, 0, 2, 2.8], [-1711.3, 1702.9, 2, 4], [2900, -3000, 90, 5], [431, -212, 260, 3.4]]) {
    const s = new Selection(bornes, 8192); s.choisir(ox, oz, h, k, null);
    const quads = Array.from({ length: s.n }, (_, i) => [...s.data.slice(i * 3, i * 3 + 3)]);

    it(`couvre tout le sol sans trou ni recouvrement (${ox}, ${oz})`, () => {
      expect(s.n).toBeLessThan(4096);
      expect(quads.reduce((a, q) => a + (q[2] * MAILLES) ** 2, 0)).toBeCloseTo(12288 ** 2, -1);
    });

    it(`n'a aucune fissure entre carreaux voisins (${ox}, ${oz})`, () => {
      // chaque sommet du bord d'un carreau doit tomber sur une arête du voisin : on compare les bords à un côté commun
      const bords = new Map<string, { a: number; b: number; pts: number[] }[]>();
      const M = MAILLES;
      for (const q of quads) {
        const T = q[2] * M;
        for (const [cle, a, f] of [
          [`x${q[0]}`, q[1], (t: number) => sommet(q, 0, t, ox, oz, h, k)[1]], [`x${q[0] + T}`, q[1], (t: number) => sommet(q, M, t, ox, oz, h, k)[1]],
          [`z${q[1]}`, q[0], (t: number) => sommet(q, t, 0, ox, oz, h, k)[0]], [`z${q[1] + T}`, q[0], (t: number) => sommet(q, t, M, ox, oz, h, k)[0]],
        ] as [string, number, (t: number) => number][]) {
          if (!bords.has(cle)) bords.set(cle, []);
          bords.get(cle)!.push({ a, b: a + T, pts: [...new Set(Array.from({ length: M + 1 }, (_, t) => f(t)))] });
        }
      }
      let pire = 0, vus = 0;
      for (const l of bords.values()) for (const p of l) for (const q of l) {
        if (p === q || p.a < q.a || p.b > q.b) continue;            // p (fin) entièrement contre q (grossier ou égal)
        const dedans = q.pts.filter((v) => v >= p.a - 1e-4 && v <= p.b + 1e-4);
        for (const v of p.pts) { vus++; pire = Math.max(pire, Math.min(...dedans.map((w) => Math.abs(w - v)))); }
      }
      expect(vus).toBeGreaterThan(1000);
      expect(pire).toBeLessThan(1e-3);
    });
  }

  it('écarte ce qui est hors champ et s’arrête à la maille demandée (ombres)', () => {
    const s = new Selection(bornes); const tout = s.choisir(0, 0, 2, 4, null);
    const devant = s.choisir(0, 0, 2, 4, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
    expect(devant).toBeLessThan(tout * 0.65);
    expect(s.choisir(0, 0, 2, 4, null, 4)).toBeLessThan(tout * 0.7); let aire = 0;
    for (let i = 0; i < s.n; i++) { expect(s.data[i * 3 + 2]).toBeGreaterThanOrEqual(3); aire += (s.data[i * 3 + 2] * MAILLES) ** 2; }
    expect(aire).toBeCloseTo(12288 ** 2, -1);
  });
});
