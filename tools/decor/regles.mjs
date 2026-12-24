// Règles du décor : couches de texture, collisions, balancement au vent, et dimensions des créations « perso/ ».

/** perso/<nom> : [taille x, y, z (m), collision, balancement]. Les modèles Blender (tools/decor/perso.py) respectent ces dimensions.
 *  Collision : c rayon hauteur | b demi-x demi-z hauteur | rien. */
export const PERSO = {
  // lieux
  autel_teleport: [6, 4.6, 6, 'c 1.1 1.4'], portail_failles: [11, 10.5, 5, 'b 5 1.2 9'],
  entree_mine: [15, 9, 11, 'b 6.5 3.6 8'], porte_crypte: [9, 7, 8, 'b 4 3 6.5'], entree_racines: [16, 11, 10, 'b 7 3.5 9'],
  entree_temple: [15, 10, 9, 'b 7 3.5 9'], entree_tombeau: [16, 12, 9, 'b 7.5 3.5 11'], entree_glace: [15, 13, 9, 'b 7 3.5 12'], entree_obsidienne: [16, 13, 9, 'b 7.5 3.5 12'],
  arche_elfique: [8, 10, 2.4], grand_arbre: [46, 48, 46, 'c 4.2 30', 'feuilles'],
  // os
  os_crane: [6, 4.2, 9, 'b 2.6 4 4'], os_cotes: [11, 8, 13], os_colonne: [3, 2.6, 16, 'b 1 7.5 2.2'], os_defense: [5, 7, 2, 'c 0.8 6'],
  // désert
  arche_gres_1: [28, 17, 8], arche_gres_2: [15, 11, 6], pilier_gres_1: [8, 15, 8, 'c 3 14'], pilier_gres_2: [5, 8, 5, 'c 2 7.5'],
  obelisque: [3, 11, 3, 'c 1.2 11'], obelisque_brise: [7, 4.5, 3.5, 'c 1.5 4'], palmier_1: [7, 9, 7, 'c 0.35 7', 'feuilles'], palmier_2: [7, 6.5, 7, 'c 0.35 5', 'feuilles'],
  cactus_1: [2.4, 4.2, 1.2, 'c 0.45 4'], cactus_2: [1.4, 1, 1.4, 'c 0.5 0.9'], buisson_sec: [1.8, 1.2, 1.8, '', 'herbe'],
  // neige
  cristal_glace_1: [3.4, 3.6, 3.2, 'c 1.1 3'], cristal_glace_2: [6, 7.5, 5.6, 'c 2.2 7'], cristal_glace_3: [1.6, 1.3, 1.5, 'c 0.5 1.1'],
  // volcan
  basalte_1: [6, 5.5, 5.6, 'c 2.6 5'], basalte_2: [10, 10, 9, 'c 4.4 9'], basalte_3: [4.4, 1.6, 4, 'c 1.9 1.3'], rocher_lave: [4.6, 3, 4.2, 'c 1.9 2.8'],
  arbre_calcine_1: [6, 8.5, 6, 'c 0.5 8'], arbre_calcine_2: [5, 6.5, 5, 'c 0.45 6'], arbre_calcine_3: [3.2, 3, 3, 'c 0.5 2.6'],
  // forêt et marais
  champi_geant_1: [4.4, 5, 4.4, 'c 0.5 4.5'], champi_geant_2: [6.5, 8.5, 6.5, 'c 0.8 8'], champi_geant_3: [4.6, 3, 4, 'c 0.7 2.6'],
  roseaux_1: [1.8, 2.3, 1.8, '', 'herbe'], roseaux_2: [3, 2.8, 2.6, '', 'herbe'], nenuphar_1: [2.4, 0.3, 2.2, '', 'herbe'], nenuphar_2: [4.2, 0.35, 3.8, '', 'herbe'],
  souche: [2.2, 1.2, 2.2, 'c 0.8 1'], tronc_couche: [7.5, 1.5, 2, 'b 3.4 0.6 1.1'], racine_arche: [9, 5, 3],
  // rochers et falaises
  rocher_1: [6, 4.5, 5.4, 'c 2.5 4'], rocher_2: [9, 6.5, 7.5, 'c 3.7 6'], rocher_3: [5, 8.5, 4.6, 'c 2.1 8'], falaise: [18, 14, 9, 'b 8 3.6 13'], menhir: [1.8, 4.2, 1.3, 'c 0.8 4'],
  // ruines et statues
  ruine_mur: [6, 3.8, 1.4, 'b 2.9 0.5 3.4'], ruine_arche: [6, 6, 1.6], ruine_colonne: [1.8, 5.5, 1.8, 'c 0.7 5.4'], ruine_colonne_brisee: [4.4, 2.4, 2.4, 'c 0.8 2.2'], ruine_tour: [9, 13, 9, 'c 4.1 12'],
  statue_garde: [2.4, 6.2, 2.4, 'c 1.1 6'], statue_dame: [2.4, 5.6, 2.4, 'c 1.1 5.4'], statue_brisee: [4.4, 3, 3, 'c 1.2 2.4'],
  // camps
  tente_1: [5, 3.4, 5.4, 'c 1.9 3'], tente_2: [6.4, 4.4, 6.4, 'c 2.7 3.6'], totem_1: [1.6, 5.2, 1.4, 'c 0.45 5'], totem_2: [2.6, 3.4, 1, 'c 0.4 3.2'],
  feu_camp: [2, 1, 2, 'c 0.8 0.6'], palissade: [4, 3.4, 0.7, 'b 2 0.3 3'], tour_guet: [4.6, 9.5, 4.6, 'c 2 9'], banniere_camp: [1.7, 5, 0.6, 'c 0.15 4.8'], pieux: [2.6, 1.7, 1.6, 'b 1.2 0.5 1.4'],
  // villages
  banniere: [1.9, 6.2, 0.6, 'c 0.2 6'], moulin: [8.5, 13.5, 8.5, 'c 3.9 13'], moulin_ailes: [13, 13, 1.4], puits: [2.6, 3.4, 2.6, 'c 1.2 2.6'], fontaine: [9, 6, 9, 'c 4.2 1.2'],
  lampadaire: [1.1, 4.2, 0.6, 'c 0.18 4'], panneau: [1.6, 2.9, 0.5, 'c 0.15 2.8'], borne: [0.9, 1.3, 0.8, 'c 0.4 1.2'], meule_foin: [2.8, 2.2, 2.8, 'c 1.3 2'], botte_foin: [1.5, 1.4, 1.6, 'c 0.75 1.3'],
  corde_linge: [6, 2.3, 0.6], epouvantail: [1.9, 2.5, 0.6, 'c 0.2 2.4'], ble: [1.6, 1.15, 1.6, '', 'herbe'], tas_buches: [2.6, 1.3, 1.1, 'b 1.2 0.5 1.2'],
  rempart: [8, 7.5, 2.4, 'b 4 1.1 7'], rempart_porte: [12, 11, 3.4], rempart_tour: [7, 13, 7, 'c 3.2 12.5'],
  // eau
  pont_bois: [4, 2.6, 12], pont_pierre: [6, 5, 22], quai: [4, 2.2, 8], epave: [8, 7.5, 18, 'b 3 7.5 5'], barque: [1.8, 0.9, 4.6, 'b 0.8 2.1 0.8'],
};

/** Tablier marchable : altitude y aux extrémités (au-dessus de l'origine), demi-largeur, demi-longueur (z), bombement au milieu. */
export const TABLIERS = { pont_bois: { y: 1.2, hx: 1.6, hz: 6, arc: 0.4 }, pont_pierre: { y: 2.4, hx: 2.3, hz: 11, arc: 1.2 }, quai: { y: 2, hx: 2, hz: 4 } };
/** Pièce mobile ajoutée d'office par la vue : le moulin apporte ses ailes, à ne pas poser en plus. */
export const AVEC = { moulin: [{ asset: 'perso/moulin_ailes', p: [0, 9.4, 4.05] }] };

/** Collision des pièces des packs, d'après leur nom et leur boîte (mètres). Le décalage cx/cz vient des boîtes non centrées. */
export function collisionPack(cle, lo, hi, tronc) {
  const [groupe, nom] = cle.split('/'), hx = (hi[0] - lo[0]) / 2, hz = (hi[2] - lo[2]) / 2, h = r2(hi[1]);
  const cx = r2((hi[0] + lo[0]) / 2), cz = r2((hi[2] + lo[2]) / 2), dec = Math.abs(cx) > 0.05 || Math.abs(cz) > 0.05 ? { cx, cz } : {};
  const boite = (kx = 1, kz = 1) => ({ k: 'b', hx: r2(hx * kx), hz: r2(hz * kz), h, ...dec }), cercle = (k = 1) => ({ k: 'c', r: r2((hx + hz) / 2 * k), h, ...dec });
  if (groupe === 'nature') {
    if (tronc) return { k: 'c', r: r2(tronc), h };
    return /^Rock_/.test(nom) ? cercle(0.85) : undefined;
  }
  if (groupe === 'village') {
    if (/^(Wall_(?!Arch|BottomCover)|Prop_(Crate|Wagon|MetalFence|WoodenFence)|Stairs_)/.test(nom)) return boite();
    return undefined;
  }
  if (/^(Barrel|Cauldron|Bucket|Vase_[24]|Stool|Dummy|Anvil_Log|Whetstone|BookStand|CandleStick_Stand|Bag)/.test(nom) && h > 0.35) return cercle(0.92);
  if (/^(Anvil|Bed|Bench|Bookcase|Cabinet|Chest|Crate|Nightstand|Stall|Table_Large|WeaponStand|Workbench$|Chair|Cage)/.test(nom)) return boite();
  return undefined;
}
export const balancement = (cle) => /^nature\/(CommonTree|Pine|TwistedTree|Bush)|Prop_Vine/.test(cle) ? 'feuilles' : /^nature\/(Grass|Flower|Fern|Clover|Plant)/.test(cle) ? 'herbe' : undefined;
export const r2 = (x) => Math.round(x * 100) / 100;
export function persoCollision(s) {
  if (!s) return undefined;
  const [k, a, b, c] = s.split(' ');
  return k === 'c' ? { k, r: +a, h: +b } : { k, hx: +a, hz: +b, h: +c };
}

// ───── Matières : deux tableaux de textures (solides opaques, feuillages ajourés). L'indice = rang dans la liste.
// Solide : [nom, couleur, normale, orm ou rugosité, rugosité constante, métal gardé ?]. « @x » = matière peinte par peint.py.
const V = 'assets-src/village/glTF/T_', P = 'assets-src/props/Exports/glTF/T_Trim_', Q = 'assets-src/nature/glTF/';
export const SOLIDES = [
  ['bois', V + 'WoodTrim_BaseColor.png', V + 'WoodTrim_Normal.png', V + 'WoodTrim_Roughness.png'], ['platre', V + 'Plaster_BaseColor.png', V + 'Plaster_Normal.png', V + 'Plaster_ORM.png'],
  ['brique', V + 'Brick_BaseColor.png', V + 'Brick_Normal.png', V + 'Brick_Roughness.png'], ['moellon', V + 'UnevenBrick_BaseColor.png', V + 'UnevenBrick_Normal.png', V + 'UnevenBrick_Roughness.png'],
  ['brique_rouge', V + 'RedBrick_BaseColor.png', V + 'Brick_Normal.png', V + 'Brick_Roughness.png'], ['pierre', V + 'RockTrim_BaseColor.png', V + 'RockTrim_Normal.png', V + 'RockTrim_ORM.png'],
  ['tuiles', V + 'RoundTiles_BaseColor.png', V + 'RoundTiles_Normal.png', V + 'RoundTiles_Roughness.png'], ['ferronnerie', V + 'MetalOrnaments_BaseColor.png', null, V + 'MetalOrnaments_Roughness.png', 0, 0.7],
  ['meuble', P + 'Furniture_BaseColor.png', P + 'Furniture_Normal.png', P + 'Furniture_ORM.png'], ['metal', P + 'Metal_BaseColor.png', P + 'Metal_Normal.png', P + 'Metal_ORM.png', 0, 0.8],
  ['tissu', P + 'Cloth_BaseColor.png', P + 'Cloth_Normal.png', P + 'Cloth_ORM.png'], ['objets', P + 'Props_BaseColor.png', P + 'Props_Normal.png', P + 'Props_ORM.png', 0, 0.5],
  ['ecorce', Q + 'Bark_NormalTree.png', Q + 'Bark_NormalTree_Normal.png', null, 0.9], ['ecorce_torse', Q + 'Bark_TwistedTree.png', Q + 'Bark_TwistedTree_Normal.png', null, 0.9],
  ['ecorce_morte', Q + 'Bark_DeadTree.png', Q + 'Bark_DeadTree_Normal.png', null, 0.92], ['rochers', Q + 'Rocks_Diffuse.png', null, null, 0.85], ['rochers_desert', Q + 'Rocks_Desert_Diffuse.png', null, null, 0.9],
  ['paves', Q + 'PathRocks_Diffuse.png', null, null, 0.85], ['champignons', Q + 'Mushrooms.png', null, null, 0.7],
  ...['roche', 'gres', 'glace', 'basalte', 'braise', 'os', 'toile', 'paille', 'uni', 'glyphes'].map((n) => [n, `@${n}.png`, `@${n}_n.png`, `@${n}_orm.png`]),
];
/** Feuillage : [nom, source, peindre les taches blanches ?] */
export const FEUILLAGES = [['feuille', Q + 'Leaves_NormalTree.png', 1], ['feuille_torse', Q + 'Leaves_TwistedTree.png', 1], ['aiguille', Q + 'Leaf_Pine.png', 1], ['feuilles', Q + 'Leaves.png'], ['fleurs', Q + 'Flowers.png'],
  ['herbe', Q + 'Grass.png'], ['vigne', V + 'VineLeaf_png.png', 1], ['flore', '@flore.png']];
/** Matériau source → [couche, genre]. Genres : 0 solide, 1 feuillage teinté par le biome, 2 plante, 3 vitre, 4 lueur (parties saturées), 5 tissu flottant, 6 lanterne, 7 rocher (version sable au désert). */
export const MATIERES = {
  MI_WoodTrim: ['bois', 0], MI_WoodTrim_Wear: ['bois', 0], MI_Plaster: ['platre', 0], MI_Brick: ['brique', 0], MI_UnevenBrick: ['moellon', 0], MI_RedBrick: ['brique_rouge', 0], MI_RockTrim: ['pierre', 0],
  MI_RoundTiles: ['tuiles', 0], MI_MetalOrnaments: ['ferronnerie', 0], MI_WindowGlass: ['uni', 3], MI_Vine: ['vigne', 1], MI_Trim_Furniture: ['meuble', 0], MI_Trim_Metal: ['metal', 0], MI_Trim_Metal_Vertex: ['metal', 0],
  MI_Trim_Cloth: ['tissu', 0], MI_Banner: ['tissu', 5], MI_Trim_Props: ['objets', 0], MI_Trim_Props_Vertex: ['objets', 0], MI_Page_Empty: ['uni', 0],
  Bark_NormalTree: ['ecorce', 0], Bark_TwistedTree: ['ecorce_torse', 0], Bark_DeadTree: ['ecorce_morte', 0], Rocks: ['rochers', 7], PathRocks: ['paves', 7], Mushrooms: ['champignons', 0],
  Leaves_NormalTree: ['feuille', 1], Leaves_TwistedTree: ['feuille_torse', 1], Leaves_Pine: ['aiguille', 1], Leaves: ['feuilles', 2], Flowers: ['fleurs', 2], Grass: ['herbe', 2],
};
