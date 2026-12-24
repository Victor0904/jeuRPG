// Atelier des bêtes : /lab.html?m=betes&vue=tour|planche|tout|vif&modele=loup&teinte=neige&clips=marche,course
// &glb=/chemin.glb affiche un fichier quelconque ; &cat=… choisit un autre catalogue (faune).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

type Fiche = { file: string; tex?: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number };

export default async function (root: HTMLElement, p: URLSearchParams) {
  const W = innerWidth, H = innerHeight, vue = p.get('vue') ?? 'tour';
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.shadowMap.enabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setScissorTest(true);
  root.append(r.domElement);

  // Ciel simple pour les reflets, soleil chaud, ombres froides (charte).
  const ciel = new THREE.Scene();
  ciel.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){float h=normalize(d).y;vec3 c=mix(vec3(.62,.6,.55),vec3(.32,.43,.6),smoothstep(0.,.7,h));c=mix(c,vec3(.17,.14,.1),smoothstep(0.,-.2,h));c+=vec3(9.,7.5,5.)*pow(max(0.,dot(normalize(d),normalize(vec3(.5,.8,.6)))),160.);gl_FragColor=vec4(c,1.);}',
  })));
  const env = new THREE.PMREMGenerator(r).fromScene(ciel, 0.02).texture;
  const s = new THREE.Scene(); s.background = new THREE.Color(p.get('fond') ?? '#77756c'); s.environment = env; s.environmentIntensity = 0.75;
  const soleil = new THREE.DirectionalLight('#ffe3bd', 3.1); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048);
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02; s.add(soleil, soleil.target);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6d6652', roughness: 1 }));
  sol.receiveShadow = true; s.add(sol);
  if (vue !== 'tout') { const g = new THREE.GridHelper(20, 20, 0x3a2e22, 0x575040); g.position.y = 0.002; s.add(g); }

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
  const dossier = p.get('cat') === 'faune' ? '/assets/decor/faune/' : '/assets/monstres/';
  const cat: Record<string, Fiche> = p.has('glb') ? {} : await (await fetch(dossier + (p.get('cat') === 'faune' ? 'catalogue.json' : 'catalogue.betes.json') + '?' + Date.now())).json();

  async function charge(nom: string, teinte?: string | null) {
    const f = cat[nom], g = await loader.loadAsync(f ? dossier + f.file + '?' + Date.now() : p.get('glb')!);
    const obj = g.scene; const mats = new Set<THREE.MeshStandardMaterial>();
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = !(m.material as THREE.Material).transparent; m.frustumCulled = false; mats.add(m.material as THREE.MeshStandardMaterial); } });
    if (f && teinte && f.tex?.[teinte]) {
      const lire = async (u: string) => { const t = await tl.loadAsync(dossier + u); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const map = await lire(f.tex[teinte]), emi = f.emissif?.[teinte] ? await lire(f.emissif[teinte]) : null;
      for (const m of mats) { if (m.map) m.map = map; if (emi && m.emissiveMap) m.emissiveMap = emi; }
    }
    if (p.has('gris')) for (const m of mats) { m.map = null; m.color.set('#b0aca4'); m.emissiveIntensity = 0; }
    if (p.has('nu')) for (const m of mats) m.normalMap = null;
    return { obj, clips: g.animations, f };
  }
  const boite = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); const b = new THREE.Box3(); o.traverse((m) => { const k = m as THREE.SkinnedMesh; if (k.isSkinnedMesh) { k.skeleton.update(); k.computeBoundingBox(); b.union(k.boundingBox!.clone().applyMatrix4(k.matrixWorld)); } else if (k.isMesh) b.expandByObject(k); }); return b; };
  const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
  const etiquettes = document.createElement('div'); etiquettes.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:13px sans-serif;text-shadow:0 1px 2px #000'; root.append(etiquettes);
  const note = (t: string, x: number, y: number) => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = `position:absolute;left:${x + 5}px;top:${y + 3}px`; etiquettes.append(d); };
  const rendre = (x: number, y: number, w: number, h: number, c: THREE.Vector3, ray: number, az: number, el: number) => {
    const d = (ray / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2))) * Math.max(1, h / w) * 1.02;
    cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(c.x + Math.sin(az) * Math.cos(el) * d, Math.max(0.05, c.y + Math.sin(el) * d), c.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(c);
    soleil.target.position.copy(c); soleil.position.set(c.x + 4, c.y + 9, c.z + 5);
    const o = soleil.shadow.camera; o.left = o.bottom = -ray * 1.6; o.right = o.top = ray * 1.6; o.far = 40; o.updateProjectionMatrix();
    r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.render(s, cam);
  };
  const poser = (mix: THREE.AnimationMixer, a: THREE.AnimationClip, t: number) => { mix.stopAllAction(); const k = mix.clipAction(a); k.play(); k.time = Math.min(t, a.duration - 1e-4); mix.update(0); };
  const nom = p.get('modele') ?? '', az0 = +(p.get('az') ?? 35) * Math.PI / 180;

  if (vue === 'tout') {
    // tous les modèles à l'échelle, avec un repère de 1,8 m
    const noms = Object.keys(cat), objs: THREE.Object3D[] = []; let x = 0;
    for (const n of noms) {
      const { obj, clips, f } = await charge(n, p.get('teinte') === '2' ? Object.keys(cat[n].tex ?? {}).at(-1) : null);
      const mix = new THREE.AnimationMixer(obj), c = clips.find((k) => k.name === f.clips.repos); if (c) poser(mix, c, 0.3);
      const b = boite(obj), l = b.max.x - b.min.x; obj.position.x = x - b.min.x; x += l + 0.35; s.add(obj); objs.push(obj);
    }
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.24, 6, 16), new THREE.MeshStandardMaterial({ color: '#a5281f' })); h.position.set(x + 0.3, 0.9, 0); h.castShadow = true; s.add(h);
    const n = Math.ceil(objs.length / 6), lignes = Array.from({ length: n }, (_, i) => objs.slice(i * 6, i * 6 + 6));
    lignes.forEach((l, i) => {
      objs.forEach((o) => { o.visible = l.includes(o); });
      const b = new THREE.Box3(); l.forEach((o) => b.union(boite(o))); const c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
      h.position.x = b.max.x + 0.4;
      const hh = Math.floor(H / n); cam.fov = 20; rendre(0, i * hh, W, hh, c, Math.max(t.x / 2 / (W / hh) + 0.2, t.y / 2) * 1.12, 0.35, 0.16);
    });
  } else if (vue === 'planche') {
    const { obj, clips, f } = await charge(nom, p.get('teinte')); s.add(obj);
    const mix = new THREE.AnimationMixer(obj), voulus = p.get('clips')?.split(',');
    const liste = f ? [...new Map(Object.entries(f.clips).filter(([k, v]) => !voulus || voulus.includes(k) || voulus.includes(v)).map(([k, v]) => [v, k])).entries()].map(([v, k]) => ({ k: k === v ? k : `${v} (${k})`, a: clips.find((c) => c.name === v)! }))
      : clips.filter((c) => !voulus || voulus.some((v) => c.name.includes(v))).map((a) => ({ k: a.name, a }));
    const col = +(p.get('n') ?? 6), nl = +(p.get('lignes') ?? liste.length), w = Math.floor(W / col), h = Math.floor(H / nl);
    const b = boite(obj), c = b.getCenter(new THREE.Vector3()), ray = b.getSize(new THREE.Vector3()).length() / 2 * +(p.get('zoom') ?? 0.95);
    liste.forEach(({ k, a }, i) => { for (let j = 0; j < col; j++) {
      const boucle = /repos|marche|course|sprint|vol|etourdi|incante|canalise/.test(k), t = a.duration * j / (boucle ? col : col - 1);
      poser(mix, a, t); rendre(j * w, i * h, w - 2, h - 2, c, ray, az0, 0.2); note(j ? t.toFixed(2) : `${k} ${a.duration.toFixed(2)} s`, j * w, i * h);
    } });
  } else if (vue === 'vif') {
    // plusieurs exemplaires animés en direct : mesure des images par seconde
    const { obj, clips, f } = await charge(nom, p.get('teinte')), n = +(p.get('n') ?? 20), mixes: THREE.AnimationMixer[] = [];
    for (let i = 0; i < n; i++) { const o = clone(obj); o.position.set((i % 5) * 3 - 6, 0, -Math.floor(i / 5) * 3); s.add(o); const m = new THREE.AnimationMixer(o), a = m.clipAction(clips.find((c) => c.name === f.clips[p.get('clips') ?? 'course'])!); a.play(); a.time = Math.random(); mixes.push(m); }
    let av = performance.now();
    r.setAnimationLoop((t) => { const dt = (t - av) / 1000; av = t; mixes.forEach((m) => m.update(dt)); rendre(0, 0, W, H, new THREE.Vector3(0, 0.8, -3), 4.5, 0.4, 0.3); });
    (window as any).__renderInfo = () => r.info.render;
  } else {
    const { obj, clips, f } = await charge(nom, p.get('teinte')); s.add(obj);
    const clip = p.get('clip') ?? 'repos', a = clips.find((k) => k.name === (f?.clips[clip] ?? clip));
    if (a) poser(new THREE.AnimationMixer(obj), a, +(p.get('t') ?? 0.2));
    const b = boite(obj), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), ray = t.length() / 2 * +(p.get('zoom') ?? 0.86);
    if (p.has('seul')) { const v = p.get('vise')?.split(',').map(Number); rendre(0, 0, W, H, v ? new THREE.Vector3(...(v as [number, number, number])) : c, +(p.get('ray') ?? ray), az0, +(p.get('el') ?? 14) * Math.PI / 180); }
    else {
      const w = Math.floor(W / 3), h = Math.floor(H / 2), v = [[35, 14], [90, 8], [0, 10], [150, 25], [-40, 55], [0, 0]];
      v.forEach(([aa, e], i) => { // la dernière case est un gros plan de l'avant
        const pr = i === 5, tete = pr ? new THREE.Vector3(c.x, b.min.y + t.y * +(p.get('ty') ?? 0.72), b.max.z - t.z * 0.12) : c;
        rendre((i % 3) * w, Math.floor(i / 3) * h, w - 2, h - 2, tete, pr ? ray * +(p.get('tr') ?? 0.36) : ray, (pr ? 25 : aa) * Math.PI / 180, (pr ? 8 : e) * Math.PI / 180);
      });
    }
    let tris = 0; obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) tris += m.geometry.index!.count / 3; });
    note(`${nom || p.get('glb')} ${p.get('teinte') ?? ''} : ${tris} triangles, ${t.x.toFixed(2)} × ${t.y.toFixed(2)} × ${t.z.toFixed(2)} m`, 4, 4);
  }
  (window as any).__ready = true;
}
