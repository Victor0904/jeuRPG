// Écriture compacte des capacités et des talents, partagée par les armes et les classes.
import type { AbilityDef, Action, AnimTag, Effect, School, Shape, StatMod, TalentDef, TalentEffect } from '../../sim/types';

// ── formes
export const cone = (r: number, angle: number): Shape => ({ k: 'cone', r, angle });
export const ligne = (len: number, w: number): Shape => ({ k: 'ligne', len, w });
export const cercle = (r: number): Shape => ({ k: 'cercle', r });

// ── effets
export const deg = (coef: number, school: School = 'physique', rupture = 0): Effect => (rupture ? { t: 'degats', coef, school, rupture } : { t: 'degats', coef, school });
export const st = (id: string, o: { dur?: number; stacks?: number } = {}): Effect => ({ t: 'statut', id, ...o });
export const surSoi = (id: string, o: { dur?: number; stacks?: number } = {}): Effect => ({ t: 'statut', id, self: true, ...o });
export const soin = (coef: number, pctMax = 0): Effect => (pctMax ? { t: 'soin', coef, pctMax } : { t: 'soin', coef });
export const bouclier = (coef: number, dur: number): Effect => ({ t: 'bouclier', coef, dur });
export const rend = (amount: number, which: 1 | 2 = 1): Effect => ({ t: 'ressource', amount, which, self: true });
export const recharge = (ability: string, amount: number): Effect => ({ t: 'recharge', ability, amount });
export const repousse = (force: number): Effect => ({ t: 'repousse', force });
export const attire = (force: number): Effect => ({ t: 'attire', force });
export const execute = (under: number, coef: number, school: School = 'physique'): Effect => ({ t: 'execute', under, coef, school });

// ── actions
type A<T extends Action['t']> = Extract<Action, { t: T }>;
export const coup = (shape: Shape, delay: number, effects: Effect[], vfx = 'taille'): Action => ({ t: 'coup', shape, delay, effects, vfx });
export const proj = (speed: number, radius: number, range: number, effects: Effect[], o: Partial<A<'projectile'>> = {}): Action => ({ t: 'projectile', speed, radius, range, effects, ...o });
export const zone = (at: 'cible' | 'visee' | 'soi', shape: Shape, effects: Effect[], o: Partial<A<'zone'>> = {}): Action => ({ t: 'zone', at, shape, effects, ...o });
export const elan = (dist: number, speed: number, o: Partial<A<'elan'>> = {}): Action => ({ t: 'elan', dist, speed, ...o });
export const soi = (effects: Effect[], vfx?: string): Action => (vfx ? { t: 'soi', effects, vfx } : { t: 'soi', effects });
export const special = (id: string, n = 0, effects?: Effect[], vfx?: string): Action => ({ t: 'special', id, n, ...(effects && { effects }), ...(vfx && { vfx }) });

// ── capacités
type Opt = Partial<Omit<AbilityDef, 'id' | 'name' | 'desc' | 'icon' | 'lock' | 'range' | 'anim' | 'actions'>>;
/** sans option : attaque physique de niveau 1, sans recharge, dirigée par la visée */
export const ab = (id: string, name: string, desc: string, anim: AnimTag, lock: number, range: number, actions: Action[], o: Opt = {}): AbilityDef =>
  ({ id, name, desc, icon: 'sort/' + id, school: 'physique', level: 1, cd: 0, target: 'direction', lock, range, anim, actions, ...o });

// ── talents
export const stat = (s: StatMod['stat'], add: number): TalentEffect => ({ t: 'stat', mod: { stat: s, add } });
export const statPct = (s: StatMod['stat'], mul: number): TalentEffect => ({ t: 'stat', mod: { stat: s, mul } });
type Champ = Extract<TalentEffect, { t: 'cap' }>['field'];
export const cap = (ability: string, field: Champ, add: number): TalentEffect => ({ t: 'cap', ability, field, add });
export const capPct = (ability: string, field: Champ, mul: number): TalentEffect => ({ t: 'cap', ability, field, mul });
export const ajout = (ability: string, ...effects: Effect[]): TalentEffect => ({ t: 'ajout', ability, effects });
export const passif = (id: string, value = 1): TalentEffect => ({ t: 'special', id, value });

/** [id, nom, rangs, valeur {v} par rang, description, effets, prérequis éventuel] */
export type T = [string, string, number, number, string, TalentEffect[], string?];
const PLACES: [number, number, number][] = [[0, 0, 0], [0, 2, 0], [1, 0, 3], [1, 2, 3], [2, 0, 7], [2, 2, 7], [3, 1, 12]]; // rangée, colonne, points requis
/** Sept talents : deux d'entrée, deux à 3 points, deux à 7, la clé de voûte à 12. */
export const branche = (branch: 0 | 1 | 2, list: [T, T, T, T, T, T, T]): TalentDef[] => list.map(([id, name, maxRank, v, desc, effects, requires], i) => {
  const [row, col, need] = PLACES[i];
  return { id, name, desc, icon: 'talent/' + id, branch, row, col, maxRank, need, v, effects, ...(requires && { requires }), ...(i === 6 && { keystone: true }) };
});
