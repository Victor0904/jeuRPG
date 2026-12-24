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


# Corrections, vague A

Les 11 points de la mission HUD sont en place et vus dans le vrai jeu. Le TypeScript existait déjà. Il manquait la feuille de style, le contrôle en jeu et plusieurs corrections, faites ici.

1. Colonne de droite : mini-carte, lieu, événement et suivi sont empilés sans se chevaucher. Le suivi est agrandi (19 px en 1080p) et aucun texte du HUD ne descend sous 16 px en 1080p.
2. Bannières : la file est vidée à `enter`, « Bois d'Ambrelune » s'affiche dès l'arrivée. Dialogue, bilan et écran de mort de l'ancien lieu sont aussi effacés.
3. Boss : le pourcentage de vie est au bout droit de la barre, hors des losanges.
4. Mort par chute : « Coup fatal : Chute », avec un conseil adapté.
5. Rang normal : un écu neutre remplace le crâne cornu.
6. Cinéma : ni réticule, ni invite, ni console. L'invite d'interaction se place à côté du héros.
7. Repère personnel sur boussole et mini-carte. Le fond de la mini-carte est peint dans un worker, y compris en version compilée. Les distances ne sont plus coupées au bord de la boussole.
8. Butin : `itemKey` partout dans le HUD, flèches de comparaison testées.
9. Événement du monde : panneau avec nom, consigne ou distance, temps restant, plus un repère.
10. Cases de sorts fermées : « Niv. 4 » en deux lignes lisibles.
11. Combat : critiques avec gerbe, dégâts groupés, Rupture avec fissures et éclats. Le compteur de coups est au bord droit, car il gênait les noms et les mots de combat.

Défauts trouvés en route et corrigés :
- Gel d'environ 200 ms au premier objet teinté ramassé : le travail est fait au chargement.
- Premier dialogue sans parchemin pendant près de 2 s : les matières sont chargées à l'avance.
- « Suivez l'exclamation sur la boussole » alors que rien n'y figurait : la quête principale proposée y est toujours, avec sa distance.
- Mots de combat, Rupture, compteur et piles de statuts étaient peints en plein combat (jusqu'à 29 ms) : ils sont préparés d'avance.

## Vérifié
Contrôle dans /index.html avec C:/Users/rescue123/Claude/Projects/jeuRPG/captures/hud/vrai.mjs, captures ouvertes et relues.

**Tailles vues**
- 1600×900 : ville, arrivée, quête, événement, PNJ.
- 1920×1080 : combat réel mené par le robot, boss Grolk, Rupture, butin, dialogue.
- 2560×1440 : quête et événement, chute, film du boss, boss, Rupture, combat.
- 1366×768 : une vue.

**Rectangles mesurés en 1080p** : mini-carte jusqu'à y = 248, lieu de 250 à 296, suivi à partir de 320. En 1440p : 331, 333 à 395, événement 427 à 560, suivi 592.

**Coût du HUD** (événements et mise à jour), 20 s de combat, version compilée, machine partagée donc chiffres indicatifs :
- 1440p, état final : 0,5 ms en moyenne, p95 0,7, p99 1,1, pire 11,8.
- 1080p, avant correction : pire image à 180 et 208 ms sur deux mesures.

**Mises en scène, pas du jeu naturel** : l'événement « Invasion » et la quête suivie ont été posés à la main dans la simulation. Les photos de critiques et de Rupture sur monstres ordinaires viennent d'événements simulés. La Rupture du boss a été remplie à 98 % puis déclenchée par un vrai coup.

**Tests** : tests/hud.test.ts, 11 sur 11 (3 ajoutés : cause de mort et flèches de comparaison ; aucun affaibli). `npx tsc --noEmit` : aucune erreur dans mes fichiers. Au dernier passage il en reste dans tests/ia-scenes.test.ts, qui n'est pas à moi.

**Planches** dans C:/Users/rescue123/Claude/Projects/jeuRPG/captures/hud/ : v2-colonne-900.jpg, v2-combat-boss-1080.jpg, v2-combat-1440.jpg, v2-boss-1440.jpg, v2-dialogue.jpg, v2-butin-1080.png, v2-chute-1440.png. Journal à jour : journal.md.

## Reste
- Chaque nouvelle icône d'armure teintée coûte encore 5 à 12 ms à sa première apparition : la cause est dans src/ui/icons.ts, hors de mes fichiers.
- Un vrai événement du monde (embuscade, caravane, météores, invasion) n'a pas été attendu en jeu : le panneau a été vu avec un événement posé à la main.
- Le réglage « taille de l'interface » de 0,8 à 1,4 n'a pas été revu dans le vrai jeu. À 0,8, les textes passent sous 16 px, par choix du joueur.
- En 1600×900 et 1366×768, le plancher est de 15 px : la règle des 16 px est tenue à partir de 1080p.
- La manette n'a jamais été essayée en vrai.
- « Esquive parfaite ! » peut se trouver sous le mot « Rupture » quand les deux arrivent au même instant. C'est rare et laissé tel quel.
- docs/modules/hud.md n'a pas été réécrit : il décrit encore la première vague. Nouveautés d'API : option et champ facultatif `cinema?: () => boolean` de creeHud ; `enter` efface maintenant tout ce qui parlait du lieu précédent.
- captures/ est ignoré par Git : vrai.mjs et le journal ne partiront pas avec un commit.

## Demandé aux autres
- icônes : src/ui/icons.ts, fonction teint(). Le premier appel décode une planche de 2048 px sur le fil principal (environ 200 ms), les suivants coûtent 5 à 12 ms (getImageData, toDataURL puis atob). J'ai contourné le premier dans hud.init avec iconStyle('item/cape_a|#7a6248,#c9963f'). Correction proposée, non testée : découper les familles neutre/ et teinte/ avec createImageBitmap depuis le Blob de l'atlas pendant loadIcons, puis produire l'image avec OffscreenCanvas.convertToBlob, en montrant l'icône sans teinte en attendant. Cela aiderait aussi l'ouverture du sac, qui en affiche beaucoup d'un coup.
- fenêtres : src/ui/panels/marchand.ts ligne 28, l'icône glissée ignore les teintes et les bijoux uniques. Remplacer `icone: l.item!.look.icon` par `icone: itemKey(l.item!)` et importer itemKey depuis '../icons' (ligne 5).
- assemblage : src/game.ts, `cinema: () => !!this.camera?.cinema` est maintenant passé à creeHud : rien à faire, à conserver.
- assemblage ou acteurs : portrait du médaillon (photographie dans src/game.ts). Avant la réécriture en cours, la tête nue apparaissait petite et basse, avec un tiers de vide au-dessus. Cadrer plus serré sur le visage.
- tests de l'IA : tests/ia-scenes.test.ts lignes 17 et 38, erreurs tsc au dernier passage (prédicat de type Actor contre Act, `a` peut-être undefined).
