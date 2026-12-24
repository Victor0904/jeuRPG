# classes

## Résumé
LIVRÉ : 8 classes (9 sorts, 1 ultime, 21 talents dont 3 clés de voûte chacune), 10 armes, statuts communs et de classe, serviteurs (loup, diablotin, colosse), src/sim/specials.ts, tools/equilibre.ts, docs/EQUILIBRE.md, tests/classes.test.ts, atelier src/labs/classes_essai.ts.
BLOQUANT : src/sim/combat.ts n'émet toujours pas l'événement 'lance'. Sans lui, le Contraste du Magicien et une douzaine de talents restent muets en jeu. Mon outil et mes tests l'émettent eux-mêmes (relaisLance) : les chiffres ci-dessous supposent donc cette ligne ajoutée.
MESURÉ (vraie Sim, robot, 6 graines, mannequin de rang boss sans armure, équipement égal) : écart entre classes en cible unique, meilleure branche de chacune, 10,3 % au niv. 10, 9,9 % au niv. 20, 9,9 % au niv. 30 (objectif 12 %). En moyenne des 3 branches : 14,8 / 11,6 / 8,8 %. Pire branche à 13,9 % de la meilleure de sa classe (objectif 15 %).
SANS 'lance' (mesuré) : au niv. 30 le Magicien tombe de 5,28 à 4,11 et la Célérité du Chronolame de 5,01 à 4,05 ; l'objectif de 12 % n'est alors plus tenu.
TESTS : classes.test.ts 31/31 en 10 s environ : cohérence des données, 29 points dépensables, statuts et spéciaux existants, chacun des 168 talents change une partie jouée, 10 mécaniques précises.
CONTRÔLES : tsc sans erreur dans mes fichiers (reste une erreur dans src/view/vfx/recettes.ts, pas à moi). Suite complète : 388/393 ; 4 dépassements de 5 s et 1 seuil de performance, machine chargée ; ces fichiers passent tous relancés à part.
NON VÉRIFIÉ : rien n'a été vu dans le navigateur (animations, effets, icônes).

## API
BRANCHEMENT : importer './specials' une fois (effet de bord). Le fichier remplit registry.data.classes, weapons, statuses et monsters (fam_loup, fam_diablotin, fam_colosse), registry.specials, registry.passives, et pousse le système 'classes' dans registry.systems. À importer avant de créer new Sim(...).
DONNÉES : src/data/classes/index.ts exporte CLASSES: Record<ClassId, ClassDef>, texteSort(def: AbilityDef): string et texteTalent(t: TalentDef, rang: number): string. src/data/weapons.ts exporte WEAPONS, src/data/statuses.ts exporte STATUSES, src/data/classes/familiers.ts exporte FAMILIERS, src/data/classes/outils.ts les aides d'écriture (cone, cercle, deg, st, coup, proj, zone, ab, branche...).
TEXTES : les desc contiennent {0}, {1} (sorts) et {v} (talents) : ne jamais les afficher bruts. Sorts : texteSort(sim.resolve(sim.player, id)) donne les valeurs avec talents. Talents : texteTalent(talent, rang).
IDENTIFIANTS : sorts <gue|vol|mag|dem|pre|syl|for|chr>_<nom>, talents <préfixe>t_<nom>, armes <type>_1..4, _lourde, _charge, _art. Icônes attendues : sort/<id>, talent/<id>, statut/<id>.
CHAMPS FACULTATIFS AJOUTÉS à types.ts : effects sur l'action 'special', v sur TalentDef, ecole sur ClassDef.
OUTIL : npx tsx tools/equilibre.ts (tout, environ 1 min, réécrit docs/EQUILIBRE.md) ; <classe> ; <classe> <branche> <niveau> <cibles> (détail par source) ; barres [classe] [niveau] [cibles] ; armes. npx tsx src/labs/classes_essai.ts <classe> [branche] : apport de chaque talent.

## Faiblesses
- Les chiffres d'équilibre supposent l'événement 'lance' émis par le noyau, ce qui n'est pas encore le cas en jeu (voir besoins).
- Les barres du robot ont été choisies puis réglées à la main d'après une recherche des meilleures barres. Au dernier passage de cette recherche en cible unique, l'écart avec la meilleure barre restait sous 15 % environ, sauf Givre (29 %), corrigé ensuite. La recherche n'a pas été relancée après les derniers réglages.
- Les 12 % portent sur la meilleure branche de chaque classe. En moyenne des trois branches, l'écart est de 14,8 % au niveau 10.
- Contre trois cibles, l'écart reste grand : Guerrier, Forgerune et Chronolame font 12 à 14, le Voleur 6,5 à 8,3, le Sylvarque 7,3 à 8,5 (barres prévues pour une cible). Avec une barre de zone, le Voleur Venin monte à environ 10.
- Au niveau 30 le robot fait 4,9 à 5,3 fois la puissance, contre 3,19 attendu par curves.ts, et les talents rapportent bien plus que le +45 % prévu. Un joueur qui esquive et vise fera moins, mais je n'ai pas mesuré combien : durée des boss à vérifier en jeu.
- Deux clés de voûte de branches différentes sont prenables avec 29 points (13 + 13). C'est mesuré ainsi et laissé volontairement, mais cela réduit le poids du choix.
- La mesure de survie est sommaire : un coup par seconde qui grossit, sans esquive. Les classes en tissu tiennent 6 à 9 s (14 s en Égide), le Guerrier Rempart 22 s.
- Le mannequin n'a ni armure ni résistances : les classes physiques feront un peu moins contre un boss cuirassé, surtout à bas niveau.
- Le test « chaque talent change la partie » prouve un effet, pas sa valeur exacte. Les nombres écrits dans les textes ont été comparés aux données par un script ponctuel, qui n'est pas dans les tests.

## Besoins
- NOYAU, prioritaire : dans launch() de src/sim/combat.ts, juste avant « if (a === s.player) { », ajouter : s.emit({ t: 'lance', id: a.id, ability: ab.id, yaw: aim.yaw, target: aim.targetId ?? 0 }); L'événement est déjà déclaré dans types.ts, et src/data/powers.ts (module butin) l'attend aussi. En dépendent chez moi : Contraste et Triade ; Bouffée d'air, Plein midi, Plume et plomb, Vitesse de pointe ; Bain de sang (coût en vie), Force du charroi ; Une ombre de plus (Pas feutré), Garde haute ; Coup de fouet ; Semis, La forêt en marche ; Coquille de scories ; Le créancier.
- Après cet ajout : relancer npx tsx tools/equilibre.ts et tests/classes.test.ts. Le relais de l'outil se coupe seul dès que combat.ts contient t: 'lance'.
- INTERFACE : afficher sorts et talents par texteSort(sim.resolve(...)) et texteTalent(...), et prévoir la jauge secondaire res2 (Combo, Éclats d'âme, Ferveur).
- ICÔNES : clés sort/<id>, talent/<id> et statut/<id> pour toutes les entrées de CLASSES et STATUSES.
- MODÈLES : 'loup' (teinte lune), 'imp' (teinte braise) et 'golem' (teinte obsidienne) pour les serviteurs ; je n'ai pas vérifié leur présence au catalogue de la vue.
- EFFETS VISUELS : couvrir les clés vfx de src/data/classes/*.ts, weapons.ts, statuses.ts et specials.ts (par exemple taille_temps, colonne, meteore, enclume, sablier, minuit, stase_fin, plaie, ronces, crocs, lave).
- BOSS et INTÉGRATION : essayer chaque classe en jeu contre un vrai boss aux niveaux 10 et 30 pour vérifier la durée des combats.

## Crédits

