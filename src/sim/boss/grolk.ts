// Grolk le Contremaître (niv. 3) : apprend à esquiver. Signature : le faire charger dans le mur, ou dans ses propres barils.
import type { Combat, Fiche, Meca, Suite } from './combat';
import { cercle, cone, dist, ligne } from './combat';

const pioche: Meca = function* (b) {
  yield* b.frappe({ anim: 'attaque1', f: cone(5.5, 100), d: 0.9, c: 2, repos: 0.3 });
  yield* b.frappe({ anim: 'attaque2', f: cone(5.5, 100), d: 0.75, c: 2, repos: 0.7 });
};
const masse: Meca = function* (b) {
  yield* b.frappe({ anim: 'frappe_sol', f: cercle(4.8), avant: 2.8, d: 1.4, c: 3.6, e: 'physique', gain: 5, vfx: 'impact_roche', repos: 2.2 });   // la pioche reste plantée
};

/** Baril : explose au bout de sa mèche, quand on le frappe, ou quand Grolk le percute. */
function baril(b: Combat, ou: { x: number; y: number; z: number }): Suite {
  return (function* () {
    b.zone({ f: cercle(1.8), p: ou, d: 1, c: 1.5, vfx: 'caisse' });
    yield 1;
    const o = b.appelle('grolk_baril', ou); let t = 7;
    while (b.enVie(o.id) && (t -= b.dt) > 0) { if (dist(b.a.pos, ou) < b.a.radius + 1.3) t = 0; yield 0; }
    b.retire(o.id);
    const vite = t <= 0 && dist(b.a.pos, ou) < b.a.radius + 1.6;
    b.zone({ f: cercle(4.2), p: ou, d: vite ? 1 : 1.1, c: 3, e: 'feu', vfx: 'explosion', fait: () => {
      if (dist(b.a.pos, ou) > 4.2 + b.a.radius) return;
      b.sim.apply(b.p, b.a, [{ t: 'degats', coef: 2.5, school: 'feu', noCrit: true }]);
      b.reussite(22); b.dit('Grolk a sauté avec ses barils !', 'succes');
    } });
  })();
}
const barils: Meca = function* (b) {
  b.anim('jette', 1.2);
  const n = b.phase ? 4 : 3, y0 = b.hasard(0, 6.28);
  for (let i = 0; i < n; i++) b.fil(baril(b, b.point(y0 + i * 6.28 / n, b.hasard(0.35, 0.65))), true);
  yield 1.4;
};

function* uneCharge(b: Combat, annonce: number): Suite<'mur' | 'touche' | 'libre' | 'stop'> {
  yield* b.tourne(0.35);
  const yaw = b.a.yaw, len = b.bord(b.a.pos, yaw) + 1;
  b.anim('charge', annonce + len / 17); b.zone({ f: ligne(len, 3.4), yaw, d: annonce });
  yield annonce;
  return yield* b.fonce({ yaw, len, v: 17, c: 3.2, plus: [{ t: 'repousse', force: 9 }] });
}
const charge: Meca = function* (b) {
  const r = yield* uneCharge(b, 1.15);
  if (r === 'mur') { b.dit('Grolk s’assomme contre la paroi !', 'succes'); yield* b.sonne(3, 24); } else yield 1.2;
};
const troisCharges: Meca = function* (b) {
  b.dit('« Heures supplémentaires ! »');
  yield* uneCharge(b, 1.15); yield* uneCharge(b, 0.85);
  if ((yield* uneCharge(b, 0.75)) === 'mur') yield* b.sonne(3.5, 34); else yield 1.5;
};
const equipe: Meca = function* (b) {
  yield* b.sortilege('grolk_appel', function* () {
    for (let i = 0; i < (b.phase ? 3 : 2); i++) b.appelle('puglin_mineur', b.point(b.hasard(0, 6.28), 0.85));
    yield 0.8;
  }, 18);
};
const eboulement: Meca = function* (b) {
  yield* b.tourne(0.3);
  b.anim('frappe_sol', 1.6); b.dit('La voûte cède !'); yield 0.6;
  b.fil((function* () {
    for (let v = 0; v < 4; v++) {
      b.zone({ f: cercle(2.8), p: { ...b.p.pos }, d: 1.3, c: 2.6, vfx: 'rocher', gain: 3 });
      for (let i = 0; i < 3; i++) b.zone({ f: cercle(2.8), p: b.point(b.hasard(0, 6.28), b.hasard(0.15, 0.95)), d: 1.3, c: 2.6, vfx: 'rocher' });
      yield 1.25;
    }
  })());
  yield 1.4;
};

export const grolk: Fiche = {
  portee: 3,
  phases: [
    { at: 1, pause: 1.3, suite: [pioche, masse, charge, pioche, barils, charge, equipe], heroique: troisCharges },
    { at: 0.5, texte: '« Vous me coûtez une journée de cuivre ! Je fais tout sauter ! »', entree: eboulement, pause: 0.7, suite: [pioche, charge, barils, masse, eboulement, charge, equipe], heroique: troisCharges },
  ],
};
