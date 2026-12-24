// Bibliothèque du décor : tous les modèles du catalogue en géométries compactes (3 niveaux de détail) et leurs deux matériaux partagés.
import * as THREE from 'three';
import type { QualityLevel, ViewCtx } from '../types';
import { creerMatieres, type Matieres } from './matieres';
import type { Demande, Reponse } from './textures.worker';

export type Famille = 's' | 'n';                          // solide (opaque) ou feuillage (découpé)
export interface Entree { file: string; size: [number, number, number]; tris: number; box: [number, number, number, number, number, number]; collider?: { k: 'c' | 'b'; r?: number; hx?: number; hz?: number; h: number; cx?: number; cz?: number }; sway?: 'herbe' | 'feuilles'; tablier?: object; avec?: { k: string; p: [number, number, number] }[] }
export interface Piece { cle: string; e: Entree; /** plus grande dimension (m) */ taille: number; niveaux: Partial<Record<Famille, THREE.BufferGeometry>>[]; /** porte du feuillage à teinter (lierre d'un mur…) */ lierre: boolean }
export interface Bibliotheque { pieces: Map<string, Piece>; matieres: Matieres; couches: { solides: string[]; feuillages: string[] } }
type Couches = { solides: { n: string; nor: boolean; orm: true | number }[]; feuillages: string[] };

async function textures(ctx: ViewCtx, c: Couches, base: string, niveau: QualityLevel) {
  const S3 = !!ctx.renderer.extensions.get('WEBGL_compressed_texture_s3tc') && !!ctx.renderer.extensions.get('WEBGL_compressed_texture_s3tc_srgb'), T = niveau === 'basse' ? 512 : 1024, NS = c.solides.length;
  const url = (n: string) => new URL(`${base}tex/${n}.webp`, document.baseURI).href, taches: Omit<Demande, 'id'>[] = [];
  for (const s of c.solides) taches.push({ mode: 'couleur', urls: [url(s.n), s.orm === true ? url(s.n + '_orm') : ''], rug: 1, taille: T, bc: S3 });
  for (const s of c.solides) taches.push({ mode: 'donnees', urls: [s.nor ? url(s.n + '_n') : '', s.orm === true ? url(s.n + '_orm') : ''], rug: s.orm === true ? 1 : s.orm, taille: T, bc: S3 });
  for (const f of c.feuillages) taches.push({ mode: 'feuille', urls: [url(f) + '#a'], rug: 1, taille: T, bc: S3 });
  const res: Uint8Array[][] = []; let suivant = 0;
  await Promise.all(Array.from({ length: Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)) }, () => new Promise<void>((ok, ko) => {
    const w = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' });
    const donner = () => { if (suivant < taches.length) { const id = suivant++; w.postMessage({ ...taches[id], id } satisfies Demande); } else { w.terminate(); ok(); } };
    w.onmessage = (e: MessageEvent<Reponse>) => { res[e.data.id] = e.data.niveaux; donner(); }; w.onerror = (e) => ko(new Error(`textures du décor : ${e.message}`)); donner();
  })));
  const aniso = Math.min(niveau === 'basse' ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy());
  const tableau = (l: Uint8Array[][], bc3: boolean, srgb: boolean) => {
    const niv = l[0].map((_, m) => { const n = l[0][m].length, d = new Uint8Array(n * l.length); l.forEach((x, i) => d.set(x[m], i * n)); return { data: d, width: T >> m, height: T >> m }; });
    const t = S3 ? new THREE.CompressedArrayTexture(niv as any, T, T, l.length, bc3 ? THREE.RGBA_S3TC_DXT5_Format : THREE.RGBA_S3TC_DXT1_Format, THREE.UnsignedByteType) : new THREE.DataArrayTexture(niv[0].data, T, T, l.length);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = !S3; t.anisotropy = aniso; t.needsUpdate = true;
    ctx.renderer.initTexture(t); if (S3) t.mipmaps = []; else (t.image as any).data = null;       // déjà sur la carte graphique : la mémoire est rendue
    return t;
  };
  return { couleur: tableau(res.slice(0, NS), false, true), donnees: tableau(res.slice(NS, 2 * NS), true, false), feuilles: tableau(res.slice(2 * NS), true, true) };
}

let enCours: Promise<Bibliotheque> | null = null;
/** Charge tout une seule fois ; les appels suivants (donjons, atelier…) partagent le résultat. */
export const bibliotheque = (ctx: ViewCtx, base = 'assets/decor/'): Promise<Bibliotheque> => (enCours ??= charger(ctx, base));

async function charger(ctx: ViewCtx, base: string): Promise<Bibliotheque> {
  const lire = async <T,>(f: string): Promise<T> => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f} : ${r.status}`); return r.json(); };
  const [cat, couches] = await Promise.all([lire<Record<string, Entree>>('catalogue.json'), lire<Couches>('couches.json')]);
  const pieces = new Map<string, Piece>();
  for (const [cle, e] of Object.entries(cat)) pieces.set(cle, { cle, e, taille: Math.max(...e.size), niveaux: [{}, {}, {}], lierre: false });
  const lots = Promise.all(['nature', 'village', 'props', 'perso'].map(async (l) => {
    const { scene } = await ctx.assets.glb(`decor/lots/${l}.glb`);
    scene.traverse((o) => {
      const m = o as THREE.Mesh, p = m.isMesh && pieces.get(m.userData.k); if (!p) return;
      const g = m.geometry, n = g.getAttribute('normal'), c = g.getAttribute('color'); g.setAttribute('a_normale', n); g.setAttribute('a_couleur', c); g.deleteAttribute('color'); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
      if (m.userData.f === 'n' && !m.userData.l) { const a = g.getAttribute('_mat').array; for (let i = 2; i < a.length && !p.lierre; i += 4) p.lierre = a[i] === 1; }
      p.niveaux[m.userData.l][m.userData.f as Famille] = g;
    });
  }));
  const [t] = await Promise.all([textures(ctx, couches, base, ctx.quality.level), lots]);
  return { pieces, matieres: creerMatieres(ctx, t), couches: { solides: couches.solides.map((s) => s.n), feuillages: couches.feuillages } };
}
