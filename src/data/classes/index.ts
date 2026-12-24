// Les 8 classes, et les textes de leurs capacités et talents avec les valeurs réelles.
import type { AbilityDef, Action, ClassDef, ClassId, Effect, TalentDef } from '../../sim/types';
import { chronolame } from './chronolame';
import { demoniste } from './demoniste';
import { forgerune } from './forgerune';
import { guerrier } from './guerrier';
import { magicien } from './magicien';
import { pretre } from './pretre';
import { sylvarque } from './sylvarque';
import { voleur } from './voleur';

export const CLASSES: Record<ClassId, ClassDef> = { guerrier, voleur, magicien, demoniste, pretre, sylvarque, forgerune, chronolame };

const effets = (a: Action): Effect[] => a.t === 'elan' ? a.hit ?? [] : a.t === 'zone' ? [...a.effects, ...(a.allies ?? [])] : 'effects' in a ? a.effects ?? [] : [];
const fr = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',').replace('-', '−');

/** Texte d'une capacité : {0}, {1}… = coefficients des dégâts et des soins, dans l'ordre des actions, en % de la puissance (sans le signe %).
 *  Passer la capacité renvoyée par sim.resolve() pour afficher les valeurs avec talents. */
export function texteSort(def: AbilityDef): string {
  const coefs = def.actions.flatMap(effets).filter(e => e.t === 'degats' || e.t === 'soin').map(e => (e as { coef: number }).coef);
  return def.desc.replace(/\{(\d)\}/g, (_, i) => fr((coefs[+i] ?? 0) * 100));
}
/** Texte d'un talent : {v} = valeur au rang donné (rang 1 affiché quand le talent n'est pas pris). */
export const texteTalent = (t: TalentDef, rang: number) => t.desc.replace(/\{v\}/g, fr((t.v ?? 1) * Math.max(1, rang)));
