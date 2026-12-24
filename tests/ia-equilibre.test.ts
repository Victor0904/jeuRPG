// Combats complets joués par un robot aux réflexes réglables : durée et vie perdue restent dans des bornes jouables.
import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/index';
import { MONSTERS } from '../src/data/monsters';
import { memoire } from '../src/sim/ai/memoire';
import { joueur, mondePlat } from '../src/labs/ia-monde';
import { equiper, Robot } from '../src/labs/ia-robot';
import type { ClassId, Rank } from '../src/sim/types';

const combat = (ids: string[], o: { rank?: Rank; adresse?: number; graine: number; cls?: ClassId }) => {
  const sim = new Sim({ world: mondePlat({ rochers: [{ x: 9, z: 4, r: 1.6 }, { x: -7, z: 9, r: 2.2 }] }), state: joueur(10, o.cls), seed: o.graine }); equiper(sim);
  const bot = new Robot(sim, o.adresse ?? 0.7); let pris = 0, t = 0;
  // une même bande, comme dans le monde : qui frappe l'un réveille les autres, momie endormie comprise
  ids.forEach((id, i) => { memoire(sim, sim.spawn(id, { x: (i - ids.length / 2) * 2, y: 0, z: 10 }, { level: 10, rank: i ? 'normal' : o.rank ?? 'normal', affixes: [], yaw: Math.PI })).bande = 1; });
  for (; t < 120 && !sim.player.dead; t += 1 / 60) {
    sim.step(1 / 60, bot.intention());
    for (const e of sim.events) { bot.voir(e); if (e.t === 'degats' && e.dst === sim.player.id) pris += e.amount; }
    sim.events.length = 0;
    if (![...sim.actors.values()].some((a) => a.kind === 'monstre' && !a.dead)) break;
  }
  return { t, pris: pris / sim.player.maxHp, mort: +sim.player.dead };
};
const moy = (ids: string[], o: Omit<Parameters<typeof combat>[1], 'graine'> = {}) => { const R = [1, 2, 3, 4].map((graine) => combat(ids, { ...o, graine })), m = (k: 't' | 'pris' | 'mort') => R.reduce((s, r) => s + r[k], 0) / R.length; return { t: m('t'), pris: m('pris'), mort: m('mort') }; };
const GROUPES = { loups: ['loup', 'loup', 'loup', 'loup'], puglins: ['puglin', 'puglin', 'puglin_mineur', 'puglin_soigneur', 'puglin'], crypte: ['squelette', 'squelette_guerrier', 'squelette', 'squelette_mage', 'zombie'], orcs: ['orc_guerrier', 'orc_chaman', 'lycan', 'loup_givre'], desert: ['scorpion', 'ver', 'bandit_sables', 'momie'] };

describe('équilibre', () => {
  it('aucun duel ne s\'éternise ni ne foudroie', () => {
    for (const m of Object.values(MONSTERS)) if (m.family !== 'convoi') { const r = moy([m.id]); expect(r.t, `${m.id} : ${r.t.toFixed(1)} s`).toBeLessThan(m.ai === 'brute' ? 24 : 16); expect(r.pris, `${m.id} : ${(r.pris * 100).toFixed(0)} %`).toBeLessThan(0.35); }
  }, 60000);
  it('un groupe demande de l\'attention, sans tuer un joueur correct', () => {
    for (const cls of ['guerrier', 'voleur', 'magicien'] as const) for (const [n, ids] of Object.entries(GROUPES)) {
      const r = moy(ids, { cls }); console.log(`${cls.padEnd(9)} ${n.padEnd(8)} ${r.t.toFixed(0)} s, ${(r.pris * 100).toFixed(0)} % de la vie`);
      expect(r.mort, `${cls} ${n}`).toBe(0); expect(r.t, `${cls} ${n}`).toBeLessThan(65); expect(r.pris, `${cls} ${n}`).toBeLessThan(1.2);
    }
  }, 60000);
  it('lire les annonces paie : le maladroit souffre nettement plus', () => {
    const s = (adresse: number) => Object.values(GROUPES).reduce((x, ids) => x + moy(ids, { adresse }).pris, 0), a = s(0), b = s(1); console.log(`maladroit ${(a * 20).toFixed(0)} %, adroit ${(b * 20).toFixed(0)} % de la vie par groupe`); expect(a).toBeGreaterThan(b * 1.3);
  }, 60000);
});
