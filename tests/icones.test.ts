// Aucune clé d'icône manquante, et une table d'atlas qui tombe juste. En cas d'échec : python tools/icones/fabrique.py
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { CLES } from '../tools/icones/cles';
import { CLASSES } from '../src/data/classes';

const D = 'public/assets/icones/', T = 2048;
const table: Record<string, { a: number; x: number; y: number; w: number; h: number }> = JSON.parse(readFileSync(D + 'atlas.json', 'utf8'));

test('chaque clé demandée par les données et le code a son icône', () => {
  expect(CLES.length).toBeGreaterThan(900);
  expect(CLES.filter((c) => !table[c.cle]).map((c) => `${c.cle} (${c.nom})`)).toEqual([]);
});
test('les cases restent dans des atlas de 2048 px et ne se chevauchent pas', async () => {
  const cases = [...new Map(Object.values(table).map((c) => [`${c.a},${c.x},${c.y}`, c])).values()];
  for (const c of cases) expect(c.x >= 0 && c.y >= 0 && c.x + c.w <= T && c.y + c.h <= T).toBe(true);
  for (let a = 0; a <= Math.max(...cases.map((c) => c.a)); a++) {
    expect(existsSync(`${D}atlas-${a}.webp`)).toBe(true);
    const m = await sharp(`${D}atlas-${a}.webp`).metadata();
    expect([m.width, m.height]).toEqual([T, T]);
    const page = cases.filter((c) => c.a === a);
    for (let i = 0; i < page.length; i++) for (let j = i + 1; j < page.length; j++) {
      const p = page[i], q = page[j];
      if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) throw new Error(`chevauchement : ${JSON.stringify([p, q])}`);
    }
  }
});
test('une armure qui se teint a son image neutre et son masque', () => {
  const n = Object.keys(table).filter((k) => k.startsWith('neutre/')).map((k) => k.slice(7));
  expect(n.length).toBeGreaterThanOrEqual(99);
  for (const m of n) { expect(table['teinte/' + m], m).toBeDefined(); expect(table['item/' + m], m).toBeDefined(); }
});
test('dans une classe, deux sorts ou talents n’ont jamais la même image', () => {
  for (const c of Object.values(CLASSES)) {
    const vus = new Map<string, string>();
    for (const k of [...c.abilities, c.ult, ...c.talents].map((x) => x.icon)) {
      const p = `${table[k].a},${table[k].x},${table[k].y}`;
      expect(vus.get(p), `${c.name} : ${k} et ${vus.get(p)}`).toBeUndefined(); vus.set(p, k);
    }
  }
});
