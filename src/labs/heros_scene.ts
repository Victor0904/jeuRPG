// Studio des ateliers HÉROS : sol, ciel, soleil avec ombre, et un ViewCtx local.
import * as THREE from 'three';
import { creerAssets } from '../view/assets';
import type { ViewCtx } from '../view/types';
import { createStage, type Stage } from '../view/stage';
import { mondePlat } from './ia-monde';
import { chargeFonds, biblisHeros } from '../view/actors/bibliotheques';
import { GardeRobe } from '../view/actors/garderobe';
import { HeroBody } from '../view/actors/hero';

/** cadre : centre et hauteur visible (m), azimut et élévation en degrés */
const viseur = (cam: THREE.PerspectiveCamera) => (x: number, y: number, z: number, h: number, az = 0, el = 6) => { const d = h / 2 / Math.tan((cam.fov * Math.PI) / 360), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; cam.position.set(x + Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(x, y, z); };
/** ?scene=1 : le vrai rendu du jeu (ciel, cascades d'ombre, étalonnage) à la place du studio */
export async function atelier(root: HTMLElement, p: URLSearchParams) {
  if (p.has('scene')) {
    root.style.cssText = 'position:fixed;inset:0'; const stage: Stage = await createStage({ root, world: mondePlat({ zone: (p.get('zone') ?? 'valdore') as any }), niveau: 'ultra' }), { ctx } = stage, cam = ctx.camera; stage.resolution.fixe = 1; stage.setLevel('ultra'); cam.fov = 24; cam.updateProjectionMatrix();
    const m = new THREE.MeshStandardMaterial({ color: p.get('terre') ?? '#6a7a40', roughness: 0.95 }), terre = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), m); ctx.prepare(m, { wet: true, snow: true }); terre.receiveShadow = true; ctx.scene.add(terre); let f: ((dt: number, t: number) => void) | null = null, avant = performance.now();
    const tour = (n: number) => { requestAnimationFrame(tour); const dt = Math.min(0.05, (n - avant) / 1000); avant = n; f?.(dt, n / 1000); stage.render(dt); }; requestAnimationFrame(tour);
    return { r: { render: () => stage.render(1 / 60) }, s: ctx.scene, cam, ctx, terre, stage, heros: null as never, cadre: viseur(cam), sol: new THREE.DirectionalLight(), boucle: (g: (dt: number, t: number) => void) => { f = g; } };
  }
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = +(p.get('expo') ?? 1.25); root.append(r.domElement);
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+(p.get('fov') ?? 24), innerWidth / innerHeight, 0.1, 400); s.background = new THREE.Color(p.get('fond') ?? '#5b6468');
  const ciel = new THREE.Scene(); ciel.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(vec3(.80,.80,.78),vec3(.30,.44,.66),smoothstep(0.,.7,h));c=mix(c,vec3(.20,.16,.12),smoothstep(.02,-.12,h));c+=vec3(9.,7.2,5.)*pow(max(dot(n,normalize(vec3(.5,.65,.6))),0.),40.);gl_FragColor=vec4(c,1.);}' })));
  s.environment = new THREE.PMREMGenerator(r).fromScene(ciel).texture; s.environmentIntensity = +(p.get('env') ?? 0.75);
  const sol = new THREE.DirectionalLight(0xffe6c4, 3.4), rim = new THREE.DirectionalLight(0xa9c6ee, 1.5); sol.position.set(4, 6, 6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.015; sol.shadow.radius = 2.5; Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 6, bottom: -4, near: 0.5, far: 30 }); rim.position.set(-4, 4, -6); s.add(sol, sol.target, rim);
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x6d6a60, roughness: 0.95 })); terre.rotation.x = -Math.PI / 2; terre.receiveShadow = true; s.add(terre);
  const t = { value: 0 }, c3 = () => ({ value: new THREE.Color(1, 1, 1) });
  const ctx: ViewCtx = { renderer: r, scene: s, camera: cam, assets: creerAssets(r), quality: { level: 'haute' } as any, world: null as any, prepare: (m) => m, light: () => ({ pos: { x: 0, y: 0, z: 0 }, intensity: 0, remove() {} }), shake() {},
    shared: { uTime: t, uWind: { value: new THREE.Vector3(0.7, 0.7, +(p.get('vent') ?? 0.25)) }, uWet: { value: 0 }, uSnow: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uSunColor: c3(), uAmbient: c3(), uFogColor: c3(), uFogDensity: { value: 0 }, uNight: { value: 0 }, uPlayer: { value: new THREE.Vector3() } } };
  const penderie = async () => { const fonds = await chargeFonds(ctx.assets), garde = new GardeRobe(ctx); await garde.init(fonds.source); return { garde, bibs: biblisHeros(fonds, garde) }; };
  let pret: ReturnType<typeof penderie> | null = null;
  const heros = async (l: Parameters<typeof HeroBody.create>[3]) => { const { garde, bibs } = await (pret ??= penderie()), b = await HeroBody.create(ctx, garde, bibs, l); s.add(b.root); return b; };
  const cadre = viseur(cam);
  let boucle: ((dt: number, t: number) => void) | null = null, avant = performance.now(); (window as any).__renderInfo = () => ({ appels: r.info.render.calls, triangles: r.info.render.triangles });
  r.setAnimationLoop((n) => { const dt = Math.min(0.05, (n - avant) / 1000); avant = n; t.value += dt; boucle?.(dt, n / 1000); r.render(s, cam); });
  return { r: { render: () => r.render(s, cam) }, s, cam, ctx, terre, stage: null as Stage | null, heros, cadre, sol, boucle: (f: (dt: number, t: number) => void) => { boucle = f; } };
}
export type Atelier = Awaited<ReturnType<typeof atelier>>;
