# Boss : ce que mesure le robot

Tableau écrit par `npx tsx tools/boss-robot.ts` (1824 combats sur le vrai noyau, dans les vraies salles de boss des donjons ; Failles en arène nue).
Classes jouées : Guerrier, Voleur, Magicien, Démoniste, Prêtre, Sylvarque, Forgerune, Chronolame. 5 combats par classe et par boss, équipement rare du niveau du héros, barre de sorts de départ, talents dépensés dans l'ordre, 5 potions.
Graines 101 et suivantes, jamais jouées pendant les réglages.
Le robot ne lit que ce qu'un joueur voit : zones au sol, tirs, rayons, barres de sort.

- **Expert, 5 niveaux de moins** : réagit en 0,2 s, oublie une zone sur trente, pare, interrompt, tient les stations bleues.
- **Moyen, au niveau du boss** : réagit en 0,4 s, oublie une zone sur cinq.
- **Débutant, au niveau du boss** : avance et frappe, sans jamais esquiver ; boit ses potions.

« Vie » : vie restante du héros au coup de grâce, victoires seules. « Subi » : dégâts encaissés sur tout le combat, en part de la vie maximale. « Boss » : vie restante du boss à la mort du débutant.

## Les trois politiques

| Boss | Niv. | Expert −5 : victoires | durée | vie | Ruptures | Moyen : victoires | durée | vie | subi | potions | Débutant : victoires | survie | boss |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grolk | 3 | 100 % | 150 s | 86 % | 3,7 | 88 % | 113 s | 81 % | 113 % | 1,4 | 0 % | 16 s | 91 % |
| Sire Ossevain | 5 | 98 % | 302 s | 88 % | 4,7 | 93 % | 151 s | 79 % | 115 % | 1,4 | 0 % | 15 s | 93 % |
| Tissombre | 7 | 90 % | 359 s | 81 % | 5,5 | 90 % | 115 s | 83 % | 134 % | 1,7 | 0 % | 20 s | 85 % |
| Vieux-Sylvain | 10 | 100 % | 288 s | 84 % | 6,8 | 73 % | 137 s | 76 % | 236 % | 2,8 | 0 % | 19 s | 85 % |
| Goulbrak | 12 | 100 % | 303 s | 93 % | 6,9 | 75 % | 177 s | 85 % | 137 % | 1,3 | 0 % | 13 s | 92 % |
| Nymvara | 15 | 100 % | 269 s | 95 % | 5,3 | 85 % | 150 s | 89 % | 174 % | 2,1 | 0 % | 8 s | 94 % |
| Kharzul | 17 | 93 % | 259 s | 83 % | 4,5 | 90 % | 153 s | 90 % | 165 % | 1,8 | 0 % | 23 s | 89 % |
| Amenkhar | 20 | 98 % | 305 s | 89 % | 4,9 | 60 % | 152 s | 89 % | 245 % | 2,1 | 0 % | 14 s | 91 % |
| Ymirok | 22 | 95 % | 308 s | 90 % | 5,7 | 73 % | 149 s | 89 % | 222 % | 1,8 | 0 % | 17 s | 89 % |
| Fenrath | 25 | 100 % | 236 s | 99 % | 6,0 | 83 % | 140 s | 88 % | 230 % | 2,2 | 0 % | 10 s | 93 % |
| Vulkhar | 27 | 98 % | 227 s | 98 % | 5,9 | 65 % | 134 s | 90 % | 189 % | 1,5 | 0 % | 11 s | 94 % |
| Ignaroth | 30 | 95 % | 300 s | 94 % | 6,7 | 83 % | 174 s | 90 % | 323 % | 2,9 | 0 % | 14 s | 92 % |

Les cinq premiers niveaux n'ont pas cinq niveaux de marge : l'expert affronte Grolk et Ossevain au niveau 1.
Cinq combats par case : un écart d'une ou deux victoires entre deux classes relève du hasard.

## Expert à −5, par classe

| Boss | Guerrier | Voleur | Magicien | Démoniste | Prêtre | Sylvarque | Forgerune | Chronolame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grolk | 5/5, 160 s | 5/5, 159 s | 5/5, 129 s | 5/5, 151 s | 5/5, 143 s | 5/5, 152 s | 5/5, 151 s | 5/5, 156 s |
| Sire Ossevain | 5/5, 225 s | 4/5, 220 s | 5/5, 287 s | 5/5, 504 s | 5/5, 278 s | 5/5, 473 s | 5/5, 212 s | 5/5, 202 s |
| Tissombre | 5/5, 329 s | 5/5, 345 s | 4/5, 347 s | 2/5, 513 s | 5/5, 502 s | 5/5, 390 s | 5/5, 270 s | 5/5, 267 s |
| Vieux-Sylvain | 5/5, 276 s | 5/5, 234 s | 5/5, 276 s | 5/5, 356 s | 5/5, 298 s | 5/5, 398 s | 5/5, 231 s | 5/5, 234 s |
| Goulbrak | 5/5, 326 s | 5/5, 283 s | 5/5, 274 s | 5/5, 326 s | 5/5, 296 s | 5/5, 335 s | 5/5, 296 s | 5/5, 285 s |
| Nymvara | 5/5, 262 s | 5/5, 216 s | 5/5, 284 s | 5/5, 302 s | 5/5, 263 s | 5/5, 296 s | 5/5, 274 s | 5/5, 251 s |
| Kharzul | 5/5, 249 s | 3/5, 212 s | 5/5, 275 s | 5/5, 262 s | 4/5, 248 s | 5/5, 297 s | 5/5, 275 s | 5/5, 236 s |
| Amenkhar | 5/5, 293 s | 4/5, 261 s | 5/5, 275 s | 5/5, 411 s | 5/5, 283 s | 5/5, 355 s | 5/5, 276 s | 5/5, 279 s |
| Ymirok | 5/5, 314 s | 5/5, 286 s | 5/5, 296 s | 3/5, 319 s | 5/5, 290 s | 5/5, 355 s | 5/5, 300 s | 5/5, 307 s |
| Fenrath | 5/5, 219 s | 5/5, 176 s | 5/5, 262 s | 5/5, 263 s | 5/5, 226 s | 5/5, 280 s | 5/5, 260 s | 5/5, 200 s |
| Vulkhar | 5/5, 202 s | 5/5, 169 s | 5/5, 278 s | 4/5, 251 s | 5/5, 220 s | 5/5, 271 s | 5/5, 252 s | 5/5, 180 s |
| Ignaroth | 5/5, 268 s | 4/5, 200 s | 4/5, 315 s | 5/5, 333 s | 5/5, 300 s | 5/5, 415 s | 5/5, 304 s | 5/5, 250 s |

## Mode héroïque et Faille (joueur moyen, niveau 30)

| Boss | Mécanique héroïque | Héroïque : victoires | durée | vie | Faille palier 6 : victoires | durée | vie |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Grolk | Heures supplémentaires | 75 % | 116 s | 86 % | 100 % | 132 s | 85 % |
| Sire Ossevain | Duel fantôme | 69 % | 181 s | 85 % | 100 % | 167 s | 88 % |
| Tissombre | Veuvage | 88 % | 151 s | 92 % | 100 % | 157 s | 84 % |
| Vieux-Sylvain | Spores | 63 % | 167 s | 87 % | 94 % | 166 s | 86 % |
| Goulbrak | Bulles toxiques | 75 % | 213 s | 91 % | 88 % | 229 s | 89 % |
| Nymvara | Courant de fond | 50 % | 194 s | 88 % | 94 % | 195 s | 92 % |
| Kharzul | Éclipse | 56 % | 182 s | 91 % | 94 % | 186 s | 88 % |
| Amenkhar | Décret royal | 25 % | 196 s | 83 % | 44 % | 233 s | 78 % |
| Ymirok | Tombe de glace | 31 % | 195 s | 80 % | 50 % | 224 s | 83 % |
| Fenrath | Ombre de l’alpha | 13 % | 141 s | 96 % | 44 % | 235 s | 80 % |
| Vulkhar | Pluie d’étincelles | 31 % | 178 s | 91 % | 50 % | 188 s | 93 % |
| Ignaroth | Ombre d’Ignaroth | 13 % | 223 s | 99 % | 50 % | 257 s | 86 % |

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
