// Goulbrak (niv. 12) : se bat avec l'arène. Signature : ouvrir les vannes pour assécher la salle et le durcir.
import type { Fiche, Meca } from './combat';
import { cercle, cone, dist, ligne, TAU } from './combat';

const flaque = (b: Parameters<Meca>[0], p: { x: number; y: number; z: number }, r = 2.8) =>
  b.zone({ f: cercle(r), p, d: 1, dur: 16, tick: 0.5, c: 0.25, e: 'nature', plus: [{ t: 'statut', id: 'engluer', dur: 0.7 }], vfx: 'vase' });
const poing: Meca = function* (b) {
  yield* b.frappe({ anim: 'attaque1', f: cone(6, 100), d: 0.95, c: 2.4, repos: 0.2 });
  yield* b.frappe({ anim: 'frappe_sol', f: cercle(4.5), avant: 3.2, d: 1.2, c: 3.2, repos: 0, vfx: 'eclaboussure' });
  flaque(b, b.devant(3.2)); yield 1.3;
};
const engloutir: Meca = function* (b) {
  yield* b.tourne(0.3); b.anim('souffle', 3.2); b.dit('Goulbrak aspire tout : fuyez vers le bord !');
  b.zone({ f: cercle(7.5), d: 3, c: 4.8, e: 'nature', vfx: 'gueule', gain: 14 });
  for (let t = 0; t < 2.9; t += b.dt) { b.entraine(b.a.pos, 3.6); yield 0; }
  yield 2.2;
};
/** Il s'effondre en gelées qui rampent vers le centre : chacune qui revient le soigne. */
const division: Meca = function* (b) {
  yield* b.rejoint(b.centre); b.dit('Goulbrak se divise ! Aucune gelée ne doit revenir au centre.');
  b.statut('boss_absent', 14); b.anim('mort', 1);
  const y = b.hasard(0, TAU), n = 4, ids: number[] = [];
  try {
    for (let i = 0; i < n; i++) ids.push(b.appelle('goulbrak_gelee', b.point(y + i * TAU / n, 0.85)).id);
    let reste = [...ids];
    for (let t = 0; t < 13 && reste.length; t += b.dt) {
      reste = reste.filter(id => {
        if (!b.enVie(id)) { b.reussite(9); return false; }
        const m = b.sim.actors.get(id)!, d = dist(m.pos, b.centre);
        if (d < 1.6) { b.sim.remove(id); b.a.hp = Math.min(b.a.maxHp, b.a.hp + b.a.maxHp * 0.03); b.dit('Une gelée est revenue : Goulbrak se reforme !'); return false; }
        const v = 1.7 * m.speedMul; b.sim.move(m, (b.centre.x - m.pos.x) / d * v, (b.centre.z - m.pos.z) / d * v, b.dt); m.yaw = Math.atan2(b.centre.x - m.pos.x, b.centre.z - m.pos.z);
        return true;
      });
      yield 0;
    }
  } finally { for (const id of ids) b.retire(id); b.sim.removeStatus(b.a, 'boss_absent'); }
  b.anim('apparait', 1.2); b.zone({ f: cercle(5), d: 1.2, c: 2.5, vfx: 'eclaboussure' }); yield 1.8;
};
const geysers: Meca = function* (b) {
  b.anim('frappe_sol', 1); yield 0.5;
  b.fil((function* () { for (let i = 0; i < 6; i++) { b.zone({ f: cercle(2.4), p: { ...b.p.pos }, d: 1.05, c: 2.5, e: 'nature', vfx: 'geyser', gain: 2 }); yield 0.7; } })());
  yield* b.rode(3.4); yield 1;
};
/** Trois murs d'eau traversent la salle ; chacun laisse une brèche ailleurs. */
const maree: Meca = function* (b) {
  b.anim('invoque', 1.4); b.dit('La marée monte : passez par la brèche !');
  const yaw = b.hasard(0, TAU), n = 7, w = b.R * 2 / n, lat = yaw + Math.PI / 2, dep = b.point(yaw + Math.PI, 1);
  for (let v = 0; v < 3; v++) {
    const ici = ((b.p.pos.x - dep.x) * Math.sin(lat) + (b.p.pos.z - dep.z) * Math.cos(lat)) / w + (n - 1) / 2, trou = Math.max(1, Math.min(n - 2, Math.round(ici + b.sim.pick([-1.4, 1.4]))));   // une brèche voisine : il faut bouger, jamais l'impossible
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * w, p = b.sol(dep.x + Math.sin(lat) * o, dep.z + Math.cos(lat) * o);
      b.zone({ f: ligne(b.R * 2, w), p, yaw, d: 1.9, k: i === trou ? 'refuge' : 'esquive', c: i === trou ? 0 : 3.2, e: 'nature', vfx: 'vague', gain: i === (trou + 3) % n ? 5 : 0 });
    }
    yield 2.1;
  }
  yield 1.4;
};
const vannes: Meca = function* (b) {
  b.anim('rugit', 1.4); b.dit('Les vannes rouillées cèdent : tenez-vous dans l’eau claire pour les ouvrir !', 'info');
  const y = b.hasard(0, TAU); let ouvertes = 0;
  for (let i = 0; i < 2; i++) b.station({ p: b.point(y + i * Math.PI, 0.72), r: 2.4, dur: 13, tient: 1.4, vfx: 'vanne', e: 'givre', fait: () => {
    if (++ouvertes < 2) { b.dit('Première vanne ouverte.', 'info'); return; }
    b.dit('La salle se vide : la vase durcit et craquelle !', 'succes');
    b.reussite(38); b.statut('boss_fissure', 9); b.anim('touche', 1.2);
  } });
  yield 0.8;
};
const bulles: Meca = function* (b) {
  b.anim('souffle', 1.2); b.zone({ f: cercle(3.5), d: 1, c: 2, e: 'nature' }); yield 1;
  for (let i = 0; i < 5; i++) b.tire({ yaw: b.a.yaw + (i - 2) * 0.6, v: 4.2, r: 0.9, portee: 34, c: 2.4, e: 'nature', guide: 1.4, vfx: 'bulle', explose: cercle(2) });
  yield 1.5;
};

export const goulbrak: Fiche = {
  portee: 3.6,
  phases: [
    { at: 1, pause: 1.1, suite: [poing, engloutir, geysers, poing, vannes, maree], heroique: bulles },
    { at: 0.66, texte: 'La vase bouillonne et se fend en morceaux vivants.', entree: division, pause: 0.95, suite: [maree, poing, vannes, engloutir, geysers, poing], heroique: bulles },
    { at: 0.33, texte: 'Les galeries débordent.', entree: division, pause: 0.5, suite: [geysers, maree, engloutir, vannes, poing, geysers], heroique: bulles },
  ],
};
