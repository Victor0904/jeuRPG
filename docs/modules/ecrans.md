# ecrans

## Résumé
Les 9 écrans de la mission sont livrés dans C:/Users/rescue123/Claude/Projects/jeuRPG/src/ui/screens : titre, création, chargement, carte monde/donjon, journal, codex, pause et options, tutoriel et sous-titres, fin de l'histoire.
Types et tests : npx tsc --noEmit donne 0 erreur sur tout le projet ; tests/ecrans.test.ts passe 24/24 (logique seulement).
Vrai jeu (Chromium, profil vierge) : titre, nouvelle partie, création 3D, chargement (4 à 100 %) et jeu s'enchaînent sans panne. Conseil du début, pause, carte, journal et codex s'ouvrent au clavier.
Manette SIMULÉE : parcours de 23 contrôles réussi en atelier (pause, options, codex, journal, carte avec voyage, fin, réattribution). Titre et création n'y sont pas.
Défaut corrigé, carte : 64 ms par image à cause du fond repeint en continu. Il est passé au compositeur, la carte coûte environ 0,3 ms de JS par image (mesuré sur RTX 5070).
Défaut corrigé, manette : la croix choisissait un lieu croisé pendant que la vue glissait vers l'autel. 5 essais sur 5 bons après correction.
Autres corrections : or illisible dans le journal, message d'échange de touches coupé, réattribution qui avalait le bouton de validation.
Fin : se déclenche une seule fois, quand p6_noms est rendue et toute fenêtre refermée. Vérifié avec un événement simulé, pas en jouant l'histoire.
Option « Adoucir les éclairs » RETIRÉE : aucun module ne la lisait, elle aurait faussement rassuré un joueur photosensible.
78 captures dans captures/ecrans, chaque écran en 1920×1080 et 1366×768, relues surtout en planches-contact réduites.

## API
Tout est déjà branché dans src/game.ts par l'orchestrateur, rien à ajouter pour que cela tourne.
- index.ts : creeEcrans(racine, { fin?: () => void }) rend un ViewSystem « ecrans » (tutoriel, sous-titres, brouillard d'exploration, détection de la fin). À pousser dans les systèmes après le HUD.
- titre.ts : creeTitre(racine, { joue(slot, etat), cree(slot), options(), scene?, direct?, version? }). scene = point d'accroche pour une scène 3D du monde ; sans elle, illustration animée.
- creation.ts : creeCreation(racine, { fait(choix), retour(), sans3d? }). Repli sans 3D prévu.
- chargement.ts : creeChargement(racine) rend { el, debut, progres(0..1, texte), suit, fin, ouvert }.
- carte.ts : creeCarte(racine, sim, { fermee?, voyage?(poi) }) ; chargeCarte() précharge ; repere(sim) lit le repère personnel. commun.ts : cibleCarte.quete = quête que la prochaine carte doit montrer.
- quetes.ts : creeQuetes(racine, sim, { ouvre?, fermee? }) ; codex.ts : creeCodex(racine, sim, { fermee? }).
- menu.ts : creeMenu(racine, sim, { ouvre(nom), options(), sauve(), quitte(), fermee? }).
- options.ts : creeOptions(racine, profil, { entrees?, fermee? }).
- fin.ts : creeFin(racine, sim, { quitte, fermee? }).
- reglages.ts : reglages, regle, surReglages(fn), brancheReglages(toile).
Chaque creeX rend un objet avec ferme().
Ateliers : /lab.html?m=ecrans&e=titre|creation|chargement|carte|donjon|quetes|codex|menu|options|tuto|soustitres|fin (options : part, niv, cls, fond, c=<conseil>, manette).

## Faiblesses
- Aucune vraie manette branchée : tout est vérifié avec une manette simulée. Vibrations, sticks réels et glyphes selon la marque restent à essayer. Le titre et la création n'ont pas eu de parcours manette automatique dans cette dernière passe.
- La fin n'a pas été atteinte en jouant : déclenchement testé par un événement simulé, écran testé en atelier.
- Performances mesurées seulement sur une RTX 5070 avec un navigateur sans limite d'images : rien n'est prouvé sur une carte modeste ou intégrée.
- Le parcours manette (23 contrôles) et mes scripts de capture sont dans le dossier temporaire, pas dans le projet : les tests Vitest ne couvrent pas la navigation, une régression passerait inaperçue.
- Les parcours automatiques ne tournent que dans Chromium : ni Firefox ni Safari essayés. Le rendu du filtre daltonisme sur la scène 3D en jeu et son coût n'ont pas été mesurés.
- Il n'y a plus de réglage contre les éclairs lumineux : manque réel pour les joueurs photosensibles tant que la vue ne le gère pas.
- Le premier départ a pris 27,9 s dans le vrai jeu (machine partagée, tout le chargement compris) : long, même si la barre avance vraiment.
- Visuel : la page Confort des options est assez vide, l'onglet Accomplies du journal affiche encore l'aide « Suivre » qui n'y sert à rien, et l'écran de fin réutilise une illustration fixe animée plutôt qu'une scène 3D.

## Besoins
- input : sur clavier AZERTY la carte est sur la touche physique KeyM, affichée « , ». La touche marquée M (code Semicolon) ne l'ouvre pas, d'après la table des touches. À confirmer puis associer.
- view/vfx et view/sky : gérer une atténuation des éclairs et explosions plein écran ; je remettrai alors l'option « Adoucir les éclairs » dans Confort.
- hud : afficher le repère personnel posé sur la carte (sim.state.stats.repere_x / repere_z) sur la boussole et la mini-carte. Aujourd'hui seule ma carte le lit.
- Orchestrateur : jouer ou simuler l'histoire jusqu'à p6_noms dans le vrai jeu pour confirmer l'enchaînement dialogue puis écran de fin.
- Orchestrateur : redémarrer le serveur Vite commun quand c'est possible, pour que les nouveaux ateliers soient listés (je les ai chargés en contournant la liste).
- Facultatif, monde/rendu : fournir une scène 3D pour l'accroche « scene » de creeTitre.

## Crédits
- Aucun asset externe téléchargé. Illustrations, 66 portraits du codex et lanterne de la fin sont des rendus faits avec le moteur et les kits déjà présents dans le projet (Quaternius, KayKit), dont les licences figurent déjà dans CREDITS.md.
