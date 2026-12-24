// Bestiaire. Les coefficients de dégâts valent 1 = coup normal (8 % de la vie attendue du joueur, voir curves.ts).
// Lecture des attaques : laiton (« parade ») = coup de base, parable ; braise (« esquive ») = coup dangereux, à éviter.
import type { AbilityDef, Action, AnimTag, DungeonId, Effect, MonsterDef, School, Shape, TelegraphKind, ZoneId } from '../sim/types';

/** Conditions d'emploi d'une attaque, lues par src/sim/ai. */
export interface UsageIa {
  min?: number;                                      // distance minimale à la cible (m)
  poids?: number;                                    // fréquence relative (défaut 1)
  sousVie?: number;                                  // seulement sous X % de vie
  role?: 'soin' | 'appui' | 'repli' | 'ouverture';   // soin : allié blessé ; appui : alliés proches ; repli : joueur trop près ; ouverture : une fois, au début
  annonce?: Shape;                                   // forme dessinée au sol pendant l'élan (charges)
  suite?: string;                                    // attaque enchaînée aussitôt (combo)
}
export interface Attaque extends AbilityDef { ia?: UsageIa }
/** Tempérament, lu par src/sim/ai et src/sim/spawner.ts. */
export interface Temperament {
  groupe?: [number, number];                         // taille d'une bande dans le monde ouvert
  distance?: [number, number];                       // tireurs : écart recherché
  fuite?: number;                                    // s'enfuit sous X % de vie
  appel?: boolean;                                   // appelle à l'aide
  esquive?: number;                                  // chance de bondir en arrière devant une attaque lourde
  garde?: boolean;                                   // avance bouclier levé
  rage?: number;                                     // s'emporte sous X % de vie
  lourd?: boolean;                                   // les coups légers ne le font pas broncher
  division?: string;                                 // se divise en deux à la mort
  releve?: boolean;                                  // peut se relever une fois
  voleur?: boolean;                                  // vole de l'or puis file
  dormeur?: boolean;                                 // immobile et déguisé jusqu'à ce qu'on approche
  explose?: boolean;                                 // se jette sur sa cible et éclate
}
export interface Monstre extends MonsterDef { abilities: Attaque[]; tp: Temperament }

/** Couleur de repli de chaque teinte, pour la vue quand le modèle n'a pas de texture dédiée. */
export const TEINTES: Record<string, string> = {
  vert: '#8fb45a', ambre: '#d08a2c', vase: '#5f6b3a', mousse: '#7d9a52', cuivre: '#b0703c', ombre: '#4b4148', blanc: '#e6ecef',
  sable: '#cfa564', solaire: '#e6b04a', givre: '#a9d3e6', braise: '#d9572a', obsidienne: '#3b3436', sang: '#9a2f28', os: '#ddcfae',
  marais: '#6f8c6a', cendre: '#7a716b', rouille: '#8e4f2c', azur: '#4f8fa6', lune: '#b9a3c9', or: '#e6c65a',
};

// ───────────── Fabriques d'attaques
const cone = (r: number, angle: number): Shape => ({ k: 'cone', r, angle });
const cercle = (r: number): Shape => ({ k: 'cercle', r });
const ligne = (len: number, w: number): Shape => ({ k: 'ligne', len, w });
const anneau = (r: number, r2: number): Shape => ({ k: 'anneau', r, r2 });
const d = (coef: number, school: School = 'physique'): Effect => ({ t: 'degats', coef, school });
const st = (id: string, dur?: number, stacks?: number): Effect => ({ t: 'statut', id, dur, stacks });
const pousse = (force: number): Effect => ({ t: 'repousse', force });

const CONSEIL: Record<TelegraphKind, string> = { esquive: 'à esquiver', parade: 'parade possible', refuge: 'zone sûre', allie: 'renforce les siens' };
const FORME = { cercle: 'Zone ronde', anneau: 'Anneau : restez au centre', cone: 'Coup en arc devant lui', ligne: 'Coup en ligne droite' };
/** Phrase du Codex déduite de l'attaque : jamais en désaccord avec ce qu'elle fait. */
const decrire = (actions: Action[], o: Partial<Attaque>): string => {
  const z = actions.find((a) => a.t === 'zone' && a.telegraph) as Extract<Action, { t: 'zone' }> | undefined;
  const s = z?.shape ?? o.ia?.annonce;
  const tire = actions.some((a) => a.t === 'projectile');
  const debut = tire ? (s?.k === 'cone' ? 'Tirs en éventail' : 'Tir') : s ? FORME[s.k] : o.ia?.role === 'soin' ? 'Soigne un allié' : 'Technique';
  return `${debut}, ${o.cast && !s ? 'peut être interrompu' : CONSEIL[z?.telegraph ?? 'esquive']}.`;
};
/** Les gros coups à esquiver portent l'étiquette « lourd » : ils font chanceler le héros. */
const violent = (a: Action) => a.t === 'zone' && a.telegraph === 'esquive' && a.effects.some((e) => e.t === 'degats' && e.coef >= 1.8);
const at = (id: string, name: string, school: School, anim: AnimTag, cd: number, range: number, lock: number, actions: Action[], o: Partial<Attaque> = {}): Attaque => {
  const coup = actions.find((a) => a.t === 'zone' && a.telegraph) as { delay?: number } | undefined;
  // le geste dure au moins jusqu'à l'impact annoncé : la vue cale la frappe dessus
  return { id, name, desc: decrire(actions, o), icon: `sort/${id}`, school, level: 1, cd, lock: Math.max(lock, coup?.delay ?? 0), range, target: 'direction', anim, actions, tags: actions.some(violent) ? ['lourd'] : [], ...o };
};
/** Zone annoncée aux pieds du monstre (cône, ligne, cercle). */
const annonce = (shape: Shape, delay: number, effects: Effect[], telegraph: TelegraphKind = 'esquive', vfx?: string): Action => ({ t: 'zone', at: 'soi', shape, delay, effects, telegraph, vfx });
/** Zone annoncée sous la cible. */
const sous = (r: number, delay: number, effects: Effect[], o: { dur?: number; tick?: number; vfx?: string } = {}): Action => ({ t: 'zone', at: 'cible', shape: cercle(r), delay, effects, telegraph: 'esquive', ...o });
const base = (id: string, name: string, anim: AnimTag, r: number, delay: number, effects: Effect[] = [d(1)], o: Partial<Attaque> & { angle?: number; vfx?: string; ecole?: School } = {}): Attaque => {
  const { angle = 80, vfx, ecole = 'physique', ...reste } = o;
  return at(id, name, ecole, anim, 2.6, r - 0.5, delay + 0.45, [annonce(cone(r, angle), delay, effects, 'parade', vfx)], reste);
};
const tir = (id: string, name: string, school: School, cast: number, speed: number, effects: Effect[], o: Partial<Attaque> & { radius?: number; count?: number; spread?: number; explode?: Shape; arc?: boolean; vfx?: string; homing?: number } = {}): Attaque => {
  const { radius = 0.35, count, spread, explode, arc, vfx, homing, ...reste } = o;
  return at(id, name, school, 'lance_sort', 3, 20, 0.5, [{ t: 'projectile', speed, radius, range: 26, count, spread, explode, arc, vfx, homing, effects }], { cast, move: 0, target: 'ennemi', ...reste });
};
/** Flèche, carreau ou couteau : une ligne au sol annonce la trajectoire, figée dès la visée. */
const trait = (id: string, name: string, anim: AnimTag, delay: number, effects: Effect[], o: Partial<Attaque> & { count?: number; spread?: number; vfx?: string } = {}): Attaque => {
  const { count = 1, spread = 0, vfx = 'fleche', ...reste } = o;
  return at(id, name, 'physique', anim, 2.8, 20, delay + 0.4, [annonce(count > 1 ? cone(14, spread) : ligne(22, 0.7), delay, []),
    { t: 'projectile', speed: 26, radius: 0.25, range: count > 1 ? 14 : 26, count, spread, delay, vfx, effects }], reste);
};
/** Ruée annoncée par une bande au sol, puis élan. */
const charge = (id: string, name: string, dist: number, delay: number, effects: Effect[], o: Partial<Attaque> & { w?: number; speed?: number; vfx?: string } = {}): Attaque => {
  const { w = 1.1, speed = 20, vfx, ...reste } = o;
  return at(id, name, 'physique', 'charge', 9, dist, 0.6, [{ t: 'elan', dist, speed, hit: effects, hitRadius: w, vfx }],
    { cast: delay, move: 0, ...reste, ia: { min: 5, poids: 2, annonce: ligne(dist, w * 2), ...reste.ia } });
};
/** Bond sur la position de la cible : la zone d'arrivée est annoncée, le corps suit (spécial « ia_bond »). */
const bond = (id: string, name: string, r: number, vol: number, effects: Effect[], o: Partial<Attaque> & { vfx?: string } = {}): Attaque => {
  const { vfx, ...reste } = o;
  return at(id, name, 'physique', 'saut_attaque', 8, 11, vol + 0.5, [sous(r, vol, effects, { vfx }), { t: 'special', id: 'ia_bond', n: vol }],
    { target: 'ennemi', ...reste, ia: { min: 3.5, poids: 1.6, ...reste.ia } });
};
const soin = (id: string, name: string, school: School, cast: number, pct: number, o: Partial<Attaque> = {}): Attaque =>
  at(id, name, school, 'incante', 7, 18, 0.4, [{ t: 'special', id: 'ia_soin', n: pct }], { cast, move: 0, target: 'aucune', ...o, ia: { role: 'soin', ...o.ia } });
const repli = (id: string, name: string, dist = 6): Attaque =>
  at(id, name, 'physique', 'dash', 9, 4.5, 0.35, [{ t: 'elan', dist, speed: 16, back: true }], { ia: { role: 'repli' } });

type Fiche = Omit<Monstre, 'id' | 'tp' | 'radius' | 'height' | 'hp' | 'dmg' | 'speed' | 'aggro' | 'xp' | 'loot' | 'scale'> & Partial<Pick<Monstre, 'tp' | 'radius' | 'height' | 'hp' | 'dmg' | 'speed' | 'aggro' | 'xp' | 'loot' | 'scale'>>;
const m = (f: Fiche): Omit<Monstre, 'id'> => ({ scale: 1, radius: 0.5, height: 1.8, hp: 1, dmg: 1, speed: 5.6, aggro: 14, xp: 1, loot: f.family, tp: {}, ...f });

const BRUTES: Record<string, Omit<Monstre, 'id'>> = {
  // ═════════════ Valdoré, Cuivre-Creux, Crypte
  loup: m({
    name: 'Loup des collines', family: 'loup', model: 'loup', ai: 'melee', speed: 7.4, hp: 0.85, height: 1.1, radius: 0.55, aggro: 16, zones: ['valdore'],
    tp: { groupe: [2, 4], appel: true }, rareNames: ['Croc-Gris', 'Vieille Balafre', 'Mange-Agneaux', 'Hurle-Matin'],
    abilities: [base('loup_morsure', 'Morsure', 'morsure', 2.3, 0.5, [d(1)], { angle: 70, vfx: 'morsure' }),
      bond('loup_bond', 'Bond à la gorge', 1.6, 0.65, [d(1.5), st('saignement')], { vfx: 'griffe' })],
    codex: 'Il tourne, il attend, et c\'est toujours celui qu\'on ne regarde pas qui bondit. Son hurlement rameute la meute : faites-le taire vite.',
  }),
  slime: m({
    name: 'Gelée des prés', family: 'gelee', model: 'slime', tint: 'vert', ai: 'melee', speed: 3.6, hp: 0.9, height: 1, radius: 0.6, aggro: 9, zones: ['valdore'],
    tp: { groupe: [2, 3], division: 'slime_petit' }, rareNames: ['Grosse Marmelade', 'L\'Avaleur de Bottes', 'Tremblotte'],
    abilities: [base('slime_gifle', 'Gifle molle', 'attaque1', 2, 0.55, [d(0.9)], { angle: 120 }),
      bond('slime_ecrase', 'Écrasement', 2.4, 0.9, [d(1.7), pousse(5)], { ia: { min: 2 }, vfx: 'gelee' })],
    codex: 'Paisible tant qu\'on ne marche pas dedans. Tranchée, elle se sépare en deux petites gelées très vexées.',
  }),
  slime_petit: m({
    name: 'Gelette', family: 'gelee', model: 'slime', tint: 'vert', ai: 'nuee', speed: 4.8, hp: 0.3, dmg: 0.6, xp: 0.2, scale: 0.55, height: 0.6, radius: 0.35, aggro: 12,
    abilities: [base('gelette_gifle', 'Petite gifle', 'attaque1', 1.7, 0.45, [d(1)], { angle: 100 }), bond('gelette_saut', 'Sautillement', 1.3, 0.6, [d(1.2)], { ia: { min: 2 } })],
    codex: 'La moitié d\'une gelée, avec le double de rancune.',
  }),
  puglin: m({
    name: 'Puglin maraudeur', family: 'puglin', model: 'puglin', ai: 'melee', speed: 6, hp: 0.8, height: 1.3, radius: 0.4, zones: ['valdore'], dungeons: ['cuivre_creux'],
    tp: { groupe: [3, 5], fuite: 25, appel: true, esquive: 0.15 }, rareNames: ['Snik le Grippe-Sou', 'Mordille', 'Baron Crasse', 'Trois-Dents'],
    abilities: [base('puglin_gourdin', 'Coup de gourdin', 'attaque1', 2.2, 0.45, [d(0.9)], { ia: { suite: 'puglin_revers', poids: 2 } }),
      base('puglin_revers', 'Revers', 'attaque2', 2.4, 0.4, [d(0.9)], { angle: 110 }),
      tir('puglin_caillou', 'Jet de caillou', 'physique', 0.6, 15, [d(0.7)], { arc: true, vfx: 'caillou', anim: 'jette', range: 14, ia: { min: 6 } })],
    codex: 'Courageux à cinq, prudent à deux, introuvable tout seul. Un puglin qui détale va chercher ses cousins.',
  }),
  puglin_mineur: m({
    name: 'Puglin mineur', family: 'puglin', model: 'puglin', tint: 'cuivre', ai: 'melee', speed: 5.4, hp: 1, height: 1.35, radius: 0.42, zones: ['valdore'], dungeons: ['cuivre_creux', 'ambre_noir'],
    tp: { groupe: [2, 4], appel: true }, rareNames: ['Pic-Tordu', 'Contre-Maître Suie', 'Vieux Filon'],
    abilities: [base('mineur_pioche', 'Coup de pioche', 'attaque1', 2.4, 0.55, [d(1.1)], { angle: 50 }),
      at('mineur_seisme', 'Pioche enfoncée', 'physique', 'frappe_sol', 8, 5, 1.6, [annonce(ligne(6.5, 1.8), 0.95, [d(1.9), st('ralenti', 2)], 'esquive', 'fissure')], { ia: { poids: 1.4 } }),
      tir('mineur_dynamite', 'Bâton de dynamite', 'feu', 0.8, 12, [d(1.8, 'feu'), pousse(6)], { arc: true, explode: cercle(2.8), vfx: 'dynamite', anim: 'jette', cd: 11, range: 16, ia: { min: 6 } })],
    codex: 'Payé au seau de minerai, il défend son seau. La mèche de sa dynamite laisse à peine le temps de s\'écarter.',
  }),
  puglin_soigneur: m({
    name: 'Rebouteux puglin', family: 'puglin', model: 'puglin', tint: 'mousse', ai: 'soigneur', speed: 5.6, hp: 0.75, height: 1.3, radius: 0.4, zones: ['valdore', 'ambrelune'], dungeons: ['cuivre_creux'],
    tp: { groupe: [1, 1], distance: [8, 13], fuite: 30 }, rareNames: ['Docteur Verrue', 'Mère Bouillon'],
    abilities: [soin('rebouteux_tisane', 'Tisane douteuse', 'nature', 1.6, 25), tir('rebouteux_fiole', 'Fiole verdâtre', 'nature', 0.7, 13, [d(0.8, 'nature'), st('poison')], { arc: true, explode: cercle(1.6), vfx: 'poison', anim: 'jette', ia: { min: 3 } }),
      repli('rebouteux_recule', 'Pas en arrière')],
    codex: 'Sa tisane sent la chaussette et recoud les plaies. Coupez-lui la parole pendant qu\'il touille.',
  }),
  puglin_chapardeur: m({
    name: 'Puglin chapardeur', family: 'puglin', model: 'puglin', tint: 'or', ai: 'assassin', speed: 6.6, hp: 2.2, dmg: 0.5, xp: 2, height: 1.3, radius: 0.4, aggro: 18, loot: 'tresor',
    zones: ['valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'],
    tp: { groupe: [1, 1], voleur: true }, rareNames: ['Doigts-d\'Or', 'Le Grand Escamoteur'],
    abilities: [base('chapardeur_vol', 'Main leste', 'attaque1', 2.1, 0.5, [d(0.6)], { angle: 60 }),
      at('chapardeur_fumee', 'Poudre de fuite', 'ombre', 'jette', 7, 6, 0.4, [annonce(cercle(3), 0.4, [st('aveugle', 1.5)], 'esquive', 'fumee')], { ia: { role: 'repli' } })],
    codex: 'Il ne veut pas se battre, il veut votre bourse. Rattrapez-le avant qu\'il ne disparaisse : son sac contient bien plus que votre or.',
  }),
  bandit: m({
    name: 'Brigand des chemins', family: 'brigand', model: 'bandit', ai: 'melee', speed: 6, zones: ['valdore', 'ambrelune'],
    tp: { groupe: [2, 4], esquive: 0.3, fuite: 15 }, rareNames: ['Jehan Sans-Foi', 'La Grande Moreau', 'Capitaine Suif', 'Lame-Basse'],
    abilities: [base('bandit_taille', 'Taille', 'attaque1', 2.5, 0.45, [d(0.9)], { ia: { suite: 'bandit_estoc', poids: 2 } }),
      base('bandit_estoc', 'Estoc', 'attaque3', 3, 0.5, [d(1.2)], { angle: 35 }),
      at('bandit_sable', 'Poussière aux yeux', 'physique', 'jette', 12, 3, 1.1, [annonce(cone(4, 70), 0.6, [d(0.4), st('aveugle')], 'esquive', 'poussiere')])],
    codex: 'Ancien soldat ou futur pendu, il recule dès que vous armez un coup lourd. Feintez, puis frappez court.',
  }),
  bandit_arbaletrier: m({
    name: 'Arbalétrier brigand', family: 'brigand', model: 'bandit', tint: 'mousse', ai: 'distance', speed: 5.4, hp: 0.75, aggro: 20, zones: ['valdore', 'ambrelune'],
    tp: { groupe: [1, 2], distance: [9, 16], fuite: 20 }, rareNames: ['Œil-de-Pie', 'Sifflet', 'Marthe Mille-Carreaux'],
    abilities: [trait('arbaletrier_carreau', 'Carreau', 'arc_tire', 0.85, [d(1.1)]),
      trait('arbaletrier_volee', 'Volée en éventail', 'arc_tire', 1.1, [d(0.8), st('ralenti', 2)], { count: 5, spread: 40, cd: 10, range: 14 }),
      repli('arbaletrier_repli', 'Roulade arrière')],
    codex: 'Il vise longtemps : la ligne au sol dit exactement où passera le carreau. Collez-le, il déteste ça.',
  }),
  guepe: m({
    name: 'Guêpe des ruches', family: 'insecte', model: 'guepe', ai: 'volant', speed: 7, hp: 0.6, flying: 1.8, height: 0.9, radius: 0.45, zones: ['valdore', 'ambrelune'],
    tp: { groupe: [3, 4] }, rareNames: ['Reine Dardeline', 'Bourdon Noir'],
    abilities: [base('guepe_dard', 'Dard', 'attaque1', 2.1, 0.4, [d(0.7), st('poison')], { angle: 45, vfx: 'dard' }),
      charge('guepe_pique', 'Piqué', 10, 0.7, [d(1.3), st('poison')], { w: 0.8, speed: 22, cd: 7 })],
    codex: 'Elle prend de la hauteur, bourdonne plus fort, puis pique tout droit. Un pas de côté et elle s\'offre à votre lame.',
  }),
  chauve_souris: m({
    name: 'Chauve-souris des galeries', family: 'bete', model: 'chauve_souris', ai: 'volant', speed: 7.6, hp: 0.5, flying: 2.1, height: 0.8, radius: 0.45, dungeons: ['cuivre_creux', 'crypte', 'ambre_noir', 'galeries', 'faille'], zones: ['ambrelune'],
    tp: { groupe: [3, 5] }, rareNames: ['Velours', 'La Sans-Écho'],
    abilities: [base('chauve_croc', 'Croc de sang', 'morsure', 2, 0.4, [d(0.8, 'sang'), { t: 'statut', id: 'm_festin', self: true }], { angle: 60, vfx: 'morsure' }),
      at('chauve_cri', 'Cri strident', 'physique', 'cri', 11, 5, 1.5, [annonce(cone(6.5, 60), 0.85, [d(0.8), st('silence', 2)], 'esquive', 'onde')])],
    codex: 'Chaque morsure lui rend des forces. Son cri coupe le souffle, donc les sorts : sortez du cône.',
  }),
  squelette: m({
    name: 'Squelette du caveau', family: 'mort_vivant', model: 'squelette', ai: 'melee', speed: 5, hp: 0.85, dungeons: ['crypte', 'temple', 'faille'], zones: ['valdore', 'fangebrume'],
    tp: { groupe: [2, 4], releve: true }, rareNames: ['Os-Clair', 'Frère Tibia', 'Le Pendu Joyeux'],
    abilities: [base('squelette_coup', 'Lame rouillée', 'attaque1', 2.5, 0.55, [d(1)], { ia: { poids: 2 } }),
      at('squelette_moulinet', 'Moulinet', 'physique', 'balayage', 8, 2.8, 1.6, [annonce(cercle(3), 0.9, [d(1.6), st('saignement')], 'esquive', 'tournoie')])],
    codex: 'Ses os se rassemblent une fois après la chute. Un coup lourd sur le tas l\'en empêche définitivement.',
  }),
  squelette_guerrier: m({
    name: 'Garde d\'os', family: 'mort_vivant', model: 'squelette_guerrier', ai: 'brute', speed: 4.4, hp: 1.3, dmg: 1.15, resist: { physique: 15 }, height: 1.95, radius: 0.55, dungeons: ['crypte', 'temple', 'faille'], zones: ['valdore', 'fangebrume'],
    tp: { groupe: [1, 2], garde: true, lourd: true }, rareNames: ['Sire Ébrèche', 'Dernier-Rempart', 'Connétable Poussière'],
    abilities: [base('garde_taille', 'Taille du guet', 'attaque1', 2.7, 0.6, [d(1)], { ia: { poids: 2 } }),
      at('garde_bouclier', 'Coup de bouclier', 'physique', 'pare', 7, 2.4, 1.2, [annonce(cone(3, 70), 0.6, [d(0.8), st('etourdi', 0.8), pousse(5)], 'parade', 'bouclier')]),
      charge('garde_charge', 'Charge du rempart', 9, 0.9, [d(1.7), pousse(8)], { w: 1.2, speed: 15 })],
    codex: 'De face, son bouclier avale les coups. Contournez-le, ou brisez sa garde d\'une attaque lourde.',
  }),
  squelette_mage: m({
    name: 'Nécrophore', family: 'mort_vivant', model: 'squelette_mage', ai: 'mage', speed: 4.8, hp: 0.75, aggro: 18, resist: { ombre: 40 }, dungeons: ['crypte', 'temple', 'faille'], zones: ['valdore'],
    tp: { groupe: [1, 1], distance: [9, 15] }, rareNames: ['Maître Scriboss', 'Dame Cendrillère'],
    abilities: [tir('necro_trait', 'Trait d\'ombre', 'ombre', 0.9, 14, [d(1.1, 'ombre')], { vfx: 'ombre' }),
      at('necro_releve', 'Relève-toi', 'ombre', 'invoque', 14, 18, 0.5, [{ t: 'special', id: 'ia_releve', n: 2 }], { cast: 2, move: 0, target: 'aucune', ia: { role: 'appui' } }),
      at('necro_fosse', 'Fosse commune', 'ombre', 'lance_sort', 9, 17, 0.7, [sous(2.8, 1.2, [d(1.7, 'ombre'), st('ralenti', 3)], { vfx: 'ombre' })], { target: 'ennemi' })],
    codex: 'Tant qu\'il parle, les morts écoutent. Abattez-le en premier, ou interrompez la formule qui relève ses gardes.',
  }),
  zombie: m({
    name: 'Déterré', family: 'mort_vivant', model: 'zombie', ai: 'melee', speed: 3.2, hp: 1.25, dmg: 1.2, dungeons: ['crypte', 'faille'], zones: ['valdore'],
    tp: { groupe: [3, 5], lourd: true }, rareNames: ['Oncle Gaspard', 'La Mariée du Puits', 'Gros-Louis'],
    abilities: [base('zombie_griffe', 'Bras ballants', 'attaque1', 2.3, 0.7, [d(1.1)], { angle: 110 }),
      at('zombie_vomi', 'Gerbe fétide', 'nature', 'souffle', 10, 4.5, 1.8, [annonce(cone(6, 50), 1, [d(1.3, 'nature'), st('poison', undefined, 2)], 'esquive', 'poison')])],
    codex: 'Lent, têtu, et rarement seul. Prenez du champ quand il se cambre en arrière.',
  }),
  imp: m({
    name: 'Diablotin', family: 'demon', model: 'imp', ai: 'distance', speed: 6.4, hp: 0.6, height: 1.2, radius: 0.38, aggro: 17, resist: { feu: 30 }, zones: ['valdore', 'ambrelune'], dungeons: ['crypte', 'faille'],
    tp: { groupe: [2, 3], distance: [7, 12] }, rareNames: ['Pfft', 'Ricaneur', 'Petit-Tison'],
    abilities: [tir('imp_boule', 'Boule de suie', 'feu', 0.7, 13, [d(0.9, 'feu')], { vfx: 'feu' }),
      at('imp_blink', 'Pouf !', 'ombre', 'dash', 6, 5, 0.3, [{ t: 'teleporte', dist: 8, vfx: 'fumee' }], { ia: { role: 'repli' } }),
      tir('imp_salve', 'Salve de ricanements', 'feu', 1.2, 10, [d(0.7, 'feu'), st('brulure')], { count: 3, spread: 36, cd: 10, vfx: 'feu' })],
    codex: 'Il se moque, il brûle, il disparaît. Sa cible préférée est le dos des gens sérieux.',
  }),

  // ═════════════ Ambrelune, Ambre-Noir, Racines
  araignee: m({
    name: 'Tisseuse d\'ambre', family: 'araignee', model: 'araignee', tint: 'ambre', ai: 'melee', speed: 6.4, hp: 0.9, height: 1, radius: 0.65, zones: ['ambrelune'], dungeons: ['ambre_noir'],
    tp: { groupe: [2, 3] }, rareNames: ['Dame Huit-Soies', 'Filandière', 'La Patiente'],
    abilities: [base('araignee_croc', 'Crochets', 'morsure', 2.4, 0.5, [d(0.8), st('poison')], { angle: 60, vfx: 'morsure' }),
      tir('araignee_toile', 'Jet de toile', 'nature', 0.8, 15, [d(0.3), st('m_toile')], { vfx: 'toile', cd: 10, range: 14, ia: { min: 5, poids: 1.6 } }),
      bond('araignee_bond', 'Bond', 1.7, 0.6, [d(1.4), st('poison')], { ia: { min: 4 } })],
    codex: 'La toile d\'abord, les crochets ensuite. Une roulade déchire les fils avant que ses sœurs n\'arrivent.',
  }),
  araignee_petite: m({
    name: 'Éclosette', family: 'araignee', model: 'araignee', tint: 'ambre', ai: 'nuee', speed: 7, hp: 0.28, dmg: 0.55, xp: 0.25, scale: 0.5, height: 0.5, radius: 0.35, zones: ['ambrelune'], dungeons: ['ambre_noir'],
    tp: { groupe: [5, 7] }, abilities: [base('eclosette_croc', 'Petits crochets', 'morsure', 1.7, 0.4, [d(1)], { angle: 60 }), bond('eclosette_saut', 'Saut', 1, 0.5, [d(1.2)], { ia: { min: 2.5 } })],
    codex: 'Une seule ne fait pas peur. Il n\'y en a jamais une seule.',
  }),
  veuve_ambre: m({
    name: 'Veuve d\'ambre-noir', family: 'araignee', model: 'araignee', tint: 'ombre', ai: 'brute', speed: 5.4, hp: 2.1, dmg: 1.25, xp: 1.8, scale: 1.45, height: 1.5, radius: 0.95, zones: ['ambrelune'], dungeons: ['ambre_noir', 'racines'],
    tp: { groupe: [1, 1], lourd: true }, rareNames: ['Septième Veuvage', 'Noire-Dentelle'],
    abilities: [base('veuve_pattes', 'Pattes fauchantes', 'attaque1', 3.2, 0.65, [d(1.1)], { angle: 120 }),
      at('veuve_ponte', 'Ponte éclair', 'nature', 'invoque', 16, 14, 0.6, [{ t: 'invoque', def: 'araignee_petite', count: 3, dur: 25 }], { cast: 1.5, move: 0, target: 'aucune', ia: { sousVie: 75 } }),
      at('veuve_nappe', 'Nappe de soie', 'nature', 'souffle', 9, 12, 0.9, [sous(3, 1.1, [d(1.2), st('m_toile')], { vfx: 'toile' })], { target: 'ennemi' }),
      bond('veuve_chute', 'Chute de la voûte', 3, 0.95, [d(2.2), pousse(5)], { cd: 12 })],
    codex: 'Elle garde ses œufs contre son ventre et les lâche quand ça tourne mal. Tuez-la vite, ou marchez sur beaucoup de petites choses.',
  }),
  loup_ombre: m({
    name: 'Loup d\'Ambrelune', family: 'loup', model: 'loup', tint: 'ombre', ai: 'assassin', speed: 8, hp: 0.95, dmg: 1.1, height: 1.15, radius: 0.55, aggro: 18, zones: ['ambrelune'], dungeons: ['racines'],
    tp: { groupe: [2, 4], appel: true, esquive: 0.25 }, rareNames: ['Feuille-Morte', 'Rôdeuse', 'Œil d\'Octobre'],
    abilities: [base('loupombre_croc', 'Morsure traîtresse', 'morsure', 2.4, 0.45, [d(1.1), st('saignement')], { angle: 65, vfx: 'morsure' }),
      charge('loupombre_ruee', 'Ruée des feuilles', 9, 0.65, [d(1.6)], { w: 0.9, speed: 24, cd: 7 }), repli('loupombre_recul', 'Volte-face', 5)],
    codex: 'Il mord et se dérobe, jamais deux fois du même côté. Les feuilles qui craquent sont un cadeau qu\'il vous fait.',
  }),
  treant: m({
    name: 'Souche courroucée', family: 'sylve', model: 'treant', ai: 'brute', speed: 3.8, hp: 2, dmg: 1.35, xp: 1.8, scale: 0.9, height: 2.8, radius: 0.9, resist: { feu: -30, nature: 40 }, zones: ['ambrelune'], dungeons: ['racines'],
    tp: { groupe: [1, 1], lourd: true, dormeur: true }, rareNames: ['Vieux-Nœud', 'Grand-Père Écorce', 'Branche-Maîtresse'],
    abilities: [base('treant_branche', 'Coup de branche', 'attaque1', 3.6, 0.8, [d(1.1), pousse(4)], { angle: 100 }),
      at('treant_racines', 'Racines jaillissantes', 'nature', 'frappe_sol', 9, 12, 1.4, [sous(2.6, 1.2, [d(1.6, 'nature'), st('enracinement')], { vfx: 'racines' })], { target: 'ennemi', ia: { min: 4 } }),
      at('treant_marteau', 'Les deux poings', 'physique', 'frappe_sol', 10, 3.5, 2.3, [annonce(cercle(4.4), 1.3, [d(2.6), pousse(9)], 'esquive', 'impact_sol')])],
    codex: 'Vous vous êtes assis dessus. Il s\'en souvient. Craint le feu, et met un temps infini à relever les poings.',
  }),
  pousse_mousse: m({
    name: 'Pousse-mousse', family: 'sylve', model: 'treant', tint: 'mousse', ai: 'soigneur', speed: 4.6, hp: 0.8, scale: 0.45, height: 1.4, radius: 0.45, resist: { feu: -30, nature: 40 }, zones: ['ambrelune', 'fangebrume'], dungeons: ['racines'],
    tp: { groupe: [1, 2], distance: [8, 13] }, rareNames: ['Grand-Tante Lichen', 'Bourgeon'],
    abilities: [soin('mousse_seve', 'Sève montante', 'nature', 1.7, 28), at('mousse_spores', 'Bouffée de spores', 'nature', 'souffle', 8, 5, 1.2, [annonce(cercle(3.6), 0.8, [d(0.9, 'nature'), st('poison')], 'esquive', 'spores')], { ia: { role: 'repli' } }),
      tir('mousse_epine', 'Épine', 'nature', 0.7, 16, [d(0.8, 'nature')], { vfx: 'nature' })],
    codex: 'Elle chantonne et la forêt cicatrise. Aucun combat contre les souches ne finit avant elle.',
  }),
  slime_ambre: m({
    name: 'Gelée d\'ambre', family: 'gelee', model: 'slime', tint: 'ambre', ai: 'brute', speed: 3.2, hp: 1.5, dmg: 1.1, xp: 1.4, scale: 1.25, height: 1.3, radius: 0.8, zones: ['ambrelune'], dungeons: ['ambre_noir', 'racines'],
    tp: { groupe: [1, 2], division: 'slime_petit' }, rareNames: ['Miellasse', 'L\'Éternelle Collante'],
    abilities: [base('gelambre_gifle', 'Gifle poisseuse', 'attaque1', 2.5, 0.6, [d(1), st('ralenti', 2)], { angle: 120 }),
      at('gelambre_flaque', 'Résine vive', 'nature', 'souffle', 9, 12, 0.9, [sous(3, 0.9, [d(0.5, 'nature'), st('ralenti', 2)], { dur: 6, tick: 1, vfx: 'resine' })], { target: 'ennemi', ia: { min: 3 } }),
      bond('gelambre_ecrase', 'Grand écrasement', 3.2, 1, [d(2), st('m_toile', 1)], { ia: { min: 2 } })],
    codex: 'On retrouve parfois un chevalier entier dans son cœur, parfaitement conservé et très mécontent.',
  }),
  cultiste: m({
    name: 'Cultiste de la Lune rousse', family: 'culte', model: 'cultiste', ai: 'mage', speed: 5, hp: 0.85, aggro: 18, zones: ['ambrelune'], dungeons: ['racines', 'faille'],
    tp: { groupe: [2, 3], distance: [8, 14], appel: true }, rareNames: ['Frère Vesprin', 'Sœur Morganelle', 'L\'Encapuchonné'],
    abilities: [tir('cultiste_trait', 'Éclat de lune', 'arcane', 0.9, 15, [d(1.1, 'arcane')], { vfx: 'arcane' }),
      at('cultiste_croissant', 'Croissant roux', 'arcane', 'incante', 10, 7, 1.7, [annonce(anneau(2.6, 6.5), 1.2, [d(1.8, 'arcane'), st('silence', 2)], 'esquive', 'arcane')]),
      at('cultiste_hymne', 'Hymne rouge', 'sang', 'cri', 16, 14, 0.6, [{ t: 'special', id: 'ia_ferveur', n: 10 }], { cast: 1.4, move: 0, target: 'aucune', ia: { role: 'appui' } })],
    codex: 'Son croissant brûle au loin et épargne les pieds du prêcheur. Son hymne, lui, n\'épargne personne : interrompez-le.',
  }),

  // ═════════════ Fangebrume, Galeries, Temple
  zombie_noye: m({
    name: 'Noyé de Fangebrume', family: 'mort_vivant', model: 'zombie', tint: 'vase', ai: 'melee', speed: 3.8, hp: 1.3, dmg: 1.15, zones: ['fangebrume'], dungeons: ['galeries', 'temple'],
    tp: { groupe: [2, 4], lourd: true, dormeur: true }, rareNames: ['Le Passeur', 'Marin Sans-Fond', 'Vieille Ondine'],
    abilities: [base('noye_griffe', 'Main froide', 'attaque1', 2.4, 0.65, [d(1), st('ralenti', 1.5)], { angle: 100 }),
      at('noye_agrippe', 'Vase qui agrippe', 'ombre', 'jette', 9, 9, 1.3, [annonce(ligne(10, 1.6), 0.9, [d(0.8, 'ombre'), { t: 'attire', force: 12 }], 'esquive', 'vase')], { ia: { min: 4, poids: 1.6 } }),
      at('noye_noyade', 'Dernier souffle', 'nature', 'souffle', 11, 3.5, 1.8, [annonce(cone(5, 70), 1, [d(1.7, 'nature'), st('silence', 2)], 'esquive', 'eau')])],
    codex: 'Il dort sous l\'eau noire et tend la main au bruit des bottes. Il ne lâche pas : esquivez le bras, pas le corps.',
  }),
  naga: m({
    name: 'Naga des marées', family: 'naga', model: 'naga', ai: 'melee', speed: 5.8, hp: 1.3, dmg: 1.15, height: 2, radius: 0.6, zones: ['fangebrume'], dungeons: ['temple', 'galeries'],
    tp: { groupe: [2, 3], esquive: 0.2 }, rareNames: ['Ssarith Lame-d\'Eau', 'Vesshka', 'Le Triton Borgne'],
    abilities: [base('naga_pointe', 'Coup de trident', 'attaque1', 3.6, 0.5, [d(1)], { angle: 30, ia: { suite: 'naga_queue', poids: 2 } }),
      at('naga_queue', 'Queue balayeuse', 'physique', 'balayage', 6, 3, 1.4, [annonce(cercle(3.4), 0.75, [d(1.3), pousse(7)], 'esquive', 'tournoie')]),
      at('naga_lame', 'Lame de fond', 'givre', 'frappe_sol', 10, 12, 1.4, [annonce(ligne(13, 2.4), 1, [d(1.8, 'givre'), st('ralenti', 3)], 'esquive', 'vague')], { ia: { min: 4 } })],
    codex: 'Trident, puis queue : le second coup vient toujours. Restez dans son angle mort, juste contre l\'écaille.',
  }),
  naga_oracle: m({
    name: 'Oracle des marées', family: 'naga', model: 'naga', tint: 'azur', ai: 'soigneur', speed: 5.2, hp: 0.95, height: 2, radius: 0.55, aggro: 18, zones: ['fangebrume'], dungeons: ['temple'],
    tp: { groupe: [1, 1], distance: [9, 15] }, rareNames: ['Oracle Issmène', 'Voix-du-Reflux'],
    abilities: [soin('oracle_pluie', 'Pluie réparatrice', 'givre', 2, 30), tir('oracle_eau', 'Trait d\'eau', 'givre', 0.9, 16, [d(1.1, 'givre')], { vfx: 'eau' }),
      at('oracle_bulle', 'Bulle d\'étouffement', 'givre', 'lance_sort', 12, 16, 0.8, [sous(2.2, 1.3, [d(0.9, 'givre'), st('etourdi', 1.5)], { vfx: 'bulle' })], { target: 'ennemi' }), repli('oracle_ressac', 'Ressac')],
    codex: 'Elle lit l\'avenir dans les flaques. Le vôtre s\'arrête au moment où vous la laissez finir sa pluie.',
  }),
  salamandre: m({
    name: 'Salamandre des tourbes', family: 'reptile', model: 'salamandre', tint: 'marais', ai: 'distance', speed: 5.6, hp: 1.1, height: 1, radius: 0.7, zones: ['fangebrume'], dungeons: ['galeries'],
    tp: { groupe: [1, 3], distance: [6, 11] }, rareNames: ['Glaviotte', 'Longue-Langue', 'Bave-d\'Argent'],
    abilities: [tir('salamandre_crachat', 'Crachat acide', 'nature', 0.7, 14, [d(0.9, 'nature')], { arc: true, explode: cercle(1.5), vfx: 'acide', anim: 'souffle', range: 15 }),
      at('salamandre_mare', 'Mare corrosive', 'nature', 'souffle', 10, 14, 0.9, [sous(2.8, 1, [d(0.6, 'nature'), st('armure_fendue')], { dur: 6, tick: 1, vfx: 'acide' })], { target: 'ennemi' }),
      base('salamandre_langue', 'Coup de langue', 'morsure', 3.4, 0.55, [d(1)], { angle: 30 })],
    codex: 'Ses flaques rongent les armures et durent plus que sa patience. Forcez-la à bouger, elle vise mal en marchant.',
  }),
  slime_vase: m({
    name: 'Vase vorace', family: 'gelee', model: 'slime', tint: 'vase', ai: 'brute', speed: 3.6, hp: 1.6, dmg: 1.2, xp: 1.5, scale: 1.4, height: 1.4, radius: 0.85, zones: ['fangebrume'], dungeons: ['galeries'],
    tp: { groupe: [1, 2], division: 'slime_vase_petit', lourd: true }, rareNames: ['Goulue', 'Le Marais-qui-Marche'],
    abilities: [base('vase_gifle', 'Coulée', 'attaque1', 2.8, 0.65, [d(1)], { angle: 130 }),
      at('vase_aspire', 'Grande goulée', 'ombre', 'souffle', 12, 8, 2.2, [annonce(cercle(8), 0.9, [{ t: 'attire', force: 14 }], 'esquive', 'vortex'), annonce(cercle(3.2), 1.7, [d(2.2, 'nature'), st('poison', undefined, 2)], 'esquive', 'vase')], { ia: { poids: 1.5 } }),
      bond('vase_plongeon', 'Plongeon lourd', 3, 1, [d(1.9), st('ralenti', 3)])],
    codex: 'Elle aspire d\'abord, elle avale ensuite. Gardez une roulade pour la seconde moitié de son repas.',
  }),
  slime_vase_petit: m({
    name: 'Glaire', family: 'gelee', model: 'slime', tint: 'vase', ai: 'nuee', speed: 5, hp: 0.35, dmg: 0.6, xp: 0.2, scale: 0.6, height: 0.7, radius: 0.4,
    abilities: [base('glaire_gifle', 'Éclaboussure', 'attaque1', 1.8, 0.45, [d(1)], { angle: 100 }), bond('glaire_saut', 'Sautillement', 1.3, 0.6, [d(1.2), st('poison')], { ia: { min: 2 } })],
    codex: 'Ce qui reste d\'une vase vorace quand on a cru bien faire.',
  }),
  feu_follet: m({
    name: 'Feu follet', family: 'esprit', model: 'elementaire', tint: 'marais', ai: 'volant', speed: 6.2, hp: 0.6, scale: 0.55, flying: 1.5, height: 1, radius: 0.4, aggro: 20, resist: { nature: 50, physique: 20 }, zones: ['fangebrume'], dungeons: ['temple', 'galeries'],
    tp: { groupe: [2, 4], distance: [6, 11] }, rareNames: ['Lanterne-des-Fous', 'L\'Égareur'],
    abilities: [tir('follet_lueur', 'Lueur', 'foudre', 0.8, 12, [d(0.9, 'foudre')], { homing: 1.2, vfx: 'follet' }),
      at('follet_eclat', 'Éclat aveuglant', 'foudre', 'cri', 10, 5, 1.3, [annonce(cercle(3.5), 0.9, [d(1.1, 'foudre'), st('aveugle', 2)], 'esquive', 'eclair')])],
    codex: 'Il éclaire le chemin le plus profond du marais. Ses lueurs suivent un peu, tournez court au dernier moment.',
  }),

  // ═════════════ Cendrécarlate, Sang-Soleil, Tombeau
  scorpion: m({
    name: 'Scorpion des dunes', family: 'insecte', model: 'scorpion', ai: 'melee', speed: 5.6, hp: 1.25, dmg: 1.1, resist: { physique: 15 }, height: 1.2, radius: 0.8, zones: ['cendrecarlate'], dungeons: ['sang_soleil', 'tombeau'],
    tp: { groupe: [1, 3] }, rareNames: ['Aiguille-Rouge', 'Pince-Lune', 'Le Vizir'],
    abilities: [base('scorpion_pinces', 'Pinces', 'attaque1', 2.7, 0.5, [d(1)], { angle: 110, ia: { poids: 2, suite: 'scorpion_dard' } }),
      at('scorpion_dard', 'Dard', 'nature', 'queue', 5, 4, 1.4, [annonce(ligne(5.2, 1.2), 0.75, [d(1.6), st('poison', undefined, 2)], 'esquive', 'dard')]),
      at('scorpion_sable', 'Jet de sable', 'physique', 'balayage', 11, 4, 1.4, [annonce(cone(5, 90), 0.8, [d(0.5), st('aveugle')], 'esquive', 'sable')])],
    codex: 'Les pinces vous occupent, le dard décide. Quand la queue se tend, partez sur le côté, jamais en arrière.',
  }),
  ver: m({
    name: 'Ver des sables', family: 'ver', model: 'ver', ai: 'brute', speed: 3, hp: 1.5, dmg: 1.35, xp: 1.8, height: 2.6, radius: 0.9, aggro: 20, zones: ['cendrecarlate'], dungeons: ['sang_soleil'],
    tp: { groupe: [1, 1], lourd: true, dormeur: true }, rareNames: ['Gueule-Creuse', 'Le Sans-Fin', 'Avale-Caravane'],
    abilities: [base('ver_morsure', 'Mâchoires', 'morsure', 3.4, 0.7, [d(1.2)], { angle: 60, vfx: 'morsure' }),
      at('ver_plonge', 'Plongée', 'physique', 'saut_attaque', 9, 24, 0.6, [{ t: 'special', id: 'ia_enfouit', n: 1.6 }], { target: 'ennemi', ia: { min: 4, poids: 3 } }),
      tir('ver_crachat', 'Gerbe de gravier', 'physique', 0.9, 16, [d(0.8)], { count: 5, spread: 50, vfx: 'caillou', anim: 'souffle', cd: 7, ia: { min: 3 } })],
    codex: 'Le sable qui ride annonce l\'endroit exact où il surgira. Bougez avant que la ride ne s\'arrête.',
  }),
  scarabee: m({
    name: 'Scarabée charognard', family: 'insecte', model: 'scarabee', ai: 'nuee', speed: 6.4, hp: 0.4, dmg: 0.6, resist: { physique: 26 }, xp: 0.4, height: 0.6, radius: 0.4, zones: ['cendrecarlate'], dungeons: ['tombeau', 'sang_soleil'],
    tp: { groupe: [4, 7] }, rareNames: ['Le Doyen des Bousiers', 'Carapace-d\'Or'],
    abilities: [base('scarabee_mandibule', 'Mandibules', 'morsure', 1.8, 0.4, [d(1)], { angle: 70 }), charge('scarabee_roule', 'Roulé-boulé', 7, 0.6, [d(1.3), pousse(3)], { w: 0.7, speed: 15, cd: 8, ia: { min: 4 } })],
    codex: 'Ils nettoient les morts, et parfois prennent un peu d\'avance. Frappez large.',
  }),
  scarabee_solaire: m({
    name: 'Scarabée-braise', family: 'insecte', model: 'scarabee', tint: 'solaire', ai: 'nuee', speed: 7.2, hp: 0.45, dmg: 1, xp: 0.6, scale: 1.15, height: 0.7, radius: 0.45, zones: ['cendrecarlate'], dungeons: ['sang_soleil', 'tombeau'],
    tp: { groupe: [2, 3], explose: true }, rareNames: ['Petit-Midi', 'La Mèche'],
    abilities: [at('braise_explose', 'Éclatement solaire', 'feu', 'frappe_sol', 4, 2.4, 1.3, [annonce(cercle(3.4), 1.1, [d(2.4, 'feu'), st('brulure')], 'esquive', 'explosion')], { ia: { poids: 1 } }),
      charge('braise_ruee', 'Ruée ardente', 8, 0.5, [d(0.6, 'feu')], { w: 0.7, speed: 17, cd: 6, ia: { min: 5 } })],
    codex: 'Il a avalé un morceau de soleil et cherche quelqu\'un à qui le rendre. Tuez-le loin de vous, ou près des siens.',
  }),
  momie: m({
    name: 'Momie veilleuse', family: 'mort_vivant', model: 'momie', ai: 'brute', speed: 3.6, hp: 1.6, dmg: 1.25, xp: 1.3, resist: { feu: -35, ombre: 30 }, zones: ['cendrecarlate'], dungeons: ['tombeau'],
    tp: { groupe: [1, 3], lourd: true, dormeur: true }, rareNames: ['Le Troisième Vizir', 'Celle-qui-Compte', 'Neb-Hatar'],
    abilities: [base('momie_poing', 'Poing de lin', 'attaque1', 2.5, 0.7, [d(1.1)], { angle: 90 }),
      at('momie_bandelettes', 'Bandelettes', 'ombre', 'jette', 9, 11, 1.3, [annonce(ligne(12, 1.4), 0.9, [d(0.7), { t: 'attire', force: 14 }, st('ralenti', 2)], 'esquive', 'bandelettes')], { ia: { min: 4, poids: 1.6 } }),
      at('momie_malediction', 'Souffle du caveau', 'ombre', 'souffle', 12, 4, 2, [annonce(cone(5.5, 80), 1.15, [d(1.6, 'ombre'), st('plaie_infectee')], 'esquive', 'ombre')])],
    codex: 'Sa malédiction tarit les soins : gardez votre fiole. Le lin sec, lui, prend très bien feu.',
  }),
  embaumeur: m({
    name: 'Embaumeur', family: 'mort_vivant', model: 'momie', tint: 'azur', ai: 'soigneur', speed: 4.6, hp: 0.95, aggro: 18, resist: { feu: -35 }, dungeons: ['tombeau'], zones: ['cendrecarlate'],
    tp: { groupe: [1, 1], distance: [9, 14] }, rareNames: ['Maître Natron', 'Le Couturier'],
    abilities: [soin('embaumeur_onguent', 'Onguent éternel', 'ombre', 1.8, 30), at('embaumeur_releve', 'Second service', 'ombre', 'invoque', 15, 18, 0.5, [{ t: 'special', id: 'ia_releve', n: 1 }], { cast: 2.2, move: 0, target: 'aucune', ia: { role: 'appui' } }),
      tir('embaumeur_scalpel', 'Scalpels', 'physique', 0.8, 18, [d(0.45)], { count: 3, spread: 22, vfx: 'couteau', anim: 'jette' })],
    codex: 'La mort est un contretemps qu\'il facture. Il recoud les siens en plein combat si on lui en laisse le loisir.',
  }),
  golem: m({
    name: 'Golem de grès', family: 'golem', model: 'golem', tint: 'sable', ai: 'brute', speed: 3.4, hp: 1.7, dmg: 1.45, resist: { physique: 25 }, xp: 2, scale: 1.15, height: 2.6, radius: 0.95, zones: ['cendrecarlate'], dungeons: ['sang_soleil', 'faille'],
    tp: { groupe: [1, 1], lourd: true, dormeur: true }, rareNames: ['Colonne Sept', 'Gravillon', 'L\'Inachevé'],
    abilities: [base('golem_poing', 'Poing de pierre', 'attaque1', 3.4, 0.85, [d(1.2), pousse(5)], { angle: 70 }),
      at('golem_seisme', 'Séisme', 'physique', 'frappe_sol', 10, 5, 2.6, [annonce(cercle(4), 1.1, [d(2.2), pousse(6)], 'esquive', 'impact_sol'), annonce(anneau(4, 8), 1.8, [d(1.8)], 'esquive', 'impact_sol')]),
      at('golem_roc', 'Lancer de roc', 'physique', 'jette', 8, 20, 1.2, [sous(2.6, 1.3, [d(1.8), st('etourdi', 0.7)], { vfx: 'rocher' })], { target: 'ennemi', ia: { min: 7 } })],
    codex: 'Le séisme frappe à ses pieds, puis autour. Sortez, et revenez aussitôt dans le cercle déjà éteint.',
  }),
  bandit_sables: m({
    name: 'Pillard des sables', family: 'brigand', model: 'bandit', tint: 'sable', ai: 'assassin', speed: 6.6, hp: 0.95, dmg: 1.15, zones: ['cendrecarlate'],
    tp: { groupe: [2, 4], esquive: 0.35, fuite: 12 }, rareNames: ['Azim Deux-Lames', 'La Vipère d\'Ocre', 'Chacal'],
    abilities: [base('pillard_dague', 'Lames croisées', 'attaque1', 2.4, 0.4, [d(0.8), st('saignement')], { ia: { poids: 2, suite: 'pillard_croix' } }),
      base('pillard_croix', 'Croix de sang', 'attaque2', 2.6, 0.45, [d(1.1)], { angle: 100 }),
      at('pillard_mirage', 'Mirage', 'ombre', 'dash', 10, 14, 1.3, [{ t: 'teleporte', dist: 14, toTarget: true, behind: true, vfx: 'sable' }, annonce(cercle(2.8), 0.7, [d(1.8)], 'esquive', 'griffe')], { target: 'ennemi', ia: { min: 5, poids: 1.6 } }),
      trait('pillard_couteau', 'Couteau de jet', 'jette', 0.55, [d(0.8)], { range: 13, cd: 6, vfx: 'couteau', ia: { min: 6 } })],
    codex: 'S\'il s\'efface dans la chaleur, il est déjà derrière vous. Retournez-vous ou roulez, mais ne restez pas à admirer.',
  }),

  // ═════════════ Givrefer, Mine, Citadelle
  loup_givre: m({
    name: 'Loup de givre', family: 'loup', model: 'loup', tint: 'blanc', ai: 'melee', speed: 7.8, hp: 1, dmg: 1.1, scale: 1.12, height: 1.2, radius: 0.6, aggro: 18, resist: { givre: 50, feu: -20 }, zones: ['givrefer'], dungeons: ['loup_blanc'],
    tp: { groupe: [3, 4], appel: true }, rareNames: ['Neige-Rouge', 'Blanche-Faim', 'Le Doyen du Col'],
    abilities: [base('loupgivre_croc', 'Morsure gelée', 'morsure', 2.5, 0.45, [d(1, 'givre'), st('ralenti', 1.5)], { angle: 70, ecole: 'givre', vfx: 'morsure' }),
      bond('loupgivre_bond', 'Bond de l\'avalanche', 1.9, 0.65, [d(1.6), st('saignement')]),
      at('loupgivre_souffle', 'Haleine blanche', 'givre', 'souffle', 11, 4, 1.5, [annonce(cone(6, 45), 0.9, [d(1.4, 'givre'), st('ralenti', 3)], 'esquive', 'givre')])],
    codex: 'La meute ralentit sa proie, un croc à la fois. Le premier qui hurle doit être le premier qui tombe.',
  }),
  lycan: m({
    name: 'Lycan des cimes', family: 'lycan', model: 'lycan', ai: 'assassin', speed: 7.4, hp: 1.35, dmg: 1.25, xp: 1.4, height: 2.1, radius: 0.6, aggro: 17, zones: ['givrefer'], dungeons: ['loup_blanc'],
    tp: { groupe: [1, 2], esquive: 0.3, rage: 40 }, rareNames: ['Griffe-Pâle', 'Ancien Chasseur', 'Le Fils Cadet'],
    abilities: [base('lycan_griffe', 'Griffes', 'attaque1', 2.7, 0.4, [d(0.8)], { angle: 90, vfx: 'griffe', ia: { poids: 2, suite: 'lycan_griffe2' } }),
      base('lycan_griffe2', 'Revers de griffes', 'attaque2', 2.7, 0.35, [d(0.8)], { angle: 90, vfx: 'griffe', ia: { suite: 'lycan_eventre' } }),
      at('lycan_eventre', 'Éventration', 'sang', 'lourde', 5, 3, 1.4, [annonce(cone(3.4, 60), 0.75, [d(1.7), st('saignement', undefined, 2)], 'esquive', 'griffe')]),
      bond('lycan_bond', 'Bond du prédateur', 2.2, 0.7, [d(1.8), pousse(4)], { cd: 7, ia: { min: 5 } })],
    codex: 'Deux griffes à parer, la troisième à fuir. Blessé, il s\'emporte : ses coups pleuvent plus vite, et sa garde s\'ouvre.',
  }),
  givre_geant: m({
    name: 'Géant de givre', family: 'geant', model: 'givre_geant', ai: 'brute', speed: 4, hp: 2.1, dmg: 1.5, xp: 2.2, scale: 1, height: 3.4, radius: 1.05, resist: { givre: 60, feu: -25 }, zones: ['givrefer'], dungeons: ['givrefer_mine', 'loup_blanc'],
    tp: { groupe: [1, 1], lourd: true }, rareNames: ['Jorrun Barbe-de-Glace', 'Grande Hilde', 'Tonne-Col'],
    abilities: [base('geant_massue', 'Coup de massue', 'attaque1', 4, 0.9, [d(1.2), pousse(6)], { angle: 80 }),
      at('geant_pietine', 'Piétinement', 'givre', 'frappe_sol', 9, 4, 2.2, [annonce(cercle(5), 1.2, [d(2, 'givre'), st('gel', 1)], 'esquive', 'givre')]),
      at('geant_stalactites', 'Rappel des glaces', 'givre', 'rugit', 12, 18, 1.6, [sous(2.2, 1.1, [d(1.4, 'givre')], { vfx: 'glace' }), { t: 'special', id: 'ia_pluie', n: 5 }], { target: 'ennemi', ia: { min: 5 } })],
    codex: 'Il rit, et la montagne lâche ses glaçons. Restez en mouvement pendant l\'averse, puis visez les chevilles.',
  }),
  orc_guerrier: m({
    name: 'Orc Croc-de-Fer', family: 'orc', model: 'orc_guerrier', ai: 'melee', speed: 5.8, hp: 1.4, dmg: 1.3, resist: { physique: 15 }, xp: 1.3, height: 2, radius: 0.6, zones: ['givrefer', 'obsidienne'], dungeons: ['givrefer_mine', 'forge'],
    tp: { groupe: [2, 3], rage: 35, appel: true, lourd: true }, rareNames: ['Grumsh Tranche-Col', 'Azka la Sourde', 'Double-Enclume'],
    abilities: [base('orc_hache', 'Coup de hache', 'attaque1', 2.9, 0.55, [d(1.1)], { ia: { poids: 2 } }),
      charge('orc_charge', 'Charge brutale', 11, 0.8, [d(1.7), st('etourdi', 0.8)], { w: 1.2 }),
      at('orc_tourbillon', 'Tourbillon', 'physique', 'balayage', 12, 3, 2.4, [annonce(cercle(3.6), 0.9, [d(1.2)], 'esquive', 'tournoie'), annonce(cercle(3.6), 1.5, [d(1.2)], 'esquive', 'tournoie')], { ia: { sousVie: 70 } })],
    codex: 'Il aime les discussions courtes. En dessous du tiers de sa vie il voit rouge : tenez bon, il oublie de se protéger.',
  }),
  orc_chaman: m({
    name: 'Chaman Croc-de-Fer', family: 'orc', model: 'orc_chaman', ai: 'soigneur', speed: 5, hp: 1.05, height: 1.9, radius: 0.55, aggro: 18, zones: ['givrefer', 'obsidienne'], dungeons: ['givrefer_mine', 'forge'],
    tp: { groupe: [1, 1], distance: [9, 15] }, rareNames: ['Vieux Tonnerre', 'Mère Orage'],
    abilities: [soin('chaman_esprits', 'Esprits du clan', 'nature', 1.9, 28), at('chaman_ferveur', 'Tambour de guerre', 'sang', 'cri', 15, 14, 0.6, [{ t: 'special', id: 'ia_ferveur', n: 12 }], { cast: 1.3, move: 0, target: 'aucune', ia: { role: 'appui' } }),
      tir('chaman_foudre', 'Éclair', 'foudre', 1, 20, [d(1.2, 'foudre')], { vfx: 'foudre' }),
      at('chaman_orage', 'Trois foudres', 'foudre', 'lance_sort', 12, 17, 0.9, [sous(2.4, 1.1, [d(1.5, 'foudre')], { vfx: 'foudre' }), { t: 'special', id: 'ia_pluie', n: 2 }], { target: 'ennemi' })],
    codex: 'Le tambour excite les siens, les esprits les recousent. C\'est l\'orc du fond qui gagne les batailles.',
  }),
  elementaire_givre: m({
    name: 'Esprit de givre', family: 'elementaire', model: 'elementaire', tint: 'givre', ai: 'mage', speed: 4.8, hp: 1, height: 2, radius: 0.6, aggro: 17, resist: { givre: 80, feu: -40 }, zones: ['givrefer'], dungeons: ['givrefer_mine', 'loup_blanc'],
    tp: { groupe: [1, 2], distance: [8, 14] }, rareNames: ['Bise', 'Premier-Hiver'],
    abilities: [tir('esprit_eclat', 'Éclats de glace', 'givre', 0.9, 17, [d(0.5, 'givre'), st('ralenti', 1.5)], { count: 3, spread: 20, vfx: 'glace' }),
      at('esprit_nova', 'Nova de givre', 'givre', 'incante', 10, 5, 1.7, [annonce(cercle(5), 1.1, [d(1.4, 'givre'), st('gel', 1.2)], 'esquive', 'givre')], { ia: { role: 'repli' } }),
      at('esprit_verglas', 'Verglas', 'givre', 'lance_sort', 12, 16, 0.8, [sous(3.2, 1, [d(0.5, 'givre'), st('ralenti', 2)], { dur: 6, tick: 1, vfx: 'givre' })], { target: 'ennemi' })],
    codex: 'Une bourrasque qui a pris goût à la rancune. Approchez pour le frapper, sortez dès qu\'il se contracte.',
  }),

  // ═════════════ Obsidienne, Forge, Trône
  chevalier_demon: m({
    name: 'Chevalier de braise', family: 'demon', model: 'chevalier_demon', ai: 'brute', speed: 5.2, hp: 1.8, dmg: 1.45, xp: 2, height: 2.2, radius: 0.7, resist: { physique: 20, feu: 40, sacre: -20 }, zones: ['obsidienne'], dungeons: ['forge', 'trone', 'faille'],
    tp: { groupe: [1, 2], lourd: true, garde: true }, rareNames: ['Sire Malecendre', 'Dame Fournaise', 'L\'Adoubé du Gouffre'],
    abilities: [base('demon_taille', 'Taille ardente', 'attaque1', 3.2, 0.6, [d(1, 'feu')], { ecole: 'feu', ia: { poids: 2, suite: 'demon_fendoir' } }),
      at('demon_fendoir', 'Fendoir', 'feu', 'lourde', 6, 4, 1.7, [annonce(ligne(7, 2), 0.9, [d(1.9, 'feu'), st('brulure')], 'esquive', 'fissure')]),
      charge('demon_charge', 'Galop de cendres', 12, 0.85, [d(1.8, 'feu'), pousse(8)], { w: 1.3, speed: 21 }),
      at('demon_cercle', 'Serment brûlant', 'feu', 'cri', 14, 7, 2, [annonce(anneau(3, 8), 1.4, [d(2, 'feu'), st('brulure', undefined, 2)], 'esquive', 'feu')], { ia: { sousVie: 60 } })],
    codex: 'Il combat selon des règles oubliées : après la taille vient le fendoir, toujours. Quand il jure, courez vers lui.',
  }),
  imp_braise: m({
    name: 'Diablotin de braise', family: 'demon', model: 'imp', tint: 'braise', ai: 'distance', speed: 6.8, hp: 0.7, dmg: 1.05, height: 1.2, radius: 0.38, aggro: 18, resist: { feu: 40 }, zones: ['obsidienne'], dungeons: ['forge', 'trone'],
    tp: { groupe: [3, 4], distance: [7, 12] }, rareNames: ['Crépite', 'Étincelle Troisième'],
    abilities: [tir('impbraise_boule', 'Boule de lave', 'feu', 0.7, 14, [d(0.9, 'feu'), st('brulure')], { arc: true, explode: cercle(1.5), vfx: 'lave' }),
      at('impbraise_saut', 'Pouf brûlant', 'feu', 'dash', 7, 5, 0.3, [annonce(cercle(2.2), 0.7, [d(1.1, 'feu')], 'esquive', 'explosion'), { t: 'teleporte', dist: 9, vfx: 'feu' }], { ia: { role: 'repli' } })],
    codex: 'Comme son cousin des prés, en plus chaud. Il laisse toujours un petit souvenir à l\'endroit qu\'il quitte.',
  }),
  elementaire: m({
    name: 'Élémentaire de magma', family: 'elementaire', model: 'elementaire', tint: 'braise', ai: 'mage', speed: 4.4, hp: 1.35, dmg: 1.2, xp: 1.3, height: 2.1, radius: 0.65, aggro: 17, resist: { feu: 40, givre: -40 }, zones: ['obsidienne'], dungeons: ['forge', 'trone', 'faille'],
    tp: { groupe: [1, 2], distance: [7, 13] }, rareNames: ['Cœur-de-Forge', 'La Coulée'],
    abilities: [tir('magma_trait', 'Trait de magma', 'feu', 1.1, 13, [d(0.85, 'feu'), st('brulure')], { explode: cercle(1.8), vfx: 'lave' }),
      at('magma_geyser', 'Geysers', 'feu', 'frappe_sol', 11, 17, 1.3, [sous(2.4, 1.1, [d(1.7, 'feu')], { vfx: 'lave' }), { t: 'special', id: 'ia_pluie', n: 4 }], { target: 'ennemi' }),
      at('magma_flaque', 'Flaque de lave', 'feu', 'lance_sort', 12, 15, 0.8, [sous(3, 1, [d(0.7, 'feu')], { dur: 7, tick: 1, vfx: 'lave' })], { target: 'ennemi' })],
    codex: 'Il pense comme un volcan : longtemps rien, puis beaucoup. Le givre le fendille.',
  }),
  salamandre_lave: m({
    name: 'Salamandre de lave', family: 'reptile', model: 'salamandre', tint: 'braise', ai: 'melee', speed: 6.2, hp: 1.4, dmg: 1.2, xp: 1.2, scale: 1.2, height: 1.1, radius: 0.8, resist: { feu: 40, givre: -30 }, zones: ['obsidienne'], dungeons: ['forge', 'trone'],
    tp: { groupe: [1, 3] }, rareNames: ['Langue-de-Feu', 'Dort-sur-Braise'],
    abilities: [base('lave_morsure', 'Morsure ardente', 'morsure', 2.8, 0.5, [d(1, 'feu'), st('brulure')], { angle: 60, ecole: 'feu', vfx: 'morsure' }),
      at('lave_souffle', 'Souffle de fournaise', 'feu', 'souffle', 9, 5.5, 2, [annonce(cone(7.5, 50), 1.1, [d(1.9, 'feu'), st('brulure', undefined, 2)], 'esquive', 'souffle_feu')]),
      at('lave_queue', 'Coup de queue', 'physique', 'queue', 7, 2.6, 1.3, [annonce(cercle(3.4), 0.75, [d(1.2), pousse(7)], 'esquive', 'tournoie')])],
    codex: 'Sa gorge rougit avant le souffle. C\'est joli, et c\'est le moment de ne plus être devant.',
  }),
  cultiste_braise: m({
    name: 'Prêcheur de la Braise', family: 'culte', model: 'cultiste', tint: 'sang', ai: 'soigneur', speed: 5.2, hp: 1, dmg: 1.1, aggro: 18, zones: ['obsidienne'], dungeons: ['trone', 'forge'],
    tp: { groupe: [1, 2], distance: [9, 14], appel: true }, rareNames: ['Père Escarbille', 'La Dernière Bougie'],
    abilities: [soin('precheur_offrande', 'Offrande de sang', 'sang', 1.7, 30), tir('precheur_flamme', 'Langue de flamme', 'feu', 0.9, 16, [d(1.1, 'feu')], { vfx: 'feu' }),
      at('precheur_ferveur', 'Sermon ardent', 'sang', 'cri', 15, 14, 0.6, [{ t: 'special', id: 'ia_ferveur', n: 12 }], { cast: 1.4, move: 0, target: 'aucune', ia: { role: 'appui' } }),
      at('precheur_bucher', 'Bûcher', 'feu', 'incante', 12, 16, 0.9, [sous(3.4, 1.4, [d(2, 'feu'), st('brulure', undefined, 2)], { vfx: 'feu' })], { target: 'ennemi' })],
    codex: 'Il promet la chaleur éternelle et tient parole. Interrompez ses sermons : personne ne vous en voudra.',
  }),
  golem_obsidienne: m({
    name: 'Golem d\'obsidienne', family: 'golem', model: 'golem', tint: 'obsidienne', ai: 'brute', speed: 3.6, hp: 1.9, dmg: 1.6, xp: 2.3, scale: 1.25, height: 2.8, radius: 1.05, resist: { physique: 25, feu: 40 }, zones: ['obsidienne'], dungeons: ['forge', 'trone'],
    tp: { groupe: [1, 1], lourd: true }, rareNames: ['Éclat-Noir', 'Septième Enclume', 'Le Silencieux'],
    abilities: [base('obsidienne_poing', 'Poing tranchant', 'attaque1', 3.6, 0.85, [d(1.1), st('saignement')], { angle: 80 }),
      at('obsidienne_eclats', 'Éclatement', 'physique', 'cri', 9, 12, 1.8, [{ t: 'projectile', speed: 15, radius: 0.4, range: 16, count: 10, spread: 324, delay: 1, vfx: 'obsidienne', effects: [d(1.1), st('saignement')] }, annonce(cercle(3), 1, [d(1.6)], 'esquive', 'impact_sol')]),
      at('obsidienne_faille', 'Faille ouverte', 'feu', 'frappe_sol', 10, 12, 2.2, [annonce(ligne(14, 2.6), 1.2, [d(2.4, 'feu'), st('brulure', undefined, 2)], 'esquive', 'fissure')], { ia: { min: 3 } })],
    codex: 'Taillé dans une nuit solidifiée. Les éclats partent en étoile : visez l\'espace entre deux branches.',
  }),
  mimic: m({
    name: 'Mimique', family: 'demon', model: 'mimic', ai: 'brute', speed: 5.6, hp: 2, dmg: 1.4, xp: 3, height: 1.2, radius: 0.7, aggro: 3.5, loot: 'tresor',
    dungeons: ['cuivre_creux', 'crypte', 'ambre_noir', 'racines', 'galeries', 'temple', 'sang_soleil', 'tombeau', 'givrefer_mine', 'loup_blanc', 'forge', 'trone', 'faille'],
    tp: { groupe: [1, 1], lourd: true, dormeur: true }, rareNames: ['Coffre-Fort', 'La Bonne Affaire', 'Héritage'],
    abilities: [base('mimic_claque', 'Claquement', 'morsure', 2.6, 0.5, [d(1.2)], { angle: 70, vfx: 'morsure', ia: { poids: 2 } }),
      at('mimic_langue', 'Langue râpeuse', 'physique', 'jette', 8, 9, 1.3, [annonce(ligne(10, 1.3), 0.8, [d(0.8), { t: 'attire', force: 16 }], 'esquive', 'langue')], { ia: { min: 3.5 } }),
      at('mimic_pieces', 'Mitraille de pièces', 'physique', 'souffle', 11, 9, 1.7, [annonce(cone(9, 60), 1, [d(1.6)], 'esquive', 'pieces')])],
    codex: 'Un coffre bien placé, une serrure facile, un léger filet de bave. Frappez avant d\'ouvrir.',
  }),
};

/** Le convoi des caravanes attaquées : dans le camp du héros, sans butin. */
Object.assign(BRUTES, {
  caravanier: m({ name: 'Caravanier', family: 'convoi', model: 'bandit', tint: 'azur', ai: 'familier', hp: 3, dmg: 0.8, xp: 0, loot: 'aucun',
    abilities: [base('caravanier_baton', 'Coup de bâton', 'attaque1', 2.5, 0.5, [d(1)])], codex: 'Il a tout misé sur cette route. Il préférerait vous compter parmi ses actifs.' }),
  compagnon_route: m({ name: 'Voyageur', family: 'convoi', model: 'bandit', tint: 'azur', ai: 'melee', hp: 4, dmg: 0.9, xp: 0, loot: 'aucun',
    abilities: [base('route_coup', 'Coup franc', 'attaque1', 2.6, 0.5, [d(1)]), base('route_revers', 'Revers', 'attaque2', 2.6, 0.6, [d(1.2)])], codex: 'Pèlerins, colporteurs, chasseurs : ils partagent le pain, la route et les coups.' }),
  chariot: m({ name: 'Chariot de la caravane', family: 'convoi', model: 'mimic', ai: 'brute', hp: 8, speed: 0, dmg: 0, xp: 0, loot: 'aucun', radius: 1.4, height: 2, inerte: true, decor: 'village/Prop_Wagon', abilities: [],
    codex: 'Étoffes, sel et un perroquet. Surtout le perroquet.' }),
});

export const MONSTERS: Record<string, Monstre> = Object.fromEntries(Object.entries(BRUTES).map(([id, f]) => [id, { id, ...f }]));

/** Champion errant de chaque zone : un rare toujours présent, au nom et aux affixes fixes. Les noms répondent aux lieux de la carte. */
export const CHAMPIONS: Record<ZoneId, { def: string; name: string; affixes: string[] }> = {
  hautebrise: { def: 'loup', name: 'Vieux-Croc', affixes: ['vengeur', 'bastion'] },
  valdore: { def: 'bandit', name: 'Hugon, dit le Sanglier-Roi', affixes: ['bastion', 'foudroyant'] },
  ambrelune: { def: 'treant', name: 'Le Cerf-Lige', affixes: ['epineux', 'regenerant'] },
  fangebrume: { def: 'salamandre', name: 'La Mère-Crapaude', affixes: ['vortex', 'volatil'] },
  cendrecarlate: { def: 'ver', name: 'Le Ver-Roi', affixes: ['ardent', 'geolier'] },
  givrefer: { def: 'givre_geant', name: 'Bolvar Mange-Tempête', affixes: ['givrant', 'vortex'] },
  obsidienne: { def: 'chevalier_demon', name: 'Le Quarantième', affixes: ['ardent', 'arcanique'] },
};
/** Bandes des embuscades et des invasions : [troupe, meneur]. */
export const TROUPES: Record<ZoneId, { embuscade: [string[], string]; invasion: [string[], string]; meteore: string }> = {
  hautebrise: { embuscade: [['bandit', 'bandit', 'bandit_arbaletrier'], 'bandit'], invasion: [['puglin', 'puglin', 'puglin_mineur', 'puglin_soigneur'], 'puglin_mineur'], meteore: 'elementaire' },
  valdore: { embuscade: [['bandit', 'bandit', 'bandit_arbaletrier'], 'bandit'], invasion: [['squelette', 'squelette', 'zombie', 'squelette_mage'], 'squelette_guerrier'], meteore: 'elementaire' },
  ambrelune: { embuscade: [['loup_ombre', 'loup_ombre', 'loup_ombre'], 'loup_ombre'], invasion: [['araignee_petite', 'araignee', 'araignee_petite', 'araignee'], 'veuve_ambre'], meteore: 'elementaire' },
  fangebrume: { embuscade: [['naga', 'naga', 'naga_oracle'], 'naga'], invasion: [['zombie_noye', 'zombie_noye', 'squelette', 'feu_follet'], 'slime_vase'], meteore: 'elementaire' },
  cendrecarlate: { embuscade: [['bandit_sables', 'bandit_sables', 'bandit_sables'], 'bandit_sables'], invasion: [['scarabee', 'scarabee', 'scarabee_solaire', 'momie', 'embaumeur'], 'momie'], meteore: 'elementaire' },
  givrefer: { embuscade: [['loup_givre', 'loup_givre', 'lycan'], 'lycan'], invasion: [['orc_guerrier', 'orc_guerrier', 'orc_chaman', 'loup_givre'], 'orc_guerrier'], meteore: 'elementaire_givre' },
  obsidienne: { embuscade: [['imp_braise', 'imp_braise', 'salamandre_lave'], 'chevalier_demon'], invasion: [['imp_braise', 'salamandre_lave', 'cultiste_braise', 'imp_braise'], 'chevalier_demon'], meteore: 'elementaire' },
};

/** Monstres ordinaires d'un lieu : sert de secours quand une donnée de monde ou de donjon cite un identifiant inconnu. */
const parLieu = (cle: 'zones' | 'dungeons') => {
  const r: Record<string, string[]> = {};
  for (const x of Object.values(MONSTERS)) for (const l of x[cle] ?? []) if (!x.tp.voleur && x.id !== 'mimic') (r[l] ??= []).push(x.id);
  return r;
};
export const PAR_ZONE = parLieu('zones') as Record<ZoneId, string[]>;
export const PAR_DONJON = parLieu('dungeons') as Record<DungeonId, string[]>;
