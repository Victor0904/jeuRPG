# monstres_humanoides

## Résumé
Les 16 monstres humanoïdes sont livrés dans public/assets/monstres/ (GLB WebP + Meshopt, 17,9 Mo) avec catalogue.humanoides.json et 2 à 5 teintes chacun. Toutes les teintes demandées par src/data/monsters.ts existent.
Chaque modèle a un maillage, une matière et une peau de 65 os à l'orientation de repos d'ual.glb. Les textures peintes comportent couleur, normale, rugosité et, selon le modèle, émissif.
Squelettes, golem, lycan, chevalier démon, naga, géant, zombie, momie et cultiste sont sculptés par script. Orcs et bandit partent des corps et tenues Quaternius, avec un équipement fabriqué. Imp et puglin viennent du bestiaire.
Os : imp et puglin n'avaient ni auriculaires (pinky_*) ni ball_leaf_* ; je les ai ajoutés vides, avec les mêmes noms et le même repos. Aucune table de conversion n'est donc nécessaire.
Vérifié : captures ouvertes et corrigées en plusieurs passes (repos, marche, attaque avec les vraies animations), toutes les teintes vues au moins une fois.
Vérifié dans le vrai ActorsSystem (atelier heros, v=jeu) : monstres alignés à côté du joueur, puis une image d'un combat avec l'IA (orc, naga, chevalier, golem).
Tests : tests/humanoides.test.ts passe (81 sur 81). npx tsc --noEmit ne signale rien dans mes fichiers ; il restait des erreurs dans src/labs/ecrans_portraits.ts, qui n'est pas à moi.
Dernières retouches : hauteur du catalogue mesurée au crâne, attache arme_bout sur hand_r, chevilles du golem, code mort retiré.

## API
Rien à brancher : src/view/actors/monstre.ts lit déjà public/assets/monstres/catalogue.humanoides.json.

Fiche : { file, rig:'ual', tex:{teinte: webp}, emissif?:{teinte: webp}, clips:{geste: nom de clip d'ual.glb}, height, attach:{point: os}, allures:{marche, course} }.
- La première clé de tex est la teinte par défaut.
- height est la hauteur au crâne, sans bois, cornes ni couronne (sauf imp et puglin : sommet du maillage). Échelle = hauteur voulue / height.
- Les pistes de rotation d'ual.glb s'appliquent telles quelles ; seule la hauteur du bassin est mise à l'échelle des jambes.
- attach : main_d et arme_bout = hand_r, main_g = hand_l, tete et bouche = Head, torse et dos = spine_03, sol = root.

Clés : imp, puglin, orc_guerrier, orc_chaman, bandit, cultiste, zombie, momie, squelette, squelette_guerrier, squelette_mage, golem, lycan, chevalier_demon, naga, givre_geant.

Régénérer un modèle, dans cet ordre :
1. blender -b --python tools/blender/monstres/humanoides.py -- <modèle> [peint] (« peint » refait seulement les textures)
2. node tools/blender/monstres/humanoides.mjs <modèle…>
Le cache est dans le dossier temporaire du système, sous jeurpg-humanoides (variable HUMANOIDES_CACHE pour l'étape 2).

Atelier : /lab.html?m=humanoides&model=golem,lycan&pose=repos,marche:0.5,attaque1:0.4&tint=&az=25&gros=tete|torse|pieds&anim=1. Donner une teinte que le modèle n'a pas fait échouer l'atelier.

## Faiblesses
- Budget dépassé : 11 modèles sur 16 sont au-dessus de 15 000 triangles, dont l'imp (15 232, maillage d'origine) ; le maximum est 19 486 pour le chevalier démon. monstre.ts allège au loin à environ 28 %, mais je n'ai pas mesuré les performances avec beaucoup de monstres proches.
- Armes à deux mains et bâtons : l'arme suit la main droite. La main gauche n'est pas toujours posée sur le manche (visible sur le chevalier démon, le chaman et le squelette mage).
- Jupes, robes et capes suivent les os sans physique ; les robes s'élargissent nettement en posture large.
- Naga : la queue est fixée à l'os racine. Elle reste au sol et n'ondule pas pendant la marche.
- Golem : des vides sombres apparaissent entre les blocs aux genoux dans certaines poses. C'est lisible comme des pierres assemblées, mais visible de près.
- Marche, course et mort sont les mêmes clips humains pour tous, sauf zombie et momie qui ont leur propre marche. Le golem et le géant n'ont pas de démarche lourde dédiée.
- Plusieurs constructions Blender complètes ont pris de 100 à 230 secondes, donc plus que la minute conseillée. La repeinture seule prend de 20 à 60 secondes.
- Après le retrait du code mort, j'ai relancé la repeinture de cultiste et naga et vérifié la compilation de tous les scripts, mais je n'ai pas refait de sculpture complète.
- Je n'ai pas vu toutes les combinaisons teinte et animation : certaines teintes n'ont été vues qu'au repos. En combat avec l'IA, je n'ai regardé qu'une image, avec 4 modèles.

## Besoins
- Module acteurs (facultatif) : une correction de la main gauche vers le manche pour les styles « deux », « lance » et « baton ».
- Module acteurs ou effets (facultatif) : un léger balancement des capes et robes, et une ondulation de la queue de la naga.
- Module animations (facultatif) : une marche lourde pour golem et givre_geant ; il suffirait ensuite de changer clips.marche dans humanoides.mjs.

## Crédits
- Aucun asset externe ajouté ni téléchargé.
- Imp et puglin, corps d'orc, tenues, tête et mains humaines, squelette et animations : packs Quaternius déjà présents dans assets-src (bestiaire, races, tenues, anims1). Licence à reprendre des fichiers de licence de ces packs : je ne l'ai pas revérifiée.
- Squelettes, golem, lycan, chevalier démon, naga, géant de givre, cultiste, zombie, momie, ainsi que l'équipement et les textures peintes : créés par les scripts du projet. Certaines parties réutilisent des corps, têtes ou mains Quaternius.
