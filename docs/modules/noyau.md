# noyau

## Résumé
Le noyau est livré dans C:/Users/rescue123/Claude/Projects/jeuRPG/src/sim : sim, player, combat, stats, mounts, places (nouveau fichier), math, rng, index. Tous les points de la mission sont codés.
Vérifié par 91 tests Vitest, tous verts, dans tests/noyau.test.ts (72), tests/noyau-reel.test.ts et tests/noyau-instances.test.ts. Banc réutilisable : tests/noyau-banc.ts (monde plat factice).
Avec les vraies données : tous les sorts des 8 classes partent, chaque monstre vit, attaque et meurt, les 12 instances s'ouvrent et leur boss se combat. Un automate termine 4 instances de bout en bout (meutes, leviers, portes, boss) dans la suite permanente.
Entrées aléatoires sur les 8 classes : aucune valeur invalide, aucun passage sous le sol. Même graine et mêmes entrées : même partie.
Performance sur cette machine : environ 0,1 à 0,3 ms par pas avec 60 acteurs. Quelques pas isolés vont de 5 à 16 ms dans les instances ; cause non cherchée.
Défauts trouvés par les tests et corrigés, entre autres : fin de Rupture mal remise à zéro, nageur bloqué devant une berge basse, glissade au bord des falaises.
npx tsc --noEmit : aucune erreur dans mes fichiers. Il en reste une dans tests/ia.test.ts (module ia). index.ts se charge aussi avec tsx.
Pas vérifié : le ressenti manette en main, le vrai monde (loadWorld n'était pas prêt) et tout le visuel.

## API
IMPORT : `import { Sim, registry } from './sim/index'`. Toujours passer par index.ts : il remplit registry.data et charge ai, boss, specials, spawner, weather, inventory, loot, quests, shop, progress.

CRÉATION : `const sim = new Sim({ world, state, seed? })`. L'état neuf vient de newState() dans progress.ts. Le constructeur entre dans le monde et émet 'espace'.

BOUCLE : pas fixe de 1/60 s. `sim.step(1/60, intent)` autant de fois que nécessaire, puis lire `sim.events` et le vider soi-même (`sim.events.length = 0`). step() vide intent.pressed et intent.released, mais pas held. Pour l'affichage, interpoler avec actor.prev / pos et prevYaw / yaw. Pause : `sim.paused = true`.

INTERFACE :
- `sim.slot(slot)` renvoie { def, cdLeft, cd, charges, usable, why } ou null. L'objet est réutilisé : le lire, ne pas le garder.
- `sim.interaction()` renvoie { kind, id, label } ou null.
- `sim.cmd(c)` renvoie { ok, why? }. Les systèmes répondent d'abord ; le noyau traite reapparaitre, entrer, sortir, voyager, monture, monture_look, talent, talents_reset, barre.
- `sim.serialize()` renvoie le JSON de l'état.
- Lecture directe : sim.lockId, softTargetId, dungeon, heroic, tier, hour, weather, evenement, drops, ctl.mount, ctl.speed, ctl.drift, place.bossDead.

AJOUTS AUX CONTRATS (facultatifs ou additifs) : `registry.data` (classes, weapons, statuses, monsters, affixes, consumables, dungeon) et `offers?()` sur les systèmes dans api.ts ; `mul?` sur l'effet 'statut' et l'événement 'casse' { i, asset, pos } dans types.ts.

RÈGLES À CONNAÎTRE :
- sim.move(a, vx, vz, dt) applique speedMul aux monstres et familiers ; les scripts de boss le multiplient eux-mêmes.
- Les réactions aux événements (onEvent, passives) sont traitées en fin de pas ; ce qu'elles émettent attend le pas suivant.
- `spawn('echo', pos, { ownerId, dur })` crée un écho qui rejoue les attaques du héros 0,5 s plus tard, à 35 % de puissance (a.ai.part).
- Difficulté, dans stats.ts : héroïque = niveau 30, vie x1,35, dégâts x1,25 ; Faille = vie x1,12 et dégâts x1,06 par palier au-delà du premier. Sans palier précisé, la Faille s'ouvre au palier state.faille + 1.

TESTS : `import { banc, mondePlat, etat, intention, PAS } from './noyau-banc'`. Exemple : `const b = banc({ cls, etat, monde, seed }); b.monstre('loup', 3); b.appuie('leger').avance(1); b.evts('degats')`. Pour les vraies données, importer '../src/sim/index' avant.

## Faiblesses
- Ressenti jamais essayé en main : accélération, fenêtres d'esquive et de parade, cheval et dragon sont réglés par le calcul et par des tests, pas en jouant. Prévoir une séance de réglage une fois la caméra et les entrées branchées.
- Jamais lancé sur le vrai monde : loadWorld() n'était pas prêt. Pentes, eau, collisions des villages, habitants et peuplement réel restent à essayer.
- La suite permanente ne finit de bout en bout que 4 instances (cuivre_creux, galeries, temple, tombeau). Dans un essai antérieur, hors suite et avant mes dernières corrections, l'automate a fini 11 instances sur 12. Il restait coincé dans galeries à cause de son propre pilotage ; corrigé depuis, il la finit.
- Dans ces parcours, l'automate est invulnérable et surpuissant : ils prouvent que les portes, leviers et boss s'enchaînent, pas que la difficulté est bonne.
- L'équilibrage n'est pas validé. Des duels joués par un automate naïf, sans équipement, durent 7 à 16 s contre un loup, et les classes à distance y meurent souvent. Les multiplicateurs héroïque et Faille sont mon choix, aucun document ne les fixait.
- Quelques pas isolés de 5 à 16 ms relevés dans les instances, sans en avoir cherché la cause ; la moyenne reste très basse.
- Vu dans galeries : un zombie attendait immobile derrière un pilier, à 2 m du héros, sans se replacer. Cela relève de la logique d'approche du module ia.
- steer() ne contourne les murs par un vrai champ de distances que pour poursuivre le héros dans un donjon. Ailleurs, c'est un évitement local qui peut rester bloqué dans un creux.

## Besoins
- butin : src/sim/quests.ts ne contient encore que mon fichier d'attente (`export {};`), à remplacer entièrement.
- monde : une fonction loadWorld() qui fonctionne, pour essayer le noyau sur le vrai relief.
- ia : corriger l'erreur de type de tests/ia.test.ts ligne 37 ('x.effects' is possibly 'undefined') et faire se replacer un monstre dont la cible est masquée par un obstacle.
- assemblage : boucle à pas fixe de 1/60 s, sim.events vidé après lecture, et un seul objet Intent réutilisé (mx, mz et aimYaw en repère monde, aimPitch positif vers le haut).
- entrees : remplir intent.pressed et intent.released à chaque front de touche ; maintenir 'leger' dans held suffit pour enchaîner le combo.
- vue donjon : retirer l'objet de décor à l'événement 'casse' et animer les portes à l'événement 'porte'.
- ecrans : proposer le choix du mode héroïque et du palier de Faille par cmd({ t: 'entrer', dungeon, heroic, tier }) ; la touche interagir entre en mode normal, ou au prochain palier de Faille.
- orchestrateur : ajouter src/sim/places.ts à la ligne « noyau » du tableau de propriété dans docs/ARCHITECTURE.md.

## Crédits

