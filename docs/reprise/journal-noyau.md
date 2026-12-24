# Journal noyau, vague B (reprise du 24/12, 11 h 45)
Départ : aucun de mes fichiers n'avait changé par rapport à main ; seuls des scripts de mesure existaient dans tmp/ (ressenti.mjs, pas2.ts, min.mjs, nav-pas.mjs).
- [fait] sim.ts : grille invalidée après le tassement de la liste (demande assemblage, priorité 1).
- [mesuré] relevés de mon prédécesseur (tmp/r1..r4, m1..m3, lus par min.mjs) : le minimum de 3-4 passages identiques donne au pire 0,8 à 1,3 ms par pas en instance. Les pas isolés de 5-16 ms sont donc la machine partagée et la première compilation du code, pas un algorithme.
- [mesuré] tmp/ressenti-avant.txt (vraies touches, avant réglage) : sorts tapés pendant un sort ou une roulade perdus, 4 clics = 2 coups, une image presque à l'arrêt (2 m/s) à la fin de chaque dash.
Plan : file d'entrées (player.ts), fin de dash, cible 360°, cheval en vol, recul + grâce, lave, champ de poursuite unique donjon + monde (steer), reprise de donjon (sim.reprendre), tests noyau-monde.
- [fait, tests] player.ts : file de deux appuis (0,5 s ; esquive et saut 0,3 s), sort pendant une charge, esquive retenue pendant un étourdissement, cible suivante sur 360° ; sim.ts : fin de dash sans image à l'arrêt ; mounts.ts : pas de cheval en vol de dragon.
- [fait, à tester en jeu] sim.ts/combat.ts : recul 0,3-1 m et grâce de 0,35 s après un coup > 15 % de la vie ; places.ts : lave (brule) ; sim.ts : classe Champ (poursuite unique donjon + monde, par tranches).
