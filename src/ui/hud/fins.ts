// Deux écrans courts : le bilan d'un donjon terminé et la mort du héros. Ils comptent eux-mêmes ce qu'ils racontent, à partir des événements.
import { BOSSES } from '../../data/bosses';
import { registry, type SimApi } from '../../sim/api';
import type { Item, Rarity, SimEvent } from '../../sim/types';
import { icon } from '../icons';
import { aide, bouton, bulleObjet, duree, emplacement, h, infobulle, nombre, ouvreCouche } from '../widgets';

const RANGS: Rarity[] = ['relique', 'legendaire', 'epique', 'rare', 'inhabituel', 'commun'];
const zero = (t: number) => ({ debut: t, boss: t, fin: 0, degats: 0, subis: 0, gros: 0, grosNom: '', parades: 0, esquives: 0, ruptures: 0, morts: 0, tues: 0, or: 0, xp: 0, butin: [] as Item[] });
const pluriel = (n: number, t: string) => (n > 1 ? t.replace(/(?= |$)/g, 's') : t);
/** conseil tiré de la mécanique qui ressemble au coup fatal, sinon d'une mécanique du boss */
export function conseil(boss: string | undefined, coup: string, n: number): string {
  const m = boss ? BOSSES[boss]?.mecaniques.filter((x) => !x.heroique) : undefined;
  if (m?.length) { const x = m.find((k) => coup && (k.nom.toLowerCase().includes(coup.toLowerCase()) || coup.toLowerCase().includes(k.nom.toLowerCase()))) ?? m[n % m.length]; return `${x.nom} : ${x.desc}`; }
  const g = ['La roulade rend invulnérable un tiers de seconde. Partez au dernier moment : l’esquive parfaite ralentit le temps.', 'Un cercle de braise au sol s’esquive, un cercle de laiton se pare, un cercle de givre protège.', 'Les coups lourds remplissent la Rupture. Une cible rompue encaisse bien plus.', 'Verrouillez une cible pour tourner autour d’elle sans la perdre de vue.', 'Les incantations dorées s’interrompent d’un coup lourd ou d’un sort d’interruption.'];
  if (coup === 'Chute') return 'Une longue chute blesse. Descendez par la pente, ou visez l’eau profonde : elle amortit tout.';
  return g[n % g.length];
}

interface Coup { nom: string; def: string; capacite: string; degats: number }
/** Ce qu'on lira si ce coup est le dernier. Le héros qui se blesse seul sans capacité est tombé ; les dangers sans auteur (« piege ») portent le nom de ce qu'ils sont. */
export function coupFatal(e: Extract<SimEvent, { t: 'degats' }>, moi: number, s: { name: string; defId: string } | undefined, capacite: string, donjon: boolean): Coup {
  const nom = e.src === moi ? (e.ability ? capacite : e.school === 'physique' ? 'Chute' : 'Votre propre pouvoir') : s?.defId === 'piege' && !donjon ? (e.school === 'foudre' ? 'Foudre' : e.school === 'feu' ? 'Météore' : s.name) : s?.name ?? '';
  return { nom, def: s?.defId ?? '', capacite: e.src === moi ? '' : capacite, degats: e.amount };
}
export function creeFins(racine: HTMLElement) {
  const el = h('div.hud-fin'); el.hidden = true; racine.append(el);
  let b = zero(0), bilanDans = 0, mortDans = 0, fini: Extract<SimEvent, { t: 'boss_fin' }> | null = null, nomBoss = '', idBoss = '', ferme: (() => void) | null = null, coup: Coup = { nom: '', def: '', capacite: '', degats: 0 };
  function quitte() { if (!ferme) return; ferme(); ferme = null; el.hidden = true; el.classList.remove('vu'); el.replaceChildren(); }
  function montre(genre: string, contenu: HTMLElement, premier: HTMLElement, retour?: () => void) { ferme?.(); el.dataset.genre = genre; el.replaceChildren(contenu); el.hidden = false; el.classList.add('vu'); ferme = ouvreCouche(el, { retour, premier }); }

  function bilan(sim: SimApi) {
    const f = fini!, t = Math.max(1, b.fin - b.debut), l = [...b.butin].sort((x, y) => RANGS.indexOf(x.rarity) - RANGS.indexOf(y.rarity) || y.ilvl - x.ilvl).slice(0, 12), n = (v: string, nom: string, ic: string, sous = '') => h('div.hud-f-stat', null, icon(ic), h('b', null, v), h('span', null, nom), sous ? h('small', null, sous) : null);
    const sceaux = [f.first && 'Première victoire', f.underlevel > 0 && `Vaincu ${f.underlevel} niveau${f.underlevel > 1 ? 'x' : ''} au-dessus de vous`, b.morts === 0 && 'Sans une seule mort', b.subis === 0 && 'Sans une égratignure'].filter(Boolean) as string[];
    const go = bouton('Continuer', quitte, { genre: 'cire' });
    montre('bilan', h('div.panneau.hud-f-bilan', { role: 'dialog', 'aria-label': 'Bilan du donjon' }, h('div.hud-f-entete', null, h('span', null, sim.dungeon?.name ?? '', sim.tier ? `, palier ${sim.tier}` : sim.heroic ? ', mode héroïque' : ''), h('h1', null, `${nomBoss} est vaincu`), h('i.filet'), h('p', null, BOSSES[idBoss]?.victoire ?? '')),
      sceaux.length > 0 && h('div.hud-f-sceaux', null, ...sceaux.map((s) => h('span', null, s))),
      h('div.hud-f-stats', null, n(duree(t), 'Durée', 'ui/temps', `Boss : ${duree(b.fin - b.boss)}`), n(nombre(Math.round(b.degats)), 'Dégâts infligés', 'ui/combat', `${nombre(Math.round(b.degats / t))} par seconde`), n(nombre(Math.round(b.gros)), 'Plus gros coup', 'ui/lourd', b.grosNom), n(String(b.parades), pluriel(b.parades, 'Parade'), 'ui/parade'), n(String(b.esquives), pluriel(b.esquives, 'Esquive parfaite'), 'ui/roulade'), n(String(b.ruptures), pluriel(b.ruptures, 'Rupture'), 'ui/rupture')),
      h('div.hud-f-butin', null, h('h3', null, l.length ? 'Butin' : 'Aucun objet ramassé'), h('div', null, ...l.map((it) => { const c = emplacement(it); infobulle(c, () => bulleObjet(it, sim.state)); return c; })), h('p', null, `${nombre(b.or)} pièces d’or, ${nombre(b.xp)} d’expérience, ${b.tues} ennemi${b.tues > 1 ? 's' : ''} vaincu${b.tues > 1 ? 's' : ''}`)),
      h('div.panneau-pied', null, aide(['retour', 'Fermer']), h('span.pousse'), bouton('Sortir du donjon', () => { quitte(); sim.cmd({ t: 'sortir' }); }, { genre: 'pierre' }), go)), go, quitte);
  }
  function mort(sim: SimApi) {
    const s = coup, ok = bouton('Se relever', () => { const r = sim.cmd({ t: 'reapparaitre' }); if (r.ok) quitte(); }, { genre: 'cire', cmd: 'valider' });
    montre('mort', h('div.hud-f-mort', { role: 'dialog', 'aria-label': 'Mort du héros' }, icon('ui/mort'), h('h1', null, 'Vous avez succombé'),
      h('p.hud-f-tueur', null, s.nom ? h('span', null, 'Coup fatal : ', h('b', null, s.nom), s.capacite ? `, ${s.capacite}` : '', s.degats ? `, ${nombre(Math.round(s.degats))} dégâts` : '') : 'Les Marches ne pardonnent pas.'),
      h('i.filet'), h('p.hud-f-conseil', null, conseil(s.def in BOSSES ? s.def : undefined, s.capacite || s.nom, b.morts)), ok, h('p.hud-f-ou', null, sim.dungeon ? 'Au dernier autel touché dans ce donjon' : 'Au dernier autel visité')), ok);
  }
  /** nom d'une capacité du héros, de son arme ou d'un ennemi ; vide si elle n'en a pas */
  const nomCapacite = (sim: SimApi, src: number, id?: string): string => {
    if (!id) return '';
    const mal = registry.data.statuses[id] ?? registry.statuses[id]; if (mal) return mal.name;
    if (src === sim.player.id) { const c = registry.data.classes[sim.state.cls], w = registry.data.weapons[sim.state.equip.arme?.weapon ?? c.startWeapon]; return [...c.abilities, c.ult, ...(w ? [w.heavy, w.heavyCharged, w.art, ...w.light] : [])].find((x) => x.id === id)?.name ?? ''; }
    const a = sim.actors.get(src); return (a && (BOSSES[a.defId] ?? registry.data.monsters[a.defId])?.abilities.find((x) => x.id === id)?.name) ?? '';
  };

  return { ouvert: () => !!ferme,
    evenement(e: SimEvent, sim: SimApi) {
      const me = sim.player.id;
      switch (e.t) {
        case 'espace': quitte(); b = zero(sim.time); fini = null; bilanDans = mortDans = 0; return;
        case 'boss_debut': { b.boss = sim.time; nomBoss = e.name; idBoss = sim.actors.get(e.id)?.defId ?? ''; return; }
        case 'boss_fin': if (e.win && sim.dungeon) { fini = e; b.fin = sim.time; bilanDans = 6; } return;
        case 'degats': { const s = sim.actors.get(e.src);
          if (e.dst === me) { b.subis += e.amount; coup = coupFatal(e, me, s, nomCapacite(sim, e.src, e.ability), !!sim.dungeon); }
          else if (e.src === me || s?.ownerId === me) { b.degats += e.amount; if (e.amount > b.gros) { b.gros = e.amount; b.grosNom = nomCapacite(sim, e.src, e.ability); } } return; }
        case 'parade': if (e.id === me) b.parades++; return;
        case 'esquive_parfaite': if (e.id === me) b.esquives++; return;
        case 'rompu': if (e.id !== me) b.ruptures++; return;
        case 'mort': if (e.killer === me && e.id !== me) b.tues++; return;
        case 'ramasse': if (e.drop.item) b.butin.push(e.drop.item); return;
        case 'or': b.or += e.amount; return;
        case 'xp': b.xp += e.amount; return;
        case 'joueur_mort': b.morts++; mortDans = 1.7; bilanDans = 0; return;
        case 'reapparait': mortDans = 0; if (el.dataset.genre === 'mort') quitte(); return;
      }
    },
    image(sim: SimApi, dt: number) {
      if (bilanDans > 0 && (bilanDans -= dt) <= 0 && fini) { if (sim.player.combatUntil > sim.time && sim.time - b.fin < 20) bilanDans = 0.5; else bilan(sim); }
      if (mortDans > 0 && (mortDans -= dt) <= 0 && sim.player.dead) mort(sim);
    } };
}
