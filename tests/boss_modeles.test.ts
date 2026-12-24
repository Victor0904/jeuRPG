// Les onze boss sculptés : fichiers, budgets, squelettes, textures et clips pour chaque geste que la simulation leur demande.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOSSES } from '../src/data/bosses';

const D = 'public/assets/monstres/', cat = JSON.parse(readFileSync(D + 'boss/catalogue.boss.json', 'utf8')) as Record<string, { file: string; rig: string; height: number; clips: Record<string, string>; maison?: Record<string, string>; entree: string; attach: Record<string, string>; allures: Record<string, number> }>;
const glb = (f: string) => { const b = readFileSync(f), n = b.readUInt32LE(12); return { j: JSON.parse(b.toString('utf8', 20, 20 + n)), bin: b.subarray(20 + n + 8) }; };
const ual = new Set<string>(glb('public/assets/anims/ual.glb').j.animations.map((a: { name: string }) => a.name));
/** côté d'une image WebP (VP8 ou VP8L ou VP8X) */
const cote = (b: Buffer) => { const t = b.toString('latin1', 12, 16); return t === 'VP8X' ? 1 + b.readUIntLE(24, 3) : t === 'VP8L' ? 1 + (b.readUInt16LE(21) & 0x3fff) : b.readUInt16LE(26) & 0x3fff; };
const NOMS = ['ossevain', 'grolk', 'tissombre', 'sylvain', 'goulbrak', 'nymvara', 'kharzul', 'amenkhar', 'ymirok', 'fenrath', 'vulkhar'];

describe.each(NOMS)('boss %s', (nom) => {
  const f = cat['boss_' + nom], { j, bin } = glb(D + f.file), anims = new Map<string, number>(j.animations.map((a: any) => [a.name, Math.max(...a.samplers.map((s: any) => j.accessors[s.input].max[0]))]));
  it('tient le budget : 12 000 à 30 000 triangles, un seul matériau, textures de 2048', () => {
    const pr = j.meshes.flatMap((m: any) => m.primitives); const tri = pr.reduce((n: number, p: any) => n + j.accessors[p.indices].count / 3, 0);
    expect(tri).toBeGreaterThanOrEqual(12000); expect(tri).toBeLessThanOrEqual(30000); expect(pr.length).toBe(1);
    const m = j.materials[0]; for (const t of [m.pbrMetallicRoughness.baseColorTexture, m.pbrMetallicRoughness.metallicRoughnessTexture, m.normalTexture, m.emissiveTexture]) expect(t).toBeTruthy();
    for (const i of j.images) { const v = j.bufferViews[i.bufferView]; expect(cote(bin.subarray(v.byteOffset ?? 0))).toBe(2048); }
  });
  it('a le squelette annoncé et la taille de la simulation', () => {
    const os = j.skins[0].joints.map((i: number) => j.nodes[i].name); if (f.rig === 'ual') expect(os.length).toBe(65); else expect(os.length).toBeLessThanOrEqual(65);
    for (const o of Object.values(f.attach)) expect(os).toContain(o);
    expect(f.height).toBe(BOSSES[nom].height);      // hauteur du corps : couronnes, cornes et ramures dépassent
  });
  it('a un clip pour chaque geste demandé par son combat', () => {
    const src = readFileSync(`src/sim/boss/${nom}.ts`, 'utf8'), tags = new Set(['repos', 'marche', 'course', 'rugit', 'touche', 'etourdi', 'mort', 'apparait', 'attaque1', 'attaque2', 'attaque3', ...[...src.matchAll(/anim(?:\(|: )'(\w+)'/g)].map((m) => m[1])]);
    for (const t of tags) { expect(f.clips[t], t).toBeTruthy(); expect(f.rig === 'ual' ? ual.has(f.clips[t]) : anims.has(f.clips[t]), `${t} → ${f.clips[t]}`).toBe(true); }
    for (const [t, c] of Object.entries(f.maison ?? {})) expect(anims.has(c), `${t} → ${c}`).toBe(true);
    expect(anims.get(f.entree)).toBeGreaterThan(2.5); expect(f.allures.marche).toBeGreaterThan(0.3); expect(f.allures.course).toBeGreaterThan(f.allures.marche);
  });
  if (f.rig === 'propre') it('a au moins quatre attaques distinctes', () => expect(new Set(['attaque1', 'attaque2', 'attaque3', 'attaque4', 'frappe_sol', 'souffle', 'jette'].map((t) => f.clips[t])).size).toBeGreaterThanOrEqual(4));
});
