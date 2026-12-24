// Vieux-Sylvain (niv. 10) : lent, immense. Signature : ramener ses propres racines jusqu'à son tronc pour fendre l'écorce.
import type { Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, dist, TAU } from './combat';

const balayage: Meca = function* (b) {
  const s = b.sim.chance(0.5) ? 1 : -1;
  yield* b.frappe({ anim: 'balayage', f: cone(9, 180), d: 1.25, c: 2.8, tourne: s * 0.8, repos: 0.1, plus: [{ t: 'repousse', force: 6 }] });
  yield* b.frappe({ anim: 'balayage', f: cone(9, 180), d: 1.05, c: 2.8, tourne: -s * 1.7, repos: 1.4, gain: 4, surPlace: true, plus: [{ t: 'repousse', force: 6 }] });
};
/** Une racine traque le joueur sous la terre. Si elle passe sous Sylvain, son écorce éclate. */
const racines: Meca = function* (b) {
  b.anim('frappe_sol', 1.4); b.dit('Une racine vous traque : ramenez-la vers le tronc !'); yield 0.7;
  const n = b.phase === 2 ? 2 : 1;
  for (let k = 0; k < n; k++) b.fil((function* () {
    let p = b.devant(4, b.a.yaw + (k ? 2.6 : 0)), y = cap(p, b.p.pos), fendu = false;
    for (let i = 0; i < 20 && !fendu; i++) {
      const e = Math.sin(cap(p, b.p.pos) - y), c = Math.cos(cap(p, b.p.pos) - y);
      y += Math.max(-0.75, Math.min(0.75, Math.atan2(e, c)));
      p = b.dedans(b.sol(p.x + Math.sin(y) * 2.5, p.z + Math.cos(y) * 2.5));
      const q = p;
      b.zone({ f: cercle(1.9), p: q, d: 1, c: 2.3, e: 'nature', vfx: 'racine', plus: [{ t: 'statut', id: 'ralenti', dur: 1.5 }], fait: () => { if (i > 4 && dist(q, b.a.pos) < b.a.radius + 1.7) fendu = true; } });
      yield 0.36;
    }
    yield 1;
    if (fendu) { b.reussite(24); b.statut('boss_fissure', 6); b.anim('touche', 1); b.dit('L’écorce se fend !', 'succes'); }
  })(), true);
  yield 1; yield* b.rode(4.5);
};
const etreinte: Meca = function* (b) {
  b.anim('invoque', 1.3); const p = { ...b.p.pos }, y = b.p.yaw;
  for (let i = 0; i < 5; i++) b.zone({ f: cercle(2.3), p: i ? b.devant(4.2, y + i * TAU / 4, p) : p, d: 1.25, c: 2.2, e: 'nature', vfx: 'racines', plus: [{ t: 'statut', id: 'enracinement', dur: 1.4 }], gain: i ? 0 : 4 });
  yield 1.6;
  yield* b.frappe({ anim: 'frappe_sol', f: cercle(5), avant: 3, d: 1.2, c: 3.4, repos: 1.2, vfx: 'impact_roche' });
};
const seve: Meca = function* (b) {
  yield* b.sortilege('sylvain_seve', () => { b.sim.apply(b.a, b.a, [{ t: 'soin', coef: 0, pctMax: 6 }]); b.dit('La sève referme ses plaies.'); }, 20);
};
const pousses: Meca = function* (b) {
  b.anim('invoque', 1.3); b.dit('De jeunes pousses nourrissent l’ancien : coupez-les !'); yield 0.8;
  const y = b.hasard(0, TAU);
  for (let i = 0; i < 3; i++) {
    const o = b.appelle('sylvain_pousse', b.point(y + i * TAU / 3, 0.7));
    b.fil((function* () {
      for (let t = 0; t < 12; t += 1) {
        yield 1;
        if (!b.enVie(o.id)) { b.reussite(10); return; }
        b.a.hp = Math.min(b.a.maxHp, b.a.hp + b.a.maxHp * 0.0018);
        b.sim.emit({ t: 'eclair', from: { ...o.pos, y: o.pos.y + 1 }, to: { ...b.a.pos, y: b.a.pos.y + 3 }, school: 'nature', vfx: 'seve' });
      }
      b.retire(o.id);
    })(), true);
  }
  yield 0.4;
};
const feuilles: Meca = function* (b) {
  b.anim('canalise', 5); b.zone({ f: cercle(3.6), d: 1, c: 2, e: 'nature', vfx: 'feuilles' }); yield 1;
  const bras = b.phase === 2 ? 4 : 3, s = b.sim.chance(0.5) ? 1 : -1; let y = b.a.yaw;
  for (let i = 0; i < 26; i++) { for (let k = 0; k < bras; k++) b.tire({ yaw: y + k * TAU / bras, v: 7.5, r: 0.45, portee: b.R * 1.6, c: 1.7, e: 'nature', vfx: 'feuille' }); y += s * 0.17; yield 0.16; }
  yield 1.4;
};
/** Trois ondes concentriques : franchir chaque anneau juste après son éclat. */
const colere: Meca = function* (b) {
  yield* b.approche(6); b.anim('frappe_sol', 1.2); const p = { ...b.a.pos };
  for (let i = 0; i < 3; i++) { b.zone({ f: i ? anneau(i * 5.5, i * 5.5 + 5.5) : cercle(5.5), p, d: 1.3, c: 3, vfx: 'onde_terre', gain: 4 }); yield 0.85; if (i < 2) b.anim('frappe_sol', 0.8); }
  yield 1.9;
};
const spores: Meca = function* (b) {
  b.dit('Des spores vous couvrent : éloignez-les avant qu’elles n’éclatent !');
  b.zone({ f: cercle(3.4), d: 3, suit: b.p.id, e: 'nature', vfx: 'spores' }); b.anim('souffle', 1);
  yield 2.9;
  const p = { ...b.p.pos };
  b.zone({ f: cercle(3.4), p, d: 1, c: 3, e: 'nature', vfx: 'spores', gain: 5 });
  b.zone({ f: cercle(3.4), p, d: 1.1, dur: 14, tick: 1, c: 0.8, e: 'nature', vfx: 'spores_sol' }); yield 1.4;
};

export const sylvain: Fiche = {
  portee: 4.5,
  phases: [
    { at: 1, pause: 1.3, suite: [balayage, racines, etreinte, balayage, seve, colere] },
    { at: 0.7, texte: '« Mes enfants, nourrissez-moi. »', entree: pousses, pause: 1.1, suite: [racines, feuilles, balayage, seve, colere, etreinte, pousses], heroique: spores },
    { at: 0.35, texte: '« Alors que l’hiver vienne pour tous ! »', entree: feuilles, pause: 0.8, suite: [racines, colere, feuilles, balayage, seve, etreinte, pousses], heroique: spores },
  ],
};
