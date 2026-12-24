// Petite vie : fumée des cheminées, feuilles qui se détachent des arbres, papillons, libellules et lucioles, oiseaux, lapins, lumières des lieux.
import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { Biome } from '../../world/types';
import type { Quality, ViewCtx } from '../types';
import { SANS_REFLET } from '../terrain';
import type { Bibliotheque } from './bibliotheque';
import { GLSL_VENT } from './matieres';
import { TUILE, type Nature } from './nature';
import { biomeDominant, hasard } from './pose';
import { NG, SERRE, teinte } from './semis';
import type { Villages } from './villages';

const alea = Math.random;
/** Géométrie à couleurs par sommet faite d'ellipsoïdes soudés à l'œil : [x, y, z, rx, ry, rz, inclinaison, couleur, mobile] */
type Boule = [number, number, number, number, number, number, number, string, number];
function boules(l: Boule[], w = 9, h = 7) {
  const p: number[] = [], n: number[] = [], c: number[] = [], m: number[] = [], id: number[] = [], C = new THREE.Color();
  for (const [x, y, z, rx, ry, rz, a, col, mob] of l) {
    const g = new THREE.SphereGeometry(1, w, h), P = g.attributes.position, base = p.length / 3, ca = Math.cos(a), sa = Math.sin(a); C.set(col);
    for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getY(i), q = P.getZ(i), py = v * ry, pz = q * rz, ny = v / ry, nz = q / rz, k = 1 / Math.hypot(u / rx, ny, nz); p.push(x + u * rx, y + py * ca - pz * sa, z + py * sa + pz * ca); n.push(u / rx * k, (ny * ca - nz * sa) * k, (ny * sa + nz * ca) * k); const o = 0.72 + 0.28 * Math.min(1, Math.max(0, v * 0.7 + 0.6)); c.push(C.r * o, C.g * o, C.b * o); m.push(mob); }
    for (const i of g.index!.array) id.push(base + i); g.dispose();
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('v_mob', new THREE.Float32BufferAttribute(m, 1)); g.setIndex(id); return g;
}
/** attributs instanciés mis à jour par le processeur */
class Nuee {
  mesh: THREE.Mesh; a: Record<string, Float32Array> = {}; private b: THREE.InstancedBufferAttribute[] = [];
  constructor(public g: THREE.InstancedBufferGeometry, mat: THREE.Material, public max: number, noms: string[], ordre = 30) {
    for (const n of noms) { const d = (this.a[n] = new Float32Array(max * 4)), b = new THREE.InstancedBufferAttribute(d, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.b.push(b); }
    g.instanceCount = 0; const m = (this.mesh = new THREE.Mesh(g, mat)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = ordre; m.layers.set(SANS_REFLET); m.visible = false;
  }
  envoyer(n: number) { this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.b) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; } }
}
const plat = (p: number[], extra: Record<string, [number[], number]>, id: number[]) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(...extra[k])); g.setIndex(id); return g; };

interface Oiseau { x: number; y: number; z: number; vx: number; vy: number; vz: number; ph: number; plane: number }
interface Volee { sorte: number; etat: 'vol' | 'pose' | 'envol'; cx: number; cy: number; cz: number; a: number; r: number; t: number; l: Oiseau[] }
interface Lapin { x: number; z: number; y: number; a: number; va: number; bond: number; attente: number; peur: number; s: number; blanc: number }
// silhouettes d'oiseaux : [couleur du dos, couleur des ailes, envergure, vitesse, altitude, taille du vol, cadence]
const OISEAUX: Record<string, [string, string, number, number, number, number, number]> = {
  moineau: ['#6b5138', '#4b3a2c', 0.34, 9, 13, 11, 15], corbeau: ['#17171c', '#0e0e13', 0.95, 9, 26, 7, 6], vautour: ['#3a2a20', '#241a15', 2.4, 8, 55, 4, 1.4], mouette: ['#eef0ee', '#cfd6da', 1.15, 9, 18, 8, 4.5], etourneau: ['#20303a', '#1a2430', 0.4, 12, 24, 14, 13],
};
const VOLEES: Record<Biome, string[]> = { prairie: ['moineau', 'etourneau'], automne: ['corbeau', 'moineau'], marais: ['corbeau', 'etourneau'], desert: ['vautour'], neige: ['corbeau'], volcan: ['vautour', 'corbeau'], montagne: ['vautour', 'corbeau'], plage: ['mouette'], ville: ['moineau', 'mouette'] };
const GIBIER = new Set<Biome>(['prairie', 'automne', 'neige', 'ville', 'montagne']);

export class Vie {
  groupe = new THREE.Group(); private fumee: Nuee; private feuilles: Nuee; private ailes: Nuee; private lucioles: Nuee; private oiseaux: Nuee; private lapins: Nuee;
  private t = 0; private lent = 0; private part = 1; private naissances = new Float32Array(260); private volees: Volee[] = []; private gibier: Lapin[] = []; private ancres: Float32Array;
  private lumieres = new Map<string, ReturnType<ViewCtx['light']>[]>();
  constructor(private ctx: ViewCtx, private lib: Bibliotheque, private nature: Nature, private villages: Villages) {
    const s = ctx.shared, u = { d_temps: s.uTime, d_vent: s.uWind, d_joueur: s.uPlayer, d_nuit: s.uNight }; this.groupe.name = 'decor.vie';
    const brancher = (m: THREE.Material, pars: string, corps: string, cle: string, frag?: (f: string) => string, vent?: 'feuilles') => {
      m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u, { d_feuilles: { value: this.lib.matieres.textures.feuilles } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_VENT}\nuniform float d_nuit;\n${pars}`).replace(/^\s*void main\(\) \{/m, `void main() {\nvec3 transformed, objectNormal;\n{${corps}}`).replace('#include <beginnormal_vertex>', '').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.)).xyz;').replace('#include <begin_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;');
        if (frag) sh.fragmentShader = frag(sh.fragmentShader); };
      m.customProgramCacheKey = () => 'decor-vie-' + cle; return ctx.prepare(m, vent ? { wind: vent } : {});
    };
    const carte = (n: number) => { const p: number[] = [], b: number[] = [], id: number[] = []; for (let i = 0; i < n; i++) { p.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0); for (let k = 0; k < 4; k++) b.push(i / n); const o = i * 4; id.push(o, o + 1, o + 2, o, o + 2, o + 3); } return plat(p, { v_rang: [b, 1] }, id); };

    // ── fumée : 16 bouffées par foyer, tout dans le nuanceur
    const mf = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.fumee = new Nuee(carte(16), brancher(mf, 'attribute float v_rang; attribute vec4 v_foyer; varying vec4 v_f;', `
  float f = fract(d_temps * .055 + v_rang + v_foyer.w * 7.7), k = fract(sin((v_rang * 16. + floor(d_temps * .055 + v_rang + v_foyer.w * 7.7) * 3.1 + v_foyer.w) * 91.7) * 437.5), g = abs(v_foyer.w) > 1. ? .55 : 1.;
  vec3 c = v_foyer.xyz + vec3(d_vent.x, 0., d_vent.y) * f * f * (3. + 11. * d_vent.z) + vec3(sin(d_temps * .5 + k * 9.) * .35 * f, f * (6.5 - 2.6 * d_vent.z) * g, cos(d_temps * .4 + k * 7.) * .35 * f);
  float a = k * 6.28 + f * (k - .5) * 3., r = (.20 + 1.15 * sqrt(f)) * g; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r; vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), h = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  transformed = c + dr * q.x + h * q.y; objectNormal = vec3(0., 1., 0.); v_f = vec4(position.xy, k, smoothstep(0., .08, f) * pow(1. - f, 1.4) * .34);`, 'fumee',
      (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec4 v_f; float v_h(vec2 p) { vec2 i = floor(p), q = p - i; q *= q * (3. - 2. * q); vec4 h = fract(sin(vec4(dot(i, vec2(12.9, 78.2)), dot(i + vec2(1., 0.), vec2(12.9, 78.2)), dot(i + vec2(0., 1.), vec2(12.9, 78.2)), dot(i + 1., vec2(12.9, 78.2)))) * 4375.5); return mix(mix(h.x, h.y, q.x), mix(h.z, h.w, q.x), q.y); }')
        .replace('#include <map_fragment>', 'float r2 = dot(v_f.xy, v_f.xy), b = v_h(v_f.xy * 2.1 + v_f.z * 40.) * .6 + v_h(v_f.xy * 4.7 + v_f.z * 90.) * .4; diffuseColor = vec4(vec3(.98, .95, .92) * (.8 + .25 * b), v_f.w * smoothstep(1., .15, r2 + (b - .5) * .9)); if (diffuseColor.a < .004) discard;')), 28, ['v_foyer'], 40);

    // ── feuilles : naissent dans la couronne d'un arbre voisin, tombent en tournoyant, se posent
    const g1 = plat([0, -1, 0.1, 0.42, -0.35, 0.12, 0.40, 0.35, 0.10, 0, 1, 0, -0.40, 0.35, 0.10, -0.42, -0.35, 0.12, 0, 0, 0], {}, [6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0]);
    this.feuilles = new Nuee(g1, brancher(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'attribute vec4 v_ne, v_ton; varying vec3 v_c;', `
  float t = d_temps - v_ne.w, T = v_ton.w, f = clamp(t / T, 0., 1.), k = fract(v_ne.w * 13.7 + v_ne.x), chute = 1.05 + .5 * k, y = v_ne.y - chute * t; vec2 d = d_vent.xy * d_vent.z * 3.2 * t + vec2(sin(t * (1.1 + k) + k * 20.), cos(t * (.9 + k) + k * 31.)) * .55;
  float a = t * (1.7 + 2. * k) + k * 9., b = sin(t * 2.1 + k * 12.) * 1.1; mat3 m = mat3(cos(a), 0., sin(a), 0., 1., 0., -sin(a), 0., cos(a)) * mat3(1., 0., 0., 0., cos(b), sin(b), 0., -sin(b), cos(b)); float e = (.034 + .026 * k) * smoothstep(.7, 2., distance(cameraPosition, vec3(v_ne.x + d.x, y, v_ne.z + d.y))) * smoothstep(0., .05, f) * (1. - smoothstep(.93, 1., f));
  transformed = vec3(v_ne.x + d.x, y, v_ne.z + d.y) + m * position * e; objectNormal = m * vec3(0., 0., 1.); v_c = v_ton.rgb;`, 'feuilles', (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 v_c;').replace('#include <map_fragment>', 'diffuseColor.rgb = v_c;'), 'feuilles'), 260, ['v_ne', 'v_ton']);

    // ── papillons et libellules : deux paires d'ailes autour d'une ancre (fleur, buisson, roseau)
    const pa: number[] = [], bo: number[] = [], ip: number[] = []; for (const k of [-1, 1]) { const o = pa.length / 3; pa.push(0, 0, 0.25, k * 0.95, 0, 0.95, k * 1.05, 0, 0.1, 0, 0, -0.15, k * 0.75, 0, -0.8, 0, 0, -0.35); bo.push(0, 1, 1, 0, 1, 0); ip.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 4, o + 3, o + 4, o + 5); } { const o = pa.length / 3; pa.push(-0.07, 0.03, 0.5, 0.07, 0.03, 0.5, 0.05, 0.03, -0.6, -0.05, 0.03, -0.6); bo.push(-1, -1, -1, -1); ip.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    this.ailes = new Nuee(plat(pa, { v_bord: [bo, 1] }, ip), brancher(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'attribute float v_bord; attribute vec4 v_ancre, v_ton; varying vec4 v_c; varying vec2 v_q;', `
  float k = v_ancre.w, lib = v_ton.w, t = d_temps * mix(.55, .9, lib) + k * 100.; vec3 c0 = vec3(sin(t * .9 + k * 40.) + .5 * sin(t * 2.3), .55 + .45 * sin(t * 1.3 + k * 17.) + .15 * sin(t * 5.1), cos(t * .8 + k * 23.) + .5 * cos(t * 1.9)) * vec3(1.7, .8, 1.7), c1 = c0;
  if (lib > .5) { float s = floor(t * .8), f = smoothstep(0., .22, fract(t * .8)); vec3 u = vec3(fract(sin(s * 12.7 + k) * 43.7), fract(sin(s * 7.1 + k * 3.) * 91.3), fract(sin(s * 3.3 + k * 9.) * 17.9)), v = vec3(fract(sin((s + 1.) * 12.7 + k) * 43.7), fract(sin((s + 1.) * 7.1 + k * 3.) * 91.3), fract(sin((s + 1.) * 3.3 + k * 9.) * 17.9)); c0 = mix(u, v, f) * vec3(5., 1.2, 5.) - vec3(2.5, -.4, 2.5); c1 = c0 - (v - u); }
  else { float q = t + .05; c1 = vec3(sin(q * .9 + k * 40.) + .5 * sin(q * 2.3), .55 + .45 * sin(q * 1.3 + k * 17.) + .15 * sin(q * 5.1), cos(q * .8 + k * 23.) + .5 * cos(q * 1.9)) * vec3(1.7, .8, 1.7); c1 = c0 - (c1 - c0); }
  vec3 av = normalize(vec3(c0.x - c1.x, 0., c0.z - c1.z) + 1e-4), dr = vec3(av.z, 0., -av.x); float bat = lib > .5 ? .25 * sin(d_temps * 90. + k * 30.) : .25 + .95 * sin(d_temps * (13. + 5. * k) + k * 30.), e = mix(.075, .080, lib) * (1. - smoothstep(.55, .8, d_nuit)) * (1. - smoothstep(26., 32., distance(v_ancre.xyz, d_joueur)));
  vec3 q = position; if (lib > .5) { q.x *= 1.35; q.z *= abs(q.x) > .2 ? .32 : 1.7; } float ab = abs(q.x); vec3 w = dr * sign(q.x) * ab * cos(bat) + vec3(0., 1., 0.) * (q.y + ab * sin(bat)) + av * q.z;
  transformed = v_ancre.xyz + c0 + w * e; objectNormal = normalize(vec3(0., cos(bat), 0.) - dr * sign(q.x + 1e-5) * sin(bat)); v_c = v_bord < -.5 ? vec4(.03, .025, .02, 0.) : vec4(v_ton.rgb, v_bord); v_q = position.xz;`, 'papillons',
      (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec4 v_c; varying vec2 v_q;').replace('#include <map_fragment>', 'diffuseColor.rgb = mix(v_c.rgb, vec3(.03, .02, .015), smoothstep(.62, .80, v_c.a) + .7 * smoothstep(.16, .10, length(abs(v_q) - vec2(.62, .52))));'), 'feuilles'), 70, ['v_ancre', 'v_ton']);

    // ── lucioles : essaims lents autour des buissons et de l'eau, la nuit
    this.lucioles = new Nuee(carte(5), brancher(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 'attribute float v_rang; attribute vec4 v_ancre; varying vec3 v_q;', `
  float k = fract(v_ancre.w * 7.3 + v_rang * 3.77), t = d_temps * (.22 + .2 * k) + k * 60.; vec3 c = v_ancre.xyz + vec3(sin(t + k * 30.) * 2.2 + sin(t * 2.7) * .6, .7 + .6 * sin(t * 1.3 + k * 11.), cos(t * .9 + k * 19.) * 2.2 + cos(t * 2.2) * .6), dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), h = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float p = pow(max(0., sin(d_temps * (.9 + .6 * k) + k * 50.)), 2.), e = .07 * step(.02, p) * smoothstep(.5, .85, d_nuit) * smoothstep(.8, 3., distance(cameraPosition, c)); transformed = c + (dr * position.x + h * position.y) * e; objectNormal = vec3(0., 1., 0.); v_q = vec3(position.xy, p);`, 'lucioles',
      (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 v_q;').replace('#include <map_fragment>', 'float r = length(v_q.xy); if (r > 1.) discard; diffuseColor = vec4(mix(vec3(.55, 1., .16), vec3(1., 1., .6), smoothstep(.3, .0, r)) * (smoothstep(1., 0., r) * .35 + smoothstep(.28, .12, r) * 3.5), v_q.z);')), 60, ['v_ancre'], 41);

    // ── oiseaux : corps et ailes articulées, déplacés par le processeur
    const go = boules([[0, 0, 0, 0.075, 0.07, 0.2, 0, '#ffffff', 0], [0, 0.035, 0.2, 0.05, 0.05, 0.065, 0, '#ffffff', 0], [0, 0.025, 0.28, 0.014, 0.014, 0.045, 0, '#d9a441', 3], [0, 0.0, -0.25, 0.055, 0.012, 0.11, 0.1, '#ffffff', 0]], 8, 6);
    { const P = [...go.attributes.position.array], N = [...go.attributes.normal.array], C = [...go.attributes.color.array], M = [...go.attributes.v_mob.array], I = [...go.index!.array]; for (const k of [-1, 1]) { const o = P.length / 3; for (const [x, z, m] of [[0.04, 0.11, 1], [0.04, -0.09, 1], [0.24, 0.13, 1], [0.24, -0.08, 1], [0.38, 0.06, 2], [0.36, -0.1, 2], [0.5, -0.05, 2]]) { P.push(k * x, 0.03, z); N.push(0, 1, 0); C.push(1, 1, 1); M.push(m); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4, o + 4, o + 5, o + 6); }
      go.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); go.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); go.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); go.setAttribute('v_mob', new THREE.Float32BufferAttribute(M, 1)); go.setIndex(I); }
    const VOL = `
  vec2 av = vec2(sin(v_cap.x), cos(v_cap.x)); float bat = v_cap.z, pli = v_cap.w; vec3 q = position; float k = sign(q.x), ax = abs(q.x);
  if (v_mob > .5 && v_mob < 2.5) { float a = bat * .75, b = v_mob > 1.5 ? bat * .75 - cos(asin(clamp(bat, -1., 1.))) * .35 : a; vec2 r = ax < .24 ? vec2(ax * cos(a), ax * sin(a)) : vec2(.24 * cos(a) + (ax - .24) * cos(b), .24 * sin(a) + (ax - .24) * sin(b)); q.x = k * mix(r.x, .06 + ax * .06, pli); q.y += mix(r.y, .02 - ax * .05, pli); q.z -= pli * ax * .42; }
  q.yz = mat2(cos(v_cap.y), -sin(v_cap.y), sin(v_cap.y), cos(v_cap.y)) * q.yz; vec3 n = normal; if (v_mob > .5 && v_mob < 2.5) n = normalize(vec3(-k * sin(bat * .75) * (1. - pli), 1., 0.));
  transformed = v_lieu.xyz + vec3(q.x * av.y + q.z * av.x, q.y, q.z * av.y - q.x * av.x) * v_lieu.w; objectNormal = vec3(n.x * av.y + n.z * av.x, n.y, n.z * av.y - n.x * av.x); v_c = (v_mob > 2.5 ? color : color * (v_mob > .5 ? v_aile.rgb : v_dos.rgb));`;
    this.oiseaux = new Nuee(go, brancher(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'attribute float v_mob; attribute vec3 color; attribute vec4 v_lieu, v_cap, v_dos, v_aile; varying vec3 v_c;', VOL, 'oiseaux', (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 v_c;').replace('#include <map_fragment>', 'diffuseColor.rgb = v_c;')), 48, ['v_lieu', 'v_cap', 'v_dos', 'v_aile']);

    // ── lapins : v_mob 1 pattes arrière, 2 pattes avant, 3 oreilles, 4 queue et ventre blancs
    const F = '#ffffff', gl = boules([[0, 0.105, -0.05, 0.075, 0.085, 0.125, 0.12, F, 0], [0, 0.10, 0.045, 0.058, 0.066, 0.085, 0, F, 0], [0, 0.165, 0.125, 0.043, 0.045, 0.058, 0.25, F, 0], [0, 0.152, 0.165, 0.027, 0.025, 0.03, 0, F, 4], [-0.019, 0.245, 0.095, 0.0135, 0.062, 0.02, -0.35, F, 3], [0.019, 0.245, 0.095, 0.0135, 0.062, 0.02, -0.35, F, 3], [0, 0.115, -0.18, 0.03, 0.03, 0.03, 0, F, 4],
      [-0.055, 0.06, -0.075, 0.034, 0.055, 0.062, 0, F, 1], [0.055, 0.06, -0.075, 0.034, 0.055, 0.062, 0, F, 1], [-0.055, 0.014, -0.04, 0.019, 0.014, 0.06, 0, F, 1], [0.055, 0.014, -0.04, 0.019, 0.014, 0.06, 0, F, 1], [-0.03, 0.04, 0.085, 0.015, 0.045, 0.017, 0, F, 2], [0.03, 0.04, 0.085, 0.015, 0.045, 0.017, 0, F, 2], [-0.037, 0.178, 0.143, 0.009, 0.010, 0.010, 0, '#0a0705', 5], [0.037, 0.178, 0.143, 0.009, 0.010, 0.010, 0, '#0a0705', 5]], 10, 8);
    const ml = brancher(new THREE.MeshLambertMaterial(), 'attribute float v_mob; attribute vec3 color; attribute vec4 v_lieu, v_cap, v_dos; varying vec3 v_c;', `
  float b = v_cap.y, saut = sin(b * 3.14159), a = (b > 0. ? cos(b * 3.14159) : 0.) * .38; vec3 q = position, n = normal;
  if (v_mob == 1.) { q.z -= saut * .11 * smoothstep(.12, .0, q.y); q.y -= saut * .03; } else if (v_mob == 2.) { q.z += saut * .08 * smoothstep(.09, .0, q.y); } else if (v_mob == 3.) { float h = max(0., q.y - .19), p = v_cap.z + saut * .8; q.z -= h * p; q.y -= h * p * p * .35; }
  q.z *= 1. + .16 * saut; q.y *= 1. - .06 * saut + .03 * v_cap.w; q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.y += saut * .13; vec2 av = vec2(sin(v_cap.x), cos(v_cap.x));
  transformed = v_lieu.xyz + vec3(q.x * av.y + q.z * av.x, q.y, q.z * av.y - q.x * av.x) * v_lieu.w; objectNormal = vec3(n.x * av.y + n.z * av.x, n.y, n.z * av.y - n.x * av.x); v_c = v_mob == 5. ? color : color * (v_mob == 4. ? mix(v_dos.rgb, vec3(.82, .78, .72), .8) : v_dos.rgb * (.9 + .5 * smoothstep(.12, .03, position.y)));`, 'lapins', (f) => f.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 v_c;').replace('#include <map_fragment>', 'diffuseColor.rgb = v_c;'));
    this.lapins = new Nuee(gl, ml, 10, ['v_lieu', 'v_cap', 'v_dos']);
    for (const n of [this.fumee, this.feuilles, this.ailes, this.lucioles, this.oiseaux, this.lapins]) this.groupe.add(n.mesh);
    for (const n of [this.oiseaux, this.lapins, this.feuilles, this.ailes]) n.mesh.receiveShadow = true;
    this.ancres = new Float32Array(200 * 4); this.regler(ctx.quality);
  }
  regler(q: Quality) { this.part = Math.min(1, 0.3 + 0.7 * q.particles); }

  /** modèles de nature autour d'un point : f reçoit chaque pose */
  private autour(x: number, z: number, r: number, f: (d: Float32Array, o: number, cle: string, haut: number) => void) {
    const D = this.ctx.world.size / 2; for (let tz = Math.floor((z - r + D) / TUILE); tz <= Math.floor((z + r + D) / TUILE); tz++) for (let tx = Math.floor((x - r + D) / TUILE); tx <= Math.floor((x + r + D) / TUILE); tx++) {
      const t = this.nature.tuiles.get(tx + ',' + tz); if (t) for (let g = 0, { d, groupes: G } = t; g < G.length; g += NG) { const ty = this.nature.liste[G[g]]; for (let i = 0, o = G[g + 1]; i < G[g + 2]; i++, o += SERRE) if (Math.abs(d[o] - x) < r && Math.abs(d[o + 2] - z) < r) f(d, o, ty.piece.cle, ty.haut); }
    }
  }
  private arbres: number[] = [];
  private recenser(x: number, z: number) {
    this.arbres.length = 0; let n = 0; const A = this.ancres, w = this.ctx.world, marais = biomeDominant(w, x, z) === 'marais';
    this.autour(x, z, 34, (d, o, cle, haut) => {
      if (/CommonTree|Twisted/.test(cle)) this.arbres.push(d[o], d[o + 1] + haut * d[o + 3], d[o + 2], haut * d[o + 3], teinte(d[o + 5], 0), teinte(d[o + 5], 1), teinte(d[o + 5], 2));
      else if (n < 200 && /Flower|Clover|roseaux|nenuphar|Bush|Fern/.test(cle)) { A[n * 4] = d[o]; A[n * 4 + 1] = d[o + 1]; A[n * 4 + 2] = d[o + 2]; A[n++ * 4 + 3] = /roseaux|nenuphar/.test(cle) || (marais && hasard(d[o], d[o + 2]) > 0.4) ? 1 : 0; }
    });
    for (const p of this.villages.fleurs) if (n < 200 && Math.abs(p.x - x) < 34 && Math.abs(p.z - z) < 34) A.set([p.x, p.y, p.z, 0], n++ * 4);
    const { a } = this.ailes, B = biomeDominant(w, x, z), ok = B === 'prairie' || B === 'automne' || B === 'marais' || B === 'ville' || B === 'plage'; let k = 0, l = 0; const pas = Math.max(1, n / 70);
    if (ok) for (let i = 0; i < n && k < 70 * this.part; i += pas) { const j = Math.floor(i) * 4, h = hasard(A[j], A[j + 2], 9), c = TONS[A[j + 3] ? 5 + Math.floor(h * 2.99) : Math.floor(h * 4.99)], o = k++ * 4; a.v_ancre.set([A[j], A[j + 1] + 0.35, A[j + 2], h], o); a.v_ton.set([c.r, c.g, c.b, A[j + 3]], o); }
    if (ok) for (let i = 0; i < n && l < 60; i += Math.max(1, n / 45)) { const j = Math.floor(i) * 4; this.lucioles.a.v_ancre.set([A[j], A[j + 1], A[j + 2], hasard(A[j], A[j + 2], 4)], l++ * 4); }
    this.jour = k; this.soir = l; this.ailes.envoyer(k); this.lucioles.envoyer(l);
  }
  private jour = 0; private soir = 0;

  private majFeuilles(automne: number) {
    const { a } = this.feuilles, N = Math.round(260 * this.part * automne), A = this.arbres, na = A.length / 7, T = this.ctx.shared.uTime.value, w = this.ctx.world, v = this.ctx.shared.uWind.value;
    for (let i = 0; i < 260; i++) { if (T < this.naissances[i]) continue; const o = i * 4; if (i >= N || !na) { a.v_ne[o + 3] = T - 99; a.v_ton[o + 3] = 1; this.naissances[i] = T + 0.5; continue; }
      const j = Math.floor(alea() * na) * 7, h = A[j + 3], an = alea() * 6.283, r = h * 0.3 * Math.sqrt(alea()), x = A[j] + Math.sin(an) * r, z = A[j + 2] + Math.cos(an) * r, y = A[j + 1] - h * (0.12 + 0.4 * alea()), k = (T * 13.7 + x) % 1, chute = 1.05 + 0.5 * ((k + 1) % 1);
      const t = Math.max(1, (y - w.heightAt(x, z)) / chute), sol = w.heightAt(x + v.x * v.z * 3.2 * t, z + v.y * v.z * 3.2 * t), duree = Math.max(1, (y - sol) / chute);
      a.v_ne.set([x, y, z, T], o); const g = 0.8 + 0.5 * alea(), f = 0.62; a.v_ton.set([A[j + 4] * f * g, A[j + 5] * f * g, A[j + 6] * f * g, duree], o); this.naissances[i] = T + duree + (T < 3 ? 0 : alea() * 2); if (T < 3 || this.neuf) { const q = alea() * duree; a.v_ne[o + 3] = T - q; this.naissances[i] -= q; } }
    this.neuf = false; this.feuilles.envoyer(automne > 0 && na ? 260 : 0);
  }
  private neuf = true;

  // ───────── oiseaux
  private nouvelle(x: number, z: number): Volee {
    const w = this.ctx.world, a = alea() * 6.283, sol = alea() < 0.4, D = sol ? 28 + alea() * 40 : 70 + alea() * 130, cx = x + Math.sin(a) * D, cz = z + Math.cos(a) * D, S = VOLEES[biomeDominant(w, cx, cz)], sorte = Object.keys(OISEAUX).indexOf(S[Math.floor(alea() * S.length)]), k = Object.values(OISEAUX)[sorte], y = w.heightAt(cx, cz), pose = sol && k[2] < 1.2 && w.waterAt(cx, cz) < y;
    return { sorte, etat: pose ? 'pose' : 'vol', cx, cy: y + k[4], cz, a: alea() * 6.283, r: k[2] > 2 ? 26 : 18 + alea() * 24, t: 40 + alea() * 50, l: Array.from({ length: Math.round(k[5] * (0.6 + 0.4 * alea())) }, () => { const px = cx + (alea() - 0.5) * 7, pz = cz + (alea() - 0.5) * 7; return { x: px, z: pz, y: pose ? w.heightAt(px, pz) : y + k[4] + (alea() - 0.5) * 6, vx: 0, vy: 0, vz: 0, ph: alea() * 6.283, plane: alea() }; }) };
  }
  private majOiseaux(dt: number, px: number, py: number, pz: number) {
    const nuit = this.ctx.shared.uNight.value > 0.6, pluie = this.ctx.shared.uWet.value > 0.7, w = this.ctx.world, veut = nuit || pluie ? 0 : 4; this.volees = this.volees.filter((v) => Math.hypot(v.cx - px, v.cz - pz) < 330 && (v.t > 0 || v.etat === 'pose')); if (this.volees.length < veut) this.volees.push(this.nouvelle(px, pz));
    const { v_lieu: L, v_cap: C, v_dos: DO, v_aile: A } = this.oiseaux.a; let n = 0; const T = this.t;
    for (const v of this.volees) {
      const k = Object.values(OISEAUX)[v.sorte], [dos, ail, env, vit, alt, , cad] = k, cd = couleur(dos), ca = couleur(ail); v.t -= dt;
      if (v.etat === 'pose') { if (Math.hypot(v.cx - px, v.cz - pz) < 11 || nuit) { v.etat = 'envol'; v.t = 30; v.a = Math.atan2(v.cx - px, v.cz - pz); } }
      else { v.a += dt * vit / v.r * 0.8; if (v.etat === 'envol') { v.cx += Math.sin(v.a) * vit * dt * 0.3; v.cz += Math.cos(v.a) * vit * dt * 0.3; } }
      const tx = v.cx + Math.sin(v.a) * v.r, tz = v.cz + Math.cos(v.a) * v.r, ty = w.heightAt(tx, tz) + alt;
      for (let i = 0; i < v.l.length && n < 48; i++) {
        const o = v.l[i], j = n++ * 4; let cap: number, tan = 0, bat = 0, pli = 0;
        if (v.etat === 'pose') { // picore, sautille
          const c = Math.sin(T * 0.7 + o.ph * 3) > 0.55; tan = c ? 0.75 * Math.max(0, Math.sin(T * 9 + o.ph)) : 0; cap = o.ph + Math.floor(T * 0.25 + o.ph) * 1.3; pli = 1; o.y = w.heightAt(o.x, o.z) + 0.07 * env / 0.9;
        } else {
          const e = i / v.l.length - 0.5, gx = tx + Math.sin(o.ph * 5 + T * 0.35) * (2 + v.l.length * 0.28) * Math.max(0.6, env) + Math.cos(v.a) * e * 5, gz = tz + Math.cos(o.ph * 7 + T * 0.31) * (2 + v.l.length * 0.28) * Math.max(0.6, env), gy = ty + Math.sin(o.ph * 11 + T * 0.4) * 2.4;
          let dx = gx - o.x, dy = gy - o.y, dz = gz - o.z; const m = Math.hypot(dx, dy, dz) || 1, vv = vit * (0.8 + Math.min(0.7, m * 0.03)), q = Math.min(1, dt * 1.7); if (o.vx === 0) { o.vx = Math.sin(o.ph) * 2; o.vy = 4; o.vz = Math.cos(o.ph) * 2; }
          o.vx += (dx / m * vv - o.vx) * q; o.vy += (dy / m * vv * 0.8 - o.vy) * q; o.vz += (dz / m * vv - o.vz) * q; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const s = w.heightAt(o.x, o.z) + 0.6; if (o.y < s) { o.y = s; o.vy = Math.max(o.vy, 1); }
          cap = Math.atan2(o.vx, o.vz); tan = -Math.atan2(o.vy, Math.hypot(o.vx, o.vz)) * 0.7; const plane = o.vy < 0.6 && Math.sin(T * 0.6 + o.ph * 4) > (env > 2 ? -0.75 : env > 0.8 ? 0.1 : 0.8); o.plane += ((plane ? 1 : 0) - o.plane) * Math.min(1, dt * 4); bat = Math.sin(T * cad * (0.9 + o.ph * 0.04) + o.ph) * (1 - o.plane) + 0.16 * o.plane;
        }
        L[j] = o.x; L[j + 1] = o.y; L[j + 2] = o.z; L[j + 3] = env; C[j] = cap; C[j + 1] = tan; C[j + 2] = bat; C[j + 3] = pli; DO[j] = cd.r; DO[j + 1] = cd.g; DO[j + 2] = cd.b; A[j] = ca.r; A[j + 1] = ca.g; A[j + 2] = ca.b;
      }
    }
    this.oiseaux.envoyer(n);
  }

  // ───────── lapins
  private majLapins(dt: number, px: number, pz: number) {
    const w = this.ctx.world, l = this.gibier; for (let i = l.length - 1; i >= 0; i--) if (Math.hypot(l[i].x - px, l[i].z - pz) > 75) l.splice(i, 1);
    if (l.length < Math.round(10 * this.part) && alea() < dt * 3) { const a = alea() * 6.283, D = 24 + alea() * 32, x = px + Math.sin(a) * D, z = pz + Math.cos(a) * D, b = biomeDominant(w, x, z); if (GIBIER.has(b) && w.waterAt(x, z) < w.heightAt(x, z) && w.roadAt(x, z) < 0.1 && w.normalAt(x, z).y > 0.86 && !w.collidersNear(x, z, 1.5).length) l.push({ x, z, y: w.heightAt(x, z), a: alea() * 6.283, va: 0, bond: 0, attente: alea() * 3, peur: 0, s: 1.05 + alea() * 0.45, blanc: b === 'neige' ? 1 : alea() < 0.12 ? 0.7 : 0 }); }
    const { v_lieu: L, v_cap: C, v_dos: D } = this.lapins.a;
    l.forEach((o, i) => {
      const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz); if (d < 9) o.peur = 2.5 + alea(); o.peur -= dt; const fuite = o.peur > 0;
      if (o.bond > 0) { // en l'air
        const v = fuite ? 7.5 : 1.7; o.bond += dt / (fuite ? 0.3 : 0.38); const nx = o.x + Math.sin(o.a) * v * dt, nz = o.z + Math.cos(o.a) * v * dt; if (w.waterAt(nx, nz) < w.heightAt(nx, nz) && w.normalAt(nx, nz).y > 0.75) { o.x = nx; o.z = nz; } else o.a += 2; if (o.bond >= 1) { o.bond = 0; o.attente = fuite ? 0.02 : alea() < 0.55 ? 0.1 : 1 + alea() * 4; }
      } else if ((o.attente -= dt) < 0) { o.bond = 0.001; if (fuite) { const c = Math.atan2(dx, dz) + (alea() - 0.5) * 1.3, e = Math.atan2(Math.sin(c - o.a), Math.cos(c - o.a)); o.a += e * 0.7; } else o.a += (alea() - 0.5) * 1.3; }
      const y = w.heightAt(o.x, o.z); o.y += (y - o.y) * Math.min(1, dt * 14); const j = i * 4, b = o.blanc; L[j] = o.x; L[j + 1] = o.y - 0.01; L[j + 2] = o.z; L[j + 3] = o.s; C[j] = o.a; C[j + 1] = o.bond; C[j + 2] = fuite ? 0.75 : 0.15 + 0.12 * Math.sin(this.t * 1.3 + i * 5); C[j + 3] = Math.sin(this.t * 7 + i) * 0.5; D[j] = 0.24 + 0.55 * b; D[j + 1] = 0.155 + 0.62 * b; D[j + 2] = 0.09 + 0.66 * b;
    });
    this.lapins.envoyer(l.length);
  }

  private lieux(x: number, z: number) { // fumées les plus proches, lumières des lieux voisins
    const F = this.villages.foyers.map((f) => [f, Math.hypot(f.x - x, f.z - z)] as const).filter((f) => f[1] < 260).sort((a, b) => a[1] - b[1]).slice(0, 28), A = this.fumee.a.v_foyer; F.forEach(([f], i) => { A[i * 4] = f.x; A[i * 4 + 1] = f.y; A[i * 4 + 2] = f.z; A[i * 4 + 3] = hasard(f.x, f.z) + (f.camp ? 1 : 0); }); this.fumee.envoyer(F.length);
    for (const s of this.ctx.world.settlements) {
      const p = this.ctx.world.pois.find((q) => q.id === s.poi); if (!p) continue; const d = Math.hypot(p.x - x, p.z - z) - p.r, a = this.lumieres.get(s.poi);
      if (d < 130 && !a) this.lumieres.set(s.poi, s.lights.map((l) => this.ctx.light({ pos: { x: l.x, y: l.y, z: l.z }, color: l.color, intensity: 6, r: l.r, flicker: true }))); else if (d > 190 && a) { a.forEach((l) => l.remove()); this.lumieres.delete(s.poi); }
    }
  }
  quitter() { for (const l of this.lumieres.values()) l.forEach((x) => x.remove()); this.lumieres.clear(); }

  maj(dt: number, _sim: Sim) {
    const { x, y, z } = this.ctx.camera.position, w = this.ctx.world, haut = y - w.heightAt(x, z), b = w.biomeAt(x, z); this.t += dt; this.lent -= dt;
    if (this.lent < 0) { this.lent = 1; if (haut < 60) this.recenser(x, z); this.lieux(x, z); }
    this.majFeuilles(haut > 60 ? 0 : (b.automne ?? 0) + 0.22 * ((b.prairie ?? 0) + (b.marais ?? 0) + (b.ville ?? 0)));
    this.majOiseaux(dt, x, y, z); if (haut < 60) this.majLapins(dt, x, z);
    const n = this.ctx.shared.uNight.value; this.ailes.mesh.visible = this.jour > 0 && n < 0.8 && haut < 60; this.lucioles.mesh.visible = this.soir > 0 && n > 0.5 && haut < 60;
  }
}
const TONS = ['#f2c33a', '#e8722a', '#f4efe2', '#6fa8e0', '#d9548a', '#3fc4b8', '#4a8ff0', '#9adf5a'].map((c) => new THREE.Color(c)), memo = new Map<string, THREE.Color>();
const couleur = (h: string) => { let c = memo.get(h); if (!c) memo.set(h, (c = new THREE.Color(h))); return c; };
