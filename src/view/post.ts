// Image finale : occlusion ambiante, halo, rayons de soleil, étalonnage, effets de coup, anti-crénelage, mise à l'échelle.
//
// L'occlusion est posée AU MILIEU du rendu de la scène, entre les objets opaques et les transparents (voir « sentinelle ») :
// la fumée, l'eau et les effets ne sont donc jamais salis par l'occlusion de ce qu'ils cachent.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { MipmapBlurPass } from 'postprocessing';
// @ts-ignore n8ao est livré sans types
import { N8AOPostPass } from 'n8ao';
import type { Quality } from './types';
import type { ChronoGpu } from './quality';
import { plein, type Ciel } from './sky';

const cible = (type: THREE.TextureDataType = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, generateMipmaps: false });

const FRAG_SEUIL = /* glsl */`
varying vec2 v; uniform sampler2D t; uniform vec2 uPx;
vec3 lit(vec2 o) { vec3 c = min(texture2D(t, v + o * uPx).rgb, vec3(40.)); float l = max(c.r, max(c.g, c.b)), k = clamp(l - 1.25, 0., 1.4); k = max(k * k / 2.8, l - 1.95) / max(l, 1e-4); return c * max(k, 0.); }
void main() {
  // moyenne pondérée : un point très brillant isolé ne clignote pas
  vec4 s = vec4(0.);
  for (int i = 0; i < 4; i++) { vec3 c = lit(vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.)); s += vec4(c, 1.) / (1. + max(c.r, max(c.g, c.b)) * .35); }
  gl_FragColor = vec4(s.rgb / s.w, 1.);
}`;
const FRAG_MASQUE = /* glsl */`
varying vec2 v; uniform sampler2D t; uniform highp sampler2D uProf; uniform vec2 uPx, uAstre; uniform float uAspect, uVide;
void main() {
  float s = 0.;
  for (int i = 0; i < 4; i++) { vec2 u = v + vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.) * uPx; vec3 c = texture2D(t, u).rgb; s += abs(texture2D(uProf, u).r - uVide) < 1e-7 ? min(dot(c, vec3(.3, .55, .15)), 3.) : 0.; }
  vec2 d = (v - uAstre) * vec2(uAspect, 1.); gl_FragColor = vec4(s * .25 * exp(-dot(d, d) * 5.5));
}`;
const FRAG_RAYONS = /* glsl */`
varying vec2 v; uniform sampler2D t; uniform vec2 uAstre; uniform float uLong;
void main() {
  vec2 p = (uAstre - v) * uLong / 10.; float s = 0., w = 1., q = 0.;
  for (int i = 0; i < 10; i++) { s += texture2D(t, v + p * float(i)).r * w; q += w; w *= .93; }
  gl_FragColor = vec4(s / q);
}`;
const FRAG_FINAL = /* glsl */`
varying vec2 v; uniform sampler2D tScene, tHalo, tRayons; uniform vec3 uOmbres, uLumieres, uRayonCol; uniform float uHalo, uExpo, uSat, uContraste, uCoup, uVieBasse, uRalenti, uEclat, uTemps, uAspect;
// Courbe filmique (Uchimura) : pied doux, milieu fidèle, épaule longue ; les couleurs vives gardent leur teinte
vec3 film(vec3 x) {
  const float P = 1., a = 1., m = .24, l = .42, c = 1.22; const float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1);
  vec3 w0 = 1. - smoothstep(vec3(0.), vec3(m), x), w2 = step(vec3(m + l0), x), w1 = 1. - w0 - w2;
  return m * pow(max(x, 0.) / m, vec3(c)) * w0 + (m + a * (x - m)) * w1 + (P - (P - S1) * exp(-C2 / P * (x - S0))) * w2;
}
void main() {
  vec2 d = v - .5, k = d * vec2(uAspect, 1.); float r2 = dot(k, k); vec3 c;
  float ab = uCoup * .007 + uRalenti * .0035 + uVieBasse * .003;
  if (ab > .0004) { vec2 o = d * ab * (.35 + r2 * 2.); c = vec3(texture2D(tScene, v + o).r, texture2D(tScene, v).g, texture2D(tScene, v - o).b); } else c = texture2D(tScene, v).rgb;
  c += texture2D(tHalo, v).rgb * uHalo + texture2D(tRayons, v).r * uRayonCol;
  c = max(c, 0.) * uExpo;
  float l = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(uOmbres, uLumieres, smoothstep(.03, .85, l));
  c = max(mix(vec3(l), c, uSat * (1. - .45 * uRalenti) * (1. - .55 * uVieBasse * smoothstep(.05, .6, r2))), 0.);
  c = pow(c / .18, vec3(uContraste + .06 * uRalenti)) * .18;
  float lm = max(c.r, max(c.g, c.b)); vec3 t = film(c), th = c * (film(vec3(lm)).r / max(lm, 1e-4)); c = mix(t, th, .35);
  c *= 1. - (.2 + .28 * uRalenti) * smoothstep(.12, 1.15, r2);
  float pouls = .72 + .28 * sin(uTemps * 5.2); c = mix(c, c * vec3(.5, .06, .05) + vec3(.035, 0., 0.), uVieBasse * pouls * .9 * smoothstep(.14, .85, r2));
  c = mix(c, c * vec3(.9, .2, .14) + vec3(.1, .004, 0.), uCoup * .55 * smoothstep(.1, .8, r2)); c += uEclat * vec3(1., .93, .74) * .16 * (1. - smoothstep(.0, 1., r2));
  c = mix(1.055 * pow(clamp(c, 0., 1.), vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308)));
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTemps) * 61., vec2(.06711056, .00583715)))); gl_FragColor = vec4(c + (n - .5) / 255., 1.);
}`;
/** Agrandissement Catmull-Rom si le rendu est plus petit que l'écran, puis netteté limitée aux valeurs voisines (aucun liseré). */
const FRAG_SORTIE = /* glsl */`
varying vec2 v; uniform sampler2D t; uniform vec2 uTaille; uniform float uNet; uniform bool uAgrandir;
vec3 cubique(vec2 u) {
  vec2 p = u * uTaille, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2;
  vec2 a = (c - 1.) / uTaille, b = (c + w2 / w12) / uTaille, e = (c + 2.) / uTaille; vec4 s = vec4(0.);
  s += vec4(texture2D(t, vec2(b.x, a.y)).rgb, 1.) * w12.x * w0.y; s += vec4(texture2D(t, vec2(a.x, b.y)).rgb, 1.) * w0.x * w12.y; s += vec4(texture2D(t, b).rgb, 1.) * w12.x * w12.y;
  s += vec4(texture2D(t, vec2(e.x, b.y)).rgb, 1.) * w3.x * w12.y; s += vec4(texture2D(t, vec2(b.x, e.y)).rgb, 1.) * w12.x * w3.y; return s.rgb / s.w;
}
void main() {
  vec2 px = 1. / uTaille; vec3 c = uAgrandir ? cubique(v) : texture2D(t, v).rgb;
  vec3 n = texture2D(t, v + vec2(0., px.y)).rgb, s = texture2D(t, v - vec2(0., px.y)).rgb, e = texture2D(t, v + vec2(px.x, 0.)).rgb, o = texture2D(t, v - vec2(px.x, 0.)).rgb;
  vec3 mi = min(c, min(min(n, s), min(e, o))), ma = max(c, max(max(n, s), max(e, o)));
  gl_FragColor = vec4(clamp(c + (c * 4. - n - s - e - o) * uNet, mi, ma), 1.);
}`;

export class Post {
  readonly hdr: THREE.WebGLRenderTarget; exposition = 1; vieBasse = 0;
  private renderer: THREE.WebGLRenderer; private ciel: Ciel; private quad = new FullScreenQuad(); private ao: any; private actif = false; private q!: Quality; private chrono: ChronoGpu;
  private demi = cible(); private masque = cible(); private rayonsA = cible(); private rayonsB = cible(); private ldr = cible(THREE.UnsignedByteType); private lisse = cible(THREE.UnsignedByteType);
  private halo = new MipmapBlurPass(); private smaa = new SMAAPass(); private noir = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  private seuil: THREE.ShaderMaterial; private mMasque: THREE.ShaderMaterial; private mRayons: THREE.ShaderMaterial; private final: THREE.ShaderMaterial; private sortie: THREE.ShaderMaterial; private brumeAo = new THREE.FogExp2(0, 0.002);
  private coup = 0; private eclat = 0; private ralenti = 0; private ralentiFin = 0; private temps = 0; private vb = 0; private w = 0; private h = 0; private v3 = new THREE.Vector3(); private avant = new THREE.Vector3();
  private blanc = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); private sentinelle: THREE.Mesh;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, ciel: Ciel, chrono: ChronoGpu) {
    this.renderer = renderer; this.ciel = ciel; this.chrono = chrono;
    const inverse = renderer.capabilities.reversedDepthBuffer;
    this.hdr = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1, inverse ? THREE.FloatType : THREE.UnsignedIntType) });
    this.halo.initialize(renderer, false, THREE.HalfFloatType); this.halo.levels = 7; this.halo.radius = 0.72; this.noir.needsUpdate = true;
    for (const rt of [(this.smaa as any)._edgesRT, (this.smaa as any)._weightsRT]) rt.texture.type = THREE.UnsignedByteType;
    this.smaa.clear = true;
    this.seuil = plein(FRAG_SEUIL, { t: { value: this.hdr.texture }, uPx: { value: new THREE.Vector2() } });
    this.mMasque = plein(FRAG_MASQUE, { t: { value: this.hdr.texture }, uProf: { value: this.hdr.depthTexture }, uPx: { value: new THREE.Vector2() }, uAstre: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uVide: { value: inverse ? 0 : 1 } });
    this.mRayons = plein(FRAG_RAYONS, { t: { value: null }, uAstre: this.mMasque.uniforms.uAstre, uLong: { value: 0.5 } });
    const n = (value: any) => ({ value });
    this.final = plein(FRAG_FINAL, { tScene: n(this.hdr.texture), tHalo: n(null), tRayons: n(null), uOmbres: n(ciel.etalonnage.ombres), uLumieres: n(ciel.etalonnage.lumieres), uRayonCol: n(new THREE.Color()), uHalo: n(0.5), uExpo: n(1), uSat: n(1), uContraste: n(1), uCoup: n(0), uVieBasse: n(0), uRalenti: n(0), uEclat: n(0), uTemps: n(0), uAspect: n(1) });
    this.sortie = plein(FRAG_SORTIE, { t: n(null), uTaille: n(new THREE.Vector2()), uNet: n(0.12), uAgrandir: n(false) });
    // ── occlusion : n8ao calcule, sa dernière copie est remplacée par une multiplication dans la scène en cours de rendu
    const vide = new THREE.Scene(); vide.fog = this.brumeAo;
    this.ao = new N8AOPostPass(vide, camera, 1, 1); this.ao.autoDetectTransparency = false;
    Object.assign(this.ao.configuration, { halfRes: true, aoRadius: 1.7, distanceFalloff: 0.7, intensity: 2.6, renderMode: 1, colorMultiply: false, gammaCorrection: false, denoiseRadius: 10 });
    this.ao.configuration.color = new THREE.Color('#1c2028');
    this.ao.copyQuad.material = plein('varying vec2 v; uniform sampler2D tDiffuse; void main() { gl_FragColor = vec4(texture2D(tDiffuse, v).rgb, 1.); }', { tDiffuse: n(null) },
      { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    this.sentinelle = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, depthTest: false }));
    this.sentinelle.frustumCulled = false; this.sentinelle.renderOrder = -1e6; this.sentinelle.name = 'sentinelle.occlusion';
    this.sentinelle.onBeforeRender = (_r, _s, cam) => { if (this.actif && cam === camera) this.occlure(); };
    scene.add(this.sentinelle);
  }
  /** profondeur demi-résolution, disponible après l'occlusion (donc pour tous les objets transparents) */
  get profondeur(): THREE.Texture | null { return this.q.ssao ? this.ao.depthDownsampleTarget.textures[0] : null; }

  private occlure() {
    if (!this.q.ssao) return;
    this.chrono.marque('occlusion');
    this.brumeAo.density = this.ciel.uniforms.r_brumeForme.value.x * 0.9 + 0.0035;       // l'occlusion s'efface avec la distance et la brume
    this.ao.setDepthTexture(this.hdr.depthTexture); this.ao.render(this.renderer, this.blanc, this.hdr);
    this.renderer.setRenderTarget(this.hdr);
    this.chrono.marque('transparents');
  }

  regler(q: Quality) {
    this.q = q; const c = this.ao.configuration;
    c.aoSamples = q.level === 'ultra' ? 16 : 8; c.denoiseSamples = q.level === 'ultra' ? 8 : 4; c.denoiseIterations = q.level === 'moyenne' ? 1 : 2;
  }
  /** w, h : taille interne ; l'écran garde sa taille */
  taille(w: number, h: number, ecranW: number, ecranH: number) {
    this.sortie.uniforms.uAgrandir.value = w < ecranW; this.sortie.uniforms.uNet.value = w < ecranW ? 0.16 : 0.09; this.sortie.uniforms.uTaille.value.set(w, h);
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; const d = (x: number, n: number) => Math.max(1, Math.round(x / n));
    this.hdr.setSize(w, h); this.ldr.setSize(w, h); this.lisse.setSize(w, h); this.demi.setSize(d(w, 2), d(h, 2)); this.halo.setSize(d(w, 2), d(h, 2)); this.smaa.setSize(w, h); this.ao.setSize(w, h);
    for (const r of [this.masque, this.rayonsA, this.rayonsB]) r.setSize(d(w, 4), d(h, 4));
    this.seuil.uniforms.uPx.value.set(1 / w, 1 / h); this.mMasque.uniforms.uPx.value.set(1 / w, 1 / h); this.mMasque.uniforms.uAspect.value = this.final.uniforms.uAspect.value = w / h;
  }

  // ── effets de jeu
  frapper(f: number) { this.coup = Math.min(1, Math.max(this.coup, f)); }
  doux = false;       // éblouissements réduits (stage.eclairsDoux)
  eblouir(f: number) { this.eclat = Math.min(1, Math.max(this.eclat, this.doux ? f * 0.2 : f)); }
  ralentir(dur: number) { this.ralentiFin = Math.max(this.ralentiFin, this.temps + dur); }

  /** compile ce qui n'apparaît que sous conditions (rayons : quand l'astre entre dans l'image) */
  chauffer() { if (this.q.godrays) { this.mRayons.uniforms.t.value = this.masque.texture; this.passe(this.mMasque, this.masque); this.passe(this.mRayons, this.rayonsA); } }
  /** À appeler avec renderer.autoClear = false. */
  rendre(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number) {
    const r = this.renderer, c = this.chrono, f = this.final.uniforms, e = this.ciel.etalonnage; this.temps += dt;
    this.coup *= Math.exp(-dt * 6.5); this.eclat *= Math.exp(-dt * 7); this.vb += (this.vieBasse - this.vb) * Math.min(1, dt * 4);
    this.ralenti += ((this.temps < this.ralentiFin ? 1 : 0) - this.ralenti) * Math.min(1, dt * 14);
    c.marque('scène'); r.setRenderTarget(this.hdr); r.clear(); this.actif = true; r.render(scene, camera); this.actif = false;
    if (this.q.bloom) { c.marque('halo'); this.passe(this.seuil, this.demi); this.halo.render(r, this.demi, null as any); f.tHalo.value = this.halo.texture; } else f.tHalo.value = this.noir;
    f.tRayons.value = this.rayons(camera) ? this.rayonsB.texture : this.noir;
    c.marque('étalonnage'); f.uExpo.value = this.exposition * e.exposition; f.uSat.value = e.saturation; f.uContraste.value = e.contraste; f.uTemps.value = this.temps % 100;
    f.uCoup.value = this.coup; f.uEclat.value = this.eclat; f.uRalenti.value = this.ralenti; f.uVieBasse.value = this.vb; this.passe(this.final, this.ldr);
    c.marque('contours'); this.smaa.render(r, this.lisse, this.ldr, 0, false);
    c.marque('sortie'); this.sortie.uniforms.t.value = this.lisse.texture; this.passe(this.sortie, null);
  }
  private passe(m: THREE.ShaderMaterial, rt: THREE.WebGLRenderTarget | null) { this.renderer.setRenderTarget(rt); this.quad.material = m; this.quad.render(this.renderer); }
  private rayons(camera: THREE.PerspectiveCamera): boolean {
    const force = this.ciel.etalonnage.rayons, dir = this.ciel.uniforms.r_soleilDir.value; if (!this.q.godrays || force < 0.02) return false;
    const face = camera.getWorldDirection(this.avant).dot(dir); if (face < 0.05) return false;
    const p = this.v3.copy(camera.position).addScaledVector(dir, 100).project(camera); if (Math.abs(p.x) > 2.2 || Math.abs(p.y) > 2.2) return false;
    this.chrono.marque('rayons');
    this.mMasque.uniforms.uAstre.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); this.passe(this.mMasque, this.masque);
    const u = this.mRayons.uniforms; u.t.value = this.masque.texture; u.uLong.value = 0.9; this.passe(this.mRayons, this.rayonsA); u.t.value = this.rayonsA.texture; u.uLong.value = 0.09 * 3; this.passe(this.mRayons, this.rayonsB);
    const bord = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x), Math.abs(p.y)), 1.1, 2.2);
    (this.final.uniforms.uRayonCol.value as THREE.Color).copy(this.ciel.soleil.color).multiplyScalar(0.55 * force * bord * THREE.MathUtils.smoothstep(face, 0.05, 0.45));
    return true;
  }
}
