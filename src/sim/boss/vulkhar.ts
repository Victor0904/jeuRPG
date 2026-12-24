// Vulkhar (niv. 27) : l'escrime. Signature : lui faire tremper sa lame brûlante dans un bassin pour la briser.
import type { Combat, Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, dist, ligne, TAU } from './combat';

const lave = (b: Combat, p: { x: number; y: number; z: number }, r = 2.6, dur = 12) => b.zone({ f: cercle(r), p, d: 1, dur, tick: 0.5, c: 0.6, e: 'feu', vfx: 'lave_sol' });
/** Quatre temps : parade, esquive, parade, puis l'enclume qui fissure le sol. */
const enclume: Meca = function* (b) {
  let n = 0;
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(5.8, 110), d: 0.75, c: 2.3, k: 'parade', repos: 0 })) === 'pare') n++;
  yield* b.frappe({ anim: 'balayage', f: cercle(5.2), d: 1, c: 2.6, e: 'feu', repos: 0 });
  if ((yield* b.frappe({ anim: 'attaque3', f: cone(5.8, 110), d: 0.7, c: 2.3, k: 'parade', repos: 0.1 })) === 'pare') n++;
  if (n === 2) { b.dit('Vulkhar perd l’équilibre !', 'succes'); yield* b.sonne(2.6, 16); return; }
  b.anim('frappe_sol', 1.5); const y = b.a.yaw, p = { ...b.a.pos };
  for (let i = 0; i < 5; i++) b.zone({ f: ligne(b.R * 1.5, 2.2), p, yaw: y + i * TAU / 5, d: 1.2, c: 3.2, e: 'feu', vfx: 'fissure_lave', gain: i ? 0 : 5 });
  yield 2.6;
};
/** Trois lames tournent autour de lui comme les bras d'une roue. */
const lames: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2.5); b.anim('canalise', 7); b.dit('Les lames de forge tournent : suivez le mouvement !');
  const s = b.sim.chance(0.5) ? 1 : -1, bras = 3, len = b.R * 0.95; let y = b.a.yaw, pause = 0;
  for (let k = 0; k < bras; k++) b.zone({ f: ligne(len, 1.8), yaw: y + k * TAU / bras, d: 1.4, e: 'feu', vfx: 'lame_forge' });
  yield 1.4;
  for (let t = 0, n = 0; t < 5.6; t += b.dt) {
    y += s * (t > 3 ? 0.8 : 0.62) * b.dt; b.a.yaw = y; pause -= b.dt;
    for (let k = 0; k < bras; k++) {
      const yk = y + k * TAU / bras;
      if (t >= n) { const f = b.sol(b.a.pos.x + Math.sin(yk) * len, b.a.pos.z + Math.cos(yk) * len); b.sim.emit({ t: 'eclair', from: { ...b.a.pos, y: b.a.pos.y + 1 }, to: { ...f, y: f.y + 1 }, school: 'feu', vfx: 'lame_forge' }); }
      const d = dist(b.a.pos, b.p.pos), a = cap(b.a.pos, b.p.pos) - yk;
      if (pause <= 0 && d < len && Math.cos(a) > 0 && Math.abs(Math.sin(a)) * d < 0.95) { pause = 0.7; b.sim.apply(b.a, b.p, [{ t: 'degats', coef: 2.6, school: 'feu' }], { dodgeable: true }); }
    }
    if (t >= n) n += 0.1;
    if (b.heroique && Math.floor(t / 1.1) !== Math.floor((t - b.dt) / 1.1)) b.zone({ f: cercle(2.2), p: { ...b.p.pos }, d: 1.1, c: 2.4, e: 'feu', vfx: 'etincelles' });       // héroïque : pluie d'étincelles
    yield 0;
  }
  b.reussite(6); yield 1.7;
};
/** Il chauffe sa lame à blanc puis s'abat sur le joueur. S'il tombe dans un bassin, l'acier claque. */
const trempe: Meca = function* (b) {
  const y = b.hasard(0, TAU), bassins = [b.point(y, 0.62), b.point(y + Math.PI, 0.62)];
  const zids = bassins.map(p => b.zone({ f: cercle(3.2), p, d: 11, k: 'allie', e: 'givre', vfx: 'bassin' }));
  b.anim('charge', 2); b.dit('Lame à blanc : attirez son saut dans un bassin !'); yield 2.4;
  let trempee = false;
  for (let i = 0; i < 3 && !trempee; i++) {
    const to = b.dedans({ ...b.p.pos }, 1.5); b.anim('saut_attaque', 1.7);
    b.zone({ f: cercle(5), p: to, d: 1.4, c: 4.2, e: 'feu', vfx: 'impact_lave', gain: 3 }); yield 0.8; yield* b.bond(to, 0.55, 5);
    trempee = bassins.some(p => dist(p, to) < 3.4); if (!trempee) lave(b, to, 2.4, 9);
    yield trempee ? 0 : 0.7;
  }
  for (const z of zids) b.sim.cancelZone(z);
  if (trempee) { b.dit('La lame se fend dans un nuage de vapeur !', 'succes'); yield* b.sonne(5, 38); } else yield 1.5;
};
const coulee: Meca = function* (b) {
  b.anim('invoque', 1.4); yield 0.4;
  for (let i = 0; i < 5; i++) { lave(b, i ? b.point(b.hasard(0, TAU), b.hasard(0.2, 0.9)) : { ...b.p.pos }, 3, 14); yield 0.25; }
  yield 0.6;
};
const chaines: Meca = function* (b) {
  yield* b.tourne(0.4); b.anim('jette', 1); b.zone({ f: ligne(b.R * 1.5, 2.6), d: 1, c: 1.5, e: 'feu', vfx: 'chaine' });
  const y = b.a.yaw; yield 1.05;
  const d = dist(b.a.pos, b.p.pos), e = cap(b.a.pos, b.p.pos) - y;
  if (Math.cos(e) < 0 || Math.abs(Math.sin(e)) * d > 1.5) { b.reussite(8); yield 1.3; return; }
  lave(b, b.devant(2.4), 3, 5); b.dit('Enchaîné : tirez de toutes vos forces !'); b.anim('canalise', 3.6);
  if (yield* b.lien({ dur: 3.6, loin: Math.min(14, b.R * 0.8), v: 3, e: 'feu', vfx: 'chaine' })) { b.dit('La chaîne rompt !', 'succes'); yield* b.sonne(2.6, 24); }
  else yield* b.frappe({ anim: 'lourde', f: cone(7, 140), d: 0.9, c: 4, e: 'feu', repos: 1.1 });
};
/** Le marteau part, s'écrase, puis revient par le même chemin. */
const marteau: Meca = function* (b) {
  yield* b.tourne(0.4); const de = { ...b.a.pos }, to = b.dedans({ ...b.p.pos }), yaw = cap(de, to), len = Math.max(6, dist(de, to));
  b.anim('jette', 1.3); b.zone({ f: ligne(len, 2.4), p: de, yaw, d: 1.1, c: 2.6, vfx: 'marteau_vol' }); b.zone({ f: cercle(4.4), p: to, d: 1.3, c: 3.6, e: 'feu', vfx: 'impact_lave', gain: 3 }); yield 1.9;
  const y2 = cap(to, b.a.pos), l2 = Math.max(4, dist(to, b.a.pos));
  b.dit('Le marteau revient !'); b.zone({ f: ligne(l2, 3.4), p: to, yaw: y2, d: 1.05, c: 3.2, e: 'feu', vfx: 'marteau_retour', gain: 3 }); yield 2.3;
};
/** Pacte de braise : interrompre, ou briser le bouclier avant l'embrasement. */
const pacte: Meca = function* (b) {
  yield* b.sortilege('vulkhar_pacte', function* () {
    b.dit('Bouclier de braise : brisez-le avant l’embrasement !'); b.a.shield = b.a.maxHp * 0.035; b.anim('canalise', 7);
    b.zone({ f: cercle(b.R + 6), p: b.centre, d: 7, e: 'feu', vfx: 'embrasement' });
    for (let t = 0; t < 7; t += b.dt) { if (b.a.shield <= 0) { b.annule(); b.dit('Le pacte est rompu !', 'succes'); yield* b.sonne(3.5, 26); return; } yield 0; }
    b.a.shield = 0; b.sim.apply(b.a, b.p, [{ t: 'degats', coef: 5, school: 'feu' }], { dodgeable: false }); yield 1.5;
  }, 24);
};
const champion: Meca = function* (b) { b.anim('cri', 1.2); yield 0.6; if (!b.compte('chevalier_demon')) b.appelle('chevalier_demon', b.point(b.a.yaw + 1.57, 0.85), { name: 'Champion forgé' }); yield 0.5; };
const etau: Meca = function* (b) {
  yield* b.approche(6); b.anim('frappe_sol', 1.2); const p = { ...b.a.pos };
  for (let i = 0; i < 3; i++) { b.zone({ f: i % 2 ? cercle(6) : anneau(6, b.R * 2), p, d: i ? 1.15 : 1.5, c: 3.4, e: 'feu', vfx: 'onde_feu', gain: 4 }); yield i ? 1.2 : 1.55; }
  yield 1.5;
};

export const vulkhar: Fiche = {
  portee: 3.8,
  phases: [
    { at: 1, pause: 1, suite: [enclume, coulee, trempe, marteau, enclume, chaines] },
    { at: 0.68, texte: '« Le feu te connaît, maintenant. »', entree: pacte, pause: 0.85, suite: [lames, enclume, champion, trempe, etau, marteau, chaines, pacte] },
    { at: 0.34, texte: '« JE SUIS L’ENCLUME ET LE MARTEAU ! »', entree: lames, pause: 0.6, suite: [enclume, trempe, coulee, etau, marteau, pacte, enclume, chaines, lames] },
  ],
};
