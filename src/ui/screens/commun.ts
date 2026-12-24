// Socle des écrans plein cadre : illustrations, ouverture en fondu avec prise des commandes, en-tête, petits éléments partagés.
import '../panels/panels.css';
import './screens.css';
import type { ClassId, PlayerState } from '../../sim/types';
import { CLASSES } from '../../data/classes';
import { son } from '../panels/commun';
import { aide, bouton, h, ouvreCouche, panneau, type Cmd } from '../widgets';
import { icon } from '../icons';
import { nomClasse, RACES } from './textes';

const adresses = (m: Record<string, unknown>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k.replace(/^.*\/|\.webp$/g, ''), v as string]));
/** illustrations peintes : titre, aube, une par contrée et par donjon ; et la lanterne de la fin */
export const IMAGES = adresses(import.meta.glob('./images/*.webp', { eager: true, query: '?url', import: 'default' }));
/** portraits du bestiaire, par identifiant de monstre ou de boss */
export const BETES = adresses(import.meta.glob('./images/betes/*.webp', { eager: true, query: '?url', import: 'default' }));
export const fondImage = (cle: string) => `background-image:url("${IMAGES[cle] ?? IMAGES.hautebrise}")`;
/** Portrait d'une créature, ou son emblème de rang si l'illustration manque. */
export const portrait = (id: string, rang = 'normal') => (BETES[id] ? h('img.bete', { src: BETES[id], alt: '', draggable: false, loading: 'lazy' }) : icon(`rang/${rang}`));

/** quête que la prochaine carte ouverte doit montrer (posée par le journal, effacée par la carte) */
export const cibleCarte = { quete: '' };

export interface Ecran { el: HTMLElement; ferme(): void }
/** Pose un écran dans la page, lui donne le clavier et la manette. ferme() rend les commandes tout de suite et laisse l'écran s'effacer. */
export function ouvreEcran(racine: HTMLElement, el: HTMLElement, o: Parameters<typeof ouvreCouche>[1] & { /** à la fermeture */ fin?: () => void } = {}): Ecran {
  racine.append(el); son('ouvre');
  const rend = ouvreCouche(el, o); let la = true;
  return { el, ferme() { if (!la) return; la = false; rend(); son('ferme'); o.fin?.(); el.classList.add('sort'); el.inert = true; setTimeout(() => el.remove(), 260); } };
}
/** Grande fenêtre à onglets, au même cadre que le sac ou le grimoire. */
export function fenetre(racine: HTMLElement, o: { titre: string; sous?: string; tete?: Node | null; corps: HTMLElement; aide?: [Cmd, string][]; retour?: () => void; premier?: HTMLElement | null; boutons?: NonNullable<Parameters<typeof ouvreCouche>[1]>['boutons']; fin?: () => void }): Ecran {
  const pied = h('footer.f-pied', null, aide(...(o.aide ?? [['valider', 'Choisir'], ['retour', 'Fermer']])));
  const el = h('div.ui.ecran.voile.f-voile', { role: 'dialog', 'aria-label': o.titre, onpointerdown: (e: PointerEvent) => { if (e.target === el) e_.ferme(); }, oncontextmenu: (e: Event) => e.preventDefault() },
    panneau({ classe: 'f-cadre' }, h('header.f-tete', null, h('div.f-titre', null, h('h2', null, o.titre), h('p', null, o.sous)), o.tete, croix(() => e_.ferme())), o.corps, pied));
  sonorise(el); const e_ = ouvreEcran(racine, el, { retour: o.retour ?? (() => e_.ferme()), premier: o.premier, boutons: o.boutons, fin: o.fin }); return e_;
}
/** Après un changement d'onglet, le focus entre dans la page (widgets.ts le pose d'abord sur l'onglet). */
export const apresOnglet = (ou: () => HTMLElement | null | undefined) => { setTimeout(() => ou()?.focus({ preventScroll: true })); };
export const croix = (action: () => void) => h('button.bouton-croix', { type: 'button', tabIndex: -1, 'aria-label': 'Fermer', onclick: action }, h('i.croix'));
/** Survol et focus font le même petit bruit partout ; à poser sur la racine d'un écran. */
export function sonorise(el: HTMLElement) {
  let dernier: Element | null = null;
  const passe = (e: Event) => { const b = (e.target as Element).closest?.('button, input, select, [data-son]'); if (b && b !== dernier) son('survol'); dernier = b ?? null; };
  el.addEventListener('pointerover', passe); el.addEventListener('focusin', passe);
  el.addEventListener('click', (e) => { const b = (e.target as Element).closest?.('button'); if (b && !b.classList.contains('muet')) son(b.getAttribute('aria-disabled') === 'true' ? 'refus' : b.classList.contains('onglet') ? 'onglet' : 'clic'); });
  return el;
}
/** apostrophes et espaces insécables à la française, pour les textes venus des données */
export const typo = (t: string) => t.replace(/'/g, '’').replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0');
export const quiEst = (s: Pick<PlayerState, 'cls' | 'race' | 'sex'>) => `${nomClasse(s.cls, s.sex, CLASSES[s.cls].name)} · ${RACES[s.race].nom[s.sex]}`;
export const emblemeClasse = (c: ClassId) => h('span.embleme', { style: `--classe:${CLASSES[c].color}` }, icon('classe/' + c));
/** 3 h 20, 12 min : temps de jeu */
export const tempsJeu = (s: number) => (s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`);
export const fermeture = (texte: string, action: () => void) => bouton(texte, action, { genre: 'pierre', cmd: 'retour' });
export const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
