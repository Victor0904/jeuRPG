

# Corrections, vague A

Les 8 points de la mission sont traités et la dernière série du robot tient l'objectif de durée. L'histoire dure 3 h 25 en moyenne pour un joueur moyen (3 h 24 avec une autre graine). Un joueur habile sans quêtes secondaires (sauf celles des montures) met 3 h 00 en moyenne, 2 h 33 au plus court. Le démoniste et le sylvarque dépassent encore 3 h 30.

1. **Champions** (s_quarantieme et les autres) : un champion mort ou absent revient quand on approche de son repaire, et s'il était déjà tombé l'exploit compte. En vérifiant dans le vrai jeu, j'ai vu deux champions identiques à la fois ; c'est corrigé et testé.
2. **s_obsidienne** : 8 cœurs demandés, 8 comptés, un cœur assuré par proie.
3. **Butin** : par partie, les rares passent de 90 à 60 et les épiques de 61 à 40, pour 78 communs. Le Codex lit la même table que le jeu, ses pourcentages restent donc exacts.
4. **Rythme** : nouvelle courbe d'expérience, parts d'expérience des quêtes revues, 13 chasses raccourcies de 2 proies. Plus aucun niveau ne dépasse 10 min en moyenne (le pire était à 18,9).
5. **vendre_rebut** ignore les objets verrouillés.
6. **Robot** : plus aucune immobilité devant un boss. Il garde sa cible, vise les soigneurs d'abord, ramasse les objets de quête en combattant et ne part plus chercher l'œuf de dragon avant de rendre le chapitre 3.
7. **Quêtes** : textes relus, objectifs clarifiés. L'ouverture enchaîne un enjeu, un manteau visible sur le dos, le passage du dragon et l'attaque des loups. Le repère de chasse quitte maintenant une zone vidée.
8. **docs/PARTIES.md** est écrit : 24 parties complètes, 3 séries de 8 classes, toutes finies.

Les deux fichiers de tests rouges (butin-quetes et butin-save) sont verts. J'y ai adapté les valeurs attendues aux nouvelles quêtes 1 et 2. J'ai aussi porté à 60 s le délai de trois tests qui dépassaient 5 s quand la machine est chargée, sans toucher à leurs vérifications.

## Vérifié
**Tests** : npx tsc --noEmit sans erreur ; tests/butin* et tests/robot : 80 sur 80. Suite complète : 1059 sur 1065. Des 6 échecs, 3 ont disparu en relançant les fichiers concernés (dont un test à moi, trop lent sous charge). Les 3 autres persistent et ne viennent pas de mes fichiers : icones, audio, noyau-instances (voir pour_les_autres).

**Parties du robot** (docs/PARTIES.md, 24 décembre, 11 h 15 à 11 h 28 ; boss et classes stables, seule la Faille a changé entre les séries) :
- Série A, habileté 0,6, moitié des secondaires, graine 1 : moyenne 3 h 25, de 2 h 53 (guerrier) à 4 h 19 (démoniste), 5,8 morts.
- Série B, mêmes réglages, graine 2 : moyenne 3 h 24, de 2 h 57 à 3 h 55, 6,4 morts.
- Série C, habileté 0,95, histoire seule : moyenne 3 h 00, de 2 h 33 à 3 h 30, 3,9 morts.
- Minutes par niveau en moyenne : 3,5 à 9,7 en A, 3,3 à 9,8 en B. Dans une partie isolée, un niveau peut encore durer 14,8 min (A) ou 18,2 min (B).
- Boss : 52 à 149 s, 1,0 à 1,6 essai en A ; Fenrath monte à 2,8 essais en B.
- Blocages : 10 en A, 5 en B, 3 en C ; aucun devant un boss en A et B.

**Dans le vrai jeu** (/index.html) :
- captures/butin/ouverture/ : manteau visible sur le dos, dragon au-dessus de l'autel, loups. Les trois premières quêtes ont pris 531 s de jeu au robot en prêtre ; dans les séries, 7 à 15 min selon la classe (une exception à 34 min).
- captures/butin/quetes/ : dialogues des trois premières quêtes ; le Quarantième seul à son poste, combattu, puis quête rendue.

**Essais ciblés** : s_obsidienne n'était pas finie en 8 min par le prêtre ; après la correction du robot, 2,4 à 3,9 min pour trois classes. Dégâts du robot en groupe au niveau 12 : démoniste de 38 à 74 PV/s, sylvarque de 39 à 104.

## Reste
- Le démoniste (4 h 19 puis 3 h 44) et le sylvarque (4 h 01 puis 3 h 55) dépassent 3 h 30 ; le prêtre (3 h 34 et 3 h 33) de peu. La rotation du robot est simple, donc une part vient de lui ; je n'ai pas séparé la part du robot de celle de la classe.
- Une même classe varie jusqu'à 35 min d'une série à l'autre, avec deux parties seulement par classe : seuls les grands écarts comptent.
- Fenrath est le point dur : jusqu'à 6 essais pour le magicien (graine 2), et 14 morts à la Citadelle du Loup Blanc en série B.
- Le robot tourne parfois 2 à 3 min autour du ponton de Pont-Vaseux (3 parties sur 16). Un héros en sort dans presque toutes les directions : c'est sa recherche de chemin, non corrigée. Il se prend aussi parfois dans les tombes clôturées devant la crypte de Valdoré.
- Les épiques ont bien baissé d'un tiers, mais 40 par partie font encore un épique toutes les 5 min environ. Pour en faire un vrai événement, il faudrait baisser encore src/data/loot.ts : c'est un choix de conception.
- Le robot ne lit pas les dialogues et ne se perd pas : un vrai joueur mettra plus longtemps. Aucune partie n'a été jouée par un humain.
- docs/modules/butin.md est périmé (10 pouvoirs dits muets, rythme dit estimé par un modèle). Je ne l'ai pas modifié, car il n'est pas dans mes fichiers.

## Demandé aux autres
- icônes : tests/icones.test.ts est rouge, il manque les icônes sort/route_coup, sort/route_revers (src/data/monsters.ts:519) et statut/boss_ralliement (src/data/bosses.ts:311).
- audio : src/audio/evenements.ts:100, la mort d'un objet inerte joue « casse_undefined » (vu à Ambre-Noir) quand matiereDe(d) rend une matière absente de la table. Correction : 'casse_' + (({ bois: 'bois', metal: 'pierre', pierre: 'pierre', ether: 'cristal' } as Record<string, string>)[matiereDe(d)] ?? 'bois'). tests/audio.test.ts est rouge pour cela.
- noyau : tests/noyau-instances.test.ts « cuivre_creux se termine » échoue à chaque fois, l'automate du test reste bloqué en (42, -25), au contact d'une stalagmite et d'un wagonnet. Mon robot, lui, finit cette mine dans les 24 parties. À corriger dans l'automate, ou en écartant la stalagmite (42, -25,5) dans src/world/dungeons.
- donjons : src/world/dungeons, cuivre_creux, salle « pont » : la corniche d'environ 0,7 m derrière la fosse, vers (49, 45,5), est un cul-de-sac où l'on se coince. La fermer ou l'élargir à 2 m.
- boss : src/sim/boss/fenrath.ts, traque et bonds (c: 2.7 à 2.8) enlèvent 65 à 69 % de la vie d'un magicien en équipement rare de niveau 25, et deux charges se suivent à 2 s : deux erreurs tuent. Proposition : c: 2.8 → 2.3 pour les passages non parables, ou 0,5 s de plus entre deux passages.
- ia : src/sim/ai/evenements.ts:14, le premier événement du monde tombe à 150 s, en pleine scène du dragon. Proposition : prochain: sim.time + (sim.state.quests.p1_grelot?.state === 'rendue' ? 150 : 600).
- ia : à Fangebrume, les groupes de nagas avec 2 ou 3 soigneuses (oracles) se soignent entre elles et rendent le combat très long au niveau 12. Limiter à une soigneuse par groupe.
- classes : démoniste, prêtre et sylvarque manquent de ressource aux niveaux 5 à 12 (13 à 25 sur 100 en moyenne en combat). Baisser le coût des sorts de base du démoniste (lèpre, trait) ou augmenter la régénération à bas niveau.
- monde : les tombes clôturées devant la crypte de Valdoré, vers (-2262, 1132) et (-2280, 1150), n'ont qu'un côté ouvert. Ouvrir un second côté.
- caméra / interface : dialogue avec Odeline à Clairmoulin, le personnage sort du cadre et on voit surtout le mur (captures/butin/quetes/dialogue-p1_feu.png). Le héros avait été téléporté près d'elle : à revérifier en arrivant à pied.
- rendu : avertissement vu une fois dans le vrai jeu, « GL_INVALID_OPERATION: glDrawArrays: Feedback loop formed between Framebuffer and active Texture ».
- interface : src/ui/panels/logique.ts:36, le filtre sur les objets verrouillés fait maintenant double emploi avec vendre_rebut ; sans danger.
