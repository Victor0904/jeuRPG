# decor

## Résumé
Module décor livré, mais le budget de rendu n'est pas tenu partout (dernière ligne et faiblesses).
Catalogue : 427 clés GLB (nature 68, village 176, props 94, perso 89) avec 3 niveaux de détail, Meshopt, textures partagées en WebP (45 Mo dans public/assets/decor). Toutes les pièces perso demandées sont créées dans Blender en arrière-plan.
Affichage du monde : instanciation par tuile, fondu tramé, silhouettes lointaines, herbe (couchée par le vent et sous les pas), fleurs, feuilles, papillons, lucioles, oiseaux, lapins, fenêtres et lanternes la nuit, fumées, bannières, fontaine, moulin, ouverture des coffres.
Bogue corrigé en fin de travail : en qualité « basse », les arbres proches disparaissaient, car la précompilation du moteur remettait d'anciens états de visibilité. Le test ajouté couvre un lot masqué de l'extérieur ; l'effet est vérifié en capture.
Vérifié : 8 tests Vitest passent (tests/decor.test.ts), tsc sans erreur dans mes fichiers, 17 captures ouvertes et critiquées (captures/decor), prairie et capitale revues en « basse ».
Appels de dessin du décor seul en 1440p « haute » : prairie 268, automne 242, neige 202 ; scène entière 318 et 292 pour les deux premières (neige : environ 250).
GPU du décor en 1440p (médiane, avec moins sans décor), deux séries : prairie 5,1 puis 5,5 ms ; automne 4,3 puis non mesurable (bruit) ; neige 3,5 puis 1,7 ms.
Vol à 65 m/s, 2 passages : image médiane 9,7 et 10,9 ms, 99e centile 18 et 34 ms, pire 38 et 87 ms ; mise à jour du décor 0,3 ms en médiane, 8,2 ms au pire ; tri 2 ms en médiane, 16,7 ms au pire.
Budget : moins de 250 appels tenu en automne et en neige pour le décor seul, dépassé en prairie ; 4 ms de GPU dépassés en prairie, limite en automne, tenus en neige.

## API
C:/Users/rescue123/Claude/Projects/jeuRPG/src/view/decor/index.ts exporte `creerDecor(terrain?: { relief: Relief }): Decor` (un ViewSystem avec en plus nature, villages, herbe, vie et `avancement(): number`, de 0 à 1). src/game.ts l'appelle déjà avec `dec?.creerDecor(terrain)`.
Ordre : `terrain.init(ctx)`, puis l'eau, puis `decor.init(ctx)` (sans terrain fourni, il recrée ses textures de relief).
`await decor.enter('monde', world, sim)` sème les alentours (420 m) sous l'écran de chargement, le reste se sème en jouant ; tout autre lieu masque le décor.
`decor.update(dt, sim)` à chaque image, AVANT `stage.render`. Le tri des niveaux de détail se fait dans `scene.onBeforeRender`, que le module enchaîne : ne pas écraser ce crochet après `init`.
`decor.onEvent({ t: 'coffre', id })` ouvre un coffre avec animation ; `sim.state.opened` est relu à l'entrée. `decor.setQuality(q)` applique un niveau de qualité.
La couche three.js 7 (SANS_REFLET) porte l'herbe, les petites plantes et la petite vie : la caméra principale doit la garder active, celle des reflets non.
Catalogue public/assets/decor/catalogue.json conforme à docs/ARCHITECTURE.md, avec des champs facultatifs en plus : `box`, `cx`/`cz` (décalage de la collision), `tablier` (ponts), `avec`. Textures communes dans public/assets/decor/tex.
Réutilisable par les donjons : `bibliotheque(ctx)` (bibliotheque.ts), `fusionner(poses, niveau, famille)` et `d_un` (fusion.ts), `ecrirePose` (pose.ts).
Ateliers : `/lab.html?m=decor&vue=foret` (monde), `/lab.html?m=decor-planche&k=perso/&n=20` (planche de pièces), `&q=basse` pour la qualité.
Régénérer : tools/decor/peint.py et flore.mjs, puis textures.mjs, perso.py dans Blender -b, modeles.mjs <nature|village|props|perso>, catalogue.mjs.

## Faiblesses
- Prairie dense hors budget : 268 appels de dessin pour le décor seul (cible 250) et 5,1 à 5,5 ms de GPU en médiane (cible 4 ms). La scène entière dépasse aussi 250 appels en prairie (318) et en automne (292).
- Triangles : 3,4 à 4,1 millions pour la scène entière en 1440p « haute », dont 1,9 à 2,6 millions pour le décor (ombres comprises), au-dessus de la cible de 2,5 millions.
- Mesures de GPU peu fiables : carte partagée avec les autres agents. La dernière série donne en automne une médiane plus basse AVEC décor (2,92 ms) que sans (3,47 ms), ce qui est impossible. À refaire sur une machine au repos avant de conclure.
- Vol à 65 m/s : pas parfaitement sans à-coup. Il reste des images à 38 et 87 ms, et jusqu'à 390 ms lors de passages antérieurs. Le tri du décor atteint 16,7 ms au pire ; je n'ai pas prouvé que les autres pics viennent seulement de la charge de la machine.
- Le fondu tramé entre niveaux de détail se voit de près sur les arbres à 60-130 m, surtout en « basse » où l'image est rendue à plus faible résolution.
- Vues du ciel, les silhouettes lointaines restent un peu claires et jaunes, et les arbres paraissent posés un à un plutôt qu'en masse forestière.
- Statues simplifiées (visages et mains à peine modelés) : elles tiennent à distance, pas en gros plan.
- Village et capitale : les pièces de kit se répètent, les façades varient surtout par la teinte.
- Le test de visibilité simule un lot masqué ; il ne rejoue pas la précompilation réelle du moteur.
- Qualité « moyenne » et « ultra » jamais contrôlées en capture ; « basse » vue seulement en prairie et à la capitale.
- Modèles KayKit de donjon non convertis : leur palette en aplats jure avec le style peint du reste.
- Je n'ai pas essayé le décor dans le jeu complet (src/game.ts), seulement dans mes ateliers avec le vrai monde.

## Besoins
- Simulation : tenir à jour `sim.state.opened` (identifiants des coffres ouverts) et émettre l'événement `{ t: 'coffre', id }`.
- Terrain : ses ombres redessinent environ 1 million de triangles par image en prairie (mesuré : 1,04 million sur les quatre cascades) ; un maillage simplifié pour les ombres aiderait le plus à revenir vers la cible de triangles.
- Moteur de rendu (stage) : conserver l'enchaînement de `scene.onBeforeRender` et la couche 7 (SANS_REFLET) hors des reflets.
- Orchestrateur : refaire les mesures de GPU et de vol dans le jeu assemblé, sur une machine au repos, puis décider s'il faut réduire la densité d'arbres en prairie.

## Crédits
- Aucun asset externe téléchargé par ce module.
- Modèles de nature, village et props : packs Quaternius déjà présents dans assets-src (CC0), convertis et retexturés.
- Pièces perso/, textures peintes et flore : créations originales du projet, générées par les scripts de tools/decor (Blender et Node).
