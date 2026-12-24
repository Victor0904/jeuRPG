// Actions spéciales des monstres : { t: 'special', id: 'ia_…', n }.
import { registry, type SpecialFn } from '../api';
import type { Action, Actor } from '../types';
import { flat, yawTo } from '../math';
import { plonger } from './cerveau';
import { enCombat, memoire, scene } from './memoire';

const S: Record<string, SpecialFn> = {
  /** Bond sur la cible en n secondes ; la zone d'arrivée est déjà annoncée par l'attaque. */
  ia_bond(sim, a, _ab, aim, n) {
    const t = aim.targetId ? sim.actors.get(aim.targetId) : undefined, p = aim.point ?? t?.pos;
    if (!p) return;
    const d = Math.min(12, Math.max(0, flat(a.pos, p) - a.radius - 0.4));
    // l'élan part après un court appui, et se pose un peu avant l'impact
    sim.after(n * 0.25, () => { if (!a.dead && a.anim.tag === 'saut_attaque') sim.runActions(a, null, [{ t: 'elan', dist: d, speed: d / (n * 0.7) + 0.01 }], { yaw: yawTo(a.pos, p) }); });
  },
  /** Soigne l'allié visé de n % de sa vie. Le lien visible dit qui soigne qui. */
  ia_soin(sim, a, ab, aim, n) {
    const c = aim.targetId ? sim.actors.get(aim.targetId) : a;
    if (!c || c.dead) return;
    sim.emit({ t: 'eclair', from: { x: a.pos.x, y: a.pos.y + a.height * 0.7, z: a.pos.z }, to: { x: c.pos.x, y: c.pos.y + c.height * 0.6, z: c.pos.z }, school: ab?.school ?? 'nature', vfx: 'soin' });
    // un Ultra ne se laisse pas remettre à neuf : l'effet baisse avec le rang
    sim.apply(a, c, [{ t: 'soin', coef: 0, pctMax: c.rank === 'normal' ? n : n * 0.4 }]);
  },
  /** Relève jusqu'à n morts récents, affaiblis et sans butin. */
  ia_releve(sim, a, _ab, _aim, n) {
    const M = scene(sim).morts;
    for (let i = M.length - 1; i >= 0 && n > 0; i--) {
      const x = M[i];
      if (sim.time - x.at > 20 || flat(x.pos, a.pos) > 18) continue;
      M.splice(i, 1); n--;
      const b = sim.spawn(x.def, x.pos, { level: x.level, ownerId: a.id, faction: 'ennemi', dur: 40 });
      b.hp = Math.ceil(b.maxHp * 0.5); sim.playAnim(b, 'apparait', 1.1); b.busyUntil = sim.time + 1.1;
      memoire(sim, b).releve = true; lier(sim, a, b);
    }
  },
  /** Exalte les alliés à moins de n mètres. */
  ia_ferveur(sim, a, _ab, _aim, n) { for (const b of scene(sim).actifs) if (b !== a && !b.dead && enCombat(b) && flat(a.pos, b.pos) < n) sim.addStatus(a, b, 'm_ferveur'); },
  /** Plonge sous le sable n secondes, suit la cible et ressort dessous. */
  ia_enfouit(sim, a, _ab, _aim, n) { plonger(sim, a, n); },
  /** Répète la première zone de l'attaque en n points décalés autour de la cible, l'un après l'autre. */
  ia_pluie(sim, a, ab, aim, n) {
    const z = ab?.actions.find((x) => x.t === 'zone') as Extract<Action, { t: 'zone' }> | undefined, t = aim.targetId ? sim.actors.get(aim.targetId) : undefined;
    if (!z || !t) return;
    for (let i = 0; i < n; i++) sim.after(0.3 * (i + 1), () => {
      if (a.dead || t.dead) return;
      const y = sim.rand() * 6.283, r = 1.5 + sim.rand() * 4.5, x = t.pos.x + Math.sin(y) * r, zz = t.pos.z + Math.cos(y) * r;
      sim.telegraph(a, { shape: z.shape, pos: { x, y: sim.space.heightAt(x, zz), z: zz }, delay: z.delay ?? 1, kind: 'esquive', school: ab!.school, effects: z.effects, vfx: z.vfx });
    });
  },
};
/** Le nouveau venu rejoint la bande et le combat de son maître. */
export function lier(sim: Parameters<SpecialFn>[0], maitre: Actor, b: Actor) {
  const m = memoire(sim, maitre), q = memoire(sim, b), c = sim.actors.get(maitre.targetId);
  q.bande = m.bande; q.camp = { ...m.camp }; q.laisse = m.laisse;
  if (c && enCombat(maitre)) { q.reveil = sim.time + 0.2; q.reveilPar = c.id; }
}
Object.assign(registry.specials, S);
