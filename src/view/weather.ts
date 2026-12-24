// Météo visible : pluie, éclaboussures, neige, sable, cendres, braises, feuilles, pollen, lucioles, voiles de brume et foudre.
//
// Tout vit sur le GPU : une particule est un numéro d'instance, sa position se déduit du déplacement cumulé du vent dans une boîte qui suit la caméra.
// Une carte de hauteur vue du dessus (« abri ») arrête la pluie sous les toits et pose les éclaboussures sur ce qu'elles touchent vraiment.
import * as THREE from 'three';
import type { Vec3 } from '../sim/types';
import type { Quality, SharedUniforms } from './types';
import { GLSL_BRUME, type Ciel } from './sky';
import { FEU } from './palette';

// ───────────── Abri : profondeur vue du ciel autour de la caméra. Même interface « shadow » que les cascades.
const DEMI = 26, PORTEE = 160;
export class Abri {
  autoUpdate = true; needsUpdate = false; readonly mapSize = new THREE.Vector2(512, 512); readonly camera = new THREE.OrthographicCamera(-DEMI, DEMI, DEMI, -DEMI, 0, PORTEE);
  map: THREE.WebGLRenderTarget; private frustum = new THREE.Frustum(); private un = new THREE.Vector2(1, 1); private vp = new THREE.Vector4(0, 0, 1, 1); private inverse: boolean; private age = 9; private m = new THREE.Matrix4();
  readonly uniforms = { uAbri: { value: null as THREE.Texture | null }, uAbriForme: { value: new THREE.Vector4(0, 0, -1e5, 0) } };   // centre x, z, bas, présent
  constructor(renderer: THREE.WebGLRenderer) {
    this.inverse = renderer.capabilities.reversedDepthBuffer;
    const d = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.map = new THREE.WebGLRenderTarget(512, 512, { format: THREE.RedFormat, depthTexture: d });
    this.uniforms.uAbri.value = d; this.camera.matrixAutoUpdate = this.camera.matrixWorldAutoUpdate = false; (this.camera as any)._reversedDepth = this.inverse; this.camera.updateProjectionMatrix();
  }
  getFrameExtents() { return this.un; } getViewportCount() { return 1; } getViewport() { return this.vp; } getCamera() { return this.camera; } getFrustum() { return this.frustum; } updateMatrices() {}
  /** vrai s'il faut redessiner la carte cette image */
  prepare(dt: number, p: THREE.Vector3): boolean {
    this.age += dt; const f = this.uniforms.uAbriForme.value;
    if (f.w && this.age < 1.5 && Math.hypot(p.x - f.x, p.z - f.y) < 5 && Math.abs(p.y + PORTEE * 0.4 - f.z - PORTEE) < 20) return false;
    this.age = 0; const c = this.camera; f.set(p.x, p.z, p.y - PORTEE * 0.6, 1);
    c.matrixWorld.set(1, 0, 0, p.x, 0, 0, 1, p.y + PORTEE * 0.4, 0, -1, 0, p.z, 0, 0, 0, 1); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, this.inverse);
    return true;
  }
  glsl() {
    return `uniform sampler2D uAbri; uniform vec4 uAbriForme;
float hauteurAbri(vec2 p) { vec2 u = vec2(p.x - uAbriForme.x, uAbriForme.y - p.y) / ${(2 * DEMI).toFixed(1)} + .5; if (uAbriForme.w < .5 || any(greaterThan(abs(u - .5), vec2(.49)))) return -1e5;
  float d = texture2D(uAbri, u).r; ${this.inverse ? 'if (d <= 0.) return -1e5; return uAbriForme.z + d' : 'if (d >= 1.) return -1e5; return uAbriForme.z + (1. - d)'} * ${PORTEE.toFixed(1)}; }`;
  }
}

// ───────────── Nuées de particules
type Genre = 'pluie' | 'eclat' | 'neige' | 'cendre' | 'braise' | 'feuille' | 'pollen' | 'luciole' | 'sable' | 'voile';
/** n : nombre au niveau ultra et intensité 1 ; boite : m ; lumineux : couleur propre, avec halo */
const GENRES: Record<Genre, { n: number; boite: [number, number, number]; add?: boolean }> = {
  pluie: { n: 9000, boite: [30, 20, 30] }, eclat: { n: 1500, boite: [26, 1, 26] }, neige: { n: 13000, boite: [32, 18, 32] }, cendre: { n: 2600, boite: [34, 18, 34] }, braise: { n: 520, boite: [36, 16, 36], add: true },
  feuille: { n: 260, boite: [44, 16, 44] }, pollen: { n: 900, boite: [26, 10, 26], add: true }, luciole: { n: 90, boite: [48, 3.2, 48], add: true }, sable: { n: 3600, boite: [32, 9, 32] }, voile: { n: 46, boite: [70, 13, 70] },
};
const VERT = (g: Genre, abri: string) => /* glsl */`
#define ${g.toUpperCase()}
uniform vec3 uBoite, uDep, uVit, uCentre; uniform float uT, uPixel, uK; varying vec2 vU; varying vec4 vC; varying vec3 vP; varying float vZ; varying vec2 vProj; varying vec3 vN;
${abri}
vec3 h3(float n) { vec3 p = fract(vec3(n) * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.xxy + p.yzz) * p.zyx); }
mat3 tourne(vec3 a, float t) { float c = cos(t), s = sin(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main() {
  float id = float(gl_InstanceID) + 1.; vec3 a = h3(id), b = h3(id + 1713.3); vU = position.xy + .5; vC = vec4(1.); vN = vec3(0., 1., 0.);
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = a * uBoite + uDep * (.7 + .6 * b.x), dec = vec3(0.);
#if defined(NEIGE) || defined(CENDRE)
  p += vec3(sin(uT * (.6 + b.y) + b.z * 40.), 0., cos(uT * (.5 + b.z) + b.y * 40.)) * .35;
#elif defined(BRAISE) || defined(POLLEN)
  p += vec3(sin(uT * (.8 + b.y) + b.z * 40.), .5 * sin(uT * .7 + b.x * 50.), cos(uT * (.7 + b.z) + b.y * 40.)) * .6;
#elif defined(LUCIOLE)
  p += vec3(sin(uT * (.35 + .3 * b.y) + b.z * 40.) * 1.6, .7 * sin(uT * .6 + b.x * 50.), cos(uT * (.3 + .3 * b.z) + b.y * 40.) * 1.6);
#elif defined(FEUILLE)
  p += vec3(sin(uT * (.9 + b.y) + b.z * 40.), .4 * sin(uT * 1.7 + b.x * 50.), cos(uT * (.8 + b.z) + b.y * 40.)) * .7;
#elif defined(ECLAT)
  float vie = uT * (2.6 + b.x) + b.y, tour = floor(vie), t = vie - tour; p = h3(id + tour * 7.31) * uBoite;
#endif
  vec3 r = mod(p - uCentre + .5 * uBoite, uBoite) - .5 * uBoite; p = r + uCentre;
  float bord = 1. - smoothstep(.72, 1., max(abs(r.x), abs(r.z)) / (.5 * uBoite.x)), cache = 0.;
#ifndef VOILE
  float toit = hauteurAbri(p.xz);
#endif
#ifdef ECLAT
  p.y = toit + .015; if (toit < -9e4 || a.z > uK) cache = 1.;
  float ech = .03 + .045 * b.z;
  if (b.z > .45) dec = vec3(position.x, 0., position.y) * ech * 2.2 * (.3 + t); else { vec3 dr = normalize(vec3(droite.x, 0., droite.z)); dec = (dr * position.x * 1.3 + vec3(0., position.y + .5, 0.)) * ech * 1.7; }
  vC = vec4(t, b.z, b.x, .55 * (1. - t));
#else
  #if defined(PLUIE)
  if (p.y < toit) cache = 1.;
  vec3 axe = normalize(uVit), cote = normalize(cross(axe, p - cameraPosition)); float dist = length(p - cameraPosition), l = .05 * length(uVit) * (.6 + .7 * b.y), w = max(.0042, dist * uPixel * .7);
  dec = axe * position.y * l + cote * position.x * w * 2.; vC.a = .5 * min(1., .0042 / w * 1.9) * smoothstep(.6, 2., dist);
  #elif defined(NEIGE)
  if (p.y < toit) cache = 1.;
  float dist = length(p - cameraPosition), w = max(.013 + .022 * b.y * b.y, dist * uPixel * 1.1); vec3 et = uVit * .011; dec = (droite * position.x + haut * position.y) * w * 2. + et * position.y;
  vC.a = .92 * smoothstep(.4, 1.4, dist) * min(1., .03 / w + .35);
  #elif defined(CENDRE)
  if (p.y < toit) cache = 1.;
  float w = .012 + .03 * b.y * b.y; dec = tourne(normalize(b - .5 + 1e-3), uT * (1. + 2. * b.x) + b.z * 9.) * vec3(position.xy, 0.) * w * 2.; vC = vec4(vec3(.32 + .4 * b.z), .8);
  #elif defined(BRAISE)
  float f = fract(uT * .11 + b.z), w = max(.008 + .014 * b.y, length(p - cameraPosition) * uPixel); dec = (droite * position.x + haut * position.y) * w * 2.; vC = vec4(mix(vec3(1., .5, .12), vec3(1., .16, .02), b.x) * 5., sin(f * 3.14159) * (.65 + .35 * sin(uT * 9. + b.x * 60.)));
  #elif defined(POLLEN)
  float w = max(.006 + .008 * b.y, length(p - cameraPosition) * uPixel * .8); dec = (droite * position.x + haut * position.y) * w * 2.; vC.a = .5 * (.5 + .5 * sin(uT * (.8 + b.x) + b.z * 50.));
  #elif defined(LUCIOLE)
  float w = .055; dec = (droite * position.x + haut * position.y) * w * 2.; vC = vec4(vec3(.85, 1., .32) * 2.6, pow(max(sin(uT * (.8 + b.x * .7) + b.z * 50.), 0.), 3.));
  #elif defined(SABLE)
  vec3 axe = normalize(uVit + (b - .5) * 3.), cote = normalize(cross(axe, p - cameraPosition)); float dist = length(p - cameraPosition), w = max(.006, dist * uPixel * .7);
  dec = axe * position.y * (.25 + .5 * b.y) + cote * position.x * w * 2.; vC.a = .34 * smoothstep(.6, 2.5, dist);
  #elif defined(FEUILLE)
  if (p.y < toit) cache = 1.;
  mat3 m = tourne(normalize(b - .5 + 1e-3), uT * (1.6 + 2.2 * b.x) + b.z * 9.); dec = m * vec3(position.xy, 0.) * (.075 + .06 * b.y); vN = m * vec3(0., 0., 1.);
  vC.rgb = b.x < .3 ? vec3(.62, .13, .03) : b.x < .72 ? vec3(.78, .33, .05) : vec3(.72, .52, .09);
  #elif defined(VOILE)
  float w = 9. + 8. * b.y; dec = droite * position.x * w * 1.7 + haut * position.y * w * .62; float dist = length(p - cameraPosition); vC = vec4(b, smoothstep(4., 13., dist));
  #endif
  if (fract(a.x * 91.7 + b.z * 37.3) > uK) cache = 1.;      // tirage indépendant de la position, sinon une tranche d'air se vide
#endif
  p += dec; vP = p; vC.a *= bord;
  vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; vProj = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); gl_Position = cache > .5 || vC.a <= .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
}`;
const FRAG = (g: Genre, inverse: boolean) => /* glsl */`
#define ${g.toUpperCase()}
varying vec2 vU; varying vec4 vC; varying vec3 vP; varying float vZ; varying vec2 vProj; varying vec3 vN; uniform vec3 uCiel, uSoleil, uTeinte; uniform float uT, uK; uniform sampler2D uBruit, uProf; uniform vec4 uProfForme;
${GLSL_BRUME}
void main() {
  vec2 q = vU * 2. - 1.; float r = length(q); vec4 c = vC;
#if defined(PLUIE) || defined(SABLE)
  c.rgb = uTeinte; c.a *= (1. - abs(q.x)) * smoothstep(1., .3, abs(q.y));
#elif defined(ECLAT)
  float t = vC.x; c.rgb = uTeinte * 1.1;
  if (vC.y > .45) c.a = vC.a * smoothstep(.2, 0., abs(r - .25 - .65 * t)) * .5;
  else { // couronne : quatre filets d'eau qui s'écartent et retombent
    float k = 0.; for (int i = 0; i < 4; i++) { float a = float(i) / 3. - .5 + (vC.z - .5) * .25; vec2 o = vec2(a * (.3 + 1.2 * t), 3.4 * t * (1. - t) * (.8 - abs(a) * .8) + .03), p = vU - vec2(.5, 0.), s = o * (.35 + .5 * t); float u = clamp(dot(p - s, o - s) / max(dot(o - s, o - s), 1e-4), 0., 1.); k = max(k, smoothstep(.07, .01, length(p - mix(s, o, u))) * (.3 + .7 * u)); } c.a = vC.a * 1.3 * k; }
#elif defined(NEIGE)
  c.rgb = uCiel * 1.5 + uSoleil * .25; c.a *= smoothstep(1., .25, r);
#elif defined(CENDRE)
  if (r + .5 * texture2D(uBruit, vU * .3 + vC.x).g > 1.2) discard; c.rgb *= uCiel * .8;
#elif defined(BRAISE) || defined(LUCIOLE)
  c.a *= exp(-r * r * 5.) * smoothstep(1., .7, r);
#elif defined(POLLEN)
  c.rgb = uSoleil * .75 + uCiel * .2; c.a *= smoothstep(1., .1, r);
#elif defined(FEUILLE)
  float w = .82 * sin(3.14159 * pow(vU.y, .8)) * (.85 + .15 * cos(vU.y * 40.)); if (abs(q.x) > w || vU.y < .03) discard;
  c.rgb *= uCiel * .75 + uSoleil * .4 * (.35 + .65 * abs(dot(normalize(vN), r_soleilDir))); c.rgb *= 1. - .35 * smoothstep(.09, .0, abs(q.x)); c.a = 1.;
#elif defined(VOILE)
  vec2 u = vU * vec2(.34, .13) + vC.xy * 7. - vec2(uT * .045, uT * .008); float n = texture2D(uBruit, u).r * .65 + texture2D(uBruit, u * 2.7 - uT * .013).r * .35;
  c.a *= smoothstep(.34, .85, n) * smoothstep(1., .15, r) * uTeinte.r; c.rgb = mix(r_brumeCouleur(normalize(vP - cameraPosition)), uCiel, .12) * 1.06;
  if (uProfForme.x > .5) { float d = texture2D(uProf, gl_FragCoord.xy * uProfForme.yz).r; float z = vProj.y / (${inverse ? 'd' : '(d * 2. - 1.)'} + vProj.x); c.a *= clamp((z - vZ) * .28, 0., 1.); }
#endif
  float b = r_brumeForce(vP - cameraPosition, cameraPosition.y);
#if defined(BRAISE) || defined(LUCIOLE) || defined(POLLEN)
  gl_FragColor = vec4(c.rgb * c.a * (1. - b), 1.);
#elif defined(VOILE)
  gl_FragColor = c;
#else
  gl_FragColor = vec4(mix(c.rgb, r_brumeCouleur(normalize(vP - cameraPosition)), b), c.a);
#endif
}`;

class Nuee {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private dep = new THREE.Vector3(); private max: number; private boite: THREE.Vector3; private u: Record<string, THREE.IUniform>; genre: Genre;
  constructor(genre: Genre, commun: Record<string, THREE.IUniform>, abri: Abri, inverse: boolean) {
    this.genre = genre;
    const G = GENRES[genre], g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.getAttribute('position'));
    this.max = G.n; this.boite = new THREE.Vector3(...G.boite);
    this.u = { ...commun, uBoite: { value: this.boite }, uDep: { value: this.dep }, uVit: { value: new THREE.Vector3(0, -1, 0) }, uCentre: { value: new THREE.Vector3() }, uTeinte: { value: new THREE.Color() }, uK: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT(genre, abri.glsl()), fragmentShader: FRAG(genre, inverse), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: G.add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'meteo.' + genre; this.mesh.renderOrder = genre === 'voile' ? 40 : 50;
  }
  maj(dt: number, k: number, part: number, centre: THREE.Vector3, y: number, vx: number, vy: number, vz: number): Record<string, THREE.IUniform> | null {
    this.mesh.visible = k * part > 0.004;
    if (!this.mesh.visible) return null;
    this.mesh.geometry.instanceCount = Math.ceil(this.max * part); this.u.uK.value = Math.min(1, k);
    this.dep.x += vx * dt; this.dep.y += vy * dt; this.dep.z += vz * dt;
    (this.u.uVit.value as THREE.Vector3).set(vx, vy, vz); (this.u.uCentre.value as THREE.Vector3).set(centre.x, y, centre.z);
    return this.u;
  }
}

// ───────────── Foudre : ruban brisé, recalculé à chaque impact
const SEG = 420;
class Eclair {
  mesh: THREE.Mesh; vie = 0; private pos = new Float32Array(SEG * 4 * 3); private cote = new Float32Array(SEG * 4 * 4); private geo = new THREE.BufferGeometry(); private u = { uK: { value: 0 }, uC: { value: new THREE.Color(FEU.eclair) } }; private n = 0;
  constructor() {
    const idx = new Uint16Array(SEG * 6);
    for (let i = 0; i < SEG; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('cote', new THREE.BufferAttribute(this.cote, 4)); this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 cote; varying float vX; varying float vF; void main() { vec3 a = normalize(cote.xyz), s = normalize(cross(a, position - cameraPosition)); float w = abs(cote.w), d = length(position - cameraPosition);
        vX = sign(cote.w); vF = w; gl_Position = projectionMatrix * viewMatrix * vec4(position + s * vX * w * (1. + d * .006), 1.); }`,
      fragmentShader: `varying float vX; varying float vF; uniform float uK; uniform vec3 uC; void main() { float x = abs(vX); gl_FragColor = vec4(uC * uK * (16. * smoothstep(.17, .03, x) + .9 * pow(1. - x, 3.)) * min(1., vF * 1.4 + .25), 1.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 60;
  }
  private segment(a: THREE.Vector3, b: THREE.Vector3, w: number) {
    if (this.n >= SEG) return;
    const i = this.n++ * 4, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (let k = 0; k < 4; k++) { const p = k < 2 ? a : b; p.toArray(this.pos, (i + k) * 3); this.cote.set([dx, dy, dz, k % 2 ? w : -w], (i + k) * 4); }
  }
  private branche(a: THREE.Vector3, b: THREE.Vector3, w: number, pas: number, prof: number) {
    const d = new THREE.Vector3().subVectors(b, a), l = d.length(), p = a.clone(), q = new THREE.Vector3();
    for (let i = 1; i <= pas; i++) {
      const j = i === pas ? 0 : l / pas * 0.36;
      q.copy(a).addScaledVector(d, i / pas).add(new THREE.Vector3((Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * 2 * j));
      this.segment(p, q, w * (prof ? 1 - i / pas * 0.8 : 1));
      if (prof < 2 && i < pas - 1 && Math.random() < (prof ? 0.05 : 0.13)) this.branche(q, q.clone().add(new THREE.Vector3((Math.random() - 0.5) * l * 0.35, -l * (0.12 + Math.random() * 0.16), (Math.random() - 0.5) * l * 0.35)), w * 0.42, prof ? 9 : 16, prof + 1);
      p.copy(q);
    }
  }
  frappe(p: Vec3) {
    this.n = 0; const bas = new THREE.Vector3(p.x, p.y, p.z), h = new THREE.Vector3(p.x + (Math.random() - 0.5) * 130, p.y + 330, p.z + (Math.random() - 0.5) * 130);
    this.branche(h, bas, 0.55, 62, 0);
    this.geo.setDrawRange(0, this.n * 6); this.geo.getAttribute('position').needsUpdate = this.geo.getAttribute('cote').needsUpdate = true; this.vie = 0.42; this.mesh.visible = true;
  }
  maj(dt: number) { if (this.vie <= 0) return; this.vie -= dt; this.mesh.visible = this.vie > 0; const t = 1 - this.vie / 0.42; this.u.uK.value = t < 0.18 ? 1 : (0.75 * (1 - t)) * (0.55 + 0.45 * Math.sign(Math.sin(t * 46))); }
}

/** Relie les conditions du ciel aux particules, à l'humidité du sol et à la foudre. */
export class Intemperies {
  readonly groupe = new THREE.Group(); readonly abri: Abri; private nuees: Record<Genre, Nuee>; private eclair = new Eclair(); private ciel: Ciel; private shared: SharedUniforms; private part = 1; private prochain = 4; private angle = 0.7; private t = 0; private rebond = 0;
  private commun: Record<string, THREE.IUniform>; private secousse: (a: number, d?: number) => void;
  /** profondeur demi-résolution fournie par post.ts : adoucit les voiles contre le décor */
  readonly profondeur = { uProf: { value: null as THREE.Texture | null }, uProfForme: { value: new THREE.Vector4() } };
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, ciel: Ciel, shared: SharedUniforms, secousse: (a: number, d?: number) => void) {
    this.ciel = ciel; this.shared = shared; this.secousse = secousse; this.abri = new Abri(renderer);
    this.commun = { ...ciel.uniforms, ...this.abri.uniforms, ...this.profondeur, uBruit: { value: ciel.bruit }, uT: shared.uTime, uPixel: { value: 0.001 }, uCiel: { value: new THREE.Color() }, uSoleil: { value: new THREE.Color() } };
    this.nuees = Object.fromEntries((Object.keys(GENRES) as Genre[]).map((g) => [g, new Nuee(g, this.commun, this.abri, renderer.capabilities.reversedDepthBuffer)])) as Record<Genre, Nuee>;
    for (const n of Object.values(this.nuees)) this.groupe.add(n.mesh);
    this.groupe.add(this.eclair.mesh); this.groupe.name = 'meteo'; scene.add(this.groupe);
  }
  regler(q: Quality) { this.part = q.particles; }
  /** à l'arrivée dans un lieu : le sol a déjà l'état que la météo lui aurait donné */
  installer(mouille: number, blanc: number) { this.shared.uWet.value = mouille; this.shared.uSnow.value = blanc; }
  get precipite() { const t = this.ciel.temps; return Math.max(t.pluie, t.neige, t.cendres, this.ciel.particules.feuilles, this.ciel.particules.neige) > 0.01; }

  foudre(p: Vec3, cam: THREE.Vector3) {
    this.eclair.frappe(p); const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
    this.flash(Math.min(1, 0.45 + 90 / (d + 60)), p.x - cam.x, 120, p.z - cam.z);
    this.secousse(Math.min(0.9, 26 / (d + 12)), 0.5);
  }
  private flash(f: number, x: number, y: number, z: number) { this.ciel.eclair = Math.max(this.ciel.eclair, f); this.ciel.eclairDir.set(x, y, z).normalize(); }

  maj(dt: number, cam: THREE.PerspectiveCamera, solY: number, hauteurPx: number) {
    const s = this.shared, t = this.ciel.temps, a = this.ciel.particules, n = this.nuees, p = cam.position, dehors = !this.ciel.donjon;
    this.t += dt;
    // vent : direction qui dérive lentement, rafales
    this.angle += dt * 0.012 * Math.sin(this.t * 0.05); const w = s.uWind.value; w.x = Math.cos(this.angle); w.y = Math.sin(this.angle);
    const raf = 0.85 + 0.25 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1), v = w.z * raf, vx = w.x * v, vz = w.y * v;
    // sol : se mouille en 15 s, sèche en 70 s ; la neige tient en 40 s et fond en 90 s
    const vers = (c: number, cible: number, plus: number, moins: number) => (c < cible ? Math.min(cible, c + dt / plus) : Math.max(cible, c - dt / moins));
    s.uWet.value = vers(s.uWet.value, dehors ? t.mouille : 0, 15, 70); s.uSnow.value = vers(s.uSnow.value, dehors ? t.blanc : 0, 40, 90);
    const c = this.commun, ciel = c.uCiel.value as THREE.Color, sol = c.uSoleil.value as THREE.Color;
    ciel.copy(s.uAmbient.value); sol.copy(s.uSunColor.value).multiplyScalar(1 / Math.PI); c.uPixel.value = 2 * Math.tan(cam.fov * Math.PI / 360) / hauteurPx;
    const clairciel = Math.max(0.05, ciel.r * 0.3 + ciel.g * 0.6 + ciel.b * 0.1), q = this.part, y = p.y, u1 = n.pluie.maj(dt, t.pluie, q, p, y + 3, vx * 9, -15, vz * 9);
    if (u1) (u1.uTeinte.value as THREE.Color).setRGB(0.86, 0.93, 1).multiplyScalar(clairciel * 1.7 + 0.03);
    const u2 = n.eclat.maj(dt, t.pluie, q, p, 0, 0, 0, 0); if (u2) (u2.uTeinte.value as THREE.Color).setRGB(0.85, 0.92, 1).multiplyScalar(clairciel * 1.3 + 0.03);
    n.neige.maj(dt, Math.max(t.neige, a.neige * 0.4), q, p, y + 1, vx * 13, -1.3 - t.neige * 1.2, vz * 13);
    n.cendre.maj(dt, a.cendres, q, p, y + 1, vx * 3, -0.7, vz * 3);
    n.braise.maj(dt, a.braises, q, p, y + 2, vx * 3.2, 0.75, vz * 3.2);
    n.feuille.maj(dt, a.feuilles * (0.45 + w.z), q, p, y + 1, vx * 7 + w.x * 0.5, -0.75, vz * 7 + w.y * 0.5);
    n.pollen.maj(dt, Math.max(a.pollen, a.poussiere), q, p, y, vx * 0.9 + 0.05, -0.04, vz * 0.9);
    n.luciole.maj(dt, a.lucioles, Math.max(0.4, q), p, solY + 1.7, 0, 0, 0);
    const u3 = n.sable.maj(dt, t.sable, q, p, y, vx * 19, -0.6, vz * 19); if (u3) (u3.uTeinte.value as THREE.Color).copy(this.ciel.uniforms.r_brume.value).multiplyScalar(1.12);
    const voile = Math.min(1, t.sable + Math.max(0, t.voile - 0.5) * 1.6 + (dehors ? 0 : a.poussiere * 0.35)), vv = dehors ? 9 : 0.5, u4 = n.voile.maj(dt, voile, Math.max(0.35, q), p, solY + 4.5, vx * vv + 0.1, 0, vz * vv);
    if (u4) (u4.uTeinte.value as THREE.Color).setRGB(0.34 * voile, 0, 0);
    this.eclair.maj(dt);
    // éclairs lointains dans les nuages, purement visuels ; un second flash suit souvent le premier
    if (t.eclairs > 0.4) {
      this.prochain -= dt;
      if (this.rebond > 0 && (this.rebond -= dt) <= 0) this.ciel.eclair = Math.max(this.ciel.eclair, 0.35);
      if (this.prochain <= 0) { this.prochain = 3 + Math.random() * 9; const x = Math.random() * 6.283; this.flash(0.22 + Math.random() * 0.25, Math.cos(x), 0.35, Math.sin(x)); this.rebond = 0.09 + Math.random() * 0.08; }
    }
  }
}
