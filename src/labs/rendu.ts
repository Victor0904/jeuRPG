// Atelier du rendu : /lab.html?m=rendu&h=18.6&meteo=pluie&zone=ambrelune&cam=heros&q=ultra
//   h heure · meteo · k intensité · zone ou d=thème de donjon · cam heros|ciel|large|metal|sol|contre · q niveau · ech échelle fixe · fixe=1 temps arrêté
//   mesure=1 détail GPU · __regle({h, meteo, zone, d, cam}) dans la console
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Sim } from '../sim/sim';
import type { ZoneId } from '../sim/types';
import type { WorldData, DungeonData, DungeonTheme } from '../world/types';
import type { QualityLevel } from '../view/types';
import { createStage } from '../view/stage';
import { FEU, METEO, ZONES } from '../view/palette';

const NAT = '/assets-src/nature/glTF/', VIL = '/assets-src/village/glTF/';
type Decor = { sol: string; sol2: string; arbre: string; teinte?: string; herbe: string; nbHerbe: number; buisson: string };
const DECORS: Record<ZoneId, Decor> = {
  valdore: { sol: '#5d7a35', sol2: '#7d7a42', arbre: 'CommonTree', herbe: '#8fb04a', nbHerbe: 1, buisson: 'Bush_Common_Flowers' }, hautebrise: { sol: '#637c3c', sol2: '#8a8464', arbre: 'CommonTree', herbe: '#8cab50', nbHerbe: 0.7, buisson: 'Bush_Common' },
  ambrelune: { sol: '#7a5a2a', sol2: '#8f6a2c', arbre: 'TwistedTree', teinte: '#ffb05c', herbe: '#c89a48', nbHerbe: 0.8, buisson: 'Bush_Common' }, fangebrume: { sol: '#3e4626', sol2: '#4a4a30', arbre: 'DeadTree', herbe: '#6f7a40', nbHerbe: 0.7, buisson: 'Fern_1' },
  cendrecarlate: { sol: '#c08a50', sol2: '#d3a468', arbre: 'DeadTree', herbe: '#b09858', nbHerbe: 0.08, buisson: 'Rock_Medium_1' }, givrefer: { sol: '#c9d6e2', sol2: '#aebfd0', arbre: 'Pine', teinte: '#cfe0ea', herbe: '#9fb2a0', nbHerbe: 0.15, buisson: 'Rock_Medium_2' },
  obsidienne: { sol: '#2c2826', sol2: '#3d322c', arbre: 'DeadTree', teinte: '#5a4a44', herbe: '#4a4038', nbHerbe: 0.05, buisson: 'Rock_Medium_3' },
};
let graine = 7; const al = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const hauteur = (x: number, z: number) => { const d = Math.hypot(x, z), l = THREE.MathUtils.smoothstep(d, 26, 420); return (Math.sin(x * 0.011 + 1) * Math.cos(z * 0.013) * 26 + Math.sin(x * 0.031 + z * 0.023) * 7 + 20) * l + 90 * THREE.MathUtils.smoothstep(d, 380, 900) * (0.6 + 0.4 * Math.sin(Math.atan2(z, x) * 7)) + Math.sin(x * 0.2) * Math.cos(z * 0.17) * 0.12; };

export default async function (root: HTMLElement, params: URLSearchParams) {
  root.style.cssText = 'position:fixed;inset:0';
  const etat = { h: +(params.get('h') ?? 10), meteo: (params.get('meteo') ?? 'clair') as keyof typeof METEO, k: +(params.get('k') ?? 1), zone: (params.get('zone') ?? 'valdore') as ZoneId, d: params.get('d') as DungeonTheme | null, cam: params.get('cam') ?? 'heros' };
  const world = { id: 'monde', size: 6144, heightAt: hauteur, waterAt: () => -Infinity, zoneAt: () => etat.zone, normalAt: () => ({ x: 0, y: 1, z: 0 }) } as unknown as WorldData;
  const joueur = { id: 1, pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, dead: false };
  const sim = { hour: etat.h, weather: { kind: etat.meteo, k: etat.k }, player: joueur, time: 0 } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: (params.get('q') ?? 'ultra') as QualityLevel | 'auto' }), { ctx } = stage, { scene, camera, assets } = ctx;
  if (params.has('ech')) { stage.resolution.fixe = +params.get('ech')!; stage.setLevel(ctx.quality.level); }
  stage.chrono.detail = params.has('mesure');

  // ── matériaux des packs : préparés une fois chacun
  const VEGETAL = /Leaves|Grass|Flower/, preparer = (o: THREE.Object3D, teinte?: string) => {
    o.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.userData.pret) { mat.userData.pret = true; const v = VEGETAL.test(mat.name), arbre = /Bark/.test(mat.name); if (v) { mat.alphaTest = mat.alphaTest || 0.4; mat.transparent = false; mat.roughness = 0.9; } if (arbre) { mat.alphaTest = 0; mat.side = THREE.FrontSide; }
        ctx.prepare(mat, { wet: true, snow: !/Ranger|Peasant/.test(mat.name), wind: v ? (/Grass|Flower/.test(mat.name) ? 'herbe' : 'feuilles') : arbre ? 'feuilles' : undefined }); }
      if (teinte && VEGETAL.test(mat.name)) mat.color.set(teinte); });
    return o;
  };
  const glb = async (p: string) => (await assets.glb(p)).scene;
  /** un modèle → instances (une InstancedMesh par maillage) */
  const semer = async (chemin: string, n: number, place: (i: number, m: THREE.Matrix4) => boolean, parent: THREE.Object3D, o: { teinte?: string; ombre?: boolean } = {}) => {
    const src = preparer(await glb(chemin), o.teinte), ms: THREE.Matrix4[] = []; for (let i = 0; i < n; i++) { const m = new THREE.Matrix4(); if (place(i, m)) ms.push(m); }
    src.updateMatrixWorld(true);
    src.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh || !ms.length) return; const im = new THREE.InstancedMesh(m.geometry, m.material, ms.length); ms.forEach((k, i) => im.setMatrixAt(i, k.clone().multiply(m.matrixWorld))); im.castShadow = o.ombre ?? true; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im); });
  };
  const T = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), poser = (m: THREE.Matrix4, x: number, z: number, s: number, r = al() * 6.28) => { m.compose(T.set(x, hauteur(x, z) - 0.04, z), Q.setFromAxisAngle(Y, r), S.setScalar(s)); return true; };

  // ── terrain
  const geo = new THREE.PlaneGeometry(2400, 2400, 300, 300).rotateX(-Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hauteur(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const solMat = new THREE.MeshStandardMaterial({ roughness: 0.95 }), solU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } };
  solMat.onBeforeCompile = (s) => { s.uniforms.uA = solU.a; s.uniforms.uB = solU.b; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uA, uB;').replace('#include <map_fragment>', `vec3 w_ = (r_vue * mat3(viewMatrix)) + cameraPosition; float n_ = texture2D(r_bruit, w_.xz * .021).r * .6 + texture2D(r_bruit, w_.xz * .13).b * .4; float g_ = texture2D(r_bruit, w_.xz * .7).b; diffuseColor.rgb = mix(uA, uB, smoothstep(.35, .65, n_)) * (.72 + .5 * g_);`); };
  ctx.prepare(solMat, { wet: true, snow: true }); const sol = new THREE.Mesh(geo, solMat); sol.receiveShadow = sol.castShadow = true; scene.add(sol);

  // ── maison de colombages 4 × 6, assemblée avec les modules du pack village
  const maison = new THREE.Group(), mod = async (n: string, x: number, y: number, z: number, r = 0) => { const o = preparer(clone(await glb(VIL + n + '.gltf'))); o.position.set(x, y, z); o.rotation.y = r; maison.add(o); };
  const mur = ['Wall_Plaster_Straight', 'Wall_Plaster_Window_Wide_Round', 'Wall_Plaster_Door_Round', 'Wall_Plaster_Window_Wide_Flat'];
  await Promise.all([mod(mur[2], -1, 0, 3), mod(mur[1], 1, 0, 3), mod(mur[0], -1, 0, -3, Math.PI), mod(mur[1], 1, 0, -3, Math.PI), ...[-2, 0, 2].flatMap((z, i) => [mod(mur[i === 1 ? 3 : 0], 2, 0, z, Math.PI / 2), mod(mur[i === 1 ? 1 : 0], -2, 0, z, -Math.PI / 2)]),
    ...[[2, 3], [-2, 3], [2, -3], [-2, -3]].map(([x, z]) => mod('Corner_Exterior_Wood', x, 0, z)), mod('Roof_RoundTiles_4x6', 0, 3, 0), mod('Roof_Front_Brick4', 0, 3, 3), mod('Roof_Front_Brick4', 0, 3, -3, Math.PI), mod('Prop_Chimney', 1.2, 4.2, -1.4), mod('Prop_Crate', 3.1, 0, 2.2, 0.4), mod('Prop_Wagon', -4.4, 0, 1.5, 0.5), mod('Prop_Vine1', -2.1, 0.6, 1.9, -Math.PI / 2)]);
  maison.position.set(5.5, 0, -7.5); maison.rotation.y = -0.5; scene.add(maison);
  const feuMat = ctx.prepare(new THREE.MeshBasicMaterial({ color: new THREE.Color(FEU.torche).multiplyScalar(5) })), feuGeo = new THREE.SphereGeometry(0.09, 12, 8);
  for (const [x, y, z] of [[3.1, 2.3, -3.6], [-3.4, 1.5, -2.2], [-7, 1.6, -9]]) { const f = new THREE.Mesh(feuGeo, feuMat); f.position.set(x, y, z); scene.add(f); ctx.light({ pos: { x, y, z }, color: FEU.torche, intensity: 9, r: 11, flicker: true }); const po = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, y - 0.1, 8), ctx.prepare(new THREE.MeshStandardMaterial({ color: '#3a2e22', roughness: 0.8 }), { wet: true, snow: true })); po.position.set(x, (y - 0.1) / 2, z); po.castShadow = true; scene.add(po); }

  // ── sphères de matière : laiton, acier, or, pierre
  [['#c9963f', 1, 0.28], ['#b8bec4', 1, 0.12], ['#ffd27a', 1, 0.05], ['#7d7466', 0, 0.75]].forEach(([c, m, r], i) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.45, 48, 32), ctx.prepare(new THREE.MeshStandardMaterial({ color: c as string, metalness: m as number, roughness: r as number }), { wet: true, snow: true })); s.position.set(-3.2 + i * 1.02, 0.45, 2.2 - i * 0.25); s.castShadow = s.receiveShadow = true; scene.add(s); });

  // ── personnages animés
  const ual = await assets.glb('/assets-src/anims1/Unreal-Godot/UAL1_Standard.glb'), mixeurs: THREE.AnimationMixer[] = [], tenue = '/assets-src/tenues/Exports/glTF (Godot-Unreal)/Outfits/';
  let heros!: THREE.Object3D;
  for (const [f, clip, x, z, r] of [['Male_Ranger', 'Idle_Loop', 0, 0, Math.PI], ['Female_Peasant', 'Idle_Talking_Loop', 2.6, -2.4, -2.2], ['Male_Peasant', 'Walk_Loop', -5, -5.5, 1.2]] as const) {
    const o = preparer(clone(await glb(tenue + f + '.gltf'))); o.position.set(x, hauteur(x, z), z); o.rotation.y = r; scene.add(o); if (f === 'Male_Ranger') heros = o;
    const mx = new THREE.AnimationMixer(o); mx.clipAction(ual.animations.find((a) => a.name === clip)!).play(); mixeurs.push(mx);
  }
  // cape d'essai, pour le vent sur le tissu
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.1, 12, 20).translate(0, 0.9, 0), ctx.prepare(new THREE.MeshStandardMaterial({ color: '#a5281f', roughness: 0.85, side: THREE.DoubleSide }), { wet: true, snow: true, wind: 'tissu', haut: 1.45 })); cape.position.set(0, 0, 0.2); cape.castShadow = cape.receiveShadow = true; heros.parent!.add(cape);

  // ── végétation par zone
  let vege = new THREE.Group(), zoneFaite = '';
  const planter = async () => {
    if (zoneFaite === etat.zone) return; zoneFaite = etat.zone; const D = DECORS[etat.zone], g = new THREE.Group(); graine = 7; solU.a.value.set(D.sol); solU.b.value.set(D.sol2);
    const libre = (x: number, z: number) => Math.hypot(x, z) > 7 && Math.hypot(x - 5.5, z + 7.5) > 8 && !(z > 0 && Math.abs(x) < 5), gros = D.arbre === 'TwistedTree' ? 0.62 : 1;
    for (let v = 1; v <= 4; v++) await semer(`${NAT}${D.arbre}_${v}.gltf`, 45, (_i, m) => { const a = al() * 6.28, d = 12 + 260 * al() ** 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d; return libre(x, z) && poser(m, x, z, (0.9 + al() * 0.7) * gros); }, g, { teinte: D.teinte });
    await semer(NAT + D.buisson + '.gltf', 60, (_i, m) => { const a = al() * 6.28, d = 5 + 50 * al(), x = Math.cos(a) * d, z = Math.sin(a) * d; return libre(x, z) && poser(m, x, z, (D.buisson === 'Fern_1' ? 0.22 : 0.8) * (0.7 + al() * 0.6)); }, g);
    for (const [f, n, s] of [['Grass_Common_Short', 9000, 0.42], ['Grass_Wispy_Short', 4500, 0.42], ['Flower_3_Group', etat.zone === 'valdore' ? 160 : 0, 0.42]] as const) await semer(NAT + f + '.gltf', Math.round(n * (n < 200 ? 1 : D.nbHerbe)), (_i, m) => { const a = al() * 6.28, d = 60 * Math.sqrt(al()), x = Math.cos(a) * d, z = Math.sin(a) * d; return Math.hypot(x - 5.5, z + 7.5) > 5 && poser(m, x, z, s * (0.6 + al() * 0.6)); }, g, { teinte: f.startsWith('Grass') ? D.herbe : undefined, ombre: false });
    scene.remove(vege); vege = g; scene.add(g);
  };
  await planter();

  // ── salle de donjon sommaire
  const salle = new THREE.Group(), pierre = ctx.prepare(new THREE.MeshStandardMaterial({ color: '#6d675e', roughness: 0.85 })), bloc = (x: number, y: number, z: number, a: number, b: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), pierre); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; salle.add(m); };
  bloc(0, -0.25, 0, 40, 0.5, 40); bloc(0, 3, -14, 40, 7, 1); bloc(-13, 3, 0, 1, 7, 40); bloc(13, 3, 0, 1, 7, 40); for (const x of [-7, 7]) for (const z of [-10, -4, 2, 8]) { bloc(x, 2.6, z, 1.2, 5.6, 1.2); bloc(x, 0.3, z, 1.7, 0.6, 1.7); }
  salle.visible = false; scene.add(salle);
  const torches: { remove(): void }[] = [], dehors = [sol, maison] as THREE.Object3D[];

  const CAMS: Record<string, [number, number, number, number, number, number, number]> = { heros: [-1.6, 2.5, 6.6, 1.2, 1.6, -4, 58], ciel: [-1.6, 1.8, 6.6, -6, 6.6, -4, 62], large: [-26, 13, 30, 8, 3, -10, 55], metal: [-2.2, 1.15, 5.2, -1.6, 0.5, 1.4, 42], sol: [-3.4, 1.5, 7.4, -1.4, 0, 1.2, 50], contre: [1.6, 1.7, -5.5, -0.5, 3.2, 8, 60], soleil: [7, 1.7, 3.4, -10, 4.4, 5, 60] };
  const regle = async (o: Partial<typeof etat> = {}) => {
    Object.assign(etat, o); (sim as any).hour = etat.h; sim.weather.kind = etat.meteo; sim.weather.k = etat.k; await planter();
    const c = CAMS[etat.cam]; camera.position.set(c[0], c[1], c[2]); camera.fov = c[6]; camera.updateProjectionMatrix(); camera.lookAt(c[3], c[4], c[5]);
    const dj = !!etat.d; for (const x of dehors) x.visible = !dj; vege.visible = !dj; salle.visible = dj; torches.splice(0).forEach((t) => t.remove());
    if (dj) for (const x of [-6.2, 6.2]) for (const z of [-10, -4, 2, 8]) torches.push(ctx.light({ pos: { x, y: 2.7, z }, color: FEU.torche, intensity: 14, r: 13, flicker: true }));
    stage.enter!(dj ? 'crypte' : 'monde', (dj ? { theme: etat.d, heightAt: () => 0 } : world) as unknown as DungeonData, sim);
  };
  (window as any).__regle = regle; (window as any).__stage = stage; (window as any).__sim = sim; (window as any).__renderInfo = () => stage.stats(); (window as any).THREE = THREE;
  await regle(); await stage.precompile();

  const horloge = new THREE.Timer(), fige = params.has('fixe'); let n = 0; const vitesse = +(params.get('vitesse') ?? 0);
  ctx.renderer.setAnimationLoop(() => {
    horloge.update(); const dt = Math.min(0.05, horloge.getDelta()), v = fige ? 0 : dt; (sim as any).hour = ((sim as any).hour + dt * vitesse) % 24;
    for (const m of mixeurs) m.update(v); (window as any).__image?.(dt);
    stage.update!(v, sim, 1); stage.render(dt); if (++n === 20) (window as any).__ready = true;
  });
  for (const z of Object.keys(ZONES)) if (z === etat.zone) document.title = 'Rendu ' + z;
}
