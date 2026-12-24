# boss_modeles

## Résumé
Les onze boss sont livrés dans C:/Users/rescue123/Claude/Projects/jeuRPG/public/assets/monstres/boss/ : grolk, ossevain, tissombre, sylvain, goulbrak, nymvara, kharzul, amenkhar, ymirok, fenrath et vulkhar, avec catalogue.boss.json.
Budget : 25 436 à 29 978 triangles, un seul maillage et un seul matériau par boss, 4 textures peintes de 2048 (couleur, normale, occlusion-rugosité-métal, émissif), 1,9 à 3,1 Mo par GLB.
Neuf boss utilisent le squelette commun de 65 os, avec 5 à 10 clips propres embarqués chacun (repos, attaques signature, rugissement). Tissombre (39 os, 18 clips) et Sylvain (43 os, 16 clips) ont leur propre rig et toutes leurs animations.
Chaque boss a une animation d'entrée « Entree » de 3,4 à 4,2 s (tombe du ciel, sort de la vase, descend du plafond, etc.).
Chaque boss a été rendu sous 3 angles, en gros plan de tête et en 3 poses d'attaque, puis corrigé en plusieurs passes. Dernières corrections : foyer de Vulkhar, visage d'Ymirok, paupières de Goulbrak, barbe royale d'Amenkhar, poil et yeux de Fenrath, pagne de Kharzul.
Vérifié avec le vrai code d'acteurs du jeu (MonsterBody, Modeles) : les onze se chargent, bougent et s'affichent (captures/boss_modeles/jeu.png). Contrôlé au repos seulement, pas pendant un combat.
Tests : tests/boss_modeles.test.ts, 35 sur 35 (triangles, textures, os, attaches, hauteurs, un clip pour chaque geste demandé par la simulation). npx tsc --noEmit : aucune erreur dans mes fichiers.

## API
Rien à brancher pour l'affichage : src/view/actors/monstre.ts lit déjà monstres/boss/catalogue.boss.json, clé « boss_<id> ».
Fiche : { file, rig: 'ual' | 'propre', clips: {geste: clip}, height, attach, allures: {marche, course}, maison?: {geste: clip}, entree: 'Entree' }.
- height = hauteur du corps, égale à BossDef.height, donc échelle 1. Les couronnes, cornes et ramures dépassent (0,7 m pour Amenkhar).
- clips : pour les 'ual', uniquement des clips présents dans public/assets/anims/ual.glb. Pour tissombre et sylvain, des clips embarqués dans le GLB.
- maison ('ual' seulement) : clips embarqués, déjà aux proportions du boss, donc à lire sans adaptation de squelette. Prioritaires sur clips.
- entree : clip long (3,4 à 4,2 s) pour une cinématique d'apparition. Chez Amenkhar et Nymvara, le geste « apparait » pointe vers « Surgit » (0,7 à 0,8 s), car la simulation l'utilise pour leurs téléportations.
Refabriquer : sh tools/blender/boss/fait.sh <nom> "forme peint" "vue=angles" "vue=tete" "vue=attaques" (environ 4 min en 2048). "peint clips" ne refait que les animations (environ 10 s). Ajouter res=1024 pour un essai.
Photos seules : MSYS_NO_PATHCONV=1 node tools/blender/boss/photo.mjs <nom> "vue=attaques&pose=Entree:.4,Rugit:.5". Ajouter nuit=1 pour juger l'émissif.
Atelier : src/labs/boss_modeles.ts.

## Faiblesses
- Le code d'acteurs ignore aujourd'hui les clips embarqués des neuf boss 'ual' : sans la petite modification décrite dans « besoins », ils jouent les clips communs de secours. Les attaques signature et l'entrée n'apparaissent pas en jeu.
- Goulbrak souffre le plus de ce repli : il est sculpté pour se tenir voûté, et avec le repos commun sa tête s'enfonce dans le torse.
- Animations contrôlées sur images fixes, pas en vidéo ni dans un vrai combat : raccords, glissement des pieds et calage sur les frappes restent à juger en jeu. Pour Sylvain et Tissombre, je n'ai pas photographié toutes les animations.
- Fenrath est le moins abouti de près : mèches de crinière anguleuses, poil un peu flou. Correct à distance de jeu.
- Très gros plan : visage de Grolk un peu flou, dents hautes de Goulbrak qui semblent posées sur la gencive.
- Pas de mâchoire ni de visage animés sur les neuf boss au squelette commun : la gueule de Fenrath reste ouverte en permanence. Seuls Tissombre et Sylvain ouvrent la gueule.
- Capes, jupes et pagnes suivent les os sans simulation de tissu : ils s'étirent dans les grandes fentes (robe de Nymvara, tabard d'Ossevain).
- Environ 25 Mo au total pour les onze GLB : à charger à l'entrée du donjon, pas au démarrage. Aucune mesure d'images par seconde n'a été faite.
- Les scripts importent en direct tools/blender/monstres/humanoides_*.py et tools/blender/heros/anims.py : si ces fichiers voisins changent, une nouvelle cuisson peut différer. Les GLB livrés n'en dépendent pas.

## Besoins
- Module acteurs, src/view/actors/rig.ts, classe Bibliotheque : ajouter un 4e paramètre de constructeur « private maison?: Map<string, THREE.AnimationClip> », puis dans clip(nom) : const m = this.maison?.get(nom), b = m ?? this.bruts.get(nom); c = b ? convertir(b, this.rig, m ? undefined : this.src) : null;
- Module acteurs, src/view/actors/monstre.ts : pour rig 'ual', passer new Map(g.animations.map((c) => [c.name, c])) en 4e argument, donner { ...f.clips, ...f.maison } comme table de clips à Anime, garder f.clips pour styleDe, et ajouter maison?: Record<string, string> et entree?: string à l'interface Fiche. Modification proposée, non testée.
- Module boss ou cinématiques : jouer le clip fiche.entree à la première apparition du boss, en bloquant ses attaques pendant 3,4 à 4,2 s.
- Module interface : placer les étiquettes au-dessus des coiffes si une barre de vie flotte au-dessus des boss, car height ne compte pas les couronnes.
- Module effets : flammes des bougies de Grolk, braises de Vulkhar, gouttes de Goulbrak et feuilles de Sylvain ne sont que peintes ou sculptées. Des particules sur les points d'attache tete, dos et arme_bout les compléteraient.

## Crédits
- Aucun nouvel asset externe téléchargé.
- Grolk : corps et textures de départ du Puglin, Quaternius Bestiary, licence QAL 1.0 (déjà dans CREDITS.md), largement repeint et équipé.
- Squelette de 65 os, corps de base et clips communs : Quaternius Universal Base Characters et Universal Animation Library, CC0 (déjà dans CREDITS.md).
- Tout le reste (sculptures, peintures, rigs de Tissombre et Sylvain, animations propres) est une création originale, faite par les scripts de tools/blender/boss.
