// Tables de butin. Tous les pourcentages affichés dans le Codex viennent d'ici : aucune probabilité cachée ailleurs.
import type { Rank, Rarity } from '../sim/types';

export type LootSource = Rank | 'coffre' | 'grand_coffre' | 'premiere';
export interface LootRoll { chance: number; rarity: Record<Rarity, number> }
/** Chance (%) d'obtenir un objet, puis répartition (%) de sa rareté. Chaque ligne se tire séparément. */
const roll = (chance: number, commun: number, inhabituel: number, rare: number, epique: number, legendaire: number, relique: number): LootRoll =>
  ({ chance, rarity: { commun, inhabituel, rare, epique, legendaire, relique } });
export const LOOT: Record<LootSource, LootRoll[]> = {
  normal: [roll(14, 52, 33, 12.4, 2.3, 0.3, 0)],
  elite: [roll(45, 22, 41, 27.5, 8.3, 1.2, 0)],
  rare: [roll(100, 0, 34, 44, 18.5, 3.5, 0), roll(25, 20, 45, 28, 6, 1, 0)],
  ultra: [roll(100, 0, 0, 0, 65, 26, 9), roll(100, 0, 0, 62, 38, 0, 0), roll(50, 0, 35, 50, 15, 0, 0)],
  boss: [roll(100, 0, 0, 47, 41, 9, 3), roll(100, 0, 42, 45, 13, 0, 0), roll(50, 0, 45, 42, 13, 0, 0)],
  /** en plus de la ligne « boss », la première fois qu'un boss tombe */
  premiere: [roll(100, 0, 0, 0, 78, 17, 5)],
  coffre: [roll(100, 26, 42, 24.5, 6.5, 1, 0)],
  grand_coffre: [roll(100, 0, 26, 50, 20.5, 3.5, 0), roll(60, 15, 50, 29, 5.5, 0.5, 0)],
};
export const SOURCE_LABEL: Record<LootSource, string> = {
  normal: 'Normal', elite: 'Élite', rare: 'Rare', ultra: 'Ultra', boss: 'Boss', premiere: 'Boss, première victoire', coffre: 'Coffre', grand_coffre: 'Grand coffre',
};
/** En mode héroïque, cette part des objets rares devient épique. */
export const HEROIC_UPGRADE = 40;

/** Légendaire garanti au plus tard après ce nombre d'objets sans en voir un ; la chance monte à partir de PITY_FROM. */
export const PITY_FROM = 60, PITY_MAX = 160;
/** Multiplicateur de la chance de légendaire et de relique après n objets sans légendaire. */
export const pityMul = (n: number) => (n <= PITY_FROM ? 1 : 1 + (n - PITY_FROM) / 12);

/** Répartition des raretés (%) après chance de butin et protection contre la malchance. */
export function odds(r: LootRoll, luck = 0, pity = 0): Record<Rarity, number> {
  const w = { ...r.rarity }, good = 1 + luck / 100, p = pityMul(pity);
  w.rare *= good; w.epique *= good; w.legendaire *= good * p; w.relique *= good * p;
  if (pity >= PITY_MAX && w.legendaire + w.relique > 0) w.commun = w.inhabituel = w.rare = w.epique = 0;
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) w[k as Rarity] *= 100 / sum;
  return w;
}

/** Bourse et poches selon la famille du monstre (MonsterDef.loot) : or (chance %, multiple de goldUnit) et consommables (id, chance %). */
export interface Purse { gold: number; mul: number; pockets: [string, number][] }
const BEAST: Purse = { gold: 22, mul: 1.4, pockets: [['potion_vie', 5]] };
const PEOPLE: Purse = { gold: 70, mul: 1.5, pockets: [['potion_vie', 6], ['tourte', 1.2], ['elixir_forge', 0.8]] };
const RESTLESS: Purse = { gold: 55, mul: 1.3, pockets: [['potion_vie', 5], ['potion_esprit', 3], ['elixir_pierre', 0.8]] };
const MAGIC: Purse = { gold: 40, mul: 1.5, pockets: [['potion_esprit', 6], ['potion_vie', 4], ['elixir_vent', 0.8]] };
export const PURSES: Record<string, Purse> = {
  puglin: PEOPLE, brigand: PEOPLE, orc: PEOPLE, culte: PEOPLE, naga: PEOPLE, geant: PEOPLE, lycan: PEOPLE,
  mort_vivant: RESTLESS, demon: RESTLESS,
  esprit: MAGIC, elementaire: MAGIC, golem: MAGIC, sylve: MAGIC, gelee: MAGIC,
  tresor: { gold: 100, mul: 12, pockets: [['potion_vie', 40], ['eclat_ambre', 60], ['elixir_forge', 25]] },
};
export const purseOf = (family: string) => PURSES[family] ?? BEAST;
/** Éclats d'ambre par rang : [chance %, quantité maximale]. */
export const SHARDS: Record<LootSource, [number, number]> = { normal: [0.8, 1], elite: [12, 1], rare: [45, 2], ultra: [100, 4], boss: [100, 3], premiere: [100, 3], coffre: [15, 1], grand_coffre: [60, 2] };
