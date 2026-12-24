# Boss : ce que mesure le robot

Tableau écrit par `npx tsx tools/boss-robot.ts` (912 combats sur le vrai noyau, dans les vraies salles de boss des donjons ; Failles en arène nue).
Classes jouées : Guerrier, Voleur, Magicien, Sylvarque. 5 combats par classe et par boss, équipement rare du niveau du héros, barre de sorts de départ, talents dépensés dans l'ordre, 5 potions.
Graines 101 et suivantes, jamais jouées pendant les réglages.
Le robot ne lit que ce qu'un joueur voit : zones au sol, tirs, rayons, barres de sort.

- **Expert, 5 niveaux de moins** : réagit en 0,2 s, oublie une zone sur trente, pare, interrompt, tient les stations bleues.
- **Moyen, au niveau du boss** : réagit en 0,4 s, oublie une zone sur cinq.
- **Débutant, au niveau du boss** : avance et frappe, sans jamais esquiver ; boit ses potions.

« Vie » : vie restante du héros au coup de grâce, victoires seules. « Subi » : dégâts encaissés sur tout le combat, en part de la vie maximale. « Boss » : vie restante du boss à la mort du débutant.

## Les trois politiques

| Boss | Niv. | Expert −5 : victoires | durée | vie | Ruptures | Moyen : victoires | durée | vie | subi | potions | Débutant : victoires | survie | boss |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grolk | 3 | 100 % | 169 s | 82 % | 3,9 | 100 % | 112 s | 81 % | 44 % | 0,4 | 0 % | 66 s | 80 % |
| Sire Ossevain | 5 | 100 % | 295 s | 81 % | 4,4 | 100 % | 138 s | 80 % | 60 % | 0,7 | 0 % | 41 s | 79 % |
| Tissombre | 7 | 95 % | 429 s | 71 % | 6,3 | 100 % | 126 s | 76 % | 62 % | 0,6 | 0 % | 44 s | 68 % |
| Vieux-Sylvain | 10 | 100 % | 327 s | 86 % | 7,3 | 100 % | 138 s | 77 % | 100 % | 0,9 | 0 % | 74 s | 70 % |
| Goulbrak | 12 | 100 % | 320 s | 89 % | 7,0 | 100 % | 180 s | 76 % | 107 % | 1,1 | 0 % | 19 s | 87 % |
| Nymvara | 15 | 95 % | 274 s | 88 % | 5,0 | 100 % | 149 s | 84 % | 69 % | 0,6 | 0 % | 24 s | 88 % |
| Kharzul | 17 | 85 % | 264 s | 83 % | 4,2 | 100 % | 156 s | 91 % | 62 % | 0,4 | 0 % | 62 s | 69 % |
| Amenkhar | 20 | 90 % | 317 s | 88 % | 4,6 | 100 % | 140 s | 86 % | 101 % | 0,8 | 0 % | 39 s | 78 % |
| Ymirok | 22 | 100 % | 288 s | 93 % | 4,7 | 100 % | 142 s | 85 % | 119 % | 0,7 | 0 % | 28 s | 81 % |
| Fenrath | 25 | 100 % | 242 s | 97 % | 5,7 | 100 % | 136 s | 90 % | 77 % | 0,3 | 0 % | 31 s | 84 % |
| Vulkhar | 27 | 95 % | 265 s | 94 % | 6,3 | 100 % | 149 s | 84 % | 116 % | 0,8 | 0 % | 19 s | 88 % |
| Ignaroth | 30 | 80 % | 308 s | 95 % | 6,8 | 95 % | 187 s | 95 % | 152 % | 0,9 | 0 % | 26 s | 85 % |

Les cinq premiers niveaux n'ont pas cinq niveaux de marge : l'expert affronte Grolk et Ossevain au niveau 1.
Cinq combats par case : un écart d'une ou deux victoires entre deux classes relève du hasard.

## Expert à −5, par classe

| Boss | Guerrier | Voleur | Magicien | Sylvarque |
| --- | ---: | ---: | ---: | ---: |
| Grolk | 5/5, 183 s | 5/5, 189 s | 5/5, 143 s | 5/5, 160 s |
| Sire Ossevain | 5/5, 227 s | 5/5, 229 s | 5/5, 299 s | 5/5, 425 s |
| Tissombre | 5/5, 371 s | 5/5, 372 s | 4/5, 489 s | 5/5, 495 s |
| Vieux-Sylvain | 5/5, 284 s | 5/5, 264 s | 5/5, 337 s | 5/5, 422 s |
| Goulbrak | 5/5, 311 s | 5/5, 283 s | 5/5, 331 s | 5/5, 354 s |
| Nymvara | 5/5, 246 s | 5/5, 213 s | 5/5, 273 s | 4/5, 386 s |
| Kharzul | 5/5, 244 s | 5/5, 226 s | 3/5, 313 s | 4/5, 301 s |
| Amenkhar | 5/5, 311 s | 4/5, 269 s | 4/5, 285 s | 5/5, 387 s |
| Ymirok | 5/5, 292 s | 5/5, 249 s | 5/5, 291 s | 5/5, 319 s |
| Fenrath | 5/5, 221 s | 5/5, 169 s | 5/5, 275 s | 5/5, 303 s |
| Vulkhar | 5/5, 201 s | 5/5, 173 s | 5/5, 371 s | 4/5, 330 s |
| Ignaroth | 5/5, 291 s | 5/5, 216 s | 1/5, 458 s | 5/5, 387 s |

## Mode héroïque et Faille (joueur moyen, niveau 30)

| Boss | Mécanique héroïque | Héroïque : victoires | durée | vie | Faille palier 6 : victoires | durée | vie |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grolk | Heures supplémentaires | 100 % | 107 s | 96 % | 100 % | 148 s | 84 % |
| Sire Ossevain | Duel fantôme | 100 % | 132 s | 93 % | 100 % | 155 s | 77 % |
| Tissombre | Veuvage | 100 % | 144 s | 87 % | 100 % | 181 s | 90 % |
| Vieux-Sylvain | Spores | 100 % | 161 s | 88 % | 100 % | 177 s | 83 % |
| Goulbrak | Bulles toxiques | 100 % | 206 s | 91 % | 100 % | 256 s | 73 % |
| Nymvara | Courant de fond | 100 % | 176 s | 88 % | 100 % | 202 s | 87 % |
| Kharzul | Éclipse | 88 % | 162 s | 89 % | 100 % | 200 s | 97 % |
| Amenkhar | Décret royal | 100 % | 178 s | 90 % | 75 % | 219 s | 94 % |
| Ymirok | Tombe de glace | 100 % | 176 s | 86 % | 100 % | 214 s | 80 % |
| Fenrath | Ombre de l’alpha | 100 % | 173 s | 90 % | 88 % | 221 s | 90 % |
| Vulkhar | Pluie d’étincelles | 88 % | 202 s | 75 % | 63 % | 200 s | 93 % |
| Ignaroth | Ombre d’Ignaroth | 88 % | 212 s | 82 % | 63 % | 233 s | 82 % |

Modificateurs de Faille : **Écho astral** (palier 1) : Les grands coups du boss résonnent : la même zone frappe une seconde fois, à moitié force, 1,3 s plus tard. Ne revenez pas trop vite. **Puits de gravité** (palier 3) : Toutes les 16 s, un puits vous aspire pendant 3 s puis s’effondre. S’en arracher remplit la Rupture. **Pluie d’étoiles** (palier 6) : Toutes les 14 s, trois étoiles tombent sur vos pas. La dernière laisse un éclat bleu : le ramasser à temps remplit la Rupture.

## Signatures

- **Grolk** : Il charge tout droit. Les murs aussi vont tout droit.
- **Sire Ossevain** : Le Jugement du preux : un seul coup, qui se rend coup pour coup.
- **Tissombre** : Le fil d’attache : elle vous ramène à elle, sauf si le fil casse.
- **Vieux-Sylvain** : Ses racines vous suivent. Jusqu’à son propre tronc, s’il le faut.
- **Goulbrak** : Ouvrez les deux vannes : ce qui sèche casse.
- **Nymvara** : La Grande Marée noie tout. Il reste trois bulles d’air, puis deux, puis une.
- **Kharzul** : Quand le soleil juge, il ne reste que l’ombre des obélisques.
- **Amenkhar** : Quatre sarcophages. Un seul tremble.
- **Ymirok** : Trois feux contre l’hiver. Vous pouvez en sacrifier un pour faire fondre sa cuirasse.
- **Fenrath** : La lune le nourrit. Prenez sa place dans la lumière.
- **Vulkhar** : Une lame à blanc plongée dans l’eau froide : tout forgeron connaît la suite.
- **Ignaroth** : Il vole. Les vieux harpons du trône portent encore jusqu’à lui.
