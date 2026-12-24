# boss

## Résumé
Livré : 12 boss scriptés (src/data/bosses.ts, src/sim/boss/*.ts), chacun avec au moins 5 mécaniques, 1 mécanique héroïque, une signature et un butin propre ; 3 modificateurs de Faille ; robot de combat, atelier vu de dessus, docs/BOSS.md.
Vérifié : 52 tests dans tests/boss.test.ts (fiches, délais d'annonce ≥ 0,6 s au contact et ≥ 1 s pour les zones, normal et héroïque, débutant perdant, expert gagnant, remise en place, mort dans son propre script, Failles). Les 71 tests butin* passent. tsc sans erreur dans mes fichiers.
Tableau : 912 combats, 4 classes, vraies salles de donjon (Failles en arène nue), graines 101 et suivantes jamais jouées pendant les réglages.
Expert à −5 : 80 à 100 % de victoires selon le boss, 169 à 429 s. Moyen au niveau du boss : 100 %, sauf Ignaroth 95 %. Débutant au niveau du boss : 0 victoire sur 240.
Exception : le magicien expert ne bat Ignaroth que 1 fois sur 5 (guerrier, voleur et sylvarque 5/5).
Méthode : boss réglés en plusieurs passes sur les graines 1 à 5, tableau refait sur graines neuves sans retouche ensuite. Une barre de sorts spéciale essayée pour le magicien a été retirée : sur graines neuves elle faisait 13/20 contre 16/20 avec celle de départ.
Corrigé en route : arène centrée sur la salle et non sur le marqueur du boss (des refuges tombaient dans les murs) ; saignements et poisons retirés du boss à la remise en place.

## API
Branchement déjà fait : src/sim/index.ts importe './boss/index', qui inscrit registry.bosses[id] = { init, update, end }, les fiches, les objets d'arène et les statuts. Ordre : le noyau fait apparaître le boss à l'entrée du donjon, appelle init, puis update à chaque pas, puis end(win) à la mort du boss ou à l'échec du héros.

Données (C:/Users/rescue123/Claude/Projects/jeuRPG/src/data/bosses.ts) : BOSSES: Record<string, BossDef> (MonsterDef + titre, entree, victoire, signature, mecaniques[{nom, desc, type, phase, heroique?}], butin[], niveau, codex) ; OBJETS_BOSS ; STATUTS_BOSS.
Noyau (src/sim/boss) : combat.ts exporte Combat, enCours: WeakMap<SimApi, Combat>, coup(coef, ecole, plus) et les formes cercle/anneau/cone/ligne ; faille.ts exporte MODIFICATEURS et modifieFaille(b).
Mode héroïque et Faille : sim.enter(id, { heroic, tier }), lus par SimApi.heroic et SimApi.tier. Modificateurs actifs aux paliers 1, 3 et 6.
Champs facultatifs ajoutés aux contrats : MonsterDef.inerte, MonsterDef.decor (clé du kit public/assets/donjon, ou du catalogue decor si elle contient « / »), SimApi.heroic, SimApi.tier.

Robot (src/labs/boss_robot.ts) : combat(boss, classe, 'expert' | 'moyen' | 'debutant', { graine, heroique, palier, reel }): Bilan ; duel(...) pour avancer pas à pas.
Commandes : npx tsx tools/boss-robot.ts (réécrit docs/BOSS.md, environ 7 min) ; npx tsx tools/boss-robot.ts grolk,ossevain expert 3 reel ; npx tsx tools/boss-robot.ts grolk expert guerrier 1 h.
Atelier : /lab.html?m=boss&boss=ignaroth&cls=guerrier&planche=1&n=15&reel=1&heroique=1. Captures : captures/boss/planche_{kharzul,amenkhar,ignaroth}.png.

## Faiblesses
- L'objectif « chaque boss battu 5 niveaux plus bas » n'est pas atteint pour le magicien contre Ignaroth : 1/5 au tableau, 2/5 sur une autre série de graines. Le test automatique de l'expert porte sur guerrier, voleur et sylvarque et demande 2 classes sur 3 : il ne signale pas ce cas.
- Cinq combats par case : un écart d'une ou deux victoires entre classes relève du hasard. Héroïque et Faille ne reposent que sur 2 combats par classe, soit 8 par boss.
- Quatre classes sur l'ensemble ont été jouées (guerrier, voleur, magicien, sylvarque). Les autres, dont le prêtre, ne sont pas mesurées.
- Tout est mesuré par un robot, aucun humain n'a joué. Son temps de réaction (0,2 s pour l'expert) et ses oublis sont des hypothèses.
- Au niveau du boss, le joueur moyen gagne presque toujours. Le mode héroïque au niveau 30 n'est guère plus dur pour lui (88 à 100 %) : à durcir si l'on veut un vrai défi.
- La difficulté ne monte pas régulièrement : Fenrath et Ymirok (100 % pour l'expert) passent mieux que Kharzul (85 %), pourtant de plus bas niveau.
- Grolk et Ossevain ne peuvent pas être testés à −5 : l'expert y est au niveau 1, soit −2 et −4.
- Combats longs à −5 : jusqu'à 495 s contre Tissombre avec le sylvarque, près de la montée de rage à 540 s.
- La règle « aucun dégât inévitable au-dessus de 3 % de la vie » a guidé l'écriture, mais aucun test ne la mesure.
- Failles mesurées en arène nue, pas dans leur vrai décor. Rendu 3D, effets et sons des boss non vérifiés en jeu : je n'ai regardé que la vue de dessus de trois boss.

## Besoins
- Effets visuels : les noms autel_solaire, puits_ombre et rayon_lune n'apparaissent nulle part dans src/view. Ce sont des stations ou refuges que le joueur doit voir.
- Vue des acteurs : je n'ai trouvé dans src/view aucune lecture de a.ai.vol (altitude d'Ignaroth en vol). Vérifier aussi que Fenrath disparaît quand il porte le statut de disparition.
- Codex : aucun fichier hors de src/data/bosses.ts ne lit encore BOSSES[id].mecaniques, titre, signature et butin.
- Interface : barre de sort du boss pendant les incantations (interruption), textes d'annonce, icônes statut/<id> pour STATUTS_BOSS.
- Donjons : garder une salle de kind 'boss' dans rooms (elle sert de centre d'arène) et laisser son milieu dégagé.
- Classes : dégâts du magicien au niveau 30 à revoir, estimés plus tôt à environ 0,6 fois la référence ; c'est la cause probable de ses échecs contre Ignaroth.
- Vue : les objets d'arène utilisent maintenant les clés oeufs, obelisque, sarcophage, brasero et pieu_obsidienne du kit de donjon. ObjetBody sait lire ce type de clé, mais l'affichage en jeu reste à contrôler.

## Crédits

