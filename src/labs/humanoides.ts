// Atelier des monstres humanoïdes : /lab.html?m=humanoides&model=squelette,golem&pose=repos,marche:0.3,Sword_Attack:0.5&az=25&tint=mousse
// az = azimuts (liste), gros = 'tete' | 'torse' | 'pieds', nu=1 : fil de fer, brut=1 : sans texture, anim=1 : lecture continue
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

type Fiche = { file: string; height: number; clips: Record<string, string>; tex?: Record<string, string>; emissif?: Record<string, string> };
export default async function (root: HTMLElement, p: URLSearchParams) {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), TL = new THREE.TextureLoader(), A = 'assets/monstres/';
  const cat: Record<string, Fiche> = await (await fetch(A + 'catalogue.humanoides.json')).json();
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; root.append(r.domElement);
  const s = new THREE.Scene(); s.background = new THREE.Color(0x4a4e50);
  const ciel = new THREE.Scene(); ciel.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(vec3(.75,.78,.8),vec3(.28,.42,.62),smoothstep(0.,.7,h));c=mix(c,vec3(.17,.13,.1),smoothstep(.02,-.12,h));c+=vec3(9.,7.2,5.)*pow(max(dot(n,normalize(vec3(.5,.65,.6))),0.),40.);gl_FragColor=vec4(c,1.);}' })));
  s.environment = new THREE.PMREMGenerator(r).fromScene(ciel).texture; s.environmentIntensity = +(p.get('env') ?? 0.6);
  const sol = new THREE.DirectionalLight(0xffe2ba, 3.2), rim = new THREE.DirectionalLight(0x9fc0e8, 1.4); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.012; sol.shadow.radius = 2; rim.position.set(-4, 4, -6); s.add(sol, sol.target, rim);

  const clips = new Map<string, THREE.AnimationClip>();
  for (const c of (await L.loadAsync('assets/anims/ual.glb')).animations) clips.set(c.name, c);
  // rotations seules, sauf la hauteur du bassin mise à l'échelle des jambes du modèle
  const adapte = (c: THREE.AnimationClip, bassin: number) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'pelvis.position').map((t) => {
    if (!t.name.endsWith('.position')) return t; const u = t.clone(); u.values = u.values.map((v) => v * bassin); return u; }));

  const noms = (p.get('model') ?? 'squelette').split(','), poses = (p.get('pose') ?? 'repos').split(','), az = (p.get('az') ?? '25').split(',').map(Number), tints = (p.get('tint') ?? '').split(',');
  const haut = Math.max(...noms.map((n) => cat[n].height)), pasX = +(p.get('pas') ?? 0.62) * haut, mix: THREE.AnimationMixer[] = []; let k = 0; const info: unknown[] = [];
  for (const nom of noms) {
    const g = await L.loadAsync(A + cat[nom].file);
    for (const tint of tints) for (const po of poses) for (const a of az) {
      const o = clone(g.scene), f = cat[nom], [tag, t] = po.split(':');
      const m = o.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      const mat = m.material = (m.material as THREE.MeshStandardMaterial).clone();
      const charge = async (u: string) => { const x = await TL.loadAsync(A + u); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
      if (tint) { mat.map = await charge(f.tex![tint]); if (f.emissif) mat.emissiveMap = await charge(f.emissif[tint]); }
      if (p.get('brut')) { mat.map = null; mat.color.set(0xb0a89c); mat.metalnessMap = null; mat.metalness = 0; mat.emissiveMap = null; mat.emissive.set(0); if (p.get('brut') === '2') mat.normalMap = null; }
      if (p.get('nu')) { mat.wireframe = true; }
      o.position.x = k++ * pasX; o.rotation.y = a * Math.PI / 180; s.add(o);
      const nomC = f.clips[tag] ?? tag;
      if (tag !== 'T') {
        const c = clips.get(nomC); if (!c) throw new Error('clip absent : ' + nomC);
        const x = new THREE.AnimationMixer(o); x.clipAction(adapte(c, (o.getObjectByName('pelvis') as THREE.Object3D).position.length() / 0.9184)).play(); x.setTime((t ? +t : 0.3) * c.duration); mix.push(x);
      }
      if (po === poses[0] && a === az[0]) info.push([nom, m.geometry.index!.count / 3, m.geometry.attributes.position.count, 'os ' + m.skeleton.bones.length]);
    }
  }
  const W = (k - 1) * pasX, sols = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5d5b52, roughness: 1 })); sols.receiveShadow = true; s.add(sols);
  s.fog = new THREE.Fog(0x4a4e50, 20, 60);
  const gros = p.get('gros'), cy = gros === 'tete' ? haut * 0.9 : gros === 'torse' ? haut * 0.68 : gros === 'pieds' ? haut * 0.2 : haut * 0.5, dh = gros === 'tete' ? haut * 0.3 : gros ? haut * 0.55 : haut * 1.22;
  const c = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.1, 200), dist = Math.max(dh, ((gros ? W : W + pasX * 1.15)) / c.aspect) / 2 / Math.tan(11 * Math.PI / 180);
  c.position.set(W / 2, cy + dist * +(p.get('plongee') ?? 0.14), dist); c.lookAt(W / 2, cy, 0);
  sol.position.set(W / 2 + 5, 8, 6.5); sol.target.position.set(W / 2, 0, 0); const q = sol.shadow.camera, e = Math.max(W / 2 + haut, haut * 1.2); q.left = -e; q.right = e; q.top = e; q.bottom = -e; q.near = 0.1; q.far = 40; q.updateProjectionMatrix();
  Object.assign(window, { __infos: info, __renderInfo: () => ({ appels: r.info.render.calls, triangles: r.info.render.triangles }) });
  let n = 0, avant = 0;
  r.setAnimationLoop((t) => { const d = (t - avant) / 1000; avant = t; if (p.get('anim')) for (const m of mix) m.update(d); r.render(s, c); if (++n > 2) (window as any).__ready = true; });
}
