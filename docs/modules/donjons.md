# donjons

## Résumé
Livré : générateur déterministe des 12 instances et de la Faille (src/world/dungeons), vue complète « donjon » (src/view/dungeon), kit Blender et surfaces peintes (public/assets/donjon), 2 ateliers.
Tests : tests/donjon.test.ts, 19/19. Ils couvrent salles, coffres, autels, leviers, boss et sortie atteignables, 8 à 12 salles, 25 à 45 monstres, plafonds d'au moins 5 m, ordre des portes, collisions, et 200 graines de Faille valides.
Captures ouvertes et critiquées, plus de trois passes : C:/Users/rescue123/Claude/Projects/jeuRPG/captures/donjon/theme_<id>.jpg (12 thèmes et faille, 4 vues chacun) et etats.jpg (coffre, levier, herse, objet brisé, portail de sortie, rochers et pics).
Cette fin de session : coulées de lave et d'eau, arènes temple, forge et trône en îlots, ciel de Faille refait, marquage au sol des pièges réparé (il était invisible).
Bug corrigé : boss.arena annonçait 23 m au temple et à la forge pour 18 m praticables (trône 25 pour 21,5). Le module boss y place ses attaques. Un test vérifie maintenant le bord d'arène des 12 instances.
Robot de boss (politique expert, 2 classes, 4 graines) dans ces 3 arènes réelles : 22 victoires sur 24, contre 21 sur 24 en arène plate. Petit échantillon.
Mesures en 1080p sur RTX 5070, salle de boss de la forge : GPU 4,4 ms en ultra, 1,4 ms en basse, 114 appels de dessin, 0,49 M triangles. Entrée en 0,43 à 0,67 s.
Fuites : 3 tours des 13 donjons, mémoire et géométries stables ; sortir pendant le chargement ne laisse rien en scène.
tsc : aucune erreur dans mes fichiers. Au dernier passage, 8 erreurs dans src/ui/panels/index.ts (autre module).

## API
DONNÉES (src/world/dungeons/index.ts) : buildDungeon(id, { seed?, tier?, level? }) renvoie un Donjon (DungeonData et Space). Déjà branché dans le registry, rien à ajouter. Autres exports : DUNGEON_IDS, PLANS, defauts(d), valide(plan), atteignable, CYCLE, cycle(h, t), balancier(h, t), touche(h, x, z, r, t).
Champs utiles : d.levers, d.altars, d.breakables, d.exit, d.openDoor(...), d.openDoors, d.pull(...), d.pulled, d.breakProp(...). d.boss.arena est le rayon praticable depuis le centre de la SALLE de boss (rooms.find(kind === 'boss')), pas depuis la position du boss.

VUE (src/view/dungeon/index.ts) : creerVueDonjon(): VueDonjon (ViewSystem de nom 'donjon', plus stats()).
Ordre d'appel :
1. const vue = creerVueDonjon(); await vue.init(ctx)
2. À chaque changement d'espace : await stage.enter(id, data, sim), puis await vue.enter(id, data, sim), puis await stage.precompile() avant de lever l'écran de chargement. vue.enter('monde', …) vide le donjon.
3. À chaque image : stage.update, puis vue.update(dt, sim, alpha), puis stage.render(dt).
4. vue.onEvent(e, sim) pour tous les événements. Elle réagit à 'coffre', 'porte', 'casse' et 'boss_fin' (win: true allume le portail de sortie).
Les pièges sont animés depuis sim.time avec la même horloge que les dégâts. La qualité est lue dans ctx.quality.level (portée 48, 65 ou 90 m).

ATELIERS : /lab.html?m=donjon&id=forge&salle=enclume&q=ultra (paramètres en tête de src/labs/donjon.ts ; __vue, __evt, __entrer(id | 'monde')) et /lab.html?m=donjon-kit&th=<theme>.
RÉGÉNÉRER : blender.exe -b --factory-startup -P src/view/dungeon/outils/kit.py -- structure|decor|statues|objets ; python src/view/dungeon/outils/surfaces.py <noms>.

## Faiblesses
- Durée de jeu de 7 à 10 minutes par donjon : non mesurée. Seuls le nombre de salles et les effectifs sont contrôlés.
- Jugé seulement en atelier, avec une capsule à la place du héros : ni vrais personnages, ni monstres, ni caméra de jeu, ni main.ts.
- À-coups juste après l'entrée : pire image de 146 à 184 ms dans la série des trois qualités, 54 et 89 ms dans une seconde série (l'atelier « rendu », sans donjon, en montre une de 103 ms). Cause non établie.
- Performances mesurées sur une RTX 5070 partagée, et par qualité dans une seule salle. Aucune mesure sur une machine modeste.
- Le trône reste très rouge et la forge très brun-orangé : lisibles, mais les plus monochromes. L'ambre noir est lui aussi presque tout orange.
- Le centre des arènes de boss est volontairement plat et vide.
- Finitions visibles : rails mal raccordés aux jonctions, encadrements de portes maçonnées simples dans les salles de roche, liseré turquoise des bassins un peu marqué (racines, galeries), nébuleuse de la Faille floue de près.
- Pièges : phases vérifiées en capture dédiée pour rochers et pics seulement. Feu, lave, gel et poison ont été vus en action ou au repos au fil des planches, sans contrôle phase par phase.
- Poids : public/assets/donjon fait 16 Mo non compressés (environ 8 Mo de modèles, 7,7 Mo de surfaces).
- Deux avertissements D3D X3595 à la compilation des shaders, sans effet visible constaté.
- Robot de boss non relancé dans les 9 autres arènes réelles, dont la géométrie n'a pas changé en fin de session.

## Besoins
- main : enregistrer la vue, attendre enter puis stage.precompile sous l'écran de chargement, et lui transmettre tous les événements de simulation.
- Caméra : utiliser d.ray pour ne pas traverser les murs. Les murs n'ont qu'une face (invisibles de dos) et les objets du kit s'effacent en tramage entre la caméra et le héros.
- Noyau et IA : émettre 'porte', 'coffre', 'casse' et 'boss_fin', et tenir à jour d.openDoors, d.pulled et d.broken.
- Personnages et monstres : passer leurs matériaux par ctx.prepare, sinon ils ne reçoivent pas les lumières des torches.
- Identifiants de boss : mes plans suivent docs/ARCHITECTURE.md (boss_grolk), src/data/bosses.ts utilise grolk. src/sim/spawner.ts convertit à l'entrée et cela fonctionne ; tout nouveau code qui lit dungeon.boss.id doit passer par bossKey (src/sim/loot.ts).
- Module boss : revoir si besoin l'équilibrage au temple, à la forge et au trône, dont le rayon d'arène annoncé est passé à 18, 18 et 21,5 m.
- Noyau : dans tests/noyau-reel.test.ts, le test « singe » a dépassé sa limite de 5 s quand quatre fichiers de tests tournaient ensemble ; seul, il passe en 4 s. Il n'utilise pas mes donjons ; allonger son délai.
- Interface : 8 erreurs TypeScript dans src/ui/panels/index.ts au dernier passage, sans lien avec les donjons.

## Crédits
- Quaternius, CC0 : textures et modèles des kits village et props déjà présents dans assets-src.
- Quaternius, CC0 : personnages et créatures d'assets-src ayant servi de base aux statues (tenue Male_Ranger, Elf_Female, Superhero_Male, Wolf, Dragon).
- Aucun téléchargement externe ajouté par ce module. Le reste (kit de structure, décor, surfaces, effets) est généré par src/view/dungeon/outils/ et par les shaders.
