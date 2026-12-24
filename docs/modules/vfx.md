# vfx

## Résumé
Livré : C:/Users/rescue123/Claude/Projects/jeuRPG/src/view/vfx (moteur, relief, scene, ecoles, recettes, durables, solides, fantomes, telegraphes, index, 3 atlas webp et leur script outils/textures.mjs), l'atelier src/labs/vfx.ts, tests/vfx.test.ts et 27 planches dans captures/vfx.
Tout le contenu de la mission est là : 10 écoles, impacts, projectiles, éclairs, zones, boucliers, statuts, incantations, butin, gestes, Rupture, mort, ultimes des 8 classes, télégraphes épousant le relief et refuges.
Ajoutés en fin de travail : stations de boss visibles pendant l'attente (rai de lune, autel solaire, bassin, puits d'ombre), effets de nuit rebaissés (ils viraient au blanc), pied des flammes fondu dans le sol, malédiction lisible.
Tests : 16 sur 16. Ils couvrent chaque clé vfx des données (5 clés de déplacement et de lien sont traitées à part dans index.ts), les capacités et ultimes des 8 classes, le nettoyage après chaque effet et au changement de lieu, les réserves fixes. tsc : 0 erreur dans mes fichiers, 7 ailleurs.
Visuel : planches ouvertes et critiquées, 2 à 4 passes chacune ; annonces vues sur herbe, neige et lave ; mêlée vue de jour, de nuit et sur neige.
Mesure (mêlée à 15 monstres, 1920x1080, ultra, RTX 5070) : image entière 3,9 à 5,0 ms de GPU en moyenne, contre 2,9 sans effets lors d'une mesure antérieure. Les effets coûtent donc 1 à 2,1 ms : budget de 2 ms tenu dans la plupart des relevés, pas tous. 20 à 25 appels de dessin en plus (budget 40), 0,2 à 0,4 ms de CPU.

## API
Import : `import { createVfx } from './vfx'` (src/view/vfx/index.ts).
Signature : `createVfx({ profondeur: stage.meteo.profondeur, corps: (id) => acteurs.corps(id) }): ViewSystem & { x: Effets | null }`. Les deux options sont facultatives : sans `profondeur`, pas de fondu des particules contre le décor ; sans `corps`, ni images rémanentes ni gangue de glace sur le corps.
Ordre : 1) `stage.add(acteurs)` puis `stage.add(vfx)` ; `init(ctx)` est asynchrone (3 atlas à charger) et doit finir avant `stage.precompile()`, sinon à-coup au premier sort. 2) `enter(space, data, sim)` à chaque changement de lieu : vide tout et recale le relief. 3) `onEvent(e, sim)` pour chaque SimEvent, juste après `sim.step`. 4) `update(dt, sim, alpha)` une fois par image, après les acteurs et avant `stage.render`. 5) `setQuality(q)` : réduit les particules, et coupe les ombres des éclats quand `particles` < 0,7.
Clés vfx : recettes ponctuelles dans recettes.ts (RECETTES), zones, projectiles et statuts dans durables.ts (NAPPES, PROJETS, STATUTS). Une clé inconnue se replie sur l'école et le type d'action. Une zone alliée avec un délai d'au moins 3 s et une clé de NAPPES montre sa matière pendant toute l'attente.
Atelier : /lab.html?m=vfx&planche=<annonces|physique|guerrier_ult|feu|givre|arcane|ombre|sacre|nature|sang|foudre|temps|forge|voleur|gestes|butin|statuts|boss|stations>, ou &cls=<classe>&s=<capacité>, ou &s=melee&n=15&mesure=1. Options : h=<heure>, q=<qualité>, sol=herbe|neige|lave|pierre.

## Faiblesses
- Performance mesurée sur une seule carte, une RTX 5070, et sur une machine partagée : les relevés varient beaucoup (143 à 248 i/s, p99 de 8,8 à 25,9 ms, pointes GPU de 6,4 à 14,5 ms). Le relevé à 143 i/s ne s'est pas reproduit, je l'attribue à la charge des autres agents sans l'avoir prouvé. Rien n'est mesuré sur une carte modeste.
- Le coût propre des effets vient d'une soustraction entre des relevés pris à des moments différents : c'est un ordre de grandeur. Le relevé le plus haut dépasse légèrement les 2 ms.
- Vu seulement en atelier : sol nu, monstres immobiles en pose fixe. Ni le monde réel avec végétation, ni les donjons, ni un vrai combat de boss n'ont été regardés avec ces effets.
- Nuit : seules les planches feu, givre et sacré, plus la mêlée, ont été contrôlées. La mêlée de nuit a été vue avant le dernier réglage de la gangue de glace. Le rendu en donjon dépend de la valeur de uNight là-bas, non vérifiée.
- En mêlée de 15 avec sorts en continu, les bords des annonces restent nets, mais le sol est très chargé et pâlit là où givre, sceaux et annonces se superposent.
- L'éclair du ciel dessiné par le stage sur l'événement foudre est rectiligne et s'ajoute au mien : les deux styles jurent un peu.
- Les atlas pèsent environ 3,3 Mo (grains 1,5 Mo, sceaux 1,7 Mo, bruits 0,1 Mo).
- La peur reste discrète de loin : petit signe au-dessus de la tête et peu de fumée.

## Besoins
- Intégration : brancher `corps: (id) => acteurs.corps(id)`. La méthode existe déjà dans src/view/actors/index.ts, mais je ne l'ai pas essayée avec mon module.
- Intégration : passer `profondeur: stage.meteo.profondeur` et attendre la fin de `init` avant `stage.precompile()`.
- Orchestrateur : redémarrer le serveur Vite commun (port 5190). Lors de mon contrôle, l'atelier vfx manquait dans sa liste, périmée ; j'ai contourné sans y toucher.
- Simulation (facultatif) : un champ `vfx?` sur l'événement telegraphe éviterait d'aller chercher la clé dans sim.zones.
- Rendu (facultatif) : adoucir ou retirer l'éclair rectiligne du stage sur l'événement foudre, mon module dessine déjà le sien.
- Rendu et donjons : vérifier que uNight a une valeur cohérente avec l'exposition en donjon, car les effets baissent leur intensité avec lui.

## Crédits
- Aucun asset externe : les trois atlas (grains.webp, sceaux.webp, bruits.webp) sont générés par src/view/vfx/outils/textures.mjs, les formes 3D et les shaders sont écrits dans le module.
