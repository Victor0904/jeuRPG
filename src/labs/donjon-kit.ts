// Planche du kit des donjons : /lab.html?m=donjon-kit&th=crypte&f=pilier,statue&n=0 (thème, filtres, page de 24)
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { WorldData, DungeonTheme } from '../world/types';
import { creerMatieres } from '../view/dungeon/matieres';
import { chargerKit, Lot } from '../view/dungeon/decor';
import { THEMES } from '../view/dungeon/themes';
import { createStage } from '../view/stage';

export default async function (root: HTMLElement, p: URLSearchParams) {
  root.style.cssText = 'position:fixed;inset:0'; const W = window as any, th = (p.get('th') ?? 'crypte') as DungeonTheme;
  const world = { id: 'monde', size: 6144, heightAt: () => 0, waterAt: () => -Infinity, zoneAt: () => 'valdore' } as unknown as WorldData, j = { id: 1, pos: { x: 0, y: -50, z: 0 }, prev: { x: 0, y: -50, z: 0 }, hp: 1, maxHp: 1, dead: false }, sim = { hour: 12, weather: { kind: 'clair', k: 0 }, player: j, time: 0 } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: 'ultra' }), { ctx } = stage, mat = creerMatieres(ctx), kit = await chargerKit(); await mat.pose(THEMES[th]); mat.u.dBrume.value.w = 0;
  const f = (p.get('f') ?? '').split(','), noms = [...kit.geo.keys()].filter((k) => f.some((q) => k.includes(q))).slice(+(p.get('n') ?? 0) * 24, (+(p.get('n') ?? 0) + 1) * 24), col = Math.ceil(Math.sqrt(noms.length * 1.7)), O = new THREE.Object3D(), pas = 3; O.rotation.y = +(p.get('ry') ?? 0.5);
  noms.forEach((n, i) => { const g = kit.geo.get(n)!, b = g.boundingBox!, t = b.getSize(new THREE.Vector3()), s = 2.4 / Math.max(t.x, t.y, t.z), c = b.getCenter(new THREE.Vector3()).multiplyScalar(s).applyEuler(O.rotation), l = new Lot(n, g); O.scale.setScalar(s); O.position.set((i % col) * pas - c.x, -Math.floor(i / col) * pas - c.y, -c.z); O.updateMatrix(); l.ajoute(O.matrix, [1.5, 1.35, 1.15, 0.3, 0.35, 0.5], -99); l.construire(mat.kit, ctx.scene); l.trie(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), 1e6); });
  stage.enter!('crypte', { theme: th, heightAt: () => -99 } as any, sim); const rows = Math.ceil(noms.length / col), z = Math.max(rows * pas, (col * pas) / 1.78) * 1.9; ctx.camera.fov = 30; ctx.camera.updateProjectionMatrix(); ctx.camera.position.set(((col - 1) * pas) / 2, (-(rows - 1) * pas) / 2, z); ctx.camera.lookAt(((col - 1) * pas) / 2, (-(rows - 1) * pas) / 2, 0); ctx.scene.fog = null;
  console.log(noms.join(' ')); const b = () => { stage.update!(0.016, sim, 1); stage.render(0.016); requestAnimationFrame(b); }; b(); setTimeout(() => { W.__noms = noms; W.__ready = true; }, 1500);
}
