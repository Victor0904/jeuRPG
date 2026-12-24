// Silhouettes lointaines : chaque arbre est photographié au chargement sous 16 angles, puis dessiné comme une carte tournée vers l'œil. Un appel par bloc de 768 m.
import * as THREE from 'three';
import type { Quality, ViewCtx } from '../types';
import type { Bibliotheque, Piece } from './bibliotheque';
import type { Tuile, Type } from './nature';
import { oeil } from './matieres';
import { hasard } from './pose';
import { NG, SERRE } from './semis';

const MAX = 48, CASE = 128, COLS = 4, T = CASE * COLS, HAUTEURS = [0.18, 0.95];     // 8 azimuts × 2 hauteurs
/** les arbres d'une tuile, déjà au format de la carte graphique */
type Lot = { lieu: Float32Array; info: Uint8Array; tei: Uint8Array };
type Bloc = { l: Lot[]; n: number; lo: THREE.Vector3; hi: THREE.Vector3; mesh?: THREE.Mesh; x: number; z: number };

export class Imposteurs {
  static BLOC = 6;                                        // tuiles de 128 m par côté
  groupe = new THREE.Group(); private n = 0; private cible: THREE.WebGLArrayRenderTarget; private photo: THREE.RawShaderMaterial; private blocs = new Map<string, Bloc>(); private mat: THREE.MeshLambertMaterial; private portee = 4000;
  private uni = { i_photos: { value: null as THREE.Texture | null }, i_gabarit: { value: Array.from({ length: MAX }, () => new THREE.Vector4(1, 1, 200, 0)) }, d_oeil: { value: oeil }, i_part: { value: 1 } }; private aPhotographier: { p: Piece; i: number }[] = [];
  constructor(private ctx: ViewCtx, lib: Bibliotheque) {
    this.groupe.name = 'decor.silhouettes';
    this.cible = new THREE.WebGLArrayRenderTarget(T, T, MAX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2, depthBuffer: true }); this.uni.i_photos.value = this.cible.texture;
    const m = lib.matieres.textures;
    // r = clarté, v = part de feuillage (teinté), b = part tournée vers le ciel ; ou couleur directe si « colorée »
    this.photo = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { vp: { value: new THREE.Matrix4() }, d_couleur: { value: m.couleur }, d_feuilles: { value: m.feuilles }, n: { value: 0 }, direct: { value: 0 } },
      vertexShader: 'in vec3 position; in vec2 uv; in vec4 a_normale, a_couleur, _mat; uniform mat4 vp; out vec2 u; flat out vec2 c; out vec4 k; out vec2 w; void main() { u = uv; c = _mat.xz; k = vec4(a_couleur.rgb * a_couleur.rgb, a_couleur.a); w = vec2(a_normale.w, normalize(a_normale.xyz).y * .5 + .5); gl_Position = vp * vec4(position, 1.); }',
      fragmentShader: `precision highp float; precision highp sampler2DArray; in vec2 u; flat in vec2 c; in vec4 k; in vec2 w; uniform sampler2DArray d_couleur, d_feuilles; uniform int n, direct; out vec4 o;
        void main() { vec4 t = n == 1 ? texture(d_feuilles, vec3(u, c.x)) : vec4(texture(d_couleur, vec3(u, c.x)).rgb, 1.); if (t.a < .4) discard; vec3 a = t.rgb * k.rgb * (.45 + .55 * k.a); float l = dot(a, vec3(.3, .6, .1)); o = vec4(sqrt(direct == 1 ? a : vec3(l, w)), 1.); }` });
    const u = { ...this.uni, d_nuit: ctx.shared.uNight };
    this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 });
    this.mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', /* glsl */`#include <common>
attribute vec4 a_lieu, a_info, a_teinte; uniform vec4 i_gabarit[${MAX}]; uniform vec3 d_oeil; uniform float i_part;
varying vec2 i_q; flat varying float i_vue; varying vec4 i_teinte; flat varying float i_couche, i_neige; varying float i_fondu, i_ombre;`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
int i_k = int(a_info.x + .5); vec4 i_g = i_gabarit[i_k]; vec3 i_c = a_lieu.xyz + vec3(0., i_g.y * a_lieu.w, 0.), i_v = d_oeil - i_c; float i_d = distance(d_oeil, a_lieu.xyz), i_dIn = (distance(cameraPosition, d_oeil) > .5 ? i_g.w : i_g.z) * a_lieu.w;   // reflet dans l'eau : la silhouette prend la suite dès la fin du premier niveau
i_v = normalize(i_v); vec3 i_r = normalize(vec3(i_v.z, 0., -i_v.x)), i_u = cross(i_v, i_r);
// au loin la forêt s'éclaircit et ses arbres grossissent : les houppiers se touchent, une masse au lieu d'arbres posés un à un
float i_garde = i_part * mix(1., .5, smoothstep(900., 4200., i_d)), i_s = a_lieu.w * (i_d < i_dIn ? 0. : 1.) * (a_info.z / 255. > i_garde ? 0. : 1.) * mix(1.5, 1., i_garde) * (1. + .3 * smoothstep(250., 1100., i_d));
i_fondu = clamp((i_d - i_dIn) / (i_dIn * .12), 0., 1.); i_ombre = mix(.42, .80, smoothstep(110., 330., i_d));          // une carte ne se fait pas d'ombre : on lui en retire autant qu'un houppier plein s'en fait, moins au loin où les ombres portées s'arrêtent
vec3 transformed = i_c + (i_r * position.x + i_u * position.y) * i_g.x * i_s; i_q = position.xy * .5 + .5; i_teinte = vec4(a_teinte.rgb * a_teinte.rgb * (.86 + .28 * fract(a_info.z * .0371)), a_teinte.a); i_couche = float(i_k); i_neige = a_info.w / 255.;
float i_az = (atan(i_v.x, i_v.z) - a_info.y / 255. * 6.2831853) / .78539816; i_vue = mod(floor(i_az + .5), 8.) + (asin(clamp(i_v.y, -1., 1.)) > .56 ? 8. : 0.);
vec3 objectNormal = normalize(i_r * position.x * .55 + i_u * position.y * .45 + i_v * .2 + vec3(0., .75, 0.));     // boule vue du ciel : sa clarté ne dépend presque pas du côté d'où on la regarde`)
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(objectNormal, 0.)).xyz;').replace('#include <begin_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', /* glsl */`precision highp sampler2DArray; uniform sampler2DArray i_photos;
varying vec2 i_q; flat varying float i_vue; varying vec4 i_teinte; flat varying float i_couche, i_neige; varying float i_fondu, i_ombre;
float i_h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace('#include <map_fragment>', /* glsl */`
if (i_fondu < 1. && i_h2(floor(i_q * 14.) + i_couche + i_teinte.g) >= i_fondu) discard;                                                       // touffe à touffe, comme le modèle qui s'efface
vec2 i_p = (vec2(mod(i_vue, 4.), floor(i_vue / 4. + .01)) + clamp(i_q, .01, .99)) / 4., i_x = dFdx(i_q) * .25, i_y = dFdy(i_q) * .25;
vec4 i_t = textureGrad(i_photos, vec3(i_p, i_couche), i_x, i_y); vec3 i_o = i_t.rgb / max(i_t.a, .05); i_o *= i_o; i_t.a *= 1. + .35 * max(0., .5 * log2(max(dot(i_x, i_x), dot(i_y, i_y)) * ${(T * T).toFixed(1)})); if (i_t.a < .42) discard;
diffuseColor.rgb = i_teinte.a > .5 ? i_o : i_o.r * mix(vec3(.80, .57, .40), i_teinte.rgb * vec3(.98, 1., .86) * mix(.40, 1.12, smoothstep(.30, .90, i_o.b)) * mix(.62, 1., smoothstep(.2, .7, i_q.y)), clamp(i_o.g, 0., 1.)); diffuseColor.a = 1.;
if (i_neige > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .86, .92) * mix(.30, 1., smoothstep(.45, .95, i_o.b)), i_neige * i_o.g * .85 * smoothstep(-.1, .75, i_o.b * 2. - 1. + .5 * (i_o.r - .2)));`)
        .replace('#include <alphatest_fragment>', '').replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse *= i_ombre;');
    };
    this.mat.customProgramCacheKey = () => 'decor-silhouettes'; ctx.prepare(this.mat, { wet: true, snow: true, wind: 'feuilles' });
  }
  /** réserve une couche ; la photo est prise au prochain passage */
  ajouter(p: Piece): number { if (this.n === MAX) return -1; const i = this.n++, [a, b, c, d, e, f] = p.e.box, y0 = Math.max(0, b); this.uni.i_gabarit.value[i].set(0.5 * Math.hypot(Math.max(d - a, f - c), e - y0) * 0.94, (y0 + e) / 2, 200, 0); this.aPhotographier.push({ p, i }); return i; }
  /** d : distance où la silhouette remplace le modèle ; proche : la même, vue dans un reflet */
  seuil(i: number, d: number, proche: number) { const g = this.uni.i_gabarit.value[i]; g.z = d; g.w = proche; }
  regler(q: Quality) { this.portee = q.viewDist; this.uni.i_part.value = q.trees; }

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

  recevoir(cle: string, t: Tuile, types: Type[]) {
    let b = this.blocs.get(cle); if (!b) this.blocs.set(cle, (b = { l: [], n: 0, lo: new THREE.Vector3(1e9, 1e9, 1e9), hi: new THREE.Vector3(-1e9, -1e9, -1e9), x: 0, z: 0 }));
    const { d, groupes: G } = t; let n = 0; for (let g = 0; g < G.length; g += NG) if (types[G[g]].imposteur >= 0) n += G[g + 2]; if (!n) return;
    const lieu = new Float32Array(n * 4), info = new Uint8Array(n * 4), tei = new Uint8Array(n * 4), { lo, hi } = b; let k = 0;
    for (let g = 0; g < G.length; g += NG) {
      const { imposteur, haut, piece } = types[G[g]]; if (imposteur < 0) continue; const a = coloree(piece) ? 255 : 0;
      for (let i = 0, o = G[g + 1]; i < G[g + 2]; i++, o += SERRE, k += 4) {
        const x = d[o], y = d[o + 1], z = d[o + 2], s = d[o + 3], T = d[o + 5]; lieu[k] = x; lieu[k + 1] = y; lieu[k + 2] = z; lieu[k + 3] = s; lo.set(Math.min(lo.x, x), Math.min(lo.y, y), Math.min(lo.z, z)); hi.set(Math.max(hi.x, x), Math.max(hi.y, y + haut * s), Math.max(hi.z, z));
        info[k] = imposteur; info[k + 1] = ((d[o + 4] / 6.2831853 + 1) % 1) * 255; info[k + 2] = hasard(x, z, 5) * 254; info[k + 3] = d[o + 6] % 256 > 216 && d[o + 6] >= 216 * 65536 ? d[o + 7] / 256 : 0; tei[k] = T % 256; tei[k + 1] = Math.floor(T / 256) % 256; tei[k + 2] = T / 65536; tei[k + 3] = a;
      }
    }
    b.l.push({ lieu, info, tei }); b.n += n;
  }
  construire(cle: string) {
    const b = this.blocs.get(cle); if (!b?.n) return; const { n, lo, hi } = b, lieu = new Float32Array(n * 4), info = new Uint8Array(n * 4), tei = new Uint8Array(n * 4); let k = 0;
    for (const l of b.l) { lieu.set(l.lieu, k); info.set(l.info, k); tei.set(l.tei, k); k += l.lieu.length; } b.l = [];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('a_lieu', new THREE.InstancedBufferAttribute(lieu, 4)); g.setAttribute('a_info', new THREE.InstancedBufferAttribute(info, 4)); g.setAttribute('a_teinte', new THREE.InstancedBufferAttribute(tei, 4, true)); g.instanceCount = n; g.boundingSphere = new THREE.Box3(lo, hi).getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 12;
    const m = new THREE.Mesh(g, this.mat); m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = 20; m.name = 'silhouettes ' + cle; b.x = g.boundingSphere.center.x; b.z = g.boundingSphere.center.z; b.mesh = m; this.groupe.add(m);
  }
  choisir(x: number, z: number) { this.photographier(); for (const b of this.blocs.values()) if (b.mesh) b.mesh.visible = Math.hypot(b.x - x, b.z - z) - b.mesh.geometry.boundingSphere!.radius < this.portee; }
}
/** modèles dont la couleur ne vient pas de la teinte : photographiés en couleurs */
const coloree = (p: Piece) => /^perso\/(?!grand_arbre)/.test(p.cle);
