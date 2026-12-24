// Consommables et matériau de forge. Le noyau lit registry.data.consumables ; la touche Potion boit « potion_vie ».
import type { Consumable, StatusDef } from '../sim/types';
import { STATUSES } from './statuses';

const tonic = (id: string, name: string, dur: number, desc: string, o: Partial<StatusDef>): StatusDef => ({ id, name, desc, dur, kind: 'buff', icon: 'statut/regeneration', ...o });
for (const s of [
  tonic('elixir_forge', 'Bras de forgeron', 90, 'Dégâts +12 %.', { icon: 'statut/enrage', mods: [{ stat: 'degats', add: 12 }] }),
  tonic('elixir_pierre', 'Peau de pierre', 90, 'Subit 12 % de dégâts en moins.', { icon: 'statut/fortifie', taken: -12 }),
  tonic('elixir_vent', 'Vent dans le dos', 90, 'Hâte +10 %, vitesse +8 %.', { icon: 'statut/hate', mods: [{ stat: 'hate', add: 10 }, { stat: 'vitesse', add: 8 }] }),
  tonic('tourte', 'Bien nourri', 900, 'Vie maximale +8 %, soins reçus +8 %.', { mods: [{ stat: 'vie', mul: 8 }, { stat: 'soinsRecus', add: 8 }] }),
]) STATUSES[s.id] = s;

/** value = prix d'achat en unités d'or du niveau (goldUnit). stack = quantité maximale portée. */
export interface Conso extends Consumable { stack: number }
const c = (id: string, name: string, value: number, cd: number, stack: number, desc: string, effects: Consumable['effects']): Conso => ({ id, name, desc, icon: `item/${id}`, effects, cd, value, stack });
export const CONSUMABLES: Record<string, Conso> = Object.fromEntries([
  c('potion_vie', 'Fiole de sève rouge', 5, 18, 20, 'Rend 35 % de la vie, puis un peu plus pendant 8 s.', [{ t: 'soin', coef: 0, pctMax: 35 }, { t: 'statut', id: 'regeneration', self: true }]),
  c('potion_esprit', 'Fiole d’eau claire', 5, 18, 20, 'Rend 60 points de votre ressource de classe.', [{ t: 'ressource', amount: 60, self: true }]),
  c('elixir_forge', 'Élixir du forgeron', 12, 1, 10, 'Dégâts +12 % pendant 90 s.', [{ t: 'statut', id: 'elixir_forge', self: true }]),
  c('elixir_pierre', 'Élixir de pierre', 12, 1, 10, 'Dégâts subis −12 % pendant 90 s.', [{ t: 'statut', id: 'elixir_pierre', self: true }]),
  c('elixir_vent', 'Élixir de vent', 12, 1, 10, 'Hâte +10 % et vitesse +8 % pendant 90 s.', [{ t: 'statut', id: 'elixir_vent', self: true }]),
  c('tourte', 'Tourte d’Odeline', 9, 1, 10, 'Vie maximale +8 % et soins reçus +8 % pendant 15 min. Ne demandez pas ce qu’il y a dedans.', [{ t: 'statut', id: 'tourte', self: true }]),
  c('eclat_ambre', 'Éclat d’ambre', 25, 0, 999, 'Un morceau de lanterne éteinte. La forge en demande à partir du niveau +6.', []),
].map((x) => [x.id, x]));
