// Tous les statuts des classes et ceux, communs, que monstres, boss et objets peuvent utiliser.
// Les montants (dot, hot) sont des coefficients de la puissance du lanceur, PAR CUMUL et par battement.
import type { StatMod, StatusDef } from '../sim/types';

type Opt = Omit<StatusDef, 'id' | 'name' | 'desc' | 'icon' | 'kind' | 'dur'>;
const d = (id: string, name: string, dur: number, desc: string, o: Opt = {}): StatusDef => ({ id, name, desc, icon: 'statut/' + id, kind: 'debuff', dur, ...o });
const b = (id: string, name: string, dur: number, desc: string, o: Opt = {}): StatusDef => ({ ...d(id, name, dur, desc, o), kind: 'buff' });
const plus = (stat: StatMod['stat'], add: number): StatMod => ({ stat, add });

const list: StatusDef[] = [
  // ───────────── Communs : maux
  d('saignement', 'Saignement', 6, 'Perd son sang chaque seconde.', { school: 'physique', maxStacks: 5, dot: { coef: 0.09, every: 1, school: 'physique' }, vfx: 'saignement' }),
  d('poison', 'Poison', 8, 'Le poison ronge chaque seconde.', { school: 'nature', maxStacks: 5, dot: { coef: 0.08, every: 1, school: 'nature' }, vfx: 'poison' }),
  d('brulure', 'Brûlure', 4, 'Brûle deux fois par seconde.', { school: 'feu', maxStacks: 3, dot: { coef: 0.06, every: 0.5, school: 'feu' }, vfx: 'brulure' }),
  d('malediction', 'Malédiction', 10, 'Une langueur noire blesse chaque seconde et affaiblit les coups de 5 %.', { school: 'ombre', dot: { coef: 0.1, every: 1, school: 'ombre' }, mods: [plus('degats', -5)], vfx: 'ombre' }),
  d('electrise', 'Électrisé', 6, 'Le prochain coup trouve le chemin de la foudre : dégâts subis +5 % par cumul.', { school: 'foudre', maxStacks: 3, taken: 5, vfx: 'foudre' }),
  d('transi', 'Transi', 5, 'Ralenti de 9 % par cumul.', { school: 'givre', maxStacks: 5, slow: 9, vfx: 'givre' }),
  d('gel', 'Gelé', 2, 'Pris dans la glace : ne peut plus agir.', { school: 'givre', stun: true, vfx: 'gel' }),
  d('ralenti', 'Ralenti', 3, 'Déplacement ralenti de 40 %.', { slow: 40 }),
  d('etourdi', 'Étourdi', 1.5, 'Sonné : ne peut plus agir.', { stun: true, vfx: 'etourdi' }),
  d('enracinement', 'Enraciné', 2.5, 'Cloué au sol. Peut encore frapper et lancer des sorts.', { school: 'nature', root: true, vfx: 'racines' }),
  d('peur', 'Terrifié', 2.5, 'S’enfuit sans pouvoir agir.', { school: 'ombre', fear: true, vfx: 'peur' }),
  d('silence', 'Réduit au silence', 3, 'Ne peut plus lancer de sorts.', { silence: true, vfx: 'silence' }),
  d('affaibli', 'Affaibli', 6, 'Inflige 15 % de dégâts en moins.', { mods: [plus('degats', -15)] }),
  d('aveugle', 'Aveuglé', 4, 'Frappe au jugé : 30 % de dégâts en moins.', { mods: [plus('degats', -30)] }),
  d('vulnerable', 'Vulnérable', 6, 'Subit 10 % de dégâts en plus.', { taken: 10 }),
  d('armure_fendue', 'Armure fendue', 8, 'La cuirasse bâille : subit 8 % de dégâts en plus.', { school: 'physique', taken: 8 }),
  d('plaie_infectee', 'Plaie infectée', 8, 'Les soins reçus sont réduits de 40 %.', { school: 'nature', mods: [plus('soinsRecus', -40)] }),
  d('engluer', 'Englué', 4, 'De la vase jusqu’aux genoux : ralenti de 55 %.', { school: 'nature', slow: 55 }),
  d('fige', 'Figé', 2, 'Le temps s’est arrêté pour cette créature.', { school: 'temps', stun: true, vfx: 'fige' }),
  d('rompu', 'Rompu', 6, 'Garde brisée : ne peut plus agir et subit 60 % de dégâts en plus.', { stun: true, taken: 60, vfx: 'rompu' }),

  // ───────────── Communs : bienfaits
  b('enrage', 'Enragé', 10, 'Dégâts +30 %, hâte +20 %, vitesse +15 %.', { mods: [plus('degats', 30), plus('hate', 20), plus('vitesse', 15)], vfx: 'enrage' }),
  b('bouclier', 'Bouclier', 8, 'Une protection absorbe les dégâts.', { vfx: 'bouclier' }),
  b('regeneration', 'Régénération', 8, 'Récupère de la vie chaque seconde.', { school: 'nature', hot: { coef: 0.12, every: 1 }, vfx: 'soin' }),
  b('fortifie', 'Fortifié', 6, 'Subit 25 % de dégâts en moins.', { taken: -25 }),
  b('hate', 'Vif-argent', 6, 'Hâte +20 %.', { mods: [plus('hate', 20)] }),
  b('foulee', 'Longue foulée', 4, 'Vitesse de déplacement +30 %.', { mods: [plus('vitesse', 30)] }),
  b('inarretable', 'Inarrêtable', 4, 'Insensible aux étourdissements, ralentissements et entraves.', { unstoppable: true }),
  b('invulnerable', 'Intouchable', 2, 'Aucun coup ne porte.', { invulnerable: true, vfx: 'invulnerable' }),
  b('furtif', 'Furtif', 5, 'Se fond dans le décor.', { stealth: true }),
  b('elan_parfait', 'Instant parfait', 4, 'Esquive parfaite : dégâts +20 %.', { mods: [plus('degats', 20)], vfx: 'parfait' }),

  // ───────────── Guerrier
  b('cri_ost', 'Cri de l’ost', 10, 'Dégâts +12 %, vitesse +10 %.', { mods: [plus('degats', 12), plus('vitesse', 10)], vfx: 'cri' }),
  b('muraille', 'Muraille vivante', 6, 'Subit 30 % de dégâts en moins.', { taken: -30, vfx: 'bouclier' }),
  b('maree_rouge', 'Marée rouge', 10, 'Dégâts +25 %, hâte +20 %, vol de vie +8 %, inarrêtable.', { mods: [plus('degats', 25), plus('hate', 20), plus('volDeVie', 8)], unstoppable: true, vfx: 'maree' }),
  b('ivresse', 'Ivresse du fer', 6, 'Hâte +3 % par cumul.', { maxStacks: 5, mods: [plus('hate', 3)] }),
  b('riposte', 'Riposte', 5, 'Dégâts +2 % par rang du talent.', { maxStacks: 3, mods: [plus('degats', 2)] }),
  b('citadelle', 'Citadelle', 3600, 'Sous bouclier : dégâts +6 %, les coups légers éclatent en onde de fer.', { mods: [plus('degats', 6)], vfx: 'citadelle' }),
  b('charroi', 'Force du charroi', 4, 'Dégâts +4 % par rang du talent.', { maxStacks: 3, mods: [plus('degats', 4)] }),

  // ───────────── Voleur
  b('a_l_affut', 'À l’affût', 3, 'Critique +30 %.', { mods: [plus('critique', 30)] }),
  b('ombre_suie', 'Dans la suie', 5, 'Furtif. Le premier coup inflige 60 % de dégâts en plus.', { school: 'ombre', stealth: true, mods: [plus('degats', 60), plus('vitesse', 15)], vfx: 'suie' }),
  d('contrat', 'Contrat', 12, 'Tête mise à prix : subit 7 % de dégâts en plus.', { school: 'ombre', taken: 7, vfx: 'marque' }),
  d('contrat_double', 'Contrat double', 12, 'Subit encore 2 % de dégâts en plus par rang du talent.', { school: 'ombre', maxStacks: 2, taken: 2, hidden: true }),
  d('garrot', 'Fil d’acier', 8, 'S’étrangle : dégâts chaque seconde, selon les points de combo dépensés.', { school: 'physique', maxStacks: 5, dot: { coef: 0.07, every: 1, school: 'physique' }, vfx: 'saignement' }),
  b('sang_froid', 'Sang-froid', 5, 'Dégâts +15 %.', { mods: [plus('degats', 15)] }),
  b('nuque', 'Dans la nuque', 3600, 'Placé dans le dos de la cible : dégâts +6 % par rang du talent.', { maxStacks: 3, mods: [plus('degats', 6)] }),
  b('cadence', 'Cadence', 5, 'Dégâts +2 % par cumul.', { maxStacks: 9, mods: [plus('degats', 2)] }),

  // ───────────── Magicien
  b('contraste', 'Contraste', 4, 'École changée : dégâts +12 %.', { school: 'arcane', mods: [plus('degats', 12)] }),
  b('contraste_vif', 'Contraste vif', 4, 'Dégâts encore +3 % par rang du talent.', { school: 'arcane', maxStacks: 3, mods: [plus('degats', 3)], hidden: true }),
  b('manteau_rime', 'Manteau de rime', 8, 'Qui vous frappe récolte 1 Transi.', { school: 'givre', vfx: 'givre' }),
  b('resonance', 'Résonance', 8, 'Hâte +30 %, dégâts +10 %.', { school: 'arcane', mods: [plus('hate', 30), plus('degats', 10)], vfx: 'aura' }),
  b('bouffee', 'Bouffée d’air', 8, 'Le prochain Brandon est instantané et gratuit.', { school: 'feu' }),
  d('verglas', 'Verglas', 5, 'Subit 3 % de dégâts en plus par rang du talent.', { school: 'givre', maxStacks: 3, taken: 3, hidden: true }),

  // ───────────── Démoniste
  d('lepre', 'Lèpre d’ombre', 12, 'La moisissure noire ronge chaque seconde.', { school: 'ombre', dot: { coef: 0.17, every: 1, school: 'ombre' }, vfx: 'ombre' }),
  d('agonie', 'Agonie lente', 8, 'Chaque Trait de fiel l’aggrave.', { school: 'ombre', maxStacks: 15, dot: { coef: 0.025, every: 1, school: 'ombre' } }),
  d('langueur', 'Langueur', 12, 'Dégâts infligés −6 % et vitesse −10 % par rang du talent.', { school: 'ombre', maxStacks: 2, slow: 10, mods: [plus('degats', -6)] }),
  d('fracture', 'Fracture', 6, 'Subit 3 % de dégâts en plus par rang du talent.', { school: 'feu', maxStacks: 3, taken: 3 }),
  b('cercle_noir', 'Cercle des suppliciés', 1.2, 'Dans le cercle : dégâts +12 %.', { school: 'ombre', mods: [plus('degats', 12)] }),
  b('dime', 'Dîme de sang', 6, 'Dégâts +10 %.', { school: 'sang', mods: [plus('degats', 10)] }),
  b('fouet', 'Coup de fouet', 6, 'Hâte +10 % par rang du talent.', { maxStacks: 3, mods: [plus('hate', 10)] }),
  b('fouet_maitre', 'La main au fouet', 6, 'Dégâts +1,5 % par rang du talent.', { maxStacks: 3, mods: [plus('degats', 1.5)] }),

  // ───────────── Prêtre
  b('grace', 'Onction', 6, 'Récupère de la vie chaque seconde.', { school: 'sacre', hot: { coef: 0.14, every: 1 }, vfx: 'soin' }),
  b('voeu', 'Vœu d’albâtre', 8, 'Dégâts +8 %.', { school: 'sacre', mods: [plus('degats', 8)] }),
  d('psaume', 'Psaume de cendre', 10, 'Le texte à l’envers brûle chaque seconde.', { school: 'ombre', dot: { coef: 0.26, every: 1, school: 'ombre' }, vfx: 'ombre' }),
  b('psaume_soin', 'Écho du Psaume', 10, 'Récupère un peu de vie chaque seconde.', { school: 'ombre', hot: { coef: 0.05, every: 1 } }),
  b('miroir', 'Miroir des fautes', 8, 'Dégâts +10 %, dégâts subis −20 %. Chaque coup reçu est renvoyé.', { school: 'sacre', taken: -20, mods: [plus('degats', 10)], vfx: 'miroir' }),
  b('zenith', 'Zénith', 10, 'Dégâts +25 %, dégâts subis −25 %, 1 Ferveur par seconde.', { school: 'sacre', taken: -25, mods: [plus('degats', 25)], vfx: 'zenith' }),
  b('foi', 'Le poids de la foi', 3600, 'Sous bouclier : dégâts +4 % par rang du talent.', { school: 'sacre', maxStacks: 3, mods: [plus('degats', 4)] }),
  b('midi', 'Plein midi', 8, 'Une Semonce par cumul : instantanée et gratuite.', { school: 'sacre', maxStacks: 2, vfx: 'zenith' }),

  // ───────────── Sylvarque
  d('proie', 'Proie', 8, 'Le loup sait où aller et mord 25 % plus fort.', { school: 'nature', vfx: 'marque' }),
  d('flair', 'Flair', 8, 'Subit 3 % de dégâts en plus par rang du talent.', { school: 'nature', maxStacks: 2, taken: 3, hidden: true }),
  d('ronces', 'Dans les ronces', 1, 'Ralenti de 40 %.', { school: 'nature', slow: 40, vfx: 'racines' }),
  d('racines_profondes', 'Racines profondes', 1, 'Subit 3 % de dégâts en plus par rang du talent.', { school: 'nature', maxStacks: 2, taken: 3, hidden: true }),
  d('epine', 'Épine', 6, 'Une pointe enduite reste sous la peau.', { school: 'nature', maxStacks: 6, dot: { coef: 0.05, every: 1, school: 'nature' } }),
  b('cabri', 'Pied de cabri', 4, 'Critique +20 %.', { mods: [plus('critique', 20)] }),
  b('hurlement', 'Ordre de meute', 7, 'Hâte +15 %.', { school: 'nature', mods: [plus('hate', 15)] }),
  b('seve', 'Sève vive', 6, 'Récupère de la vie chaque seconde.', { school: 'nature', hot: { coef: 0.28, every: 1 }, vfx: 'soin' }),
  b('oeil_dessus', 'L’œil du dessus', 8, 'Critique +20 %, dégâts critiques +20 %. Les critiques rendent 5 Concentration.', { mods: [plus('critique', 20), plus('degatsCrit', 20)], vfx: 'aura' }),
  b('lointain', 'Le lointain', 3600, 'Cible à plus de 10 m : dégâts +3 % par rang du talent.', { maxStacks: 3, mods: [plus('degats', 3)] }),
  b('plume', 'Plume et plomb', 8, 'La prochaine Flèche-racine part aussitôt et gratuitement.', { school: 'nature' }),

  // ───────────── Forgerune
  b('chauffe', 'Chaleur', 3600, 'Dégâts +2 % par tranche de 20 Chaleur.', { school: 'feu', maxStacks: 5, mods: [plus('degats', 2)] }),
  b('surchauffe', 'Surchauffe', 5, 'Dégâts +15 %, hâte +10 %. La forge vous ronge : 2 % de votre vie par seconde.', { school: 'feu', mods: [plus('degats', 15), plus('hate', 10)], vfx: 'surchauffe' }),
  b('plaque_fonte', 'Plaque de fonte', 8, 'Subit 15 % de dégâts en moins.', { taken: -15, vfx: 'bouclier' }),
  b('ancrage', 'Rune d’ancrage', 1.2, 'Subit 15 % de dégâts en moins et récupère de la vie.', { school: 'feu', taken: -15, hot: { coef: 0.12, every: 1 } }),
  b('alliage', 'Alliage vif', 10, 'Dégâts +5 % par cumul.', { school: 'feu', maxStacks: 5, mods: [plus('degats', 5)], vfx: 'aura' }),
  b('coeur_volcan', 'Cœur de volcan', 10, 'Dégâts +20 %, inarrêtable, pas de Surchauffe. Les coups d’arme font jaillir la lave.', { school: 'feu', unstoppable: true, mods: [plus('degats', 20)], vfx: 'volcan' }),
  b('fusion', 'Point de fusion', 3600, 'Plus de 60 Chaleur : critique +4 % par rang du talent.', { school: 'feu', maxStacks: 3, mods: [plus('critique', 4)] }),
  b('ecriture', 'Écriture rapide', 8, 'Hâte +1,5 % par cumul.', { maxStacks: 9, mods: [plus('hate', 1.5)] }),
  b('paix', 'Cercle de paix', 3600, 'Dans la Rune d’ancrage : dégâts +3 % par rang du talent.', { maxStacks: 2, mods: [plus('degats', 3)] }),
  b('rivets', 'Rivets', 3600, 'Sous Plaque de fonte : dégâts +4 % par rang du talent.', { maxStacks: 2, mods: [plus('degats', 4)] }),

  // ───────────── Chronolame
  d('plaie_differee', 'Plaie différée', 1.3, 'La plaie va se souvenir.', { school: 'temps', vfx: 'temps' }),
  d('sablier', 'Sablier brisé', 1.2, 'Ralenti de 50 %, subit 6 % de dégâts en plus.', { school: 'temps', slow: 50, taken: 6, vfx: 'temps' }),
  b('celerite', 'Célérité', 6, 'Hâte +2,5 % par cumul.', { school: 'temps', maxStacks: 8, mods: [plus('hate', 2.5)] }),
  b('tournis', 'Tournis', 6, 'Critique +1 % par cumul.', { school: 'temps', maxStacks: 16, mods: [plus('critique', 1)], hidden: true }),
  b('remanence', 'Image rémanente', 8, 'Vos sorts se répètent une demi-seconde plus tard.', { school: 'temps', vfx: 'image' }),
  b('temps_avance', 'Temps d’avance', 8, 'Hâte +20 %.', { school: 'temps', mods: [plus('hate', 20)], vfx: 'aura' }),
  d('croisee', 'À la croisée', 2, 'Subit 5 % de dégâts en plus par rang du talent.', { school: 'temps', maxStacks: 3, taken: 5, hidden: true }),
  b('paradoxe', 'Paradoxe', 7, 'Dégâts +12 %. À la fin, 6 % de ce que vous avez infligé est rejoué.', { school: 'temps', mods: [plus('degats', 12)], vfx: 'image' }),
  b('pointe', 'Vitesse de pointe', 6, 'Secondes volées est gratuite et frappe 30 % plus fort.', { school: 'temps' }),
];

export const STATUSES: Record<string, StatusDef> = Object.fromEntries(list.map(s => [s.id, s]));
