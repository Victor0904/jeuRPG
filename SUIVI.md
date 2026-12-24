# Suivi : jeuRPG, « Les Marches d'Ambrelune »

RPG d'action 3D en navigateur (three.js), PC uniquement, clavier-souris ou manette PS5. Conception : `docs/CONCEPTION.md`.

## Fait
- 2026-12-24 : dépôt privé, charte visuelle (`ART_DIRECTION.md`), conception, contrats de code, outil de capture avec carte graphique.
- Packs 3D libres téléchargés dans `assets-src/` (hors Git, 1,4 Go ; licences dans `CREDITS.md`).

- 2026-12-24 : phase 1 terminée. 22 modules livrés (rapports dans `docs/modules/`), jeu jouable du titre à la fin de l'histoire.
  Un robot a fini l'histoire avec les 8 classes (3 h 17 à 4 h 52 de jeu simulé). Mesuré en 1440p ultra : 137 à 460 i/s, mais des à-coups de 550 ms.

## En cours
- Phase 2 (corrections), sur la branche `travail`. `main` garde la dernière version saine.
  La première tentative (17 agents) a été coupée par la limite d'utilisation le 2026-12-24 à 6 h 15 ; le travail partiel est repris.
  État le 2026-12-24 à 9 h 30 : tout compile, 992 tests verts, 12 rouges (quêtes, sauvegarde, boss, météo, statuts).
  Vague A : rendu, acteurs, decor, hud, progression, boss_ia, assemblage. Vague B : noyau, classes, monde, terrain, donjons, fenetres, vfx_audio.
  Vague C : croisement, icones, chevaux. Journal de chaque agent : `captures/<module>/journal.md` (hors Git).

## Prochaines étapes
- Phase 3 : agent testeur neutre, corrections, jusqu'à une note d'au moins 9/10.
- Avant toute mise en ligne publique : revérifier la licence des sons venus du miroir (voir `CREDITS.md`). Rien n'est publié.

## Outils utiles
- `npm run dev` puis http://localhost:5190/index.html ; API de test `window.__jeu` (voir `docs/modules/assemblage.md`).
- `tools/shot.mjs` (capture), `tools/perf.mjs` (fluidité), `tools/visite.mjs` et `tools/tour.mjs` (visites), `npx tsx tools/partie.ts <classe>` (partie complète simulée).
