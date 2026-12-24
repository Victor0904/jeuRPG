// Textes propres aux écrans : présentation des classes et des peuples, noms proposés, astuces de chargement.
import type { Creation } from '../../sim/progress';
import type { ClassId, DungeonId, RaceId, Sex, ZoneId } from '../../sim/types';

/** le premier héros montré à la création */
export const DEPART: Creation = { name: '', cls: 'guerrier', race: 'humain', sex: 'f', look: { skin: 1, hair: 1, hairColor: '#a8632e', eyes: '#3f7a4a', beard: 0 } };

export interface Presentation {
  /** au féminin quand il diffère */ f?: string; lore: string; jeu: [string, string, string];
  /** 1 facile, 2 moyenne, 3 exigeante */ difficulte: 1 | 2 | 3; portee: 'Contact' | 'Distance' | 'Mixte'; role: string;
  /** de 1 à 5 */ notes: { Attaque: number; Défense: number; Soutien: number; Mobilité: number };
  /** ce que fait la ressource, en une phrase */ ressource: string; ressource2?: string; decor: ZoneId;
  /** tenue et armes montrées en « tenue de maître » */ maitre: { tissu: string; teinte: [string, string]; cape?: string; arme: string; gauche?: string };
}
export const PRESENTATION: Record<ClassId, Presentation> = {
  guerrier: {
    f: 'Guerrière', difficulte: 1, portee: 'Contact', role: 'Mêlée, protection', decor: 'hautebrise', notes: { Attaque: 4, Défense: 5, Soutien: 1, Mobilité: 3 },
    lore: 'Les compagnies des Marches ne tiennent plus une route depuis trente ans, mais on y apprend encore à tenir debout. Vous avez gardé le bouclier de la vôtre, et la mauvaise habitude d’avancer quand les autres reculent.',
    jeu: ['Restez collé à l’ennemi : chaque coup nourrit votre Rage.', 'Maintenez l’attaque lourde pour lever le bouclier et parer.', 'Ouvrez des plaies, puis dépensez tout quand la cible faiblit.'],
    ressource: 'Monte en frappant et en encaissant, retombe hors du combat.', maitre: { tissu: 'plaques_c', teinte: ['#8c2f25', '#c9963f'], cape: 'cape_b', arme: 'epee_4', gauche: 'bouclier_4' },
  },
  voleur: {
    f: 'Voleuse', difficulte: 2, portee: 'Contact', role: 'Mêlée, embuscade', decor: 'ambrelune', notes: { Attaque: 5, Défense: 2, Soutien: 1, Mobilité: 5 },
    lore: 'À Hautebrise, on appelle « ramoneurs » ceux qui entrent par les toits. Vous n’avez jamais nettoyé une cheminée de votre vie. Un soir, l’une d’elles menait chez un archiviste, et il vous a tendu une tasse au lieu de crier.',
    jeu: ['Les coups rapides donnent des points de combo.', 'Un coup de grâce les dépense : plus il y en a, plus il fait mal.', 'Frappez dans le dos, disparaissez dans la suie, recommencez.'],
    ressource: 'Revient vite et toute seule : on n’attend jamais longtemps.', ressource2: 'Gagné coup après coup, dépensé d’un seul.', maitre: { tissu: 'cuir_c', teinte: ['#3a2f3e', '#c9a94a'], cape: 'cape_c', arme: 'dague_4', gauche: 'dague_4' },
  },
  magicien: {
    f: 'Magicienne', difficulte: 2, portee: 'Distance', role: 'Tir, contrôle', decor: 'givrefer', notes: { Attaque: 5, Défense: 1, Soutien: 2, Mobilité: 3 },
    lore: 'Le collège de Hautebrise a brûlé, puis gelé, dans la même matinée. L’enquête a conclu à un accident. Vous n’avez pas démenti, et vous êtes parti avant que quelqu’un ne compte les brandons.',
    jeu: ['Alternez les écoles : changer de feu à givre ou à arcane renforce vos dégâts.', 'Cinq Transis gèlent une cible, trois Brûlures l’achèvent.', 'Gardez vos distances. Le saut d’éther est votre porte de sortie.'],
    ressource: 'Une grande réserve qui se recharge lentement.', maitre: { tissu: 'tissu_c', teinte: ['#2f4f7a', '#d8b45c'], cape: 'cape_a', arme: 'baton_4' },
  },
  demoniste: {
    difficulte: 3, portee: 'Distance', role: 'Malédictions, familier', decor: 'obsidienne', notes: { Attaque: 5, Défense: 3, Soutien: 1, Mobilité: 1 },
    lore: 'Un contrat de trois pages, une clause en bas de la dernière. Vous l’aviez lue, vous. C’est l’autre signataire qui n’avait pas lu la vôtre. Depuis, il porte vos bagages.',
    jeu: ['Semez la Lèpre : elle travaille pendant que vous esquivez.', 'Le Trait de fiel arrache un éclat d’âme à toute cible lépreuse.', 'Tassez trois éclats dans une Comète, et laissez un pacte encaisser à votre place.'],
    ressource: 'Une grande réserve, que l’on peut refaire en payant de son sang.', ressource2: 'Arrachés aux cibles atteintes de Lèpre.', maitre: { tissu: 'tissu_c', teinte: ['#3b2450', '#8cc152'], cape: 'cape_c', arme: 'baton_leg' },
  },
  pretre: {
    f: 'Prêtresse', difficulte: 2, portee: 'Mixte', role: 'Soins, châtiment', decor: 'valdore', notes: { Attaque: 3, Défense: 3, Soutien: 5, Mobilité: 2 },
    lore: 'Chaque automne, votre ordre envoyait quelqu’un donner son nom à une lanterne. Cette année, c’était votre tour. Vous avez pris la route avec le livre, mais sans vous arrêter à l’autel.',
    jeu: ['Chaque semonce allume une Ferveur.', 'Le Verdict les dépense toutes : il frappe fort et vous soigne d’autant.', 'Tenez le terrain : vos dalles bénies brûlent l’ennemi et referment vos plaies.'],
    ressource: 'Une grande réserve qui se recharge lentement.', ressource2: 'Allumée par vos prières offensives, dépensée par le Verdict de l’aube.', maitre: { tissu: 'tissu_b', teinte: ['#e4dcc6', '#c9963f'], cape: 'cape_a', arme: 'masse_4', gauche: 'livre_3' },
  },
  sylvarque: {
    difficulte: 1, portee: 'Distance', role: 'Tir, meute', decor: 'ambrelune', notes: { Attaque: 4, Défense: 3, Soutien: 2, Mobilité: 4 },
    lore: 'Le bois d’Ambrelune ne chasse pas, il prête. À vous, il a prêté un arc taillé dans une branche encore vivante, et un loup que personne d’autre ne voit tant qu’il ne mord pas.',
    jeu: ['Le Trait du faucon désigne la Proie : votre loup ne la lâche plus.', 'Reculez d’un bond, et laissez des ronces là où vous étiez.', 'La Volée à bout portant plante ses sept flèches dans la même cible.'],
    ressource: 'Revient d’elle-même, sans jamais s’arrêter.', maitre: { tissu: 'mailles_c', teinte: ['#46602f', '#b98a45'], cape: 'cape_c', arme: 'arc_4' },
  },
  forgerune: {
    difficulte: 3, portee: 'Contact', role: 'Mêlée lourde, runes', decor: 'obsidienne', notes: { Attaque: 5, Défense: 4, Soutien: 2, Mobilité: 1 },
    lore: 'Les forgerunes gravent des mots dans le métal pour qu’il s’en souvienne. Un jour, vous avez manqué d’enclume et utilisé votre propre plastron. Le mot a pris. Depuis, vous avez chaud en hiver.',
    jeu: ['Chaque coup de marteau fait monter la Chaleur, et la Chaleur fait monter vos dégâts.', 'Au bord de la Surchauffe, trempez : un mur de vapeur balaie l’ennemi et vous soigne.', 'Tenez votre place : la Rune d’ancrage protège qui reste dedans.'],
    ressource: 'Monte sans cesse. Trop haut, elle vous brûle : c’est là que l’on frappe le plus fort.', maitre: { tissu: 'mailles_b', teinte: ['#5a3524', '#e0662a'], arme: 'marteau2m_4' },
  },
  chronolame: {
    difficulte: 3, portee: 'Contact', role: 'Mêlée, contretemps', decor: 'cendrecarlate', notes: { Attaque: 4, Défense: 2, Soutien: 2, Mobilité: 5 },
    lore: 'Dans les ruines de Cendrécarlate, une horloge à eau coule vers le haut. Vous y avez bu. Depuis, il vous arrive de saigner avant le coup, et l’ennemi de tomber bien après.',
    jeu: ['Vos entailles frappent deux fois : maintenant, puis plus tard.', 'Rappel vous ramène trois secondes en arrière et rend une bonne part de la vie perdue.', 'Figez une cible en Stase, frappez : tout retombe d’un seul coup.'],
    ressource: 'Reviennent avec le temps et quand on tranche en se déplaçant.', maitre: { tissu: 'cuir_b', teinte: ['#2f6a5c', '#d9c49a'], cape: 'cape_b', arme: 'lance_4' },
  },
};
export const DIFFICULTE = ['', 'Accessible', 'Demande du doigté', 'Exigeante'];
export const nomClasse = (c: ClassId, s: Sex, nom: string) => (s === 'f' ? PRESENTATION[c].f ?? nom : nom);

export const RACES: Record<RaceId, { nom: Record<Sex, string>; lore: string }> = {
  humain: { nom: { f: 'Humaine', m: 'Humain' }, lore: 'Ils ont tracé les routes, planté les bornes, et oublié où menait la moitié. On les trouve partout où il y a un toit, une soupe et une dispute.' },
  elfe: { nom: { f: 'Elfe', m: 'Elfe' }, lore: 'Leur mémoire est longue et leurs rancunes le sont davantage. Ceux d’Ambrelune parlent aux arbres ; ceux des Dunes, surtout aux dragons.' },
  orque: { nom: { f: 'Orque', m: 'Orque' }, lore: 'Venus des Cimes avec leurs forges sur le dos. Un orque vous offre à boire avant de vous dire non, et tient toujours les deux promesses.' },
};
const NOMS: Record<RaceId, Record<Sex, string>> = {
  humain: { f: 'Maëlis Aveline Isolde Garance Brunehaut Ombline Solène Tiphaine Aliénor Héloïse Mahaut Oriane', m: 'Aubin Gauvain Thibault Renaud Edern Foulques Lancelin Baudouin Corentin Hugon Amaury Séverin' },
  elfe: { f: 'Ysendre Liriel Aëlys Néréa Sylvaine Filianne Évaëlle Thaïs Mélisande Aurélune Ilyane Célorée', m: 'Aelorn Fenlis Ilvarin Thalion Oriel Caelen Lysandre Elwin Sorrel Valerian Naïs Corvael' },
  orque: { f: 'Grisna Brakka Ulfrun Morga Tharka Hildra Rogna Sverra Oldra Karsha Dagrun Brunna', m: 'Gromak Torvald Urzog Hroth Kragnar Borgrim Skarn Dravok Ulgar Mognar Rurik Varg' },
};
export const nomAuHasard = (r: RaceId, s: Sex, sauf = '') => { const l = NOMS[r][s].split(' ').filter((n) => n !== sauf); return l[Math.floor(Math.random() * l.length)]; };
/** Nom de héros : 2 à 16 signes, lettres et accents, trait d'union, apostrophe ou espace entre deux lettres. Renvoie la raison du refus, ou null. */
export function refusNom(n: string): string | null {
  const t = n.trim(); if (t.length < 2) return 'Il faut au moins deux lettres.'; if (t.length > 16) return 'Seize lettres au plus.';
  return /^\p{L}+(?:[ '’-]\p{L}+)*$/u.test(t) ? null : 'Des lettres seulement, avec au besoin un trait d’union, une apostrophe ou une espace.';
}

/** Astuces de chargement ; lieu : montrée de préférence en y entrant. {cmd} devient la touche du joueur. */
export const ASTUCES: { texte: string; lieu?: ZoneId | DungeonId }[] = [
  { texte: 'Une roulade juste avant l’impact est une esquive parfaite : le temps ralentit et vos coups font 20 % de dégâts en plus pendant quatre secondes.' },
  { texte: 'La jauge d’ambre sous la vie d’un boss est sa Rupture. Pleine, il s’effondre six secondes et subit 60 % de dégâts en plus.' },
  { texte: 'Un contour de laiton annonce un coup que l’on peut parer. Un contour de braise, un coup à éviter. Il n’y en a pas d’autre sorte.' },
  { texte: 'On peut vaincre un boss bien plus fort que soi : aucun de ses grands coups n’est inévitable. Le codex garde la trace de votre plus bel écart.' },
  { texte: 'Les rares et les Ultras se font désirer, mais jamais pour toujours : chaque rencontre ordinaire augmente un peu la chance de la suivante.' },
  { texte: 'Après soixante objets sans légendaire, la chance monte. Au cent soixantième, c’est une certitude.' },
  { texte: 'Dans une salle d’énigme, comptez les flammes à côté de chaque levier : une, puis deux, puis trois. C’est l’ordre.' },
  { texte: 'Vos points de talent se reprennent gratuitement en ville. Essayez tout, gardez ce qui vous amuse.' },
  { texte: 'La transmogrification change l’apparence, jamais les chiffres. On peut être redoutable et élégant.' },
  { texte: 'Interrompre une incantation remplit la Rupture. Les coups lourds et les arts d’arme sont faits pour cela.' },
  { texte: 'Deux objets d’un même ensemble donnent un premier bonus, quatre en donnent un second. L’infobulle dit combien vous en portez.' },
  { texte: 'Se verrouiller sur un ennemi aide en duel. Contre une bande, mieux vaut garder la vue libre.' },
  { texte: 'La foudre tombe pour de vrai pendant l’orage. Évitez les crêtes, ou attirez-y quelqu’un.' },
  { texte: 'Les barils des puglins explosent. Attirez-y leur contremaître : il ne regarde jamais où il met les pieds.', lieu: 'cuivre_creux' },
  { texte: 'Le Sire Ossevain salue avant son plus beau coup. Parez-le, et il se retourne contre lui.', lieu: 'crypte' },
  { texte: 'Chaque œuf écrasé avant d’éclore affaiblit la reine d’Ambre-Noir. Chaque œuf oublié lui donne deux filles.', lieu: 'ambre_noir' },
  { texte: 'La racine qui vous poursuit ne regarde pas où elle va. Faites-la passer sous le Vieux-Sylvain.', lieu: 'racines' },
  { texte: 'Quand la marée monte dans les Galeries, chaque mur d’eau a sa brèche, marquée en bleu.', lieu: 'galeries' },
  { texte: 'Face à la Grande Marée, aucune roulade ne suffit : rejoignez une bulle d’air.', lieu: 'temple' },
  { texte: 'Quand Kharzul appelle le soleil, l’ombre d’un obélisque sauve la vie. Pendant l’éclipse, c’est l’inverse.', lieu: 'sang_soleil' },
  { texte: 'Quand le Roi-Scarabée se cache, frappez le sarcophage qui tremble. Les autres sont habités.', lieu: 'tombeau' },
  { texte: 'À huit cumuls de froid, on gèle. Un brasero les efface tous, à condition d’en garder un allumé.', lieu: 'givrefer_mine' },
  { texte: 'Le Loup Blanc hurle pour appeler les siens. Vous avez moins de deux secondes pour le faire taire.', lieu: 'loup_blanc' },
  { texte: 'Attirez la lame à blanc de Vulkhar dans un bassin, puis sortez-en : la trempe la brise.', lieu: 'forge' },
  { texte: 'Trois harpons peuvent ramener Ignaroth au sol. Ignaroth ne garde pas le Trône : il s’y réchauffe.', lieu: 'trone' },
  { texte: 'Une faille change à chaque visite. Plus le palier est haut, plus les rares y sont nombreux.', lieu: 'faille' },
  { texte: 'Chaque contrée a son champion, toujours rare, toujours au même endroit. En Valdoré, on l’appelle le Sanglier-Roi.', lieu: 'valdore' },
  { texte: 'Marchez doucement dans le bois d’Ambrelune. Les racines écoutent, et elles répètent.', lieu: 'ambrelune' },
  { texte: 'En eau profonde, on nage mais on ne se bat plus. À Fangebrume, restez sur les pontons.', lieu: 'fangebrume' },
  { texte: 'Une caravane attaquée apparaît sur la carte. Arrivez à temps, les marchands ont bonne mémoire.', lieu: 'cendrecarlate' },
  { texte: 'Par nuit claire, une aurore se lève parfois sur les Cimes. Elle ne sert à rien. Regardez-la.', lieu: 'givrefer' },
  { texte: 'À Dernier-Feu, Eudes connaît la route du Trône. Il la raconte à qui lui offre à boire.', lieu: 'obsidienne' },
  { texte: 'Le Levant est le coin le plus calme de Hautebrise. Un vieil allumeur y passe tous les matins.', lieu: 'hautebrise' },
];

export const LIEUX: Partial<Record<ZoneId | DungeonId, string>> = {
  hautebrise: 'La ville que le vent réveille', valdore: 'Le pays des moulins', ambrelune: 'Le bois qui se souvient', fangebrume: 'Là où l’eau garde tout', cendrecarlate: 'Le royaume aux quatre cents noms', givrefer: 'Là où l’on sert à boire pour deux', obsidienne: 'La terre qui tremble en dormant',
  cuivre_creux: 'Mine puglin', crypte: 'Dernière garde d’Ossevain', ambre_noir: 'Nid de Tissombre', racines: 'Cœur du Vieux-Sylvain', galeries: 'Royaume de Goulbrak', temple: 'Prière de Nymvara', sang_soleil: 'Carrière de Kharzul', tombeau: 'Comptes d’Amenkhar', givrefer_mine: 'Sommeil d’Ymirok', loup_blanc: 'Serment de Fenrath', forge: 'Armure de Vulkhar', trone: 'Lit d’Ignaroth', faille: 'Entre deux étoiles',
};

/** Les sept lanternes de l'épilogue, dans l'ordre où on les a rallumées. */
export const LANTERNES: { lanterne: string; nom: string; dit: string }[] = [
  { lanterne: 'Lanterne des Moissons', nom: 'Ossevain', dit: 'Il a tenu la porte trois cents ans. On l’a refermée derrière lui, doucement.' },
  { lanterne: 'Lanterne des Feuilles Mortes', nom: 'Sylvain', dit: 'Au printemps, le bois a appelé tous ses enfants par leur prénom.' },
  { lanterne: 'Lanterne des Noyés', nom: 'Nymvara', dit: 'La mer est redescendue. Elle a laissé des coquillages dans la chapelle.' },
  { lanterne: 'Lanterne du Zénith', nom: 'Les quatre cents', dit: 'On les lit à voix haute, chaque été. Il faut presque la journée.' },
  { lanterne: 'Lanterne de l’Aurore', nom: 'Fenrath et Sigrune', dit: 'Le soir, Sigrune sert à boire pour deux. Maintenant, elle sait pour qui.' },
  { lanterne: 'Lanterne des Cendres Tièdes', nom: 'Vulkhar', dit: 'Braisine a accroché son marteau au mur. Elle le décroche quand personne ne regarde.' },
  { lanterne: 'Lanterne du Levant', nom: 'Perrin Lanterneau', dit: 'Il a une place chez Odeline, près du feu. Il y vient tous les soirs.' },
];
export const EPILOGUE = [
  'Le dragon a cessé de trembler. Il dort, comme dort un vieil animal qui n’a plus froid.',
  'Dans les Marches, on n’envoie plus personne donner son nom aux flammes. On va les voir le soir, en famille, et on leur dit ceux que l’on aime.',
  'Il paraît que cela suffit. Il paraît que cela aurait toujours suffi.',
];
