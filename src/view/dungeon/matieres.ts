// Matière unique des donjons : deux tableaux de textures (12 surfaces), occlusion et lumière cuites, brume au sol, objets qui s'effacent devant la caméra.
import * as THREE from 'three';
import type { ViewCtx } from '../types';
import { GARNITURES, type ThemeVue } from './themes';

export const MUR = 0, SOL = 1, SOL2 = 2, ROCHE = 3, TAILLE = 4, BOIS = 5, METAL = 6, ACCENT = 7;
const NB = 12, v4 = () => Array.from({ length: NB }, () => new THREE.Vector4());

/** Aucune variable « flat » ni attribut entier : ANGLE ajouterait un nuanceur de géométrie à chaque triangle et le compilerait au premier dessin.
 *  Attributs communs : aC (occlusion, usure, part teintable, lueur), aG (teinte ×100, surface ; octets normalisés). Décor : lumière par instance (iL, iD, iT). Murs et sols : aB, aL, aD. */
const VERT_PARS = /* glsl */`
attribute vec4 aC, aG; varying vec4 vC; varying vec3 vT; varying vec2 vS; varying vec2 vUvm; varying vec4 vL, vD; varying vec2 vH; varying vec3 vMonde;
#ifdef KIT
  attribute vec4 iL, iD, iT; varying vec4 vI;
#else
  attribute vec4 aB, aL, aD;
#endif`;
const VERT = /* glsl */`
vC = aC; vT = aG.rgb * 2.55; vUvm = uv; float dSurf = aG.a * 255.;
#ifdef KIT
  vS = vec2(dSurf); vL = iL; vI = iT; vT *= mix(vec3(1.), iT.rgb, aC.z);
  vD = iD;
  if (dSurf < 7.5) vUvm *= vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); // la matière garde son échelle quand l'objet est étiré
  #ifdef USE_INSTANCING
    vec4 dM_ = modelMatrix * instanceMatrix * vec4(transformed, 1.); vH = vec2(dM_.y - iL.a, 0.);
  #else
    vec4 dM_ = modelMatrix * vec4(transformed, 1.); vH = vec2(1., 0.);
  #endif
#else
  vS = vec2(dSurf, aB.x * 255.); vL = vec4(aL.rgb * aL.rgb * 8., 1.); vD = aD; vH = vec2(aB.z * 12., aB.y); vec4 dM_ = modelMatrix * vec4(transformed, 1.);
#endif
vMonde = dM_.xyz;`;
const FRAG_PARS = /* glsl */`
varying vec4 vC; varying vec3 vT; varying vec2 vS; varying vec2 vUvm; varying vec4 vL, vD; varying vec2 vH; varying vec3 vMonde;
#ifdef KIT
  varying vec4 vI; uniform vec3 dJoueur;
#endif
#ifdef KIT
  const float dLisse = .4;
#else
  const float dLisse = .1;
#endif
uniform mediump sampler2DArray dC, dN; uniform vec4 dS[${NB}], dT[${NB}], dE[${NB}], dBrume, dFond, dForme; uniform vec2 dRug[${NB}]; uniform float dTemps, dCaus;
float dH(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float dB(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dH(i), dH(i + vec2(1., 0.)), f.x), mix(dH(i + vec2(0., 1.)), dH(i + 1.), f.x), f.y); }
float dB2(vec2 p) { return dB(p) * .65 + dB(p * 2.3 + 7.) * .35; }
float dBayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.)); int k = q.x + q.y * 4; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[k]) + .5) / 16.; }`;
const FRAG_COULEUR = /* glsl */`
#ifdef KIT
{ // s'efface entre la caméra et le héros
  vec3 a = dJoueur + vec3(0., 1.1, 0.) - cameraPosition, b = vMonde - cameraPosition; float l = length(a), t = dot(b, a) / (l * l);
  float e = length(b - a * clamp(t, 0., 1.)), k = smoothstep(.75, 1.25, e) + smoothstep(.86, .95, t) + (1. - smoothstep(.1, .5, vMonde.y - dJoueur.y)) + smoothstep(16., 20., l);
  if (k < 1. && k < dBayer(gl_FragCoord.xy) * .9) discard;
}
#endif
int dA = int(vS.x + .5); vec2 dUv = vUvm * dS[dA].x; vec4 dc = texture(dC, vec3(dUv, float(dA))); vec3 dn = texture(dN, vec3(dUv, float(dA))).xyz; if (dA == 4) dc.rgb = mix(dc.rgb, textureLod(dC, vec3(dUv, 4.), 7.).rgb, dLisse); // pierre taillée : taches peintes adoucies
float dAO = vC.x, dHaut = dc.a, dMet = dT[dA].w, dRelief = dS[dA].y;
vec3 dEm = dE[dA].rgb * (dE[dA].w > .5 ? dc.rgb : vec3(pow(1. - smoothstep(.12, .52, dc.a), 2.)));
float dTeintee = 1.;
vec3 dCol = dc.rgb * dT[dA].rgb; vec2 dR = vec2(dn.z * dRug[dA].x + dRug[dA].y, 0.);
#ifdef KIT
  if (dA == 11 && dc.a < .35) discard;
  if (dA > 7) dHaut = .5;
  if (dA == 7 && vC.z > .5 && dot(abs(vI.rgb - 1.), vec3(1.)) > .01) dCol = vec3(dot(dc.rgb, vec3(.34, .5, .16))) * 1.25; // cristal teinté : la couleur vient de l'objet seul
  // pièce qui rayonne d'elle-même : sa propre couleur, pas celle du thème
  dCol = mix(dCol, dc.rgb * vec3(.95), step(.12, vC.w) * step(vS.x, 6.5)); dEm *= vC.w > 0. ? 1. : step(vS.x, 6.5); dEm *= vI.a;
  dEm += dCol * vT * vC.w * vC.w * 1.3 * vI.a;
  // arêtes usées plus claires, creux encrassés
  dCol *= mix(vec3(.62, .57, .55), vec3(1.), smoothstep(.15, .85, dAO)) * (1. + .5 * vC.y); dCol += vec3(.05, .042, .032) * vC.y * (1. - dMet); dR.x -= .16 * vC.y * dMet;
#else
  int dBi = int(vS.y + .5);
  if (vH.y > .003) {
    vec2 u2 = vMonde.y > -1e4 ? vUvm * dS[dBi].x + .37 : dUv; vec4 c2 = texture(dC, vec3(u2, float(dBi))); vec3 n2 = texture(dN, vec3(u2, float(dBi))).xyz;
    float k = clamp((vH.y * 2.2 - 1.1 + (c2.a - dc.a) * .55 + (dB2(vMonde.xz * .9 + vMonde.y) - .5) * .7) * 3.2 + .5, 0., 1.);
    dCol = mix(dCol, c2.rgb * dT[dBi].rgb, k); dn = mix(dn, n2, k); dR.x = mix(dR.x, n2.z * dRug[dBi].x + dRug[dBi].y, k); dMet = mix(dMet, dT[dBi].w, k); dHaut = mix(dHaut, c2.a, k); dRelief = mix(dRelief, dS[dBi].y, k);
    dEm = mix(dEm, dE[dBi].rgb * (dE[dBi].w > .5 ? c2.rgb * .4 : vec3(pow(1. - smoothstep(.12, .52, c2.a), 2.))), k);
  }
  if (max(dE[dA].w, dE[dBi].w) < .5) dEm *= smoothstep(.56, .78, dB2(vMonde.xz * .16 + vMonde.y * .12 + 57.)) * (.75 + .25 * sin(dTemps * .9 + vMonde.x * .4 + vMonde.z * .3)) * 1.6; // braises sous la roche : par plaques, qui respirent
  // grandes variations peintes : la répétition des tuiles disparaît
  float dG = dB2(vMonde.xz * .13 + vMonde.y * .09), dG2 = dB2(vMonde.zx * .41 + vMonde.y * .33 + 31.); dCol *= .74 + .36 * dG + .2 * dG2; dCol = mix(dCol, dCol * vec3(1.07, 1., .9), dG2);
  dCol *= mix(vec3(.55, .52, .52), vec3(1.), smoothstep(.1, .8, dAO));
  if (dForme.x > 0. && vD.w < -.5) { // sol bâti : liseré de pierre le long des murs (vH.x = distance au mur)
    float q = abs(vH.x - dForme.x), w = fwidth(vH.x) + .004, b = 1. - smoothstep(.17 - w, .17 + w, q), j = smoothstep(.13, .17, q) * b; vec2 uL = vUvm * dS[4].x * 1.3; vec4 cL = texture(dC, vec3(uL, 4.));
    dCol = mix(dCol, cL.rgb * dT[4].rgb * 1.08, b); dn = mix(dn, texture(dN, vec3(uL, 4.)).xyz, b); dCol *= 1. - .6 * j; dEm *= 1. - b;
  }
#endif
dCol *= vT;
float dFlaque = 0.;
#ifndef KIT
if (dForme.y > 0. && vD.w < -.5) { // flaques dans les creux du sol
  float n = dB2(vMonde.xz * .23 + 11.); dFlaque = smoothstep(.62 - .2 * dForme.y, .72 - .2 * dForme.y, n + (.5 - dHaut) * .35); float bord = smoothstep(.42 - .2 * dForme.y, .72 - .2 * dForme.y, n + (.5 - dHaut) * .3);
  dCol *= 1. - .45 * bord * min(1., dForme.y * 1.6); dR.x = mix(mix(dR.x, dR.x * .55, bord), .05, dFlaque); dRelief *= 1. - .93 * dFlaque; dMet *= 1. - dFlaque; dEm *= 1. - dFlaque;
}
#endif
diffuseColor.rgb = dCol;`;
const FRAG_NORMALE = /* glsl */`
{ // repère tangent tiré des dérivées : aucun attribut de tangente
  vec3 p0 = dFdx(-vViewPosition), p1 = dFdy(-vViewPosition); vec2 u0 = dFdx(vUvm), u1 = dFdy(vUvm); vec3 q1 = cross(p1, normal), q0 = cross(normal, p0), T = q1 * u0.x + q0 * u1.x, B = q1 * u0.y + q0 * u1.y; float m = max(dot(T, T), dot(B, B)), k = m == 0. ? 0. : inversesqrt(m);
  vec2 n = (dn.xy * 2. - 1.) * dRelief; float loin = 1. - .6 * smoothstep(18., 60., length(vViewPosition)); n *= loin; normal = normalize(T * k * n.x + B * k * n.y + normal * sqrt(max(.05, 1. - dot(n, n))));
}`;
const FRAG_LUMIERE = /* glsl */`
{ // lumière cuite des torches : une part dirigée (elle accroche le relief), une part diffuse
  float vac = 1. + .055 * sin(dTemps * 8.3 + vMonde.x * .6 + vMonde.z * .3) + .035 * sin(dTemps * 14.1 + vMonde.z * .8), part = clamp(length(vD.xyz), 0., 1.); vec3 l = vL.rgb * vac;
  directLight.direction = normalize((viewMatrix * vec4(vD.xyz + vec3(0., .001, 0.), 0.)).xyz); directLight.color = l * part * 3.1; directLight.visible = true; float rug = material.roughness; vec3 spec = material.specularColorBlended; material.roughness = max(rug, .34); material.specularColorBlended *= 1. - .92 * dFlaque;
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); material.roughness = rug; material.specularColorBlended = spec;
  irradiance += l * (1. - .6 * part) * 2.1 + dFond.rgb * (.6 + .4 * dot(geometryNormal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz));
  if (dCaus > 0.) { vec2 q = vMonde.xz * .55 + vMonde.y * .3; float t = dTemps * .5, a = 0.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + t), cos(q.x * 1.5 - t * 1.2)) * .6; a += abs(sin(q.x + q.y + t)); q *= 1.25; } irradiance += vec3(.45, 1., .92) * pow(clamp(1.15 - a * .5, 0., 1.), 3.) * dCaus * (.35 + smoothstep(4., 0., abs(vH.x))) * dAO; }
}`;
const FRAG_AO = /* glsl */`
{ float l = dot(reflectedLight.indirectSpecular, vec3(.3, .6, .1)), t = dot(vL.rgb, vec3(.3, .6, .1)); // la pierre et l'eau reflètent la lumière du lieu, le métal garde les foyers de l'environnement
  reflectedLight.indirectSpecular = mix((vL.rgb * .5 + dFond.rgb * .35) * min(l, .6) / (.35 + t * .5), reflectedLight.indirectSpecular, dMet); }
reflectedLight.indirectDiffuse *= dAO; reflectedLight.indirectSpecular *= dAO * dAO; reflectedLight.directDiffuse *= mix(.45, 1., dAO); reflectedLight.directSpecular *= mix(.2, 1., dAO);`;
/** nappe de brume au ras du sol, éclairée par les torches proches */
const FRAG_BRUME = /* glsl */`
{ float h = max(vD.w < -.5 ? 0. : vH.x, 0.), d = length(vViewPosition); float n = dB2(vMonde.xz * .16 + vec2(dTemps * .05, -dTemps * .03)) * dB2(vMonde.xz * .43 - vec2(dTemps * .07, 0.)) * 2.4;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, dBrume.rgb * (vL.rgb * .55 + .12), clamp(dBrume.a * n * exp(-h * 1.7) * smoothstep(3., 26., d), 0., .75)); }`;

export interface Matieres { coque: THREE.MeshStandardMaterial; kit: THREE.MeshStandardMaterial; u: Record<string, THREE.IUniform>; pose(t: ThemeVue): Promise<void>; dispose(): void }

export function creerMatieres(ctx: ViewCtx): Matieres {
  const taille = ctx.quality.level === 'basse' ? 512 : 1024, r = ctx.renderer;
  const tableau = (srgb: boolean) => {
    const t = new THREE.DataArrayTexture(null, taille, taille, NB); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.source.dataReady = false; t.needsUpdate = true; return t;
  };
  const tC = tableau(true), tN = tableau(false), dedans: (string | null)[] = Array(NB).fill(null);
  const u: Matieres['u'] = {
    dC: { value: tC }, dN: { value: tN }, dS: { value: v4() }, dT: { value: v4() }, dE: { value: v4() }, dRug: { value: Array.from({ length: NB }, () => new THREE.Vector2(1, 0)) }, dBrume: { value: new THREE.Vector4() }, dFond: { value: new THREE.Vector4() },
    dForme: { value: new THREE.Vector4() }, dTemps: ctx.shared.uTime, dJoueur: ctx.shared.uPlayer, dCaus: { value: 0 },
  };
  const matiere = (kit: boolean) => {
    const m = new THREE.MeshStandardMaterial({ side: THREE.FrontSide }); m.name = kit ? 'donjon-kit' : 'donjon-coque'; if (kit) m.defines = { ...m.defines, KIT: '' };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u); const F = (a: string, b: string) => { if (!sh.fragmentShader.includes(a)) throw new Error('donjon : bloc de shader absent ' + a); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
      F('#include <common>', '#include <common>' + FRAG_PARS); F('#include <map_fragment>', FRAG_COULEUR); F('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(dR.x, .04, 1.);'); F('#include <metalnessmap_fragment>', 'float metalnessFactor = dMet;');
      F('#include <normal_fragment_maps>', FRAG_NORMALE); F('#include <emissivemap_fragment>', `
#ifdef KIT
  dEm *= mix(1., (.22 + .78 * pow(abs(dot(normal, normalize(vViewPosition))), 1.6)) * (.7 + .3 * normal.y), step(.12, vC.w)); // cristaux : facettes lisibles malgré la lueur
#endif
totalEmissiveRadiance += dEm;`); F('#include <lights_fragment_begin>', '#include <lights_fragment_begin>' + FRAG_LUMIERE); F('#include <aomap_fragment>', FRAG_AO); F('#include <opaque_fragment>', '#include <opaque_fragment>' + FRAG_BRUME);
    };
    m.customProgramCacheKey = () => m.name; return ctx.prepare(m);
  };
  const image = async (nom: string) => createImageBitmap(await (await fetch(`${import.meta.env.BASE_URL}assets/donjon/surfaces/${nom}.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(taille < 1024 ? { resizeWidth: taille, resizeHeight: taille, resizeQuality: 'high' as const } : {}) });
  const src = new THREE.Texture(); src.flipY = false; src.generateMipmaps = false;
  const c = new THREE.Color();
  return {
    coque: matiere(false), kit: matiere(true), u,
    async pose(t) {
      const noms = [...t.s.map((s) => s.f), ...GARNITURES], faire = noms.map((n, i) => [n, i] as const).filter(([n, i]) => dedans[i] !== n);
      const im = await Promise.all(faire.map(async ([n]) => Promise.all([image(n + '.c'), image(n + '.n')])));
      faire.forEach(([n, i], q) => {
        const der = q === faire.length - 1; tC.generateMipmaps = tN.generateMipmaps = der;
        for (const k of [0, 1]) { const d = k ? tN : tC; src.image = im[q][k]; src.colorSpace = d.colorSpace; r.copyTextureToTexture(src, d, null, new THREE.Vector3(0, 0, i)); im[q][k].close(); }
        dedans[i] = n;
      });
      for (let i = 0; i < NB; i++) {
        const s = t.s[i]; if (!s) { (u.dS.value as THREE.Vector4[])[i].set(1, 1, 0, 0); u.dT.value[i].set(1, 1, 1, i === 9 ? 0.75 : 0); u.dE.value[i].set(0, 0, 0, 0); u.dRug.value[i].set(1, 0); continue; }
        c.set(s.c!); const k = 1.25 * (s.k ?? 1); u.dS.value[i].set(1 / s.m, s.n ?? 1, 0, 0); u.dT.value[i].set(c.r * k, c.g * k, c.b * k, s.metal ?? 0); u.dRug.value[i].set(...(s.r ?? [1, 0]));
        if (s.em) { c.set(s.em[0]); u.dE.value[i].set(c.r * s.em[1], c.g * s.em[1], c.b * s.em[1], s.plein ? 1 : 0); } else u.dE.value[i].set(0, 0, 0, 0);
      }
      c.set(t.brume.c); u.dBrume.value.set(c.r, c.g, c.b, t.brume.d); c.set(t.fond[0]); const f = t.fond[1] * 1.7; u.dFond.value.set(c.r * f, c.g * f, c.b * f, 0); u.dForme.value.set(t.frise ?? 0, t.humide, 0, 0); u.dCaus.value = t.caustiques ?? 0;
    },
    dispose() { tC.dispose(); tN.dispose(); this.coque.dispose(); this.kit.dispose(); src.dispose(); },
  };
}
