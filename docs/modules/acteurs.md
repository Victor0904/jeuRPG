

# Corrections, vague A

Les 7 points du module « acteurs » sont traités, avec quelques petits défauts listés dans « reste ». Presque tout a été vérifié à l'image dans le vrai jeu.

1. Corps, tenues, armes et montures sont compilés et envoyés à la carte graphique avant d'entrer dans la scène (`ctx.prechauffe`). La fusion des tenues passe par `ctx.tache`.
2. Les boss jouent leur clip d'entrée à vitesse réelle. Avant le combat, ils tiennent la première pose de cette entrée : Fenrath tapi, Grolk pioche en main, Sylvain replié. Tissombre et Ignaroth attendent hors de vue au-dessus de l'arène, et Ignaroth se pose depuis le ciel. L'impact du geste est calé sur l'annonce au sol.
3. L'éclat de coup est local, bref et espacé ; il est plus faible sur les grandes créatures.
4. Vol d'Ignaroth (allures, lacet, roulis), disparition de Fenrath, ver sous le sable, tas d'os puis relève, chute de la chauve-souris et de la guêpe, signes « ? » et « ! », escorte habillée et chariot sont en place.
5. Cavalier : la robe ne s'ouvre plus en champignon au galop, la cape claque au lieu de se raidir et un liseré clair détache le héros de sa monture. À cheval, l'assise et les rênes en main ont été vérifiées.
6. La main gauche tient toutes les armes longues, héros et monstres. Le fondu caméra se mesure depuis la tête, et le maillage allégé du héros sert à partir de 30 m.
7. Armures :
   - Les traits noirs des bottes cuir_a homme sont supprimés à la source : 6 sommets avaient des poids invalides. L'outil d'emballage corrige maintenant ce cas.
   - L'épée au côté se couche sur la robe au lieu de la traverser.
   - La cape suit le relief du dos : omoplates, mantelet et plumes ne la percent plus.
   - Les mains restent hors des jupes larges au repos.
   - Gants tissu_b et avant-bras d'orque : aucun défaut visible sur six tenues d'orque.

Ajout non demandé : une lumière d'appoint, teintée par l'ambiance du lieu, rend lisibles les corps noirs dans les donjons (Ignaroth, Ossevain) et la nuit. Elle reste faible de jour.

## Vérifié
**Contrôles automatiques** : `tsc --noEmit` propre ; 193 tests verts (heros, humanoides, betes, boss_modeles, montures), dont 3 ajoutés dans tests/heros.test.ts : instant d'impact et entrée de boss, main gauche / tas d'os / bras écartés, poids de toutes les armures. La version compilée a été essayée (village puis Grolk) sans erreur, et son dossier supprimé.

**Mesures**
- Main gauche des armes longues : 0,09 m entre poignet et axe du manche, soit la paume dessus, sur 5 types d'armes en garde et en frappe. Sur le bâton, elle lâche en partie pendant la première attaque.
- Disparition de Fenrath : environ 0,45 s pour s'effacer, 0,3 à 0,5 s pour revenir (statut posé à la main).
- Système d'acteurs : médiane 0,3 ms par image avec 9 corps, 0,7 ms avec 16 en mêlée ; pointes isolées de 23 à 28 ms.
- Foulées (vitesse du pied posé) : loup en marche 1,09 m/s pour 1,05 dans la fiche, en course 3,88 pour 4,4 ; tréant, Sylvain et marche du dragon à moins de 5 %. Aucune fiche modifiée.
- Naissances de monstres et montures : 0 programme compilé en jeu. Sur machine calme, pires images de 14 à 18,5 ms (jusqu'à 35 ms avant). Les deux dernières mesures ne permettent pas de conclure : la machine était chargée et le témoin sans naissance montait lui-même à 95 puis 535 ms.

**Captures** dans C:/Users/rescue123/Claude/Projects/jeuRPG/captures/acteurs/ :
- entrees_boss.jpg : 5 boss, de l'attente au combat
- eclat_ignaroth.jpg
- cavalier_dragon.jpg : sol, vol et vol rapide, 4 angles ; prise avant la dernière baisse du liseré et le réglage de la cape
- armes_longues.jpg
- tenues_course.jpg : 12 tenues femme en course

Les 12 tenues homme ont aussi été revues en course, et 9 tenues de dos à l'arrêt. Détail dans journal.md.

**Non vérifié en jeu** : la coïncidence exacte entre geste et dégâts n'est couverte que par un test unitaire. L'avertissement WebGL « Mismatch between texture format and sampler type », vu plus tôt dans la session, n'est jamais réapparu et son origine reste inconnue.

## Reste
- Remesurer les à-coups de naissance sur machine calme : `node tools/shot.mjs /index.html --steps captures/acteurs/tmp/accoups2.mjs`.
- Origine inconnue de l'avertissement WebGL « Mismatch between texture format and sampler type », vu au début de la session et non reproduit depuis.
- Petits défauts d'armure : un bout de sacoche visible dans la cape de cuir_a homme, la poche de ceinture de plaques_a qui dépasse dans la jupe de mailles, quelques points clairs au bord gauche de la cape sur tissu_c femme.
- Bâton : la main gauche lâche en partie le manche pendant la première attaque, car le clip l'en éloigne trop.
- Mesurer en jeu l'écart entre l'impact du geste et les dégâts.
- Revoir à l'image le cavalier sur le dragon après la baisse du liseré (0,5 à 0,32) et le nouveau réglage de la cape.

## Demandé aux autres
- chevaux : public/assets/montures/catalogue.json, allure « course » des cheval_*. Le pied posé va à 4,77 m/s alors que la fiche annonce 11,5 : les sabots glissent au galop. Allonger la foulée d'appui du clip, ou ajouter un petit galop vers 7 m/s entre « trot » (4) et « course » (11,5). La marche est mesurée à 1,13 pour 1,35 dans la fiche.
- effets (vfx) : le ver plongé (statut `m_enfoui`) n'est plus dessiné. Un sillon de sable qui suit `a.pos` tant que ce statut est présent, et une gerbe à la sortie, aideraient à lire sa position.
- jeu : src/game.ts, `devance` (l. 269-275), facultatif. `modeles.charge(d.model, d.tint)` ne charge que le modèle. Pour préparer aussi le corps complet, il faudrait une petite méthode publique dans src/view/actors/index.ts qui appelle `corpsDe` puis `rendre`, `corpsDe` étant privé. Je peux l'ajouter si vous le voulez.
