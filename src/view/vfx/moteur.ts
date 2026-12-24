// Moteur des effets. Tout est à réserve fixe et presque tout vit sur le GPU : on écrit une fois la naissance d'un élément, le shader
// déduit sa position, sa taille et son usure de l'horloge. Mélange alpha prémultiplié partout : `add` va de 0 (matière opaque) à 1 (lumière pure).
//   Grains   particules (2 appels de dessin : matière puis lumière)     Formes  surfaces de révolution : croissants, colonnes, bulles, trombes (1)
//   Sols     marques et nappes qui épousent le relief (1)               Rubans  traînées, éclairs, rayons (1)
//   Solides  éclats de roche, cristaux, flèches… éclairés par la scène (1 par forme présente)
import * as THREE from 'three';
import { GLSL_BRUME } from '../sky';
import type { ViewCtx } from '../types';
import type { Relief } from './relief';

export type Uni = Record<string, THREE.IUniform>;
export const TAU = Math.PI * 2;
export const hasard = (a: number, b: number) => a + (b - a) * Math.random();
/** point suivi par un effet attaché : mis à jour par l'appelant */
export interface Ancre { x: number; y: number; z: number; yaw: number }

const TETE_V = /* glsl */`
precision highp float; uniform float uT, uPull, uNuit; uniform vec3 uSoleil, uAmbiance;
${GLSL_BRUME}
/** couleur en linéaire ; la nuit l'exposition double, les effets baissent d'autant pour garder leurs teintes */
vec3 teinte(float c) { vec3 s = vec3(mod(floor(c / 65536.), 256.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.; return (s * s * (s * .305306011 + .682171111) + s * .012522878) * (1. - .42 * uNuit); }
vec4 brume(vec3 p) { vec3 r = p - cameraPosition; return vec4(r_brumeCouleur(normalize(r)), r_brumeForce(r, cameraPosition.y)); }
vec3 lumiere(float part) { return mix(vec3(1.), uAmbiance * 1.1 + uSoleil * .2, part); }
const vec4 DEHORS = vec4(2., 2., 2., 1.);`;
const TETE_F = /* glsl */`
uniform float uT; uniform sampler2D uGrains, uSceaux, uBruits, uProf; uniform vec4 uProfForme;
/** adoucit la rencontre avec le décor : prof = profondeur vue du fragment, m = épaisseur */
float doux(float z, float m, vec2 proj) { if (uProfForme.x < .5) return 1.; float d = texture2D(uProf, gl_FragCoord.xy * uProfForme.yz).r; return clamp((proj.y / (INVERSE(d) + proj.x) - z) / m, 0., 1.); }
/** trois tons de peintre : bord sourd, corps franc, coeur clair ; v = vivacité (une lumière a des bords plus profonds qu'une fumée) */
vec3 rampe(vec3 b, vec3 a, float t, float v) { return mix(mix(b * mix(.78, .34, v), b, smoothstep(0., .4, t)), a, smoothstep(.42, .88, t)); }
/** couleur prémultipliée, brume comprise */
vec4 compose(vec3 c, float a, float add, vec4 b) { return vec4((c * (1. - b.a) + b.rgb * b.a * (1. - add)) * a, a * (1. - add)); }`;

export function materiau(ctx: ViewCtx, u: Uni, vert: string, frag: string, o: THREE.ShaderMaterialParameters = {}) {
  const inverse = ctx.renderer.capabilities.reversedDepthBuffer;
  return ctx.prepare(new THREE.ShaderMaterial({
    uniforms: { ...u, uPull: { value: 0 } }, vertexShader: TETE_V + vert, fragmentShader: `#define INVERSE(d) ${inverse ? '(d)' : '(d * 2. - 1.)'}\n` + TETE_F + frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o,
  }));
}
export const maille = (g: THREE.BufferGeometry, m: THREE.Material, nom: string, ordre: number) => { const o = new THREE.Mesh(g, m); o.name = 'vfx.' + nom; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ordre; o.visible = false; return o; };
const grille = (nu: number, nv: number) => {
  const p = new Float32Array((nu + 1) * (nv + 1) * 3), x: number[] = []; for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p[k++] = i / nu; p[k++] = j / nv; k++; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; x.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(x); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g;
};

// ───────────── Grains
/** Fiche d'une particule. Couples = [mini, maxi]. Les longueurs sont en mètres, les durées en secondes. */
export interface Fiche {
  c: number; n?: number;                            // première case de l'atlas, nombre de variantes
  a: number; b: number;                             // couleur des tons clairs, des tons sombres
  lum?: number; al?: number; add?: number; lit?: number;   // intensité, opacité, 0 matière → 1 lumière, part éclairée par la scène
  vie: [number, number]; s: [number, number]; f?: number;  // durée, taille, taille finale en proportion
  v?: [number, number]; plat?: number; h?: [number, number]; av?: [number, number]; ec?: number;   // vitesse vers l'extérieur (plat = part verticale), verticale, vers dir, dispersion
  tr?: number; g?: number; tu?: number;             // frein, gravité, turbulence
  et?: number; rot?: number; spin?: number;         // étirement selon la vitesse, angle initial au hasard, rotation (rad/s)
  fi?: number; er?: number; di?: number;            // apparition (part de la vie), usure finale 0..1, ondulation de flamme
  or?: 0 | 1 | 2 | 3;                               // face caméra, à plat, culbute, debout
  orb?: [number, number];                           // tourne autour du centre d'émission (rad/s)
  conv?: number;                                    // avec orb : part du rayon perdue en fin de vie (1 = finit au centre)
}
export type Grain = Required<Omit<Fiche, 'orb'>> & { orb: [number, number] | null };
export const grain = (f: Fiche): Grain => ({ n: 1, lum: 1, al: 1, add: 1, lit: 0, f: 1, v: [0, 0], plat: 1, h: [0, 0], av: [0, 0], ec: 0, tr: 0, g: 0, tu: 0, et: 0, rot: TAU, spin: 0, fi: 0.06, er: 0.7, di: 0, or: 0, conv: 0, ...f, orb: f.orb ?? null });

const VERT_GRAINS = /* glsl */`
attribute vec4 a0, a1, a2, a3, a4, a5, a6, a7; varying vec2 vU, vP; varying vec4 vA, vB, vC, vF; varying vec3 vL; varying float vZ, vE;
void main() {
  float t = uT - a0.w, k = t / a1.w; if (t < 0. || k >= 1.) { gl_Position = DEHORS; return; }
  float graine = a7.w, tr = a4.x, ex = exp(-tr * t), e = tr > .01 ? (1. - ex) / tr : t; vec3 p, vit = a1.xyz * ex + vec3(0., a4.y * t, 0.), d = a1.xyz * e + vec3(0., .5 * a4.y * t * t, 0.);
  if (a6.w != 0.) { float w = a6.w * t, c = cos(w), s = sin(w); vec3 r = a0.xyz - a7.xyz; r.xz = mat2(c, -s, s, c) * r.xz * (1. - a6.z * k * k); r.y *= 1. - a6.z * k * k; p = a7.xyz + r + d; vit = vec3(r.z, 0., -r.x) * a6.w; }
  else p = a0.xyz + a7.xyz * t + d;
  float q = graine * 40.; p += a4.z * min(t, 1.) * vec3(sin(p.y * 1.9 + q + t * 2.1), .5 * sin(p.x * 1.7 + q * 1.3 + t * 1.6), cos(p.y * 1.6 + q * .7 - t * 1.9));
  vec3 dr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ha = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), av = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float s = mix(a2.x, a2.y, 1. - (1. - k) * (1. - k)), an = a2.z + a2.w * t, o = floor(a5.w + .001), er = fract(a5.w + .001) / .99; vec2 c = position.xy; float ca = cos(an), sa = sin(an); vec2 r = mat2(ca, sa, -sa, ca) * c; vec3 off;
  if (a4.w > 0.) { vec3 ax = vit - av * dot(vit, av); float l = length(ax); ax = l > 1e-4 ? ax / l : ha; off = (ax * c.y * (1. + a4.w * l) + normalize(cross(ax, av)) * c.x) * s; }
  else if (o > 2.5) { vec3 f = normalize(vec3(av.x, 0., av.z)); off = (vec3(f.z, 0., -f.x) * r.x + vec3(0., r.y, 0.)) * s; }
  else if (o > 1.5) { vec3 ax = normalize(vec3(sin(q), cos(q * 1.7), sin(q * 2.3)) + 1e-3), l = vec3(r, 0.); float w = a2.w * t * 1.7 + q, cw = cos(w), sw = sin(w); off = (l * cw + cross(ax, l) * sw + ax * dot(ax, l) * (1. - cw)) * s; }
  else if (o > .5) off = vec3(r.x, 0., -r.y) * s;
  else off = (dr * r.x + ha * r.y) * s;
  p += off; vec4 mv = viewMatrix * vec4(p, 1.); float proche = smoothstep(.35, 1.5, -mv.z);
  vU = c + .5; vC = vec4(a5.x, er * smoothstep(.3, 1., k) * 1.18, a5.z, graine); vA = vec4(teinte(a3.x), a3.w * smoothstep(0., max(a6.x, 1e-3), k) * (1. - smoothstep(.86, 1., k)) * proche); vB = vec4(teinte(a3.y), a5.y);
  vL = lumiere(a6.y) * a3.z; vF = brume(p); vZ = -mv.z; vE = clamp(s, .15, 1.2); vP = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); gl_Position = vA.a < .003 ? DEHORS : projectionMatrix * mv;
}`;
const FRAG_GRAINS = /* glsl */`
varying vec2 vU, vP; varying vec4 vA, vB, vC, vF; varying vec3 vL; varying float vZ, vE;
void main() {
  vec2 u = vU;
  if (vC.z > 0.) { vec2 n = texture2D(uBruits, u * vec2(.42, .24) + vec2(vC.w * 3.7, vC.w * 5.1 - uT * .62)).rg - .5; u += vec2(n.x, n.y * .55) * vC.z * smoothstep(0., .55, u.y); }
  float cas = floor(vC.x + .5); vec3 s = texture2D(uGrains, (vec2(mod(cas, 8.), 7. - floor(cas / 8.)) + clamp(u, .012, .988)) / 8.).rgb;
  float a = s.r * smoothstep(vC.y - .17, vC.y + .03, s.b + .02); if (a < .004) discard;
  // l'usure ronge aussi la chaleur : le bord qui s'efface fonce
  float ton = clamp(s.g - .35 * smoothstep(.0, .22, vC.y + .12 - s.b) * step(.01, vC.y), 0., 1.);
  vec3 c = rampe(vB.rgb, vA.rgb, ton, vB.a); c += (vA.rgb * .8 + .12) * smoothstep(.84, 1., ton) * vB.a * .7;
  gl_FragColor = compose(c * vL, a * vA.a * doux(vZ, vE, vP), vB.a, vF);
}`;
const PAS = 32;
export class Grains {
  readonly mesh: THREE.Mesh; private d: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private g: THREE.InstancedBufferGeometry; private tete = 0; private haut = 0; private finMax = 0; private cap: number;
  /** réglages du prochain jet, remis à zéro ensuite : vitesse du porteur, étalement vertical, retard (s), étalement du retard */
  vx = 0; vy = 0; vz = 0; dh = 0; retard = 0; etale = 0; /** part de particules selon la qualité */ part = 1; ecrits = 0;
  constructor(mat: THREE.Material, cap: number, private horloge: { value: number }, nom: string, ordre: number) {
    this.cap = cap; this.d = new Float32Array(cap * PAS); this.buf = new THREE.InstancedInterleavedBuffer(this.d, PAS, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < 8; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); g.instanceCount = 0; this.mesh = maille(g, mat, nom, ordre);
  }
  /** n grains autour de (x, y, z) dans un rayon R, k = échelle de taille et de vitesse, (dx, dy, dz) = direction de `av` */
  emet(f: Grain, n: number, x: number, y: number, z: number, R = 0, k = 1, dx = 0, dy = 0, dz = 0) {
    n *= n > 1 ? this.part : 1; let nb = Math.floor(n + Math.random()); if (nb > this.cap) nb = this.cap; const d = this.d, T = this.horloge.value, w = f.orb, kv = Math.sqrt(k);
    for (; nb > 0; nb--) {
      const i = this.tete * PAS; if (++this.tete > this.haut) this.haut = this.tete; if (this.tete >= this.cap) this.tete = 0; this.ecrits++;
      const t = Math.random() * TAU, u = (Math.random() * 2 - 1) * f.plat, q = Math.sqrt(1 - u * u), ex = Math.cos(t) * q, ez = Math.sin(t) * q, ro = R * (w ? 0.75 + 0.25 * Math.random() : Math.sqrt(Math.random())), v = hasard(f.v[0], f.v[1]) * kv, a = hasard(f.av[0], f.av[1]) * kv, e = f.ec * a;
      const vie = hasard(f.vie[0], f.vie[1]), s = hasard(f.s[0], f.s[1]) * k, T0 = T + this.retard + this.etale * Math.random();
      d[i] = x + ex * ro; d[i + 1] = y + u * ro + (Math.random() - 0.5) * this.dh; d[i + 2] = z + ez * ro; d[i + 3] = T0;
      d[i + 4] = ex * v + dx * a + (Math.random() - 0.5) * e; d[i + 5] = u * v + dy * a + hasard(f.h[0], f.h[1]) * kv + (Math.random() - 0.5) * e; d[i + 6] = ez * v + dz * a + (Math.random() - 0.5) * e; d[i + 7] = vie;
      d[i + 8] = s; d[i + 9] = s * f.f; d[i + 10] = (Math.random() - 0.5) * f.rot; d[i + 11] = f.spin * (Math.random() < 0.5 ? -1 : 1) * hasard(0.5, 1);
      d[i + 12] = f.a; d[i + 13] = f.b; d[i + 14] = f.lum; d[i + 15] = f.al; d[i + 16] = f.tr; d[i + 17] = f.g; d[i + 18] = f.tu; d[i + 19] = f.et;
      d[i + 20] = f.c + Math.floor(Math.random() * f.n); d[i + 21] = f.add; d[i + 22] = f.di; d[i + 23] = f.or + f.er * 0.99; d[i + 24] = f.fi; d[i + 25] = f.lit; d[i + 26] = f.conv; d[i + 27] = w ? hasard(w[0], w[1]) : 0;
      if (w) { d[i + 28] = x; d[i + 29] = y; d[i + 30] = z; } else { d[i + 28] = this.vx; d[i + 29] = this.vy; d[i + 30] = this.vz; } d[i + 31] = Math.random();
      if (T0 + vie > this.finMax) this.finMax = T0 + vie;
    }
    this.vx = this.vy = this.vz = this.dh = this.retard = this.etale = 0;
  }
  private avant = 0;
  maj() {
    if (this.horloge.value > this.finMax) { this.tete = this.avant = this.haut = this.ecrits = 0; this.mesh.visible = false; return; }
    if (this.ecrits) {
      if (this.ecrits >= this.cap) this.buf.addUpdateRange(0, this.d.length); else if (this.tete > this.avant) this.buf.addUpdateRange(this.avant * PAS, (this.tete - this.avant) * PAS);
      else { this.buf.addUpdateRange(this.avant * PAS, (this.cap - this.avant) * PAS); if (this.tete) this.buf.addUpdateRange(0, this.tete * PAS); }
      this.buf.needsUpdate = true; this.avant = this.tete; this.ecrits = 0;
    }
    this.g.instanceCount = this.haut; this.mesh.visible = true;
  }
  vide() { this.finMax = -1; }
  static materiau(ctx: ViewCtx, u: Uni) { return materiau(ctx, u, VERT_GRAINS, FRAG_GRAINS); }
}

// ───────────── Lots : instances peu nombreuses, tenues par des objets, recopiées chaque image dans l'ordre de naissance
export class Element {
  /** données du shader ; [0..2] position, [3] naissance */
  readonly d: Float32Array; ancre: Ancre | null = null; ox = 0; oy = 0; oz = 0; tourne = false; fin = 0; libre = true; private iFin: number; private iYaw: number;
  constructor(n: number, iFin: number, iYaw: number) { this.d = new Float32Array(n); this.iFin = iFin; this.iYaw = iYaw; }
  /** suit une ancre ; tourne = prend aussi son cap (nappes et annonces) */
  suit(a: Ancre | null, tourne = false) { this.ancre = a; this.tourne = tourne; if (a) { this.ox = this.d[0] - a.x; this.oy = this.d[1] - a.y; this.oz = this.d[2] - a.z; } return this; }
  va(x: number, y: number, z: number) { this.d[0] = x; this.d[1] = y; this.d[2] = z; }
  finit(t: number) { this.fin = t; this.d[this.iFin] = t; }
  avance() { const a = this.ancre; if (!a) return; this.d[0] = a.x + this.ox; this.d[1] = a.y + this.oy; this.d[2] = a.z + this.oz; if (this.tourne) this.d[this.iYaw] = a.yaw; }
}
export class Lot {
  readonly mesh: THREE.Mesh; vivants: Element[] = []; private reserve: Element[] = []; private d: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private g: THREE.InstancedBufferGeometry;
  constructor(g: THREE.InstancedBufferGeometry, mat: THREE.Material, cap: number, private pas: number, iFin: number, iYaw: number, private horloge: { value: number }, nom: string, ordre: number) {
    this.d = new Float32Array(cap * pas); this.buf = new THREE.InstancedInterleavedBuffer(this.d, pas, 1); this.buf.setUsage(THREE.DynamicDrawUsage); this.g = g;
    for (let i = 0; i < pas / 4; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); g.instanceCount = 0; this.mesh = maille(g, mat, nom, ordre);
    for (let i = 0; i < cap; i++) this.reserve.push(new Element(pas, iFin, iYaw));
  }
  /** réserve pleine : le plus ancien cède sa place */
  prend(): Element { const e = this.reserve.pop() ?? this.vivants.shift()!; e.ancre = null; e.tourne = false; e.libre = false; this.vivants.push(e); return e; }
  maj() {
    const L = this.vivants, T = this.horloge.value; let k = 0;
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.fin <= T) { e.libre = true; e.ancre = null; this.reserve.push(e); continue; } e.avance(); this.d.set(e.d, k * this.pas); L[k++] = e; }
    L.length = k; this.g.instanceCount = k; this.mesh.visible = k > 0; if (k) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, k * this.pas); this.buf.needsUpdate = true; }
  }
  vide() { for (const e of this.vivants) e.fin = -1; }
}

// ───────────── Formes : surfaces de révolution
export const F = { taille: 0, onde: 1, colonne: 2, bouclier: 3, trombe: 4, flammes: 5, dome: 6, souffle: 7, halo: 8, glace: 9, orbe: 10 } as const;
export interface OptForme {
  st: number; x: number; y: number; z: number; yaw?: number; pitch?: number; roll?: number;
  r0: number; r1: number; h0?: number; h1?: number; a0?: number; arc?: number;       // rayon et hauteur au bord v = 0 puis v = 1 ; secteur couvert (0 = devant)
  s0?: number; s1?: number; spin?: number; vie: number; retard?: number; sortie?: number;   // échelle au début et à la fin ; durée du fondu final
  a: number; b: number; lum?: number; al?: number; add?: number; p?: number; q?: number; graine?: number;
}
const VERT_FORMES = /* glsl */`
attribute vec4 a0, a1, a2, a3, a4, a5, a6; varying vec2 vU, vP; varying vec4 vA, vB, vF, vK; varying vec3 vN, vV; varying float vZ, vS; varying vec2 vKq;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  float t = uT - a0.w, D = a3.z - a0.w; if (t < 0. || t >= D) { gl_Position = DEHORS; return; }
  float k = t / D, u = position.x, v = position.y, an = a3.x + a3.y * u + a4.z * t, R = mix(a2.x, a2.y, v), y = mix(a2.z, a2.w, v), sc = mix(a4.x, a4.y, 1. - pow(1. - k, 3.)); vS = a3.w; vec2 n = vec2(a2.w - a2.z, a2.x - a2.y);
  if (abs(vS - 3.) < .5 || abs(vS - 6.) < .5 || vS > 8.5) { float q = v * 3.14159265; R = a2.x * sin(q); y = a2.z - a2.y * cos(q); n = vec2(sin(q) / a2.x, -cos(q) / a2.y); }
  else if (abs(vS - 4.) < .5) R += sin(v * 9. + t * 7. + a4.w * 9.) * .06 * a2.y;
  vec3 l = vec3(sin(an) * R, y, cos(an) * R) * sc, p = a0.xyz + rot(a1, l); vN = rot(a1, normalize(vec3(sin(an) * n.x, n.y, cos(an) * n.x) + 1e-5)); vV = normalize(cameraPosition - p);
  vec4 mv = viewMatrix * vec4(p, 1.); vU = vec2(u, v); vK = vec4(k, t, a4.w, a3.y * max(R, .2)); vA = vec4(teinte(a5.x), a5.w * smoothstep(0., max(a6.w, 1e-3), D - t)); vB = vec4(teinte(a5.y), a6.x); vA.rgb *= a5.z; vB.rgb *= a5.z * lumiere((1. - a6.x) * .6);
  vF = brume(p); vZ = -mv.z; vP = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); vA.a *= smoothstep(.3, 1.2, -mv.z); gl_Position = projectionMatrix * mv; vKq = a6.yz;
}`;
const FRAG_FORMES = /* glsl */`
varying vec2 vU, vP, vKq; varying vec4 vA, vB, vF, vK; varying vec3 vN, vV; varying float vZ, vS;
vec3 br(vec2 p) { return texture2D(uBruits, p).rgb; }
void main() {
  int st = int(vS + .5); float u = vU.x, v = vU.y, k = vK.x, t = vK.y, g = vK.z, a = 0., ton = .5, blanc = 0., face = abs(dot(normalize(vN), normalize(vV))), ep = .5;
  if (st == 0) { // croissant d'arme : fil net dehors, matière étirée dedans, la queue s'effiloche
    float tete = (1. - pow(1. - min(k / .42, 1.), 2.6)) * 1.04, q = u / max(tete, .01), use = smoothstep(.3, 1., k), w = pow(max(sin(3.14159 * clamp(u, .001, .999)), 0.), .6) * (.55 + .45 * q), d = (1. - v) / max(w, .03);
    float s = br(vec2(u * vK.w * .1 - t * .5 + g, v * .85 + g)).b, s2 = br(vec2(u * vK.w * .2 + g * 3., v * 2.3)).b;
    a = smoothstep(1., .72, d + (s - .5) * .9) * smoothstep(1., .93, q + .16 * d * d) * smoothstep(.0, .55, q); a *= smoothstep(use * 1.25 - .3, use * 1.25 - .02, s * .55 + s2 * .15 + .42 * q * (1. - use * .5) + .16 * (1. - d)); a *= mix(1., .26, smoothstep(.06, .6, d));
    ton = clamp(1. - d * 1.05 + (s - .5) * .7, 0., 1.); blanc = smoothstep(.15, .02, d) * smoothstep(.45, .95, q) * (1. - use);
  } else if (st == 1) { // onde : mur bas qui court vers l'extérieur
    float s = br(vec2(u * vK.w * .16 + g, v * .3 - t * .6)).r, s2 = br(vec2(v * .3 - t * .3, u * vK.w * .2 + g)).b, q = v + (s - .5) * .9 + (s2 - .5) * .7; a = smoothstep(.75, .1, q) * (1. - smoothstep(.45, 1., k)) * smoothstep(0., .08, v + .05); ton = 1. - q * 1.2;
  } else if (st == 2) { // colonne de lumière : stries verticales qui montent, douce sur les flancs
    float s = br(vec2(v * .22 - t * .42 + g, u * 1.5 + g)).b, s2 = br(vec2(v * .5 - t * .9, u * 3. + g * 2.)).b; a = pow(1. - v, 1.5) * (.3 + .9 * smoothstep(.35, .8, s * .6 + s2 * .4)) * smoothstep(.02, .75, face) * mix(.42, 1., smoothstep(.03, .24, v)); ton = clamp(1.05 - v * 1.1 + (s2 - .5) * .8, 0., 1.); ep = 1.;
  } else if (st == 3) { // bulle : liseré, mailles, ligne d'apparition
    float bord = pow(1. - face, 2.2), m = br(vec2(u * 2., v) * 1.15 + vec2(t * .02, -t * .03)).g, fil = smoothstep(.16, .02, m), app = smoothstep(0., .25, t), mont = smoothstep(.0, .12, app * 1.12 - (1. - v)); float onde = br(vec2(u * 2., v * 1.4 - t * .12) + g).r;
    a = (bord * .7 + fil * (.05 + .42 * bord) + .02 + .07 * smoothstep(.55, .75, onde) + vKq.x * (.2 + fil * .6)) * smoothstep(0., .16, face) * mont * smoothstep(.0, .06, v) * smoothstep(1., .94, v); a += smoothstep(.1, .0, abs(app * 1.12 - (1. - v))) * step(app, .99) * .8; ton = clamp(bord * 1.3 + fil * .5 + vKq.x * .6, 0., 1.); ep = .25;
  } else if (st == 4) { // trombe
    float s = br(vec2(u * 1. + v * .5 - t * .85 + g, v * .9 - t * .15)).b, s2 = br(vec2(u * 2. + v * .9 - t * 1.5, v * 1.7 + g)).b; a = smoothstep(.42, .72, s * .6 + s2 * .45) * smoothstep(0., .1, v) * smoothstep(1., .55, v) * smoothstep(.0, .35, face); ton = clamp(s2 * 1.4 - .2, 0., 1.);
  } else if (st == 5) { // rideau de flammes
    float s = br(vec2(u * vK.w * .13 + g, v * .28 - t * .55)).r, s2 = br(vec2(u * vK.w * .3 + g * 2., v * .5 - t * .95)).r, q = s * .75 + s2 * .4 - v * 1.02 + .13; a = smoothstep(.0, .13, q) * smoothstep(0., .05, v); ton = clamp(q * 1.35 + (s2 - .5) * .8, 0., 1.); blanc = smoothstep(.62, .85, q);
  } else if (st == 6) { // dôme de choc : un liseré qui gonfle
    float s = br(vec2(u * 2. + g, v * 1.5)).r; a = pow(1. - face, 3.4) * smoothstep(0., .2, face) * (1. - smoothstep(.3, 1., k)) * (.5 + .9 * s); ton = .7;
  } else if (st == 7) { // souffle en cône : stries qui fuient la bouche
    float s = br(vec2(v * .35 - t * 1.1 + g, u * 1.6 + g)).b, s2 = br(vec2(v * .6 - t * 1.9, u * 2.7)).r; a = smoothstep(.38, .72, s * .6 + s2 * .5) * smoothstep(0., .1, v) * smoothstep(1., .5, v + (s2 - .5) * .4) * smoothstep(.02, .5, face); ton = clamp(1.15 - v + (s - .5), 0., 1.);
  } else if (st == 8) { // halo : anneau gravé
    float s = br(vec2(u * 3. + g, .3)).r; a = smoothstep(.22, .06, abs(v - .5)) + .7 * step(.62, fract(u * vKq.x)) * smoothstep(.36, .3, abs(v - .5)); a *= .7 + .5 * s; ton = .8;
  } else if (st == 9) { // gangue de glace
    float m = br(vec2(u * 2., v * 1.3) * .9 + g).g, n = br(vec2(u * 2., v) * 1.7 + g).r, bord = pow(1. - face, 1.6); a = smoothstep(0., .12, face) * clamp(.2 + .55 * bord + .5 * smoothstep(.14, .0, m) + .25 * step(.55, n), 0., .92) * smoothstep(0., .25, (t * 7.) - (1. - v) + .1); ton = clamp(.25 + .75 * step(.5, fract(m * 2.3 + face * 1.6)) * n * 1.3 + smoothstep(.1, 0., m) * .7 + bord * .4, 0., 1.); ep = .12;
  } else { // orbe : boule de matière vive, p = rongée au bord
    float s = br(vec2(u * 2. + t * .5 + g, v * 1.2 - t * .35)).r, s2 = br(vec2(u * 3. - t * .8, v * 2. + g)).b; a = smoothstep(.02, .42, face + (s - .5) * vKq.x * 1.1 - vKq.x * .12); ton = clamp(face * face * .8 + (s - .5) * .7 + (s2 - .5) * .35 + .06, 0., 1.); blanc = smoothstep(.8, 1., face) * .45; ep = .2;
  }
  a = clamp(a, 0., 1.) * vA.a; if (a < .004) discard;
  vec3 c = rampe(vB.rgb, vA.rgb, ton, vB.a); c += (vA.rgb * .7 + dot(vA.rgb, vec3(.33)) * .25) * (blanc + smoothstep(.86, 1., ton) * .3) * vB.a;
  gl_FragColor = compose(c, a * doux(vZ, ep, vP), vB.a, vF);
}`;
const eu = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion();
export class Formes extends Lot {
  constructor(ctx: ViewCtx, u: Uni, horloge: { value: number }) { super(grille(72, 18), materiau(ctx, u, VERT_FORMES, FRAG_FORMES), 160, 28, 14, 0, horloge, 'formes', 23); this.t = horloge; }
  private t: { value: number };
  pose(o: OptForme): Element {
    const e = this.prend(), d = e.d, T = this.t.value + (o.retard ?? 0); qt.setFromEuler(eu.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0));
    d[0] = o.x; d[1] = o.y; d[2] = o.z; d[3] = T; d[4] = qt.x; d[5] = qt.y; d[6] = qt.z; d[7] = qt.w; d[8] = o.r0; d[9] = o.r1; d[10] = o.h0 ?? 0; d[11] = o.h1 ?? 0;
    d[12] = o.a0 ?? 0; d[13] = o.arc ?? TAU; d[15] = o.st; d[16] = o.s0 ?? 1; d[17] = o.s1 ?? 1; d[18] = o.spin ?? 0; d[19] = o.graine ?? Math.random(); d[20] = o.a; d[21] = o.b; d[22] = o.lum ?? 1.5; d[23] = o.al ?? 1;
    d[24] = o.add ?? 0.85; d[25] = o.p ?? 0; d[26] = o.q ?? 0; d[27] = o.sortie ?? 0.15; e.finit(T + o.vie); return e;
  }
}

// ───────────── Sols
/** cases 0 à 15 : sceaux.webp ; au-delà : matières calculées */
export const S = { arcane: 0, feu: 1, givre: 2, ombre: 3, sacre: 4, nature: 5, temps: 6, forge: 7, foudre: 8, fissure: 9, tache: 10, brulure: 11, toile: 12, ronces: 13, griffes: 14, rayons: 15, onde: 16, nappe: 17, gel: 18, voile: 19, progres: 20 } as const;
export interface OptSol {
  c: number; x: number; y: number; z: number; r: number; rz?: number; yaw?: number; spin?: number; vie: number; retard?: number; entree?: number; sortie?: number; s0?: number;
  a: number; b: number; lum?: number; al?: number; add?: number; p?: number; graine?: number;                // p : réglage propre à la matière
  trou?: number; demi?: number; carre?: boolean;                                                             // couronne (part du rayon), secteur (demi-angle, rad), bande
}
const VERT_SOLS = /* glsl */`
attribute vec4 a0, a1, a2, a3, a4, a5; varying vec2 vQ; varying vec4 vA, vB, vF, vK, vX; varying float vC, vZ; varying vec2 vM;
RELIEF
void main() {
  float t = uT - a0.w, D = a1.w - a0.w; if (t < 0. || t >= D) { gl_Position = DEHORS; return; }
  float k = t / D, an = a1.y + a3.z * t, c = cos(an), s = sin(an), e = mix(a3.y, 1., 1. - pow(1. - clamp(t / max(a4.x, .01), 0., 1.), 3.)); vec2 q = position.xy * 2. - 1.; vQ = vec2(-q.x, q.y); q *= vec2(a1.x, a1.x * a4.z) * e;
  vec3 p = vec3(a0.x + c * q.x + s * q.y, 0., a0.z - s * q.x + c * q.y); p.y = relief(p.xz, a0.y) + .05; vec3 r = p - cameraPosition; float l = length(r); p -= r / l * min(.34, l * .1);
  vC = a1.z; vK = vec4(k, t, a3.w, D - t); vX = vec4(a4.w, a5.yzw); vM = vQ * vec2(a1.x, a1.x * a4.z); vA = vec4(teinte(a2.x) * a2.z, a2.w * smoothstep(0., max(a4.y, .01), D - t)); vB = vec4(teinte(a2.y) * a2.z * lumiere((1. - a3.x) * .7), a3.x); vF = brume(p); vec4 mv = viewMatrix * vec4(p, 1.); vZ = a4.x; gl_Position = projectionMatrix * mv;
}`;
const FRAG_SOLS = /* glsl */`
varying vec2 vQ, vM; varying vec4 vA, vB, vF, vK, vX; varying float vC, vZ;
vec3 br(vec2 p) { return texture2D(uBruits, p).rgb; }
void main() {
  int st = int(vC + .5); float r = vX.w > .5 ? max(abs(vQ.x), abs(vQ.y)) : length(vQ), k = vK.x, t = vK.y, g = vK.z, a = 0., ton = .5, e = clamp(t / max(vZ, .01), 0., 1.), use = 1. - smoothstep(0., .8, vK.w), an0 = abs(atan(vQ.x, vQ.y)); vec3 plus = vec3(0.);
  if (vX.z > 0.) r = max(r, 1. - (vX.z - an0) * max(r, .05) * 1.4); if (vX.y > 0.) r = max(r, 1. - (r - vX.y) / (1. - vX.y) * 1.6);
  if (st < 16) { // sceau peint : s'écrit du centre vers le bord, puis s'use
    float cas = floor(vC + .5); vec2 w = (vec2(mod(cas, 4.), 3. - floor(cas / 4.)) + clamp(vQ * .5 + .5, .006, .994)) / 4.; vec3 s = texture2D(uSceaux, w).rgb; float ec = smoothstep(1. - e * 1.25 - .02, 1. - e * 1.25 + .16, s.b + .001 + (1. - r) * .12);
    a = s.r * ec * smoothstep(use * 1.15 - .16, use * 1.15 + .03, s.b + .02); float pose = vK.y + vK.w > 3. ? mix(1., .45, smoothstep(.6, 1.6, t)) : 1.; a *= pose; ton = clamp(s.g + .3 * (1. - e), 0., 1.) * mix(.8, 1., pose); // un sceau qui dure s'apaise : l'action passe devant
    if (vB.a > .3) plus = vA.rgb * textureLod(uSceaux, w, 4.2).r * .32 * e * pose * (1. - use) * smoothstep(1., .8, r);
  } else if (st == 16) { // onde de choc : anneau qui court, suivi de stries
    float an = atan(vQ.y, vQ.x) * .15915, f = 1. - pow(1. - k, 3.), s = br(vec2(r * .5 - t * .2 + g, an * 4. + g)).b, d = f - r; a = smoothstep(-.012, .012, d) * smoothstep(.34 * (1. - k * .4), 0., d + (s - .5) * .22) * (1. - smoothstep(.55, 1., k)); ton = clamp(1. - d * 5. + (s - .5) * .5, 0., 1.); a *= .35 + .65 * ton;
  } else if (st == 17) { // nappe vivante : p = force des veines, q = vitesse
    vec2 w = vM * .2 + g; vec3 n = br(w * .8 + t * .012), m = br(w * 1.35 + (n.rg - .5) * .18 + vec2(t * .018, -t * .011)); float bord = 1. - r + (br(w * .6 + 4.).r - .5) * .42 - (1. - e) - use * .55;
    a = smoothstep(0., .07, bord) * smoothstep(1., .93, r); float vein = smoothstep(.2, .03, m.g + (n.r - .5) * .1); ton = clamp(vein * vX.x * (.65 + .35 * sin(t * 2.4 + n.r * 14.)) + .55 * smoothstep(.13, .02, bord) + .28 * smoothstep(.5, .75, n.r), 0., 1.); a *= mix(.86, 1., ton);
  } else if (st == 18) { // gel : cristaux qui gagnent
    vec2 w = vM * .22 + g; vec3 n = br(w), m = br(w * 2.3 + .4); float an = atan(vQ.y, vQ.x) * .95493, br6 = abs(fract(an * .5 + g) - .5) * .5, bord = 1. - r + (n.g - .4) * .4 + br6 * .3 - (1. - e) * 1.2 - use * .7; a = smoothstep(0., .05, bord) * smoothstep(1., .95, r) * (.35 + .4 * m.r + .5 * smoothstep(.12, .0, n.g)); ton = clamp(.2 + .9 * smoothstep(.1, 0., min(n.g, m.g * 1.4)) + .6 * smoothstep(.12, .02, bord) + (m.r - .5) * .7, 0., 1.);
  } else if (st == 19) { // voile : halo ou ombre diffuse au sol
    float n = br(vQ * .3 + g + t * .02).r; a = pow(max(0., 1. - r), 1.4) * (.75 + .5 * n) * e; ton = clamp(1. - r + (n - .5) * .4, 0., 1.);
  } else { // cadran de progression : se remplit dans le sens horaire
    float an = fract(atan(vQ.x, vQ.y) * .15915 + 1.), d = abs(r - .93); a = smoothstep(.045, .03, d) * (an < vX.x ? 1. : .22) + smoothstep(.028, .018, abs(r - .84)) * .35; ton = an < vX.x ? .95 : .3;
  }
  a = clamp(a, 0., 1.) * vA.a; vec3 c = mix(vB.rgb, vA.rgb, smoothstep(.15, .75, ton)) + vA.rgb * smoothstep(.85, 1., ton) * .5 * vB.a; vec4 o = compose(c, a, vB.a, vF); o.rgb += plus * vA.a * (1. - vF.a); if (o.a + o.r + o.g + o.b < .006) discard; gl_FragColor = o;
}`;
export class Sols extends Lot {
  private t: { value: number };
  constructor(ctx: ViewCtx, u: Uni, rel: Relief, horloge: { value: number }) { super(grille(28, 28), materiau(ctx, { ...u, ...rel.uniforms }, VERT_SOLS.replace('RELIEF', rel.glsl), FRAG_SOLS), 128, 24, 7, 5, horloge, 'sols', 9); this.t = horloge; }
  pose(o: OptSol): Element {
    const e = this.prend(), d = e.d, T = this.t.value + (o.retard ?? 0); d[0] = o.x; d[1] = o.y; d[2] = o.z; d[3] = T; d[4] = o.r; d[5] = o.yaw ?? 0; d[6] = o.c; d[8] = o.a; d[9] = o.b; d[10] = o.lum ?? 1; d[11] = o.al ?? 1;
    d[12] = o.add ?? 0.8; d[13] = o.s0 ?? 1; d[14] = o.spin ?? 0; d[15] = o.graine ?? Math.random(); d[16] = o.entree ?? 0.25; d[17] = o.sortie ?? 0.4; d[18] = (o.rz ?? o.r) / o.r; d[19] = o.p ?? 0; d[21] = o.trou ?? 0; d[22] = o.demi ?? 0; d[23] = o.carre ? 1 : 0; e.finit(T + o.vie); return e;
  }
}

// ───────────── Rubans
export const R = { trainee: 0, eclair: 1, rayon: 2, flamme: 3, encre: 4, liane: 5, chaine: 6 } as const;
const PTS = 28;
export class Ruban {
  readonly p = new Float32Array(PTS * 3); readonly t = new Float32Array(PTS); n = 0; st = 0; l0 = 0; l1 = 0.1; a = 0; b = 0; lum = 1; al = 1; add = 1; t0 = 0; fin = 0; sortie = 0.15; graine = 0; long = 0;
  /** éclair : extrémités et agitation */
  tremble = 0; prochain = 0; ax = 0; ay = 0; az = 0; bx = 0; by = 0; bz = 0;
  /** traînée : ajoute un point en tête ; les points plus vieux que `duree` tombent */
  ajoute(x: number, y: number, z: number, T: number, duree: number) {
    const p = this.p, t = this.t; let k = 0; while (k < this.n - 1 && T - t[k + 1] > duree) k++; if (this.n === PTS && !k) k = 1; if (k) { p.copyWithin(0, k * 3, this.n * 3); t.copyWithin(0, k, this.n); this.n -= k; }
    if (this.n > 1) { const i = (this.n - 2) * 3; if ((x - p[i]) ** 2 + (y - p[i + 1]) ** 2 + (z - p[i + 2]) ** 2 < 0.02) this.n--; } const i = this.n * 3; p[i] = x; p[i + 1] = y; p[i + 2] = z; t[this.n++] = T;
  }
  /** segment droit, courbé de `f` mètres vers le haut */
  tend(ax: number, ay: number, az: number, bx: number, by: number, bz: number, n = 12, f = 0) { this.n = n; for (let i = 0; i < n; i++) { const k = i / (n - 1), j = i * 3; this.p[j] = ax + (bx - ax) * k; this.p[j + 1] = ay + (by - ay) * k + f * 4 * k * (1 - k); this.p[j + 2] = az + (bz - az) * k; } }
  zigzag() {
    const dx = this.bx - this.ax, dy = this.by - this.ay, dz = this.bz - this.az, l = Math.hypot(dx, dy, dz) || 1, n = Math.min(PTS, Math.max(6, Math.round(l * 2.2))), hx = Math.hypot(dx, dz), ux = hx > 0.01 ? -dz / hx : 1, uz = hx > 0.01 ? dx / hx : 0, vx = (dy * uz) / l, vy = (dz * ux - dx * uz) / l, vz = -(dy * ux) / l;
    const tr = Math.min(this.tremble, (l / n) * 1.5); this.n = n; let u = 0, v = 0; for (let i = 0; i < n; i++) { const k = i / (n - 1), e = Math.sin(Math.PI * k), j = i * 3; u = u * 0.55 + (Math.random() - 0.5) * tr; v = v * 0.55 + (Math.random() - 0.5) * tr; const a = u * Math.min(1, e * 2.5), b = v * Math.min(1, e * 2.5); this.p[j] = this.ax + dx * k + ux * a + vx * b; this.p[j + 1] = this.ay + dy * k + vy * b; this.p[j + 2] = this.az + dz * k + uz * a + vz * b; }
  }
}
const VERT_RUBANS = /* glsl */`
attribute vec4 a0, a1; attribute vec2 a2; varying vec4 vA, vB, vF; varying vec4 vK; varying vec2 vP; varying float vZ;
void main() { float add = fract(a2.x) / .99; vK = vec4(a0.w, position.x, floor(a2.x), a2.y); vA = vec4(teinte(a1.x) * a1.z, a1.w); vB = vec4(teinte(a1.y) * a1.z * lumiere((1. - add) * .6), add); vF = brume(a0.xyz); vec4 mv = viewMatrix * vec4(a0.xyz, 1.); vZ = -mv.z; vP = vec2(projectionMatrix[2][2], projectionMatrix[3][2]); vA.a *= smoothstep(.2, .9, -mv.z); gl_Position = projectionMatrix * mv; }`;
const FRAG_RUBANS = /* glsl */`
varying vec4 vA, vB, vF, vK; varying vec2 vP; varying float vZ;
vec3 br(vec2 p) { return texture2D(uBruits, p).rgb; }
void main() {
  int st = int(vK.z + .5); float u = vK.x, v = vK.y, g = fract(vK.w), l = floor(vK.w) * .1, w = abs(v), a = 0., ton = .5, x = u * l;
  if (st == 0) { float s = br(vec2(x * .3 - uT * .6 + g, v * .22 + g)).b; a = smoothstep(1., .25, w + (s - .5) * .8 * (1. - u)) * pow(u, .8) * smoothstep(-.1, .35, s - (1. - u) * .55 + .12); ton = clamp(1.1 - w * 1.2 + (s - .5) * .6 - (1. - u) * .35, 0., 1.); }
  else if (st == 1) { float c = smoothstep(.34, .1, w); a = c + pow(1. - w, 2.6) * .42; ton = .35 + c; }
  else if (st == 2) { float s = br(vec2(x * .12 - uT * 1.9 + g, v * .3 + g)).b, s2 = br(vec2(x * .22 - uT * 3.1, v * .16 + g * 2.)).r, c = smoothstep(.62, .2, w + (s - .5) * .35); a = c * .92 + pow(1. - w, 1.8) * .35; ton = clamp(1.15 - w * 1.5 + (s2 - .5) * .9, 0., 1.); a *= smoothstep(0., .04, u) * smoothstep(1., .97, u); }
  else if (st == 3) { float s = br(vec2(x * .24 - uT * .95 + g, v * .2 + g)).r, q = u * 1.05 - w * .85 + (s - .5) * 1.25 - .06; a = smoothstep(0., .2, q) * smoothstep(1., .7, w) * smoothstep(1., .9, u + .3 * w * w * w); ton = clamp(q * 1.25 + .05, 0., 1.); }
  else if (st == 4) { float s = br(vec2(x * .16 - uT * .4 + g, v * .2 + g)).r, s2 = br(vec2(x * .3 - uT * .7, v * .3 + g)).b, q = u * .9 - w * .8 + (s - .5) * 1.1; a = smoothstep(0., .25, q) * smoothstep(1., .75, w) * smoothstep(1., .9, u + .3 * w * w * w); ton = clamp(smoothstep(.3, .02, q) * .95 + (s2 - .5) * .5, 0., 1.); }
  else if (st == 5) { float s = br(vec2(x * .5 + g, v * .2 + g)).b, e = smoothstep(.62, .52, w), ep = smoothstep(.12, .0, abs(fract(x * 1.6 + g) - .5) - (1. - w) * .16) * step(0., v * (fract(x * .8 + g) - .5)); a = max(e, ep * step(w, .98)); ton = clamp(.4 - v * .5 + (s - .5) * .8, 0., 1.); }
  else { float m = fract(x * 1.4), o = step(.5, fract(x * .7)), d = o > .5 ? length(vec2((m - .5) * 1.35, v * .75)) : abs(v) * 1.7 + max(0., abs(m - .5) - .42) * 6.; a = o > .5 ? smoothstep(.1, .05, abs(d - .52)) : smoothstep(.4, .3, d); ton = .55 - v * .5; }
  a = clamp(a, 0., 1.) * vA.a; if (a < .004) discard; vec3 c = rampe(vB.rgb, vA.rgb, ton, vB.a) + (vA.rgb * .6 + dot(vA.rgb, vec3(.3)) * .4) * smoothstep(.85, 1.1, ton) * vB.a; gl_FragColor = compose(c, a * doux(vZ, .3, vP), vB.a, vF);
}`;
const MAXV = 96 * PTS * 2;
export class Rubans {
  readonly mesh: THREE.Mesh; vivants: Ruban[] = []; private reserve: Ruban[] = []; private pos = new Float32Array(MAXV * 3); private a0 = new Float32Array(MAXV * 4); private a1 = new Float32Array(MAXV * 4); private a2 = new Float32Array(MAXV * 2); private x = new Uint16Array(MAXV * 3); private ix = new THREE.BufferAttribute(this.x, 1); private g = new THREE.BufferGeometry(); private at: THREE.BufferAttribute[];
  constructor(ctx: ViewCtx, u: Uni, private horloge: { value: number }) {
    this.ix.setUsage(THREE.DynamicDrawUsage); this.g.setIndex(this.ix); this.at = [[this.pos, 3, 'position'], [this.a0, 4, 'a0'], [this.a1, 4, 'a1'], [this.a2, 2, 'a2']].map(([d, n, nom]) => { const b = new THREE.BufferAttribute(d as Float32Array, n as number); b.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(nom as string, b); return b; });
    this.g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); this.mesh = maille(this.g, materiau(ctx, u, VERT_RUBANS, FRAG_RUBANS), 'rubans', 24); for (let i = 0; i < 96; i++) this.reserve.push(new Ruban());
  }
  prend(st: number, l0: number, l1: number, a: number, b: number, lum: number, add: number, vie: number, al = 1): Ruban {
    const r = this.reserve.pop() ?? this.vivants.shift()!, T = this.horloge.value; r.st = st; r.l0 = l0; r.l1 = l1; r.a = a; r.b = b; r.lum = lum; r.add = add; r.al = al; r.t0 = T; r.fin = T + vie; r.n = 0; r.tremble = 0; r.sortie = 0.15; r.graine = Math.random(); this.vivants.push(r); return r;
  }
  maj(cam: THREE.Vector3) {
    const L = this.vivants, T = this.horloge.value, { pos, a0, a1, a2, x: ix } = this; let k = 0, i = 0, m3 = 0;
    for (let q = 0; q < L.length; q++) {
      const r = L[q]; if (r.fin <= T) { this.reserve.push(r); continue; } L[k++] = r; if (r.tremble && T >= r.prochain) { r.prochain = T + 0.045; r.zigzag(); } if (r.n < 2 || i + r.n * 2 > MAXV) continue;
      const p = r.p, n = r.n, al = r.al * Math.min(1, (r.fin - T) / r.sortie); let long = 0; for (let j = 1; j < n; j++) long += Math.hypot(p[j * 3] - p[j * 3 - 3], p[j * 3 + 1] - p[j * 3 - 2], p[j * 3 + 2] - p[j * 3 - 1]);
      const code = Math.floor(long * 10) + r.graine * 0.999; let s = 0;
      for (let j = 0; j < n; j++) {
        const o = j * 3, f = j ? o - 3 : o, h = j < n - 1 ? o + 3 : o, x = p[o], y = p[o + 1], z = p[o + 2]; if (j) s += Math.hypot(x - p[f], y - p[f + 1], z - p[f + 2]); const u = long > 0 ? s / long : 0;
        const tx = p[h] - p[f], ty = p[h + 1] - p[f + 1], tz = p[h + 2] - p[f + 2], cx = cam.x - x, cy = cam.y - y, cz = cam.z - z; let nx = ty * cz - tz * cy, ny = tz * cx - tx * cz, nz = tx * cy - ty * cx; const w = (r.l0 + (r.l1 - r.l0) * u) / (Math.hypot(nx, ny, nz) || 1); nx *= w; ny *= w; nz *= w;
        if (j) { const v = i - 2; ix[m3++] = v; ix[m3++] = v + 1; ix[m3++] = i; ix[m3++] = i; ix[m3++] = v + 1; ix[m3++] = i + 1; }
        for (let c = -1; c <= 1; c += 2, i++) {
          pos[i * 3] = c; const m = i * 4; a0[m] = x + nx * c; a0[m + 1] = y + ny * c; a0[m + 2] = z + nz * c; a0[m + 3] = u; a1[m] = r.a; a1[m + 1] = r.b; a1[m + 2] = r.lum; a1[m + 3] = al; a2[i * 2] = r.st + r.add * 0.99; a2[i * 2 + 1] = code;
        }
      }
    }
    L.length = k; this.mesh.visible = i > 0; if (!i) return; this.g.setDrawRange(0, m3); this.ix.clearUpdateRanges(); this.ix.addUpdateRange(0, m3); this.ix.needsUpdate = true; for (const b of this.at) { b.clearUpdateRanges(); b.addUpdateRange(0, i * b.itemSize); b.needsUpdate = true; }
  }
  vide() { for (const r of this.vivants) r.fin = -1; }
}
