# butin

## Résumé
Module butin et progression livré : objets, pouvoirs, butin, inventaire, forge, transmogrification, marchand, niveaux, sauvegarde, quêtes. SAUF : 10 des 40 pouvoirs sont muets en jeu réel tant que le noyau n'émet pas 'lance' (premier besoin).
Contenu : 40 pouvoirs dont 7 reliques, 12 ensembles à 2 et 4 pièces, 33 quêtes principales en 6 chapitres, 43 secondaires (cheval niveau 4, œuf niveau 16), 16 donneurs.
Vérifié : 71 tests Vitest verts (4 fichiers tests/butin*.test.ts), tsc sans erreur dans mes fichiers. Suite complète : 258 sur 260, les 2 échecs sont dans tests/monde.test.ts (module monde).
Taux : 100 000 tirages pour normal, élite et coffre, 25 000 pour les autres sources, comparés aux pourcentages du Codex. Garantie de pouvoir vérifiée (160 objets).
Pouvoirs : même combat à graine fixe avec et sans chaque effet ; les 40 pouvoirs et les 12 bonus de 4 pièces changent le combat, mais l'événement 'lance' est simulé par le test.
Quêtes : les 76 jouées de l'acceptation à la récompense dans la vraie simulation, sur terrain plat, héros invulnérable et téléporté, ennemis tués d'office, avec les lieux et apparitions de monde.json.
Sauvegarde : aller-retour identique, fichier tronqué ou modifié refusé, copie de secours, migration depuis la version 0, 3 emplacements, export et import.
Défauts trouvés et corrigés : objets perdus au changement de lieu, voyage rapide qui terminait une escorte, quête p2_soeurs sans cultistes dans le monde, joueur complet jusqu'à 8 niveaux trop haut (6 maintenant).
Non vérifié : rien n'a été vu à l'écran ni joué à la main, aucune capture.

## API
Les systèmes s'enregistrent seuls : src/sim/index.ts importe déjà ./inventory, ./loot, ./quests, ./shop, ./progress. Importer src/sim/index avant tout.

NOUVELLE PARTIE (src/sim/progress.ts) : newState({ name, cls, race, sex, look }, seed?) -> PlayerState ; START ; xpPart(st) de 0 à 1 ; gainXp(sim, n) ; killXp ; gapFactor.

SAUVEGARDE (src/sim/save.ts) : appeler sim.serialize() PUIS saveSlot(1|2|3, sim.state) -> { ok, why? }. loadSlot(n) -> { ok: true, state, saved, rescued? } | { ok: false, why } ; listSlots() -> SlotInfo[] ; deleteSlot(n) ; exportFile(st) ; importFile(blob) -> Promise<Loaded> ; pack / unpack. Pour changer le format : VERSION + une fonction dans MIGRATIONS.

INVENTAIRE (src/sim/inventory.ts), lecture : compare(st, item, slot?) -> { slot, current, also, stats, degats, survie } ; canEquip ; targetSlot ; itemStats ; gearStats ; gearEffects ; activeSets ; heroIndex ; upgradeCost(item) ; looksFor(st, slot) ; transmoCost ; visibleLook(st, slot), à utiliser par la vue pour habiller le héros ; itemLine ; setOf ; bagFree ; junk. Actions par sim.cmd : equiper, desequiper, vendre, vendre_rebut, acheter, ameliorer, transmo, consommer { id }.

MARCHAND (src/sim/shop.ts) : shopOf(sim) à l'ouverture de l'écran (renouvelle toutes les 720 s) ; SHOP_ODDS.

BUTIN (src/sim/loot.ts) : makeItem(rand, { cls, ilvl, rarity, slot?, kind?, power?, set? }) ; rollLoot(rand, source, { state, level, family?, luck?, heroic?, boss? }) ; dropAt ; spill ; take.
CODEX (src/data/loot.ts) : LOOT, SOURCE_LABEL, odds(ligne, chance, malchance), PITY_FROM, PITY_MAX, HEROIC_UPGRADE. Aussi POWERS (src/data/powers.ts), SETS (src/data/items.ts), CONSUMABLES (src/data/consumables.ts).

QUÊTES (src/sim/quests.ts) : à l'ouverture d'un dialogue, talkTo(sim, npc) -> { npc, ready, talk, offers, active, later } (valide les objectifs « parler ») ; questsFor = même lecture sans effet ; npcMark(sim, npc) -> 'principale' | 'offre' | 'rendre' | 'parler' | 'attente' | null ; questLines(sim, id) ; questMarkers(sim) -> { quest, kind, main, x, z, r, label }[] ; rewardOf(st, q) ; timeLeft(st, id) ; nextMain(st). Commandes : quete_accepte { id }, quete_rend { id, choice }, quete_abandon { id }, quete_suit { id | null }, à 9 m du personnage pour accepter et rendre. Données : QUESTS, MAIN_CHAIN, CHAPTERS (src/data/quests.ts), PNJ_QUETES (src/data/pnj.quetes.ts, importé par src/world/settlements.ts : ne pas supprimer).

Ajouts facultatifs aux contrats : Item.set, Drop.quest, PlayerState.shop, SimEvent 'lance', Command 'consommer', SimApi.drops, registry.statuses.

## Faiblesses
- 10 pouvoirs sur 40 n'ont aucun effet mesurable en jeu réel sans l'événement 'lance' : aubepine, serment_brise, glas, racine, meche, poigne, veilleur, sablier, cendrier, enclume. Mesuré en retirant la simulation de cet événement du test ; tests/butin.test.ts reste donc vert même si le noyau ne l'ajoute pas.
- Le test des pouvoirs prouve que chaque effet change le combat, pas qu'il est équilibré ni conforme au mot près à sa description. Aucun réglage de puissance entre les 40 n'a été fait.
- Le parcours automatique des 76 quêtes triche volontairement : terrain plat, héros invulnérable, téléportation, ennemis tués d'office, parades et esquives émises à la main. Il valide la logique, ni la difficulté ni les trajets (relief, eau, murs, chemin réel des escortes).
- Rythme d'expérience estimé par un modèle (6, 12 ou 20 monstres croisés par quête, donjons nettoyés à 85 %), pas par des parties réelles. Un joueur qui fait tout garde jusqu'à 6 niveaux d'avance et atteint 30 au début du chapitre 6. Un joueur qui ne suit que l'histoire peut manquer d'un niveau et devoir faire une quête secondaire.
- Taux : seules les sources normal, élite et coffre ont 100 000 tirages, les autres 25 000.
- Une seule escorte et une seule défense par vagues à la fois ; le compagnon réutilise le modèle du caravanier tant que la vue ne lit pas son apparence.
- Les quêtes de chasse dépendent des apparitions tirées par tools/monde/cuire.ts. Une nouvelle cuisson peut vider une zone, comme c'est arrivé aux cultistes : relancer tests/butin-quetes.test.ts après chaque cuisson.
- Modèles : les 50 armes du catalogue correspondent dans les deux sens. Le catalogue des armures était encore vide : armures, capes, boucliers, orbes, livres et bijoux suivent les clés d'ARCHITECTURE.md sans avoir pu être vérifiés.

## Besoins
- NOYAU, prioritaire : dans launch() de src/sim/combat.ts, ajouter s.emit({ t: 'lance', id: a.id, ability: ab.id, yaw: a.yaw, target: aim.targetId ?? 0 }). Sans cette ligne, 10 pouvoirs sont muets, et src/sim/specials.ts (classes) écoute aussi cet événement. Je n'ai pas modifié combat.ts, qui n'est pas à moi.
- NOYAU, à regarder : dans src/sim/mounts.ts, mount('cheval') pendant un vol en dragon n'est pas refusé (le contrôle « pied à terre » ne vaut que sans monture). Lu dans le code, non testé.
- INTERFACE : appeler talkTo(sim, id) à l'ouverture d'un dialogue, shopOf(sim) à l'ouverture du marchand, sim.serialize() avant saveSlot, et afficher questMarkers et npcMark. Montrer loaded.why si le chargement échoue et prévenir si rescued est vrai.
- VUE : pour l'acteur defId 'escorte', utiliser a.ai.npc.look ; habiller le héros avec visibleLook(st, slot), en gérant look.tint et look.glow.
- ÉQUIPEMENT : remplir catalogue.armures.json avec <armure>_<a|b|c>_<emplacement>, cape_a à cape_c, bouclier_1 à 4, orbe_1 à 3, livre_1 à 3. Les cous, anneaux et bijoux (cou_1 à 3, anneau_1 à 3, bijou_1 à 3) n'ont besoin que d'une icône.
- ICÔNES : item/<modèle> et item/<id de consommable>, plus ui/tablette, ui/plaque, ui/cloche, ui/champignon, ui/coffret, ui/quete pour les objets de quête.
- MONDE : garder les 16 personnages de PNJ_QUETES placés (une quête dont le donneur manque reste invisible) et relancer tests/butin-quetes.test.ts après chaque cuisson. Au dernier passage, 2 tests de tests/monde.test.ts échouaient (position de Gontran, un caillou mal placé).
- SON et INTERFACE : traiter à part les objets au sol portant drop.quest, pour ne pas jouer l'annonce d'un vrai butin.

## Crédits

