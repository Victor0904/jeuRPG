// Armes : le catalogue, les GLB, les atlas peints et les icônes doivent s'accorder.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

type V3 = [number, number, number];
interface Fiche { slot: string; weapon?: string; offhand?: string; file: string; attach: string; tier: number; label: string; prise: { os: string; p: V3; q: [number, number, number, number] }; prise2?: V3; corde?: V3; bout: V3; base: V3; size: V3; tris: number; lueur?: number; couleur?: string }
const A = 'public/assets/', cat: Record<string, Fiche> = JSON.parse(fs.readFileSync(A + 'equipement/catalogue.armes.json', 'utf8'));
const TYPES = ['epee', 'masse', 'dague', 'epee2m', 'hache2m', 'marteau2m', 'lance', 'baton', 'baguette', 'arc'], attendus = [...TYPES.flatMap((t) => [1, 2, 3, 4, 'leg'].map((n) => `${t}_${n}`)), ...[1, 2, 3, 4, 'leg'].map((n) => `bouclier_${n}`), ...['orbe', 'livre'].flatMap((t) => [1, 2, 3, 'leg'].map((n) => `${t}_${n}`))];
/** en-tête JSON et contenu binaire d'un GLB */
const glb = (f: string) => { const b = fs.readFileSync(f), n = b.readUInt32LE(12); expect(b.toString('ascii', 0, 4)).toBe('glTF'); expect(b.readUInt32LE(8)).toBe(b.length); return { j: JSON.parse(b.toString('utf8', 20, 20 + n)), bin: b.subarray(28 + n) }; };

it('contient les 63 modèles prévus et rien d’autre', () => { expect(Object.keys(cat).sort()).toEqual([...attendus].sort()); expect(new Set(Object.values(cat).map((f) => f.label)).size).toBe(63); });

describe.each(Object.entries(cat))('%s', (cle, f) => {
  const { j, bin } = glb(A + f.file), prim = j.meshes[0].primitives[0], pos = j.accessors[prim.attributes.POSITION], leg = cle.endsWith('_leg');
  it('tient le budget : un matériau, 800 à 4000 triangles', () => {
    expect(j.meshes).toHaveLength(1); expect(j.meshes[0].primitives).toHaveLength(1); expect(j.accessors[prim.indices].count / 3).toBe(f.tris); expect(f.tris).toBeGreaterThanOrEqual(800); expect(f.tris).toBeLessThanOrEqual(4000);
    for (const im of j.images) expect(fs.statSync(A + 'equipement/armes/' + im.uri).size).toBeGreaterThan(2000);
  });
  it('a des sommets, normales et UV sains', () => {
    const v = j.bufferViews[pos.bufferView], P = new Float32Array(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + pos.count * 12)); expect(P.every(Number.isFinite)).toBe(true);
    const n = j.bufferViews[j.accessors[prim.attributes.NORMAL].bufferView]; let faibles = 0; for (let i = 0; i < pos.count; i++) if (Math.hypot(...[0, 1, 2].map((k) => bin.readInt8(n.byteOffset + i * 4 + k) / 127)) < 0.9) faibles++; expect(faibles).toBe(0);
    for (let k = 0; k < 3; k++) expect(pos.max[k] - pos.min[k]).toBeCloseTo(f.size[k], 2);
  });
  it('suit la convention de prise et de traînée', () => {
    const gauche = !f.weapon || f.weapon === 'arc'; expect(f.prise.os).toBe(gauche ? 'hand_l' : 'hand_r'); expect(f.attach).toBe(gauche ? 'main_g' : 'main_d'); expect(f.slot).toBe(f.weapon ? 'arme' : 'gauche'); expect(Math.hypot(...f.prise.q)).toBeCloseTo(1, 5); expect(f.tier).toBe(leg ? 5 : +cle.split('_')[1]);
    // le bout touche le modèle, au-delà de la base ; la poignée (origine) est dans la boîte
    for (let k = 0; k < 3; k++) { expect(f.bout[k]).toBeGreaterThan(pos.min[k] - 0.1); expect(f.bout[k]).toBeLessThan(pos.max[k] + 0.1); expect(pos.min[k]).toBeLessThanOrEqual(0); expect(pos.max[k]).toBeGreaterThanOrEqual(0); }
    if (f.weapon) { expect(f.bout[1]).toBeGreaterThan(f.base[1] + 0.15); expect(pos.max[1]).toBeGreaterThan(Math.abs(pos.min[1]) * 0.9); }
    if (/2m|lance|baton/.test(f.weapon ?? '')) { expect(f.prise2![1]).toBeLessThan(-0.1); expect(f.prise2![1]).toBeGreaterThan(pos.min[1]); }
  });
  it('ne brille que si elle est légendaire', () => { expect(!!f.lueur).toBe(leg); expect(!!j.materials[0].emissiveTexture).toBe(leg); if (leg) expect(j.materials[0].extensions.KHR_materials_emissive_strength.emissiveStrength).toBe(f.lueur); if (leg) expect(f.couleur).toMatch(/^#[0-9a-f]{6}$/); });
  if (f.weapon === 'arc') it('a une corde qui se tend', () => {
    expect(j.meshes[0].extras.targetNames).toEqual(['tire']); expect(f.corde![2]).toBeLessThan(-0.1); expect(j.accessors[prim.targets[0].POSITION].min[2]).toBeCloseTo(-0.42, 1);
  });
  it.skipIf(!fs.existsSync('assets-src/rendus/armes'))('a son icône 256 × 256 transparente', () => { const b = fs.readFileSync(`assets-src/rendus/armes/${cle}.png`); expect([b.readUInt32BE(16), b.readUInt32BE(20), b[25]]).toEqual([256, 256, 6]); });
});
