// Réglages du joueur hors commandes : image, son, interface, confort. Communs à toutes les parties, gardés dans le navigateur.
// Les commandes, la caméra et les vibrations vivent dans Profil (src/input/reglages.ts) ; l'écran des options montre les deux.
//   surReglages((r) => { … })  appelé tout de suite puis à chaque changement ; renvoie de quoi se débrancher
import type { QualityLevel } from '../../view/types';
import type { Reglages as ReglagesHud } from '../hud/index';

export type Daltonisme = 'aucun' | 'protan' | 'deutan' | 'tritan';
export interface Reglages extends ReglagesHud {
  qualite: 'auto' | QualityLevel; dynamique: boolean; /** échelle de rendu quand la résolution dynamique est coupée, 0.5 à 1 */ resolution: number; /** 0.7 à 1.4 */ luminosite: number;
  volGeneral: number; volMusique: number; volEffets: number; volAmbiance: number; volVoix: number; volInterface: number; muetHorsJeu: boolean;
  tutoriel: boolean; sousTitres: boolean; /** taille des sous-titres, 0.8 à 1.6 */ tailleSousTitres: number;
  daltonisme: Daltonisme; /** 0 à 1 */ forceDaltonisme: number;
}
export const ORIGINE: Reglages = {
  qualite: 'auto', dynamique: true, resolution: 1, luminosite: 1,
  volGeneral: 0.8, volMusique: 0.7, volEffets: 0.9, volAmbiance: 0.8, volVoix: 1, volInterface: 0.7, muetHorsJeu: true,
  chiffres: true, reticule: true, boussole: true, miniCarte: true, suivi: true, barresMonstres: 'combat', echelle: 1,
  tutoriel: true, sousTitres: true, tailleSousTitres: 1, daltonisme: 'aucun', forceDaltonisme: 1,
};
const CHOIX: Partial<Record<keyof Reglages, readonly string[]>> = { qualite: ['auto', 'basse', 'moyenne', 'haute', 'ultra'], barresMonstres: ['toutes', 'combat', 'aucune'], daltonisme: ['aucun', 'protan', 'deutan', 'tritan'] };
/** bornes des nombres : [min, max, pas] */
export const BORNES: Partial<Record<keyof Reglages, [number, number, number]>> = { resolution: [0.5, 1, 0.05], luminosite: [0.7, 1.4, 0.05], echelle: [0.8, 1.4, 0.05], tailleSousTitres: [0.8, 1.6, 0.1], forceDaltonisme: [0.2, 1, 0.1] };

/** Relit des réglages venus du stockage : toute valeur absente, hors bornes ou d'un autre type reprend l'origine. */
export function nettoie(lu: unknown): Reglages {
  const r = { ...ORIGINE }, o = (lu && typeof lu === 'object' ? lu : {}) as Record<string, unknown>;
  for (const k of Object.keys(ORIGINE) as (keyof Reglages)[]) {
    const v = o[k]; if (typeof v !== typeof ORIGINE[k] || (CHOIX[k] && !CHOIX[k]!.includes(v as string))) continue;
    const [a, b] = BORNES[k] ?? [0, 1]; (r as Record<string, unknown>)[k] = typeof v === 'number' ? (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : ORIGINE[k]) : v;
  }
  return r;
}
const CLE = 'ambrelune.reglages', suiveurs = new Set<(r: Reglages) => void>();
const lit = () => { try { return JSON.parse(localStorage.getItem(CLE) ?? '{}') as unknown; } catch { return {}; } };
export const reglages: Reglages = nettoie(typeof localStorage === 'undefined' ? {} : lit());

export function regle(o: Partial<Reglages>) {
  Object.assign(reglages, nettoie({ ...reglages, ...o }));
  try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* stockage plein ou interdit : le réglage vaut pour cette fois */ }
  for (const f of suiveurs) f(reglages);
}
export function surReglages(f: (r: Reglages) => void): () => void { suiveurs.add(f); f(reglages); return () => { suiveurs.delete(f); }; }

// ───────────── Daltonisme : on décale vers des teintes visibles l'écart que l'œil ne perçoit pas (daltonisation, matrices de Machado 2009 à 100 %)
const MACHADO: Record<Exclude<Daltonisme, 'aucun'>, number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** part de l'erreur [r, v, b] renvoyée dans chaque canal */
const RENVOI: Record<Exclude<Daltonisme, 'aucun'>, number[]> = { protan: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], deutan: [1, 0.7, 0, 0, 0, 0, 0, 0.7, 1], tritan: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0] };
/** Matrice 3 × 3 (ligne par ligne) à appliquer à l'image, identité si le mode est coupé. Le blanc reste blanc. */
export function matriceDalto(m: Daltonisme, force = 1): number[] {
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1]; if (m === 'aucun') return I;
  const S = MACHADO[m], E = I.map((v, i) => v - S[i]), R = RENVOI[m];
  return I.map((v, i) => { const l = Math.floor(i / 3), c = i % 3; return v + force * (R[l * 3] * E[c] + R[l * 3 + 1] * E[3 + c] + R[l * 3 + 2] * E[6 + c]); });
}

/** Applique au document ce qui ne dépend que de la page : taille de l'interface, couleurs adaptées, filtre sur la toile du jeu. À appeler une fois. */
export function brancheReglages(toile?: HTMLCanvasElement | null): () => void {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), f = document.createElementNS(NS, 'filter'), m = document.createElementNS(NS, 'feColorMatrix');
  svg.setAttribute('style', 'position:absolute;width:0;height:0'); svg.setAttribute('aria-hidden', 'true'); f.id = 'filtre-daltonisme'; f.setAttribute('color-interpolation-filters', 'linearRGB'); m.setAttribute('type', 'matrix'); f.append(m); svg.append(f); document.body.append(svg);
  const fin = surReglages((r) => {
    const h = document.documentElement; h.style.setProperty('--echelle', String(r.echelle)); h.dataset.daltonisme = r.daltonisme;
    const M = matriceDalto(r.daltonisme, r.forceDaltonisme); m.setAttribute('values', [0, 1, 2].map((l) => `${M[l * 3].toFixed(4)} ${M[l * 3 + 1].toFixed(4)} ${M[l * 3 + 2].toFixed(4)} 0 0`).join(' ') + ' 0 0 0 1 0');
    if (toile) toile.style.filter = r.daltonisme === 'aucun' ? '' : 'url(#filtre-daltonisme)';
  });
  return () => { fin(); svg.remove(); };
}
