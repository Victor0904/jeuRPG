// Atelier du sol et de l'eau : /lab.html?m=terrain&vue=lac&h=10&meteo=pluie&q=ultra
//   vue = nom d'une vue ci-dessous, ou x, z, y (hauteur au-dessus du sol), yaw, pitch en degrés · monde=faux force le monde factice
//   sans=eau|sol retire un système (mesure de coût) · mesure=1 détail GPU · nu=1 coupe occlusion et rayons
//   __va({x, z, y, yaw, pitch, h, meteo, k}) déplace la caméra ; __verifie() compare la surface dessinée au relief du monde
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { WorldData } from '../world/types';
import type { QualityLevel } from '../view/types';
import { createStage } from '../view/stage';
import { creerTerrain } from '../view/terrain';
import { creerEau } from '../view/water';
import { mondeFactice } from './terrain_monde';

type Vue = { x: number; z: number; y: number; yaw: number; pitch: number; h?: number; meteo?: string; k?: number };
const VUES: Record<string, Vue> = {
  lac: { x: -300, z: 352, y: 3.4, yaw: 188, pitch: -4 }, rive: { x: -302, z: 329, y: 1.7, yaw: 235, pitch: -16 }, pave: { x: 12, z: 26, y: 1.8, yaw: 200, pitch: -20 }, place: { x: 0, z: 60, y: 6, yaw: 180, pitch: -12 },
  prairie: { x: -1500, z: 1500, y: 2.2, yaw: 300, pitch: -8 }, route: { x: -830, z: 895, y: 2.4, yaw: 215, pitch: -14 }, automne: { x: 180, z: 1700, y: 2.2, yaw: 20, pitch: -10 },
  marais: { x: 1850, z: 1450, y: 2.4, yaw: 60, pitch: -10 }, desert: { x: 1900, z: -450, y: 3, yaw: 110, pitch: -7 }, neige: { x: -1500, z: -1300, y: 3, yaw: 215, pitch: 0 },
  basalte: { x: 960, z: -1800, y: 2.5, yaw: 150, pitch: -14 }, volcan: { x: 1100, z: -1900, y: 6, yaw: 150, pitch: -8 }, riviere: { x: -1686, z: 1284, y: 3.4, yaw: -14, pitch: -9 }, rapides: { x: -868, z: -826, y: 4, yaw: 212, pitch: -4 },
  cascade: { x: 1046, z: -458, y: 3, yaw: 242, pitch: 0 }, mer: { x: -2690, z: 600, y: 2.6, yaw: 262, pitch: -7 }, cote: { x: -2660, z: 640, y: 40, yaw: 235, pitch: -16 }, falaise: { x: 256, z: -902, y: 2.5, yaw: 168, pitch: 14 }, falaise2: { x: 1648, z: -1092, y: 3, yaw: 174, pitch: 14 },
  ciel: { x: -300, z: 900, y: 260, yaw: 185, pitch: -14 }, haut: { x: 400, z: 300, y: 700, yaw: 225, pitch: -28 }, monts: { x: 0, z: 0, y: 40, yaw: 215, pitch: 2 },
};

export default async function (root: HTMLElement, params: URLSearchParams) {
  root.style.cssText = 'position:fixed;inset:0';
  let world: WorldData;
  try { if (params.get('monde') === 'faux') throw 0; world = await (await import('../world/world')).loadWorld(); } catch { world = mondeFactice(); console.info('monde factice'); }
  const j = { id: 1, pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, dead: false, radius: 0.4 };
  const sim = { hour: +(params.get('h') ?? 10), weather: { kind: params.get('meteo') ?? 'clair', k: +(params.get('k') ?? 1) }, player: j, time: 0, actors: new Map([[1, j]]), world, space: world } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: (params.get('q') ?? 'ultra') as QualityLevel }), { ctx } = stage, cam = ctx.camera;
  stage.resolution.fixe = +(params.get('ech') ?? 1); stage.chrono.detail = params.has('mesure');
  if (params.has('nu')) stage.setQuality!({ ...ctx.quality, ssao: false, godrays: false });
  const t0 = performance.now(), sans = params.get('sans') ?? '', terrain = creerTerrain(), eau = creerEau(terrain);
  await terrain.init!(ctx); const t1 = performance.now(); await eau.init!(ctx); console.info(`sol ${(t1 - t0).toFixed(0)} ms, eau ${(performance.now() - t1).toFixed(0)} ms`);
  if (sans.includes('sol')) ctx.scene.getObjectByName('terrain')!.visible = false;
  if (sans.includes('eau')) ctx.scene.getObjectByName('eau')!.visible = false;
  ctx.scene.updateMatrixWorld();

  // repères d'échelle : un personnage de 1,8 m et quelques blocs
  const mannequin = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.16, 8, 16), ctx.prepare(new THREE.MeshStandardMaterial({ color: '#a5281f', roughness: 0.7 }))); mannequin.castShadow = mannequin.receiveShadow = true; ctx.scene.add(mannequin);
  const v: Required<Vue> = { x: 0, z: 0, y: 2, yaw: 0, pitch: 0, h: 10, meteo: 'clair', k: 1 }, vit = +(params.get('vitesse') ?? 0);
  const va = (o: Partial<Vue> = {}) => {
    Object.assign(v, o); if (o.h !== undefined) (sim as any).hour = o.h; if (o.meteo) (sim.weather as any).kind = o.meteo; if (o.k !== undefined) sim.weather.k = o.k;
    const a = v.yaw * Math.PI / 180, b = v.pitch * Math.PI / 180, sol = Math.max(world.heightAt(v.x, v.z), world.waterAt(v.x, v.z)); cam.position.set(v.x, sol + v.y, v.z);
    cam.lookAt(v.x + Math.sin(a) * Math.cos(b), sol + v.y + Math.sin(b), v.z + Math.cos(a) * Math.cos(b));
    const d = 7, x = v.x + Math.sin(a + 0.22) * d, z = v.z + Math.cos(a + 0.22) * d, y = Math.max(world.heightAt(x, z), world.waterAt(x, z) - 0.9); Object.assign(j.prev, j.pos); Object.assign(j.pos, { x, y, z }); mannequin.position.set(x, y + 0.9, z);
  };
  va({ ...(VUES[params.get('vue') ?? 'lac'] ?? VUES.lac), ...Object.fromEntries(['x', 'z', 'y', 'yaw', 'pitch'].filter((c) => params.has(c)).map((c) => [c, +params.get(c)!])) });
  mannequin.visible = !params.has('seul') && v.y < 20;
  stage.enter!('monde', world, sim); terrain.enter!('monde', world, sim); eau.enter!('monde', world, sim);
  const entre = () => { const m = sim.weather.kind; ctx.shared.uWet.value = m === 'pluie' || m === 'orage' ? sim.weather.k : 0; ctx.shared.uSnow.value = m === 'neige' || m === 'blizzard' ? sim.weather.k : 0; };
  entre(); await stage.precompile();

  Object.assign(window as any, {
    THREE, __stage: stage, __sim: sim, __monde: world, __eau: eau, __terrain: terrain, __VUES: VUES, __renderInfo: () => stage.stats(),
    __va: (o: Partial<Vue> & { vue?: string }) => { va({ ...(o.vue ? VUES[o.vue] : {}), ...o }); entre(); stage.enter!('monde', world, sim); },
    /** écart (m) entre le sol réellement dessiné et world.terrainAt (heightAt sans les ponts), lu dans le tampon de profondeur vu de dessus */
    __verifie: () => {
      const r = ctx.renderer, N = 256, c = new THREE.OrthographicCamera(-24, 24, 24, -24, 1, 400), rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, format: THREE.RGBAFormat });
      const sol = ctx.scene.getObjectByName('sol') as THREE.Mesh, m0 = sol.material, m = (m0 as THREE.MeshStandardMaterial).clone(); m.onBeforeCompile = (sh, q) => { (m0 as THREE.Material).onBeforeCompile(sh, q); sh.fragmentShader = sh.fragmentShader.replace(/\}\s*$/, 'gl_FragColor = vec4(t_p, 1.); }'); }; m.customProgramCacheKey = () => 'verif';
      let pire = 0, pres = 0, som = 0, nb = 0; const px = new Float32Array(N * N * 4);
      c.position.set(cam.position.x, cam.position.y + 200, cam.position.z); c.up.set(0, 0, -1); c.lookAt(cam.position.x, 0, cam.position.z); c.updateMatrixWorld(); c.layers.enableAll();
      const caches = ctx.scene.children.filter((o) => o.name !== 'terrain' && o.visible); caches.forEach((o) => { o.visible = false; });
      sol.material = m; r.setRenderTarget(rt); r.clear(); r.render(ctx.scene, c); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(null); sol.material = m0; caches.forEach((o) => { o.visible = true; });
      for (let i = 0; i < N * N; i++) {
        const X = px[i * 4], Z = px[i * 4 + 2], dx = X - cam.position.x, dz = Z - cam.position.z; if (Math.abs(dx - ((i % N + 0.5) / N - 0.5) * 48) > 0.5) continue;      // hors du champ de la vraie caméra : pas de carreau
        const e = Math.abs(px[i * 4 + 1] - (world.terrainAt ?? world.heightAt)(X, Z)); pire = Math.max(pire, e); if (dx * dx + dz * dz < 100) pres = Math.max(pres, e); som += e; nb++;
      }
      return { points: nb, moyenneCm: som / nb * 100, pireA10mCm: pres * 100, pireA24mCm: pire * 100 };
    },
  });
  const h = new THREE.Timer(); let i = 0;
  ctx.renderer.setAnimationLoop(() => {
    h.update(); const dt = Math.min(0.05, h.getDelta()); (sim as any).time += dt; if (vit) va({ x: v.x + Math.sin(v.yaw * Math.PI / 180) * vit * dt, z: v.z + Math.cos(v.yaw * Math.PI / 180) * vit * dt });
    (window as any).__image?.(dt); stage.update!(dt, sim, 1); terrain.update!(dt, sim, 1); eau.update!(dt, sim, 1); stage.render(dt); if (++i === 12) (window as any).__ready = true;
  });
}
