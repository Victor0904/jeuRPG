// CONTRATS du monde ouvert et des donjons (données pures, sans three : lisibles par la simulation dans Node et par la vue).
import type { DungeonId, Space, Vec3, ZoneId } from '../sim/types';

export const WORLD_SIZE = 6144; // m, de -3072 à +3072 sur x et z

export type Biome = 'prairie' | 'automne' | 'marais' | 'desert' | 'neige' | 'volcan' | 'montagne' | 'plage' | 'ville';
export type PoiKind = 'village' | 'capitale' | 'donjon' | 'mine' | 'autel' | 'camp' | 'ruines' | 'tour' | 'champion' | 'panorama' | 'coffre' | 'faille';
export interface Poi { id: string; kind: PoiKind; name: string; zone: ZoneId; x: number; z: number; r: number; yaw?: number; dungeon?: DungeonId; level?: number }

/** Objet posé : asset = clé de public/assets/decor/catalogue.json. */
export interface Placement { asset: string; x: number; y: number; z: number; yaw: number; s: number; tint?: string }
export interface Npc { id: string; name: string; title: string; role: 'quete' | 'marchand' | 'forge' | 'transmo' | 'ecurie' | 'garde' | 'habitant' | 'failles'; x: number; z: number; yaw: number;
  look: { race: 'humain' | 'elfe' | 'orque'; sex: 'f' | 'm'; hair: number; hairColor: string; outfit: string[]; tint?: [string, string] }; lines: string[] }
export interface Settlement { poi: string; props: Placement[]; npcs: Npc[]; lights: { x: number; y: number; z: number; color: string; r: number }[] }

export interface SpawnArea { id: string; zone: ZoneId; x: number; z: number; r: number; level: [number, number]; monsters: string[]; count: number; respawn: number }

/** Obstacles : cercle vertical, ou boîte orientée. h = hauteur du sommet au-dessus de y. */
export type Collider = { k: 'c'; x: number; z: number; y: number; r: number; h: number } | { k: 'b'; x: number; z: number; y: number; hx: number; hz: number; yaw: number; h: number };

export interface WorldData extends Space {
  size: number;
  /** grille d'altitude régulière (n × n), ligne par ligne en z puis x : la vue en fait une texture */
  heights: Float32Array; n: number;
  normalAt(x: number, z: number): Vec3;
  /** poids 0..1 des biomes, somme 1 */
  biomeAt(x: number, z: number): Partial<Record<Biome, number>>;
  /** même donnée pour la vue : n2 × n2, RGBA8 ×2 = [prairie, automne, marais, desert] [neige, volcan, roche, route/pavé] */
  splatA: Uint8Array; splatB: Uint8Array; n2: number;
  zoneAt(x: number, z: number): ZoneId;
  roadAt(x: number, z: number): number;                // 0..1
  pois: Poi[]; settlements: Settlement[]; spawns: SpawnArea[];
  roads: { pts: [number, number][]; w: number }[];
  /** arbres, rochers… générés par tuile de 128 m, déterministes ; colliders déduits des mêmes données */
  scatter(tx: number, tz: number): Placement[];
  collidersNear(x: number, z: number, r: number): Collider[];
}

// ───────────── Donjons
export type DungeonTheme = 'mine_cuivre' | 'crypte' | 'mine_ambre' | 'racines' | 'galeries' | 'temple' | 'carriere' | 'tombeau' | 'mine_glace' | 'citadelle' | 'forge' | 'trone' | 'faille';
export interface DungeonSpawn { x: number; z: number; yaw: number; monster: string; pack: number; rank?: 'elite' | 'rare' | 'ultra' }
export interface DungeonRoom { id: number; kind: 'entree' | 'couloir' | 'combat' | 'tresor' | 'piege' | 'repos' | 'enigme' | 'boss'; x: number; z: number; hx: number; hz: number; y: number }
export interface Hazard { id: string; kind: 'pics' | 'lames' | 'feu' | 'rochers' | 'gel' | 'lave' | 'poison'; x: number; z: number; yaw: number; hx: number; hz: number; period: number; phase: number; dmg: number }
export interface DungeonData extends Space {
  id: DungeonId; name: string; theme: DungeonTheme; level: number; seed: number;
  rooms: DungeonRoom[];
  /** cellules de `cell` m : 0 vide, 1 sol, 2 rampe/escalier, 3 gouffre, 4 lave/eau ; floorY = altitude du sol de la cellule */
  cell: number; w: number; h: number; ox: number; oz: number; grid: Uint8Array; floorY: Float32Array;
  props: Placement[]; lights: { x: number; y: number; z: number; color: string; r: number; flicker?: boolean }[];
  spawns: DungeonSpawn[]; hazards: Hazard[]; chests: { id: string; x: number; z: number; yaw: number; big: boolean }[];
  doors: { id: string; x: number; z: number; yaw: number; w: number; opensOn: 'pack' | 'levier' | 'boss'; pack?: number }[];
  entry: { x: number; z: number; yaw: number }; boss: { id: string; x: number; z: number; yaw: number; arena: number };
}
