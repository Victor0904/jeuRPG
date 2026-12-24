// Kharzul (niv. 17) : le soleil en marche. Signature : se cacher derrière les obélisques, qui se brisent un à un.
import type { Combat, Fiche, Meca } from './combat';
import { cap, cercle, cone, dist, ligne, anneau, TAU } from './combat';

const obelisques = (b: Combat) => [...b.sim.actors.values()].filter(m => m.defId === 'kharzul_obelisque' && !m.dead);
const dresse: Meca = function* (b) {
  b.anim('frappe_sol', 1.4); b.dit('Des obélisques jaillissent du sol.', 'info');
  const y = b.hasard(0, TAU), manque = 3 - obelisques(b).length;
  const ps = Array.from({ length: manque }, (_, i) => b.point(y + i * TAU / Math.max(1, manque), 0.55));
  for (const p of ps) b.zone({ f: cercle(2), p, d: 1.2, c: 2.4, vfx: 'impact_roche' });
  yield 1.25; for (const p of ps) b.appelle('kharzul_obelisque', p, { neutre: true }); yield 0.4;
};
const zenith: Meca = function* (b) {
  yield* b.approche(); const p = b.devant(3); b.anim('frappe_sol', 1.6);
  b.zone({ f: cercle(4.6), p, d: 1.15, c: 3.2, e: 'feu', vfx: 'impact_soleil', gain: 3 }); yield 0.75;
  b.zone({ f: anneau(4.6, 9), p, d: 1.2, c: 2.8, e: 'feu', vfx: 'onde_soleil', gain: 3 }); yield 2.4;
};
const poings: Meca = function* (b) {
  const r1 = yield* b.frappe({ anim: 'attaque1', f: cone(5.8, 110), d: 0.85, c: 2.4, k: 'parade', repos: 0.05 });
  const r2 = yield* b.frappe({ anim: 'attaque2', f: cone(5.8, 110), d: 0.75, c: 2.4, k: 'parade', repos: 0.6 });
  if (r1 === 'pare' && r2 === 'pare') yield* b.sonne(2, 12);
};
/** Le rayon balaie l'arène à vitesse constante : courir avec lui, le traverser d'une roulade, ou s'abriter derrière un obélisque. */
const rayon: Meca = function* (b) {
  yield* b.tourne(0.4); const s = b.sim.chance(0.5) ? 1 : -1, double = b.phase === 2; let y = b.a.yaw - s * 1.2, touche = 0;
  b.anim('canalise', 6); b.dit(double ? 'Deux rayons balaient l’arène !' : 'Un rayon balaie l’arène !');
  for (const k of double ? [0, Math.PI] : [0]) b.zone({ f: ligne(b.R * 2, 1.8), yaw: y + k, d: 1.3, e: 'feu', vfx: 'rayon' });
  yield 1.3;
  for (let t = 0, n = 0; t < 4.6; t += b.dt) {
    y += s * 0.62 * b.dt; b.a.yaw = y;
    for (const k of double ? [0, Math.PI] : [0]) {
      const yk = y + k, fin = b.devant(b.R * 2, yk);
      if (t >= n) b.sim.emit({ t: 'eclair', from: { ...b.a.pos, y: b.a.pos.y + 2.4 }, to: { ...fin, y: fin.y + 0.6 }, school: 'feu', vfx: 'rayon' });
      const d = dist(b.a.pos, b.p.pos), e = Math.abs(Math.sin(cap(b.a.pos, b.p.pos) - yk)) * d;
      const cache = obelisques(b).some(o => { const od = dist(b.a.pos, o.pos); return od < d && Math.abs(Math.sin(cap(b.a.pos, o.pos) - cap(b.a.pos, b.p.pos))) * od < o.radius + 0.3 && Math.cos(cap(b.a.pos, o.pos) - cap(b.a.pos, b.p.pos)) > 0; });
      if (touche <= 0 && !cache && e < 1 && d > 1 && Math.cos(cap(b.a.pos, b.p.pos) - yk) > 0) { b.sim.apply(b.a, b.p, [{ t: 'degats', coef: 2.4, school: 'feu' }, { t: 'statut', id: 'brulure' }], { dodgeable: true }); touche = 1.2; }
    }
    if (t >= n) n += 0.1; touche -= b.dt; yield 0;
  }
  yield 1.6;
};
/** Jugement du soleil : seul l'ombre d'un obélisque protège, et l'obélisque éclate. */
const jugement: Meca = function* (b) {
  if (!obelisques(b).length) yield* dresse(b);
  yield* b.rejoint(b.centre, 9, 2.5); b.dit('Le Jugement du soleil ! À l’ombre d’un obélisque !');
  const os = obelisques(b), refuges = os.map(o => b.devant(o.radius + 1.7, cap(b.a.pos, o.pos), o.pos));
  yield* b.cataclysme({ refuges, r: 2, d: 3.8, c: 5.2, e: 'feu', gain: 18, anim: 'charge', vfx: 'jugement_soleil' });
  const o = os.sort((u, v) => dist(u.pos, b.p.pos) - dist(v.pos, b.p.pos))[0];
  if (o) { const p = { ...o.pos }; b.retire(o.id); b.zone({ f: cercle(3.2), p, d: 1, c: 2.4, vfx: 'rocher' }); }
  yield 2.2;
};
const eclats: Meca = function* (b) {
  for (let i = 0; i < (b.phase ? 3 : 2); i++) { yield* b.couronne({ n: 26, trou: 0.85, v: 8.5, c: 2.2, e: 'feu', vfx: 'eclat_gres', vers: cap(b.a.pos, b.p.pos) + b.hasard(-1.2, 1.2), d: i ? 1 : 1.2 }); yield 0.35; }
  yield 1.4;
};
const astre: Meca = function* (b) {
  b.anim('invoque', 1.3); b.dit('Un petit soleil se lève. Il vous a vu.'); const p = b.devant(5);
  b.zone({ f: cercle(2.6), p, d: 1.2, c: 2.6, e: 'feu', vfx: 'soleil' }); yield 1.2;
  b.tire({ p, yaw: cap(p, b.p.pos), v: 3.9, r: 1.9, portee: 26, guide: 1.6, perce: 99, c: 3, e: 'feu', vfx: 'soleil', plus: [{ t: 'statut', id: 'brulure' }] });
  yield 0.6;
};
/** Il se gorge de chaleur. L'attirer dans un puits d'ombre le fait craquer ; sinon il éclate. */
const puits: Meca = function* (b) {
  const p = b.point(cap(b.centre, b.a.pos) + b.hasard(1.8, 4.4), 0.6); let froid = false;
  b.dit('Kharzul surchauffe : attirez-le dans le puits d’ombre !', 'info'); b.anim('rugit', 1);
  const zid = b.zone({ f: cercle(3), p, d: 9, k: 'allie', e: 'ombre', vfx: 'puits_ombre' });
  yield 1;
  for (let t = 0; t < 8; t += b.dt) { if (b.sim.dist(b.a, b.p) > 1.2) b.marche(b.p.pos, b.def.speed * 1.15); if (dist(b.a.pos, p) < 3 + b.a.radius * 0.5) { froid = true; break; } yield 0; }
  b.sim.cancelZone(zid);
  if (froid) { b.dit('Le grès se fissure sous le froid !', 'succes'); yield* b.sonne(4.5, 34); return; }
  b.anim('cri', 1.5); b.zone({ f: cercle(9), d: 1.5, c: 4.4, e: 'feu', vfx: 'impact_soleil' }); yield 2.6;
};
/** Héroïque, l'inverse du Jugement : pendant l'éclipse, c'est l'ombre qui brûle. */
const eclipse: Meca = function* (b) {
  if (!obelisques(b).length) yield* dresse(b);
  b.anim('charge', 2.4); b.dit('Éclipse ! L’ombre brûle : loin des obélisques !');
  for (const o of obelisques(b)) b.zone({ f: cercle(b.R * 0.42), p: { ...o.pos }, d: 2.2, c: 4, e: 'ombre', vfx: 'eclipse', gain: 4 });
  b.zone({ f: cercle(5), d: 2.2, c: 4, e: 'ombre', vfx: 'eclipse' }); yield 3.6;
};

export const kharzul: Fiche = {
  portee: 3.8,
  phases: [
    { at: 1, entree: dresse, pause: 1.2, suite: [zenith, poings, rayon, jugement, eclats, puits], heroique: eclipse },
    { at: 0.66, texte: 'Les fissures de Kharzul s’illuminent.', entree: dresse, pause: 1, suite: [astre, poings, rayon, zenith, jugement, eclats, dresse, puits], heroique: eclipse },
    { at: 0.33, texte: 'Midi. L’ombre n’existe presque plus.', entree: jugement, pause: 0.75, suite: [rayon, zenith, astre, dresse, jugement, poings, eclats, puits], heroique: eclipse },
  ],
};
