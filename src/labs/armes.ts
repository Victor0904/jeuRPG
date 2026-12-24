// Atelier ARMES. /lab.html?m=armes&v=<vue>
//   v=planche&type=epee,masse&palier=1,2,3,4,5    armes debout, plat face caméra (tourne=1 : elles pivotent ; ligne=1 : une seule rangée)
//   v=parade&palier=5&type=epee,arc&tag=attaque1&t=.3&gauche=bouclier_4   personnages en garde (ou figés dans un geste)
//   rangees=1 : armes au repos (dos, ceinture)
//   v=tir&arme=arc_4                              corde au repos, à mi-course, à fond
//   jeu=1 : rendu complet du jeu (ciel, halo, étalonnage) ; h=11 heure, d=crypte ambiance de donjon
//   lueur=4 : force d'émission d'essai (à reporter dans tools/blender/armes/modeles_*.py)
//   points=1 marque « base » (vert) et « bout » (rouge), les extrémités de la traînée
import * as THREE from 'three';
import { atelier } from './heros_scene';
import { look } from './heros_vues';
import type { AnimTag, RaceId, Sex } from '../sim/types';
import type { Sim } from '../sim/sim';
import type { DungeonData, WorldData } from '../world/types';
import type { HeroLook } from '../view/actors/garderobe';
import type { HeroBody } from '../view/actors/hero';

interface Fiche { weapon?: string; offhand?: string; file: string; tier: number; label: string; bout: [number, number, number]; base: [number, number, number]; size: [number, number, number]; tris: number }
const boule = (c: number, p: number[], r = 0.018) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: c, depthTest: false })); m.renderOrder = 9; m.position.fromArray(p); return m; };

/** même studio que l'atelier des héros, mais rendu par la vraie chaîne d'images du jeu */
async function studioJeu(root: HTMLElement, p: URLSearchParams) {
  const [{ createStage }, { chargeFonds, biblisHeros }, { GardeRobe }, { HeroBody }] = await Promise.all([import('../view/stage'), import('../view/actors/bibliotheques'), import('../view/actors/garderobe'), import('../view/actors/hero')]);
  root.style.cssText = 'position:fixed;inset:0;margin:0'; const world = { id: 'monde', size: 6144, heightAt: () => 0, waterAt: () => -Infinity, zoneAt: () => 'valdore', normalAt: () => ({ x: 0, y: 1, z: 0 }) } as unknown as WorldData;
  const joueur = { id: 1, pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, dead: false }, sim = { hour: +(p.get('h') ?? 10.5), weather: { kind: 'clair', k: 1 }, player: joueur, time: 0 } as unknown as Sim;
  const stage = await createStage({ root, world, niveau: 'ultra' }), { ctx } = stage, { scene: s, camera: cam } = ctx, d = p.get('d'); stage.resolution.fixe = 1; stage.setLevel('ultra');
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), ctx.prepare(new THREE.MeshStandardMaterial({ color: d ? 0x4d4840 : 0x6d7048, roughness: 0.95 }))); terre.receiveShadow = true; s.add(terre);
  if (d) for (const x of [-3.5, 3.5]) ctx.light({ pos: { x, y: 2.6, z: 2.5 }, color: '#ff9c4a', intensity: 14, r: 13 });
  const fonds = await chargeFonds(ctx.assets), garde = new GardeRobe(ctx); await garde.init(fonds.source); const bibs = biblisHeros(fonds, garde); let boucle: ((dt: number) => void) | null = null; const horloge = new THREE.Timer();
  stage.enter!(d ? 'crypte' : 'monde', (d ? { theme: d, heightAt: () => 0 } : world) as unknown as DungeonData, sim); await stage.precompile();
  ctx.renderer.setAnimationLoop(() => { horloge.update(); const dt = Math.min(0.05, horloge.getDelta()); boucle?.(dt); stage.update!(dt, sim, 1); stage.render(dt); }); (window as any).__renderInfo = () => stage.stats();
  return { s, ctx, terre, boucle: (f: (dt: number) => void) => { boucle = f; }, heros: async (l: HeroLook) => { const b = await HeroBody.create(ctx, garde, bibs, l); s.add(b.root); return b; },
    cadre: (x: number, y: number, z: number, h: number, az = 0, el = 6) => { cam.fov = 24; cam.updateProjectionMatrix(); const q = h / 2 / Math.tan((cam.fov * Math.PI) / 360), a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; cam.position.set(x + Math.sin(a) * Math.cos(e) * q, y + Math.sin(e) * q, z + Math.cos(a) * Math.cos(e) * q); cam.lookAt(x, y, z); } };
}

export default async function (root: HTMLElement, p: URLSearchParams) {
  const A = await (p.has('jeu') ? studioJeu : atelier)(root, p), cat: Record<string, Fiche> = await A.ctx.assets.json('equipement/catalogue.armes.json'), v = p.get('v') ?? 'planche', az = +(p.get('az') ?? 0);
  const types = p.get('type')?.split(','), paliers = p.get('palier')?.split(',').map(Number), cles = Object.keys(cat).filter((k) => (!types || types.includes(cat[k].weapon ?? cat[k].offhand!)) && (!paliers || paliers.includes(cat[k].tier)));
  const charge = async (k: string) => { const o = (await A.ctx.assets.glb(cat[k].file)).scene.clone(true); o.traverse((x: THREE.Object3D) => { x.castShadow = true; }); if (p.has('points')) o.add(boule(0x30ff60, cat[k].base), boule(0xff3030, cat[k].bout)); return o; };

  if (v === 'parade') {
    const pas = +(p.get('pas') ?? 1.5), n = cles.length, corps: HeroBody[] = [];
    for (const [i, k] of cles.entries()) {
      const main = !!cat[k].weapon, b = await A.heros(look((p.get('race') ?? 'humain') as RaceId, (p.get('sexe') ?? (i % 2 ? 'f' : 'm')) as Sex, p.get('tenue') ?? 'cuir_a', main ? { arme: k, gauche: p.get('gauche') ?? undefined } : { arme: p.get('arme') ?? 'epee_2', gauche: k }));
      b.root.position.x = (i - (n - 1) / 2) * pas; b.root.rotation.y = (az * Math.PI) / 180; b.degaine = p.get('rangees') !== '1'; b.c.combat = b.degaine; for (let j = 0; j < 60; j++) b.anim(0.016, b.c);
      if (p.has('tag')) { const d = +(p.get('dur') ?? 0.6); b.anime.joue(p.get('tag') as AnimTag, d); for (let j = 0; j < 30 * +(p.get('t') ?? 0.4) * d * 4; j++) b.anim(1 / 120, b.c); }
      if (p.has('points')) { const q = new THREE.Vector3(); b.root.updateMatrixWorld(); A.s.add(boule(0xff3030, b.point('arme_bout', q).toArray(), 0.03), boule(0x30ff60, b.armeBase(q).toArray(), 0.03)); }
      corps.push(b);
    }
    A.cadre(0, +(p.get('y') ?? 1.05), 0, +(p.get('h') ?? Math.max(2.5, (n * pas * innerHeight) / innerWidth)), 0, 5); if (!p.has('tag')) A.boucle((dt) => corps.forEach((b) => b.anim(dt, b.c)));
  } else if (v === 'tir') {
    for (const i of [0, 1, 2]) { const o = await charge(p.get('arme') ?? 'arc_4'); o.position.set((i - 1) * 1.1, 1, 0); o.rotation.y = Math.PI / 2; o.traverse((x) => { const m = x as THREE.Mesh; if (m.morphTargetInfluences) m.morphTargetInfluences[0] = i / 2; }); A.s.add(o); }
    A.cadre(0, 1, 0, 2.1, az, 0);
  } else {
    const rangs = [...new Set(cles.map((k) => cat[k].weapon ?? cat[k].offhand!))], enLigne = p.has('ligne'), objets: THREE.Object3D[] = []; let y = 0, large = 0;
    for (const t of enLigne ? [''] : rangs) {
      const L = cles.filter((k) => !t || (cat[k].weapon ?? cat[k].offhand) === t), h = Math.max(...L.map((k) => cat[k].size[1])), pas = Math.max(...L.map((k) => Math.max(cat[k].size[2], cat[k].size[0]))) + 0.12;
      for (const [i, k] of L.entries()) { const o = await charge(k), b = new THREE.Box3().setFromObject(o), g = new THREE.Group(); o.position.set(0, -b.min.y, 0); g.add(o); g.position.set((i - (L.length - 1) / 2) * pas, y, 0); g.rotation.y = cat[k].offhand === 'bouclier' ? 0.35 : -Math.PI / 2 + 0.3; A.s.add(g); objets.push(g); }
      large = Math.max(large, L.length * pas); y += h + 0.15;
    }
    A.terre.visible = enLigne || rangs.length < 2; A.cadre(0, y / 2, 0, Math.max(y * 1.06, (large * innerHeight) / innerWidth), az, 2); if (p.has('tourne')) A.boucle((dt) => objets.forEach((o) => (o.rotation.y += dt)));
  }
  if (p.has('lueur')) A.s.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.emissiveMap) m.emissiveIntensity = +p.get('lueur')!; });
  (window as any).__ready = true;
}
