// Chargement des modèles, textures et catalogues : cache, progression, Meshopt, textures envoyées au GPU sans bloquer une image.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Assets } from './types';

type Glb = { scene: THREE.Group; animations: THREE.AnimationClip[] };
export interface AssetsPlus extends Assets { dispose(): void }

/** base : dossier servi (public/assets). Un chemin qui commence par « / » est pris tel quel. */
export function creerAssets(renderer: THREE.WebGLRenderer, base = 'assets/'): AssetsPlus {
  const cache = new Map<string, Promise<any>>();
  let loaded = 0, total = 0;
  const url = (p: string) => (p.startsWith('/') || p.startsWith('http') ? p : base + p);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), bitmaps = new THREE.ImageBitmapLoader();
  bitmaps.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

  // ── envoi au GPU, au plus 3 ms par image : évite l'à-coup du premier affichage d'une texture
  const file: { t: THREE.Texture; ok: () => void }[] = [];
  let pompe = false;
  const vider = () => {
    const t0 = performance.now();
    while (file.length && performance.now() - t0 < 3) { const { t, ok } = file.shift()!; renderer.initTexture(t); ok(); }
    if (file.length) suivant(); else pompe = false;
  };
  const suivant = () => { document.hidden ? setTimeout(vider, 4) : requestAnimationFrame(vider); };
  const envoyer = (t: THREE.Texture) => new Promise<void>((ok) => { file.push({ t, ok }); if (!pompe) { pompe = true; suivant(); } });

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
    glb: (path) => garder('glb|' + path, async () => {
      const g = await gltf.loadAsync(url(path)), textures = new Set<THREE.Texture>();
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) for (const v of Object.values(mat)) if (v instanceof THREE.Texture) { v.anisotropy = aniso; textures.add(v); }
      });
      await Promise.all([...textures].map(envoyer));
      return { scene: g.scene, animations: g.animations } as Glb;
    }),
    texture: (path, o = {}) => garder(`tex|${path}|${o.srgb ?? true}|${o.repeat ?? false}`, async () => {
      const t = new THREE.Texture(await bitmaps.loadAsync(url(path)));
      t.flipY = false;                           // déjà retournée pendant le décodage, hors du fil principal
      t.colorSpace = o.srgb ?? true ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
      await envoyer(t);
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
