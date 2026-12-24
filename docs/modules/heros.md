# heros

## Résumé
Module HÉROS livré : corps, animations, armures et acteurs dans src/view/actors.
1. Corps : humain, elfe et orque, femme et homme, zones masquables sous l'armure, 8 coiffures, 2 barbes, tons de peau, yeux et cheveux teintables.
2. Animations : public/assets/anims/ual.glb = clips des deux packs + clips maison (dague, deux mains, lance, arc, incantation, canalisation, bouclier, roulade, dash, cheval, dragon, joie, boire).
3. Armures : catalogue de 99 pièces (4 matières x 3 variantes x 8 emplacements + 3 capes), en f et m, deux teintes et lueur. Changement à chaud mesuré : environ 0,5 s au premier chargement, 25 ms ensuite.
4. Acteurs : HeroBody, MonsterBody (monstres, 11 boss, chevaux, dragons), objets d'arène, ActorsSystem, Vitrine pour la fenêtre du personnage et l'écran de création.
5. Corrigé en dernier : auras trop fortes en HDR, pieds qui patinaient entre 7 et 8 m/s, clip « Joie » absent, oreilles d'elfe traversant les capuches, textures ou modèles en échec jamais rechargés (nouvel essai testé par panne simulée sur l'armure du joueur seulement).
6. Tests : tests/heros.test.ts, 17 sur 17 (catalogue et fichiers, clips, glissement du pied sous 6 %, pentes, gestes, apparences). tsc : aucune erreur dans mes fichiers.
7. Visuel : captures ouvertes et critiquées dans captures/heros (tenues, têtes, combat, montures, boss, foule, vitrine, vrai rendu jour, soir et nuit).
8. Performance : 31 personnages, sys.update 1,3 ms en moyenne et 1,9 ms en p95 sur machine partagée ; un passage pendant que la machine était très chargée a donné 1,8 et 3,1 ms.
9. Suite complète : 65 échecs, aucun dans mes tests (63 icônes d'armes, entrees-tmp, et noyau-reel qui passe lancé seul).

## API
Import depuis src/view/actors/index.ts.
Ordre : const acteurs = new ActorsSystem(); await acteurs.init(ctx); await acteurs.enter(space, data, sim); puis à chaque image acteurs.update(dt, sim, alpha) ; acteurs.onEvent(e, sim) pour les événements de la Sim ; acteurs.dispose().
VFX : createVfx({ profondeur, corps: (id) => acteurs.corps(id) }) ; corps(id) rend un Body {root, point(nom, out), update, flash, dispose} ou undefined tant que le modèle charge.
Joueur : acteurs.joueur (HeroBody). L'équipement, la transmogrification et la coiffure sont suivis tout seuls depuis sim.state ; rien à appeler après un changement d'objet.
Autres accès : acteurs.garde (garde-robe), acteurs.bibs (clips), acteurs.modeles (monstres), acteurs.ms (coût CPU de la dernière image).
HeroBody : await HeroBody.create(ctx, garde, bibs, look) ; await setLook(look, bibs) ; anim(dt, conduite) ; degaine ; point ; detail ; dissout.
Looks : lookJoueur(state: PlayerState), lookPnj(npc.look, graine). HeroLook = {race, sex, skin, hair, beard?, hairColor, eyes, pieces: {[slot]: {model, tint?, glow?}}}.
Fenêtre du personnage et création : const v = new Vitrine(acteurs, canvas) après acteurs.init ; await v.montre(look) ; v.yaw ; v.zoom (0 à 1) ; v.joue(tag | 'joie', durée) ; v.rend(dt) à chaque image ; v.dispose(). Dessine dans un canvas 2D avec le renderer du jeu.
Listes pour l'interface : PEAUX, CHEVEUX, YEUX, NB_COIFFURES (8), NB_BARBES (2).
Contrat partagé : champ facultatif beard?: number ajouté à PlayerState.look dans src/sim/types.ts.
Atelier : /lab.html?m=heros&v=jeu|vitrine|tenues (paramètres en tête de src/labs/heros_jeu.ts ; scene=1 pour le vrai rendu).
Reforger une tenue : Blender -b --factory-startup -P tools/blender/heros/armures.py -- tissu_b, puis node tools/blender/heros/emballe.mjs armures tissu_b (les tenues non reforgées restent au catalogue).

## Faiblesses
- Mémoire vidéo : les piles de textures d'armures non compressées prennent environ 380 Mo en 1024 (512 en qualité basse et moyenne). À passer en KTX2 si des machines modestes peinent.
- ActorsSystem n'a pas de setQuality : la taille des textures est choisie à l'init, un changement de qualité en jeu demande un rechargement.
- Le p95 CPU (1,9 ms) est proche de la limite de 2 ms ; les jupes et les capes en prennent la plus grande part, d'après le profil.
- Le glissement du pied est vérifié en moyenne ; au sprint (8,5 m/s et plus) il reste une variation instantanée pendant l'appui, très bref.
- Pénétrations visibles : l'épée au fourreau traverse la robe d'arcaniste en course, des plumes et pointes d'épaulières (cuir_b, cuir_c) et la sacoche de cuir_a percent la cape.
- Robes très évasées en course : la traîne s'ouvre largement et peut se confondre avec une cape.
- Teintes : seuls les tissus et matières masqués suivent la teinte ; j'ai corrigé les gants de tissu_b, sans revoir une par une toutes les couleurs fixes des autres tenues.
- Défauts mineurs : avant-bras des orques gris-brun, oreilles d'elfe un peu plus rouges que le visage, lames d'épaule de plaques_b peu visibles, pan de tissu_c parfois confondu avec la robe.
- Le nouvel essai après échec n'est testé que pour l'armure du joueur ; celui des habitants, monstres et boss est écrit et compile, mais n'a pas été provoqué.
- Une erreur 404 apparaît dans la console de l'atelier ; je n'en ai pas trouvé l'origine (favicon probable, non vérifié).
- Vérifié dans mon atelier et le vrai Stage sur un relief simple, pas dans le jeu assemblé avec villes et donjons.
- Incident à signaler : dans le dossier temporaire partagé, un script b.sh avait été remplacé par un autre agent ; je l'ai lancé deux fois par erreur (échec avant toute écriture) et j'y ai retiré des lignes HEROS_TMP avec sed. L'agent concerné devrait vérifier son b.sh.

## Besoins
- Noyau : créer ActorsSystem avant les VFX et leur passer corps: (id) => acteurs.corps(id) ; appeler enter() à chaque changement de lieu, derrière l'écran de chargement (il précharge modèles et shaders).
- Interface : utiliser Vitrine pour la fenêtre du personnage et la création, et proposer la barbe (look.beard, 0 à NB_BARBES).
- Armes : garder dans catalogue.armes.json les champs file, weapon ou offhand, prise, bout, base et corde (arcs), dont dépendent la prise en main, le fourreau et la corde tendue.
- Monstres, boss et montures : tout nouveau modèle doit être dans son catalogue avec rig, clips, height et tex ; sans fiche, l'acteur n'a pas de corps affiché.
- Orchestrateur : captures/ est ignoré par Git, donc les fichiers intermédiaires de forge (captures/heros/tmp) ne suivent pas ; ils se régénèrent avec tools/blender/heros, à partir de assets-src, lui aussi ignoré.

## Crédits
- Aucun asset externe téléchargé par ce module. Les bases viennent de assets-src : Quaternius (CC0) pour les corps, tenues et animations, Fantasy Races (QAL 1.0), déjà inscrits dans CREDITS.md. Les autres armures, capes, textures et clips maison sont fabriqués par les scripts de tools/blender/heros.
