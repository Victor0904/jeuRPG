// Branche l'IA sur la simulation : un cerveau par genre, un système commun (cohue, affixes) et les réactions aux événements.
import { STATUTS_MONSTRES } from '../../data/affixes';
import { registry, type SimApi } from '../api';
import type { Actor, AiKind } from '../types';
import { flat } from '../math';
import { affixeBlesse, affixeDeuil, vivreAffixes } from './affixes';
import { engager, penser, tomberEnTas } from './cerveau';
import { familier } from './familier';
import { foule } from './foule';
import { annuler, memoire, oublier, scene, vie, type Memoire } from './memoire';
import './speciaux';

for (const s of STATUTS_MONSTRES) registry.statuses[s.id] = s;
for (const k of ['melee', 'distance', 'mage', 'brute', 'assassin', 'nuee', 'volant', 'soigneur'] as AiKind[]) registry.ai[k] = penser;
registry.ai.familier ??= familier;

registry.systems.push({
  name: 'ia',
  enter: (sim) => oublier(sim),
  step(sim) {
    const S = scene(sim);
    if (sim.time < S.cadence) return;
    S.cadence = sim.time + 0.1;
    foule(sim);
    const voile = sim.weather.kind === 'brume' || sim.weather.kind === 'sable' || sim.weather.kind === 'blizzard';
    S.meteo = voile ? 1 - 0.3 * sim.weather.k : 1;                                                         // on voit moins loin dans la brume, eux aussi
    for (const a of S.actifs) if (a.affixes.length) { const m = a.ai.m as Memoire; if (m.etat === 'combat' && a.rompuUntil <= sim.time) vivreAffixes(sim, a, m); }
    while (S.morts.length && sim.time - S.morts[0].at > 20) S.morts.shift();
  },
  onEvent(sim, e) {
    if (e.t === 'degats') { if (e.src !== e.dst) blesse(sim, e); }
    else if (e.t === 'telegraphe') { const m = sim.actors.get(e.src)?.ai.m as Memoire | undefined; if (m) { if (m.zones.length > 6) m.zones.splice(0, 3); m.zones.push({ zid: e.zid, fin: sim.time + e.delay }); } }
    else if (e.t === 'mort') mort(sim, e.id);
    else if (e.t === 'rompu' || (e.t === 'parade' && e.from)) {
      const a = sim.actors.get(e.t === 'rompu' ? e.id : e.from), m = a?.ai.m as Memoire | undefined;
      if (!a || !m || a.kind !== 'monstre') return;
      annuler(sim, m); m.suite = null; m.finJeton = sim.time; m.aff.plaie = sim.time + 6; m.gardeA = sim.time + 6; m.pause = Math.max(m.pause, sim.time + (e.t === 'rompu' ? 4.6 : 1.8));
      if (m.garde) { m.garde = false; sim.removeStatus(a, 'm_garde'); }
    } else if (e.t === 'roulade' && e.id === sim.player.id) { if (sim.status(sim.player, 'm_toile')) sim.removeStatus(sim.player, 'm_toile'); }
  },
});

function blesse(sim: SimApi, e: Parameters<NonNullable<typeof registry.systems[0]['onEvent']>>[1] & { t: 'degats' }) {
  const src = sim.actors.get(e.src), a = sim.actors.get(e.dst), now = sim.time;
  const ms = src?.ai.m as Memoire | undefined;
  if (ms) { ms.echange = now; if (src!.kind === 'monstre' && ms.p.def.tp.voleur && !ms.vol && e.dst === sim.player.id) voler(sim, src!, ms); }
  if (!a || a.kind !== 'monstre') return;
  const m = memoire(sim, a);
  if (a.dead) return;
  m.echange = now;
  if (src && sim.hostile(a, src)) {
    m.menace.set(src.id, (m.menace.get(src.id) ?? 0) + e.amount);
    if (m.etat === 'garde' || m.etat === 'alerte') engager(sim, a, src);
  }
  if (m.etat === 'tas') { if (e.heavy) sim.kill(a, src); return; }                                          // un coup lourd disperse le tas d'os
  if (e.heavy) {
    m.gardeA = now + 4;
    if (m.garde) { m.garde = false; sim.removeStatus(a, 'm_garde'); }
    // un colosse ne chancelle que sous un très gros coup, et pas deux fois de suite
    const gros = e.amount > a.maxHp * (m.p.def.tp.lourd || a.rank !== 'normal' ? 0.12 : 0.04);
    if (gros && now >= (m.aff.bronche ?? 0) && !sim.isInvulnerable(a)) {
      m.aff.bronche = now + (m.p.def.tp.lourd || a.rank !== 'normal' ? 7 : 1.5);
      annuler(sim, m); m.suite = null; m.pause = Math.max(m.pause, now + 0.7); m.finSol = m.etat === 'combat' ? 0 : m.finSol;
    }
  }
  if (a.affixes.length) affixeBlesse(sim, a, m, e, src);
  if (m.p.def.tp.releve && !m.releve && !e.heavy && a.rank === 'normal' && vie(a) < 0.35 && m.etat === 'combat') tomberEnTas(sim, a, m);
}

function mort(sim: SimApi, id: number) {
  const a = sim.actors.get(id), m = a?.ai.m as Memoire | undefined, S = scene(sim);
  if (!a || !m || a.kind !== 'monstre') return;
  annuler(sim, m);
  const tp = m.p.def.tp;
  if (m.p.def.family === 'mort_vivant' && a.rank === 'normal' && !a.ownerId) S.morts.push({ def: a.defId, pos: { ...a.pos }, level: a.level, at: sim.time });
  affixeDeuil(sim, a);
  if (tp.division) for (let i = -1; i <= 1; i += 2) {
    const b = sim.spawn(tp.division, { x: a.pos.x + i * 0.7, y: a.pos.y, z: a.pos.z + 0.3 }, { level: a.level, ownerId: a.id, faction: 'ennemi', dur: 60, yaw: a.yaw });
    const q = memoire(sim, b); q.camp = { ...m.camp }; q.laisse = m.laisse; q.reveil = sim.time + 0.4; q.reveilPar = a.targetId || sim.player.id;
  }
  if (tp.explose && !m.releve) {
    // tué avant d'éclater, il emporte les siens
    const p = { ...a.pos };
    sim.telegraph(a, { shape: { k: 'cercle', r: 3.2 }, pos: p, delay: 0.7, kind: 'esquive', school: 'feu', vfx: 'explosion', effects: [{ t: 'degats', coef: 1.4, school: 'feu' }], onFire: () => {
      for (const b of S.actifs) if (!b.dead && b !== a && flat(b.pos, p) < 3.2 + b.radius) sim.apply(sim.player, b, [{ t: 'degats', coef: 1.8, school: 'feu' }], { dodgeable: false });
    } });
  }
  if (m.vol) {
    const or = m.vol * 3; sim.state.gold += or;
    sim.emit({ t: 'or', amount: or, pos: { ...a.pos } }); sim.emit({ t: 'annonce', text: `Le sac du chapardeur se vide : ${or} pièces d'or !`, tone: 'succes' });
  }
  // la chute du meneur sème le doute chez les poltrons
  if (m.meneur) for (const b of S.actifs) { const q = b.ai.m as Memoire; if (b !== a && !b.dead && q.bande === m.bande && q.p.def.tp.fuite && !q.fuites && q.etat === 'combat' && sim.chance(0.5)) { q.fuites = 1; q.etat = 'fuite'; q.finFuite = sim.time + 4; q.jeton = false; q.regard = 0; } }
}

function voler(sim: SimApi, a: Actor, m: Memoire) {
  const pris = Math.min(sim.state.gold, Math.ceil(sim.state.gold * 0.06) + a.level * 4);
  m.vol = Math.max(pris, a.level * 3);
  if (pris) { sim.state.gold -= pris; sim.emit({ t: 'or', amount: -pris, pos: { ...a.pos } }); }
  sim.emit({ t: 'annonce', text: `${a.name} vous a volé ${pris} pièces d'or. Rattrapez-le !`, tone: 'danger' });
  m.etat = 'fuite'; m.finFuite = sim.time + 14; m.jeton = false; m.regard = 0; m.suite = null;
}
