// Briques partagées de l'interface : éléments, commandes (touches ou boutons), panneaux, barres, emplacements, infobulles, onglets, focus spatial.
// Les couleurs, polices et matières sont dans theme.css. Racine d'un écran : une <div class="ui">.
import './theme.css';
import { ARMOR_LABEL, OFFHAND_LABEL, RARITY_LABEL, SECONDARY, SET_BY_ID, SLOT_LABEL, TWO_HAND, WEAPON_LABEL, type Secondary } from '../data/items';
import { POWERS } from '../data/powers';
import { canEquip, compare, itemStats, setCounts } from '../sim/inventory';
import type { ActionSlot, Item, PlayerState, Slot, StatKey } from '../sim/types';
import { icon, itemKey, keyGlyph, padGlyph, setIcon } from './icons';

// ───────────── Éléments
type Enfant = Node | string | number | null | undefined | false;
/** h('button.bouton.cire', { onclick, title }, 'Texte', autreElement) : propriétés DOM directes, data-* et aria-* en attributs. */
export function h<K extends keyof HTMLElementTagNameMap>(sel: K | `${K}.${string}`, props?: Record<string, unknown> | null, ...enfants: Enfant[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = sel.split('.'), el = document.createElement(tag) as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(' ');
  for (const k in props) { const v = props[k]; if (v === undefined) continue; if (/^(data|aria)-|^(role|style|for)$/.test(k)) el.setAttribute(k, String(v)); else (el as unknown as Record<string, unknown>)[k] = v; }
  for (const e of enfants) if (e || e === 0) el.append(typeof e === 'number' ? String(e) : e);
  return el;
}
const FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
/** 12 400 ; 3,5 */
export const nombre = (n: number) => FR.format(n);
/** +3,5 ou −2 */
export const signe = (n: number) => (n < 0 ? '−' : '+') + FR.format(Math.abs(n));
/** 45 s ; 2 min 05 ; 1 h 12 */
export const duree = (s: number) => (s < 60 ? `${Math.ceil(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`);
export const or = (n: number) => h('span.or-n', null, nombre(n), icon('ui/or'));

// ───────────── Commandes : la vraie touche du clavier, ou le bouton de manette, selon le dernier périphérique utilisé
export type Cmd = ActionSlot | 'sprint' | 'descendre' | 'personnage' | 'talents' | 'grimoire' | 'quetes' | 'codex' | 'carte' | 'menu' | 'valider' | 'retour' | 'action2' | 'action3' | 'ongletG' | 'ongletD';
export interface Commandes {
  appareil: 'clavier' | 'manette';
  /** codes physiques (event.code, Mouse0…Mouse4) ; plusieurs = à presser ensemble */
  clavier: Record<Cmd, string[]>;
  /** boutons de src/ui/icons.ts (croix, rond, l1…) ; plusieurs = à presser ensemble */
  manette: Record<Cmd, string[]>;
  /** lettre gravée sur le clavier du joueur */
  lettre(code: string): string;
}
let disposition: Map<string, string> | undefined;
export const commandes: Commandes = {
  appareil: 'clavier',
  clavier: {
    leger: ['Mouse0'], lourd: ['Mouse2'], art: ['KeyQ'], s1: ['Digit1'], s2: ['Digit2'], s3: ['Digit3'], s4: ['Digit4'], ult: ['KeyR'], roulade: ['ShiftLeft'], sprint: ['ShiftLeft'], dash: ['KeyF'], saut: ['Space'], descendre: ['KeyC'],
    potion: ['KeyX'], interagir: ['KeyE'], monture: ['KeyG'], verrou: ['Tab'], cibleG: ['Tab'], cibleD: ['Tab'], personnage: ['KeyI'], talents: ['KeyN'], grimoire: ['KeyP'], quetes: ['KeyJ'], codex: ['KeyK'], carte: ['KeyM'], menu: ['Escape'],
    valider: ['Enter'], retour: ['Escape'], action2: ['KeyF'], action3: ['KeyX'], ongletG: ['KeyQ'], ongletD: ['KeyE'],
  },
  manette: {
    leger: ['r1'], lourd: ['r2'], art: ['l2', 'r1'], s1: ['l2', 'carre'], s2: ['l2', 'triangle'], s3: ['l2', 'rond'], s4: ['l2', 'croix'], ult: ['l2', 'r2'], roulade: ['rond'], sprint: ['rond'], dash: ['l1'], saut: ['croix'], descendre: ['l2'],
    potion: ['triangle'], interagir: ['carre'], monture: ['haut'], verrou: ['r3'], cibleG: ['gauche'], cibleD: ['droite'], personnage: ['bas'], talents: ['options'], grimoire: ['options'], quetes: ['options'], codex: ['options'], carte: ['pave'], menu: ['options'],
    valider: ['croix'], retour: ['rond'], action2: ['carre'], action3: ['triangle'], ongletG: ['l1'], ongletD: ['r1'],
  },
  lettre: (c) => (/^Digit/.test(c) ? c.slice(5) : { Escape: 'Échap', Backspace: 'Retour', ControlLeft: 'Ctrl', AltLeft: 'Alt', CapsLock: 'Verr' }[c] ?? (disposition?.get(c)?.toUpperCase() || c.replace(/^(Key|Numpad)/, ''))),
};
type Clavier = Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } };
if (typeof navigator !== 'undefined') void (navigator as Clavier).keyboard?.getLayoutMap().then((m) => { disposition = m; dessineTouches(); }, () => {});

function dessine(el: HTMLElement) {
  const c = el.dataset.cmd as Cmd, pad = commandes.appareil === 'manette';
  el.replaceChildren(...commandes[commandes.appareil][c].map((b) => (pad ? padGlyph(b) : keyGlyph(b, commandes.lettre(b)))));
}
const dessineTouches = () => { document.documentElement.dataset.appareil = commandes.appareil; for (const el of document.querySelectorAll<HTMLElement>('.cmd')) dessine(el); };
/** Le glyphe d'une commande ; se redessine seul quand le joueur change de périphérique ou de touches. */
export function touche(c: Cmd): HTMLElement { const el = h('span.cmd', { 'data-cmd': c }); dessine(el); return el; }
/** Branché par src/input : touches redéfinies, disposition du clavier, périphérique. */
export function brancheCommandes(o: Partial<Commandes>) { Object.assign(commandes, o); dessineTouches(); }
/** À appeler à chaque entrée du joueur ; ne fait rien si le périphérique n'a pas changé. */
export function utilise(appareil: Commandes['appareil']) { if (commandes.appareil !== appareil) brancheCommandes({ appareil }); }
/** Ligne d'aide en bas d'un écran : aide(['valider', 'Équiper'], ['retour', 'Fermer']) */
export const aide = (...l: [Cmd, string][]) => h('div.aide', null, ...l.map(([c, t]) => h('span', null, touche(c), t)));

// ───────────── Panneau, bouton
export interface Panneau extends HTMLDivElement { corps: HTMLDivElement }
/** Fenêtre de cuir (défaut), de parchemin ou d'ardoise. fin : petit cadre. ferme : ajoute une croix. */
export function panneau(o: { titre?: Enfant; icone?: string; matiere?: 'cuir' | 'parchemin' | 'ardoise'; fin?: boolean; classe?: string; ferme?: () => void; pied?: Enfant[] }, ...contenu: Enfant[]): Panneau {
  const corps = h('div.panneau-corps', null, ...contenu);
  const p = h('div.panneau', { role: 'group' }, (o.titre || o.ferme) && h('div.panneau-titre', null, o.icone && icon(o.icone), h('h2', null, o.titre),
    o.ferme && h('button.bouton-croix', { onclick: o.ferme, 'aria-label': 'Fermer', tabIndex: -1 }, icon('ui/croix'))), corps, o.pied && h('div.panneau-pied', null, ...o.pied)) as unknown as Panneau;
  if (o.matiere) p.classList.add(o.matiere);
  if (o.fin) p.classList.add('fin');
  if (o.classe) p.classList.add(...o.classe.split(' '));
  p.corps = corps;
  return p;
}
/** genre : cire = confirmation importante, pierre = secondaire. non : raison pour laquelle l'action est impossible (grisé, expliqué au survol). */
export function bouton(texte: Enfant, action: () => void, o: { icone?: string; genre?: 'cire' | 'pierre'; cmd?: Cmd; non?: string } = {}): HTMLButtonElement {
  const b = h('button.bouton', { type: 'button', onclick: () => { if (!o.non) action(); }, 'aria-disabled': o.non ? 'true' : undefined }, o.icone && icon(o.icone), texte, o.cmd && touche(o.cmd));
  if (o.genre) b.classList.add(o.genre);
  if (o.non) infobulle(b, () => o.non!);
  return b;
}

// ───────────── Barre
export interface Barre { el: HTMLDivElement; /** part et bouclier de 0 à 1. N'écrit que ce qui change ; aucun recalcul de mise en page (sauf texte). */ met(part: number, texte?: string, bouclier?: number): void; couleur(c: string): void }
export function barre(couleur: string, o: { fine?: boolean; nue?: boolean; encoches?: boolean; trace?: boolean; classe?: string } = {}): Barre {
  const plein = h('i.barre-plein'), trace = o.trace === false ? null : h('i.barre-trace'), bouc = h('i.barre-bouclier'), txt = h('span.barre-texte'), t = document.createTextNode('');
  txt.append(t);
  const el = h('div.barre', { style: `--c:${couleur}` }, h('div.barre-fond', null, trace, plein, bouc, o.encoches !== false && h('span.barre-encoches')), txt);
  if (o.fine) el.classList.add('fine'); if (o.nue) el.classList.add('nue'); if (o.classe) el.classList.add(...o.classe.split(' '));
  let p = -1, b = -1, s = '', c = couleur;
  const x = (k: number) => `translateX(${(-100 * (1 - k)).toFixed(2)}%)`;
  return { el,
    met(part, texte = '', bouclier = 0) {
      const q = Math.round(Math.max(0, Math.min(1, part || 0)) * 2000) / 2000, r = Math.round(Math.max(0, Math.min(1, bouclier)) * 500) / 500;
      if (q !== p) { plein.style.transform = x(q); if (trace) { trace.style.transitionDuration = q > p ? '0s' : ''; trace.style.transform = x(q); } p = q; }
      if (r !== b) { bouc.style.transform = x(r); b = r; }
      if (texte !== s) t.data = s = texte;
    },
    couleur(n) { if (n !== c) el.style.setProperty('--c', (c = n)); } };
}

// ───────────── Emplacement d'objet
export interface Case extends HTMLButtonElement { met(it: Item | null, o?: { n?: number; vide?: Slot | 'potion' | 'sort'; fleche?: 'mieux' | 'pire' | null; interdit?: boolean }): void }
/** Case de sac, d'équipement ou de butin : cadre de rareté, niveau de forge, quantité, flèche de comparaison. L'infobulle se branche avec infobulle(). */
export function emplacement(it: Item | null = null, o?: Parameters<Case['met']>[1]): Case {
  const c = h('button.case', { type: 'button' }) as Case;
  c.met = (x, p = {}) => {
    c.replaceChildren(); c.dataset.r = x?.rarity ?? ''; c.classList.toggle('interdit', !!p.interdit); c.setAttribute('aria-label', x ? x.name : 'Emplacement vide');
    if (x) c.append(icon(itemKey(x))); else if (p.vide) c.append(icon('vide/' + p.vide));
    if (x?.upgrade) c.append(h('span.case-plus', null, '+' + x.upgrade));
    if (p.n && p.n > 1) c.append(h('span.case-n', null, p.n));
    if (p.fleche) c.append(setIcon(h('span.icone.case-fleche'), 'ui/' + p.fleche));
  };
  c.met(it, o);
  return c;
}
/** « mieux », « pire » ou null : dégâts et survie réunis, si le héros peut porter l'objet. */
export function verdict(st: PlayerState, it: Item): 'mieux' | 'pire' | null {
  if (!canEquip(st, it).ok) return null;
  const c = compare(st, it), n = c.degats + c.survie;
  return Math.abs(n) < 0.15 ? null : n > 0 ? 'mieux' : 'pire';
}

// ───────────── Infobulles
let bulle: HTMLDivElement | null = null, source: HTMLElement | null = null;
export function cacheBulle() { source = null; bulle?.classList.remove('visible'); }
/** Montre une bulle à côté d'un élément, du côté où il y a la place. */
export function montreBulle(el: HTMLElement, contenu: Node | string) {
  bulle ??= document.body.appendChild(h('div.bulle', { role: 'tooltip' }));
  source = el;
  bulle.replaceChildren(typeof contenu === 'string' ? h('div.bulle-carte.texte', null, contenu) : contenu);
  const r = el.getBoundingClientRect(), L = bulle.offsetWidth, H = bulle.offsetHeight, m = 10, large = innerWidth, haut = innerHeight;
  const x = r.right + m + L <= large - 4 ? r.right + m : r.left - m - L >= 4 ? r.left - m - L : Math.max(4, Math.min(large - L - 4, r.left + r.width / 2 - L / 2));
  const cote = x >= r.right || x + L <= r.left, y = cote ? r.top - 4 : r.top - m - H >= 4 ? r.top - m - H : r.bottom + m;
  bulle.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(4, Math.min(haut - H - 4, y)))}px)`;
  bulle.classList.add('visible');
}
/** Branche une infobulle au survol et au focus. contenu est appelé à chaque ouverture ; null = rien à montrer. */
export function infobulle(el: HTMLElement, contenu: () => Node | string | null) {
  const ouvre = () => { const c = contenu(); if (c) montreBulle(el, c); }, ferme = () => { if (source === el) cacheBulle(); };
  el.addEventListener('mouseenter', ouvre); el.addEventListener('focus', ouvre);
  el.addEventListener('mouseleave', ferme); el.addEventListener('blur', ferme); el.addEventListener('pointerdown', ferme);
}

export const NOM_STAT: Record<StatKey, string> = { puissance: 'Puissance', vie: 'Vie', armure: 'Armure', ...(Object.fromEntries(Object.entries(SECONDARY).map(([k, s]) => [k, s.label])) as Record<Secondary, string>) };
const PCT = (s: StatKey) => (s === 'puissance' || s === 'vie' || s === 'armure' || s === 'endurance' ? '' : ' %');
export const valeurStat = (s: StatKey, v: number) => signe(v) + PCT(s);
export const typeObjet = (it: Item) => it.weapon ? WEAPON_LABEL[it.weapon] + (TWO_HAND.has(it.weapon) && !/deux mains/i.test(WEAPON_LABEL[it.weapon]) ? ', à deux mains' : '') : it.offhand ? OFFHAND_LABEL[it.offhand] : SLOT_LABEL[it.slot] + (it.armor ? `, ${ARMOR_LABEL[it.armor].toLowerCase()}` : '');

function carteObjet(it: Item, st?: PlayerState, porte = false, prix?: number): HTMLElement {
  const stats = itemStats(it), cles = Object.keys(NOM_STAT) as StatKey[], pw = it.power ? POWERS[it.power] : undefined, ens = it.set ? SET_BY_ID[it.set] : undefined;
  const can = st && !porte ? canEquip(st, it) : null, pieces = ens && st ? (setCounts(st)[ens.id] ?? 0) : 0;
  const grille = h('div.bulle-stats');
  for (const k of cles) if (stats[k]) { const gros = !PCT(k) && k !== 'endurance'; grille.append(h('b', { className: gros ? 'maj' : 'sec' }, valeurStat(k, stats[k]!)), h('span', { className: gros ? 'maj' : 'sec' }, NOM_STAT[k])); }
  return h('div.bulle-carte', { 'data-r': it.rarity }, porte && h('span.bulle-porte', null, 'Équipé'),
    h('div.bulle-tete', null, emplacement(it), h('div', null, h('h3', null, it.name), h('p', null, `${RARITY_LABEL[it.rarity]} · ${typeObjet(it)}`), h('p', null, `Niveau d’objet ${it.ilvl}`))),
    grille,
    pw && h('div.bulle-bloc.bulle-pouvoir', null, h('b', null, pw.name), h('p', null, pw.desc)),
    ens && h('div.bulle-bloc.bulle-ens', null, h('b', null, `Ensemble ${ens.name} (${pieces} porté${pieces > 1 ? 's' : ''})`), h('p', { className: pieces >= 2 ? 'actif' : '' }, `2 pièces : ${ens.two.desc}`), h('p', { className: pieces >= 4 ? 'actif' : '' }, `4 pièces : ${ens.four.desc}`)),
    it.flavor && h('p.bulle-bloc.bulle-saveur', null, `« ${it.flavor.replace(/^«\s*|\s*»$/g, '')} »`),
    h('div.bulle-bloc.bulle-pied', null, can && !can.ok ? h('span.non', null, can.why) : h('span', null, it.reqLevel > 1 ? `Niveau ${it.reqLevel} requis` : ''), or(prix ?? it.value)));
}
/** Bulle complète d'un objet. Avec st : exigences, ensemble porté, et comparaison avec l'objet équipé (carte voisine et écarts). prix : à la place de la valeur de revente. */
export function bulleObjet(it: Item, st?: PlayerState, o: { prix?: number; porte?: boolean } = {}): DocumentFragment {
  const f = document.createDocumentFragment(), carte = carteObjet(it, st, o.porte, o.prix);
  f.append(carte);
  if (!st || o.porte || Object.values(st.equip).some((x) => x?.uid === it.uid) || !canEquip(st, { ...it, reqLevel: 1 }).ok) return f;
  const c = compare(st, it), gain = (nom: string, v: number) => h('span', { className: v > 0 ? 'plus' : v < 0 ? 'moins' : '' }, v ? icon(v > 0 ? 'ui/mieux' : 'ui/pire') : null, `${nom} ${signe(v)} %`);
  carte.append(h('div.bulle-bloc', null, h('div.bulle-gain', null, gain('Dégâts', c.degats), gain('Survie', c.survie)),
    c.stats.length && h('div.bulle-ecarts', null, ...c.stats.flatMap((x) => { const cl = x.diff > 0 ? 'plus' : 'moins'; return [h('b', { className: cl }, valeurStat(x.stat, x.diff)), h('span', { className: cl }, NOM_STAT[x.stat])]; })),
    c.also && h('p.non', null, `Range aussi : ${c.also.name}`)));
  if (c.current) f.append(carteObjet(c.current, st, true));
  return f;
}

// ───────────── Onglets
export interface Onglets extends HTMLDivElement { choisit(id: string): void; actif: string }
/** Barre d'onglets. L1 / R1 (ou les commandes ongletG et ongletD) passent de l'un à l'autre quand la couche de focus en contient une. */
export function onglets(liste: { id: string; texte: string; icone?: string }[], change: (id: string) => void, actif = liste[0]?.id ?? ''): Onglets {
  const el = h('div.onglets', { role: 'tablist' }) as unknown as Onglets;
  for (const o of liste) el.append(h('button.onglet', { type: 'button', role: 'tab', 'data-id': o.id, onclick: () => el.choisit(o.id) }, o.icone && icon(o.icone), o.texte));
  const marque = () => { for (const b of el.children) b.setAttribute('aria-selected', String((b as HTMLElement).dataset.id === el.actif)); };
  el.choisit = (id) => { if (id === el.actif) return; el.actif = id; marque(); change(id); };
  el.actif = actif; marque();
  return el;
}

// ───────────── Focus spatial : flèches, croix directionnelle ou stick
export type Dir = 'haut' | 'bas' | 'gauche' | 'droite';
export interface Rect { left: number; top: number; right: number; bottom: number }
/** Indice du voisin dans une direction, -1 s'il n'y en a pas : le plus proche, l'écart de côté comptant plus que la distance. */
export function voisin(r: Rect[], i: number, d: Dir): number {
  const a = r[i], vert = d === 'haut' || d === 'bas', s = d === 'bas' || d === 'droite' ? 1 : -1; let best = -1, score = Infinity;
  const [p0, p1, q0, q1] = vert ? (['top', 'bottom', 'left', 'right'] as const) : (['left', 'right', 'top', 'bottom'] as const);
  for (let k = 0; k < r.length; k++) {
    if (k === i) continue;
    const b = r[k], centre = ((b[p0] + b[p1]) - (a[p0] + a[p1])) * 0.5 * s;
    if (centre < 2) continue;
    const loin = Math.max(0, s > 0 ? b[p0] - a[p1] : a[p0] - b[p1]), cote = Math.max(0, b[q0] - a[q1], a[q0] - b[q1]), axe = Math.abs(b[q0] + b[q1] - a[q0] - a[q1]) * 0.5;
    if (cote > 0 && cote > centre * 3) continue;
    const v = loin + centre * 0.15 + cote * 2.4 + axe * 0.3;
    if (v < score) { score = v; best = k; }
  }
  return best;
}
interface Couche { el: HTMLElement; retour?: () => void; boutons?: Partial<Record<'action2' | 'action3', (cible: HTMLElement) => void>>; avant: Element | null }
const couches: Couche[] = [];
const VISE = 'button:not([tabindex="-1"]), [tabindex]:not([tabindex="-1"]), input, select, textarea, a[href]';
const cibles = (c: Couche) => [...c.el.querySelectorAll<HTMLElement>(VISE)].filter((e) => !(e as HTMLButtonElement).disabled && e.checkVisibility({ visibilityProperty: true }));

/** Déplace le focus dans la couche du dessus. */
export function bouge(d: Dir) {
  const c = couches.at(-1); if (!c) return;
  const l = cibles(c), i = l.indexOf(document.activeElement as HTMLElement), a = l[i] as HTMLInputElement | undefined;
  if (a?.type === 'range' && (d === 'gauche' || d === 'droite')) { if (d === 'droite') a.stepUp(); else a.stepDown(); a.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (a instanceof HTMLSelectElement && (d === 'gauche' || d === 'droite')) { a.selectedIndex = Math.max(0, Math.min(a.options.length - 1, a.selectedIndex + (d === 'droite' ? 1 : -1))); a.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const n = i < 0 ? 0 : voisin(l.map((e) => e.getBoundingClientRect()), i, d);
  if (l[n]) { l[n].focus({ preventScroll: true }); l[n].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
function onglet(pas: 1 | -1) { const o = couches.at(-1)?.el.querySelector<Onglets>('.onglets'); if (!o) return; const b = [...o.children] as HTMLElement[], i = b.findIndex((x) => x.dataset.id === o.actif), n = b[(i + pas + b.length) % b.length]; n?.click(); n?.focus({ preventScroll: true }); }
function presse(b: 'action2' | 'action3') { const c = couches.at(-1), a = document.activeElement; if (c && a instanceof HTMLElement && c.el.contains(a)) c.boutons?.[b]?.(a); }

/** Donne le clavier et la manette à un écran ouvert ; les écrans s'empilent. Renvoie la fermeture, qui rend le focus à l'écran d'avant.
 *  retour : Échap ou rond. action2 et action3 : carré et triangle (touches de commandes.clavier) sur l'élément qui a le focus. */
export function ouvreCouche(el: HTMLElement, o: { retour?: () => void; premier?: HTMLElement | null; boutons?: Couche['boutons'] } = {}): () => void {
  const c: Couche = { el, retour: o.retour, boutons: o.boutons, avant: document.activeElement };
  couches.push(c);
  if (couches.length === 1) { document.addEventListener('keydown', clavier, true); avant = lit(); requestAnimationFrame(boucle); }
  (o.premier ?? cibles(c)[0])?.focus({ preventScroll: true });
  return () => {
    const i = couches.indexOf(c); if (i < 0) return;
    couches.splice(i, 1); cacheBulle();
    if (!couches.length) { document.removeEventListener('keydown', clavier, true); (document.activeElement as HTMLElement | null)?.blur(); } else (c.avant as HTMLElement | null)?.focus?.({ preventScroll: true });
  };
}
/** vrai quand un écran a pris les commandes : le jeu doit ignorer les siennes */
export const coucheOuverte = () => couches.length > 0;

const FLECHES: Record<string, Dir> = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite' };
function clavier(e: KeyboardEvent) {
  const c = couches.at(-1)!, a = document.activeElement as HTMLInputElement | null, saisie = a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && !/range|checkbox|radio|button/.test(a.type)), K = commandes.clavier, d = FLECHES[e.code];
  utilise('clavier');
  if (e.code === K.retour[0]) { if (!c.retour) return; c.retour(); } 
  else if (d && !(saisie && (d === 'gauche' || d === 'droite'))) bouge(d);
  else if (saisie || e.ctrlKey || e.altKey || e.repeat) return;
  else if (e.code === K.ongletG[0]) onglet(-1);
  else if (e.code === K.ongletD[0] && c.el.querySelector('.onglets')) onglet(1);
  else if (e.code === K.action2[0]) presse('action2');
  else if (e.code === K.action3[0]) presse('action3');
  else return;
  e.preventDefault(); e.stopPropagation();
}
// Manette (disposition standard) : lue ici tant qu'un écran est ouvert, avec répétition des directions
const lit = () => { const p = navigator.getGamepads?.().find((g) => g?.connected); return p ? { b: p.buttons.map((x) => x.pressed), a: [...p.axes] } : null; };
let avant: ReturnType<typeof lit> = null, tenu: Dir | null = null, prochain = 0;
function boucle(t: number) {
  if (!couches.length) return;
  requestAnimationFrame(boucle);
  const p = lit(), v = avant; avant = p;
  if (!p) return;
  const neuf = (i: number) => p.b[i] && !v?.b[i], [x = 0, y = 0, , ry = 0] = p.a;
  if (p.b.some(Boolean) || Math.abs(x) + Math.abs(y) > 0.6) utilise('manette');
  const d: Dir | null = p.b[12] || y < -0.6 ? 'haut' : p.b[13] || y > 0.6 ? 'bas' : p.b[14] || x < -0.6 ? 'gauche' : p.b[15] || x > 0.6 ? 'droite' : null;
  if (d !== tenu) { tenu = d; prochain = t + 340; if (d) bouge(d); } else if (d && t > prochain) { prochain = t + 105; bouge(d); }
  if (Math.abs(ry) > 0.25) { const z = document.activeElement?.closest('.defile') ?? couches.at(-1)!.el.querySelector('.defile'); z?.scrollBy(0, ry * 16); }
  if (neuf(0)) (document.activeElement as HTMLElement | null)?.click?.();
  else if (neuf(1)) couches.at(-1)?.retour?.();
  else if (neuf(2)) presse('action2'); else if (neuf(3)) presse('action3');
  else if (neuf(4)) onglet(-1); else if (neuf(5)) onglet(1);
}
