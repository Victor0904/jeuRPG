// Portrait vivant pour la fenêtre du personnage et l'écran de création : le même HeroBody, dans une petite scène à part, rendu par le moteur du jeu puis copié dans un canvas.
import * as THREE from 'three';
import type { ViewCtx } from '../types';
import type { ActorsSystem } from './index';
import type { HeroLook } from './garderobe';
import { HeroBody } from './hero';
import { LISIBLE } from './materiau';
import type { AnimTag } from '../../sim/types';

export class Vitrine {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30); corps: HeroBody | null = null;
  /** angle du personnage (rad), zoom 0 = en pied, 1 = visage */
  yaw = 0.35; zoom = 0; private z = 0; private y = 0.35; private g: CanvasRenderingContext2D; private ctx: ViewCtx; private brut: THREE.WebGLRenderTarget; private dt = 0; private n = 0; private montre_ = 0;
  /** trois images en vol : la relecture du GPU prend quelques images et ne bloque jamais le jeu */
  private vols = [0, 1, 2].map(() => ({ rt: new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), pix: new Uint8Array(0), libre: true })); private img: ImageData | null = null; private post = new THREE.Scene(); private pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor(private sys: ActorsSystem, private canvas: HTMLCanvasElement) {
    const c = sys.ctx; this.g = canvas.getContext('2d')!; this.brut = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
    // three n'étalonne que l'écran : la passe finale applique AgX, le codage sRGB et l'alpha non prémultiplié attendu par ImageData
    this.post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: this.brut.texture }, toneMappingExposure: { value: 1.25 } }, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u;\n#include <tonemapping_pars_fragment>\nvoid main(){ vec4 c=texture2D(t,u); c.rgb=AgXToneMapping(c.rgb/max(c.a,.001)); gl_FragColor=sRGBTransferOETF(vec4(c.rgb,c.a)); }' })));
    // la scène à part n'a ni ombres en cascade ni brouillard : matières préparées sans le monde
    this.ctx = { ...c, scene: this.scene, prepare: (m) => m, prechauffe: undefined }; const cle = new THREE.DirectionalLight('#ffe2bd', 3.4), con = new THREE.DirectionalLight('#8fb7ff', 2.8), bas = new THREE.HemisphereLight('#c8d6ee', '#5a4634', 0.7); cle.position.set(2.2, 3, 3.4); con.position.set(-2.5, 2.4, -3); this.scene.add(cle, con, bas);
    const ciel = new THREE.Scene(); ciel.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.55,.48,.40),vec3(.30,.38,.52),smoothstep(-.1,.7,n.y));c+=vec3(7.,5.6,3.8)*pow(max(dot(n,normalize(vec3(.5,.6,.7))),0.),30.);gl_FragColor=vec4(c,1.);}' })));
    const p = new THREE.PMREMGenerator(c.renderer); this.scene.environment = p.fromScene(ciel).texture; this.scene.environmentIntensity = 0.7; p.dispose();
  }
  /** change l'apparence ; peut être rappelé à chaque essayage */
  async montre(look: HeroLook) { if (this.corps) return this.corps.setLook(look, this.sys.bibs); const b = await HeroBody.create(this.ctx, this.sys.garde, this.sys.bibs, look); this.corps = b; b.degaine = false; this.scene.add(b.root); }
  joue(tag: AnimTag | 'joie', dur = 1.2) { this.corps?.anime.joue(tag === 'joie' ? { clip: 'Joie_Saut', imp: 0.5 } : tag, dur); }
  /** à appeler une fois par image tant que la fenêtre est ouverte */
  rend(dt: number) {
    this.dt = Math.min(0.1, this.dt + dt); const b = this.corps, { renderer: r } = this.sys.ctx, k = Math.min(devicePixelRatio, 1.5), w = Math.round(this.canvas.clientWidth * k), h = Math.round(this.canvas.clientHeight * k), v = this.vols.find((x) => x.libre); if (!b || w < 8 || h < 8 || !v) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.img = this.g.createImageData(w, h); this.brut.setSize(w, h); }
    if (v.pix.length !== w * h * 4) { v.rt.setSize(w, h); v.pix = new Uint8Array(w * h * 4); }
    dt = this.dt; this.dt = 0; this.y += (this.yaw - this.y) * Math.min(1, dt * 10); this.z += (this.zoom - this.z) * Math.min(1, dt * 6); b.root.rotation.y = this.y; b.c.regard = true; b.c.regardYaw = -this.y; b.c.regardPitch = 0; b.anim(dt, b.c);
    const haut = 2.45 + (0.62 - 2.45) * this.z, cy = 0.99 + (1.6 * b.root.scale.x - 0.99) * this.z, d = haut / 2 / Math.tan((this.cam.fov * Math.PI) / 360); this.cam.aspect = w / h; this.cam.position.set(0, cy + 0.12, d); this.cam.lookAt(0, cy, 0); this.cam.updateProjectionMatrix();
    const avant = r.getRenderTarget(), om = r.shadowMap.enabled, a = r.getClearAlpha(); r.getClearColor(FOND); r.shadowMap.enabled = false; LUM.copy(LISIBLE.value); LISIBLE.value.set(0, 0, 0); r.setRenderTarget(this.brut); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); LISIBLE.value.copy(LUM); r.setRenderTarget(v.rt); r.render(this.post, this.pc);
    r.setRenderTarget(avant); r.setClearColor(FOND, a); r.shadowMap.enabled = om; v.libre = false; const n = ++this.n;
    r.readRenderTargetPixelsAsync(v.rt, 0, 0, w, h, v.pix).then(() => { const o = this.img!.data, L = w * 4; if (o.length !== v.pix.length || n < this.montre_) return; this.montre_ = n; for (let y = 0; y < h; y++) o.set(v.pix.subarray(y * L, y * L + L), (h - 1 - y) * L); this.g.putImageData(this.img!, 0, 0); }).finally(() => { v.libre = true; });
  }
  dispose() { this.corps?.dispose(); this.brut.dispose(); for (const v of this.vols) v.rt.dispose(); this.scene.environment?.dispose(); }
}
const FOND = new THREE.Color(), LUM = new THREE.Color();
