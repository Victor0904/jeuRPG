// Plan du monde dessiné à la main : zones, lieux, routes, eaux. genere.ts en tire le relief et public/assets/monde/monde.json.
import type { DungeonId, ZoneId } from '../../src/sim/types';
import type { Poi, PoiKind } from '../../src/world/types';

export const ZONES: { id: ZoneId; x: number; z: number; sol: number; relief: number }[] = [
  { id: 'hautebrise', x: 0, z: 0, sol: 60, relief: 12 },
  { id: 'valdore', x: -1700, z: 1700, sol: 26, relief: 13 },
  { id: 'ambrelune', x: 200, z: 1900, sol: 46, relief: 20 },
  { id: 'fangebrume', x: 1900, z: 1500, sol: 1, relief: 1 },
  { id: 'cendrecarlate', x: 1900, z: -400, sol: 84, relief: 10 },
  { id: 'givrefer', x: -1600, z: -1500, sol: 176, relief: 38 },
  { id: 'obsidienne', x: 700, z: -2000, sol: 138, relief: 20 },
];
/** Chaînes entre zones voisines : force du soulèvement (0..1) et demi-largeur (m). */
export const CHAINES: Record<string, [number, number]> = {
  'hautebrise-valdore': [0.13, 170], 'hautebrise-ambrelune': [0.17, 190], 'hautebrise-fangebrume': [0.3, 200], 'hautebrise-cendrecarlate': [0.55, 230],
  'hautebrise-givrefer': [0.95, 330], 'hautebrise-obsidienne': [0.85, 300], 'valdore-ambrelune': [0.27, 220], 'ambrelune-fangebrume': [0.34, 220],
  'fangebrume-cendrecarlate': [0.45, 210], 'cendrecarlate-obsidienne': [0.75, 290], 'givrefer-obsidienne': [1.05, 340], 'valdore-givrefer': [0.85, 330],
};
export const LAC = { x: -400, z: 40, r: 262, niveau: 52, fond: 17 };
export const VOLCAN = { x: 1330, z: -2480, r: 620, sommet: 500, cratere: 96, lave: 446 };
export const MARAIS_NIVEAU = 0;

const P = (kind: PoiKind, zone: ZoneId, id: string, name: string, x: number, z: number, r: number, o: { yaw?: number; dungeon?: DungeonId; level?: number } = {}): Poi => ({ id, kind, name, zone, x, z, r, ...o });
export const LIEUX: Poi[] = [
  // Hautebrise et le Lac-Miroir
  P('capitale', 'hautebrise', 'hautebrise', 'Hautebrise', 0, 0, 125),
  P('faille', 'hautebrise', 'porte_failles', 'Porte des Failles', 62, -58, 14, { yaw: -0.79, dungeon: 'faille', level: 30 }),
  P('autel', 'hautebrise', 'autel_hautebrise', 'Autel du Levant', 58, 64, 7, { yaw: -2.35 }),
  P('panorama', 'hautebrise', 'ponton_reflets', 'Ponton des Reflets', -330, 372, 22, { yaw: 3.0 }),
  P('coffre', 'hautebrise', 'ilot_noye', 'Îlot du Noyé Poli', -470, -30, 16),
  P('tour', 'hautebrise', 'tour_guetteur', 'Tour du Guetteur Endormi', 560, -400, 22, { yaw: -2.2 }),
  P('ruines', 'hautebrise', 'arche_serments', 'Arche des Six Serments', -560, -560, 30, { yaw: 0.6 }),
  P('camp', 'hautebrise', 'camp_ecorcheurs', 'Camp des Écorcheurs', 640, 420, 30, { yaw: -2.1, level: 6 }),
  P('champion', 'hautebrise', 'gue_vieux_croc', 'Gué de Vieux-Croc', -620, 690, 30, { level: 5 }),
  P('panorama', 'hautebrise', 'moulin_quatre_vents', 'Moulin des Quatre-Vents', 270, 450, 24, { yaw: 2.6 }),
  // Valdoré
  P('village', 'valdore', 'clairmoulin', 'Clairmoulin', -1660, 1620, 80),
  P('mine', 'valdore', 'mine_cuivre_creux', 'Mine de Cuivre-Creux', -1110, 2080, 26, { yaw: -Math.PI / 2, dungeon: 'cuivre_creux', level: 3 }),
  P('donjon', 'valdore', 'entree_crypte', 'Crypte de Valdoré', -2280, 1130, 32, { yaw: 0.75, dungeon: 'crypte', level: 5 }),
  P('autel', 'valdore', 'autel_moissons', 'Autel des Moissons', -1500, 1440, 10, { yaw: 2.4 }),
  P('camp', 'valdore', 'camp_groinefosse', 'Camp de Groinefosse', -1380, 2210, 28, { yaw: 1.2, level: 3 }),
  P('ruines', 'valdore', 'chapelle_sans_cloche', 'Chapelle Sans-Cloche', -2060, 1960, 26, { yaw: 1.9 }),
  P('panorama', 'valdore', 'trois_epouvantails', 'Les Trois Épouvantails', -1830, 1290, 26, { yaw: 0.3 }),
  P('champion', 'valdore', 'clos_sanglier_roi', 'Clos du Sanglier-Roi', -2010, 760, 30, { level: 5 }),
  P('coffre', 'valdore', 'crique_contrebande', 'Crique des Lanternes Sourdes', -2778, 1534, 20, { yaw: -1.5 }),
  P('tour', 'valdore', 'phare_dernier_regard', 'Phare du Dernier-Regard', -2788, 2420, 24, { yaw: 0.9 }),
  // Bois d'Ambrelune
  P('village', 'ambrelune', 'feuillerousse', 'Feuillerousse', 140, 1810, 74),
  P('mine', 'ambrelune', 'mine_ambre_noir', "Mine d'Ambre-Noir", 770, 2240, 26, { yaw: -Math.PI / 2, dungeon: 'ambre_noir', level: 7 }),
  P('donjon', 'ambrelune', 'entree_racines', 'Sanctuaire des Racines', -270, 2370, 32, { yaw: 2.5, dungeon: 'racines', level: 10 }),
  P('autel', 'ambrelune', 'autel_feuilles_mortes', 'Autel des Feuilles Mortes', 270, 1610, 10, { yaw: 3.0 }),
  P('ruines', 'ambrelune', 'soeurs_muettes', 'Cercle des Sœurs Muettes', -310, 1630, 26),
  P('camp', 'ambrelune', 'bivouac_coupe_seve', 'Bivouac des Coupe-Sève', 640, 1720, 28, { yaw: -1.4, level: 7 }),
  P('champion', 'ambrelune', 'clairiere_cerf_lige', 'Clairière du Cerf-Lige', 280, 2430, 34, { level: 9 }),
  P('panorama', 'ambrelune', 'cascade_fil_or', "Cascade du Fil d'Or", 420, 1290, 24, { yaw: 2.8 }),
  P('coffre', 'ambrelune', 'souche_offrandes', 'Souche aux Offrandes', -520, 2060, 16),
  P('tour', 'ambrelune', 'tour_veuve_rousse', 'Tour de la Veuve Rousse', -240, 1180, 22, { yaw: 0.2 }),
  // Marais de Fangebrume
  P('village', 'fangebrume', 'pont_vaseux', 'Pont-Vaseux', 1810, 1420, 66),
  P('mine', 'fangebrume', 'galeries_noyees', 'Galeries Noyées', 2380, 900, 26, { yaw: -0.3, dungeon: 'galeries', level: 12 }),
  P('donjon', 'fangebrume', 'temple_englouti', 'Temple Englouti', 2330, 2130, 36, { yaw: -2.5, dungeon: 'temple', level: 15 }),
  P('autel', 'fangebrume', 'autel_noyes', 'Autel des Noyés', 1610, 1270, 10, { yaw: 0.8 }),
  P('ruines', 'fangebrume', 'clocher_englouti', 'Clocher de Sainte-Vase', 1460, 1960, 26, { yaw: 0.9 }),
  P('camp', 'fangebrume', 'radeaux_ecailles', 'Radeaux des Écailles', 2210, 1690, 28, { yaw: -1.9, level: 13 }),
  P('champion', 'fangebrume', 'mare_mere_crapaude', 'Mare de la Mère-Crapaude', 1880, 2290, 32, { level: 14 }),
  P('panorama', 'fangebrume', 'arbre_lanternes', "L'Arbre-aux-Lanternes", 1470, 1560, 24, { yaw: 1.6 }),
  P('coffre', 'fangebrume', 'barque_personne', 'Barque de Personne', 2570, 1560, 16, { yaw: -1.2 }),
  // Dunes de Cendrécarlate
  P('village', 'cendrecarlate', 'tamarane', 'Oasis de Tamarane', 1770, -330, 72),
  P('mine', 'cendrecarlate', 'carriere_sang_soleil', 'Carrière de Sang-Soleil', 2460, -840, 28, { yaw: -0.9, dungeon: 'sang_soleil', level: 17 }),
  P('donjon', 'cendrecarlate', 'tombeau_scarabee', 'Tombeau du Roi-Scarabée', 2560, -60, 38, { yaw: -Math.PI / 2, dungeon: 'tombeau', level: 20 }),
  P('autel', 'cendrecarlate', 'autel_zenith', 'Autel du Zénith', 1500, -170, 10, { yaw: 2.0 }),
  P('ruines', 'cendrecarlate', 'colonnes_khemsar', 'Colonnes de Khem-Sar', 2180, 180, 34, { yaw: 0.4 }),
  P('camp', 'cendrecarlate', 'fosse_dards', 'Fosse aux Dards', 1440, -640, 28, { yaw: 0.9, level: 17 }),
  P('champion', 'cendrecarlate', 'arene_ver_roi', 'Arène du Ver-Roi', 2230, -430, 40, { level: 19 }),
  P('panorama', 'cendrecarlate', 'arche_rouge', "L'Arche Rouge", 1430, 250, 26, { yaw: 0.8 }),
  P('coffre', 'cendrecarlate', 'cage_leviathan', 'Cage du Léviathan', 2060, -800, 24, { yaw: 0.5 }),
  // Cimes de Givrefer
  P('village', 'givrefer', 'hivernelle', 'Hivernelle', -1490, -1260, 66),
  P('mine', 'givrefer', 'mine_givrefer', 'Mine de Givrefer', -2160, -1330, 26, { yaw: Math.PI / 2, dungeon: 'givrefer_mine', level: 22 }),
  P('donjon', 'givrefer', 'citadelle_loup_blanc', 'Citadelle du Loup Blanc', -1780, -2330, 42, { yaw: 0.1, dungeon: 'loup_blanc', level: 25 }),
  P('autel', 'givrefer', 'autel_aurore', "Autel de l'Aurore", -1270, -1470, 10, { yaw: -0.8 }),
  P('ruines', 'givrefer', 'table_geants', 'Table des Géants', -930, -1880, 30, { yaw: 0.5 }),
  P('camp', 'givrefer', 'camp_dents_longues', 'Campement des Dents-Longues', -1850, -1720, 28, { yaw: 0.9, level: 22 }),
  P('champion', 'givrefer', 'lac_suspendu', 'Le Lac Suspendu', -1290, -2330, 44, { level: 24 }),
  P('panorama', 'givrefer', 'dent_silence', 'Dent du Silence', -2330, -1900, 22, { yaw: 1.1 }),
  P('coffre', 'givrefer', 'epave_gel', 'Épave prise dans le Gel', -2360, -760, 24, { yaw: 1.9 }),
  // Désolation d'Obsidienne
  P('village', 'obsidienne', 'dernier_feu', 'Dernier-Feu', 480, -1720, 58),
  P('mine', 'obsidienne', 'forge_obsidienne', "Forge d'Obsidienne", 120, -2370, 28, { yaw: 0.5, dungeon: 'forge', level: 27 }),
  P('donjon', 'obsidienne', 'trone_braise', 'Trône de Braise', 1120, -2240, 40, { yaw: -0.72, dungeon: 'trone', level: 30 }),
  P('autel', 'obsidienne', 'autel_cendres', 'Autel des Cendres Tièdes', 690, -1570, 10, { yaw: -2.3 }),
  P('ruines', 'obsidienne', 'porte_ashkarn', "Porte Brisée d'Ashkarn", 60, -1690, 30, { yaw: 1.4 }),
  P('camp', 'obsidienne', 'cercle_encapuchonnes', 'Cercle des Encapuchonnés', 870, -1960, 28, { yaw: -1.2, level: 28 }),
  P('champion', 'obsidienne', 'champ_quarante', 'Champ des Quarante', 430, -2120, 38, { level: 29 }),
  P('panorama', 'obsidienne', 'bord_monde', 'Le Bord du Monde', 520, -2640, 24, { yaw: 3.1 }),
  P('coffre', 'obsidienne', 'coulee_pendu', 'Coulée du Pendu', 1560, -1840, 18),
];

/** Routes à tracer : [départ, arrivée, largeur, étapes imposées]. Tracées dans cet ordre, chacune réutilise les précédentes. */
export const LIAISONS: [string, string, number, [number, number][]?][] = [
  // grandes routes : Hautebrise a trois portes (nord, est, sud)
  ['@porte_sud', 'clairmoulin', 7, [[-250, 640], [-900, 1120]]],
  ['@porte_sud', 'feuillerousse', 7, [[60, 900]]],
  ['clairmoulin', 'feuillerousse', 6.5, [[-740, 1830]]],
  ['feuillerousse', 'pont_vaseux', 6.5, [[1060, 1610]]],
  ['pont_vaseux', 'tamarane', 6.5, [[1830, 560]]],
  ['@porte_est', 'tamarane', 7, [[990, -170]]],
  ['@porte_nord', 'hivernelle', 7, [[-790, -790]]],
  ['hivernelle', 'dernier_feu', 6, [[-430, -1740]]],
  ['tamarane', 'dernier_feu', 6, [[1330, -1190]]],
  // vers les mines et les donjons
  ['clairmoulin', 'mine_cuivre_creux', 5], ['clairmoulin', 'entree_crypte', 5], ['feuillerousse', 'mine_ambre_noir', 5], ['feuillerousse', 'entree_racines', 5],
  ['pont_vaseux', 'galeries_noyees', 5], ['pont_vaseux', 'temple_englouti', 5], ['tamarane', 'carriere_sang_soleil', 5], ['tamarane', 'tombeau_scarabee', 5],
  ['hivernelle', 'mine_givrefer', 5], ['hivernelle', 'citadelle_loup_blanc', 5], ['dernier_feu', 'forge_obsidienne', 5], ['dernier_feu', 'trone_braise', 5],
  // autels, au bord des grandes routes
  ['clairmoulin', 'autel_moissons', 4], ['feuillerousse', 'autel_feuilles_mortes', 4], ['pont_vaseux', 'autel_noyes', 4], ['tamarane', 'autel_zenith', 4], ['hivernelle', 'autel_aurore', 4], ['dernier_feu', 'autel_cendres', 4],
  // sentiers
  ['@porte_sud', 'moulin_quatre_vents', 3.5], ['@porte_sud', 'ponton_reflets', 3.5], ['@porte_est', 'tour_guetteur', 3.5], ['@porte_nord', 'arche_serments', 3.5], ['@porte_est', 'camp_ecorcheurs', 3],
  ['ponton_reflets', 'gue_vieux_croc', 3], ['clairmoulin', 'chapelle_sans_cloche', 3.5], ['chapelle_sans_cloche', 'phare_dernier_regard', 3.5], ['clairmoulin', 'trois_epouvantails', 3.5], ['trois_epouvantails', 'clos_sanglier_roi', 3],
  ['clairmoulin', 'crique_contrebande', 3], ['mine_cuivre_creux', 'camp_groinefosse', 3], ['feuillerousse', 'soeurs_muettes', 3.5], ['soeurs_muettes', 'souche_offrandes', 3], ['feuillerousse', 'bivouac_coupe_seve', 3], ['entree_racines', 'clairiere_cerf_lige', 3],
  ['autel_feuilles_mortes', 'cascade_fil_or', 3.5], ['soeurs_muettes', 'tour_veuve_rousse', 3], ['pont_vaseux', 'arbre_lanternes', 3.5], ['arbre_lanternes', 'clocher_englouti', 3], ['pont_vaseux', 'radeaux_ecailles', 3], ['temple_englouti', 'mare_mere_crapaude', 3], ['radeaux_ecailles', 'barque_personne', 3],
  ['tamarane', 'arene_ver_roi', 3.5], ['autel_zenith', 'arche_rouge', 3.5], ['tamarane', 'colonnes_khemsar', 3.5], ['tamarane', 'fosse_dards', 3], ['carriere_sang_soleil', 'cage_leviathan', 3],
  ['hivernelle', 'camp_dents_longues', 3], ['autel_aurore', 'table_geants', 3.5], ['camp_dents_longues', 'dent_silence', 3], ['citadelle_loup_blanc', 'lac_suspendu', 3], ['mine_givrefer', 'epave_gel', 3],
  ['dernier_feu', 'porte_ashkarn', 3.5], ['dernier_feu', 'champ_quarante', 3], ['trone_braise', 'cercle_encapuchonnes', 3], ['forge_obsidienne', 'bord_monde', 3], ['autel_cendres', 'coulee_pendu', 3],
];
export const PORTES: Record<string, [number, number]> = { '@porte_nord': [0, -132], '@porte_est': [132, 0], '@porte_sud': [0, 132] };

/** Cours d'eau : points de passage d'amont en aval, largeur au départ et à l'arrivée. niveaux imposés aux extrémités (lac, mer). */
export const RIVIERES: { name: string; pts: [number, number][]; w: [number, number]; depart?: number; arrivee?: number }[] = [
  { name: 'La Givrelle', pts: [[-1080, -1130], [-900, -900], [-700, -620], [-560, -380], [-450, -180]], w: [10, 16], arrivee: LAC.niveau },
  { name: "L'Épi", pts: [[-560, 240], [-780, 470], [-1000, 760], [-1330, 1010], [-1560, 1240], [-1900, 1490], [-2120, 1720], [-2330, 1960], [-2620, 2120], [-2960, 2180]], w: [15, 30], depart: LAC.niveau, arrivee: 0 },
  { name: 'La Rousse', pts: [[560, 960], [470, 1200], [380, 1440], [420, 1690], [330, 1960], [470, 2210], [440, 2520], [560, 2760], [600, 3000]], w: [8, 26], arrivee: 0 },
  { name: 'La Lente', pts: [[1130, 1200], [1290, 1330], [1420, 1420], [1620, 1450], [1700, 1640]], w: [8, 26], arrivee: 0 },
  { name: 'Le Fil de Khem', pts: [[1000, -480], [1200, -420], [1400, -390], [1580, -400], [1700, -400]], w: [9, 13] },
];
/** Coulées de lave : du cratère vers les basses terres. */
export const COULEES: { name: string; pts: [number, number][]; w: [number, number] }[] = [
  { name: 'La Langue Rouge', pts: [[1290, -2400], [1240, -2130], [1130, -2040], [1000, -1840], [960, -1700]], w: [12, 22] },
  { name: 'La Veine-Mère', pts: [[1250, -2520], [1000, -2560], [820, -2440], [640, -2390], [560, -2280]], w: [12, 24] },
  { name: 'La Gueuse Ardente', pts: [[1410, -2430], [1560, -2240], [1680, -2100], [1700, -1960]], w: [10, 20] },
];
