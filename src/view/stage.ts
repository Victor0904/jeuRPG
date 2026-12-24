// La scène : crée le ViewCtx, prépare les matériaux (ombres, brouillard, pluie, neige, vent), orchestre le rendu d'une image.
import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { DungeonId, SimEvent, ZoneId } from '../sim/types';
import type { DungeonData, WorldData } from '../world/types';
import type { Quality, QualityLevel, SharedUniforms, ViewCtx, ViewSystem } from './types';
import { creerAssets, Prechauffe, type AssetsPlus } from './assets';
import { Cascades, GLSL_LUMIERES, GLSL_LUMIERES_PARS, GLSL_OMBRES, Lumieres } from './lights';
import { Post } from './post';
import { ChronoGpu, detecter, PLANCHER, QUALITES, Resolution } from './quality';
import { Ciel, GLSL_BRUME, GLSL_LOINTAIN } from './sky';
import { Intemperies } from './weather';
import { METEO } from './palette';

// ───────────── Matériaux : morceaux ajoutés aux shaders de three. Tout est préfixé r_ pour ne heurter aucun shader maison.
const VENT = { herbe: 1, feuilles: 2, tissu: 3 } as const;
type Options = NonNullable<Parameters<ViewCtx['prepare']>[1]>;

/** Position monde animée par le vent. `transformed` = position locale. Le même code sert à la couleur et à l'ombre portée. */
const GLSL_VENT_PARS = /* glsl */`
uniform float r_temps; uniform vec3 r_vent, r_joueur; uniform sampler2D r_bruit;
vec3 r_souffle(vec3 m, vec3 loc, float ech) {
  vec2 dir = r_vent.xy; float f = r_vent.z;
  #if R_VENT == 1
    // vagues qui parcourent la prairie, puis l'herbe s'écarte du joueur
    float g = texture2D(r_bruit, m.xz * .011 - dir * r_temps * (.03 + .05 * f)).r, h = max(loc.y, 0.) * ech, h2 = min(h * h * 1.6, h * 1.1);
    float b = (g * g * 1.5 * (.25 + f) + .1 * f * sin(r_temps * (3. + 3. * f) + m.x * 1.7 + m.z * 1.3)) * h2;
    m.xz += dir * b; m.y -= b * b * .35 / max(h, .1);
    vec2 d = m.xz - r_joueur.xz; float l = length(d), p = (1. - smoothstep(.15, 1.05, l)) * step(abs(m.y - h - r_joueur.y), 1.4);
    m.xz += d / max(l, .05) * p * h * .55; m.y -= p * h * .5;
  #elif R_VENT == 2
    float h = max(loc.y, 0.) * ech, g = texture2D(r_bruit, m.xz * .006 - dir * r_temps * (.02 + .035 * f)).r, b = min(h * h * .0035, h * .06) * f * (.35 + 1.3 * g + .25 * sin(r_temps * 1.4 + m.x * .11));
    m.xz += dir * b;
    #ifdef R_FEUILLE
      vec3 q = m * vec3(1.9, 2.3, 2.1) + r_temps * (1.8 + 4. * f); m += vec3(sin(q.x + q.y), sin(q.y + q.z) * .7, sin(q.z + q.x)) * (.012 + .055 * f) * smoothstep(.1, 1.6, h);
    #endif
  #elif R_VENT == 3
    float w = clamp((R_HAUT - loc.y) / R_HAUT, 0., 1.); w *= w; vec2 o = vec2(sin(r_temps * (2.2 + 3. * f) + loc.y * 4.5 + loc.x * 2.), sin(r_temps * (1.7 + 2.4 * f) + loc.y * 3.6 + 1.3)); vec2 c = vec2(-dir.y, dir.x);
    m.xz += (dir * (f * .32 + o.x * (.03 + .09 * f)) + c * o.y * (.02 + .07 * f)) * w;
  #endif
  return m;
}`;
const GLSL_PROJETTE = /* glsl */`
mat4 r_place = modelMatrix;
#ifdef USE_BATCHING
  r_place = r_place * batchingMatrix;
#endif
#ifdef USE_INSTANCING
  r_place = r_place * instanceMatrix;
#endif
vec4 mvPosition = viewMatrix * vec4(r_souffle((r_place * vec4(transformed, 1.)).xyz, transformed, length(r_place[1].xyz)), 1.);
gl_Position = projectionMatrix * mvPosition;`;

const GLSL_FRAG_PARS = /* glsl */`
uniform float r_mouille, r_neige, r_pluie; uniform vec4 r_ombreNuage;
float r_nuage(vec3 m) { vec2 q = m.xz + r_soleilDir.xz * (900. / max(r_soleilDir.y, .2)) - r_ombreNuage.xy; float n = texture2D(r_bruit, q / 1700.).r * .7 + texture2D(r_bruit, q / 520.).r * .3; return 1. - r_ombreNuage.w * smoothstep(r_ombreNuage.z - .1, r_ombreNuage.z + .16, n); }
vec2 r_ronds(vec2 p, float t) { vec2 s = vec2(0.);
  for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 3.1 : 4.7) + float(k) * 7.7, i = floor(q), f = q - i; vec4 h = texture2D(r_bruit, (i + .5) / 256.); float a = fract(t * (1.1 + .5 * h.a) + h.a * 7.); vec2 c = vec2(.3) + .4 * vec2(h.a, fract(h.a * 91.7)), d = f - c; float l = length(d); s += d / max(l, .01) * sin((l - a * .42) * 46.) * smoothstep(.1, 0., abs(l - a * .42)) * (1. - a); }
  return s; }`;
/** Pluie : tout s'assombrit et brille, flaques sur le plat (un septième du sol détrempé), ronds de gouttes, coulures sur les parois. */
const GLSL_MOUILLE = /* glsl */`
float r_eau = 0.;
if (r_mouille > .004) {
  vec3 r_g = normalize(r_nMonde); float r_plat = smoothstep(.55, .95, r_g.y), r_b = texture2D(r_bruit, r_monde.xz * .037).r * .72 + texture2D(r_bruit, r_monde.xz * .19).r * .28;
  r_eau = smoothstep(.97, .992, r_g.y) * smoothstep(.9 - r_mouille * .16, .94 - r_mouille * .15, r_b); float r_h = r_mouille * mix(.65, 1., r_plat);
  diffuseColor.rgb *= mix(1., .62, r_h) * mix(1., .74, r_eau);
  #ifdef STANDARD
    roughnessFactor = mix(mix(roughnessFactor, roughnessFactor * .66 + .06, r_h), .035, r_eau); metalnessFactor *= 1. - r_eau;
    float r_pres = 1. - smoothstep(14., 26., length(r_rel)); vec3 r_o = vec3(0.);
    if (r_pluie * r_pres > .01) { vec2 r_r = r_ronds(r_monde.xz, r_temps); r_o.xz = r_r * r_pluie * r_pres * mix(.12, .3, r_eau) * r_plat;
      if (r_g.y < .5) { vec2 r_q = vec2(dot(r_monde.xz, normalize(vec2(-r_g.z, r_g.x) + 1e-4)) * 5.5, r_monde.y * .5); float r_c = texture2D(r_bruit, vec2(r_q.x * .11, r_q.y * .3 + r_temps * .22)).b; r_c = smoothstep(.56, .72, r_c) * r_pres * r_pluie; roughnessFactor = mix(roughnessFactor, .08, r_c); r_o.x += (r_c - .5) * .1 * r_c; } }
    normal = normalize(mix(normal, (viewMatrix * vec4(r_g, 0.)).xyz, r_eau) + (viewMatrix * vec4(r_o, 0.)).xyz);
  #endif
}`;
/** Feuilles et herbe : plus sombres et plus saturées, un peu luisantes ; ni flaque ni coulure. */
const GLSL_MOUILLE_VEGETAL = /* glsl */`
diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .74, .62), r_mouille);
#ifdef STANDARD
  roughnessFactor = mix(roughnessFactor, max(roughnessFactor * .72, .5), r_mouille);
#endif`;
/** Neige fraîche : se pose d'abord dans les creux du bruit, sur les faces hautes, avec un léger bourrelet de lumière au bord. */
const GLSL_NEIGE = /* glsl */`
if (r_neige > .004) {
  float r_b2 = texture2D(r_bruit, r_monde.xz * .09).r * .6 + texture2D(r_bruit, r_monde.xz * .43 + r_monde.y * .1).b * .4, r_ny = normalize(r_nMonde).y;
  float r_s = smoothstep(0., .22, r_ny + (r_b2 - .5) * .55 - mix(1.12, .28, r_neige));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.83, .88, .95) * (.9 + .12 * r_b2), r_s * .97);
  #ifdef STANDARD
    roughnessFactor = mix(roughnessFactor, .82, r_s); metalnessFactor *= 1. - r_s; normal = normalize(mix(normal, nonPerturbedNormal, r_s * .8));
  #endif
}`;

type Uni = Record<string, THREE.IUniform>;
function injecter(sh: { vertexShader: string; fragmentShader: string; uniforms: Uni }, m: THREE.Material, o: Options, u: Uni) {
  Object.assign(sh.uniforms, u);
  const vent = o.wind ? VENT[o.wind] : 0, vegetal = vent === 1 || vent === 2, ch = THREE.ShaderChunk;
  let v = sh.vertexShader, f = sh.fragmentShader;
  if (vent) v = v.replace('#include <common>', `#include <common>\n${definesVent(m, o)}${GLSL_VENT_PARS}`).replace('#include <project_vertex>', GLSL_PROJETTE);
  // l'herbe s'éclaire comme le sol qui la porte : pas de brins noirs à contre-jour
  if (vent === 1) v = v.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, vec3(0., 1., 0.), .82));');
  v = v.replace('#include <fog_pars_vertex>', 'varying vec3 r_vue;').replace('#include <fog_vertex>', 'r_vue = mvPosition.xyz;');
  const eclaire = f.includes('#include <lights_fragment_begin>');
  // position monde du fragment, tirée de la position vue : exacte aussi pour les caméras de reflet
  const debut = 'vec3 r_rel = r_vue * mat3(viewMatrix), r_monde = cameraPosition + r_rel;';
  f = f.replace('#include <fog_pars_fragment>', `varying vec3 r_vue;\n${GLSL_BRUME}${GLSL_LOINTAIN}${eclaire ? `uniform sampler2D r_bruit; uniform float r_temps;\n${GLSL_OMBRES}${GLSL_FRAG_PARS}${GLSL_LUMIERES_PARS}` : ''}`);
  if (eclaire) {
    let n = ch.normal_fragment_begin;
    if (vegetal) n = n.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');       // feuillage : les deux faces reçoivent la même lumière
    f = f.replace('#include <normal_fragment_begin>', `${n}\n${debut} vec3 r_nMonde = nonPerturbedNormal * mat3(viewMatrix);`);
    // la découpe s'épaissit avec la distance : le feuillage lointain ne se troue pas
    f = f.replace('#include <alphatest_fragment>', `#if defined( USE_ALPHATEST ) && defined( USE_MAP )\n{ vec2 r_t = vec2(textureSize(map, 0)), r_x = dFdx(vMapUv) * r_t, r_y = dFdy(vMapUv) * r_t; diffuseColor.a *= 1. + .28 * max(0., .5 * log2(max(dot(r_x, r_x), dot(r_y, r_y)))); }\n#endif\n#include <alphatest_fragment>`);
    const sol = (o.wet ? (vegetal ? GLSL_MOUILLE_VEGETAL : GLSL_MOUILLE) : '') + (o.snow ? GLSL_NEIGE : '');
    if (sol) f = f.replace(/#include <lights_(physical|lambert|phong|toon)_fragment>/, (t) => `${sol}\n${t}${o.wet && !vegetal && t.includes('physical') ? '\nmaterial.specularColor = mix(material.specularColor, vec3(.16), r_eau); material.specularColorBlended = mix(material.specularColorBlended, vec3(.16), r_eau);' : ''}`);
    const direct = `getDirectionalLightInfo( directionalLight, directLight );
      #if UNROLLED_LOOP_INDEX == 0
        float r_nl = dot(geometryNormal, directLight.direction), r_o = 1.;
        if (receiveShadow${vegetal ? '' : ' && r_nl > 0.'}) r_o = r_ombreSoleil(r_monde, r_nMonde, clamp(r_nl, 0., 1.));
        directLight.color *= r_o * r_nuage(r_monde);
        ${vegetal ? `{ float r_t = .26 * clamp(.6 - r_nl, 0., 1.) + .75 * pow(clamp(-dot(geometryViewDir, directLight.direction), 0., 1.), 5.); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * diffuseColor.rgb * vec3(1.15, 1.2, .55) * r_t * ${vent === 1 ? '.32' : '.42'}; }` : ''}
      #endif`;
    f = f.replace('#include <lights_fragment_begin>', ch.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', direct).replace('#if defined( RE_IndirectDiffuse )', `#ifdef RE_Direct\n${GLSL_LUMIERES}\n#endif\n#if defined( RE_IndirectDiffuse )`));
    // l'ambiance diffuse vient de la lumière d'hémisphère (exacte et immédiate) ; la carte du ciel ne sert qu'aux reflets
    f = f.replace('#include <lights_fragment_maps>', ch.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '')
      // surface mate non métallique : ses creux cachent la plus grande part du ciel, sinon le sol se voile de blanc au ras de l'horizon
      + '\n#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( RE_IndirectSpecular )\nradiance *= mix(1., .3, smoothstep(.22, .65, material.roughness) * (1. - metalnessFactor));\n#endif');
  }
  const add = m.blending === THREE.AdditiveBlending;
  f = f.replace('#include <fog_fragment>', `{ ${eclaire ? '' : debut} float r_f = r_brumeForce(r_rel, cameraPosition.y); gl_FragColor.rgb = ${add ? 'gl_FragColor.rgb * (1. - r_f)' : 'mix(gl_FragColor.rgb, r_airCouleur(normalize(r_rel), length(r_rel)), r_f)'}; }`);
  sh.vertexShader = v; sh.fragmentShader = f;
}
const definesVent = (m: THREE.Material, o: Options) => `#define R_VENT ${VENT[o.wind!]}\n#define R_HAUT ${(o.haut ?? 1.45).toFixed(3)}\n${m.alphaTest > 0 || m.side === THREE.DoubleSide ? '#define R_FEUILLE\n' : ''}`;

// Une ombre portée doit suivre le vent et les découpes. three lit `customDepthMaterial` sur l'objet ; on le fait suivre depuis le matériau, pour que chaque
// module n'ait rien à faire de plus que ctx.prepare(). Un matériau de profondeur par genre d'objet (et par face) : three n'en a qu'un pour tous, et recalculerait
// son programme à chaque passage d'un maillage simple à un maillage instancié ou animé, avec parfois une compilation en pleine partie.
const genre = (o: any) => (o.isBatchedMesh ? 3 : o.isSkinnedMesh ? (o.geometry.morphAttributes.position ? 4 : 2) : o.isInstancedMesh ? 1 : 0);
const PROFONDEURS = Array.from({ length: 15 }, () => Object.defineProperties(new THREE.MeshDepthMaterial(), { map: { get: () => null, set() {} }, alphaMap: { get: () => null, set() {} } }) as THREE.MeshDepthMaterial);
/** matériaux de profondeur propres à une matière (vent, découpe), par genre d'objet */
const PROPRES = new WeakMap<THREE.Material, { vent?: () => THREE.MeshDepthMaterial; l: THREE.MeshDepthMaterial[] }>();
const propres = (m: THREE.Material, vent?: () => THREE.MeshDepthMaterial) => { const p = { vent, l: [] as THREE.MeshDepthMaterial[] }; PROPRES.set(m, p); m.addEventListener('dispose', () => { p.l.forEach((x) => x.dispose()); p.l.length = 0; }); return p; };
Object.defineProperty(THREE.Mesh.prototype, 'customDepthMaterial', {
  configurable: true,
  get(this: any) {
    if (this._profondeur) return this._profondeur;
    const m = this.material; if (!m || Array.isArray(m)) return undefined;
    const g = genre(this); let p = PROPRES.get(m); if (!p && !(m.alphaTest > 0 || m.alphaMap)) return PROFONDEURS[g * 3 + (m.shadowSide ?? m.side)];
    p ??= propres(m); return (p.l[g] ??= p.vent?.() ?? new THREE.MeshDepthMaterial());
  },
  set(this: any, v) { this._profondeur = v; },
});

// ───────────── Scène
export interface Stage extends ViewSystem {
  ctx: ViewCtx & { assets: AssetsPlus };
  /** à appeler une fois par image, après la mise à jour de tous les systèmes */
  render(dt: number): void;
  setLevel(level: QualityLevel): Quality;
  /** compile tous les shaders de la scène et envoie textures et géométries au GPU. À attendre derrière l'écran de chargement. */
  precompile(): Promise<void>;
  /** à appeler si le joueur est déplacé d'un coup */
  teleported(): void;
  stats(): { niveau: QualityLevel; echelle: number; largeur: number; hauteur: number; gpu: number; gpuPire: number; tranches: Record<string, number>; appels: number; triangles: number; lumieres: number };
  /** accessibilité, « adoucir les éclairs » : foudre et éblouissements réduits à une lueur faible, sans clignotement. Les effets lisent ctx.eclairsDoux. */
  eclairsDoux: boolean;
  chrono: ChronoGpu; ciel: Ciel; post: Post; meteo: Intemperies; resolution: Resolution & { fixe?: number };
  dispose(): void;
}
export interface StageOptions { root: HTMLElement; world: WorldData; niveau?: QualityLevel | 'auto'; assetsBase?: string }

export async function createStage(o: StageOptions): Promise<Stage> {
  const canvas = document.createElement('canvas');
  // profondeur inversée : précision égale de 10 cm à 6 km, plus aucun scintillement entre surfaces lointaines
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
  renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.shadowMap.enabled = false; renderer.setClearColor(0, 1);
  renderer.debug.checkShaderErrors = import.meta.env.DEV;                  // lire le journal d'un programme fait attendre la carte : jamais dans le jeu publié
  canvas.style.cssText = 'display:block;width:100%;height:100%'; o.root.append(canvas);
  const ratio = () => Math.min(devicePixelRatio || 1, 2), W = () => Math.round(o.root.clientWidth * ratio()) || innerWidth, H = () => Math.round(o.root.clientHeight * ratio()) || innerHeight;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, W() / H(), 0.12, 9000); camera.position.set(0, 3, 8); scene.add(camera);
  const c3 = () => ({ value: new THREE.Color() });
  const shared: SharedUniforms = {
    uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.76, 0.64, 0.3) }, uWet: { value: 0 }, uSnow: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uSunColor: c3(), uAmbient: c3(),
    uFogColor: c3(), uFogDensity: { value: 0.001 }, uNight: { value: 0 }, uPlayer: { value: new THREE.Vector3(0, -1e4, 0) },
  };
  const niveau = !o.niveau || o.niveau === 'auto' ? (await detecter(renderer, W() * H())).niveau : o.niveau, quality: Quality = { ...QUALITES[niveau] };
  const chrono = new ChronoGpu(renderer), ciel = new Ciel(renderer, scene, shared), cascades = new Cascades(renderer), lumieres = new Lumieres(), post = new Post(renderer, scene, camera, ciel, chrono), resolution: Stage['resolution'] = new Resolution();
  let secForce = 0, secDuree = 0.3, secReste = 0;
  const shake = (a: number, d = 0.3) => { if (a >= secForce * (secReste / secDuree)) { secForce = Math.min(1.5, a); secDuree = secReste = d; } };
  const meteo = new Intemperies(renderer, scene, ciel, shared, shake);

  const uniformes: Uni = { ...ciel.uniforms, ...cascades.uniforms, ...lumieres.uniforms, r_temps: shared.uTime, r_vent: shared.uWind, r_joueur: shared.uPlayer, r_mouille: shared.uWet, r_neige: shared.uSnow, r_pluie: { value: 0 } };
  const prets = new WeakSet<THREE.Material>();
  const prepare: ViewCtx['prepare'] = (m, op = {}) => {
    if (prets.has(m)) return m;
    prets.add(m);
    const avant = m.onBeforeCompile, cleAvant = m.customProgramCacheKey(), cle = `${cleAvant}|r${op.wet ? 1 : 0}${op.snow ? 1 : 0}${op.wind ?? ''}${op.haut ?? ''}${m.blending === THREE.AdditiveBlending ? '+' : ''}`;
    m.onBeforeCompile = function (sh, r) { avant.call(this, sh, r); injecter(sh as any, m, op, uniformes); };
    m.customProgramCacheKey = () => cle;
    m.shadowSide ??= m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;
    if (op.wind) {
      propres(m, () => {
        const p = new THREE.MeshDepthMaterial(); p.customProgramCacheKey = () => 'ombre|' + cle;
        p.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniformes); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${definesVent(m, op)}${GLSL_VENT_PARS}`).replace('#include <project_vertex>', GLSL_PROJETTE); };
        return p;
      });
    }
    m.needsUpdate = true;
    return m;
  };
  // ── ombres : on se glisse dans la passe d'ombre de three, seul endroit où ses matériaux de profondeur sont utilisables
  const sm = renderer.shadowMap, dessinerOmbres = sm.render.bind(sm) as (l: any[], s: THREE.Scene, c: THREE.Camera) => void, lampes = [{ shadow: cascades, name: 'cascades' }], avecAbri = [...lampes, { shadow: meteo.abri, name: 'abri' }];
  let ombres = false, abri = false;
  (sm as any).render = (_l: any, s: THREE.Scene, c: THREE.Camera) => {
    if (c === chauffe.camera) { sm.enabled = true; chauffe.ombres(dessinerOmbres as never); sm.enabled = false; return; }
    if (!ombres || c !== camera) return;
    ombres = false; chrono.marque('ombres'); sm.enabled = true; dessinerOmbres(abri ? avecAbri : lampes, s, c); sm.enabled = false; chrono.marque('scène');
  };

  // ── travaux étalés et préchauffe. Pendant une partie, un objet qui paraît sans avoir été préparé reste caché quelques images, au lieu de figer le jeu.
  let enJeu = false; const neufs: THREE.Object3D[] = [];
  const assets = creerAssets(renderer, o.assetsBase, () => !enJeu), chauffe = new Prechauffe(renderer, scene, assets);
  const jamais = () => false, retenir = (x: THREE.Object3D) => {
    if (!x.parent || !chauffe.froid(x)) return;
    // caché par le tri du champ de vision : `visible` et `layers` appartiennent aux modules, qui les changent à chaque image
    const l: [THREE.Object3D, boolean][] = []; x.traverse((y) => { if ((y as THREE.Mesh).material && y.intersectsFrustum !== jamais) { l.push([y, y.frustumCulled]); y.frustumCulled = true; y.intersectsFrustum = jamais; } });
    void chauffe.objet(x).catch((e) => console.warn('préchauffe manquée', x.name, e)).then(() => { for (const [y, c] of l) { delete (y as Partial<THREE.Object3D>).intersectsFrustum; y.frustumCulled = c; } });
  };
  // chaque nœud signale ses nouveaux enfants, à toute profondeur, cachés compris (certains ne se montrent que pendant la passe d'ombre) : rien à parcourir par image
  const arrive = ({ child }: { child: THREE.Object3D }) => { surveiller(child); if (enJeu) neufs.push(child); }, surveiller = (x: THREE.Object3D) => x.traverse((y) => y.addEventListener('childadded', arrive));
  surveiller(scene);
  const ctx: Stage['ctx'] = { renderer, scene, camera, assets, quality, shared, world: o.world, prepare, light: lumieres.ajoute, shake, prechauffe: (x) => chauffe.objet(x), tache: assets.tache, avantImage: [] };
  let ew = 0, eh = 0, echelle = 0, dtVu = 0.016, appels = 0, triangles = 0, solY = 0, dernier = performance.now(), espace: { heightAt(x: number, z: number): number } = o.world;
  const dimensionner = () => {
    ew = W(); eh = H(); renderer.setSize(ew, eh, false); camera.aspect = ew / eh; camera.updateProjectionMatrix();
    echelle = resolution.fixe ?? resolution.echelle; const e = quality.pixelRatio * echelle; post.taille(Math.max(64, Math.round(ew * e / 2) * 2), Math.max(64, Math.round(eh * e / 2) * 2), ew, eh);
  };
  const appliquer = () => { resolution.min = PLANCHER[quality.level]; cascades.regler(quality); ciel.regler(quality); meteo.regler(quality); lumieres.regler(quality); post.regler(quality); dimensionner(); renderer.initRenderTarget(cascades.map); renderer.initRenderTarget(meteo.abri.map); };
  const ro = new ResizeObserver(dimensionner); ro.observe(o.root);
  appliquer(); ciel.maj(0, 12, 'clair', 0, 'valdore', 0);

  const avant = new THREE.Vector3(), posCam = new THREE.Vector3(), rotCam = new THREE.Quaternion(), qS = new THREE.Quaternion(), eS = new THREE.Euler();
  const bruitS = (t: number, k: number) => Math.sin(t * 31 + k * 9.1) * 0.6 + Math.sin(t * 57 + k * 4.7) * 0.4;

  const stage: Stage = {
    name: 'rendu', ctx, chrono, ciel, post, meteo, resolution,
    get eclairsDoux() { return !!ctx.eclairsDoux; }, set eclairsDoux(v) { ctx.eclairsDoux = meteo.doux = post.doux = v; },
    update(dt, sim, alpha) {
      dtVu = dt; shared.uTime.value += dt; const p = sim.player;
      if (p) {
        const x = p.prev.x + (p.pos.x - p.prev.x) * alpha, y = p.prev.y + (p.pos.y - p.prev.y) * alpha, z = p.prev.z + (p.pos.z - p.prev.z) * alpha; shared.uPlayer.value.set(x, y, z);
        solY = espace.heightAt(x, z); const v = p.hp / Math.max(1, p.maxHp); post.vieBasse = p.dead ? 1 : v < 0.3 ? Math.min(1, (0.3 - v) / 0.22) : 0;
      }
      const s = shared.uPlayer.value; ciel.maj(dt, sim.hour, sim.weather.kind, sim.weather.k, ciel.donjon ? 'valdore' : o.world.zoneAt(s.x, s.z), solY, camera.position.y);
    },
    onEvent(e: SimEvent, sim: Sim) {
      switch (e.t) {
        case 'degats': if (e.dst === sim.player?.id && !e.blocked && e.amount > 0) { const f = Math.min(1, e.amount / Math.max(1, sim.player.maxHp) * 4); post.frapper(0.25 + 0.75 * f); shake(0.12 + 0.4 * f, 0.25); } else if (e.src === sim.player?.id && (e.heavy || e.crit)) shake(e.heavy ? 0.16 : 0.08, 0.16); break;
        case 'esquive_parfaite': case 'parade': if (e.id === sim.player?.id) post.eblouir(1); break;
        case 'ralenti': post.ralentir(e.dur); break;
        case 'rompu': post.eblouir(0.7); shake(0.35, 0.35); break;
        case 'foudre': if (!ciel.donjon) meteo.foudre(e.pos, camera.position); break;
        case 'atterrit': if (e.id === sim.player?.id && e.force > 8) shake(Math.min(0.5, e.force * 0.02), 0.25); break;
        case 'reapparait': stage.teleported(); break;
      }
    },
    enter(space: 'monde' | DungeonId, data: WorldData | DungeonData, sim: Sim) {
      enJeu = false; const p = sim.player?.pos ?? { x: 0, z: 0 }, zone: ZoneId = space === 'monde' ? o.world.zoneAt(p.x, p.z) : 'valdore'; espace = data; solY = data.heightAt(p.x, p.z);
      ciel.lieu(space === 'monde' ? null : (data as DungeonData).theme, zone);
      const m = METEO[sim.weather.kind], dehors = space === 'monde' ? sim.weather.k : 0; meteo.installer(m.mouille * dehors, m.blanc * dehors);
      ciel.maj(0, sim.hour, sim.weather.kind, sim.weather.k, zone, solY); cascades.toutRefaire();
    },
    setQuality(q) { if (q !== quality) Object.assign(quality, q); appliquer(); },
    setLevel(l) { Object.assign(quality, QUALITES[l]); appliquer(); return quality; },
    teleported() { cascades.toutRefaire(); },
    render(dt) {
      const t = performance.now(), ms = t - dernier; dernier = t; dt = Math.min(dt, 0.1);
      if (resolution.fixe === undefined) resolution.pas(chrono.prend(), ms, ms / 1000); if (echelle !== (resolution.fixe ?? resolution.echelle)) dimensionner();
      renderer.info.reset(); renderer.autoClear = false; chrono.debut('ciel'); ciel.dessiner(); chrono.marque('préparation');
      // secousse : posée sur la caméra juste pour ce rendu
      posCam.copy(camera.position); rotCam.copy(camera.quaternion);
      if (secReste > 0) {
        secReste -= dt; const k = Math.max(0, secReste / secDuree), f = secForce * k * k, T = shared.uTime.value;
        eS.set(bruitS(T, 1) * f * 0.035, bruitS(T, 2) * f * 0.03, bruitS(T, 3) * f * 0.045); camera.quaternion.multiply(qS.setFromEuler(eS)); camera.position.y += bruitS(T, 4) * f * 0.12;
      }
      scene.updateMatrixWorld(); camera.getWorldDirection(avant); scene.matrixWorldAutoUpdate = false; if (neufs.length) { neufs.forEach(retenir); neufs.length = 0; }
      renderer.setRenderTarget(post.hdr); for (const f of ctx.avantImage!) f();      // avant de déplacer les cascades : matrices et cartes d'ombre s'y accordent encore
      lumieres.maj(dt, camera, avant, ciel.jour); cascades.prepare(camera, ciel.dirLumiere); meteo.maj(dt, camera, solY, post.hdr.height);
      uniformes.r_pluie.value = ciel.temps.pluie; abri = meteo.precipite && !ciel.donjon && meteo.abri.prepare(dt, camera.position);
      const pr = post.profondeur; meteo.profondeur.uProf.value = pr; meteo.profondeur.uProfForme.value.set(pr ? 1 : 0, 1 / post.hdr.width, 1 / post.hdr.height, 0);
      ombres = true; post.rendre(scene, camera, dt);
      chrono.fin(); scene.matrixWorldAutoUpdate = true; renderer.autoClear = true; renderer.setRenderTarget(null);
      camera.position.copy(posCam); camera.quaternion.copy(rotCam); camera.updateMatrixWorld();
      appels = renderer.info.render.calls; triangles = renderer.info.render.triangles;
    },
    async precompile() {
      scene.updateMatrixWorld();
      // la météo et la voûte sont compilées même si elles sont invisibles : aucun à-coup à la première averse
      const caches: THREE.Object3D[] = [], hors: THREE.Object3D[] = [];
      scene.traverse((x) => { if (!x.visible) { caches.push(x); x.visible = true; } if (x.frustumCulled) { hors.push(x); x.frustumCulled = false; } });
      const l: THREE.Mesh[] = []; scene.traverse((x) => { if ((x as THREE.Mesh).material) l.push(x as THREE.Mesh); });
      await chauffe.programmes(l, scene, camera);
      post.chauffer(); cascades.toutRefaire(); stage.render(dtVu);                    // un vrai rendu, sans tri par le champ : ombres, textures et géométries comprises
      for (const x of caches) x.visible = false; for (const x of hors) x.frustumCulled = true;
      cascades.toutRefaire(); stage.render(dtVu); dernier = performance.now(); chrono.oublier(); neufs.length = 0; enJeu = true;
    },
    stats: () => ({ niveau: quality.level, echelle: resolution.fixe ?? resolution.echelle, largeur: post.hdr.width, hauteur: post.hdr.height, gpu: chrono.ms, gpuPire: chrono.pire, tranches: chrono.tranches, appels, triangles, lumieres: lumieres.total }),
    dispose() { ro.disconnect(); assets.dispose(); renderer.dispose(); canvas.remove(); },
  };
  return stage;
}
