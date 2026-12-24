// Fausse simulation de l'atelier HUD : une vraie Sim sur le vrai monde, jamais avancée par step(). Les scènes règlent l'état et envoient les événements à la main.
import { imposer } from '../sim/weather';
import { Sim } from '../sim/index';
import { makeItem } from '../sim/loot';
import { newState } from '../sim/progress';
import { Rng } from '../sim/rng';
import type { Actor, ClassId, Rarity, School, SimEvent, Slot, Vec3 } from '../sim/types';
import { loadWorld } from '../world/world';

export interface Banc {
  sim: Sim; envoie(e: SimEvent): void;
  /** point devant le héros : d mètres devant, c mètres à droite (repère de la caméra) */
  devant(d: number, c?: number): Vec3;
  monstre(def: string, d: number, c: number, o?: Parameters<Sim['spawn']>[2]): Actor;
  coup(a: Actor, n: number, o?: { crit?: boolean; school?: School; moi?: boolean }): void;
  objet(rarity: Rarity, slot: Slot): ReturnType<typeof makeItem>;
  statut(a: Actor, id: string, reste: number, stacks?: number): void;
}
export async function banc(cls: ClassId, niveau: number, envoie: (e: SimEvent) => void, o: { x?: number; z?: number; yaw?: number } = {}): Promise<Banc> {
  const world = await loadWorld(), rng = new Rng(7), rand = () => rng.next();
  const st = newState({ name: 'Maëlle', cls, race: 'humain', sex: 'f', look: { skin: 1, hair: 2, hairColor: '#6b4a2f', eyes: '#5a7a4a' } }, 11);
  st.level = niveau; st.gold = 1240; st.xp = 0;
  if (o.x !== undefined) { st.pos.x = o.x; st.pos.z = o.z!; } if (o.yaw !== undefined) st.yaw = o.yaw;
  const sim = new Sim({ world, state: st, seed: 3 }), p = sim.player;
  p.pos.y = p.prev.y = world.heightAt(p.pos.x, p.pos.z); p.prev.x = p.pos.x; p.prev.z = p.pos.z; sim.events.length = 0; sim.time = 100;
  const b: Banc = { sim, envoie,
    devant(d, c = 0) { const y = p.yaw, x = p.pos.x + Math.sin(y) * d - Math.cos(y) * c, z = p.pos.z + Math.cos(y) * d + Math.sin(y) * c; return { x, y: sim.space.heightAt(x, z), z }; },
    monstre(def, d, c, q = {}) { const a = sim.spawn(def, b.devant(d, c), { level: niveau, yaw: p.yaw + Math.PI, ...q }); a.pos.y = a.prev.y = p.pos.y; a.combatUntil = sim.time + 1e6; return a; },
    coup(a, n, q = {}) { envoie({ t: 'degats', src: q.moi === false ? a.id : sim.player.id, dst: a.id, amount: n, crit: !!q.crit, school: q.school ?? 'physique', pos: { ...a.pos }, ability: 'x' }); },
    objet: (rarity, slot) => makeItem(rand, { cls, ilvl: niveau + 1, rarity, slot }),
    statut(a, id, reste, stacks = 1) { sim.addStatus(sim.player, a, id, { dur: reste * 1.6, stacks }); const s = sim.status(a, id); if (s) { s.start = sim.time - reste * 0.6; s.until = sim.time + reste; s.stacks = stacks; } } };
  imposer(sim, 'clair', 1, 9999);
  return b;
}
