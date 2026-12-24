// Atelier des modèles de boss : /lab.html?m=boss_modeles&b=grolk&vue=angles | attaques | tete | T | clips
// b = boss (liste), pose = étiquette:temps (liste), az = azimuts (liste), gros = 'tete' | 'torse' | 'pieds', brut=1 : sans texture, anim=1 : lecture continue, plongee = hauteur de caméra
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

type Fiche = { file: string; rig: string; height: number; clips: Record<string, string>; maison?: Record<string, string> };
export default async function (root: HTMLElement, p: URLSearchParams) {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), A = 'assets/monstres/';
  const cat: Record<string, Fiche> = await (await fetch(A + 'boss/catalogue.boss.json', { cache: 'no-store' })).json();
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; root.append(r.domElement);
  const s = new THREE.Scene(), nuit = p.get('nuit'), fond = nuit ? 0x15161a : 0x474a4c; s.background = new THREE.Color(fond); s.fog = new THREE.Fog(fond, 40, 120);
  const ciel = new THREE.Scene(); ciel.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(vec3(.75,.78,.8),vec3(.28,.42,.62),smoothstep(0.,.7,h));c=mix(c,vec3(.17,.13,.1),smoothstep(.02,-.12,h));c+=vec3(9.,7.2,5.)*pow(max(dot(n,normalize(vec3(.5,.65,.6))),0.),40.);gl_FragColor=vec4(c,1.);}' })));
  s.environment = new THREE.PMREMGenerator(r).fromScene(ciel).texture; s.environmentIntensity = nuit ? 0.12 : 0.6;
  const sol = new THREE.DirectionalLight(0xffe2ba, nuit ? 0.5 : 3.2), rim = new THREE.DirectionalLight(0x9fc0e8, nuit ? 0.8 : 1.6); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.02; rim.position.set(-4, 5, -7); s.add(sol, sol.target, rim);
  const ual = new Map<string, THREE.AnimationClip>(); for (const c of (await L.loadAsync('assets/anims/ual.glb')).animations) ual.set(c.name, c);

  const noms = (p.get('b') ?? 'grolk').split(','), vue = p.get('vue') ?? 'angles';
  const poses = (p.get('pose') ?? { angles: 'repos', attaques: 'attaque1:.38,frappe_sol:.42,rugit:.5', tete: 'repos', T: 'T', clips: 'repos,marche:.2,course:.2,attaque1:.38,attaque2:.38,balayage:.4,frappe_sol:.3,etourdi,mort:.99' }[vue]!).split(',');
  const az = (p.get('az') ?? { angles: '25,-65,180', attaques: '30', tete: '20,-50', T: '15,195', clips: '30' }[vue]!).split(',').map(Number), gros = p.get('gros') ?? (vue === 'tete' ? 'tete' : '');
  const H = Math.max(...noms.map((n) => cat['boss_' + n].height)), pas = +(p.get('pas') ?? (gros === 'tete' ? 0.34 : gros ? 0.62 : vue === 'T' ? 1.25 : vue === 'attaques' ? 1.15 : 0.95)) * H, mix: THREE.AnimationMixer[] = [], infos: unknown[] = [], tetes: number[] = []; let k = 0;
  for (const nom of noms) {
    const f = cat['boss_' + nom], g = await L.loadAsync(A + f.file + '?v=' + Date.now()), propres = new Map(g.animations.map((c) => [c.name, c]));
    for (const po of poses) for (const a of az) {
      const o = clone(g.scene), [tag, t] = po.split(':'), m = o.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      const mat = m.material = (m.material as THREE.MeshStandardMaterial).clone(); mat.normalScale.setScalar(+(p.get('relief') ?? 1)); for (const x of [mat.map, mat.normalMap]) if (x) x.anisotropy = 8;
      if (p.get('brut')) { mat.map = null; mat.color.set(0xb0a89c); mat.metalnessMap = null; mat.metalness = 0; mat.emissiveMap = null; mat.emissive.set(0); if (p.get('brut') === '2') mat.normalMap = null; }
      if (p.get('fil')) mat.wireframe = true;
      const place = new THREE.Group(); place.add(o); place.position.x = k++ * pas; place.rotation.y = a * Math.PI / 180; s.add(place);
      if (tag !== 'T') {
        const nomC = f.maison?.[tag] ?? f.clips[tag] ?? tag; let c = propres.get(nomC);
        const pieds = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].map((n) => o.getObjectByName(n)).filter((x) => x) as THREE.Object3D[], v = new THREE.Vector3(), repos = pieds.map((x) => x.getWorldPosition(v).y);
        let cale = false;
        if (!c) {                                          // clip commun : rotations telles quelles, bassin à l'échelle, puis pieds remis au sol
          const b = ual.get(nomC); if (!b) { console.warn('clip absent : ' + nomC); continue; }
          const e = o.getObjectByName('pelvis')!.position.length() / 0.9184; cale = true;
          c = new THREE.AnimationClip(b.name, b.duration, b.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'pelvis.position').map((t) => { if (t.name !== 'pelvis.position') return t; const u = t.clone(); u.values = u.values.map((x) => x * e); return u; }));
        }
        const x = new THREE.AnimationMixer(o); x.clipAction(c).play(); x.setTime((t ? +t : 0.3) * c.duration * 0.999); mix.push(x); o.updateMatrixWorld(true);
        if (cale && !['saut', 'saut_attaque', 'mort'].includes(tag)) o.position.y -= Math.min(...pieds.map((q, i) => q.getWorldPosition(v).y - repos[i]));
      }
      o.updateMatrixWorld(true); tetes.push(o.getObjectByName('Head')?.getWorldPosition(new THREE.Vector3()).y ?? f.height * 0.8);
      if (po === poses[0] && a === az[0]) { const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute); infos.push([nom, m.geometry.index!.count / 3 + ' tri', m.geometry.attributes.position.count + ' sommets', m.skeleton.bones.length + ' os', 'hauteur ' + f.height, 'texture ' + (mat.map?.image as any)?.width, b.min.y.toFixed(2)]); }
    }
  }
  const W = (k - 1) * pas, plan = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: nuit ? 0x3a3835 : 0x5b584f, roughness: 1 })); plan.receiveShadow = true; s.add(plan);
  const cy = p.get('cy') ? +p.get('cy')! * H : gros === 'tete' ? tetes.reduce((a, b) => a + b, 0) / k + 0.03 * H : (({ torse: 0.66, pieds: 0.2 } as Record<string, number>)[gros] ?? 0.5) * H, dh = +(p.get('dh') ?? (gros === 'tete' ? 0.36 : gros ? 0.6 : 1.24)) * H;
  const c = new THREE.PerspectiveCamera(22, innerWidth / innerHeight, 0.1, 400), dist = Math.max(dh, (W + pas * (gros ? 0.9 : 1.1)) / c.aspect) / 2 / Math.tan(11 * Math.PI / 180);
  c.position.set(W / 2, cy + dist * +(p.get('plongee') ?? 0.12), dist); c.lookAt(W / 2, cy, 0);
  sol.position.set(W / 2 + 3 * H, 4.2 * H, 3.6 * H); sol.target.position.set(W / 2, 0, 0); const q = sol.shadow.camera, e = Math.max(W / 2 + H, H * 1.3); q.left = -e; q.right = e; q.top = e; q.bottom = -e; q.near = 0.1; q.far = 12 * H; q.updateProjectionMatrix();
  Object.assign(window, { __infos: infos, __renderInfo: () => ({ appels: r.info.render.calls, triangles: r.info.render.triangles }) });
  let n = 0, avant = 0; r.setAnimationLoop((t) => { const d = (t - avant) / 1000; avant = t; if (p.get('anim')) for (const m of mix) m.update(d); r.render(s, c); if (++n > 2) (window as any).__ready = true; });
}
