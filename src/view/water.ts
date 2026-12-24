// L'eau et la lave du monde : une seule nappe instanciée par le quadtree, un seul appel de dessin.
//   lacs, mer, rivières, marais : absorption selon l'épaisseur, réfraction, reflet planaire du plan d'eau le plus proche, écume, pluie, ondes des acteurs ; lave émissive
import * as THREE from 'three';
import type { Quality, SharedUniforms, ViewCtx, ViewSystem } from './types';
import { champ, envoyer, geometrieCarreaux, REFLET_SEUL, SANS_REFLET, type Terrain } from './terrain';
import { enRelief } from './terrain/materiau';
import { Bornes, Selection } from './terrain/quadtree';

const ONDES = 16;
/** pas du rayon réfléchi cherché dans l'image (rivières partout, lacs sans miroir) */
const PAS_REFLET = { basse: 0, moyenne: 11, haute: 14, ultra: 18 } as const;

const SOMMET_PARS = /* glsl */`
uniform sampler2D t_splatA; uniform float e_temps; uniform vec3 e_vent; varying vec4 e_v;   // niveau, amplitude, crête, mer
`;
const SOMMET = /* glsl */`
vec2 t_xz = t_carreau(); vec4 e_nat = t_courant(t_xz); float e_sol = t_hauteur(t_xz), e_niv = t_nappe(t_eauLisse(t_xz).x, e_sol, e_nat), e_boue = textureLod(t_splatA, clamp(t_xz / (2. * t_forme.x) + .5, 0., 1.), 0.).b;
float e_mer = (1. - smoothstep(.05, .3, abs(e_niv))) * (1. - smoothstep(.1, .4, e_boue)), e_amp = mix(.022, .2, e_mer) * (.5 + e_vent.z) * smoothstep(.1, 3., e_niv - e_sol) * (1. - e_nat.b) * smoothstep(420., 160., distance(t_xz, t_oeil.xz));
vec2 e_d = e_vent.xy; float e_h = 0.;
e_h += sin(dot(t_xz, e_d) * .19 - e_temps * 1.25); e_h += .7 * sin(dot(t_xz, vec2(e_d.x * .8 - e_d.y * .6, e_d.y * .8 + e_d.x * .6)) * .31 - e_temps * 1.7 + 1.); e_h += .45 * sin(dot(t_xz, vec2(e_d.x * .6 + e_d.y * .8, e_d.y * .6 - e_d.x * .8)) * .57 - e_temps * 2.3 + 2.);
vec3 t_monde = vec3(t_xz.x, e_niv + e_h * e_amp, t_xz.y); e_v = vec4(e_niv, e_amp, e_h, e_mer);
`;

const PARS = /* glsl */`
varying vec3 t_p; varying vec4 e_v;
#include <packing>
uniform highp sampler2D t_hauteurs, t_eauNiveau; uniform vec4 t_forme; uniform sampler2D t_eauNature, t_splatA, t_bruit;
uniform sampler2D e_vagues, e_lave, e_fond, e_miroir; uniform highp sampler2D e_prof; uniform vec4 e_ecran, e_plan; uniform mat4 e_miroirMat; uniform vec3 e_vent, e_joueur; uniform float e_temps, e_pluie, e_nuit; uniform vec4 e_ondes[${ONDES}]; uniform mat4 projectionMatrix; uniform float e_pas;
float e_brut(vec2 p) { vec2 u = (clamp(p, -t_forme.x, t_forme.x) + t_forme.x) * t_forme.y, f = floor(min(u, t_forme.z - 1.001)); ivec2 i = ivec2(f); u -= f; return mix(mix(texelFetch(t_hauteurs, i, 0).r, texelFetch(t_hauteurs, i + ivec2(1, 0), 0).r, u.x), mix(texelFetch(t_hauteurs, i + ivec2(0, 1), 0).r, texelFetch(t_hauteurs, i + ivec2(1, 1), 0).r, u.x), u.y); }
float e_dist(vec2 p) { vec2 u = (clamp(p, -t_forme.x, t_forme.x) + t_forme.x) * t_forme.w, f = floor(min(u, 2. * t_forme.x * t_forme.w - .001)); ivec2 i = ivec2(f); u -= f; return mix(mix(texelFetch(t_eauNiveau, i, 0).g, texelFetch(t_eauNiveau, i + ivec2(1, 0), 0).g, u.x), mix(texelFetch(t_eauNiveau, i + ivec2(0, 1), 0).g, texelFetch(t_eauNiveau, i + ivec2(1, 1), 0).g, u.x), u.y); }
/** distance (m, le long du regard) de ce que l'écran montre derrière l'eau */
float e_vueZ(vec2 uv) { float d = textureLod(e_prof, uv, 0.).r; return e_ecran.w / (e_ecran.w > 0. && e_ecran.z > -.5 ? d + e_ecran.z : d * 2. - 1. + e_ecran.z); }
vec2 e_ronds(vec2 p, float t) { vec2 s = vec2(0.);
  for (int k = 0; k < 3; k++) { vec2 q = p * (k == 0 ? 2.1 : k == 1 ? 3.3 : 4.9) + float(k) * 7.7, i = floor(q), f = q - i; vec4 h = textureLod(t_bruit, (i + .5) / 256., 0.); float a = fract(t * (.9 + .5 * h.a) + h.a * 7.); vec2 d = f - vec2(.3) - .4 * vec2(h.a, fract(h.a * 91.7)); float l = length(d); s += d / max(l, .01) * sin((l - a * .42) * 46.) * smoothstep(.1, 0., abs(l - a * .42)) * (1. - a); }
  return s; }
/** reflet tiré de l'écran : ce que le rayon réfléchi (repère de la vue) rencontre parmi les objets déjà dessinés ; a = confiance */
vec4 e_reflet(vec3 o, vec3 d) {
  float t = 0., pas = .3 - .035 * o.z, a, b, e; vec4 c; vec2 uv; vec3 q;
  for (int i = 0; i < 20; i++) {
    if (float(i) >= e_pas) break;
    a = t; t += pas; pas *= 1.42; q = o + d * t; if (q.z > -.2) break;
    c = projectionMatrix * vec4(q, 1.); uv = c.xy / c.w * .5 + .5; if (uv.x < 0. || uv.x > 1. || uv.y > 1. || uv.y < 0.) break;
    if (-q.z < e_vueZ(uv)) continue;
    b = t; for (int k = 0; k < 6; k++) { float m = (a + b) * .5; q = o + d * m; c = projectionMatrix * vec4(q, 1.); vec2 u = c.xy / c.w * .5 + .5; if (-q.z < e_vueZ(u)) a = m; else { b = m; uv = u; } }
    q = o + d * b; e = -q.z - e_vueZ(uv); if (e > .5 + .05 * b) continue;                    // passé derrière un objet mince : on poursuit
    vec2 bord = smoothstep(vec2(0.), vec2(.07, .12), min(uv, 1. - uv)); return vec4(textureLod(e_fond, uv, 0.).rgb, bord.x * bord.y);
  }
  return vec4(0.);
}
/** texture portée par le courant : deux phases en fondu, sans étirement visible */
vec3 e_porte(sampler2D t, vec2 p, float ech, vec2 v, float duree) {
  float a = fract(e_temps / duree), b = fract(a + .5); vec2 q = p * ech, u = v * duree * ech;
  return mix(texture2D(t, q - u * (a - .5)).rgb, texture2D(t, q - u * (b - .5) + .37).rgb, abs(a - .5) * 2.);
}
`;

const CORPS = /* glsl */`
float e_bout = e_dist(t_p.xz); if (e_bout > 4.5) discard;
vec3 e_g = vec3(0., 1., 0.), e_miroite = e_g, e_em = vec3(0.); float e_rug = .06, e_ecume = 0., e_loin = length(t_p - cameraPosition), e_lisse = smoothstep(5., 420., sqrt(e_loin) * 20.);
vec4 e_nat = texture2D(t_eauNature, clamp(t_p.xz / (2. * t_forme.x) + .5, 0., 1.)); vec2 e_cour = (e_nat.rg - .50196) * 2.; float e_vit = length(e_cour), e_feu = smoothstep(.3, .7, e_nat.b), e_vase = smoothstep(.15, .7, texture2D(t_splatA, clamp(t_p.xz / (2. * t_forme.x) + .5, 0., 1.)).b) * (1. - e_feu);
vec2 e_uv = gl_FragCoord.xy * e_ecran.xy; float e_z0 = -r_vue.z, e_ray = e_loin / max(e_z0, .01), e_eps = max(0., (e_vueZ(e_uv) - e_z0) * e_ray); vec3 e_reg = normalize(t_p - cameraPosition);
float e_haut = e_v.x - e_brut(t_p.xz), e_vert = min(e_eps * abs(e_reg.y), e_eps);           // profondeur du relief, puis profondeur jusqu'au premier obstacle
float e_T = 1.;
if (e_feu > .5) {
  // ── lave : croûte sombre qui dérive, fissures incandescentes
  vec2 v = e_cour * 1.15 + e_vent.xy * .05; float lo = smoothstep(18., 110., e_loin); vec3 a = e_porte(e_lave, t_p.xz, .075, v, 9.), b = lo < .99 ? e_porte(e_lave, t_p.xz + 3.7, .21, v * 1.2, 5.) : a, c = lo > .01 ? e_porte(e_lave, t_p.xz, .016, v, 24.) : a;   // le motif grossit avec la distance
  a = mix(a, c, lo * .85); b = mix(b, a, lo);
  float ch = a.b * .8 + b.b * .32 - .14, berge = smoothstep(.05, 1.5, e_haut); ch = clamp(ch * mix(.35, 1., berge) + .1 * e_vit + (texture2D(t_bruit, t_p.xz / 74. - v * e_temps * .01).r - .5) * .42 * lo + .14 * sin(e_temps * .6 + texture2D(t_bruit, t_p.xz * .013).r * 17.) * ch, 0., 1.2);
  vec2 s = (a.rg - .5) * 2.6 + (b.rg - .5) * 1.5; e_g = normalize(vec3(s.x, 1., s.y)); e_rug = mix(.72, .35, ch);
  diffuseColor.rgb = mix(vec3(.028, .022, .021), vec3(.06, .02, .01), ch);
  e_em = mix(vec3(0.), vec3(.55, .03, .004), smoothstep(.16, .42, ch)); e_em = mix(e_em, vec3(3.4, .62, .05), smoothstep(.4, .68, ch)); e_em = mix(e_em, vec3(8.5, 3.9, .7), smoothstep(.68, 1.02, ch)); e_em *= 1. - .6 * e_nuit;
} else {
  // ── vagues : houle portée par le vent, ou texture portée par le courant
  vec2 s, w = e_vent.xy * e_temps; float fort = mix(.12 + .75 * e_vent.z * e_vent.z, .42 + .85 * e_vent.z, e_v.w), pres = 1. - smoothstep(20., 90., e_loin);
  vec3 f1 = texture2D(e_vagues, t_p.xz * .043 - w * .021).rgb, f2 = texture2D(e_vagues, t_p.zx * vec2(.117, -.117) + w.yx * .034).rgb, f3 = texture2D(e_vagues, t_p.xz * .0113 + w * .0051).rgb;
  s = (f3.rg - .502) * 1.1 + (f1.rg - .502) * 1.15 + (f2.gr - .502) * vec2(-1., 1.) * .62;
  if (pres > .01) s += (texture2D(e_vagues, t_p.xz * .43 - w * .07).rg - .502) * .5 * pres;
  s *= fort * mix(1., .35, e_vase);
  float rapide = smoothstep(.12, .5, e_vit);
  if (e_vit > .06) { vec3 c = e_porte(e_vagues, t_p.xz, .16, e_cour * 3.6, 2.6), d = e_porte(e_vagues, t_p.zx, .37, e_cour.yx * 3.6, 1.9); s = mix(s, ((c.rg - .502) * 1.5 + (d.gr - .502) * 1.) * (.3 + e_vit), smoothstep(.06, .2, e_vit) * smoothstep(170., 40., e_loin)); e_ecume = max(c.b, d.b * .8) * smoothstep(.62, 1., e_vit) * 1.3; }
  float penteEau = length(vec2(dFdx(e_v.x), dFdy(e_v.x))) / max(length(vec2(length(dFdx(t_p.xz)), length(dFdy(t_p.xz)))), 1e-4);
  // houle du maillage
  vec2 dh = vec2(dFdx(t_p.y), dFdy(t_p.y)); vec2 px = dFdx(t_p.xz), py = dFdy(t_p.xz); float det = px.x * py.y - px.y * py.x; if (abs(det) > 1e-9) s -= clamp(vec2(dh.x * py.y - dh.y * px.y, dh.y * px.x - dh.x * py.x) / det, -2., 2.);
  // pluie, ondes autour des acteurs
  if (e_pluie > .01 && e_loin < 45.) s += e_ronds(t_p.xz, e_temps) * .34 * e_pluie * smoothstep(45., 25., e_loin);
  if (distance(t_p.xz, e_joueur.xz) < 26.) for (int i = 0; i < ${ONDES}; i++) { vec4 o = e_ondes[i]; float age = e_temps - o.z; if (o.w <= 0. || age > 3.2) continue; vec2 d = t_p.xz - o.xy; float r = length(d), x = r - .25 - age * 1.25; s += d / max(r, .05) * cos(x * 9.) * exp(-abs(x) * 3.2) * exp(-age * 1.35) * o.w * .55; e_ecume = max(e_ecume, smoothstep(.12, .0, abs(x)) * exp(-age * 3.) * o.w * .55); }
  float calme = mix(1., .22, e_lisse); e_g = normalize(vec3(s.x * calme, 1., s.y * calme)); e_rug = mix(.07, mix(.14, .27, e_v.w), e_lisse) + .1 * e_vase;
  // ── réfraction : l'écran décalé par la vague, sauf si l'on y prendrait un objet situé devant l'eau
  vec2 u2 = e_uv + s * vec2(.055, .05) * clamp(e_vert, 0., 1.) / (1. + e_loin * .05); float z2 = e_vueZ(u2); if (z2 < e_z0) u2 = e_uv; else e_eps = max(0., (z2 - e_z0) * e_ray);
  vec3 fond = texture2D(e_fond, u2).rgb;
  // ── absorption : le rouge part d'abord ; la vase boit tout
  vec3 abso = mix(mix(vec3(.36, .105, .085), vec3(.3, .07, .05), e_v.w), vec3(1.15, .8, 1.35), e_vase), corps = mix(mix(vec3(.014, .118, .118), vec3(.008, .1, .125), e_v.w), vec3(.052, .06, .022), e_vase);
  vec3 T = exp(-abso * min(e_eps, 60.)); e_T = dot(T, vec3(.333));
  corps *= mix(1.25, .72, smoothstep(.5, 9., e_haut)) * (1. + .18 * e_v.z * e_v.w); diffuseColor.rgb = corps * (1. - T); e_em = fond * T;
  // ── écume : dentelle contre la rive et les objets, vaguelettes qui viennent mourir au bord, rapides
  float d1 = texture2D(e_vagues, t_p.xz * .19 + s * .04 - w * .012).b, d2 = texture2D(e_vagues, t_p.xz * .083 + .5 + w * .009).b, dent = max(d1, d2 * .85);
  float bord = smoothstep(.15 + .5 * e_v.w, 0., e_vert) * (1. - .75 * e_vase), va = sin(e_haut * 2.6 + e_temps * .75 + 5. * texture2D(t_bruit, t_p.xz * .017).r), ligne = smoothstep(.8, .99, va) * smoothstep(1.9, .25, e_haut) * e_v.w * (1. - e_vase) * (1. - rapide);
  e_ecume = max(e_ecume, smoothstep(0., .3, bord * mix(1., 1.3, e_v.w) + dent * .65 - .92)); e_ecume = max(e_ecume, ligne * smoothstep(.2, .7, dent)); float chute = 0.; if (penteEau > .07 && e_vit > .05) { // rapides et cascades : filets tressés qui tombent, creux d'eau verte entre eux, blancs sur les ressauts
    vec2 a = e_cour / e_vit, trav = vec2(-a.y, a.x); float x = dot(t_p.xz, trav), y = dot(t_p.xz, a) - t_p.y * .9; chute = smoothstep(.09, .5, penteEau); x += (texture2D(t_bruit, vec2(x, y) * .018).r - .5) * 3.;
    vec2 q1 = vec2(x * .021, y * .0042 - e_temps * .042), q2 = vec2(x * .057 + .3, y * .009 - e_temps * .075), q3 = vec2(x * .15 + .7, y * .02 - e_temps * .13), ex = vec2(.004, 0.);
    float f1 = texture2D(t_bruit, q1).r, f2 = texture2D(t_bruit, q2).r, f3 = texture2D(t_bruit, q3).r, f = f1 * .42 + f2 * .36 + f3 * .22, fd = texture2D(t_bruit, q1 + ex).r * .42 + texture2D(t_bruit, q2 + ex * 2.).r * .36 + texture2D(t_bruit, q3 + ex * 3.).r * .22;
    float ressaut = fract(t_p.y * .21 + f1 * .8 + texture2D(t_bruit, t_p.xz * .013).r * 2.); ressaut = smoothstep(.55, 1., ressaut) * smoothstep(1., .93, ressaut);
    e_ecume = max(e_ecume * (1. - chute), chute * smoothstep(.5, .74, f + .2 * ressaut + .1 * (1. - smoothstep(.5, 3., e_bout + e_haut)))); e_g = normalize(e_g + vec3(trav.x, 0., trav.y) * (f - fd) * 9. * chute);
  }
  e_ecume = max(e_ecume, e_v.w * smoothstep(1.15, 1.9, e_v.z) * smoothstep(.45, .9, dent) * e_vent.z); e_ecume = clamp(e_ecume * smoothstep(0., .035, e_eps), 0., 1.) * mix(1., .55, e_lisse);
  // lentilles d'eau du marais
  float len = e_vase * smoothstep(.54, .6, texture2D(t_bruit, t_p.xz * .021 + e_temps * .0006).r + .16 * (dent - .4)) * smoothstep(.02, .2, e_vert); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .098, .022) * (.7 + .8 * d1), len * .85); e_em *= 1. - len * .85;
  e_ecume *= mix(.66, .88, max(e_v.w, rapide)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.38, .52, .56), vec3(.76, .8, .8), smoothstep(.25, .8, mix(max(dent, e_ecume - .3), e_ecume, chute))), e_ecume); e_em *= 1. - e_ecume; e_rug = mix(e_rug, .8, max(e_ecume, len * .8)); e_g = normalize(mix(e_g, vec3(0., 1., 0.), len * .7)); e_miroite = normalize(vec3(e_g.x * .3, 1., e_g.z * .3));   // un miroir lit une vague adoucie : pas de mouchetis
  // la rive : l'eau devient transparente au ras du sol, sans trait
  float mince = smoothstep(0., .07, e_eps) * smoothstep(4.5, 1.5, e_bout + dent) * mix(1., smoothstep(.02, .3, e_haut / (1. + penteEau) + (dent - .5) * .3), smoothstep(.06, .2, penteEau)); diffuseColor.rgb *= mince; e_em = mix(texture2D(e_fond, e_uv).rgb, e_em, mince); e_T = mince;
}
`;

/** Reflet : carte du ciel partout, image en miroir là où le plan calculé correspond. */
const REFLET = /* glsl */`
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  vec3 e_n = (viewMatrix * vec4(e_miroite, 0.)).xyz; radiance += getIBLRadiance(geometryViewDir, e_n, material.roughness) * step(e_feu, .5);
  float e_m = e_plan.y * smoothstep(.6, .25, abs(e_v.x - e_plan.x)) * step(e_feu, .5);
  if (e_pas > 0. && e_m < .99 && e_feu < .5 && e_ecume < .9) { vec4 r = e_reflet(r_vue, (viewMatrix * vec4(reflect(e_reg, e_miroite), 0.)).xyz); radiance = mix(radiance, r.rgb, r.a); }
  if (e_m > .01) { vec4 q = e_miroirMat * vec4(t_p.x, e_plan.x, t_p.z, 1.); vec2 u = q.xy / q.w + e_g.xz * vec2(.06, .1) * mix(1., .45, e_lisse); u = clamp(u, .002, .998); radiance = mix(radiance, texture2D(e_miroir, u).rgb, e_m); }
}
#endif
`;

export interface Eau extends ViewSystem {
  /** onde à la surface (pas dans l'eau, sort, projectile) ; force 0..1 */
  onde(x: number, z: number, force: number): void;
}

export function creerEau(terrain: Terrain): Eau {
  let ctx: ViewCtx, mesh: THREE.Mesh, geom: THREE.InstancedBufferGeometry, sel: Selection, frais = false, enReflet = false, temps = 0, iOnde = 0, prochaine = 0, reflets = true, vue = -9;
  let demande: 0 | 1 | 2 = 0;             // requête d'occlusion de la nappe : libre, ouverte, en attente de réponse
  const cibleFond = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: false }), miroir = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cam2 = new THREE.PerspectiveCamera(), P = new THREE.Vector4(), Q = new THREE.Vector4(), rot = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 1), plan3 = new THREE.Plane(), nv = new THREE.Vector3(0, 1, 0), pt = new THREE.Vector3(), calme = { y: 0, d: Infinity }, taille = new THREE.Vector2();
  cam2.matrixAutoUpdate = cam2.matrixWorldAutoUpdate = false; cam2.layers.enable(REFLET_SEUL);
  const v = (value: any): THREE.IUniform => ({ value });
  const u = {
    e_vagues: v(null), e_lave: v(null), e_fond: v(cibleFond.texture), e_prof: v(null), e_miroir: v(miroir.texture), e_ecran: v(new THREE.Vector4()), e_plan: v(new THREE.Vector4(0, 0, 0, 0)), e_miroirMat: v(new THREE.Matrix4()), e_pas: v(14),
    e_pluie: terrain.sol.t_pluie, e_ondes: v(Array.from({ length: ONDES }, () => new THREE.Vector4(0, 0, -99, 0))),
  };
  const gl = (r: THREE.WebGLRenderer, rt: THREE.WebGLRenderTarget) => (r as any).properties.get(rt).__webglFramebuffer as WebGLFramebuffer;

  /** copie l'image et la profondeur des objets opaques, déjà dessinés */
  const copierFond = (r: THREE.WebGLRenderer) => {
    const src = r.getRenderTarget(); if (!src || !src.depthTexture) return;
    if (cibleFond.width !== src.width || cibleFond.height !== src.height) {
      cibleFond.dispose(); cibleFond.depthTexture?.dispose(); cibleFond.depthTexture = new THREE.DepthTexture(src.width, src.height, src.depthTexture.type); cibleFond.setSize(src.width, src.height); r.initRenderTarget(cibleFond);
    }
    const g = r.getContext() as WebGL2RenderingContext, w = src.width, h = src.height;
    r.state.bindFramebuffer(g.READ_FRAMEBUFFER, gl(r, src)); r.state.bindFramebuffer(g.DRAW_FRAMEBUFFER, gl(r, cibleFond));
    g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST);
    r.state.bindFramebuffer(g.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); r.setRenderTarget(src);
    u.e_prof.value = cibleFond.depthTexture; const e = ctx.camera.projectionMatrix.elements; u.e_ecran.value.set(1 / w, 1 / h, e[10], e[14]);
  };

  /** la scène vue depuis l'autre côté du plan d'eau, à demi-résolution */
  const refleter = (r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) => {
    const p = u.e_plan.value as THREE.Vector4; if (p.y < 0.01) return;
    const src = r.getRenderTarget(); if (src) taille.set(src.width, src.height); else r.getDrawingBufferSize(taille);
    const w = Math.max(16, taille.x >> 1), h = Math.max(16, taille.y >> 1); if (miroir.width !== w || miroir.height !== h) miroir.setSize(w, h);
    // caméra en miroir : même base, y inversé, puis axe vertical retourné pour garder le sens des triangles
    const e = cam.matrixWorld.elements, m = cam2.matrixWorld.elements, y = p.x;
    for (const o of [0, 8]) { m[o] = e[o]; m[o + 1] = -e[o + 1]; m[o + 2] = e[o + 2]; m[o + 3] = 0; }
    m[4] = -e[4]; m[5] = e[5]; m[6] = -e[6]; m[7] = 0; m[12] = e[12]; m[13] = 2 * y - e[13]; m[14] = e[14]; m[15] = 1;
    cam2.matrixWorldInverse.copy(cam2.matrixWorld).invert(); cam2.near = cam.near; cam2.far = cam.far; (cam2 as any)._reversedDepth = cam.reversedDepth; cam2.coordinateSystem = cam.coordinateSystem;
    cam2.position.setFromMatrixPosition(cam2.matrixWorld);
    const pm = cam2.projectionMatrix.copy(cam.projectionMatrix), pe = pm.elements; pe[9] *= -1;
    // plan proche oblique : rien de ce qui est sous l'eau n'entre dans l'image
    plan3.setFromNormalAndCoplanarPoint(nv, pt.set(0, y - 0.06, 0)).applyMatrix4(cam2.matrixWorldInverse); P.set(plan3.normal.x, plan3.normal.y, plan3.normal.z, plan3.constant);
    const inv = cam.reversedDepth; Q.set((Math.sign(P.x) + pe[8]) / pe[0], (Math.sign(P.y) + pe[9]) / pe[5], -1, inv ? (0 + pe[10]) / pe[14] : (1 + pe[10]) / pe[14]);   // coin opposé, au plan lointain
    (u.e_miroirMat.value as THREE.Matrix4).multiplyMatrices(rot, pm).multiply(cam2.matrixWorldInverse);
    const a = (inv ? 1 : 2) * (-Q.z) / P.dot(Q);
    pe[2] = (inv ? -a * P.x : a * P.x); pe[6] = (inv ? -a * P.y : a * P.y); pe[10] = inv ? -1 - a * P.z : a * P.z + 1; pe[14] = inv ? -a * P.w : a * P.w;
    cam2.projectionMatrixInverse.copy(pm).invert();
    terrain.pourReflet(cam2, y);
    enReflet = true; mesh.visible = false; r.setRenderTarget(miroir); r.state.buffers.depth.setMask(true); r.clear(); r.render(scene, cam2); mesh.visible = true; enReflet = false; r.setRenderTarget(src);
  };

  const t: Eau = {
    name: 'eau',
    onde(x, z, force) { (u.e_ondes.value as THREE.Vector4[])[iOnde].set(x, z, ctx.shared.uTime.value, force); iOnde = (iOnde + 1) % ONDES; },
    async init(c) {
      ctx = c; const s: SharedUniforms = c.shared, rel = terrain.relief;
      const lire = async (f: string) => { const x = await c.assets.texture('sols/' + f, { srgb: false, repeat: true }); return x; };
      [u.e_vagues.value, u.e_lave.value] = await Promise.all([lire('eau.webp'), lire('lave.webp')]);
      sel = new Selection(new Bornes(rel.eaux.visible, Math.sqrt(rel.eaux.visible.length), [-0.5, 0.5]), 4096, 1); geom = geometrieCarreaux(sel);
      const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: true });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, rel.uniforms, u, { e_temps: s.uTime, e_vent: s.uWind, e_joueur: s.uPlayer, e_nuit: s.uNight });
        sh.vertexShader = enRelief(sh.vertexShader, SOMMET, SOMMET_PARS);
        sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', PARS).replace('#include <map_fragment>', CORPS)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = e_rug;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(e_g, 0.)).xyz);')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = e_em;').replace('#include <lights_fragment_maps>', REFLET)
          .replace('#include <aomap_fragment>', 'if (e_feu < .5) { reflectedLight.directSpecular *= e_T; reflectedLight.indirectSpecular *= e_T; }');
      };
      m.customProgramCacheKey = () => 'eau'; c.prepare(m);
      mesh = new THREE.Mesh(geom, m); mesh.name = 'eau'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1000;    // premier des transparents
      mesh.layers.set(SANS_REFLET);
      const avant = c.scene.onBeforeRender;
      c.scene.onBeforeRender = function (r, sc, cam, ...reste) {
        (avant as any).call(this, r, sc, cam, ...reste); if (cam !== (c.camera as THREE.Camera) || !mesh.visible) return;
        const o = terrain.oeil; sel.choisir(o.x, o.z, o.y, o.w, champ(cam)); envoyer(geom, sel); frais = true;
      };
      mesh.onBeforeRender = (r, _s, cam) => { if (!frais || enReflet || cam !== (c.camera as THREE.Camera) || !sel.n) return; frais = false; copierFond(r); if (!demande) { gl2.beginQuery(gl2.ANY_SAMPLES_PASSED_CONSERVATIVE, requete); demande = 1; } };
      mesh.onAfterRender = () => { if (demande === 1) { gl2.endQuery(gl2.ANY_SAMPLES_PASSED_CONSERVATIVE); demande = 2; } };
      // le miroir est rendu avant l'image, une image sur deux, et pas du tout quand la requête d'occlusion dit l'eau cachée (ville, colline)
      let tour = 0; const gl2 = c.renderer.getContext() as WebGL2RenderingContext, requete = gl2.createQuery()!;
      c.avantImage?.push(() => {
        if (demande === 2 && gl2.getQueryParameter(requete, gl2.QUERY_RESULT_AVAILABLE)) { demande = 0; if (gl2.getQueryParameter(requete, gl2.QUERY_RESULT)) vue = temps; }
        if (reflets && mesh.visible && sel.n && temps - vue < 0.6 && (tour ^= 1)) refleter(c.renderer, c.scene, c.camera);
      });
      t.setQuality!(c.quality); c.scene.add(mesh);
    },
    update(dt, sim) {
      temps = ctx.shared.uTime.value; const e = ctx.camera.position, p = u.e_plan.value as THREE.Vector4, w = ctx.world;
      // plan d'eau reflété : le plus proche ; on ne change de plan qu'une fois l'ancien effacé
      terrain.relief.eaux.calme(e.x, e.z, calme);
      const veut = reflets && temps - vue < 0.6 && calme.d < 430 && e.y > calme.y + 0.1 && e.y < calme.y + 260, meme = Math.abs(calme.y - p.x) < 0.05;
      if (veut && !meme && p.y <= 0.01) p.x = calme.y;
      p.y = temps - vue < 0.6 ? THREE.MathUtils.clamp(p.y + (veut && meme ? 1 : -1) * Math.min(dt, 0.05) * 2.5, 0, 1) : 0;
      // ondes : le joueur et les acteurs proches qui bougent dans l'eau
      if (temps > prochaine) {
        prochaine = temps + 0.16;
        for (const a of sim.actors.values()) {
          const dx = a.pos.x - e.x, dz = a.pos.z - e.z; if (a.dead || dx * dx + dz * dz > 900) continue;
          const n = w.waterAt(a.pos.x, a.pos.z); if (a.pos.y > n || a.pos.y < n - 3) continue;
          const vit = Math.hypot(a.pos.x - a.prev.x, a.pos.z - a.prev.z) * 60; if (vit > 0.4 || ((temps * 6 + a.id) | 0) % 6 === 0) t.onde(a.pos.x, a.pos.z, Math.min(1, 0.3 + vit * 0.1));
        }
      }
    },
    onEvent(e, sim) {   // ce qui tombe dans l'eau
      const p = e.t === 'projectile_fin' || e.t === 'mort' ? e.pos : e.t === 'atterrit' ? sim.actors.get(e.id)?.pos : null; if (!p || !mesh.visible) return;
      const n = ctx.world.waterAt(p.x, p.z); if (p.y < n + 0.5 && p.y > n - 3) t.onde(p.x, p.z, 1);
    },
    enter(lieu) { mesh.visible = lieu === 'monde'; },
    setQuality(q: Quality) { reflets = q.reflections; u.e_pas.value = PAS_REFLET[q.level]; if (!reflets) miroir.setSize(1, 1); },
  };
  return t;
}
