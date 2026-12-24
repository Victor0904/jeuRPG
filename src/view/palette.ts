// Couleurs de la 3D, reprises de ART_DIRECTION.md. Les autres modules de src/view lisent ce fichier : aucune couleur en dur ailleurs.
import type { Rarity, School, TelegraphKind, ZoneId } from '../sim/types';
import type { SimApi } from '../sim/api';
import type { DungeonTheme } from '../world/types';

export const MATIERE = {
  encre: '#1b1510', ardoise: '#262a2e', terre: '#3a2e22', cuir: '#6b4a2f', pierre: '#7d7466', parchemin: '#d9c49a', os: '#ece0c4',
  laiton: '#c9963f', braise: '#e0662a', sang: '#a5281f',
} as const;
export const RARETE: Record<Rarity, string> = { commun: '#b9b2a3', inhabituel: '#5fae3f', rare: '#3f86c9', epique: '#a45bc4', legendaire: '#e58a2b', relique: '#e6c65a' };
export const ECOLE: Record<School, string> = {
  physique: '#e8dcc0', feu: '#ff7a2b', givre: '#8fd0ea', arcane: '#c98be0', ombre: '#7a4fa0', sacre: '#ffd97a', nature: '#8cc152', sang: '#c22e2e', foudre: '#bfe0ff', temps: '#5cc4a8',
};
export const TELEGRAPHE: Record<TelegraphKind, string> = { esquive: '#e0662a', parade: '#c9963f', refuge: '#8fd0ea', allie: '#8cc152' };
/** Lumières ponctuelles courantes. */
export const FEU = { torche: '#ff9a48', fenetre: '#ffc27a', lave: '#ff5a1c', rune: '#ffcf87', eclair: '#cfe2ff' } as const;

// ───────────── Ambiances des zones. Chaque teinte a quatre phases : nuit, aube, jour, soir.
export type Phases = readonly [string, string, string, string];
export interface Ambiance {
  zenith: Phases; horizon: Phases;
  /** lumière principale : lune la nuit, soleil sinon */
  soleil: Phases;
  /** ambiance venue du ciel, puis rebond du sol */
  ciel: Phases; sol: Phases; brume: Phases;
  densite: number;      // brouillard, 1/m au niveau du sol
  plafond: number;      // m : hauteur où le brouillard est divisé par e
  couvert: number;      // couverture nuageuse par temps clair, 0..1
  rayons: number;       // rayons de soleil, 0..1
  saturation: number; contraste: number; ombres: string; lumieres: string;   // étalonnage : teinte des ombres et des hautes lumières
  feuilles: number; pollen: number; lucioles: number; braises: number; cendres: number; neige: number;  // particules d'ambiance, 0..1
}

const valdore: Ambiance = {
  zenith: ['#0a1730', '#4f74ab', '#3a7cc6', '#3d5590'],
  horizon: ['#24384f', '#f6cd96', '#bcdcea', '#f2a463'],
  soleil: ['#8fb2e0', '#ffc88c', '#fff0d0', '#ff9d58'],
  ciel: ['#2c4470', '#8398bd', '#9cbde6', '#848cb4'],
  sol: ['#141b22', '#75603f', '#8d8052', '#74563c'],
  brume: ['#1d2c42', '#ecd0a2', '#cbdcd6', '#e2ad7c'],
  densite: 0.00085, plafond: 95, couvert: 0.36, rayons: 0.5, saturation: 1.08, contraste: 1.04, ombres: '#e9f0ff', lumieres: '#fff6e2',
  feuilles: 0, pollen: 0.7, lucioles: 0.6, braises: 0, cendres: 0, neige: 0,
};
export const ZONES: Record<ZoneId, Ambiance> = {
  valdore,
  hautebrise: { ...valdore, densite: 0.0007, pollen: 0.25, lucioles: 0.3, couvert: 0.4, rayons: 0.4 },
  ambrelune: {
    zenith: ['#101a30', '#5d6f98', '#4f7fb0', '#4a4f7c'],
    horizon: ['#2f3a48', '#ffbf7c', '#e8d3a4', '#ff9348'],
    soleil: ['#9bb0d6', '#ffb468', '#ffdca2', '#ff8a3c'],
    ciel: ['#2f4064', '#8c8ba4', '#a9b3c4', '#8d7f98'],
    sol: ['#1b1a1c', '#85592f', '#9a7038', '#84502a'],
    brume: ['#232c3c', '#f0b878', '#e2c08a', '#e8924e'],
    densite: 0.0021, plafond: 48, couvert: 0.3, rayons: 1, saturation: 1.1, contraste: 1.05, ombres: '#f1ecff', lumieres: '#fff0d6',
    feuilles: 1, pollen: 0.4, lucioles: 0.5, braises: 0, cendres: 0, neige: 0,
  },
  fangebrume: {
    zenith: ['#0d1a22', '#5c7272', '#6b8886', '#4c5c58'],
    horizon: ['#22342f', '#c4bd8c', '#b3c0a0', '#b59a62'],
    soleil: ['#86b0b4', '#e6cf96', '#e9eac2', '#e0a861'],
    ciel: ['#2a4448', '#7f958c', '#98aea2', '#76827a'],
    sol: ['#121a16', '#4d5236', '#5d6844', '#4d4a30'],
    brume: ['#1c2c2a', '#a8ab84', '#9fb096', '#93855c'],
    densite: 0.0062, plafond: 20, couvert: 0.62, rayons: 0.55, saturation: 0.94, contraste: 1.0, ombres: '#e2f2ea', lumieres: '#f8f6e0',
    feuilles: 0, pollen: 0.35, lucioles: 1, braises: 0, cendres: 0, neige: 0,
  },
  cendrecarlate: {
    zenith: ['#0c1836', '#5a7cb0', '#3f86cc', '#475a92'],
    horizon: ['#2c3850', '#f9c792', '#f0e2c0', '#f48f52'],
    soleil: ['#97b2e2', '#ffca90', '#fff4dc', '#ff8f4c'],
    ciel: ['#30477a', '#93a0c4', '#a8c4ec', '#8f8db8'],
    sol: ['#221c1c', '#9c6a42', '#bf8d58', '#9c5c38'],
    brume: ['#2a3044', '#eec092', '#eed9b0', '#e59a62'],
    densite: 0.0009, plafond: 70, couvert: 0.12, rayons: 0.35, saturation: 1.05, contraste: 1.07, ombres: '#dfe9ff', lumieres: '#fff4de',
    feuilles: 0, pollen: 0.25, lucioles: 0, braises: 0, cendres: 0, neige: 0,
  },
  givrefer: {
    zenith: ['#091634', '#4f7ab8', '#3b7fc8', '#3f5a9e'],
    horizon: ['#243c58', '#f0ccb0', '#cfe4f0', '#e8a888'],
    soleil: ['#9cc0ee', '#ffd2a8', '#f6f4ea', '#ffa678'],
    ciel: ['#33548a', '#8ea8d0', '#a6caf0', '#8b9cc8'],
    sol: ['#222e40', '#8090a8', '#9fb4c8', '#8088a4'],
    brume: ['#20344c', '#d4d2d4', '#cfe0ea', '#c8aeb0'],
    densite: 0.0013, plafond: 110, couvert: 0.34, rayons: 0.4, saturation: 1.0, contraste: 1.05, ombres: '#dcebff', lumieres: '#fbfaff',
    feuilles: 0, pollen: 0, lucioles: 0, braises: 0, cendres: 0, neige: 0.25,
  },
  obsidienne: {
    zenith: ['#140f14', '#443a40', '#51464a', '#3c2a2a'],
    horizon: ['#4a2016', '#b8653a', '#a8755a', '#c44e24'],
    soleil: ['#a08a94', '#f0a068', '#e8c4a0', '#f07a3c'],
    ciel: ['#33282c', '#75646a', '#8a7a7c', '#6c5254'],
    sol: ['#3c1a10', '#6a3a26', '#6e4632', '#6e3018'],
    brume: ['#30161a', '#8c5844', '#8d7064', '#94482c'],
    densite: 0.0026, plafond: 80, couvert: 0.72, rayons: 0.6, saturation: 1.02, contraste: 1.08, ombres: '#efe2ea', lumieres: '#ffeedd',
    feuilles: 0, pollen: 0, lucioles: 0, braises: 0.8, cendres: 0.5, neige: 0,
  },
};

// ───────────── Météo : ce que chaque temps change (mélangé avec le temps clair selon son intensité)
export type MeteoKind = SimApi['weather']['kind'];
export interface Meteo {
  couvert: number;      // couverture nuageuse minimale
  sombre: number;       // nuages et ciel assombris
  soleil: number;       // multiplicateur de la lumière directe
  brume: number;        // multiplicateur de densité
  voile: number;        // le brouillard monte sur tout le ciel, 0..1
  teinte: string; teinter: number;      // couleur imposée au brouillard et sa force
  vent: number; pluie: number; neige: number; sable: number; cendres: number; braises: number; feuilles: number; aurore: number; eclairs: number;
  mouille: number; blanc: number;       // cibles de uWet et uSnow
}
const clair: Meteo = { couvert: 0, sombre: 0, soleil: 1, brume: 1, voile: 0, teinte: '#c5d6d8', teinter: 0, vent: 0.28, pluie: 0, neige: 0, sable: 0, cendres: 0, braises: 0, feuilles: 0, aurore: 0, eclairs: 0, mouille: 0, blanc: 0 };
export const METEO: Record<MeteoKind, Meteo> = {
  clair,
  nuages: { ...clair, couvert: 0.66, sombre: 0.15, soleil: 0.72, brume: 1.2, vent: 0.42 },
  pluie: { ...clair, couvert: 0.9, sombre: 0.5, soleil: 0.24, brume: 2.6, voile: 0.25, teinte: '#8d9ba2', teinter: 0.6, vent: 0.5, pluie: 0.65, mouille: 1 },
  orage: { ...clair, couvert: 1, sombre: 0.9, soleil: 0.1, brume: 3, voile: 0.3, teinte: '#5d6a74', teinter: 0.75, vent: 0.92, pluie: 1, feuilles: 0.3, eclairs: 1, mouille: 1 },
  brume: { ...clair, couvert: 0.45, sombre: 0.05, soleil: 0.42, brume: 11, voile: 0.6, teinte: '#c3cbc6', teinter: 0.35, vent: 0.08, mouille: 0.25 },
  neige: { ...clair, couvert: 0.8, sombre: 0.1, soleil: 0.45, brume: 3.2, voile: 0.35, teinte: '#c4d2de', teinter: 0.6, vent: 0.3, neige: 0.6, blanc: 1 },
  blizzard: { ...clair, couvert: 1, sombre: 0.2, soleil: 0.16, brume: 20, voile: 0.95, teinte: '#bccbd9', teinter: 0.85, vent: 1, neige: 1, blanc: 1 },
  sable: { ...clair, couvert: 0.2, soleil: 0.45, brume: 24, voile: 0.92, teinte: '#d39a5c', teinter: 0.9, vent: 1, sable: 1 },
  cendres: { ...clair, couvert: 0.92, sombre: 0.72, soleil: 0.3, brume: 2.6, voile: 0.3, teinte: '#6c5049', teinter: 0.5, vent: 0.45, cendres: 1, braises: 0.7 },
  aurore: { ...clair, couvert: 0.08, vent: 0.18, aurore: 1 },
};

// ───────────── Donjons : ambiance sombre et froide, îlots chauds
export interface AmbianceDonjon { fond: string; ciel: string; sol: string; cle: string; force: number; densite: number; ombres: string; lumieres: string; saturation: number; braises: number; poussiere: number }
const D = (fond: string, ciel: string, sol: string, cle: string, force: number, densite: number, ombres = '#e6ecff', lumieres = '#fff1dc', saturation = 1.04, braises = 0, poussiere = 0.6): AmbianceDonjon =>
  ({ fond, ciel, sol, cle, force, densite, ombres, lumieres, saturation, braises, poussiere });
export const DONJONS: Record<DungeonTheme, AmbianceDonjon> = {
  mine_cuivre: D('#12161a', '#4a5a68', '#40301f', '#8fa4b4', 0.5, 0.014),
  crypte: D('#0d1514', '#465a5e', '#24282a', '#9ab4b8', 0.5, 0.018, '#e0ece8', '#f4f0de', 0.86),
  mine_ambre: D('#181208', '#5c5444', '#54391a', '#c0a070', 0.45, 0.015),
  racines: D('#0e1712', '#465f50', '#3c3a20', '#9cc08c', 0.55, 0.014),
  galeries: D('#0b1716', '#3c5c5a', '#232e26', '#84b4ac', 0.5, 0.018),
  temple: D('#0a1820', '#3a6074', '#1f3438', '#86c0d0', 0.6, 0.014),
  carriere: D('#1c120a', '#66543f', '#6a3f22', '#e0ac74', 0.6, 0.012),
  tombeau: D('#171008', '#5a4c3c', '#5a4020', '#dcb478', 0.55, 0.013),
  mine_glace: D('#0c1824', '#4a6c90', '#3c5268', '#a4ccf0', 0.7, 0.013, '#dcebff', '#f6f8ff'),
  citadelle: D('#0c121c', '#465a7c', '#2e3444', '#9cb8e4', 0.6, 0.013, '#dcebff', '#fff4e6'),
  forge: D('#1a0d08', '#54403a', '#7a3216', '#d08858', 0.45, 0.014, '#f0e4e6', '#ffeedd', 1.05, 0.7),
  trone: D('#1a0a07', '#4e3834', '#8a3414', '#dc7c48', 0.5, 0.013, '#f0e0e2', '#ffe8d4', 1.06, 1),
  faille: D('#0c1218', '#425a66', '#2a2c38', '#a8c4b8', 0.6, 0.013, '#e4eef4', '#fff3dc', 1.05, 0.2),
};
