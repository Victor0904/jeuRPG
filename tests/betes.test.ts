// Bêtes et faune : le catalogue, les GLB et les données des monstres doivent s'accorder.
import { describe, expect, it, beforeAll } from 'vitest';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import { MONSTERS } from '../src/data/monsters';

type Fiche = { file: string; rig: string; tex: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number; attach: Record<string, string>; allures: { marche?: number; course?: number } };
const lire = (f: string): Record<string, Fiche> => JSON.parse(fs.readFileSync(f, 'utf8'));
const M = 'public/assets/monstres/', F = 'public/assets/decor/faune/', betes = lire(M + 'catalogue.betes.json'), faune = lire(F + 'catalogue.json');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
beforeAll(async () => { await MeshoptDecoder.ready; io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); });

const taille = (d: Document) => { let min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9]; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION')!, e = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); min = min.map((v, k) => Math.min(v, e[k])); max = max.map((v, k) => Math.max(v, e[k])); } } return max.map((v, k) => v - min[k]); };

describe.each([...Object.entries(betes).map(([n, f]) => [n, M, f, 20000, 1024] as const), ...Object.entries(faune).map(([n, f]) => [n, F, f, 5000, 512] as const)])('%s', (nom, dossier, f, triMax, texMax) => {
  it('a un modèle complet et dans le budget', async () => {
    const doc = await io.read(dossier + f.file), r = doc.getRoot(), os = new Set(r.listNodes().map((n) => n.getName())), clips = new Map(r.listAnimations().map((a) => [a.getName(), a]));
    for (const [tag, c] of Object.entries(f.clips)) expect(clips.has(c), `${tag} → ${c}`).toBe(true);
    for (const [pt, o] of Object.entries(f.attach)) expect(os.has(o), `${pt} → ${o}`).toBe(true);
    for (const a of clips.values()) for (const s of a.listSamplers()) { const o = s.getOutput()!, e: number[] = []; for (let i = 0; i < o.getCount(); i++) expect(o.getElement(i, e).every(Number.isFinite)).toBe(true); }
    expect(r.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices()!.getCount() / 3, 0)).toBeLessThan(triMax);
    for (const t of r.listTextures()) expect(Math.max(...t.getSize()!)).toBeLessThanOrEqual(texMax);
    expect(r.listSkins()).toHaveLength(1); expect(f.height).toBeGreaterThan(0); expect(Math.max(...taille(doc))).toBeLessThan(5);
  });
  it('a ses teintes sur disque', () => {
    expect(Object.keys(f.tex).length).toBeGreaterThanOrEqual(2);
    for (const t of [...Object.values(f.tex), ...Object.values(f.emissif ?? {})]) expect(fs.existsSync(dossier + t), t).toBe(true);
  });
});

it('couvre les douze créatures, leurs clips de base et la faune', () => {
  for (const n of ['loup', 'araignee', 'guepe', 'slime', 'mimic', 'chauve_souris', 'treant', 'elementaire', 'scorpion', 'ver', 'scarabee', 'salamandre']) {
    for (const c of ['repos', 'marche', 'course', 'attaque1', 'attaque2', 'touche', 'mort', 'apparait']) expect(betes[n]?.clips[c], `${n}.${c}`).toBeTruthy();
    expect(betes[n].allures.marche).toBeLessThan(betes[n].allures.course!);
  }
  for (const n of ['lapin', 'oiseau', 'papillon', 'cerf']) for (const c of ['repos', 'marche']) expect(faune[n]?.clips[c], `${n}.${c}`).toBeTruthy();
});

it('fournit chaque teinte et chaque animation demandées par les données des monstres', () => {
  const manque: string[] = [];
  for (const m of Object.values(MONSTERS)) {
    const f = betes[m.model]; if (!f) continue;
    if (m.tint && !f.tex[m.tint]) manque.push(`${m.model} : teinte ${m.tint}`);
    for (const a of m.abilities) if (!f.clips[a.anim]) manque.push(`${m.model} : clip ${a.anim}`);
  }
  expect([...new Set(manque)]).toEqual([]);
});
