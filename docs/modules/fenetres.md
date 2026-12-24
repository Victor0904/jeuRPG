# fenetres

## Résumé
Les 9 fenêtres sont livrées dans src/ui/panels : personnage et sac, talents, grimoire, marchand, forge, transmogrification, écurie, autel de voyage, donjons et Faille.
Le héros, les 12 boss et les montures tournent en 3D sur un socle. Changer d'équipement change l'apparence en direct. Sans 3D, un portrait peint les remplace.
Vérifié par scénarios Playwright avec le vrai noyau et le vrai monde. À la souris et au clavier : clic droit pour équiper, glisser-déposer d'un collier, vente du rebut (22 objets → 13), refus de vendre un objet verrouillé, tri, talent ajouté et réinitialisation, sort placé avec la touche 2, forge +8 → +9, transmogrification payée, monture achetée, voyage, entrée en donjon.
Vérifié avec une fausse manette simulée : parcours des fenêtres, vente, verrou, onglets, achat, amélioration, voyage.
Tests : tests/fenetres.test.ts 12/12 ; tsc sans erreur dans mes fichiers. La suite complète compte 65 échecs dans 3 fichiers d'autres modules (armes, entrees-tmp, entrees_camera).
Ouverture : 3 à 98 ms sur les dernières mesures. Le marchand a dépassé 100 ms deux fois (101 et 117 ms) sur des mesures antérieures, machine partagée.
Aucune fenêtre ne déborde en 1366×768 ni en 1920×1080, d'après les captures relues et un contrôle automatique. Les signalements restants de ce contrôle sont de petits dépassements internes (8 à 45 px).
Captures dans C:/Users/rescue123/Claude/Projects/jeuRPG/captures/fenetres (dossier ignoré par git, scripts compris) ; plusieurs passes visuelles faites.

## API
import { creeFenetres } from 'src/ui/panels/index' (charge aussi panels.css et les ordres du sac).

const f = creeFenetres({ racine: document.body, sim, acteurs, ouverte?, fermee? });
- acteurs : l'ActorsSystem après son init(ctx). Sans lui, portraits peints.
- await f.pret : pendant l'écran de chargement (icônes, compilation du héros).
- f.image(dt) : à chaque image. f.evenement(e) : pour chaque événement de la simulation.
- f.bascule('personnage' | 'talents' | 'grimoire') : touches d'ouverture. f.ouvre(nom, { id?, pnj? }), f.ferme(), f.ouverte (nom ou null), f.dispose().
- f.pour(sim.interaction()) : à appeler sur « interagir ». Vrai = ne pas envoyer « interagir » au noyau (entrée de donjon). Pour un autel du monde ouvert, la fenêtre s'ouvre mais la réponse est faux : le noyau doit recevoir « interagir » pour soigner et retenir l'autel.
- f.service(role, npcId) : à passer au HUD, creeHud(racine, { ouvre: f.service }). Le dialogue du PNJ reste premier, donc les quêtes ne sont pas masquées.
- Tant que f.ouverte n'est pas null, le jeu doit ignorer ses commandes (coucheOuverte() de widgets.ts).

Sons : document.addEventListener('ui-son', e => e.detail) ; liste dans le type Son (src/ui/panels/commun.ts).
Ajouts à src/sim/types.ts : Item.verrou?, commandes verrouiller { uid }, ranger { uids }, monture_prend { look }, traitées dans src/ui/panels/ordres.ts.
Atelier : /lab.html?m=fenetres&f=forge&cls=magicien&niv=30&race=elfe&sexe=f&id=crypte&plat=1. Scripts : node captures/fenetres/cap.mjs "cls=guerrier" 1366x768 captures/fenetres/toutes.mjs (aussi gestes.mjs et manette.mjs).

## Faiblesses
- Rien n'est encore vérifié dans le jeu assemblé : seulement dans l'atelier, avec le vrai noyau et le vrai monde.
- La manette est simulée. Aucune manette réelle ni aucun autre navigateur que Chromium n'a été essayé.
- J'ai décidé seul comment on obtient 6 des 8 montures : cheval blanc 1100 or ou niveau 12, cheval noir 4500 or ou niveau 18, les quatre autres sur un boss héroïque. À valider (MONTURES dans src/ui/panels/ordres.ts).
- Seules 4 des 8 classes ont été vues en capture : guerrier, magicien, démoniste, forgerune.
- La première apparition d'un dragon cause encore un à-coup d'environ 240 ms, sans doute au chargement du modèle. Les autres à-coups sont passés de 400 ms à moins de 120 ms environ.
- Les infobulles de comparaison couvrent une partie du sac ou de l'étal pendant le survol.
- À partir de 1590×890, la fenêtre est agrandie de 12 à 18 % avec la propriété CSS zoom. L'image 3D y est donc légèrement moins nette.
- La forge n'a pas d'échec possible, comme dans le noyau : le suspense vient seulement de l'animation et du son.
- La garde-robe paraît vide quand peu d'apparences sont débloquées.

## Besoins
- Assemblage : brancher f.pret, f.image, f.evenement, f.pour et f.service, et les touches d'ouverture sur f.bascule.
- Assemblage : recharger la liste des ateliers sur le serveur 5190. À ma dernière vérification, /lab.html?m=fenetres n'y figurait pas ; je suis passé par captures/fenetres/cap.mjs.
- Audio : écouter l'événement ui-son sur document et fournir un son pour chaque nom du type Son.
- Butin : junk() et la commande vendre_rebut du noyau doivent ignorer les objets avec verrou. Ma fenêtre les écarte déjà, mais pas le noyau appelé directement.
- HUD : dans widgets.ts, Case.met et bulleObjet devraient utiliser itemKey(objet) pour les couleurs, et .case-fleche s'étire sur toute l'icône. Je corrige les deux dans mes fenêtres seulement.
- Héros : garder stables les membres publics de Vitrine (scene, cam, corps, yaw, zoom, montre, joue, rend). J'y présente boss et montures par un adaptateur ; accepter un type Body dans corps serait plus propre.
- Équipement : la console signale une texture introuvable, baton_n.webp, avec un démoniste.

## Crédits
- Aucun asset externe ajouté : le module réutilise les icônes, matières, modèles et polices déjà présents dans le projet.
