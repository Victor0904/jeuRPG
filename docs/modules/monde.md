# monde

## Résumé
1. Monde de 6144 m livré : relief érodé 2049² (−46 à 575 m), volcan et coulées, lac, 5 rivières, 94 tronçons de route, 3 ponts. Le tout pèse environ 5,1 Mo dans public/assets/monde, plus la carte.
2. src/world/world.ts : loadWorld() marche dans Node et dans le navigateur (823 ms mesurés dans Chromium), avec toutes les requêtes de WorldData. heightAt coûte environ 0,2 à 0,4 µs.
3. 66 lieux nommés, Hautebrise et 6 villages montés maison par maison, 62 PNJ avec répliques, camps, ruines, autels, 12 entrées de mine ou de donjon, 166 aires d'apparition.
4. scatter() déterministe : bosquets, clairières et lisières par biome, environ 210 objets par tuile en moyenne et moins de 500 au maximum.
5. Carte parchemin 2048 px (carte.webp, 1,35 Mo) et atelier /lab.html?m=monde.
6. tests/monde.test.ts : 14 tests sur 14 passent (requêtes, aucune maison dans l'eau, PNJ hors des murs, végétation hors des routes, trajet à pied de Hautebrise à tous les lieux). Seul l'Îlot du Noyé a le droit de se rejoindre à la nage.
7. Visuel : plusieurs passes sur captures ouvertes, dans mon atelier puis avec le vrai rendu (terrain, eau et décor), de jour et de nuit, plus une planche Blender de 32 bâtiments.
8. npx tsc --noEmit : aucune erreur dans mes fichiers.
9. noyau-reel.test.ts a dépassé une fois son délai de 5 s quand la machine était chargée ; relancé seul, il passe (15/15) et il n'utilise pas ce monde.

## API
Dans C:/Users/rescue123/Claude/Projects/jeuRPG :
- `import { loadWorld } from 'src/world/world'` ; `const w = await loadWorld()` renvoie un WorldData. Le résultat est partagé : un second appel ne recharge rien. Dans le navigateur, les fichiers sont lus par fetch relatif `assets/monde/*` et `assets/decor/catalogue.json` ; dans Node, depuis public/assets.
- `heightAt` = max(relief, ponts, quais et planchers). `terrainAt` = relief nu, en interpolation bilinéaire sur `heights` comme la vue du terrain.
- `waterAt` renvoie −Infinity s'il n'y a pas d'eau. Le niveau déborde un peu sous les berges : tester `waterAt > heightAt`. La lave passe aussi par waterAt, dans le biome volcan, avec environ 1 m de fond.
- `collide(p, r, h)` modifie p et renvoie vrai en cas de contact. `sight` et `ray` ignorent les troncs d'arbres et les poteaux. `scatter(tx, tz)` : 48 × 48 tuiles de 128 m, la tuile 0 au nord-ouest.
- Mobilier des routes et ponts : settlement `poi: 'routes'`.
- Champs facultatifs ajoutés à src/world/types.ts : `terrainAt`, `water`, `nw`, `rivers`, `lava`.
- Carte : 1 pixel = 3 m, px = (x + 3072) / 3 et py = (z + 3072) / 3. Les noms des contrées et des villes sont déjà peints ; les autres marqueurs reviennent à l'interface.
- Régénérer, dans cet ordre : `npx tsx tools/monde/etape1.ts`, `etape2.ts`, `cuire.ts`, `carte.ts`. Relancer etape2 et cuire après tout déplacement de maison ou de lieu.
- Contrôles : `tools/monde/plan2d.ts` (carte de vérification), `tools/monde/planche.ts` (planche Blender).
- Atelier : /lab.html?m=monde&poi=clairmoulin&d=120&h=30&a=20, ou &vue=maisons.

## Faiblesses
- Le trajet ville vers donjons est vérifié par propagation sur une grille de 4 m (pente, eau, obstacles), pas en faisant marcher le vrai joueur de la simulation.
- Les apparitions sont contrôlées sur les données (monstres connus, distances, niveaux), jamais jouées. Au dernier relevé, les aires montent au niveau 29 ; le niveau 30 n'est couvert que par un lieu.
- Hautebrise reste lourde : environ 2,5 millions de triangles en plein détail, mesurés avant les derniers arbres ajoutés. Tout dépend des niveaux de détail du décor. Je n'ai pas mesuré les images par seconde.
- Hautebrise garde de grandes pelouses entre ses quartiers, malgré l'ajout de la rue du Rempart, de 21 maisons et de jardins.
- Trône de Braise : l'entrée est sur une corniche raide du volcan et se voit mal d'en bas.
- Les portes du Tombeau du Roi-Scarabée et de la Mine de Givrefer laissent voir le terrain derrière elles au lieu d'un passage sombre.
- Les lanternes de l'Arbre-aux-Lanternes flottent sans corde. La Crique des Lanternes Sourdes donne sur la mer, mais ses barques sont sur une pente d'herbe.
- Je n'ai pas vu les PNJ avec leurs vrais corps : seules leurs positions sont testées. Un habitant trop près d'un mur est décalé automatiquement au chargement.
- Seulement deux traversées de rivière ont un pont (trois travées en tout).
- Sur la planche Blender, les teintes par village ne sont pas appliquées et les maisons sur pilotis et du désert sont coupées au bord ; je les ai jugées dans le rendu du jeu.
- Les fichiers intermédiaires du relief sont dans captures/monde, ignoré par Git : sur une autre machine, il faut repartir de etape1. cuire.ts a pris de 50 à 103 s selon la charge, au-delà de la minute conseillée.

## Besoins
- Décor : garder des niveaux de détail efficaces pour les villes (les angles de mur Corner_Exterior_Brick sont le premier poste de triangles à Hautebrise) et un fond sombre dans les modèles entree_tombeau et entree_glace.
- Simulation : appliquer les dégâts de lave là où waterAt dépasse heightAt dans le biome volcan ; le monde ne fournit que le niveau et le biome.
- Interface : afficher carte.webp avec la formule de l'API et dessiner les marqueurs de donjons, mines, autels, camps et quêtes.
- Orchestrateur : prévoir un essai joué des niveaux et de la densité des 166 aires d'apparition, et une mesure d'images par seconde à Hautebrise.

## Crédits

