// Petites scènes des routes, qui vivent sans attendre le joueur : marchand ambulant, voyageurs en marche, bêtes qui se disputent un territoire, chasseurs à la traque.
import { goldUnit } from '../../data/items';
import { MONSTERS, PAR_ZONE, TROUPES } from '../../data/monsters';
import type { Npc } from '../../world/types';
import { flat, yawTo } from '../math';
import type { SimApi } from '../api';
import type { Actor, Vec3 } from '../types';
import { MAX_ACTIFS, actifs, naitre, placeLibre, SURS } from '../spawner';
import { engager } from './cerveau';
import { enCombat, memoire, scene, type Memoire } from './memoire';
import { niveau } from './evenements';

type Genre = 'voyageurs' | 'duel' | 'marchand' | 'chasse';
/** camps : les deux partis de la scène ; pts : la route de part et d'autre */
export interface Scenette { genre: Genre; x: number; z: number; cap: number; pts: [number, number][]; camps: [number[], number[]]; vive: boolean; pret: number; dit: boolean; finie: boolean; aide: boolean }
interface Etat { scenes: Scenette[]; marchands: Npc[]; tic: number }
const etats = new WeakMap<SimApi, Etat>();
const PAS = 190, VUE = 105, LOIN = 150, JOUR = 1440;
const ORDRE: Genre[] = ['voyageurs', 'duel', 'marchand', 'chasse', 'voyageurs', 'duel', 'chasse'];

const look = (race: Npc['look']['race'], sex: 'f' | 'm', hair: number, hairColor: string, tint: [string, string], ...outfit: string[]): Npc['look'] => ({ race, sex, hair, hairColor, tint, outfit });
const CHASSE = ['cuir_b_torse', 'cuir_b_jambes', 'cuir_b_pieds'], ROUTE = ['tissu_b_torse', 'tissu_b_jambes', 'cuir_a_pieds', 'cuir_a_ceinture'];
const GENS: Record<'chasse' | 'voyageurs', [string, Npc['look']][]> = {
  chasse: [['Chasseresse', look('humain', 'f', 4, '#6b4a2f', ['#5a6a3a', '#6b4a2f'], ...CHASSE, 'cape_b', 'lance_2')], ['Chasseur', look('orque', 'm', 1, '#262a2e', ['#6b4a2f', '#8a3a2a'], ...CHASSE, 'hache2m_1')], ['Pisteuse', look('elfe', 'f', 6, '#e0b46a', ['#4a5a4a', '#a5622f'], ...CHASSE, 'epee_2', 'bouclier_1')]],
  voyageurs: [['Pèlerine', look('humain', 'f', 5, '#a5522f', ['#7a2f2a', '#c9963f'], ...ROUTE, 'cape_a', 'baton_1')], ['Colporteur', look('humain', 'm', 2, '#5a4632', ['#5a6a7a', '#ece0c4'], ...ROUTE)], ['Garde du chemin', look('humain', 'm', 1, '#3a2e22', ['#3f4a5a', '#c9963f'], 'mailles_a_torse', 'mailles_a_jambes', 'cuir_b_pieds', 'cape_a', 'lance_1')], ['Conteuse', look('elfe', 'f', 3, '#bfe0ff', ['#3a4a5a', '#5cc4a8'], ...ROUTE, 'cape_b')]],
};
const MARCHANDS: Omit<Npc, 'x' | 'z' | 'yaw' | 'role'>[] = [
  { id: 'ambulant_barnabe', name: 'Barnabé Roue-Voilée', title: 'Marchand ambulant', look: look('humain', 'm', 2, '#b9b2a3', ['#8a3a2a', '#ece0c4'], ...ROUTE, 'cape_a'), lines: ['La roue de gauche ne tourne plus rond. La marchandise, si.', 'Demain je serai ailleurs. Profitez-en, ou courez vite.'] },
  { id: 'ambulant_zelie', name: 'Zélie Trois-Ornières', title: 'Marchande ambulante', look: look('elfe', 'f', 4, '#e0b46a', ['#5a7a5a', '#c9963f'], ...ROUTE, 'cape_b'), lines: ['Je vends moins cher que la peur d’arriver sans potion.', 'La route est longue, mon étal est court. Choisissez bien.'] },
  { id: 'ambulant_ogham', name: 'Ogham Sans-Clocher', title: 'Marchand ambulant', look: look('orque', 'm', 1, '#262a2e', ['#4a5560', '#a5622f'], ...ROUTE), lines: ['On me demande où j’habite. Je montre le chariot.', 'Un ours m’a volé un fromage hier. Il est revenu payer.'] },
];

const vivants = (sim: SimApi, l: number[]) => l.map((id) => sim.actors.get(id)).filter((a): a is Actor => !!a && !a.dead);
const mem = (a: Actor) => a.ai.m as Memoire;

/** Pose les scènes le long des routes, loin des villages et des entrées ; les marchands changent de halte chaque jour. */
function semer(sim: SimApi): Etat {
  const W = sim.world, L: Scenette[] = [], surs = W.pois.filter((p) => SURS.has(p.kind));
  for (const { pts } of W.roads) for (let i = 1, s = PAS / 2; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [x, z] = pts[i]; s += Math.hypot(x - ax, z - az);
    if (s < PAS || surs.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 45) || L.some((o) => Math.hypot(o.x - x, o.z - z) < PAS * 0.7)) continue;
    s = 0; L.push({ genre: ORDRE[L.length % ORDRE.length], x, z, cap: Math.atan2(x - ax, z - az), pts: pts.slice(Math.max(0, i - 14), i + 14), camps: [[], []], vive: false, pret: 0, dit: false, finie: false, aide: false });
  }
  const E: Etat = { scenes: L, marchands: MARCHANDS.map((m) => ({ ...m, role: 'marchand', x: 1e6, z: 1e6, yaw: 0 })), tic: 0 };
  if (!L.length) return E;
  // les marchands ambulants sont des habitants comme les autres : dialogue, étal et carte les connaissent par la liste des lieux habités
  W.settlements.splice(0, W.settlements.length, ...W.settlements.filter((s) => s.poi !== 'route'), { poi: 'route', props: [], npcs: E.marchands, lights: [] });
  const N = (sim as SimApi & { place: { npcs: Npc[] } }).place.npcs; for (let i = N.length; i--;) if (N[i].id.startsWith('ambulant_')) N.splice(i, 1); N.push(...E.marchands);
  return E;
}
/** Halte du jour de chaque marchand ; personne ne déménage sous les yeux du joueur. */
function haltes(sim: SimApi, E: Etat) {
  const H = E.scenes.filter((s) => s.genre === 'marchand'), p = sim.player.pos, n = E.marchands.length, jour = Math.floor(sim.state.time / JOUR);
  E.marchands.forEach((m, k) => {
    const miennes = H.filter((_, i) => i % n === k), s = miennes[jour % miennes.length];
    if (!s || s.pret === jour + 1 || Math.hypot(m.x - p.x, m.z - p.z) < LOIN || (sim.time > 1 && Math.hypot(s.x - p.x, s.z - p.z) < VUE)) return;
    for (const o of miennes) { o.pret = 0; efface(sim, o); }
    const q = placeLibre(sim, s.x + Math.cos(s.cap) * 5, s.z - Math.sin(s.cap) * 5, 2) ?? { x: s.x + Math.cos(s.cap) * 3, y: 0, z: s.z - Math.sin(s.cap) * 3 };
    s.pret = jour + 1; m.x = q.x; m.z = q.z; m.yaw = Math.atan2(s.x - q.x, s.z - q.z);
  });
}
function efface(sim: SimApi, s: Scenette) { for (const id of s.camps.flat()) if (sim.actors.get(id)) sim.remove(id); s.camps = [[], []]; s.vive = s.dit = s.finie = s.aide = false; }

/** Un villageois en armes : son allure vient de la garde-robe, son cerveau est celui des monstres. */
function gens(sim: SimApi, l: [string, Npc['look']][], c: Vec3, cap: number, level: number, route: Vec3[] | null): number[] {
  const bande = ++scene(sim).bandes;
  return l.map(([name, tenue], i) => {
    const a = naitre(sim, 'compagnon_route', placeLibre(sim, c.x - Math.sin(cap) * i * 1.8 + Math.cos(cap) * (i % 2 ? 1 : -1), c.z - Math.cos(cap) * i * 1.8 - Math.sin(cap) * (i % 2 ? 1 : -1), 1) ?? c, { level, faction: 'heros', name, yaw: cap, bande, route, laisse: 60 });
    a.ai.npc = { id: `route_${name}`, name, title: '', role: 'habitant', x: 0, z: 0, yaw: 0, look: tenue, lines: [] } satisfies Npc;
    return a.id;
  });
}
function betes(sim: SimApi, defs: string[], c: Vec3, cap: number, level: number, o: { elite?: boolean; faction?: Actor['faction'] } = {}): number[] {
  const bande = ++scene(sim).bandes;
  return defs.flatMap((def, i) => { const p = placeLibre(sim, c.x + Math.cos(cap) * i * 2.4, c.z - Math.sin(cap) * i * 2.4, 3, MONSTERS[def].radius); return p ? [naitre(sim, def, p, { level, rank: o.elite && !i ? 'elite' : 'normal', bande, laisse: 60, faction: o.faction, yaw: cap }).id] : []; });
}
const GIBIER = new Set(['loup', 'araignee', 'insecte', 'reptile', 'ver', 'lycan', 'gelee', 'geant']);
/** Deux espèces de la région qui ne s'entendent pas ; pour une chasse, la première est un gibier. */
function rivales(sim: SimApi, x: number, z: number, chasse: boolean): [string, string] | null {
  const zone = sim.world.zoneAt(x, z), A = sim.world.spawns.reduce((m, o) => (Math.hypot(o.x - x, o.z - z) < Math.hypot(m.x - x, m.z - z) ? o : m), sim.world.spawns[0]);
  const l = [...(A?.monsters ?? []), ...(PAR_ZONE[zone] ?? []), ...TROUPES[zone].embuscade[0], ...TROUPES[zone].invasion[0]].filter((m) => { const d = MONSTERS[m]; return d && !d.tp.dormeur && !d.tp.distance && !d.tp.division && d.ai !== 'soigneur' && d.ai !== 'nuee' && !d.flying; }), a = (chasse && l.find((m) => GIBIER.has(MONSTERS[m].family))) || l[0], b = l.find((m) => MONSTERS[m].family !== MONSTERS[a].family);
  return a && b ? [a, b] : null;
}

function lever(sim: SimApi, s: Scenette) {
  const c = { x: s.x, y: sim.space.heightAt(s.x, s.z), z: s.z }, L = niveau(sim, c), cote = (d: number) => placeLibre(sim, s.x + Math.cos(s.cap) * d, s.z - Math.sin(s.cap) * d, 4) ?? c;
  s.vive = true;
  if (s.genre === 'marchand') { const m = cote(8); s.camps[0] = [naitre(sim, 'chariot', m, { level: L, faction: 'neutre', name: 'Chariot du marchand', yaw: s.cap }).id]; return; }
  if (s.genre === 'voyageurs') {
    const sens = sim.chance(0.5), l = (sens ? s.pts : [...s.pts].reverse()).map(([x, z]) => ({ x, y: 0, z })), i = l.findIndex((p) => p.x === s.x && p.z === s.z), aller = l.slice(i);
    s.camps[0] = gens(sim, GENS.voyageurs.slice(sim.chance(0.5) ? 0 : 2).slice(0, 2 + +sim.chance(0.5)), c, s.cap + (sens ? 0 : Math.PI), L, [...aller, ...[...l].reverse(), ...l.slice(0, i)]); return;
  }
  const R = rivales(sim, s.x, s.z, s.genre === 'chasse'), lieu = cote(sim.chance(0.5) ? 13 : -13), cap = yawTo(lieu, c); if (!R) return;
  const face = placeLibre(sim, lieu.x + Math.sin(cap + 1.57) * 6, lieu.z + Math.cos(cap + 1.57) * 6, 2) ?? lieu;
  if (s.genre === 'duel') s.camps = [betes(sim, [R[0], R[0]], lieu, cap + 1.57, L), betes(sim, [R[1], R[1]], face, cap - 1.57, L, { faction: 'heros' })];
  else s.camps = [gens(sim, GENS.chasse.slice(0, L > 6 ? 3 : 2), lieu, cap + 1.57, L, null), betes(sim, sim.state.level < 4 ? [R[0]] : [R[0], R[0]], face, cap - 1.57, L, { elite: sim.state.level >= 4 })];
}

function jouer(sim: SimApi, s: Scenette, d: number) {
  if (s.genre === 'marchand') return;
  const [A, B] = s.camps.map((l) => vivants(sim, l)), p = sim.player, pres = Math.min(...[...A, ...B].map((a) => flat(a.pos, p.pos)));
  const parle = (text: string, tone: 'info' | 'danger' | 'succes' = 'info') => { s.dit = true; sim.emit({ t: 'annonce', text, tone }); };
  if (s.genre === 'voyageurs') { if (!s.dit && pres < 5 && !enCombat(A[0])) parle(sim.pick(['« Bonne route, et gardez-vous des fourrés. »', '« Le prochain village ? Toujours plus loin qu’on ne le dit. »', '« On marche mieux en regardant quelqu’un d’armé. »'])); return; }
  if (s.finie) return;
  // la mêlée n'attend pas le joueur, mais elle attend qu'il puisse la voir
  if (d < 65 && A.length && B.length) for (const [l, o] of [[A, B], [B, A]]) for (const a of l) if (!enCombat(a)) engager(sim, a, o.reduce((m, b) => (flat(a.pos, b.pos) < flat(a.pos, m.pos) ? b : m)));
  if (s.genre === 'duel') {
    if (pres > 13 && A.length && B.length && !A.some((a) => mem(a).menace.has(p.id))) return;
    s.finie = true; for (const b of B) b.faction = 'ennemi';
    if (A.length && B.length) parle('Les deux camps oublient leur querelle : c’est vous qu’ils visent.', 'danger');
    for (const a of [...A, ...B]) { mem(a).menace.clear(); a.targetId = 0; if (pres < 30) if (enCombat(a)) { a.targetId = p.id; mem(a).menace.set(p.id, a.maxHp * 0.05); } else engager(sim, a, p); }
    return;
  }
  if (!s.dit && d < 50 && A.length && B.length) parle('Des chasseurs aux prises avec leur proie : prêtez-leur main-forte !');
  s.aide ||= s.camps[1].some((id) => { const b = sim.actors.get(id); return !!b && mem(b).menace.has(p.id); });
  if (A.length && B.length) return;
  s.finie = true; if (!A.length || d > 60) return;
  for (const a of A) mem(a).route = s.pts.map(([x, z]) => ({ x, y: 0, z }));                                // ils reprennent la route
  if (!s.aide) { parle('« On s’en est sortis sans vous. De rien. »'); return; }
  const or = Math.max(2, Math.round(goldUnit(sim.state.level) * 4)); sim.state.gold += or; sim.emit({ t: 'or', amount: or, pos: { ...p.pos } });
  parle('« Belle traque ! Voici votre part. »', 'succes');
}

export const scenes = {
  enter(sim: SimApi) { const E = etats.get(sim) ?? semer(sim); etats.set(sim, E); for (const s of E.scenes) { s.camps = [[], []]; s.vive = s.dit = s.finie = s.aide = false; } haltes(sim, E); },
  step(sim: SimApi) {
    const E = etats.get(sim), now = sim.time, p = sim.player.pos; if (!E || now < E.tic) return;
    E.tic = now + 0.25; haltes(sim, E);
    const vol = p.y - sim.space.heightAt(p.x, p.z) > 60;
    for (const s of E.scenes) {
      if (!s.vive && Math.abs(s.x - p.x) > VUE) continue;
      const a = s.vive && s.genre === 'voyageurs' ? vivants(sim, s.camps[0])[0]?.pos : null, d = Math.hypot((a ?? s).x - p.x, (a ?? s).z - p.z);
      if (s.vive) { if (d > LOIN) { const fini = s.finie; efface(sim, s); if (s.genre !== 'marchand') s.pret = now + (fini ? 900 : 60); } else jouer(sim, s, d); }
      else if (d < VUE && !vol && !sim.evenement && (s.genre === 'marchand' ? s.pret > 0 : now >= s.pret && actifs(sim) + 4 <= MAX_ACTIFS)) lever(sim, s);
    }
  },
  /** pour les tests et les captures */
  liste: (sim: SimApi): readonly Scenette[] => etats.get(sim)?.scenes ?? [],
};
