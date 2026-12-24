// Herbe : brins instanciés par carrés dans une couronne autour de l'œil. Tout se passe sur la carte graphique : place, hauteur, couleur du sol, vent, pas du joueur.
// Densité et largeur varient en continu avec la distance : pas de frontière visible entre les trois maillages.
import * as THREE from 'three';
import type { Quality, ViewCtx } from '../types';
import { SANS_REFLET } from '../terrain';
import { GLSL_RELIEF, type Relief } from '../terrain/relief';
import { GLSL_VENT, oeil } from './matieres';

const DENS = 96;                                          // brins par m² aux pieds du joueur
/** [côté du carré, distance de fin, segments] ; la dernière ligne vaut pour les fleurs */
const COURONNES = [[4, 11, 3], [4, 27, 1], [8, 54, 1], [16, 1e9, 1]] as const;
/** densité relative 0..1 selon la distance ; même formule dans le nuanceur */
const dens = (d: number) => Math.min(1, 9 / Math.max(d, 1)) ** 1.45;

function touffe(cote: number, n: number, seg: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), nv = seg * 2 + 1, p = new Float32Array(n * nv * 3), b = new Float32Array(n * nv * 4), id = new Uint16Array(n * (seg * 2 - 1) * 3); let s = 7 + cote, k = 0;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    // les brins poussent par pieds de quelques-uns
    const pied = i % 5, seul = cote > 4, m = seul ? 0 : 0.17 / cote; if (!pied || seul) { cx = r(); cz = r(); ca = r(); } const x = cx + (r() - 0.5) * m * 2, z = cz + (r() - 0.5) * m * 2, a = (ca + pied * 0.21 + r() * 0.1) % 1, rang = i / n;
    for (let v = 0; v < nv; v++) { const q = i * nv + v; p[q * 3] = v === nv - 1 ? 0 : v & 1 ? 1 : -1; p[q * 3 + 1] = (v >> 1) / seg; b[q * 4] = x; b[q * 4 + 1] = z; b[q * 4 + 2] = a; b[q * 4 + 3] = rang; }
    const o = i * nv; for (let v = 0; v < seg - 1; v++) { const e = o + v * 2; id[k++] = e; id[k++] = e + 1; id[k++] = e + 2; id[k++] = e + 1; id[k++] = e + 3; id[k++] = e + 2; } const e = o + (seg - 1) * 2; id[k++] = e; id[k++] = e + 1; id[k++] = e + 2;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a_brin', new THREE.BufferAttribute(b, 4)); g.setIndex(new THREE.BufferAttribute(id, 1)); g.instanceCount = 0; return g;
}
let cx = 0, cz = 0, ca = 0;
/** Fleurs des prés : tige, cinq pétales, cœur. position.z = partie (0 tige, 1 pétale, 2 cœur) */
function fleurs(cote: number, n: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), f: number[] = [-1, 0, 0, 1, 0, 0, 0, 1, 0], id = [0, 1, 2]; for (let k = 0; k < 5; k++) { const a = k * 1.2566, o = f.length / 3; for (const [r, d] of [[0.16, 0], [0.86, -0.42], [1.02, 0], [0.86, 0.42]]) f.push(Math.cos(a + d) * r, Math.sin(a + d) * r, 1); id.push(o, o + 1, o + 2, o, o + 2, o + 3); } { const o = f.length / 3; for (let k = 0; k < 5; k++) f.push(Math.cos(k * 1.2566 + 0.6) * 0.3, Math.sin(k * 1.2566 + 0.6) * 0.3, 2); id.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 3, o + 4); }
  const nv = f.length / 3, p = new Float32Array(n * nv * 3), b = new Float32Array(n * nv * 4), I: number[] = []; let s = 77; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) { p.set(f, i * nv * 3); const x = r(), z = r(), a = r(); for (let v = 0; v < nv; v++) b.set([x, z, a, 0], (i * nv + v) * 4); for (const q of id) I.push(q + i * nv); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a_brin', new THREE.BufferAttribute(b, 4)); g.setIndex(I); g.instanceCount = 0; g.userData.nv = nv; return g;
}
const melanger = (n: number) => { const l = Array.from({ length: n }, (_, i) => i); let s = 5; for (let i = n - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };

const ML = 256, MZ = 128;                                 // masque des lieux occupés : pixels, mètres
export class Herbe {
  private masque = new THREE.DataTexture(new Uint8Array(ML * ML), ML, ML, THREE.RedFormat); private zone = new THREE.Vector2(1e9, 1e9);
  groupe = new THREE.Group(); private lots: { m: THREE.Mesh; g: THREE.InstancedBufferGeometry; d: Float32Array; b: THREE.InstancedBufferAttribute }[] = []; private uni; private portee = 90; private der = new Float32Array(16); private sale = true;
  constructor(private ctx: ViewCtx, relief: Relief, private dalles: { x: number; z: number; yaw: number; hx: number; hz: number }[]) {
    this.groupe.name = 'decor.herbe'; const s = ctx.shared;
    this.uni = { ...relief.uniforms, d_temps: s.uTime, d_vent: s.uWind, d_joueur: s.uPlayer, d_oeil: { value: oeil }, h_dens: { value: new THREE.Vector2(1, 90) }, h_neige: s.uSnow, h_masque: { value: this.masque }, h_zone: { value: this.zone } };
    COURONNES.forEach(([cote, , seg], i) => {
      const debut = i ? COURONNES[i - 1][1] - cote : 0, nominal = DENS * dens(Math.max(0, debut)), n = Math.round(cote * cote * nominal), g = touffe(cote, n, seg), d = new Float32Array(4096 * 4), b = new THREE.InstancedBufferAttribute(d, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a_carre', b);
      // rang mélangé : retirer les derniers rangs éclaircit sans trou
      const br = g.getAttribute('a_brin').array as Float32Array, l = melanger(n), nv = seg * 2 + 1; for (let q = 0; q < br.length / 4; q++) br[q * 4 + 3] = l[Math.floor(q / nv)] / n;
      this.poser(g, this.matiere(nominal, seg), i, d, b);
    });
    { const n = 40, g = fleurs(8, n), d = new Float32Array(512 * 4), b = new THREE.InstancedBufferAttribute(d, 4), br = g.getAttribute('a_brin').array as Float32Array, nv = g.userData.nv, l = melanger(n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a_carre', b); for (let q = 0; q < br.length / 4; q++) br[q * 4 + 3] = l[Math.floor(q / nv)] / n; this.poser(g, this.matiere(1, 0), COURONNES.length, d, b); }
    this.regler(ctx.quality);
  }
  private poser(g: THREE.InstancedBufferGeometry, mat: THREE.Material, i: number, d: Float32Array, b: THREE.InstancedBufferAttribute) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.layers.set(SANS_REFLET); m.renderOrder = -1e5 + i; m.name = 'herbe.' + i; this.groupe.add(m); this.lots.push({ m, g, d, b }); }
  regler(q: Quality) { this.portee = q.grassDist; this.uni.h_dens.value.set(q.grass, q.grassDist); this.sale = true; }
  private matiere(nominal: number, seg: number) {
    // rangée parmi les transparents (sans l'être) : dessinée après l'occlusion ambiante, qui noircirait chaque brin
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.NoBlending, forceSinglePass: true }); if (!seg) m.defines = { ...m.defines, FLEUR: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uni);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', /* glsl */`#include <common>
${GLSL_RELIEF}${GLSL_VENT}
attribute vec4 a_brin, a_carre; uniform sampler2D t_normales, t_splatA, t_splatB, t_bruit; uniform vec3 d_oeil; uniform vec2 h_dens, h_zone; uniform sampler2D h_masque; uniform float h_neige; varying vec3 h_couleur;
float h_hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
vec3 objectNormal = vec3(0., 1., 0.), transformed = vec3(0., -1e5, 0.); h_couleur = vec3(0.);
{
  // chaque carré est tourné d'un quart de tour au hasard : le motif ne se répète pas
  vec2 b = a_brin.xy; float q = floor(h_hash(a_carre.xy * .37) * 4.); if (q > 1.5) b = 1. - b; if (mod(q, 2.) > .5) b = vec2(b.y, 1. - b.x);
  vec2 p = a_carre.xy + b * a_carre.z; vec2 uv = p / (2. * t_forme.x) + .5; float d = distance(p, d_oeil.xz);
#ifdef FLEUR
  float dn = 1., garde = 1. - smoothstep(24., 42., d);
#else
  float dn = pow(min(1., 9. / max(d, 1.)), 1.45), garde = ${DENS.toFixed(1)} * dn / ${nominal.toFixed(4)} * h_dens.x;
#endif
  vec2 flou = (vec2(textureLod(t_bruit, p / 21., 0.).r, textureLod(t_bruit, p.yx / 21. + .5, 0.).r) - .5) * 3.4 / (2. * t_forme.x);
  if (a_brin.w < garde && d < h_dens.y * 1.02) {
    vec4 A = textureLod(t_splatA, uv + flou, 0.), B = textureLod(t_splatB, uv + flou * .55, 0.), N = textureLod(t_normales, uv, 0.); float ny = sqrt(max(.02, 1. - dot(N.xy, N.xy)));
    float m1 = textureLod(t_bruit, p / 233., 0.).r, m2 = textureLod(t_bruit, p / 57. + .37, 0.).r, m3 = textureLod(t_bruit, p / 1130. + .61, 0.).r, m4 = textureLod(t_bruit, p / 13., 0.).r;
    float roc = max(smoothstep(.12, .6, B.z), smoothstep(.17, .27, 1. - ny)), route = smoothstep(.05, .35, B.w + (m2 - .5) * .16), touffu = m4 * .55 + m2 * .45;
    vec2 eau = t_eauLisse(p); float y = t_hauteur(p), sec_ = eau.y < 14. && eau.x > y - .12 ? 0. : (1. - roc) * (1. - route); vec2 um = (p - h_zone) / 128. + .5; if (all(lessThan(abs(um - .5), vec2(.5)))) sec_ *= step(textureLod(h_masque, um, 0.).r, .5);
    float ang = a_brin.z * 6.2831853, t = position.y, S = max(.05, A.x + A.y + A.z + A.w + B.x + B.y); vec2 dir = vec2(cos(ang), sin(ang)); vec3 w = vec3(p.x, y - .03, p.y), nh = vec3(N.x, ny, N.y);
    float g = d_rafale(p);
#ifdef FLEUR
    // tapis de fleurs par taches : chaque tache a son espèce dominante
    float m5 = textureLod(t_bruit, p / 31. + .73, 0.).r, f1 = h_hash(b * 71.3 + 2.), f2 = h_hash(b * 31.7), tache = smoothstep(.46, .60, m5) * (A.x + A.y * .55 + A.z * .5) * sec_ * (1. - h_neige);
    if (f1 < tache * .95 + .05 * A.x * sec_) {
      float h = (.20 + .20 * f2 + .12 * m2) * smoothstep(garde, garde * .8, a_brin.w), e = fract(m1 * 7. + m4 * 1.2 + step(.72, f2) * .37) * 4.; vec3 c = e < 1. ? vec3(.85, .83, .76) : e < 2. ? vec3(.90, .55, .03) : e < 3. ? vec3(.22, .28, .85) : vec3(.80, .10, .05), co = e < 1. ? vec3(.85, .48, .02) : e < 2. ? vec3(.55, .22, .01) : e < 3. ? vec3(.10, .07, .30) : vec3(.03, .02, .02);
      if (A.y > .4) c = e < 2. ? vec3(.48, .16, .62) : e < 3. ? vec3(.95, .42, .04) : vec3(.80, .70, .45); else if (A.z > .4) c = e < 2. ? vec3(.70, .62, .85) : vec3(.86, .84, .70);
      vec2 b2 = d_vent.xy * h * (.06 + .5 * d_vent.z * g * g) + dir * h * .15 + vec2(sin(d_temps * 2.3 + p.x * 3.), cos(d_temps * 2.1 + p.y * 3.)) * .012; vec3 haut = w + vec3(b2.x, h, b2.y), nf = normalize(vec3(dir.x * .45, 1., dir.y * .45) + vec3(b2.x, 0., b2.y)), tf = normalize(cross(nf, vec3(0., 0., 1.))), bf = cross(nf, tf); float r = (.030 + .018 * f2) * (1. + d * .022);
      vec2 dj = p - d_joueur.xz; haut.y -= (1. - smoothstep(.12, .7, length(dj))) * step(abs(y - d_joueur.y), 1.2) * h * .8;
      if (position.z < .5) { vec2 co2 = normalize(vec2(-(d_oeil.z - p.y), d_oeil.x - p.x) + 1e-3); w = mix(w, haut, t); w.xz += co2 * position.x * .005 * (1. + d * .05); h_couleur = vec3(.09, .20, .03); objectNormal = nh; }
      else { float k = length(position.xy); w = haut + (tf * position.x + bf * position.y) * r + nf * r * (position.z > 1.5 ? .10 : .22 * k * k); h_couleur = position.z > 1.5 ? co : c * (.62 + .42 * k); objectNormal = normalize(nf + nh); }
      transformed = w;
    }
#else
    // [part de brins gardée, hauteur] par biome ; dans la neige, seules quelques touffes percent
    float vie = A.x + A.y * .85 + A.z * .8 + A.w * .55 * smoothstep(.57, .68, touffu) + B.x * .55 * smoothstep(.56, .68, touffu) + B.y * .06; vie *= sec_ * mix(.70, 1., smoothstep(.30, .50, touffu)) * mix(1., .5, h_neige);
    float h = (A.x * .44 + A.y * .40 + A.z * .72 + A.w * .36 + B.x * .34 + B.y * .24) / S * (.50 + .95 * m2) * (.62 + .76 * h_hash(b * 91.7 + a_brin.z)); h *= mix(.55, 1., smoothstep(.15, .7, vie)) * (1. - .45 * h_neige) * .88 * mix(.35, 1., smoothstep(1., 5., distance(vec3(p.x, y, p.y), d_oeil)));      // couchée devant l'œil : en contrebas elle boucherait la vue
    float seuil = h_hash(b * 57.3 + a_brin.z * 3.1), bord = 1. - smoothstep(h_dens.y * .72, h_dens.y, d); h *= bord * smoothstep(garde, garde * .75, a_brin.w);
    if (seuil < vie && h > .03) {
      float large = .0140 * pow(1. / dn, .76) / sqrt(max(h_dens.x, .25)) * (.7 + .7 * h_hash(b * 13.1)); vec2 cote = vec2(-dir.y, dir.x);
      // vu par la tranche un brin disparaît : on l'ouvre vers l'œil
      vec2 vers = normalize(d_oeil.xz - p + 1e-3); cote = normalize(mix(cote, vec2(-vers.y, vers.x) * sign(dot(cote, vec2(-vers.y, vers.x)) + 1e-4), .55));
      float courbe = (.18 + .50 * h_hash(b * 31.7)) * h; w.xz += cote * position.x * large * (1. - t * t * .85) + dir * courbe * t * t; w.y += h * t * (1. - .18 * t);
      float pli = (g * g * (.16 + .75 * d_vent.z) + .05 * sin(d_temps * (2.6 + 3. * d_vent.z) + p.x * 2.3 + p.y * 1.7)) * h * t * t; w.xz += d_vent.xy * pli; w.y -= pli * pli * .55 / max(h, .1);
      vec2 dj = w.xz - d_joueur.xz; float lj = length(dj), pj = (1. - smoothstep(.12, .85, lj)) * step(abs(y - d_joueur.y), 1.2); w.xz += dj / max(lj, .06) * pj * h * .75 * t; w.y -= pj * h * t * .72;
      transformed = w; objectNormal = normalize(nh + vec3(dir.x, 0., dir.y) * .26 * t + vec3(cote.x, 0., cote.y) * position.x * .20);
      // la racine a la couleur du sol, la pointe celle de la saison
      float sec = clamp((m3 - .5) * 1.1 + (m1 - .5) * .7 + (N.w - .5) * 1.6 + .5, 0., 1.), teinte = h_hash(b * 71.3 + 2.);
      vec3 sa = A.x * vec3(.137, .205, .035) * mix(vec3(.72, .95, .95), vec3(1.42, 1.1, .82), sec) + A.y * vec3(.199, .100, .020) * mix(vec3(.82, .95, 1.1), vec3(1.2, 1.08, .85), sec) + A.z * vec3(.075, .080, .02) + A.w * vec3(.55, .33, .12) + B.x * vec3(.60, .66, .70) + B.y * vec3(.08, .05, .035);
      vec3 po = A.x * mix(vec3(.20, .38, .06), vec3(.47, .50, .11), sec * .75 + teinte * .25) + A.y * mix(vec3(.60, .33, .06), vec3(.78, .54, .15), teinte) + A.z * mix(vec3(.19, .25, .06), vec3(.34, .32, .10), teinte) + A.w * vec3(.70, .52, .23) + B.x * vec3(.62, .58, .44) + B.y * vec3(.20, .13, .08);
      sa *= 1.3 / S; po /= S; h_couleur = mix(sa, po, pow(t, .9) * (.45 + .55 * bord)) * (.8 + .4 * mix(m1, m2, .45)) * mix(.92, 1.05, smoothstep(0., .5, t)) * (.86 + .28 * teinte); h_couleur = mix(h_couleur, vec3(.8, .85, .92), h_neige * t * .75);
    }
#endif
  }
}`)
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.)).xyz;').replace('#include <begin_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = transformed.y < -9e4 ? vec4(2., 2., 2., 1.) : projectionMatrix * mvPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 h_couleur;').replace('#include <map_fragment>', 'diffuseColor.rgb = h_couleur;');
    };
    m.customProgramCacheKey = () => `decor-herbe${nominal.toFixed(3)}|${seg}`; return this.ctx.prepare(m, { wet: true, wind: 'herbe' });
  }
  /** dessine maisons, troncs, rochers et dalles dans le masque quand l'œil s'est éloigné du centre */
  masquer(x: number, z: number) {
    if (Math.abs(x - this.zone.x) < 16 && Math.abs(z - this.zone.y) < 16) return; const cx = Math.round(x / 8) * 8, cz = Math.round(z / 8) * 8, d = this.masque.image.data as Uint8Array, K = ML / MZ, R = MZ / 2; this.zone.set(cx, cz); d.fill(0);
    const poser = (px: number, pz: number, r: number, dedans: (u: number, v: number) => boolean) => { const u0 = Math.max(0, Math.floor((px - r - cx + R) * K)), u1 = Math.min(ML - 1, Math.ceil((px + r - cx + R) * K)), v0 = Math.max(0, Math.floor((pz - r - cz + R) * K)), v1 = Math.min(ML - 1, Math.ceil((pz + r - cz + R) * K)); for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if (dedans((u + 0.5) / K + cx - R - px, (v + 0.5) / K + cz - R - pz)) d[v * ML + u] = 255; };
    const boite = (b: { x: number; z: number; yaw: number; hx: number; hz: number }) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); poser(b.x, b.z, Math.hypot(b.hx, b.hz) + 0.3, (u, v) => Math.abs(u * c - v * s) < b.hx + 0.1 && Math.abs(u * s + v * c) < b.hz + 0.1); };
    for (const c of this.ctx.world.collidersNear(cx, cz, R)) if (c.k === 'b') boite(c); else poser(c.x, c.z, c.r, (u, v) => u * u + v * v < c.r * c.r);
    for (const q of this.dalles) if (Math.abs(q.x - cx) < R + 8 && Math.abs(q.z - cz) < R + 8) boite(q);
    this.masque.needsUpdate = true;
  }
  choisir(cam: THREE.PerspectiveCamera, plans: Float32Array) {
    const e = cam.matrixWorld.elements, der = this.der; let bouge = this.sale; for (let i = 0; i < 16; i++) if (Math.abs(der[i] - e[i]) > 1e-5) bouge = true; if (!bouge) return; der.set(e); this.sale = false;
    const x = e[12], z = e[14], ys = this.ctx.world.heightAt(x, z), haut = e[13] - ys, P = this.portee; let deb = 0; if (haut < P) this.masquer(x, z);
    COURONNES.forEach(([c, fin0], i) => { const fin = Math.min(fin0, P); this.remplir(this.lots[i], c, i, haut < P && deb < P ? fin : 0, deb, x, z, plans); deb = fin; });
    this.remplir(this.lots[COURONNES.length], 8, -1, haut < 45 ? Math.min(44, P) : 0, 0, x, z, plans);
  }
  private remplir(lot: Herbe['lots'][number], c: number, i: number, fin: number, deb: number, x: number, z: number, plans: Float32Array) {
    let n = 0; const der = COURONNES.length - 1, g = i < 0 ? c : COURONNES[Math.min(i + 1, der)][0], X = (v: number) => Math.floor(v / g) * g, a1 = X(x + fin) + g, b1 = X(z + fin) + g, max = lot.d.length / 4;
    // carrés alignés sur la grille de la couronne suivante : ni trou ni recouvrement
    if (fin) for (let bz = X(z - fin); bz < b1 && n < max; bz += c) for (let bx = X(x - fin); bx < a1 && n < max; bx += c) {
      if (i >= 0 && i < der && !pris(bx, bz, g, x, z, fin)) continue; if (i > 0 && pris(bx, bz, c, x, z, deb)) continue;
      const mx = bx + c / 2, mz = bz + c / 2; if (Math.hypot(mx - x, mz - z) > fin + c) continue;
      const my = this.ctx.world.heightAt(mx, mz) + 0.4, R = c * 1.05 + 1; let dehors = false; for (let q = 0; q < 24; q += 4) if (plans[q] * mx + plans[q + 1] * my + plans[q + 2] * mz + plans[q + 3] < -R) { dehors = true; break; } if (dehors) continue;
      const o = n++ * 4; lot.d[o] = bx; lot.d[o + 1] = bz; lot.d[o + 2] = c;
    }
    lot.g.instanceCount = n; lot.m.visible = n > 0; if (n) { lot.b.clearUpdateRanges(); lot.b.addUpdateRange(0, n * 4); lot.b.needsUpdate = true; }
  }
}
/** la maille de côté g qui contient ce point est-elle dans le rayon r ? */
const pris = (x: number, z: number, g: number, cx: number, cz: number, r: number) => { const mx = (Math.floor(x / g) + 0.5) * g - cx, mz = (Math.floor(z / g) + 0.5) * g - cz; return mx * mx + mz * mz < r * r; };
