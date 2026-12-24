// CONTRATS de la vue. Chaque système d'affichage est indépendant : il lit la simulation et ne la modifie jamais.
import type * as THREE from 'three';
import type { Sim } from '../sim/sim';
import type { Actor, DungeonId, SimEvent, Vec3 } from '../sim/types';
import type { DungeonData, WorldData } from '../world/types';

export type QualityLevel = 'basse' | 'moyenne' | 'haute' | 'ultra';
export interface Quality {
  level: QualityLevel; pixelRatio: number; shadowSize: number; cascades: number; shadowDist: number; viewDist: number;
  grass: number; grassDist: number; trees: number; ssao: boolean; bloom: boolean; godrays: boolean; reflections: boolean; particles: number; lights: number;
}

/** Uniformes partagés par tous les shaders maison (même objet, jamais recréé). */
export interface SharedUniforms {
  uTime: { value: number }; uWind: { value: THREE.Vector3 };        // xy = direction, z = force 0..1
  uWet: { value: number }; uSnow: { value: number };                 // sol mouillé, neige fraîche, 0..1
  uSunDir: { value: THREE.Vector3 }; uSunColor: { value: THREE.Color }; uAmbient: { value: THREE.Color };
  uFogColor: { value: THREE.Color }; uFogDensity: { value: number }; uNight: { value: number };
  uPlayer: { value: THREE.Vector3 };                                 // pour coucher l'herbe
}

export interface Assets {
  /** charge (avec cache) un GLB de public/assets ; ne pas modifier l'objet renvoyé, le cloner */
  glb(path: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>;
  texture(path: string, opts?: { srgb?: boolean; repeat?: boolean }): Promise<THREE.Texture>;
  json<T>(path: string): Promise<T>;
  progress(): { loaded: number; total: number };
}

export interface ViewCtx {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  assets: Assets; quality: Quality; shared: SharedUniforms; world: WorldData;
  /** À appeler sur tout matériau éclairé : branche ombres en cascade, brouillard d'atmosphère, sol mouillé, neige. */
  prepare<M extends THREE.Material>(m: M, o?: { wet?: boolean; snow?: boolean; wind?: 'herbe' | 'feuilles' | 'tissu'; haut?: number /* tissu : hauteur (m, repère local) de l'attache, 1.45 par défaut */ }): M;
  /** Réserve limitée de lumières ponctuelles dynamiques : la vue choisit les plus proches. Renvoie une poignée. */
  light(o: { pos: Vec3; color: string; intensity: number; r: number; ttl?: number; flicker?: boolean }): { pos: Vec3; intensity: number; remove(): void };
  shake(amount: number, dur?: number): void;
  /**
   * Rend un objet prêt à dessiner AVANT qu'il ne paraisse : programmes de couleur et d'ombre compilés hors du fil principal avec la bonne cible, textures et
   * géométries envoyées par la file commune, premier dessin hors de l'écran. À utiliser pour tout ce qui naît ou change de matière en pleine partie :
   *   await ctx.prechauffe?.(corps.root); ctx.scene.add(corps.root);
   * L'objet n'a pas besoin d'être dans la scène ; les parties cachées sont préparées aussi. Dans un objet déjà affiché (arme changée), préchauffer la pièce
   * neuve puis l'ajouter. Ne jamais appeler renderer.compileAsync soi-même : hors de la vraie cible, il compile des programmes qui ne serviront pas.
   */
  prechauffe?(o: THREE.Object3D): Promise<void>;
  /** Travail ponctuel de la carte graphique (envoi ou copie de texture, cuisson d'une carte) : la file commune en fait au plus 3 ms et 6 Mo par image. octets : poids envoyé. */
  tache?(f: () => void, octets?: number): Promise<void>;
  /** Rendus annexes de la même scène (miroir de l'eau), faits juste avant l'image principale. Un renderer.render imbriqué dans un onBeforeRender oblige three à recalculer le programme de chaque matériau deux fois par image. */
  avantImage?: (() => void)[];
  /** option d'accessibilité « adoucir les éclairs » (posée par stage.eclairsDoux) : ni clignotement ni lumière brutale plein écran */
  eclairsDoux?: boolean;
}

export interface ViewSystem {
  name: string;
  init?(ctx: ViewCtx): Promise<void> | void;
  /** dt réel (s), alpha 0..1 = interpolation entre les deux derniers pas de simulation. Aucune allocation ici. */
  update?(dt: number, sim: Sim, alpha: number): void;
  onEvent?(e: SimEvent, sim: Sim): void;
  /** changement de lieu : 'monde' ou un donjon. Peut être asynchrone (l'écran de chargement attend). */
  enter?(space: 'monde' | DungeonId, data: WorldData | DungeonData, sim: Sim): Promise<void> | void;
  setQuality?(q: Quality): void;
}

/** Corps visible d'un acteur (héros, monstre, boss, PNJ). Créé par src/view/actors. */
export interface Body {
  root: THREE.Object3D;
  /** points d'attache en repère monde */
  point(name: 'main_d' | 'main_g' | 'tete' | 'torse' | 'sol' | 'bouche' | 'arme_bout' | 'dos', out: THREE.Vector3): THREE.Vector3;
  update(dt: number, a: Actor, now: number, alpha: number): void;
  flash(color: string, dur: number): void;
  dispose(): void;
}
