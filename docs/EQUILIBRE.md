# Équilibre des classes

Mesuré par `npx tsx tools/equilibre.ts` (ce fichier est écrit par l'outil, ne pas le modifier à la main).

**Méthode.** La vraie simulation, à 60 pas par seconde. Un robot joue la rotation de la branche pendant 100 s contre un mannequin de rang boss du même
niveau, qui se tourne vers lui, le frappe toutes les 2 s, se fait rompre (Rupture) et descend de 100 % à 0 % de vie. Équipement identique pour
tous : la moitié « objets » de `curves.ts`, plus critique 7,5 %, hâte 6 % et dégâts critiques 12 % au niveau 30. Six graines par mesure. Le robot n'esquive
pas et ne vise pas : un bon joueur fait mieux, un débutant moins bien, dans les mêmes proportions d'une classe à l'autre.

**Unité.** Dégâts par seconde en multiples de la puissance attendue (`power(L)`). Repère de `curves.ts`, Rupture non comprise : 2,20 sans talents, 3,19 avec 29 talents.

## Résultat

- Écart entre classes, cible unique, meilleure branche de chacune : **10,3 %** au niveau 10, **9,9 %** au niveau 20, **9,9 %** au niveau 30 (objectif : 12 % au plus).
- Écart entre classes, moyenne des trois branches : 15,0 % au niveau 10, 11,6 % au niveau 20, 8,8 % au niveau 30.
- Pire retard d'une branche sur la meilleure de sa classe : **13,9 %** (objectif : 15 % au plus).

| Classe | Branche | Niv. 10 | Niv. 20 | Niv. 30 | 3 cibles (30) | Tenue sans esquive (30) |
|---|---|---|---|---|---|---|
| **Guerrier** | Fureur | 2,91 | 4,18 | 4,53 | 12,94 | 13 s |
|  | Rempart | 3,01 | 4,14 | 4,95 | 12,73 | 22 s |
|  | Brise-ligne | 2,85 | 4,10 | 4,92 | 12,71 | 12 s |
| **Voleur** | Venin | 2,86 | 3,86 | 4,41 | 6,49 | 9 s |
|  | Ombres | 2,61 | 3,55 | 4,59 | 7,41 | 8 s |
|  | Duelliste | 3,01 | 3,98 | 5,12 | 8,34 | 8 s |
| **Magicien** | Brasier | 2,65 | 3,75 | 5,18 | 10,22 | 7 s |
|  | Givre | 2,81 | 3,91 | 5,28 | 8,12 | 7 s |
|  | Arcane | 2,90 | 3,80 | 4,67 | 7,03 | 6 s |
| **Démoniste** | Affliction | 2,95 | 3,60 | 4,46 | 8,86 | 7 s |
|  | Pacte | 2,84 | 3,63 | 5,13 | 9,88 | 8 s |
|  | Cataclysme | 2,54 | 3,99 | 4,88 | 9,90 | 7 s |
| **Prêtre** | Lumière | 2,87 | 4,30 | 4,51 | 7,91 | 8 s |
|  | Égide | 2,70 | 3,80 | 4,80 | 9,38 | 14 s |
|  | Pénombre | 2,88 | 3,97 | 4,66 | 9,37 | 9 s |
| **Sylvarque** | Tir d’aigle | 2,61 | 3,76 | 4,33 | 7,29 | 10 s |
|  | Meute | 2,55 | 3,83 | 4,89 | 8,28 | 10 s |
|  | Ronces | 2,95 | 3,98 | 4,76 | 8,46 | 10 s |
| **Forgerune** | Fournaise | 3,14 | 3,78 | 4,35 | 12,55 | 8 s |
|  | Runes | 3,18 | 3,69 | 4,97 | 13,38 | 10 s |
|  | Enclume | 3,01 | 3,95 | 4,87 | 12,56 | 12 s |
| **Chronolame** | Écho | 2,67 | 4,12 | 4,97 | 13,58 | 10 s |
|  | Paradoxe | 2,82 | 4,11 | 5,23 | 8,86 | 13 s |
|  | Célérité | 2,95 | 4,30 | 5,01 | 13,76 | 9 s |

« 3 cibles » : total infligé à trois mannequins serrés, sans changer la barre prévue pour une seule cible (`barres <classe> 30 3` cherche la meilleure). « Tenue » : secondes passées debout, sans esquiver, sous un coup par seconde de 18 % de la vie attendue
d'un héros, qui grossit de 3 % par seconde ; le robot utilise ses protections sous 55 % de vie si la barre de sa branche en contient.

Sans aucun talent, au niveau 30 : Guerrier 2,72, Voleur 2,75, Magicien 2,83, Démoniste 2,49, Prêtre 2,52, Sylvarque 2,59, Forgerune 2,84, Chronolame 2,49.

## Barres et armes mesurées

| Classe | Arme | Branche | Quatre sorts au niveau 30 |
|---|---|---|---|
| Guerrier | Épée | Fureur | Balafre, Curée, Chute du rocher, Brise-garde |
|  | Épée | Rempart | Balafre, Muraille vivante, Cri de l’ost, Brise-garde |
|  | Épée | Brise-ligne | Balafre, Ruée du bélier, Chute du rocher, Brise-garde |
| Voleur | Dagues | Venin | Coup de surin, Point d’orgue, Fiole de vitriol, Contrat |
|  | Dagues | Ombres | Coup de surin, Point d’orgue, Pas feutré, Contrat |
|  | Dagues | Duelliste | Coup de surin, Point d’orgue, Sang-froid, Pas feutré |
| Magicien | Bâton | Brasier | Brandon, Pluie de tisons, Échardes de givre, Résonance |
|  | Bâton | Givre | Échardes de givre, Puits d’éther, Brandon, Manteau de rime |
|  | Bâton | Arcane | Échardes de givre, Puits d’éther, Brandon, Résonance |
| Démoniste | Bâton | Affliction | Lèpre d’ombre, Trait de fiel, Comète d’âmes, Dîme de sang |
|  | Bâton | Pacte | Lèpre d’ombre, Trait de fiel, Pacte mineur, Comète d’âmes |
|  | Bâton | Cataclysme | Lèpre d’ombre, Trait de fiel, Comète d’âmes, Dîme de sang |
| Prêtre | Bâton | Lumière | Semonce, Verdict de l’aube, Hampe de lumière, Miroir des fautes |
|  | Masse | Égide | Semonce, Verdict de l’aube, Vœu d’albâtre, Miroir des fautes |
|  | Bâton | Pénombre | Semonce, Verdict de l’aube, Psaume de cendre, Miroir des fautes |
| Sylvarque | Arc | Tir d’aigle | Trait du faucon, Appel du loup, Flèche-racine, L’œil du dessus |
|  | Arc | Meute | Trait du faucon, Appel du loup, Ordre de meute, L’œil du dessus |
|  | Lance | Ronces | Trait du faucon, Appel du loup, Lit de ronces, Ordre de meute |
| Forgerune | Marteau à deux mains | Fournaise | Coup de forge, Haut-fourneau, Rune de colère, Lingot ardent |
|  | Marteau à deux mains | Runes | Coup de forge, Lingot ardent, Rune de colère, Rune d’ancrage |
|  | Marteau à deux mains | Enclume | Coup de forge, Rune de colère, Plaque de fonte, L’Enclume |
| Chronolame | Lance | Écho | Entaille différée, Pas de côté, Secondes volées, Image rémanente |
|  | Lance | Paradoxe | Sablier brisé, Secondes volées, Stase, Aiguille des heures |
|  | Lance | Célérité | Entaille différée, Pas de côté, Secondes volées, Image rémanente |

Toutes les armes de chaque classe, niveau 30, une cible, dans l'ordre des branches :

- **Guerrier** : Épée 4,77 / 4,52 / 4,81 ; Masse 4,62 / 4,54 / 4,55 ; Hache à deux mains 4,43 / 3,97 / 4,42 ; Épée à deux mains 4,52 / 4,08 / 4,55
- **Voleur** : Dagues 4,42 / 4,58 / 5,01 ; Épée 3,92 / 3,91 / 4,46
- **Magicien** : Bâton 4,84 / 4,98 / 4,73 ; Baguette 4,87 / 5,00 / 4,60
- **Démoniste** : Bâton 4,20 / 5,16 / 4,58 ; Baguette 4,24 / 4,53 / 5,01
- **Prêtre** : Masse 5,06 / 4,73 / 5,41 ; Bâton 4,57 / 3,78 / 4,85
- **Sylvarque** : Arc 4,35 / 4,70 / 4,09 ; Lance 3,86 / 4,57 / 4,67
- **Forgerune** : Marteau à deux mains 4,22 / 4,92 / 4,91 ; Masse 4,06 / 5,12 / 4,83
- **Chronolame** : Lance 4,99 / 4,77 / 5,02 ; Épée 5,03 / 4,66 / 5,05 ; Épée à deux mains 4,85 / 4,68 / 4,63
