// Quêtes : la chaîne principale en six chapitres et les quêtes secondaires. Données pures ; le moteur est dans src/sim/quests.ts.
//
// L'histoire. Six Veilleurs ont donné leur nom à six lanternes : la flamme tient le dragon endormi, mais elle mange le nom, et le
// monde oublie celui qui l'a offert. Trois siècles plus tard il ne reste des Veilleurs que le devoir, sans la raison. Les flammes
// baissent, Ignaroth a froid, il s'éveille. Perrin, l'allumeur, est le septième : il s'oublie lui-même. On apprendra qu'une flamme
// peut vivre d'un nom que l'on dit, au lieu d'un nom que l'on perd.
import type { Rarity, Slot, ZoneId } from '../sim/types';
export { PNJ_QUETES, type PnjQuete } from './pnj.quetes';

/** Tous les lieux (at, from, to) sont des identifiants de Poi (tools/monde/plan.ts). s = étape : une étape s'ouvre quand la précédente est finie. */
export type Objective = { label: string; s?: number } & (
  | { k: 'tuer'; ids: string[]; n: number; at?: string; zone?: ZoneId; name?: string }              // dans la zone, ou près du lieu ; name : champion
  | { k: 'collecter'; ids: string[]; n: number; pct: number; item: string; zone?: ZoneId }           // sur les monstres
  | { k: 'ramasser'; at: string; n: number; item: string; icon: string; r?: number }                 // au sol, en marchant dessus
  | { k: 'aller'; at: string }
  | { k: 'toucher'; at: string; as?: 'oeuf'; say?: string; survol?: true }                           // interaction sur place ; say : ce que l'on découvre ; survol : le dragon passe
  | { k: 'parler'; npc: string; text: string }
  | { k: 'boss'; id: string; n?: number; heroic?: boolean }                                          // id '*' : n'importe lequel
  | { k: 'escorter'; npc: string; from: string; to: string; ambush: string[] }
  | { k: 'livrer'; npc: string; time: number }                                                       // à cheval, avant la fin du délai (s)
  | { k: 'defi'; ids: string[]; n: number }                                                          // d'affilée, sans être touché
  | { k: 'defendre'; at: string; waves: string[][]; annonce: string; delai?: number }                // annonce : ce qui prévient ; delai (s) avant la première vague
  | { k: 'faire'; what: 'parade' | 'esquive' | 'rupture' | 'galop' | 'vol'; n: number }              // galop et vol en mètres
  | { k: 'faille'; n: number });

export interface QuestReward {
  /** part de l'expérience du niveau de la quête, multiple de goldUnit */
  xp: number; gold: number;
  /** objets proposés : le joueur en choisit un */
  choice?: { rarity: Rarity; slots: Slot[] };
  consumables?: [string, number][]; power?: string;
  /** objet offert d'office, porté aussitôt si la place est libre */
  don?: { slot: Slot; rarity: Rarity; name: string; flavor: string; tint: [string, string] };
  mount?: { kind: 'cheval' | 'dragon'; look: string };
}
export interface QuestDef {
  id: string; name: string; chapter?: 1 | 2 | 3 | 4 | 5 | 6; zone: ZoneId; level: number; min: number;
  giver: string; ender?: string; requires?: string[];
  offer: string; progress: string; done: string;
  objectives: Objective[]; reward: QuestReward;
}
export const CHAPTERS = [
  { name: 'La première lanterne', zone: 'valdore', pitch: 'À Clairmoulin, une flamme vieille de trois siècles s’est éteinte. Les morts l’ont remarqué avant les vivants.' },
  { name: 'Le bois qui n’oublie pas', zone: 'ambrelune', pitch: 'Un arbre se souvient de tous les prénoms, mais plus de ce qu’on fait des gens.' },
  { name: 'Ce que l’eau garde', zone: 'fangebrume', pitch: 'Quelqu’un a prié pour que la mer monte. Quelqu’un a été entendu.' },
  { name: 'Le roi qui tenait les comptes', zone: 'cendrecarlate', pitch: 'Il devait offrir son nom à la flamme. Il a offert ceux des autres.' },
  { name: 'La seconde tasse', zone: 'givrefer', pitch: 'Chaque soir, Sigrune sert à boire pour deux. Elle ne sait plus pour qui.' },
  { name: 'Dire les noms', zone: 'obsidienne', pitch: 'Six lanternes brûlent. Il en manque une, et son allumeur a oublié pourquoi il pleure.' },
] as const;

// Raccourcis d'écriture
type Q = Omit<QuestDef, 'id' | 'min'> & { min?: number };
const main = (o: { gold?: number; choice?: QuestReward['choice']; xp?: number } & Partial<QuestReward> = {}): QuestReward => ({ xp: 0.22, gold: 12, ...o });
const side = (o: Partial<QuestReward> = {}): QuestReward => ({ xp: 0.13, gold: 14, ...o });
const pick = (rarity: Rarity, ...slots: Slot[]): QuestReward['choice'] => ({ rarity, slots });

const defs: Record<string, Q> = {
  // ═════════════ CHAPITRE 1 : La première lanterne
  p1_feu: {
    name: 'Une place près du feu', chapter: 1, zone: 'valdore', level: 1, giver: 'odeline',
    offer: 'Reste près de la lumière. Trois nuits que la lanterne de la colline est morte, trois nuits que les bêtes descendent. Hier, elles ont gratté à ma porte. Juste là, à hauteur d’enfant. Tu as des bras, et l’air de savoir t’en servir : éclaircis-moi les abords, et ce soir tu manges à l’œil.',
    progress: 'Je les entends d’ici. Et la soupe refroidit.',
    done: 'Voilà. On entend de nouveau la soupe. Assieds-toi. Non, pas là : c’est la place de Perrin. Il ne vient plus, mais c’est sa place. Prends plutôt son manteau. Il l’a laissé au clou l’automne dernier, et toi, tu grelottes.',
    objectives: [{ k: 'tuer', ids: ['loup', 'slime', 'puglin'], n: 5, zone: 'valdore', label: 'Bêtes et maraudeurs autour de Clairmoulin' }],
    reward: main({ xp: 0.25, consumables: [['potion_vie', 3]], don: { slot: 'cape', rarity: 'inhabituel', name: 'Manteau de Perrin', flavor: 'Il sent la cire et la pluie. Dans la poche, une allumette et un papier : « Penser à revenir. »', tint: ['#8f3a1c', '#e0a548'] } }),
  },
  p1_autel: {
    name: 'L’autel froid', chapter: 1, zone: 'valdore', level: 2, giver: 'odeline', requires: ['p1_feu'],
    offer: 'Perrin, c’est l’allumeur. Chaque automne, il passait avec son escabeau et ses histoires. Cette année, personne. Monte voir la lanterne, à l’Autel des Moissons. Ne touche à rien. Enfin si, touche : c’est pour ça que je t’envoie.',
    progress: 'Sur la colline, au nord-est du village. On voyait sa lumière de partout, avant.',
    done: 'Des ailes grandes comme l’auberge ? Et des loups qui ont plus peur que toi… Un dragon, donc. Ma grand-mère disait que dans le temps, des gens leur montaient sur le dos. Elle disait aussi que la lune est un fromage. Je vais reconsidérer le fromage. Fais voir cet ambre, tout noir. Il en faut du propre, et je connais quelqu’un qui sait où. Quelqu’un de petit.',
    objectives: [
      { k: 'toucher', at: 'autel_moissons', survol: true, say: 'La lanterne est froide. Au fond, l’ambre a noirci comme une dent. Puis une ombre passe sur vos mains.', label: 'Examiner la lanterne des Moissons' },
      { k: 'defendre', s: 1, at: 'autel_moissons', waves: [['loup', 'loup'], ['loup', 'loup', 'puglin']], delai: 11, annonce: 'Des loups dévalent la pente. Ils ne chassent pas : ils fuient, et vous êtes sur leur chemin.', label: 'Tenir l’autel face aux loups en fuite' }],
    reward: main({ xp: 0.35, choice: pick('inhabituel', 'arme', 'torse', 'tete') }),
  },
  p1_grelot: {
    name: 'Grelot a dit non', chapter: 1, zone: 'valdore', level: 2, giver: 'odeline', ender: 'grelot', requires: ['p1_autel'],
    offer: 'Il s’appelle Grelot. C’est un puglin, il dort dans ma réserve et il me croit aveugle. Parle-lui de la mine. Doucement : il sursaute, et quand il sursaute il emporte des cuillères.',
    progress: 'Grelot compte. Grelot sait compter jusqu’à cinq.',
    done: 'Ça, c’est ambre volé à la lanterne. Grolk fait creuser puglins jour et nuit, et la nuit la fumée lui parle. Une voix, dans la fumée. Et l’autre soir, des ailes au-dessus. Voix plus ailes : Grelot est petit, mais Grelot sait additionner. Grelot a dit non. Personne dit non à Grolk. Alors Grelot a couru.',
    objectives: [
      { k: 'parler', npc: 'grelot', text: 'Toi, haut. Grolk, plus haut. Tu veux ambre propre ? Les mineurs en ont plein les poches. Grelot le sait. Grelot avait des poches, avant.', label: 'Trouver Grelot à Clairmoulin' },
      { k: 'collecter', s: 1, ids: ['puglin', 'puglin_mineur', 'puglin_soigneur'], n: 5, pct: 60, item: 'Éclat d’ambre volé', label: 'Éclats d’ambre volés aux puglins' }],
    reward: main({ xp: 0.2, choice: pick('inhabituel', 'epaules', 'mains', 'pieds') }),
  },
  p1_grolk: {
    name: 'La paie de Grolk', chapter: 1, zone: 'valdore', level: 3, giver: 'grelot', requires: ['p1_grelot'],
    offer: 'Toi, tu entres dans Cuivre-Creux. Toi, tu trouves Grolk. Quand il charge, tu te mets devant un mur, et puis tu ne te mets plus devant. Mur gagne toujours. Grelot a vu.',
    progress: 'Grelot attend dehors. Grelot est très bon pour attendre dehors.',
    done: 'Tombé ? Tombé pour de vrai ? Alors les cousins peuvent rentrer. Tiens, c’est l’ambre de la lanterne. Et ça, c’est une cuillère. La cuillère, on ne dit rien.',
    objectives: [{ k: 'boss', id: 'grolk', label: 'Vaincre Grolk dans la Mine de Cuivre-Creux' }],
    reward: main({ xp: 0.3, choice: pick('rare', 'arme', 'torse', 'jambes') }),
  },
  p1_portier: {
    name: 'Le portier', chapter: 1, zone: 'valdore', level: 5, min: 4, giver: 'odeline', requires: ['p1_grolk'],
    offer: 'On a l’ambre, mais il ne prend pas. J’ai essayé trois allumettes et un juron. Ma grand-mère disait qu’une lanterne ne brûle pas de l’huile, elle brûle quelqu’un. Je croyais que c’était pour m’endormir. Il y a un chevalier dans la crypte, au nord-ouest. Il se lève, la nuit. Demande-lui.',
    progress: 'Il salue avant de frapper, paraît-il. C’est plus que certains clients.',
    done: 'Ossevain… Répète ? Ossevain. C’est drôle, ce nom, je l’avais sur le bout de la langue depuis que je suis née.',
    objectives: [{ k: 'boss', id: 'ossevain', label: 'Affronter le chevalier de la Crypte de Valdoré' }],
    reward: main({ xp: 0.2, choice: pick('rare', 'torse', 'gauche', 'cou', 'anneau1') }),
  },
  p1_nom: {
    name: 'Un nom pour une flamme', chapter: 1, zone: 'valdore', level: 5, min: 4, giver: 'odeline', ender: 'perrin', requires: ['p1_portier'],
    offer: 'Retourne à l’autel. Mets l’ambre, et dis son nom. À voix haute, comme si tu l’appelais pour dîner. Ensuite, file à Hautebrise, au nord-est, trouver Perrin. Il habite près du Levant. Dis-lui que sa place est toujours libre.',
    progress: 'Elle attend depuis trois siècles, elle attendra que tu te brosses les genoux. Mais pas beaucoup plus.',
    done: 'Valdoré brûle à nouveau ? Attendez, je le note. Vous avez dit son nom, et la flamme a pris. D’habitude, c’est l’inverse : la flamme prend, et le nom s’en va. Asseyez-vous. Je crois que vous venez de changer quelque chose.',
    objectives: [
      { k: 'toucher', at: 'autel_moissons', say: '« Ossevain. » La mèche hésite, puis la flamme se redresse, très droite, comme au garde-à-vous.', label: 'Rallumer la lanterne au nom d’Ossevain' },
      { k: 'parler', s: 1, npc: 'perrin', text: 'Odeline vous envoie ? Oh. Elle garde encore ma place ? Et elle vous a donné mon manteau. Alors elle vous aime bien. Moi, elle ne m’a jamais donné que de la soupe.', label: 'Trouver Perrin à Hautebrise' }],
    reward: main({ xp: 0.35, gold: 20 }),
  },

  // ═════════════ CHAPITRE 2 : Le bois qui n'oublie pas
  p2_arche: {
    name: 'L’homme qui prend des notes', chapter: 2, zone: 'hautebrise', level: 5, giver: 'perrin', requires: ['p1_nom'],
    offer: 'Six provinces, six lanternes, six serments. C’est gravé sur l’arche, au nord-ouest. J’y suis allé cent fois, et je reviens toujours sans me rappeler ce que j’ai lu. Allez-y pour moi. Vous, vous avez l’air de retenir.',
    progress: 'L’Arche des Six Serments. Je l’ai écrit sur ma manche. Et sur l’autre manche, au cas où.',
    done: 'Un seul nom lisible, et c’est celui que vous avez prononcé. Les cinq autres sont effacés. Pas usés : effacés. Alors ils sont encore là, quelque part. À monter la garde devant une chose dont plus personne ne leur parle.',
    objectives: [{ k: 'aller', at: 'arche_serments', label: 'Rejoindre l’Arche des Six Serments' }, { k: 'toucher', s: 1, at: 'arche_serments', say: 'Six lignes gravées. Cinq sont lisses comme un galet. La sixième dit : Ossevain.', label: 'Lire la pierre' }],
    reward: main({ xp: 0.35, choice: pick('inhabituel', 'cape', 'poignets', 'bijou') }),
  },
  p2_lisiere: {
    name: 'Les racines écoutent', chapter: 2, zone: 'ambrelune', level: 6, giver: 'perrin', ender: 'ysolene', requires: ['p2_arche'],
    offer: 'La deuxième lanterne est au sud, à Ambrelune. Il y a là-bas une gardienne, Ysolène. Elle m’a dit une chose importante, une fois. J’ai noté « important » et j’ai oublié de noter quoi.',
    progress: 'Tu fais moins de bruit que les bûcherons. C’est un début.',
    done: 'Tu frappes sans colère. Bien. Les souches ne sont pas mauvaises : elles ont mal. Leur sève est devenue noire, et quelque chose de mince court entre les racines. Un fil.',
    objectives: [
      { k: 'parler', npc: 'ysolene', text: 'Perrin ? Il va bien ? Il m’a demandé trois fois mon nom, la dernière fois. La troisième, il s’est excusé avant.', label: 'Rencontrer Ysolène à Feuillerousse' },
      { k: 'tuer', s: 1, ids: ['treant', 'pousse_mousse', 'slime_ambre'], n: 6, zone: 'ambrelune', label: 'Apaiser les créatures de sève noire' }],
    reward: main({ xp: 0.4, choice: pick('rare', 'jambes', 'mains', 'pieds') }),
  },
  p2_fil: {
    name: 'Le fil noir', chapter: 2, zone: 'ambrelune', level: 7, giver: 'ysolene', requires: ['p2_lisiere'],
    offer: 'Le fil descend dans la mine d’Ambre-Noir. Les mineurs y cherchaient de l’ambre pour quelqu’un qui payait bien et qu’ils n’ont jamais vu. Seulement de la fumée, et une voix dedans. Suis le fil. Coupe ce qui tient l’autre bout.',
    progress: 'Si le plafond bouge, ce n’est pas le plafond.',
    done: 'La forêt respire. Tu entends ? Non, bien sûr. C’est un bruit que l’on remarque surtout quand il s’arrête.',
    objectives: [{ k: 'boss', id: 'tissombre', label: 'Vaincre Tissombre dans la Mine d’Ambre-Noir' }],
    reward: main({ xp: 0.35, choice: pick('rare', 'arme', 'tete', 'anneau1') }),
  },
  p2_soeurs: {
    name: 'Les Sœurs Muettes', chapter: 2, zone: 'ambrelune', level: 8, giver: 'ysolene', requires: ['p2_fil'],
    offer: 'Des encapuchonnés chantent la nuit au Cercle des Sœurs Muettes. Ils appellent leur dieu la Lune rousse. Moi, je crois qu’ils parlent à un feu, et que le feu répond. Fais-les taire, puis fouille leurs cendres : c’est là qu’ils jettent leurs carnets.',
    progress: 'Leur chant porte loin. Le silence qui suit, encore plus.',
    done: '« Il a froid. Nourrissez-le. » C’est tout ce qu’ils écrivent, page après page. Qui a froid ? Qui ? Et pourquoi est-ce que cela me fait de la peine ?',
    objectives: [
      { k: 'defendre', at: 'soeurs_muettes', waves: [['cultiste', 'cultiste'], ['cultiste', 'loup_ombre', 'loup_ombre'], ['cultiste', 'cultiste', 'cultiste']], annonce: 'Le chant s’arrête net. Une à une, les capuches se tournent vers vous.', label: 'Groupes de cultistes repoussés' },
      { k: 'toucher', s: 1, at: 'soeurs_muettes', say: 'Les cendres sont tièdes. Dans la fumée, on jurerait que quelqu’un claque des dents.', label: 'Fouiller les cendres du Cercle des Sœurs Muettes' }],
    reward: main({ xp: 0.15 }),
  },
  p2_sylvain: {
    name: 'Mille automnes', chapter: 2, zone: 'ambrelune', level: 10, min: 9, giver: 'ysolene', requires: ['p2_soeurs'],
    offer: 'Le deuxième Veilleur n’est pas un homme. C’est l’arbre sous lequel ma mère s’est mariée. Il connaissait tous les prénoms du village. On lui a mis la flamme dans le tronc, et elle le brûle du dedans depuis trois cents ans. Je n’ai pas su le faire. Fais-le pour nous deux.',
    progress: 'Il te demandera pourquoi. Il demande toujours pourquoi. Avant, c’était charmant.',
    done: 'Une feuille verte ? En cette saison ? Donne. Non, garde-la. C’est à toi qu’il l’a offerte.',
    objectives: [{ k: 'boss', id: 'sylvain', label: 'Libérer Vieux-Sylvain au Sanctuaire des Racines' }],
    reward: main({ xp: 0.3, choice: pick('rare', 'arme', 'torse', 'gauche', 'epaules') }),
  },
  p2_feuille: {
    name: 'La feuille verte', chapter: 2, zone: 'ambrelune', level: 10, min: 9, giver: 'ysolene', ender: 'perrin', requires: ['p2_sylvain'],
    offer: 'À l’Autel des Feuilles Mortes, dis son nom. Il aimait qu’on y ajoute « bonjour ». Puis retourne auprès de Perrin. Parle lentement, et ne t’inquiète pas s’il te vouvoie.',
    progress: 'Bonjour, Sylvain. Tu vois ? Ce n’est pas difficile. Il suffisait de s’en souvenir.',
    done: 'Enchanté. On s’est déjà vus ? Ah. Deux fois. Vous êtes à la page douze. « Retient les noms, essuie ses bottes. » J’ai dû vous trouver sympathique.',
    objectives: [
      { k: 'toucher', at: 'autel_feuilles_mortes', say: '« Bonjour, Sylvain. » La flamme devient verte, une seconde. Toutes les feuilles se tournent.', label: 'Rallumer la lanterne au nom de Sylvain' },
      { k: 'parler', s: 1, npc: 'perrin', text: 'Une feuille de chêne-lune ! Verte ! Je connaissais un arbre qui… Non. C’est parti.', label: 'Porter la nouvelle à Perrin' }],
    reward: main({ xp: 0.4, gold: 20 }),
  },

  // ═════════════ CHAPITRE 3 : Ce que l'eau garde
  p3_isaure: {
    name: 'Douze doléances', chapter: 3, zone: 'hautebrise', level: 10, giver: 'isaure', ender: 'mahaut', requires: ['p2_feuille'],
    offer: 'C’est donc vous qui rallumez. Je vais vous faire gagner du temps : l’ambre de réserve des lanternes, c’est mon père qui l’a vendu. J’ai trouvé les reçus, j’ai augmenté les impôts et je n’ai rien dit. Maintenant, je vous le dis. Au sud-est, Fangebrume se noie. Demandez Mahaut, à Pont-Vaseux.',
    progress: 'Une régente avoue une faute et vous êtes encore là ? Allez, avant que je regrette.',
    done: 'Isaure a dit ça ? Tout haut ? Eh ben. Monte dans la barque. La lanterne est noyée jusqu’au cou, et ce qui l’a noyée habite plus bas.',
    objectives: [
      { k: 'parler', npc: 'mahaut', text: 'Encore quelqu’un de la ville. Le dernier a coulé. Bon, il avait insisté pour garder l’armure.', label: 'Rejoindre Mahaut à Pont-Vaseux' },
      { k: 'tuer', s: 1, ids: ['zombie_noye', 'feu_follet', 'salamandre'], n: 6, zone: 'fangebrume', label: 'Dégager le chenal de Pont-Vaseux' }],
    reward: main({ xp: 0.4, choice: pick('rare', 'pieds', 'cape', 'ceinture') }),
  },
  p3_casques: {
    name: 'Les casques qui cognent', chapter: 3, zone: 'fangebrume', level: 12, min: 11, giver: 'mahaut', requires: ['p3_isaure'],
    offer: 'Mon père tenait les pompes des Galeries. Une nuit, elles ont fait toc, toc, toc. C’étaient les casques des gars, dedans, qui cognaient contre les tuyaux. Je l’entends quand je rame. Va faire taire ça. Doucement, si tu peux.',
    progress: 'Toc, toc, toc. Tu entends ? Non ? Tant mieux pour toi.',
    done: 'Plus rien. J’ai ramé jusqu’au milieu et j’ai lâché les rames. Plus rien du tout. Merci. Mon père s’appelait Josse. Je te le dis parce que tu as l’air de quelqu’un à qui l’on dit les noms.',
    objectives: [{ k: 'boss', id: 'goulbrak', label: 'Vaincre Goulbrak dans les Galeries Noyées' }],
    reward: main({ xp: 0.4, choice: pick('rare', 'arme', 'mains', 'bijou') }),
  },
  p3_cloche: {
    name: 'La cloche de Sainte-Vase', chapter: 3, zone: 'fangebrume', level: 13, min: 12, giver: 'anselme', requires: ['p3_casques'],
    offer: 'Mon ordre servait la troisième Veilleuse. Je suis le dernier, et je ne sais plus la prière. Mais je sais que la cloche engloutie la fait sortir de ses songes. Sonnez-la. Les noyés viendront aussi, c’est l’ennui avec les cloches : tout le monde se croit invité.',
    progress: 'Un coup pour appeler, deux coups pour s’excuser.',
    done: 'Je l’ai entendue d’ici ! Et sous l’eau, quelqu’un a fredonné la suite. C’était faux. C’était magnifique.',
    objectives: [
      { k: 'toucher', at: 'clocher_englouti', say: 'La cloche sonne sous l’eau. En bas, quelqu’un fredonne la suite. En bas, quelqu’un d’autre se lève.', label: 'Sonner la cloche de Sainte-Vase' },
      { k: 'defendre', s: 1, at: 'clocher_englouti', waves: [['zombie_noye', 'zombie_noye', 'zombie_noye'], ['naga', 'zombie_noye', 'zombie_noye'], ['naga', 'naga', 'naga_oracle']], annonce: 'L’eau se ride. Des mains sortent de la vase, puis ce qui va avec.', label: 'Groupes de noyés repoussés' }],
    reward: main({ choice: pick('rare', 'tete', 'jambes', 'anneau1') }),
  },
  p3_nymvara: {
    name: 'Une prière exaucée', chapter: 3, zone: 'fangebrume', level: 15, min: 14, giver: 'anselme', requires: ['p3_cloche'],
    offer: 'Elle s’appelait… Voilà. C’est là que ça s’arrête, à chaque fois. Elle avait donné son nom, et la flamme brûlait si mal, sous la pluie. Alors elle a prié la mer d’éteindre tout le reste, pour qu’on ne voie plus qu’elle. Une lanterne au fond de l’eau. Elle a été exaucée. Allez la chercher.',
    progress: 'Je prie. Je ne sais plus qui, mais je prie bien.',
    done: 'Nymvara. Nymvara ! Elle chantait faux. Elle riait pendant les offices. Comment ai-je pu ranger ça si loin ?',
    objectives: [{ k: 'boss', id: 'nymvara', label: 'Affronter la prêtresse du Temple Englouti' }],
    reward: main({ xp: 0.4, choice: pick('epique', 'torse', 'arme', 'cou') }),
  },
  p3_maree: {
    name: 'Marée basse', chapter: 3, zone: 'fangebrume', level: 15, min: 14, giver: 'anselme', ender: 'corvin', requires: ['p3_nymvara'],
    offer: 'L’eau descend, l’autel a déjà les pieds au sec. Dites son nom, et tant pis si vous chantez faux. Ensuite, voyez Maître Corvin, aux archives. Je lui ai écrit. Il prétend qu’il manque une page à tous les livres. La même.',
    progress: 'Un doigt de moins depuis ce matin. Mahaut recompte. Elle sourit, je crois.',
    done: 'Regardez. Six chroniques, six reliures, et la même déchirure. Elles racontent qui a allumé les lanternes. « Ils étaient six, et… » Et quoi ? Et quoi, bon sang ? On n’arrache pas une page quand il n’y a rien à lire.',
    objectives: [
      { k: 'toucher', at: 'autel_noyes', say: '« Nymvara. » La flamme prend au premier mot. Elle chante un peu faux.', label: 'Rallumer la lanterne au nom de Nymvara' },
      { k: 'parler', s: 1, npc: 'corvin', text: 'Ne posez rien sur cette table. Ni sur celle-là. Tenez votre chope, c’est très bien.', label: 'Consulter Maître Corvin aux archives' }],
    reward: main({ xp: 0.25, gold: 20 }),
  },

  // ═════════════ CHAPITRE 4 : Le roi qui tenait les comptes
  p4_tablettes: {
    name: 'Des pages en pierre', chapter: 4, zone: 'cendrecarlate', level: 16, min: 15, giver: 'corvin', ender: 'naim', requires: ['p3_maree'],
    offer: 'On peut arracher une page. C’est plus difficile avec une colonne. À l’est, les scribes de Khem-Sar gravaient tout, même le prix des oignons. Rassemblez les tablettes tombées et montrez-les à Naïm Sablegarde, à Tamarane : il lit l’ancien, et il ne ment que sur les prix.',
    progress: 'Doucement avec les tablettes. Trois mille ans, et c’est moi qu’on accuserait.',
    done: '« Au quatrième Veilleur, le roi Amenkhar, il fut demandé un nom. Le roi demanda : lequel ? » Ah, je connais ce genre de client. Ça finit toujours aux dépens de quelqu’un d’autre.',
    objectives: [
      { k: 'ramasser', at: 'colonnes_khemsar', n: 5, item: 'Tablette de Khem-Sar', icon: 'ui/tablette', label: 'Tablettes aux Colonnes de Khem-Sar' },
      { k: 'parler', s: 1, npc: 'naim', text: 'Des tablettes ! Combien ? Non, pardon, l’habitude. Donne, je lis.', label: 'Montrer les tablettes à Naïm, à Tamarane' }],
    reward: main({ choice: pick('rare', 'poignets', 'cape', 'anneau1') }),
  },
  p4_midi: {
    name: 'Midi, toute la journée', chapter: 4, zone: 'cendrecarlate', level: 17, min: 16, giver: 'naim', requires: ['p4_tablettes'],
    offer: 'Pour entrer au tombeau, il faut un éclat de soleil. Ne ris pas. À la carrière, les carriers ont taillé une idole pour avoir de l’ombre. Elle a un morceau de midi dans la poitrine, et mauvais caractère. Rapporte-moi le morceau. Laisse le caractère.',
    progress: 'Si tu vois ton ombre rétrécir, cours.',
    done: 'Encore tiède. Tu sais ce que je pourrais en tirer au marché ? Non. Moi non plus. C’est bien la première fois que je n’ai pas envie de savoir.',
    objectives: [{ k: 'boss', id: 'kharzul', label: 'Vaincre Kharzul dans la Carrière de Sang-Soleil' }],
    reward: main({ xp: 0.4, choice: pick('epique', 'epaules', 'arme', 'bijou') }),
  },
  p4_liste: {
    name: 'La liste du roi', chapter: 4, zone: 'cendrecarlate', level: 19, min: 18, giver: 'naim', requires: ['p4_midi'],
    offer: 'J’ai fini les tablettes. Le roi n’a pas donné son nom à la flamme : il a donné ceux de son peuple. Un par soir. Boulangers, danseuses, enfants. Ils se sont oubliés les uns les autres, porte après porte. Ses gardiens portent des sceaux, et sur chaque sceau il y a un nom. Je les veux tous.',
    progress: 'J’ai perdu une caravane, une fois. Onze personnes. Je les récite en marchant. Continue.',
    done: 'Tiya, tisserande. Hor, « bon avec les ânes ». Neferet, sept ans. Laisse-moi un instant, tu veux ? Le sable, dans les yeux. C’est un vrai problème, ici.',
    objectives: [{ k: 'collecter', ids: ['momie', 'embaumeur', 'scarabee_solaire', 'golem'], n: 6, pct: 65, item: 'Sceau nominatif', label: 'Sceaux portés par les gardiens du roi' }],
    reward: main({ xp: 0.35, choice: pick('rare', 'jambes', 'tete', 'mains') }),
  },
  p4_amenkhar: {
    name: 'Le compte est bon', chapter: 4, zone: 'cendrecarlate', level: 20, min: 19, giver: 'naim', requires: ['p4_liste'],
    offer: 'Avec l’éclat de soleil, la porte s’ouvrira. Il va te poser des questions, il adore ça. Alors pose-lui la mienne : combien ? Pas combien d’or. Il comprendra.',
    progress: 'Chaque nom, un par un. J’en suis à deux cents. Ma voix tient.',
    done: 'Personne dans les bandelettes. Personne ! Il avait si peur de disparaître qu’il a oublié d’être quelqu’un. Au moins, maintenant, on sait qui manquait.',
    objectives: [{ k: 'boss', id: 'amenkhar', label: 'Affronter Amenkhar dans le Tombeau du Roi-Scarabée' }],
    reward: main({ xp: 0.3, choice: pick('epique', 'torse', 'arme', 'gauche', 'cou') }),
  },
  p4_rendre: {
    name: 'Rendre la liste', chapter: 4, zone: 'cendrecarlate', level: 20, min: 19, giver: 'naim', ender: 'perrin', requires: ['p4_amenkhar'],
    offer: 'À l’Autel du Zénith, ne dis pas le nom du roi. Il l’a bien assez dit. Lis la liste. Toute la liste. J’irai la relire demain, et mes enfants après moi. Puis va voir ton allumeur, là-haut. Tu en parles comme d’un ami qui déménage.',
    progress: 'Tiya, Hor, Neferet… Tu vois ? Je ne regarde même plus le papier.',
    done: 'Une flamme avec quatre cents noms dedans ? Et personne ne les oublie ? Alors on s’est trompés. Depuis le début, on s’est trompés. Il ne fallait pas les donner. Il fallait les dire. Qui êtes-vous, déjà ? Peu importe. Restez.',
    objectives: [
      { k: 'toucher', at: 'autel_zenith', say: 'Quatre cents noms, un par un. Au dernier, on y voit comme en plein jour.', label: 'Lire la liste à la lanterne du Zénith' },
      { k: 'parler', s: 1, npc: 'perrin', text: 'J’ai un escabeau. Vous savez pourquoi j’ai un escabeau ?', label: 'Retrouver Perrin à Hautebrise' }],
    reward: main({ gold: 24 }),
  },

  // ═════════════ CHAPITRE 5 : La seconde tasse
  p5_sigrune: {
    name: 'Deux tasses', chapter: 5, zone: 'givrefer', level: 21, min: 20, giver: 'perrin', ender: 'sigrune', requires: ['p4_rendre'],
    offer: 'La cinquième lanterne est au nord-ouest, dans la neige. J’ai reçu une lettre d’une capitaine, Sigrune. Elle demande si je connais quelqu’un. Elle ne dit pas qui. Elle dit : « Vous sauriez, vous. » J’ai pleuré en la lisant, et je ne sais pas pourquoi. Prenez un manteau.',
    progress: 'Les loups d’abord. Les questions, quand on sera assis.',
    done: 'Bois. Tu vois la deuxième tasse ? Je la remplis tous les soirs. Mes hommes croient que c’est pour les morts. Moi, je ne sais pas pour qui c’est. Mais si je ne la remplis pas, je ne dors pas.',
    objectives: [
      { k: 'parler', npc: 'sigrune', text: 'C’est toi qui retrouves les gens. Tu arrives tard. Ce n’est pas un reproche, ici tout le monde arrive tard : la neige.', label: 'Rencontrer Sigrune à Hivernelle' },
      { k: 'tuer', s: 1, ids: ['loup_givre', 'lycan'], n: 7, zone: 'givrefer', label: 'Repousser la meute autour d’Hivernelle' }],
    reward: main({ choice: pick('rare', 'cape', 'mains', 'pieds') }),
  },
  p5_ymirok: {
    name: 'Le quatrième feu', chapter: 5, zone: 'givrefer', level: 22, min: 21, giver: 'sigrune', requires: ['p5_sigrune'],
    offer: 'La forge de la citadelle est gelée depuis que les mineurs ont réveillé ce qui dormait dans la paroi. Pas de forge, pas d’acier, pas d’assaut. Il craint le feu. Il y a trois braseros dans la salle. Des mineurs jurent qu’il y en avait quatre. Personne ne se rappelle qui portait le dernier.',
    progress: 'Garde un feu dans ton dos. Pas trop près, le dos.',
    done: 'Bien frappé. Un mineur m’a rapporté le quatrième brasero. Il y a une marque dessus : la mienne, et une autre à côté. Deux capitaines. Nous étions deux.',
    objectives: [{ k: 'boss', id: 'ymirok', label: 'Vaincre Ymirok dans la Mine de Givrefer' }],
    reward: main({ xp: 0.15, choice: pick('epique', 'arme', 'epaules', 'ceinture') }),
  },
  p5_table: {
    name: 'Douze hivers', chapter: 5, zone: 'givrefer', level: 24, min: 23, giver: 'sigrune', requires: ['p5_ymirok'],
    offer: 'Les soldats prêtaient serment à la Table des Géants. S’il y a eu un autre capitaine, son bouclier y est encore. Les Crocs-de-Fer campent dessus. Prends le bouclier, et tiens le temps que mes éclaireurs arrivent. S’ils arrivent. La neige.',
    progress: 'Si le bouclier est là, je veux voir les entailles. Je les reconnaîtrai. Les mains se souviennent mieux que la tête.',
    done: 'Celle-ci, c’est la hache du passage. Celle-là, c’est moi, il m’avait agacée. Douze hivers, dos à dos. Et je l’avais oublié. Il s’est enchaîné dans la citadelle, le jour où la flamme l’a rendu fou, pour ne blesser personne. J’ai signé l’ordre. J’ai lu l’ordre ce matin : il n’y a pas de nom.',
    objectives: [
      { k: 'toucher', at: 'table_geants', say: 'Un bouclier à deux marques, couvert d’entailles. Derrière vous, la neige crisse.', label: 'Retrouver le bouclier à la Table des Géants' },
      { k: 'defendre', s: 1, at: 'table_geants', waves: [['orc_guerrier', 'orc_guerrier'], ['orc_guerrier', 'orc_chaman', 'loup_givre'], ['orc_guerrier', 'orc_guerrier', 'orc_chaman']], annonce: 'Les Crocs-de-Fer reviennent chercher leur table. Tenez jusqu’aux éclaireurs !', label: 'Assauts des Crocs-de-Fer repoussés' }],
    reward: main({ xp: 0.15, choice: pick('rare', 'gauche', 'arme', 'jambes', 'poignets') }),
  },
  p5_fenrath: {
    name: 'Le Loup Blanc', chapter: 5, zone: 'givrefer', level: 25, min: 24, giver: 'sigrune', requires: ['p5_table'],
    offer: 'Je devrais y aller. Mais si c’est moi qui entre, je baisserai ma garde, et il ne me pardonnerait pas d’être morte bêtement. Va. Et s’il reste quelqu’un sous la fourrure, dis-lui que sa tasse est chaude.',
    progress: 'Je suis assise. Je bois. Je ne regarde pas la porte.',
    done: 'Il a dit merci. Il a dit merci… Il disait toujours merci, même aux portes. Fenrath. Fenrath ! Espèce d’idiot. Fenrath.',
    objectives: [{ k: 'boss', id: 'fenrath', label: 'Affronter le Loup Blanc dans sa Citadelle' }],
    reward: main({ xp: 0.3, choice: pick('epique', 'arme', 'torse', 'tete', 'anneau1') }),
  },
  p5_tasse: {
    name: 'La seconde tasse', chapter: 5, zone: 'givrefer', level: 25, min: 24, giver: 'sigrune', ender: 'perrin', requires: ['p5_fenrath'],
    offer: 'Dis son nom à l’Autel de l’Aurore. Le mien aussi, si la flamme a de la place : on montait la garde à deux. Après, va voir l’allumeur. Et demande-lui, pour l’escabeau. Il m’en parlait dans sa lettre. Il m’en parlait quatre fois.',
    progress: 'Ce soir, je remplirai encore les deux. Mais cette fois, je saurai.',
    done: 'Bonjour ! Vous vendez des… Non. Attendez. Page douze. Non, page quarante. Mon écriture tremble, à la page quarante. « Si tu lis ceci et que tu ne sais plus qui tu es, va au Levant. » Je n’ose pas y aller. Vous croyez que c’est grave ?',
    objectives: [
      { k: 'toucher', at: 'autel_aurore', say: '« Fenrath. Sigrune. » Deux flammes sur la même mèche, dos à dos.', label: 'Rallumer la lanterne au nom de Fenrath' },
      { k: 'parler', s: 1, npc: 'perrin', text: 'Entrez, entrez. Je range. Je crois que je cherche quelque chose, mais je ne trouve que des mots de ma main.', label: 'Revenir auprès de Perrin' }],
    reward: main({ gold: 24 }),
  },

  // ═════════════ CHAPITRE 6 : Dire les noms
  p6_feu: {
    name: 'Le dernier camp', chapter: 6, zone: 'obsidienne', level: 26, min: 25, giver: 'isaure', ender: 'braisine', requires: ['p5_tasse'],
    offer: 'Il est réveillé. Je l’ai vu passer cette nuit, au-dessus du lac. Il volait bas, il tremblait. Je n’ai jamais eu aussi peur, et j’ai pensé : on dirait un vieil homme qui cherche sa couverture. La sixième lanterne est chez lui. Braisine tient encore la route, au nord, à Dernier-Feu.',
    progress: 'La ville dort. Je ne le lui dirai qu’une fois que ce sera fini, dans un sens ou dans l’autre.',
    done: 'Pas mal, pour quelqu’un qui a encore ses sourcils. Écoute. La Voix dans la fumée, c’est lui. C’est le dragon. Il parle en dormant depuis cent ans, et des imbéciles notent. Les lanternes ne l’enfermaient pas. Elles lui tenaient chaud.',
    objectives: [
      { k: 'parler', npc: 'braisine', text: 'Ferme derrière toi, les braises entrent. Tu cherches le sixième ? Tu vas moins aimer quand tu l’auras trouvé.', label: 'Rejoindre Braisine à Dernier-Feu' },
      { k: 'tuer', s: 1, ids: ['imp_braise', 'elementaire', 'salamandre_lave'], n: 7, zone: 'obsidienne', label: 'Éteindre ce qui rôde autour du camp' }],
    reward: main({ xp: 0.35, choice: pick('epique', 'pieds', 'mains', 'cape') }),
  },
  p6_vulkhar: {
    name: 'Fermé de l’intérieur', chapter: 6, zone: 'obsidienne', level: 27, min: 26, giver: 'braisine', requires: ['p6_feu'],
    offer: 'Il était mon maître. Il savait, lui, ce que mangent les flammes. Il a refusé d’oublier. Alors il a soufflé sa lanterne, il a forgé une armure au dragon et une autre pour lui, et il a rivé la sienne du dedans, avec son nom gravé sur chaque plaque. Il n’a rien oublié. Regarde ce que ça lui a fait.',
    progress: 'Il n’a jamais réussi à fermer le dernier rivet. Côté gauche, sous le bras. Je n’ai rien dit.',
    done: 'Merci. Il me tapait sur les doigts quand je tenais mal les pinces. Vulkhar. Il aurait détesté qu’on dise son nom tout bas, alors je le crie. VULKHAR ! Voilà. Rends-moi mon marteau.',
    objectives: [{ k: 'boss', id: 'vulkhar', label: 'Vaincre Vulkhar dans la Forge d’Obsidienne' }],
    reward: main({ xp: 0.3, choice: pick('epique', 'arme', 'torse', 'epaules', 'gauche') }),
  },
  p6_quarante: {
    name: 'Les Quarante', chapter: 6, zone: 'obsidienne', level: 28, min: 27, giver: 'eudes', requires: ['p6_vulkhar'],
    offer: 'Tu veux la route du Trône ? Je la connais. Nous étions quarante. Je raconte bien l’histoire, on m’offre à boire, et je ne dis jamais leurs noms. Je ne les ai pas oubliés, moi. C’est bien pire. Rapporte-moi leurs plaques : le vent les a nouées par grappes. Je crois que je suis prêt.',
    progress: 'Le champ est au nord. On ne peut pas le manquer. Nous, nous l’avions manqué.',
    done: 'Aude. Marceau. Les deux Colin. Oui, je pleure, et alors ? Assieds-toi, la liste est longue. Après, je te dessinerai la route. Mais d’abord tu écoutes.',
    objectives: [{ k: 'ramasser', at: 'champ_quarante', n: 8, item: 'Grappe de plaques', icon: 'ui/plaque', r: 34, label: 'Grappes de plaques sur le Champ des Quarante' }],
    reward: main({ choice: pick('epique', 'jambes', 'tete', 'anneau1') }),
  },
  p6_septieme: {
    name: 'Le septième Veilleur', chapter: 6, zone: 'obsidienne', level: 29, min: 28, giver: 'eudes', ender: 'corvin', requires: ['p6_quarante'],
    offer: 'La route est tracée. Avant de monter, rallume la sixième, à l’Autel des Cendres Tièdes. Je veux voir de la lumière, d’ici. Et ton archiviste te réclame : il a retrouvé la page. Elle était dans la poche de quelqu’un.',
    progress: 'Une lumière. Une seule. Tu n’imagines pas ce que ça change, d’ici.',
    done: '« Ils étaient six, et un septième pour les allumer tous. Celui-là ne donna pas son nom d’un coup, mais un peu à chaque flamme, chaque automne, pour que les autres brûlent plus longtemps. » La page était dans la veste de Perrin. Il l’avait arrachée partout. Il ne voulait pas qu’on l’en empêche.',
    objectives: [
      { k: 'toucher', at: 'autel_cendres', say: '« Vulkhar ! » La flamme crépite, grogne, et consent.', label: 'Rallumer la lanterne au nom de Vulkhar' },
      { k: 'parler', s: 1, npc: 'corvin', text: 'Asseyez-vous. Posez votre chope où vous voulez. Oui, même là.', label: 'Lire la page retrouvée avec Corvin' }],
    reward: main({ gold: 26 }),
  },
  p6_bougie: {
    name: 'Une bougie', chapter: 6, zone: 'obsidienne', level: 30, min: 29, giver: 'perrin', requires: ['p6_septieme'],
    offer: 'On m’a lu la page. C’est un joli texte. Je ne me souviens pas de lui, mais il me plaît, ce garçon. Le dragon a mangé les vieilles flammes pour se réchauffer, et il en veut encore. Vous ne pourrez pas lui expliquer. J’ai essayé, à ce qu’il paraît. Montez. Et couvrez-vous.',
    progress: 'Je vous garde une place. Je l’ai écrit en grand.',
    done: 'Hautebrise sonne toutes ses cloches. Il avait froid, vous savez. Trois cents ans qu’il avait froid, et personne n’a pensé à le lui demander. C’est fini ? Alors il reste la mienne.',
    objectives: [{ k: 'boss', id: 'ignaroth', label: 'Affronter Ignaroth sur le Trône de Braise' }],
    reward: main({ xp: 0.3, choice: pick('epique', 'arme', 'torse', 'bijou', 'cou') }),
  },
  p6_noms: {
    name: 'Dire les noms', chapter: 6, zone: 'hautebrise', level: 30, min: 29, giver: 'perrin', requires: ['p6_bougie'],
    offer: 'La septième lanterne est sur le Levant, à côté de chez moi. Je passe devant tous les matins sans oser la regarder. Il lui faut un nom, et je n’en ai plus. Mais vous, vous retenez. Vous voulez bien ?',
    progress: 'Allez-y. Je vous regarde d’ici. Dites-le comme pour appeler quelqu’un à dîner.',
    done: 'Perrin. Perrin Lanterneau. C’est moi, ça. J’avais un escabeau pour les lanternes, et une place chez Odeline, près du feu. Mon manteau ? Gardez-le, il vous va mieux. On s’est déjà vus. Oui. Bien sûr que oui.',
    objectives: [{ k: 'toucher', at: 'autel_hautebrise', say: '« Perrin Lanterneau ! » Sept lanternes brûlent. Sur le Levant, quelqu’un se retourne.', label: 'Allumer la septième lanterne au nom de Perrin' }],
    reward: main({ gold: 60, power: 'veilleur' }),
  },

  // ═════════════ VALDORÉ
  s_cheval: {
    name: 'Un cheval ne ment pas', zone: 'valdore', level: 4, giver: 'bastien',
    offer: 'Les puglins de Groinefosse, au sud, m’ont pris Prune. Une jument baie, têtue, avec une tache en forme de poire. Ils veulent lui faire tirer des wagonnets ! Si tu ouvres son enclos et qu’elle te suit au lieu de te mordre, elle est à toi. Elle choisit, c’est comme ça.',
    progress: 'Approche-la de côté. Et garde les doigts serrés.',
    done: 'Elle est venue jusqu’ici derrière toi ? Sans mordre ? Moi, il m’a fallu deux ans. Allez, prends la selle. Et si elle s’arrête d’un coup, c’est qu’elle a raison.',
    objectives: [
      { k: 'aller', at: 'camp_groinefosse', label: 'Trouver le Camp de Groinefosse' },
      { k: 'tuer', s: 1, ids: ['puglin', 'puglin_mineur', 'puglin_soigneur', 'puglin_chapardeur'], n: 7, zone: 'valdore', label: 'Disperser les puglins' },
      { k: 'toucher', s: 2, at: 'camp_groinefosse', say: 'Prune vous regarde. Elle renifle votre manche, puis elle la mâche. Marché conclu.', label: 'Ouvrir l’enclos de Prune' }],
    reward: side({ xp: 0.2, mount: { kind: 'cheval', look: 'cheval_bai' } }),
  },
  s_soupe: {
    name: 'Soupe de saison', zone: 'valdore', level: 1, giver: 'odeline',
    offer: 'Il me faut six belles gelées, bien fermes. Elles se dandinent dans les prés, à l’est. C’est pour la soupe. Ne fais pas cette tête : tu en as repris deux fois.',
    progress: 'Fermes, j’ai dit. Celle-ci te regarde encore.',
    done: 'Parfait. Le secret, c’est le poivre. Et de ne pas répondre aux questions.',
    objectives: [{ k: 'collecter', ids: ['slime', 'slime_petit'], n: 6, pct: 80, item: 'Gelée ferme', label: 'Gelées fermes' }],
    reward: side({ consumables: [['tourte', 2]] }),
  },
  s_miel: {
    name: 'Le miel d’abord', zone: 'valdore', level: 2, giver: 'odeline',
    offer: 'Les guêpes ont pris les ruches du verger, à l’est. Elles ne font pas de miel, elles, seulement des histoires. Va leur expliquer.',
    progress: 'Si tu cours, elles courent mieux.',
    done: 'J’ai récupéré trois pots. Il y en a un pour toi. Un petit.',
    objectives: [{ k: 'tuer', ids: ['guepe'], n: 7, zone: 'valdore', label: 'Guêpes des ruches' }],
    reward: side({ choice: pick('inhabituel', 'tete', 'poignets', 'cou') }),
  },
  s_clochettes: {
    name: 'La cloche de Sans-Cloche', zone: 'valdore', level: 3, giver: 'grelot',
    offer: 'Chapelle Sans-Cloche avait une cloche. Puis plus de cloche. Personne sait qui. Grelot sait un peu qui. Il a semé des morceaux en courant, dans les ruines. Toi, tu ramasses. Grelot recolle. On ne parle plus jamais de ça.',
    progress: 'Le battant fait « ding ». Les autres morceaux font « clonk ».',
    done: 'Ding ! Elle marche ! Un peu fêlée. Comme Grelot. On la remettra la nuit, d’accord ? La nuit, c’est quand Grelot est honnête.',
    objectives: [{ k: 'ramasser', at: 'chapelle_sans_cloche', n: 4, item: 'Morceau de cloche', icon: 'ui/cloche', label: 'Morceaux de cloche à la Chapelle Sans-Cloche' }],
    reward: side({ choice: pick('inhabituel', 'bijou', 'anneau1', 'cape') }),
  },
  s_epouvantails: {
    name: 'Trois messieurs très calmes', zone: 'valdore', level: 3, giver: 'bastien',
    offer: 'Il y a trois épouvantails sur la butte, au nord-ouest. J’en ai planté deux. Va voir. Et pousse donc jusqu’au phare, sur la côte, qu’on sache si le gardien descend encore.',
    progress: 'Compte-les deux fois. Une fois en arrivant, une fois en partant.',
    done: 'Deux en partant ? Bon. Bon, bon, bon. On ne va plus y mener les moutons.',
    objectives: [{ k: 'aller', at: 'trois_epouvantails', label: 'Compter les Trois Épouvantails' }, { k: 'aller', at: 'phare_dernier_regard', label: 'Rejoindre le Phare du Dernier-Regard' }],
    reward: side({ gold: 20 }),
  },
  s_brigands: {
    name: 'Sans une égratignure', zone: 'valdore', level: 4, giver: 'bastien',
    offer: 'Mon grand-père disait : celui qui encaisse n’a rien compris. Tu veux voir si tu as compris ? Cinq à la file, brigands ou puglins, sans qu’un seul te touche. Un accroc, et tu recommences à zéro.',
    progress: 'Regarde les épaules, pas la lame. L’épaule part toujours avant.',
    done: 'Pas un accroc sur la chemise ! Le vieux serait vert. Il en faisait quatre.',
    objectives: [{ k: 'defi', ids: ['bandit', 'bandit_arbaletrier', 'puglin', 'puglin_mineur'], n: 5, label: 'Brigands ou puglins vaincus d’affilée sans être touché' }],
    reward: side({ xp: 0.17, choice: pick('rare', 'pieds', 'mains', 'jambes') }),
  },
  s_vieux_croc: {
    name: 'Vieux-Croc', zone: 'hautebrise', level: 5, giver: 'bastien', requires: ['s_cheval'],
    offer: 'Il a pris un veau à mon grand-père, un poulain à mon père, et mardi il a pris mon chapeau. Vieux-Croc. Il attend les bêtes au gué, sur la route de Hautebrise. Pour le chapeau, ne t’embête pas. Pour le reste, si.',
    progress: 'Il boite de l’arrière gauche. Ça ne l’a jamais gêné, mais ça m’a toujours consolé.',
    done: 'Tu as rapporté le chapeau ? Avec les trous de dents ? C’est encore mieux qu’avant.',
    objectives: [{ k: 'tuer', ids: ['loup'], name: 'Vieux-Croc', n: 1, at: 'gue_vieux_croc', label: 'Vaincre Vieux-Croc, près du gué' }],
    reward: side({ xp: 0.2, choice: pick('rare', 'arme', 'cape', 'cou') }),
  },
  s_sanglier: {
    name: 'Le roi du clos', zone: 'valdore', level: 5, giver: 'odeline', requires: ['p1_grolk'],
    offer: 'Hugon tenait une ferme, au nord-ouest. Un jour il a trouvé une hure de sanglier, il l’a mise sur sa tête, et depuis il est roi. Il lève un impôt sur mes tonneaux. Va le détrôner. Laisse-lui la ferme : c’était un bon fermier.',
    progress: 'Il exige qu’on l’appelle Sire. Appelle-le Hugon, ça le déconcentre.',
    done: 'Et la hure ? Accroche-la au-dessus du feu. Non, tournée vers le mur. Elle me regarde comme il me regardait.',
    objectives: [{ k: 'tuer', ids: ['bandit'], name: 'Hugon', n: 1, at: 'clos_sanglier_roi', label: 'Détrôner Hugon, dit le Sanglier-Roi' }],
    reward: side({ xp: 0.2, choice: pick('rare', 'tete', 'epaules', 'gauche', 'anneau1') }),
  },
  s_tourte: {
    name: 'Tant qu’elle est chaude', zone: 'valdore', level: 5, giver: 'odeline', ender: 'perrin', requires: ['s_cheval', 'p1_nom'],
    offer: 'Une tourte pour Perrin. Aux poireaux, sa préférée, même s’il ne le sait plus. Il faut qu’elle arrive chaude à Hautebrise, alors tu montes sur Prune et tu ne lambines pas. Le dragon du voisin ? Non. Ça refroidit, là-haut.',
    progress: 'Elle fume encore. Galope !',
    done: 'Aux poireaux ! Mais comment avez-vous… Il y a un mot dans la croûte. « Ta place est toujours libre. » Je vais le mettre avec les autres. Non. Je vais le mettre devant.',
    objectives: [{ k: 'livrer', npc: 'perrin', time: 270, label: 'Livrer la tourte à Perrin, à cheval' }],
    reward: side({ xp: 0.18, consumables: [['tourte', 3], ['potion_vie', 2]] }),
  },

  // ═════════════ HAUTEBRISE
  s_ecorcheurs: {
    name: 'Le péage des Écorcheurs', zone: 'hautebrise', level: 6, giver: 'isaure',
    offer: 'Un péage illégal, sur ma route du sud-est. Ils rendent la monnaie, ce qui est vexant. Fermez-le.',
    progress: 'Un ambassadeur est arrivé en caleçon ce matin. Pressez-vous.',
    done: 'Bien. J’ai fait remplacer le péage par un péage légal. Personne n’a vu la différence, hélas.',
    objectives: [{ k: 'tuer', ids: ['bandit', 'bandit_arbaletrier'], n: 7, at: 'camp_ecorcheurs', zone: 'hautebrise', label: 'Brigands du Camp des Écorcheurs' }],
    reward: side({ gold: 26 }),
  },
  s_livres: {
    name: 'Les livres en retard', zone: 'hautebrise', level: 8, giver: 'corvin',
    offer: 'Trois ouvrages empruntés, trois lecteurs disparus. Le baigneur lisait sur son îlot, le meunier dans son moulin, l’amoureux sur son ponton. Les lecteurs, je m’en arrange. Les livres, je les veux.',
    progress: 'Le retard se compte en siècles. L’amende aussi.',
    done: '« Nager sans se mouiller », « Le Vent et ses manières », « Lettres que je n’enverrai pas ». Je vais relire le dernier. Pour vérifier l’état.',
    objectives: [
      { k: 'toucher', at: 'ilot_noye', say: '« Nager sans se mouiller ». Il est trempé.', label: 'Reprendre le livre de l’Îlot du Noyé Poli' },
      { k: 'toucher', at: 'moulin_quatre_vents', say: '« Le Vent et ses manières ». Toutes les pages sont tournées, évidemment.', label: 'Reprendre le livre du Moulin des Quatre-Vents' },
      { k: 'toucher', at: 'ponton_reflets', say: '« Lettres que je n’enverrai pas ». Il en manque une. Tant mieux.', label: 'Reprendre le livre du Ponton des Reflets' }],
    reward: side({ xp: 0.18, choice: pick('rare', 'gauche', 'bijou', 'anneau1', 'tete') }),
  },

  // ═════════════ BOIS D'AMBRELUNE
  s_esquive: {
    name: 'La danse de la lisière', zone: 'ambrelune', level: 6, giver: 'ysolene',
    offer: 'Tu pares le monde comme un mur. Essaie plutôt comme une feuille. Attends le coup, attends encore, et ne sois plus là. Cinq fois. Quand ce sera juste, tu sentiras le temps te laisser passer.',
    progress: 'Trop tôt. Tu pars parce que tu as peur. Pars parce que c’est le moment.',
    done: 'Voilà. Ma mère appelait cela « saluer le vent ». Toi, tu lui as presque marché sur les pieds, mais l’intention y était.',
    objectives: [{ k: 'faire', what: 'esquive', n: 5, label: 'Esquives parfaites' }],
    reward: side({ choice: pick('rare', 'pieds', 'cape', 'ceinture') }),
  },
  s_champignons: {
    name: 'Presque comestibles', zone: 'ambrelune', level: 6, giver: 'aubin',
    offer: 'Au pied de la Cascade du Fil d’Or poussent des bolets d’ambre. Six suffiront. Ne léchez pas vos doigts. Ne me demandez pas comment je le sais.',
    progress: 'Le chapeau doré, oui. Le chapeau doré qui respire, non.',
    done: 'Magnifiques ! Celui-ci guérit la mélancolie. Celui-ci la donne. Ils sont strictement identiques, c’est ce qui fait le charme du métier.',
    objectives: [{ k: 'ramasser', at: 'cascade_fil_or', n: 6, item: 'Bolet d’ambre', icon: 'ui/champignon', label: 'Bolets d’ambre à la Cascade du Fil d’Or' }],
    reward: side({ consumables: [['potion_vie', 4], ['elixir_vent', 2]] }),
  },
  s_soie: {
    name: 'Au fil des bois', zone: 'ambrelune', level: 7, giver: 'aubin',
    offer: 'La soie d’araignée recoud les plaies mieux que ma belle-sœur, et sans commentaire. Rapportez-m’en huit écheveaux. Vérifiez qu’ils ne sont plus attachés à leur propriétaire.',
    progress: 'Huit. Pas huit pattes, huit écheveaux. J’ai déjà eu le malentendu.',
    done: 'Quelle finesse ! J’en ferai des pansements. Et une cravate.',
    objectives: [{ k: 'collecter', ids: ['araignee', 'veuve_ambre', 'araignee_petite'], n: 8, pct: 70, item: 'Écheveau de soie d’ambre', label: 'Écheveaux de soie' }],
    reward: side({ choice: pick('rare', 'mains', 'torse', 'poignets') }),
  },
  s_coupe_seve: {
    name: 'Les Coupe-Sève', zone: 'ambrelune', level: 7, giver: 'ysolene',
    offer: 'Ils saignent les arbres à l’est, pour vendre la sève au poids. Je leur ai laissé trois avertissements. Le troisième était une flèche dans leur marmite. Sois le quatrième.',
    progress: 'Prends leurs haches. Laisse-leur la marmite.',
    done: 'J’ai entendu le bois craquer de soulagement. Ou c’était un genou. Merci, dans les deux cas.',
    objectives: [{ k: 'tuer', ids: ['bandit', 'bandit_arbaletrier', 'puglin_soigneur'], n: 7, zone: 'ambrelune', label: 'Bandits Coupe-Sève' }],
    reward: side({ gold: 22 }),
  },
  s_aubin: {
    name: 'Aubin n’a pas peur', zone: 'ambrelune', level: 8, giver: 'aubin',
    offer: 'Je dois déposer une offrande à la Souche. C’est une tradition. Une tradition loin d’ici, avec des loups. Je n’ai pas peur ! J’attendrai au Cercle des Sœurs Muettes. Très près d’une pierre. Venez vite.',
    progress: 'C’était quoi, ce bruit ? C’était vous ? Dites que c’était vous.',
    done: 'Nous l’avons fait ! Avez-vous vu comme j’ai crié pour les distraire ? C’était une tactique.',
    objectives: [{ k: 'escorter', npc: 'aubin', from: 'soeurs_muettes', to: 'souche_offrandes', ambush: ['loup_ombre', 'loup_ombre', 'araignee'], label: 'Escorter Aubin des Sœurs Muettes à la Souche aux Offrandes' }],
    reward: side({ xp: 0.18, choice: pick('rare', 'epaules', 'jambes', 'cou') }),
  },
  s_veuve: {
    name: 'La Veuve Rousse', zone: 'ambrelune', level: 9, giver: 'aubin', ender: 'ysolene',
    offer: 'Dans la tour, au nord-ouest, vivait une dame qui me commandait de quoi dormir. Elle ne descend plus. Je n’ose pas monter. Si vous trouvez un mot, portez-le à Ysolène. Elles étaient… voisines.',
    progress: 'Il y avait de la lumière, avant. Une bougie, toujours la même fenêtre.',
    done: '« J’ai mis la bougie pour que tu retrouves le chemin. Tu ne l’avais pas perdu. » Non. Je ne l’avais pas perdu. J’étais fière, c’est tout. Merci de l’avoir apporté.',
    objectives: [{ k: 'toucher', at: 'tour_veuve_rousse', say: 'Une bougie éteinte, une lettre pliée en quatre, un prénom : Ysolène.', label: 'Chercher un mot dans la Tour de la Veuve Rousse' }],
    reward: side({ xp: 0.2, gold: 24 }),
  },
  s_cerf: {
    name: 'Le Cerf-Lige', zone: 'ambrelune', level: 9, giver: 'ysolene',
    offer: 'Vieux-Sylvain avait un messager. Un cerf de bois et de mousse, qui portait les nouvelles d’un bout à l’autre de la forêt. La sève noire l’a pris en chemin. Il tourne dans sa clairière avec un message qu’il ne peut plus donner. Délivre-le.',
    progress: 'Il baisse les bois avant de charger. Autrefois, c’était pour saluer.',
    done: 'Il y avait un mot gravé dans l’écorce ? « Rentrez tôt, il va pleuvoir. » C’est tout ? Oui. C’est bien lui. C’est exactement lui.',
    objectives: [{ k: 'tuer', ids: ['treant'], name: 'Cerf-Lige', n: 1, at: 'clairiere_cerf_lige', label: 'Délivrer le Cerf-Lige dans sa clairière' }],
    reward: side({ xp: 0.2, choice: pick('rare', 'arme', 'gauche', 'torse', 'bijou') }),
  },

  // ═════════════ MARAIS DE FANGEBRUME
  s_follets: {
    name: 'Lanternes de menteurs', zone: 'fangebrume', level: 11, min: 10, giver: 'mahaut',
    offer: 'Les feux follets imitent mes balises. Trois barques sur les hauts-fonds depuis lundi. Souffle-les, un par un.',
    progress: 'Ne les suis pas. Ils ont l’air de savoir où ils vont. C’est le piège.',
    done: 'Ce soir, il ne reste que mes lumières à moi. Elles sont moins jolies, mais elles ramènent.',
    objectives: [{ k: 'tuer', ids: ['feu_follet'], n: 8, zone: 'fangebrume', label: 'Feux follets' }],
    reward: side({ gold: 24 }),
  },
  s_barque: {
    name: 'La barque de Personne', zone: 'fangebrume', level: 12, min: 11, giver: 'mahaut',
    offer: 'Une barque dérive à l’est depuis quarante ans. On l’appelle la barque de Personne, parce que personne ne la réclame. Il y a des affaires dedans et autour. Rapporte-les. Elles sont forcément à quelqu’un.',
    progress: 'Cherche dans les roseaux. L’eau range mal.',
    done: 'Un sifflet, une bague, un sabot d’enfant. Je les mettrai sur le ponton, bien en vue. On ne sait jamais. Ça fait quarante ans, mais on ne sait jamais.',
    objectives: [{ k: 'ramasser', at: 'barque_personne', n: 5, item: 'Affaire oubliée', icon: 'ui/coffret', label: 'Affaires autour de la Barque de Personne' }],
    reward: side({ choice: pick('rare', 'anneau1', 'cou', 'bijou') }),
  },
  s_fievre: {
    name: 'La fièvre n’attend pas', zone: 'fangebrume', level: 12, min: 11, giver: 'anselme', ender: 'aubin', requires: ['s_cheval'],
    offer: 'Six enfants malades à Pont-Vaseux, et le seul remède est chez l’herboriste, à Feuillerousse. Portez-lui cet échantillon. Il s’évente en quelques minutes. À cheval, je vous prie, et sans vous arrêter pour les coffres. Je vous connais.',
    progress: 'Galopez ! Je tiens les fronts, vous tenez les rênes.',
    done: 'Fièvre des roseaux, sans aucun doute. J’ai de quoi soigner tout le village ! Repartez, respirez, buvez ceci. Non, pas ceci. Ceci.',
    objectives: [{ k: 'livrer', npc: 'aubin', time: 210, label: 'Porter l’échantillon à Aubin, à cheval' }],
    reward: side({ xp: 0.4, consumables: [['potion_vie', 4], ['elixir_pierre', 2]] }),
  },
  s_cantique: {
    name: 'Le dernier cantique', zone: 'fangebrume', level: 13, min: 12, giver: 'anselme',
    offer: 'Je voudrais chanter à l’Arbre-aux-Lanternes, comme autrefois. La route part de l’Autel des Noyés. Je marche lentement et je chante fort. Je comprendrais que vous refusiez.',
    progress: 'Si je m’arrête, c’est pour le souffle. Si je crie, ce n’est pas le cantique.',
    done: 'Quarante voix, il y a vingt ans. Une seule aujourd’hui. Deux, en comptant la vôtre. Si, si, vous avez fredonné. Je vous ai entendu.',
    objectives: [{ k: 'escorter', npc: 'anselme', from: 'autel_noyes', to: 'arbre_lanternes', ambush: ['zombie_noye', 'zombie_noye', 'feu_follet'], label: 'Escorter Frère Anselme jusqu’à l’Arbre-aux-Lanternes' }],
    reward: side({ xp: 0.18, choice: pick('rare', 'torse', 'tete', 'gauche', 'poignets') }),
  },
  s_ecailles: {
    name: 'Les radeaux des Écailles', zone: 'fangebrume', level: 13, min: 12, giver: 'mahaut',
    offer: 'Les nagas amarrent des radeaux au milieu de mon chenal. Je leur ai proposé un tarif. Ils ont mangé le tarif. Va couper les amarres, et ce qui les tient.',
    progress: 'Trident, puis queue. Toujours dans cet ordre. Ils sont très à cheval là-dessus.',
    done: 'La voie est libre. J’ai gardé un radeau. Pour la réclame.',
    objectives: [{ k: 'tuer', ids: ['naga', 'naga_oracle'], n: 7, zone: 'fangebrume', label: 'Nagas des marées' }],
    reward: side({ xp: 0.3, gold: 26 }),
  },
  s_crapaude: {
    name: 'La Mère-Crapaude', zone: 'fangebrume', level: 14, min: 13, giver: 'mahaut',
    offer: 'Au sud, il y a une mare où l’on ne pêche pas. La Mère-Crapaude y couve depuis avant le pont. Hier elle a avalé une barque. Vide, heureusement. La barque, je m’en remettrai. Mais elle a rampé jusqu’au bord pour la prendre, et ça, elle ne le faisait pas.',
    progress: 'Si l’eau tourne autour de tes pieds, sors les pieds.',
    done: 'Ma barque ! Elle était dans… Non, ne me raconte pas. Un coup de brosse et elle flottera. Je l’appellerai Jonas.',
    objectives: [{ k: 'tuer', ids: ['salamandre'], name: 'Mère-Crapaude', n: 1, at: 'mare_mere_crapaude', label: 'Vaincre la Mère-Crapaude dans sa mare' }],
    reward: side({ xp: 0.2, choice: pick('rare', 'arme', 'epaules', 'anneau1') }),
  },

  // ═════════════ DUNES DE CENDRÉCARLATE
  s_oeuf: {
    name: 'L’œuf qui ne dormait pas', zone: 'cendrecarlate', level: 16, giver: 'safira',
    offer: 'Il y a un œuf dans la Cage du Léviathan, entre les côtes du vieux mort. Je l’entends cogner la nuit. Mes genoux ne vont plus jusque-là, et les braises vivantes tournent autour. Va le chercher. Ensuite, garde-le au chaud : il lui faut de vraies flammes, pas une couverture. Et parle-lui. Ils retiennent la première voix.',
    progress: 'Il a bougé ? Vers toi ? Ne prends pas cet air. C’est maintenant qu’il faut avoir l’air sûr de soi.',
    done: 'Regarde ça. Il éternue. C’est bon signe, il a brûlé ton gant. J’ai porté cette selle onze ans sans savoir à qui la donner. Tiens. Lève les yeux, serre les genoux, et ne regarde en bas que si c’est beau.',
    objectives: [
      { k: 'aller', at: 'cage_leviathan', label: 'Atteindre la Cage du Léviathan' },
      { k: 'toucher', s: 1, at: 'cage_leviathan', as: 'oeuf', say: 'L’œuf est brûlant. Il cogne deux fois, comme à une porte.', label: 'Prendre l’œuf' },
      { k: 'tuer', s: 2, ids: ['scarabee_solaire', 'golem', 'scorpion', 'ver'], n: 6, zone: 'cendrecarlate', label: 'Réchauffer l’œuf au combat' }],
    reward: side({ xp: 0.3, gold: 0, mount: { kind: 'dragon', look: 'dragon_bronze' } }),
  },
  s_vol: {
    name: 'Premier vol, premier gadin', zone: 'cendrecarlate', level: 16, giver: 'safira', requires: ['s_oeuf'],
    offer: 'Vole. Pas pour aller quelque part : pour voler. Pique, remonte, laisse-le choisir une fois sur trois. Et passe sous l’Arche Rouge, ou au-dessus. Je saurai si tu as triché : c’est écrit sur la figure.',
    progress: 'Il fatigue moins vite que toi. C’est vexant, et c’est normal.',
    done: 'Voilà la figure dont je parlais. J’ai eu la même. Un matin, il y a longtemps, au-dessus de la mer. Reviens me raconter, de temps en temps.',
    objectives: [{ k: 'faire', what: 'vol', n: 4000, label: 'Mètres parcourus à dos de dragon' }, { k: 'aller', at: 'arche_rouge', label: 'Rejoindre l’Arche Rouge' }],
    reward: side({ choice: pick('rare', 'cape', 'mains', 'jambes') }),
  },
  s_pillards: {
    name: 'Service après-vente', zone: 'cendrecarlate', level: 16, min: 15, giver: 'naim',
    offer: 'Des pillards me volent mes marchandises et me les revendent. Au rabais ! Je pourrais supporter le vol. Pas le rabais. Huit suffiront pour le message.',
    progress: 'Ils disparaissent dans la chaleur. Frappe où ça ne tremble pas.',
    done: 'J’ai récupéré mes tapis. Et deux tapis que je n’avais jamais vus. La justice a parfois du goût.',
    objectives: [{ k: 'tuer', ids: ['bandit_sables'], n: 8, zone: 'cendrecarlate', label: 'Pillards des sables' }],
    reward: side({ gold: 30 }),
  },
  s_eau: {
    name: 'L’eau de Tamarane', zone: 'cendrecarlate', level: 17, min: 16, giver: 'naim', ender: 'isaure', requires: ['s_cheval'],
    offer: 'La régente veut goûter l’eau de l’oasis avant de signer le traité. Fraîche, elle signe. Tiède, elle négocie, et je perds ma chemise. Ton cheval, la gourde, la route. Maintenant.',
    progress: 'Ne la secoue pas. Ne la bois pas. Ne la regarde pas trop.',
    done: 'Fraîche. Naïm a donc tenu parole. C’est très agaçant, j’avais préparé une remarque. Où dois-je signer ?',
    objectives: [{ k: 'livrer', npc: 'isaure', time: 220, label: 'Porter la gourde à Dame Isaure, à cheval' }],
    reward: side({ xp: 0.18, gold: 34 }),
  },
  s_danse: {
    name: 'La danse du sable', zone: 'cendrecarlate', level: 18, min: 17, giver: 'safira',
    offer: 'Un dragonnier touché est un dragonnier qui tombe. On s’entraînait à pied, d’abord. Huit ennemis de suite, sans une marque. Les scorpions sont parfaits : ils sont de mauvaise foi.',
    progress: 'Tu comptes les coups. Compte les respirations.',
    done: 'Pas une marque. Mon instructeur t’aurait dit que c’était médiocre. Il pleurait en cachette, après.',
    objectives: [{ k: 'defi', ids: ['scorpion', 'momie', 'scarabee', 'scarabee_solaire', 'ver', 'golem', 'bandit_sables', 'embaumeur'], n: 8, label: 'Ennemis des dunes vaincus d’affilée sans être touché' }],
    reward: side({ xp: 0.18, choice: pick('epique', 'pieds', 'ceinture', 'poignets') }),
  },
  s_ver_roi: {
    name: 'L’arène du Ver-Roi', zone: 'cendrecarlate', level: 19, min: 18, giver: 'naim',
    offer: 'Chaque caravane paie un chameau au Ver-Roi. C’est une vieille coutume, et les chameaux commencent à en parler entre eux. Son arène est à l’est. Va lui dire que la coutume est finie.',
    progress: 'Le sable se creuse là où il va sortir. Sois ailleurs.',
    done: 'Les chameaux t’ont fait une haie d’honneur. Si. Regarde comme ils crachent droit.',
    objectives: [{ k: 'tuer', ids: ['ver'], name: 'Ver-Roi', n: 1, at: 'arene_ver_roi', label: 'Vaincre le Ver-Roi dans son arène' }],
    reward: side({ xp: 0.2, choice: pick('epique', 'arme', 'jambes', 'bijou') }),
  },

  // ═════════════ CIMES DE GIVREFER
  s_barbe: {
    name: 'L’autre moitié de la barbe', zone: 'givrefer', level: 21, min: 20, giver: 'torvald',
    offer: 'L’ours, c’était une blague. C’est un lycan. Il a ma demi-barbe tressée à la ceinture et il s’en vante. Fouille-les tous. Elle est rousse, elle sent la pipe, et elle me manque le matin.',
    progress: 'Celle-ci est blonde. Tu te moques de moi ?',
    done: 'Oh. Oh, ma belle. Elle a gardé la tresse de ma femme. Tu sais quoi ? Je vais la laisser dans le coffre. L’autre moitié s’est habituée à être seule.',
    objectives: [{ k: 'collecter', ids: ['lycan'], n: 1, pct: 18, item: 'Demi-barbe tressée', label: 'Demi-barbe reprise aux lycans' }, { k: 'tuer', ids: ['loup_givre', 'lycan'], n: 6, zone: 'givrefer', label: 'Bêtes de la meute blanche' }],
    reward: side({ choice: pick('rare', 'tete', 'cou', 'cape') }),
  },
  s_crocs: {
    name: 'Les Dents-Longues', zone: 'givrefer', level: 22, min: 21, giver: 'sigrune',
    offer: 'Je suis née chez les Crocs-de-Fer. Ils m’ont appris à me battre, et à partir. Leur campement est au nord-ouest. Ne les insulte pas, ne les ménage pas. C’est ainsi qu’ils comprennent le respect.',
    progress: 'Si l’un d’eux rit, c’est qu’il t’aime bien. Frappe-le quand même.',
    done: 'Ma tante t’envoie ses compliments et une dent. La sienne. C’est un grand honneur. Ne la porte pas trop près du visage.',
    objectives: [{ k: 'tuer', ids: ['orc_guerrier', 'orc_chaman'], n: 7, zone: 'givrefer', label: 'Orcs Crocs-de-Fer' }],
    reward: side({ gold: 32 }),
  },
  s_raccourci: {
    name: 'Torvald connaît un raccourci', zone: 'givrefer', level: 23, min: 22, giver: 'torvald',
    offer: 'De l’Autel de l’Aurore à la Table des Géants, tout droit. J’ai fait la route cent fois, dont une réveillé. J’ai besoin de quelqu’un qui tape pendant que je cherche le chemin. Je connais le chemin !',
    progress: 'On est passés devant ce rocher. C’est un autre rocher. Ils se ressemblent, c’est une famille.',
    done: 'Et voilà ! Bon, la grande route est à trente pas. Mais avoue que c’était plus vivant.',
    objectives: [{ k: 'escorter', npc: 'torvald', from: 'autel_aurore', to: 'table_geants', ambush: ['loup_givre', 'loup_givre', 'elementaire_givre'], label: 'Accompagner Torvald jusqu’à la Table des Géants' }],
    reward: side({ xp: 0.18, choice: pick('rare', 'epaules', 'gauche', 'mains', 'arme') }),
  },
  s_froid: {
    name: 'Là où le froid habite', zone: 'givrefer', level: 23, min: 22, giver: 'torvald',
    offer: 'Trois endroits où je n’emmène plus personne : la Dent du Silence, l’Épave prise dans le Gel et le Lac Suspendu. Va voir s’ils sont toujours aussi beaux. Moi, j’ai promis à ma femme.',
    progress: 'À la Dent, ne parle pas. Tu verras. Tu ne voudras pas.',
    done: 'Raconte encore le lac. La glace chante toujours ? Bien. Très bien. Je lui dirai.',
    objectives: [{ k: 'aller', at: 'dent_silence', label: 'Gravir la Dent du Silence' }, { k: 'aller', at: 'epave_gel', label: 'Trouver l’Épave prise dans le Gel' }, { k: 'aller', at: 'lac_suspendu', label: 'Voir le Lac Suspendu' }],
    reward: side({ xp: 0.18, gold: 36 }),
  },
  s_bolvar: {
    name: 'Bolvar Mange-Tempête', zone: 'givrefer', level: 24, min: 23, giver: 'torvald',
    offer: 'Bolvar avale les tempêtes. Je l’ai vu. Il ouvre la bouche, et le ciel se vide. Le malheur, c’est quand il éternue. Hivernelle a perdu deux toits. On a aimé les revoir passer, mais bon.',
    progress: 'S’il inspire, recule. S’il expire, prie. Entre les deux, tape.',
    done: 'Tu entends ? Du vent. Du simple vent, tout bête. J’avais oublié que c’était doux.',
    objectives: [{ k: 'tuer', ids: ['givre_geant'], name: 'Bolvar', n: 1, at: 'lac_suspendu', label: 'Vaincre Bolvar Mange-Tempête au Lac Suspendu' }],
    reward: side({ xp: 0.2, choice: pick('epique', 'arme', 'torse', 'anneau1') }),
  },

  // ═════════════ DÉSOLATION D'OBSIDIENNE
  s_refroidir: {
    name: 'Refroidir les braises', zone: 'obsidienne', level: 26, min: 25, giver: 'braisine',
    offer: 'Le magma a décidé de se promener. Il traverse mon camp, il s’assoit sur mes enclumes. Rends-le à l’état solide. J’en ferai des marches.',
    progress: 'S’il gonfle, éloigne-toi. S’il siffle, trop tard.',
    done: 'Douze marches bien plates. Et une treizième un peu bossue. Je l’aime bien, celle-là.',
    objectives: [{ k: 'tuer', ids: ['elementaire', 'salamandre_lave'], n: 8, zone: 'obsidienne', label: 'Créatures de magma' }],
    reward: side({ gold: 36 }),
  },
  s_bord: {
    name: 'Carnet de l’éclaireur', zone: 'obsidienne', level: 26, min: 25, giver: 'eudes',
    offer: 'Mon carnet s’arrête à trois endroits où je n’ai pas osé aller : la Porte Brisée d’Ashkarn, la Coulée du Pendu, le Bord du Monde. Finis-le pour moi. Tu écris comme tu veux, personne ne me relira.',
    progress: 'Au Bord du Monde, ne lance pas de caillou. On attend toujours le bruit.',
    done: '« C’est grand, c’est rouge, et on n’y entend rien. » C’est exactement ça. Tu aurais fait une bonne recrue. De celles qui reviennent, je veux dire.',
    objectives: [{ k: 'aller', at: 'porte_ashkarn', label: 'Passer la Porte Brisée d’Ashkarn' }, { k: 'aller', at: 'coulee_pendu', label: 'Longer la Coulée du Pendu' }, { k: 'aller', at: 'bord_monde', label: 'Atteindre le Bord du Monde' }],
    reward: side({ xp: 0.18, choice: pick('epique', 'pieds', 'cape', 'bijou') }),
  },
  s_obsidienne: {
    name: 'Du premier choix', zone: 'obsidienne', level: 27, min: 26, giver: 'braisine',
    offer: 'Pour ton armure, il me faut du verre de volcan sans bulle. Les golems en ont le cœur plein, les chevaliers de braise aussi. Oui, je sais comment ça sonne. Il m’en faut huit. Tape au centre, pas sur les bords, tu raierais la marchandise.',
    progress: 'Celui-ci a une bulle. Celui-ci aussi. Celui-ci EST une bulle.',
    done: 'Regarde à travers. Tu vois la forge à l’envers ? C’est du premier choix. Vulkhar aurait grogné. De sa part, c’était un bravo.',
    objectives: [{ k: 'collecter', ids: ['golem_obsidienne', 'chevalier_demon'], n: 8, pct: 100, item: 'Cœur de verre noir', label: 'Cœurs de verre noir' }],
    reward: side({ consumables: [['eclat_ambre', 6]], gold: 30 }),
  },
  s_encapuchonnes: {
    name: 'Ceux qui prennent des notes', zone: 'obsidienne', level: 28, min: 27, giver: 'eudes',
    offer: 'Les Prêcheurs se rassemblent au Cercle des Encapuchonnés. Ils nourrissent le dragon avec ce qu’ils trouvent. L’an dernier, ils nous ont trouvés. Souffle leur feu, et reste pour le comité d’accueil.',
    progress: 'Ne les laisse pas finir leurs phrases. C’est la fin qui brûle.',
    done: 'Tout éteint ? Alors ce soir, la fumée ne dira rien à personne. Je vais dormir. Je crois. Je vais essayer.',
    objectives: [
      { k: 'toucher', at: 'cercle_encapuchonnes', say: 'Le feu s’éteint d’un coup. La Voix finit sa phrase dans le noir.', label: 'Souffler le feu du Cercle' },
      { k: 'defendre', s: 1, at: 'cercle_encapuchonnes', waves: [['cultiste_braise', 'cultiste_braise', 'imp_braise'], ['imp_braise', 'imp_braise', 'imp_braise', 'cultiste_braise'], ['chevalier_demon', 'cultiste_braise', 'cultiste_braise']], annonce: 'Des pas dans la cendre. Voici le comité d’accueil.', label: 'Groupes de Prêcheurs repoussés' }],
    reward: side({ xp: 0.2, choice: pick('epique', 'tete', 'mains', 'jambes', 'cou') }),
  },
  s_quarante_un: {
    name: 'Quarante contre un', zone: 'obsidienne', level: 28, min: 27, giver: 'eudes', requires: ['p6_quarante'],
    offer: 'Le grand Rémi en avait fait neuf. Neuf de suite, sans une brûlure. On avait parié ma solde. Fais-en dix. J’aimerais bien qu’il soit battu par quelqu’un qu’il aurait aimé.',
    progress: 'Rémi trichait un peu. Il passait par la gauche.',
    done: 'Dix ! Rémi te doit ma solde. Je te la donne à sa place. Il aurait râlé, puis il aurait payé la tournée.',
    objectives: [{ k: 'defi', ids: ['orc_guerrier', 'orc_chaman', 'chevalier_demon', 'imp_braise', 'elementaire', 'salamandre_lave', 'cultiste_braise', 'golem_obsidienne'], n: 10, label: 'Ennemis d’Obsidienne vaincus d’affilée sans être touché' }],
    reward: side({ xp: 0.2, gold: 60 }),
  },
  s_quarantieme: {
    name: 'Le Quarantième', zone: 'obsidienne', level: 29, min: 28, giver: 'eudes', requires: ['p6_quarante'],
    offer: 'Tu as compté les plaques ? Moi oui. Trente-huit, plus la mienne. Il en manque une. Il marche encore, là-haut, en armure noire, au milieu des autres. C’était le grand Rémi. Le dragon l’a relevé. Je ne peux pas. Toi, tu peux.',
    progress: 'Il frappe comme Rémi, par la gauche. Ne te laisse pas avoir. Moi, je m’y laissais avoir à chaque fois.',
    done: 'Donne la plaque. Voilà. Quarante. Le compte est bon, et je suis le seul à pleurer. C’est normal. C’est à ça que je sers.',
    objectives: [{ k: 'tuer', ids: ['chevalier_demon'], name: 'Quarantième', n: 1, at: 'champ_quarante', label: 'Vaincre le Quarantième au Champ des Quarante' }],
    reward: side({ xp: 0.22, choice: pick('epique', 'arme', 'epaules', 'gauche', 'anneau1') }),
  },

  // ═════════════ APRÈS L'HISTOIRE
  s_faille: {
    name: 'Ce qui déborde', zone: 'hautebrise', level: 30, giver: 'corvin', requires: ['p6_noms'],
    offer: 'On a rendu trois siècles de souvenirs au monde. Il y en a trop. Ils débordent par la Porte des Failles : des couloirs qui n’existent pas, des monstres que quelqu’un a rêvés. Allez-y, et dites-moi comment c’est. J’ai un livre vierge et je suis très impatient.',
    progress: 'Prenez des notes. Ou revenez en vie. Dans l’ordre que vous préférez.',
    done: 'Un escalier qui monte vers le bas ? Merveilleux. Chapitre premier. Vous y retournez demain ?',
    objectives: [{ k: 'faille', n: 3, label: 'Paliers de Faille astrale franchis' }],
    reward: side({ xp: 0, gold: 80, choice: pick('epique', 'arme', 'torse', 'bijou', 'cape') }),
  },
  s_heroique: {
    name: 'Ils se relèvent', zone: 'hautebrise', level: 30, giver: 'isaure', requires: ['p6_noms'],
    offer: 'Les Veilleurs dorment, mais leurs colères restent dans la pierre, et elles ont grossi. Trois d’entre elles menacent la route. Je ne vous donne pas d’ordre. Je vous donne une liste, et un très bon vin.',
    progress: 'Le vin se bonifie. Pas moi.',
    done: 'Trois. J’ai fait graver votre nom sur l’arche, avec les autres. À la craie, pour l’instant : Corvin dit que cela porte malheur de graver les vivants.',
    objectives: [{ k: 'boss', id: '*', n: 3, heroic: true, label: 'Boss vaincus en mode héroïque' }],
    reward: side({ xp: 0, gold: 120, consumables: [['eclat_ambre', 12]], choice: pick('epique', 'arme', 'tete', 'anneau1', 'cou') }),
  },
};
export const QUESTS: Record<string, QuestDef> = Object.fromEntries(Object.entries(defs).map(([id, d]) => [id, { id, min: d.chapter ? Math.max(1, d.level - 1) : d.level, ...d }]));
export const MAIN_CHAIN: string[] = Object.values(QUESTS).filter((q) => q.chapter).map((q) => q.id);
export const objectiveCount = (o: Objective): number => ('n' in o && o.n ? o.n : o.k === 'defendre' ? o.waves.length : 1);
