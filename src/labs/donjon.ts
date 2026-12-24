// Atelier des donjons : /lab.html?m=donjon&id=crypte&salle=nef&h=2.6&r=7&a=0&q=ultra
//   id instance ou faille (graine=…) · salle nom ou type de salle · a angle de caméra (degrés, 0 = depuis l'entrée) · r recul (m) · h hauteur (m) · t temps (s) · boss=1 boss vaincu
//   __vue({ salle, a, r, h, x, z }) replace la caméra · __d le donjon · __evt(e) envoie un événement
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { DungeonId } from '../sim/types';
import type { QualityLevel } from '../view/types';
import type { WorldData } from '../world/types';
import { buildDungeon } from '../world/dungeons';
import { creerVueDonjon } from '../view/dungeon';
import { createStage } from '../view/stage';

export default async function (root: HTMLElement, p: URLSearchParams) {
  root.style.cssText = 'position:fixed;inset:0';
  const id = (p.get('id') ?? 'crypte') as DungeonId, d = buildDungeon(id, { seed: p.has('graine') ? +p.get('graine')! : undefined }), W = window as any;
  const world = { id: 'monde', size: 6144, heightAt: () => 0, waterAt: () => -Infinity, zoneAt: () => 'valdore', normalAt: () => ({ x: 0, y: 1, z: 0 }) } as unknown as WorldData;
  const joueur = { id: 1, pos: { x: d.entry.x, y: 0, z: d.entry.z }, prev: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, dead: false }, sim = { hour: 12, weather: { kind: 'clair', k: 0 }, player: joueur, time: +(p.get('t') ?? 0) } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: (p.get('q') ?? 'ultra') as QualityLevel }), { ctx } = stage, vue = creerVueDonjon(); if (p.has('ech')) { stage.resolution.fixe = +p.get('ech')!; stage.setLevel(ctx.quality.level); }
  await vue.init!(ctx);
  // silhouette de 1,8 m pour juger les proportions et les ombres
  const heros = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 6, 16), ctx.prepare(new THREE.MeshStandardMaterial({ color: '#a89684', roughness: 0.7 }))); heros.castShadow = heros.receiveShadow = true; ctx.scene.add(heros);
  const placer = (o: { salle?: string; a?: number; r?: number; h?: number; x?: number; z?: number; u?: number; v?: number; cap?: number }) => {
    const s = d.salles.find((q) => q.nom === o.salle || q.kind === o.salle) ?? d.salles[0], c = ((o.cap ?? s.cap) * Math.PI) / 180, x = o.x ?? s.x + Math.sin(c) * (o.u ?? 0) - Math.cos(c) * (o.v ?? 0), z = o.z ?? s.z + Math.cos(c) * (o.u ?? 0) + Math.sin(c) * (o.v ?? 0), P = { x, y: d.heightAt(x, z), z }; d.collide(P, 0.4, 1.8); P.y = d.heightAt(P.x, P.z);
    Object.assign(joueur.pos, P); Object.assign(joueur.prev, P); heros.position.set(P.x, P.y + 0.87, P.z); const y = c + ((o.a ?? 0) * Math.PI) / 180 + Math.PI, r = o.r ?? 7, h = o.h ?? 2.6, dir = new THREE.Vector3(Math.sin(y) * r, h - 1.5, Math.cos(y) * r), L = dir.length(); dir.normalize();
    const k = Math.max(1, d.ray({ x: P.x, y: P.y + 1.5, z: P.z }, dir, L) - 0.25); ctx.camera.position.set(P.x + dir.x * k, P.y + 1.5 + dir.y * k, P.z + dir.z * k); ctx.camera.lookAt(P.x, P.y + 1.7 + (p.has('haut') ? +p.get('haut')! : 0), P.z); ctx.camera.updateMatrixWorld(); stage.teleported();
  };
  const n = (k: string, v?: number) => (p.has(k) ? +p.get(k)! : v);
  stage.enter!(id, d, sim); await vue.enter!(id, d, sim); placer({ salle: p.get('salle') ?? 'entree', a: n('a'), r: n('r'), h: n('h'), x: n('x'), z: n('z'), u: n('u'), v: n('v') }); vue.update!(0, sim, 1);
  if (p.has('boss')) vue.onEvent!({ t: 'boss_fin', id: 1, win: true, first: true, underlevel: 0 }, sim);
  await stage.precompile(); W.__vue = placer; W.__d = d; W.__evt = (e: any) => vue.onEvent!(e, sim); W.__sim = sim; W.__entrer = async (q: 'monde' | DungeonId) => { const D = q === 'monde' ? world : buildDungeon(q); if ('entry' in D) Object.assign(joueur.pos, { x: D.entry.x, y: 0, z: D.entry.z }); await stage.enter!(q, D as any, sim); await vue.enter!(q, D as any, sim); }; W.__stage = stage; W.__renderInfo = () => ({ ...stage.stats(), tranches: undefined, ...vue.stats!() });
  let av = performance.now(); const boucle = (t: number) => { const dt = Math.min(0.05, (t - av) / 1000); av = t; (sim as any).time += dt; stage.update!(dt, sim, 1); vue.update!(dt, sim, 1); stage.render(dt); requestAnimationFrame(boucle); }; requestAnimationFrame(boucle);
  setTimeout(() => { W.__ready = true; }, 300);
}
