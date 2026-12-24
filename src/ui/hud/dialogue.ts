// Dialogue de PNJ : une feuille de parchemin en bas de l'écran, une réplique, des choix. Les ordres passent par sim.cmd.
import { CHAPTERS, type QuestDef } from '../../data/quests';
import { registry, type SimApi } from '../../sim/api';
import { rewardOf, talkTo } from '../../sim/quests';
import type { Npc } from '../../world/types';
import { icon } from '../icons';
import { aide, bouton, bulleObjet, emplacement, h, infobulle, nombre, or, ouvreCouche } from '../widgets';

export type Service = 'marchand' | 'forge' | 'transmo' | 'ecurie' | 'failles';
const SERVICES: Record<Service, [string, string]> = { marchand: ['Voir les marchandises', 'pnj/marchand'], forge: ['Améliorer mon équipement', 'pnj/forge'], transmo: ['Changer d’apparence', 'pnj/transmo'], ecurie: ['Voir les montures', 'pnj/ecurie'], failles: ['Ouvrir une Faille astrale', 'pnj/failles'] };

export function creeDialogue(racine: HTMLElement, o: { ouvre?: (quoi: Service, npc: string) => void }) {
  let ferme: (() => void) | null = null, qui = '';
  const el = h('div.hud-dialogue'); el.hidden = true; racine.append(el);
  function quitte() { if (!ferme) return; ferme(); ferme = null; el.classList.remove('vu'); el.hidden = true; el.replaceChildren(); }

  /** page de parchemin : nom, texte, contenu, choix */
  function page(npc: Npc, texte: string, corps: (Node | false | null)[], choix: HTMLElement[], retour: () => void, premier?: HTMLElement | null) {
    ferme?.();
    const feuille = h('div.panneau.parchemin', { role: 'dialog', 'aria-label': npc.name }, h('div.hud-d-tete', null, h('div.hud-d-sceau', null, icon('pnj/' + npc.role)), h('div', null, h('h2', null, npc.name), h('p', null, npc.title))),
      h('div.hud-d-corps.defile', null, h('p.hud-d-texte', null, texte), ...corps), h('div.hud-d-choix', null, ...choix), aide(['valider', 'Choisir'], ['retour', 'Partir']));
    el.replaceChildren(feuille); el.hidden = false; el.classList.add('vu');
    ferme = ouvreCouche(el, { retour, premier: premier ?? choix[0] });
  }
  const ligne = (ic: string, texte: string, sous: string, f: () => void) => h('button.hud-d-ligne', { type: 'button', onclick: f }, icon(ic), h('span', null, texte), sous ? h('small', null, sous) : null);

  function accueil(sim: SimApi, id: string) {
    const d = talkTo(sim, id), npc = d.npc; if (!npc) return quitte();
    qui = id;
    const serv = SERVICES[npc.role as Service], s = sim.state, dit = d.talk[0]?.text ?? (d.ready.length ? d.ready[0].progress : d.active[0]?.progress) ?? npc.lines[Math.floor(s.playtime / 40) % Math.max(1, npc.lines.length)] ?? 'Bonne route.';
    const choix = [
      ...d.ready.map((q) => ligne('ui/interrogation', q.name, 'Terminée', () => rendre(sim, npc, q))),
      ...d.offers.sort((a, b) => Number(!!b.chapter) - Number(!!a.chapter)).map((q) => ligne('ui/exclamation', q.name, q.chapter ? `Chapitre ${q.chapter}` : `Niveau ${q.level}`, () => offre(sim, npc, q))),
      ...(serv ? [ligne(serv[1], serv[0], '', () => { quitte(); o.ouvre?.(npc.role as Service, id); })] : []),
      ...d.later.slice(0, 1).map((q) => { const l = ligne('ui/cadenas', q.name, `Niveau ${q.min} requis`, () => {}); l.setAttribute('aria-disabled', 'true'); l.tabIndex = -1; return l; }),
      ligne('ui/suivant', 'Au revoir', '', quitte)];
    page(npc, dit, [], choix, quitte);
  }
  function gains(sim: SimApi, q: QuestDef, choisir?: (i: number) => void) {
    const r = rewardOf(sim.state, q), conso = q.reward.consumables ?? [], cases = r.items.map((it, i) => { const c = emplacement(it); infobulle(c, () => bulleObjet(it, sim.state)); if (choisir) c.onclick = () => { cases.forEach((x, k) => x.classList.toggle('choisi', k === i)); choisir(i); }; else c.tabIndex = -1; return c; });
    return { cases, el: h('div.hud-d-gains', null, h('h3', null, 'Récompenses'), h('div.hud-d-lot', null, r.xp ? h('span', null, icon('ui/xp'), `${nombre(r.xp)} d’expérience`) : null, r.gold ? or(r.gold) : null,
      ...conso.map(([id, n]) => h('span', null, icon(registry.data.consumables[id]?.icon ?? 'ui/sac'), `${n} × ${registry.data.consumables[id]?.name ?? id}`)), q.reward.mount ? h('span', null, icon(q.reward.mount.kind === 'cheval' ? 'ui/cheval' : 'ui/dragon'), q.reward.mount.kind === 'cheval' ? 'Un cheval' : 'Un dragon') : null),
      r.power && h('div.hud-d-objets', null, (() => { const c = emplacement(r.power); c.tabIndex = -1; infobulle(c, () => bulleObjet(r.power!, sim.state)); return c; })(), h('span', null, r.power.name)),
      cases.length > 0 && h('div.hud-d-objets', null, h('span', null, choisir ? 'Choisissez une pièce :' : 'Une pièce au choix :'), ...cases)) };
  }
  function offre(sim: SimApi, npc: Npc, q: QuestDef) {
    const refus = h('p.non');
    page(npc, q.offer, [h('div.hud-d-buts', null, h('h3', null, q.name), h('small', null, q.chapter ? `Chapitre ${q.chapter} : ${CHAPTERS[q.chapter - 1].name}` : `Quête secondaire, niveau ${q.level}`), h('ul', null, ...q.objectives.map((x) => h('li', null, h('i.hud-puce'), x.label, 'n' in x && x.n && x.n > 1 ? ` (${nombre(x.n)})` : '')))), gains(sim, q).el, refus],
      [bouton('Accepter', () => { const r = sim.cmd({ t: 'quete_accepte', id: q.id }); if (!r.ok) refus.textContent = r.why ?? 'Impossible.'; else suite(sim); }, { genre: 'cire' }), bouton('Plus tard', () => accueil(sim, qui), { genre: 'pierre' })], () => accueil(sim, qui));
  }
  function rendre(sim: SimApi, npc: Npc, q: QuestDef) {
    let choix = -1; const refus = h('p.non'), g = gains(sim, q, (i) => { choix = i; refus.textContent = ''; ok.focus(); });
    const ok = bouton('Recevoir', () => { if (g.cases.length && choix < 0) { refus.textContent = 'Choisissez d’abord votre récompense.'; g.cases[0].focus(); return; } const r = sim.cmd({ t: 'quete_rend', id: q.id, choice: g.cases.length ? choix : undefined }); if (!r.ok) refus.textContent = r.why ?? 'Impossible.'; else suite(sim); }, { genre: 'cire' });
    page(npc, q.done, [g.el, refus], [ok, bouton('Plus tard', () => accueil(sim, qui), { genre: 'pierre' })], () => accueil(sim, qui), g.cases[0] ?? ok);
  }
  /** après un ordre : reste s'il y a encore à dire, sinon rend la main */
  function suite(sim: SimApi) { const d = talkTo(sim, qui); if (d.ready.length || d.offers.length) accueil(sim, qui); else quitte(); }
  return { parle: accueil, quitte, ouvert: () => !!ferme };
}
