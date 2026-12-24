// Codex : bestiaire avec les taux de rencontre et de butin exacts, boss et champions, statistiques et records du héros.
import { AFFIXES } from '../../data/affixes';
import { BOSSES, type BossDef, type Reponse } from '../../data/bosses';
import { CONSUMABLES } from '../../data/consumables';
import { RARITY_LABEL, SLOT_LABEL } from '../../data/items';
import { PITY_FROM, PITY_MAX } from '../../data/loot';
import { CHAMPIONS, MONSTERS, type Monstre } from '../../data/monsters';
import { MAIN_CHAIN, QUESTS } from '../../data/quests';
import type { SimApi } from '../../sim/api';
import { RANKS } from '../../sim/curves';
import type { DungeonId, Rank, Rarity, School, ZoneId } from '../../sim/types';
import { PLANS } from '../../world/dungeons/plans';
import { icon } from '../icons';
import { ZONES } from '../panels/autel';
import { son } from '../panels/commun';
import { butinBoss } from '../panels/logique';
import { duree, h, infobulle, nombre, onglets } from '../widgets';
import { apresOnglet, fenetre, portrait, tempsJeu, typo, type Ecran } from './commun';
import { partExploree } from './exploration';
import { butin, chancesRang, partsParZone, pct, type Tirable } from './taux';

const FAMILLE: Record<string, string> = { loup: 'Loups', gelee: 'Gelées', puglin: 'Puglins', brigand: 'Brigands', insecte: 'Insectes', bete: 'Bêtes', mort_vivant: 'Morts-vivants', demon: 'Démons', araignee: 'Araignées', sylve: 'Peuple des bois', culte: 'Culte de la Suie', naga: 'Nagas', reptile: 'Reptiles', esprit: 'Esprits', ver: 'Vers des sables', golem: 'Golems', lycan: 'Lycans', geant: 'Géants', orc: 'Orcs', elementaire: 'Élémentaires', convoi: 'Convoi' };
const ECOLE: Record<School, string> = { physique: 'Physique', feu: 'Feu', givre: 'Givre', arcane: 'Arcane', ombre: 'Ombre', sacre: 'Sacré', nature: 'Nature', sang: 'Sang', foudre: 'Foudre', temps: 'Temps' };
export const REPONSE: Record<Reponse, [string, string]> = { esquive: ['Esquive', 'ui/roulade'], parade: ['Parade', 'ui/parade'], interruption: ['Interruption', 'ui/muet'], refuge: ['Refuge', 'stat/armure'], station: ['À tenir', 'ui/objectif'], renforts: ['Renforts', 'ui/ennemi'], piege: ['Piège', 'ui/alerte'] };
const RANGS: [Tirable, string][] = [['normal', 'Normal'], ['elite', 'Élite'], ['rare', 'Rare'], ['ultra', 'Ultra']], RARETES: Rarity[] = ['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'], NOM_RANG: Record<Rank, string> = { normal: 'normal', elite: 'élite', rare: 'rare', ultra: 'Ultra', boss: 'boss' };
/** ce que son tempérament change au combat */
const moeurs = (m: Monstre) => { const t = m.tp, l: string[] = []; if (t.groupe) l.push(t.groupe[1] > 1 ? `En bande de ${t.groupe[0]} à ${t.groupe[1]}` : 'Solitaire'); if (t.distance) l.push('Attaque de loin'); if (m.flying) l.push('Vole'); if (t.appel) l.push('Appelle à l’aide'); if (t.garde) l.push('Avance bouclier levé'); if (t.lourd) l.push('Ignore les coups légers'); if (t.esquive) l.push('Esquive vos coups lourds'); if (t.rage) l.push(`Enrage sous ${t.rage} % de vie`); if (t.fuite) l.push(`Fuit sous ${t.fuite} % de vie`); if (t.division) l.push('Se divise en mourant'); if (t.releve) l.push('Peut se relever une fois'); if (t.voleur) l.push('Vole votre or'); if (t.dormeur) l.push('Se fait passer pour un coffre'); if (t.explose) l.push('Se jette sur vous et explose'); return l; };
const n2 = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
type Page = 'betes' | 'boss' | 'bilan';

export function creeCodex(racine: HTMLElement, sim: SimApi, o: { fermee?: () => void } = {}): Ecran {
  const st = sim.state, chance = sim.player.stats.chance, B = Object.values(MONSTERS).filter((m) => !m.inerte && m.codex), BO = Object.values(BOSSES).sort((a, b) => a.niveau - b.niveau), vus = B.filter((m) => st.codex[m.id]);
  const gauche = h('section.feuillet.g.cx-gauche'), droite = h('section.feuillet.d.cx-droite'), corps = h('div.livre.codex', null, gauche, droite), record = (id: string) => st.bosses[id] ?? st.bosses['boss_' + id];
  let page: Page = 'betes', lieu: ZoneId | 'tout' = 'tout', mode = 0, choix = vus[0]?.id ?? B[0].id, boss = BO[0].id, combat = true;
  const MODES: [string, Parameters<typeof chancesRang>[1]][] = [['Dans le monde', {}], ['En donjon', { donjon: true }], ['En héroïque', { donjon: true, heroique: true }], [`En Faille, palier ${st.faille + 1}`, { donjon: true, palier: st.faille + 1 }]];

  // ───────────── Bestiaire
  function betes() {
    const grille = h('div.cx-grille.defile'), filtres = h('div.puces', null, ...(['tout', ...Object.keys(ZONES)] as (ZoneId | 'tout')[]).map((z) => { const nom = z === 'tout' ? 'Toutes les contrées' : ZONES[z].nom, b = h('button.puce', { type: 'button', 'aria-label': nom, 'aria-pressed': String(z === lieu), onclick: () => { lieu = z; for (const x of filtres.children) x.setAttribute('aria-pressed', String(x === b)); remplit(); } }, icon(z === 'tout' ? 'ui/carte' : 'zone/' + z)); infobulle(b, () => nom); return b; }));
    const remplit = () => { const l = B.filter((m) => lieu === 'tout' || m.zones?.includes(lieu) || (m.dungeons ?? []).some((d) => sim.world.pois.find((p) => p.dungeon === d)?.zone === lieu && d !== 'faille')); grille.replaceChildren(...l.map((m) => { const c = st.codex[m.id], b = h('button', { type: 'button', className: 'cx-bete' + (c ? '' : ' inconnue') + (m.id === choix ? ' choisi' : ''), 'data-id': m.id, onclick: () => bete(m.id) }, portrait(m.id), h('span', null, c ? typo(m.name) : 'Inconnu'), c && c.best !== 'normal' && icon('rang/' + c.best)); b.addEventListener('focus', () => bete(m.id)); return b; })); compte.textContent = `${l.filter((m) => st.codex[m.id]).length} / ${l.length}`; if (!l.some((m) => m.id === choix) && l[0]) bete(l[0].id); };
    const compte = h('b.cx-compte'); gauche.replaceChildren(h('div.cx-filtres', null, filtres, compte), grille); remplit(); bete(choix); return grille.querySelector<HTMLElement>('.choisi');
  }
  function bete(id: string) {
    choix = id; for (const b of gauche.querySelectorAll<HTMLElement>('.cx-bete')) b.classList.toggle('choisi', b.dataset.id === id);
    const m = MONSTERS[id], c = st.codex[id], parts = partsParZone(id, sim.world.spawns), dj = (m.dungeons ?? []).filter((d) => d !== 'faille') as Exclude<DungeonId, 'faille'>[];
    if (!c) return void droite.replaceChildren(h('div.cx-tete.inconnue', null, h('div.cx-portrait', null, portrait(id)), h('div', null, h('h3', null, 'Créature inconnue'), h('p.cx-sous', null, 'Terrassez-en une pour ouvrir sa page'))), h('p.cx-texte', null, parts.length ? `On en aurait vu du côté de ${parts.slice(0, 2).map((x) => ZONES[x.zone].nom).join(' et de ')}.` : dj.length ? `Elle ne sort pas de sous terre : ${dj.map((d) => typo(PLANS[d].name)).join(', ')}.` : 'Personne n’a su dire où elle vit.'));
    const cote = MODES[mode], ch = chancesRang(st, cote[1]), R = RANGS.map(([r]) => butin(r, m.loot, st, { chance, heroique: cote[1]!.heroique })), res = Object.entries(m.resist ?? {}).filter(([, v]) => v) as [School, number][], normal = R[0];
    const rang = (t: string, f: (i: number) => string, cls = '') => h('tr', { className: cls }, h('th', { scope: 'row' }, t), ...RANGS.map((_, i) => h('td', null, f(i))));
    droite.replaceChildren(h('div.cx-tete', null, h('div.cx-portrait', null, portrait(id)), h('div', null, h('h3', null, typo(m.name)), h('p.cx-sous', null, FAMILLE[m.family] ?? ''), h('p', null, h('b', null, nombre(c.kills)), c.kills > 1 ? ' abattus' : ' abattu', ...(c.best !== 'normal' ? [' · rencontré jusqu’au rang ', h('b', null, NOM_RANG[c.best])] : [])))),
      h('div.cx-defile.defile', null, h('p.cx-texte', null, typo(m.codex)), h('ul.cx-traits', null, ...moeurs(m).map((t) => h('li', null, t)), ...res.map(([e, v]) => h('li', { className: v > 0 ? 'resiste' : 'craint' }, icon('ecole/' + e), v > 0 ? `Résiste : ${ECOLE[e]} ${v} %` : `Craint : ${ECOLE[e]} +${-v} %`))),
        h('p.cx-ou', null, ...parts.slice(0, 3).flatMap((x, i) => [i ? ' · ' : '', `${ZONES[x.zone].nom} `, h('b', null, pct(x.pct)), ' des rencontres']), parts.length && dj.length ? ' · ' : '', dj.length ? dj.map((d) => typo(PLANS[d].name)).join(', ') : '', !parts.length && !dj.length ? 'Apparaît lors des embuscades, des invasions et dans les Failles.' : ''),
        h('table.cx-table', null, h('thead', null, h('tr', null, h('th', null, h('button.cx-mode', { type: 'button', onclick: change }, MODES[mode][0], icon('ui/suivant'))), ...RANGS.map(([r, t]) => h('th', { scope: 'col', 'data-rang': r }, t)))),
          h('tbody', null, rang('Rencontre', (i) => pct(ch[RANGS[i][0]]), 'fort'), rang('Vie, dégâts', (i) => { const r = RANKS[RANGS[i][0]]; return i ? `×${n2(r.hp)}, ×${n2(r.dmg)}` : '×1, ×1'; }), rang('Butin moyen', (i) => `${n2(R[i].objets)} objet${R[i].objets >= 2 ? 's' : ''}`),
            ...RARETES.map((r) => { const l = rang(RARITY_LABEL[r], (i) => { const x = R[i].raretes.find((y) => y.r === r); return x ? pct(x.pct) : '—'; }, 'rarete'); l.dataset.r = r; return l; }), rang('Éclat d’ambre', (i) => pct(R[i].eclat)))),
        h('p.cx-note', null, `Chance d’obtenir au moins un objet de chaque rareté, votre chance de butin (${nombre(Math.round(chance))} %) comprise. Poches : or ${pct(normal.or)}, ${normal.poches.map(([k, v]) => `${CONSUMABLES[k].name.toLowerCase()} ${pct(v)}`).join(', ')}.`)));
  }
  const change = () => { const f = document.activeElement?.classList.contains('cx-mode'), y = droite.querySelector('.cx-defile')?.scrollTop ?? 0; mode = (mode + 1) % MODES.length; son('page'); bete(choix); droite.querySelector('.cx-defile')?.scrollTo(0, y); if (f) droite.querySelector<HTMLElement>('.cx-mode')?.focus(); };

  // ───────────── Boss et champions
  function listeBoss() {
    const l = (id: string, image: Node, nom: string, sous: string, niveau: string, on: boolean) => { const b = h('button', { type: 'button', className: 'cx-boss' + (on ? '' : ' inconnue') + (id === boss ? ' choisi' : ''), 'data-id': id, onclick: () => fiche(id) }, image, h('span', null, h('b', null, nom), h('small', null, sous)), h('i', null, niveau)); b.addEventListener('focus', () => fiche(id)); return b; };
    gauche.replaceChildren(h('div.cx-liste.defile', null, h('h4', null, 'Seigneurs des profondeurs'), ...BO.map((b) => { const r = record(b.id); return l(b.id, portrait(b.id, 'boss'), b.name, r?.kills ? `Vaincu ${r.kills} fois${r.heroic ? `, dont ${r.heroic} en héroïque` : ''}` : typo(PLANS[b.instance as Exclude<DungeonId, 'faille'>].name), String(b.niveau), !!r?.kills); }),
      h('h4', null, 'Champions des contrées'), ...(Object.keys(CHAMPIONS) as ZoneId[]).map((z) => { const c = CHAMPIONS[z], p = sim.world.pois.find((q) => q.kind === 'champion' && q.zone === z), vu = !!p && st.discovered.includes(p.id); return l('champion_' + z, portrait(c.def, 'rare'), vu ? typo(c.name) : 'Champion inconnu', ZONES[z].nom, String(p?.level ?? ''), vu); })));
    fiche(boss); return gauche.querySelector<HTMLElement>('.choisi');
  }
  function fiche(id: string) {
    boss = id; for (const b of gauche.querySelectorAll<HTMLElement>('.cx-boss')) b.classList.toggle('choisi', b.dataset.id === id);
    if (id.startsWith('champion_')) return champion(id.slice(9) as ZoneId);
    const b = BOSSES[id], r = record(id), pages = h('div.cx-pages', null, ...['Le combat', 'Le butin'].map((t, i) => h('button', { type: 'button', 'aria-pressed': String(combat === !i), onclick: () => { combat = !i; son('page'); fiche(id); droite.querySelectorAll<HTMLElement>('.cx-pages button')[i].focus(); } }, t)));
    droite.replaceChildren(h('div.cx-tete', null, h('div.cx-portrait', null, portrait(id, 'boss')), h('div', null, h('h3', null, b.name), h('p.cx-sous', null, `${b.titre} · niveau ${b.niveau}`), h('p', null, ...(r?.kills ? ['Vaincu ', h('b', null, `${r.kills} fois`), r.bestTime ? [' · meilleur temps ', h('b', null, duree(r.bestTime))] : '', r.bestUnder ? [' · battu avec ', h('b', null, `${r.bestUnder} niveau${r.bestUnder > 1 ? 'x' : ''} de moins`)] : ''].flat() : [`Règne sur ${typo(PLANS[b.instance as Exclude<DungeonId, 'faille'>].name)}. Pas encore vaincu.`])))), pages,
      h('div.cx-defile.defile', null, ...(combat ? mecaniques(b) : tresor(b, !r?.kills))));
  }
  const mecaniques = (b: BossDef) => [h('p.cx-texte', null, typo(b.codex)), ...b.mecaniques.map((m) => h('div.cx-meca', null, icon(REPONSE[m.type][1]), h('div', null, h('p', null, h('b', null, typo(m.nom)), h('span', null, REPONSE[m.type][0] + (m.phase > 1 ? ` · phase ${m.phase}` : '') + (m.heroique ? ' · héroïque' : ''))), h('p', null, typo(m.desc)))))];
  function tresor(b: BossDef, premiere: boolean) {
    const N = butinBoss(b, st, { chance }), H = butinBoss(b, st, { chance, heroique: true }), P = butinBoss(b, st, { chance, premiere: true }), cols: [string, typeof N][] = [['Normal', N], ['Héroïque', H], ...(premiere ? [['1re victoire', P] as [string, typeof N]] : [])], cases = (f: (x: typeof N) => number | undefined) => cols.map(([, x]) => { const v = f(x); return h('td', null, v ? pct(v) : '—'); });
    return [h('table.cx-table', null, h('thead', null, h('tr', null, h('th', null, 'Au moins un objet'), ...cols.map(([t]) => h('th', { scope: 'col' }, t)))), h('tbody', null, ...N.raretes.map(({ r }) => h('tr.rarete', { 'data-r': r }, h('th', { scope: 'row' }, RARITY_LABEL[r]), ...cases((x) => x.raretes.find((y) => y.r === r)?.pct))))),
      h('table.cx-table', null, h('thead', null, h('tr', null, h('th', null, 'Qu’on ne trouve que chez lui'), ...cols.map(([t]) => h('th', { scope: 'col' }, t)))), h('tbody', null, ...N.objets.map((q) => h('tr.objet', { 'data-r': 'epique' }, h('th', { scope: 'row' }, typo(q.nom), h('small', null, SLOT_LABEL[q.slot])), ...cases((x) => x.objets.find((y) => y.nom === q.nom)?.pct))), ...N.pouvoirs.map(({ p }) => { const l = h('tr.objet', { 'data-r': p.rarity }, h('th', { scope: 'row' }, typo(p.name), h('small', null, `${RARITY_LABEL[p.rarity]} · ${SLOT_LABEL[p.slot]}`)), ...cases((x) => x.pouvoirs.find((y) => y.p === p)?.pct)); return l; }))),
      h('p.cx-note', null, `Votre chance de butin (${nombre(Math.round(chance))} %) est comprise. Une légende déjà en votre possession revient trois fois moins souvent.`)];
  }
  function champion(z: ZoneId) {
    const c = CHAMPIONS[z], p = sim.world.pois.find((q) => q.kind === 'champion' && q.zone === z), vu = !!p && st.discovered.includes(p.id), b = butin('rare', MONSTERS[c.def].loot, st, { chance });
    droite.replaceChildren(h('div', { className: 'cx-tete' + (vu ? '' : ' inconnue') }, h('div.cx-portrait', null, portrait(c.def, 'rare')), h('div', null, h('h3', null, vu ? typo(c.name) : 'Champion inconnu'), h('p.cx-sous', null, `Champion · ${ZONES[z].nom} · niveau ${p?.level ?? ''}`), h('p', null, vu ? typo(p!.name) : 'Trouvez son repaire pour ouvrir sa page.'))), ...(vu ? [h('div.cx-defile.defile', null, h('p.cx-texte', null, `${typo(MONSTERS[c.def].codex)} Celui-là a un nom, et l’a mérité. Il revient dix minutes après sa mort.`), ...c.affixes.map((a) => h('div.cx-meca', null, icon('affixe/' + a), h('div', null, h('p', null, h('b', null, AFFIXES[a].name), h('span', null, 'Affixe')), h('p', null, typo(AFFIXES[a].desc))))),
      h('table.cx-table', null, h('thead', null, h('tr', null, h('th', null, 'Au moins un objet'), h('th', null, 'Toujours de rang rare'))), h('tbody', null, ...b.raretes.map((x) => h('tr.rarete', { 'data-r': x.r }, h('th', { scope: 'row' }, RARITY_LABEL[x.r]), h('td', null, pct(x.pct))))))) ] : []));
  }

  // ───────────── Bilan du héros
  function bilan() {
    const s = (k: string) => nombre(st.stats[k] ?? 0), bloc = (t: string, l: [string, string][]) => [h('h4', null, t), h('dl.cx-chiffres', null, ...l.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]))], rendues = Object.keys(st.quests).filter((q) => st.quests[q].state === 'rendue'), ch = chancesRang(st), L = Math.max(0, PITY_MAX - st.pity.legendaire);
    gauche.replaceChildren(h('div.cx-bilan.defile', null, ...bloc('Au combat', [['Ennemis abattus', s('victoires')], ['dont élites', s('victoires_elite')], ['dont rares', s('victoires_rare')], ['dont Ultras', s('victoires_ultra')], ['Boss vaincus', s('victoires_boss')], ['Boss qui ont gagné', s('boss_perdus')], ['Parades', s('parades')], ['Esquives parfaites', s('esquives')], ['Ruptures', s('ruptures')], ['Morts', s('morts')]]),
      ...bloc('Sur les chemins', [['Temps de jeu', tempsJeu(st.playtime)], ['Marches explorées', pct(partExploree(st) * 100)], ['Lieux découverts', `${st.discovered.length} / ${sim.world.pois.length}`], ['Autels reconnus', `${st.waypoints.length} / ${sim.world.pois.filter((p) => p.kind === 'autel').length}`], ['Coffres ouverts', s('coffres')], ['Événements réussis', s('evenements')], ['Étapes de l’histoire', `${rendues.filter((q) => QUESTS[q]?.chapter).length} / ${MAIN_CHAIN.length}`], ['Services rendus', `${rendues.filter((q) => QUESTS[q] && !QUESTS[q].chapter).length} / ${Object.values(QUESTS).filter((q) => !q.chapter).length}`], ['Objets trouvés', s('objets')], ['Espèces au codex', `${vus.length} / ${B.length}`]])));
    droite.replaceChildren(h('div.cx-bilan.defile', null, h('h4', null, 'Records'), h('table.cx-table.records', null, h('thead', null, h('tr', null, h('th', null, 'Boss'), h('th', null, 'Victoires'), h('th', null, 'Héroïque'), h('th', null, 'Meilleur temps'), h('th', null, 'Niveaux de moins'))), h('tbody', null, ...BO.map((b) => { const r = record(b.id); return h('tr', { className: r?.kills ? '' : 'vide' }, h('th', { scope: 'row' }, b.name), h('td', null, r?.kills ? nombre(r.kills) : '—'), h('td', null, r?.heroic ? nombre(r.heroic) : '—'), h('td', null, r?.bestTime ? duree(r.bestTime) : '—'), h('td', null, r?.bestUnder ? String(r.bestUnder) : '—')); }))),
      h('p.cx-ou', null, 'Meilleur palier de Faille : ', h('b', null, st.faille ? String(st.faille) : 'aucun')), h('h4', null, 'Votre chance, en ce moment'), h('dl.cx-chiffres.larges', null, h('dt', null, `Rencontrer un rare (${nombre(st.pity.rare)} ennemis sans en voir)`), h('dd', null, pct(ch.rare)), h('dt', null, `Rencontrer un Ultra (${nombre(st.pity.ultra)} sans en voir)`), h('dd', null, pct(ch.ultra)), h('dt', null, 'Légendaire garanti au plus tard'), h('dd', null, L ? `dans ${nombre(L)} objets` : 'au prochain objet')),
      h('p.cx-note', null, `Plus la malchance dure, plus la chance monte : +2 % par ennemi pour un rare, +0,6 % pour un Ultra. Pour un légendaire, elle grimpe après ${PITY_FROM} objets sans en trouver.`))); return null;
  }
  const affiche = () => { corps.dataset.page = page; return page === 'betes' ? betes() : page === 'boss' ? listeBoss() : bilan(); };
  const tabs = onglets([{ id: 'betes', texte: 'Bestiaire' }, { id: 'boss', texte: 'Boss' }, { id: 'bilan', texte: 'Votre histoire' }], (id) => { page = id as Page; son('page'); const c = affiche(); apresOnglet(() => c); }, page), premier = affiche();
  return fenetre(racine, { titre: 'Codex', sous: `${vus.length} espèces étudiées sur ${B.length}`, tete: tabs, corps: h('div.f-corps', null, corps), premier, fin: o.fermee, aide: [['valider', 'Lire'], ['action2', 'Changer de tableau'], ['ongletG', ''], ['ongletD', 'Pages'], ['retour', 'Fermer']],
    boutons: { action2: () => { if (page === 'betes' && st.codex[choix]) change(); else if (page === 'boss' && BOSSES[boss]) { combat = !combat; son('page'); fiche(boss); } } } });
}
