# Conception du jeu : « Les Marches d'Ambrelune »

RPG d'action en navigateur (PC uniquement, clavier-souris ou manette PS5), solo, sauvegarde locale. Tous les textes sont en français.
Promesse : **simple à jouer, dur à maîtriser**. Un monde ouvert géant, à cheval puis à dos de dragon, des mines et des donjons,
du butin qui change l'apparence du héros.

## Boucle

Explorer → affronter des rencontres (rangs aléatoires) → entrer dans une mine ou un donjon → boss à mécaniques → butin → talents et
équipement → zone suivante. Niveau maximum 30. Première traversée : **2 h au minimum**, puis Failles astrales sans fin.

## Commandes

Codes physiques (`event.code`) pour marcher en AZERTY comme en QWERTY ; l'interface affiche la vraie lettre du clavier.

| Action | Clavier-souris | Manette PS5 |
|---|---|---|
| Bouger / caméra | KeyW A S D / souris | stick gauche / stick droit |
| Attaque légère (combo) | clic gauche | R1 |
| Attaque lourde (maintien = charge) | clic droit | R2 |
| Roulade (appui) / sprint (maintien) | ShiftLeft | ○ |
| Dash (2 charges) | KeyF ou bouton souris 4 | L1 |
| Saut / monter (dragon) | Space | ✕ |
| Descendre (dragon) | KeyC | L2 |
| Sorts 1 à 4 | Digit1 à Digit4 | L2 + □ △ ○ ✕ |
| Art d'arme | KeyQ | L2 + R1 |
| Ultime | KeyR | L2 + R2 |
| Interagir / ramasser | KeyE | □ |
| Potion | KeyX | △ |
| Monture | KeyG | croix haut |
| Verrouiller la cible / suivante | Tab ou clic molette | R3 / croix gauche-droite |
| Personnage / sac | KeyI | croix bas |
| Talents, Grimoire, Quêtes, Codex | KeyN, KeyP, KeyJ, KeyK | dans le menu |
| Carte | KeyM | pavé tactile |
| Menu | Escape | Options |

## Combat

- **Léger** : combo de 3 ou 4 coups selon l'arme. **Lourd** : lent, casse la garde, chargeable. **Art d'arme** : technique propre au type
  d'arme. **Quatre sorts + ultime** : choisis dans le grimoire de la classe.
- **Roulade** : 0,55 s dont 0,32 s d'invulnérabilité, coûte 25 d'endurance (100 max, 28 par seconde). **Dash** : 7 m, 2 charges, 5 s chacune.
- **Esquive parfaite** : roulade ou dash dans les 0,18 s avant l'impact → ralenti bref, +20 % de dégâts 4 s, remplit la **Rupture**.
- **Parade** : avec un bouclier (maintien du lourd) ou une attaque légère dans les 0,15 s avant un coup marqué « laiton ».
- **Rupture** : jauge sous la vie des élites et des boss. Remplie par les lourds, parades, esquives parfaites et mécaniques réussies.
  Pleine : cible étourdie 6 s (boss), dégâts subis +60 %, et chaque coup retire en plus 0,35 % de sa vie max (0,25 s de recharge interne).
  C'est ce qui rend un boss **battable sans avoir le niveau** : la maîtrise remplace les statistiques.
- Annulations : la roulade et le dash annulent toute fin d'animation. Mémoire tampon des touches 0,2 s.
- Tout coup dangereux est annoncé (télégraphe au sol + geste + son). Aucun dégât inévitable de boss au-delà de 3 % de la vie attendue.

## Classes (8)

| Classe | Ressource | Armure | Armes | Branches de talents |
|---|---|---|---|---|
| Guerrier | Rage | plaques | épée, masse, hache à deux mains, épée à deux mains, bouclier | Fureur, Rempart, Brise-ligne |
| Voleur | Énergie + points de combo | cuir | dagues, épée | Venin, Ombres, Duelliste |
| Magicien | Mana | tissu | bâton, baguette, orbe | Brasier, Givre, Arcane |
| Démoniste | Mana + éclats d'âme | tissu | bâton, baguette, livre | Affliction, Pacte (familier), Cataclysme |
| Prêtre | Mana + ferveur | tissu | masse, bâton, livre | Lumière, Égide, Pénombre |
| **Sylvarque** (inventée) | Concentration | mailles | arc, lance | Tir d'aigle, Meute (loup spectral), Ronces |
| **Forgerune** (inventée) | Chaleur (monte, surchauffe risquée) | mailles | marteau à deux mains, masse, bouclier | Fournaise, Runes, Enclume |
| **Chronolame** (inventée) | Instants | cuir | lance, épée, épée à deux mains | Écho, Paradoxe, Célérité |

Chaque classe : 9 sorts débloqués entre les niveaux 1 et 20, 1 ultime au niveau 10, 3 branches de 7 talents (clé de voûte à 12 points dans
la branche). Un point par niveau à partir du niveau 2 (29 au total), réinitialisation gratuite en ville.
**Équilibre vérifié par simulation** : écart de dégâts entre classes ≤ 12 % à équipement égal, chaque branche viable.

## Rangs de monstres

| Rang | Chance | Vie | Dégâts | Butin | Visuel |
|---|---|---|---|---|---|
| Normal | 78 % | ×1 | ×1 | ×1 | |
| Élite | 15 % | ×3,2 | ×1,35 | ×3 | +18 % de taille, 1 affixe, cadre d'argent |
| Rare | 5,5 % | ×5 | ×1,5 | ×6 | teinte unique, 2 affixes, nom propre, cadre d'or |
| Ultra | 1,5 % | ×9 | ×1,8 | relique ou légendaire garanti à 35 % | aura, colonne de lumière, 3 affixes, annonce |

Protection contre la malchance : la chance de rare et d'ultra monte légèrement à chaque rencontre sans eux.
Les probabilités de butin sont visibles dans le **Codex**.

## Butin

15 emplacements : tête, cou, épaules, cape, torse, poignets, mains, ceinture, jambes, pieds, anneau ×2, bijou, main droite, main gauche.
Raretés : commun, inhabituel, rare, épique, légendaire (pouvoir unique), relique (Ultra et boss uniquement).
L'armure et l'arme portées changent l'apparence du personnage ; la fenêtre du personnage montre le héros en 3D entouré de ses emplacements.
Marchand, vente, forge (amélioration +1 à +10), enchantements simples, transmogrification.

## Monde : 6 km × 6 km, x vers l'est, z vers le sud, origine au centre

| Zone | Niveaux | Centre (x, z) | Mine | Donjon |
|---|---|---|---|---|
| Valdoré (`valdore`) | 1–5 | −1700, 1700 | `cuivre_creux` Mine de Cuivre-Creux (niv. 3) : Grolk le Contremaître, puglin géant | `crypte` Crypte de Valdoré (5) : Sire Ossevain, chevalier squelette |
| Bois d'Ambrelune (`ambrelune`) | 5–10 | 200, 1900 | `ambre_noir` Mine d'Ambre-Noir (7) : Tissombre, reine araignée | `racines` Sanctuaire des Racines (10) : Vieux-Sylvain, tréant |
| Marais de Fangebrume (`fangebrume`) | 10–15 | 1900, 1500 | `galeries` Galeries Noyées (12) : Goulbrak, colosse de vase | `temple` Temple Englouti (15) : Nymvara, prêtresse des marées |
| Dunes de Cendrécarlate (`cendrecarlate`) | 15–20 | 1900, −400 | `sang_soleil` Carrière de Sang-Soleil (17) : Kharzul, golem solaire | `tombeau` Tombeau du Roi-Scarabée (20) : Amenkhar, pharaon momifié |
| Cimes de Givrefer (`givrefer`) | 20–25 | −1600, −1500 | `givrefer_mine` Mine de Givrefer (22) : Ymirok, géant de givre | `loup_blanc` Citadelle du Loup Blanc (25) : Fenrath, lycan |
| Désolation d'Obsidienne (`obsidienne`) | 25–30 | 700, −2000 | `forge` Forge d'Obsidienne (27) : Vulkhar, chevalier-démon | `trone` Trône de Braise (30) : Ignaroth, dragon noir |

Centre (0, 0) : **Hautebrise**, capitale au bord du Lac-Miroir (marchands, forge, banque, portail des Failles). Un village par zone.
Chaque zone : route principale, 3 à 5 points d'intérêt, camps de monstres, un champion errant, coffres cachés, autels de téléportation.
Montures : **cheval** au niveau 4 (quête), galop 16 m/s ; **dragon** au niveau 16 (quête de l'œuf), 42 m/s, piqué jusqu'à 65 m/s, vol à inertie.
Course à pied 7 m/s, sprint 9,5 m/s.
Endgame : **Failles astrales**, donjons générés à paliers croissants avec modificateurs ; mode héroïque des 12 instances ; Ultras.

Météo par zone : pluie, orage (éclairs), brume, neige, blizzard, tempête de sable, pluie de cendres, aurore. La météo joue : sol mouillé
réfléchissant, foudre qui frappe pendant l'orage, vent. Cycle jour-nuit de 24 minutes.

## Échelle des nombres

Voir `src/sim/curves.ts`, seule source : puissance attendue, vie, dégâts, expérience.
