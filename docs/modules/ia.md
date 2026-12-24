# ia

## Résumé
1. Bestiaire : 52 monstres (plus le caravanier et le chariot du convoi) sur 7 zones et 12 instances, 2 à 4 attaques chacun, 14 affixes, 7 champions dont les noms correspondent aux lieux du monde et aux quêtes.
2. IA : perception, contournement, 3 attaquants au contact au plus, tireurs qui s'essoufflent, soigneurs interruptibles, volants, appel, fuite, retour au camp, garde, tas d'os, ver enfoui, vol d'or, division, réaction aux coups lourds, à la parade et à la Rupture.
3. Peuplement : rangs selon RANKS avec protection contre la malchance, noms propres, Ultras annoncés, champions en ronde, réapparition, plafond de 40 actifs, meutes, boss et portes des instances.
4. Ajout hors demande : des bandes de rôdeurs entre les aires. Sans elles, 73 à 100 % des 5 trajets mesurés étaient sans monstre à 60 m ; il reste 36 à 38 % des arrêts avec elles (autre sélection de routes).
5. Événements : embuscade, caravane attaquée, météores, invasion, avec or et coffre. Météo par zone et par heure, fondus de 11 s, vent, foudre annoncée qui blesse aussi les monstres.
6. Tests : la suite du projet passe (244 tests, dont les 4 fichiers tests/ia*.test.ts) et tsc ne signale aucune erreur dans mes fichiers. Le vrai monde et les 12 instances ne citent aucun monstre inconnu.
7. Équilibre : combats joués par un robot au niveau 10. Les réflexes lents coûtent environ deux fois plus de vie (89 % contre 46 % par groupe). J'ai baissé la vie et les dégâts d'une quinzaine de monstres après ces mesures.
8. Budget de 40 monstres, mesuré seul : 0,16 à 0,21 ms par pas en médiane, 0,20 à 0,39 ms en moyenne, donc sous 0,4 ms mais de peu au pire.
9. Atelier vu de dessus et 11 captures dans C:/Users/rescue123/Claude/Projects/jeuRPG/captures/ia/. Leur lecture a fait corriger des alliés inertes près d'un combat, des cris simultanés et des pillards qui ignoraient la caravane.
10. Pas vérifié : le rendu 3D (gestes, télégraphes, effets), aucun combat n'a été regardé dans le vrai jeu.

## API
Branchement : importer src/sim/index.ts suffit. src/sim/ai/index.ts remplit registry.ai, registry.specials et registry.statuses et ajoute le système 'ia' ; spawner.ts ajoute 'apparitions', weather.ts ajoute 'meteo'. Aucun appel manuel.

src/data/monsters.ts : MONSTERS, CHAMPIONS (par zone : def, name, affixes), TROUPES, PAR_ZONE, PAR_DONJON, TEINTES (nom de teinte -> couleur hexadécimale, à lire par la vue).
src/data/affixes.ts : AFFIXES (chaque affixe a une couleur), STATUTS_MONSTRES (statuts m_*).

src/sim/spawner.ts :
- MAX_ACTIFS, actifs(sim)
- tirerRang(sim, bonus?), tirerAffixes(sim, defId, rank, seul), nommer(sim, defId, rank)
- placeLibre(sim, x, z, r, rayon?), direction(sim, x, z)
- naitre(sim, def, pos, { level, rank?, affixes?, name?, yaw?, bande?, laisse?, meneur?, route?, faction? }) : Actor

src/sim/ai/evenements.ts : declencher(sim, 'embuscade' | 'caravane' | 'meteores' | 'invasion') : boolean, pour une quête ou un test. Récompense : événements 'or' et 'coffre' (id 'evenement_N').
src/sim/ai/cerveau.ts : engager(sim, a, cible), repartir(sim, a, memoire).
src/sim/ai/memoire.ts : memoire(sim, a).etat vaut 'garde' | 'alerte' | 'combat' | 'fuite' | 'retour' | 'tas' | 'sol'.
src/sim/weather.ts : imposer(sim, temps, force?, dur?), foudroyer(sim, pos), nuit(heure).

Ajouts facultatifs dans src/sim/api.ts : weather.wind (0..1) et weather.windYaw ; SimApi.trap? ; SimApi.evenement? = { kind, name, x, z, r, until } | null.

Atelier : /lab.html?m=ia&s=meute (aussi puglins, crypte, desert, orcs, tireurs, ultra, orage, invasion, caravane, meteores ; &direct=1 pour la lecture en continu). La liste d'ateliers du serveur 5190 est figée depuis son démarrage : redémarrer Vite pour que cette adresse marche. Mes captures ont été prises en important le module directement dans la page.

## Faiblesses
- Aucune vérification en 3D : lisibilité des gestes, synchronisation des animations et rendu des télégraphes restent à juger dans le vrai jeu.
- L'équilibre repose sur un robot au niveau 10 seulement, avec une force multipliée par 1,8 pour compenser sa mauvaise rotation. Il ne voit pas les projectiles sans zone au sol. Les niveaux 1 à 5 et 20 à 30 ne sont pas mesurés.
- Certains combats restent longs pour ce robot : groupes de la crypte et du désert en 43 à 61 s, golem rare environ 90 s avant une baisse de sa vie que je n'ai pas remesurée à ce rang.
- Budget : des pas isolés montent de 2 à 23 ms quand la machine est chargée, et la moyenne a atteint 0,62 ms avec toute la suite lancée en parallèle. Le test juge la médiane, pas la moyenne.
- Au monde ouvert, le contournement se fait par le guidage local du noyau : un monstre peut buter sur un obstacle concave (cour, enceinte), puis il finit par rentrer au camp.
- Les champions réutilisent des modèles existants : le Cerf-Lige est un tréant, la Mère-Crapaude une salamandre. Le caravanier est un bandit teinté.
- Les rôdeurs et le contenu des aires sont retirés à chaque partie : leurs positions et les délais de réapparition ne sont pas sauvegardés.
- 36 à 38 % des arrêts le long des routes restent sans monstre à 60 m ; la densité se règle par MAILLE et la probabilité 0,62 dans spawner.ts.

## Besoins
- Interface : afficher sim.evenement (nom, distance, temps restant), les annonces de ton 'legende' pour les Ultras, les noms et affixes (AFFIXES[id].name et couleur) sur les barres des monstres.
- Vue des acteurs : appliquer TEINTES à MonsterDef.tint, représenter def.decor (chariot : 'village/Prop_Wagon'), marquer l'état 'alerte' au-dessus de la tête, montrer 'tas' (os au sol) et 'sol' (ver invisible, sillon de sable).
- Vue des acteurs : au moment de ma vérification, il manquait encore les modèles bandit, chevalier_demon, cultiste, elementaire, givre_geant, golem, lycan, mimic, momie, naga, orc_chaman, orc_guerrier, salamandre, treant et zombie dans public/assets/monstres.
- Effets : fournir les vfx cités, dont morsure, griffe, feu, lave, foudre, givre, glace, toile, vortex, sable, explosion, couteau, caillou, rocher, arcane, acide, meteore, garde, enrage, meneur, epines, cage, bulle, follet, dynamite, obsidienne.
- Rendu et son : lire weather.wind et weather.windYaw pour l'herbe, la pluie et le son, et l'événement 'foudre' pour l'éclair et le tonnerre.
- Butin : garder la prise en charge de { t: 'coffre', id: 'evenement_N' }, c'est la récompense des événements.
- Instances : les identifiants de boss y sont écrits 'boss_grolk' alors que BOSSES utilise 'grolk'. Le peuplement les convertit et fait apparaître le boss ; aucun autre module ne doit le créer une seconde fois.

## Crédits

