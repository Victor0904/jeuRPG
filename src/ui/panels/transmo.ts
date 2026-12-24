// Transmogrification : on essaie autant d'apparences qu'on veut sur le héros, on ne paie qu'en validant.
import { SLOT_LABEL } from '../../data/items';
import { looksFor, transmoCost } from '../../sim/inventory';
import type { PlayerState, Slot } from '../../sim/types';
import { lookJoueur } from '../../view/actors/garderobe';
import { icon, itemKey } from '../icons';
import { bouton, h, infobulle, nombre, or } from '../widgets';
import { bulle, confirme, type Ctx, type Ouverture, type Vue } from './commun';
import { cadreHeros, pucesHeros } from './personnage';

const PIECES: Slot[] = ['tete', 'epaules', 'cape', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds', 'arme', 'gauche'];
let etiquettes: Record<string, { label?: string }> | null = null;
const lit = () => Promise.all(['armures', 'armes'].map(async (f) => (await fetch(`assets/equipement/catalogue.${f}.json`)).json())).then((l) => { etiquettes = Object.assign({}, ...l); });

export function transmo(ctx: Ctx, _o: Ouverture): Vue {
  const { sim } = ctx, st = () => sim.state; let slot: Slot = 'torse', habit = '';
  /** choix en attente : null = apparence d'origine */
  const essai = new Map<Slot, string | null>();
  const futur = (): PlayerState => { const t = { ...st().transmo }; for (const [s, m] of essai) if (m === null) delete t[s]; else t[s] = m; return { ...st(), transmo: t }; };
  const actuel = (s: Slot) => (essai.has(s) ? essai.get(s)! : st().transmo[s] ?? null);
  const nomDe = (m: string) => etiquettes?.[m]?.label ?? m;
  const places = PIECES.map((s) => { const b = h('button.case', { type: 'button', 'aria-label': SLOT_LABEL[s], onclick: () => { slot = s; ctx.son('onglet'); maj(); } }); b.addEventListener('focus', () => { if (slot !== s && st().equip[s]) { slot = s; maj(); } });
    infobulle(b, () => { const it = st().equip[s], m = actuel(s); return bulle(SLOT_LABEL[s], h('p', null, !it ? 'Rien n’est porté ici.' : m ? `${it.name}, sous l’apparence « ${nomDe(m)} »` : it.name)); }); return { s, b }; });
  const grille = h('div.looks.defile'), titre = h('h3'), compte = h('span.doux'), total = h('div.cout'), appliquer = bouton('Appliquer', valide, { genre: 'cire' }), annuler = bouton('Tout annuler', () => { essai.clear(); ctx.son('retire'); maj(); }, { genre: 'pierre' });

  function essaie(m: string | null) { const deja = st().transmo[slot] ?? null; if (m === deja) essai.delete(slot); else essai.set(slot, m); ctx.son('pose'); maj(); }
  const cout = () => [...essai.values()].filter((m) => m !== null).length * transmoCost(st());
  function valide() {
    if (!essai.size) return ctx.message('Rien à changer.', 'refus'); if (st().gold < cout()) return ctx.message('Pas assez d’or.', 'refus');
    const fait = () => { for (const [s, m] of [...essai]) if (sim.cmd({ t: 'transmo', slot: s, model: m }).ok) essai.delete(s); ctx.son('transmo'); ctx.theatre?.eclat('#c98be0'); ctx.message('Nouvelle apparence adoptée.', 'succes'); ctx.maj(); };
    confirme('Adopter cette apparence ?', [h('p', null, `${essai.size} emplacement${essai.size > 1 ? 's' : ''}, pour `, or(cout()), '. Les statistiques ne changent pas.')], 'Adopter', fait);
  }
  function maj() {
    const s0 = st(), it = s0.equip[slot], l = looksFor(s0, slot), m = actuel(slot), prix = transmoCost(s0);
    for (const { s, b } of places) { const x = s0.equip[s], a = actuel(s); b.replaceChildren(x ? icon(a ? cle(s, a) : itemKey(x)) : icon('vide/' + s), ...(essai.has(s) ? [h('span.case-essai')] : [])); b.dataset.r = x ? (a ? 'epique' : x.rarity) : ''; b.classList.toggle('choisi', s === slot); b.disabled = !x; }
    titre.textContent = SLOT_LABEL[slot]; compte.textContent = l.length > 1 ? `${l.length} apparences débloquées` : `${l.length} apparence débloquée`;
    const tuile = (mod: string | null, nom: string, ic: string) => { const b = h('button.look', { type: 'button', 'data-m': mod ?? '', 'aria-pressed': String(mod === m), onclick: () => essaie(mod) }, h('span.case', { 'data-r': mod === m ? 'laiton' : '' }, icon(ic)), h('span', null, nom)); return b; };
    const garde = (document.activeElement as HTMLElement | null)?.dataset.m;
    grille.replaceChildren(...(it ? [tuile(null, 'Apparence d’origine', itemKey(it)), ...l.filter((x) => x !== it.look.model).map((x) => tuile(x, nomDe(x), cle(slot, x)))] : [h('p.doux', null, 'Rien n’est porté ici.')]));
    if (garde !== undefined) grille.querySelector<HTMLElement>(`[data-m="${garde}"]`)?.focus({ preventScroll: true });
    total.replaceChildren(h('span.doux', null, `${nombre(prix)} or par pièce, revenir à l’origine est gratuit`), h('span', { className: s0.gold < cout() ? 'manque' : '' }, or(cout())));
    appliquer.setAttribute('aria-disabled', String(!essai.size)); annuler.style.visibility = essai.size ? '' : 'hidden';
    if (ctx.theatre) { const k = lookJoueur(futur()), j = JSON.stringify(k); if (j !== habit) { habit = j; void ctx.theatre.montreHeros(k); } }
  }
  const cle = (s: Slot, model: string) => itemKey({ look: { model, icon: 'item/' + model, tint: st().equip[s]?.look.tint } });
  if (!etiquettes) void lit().then(maj);
  const el = h('div.transmo', null, h('section.scene-heros.essayage', null, h('div.places.g', null, ...places.slice(0, 5).map((p) => p.b)), cadreHeros(ctx), h('div.places.d', null, ...places.slice(5, 9).map((p) => p.b)), pucesHeros(ctx), h('div.places.b', null, ...places.slice(9).map((p) => p.b))),
    h('section.garde-robe', null, h('header', null, titre, compte), grille, h('footer', null, total, annuler, appliquer)));
  maj();
  return { el, premier: places.find((p) => p.s === slot)!.b, maj, image: (dt) => ctx.theatre?.image(dt), aide: [['valider', 'Essayer'], ['retour', 'Partir sans changer']] };
}
