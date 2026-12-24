# entrees

## Résumé
1. Livré dans C:/Users/rescue123/Claude/Projects/jeuRPG : src/input/{index,manette,reglages}.ts, src/view/camera.ts, src/labs/entrees.ts, tests/entrees.test.ts, tests/entrees_camera.test.ts, captures/entrees/.
2. Tests : 47/47 (28 entrées, 19 caméra). npx tsc --noEmit : aucune erreur dans mes fichiers.
3. Entrées vérifiées dans Chromium avec vrai clavier et vraie souris : pointeur capturé sans porter de coup, marche, sprint, attaque, Tab (appui et maintien), molette. Manette simulée : 40 attaques sur 40 appuis de 12 et 40 ms, la moitié à environ 30 i/s ; débranchement et navigation de menu corrects.
4. Fluidité mesurée sans rendu, à cadence irrégulière (7 à 33 ms). Corrigé : saut de 112 m/s à l'atterrissage du dragon, arrêt net au changement de cible, contact avec un mur ramené de 44 à 22 m/s.
5. Obstacles : promenades aléatoires dans un vrai donjon (60 s) et quatre régions du vrai relief. Jamais dans un mur du donjon ; sous le sol : 2 cm tolérés en donjon, jamais dehors. Contre-épreuve faite : sans collision, ces tests échouent.
6. Au moins trois passes visuelles sur les planches : cible basse visible par-dessus le héros, recul selon la taille du boss, intro en contre-plongée (contrôlée sur 5 boss), dialogue resserré, dragon moins petit en piqué.
7. Autres bugs corrigés : abréger l'intro déclenchait une attaque ; traverser sa cible faisait pivoter la vue à 350°/s ; dos au mur, la caméra entrait dans le mur.
8. Contrôlé dans le vrai jeu (/?essai=guerrier&zone=ambrelune) : pointeur, course et cadrage corrects, caméra à 0,10 ms par image (captures jeu_village.png et jeu_course.png).
9. Atelier jouable : /lab.html?m=entrees, avec 13 scènes (&scene=), &planche=9 (images réparties), &courbes=1 (fluidité), &corps=0 (capsules), &lieu=monde.

## API
MISE EN PLACE (src/game.ts le fait déjà)
const e = new Entrees(new Profil()); e.branche(canvas) renvoie la fonction de débranchement ; const cam = new CameraJeu(e.profil.reglages); cam.init(ctx); cam.enter(espace, donnees, sim) à chaque changement de lieu.

À CHAQUE IMAGE, dans cet ordre
1) e.contexte = menuOuvert ? 'menu' : 'jeu'
2) const it = e.maj(dt, sim, cam)   // Intent persistant ; appelle cam.regarde
3) pas de simulation : sim.step(1/60, it)
4) pour chaque événement : cam.onEvent(ev, sim); e.onEvent(ev, sim)
5) cam.update(dt, sim, alpha) AVANT les autres systèmes de vue

ENTREES (src/input/index.ts) : intent, regard, appareil ('clavier' | 'manette'), pointeur, contexte ; rappels surCommande(c) (fenêtres, 'menu' aussi à la perte du pointeur, de la fenêtre ou de la manette), surNavigation(n) (seulement pour les écrans sans ouvreCouche()), surManette(branchee) ; ecoute(appareil): Promise<string[] | null> et enEcoute (réattribution) ; vibre(fort, faible, ms) ; verrouille() ; pleinEcran(oui?) ; relacheTout(). Pour les tests : manettes, appuie, relache, souris, molette, sonde.
Exports : Entrees, Profil, REGLAGES, COURT = 0.22, LONG = 0.35, types Navigation, Regard, Oeil.

PROFIL (src/input/reglages.ts) : reglages, clavier, manette, change?, sauve(), affecte(appareil, commande, accord) → commande dérangée ou null, touchesOrigine(appareil), reglagesOrigine(). Constantes pour l'écran d'options : CURSEURS, CASES, NOMS, NAVIGATION. Clé localStorage 'ambrelune.commandes'.

CAMERA (src/view/camera.ts) : CameraJeu implements ViewSystem, Oeil. yaw, pitch, viseeYaw, viseePitch, distance, cinema ; dialogue(acteur | null), introBoss(acteur) (automatique sur 'boss_debut'), passe(), derriere(sim), instantane(), tremble(force, duree), coupDeZoom(degres, duree, T). Utilitaires exportés : Ressort, suit, bruit.

ATELIER (src/labs/entrees.ts) : partie(world, state, camera, auto), SCENES et terrainEssai() rejouent une scène sans rendu dans un test.

## Faiblesses
- Aucune vraie DualSense testée : manette simulée seulement. Le repli sans mappage standard (Firefox, HID brut) et la force réelle des vibrations restent à essayer sur le matériel.
- Firefox et Safari non essayés. L'apprentissage des lettres AZERTY sans getLayoutMap n'est pas contrôlé dans un vrai navigateur.
- Confort jugé sur des séries d'images et des courbes, pas par un joueur : sensibilités, délais et amplitudes sont des réglages de départ à affiner manette en main. Pas de vidéo.
- Une rotation rapide tout contre un long mur donne encore une pointe de rapprochement d'environ 22 m/s : lisible, mais perceptible.
- Au corps à corps, le héros cache encore en partie une cible basse (loup) à certains instants.
- Space.ray ignore les troncs, piliers fins et petits rochers (rayon d'environ 1 m ou moins) : la caméra peut les traverser brièvement.
- Le plan de dialogue est contrôlé en atelier seulement, car le jeu ne l'appelle pas encore. L'intro de boss n'a pas été vue dans une vraie salle de donjon rendue.
- Certaines planches (cheval, colosse, dialogue, pente, épaule, esquive, mort, course) et courbes datent d'avant les derniers réglages fins de collision et de verrouillage.

## Besoins
- Assemblage (src/game.ts) : appeler cam.dialogue(acteur) à l'ouverture d'un dialogue et cam.dialogue(null) à sa fermeture. Aucun appel aujourd'hui, donc le plan de dialogue ne se voit pas. Acteur : celui dont a.ai.npc.id est l'identifiant de l'habitant.
- HUD : masquer le réticule et l'invite d'interaction tant que cam.cinema est vrai.
- Acteurs (src/view/actors/index.ts, ligne 109) : le fondu du héros quand la caméra est proche (d < 1.1) se mesure depuis ses pieds, il ne se déclenche donc presque jamais. Le mesurer depuis la tête (y + 1,6).
- Noyau (src/sim/player.ts, cycle) : faire boucler la recherche sur 360°. Elle s'arrête à 180° d'un côté ; Entrees contourne en repartant de l'autre côté.
- Écran d'options : construire les réglages avec CURSEURS, CASES et NOMS, réattribuer avec entrees.ecoute puis profil.affecte, et ignorer ses propres clics tant que entrees.enEcoute est vrai (aucun usage trouvé dans src/ui).

## Crédits

