# Architecture

Vite + TypeScript + three 0.187 (WebGL2) + postprocessing + n8ao. Pas de framework d'interface : DOM et CSS.

```
entrées (src/input) → Intent → SIMULATION (src/sim, src/data, src/world) → SimEvent[] + état → VUE (src/view), INTERFACE (src/ui), SON (src/audio)
```

- **La simulation ne connaît ni three ni le DOM.** Elle tourne à pas fixe 1/60 s, y compris dans Node (tests, équilibrage, robot joueur).
- La vue et l'interface **lisent** `sim` et les événements ; elles n'agissent que par `Intent` et `sim.cmd(...)`.
- Contrats : `src/sim/types.ts`, `src/sim/api.ts`, `src/sim/curves.ts`, `src/world/types.ts`, `src/view/types.ts`.
  On peut **ajouter** un champ facultatif à un contrat ; on ne renomme et on ne retire rien.

## Propriété des fichiers (un module = un responsable)

| Module | Fichiers |
|---|---|
| noyau | `src/sim/sim.ts`, `player.ts`, `combat.ts`, `stats.ts`, `mounts.ts`, `places.ts`, `index.ts`, `rng.ts`, `math.ts` |
| classes | `src/data/classes/*`, `src/data/weapons.ts`, `src/data/statuses.ts`, `src/sim/specials.ts`, `tools/equilibre.ts` |
| butin | `src/data/items.ts`, `powers.ts`, `loot.ts`, `consumables.ts`, `quests.ts`, `src/sim/inventory.ts`, `loot.ts`, `quests.ts`, `shop.ts`, `progress.ts`, `save.ts` |
| ia | `src/data/monsters.ts`, `affixes.ts`, `src/sim/ai/*`, `src/sim/spawner.ts`, `src/sim/weather.ts` |
| boss | `src/data/bosses.ts`, `src/sim/boss/*` |
| monde | `tools/monde/*`, `src/world/world.ts`, `settlements.ts`, `scatter.ts`, `public/assets/monde/*` |
| donjons | `src/world/dungeons/*` (données), `src/view/dungeon/*`, `public/assets/donjon/*` |
| rendu | `src/view/stage.ts`, `quality.ts`, `sky.ts`, `weather.ts`, `post.ts`, `assets.ts`, `lights.ts`, `palette.ts` |
| terrain | `src/view/terrain/*`, `src/view/water.ts`, `tools/sols/*`, `public/assets/sols/*` |
| decor | `tools/decor/*`, `src/view/decor/*`, `public/assets/decor/*` |
| heros | `tools/blender/heros/*`, `src/view/actors/*`, `public/assets/heros/*`, `public/assets/anims/*`, `public/assets/equipement/armures/*` |
| armes | `tools/blender/armes/*`, `public/assets/equipement/armes/*` |
| monstres (humanoïdes, bêtes) | `tools/blender/monstres/*`, `public/assets/monstres/*` |
| boss-modèles, dragon | `tools/blender/boss/*`, `tools/blender/montures/*`, `public/assets/monstres/boss/*`, `public/assets/montures/*` |
| icones | `tools/icones/*`, `public/assets/icones/*`, `src/ui/icons.ts` |
| vfx | `src/view/vfx/*` |
| hud | `src/ui/hud/*`, `src/ui/theme.css`, `src/ui/widgets.ts` |
| fenetres | `src/ui/panels/*` |
| ecrans | `src/ui/screens/*` (titre, création, carte, quêtes, codex, options, chargement) |
| entrees | `src/input/*`, `src/view/camera.ts` |
| audio | `src/audio/*`, `public/assets/audio/*` |
| assemblage | `src/main.ts`, `src/game.ts`, `index.html`, `src/bot/*` |

## Catalogues d'assets (JSON écrits par les outils, lus par le jeu)

Clés déterministes, utilisables avant même que l'asset soit prêt. Tous les GLB : Y haut, +Z devant, mètres, origine aux pieds.

- **`public/assets/decor/catalogue.json`** : `{ [cle]: { file, size:[x,y,z], tris, collider?: {k:'c',r,h} | {k:'b',hx,hz,h}, sway?: 'herbe'|'feuilles' } }`.
  Clés = `nature/<Nom>`, `village/<Nom>`, `props/<Nom>` où `<Nom>` est le nom du fichier source glTF (ex. `nature/CommonTree_1`,
  `village/Wall_Plaster_Straight`, `props/Barrel`), plus `perso/<nom>` pour les créations (arches, os géants, cristaux, autel, portail, ponts…).
- **`public/assets/equipement/catalogue.json`** : `{ [model]: { slot, armor?, weapon?, offhand?, files: { f, m } | file, attach?: 'main_d'|'main_g'|'dos'|'tete'…, hides?: ('cheveux'|'torse'|'bras'|'mains'|'jambes'|'pieds')[], tier: 1..5, label, tintable: boolean } }`.
  Clés armures = `<armure>_<variante>_<emplacement>` : armure ∈ tissu, cuir, mailles, plaques ; variante ∈ `a`, `b`, `c` ; emplacement ∈ tete, epaules, torse, mains, ceinture, jambes, pieds, poignets ; `cape_a`, `cape_b`, `cape_c`.
  Clés armes = `<type>_<1..4>` (`epee_1`, `hache2m_3`, `arc_2`…), mains gauches = `bouclier_1..4`, `orbe_1..3`, `livre_1..3` ; légendaires = `<type>_leg`.
  Deux fragments, `catalogue.armures.json` et `catalogue.armes.json`, fusionnés au chargement (chacun écrit le sien).
- **`public/assets/monstres/catalogue.<module>.json`** (`humanoides`, `betes`, `boss`) : `{ [model]: { file, rig: 'ual' | 'propre', tex?: { [tint]: fichier }, clips: { [AnimTag | Locomotion]: nomDeClip }, height, attach?: { [point]: nomDOs } } }`.
  Modèles humanoïdes (rig `ual`, 65 os, mêmes animations que le héros) : `imp`, `puglin`, `squelette`, `squelette_guerrier`, `squelette_mage`, `zombie`, `orc_guerrier`, `orc_chaman`, `bandit`, `cultiste`, `momie`, `golem`, `lycan`, `chevalier_demon`, `naga` (torse humain, jambes stylisées), `givre_geant`.
  Bêtes (rig propre) : `loup`, `araignee`, `guepe`, `slime`, `mimic`, `chauve_souris`, `treant`, `elementaire`, `scorpion`, `ver`, `scarabee`, `salamandre`.
  Boss : `boss_grolk`, `boss_ossevain`, `boss_tissombre`, `boss_sylvain`, `boss_goulbrak`, `boss_nymvara`, `boss_kharzul`, `boss_amenkhar`, `boss_ymirok`, `boss_fenrath`, `boss_vulkhar`, `boss_ignaroth`.
- **`public/assets/montures/catalogue.json`** : `cheval_bai`, `cheval_blanc`, `cheval_noir`, `cheval_spectral`, `dragon_bronze`, `dragon_vert`, `dragon_givre`, `dragon_noir` ; `clips` par allure, os `selle` pour asseoir le cavalier.
- **`public/assets/anims/ual.glb`** : tous les clips UAL1 + UAL2 sur le squelette commun, sans maillage, plus les clips maison (arc, dague, lance, marteau…).
- **`public/assets/icones/`** : `atlas-*.webp` + `atlas.json` `{ [cle]: { a, x, y, w, h } }`. `icon(cle)` dans `src/ui/icons.ts`.
  Clés : `item/<model>`, `sort/<AbilityDef.id>`, `talent/<TalentDef.id>`, `statut/<StatusDef.id>`, `ui/<nom>`. Clé absente → icône d'école par défaut, jamais d'erreur.

Compression : textures WebP (1024 max pour un personnage ou un kit, 512 pour un petit objet), géométrie Meshopt. Cible totale < 180 Mo.

## Budgets (image à 60 i/s sur une carte moyenne, 1080p, qualité haute)

≤ 900 appels de dessin ombres comprises, ≤ 2,5 M triangles, ≤ 8 ms de GPU sur RTX 5070 en 1440p, ≤ 5 ms de CPU par image
(simulation ≤ 1,5 ms). **Aucune allocation par image dans les boucles** : vecteurs réutilisés, réserves d'objets, instanciation.
Aucune compilation de shader en plein jeu : tout est précompilé pendant le chargement.

## Outils

- Serveur commun déjà lancé : `http://localhost:5190` (sans rechargement automatique). Ne pas en lancer un autre, ne pas l'arrêter.
- Atelier : `src/labs/<module>.ts` (fonction par défaut `(root, params)`) → `/lab.html?m=<module>`. Mettre `window.__ready = true` une fois prêt.
- Capture : `node tools/shot.mjs "/lab.html?m=terrain" captures/<module>/x.png [--fps 3] [--eval "js"] [--steps scenario.mjs]`.
- Blender : `"C:/Users/rescue123/AppData/Local/Programs/Blender/blender-5.2.4-windows-x64/blender.exe" -b --factory-startup -P script.py -- args`.
  Toujours en arrière-plan (`-b`). Ne jamais toucher au Blender déjà ouvert ni utiliser les outils `mcp__blender__*`.
  `tools/blender/planche.py` fait une planche-contact, `tools/blender/glbinfo.py` liste triangles, os et animations.
- Sources : `assets-src/` (packs libres, hors Git, lecture seule). Licences dans `CREDITS.md`.
- Vérifications : `npx tsc --noEmit`, `npx vitest run tests/<module>*.test.ts`.
