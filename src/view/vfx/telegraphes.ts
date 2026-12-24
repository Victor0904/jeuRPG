// Annonces au sol. Une forme exacte (la même que celle qui blessera), un bord net, un remplissage qui dit quand, un motif qui dit quoi :
//   esquive  braise, chevrons serrés qui avancent avec le remplissage    parade  laiton, double liseré et losanges
//   refuge   bleu givre, ondes qui rentrent et ancre au centre            allié   vert, simple pointillé, presque vide
// Un liseré d'encre double le bord et une ombre teinte le fond : lisible sur la neige comme sur la lave.
import * as THREE from 'three';
import type { Shape, TelegraphKind, Vec3 } from '../../sim/types';
import type { ViewCtx } from '../types';
import { MATIERE, TELEGRAPHE } from '../palette';
import { Lot, maille, materiau, type Element, type Uni } from './moteur';
import type { Relief } from './relief';

const GENRE: Record<TelegraphKind, number> = { esquive: 0, parade: 1, refuge: 2, allie: 3 };
const VERT = /* glsl */`
attribute vec4 a0, a1, a2; varying vec2 vM; varying vec4 vS, vT, vF; varying vec3 vL; varying float vG;
RELIEF
void main() {
  float t = uT - a0.w; if (t < 0. || uT >= a1.w) { gl_Position = DEHORS; return; }
  // boîte de la forme, dans son repère : x à droite, y devant
  vec2 q = position.xy, lo, hi; float f = a2.x;
  if (f < 1.5) { hi = vec2(f < .5 ? a2.y : a2.z); lo = -hi; } else if (f < 2.5) { float h = a2.z * .5, x = h > 1.5708 ? a2.y : a2.y * sin(h); hi = vec2(x, a2.y); lo = vec2(-x, min(0., a2.y * cos(h))); } else { hi = vec2(a2.z * .5, a2.y); lo = vec2(-hi.x, 0.); }
  vM = mix(lo - .4, hi + .4, q); float c = cos(a1.y), s = sin(a1.y); vec3 p = vec3(a0.x + c * vM.x + s * vM.y, 0., a0.z - s * vM.x + c * vM.y); p.y = relief(p.xz, a0.y) + .06; vec3 r = p - cameraPosition; float l = length(r); p -= r / l * min(.24, l * .06);
  vS = a2; vG = a1.x; vT = vec4(t, clamp(t / max(a1.z - a0.w, .01), 0., 1.), uT - a1.z, a1.w - uT); vF = brume(p); vF.a *= .5; vL = mix(vec3(1.), uAmbiance + uSoleil * .28, .5) * (1. - .2 * uNuit); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying vec2 vM; varying vec4 vS, vT, vF; varying vec3 vL; varying float vG; uniform vec3 uCouleurs[4]; uniform vec3 uEncre; uniform float uFaible;
void main() {
  vec2 p = vM; float f = vS.x, r = length(p), d, q, larg;             // d < 0 dedans ; q = 0 au départ du coup, 1 au bout ; larg = distance de remplissage
  if (f < .5) { d = r - vS.y; q = r / vS.y; larg = vS.y; }
  else if (f < 1.5) { d = max(r - vS.z, vS.y - r); q = (r - vS.y) / (vS.z - vS.y); larg = vS.z - vS.y; }
  else if (f < 2.5) { float h = vS.z * .5; vec2 a = vec2(abs(p.x), p.y), n = vec2(sin(h), cos(h)); float c = h > 3.14 ? -1e3 : (n.y * a.x - n.x * a.y > 0. ? 1. : -1.) * length(a - n * max(dot(a, n), 0.)); d = max(r - vS.y, c); q = r / vS.y; larg = vS.y; }
  else { vec2 b = abs(p - vec2(0., vS.y * .5)) - vec2(vS.z, vS.y) * .5; d = min(max(b.x, b.y), 0.) + length(max(b, 0.)); q = p.y / vS.y; larg = vS.y; }
  float px = max(length(vec2(dFdx(d), dFdy(d))), 1e-4), t = vT.x, k = vT.y, feu = vT.z, genre = floor(vG + .5); vec3 col = uCouleurs[int(genre)];
  float bord = max(.085, px * 1.6), ouvre = smoothstep(0., .14, t), sort = smoothstep(0., .16, vT.w); if (d > bord * 1.2 + px * 2.) discard;
  float dans = smoothstep(px, -px, d), fil = smoothstep(px, -px, abs(d + bord * .5) - bord * .5), encre = smoothstep(px, -px, abs(d) - bord * 1.15) * (1. - fil);
  vec3 brosse = texture2D(uBruits, p * .11 + 3.).rgb; float grain = .62 + .5 * brosse.b + .3 * (brosse.r - .5), large = .95 / (1. + max(0., larg - 4.) * .11);
  float plein = step(q, k), front = dans * smoothstep(max(.16, px * 2.) , 0., (k - q) * larg) * plein, urgence = smoothstep(.62, 1., k), bat = .5 + .5 * sin(t * 24.), creux = smoothstep(1.3, 0., -d), m = 0., clair, fond;
  // (les ,013 : un varying interpolé vaut 2,9999 ou 3,0001, le nombre de motifs ne doit pas tomber pile sur un entier)
  if (genre < .5) { // chevrons vers l'extérieur
    float an = f > .5 && f < 1.5 || f < .5 ? abs(fract(atan(p.x, p.y) * .15915 * floor(5.013 + larg * 1.4)) - .5) * r * 6.2832 / floor(5.013 + larg * 1.4) : f < 2.5 ? abs(p.x) * .8 : abs(p.x); float z = fract(((f < 2.5 ? r : p.y) + an * .9 - t * 1.5) * large); m = smoothstep(.0, .06, z) * smoothstep(.36, .3, z) * smoothstep(.1, .3, -d);
    clair = (mix(.07, .32, plein) + m * mix(.09, .3, plein)) * grain + creux * .16 + front * .75; fond = mix(.2, .38, plein);
  } else if (genre < 1.5) { // losanges et double liseré
    vec2 w = vec2(p.x + p.y, p.x - p.y) * .72, z = abs(fract(w) - .5); m = smoothstep(.055, .02, min(z.x, z.y) - .005) * smoothstep(.12, .3, -d); fil = max(fil, smoothstep(px, -px, abs(d + bord * 2.6) - bord * .32));
    clair = (mix(.06, .24, plein) + m * mix(.16, .46, plein)) * grain + creux * .12 + front * .85; fond = mix(.24, .42, plein);
  } else if (genre < 2.5) { // ondes qui rentrent, ancre au centre : venez ici
    float z = fract((r + t * 1.6) * .62), c = abs(r - .62), croix = min(abs(p.x), abs(p.y)); m = smoothstep(.0, .08, z) * smoothstep(.3, .12, z) * smoothstep(.05, .3, -d); float ancre = max(smoothstep(.09, .05, c), smoothstep(.09, .05, croix) * step(r, .95) * step(.36, r)); fil = max(fil, smoothstep(px, -px, abs(d + bord * 2.4) - bord * .5));
    clair = (.24 + m * .34) * grain + ancre * .75 + creux * .24; fond = .7; urgence *= .4; front = 0.;
  } else { // pointillé léger
    float s = f < 1.5 ? fract(atan(p.x, p.y) * .15915 * floor(8.013 + larg * 3.) + t * .3) : fract((p.x + p.y) * 1.2 + t * .5); fil *= step(.42, s) * .8; encre *= .35; clair = creux * .1 + front * .22; fond = .03;
  }
  float touche = step(0., feu) * exp(-max(feu, 0.) * 15.); clair = clair * (1. + urgence * bat * .45) + touche * (genre > 2.5 ? .1 : .42);
  float al = clamp(dans * max(clair, 0.), 0., 1.), b = clamp(fil * (.8 + .22 * brosse.b + .4 * urgence * bat), 0., 1.2); vec3 vif = col * vL * 1.35 + col * .35;
  vec3 c = vif * al * .85 + vif * b * 1.45 + vec3(1., .9, .75) * (front * .22 + touche * .22 * dans) * step(genre, 2.5); float a = max(max(dans * fond, al * .8), max(fil * .95, encre * .72));
  float g = ouvre * sort * uFaible; c = mix(c, vF.rgb * a, vF.a); gl_FragColor = vec4((c + uEncre * encre * .4) * g, a * g);
}`;

export class Telegraphes extends Lot {
  readonly voile: THREE.Mesh; private t: { value: number };
  constructor(ctx: ViewCtx, u: Uni, rel: Relief, horloge: { value: number }) {
    const n = 40, p = new Float32Array((n + 1) ** 2 * 3), x: number[] = []; for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++) { p[k++] = i / n; p[k++] = j / n; k++; } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; x.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(x); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const un = { ...u, ...rel.uniforms, uCouleurs: { value: [TELEGRAPHE.esquive, TELEGRAPHE.parade, TELEGRAPHE.refuge, TELEGRAPHE.allie].map((c) => new THREE.Color(c)) }, uEncre: { value: new THREE.Color(MATIERE.encre) } }, v = VERT.replace('RELIEF', rel.glsl);
    super(g, materiau(ctx, { ...un, uFaible: { value: 1 } }, v, FRAG), 96, 12, 7, 5, horloge, 'annonces', 10); this.t = horloge;
    // seconde passe très légère à travers l'herbe et les corps : une annonce ne disparaît jamais
    this.voile = maille(g, materiau(ctx, { ...un, uFaible: { value: 0.12 } }, v, FRAG, { depthFunc: THREE.GreaterDepth }), 'annonces.voile', 11);
  }
  annonce(s: Shape, p: Vec3, yaw: number, delai: number, kind: TelegraphKind): Element {
    const e = this.prend(), d = e.d, T = this.t.value; d[0] = p.x; d[1] = p.y; d[2] = p.z; d[3] = T; d[4] = GENRE[kind]; d[5] = yaw; d[6] = T + delai;
    d[8] = s.k === 'cercle' ? 0 : s.k === 'anneau' ? 1 : s.k === 'cone' ? 2 : 3; d[9] = s.k === 'ligne' ? s.len : s.r; d[10] = s.k === 'anneau' ? s.r2 : s.k === 'cone' ? s.angle * Math.PI / 180 : s.k === 'ligne' ? s.w : 0; e.finit(T + delai + 0.5); return e;
  }
  maj() {
    // les refuges se dessinent en dernier : ils percent les zones de danger
    const L = this.vivants; let k = L.length; for (let i = 0; i < k; i++) if (L[i].d[4] === 2) { const e = L[i]; for (let j = i; j < L.length - 1; j++) L[j] = L[j + 1]; L[L.length - 1] = e; i--; k--; }
    super.maj(); this.voile.visible = this.mesh.visible;
  }
}
