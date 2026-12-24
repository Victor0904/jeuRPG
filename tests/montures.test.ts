// Montures et dragons : le catalogue, les GLB et la simulation doivent s'accorder.
import { describe, expect, it, beforeAll } from 'vitest';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';

type Fiche = { file: string; teinte?: string; tex?: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number; attach: Record<string, string>; allures: Record<string, number>; selle?: string };
const lire = (f: string): Record<string, Fiche> => JSON.parse(fs.readFileSync(f, 'utf8')), M = 'public/assets/montures/', X = 'public/assets/monstres/';
const montures = lire(M + 'catalogue.json'), boss = lire(X + 'catalogue.dragon.json').boss_ignaroth;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), docs = new Map<string, Document>();
beforeAll(async () => { await MeshoptDecoder.ready; io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); for (const f of [M + 'cheval.glb', M + 'dragon.glb', X + boss.file]) docs.set(f, await io.read(f)); }, 60000);

const DRAGON = ['repos', 'marche', 'course', 'decollage', 'vol', 'plane', 'pique', 'virage_g', 'virage_d', 'freinage', 'atterrissage', 'rugissement'];
const triangles = (d: Document) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices()!.getCount() / 3, 0);
const longueur = (d: Document) => { let a = 9e9, b = -9e9; for (const p of d.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) { const q = p.getAttribute('POSITION')!, v = [0, 0, 0]; for (let i = 0; i < q.getCount(); i++) { q.getElement(i, v); a = Math.min(a, v[2]); b = Math.max(b, v[2]); } } const m = d.getRoot().listSkins()[0].getInverseBindMatrices()!.getElement(0, [] as number[]); return (b - a) * Math.hypot(m[0], m[1], m[2]); };      // positions quantifiées : l'échelle est dans les matrices de liaison

it('propose les huit montures du contrat', () => {
  expect(Object.keys(montures).sort()).toEqual(['cheval_bai', 'cheval_blanc', 'cheval_noir', 'cheval_spectral', 'dragon_bronze', 'dragon_givre', 'dragon_noir', 'dragon_vert']);
});

describe.each([...Object.entries(montures).map(([n, f]) => [n, M, f] as const), ['boss_ignaroth', X, boss] as const])('%s', (nom, dossier, f) => {
  it('a des clips, des os et des textures qui existent', () => {
    const r = docs.get(dossier + f.file)!.getRoot(), os = new Set(r.listNodes().map((n) => n.getName())), clips = new Map(r.listAnimations().map((a) => [a.getName(), a]));
    for (const [tag, c] of Object.entries(f.clips)) expect(clips.has(c), `${tag} → ${c}`).toBe(true);
    for (const [pt, o] of Object.entries(f.attach)) expect(os.has(o), `${pt} → ${o}`).toBe(true);
    for (const [k, v] of Object.entries(f.allures)) { expect(f.clips[k], k).toBeTruthy(); expect(v).toBeGreaterThan(0); }
    if (nom !== 'boss_ignaroth') { expect(os.has(f.selle!)).toBe(true); for (const t of [f.tex![f.teinte!], f.emissif![f.teinte!]]) expect(fs.existsSync(dossier + t), t).toBe(true); }
    for (const t of r.listTextures()) expect(Math.max(...t.getSize()!)).toBeLessThanOrEqual(1024);
    expect(r.listSkins()).toHaveLength(1);
  });
  it('boucle sans à-coup et ne contient aucune valeur folle', () => {
    for (const a of docs.get(dossier + f.file)!.getRoot().listAnimations()) for (const c of a.listChannels()) {
      const o = c.getSampler()!.getOutput()!, n = o.getCount(), p: number[] = [], q: number[] = []; for (let i = 0; i < n; i++) expect(o.getElement(i, p).every(Number.isFinite)).toBe(true);
      if (!/^(repos|marche|course|trot|vol|plane|pique|virage_[gd]|freinage|etourdi|saut|broute)$/.test(a.getName())) continue;
      o.getElement(0, p); o.getElement(n - 1, q); const s = c.getTargetPath() === 'rotation' && p.reduce((t, x, i) => t + x * q[i], 0) < 0 ? -1 : 1;
      p.forEach((x, i) => expect(Math.abs(x - s * q[i]), `${a.getName()} ${c.getTargetNode()!.getName()} ${c.getTargetPath()}`).toBeLessThan(0.03));
    }
  });
});

it('respecte les tailles et les budgets demandés', () => {
  const d = docs.get(M + 'dragon.glb')!, i = docs.get(X + boss.file)!, c = docs.get(M + 'cheval.glb')!;
  expect(triangles(d)).toBeGreaterThan(15000); expect(triangles(d)).toBeLessThanOrEqual(25000); expect(longueur(d)).toBeCloseTo(9, 0);
  expect(triangles(i)).toBeLessThan(32000); expect(longueur(i)).toBeGreaterThan(15.5); expect(longueur(i)).toBeLessThan(17.5); expect(triangles(c)).toBeLessThan(25000);
});

it('donne aux dragons et aux chevaux tous les clips de la mission', () => {
  for (const t of DRAGON) { expect(montures.dragon_bronze.clips[t], t).toBeTruthy(); expect(boss.clips[t], t).toBeTruthy(); }
  for (const t of ['morsure', 'griffe', 'souffle', 'souffle_vol', 'queue', 'battement', 'etourdi', 'mort']) expect(boss.clips[t], t).toBeTruthy();
  for (const t of ['repos', 'marche', 'trot', 'course', 'saut', 'cabre']) expect(montures.cheval_bai.clips[t], t).toBeTruthy();
});
