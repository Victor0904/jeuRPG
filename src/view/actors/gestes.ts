// Quel clip pour quel geste, selon l'arme tenue. a, b : extrait utilisé (s) ; imp : instant de l'impact dans le clip (mesuré sur le clip si absent).
import type { AnimTag, WeaponType } from '../../sim/types';

export interface Geste { clip: string; a?: number; b?: number; imp?: number; plein?: boolean; boucle?: boolean; suite?: string; haut?: boolean; fondu?: number }
export type Style = 'nu' | 'une' | 'dague' | 'deux' | 'lance' | 'arc' | 'baton';
export const STYLE: Record<WeaponType, Style> = { epee: 'une', masse: 'une', baguette: 'une', dague: 'dague', epee2m: 'deux', hache2m: 'deux', marteau2m: 'deux', lance: 'lance', baton: 'baton', arc: 'arc' };
/** armes tenues à deux mains */
export const LONGUES = new Set<Style>(['deux', 'lance', 'baton']);

/** garde de combat et port de l'arme en courant */
export const GARDE: Record<Style, { repos: string; course?: string }> = {
  nu: { repos: 'Dague_Garde' }, une: { repos: 'Sword_Idle' }, dague: { repos: 'Dague_Garde' }, deux: { repos: 'DeuxMains_Garde', course: 'DeuxMains_Course' },
  lance: { repos: 'Lance_Garde', course: 'Lance_Course' }, arc: { repos: 'Arc_Garde' }, baton: { repos: 'Lance_Garde', course: 'Lance_Course' },
};
type Table = Partial<Record<AnimTag, Geste>>;
const COMMUN: Table = {
  attaque1: { clip: 'Punch_Jab', b: 0.6 }, attaque2: { clip: 'Punch_Cross', b: 0.7 }, attaque3: { clip: 'Melee_Hook', suite: 'Melee_Hook_Rec' }, attaque4: { clip: 'Punch_Cross', b: 0.75 },
  lourde: { clip: 'Sword_Attack' }, charge: { clip: 'Sword_Attack' }, art: { clip: 'Cri' },
  incante: { clip: 'Incante_Boucle', boucle: true }, lance_sort: { clip: 'Incante_Lance', imp: 0.24 }, canalise: { clip: 'Canalise_Boucle', boucle: true }, invoque: { clip: 'Invoque', imp: 0.62 },
  cri: { clip: 'Cri', imp: 0.4 }, rugit: { clip: 'Cri', imp: 0.4, plein: true }, souffle: { clip: 'Cri', imp: 0.4 }, arc_tire: { clip: 'Arc_Rapide', imp: 0.2 }, arc_bande: { clip: 'Arc_Bande', imp: 0.7 }, jette: { clip: 'OverhandThrow' },
  bloque: { clip: 'Idle_Shield_Loop', boucle: true, haut: true }, pare: { clip: 'Bouclier_Coup', imp: 0.2, b: 0.6 }, roulade: { clip: 'Roulade_Rapide', plein: true, imp: 0.3, fondu: 0.05 }, dash: { clip: 'Dash', plein: true, imp: 0.18, fondu: 0.04 },
  touche: { clip: 'Hit_Chest', imp: 0.1 }, etourdi: { clip: 'Etourdi_Boucle', plein: true, boucle: true }, mort: { clip: 'Death01', plein: true, imp: 1.0 }, interagit: { clip: 'Interact' }, boit: { clip: 'Boire', haut: true, imp: 0.42 }, apparait: { clip: 'LayToIdle', plein: true, imp: 0.8 },
  saut_attaque: { clip: 'DeuxMains_Saut', plein: true, imp: 0.58 }, frappe_sol: { clip: 'DeuxMains_C', imp: 0.54 }, balayage: { clip: 'DeuxMains_A', imp: 0.44 }, morsure: { clip: 'Zombie_Scratch' }, queue: { clip: 'DeuxMains_A' },
};
const DEUX: Table = {
  attaque1: { clip: 'DeuxMains_A', imp: 0.42 }, attaque2: { clip: 'DeuxMains_B', imp: 0.42 }, attaque3: { clip: 'DeuxMains_C', imp: 0.53 }, attaque4: { clip: 'DeuxMains_C', imp: 0.53 }, lourde: { clip: 'DeuxMains_C', imp: 0.53 }, charge: { clip: 'DeuxMains_Saut', imp: 0.58, plein: true },
  art: { clip: 'DeuxMains_Saut', imp: 0.58, plein: true }, balayage: { clip: 'DeuxMains_Tournoiement', imp: 0.5, plein: true }, frappe_sol: { clip: 'DeuxMains_C', imp: 0.54 }, canalise: { clip: 'DeuxMains_Valse', plein: true, a: 0.22, b: 1.76, boucle: true },
};
const LANCE: Table = {
  attaque1: { clip: 'Lance_A', imp: 0.31 }, attaque2: { clip: 'Lance_B', imp: 0.37 }, attaque3: { clip: 'Lance_C', imp: 0.47 }, attaque4: { clip: 'Lance_Charge', imp: 0.35 }, lourde: { clip: 'Lance_Charge', imp: 0.35 }, charge: { clip: 'Lance_Charge', imp: 0.35, plein: true },
  art: { clip: 'DeuxMains_Saut', imp: 0.58, plein: true }, balayage: { clip: 'DeuxMains_Tournoiement', imp: 0.5, plein: true }, frappe_sol: { clip: 'Lance_C', imp: 0.47 },
};
export const GESTES: Record<Style, Table> = {
  nu: COMMUN,
  une: { ...COMMUN, attaque1: { clip: 'Sword_Regular_A', suite: 'Sword_Regular_A_Rec' }, attaque2: { clip: 'Sword_Regular_B', suite: 'Sword_Regular_B_Rec' }, attaque3: { clip: 'Sword_Regular_C', b: 1.5 }, attaque4: { clip: 'Sword_Attack' }, lourde: { clip: 'Sword_Attack' }, charge: { clip: 'DeuxMains_Saut', imp: 0.58, plein: true }, art: { clip: 'Sword_Dash', b: 1.3 }, lance_sort: { clip: 'Incante_Une', imp: 0.23 }, balayage: { clip: 'DeuxMains_Tournoiement', imp: 0.5, plein: true } },
  dague: { ...COMMUN, attaque1: { clip: 'Dague_A', imp: 0.18 }, attaque2: { clip: 'Dague_B', imp: 0.18 }, attaque3: { clip: 'Dague_C', imp: 0.2 }, attaque4: { clip: 'Dague_D', imp: 0.27 }, lourde: { clip: 'Dague_Plongee', imp: 0.35 }, charge: { clip: 'Dague_Plongee', imp: 0.35 }, art: { clip: 'Dague_D', imp: 0.27 }, lance_sort: { clip: 'Incante_Une', imp: 0.23 }, balayage: { clip: 'DeuxMains_Tournoiement', imp: 0.5, plein: true } },
  deux: { ...COMMUN, ...DEUX }, lance: { ...COMMUN, ...LANCE },
  baton: { ...COMMUN, ...LANCE, attaque1: { clip: 'Incante_Une', imp: 0.23 }, attaque2: { clip: 'Lance_B', imp: 0.37 }, attaque3: { clip: 'Incante_Lance', imp: 0.24 } },
  arc: { ...COMMUN, attaque1: { clip: 'Arc_Rapide', imp: 0.2 }, attaque2: { clip: 'Arc_Rapide', imp: 0.2 }, attaque3: { clip: 'Arc_Rapide', imp: 0.2 }, attaque4: { clip: 'Arc_Tire', imp: 0.05 }, lourde: { clip: 'Arc_Tire', imp: 0.05 }, charge: { clip: 'Arc_Tire', imp: 0.05 }, art: { clip: 'Arc_Tire', imp: 0.05 }, jette: { clip: 'Arc_Rapide', imp: 0.2 }, incante: { clip: 'Arc_Tient', boucle: true }, canalise: { clip: 'Arc_Tient', boucle: true } },
};
/** allures : clip et vitesse réelle du pied posé (m/s), mesurée sur la plante du pied (tests/heros.test.ts vérifie le glissement) */
export const ALLURES = [{ clip: 'Walk_Loop', v: 0.98 }, { clip: 'Jog_Fwd_Loop', v: 6.15 }, { clip: 'Sprint_Loop', v: 8.85 }] as const;
