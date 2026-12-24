// Tissombre (niv. 7) : lire l'arène et gérer les renforts. Signature : le fil d'attache, à rompre en s'éloignant.
import type { Combat, Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, TAU } from './combat';

const crochets: Meca = function* (b) {
  yield* b.frappe({ anim: 'morsure', f: cone(5.2, 90), d: 0.75, c: 1.8, e: 'nature', plus: [{ t: 'statut', id: 'poison', stacks: 1 }], repos: 0.25 });
  yield* b.frappe({ anim: 'attaque1', f: cone(5.2, 90), d: 0.7, c: 1.8, repos: 0.7 });
};
const toiles: Meca = function* (b) {
  b.anim('jette', 1.2);
  const cibles = [{ ...b.p.pos }, b.devant(4, b.p.yaw + 1.6, b.p.pos), b.devant(4, b.p.yaw - 1.6, b.p.pos)];
  for (const p of cibles) b.zone({ f: cercle(3), p, d: 1.1, dur: 11, tick: 0.5, e: 'nature', plus: [{ t: 'statut', id: 'engluer', dur: 0.8 }], vfx: 'toile' });
  yield 1.3;
};
/** Monte au plafond : son ombre suit la proie, puis se fige une seconde avant la chute. */
export function* plongeon(b: Combat, n: number) {
  yield* b.tourne(0.3); b.anim('saut_attaque', 0.8); yield 0.5;
  for (let i = 0; i < n; i++) {
    b.statut('boss_absent', 6);
    try {
      const t = i ? 1 : 1.9;
      b.zone({ f: cercle(2), p: { ...b.p.pos }, d: t, suit: b.p.id, e: 'ombre', vfx: 'ombre_au_sol' }); yield t;
      const p = b.dedans({ ...b.p.pos }, 2);
      b.zone({ f: cercle(4.4), p, d: 1.05, c: 3.6, vfx: 'impact_roche', gain: 6 }); yield 0.75;
      b.pose(p); b.a.pos.y += 9;
      yield* b.bond(p, 0.3, 0);
    } finally { b.sim.removeStatus(b.a, 'boss_absent'); b.pose(b.a.pos); }
    b.anim('frappe_sol', 0.8);
  }
  yield 1.8;
}
const chute: Meca = b => plongeon(b, 1);
const veuvage: Meca = b => plongeon(b, 3);
const ponte: Meca = function* (b) {
  b.anim('invoque', 1.4); b.dit('Des œufs ! Écrasez-les avant l’éclosion.'); yield 1;
  const y = b.hasard(0, TAU), n = b.phase ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const o = b.appelle('tissombre_oeuf', b.point(y + i * TAU / n, 0.6));
    b.fil((function* () {
      for (let t = 0; t < 9; t += b.dt) { if (!b.enVie(o.id)) { b.reussite(10); return; } yield 0; }
      const p = { ...o.pos }; b.retire(o.id);
      for (let k = b.compte('araignee_petite'); k < 4; k += 2) b.appelle('araignee_petite', b.devant(1, k, p));
    })(), true);
  }
  yield 0.6;
};
const fil: Meca = function* (b) {
  yield* b.tourne(0.4);
  b.anim('jette', 0.9); b.zone({ f: cone(b.R, 24), d: 0.9, e: 'nature' }); yield 0.9;
  if (Math.abs(Math.sin(cap(b.a.pos, b.p.pos) - b.a.yaw)) > 0.24 || b.sim.isInvulnerable(b.p)) { b.reussite(10); yield 1.4; return; }
  b.dit('Un fil vous tire vers Tissombre : fuyez pour le rompre !'); b.anim('canalise', 4);
  if (yield* b.lien({ dur: 4, loin: Math.min(13, b.R * 0.75), v: 2.4, e: 'nature', vfx: 'fil' })) { b.dit('Le fil casse !', 'succes'); yield* b.sonne(2.8, 26); return; }
  b.sim.addStatus(b.a, b.p, 'etourdi', { dur: 0.8 });
  yield* b.frappe({ anim: 'morsure', f: cone(6, 120), d: 1, c: 4.4, e: 'nature', portee: 2.5, plus: [{ t: 'statut', id: 'poison', stacks: 2 }], repos: 1 });
};
const venin: Meca = function* (b) {
  for (let v = 0; v < 3; v++) {
    yield* b.tourne(0.25); b.anim('souffle', 0.8);
    b.zone({ f: cone(6, 70), d: 0.7, c: 1.6, e: 'nature', vfx: 'venin' }); yield 0.7;
    for (let i = -3; i <= 3; i++) if ((i + v) % 2) b.tire({ yaw: b.a.yaw + i * 0.2, p: b.devant(4.5, b.a.yaw + i * 0.2), v: 10, r: 0.5, portee: b.R * 1.5, c: 1.5, e: 'nature', vfx: 'venin', plus: [{ t: 'statut', id: 'poison' }] });
  }
  yield 1.1;
};
/** La toile se resserre : le centre, puis la couronne, puis le centre… */
const rosace: Meca = function* (b) {
  yield* b.rejoint(b.centre); b.anim('canalise', 4.6); b.dit('La rosace vibre : dedans, dehors, dedans !');
  const p = b.centre, m = b.R * 0.45;
  for (let i = 0; i < 4; i++) { b.zone({ f: i % 2 ? anneau(m, b.R + 2) : cercle(m), p, d: 1.5, c: 3, e: 'nature', vfx: 'toile_vibre', gain: 5 }); yield 1.25; }
  yield 1.8;
};

export const tissombre: Fiche = {
  portee: 3,
  phases: [
    { at: 1, pause: 1.2, suite: [crochets, toiles, chute, crochets, fil, venin] },
    { at: 0.68, texte: 'Le ventre de Tissombre se fend : la ponte commence.', entree: ponte, pause: 1, suite: [crochets, fil, venin, toiles, chute, ponte], heroique: veuvage },
    { at: 0.36, texte: 'Toute la salle devient sa toile.', entree: rosace, pause: 0.8, suite: [crochets, toiles, fil, rosace, venin, ponte, chute], heroique: veuvage },
  ],
};
