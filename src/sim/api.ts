// API publique de la simulation : ce que l'IA, les boss, l'interface, la vue et le robot joueur peuvent utiliser.
// La classe Sim (src/sim/sim.ts) l'implémente. Changer une signature ici = prévenir tout le monde : n'ajoutez que des membres.
import type { AbilityDef, Action, Actor, ActionSlot, CmdResult, Command, DungeonId, Effect, Intent, PlayerState, Rank, School, Shape, SimEvent, Space, StatusInst, TelegraphKind, Vec3 } from './types';
import type { DungeonData, WorldData } from '../world/types';

export interface Aim { yaw: number; pitch?: number; point?: Vec3; targetId?: number }

export interface SimApi {
  time: number;                                        // s, temps de jeu (tient compte du ralenti)
  readonly world: WorldData; dungeon: DungeonData | null; space: Space;
  player: Actor; state: PlayerState; actors: Map<number, Actor>;
  /** rempli par step(), vidé par l'appelant après lecture */
  events: SimEvent[];
  weather: { kind: 'clair' | 'nuages' | 'pluie' | 'orage' | 'brume' | 'neige' | 'blizzard' | 'sable' | 'cendres' | 'aurore'; k: number };
  hour: number;                                        // 0..24
  paused: boolean;

  /** un pas fixe (1/60 s). L'appelant boucle avec un accumulateur. */
  step(dt: number, intent: Intent): void;
  cmd(c: Command): CmdResult;
  serialize(): string;

  // ── hasard déterministe
  rand(): number; range(a: number, b: number): number; pick<T>(a: readonly T[]): T; chance(p: number): boolean;

  // ── acteurs
  spawn(defId: string, pos: Vec3, o?: { level?: number; rank?: Rank; yaw?: number; ownerId?: number; faction?: Actor['faction']; dur?: number; affixes?: string[]; name?: string }): Actor;
  remove(id: number): void;
  near(p: Vec3, r: number, faction?: Actor['faction']): Actor[];
  inShape(shape: Shape, pos: Vec3, yaw: number, faction?: Actor['faction']): Actor[];
  hostile(a: Actor, b: Actor): boolean;
  dist(a: Actor, b: Actor): number;                    // horizontale, bord à bord
  /** déplace avec collisions et relief ; la vitesse est en m/s */
  move(a: Actor, vx: number, vz: number, dt: number): void;
  /** direction (yaw) pour aller vers p en contournant les obstacles */
  steer(a: Actor, p: Vec3): number;
  playAnim(a: Actor, tag: Actor['anim']['tag'], dur: number): void;

  // ── combat
  use(a: Actor, ab: AbilityDef, aim: Aim): { ok: boolean; why?: string };
  runActions(a: Actor, ab: AbilityDef | null, actions: Action[], aim: Aim): void;
  /** zone annoncée puis déclenchée. onFire reçoit les cibles touchées. Renvoie l'identifiant de zone. */
  telegraph(src: Actor, o: { shape: Shape; pos: Vec3; yaw?: number; delay: number; kind?: TelegraphKind; school?: School; effects?: Effect[];
    follow?: number; dur?: number; tick?: number; vfx?: string; onFire?: (hit: Actor[]) => void }): number;
  cancelZone(zid: number): void;
  shoot(src: Actor, o: { pos?: Vec3; yaw: number; pitch?: number; speed: number; radius: number; range: number; homing?: number; targetId?: number; pierce?: number; effects: Effect[]; school: School; vfx?: string; explode?: Shape; arc?: boolean }): number;
  apply(src: Actor, dst: Actor, effects: Effect[], o?: { ability?: AbilityDef; heavy?: boolean; mul?: number; parryable?: boolean; dodgeable?: boolean }): void;
  addStatus(src: Actor, dst: Actor, id: string, o?: { dur?: number; stacks?: number }): void;
  removeStatus(a: Actor, id: string): void;
  status(a: Actor, id: string): StatusInst | undefined;
  addRupture(dst: Actor, amount: number): void;        // la Rupture ne monte pas pendant qu'elle est ouverte
  isInvulnerable(a: Actor): boolean;
  kill(a: Actor, killer?: Actor): void;
  recompute(a: Actor): void;                           // statistiques après équipement, talent ou statut

  // ── temps et annonces
  after(delay: number, fn: () => void): () => void;    // annulé si on change de lieu ; renvoie l'annulation
  emit(e: SimEvent): void;
  slowmo(dur: number, scale: number): void;

  // ── lieux
  enter(space: 'monde' | DungeonId, o?: { heroic?: boolean; tier?: number }): void;

  // ── lecture pour l'interface
  /** capacité dans une case, avec talents appliqués */
  slot(s: ActionSlot): { def: AbilityDef; ready: number; cdLeft: number; cd: number; charges: number; usable: boolean; why?: string } | null;
  /** capacité modifiée par les talents (dégâts, recharge, coût…) */
  resolve(a: Actor, abilityId: string): AbilityDef;
  /** ce que □/E ferait ici */
  interaction(): { kind: 'pnj' | 'donjon' | 'coffre' | 'butin' | 'autel' | 'sortie' | 'levier' | 'oeuf'; label: string; id: string } | null;
  lockId: number;                                      // cible verrouillée, 0 sinon
  softTargetId: number;                                // cible visée automatiquement, 0 sinon
}

// ───────────── Points d'extension : chaque module s'enregistre à l'import (src/sim/index.ts les importe tous)
export type AiFn = (sim: SimApi, a: Actor, dt: number) => void;
export type BossScript = { init(sim: SimApi, a: Actor): void; update(sim: SimApi, a: Actor, dt: number): void; end?(sim: SimApi, a: Actor, win: boolean): void };
export type SpecialFn = (sim: SimApi, a: Actor, ab: AbilityDef | null, aim: Aim, n: number) => void;
export const registry = {
  ai: {} as Record<string, AiFn>,
  bosses: {} as Record<string, BossScript>,            // clé = MonsterDef.id du boss
  specials: {} as Record<string, SpecialFn>,           // Action { t: 'special', id }
  /** talents et pouvoirs légendaires à code dédié : appelés sur chaque événement tant que le joueur possède l'effet */
  passives: {} as Record<string, (sim: SimApi, a: Actor, e: SimEvent, value: number) => void>,
  /** modules qui veulent un pas de simulation (apparitions, météo, quêtes…), dans l'ordre d'enregistrement */
  systems: [] as { name: string; step?(sim: SimApi, dt: number): void; onEvent?(sim: SimApi, e: SimEvent): void; enter?(sim: SimApi, space: string): void; cmd?(sim: SimApi, c: Command): CmdResult | undefined; interact?(sim: SimApi, id: string, kind: string): boolean }[],
};
