// Le grimoire : à gauche les sorts et les coups de l'arme portée, à droite la page du sort choisi, en bas la barre d'action à garnir.
import { CLASSES } from '../../data/classes';
import { WEAPON_LABEL } from '../../data/items';
import { WEAPONS } from '../../data/weapons';
import type { AbilityDef, School } from '../../sim/types';
import { icon, itemKey } from '../icons';
import { h, infobulle, touche, type Cmd } from '../widgets';
import { auClavier, bulleSort, cible, glissable, riche, type Ctx, type Vue } from './commun';
import { fiche, texteChiffre } from './logique';

const ECOLE: Record<School, string> = { physique: 'Physique', feu: 'Feu', givre: 'Givre', arcane: 'Arcane', ombre: 'Ombre', sacre: 'Sacré', nature: 'Nature', sang: 'Sang', foudre: 'Foudre', temps: 'Temps' };
const CASES: Cmd[] = ['s1', 's2', 's3', 's4'];

export function grimoire(ctx: Ctx): Vue {
  const { sim } = ctx, st = () => sim.state, c = CLASSES[st().cls], arme = WEAPONS[st().equip.arme?.weapon ?? c.startWeapon];
  const sorts = [...c.abilities, c.ult], coups: [AbilityDef, string][] = [...arme.light.map((a, i) => [a, `Attaque légère, ${['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième'][i]} coup`] as [AbilityDef, string]), [arme.heavy, 'Attaque lourde'], [arme.heavyCharged, 'Attaque lourde chargée'], [arme.art, 'Art d’arme']];
  let choix = sorts[0].id;
  const connu = (a: AbilityDef) => st().level >= a.level, reel = (a: AbilityDef) => (sorts.includes(a) ? sim.resolve(sim.player, a.id) : a);
  const place = (id: string, i: number) => { const a = sorts.find((x) => x.id === id)!; if (a === c.ult) return ctx.message('L’ultime a déjà sa case.', 'refus'); if (!connu(a)) return ctx.message(`${a.name} s’apprend au niveau ${a.level}.`, 'refus'); ctx.ordre({ t: 'barre', index: i as 0, ability: id }, 'sort_place'); };

  const lignes = new Map<string, HTMLButtonElement>();
  const ligne = (a: AbilityDef, note: string, sort: boolean) => {
    const etat = h('span.sort-etat', null, note), b = h('button.sort', { type: 'button', 'data-ecole': a.school, onclick: (e: MouseEvent) => { choisit(a.id); ctx.son('page'); if (auClavier(e) && sort && a !== c.ult && connu(a)) cases[0].focus(); } }, h('span.sort-icone', null, icon(a.icon, a.school)), h('span.sort-nom', null, h('b', null, a.name), etat));
    b.addEventListener('focus', () => choisit(a.id)); lignes.set(a.id, b);
    if (sort) { glissable(b, () => (a !== c.ult && connu(a) ? { genre: 'sort', id: a.id, icone: a.icon } : null)); }
    return b;
  };
  const page = h('div.page'), barre = h('div.barre-sorts');
  const cases = CASES.map((k, i) => {
    const b = h('button.case', { type: 'button', 'data-r': 'laiton', onclick: () => place(choix, i) }); infobulle(b, () => { const a = c.abilities.find((x) => x.id === st().bar[i]); return a ? bulleSort(reel(a), sim) : null; });
    glissable(b, () => { const a = c.abilities.find((x) => x.id === st().bar[i]); return a ? { genre: 'sort', id: a.id, icone: a.icon } : null; });
    cible(b, { prend: (p) => p.genre === 'sort', pose: (p) => place(p.id, i) });
    barre.append(h('div.case-barre', null, b, touche(k))); return b;
  });
  const ult = h('span.case.ultime', { 'data-r': 'relique' }, icon(c.ult.icon, c.ult.school)); infobulle(ult, () => bulleSort(reel(c.ult), sim)); barre.append(h('div.case-barre', null, ult, touche('ult')));

  function choisit(id: string) { choix = id; for (const [k, b] of lignes) b.classList.toggle('choisi', k === id); dessine(); }
  function dessine() {
    const coup = coups.find(([x]) => x.id === choix), brut = coup?.[0] ?? sorts.find((x) => x.id === choix)!, a = reel(brut), sort = !coup, i = st().bar.indexOf(a.id);
    const lies = c.talents.filter((t) => (st().talents[t.id] ?? 0) > 0 && t.effects.some((e) => 'ability' in e && e.ability === a.id));
    page.dataset.ecole = a.school;
    page.replaceChildren(h('div.page-tete', null, h('div.vignette', null, icon(a.icon, a.school)), h('div', null, h('h3', null, a.name), h('p', null, sort ? (a.id === c.ult.id ? 'Ultime' : 'Sort') + ` · ${ECOLE[a.school]}` : `${coup![1]} · ${ECOLE[a.school]}`), h('p', { className: sort && !connu(a) ? 'moins' : 'doux' }, !sort ? WEAPON_LABEL[arme.type] : !connu(a) ? `S’apprend au niveau ${a.level}` : i >= 0 ? `Dans la case ${i + 1} de votre barre` : a.id === c.ult.id ? 'Toujours prêt dans sa case' : 'Connu, absent de votre barre'))),
      h('p.page-texte', null, ...riche(texteChiffre(a, sim.player.stats.puissance))), h('dl.fiche', null, ...fiche(a, c).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
      ...(lies.length ? [h('div.page-talents', null, h('h4', null, 'Renforcé par vos talents'), ...lies.map((t) => h('span', null, icon(t.icon), t.name)))] : []));
  }
  function maj() {
    for (const a of sorts) { const b = lignes.get(a.id)!, i = st().bar.indexOf(a.id); b.classList.toggle('inconnu', !connu(a)); b.querySelector('.sort-etat')!.textContent = !connu(a) ? `Niveau ${a.level}` : a === c.ult ? 'Ultime' : i >= 0 ? `Case ${i + 1}` : 'Connu'; b.classList.toggle('pose', i >= 0 || a === c.ult); }
    cases.forEach((b, i) => { const a = c.abilities.find((x) => x.id === st().bar[i]); b.replaceChildren(...(a ? [icon(a.icon, a.school)] : [icon('vide/sort')])); b.classList.toggle('inconnu', !!a && !connu(a)); b.setAttribute('aria-label', `Case ${i + 1} : ${a?.name ?? 'vide'}`); });
    ult.classList.toggle('inconnu', !connu(c.ult)); dessine();
  }
  const porte = st().equip.arme, el = h('div.livre', null,
    h('section.feuillet.g', null, h('h3', null, `Sorts de ${c.name.toLowerCase()}`), h('div.sorts', null, ...sorts.map((a) => ligne(a, '', true))), h('h3', null, porte ? h('span.arme-portee', null, icon(itemKey(porte)), `Coups : ${porte.name}`) : `Coups : ${WEAPON_LABEL[arme.type]}`), h('div.sorts.coups', null, ...coups.map(([a, n]) => ligne(a, n.replace('Attaque légère, ', 'Légère, ').replace('Attaque lourde', 'Lourde').replace(' coup', ''), false)))),
    h('section.feuillet.d', null, page, h('div.garnir', null, h('p', null, 'Glissez un sort dans une case, ou choisissez-le et pressez 1 à 4.'), barre)));
  maj(); choisit(choix);
  return { el, premier: lignes.get(sorts[0].id), maj,
    touche(e) { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (i < 0) return false; if (sorts.some((a) => a.id === choix)) place(choix, i); return true; },
    aide: [['valider', 'Choisir, puis placer'], ['s1', 'à'], ['s4', 'Placer directement'], ['ongletG', 'Talents'], ['retour', 'Fermer']] };
}
