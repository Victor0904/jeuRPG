// Ciel : couleur, soleil, lune, étoiles, aurores, nuages volumétriques, lumière principale, brouillard d'atmosphère et reflets.
//
// Les nuages sont un vrai volume, mais calculé par petits carreaux dans une carte de la voûte (64 images pour un tour complet) : on affiche le
// fondu entre les deux dernières cartes, décalées par le vent. Coût par image : quelques centièmes de ms. Les reflets suivent le même principe.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { ZoneId } from '../sim/types';
import type { DungeonTheme } from '../world/types';
import type { Quality, SharedUniforms } from './types';
import { DONJONS, METEO, ZONES, type Ambiance, type AmbianceDonjon, type Meteo, type MeteoKind, type Phases } from './palette';

const V4 = THREE.Vector4, C = THREE.Color;
export const VERT_PLEIN = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Passe plein écran sans profondeur. */
export const plein = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT_PLEIN, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...o });

// ───────────── Texture de bruit commune (256², répétable) : r = nuages, g = bulles, b = grain, a = hasard
export function creerBruit(): THREE.DataTexture {
  const n = 256, d = new Uint8Array(n * n * 4);
  let s = 20261224;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
  const grille = (c: number) => Float32Array.from({ length: c * c }, rnd);
  const lisse = (t: number) => t * t * (3 - 2 * t);
  const valeur = (g: Float32Array, c: number, x: number, y: number) => {
    const fx = x * c / n, fy = y * c / n, x0 = Math.floor(fx), y0 = Math.floor(fy), u = lisse(fx - x0), w = lisse(fy - y0), i = (a: number, b: number) => g[(b % c) * c + (a % c)];
    return (i(x0, y0) * (1 - u) + i(x0 + 1, y0) * u) * (1 - w) + (i(x0, y0 + 1) * (1 - u) + i(x0 + 1, y0 + 1) * u) * w;
  };
  const oct = [4, 8, 16, 32, 64].map((c) => ({ c, g: grille(c) })), fin = [32, 64, 128].map((c) => ({ c, g: grille(c) }));
  const bulles = [6, 13].map((c) => ({ c, px: grille(c), py: grille(c) }));
  const worley = (b: (typeof bulles)[0], x: number, y: number) => {
    const c = b.c, fx = x * c / n, fy = y * c / n, x0 = Math.floor(fx), y0 = Math.floor(fy); let m = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const k = ((y0 + j + c) % c) * c + ((x0 + i + c) % c), dx = x0 + i + b.px[k] - fx, dy = y0 + j + b.py[k] - fy; m = Math.min(m, dx * dx + dy * dy);
    }
    return 1 - Math.min(1, Math.sqrt(m));
  };
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    let a = 0, p = 0, b = 0, q = 0;
    oct.forEach(({ c, g }, i) => { const w = 0.55 ** i; a += w * valeur(g, c, x, y); p += w; });
    fin.forEach(({ c, g }, i) => { const w = 0.7 ** i; b += w * valeur(g, c, x, y); q += w; });
    d[k] = 255 * Math.min(1, Math.max(0, (a / p - 0.5) * 1.9 + 0.5)); d[k + 1] = 255 * (0.65 * worley(bulles[0], x, y) + 0.35 * worley(bulles[1], x, y));
    d[k + 2] = 255 * b / q; d[k + 3] = 255 * rnd();
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ───────────── GLSL commun
/** Brouillard : épaisseur analytique d'une couche exponentielle en hauteur, couleur réchauffée vers le soleil. Uniformes préfixés r_. */
export const GLSL_BRUME = /* glsl */`
uniform vec3 r_brume, r_brumeSoleil, r_soleilDir; uniform vec4 r_brumeForme; // densité, 1/plafond, altitude du sol, distance de vue
vec3 r_brumeCouleur(vec3 d) { float s = max(dot(d, r_soleilDir), 0.); float s2 = s * s, s8 = s2 * s2 * s2 * s2; return mix(r_brume, r_brumeSoleil, .45 * s2 * s2 + .45 * s8 * s8); }
/** rel = point - caméra ; renvoie 0 (net) à 1 (noyé) */
float r_brumeForce(vec3 rel, float camY) {
  float d = length(rel), k = r_brumeForme.y, y = rel.y * k, ty = abs(y) < .001 ? 1. - y * .5 : (1. - exp(-clamp(y, -30., 30.))) / y;
  float e = r_brumeForme.x * (d - 14. * (1. - exp(-d / 14.))) * (exp(-clamp((camY - r_brumeForme.z) * k, -2., 30.)) * ty + .1);
  return max(1. - exp(-e), .86 * smoothstep(.72, 1., d / r_brumeForme.w));       // jamais tout à fait : une montagne au-delà de la distance de vue garde son relief
}
`;
/** Lointains : passé une certaine épaisseur d'air, un objet prend la couleur du ciel qu'il cache, pas celle du brouillard à ses pieds. d : direction, l : distance. */
export const GLSL_LOINTAIN = /* glsl */`
uniform vec3 r_zenith, r_horizon; uniform float r_voile; // r_voile < 0 : pas de ciel (donjon)
vec3 r_airCouleur(vec3 d, float l) {
  vec3 b = r_brumeCouleur(d); float t = smoothstep(.3, .9, l / min(r_brumeForme.w, 2.5 / r_brumeForme.x));
  if (t <= 0. || r_voile < 0.) return b;
  float h = max(d.y, 0.), bas = 1. - smoothstep(0., .1 + .5 * r_voile, h); vec3 c = mix(r_horizon, r_zenith, 1. - pow(1. - min(h * 1.15, 1.), 2.6));
  return mix(b, mix(c, b, max(bas * bas * (.55 + .45 * r_voile), r_voile)), t);
}
`;
/** direction (haut) ↔ carré [0,1]² : octaèdre, l'horizon est le bord du carré */
const GLSL_OCTA = /* glsl */`
vec3 octaDir(vec2 u) { vec2 p = u * 2. - 1.; p = vec2(p.x + p.y, p.x - p.y) * .5; return normalize(vec3(p.x, 1. - abs(p.x) - abs(p.y), p.y)); }
vec2 octaUv(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); return vec2(d.x + d.z, d.x - d.z) * .5 + .5; }
const float RT = 160000., BAS = 900., EPAIS = 1150.;
float coquille(vec3 d, float h) { float b = RT * d.y; return -b + sqrt(b * b + 2. * RT * h + h * h); }
`;
/** Couleur du ciel sans astres : dégradé, lueur du soleil, nuages, brouillard d'horizon. Sert à la voûte et aux reflets. */
const GLSL_CIEL = /* glsl */`
uniform vec3 uZenith, uHorizon, uLueur, uNuageJour, uNuageOmbre; uniform vec4 uCielForme; // voile, force de la lueur, cirrus, éclair
uniform sampler2D uCarteA, uCarteB, uBruit; uniform vec4 uDecal; uniform float uFondu; uniform vec3 uEclairDir;
vec4 carte(sampler2D t, vec3 d, vec2 dec) { vec3 p = d * coquille(d, BAS + EPAIS * .4); p.xz -= dec; vec2 u = octaUv(normalize(p)), e = vec2(.8, .35) / vec2(textureSize(t, 0)); return .25 * (texture2D(t, u + e) + texture2D(t, u - e) + texture2D(t, u + vec2(-e.y, e.x)) + texture2D(t, u + vec2(e.y, -e.x))); }
vec4 nuages(vec3 d) { return mix(carte(uCarteA, d, uDecal.xy), carte(uCarteB, d, uDecal.zw), uFondu); }
vec3 fond(vec3 d) {
  float h = max(d.y, 0.), s = max(dot(d, r_soleilDir), 0.);
  vec3 c = mix(uHorizon, uZenith, 1. - pow(1. - min(h * 1.15, 1.), 2.6));
  float az = dot(normalize(d.xz + 1e-5), normalize(r_soleilDir.xz + 1e-5)) * .5 + .5;
  c = mix(c, uLueur, uCielForme.y * exp(-h * 5.5) * az * az * az * .8);
  return c + uLueur * uCielForme.y * (.16 * pow(s, 7.) + .4 * pow(s, 70.));
}
vec3 avecNuages(vec3 c, vec3 d, vec4 n) {
  float s = max(dot(d, r_soleilDir), 0.);
  // cirrus peints, très haut : traînées étirées par le vent
  vec2 q = d.xz / (d.y + .22);
  float ci = texture2D(uBruit, vec2(q.x * .22 + q.y * .05, q.y * .9 - q.x * .2) * .55 + uDecal.zw * .00002).r * texture2D(uBruit, q * .13 + 3.7).r;
  c = mix(c, uNuageJour * .85 + uHorizon * .2, uCielForme.z * smoothstep(.24, .62, ci) * smoothstep(.04, .3, d.y));
  vec3 lum = uNuageJour * (n.r * (1. + 1.4 * pow(s, 10.))) + uNuageOmbre * n.g + vec3(.75, .86, 1.) * uCielForme.w * n.a * (.25 + 2.2 * pow(max(dot(d, uEclairDir), 0.), 14.));
  // au loin, les nuages prennent la couleur de l'air
  float loin = 1. - exp(-coquille(d, BAS) * 4.2e-5);
  return mix(c, c * (1. - n.a) + mix(lum, mix(uHorizon, uZenith, .2) * n.a, loin), smoothstep(.0, .06, d.y));
}
vec3 horizonBrume(vec3 c, vec3 d) {
  float bas = 1. - smoothstep(0., .1 + .5 * uCielForme.x, d.y);
  return mix(c, r_brumeCouleur(d), max(bas * bas * (.55 + .45 * uCielForme.x), uCielForme.x));
}
`;

const FRAG_NUAGES = /* glsl */`
precision highp sampler3D;
varying vec2 v; uniform sampler3D uVol; uniform sampler2D uBruit; uniform vec3 uSoleil; uniform vec4 uP; uniform vec2 uDerive; // couverture, densité, évolution, pas
${GLSL_OCTA}
float alt(vec3 p) { return length(p + vec3(0., RT, 0.)) - RT; }
float densite(vec3 p, bool fin) {
  float h = (alt(p) - BAS) / EPAIS;
  if (h < 0. || h > 1.) return 0.;
  vec2 q = p.xz - uDerive;
  float g = textureLod(uBruit, q / 21000., 0.).r, g2 = textureLod(uBruit, q / 9000. + .37, 0.).r;
  float c = clamp(uP.x * 1.05 + (g - .5) * 1.1 * (1. - uP.x * .75), 0., 1.);
  float haut = mix(.3, 1., clamp(g2 * .75 + c * .4, 0., 1.));
  float prof = smoothstep(0., .09, h) * (1. - smoothstep(haut * .45, haut, h));
  vec4 n = textureLod(uVol, vec3(q.x, h * EPAIS * 1.15 + uP.z * 40., q.y) / 3100., 0.);
  float d = n.r * prof - (1. - c) * .92;
  if (d <= 0.) return 0.;
  d /= max(c, .12);
  if (fin) {
    vec3 f = vec3(q.x, h * EPAIS - uP.z * 90., q.y);
    d -= (textureLod(uVol, f / 830., 0.).g * .3 + textureLod(uVol, f / 310., 0.).g * .13) * (1. - d) * mix(1.1, .55, h);
  }
  return clamp(d * 2.4, 0., 1.);
}
void main() {
  vec3 d = octaDir(v);
  if (d.y < .012) { gl_FragColor = vec4(0.); return; }
  float t0 = coquille(d, BAS), t1 = min(coquille(d, BAS + EPAIS), t0 + 7000.);
  int pas = int(uP.w); float dt = (t1 - t0) / float(pas);
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float T = 1., lum = 0., amb = 0., t = t0 + dt * jit, kd = uP.y * .0105;
  for (int i = 0; i < pas; i++, t += dt) {
    vec3 p = d * t; float r = densite(p, true);
    if (r > .002) {
      float od = 0., st = 34.; vec3 q = p;
      for (int j = 0; j < 5; j++) { q += uSoleil * st; od += densite(q, j < 2) * st; st *= 1.75; }
      float h = clamp((alt(p) - BAS) / EPAIS, 0., 1.);
      // diffusion multiple approchée : une part de lumière traverse bien plus loin
      float l = max(exp(-od * kd), .42 * exp(-od * kd * .22)) * (1. - .45 * exp(-r * 7.));
      float a = 1. - exp(-r * kd * dt);
      lum += T * a * l; amb += T * a * (.42 + .58 * h); T *= 1. - a;
      if (T < .02) break;
    }
  }
  float bord = smoothstep(.012, .05, d.y);
  gl_FragColor = vec4(lum, amb, 0., 1. - T) * bord;
}`;

/** Volume répétable 96³ : r = masses rondes (Perlin et Worley), g = bourgeons fins */
const FRAG_VOLUME = /* glsl */`
varying vec2 v; uniform float z;
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float worley(vec3 p, float c) { p *= c; vec3 i = floor(p), f = p - i; float m = 9.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int w = -1; w < 2; w++) { vec3 o = vec3(x, y, w), r = o + h3(mod(i + o, c) + c) - f; m = min(m, dot(r, r)); }
  return 1. - min(sqrt(m), 1.); }
float gr(vec3 i, vec3 f, vec3 o, float c) { vec3 g = h3(mod(i + o, c) + 7. * c) * 2. - 1.; return dot(g, f - o); }
float perlin(vec3 p, float c) { p *= c; vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 e = vec2(0., 1.);
  return mix(mix(mix(gr(i, f, e.xxx, c), gr(i, f, e.yxx, c), u.x), mix(gr(i, f, e.xyx, c), gr(i, f, e.yyx, c), u.x), u.y),
             mix(mix(gr(i, f, e.xxy, c), gr(i, f, e.yxy, c), u.x), mix(gr(i, f, e.xyy, c), gr(i, f, e.yyy, c), u.x), u.y), u.z); }
void main() {
  vec3 p = vec3(v, z);
  float n = .5 + .5 * (perlin(p, 3.) + .5 * perlin(p, 6.) + .25 * perlin(p, 12.)) * 1.3;
  float w = worley(p, 4.) * .6 + worley(p, 8.) * .28 + worley(p, 16.) * .12;
  float g = worley(p, 5.) * .55 + worley(p, 10.) * .3 + worley(p, 20.) * .15;
  gl_FragColor = vec4(clamp((n * .45 + w * .72) , 0., 1.), 1. - g, 0., 1.);
}`;

const FRAG_VOUTE = /* glsl */`
varying vec3 vDir; uniform float uTemps, uNuit, uAurore; uniform vec2 uVent; uniform vec3 uAstre, uLune, uDisque; uniform mat3 uEtoiles;
${GLSL_BRUME}${GLSL_OCTA}${GLSL_CIEL}
float h1(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 etoiles(vec3 d) {
  vec3 e = uEtoiles * d, c = vec3(0.);
  float voie = exp(-pow(dot(e, normalize(vec3(.35, .5, .79))) * 3.6, 2.)) * texture2D(uBruit, e.xy * .9 + e.z * .4).r;
  c += vec3(.16, .2, .3) * voie * voie * .7;
  for (int k = 0; k < 2; k++) {
    float g = k == 0 ? 70. : 150.; vec3 p = e * g, i = floor(p), f = fract(p) - .5; float h = h1(i + float(k) * 17.);
    float r = length(f - (vec3(h1(i + 3.), h1(i + 5.), h1(i + 7.)) - .5) * .6), s = step(k == 0 ? .955 : .93 - .05 * voie, h);
    float scint = .72 + .28 * sin(uTemps * (1.5 + 3. * h) + h * 90.);
    c += s * smoothstep(k == 0 ? .2 : .22, .02, r) * scint * (k == 0 ? 1.7 : .5) * mix(vec3(1., .82, .62), vec3(.7, .84, 1.), h1(i + 11.));
  }
  return c;
}
vec3 aurore(vec3 d) {
  vec3 c = vec3(0.); float jit = h1(vec3(gl_FragCoord.xy, 1.)) - .5;
  for (int i = 0; i < 22; i++) {
    float k = (float(i) + jit) / 22.;
    vec2 q = d.xz / (d.y + .12) * (1. + k * .55);
    vec2 w = vec2(texture2D(uBruit, q * .045 + uTemps * .0016).r, texture2D(uBruit, q * .05 + 7.3 - uTemps * .0013).r) - .5;
    float n = texture2D(uBruit, vec2(q.x * .03, q.y * .07) + w * .3 + vec2(uTemps * .0012, 0.)).r, m = texture2D(uBruit, q * .021 + 4.1).r;
    // un rideau mince, net au pied, strié de rayons ; il s'interrompt par endroits
    float rideau = smoothstep(.03, 0., min(abs(n - .6), abs(n - .47))) * (.12 + 1.5 * pow(texture2D(uBruit, vec2(q.x + q.y * .3, q.y - q.x * .3) * .16 + w * .4).b, 1.6)) * smoothstep(.3, .6, m);
    vec3 t = mix(vec3(.22, .95, .52), mix(vec3(.16, .62, .62), vec3(.75, .3, .36), smoothstep(.45, 1., k)), smoothstep(.12, .6, k));
    c += t * rideau * exp(-k * 2.6) * smoothstep(0., .1, k + .04);
  }
  return c * .17 * smoothstep(.05, .3, d.y);
}
void main() {
  vec3 d = normalize(vDir), c = fond(d); vec4 n = vec4(0.);
  if (d.y > 0.) {
    // la carte est plus grossière que l'écran : on y ajoute des bourgeons, en déviant la lecture d'un degré ou deux, et leur modelé face au soleil
    vec2 m = d.xz / (d.y + .35) - uVent / 1900., l = normalize(r_soleilDir.xz + 1e-4); vec4 b1 = texture2D(uBruit, m * .9), b2 = texture2D(uBruit, m * 2.6 + .3);
    vec3 dr = normalize(vec3(-d.z, 0., d.x) + 1e-5), ha = cross(d, dr); vec2 w = (vec2(b1.g, texture2D(uBruit, m * .9 + .37).g) - .55) * .055 + (vec2(b2.g, texture2D(uBruit, m * 2.6 + .71).g) - .55) * .028;
    n = nuages(normalize(d + dr * w.x + ha * w.y * .7 + vec3(0., .001, 0.)));
    float g = b1.g * .55 + b2.g * .45, a = clamp(n.a + (g - .5) * 1.3 * n.a * (1. - n.a), 0., 1.), jour = g - texture2D(uBruit, (m + l * .05) * .9).g * .55 - texture2D(uBruit, (m + l * .03) * 2.6 + .3).g * .45;
    n = vec4(n.r * (1. + clamp(jour * .9, -.3, .35)), n.g * (.88 + .24 * g), n.b, 1.) * vec4(vec3(a / max(n.a, .001)), a);
  }
  if (uNuit > .01) {
    c += etoiles(d) * uNuit * smoothstep(.02, .3, d.y);
    if (uAurore > .01) c += aurore(d) * uAurore * uNuit;
    // grande lune d'ambre
    float ml = dot(d, uLune);
    if (ml > .9) {
      vec3 dr = normalize(cross(vec3(0., 1., 0.), uLune)), ha = cross(uLune, dr); vec2 m = vec2(dot(d, dr), dot(d, ha)) / .046; float r = length(m);
      if (r < 1.02) {
        float z = sqrt(max(1. - r * r, 0.)); vec2 mu = m / (1. + z) * .55;
        float mer = smoothstep(.42, .66, texture2D(uBruit, mu * .5 + .23).r), cr = texture2D(uBruit, mu * 1.3 + .6).g;
        vec3 s = mix(vec3(1., .86, .6), vec3(.72, .53, .36), mer * .75) * (.8 + .35 * cr) * (.45 + .55 * z) * smoothstep(-.35, .5, dot(vec3(m, z), normalize(vec3(-.55, .35, .75))));
        c = mix(c, s * 1.7, smoothstep(1.02, .97, r) * uNuit);
      }
      c += vec3(.95, .78, .5) * uNuit * (.2 * exp(-max(r - 1., 0.) * 2.6) + .07 * exp(-max(r - 1., 0.) * .45));
    }
  }
  float s = dot(d, uAstre);
  c += uDisque * smoothstep(.99945, .99972, s) * smoothstep(-.02, .02, d.y);
  c = avecNuages(c, d, n);
  c = horizonBrume(c, d);
  gl_FragColor = vec4(c, 1.);
}`;

const FACES = `vec3 faceDir(vec2 u, int f) { vec2 p = u * 2. - 1.;
  return normalize(f == 0 ? vec3(1., -p.y, -p.x) : f == 1 ? vec3(-1., -p.y, p.x) : f == 2 ? vec3(p.x, 1., p.y) : f == 3 ? vec3(p.x, -1., -p.y) : f == 4 ? vec3(p.x, -p.y, 1.) : vec3(-p.x, -p.y, -1.)); }`;
const FRAG_ENV = /* glsl */`
varying vec2 v; uniform int uFace; uniform vec3 uSolCol, uPlancher; uniform vec4 uDonjon; uniform vec3 uFeu;
${GLSL_BRUME}${GLSL_OCTA}${GLSL_CIEL}${FACES}
void main() {
  vec3 d = faceDir(v, uFace), c;
  if (uDonjon.x > .5) {
    // salle sombre et trois foyers : de quoi faire vivre le métal
    c = mix(uSolCol, uHorizon, smoothstep(-.6, .7, d.y)) * .55;
    c += uFeu * (1.6 * pow(max(dot(d, normalize(vec3(.8, .35, .5))), 0.), 26.) + 1.2 * pow(max(dot(d, normalize(vec3(-.7, .25, .65))), 0.), 34.) + 1.4 * pow(max(dot(d, normalize(vec3(-.1, .3, -.95))), 0.), 30.));
  } else {
    vec3 h = normalize(vec3(d.x, max(d.y, 0.), d.z)); c = horizonBrume(avecNuages(fond(h), h, d.y > 0. ? nuages(h) : vec4(0.)), h);
    c = mix(c, uSolCol * mix(1.2, .5, smoothstep(0., -.9, d.y)), smoothstep(.03, -.16, d.y));
    const vec3 L = vec3(.25, .65, .1); c *= max(1., dot(uPlancher, L) / max(dot(c, L), 1e-4));      // le métal ne devient jamais un trou noir par nuit d'orage
  }
  gl_FragColor = vec4(c, 1.);
}`;
const FRAG_FLOU = /* glsl */`
varying vec2 v; uniform int uFace; uniform float uRug, uTaille; uniform samplerCube uSource;
${FACES}
void main() {
  vec3 n = faceDir(v, uFace);
  if (uRug < .001) { gl_FragColor = vec4(textureLod(uSource, n, 0.).rgb, 1.); return; }
  float a = uRug * uRug, a2 = a * a, poids = 0.; vec3 h = abs(n.z) < .99 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), t = normalize(cross(h, n)), b = cross(n, t), c = vec3(0.);
  for (int i = 0; i < 40; i++) {
    float x = (float(i) + .5) / 40., inv = 1. / (1. - x + a2 * x), nl = (1. - x - a2 * x) * inv;
    if (nl <= 0.) continue;
    float phi = float(i) * 2.39996323, st = 2. * a * sqrt(x * (1. - x)) * inv, d = a2 * inv;
    float lod = max(.5 * log2(uTaille * uTaille * 6. * d * d / (40. * a2)) + .8, 0.);
    c += textureLod(uSource, n * nl + (t * cos(phi) + b * sin(phi)) * st, lod).rgb * nl; poids += nl;
  }
  gl_FragColor = vec4(c / poids, 1.);
}`;

// ───────────── Tables d'ambiance mises à plat (couleurs linéaires) : on les mélange d'un seul geste
const TEINTES = ['zenith', 'horizon', 'soleil', 'ciel', 'sol', 'brume'] as const;
const SCALAIRES = ['densite', 'plafond', 'couvert', 'rayons', 'saturation', 'contraste', 'feuilles', 'pollen', 'lucioles', 'braises', 'cendres', 'neige'] as const;
const NT = TEINTES.length * 12, col = new C();
const ecrire = (a: Float32Array, i: number, hex: string) => { col.set(hex); a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; };
function platAmbiance(z: Ambiance) {
  const a = new Float32Array(NT + 6 + SCALAIRES.length);
  TEINTES.forEach((t, i) => (z[t] as Phases).forEach((hex, p) => ecrire(a, i * 12 + p * 3, hex)));
  ecrire(a, NT, z.ombres); ecrire(a, NT + 3, z.lumieres);
  SCALAIRES.forEach((s, i) => { a[NT + 6 + i] = z[s]; });
  return a;
}
const METEOS = ['couvert', 'sombre', 'soleil', 'brume', 'voile', 'teinter', 'vent', 'pluie', 'neige', 'sable', 'cendres', 'braises', 'feuilles', 'aurore', 'eclairs', 'mouille', 'blanc'] as const;
type CleMeteo = (typeof METEOS)[number];
function platMeteo(m: Meteo) { const a = new Float32Array(METEOS.length + 3); METEOS.forEach((s, i) => { a[i] = m[s]; }); ecrire(a, METEOS.length, m.teinte); return a; }
const PLAT_ZONES = Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, platAmbiance(z)])) as Record<ZoneId, Float32Array>;
const PLAT_METEO = Object.fromEntries(Object.entries(METEO).map(([k, z]) => [k, platMeteo(z)])) as Record<MeteoKind, Float32Array>;

/** Poids des quatre phases (nuit, aube, jour, soir) à une heure donnée ; somme 1. */
const CLES: [number, number][] = [[0, 0], [4.7, 0], [6.5, 1], [9, 2], [16.6, 2], [19.2, 3], [21, 0], [24, 0]];
export function phases(h: number, out: number[] = [0, 0, 0, 0]): number[] {
  out[0] = out[1] = out[2] = out[3] = 0;
  h = ((h % 24) + 24) % 24;
  let i = 0; while (i < CLES.length - 2 && h >= CLES[i + 1][0]) i++;
  const [a, pa] = CLES[i], [b, pb] = CLES[i + 1], t = (h - a) / (b - a), k = t * t * (3 - 2 * t);
  out[pa] += 1 - k; out[pb] += k;
  return out;
}
export const LEVER = 5.5, COUCHER = 20.5;
/** Direction vers le soleil : lever à l'est (+x), midi au sud (+z), coucher à l'ouest. Sous l'horizon la nuit. */
export function directionSoleil(h: number, out: THREE.Vector3) {
  const jour = COUCHER - LEVER, a = h >= LEVER && h <= COUCHER ? (h - LEVER) / jour : 1 + (((h - COUCHER) + 24) % 24) / (24 - jour), t = a * Math.PI;
  return out.set(Math.cos(t), Math.sin(t) * 0.8, Math.sin(t) * 0.6);
}
export function directionLune(h: number, out: THREE.Vector3) {
  const t = ((((h - COUCHER) + 24) % 24) / (24 - COUCHER + LEVER)) * Math.PI;
  return out.set(Math.cos(t), Math.sin(t) * 0.72, Math.sin(t) * 0.694);
}

const CARREAUX = 8, NB_LOD = 5, TAILLE_ENV = 128;

export class Ciel {
  readonly groupe = new THREE.Group();
  readonly soleil = new THREE.DirectionalLight(0xffffff, 1); readonly ambiance = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  /** vers la source de la lumière principale (soleil ou lune), jamais rasante */
  readonly dirLumiere = new THREE.Vector3(0, 1, 0);
  readonly bruit = creerBruit();
  /** valeurs courantes de la météo et de l'étalonnage, relues par weather.ts et post.ts */
  readonly temps = {} as Record<CleMeteo, number>;
  readonly etalonnage = { saturation: 1, contraste: 1, ombres: new C(1, 1, 1), lumieres: new C(1, 1, 1), rayons: 0, exposition: 1 };
  readonly particules = { feuilles: 0, pollen: 0, lucioles: 0, braises: 0, cendres: 0, neige: 0, poussiere: 0 };
  donjon: AmbianceDonjon | null = null; jour = 1; eclair = 0; readonly eclairDir = new THREE.Vector3(0, 0.3, 1).normalize();
  /** uniformes du brouillard et des ombres de nuages, branchés par ctx.prepare() */
  readonly uniforms = {
    r_brume: { value: new C() }, r_brumeSoleil: { value: new C() }, r_soleilDir: { value: new THREE.Vector3(0, 1, 0) }, r_brumeForme: { value: new V4(0.001, 0.01, 0, 6000) },
    r_zenith: { value: new C() }, r_horizon: { value: new C() }, r_voile: { value: 0 },
    r_bruit: { value: null as THREE.Texture | null }, r_ombreNuage: { value: new V4() },      // décalage x, z, seuil, force
  };
  private u: Record<string, THREE.IUniform>;
  private zone = Float32Array.from(PLAT_ZONES.valdore); private meteo = Float32Array.from(PLAT_METEO.clair);
  private ph = [0, 0, 1, 0]; private dirSoleil = new THREE.Vector3(); private dirLune = new THREE.Vector3();
  private voute: THREE.Mesh; private quad = new FullScreenQuad();
  private cartes: THREE.WebGLRenderTarget[] = []; private derives = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()]; private derive = new THREE.Vector2(); private carreau = 0;
  private volume!: THREE.WebGL3DRenderTarget; private matNuages: THREE.ShaderMaterial;
  private env: THREE.WebGLCubeRenderTarget; private source: THREE.WebGLCubeRenderTarget; private matEnv: THREE.ShaderMaterial; private matFlou: THREE.ShaderMaterial; private etapeEnv = 0;
  private renderer: THREE.WebGLRenderer; private shared: SharedUniforms; private solY = 0; private age = 0; private frais = true;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, shared: SharedUniforms) {
    this.renderer = renderer; this.shared = shared;
    for (const k of METEOS) this.temps[k] = 0;
    this.uniforms.r_bruit.value = this.bruit;
    const c = () => ({ value: new C() });
    this.u = {
      ...this.uniforms, uZenith: this.uniforms.r_zenith, uHorizon: this.uniforms.r_horizon, uLueur: c(), uNuageJour: c(), uNuageOmbre: c(), uCielForme: { value: new V4() }, uCarteA: { value: null }, uCarteB: { value: null }, uBruit: { value: this.bruit },
      uDecal: { value: new V4() }, uFondu: { value: 1 }, uEclairDir: { value: this.eclairDir }, uTemps: shared.uTime, uNuit: { value: 0 }, uAurore: { value: 0 }, uVent: { value: this.derive }, uAstre: { value: new THREE.Vector3() }, uLune: { value: this.dirLune },
      uDisque: c(), uEtoiles: { value: new THREE.Matrix3() }, uFace: { value: 0 }, uSolCol: c(), uPlancher: c(), uDonjon: { value: new V4() }, uFeu: { value: new C('#ff9a48') },
    };
    const inverse = renderer.capabilities.reversedDepthBuffer;
    this.voute = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, fragmentShader: FRAG_VOUTE,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = vec4(p.xy, ${inverse ? '0.' : 'p.w * .9999999'}, p.w); }`,
    }));
    this.voute.frustumCulled = false; this.voute.renderOrder = 900; this.voute.name = 'voute';     // dernier objet opaque : seuls les pixels de ciel visibles coûtent
    this.groupe.add(this.voute, this.soleil, this.soleil.target, this.ambiance); this.groupe.name = 'ciel';
    scene.add(this.groupe);
    this.matNuages = plein(FRAG_NUAGES, { uVol: { value: null }, uBruit: { value: this.bruit }, uSoleil: { value: new THREE.Vector3() }, uP: { value: new V4() }, uDerive: { value: new THREE.Vector2() } });
    this.matEnv = plein(FRAG_ENV, this.u); this.matFlou = plein(FRAG_FLOU, { uFace: { value: 0 }, uRug: { value: 0 }, uTaille: { value: TAILLE_ENV }, uSource: { value: null } });
    const cube = (mips: boolean) => new THREE.WebGLCubeRenderTarget(TAILLE_ENV, { type: THREE.HalfFloatType, generateMipmaps: mips, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
    this.source = cube(true); this.env = cube(false);
    // three lit directement une carte marquée PMREM : un niveau par rugosité, selon la même loi que son générateur
    for (let l = 0; l < NB_LOD; l++) this.env.texture.mipmaps.push({ width: TAILLE_ENV >> l, height: TAILLE_ENV >> l } as any);
    (this.env.texture as any).isPMREMTexture = true; this.env.texture.name = 'PMREM.ciel';
    this.matFlou.uniforms.uSource.value = this.source.texture;
    scene.environment = this.env.texture;
    this.creerVolume();
  }
  private creerVolume() {
    const n = 96, rt = this.volume = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
    Object.assign(rt.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m = this.quad.material = plein(FRAG_VOLUME, { z: { value: 0 } });
    for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + 0.5) / n; this.renderer.setRenderTarget(rt, i); this.quad.render(this.renderer); }
    this.renderer.setRenderTarget(null); m.dispose();
    this.matNuages.uniforms.uVol.value = rt.texture;
  }

  regler(q: Quality) {
    const n = q.level === 'basse' ? 1024 : q.level === 'moyenne' ? 1536 : 2048;
    this.matNuages.uniforms.uP.value.w = q.level === 'basse' ? 26 : q.level === 'moyenne' ? 36 : 48;
    this.uniforms.r_brumeForme.value.w = q.viewDist;
    if (this.cartes[0]?.width === n) return;
    for (const c of this.cartes) c.dispose();
    this.cartes = [0, 1, 2].map(() => { const c = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false }); c.scissorTest = true; return c; });
    this.frais = true;
  }

  /** Changement de lieu : la nouvelle ambiance s'applique d'un coup. theme null = monde ouvert. */
  lieu(theme: DungeonTheme | null, zone: ZoneId = 'valdore') {
    this.donjon = theme ? DONJONS[theme] : null;
    this.zone.set(PLAT_ZONES[zone]); this.age = 0; this.eclair = 0; this.frais = true;
    this.voute.visible = !theme;
  }

  private teinte(i: number, out: THREE.Color) {
    const z = this.zone, p = this.ph; let r = 0, g = 0, b = 0;
    for (let k = 0; k < 4; k++) { const w = p[k], o = i * 12 + k * 3; r += w * z[o]; g += w * z[o + 1]; b += w * z[o + 2]; }
    return out.setRGB(r, g, b);
  }

  /** solY : altitude du sol sous le joueur (le brouillard s'y accroche). camY : altitude de l'œil ; vue d'en haut, la brume devient une nappe basse au lieu de tout blanchir. k : intensité de la météo, 0..1. */
  maj(dt: number, heure: number, kind: MeteoKind, k: number, zone: ZoneId, solY: number, camY = solY) {
    const s = this.shared, u = this.u, tps = this.temps, neuf = this.age === 0, fz = neuf ? 1 : 1 - Math.exp(-dt / 2.2), fm = neuf ? 1 : 1 - Math.exp(-dt / 3.5);
    this.age += dt;
    const z = this.zone, cz = PLAT_ZONES[zone], m = this.meteo, cm = PLAT_METEO[kind], c0 = PLAT_METEO.clair;
    for (let i = 0; i < z.length; i++) z[i] += (cz[i] - z[i]) * fz;
    for (let i = 0; i < m.length; i++) m[i] += ((this.donjon ? c0[i] : c0[i] + (cm[i] - c0[i]) * k) - m[i]) * fm;
    for (let i = 0; i < METEOS.length; i++) tps[METEOS[i]] = m[i];
    this.solY = neuf ? solY : this.solY + (solY - this.solY) * (1 - Math.exp(-dt / 3));
    const sc = (i: number) => z[NT + 6 + i];
    s.uWind.value.z = tps.vent;
    this.eclair *= Math.exp(-dt * 7);
    this.donjon ? this.majDonjon(this.donjon) : this.majDehors(dt, heure, sc, THREE.MathUtils.smoothstep(camY - this.solY, 14, 110));
    s.uFogColor.value.copy(this.uniforms.r_brume.value); s.uFogDensity.value = this.uniforms.r_brumeForme.value.x;
    s.uSunDir.value.copy(this.dirLumiere); s.uSunColor.value.copy(this.soleil.color).multiplyScalar(this.soleil.intensity);
    s.uAmbient.value.copy(this.ambiance.color).lerp(this.ambiance.groundColor, 0.35).multiplyScalar(this.ambiance.intensity / Math.PI);
    this.soleil.target.position.copy(this.soleil.position).sub(this.dirLumiere);
  }
  /** Travail GPU du ciel (un carreau de nuages, une face de reflet) : appelé dans le rendu, pour être compté par le chronomètre. */
  dessiner() {
    const u = this.u;
    if (this.frais) { this.frais = false; this.toutCalculer(); } else { this.avancerNuages(); this.avancerEnv(); }
    u.uDecal.value.set(this.derive.x - this.derives[0].x, this.derive.y - this.derives[0].y, this.derive.x - this.derives[1].x, this.derive.y - this.derives[1].y);
    u.uFondu.value = this.carreau / (CARREAUX * CARREAUX);
  }

  private a = new C(); private b = new C();
  private majDehors(dt: number, heure: number, sc: (i: number) => number, vol: number) {
    const u = this.u, s = this.shared, t = this.temps, w = phases(heure, this.ph), g = this.uniforms, a = this.a, b = this.b;
    directionSoleil(heure, this.dirSoleil); directionLune(heure, this.dirLune);
    const jour = THREE.MathUtils.smoothstep(this.dirSoleil.y, -0.06, 0.16), nuit = 1 - THREE.MathUtils.smoothstep(this.dirSoleil.y, -0.14, 0.05), deJour = this.dirSoleil.y > 0;
    this.jour = jour; s.uNight.value = nuit;
    const couvert = Math.max(sc(2), t.couvert), gris = THREE.MathUtils.smoothstep(couvert, 0.55, 1) * 0.82, noir = 1 - 0.62 * t.sombre;
    const griser = (c: THREE.Color, force = gris) => { const l = (c.r * 0.3 + c.g * 0.55 + c.b * 0.15) * 0.92; c.r += (l * 0.95 - c.r) * force; c.g += (l - c.g) * force; c.b += (l * 1.06 - c.b) * force; return c.multiplyScalar(noir); };
    griser(this.teinte(0, u.uZenith.value)); griser(this.teinte(1, u.uHorizon.value));
    // ── lumière principale
    const force = deJour ? (w[0] * 1.6 + w[1] * 2.5 + w[2] * 3.9 + w[3] * 2.7) * THREE.MathUtils.smoothstep(this.dirSoleil.y, 0, 0.11) : 0.85 * THREE.MathUtils.smoothstep(this.dirLune.y, 0, 0.16);
    this.teinte(2, this.soleil.color); this.soleil.intensity = force * t.soleil;
    const d = this.dirLumiere.copy(deJour ? this.dirSoleil : this.dirLune); d.y = Math.max(d.y, 0.13); d.normalize();
    // ── ambiance : ciel au-dessus, rebond du sol éclairé en dessous
    const amb = (w[0] * 1.05 + w[1] * 1.05 + w[2] * 1.25 + w[3] * 1.05) * Math.PI * 0.62, couvreAmb = 1 + 0.28 * gris;
    this.ambiance.intensity = amb * couvreAmb * (1 - 0.34 * t.sombre);
    griser(this.teinte(3, this.ambiance.color), gris * 0.7).multiplyScalar(1 / noir); this.teinte(4, this.ambiance.groundColor).multiplyScalar(0.55 + 0.45 * t.soleil);
    // l'œil s'habitue : une ambiance sombre reste sombre, mais lisible
    const lumi = (c: THREE.Color) => c.r * 0.25 + c.g * 0.65 + c.b * 0.1, cle = lumi(this.ambiance.color) * this.ambiance.intensity / Math.PI + lumi(this.soleil.color) * this.soleil.intensity * d.y * 0.2;
    const expo = THREE.MathUtils.clamp(Math.pow(1 / Math.max(cle, 0.02), 0.36), 0.95, 2.3); this.etalonnage.exposition += (expo - this.etalonnage.exposition) * (this.frais ? 1 : 1 - Math.exp(-dt / 1.2));
    u.uPlancher.value.copy(this.ambiance.color).multiplyScalar(this.ambiance.intensity / Math.PI * 0.42);
    if (this.eclair > 0.003) { this.ambiance.color.lerp(a.setRGB(0.8, 0.9, 1), Math.min(0.85, this.eclair)); this.ambiance.intensity += this.eclair * 5; }
    // ── brouillard : sa teinte imposée suit la lumière du moment
    griser(this.teinte(5, g.r_brume.value), gris * 0.6);
    const z = this.zone, ref = z[5 * 12 + 6] * 0.3 + z[5 * 12 + 7] * 0.55 + z[5 * 12 + 8] * 0.15, lum = (g.r_brume.value.r * 0.3 + g.r_brume.value.g * 0.55 + g.r_brume.value.b * 0.15) / Math.max(0.05, ref), im = METEOS.length;
    b.setRGB(this.meteo[im], this.meteo[im + 1], this.meteo[im + 2]).multiplyScalar(Math.min(1, lum / Math.max(0.3, noir)));
    g.r_brume.value.lerp(b, t.teinter);
    if (this.eclair > 0.003) g.r_brume.value.lerp(a.setRGB(0.7, 0.8, 0.95), Math.min(0.5, this.eclair * 0.5));
    const soleil = a.copy(this.soleil.color).multiplyScalar(deJour ? 0.45 + 0.17 * this.soleil.intensity : 0.12);
    g.r_brumeSoleil.value.copy(g.r_brume.value).lerp(soleil, (deJour ? 0.75 : 0.35) * t.soleil);
    g.r_soleilDir.value.copy(deJour ? this.dirSoleil : this.dirLune);
    const voile = t.voile * (1 - 0.65 * vol), nappe = vol * Math.min(1, t.voile * 1.7), f = g.r_brumeForme.value; f.x = sc(0) * t.brume * (1 + 0.55 * w[1] + 0.25 * w[3] + 0.3 * w[0]); f.y = 1 / (sc(1) * (1 + 2.5 * t.voile * (1 - vol)) * (1 - 0.55 * nappe)); f.z = this.solY; f.x *= 1 - 0.5 * nappe; g.r_voile.value = voile;
    // ── ciel
    u.uLueur.value.copy(this.soleil.color).multiplyScalar(deJour ? 0.75 + 0.35 * w[2] : 0.14);
    const cirrus = 0.5 * (1 - gris) * (1 - nuit * 0.6);
    u.uCielForme.value.set(voile, (deJour ? 0.35 + 0.65 * (w[1] + w[3]) : 0.4) * t.soleil * THREE.MathUtils.smoothstep(deJour ? this.dirSoleil.y : this.dirLune.y, -0.1, 0.06), cirrus, this.eclair * 2.2);
    u.uNuageJour.value.copy(this.soleil.color).multiplyScalar((deJour ? 0.34 + 0.3 * force : 0.16) * (0.35 + 0.65 * t.soleil) * (1 - 0.35 * t.sombre));
    u.uNuageOmbre.value.copy(u.uZenith.value).lerp(u.uHorizon.value, 0.45).lerp(a.copy(this.ambiance.color), 0.35).multiplyScalar(0.78 * (1 - 0.5 * t.sombre));
    u.uNuit.value = nuit * (1 - 0.9 * gris); u.uAurore.value = t.aurore;
    u.uAstre.value.copy(this.dirSoleil); u.uDisque.value.copy(this.soleil.color).multiplyScalar(26 * t.soleil * t.soleil);
    this.matriceEtoiles(heure);
    u.uSolCol.value.copy(this.ambiance.groundColor).multiplyScalar(0.35 + 0.12 * this.soleil.intensity); u.uDonjon.value.x = 0;
    // ── étalonnage, particules, ombres de nuages
    const e = this.etalonnage; e.saturation = sc(4) * (1 - 0.14 * gris) * (1 - 0.1 * nuit); e.contraste = sc(5); e.ombres.setRGB(z[NT], z[NT + 1], z[NT + 2]); e.lumieres.setRGB(z[NT + 3], z[NT + 4], z[NT + 5]);
    e.rayons = sc(3) * t.soleil * (deJour ? 0.45 + 0.55 * (w[1] + w[3]) : 0.35) * (1 - t.voile);
    const p = this.particules, sec = 1 - Math.min(1, t.pluie * 2 + t.neige + t.sable);
    p.feuilles = Math.max(sc(6), t.feuilles); p.pollen = sc(7) * jour * sec; p.lucioles = sc(8) * nuit * sec; p.braises = Math.max(sc(9), t.braises); p.cendres = Math.max(sc(10), t.cendres); p.neige = Math.max(sc(11) * (1 - t.neige), 0); p.poussiere = 0;
    const vent = s.uWind.value, vit = 5 + 26 * vent.z; this.derive.x += vent.x * vit * dt; this.derive.y += vent.y * vit * dt;
    g.r_ombreNuage.value.set(this.derive.x, this.derive.y, 0.8 - 0.3 * couvert, deJour ? 0.62 * THREE.MathUtils.smoothstep(couvert, 0.08, 0.3) * (1 - THREE.MathUtils.smoothstep(couvert, 0.7, 0.92)) : 0);
  }
  private matriceEtoiles(heure: number) {
    const m = this.u.uEtoiles.value as THREE.Matrix3, a = heure * Math.PI / 12, c = Math.cos(a), si = Math.sin(a);
    m.set(c, si, 0, -si * 0.8, c * 0.8, 0.6, si * 0.6, -c * 0.6, 0.8);     // rotation autour d'un pôle incliné
  }
  private majDonjon(d: AmbianceDonjon) {
    const u = this.u, g = this.uniforms, e = this.etalonnage, p = this.particules;
    this.jour = 0; this.shared.uNight.value = 1;
    this.soleil.color.set(d.cle); this.soleil.intensity = d.force; this.dirLumiere.set(0.32, 0.9, 0.29).normalize();
    this.ambiance.color.set(d.ciel); this.ambiance.groundColor.set(d.sol); this.ambiance.intensity = 2; e.exposition = 1.25;
    g.r_brume.value.set(d.fond); g.r_brumeSoleil.value.copy(g.r_brume.value); g.r_soleilDir.value.copy(this.dirLumiere);
    g.r_brumeForme.value.x = d.densite; g.r_brumeForme.value.y = 1 / 60; g.r_brumeForme.value.z = this.solY; g.r_ombreNuage.value.w = 0; g.r_voile.value = -1;
    u.uHorizon.value.set(d.ciel); u.uSolCol.value.set(d.sol); u.uDonjon.value.x = 1;
    e.saturation = d.saturation; e.contraste = 1.06; e.ombres.set(d.ombres); e.lumieres.set(d.lumieres); e.rayons = 0;
    p.feuilles = p.pollen = p.lucioles = p.cendres = p.neige = 0; p.braises = d.braises; p.poussiere = d.poussiere;
  }

  // ── calculs étalés
  private avancerNuages(n = 1) {
    if (this.donjon) return;
    const m = this.matNuages.uniforms;
    for (let i = 0; i < n; i++) {
      if (this.carreau === CARREAUX * CARREAUX) {        // carte finie : elle devient la plus récente, la plus vieille sera recalculée
        this.carreau = 0;
        this.cartes.push(this.cartes.shift()!); this.derives.push(this.derives.shift()!);
        this.u.uCarteA.value = this.cartes[0].texture; this.u.uCarteB.value = this.cartes[1].texture;
      }
      if (this.carreau === 0) {                          // paramètres figés pour toute la carte : aucun raccord visible
        this.derives[2].copy(this.derive); m.uDerive.value.copy(this.derive); m.uSoleil.value.copy(this.dirLumiere);
        const c = Math.max(this.zone[NT + 6 + 2], this.temps.couvert); m.uP.value.x = 0.2 + 0.62 * c; m.uP.value.y = 1 + 1.6 * this.temps.sombre + 0.4 * c; m.uP.value.z = this.shared.uTime.value * 0.02;
      }
      const cible = this.cartes[2], t = cible.width / CARREAUX, k = this.carreau++;
      cible.scissor.set((k % CARREAUX) * t, Math.floor(k / CARREAUX) * t, t, t);
      this.renderer.setRenderTarget(cible); this.quad.material = this.matNuages; this.quad.render(this.renderer);
    }
  }
  private avancerEnv() {
    if (this.eclair > 0.02) return;       // les reflets gardent l'image d'avant l'éclair : une face à la fois, le flash laisserait un damier
    const e = this.etapeEnv, face = e % 6, l = Math.floor(e / 6) - 1, r = this.renderer;
    if (l < 0) { this.u.uFace.value = face; r.setRenderTarget(this.source, face); this.quad.material = this.matEnv; } else {
      const f = this.matFlou.uniforms, n = TAILLE_ENV >> l, lod = l / (NB_LOD - 1);
      f.uFace.value = face; f.uRug.value = 1 - Math.sqrt(1 - lod); this.env.viewport.set(0, 0, n, n);
      r.setRenderTarget(this.env, face, l); this.quad.material = this.matFlou;
    }
    this.quad.render(r);
    this.etapeEnv = (e + 1) % (6 * (NB_LOD + 1));
  }
  private toutCalculer() {
    this.carreau = 0; this.avancerNuages(CARREAUX * CARREAUX); this.avancerNuages(1); this.derives[0].copy(this.derives[1]); this.u.uCarteA.value = this.cartes[1].texture; this.carreau = 1;
    this.etapeEnv = 0; do this.avancerEnv(); while (this.etapeEnv);
  }
}
