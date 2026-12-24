// Journal de quêtes : un livre ouvert. À gauche ce qui est en cours, l'histoire chapitre par chapitre ou ce qui est accompli ; à droite la page de la quête.
import { CONSUMABLES } from '../../data/consumables';
import { CHAPTERS, MAIN_CHAIN, QUESTS, type QuestDef } from '../../data/quests';
import type { SimApi } from '../../sim/api';
import { available, enderOf, nextMain, questLines, rewardOf, timeLeft } from '../../sim/quests';
import { icon } from '../icons';
import { ZONES } from '../panels/autel';
import { caseObjet, confirme, son } from '../panels/commun';
import { difficulte } from '../panels/logique';
import { bouton, bulleObjet, duree, h, infobulle, nombre, onglets, or } from '../widgets';
import { apresOnglet, cibleCarte, fenetre, fondImage, type Ecran } from './commun';

type Page = 'cours' | 'histoire' | 'faites';
export function creeQuetes(racine: HTMLElement, sim: SimApi, o: { /** ouvrir la carte, centrée sur la quête */ ouvre?: (ecran: 'carte') => void; fermee?: () => void } = {}): Ecran {
  const st = sim.state, etat = (id: string) => st.quests[id]?.state, liste = h('div.jq-liste.defile'), page = h('section.feuillet.d.jq-page'), gauche = h('section.feuillet.g', null, liste);
  const gens = new Map(sim.world.settlements.flatMap((s) => s.npcs.map((n) => [n.id, { n, lieu: sim.world.pois.find((p) => p.id === s.poi)?.name ?? '' }] as const))), qui = (id: string) => gens.get(id)?.n.name ?? id, ou = (id: string) => gens.get(id)?.lieu ?? '';
  let vue: Page = 'cours', choix = st.tracked ?? '';

  const signe = (q: QuestDef) => (etat(q.id) === 'prete' ? 'ui/interrogation' : etat(q.id) === 'rendue' ? 'ui/coche' : etat(q.id) ? 'ui/objectif' : 'ui/exclamation');
  function ligne(q: QuestDef, sous: string) {
    const b = h('button.jq-ligne', { type: 'button', 'data-id': q.id, className: 'jq-ligne' + (st.tracked === q.id ? ' suivie' : '') + (etat(q.id) === 'rendue' ? ' faite' : ''), onclick: () => { if (choix === q.id && etat(q.id) && etat(q.id) !== 'rendue') suit(q); else montre(q.id); } }, icon(signe(q)), h('span', null, h('b', null, q.name), h('small', null, sous)), st.tracked === q.id && h('i.jq-suivi', null, 'suivie'));
    b.addEventListener('focus', () => montre(q.id)); return b;
  }
  const avance = (q: QuestDef) => { if (etat(q.id) === 'prete') return `À rendre à ${qui(enderOf(q))}, ${ou(enderOf(q))}`; const l = questLines(sim, q.id).find((x) => x.open && !x.done); return l ? (l.need > 1 ? `${l.text} : ${nombre(l.count)} / ${nombre(l.need)}` : l.text) : ZONES[q.zone].nom; };
  const titre = (t: string, sous?: string) => h('h4', null, t, sous && h('small', null, sous));

  function remplit(garde = true) {
    const toutes = Object.values(QUESTS), actives = toutes.filter((q) => etat(q.id) === 'active' || etat(q.id) === 'prete').sort((a, b) => Number(etat(b.id) === 'prete') - Number(etat(a.id) === 'prete') || b.level - a.level), l: Node[] = [];
    if (vue === 'cours') {
      const m = nextMain(st), principale = actives.filter((q) => q.chapter);
      l.push(titre('L’histoire')); if (principale.length) l.push(...principale.map((q) => ligne(q, avance(q)))); else if (m) l.push(ligne(m, st.level < m.min ? `${qui(m.giver)} vous attend au niveau ${m.min}` : `Parlez à ${qui(m.giver)}, ${ou(m.giver)}`)); else l.push(h('p.jq-vide', null, 'Sept lanternes brûlent. L’histoire est finie, les Failles vous attendent.'));
      const s = actives.filter((q) => !q.chapter); l.push(titre('Services promis', s.length ? String(s.length) : undefined)); l.push(...(s.length ? s.map((q) => ligne(q, avance(q))) : [h('p.jq-vide', null, 'Personne ne compte sur vous pour l’instant. Les gens qui portent un point d’exclamation ont quelque chose à demander.')]));
      const d = toutes.filter((q) => !q.chapter && available(st, q) && st.discovered.some((id) => sim.world.pois.find((p) => p.id === id)?.zone === q.zone)).sort((a, b) => Math.abs(a.level - st.level) - Math.abs(b.level - st.level)).slice(0, 8); if (d.length) l.push(titre('On vous demande'), ...d.map((q) => ligne(q, `${qui(q.giver)}, ${ou(q.giver)} · niveau ${q.level}`)));
    } else if (vue === 'histoire') CHAPTERS.forEach((c, i) => {
      const n = i + 1, q = MAIN_CHAIN.filter((id) => QUESTS[id].chapter === n), f = q.filter((id) => etat(id) === 'rendue').length, ouvert = f > 0 || q.some((id) => etat(id)) || nextMain(st)?.chapter === n;
      l.push(h('div', { className: 'jq-chapitre' + (ouvert ? '' : ' clos') }, h('i.jq-num', null, String(n)), h('div', null, h('b', null, ouvert ? c.name : 'Chapitre à venir'), h('small', null, ouvert ? c.pitch : `${ZONES[c.zone].nom}, ${ZONES[c.zone].niveaux.toLowerCase()}`)), h('span', null, ouvert ? `${f} / ${q.length}` : ''))); if (ouvert) l.push(...q.filter((id) => etat(id) || nextMain(st)?.id === id).map((id) => ligne(QUESTS[id], etat(id) === 'rendue' ? qui(enderOf(QUESTS[id])) : etat(id) ? avance(QUESTS[id]) : `Parlez à ${qui(QUESTS[id].giver)}`)));
    }); else {
      const f = toutes.filter((q) => !q.chapter && etat(q.id) === 'rendue'), tot = toutes.filter((q) => !q.chapter); l.push(h('p.jq-bilan', null, h('b', null, `${f.length} services rendus`), ` sur ${tot.length} dans toutes les Marches`));
      for (const z of Object.keys(ZONES) as (keyof typeof ZONES)[]) { const a = f.filter((q) => q.zone === z); if (a.length) l.push(titre(ZONES[z].nom, `${a.length} / ${tot.filter((q) => q.zone === z).length}`), ...a.map((q) => ligne(q, `Pour ${qui(q.giver)}`))); }
      if (!f.length) l.push(h('p.jq-vide', null, 'Rien encore. Ça viendra : les gens parlent.'));
    }
    const haut = liste.scrollTop; liste.replaceChildren(...l); if (garde) liste.scrollTop = haut;
    const b = [...liste.querySelectorAll<HTMLElement>('.jq-ligne')], c = b.find((x) => x.dataset.id === choix) ?? b[0]; if (c) montre(c.dataset.id!); else page.replaceChildren(h('p.jq-vide.seule', null, 'Page blanche.')); return c;
  }
  function recompense(q: QuestDef): Node {
    const r = rewardOf(st, q), cases = [...r.items, ...(r.power ? [r.power] : [])].map((it) => { const c = caseObjet(it); infobulle(c, () => bulleObjet(it, st)); return c; }), m = q.reward.mount;
    return h('div.jq-gains', null, h('div.jq-lots', null, r.xp > 0 && h('span', null, icon('ui/xp'), `${nombre(r.xp)} d’expérience`), r.gold > 0 && or(r.gold), ...(q.reward.consumables ?? []).map(([id, n]) => h('span', null, icon(CONSUMABLES[id].icon), `${n} × ${CONSUMABLES[id].name}`)), m && h('span', null, icon(m.kind === 'cheval' ? 'ui/cheval' : 'ui/dragon'), m.kind === 'cheval' ? 'Un cheval' : 'Un dragon')),
      cases.length > 0 && h('div.jq-objets', null, ...cases, h('small', null, r.items.length > 1 ? 'Une pièce au choix' + (r.power ? ', et la relique en plus' : '') : '')));
  }
  function montre(id: string) {
    choix = id; for (const b of liste.querySelectorAll<HTMLElement>('.jq-ligne')) b.classList.toggle('choisi', b.dataset.id === id);
    const q = QUESTS[id], e = etat(id), d = difficulte(st.level, q.level), l = questLines(sim, id), t = timeLeft(st, id), enCours = e === 'active' || e === 'prete';
    page.replaceChildren(h('div.jq-image', { style: fondImage(q.zone) }), h('h3', null, q.name), h('p.jq-sous', { 'data-ton': d.ton }, q.chapter ? `Chapitre ${q.chapter} · ${CHAPTERS[q.chapter - 1].name}` : `${etat(q.id) === 'rendue' ? 'Service rendu' : 'Service'} · ${ZONES[q.zone].nom}`, h('b', null, e === 'rendue' ? '' : ` · niveau ${q.level}, ${d.texte.toLowerCase()}`)),
      h('div.jq-corps.defile', null, h('blockquote', null, e === 'rendue' ? q.done : e ? q.offer : q.chapter && !available(st, q) ? 'Pas tout de suite. Revenez quand vous aurez pris un peu de bouteille.' : 'On dit que vous rendez service. J’aurais justement quelque chose à vous demander.', h('cite', null, `${qui(e === 'rendue' ? enderOf(q) : q.giver)}, ${ou(e === 'rendue' ? enderOf(q) : q.giver)}`)),
        enCours && h('ul.jq-buts', null, ...l.filter((x) => x.open || x.done).map((x) => h('li', { className: x.done ? 'fait' : '' }, icon(x.done ? 'ui/coche' : 'ui/objectif'), h('span', null, x.text), x.need > 1 && h('b', null, `${nombre(Math.min(x.count, x.need))} / ${nombre(x.need)}`)))), t !== null && h('p.jq-delai', null, icon('ui/temps'), `Il reste ${duree(t)}`),
        e !== 'rendue' && h('h4', null, 'Récompense'), e !== 'rendue' && recompense(q)),
      h('div.jq-actions', null, ...(enCours ? [bouton(st.tracked === id ? 'Ne plus suivre' : 'Suivre', () => suit(q), { genre: 'cire', cmd: 'valider' }), o.ouvre && !sim.dungeon && bouton('Sur la carte', () => voir(q), { icone: 'ui/carte', cmd: 'action2' }), bouton('Abandonner', () => laisse(q), { genre: 'pierre', cmd: 'action3' })] : e !== 'rendue' && o.ouvre && !sim.dungeon ? [bouton('Sur la carte', () => voir(q), { icone: 'ui/carte', cmd: 'action2' })] : []).filter((x): x is HTMLButtonElement => !!x)));
  }
  const reprend = () => { const c = remplit(); (c as HTMLElement | undefined)?.focus({ preventScroll: true }); };
  const suit = (q: QuestDef) => { sim.cmd({ t: 'quete_suit', id: st.tracked === q.id ? null : q.id }); son('page'); reprend(); };
  const laisse = (q: QuestDef) => confirme(`Abandonner « ${q.name} » ?`, [h('p', null, `Votre avancée sera perdue. ${qui(q.giver)} pourra vous la proposer de nouveau.`)], 'Abandonner', () => { sim.cmd({ t: 'quete_abandon', id: q.id }); reprend(); });
  const voir = (q: QuestDef) => { cibleCarte.quete = q.id; ecran.ferme(); o.ouvre?.('carte'); };
  const n = Object.values(QUESTS).filter((q) => etat(q.id) && etat(q.id) !== 'rendue').length, tabs = onglets([{ id: 'cours', texte: n ? `En cours (${n})` : 'En cours' }, { id: 'histoire', texte: 'L’histoire' }, { id: 'faites', texte: 'Accomplies' }], (id) => { vue = id as Page; son('page'); liste.scrollTop = 0; choix = vue === 'histoire' ? nextMain(st)?.id ?? choix : choix; const c = remplit(false) as HTMLElement | undefined; c?.scrollIntoView({ block: 'center' }); apresOnglet(() => c); }, vue);
  const c = remplit(), active = () => QUESTS[choix] && etat(choix) !== 'rendue' && !!etat(choix);
  const ecran = fenetre(racine, { titre: 'Journal', sous: 'Ce qu’on vous a demandé, et ce que vous avez promis', tete: tabs, corps: h('div.f-corps', null, h('div.livre.journal', null, gauche, page)), premier: c as HTMLElement, aide: [['valider', 'Suivre'], ['ongletG', ''], ['ongletD', 'Pages'], ['retour', 'Fermer']], fin: o.fermee,
    boutons: { action2: () => { if (choix && etat(choix) !== 'rendue' && o.ouvre && !sim.dungeon) voir(QUESTS[choix]); }, action3: () => { if (active()) laisse(QUESTS[choix]); } } });
  return ecran;
}
