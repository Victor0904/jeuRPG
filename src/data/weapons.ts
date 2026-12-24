// Les 10 types d'armes : combo léger, lourde (chargeable), art d'arme. Toute classe qui porte l'arme en hérite.
// Dégâts d'un combo complet ≈ 1,05 à 1,15 × puissance par seconde ; ce qui change, c'est la cadence, l'allonge, la forme et les effets.
import type { Action, School, WeaponDef, WeaponType } from '../sim/types';
import { ab, cercle, cone, coup, deg as degats, elan, ligne, proj, repousse, st, zone } from './classes/outils';

const deg = (coef: number, rupture = 0, school: School = 'physique') => degats(coef, school, rupture);

const epee: WeaponDef = {
  type: 'epee', name: 'Épée', ranged: false, twoHand: false, chargeTime: 0.8,
  light: [
    ab('epee_1', 'Taille', 'Entaille devant vous : {0} % de la puissance.', 'attaque1', 0.42, 2.9, [coup(cone(2.9, 110), 0.16, [deg(0.44)])], { gain: 4, tags: ['leger'] }),
    ab('epee_2', 'Revers', 'Revers rapide : {0} % de la puissance.', 'attaque2', 0.42, 2.9, [coup(cone(2.9, 110), 0.16, [deg(0.44)])], { gain: 4, tags: ['leger'] }),
    ab('epee_3', 'Estoc', 'Coup d’estoc plus long : {0} % de la puissance.', 'attaque3', 0.45, 3.4, [coup(ligne(3.4, 1.1), 0.18, [deg(0.5)], 'estoc')], { gain: 4, tags: ['leger'] }),
    ab('epee_4', 'Tranche-plein', 'Large tranche finale : {0} % de la puissance.', 'attaque4', 0.6, 3.1, [coup(cone(3.1, 150), 0.24, [deg(0.76)], 'taille_large')], { gain: 7, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('epee_lourde', 'Coup de taille à deux paumes', 'Frappe appuyée : {0} % de la puissance et 6 de Rupture.', 'lourde', 0.85, 3.1, [coup(cone(3.1, 100), 0.4, [deg(0.8, 6)], 'taille_large')], { gain: 6, tags: ['lourd'] }),
  heavyCharged: ab('epee_charge', 'Tranche-seigneur', 'Frappe chargée : {0} % de la puissance et 14 de Rupture.', 'charge', 0.8, 3.6, [coup(cone(3.6, 130), 0.22, [deg(2.1, 14)], 'taille_large')], { gain: 12, tags: ['lourd', 'charge'] }),
  art: ab('epee_art', 'Taille-vent', 'Un arc d’acier inflige {0} % de la puissance, puis la lame lâche une bourrasque tranchante qui traverse tout sur 14 m : {1} % de la puissance. 9 de Rupture en tout.', 'art', 0.8, 14,
    [coup(cone(3.4, 140), 0.25, [deg(1.1, 5)], 'taille_large'), proj(24, 1, 14, [deg(1.3, 4)], { pierce: 99, delay: 0.3, vfx: 'lame_vent' })], { cd: 12, tags: ['art'] }),
};

const masse: WeaponDef = {
  type: 'masse', name: 'Masse', ranged: false, twoHand: false, chargeTime: 0.9,
  light: [
    ab('masse_1', 'Martèlement', 'Coup de masse : {0} % de la puissance.', 'attaque1', 0.55, 2.6, [coup(cone(2.6, 90), 0.22, [deg(0.57)])], { gain: 5, tags: ['leger'] }),
    ab('masse_2', 'Contrecoup', 'Retour de masse : {0} % de la puissance.', 'attaque2', 0.55, 2.6, [coup(cone(2.6, 90), 0.22, [deg(0.57)])], { gain: 5, tags: ['leger'] }),
    ab('masse_3', 'Pilon', 'Écrase le sol devant vous : {0} % de la puissance et 2 de Rupture.', 'attaque3', 0.72, 2.9, [coup(cone(2.9, 160), 0.32, [deg(0.92, 2)], 'fracas')], { gain: 9, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('masse_lourde', 'Coup de bélier', 'Frappe lente : {0} % de la puissance et 8 de Rupture.', 'lourde', 0.95, 2.8, [coup(cone(2.8, 90), 0.46, [deg(0.88, 8)], 'fracas')], { gain: 7, tags: ['lourd'] }),
  heavyCharged: ab('masse_charge', 'Sentence de fer', 'Frappe chargée : {0} % de la puissance, 17 de Rupture, étourdit 1 s.', 'charge', 0.9, 3, [coup(cone(3, 110), 0.26, [deg(2.25, 17), st('etourdi', { dur: 1 })], 'fracas')], { gain: 13, tags: ['lourd', 'charge'] }),
  art: ab('masse_art', 'Glas', 'La masse sonne contre le sol : {0} % de la puissance à 4 m à la ronde, étourdit 1,2 s et 12 de Rupture.', 'frappe_sol', 0.95, 4, [coup(cercle(4), 0.42, [deg(2, 12), st('etourdi', { dur: 1.2 })], 'onde')], { cd: 13, target: 'aucune', tags: ['art'] }),
};

const dague: WeaponDef = {
  type: 'dague', name: 'Dagues', ranged: false, twoHand: false, chargeTime: 0.55,
  light: [
    ab('dague_1', 'Piqûre', 'Coup vif : {0} % de la puissance.', 'attaque1', 0.28, 2.3, [coup(cone(2.3, 80), 0.1, [deg(0.29)], 'dague')], { gain: 3, tags: ['leger'] }),
    ab('dague_2', 'Contre-piqûre', 'Coup de la main gauche : {0} % de la puissance.', 'attaque2', 0.28, 2.3, [coup(cone(2.3, 80), 0.1, [deg(0.29)], 'dague')], { gain: 3, tags: ['leger'] }),
    ab('dague_3', 'Croc', 'Coup remontant : {0} % de la puissance.', 'attaque3', 0.3, 2.3, [coup(cone(2.3, 80), 0.12, [deg(0.32)], 'dague')], { gain: 3, tags: ['leger'] }),
    ab('dague_4', 'Ciseaux', 'Les deux lames se croisent : {0} % puis {1} % de la puissance, et 1 point de combo.', 'attaque4', 0.44, 2.5,
      [coup(cone(2.5, 100), 0.13, [deg(0.26)], 'dague'), coup(cone(2.5, 100), 0.22, [deg(0.26)], 'dague')], { gain: 5, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('dague_lourde', 'Plongée', 'Fente rapide de 2,5 m : {0} % de la puissance et 4 de Rupture.', 'lourde', 0.6, 4, [elan(2.5, 16), coup(cone(2.6, 80), 0.24, [deg(0.58, 4)], 'estoc')], { gain: 5, tags: ['lourd'] }),
  heavyCharged: ab('dague_charge', 'Coup au foie', 'Fente chargée de 4 m : {0} % de la puissance, 10 de Rupture et 1 Saignement.', 'charge', 0.65, 5.5, [elan(4, 22), coup(cone(2.8, 90), 0.2, [deg(1.5, 10), st('saignement')], 'estoc')], { gain: 9, tags: ['lourd', 'charge'] }),
  art: ab('dague_art', 'Gerbe d’aiguilles', 'Lance cinq dagues en éventail, {0} % de la puissance chacune : de près, elles frappent toutes. 2 de Rupture par dague.', 'jette', 0.5, 16,
    [proj(28, 0.35, 16, [deg(0.62, 2)], { count: 5, spread: 40, delay: 0.14, vfx: 'dague' })], { cd: 10, tags: ['art'] }),
};

const epee2m: WeaponDef = {
  type: 'epee2m', name: 'Épée à deux mains', ranged: false, twoHand: true, chargeTime: 1,
  light: [
    ab('epee2m_1', 'Balayage', 'Large balayage : {0} % de la puissance.', 'attaque1', 0.7, 3.6, [coup(cone(3.6, 150), 0.28, [deg(0.74)], 'taille_large')], { gain: 7, tags: ['leger'] }),
    ab('epee2m_2', 'Retour de lame', 'Balayage inverse : {0} % de la puissance.', 'attaque2', 0.7, 3.6, [coup(cone(3.6, 150), 0.28, [deg(0.74)], 'taille_large')], { gain: 7, tags: ['leger'] }),
    ab('epee2m_3', 'Tombée d’acier', 'Coup vertical long et étroit : {0} % de la puissance.', 'attaque3', 0.9, 4.2, [coup(ligne(4.2, 1.6), 0.38, [deg(1.12)], 'taille_large')], { gain: 11, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('epee2m_lourde', 'Faux d’acier', 'Frappe circulaire devant vous : {0} % de la puissance et 7 de Rupture.', 'lourde', 1.05, 3.8, [coup(cone(3.8, 200), 0.5, [deg(1.0, 7)], 'taille_large')], { gain: 9, tags: ['lourd'] }),
  heavyCharged: ab('epee2m_charge', 'Horizon', 'Tour complet chargé : {0} % de la puissance à 4,2 m à la ronde et 17 de Rupture.', 'balayage', 1, 4.2, [coup(cercle(4.2), 0.3, [deg(2.55, 17)], 'tourbillon')], { gain: 15, tags: ['lourd', 'charge'] }),
  art: ab('epee2m_art', 'Valse de l’ost', 'Tournoie 1,5 s en avançant : {0} % de la puissance et 2 de Rupture toutes les 0,3 s à 3,8 m à la ronde.', 'balayage', 0.2, 3.8,
    [coup(cercle(3.8), 0, [deg(0.52, 2)], 'tourbillon')], { cd: 14, target: 'aucune', channel: { dur: 1.5, tick: 0.3 }, move: 0.9, tags: ['art'] }),
};

const hache2m: WeaponDef = {
  type: 'hache2m', name: 'Hache à deux mains', ranged: false, twoHand: true, chargeTime: 1,
  light: [
    ab('hache2m_1', 'Coup de cognée', 'Entaille large : {0} % de la puissance.', 'attaque1', 0.75, 3.2, [coup(cone(3.2, 120), 0.32, [deg(0.8)], 'taille_large')], { gain: 8, tags: ['leger'] }),
    ab('hache2m_2', 'Reprise', 'Retour de hache : {0} % de la puissance.', 'attaque2', 0.72, 3.2, [coup(cone(3.2, 120), 0.3, [deg(0.76)], 'taille_large')], { gain: 7, tags: ['leger'] }),
    ab('hache2m_3', 'Abattage', 'Fend de haut en bas : {0} % de la puissance et 1 Saignement.', 'attaque3', 1, 3.4, [coup(cone(3.4, 70), 0.44, [deg(1.06), st('saignement')], 'fracas')], { gain: 12, tags: ['leger', 'final'] }),
  ],
  heavy: ab('hache2m_lourde', 'Équarrissage', 'Coup arrondi très appuyé : {0} % de la puissance et 8 de Rupture.', 'lourde', 1.1, 3.4, [coup(cone(3.4, 140), 0.54, [deg(1.05, 8)], 'taille_large')], { gain: 9, tags: ['lourd'] }),
  heavyCharged: ab('hache2m_charge', 'Bûcheron des rois', 'Frappe chargée : {0} % de la puissance, 17 de Rupture et 2 Saignements.', 'charge', 1, 3.5, [coup(cone(3.5, 90), 0.3, [deg(2.4, 17), st('saignement', { stacks: 2 })], 'fracas')], { gain: 15, tags: ['lourd', 'charge'] }),
  art: ab('hache2m_art', 'Saut du bourreau', 'Bondit de 7 m et abat la hache : {0} % de la puissance à 3,4 m à la ronde, 10 de Rupture et 2 Saignements.', 'saut_attaque', 0.95, 9,
    [elan(7, 16), coup(cercle(3.4), 0.48, [deg(2.1, 10), st('saignement', { stacks: 2 })], 'fracas')], { cd: 13, tags: ['art'] }),
};

const marteau2m: WeaponDef = {
  type: 'marteau2m', name: 'Marteau à deux mains', ranged: false, twoHand: true, chargeTime: 1.15,
  light: [
    ab('marteau2m_1', 'Coup sourd', 'Lourd et court : {0} % de la puissance.', 'attaque1', 0.85, 3.1, [coup(cone(3.1, 100), 0.36, [deg(0.88)], 'fracas')], { gain: 8, tags: ['leger'] }),
    ab('marteau2m_2', 'Contrepoids', 'Le marteau revient : {0} % de la puissance.', 'attaque2', 0.82, 3.1, [coup(cone(3.1, 100), 0.34, [deg(0.86)], 'fracas')], { gain: 8, tags: ['leger'] }),
    ab('marteau2m_3', 'Pile de pont', 'Enfonce le sol à 3,2 m autour de l’impact : {0} % de la puissance, 3 de Rupture, repousse de 4 m.', 'attaque3', 1.1, 3.3, [coup(cone(3.3, 180), 0.5, [deg(1.2, 3), repousse(4)], 'onde')], { gain: 13, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('marteau2m_lourde', 'Masse critique', 'Coup plongeant : {0} % de la puissance et 10 de Rupture.', 'lourde', 1.2, 3.2, [coup(cone(3.2, 100), 0.6, [deg(1.12, 10)], 'fracas')], { gain: 10, tags: ['lourd'] }),
  heavyCharged: ab('marteau2m_charge', 'Tremble-terre', 'Frappe chargée : {0} % de la puissance à 4 m à la ronde, 22 de Rupture, étourdit 1 s.', 'frappe_sol', 1.05, 4, [coup(cercle(4), 0.34, [deg(2.75, 22), st('etourdi', { dur: 1 })], 'onde')], { gain: 16, tags: ['lourd', 'charge'] }),
  art: ab('marteau2m_art', 'Faille de pierre', 'Une fissure court sur 11 m : {0} % de la puissance, ralentit de 40 % pendant 3 s et 14 de Rupture.', 'frappe_sol', 1, 11, [coup(ligne(11, 2.6), 0.46, [deg(2.1, 14), st('ralenti')], 'fissure')], { cd: 13, tags: ['art'] }),
};

const lance: WeaponDef = {
  type: 'lance', name: 'Lance', ranged: false, twoHand: true, chargeTime: 0.85,
  light: [
    ab('lance_1', 'Pique', 'Pointe longue : {0} % de la puissance.', 'attaque1', 0.45, 4.6, [coup(ligne(4.6, 1.2), 0.17, [deg(0.49)], 'estoc')], { gain: 4, tags: ['leger'] }),
    ab('lance_2', 'Double pique', 'Seconde pointe : {0} % de la puissance.', 'attaque2', 0.45, 4.6, [coup(ligne(4.6, 1.2), 0.17, [deg(0.49)], 'estoc')], { gain: 4, tags: ['leger'] }),
    ab('lance_3', 'Talon et fer', 'Balaie avec la hampe : {0} % de la puissance.', 'attaque3', 0.52, 3.8, [coup(cone(3.8, 170), 0.2, [deg(0.52)], 'taille_large')], { gain: 5, tags: ['leger'] }),
    ab('lance_4', 'Long bras', 'Fente à bout de hampe : {0} % de la puissance.', 'attaque4', 0.66, 5.6, [coup(ligne(5.6, 1.3), 0.27, [deg(0.84)], 'estoc')], { gain: 7, gain2: 1, tags: ['leger', 'final'] }),
  ],
  heavy: ab('lance_lourde', 'Moulinet de hampe', 'Écarte tout autour de vous : {0} % de la puissance, 6 de Rupture, repousse de 3 m.', 'lourde', 0.95, 3.9, [coup(cercle(3.9), 0.42, [deg(0.88, 6), repousse(3)], 'tourbillon')], { gain: 7, target: 'aucune', tags: ['lourd'] }),
  heavyCharged: ab('lance_charge', 'Javelle', 'Estoc chargé de 7 m qui traverse les rangs : {0} % de la puissance et 14 de Rupture.', 'charge', 0.85, 7, [coup(ligne(7, 1.5), 0.24, [deg(2.15, 14)], 'estoc')], { gain: 13, tags: ['lourd', 'charge'] }),
  art: ab('lance_art', 'Percée du héron', 'Traverse les ennemis sur 9 m, intouchable pendant l’élan : {0} % de la puissance et 9 de Rupture.', 'dash', 0.6, 9, [elan(9, 26, { iframes: 0.35, hitRadius: 1.6, hit: [deg(2.2, 9)], vfx: 'estoc' })], { cd: 12, tags: ['art'] }),
};

const tir = (school: School, coef: number, o: Partial<Extract<Action, { t: 'projectile' }>> = {}, rupture = 0): Action =>
  ({ t: 'projectile', speed: 26, radius: 0.4, range: 26, homing: 2, delay: 0.16, effects: [deg(coef, rupture, school)], vfx: 'trait', ...o });

const baton: WeaponDef = {
  type: 'baton', name: 'Bâton', ranged: true, twoHand: true, chargeTime: 1,
  light: [
    ab('baton_1', 'Étincelle', 'Projectile de magie : {0} % de la puissance.', 'attaque1', 0.58, 26, [tir('arcane', 0.56)], { school: 'arcane', gain: 3, move: 0.7, tags: ['leger'] }),
    ab('baton_2', 'Seconde étincelle', 'Projectile de magie : {0} % de la puissance.', 'attaque2', 0.58, 26, [tir('arcane', 0.56)], { school: 'arcane', gain: 3, move: 0.7, tags: ['leger'] }),
    ab('baton_3', 'Boule d’orage', 'Projectile qui éclate à 3 m à la ronde : {0} % de la puissance.', 'attaque3', 0.78, 26, [tir('arcane', 0.9, { explode: cercle(3), speed: 22, radius: 0.55, delay: 0.24, vfx: 'boule' })], { school: 'arcane', gain: 6, move: 0.6, tags: ['leger', 'final'] }),
  ],
  heavy: ab('baton_lourde', 'Bourrade d’éther', 'Souffle court devant vous : {0} % de la puissance, 6 de Rupture, repousse de 6 m.', 'lourde', 0.9, 5, [coup(cone(5, 80), 0.4, [deg(0.8, 6, 'arcane'), repousse(6)], 'souffle')], { school: 'arcane', gain: 6, tags: ['lourd'] }),
  heavyCharged: ab('baton_charge', 'Lance-comète', 'Tir chargé qui éclate à 3 m à la ronde : {0} % de la puissance et 14 de Rupture.', 'charge', 0.75, 28, [tir('arcane', 2.0, { explode: cercle(3), speed: 30, radius: 0.7, delay: 0.18, vfx: 'boule' }, 14)], { school: 'arcane', gain: 10, tags: ['lourd', 'charge'] }),
  art: ab('baton_art', 'Pilier d’éther', 'Plante le bâton : une colonne jaillit à l’endroit visé, {0} % de la puissance à 3,2 m à la ronde, puis {1} % une seconde après. 9 de Rupture en tout.', 'art', 0.75, 24,
    [zone('visee', cercle(3.2), [deg(1.35, 6, 'arcane')], { delay: 0.45, vfx: 'colonne' }), zone('visee', cercle(3.2), [deg(0.85, 3, 'arcane')], { delay: 1.45, vfx: 'colonne' })], { school: 'arcane', cd: 12, target: 'visee', tags: ['art'] }),
};

const baguette: WeaponDef = {
  type: 'baguette', name: 'Baguette', ranged: true, twoHand: false, chargeTime: 0.65,
  light: [
    ab('baguette_1', 'Chiquenaude', 'Petit trait rapide : {0} % de la puissance.', 'attaque1', 0.36, 22, [tir('arcane', 0.35, { range: 22, speed: 32, radius: 0.3, delay: 0.09 })], { school: 'arcane', gain: 2, move: 0.85, tags: ['leger'] }),
    ab('baguette_2', 'Pichenette', 'Petit trait rapide : {0} % de la puissance.', 'attaque2', 0.36, 22, [tir('arcane', 0.35, { range: 22, speed: 32, radius: 0.3, delay: 0.09 })], { school: 'arcane', gain: 2, move: 0.85, tags: ['leger'] }),
    ab('baguette_3', 'Revers de poignet', 'Petit trait rapide : {0} % de la puissance.', 'attaque3', 0.36, 22, [tir('arcane', 0.35, { range: 22, speed: 32, radius: 0.3, delay: 0.09 })], { school: 'arcane', gain: 2, move: 0.85, tags: ['leger'] }),
    ab('baguette_4', 'Bouquet', 'Trois traits serrés, {0} % de la puissance chacun.', 'attaque4', 0.56, 22, [tir('arcane', 0.21, { range: 22, speed: 30, radius: 0.3, count: 3, spread: 12, homing: 4, delay: 0.14 })], { school: 'arcane', gain: 4, move: 0.75, tags: ['leger', 'final'] }),
  ],
  heavy: ab('baguette_lourde', 'Coup de fouet', 'Trait claquant : {0} % de la puissance et 5 de Rupture.', 'lourde', 0.7, 22, [tir('arcane', 0.64, { range: 22, speed: 40, radius: 0.45, delay: 0.3, vfx: 'eclat' }, 5)], { school: 'arcane', gain: 4, tags: ['lourd'] }),
  heavyCharged: ab('baguette_charge', 'Trait perçant', 'Tir chargé qui traverse trois cibles : {0} % de la puissance et 10 de Rupture.', 'charge', 0.55, 26, [tir('arcane', 1.4, { speed: 44, radius: 0.55, pierce: 3, delay: 0.12, vfx: 'rayon' }, 10)], { school: 'arcane', gain: 8, tags: ['lourd', 'charge'] }),
  art: ab('baguette_art', 'Essaim de lucioles', 'Libère huit lucioles qui cherchent seules leur cible : {0} % de la puissance et 1 de Rupture chacune.', 'jette', 0.55, 22, [tir('arcane', 0.3, { range: 26, speed: 15, radius: 0.35, count: 8, spread: 120, homing: 9, delay: 0.16, vfx: 'luciole' }, 1)], { school: 'arcane', cd: 11, tags: ['art'] }),
};

const arc: WeaponDef = {
  type: 'arc', name: 'Arc', ranged: true, twoHand: true, chargeTime: 0.85,
  light: [
    ab('arc_1', 'Décoche', 'Flèche rapide qui traverse une cible : {0} % de la puissance.', 'arc_tire', 0.54, 34, [tir('physique', 0.56, { speed: 46, radius: 0.3, range: 34, homing: 1, pierce: 1, delay: 0.2, vfx: 'fleche', arc: true })], { gain: 4, move: 0.65, tags: ['leger'] }),
    ab('arc_2', 'Seconde corde', 'Flèche rapide qui traverse une cible : {0} % de la puissance.', 'arc_tire', 0.54, 34, [tir('physique', 0.56, { speed: 46, radius: 0.3, range: 34, homing: 1, pierce: 1, delay: 0.2, vfx: 'fleche', arc: true })], { gain: 4, move: 0.65, tags: ['leger'] }),
    ab('arc_3', 'Flèche barbelée', 'Flèche lourde qui traverse deux cibles : {0} % de la puissance.', 'arc_tire', 0.76, 34, [tir('physique', 0.92, { speed: 50, radius: 0.35, range: 34, homing: 1, pierce: 2, delay: 0.3, vfx: 'fleche', arc: true })], { gain: 7, move: 0.55, tags: ['leger', 'final'] }),
  ],
  heavy: ab('arc_lourde', 'Coup de corne', 'Repousse au contact avec le bois de l’arc : {0} % de la puissance, 6 de Rupture, repousse de 8 m.', 'balayage', 0.75, 3, [coup(cone(3, 140), 0.3, [deg(0.62, 6), repousse(8)], 'taille')], { gain: 6, tags: ['lourd'] }),
  heavyCharged: ab('arc_charge', 'Corde à rompre', 'Tir bandé à fond, traverse tout : {0} % de la puissance et 12 de Rupture.', 'arc_bande', 0.6, 44, [tir('physique', 1.8, { speed: 64, radius: 0.45, range: 44, homing: 0, pierce: 99, delay: 0.08, vfx: 'fleche_lourde' }, 12)], { gain: 11, tags: ['lourd', 'charge'] }),
  art: ab('arc_art', 'Averse de fer', 'Une volée retombe à l’endroit visé pendant 2 s : {0} % de la puissance toutes les 0,4 s à 4 m à la ronde, 2 de Rupture, ralentit de 40 %.', 'arc_tire', 0.7, 32,
    [zone('visee', cercle(4), [deg(0.46, 2), st('ralenti', { dur: 1.5 })], { delay: 0.6, dur: 2, tick: 0.4, vfx: 'pluie_fleches' })], { cd: 13, target: 'visee', tags: ['art'] }),
};

export const WEAPONS: Record<WeaponType, WeaponDef> = { epee, masse, dague, epee2m, hache2m, marteau2m, lance, baton, baguette, arc };
