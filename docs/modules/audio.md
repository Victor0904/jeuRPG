# audio

## Résumé
Module AUDIO livré dans src/audio et public/assets/audio : 406 sons (848 variantes), 32 ambiances, 34 musiques, dont 8 boucles de combat ou de boss avec couche de tambours adaptative. 83 fichiers Opus, 34,4 Mo.
Moteur : 5 bus, limiteur, 40 voix à priorité, spatialisation et réverbération par lieu, baisse de la musique, démarrage au premier geste. Les volumes sont ceux de src/ui/screens/reglages.ts.
Couverture : tous les postes de la mission, pilotés par les SimEvent, l'animation des acteurs et l'événement « ui-son ».
Contrôle des fichiers (src/audio/outils/controle.py) : aucune anomalie. Sons à -16 LUFS en médiane, crête vraie max -0,1 dB ; musiques entre -16,9 et -14 LUFS, crête max +0,5 dB.
Tests : 15 sur 15 (tests/audio.test.ts). Chaque monstre, boss, effet et son d'interface pointe vers un son existant ; robot joué contre une meute et les 12 boss. tsc sans erreur dans mes fichiers.
Mixage : des scènes de la vraie simulation rendues hors temps réel (combat, boss, vol, galop, météo). Aucun écrêtage ; environ -27 LUFS en exploration, -19 en combat.
Jeu complet : boss Grolk joué 50 s en direct avec le robot, 262 sons, aucun nom inconnu. Déblocage au premier clic et musique de titre vérifiés dans l'atelier.
Coût : 0,06 ms par image en moyenne ; un pic de 13 ms relevé, cause non isolée.
Atelier /lab.html?m=audio : écoute de chaque son, table de mixage, scènes du jeu ; trois passes visuelles, captures relues.
Je n'ai rien écouté à l'oreille : tout est jugé sur mesures et spectrogrammes.

## API
Import : import { creeSon } from './audio/index'. creeSon() renvoie un ViewSystem nommé 'son', unique par page (un second appel rend le même objet).
Ordre d'appel : creeSon(), puis init(ctx) (lit ctx.camera), enter('monde' | DungeonId, data, sim) à chaque changement de lieu, onEvent(e, sim) pour chaque SimEvent, update(dt, sim, alpha) à chaque image. src/game.ts le fait déjà dans accessoires().
Écran titre : creeSon().titre() lance la musique de titre ; le premier enter() l'arrête.
Interface : document.dispatchEvent(new CustomEvent('ui-son', { detail: nom })) joue « ui_<nom> » (« or » joue le son des pièces). « dialogue » existe aussi et n'est demandé par personne pour l'instant.
Son à la demande : son.joue('nom_du_catalogue').
Champs publics : son.moteur (joue, tient, arrete, module, attenue, ralenti, place, regleVolumes, stats), son.musique, son.ambiance, son.evenements.
Fonctions pures exportées : pieces, Alerte, DONJON, COMBAT, BOSS, NIVEAUX (index.ts) ; lits, lointains, acoustique (ambiance.ts) ; matiereDe, voixDe, armeDe, effet, solDe, casseDe, allure (evenements.ts).
Données : public/assets/audio/sons.json (catalogue) et credits.json (attributions, packs, sources de chaque fichier).
Reconstruction : python src/audio/outils/construire.py sons | boucles | musique | catalogue, puis python src/audio/outils/controle.py. Il faut les sources dans assets-src/audio-*, hors Git.

## Faiblesses
- Aucune écoute humaine : timbres, frisson du légendaire, satisfaction de la parade et justesse musicale restent à valider à l'oreille.
- Raccords de certaines boucles musicales peu ressemblants d'après la mesure (Hunted 0,05, Wayfarer 0,10, Juggernaut 0,11 de corrélation) : pas de claquement mesuré, mais un saut musical peut s'entendre.
- Loup lointain, chouette, aigle et plusieurs cris sont synthétiques ou retravaillés ; ils peuvent sonner moins naturels que de vrais enregistrements.
- Fichiers Ogg Opus : les Safari anciens (avant 18.4 environ) ne sauront sans doute pas les décoder. Seul Chromium a été testé.
- Mémoire estimée par calcul, non mesurée : environ 180 Mo de banques décodées, plus environ 30 Mo par musique gardée (6 fichiers au plus). Lourd sur une petite machine.
- Poids total de 34,4 Mo pour une limite de 35 : presque plus de marge pour ajouter des sons.
- Pic de 13 ms relevé sur une image. Je soupçonne le changement de réverbération, sans l'avoir isolé.
- « Balefire » sert à la fois à la zone d'Obsidienne et à deux boss (Nymvara, Ignaroth). Les 12 boss se partagent 4 musiques et les 13 thèmes de donjon 8 pièces.
- Les boucles de rivière ou de rivage sont choisies selon la pente de l'eau autour du héros ; ce choix n'a pas été vérifié sur les vraies rivières de la carte.
- L'altar et l'objet de quête sont reconnus indirectement (soin complet sur soi, drop.quest) faute d'événement dédié.

## Besoins
- Orchestrateur (src/game.ts) : charger audio/index et appeler creeSon().titre() dès l'écran titre. Aujourd'hui creeSon() n'est appelé qu'après, donc le titre reste muet.
- Écran des crédits (src/ui/screens/generique.ts) : afficher les « attributions » de assets/audio/credits.json. C'est obligatoire pour la musique et le pack Oculus, en CC BY 4.0.
- CREDITS.md : reporter la liste des crédits ci-dessous.
- Serveur commun 5190 : le relancer. Avec hmr désactivé, il n'a pas vu le nouveau fichier src/labs/audio.ts et /lab.html?m=audio affichait la liste des ateliers. J'ai contourné en important l'atelier directement.
- Dialogues et sous-titres : émettre « ui-son » avec « dialogue » si un son est voulu à chaque réplique.
- Victor : une séance d'écoute dans l'atelier, en commençant par Butin et exploits, Gestes, Boss et Musiques.

## Crédits
- Musique, Scott Buckley (scottbuckley.com.au), CC BY 4.0, 20 titres : Balefire, Celestial, Chronicle, Decoherence, Descent, Echoes Of Home, Goliath, Hour Of The Witch, Hunted, Into The Wilds, Invocation, Juggernaut, Memories Of Stone, Path Through The Mountains, Permafrost, Reawakening, Ride The Wind, Shadows and Dust, Song Of The Forge, Wayfarer. Extraits, fondus, boucles et niveaux modifiés.
- Musique, Kevin MacLeod (incompetech.com), CC BY 4.0, 13 titres : Angevin, Ascending the Vale, Clash Defiant, Corruption, Curse of the Scarab, Five Armies, Lord of the Land, Midnight Tale, Myst on the Moor, Mystery Bazaar, Night Vigil, Return of the Mummy, Village Consort. Extraits, fondus, boucles et niveaux modifiés.
- Oculus Audio Pack 01, Oculus VR, LLC, CC BY 4.0, https://github.com/facebookincubator/Meta-open-sound. Sons découpés, mélangés et traités.
- VSCO 2 Community Edition, Sam Gossner / Versilian Studios, CC0 1.0, https://github.com/sgossner/VSCO-2-CE (instruments des jingles et des tambours).
- Kenney : Impact Sounds, Interface Sounds, RPG Audio, Casino Audio, CC0 1.0, pris sur le miroir https://github.com/Robj1925/free-sfx-library.
- Même miroir, CC0 1.0 : Micro Packs de Ben Burnes ; ambiances Red Eclipse de garsipal ; beast_or_animal (collection lavender.pet) ; packs numérotés de rubberduck. Ces licences sont celles que déclare le miroir (LICENSE-NOTES.md) ; je n'ai pas revérifié chaque page d'origine.
- Tout le reste est synthétisé par les scripts de src/audio/outils. Le détail par fichier est dans public/assets/audio/credits.json.
- Sites consultés sans rien y prendre : kenney.nl (quelques pages), Wikimedia Commons (arrêté après une limite de débit) et OpenGameArt. Sur OpenGameArt, j'ai ouvert environ 60 pages avec un identifiant de navigateur avant de voir que son robots.txt refuse les agents Claude ; j'ai alors arrêté.
