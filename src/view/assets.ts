// Chargement des modèles, textures et catalogues : cache, progression, Meshopt, travaux de la carte graphique étalés sur plusieurs images.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Assets } from './types';

type Glb = { scene: THREE.Group; animations: THREE.AnimationClip[] };
export interface AssetsPlus extends Assets {
  /** file commune des travaux de la carte graphique : voir ViewCtx.tache. `octets` : poids envoyé, quand on le connaît */
  tache(f: () => void, octets?: number): Promise<void>;
  /** textures envoyées par la file, sauf celles qui y sont déjà */
  textures(l: Iterable<THREE.Texture>): Promise<unknown>;
  dispose(): void;
}
const poids = (t: THREE.Texture) => { const i = t.image as { width?: number; height?: number; depth?: number } | null; return (i?.width ?? 0) * (i?.height ?? 0) * (i?.depth ?? 1) * 4; };

/** base : dossier servi (public/assets). Un chemin qui commence par « / » est pris tel quel. libre() : vrai derrière un écran de chargement, où la file peut prendre son temps. */
export function creerAssets(renderer: THREE.WebGLRenderer, base = 'assets/', libre = () => false): AssetsPlus {
  const cache = new Map<string, Promise<any>>();
  let loaded = 0, total = 0;
  const url = (p: string) => (p.startsWith('/') || p.startsWith('http') ? p : base + p);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), bitmaps = new THREE.ImageBitmapLoader();
  bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

  // ── file des travaux GPU : par image, au plus 3 ms de calcul et 6 Mo d'envoi (le reste du coût est payé plus tard, par la carte)
  const file: { f: () => void; octets: number; ok: () => void; non: (e: unknown) => void }[] = [];
  let pompe = false;
  const vider = () => {
    const t0 = performance.now(), l = libre(), ms = l ? 14 : 3, max = l ? 48e6 : 6e6; let n = 0;
    do { const { f, octets, ok, non } = file.shift()!; n += octets; try { f(); ok(); } catch (e) { non(e); } } while (file.length && performance.now() - t0 < ms && n + file[0].octets <= max);
    if (file.length) suivant(); else pompe = false;
  };
  const suivant = () => { document.hidden ? setTimeout(vider, 4) : requestAnimationFrame(vider); };
  const tache: AssetsPlus['tache'] = (f, octets = 0) => new Promise((ok, non) => { file.push({ f, octets, ok, non }); if (!pompe) { pompe = true; suivant(); } });
  const enAttente = new Map<THREE.Texture, Promise<void>>(), aEnvoyer = (t: THREE.Texture) => t.version > 0 && !(t as any).isRenderTargetTexture && !!t.image && (renderer.properties.get(t) as { __version?: number }).__version !== t.version;
  const textures: AssetsPlus['textures'] = (l) => Promise.all([...l].map((t) => {
    if (!aEnvoyer(t)) return; let p = enAttente.get(t);
    if (!p) enAttente.set(t, p = tache(() => { enAttente.delete(t); if (aEnvoyer(t)) renderer.initTexture(t); }, poids(t))); return p;
  }));

  /** cache + comptage ; un échec est retiré du cache pour permettre un nouvel essai */
  const garder = <T>(cle: string, f: () => Promise<T>): Promise<T> => {
    let p = cache.get(cle);
    if (!p) {
      total++;
      p = f().finally(() => { loaded++; });
      p.catch(() => cache.delete(cle));
      cache.set(cle, p);
    }
    return p;
  };

  return {
    tache, textures,
    glb: (path) => garder('glb|' + path, async () => {
      const g = await gltf.loadAsync(url(path)), liste = new Set<THREE.Texture>();
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) for (const v of Object.values(mat)) if (v instanceof THREE.Texture) { v.anisotropy = aniso; liste.add(v); }
      });
      await textures(liste);
      return { scene: g.scene, animations: g.animations } as Glb;
    }),
    texture: (path, o = {}) => garder(`tex|${path}|${o.srgb ?? true}|${o.repeat ?? false}`, async () => {
      const t = new THREE.Texture(await bitmaps.loadAsync(url(path)));
      t.flipY = false;                           // déjà retournée pendant le décodage, hors du fil principal
      t.colorSpace = o.srgb ?? true ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
      await textures([t]);
      return t;
    }),
    json: (path) => garder('json|' + path, async () => {
      const r = await fetch(url(path));
      if (!r.ok) throw new Error(`${path} : ${r.status}`);
      return r.json();
    }),
    progress: () => ({ loaded, total }),
    dispose() { for (const [k, p] of cache) if (k.startsWith('tex|')) p.then((t: THREE.Texture) => t.dispose(), () => {}); cache.clear(); },
  };
}

// ───────────── Préchauffe
type Maille = THREE.Mesh & { customDepthMaterial?: THREE.Material };
const OMBRE_COTE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as Record<THREE.Side, THREE.Side>;
const image = () => new Promise<void>((ok) => { document.hidden ? setTimeout(ok, 8) : requestAnimationFrame(() => ok()); });

/**
 * Rend un objet prêt à dessiner avant qu'il ne paraisse. Un programme three dépend de la cible de rendu, des lumières de la scène et du genre d'objet, et
 * la carte graphique ne finit son travail qu'au premier dessin : on compile donc avec la vraie cible (couleur et ombre), sans bloquer le fil principal, puis
 * on dessine l'objet une fois dans un « studio » de deux pixels, éclairé comme la scène.
 */
export class Prechauffe {
  readonly camera = new THREE.PerspectiveCamera(); private studio = new THREE.Scene(); private cible: THREE.WebGLRenderTarget; private vus = new WeakSet<object>(); private sujet: THREE.Object3D | null = null; private lampes: any[];
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private assets: AssetsPlus) {
    const profondeur = (type: THREE.TextureDataType) => new THREE.DepthTexture(2, 2, type), inverse = r.capabilities.reversedDepthBuffer;
    this.camera.layers.enableAll(); this.studio.add(new THREE.DirectionalLight(), new THREE.HemisphereLight()); this.studio.matrixWorldAutoUpdate = false;
    this.cible = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthTexture: profondeur(inverse ? THREE.FloatType : THREE.UnsignedIntType) });
    // caméra d'ombre à la verticale : le décor la range avec l'abri de la pluie au lieu de la prendre pour une cascade
    const cam = new THREE.OrthographicCamera(), map = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RedFormat, depthTexture: profondeur(THREE.UnsignedIntType) }), champ = new THREE.Frustum(), un = new THREE.Vector2(1, 1), vue = new THREE.Vector4(0, 0, 1, 1);
    cam.layers.enableAll(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; cam.matrixWorld.set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    this.lampes = [{ name: 'studio', shadow: { autoUpdate: true, needsUpdate: false, mapSize: new THREE.Vector2(2, 2), camera: cam, map, getFrameExtents: () => un, getViewportCount: () => 1, getViewport: () => vue, getCamera: () => cam, getFrustum: () => champ, updateMatrices() {} } }];
  }
  /** passe d'ombre du studio : à appeler à la place de celle de la scène quand la caméra est celle-ci */
  ombres(dessiner: (l: any[], s: THREE.Object3D, c: THREE.Camera) => void) { if (this.sujet) dessiner(this.lampes, this.sujet, this.camera); }

  /** vrai s'il reste quelque chose à préparer */
  froid(o: THREE.Object3D) {
    const pret = (m: THREE.Material) => (this.r.properties.get(m) as any).currentProgram?.isReady(); let f = false;
    o.traverse((x) => { const m = x as Maille; if (f || !m.material) return; const d = m.castShadow && m.customDepthMaterial; f = [m.material].flat().some((y) => !pret(y)) || !!d && !pret(d); });
    return f;
  }

  /** programmes de couleur et d'ombre de ces objets, compilés en parallèle par le pilote. scene : celle dont les lumières comptent */
  async programmes(l: Maille[], scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.r, liste = (x: object[]) => ({ traverse: (f: (o: object) => void) => x.forEach(f), traverseVisible() {} }) as unknown as THREE.Scene, avant = r.getRenderTarget();
    const portees = l.filter((o) => o.castShadow && !Array.isArray(o.material)).flatMap((o) => {
      const m = o.material as THREE.MeshStandardMaterial, d = o.customDepthMaterial as THREE.MeshDepthMaterial | undefined; if (!d) return [];
      d.side = m.shadowSide ?? OMBRE_COTE[m.side]; d.alphaTest = m.alphaTest; d.alphaMap = m.alphaMap; d.map = m.map;       // comme WebGLShadowMap au moment de dessiner
      return [Object.create(o, { material: { value: d } }) as object];
    });
    r.setRenderTarget(this.cible); r.compile(liste(l), camera, scene); r.compile(liste(portees), camera, scene); r.setRenderTarget(avant);
    const neufs = r.info.programs!.filter((p) => !this.vus.has(p)) as unknown as { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown }[];
    while (neufs.some((p) => !p.isReady())) await image();
    await Promise.all(neufs.map((p) => this.assets.tache(() => { this.vus.add(p); p.getUniforms(); p.getAttributes(); })));      // chaque lecture d'uniforme attend la carte : on étale
  }
  async objet(o: THREE.Object3D) {
    const l: Maille[] = [], tex = new Set<THREE.Texture>(); o.traverse((x) => { if ((x as THREE.Mesh).material) l.push(x as Maille); }); if (!l.length) return;
    this.studio.environment = this.scene.environment;
    await this.programmes(l, this.studio, this.camera);
    const note = (v: unknown) => { if (v instanceof THREE.Texture) tex.add(v); else if (Array.isArray(v)) v.forEach(note); };
    for (const { material } of l) for (const m of [material].flat()) { Object.values(m).forEach(note); for (const u of Object.values((this.r.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> }).uniforms ?? {})) note(u?.value); }
    await this.assets.textures(tex); await this.assets.tache(() => this.dessine(o, l));
  }
  private dessine(o: THREE.Object3D, l: Maille[]) {
    const r = this.r, avant = r.getRenderTarget(), vues = new Map<THREE.Object3D, boolean>(), champ = l.map((m) => m.frustumCulled);
    o.traverse((x) => { vues.set(x, x.visible); x.visible = true; }); for (const m of l) m.frustumCulled = false;
    this.studio.children.push(o); this.sujet = o;                                                        // sans changer de parent : l'objet peut déjà être quelque part
    try { r.setRenderTarget(this.cible); r.render(this.studio, this.camera); } finally {
      this.sujet = null; this.studio.children.pop(); r.setRenderTarget(avant); for (const [x, v] of vues) x.visible = v; l.forEach((m, i) => { m.frustumCulled = champ[i]; });
    }
  }
}
