// Le sol autour du joueur dans une petite texture : les marques et les annonces s'y posent dans le shader, sans calcul par effet.
// Carré de N points espacés de P mètres, « torique » : en marchant, seules les lignes et colonnes qui entrent sont recalculées.
import * as THREE from 'three';

const N = 192, P = 0.5, RAYON = (N / 2 - 2) * P;
export interface Terrain { heightAt(x: number, z: number): number; waterAt(x: number, z: number): number }
const m = (a: number) => ((a % N) + N) % N;

export class Relief {
  readonly d = new Float32Array(N * N); private tex = new THREE.DataTexture(this.d, N, N, THREE.RedFormat, THREE.FloatType); private ci = NaN; private cj = 0; private sol: Terrain | null = null;
  readonly uniforms = { uRelief: { value: this.tex }, uCentre: { value: new THREE.Vector2() } };
  readonly glsl = /* glsl */`
uniform highp sampler2D uRelief; uniform vec2 uCentre;
float r_point(vec2 i) { return texelFetch(uRelief, ivec2(mod(i, ${N}.)), 0).r; }
/** altitude du sol ; hors de la carte, y0 */
float relief(vec2 p, float y0) { vec2 d = abs(p - uCentre); if (max(d.x, d.y) > ${RAYON.toFixed(1)}) return y0; vec2 g = p * ${(1 / P).toFixed(1)}, i = floor(g), f = g - i; return mix(mix(r_point(i), r_point(i + vec2(1., 0.)), f.x), mix(r_point(i + vec2(0., 1.)), r_point(i + 1.), f.x), f.y); }`;
  constructor() { this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; }
  /** nouveau lieu : tout est relu */
  lieu(sol: Terrain) { this.sol = sol; this.ci = NaN; }
  /** hauteur sous un effet : l'eau compte comme un sol */
  y(x: number, z: number) { const s = this.sol; return s ? Math.max(s.heightAt(x, z), s.waterAt(x, z)) : 0; }
  private case(i: number, j: number) { this.d[m(j) * N + m(i)] = this.y(i * P, j * P); }
  maj(x: number, z: number) {
    const s = this.sol, i = Math.round(x / P), j = Math.round(z / P); if (!s || (i === this.ci && j === this.cj)) return; const h = N / 2, di = i - this.ci, dj = j - this.cj;
    if (!(Math.abs(di) < h && Math.abs(dj) < h)) for (let b = -h; b < h; b++) for (let a = -h; a < h; a++) this.case(i + a, j + b);
    else {
      for (let k = 1; k <= Math.abs(di); k++) { const a = di > 0 ? this.ci + h - 1 + k : this.ci - h - k; for (let b = -h; b < h; b++) this.case(a, j + b); }
      for (let k = 1; k <= Math.abs(dj); k++) { const b = dj > 0 ? this.cj + h - 1 + k : this.cj - h - k; for (let a = -h; a < h; a++) this.case(i + a, b); }
    }
    this.ci = i; this.cj = j; this.uniforms.uCentre.value.set(i * P, j * P); this.tex.needsUpdate = true;
  }
}
