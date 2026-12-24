# icones

## Résumé
Module ICÔNES livré : 1218 clés (1133 images peintes) dans 5 atlas de 2048 px, 4,2 Mo, dans C:/Users/rescue123/Claude/Projects/jeuRPG/public/assets/icones.
Couverture : les 967 clés demandées aujourd'hui par les données et le code (dont HUD et panneaux en cours d'écriture) ont toutes une icône choisie à la main.
Sorts, talents, statuts : 494 symboles game-icons repeints (relief, matières, lumière d'école, touche de pinceau). Dans une même classe, aucune image en double (testé).
Objets : armes, armures et capes rendues depuis les modèles du jeu ; 31 objets modelés par moi (anneaux, colliers, bijoux, 12 bijoux uniques, potions, tourte, 6 minerais, or, œuf). Les armures et capes prennent les couleurs de look.tint.
Interface : menus, stats, carte, météo, rangs, emplacements vides, écoles, classes, races, zones, affixes ; 19 boutons PS5, 14 touches et souris, capuchon étirable pour les autres touches ; logo.webp (1400×790, fond transparent).
Vérifié : 4 tests Vitest verts (tests/icones.test.ts), tsc sans erreur dans mes fichiers, planches à 54 px capturées dans Chromium et relues après chaque passe (captures/icones/p_*.png).
Bugs trouvés grâce au navigateur et corrigés : boutons carrés sans largeur, teintes jamais appliquées, boucliers rendus avec des textures périmées.
Pas testé dans le jeu assemblé, qui n'existe pas encore. Aucun fichier d'un autre module modifié.

## API
Fichier : C:/Users/rescue123/Claude/Projects/jeuRPG/src/ui/icons.ts

ORDRE : `await loadIcons()` pendant l'écran de chargement, puis tout le reste. icon() et setIcon() appelés avant sont mis en attente ; iconHtml, iconStyle, hasIcon et itemKey exigent que le chargement soit fini.

- loadIcons(): Promise<void>
- icon(cle, ecole?): HTMLElement — span.icone, 54 px par défaut, taille libre en CSS
- setIcon(el, cle, ecole?): el — sans effet si l'icône est déjà la bonne, appelable à chaque image
- iconHtml(cle, ecole?, classe?): string ; iconStyle(cle, ecole?): string ; hasIcon(cle): boolean
- itemKey(item): string — À UTILISER POUR TOUT ÉQUIPEMENT : icon(itemKey(it)). Donne l'image du bijou unique, ou le modèle aux couleurs de look.tint. Avec it.look.icon seul, l'armure garde ses couleurs par défaut.
- padGlyph(bouton) : croix rond carre triangle l1 r1 l2 r2 l3 r3 haut bas gauche droite dpad stick_g stick_d pave options
- keyGlyph(event.code ou 'Mouse0'..'Mouse4', lettre?) : dessin, ou <kbd class="touche"> avec la lettre
Clé absente → icône d'école (physique par défaut), jamais d'erreur.

CLÉS, tableaux peints : item/<model>, item/pw_<pouvoir>, item/{or,bourse,oeuf_dragon,minerai_cuivre|ambre|vase|soleil|givre|obsidienne}, sort/, talent/, statut/, ecole/, classe/, race/, zone/, affixe/, ui/{roulade,dash,saut,monture,cheval,dragon,interagir,leger,lourd,aleatoire}.
CLÉS, fond transparent : ui/{sac,personnage,talents,grimoire,quetes,codex,carte,options,or,vie,mort,coche,croix,mieux,pire,cadenas,exclamation,joueur…}, stat/<StatKey ou degats>, vide/<Slot, potion ou sort>, meteo/<temps ou nuit>, poi/<PoiKind>, pnj/<rôle>, rang/<Rank>. Liste complète : tools/icones/recettes.py.
LOGO : assets/icones/logo.webp. CRÉDITS : assets/icones/credits.json (auteur → symboles).

RELANCER À LA FIN, depuis la racine du projet :
1. blender -b --factory-startup -P tools/icones/rendu3d.py -- armes   (puis armures, puis objets ; ne refait que ce qui a changé ; filtre possible, ex. armures 'cuir_*')
2. python tools/icones/fabrique.py   (repeint le nécessaire ; compose d'office et signale les clés sans recette ; s'arrête si un rendu 3D manque)
3. npx vitest run tests/icones.test.ts
Planches : lab.html?m=icones&f=sort,talent | objets | touches | logo

## Faiblesses
- Les icônes d'armes et d'armures sont une photo des modèles à 4 h 05 environ. Les agents armes et heros les modifiaient encore : sans relance de rendu3d.py puis fabrique.py à la fin, certaines ne correspondront plus.
- assets-src est ignoré par Git : les SVG game-icons, les deux polices, les rendus 3D et le cache ne sont que sur cette machine. Le jeu marche sans, mais refabriquer les atlas ailleurs demande de les retélécharger et de tout refaire en rendu.
- fabrique.py prend 70 à 107 s sur la machine chargée, même avec le cache : un peu plus que la minute conseillée.
- Les armes ne sont pas teintées par look.tint : elles sont marquées non teintables au catalogue. Certaines armures gardent aussi leur couleur d'origine, par exemple le gant tissu_b reste bleu dans l'ensemble Cénacle des cendres, car sa texture n'a pas de zone à teindre.
- Encore moins lisibles à 54 px : arcs simples (très fins), roulade, Cri de l'ost, Pluie de tisons (chargée), tenues de torse (bras écartés, petites dans le cadre).
- vendre et acheter se ressemblent (cartes et flèches) : toujours les accompagner d'un texte.
- Les attaques proches de plusieurs monstres partagent une image (morsures, gelées, toiles). C'est voulu, mais visible dans un codex complet.
- Le masque de teinte est à 64 px : léger flou possible à la limite de deux couleurs si une armure est affichée en très grand.
- Une erreur 404 apparaît dans la console lors des captures avec tools/shot.mjs. Je n'en ai pas identifié l'adresse (sans doute favicon.ico) ; toutes les icônes s'affichent.

## Besoins
- assemblage / ecrans : attendre loadIcons() pendant l'écran de chargement, avant tout appel à itemKey ou iconHtml.
- hud, fenetres, ecrans : passer par itemKey(objet) pour tout équipement (butin, comparaison, transmogrification), pas par look.icon seul. src/ui/panels/commun.ts le fait déjà ligne 38 ; un autre appel des panneaux utilise icon(x.look.icon) et affichera les couleurs par défaut.
- hud : charger la police Alegreya Sans dans theme.css ; les touches à lettre (kbd.touche) l'utilisent et retombent sinon sur la police système.
- ecrans : afficher les crédits à partir de assets/icones/credits.json, la mention des auteurs étant obligatoire (CC BY 3.0).
- armes et heros : prévenir quand les modèles et textures sont définitifs, pour relancer les rendus d'icônes.
- orchestrateur : relancer les trois commandes de l'api en toute fin de projet, reporter les crédits dans CREDITS.md et décider s'il faut conserver assets-src/game-icons hors de Git.

## Crédits
- Symboles game-icons.net (https://github.com/game-icons/icons), licence CC BY 3.0, modifiés (repeints). Mention demandée : « Icons made by {auteur} ». 494 symboles utilisés, liste exacte par auteur dans public/assets/icones/credits.json.
- Auteurs game-icons utilisés : Lorc (321 symboles), Delapouite (129), Skoll (19), DarkZaitzev (6), sbed (5), Carl Olsen (3), Caro Asercion (3), Cathelineau (2), Lucas (lucasms, 2), HeavenlyDog (1), Irongamer (1), Willdabeast (1), « various artists » (1). Décompte relevé à l'avant-dernière fabrication ; credits.json fait foi.
- Police Texturina (Google Fonts, dépôt google/fonts), licence SIL OFL 1.1 : lettres du logo, incorporées en image. Fichier et licence dans assets-src/polices-icones.
- Police Alegreya Sans ExtraBold (Google Fonts, dépôt google/fonts), licence SIL OFL 1.1 : textes L1, R1, L2… des boutons, incorporés en image. Fichier et licence dans assets-src/polices-icones.
- Créations originales du module, sans source externe : modèles de tools/icones/objets.py, SVG de tools/icones/symboles, peintre d'icônes, composition du logo (l'épée du logo est le modèle epee2m_2 du module armes).
