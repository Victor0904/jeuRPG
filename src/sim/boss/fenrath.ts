// Fenrath (niv. 25) : la vitesse. Signature : lui voler ses rayons de lune.
import type { Combat, Fiche, Meca } from './combat';
import { cap, cercle, cone, ligne, TAU } from './combat';

const laceration: Meca = function* (b) {
  let n = 0;
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(5, 100), d: 0.7, c: 2, k: 'parade', repos: 0 })) === 'pare') n++;
  if ((yield* b.frappe({ anim: 'attaque2', f: cone(5, 100), d: 0.62, c: 2, k: 'parade', repos: 0 })) === 'pare') n++;
  yield* b.frappe({ anim: 'attaque3', f: cercle(5.5), d: 1, c: 2.9, plus: [{ t: 'statut', id: 'saignement', stacks: 2 }], gain: 4, repos: n === 2 ? 0 : 0.9 });
  if (n === 2) yield* b.sonne(2, 12);
};
const ombre = (b: Combat, p: { x: number; y: number; z: number }) => { if (b.heroique) b.zone({ f: cercle(3.6), p: b.devant(5, b.p.yaw, p), d: 1.25, c: 2.6, e: 'ombre', vfx: 'loup_ombre' }); };
const bonds: Meca = function* (b) {
  for (let i = 0; i < (b.phase === 2 ? 4 : 3); i++) {
    const to = b.dedans({ ...b.p.pos }, 1.5); b.anim('saut_attaque', 1);
    b.zone({ f: cercle(3.8), p: to, d: 1, c: 2.7, vfx: 'griffes_sol', gain: 3 }); ombre(b, to); yield 0.55; yield* b.bond(to, 0.45, 3); yield 0.12;
  }
  b.anim('touche', 1.2); yield 1.8;                                                                               // essoufflé
};
const hurlement: Meca = function* (b) {
  yield* b.sortilege('fenrath_hurlement', function* () {
    b.sim.addStatus(b.a, b.p, 'peur', { dur: 1.6 });
    for (let i = 0; i < 2; i++) b.appelle('loup_givre', b.point(b.a.yaw + 1.57 + i * Math.PI, 0.8)); yield 0.3;
  }, 20);
};
/** Il disparaît dans la neige et traverse la salle : trois passages, le dernier de face se pare. */
const traque: Meca = function* (b) {
  b.dit('Fenrath se fond dans la neige… écoutez-le tourner.'); b.anim('dash', 0.4); yield 0.3;
  b.statut('boss_absent', 12);
  try {
    let y = b.hasard(0, TAU); const n = b.phase === 2 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      y += b.hasard(1.4, 2.6); const de = b.point(y, 0.93), yaw = cap(de, b.p.pos), len = b.bord(de, yaw), dernier = i === n - 1;
      b.pose(de); b.a.yaw = yaw; yield i ? 0.3 : 0.9;
      if (dernier) b.sim.removeStatus(b.a, 'boss_absent');
      b.anim('charge', dernier ? 1.15 : 1); b.zone({ f: ligne(len, 3), p: de, yaw, d: dernier ? 1.05 : 1, c: dernier ? 4 : 2.8, k: dernier ? 'parade' : 'esquive', vfx: 'trace_griffes', gain: 3 });
      yield dernier ? 0.85 : 0.75;
      for (let s = 0; s < len; s += 34 * b.dt) { b.sim.move(b.a, Math.sin(yaw) * 34, Math.cos(yaw) * 34, b.dt); yield 0; }
    }
    if (b.sim.time - b.pareA < 1) { b.dit('Fenrath mord le fer !', 'succes'); yield* b.sonne(4, 34); return; }
  } finally { b.sim.removeStatus(b.a, 'boss_absent'); }
  yield 2;
};
/** Un rayon de lune descend : s'il l'atteint, il s'enrage. Occuper sa place le prive de la lune. */
const lune: Meca = function* (b) {
  const p = b.point(cap(b.centre, b.a.pos) + Math.PI + b.hasard(-0.6, 0.6), 0.6); let vole = false;
  b.anim('rugit', 1.2); b.dit('Un rayon de lune ! Prenez sa place avant lui !');
  b.station({ p, r: 2.8, dur: 4.6, tient: 0.9, vfx: 'rayon_lune', fait: () => { vole = true; } });
  yield 1.6;
  for (let t = 0; t < 2.9 && !vole; t += b.dt) { b.marche(p, b.def.speed * 0.8); yield 0; }
  if (vole) { b.dit('La lune vous éclaire. Fenrath recule, aveuglé.', 'succes'); yield* b.sonne(3.2, 32); return; }
  b.a.hp = Math.min(b.a.maxHp, b.a.hp + b.a.maxHp * 0.025); b.statut('boss_rage', 12); b.dit('Fenrath se gorge de lune !'); b.anim('rugit', 1.2);
  b.zone({ f: cercle(6), d: 1.1, c: 3, e: 'arcane', vfx: 'onde_lune' }); yield 1.7;
};
const meute: Meca = function* (b) {
  b.anim('cri', 1); b.dit('La meute spectrale traverse la salle !');
  for (let v = 0; v < 3; v++) {
    const yaw = b.hasard(0, TAU), lat = yaw + Math.PI / 2, o = b.point(yaw + Math.PI, 1), n = 6, trou = 1 + Math.floor(b.sim.rand() * (n - 2)), w = b.R * 2 / n;
    for (let i = 0; i < n; i++) if (i !== trou) {
      const k = (i - (n - 1) / 2) * w, p = b.sol(o.x + Math.sin(lat) * k, o.z + Math.cos(lat) * k);
      b.zone({ f: ligne(b.R * 2, 2.6), p, yaw, d: 1.35, c: 2.7, e: 'givre', vfx: 'loup_spectral', gain: i === (trou ? 0 : 1) ? 4 : 0 });
    }
    yield 1.5;
  }
  yield 1.4;
};
const saignee: Meca = function* (b) {
  yield* b.tourne(0.3); const yaw = b.a.yaw, len = Math.min(12, b.bord(b.a.pos, yaw)); b.anim('morsure', 1.4);
  b.zone({ f: ligne(len, 2.6), yaw, d: 1 }); yield 1;
  const r = yield* b.fonce({ yaw, len, v: 22, c: 3, plus: [{ t: 'statut', id: 'saignement', stacks: 3 }] });
  if (r === 'touche') { b.a.hp = Math.min(b.a.maxHp, b.a.hp + b.a.maxHp * 0.01); yield 0.4; } else { b.reussite(4); yield 1.4; }
};

export const fenrath: Fiche = {
  portee: 3,
  phases: [
    { at: 1, pause: 0.8, suite: [laceration, bonds, saignee, hurlement, laceration, traque] },
    { at: 0.7, texte: 'La lune perce le toit de la citadelle.', entree: lune, pause: 0.7, suite: [bonds, laceration, meute, saignee, lune, traque, hurlement] },
    { at: 0.35, texte: '« PLUS DE CHAÎNE. PLUS D’HOMME. »', entree: meute, pause: 0.35, suite: [laceration, saignee, bonds, lune, laceration, traque, meute, hurlement] },
  ],
};
