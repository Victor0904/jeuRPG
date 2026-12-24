// Amenkhar (niv. 20) : énigmes et mémoire. Signature : retrouver le bon sarcophage, celui qui tremble.
import type { Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, ligne, TAU } from './combat';

const crosse: Meca = function* (b) {
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(6, 110), d: 0.8, c: 2.5, k: 'parade', repos: 0.05 })) === 'pare') b.reussite(6);
  yield* b.frappe({ anim: 'attaque2', f: cone(6, 200), d: 0.95, c: 2.6, repos: 0.05 });
  yield* b.frappe({ anim: 'balayage', f: anneau(3, 9), d: 1.1, c: 3, repos: 1, gain: 4 });                      // le fléau siffle au loin : se coller à lui
};
const bandelettes: Meca = function* (b) {
  b.anim('invoque', 1.5); const c = { ...b.p.pos }, y = b.hasard(0, TAU);
  for (let i = 0; i < 4; i++) { const de = b.point(y + i * TAU / 4, 1); b.zone({ f: ligne(b.R * 2.1, 1.8), p: de, yaw: cap(de, c), d: 1.35 + i * 0.3, c: 2.6, e: 'ombre', vfx: 'bandelette', plus: [{ t: 'statut', id: 'enracinement', dur: 1 }], gain: i ? 1 : 3 }); }
  yield 2.6; yield* b.frappe({ anim: 'lance_sort', f: cone(b.R, 30), d: 1, c: 3, e: 'sacre', surPlace: true, repos: 1.1, vfx: 'rayon_dore' });
};
const scarabees: Meca = function* (b) { b.anim('cri', 1.2); yield 0.7; const y = b.hasard(0, TAU); for (let i = 0; i < 4; i++) b.appelle('scarabee', b.point(y + i * TAU / 4, 0.9)); yield 0.6; };
/** Il se cache dans l'un des quatre sarcophages : le sien tremble (cercle bleu qui bat). */
const sarcophages: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2); b.dit('Quatre sarcophages… un seul tremble. Frappez le bon !');
  b.statut('boss_absent', 12); b.anim('dash', 0.4);
  const y = b.hasard(0, TAU), bon = Math.floor(b.sim.rand() * 4), ids: number[] = [];
  let trouve = false;
  try {
    for (let i = 0; i < 4; i++) ids.push(b.appelle('amenkhar_sarcophage', b.point(y + i * TAU / 4, 0.62)).id);
    const zid = b.zone({ f: cercle(2.6), p: b.point(y + bon * TAU / 4, 0.62), d: 9, k: 'allie', e: 'sacre', vfx: 'tremblement' });
    const ouverts = new Set<number>();
    for (let t = 0; t < 8.5 && !trouve; t += b.dt) {
      for (let i = 0; i < 4; i++) if (!b.enVie(ids[i]) && !ouverts.has(i)) { ouverts.add(i); if (i === bon) trouve = true; else b.appelle('momie', b.point(y + i * TAU / 4, 0.62)); }
      yield 0;
    }
    b.sim.cancelZone(zid);
  } finally { for (const id of ids) b.retire(id); b.sim.removeStatus(b.a, 'boss_absent'); }
  b.pose(b.point(y + bon * TAU / 4, 0.62)); b.anim('apparait', 0.8);
  if (trouve) { b.dit('Débusqué !', 'succes'); yield* b.sonne(4, 38); return; }
  b.a.hp = Math.min(b.a.maxHp, b.a.hp + b.a.maxHp * 0.05); b.dit('Amenkhar ressort, reposé.');
  yield* b.couronne({ n: 24, trou: 0.9, v: 9, c: 3, e: 'sacre', vfx: 'rayon_dore', vers: cap(b.a.pos, b.p.pos) + 0.8 }); yield 1;
};
/** Le sable avale la salle par les bords, puis par le milieu. */
const sablier: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2); b.anim('canalise', 5); b.dit('Le sablier se retourne : le bord s’enfonce !');
  const m = b.R * 0.55, sable = [{ t: 'statut' as const, id: 'engluer', dur: 0.7 }];
  b.zone({ f: anneau(m, b.R + 3), p: b.centre, d: 2, dur: 5, tick: 0.5, c: 0.75, plus: sable, vfx: 'sables' });
  yield 2.4; b.zone({ f: cercle(4.5), p: b.centre, d: 1.1, c: 3, vfx: 'impact_roche' });
  yield 3.6; b.dit('Et maintenant le milieu !'); b.anim('canalise', 4);
  b.zone({ f: cercle(m), p: b.centre, d: 2, dur: 4, tick: 0.5, c: 0.75, plus: sable, vfx: 'sables', gain: 10 });
  yield 3.2;
};
const malediction: Meca = function* (b) {
  yield* b.tourne(0.3); b.anim('lance_sort', 1.2); b.dit('Vous êtes maudit : purifiez-vous sur l’autel solaire !');
  yield 0.8; b.sim.addStatus(b.a, b.p, 'malediction_royale', { dur: 9 });
  b.station({ p: b.point(cap(b.centre, b.p.pos) + Math.PI + b.hasard(-0.7, 0.7), 0.7), r: 2.4, dur: 8.6, tient: 0.8, vfx: 'autel_solaire', fait: () => { b.sim.removeStatus(b.p, 'malediction_royale'); b.reussite(16); b.dit('Malédiction levée.', 'succes'); },
    rate: () => { b.sim.removeStatus(b.p, 'malediction_royale'); b.sim.apply(b.a, b.p, [{ t: 'degats', coef: 5, school: 'ombre' }], { dodgeable: false }); } });
  yield 0.6;
};
const tempete: Meca = function* (b) {
  b.anim('canalise', 4.8); b.zone({ f: cercle(3.6), d: 1, c: 2.2, vfx: 'sable' }); yield 1;
  let y = b.a.yaw;
  for (let i = 0; i < 24; i++) { for (let k = 0; k < 2; k++) { b.tire({ yaw: y + k * Math.PI, v: 8, r: 0.5, portee: b.R * 1.6, c: 2, e: 'sacre', vfx: 'sable' }); b.tire({ yaw: -y + k * Math.PI + 1.57, v: 6, r: 0.5, portee: b.R * 1.6, c: 2, e: 'sacre', vfx: 'sable' }); } y += 0.21; yield 0.18; }
  yield 1.6;
};
/** Dalles piégées en damier : les cases brûlantes alternent. */
function damier(tours: number, d: number): Meca {
  return function* (b) {
    b.anim('frappe_sol', 1.2); b.dit('Les dalles s’enfoncent : changez de case !');
    const n = 6, c = b.R * 2 / n;
    for (let t = 0; t < tours; t++) {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j + t) % 2 === 0) {
        const x = b.centre.x + (i - n / 2 + 0.5) * c, z = b.centre.z + (j - n / 2) * c;
        if (Math.hypot(x - b.centre.x, z + c / 2 - b.centre.z) < b.R + c * 0.4) b.zone({ f: ligne(c, c), p: b.sol(x, z), yaw: 0, d, c: 3, e: 'sacre', vfx: 'dalle' });
      }
      yield d + 0.1;
    }
    b.reussite(4); yield 1.2;
  };
}
const dalles = damier(3, 1.5), decret = damier(6, 1.1);

export const amenkhar: Fiche = {
  portee: 3.6,
  phases: [
    { at: 1, pause: 1.1, suite: [crosse, bandelettes, dalles, crosse, scarabees, malediction, tempete] },
    { at: 0.72, texte: '« Trouve-moi, pillard. »', entree: sarcophages, pause: 0.95, suite: [crosse, sablier, malediction, tempete, crosse, bandelettes, sarcophages], heroique: decret },
    { at: 0.36, texte: '« Ton temps coule plus vite que le mien. »', entree: sablier, pause: 0.7, suite: [malediction, dalles, crosse, tempete, sarcophages, bandelettes, scarabees, sablier], heroique: decret },
  ],
};
