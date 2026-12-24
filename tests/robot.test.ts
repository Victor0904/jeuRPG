// Le robot joueur : il apprend ce que valent les sorts, trouve son chemin, joue le début de l'histoire et bat un boss à distance.
import { beforeAll, describe, expect, it } from 'vitest';
import { CarteDonjon, cheminProche } from '../src/bot/chemins';
import { usage } from '../src/bot/combat';
import { apprend, regleBarre } from '../src/bot/gestion';
import { Robot } from '../src/bot/robot';
import { registry, Sim } from '../src/sim/index';
import { makeItem } from '../src/sim/loot';
import { newState } from '../src/sim/progress';
import type { ClassId, DungeonId, Slot } from '../src/sim/types';
import type { WorldData } from '../src/world/types';
import { loadWorld } from '../src/world/world';

let world: WorldData; beforeAll(async () => { world = await loadWorld(); }, 60000);
const partie = (cls: ClassId, niveau = 1) => { const st = newState({ name: 'R', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '#000000', eyes: '#000000' } }, 1); st.level = niveau; return st; };
/** joue jusqu'à ce que la condition soit remplie ; rend le temps écoulé, Infinity si le délai passe */
function joue(sim: Sim, r: Robot, max: number, fini: () => boolean) { for (let i = 0; i < max * 60; i++) { sim.step(1 / 60, r.pas()); for (const e of sim.events) r.evenement(e); sim.events.length = 0; if (fini()) return i / 60; } return Infinity; }

describe('robot joueur', () => {
  it('reconnaît une maladie à ne pas reposer, un sort qui interrompt et une nappe au sol', () => {
    const u = (cls: ClassId, id: string) => usage(registry.data.classes[cls].abilities.find((a) => a.id === id)!);
    expect(u('demoniste', 'dem_lepre').maladie).toBe('lepre'); expect(u('magicien', 'mag_brandon').maladie).toBe('');
    expect(u('pretre', 'pre_cloitre').coupe).toBe(true); expect(u('magicien', 'mag_tisons').nappe).toBe(true); expect(u('demoniste', 'dem_pacte').appelle).toBe(true);
  });

  it('trouve en ville un chemin fait de segments praticables', () => {
    const sim = new Sim({ world, state: partie('guerrier'), seed: 1 }), p = sim.player.pos, n = world.settlements.flatMap((s) => s.npcs).filter((x) => Math.hypot(x.x - p.x, x.z - p.z) < 90 && Math.hypot(x.x - p.x, x.z - p.z) > 40)[0], l = cheminProche(sim, n)!;
    expect(l.length).toBeGreaterThan(0); expect(Math.hypot(l.at(-1)!.x - n.x, l.at(-1)!.z - n.z)).toBeLessThan(6);
  }, 60000);

  it('tombé dans l’eau au pied du ponton de Fangebrume, refait le tour par la berge', () => {
    const sim = new Sim({ world, state: partie('guerrier', 14), seed: 1 }), r = new Robot(sim), p = sim.player, n = world.settlements.flatMap((s) => s.npcs).find((x) => x.id === 'crespin')!;
    sim.teleport(p, sim.groundAt(1818, 1379)); let i = 0; for (; i < 30 * 60 && Math.hypot(p.pos.x - n.x, p.pos.z - n.z) > 3.2; i++) { p.hp = p.maxHp; r['but'] = { faire: 'marchand', npc: n.id }; r['revoir'] = sim.time + 5; sim.step(1 / 60, r.pas()); sim.events.length = 0; }
    expect(i / 60).toBeLessThan(25);
  });

  it('atteint tout dans chaque donjon : boss, coffres, leviers, autels et meutes, même depuis un recoin entre deux décors', () => {
    const tous = new Set(world.pois.flatMap((p) => (p.dungeon && p.dungeon !== 'faille' ? [p.dungeon as DungeonId] : []))); expect(tous.size).toBe(12);
    for (const id of tous) {
      const D = registry.data.dungeon!(id, { seed: 0 }); D.openDoors = new Set(D.doors.map((d) => d.id)); const c = new CarteDonjon(D);
      for (const de of id === 'tombeau' ? [D.entry, { x: 36, z: 74 }] : [D.entry]) { const l = c.distances(de); expect([D.boss, ...D.chests, ...(D.levers ?? []), ...(D.altars ?? []), ...D.spawns].filter((q) => !Number.isFinite(l(q))), id).toEqual([]); }
    }
  }, 60000);

  it('arrêté sur le seuil d’une porte fermée, sait encore où sont les leviers', () => {
    const D = registry.data.dungeon!('ambre_noir', { seed: 0 }), l = new CarteDonjon(D).distances({ x: 9, z: -106 }); expect(D.levers!.filter((x) => !Number.isFinite(l(x)))).toEqual([]); expect(l(D.boss)).toBe(Infinity);
  });

  it('commence l’histoire tout seul : première quête rendue, niveau 2, sans blocage', () => {
    const st = partie('guerrier'), sim = new Sim({ world, state: st, seed: 7 }), r = new Robot(sim, { habilete: 0.6, graine: 1 });
    expect(joue(sim, r, 600, () => st.level >= 2 && st.quests.p1_feu?.state === 'rendue')).toBeLessThan(600);
    expect(r.bilan.blocages).toEqual([]);
  }, 60000);

  it('bat Grolk avec un tireur, sans l’attirer hors de son arène', () => {
    const st = partie('sylvarque', 5); let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (const slot of ['tete', 'torse', 'mains', 'jambes', 'pieds', 'arme'] as Slot[]) st.equip[slot] = makeItem(al, { cls: 'sylvarque', ilvl: 5, rarity: 'inhabituel', slot, owned: st });
    const sim = new Sim({ world, state: st, seed: 3 }); sim.enter('cuivre_creux'); apprend(sim, 0); regleBarre(sim); const D = sim.dungeon!, r = new Robot(sim, { habilete: 0.6 });
    sim.teleport(sim.player, sim.groundAt(D.boss.x + 6, D.boss.z)); sim.recompute(sim.player); sim.player.hp = sim.player.maxHp;
    expect(joue(sim, r, 300, () => sim.place.bossDead)).toBeLessThan(300); expect(r.bilan.boss.map((b) => [b.id, b.essais])).toEqual([['grolk', 1]]);
  }, 60000);
});
