// Réglages du joueur (commandes et caméra) et liaisons des touches : valeurs d'origine, bornes, conflits, sauvegarde locale.
import type { Store } from '../sim/save';
import { commandes, type Cmd } from '../ui/widgets';

export type Commande = Cmd | 'avant' | 'arriere' | 'gauche' | 'droite' | 'epaule';
export type Appareil = 'clavier' | 'manette';
/** Un accord = codes à presser ensemble, le dernier déclenche (event.code, Mouse0…Mouse4, ou boutons de manette.ts).
 *  Plusieurs accords = plusieurs façons de donner la même commande ; le premier est celui que l'interface affiche. */
export type Liaisons = Record<Commande, string[][]>;

/** Curseurs de l'écran des options, dans l'ordre. */
export const CURSEURS = {
  souris: { nom: 'Sensibilité de la souris', def: 1, min: 0.2, max: 3, pas: 0.05 },
  manette: { nom: 'Vitesse du stick droit', def: 1, min: 0.3, max: 2.5, pas: 0.05 },
  vertical: { nom: 'Rapport vertical', def: 1, min: 0.4, max: 1.6, pas: 0.05 },
  zoneMorte: { nom: 'Zone morte des sticks', def: 0.1, min: 0.02, max: 0.35, pas: 0.01 },
  assistance: { nom: 'Aide à la visée (manette)', def: 0.6, min: 0, max: 1, pas: 0.1 },
  vibrations: { nom: 'Vibrations', def: 0.8, min: 0, max: 1, pas: 0.1 },
  champ: { nom: 'Champ de vision', def: 58, min: 48, max: 75, pas: 1 },
  distance: { nom: 'Distance de la caméra', def: 4.8, min: 2.6, max: 8.5, pas: 0.1 },
  mouvement: { nom: 'Mouvements de caméra (secousses, zooms, inclinaison)', def: 1, min: 0, max: 1, pas: 0.1 },
} as const;
export const CASES = {
  inverseSouris: { nom: 'Inverser l’axe vertical de la souris', def: false },
  inverseManette: { nom: 'Inverser l’axe vertical du stick', def: false },
  recentrage: { nom: 'La caméra se replace derrière le héros', def: true },
} as const;
export type Reglages = Record<keyof typeof CURSEURS, number> & Record<keyof typeof CASES, boolean> & { /** caméra sur l'épaule droite (1) ou gauche (-1) */ epaule: 1 | -1 };
export const reglagesOrigine = (): Reglages => ({ ...Object.fromEntries([...Object.entries(CURSEURS), ...Object.entries(CASES)].map(([k, f]) => [k, f.def])), epaule: 1 }) as Reglages;

/** Intitulés de l'écran des commandes, dans l'ordre. Ce qui n'y est pas (menu, navigation) ne se change pas. */
export const NOMS: Partial<Record<Commande, string>> = {
  avant: 'Avancer', arriere: 'Reculer', gauche: 'Aller à gauche', droite: 'Aller à droite', leger: 'Attaque légère', lourd: 'Attaque lourde, garde', roulade: 'Roulade (appui)', sprint: 'Sprint, galop (maintien)', dash: 'Dash',
  saut: 'Sauter, monter en vol', descendre: 'Descendre en vol, déraper', s1: 'Sort 1', s2: 'Sort 2', s3: 'Sort 3', s4: 'Sort 4', art: 'Art d’arme', ult: 'Ultime', interagir: 'Interagir, ramasser', potion: 'Potion',
  monture: 'Monture (maintien : l’autre monture)', verrou: 'Verrouiller la cible', cibleG: 'Cible à gauche', cibleD: 'Cible à droite', epaule: 'Changer d’épaule', personnage: 'Personnage et sac', talents: 'Talents', grimoire: 'Grimoire', quetes: 'Quêtes', codex: 'Codex', carte: 'Carte',
};
/** commandes de navigation : elles ne vivent que dans les menus et peuvent donc reprendre une touche du jeu */
export const NAVIGATION: readonly Commande[] = ['valider', 'retour', 'action2', 'action3', 'ongletG', 'ongletD'];
/** même touche permise : l'appui court et le maintien font deux choses différentes (voir index.ts) */
const PARTAGES: readonly Commande[][] = [['roulade', 'sprint'], ['verrou', 'cibleG', 'cibleD']];
/** à la manette, ces quatre-là passent par le bouton Options et L2 sert aussi de modificateur */
const VIA_MENU: readonly Commande[] = ['talents', 'grimoire', 'quetes', 'codex', 'menu'];

const seuls = (t: Record<Cmd, string[]>, plus: Partial<Liaisons>): Liaisons => ({ ...Object.fromEntries(Object.entries(t).map(([k, a]) => [k, [[...a]]])), ...plus }) as Liaisons;
/** Liaisons d'origine : celles que l'interface affiche (src/ui/widgets.ts), plus le déplacement et les doublons confortables. */
const ORIGINE: Record<Appareil, Liaisons> = {
  clavier: seuls(commandes.clavier, { avant: [['KeyW'], ['ArrowUp']], arriere: [['KeyS'], ['ArrowDown']], gauche: [['KeyA'], ['ArrowLeft']], droite: [['KeyD'], ['ArrowRight']], epaule: [['KeyV']], dash: [['KeyF'], ['Mouse3']], verrou: [['Tab'], ['Mouse1']], carte: [['KeyM'], ['Semicolon']] /* AZERTY : la touche marquée M est Semicolon */ }),
  manette: seuls(commandes.manette, { avant: [], arriere: [], gauche: [], droite: [], epaule: [['l3']] }),
};
export const liaisonsOrigine = (a: Appareil): Liaisons => structuredClone(ORIGINE[a]);
export const memeAccord = (a: readonly string[] | undefined, b: readonly string[] | undefined) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);

const CLE = 'ambrelune.commandes';
const objet = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? x as Record<string, unknown> : {});
const accords = (x: unknown): x is string[][] => Array.isArray(x) && x.length <= 3 && x.every((a) => Array.isArray(a) && a.length > 0 && a.length <= 2 && a.every((c) => typeof c === 'string' && c.length < 24));

/** Réglages et liaisons du joueur, communs à toutes ses parties. */
export class Profil {
  reglages = reglagesOrigine();
  clavier = liaisonsOrigine('clavier'); manette = liaisonsOrigine('manette');
  /** appelé après chaque changement de liaison */
  change?: () => void;

  constructor(private store: Store | null = typeof localStorage === 'undefined' ? null : localStorage) {
    let lu: Record<string, unknown> = {};
    try { lu = objet(JSON.parse(this.store?.getItem(CLE) ?? '{}')); } catch { /* réglages illisibles : on repart de l'origine */ }
    const r = objet(lu.reglages), R = this.reglages as Record<string, unknown>;
    for (const [k, f] of Object.entries(CURSEURS)) { const v = r[k]; if (typeof v === 'number' && Number.isFinite(v)) R[k] = Math.min(f.max, Math.max(f.min, v)); }
    for (const k in CASES) if (typeof r[k] === 'boolean') R[k] = r[k];
    if (r.epaule === -1) R.epaule = -1;
    for (const a of ['clavier', 'manette'] as const) { const l = objet(lu[a]); for (const k in NOMS) if (accords(l[k])) this[a][k as Commande] = l[k] as string[][]; }
  }

  /** N'écrit que les liaisons changées : une nouvelle touche d'origine profite aussi aux anciens joueurs. Faux si le stockage est plein ou interdit. */
  sauve(): boolean {
    const ecarts = (a: Appareil) => Object.fromEntries(Object.entries(this[a]).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(ORIGINE[a][k as Commande])));
    try { this.store?.setItem(CLE, JSON.stringify({ v: 1, reglages: this.reglages, clavier: ecarts('clavier'), manette: ecarts('manette') })); return true; } catch { return false; }
  }

  /** Donne un accord à une commande. S'il servait déjà, l'autre commande reçoit l'ancien accord (échange), ou reste sans touche si cet ancien
   *  accord sert encore ailleurs. Renvoie la commande dérangée, à signaler au joueur. */
  affecte(a: Appareil, c: Commande, accord: string[]): Commande | null {
    const L = this[a], ancien = L[c][0], lies = (x: Commande) => PARTAGES.some((p) => p.includes(x) && p.includes(c)) || (a === 'manette' && VIA_MENU.includes(x));
    const pris = (Object.keys(NOMS) as Commande[]).find((x) => x !== c && !lies(x) && L[x].some((y) => memeAccord(y, accord))) ?? null;
    L[c] = [accord, ...L[c].slice(1).filter((y) => !memeAccord(y, accord))];
    if (pris) {
      const libre = ancien && !(Object.keys(NOMS) as Commande[]).some((x) => x !== pris && L[x].some((y) => memeAccord(y, ancien)));
      L[pris] = L[pris].map((y) => (memeAccord(y, accord) ? (libre ? ancien : null) : y)).filter((y): y is string[] => !!y);
    }
    this.sauve(); this.change?.();
    return pris;
  }
  /** remet les touches d'origine */
  touchesOrigine(a: Appareil) { this[a] = liaisonsOrigine(a); this.sauve(); this.change?.(); }
  reglagesOrigine() { Object.assign(this.reglages, reglagesOrigine()); this.sauve(); }
}
