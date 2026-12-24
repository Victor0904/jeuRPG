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

## En cours
- Phase 2, branche `travail`. Vague B : noyau, classes, monde, terrain, donjons, fenetres, vfx_audio.
  Ensuite vague C : croisement (demandes restantes), icones, chevaux. Journal de chaque agent : `captures/<module>/journal.md` (hors Git).
- Tests encore rouges : 3 icônes manquantes, son casse_undefined, automate de cuivre_creux.

## Prochaines étapes
- Phase 3 : agent testeur neutre, corrections, jusqu'à une note d'au moins 9/10.
- Avant toute mise en ligne publique : revérifier la licence des sons venus du miroir (voir `CREDITS.md`). Rien n'est publié.

## Outils utiles
- `npm run dev` puis http://localhost:5190/index.html ; API de test `window.__jeu` (voir `docs/modules/assemblage.md`).
- `tools/shot.mjs` (capture), `tools/perf.mjs` (fluidité), `tools/visite.mjs` et `tools/tour.mjs` (visites), `npx tsx tools/partie.ts <classe>` (partie complète simulée).
