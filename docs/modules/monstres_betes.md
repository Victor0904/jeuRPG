# monstres_betes

## Résumé
Livré : 12 créatures (loup, araignee, guepe, slime, mimic, chauve_souris, treant, elementaire, scorpion, ver, scarabee, salamandre) dans C:\Users\rescue123\Claude\Projects\jeuRPG\public\assets\monstres\ avec catalogue.betes.json, et 5 bêtes d'ambiance (lapin, oiseau, papillon, cerf, biche) dans C:\Users\rescue123\Claude\Projects\jeuRPG\public\assets\decor\faune\ avec catalogue.json. Total 19,8 Mo.
Créatures : 10 à 14 clips distincts chacune (repos, marche, course, 2 attaques ou plus, touche, mort, apparition...), 3 à 5 teintes avec émissif, 5 469 à 18 574 triangles, textures de 1024 au plus. Faune : 2 à 10 clips, 3 ou 4 teintes, 768 à 4 684 triangles, textures de 512 au plus.
Loup et cerf reprennent l'anatomie et les animations Quaternius avec une peau refondue et repeinte ; tout le reste est modélisé, squeletté et animé par script.
Vérifié à l'œil : vues fixes et planches de 6 images par clip ouvertes et corrigées en plusieurs passes. Derniers défauts réglés : bouts de tubes à l'envers, triangles repliés sur l'axe, coins noirs du mimic, dard du scorpion, tête du loup trop petite.
Non revu après la toute dernière reconstruction : les planches de tréant, ver, salamandre, élémentaire, chauve-souris, araignée, loup, cerf et lapin (leurs vues d'ensemble ou fixes l'ont été, sauf celles du lapin et de la biche).
Vérifié par tests : 36 sur 36 dans tests/betes.test.ts (GLB lisibles, clips, os d'attache, budgets, et chaque teinte et animation demandées par src/data/monsters.ts). tsc : aucune erreur dans mes fichiers ; il en signale dans src/labs/ecrans_portraits.ts, qui n'est pas à moi.
Sources : C:\Users\rescue123\Claude\Projects\jeuRPG\tools\blender\monstres\betes*.py et betes.mjs. Atelier : src\labs\betes.ts. Captures : captures\betes\.

## API
Aucun module TypeScript à importer : tout passe par deux catalogues JSON, {[modele]: {file, rig:'propre', tex:{[teinte]:fichier}, emissif?:{[teinte]:fichier}, clips:{[AnimTag|Locomotion]:nomDuClip}, height, attach:{[point]:os}, allures:{marche, course}}}. Les chemins sont relatifs au dossier du catalogue.
Ordre d'appel : 1) charger le catalogue ; 2) charger file avec GLTFLoader et MeshoptDecoder ; 3) cloner avec SkeletonUtils.clone ; 4) si une teinte est demandée, remplacer map par tex[teinte] et emissiveMap par emissif[teinte] (flipY=false, SRGBColorSpace), car la première teinte du catalogue est déjà dans le GLB ; 5) jouer clips[tag] par son nom ; 6) accrocher les effets à attach[point].
Convention GLB : Y en haut, face vers +Z, mètres, origine aux pieds. emissif et allures sont des champs facultatifs ajoutés au contrat. allures = vitesse au sol en m/s pour laquelle le clip a été réglé : timeScale = vitesse réelle / allures.marche ou allures.course.
La faune suit le même schéma. Clips utiles : lapin broute, alerte ; oiseau vol, plane, envol ; papillon vol, repos ; cerf et biche broute, alerte, saut.
Reconstruire : blender -b --factory-startup --python-exit-code 1 -P tools/blender/monstres/betes.py -- <noms>, puis node tools/blender/monstres/betes.mjs <noms>. Sans --python-exit-code 1, un échec de Blender passe inaperçu et betes.mjs réassemble l'ancien cache.
Atelier : /lab.html?m=betes&modele=loup&vue=tour|planche|tout|vif&teinte=ombre (ajouter &cat=faune pour la faune).

## Faiblesses
- Images par seconde non mesurées : la vue « vif » (20 loups en course) s'affiche correctement, mais je n'ai relevé aucune cadence et la machine était chargée.
- Pas de niveaux de détail (LOD) : le tréant (18 574 triangles), le mimic (15 112), le loup (12 600) et la salamandre (12 608) pèseront en grands groupes.
- Rien n'a été vu dans le jeu lui-même, seulement dans mon atelier, avec son éclairage et un sol uni.
- Le loup court dans les données à 7,4 m/s alors que son galop est réglé pour 4,4 m/s : la lecture devra être accélérée d'environ 1,7 fois, sinon les pattes glissent.
- Le museau du loup reste un peu fin de profil et sa gueule entrouverte au repos est légèrement caricaturale.
- Plusieurs AnimTags sont des alias d'un même clip (loup : charge = course, lourde = saut_attaque, invoque = rugit) : ils existent tous, mais ne sont pas tous distincts.
- Loup et cerf gardent les animations Quaternius pour la marche, la course et la mort : moins de poids que les clips faits par script. La mort du cerf le décale sur le côté.
- Le papillon a un contour d'aile encore anguleux en très gros plan, et le flanc du cerf un pli sombre à l'avant de la cuisse.
- Incident sans dégât constaté : le dossier temporaire est partagé et le module des armes y a remplacé mon script tout.sh. J'ai donc lancé une fois son script go.sh avec les noms cerf, biche et lapin. Il a échoué dès la recherche du nom et n'a laissé que trois journaux d'erreur, que j'ai supprimés. J'ai pu moi aussi écraser un tout.sh plus ancien à lui.

## Besoins
- Vue : appliquer ensemble tex et emissif de la teinte demandée (flipY=false, sRGB). Changer seulement map laisserait la lueur de la teinte par défaut.
- Vue : pour les matériaux transparents (« voile » : coque de la gelée, tourbillon de l'élémentaire, ailes de la guêpe), mettre castShadow et receiveShadow à false, sinon la gelée se couvre de stries d'ombre (vérifié dans mon atelier).
- Vue : caler timeScale de la marche et de la course sur allures.
- Vue ou noyau : ramener au sol l'altitude de la chauve-souris et de la guêpe pendant le clip mort, qui se termine à y = 0.
- Décor : charger public/assets/decor/faune/catalogue.json pour placer lapins, oiseaux, papillons, cerfs et biches.
- Orchestrateur : reporter les crédits dans CREDITS.md, et donner à chaque agent son propre dossier temporaire pour éviter les écrasements de scripts.

## Crédits
- Quaternius, animaux et créatures animés (Wolf, Spider, Wasp), déjà présents dans assets-src/creatures, CC0 1.0 : anatomie et animations du loup ; araignée et guêpe seulement comme référence de forme.
- Quaternius, « Stag », https://poly.pizza/m/tQdzbZ1Cmw, CC0 1.0, téléchargé dans assets-src/betes-cerf/ : anatomie et animations du cerf et de la biche (bois, yeux, oreilles et textures refaits).
