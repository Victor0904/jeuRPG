// Fenêtre vedette : le héros en pied entouré de ses quinze emplacements, ses statistiques expliquées, et son sac.
import { CLASSES } from '../../data/classes';
import { SLOT_LABEL } from '../../data/items';
import { POWERS } from '../../data/powers';
import { MAX_LEVEL, xpToNext } from '../../sim/curves';
import { activeSets, canEquip, compare } from '../../sim/inventory';
import type { ClassId, Item, PlayerState, RaceId, Sex, Slot, StatKey } from '../../sim/types';
import { lookJoueur } from '../../view/actors/garderobe';
import { icon, itemKey } from '../icons';
import { barre, bulleObjet, cacheBulle, emplacement, h, infobulle, nombre, NOM_STAT, valeurStat, type Case } from '../widgets';
import { auClavier, bulle, cible, glissable, metCase, puce, type Ctx, type Vue } from './commun';
import { explique, GROUPES, niveauObjet, sources, valeur } from './logique';
import { creeSac } from './sac';

const GAUCHE: Slot[] = ['tete', 'cou', 'epaules', 'cape', 'torse', 'poignets'], DROITE: Slot[] = ['mains', 'ceinture', 'jambes', 'pieds', 'anneau1', 'anneau2'], BAS: Slot[] = ['arme', 'gauche', 'bijou'];
const RACE: Record<RaceId, Record<Sex, string>> = { humain: { f: 'Humaine', m: 'Humain' }, elfe: { f: 'Elfe', m: 'Elfe' }, orque: { f: 'Orque', m: 'Orque' } };
const CLASSE_F: Partial<Record<ClassId, string>> = { guerrier: 'Guerrière', voleur: 'Voleuse', magicien: 'Magicienne', pretre: 'Prêtresse' };
export const etatCivil = (st: PlayerState) => `${st.sex === 'f' ? CLASSE_F[st.cls] ?? CLASSES[st.cls].name : CLASSES[st.cls].name} · ${RACE[st.race][st.sex]}`;

/** Cadre de laiton où tourne le héros ; sans modèles 3D, son portrait peint. */
export function cadreHeros(ctx: Ctx, classe = ''): HTMLElement {
  const t = ctx.theatre, st = ctx.sim.state;
  return h('div.cadre-heros' + classe as 'div', null, t ? t.canvas : h('div.repli', null, icon('race/' + st.race), icon('classe/' + st.cls)));
}
export const pucesHeros = (ctx: Ctx) => { const t = ctx.theatre; return t && h('div.puces.vue-heros', null, puce('ui/precedent', 'Tourner à gauche', () => t.tourne(-0.8)), puce('ui/oeil', 'De près, de loin', () => t.zoome(t.proche ? -1 : 1)), puce('ui/combat', 'Dégainer, rengainer', () => { t.degaine = !t.degaine; ctx.son('saisit'); }), puce('ui/suivant', 'Tourner à droite', () => t.tourne(0.8))); };

export function personnage(ctx: Ctx): Vue {
  const { sim } = ctx, st = () => sim.state, places = new Map<Slot, { c: Case; n: HTMLElement }>();
  const retire = (s: Slot) => { if (st().equip[s]) ctx.ordre({ t: 'desequiper', slot: s }, 'retire'); };
  const place = (s: Slot) => {
    const c = emplacement(), n = h('span.place-n'), it = () => st().equip[s];
    places.set(s, { c, n });
    c.addEventListener('click', (e) => { if (auClavier(e)) retire(s); else ctx.son('clic'); });
    c.addEventListener('dblclick', () => retire(s)); c.addEventListener('contextmenu', (e) => { e.preventDefault(); retire(s); });
    infobulle(c, () => { const x = it(); return x ? bulleObjet(x, st(), { porte: true }) : bulle(SLOT_LABEL[s], h('p', null, s === 'gauche' && st().equip.arme && !canEquip(st(), { ...vide, slot: s }).ok ? 'Votre arme se tient à deux mains.' : 'Rien ici pour l’instant.')); });
    glissable(c, () => { const x = it(); return x ? { genre: 'porte', id: s, icone: itemKey(x) } : null; });
    cible(c, { prend: (p) => { const x = p.genre === 'sac' && st().bag.find((i) => i.uid === p.id); return !!x && canEquip(st(), x, s).ok; }, pose: (p) => equipe(st().bag.find((i) => i.uid === p.id)!, s) });
    return h('div.place', { 'data-s': s }, c, n);
  };
  const equipe = (it: Item, s?: Slot) => { cacheBulle(); if (ctx.ordre({ t: 'equiper', uid: it.uid, slot: s }, 'equipe')) ctx.theatre?.eclat('#ffe0a0'); };

  // ── héros
  const pouvoirs = h('div.pouvoirs');
  const xp = barre('#c9963f', { fine: true, trace: false }), nom = h('h2'), sous = h('p'), niveau = h('b'), moyenne = h('b');
  const heros = h('section.heros', null,
    h('header.heros-nom', null, h('div.ecu', null, niveau), h('div', null, nom, sous), pouvoirs),
    h('div.scene-heros', null, h('div.places.g', null, ...GAUCHE.map(place)), cadreHeros(ctx), h('div.places.d', null, ...DROITE.map(place)), pucesHeros(ctx), h('div.places.b', null, ...BAS.map(place))),
    xp.el);
  infobulle(xp.el, () => { const s = st(); return s.level >= MAX_LEVEL ? 'Niveau maximal atteint.' : `Expérience : ${nombre(Math.floor(s.xp))} sur ${nombre(xpToNext(s.level))}`; });

  // ── statistiques
  const lignes = new Map<StatKey, { v: HTMLElement; d: HTMLElement }>();
  const ligne = (k: StatKey, grande = false) => {
    const v = h('b.stat-v'), d = h('span.stat-d'), el = h('div.stat', { tabIndex: 0 }, icon('stat/' + k), h('span', null, NOM_STAT[k]), d, v); if (grande) el.classList.add('grande');
    infobulle(el, () => { const s = sim.player.stats; return bulle(`${NOM_STAT[k]} : ${valeur(k, s[k])}`, h('p', null, explique(k, s, st())), h('dl.fiche.bulle-bloc', null, ...sources(k, s, st()).flatMap(([n, x]) => [h('dt', null, n), h('dd', null, valeurStat(k, Math.round(x * 10) / 10))]))); });
    lignes.set(k, { v, d }); return el;
  };
  const gainEl = h('p.gain-vise');
  const stats = h('section.stats', null, h('div.ilvl', { tabIndex: 0 }, moyenne, h('span', null, 'Niveau d’objet', h('br'), 'moyen')), ligne('puissance', true), ligne('vie', true), ligne('armure', true), gainEl,
    h('div.stats-liste.defile', null, ...GROUPES.flatMap((g) => [h('h4', null, g.titre), ...g.stats.map((k) => ligne(k))])));
  infobulle(stats.firstElementChild as HTMLElement, () => 'La moyenne de vos quinze emplacements. Une arme à deux mains compte double. C’est le meilleur repère avant un donjon.');
  const ton = (v: number) => (v > 0 ? 'plus' : v < 0 ? 'moins' : 'doux');
  /** écarts si l'objet survolé était porté */
  const survol = (it: Item | null) => {
    const ok = it && canEquip(st(), { ...it, reqLevel: 1 }).ok, c = ok ? compare(st(), it) : null;
    for (const [k, l] of lignes) { const d = c?.stats.find((x) => x.stat === k)?.diff ?? 0; l.d.textContent = d ? valeurStat(k, d) : ''; l.d.className = 'stat-d ' + (d > 0 ? 'plus' : 'moins'); }
    gainEl.replaceChildren(...(c ? [h('span', { className: ton(c.degats) }, `Dégâts ${valeurStat('critique', c.degats)}`), h('span', { className: ton(c.survie) }, `Survie ${valeurStat('critique', c.survie)}`)] : []));
    for (const [s, p] of places) p.c.classList.toggle('compare', c?.slot === s);
  };

  // ── sac
  const sac = creeSac(ctx, { survol, depose: { genre: 'porte', fait: (s) => retire(s as Slot) },
    premier: { texte: 'Équiper', icone: 'ui/equiper', fait: (it) => equipe(it), non: (it) => canEquip(st(), it).why },
    second: { texte: 'Vendre', icone: 'ui/or', fait: (it) => { cacheBulle(); ctx.ordre({ t: 'vendre', uid: it.uid }, 'or'); }, non: (it) => (it.verrou ? 'Objet verrouillé.' : undefined) } });

  let habit = '', portait: PlayerState['equip'] = {};
  function maj() {
    const s = st(), c = sim.player.stats;
    nom.textContent = s.name; sous.textContent = etatCivil(s); niveau.textContent = String(s.level); moyenne.textContent = String(niveauObjet(s));
    xp.met(s.level >= MAX_LEVEL ? 1 : s.xp / xpToNext(s.level));
    for (const [k, p] of places) { const it = s.equip[k] ?? null; metCase(p.c, it, { vide: k }); p.n.textContent = it ? String(it.ilvl) : ''; p.n.dataset.r = it?.rarity ?? ''; }
    for (const [k, l] of lignes) l.v.textContent = valeur(k, c[k]);
    const pw = Object.values(s.equip).filter((x) => x?.power && POWERS[x.power]) as Item[], ens = activeSets(s);
    pouvoirs.replaceChildren(...pw.map((x) => { const p = POWERS[x.power!], b = h('div.pouvoir', { tabIndex: 0, 'data-r': x.rarity, 'aria-label': p.name }, icon(itemKey(x))); infobulle(b, () => bulle(p.name, h('p', null, p.desc), x.name !== p.name && h('p.bulle-bloc.doux', null, x.name))); return b; }),
      ...ens.map(({ set, pieces }) => { const b = h('div.pouvoir.ens', { tabIndex: 0, 'data-r': 'inhabituel', 'aria-label': `Ensemble ${set.name}` }, h('i.pieces', null, ...[0, 1, 2, 3].map((i) => h('i', { className: i < pieces ? 'on' : '' })))); infobulle(b, () => bulle(`Ensemble ${set.name}`, h('p', { className: pieces >= 2 ? 'plus' : 'doux' }, `2 pièces : ${set.two.desc}`), h('p', { className: pieces >= 4 ? 'plus' : 'doux' }, `4 pièces : ${set.four.desc}`))); return b; }));
    survol(null); sac.maj();
    if (ctx.theatre) { const l = lookJoueur(s), k = JSON.stringify(l); if (k !== habit) { const t = ctx.theatre, neuve = habit && (Object.keys(s.equip) as Slot[]).find((x) => s.equip[x]?.uid !== portait[x]?.uid); habit = k; void t.montreHeros(l).then(() => { if (neuve && k === habit) t.presente(neuve, s.equip.arme?.weapon); }); } portait = { ...s.equip }; }
  }
  maj();
  const quel = (el: HTMLElement) => [...places].find(([, p]) => p.c === el)?.[0];
  return {
    el: h('div.perso', null, heros, stats, sac.el), premier: sac.premier(), maj, image: (dt) => ctx.theatre?.image(dt),
    boutons: { action2: (el) => { const s = quel(el); if (s) retire(s); else sac.second(el); }, action3: (el) => { const it = st().equip[quel(el)!]; if (it) ctx.ordre({ t: 'verrouiller', uid: it.uid }, 'verrou'); else sac.verrou(el); } },
    aide: [['valider', 'Équiper ou retirer'], ['action2', 'Vendre'], ['action3', 'Verrouiller'], ['ongletD', 'Fenêtre suivante'], ['retour', 'Fermer']],
  };
}
const vide = { uid: '', base: '', name: '', slot: 'gauche', rarity: 'commun', ilvl: 1, reqLevel: 1, stats: {}, upgrade: 0, look: { model: '', icon: '' }, value: 0 } as Item;
