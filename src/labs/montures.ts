// Atelier des montures : /lab.html?m=montures&vue=tour|planche|seul|vif&modele=dragon_bronze&clip=vol&t=.3
//   planche : &clips=vol,plane &n=6 images par clip, &az &el &zoom ; seul : &az &el &vise=x,y,z &ray ; &cavalier=1 pose un mannequin ; &contre=1 lumière derrière ; &gris=1 ; &fond=#…
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

type Fiche = { file: string; teinte?: string; tex?: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number };

/** Lumière qui traverse les membranes : à greffer sur le matériau « voile ». Le soleil vu de l'autre côté colore la peau. */
export function translucide(m: THREE.Material, force = 0.6) {
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { avant.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ vec3 lT = directionalLights[0].direction; float dT = saturate(-dot(normal, lT)), hT = pow(saturate(-dot(normalize(vViewPosition), lT)), 6.);
  reflectedLight.directDiffuse += directionalLights[0].color * pow(diffuseColor.rgb, vec3(.8)) * (dT * RECIPROCAL_PI + hT * .12) * ${force.toFixed(2)}; }
#endif`); };
  m.customProgramCacheKey = () => 'voile' + force;
}

export default async function (root: HTMLElement, p: URLSearchParams) {
  const W = innerWidth, H = innerHeight, vue = p.get('vue') ?? 'tour';
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setScissorTest(true); root.append(r.domElement);
  const ciel = new THREE.Scene();
  ciel.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){float h=normalize(d).y;vec3 c=mix(vec3(.62,.6,.55),vec3(.32,.43,.6),smoothstep(0.,.7,h));c=mix(c,vec3(.17,.14,.1),smoothstep(0.,-.2,h));c+=vec3(9.,7.5,5.)*pow(max(0.,dot(normalize(d),normalize(vec3(.5,.8,.6)))),160.);gl_FragColor=vec4(c,1.);}',
  })));
  const s = new THREE.Scene(), nuit = p.has('nuit'); s.background = new THREE.Color(p.get('fond') ?? (nuit ? '#14171c' : '#8494a0')); s.environment = new THREE.PMREMGenerator(r).fromScene(ciel, 0.02).texture; s.environmentIntensity = nuit ? 0.1 : 0.75;
  const soleil = new THREE.DirectionalLight('#ffe3bd', nuit ? 0.4 : 3.1); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.04; s.add(soleil, soleil.target);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: nuit ? '#33332f' : '#6d6652', roughness: 1 })); sol.receiveShadow = true; s.add(sol);
  const grille = new THREE.GridHelper(40, 40, 0x3a2e22, 0x575040); grille.position.y = 0.004; s.add(grille);

  const lire = async (u: string): Promise<Record<string, Fiche>> => { const k = await fetch(u + '?' + Date.now()); return k.ok && k.headers.get('content-type')?.includes('json') ? k.json() : {}; };
  const M = '/assets/montures/', X = '/assets/monstres/', cat = await lire(M + 'catalogue.json'), catB = await lire(X + 'catalogue.dragon.json');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  async function charge(nom: string) {
    const f = cat[nom] ?? catB[nom], dos = cat[nom] ? M : X, g = await loader.loadAsync(dos + f.file + '?' + Date.now()), mats = new Set<THREE.MeshStandardMaterial>();
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; mats.add(m.material as THREE.MeshStandardMaterial); } });
    const tex = async (u?: string) => { if (!u) return null; const t = await tl.loadAsync(dos + u + '?' + Date.now()); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t; };
    const map = await tex(f.tex?.[f.teinte!]), emi = await tex(f.emissif?.[f.teinte!]);
    for (const m of mats) {
      if (map) m.map = map; if (emi) m.emissiveMap = emi; for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
      if (p.has('gris')) { m.map = null; m.color.set('#b0aca4'); m.emissiveIntensity = 0; m.metalness = 0; } if (p.has('nu')) m.normalMap = null;
      if (m.name === 'voile' && !p.has('opaque')) translucide(m);
    }
    return { obj: g.scene, clips: g.animations, f };
  }
  /** mannequin à la pose des clips Cheval_* ou Dragon_* du héros : bassin, pieds et mains aux points prévus */
  function mannequin(dragon: boolean) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: '#a5281f', roughness: 0.8 }), b = [0, 0.917, -0.05], V = (a: number[]) => new THREE.Vector3(a[0], a[1] - b[1], a[2] - b[2]);
    const os = (a: number[], c: number[], ra: number) => { const u = V(a), v = V(c), m = new THREE.Mesh(new THREE.CapsuleGeometry(ra, u.distanceTo(v), 4, 10), mat); m.position.copy(u).lerp(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.sub(u).normalize()); m.castShadow = true; g.add(m); };
    const pied = dragon ? [0.42, 0.34, -0.06] : [0.36, 0.3, 0.1], main = dragon ? [0.17, 1.1, 0.46] : [0.08, 1.16, 0.34], ep = dragon ? [0.19, 1.36, 0.16] : [0.19, 1.4, 0.02];
    os([0, 0.95, -0.05], [0, 1.4, dragon ? 0.12 : 0], 0.14); const t = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), mat); t.position.copy(V([0, 1.68, dragon ? 0.2 : 0.02])); t.castShadow = true; g.add(t);
    for (const c of [1, -1]) { const k = (a: number[]) => [a[0] * c, a[1], a[2]], ge = [pied[0] * 0.92, 0.72, pied[2] + 0.27], co = [0.3, 1.12, (ep[2] + main[2]) / 2 - 0.1]; os(k([0.1, 0.9, -0.05]), k(ge), 0.075); os(k(ge), k([pied[0], pied[1] + 0.08, pied[2]]), 0.055); os(k([pied[0], pied[1] + 0.04, pied[2] - 0.06]), k([pied[0], pied[1] + 0.04, pied[2] + 0.14]), 0.04); os(k(ep), k(co), 0.05); os(k(co), k(main), 0.04); }
    return g;
  }
  const seller = (obj: THREE.Object3D, nom: string) => { const o = obj.getObjectByName('selle'); if (!o || !p.has('cavalier')) return; const m = mannequin(nom.startsWith('dragon')); obj.updateWorldMatrix(true, true); const q = o.getWorldQuaternion(new THREE.Quaternion()).invert(); m.quaternion.copy(q); o.add(m); };
  const boite = (o: THREE.Object3D) => { o.updateMatrixWorld(true); const b = new THREE.Box3(); o.traverse((m) => { const k = m as THREE.SkinnedMesh; if (k.isSkinnedMesh) { k.skeleton.update(); k.computeBoundingBox(); b.union(k.boundingBox!.clone().applyMatrix4(k.matrixWorld)); } }); return b; };
  const cam = new THREE.PerspectiveCamera(+(p.get('fov') ?? 28), 1, 0.05, 600), textes = document.createElement('div'); textes.style.cssText = 'position:fixed;inset:0;pointer-events:none;color:#fff;font:13px sans-serif;text-shadow:0 1px 2px #000'; root.append(textes);
  const note = (t: string, x: number, y: number) => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = `position:absolute;left:${x + 5}px;top:${y + 3}px`; textes.append(d); };
  const rad = Math.PI / 180, contre = p.has('contre');
  const rendre = (x: number, y: number, w: number, h: number, c: THREE.Vector3, ray: number, az: number, el: number) => {
    const d = (ray / Math.sin(rad * cam.fov / 2)) * Math.max(1, h / w); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(c.x + Math.sin(az) * Math.cos(el) * d, Math.max(0.05, c.y + Math.sin(el) * d), c.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(c);
    soleil.target.position.copy(c); if (contre) soleil.position.set(c.x - Math.sin(az) * 20, c.y + 14, c.z - Math.cos(az) * 20); else soleil.position.set(c.x + 9, c.y + 20, c.z + 11);
    const o = soleil.shadow.camera; o.left = o.bottom = -ray * 1.7; o.right = o.top = ray * 1.7; o.near = 0.1; o.far = 90; o.updateProjectionMatrix(); r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.render(s, cam);
  };
  const poser = (mix: THREE.AnimationMixer, a: THREE.AnimationClip, t: number) => { mix.stopAllAction(); const k = mix.clipAction(a); k.play(); k.time = Math.min(t, a.duration - 1e-4); mix.update(0); };
  const nom = p.get('modele') ?? 'dragon_bronze', az0 = +(p.get('az') ?? 35) * rad, el0 = +(p.get('el') ?? 14) * rad, { obj, clips, f } = await charge(nom); s.add(obj); seller(obj, nom);
  const trouve = (c: string) => clips.find((k) => k.name === (f.clips[c] ?? c));

  if (vue === 'planche') {
    const mix = new THREE.AnimationMixer(obj), voulus = p.get('clips')?.split(',') ?? clips.map((c) => c.name), col = +(p.get('n') ?? 6), w = Math.floor(W / col), h = Math.floor(H / voulus.length), vise = p.get('vise')?.split(',').map(Number), y0 = +(p.get('haut') ?? 0);
    voulus.forEach((k, i) => { const a = trouve(k); if (!a) return; for (let j = 0; j < col; j++) {
      const boucle = /repos|marche|course|trot|vol|plane|pique|virage|freinage|etourdi|broute/.test(k), t = a.duration * j / (boucle ? col : col - 1); poser(mix, a, t); obj.position.y = y0; sol.visible = grille.visible = !y0;
      const b = boite(obj), c = vise ? new THREE.Vector3(...(vise as [number, number, number])) : b.getCenter(new THREE.Vector3()); rendre(j * w, i * h, w - 2, h - 2, c, +(p.get('ray') ?? f.height * 1.25), az0, el0); note(j ? t.toFixed(2) : `${k} ${a.duration.toFixed(2)} s`, j * w, i * h);
    } });
  } else if (vue === 'vif') {
    // exemplaires animés en direct : fluidité et coût ; &clip=vol
    const n = +(p.get('n') ?? 1), mixes: THREE.AnimationMixer[] = [], a = trouve(p.get('clip') ?? 'vol')!; obj.visible = false;
    for (let i = 0; i < n; i++) { const o = clone(obj); o.visible = true; o.position.set((i % 4) * 14 - Math.min(n - 1, 3) * 7, +(p.get('haut') ?? 0), -Math.floor(i / 4) * 12); s.add(o); const m = new THREE.AnimationMixer(o); m.clipAction(a).play(); m.setTime(i * 0.37); mixes.push(m); }
    let av = performance.now(); r.setAnimationLoop((t) => { const dt = Math.min(0.1, (t - av) / 1000); av = t; mixes.forEach((m) => m.update(dt)); rendre(0, 0, W, H, new THREE.Vector3(0, +(p.get('haut') ?? 0) + 2, 0), +(p.get('ray') ?? 6), az0, el0); });
    (window as any).__renderInfo = () => r.info.render;
  } else {
    const a = trouve(p.get('clip') ?? 'repos'); if (a) poser(new THREE.AnimationMixer(obj), a, +(p.get('t') ?? 0.2) * a.duration); obj.position.y = +(p.get('haut') ?? 0);
    const b = boite(obj), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), v = p.get('vise')?.split(',').map(Number), ray = +(p.get('ray') ?? Math.max(t.x, t.y, t.z) * 0.5), vc = v ? new THREE.Vector3(...(v as [number, number, number])) : c;
    if (vue === 'seul') rendre(0, 0, W, H, vc, ray, az0, el0);
    else [[35, 14], [90, 6], [0, 8], [150, 25], [-40, 55], [215, 12]].forEach(([aa, e], i) => { const w = Math.floor(W / 3), h = Math.floor(H / 2); rendre((i % 3) * w, Math.floor(i / 3) * h, w - 2, h - 2, vc, ray, aa * rad, e * rad); });
    let tris = 0; obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) tris += m.geometry.index!.count / 3; }); note(`${nom} : ${tris} triangles, ${t.x.toFixed(2)} × ${t.y.toFixed(2)} × ${t.z.toFixed(2)} m`, 4, 4);
  }
  (window as any).__ready = true;
}
