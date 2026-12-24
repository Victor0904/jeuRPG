// Nymvara (niv. 15) : lanceuse de sorts. Signature : la Grande Marée, à passer dans une bulle d'air.
import type { Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, TAU } from './combat';

const recul: Meca = function* (b) {
  // elle glisse à l'opposé du joueur dès qu'il colle trop longtemps
  b.anim('dash', 0.5); const y = cap(b.p.pos, b.centre); yield* b.bond(b.point(y + b.hasard(-0.6, 0.6), 0.55), 0.45, 1.2);
};
const lances: Meca = function* (b) {
  for (let v = 0; v < 3; v++) {
    yield* b.tourne(0.3); b.anim('lance_sort', 0.8);
    b.zone({ f: cone(4.5, 80), d: 0.75, c: 1.8, e: 'givre', vfx: 'ecume' }); yield 0.75;
    const n = v === 1 ? 4 : 5; for (let i = 0; i < n; i++) b.tire({ yaw: b.a.yaw + (i - (n - 1) / 2) * 0.24, v: 13, r: 0.45, portee: b.R * 1.6, c: 2, e: 'givre', vfx: 'lance_eau', perce: 1 });
  }
  yield 1.2;
};
const trident: Meca = function* (b) {
  if ((yield* b.frappe({ anim: 'attaque1', f: cone(5.5, 100), d: 0.85, c: 2.6, k: 'parade', repos: 0.1 })) === 'pare') b.reussite(6);
  yield* b.frappe({ anim: 'balayage', f: cercle(5), d: 1, c: 2.8, repos: 0.6, plus: [{ t: 'repousse', force: 7 }] });
  yield* recul(b);
};
const cantique: Meca = function* (b) {
  yield* recul(b);
  yield* b.sortilege('nymvara_cantique', function* () {
    b.dit('Le cantique vous engourdit.'); b.sim.addStatus(b.a, b.p, 'silence', { dur: 3 }); b.sim.apply(b.a, b.a, [{ t: 'soin', coef: 0, pctMax: 4 }]);
    for (let i = 0; i < 3; i++) { b.zone({ f: cercle(3), p: { ...b.p.pos }, d: 1.1, c: 3, e: 'givre', vfx: 'geyser' }); yield 0.6; }
  }, 20);
};
const flux: Meca = function* (b) {
  yield* b.approche(7); b.anim('canalise', 4.4); const p = { ...b.a.pos }, dehors = b.sim.chance(0.5);
  b.dit(dehors ? 'Le flux monte : éloignez-vous, puis revenez !' : 'Le reflux aspire : collez-la, puis fuyez !');
  for (let i = 0; i < 3; i++) { b.zone({ f: (i % 2 === 0) === dehors ? cercle(6) : anneau(6, b.R * 2), p, d: i ? 1.4 : 1.8, c: 3.4, e: 'givre', vfx: 'maree', gain: 5 }); yield i ? 1.45 : 1.85; }
  yield 1.6;
};
const tourbillons: Meca = function* (b) {
  b.anim('invoque', 1.2); b.dit('Des tourbillons vous poursuivent.', 'info');
  const y = b.hasard(0, TAU), n = b.phase + 2;
  for (let i = 0; i < n; i++) b.zone({ f: cercle(1.8), p: b.point(y + i * TAU / n, 0.8), d: 1, c: 2, e: 'givre', vfx: 'tourbillon' });
  yield 1;
  for (let i = 0; i < n; i++) { const p = b.point(y + i * TAU / n, 0.8); b.tire({ yaw: cap(p, b.p.pos), p, v: 4.6, r: 1.5, portee: 42, guide: 0.9, perce: 9, c: 2.4, e: 'givre', vfx: 'tourbillon', plus: [{ t: 'repousse', force: 6 }] }); }
  yield 0.6;
};
/** Deux reflets identiques : le vrai corps, seul, garde son ombre (et sa barre d'incantation). */
const reflets: Meca = function* (b) {
  b.anim('invoque', 1); b.dit('Trois Nymvara. Une seule respire.'); yield 0.8;
  const y = b.hasard(0, TAU), ids: number[] = [];
  b.pose(b.point(y, 0.65)); b.anim('apparait', 0.6);
  for (let i = 1; i < 3; i++) ids.push(b.appelle('nymvara_reflet', b.point(y + i * TAU / 3, 0.65)).id);
  yield* b.sortilege('nymvara_noyade', function* () {
    for (const p of [b.a.pos, ...ids.filter(i => b.enVie(i)).map(i => b.sim.actors.get(i)!.pos)]) b.zone({ f: cercle(b.R * 0.62), p: { ...p }, d: 1.4, c: 3.6, e: 'givre', vfx: 'maree' });
    yield 1.8;
  }, 26);
  for (const id of ids) if (!b.enVie(id)) b.reussite(6); else b.retire(id);
};
const grandeMaree: Meca = function* (b) {
  yield* b.rejoint(b.centre, 9, 2); b.dit('La Grande Marée ! Trouvez une bulle d’air !');
  const n = 3 - b.phase;
  for (let k = 0; k < (b.phase === 2 ? 2 : 1); k++) {
    const y = cap(b.centre, b.p.pos) + b.sim.pick([-1, 1]) * b.hasard(0.7, 1.2);                                  // la première bulle reste à portée de course
    yield* b.cataclysme({ refuges: Array.from({ length: Math.max(1, n) }, (_, i) => b.point(y + i * TAU / Math.max(1, n), 0.62)), r: 2.6, d: k ? 3 : 4, c: 5.5, e: 'givre', gain: 16, anim: 'canalise', vfx: 'grande_maree' });
  }
  yield 2;
};
/** Héroïque : le courant de fond pousse vers le bord pendant qu'elle attaque. */
const courant: Meca = function* (b) {
  b.dit('Un courant de fond vous entraîne.');
  const y = b.hasard(0, TAU), loin = b.point(y, 3);
  b.fil((function* () { for (let t = 0; t < 8; t += b.dt) { b.entraine(loin, 2.6); yield 0; } })());
  b.zone({ f: cone(b.R + 3, 90), p: b.centre, yaw: y, d: 1.6, dur: 6.5, tick: 0.5, c: 0.7, e: 'givre', vfx: 'remous' });
  yield* lances(b); yield* flux(b);
};

export const nymvara: Fiche = {
  portee: 4,
  phases: [
    { at: 1, pause: 1, suite: [lances, trident, flux, cantique, tourbillons, trident] },
    { at: 0.7, texte: '« Que la mer se souvienne de ce toit. »', entree: grandeMaree, pause: 0.85, suite: [reflets, lances, trident, flux, grandeMaree, tourbillons, cantique], heroique: courant },
    { at: 0.36, texte: '« Plus une bulle. Plus un souffle. »', entree: grandeMaree, pause: 0.5, suite: [flux, lances, reflets, trident, grandeMaree, cantique, tourbillons], heroique: courant },
  ],
};
