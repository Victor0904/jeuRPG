// Ignaroth (niv. 30) : tout ce que les autres ont appris, plus le vol. Signature : l'abattre au harpon pendant ses passages.
import type { Combat, Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, ecart, ligne, TAU } from './combat';

const braise = (b: Combat, p: { x: number; y: number; z: number }, r: number, dur: number) => { (b.a.ai.braises ??= []).push(b.zone({ f: cercle(r), p, d: 1, dur, tick: 0.5, c: 0.6, e: 'feu', vfx: 'feu_sol' })); };
/** héroïque : l'ombre du dragon repasse à angle droit */
const spectre = (b: Combat, yaw: number) => { if (b.heroique) { const o = b.dedans({ ...b.p.pos }), y = yaw + Math.PI / 2, de = b.sol(o.x - Math.sin(y) * b.bord(o, y + Math.PI), o.z - Math.cos(y) * b.bord(o, y + Math.PI)); b.zone({ f: ligne(b.R * 2, 5), p: de, yaw: y, d: 2, c: 3, e: 'ombre', vfx: 'dragon_ombre', gain: 3 }); } };

const griffes: Meca = function* (b) {
  let n = 0;
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(8, 110), d: 0.8, c: 2.4, k: 'parade', repos: 0 })) === 'pare') n++;
  if ((yield* b.frappe({ anim: 'attaque2', f: cone(8, 110), d: 0.7, c: 2.4, k: 'parade', repos: 0 })) === 'pare') n++;
  yield* b.frappe({ anim: 'morsure', f: cone(9, 60), d: 0.9, c: 3.6, repos: n === 2 ? 0 : 1, gain: 3 });
  if (n === 2) yield* b.sonne(2.2, 14);
};
const queue: Meca = function* (b) {
  b.anim('queue', 1.4); b.zone({ f: cone(11, 190), yaw: b.a.yaw + Math.PI, d: 1.05, c: 3, plus: [{ t: 'repousse', force: 10 }], gain: 3 }); yield 1.1;
  b.anim('balayage', 1.3); b.zone({ f: cone(11, 190), yaw: b.a.yaw, d: 0.95, c: 3, plus: [{ t: 'repousse', force: 10 }], gain: 3 }); yield 2.3;
};
const souffle: Meca = function* (b) {
  yield* b.tourne(0.6); b.anim('souffle', 4); const s = b.sim.chance(0.5) ? 1 : -1, y = b.a.yaw - s * 0.9;
  b.a.yaw = y; b.zone({ f: cone(b.R * 1.3, 50), yaw: y, d: 1.5, c: 3, e: 'feu', vfx: 'souffle_feu' }); yield 1.1;
  for (let i = 1; i < 5; i++) { b.zone({ f: cone(b.R * 1.3, 50), yaw: y + s * i * 0.48, d: 1, c: 3, e: 'feu', vfx: 'souffle_feu', gain: i === 2 ? 5 : 0 }); if (i % 2) braise(b, b.devant(b.hasard(5, 12), y + s * i * 0.48), 2.6, 9); yield 0.5; b.a.yaw = y + s * i * 0.48; }
  yield 2.2;
};
const meteores: Meca = function* (b) {
  b.anim('rugit', 1.4); b.dit('Le ciel tombe !'); yield 0.5;
  b.fil((function* () { for (let v = 0; v < 5; v++) { b.zone({ f: cercle(3.2), p: { ...b.p.pos }, d: 1.25, c: 3, e: 'feu', vfx: 'meteore', gain: 2 }); for (let i = 0; i < 3; i++) b.zone({ f: cercle(3.2), p: b.point(b.hasard(0, TAU), b.hasard(0.1, 0.95)), d: 1.25, c: 3, e: 'feu', vfx: 'meteore' }); yield 0.95; } })());
  yield* b.rode(4.4); yield 0.8;
};

/** place le dragon à l'altitude h ; à rappeler à chaque pas de vol */
const plane = (b: Combat, x: number, z: number, h: number, yaw: number) => { const a = b.a; a.pos.x = x; a.pos.z = z; a.pos.y = b.sim.space.heightAt(x, z) + h; a.vel.y = 0; a.yaw = yaw; a.onGround = false; a.loco = 'dragon_vol'; a.ai.vol = h; };
function* monte(b: Combat) { const { x, z } = b.a.pos, y = b.a.yaw; b.anim('rugit', 1); for (let t = 0; t < 1.3; t += b.dt) { plane(b, x, z, 9 * t / 1.3, y); yield 0; } }
function* seposer(b: Combat, p: { x: number; y: number; z: number }) {
  const { x, z } = b.a.pos, h = b.a.ai.vol as number;
  for (let t = 0; t < 1; t += b.dt) { plane(b, x + (p.x - x) * t, z + (p.z - z) * t, h * (1 - t * t), b.a.yaw); yield 0; }
}
function auSol(b: Combat) { b.pose(b.a.pos); b.a.onGround = true; b.a.loco = 'repos'; b.a.ai.vol = 0; }
/** Quatre passages de feu, trois harpons : chacun touché approche la chute. */
const envol: Meca = function* (b) {
  b.dit('Ignaroth s’envole ! Tenez les harpons pour l’abattre !'); let plante = 0;
  const y0 = b.hasard(0, TAU), n = b.phase === 3 ? 5 : 4;
  try {
    yield* monte(b);
    for (let i = 0; i < 3; i++) b.station({ p: b.point(y0 + i * TAU / 3, 0.7), r: 2.2, dur: 17, tient: 1.1, vfx: 'harpon', fait: () => {
      plante++; b.reussite(9); b.dit(plante < 3 ? `Harpon planté (${plante} sur 3).` : 'Le troisième harpon : il décroche !', 'succes');
      b.sim.emit({ t: 'eclair', from: b.point(y0 + i * TAU / 3, 0.7), to: { ...b.a.pos }, school: 'physique', vfx: 'harpon' });
      b.sim.apply(b.p, b.a, [{ t: 'degats', coef: 6, school: 'physique', noCrit: true }]);
    } });
    for (let v = 0; v < n && plante < 3; v++) {
      const yaw = b.hasard(0, TAU), o = b.dedans({ ...b.p.pos }, 2), de = b.bord(o, yaw + Math.PI), x = o.x - Math.sin(yaw) * de, z = o.z - Math.cos(yaw) * de, len = de + b.bord(o, yaw);
      b.zone({ f: ligne(len, 6.5), p: b.sol(x, z), yaw, d: 1.9, c: 3.5, e: 'feu', vfx: 'passage_feu', gain: 5 }); spectre(b, yaw);
      const { x: x0, z: z0 } = b.a.pos, xs = x - Math.sin(yaw) * 12, zs = z - Math.cos(yaw) * 12;
      for (let t = 0; t < 1.3; t += b.dt) { const k = t / 1.3; plane(b, x0 + (xs - x0) * k, z0 + (zs - z0) * k, 9, cap({ x: x0, y: 0, z: z0 }, { x: xs, y: 0, z: zs })); yield 0; }
      for (let t = 0; t < 1.3; t += b.dt) { const s = (len + 20) * t / 1.3; plane(b, xs + Math.sin(yaw) * s, zs + Math.cos(yaw) * s, 6, yaw); if (plante >= 3) break; yield 0; }
      for (let k = 0; k < 3; k++) braise(b, b.dedans(b.sol(x + Math.sin(yaw) * len * (0.2 + k * 0.3), z + Math.cos(yaw) * len * (0.2 + k * 0.3))), 2, 4.5);
    }
    const p = plante >= 3 ? b.centre : b.dedans({ ...b.p.pos }, 4);
    b.zone({ f: cercle(plante >= 3 ? 5 : 7), p, d: 1.3, c: 4, e: 'feu', vfx: 'impact_lave', gain: 3 }); yield 0.3; yield* seposer(b, p);
  } finally { auSol(b); }
  if (plante >= 3) { b.dit('Le dragon est à terre !', 'succes'); yield* b.sonne(6, 30); } else yield 1.6;
};
const couvee: Meca = function* (b) {
  b.anim('cri', 1.2); b.dit('La couvée répond à l’appel.'); yield 0.7;
  const y = b.hasard(0, TAU); for (let i = 0; i < 3; i++) b.appelle('salamandre_lave', b.point(y + i * TAU / 3, 0.85), { name: 'Dragonnet' }); yield 0.5;
};
/** Des piliers d'obsidienne tombent, puis la nova : seul leur flanc protège. */
const nova: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2.5); const y = b.hasard(0, TAU), n = b.phase === 3 ? 2 : 3, ids: number[] = [];
  b.dit('Des piliers d’obsidienne ! Abritez-vous derrière !'); b.anim('rugit', 1.4);
  for (const z of (b.a.ai.braises ?? []).splice(0)) b.sim.cancelZone(z);                                         // leur chute souffle les braises au sol
  const ps = Array.from({ length: n }, (_, i) => b.point(y + i * TAU / n, 0.52)); for (const p of ps) b.zone({ f: cercle(2.6), p, d: 1.2, c: 3, vfx: 'rocher' });
  yield 1.25; for (const p of ps) ids.push(b.appelle('ignaroth_pilier', p, { neutre: true }).id);
  yield* b.cataclysme({ refuges: ps.map(p => b.devant(2.9, cap(b.a.pos, p), p)), r: 2.1, d: 3.8, c: 5, e: 'feu', gain: 18, anim: 'charge', vfx: 'nova_obsidienne' });
  for (const id of ids) b.retire(id);
  yield 2.2;
};
const ailes: Meca = function* (b) {
  b.anim('balayage', 1.8); b.dit('Il bat des ailes : accrochez-vous !');
  b.zone({ f: anneau(b.R * 0.72, b.R + 4), p: b.centre, d: 1.4, dur: 3, tick: 0.5, c: 1, e: 'feu', vfx: 'bord_brulant', gain: 6 });
  for (let t = 0; t < 3.8; t += b.dt) { b.entraine(b.a.pos, -4.2); if (t > 1 && Math.floor(t / 0.8) !== Math.floor((t - b.dt) / 0.8)) for (let i = -2; i <= 2; i++) b.tire({ yaw: cap(b.a.pos, b.p.pos) + i * 0.32, v: 10, r: 0.7, portee: b.R * 1.7, c: 2.2, e: 'feu', vfx: 'boule_feu' }); yield 0; }
  yield 1.8;
};
const spirale: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2); b.anim('souffle', 5); b.zone({ f: cercle(5), d: 1.1, c: 3, e: 'feu', vfx: 'impact_lave' }); yield 1.1;
  const s = b.sim.chance(0.5) ? 1 : -1; let y = b.a.yaw;
  for (let i = 0; i < 26; i++) { for (let k = 0; k < 4; k++) b.tire({ yaw: y + k * TAU / 4, v: 8, r: 0.6, portee: b.R * 1.6, c: 2.4, e: 'feu', vfx: 'boule_feu' }); y += s * 0.19; yield 0.17; }
  yield 1.4;
};
/** Phase finale : le bord du trône brûle pour de bon. */
const apocalypse: Meca = function* (b) {
  b.dit('Le trône s’embrase : l’arène rétrécit !');
  b.zone({ f: anneau(b.R * 0.8, b.R + 6), p: b.centre, d: 3, dur: 600, tick: 0.5, c: 0.8, e: 'feu', vfx: 'bord_brulant' });
  yield* spirale(b);
};
const verbe: Meca = function* (b) {
  yield* b.sortilege('ignaroth_verbe', function* () {
    b.dit('Le Verbe de cendre résonne…'); b.statut('boss_rage', 20);
    for (let i = 0; i < 3; i++) { b.zone({ f: i % 2 ? anneau(7, b.R * 2) : cercle(7), d: 1.4, c: 4, e: 'feu', vfx: 'onde_feu' }); yield 1.45; }
  }, 26);
};
const reaction: Meca = function* (b) { if (Math.abs(ecart(cap(b.a.pos, b.p.pos), b.a.yaw)) > 1.6 && b.hauteDist() < 11) yield* queue(b); else yield* griffes(b); };

export const ignaroth: Fiche = {
  portee: 5.5,
  phases: [
    { at: 1, pause: 0.85, suite: [griffes, souffle, queue, meteores, reaction, verbe] },
    { at: 0.76, texte: '« Lève les yeux, petite flamme. »', entree: envol, pause: 0.75, suite: [reaction, souffle, nova, griffes, couvee, ailes, verbe, envol] },
    { at: 0.5, texte: '« Mes enfants auront ton nom pour jouet. »', entree: couvee, pause: 0.65, suite: [spirale, griffes, nova, reaction, meteores, envol, souffle, verbe, ailes] },
    { at: 0.24, texte: '« QUE TOUT REDEVIENNE BRAISE. »', entree: apocalypse, pause: 0.35, suite: [griffes, nova, souffle, verbe, reaction, meteores, envol, spirale] },
  ],
};
