// Ce qui se lit : suivi de quête, annonces (grands titres et lignes), butin ramassé, invite d'interaction, alerte de vie basse.
import { CHAPTERS, QUESTS } from '../../data/quests';
import { RARITY_LABEL } from '../../data/items';
import { registry, type SimApi } from '../../sim/api';
import { nextMain, questLines, timeLeft } from '../../sim/quests';
import type { AbilityDef, Item, SimEvent } from '../../sim/types';
import { icon, itemKey, setIcon } from '../icons';
import { barre, duree, h, nombre, touche, verdict } from '../widgets';
import { ZONE } from './reperes';

const NIVEAUX: Record<string, string> = { valdore: 'Niveaux 1 à 5', ambrelune: 'Niveaux 5 à 10', fangebrume: 'Niveaux 10 à 15', cendrecarlate: 'Niveaux 15 à 20', givrefer: 'Niveaux 20 à 25', obsidienne: 'Niveaux 25 à 30', hautebrise: 'Capitale des Marches' };
const capacite = (sim: SimApi, id: string): AbilityDef | undefined => { const c = registry.data.classes[sim.state.cls]; return [...c.abilities, c.ult].find((a) => a.id === id); };

// ───────────── Suivi de quête : reconstruit seulement quand une ligne change
export function creeSuivi() {
  const titre = h('h3'), sur = h('span.hud-suivi-sur'), lignes = h('ul'), el = h('div.hud-suivi', null, h('div.hud-suivi-tete', null, icon('ui/quetes'), h('div', null, sur, titre)), lignes);
  let cle = '', tic = 9;
  return { el, vite() { tic = 9; },
    image(sim: SimApi, dt: number) {
      if ((tic += dt) < 0.25) return; tic = 0;
      const st = sim.state, id = st.tracked, q = id ? QUESTS[id] : null, l = q ? questLines(sim, q.id).filter((x) => x.done || x.open) : [], reste = q ? timeLeft(st, q.id) : null, suite = q ? null : nextMain(st);
      const k = q ? q.id + l.map((x) => x.text + x.count + x.done).join() + (reste === null ? '' : Math.ceil(reste)) : suite ? suite.id + (st.level >= suite.min) + !!sim.dungeon : '';
      if (k !== cle) {
        cle = k; el.classList.toggle('vu', !!k);
        if (q) { titre.textContent = q.name; sur.textContent = q.chapter ? `Chapitre ${q.chapter}` : 'Quête secondaire'; lignes.replaceChildren(...l.map((x) => h(x.done ? 'li.fait' : 'li', null, x.done ? icon('ui/coche') : h('i.hud-puce'), h('span', null, x.text), x.need > 1 && !x.done ? h('b', null, `${nombre(x.count)} / ${nombre(x.need)}`) : null)), ...(reste === null ? [] : [h('li.temps', null, icon('ui/temps'), h('span', null, 'Temps restant'), h('b', null, duree(reste)))])); }
        else if (suite) { titre.textContent = CHAPTERS[(suite.chapter ?? 1) - 1].name; sur.textContent = `Chapitre ${suite.chapter}`; lignes.replaceChildren(h('li', null, h('i.hud-puce'), h('span', null, sim.dungeon ? 'La suite vous attend dehors' : st.level >= suite.min ? 'Suivez l’exclamation sur la boussole' : `La suite de l’histoire s’ouvre au niveau ${suite.min}`))); }
      }
    } };
}

// ───────────── Événement du monde : ce qui se passe, ce qu'il faut faire, où, et combien de temps il reste
const EVENEMENTS: Record<NonNullable<SimApi['evenement']>['kind'], string> = { embuscade: 'Repoussez les assaillants', caravane: 'Défendez le convoi', meteores: 'Restez en mouvement', invasion: 'Brisez les vagues' };
export function creeEvenement(debute: (nom: string, but: string) => void) {
  const nom = h('h3'), but = h('span'), temps = h('b'), sable = barre('#e0662a', { fine: true, trace: false, encoches: false }), el = h('div.hud-ev', null, h('div.hud-suivi-tete', null, icon('ui/alerte'), h('div', null, h('span.hud-suivi-sur', null, 'Événement'), nom), temps), but, sable.el);
  let vu: SimApi['evenement'] = null, duree0 = 1, tic = 9, cle = '';
  return { el,
    image(sim: SimApi, dt: number) {
      if ((tic += dt) < 0.25) return; tic = 0;
      const e = sim.evenement ?? null;
      if (e !== vu) { vu = e; el.classList.toggle('vu', !!e); if (e) { duree0 = Math.max(1, e.until - sim.time); nom.textContent = e.name; debute(e.name, EVENEMENTS[e.kind]); } }
      if (!e) return;
      const t = Math.max(0, e.until - sim.time), p = sim.player.pos, d = Math.hypot(e.x - p.x, e.z - p.z), loin = d > e.r + 15, k = Math.ceil(t) + (loin ? '/' + Math.round(d / 10) : '');
      if (k !== cle) { cle = k; temps.textContent = duree(t); but.textContent = loin ? `Rejoignez le lieu : ${Math.round(d / 10) * 10} m` : EVENEMENTS[e.kind]; sable.met(t / duree0); }
    } };
}

// ───────────── Annonces : un grand titre à la fois, trois lignes au plus
interface Titre { sur: string; nom: string; sous: string; ton: string; dur: number; icone?: string }
export function creeAnnonces() {
  const sur = h('span.hud-titre-sur'), nom = h('h1'), sous = h('p'), filet = h('i.hud-titre-filet'), titre = h('div.hud-titre', { 'aria-live': 'polite' }, sur, nom, filet, sous);
  const lignes = Array.from({ length: 3 }, () => { const ic = h('span.icone'), t = h('span'), e = h('div.hud-ligne', null, ic, t); return { e, ic, t, fin: 0, rang: -1 }; }), el = h('div.hud-annonces', { 'aria-live': 'polite' }, ...lignes.map((l) => l.e));
  const file: Titre[] = []; let courant: Titre | null = null, reste = 0, temps = 0, niveau: Titre | null = null;

  function annonce(t: Titre) { if (courant?.nom === t.nom || file.some((x) => x.nom === t.nom)) return; file.push(t); if (file.length > 3) file.shift(); }
  function dit(texte: string, ton: string, ic: string) {
    const deja = lignes.find((l) => l.rang >= 0 && l.t.textContent === texte); if (deja) { deja.fin = temps + 3; return; }
    const l = lignes.reduce((a, b) => (b.rang < 0 ? b : a.rang < 0 ? a : b.rang > a.rang ? b : a));
    for (const x of lignes) if (x !== l && x.rang >= 0) { x.rang++; pose(x); }
    l.rang = 0; l.fin = temps + Math.min(7, 2.4 + texte.length * 0.045); l.t.textContent = texte; l.e.dataset.ton = ton; setIcon(l.ic, ic); l.e.classList.toggle('parole', /^«/.test(texte)); l.e.classList.add('vu'); pose(l);
  }
  function vide() { file.length = 0; courant = niveau = null; reste = 0; titre.classList.remove('vu'); for (const l of lignes) { l.rang = -1; l.e.classList.remove('vu'); } }
  const pose = (l: (typeof lignes)[number]) => { l.e.style.transform = `translate(-50%, ${l.rang * 2.35}rem)`; l.e.style.zIndex = String(3 - l.rang); };
  const TONS: Record<string, string> = { info: 'ui/info', danger: 'ui/alerte', succes: 'ui/coche', legende: 'ui/favori' };
  return { el, titre, dit, annonce,
    /** nouveau lieu, encore caché par l'écran de chargement : plus rien de l'ancien, puis son nom */
    arrive(sim: SimApi) {
      vide(); const d = sim.dungeon, p = sim.player.pos, z = sim.world.zoneAt(p.x, p.z);
      annonce(d ? { sur: sim.tier ? `Palier ${sim.tier}` : sim.heroic ? 'Mode héroïque' : '', nom: d.name, sous: `Niveau ${d.level}`, ton: 'zone', dur: 4 } : { sur: '', nom: ZONE[z], sous: NIVEAUX[z], ton: 'zone', dur: 4 });
    },
    evenement(e: SimEvent, sim: SimApi) {
      switch (e.t) {
        case 'annonce': if (e.tone === 'legende' && e.text.length < 42 && !/^«/.test(e.text)) annonce({ sur: '', nom: e.text.replace(/\.$/, ''), sous: '', ton: 'legende', dur: 4 }); else dit(e.text, e.tone, TONS[e.tone]); return;
        case 'zone_entre': annonce({ sur: '', nom: ZONE[e.zone], sous: NIVEAUX[e.zone], ton: 'zone', dur: 4 }); return;
        case 'lieu': if (e.first) annonce({ sur: 'Lieu découvert', nom: e.name, sous: '', ton: 'lieu', dur: 3.2 }); return;
        case 'espace': vide(); return;
        case 'boss_debut': file.length = 0; reste = Math.min(reste, 0.01); return;                 // la grande barre se charge de le nommer
        case 'niveau': niveau = { sur: 'Niveau supérieur', nom: `Niveau ${e.level}`, sous: 'Un point de talent à dépenser', ton: 'niveau', dur: 4.6 }; file.unshift(niveau); return;
        case 'sort_debloque': { const a = capacite(sim, e.ability); if (a && niveau) niveau.sous = `Nouveau sort : ${a.name}`; return; }
        case 'quete': if (e.state === 'progres') dit(e.text, 'quete', 'ui/objectif'); else if (e.state === 'prete') dit(e.text, 'succes', 'ui/interrogation'); else annonce({ sur: e.state === 'acceptee' ? 'Quête acceptée' : 'Quête accomplie', nom: QUESTS[e.id]?.name ?? e.text, sous: '', ton: e.state === 'rendue' ? 'niveau' : 'lieu', dur: 3 }); return;
        case 'rencontre': { const a = sim.actors.get(e.id); if (a && (e.rank === 'ultra' || e.rank === 'rare')) dit(`${a.name}, monstre ${e.rank === 'ultra' ? 'Ultra' : 'rare'} de niveau ${a.level}`, 'danger', 'rang/' + e.rank); return; }
        case 'joueur_mort': file.length = 0; reste = Math.min(reste, 0.01); return;
      }
    },
    image(dt: number) {
      temps += dt;
      for (const l of lignes) if (l.rang >= 0 && (temps > l.fin || l.rang > 2)) { l.rang = -1; l.e.classList.remove('vu'); }
      if (courant) { if ((reste -= dt) <= 0) { titre.classList.remove('vu'); courant = null; reste = 0.45; if (niveau && !file.includes(niveau)) niveau = null; } else if (courant === niveau && sous.textContent !== courant.sous) sous.textContent = courant.sous; }
      else if (reste > 0) reste -= dt;
      else if (file.length) { courant = file.shift()!; reste = courant.dur; sur.textContent = courant.sur; nom.textContent = courant.nom; sous.textContent = courant.sous; titre.dataset.ton = courant.ton; titre.classList.add('vu'); }
    } };
}

// ───────────── Objets ramassés : cinq bandes recyclées
export function creeRamasse() {
  const bandes = Array.from({ length: 5 }, () => { const ic = h('span.icone'), nom = h('b'), sous = h('span'), fl = h('span.icone.hud-pris-fl'), c = h('div.case', null, ic), e = h('div.hud-pris', null, c, h('div', null, nom, sous), fl); return { e, c, ic, nom, sous, fl, fin: 0, rang: -1, cle: '', n: 0 }; }), el = h('div.hud-ramasse', { 'aria-live': 'polite' }, ...bandes.map((b) => b.e));
  let temps = 0;
  function pousse(cle: string, n: number, met: (b: (typeof bandes)[number]) => void, dur = 4.5) {
    let b = bandes.find((x) => x.rang >= 0 && x.cle === cle);
    if (b) b.n += n;
    else {
      b = bandes.reduce((a, x) => (x.rang < 0 ? x : a.rang < 0 ? a : x.rang > a.rang ? x : a));
      for (const x of bandes) if (x !== b && x.rang >= 0) { x.rang++; x.e.style.transform = `translateY(${-x.rang * 4}rem)`; }
      b.e.classList.remove('vu'); b.rang = 0; b.cle = cle; b.n = n; b.e.style.transform = 'none'; b.fl.hidden = true; b.c.dataset.r = b.e.dataset.r = '';
      const x = b; requestAnimationFrame(() => x.e.classList.add('vu'));
    }
    b.fin = temps + dur; met(b);
  }
  return { el,
    evenement(e: SimEvent, sim: SimApi) {
      if (e.t === 'or') pousse('or', e.amount, (b) => { setIcon(b.ic, 'ui/or'); b.nom.textContent = `${nombre(b.n)} pièces d’or`; b.sous.textContent = ''; }, 3);
      else if (e.t === 'ramasse') {
        const d = e.drop;
        if (d.item) { const it: Item = d.item, v = verdict(sim.state, it); pousse(it.uid, 1, (b) => { setIcon(b.ic, itemKey(it)); b.c.dataset.r = b.e.dataset.r = it.rarity; b.nom.textContent = it.name; b.sous.textContent = `${RARITY_LABEL[it.rarity]}, niveau d’objet ${it.ilvl}`; b.fl.hidden = v !== 'mieux'; if (v === 'mieux') setIcon(b.fl, 'ui/mieux'); }, /legend|epique|relique/.test(it.rarity) ? 7.5 : 4.5); }
        if (d.consumable) { const c = registry.data.consumables[d.consumable.id]; if (c) pousse(c.id, d.consumable.n, (b) => { setIcon(b.ic, c.icon); b.nom.textContent = c.name; b.sous.textContent = b.n > 1 ? `${b.n} exemplaires` : 'Consommable'; }); }
        if (d.quest) { const q = d.quest; pousse('q' + q.id + q.obj, 1, (b) => { setIcon(b.ic, q.icon); b.c.dataset.r = 'laiton'; b.nom.textContent = q.name; b.sous.textContent = 'Objet de quête'; }); }
        if (d.gold && !d.item) pousse('or', d.gold, (b) => { setIcon(b.ic, 'ui/or'); b.nom.textContent = `${nombre(b.n)} pièces d’or`; b.sous.textContent = ''; }, 3);
      }
    },
    image(dt: number) { temps += dt; for (const b of bandes) if (b.rang >= 0 && (temps > b.fin || b.rang > 4)) { b.rang = -1; b.cle = ''; b.e.classList.remove('vu'); } } };
}

// ───────────── Invite d'interaction
const ICONES: Record<string, string> = { pnj: 'ui/interagir', donjon: 'poi/donjon', coffre: 'poi/coffre', butin: 'ui/butin', autel: 'poi/autel', sortie: 'ui/quitter', levier: 'ui/interagir', oeuf: 'ui/dragon' };
export function creeInvite() {
  const ic = h('span.icone'), t = h('span'), el = h('div.hud-invite', null, touche('interagir'), ic, t); let cle = '', X = -1, G = false;
  /** gauche et droite : bords du héros à l'écran, en pixels de la page ; l'invite se pose à côté de lui, du côté où il y a la place */
  return { el, image(sim: SimApi, cache: boolean, gauche: number, droite: number) {
    const i = cache || sim.player.dead ? null : sim.interaction(), k = i ? i.kind + i.id + i.label : '';
    if (i) {
      const g = gauche + droite > innerWidth * 1.04, x = Math.round(g ? Math.max(gauche, innerWidth * 0.3) : Math.min(droite, innerWidth * 0.7));
      if (g !== G || Math.abs(x - X) > innerWidth * 0.008) { X = x; G = g; el.style.transform = `translateX(${x}px)${g ? ' translateX(-100%)' : ''}`; }
    }
    if (k === cle) return; cle = k;
    el.classList.toggle('vu', !!i); if (!i) return;
    t.textContent = i.label; setIcon(ic, ICONES[i.kind] ?? 'ui/interagir');
    const d = i.kind === 'butin' ? sim.drops?.find((x) => String(x.id) === i.id)?.item : undefined; el.dataset.r = d?.rarity ?? '';
  } };
}
