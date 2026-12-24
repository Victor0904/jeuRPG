// Événements du monde ouvert : embuscade, caravane attaquée, pluie de météores, invasion. Un seul à la fois, jamais en ville ni en donjon.
import { MONSTERS, TROUPES } from '../../data/monsters';
import type { SimApi } from '../api';
import type { Actor, Rank, Vec3 } from '../types';
import { flat, yawTo } from '../math';
import { direction, naitre, nommer, placeLibre, tirerAffixes } from '../spawner';
import { engager, repartir } from './cerveau';
import { memoire, scene } from './memoire';

type Genre = NonNullable<SimApi['evenement']>['kind'];
interface Ev { kind: Genre; vagues: (() => number[])[]; foes: number[]; amis: number[]; pas?: (now: number) => void; attente: number; loin: number; fin: number; gain: number; victoire: string; echec: string; muet: number }
interface Etat { prochain: number; ev: Ev | null; dernier: Genre | null; n: number }
const etats = new WeakMap<SimApi, Etat>();
const etat = (sim: SimApi) => { let e = etats.get(sim); if (!e) etats.set(sim, (e = { prochain: sim.time + 150, ev: null, dernier: null, n: 0 })); return e; };

const vivant = (sim: SimApi, id: number) => { const a = sim.actors.get(id); return !!a && !a.dead; };
const enVille = (sim: SimApi, p: Vec3, marge: number) => sim.world.pois.some((q) => (q.kind === 'village' || q.kind === 'capitale') && Math.hypot(q.x - p.x, q.z - p.z) < q.r + marge);
export const niveau = (sim: SimApi, p: Vec3) => {
  let l = sim.state.level, dm = Infinity;
  for (const s of sim.world.spawns) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < dm) { dm = d; l = Math.round((s.level[0] + s.level[1]) / 2); } }
  return Math.min(l, sim.state.level + 3);                                                                // l'aire voisine donne le ton, sans écraser un nouveau venu
};

/** Fait surgir une troupe en arc de cercle et la lance sur sa proie. Les derniers actifs au repos cèdent leur place au besoin. */
function troupe(sim: SimApi, defs: string[], c: Vec3, r: number, cap: number, arc: number, proie: Actor | null, chef?: { def: string; rank: Rank }): number[] {
  const L = niveau(sim, c), bande = ++scene(sim).bandes, ids: number[] = [], tous = chef ? [...defs, chef.def] : defs;
  tous.forEach((def, i) => {
    const y = cap + (tous.length > 1 ? (i / (tous.length - 1) - 0.5) * arc : 0), p = placeLibre(sim, c.x + Math.sin(y) * r, c.z + Math.cos(y) * r, 4, MONSTERS[def].radius);
    if (!p) return;
    const rank: Rank = chef && i === tous.length - 1 ? (sim.state.level < 3 ? 'normal' : chef.rank) : 'normal';
    const a = naitre(sim, def, p, { level: L, rank, affixes: rank === 'normal' ? [] : tirerAffixes(sim, def, rank, false), name: nommer(sim, def, rank), yaw: yawTo(p, c), bande, laisse: 90, meneur: rank !== 'normal' });
    // face au héros, un court répit pour réagir ; un convoi, lui, est assailli d'emblée
    if (proie === sim.player) sim.after(sim.range(0.3, 0.9), () => engager(sim, a, proie)); else if (proie) engager(sim, a, proie);
    ids.push(a.id);
  });
  return ids;
}
const base = (o: Partial<Ev> & Pick<Ev, 'kind' | 'victoire' | 'echec'>): Ev => ({ vagues: [], foes: [], amis: [], attente: 0, loin: 90, fin: 0, gain: 1, muet: 0, ...o });
const poser = (sim: SimApi, ev: Ev, name: string, x: number, z: number, r: number, dur: number) => { ev.fin = sim.time + dur; sim.evenement = { kind: ev.kind, name, x, z, r, until: ev.fin }; };
const dire = (sim: SimApi, text: string, tone: 'info' | 'danger' | 'succes' = 'danger') => sim.emit({ t: 'annonce', text, tone });

const LANCEURS: Record<Genre, (sim: SimApi) => Ev | null> = {
  /** Ils sortent des fourrés des deux côtés, le meneur devant. */
  embuscade(sim) {
    const p = sim.player, T = TROUPES[sim.world.zoneAt(p.pos.x, p.pos.z)].embuscade, ev = base({ kind: 'embuscade', victoire: 'Embuscade déjouée.', echec: 'Vos poursuivants renoncent.', loin: 75 });
    ev.foes = troupe(sim, [...T[0], ...(sim.state.level >= 8 ? [T[0][0]] : [])], p.pos, 15, p.yaw, 4.4, p, { def: T[1], rank: 'elite' });
    if (ev.foes.length < 3) { for (const id of ev.foes) sim.remove(id); return null; }
    poser(sim, ev, 'Embuscade', p.pos.x, p.pos.z, 40, 120);
    dire(sim, `Embuscade ! ${ev.foes.length} silhouettes surgissent autour de vous.`);
    return ev;
  },
  /** Un convoi immobilisé sur la route : deux vagues, la seconde menée par une élite. */
  caravane(sim) {
    const p = sim.player.pos; let c: Vec3 | null = null, cap = 0;
    for (const r of sim.world.roads) for (let i = 1; i < r.pts.length && !c; i++) {
      const [x, z] = r.pts[i], d = Math.hypot(x - p.x, z - p.z);
      if (d < 60 || d > 130) continue;
      const q = { x, y: sim.space.heightAt(x, z), z };
      if (!enVille(sim, q, 60)) { c = q; cap = Math.atan2(x - r.pts[i - 1][0], z - r.pts[i - 1][1]); }
    }
    if (!c) return null;
    const lieu = c, T = TROUPES[sim.world.zoneAt(c.x, c.z)].embuscade, L = niveau(sim, c);
    const ev = base({ kind: 'caravane', victoire: 'La caravane est sauvée. Les marchands vous glissent un coffre.', echec: 'La caravane est perdue.', loin: 170, gain: 2 });
    ev.amis.push(naitre(sim, 'chariot', c, { level: L, faction: 'heros', yaw: cap }).id);
    for (const i of [-1, 0, 1]) { const q = placeLibre(sim, c.x + Math.sin(cap + 1.57) * 3 + Math.sin(cap) * i * 2.2, c.z + Math.cos(cap + 1.57) * 3 + Math.cos(cap) * i * 2.2, 1.5); if (q) ev.amis.push(naitre(sim, 'caravanier', q, { level: L, faction: 'heros', yaw: cap + i }).id); }
    const proie = () => { const v = ev.amis.map((id) => sim.actors.get(id)).filter((a): a is Actor => !!a && !a.dead); return v.length ? sim.pick(v) : sim.player; };
    ev.vagues.push(() => troupe(sim, T[0], lieu, 13, cap + 1.57, 2.6, proie()), () => { dire(sim, 'Une seconde vague fond sur la caravane !'); return troupe(sim, T[0].slice(0, 2), lieu, 22, cap - 1.57, 1.6, proie(), { def: T[1], rank: 'elite' }); });
    poser(sim, ev, 'Caravane attaquée', c.x, c.z, 30, 210);
    ev.pas = () => {
      if (ev.amis.every((id) => !vivant(sim, id))) ev.fin = 0;                                              // plus personne à défendre
      // la première vague attend que le héros soit assez près pour la voir
      if (!ev.foes.length && ev.vagues.length === 2) ev.attente = flat(sim.player.pos, lieu) < 55 ? 0 : sim.time + 0.5;
    };
    ev.attente = Infinity;
    dire(sim, `Des cris sur la route : une caravane est attaquée, ${direction(sim, c.x, c.z)}.`);
    return ev;
  },
  /** Trente secondes d'averse de roches, puis un cœur d'étoile. */
  meteores(sim) {
    const p = sim.player, z = sim.world.zoneAt(p.pos.x, p.pos.z), ev = base({ kind: 'meteores', victoire: 'Le cœur d\'étoile s\'éteint et laisse un trésor tiède.', echec: 'Le ciel se referme.', loin: 130, gain: 1.6 });
    if (!sim.trap) return null;
    let suivant = sim.time + 2.5, reste = 26;
    const fini = () => { const q = placeLibre(sim, p.pos.x + Math.sin(p.yaw) * 13, p.pos.z + Math.cos(p.yaw) * 13, 5, 1) ?? { ...p.pos }; return q; };
    ev.pas = (now) => {
      if (reste <= 0 || now < suivant) return;
      suivant = now + sim.range(0.6, 1.1); reste--;
      const a = sim.rand() * 6.283, d = sim.chance(0.35) ? sim.rand() * 1.5 : 3 + sim.rand() * 11, x = p.pos.x + p.vel.x * 0.7 + Math.sin(a) * d, zz = p.pos.z + p.vel.z * 0.7 + Math.cos(a) * d, L = niveau(sim, p.pos);
      meteore(sim, { x, y: sim.space.heightAt(x, zz), z: zz }, 3, 1.5, L, 1.9);
      if (reste === 0) {
        const q = fini(); dire(sim, 'Une dernière étoile tombe, plus grosse que les autres…'); meteore(sim, q, 5.5, 2.6, L, 3);
        sim.after(2.7, () => { if (etat(sim).ev === ev) ev.vagues.push(() => { const g = TROUPES[z].meteore, r: Rank = sim.state.level < 3 ? 'normal' : 'rare'; const c = naitre(sim, g, q, { level: L, rank: r, affixes: tirerAffixes(sim, g, r, true), name: 'Cœur d\'étoile', laisse: 80 }); engager(sim, c, p); return [c.id]; }); });
      }
    };
    ev.muet = 1;                                                                                            // pas de victoire tant que le cœur n'est pas tombé
    poser(sim, ev, 'Pluie de météores', p.pos.x, p.pos.z, 45, 150);
    dire(sim, 'Le ciel se fend : une pluie de météores ! Restez en mouvement.');
    return ev;
  },
  /** Trois vagues venues du même horizon, la dernière menée par un rare. */
  invasion(sim) {
    const p = sim.player, T = TROUPES[sim.world.zoneAt(p.pos.x, p.pos.z)].invasion, cap = sim.rand() * 6.283, c = { ...p.pos };
    const ev = base({ kind: 'invasion', victoire: 'L\'invasion est brisée. On parlera de vous ce soir.', echec: 'L\'invasion déferle ailleurs.', loin: 120, gain: 2.5 });
    const vague = (n: number, chef?: Rank) => () => troupe(sim, Array.from({ length: n }, (_, i) => T[0][i % T[0].length]), c, 30, cap, 0.9, p, chef && { def: T[1], rank: chef });
    ev.vagues.push(vague(4), () => { dire(sim, 'Deuxième vague !'); return vague(5)(); }, () => { dire(sim, 'Dernière vague : leur meneur approche !'); return vague(3, 'rare')(); });
    ev.attente = sim.time + 4;
    poser(sim, ev, 'Invasion', c.x, c.z, 60, 240);
    dire(sim, `Une invasion approche, ${direction(sim, c.x + Math.sin(cap) * 100, c.z + Math.cos(cap) * 100).replace(/^\d+ m /, 'venue ')} !`.replace('venue au ', 'venue du ').replace('venue à l\'', 'venue de l\''));
    return ev;
  },
};

/** Roche annoncée au sol, qui blesse aussi les monstres. */
export function meteore(sim: SimApi, pos: Vec3, r: number, delay: number, level: number, coef: number) {
  const src = sim.trap?.(level, pos.x, pos.z);
  if (!src) return;
  src.yaw = 0;
  sim.telegraph(src, { shape: { k: 'cercle', r }, pos, delay, kind: 'esquive', school: 'feu', vfx: 'meteore', effects: [{ t: 'degats', coef, school: 'feu' }, { t: 'statut', id: 'brulure' }], onFire: () => frapperMonstres(sim, pos, r, 'feu') });
}
/** Un danger du ciel ne choisit pas son camp ; les victoires reviennent au héros. */
export function frapperMonstres(sim: SimApi, pos: Vec3, r: number, school: 'feu' | 'foudre') {
  for (const a of scene(sim).actifs) if (!a.dead && flat(a.pos, pos) < r + a.radius) sim.apply(sim.player, a, [{ t: 'degats', coef: 2.5, school, noCrit: true }], { dodgeable: false });
}

function finir(sim: SimApi, E: Etat, ev: Ev, gagne: boolean) {
  E.ev = null; E.prochain = sim.time + sim.range(240, 420);
  const e = sim.evenement; sim.evenement = null;
  dire(sim, gagne ? ev.victoire : ev.echec, gagne ? 'succes' : 'info');
  for (const id of ev.foes) { const a = sim.actors.get(id); if (a && !a.dead) { repartir(sim, a, memoire(sim, a)); sim.after(6, () => { if (!a.dead && a.combatUntil < sim.time + 1) sim.remove(a.id); }); } }
  for (const id of ev.amis) sim.after(25, () => sim.remove(id));
  if (!gagne || !e) return;
  const or = Math.round((12 + 7 * sim.state.level * 1.06 ** sim.state.level) * ev.gain), p = sim.player.pos;
  sim.state.gold += or; sim.emit({ t: 'or', amount: or, pos: { ...p } });
  const c = ev.kind === 'caravane' ? { x: e.x, y: sim.space.heightAt(e.x, e.z), z: e.z } : placeLibre(sim, p.x + Math.sin(sim.player.yaw) * 2.5, p.z + Math.cos(sim.player.yaw) * 2.5, 1) ?? { ...p };
  sim.emit({ t: 'coffre', pos: c, id: `evenement_${++E.n}` });                                            // le butin en tire son contenu, la vue son coffre
  sim.state.stats.evenements = (sim.state.stats.evenements ?? 0) + 1;
}

/** Déclenche un événement tout de suite (tests, quêtes). Renvoie faux si le lieu ne s'y prête pas. */
export function declencher(sim: SimApi, kind: Genre): boolean {
  const E = etat(sim);
  if (E.ev || sim.dungeon) return false;
  E.ev = LANCEURS[kind](sim);
  if (E.ev) E.dernier = kind;
  return !!E.ev;
}

export const evenements = {
  enter(sim: SimApi) { const E = etat(sim); E.ev = null; sim.evenement = null; E.prochain = Math.max(E.prochain, sim.time + 60); },
  step(sim: SimApi) {
    const E = etat(sim), now = sim.time, p = sim.player, ev = E.ev;
    if (ev) {
      ev.pas?.(now);
      if (p.dead || now > ev.fin || (sim.evenement && Math.hypot(p.pos.x - sim.evenement.x, p.pos.z - sim.evenement.z) > ev.loin)) { finir(sim, E, ev, false); return; }
      if (ev.foes.some((id) => vivant(sim, id))) return;
      if (ev.vagues.length) { if (now >= ev.attente) { ev.foes = ev.vagues.shift()!(); ev.attente = now + 2; if (ev.kind === 'meteores') ev.muet = 0; } }
      else if (!ev.muet) finir(sim, E, ev, true);
      return;
    }
    if (now < E.prochain) return;
    E.prochain = now + 12;                                                                                  // les conditions ne sont pas réunies : on réessaie bientôt
    if (p.dead || p.combatUntil > now || p.loco === 'dragon_vol' || p.loco === 'nage' || enVille(sim, p.pos, 70)) return;
    const route = sim.world.roadAt(p.pos.x, p.pos.z) > 0.3, choix: Genre[] = (['embuscade', 'caravane', 'meteores', 'invasion'] as Genre[]).filter((k) => k !== E.dernier && (sim.state.level >= 3 || k !== 'invasion'));
    const poids = (k: Genre) => (k === 'embuscade' && route ? 3 : k === 'caravane' ? 2.5 : 1);
    let x = sim.rand() * choix.reduce((s, k) => s + poids(k), 0);
    declencher(sim, choix.find((k) => (x -= poids(k)) < 0) ?? choix[0]);
  },
};
