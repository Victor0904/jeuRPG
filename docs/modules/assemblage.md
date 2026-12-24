# assemblage

## Résumé
LIVRÉ : `src/main.ts`, `src/game.ts`, `index.html`, `src/bot/*`, `tools/partie.ts`, `tests/robot.test.ts`, captures dans `captures/assemblage/`.
Contrôles finaux : `npx tsc --noEmit` sans erreur dans mes fichiers, 7 tests du robot sur 7, compilation Vite à blanc réussie (le jeu compilé n'a pas été lancé).
NAVIGATEUR (Chromium, RTX 5070, captures relues) : titre, création, chargement, jeu, pause, options, carte, journal, codex, personnage, talents, grimoire, mort, donjons, boss, « Continuer » (même or, même position), retour au titre. Les 11 systèmes, son et écrans compris, tournent sans panne. L'écran de fin s'ouvre, mais je l'ai déclenché en simulant la dernière quête.
Corrigé en fin de parcours : double chargement au lancement (il bloquait Échap), journal qui ne s'ouvrait pas, sauvegarde désormais immédiate à la fermeture de la page, écran titre resté ouvert sous une partie lancée par l'API.
PARTIES COMPLÈTES niveau 1 à 30, code final, habileté 0,6, graine 1 : 8 classes sur 8 finissent l'histoire, 3 h 58 en moyenne. Voleur 3 h 17, chronolame 3 h 23, guerrier 3 h 47, prêtre 3 h 48, forgerune 3 h 59, démoniste 4 h 00, magicien 4 h 41, sylvarque 4 h 52.
OBJECTIF 2 À 4 H : tenu de justesse par 6 classes, dépassé par le magicien et le sylvarque.
Fluidité : ville 47 à 116 i/s, donjon 125 à 326 i/s, avec des à-coups de 90 à 570 ms (compilation de shaders en pleine partie).

## API
LANCEMENT : `index.html` charge `src/main.ts`, qui crée `new Jeu(toile, racine, voile, panne)` (`src/game.ts`) puis appelle `jeu.titre()`. Aucun autre branchement : chaque module est chargé par son chemin ; absent, il est signalé en console et ignoré.

CLASSE Jeu : `titre(direct?)`, `lance(state: PlayerState, place: SaveSlot | null)` (null = jamais enregistrée), `sauve()`, `mene(options | null)` (robot), `invincibles(on)`, `pannes()`. Champs : `etat` ('titre' | 'creation' | 'chargement' | 'jeu'), `sim`, `stage`, `camera`, `hud`, `entrees`, `fenetres`, `systemes`, `mesures`, `vitesse`.

ORDRE : simulation à pas fixe 1/60 (5 pas au plus par image), événements distribués après chaque pas, puis `update` interpolé de : caméra, rendu, terrain, eau, décor, donjon, acteurs, effets, HUD, écrans, son. Un système en erreur 30 fois est débranché, le jeu continue.

EXPORTS ATTENDUS (présents aujourd'hui) : `ui/screens/{menu,carte,quetes,codex,fin}.ts` → `creeMenu`, `creeCarte`, `creeQuetes`, `creeCodex`, `creeFin`, appelés `(racine, sim, { fermee, quete, carte, ouvre, options, sauve, quitte })` ; `ui/screens/options.ts` → `creeOptions(racine, profil, { entrees })` ; `ui/screens/index.ts` → `creeEcrans(racine, { fin })` ; `audio/index.ts` → `creeSon()`.

API DE TEST `window.__jeu` : `nouvelle(cls, { niveau, zone, race, sexe, rarete, graine, heure, meteo, place })`, `continuer(place)`, `teleporter(nom | {x,z})`, `niveau(n)`, `donner(quoi, n, rarete)`, `equiper(rarete?)`, `heure(h)`, `meteo(k, force)`, `donjon(id, { heroique, palier })`, `boss(id, { heroique })`, `invincible(on)`, `robot(on | options)`, `vitesse(k)`, `etat()`, `perf()` (i/s, médiane, p99, pire image et poste coupable). `window.__ready` passe à true quand la page est prête ; attendre `__jeu.etat().ecran === 'jeu'` avant d'envoyer des touches, car le fondu dure encore environ 1 s.

ADRESSE D'ESSAI : `/?essai=guerrier&niveau=10&zone=hautebrise&heure=10&meteo=clair&race=&sexe=&place=2&donjon=crypte&boss=grolk&robot=1`.

ROBOT (Node et navigateur) : `const r = new Robot(sim, { habilete: 0.6, secondaires: 0.5, graine: 1, branche: 0 }); sim.step(1/60, r.pas()); for (const e of sim.events) r.evenement(e); sim.events.length = 0;`. Résultats dans `r.bilan`, action en cours dans `r.dit`.

BANC : `npx tsx tools/partie.ts magicien --habilete 0.6 --secondaires 0.5 --graine 1 --heures 6 --mur 55 --etat f.json --suit --json bilan.json`. Une partie prend environ 1 à 2 min de calcul ; `--mur` la découpe et `--etat` la reprend.

## Faiblesses
- La durée varie beaucoup d'une série à l'autre pour une même classe, au fil des corrections du robot : sylvarque 4 h 14, 5 h 48, 4 h 15 puis 4 h 52. La dernière série n'a qu'une graine par classe : compter environ 30 min d'incertitude, parfois plus.
- Les autres réglages ont été joués avec une version antérieure du robot, à ne pas comparer finement : guerrier sans quêtes secondaires 2 h 53, guerrier habileté 0,95 3 h 42, chronolame avec toutes les secondaires 3 h 52, prêtre habileté 0,3 4 h 34.
- Le robot n'est pas un humain : il ne lit pas les dialogues, n'explore pas et n'hésite pas. Un vrai joueur sera sans doute plus lent ; aucun humain n'a été chronométré.
- Le robot se bloque encore par moments : 35 blocages sur 8 parties, surtout en combat contre Ymirok, Ossevain et Vieux-Sylvain ou contre un ennemi hors d'atteinte. Il s'en sort seul, mais cela gonfle un peu les durées.
- À-coups non corrigés : jusqu'à 419 ms de calcul sur une image lors des derniers essais, 570 ms auparavant. La cause est dans le module des acteurs, pas dans l'assemblage.
- Démarrage de 21 à 43 s jusqu'au jeu, mesuré sur le serveur de développement avec une machine partagée. Jamais mesuré sur la version compilée.
- Non testés : manette en vrai, Firefox, Safari, petite carte graphique, version compilée lancée dans un navigateur, partie complète jouée de bout en bout dans le navigateur (les parties complètes tournent sous Node).
- Changer de lieu recharge toute la vue derrière l'écran de chargement : 2,2 à 5,7 s à chaque entrée ou sortie de donjon.
- Une visite de donjon en cours n'est pas sauvegardée : la reprise se fait devant l'entrée (le menu pause prévient le joueur).

## Besoins
- ACTEURS (priorité 1) : compiler le corps avant de l'ajouter à la scène dans `ActorsSystem.pret()` (`renderer.compileAsync` avec la cible `post.hdr`), idem pour les ShaderMaterial des effets. C'est la cause des à-coups de 90 à 570 ms.
- QUÊTES (priorité 1) : `s_quarantieme` bloque le joueur. On tue souvent Le Quarantième pendant `p6_quarante`, au même endroit, avant de recevoir la quête, puis il met 10 min à revenir (délai 600 s dans `spawner.ts`). Abandonnée dans 7 parties sur 8. Faire réapparaître le champion quand la quête est acceptée, et appliquer la même règle aux autres quêtes de champion.
- ÉQUILIBRAGE, durée : viser environ 3 h 15 de moyenne, soit 15 à 20 % de moins. Voyage 100 min et combat 122 min par partie. Proposition à mesurer ensuite avec `tools/partie.ts` : cheval 20 % plus rapide et un autel de plus entre Ambrelune et Pont-Vaseux.
- ÉQUILIBRAGE, niveaux trop longs (moyenne des 8 parties) : niveau 13 = 18,9 min, niveau 29 = 14,1, niveaux 8 et 9 = 10,7, niveau 27 = 10,3, contre 6 à 8 pour la plupart des niveaux après le 5. Au 13, le joueur finit des quêtes d'Ambrelune de niveau 8 à 9 puis chevauche jusqu'à Pont-Vaseux : augmenter d'environ 60 % l'expérience des quêtes principales du 12 au 14, d'environ 40 % au 29, d'environ 25 % aux 8 et 9.
- ÉQUILIBRAGE, classes : magicien (4 h 41) et sylvarque (4 h 52) trop lents, voleur (3 h 17) et chronolame (3 h 23) rapides. Essayer +12 à 15 % de dégâts pour le magicien et le sylvarque.
- ÉQUILIBRAGE, forgerune : 48 morts, dont 29 à la Forge et 13 au Trône. Six de ses sorts sont de feu, contre l'Élémentaire de magma (résistance feu 80 %), Vulkhar (60 %) et Ignaroth (70 %). Plafonner la résistance au feu à 40 % ou donner à la classe une part de dégâts physiques.
- ÉQUILIBRAGE, boss : trop faciles pour un joueur moyen. Les 10 boss hors Ymirok et Ignaroth sont battus en 81 combats pour 80 victoires, avec 0 à 2 potions en moyenne. Monter leurs dégâts de 20 à 30 %. Ne pas toucher à Ignaroth (16 essais pour 8 victoires, dont 8 pour la seule forgerune). Ymirok peut tuer un tireur en environ 30 s au niveau 22.
- ÉQUILIBRAGE, butin (série précédente, moyenne par partie) : 90 rares contre 56 communs et 61 épiques. Réduire les rares et les épiques d'environ un tiers pour qu'ils comptent. Or : environ 94 % de ce qui est gagné est dépensé, équilibre correct.
- IA DES BOSS : Sire Ossevain se coince contre un pilier vers (132.7, -3.4) dans la crypte, on peut lui tirer dessus sans risque pendant environ 60 s. Le robot reste aussi immobile en combattant Ymirok (4 parties sur 8) et Vieux-Sylvain (2 sur 8) : vérifier les piliers de leurs arènes.
- RENDU : au combat d'Ignaroth, la résolution dynamique est restée à 0,58 alors que la carte graphique ne prenait que 2,8 ms par image (image floue pour rien, sans doute après un à-coup). Ignorer les pointes isolées et remonter plus vite. En ville, le CPU passe 10 à 15 ms par image, au-dessus du budget de 5 ms (rendu 3 à 7, décor 2 à 3).
- ACTEURS : l'éclair blanc quand on touche un ennemi blanchit tout le corps d'Ignaroth et des grandes araignées. L'atténuer sur les grands monstres.
- HUD : vider les bannières de lieu à `enter`, afficher « Chute » comme cause de mort au lieu du nom du héros, déplacer le pourcentage de vie du boss, caché par le losange du milieu.
- TEXTES : la quête `s_obsidienne` demande « Huit éclats » mais n'en compte que 6.
- MÉTÉO : une nouvelle partie a commencé sous la pluie à 8 h. Forcer un temps clair pendant les 10 premières minutes ferait une meilleure première impression. Depuis un dragon, la brume à pleine force rend le terrain tout blanc.
- CRÉATION (`heros3d`) : en cliquant vite d'une classe à l'autre, deux héros se superposent, dont un en T.
- MISE EN LIGNE (`vite.config.ts`) : retirer `lab.html` des entrées avant la publication, sinon 36 fichiers contenant des ateliers de test partent avec le jeu.

## Crédits

