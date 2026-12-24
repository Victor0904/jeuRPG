// Images rémanentes : la silhouette exacte d'un corps, figée à un instant, qui s'efface en s'effilochant. Et la gangue de glace, qui moule
// ce même corps tant qu'il est gelé. Réserves : 8 images, 6 gangues.
import * as THREE from 'three';
import { GLSL_BRUME } from '../sky';
import type { ViewCtx } from '../types';
import type { Uni } from './moteur';

/** copie figée d'un squelette : three n'y touche plus */
class Pose extends THREE.Skeleton {
  constructor(n: number) { super([]); this.boneMatrices = new Float32Array(0); this.reserve(n); }
  private reserve(n: number) { const c = Math.max(4, Math.ceil(Math.sqrt(n * 4) / 4) * 4); this.boneTexture?.dispose(); this.boneMatrices = new Float32Array(c * c * 4); this.boneTexture = new THREE.DataTexture(this.boneMatrices, c, c, THREE.RGBAFormat, THREE.FloatType); }
  copie(s: THREE.Skeleton) { const m = s.boneMatrices!; if (m.length > this.boneMatrices!.length) this.reserve(m.length / 16); this.boneMatrices!.set(m); this.boneTexture!.needsUpdate = true; }
  update() { /* pose figée */ }
}
export interface Fantome { groupe: THREE.Group; peaux: THREE.SkinnedMesh[]; raides: THREE.Mesh[]; u: { uVieF: { value: number }; uClair: { value: THREE.Color }; uSombre: { value: THREE.Color }; uForce: { value: number }; uGlace: { value: number } }; t0: number; vie: number; vx: number; vy: number; vz: number }

const IMAGES = 8, GANGUES = 6;
export class Fantomes {
  readonly groupe = new THREE.Group(); private L: Fantome[] = []; private i = 0; private j = 0; private vide = new THREE.BufferGeometry();
  constructor(ctx: ViewCtx, commun: Uni, private horloge: { value: number }) {
    this.groupe.name = 'vfx.fantomes'; this.vide.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); this.vide.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); this.vide.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4)); this.vide.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(12), 4));
    for (let k = 0; k < IMAGES + GANGUES; k++) {
      const u = { uVieF: { value: 1 }, uClair: { value: new THREE.Color() }, uSombre: { value: new THREE.Color() }, uForce: { value: 1 }, uGlace: { value: k < IMAGES ? 0 : 1 } };
      const mat = ctx.prepare(new THREE.ShaderMaterial({
        uniforms: { uBruits: commun.uBruits, uT: commun.uT, uNuit: commun.uNuit, ...u }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n${GLSL_BRUME} uniform float uGlace, uVieF; varying vec3 vN, vV, vM; varying float vB;
void main() {\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>
  vec4 m = modelMatrix * vec4(transformed, 1.); vM = m.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); vV = cameraPosition - m.xyz; m.xyz += uGlace * (vN * .035 + normalize(vV) * .07); vM = m.xyz; vB = r_brumeForce(m.xyz - cameraPosition, cameraPosition.y); gl_Position = projectionMatrix * viewMatrix * m; }`,
        fragmentShader: `uniform sampler2D uBruits; uniform vec3 uClair, uSombre; uniform float uVieF, uForce, uT, uGlace, uNuit; varying vec3 vN, vV, vM; varying float vB;
void main() {
  if (uGlace > .5) { // facettes franches, veines blanches, reflets d'arête : on devine le corps au travers
    vec3 g = normalize(cross(dFdx(vM), dFdy(vM))), q = floor(g * 2.2 + .5), w = abs(g); vec2 p = w.y > .6 ? vM.xz : w.x > w.z ? vM.zy : vM.xy; vec3 m = texture2D(uBruits, p * .62).rgb; float f = 1. - abs(dot(normalize(vN), normalize(vV))), veine = smoothstep(.13, .02, m.g), pan = fract(dot(q, vec3(.37, .59, .23)) + floor(m.g * 5.) * .21);
    float a = clamp(.5 + .3 * f + .4 * veine, 0., .92) * smoothstep(0., .3, uVieF * 6. - (1. - m.r)); vec3 c = mix(uSombre, uClair, clamp(.12 + .5 * pan + .6 * f * f + veine, 0., 1.)); c += uClair * smoothstep(.9, 1., pan + .3 * f) * .5; gl_FragColor = vec4(c * uForce * (1. - .62 * uNuit) * a * (1. - vB), a); return;
  }
  float f = 1. - abs(dot(normalize(vN), normalize(vV))), n = texture2D(uBruits, vec2(vM.x + vM.z, vM.y - uT * .25) * .55).r, a = smoothstep(uVieF * 1.15 - .2, uVieF * 1.15 + .05, n * .8 + .12) * (.5 + .5 * f * f) * (1. - uVieF * .5); if (a < .01) discard; vec3 c = mix(uSombre * .55, uClair, smoothstep(.15, .85, f + (n - .5) * .5)); gl_FragColor = vec4(c * uForce * (1. - .42 * uNuit) * a * (1. - vB), a * .65); }`,
      }));
      const g = new THREE.Group(); g.visible = false; const peaux = [0, 1, 2].map(() => { const m = new THREE.SkinnedMesh(this.vide, mat); m.bindMode = THREE.DetachedBindMode; m.skeleton = new Pose(70); m.frustumCulled = false; m.renderOrder = 21; m.matrixAutoUpdate = false; g.add(m); return m; }), raides = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(this.vide, mat); m.frustumCulled = false; m.renderOrder = 21; m.matrixAutoUpdate = false; g.add(m); return m; });
      this.groupe.add(g); this.L.push({ groupe: g, peaux, raides, u, t0: 0, vie: 0, vx: 0, vy: 0, vz: 0 });
    }
  }
  /** moule de glace sur un corps immobile ; le rendre : f.vie = 0 */
  glace(racine: THREE.Object3D, clair: number, sombre: number) { this.j = (this.j + 1) % GANGUES; return this.moule(this.L[IMAGES + this.j], racine, clair, sombre, 1e9, 1); }
  /** fige l'apparence actuelle de `racine` */
  prend(racine: THREE.Object3D, clair: number, sombre: number, vie: number, force = 1.6, vx = 0, vy = 0, vz = 0) { this.i = (this.i + 1) % IMAGES; return this.moule(this.L[this.i], racine, clair, sombre, vie, force, vx, vy, vz); }
  private moule(f: Fantome, racine: THREE.Object3D, clair: number, sombre: number, vie: number, force: number, vx = 0, vy = 0, vz = 0): Fantome | null {
    let p = 0, r = 0; racine.updateMatrixWorld();
    for (const m of [...f.peaux, ...f.raides]) m.visible = false;
    racine.traverseVisible((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isMesh || !m.geometry.attributes.normal || (m.material as THREE.Material).transparent || (m as any).isInstancedMesh) return;
      if (m.isSkinnedMesh && p < 3) { const c = f.peaux[p++]; c.visible = true; c.geometry = m.geometry; c.bindMatrix.copy(m.bindMatrix); m.skeleton.update(); (c.skeleton as Pose).copie(m.skeleton); c.matrix.copy(m.bindMode === THREE.DetachedBindMode ? m.matrixWorld : m.bindMatrix); }
      else if (!m.isSkinnedMesh && r < 4) { const c = f.raides[r++]; c.visible = true; c.geometry = m.geometry; c.matrix.copy(m.matrixWorld); }
    });
    if (!p && !r) return null; f.groupe.visible = true; f.groupe.position.set(0, 0, 0); f.u.uClair.value.setHex(clair); f.u.uSombre.value.setHex(sombre); f.u.uForce.value = force; f.t0 = this.horloge.value; f.vie = vie; f.vx = vx; f.vy = vy; f.vz = vz; return f;
  }
  maj() { for (const f of this.L) if (f.groupe.visible) { const t = this.horloge.value - f.t0, k = t / f.vie; if (k >= 1 || k < 0) { f.groupe.visible = false; for (const m of [...f.peaux, ...f.raides]) m.geometry = this.vide; continue; } f.u.uVieF.value = f.u.uGlace.value ? Math.min(1, t) : k; f.groupe.position.set(f.vx * t, f.vy * t, f.vz * t); } }
}
