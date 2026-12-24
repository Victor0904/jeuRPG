// Échelle des nombres, SEULE source. Tout le reste s'exprime en coefficients de ces courbes.
import type { Rank, Stats } from './types';

export const MAX_LEVEL = 30;
/** Puissance d'un héros de niveau L avec un équipement de son niveau. La moitié vient du niveau, l'autre des objets. */
export const power = (L: number) => 20 * 1.105 ** (L - 1);
export const basePower = (L: number) => power(L) * 0.5;
export const gearPower = (ilvl: number) => power(ilvl) * 0.5;
/** Vie attendue d'un héros (× hpMul de classe) ; 60 % du niveau, 40 % des objets. */
export const heroHp = (L: number) => 220 * 1.1 ** (L - 1);
/** Dégâts par seconde attendus en rotation correcte, sans talents, en multiples de puissance. Avec 29 talents : × 1,45 environ. */
export const REF_DPS = 2.2;
/** DPS attendu d'un joueur moyen à son niveau (talents inclus). */
export const refDps = (L: number) => power(L) * REF_DPS * (1 + 0.45 * (L - 1) / 29);
/** Vie d'un monstre normal : tombe en ~5 s. Un boss : ~150 s. */
export const mobHp = (L: number) => refDps(L) * 5;
export const BOSS_HP = 30;
/** Dégâts d'un coup normal de monstre : 8 % de la vie attendue. Les coups annoncés de boss valent 4 à 7 fois cela. */
export const mobDmg = (L: number) => heroHp(L) * 0.08;

export const RANKS: Record<Rank, { chance: number; hp: number; dmg: number; loot: number; xp: number; scale: number; affixes: number }> = {
  normal: { chance: 0.78, hp: 1, dmg: 1, loot: 1, xp: 1, scale: 1, affixes: 0 },
  elite: { chance: 0.15, hp: 3.2, dmg: 1.35, loot: 3, xp: 3, scale: 1.18, affixes: 1 },
  rare: { chance: 0.055, hp: 5, dmg: 1.5, loot: 6, xp: 6, scale: 1.25, affixes: 2 },
  ultra: { chance: 0.015, hp: 9, dmg: 1.8, loot: 20, xp: 15, scale: 1.45, affixes: 3 },
  boss: { chance: 0, hp: BOSS_HP, dmg: 1, loot: 12, xp: 25, scale: 1, affixes: 0 },
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Écart de niveau : multiplie les dégâts de src vers dst. Adouci pour qu'un héros habile batte plus fort que lui. */
export const levelFactor = (src: number, dst: number) => { const d = src - dst; return d >= 0 ? clamp(1 + 0.05 * d, 1, 1.35) : clamp(1 + 0.035 * d, 0.65, 1); };
/** Réduction par l'armure, plafonnée à 60 %. L'armure attendue des plaques donne ~35 %. */
export const armorReduction = (armor: number, attackerLevel: number) => Math.min(0.6, armor / (armor + 400 * 1.1 ** (attackerLevel - 1)));
/** Expérience pour passer de L à L+1, exprimée en monstres normaux du même niveau. */
export const mobXp = (L: number) => Math.round(20 * 1.12 ** (L - 1));
export const xpToNext = (L: number) => Math.round(mobXp(L) * (14 + 3.2 * L));

export const ZERO: Stats = { puissance: 0, vie: 0, armure: 0, critique: 5, degatsCrit: 60, hate: 0, vitesse: 0, volDeVie: 0, reduction: 0, soinsRecus: 0, endurance: 100, rupture: 0, chance: 0 };
