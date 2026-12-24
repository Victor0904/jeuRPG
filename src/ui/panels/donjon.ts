// Choix du donjon : les douze instances et la Faille. Le boss en pied, ce qu'il fait, ce qu'il donne, et la difficulté.
import { BOSSES, type Reponse } from '../../data/bosses';
import { RARITY_LABEL, SLOT_LABEL } from '../../data/items';
import { MODIFICATEURS } from '../../sim/boss/faille';
import { makeItem } from '../../sim/loot';
import { Rng } from '../../sim/rng';
import type { DungeonId, Rarity, Slot } from '../../sim/types';
import { PLANS } from '../../world/dungeons/plans';
import { icon } from '../icons';
import { bouton, duree, h, infobulle, nombre, onglets } from '../widgets';
import { ZONES } from './autel';
import { bulle, caseObjet, puce, type Ctx, type Ouverture, type Vue } from './commun';
import { bossDe, butinBoss, difficulte, niveauInstance, pourcent } from './logique';

const REPONSE: Record<Reponse, [string, string]> = { esquive: ['Esquive', 'ui/roulade'], parade: ['Parade', 'ui/parade'], interruption: ['Interruption', 'ui/muet'], refuge: ['Refuge', 'stat/armure'], station: ['À tenir', 'ui/objectif'], renforts: ['Renforts', 'ui/ennemi'], piege: ['Piège', 'ui/alerte'] };
const DONJONS = Object.keys(PLANS).filter((k) => k !== 'faille') as Exclude<DungeonId, 'faille'>[];

export function donjon(ctx: Ctx, o: Ouverture): Vue {
  const { sim } = ctx, st = () => sim.state, lieu = (id: DungeonId) => sim.world.pois.find((q) => q.dungeon === id);
  const proche = () => DONJONS.reduce((a, b) => (Math.abs(PLANS[b].level - st().level) < Math.abs(PLANS[a].level - st().level) ? b : a));
  let choix = (o.id as DungeonId) ?? proche(), heroique = false, palier = st().faille + 1, page = 'combat', vu = '';
  const exploit = (id: string) => st().bosses[id] ?? st().bosses['boss_' + id];

  const lignes = new Map<DungeonId, HTMLButtonElement>();
  const ligne = (id: DungeonId, nom: string, niveau: number, ic: string) => {
    const b = h('button.instance', { type: 'button', onclick: () => { choisit(id); ctx.son('clic'); } }, icon(ic), h('span.instance-nom', null, h('b', null, nom), h('span')), h('span.instance-niv', null, niveau)); b.addEventListener('focus', () => choisit(id)); lignes.set(id, b); return b;
  };
  const liste = h('section.instances.defile', null, ...DONJONS.map((id) => { const p = PLANS[id]; return ligne(id, p.name.replace(/'/g, '’'), p.level, lieu(id)?.kind === 'mine' ? 'poi/mine' : 'poi/donjon'); }), ligne('faille', 'Faille astrale', 30, 'poi/faille'));
  const scene = h('div.cadre-heros.large'), entete = h('div.boss-nom'), modes = h('div.modes'), seuil = h('div.seuil'), onglet = onglets([{ id: 'combat', texte: 'Le combat', icone: 'ui/combat' }, { id: 'butin', texte: 'Le butin', icone: 'ui/butin' }], (k) => { page = k; ctx.son('onglet'); detail(); }), feuille = h('div.feuille-boss.defile');

  function choisit(id: DungeonId) { if (id === choix) return; choix = id; heroique = heroique && !!exploit(bossDe(id)?.id ?? ''); maj(); }
  /** le boss en pied ; pour la Faille, une silhouette tirée au sort */
  async function montre() {
    if (vu === choix) return; vu = choix; const id = choix, t = ctx.theatre, b = bossDe(id) ?? Object.values(BOSSES)[Math.floor(Math.random() * 12)]; scene.classList.add('attend'); const ok = t && b ? await t.montreBete(b.model, b.tint, 2.1) : false; if (choix !== id) return;
    scene.classList.remove('attend'); scene.classList.toggle('faille', id === 'faille'); scene.replaceChildren(ok ? t!.canvas : h('div.repli', null, icon(id === 'faille' ? 'poi/faille' : 'rang/boss')));
  }
  function detail() {
    const b = bossDe(choix), faille = choix === 'faille';
    if (page === 'combat') {
      const m = faille ? MODIFICATEURS.map((x) => ({ nom: x.nom, desc: x.desc, ic: 'poi/faille', note: `Dès le palier ${x.palier}`, actif: palier >= x.palier })) : b!.mecaniques.map((x) => ({ nom: x.nom, desc: x.desc, ic: REPONSE[x.type][1], note: REPONSE[x.type][0] + (x.phase > 1 ? ` · phase ${x.phase}` : '') + (x.heroique ? ' · héroïque' : ''), actif: !x.heroique || heroique }));
      feuille.replaceChildren(h('p.signature', null, faille ? 'Salles, élites et boss tirés au sort. Chaque palier franchi ouvre le suivant et ajoute 12 % de vie et 6 % de dégâts aux ennemis.' : b!.signature), ...m.map((x) => h('div.mecanique', { tabIndex: 0, className: 'mecanique' + (x.actif ? '' : ' eteint') }, icon(x.ic), h('div', null, h('p', null, h('b', null, x.nom), h('span', null, x.note)), h('p', null, x.desc)))));
    } else {
      const s = st(), cible = b ?? { ...Object.values(BOSSES)[0], id: '', butin: [] }, premiere = !!b && !(s.stats['premiere_' + b.id] > 0), x = butinBoss(cible, s, { chance: sim.player.stats.chance, heroique, premiere }), r = new Rng(1), apercu = (o: { slot?: Slot; power?: string; rarity: Rarity }, tint?: [string, string]) => { const it = makeItem(() => r.next(), { cls: s.cls, ilvl: b!.niveau, ...o }), c = caseObjet(tint ? { ...it, look: { ...it.look, tint } } : it); c.tabIndex = -1; c.style.pointerEvents = 'none'; return c; };
      feuille.replaceChildren(h('p.signature', null, premiere ? 'Première victoire : un objet épique, au moins, est assuré.' : 'Chances d’obtenir au moins un objet de chaque rareté.'),
        h('div.chances', null, ...x.raretes.flatMap((r) => [h('span', { 'data-r': r.r }, RARITY_LABEL[r.r]), h('i.chance', { 'data-r': r.r }, h('i', { style: `width:${Math.max(1.5, r.pct)}%` })), h('b', null, pourcent(r.pct))])),
        ...(x.objets.length ? [h('h4', null, 'Ses affaires'), ...x.objets.map((q) => { const e = h('div.trophee', { tabIndex: 0, 'data-r': 'epique' }, apercu({ slot: q.slot, rarity: 'epique' }, q.tint), h('span', null, h('b', null, q.nom), h('span.doux', null, SLOT_LABEL[q.slot])), h('b', null, pourcent(q.pct))); infobulle(e, () => bulle(q.nom, h('p.doux', null, `Épique · ${SLOT_LABEL[q.slot]}. Sa matière s’adapte à votre classe.`), h('p.bulle-bloc.bulle-saveur', null, `« ${q.saveur} »`))); return e; })] : []),
        ...(x.pouvoirs.length ? [h('h4', null, 'Ses légendes'), ...x.pouvoirs.map(({ p, pct }) => { const e = h('div.trophee', { tabIndex: 0, 'data-r': p.rarity }, apercu({ power: p.id, rarity: p.rarity }), h('span', null, h('b', null, p.name), h('span.doux', null, `${RARITY_LABEL[p.rarity]} · ${SLOT_LABEL[p.slot]}`)), h('b', null, pourcent(pct))); infobulle(e, () => bulle(p.name, h('p', null, p.desc), h('p.bulle-bloc.bulle-saveur', null, `« ${p.flavor} »`))); return e; })] : []),
        h('p.doux.chance-note', null, `Votre chance de butin (${nombre(Math.round(sim.player.stats.chance))} %) est comprise. Le Codex montre toutes les tables.`));
    }
  }
  function maj() {
    const b = bossDe(choix), faille = choix === 'faille', base = faille ? 30 : PLANS[choix as Exclude<DungeonId, 'faille'>].level, niv = niveauInstance(base, heroique, faille), d = difficulte(st().level, niv), e = b && exploit(b.id), zone = lieu(choix)?.zone ?? 'hautebrise';
    for (const [id, l] of lignes) { const q = bossDe(id), x = q && exploit(q.id); l.classList.toggle('choisi', id === choix); l.dataset.ton = difficulte(st().level, id === 'faille' ? 30 : PLANS[id as 'trone'].level).ton; l.querySelector('.instance-nom > span')!.textContent = id === 'faille' ? (st().faille ? `Palier ${st().faille} franchi` : 'Aucun palier franchi') : x ? `${q!.name}, vaincu ${x.kills} fois` : q!.name; l.classList.toggle('vaincu', !!x); }
    entete.replaceChildren(h('h3', null, faille ? 'Faille astrale' : b!.name), h('p', null, faille ? 'Au-dessus du vide, rien n’est deux fois pareil' : b!.titre), h('p.doux', null, `${ZONES[zone].nom}${e?.bestTime ? ` · meilleur temps ${duree(e.bestTime)}` : ''}${e?.heroic ? ` · ${e.heroic} victoire${e.heroic > 1 ? 's' : ''} héroïque${e.heroic > 1 ? 's' : ''}` : ''}`));
    const mode = (t: string, sous: string, actif: boolean, f: () => void, non?: string) => { const x = h('button.mode', { type: 'button', 'aria-pressed': String(actif), 'aria-disabled': non ? 'true' : undefined, onclick: () => { if (non) return ctx.message(non, 'refus'); ctx.son('onglet'); f(); maj(); } }, h('b', null, t), h('span', null, sous)); if (non) infobulle(x, () => non); return x; };
    if (faille) { const max = st().faille + 1; modes.replaceChildren(h('div.palier-choix', null, puce('ui/moins', 'Palier plus bas', () => { palier = Math.max(1, palier - 1); vu = ''; ctx.son('onglet'); maj(); }), h('div', null, h('b', null, `Palier ${palier}`), h('span', null, `Ennemis : vie ×${nombre(Math.round(1.12 ** (palier - 1) * 100) / 100)}, dégâts ×${nombre(Math.round(1.06 ** (palier - 1) * 100) / 100)}`)), puce('ui/plus', palier < max ? 'Palier plus haut' : `Franchissez le palier ${max} pour ouvrir le suivant`, () => { if (palier >= max) return ctx.message(`Franchissez d’abord le palier ${max}.`, 'refus'); palier++; vu = ''; ctx.son('onglet'); maj(); }))); }
    else modes.replaceChildren(mode('Normal', `Niveau ${base}`, !heroique, () => { heroique = false; }), mode('Héroïque', 'Niveau 30, butin meilleur', heroique, () => { heroique = true; }, e ? undefined : 'Battez d’abord ce boss en mode normal.'));
    const la = o.id === choix;
    seuil.replaceChildren(h('div', { className: 'difficulte ' + d.ton }, icon(d.ton === 'mortel' ? 'poi/ruines' : d.ton === 'dur' ? 'ui/alerte' : 'ui/parade'), h('span', null, h('b', null, `${d.texte} · niveau ${niv}`), h('span', null, la ? `Vous êtes niveau ${st().level}` : `À rejoindre : ${ZONES[zone].nom}`))),
      bouton('Entrer', () => { ctx.ferme(); if (!ctx.ordre({ t: 'entrer', dungeon: choix, heroic: heroique, tier: faille ? palier : undefined }, 'entree')) ctx.ouvre('donjon', o); }, { genre: 'cire', non: la ? undefined : `Rendez-vous à l’entrée : ${lieu(choix)?.name ?? 'inconnue'}, ${ZONES[zone].nom}.` }));
    detail(); void montre();
  }
  const el = h('div.donjons', null, liste, h('section.boss', null, h('div.boss-scene', null, scene, entete), modes, seuil), h('section.boss-detail', null, onglet, feuille));
  maj();
  return { el, premier: lignes.get(choix), maj, image: (dt) => ctx.theatre?.image(dt), aide: [['valider', 'Choisir'], ['ongletD', 'Combat ou butin'], ['retour', 'Partir']] };
}
