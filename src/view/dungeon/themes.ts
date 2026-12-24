// Identité visuelle de chaque donjon : huit surfaces (mur, sol, second sol, roche, pierre taillée, bois, métal, accent), architecture, air, liquides.
import type { DungeonTheme } from '../../world/types';

/** f = fichier de surface, m = mètres par tuile, c = teinte, k = éclaircissement ; n = relief ; r = rugosité [×, +] ; em = lueur [couleur, force] (dans les creux, ou partout si plein) */
export interface Surface { f: string; m: number; c?: string; k?: number; n?: number; r?: [number, number]; em?: [string, number]; plein?: boolean; metal?: number }
export interface ThemeVue {
  s: [Surface, Surface, Surface, Surface, Surface, Surface, Surface, Surface];
  /** voûte : forme du plafond des salles bâties ; nervures ; écart des pilastres ; gradins autour de l'arène */
  voute: 'dome' | 'plate'; fleche: number; pilastre: number; gradins?: boolean; frise?: number;
  /** part du second sol, humidité des sols (0..1), végétation ou dépôt sur les murs (accent, 0..1) */
  sol2: number; humide: number; depot: number;
  brume: { c: string; d: number }; poussiere: { c: string; sens: number; taille: number; n: number; lueur: number };
  /** lumière diffuse ajoutée aux surfaces, puits de lumière */
  fond: [string, number]; puits?: string;
  liquide?: { haut: string; bas: string }; ciel?: [string, string, string]; sceau: string; porte: 'porte_herse' | 'porte_bois' | 'porte_pierre' | 'porte_racine';
  caustiques?: number;
}
const S = (f: string, m: number, c = '#ffffff', o: Partial<Surface> = {}): Surface => ({ f, m, c, ...o });
const BOIS = S('bois', 2, '#c8b49a', { k: 0.95 }), METAL = S('metal', 2, '#b9a08a', { metal: 0.75, k: 1.1 });

export const THEMES: Record<DungeonTheme, ThemeVue> = {
  // cuivre et vert-de-gris : roche ocre-gris, étais, veines de malachite
  mine_cuivre: {
    s: [S('brique', 3, '#b8917a'), S('terre', 4, '#b49a80', { k: 1.35 }), S('eclats', 4, '#c7a68c', { k: 1.9 }), S('roche', 6, '#b39a86', { n: 1.2 }), S('taille', 2.5, '#b8a08a'), BOIS, S('metal', 2, '#d08d60', { metal: 0.8, k: 1.35 }), S('cristal', 2, '#3fb48c', { em: ['#2fae86', 0.22], plein: true, r: [0.5, 0.05] })],
    voute: 'dome', fleche: 0.35, pilastre: 0, sol2: 0.4, humide: 0.45, depot: 0, brume: { c: '#6f7a78', d: 0.35 }, poussiere: { c: '#ffd9a0', sens: 0.12, taille: 1, n: 1, lueur: 0.5 }, fond: ['#5c7484', 0.6], sceau: '#d08d60', porte: 'porte_bois',
  },
  // brique froide, dalles usées, lueurs de cierges
  crypte: {
    s: [S('brique', 3, '#8d99a8', { k: 1.05 }), S('dalles', 4, '#98a0a8'), S('terre', 4, '#6d6a66'), S('roche', 5, '#868c94'), S('taille', 2.5, '#a3a9ae'), S('bois', 2, '#8f7c6a'), S('metal', 2, '#9a9489', { metal: 0.7 }), S('mousse', 3, '#5f7058', { k: 0.8 })],
    voute: 'dome', fleche: 0.62, pilastre: 5, sol2: 0.28, humide: 0.3, depot: 0.45, frise: 1.2, brume: { c: '#7e97a8', d: 0.9 }, poussiere: { c: '#cfe0ea', sens: 0.05, taille: 1, n: 0.8, lueur: 0.35 }, fond: ['#54708c', 0.55], puits: '#9fc4e0', sceau: '#c9a45a', porte: 'porte_herse',
  },
  // strates brunes et ambre luisant
  mine_ambre: {
    s: [S('moellon', 3, '#8c7458'), S('terre', 4, '#a89078', { k: 1.45 }), S('eclats', 4, '#a07c54', { k: 1.5 }), S('strates', 6, '#a08c78', { n: 0.9, k: 1.1 }), S('taille', 2.5, '#a08a70'), S('bois', 2, '#a98e6e'), METAL, S('cristal', 2, '#ff9a2e', { em: ['#ff8a1c', 0.45], plein: true, r: [0.35, 0.03] })],
    voute: 'dome', fleche: 0.4, pilastre: 0, sol2: 0.35, humide: 0.35, depot: 0, brume: { c: '#8a7048', d: 0.6 }, poussiere: { c: '#ffc060', sens: 0.08, taille: 1.1, n: 1, lueur: 0.9 }, fond: ['#5c6c78', 1.9], sceau: '#ff9a2e', porte: 'porte_bois',
  },
  // terre moussue, écorce, sève dorée
  racines: {
    s: [S('mousse', 3, '#8fa060'), S('terre', 4, '#94785a'), S('mousse', 3, '#9cb060', { k: 1.05 }), S('roche', 5, '#8b8f74', { n: 1.1 }), S('taille', 2.5, '#a8a88c'), S('ecorce', 3, '#988c68'), METAL, S('ecorce', 3, '#a09468', { k: 1.05 })],
    voute: 'dome', fleche: 0.45, pilastre: 0, sol2: 0.62, humide: 0.25, depot: 0.6, brume: { c: '#8ca874', d: 0.7 }, poussiere: { c: '#d8f08a', sens: 0.18, taille: 1.6, n: 1.2, lueur: 1.6 }, fond: ['#6f9878', 0.95], puits: '#ffe9a8', ciel: ['#d8e8b0', '#6f9a7c', '#24422f'], sceau: '#ffd06a', porte: 'porte_racine',
    liquide: { haut: '#6fa07c', bas: '#12301f' },
  },
  // briques d'égout, vase, eau verte
  galeries: {
    s: [S('brique', 3, '#7f8a72'), S('carreaux', 4, '#8a917e'), S('terre', 4, '#5f6448'), S('roche', 5, '#767c6a'), S('taille', 2.5, '#979c88'), S('bois', 2, '#7d7258'), S('metal', 2, '#a88660', { metal: 0.75, k: 1.1 }), S('mousse', 3, '#6a7c3e', { k: 0.8, r: [0.6, 0] })],
    voute: 'dome', fleche: 0.5, pilastre: 6, sol2: 0.35, humide: 0.9, depot: 0.8, brume: { c: '#8fa878', d: 0.8 }, poussiere: { c: '#c8d890', sens: 0.06, taille: 0.9, n: 0.7, lueur: 0.4 }, fond: ['#5c8a80', 1.35], sceau: '#a9c45a', porte: 'porte_herse',
    liquide: { haut: '#8fae68', bas: '#3c5a34' },
  },
  // marbre, mosaïque et reflets d'eau
  temple: {
    s: [S('appareil', 4, '#b4d0ca', { k: 1.05 }), S('marbre', 4, '#b4ccc6', { r: [0.85, 0.04] }), S('mosaique', 2.5, '#a6c4c0', { r: [0.75, 0] }), S('roche', 5, '#7c9296'), S('taille', 2.5, '#e2dcc8', { k: 1.05 }), S('bois', 2, '#9a8468'), S('metal', 2, '#d2a45c', { metal: 0.85, k: 1.4 }), S('mosaique', 2.5, '#6fd0bc', { k: 1.1, em: ['#4fc0a8', 0.12] })],
    voute: 'dome', fleche: 0.55, pilastre: 5, sol2: 0.22, humide: 0.5, depot: 0, frise: 1.25, brume: { c: '#8cc4c4', d: 0.5 }, poussiere: { c: '#c8fff0', sens: 0.1, taille: 1.1, n: 0.9, lueur: 0.7 }, fond: ['#58a0a8', 0.62], puits: '#bff4ec', ciel: ['#a8d8d0', '#3f8090', '#0f2c3c'], sceau: '#e2b45c', porte: 'porte_pierre',
    liquide: { haut: '#58c0b0', bas: '#06303c' }, caustiques: 1,
  },
  // canyon de sang et de soleil, blocs taillés, ciel brûlant
  carriere: {
    s: [S('appareil', 4, '#cda584', { k: 1.05 }), S('sable', 4, '#d6c0a8', { k: 1.1 }), S('dalles', 4, '#c4a488', { k: 1.1 }), S('strates', 7, '#c4a698', { n: 1.0, k: 1.25 }), S('taille', 2.5, '#d8b490'), BOIS, METAL, S('glyphes', 3, '#d09060')],
    voute: 'dome', fleche: 0.3, pilastre: 0, gradins: true, sol2: 0.35, humide: 0, depot: 0, brume: { c: '#d89a68', d: 0.45 }, poussiere: { c: '#ffd8a0', sens: -0.02, taille: 1.1, n: 1, lueur: 0.5 }, fond: ['#a4a8b8', 1.9], puits: '#ffd0a0', ciel: ['#ffc48a', '#d07a4c', '#7a4a4c'], sceau: '#b03a2a', porte: 'porte_pierre',
  },
  // or, glyphes, sable et torches
  tombeau: {
    s: [S('glyphes', 3, '#c4b096', { k: 1.05 }), S('dalles', 4, '#b4a48c'), S('sable', 4, '#d0bc9c'), S('strates', 5, '#b08a5c'), S('taille', 2.5, '#d0ac78'), S('bois', 2, '#a07c54'), S('metal', 2, '#ffc65c', { metal: 0.9, k: 1.7, r: [0.75, 0] }), S('glyphes', 3, '#d8c09c', { k: 1.1 })],
    voute: 'plate', fleche: 0, pilastre: 4.5, sol2: 0.42, humide: 0, depot: 0, frise: 1.2, brume: { c: '#b08a54', d: 0.4 }, poussiere: { c: '#ffdc90', sens: 0.04, taille: 1, n: 1, lueur: 0.6 }, fond: ['#6c7c94', 0.95], puits: '#ffe2a0', sceau: '#ffc65c', porte: 'porte_pierre',
  },
  // glace bleue sur roche sombre, neige au sol
  mine_glace: {
    s: [S('moellon', 3, '#8ea4bc'), S('neige', 4, '#dbe6f0'), S('glace', 5, '#8cc0e0', { r: [0.55, 0] }), S('glace', 9, '#7ca6c8', { n: 1.0, r: [0.7, 0], k: 0.95 }), S('taille', 2.5, '#9fb0c0'), S('bois', 2, '#9a8a7c'), METAL, S('glace', 4, '#a4dcf8', { em: ['#4fa8dc', 0.14], plein: true, r: [0.4, 0] })],
    voute: 'dome', fleche: 0.42, pilastre: 0, sol2: 0.45, humide: 0.15, depot: 0, brume: { c: '#b8d4ec', d: 0.8 }, poussiere: { c: '#f0f8ff', sens: -0.25, taille: 1.3, n: 1.4, lueur: 0.6 }, fond: ['#7cacd8', 0.7], sceau: '#9fd8f0', porte: 'porte_bois',
    liquide: { haut: '#8cc8e8', bas: '#0c3454' },
  },
  // citadelle nordique : moellon bleu nuit, neige soufflée, bannières
  citadelle: {
    s: [S('moellon', 3, '#7e8ca6'), S('dalles', 4, '#8c98ac'), S('neige', 4, '#d4e0ee'), S('roche', 5, '#74829a'), S('taille', 2.5, '#99a6b8'), S('bois', 2, '#94765a'), S('metal', 2, '#a8a4a0', { metal: 0.8, k: 1.15 }), S('glace', 4, '#a4d4f0', { r: [0.4, 0] })],
    voute: 'dome', fleche: 0.55, pilastre: 5, sol2: 0.3, humide: 0.1, depot: 0, frise: 1.2, brume: { c: '#a4bcd8', d: 0.6 }, poussiere: { c: '#eef6ff', sens: -0.35, taille: 1.3, n: 1.5, lueur: 0.5 }, fond: ['#6c8cbc', 1.0], puits: '#c4dcff', ciel: ['#9ab4d8', '#4a648c', '#141f38'], sceau: '#7c1f22', porte: 'porte_bois',
  },
  // basalte, fonte rivetée et coulées
  forge: {
    s: [S('appareil', 4, '#8a8a92', { k: 0.9 }), S('dalles', 4, '#8a8482'), S('metal', 2, '#8a7468', { metal: 0.7 }), S('basalte', 5, '#7c706c'), S('taille', 2.5, '#8c8482'), S('bois', 2, '#7c6048'), S('metal', 2, '#a08474', { metal: 0.8, k: 1.05 }), S('basalte', 4, '#a07a68', { em: ['#ff5a14', 1.6] })],
    voute: 'dome', fleche: 0.4, pilastre: 5, sol2: 0.3, humide: 0, depot: 0, frise: 1.2, brume: { c: '#a05a30', d: 0.4 }, poussiere: { c: '#ff9a40', sens: 0.7, taille: 1, n: 1.4, lueur: 4 }, fond: ['#5c7088', 1.5], sceau: '#ff6a22', porte: 'porte_herse',
    liquide: { haut: '#ff8c22', bas: '#c22a06' },
  },
  // cœur du volcan : obsidienne et lave
  trone: {
    s: [S('basalte', 4, '#948a92', { k: 1.7 }), S('basalte', 5, '#9a8c8e', { k: 1.9, em: ['#ff4a10', 0.9] }), S('eclats', 4, '#8c7878', { k: 1.4 }), S('basalte', 6, '#968a92', { n: 1.3, k: 1.9, em: ['#ff4a10', 0.5] }), S('taille', 2.5, '#8c8086'), S('bois', 2, '#6c5444'), S('metal', 2, '#9a7a68', { metal: 0.8 }), S('cristal', 3, '#4a3c48', { r: [0.4, 0] })],
    voute: 'dome', fleche: 0.45, pilastre: 0, sol2: 0.35, humide: 0, depot: 0, brume: { c: '#a0482c', d: 0.5 }, poussiere: { c: '#ff8a30', sens: 0.9, taille: 1.1, n: 1.7, lueur: 5 }, fond: ['#746c74', 1.9], ciel: ['#ff8a40', '#6c2a24', '#1a0e14'], sceau: '#ff5a18', porte: 'porte_herse',
    liquide: { haut: '#ff8c22', bas: '#c22a06' },
  },
  // ruines flottantes sous un ciel d'étoiles vert et or
  faille: {
    s: [S('appareil', 4, '#9aa6a4'), S('dalles', 4, '#98a4a4'), S('mosaique', 2.5, '#84b0a4', { r: [0.8, 0] }), S('roche', 5, '#76848a', { n: 1.2 }), S('taille', 2.5, '#aab2ac'), S('bois', 2, '#8c7a68'), S('metal', 2, '#e8b85c', { metal: 0.9, k: 1.6 }), S('cristal', 2, '#6cb8a4', { k: 0.8, em: ['#3fae90', 0.14], plein: true, r: [0.35, 0.03] })],
    voute: 'dome', fleche: 0, pilastre: 0, sol2: 0.22, humide: 0.1, depot: 0, frise: 1.1, brume: { c: '#8cb8b0', d: 0.45 }, poussiere: { c: '#ffe8b0', sens: 0.3, taille: 1.4, n: 1.5, lueur: 1.8 }, fond: ['#6c98a0', 0.62], ciel: ['#5c9c90', '#1f4450', '#080f1c'], sceau: '#ffd88a', porte: 'porte_pierre',
  },
};
export const GARNITURES = ['t_bois', 't_metal', 't_props', 't_tissu'];
