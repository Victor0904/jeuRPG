// Le sol du monde : des maillages instanciés (image, reflets, une ombre portée par cascade) alimentés par le quadtree, un appel de dessin chacun.
import * as THREE from 'three';
import type { Quality, ViewCtx, ViewSystem } from '../types';
import { MAX_PAVES, materiauOmbre, materiauSol, type SolUniforms } from './materiau';
import { Bornes, MAILLES, Selection } from './quadtree';
import { creerRelief, type Relief } from './relief';

/** Couches three (Object3D.layers). SANS_REFLET : visible à l'écran et dans les ombres, absent des reflets de l'eau (herbe, particules, petits objets). */
export const SANS_REFLET = 7, REFLET_SEUL = 6;

/** Un carreau de 16 × 16 mailles instancié. `aCarreau` = données de la Selection, envoyées seulement quand elles changent. */
export function geometrieCarreaux(sel: Selection): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), M = MAILLES + 1, p = new Float32Array(M * M * 3), id: number[] = [];
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k += 3) { p[k] = i; p[k + 2] = j; }
  for (let j = 0; j < MAILLES; j++) for (let i = 0; i < MAILLES; i++) { const a = j * M + i; id.push(a, a + M + 1, a + 1, a, a + M, a + M + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(id);
  const c = new THREE.InstancedBufferAttribute(sel.data, 3); c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCarreau', c); g.instanceCount = 0;
  return g;
}
export function envoyer(g: THREE.InstancedBufferGeometry, sel: Selection) {
  const a = g.getAttribute('aCarreau') as THREE.InstancedBufferAttribute;
  g.instanceCount = sel.n; a.clearUpdateRanges(); a.addUpdateRange(0, sel.n * 3); a.needsUpdate = true;
}

const fr = new THREE.Frustum(), m4 = new THREE.Matrix4(), plans = new Float32Array(24);
/** Les six plans du champ, à plat. */
export function champ(cam: THREE.Camera): Float32Array {
  fr.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, (cam as any).reversedDepth);
  for (let i = 0; i < 6; i++) { const p = fr.planes[i], o = i * 4; plans[o] = p.normal.x; plans[o + 1] = p.normal.y; plans[o + 2] = p.normal.z; plans[o + 3] = p.constant; }
  return plans;
}

/** Les six plans de la colonne éclairée par une cascade, tirés de sa matrice monde → case (0..1 sur les trois axes). */
function colonne(m: THREE.Matrix4): Float32Array {
  const e = m.elements;
  for (let i = 0; i < 6; i++) { const a = i >> 1, s = i & 1 ? -1 : 1, o = i * 4; for (let k = 0; k < 3; k++) plans[o + k] = s * e[a + 4 * k]; plans[o + 3] = s * e[a + 12] + (i & 1); }
  return plans;
}
/** Rang de la cascade dessinée par cette caméra d'ombre, reconnu à sa largeur ; −1 pour les autres cartes (abri de la pluie). */
function cascadeDe(cam: THREE.OrthographicCamera, u: Record<string, THREE.IUniform>) {
  const px = 0.5 / u.r_ombreAtlas.value.z;
  for (let i = 0; i < u.r_ombreNb.value; i++) if (Math.abs(2 * cam.right / px / u.r_ombreInfo.value[i].x - 1) < 1e-3) return i;
  return -1;
}

const PORTEE = { basse: 2.8, moyenne: 3.2, haute: 4, ultra: 4.8 } as const;
/** niveau le plus fin du maillage d'ombre par cascade : maille de 1,5 m près du héros, 3 m (le pas du relief) au-delà */
const FIN_OMBRE = [3, 3, 4, 4];

export interface Terrain extends ViewSystem {
  relief: Relief; sol: SolUniforms;
  /** hauteur de la caméra au-dessus du sol, mise à jour à chaque rendu */
  oeil: THREE.Vector4;
  /** la caméra de reflet appelle ceci avant son rendu ; plan = altitude de l'eau */
  pourReflet(cam: THREE.Camera, plan: number): void;
}

export function creerTerrain(): Terrain {
  let ctx: ViewCtx, bornes: Bornes, vue: Selection, reflet: Selection, geoms: THREE.InstancedBufferGeometry[], ombres: { sel: Selection; geo: THREE.InstancedBufferGeometry }[], cascades: Record<string, THREE.IUniform> | null = null, groupe: THREE.Group, sol: THREE.Mesh, matSol: THREE.MeshStandardMaterial;
  const oeil = new THREE.Vector4(0, 2, 0, 4), oeilOmbre = { value: new THREE.Vector4(0, 2, 0, 2.8) }, oeilReflet = { value: new THREE.Vector4(0, 2, 0, 2.8) };
  const uni: SolUniforms = { t_paves: { value: Array.from({ length: MAX_PAVES }, () => new THREE.Vector3()) }, t_nbPaves: { value: 0 }, t_pluie: { value: 0 }, t_plan: { value: -1e4 } };

  const choisir = (cam: THREE.Camera) => {
    const w = ctx.world, e = cam.matrixWorld.elements, x = e[12], z = e[14], h = Math.max(0, e[13] - (w.terrainAt ?? w.heightAt)(x, z));
    oeil.set(x, h, z, PORTEE[ctx.quality.level]); oeilOmbre.value.set(x, h, z, 2.8); oeilReflet.value.set(x, h, z, 2.8);
    vue.choisir(x, z, h, oeil.w, champ(cam)); envoyer(geoms[0], vue);
    if (cascades) for (let i = 0; i < cascades.r_ombreNb.value; i++) { const { sel, geo } = ombres[i]; sel.choisir(x, z, h, 2.8, colonne(cascades.r_ombreMat.value[i]), FIN_OMBRE[i]); envoyer(geo, sel); }
  };

  const t: Terrain = {
    name: 'terrain', relief: null as any, sol: uni, oeil,
    async init(c) {
      ctx = c; const w = c.world;
      t.relief = await creerRelief(c.renderer, w); t.relief.uniforms.t_oeil.value = oeil;
      bornes = new Bornes(w.heights, w.n, [-60, 900]); vue = new Selection(bornes, 4096, 1); reflet = new Selection(bornes, 2048, 1);
      geoms = [vue, reflet].map(geometrieCarreaux);
      // les routes sont pavées dans la capitale et les villages, en terre ailleurs
      let n = 0; for (const p of w.pois) if ((p.kind === 'capitale' || p.kind === 'village') && n < MAX_PAVES) uni.t_paves.value[n++].set(p.x, p.z, p.r * (p.kind === 'capitale' ? 1.1 : 0.8)); uni.t_nbPaves.value = n;

      matSol = c.prepare(materiauSol(t.relief, c.shared, uni)); appliquer(c.quality);
      const compiler = matSol.onBeforeCompile; matSol.onBeforeCompile = function (sh, r) { compiler.call(this, sh, r); cascades = sh.uniforms; };       // les matrices des ombres, ajoutées par prepare()
      sol = new THREE.Mesh(geoms[0], matSol); sol.name = 'sol'; sol.receiveShadow = true; sol.renderOrder = 800;         // après les objets, avant le ciel : rien n'est peint deux fois
      sol.layers.set(SANS_REFLET);
      // un maillage par cascade, dessiné dans sa cascade seulement : trois lit instanceCount après ces deux appels
      const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.BackSide }), profondeur = materiauOmbre(t.relief, oeilOmbre);
      ombres = FIN_OMBRE.map(() => { const sel = new Selection(bornes, 512, 1); return { sel, geo: geometrieCarreaux(sel) }; });
      const mo = ombres.map(({ sel, geo }, i) => {
        const m = new THREE.Mesh(geo, invisible); m.name = 'sol.ombre'; m.castShadow = true; m.layers.set(SANS_REFLET); m.customDepthMaterial = profondeur;
        m.onBeforeShadow = (_r, _o, _c, cam) => { geo.instanceCount = cascades && cascadeDe(cam as THREE.OrthographicCamera, cascades) === i ? sel.n : 0; }; m.onBeforeRender = () => { geo.instanceCount = 0; }; return m;
      });
      const mr = new THREE.Mesh(geoms[1], c.prepare(materiauSol({ ...t.relief, uniforms: { ...t.relief.uniforms, t_oeil: oeilReflet } }, c.shared, uni, true))); mr.name = 'sol.reflet'; mr.layers.set(REFLET_SEUL);
      groupe = new THREE.Group(); groupe.name = 'terrain'; groupe.add(sol, ...mo, mr); for (const m of [sol, ...mo, mr]) { m.frustumCulled = false; m.matrixAutoUpdate = false; }
      c.scene.add(groupe); c.camera.layers.enable(SANS_REFLET);

      // le choix des carreaux se fait au début du rendu, avec la position finale de la caméra : jamais un carreau manquant au bord de l'image
      const avant = c.scene.onBeforeRender;
      c.scene.onBeforeRender = function (r, s, cam, ...reste) { (avant as any).call(this, r, s, cam, ...reste); if (cam === (c.camera as THREE.Camera) && groupe.visible) choisir(cam); };
    },
    pourReflet(cam, plan) { uni.t_plan.value = plan; reflet.choisir(oeil.x, oeil.z, oeil.y, 2.8, champ(cam)); envoyer(geoms[1], reflet); },
    update(_dt, sim) { const k = sim.weather.kind; uni.t_pluie.value += ((k === 'orage' ? sim.weather.k : k === 'pluie' ? sim.weather.k * 0.65 : 0) - uni.t_pluie.value) * 0.03; },
    enter(lieu) { groupe.visible = lieu === 'monde'; },
    setQuality(q) { appliquer(q); },
  };
  const appliquer = (q: Quality) => {
    const basse = q.level === 'basse'; if (!!matSol.defines!.T_BASSE === basse) return;
    if (basse) matSol.defines!.T_BASSE = 1; else delete matSol.defines!.T_BASSE;
    matSol.needsUpdate = true;
  };
  return t;
}
