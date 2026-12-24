// Serviteurs des classes. Le code des spéciaux remplace leur puissance par celle du maître : les coefficients se lisent en % de SA puissance.
import type { MonsterDef } from '../../sim/types';
import { ab, coup, cone, deg, proj, cercle } from './outils';

const f = (id: string, name: string, model: string, o: Partial<MonsterDef> & Pick<MonsterDef, 'abilities' | 'codex'>): MonsterDef =>
  ({ id, name, family: 'familier', model, scale: 1, radius: 0.4, height: 1, hp: 1, dmg: 1, speed: 8.5, ai: 'familier', aggro: 0, xp: 0, loot: '', ...o });

export const FAMILIERS: Record<string, MonsterDef> = Object.fromEntries([
  f('fam_loup', 'Loup de brume', 'loup', { tint: 'lune', scale: 1.05, radius: 0.5, codex: 'Il vient quand on siffle, et seulement s’il en a envie.', abilities: [
    ab('fam_morsure', 'Morsure de brume', 'Mord : {0} % de la puissance du maître.', 'morsure', 1, 2.2, [coup(cone(2.6, 100), 0.25, [deg(0.23, 'nature')], 'crocs')], { school: 'nature' }),
  ] }),
  f('fam_diablotin', 'Diablotin sous contrat', 'imp', { tint: 'braise', scale: 0.8, radius: 0.35, codex: 'A lu le contrat. Vous, non.', abilities: [
    ab('fam_crachat', 'Crachat de braise', 'Crache du feu : {0} % de la puissance du maître.', 'jette', 1.3, 14, [proj(20, 0.35, 16, [deg(0.24, 'feu')], { homing: 4, delay: 0.25, vfx: 'boule' })], { school: 'feu' }),
  ] }),
  f('fam_colosse', 'Colosse d’abîme', 'golem', { tint: 'obsidienne', scale: 1.35, radius: 0.8, height: 2.6, hp: 3, speed: 7, codex: 'Il ne restera pas. Ne lui demandez pas pourquoi.', abilities: [
    ab('fam_poing', 'Poing d’abîme', 'Écrase le sol : {0} % de la puissance du maître à 3 m à la ronde.', 'frappe_sol', 1.4, 3, [coup(cercle(3.4), 0.45, [deg(0.55, 'ombre', 2)], 'fracas')], { school: 'ombre' }),
  ] }),
].map(x => [x.id, x]));
