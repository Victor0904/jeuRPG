// Décor : le catalogue tient ses promesses (fichiers, tailles, collisions), la pose et la fusion ne trahissent ni la place ni l'échelle.
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Placement, WorldData } from '../src/world/types';
import type { Entree, Piece } from '../src/view/decor/bibliotheque';
import { d_un, fusionner } from '../src/view/decor/fusion';
import { Nature } from '../src/view/decor/nature';
import { ecrirePose, PAS } from '../src/view/decor/pose';
import { loadWorld } from '../src/world/world';

const D = 'public/assets/decor/', cat: Record<string, Entree> = JSON.parse(readFileSync(D + 'catalogue.json', 'utf8'));
/** en-tête JSON d'un GLB */
const glb = (f: string) => { const b = readFileSync(D + f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

describe('catalogue', () => {
  it('chaque clé a son fichier, une taille plausible et une boîte cohérente', () => {
    for (const [k, e] of Object.entries(cat)) {
      expect(existsSync(D + e.file), k).toBe(true); const [a, b, c, d, f, g] = e.box; expect(Math.max(...e.size), k).toBeLessThan(60); expect(Math.max(...e.size), k).toBeGreaterThan(0.02);
      [d - a, f - b, g - c].forEach((v, i) => expect(Math.abs(v - e.size[i]), k).toBeLessThan(0.03));
    }
  });
  it('les collisions tiennent dans le modèle', () => {
    for (const [k, { collider: c, size }] of Object.entries(cat)) if (c) { expect(c.h, k).toBeGreaterThan(0); expect(2 * (c.k === 'c' ? c.r! : Math.max(c.hx!, c.hz!)), k).toBeLessThanOrEqual(Math.max(...size) * 1.25 + 0.5); }
  });
  it('au moins 25 pièces « perso » et les pièces demandées', () => {
    expect(Object.keys(cat).filter((k) => k.startsWith('perso/')).length).toBeGreaterThanOrEqual(25);
    for (const k of ['autel_teleport', 'portail_failles', 'entree_mine', 'porte_crypte', 'arche_elfique', 'grand_arbre', 'os_crane', 'arche_gres_1', 'obelisque', 'cristal_glace_1', 'basalte_1', 'arbre_calcine_1', 'champi_geant_1', 'roseaux_1', 'nenuphar_1', 'pont_bois', 'pont_pierre', 'tente_1', 'totem_1', 'moulin', 'statue_dame', 'quai', 'epave']) expect(cat['perso/' + k], k).toBeTruthy();
  });
  it('les lots contiennent trois niveaux de détail de plus en plus légers', () => {
    let trois = 0; for (const l of ['nature', 'village', 'props', 'perso']) {
      expect(statSync(`${D}lots/${l}.glb`).size).toBeLessThan(12e6); const j = glb(`lots/${l}.glb`), n = new Map<string, number[]>();
      for (const o of j.nodes) if (o.extras) { const t = n.get(o.extras.k) ?? n.set(o.extras.k, [0, 0, 0]).get(o.extras.k)!; t[o.extras.l] += j.accessors[j.meshes[o.mesh].primitives[0].indices].count / 3; }
      for (const [k, [a, b, c]] of n) { expect(cat[k], k).toBeTruthy(); expect(b, k).toBeLessThanOrEqual(a); expect(c, k).toBeLessThanOrEqual(b); if (c < a * 0.4) trois++; }
    }
    expect(trois).toBeGreaterThan(180);
  });
});

/** triangle de 1 m, normale +z, teinte pleine */
const piece = (cle: string, sway?: 'feuilles'): Piece => {
  const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setAttribute('a_normale', new A(new Int8Array([0, 0, 127, 127, 0, 0, 127, 127, 0, 0, 127, 127]), 4, true)); g.setAttribute('uv', new A(new Float32Array(6), 2)); g.setAttribute('a_couleur', new A(new Uint8Array(12).fill(255), 4, true)); g.setAttribute('_mat', new A(new Uint8Array(12), 4)); g.setIndex([0, 1, 2]);
  return { cle, e: { file: '', size: [1, 1, 0], tris: 1, box: [0, 0, 0, 1, 1, 0], sway }, taille: 1, niveaux: [{ s: g }, { s: g }, { s: g }], lierre: false };
};
const monde = (b: object) => ({ biomeAt: () => b }) as unknown as WorldData;
const pose = (q: Partial<Placement>, p: Piece, b: object = { prairie: 1 }) => { const d = new Float32Array(PAS); ecrirePose(d, 0, monde(b), { asset: p.cle, x: 10, y: 2, z: -5, yaw: 0, s: 1, ...q }, p); return d; };

describe('pose et fusion', () => {
  it('le maillage fusionné suit la convention du monde : yaw tourne +z vers +x', () => {
    const p = piece('village/Mur'), g = d_un(fusionner([{ piece: p, d: pose({ yaw: Math.PI / 2, s: 2 }, p), o: 0 }, { piece: p, d: pose({ x: 0, y: 0, z: 0 }, p), o: 0 }], 0, 's'))!, P = g.getAttribute('position'), N = g.getAttribute('normal');
    expect(P.count).toBe(6); [10, 2, -7].forEach((v, i) => expect(P.array[3 + i]).toBeCloseTo(v)); expect(N.getX(0)).toBeCloseTo(1, 1); expect([...g.index!.array]).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it('le feuillage prend le ton du biome, une teinte vive l’emporte', () => {
    const p = piece('nature/CommonTree_1', 'feuilles'), vert = pose({}, p), roux = pose({}, p, { automne: 1 }), or = pose({ tint: '#e8a23c' }, p); expect(vert[9]).toBeGreaterThan(vert[8]); expect(roux[8]).toBeGreaterThan(roux[9]); expect(or[8]).toBeGreaterThan(or[9]);
    expect(pose({}, p, { ville: 0.7, neige: 0.3 })[14]).toBeGreaterThan(0.9);                                    // un village sous la neige reste enneigé
  });
});

describe('tri des niveaux de détail', () => {
  it('chaque pièce est dessinée une fois, dans le bon niveau, même si le tampon grandit ou si on masque le lot', () => {
    const p = { ...piece('nature/Rock_Medium_1'), taille: 3 }, mat = new THREE.MeshBasicMaterial(), M = { solide: mat, feuillage: mat, ombre: { s: mat, n: mat }, textures: {} };
    const ctx = { quality: { level: 'haute', shadowDist: 200, viewDist: 4000, trees: 1 }, shared: { uTime: { value: 0 }, uNight: { value: 0 } }, prepare: (m: unknown) => m } as any;
    const n = new Nature(ctx, { pieces: new Map([[p.cle, p]]), matieres: M } as any, monde({ prairie: 1 })), l = Array.from({ length: 300 }, (_, i) => ({ asset: p.cle, x: (i % 5) - 2, y: 0, z: -6 - i * 0.7, yaw: 0, s: 1 }));
    n.poser('t', n.convertir(l, 0, -100, 64)); const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000), tout = new Float32Array(24).map((_, i) => (i % 4 === 3 ? 1e6 : 0)); // plans toujours satisfaits : tout est dans le champ
    const lots = () => [0, 1, 2].map((k) => n.groupe.children.find((m) => m.name === `${p.cle}.${k}s`) as THREE.Mesh), nb = (m: THREE.Mesh) => (m.visible ? Math.min((m.geometry as THREE.InstancedBufferGeometry).instanceCount, (m.geometry as any)._maxInstanceCount) : 0);
    cam.updateMatrixWorld(); n.choisir(cam, tout); const a = lots().map(nb), fin = l.filter((q) => Math.hypot(q.x, q.z) < 132 * 1.12).length; expect(n.visibles).toBe(fin);
    expect(a[0] + a[1] + a[2]).toBeGreaterThanOrEqual(fin); expect(a[0] + a[1] + a[2]).toBeLessThan(fin * 1.15); expect(a[2]).toBeGreaterThan(a[0]);      // le surplus : les pièces en fondu entre deux niveaux
    for (const m of lots()) m.visible = false; cam.position.x = 0.01; cam.updateMatrixWorld(); n.choisir(cam, tout); expect(lots().map(nb)).toEqual(a);
  });
});

describe('monde', () => {
  it('tout ce que le monde pose existe au catalogue', async () => {
    const w = await loadWorld(), manque = new Set<string>(); for (const s of w.settlements) for (const p of s.props) if (!cat[p.asset]) manque.add(p.asset); for (let i = 0; i < 48; i += 3) for (let j = 0; j < 48; j += 3) for (const p of w.scatter(i, j)) if (!cat[p.asset]) manque.add(p.asset); expect([...manque]).toEqual([]);
  });
});
