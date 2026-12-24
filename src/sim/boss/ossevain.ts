// Sire Ossevain (niv. 5) : apprend à parer. Signature : le Jugement du preux, un duel sur un seul coup.
import type { Combat, Fiche, Meca } from './combat';
import { cap, cercle, cone, dist, ligne, TAU } from './combat';

/** Héroïque : le double spectral d'Ossevain frappe à contretemps depuis le côté opposé. */
function fantome(b: Combat) {
  if (!b.heroique) return;
  b.fil((function* () {
    yield 0.5;
    const y = cap(b.a.pos, b.p.pos), p = b.devant(dist(b.a.pos, b.p.pos) + 5, y);
    b.zone({ f: ligne(11, 2.4), p, yaw: y + Math.PI, d: 1.1, c: 2.4, e: 'ombre', vfx: 'epee_spectrale', gain: 3 });
  })());
}
const taille: Meca = function* (b) {
  fantome(b);
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(5, 110), d: 0.9, c: 2.4, k: 'parade', repos: 0.5 })) === 'pare') { b.reussite(8); yield 0.6; }
};
const serment: Meca = function* (b) {
  let pares = 0;
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(5, 110), d: 0.9, c: 2, k: 'parade', repos: 0.05 })) === 'pare') pares++;
  if ((yield* b.frappe({ anim: 'attaque2', f: cone(5, 110), d: 0.7, c: 2, k: 'parade', repos: 0.05 })) === 'pare') pares++;
  yield* b.frappe({ anim: 'balayage', f: cercle(6), d: 1.1, c: 3.2, gain: 4, repos: pares === 2 ? 0 : 1 });
  if (pares === 2) { b.dit('Le serment est brisé !', 'succes'); yield* b.sonne(2.6, 14); }
};
const garde: Meca = function* (b) {
  yield* b.approche(4);
  b.statut('boss_garde', 4.2); b.anim('bloque', 4.2); b.dit('Garde d’os : contournez-le ou brisez-la d’un coup lourd.', 'info');
  const t0 = b.sim.time;
  for (let s = 0; s < 4; s += b.dt) {
    if (b.coup.at > t0 && b.coup.at > b.sim.time - 0.1 && (b.coup.lourd || b.coup.dos)) {
      b.sim.removeStatus(b.a, 'boss_garde'); b.dit('Garde brisée !', 'succes'); yield* b.sonne(2.4, 20); return;
    }
    b.a.yaw += Math.sign(Math.sin(cap(b.a.pos, b.p.pos) - b.a.yaw)) * 1.5 * b.dt;           // tourne lentement : on peut passer dans son dos
    yield 0;
  }
  yield* b.frappe({ anim: 'lourde', f: cone(7.5, 130), d: 0.9, c: 3.4, plus: [{ t: 'repousse', force: 8 }], surPlace: true, repos: 1.3 });
};
const croix: Meca = function* (b) {
  fantome(b);
  b.anim('frappe_sol', 1.4); const y = b.a.yaw, p = { ...b.a.pos };
  for (let i = 0; i < 4; i++) b.zone({ f: ligne(b.R * 1.4, 2.6), p, yaw: y + i * TAU / 4, d: 1.3, c: 3, e: 'ombre', vfx: 'flamme_noire' });
  yield 0.9;
  for (let i = 0; i < 4; i++) b.zone({ f: ligne(b.R * 1.4, 2.6), p, yaw: y + (i + 0.5) * TAU / 4, d: 1.3, c: 3, e: 'ombre', vfx: 'flamme_noire', gain: i ? 0 : 3 });
  yield 2.4;
};
const levee: Meca = function* (b) {
  yield* b.sortilege('ossevain_levee', function* () { for (let i = 0; i < 2; i++) b.appelle('squelette', b.point(b.a.yaw + 1.5 + i * 3.14, 0.6)); yield 0.6; }, 18);
};
const jugement: Meca = function* (b) {
  yield* b.approche(3.5);
  b.anim('cri', 1); b.dit('Ossevain salue, puis lève son épée à deux mains…'); yield 1;
  yield* b.tourne(0.4);
  const r = yield* b.frappe({ anim: 'lourde', f: cone(9, 80), d: 1.5, c: 5.5, k: 'parade', surPlace: true, repos: 0.2, vfx: 'jugement' });
  if (r === 'pare') { b.dit('Jugement retourné !', 'succes'); b.sim.slowmo(0.35, 0.35); yield* b.sonne(4, 34); } else yield r === 'rate' ? 1.8 : 0.9;
};
const glas: Meca = function* (b) {
  b.dit('Les chandelles s’éteignent : restez dans la lumière !');
  const n = b.a.hp / b.a.maxHp > 0.18 ? 3 : 2, y = b.hasard(0, TAU);
  yield* b.cataclysme({ refuges: Array.from({ length: n }, (_, i) => b.point(y + i * TAU / n, 0.55)), r: 2.8, d: 3.6, c: 5, e: 'ombre', gain: 16, anim: 'incante', vfx: 'glas' });
  yield 1.6;
};

export const ossevain: Fiche = {
  portee: 3.2,
  phases: [
    { at: 1, pause: 1.1, suite: [taille, taille, serment, garde, croix, taille, jugement] },
    { at: 0.65, texte: '« Debout, compagnie ! On nous attaque ! »', entree: levee, pause: 0.95, suite: [serment, croix, garde, taille, jugement, levee] },
    { at: 0.35, texte: '« Que sonne le dernier glas. »', entree: glas, pause: 0.6, suite: [serment, jugement, croix, glas, garde, taille] },
  ],
};
