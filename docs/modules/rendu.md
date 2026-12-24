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

## API
CRÉATION : import { createStage } from 'src/view/stage' ; const stage = await createStage({ root, world, niveau?: QualityLevel | 'auto' (défaut auto), assetsBase?: string }). Le résultat est un ViewSystem avec stage.ctx (le ViewCtx à donner à tous les modules).

ORDRE DE DÉMARRAGE : createStage → init des autres systèmes avec stage.ctx → stage.enter('monde', world, sim) → await stage.precompile() derrière l'écran de chargement (compile tout, même la météo invisible, et envoie les textures) → boucle.

CHAQUE IMAGE : pas de simulation → stage.update(dt, sim, alpha) → update des autres systèmes (caméra comprise) → stage.render(dt) en dernier. Ne jamais appeler renderer.render soi-même pour l'image principale.

ÉVÉNEMENTS : stage.onEvent(e, sim) traite degats, parade, esquive_parfaite, ralenti, rompu, foudre, atterrit, reapparait. stage.enter(espace, data, sim) à chaque changement de lieu : la carte de nuages et les reflets sont recalculés d'un coup, donc à masquer par un fondu. stage.teleported() après un déplacement brutal.

MATÉRIAUX : ctx.prepare(materiau, { wet?, snow?, wind?: 'herbe' | 'feuilles' | 'tissu', haut? }) sur TOUT matériau visible, sinon il n'a ni ombres reçues, ni brouillard, ni lumières ponctuelles. Poser son propre onBeforeCompile AVANT prepare. Le vent s'applique aussi à l'ombre portée. Dans un matériau éclairé préparé, r_bruit, r_temps et r_vue sont utilisables en GLSL. Conseil : snow: false sur les personnages.

LUMIÈRES : ctx.light({ pos, color, intensity, r, ttl?, flicker? }) → { pos, intensity, remove() } ; 16 au plus sont calculées, les plus utiles, en fondu. ctx.shake(force, durée?).

QUALITÉ : stage.setLevel('basse' | 'moyenne' | 'haute' | 'ultra') renvoie la Quality à transmettre aux autres systèmes par setQuality. ctx.quality est modifié sur place. stage.resolution.fixe = 1 fige l'échelle.

MESURES : stage.stats() ; stage.chrono.detail = true pour le coût GPU par étape. stage.post.exposition règle la luminosité (option joueur).

COULEURS : src/view/palette.ts (MATIERE, RARETE, ECOLE, TELEGRAPHE, FEU, ZONES, METEO, DONJONS).

ATELIER : /lab.html?m=rendu&h=18.6&meteo=pluie&zone=ambrelune&cam=heros&q=ultra&ech=1&mesure=1 ; d=<thème> pour un donjon. Planche : node tools/shot.mjs "/lab.html?m=rendu&ech=1" --steps src/labs/rendu-planche.ts --timeout 120 (filtre : variable PLANCHE=pluie,orage).

CONTRAT PARTAGÉ : un seul ajout dans src/view/types.ts, le champ facultatif haut? de prepare (hauteur d'attache du tissu, 1.45 par défaut).

## Faiblesses
- Pire image sous 12 ms : objectif non tenu et cause non établie. 19 images longues sur 2847 examinées en orage, dont 16 avec une pointe de CPU pendant le rendu ; ni la carte d'abri (0 sur 19) ni le ramasse-miettes (1 sur 19) ne les expliquent.
- CPU élevé : 3,5 à 4,6 ms médians pour environ 330 appels, presque tout dans les appels de dessin de three (code non minifié, machine chargée). Le budget total du jeu est de 5 ms.
- Résolution dynamique : quatre fois moins de pixels n'a réduit le GPU que d'environ 28 % (10,1 à 7,3 ms). Avec un budget forcé à 4,5 ms, elle est tombée droit à l'échelle 0,5 sans atteindre la cible : la règle « coût proportionnel aux pixels » est fausse pour une scène dominée par la géométrie et les ombres.
- Un changement d'échelle coûte peu en CPU (0,6 ms au plus), mais 3 changements sur 16 ont été suivis d'une image de plus de 12 ms.
- La scène d'essai affiche environ 8,3 M de triangles, soit plus de trois fois le budget de 2,5 M : les temps d'image entière ne prédisent pas ceux du vrai jeu.
- Niveaux basse, moyenne et haute vus seulement en captures sur RTX 5070. Les seuils de détection automatique pour des cartes plus lentes sont estimés, jamais mesurés.
- Entrée en donjon : ni le temps du recalcul complet ni d'éventuelles compilations de shaders à ce moment-là n'ont été mesurés.
- Donjons : seuls crypte, trône et mine de glace ont été capturés, dans une salle sommaire. Crypte et mine de glace se ressemblent trop, les torches écrasent la teinte propre au lieu.
- Visuel perfectible : petits nuages isolés un peu lisses, rayons de soleil discrets, Obsidienne sous les cendres et Ambrelune à l'ombre encore sombres, métal très sombre par orage de nuit, reflets figés pendant un éclair.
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
