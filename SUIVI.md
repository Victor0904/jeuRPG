# Suivi : jeuRPG, « Les Marches d'Ambrelune »

RPG d'action 3D en navigateur (three.js), PC uniquement, clavier-souris ou manette PS5. Conception : `docs/CONCEPTION.md`.

## Fait
- 2026-12-24 : dépôt privé, charte visuelle (`ART_DIRECTION.md`), conception, contrats de code, outil de capture avec carte graphique.
- Packs 3D libres téléchargés dans `assets-src/` (hors Git, 1,4 Go ; licences dans `CREDITS.md`).

- 2026-12-24 : phase 1 terminée. 22 modules livrés (rapports dans `docs/modules/`), jeu jouable du titre à la fin de l'histoire.
  Un robot a fini l'histoire avec les 8 classes (3 h 17 à 4 h 52 de jeu simulé). Mesuré en 1440p ultra : 137 à 460 i/s, mais des à-coups de 550 ms.

- 2026-12-24 à midi : vague A des corrections terminée (rendu, acteurs, décor, interface en jeu, progression, boss, assemblage).
  1062 tests verts sur 1065. Mesuré au calme, 1440p ultra, résolution pleine : ville 105 i/s (pire image 155 ms, dont 140 dus au robot de test),
  forêt 137 (27 ms), marais 125 (34 ms), Vulkhar 174 (103 ms). Avant : pires images de 550 à 567 ms. Histoire : 3 h 25 en moyenne (simulée).

- 2026-12-24 vers 12 h : travail arrêté à la demande de Victor et version de la vague A mise en ligne : https://marches-ambrelune.netlify.app
  (projet Netlify `marches-ambrelune`, non relié à GitHub : rien ne se publie tout seul). Licences des sons revérifiées, musiques citées au générique.
- 2026-12-31 : dépôt GitHub passé en public à la demande de Victor (historique contrôlé avant : aucun secret trouvé).

## En pause
- `main` = la version en ligne. `travail` = la vague B (noyau, classes, monde, terrain, donjons, fenêtres, effets et sons), arrêtée en route :
  7 modules sur 7 inachevés, non vérifiés, à ne pas publier avant d'avoir relancé les tests.
- Tests rouges de la version en ligne : 3 icônes manquantes, son casse_undefined, automate de cuivre_creux (déjà corrigé pour le son dans `travail`).
- Défauts connus en ligne : démarrage long, petites saccades chez Vulkhar, cavalier peu visible sur le dragon, pilier devant Ossevain, conseils au mauvais moment.

## Pour reprendre
1. `git switch travail`, fusionner `main`, lire `docs/reprise/` (journaux des agents, demandes entre modules, script des vagues `vague.js`).
2. Finir la vague B, puis la vague C : croisement, icones, chevaux.
3. Agent testeur neutre, corrections, jusqu'à une note d'au moins 9/10.

## Mettre en ligne
- `npx vite build --outDir node_modules/.pub`, contrôle avec `tools/shot.mjs --dist node_modules/.pub`, puis
  `netlify deploy --prod --no-build --dir node_modules/.pub --site 1827f150-2347-43ba-82c5-30d5668ea0a9`.

## Outils utiles
- `npm run dev` puis http://localhost:5190/index.html ; API de test `window.__jeu` (voir `docs/modules/assemblage.md`).
- `tools/shot.mjs` (capture), `tools/perf.mjs` (fluidité), `tools/visite.mjs` et `tools/tour.mjs` (visites), `npx tsx tools/partie.ts <classe>` (partie complète simulée).
