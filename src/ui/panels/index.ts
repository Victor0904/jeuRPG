// Toutes les fenêtres du jeu.
//   const f = creeFenetres({ racine: document.body, sim, acteurs });  await f.pret;
//   f.bascule('personnage')            touche I, N, P…            f.ferme()
//   f.pour(sim.interaction())          touche « interagir » : autel et entrée de donjon ; vrai = ne pas envoyer « interagir » au noyau
//   creeHud(racine, { ouvre: f.service })  le dialogue d'un marchand, d'un forgeron… propose son service et ouvre la fenêtre
//   f.image(dt)                        une fois par image         f.evenement(e)   pour chaque événement de la simulation
import './panels.css';
import './ordres';
import type { SimApi } from '../../sim/api';
import type { SimEvent } from '../../sim/types';
import { lookJoueur } from '../../view/actors/garderobe';
import type { ActorsSystem } from '../../view/actors/index';
import type { Npc } from '../../world/types';
import { loadIcons } from '../icons';
import { aide, cacheBulle, commandes, h, onglets, or, ouvreCouche, panneau, type Cmd, type Onglets } from '../widgets';
import { son, type Ctx, type NomFenetre, type Ouverture, type Vue } from './commun';
import { donjon } from './donjon';
import { ecurie } from './ecurie';
import { forge } from './forge';
import { grimoire } from './grimoire';
import { marchand } from './marchand';
import { personnage } from './personnage';
import { talents } from './talents';
import { Theatre } from './theatre';
import { transmo } from './transmo';
import { autel } from './autel';

export { son, type NomFenetre, type Ouverture, type Son } from './commun';
const VUES: Record<NomFenetre, { titre: string; icone: string; cree: (c: Ctx, o: Ouverture) => Vue }> = {
  personnage: { titre: 'Personnage', icone: 'ui/personnage', cree: personnage }, talents: { titre: 'Talents', icone: 'ui/talents', cree: talents }, grimoire: { titre: 'Grimoire', icone: 'ui/grimoire', cree: grimoire },
  marchand: { titre: 'Marchand', icone: 'pnj/marchand', cree: marchand }, forge: { titre: 'Forge', icone: 'pnj/forge', cree: forge }, transmo: { titre: 'Transmogrification', icone: 'ui/transmo', cree: transmo },
  ecurie: { titre: 'Écurie', icone: 'pnj/ecurie', cree: ecurie }, autel: { titre: 'Autels de voyage', icone: 'poi/autel', cree: autel }, donjon: { titre: 'Donjons', icone: 'poi/donjon', cree: donjon },
};
/** fenêtres du héros : elles partagent un cadre et des onglets */
const HEROS: NomFenetre[] = ['personnage', 'talents', 'grimoire'];
const ROLE: Partial<Record<Npc['role'], NomFenetre>> = { marchand: 'marchand', forge: 'forge', transmo: 'transmo', ecurie: 'ecurie', failles: 'donjon' };
/** ce qui change l'or, le sac ou les niveaux pendant qu'une fenêtre est ouverte */
const REMUE = new Set<SimEvent['t']>(['ramasse', 'niveau', 'sort_debloque', 'quete', 'xp', 'boss_fin']);

export interface Fenetres {
  pret: Promise<void>; readonly ouverte: NomFenetre | null;
  ouvre(n: NomFenetre, o?: Ouverture): void; bascule(n: NomFenetre): void; ferme(): void;
  pour(i: ReturnType<SimApi['interaction']>): boolean; service(role: Npc['role'], npc: string): void;
  image(dt: number): void; evenement(e: SimEvent): void; dispose(): void;
}
/** acteurs : le système des corps, déjà initialisé ; sans lui, les portraits peints remplacent la 3D. fermee : appelé quand la dernière fenêtre se ferme. */
export function creeFenetres(o: { racine: HTMLElement; sim: SimApi; acteurs?: ActorsSystem; ouverte?: () => void; fermee?: () => void }): Fenetres {
  const { sim } = o, theatre = o.acteurs ? new Theatre(o.acteurs, sim.state.cls) : null;
  let nom: NomFenetre | null = null, vue: Vue | null = null, racine: HTMLElement | null = null, corps: HTMLElement | null = null, pied: HTMLElement, tabs: Onglets | null = null, bourse: HTMLElement, rend = () => {}, sale = false;
  const mot = h('div.f-message', { role: 'status' }); let effaceMot = 0;

  const ctx: Ctx = {
    sim, theatre, son,
    ordre(c, s) { const r = sim.cmd(c); if (r.ok) { if (s) son(s); maj(); } else ctx.message(r.why ?? 'Impossible.', 'refus'); return r.ok; },
    message(t, ton) { mot.textContent = t; mot.className = `f-message visible ${ton ?? ''}`; if (ton === 'refus') son('refus'); clearTimeout(effaceMot); effaceMot = window.setTimeout(() => mot.classList.remove('visible'), 2600); },
    maj, ouvre, ferme,
  };
  function maj() { sale = false; bourse?.replaceChildren(or(sim.state.gold)); vue?.maj(); }
  function clavier(e: KeyboardEvent) {
    if (e.repeat || e.ctrlKey || e.altKey || document.querySelector('.f-confirme') || e.target instanceof HTMLInputElement) return;
    if (!vue?.touche?.(e)) { const n = HEROS.find((k) => commandes.clavier[k as Cmd][0] === e.code); if (!n) return; bascule(n); }
    e.preventDefault(); e.stopPropagation();
  }
  function ouvre(n: NomFenetre, opt: Ouverture = {}) {
    const heros = HEROS.includes(n), garde = racine && heros && tabs; if (garde && nom === n) return;
    vue?.ferme?.(); cacheBulle(); rend();
    if (!garde) {
      racine?.remove(); tabs = null; bourse = h('span.f-or'); corps = h('div.f-corps'); pied = h('footer.f-pied');
      const v = VUES[n], croix = h('button.bouton-croix', { onclick: ferme, 'aria-label': 'Fermer', tabIndex: -1 }, h('span.croix'));
      if (heros) tabs = onglets(HEROS.map((k) => ({ id: k, texte: VUES[k].titre, icone: VUES[k].icone })), (k) => { son('onglet'); ouvre(k as NomFenetre); }, n);
      const p = panneau({ classe: 'f-cadre' }, h('header.f-tete', null, tabs ?? h('div.f-titre', null, h('h2', null, opt.pnj?.name ?? v.titre), h('p', null, opt.pnj?.line ? `« ${opt.pnj.line} »` : opt.pnj?.title)), bourse, croix), corps, pied);
      racine = h('div.ui.f-voile', { onpointerdown: (e: PointerEvent) => { if (e.target === racine) ferme(); }, oncontextmenu: (e: Event) => e.preventDefault() }, p); if (n === 'donjon' || n === 'autel' || !heros) p.dataset.seule = '';
      o.racine.append(racine);
      if (!nom) { addEventListener('keydown', clavier, true); o.ouverte?.(); son('ouvre'); }
    } else tabs!.choisit(n);
    nom = n; vue = VUES[n].cree(ctx, opt); racine!.dataset.f = n; corps!.replaceChildren(vue.el); pied!.replaceChildren(aide(...(vue.aide ?? [['valider', 'Choisir'], ['retour', 'Fermer']])), mot); bourse.replaceChildren(or(sim.state.gold));
    rend = ouvreCouche(racine!, { retour: ferme, premier: vue.premier, boutons: { action2: (el) => vue?.boutons?.action2?.(el), action3: (el) => vue?.boutons?.action3?.(el) } }); cacheBulle();
  }
  function ferme() {
    if (!nom) return;
    vue?.ferme?.(); rend(); rend = () => {}; racine?.remove(); racine = vue = tabs = null; nom = null; removeEventListener('keydown', clavier, true); cacheBulle(); son('ferme'); o.fermee?.();
  }
  const bascule = (n: NomFenetre) => (nom === n ? ferme() : ouvre(n));

  return {
    pret: Promise.all([loadIcons(), theatre?.chauffe(lookJoueur(sim.state))]).then(() => {}),
    get ouverte() { return nom; }, ouvre, bascule, ferme,
    pour(i) {
      if (i?.kind === 'donjon') { ouvre('donjon', { id: i.id }); return true; }
      if (i?.kind === 'autel' && !sim.dungeon) ouvre('autel', { id: i.id });   // le noyau reçoit quand même « interagir » : il soigne et retient l'autel
      return false;
    },
    service(role, npc) {
      const f = ROLE[role], p = sim.world.settlements.flatMap((s) => s.npcs).find((x) => x.id === npc); if (!f) return;
      ouvre(f, { id: f === 'donjon' ? 'faille' : npc, pnj: p && { name: p.name, title: VUES[f].titre, line: p.lines?.[0] } });
    },
    image(dt) { if (sale) maj(); vue?.image?.(dt); },
    evenement(e) { if (nom && (REMUE.has(e.t) || (e.t === 'or' && !sale))) sale = true; },
    dispose() { ferme(); theatre?.dispose(); },
  };
}
