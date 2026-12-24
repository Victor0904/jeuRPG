# hud

## Résumé
Livré : C:/Users/rescue123/Claude/Projects/jeuRPG/src/ui/theme.css, src/ui/widgets.ts et src/ui/hud/* (tous les éléments demandés), plus l'atelier src/labs/hud.ts + hud-sim.ts et tests/hud.test.ts.
Atelier : 15 scènes. 13 sont mises en scène sur la vraie Sim figée ; 2 (reel, reelboss) la font avancer avec un robot qui joue.
Visuel : plus de trois passes, captures ouvertes et critiquées. 1920×1080 : toutes les scènes. 2560×1440 : combat, boss, exploration, offre, recap. 1366×768 : combat, boss, village, offre, recap, vol. Glyphes de manette vus en 1440p et 768p.
Coût JS par image (onEvent + update, 1080p, dernière mesure) : 0,25 à 0,41 ms en moyenne, p95 de 0,4 à 0,6 ms, p99 jusqu'à 0,8 ms. S'y ajoutent 0 à 0,16 ms de style et de mise en page. Mise en page : 0 à 0,09 par image (changements de texte).
Machine saturée par les autres agents, avant les derniers réglages : jusqu'à 0,64 ms de moyenne sur la scène reel.
Corrigés pendant la mesure : un à-coup d'environ 100 ms (planche d'icônes redécodée en plein combat) et un de 17 ms (chiffres de recharge peints au premier usage).
Clavier réel (captures/hud/gestes.mjs) : 10 contrôles sur 10 (accepter une quête, Échap, fermer le bilan, se relever, redimensionner jeu figé).
Tests : 8 dans tests/hud.test.ts ; 72 sur 72 avec fenetres, ecrans et entrees. tsc : aucune erreur dans mes fichiers ; il en reste 7 dans src/labs/ecrans_portraits.ts (autre module).
Aucun fichier d'un autre module modifié, aucune commande git.

## API
import { creeHud } from 'src/ui/hud/index.ts' ; theme.css et hud.css sont chargés par les modules.

creeHud(racine: HTMLElement, { ouvre?: (quoi: 'marchand'|'forge'|'transmo'|'ecurie'|'failles', npc: string) => void, reglages?: Partial<Reglages> }): Hud

Hud est un ViewSystem. Ordre d'appel :
1. const hud = creeHud(document.body, { ouvre })
2. await hud.init({ camera, world, … }) : charge icônes et polices, prépare la carte
3. await hud.enter('monde', world, sim), ou hud.enter(donjon.id, donjonData, sim) à chaque changement d'espace
4. à chaque image, après la caméra : hud.onEvent(e, sim) pour chaque événement, puis hud.update(dt, sim, alpha). dt = 0 est admis en pause.

Autres membres :
- hud.modal() : vrai pendant un dialogue, le bilan ou l'écran de mort
- hud.visible(on) ; hud.parle(sim, npcId) ; hud.portrait(CanvasImageSource | null) ; hud.detruit()
- hud.reglages { chiffres, reticule, boussole, miniCarte, suivi, barresMonstres: 'toutes'|'combat'|'aucune', echelle 0.8 à 1.4 }, puis hud.applique() après tout changement
Le HUD s'inscrit lui-même dans registry.systems et ouvre le dialogue sur interact(kind 'pnj').

src/ui/widgets.ts :
- Texte : h, nombre, signe, duree, or
- Touches : touche(cmd), aide, commandes, brancheCommandes(partiel), utilise('clavier' | 'manette')
- Composants : panneau, bouton, barre(couleur, o).met(part, texte?, bouclier?), emplacement(item, o).met(…), onglets
- Bulles et objets : verdict, infobulle, montreBulle, cacheBulle, bulleObjet, NOM_STAT, valeurStat, typeObjet
- Navigation : ouvreCouche(el, { retour, premier, boutons }) renvoie la fonction de fermeture ; coucheOuverte(), bouge(dir), voisin(rects, i, dir)

src/ui/hud/calque.ts (déjà utilisé par panels/theatre.ts) : chargeIcones() est partagé et sans effet au deuxième appel. image(cle, taille) renvoie maintenant un ImageBitmap, ou null tant que l'icône n'est pas découpée : la redemander à l'image suivante.

Atelier : /lab.html?m=hud&scene=combat (paramètres live, pad, cls, niveau, echelle, fond). Outils : node captures/hud/photo.mjs scene:LxH:params, cout.mjs, pics.mjs, profil.mjs, tuiles.mjs, gestes.mjs.

## Faiblesses
- Jamais vu dans le jeu assemblé : les fonds de l'atelier sont des captures fixes du module rendu. Les barres et les chiffres ne tombent donc pas sur des corps visibles ; le calage au-dessus des vrais modèles reste à vérifier.
- Coût mesuré sans rendu 3D simultané, en 1080p seulement. Ni la composition des canvas par la carte graphique ni le 1440p n'ont été mesurés.
- La marge dépend de la charge : sur la machine saturée, la scène de combat réel a dépassé 0,6 ms de moyenne (0,64) lors d'une mesure antérieure aux derniers réglages.
- Tuiles de la mini-carte construites sur le fil principal pendant les temps libres : 5 ms en médiane, 10 ms au pire. En vol rapide, cela peut coûter une image de temps en temps ; un worker réglerait le problème.
- Les icônes hors des familles préchargées (affixe, classe, pnj, poi, rang, statut, ui) apparaissent avec un léger retard au premier affichage sur canvas.
- Le médaillon montre l'emblème de la classe tant que personne n'appelle hud.portrait().
- L'icône de rang « normal » de l'atlas est un crâne cornu : un simple loup paraît plus dangereux qu'il ne l'est.
- Widgets, dialogue, butin, niveau, mort et rupture n'ont été vus qu'en 1080p. L'échelle d'interface (0,8 à 1,4) n'a pas été passée en revue à toutes les tailles.
- La navigation à la manette dans les fenêtres n'a pas été essayée avec une vraie manette, seulement au clavier ; les glyphes, eux, sont vérifiés à l'écran.
- L'atelier n'apparaît pas dans tools/shot.mjs tant que le serveur commun garde son ancienne liste de src/lab.ts ; captures/hud/photo.mjs contourne ce point.

## Besoins
- Assemblage (main) : appeler init, enter, onEvent et update dans l'ordre indiqué, avec update après la caméra ; figer la simulation et passer les entrées en contexte 'menu' quand hud.modal() ou coucheOuverte() est vrai.
- Fenêtres (src/ui/panels) : brancher ouvre(quoi, npc) sur marchand, forge, transmogrification, écurie et failles ; appeler hud.visible(false) sous une fenêtre plein écran.
- Écrans (src/ui/screens/reglages.ts) : écrire dans hud.reglages puis appeler hud.applique().
- Héros ou portraits : fournir une image carrée du héros à hud.portrait(), et la renvoyer à chaque changement d'équipement ou d'apparence.
- Rendu (post.ts) : son effet « vie basse » s'ajoute à mon dégradé rouge sous 30 % de vie. Garder l'un des deux ou baisser l'intensité du sien.
- Icônes : une icône rang/normal plus neutre (écu ou médaillon simple) à la place du crâne cornu.
- Orchestrateur : redémarrer le serveur commun quand c'est possible, pour que lab.html voie les nouveaux ateliers.

## Crédits
- Aucun asset externe ajouté. Les matières de src/ui/hud/matieres/*.webp sont générées par src/ui/hud/outils/matieres.mjs.
- Polices déjà présentes dans le projet : Texturina et Alegreya Sans (Fontsource, licence OFL).
