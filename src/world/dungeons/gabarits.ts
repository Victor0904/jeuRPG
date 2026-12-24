// Encombrement des objets posés (repère de l'objet, échelle 1) : cercle ou boîte, hauteur. Un asset absent ne gêne pas le passage.
export type Gabarit = { r: number; h: number } | { hx: number; hz: number; h: number };
export const GABARITS: Record<string, Gabarit> = {
  // piliers (hauteur nominale 7 m, étirés jusqu'à la voûte)
  pilier_gothique: { r: 0.8, h: 7 }, pilier_marbre: { r: 0.75, h: 7 }, pilier_lotus: { r: 1.0, h: 7 }, pilier_roche: { r: 1.1, h: 7 }, pilier_basalte: { r: 1.0, h: 7 },
  pilier_glace: { r: 0.9, h: 7 }, pilier_bois: { r: 0.45, h: 7 }, pilier_racine: { r: 1.0, h: 7 }, pilier_brique: { r: 0.85, h: 7 }, pilier_forge: { r: 0.85, h: 7 }, pilier_brise: { r: 0.8, h: 2.6 },
  // statues
  statue_chevalier: { r: 1.0, h: 5 }, statue_pretresse: { r: 1.0, h: 5 }, statue_pharaon: { hx: 1.4, hz: 1.7, h: 6 }, statue_loup: { r: 1.0, h: 3 }, statue_gargouille: { r: 0.8, h: 2.8 }, statue_dragon: { r: 1.3, h: 4 }, statue_golem: { r: 1.6, h: 6 },
  sarcophage: { hx: 0.75, hz: 1.4, h: 1.3 }, sarcophage_ouvert: { hx: 0.9, hz: 1.4, h: 1 }, stele: { hx: 0.5, hz: 0.25, h: 1.6 }, cranes: { r: 0.6, h: 0.6 },
  // roche, cristaux
  rocher_a: { r: 1.0, h: 1.4 }, rocher_b: { r: 1.5, h: 2.2 }, eboulis: { r: 1.1, h: 0.8 }, stalagmite_a: { r: 0.5, h: 2.4 }, stalagmite_b: { r: 0.75, h: 3.6 }, cristal_a: { r: 0.55, h: 1.6 }, cristal_b: { r: 0.9, h: 2.4 }, cristal_geant: { r: 1.7, h: 6 },
  // mines
  wagonnet: { hx: 0.7, hz: 1.05, h: 1.3 }, wagonnet_plein: { hx: 0.7, hz: 1.05, h: 1.5 }, treuil: { r: 1.2, h: 2.4 }, grue: { r: 1.5, h: 9 }, echafaudage: { hx: 1.7, hz: 1.0, h: 5 }, planches: { hx: 0.8, hz: 1.4, h: 0.6 }, haut_fourneau: { r: 2.2, h: 7 }, tas_minerai: { r: 1.0, h: 0.8 },
  // nid, racines
  cocon: { r: 0.45, h: 1.7 }, oeufs: { r: 0.8, h: 0.9 }, champignon_a: { r: 0.4, h: 1.4 }, champignon_b: { r: 0.8, h: 3.2 }, souche: { r: 0.9, h: 1 }, coeur_arbre: { r: 4.2, h: 14 },
  // eaux
  fontaine: { r: 1.5, h: 2.4 }, corail_a: { r: 0.6, h: 1.4 }, corail_b: { r: 0.9, h: 1.9 }, coquille: { r: 0.9, h: 1.2 }, urne: { r: 0.42, h: 1.1 },
  // carrière, tombeau
  bloc_taille: { hx: 0.8, hz: 0.6, h: 1 }, blocs_tas: { hx: 1.6, hz: 1.1, h: 2 }, obelisque: { r: 0.9, h: 7 }, canope: { r: 0.35, h: 0.9 }, scarabee: { hx: 0.8, hz: 1.0, h: 1.2 }, tas_or: { r: 1.1, h: 0.7 },
  // glace, citadelle
  bloc_glace: { r: 1.1, h: 2.2 }, trone: { hx: 1.4, hz: 1.2, h: 5 }, cheminee: { hx: 1.6, hz: 0.7, h: 4.5 },
  // forge, trône de braise
  creuset: { r: 1.3, h: 2 }, soufflet: { hx: 0.7, hz: 1.2, h: 1.4 }, engrenage: { hx: 1.6, hz: 0.3, h: 3 }, cote_dragon: { r: 0.5, h: 7 }, crane_dragon: { hx: 1.7, hz: 2.4, h: 2.6 }, pieu_obsidienne: { r: 0.7, h: 4 },
  // faille
  monolithe: { r: 0.9, h: 5 }, sphere_armillaire: { r: 1.8, h: 4.6 },
  // luminaires au sol
  brasero: { r: 0.45, h: 1.2 }, bougies: { r: 0.4, h: 0.5 }, vasque: { r: 0.6, h: 1.5 }, lanterne_sol: { r: 0.25, h: 0.9 },
  // objets Quaternius
  'props/Barrel': { r: 0.42, h: 0.9 }, 'props/Crate_Wooden': { hx: 0.44, hz: 0.46, h: 0.9 }, 'props/Crate_Metal': { hx: 0.43, hz: 0.43, h: 0.87 }, 'props/Vase_2': { r: 0.36, h: 0.52 }, 'props/Vase_4': { r: 0.2, h: 0.5 }, 'props/Vase_Rubble_Medium': { r: 0.4, h: 0.18 },
  'props/Bucket_Wooden_1': { r: 0.22, h: 0.3 }, 'props/Bucket_Metal': { r: 0.24, h: 0.36 }, 'props/Anvil_Log': { r: 0.5, h: 1.07 }, 'props/Cauldron': { r: 0.5, h: 0.8 }, 'props/WeaponStand': { hx: 0.7, hz: 0.45, h: 1.1 }, 'props/Table_Large': { hx: 1.42, hz: 0.55, h: 0.8 }, 'props/Bench': { hx: 1.39, hz: 0.27, h: 0.5 },
  'props/Bookcase_2': { hx: 0.73, hz: 0.24, h: 2.5 }, 'props/Workbench': { hx: 1.0, hz: 0.5, h: 0.9 }, 'props/Cage_Small': { r: 0.45, h: 0.76 }, 'props/Barrel_Holder': { hx: 0.68, hz: 0.38, h: 1.25 }, 'props/Dummy': { r: 0.4, h: 1.86 }, 'props/CandleStick_Stand': { r: 0.35, h: 1.3 },
};
