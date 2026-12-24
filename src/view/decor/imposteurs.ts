// Silhouettes lointaines : chaque arbre est photographié au chargement sous 16 angles, puis dessiné comme une carte tournée vers l'œil. Un appel par bloc de 768 m.
import * as THREE from 'three';
import type { Quality, ViewCtx } from '../types';
import type { Bibliotheque, Piece } from './bibliotheque';
import type { Groupe } from './nature';
import { oeil } from './matieres';
import { hasard, PAS } from './pose';

const MAX = 48, CASE = 128, COLS = 4, T = CASE * COLS, HAUTEURS = [0.18, 0.95];     // 8 azimuts × 2 hauteurs
type Bloc = { l: Groupe[]; mesh?: THREE.Mesh; x: number; z: number };

export class Imposteurs {
  static BLOC = 6;                                        // tuiles de 128 m par côté
  groupe = new THREE.Group(); private n = 0; private cible: THREE.WebGLArrayRenderTarget; private photo: THREE.RawShaderMaterial; private blocs = new Map<string, Bloc>(); private mat: THREE.MeshLambertMaterial; private portee = 4000;
  private uni = { i_photos: { value: null as THREE.Texture | null }, i_gabarit: { value: Array.from({ length: MAX }, () => new THREE.Vector4(1, 1, 200, 0)) }, d_oeil: { value: oeil }, i_part: { value: 1 } }; private aPhotographier: { p: Piece; i: number }[] = [];
  constructor(private ctx: ViewCtx, lib: Bibliotheque) {
    this.groupe.name = 'decor.silhouettes';
    this.cible = new THREE.WebGLArrayRenderTarget(T, T, MAX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2, depthBuffer: true }); this.uni.i_photos.value = this.cible.texture;
    const m = lib.matieres.textures;
    // r = clarté, v = part de feuillage (teinté), b = couleur directe si « colorée »
    this.photo = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { vp: { value: new THREE.Matrix4() }, d_couleur: { value: m.couleur }, d_feuilles: { value: m.feuilles }, n: { value: 0 }, direct: { value: 0 } },
      vertexShader: 'in vec3 position; in vec2 uv; in vec4 a_normale, a_couleur, _mat; uniform mat4 vp; out vec2 u; flat out vec2 c; out vec4 k; out float w; void main() { u = uv; c = _mat.xz; k = vec4(a_couleur.rgb * a_couleur.rgb, a_couleur.a); w = a_normale.w; gl_Position = vp * vec4(position, 1.); }',
      fragmentShader: `precision highp float; precision highp sampler2DArray; in vec2 u; flat in vec2 c; in vec4 k; in float w; uniform sampler2DArray d_couleur, d_feuilles; uniform int n, direct; out vec4 o;
        void main() { vec4 t = n == 1 ? texture(d_feuilles, vec3(u, c.x)) : vec4(texture(d_couleur, vec3(u, c.x)).rgb, 1.); if (t.a < .4) discard; vec3 a = t.rgb * k.rgb * (.45 + .55 * k.a); float l = dot(a, vec3(.3, .6, .1)); o = vec4(sqrt(direct == 1 ? a : vec3(l, w, l)), 1.); }` });
    const u = { ...this.uni, d_nuit: ctx.shared.uNight };
    this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 });
    this.mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', /* glsl */`#include <common>
attribute vec4 a_lieu, a_info, a_teinte; uniform vec4 i_gabarit[${MAX}]; uniform vec3 d_oeil; uniform float i_part;
varying vec2 i_q; flat varying float i_vue; varying vec4 i_teinte; flat varying float i_couche; varying float i_fondu;`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
int i_k = int(a_info.x + .5); vec4 i_g = i_gabarit[i_k]; vec3 i_c = a_lieu.xyz + vec3(0., i_g.y * a_lieu.w, 0.), i_v = d_oeil - i_c; float i_d = distance(d_oeil, a_lieu.xyz), i_dIn = i_g.z * a_lieu.w;
i_v = normalize(i_v); vec3 i_r = normalize(vec3(i_v.z, 0., -i_v.x)), i_u = cross(i_v, i_r);
// au loin la forêt s'éclaircit et ses arbres grossissent un peu : même masse, moins de cartes
float i_garde = i_part * mix(1., .5, smoothstep(900., 4200., i_d)), i_s = a_lieu.w * (i_d < i_dIn ? 0. : 1.) * (a_info.z / 255. > i_garde ? 0. : 1.) * mix(1.5, 1., i_garde);
i_fondu = clamp((i_d - i_dIn) / (i_dIn * .12), 0., 1.);
vec3 transformed = i_c + (i_r * position.x + i_u * position.y) * i_g.x * i_s; i_q = position.xy * .5 + .5; i_teinte = vec4(a_teinte.rgb * a_teinte.rgb * vec3(1.02, 1.06, .78) * (.84 + .36 * fract(a_info.z * .0371)), a_teinte.a); i_couche = float(i_k);
float i_az = (atan(i_v.x, i_v.z) - a_info.y / 255. * 6.2831853) / .78539816; i_vue = mod(floor(i_az + .5), 8.) + (asin(clamp(i_v.y, -1., 1.)) > .56 ? 8. : 0.);
vec3 objectNormal = normalize(i_r * position.x * .75 + i_u * position.y * .6 + i_v * .55 + vec3(0., .45, 0.));`)
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.)).xyz;').replace('#include <begin_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', /* glsl */`precision highp sampler2DArray; uniform sampler2DArray i_photos;
varying vec2 i_q; flat varying float i_vue; varying vec4 i_teinte; flat varying float i_couche; varying float i_fondu;`)
        .replace('#include <map_fragment>', /* glsl */`
float i_b = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (i_b >= i_fondu) discard;
vec2 i_p = (vec2(mod(i_vue, 4.), floor(i_vue / 4. + .01)) + clamp(i_q, .01, .99)) / 4., i_x = dFdx(i_q) * .25, i_y = dFdy(i_q) * .25;
vec4 i_t = textureGrad(i_photos, vec3(i_p, i_couche), i_x, i_y); vec3 i_o = i_t.rgb / max(i_t.a, .05); i_o *= i_o; i_t.a *= 1. + .35 * max(0., .5 * log2(max(dot(i_x, i_x), dot(i_y, i_y)) * ${(T * T).toFixed(1)})); if (i_t.a < .42) discard;
diffuseColor.rgb = i_teinte.a > .5 ? i_o : i_o.r * mix(vec3(.80, .60, .42), i_teinte.rgb * mix(.35, 1.32, smoothstep(.25, 1., i_q.y)) * (.55 + 1.1 * i_o.r), clamp(i_o.g, 0., 1.)); diffuseColor.a = 1.;`)
        .replace('#include <alphatest_fragment>', '');
    };
    this.mat.customProgramCacheKey = () => 'decor-silhouettes'; ctx.prepare(this.mat, { wet: true, snow: true, wind: 'feuilles' });
  }
  /** réserve une couche ; la photo est prise au prochain passage */
  ajouter(p: Piece): number { if (this.n === MAX) return -1; const i = this.n++, [a, b, c, d, e, f] = p.e.box, y0 = Math.max(0, b); this.uni.i_gabarit.value[i].set(0.5 * Math.hypot(Math.max(d - a, f - c), e - y0) * 0.94, (y0 + e) / 2, 200, 0); this.aPhotographier.push({ p, i }); return i; }
  seuil(i: number, d: number) { this.uni.i_gabarit.value[i].z = d; }
  regler(q: Quality, _k: number) { this.portee = q.viewDist; this.uni.i_part.value = q.trees; }

  photographier() {
    if (!this.aPhotographier.length) return;
    const r = this.ctx.renderer, avant = r.getRenderTarget(), cam = new THREE.OrthographicCamera(), sc = new THREE.Scene(), auto = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ombres = r.shadowMap.enabled; r.shadowMap.enabled = false; r.autoClear = false; r.setClearColor(0, 0);
    const inverse = r.capabilities.reversedDepthBuffer;
    for (const { p, i } of this.aPhotographier) {
      const g = this.uni.i_gabarit.value[i], [a, , c, d, , f] = p.e.box, centre = new THREE.Vector3((a + d) / 2 * 0, g.y, (c + f) / 2 * 0), objets: THREE.Mesh[] = [];
      for (const fam of ['s', 'n'] as const) { const geo = p.niveaux[1][fam] ?? p.niveaux[0][fam]; if (!geo) continue; const m = this.photo.clone(); m.uniforms.d_couleur = this.photo.uniforms.d_couleur; m.uniforms.d_feuilles = this.photo.uniforms.d_feuilles; m.uniforms.n.value = fam === 'n' ? 1 : 0; m.uniforms.direct.value = coloree(p) ? 1 : 0; const o = new THREE.Mesh(geo, m); o.frustumCulled = false; objets.push(o); sc.add(o); }
      this.cible.viewport.set(0, 0, T, T); this.cible.scissorTest = false; r.setRenderTarget(this.cible, i); r.clear();
      for (let v = 0; v < 16; v++) {
        const az = (v % 8) * Math.PI / 4, el = HAUTEURS[v >> 3], R = g.x; cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0; cam.far = 8 * R; (cam as any)._reversedDepth = inverse; cam.updateProjectionMatrix();
        cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(4 * R).add(centre); cam.lookAt(centre); cam.updateMatrixWorld();
        for (const o of objets) (o.material as THREE.RawShaderMaterial).uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        this.cible.viewport.set((v % 4) * CASE, (v >> 2) * CASE, CASE, CASE); r.setRenderTarget(this.cible, i); r.render(sc, cam);
      }
      for (const o of objets) { sc.remove(o); (o.material as THREE.Material).dispose(); }
    }
    this.aPhotographier.length = 0; r.setRenderTarget(avant); r.autoClear = auto; r.setClearColor(cc, ca); r.shadowMap.enabled = ombres;
  }

  recevoir(cle: string, g: Groupe[]) { let b = this.blocs.get(cle); if (!b) this.blocs.set(cle, (b = { l: [], x: 0, z: 0 })); for (const x of g) if (x.t.imposteur >= 0) b.l.push(x); }
  construire(cle: string) {
    const b = this.blocs.get(cle); if (!b) return; let n = 0; for (const g of b.l) n += g.n; if (b.mesh) { this.groupe.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = undefined; } if (!n) return;
    const lieu = new Float32Array(n * 4), info = new Uint8Array(n * 4), tei = new Uint8Array(n * 4), box = new THREE.Box3(), v = new THREE.Vector3(); let k = 0;
    for (const { t, d, n: m } of b.l) for (let i = 0, o = 0; i < m; i++, o += PAS, k += 4) {
      lieu[k] = d[o]; lieu[k + 1] = d[o + 1]; lieu[k + 2] = d[o + 2]; lieu[k + 3] = d[o + 3]; box.expandByPoint(v.set(d[o], d[o + 1], d[o + 2])); v.y += t.haut * d[o + 3]; box.expandByPoint(v);
      const y = Math.atan2(d[o + 5], d[o + 4]); info[k] = t.imposteur; info[k + 1] = ((y / 6.2831853 + 1) % 1) * 255; info[k + 2] = hasard(d[o], d[o + 2], 5) * 254; for (let c = 0; c < 3; c++) tei[k + c] = Math.min(255, Math.sqrt(d[o + 8 + c]) * 255); tei[k + 3] = coloree(t.piece) ? 255 : 0;
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('a_lieu', new THREE.InstancedBufferAttribute(lieu, 4)); g.setAttribute('a_info', new THREE.InstancedBufferAttribute(info, 4)); g.setAttribute('a_teinte', new THREE.InstancedBufferAttribute(tei, 4, true)); g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 12;
    const m = new THREE.Mesh(g, this.mat); m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = 20; m.name = 'silhouettes ' + cle; b.x = g.boundingSphere.center.x; b.z = g.boundingSphere.center.z; b.mesh = m; b.l = []; this.groupe.add(m);
  }
  choisir(x: number, z: number) { this.photographier(); for (const b of this.blocs.values()) if (b.mesh) b.mesh.visible = Math.hypot(b.x - x, b.z - z) - b.mesh.geometry.boundingSphere!.radius < this.portee; }
}
/** modèles dont la couleur ne vient pas de la teinte : photographiés en couleurs */
const coloree = (p: Piece) => /^perso\/(?!grand_arbre)/.test(p.cle);
