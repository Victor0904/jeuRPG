// Ymirok (niv. 22) : gérer une ressource, les trois braseros. Signature : lui faire abattre sa hache sur un feu pour fendre sa glace.
import type { Combat, Fiche, Meca } from './combat';
import { anneau, cap, cercle, cone, dist, ligne, TAU } from './combat';

const feux = (b: Combat): { p: { x: number; y: number; z: number }; id: number }[] => (b.a.ai.feux ??= []);
const vivants = (b: Combat) => feux(b).filter(f => b.enVie(f.id));
const allume: Meca = function* (b) {
  b.dit('Trois braseros s’embrasent. Réchauffez-vous, et gardez-les en vie.', 'info');
  for (const f of feux(b)) b.retire(f.id);
  const y = b.hasard(0, TAU); b.a.ai.feux = [0, 1, 2].map(i => { const p = b.point(y + i * TAU / 3, 0.68); return { p, id: b.appelle('ymirok_brasero', p, { neutre: true }).id }; });
  yield 1.2;
};
/** Le froid s'accumule loin des feux : à 8 cumuls, on gèle. Un feu dissipe tout. Sans aucun feu, ils se rallument au bout de 10 s. */
const froid: Meca = function* (b) {
  let t = 0, noir = 0;
  for (;;) {
    yield 0.5; t += 0.5; const f = vivants(b);
    if (f.some(x => dist(x.p, b.p.pos) < 4)) { b.sim.removeStatus(b.p, 'grand_froid'); t = 0; }
    if (f.length) noir = 0; else if ((noir += 0.5) > 10) { noir = 0; b.fil(allume(b), true); }
    if (t < 2.5) continue;
    t = 0; b.sim.addStatus(b.a, b.p, 'grand_froid');
    if ((b.sim.status(b.p, 'grand_froid')?.stacks ?? 0) >= 8) { b.sim.removeStatus(b.p, 'grand_froid'); b.sim.addStatus(b.a, b.p, 'gel', { dur: 1.6 }); b.dit('Vous êtes gelé !'); }
  }
};
const reveil: Meca = function* (b) { yield* allume(b); b.fil(froid(b), true); };
/** éteint le brasero touché ; renvoie vrai si un feu a éclaté */
function souffleFeu(b: Combat, p: { x: number; y: number; z: number }, r: number) {
  const f = vivants(b).find(f => dist(f.p, p) < r); if (!f) return false;
  b.retire(f.id); b.zone({ f: cercle(3.5), p: f.p, d: 1, c: 1.5, e: 'feu', vfx: 'explosion' }); return true;
}
const hache: Meca = function* (b) {
  yield* b.approche(6); yield* b.tourne(0.4); const yaw = b.a.yaw, len = 13;
  b.anim('lourde', 1.7); b.zone({ f: ligne(len, 3.6), yaw, d: 1.35, c: 3.6, e: 'givre', vfx: 'fissure_glace', gain: 4 }); yield 1.4;
  let feu = false; for (let d = 2; d <= len && !feu; d += 1.5) feu = souffleFeu(b, b.devant(d, yaw), 2.3);
  if (feu) { b.dit('Le brasero explose sous la hache : sa cuirasse fond !', 'succes'); yield* b.sonne(5, 36); return; }
  b.zone({ f: ligne(len, 2.2), yaw, d: 1, dur: 6, tick: 0.5, c: 0.6, e: 'givre', vfx: 'glace_sol', plus: [{ t: 'statut', id: 'transi' }] }); yield 1.7;
};
const balayages: Meca = function* (b) {
  yield* b.frappe({ anim: 'balayage', f: cone(8, 170), d: 1.05, c: 2.8, tourne: 0.6, repos: 0.05, plus: [{ t: 'repousse', force: 6 }] });
  yield* b.frappe({ anim: 'balayage', f: cone(8, 170), d: 0.85, c: 2.8, tourne: -1.2, repos: 0.05, surPlace: true, plus: [{ t: 'repousse', force: 6 }] });
  if ((yield* b.frappe({ anim: 'attaque3', f: cone(6.5, 90), d: 1, c: 3.2, k: 'parade', repos: 1 })) === 'pare') b.reussite(8);
};
const souffle: Meca = function* (b) {
  yield* b.approche(7); yield* b.tourne(0.4); b.anim('souffle', 4.6); b.dit('Souffle de givre : passez derrière lui !');
  b.zone({ f: cone(14, 60), d: 1.2, c: 2, e: 'givre', vfx: 'souffle_givre' }); yield 1.2;
  for (let i = 0; i < 6; i++) {
    b.a.yaw += Math.sign(Math.sin(cap(b.a.pos, b.p.pos) - b.a.yaw)) * 0.34;
    b.zone({ f: cone(14, 50), d: 1, c: 1.5, e: 'givre', vfx: 'souffle_givre', plus: [{ t: 'statut', id: 'transi', stacks: 1 }] }); yield 0.55;
  }
  yield 2.3;
};
const pietine: Meca = function* (b) {
  yield* b.approche(8); b.anim('saut_attaque', 1.2);
  const to = { ...b.p.pos }; b.zone({ f: cercle(5), p: to, d: 1.25, c: 3.6, e: 'givre', vfx: 'impact_glace', gain: 3 }); yield 0.55; yield* b.bond(b.dedans(to, 2), 0.7, 5);
  if (souffleFeu(b, b.a.pos, 4)) b.dit('Un brasero est écrasé !');
  const p = { ...b.a.pos }; for (let i = 0; i < 2; i++) { b.zone({ f: i ? anneau(9.5, 15) : anneau(4, 9.5), p, d: 1, c: 2.8, e: 'givre', vfx: 'onde_glace', gain: 3 }); yield 0.8; }
  yield 1.9;
};
const boules: Meca = function* (b) {
  b.anim('jette', 1.6); b.dit('Des boules de neige géantes dévalent la salle !');
  const y = b.hasard(0, TAU);
  for (let i = 0; i < 4; i++) {
    const de = b.point(y + i * 1.7, 0.98), yaw = cap(de, b.p.pos), len = b.bord(de, yaw) + 2;
    b.zone({ f: ligne(len, 4), p: de, yaw, d: 1.3, e: 'givre', vfx: 'boule_neige' });
    b.fil((function* () { yield 1.3; b.tire({ p: de, yaw, v: 15, r: 1.9, portee: len, perce: 9, c: 3.2, e: 'givre', vfx: 'boule_neige', plus: [{ t: 'repousse', force: 8 }] }); })()); yield 0.8;
  }
  yield 2;
};
/** Tout gèle sauf le cercle des braseros encore allumés. */
const blizzard: Meca = function* (b) {
  yield* b.rejoint(b.centre, 8, 2); let f = vivants(b);
  if (!f.length) { yield* allume(b); f = vivants(b); }
  b.dit('Le Grand Blanc arrive : au feu !');
  yield* b.cataclysme({ refuges: f.map(x => x.p), r: 3, d: 4, c: 5.8, e: 'givre', gain: 18, anim: 'rugit', vfx: 'blizzard', plus: [{ t: 'statut', id: 'gel', dur: 1.5 }] });
  yield 1.8;
};
const tombe: Meca = function* (b) {
  b.dit('Une tombe de glace se referme : sortez du cercle avant qu’il ne se ferme !');
  const p = { ...b.p.pos }; b.anim('incante', 2);
  for (let i = 0; i < 3; i++) { b.zone({ f: anneau(6.5 - i * 2.2, 8.7 - i * 2.2), p, d: 1.5 + i * 0.45, c: 2.6, e: 'givre', vfx: 'tombe_glace', plus: [{ t: 'statut', id: 'transi', stacks: 2 }] }); }
  b.zone({ f: cercle(2.2), p, d: 2.9, c: 4.4, e: 'givre', vfx: 'tombe_glace', plus: [{ t: 'statut', id: 'gel', dur: 1.5 }], gain: 8 }); yield 3.6;
};

export const ymirok: Fiche = {
  portee: 4.4,
  phases: [
    { at: 1, entree: reveil, pause: 0.95, suite: [balayages, hache, pietine, souffle, hache, boules], heroique: tombe },
    { at: 0.66, texte: '« PETIT FEU. PETIT CŒUR. »', entree: blizzard, pause: 0.8, suite: [hache, balayages, boules, pietine, blizzard, souffle, hache], heroique: tombe },
    { at: 0.33, texte: '« L’HIVER NE FINIT PAS. »', entree: allume, pause: 0.45, suite: [pietine, hache, boules, balayages, souffle, hache, blizzard], heroique: tombe },
  ],
};
