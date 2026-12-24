// Écran titre : logo, fond vivant, continuer, nouvelle partie, trois emplacements, options, crédits.
import { CLASSES } from '../../data/classes';
import { CHAPTERS } from '../../data/quests';
import { nextMain } from '../../sim/quests';
import { deleteSlot, exportFile, importFile, listSlots, saveSlot, type SaveSlot, type SlotInfo } from '../../sim/save';
import type { PlayerState, ZoneId } from '../../sim/types';
import { confirme, son } from '../panels/commun';
import { aide, bouton, commandes, h, infobulle, touche } from '../widgets';
import { emblemeClasse, fondImage, ouvreEcran, quiEst, sonorise, tempsJeu, type Ecran } from './commun';
import { creeFond } from './fond';
import { vueGenerique } from './generique';

export interface OptionsTitre {
  /** une partie existante a été choisie */ joue(slot: SaveSlot, etat: PlayerState): void;
  /** nouvelle partie dans cet emplacement : ouvrir la création du personnage */ cree(slot: SaveSlot): void;
  options(): void;
  /** point d'accroche : une vue du monde en direct (toile de la scène) remplace l'illustration */ scene?: HTMLElement | null;
  /** saute « Appuyez sur une touche » (retour depuis une partie) */ direct?: boolean;
  version?: string;
}
const chapitre = (s: PlayerState): { titre: string; zone: ZoneId } => { const q = nextMain(s), n = q?.chapter, c = n ? CHAPTERS[n - 1] : undefined; return c ? { titre: `Chapitre ${n} · ${c.name}`, zone: q!.zone } : { titre: 'Les sept lanternes brûlent', zone: 'hautebrise' }; };
const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function creeTitre(racine: HTMLElement, o: OptionsTitre): Ecran {
  const vue = h('div.titre-vue'), fond = o.scene ? null : creeFond('titre', { soleil: [0.607, 0.262] }), message = h('p.titre-message', { role: 'status' });
  const el = sonorise(h('div.ui.ecran.titre', null, fond?.el ?? h('div.fond', null, o.scene!), h('div.titre-ombre'), h('img.logo', { src: 'assets/icones/logo.webp', alt: 'Les Marches d’Ambrelune', draggable: false }), vue, message,
    h('p.titre-version', null, o.version ?? '')));
  const vie = new AbortController(); let vitrine: Promise<typeof import('./heros3d')> | null = null;
  /** le héros de la création demande quelques secondes : il se prépare derrière l'écran titre s'il n'y a pas de partie, sinon dès qu'on vise « Nouvelle partie » */
  const prepare = () => { vitrine ??= import('./heros3d'); vitrine.then((m) => m.prepareVitrine()).catch(() => {}); };
  const reprend = (n: SaveSlot, s: PlayerState) => { void vitrine?.then((m) => m.jetteVitrine()); o.joue(n, s); };
  let ici: 'accueil' | 'menu' | 'places' | 'credits' = 'accueil', pourQuoi: 'charge' | 'neuve' = 'charge';
  const dit = (t: string) => { message.textContent = t; };
  const montre = (ou: typeof ici, contenu: HTMLElement, premier?: HTMLElement | null) => { ici = ou; el.dataset.vue = ou; dit(''); vue.replaceChildren(contenu); (premier ?? vue.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); };
  const choix = (texte: string, sous: string | null, f: () => void) => h('button.titre-choix', { type: 'button', onclick: f }, h('span', null, texte), sous && h('small', null, sous));

  const geste = (texte: string, quoi: string, f: () => void) => { const b = h('button.partie-geste', { type: 'button', onclick: f }, texte); infobulle(b, () => quoi); return b; };
  const parties = () => listSlots().filter((s): s is SlotInfo & { state: PlayerState } => !!s.state);
  function menu(sur?: string) {
    const P = parties(), der = P.sort((a, b) => (b.saved ?? 0) - (a.saved ?? 0))[0], l: HTMLElement[] = [];
    if (der) l.push(choix('Continuer', `${der.state.name}, niveau ${der.state.level} · ${chapitre(der.state).titre}`, () => reprend(der.slot, der.state)));
    const nouvelle = choix('Nouvelle partie', null, neuve); for (const e of ['focus', 'pointerenter']) nouvelle.addEventListener(e, prepare, { once: true });
    l.push(nouvelle, choix('Parties sauvegardées', null, () => places('charge')), choix('Options', null, o.options), choix('Crédits', null, credits));
    montre('menu', h('nav.titre-menu', { 'aria-label': 'Menu principal' }, ...l), l.find((b) => b.textContent!.startsWith(sur ?? '\0')) ?? l[0]);
  }
  function neuve() { const libre = listSlots().find((s) => s.empty); if (libre) o.cree(libre.slot); else places('neuve'); }

  function places(quoi: typeof pourQuoi, sur = 0) {
    pourQuoi = quoi;
    const L = listSlots(), cartes = L.map((s) => carte(s));
    montre('places', h('section.parties', null, h('h2', null, quoi === 'neuve' ? 'Quel emplacement remplacer ?' : 'Parties sauvegardées'), ...cartes, h('div.parties-pied', null, bouton('Retour', () => menu(quoi === 'neuve' ? 'Nouvelle' : 'Parties'), { genre: 'pierre', cmd: 'retour' }))), cartes[sur].querySelector('button'));
  }
  function carte(s: SlotInfo): HTMLElement {
    const st = s.state;
    if (!st) {
      const abime = !!s.damaged;
      return h('article.partie.vide', null, h('button.partie-joue', { type: 'button', onclick: () => o.cree(s.slot) }, h('span.partie-n', null, s.slot), h('span.partie-texte', null, h('b', null, abime ? 'Sauvegarde illisible' : 'Emplacement libre'), h('span', null, abime ? s.damaged! : 'Commencer une nouvelle partie ici'))),
        h('div.partie-actions', null, geste('Importer', 'Reprendre une partie depuis un fichier', () => importe(s.slot)), abime && geste('Effacer', 'Effacer cette sauvegarde illisible', () => efface(s))));
    }
    const c = chapitre(st);
    return h('article.partie', { style: fondImage(c.zone) }, h('button.partie-joue', { type: 'button', onclick: () => (pourQuoi === 'neuve' ? remplace(s, st) : reprend(s.slot, st)) }, emblemeClasse(st.cls), h('span.partie-texte', null, h('b', null, st.name, h('em', { style: `--classe:${CLASSES[st.cls].color}` }, `Niveau ${st.level}`)), h('span', null, quiEst(st)), h('span', null, c.titre), h('span.partie-date', null, `${tempsJeu(st.playtime)} de jeu${s.saved ? `, le ${DATE.format(s.saved)}` : ''}`))),
      h('div.partie-actions', null, geste('Exporter', 'Garder une copie en fichier', () => exporte(st)), geste('Importer', 'Remplacer par une partie en fichier', () => importe(s.slot)), geste('Supprimer', 'Effacer cette partie', () => efface(s))));
  }
  const remplace = (s: SlotInfo, st: PlayerState) => confirme('Recommencer ici ?', [h('p', null, `${st.name}, niveau ${st.level}, sera remplacé dès que la nouvelle aventure sera sauvegardée. Exportez d’abord la partie si vous y tenez.`)], 'Recommencer', () => o.cree(s.slot));
  const efface = (s: SlotInfo) => confirme('Supprimer cette partie ?', [h('p', null, s.state ? `${s.state.name}, niveau ${s.state.level}, ${tempsJeu(s.state.playtime)} de jeu. On n’oublie pas un nom à moitié : c’est définitif.` : 'Le fichier abîmé sera effacé.')], 'Supprimer', () => { deleteSlot(s.slot); places(pourQuoi, s.slot - 1); dit('Partie supprimée.'); });
  function exporte(st: PlayerState) { exportFile(st); dit('Fichier de sauvegarde enregistré dans vos téléchargements.'); }
  function importe(n: SaveSlot) {
    const i = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
      const f = i.files?.[0]; if (!f) return; const r = await importFile(f); if (!r.ok) { son('refus'); return dit(r.why); }
      const pose = () => { const w = saveSlot(n, r.state); places('charge', n - 1); dit(w.ok ? `${r.state.name} est de retour.` : w.why ?? 'Sauvegarde impossible.'); }, la = listSlots()[n - 1].state;
      if (la) confirme('Remplacer cette partie ?', [h('p', null, `${la.name}, niveau ${la.level}, laissera sa place à ${r.state.name}, niveau ${r.state.level}.`)], 'Remplacer', pose); else pose();
    } }); i.click();
  }
  function credits() { const g = vueGenerique(), b = bouton('Retour', () => menu('Crédits'), { genre: 'pierre', cmd: 'retour' }); montre('credits', h('section.titre-credits', null, h('div.defile', { tabIndex: 0 }, g), h('div.parties-pied', null, b)), b); }

  function accueil() {
    const b = h('button.titre-accueil', { type: 'button', onclick: () => { son('entree'); menu(); } }, 'Appuyez sur ', h('span.t-clavier', null, 'une touche'), h('span.t-manette', null, touche('valider')));
    const tout = (e: KeyboardEvent) => { if (ici !== 'accueil' || e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(e.key)) return; commandes.appareil = 'clavier'; e.preventDefault(); e.stopImmediatePropagation(); b.click(); };
    addEventListener('keydown', tout, { capture: true, signal: vie.signal }); el.addEventListener('pointerdown', () => { if (ici === 'accueil') b.click(); }); montre('accueil', b, b);
  }
  const ecran = ouvreEcran(racine, el, { retour: () => { if (ici === 'places') menu(pourQuoi === 'neuve' ? 'Nouvelle' : 'Parties'); else if (ici === 'credits') menu('Crédits'); }, fin: () => { vie.abort(); setTimeout(() => fond?.detruit(), 260); } });
  el.append(h('div.titre-aide', null, aide(['valider', 'Choisir'])));
  if (o.direct) menu(); else accueil();
  if (!parties().length) prepare();
  return ecran;
}
