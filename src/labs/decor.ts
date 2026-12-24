// Atelier du décor dans le vrai monde : /lab.html?m=decor&vue=foret&h=10&q=haute&meteo=clair
//   vue = nom ci-dessous, ou poi=<id> (d = distance, a = azimut), ou x, z, y, yaw, pitch · vitesse=65 vole tout droit · sans=herbe|nature|villages|vie|silhouettes|eau · mesure=1 temps GPU
//   __va({ vue | x, z, y, yaw, pitch, h, meteo }) déplace la caméra sans recharger
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { QualityLevel } from '../view/types';
import { createStage } from '../view/stage';
import { creerTerrain } from '../view/terrain';
import { creerEau } from '../view/water';
import { creerDecor } from '../view/decor';
import { loadWorld } from '../world/world';

type Vue = { x: number; z: number; y: number; yaw: number; pitch: number; h?: number; meteo?: string; k?: number };
const VUES: Record<string, Vue> = {
  prairie: { x: -1160, z: 1010, y: 2.4, yaw: 325, pitch: -2 }, foret: { x: 40, z: 1180, y: 2.2, yaw: 40, pitch: 3 }, marais: { x: 440, z: 2060, y: 2.4, yaw: 20, pitch: -3 }, desert: { x: 1900, z: -450, y: 3, yaw: 110, pitch: -4 },
  neige: { x: -1390, z: -1530, y: 2.4, yaw: 40, pitch: 2 }, volcan: { x: -480, z: -1900, y: 3, yaw: 40, pitch: 0 }, ciel: { x: -300, z: 900, y: 260, yaw: 235, pitch: -18 }, monts: { x: 0, z: 0, y: 40, yaw: 215, pitch: 2 },
};
export default async function (root: HTMLElement, q: URLSearchParams) {
  root.style.cssText = 'position:fixed;inset:0'; const world = await loadWorld(), num = (k: string, d: number) => +(q.get(k) ?? d);
  const j = { id: 1, pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, dead: false, radius: 0.4 };
  const sim = { hour: num('h', 10), weather: { kind: q.get('meteo') ?? 'clair', k: num('k', 1) }, player: j, time: 0, actors: new Map([[1, j]]), world, space: world } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: (q.get('q') ?? 'haute') as QualityLevel }), { ctx } = stage, cam = ctx.camera; stage.resolution.fixe = num('ech', 1); stage.chrono.detail = q.has('mesure');
  const terrain = creerTerrain(), eau = creerEau(terrain), decor = creerDecor(terrain), t0 = performance.now(); await terrain.init!(ctx); await eau.init!(ctx); const t1 = performance.now(); await decor.init!(ctx); console.info(`décor : ${(performance.now() - t1).toFixed(0)} ms (terrain ${(t1 - t0).toFixed(0)})`);
  const v = { x: 0, z: 0, y: 2, yaw: 0, pitch: 0, h: 10, meteo: 'clair', k: 1 }; let vit = num('vitesse', 0);
  const va = (o: Partial<Vue>) => {
    Object.assign(v, o); if (o.h !== undefined) (sim as any).hour = o.h; if (o.meteo) (sim.weather as any).kind = o.meteo; if (o.k !== undefined) sim.weather.k = o.k; const a = v.yaw * Math.PI / 180, b = v.pitch * Math.PI / 180, sol = Math.max(world.heightAt(v.x, v.z), world.waterAt(v.x, v.z)), y = sol + v.y; cam.position.set(v.x, vit ? Math.max(y, cam.position.y + (y - cam.position.y) * 0.05) : y, v.z);
    cam.lookAt(v.x + Math.sin(a) * Math.cos(b), cam.position.y + Math.sin(b), v.z + Math.cos(a) * Math.cos(b)); const d = 6, x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d; Object.assign(j.prev, j.pos); Object.assign(j.pos, { x, y: world.heightAt(x, z), z });
  };
  const viser = (id: string, d: number, a: number, dy: number): Partial<Vue> => { const p = world.pois.find((x) => x.id === id)!, r = a * Math.PI / 180, x = p.x + Math.sin(r) * d, z = p.z + Math.cos(r) * d; return { x, z, y: dy, yaw: a + 180, pitch: Math.atan2(world.heightAt(p.x, p.z) + 3 - Math.max(world.heightAt(x, z), world.waterAt(x, z)) - dy, d) * 57.3 }; };
  va({ ...(VUES[q.get('vue') ?? 'prairie']), ...(q.has('poi') ? viser(q.get('poi')!, num('d', 40), num('a', 180), num('dy', 3)) : {}), ...Object.fromEntries(['x', 'z', 'y', 'yaw', 'pitch'].filter((c) => q.has(c)).map((c) => [c, num(c, 0)])) });
  const sans = q.get('sans') ?? '', cacher = () => { if (sans.includes('herbe')) decor.herbe.groupe.visible = false; if (sans.includes('nature')) decor.nature.groupe.visible = false; if (sans.includes('villages')) decor.villages.groupe.visible = false; if (sans.includes('vie')) decor.vie.groupe.visible = false; if (sans.includes('silhouettes')) decor.nature.imposteurs.groupe.visible = false; if (sans.includes('eau')) ctx.scene.getObjectByName('eau')!.visible = false; };
  for (const s of [stage, terrain, eau, decor]) await s.enter!('monde', world, sim); cacher(); console.info(`prêt à jouer : ${(performance.now() - t0).toFixed(0)} ms`);
  await stage.precompile();
  const pas: number[] = [];
  Object.assign(window as any, { THREE, __stage: stage, __decor: decor, __monde: world, __sim: sim, __pas: pas, __vitesse: (x: number) => { vit = x; }, __renderInfo: () => ({ ...stage.stats(), seme: +decor.avancement().toFixed(2), visibles: decor.nature.visibles }),
    __va: async (o: any) => { va({ ...(o.vue ? VUES[o.vue] : {}), ...(o.poi ? viser(o.poi, o.d ?? 40, o.a ?? 180, o.dy ?? 3) : {}), ...o }); for (const s of [stage, terrain, eau, decor]) await s.enter!('monde', world, sim); cacher(); await new Promise((r) => setTimeout(r, o.attente ?? 1500)); } });
  const h = new THREE.Timer(); let i = 0;
  ctx.renderer.setAnimationLoop(() => {
    h.update(); const dt = Math.min(0.05, h.getDelta()), a = performance.now(); (sim as any).time += dt; if (vit) va({ x: v.x + Math.sin(v.yaw * Math.PI / 180) * vit * dt, z: v.z + Math.cos(v.yaw * Math.PI / 180) * vit * dt });
    stage.update!(dt, sim, 1); terrain.update!(dt, sim, 1); eau.update!(dt, sim, 1); const b = performance.now(); decor.update!(dt, sim, 1); pas.push(performance.now() - b); stage.render(dt); void a; if (++i === 12) (window as any).__ready = true;
  });
}
