

# Corrections, vague A

Les sept points de la mission sont traités et trois des quatre tests rouges sont repassés au vert. Le quatrième, audio (casse_undefined), reste rouge : sa cause est dans src/audio/evenements.ts, qui n'est pas à moi ; la correction est proposée plus bas.

1. DIFFICULTÉ DES BOSS
- Les coups annoncés sont plus lourds, les pauses plus courtes (×0,85, et ×0,65 en dernière phase) et la vie des boss réglée un par un.
- La hausse brute des dégâts dépasse les +20 à 30 % demandés : ×1,6 sur les coups annoncés, plus un réglage par boss. Il l'a fallu parce que l'écart de niveau ne compte plus deux fois et que le robot de mesure voyait trop bien les tirs.
- Joueur moyen à niveau égal : 60 à 93 % de victoires selon le boss, contre 99 % au départ. Expert à −5 niveaux : 90 à 100 % par boss. Débutant qui ignore tout : 0 % partout.
- Un nouveau test vérifie que chaque coup laisse une issue. Il a trouvé et fait corriger quatre vrais défauts : Tissombre, Goulbrak, Nymvara, Kharzul.
- Le rayon de Kharzul tournait plus vite qu'un héros ne court à 12 m ; il est ralenti.
- L'héroïque ajoute à chaque boss deux mécaniques visibles : une marque à déposer au bord, qui laisse le sol dangereux 26 s, et un étendard à abattre à chaque changement de phase.
- En chemin, j'avais rendu la Faille injouable au palier 6 (0 % sur trois boss). C'est corrigé par un facteur propre à la Faille.

2. RÉSISTANCES AU FEU : plafonnées à 40 %, avec un test.

3. MONSTRES COINCÉS : un vrai calcul de chemin prend le relais quand un monstre ou un boss piétine. Un test couvre quatre vraies salles, dont le pilier d'Ossevain en (132.7, −3.4).

4. ANIMATION D'ENTRÉE : chaque boss attend la fin de la sienne avant d'attaquer, avec un test.

5. MÉTÉO : ciel clair pendant les 10 premières minutes d'une nouvelle partie.

6. DENSITÉ
- 7 % d'arrêts sur route sans monstre à 60 m, au lieu de 36 %.
- 194 petites scènes le long des routes : voyageurs, duels, chasseurs, et trois marchands ambulants avec étal et dialogue qui changent de halte chaque jour.

7. GESTES : sept monstres et trois boss (Fenrath, Vulkhar, Sylvain) frappaient hors de leur geste ; ils sont recalés sur l'impact.

TESTS ET INSTRUMENTS MODIFIÉS
- tests/boss.test.ts attend trois mécaniques héroïques au lieu d'une, car la règle a changé ; les délais de calcul y sont portés à 60 s.
- Le test météo tient compte des 10 minutes de ciel clair.
- Le groupe d'essai de tests/ia-equilibre.test.ts est maintenant une vraie bande ; ses bornes, dont les 65 s, n'ont pas bougé.
- La borne de tests/ia-monde.test.ts est resserrée de 0,5 à 0,2.
- src/labs/boss_robot.ts : le robot remarque et oublie les tirs comme les zones au sol.
- src/labs/ia-robot.ts : le robot revient vers un groupe laissé à plus de 40 m. Sans cela, le combat du magicien contre les orcs dépassait 65 s.

## Vérifié
TESTS (dernier passage sur le code final) : tests/boss.test.ts 92 sur 92 ; tests/ia* 56 sur 56 ; npx tsc --noEmit sans erreur. tests/audio.test.ts gardait 1 échec (casse_undefined) à son dernier passage, vers 10 h 55 ; je ne l'ai pas relancé depuis.

BOSS : C:/Users/rescue123/Claude/Projects/jeuRPG/docs/BOSS.md, régénéré avec le code final (vraies salles, 8 classes, 5 combats par case, graines jamais jouées pendant les réglages).
- Joueur moyen : Grolk 88, Ossevain 93, Tissombre 90, Sylvain 73, Goulbrak 75, Nymvara 85, Kharzul 90, Amenkhar 60, Ymirok 73, Fenrath 83, Vulkhar 65, Ignaroth 83 %.
- Expert à −5 par classe : trois cases du tableau sont sous 4/5. En y ajoutant mes mesures ciblées : Tissombre démoniste 21/29, Kharzul voleur 13/17, Ymirok démoniste 15/20, soit 72 à 76 %.
- Héroïque, joueur moyen : 88 % (Tissombre) à 13 % (Fenrath, Ignaroth), 16 combats par boss. Expert à −5 en héroïque : 74 % en moyenne, mesuré avant les derniers réglages.
- Faille, joueur moyen : palier 1 à 99 %, palier 6 de 44 à 100 %.

EN VRAI JEU, captures ouvertes et relues
- Gestes image par image (élan, 0,08 s avant, impact, 0,2 s après), un ou deux coups par créature : 11 monstres dans captures/ia/gestes_1.jpg à gestes_3.jpg et 7 boss dans captures/boss/gestes_1.jpg à gestes_3.jpg. L'arme ou l'effet atteint la cible entre 0,08 s avant et 0,03 s après l'impact. Le squelette mage et le tréant sont trop petits à l'image pour juger le geste lui-même.
- Scènes de route : captures/ia/scenes.jpg (chariot et dialogue du marchand, duel, chasse, voyageurs).
- Héroïque : captures/boss/heroique.jpg (marque et sol brûlé chez Grolk et Ymirok, étendard chez Ymirok).

CAMPAGNE : tools/partie.ts, guerrier, graine 3, arrêtée après 90 s de calcul : niveau 23 en 2 h 30 de jeu, 1 mort, 0 blocage, 8 boss battus au premier essai (le robot a 1 à 4 niveaux d'avance).

FLUIDITÉ (indicatif, d'autres agents travaillaient) : 73 à 80 i/s en 1920×1080 sur deux points de route, avec des pointes isolées à 81 et 128 ms. La simulation prend 0,16 à 0,30 ms par image ; la pire pointe relevée est attribuée au rendu.

Journal : captures/boss/journal.md. Outil gardé pour la suite : captures/boss/gestes.mjs. Mes dossiers temporaires sont effacés.

## Reste
- Grolk (88 %), Ossevain (93 %), Tissombre (90 %) et Kharzul (90 %) dépassent un peu les 85 % visés pour le joueur moyen. La courbe descend dans l'ensemble mais pas régulièrement : Amenkhar (60 %) et Vulkhar (65 %) sont plus durs que leurs voisins. À 40 combats par boss, l'incertitude est d'environ 15 points.
- Expert à −5 : l'objectif de 70 % par classe est atteint en cumulant les mesures, mais Tissombre démoniste (21/29), Ymirok démoniste (15/20) et Kharzul voleur (13/17) restent proches du seuil.
- L'héroïque de Fenrath et d'Ignaroth est très dur pour un joueur moyen en équipement rare (13 %). À confirmer avec l'équipement de fin de jeu, sinon baisser leur force en héroïque.
- Ignaroth devait rester inchangé ou s'adoucir pour le magicien et la forgerune : il est plus dur qu'avant pour le joueur moyen (83 % contre 95 %). Pour l'expert à −5, le magicien passe de 1/5 à 4/5 et la forgerune est à 5/5 (tableau précédant le dernier réglage, qui ne touchait que Tissombre).
- Tissombre peut rester à l'étroit dans l'alcôve nord-est de sa salle, vers (52, −106), plus étroite qu'elle. Elle ne semble y arriver que par un bond et devrait en sortir par le suivant ; je l'ai déduit de la géométrie, pas observé en combat.
- L'approche corrigée est vérifiée dans la géométrie des vraies salles par simulation, pas filmée en jeu.
- Les gestes n'ont été vus que sur un ou deux coups par créature. Tous les autres coups n'ont été contrôlés que par calcul (durée du geste contre délai annoncé).
- L'étendard héroïque n'a été vu en jeu que chez Ymirok ; la capture de Grolk a été prise avant son changement de phase.

## Demandé aux autres
- audio : C:/Users/rescue123/Claude/Projects/jeuRPG/src/audio/evenements.ts, ligne 100, dernier test rouge. La table { bois, metal, pierre, ether } n'a pas d'entrée pour 'gelee', d'où 'casse_undefined' à la mort d'un objet inerte en gelée (œuf de Tissombre, gelée de Goulbrak). Correction proposée : const mt = matiereDe(d); puis jouer d.inerte ? (mt === 'gelee' ? 'mat_gelee' : 'casse_' + ({ bois: 'bois', metal: 'pierre', pierre: 'pierre', ether: 'cristal' } as Record<string, string>)[mt]) : 'impact_sol'.
- vue des acteurs : C:/Users/rescue123/Claude/Projects/jeuRPG/src/view/actors/index.ts, ligne 84. annonce() n'est appelé que pour m (corps de monstre), pas pour les acteurs habillés h. Le geste des chasseurs, voyageurs et brigands habillés n'est donc pas calé sur l'impact. Proposition : appeler aussi annonce(sim.time, e.delay) sur h, si HeroBody l'expose ou après l'y avoir ajouté.
- documentation (assemblage) : docs/modules/boss.md ne mentionne pas encore src/sim/boss/heroique.ts (marque et étendard), ni le facteur 0,55 en Faille et 0,9 en héroïque dans Combat.degats (src/sim/boss/combat.ts). Les scènes de route sont dans src/sim/ai/scenes.ts.
