# Direction artistique : « Les Marches d'Ambrelune »

Fantasy héroïque peinte à la main : grosses silhouettes, matières lisibles de loin, couleurs franches mais terreuses.
L'inspiration est celle des grands MMO fantasy des années 2000, **revisitée** : aucun nom, logo, personnage, icône ou modèle
d'une œuvre existante. Tout est original ou issu de packs libres (voir `CREDITS.md`).

## Palette 60 / 30 / 10

| Part | Rôle | Couleurs |
|---|---|---|
| 60 % | Fond, masses, panneaux | encre brune `#1b1510`, ardoise `#262a2e`, terre `#3a2e22` |
| 30 % | Matières | cuir `#6b4a2f`, pierre `#7d7466`, parchemin `#d9c49a`, os `#ece0c4` |
| 10 % | Accent | laiton `#c9963f`, braise `#e0662a`, sang `#a5281f` |

Le code lit ces valeurs dans `src/ui/theme.css` (interface) et `src/view/palette.ts` (3D), jamais en dur ailleurs.

Raretés : commun `#b9b2a3`, inhabituel `#5fae3f`, rare `#3f86c9`, épique `#a45bc4`, légendaire `#e58a2b`, relique `#e6c65a`.
Écoles de magie : physique `#e8dcc0`, feu `#ff7a2b`, givre `#8fd0ea`, arcane `#c98be0`, ombre `#7a4fa0`, sacré `#ffd97a`,
nature `#8cc152`, sang `#c22e2e`, foudre `#bfe0ff`, temps `#5cc4a8`.

**Interdit** : violet ou cyan néon, dégradé bleu-violet, contour lumineux générique, « glassmorphism », coins très arrondis,
emoji dans l'interface, plastique brillant, police système.

## Matières nommées

1. **Laiton patiné** : cadres, angles rivetés, filets. Brillant seulement sur les arêtes.
2. **Cuir tanné** : fonds de fenêtres, boutons, piqûres visibles.
3. **Parchemin** : textes longs (quêtes, codex, carte).
4. **Ardoise fendue** : barres, emplacements vides.
5. **Cire à cacheter** : confirmations, éléments critiques.

## Éclairage

- Lumière principale chaude le jour (soleil 5200 K), ambiance froide dans les ombres (ciel bleu-gris). La nuit : lune bleu-gris,
  et tous les accents sont chauds (torches, fenêtres, lave, runes).
- Donjon : ambiance très sombre et froide, îlots chauds de torches. Le regard va vers la lumière, donc vers le chemin ou le danger.
- Chaque objet dynamique a une ombre portée **et** une ombre de contact. Rien ne flotte.
- Brouillard d'atmosphère teinté par zone. Occlusion ambiante. Halo (bloom) réservé à ce qui émet vraiment.
- Reflets : eau planaire, métaux par carte d'environnement du ciel, sol mouillé sous la pluie.

## Les zones, chacune sa signature

| Zone | Lumière et brume | Sol et végétation |
|---|---|---|
| Valdoré | matin doré, brume légère miel | herbe tendre, champs, chênes ronds, coquelicots |
| Bois d'Ambrelune | rayons rasants orangés | automne rouge et or, troncs torsadés, champignons |
| Marais de Fangebrume | vert-de-gris, brume épaisse | eau stagnante, arbres morts, fougères |
| Dunes de Cendrécarlate | blanc brûlant, ombres bleues | sable ocre, arches rouges, os géants |
| Cimes de Givrefer | bleu froid, aurores | neige, pins, glace |
| Désolation d'Obsidienne | ciel de cendre, lueur de lave | basalte, fissures de lave, arbres calcinés |

## Interface

- Panneaux : cuir sombre, bord en laiton de 2 à 3 px avec coins rivetés, ombre intérieure. Coins de 2 à 4 px maximum.
- Titres : **Texturina** (variable). Texte et chiffres : **Alegreya Sans**. Corps minimal 15 px, contraste AA.
- Barres : ardoise creusée, remplissage peint avec texture légère, encoches tous les 25 %.
- Icônes : un seul style, rendu 3/4 depuis le haut-gauche, fond ardoise, lisibles à 54 px.
- Télégraphes d'attaque : rouge braise = esquive, laiton = parade possible, bleu givre = zone sûre ou à rejoindre.
  La couleur est toujours doublée d'une forme ou d'un motif (daltonisme).
- Marges cohérentes : multiples de 4 px. Le centre de l'écran reste libre en combat.
