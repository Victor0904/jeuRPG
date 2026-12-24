// Taux de butin : 100 000 tirages par source, comparés aux pourcentages affichés dans le Codex. Protection contre la malchance, sacs, or.
import { describe, expect, it } from 'vitest';
import '../src/sim/index';
import { goldUnit, RARITIES } from '../src/data/items';
import { LOOT, odds, PITY_MAX, type LootSource } from '../src/data/loot';
import { rollLoot } from '../src/sim/loot';
import { newState } from '../src/sim/progress';
import { Rng } from '../src/sim/rng';
import type { ClassId, Rarity } from '../src/sim/types';
import { banc } from './noyau-banc';

const hero = (cls: ClassId = 'voleur', level = 20) => Object.assign(newState({ name: 'Essai', cls, race: 'elfe', sex: 'm', look: { skin: 0, hair: 0, hairColor: '#000', eyes: '#000' } }, 1), { level });
const N = 100_000;

describe('taux affichés = taux réels', () => {
  for (const source of Object.keys(LOOT) as LootSource[]) it(`${source} : ${N} tirages`, () => {
    const r = new Rng(source.length * 997), rand = () => r.next(), st = hero(), seen = Object.fromEntries(RARITIES.map((x) => [x, 0])) as Record<Rarity, number>, n = source === 'normal' || source === 'coffre' || source === 'elite' ? N : N / 4;
    for (let i = 0; i < n; i++) { st.pity.legendaire = 0; for (const it of rollLoot(rand, source, { state: st, level: 20 }).items) seen[it.rarity]++; }
    for (const k of RARITIES) {
      const want = LOOT[source].reduce((s, l) => s + (l.chance / 100) * (l.rarity[k] / 100), 0), got = seen[k] / n;
      expect(Math.abs(got - want), `${source} ${k} : attendu ${want}, obtenu ${got}`).toBeLessThan(4.5 * Math.sqrt((want + 1e-9) / n) + 1e-9);
    }
  }, 60000);
  it('chaque ligne de table totalise 100 %', () => { for (const [k, l] of Object.entries(LOOT)) for (const r of l) expect(Object.values(r.rarity).reduce((a, b) => a + b, 0), k).toBeCloseTo(100, 6); });
  it('la chance de butin augmente les bons objets sans toucher au total', () => {
    const a = odds(LOOT.normal[0], 0), b = odds(LOOT.normal[0], 50); expect(Object.values(b).reduce((x, y) => x + y, 0)).toBeCloseTo(100, 6); expect(b.legendaire / a.legendaire).toBeGreaterThan(1.3); expect(b.commun).toBeLessThan(a.commun);
  });
});

describe('malchance, or, limites', () => {
  it(`jamais plus de ${PITY_MAX} objets sans pouvoir`, () => {
    const r = new Rng(5), rand = () => r.next(), st = hero(); let run = 0, worst = 0, powers = 0, items = 0;
    for (let i = 0; i < N; i++) for (const it of rollLoot(rand, 'normal', { state: st, level: 20 }).items) { items++; run++; if (it.power) { powers++; worst = Math.max(worst, run); run = 0; } }
    expect(worst).toBeLessThanOrEqual(PITY_MAX + 1); expect(powers / items).toBeGreaterThan(0.008); expect(powers / items).toBeLessThan(0.03);
  }, 60000);
  it('l’or suit goldUnit, à tout niveau', () => {
    for (const L of [1, 15, 30]) { const r = new Rng(L), st = hero('guerrier', L); let g = 0; for (let i = 0; i < 20000; i++) g += rollLoot(() => r.next(), 'normal', { state: st, level: L, family: 'brigand' }).gold; expect(g / 20000 / goldUnit(L)).toBeGreaterThan(0.8); expect(g / 20000 / goldUnit(L)).toBeLessThan(1.4); }
  });
  it('un boss favorise ses propres trésors', () => {
    const r = new Rng(8), st = hero('guerrier'); let own = 0, all = 0;
    for (let i = 0; i < 20000; i++) for (const it of rollLoot(() => r.next(), 'boss', { state: st, level: 25, boss: 'fenrath' }).items) if (it.power) { all++; if (it.power === 'fenrath') own++; }
    expect(own / all).toBeGreaterThan(0.1);
  });
  it('même graine, même butin', () => { const go = () => { const r = new Rng(77), st = hero(); return JSON.stringify(rollLoot(() => r.next(), 'ultra', { state: st, level: 20 })); }; expect(go()).toBe(go()); });
  it('au sol : l’or se ramasse en marchant, un sac plein laisse l’objet, le changement de lieu sauve les épiques', () => {
    const b = banc({ cls: 'guerrier', etat: { ...hero('guerrier', 10), pos: { x: 0, y: 0, z: 0 } } }), st = b.sim.state;
    for (let i = 0; i < 30; i++) { const m = b.sim.spawn('bandit', { x: 0, y: 0, z: 1 }, { level: 10, rank: 'rare' }); b.sim.kill(m, b.j); }
    b.avance(1.2); expect(st.gold).toBeGreaterThan(15); expect(b.sim.drops.every((d) => d.item)).toBe(true); expect(b.sim.drops.length).toBeGreaterThan(20);
    expect(b.sim.interaction()?.kind).toBe('butin'); b.sim.interact(); expect(st.bag.length).toBe(1);
    st.bagSize = 1; const n = b.sim.drops.length; b.pas(8); b.sim.interact(); b.pas(); expect(b.sim.drops.length).toBe(n); expect(b.evts('refus').some((e) => e.why === 'Sac plein')).toBe(true);
    st.bagSize = 60; const fine = b.sim.drops.filter((d) => ['epique', 'legendaire', 'relique'].includes(d.item!.rarity)).length; expect(fine).toBeGreaterThan(0);
    b.j.combatUntil = 0; expect(b.sim.cmd({ t: 'entrer', dungeon: 'crypte' }).ok).toBe(true); expect(b.sim.drops.length).toBe(0); expect(st.bag.filter((i) => ['epique', 'legendaire', 'relique'].includes(i.rarity)).length).toBeGreaterThanOrEqual(fine);
  });
});
