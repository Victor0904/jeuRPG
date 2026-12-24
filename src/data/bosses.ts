// Les 12 boss : fiche, textes, mécaniques pour le Codex, butin propre. Leur comportement est dans src/sim/boss/.
import type { AbilityDef, AnimTag, DungeonId, MonsterDef, School, Slot, StatusDef } from '../sim/types';

/** Réponse attendue du joueur : donne l'icône et la couleur du Codex. */
export type Reponse = 'esquive' | 'parade' | 'interruption' | 'refuge' | 'station' | 'renforts' | 'piege';
export interface Mecanique { nom: string; desc: string; type: Reponse; phase: number; heroique?: boolean }
/** Objet épique nommé, propre au boss : sa matière ou son type d'arme s'adapte à la classe. Ses légendaires sont dans powers.ts, champ source. */
export interface ButinBoss { name: string; slot: Slot; tint: [string, string]; flavor: string; chance: number }
export interface BossDef extends MonsterDef {
  titre: string; niveau: number; instance: DungeonId;
  /** durée de l'animation d'entrée du modèle (s) : aucun coup avant sa fin */
  arrivee: number;
  entree: string; victoire: string; signature: string;
  mecaniques: Mecanique[]; butin: ButinBoss[];
}

/** Sort à incantation visible, donc interruptible. L'effet est joué par le script du boss. */
const sort = (id: string, name: string, desc: string, cast: number, anim: AnimTag, school: School): AbilityDef =>
  ({ id, name, desc, icon: 'sort/' + id, school, level: 1, cd: 0, cast, lock: 0, range: 99, target: 'aucune', anim, actions: [], tags: ['boss', 'interruptible'] });
const m = (nom: string, type: Reponse, phase: number, desc: string, heroique?: boolean): Mecanique => ({ nom, type, phase, desc, ...(heroique ? { heroique } : {}) });

type Fiche = Omit<BossDef, 'id' | 'family' | 'scale' | 'ai' | 'aggro' | 'loot' | 'xp' | 'dungeons' | 'model' | 'abilities'> & { abilities?: AbilityDef[] };
const fiches: Record<string, Fiche> = {
  grolk: {
    name: 'Grolk', titre: 'Contremaître de Cuivre-Creux', niveau: 3, instance: 'cuivre_creux', arrivee: 3.6, radius: 1, height: 3, hp: 0.96, dmg: 1.45, speed: 5, armor: 60, resist: { feu: -10 },
    entree: '« Encore un curieux ? À la mine ! Et sans la paie ! »', victoire: 'La mine de Cuivre-Creux est libre.',
    signature: 'Il charge tout droit. Les murs aussi vont tout droit.',
    codex: 'Trois fois plus gros que ses cousins, deux fois plus fort, et bien décidé à ce que ça se sache. Grolk paie ses mineurs en coups de pied et compte les journées en barils de poudre.',
    abilities: [sort('grolk_appel', 'À la pioche !', 'Appelle des mineurs puglins.', 2.8, 'cri', 'physique')],
    mecaniques: [
      m('Coups de pioche', 'esquive', 1, 'Deux coups larges devant lui. Passez sur son flanc.'),
      m('Masse du contremaître', 'esquive', 1, 'Un grand cercle s’allume au sol. Sortez-en : la pioche reste plantée 2 secondes, frappez !'),
      m('Charge de wagonnet', 'piege', 1, 'Il fonce en ligne droite. Écartez-vous au dernier moment : il s’assomme contre la paroi et sa Rupture bondit.'),
      m('Barils de poudre', 'piege', 1, 'Des barils tombent, mèche allumée. Attirez Grolk à côté, ou faites-les sauter d’un coup quand il passe.'),
      m('À la pioche !', 'interruption', 1, 'Il appelle ses mineurs. Un coup lourd ou un sort d’interruption lui coupe la parole.'),
      m('Éboulement', 'esquive', 2, 'La voûte s’effondre sur vos pas. Restez en mouvement.'),
      m('Heures supplémentaires', 'piege', 1, 'Trois charges d’affilée, de plus en plus rapides. Seule la dernière l’assomme.', true),
    ],
    butin: [
      { name: 'Ceinturon du Contremaître', slot: 'ceinture', tint: ['#5c4a34', '#c97a3a'], flavor: 'Quatorze trous de plus que nécessaire.', chance: 0.16 },
      { name: 'Lampe de fond', slot: 'bijou', tint: ['#8a5a2c', '#ffd97a'], flavor: 'Elle éclaire surtout ce qu’on préférait ne pas voir.', chance: 0.16 },
    ],
  },
  ossevain: {
    name: 'Sire Ossevain', titre: 'Chevalier sans repos', niveau: 5, instance: 'crypte', arrivee: 3.4, radius: 0.75, height: 2.6, hp: 0.98, dmg: 1.38, speed: 5, armor: 100, resist: { ombre: 40, sacre: -20 },
    entree: '« J’ai juré de garder cette crypte. La mort n’a pas délié mon serment. »', victoire: '« Enfin… relevé de ma garde. »',
    signature: 'Le Jugement du preux : un seul coup, qui se rend coup pour coup.',
    codex: 'Il a gardé la porte vingt ans de son vivant et trois siècles depuis. Il salue avant de frapper. Rendez-lui la politesse, au moment exact où sa lame descend.',
    abilities: [sort('ossevain_levee', 'Levée des morts', 'Relève deux squelettes.', 2.8, 'invoque', 'ombre')],
    mecaniques: [
      m('Taille du serment', 'parade', 1, 'Coup bordé de laiton : une attaque légère juste avant l’impact le pare.'),
      m('Triple serment', 'parade', 1, 'Deux coups à parer, puis un tournoiement à esquiver. Parer les deux premiers brise l’enchaînement.'),
      m('Garde d’os', 'piege', 1, 'Bouclier levé, il encaisse presque tout. Frappez dans son dos ou d’un coup lourd pour ouvrir sa garde.'),
      m('Croix funèbre', 'esquive', 1, 'Quatre lignes de feu noir, puis quatre autres entre elles. Avancez d’un huitième de tour.'),
      m('Jugement du preux', 'parade', 1, 'Il salue, puis abat son épée. Paré, le coup se retourne contre lui : la plus grande ouverture du combat.'),
      m('Levée des morts', 'interruption', 2, 'Deux squelettes se relèvent si vous le laissez finir.'),
      m('Dernier glas', 'refuge', 3, 'Les chandelles s’éteignent. Seuls les cercles de lumière protègent.'),
      m('Duel fantôme', 'esquive', 1, 'Son double spectral frappe depuis le côté opposé, une seconde après lui.', true),
    ],
    butin: [
      { name: 'Écu du Portier', slot: 'gauche', tint: ['#8a8578', '#d9b45a'], flavor: 'Trois siècles d’entailles, toutes du même côté.', chance: 0.16 },
      { name: 'Cape de la Longue Veille', slot: 'cape', tint: ['#3a3f4a', '#d9c49a'], flavor: 'Mitée, froide, et parfaitement repassée.', chance: 0.16 },
    ],
  },
  tissombre: {
    name: 'Tissombre', titre: 'Reine d’Ambre-Noir', niveau: 7, instance: 'ambre_noir', arrivee: 3.9, radius: 1.6, height: 2.4, hp: 0.6, dmg: 1.44, speed: 6, armor: 70, resist: { nature: 40, feu: -20 },
    entree: 'Quelque chose descend du plafond, sans un bruit.', victoire: 'Les fils d’Ambre-Noir retombent, inertes.',
    signature: 'Le fil d’attache : elle vous ramène à elle, sauf si le fil casse.',
    codex: 'Les mineurs cherchaient de l’ambre. Ils ont trouvé une salle entière de soie, tendue comme un instrument. Quand on touche un fil, quelqu’un écoute.',
    mecaniques: [
      m('Crochets', 'esquive', 1, 'Deux morsures rapides et venimeuses devant elle. Le poison se cumule.'),
      m('Toiles gluantes', 'esquive', 1, 'Trois toiles restent au sol et engluent. Gardez-vous un chemin libre.'),
      m('Chute du plafond', 'esquive', 1, 'Elle disparaît. Son ombre vous suit, puis se fige : c’est là qu’elle tombe, une seconde plus tard.'),
      m('Fil d’attache', 'piege', 1, 'Un fil vous tire vers ses crochets. Courez, roulez, éloignez-vous : le fil casse et la reine bascule.'),
      m('Pluie de venin', 'esquive', 1, 'Trois éventails de gouttes. Les trous changent de place à chaque salve.'),
      m('Ponte', 'renforts', 2, 'Chaque œuf écrasé avant l’éclosion remplit la Rupture. Chaque œuf oublié donne deux petites.'),
      m('Rosace', 'esquive', 3, 'La toile vibre au centre, puis au bord, puis au centre. Suivez le rythme.'),
      m('Veuvage', 'esquive', 2, 'Trois chutes du plafond d’affilée.', true),
    ],
    butin: [
      { name: 'Mante de soie noire', slot: 'cape', tint: ['#24222a', '#d08a2c'], flavor: 'Ne la pliez pas. Elle se plie toute seule.', chance: 0.16 },
      { name: 'Chausses de la Tisserande', slot: 'jambes', tint: ['#3a2b30', '#d08a2c'], flavor: 'Huit trous pour les jambes. Six sont recousus.', chance: 0.16 },
    ],
  },
  sylvain: {
    name: 'Vieux-Sylvain', titre: 'Gardien du Sanctuaire', niveau: 10, instance: 'racines', arrivee: 4.4, radius: 1.7, height: 6, hp: 1.2, dmg: 1.3, speed: 3.4, armor: 160, resist: { feu: -25, nature: 50 },
    entree: '« Mille automnes… et toujours des haches. »', victoire: 'Le sanctuaire soupire. Une feuille verte tombe à vos pieds.',
    signature: 'Ses racines vous suivent. Jusqu’à son propre tronc, s’il le faut.',
    codex: 'On venait se marier sous ses branches. Puis la sève a noirci. Il se souvient encore des prénoms, mais plus de ce qu’on fait des gens.',
    abilities: [sort('sylvain_seve', 'Sève de vie', 'Referme ses plaies : rend 6 % de sa vie.', 3, 'canalise', 'nature')],
    mecaniques: [
      m('Grands balayages', 'esquive', 1, 'Une branche, puis l’autre. Changez de côté entre les deux.'),
      m('Racine traqueuse', 'piege', 1, 'Une racine court après vous sous la terre. Faites-la passer sous Sylvain : son écorce se fend et il subit 30 % de dégâts en plus.'),
      m('Étreinte', 'esquive', 1, 'Cinq touffes de racines jaillissent autour de vous et clouent sur place, juste avant un écrasement.'),
      m('Sève de vie', 'interruption', 1, 'Il se soigne s’il termine son incantation.'),
      m('Colère de la forêt', 'esquive', 1, 'Trois ondes, du tronc vers le bord. Avancez vers lui dès que la première a éclaté.'),
      m('Jeunes pousses', 'renforts', 2, 'Trois pousses le nourrissent. Coupez-les vite, chacune remplit la Rupture.'),
      m('Chute des feuilles', 'esquive', 2, 'Des feuilles tranchantes en spirale. Tournez dans le même sens qu’elles.'),
      m('Spores', 'esquive', 2, 'Un nuage vous suit puis éclate et reste au sol. Allez le déposer dans un coin.', true),
    ],
    butin: [
      { name: 'Épaulières d’écorce vive', slot: 'epaules', tint: ['#5a4028', '#8cc152'], flavor: 'Elles refleurissent au printemps. Prévenez votre tailleur.', chance: 0.16 },
      { name: 'Alliance des Racines', slot: 'anneau1', tint: ['#6e3b22', '#8cc152'], flavor: 'Deux initiales, gravées par des gens très heureux.', chance: 0.16 },
    ],
  },
  goulbrak: {
    name: 'Goulbrak', titre: 'Le Trop-plein des Galeries', niveau: 12, instance: 'galeries', arrivee: 3.6, radius: 1.7, height: 4, hp: 1.2, dmg: 1.42, speed: 4.2, armor: 80, resist: { nature: 40, physique: 10, givre: -20 },
    entree: 'La vase se dresse. Elle a des yeux, et beaucoup de casques à l’intérieur.', victoire: 'La vase s’écoule. Au fond, les casques cessent enfin de cogner.',
    signature: 'Ouvrez les deux vannes : ce qui sèche casse.',
    codex: 'Quand les pompes ont lâché, l’eau est montée, puis la vase, puis Goulbrak. Il n’est pas méchant. Il est plein.',
    mecaniques: [
      m('Poings de vase', 'esquive', 1, 'Un revers, puis un écrasement qui laisse une flaque collante.'),
      m('Engloutissement', 'esquive', 1, 'Il aspire tout pendant 3 secondes puis se referme. Courez vers le bord et gardez un dash.'),
      m('Geysers', 'esquive', 1, 'Six jets naissent sous vos pas. Ne vous arrêtez pas.'),
      m('Vannes rouillées', 'station', 1, 'Tenez-vous sur chaque vanne un instant. Les deux ouvertes, sa vase craquelle : 9 secondes de faiblesse.'),
      m('Marée', 'refuge', 1, 'Trois murs d’eau traversent la salle. Chacun a une brèche, marquée en bleu.'),
      m('Division', 'renforts', 2, 'Il éclate en quatre gelées qui rampent vers le centre. Chacune qui arrive le soigne, chacune détruite remplit la Rupture.'),
      m('Bulles toxiques', 'esquive', 1, 'Cinq bulles lentes vous poursuivent et éclatent au contact.', true),
    ],
    butin: [
      { name: 'Bottes d’égoutier', slot: 'pieds', tint: ['#4a5a3c', '#b0b08a'], flavor: 'Étanches. C’est tout ce qu’on leur demande.', chance: 0.16 },
      { name: 'Casque trouvé dedans', slot: 'tete', tint: ['#5a6650', '#9aa66f'], flavor: 'Il y a un nom à l’intérieur. Ce n’est pas le vôtre.', chance: 0.16 },
    ],
  },
  nymvara: {
    name: 'Nymvara', titre: 'Prêtresse des Marées', niveau: 15, instance: 'temple', arrivee: 4, radius: 0.8, height: 2.9, hp: 1.14, dmg: 1.48, speed: 5.4, armor: 90, resist: { givre: 40, foudre: -20 },
    entree: '« Le temple a coulé pour vous fuir. Vous l’avez suivi. »', victoire: 'L’eau redevient de l’eau.',
    signature: 'La Grande Marée noie tout. Il reste trois bulles d’air, puis deux, puis une.',
    codex: 'Elle priait pour que la mer monte. Une prière exaucée, c’est une prière qu’on n’a plus à faire : depuis, elle s’ennuie, et elle compte vos respirations.',
    abilities: [
      sort('nymvara_cantique', 'Cantique noyé', 'Réduit au silence, rend 4 % de sa vie et appelle trois geysers.', 2.8, 'incante', 'givre'),
      sort('nymvara_noyade', 'Noyade', 'Trois marées partent d’elle et de ses reflets.', 5, 'incante', 'givre'),
    ],
    mecaniques: [
      m('Lances d’écume', 'esquive', 1, 'Trois éventails de lances. Elles s’écartent avec la distance : les trous sont plus larges au loin.'),
      m('Trident', 'parade', 1, 'Un coup à parer, puis un tournoiement à esquiver. Elle recule ensuite.'),
      m('Flux et reflux', 'esquive', 1, 'Près puis loin, ou loin puis près : le texte et le sol vous disent par où commencer.'),
      m('Cantique noyé', 'interruption', 1, 'Interrompez-la, sinon vous perdrez la voix.'),
      m('Tourbillons', 'esquive', 1, 'Ils vous suivent lentement. Tournez large pour les semer.'),
      m('Reflets', 'interruption', 2, 'Trois Nymvara, une seule incante vraiment : celle qui a une barre de sort. Coupez-la avant la noyade.'),
      m('Grande Marée', 'refuge', 2, 'Rejoignez une bulle d’air. La roulade ne suffit pas.'),
      m('Courant de fond', 'esquive', 2, 'Le sol vous entraîne vers des remous pendant qu’elle attaque.', true),
    ],
    butin: [
      { name: 'Robe des Hautes Eaux', slot: 'torse', tint: ['#2f5d66', '#cfe0c8'], flavor: 'Toujours un peu humide dans le dos.', chance: 0.16 },
      { name: 'Perle du dernier souffle', slot: 'cou', tint: ['#3c5558', '#e8f0ea'], flavor: 'On entend respirer quand on la porte à l’oreille.', chance: 0.16 },
    ],
  },
  kharzul: {
    name: 'Kharzul', titre: 'Idole de Sang-Soleil', niveau: 17, instance: 'sang_soleil', arrivee: 4, radius: 1.5, height: 4.6, hp: 1.2, dmg: 1.6, speed: 4.6, armor: 260, resist: { feu: 40, givre: -20 },
    entree: 'Les carriers l’ont taillé pour prier. Il a fini par répondre.', victoire: 'Le cœur solaire s’éteint, encore tiède.',
    signature: 'Quand le soleil juge, il ne reste que l’ombre des obélisques.',
    codex: 'Son torse contient un morceau de midi. Les carriers ont pris leur pause à son ombre pendant des générations, jusqu’au jour où l’ombre a bougé.',
    mecaniques: [
      m('Poing du zénith', 'esquive', 1, 'Un impact, puis une onde autour. Sortez du premier, puis revenez dedans.'),
      m('Poings jumeaux', 'parade', 1, 'Deux coups de laiton. Paré deux fois, le colosse vacille.'),
      m('Rayon solaire', 'esquive', 1, 'Un rayon balaie l’arène. Courez avec lui, traversez-le d’une roulade, ou passez derrière un obélisque. Sous 33 %, il y en a deux.'),
      m('Jugement du soleil', 'refuge', 1, 'Tout brûle, sauf l’ombre d’un obélisque, qui éclate ensuite. Ne restez pas à côté.'),
      m('Éclats de grès', 'esquive', 1, 'Des couronnes de pierres avec une brèche, signalée au sol.'),
      m('Puits d’ombre', 'piege', 1, 'Il surchauffe et vous poursuit. Menez-le dans le puits : le grès se fissure. Sinon, il explose.'),
      m('Soleil miniature', 'esquive', 2, 'Un astre vous prend en chasse. Lent, mais très têtu.'),
      m('Éclipse', 'esquive', 1, 'Tout s’inverse : l’ombre brûle. Fuyez les obélisques.', true),
    ],
    butin: [
      { name: 'Cadran de Sang-Soleil', slot: 'bijou', tint: ['#b5713a', '#ffd97a'], flavor: 'Il indique toujours midi. Une fois par jour, il a raison.', chance: 0.16 },
      { name: 'Grèves de grès rouge', slot: 'jambes', tint: ['#a8542c', '#e6c06a'], flavor: 'On marche moins vite. On s’arrête moins souvent.', chance: 0.16 },
    ],
  },
  amenkhar: {
    name: 'Amenkhar', titre: 'Roi-Scarabée', niveau: 20, instance: 'tombeau', arrivee: 4, radius: 0.8, height: 3, hp: 1.2, dmg: 1.54, speed: 5, armor: 150, resist: { ombre: 30, feu: -15 },
    entree: '« Mille ans de silence, et tu entres sans frapper. »', victoire: 'Les bandelettes tombent. Il n’y avait personne dedans.',
    signature: 'Quatre sarcophages. Un seul tremble.',
    codex: 'Il a régné onze ans et préparé sa mort pendant neuf. Tout, dans ce tombeau, est une question qu’il pose. Il déteste qu’on trouve la réponse.',
    mecaniques: [
      m('Crosse et fléau', 'parade', 1, 'Un coup à parer, un revers à esquiver, puis le fléau siffle au loin : collez-vous à lui.'),
      m('Bandelettes', 'esquive', 1, 'Quatre bandes traversent la salle et vous immobilisent, puis un rayon vous vise.'),
      m('Dalles piégées', 'esquive', 1, 'Le sol s’allume en damier. Une seule case à franchir à chaque fois.'),
      m('Malédiction du roi', 'station', 1, 'Vous avez 8 secondes pour vous purifier sur l’autel solaire.'),
      m('Nuée de scarabées', 'renforts', 1, 'Quatre scarabées. Un balayage suffit.'),
      m('Tempête de sable', 'esquive', 1, 'Deux spirales qui se croisent, l’une rapide, l’autre lente.'),
      m('Sarcophages', 'piege', 2, 'Il se cache. Frappez le sarcophage qui tremble. Les autres libèrent des momies.'),
      m('Sablier', 'refuge', 2, 'Le bord s’ensable, puis le centre. Changez de côté quand il se retourne.'),
      m('Décret royal', 'esquive', 2, 'Le damier change six fois, plus vite.', true),
    ],
    butin: [
      { name: 'Bandelettes du scribe', slot: 'poignets', tint: ['#d9c49a', '#2f6f78'], flavor: 'Couvertes d’une écriture serrée. C’est une liste de courses.', chance: 0.16 },
      { name: 'Sceau du Roi-Scarabée', slot: 'anneau1', tint: ['#c99a3f', '#2f6f78'], flavor: 'Il ouvre des portes qui n’existent plus.', chance: 0.16 },
    ],
  },
  ymirok: {
    name: 'Ymirok', titre: 'Le Premier Hiver', niveau: 22, instance: 'givrefer_mine', arrivee: 4.2, radius: 1.5, height: 5.2, hp: 1.26, dmg: 1.35, speed: 4.4, armor: 200, resist: { givre: 60, feu: -20 },
    entree: 'Le géant ouvre un œil. La température tombe d’un coup.', victoire: 'La glace pleure. Quelque part, une source recommence à couler.',
    signature: 'Trois feux contre l’hiver. Vous pouvez en sacrifier un pour faire fondre sa cuirasse.',
    codex: 'Les mineurs de Givrefer creusaient pour trouver du fer. Ils ont trouvé un front. Depuis, ils gardent trois braseros allumés, et ils parlent doucement.',
    mecaniques: [
      m('Grand froid', 'station', 1, 'Le froid s’accumule. À huit cumuls, vous gelez. Un brasero les efface tous.'),
      m('Hache-glacier', 'piege', 1, 'Une longue entaille en ligne. Placez-vous devant un brasero : s’il l’abat dessus, le feu explose et sa cuirasse fond.'),
      m('Balayages', 'parade', 1, 'Droite, gauche, puis un coup de laiton à parer.'),
      m('Piétinement', 'esquive', 1, 'Il saute sur vous, puis deux anneaux de glace s’élargissent. Il écrase les feux qu’il touche.'),
      m('Souffle de givre', 'esquive', 1, 'Un cône qui vous suit lentement. Passez dans son dos.'),
      m('Boules de neige', 'esquive', 1, 'Quatre boules géantes traversent la salle, l’une après l’autre.'),
      m('Grand Blanc', 'refuge', 2, 'Tout gèle, sauf autour des braseros encore allumés.'),
      m('Tombe de glace', 'esquive', 1, 'Des anneaux se referment sur vous. Sortez entre deux éclats.', true),
    ],
    butin: [
      { name: 'Moufles du Premier Hiver', slot: 'mains', tint: ['#6f8798', '#dfe8ee'], flavor: 'Taille géant. On y met les deux mains, et le goûter.', chance: 0.16 },
      { name: 'Braise de Givrefer', slot: 'cou', tint: ['#455a70', '#ff7a2b'], flavor: 'Le quatrième feu. Personne n’en avait parlé.', chance: 0.16 },
    ],
  },
  fenrath: {
    name: 'Fenrath', titre: 'Le Loup Blanc', niveau: 25, instance: 'loup_blanc', arrivee: 4, radius: 0.95, height: 3, hp: 1.32, dmg: 2.1, speed: 6.8, armor: 120, resist: { givre: 30, sacre: -15 },
    entree: '« Cours. C’est meilleur quand ça court. »', victoire: 'La fourrure tombe. Dessous, un homme, qui dit merci.',
    signature: 'La lune le nourrit. Prenez sa place dans la lumière.',
    codex: 'Capitaine de la citadelle, il a fait poser les chaînes lui-même. Elles tenaient très bien. C’est le mur qui a cédé.',
    abilities: [sort('fenrath_hurlement', 'Hurlement de la meute', 'Terrifie et appelle deux loups.', 2.4, 'cri', 'physique')],
    mecaniques: [
      m('Lacération', 'parade', 1, 'Deux griffes à parer, puis un tournoiement à esquiver, en deux secondes.'),
      m('Bonds du prédateur', 'esquive', 1, 'Trois bonds sur votre position. Après le dernier, il est essoufflé.'),
      m('Saignée', 'esquive', 1, 'Une ruée en ligne. S’il mord, il se soigne.'),
      m('Hurlement', 'interruption', 1, 'Moins de deux secondes pour le faire taire, sinon peur et renforts.'),
      m('Traque', 'parade', 1, 'Il disparaît et traverse la salle. Le dernier passage est bordé de laiton : parez-le de face.'),
      m('Rayon de lune', 'station', 2, 'Entrez dans le rayon avant lui. S’il l’atteint, il se soigne et s’enrage.'),
      m('Meute spectrale', 'refuge', 2, 'Des loups fantômes traversent en rangs. Trouvez le trou.'),
      m('Ombre de l’alpha', 'esquive', 1, 'Un second loup, d’ombre, retombe à côté de chaque bond.', true),
    ],
    butin: [
      { name: 'Pelisse du capitaine', slot: 'cape', tint: ['#c9cfd4', '#a5281f'], flavor: 'La doublure porte encore ses galons.', chance: 0.16 },
      { name: 'Hausse-col brisé', slot: 'cou', tint: ['#5f6a72', '#c9963f'], flavor: 'Rompu de l’intérieur.', chance: 0.16 },
    ],
  },
  vulkhar: {
    name: 'Vulkhar', titre: 'Maître de la Forge d’Obsidienne', niveau: 27, instance: 'forge', arrivee: 3.8, radius: 1, height: 3.3, hp: 1.44, dmg: 1.87, speed: 5.6, armor: 260, resist: { feu: 40, givre: -20, sacre: -10 },
    entree: '« Pose tes armes. Non ? Alors je les refondrai avec toi. »', victoire: 'Le marteau tombe. La forge se tait pour la première fois.',
    signature: 'Une lame à blanc plongée dans l’eau froide : tout forgeron connaît la suite.',
    codex: 'Il a forgé l’armure du dragon, puis la sienne, puis il a fermé les rivets de l’intérieur. Depuis, il n’en est pas sorti. Il dit que c’est mieux ajusté comme ça.',
    abilities: [sort('vulkhar_pacte', 'Pacte de braise', 'S’entoure de braise puis embrase toute la forge.', 2.8, 'incante', 'feu')],
    mecaniques: [
      m('Quatre temps de l’enclume', 'parade', 1, 'Parade, esquive, parade, puis des fissures en étoile. Deux parades l’arrêtent avant les fissures.'),
      m('Lame à blanc', 'piege', 1, 'Il bondit trois fois sur vous. Placez-vous dans un bassin puis sortez-en : la trempe brise sa lame.'),
      m('Coulée', 'esquive', 1, 'Des flaques de lave réduisent l’arène. Choisissez où elles tombent.'),
      m('Marteau-météore', 'esquive', 1, 'Le marteau part et revient par le même chemin, plus large.'),
      m('Chaînes ardentes', 'piege', 1, 'Évitez la chaîne, ou tirez assez fort pour la rompre avant la lave.'),
      m('Pacte de braise', 'interruption', 2, 'Interrompez-le. Trop tard ? Brisez le bouclier en 7 secondes ou la forge s’embrase.'),
      m('Lames de forge', 'esquive', 2, 'Trois lames tournent autour de lui. Marchez avec elles.'),
      m('Étau', 'esquive', 2, 'Loin, près, loin. Un pas de danse avec un marteau.'),
      m('Champion forgé', 'renforts', 2, 'Un chevalier de braise rejoint le combat.'),
      m('Pluie d’étincelles', 'esquive', 2, 'Des étincelles tombent sur vous pendant que les lames tournent.', true),
    ],
    butin: [
      { name: 'Tablier du Maître-forge', slot: 'torse', tint: ['#2a2224', '#e0502a'], flavor: 'Les brûlures dessinent une carte. Personne ne sait de quoi.', chance: 0.16 },
      { name: 'Rivet de Vulkhar', slot: 'anneau1', tint: ['#33292a', '#ff7a2b'], flavor: 'Le seul qu’il n’a jamais réussi à fermer.', chance: 0.16 },
    ],
  },
  ignaroth: {
    name: 'Ignaroth', titre: 'Le Dernier Roi du Trône de Braise', niveau: 30, instance: 'trone', arrivee: 3.4, radius: 2.6, height: 5, hp: 1.32, dmg: 1.3, speed: 5.6, armor: 240, resist: { feu: 40, givre: -15 },
    entree: '« J’ai éteint des étoiles. Que veux-tu que je fasse d’une bougie ? »', victoire: 'La braise du trône devient cendre. Au loin, Hautebrise sonne toutes ses cloches.',
    signature: 'Il vole. Les vieux harpons du trône portent encore jusqu’à lui.',
    codex: 'Les rois se sont succédé sur le Trône de Braise. Ignaroth les a tous connus, un par un, assez brièvement. Il n’a jamais voulu régner : il voulait seulement s’asseoir au chaud.',
    abilities: [sort('ignaroth_verbe', 'Verbe de cendre', 'Trois ondes de feu, et sa fureur redouble.', 2.8, 'incante', 'feu')],
    mecaniques: [
      m('Griffes et morsure', 'parade', 1, 'Deux griffes à parer, puis une morsure à esquiver. Restez sur son flanc.'),
      m('Coup de queue', 'esquive', 1, 'Derrière, puis devant. Passez sous lui entre les deux.'),
      m('Souffle de braise', 'esquive', 1, 'Un cône balaie la moitié de l’arène. Allez à contresens et traversez entre deux souffles.'),
      m('Météores', 'esquive', 1, 'Cinq vagues de feu, dont une toujours sur vous.'),
      m('Verbe de cendre', 'interruption', 1, 'Coupez-lui la parole ou subissez trois ondes et sa fureur.'),
      m('Envol et harpons', 'station', 2, 'Il traverse l’arène en crachant le feu. Tenez les trois harpons pour l’abattre : 6 secondes au sol, sans défense.'),
      m('Nova d’obsidienne', 'refuge', 2, 'Des piliers tombent. Un seul endroit est sûr : derrière eux.'),
      m('Tempête d’ailes', 'esquive', 2, 'Le vent vous pousse vers le bord en feu, les boules de feu suivent.'),
      m('Couvée', 'renforts', 3, 'Trois dragonnets. Ne les laissez pas vous encercler.'),
      m('Spirale de feu', 'esquive', 3, 'Quatre bras de feu tournent. Tournez avec eux.'),
      m('Trône embrasé', 'esquive', 4, 'Le bord de l’arène brûle jusqu’à la fin du combat.'),
      m('Ombre d’Ignaroth', 'esquive', 2, 'À chaque passage, son ombre revient à angle droit.', true),
    ],
    butin: [
      { name: 'Griffe du Dernier Roi', slot: 'arme', tint: ['#1f1a1e', '#e0502a'], flavor: 'Encore tiède. Elle le sera toujours.', chance: 0.14 },
      { name: 'Membrane d’aile noire', slot: 'cape', tint: ['#1f1a1e', '#ff7a2b'], flavor: 'Le vent la reconnaît.', chance: 0.16 },
    ],
  },
};

/** Épreuves ajoutées à tous les boss en mode héroïque (src/sim/boss/heroique.ts) */
const DEFIS = [
  m('Marque du défi', 'esquive', 1, 'Un cercle vous suit trois secondes, éclate, puis reste longtemps au sol. Allez le déposer au bord de l’arène.', true),
  m('Étendard', 'renforts', 2, 'À chaque changement de phase, un étendard protège le boss, qui encaisse presque moitié moins. Abattez-le d’abord.', true),
];
export const BOSSES: Record<string, BossDef> = Object.fromEntries(Object.entries(fiches).map(([id, f]) =>
  [id, { id, family: 'boss', model: 'boss_' + id, scale: 1, ai: 'boss', aggro: 18, xp: 1, loot: 'boss', dungeons: [f.instance], ...f, mecaniques: [...f.mecaniques, ...DEFIS], abilities: f.abilities ?? [] } satisfies BossDef]));

/** Objets et créatures d'arène propres aux boss. hp en monstres normaux (1 ≈ 5 s de dégâts d'un joueur moyen). */
const objet = (id: string, name: string, hp: number, radius: number, height: number, model: string, codex: string, o: Partial<MonsterDef> = {}): MonsterDef =>
  ({ id, name, family: 'objet', model, scale: 1, radius, height, hp, dmg: 1, speed: 0, ai: 'brute', aggro: 0, abilities: [], xp: 0, loot: 'aucun', inerte: true, codex, ...o });
export const OBJETS_BOSS: Record<string, MonsterDef> = Object.fromEntries([
  objet('grolk_baril', 'Baril de poudre', 0.05, 0.6, 1.2, 'mimic', 'Haut, bas, fragile, et surtout loin du feu.', { decor: 'props/Barrel' }),
  objet('tissombre_oeuf', 'Œuf de Tissombre', 0.22, 0.8, 0.8, 'slime', 'Il bat, très lentement.', { decor: 'oeufs', tint: 'ombre' }),
  objet('sylvain_pousse', 'Jeune pousse', 0.4, 0.6, 1.4, 'treant', 'Elle ne demande qu’à aider.', { tint: 'mousse', scale: 0.4 }),
  objet('goulbrak_gelee', 'Morceau de Goulbrak', 0.5, 0.8, 1.2, 'slime', 'Il veut rentrer chez lui.', { tint: 'vase', scale: 1.1 }),
  objet('nymvara_reflet', 'Reflet de Nymvara', 0.2, 0.8, 2.9, 'boss_nymvara', 'Froid, transparent, et très convaincu d’être elle.', { tint: 'azur' }),
  objet('kharzul_obelisque', 'Obélisque', 9, 1, 6.5, 'golem', 'Son ombre est la seule de la carrière.', { decor: 'obelisque', tint: 'sable' }),
  objet('amenkhar_sarcophage', 'Sarcophage', 0.35, 0.9, 1.5, 'mimic', 'Fermé de l’intérieur.', { decor: 'sarcophage', tint: 'or' }),
  objet('ymirok_brasero', 'Brasero', 9, 0.7, 1.4, 'elementaire', 'Tant qu’il brûle, l’hiver attend.', { decor: 'brasero', tint: 'braise' }),
  objet('ignaroth_pilier', 'Pilier d’obsidienne', 9, 1.2, 4.5, 'golem', 'Tombé du plafond, et déjà utile.', { decor: 'pieu_obsidienne', tint: 'obsidienne' }),
  objet('boss_etendard', 'Étendard', 0.55, 0.5, 4, 'golem', 'Tant qu’il flotte, son maître tient debout.', { decor: 'perso/banniere', scale: 0.7 }),
].map(o => [o.id, o]));

const statut = (id: string, name: string, kind: 'buff' | 'debuff', dur: number, desc: string, o: Partial<StatusDef>): StatusDef => ({ id, name, kind, dur, desc, icon: 'statut/' + id, ...o });
export const STATUTS_BOSS: Record<string, StatusDef> = Object.fromEntries([
  statut('boss_fissure', 'Fissuré', 'debuff', 6, 'La défense est ouverte : subit 30 % de dégâts en plus.', { taken: 30, vfx: 'armure_fendue' }),
  statut('boss_garde', 'Garde d’os', 'buff', 4, 'Subit 80 % de dégâts en moins. Un coup lourd ou un coup dans le dos brise la garde.', { taken: -80, vfx: 'bouclier' }),
  statut('sursis', 'Sursis', 'buff', 0.5, 'Vient d’encaisser un coup de boss : subit 65 % de dégâts en moins un court instant.', { taken: -65, hidden: true }),
  statut('boss_absent', 'Disparu', 'buff', 6, 'Hors d’atteinte.', { invulnerable: true, stealth: true, hidden: true }),
  statut('boss_ralliement', 'Rallié', 'buff', 9999, 'Son étendard le protège : subit 45 % de dégâts en moins. Abattez l’étendard.', { taken: -45, vfx: 'bouclier' }),
  statut('boss_rage', 'Fureur', 'buff', 12, 'Dégâts +15 % par cumul.', { maxStacks: 8, mods: [{ stat: 'degats', add: 15 }], vfx: 'enrage' }),
  statut('grand_froid', 'Grand froid', 'debuff', 60, 'Ralenti de 3 % par cumul. À 8 cumuls, vous gelez. Un brasero dissipe tout.', { maxStacks: 8, slow: 3, school: 'givre', vfx: 'givre' }),
  statut('malediction_royale', 'Malédiction du roi', 'debuff', 9, 'L’autel solaire peut vous purifier. Faites vite.', { school: 'ombre', vfx: 'ombre' }),
].map(s => [s.id, s]));
