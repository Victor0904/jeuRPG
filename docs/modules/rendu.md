# rendu

## Résumé
Livré : C:/Users/rescue123/Claude/Projects/jeuRPG/src/view/{stage,sky,weather,post,quality,assets,lights,palette}.ts, 3 ateliers src/labs/rendu*.ts, tests/rendu.test.ts, 40 captures dans captures/rendu/ (7 zones, 10 météos, 3 des 13 thèmes de donjon, effets de coup, 4 niveaux de qualité).
Vérifié : tsc sans erreur ; 14 tests Vitest verts. Celui de stabilité des ombres échoue bien sur une copie où l'accroche au texel est retirée. Aucune erreur de shader sur la planche finale ; captures relues et corrigées en plus de trois passes.
GPU, objectif « moins de 5 ms » TENU en 2560×1440 ultra : 1,6 à 4,1 ms hors tranche « scène » sur 8 séries (4 ambiances × 2). Ce chiffre exclut le surcoût de mes matériaux, compté dans « scène ». Image entière : 2,4 à 7,1 ms sur ces séries, jusqu'à 13,3 ms quand les autres agents chargeaient la machine.
Pire image, objectif « moins de 12 ms » NON TENU : 3 séries sur 8 seulement, pointes à 38 ms (59,5 ms en orage dans une série synchronisée à l'écran).
Origine des pointes non établie : un calcul pur sans rendu en montre aussi (8,7 à 18,8 ms), mais un peu moins souvent. À remesurer sur machine au calme.
Aucun programme compilé pendant 9 enchaînements de météo : pas de hoquet de shader de ce côté.
Bugs trouvés en mesurant, puis corrigés : la détection automatique de qualité plantait ; le chronomètre GPU oubliait nuages et reflets et moyennait les tranches répétées ; three réévaluait le matériau d'ombre 10 fois par image.
Résolution dynamique : descend et remonte bien, mais gain décevant (voir faiblesses).

Vague 2 (24 décembre 2026), mesuré dans le vrai jeu en 2560×1440 ultra, machine partagée avec d'autres agents donc chiffres indicatifs :
- Résolution : décision sur la médiane de 45 mesures GPU, plus sur une pointe isolée. Échelle moyenne 0,81 à 1,00 selon la charge, jamais sous 0,75.
- Préchauffe automatique : plus aucun programme compilé dans une image de jeu sur les traces de la version compilée faites après la correction.
- Avertissements D3D X3595 : 32 programmes avant, 2 après (terrain et n8ao, hors de ce module).
- Foudre : lumière seulement, le tracé est dessiné par les effets. Option « éclairs adoucis ».
- Brume en nappe vue d'en haut, lointains fondus vers le ciel, nuages bourgeonnants, crypte plus froide.

## API
CRÉATION : import { createStage } from 'src/view/stage' ; const stage = await createStage({ root, world, niveau?: QualityLevel | 'auto' (défaut auto), assetsBase?: string }). Le résultat est un ViewSystem avec stage.ctx (le ViewCtx à donner à tous les modules).

ORDRE DE DÉMARRAGE : createStage → init des autres systèmes avec stage.ctx → stage.enter('monde', world, sim) → await stage.precompile() derrière l'écran de chargement (compile tout, même la météo invisible, et envoie les textures) → boucle.

CHAQUE IMAGE : pas de simulation → stage.update(dt, sim, alpha) → update des autres systèmes (caméra comprise) → stage.render(dt) en dernier. Ne jamais appeler renderer.render soi-même pour l'image principale.

PRÉCHAUFFE : un objet ajouté à la scène en pleine partie, à n'importe quelle profondeur, est repéré tout seul. S'il n'est pas prêt, il reste caché quelques images (par intersectsFrustum, jamais par visible ni layers) pendant que ses programmes se compilent à côté et que ses textures s'envoient. Pour qu'il paraisse à l'instant voulu, le préparer avant : await ctx.prechauffe?.(objet) puis scene.add(objet). Ne pas appeler renderer.compileAsync : hors de la vraie cible, il compile des programmes qui ne servent pas.

FILE GRAPHIQUE : await ctx.tache?.(() => envoi, octets) étale tout travail sur la carte (texture, copie, tampon) : 3 ms et 6 Mo par image en jeu, 14 ms et 48 Mo derrière l'écran de chargement. Une tâche ne se coupe pas : une couche ou un niveau par tâche. ctx.assets.glb et ctx.assets.texture y passent déjà.

RENDUS ANNEXES : ctx.avantImage?.push(() => ...) pour un rendu de la scène dans une autre cible (miroir d'eau, portrait). Il est appelé avant l'image, matrices à jour, avec la cible principale posée. Le faire dans onBeforeRender oblige three à recalculer le programme de chaque matériau deux fois par image.

CONFORT : stage.eclairsDoux = true réduit foudre et éblouissements à une lueur sans clignotement ; les effets lisent ctx.eclairsDoux.

ÉVÉNEMENTS : stage.onEvent(e, sim) traite degats, parade, esquive_parfaite, ralenti, rompu, foudre, atterrit, reapparait. stage.enter(espace, data, sim) à chaque changement de lieu : la carte de nuages et les reflets sont recalculés d'un coup, donc à masquer par un fondu. stage.teleported() après un déplacement brutal.

MATÉRIAUX : ctx.prepare(materiau, { wet?, snow?, wind?: 'herbe' | 'feuilles' | 'tissu', haut? }) sur TOUT matériau visible, sinon il n'a ni ombres reçues, ni brouillard, ni lumières ponctuelles. Poser son propre onBeforeCompile AVANT prepare. Le vent s'applique aussi à l'ombre portée. Dans un matériau éclairé préparé, r_bruit, r_temps et r_vue sont utilisables en GLSL. Conseil : snow: false sur les personnages.

LUMIÈRES : ctx.light({ pos, color, intensity, r, ttl?, flicker? }) → { pos, intensity, remove() } ; 16 au plus sont calculées, les plus utiles, en fondu. ctx.shake(force, durée?).

QUALITÉ : stage.setLevel('basse' | 'moyenne' | 'haute' | 'ultra') renvoie la Quality à transmettre aux autres systèmes par setQuality. ctx.quality est modifié sur place. stage.resolution.fixe = 1 fige l'échelle. Planchers de la résolution dynamique : basse 0,5, moyenne 0,58, haute et ultra 0,75.

MESURES : stage.stats() ; stage.chrono.detail = true pour le coût GPU par étape. stage.post.exposition règle la luminosité (option joueur).

COULEURS : src/view/palette.ts (MATIERE, RARETE, ECOLE, TELEGRAPHE, FEU, ZONES, METEO, DONJONS).

ATELIER : /lab.html?m=rendu&h=18.6&meteo=pluie&zone=ambrelune&cam=heros&q=ultra&ech=1&mesure=1 ; d=<thème> pour un donjon. Planche : node tools/shot.mjs "/lab.html?m=rendu&ech=1" --steps src/labs/rendu-planche.ts --timeout 120 (filtre : variable PLANCHE=pluie,orage).

CONTRAT PARTAGÉ, ajouts facultatifs dans src/view/types.ts : haut? de prepare (hauteur d'attache du tissu, 1.45 par défaut), prechauffe?, tache?, avantImage?, eclairsDoux?.

## Faiblesses
- À-coups restants, vus en jeu : envoi des tenues par garderobe.ts (40 à 134 Mo d'un coup dans les premières secondes), et des appels WebGL anodins qui bloquent de 80 à 1700 ms quand le fil témoin montre aussi une machine saturée. À remesurer au calme.
- Une tâche de 368 ms posée par setTimeout, vue une fois en crypte sur une machine calme, non reproduite, origine inconnue.
- Entrée en donjon : 580 ms de construction d'un seul bloc, mais sous le voile noir.
- Pire image sous 12 ms : objectif non tenu et cause non établie. 19 images longues sur 2847 examinées en orage, dont 16 avec une pointe de CPU pendant le rendu ; ni la carte d'abri (0 sur 19) ni le ramasse-miettes (1 sur 19) ne les expliquent.
- CPU élevé : 3,5 à 4,6 ms médians pour environ 330 appels, presque tout dans les appels de dessin de three (code non minifié, machine chargée). Le budget total du jeu est de 5 ms.
- Résolution dynamique : quatre fois moins de pixels n'a réduit le GPU que d'environ 28 % (10,1 à 7,3 ms). Avec un budget forcé à 4,5 ms, elle est tombée droit à l'échelle 0,5 sans atteindre la cible : la règle « coût proportionnel aux pixels » est fausse pour une scène dominée par la géométrie et les ombres.
- Un changement d'échelle coûte peu en CPU (0,6 ms au plus), mais 3 changements sur 16 ont été suivis d'une image de plus de 12 ms.
- La scène d'essai affiche environ 8,3 M de triangles, soit plus de trois fois le budget de 2,5 M : les temps d'image entière ne prédisent pas ceux du vrai jeu.
- Niveaux basse, moyenne et haute vus seulement en captures sur RTX 5070. Les seuils de détection automatique pour des cartes plus lentes sont estimés, jamais mesurés.
- Donjons : les ambiances ont été relues en jeu dans 12 donjons ; crypte et mine de glace se distinguent nettement.
- Visuel perfectible : rayons de soleil discrets, Obsidienne sous les cendres et Ambrelune à l'ombre encore sombres, métal très sombre par orage de nuit, reflets figés pendant un éclair.
- La stabilité des ombres est prouvée par le calcul (accroche au texel), pas par une vidéo en mouvement. La rotation lente du soleil fait tout de même évoluer les ombres.
- KTX2 non pris en charge (facultatif dans la mission).
- Effet de bord global : un accesseur customDepthMaterial est posé sur THREE.Mesh.prototype, et renderer.shadowMap.render est détourné. À revérifier à chaque mise à jour de three (version testée : 0.187).

## Besoins
- Tous les modules visuels : passer chaque matériau par ctx.prepare() et n'ajouter aucune lumière three à la scène (ni directionnelle ni ponctuelle) ; utiliser ctx.light().
- Personnages et monstres : éviter de partager un même matériau entre maillages avec et sans cibles de morphing, ou entre maillages simples, instanciés et animés. three recalcule alors son programme à chaque passage (constaté sur MI_Ranger dans l'atelier, 2 fois par image).
- Monde : world.zoneAt et heightAt rapides, appelés à chaque image ; respecter ctx.quality (grass, grassDist, trees, viewDist) et le budget de triangles. Les brins des packs nature ont une base presque noire, à éclaircir dans la texture ou les couleurs.
- Simulation : tenir sim.hour (0 à 24) et sim.weather { kind, k } ; émettre foudre avec sa position, ainsi que degats, parade, esquive_parfaite, ralenti et rompu.
- Boucle principale : appeler stage.render(dt) en dernier, attendre stage.precompile() derrière l'écran de chargement, masquer stage.enter() par un fondu.
- Interface : proposer le choix du niveau (stage.setLevel) et la luminosité (stage.post.exposition).
- Orchestrateur : refaire les mesures de performance quand les autres agents ne tournent plus, avec la vraie scène du jeu.

## Crédits
- Aucun asset externe ajouté ni téléchargé. Ciel, nuages, aurores, bruit et particules sont entièrement calculés par le code du module.
- L'atelier charge des packs déjà présents dans assets-src/ (nature, village, tenues, anims1), sans les modifier ni les copier. Leur licence n'a pas été revérifiée ici : elle relève de CREDITS.md.
- Bibliothèques déjà installées dans le projet : three, postprocessing, n8ao.


# Corrections, vague A

Les six points de la mission rendu sont traités dans mes fichiers. Les 60 i/s constants ne sont pas démontrés : la machine était partagée, et l'orage, Fangebrume et Givrefer sont restés entre 44 et 65 i/s de moyenne sur ces traces.

1. Résolution dynamique (`quality.ts`, écrite par la vague précédente, mesurée par moi) : elle décide sur la médiane de 45 mesures GPU. Plancher 0,75 en haute et ultra, 0,58 en moyenne, 0,5 en basse.
2. À-coups :
   - Tout objet ajouté à la scène en pleine partie est repéré à toute profondeur. S'il n'est pas prêt, il reste caché quelques images, le temps que ses programmes et textures soient prêts. Cela remplace l'« antichambre », qui ne voyait que les enfants directs de la scène et laissait passer une compilation de 405 ms du décor.
   - `ctx.prechauffe` et `ctx.tache` sont documentés pour les autres modules.
   - Les programmes des rayons de soleil sont compilés d'avance (51 ms avant), les cartes d'ombre sont initialisées avant la préchauffe (17 erreurs GL supprimées).
3. X3595 : corrigé dans mes shaders (ombres et nuages).
4. Foudre : le tracé dans le ciel est retiré, la lumière reste. `stage.eclairsDoux` est relayé à `ctx.eclairsDoux`.
5. Image : brume en nappe vue d'en haut, lointains fondus vers le ciel, nuages avec du relief, crypte plus froide et bien distincte de la mine de Givrefer.
6. CPU : le crochet `ctx.avantImage` sort les rendus annexes de l'image principale. Il n'a aucun effet tant que `water.ts` ne l'utilise pas (code dans `pour_les_autres`). Je n'ai donc pas encore réduit le CPU par image dans le jeu livré.

Documentation à jour : C:/Users/rescue123/Claude/Projects/jeuRPG/docs/modules/rendu.md. Journal : C:/Users/rescue123/Claude/Projects/jeuRPG/captures/rendu/journal.md.

## Vérifié
**Contrôles finaux** : `npx tsc --noEmit` sans erreur, `npx vitest run tests/rendu` 17 tests sur 17 (un ajouté pour la foudre adoucie). Le dossier `.dist-rendu` est effacé.

**Conditions** : vrai jeu, 2560×1440 ultra, RTX 5070, robot, traces de 25 à 60 s. Je n'ai pas fait de trace continue de 3 minutes. D'autres agents travaillaient en même temps : les chiffres de fluidité sont indicatifs. Un fil témoin qui ne fait que compter signale les moments où la machine sature.

**Version compilée, code final**
- Crypte, 3 traces : 117 à 144 i/s, médiane 6,6 à 7,9 ms, p99 13 à 19 ms, échelle 1,00, aucun programme nouveau.
- Hautebrise sous l'orage, 2 traces, machine saturée : 44 et 50 i/s, médiane 15,5 ms, p99 83 à 101 ms, pires images 1,5 et 1,8 s.
- Givrefer sous le blizzard, machine saturée : 57 i/s.
- Fangebrume (52 i/s) et forge (97 i/s) ont été tracées avant la dernière correction de la préchauffe.

**Compilations** : après cette correction, 0 à 2 programmes nouveaux par trace, dans des images dont le rendu prend 11 à 14 ms (405 ms avant). Après 4 téléportations, plus aucun objet retenu au bout d'une seconde.

**Résolution** : échelle moyenne 0,81 à 1,00, jamais sous 0,75. Netteté comparée à 1,00, 0,75 et 0,50 : 0,75 reste très proche de 1,00 (`echelles.png`).

**X3595** : 32 programmes avant, 2 après.

**Foudre** : la lumière ambiante passe de 0,023 à 1,047 en normal et à 0,099 en adouci, sans rebond ni tracé (`f.jpg`).

**Captures relues** : brume avant et après (`av.jpg`, `ap.jpg`), nuages et couchant (`n.jpg`), nuit, aube et Givrefer (`nuit.jpg`), 12 donjons (`av2.jpg`), lac (`lac.jpg`).

**CPU, essai de `water.ts` modifié à la volée** : miroir de l'eau d'environ 1,85 à 0,7 ms par image, `getProgram` d'environ 0,38 à 0,03 ms au plus. Une première mesure donnait -19 % sur le rendu total ; deux paires refaites ensuite se contredisent, donc le gain total n'est pas établi.

Planches et outils : C:/Users/rescue123/Claude/Projects/jeuRPG/captures/rendu/tmp/

## Reste
- Refaire les mesures sur une machine au calme, surtout Hautebrise sous l'orage : des appels WebGL anodins (uniform, useProgram, bindVertexArray) y bloquent de 80 à 1750 ms. Le fil témoin montre une forte saturation pendant ces traces, mais je n'ai pas prouvé que c'est la seule cause.
- Faire une vraie trace continue de 3 minutes au robot : je n'ai que des traces d'une minute au plus.
- Le CPU de rendu en ville n'est pas réduit dans le jeu livré : 8,4 à 9,1 ms par image dans le profileur sur machine chargée. Le gain dépend de water.ts et du nombre de nœuds du décor.
- Tâche setTimeout de 368 ms vue une fois en crypte, machine calme, non reproduite, origine inconnue.
- Entrée en donjon : une image d'environ 580 ms, masquée par le voile noir.
- X3595 : reste un avertissement dans n8ao (bibliothèque, texture sans mipmaps, donc sans effet visible) et un dans le terrain.
- Le coût GPU des nouveaux nuages n'a pas été mesuré séparément.
- Une tâche de la file graphique ne se coupe pas : un envoi de texture de 4,2 Mo a pris 114 ms une fois, machine chargée.

## Demandé aux autres
- acteurs : src/view/actors/garderobe.ts, fonction `envoie` (vers la ligne 95) : 40 à 134 Mo sont copiés en une image (à-coups de 170 à 420 ms au début du jeu, 40 à 75 ms ensuite). Remplacer l'appel direct par `await this.ctx.tache?.(() => this.ctx.renderer.copyTextureToTexture(s, pile, null, new THREE.Vector3(0, 0, i), 0, niv), cote_ * cote_ * 4);`. La couche doit rester invisible jusqu'à la fin des envois.
- terrain (eau) : src/view/water.ts : retirer `if (reflets) refleter(r, sc as THREE.Scene, c.camera);` de `mesh.onBeforeRender` (ligne 184, garder copierFond) et ajouter après `mesh.layers.set(SANS_REFLET);` (ligne 178) : `let tour = 0; c.avantImage?.push(() => { if (reflets && mesh.visible && sel.n && (tour ^= 1)) refleter(c.renderer, c.scene, c.camera); });`. Attention : `tour ^= 1` ne rafraîchit le reflet qu'une image sur deux, ce qui explique une partie du gain (1,85 à 0,7 ms). Le reflet est identique sur une vue fixe, mais je ne l'ai pas vérifié caméra en mouvement ; retirer `(tour ^= 1)` s'il traîne.
- terrain : src/view/terrain/materiau.ts:57 : `texture2D(t_bruit, ...)` dans la boucle des 9 matières provoque l'avertissement X3595. Lire la valeur une fois avant la boucle : `float rocBruit = texture2D(t_bruit, vec2(t_p.x + t_p.z, t_p.y * 2.2) / 60.).r;` puis utiliser `rocBruit` dans la boucle.
- decor : src/view/decor/{nature,villages}.ts : 575 à 678 nœuds visités à chaque parcours de la scène, environ 5 parcours par image. Regrouper les lots par niveau de détail sous des Group dont on coupe `visible`. Pour un lot créé en jeu, faire `await ctx.prechauffe?.(objet)` avant `scene.add` afin qu'il paraisse sans délai.
- vfx : src/view/vfx/index.ts : le ciel ne trace plus l'éclair, et l'effet de foudre n'est dessiné que de près (filtre `loin`, vers la ligne 195). Élargir cette distance, sinon une foudre lointaine n'aura que sa lumière. Lire aussi `ctx.eclairsDoux` pour adoucir les flashs.
- vfx : une image de 477 ms a été vue une fois dans la mise à jour des effets en crypte, machine chargée. À confirmer au calme.
- ecrans : src/ui/screens/options.ts : ajouter dans Confort l'option « Adoucir les éclairs », reliée à `stage.eclairsDoux = v`. Aucun autre module ne l'utilise aujourd'hui.
- noyau ou assemblage : une image de simulation de 243 à 268 ms a été vue une fois, 3 à 4 s après le départ du robot. La recherche de chemin est une piste, non vérifiée.
