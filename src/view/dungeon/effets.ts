// Air et feu des donjons : flammes, halos, puits de lumière, poussières, liquides, jets des pièges, marques au sol, portails, ciel des salles ouvertes.
import * as THREE from 'three';
import type { Donjon } from '../../world/dungeons';
import { CYCLE } from '../../world/dungeons/pieges';
import { rng } from '../../world/dungeons/hasard';
import type { ViewCtx } from '../types';
import type { Coque } from './coque';
import type { ThemeVue } from './themes';

const BRUIT = /* glsl */`
float h_(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float b_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h_(i), h_(i + vec2(1., 0.)), f.x), mix(h_(i + vec2(0., 1.)), h_(i + 1.), f.x), f.y); }
float f_(vec2 p) { return b_(p) * .55 + b_(p * 2.1 + 3.) * .3 + b_(p * 4.3 + 9.) * .15; }`;
const HAUT_V = '#include <common>\n#include <fog_pars_vertex>\nuniform float uT; ', HAUT_F = '#include <common>\n#include <fog_pars_fragment>\nuniform float uT; ' + BRUIT;
/** flammes : [taille, forme, force, pied de la flamme sous la lumière (m)] ; forme 0 flamme, 1 cierge, 2 halo seul */
const FLAMME: Record<string, [number, number, number, number?]> = { torche: [0.6, 0, 1, 0.42], brasero: [0.95, 0, 1.1, 0.34], vasque: [0.8, 0, 1.1, 0.42], foyer: [1.6, 0, 1.3, 0.4], bougies: [0.24, 1, 1, 0.15], chandelle: [0.2, 1, 1, 0.19], applique: [0.3, 1, 1, 0.26], lustre: [0.9, 2, 1], lanterne: [0.7, 2, 1], lanterne_sol: [0.8, 2, 1], lampe_seve: [0.9, 2, 1], cristal_flottant: [0.9, 2, 1.1], cristal: [1.9, 2, 0.7], forge: [3, 2, 0.8], coulee: [3, 2, 0.8], seve: [3, 2, 0.7], spore: [1.6, 2, 0.6], sacre: [2.6, 2, 0.6] };
const GENRE = { pics: 0, lames: 0, rochers: 0, feu: 1, gel: 2, poison: 3, lave: 4 } as const;

export class Effets {
  readonly groupe = new THREE.Group(); private uT = { value: 0 }; private uSim = { value: 0 }; private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = []; private portails: { m: THREE.Mesh; boss: boolean; k: { value: number } }[] = [];
  constructor(private ctx: ViewCtx, readonly d: Donjon, readonly t: ThemeVue, private coque: Coque, ombres: [number, number, number, number][]) {
    this.groupe.name = 'donjon-effets'; this.ombres(ombres); this.liquides(); if (t.ciel && (d.theme === 'faille' || d.salles.some((s) => s.ouvert))) this.voute(); this.marques(); this.filets(); this.flammes(); this.jets(); if (t.puits) this.puits(t.puits); this.air(); this.portes();
  }
  private mat(v: string, f: string, u: Record<string, THREE.IUniform>, o: THREE.ShaderMaterialParameters = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: HAUT_V + v, fragmentShader: HAUT_F + f, uniforms: { uT: this.uT, uSim: this.uSim, ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o }); this.mats.push(m); return this.ctx.prepare(m);
  }
  private carres(n: number, at: Record<string, [number[], number]>, base: THREE.BufferGeometry = new THREE.PlaneGeometry(1, 1)) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a); g.instanceCount = n; for (const [k, [a, s]] of Object.entries(at)) g.setAttribute(k, new THREE.InstancedBufferAttribute(Float32Array.from(a), s)); this.geos.push(g); return g;
  }
  private met(g: THREE.BufferGeometry, m: THREE.Material, ordre = 5) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre; o.matrixAutoUpdate = false; this.groupe.add(o); return o; }

  private ombres(L: [number, number, number, number][]) {
    if (!L.length) return; const g = this.carres(L.length, { iP: [L.flatMap(([x, y, z, r]) => [x, y + 0.03, z, r]), 4] });
    this.met(g, this.mat('attribute vec4 iP; varying vec2 vU; void main() { vU = uv * 2. - 1.; vec4 mvPosition = viewMatrix * vec4(iP.xyz + vec3(position.x, 0., -position.y) * iP.w * 2., 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', 'varying vec2 vU; void main() { float a = smoothstep(1., .25, length(vU)); gl_FragColor = vec4(0., 0., 0., a * a * .62); }', {}, { blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1);
  }
  private flammes() {
    const P: number[] = [], C: number[] = [], c = new THREE.Color(), { d } = this; let n = 0;
    for (const l of d.lights) {
      const f = FLAMME[l.kind]; if (!f) continue; c.set(l.color); const y = l.y - (f[3] ?? 0) + (f[1] < 2 ? f[0] * 2.6 * 0.21 : 0);
      const pts = l.kind === 'bougies' ? [[0, 0], [0.2, -0.16], [-0.18, -0.1], [0.06, -0.25]] : l.kind === 'chandelle' ? [[0, 0]] : [[0, 0]]; for (const [a, b] of pts) { P.push(l.x + a, y + b, l.z + (a ? 0.1 : 0), f[0]); C.push(c.r * f[2], c.g * f[2], c.b * f[2], f[1]); n++; }
    }
    if (!n) return;
    this.met(this.carres(n, { iP: [P, 4], iC: [C, 4] }), this.mat(`attribute vec4 iP, iC; varying vec2 vU; varying vec4 vC; varying float vS; void main() { vU = uv * 2. - 1.; vC = iC; vC.rgb *= smoothstep(1.2, 3.4, distance(cameraPosition, iP.xyz)); vS = iP.x * 3.1 + iP.z * 7.7;
      vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), h = iC.w > 1.5 ? vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) : normalize(vec3(viewMatrix[0][1], 2., viewMatrix[2][1])); float k = iP.w * 2.6; vec3 p = iP.xyz + r * position.x * k + h * position.y * k + normalize(cameraPosition - iP.xyz) * .12;
      vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition; if (-mvPosition.z > 75.) gl_Position = vec4(2., 2., 2., 1.);\n#include <fog_vertex>\n}`,
    `varying vec2 vU; varying vec4 vC; varying float vS; void main() { float l = length(vU), halo = pow(max(0., 1. - l), 2.6); vec3 c = vC.rgb * halo * (vC.w > 1.5 ? .5 : .32);
      if (vC.w < 1.5) { vec2 p = vU * vec2(1.3, 1.) * 1.3; p.y += .55; float t = uT * (vC.w > .5 ? 1.2 : 2.2) + vS, y = clamp(p.y, 0., 1.4), n = f_(vec2(p.x * 2.4 + vS, p.y * 1.7 - t)), a = vC.w > .5 ? .25 : 1.; p.x += (n - .5) * .75 * y * a + sin(t * 1.7 + p.y * 2.) * .07 * y;
        float w = .34 * sqrt(max(0., 1. - y / 1.12)) * smoothstep(-.12, .16, p.y) * (vC.w > .5 ? .62 : 1.), q = 1. - smoothstep(w * .35, w + .01, abs(p.x) + (n - .5) * .22 * a * y); q *= smoothstep(-.12, .02, p.y) * (1. - smoothstep(.8, 1.12, y));
        float coeur = q * (1. - smoothstep(.1, .75, y + abs(p.x) * 1.2)); c += vC.rgb * q * 2.4 + mix(vC.rgb, vec3(1., .86, .55), .75) * coeur * 3.6; }
      gl_FragColor = vec4(c, 1.);\n#include <fog_fragment>\n}`, {}), 7);
  }
  private puits(c: string) {
    const P: number[] = [], Q: number[] = [], r = rng(this.d.seed + 3); let n = 0;
    for (const s of this.d.salles) { if (s.kind === 'couloir' || s.kind === 'tresor') continue; const k = s.kind === 'boss' ? 5 : 2; for (let i = 0; i < k; i++) { const a = r() * 6.28, q = (s.kind === 'boss' ? 0.55 : 0.35) * Math.min(s.hx, s.hz) * (0.4 + r() * 0.6), x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q, h = s.ouvert ? s.haut + 7 : this.coque.plafond(s, x, z) - s.y; P.push(x, s.y, z, 1.4 + r() * 1.6); Q.push(0.28, h, 0.16, r() * 50); n++; } }
    if (n) this.met(this.carres(n, { iP: [P, 4], iQ: [Q, 4] }), this.mat(`attribute vec4 iP, iQ; varying vec2 vU; varying float vS, vP; void main() { vU = vec2(uv.x * 2. - 1., uv.y); vS = iQ.w; vec3 a = vec3(iQ.x, 1., iQ.z) * iQ.y, b = iP.xyz + a * uv.y, l = normalize(cross(a, cameraPosition - b)); vec4 mvPosition = viewMatrix * vec4(b + l * position.x * 2. * iP.w * mix(1.35, .7, uv.y), 1.); vP = smoothstep(1.5, 9., -mvPosition.z); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      `uniform vec3 uC; varying vec2 vU; varying float vS, vP; void main() { float b = 1. - vU.x * vU.x, r = b_(vec2(vU.x * 3.2 + vS, uT * .07 + vS)) * .7 + b_(vec2(vU.x * 8. - vS, uT * .1)) * .3; gl_FragColor = vec4(uC * b * b * (.25 + r) * smoothstep(0., .3, vU.y) * (.35 + .65 * vU.y) * vP * .17, 1.);\n#include <fog_fragment>\n}`, { uC: { value: new THREE.Color(c) } }), 6);
  }
  private air() {
    const n = Math.round(620 * this.t.poussiere.n * (0.35 + 0.65 * this.ctx.quality.particles)), a = new Float32Array(n * 3), r = rng(11); for (let i = 0; i < n * 3; i++) a[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.geos.push(g); const q = this.t.poussiere;
    const o = new THREE.Points(g, this.mat(`uniform float uS, uTa, uPix; varying float vA; void main() { vec3 B = vec3(26., 11., 26.), v = vec3(sin(position.x * 40.) * .22, uS + sin(position.y * 70.) * .08, cos(position.z * 50.) * .22), p = position * B + v * uT; p.x += sin(uT * .5 + position.y * 30.) * .35; p = mod(p - cameraPosition + B * .5, B) - B * .5; float e = max(abs(p.x) / 13., max(abs(p.y) / 5.5, abs(p.z) / 13.)); vA = (1. - smoothstep(.7, 1., e)) * (.45 + .55 * sin(uT * (1. + position.x * 2.) + position.z * 60.));
      vec4 mvPosition = viewMatrix * vec4(p + cameraPosition, 1.); vA *= smoothstep(.6, 2.5, -mvPosition.z); gl_Position = projectionMatrix * mvPosition; gl_PointSize = clamp(uTa * uPix * (.55 + position.x) / -mvPosition.z, 1., 14.);\n#include <fog_vertex>\n}`,
      'uniform vec3 uC; varying float vA; void main() { float a = max(0., 1. - length(gl_PointCoord * 2. - 1.)); gl_FragColor = vec4(uC * a * a * max(vA, 0.), 1.);\n#include <fog_fragment>\n}', { uS: { value: q.sens }, uTa: { value: 0.026 * q.taille }, uPix: { value: this.ctx.renderer.domElement.height }, uC: { value: new THREE.Color(q.c).multiplyScalar(q.lueur * 0.7) } }));
    o.frustumCulled = false; o.renderOrder = 8; this.groupe.add(o);
  }
  /** nappes : eau peu profonde, bassins profonds, lave */
  private liquides() {
    const { d, t } = this, { w, h, ox, oz, T, W, Y, S } = d.champs, faire = (F: (k: number) => number, niveau: (k: number) => number, lave: boolean, opa: number) => {
      const P: number[] = [], B: number[] = [], I: number[] = [], vus = new Map<number, number>(), v = (k: number, y: number) => { let i = vus.get(k); if (i === undefined) { i = P.length / 3; vus.set(k, i); P.push(ox + (k % (w + 1)), y, oz + Math.floor(k / (w + 1))); B.push(F(k)); } return i; };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * (w + 1) + i, c = [k, k + 1, k + w + 2, k + w + 1]; if (!c.some((q) => F(q) > -0.6) || c.every((q) => S[q] < -1.5)) continue; const y = Math.max(...c.map(niveau)); if (!isFinite(y)) continue; const a = c.map((q) => v(q, y)); I.push(a[0], a[2], a[1], a[0], a[3], a[2]); }
      if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 1)), 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); this.geos.push(g);
      const m = new THREE.MeshStandardMaterial({ transparent: !lave, roughness: lave ? 0.85 : 0.07, metalness: 0, depthWrite: lave, opacity: opa }); this.mats.push(m); m.name = lave ? 'donjon-lave' : 'donjon-eau'; const uH = { value: new THREE.Color(t.liquide!.haut) }, uB = { value: new THREE.Color(t.liquide!.bas) };
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uT: this.uT, uH, uB }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB; varying float vB; varying vec3 vM;').replace('#include <project_vertex>', '#include <project_vertex>\nvB = aB; vM = transformed;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT; uniform vec3 uH, uB; varying float vB; varying vec3 vM; ${BRUIT}\nfloat q_(vec2 p) { return f_(p + vec2(uT * .06, uT * .04)) + f_(p * 1.7 - vec2(uT * .05, -uT * .07)); }`);
        if (lave) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec2 p = vM.xz * .32; vec2 g = vec2(f_(p + uT * .03), f_(p + 9. - uT * .025)); float n = f_(p * 1.4 + g * 2.2 + vec2(uT * .035, 0.)), v = 1. - abs(n * 2. - 1.); float chaud = smoothstep(.7, 1., v) + (1. - smoothstep(-.1, .8, vB)) * .5 + smoothstep(.64, .82, n) * .3; float croute = f_(p * 6. + g * 3.);
          diffuseColor.rgb = mix(vec3(.07, .035, .03), vec3(.16, .07, .05), croute); vec3 lv = mix(uB, uH, smoothstep(.3, 1.2, chaud)) * (chaud * 1.9 + .1) * (.85 + .15 * sin(uT * 1.3 + n * 9.));`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lv;');
        else s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `float bord = smoothstep(.0, 1.3, vB), ec = smoothstep(.5, .62, f_(vM.xz * 2.4 + uT * .12) + (.35 - vB) * .9) * (1. - smoothstep(.1, .8, vB)); diffuseColor.rgb = mix(uH, uB, .35 + .65 * bord) * .55; diffuseColor.rgb = mix(diffuseColor.rgb, uH * 1.3 + .18, ec * .55); diffuseColor.a = mix(.42, opacity, bord) + ec * .3;`)
          .replace('#include <normal_fragment_maps>', '{ vec2 p = vM.xz * .9; float e = .12, a = q_(p); vec3 n = normalize(vec3((a - q_(p + vec2(e, 0.))) * 1.1, 1., (a - q_(p + vec2(0., e))) * 1.1)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uH * .035;').replace('#include <aomap_fragment>', '{ float l = min(dot(reflectedLight.indirectSpecular, vec3(.3, .6, .1)), .5); reflectedLight.indirectSpecular = mix(uH, vec3(1.), .25) * l * .7; }'); // les foyers de l\'environnement ne se mirent pas dans l\'eau
      }; m.customProgramCacheKey = () => m.name; this.ctx.prepare(m); const o = this.met(g, m, lave ? 0 : 3); o.receiveShadow = true;
    };
    if (!t.liquide) return;
    if (d.liquide) { const niv = new Float32Array(T.length).fill(-Infinity); for (let k = 0; k < T.length; k++) if (T[k] > -1.6) { const p = d.proprio[k]; if (p >= 0) niv[k] = d.salles[p].y - (d.liquide === 'lave' ? 0.85 : 0.6); } faire((k) => T[k], (k) => niv[k], d.liquide === 'lave', 0.93); }
    if (W.some((y) => isFinite(y))) faire((k) => (isFinite(W[k]) ? (W[k] - Y[k]) * 3 : -9), (k) => W[k], false, 0.8);
  }
  /** eau ou lave qui coule des tuyaux, coquilles, creusets et gueules accrochés en hauteur */
  private filets() {
    const { d, t } = this, B: Record<string, [number, number, number]> = { tuyau: [3.05, 0.95, 0.36], coquille: [0.35, 0.45, 0.42], creuset_suspendu: [-2.45, 0, 0.16], crane_dragon: [0.75, 3.3, 0.55] }, lave = d.liquide === 'lave'; if (!t.liquide) return;
    const P: number[] = [], Q: number[] = [], S: number[] = []; let n = 0;
    for (const p of d.props) {
      const b = B[p.asset], sol = d.heightAt(p.x, p.z), y = p.y + (b?.[0] ?? 0) * p.s; if (!b || y < sol + (p.asset === 'crane_dragon' ? 4 : 1.2)) continue; const x = p.x + Math.sin(p.yaw) * b[1] * p.s, z = p.z + Math.cos(p.yaw) * b[1] * p.s, av = b[1] ? 0.55 : 0, fx = x + Math.sin(p.yaw) * av, fz = z + Math.cos(p.yaw) * av;
      const bas = d.espace.bil(d.champs.T, fx, fz) > 0.2 ? d.heightAt(fx, fz) - (lave ? 0.85 : 0.6) : Math.max(d.heightAt(fx, fz), d.waterAt(fx, fz)), r = b[2] * p.s * (p.asset === 'tuyau' ? 1 : 0.85); if (y - bas < 0.8) continue;
      P.push(x, y, z, r); Q.push(Math.sin(p.yaw) * av, y - bas, Math.cos(p.yaw) * av, n * 3.7); S.push(fx, bas + 0.04, fz, r * 2.6); n++;
    }
    if (!n) return; const uH = { value: new THREE.Color(t.liquide.haut) }, uB = { value: new THREE.Color(t.liquide.bas) }, melange = { blending: lave ? THREE.NoBlending : THREE.NormalBlending, depthWrite: lave, transparent: !lave };
    this.met(this.carres(n, { iP: [P, 4], iQ: [Q, 4] }, new THREE.PlaneGeometry(1, 1, 4, 10)), this.mat(`attribute vec4 iP, iQ; varying vec2 vU; varying float vS, vL; void main() { vU = vec2(uv.x * 2. - 1., 1. - uv.y); vS = iQ.w; vL = iQ.y; float k = vU.y, a = sqrt(k); vec3 c = iP.xyz + vec3(iQ.x * a, -iQ.y * k, iQ.z * a), v = cameraPosition - c, l = normalize(vec3(v.z, 0., -v.x)), f = normalize(vec3(v.x, 0., v.z)); float r = iP.w * (1. - .3 * smoothstep(0., .5, k) + .35 * smoothstep(.75, 1., k)) * (1. + .08 * sin(k * 9. - uT * 6. + iQ.w)); c += l * vU.x * r + f * sqrt(max(0., 1. - vU.x * vU.x)) * r * .6; vec4 mvPosition = viewMatrix * vec4(c, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      `uniform vec3 uH, uB; varying vec2 vU; varying float vS, vL; void main() { float y = vU.y * vL, e = 1. - vU.x * vU.x, n = f_(vec2(vU.x * 2.6 + vS, y * .55 - uT * ${lave ? '1.1' : '3.4'})), m = f_(vec2(vU.x * 6. + vS, y * 1.3 - uT * ${lave ? '1.7' : '5.2'})); if (e < .12 + .5 * (n - .35) * (.4 + vU.y)) discard; ${lave ? 'gl_FragColor = vec4(mix(uB, uH, smoothstep(.25, .75, n * .6 + m * .5) * (.4 + .6 * e)) * (.7 + 2.1 * e * smoothstep(.3, .8, n * .5 + m * .5)), 1.);' : 'float g = smoothstep(.45, .8, m * .6 + n * .5) + .35 * smoothstep(.7, 1., vU.y); gl_FragColor = vec4(mix(uB * .8 + uH * .25, uH * .7 + .28, clamp(g, 0., 1.)) * .55, clamp(.45 + .5 * g, 0., .92) * smoothstep(.1, .35, e));'}\n#include <fog_fragment>\n}`, { uH, uB }, { ...melange, side: THREE.DoubleSide }), 4);
    this.met(this.carres(n, { iP: [S, 4] }), this.mat('attribute vec4 iP; varying vec2 vU; varying float vS; void main() { vU = uv * 2. - 1.; vS = iP.x; vec4 mvPosition = viewMatrix * vec4(iP.xyz + vec3(position.x, 0., -position.y) * iP.w * 2., 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      `uniform vec3 uH; varying vec2 vU; varying float vS; void main() { float l = length(vU), n = f_(vec2(atan(vU.y, vU.x) * 2. + vS, l * 3. - uT * 1.6)), a = smoothstep(1., .2, l + (n - .5) * .7) * (.35 + .65 * smoothstep(.4, .7, n)); ${lave ? 'gl_FragColor = vec4(uH * a * 1.6, 1.);' : 'gl_FragColor = vec4(uH * .45 + .2, a * .6);'}\n#include <fog_fragment>\n}`, { uH }, { blending: lave ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 4);
  }
  /** zones de piège : bandes au sol qui s'allument avant la frappe (forme ET couleur) */
  private marques() {
    const H = this.d.hazards.filter((h) => h.kind !== 'lames'); if (!H.length) return; const c = new THREE.Color(), col = { pics: '#ffb070', rochers: '#ffb070', feu: '#ff7a2a', gel: '#a8dcff', poison: '#b4e04a', lave: '#ff5a18', lames: '#ffffff' };
    this.met(this.carres(H.length, { iP: [H.flatMap((h) => [h.x, this.d.heightAt(h.x, h.z) + 0.06, h.z, h.yaw]), 4], iQ: [H.flatMap((h) => [h.hx, h.hz, h.period, h.phase]), 4], iC: [H.flatMap((h) => { c.set(col[h.kind]); return [c.r, c.g, c.b]; }), 3], iK: [H.flatMap((h) => { const k = CYCLE[h.kind]; return [k.avert, k.debut, k.fin]; }), 3] }), this.mat(`attribute vec4 iP, iQ; attribute vec3 iC, iK; uniform float uSim; varying vec2 vU; varying vec4 vQ; varying vec3 vC, vK; void main() { vec2 l = position.xy * 2. * iQ.xy; float s = sin(iP.w), c = cos(iP.w); vU = l; vQ = vec4(iQ.xy, fract((uSim + iQ.w) / iQ.z), 0.); vC = iC; vK = iK; vec4 mvPosition = viewMatrix * vec4(iP.xyz + vec3(l.x * c + l.y * s, 0., -l.x * s + l.y * c), 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      `varying vec2 vU; varying vec4 vQ; varying vec3 vC, vK; void main() { vec2 e = vQ.xy - abs(vU); float b = min(e.x, e.y), q = vQ.z, av = smoothstep(vK.x, vK.x + .04, q) * (1. - smoothstep(vK.z, vK.z + .05, q)), pr = clamp((q - vK.x) / (vK.y - vK.x), 0., 1.); float cadre = smoothstep(.0, .05, b) * (1. - smoothstep(.09, .16, b)), h = smoothstep(.42, .5, abs(fract((vU.x + vU.y) * .9 - uT * .4) - .5)) * step(.16, b), n = .55 + .45 * f_(vU * 3.);
      gl_FragColor = vec4(vC * n * (cadre * (.05 + av * 1.5) + h * av * (.18 + .5 * pr) + av * pr * .16), 1.);\n#include <fog_fragment>\n}`, {}, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 2);
  }
  /** jets des buses et geysers : tout est calculé sur la carte graphique à partir de l'horloge du piège */
  private jets() {
    const P: number[] = [], Q: number[] = [], K: number[] = [], r = rng(4), nb = this.ctx.quality.particles < 0.5 ? 7 : 13; let n = 0;
    for (const h of this.d.hazards) { const g = GENRE[h.kind]; if (!g) continue; const s = Math.sin(h.yaw), c = Math.cos(h.yaw), pas = g === 4 ? 2.4 : 1.5, nx = Math.max(1, Math.round((2 * h.hx) / pas)), nz = Math.max(1, Math.round((2 * h.hz) / pas)), y = this.d.heightAt(h.x, h.z), k = CYCLE[h.kind];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = ((i + 0.5) / nx * 2 - 1) * h.hx, b = ((j + 0.5) / nz * 2 - 1) * h.hz; for (let q = 0; q < nb; q++) { P.push(h.x + c * a + s * b, y + 0.08, h.z - s * a + c * b, g); Q.push(h.period, h.phase, (q + r() * 0.6) / nb, r()); K.push(k.avert, k.debut, k.fin); n++; } } }
    if (!n) return;
    this.met(this.carres(n, { iP: [P, 4], iQ: [Q, 4], iK: [K, 3] }), this.mat(`attribute vec4 iP, iQ; attribute vec3 iK; uniform float uSim; varying vec2 vU; varying vec4 vC; varying float vS; void main() { vU = uv * 2. - 1.; float q = fract((uSim + iQ.y) / iQ.x), g = iP.w, on = smoothstep(iK.y - .02, iK.y + .02, q) * (1. - smoothstep(iK.z - .02, iK.z + .04, q)), av = smoothstep(iK.x, iK.x + .05, q) * (1. - on) * step(q, iK.z);
      float v = g < 1.5 ? 1.9 : g < 2.5 ? 1.3 : g < 3.5 ? .45 : 1.5, vie = fract(uT * v + iQ.z), H = g < 1.5 ? 2.9 : g < 2.5 ? 2.0 : g < 3.5 ? 1.7 : 3.4, a = iQ.w * 6.28, k = mix(.16 * av, 1., on); vec3 p = iP.xyz + vec3(cos(a), 0., sin(a)) * vie * (g > 2.5 ? .8 : .34) + vec3(0., vie * H * k, 0.); if (g > 3.5) p.y = iP.y + (vie * 4. - vie * vie * 3.6) * H * .8 * k; float t = (.28 + vie * (g > 2.5 && g < 3.5 ? 1.5 : .85)) * (.4 + .6 * k);
      vS = iQ.w * 40. + iQ.z * 9.; vC = vec4(g < 1.5 ? mix(vec3(1., .5, .14) * 1.5, vec3(.8, .12, .02), smoothstep(0., .8, vie)) : g < 2.5 ? vec3(.42, .72, .95) * .75 : g < 3.5 ? vec3(.34, .42, .12) * .16 : mix(vec3(1., .42, .1) * 2., vec3(.8, .1, .02), vie), (on + av * .3) * (1. - vie) * smoothstep(0., .12, vie));
      vC.a *= smoothstep(1.5, 5., distance(cameraPosition, p)); vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec4 mvPosition = viewMatrix * vec4(p + (R * position.x + U * position.y) * t * 2., 1.); gl_Position = vC.a < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      `varying vec2 vU; varying vec4 vC; varying float vS; void main() { float n = f_(vU * 1.5 + vS + vec2(0., -uT * .8)), a = smoothstep(1., .1, length(vU) + (n - .5) * 1.1); gl_FragColor = vec4(vC.rgb * a * a * vC.a, 1.);\n#include <fog_fragment>\n}`, {}), 6);
  }
  private portes() {
    const { d } = this, g = new THREE.CircleGeometry(1.62, 40); this.geos.push(g);
    for (const [p, dos, boss] of [[d.exit!, 0, true], [d.entry, -1.7, false]] as const) { const k = { value: boss ? 0 : 1 }, m = this.met(g, this.mat('varying vec2 vU; varying float vP; void main() { vU = uv * 2. - 1.; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vP = smoothstep(2.5, 7., -(modelViewMatrix * vec4(0., 0., 0., 1.)).z); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', `uniform float uK; uniform vec3 uC; varying vec2 vU; varying float vP; void main() { float l = length(vU), a = atan(vU.y, vU.x); float n = f_(vec2(a * 1.6 + l * 4. - uT * .7, l * 3. + uT * .5)) * .6 + f_(vec2(l * 6. - uT, a * 2.5)) * .4, r = smoothstep(1., .93, l); vec3 c = uC * (pow(n, 2.2) * 2.6 + .1 + .9 * smoothstep(.7, 1., l) + .8 * smoothstep(.5, 0., l) * n); gl_FragColor = vec4(c * r * uK * vP, 1.);\n#include <fog_fragment>\n}`, { uK: k, uC: { value: new THREE.Color(boss ? '#ffd88a' : '#a8d0c0') } }, { side: THREE.DoubleSide }), 6); m.position.set(p.x + Math.sin(p.yaw) * dos, d.heightAt(p.x, p.z) + 2.05, p.z + Math.cos(p.yaw) * dos); m.rotation.y = p.yaw; m.scale.set(0.93, 1.42, 1); m.updateMatrix(); this.portails.push({ m, boss, k }); }
  }
  /** ciel des salles ouvertes : peint, sans soleil franc ; étoiles et nébuleuse pour la faille */
  private voute() {
    const [a, b, c] = this.t.ciel!, g = new THREE.SphereGeometry(1, 48, 24); this.geos.push(g); const faille = this.d.theme === 'faille', mont = !faille && this.d.theme !== 'temple';
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: this.uT, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 400., 1.); }',
      fragmentShader: `uniform float uT; uniform vec3 uA, uB, uC; varying vec3 vD; ${BRUIT} void main() { vec3 d = normalize(vD); float h = d.y, az = atan(d.z, d.x); ${faille ? `float n = f_(d.xy * 1.7 + d.z * vec2(1.1, -.7) + uT * .004), m = f_(d.zy * 2.9 + d.x * vec2(-.9, 1.3) + n * 1.6 - uT * .006), o = f_(d.xz * 6.5 + d.y * vec2(3.1, 2.3) + m * 1.4), v = smoothstep(.4, .82, n * .5 + m * .38 + o * .2); vec3 c = mix(uC, uB, v * .9 + .12 * (1. - abs(h))); c += uA * pow(v, 3.) * .75 + vec3(1., .72, .32) * pow(smoothstep(.5, .95, m * n * 1.75), 2.) * .55;
          vec2 e = vec2(az * 70., h * 105.); vec2 i = floor(e), f = fract(e) - .5; float s = h_(i); c += step(.965, s) * smoothstep(.05 + .2 * h_(i + 11.) * h_(i + 11.), .0, length(f - (vec2(h_(i + 3.), h_(i + 7.)) - .5) * .5)) * (.8 + .5 * sin(uT * 2. + s * 90.)) * vec3(1., .94, .8) * 1.6; c *= .72;` : `float n = f_(d.xz / (max(h, .02) + .3) * 1.4 + uT * .006), m = f_(d.xz / (max(h, .02) + .3) * 3.3 - uT * .008); vec3 c = mix(uA, uB, smoothstep(-.05, .45, h)); c = mix(c, uC, smoothstep(.35, 1., h)); c = mix(c, uA * 1.12, smoothstep(.45, .8, n * .65 + m * .4) * .55 * smoothstep(0., .2, h)); ${mont ? 'for (int k = 0; k < 3; k++) { float q = float(k), r = .2 - q * .055 + (abs(b_(vec2(az * (3. + q * 2.) + q * 7., q)) - .5) + b_(vec2(az * 11. + q * 3., q)) * .16) * .26; c = mix(c, mix(uB, uC, .35 + q * .28), 1. - smoothstep(r - .004, r + .004, h)); }' : ''}`}
        gl_FragColor = vec4(c, 1.); }` });
    this.mats.push(m); this.met(g, m, -10).name = 'donjon-ciel';
  }
  maj(dt: number, t: number, boss: boolean) { this.uT.value = (this.uT.value + dt) % 3600; this.uSim.value = t % 21600; for (const p of this.portails) { if (p.boss) p.k.value += ((boss ? 1 : 0) - p.k.value) * Math.min(1, dt * 1.5); p.m.visible = p.k.value > 0.01; } }
  dispose() { for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); this.groupe.removeFromParent(); this.groupe.clear(); }
}
