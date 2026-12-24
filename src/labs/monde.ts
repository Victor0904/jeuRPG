// Atelier du monde : /lab.html?m=monde [&vue=maisons | &poi=clairmoulin | &x=0&z=0] [&d=distance] [&h=hauteur °] [&a=azimut °] [&portee=m] [&nu=1 sans végétation]
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { construire, VILLAGES, type Fiche } from '../world/settlements';
import type { Placement, WorldData } from '../world/types';

type Entree = Fiche & { file: string; size: [number, number, number]; box?: number[] };
// une seule copie de chaque texture pour tous les GLB
const textures = new Map<string, Promise<THREE.Texture>>(), images = new THREE.TextureLoader();
const chargeur = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register((parser) => ({
  name: 'partage', loadTexture(i: number) {
    const t = parser.json.textures[i], uri = parser.json.images[t.source ?? t.extensions?.EXT_texture_webp?.source].uri; if (!uri) return null; const url = new URL((parser.options as unknown as { path: string }).path + uri, location.href).href;
    return textures.get(url) ?? textures.set(url, images.loadAsync(url).then((x) => { x.flipY = false; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; return x; })).get(url)!;
  },
}));
const PROVISOIRE: Record<string, number> = { arbre: 0x5f7a3f, os: 0xece0c4, rempart: 0x8d8678, basalte: 0x2c2a2e, cristal: 0x9fd4ea, pilier: 0xc07a45, arche: 0xc07a45, tente: 0xb08a5a, ble: 0xd8b04a, feu: 0xff7a2b, lampadaire: 0x4a3a2a };

async function instancier(scene: THREE.Object3D, props: Placement[], cat: Record<string, Entree>) {
  const par = new Map<string, Placement[]>(); for (const p of props) (par.get(p.asset) ?? par.set(p.asset, []).get(p.asset)!).push(p);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  await Promise.all([...par].map(async ([cle, ps]) => {
    const e = cat[cle], [g, nom] = cle.split('/'); if (!e) { console.warn('asset inconnu', cle); return; }
    let racine: THREE.Object3D | null = null;
    try { racine = (await chargeur.loadAsync('assets/decor/' + e.file)).scene; } catch { /* pas encore produit : volume provisoire */ }
    if (!racine) { const [x, y, z] = e.size, k = Object.keys(PROVISOIRE).find((n) => nom.startsWith(n)); const b = new THREE.Mesh(new THREE.BoxGeometry(x * 0.9, y, z * 0.9).translate(0, y / 2, 0), new THREE.MeshStandardMaterial({ color: k ? PROVISOIRE[k] : 0x8a7a66, transparent: true, opacity: 0.85 })); racine = new THREE.Group(); racine.add(b); }
    racine.updateMatrixWorld(true);
    racine.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, ps.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
      const mat = im.material as THREE.MeshStandardMaterial; if (mat.map) { mat.side = mat.alphaTest || mat.transparent ? THREE.DoubleSide : mat.side; if (mat.transparent && g !== 'perso') { mat.transparent = false; mat.alphaTest = 0.4; } }
      ps.forEach((p, i) => { m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(haut, p.yaw), new THREE.Vector3(p.s, p.s, p.s)).multiply(o.matrixWorld); im.setMatrixAt(i, m); im.setColorAt(i, c.set(p.tint ?? '#ffffff')); });
      scene.add(im);
    });
  }));
}
/** Relief : bloc proche fin + monde entier grossier, teinté par les biomes. */
function relief(w: WorldData, cx: number, cz: number, taille: number, n: number, dy = 0) {
  const g = new THREE.PlaneGeometry(taille, taille, n, n).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), c = new THREE.Color(), t = new THREE.Color();
  const teintes: Record<string, string> = { prairie: '#7f9a45', automne: '#a5743a', marais: '#5d6240', desert: '#d8a463', neige: '#e4ebf0', volcan: '#3d383a', montagne: '#847a6c', plage: '#d9c08a', ville: '#a08c70' };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, (w.terrainAt ?? w.heightAt)(x, z) + dy, z); c.setRGB(0, 0, 0); for (const [b, v] of Object.entries(w.biomeAt(x, z))) { t.set(teintes[b]); c.r += t.r * v; c.g += t.g * v; c.b += t.b * v; } t.set('#8f7450'); c.lerp(t, w.roadAt(x, z)); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; m.castShadow = true; return m;
}
function eau(w: WorldData, cx: number, cz: number, taille: number, n: number) {
  const g = new THREE.PlaneGeometry(taille, taille, n, n).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = w.waterAt(x, z); p.setXYZ(i, x, y > -1e3 ? y : NaN, z); }
  const id = g.index!.array, ok: number[] = []; for (let i = 0; i < id.length; i += 3) if (![0, 1, 2].some((k) => Number.isNaN(p.getY(id[i + k])))) ok.push(id[i], id[i + 1], id[i + 2]); for (let i = 0; i < p.count; i++) if (Number.isNaN(p.getY(i))) p.setY(i, -50); g.setIndex(ok); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4f8596', transparent: true, opacity: 0.78, roughness: 0.15, metalness: 0.2 }));
}

export default async function (root: HTMLElement, q: URLSearchParams) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; root.append(r.domElement);
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 45), innerWidth / innerHeight, 0.5, 9000), num = (k: string, d: number) => +(q.get(k) ?? d); s.background = new THREE.Color('#b9cbd6');
  s.add(new THREE.HemisphereLight('#cfe0f0', '#6a5a44', 1.5)); const sol = new THREE.DirectionalLight('#ffe6bd', 3.4); s.add(sol, sol.target);
  const cat: Record<string, Entree> = await (await fetch('assets/decor/catalogue.json')).json();
  let c = new THREE.Vector3(), d = num('d', 60);
  if (q.get('vue') === 'maisons') { // planche : un exemplaire de chaque type, sur sol plat
    const vus = new Map<string, { v: (typeof VILLAGES)[number]; b: (typeof VILLAGES)[number]['bats'][number] }>(); for (const v of VILLAGES) for (const b of v.bats) { const k = [b.t, b.w, b.d, b.n, !!b.pignon, !!b.aile, !!b.pierre, v.poi === 'tamarane'].join(); if (!vus.has(k)) vus.set(k, { v, b }); }
    const l = [...vus.values()].slice(num('de', 0), num('de', 0) + num('n', 24)), cols = num('cols', 6), props: Placement[] = [];
    l.forEach(({ v, b }, i) => { const pv = { ...b, x: (i % cols) * 24, z: Math.floor(i / cols) * 26, yaw: 0 }, vv = { ...v, x: 0, z: 0, bats: [pv] }, garde = VILLAGES.splice(0, VILLAGES.length, vv); props.push(...construire(() => 0, cat, [], [], []).settlements[0].props.filter((p) => Math.abs(p.x - pv.x) < 11 && Math.abs(p.z - pv.z) < 12)); VILLAGES.splice(0, 1, ...garde); });
    await instancier(s, props, cat); s.add(new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a8f6a' }))); c.set((cols - 1) * 12, 3, Math.floor((l.length - 1) / cols) * 13); d = num('d', 110);
  } else {
    const { loadWorld } = await import('../world/world'), w = await loadWorld(), p = w.pois.find((o) => o.id === q.get('poi')), portee = num('portee', 260);
    c.set(p?.x ?? num('x', 0), 0, p?.z ?? num('z', 0)); c.y = w.heightAt(c.x, c.z) + num('dy', 3); (window as any).monde = w;
    const props: Placement[] = []; for (const o of w.settlements) for (const pl of o.props) if (Math.hypot(pl.x - c.x, pl.z - c.z) < portee) props.push(pl);
    if (!q.get('nu')) for (let tz = Math.floor((c.z - portee + 3072) / 128); tz <= (c.z + portee + 3072) / 128; tz++) for (let tx = Math.floor((c.x - portee + 3072) / 128); tx <= (c.x + portee + 3072) / 128; tx++) for (const pl of w.scatter(tx, tz)) if (Math.hypot(pl.x - c.x, pl.z - c.z) < portee) props.push(pl);
    console.log(props.length, 'objets'); await instancier(s, props, cat);
    const t = Math.min(portee * 2.4, 6144); s.add(relief(w, c.x, c.z, t, 420), relief(w, 0, 0, 6144, 512, -3), eau(w, c.x, c.z, t, 300), eau(w, 0, 0, 6144, 512)); s.fog = new THREE.Fog('#b9cbd6', portee * 2, 5200);
  }
  const a = num('a', 30) * Math.PI / 180, h = num('h', 28) * Math.PI / 180; cam.position.set(c.x + Math.sin(a) * Math.cos(h) * d, c.y + Math.sin(h) * d, c.z + Math.cos(a) * Math.cos(h) * d);
  const o = new OrbitControls(cam, r.domElement); o.target.copy(c); o.update();
  const R = Math.min(300, d * 0.9); sol.position.copy(c).add(new THREE.Vector3(-0.55, 0.8, 0.5).multiplyScalar(500)); sol.target.position.copy(c); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; Object.assign(sol.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 50, far: 1200 }); sol.shadow.camera.updateProjectionMatrix();
  r.setAnimationLoop(() => { o.update(); r.render(s, cam); (window as any).__ready = true; });
}
