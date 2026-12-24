// Ce que toutes les fenêtres partagent : contexte, sons, messages, confirmation, glisser-déposer, cases d'objets aux bonnes couleurs, bulles de sorts.
import { CLASSES } from '../../data/classes';
import type { SimApi } from '../../sim/api';
import type { AbilityDef, Command, Item } from '../../sim/types';
import { icon, itemKey, setIcon } from '../icons';
import { bouton, cacheBulle, emplacement, h, infobulle, ouvreCouche, panneau, type Case, type Cmd } from '../widgets';
import { fiche, texteChiffre } from './logique';
import type { Theatre } from './theatre';

// ───────────── Sons : un événement « ui-son » sur document, écouté par src/audio (document.addEventListener('ui-son', e => e.detail))
export type Son = 'ouvre' | 'ferme' | 'onglet' | 'survol' | 'clic' | 'refus' | 'saisit' | 'pose' | 'equipe' | 'retire' | 'verrou' | 'tri' | 'jette' | 'or' | 'potion'
  | 'talent' | 'talent_cle' | 'talents_reset' | 'page' | 'sort_place' | 'marteau' | 'forge_reussie' | 'transmo' | 'monture' | 'voyage' | 'entree';
export const son = (nom: Son) => { document.dispatchEvent(new CustomEvent<Son>('ui-son', { detail: nom })); };

// ───────────── Contexte
export type NomFenetre = 'personnage' | 'talents' | 'grimoire' | 'marchand' | 'forge' | 'transmo' | 'ecurie' | 'autel' | 'donjon';
/** id : instance ou autel d'où l'on ouvre ; pnj : nom et phrase du marchand, du forgeron… */
export interface Ouverture { id?: string; pnj?: { name: string; title: string; line?: string } }
export interface Ctx {
  sim: SimApi; theatre: Theatre | null;
  /** donne l'ordre, joue le son, affiche le refus, puis rafraîchit la fenêtre */
  ordre(c: Command, s?: Son): boolean;
  message(texte: string, ton?: 'refus' | 'succes'): void;
  son(s: Son): void; maj(): void;
  ouvre(n: NomFenetre, o?: Ouverture): void; ferme(): void;
}
export interface Vue {
  el: HTMLElement; premier?: HTMLElement | null; boutons?: Partial<Record<'action2' | 'action3', (cible: HTMLElement) => void>>;
  /** l'état du héros a changé */
  maj(): void; image?(dt: number): void; touche?(e: KeyboardEvent): boolean; ferme?(): void; aide?: [Cmd, string][];
}

// ───────────── Cases d'objets
/** Remplit une case ; l'icône prend les teintes de l'objet et le cadenas se voit. */
export function metCase(c: Case, it: Item | null, o?: Parameters<Case['met']>[1]) {
  c.met(it, o);
  if (!it) return;
  setIcon(c.querySelector<HTMLElement>('.icone')!, itemKey(it));
  if (it.verrou) c.append(h('span.case-verrou', null, icon('ui/cadenas')));
}
export function caseObjet(it: Item | null, o?: Parameters<Case['met']>[1]): Case { const c = emplacement(); metCase(c, it, o); return c; }
export const nomObjet = (it: Item) => h('b.nom-objet', { 'data-r': it.rarity }, it.name + (it.upgrade ? ` +${it.upgrade}` : ''));

// ───────────── Bulles
/** valeurs en évidence, espaces insécables devant la ponctuation double */
export const riche = (l: { texte: string; v?: boolean }[]) => l.map((x) => { const t = x.texte.replace(/ (?=[:;!?%»])/g, '\u00a0').replace(/« /g, '«\u00a0'); return x.v ? h('b.valeur', null, t) : t; });
export const bulle = (titre: string, ...corps: (Node | string | null | false | undefined)[]) => h('div.bulle-carte.f-bulle', null, h('h3', null, titre), ...corps);
/** Cartes d'objets l'une sous l'autre (l'objet, puis celui qu'on porte) : la bulle tient dans une colonne. */
export const pile = (f: Node) => h('div.bulle-pile', null, f);
/** Range la bulle de `el` au bord de `zone`, jamais dessus ; les cartes passent côte à côte si l'écran est trop bas. À appeler après infobulle(). */
export function rangeBulle(el: HTMLElement, zone: string, cote: 'gauche' | 'droite' = 'gauche') {
  const range = () => {
    const b = document.querySelector<HTMLElement>('.bulle.visible'), p = b?.firstElementChild, z = el.closest(zone); if (!b || !z || !p?.classList.contains('bulle-pile')) return;
    p.classList.toggle('large', b.offsetHeight > innerHeight - 8);
    const r = z.getBoundingClientRect(), x = cote === 'gauche' ? Math.max(4, r.left - 6 - b.offsetWidth) : Math.min(innerWidth - b.offsetWidth - 4, r.right + 6);
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(4, Math.min(innerHeight - b.offsetHeight - 4, el.getBoundingClientRect().top - 4)))}px)`;
  };
  el.addEventListener('mouseenter', range); el.addEventListener('focus', range);
}
/** Carte d'une capacité : coût, recharge, texte chiffré avec les talents. */
export function bulleSort(def: AbilityDef, sim: SimApi, note?: string): HTMLElement {
  const c = CLASSES[sim.state.cls];
  return h('div.bulle-carte.f-bulle', { 'data-ecole': def.school }, h('div.bulle-tete', null, caseSort(def), h('div', null, h('h3', null, def.name), h('p', null, note ?? `Niveau ${def.level}`))),
    h('dl.fiche', null, ...fiche(def, c).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])), h('p.bulle-bloc', null, ...riche(texteChiffre(def, sim.player.stats.puissance))));
}
const caseSort = (def: AbilityDef) => h('span.case.case-sort', { 'data-r': 'laiton' }, icon(def.icon, def.school));

// ───────────── Glisser-déposer à la souris. Au clavier et à la manette, chaque fenêtre offre le même geste par un bouton.
export interface Prise { genre: 'sac' | 'porte' | 'sort'; id: string; icone: string }
interface Cible { prend(p: Prise): boolean; pose(p: Prise): void }
const cibles = new WeakMap<Element, Cible>();
let prise: Prise | null = null, fantome: HTMLElement | null = null, sur: Element | null = null;
/** prend : cette prise peut-elle être posée ici ? */
export function cible(el: HTMLElement, c: Cible) { el.dataset.cible = ''; cibles.set(el, c); }
/** quoi est lu au moment de la saisie ; null = rien à glisser. */
export function glissable(el: HTMLElement, quoi: () => Prise | null) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button || e.pointerType === 'touch') return;
    const p = quoi(); if (!p) return;
    const x0 = e.clientX, y0 = e.clientY;
    const bouge = (m: PointerEvent) => {
      if (!prise) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        prise = p; cacheBulle(); son('saisit'); el.classList.add('saisi');
        fantome = h('div.fantome', null, icon(p.icone)); (el.closest('.ui') ?? document.body).append(fantome);
        document.documentElement.dataset.glisse = '';
        for (const x of document.querySelectorAll('[data-cible]')) x.classList.toggle('accepte', !!cibles.get(x)?.prend(p));
      }
      fantome!.style.transform = `translate(${m.clientX}px,${m.clientY}px)`;
      const c = document.elementFromPoint(m.clientX, m.clientY)?.closest('.accepte') ?? null;
      if (c !== sur) { sur?.classList.remove('vise'); c?.classList.add('vise'); sur = c; }
    };
    const fin = (pose: boolean) => {
      removeEventListener('pointermove', bouge); removeEventListener('pointerup', lache); removeEventListener('pointercancel', annule); removeEventListener('keydown', echap, true);
      if (!prise) return;
      const q = prise, c = sur; prise = null; fantome?.remove(); fantome = sur = null; el.classList.remove('saisi'); c?.classList.remove('vise'); delete document.documentElement.dataset.glisse;
      for (const x of document.querySelectorAll('.accepte')) x.classList.remove('accepte');
      addEventListener('click', avale, { capture: true, once: true }); setTimeout(() => removeEventListener('click', avale, true), 0);   // le relâchement n'est pas un clic
      if (pose && c) { cibles.get(c)!.pose(q); son('pose'); }
    };
    const lache = () => fin(true), annule = () => fin(false), echap = (k: KeyboardEvent) => { if (k.code === 'Escape' && prise) { k.preventDefault(); k.stopImmediatePropagation(); fin(false); } };
    addEventListener('pointermove', bouge); addEventListener('pointerup', lache); addEventListener('pointercancel', annule); addEventListener('keydown', echap, true);
  });
}
const avale = (e: Event) => { e.stopPropagation(); e.preventDefault(); };

/** Clic de souris, ou validation au clavier et à la manette (element.click(), detail 0). */
export const auClavier = (e: MouseEvent) => e.detail === 0;

// ───────────── Confirmation à la cire
export function confirme(titre: string, corps: (Node | string)[], oui: string, fait: () => void) {
  const ferme = () => { rend(); voile.remove(); }, ok = bouton(oui, () => { ferme(); fait(); }, { genre: 'cire', cmd: 'valider' });
  const voile = h('div.ui.f-voile.f-confirme', { onclick: (e: MouseEvent) => { if (e.target === voile) ferme(); } },
    panneau({ titre, fin: true, classe: 'f-confirme-p', pied: [bouton('Annuler', ferme, { genre: 'pierre', cmd: 'retour' }), ok] }, ...corps));
  document.body.append(voile); son('clic');
  const rend = ouvreCouche(voile, { retour: ferme, premier: ok });
}
/** Bouton-icône carré avec son nom en bulle. */
export function puce(icone: string, texte: string, action: () => void): HTMLButtonElement {
  const b = h('button.puce', { type: 'button', onclick: action, 'aria-label': texte }, icon(icone));
  infobulle(b, () => texte);
  return b;
}
