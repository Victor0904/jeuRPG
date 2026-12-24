// Atelier du décor, planche de modèles : /lab.html?m=decor-planche&k=perso/autel_teleport,perso/portail_failles&col=4&biome=prairie&h=10&l=0
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Biome, WorldData } from '../world/types';
import { createStage } from '../view/stage';
import { bibliotheque } from '../view/decor/bibliotheque';
import { ecrirePose, PAS } from '../view/decor/pose';
import { d_un, fusionner } from '../view/decor/fusion';

export default async function (root: HTMLElement, p: URLSearchParams) { if (p.has('monde')) return (await import('./decor')).default(root, p);
  root.style.cssText = 'position:fixed;inset:0';
  const biome = (p.get('biome') ?? 'prairie') as Biome, world = { id: 'monde', size: 6144, heightAt: () => 0, waterAt: () => -Infinity, zoneAt: () => 'valdore', biomeAt: () => ({ [biome]: 1 }) } as unknown as WorldData;
  const joueur = { id: 1, pos: { x: 0, y: -99, z: 0 }, prev: { x: 0, y: -99, z: 0 }, hp: 1, maxHp: 1 }, sim = { hour: +(p.get('h') ?? 9.5), weather: { kind: 'clair', k: 1 }, player: joueur, time: 0 } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: 'haute' }), { ctx } = stage; stage.resolution.fixe = 1;
  const t0 = performance.now(), lib = await bibliotheque(ctx); console.info('bibliothèque', Math.round(performance.now() - t0), 'ms');
  let cles = (p.get('k') ?? 'perso/').split(',').flatMap((k) => (k.endsWith('/') ? [...lib.pieces.keys()].filter((x) => x.startsWith(k)) : [k])); const de = +(p.get('de') ?? 0); cles = cles.slice(de, de + +(p.get('n') ?? 999));
  const col = +(p.get('col') ?? Math.ceil(Math.sqrt(cles.length * 1.6))), lig = Math.ceil(cles.length / col), l = +(p.get('l') ?? 0), E = 12;
  const m = lib.matieres;
  cles.forEach((k, i) => {
    const piece = lib.pieces.get(k)!, d = new Float32Array(PAS), s = 9 / Math.max(piece.e.size[0], piece.e.size[1], piece.e.size[2] * 0.7), [a, , b, c, , e] = piece.e.box;
    ecrirePose(d, 0, world, { asset: k, x: i, y: 0, z: 0, yaw: 0, s: 1 }, piece); d[0] = -(a + c) / 2; d[2] = -(b + e) / 2;
    const g = new THREE.Group(); g.position.set(((i % col) - (col - 1) / 2) * E, 0, (Math.floor(i / col) - (lig - 1) / 2) * E * 1.15); g.scale.setScalar(s); g.rotation.y = +(p.get('r') ?? 0.5); ctx.scene.add(g);
    for (const f of ['s', 'n'] as const) { const geo = d_un(fusionner([{ piece, d, o: 0 }], l, f)); if (!geo) continue; const o = new THREE.Mesh(geo, f === 's' ? m.solideFusion : m.feuillageFusion); o.customDepthMaterial = m.ombre[f === 's' ? 'sf' : 'nf']; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
  });
  const sm = new THREE.MeshStandardMaterial({ color: biome === 'neige' ? '#dfe6ee' : biome === 'desert' ? '#c99a62' : '#7a7a5a', roughness: 1 }), sol = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), ctx.prepare(sm)); sol.receiveShadow = true; ctx.scene.add(sol);
  const inc = +(p.get('inc') ?? 0.55), D = Math.max(col * E / (innerWidth / innerHeight), lig * E * 1.15) * +(p.get('zoom') ?? 1) / (2 * Math.tan(0.12)); ctx.camera.fov = 0.24 * 180 / Math.PI; ctx.camera.updateProjectionMatrix();
  ctx.camera.position.set(0, 3 + Math.sin(inc) * D, Math.cos(inc) * D); ctx.camera.lookAt(0, 3, 0);
  let av = performance.now(); (globalThis as any).__decor = { ctx, stage, sim };
  const f = () => { const t = performance.now(), dt = Math.min(0.05, (t - av) / 1000); av = t; stage.update!(dt, sim, 1); if (p.has('nuit')) ctx.shared.uNight.value = 1; ctx.shared.uFogDensity.value = 0; stage.render(dt); requestAnimationFrame(f); }; f();
  setTimeout(() => { (window as any).__ready = true; }, 1200);
}
