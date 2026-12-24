// Affixes à code dédié. Appelé dix fois par seconde pour chaque monstre qui en porte et se bat, et sur les événements qui le touchent.
import type { SimApi } from '../api';
import type { Actor, SimEvent } from '../types';
import { DEG, flat, wrap, yawTo } from '../math';
import { occupe, scene, vie, type Memoire } from './memoire';
import { lier } from './speciaux';

type Pas = (sim: SimApi, a: Actor, m: Memoire, c: Actor, now: number) => void;
/** vrai quand l'horloge id arrive à échéance ; premier déclenchement après `debut` secondes de combat */
const top = (m: Memoire, id: string, now: number, chaque: number, debut: number) => {
  if (!(m.aff[id] > 0)) { m.aff[id] = now + debut; return false; }
  if (now < m.aff[id]) return false;
  m.aff[id] = now + chaque; return true;
};
const derriere = (c: Actor, r: number) => ({ x: c.pos.x - Math.sin(c.yaw) * r, y: c.pos.y, z: c.pos.z - Math.cos(c.yaw) * r });

const PAS: Record<string, Pas> = {
  /** Quatre rais successifs, chacun décalé de 24° : il faut tourner avec eux. */
  arcanique(sim, a, m, _c, now) {
    if (!top(m, 'arcanique', now, 12, 3)) return;
    const y0 = sim.rand() * 6.283, sens = sim.chance(0.5) ? 1 : -1;
    for (let k = 0; k < 6; k++) sim.after(k * 0.42, () => {
      if (a.dead || a.rompuUntil > sim.time) return;
      for (let i = 0; i < 4; i++) sim.telegraph(a, { shape: { k: 'ligne', len: 10, w: 1.1 }, pos: a.pos, yaw: y0 + i * 90 * DEG + sens * k * 24 * DEG, delay: 1, kind: 'esquive', school: 'arcane', vfx: 'arcane', effects: [{ t: 'degats', coef: 1.1, school: 'arcane' }] });
    });
  },
  meneur(sim, a) { for (const b of scene(sim).actifs) if (b !== a && !b.dead && b.rank === 'normal' && flat(a.pos, b.pos) < 10) { const s = sim.status(b, 'm_meneur'); if (!s || s.until - sim.time < 0.5) sim.addStatus(a, b, 'm_meneur'); } },
  reflet(sim, a, m) {
    if (m.aff.reflet || vie(a) > 0.5) return;
    m.aff.reflet = 1;
    const b = sim.spawn(a.defId, { x: a.pos.x + 1.5, y: a.pos.y, z: a.pos.z + 1 }, { level: a.level, rank: a.rank, ownerId: a.id, faction: 'ennemi', dur: 45, name: a.name, yaw: a.yaw, affixes: [] });
    b.hp = Math.ceil(a.maxHp * 0.12); lier(sim, a, b);
    sim.emit({ t: 'annonce', text: `${a.name} se dédouble !`, tone: 'danger' });
  },
  /** La garde n'existe que face à la cible, et le monstre pivote lentement (voir cerveau.bouger). */
  bastion(sim, a, _m, c, now) {
    const face = Math.abs(wrap(yawTo(a.pos, c.pos) - a.yaw)) < 1.15 && a.rompuUntil < now, a1 = !!sim.status(a, 'm_bastion');
    if (face && !a1) sim.addStatus(a, a, 'm_bastion'); else if (!face && a1) sim.removeStatus(a, 'm_bastion');
  },
  ombrepas(sim, a, m, c, now) {
    if (!top(m, 'ombrepas', now, 8.5, 4)) return;
    if (occupe(sim, a)) { m.aff.ombrepas = now + 0.4; return; }
    const p = derriere(c, c.radius + a.radius + 0.9);
    p.y = sim.space.heightAt(p.x, p.z);
    a.busyUntil = now + 1.5; m.pause = now + 2; sim.playAnim(a, 'dash', 0.35);
    sim.runActions(a, null, [{ t: 'teleporte', dist: 0, toTarget: true, behind: true, vfx: 'ombre' }], { yaw: a.yaw, targetId: c.id });
    sim.playAnim(a, 'lourde', 1.4);
    m.zones.push({ zid: sim.telegraph(a, { shape: { k: 'cercle', r: 3 }, pos: a.pos, delay: 0.95, kind: 'esquive', school: 'ombre', vfx: 'ombre', effects: [{ t: 'degats', coef: 2, school: 'ombre' }] }), fin: now + 0.95 });
  },
  /** Le cercle suit la cible 2 s, se fige, puis frappe tout le monde, monstres compris. */
  foudroyant(sim, a, m, c, now) {
    if (!top(m, 'foudroyant', now, 10, 2.5)) return;
    sim.telegraph(a, { shape: { k: 'cercle', r: 3 }, pos: c.pos, delay: 2, kind: 'esquive', school: 'foudre', follow: c.id, vfx: 'nuage' });
    sim.after(2, () => {
      if (a.dead) return;
      const p = { ...c.pos };
      sim.telegraph(a, { shape: { k: 'cercle', r: 3 }, pos: p, delay: 0.75, kind: 'esquive', school: 'foudre', vfx: 'foudre', effects: [{ t: 'degats', coef: 2, school: 'foudre' }], onFire: () => {
        for (const b of scene(sim).actifs) if (b !== a && !b.dead && flat(b.pos, p) < 3 + b.radius) sim.apply(sim.player, b, [{ t: 'degats', coef: 1.6, school: 'foudre' }], { dodgeable: false });
      } });
    });
  },
  regenerant(sim, a, m, _c, now) {
    if (now < (m.aff.plaie ?? 0) || a.rompuUntil > now || !top(m, 'regenerant', now, 1, 1) || vie(a) >= 1) return;
    a.hp = Math.min(a.maxHp, a.hp + a.maxHp * (a.rank === 'ultra' ? 0.008 : 0.016)); sim.addStatus(a, a, 'm_chair');
  },
  epineux(sim, a, m, _c, now) { if (top(m, 'epineux', now, 9, 3)) sim.addStatus(a, a, 'm_epines'); },
  geolier(sim, a, m, c, now) {
    if (!top(m, 'geolier', now, 14, 5)) return;
    const p = { ...c.pos };
    sim.telegraph(a, { shape: { k: 'cercle', r: 3 }, pos: p, delay: 1.3, kind: 'refuge', school: 'ombre' });
    sim.telegraph(a, { shape: { k: 'anneau', r: 3, r2: 6 }, pos: p, delay: 1.3, dur: 3, tick: 0.5, kind: 'esquive', school: 'ombre', vfx: 'cage', effects: [{ t: 'degats', coef: 0.5, school: 'ombre', noCrit: true }, { t: 'statut', id: 'ralenti', dur: 1 }] });
  },
};

export function vivreAffixes(sim: SimApi, a: Actor, m: Memoire) {
  const c = sim.actors.get(a.targetId);
  if (c) for (const id of a.affixes) PAS[id]?.(sim, a, m, c, sim.time);
}

/** Coup reçu par un porteur d'affixe. */
export function affixeBlesse(sim: SimApi, a: Actor, m: Memoire, e: Extract<SimEvent, { t: 'degats' }>, src: Actor | undefined) {
  if (e.heavy) m.aff.plaie = sim.time + 6;
  // 25 % du coup, plafonné à 4 % de la vie de l'agresseur : une piqûre de rappel, jamais une exécution
  if (src && src !== a && e.ability && sim.status(a, 'm_epines') && flat(a.pos, src.pos) < 5 && a.affixes.includes('epineux'))
    sim.apply(a, src, [{ t: 'degats', coef: Math.min(e.amount * 0.25, src.maxHp * 0.04) / Math.max(1, a.stats.puissance), school: 'nature', noCrit: true }], { dodgeable: false });
}
/** Mort d'un proche : les vengeurs s'endurcissent. */
export function affixeDeuil(sim: SimApi, mort: Actor) {
  for (const b of scene(sim).actifs) if (b !== mort && !b.dead && b.affixes.includes('vengeur') && flat(b.pos, mort.pos) < 16) {
    sim.addStatus(b, b, 'm_vengeur'); b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.08); sim.playAnim(b, 'rugit', 0.7);
  }
}
