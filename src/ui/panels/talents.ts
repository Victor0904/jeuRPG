// Les trois branches de talents : une tenture par branche, ses liens, ses paliers, sa clé de voûte.
import { CLASSES } from '../../data/classes';
import type { TalentDef } from '../../sim/types';
import { icon } from '../icons';
import { bouton, h, infobulle } from '../widgets';
import { bulle, confirme, riche, type Ctx, type Vue } from './commun';
import { etatTalent, morceaux, points } from './logique';

/** place d'un talent dans la tenture, en rem : trois colonnes, quatre rangs */
const X = (t: TalentDef) => 5.4 + t.col * 7.6, Y = (t: TalentDef) => 3 + t.row * 7.55 + (t.row === 3 ? 0.9 : 0);
const SVG = 'http://www.w3.org/2000/svg';

export function talents(ctx: Ctx): Vue {
  const { sim } = ctx, st = () => sim.state, c = CLASSES[st().cls], noeuds = new Map<string, { el: HTMLButtonElement; rang: HTMLElement; lien: SVGPathElement[] }>();
  const libres = h('b'), texteLibres = h('span'), reset = bouton('Tout réapprendre', () => confirme('Réapprendre vos talents ?', [h('p', null, 'Vos points vous reviennent tous, sans rien payer. À vous de les replacer.')], 'Réapprendre', () => ctx.ordre({ t: 'talents_reset' }, 'talents_reset')), { icone: 'ui/recycler', genre: 'pierre' });
  const branches = c.branches.map((nom, b) => {
    const l = c.talents.filter((t) => t.branch === b), cle = l.find((t) => t.keystone)!, svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('class', 'liens'); svg.setAttribute('viewBox', '0 0 26 31');
    const paliers = [...new Set(l.map((t) => t.need))].filter(Boolean).map((n) => { const e = h('div.palier', { style: `top:${3 + l.find((t) => t.need === n)!.row * 7.55 - 3.7}rem` }, h('span', null, `${n} points`)); e.dataset.n = String(n); return e; });
    const boutons = l.map((t) => {
      const rang = h('span.rang'), el = h('button.talent', { type: 'button', style: `left:${X(t)}rem;top:${Y(t)}rem`, 'data-id': t.id, onclick: () => prend(t) }, icon(t.icon), h('i.anneau'), rang); if (t.keystone) el.classList.add('voute');
      infobulle(el, () => bulleTalent(t));
      const src = t.requires && l.find((x) => x.id === t.requires), lien: SVGPathElement[] = [];
      if (src) for (const k of ['fond', 'trait']) { const p = document.createElementNS(SVG, 'path'), x0 = X(src), y0 = Y(src), x1 = X(t), y1 = Y(t), m = (y0 + y1) / 2; p.setAttribute('d', x0 === x1 ? `M${x0} ${y0}V${y1}` : `M${x0} ${y0}V${m - 0.6}Q${x0} ${m} ${x0 + Math.sign(x1 - x0) * 0.6} ${m}H${x1 - Math.sign(x1 - x0) * 0.6}Q${x1} ${m} ${x1} ${m + 0.6}V${y1}`); p.setAttribute('class', k); svg.append(p); if (k === 'trait') lien.push(p); }
      noeuds.set(t.id, { el, rang, lien }); return el;
    });
    const total = h('b'), jauge = h('i');
    return { total, jauge, paliers, el: h('section.branche', { 'data-b': b }, h('div.fresque', null, icon(cle.icon)), h('header', null, h('h3', null, nom), h('p', null, total, ' points')), h('div.jauge', null, jauge, ...[3, 7, 12].map((n) => h('u', { style: `left:${(n / 18) * 100}%` }))), h('div.arbre', null, svg, ...paliers, ...boutons)) };
  });

  function prend(t: TalentDef) {
    const e = etatTalent(st(), c, t);
    if (!e.ok) return ctx.message(e.rang >= t.maxRank ? 'Ce talent est au rang maximal.' : e.conditions.find((x) => !x.ok)?.texte.replace(/^/, 'Il faut d’abord : ') ?? 'Aucun point disponible : gagnez un niveau.', 'refus');
    if (!ctx.ordre({ t: 'talent', id: t.id }, t.keystone ? 'talent_cle' : 'talent')) return;
    const el = noeuds.get(t.id)!.el; el.classList.remove('monte'); void el.offsetWidth; el.classList.add('monte');
    if (el.matches(':hover, :focus-visible')) el.dispatchEvent(new Event('mouseenter'));
  }
  function bulleTalent(t: TalentDef) {
    const e = etatTalent(st(), c, t), p = points(st(), c);
    return bulle(t.name, h('p.doux', null, t.keystone ? 'Clé de voûte' : `Rang ${e.rang} sur ${t.maxRank}`),
      h('p.bulle-bloc', null, ...riche(morceaux(t, e.rang))),
      e.rang > 0 && e.rang < t.maxRank && h('div.bulle-bloc.suivant', null, h('b', null, `Au rang ${e.rang + 1}`), h('p', null, ...riche(morceaux(t, e.rang + 1)))),
      e.conditions.length > 0 && h('ul.bulle-bloc.conditions', null, ...e.conditions.map((x) => h('li', { className: x.ok ? 'ok' : 'non' }, x.texte))),
      h('p.bulle-bloc.doux', null, e.etat === 'plein' ? 'Maîtrisé.' : e.ok ? (e.rang ? 'Un point suffit pour monter d’un rang.' : 'Un point suffit pour l’apprendre.') : e.conditions.some((x) => !x.ok) ? 'Encore fermé.' : p.libres ? '' : 'Aucun point disponible.'));
  }
  function maj() {
    const p = points(st(), c); libres.textContent = String(p.libres); texteLibres.textContent = p.libres > 1 ? 'points à placer' : p.libres ? 'point à placer' : `point à placer. Le prochain arrive au niveau ${Math.min(30, st().level + 1)}`;
    libres.parentElement?.classList.toggle('reste', p.libres > 0); reset.setAttribute('aria-disabled', String(!Object.keys(st().talents).length));
    branches.forEach((b, i) => { b.total.textContent = String(p.branches[i]); b.jauge.style.transform = `scaleX(${Math.min(1, p.branches[i] / 18)})`; for (const x of b.paliers) x.classList.toggle('atteint', p.branches[i] >= +x.dataset.n!); });
    for (const t of c.talents) {
      const n = noeuds.get(t.id)!, e = etatTalent(st(), c, t); n.el.dataset.etat = e.etat; n.el.classList.toggle('possible', e.ok); n.rang.textContent = `${e.rang}/${t.maxRank}`; n.el.setAttribute('aria-label', `${t.name}, rang ${e.rang} sur ${t.maxRank}${e.etat === 'verrouille' ? ', fermé' : ''}`);
      const q = t.requires && c.talents.find((x) => x.id === t.requires); for (const l of n.lien) l.classList.toggle('plein', !!q && (st().talents[q.id] ?? 0) >= q.maxRank);
    }
  }
  const el = h('div.talents', null, h('div.talents-tete', null, h('div.libres', null, libres, texteLibres), h('p.doux', null, 'Un point par niveau. Il en faut 12 dans une branche pour atteindre sa clé de voûte.'), reset), h('div.branches', null, ...branches.map((b) => b.el)));
  maj();
  return { el, premier: noeuds.get(c.talents[0].id)!.el, maj, aide: [['valider', 'Ajouter un point'], ['ongletG', 'Personnage'], ['ongletD', 'Grimoire'], ['retour', 'Fermer']] };
}
