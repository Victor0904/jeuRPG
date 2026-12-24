// Les deux matériaux du décor. Une seule géométrie d'attributs, deux façons de poser : instances (D_INSTANCE) ou maillages fusionnés en repère monde.
//   a_normale.w = part de teinte ; a_couleur = racine de la couleur, a = occlusion ; _mat = couche, balancement, genre, phase
//   a_lieu = x, y, z, échelle ; a_sens = cos, sin du lacet, distance d'apparition, de disparition ; a_teinte.w = souplesse ; a_couvre = ce qui se pose dessus
// Genres : 0 solide · 1 feuillage d'arbre · 2 plante · 3 vitre · 4 lueur · 5 tissu · 6 lanterne · 7 rocher (grès au désert) · 8 portail · 9 glace, eau · 10 flamme · 11 eau qui coule · 12 signe lumineux gravé
import * as THREE from 'three';
import type { SharedUniforms, ViewCtx } from '../types';

export interface Matieres {
  solide: THREE.MeshStandardMaterial; solideFusion: THREE.MeshStandardMaterial; feuillage: THREE.MeshLambertMaterial; feuillageFusion: THREE.MeshLambertMaterial;
  /** profondeurs pour les ombres portées, à poser en customDepthMaterial */
  ombre: Record<'s' | 'n' | 'sf' | 'nf', THREE.MeshDepthMaterial>;
  textures: { couleur: THREE.Texture; donnees: THREE.Texture; feuilles: THREE.Texture };
}

/** Vent commun à tout le décor : grandes rafales qui traversent le paysage, puis frémissement. */
export const GLSL_VENT = /* glsl */`
uniform float d_temps; uniform vec3 d_vent, d_joueur;
float d_rafale(vec2 p) { float a = dot(p, d_vent.xy), c = dot(p, vec2(-d_vent.y, d_vent.x)); return .5 + .5 * sin(a * .055 - d_temps * (.7 + 1.5 * d_vent.z) + 1.7 * sin(c * .031 + a * .013 + d_temps * .11)) * (.75 + .25 * sin(c * .09 - d_temps * .5)); }
/** m = point du monde, h = hauteur au-dessus du pied, bal = balancement 0..1, ph = phase 0..1 */
vec3 d_souffle(vec3 m, float h, float bal, int genre, float ph, float souple) {
  float f = d_vent.z; vec2 dir = d_vent.xy; if (souple <= 0. && bal <= 0.) return m;
  float g = d_rafale(m.xz);
  if (souple > 0.) { float b = min(h * h * .0032, h * .055) * souple * (.15 + f) * (.3 + 1.2 * g + .22 * sin(d_temps * 1.5 + m.x * .11)); m.xz += dir * b; m.y -= b * b * .5 / max(h, .3); }
  if (genre == 1) { vec3 q = m * vec3(1.3, 1.7, 1.5) + d_temps * (1.6 + 3.6 * f) + ph * 6.28; m += vec3(sin(q.x + q.y), .7 * sin(q.y * 1.3 + q.z), sin(q.z + q.x * 1.1)) * bal * (.012 + .075 * f * (.4 + g)); }
  else if (genre == 2) {
    m.xz += dir * bal * (.05 + .30 * f) * (.2 + g) * min(h, 1.4) + vec2(sin(d_temps * (2.1 + 2. * f) + ph * 6.28 + m.x), cos(d_temps * 1.9 + ph * 6.28 + m.z)) * bal * (.01 + .03 * f);
    vec2 d = m.xz - d_joueur.xz; float l = length(d), p = (1. - smoothstep(.2, 1.1, l)) * step(abs(m.y - d_joueur.y - .8), 1.8) * bal; m.xz += d / max(l, .08) * p * min(h, 1.2) * .7; m.y -= p * h * .55;
  } else if (genre == 5) { float w = bal * bal; vec2 c = vec2(-dir.y, dir.x);
    m.xz += (dir * (f * .45 * (.4 + g) + sin(d_temps * (2.2 + 3. * f) + m.y * 3.6 + m.x * 1.3) * (.03 + .13 * f)) + c * sin(d_temps * (1.7 + 2.4 * f) + m.y * 2.9 + 1.3) * (.02 + .08 * f)) * w; m.y += w * f * f * .25 * g; }
  return m;
}`;

const PARS_V = /* glsl */`
#define ROCHERS 15
#define ROCHE 19
attribute vec4 a_normale, a_couleur, _mat, a_teinte, a_couvre;
#ifdef D_INSTANCE
attribute vec4 a_lieu, a_sens;
#endif
${GLSL_VENT}
flat varying ivec2 v_mat; varying vec2 v_uv; varying vec4 v_col, v_tp, v_couvre; varying vec3 v_fondu;
`;
/** position (monde) et normale du sommet ; coupe l'instance hors de ses distances */
const CORPS_V = /* glsl */`
int d_genre = int(_mat.z + .5); float d_souple = 0., d_h = 1.; vec3 transformed;
#ifdef D_INSTANCE
  { vec3 p = position * a_lieu.w; d_h = max(p.y, 0.); p.xz = vec2(a_sens.x * p.x + a_sens.y * p.z, a_sens.x * p.z - a_sens.y * p.x); transformed = a_lieu.xyz + p; d_souple = a_teinte.w; }
#else
  transformed = (modelMatrix * vec4(position, 1.)).xyz; if (d_genre == 2) d_h = _mat.y / 255.;
#endif
transformed = d_souffle(transformed, d_h, _mat.y / 255., d_genre, _mat.w / 255., d_souple);`;
const CORPS_COULEUR = /* glsl */`
vec3 d_n = a_normale.xyz;
#ifdef D_INSTANCE
  d_n.xz = vec2(a_sens.x * d_n.x + a_sens.y * d_n.z, a_sens.x * d_n.z - a_sens.y * d_n.x);
  { float d = distance(d_oeil, a_lieu.xyz); v_fondu = vec3(clamp((d - a_sens.z) / max(a_sens.z * .12, .001), 0., 1.), clamp((d - a_sens.w) / max(a_sens.w * .12, .001), 0., 1.), fract(dot(a_lieu.xz, vec2(.37, .71)))); }
#else
  d_n = mat3(modelMatrix) * d_n; { vec3 q = modelMatrix[3].xyz; if (modelMatrix[2][3] > 0.) { int i = int(a_teinte.w * 255. + .5); q.xz += (vec2(i & 3, i >> 2) - 1.5) * 48.; } float d = distance(d_oeil, q), e = modelMatrix[0][3], o = modelMatrix[1][3]; v_fondu = vec3(e > 0. ? clamp((d - e) / (e * .12), 0., 1.) : 1., o > 0. ? clamp((d - o) / (o * .12), 0., 1.) : 0., fract(dot(floor(position.xz * .25), vec2(.37, .71)))); }
#endif
v_mat = ivec2(int(_mat.x + .5), d_genre); v_uv = uv; v_tp = vec4(mix(vec3(1.), a_teinte.rgb, a_normale.w), _mat.w / 255.); v_col = vec4(a_couleur.rgb * a_couleur.rgb, a_couleur.a); v_couvre = a_couvre;
if (d_genre == 7 && a_couvre.r > .8 && a_couvre.b < .6) { if (v_mat.x == ROCHERS) v_mat.x++; else if (v_mat.x == ROCHE) v_tp.rgb *= vec3(1.18, .88, .60); }   // au désert : version sable (couche voisine) ou roche chaude
vec3 objectNormal = d_n;`;
const PARS_F = /* glsl */`
precision highp sampler2DArray;
flat varying ivec2 v_mat; varying vec2 v_uv; varying vec4 v_col, v_tp, v_couvre; varying vec3 v_fondu;
uniform float d_temps, d_nuit;
float d_tramage() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }
float d_h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float d_bruit(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(d_h2(i), d_h2(i + vec2(1., 0.)), f.x), mix(d_h2(i + vec2(0., 1.)), d_h2(i + 1.), f.x), f.y); }
`;
const FONDU = /* glsl */`if (v_fondu.x < 1. || v_fondu.y > 0.) { float t = d_tramage(); if (t >= v_fondu.x || t < v_fondu.y) discard; }`;

const SOMMET = (vs: string) => vs.replace('#include <common>', `#include <common>\nuniform vec3 d_oeil;\n${PARS_V}`)
  .replace('#include <beginnormal_vertex>', `${CORPS_V}\n${CORPS_COULEUR}`).replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.)).xyz;')
  .replace('#include <begin_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;');

type Tex = { couleur: THREE.Texture; donnees: THREE.Texture; feuilles: THREE.Texture };
/** position de la caméra principale : les niveaux de détail restent les mêmes dans un reflet */
export const oeil = new THREE.Vector3();
export function creerMatieres(ctx: ViewCtx, t: Tex): Matieres {
  const s: SharedUniforms = ctx.shared, u = { d_temps: s.uTime, d_vent: s.uWind, d_joueur: s.uPlayer, d_nuit: s.uNight, d_oeil: { value: oeil }, d_couleur: { value: t.couleur }, d_donnees: { value: t.donnees }, d_feuilles: { value: t.feuilles } };
  const solide = (inst: boolean) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.FrontSide }); if (inst) m.defines = { ...m.defines, D_INSTANCE: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u); sh.vertexShader = SOMMET(sh.vertexShader);
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `${PARS_F}uniform sampler2DArray d_couleur, d_donnees;`)
        .replace('#include <map_fragment>', /* glsl */`${FONDU}
  vec3 d_uvw = vec3(v_uv, float(v_mat.x)); vec4 d_d = texture(d_donnees, d_uvw); vec3 d_brut = texture(d_couleur, d_uvw).rgb, d_c = d_brut * v_col.rgb * v_tp.rgb; int d_g = v_mat.y; float d_ao = v_col.a; vec3 d_lum = vec3(0.);
  if (d_g > 2) {
    if (d_g == 3) { float allume = step(.36, fract(v_tp.w * 7.31)); d_c = min(v_col.rgb, vec3(.10, .125, .15)); d_lum = vec3(1., .43, .11) * allume * d_nuit * 1.25 * (.62 + .38 * d_bruit(v_uv * 9.)); }
    else if (d_g == 4 || d_g == 12) { if (v_mat.x == 27) d_c = mix(d_c, v_col.rgb, .6); float sat = max(d_c.r, max(d_c.g, d_c.b)); sat = (sat - min(d_c.r, min(d_c.g, d_c.b))) / max(sat, .02); if (d_g == 12 && sat < .30) discard; d_lum = d_c * smoothstep(.45, .85, sat) * (2.4 + .7 * sin(d_temps * 1.3 + v_tp.w * 6.28)) * mix(.26, 1., d_nuit); }
    else if (d_g == 6) { d_lum = d_c * vec3(1.5, 1.2, .9) * (.10 + 3.4 * d_nuit) * (.93 + .07 * sin(d_temps * 9. + v_tp.w * 40.) * sin(d_temps * 5.3)); }
    else if (d_g == 8) { float r = length(v_uv), a = 3.4 * (1. - r) + d_temps * .30, ca = cos(a), sa = sin(a); vec2 p = mat2(ca, sa, -sa, ca) * v_uv; float b = d_bruit(p * 3.1 + 7.) * .5 + d_bruit(p * 7.3 - d_temps * .25 + 3.) * .32 + d_bruit(p * 15. + d_temps * .4) * .18; float f = smoothstep(.38, .68, b);
      d_c = vec3(.01, .03, .035); d_lum = mix(vec3(.02, .10, .11), v_tp.rgb * v_col.rgb * 1.3, f * smoothstep(.1, .9, r)) + vec3(1.5, 1.05, .5) * pow(max(0., 1. - r * 1.7), 3.) * (.7 + .3 * b) + v_col.rgb * pow(r, 9.) * 1.6; }
    else if (d_g == 9) { d_lum = d_c * vec3(.10, .15, .20) * (1. - .6 * d_nuit); }
  }
  diffuseColor.rgb = d_c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = d_g == 3 ? .1 : d_g == 9 ? .12 : clamp(d_d.r, .08, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = d_d.b * .6;')
        .replace('#include <normal_fragment_maps>', /* glsl */`{
  // relief peint : repère tangent tiré des dérivées, sans attribut
  vec2 d_xy = vec2(d_d.a, d_d.g) * 2. - 1.; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(v_uv), s1 = dFdy(v_uv);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float det = max(dot(T, T), dot(B, B)), e = det == 0. ? 0. : inversesqrt(det);
  if (d_g != 3) normal = normalize(T * d_xy.x * e * 1.25 - B * d_xy.y * e * 1.25 + normal);
  // mousse, sable, neige ou cendre : sur les faces hautes, d'abord dans les creux peints
  float force = v_couvre.a * (d_g == 7 ? 1. : d_g != 0 ? 0. : v_couvre.b > .85 && (v_mat.x == 6 || v_mat.x == 0) ? .92 : v_mat.x > 17 && v_mat.x < 24 || v_mat.x > 2 && v_mat.x < 6 ? .72 : v_mat.x > 11 && v_mat.x < 15 ? .6 : .34);
  if (force > .01) {
    float haut = (normal * mat3(viewMatrix)).y, l = dot(d_brut, vec3(.3, .6, .1)), b = d_bruit(r_monde.xz * 1.7 + r_monde.y) * .6 + d_bruit(r_monde.xz * 6.1) * .4;
    float k = smoothstep(0., .30, haut + (b - .5) * .75 - l * .35 - mix(1.25, .22, force));
    diffuseColor.rgb = mix(diffuseColor.rgb, v_couvre.rgb * v_couvre.rgb * (.72 + .55 * b), k * .93); roughnessFactor = mix(roughnessFactor, .95, k); metalnessFactor *= 1. - k; normal = normalize(mix(normal, nonPerturbedNormal, k * .55));
  }
}`)
        .replace('#include <emissivemap_fragment>', 'if (d_g == 4) d_lum *= .22 + .95 * pow(1. - abs(normal.z), 1.5) + .5 * max(0., (normal * mat3(viewMatrix)).y) + (v_mat.x == 27 || v_mat.x == 21 ? .55 * fract(dot(floor(normal * mat3(viewMatrix) * 9.), vec3(.37, .71, .53))) : 0.); totalEmissiveRadiance += d_lum;') // les facettes d'un cristal restent lisibles
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= d_ao; reflectedLight.indirectSpecular *= d_ao * d_ao; reflectedLight.directDiffuse *= .45 + .55 * d_ao;');
    };
    m.customProgramCacheKey = () => 'decor-s' + inst; return ctx.prepare(m, { wet: true, snow: true });
  };
  const feuillage = (inst: boolean) => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 }); if (inst) m.defines = { ...m.defines, D_INSTANCE: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u); sh.vertexShader = SOMMET(sh.vertexShader);
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `${PARS_F}uniform sampler2DArray d_feuilles;`)
        .replace('#include <map_fragment>', /* glsl */`${FONDU}
  int d_g = v_mat.y; vec4 d_t; vec3 d_lum = vec3(0.);
  if (d_g == 10) { // flamme : langues qui montent, cœur clair
    vec2 p = vec2(v_uv.x, 1. - v_uv.y); float y = p.y, t = d_temps + v_tp.w * 9., x = (p.x - .5) * 2., n = d_bruit(vec2(x * 2.1 + t * .3, y * 3. - t * 3.1)) * .6 + d_bruit(vec2(x * 5., y * 6.5 - t * 5.2)) * .4;
    x += (n - .5) * y * 1.9 + sin(t * 3.1 + y * 4.) * .10 * y; float w = .62 * pow(1. - y, 1.25) * smoothstep(-.12, .22, y) * (1. + .5 * (n - .4)), k = 1. - abs(x) / max(w, .02); d_t = vec4(0., 0., 0., k > 0. && n * 1.15 > y * .85 - .05 ? 1. : 0.); d_lum = mix(vec3(1.9, .30, .035), vec3(3.2, 1.75, .55), smoothstep(.10, .75, k * (1.25 - y)));
  } else if (d_g == 11) { float b = 1. - v_uv.y, n = d_bruit(vec2(v_uv.x * 9., b * 3. - d_temps * 2.6)) * .5 + d_bruit(vec2(v_uv.x * 21., b * 6. - d_temps * 4.4)) * .5; d_t = vec4(v_col.rgb * (.55 + .6 * n), step(.42 + .16 * b, n)); }
  else {
    d_t = texture(d_feuilles, vec3(v_uv, float(v_mat.x))); d_t.rgb *= v_col.rgb * v_tp.rgb;
    // chaque touffe a son ton : plus jaune ou plus sombre que sa voisine
    if (d_g == 1) { float p = v_tp.w - .5; d_t.rgb *= vec3(1. + .34 * p, 1. + .12 * p, 1. - .20 * p) * (.90 + .22 * fract(v_tp.w * 5.7));
      if (v_couvre.b > .85) d_t.rgb = mix(d_t.rgb, v_couvre.rgb * v_couvre.rgb * .92, v_couvre.a * smoothstep(-.1, .75, normalize(vNormal * mat3(viewMatrix)).y + .5 * (d_t.g - .2)) * .85); }
  }
  diffuseColor = vec4(d_t.rgb, d_t.a); float d_ao = v_col.a;`)
        .replace('#include <alphatest_fragment>', 'if (diffuseColor.a < .4) discard; diffuseColor.a = 1.;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += d_lum;')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= d_ao; reflectedLight.directDiffuse *= .38 + .62 * d_ao;');
    };
    m.customProgramCacheKey = () => 'decor-n' + inst; return ctx.prepare(m, { wet: true, snow: true, wind: 'feuilles' });
  };
  const ombre = (inst: boolean, n: boolean) => {
    const m = new THREE.MeshDepthMaterial({ side: n ? THREE.DoubleSide : THREE.FrontSide }); if (inst) m.defines = { ...m.defines, D_INSTANCE: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PARS_V.replace(/flat varying.*\n/, n ? 'flat varying float v_c; varying vec2 v_uv;\n' : '')}`).replace('#include <begin_vertex>', `${CORPS_V}${n ? 'v_uv = uv; v_c = d_genre > 9 ? -1. : floor(_mat.x + .5);' : ''}`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;');
      if (n) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; flat varying float v_c; varying vec2 v_uv; uniform sampler2DArray d_feuilles;')
        .replace('#include <map_fragment>', 'if (v_c < 0. || textureLod(d_feuilles, vec3(v_uv, v_c), 2.).a < .4) discard;');
    };
    m.customProgramCacheKey = () => `decor-o${inst}${n}`; return m;
  };
  return { solide: solide(true), solideFusion: solide(false), feuillage: feuillage(true), feuillageFusion: feuillage(false), ombre: { s: ombre(true, false), n: ombre(true, true), sf: ombre(false, false), nf: ombre(false, true) }, textures: t };
}
