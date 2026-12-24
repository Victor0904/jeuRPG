// Matière du sol : neuf couches peintes mélangées par la hauteur, roche triplanaire sur les pentes, lave dans le basalte, pluie, neige, rivages.
import * as THREE from 'three';
import type { SharedUniforms } from '../types';
import { GLSL_CARREAU, GLSL_RELIEF, type Relief } from './relief';

export const MAX_PAVES = 24;
export interface SolUniforms { t_paves: { value: THREE.Vector3[] }; t_nbPaves: { value: number }; t_pluie: { value: number }; t_plan: { value: number } }

const PARS = /* glsl */`
precision highp sampler2DArray;
varying vec3 t_p;
${GLSL_RELIEF}
uniform sampler2DArray t_couleur, t_relief; uniform sampler2D t_normales, t_splatA, t_splatB, t_bruit;
uniform vec3 t_paves[${MAX_PAVES}]; uniform int t_nbPaves; uniform float t_mouille, t_neige, t_pluie, t_temps, t_nuit, t_plan;
// ordre des couches : herbe, automne, vase, sable, neige, basalte, roche, terre, pavé
const float T_ECH[9] = float[9](.24, .235, .19, .16, .13, .125, .115, .22, .25);        // tuiles par mètre
const float T_RUG[9] = float[9](.96, .92, .62, .95, .7, .78, .88, .96, .8);
const float T_BOSSE[9] = float[9](.5, .8, .95, .6, .7, 1.15, 1.25, .9, 1.1);
const float T_DUR[9] = float[9](6., 6.5, 6.5, 2.4, 4., 6.5, 6.5, 6., 9.);                 // netteté du mélange par la hauteur
const vec3 T_MOY[9] = vec3[9](vec3(.17, .264, .039), vec3(.198, .078, .014), vec3(.061, .048, .019), vec3(.615, .35, .117), vec3(.783, .836, .873), vec3(.095, .051, .033), vec3(.203, .166, .12), vec3(.245, .15, .065), vec3(.253, .21, .147));   // couleurs moyennes, affichées par tools/sols/sols.py

vec2 t_ronds(vec2 p, float t) { vec2 s = vec2(0.);
  for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 2.9 : 4.3) + float(k) * 7.7, i = floor(q), f = q - i; vec4 h = textureLod(t_bruit, (i + .5) / 256., 0.); float a = fract(t * (1.1 + .5 * h.a) + h.a * 7.); vec2 d = f - vec2(.3) - .4 * vec2(h.a, fract(h.a * 91.7)); float l = length(d); s += d / max(l, .01) * sin((l - a * .42) * 46.) * smoothstep(.1, 0., abs(l - a * .42)) * (1. - a); }
  return s; }
`;

const CORPS = /* glsl */`
#ifdef T_REFLET
  if (t_p.y < t_plan - .15) discard;
#endif
vec2 t_uv = clamp(t_p.xz / (2. * t_forme.x) + .5, 0., 1.);
vec4 t_n4 = texture2D(t_normales, t_uv); vec3 t_g = vec3(t_n4.x, sqrt(max(.02, 1. - dot(t_n4.xy, t_n4.xy))), t_n4.y);
vec3 t_dx = dFdx(t_p), t_dy = dFdy(t_p), t_nor = t_g, t_em = vec3(0.); float t_dist = length(t_p - cameraPosition), t_rug = 1., t_ao = 1., t_flaque = 0.;
{
  vec2 pr = mat2(.8, .6, -.6, .8) * t_p.xz; float m1 = texture2D(t_bruit, pr / 233.).r, m3 = texture2D(t_bruit, t_p.xz / 1130. + .61).r, m2 = texture2D(t_bruit, pr.yx / 61. + vec2(m1, m3) * 1.3).r, bosse = t_n4.a;
  // les frontières des biomes ondulent : pas de bord en escalier
  vec2 flou = (vec2(texture2D(t_bruit, t_p.xz / 21.).r, texture2D(t_bruit, t_p.zx / 21. + .5).r) - .5) * 3.4 / (2. * t_forme.x);
  vec4 A = texture2D(t_splatA, t_uv + flou), B = texture2D(t_splatB, t_uv + flou * .55), A3 = textureLod(t_splatA, t_uv, 3.), B3 = textureLod(t_splatB, t_uv, 3.);
  float bio = max(A3.x + A3.y + A3.z + A3.w + B3.x + B3.y, .01), gele = B3.x / bio, brule = B3.y / bio, aride = A3.w / bio, marais = A3.z / bio;
  float w[9]; float route = smoothstep(.32, .58, B.a + (m2 - .5) * .22 + (texture2D(t_bruit, t_p.xz / 37.).b - .5) * .55), pave = 0.;
  for (int i = 0; i < ${MAX_PAVES}; i++) { if (i >= t_nbPaves) break; vec3 q = t_paves[i]; pave = max(pave, smoothstep(q.z, q.z * .88, distance(t_p.xz, q.xy) + (m2 - .5) * 14.)); }
  float pente = 1. - t_g.y, seuil = mix(mix(.2, .3, aride), .3, gele) + (m2 - .5) * .1 + (bosse - .5) * -.12, roc = max(smoothstep(.3, .62, B.b + (m2 - .5) * .5), smoothstep(seuil, seuil + .13, pente)), reste = (1. - roc) * (1. - route);
  float reg = smoothstep(.5, .72, m2 * .6 + m1 * .4) * .8; w[0] = (A.x + A.y * reg) * reste; w[1] = A.y * (1. - reg) * reste; w[2] = A.z * reste; w[3] = A.w * reste; w[4] = B.x * reste; w[5] = B.y * reste; w[6] = roc; w[7] = route * (1. - pave) * (1. - roc); w[8] = route * pave * (1. - roc);
  // ── rivage : sable ou vase sous l'eau, bande humide au-dessus
  vec2 eau = t_eauLisse(t_p.xz); float prof = eau.y < 14. && eau.x > t_p.y - 2. ? t_nappe(eau.x, t_p.y, t_courant(t_p.xz)) - t_p.y : -99., mouille = t_mouille;
  if (prof > -1.4 && brule < .5) {
    float s = smoothstep(-.55 - m2 * .8, .2, prof); vec3 x = vec3(w[0], w[1], w[4]) * s; w[0] -= x.x; w[1] -= x.y; w[4] -= x.z; float t = x.x + x.y + x.z; float greve = smoothstep(-.42, -.12, prof + (m2 - .5) * .3); w[3] += t * (1. - marais) * greve; w[2] += t * marais; w[7] += t * (1. - marais) * (1. - greve);
    mouille = max(mouille, smoothstep(-.42 - m2 * .25, -.05, prof));
  }
  // ── neige fraîche : d'abord les creux du bruit, jamais sur les parois
  float frais = t_neige * (1. - brule) * smoothstep(.62, .9, t_g.y) * smoothstep(1.05 - t_neige * 1.1, 1.3 - t_neige * 1.1, m2 * .6 + texture2D(t_bruit, t_p.xz / 9.).r * .55) * step(prof, .02);
  if (frais > 0.) { for (int i = 0; i < 9; i++) w[i] *= 1. - frais * (i == 4 ? 0. : .97); w[4] += frais; }

  float loin = smoothstep(500., 60., t_dist); vec3 C = vec3(0.), dn = vec3(0.); float S = 0., H = 0., R = 0.;
  vec3 tRoc = (vec3(1.) * (A3.x + .15) + vec3(1.1, .95, .78) * A3.y + vec3(.72, .76, .6) * A3.z + vec3(1.75, .92, .52) * A3.w + vec3(.8, .92, 1.12) * B3.x + vec3(.4, .34, .34) * B3.y) / (bio + .15);
  #if defined(T_REFLET)
    for (int i = 0; i < 9; i++) { C += w[i] * T_MOY[i] * (i == 6 ? tRoc * (.7 + .6 * texture2D(t_bruit, vec2(t_p.x + t_p.z, t_p.y * 2.2) / 60.).r) : vec3(1.)); S += w[i]; }
    H = .5 * S; R = .95 * S;
  #else
    // deux échelles : le motif grossit avec la distance, une falaise reste lisible à 2 km ; deux tirages décalés par plages cassent la répétition
    float l = max(0., log(t_dist / 40.) * .64), n0 = floor(l), k = texture2D(t_bruit, t_p.xz / 87.).r * 8., a0 = floor(k + .5), e1 = pow(.21, n0), g = smoothstep(.62, 1., l - n0);
    #ifdef T_BASSE
      float m = 0.;
    #else
      float m = smoothstep(.34, .5, abs(k - a0)) * .5;                                       // moitié-moitié sur la frontière : aucune couture
    #endif
    vec4 tirage = vec4((1. - g) * (1. - m), (1. - g) * m, g * (1. - m), g * m); float a1 = a0 + sign(k - a0);
    vec3 tri = abs(t_g); tri = max(tri * tri * tri - .03, 0.); tri /= tri.x + tri.y + tri.z;
    if (prof > 8.) { C = vec3(.03, .05, .045); S = 1.; R = .9; H = .5; }                    // le fond est noyé : inutile de le peindre
    else for (int i = 0; i < 9; i++) if (w[i] > .02) {
      vec3 c = vec3(0.), r = vec3(0.), d = vec3(0.), pp = i == 6 ? tri : vec3(0., 1., 0.); float total = 0.; vec4 ti = i == 8 ? vec4(1., 0., 0., 0.) : i == 7 ? vec4(1. - m, m, 0., 0.) : tirage;
      for (int f = 0; f < 3; f++) if (pp[f] > .02) {                                        // projections : est-ouest, dessus, nord-sud
        vec2 p = f == 0 ? vec2(t_p.z, -t_p.y) : f == 1 ? t_p.xz : vec2(t_p.x, -t_p.y), dx = f == 0 ? vec2(t_dx.z, -t_dx.y) : f == 1 ? t_dx.xz : vec2(t_dx.x, -t_dx.y), dy = f == 0 ? vec2(t_dy.z, -t_dy.y) : f == 1 ? t_dy.xz : vec2(t_dy.x, -t_dy.y);
        for (int j = 0; j < 4; j++) if (ti[j] > .008) {
          float e = T_ECH[i] * (i > 6 ? 1. : j > 1 ? e1 * .21 : e1); vec3 u = vec3(p * e + (i == 8 ? vec2(0.) : sin(vec2(3., 7.) * (((j & 1) == 0 ? a0 : a1) + (i > 6 ? 0. : 3. * (n0 + float(j >> 1)))) + float(i) * 5.1)), i), rr = textureGrad(t_relief, u, dx * e, dy * e).rgb;
          float po = pp[f] * ti[j] * exp2(rr.b * 3.); c += textureGrad(t_couleur, u, dx * e, dy * e).rgb * po; r += rr * po; total += po; vec2 n = (rr.xy - .5) * po; d += f == 0 ? vec3(0., -n.y, n.x) : f == 1 ? vec3(n.x, 0., n.y) : vec3(n.x, -n.y, 0.);
        }
      }
      c /= total; r /= total; d /= total;
      if (i == 6) {
        // les mêmes strates, bien plus grandes, par-dessus : une paroi garde de grandes formes de près ; et bien plus petites au contact
        float g2 = e1 * T_ECH[6] * .17; vec2 a = (tri.x > tri.z ? vec2(t_p.z, -t_p.y) : vec2(t_p.x, -t_p.y)) * g2, ax = (tri.x > tri.z ? vec2(t_dx.z, -t_dx.y) : vec2(t_dx.x, -t_dx.y)) * g2, ay = (tri.x > tri.z ? vec2(t_dy.z, -t_dy.y) : vec2(t_dy.x, -t_dy.y)) * g2;
        c *= mix(vec3(1.), textureGrad(t_couleur, vec3(a, 6.), ax, ay).rgb / T_MOY[6], .6 * (1. - tri.y));
        float pres = smoothstep(16., 5., t_dist);
        if (pres > 0.) { vec2 b = a * 25., bx = ax * 25., by = ay * 25.; vec3 n = textureGrad(t_relief, vec3(b, 6.), bx, by).rgb; c *= mix(vec3(1.), textureGrad(t_couleur, vec3(b, 6.), bx, by).rgb / T_MOY[6], .55 * pres); d += (tri.x > tri.z ? vec3(0., .5 - n.y, n.x - .5) : vec3(n.x - .5, .5 - n.y, 0.)) * pres * .7; }
        float st = texture2D(t_bruit, vec2((t_p.x + t_p.z) / 700., t_p.y / 46. + m2 * .22)).r; c *= mix(vec3(1.), mix(vec3(.62, .6, .64), mix(vec3(1.22, 1.18, 1.1), vec3(1.5, 1.22, .95), aride), smoothstep(.3, .7, st)), .85 * (1. - tri.y));   // bancs de roche
        c *= tRoc; float haut = normalize(t_g + d * mix(.8, 1.8, loin)).y;
        // corniches : neige sur les Cimes, mousse dans les terres vertes, cendre sur l'Obsidienne
        float neige = max(gele, frais) * smoothstep(.5, .72, haut + (r.b - .5) * .25); c = mix(c, vec3(.74, .82, .9), neige * .95);
        c = mix(c, c * vec3(.62, .8, .34), (A3.x + A3.y * .6 + A3.z) / bio * smoothstep(.55, .85, haut) * smoothstep(.35, .7, m2) * .8);
      }
      if (i < 2) { // herbe : fraîche dans les creux, dorée sur les bosses et par grandes nappes
        float sec = clamp((m3 - .5) * 1.1 + (m1 - .5) * .7 + (bosse - .5) * 1.6 + .5, 0., 1.); c *= i == 0 ? mix(vec3(.78, .9, 1.1), vec3(1.3, 1.05, 1.05), sec) * mix(vec3(1.), vec3(1.45, .82, .7), A3.y / bio) : mix(vec3(.82, .95, 1.1), vec3(1.2, 1.08, .85), sec);
      } else if (i == 5) {
        float feu = max(0., c.r - 1.32 * c.b - .012), vie = smoothstep(.5, .7, m1 * .55 + m2 * .45); c = max(c - vec3(feu, feu * .4, feu * .06) * 1.02, vec3(.006));
        t_em += w[5] * (1. - route) * vie * feu * vec3(6.5, 1.75, .28) * (.8 + .35 * sin(t_temps * .9 + m2 * 21.)) * (1. - .55 * t_nuit);
      } else if (i == 3) { float p = (.3 + .7 * smoothstep(.3, .65, m1)) * (.35 + .65 * aride); c = mix(T_MOY[3], c, p); d *= p; // rides du vent par plages
      } else if (i == 4) { // neige : creux bleutés et vagues dures sculptées par le vent
        vec2 q = vec2(dot(t_p.xz, vec2(.8, .6)) / 90., dot(t_p.xz, vec2(-.6, .8)) / 34.) + m2 * .12; float a = texture2D(t_bruit, q).r, b = texture2D(t_bruit, q + vec2(0., .012)).r; d.xz += vec2(-.6, .8) * (a - b) * 2.6 * loin; c *= mix(vec3(.7, .8, .93), vec3(1.04, 1.02, 1.), smoothstep(.2, .62, a * .6 + m1 * .25 + bosse * .15));
      } else if (i > 6) c *= mix(vec3(1.), tRoc * vec3(.95, 1., 1.), .6);
      float b = w[i] * exp2(r.b * T_DUR[i]); C += c * b; dn += d * T_BOSSE[i] * b; H += r.b * b; R += T_RUG[i] * b; S += b;
    }
  #endif
  S = max(S, 1e-4); C /= S; dn /= S; H /= S; t_rug = R / S;
  // ── grandes variations de valeur, arêtes claires et creux sombres
  C *= (.8 + .4 * mix(m1, m2, .45)) * (1. + (bosse - .5) * .7);
  t_nor = normalize(t_g + dn * 2.1 * mix(.75, 1., loin));
  t_ao = mix(1., .5 + .5 * smoothstep(0., .55, H), .8) * (.3 + .7 * t_n4.b);
  C *= .55 + .45 * t_ao;
  // ── eau : porosité, puis flaques dans les creux du plat
  if (mouille > .004) {
    float plat = smoothstep(.965, .99, t_g.y), creux = m2 * .35 + texture2D(t_bruit, t_p.xz / 23.).r * .65 + (.5 - H) * .22 + .08 * route + .1 * marais - .14 * (w[0] + w[1]) - .3 * (w[4] + w[3] * .6 + w[5] * .3);
    t_flaque = t_mouille * plat * smoothstep(.86 - .28 * t_mouille, .9 - .28 * t_mouille, creux) * step(prof, .1);
    C *= mix(1., .56, mouille * (1. - .6 * w[4])) * mix(1., .55, t_flaque); t_rug = mix(mix(t_rug, t_rug * .5 + .02, mouille), .035, t_flaque);
    vec3 o = vec3(0.); float pres = 1. - smoothstep(16., 30., t_dist); if (t_pluie * pres > .01) o.xz = t_ronds(t_p.xz, t_temps) * t_pluie * pres * mix(.05, .26, t_flaque);
    t_nor = normalize(mix(t_nor, vec3(0., 1., 0.), t_flaque) + o); t_ao = mix(t_ao, 1., t_flaque * .7);
  }
  // ── au fond de l'eau : caustiques ; vue de loin, l'eau étroite est peinte ici (la nappe y serait plus fine qu'une maille)
  #ifndef T_REFLET
  if (prof > .03) {
    vec2 q = t_p.xz * .16; float t = t_temps * .035, ca = min(texture2D(t_bruit, q + vec2(t, t * .7)).g, texture2D(t_bruit, q * 1.27 - vec2(t * .8, -t)).g);
    C *= 1. + 1.5 * (1. - marais) * smoothstep(.38, .72, ca) * exp(-prof * .55) * smoothstep(.03, .5, prof);
    float nappe = smoothstep(420., 640., t_dist) * smoothstep(.15, .5, prof) * (1. - brule); C = mix(C, mix(vec3(.012, .035, .04), vec3(.03, .035, .015), marais), nappe); t_rug = mix(t_rug, .16, nappe); t_nor = normalize(mix(t_nor, vec3(0., 1., 0.), nappe));
  }
  #endif
  diffuseColor.rgb = C;
}
`;

const SOMMET = /* glsl */`
vec2 t_xz = t_carreau(); vec3 t_monde = vec3(t_xz.x, t_hauteur(t_xz), t_xz.y);
`;
/** Remplace la position du sommet d'un matériau standard par celle du relief (ou de l'eau). */
export const enRelief = (vs: string, corps = SOMMET, pars = '') => vs
  .replace('#include <common>', `#include <common>\nvarying vec3 t_p;\n${GLSL_RELIEF}${GLSL_CARREAU}${pars}`)
  .replace('#include <beginnormal_vertex>', `${corps}\nvec3 objectNormal = vec3(0., 1., 0.);`)
  .replace('#include <begin_vertex>', 'vec3 transformed = t_monde; t_p = t_monde;');

export function materiauSol(r: Relief, s: SharedUniforms, sol: SolUniforms, reflet = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (reflet) m.defines = { ...m.defines, T_REFLET: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, r.uniforms, sol, { t_mouille: s.uWet, t_neige: s.uSnow, t_temps: s.uTime, t_nuit: s.uNight });
    sh.vertexShader = enRelief(sh.vertexShader, SOMMET, 'uniform sampler2D t_normales;')
      .replace('vec3 objectNormal = vec3(0., 1., 0.);', 'vec2 t_nv = textureLod(t_normales, clamp(t_xz / (2. * t_forme.x) + .5, 0., 1.), 0.).xy; vec3 objectNormal = vec3(t_nv.x, sqrt(max(.02, 1. - dot(t_nv, t_nv))), t_nv.y);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', PARS)
      .replace('#include <map_fragment>', CORPS)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = t_rug;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(t_nor, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = t_em;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= t_ao; reflectedLight.indirectSpecular *= t_ao; reflectedLight.directDiffuse *= .7 + .3 * t_ao;');
  };
  m.customProgramCacheKey = () => (reflet ? 'sol-reflet' : 'sol');
  return m;
}

/** Profondeur pour les ombres portées du relief (et l'occlusion des lumières lointaines). */
export function materiauOmbre(r: Relief, oeil: THREE.IUniform): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, r.uniforms, { t_oeil: oeil });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_RELIEF}${GLSL_CARREAU}`).replace('#include <begin_vertex>', `${SOMMET} vec3 transformed = t_monde;`);
  };
  m.customProgramCacheKey = () => 'sol-ombre';
  return m;
}
