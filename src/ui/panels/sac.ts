// Le sac : filtres, tri, cases, provisions, objet choisi et vente du rebut. Réutilisé par la fenêtre du personnage, le marchand et la forge.
import { CONSUMABLES } from '../../data/consumables';
import { RARITY_LABEL } from '../../data/items';
import type { Item, Rarity } from '../../sim/types';
import { icon, itemKey } from '../icons';
import { bouton, bulleObjet, cacheBulle, emplacement, h, infobulle, nombre, or, touche, typeObjet, verdict, type Case, type Cmd } from '../widgets';
import { auClavier, bulle, caseObjet, cible, confirme, glissable, metCase, nomObjet, pile, puce, rangeBulle, type Ctx, type Prise } from './commun';
import { FILTRES, gain, rebut, trie, TRIS, type Filtre } from './logique';

export interface Geste { texte: string; icone: string; fait(it: Item): void; non?(it: Item): string | undefined }
export interface Sac { el: HTMLElement; maj(): void; choisi(): Item | null; premier(): HTMLElement; objetDe(el: HTMLElement): Item | null; second(el: HTMLElement): void; verrou(el: HTMLElement): void }
/** objets déjà regardés pendant cette partie : les autres portent un point de cire */
const vus = new Set<string>(); let amorce = false;
let tri = 0, filtre: Filtre = 'tout';

/** premier : clic droit, double-clic ou validation. second : carré ou F. */
export function creeSac(ctx: Ctx, o: { premier: Geste; second?: Geste; survol?: (it: Item | null) => void; depose?: { genre: Prise['genre']; fait(id: string): void }; rebut?: boolean; vide?: string }): Sac {
  const { sim } = ctx, st = () => sim.state; let choix: string | null = null;
  if (!amorce) { amorce = true; for (const it of st().bag) vus.add(it.uid); }
  const objet = (i: number) => st().bag[i] ?? null;
  const cases: Case[] = Array.from({ length: st().bagSize }, (_, i) => {
    const c = emplacement(), it = () => objet(i);
    const voit = () => { const x = it(); if (x && !vus.has(x.uid)) { vus.add(x.uid); c.classList.remove('neuf'); } o.survol?.(x); if (x && document.documentElement.dataset.appareil === 'manette') choisit(x); };
    c.addEventListener('mouseenter', voit); c.addEventListener('focus', voit); c.addEventListener('mouseleave', () => o.survol?.(null)); c.addEventListener('blur', () => o.survol?.(null));
    c.addEventListener('click', (e) => { const x = it(); if (!x) return; if (auClavier(e)) agit(o.premier, x); else { ctx.son('clic'); choisit(x); cacheBulle(); } });
    c.addEventListener('dblclick', () => { const x = it(); if (x) agit(o.premier, x); });
    c.addEventListener('contextmenu', (e) => { e.preventDefault(); const x = it(); if (x) agit(o.premier, x); });
    infobulle(c, () => { const x = it(); return x && pile(bulleObjet(x, st())); }); rangeBulle(c, '.sac');
    glissable(c, () => { const x = it(); return x && { genre: 'sac', id: x.uid, icone: itemKey(x) }; });
    cible(c, { prend: (p) => p.genre === 'sac' || p.genre === o.depose?.genre, pose: (p) => { if (p.genre !== 'sac') return o.depose!.fait(p.id); const l = st().bag.map((x) => x.uid), a = l.indexOf(p.id), b = Math.min(i, l.length - 1); if (a === b) return; if (i < l.length) [l[a], l[b]] = [l[b], l[a]]; else l.push(...l.splice(a, 1)); ctx.ordre({ t: 'ranger', uids: l }); } });
    return c;
  });
  const agit = (g: Geste, x: Item) => { const non = g.non?.(x); if (non) ctx.message(non, 'refus'); else g.fait(x); };
  const choisit = (x: Item | null) => { choix = x?.uid ?? null; cases.forEach((c, i) => c.classList.toggle('choisi', !!x && objet(i) === x)); inspecte(); };
  const basculeVerrou = (x: Item) => ctx.ordre({ t: 'verrouiller', uid: x.uid }, 'verrou');

  // ── en-tête : place, filtres, tri
  const compte = h('span.sac-compte'), bourse = h('span.sac-or'), puces = FILTRES.map((f) => { const b = puce(f.icone, f.texte, () => { filtre = f.id; ctx.son('onglet'); maj(); }); b.dataset.f = f.id; return b; });
  const nomTri = h('span'), bTri = bouton(nomTri, () => { if (ctx.ordre({ t: 'ranger', uids: trie(st(), TRIS[tri].id) }, 'tri')) tri = (tri + 1) % TRIS.length; maj(); }, { icone: 'ui/trier', genre: 'pierre' }); bTri.classList.add('petit');
  const bRebut = bouton('Vendre le rebut', () => venteEnMasse(ctx), { icone: 'ui/or', genre: 'pierre' }); bRebut.classList.add('petit');
  // ── provisions
  const provisions = h('div.provisions');
  // ── objet choisi
  const fiche = h('div.inspecteur');
  const action = (g: Geste, x: Item, cmd: Cmd, cire = false) => { const b = bouton(g.texte, () => agit(g, x), { icone: g.icone, genre: cire ? 'cire' : 'pierre', cmd, non: g.non?.(x) }); b.classList.add('petit'); return b; };
  function inspecte() {
    const x = st().bag.find((i) => i.uid === choix);
    if (!x) { fiche.className = 'inspecteur vide'; fiche.replaceChildren(h('p', null, st().bag.length ? o.vide ?? 'Choisissez un objet pour le comparer, le porter ou le vendre.' : 'Votre sac est vide. Le monde, lui, ne l’est pas.')); return; }
    const g = gain(st(), x);
    fiche.className = 'inspecteur';
    fiche.replaceChildren(caseObjet(x), h('div.insp-texte', null, nomObjet(x), h('p', null, `${RARITY_LABEL[x.rarity]} · ${typeObjet(x)} · niveau ${x.ilvl}`),
      g === null ? h('p.moins', null, o.premier.non?.(x) ?? 'Vous ne pouvez pas le porter.') : h('p', { className: g > 0 ? 'plus' : g < 0 ? 'moins' : '' }, Math.abs(g) < 0.15 ? 'Aussi bon que l’objet porté' : `${g > 0 ? 'Gain' : 'Perte'} de ${nombre(Math.abs(Math.round(g * 10) / 10))} % par rapport à l’objet porté`)),
      h('div.insp-actions', null, action(o.premier, x, 'valider', true), o.second && action(o.second, x, 'action2'), puceCmd(x.verrou ? 'ui/cadenas_ouvert' : 'ui/cadenas', x.verrou ? 'Déverrouiller' : 'Verrouiller : ni vente ni destruction', () => basculeVerrou(x), 'action3'),
        puce('ui/jeter', 'Détruire', () => x.verrou ? ctx.message('Objet verrouillé.', 'refus') : confirme('Détruire cet objet ?', [h('p', null, 'Il ne reviendra pas : ', nomObjet(x), '.')], 'Détruire', () => ctx.ordre({ t: 'jeter', uid: x.uid }, 'jette')))));
  }
  const puceCmd = (ic: string, t: string, f: () => void, cmd: Cmd) => { const b = puce(ic, t, f); b.append(touche(cmd)); return b; };

  const grille = h('div.sac-grille.defile', { onmouseleave: () => o.survol?.(null) }, ...cases);
  const el = h('section.sac', null,
    h('header.sac-tete', null, h('h3', null, 'Sac'), compte, bourse),
    h('div.sac-outils', null, h('div.puces', { role: 'group', 'aria-label': 'Filtres' }, ...puces), bTri, o.rebut !== false && bRebut),
    grille, h('h4', null, 'Provisions'), provisions, fiche);

  function maj() {
    const s = st(), f = FILTRES.find((x) => x.id === filtre)!, plein = s.bag.length >= s.bagSize;
    compte.textContent = `${s.bag.length} / ${s.bagSize}`; compte.classList.toggle('moins', plein); bourse.replaceChildren(or(s.gold));
    nomTri.textContent = TRIS[tri].texte; for (const b of puces) b.setAttribute('aria-pressed', String(b.dataset.f === filtre));
    cases.forEach((c, i) => {
      const x = objet(i), v = x && verdict(s, x);
      metCase(c, x, { fleche: v === 'mieux' ? v : null, interdit: !!x && gain(s, x) === null });
      c.classList.toggle('neuf', !!x && !vus.has(x.uid)); c.classList.toggle('hors', !!x && !f.garde(s, x)); c.classList.toggle('choisi', !!x && x.uid === choix); c.tabIndex = x && f.garde(s, x) ? 0 : i === 0 && !s.bag.length ? 0 : -1;
    });
    if (choix && !s.bag.some((x) => x.uid === choix)) choix = null;
    const l = Object.entries(s.consumables).filter(([id, n]) => n > 0 && CONSUMABLES[id]), garde = (document.activeElement as HTMLElement | null)?.dataset.conso;
    provisions.replaceChildren(...l.map(([id, n]) => {
      const d = CONSUMABLES[id], mat = !d.effects.length, b = h('button.case', { type: 'button', 'data-conso': id, 'aria-label': `${d.name}, ${n}`, onclick: () => { if (!mat) ctx.ordre({ t: 'consommer', id }, 'potion'); } }, icon(d.icon), h('span.case-n', null, n));
      infobulle(b, () => bulle(d.name, h('p', null, d.desc), h('p.bulle-bloc.doux', null, mat ? 'Matériau de forge.' : `Vous en portez ${n} sur ${d.stack}. Un clic l’utilise.`)));
      return b;
    }), ...(l.length ? [] : [h('p.doux', null, 'Plus une fiole, plus une miette.')]));
    if (garde) provisions.querySelector<HTMLElement>(`[data-conso="${garde}"]`)?.focus({ preventScroll: true });
    inspecte();
  }
  maj();
  const objetDe = (e: HTMLElement) => { const i = cases.indexOf(e as Case); return i < 0 ? null : objet(i); };
  return { el, maj, choisi: () => st().bag.find((x) => x.uid === choix) ?? null, premier: () => cases.find((c) => c.tabIndex === 0) ?? cases[0], objetDe,
    second(e) { const x = objetDe(e); if (x && o.second) agit(o.second, x); }, verrou(e) { const x = objetDe(e); if (x) basculeVerrou(x); } };
}

/** Vente du rebut : on choisit jusqu'à quelle rareté, on voit ce qui part et ce que cela rapporte. */
export function venteEnMasse(ctx: Ctx) {
  const st = ctx.sim.state; let max: Rarity = 'inhabituel';
  const choix = (['commun', 'inhabituel', 'rare'] as Rarity[]).map((r) => h('button.puce.texte', { type: 'button', 'data-r': r, onclick: () => { max = r; ctx.son('onglet'); dessine(); } }, RARITY_LABEL[r]));
  const liste = h('div.masse-liste'), somme = h('p.masse-somme');
  const dessine = () => {
    const l = rebut(st, max); for (const b of choix) b.setAttribute('aria-pressed', String(b.dataset.r === max));
    liste.replaceChildren(...l.map((x) => { const c = caseObjet(x); c.tabIndex = -1; infobulle(c, () => bulleObjet(x, st)); return c; }));
    somme.replaceChildren(...(l.length ? [`${l.length} objet${l.length > 1 ? 's' : ''} pour `, or(l.reduce((s, x) => s + x.value, 0))] : ['Rien à vendre à ce niveau de rareté.']));
  };
  dessine();
  confirme('Vendre le rebut', [h('p.doux', null, 'Restent dans le sac : objets verrouillés, améliorés, d’ensemble ou à pouvoir, et tout ce qui vous améliorerait.'), h('div.puces', null, h('span', null, 'Jusqu’à'), ...choix), liste, somme], 'Vendre', () => {
    // un par un : le noyau refuserait de lui-même un objet verrouillé
    const l = rebut(st, max); let n = 0, total = 0; for (const x of l) if (ctx.sim.cmd({ t: 'vendre', uid: x.uid }).ok) { n++; total += x.value; }
    ctx.son(n ? 'or' : 'refus'); ctx.message(n ? `${n} objet${n > 1 ? 's' : ''} vendu${n > 1 ? 's' : ''} : +${nombre(total)} or` : 'Rien à vendre.', n ? 'succes' : 'refus'); ctx.maj();
  });
}
