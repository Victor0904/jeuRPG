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


# Corrections, vague A

Les huit points de la mission décor sont traités, sauf le budget de Hautebrise, qui reste dépassé.

1. **À-coups en vol.** Le tri, les envois et les constructions du décor sont étalés, avec 1,5 ms par image au plus pour construire.
2. **Budget.** Hautebrise passe de 417 appels et 6,29 M de triangles à 322 et 3,11 M. La cible de 250 appels et 2,5 M n'y est pas atteinte. Les cinq autres scènes mesurées sont sous 2,5 M de triangles. Trois sont sous 250 appels ; forêt (276) et marais (286) dépassent.
3. **Forêts vues du ciel.** Les silhouettes ont les couleurs, la neige et l'ombre des vrais arbres. Le fondu se fait feuille par feuille, sans trame visible.
4. **Statues.** Garde, dame et statue brisée sont refaites à partir de vrais corps et tenues CC0 déjà présents dans assets-src.
5. **Entrées.** Le relief du monde bouchait l'ouverture juste derrière le seuil. Les 7 entrées montrent maintenant un couloir éclairé calculé dans le nuanceur.
6. **Herbe.** La base est moins noire, les brins sont plus petits près de la caméra, et l'herbe n'apparaît plus dans les reflets.
7. **Vie.**
   - Du linge sèche près des maisons (nouvelle pièce `perso/corde_linge`, 20 cordes à Hautebrise).
   - Papillons et lucioles volent aussi dans les villages.
   - Fenêtres et lanternes s'allument dès que le soleil rase l'horizon.
   - Lapins, oiseaux, fumées et bannières fonctionnent en jeu.
8. **Feuillages.** Ils s'ouvrent entre la caméra et le héros.

`nature.new` a été branché puis supprimé.

Un seul test change dans son réglage : « tout ce que le monde pose existe au catalogue » a maintenant un délai de 60 s, comme les autres tests qui chargent le monde. Il dépassait 5 s quand la machine était chargée. Ses assertions sont inchangées.

## Vérifié
**Types et tests** : `npx tsc --noEmit` est propre et `tests/decor.test.ts` passe à 8/8.

**Mesures finales** (vrai jeu, qualité haute, 1440p, machine partagée, donc indicatives), en appels / millions de triangles :

| Scène | Appels | Triangles (M) |
|---|---|---|
| Ville | 322 | 3,11 |
| Prairie | 237 | 2,30 |
| Automne | 211 | 1,97 |
| Forêt | 276 | 2,05 |
| Neige | 190 | 1,70 |
| Marais | 286 | 2,12 |

Le décor coûte 0,2 à 0,3 ms de processeur par image.

**Vol rapide** :
- Vers Hautebrise : médiane 9,2 ms, p99 16,8 ms, 22 images sur 2070 au-dessus de 16,7 ms. Les deux pires (263 et 104 ms) viennent des envois de textures de la garde-robe des acteurs, pas du décor.
- Au-dessus de l'automne : médiane 9,9 ms, p99 58 ms, pire image 103 ms. La machine était chargée et je n'ai pas pu refaire la mesure au calme. Avant les derniers changements, le même survol donnait un p99 de 12,5 ms. Je ne peux donc pas exclure une régression sur ce trajet.

**Captures ouvertes et critiquées**, dans C:/Users/rescue123/Claude/Projects/jeuRPG/captures/decor/tmp :
- v2 : ciel, herbe et feuillages.
- v3 à v5 : statues et entrées.
- v6 et v7 : linge, bannière, lampadaire.
- v8 et v9 : cinq villages et Hautebrise, de jour, au couchant ou de nuit ; étoffes au vent.
- b1 à b3 : lapins, oiseaux, papillons, lucioles.
- q_basse, q_moyenne, q_ultra : les trois autres qualités.
- v12 : version compilée, sans erreur (dossier `.dist-decor` effacé ensuite).

Après l'agrandissement des papillons (x1,5), je n'ai pas refait de gros plan.

Le journal est à jour : C:/Users/rescue123/Claude/Projects/jeuRPG/captures/decor/journal.md

## Reste
- Hautebrise dépasse encore le budget (322 appels et 3,11 M de triangles au lieu de 250 et 2,5 M). Dans ce total, 88 appels viennent du reflet de l'eau et 29 appels / 409 000 triangles de l'ombre des personnages. Forêt (276) et marais (286) dépassent aussi en appels.
- Refaire au calme la mesure du vol au-dessus de l'automne : p99 de 58 ms, machine chargée, contre 12,5 ms avant les derniers changements.
- Les gardiens assis d'entree_tombeau sont encore des formes simples ; ils pourraient utiliser tools/decor/humain.py.
- Les fines branches mortes des sapins tout proches peuvent encore passer devant le héros.
- Les petits oiseaux posés dans l'herbe haute se voient peu avant leur envol.
- captures/decor/tmp pèse 454 Mo (ignoré par git). Garder le sous-dossier perso (90 GLB), source de tools/decor/modeles.mjs, ou relancer perso.py après l'avoir effacé.

## Demandé aux autres
- acteurs : src/view/actors/garderobe.ts:171, toutes les planches demandées ensemble se réveillent à la même image (jusqu'à 44 texSubImage3D, images de 104 et 263 ms à l'approche de Hautebrise). Mettre les attentes en file : `let file = Promise.resolve(); const prochaineImage = () => (file = file.then(() => new Promise<void>((ok) => (document.hidden ? setTimeout(ok, 0) : requestAnimationFrame(() => ok())))));`
- acteurs : ombres des personnages en ville, 29 appels et 409 000 triangles, plus 60 000 dans les reflets. Utiliser un maillage allégé pour l'ombre et exclure les personnages lointains du reflet (couche SANS_REFLET).
- eau : src/view/water.ts:184, le reflet est rendu dès qu'un carreau d'eau est dans le champ (`sel.n`), même caché par la ville : 88 appels et 0,38 M de triangles à Hautebrise. Le sauter quand l'eau est masquée ou très petite à l'écran, par exemple avec une requête d'occlusion sur la surface.
- rendu : avertissement WebGL intermittent « GL_INVALID_OPERATION: glDrawArrays: Feedback loop formed between Framebuffer and active Texture » (2 à 4 fois par session). Il vient d'une passe plein écran, donc pas du décor : chercher dans le post-traitement une passe qui lit la cible où elle écrit.
- monde (facultatif) : src/world/settlements.ts:289, dans `antre()`, ajouter `s.lum(0, 2.2, -4, '#ffb060', 9);` pour que la lueur du couloir éclaire les marches de l'entrée.
- orchestrateur : CREDITS.md, les statues et les gardes utilisent désormais les corps et tenues CC0 de Quaternius déjà présents dans assets-src/corps et assets-src/tenues.
