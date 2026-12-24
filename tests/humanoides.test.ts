// Monstres humanoïdes : squelette commun, clips réels, teintes demandées par les données du jeu.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { MONSTERS } from '../src/data/monsters';

interface Fiche { file: string; rig: string; tex: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number; attach: Record<string, string> }
const M = 'public/assets/monstres/', cat: Record<string, Fiche> = JSON.parse(fs.readFileSync(M + 'catalogue.humanoides.json', 'utf8'));
const ATTENDUS = ['imp', 'puglin', 'orc_guerrier', 'orc_chaman', 'bandit', 'cultiste', 'zombie', 'momie', 'squelette', 'squelette_guerrier', 'squelette_mage', 'golem', 'lycan', 'chevalier_demon', 'naga', 'givre_geant'];
const lit = (f: string) => { const b = fs.readFileSync(f); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); };
const ual = lit('public/assets/anims/ual.glb'), clips = new Set(ual.animations.map((a: any) => a.name));
/** os → rotation de repos et parent (ual.glb n’a pas de peau : tous ses nœuds sont des os, sauf ses deux conteneurs) */
const os = (j: any) => { const parent: Record<number, string> = {}; for (const n of j.nodes) for (const c of n.children ?? []) parent[c] = n.name; return new Map<string, { q: number[]; p?: string }>((j.skins?.[0].joints ?? j.nodes.map((_: unknown, i: number) => i)).map((i: number) => [j.nodes[i].name, { q: j.nodes[i].rotation ?? [0, 0, 0, 1], p: parent[i] }])); };
const ref = os(ual); for (const n of ['Armature', 'Mannequin']) ref.delete(n);

it('contient exactement les seize modèles', () => expect(Object.keys(cat).sort()).toEqual([...ATTENDUS].sort()));

describe.each(Object.entries(cat))('%s', (nom, f) => {
  const j = lit(M + f.file), O = os(j);
  it('partage les 65 os et leur orientation de repos avec ual.glb', () => {
    expect([...O.keys()].sort()).toEqual([...ref.keys()].sort()); expect(O.size).toBe(65);
    for (const [n, { q, p }] of O) { const r = ref.get(n)!; if (n !== 'root') expect(p, n).toBe(r.p); expect(Math.abs(q.reduce((s, v, k) => s + v * r.q[k], 0)), n).toBeGreaterThan(0.9999); }
  });
  it('tient le budget : un maillage, une matière, moins de 20 000 triangles', () => {
    expect(j.meshes).toHaveLength(1); expect(j.meshes[0].primitives).toHaveLength(1); expect(j.materials).toHaveLength(1);
    const n = j.accessors[j.meshes[0].primitives[0].indices].count / 3; expect(n).toBeGreaterThan(6000); expect(n).toBeLessThan(20000);
    const m = j.materials[0]; expect(m.normalTexture).toBeDefined(); expect(m.pbrMetallicRoughness.metallicRoughnessTexture).toBeDefined();
  });
  it('ne cite que des clips, des os et des images qui existent', () => {
    for (const [k, c] of Object.entries(f.clips)) expect(clips.has(c), `${k} → ${c}`).toBe(true);
    for (const o of Object.values(f.attach)) expect(O.has(o), o).toBe(true);
    expect(Object.keys(f.tex).length).toBeGreaterThanOrEqual(2);
    for (const x of [...Object.values(f.tex), ...Object.values(f.emissif ?? {})]) expect(fs.statSync(M + x).size, x).toBeGreaterThan(1000);
  });
  it('annonce une hauteur de corps plausible', () => { expect(f.height).toBeGreaterThan(0.8); expect(f.height).toBeLessThan(3.6); expect(f.rig).toBe('ual'); });
  it('fournit les teintes demandées par les données', () => { for (const m of Object.values(MONSTERS)) if (m.model === nom && m.tint) expect(Object.keys(f.tex), m.name).toContain(m.tint); });
});
