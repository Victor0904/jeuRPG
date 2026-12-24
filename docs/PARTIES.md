# Parties complètes jouées par le robot

Mesures du 24 décembre 2026, de 11 h 15 à 11 h 28, une fois les classes et les boss réglés (entre les séries, seul le réglage de la Faille a bougé, et l'histoire n'y passe pas).

**Méthode.** `tools/partie.ts` joue une partie du niveau 1 à la dernière quête, dans la vraie simulation à 60 pas par seconde, sans affichage. Le robot n'a que les commandes d'un joueur : il marche, lit les repères de quête, vend, s'équipe, esquive avec du retard et se trompe. Il ne triche ni sur la vie, ni sur les trajets, mais il lit la position exacte des monstres et des objets, ce qu'un joueur doit chercher des yeux.

**Trois séries de 8 classes, 24 parties, toutes finies.**

| Série | Habileté | Secondaires | Durée moyenne | De | À | Morts |
|---|---|---|---|---|---|---|
| A, joueur moyen, graine 1 | 0,6 | la moitié | **3 h 25** | 2 h 53 | 4 h 19 | 5,8 |
| B, joueur moyen, graine 2 | 0,6 | la moitié | **3 h 24** | 2 h 57 | 3 h 55 | 6,4 |
| C, joueur habile, l'histoire seule | 0,95 | montures seulement | **3 h 00** | 2 h 33 | 3 h 30 | 3,9 |

Objectif : 3 h à 3 h 30 pour un joueur moyen, jamais moins de 2 h. Tenu en moyenne ; le démoniste et le sylvarque le dépassent.

Refaire : `npx tsx tools/partie.ts <classe> --habilete 0.6 --secondaires 0.5 --graine 1` (environ 2 min de calcul par partie).

## Série A

| Classe | Histoire | Niveau 30 à | Morts | Quêtes | Combat | Trajets | Monstres vaincus |
|---|---|---|---|---|---|---|---|
| Guerrier | 2 h 53 | 2 h 42 | 2 | 54 | 73 min | 88 min | 806 |
| Voleur | 3 h 17 | 3 h 01 | 21 | 54 | 90 min | 91 min | 856 |
| Magicien | 3 h 10 | 2 h 55 | 4 | 55 | 83 min | 90 min | 888 |
| Démoniste | 4 h 19 | 3 h 54 | 9 | 54 | 145 min | 94 min | 1006 |
| Prêtre | 3 h 34 | 3 h 19 | 3 | 56 | 109 min | 89 min | 871 |
| Sylvarque | 4 h 01 | 3 h 43 | 1 | 54 | 133 min | 91 min | 884 |
| Forgerune | 3 h 05 | 2 h 51 | 2 | 54 | 75 min | 97 min | 827 |
| Chronolame | 2 h 58 | 2 h 47 | 4 | 54 | 75 min | 91 min | 842 |
| **Moyenne** | **3 h 25** | 3 h 09 | 5,8 | 54 | 98 min | 91 min | 873 |

« Histoire » va jusqu'à la dernière quête du chapitre 6. Le reste du temps (une quinzaine de minutes) : ramassage du butin, leviers et portes des donjons, repos. Les dialogues sont instantanés pour le robot : un joueur qui les lit ajoute ce temps.

### Butin trouvé

| Classe | Communs | Inhabituels | Rares | Épiques | Légendaires | Reliques |
|---|---|---|---|---|---|---|
| Guerrier | 64 | 141 | 57 | 39 | 10 | 3 |
| Voleur | 83 | 141 | 53 | 43 | 12 | 2 |
| Magicien | 63 | 121 | 60 | 37 | 7 | 3 |
| Démoniste | 91 | 152 | 68 | 34 | 8 | 2 |
| Prêtre | 80 | 124 | 66 | 37 | 6 | 3 |
| Sylvarque | 73 | 139 | 58 | 43 | 12 | 3 |
| Forgerune | 85 | 113 | 62 | 43 | 9 | 4 |
| Chronolame | 86 | 112 | 53 | 42 | 9 | 5 |
| **Moyenne** | 78 | 130 | 60 | 40 | 9 | 3 |

Avant réglage (relevé de la première vague), une partie donnait 90 rares, 61 épiques et 56 communs. Les objets rares et épiques ont baissé d'un tiers. Le Codex lit la même table que le jeu (`src/data/loot.ts`), ses pourcentages restent donc exacts.

### Minutes par niveau

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Minutes | 3,5 | 3,9 | 5,7 | 4,3 | 4,2 | 6,7 | 7,1 | 8,3 | 7,0 | 7,3 | 6,9 | 6,3 | 8,3 | 9,7 | 8,3 |

| Niveau | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Minutes | 8,8 | 7,7 | 7,2 | 5,4 | 6,8 | 6,1 | 6,0 | 6,6 | 6,6 | 3,9 | 8,2 | 6,7 | 7,4 | 4,6 |

Avant réglage : 18,9 min au niveau 13, 14 au niveau 29, 10,7 aux niveaux 8 et 9. Aucune moyenne ne dépasse maintenant 10 min. Dans une partie donnée, il reste des niveaux plus longs (jusqu'à 14,8 min en A, 18,2 min en B), surtout au niveau 26 quand Fenrath résiste.

### Boss

| Boss | Niveau du héros | Durée moyenne | Durées extrêmes | Essais (moyenne) |
|---|---|---|---|---|
| Grolk | 5,5 | 94 s | 76 à 112 s | 1,0 |
| Sire Ossevain | 8,0 | 109 s | 79 à 154 s | 1,0 |
| Tissombre | 11,0 | 52 s | 34 à 73 s | 1,0 |
| Vieux-Sylvain | 13,0 | 87 s | 47 à 122 s | 1,3 |
| Goulbrak | 16,0 | 120 s | 92 à 155 s | 1,0 |
| Nymvara | 17,9 | 86 s | 59 à 110 s | 1,0 |
| Kharzul | 20,0 | 85 s | 60 à 115 s | 1,0 |
| Amenkhar | 22,0 | 103 s | 71 à 175 s | 1,5 |
| Ymirok | 24,3 | 95 s | 71 à 122 s | 1,4 |
| Fenrath | 26,6 | 95 s | 66 à 121 s | 1,6 |
| Vulkhar | 28,9 | 96 s | 73 à 124 s | 1,0 |
| Ignaroth | 30,0 | 149 s | 113 à 201 s | 1,3 |

Morts par lieu : Citadelle du Loup Blanc 10, Trône de Braise 6, Mine de Cuivre-Creux 5, Valdoré (dehors) 4, Tombeau du Roi-Scarabée 4, Obsidienne (dehors) 3, Sanctuaire des Racines 3, Temple Englouti 3, Mine de Givrefer 3, Crypte de Valdoré 3, Forge d’Obsidienne 1, Mine d’Ambre-Noir 1.

## Série B

| Classe | Histoire | Niveau 30 à | Morts | Quêtes | Combat | Trajets | Monstres vaincus |
|---|---|---|---|---|---|---|---|
| Guerrier | 2 h 57 | 2 h 48 | 0 | 51 | 77 min | 89 min | 774 |
| Voleur | 3 h 10 | 3 h 01 | 8 | 52 | 74 min | 101 min | 809 |
| Magicien | 3 h 32 | 3 h 14 | 10 | 52 | 95 min | 97 min | 849 |
| Démoniste | 3 h 44 | 3 h 30 | 11 | 52 | 119 min | 88 min | 794 |
| Prêtre | 3 h 33 | 3 h 23 | 3 | 52 | 106 min | 90 min | 828 |
| Sylvarque | 3 h 55 | 3 h 40 | 6 | 52 | 127 min | 91 min | 880 |
| Forgerune | 3 h 01 | 2 h 54 | 6 | 53 | 72 min | 97 min | 751 |
| Chronolame | 3 h 19 | 3 h 10 | 7 | 52 | 86 min | 100 min | 830 |
| **Moyenne** | **3 h 24** | 3 h 12 | 6,4 | 52 | 95 min | 94 min | 814 |

| Classe | Communs | Inhabituels | Rares | Épiques | Légendaires | Reliques |
|---|---|---|---|---|---|---|
| Guerrier | 72 | 109 | 55 | 45 | 10 | 2 |
| Voleur | 87 | 114 | 58 | 41 | 7 | 1 |
| Magicien | 77 | 129 | 61 | 33 | 10 | 3 |
| Démoniste | 71 | 123 | 57 | 44 | 5 | 3 |
| Prêtre | 72 | 136 | 62 | 42 | 7 | 2 |
| Sylvarque | 74 | 129 | 50 | 42 | 6 | 3 |
| Forgerune | 63 | 122 | 58 | 38 | 10 | 4 |
| Chronolame | 81 | 140 | 52 | 41 | 6 | 3 |
| **Moyenne** | 75 | 125 | 57 | 41 | 8 | 3 |

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Minutes | 3,3 | 5,1 | 5,8 | 3,4 | 5,2 | 7,6 | 7,0 | 8,5 | 8,2 | 6,6 | 7,8 | 5,6 | 9,1 | 9,6 | 9,8 |

| Niveau | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Minutes | 4,2 | 7,4 | 9,2 | 6,1 | 6,3 | 6,2 | 6,2 | 6,5 | 5,3 | 6,2 | 9,5 | 7,3 | 6,1 | 3,7 |

| Boss | Niveau du héros | Durée moyenne | Durées extrêmes | Essais (moyenne) |
|---|---|---|---|---|
| Grolk | 5,3 | 96 s | 66 à 121 s | 1,1 |
| Sire Ossevain | 7,9 | 112 s | 78 à 186 s | 1,0 |
| Tissombre | 11,0 | 51 s | 42 à 63 s | 1,0 |
| Vieux-Sylvain | 13,0 | 97 s | 73 à 148 s | 1,1 |
| Goulbrak | 16,1 | 117 s | 72 à 162 s | 1,0 |
| Nymvara | 18,0 | 80 s | 54 à 104 s | 1,1 |
| Kharzul | 20,4 | 87 s | 70 à 111 s | 1,0 |
| Amenkhar | 22,0 | 125 s | 88 à 192 s | 1,0 |
| Ymirok | 24,6 | 89 s | 56 à 113 s | 1,0 |
| Fenrath | 26,4 | 109 s | 63 à 207 s | 2,8 |
| Vulkhar | 28,5 | 87 s | 64 à 112 s | 1,4 |
| Ignaroth | 30,0 | 130 s | 96 à 166 s | 1,6 |

Morts par lieu : Citadelle du Loup Blanc 14, Mine de Cuivre-Creux 7, Trône de Braise 7, Temple Englouti 4, Forge d’Obsidienne 4, Crypte de Valdoré 3, Valdoré (dehors) 3, Sanctuaire des Racines 2, Mine de Givrefer 1, Hautebrise (dehors) 1, Carrière de Sang-Soleil 1, Tombeau du Roi-Scarabée 1, Obsidienne (dehors) 1, Ambrelune (dehors) 1, Fangebrume (dehors) 1.

## Série C, joueur habile, l'histoire seule

| Classe | Histoire | Niveau 30 à | Morts | Quêtes | Combat | Trajets | Monstres vaincus |
|---|---|---|---|---|---|---|---|
| Guerrier | 2 h 53 | 2 h 53 | 0 | 35 | 95 min | 68 min | 720 |
| Voleur | 2 h 38 | 2 h 38 | 3 | 35 | 79 min | 67 min | 692 |
| Magicien | 3 h 09 | 2 h 58 | 7 | 35 | 104 min | 68 min | 791 |
| Démoniste | 2 h 59 | 2 h 53 | 2 | 35 | 101 min | 62 min | 726 |
| Prêtre | 3 h 30 | 3 h 20 | 7 | 35 | 127 min | 64 min | 850 |
| Sylvarque | 3 h 16 | 3 h 15 | 3 | 35 | 117 min | 64 min | 678 |
| Forgerune | 3 h 00 | 2 h 51 | 5 | 35 | 96 min | 72 min | 757 |
| Chronolame | 2 h 33 | 2 h 33 | 4 | 35 | 76 min | 66 min | 696 |
| **Moyenne** | **3 h 00** | 2 h 55 | 3,9 | 35 | 99 min | 66 min | 739 |

## Chapitres

Heure de fin de chaque chapitre, en minutes depuis le début, moyenne des 8 classes.

| Série | Trois premières quêtes | Chapitre 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| A | 11 | 44 | 83 | 123 | 145 | 174 | 205 |
| B | 14 | 47 | 85 | 127 | 149 | 181 | 204 |
| C | 10 | 37 | 65 | 98 | 121 | 152 | 180 |

En B, la chronolame a cherché le cheval avant de parler à Grelot : elle finit l'ouverture en 34 min et tire la moyenne ; les autres mettent 9 à 14 min.

## Blocages

Moments où le robot a renoncé et repris autrement (il ne reste jamais coincé). Aucun devant un boss.

Série A :

- Guerrier, 35 min : immobile (Valdoré, -2269, 1147)
- Guerrier, 46 min : cible hors d'atteinte : Arbalétrier brigand (Hautebrise, 597, -341)
- Guerrier, 52 min : cible hors d'atteinte : Miellasse (Ambrelune, 47, 2143)
- Guerrier, 117 min : cible hors d'atteinte : Pillard des sables (Cendrécarlate, 1663, -683)
- Voleur, 161 min : combat sans fin : Le Fils Cadet, Fin-de-Route (Citadelle du Loup Blanc, 29, 34)
- Sylvarque, 78 min : cible hors d'atteinte : Loup des collines (Sanctuaire des Racines, -55, -36)
- Sylvarque, 205 min : cible hors d'atteinte : Dort-sur-Braise, Mille-Morts (Obsidienne, 801, -1785)
- Forgerune, 81 min : immobile (Fangebrume, 1814, 1368)
- Chronolame, 100 min : cible hors d'atteinte : Cœur-de-Forge (Temple Englouti, 76, -28)
- Chronolame, 113 min : cible hors d'atteinte : Pillard des sables (Cendrécarlate, 1714, 184)

Série B :

- Voleur, 85 min : immobile (Fangebrume, 1809, 1371)
- Sylvarque, 8 min : combat sans fin : Baron Crasse (Valdoré, -1203, 1966)
- Forgerune, 13 min : cible hors d'atteinte : Pfft (Mine de Cuivre-Creux, 47, 50)
- Forgerune, 86 min : immobile (Fangebrume, 1811, 1366)
- Forgerune, 91 min : cible hors d'atteinte : Lanterne-des-Fous (Fangebrume, 1392, 1387)

- « Cible hors d'atteinte » et « combat sans fin » : archers qui reculent sans cesse et monstres rares ou ultras trop forts. Le robot s'en va, un joueur ferait de même.
- « Immobile » à Valdoré : le robot se prend dans les tombes clôturées devant la crypte, ouvertes d'un seul côté.
- « Immobile » à Fangebrume : il tourne deux à trois minutes autour du ponton de Pont-Vaseux. Un héros en sort dans presque toutes les directions (sondé) : c'est une faiblesse de la recherche de chemin du robot, non corrigée.

## Ce que ces chiffres ne disent pas

- Le robot n'admire pas le paysage, ne lit pas les dialogues et ne se perd pas : un joueur réel mettra plus longtemps.
- Sa rotation est simple. Le démoniste, le prêtre et le sylvarque y perdent plus que les autres (voir `EQUILIBRE.md`, où ils sont au niveau des autres classes). Leur durée est donc une borne haute, sans que la part du robot et celle de la classe soient séparées ici.
- Deux parties seulement par classe, et la même classe varie de 35 minutes d'une série à l'autre (démoniste : 4 h 19 puis 3 h 44). Seuls les grands écarts comptent.
- Fenrath est le point dur du robot : 1,6 essai en A, 2,8 en B, 14 morts à la Citadelle en B. À équipement rare, une charge ratée enlève environ les deux tiers de la vie d'un magicien, et deux charges se suivent à deux secondes.
