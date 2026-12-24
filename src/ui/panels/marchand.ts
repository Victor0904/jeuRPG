// Le marchand : son étal, le rachat des dernières ventes, et le sac du héros où tout se vend d'un clic droit.
import { CONSUMABLES } from '../../data/consumables';
import { shopOf } from '../../sim/shop';
import type { PlayerState } from '../../sim/types';
import { icon, itemKey } from '../icons';
import { bouton, bulleObjet, cacheBulle, duree, h, infobulle, nombre, or, typeObjet, verdict } from '../widgets';
import { auClavier, bulle, caseObjet, cible, confirme, glissable, nomObjet, pile, rangeBulle, type Ctx, type Ouverture, type Vue } from './commun';
import { creeSac } from './sac';

type Lot = NonNullable<PlayerState['shop']>['stock'][number];
export function marchand(ctx: Ctx, _o: Ouverture): Vue {
  const { sim } = ctx, st = () => sim.state; let choix = -1, reste = 0;
  const lots = () => shopOf(sim).stock, provisions = h('div.etal-provisions'), objets = h('div.etal-objets'), rachats = h('div.etal-rachats'), achat = h('div.inspecteur'), minute = h('span.doux');
  const nom = (l: Lot) => (l.item ? l.item.name : CONSUMABLES[l.consumable!.id].name + (l.consumable!.n > 1 ? ` ×${l.consumable!.n}` : ''));
  const cher = (l: Lot) => st().gold < l.price;
  function prend(i: number) {
    const l = lots()[i]; if (!l || l.sold) return;
    const fait = () => { cacheBulle(); if (ctx.ordre({ t: 'acheter', index: i }, 'or') && l.item) choix = -1; };
    // un gros achat se confirme : le rachat ne rend pas la marge du marchand
    if (l.item && !l.rachat && !cher(l) && l.price > st().gold * 0.4) confirme('Acheter cet objet ?', [h('p', null, nomObjet(l.item), ' coûte ', or(l.price), ', une bonne part de votre bourse.')], 'Acheter', fait); else fait();
  }
  const carte = (l: Lot, i: number, genre: 'provision' | 'objet' | 'rachat') => {
    const d = l.consumable && CONSUMABLES[l.consumable.id], b = h('button.lot', { type: 'button', 'data-i': i, 'aria-label': `${nom(l)}, ${l.price} or`, onclick: (e: MouseEvent) => { if (auClavier(e)) prend(i); else { ctx.son('clic'); choix = i; cacheBulle(); dessine(); } }, ondblclick: () => prend(i), oncontextmenu: (e: Event) => { e.preventDefault(); prend(i); } });
    b.classList.add(genre); b.classList.toggle('cher', cher(l)); b.classList.toggle('vendu', !!l.sold); b.classList.toggle('choisi', i === choix);
    const c = l.item ? caseObjet(l.item, { fleche: verdict(st(), l.item) === 'mieux' ? 'mieux' : null }) : h('span.case', null, icon(d!.icon), l.consumable!.n > 1 && h('span.case-n', null, l.consumable!.n)); if (l.item) { (c as HTMLButtonElement).tabIndex = -1; c.style.pointerEvents = 'none'; }
    b.append(c); if (genre === 'objet') b.append(h('span.lot-texte', null, nomObjet(l.item!), h('span.doux', null, typeObjet(l.item!)))); b.append(l.sold ? h('span.doux', null, 'Vendu') : or(l.price));
    infobulle(b, () => (l.item ? pile(bulleObjet(l.item, st(), { prix: l.price })) : bulle(nom(l), h('p', null, d!.desc), h('p.bulle-bloc.doux', null, `Vous en portez ${st().consumables[d!.id] ?? 0} sur ${d!.stack}.`)))); rangeBulle(b, '.etal', 'droite');
    if (l.item && !l.sold) glissable(b, () => ({ genre: 'porte', id: 'achat' + i, icone: itemKey(l.item!) }));
    return b;
  };
  function dessine() {
    const l = lots(), garde = (document.activeElement as HTMLElement | null)?.dataset.i, dans = document.activeElement?.closest('.etal');
    provisions.replaceChildren(...l.flatMap((x, i) => (x.consumable ? [carte(x, i, 'provision')] : []))); objets.replaceChildren(...l.flatMap((x, i) => (x.item && !x.rachat ? [carte(x, i, 'objet')] : [])));
    const r = l.flatMap((x, i) => (x.rachat && !x.sold ? [carte(x, i, 'rachat')] : [])); rachats.replaceChildren(...(r.length ? r.reverse() : [h('p.doux', null, 'Ce que vous vendez reste ici quelque temps, au prix de vente.')]));
    const x = l[choix];
    if (!x || x.sold) { achat.className = 'inspecteur vide'; achat.replaceChildren(h('p', null, 'Double-clic ou clic droit pour acheter.')); }
    else { achat.className = 'inspecteur'; achat.replaceChildren(x.item ? caseObjet(x.item) : h('span.case', null, icon(CONSUMABLES[x.consumable!.id].icon)), h('div.insp-texte', null, x.item ? nomObjet(x.item) : h('b', null, nom(x)), h('p', null, cher(x) ? h('span.moins', null, `Il vous manque ${nombre(x.price - st().gold)} or`) : x.item ? `${typeObjet(x.item)} · niveau ${x.item.ilvl}` : CONSUMABLES[x.consumable!.id].desc)), h('div.insp-actions', null, bouton(h('span', null, x.rachat ? 'Racheter ' : 'Acheter ', or(x.price)), () => prend(choix), { genre: 'cire', non: cher(x) ? 'Pas assez d’or.' : undefined }))); }
    if (dans && garde) (el.querySelector(`.lot[data-i="${garde}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  }
  const sac = creeSac(ctx, { premier: { texte: 'Vendre', icone: 'ui/or', fait: (it) => { cacheBulle(); ctx.ordre({ t: 'vendre', uid: it.uid }, 'or'); }, non: (it) => (it.verrou ? 'Objet verrouillé.' : undefined) }, vide: 'Double-clic ou clic droit pour vendre.', depose: { genre: 'porte', fait: (id) => { if (id.startsWith('achat')) prend(+id.slice(5)); } } });
  const el = h('div.marchand', null, h('section.etal', null, h('header.etal-tete', null, h('h3', null, 'À l’étal'), minute), objets, h('h4', null, 'Provisions'), provisions, h('h4', null, 'Rachat'), rachats, achat), sac.el);
  const maj = () => { dessine(); sac.maj(); };
  maj(); cible(el.firstElementChild as HTMLElement, { prend: (p) => p.genre === 'sac', pose: (p) => ctx.ordre({ t: 'vendre', uid: p.id }, 'or') });
  return { el, premier: objets.querySelector<HTMLElement>('.lot'), maj, boutons: { action3: (e) => sac.verrou(e) },
    image(dt) { if ((reste -= dt) > 0) return; reste = 1; const s = shopOf(sim); minute.textContent = `Nouvel arrivage dans ${duree(Math.max(0, s.until - st().playtime))}`; if (objets.childElementCount !== s.stock.filter((x) => x.item && !x.rachat).length) dessine(); },
    aide: [['valider', 'Acheter ou vendre'], ['action3', 'Verrouiller'], ['retour', 'Partir']] };
}
