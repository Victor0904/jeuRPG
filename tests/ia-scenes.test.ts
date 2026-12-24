// Scènes des routes : marchand ambulant, voyageurs, duel de bêtes, chasseurs. Et l'approche des monstres autour d'un obstacle.
import { beforeEach, describe, expect, it } from 'vitest';
import { BOSSES } from '../src/data/bosses';
import { MONSTERS } from '../src/data/monsters';
import { Sim } from '../src/sim/index';
import { scenes, type Scenette } from '../src/sim/ai/scenes';
import { engager } from '../src/sim/ai/cerveau';
import { talkTo } from '../src/sim/quests';
import { shopOf } from '../src/sim/shop';
import { joueur, mondePlat } from '../src/labs/ia-monde';
import type { Actor, Intent, SimEvent } from '../src/sim/types';

const rien = (): Intent => ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() });
const ROUTE = Array.from({ length: 980 }, (_, i): [number, number] => [-2940 + i * 6, 0]);
let sim: Sim, vus: SimEvent[];
const avance = (s: number) => { for (let i = 0; i < s * 60; i++) { sim.step(1 / 60, rien()); vus.push(...sim.events); sim.events.length = 0; } };
const texte = () => vus.flatMap((e) => (e.t === 'annonce' ? [e.text] : [])).join(' | ');
const de = (g: Scenette['genre']) => scenes.liste(sim).filter((s) => s.genre === g);
const camp = (s: Scenette, i: 0 | 1): Actor[] => s.camps[i].flatMap((id) => { const a = sim.actors.get(id); return a && !a.dead ? [a] : []; });
const va = (x: number, z: number) => { sim.teleport(sim.player, { x, y: 0, z }); sim.player.hp = sim.player.maxHp; };
const village = { id: 'v', kind: 'village', name: 'Village', zone: 'valdore', x: 300, z: 0, r: 60 } as never;
beforeEach(() => { sim = new Sim({ world: mondePlat({ routes: ROUTE, pois: [village] }), state: joueur(10), seed: 5 }); sim.player.stats.vie = sim.player.base.vie = sim.player.maxHp = sim.player.hp = 1e9; vus = []; sim.state.playtime = 0; });

describe('scènes des routes', () => {
  it('se répartissent le long de la route, espacées, loin du village', () => {
    const L = scenes.liste(sim); expect(L.length).toBeGreaterThan(12);
    for (const s of L) { expect(Math.hypot(s.x - 300, s.z)).toBeGreaterThan(100); for (const o of L) if (o !== s) expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeGreaterThan(120); }
    expect(new Set(L.map((s) => s.genre)).size).toBe(4);
  });
  it('le marchand ambulant tient boutique, puis change de halte le lendemain quand personne ne regarde', () => {
    const s = de('marchand').find((q) => q.pret > 0)!, n = sim.world.settlements.flatMap((v) => v.npcs).find((q) => Math.hypot(q.x - s.x, q.z - s.z) < 12)!;
    expect(n.role).toBe('marchand'); va(n.x + 1.5, n.z); avance(1);
    expect(sim.interaction()).toMatchObject({ kind: 'pnj', id: n.id }); expect(talkTo(sim, n.id).npc?.name).toBe(n.name); expect(shopOf(sim).stock.length).toBeGreaterThan(5);
    expect([...sim.actors.values()].some((a) => a.defId === 'chariot' && a.faction === 'neutre')).toBe(true);
    const x = n.x; sim.state.time += 1440; avance(1); expect(n.x).toBe(x);
    va(n.x, 900); avance(1); expect(n.x).not.toBe(x); expect(Math.abs(n.z)).toBeLessThan(12);
  });
  it('les voyageurs avancent sur la route et ne s\'en prennent à personne', () => {
    const s = de('voyageurs')[0]; va(s.x, 40); avance(1);
    const A = camp(s, 0), x = A.map((a) => a.pos.x); expect(A.length).toBeGreaterThan(1); va(s.x, 6); avance(12);
    A.forEach((a, i) => { expect(a.dead).toBe(false); expect(Math.abs(a.pos.x - x[i])).toBeGreaterThan(10); expect(a.targetId).not.toBe(sim.player.id); });
  });
  it('deux meutes se battent entre elles, puis se retournent ensemble contre qui s\'approche', () => {
    const s = de('duel')[0]; va(s.x, 45); avance(6); const tous = () => [...camp(s, 0), ...camp(s, 1)];
    expect(tous()).toHaveLength(4); expect(tous().some((a) => a.hp < a.maxHp)).toBe(true); expect(tous().every((a) => a.targetId !== sim.player.id)).toBe(true);
    const a = tous()[0]; va(a.pos.x + 4, a.pos.z + 4); avance(2.5);
    expect(texte()).toContain('c’est vous qu’ils visent'); for (const b of tous()) { expect(b.faction).toBe('ennemi'); expect(b.targetId).toBe(sim.player.id); }
  });
  it('les chasseurs ne partagent qu\'avec qui les a aidés', () => {
    for (const aide of [true, false]) {
      const s = de('chasse')[aide ? 0 : 1], or = sim.state.gold; vus = []; va(s.x, 40); avance(3);
      expect(camp(s, 0).length).toBeGreaterThan(1); expect(camp(s, 1).length).toBeGreaterThan(0); expect(texte()).toContain('main-forte');
      for (const b of camp(s, 1)) { if (aide) sim.apply(sim.player, b, [{ t: 'degats', coef: 0.01, school: 'physique' }]); } avance(0.5); for (const b of camp(s, 1)) sim.kill(b); avance(1);
      expect(texte()).toContain(aide ? 'Voici votre part' : 'sans vous'); expect(sim.state.gold > or).toBe(aide);
    }
  });
  it('tout disparaît quand on s\'éloigne', () => {
    const s = de('duel')[0]; va(s.x, 45); avance(1); const ids = s.camps.flat(); expect(ids).toHaveLength(4); va(s.x, 400); avance(1); expect(ids.some((id) => sim.actors.has(id))).toBe(false); expect(s.vive).toBe(false);
  });
});

describe('lisibilité', () => {
  it('le geste d\'un monstre dure jusqu\'à l\'impact qu\'il annonce', () => {
    for (const m of Object.values(MONSTERS)) for (const ab of m.abilities) { const z = ab.actions.find((a) => a.t === 'zone' && a.telegraph) as { delay?: number } | undefined; if (z) expect(ab.lock, `${m.id} ${ab.id}`).toBeGreaterThanOrEqual((z.delay ?? 0) / 1.05); }
  });
  it('aucun monstre ni boss ne résiste au feu à plus de 40 %', () => { for (const m of [...Object.values(MONSTERS), ...Object.values(BOSSES)]) expect(m.resist?.feu ?? 0, m.name).toBeLessThanOrEqual(40); });
});

describe('approche', () => {
  it('un monstre contourne un mur de rochers au lieu de piétiner derrière', () => {
    sim = new Sim({ world: mondePlat({ rochers: [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].flatMap((x) => [{ x, z: 6, r: 1 }, { x: Math.sign(x) * 6, z: 6 - Math.abs(x) * 0.8, r: 1 }]) }), state: joueur(10), seed: 5 }); sim.player.maxHp = sim.player.hp = 1e9; sim.step(1 / 60, rien());
    const a = sim.spawn('orc_guerrier', { x: 0.2, y: 0, z: 3 }, { level: 10 }); va(0, 11); sim.step(1 / 60, rien()); engager(sim, a, sim.player);
    let mini = Infinity; for (let i = 0; i < 12 * 60; i++) { sim.step(1 / 60, rien()); sim.events.length = 0; mini = Math.min(mini, Math.hypot(a.pos.x - sim.player.pos.x, a.pos.z - sim.player.pos.z)); }
    expect(mini).toBeLessThan(4);
  });
});
