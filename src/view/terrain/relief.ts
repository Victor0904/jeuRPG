// Données du sol envoyées au GPU : altitude, normales et modelé, biomes, eaux, bandes de textures peintes. Partagées par le sol, l'eau et le décor.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { WorldData } from '../../world/types';
import { creerBruit } from '../sky';
import { cadrage, cartographier, type Eaux } from './eaux';
import { DEBUT_FONDU, MAILLES } from './quadtree';

export const COUCHES = ['herbe', 'automne', 'vase', 'sable', 'neige', 'basalte', 'roche', 'terre', 'pave'] as const;
const NC = COUCHES.length, TAILLE = 1024, N_NORMALES = 2048;

/** GLSL : altitude exacte du sol (même interpolation bilinéaire que world.heightAt) et niveau de l'eau. Utilisable dans un sommet ou un fragment. */
export const GLSL_RELIEF = /* glsl */`
uniform highp sampler2D t_hauteurs, t_eauNiveau; uniform sampler2D t_eauNature; uniform vec4 t_forme;   // demi-taille du monde, 1 / pas du relief, points par côté, 1 / pas des eaux (même origine)
float t_brut(vec2 p) {
  vec2 u = (clamp(p, -t_forme.x, t_forme.x) + t_forme.x) * t_forme.y, f = floor(min(u, t_forme.z - 1.001)); ivec2 i = ivec2(f); u -= f;
  vec4 h = vec4(texelFetch(t_hauteurs, i, 0).r, texelFetch(t_hauteurs, i + ivec2(1, 0), 0).r, texelFetch(t_hauteurs, i + ivec2(0, 1), 0).r, texelFetch(t_hauteurs, i + ivec2(1, 1), 0).r);
  return mix(mix(h.x, h.y, u.x), mix(h.z, h.w, u.x), u.y);
}
/** au-delà du bord du monde, le relief se replie en miroir : de vraies montagnes, sans strie ; la mer, elle, reste la mer */
vec2 t_repli(vec2 p) { return sign(p) * (t_forme.x - abs(t_forme.x - abs(p))); }
float t_hauteur(vec2 p) {
  float h = t_brut(p);
  if (max(abs(p.x), abs(p.y)) > t_forme.x && h > 0.) h = mix(h, max(t_brut(t_repli(p)), 1.), smoothstep(0., 40., h));
  return h;
}
/** normale (xz), ouverture du ciel et modelé du relief, repliés de la même façon */
vec4 t_normale(sampler2D t, vec2 p) { vec4 n = texture2D(t, t_repli(p) / (2. * t_forme.x) + .5); n.xy *= 1. - 2. * step(t_forme.x, abs(p)); return n; }
/** x = niveau de l'eau la plus proche, y = distance à l'eau (m) */
vec2 t_eauLisse(vec2 p) {
  vec2 u = (clamp(p, -t_forme.x, t_forme.x) + t_forme.x) * t_forme.w, f = floor(min(u, 2. * t_forme.x * t_forme.w - .001)); ivec2 i = ivec2(f); u -= f;
  return mix(mix(texelFetch(t_eauNiveau, i, 0).rg, texelFetch(t_eauNiveau, i + ivec2(1, 0), 0).rg, u.x), mix(texelFetch(t_eauNiveau, i + ivec2(0, 1), 0).rg, texelFetch(t_eauNiveau, i + ivec2(1, 1), 0).rg, u.x), u.y);
}
/** courant (m/s environ), lave, lit */
vec4 t_courant(vec2 p) { return textureLod(t_eauNature, clamp(p / (2. * t_forme.x) + .5, 0., 1.), 0.); }
/** surface visible : la nappe épouse la pente dans les cascades et plonge sous terre hors du lit */
float t_nappe(float niveau, float sol, vec4 cour) { float vif = smoothstep(.5, .8, length(cour.rg * 2. - 1.004)); return min(niveau, sol + mix(-.5, mix(60., .55, vif), smoothstep(mix(.02, .5, vif), mix(.95, 1., vif), cour.a))); }
`;
/** GLSL de sommet : place la maille `position` (0..16) du carreau `aCarreau` (x, z, maille) avec fondu entre niveaux. */
export const GLSL_CARREAU = /* glsl */`
attribute vec3 aCarreau; uniform vec4 t_oeil;                             // x, hauteur au-dessus du sol, z, portée
vec2 t_carreau() {
  vec2 p = aCarreau.xy + position.xz * aCarreau.z;
  float d = length(vec3(p.x - t_oeil.x, t_oeil.y, p.y - t_oeil.z)) / (t_oeil.w * aCarreau.z * ${(MAILLES * 2).toFixed(1)});
  return p - mod(position.xz, 2.) * aCarreau.z * clamp((d - ${DEBUT_FONDU}) / ${(0.99 - DEBUT_FONDU).toFixed(3)}, 0., 1.);
}
`;

/** Normale et modelé du relief, calculés une fois sur le GPU : rg = normale xz, b = ouverture du ciel, a = bosse (> .5) ou creux (< .5) */
const FRAG_NORMALES = /* glsl */`
precision highp float; varying vec2 v; ${GLSL_RELIEF}
void main() {
  vec2 p = (v * 2. - 1.) * t_forme.x; float e = max(1. / t_forme.y, 1.5), h = t_brut(p);
  vec3 n = normalize(vec3(t_brut(p - vec2(e, 0.)) - t_brut(p + vec2(e, 0.)), 2. * e, t_brut(p - vec2(0., e)) - t_brut(p + vec2(0., e))));
  float ciel = 0., moy = 0.;
  for (int a = 0; a < 10; a++) {
    float t = (float(a) + .5) * .6283185; vec2 dir = vec2(cos(t), sin(t)); float mont = 0.;
    for (int k = 0; k < 6; k++) { float r = 5. * pow(1.95, float(k)); float dh = t_brut(p + dir * r) - h; mont = max(mont, dh / r); if (k < 3) moy += dh / 30.; }
    ciel += 1. - mont / sqrt(1. + mont * mont);
  }
  gl_FragColor = vec4(n.xz, ciel / 10., clamp(.5 - moy * .16, 0., 1.));
}`;

export interface Relief {
  uniforms: Record<'t_hauteurs' | 't_eauNiveau' | 't_forme' | 't_normales' | 't_splatA' | 't_splatB' | 't_eauNature' | 't_bruit' | 't_couleur' | 't_relief' | 't_oeil', THREE.IUniform>;
  eaux: Eaux;
}

const souffler = () => new Promise<void>((ok) => setTimeout(ok));
const donnees = (d: ArrayBufferView, n: number, format: THREE.PixelFormat, type: THREE.TextureDataType, mips = false) => {
  const t = new THREE.DataTexture(d as any, n, n, format, type);
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true;
  return t;
};
/** Bande verticale de NC tuiles → tableau de textures. */
async function bande(url: string, srgb: boolean, aniso: number): Promise<THREE.DataArrayTexture> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(TAILLE, TAILLE).getContext('2d', { willReadFrequently: true })!, px = new Uint8Array(TAILLE * TAILLE * 4 * NC);
  for (let i = 0; i < NC; i++) { c.drawImage(im, 0, -i * TAILLE); px.set(c.getImageData(0, 0, TAILLE, TAILLE).data, i * TAILLE * TAILLE * 4); await souffler(); }
  im.close();
  const t = new THREE.DataArrayTexture(px, TAILLE, TAILLE, NC);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null as any; };          // 36 Mo rendus à la mémoire une fois au GPU
  return t;
}

export async function creerRelief(renderer: THREE.WebGLRenderer, w: WorldData, base = 'assets/sols/'): Promise<Relief> {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), ne = cadrage(w);
  const images = Promise.all([bande(base + 'couleur.webp', true, aniso), bande(base + 'relief.webp', false, Math.min(4, aniso))]);
  images.catch(() => {});                                                                 // l'erreur est relancée au await plus bas
  const eaux = cartographier(w); await souffler();
  const v = (value: any): THREE.IUniform => ({ value });
  const splat = (d: Uint8Array) => { const t = donnees(d, w.n2, THREE.RGBAFormat, THREE.UnsignedByteType, true); t.anisotropy = 4; return t; };
  const rt = new THREE.WebGLRenderTarget(N_NORMALES, N_NORMALES, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const hauteurs = donnees(w.heights, w.n, THREE.RedFormat, THREE.FloatType), niveau = donnees(eaux.niveau, ne, THREE.RGFormat, THREE.FloatType);
  hauteurs.minFilter = hauteurs.magFilter = niveau.minFilter = niveau.magFilter = THREE.NearestFilter;
  const u: Relief['uniforms'] = {
    t_hauteurs: v(hauteurs), t_eauNiveau: v(niveau), t_forme: v(new THREE.Vector4(w.size / 2, (w.n - 1) / w.size, w.n, (ne - 1) / w.size)),
    t_normales: v(rt.texture), t_splatA: v(splat(w.splatA)), t_splatB: v(splat(w.splatB)), t_eauNature: v(donnees(eaux.nature, ne, THREE.RGBAFormat, THREE.UnsignedByteType)),
    t_bruit: v(creerBruit()), t_couleur: v(null), t_relief: v(null), t_oeil: v(new THREE.Vector4(0, 2, 0, 4)),
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG_NORMALES, uniforms: u, depthTest: false, depthWrite: false }));
  const avant = renderer.getRenderTarget(); renderer.setRenderTarget(rt); quad.render(renderer); renderer.setRenderTarget(avant); (quad.material as THREE.Material).dispose(); quad.dispose();
  await souffler();
  const [couleur, relief] = await images;
  u.t_couleur.value = couleur; u.t_relief.value = relief;
  for (const t of [couleur, relief]) { renderer.initTexture(t); await souffler(); }
  return { uniforms: u, eaux };
}
