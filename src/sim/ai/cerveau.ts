// Le cerveau des monstres. Décisions dix fois par seconde (moins au repos), déplacement à chaque pas.
import type { AiFn, SimApi } from '../api';
import type { Attaque } from '../../data/monsters';
import type { Actor } from '../types';
import { flat, turn, wrap, yawTo } from '../math';
import { chemin } from './chemin';
import { familier } from './familier';
import { annuler, ecart, enCombat, incapable, memoire, occupe, scene, vie, type Memoire } from './memoire';

const YEUX = { a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 0 } };
export function voit(sim: SimApi, a: Actor, b: Actor) {
  const { a: p, b: q } = YEUX;
  p.x = a.pos.x; p.y = a.pos.y + 1.5; p.z = a.pos.z; q.x = b.pos.x; q.y = b.pos.y + 1.5; q.z = b.pos.z;
  return sim.space.sight(p, q);
}
const furtif = (a: Actor) => { for (const s of a.statuses) if (s.def.stealth) return true; return false; };
const pret = (a: Actor, ab: Attaque, now: number) => { const c = a.cds.get(ab.id); return !c || c.charges > 0 || c.ready <= now; };
/** Tapi en attendant qu'on le frôle ; un champion en ronde, lui, est bien éveillé. */
const dort = (m: Memoire) => !!m.p.def.tp.dormeur && !m.route;
const libre = (m: Memoire) => m.etat === 'garde' || m.etat === 'alerte';

export const penser: AiFn = (sim, a, dt) => {
  if (a.dead) return;
  if (a.kind === 'familier') { familier(sim, a, dt); return; }                                               // une bête invoquée par le héros
  const m = memoire(sim, a), now = sim.time;
  if (m.etat === 'tas') { if (now >= m.finSol) seRelever(sim, a, m); return; }
  if (incapable(sim, a)) { m.vx = m.vz = 0; m.suite = null; m.finJeton = Math.min(m.finJeton, now + 0.5); return; }
  if (m.etat === 'sol') { sousTerre(sim, a, m, dt, now); return; }
  if (now >= m.prochaine) {
    if (m.etat === 'combat') combattre(sim, a, m, now);
    else if (m.etat === 'fuite') fuir(sim, a, m, now);
    else if (m.etat === 'retour') rentrer(sim, a, m, now);
    else veiller(sim, a, m, now);
  }
  bouger(sim, a, m, dt, now);
};

// ───────────── Au repos : ronde, sommeil, perception
function veiller(sim: SimApi, a: Actor, m: Memoire, now: number) {
  const p = sim.player, loin = flat(a.pos, p.pos), pas = loin > 80 ? 1 : 0.2;
  m.prochaine = now + pas;
  if (now >= m.reveil) { const c = sim.actors.get(m.reveilPar); m.reveil = Infinity; if (c && !c.dead) { engager(sim, a, c); return; } }
  if (a.ownerId) { const o = sim.actors.get(a.ownerId); if (o && o.combatUntil > now && !p.dead) { engager(sim, a, p); return; } }    // renfort d'un boss ou d'une reine
  // le vacarme d'un combat tout proche : personne ne reste planté à trois pas des siens qui se battent
  if (loin < 25 && !dort(m)) for (const b of scene(sim).actifs) if (b.combatUntil > now && enCombat(b) && flat(a.pos, b.pos) < 9 && Math.abs(a.pos.y - b.pos.y) < 4) { const c = sim.actors.get(b.targetId); if (c && !c.dead && sim.hostile(a, c) && flat(a.pos, c.pos) < 12) { engager(sim, a, c); return; } }
  const gain = percevoir(sim, a, m, p, loin);
  if (gain > 0) {
    m.eveil += gain * pas;
    if (m.eveil >= 1) { engager(sim, a, p); return; }
    if (!dort(m)) { m.etat = 'alerte'; m.va = false; m.regard = p.id; }                     // il s'arrête et vous fixe : encore temps de reculer
    return;
  }
  m.eveil = Math.max(0, m.eveil - pas * 0.6);
  if (m.etat === 'alerte') { if (m.eveil > 0) return; m.etat = 'garde'; m.regard = 0; m.flaneA = now + 1; }
  if (dort(m)) return;
  if (m.route) {
    const q = m.route[m.etape % m.route.length];
    if (Math.hypot(q.x - a.pos.x, q.z - a.pos.z) < 3) m.etape++;
    m.bx = q.x; m.bz = q.z; m.va = true; m.allure = 0.42; m.camp.x = a.pos.x; m.camp.y = a.pos.y; m.camp.z = a.pos.z;
  } else if (now >= m.flaneA) {
    m.va = !m.va && loin < 80;
    m.flaneA = now + (m.va ? sim.range(2, 5) : sim.range(3, 9));
    const y = sim.rand() * 6.283, r = 1.5 + sim.rand() * 5;
    m.bx = m.camp.x + Math.sin(y) * r; m.bz = m.camp.z + Math.cos(y) * r; m.allure = 0.3;
  }
  if (m.va) viser(sim, a, m);
}

/** Vitesse d'éveil (par seconde), 0 si rien n'est perçu. Dos tourné, furtivité, brume et écart de niveau comptent. */
function percevoir(sim: SimApi, a: Actor, m: Memoire, p: Actor, loin: number): number {
  if (p.dead || !sim.hostile(a, p)) return 0;
  const d = m.p.def;
  let r = d.aggro * scene(sim).meteo * Math.min(1.2, Math.max(0.5, 1 + 0.05 * (a.level - p.level)));
  if (dort(m)) r = Math.min(r, 5);
  if (furtif(p)) r = 2.5;
  else if (loin > 4 && Math.abs(wrap(yawTo(a.pos, p.pos) - a.yaw)) > 1.9) r *= 0.55;
  if (loin > r || Math.abs(p.pos.y - a.pos.y) > 7) return 0;
  if (loin > 3 && !voit(sim, a, p)) return 0;
  return dort(m) ? 6 : 1.1 + 5 * (1 - loin / r) ** 2;
}

/** Entrée en combat : prévient sa bande, qui réagit avec un léger décalage. */
export function engager(sim: SimApi, a: Actor, cible: Actor) {
  const m = memoire(sim, a), now = sim.time;
  if (a.dead || !libre(m)) return;
  m.etat = 'combat'; m.depuis = m.echange = m.jetonA = now; m.eveil = 0; m.reveil = Infinity; m.perdu = 0; m.prochaine = now;
  m.pause = now + sim.range(0.4, 1.1); m.regard = a.targetId = cible.id; a.combatUntil = now + 5;
  m.menace.clear(); m.menace.set(cible.id, a.maxHp * 0.05);
  m.appelA = now + sim.range(5, 8);
  const reveil = dort(m);
  if (reveil || a.rank !== 'normal' || m.meneur) { const s = reveil ? 0.9 : 0.8; sim.playAnim(a, reveil ? 'apparait' : 'rugit', s); a.busyUntil = Math.max(a.busyUntil, now + s); }
  if (a.rank !== 'normal' && !a.ownerId) sim.emit({ t: 'rencontre', id: a.id, rank: a.rank });
  if (m.bande) for (const b of scene(sim).actifs) {
    const n = b.ai.m as Memoire;
    if (b !== a && n.bande === m.bande && libre(n) && flat(a.pos, b.pos) < 32 && n.reveil === Infinity) { n.reveil = now + sim.range(0.1, 0.6); n.reveilPar = cible.id; n.prochaine = Math.min(n.prochaine, n.reveil); }
  }
}

/** Cri qui rameute les cousins restés au repos. Renvoie leur nombre. */
export function rameuter(sim: SimApi, a: Actor, cible: Actor, r: number): number {
  const m = memoire(sim, a);
  let n = 0;
  for (const b of scene(sim).actifs) {
    const q = b.ai.m as Memoire;
    if (b === a || q.p.def.family !== m.p.def.family || !libre(q) || flat(a.pos, b.pos) > r) continue;
    q.reveil = sim.time + sim.range(0.2, 1); q.reveilPar = cible.id; q.prochaine = Math.min(q.prochaine, q.reveil); n++;
  }
  return n;
}

// ───────────── Combat
/** La cible : celle qui fait le plus mal, avec une préférence pour l'actuelle. */
function choisirCible(sim: SimApi, a: Actor, m: Memoire): Actor | null {
  let c = sim.actors.get(a.targetId), v = 0;
  if (c && (c.dead || !sim.hostile(a, c))) c = undefined;
  if (c) v = (m.menace.get(c.id) ?? 0) * 1.3;
  for (const [id, x] of m.menace) if (x > v && id !== c?.id) { const b = sim.actors.get(id); if (b && !b.dead && sim.hostile(a, b) && !furtif(b)) { c = b; v = x; } else if (!b || b.dead) m.menace.delete(id); }
  if (!c) { let dm = 30; for (const b of sim.near(a.pos, dm)) if (!b.dead && sim.hostile(a, b) && !furtif(b)) { const d = flat(a.pos, b.pos); if (d < dm) { dm = d; c = b; } } }
  if (c) m.regard = a.targetId = c.id;
  return c ?? null;
}

function combattre(sim: SimApi, a: Actor, m: Memoire, now: number) {
  m.prochaine = now + 0.09 + sim.rand() * 0.03;
  const c = choisirCible(sim, a, m), tp = m.p.def.tp;
  if (!c) { repartir(sim, a, m); return; }
  if (furtif(c)) {                                                                                       // il cherche là où il l'a vu, puis renonce
    m.perdu ||= now; m.regard = 0;
    if (now - m.perdu > 3) repartir(sim, a, m);
    return;
  }
  m.perdu = 0;
  const d = ecart(a, c), haut = c.pos.y - a.pos.y;
  if ((flat(a.pos, m.camp) > m.laisse && flat(c.pos, m.camp) > m.laisse * 0.8) || (now - m.echange > 15 && d > 14) || (haut > 8 && now - m.echange > 5)) { repartir(sim, a, m); return; }
  a.combatUntil = now + 5;
  if (d < 18) c.combatUntil = Math.max(c.combatUntil, now + 2);
  if (now >= m.vueA) { m.vueA = now + (m.p.tireur ? 0.25 : 0.6); m.vue = voit(sim, a, c); }

  const v = vie(a) * 100, dispo = !occupe(sim, a);
  if (tp.rage && !m.enrage && v < tp.rage && dispo) {
    m.enrage = true; sim.addStatus(a, a, 'm_rage'); sim.playAnim(a, 'rugit', 0.9); a.busyUntil = now + 0.9;
    return;
  }
  if (tp.fuite && v < tp.fuite && !m.fuites && a.rank === 'normal' && dispo) { m.fuites = 1; m.etat = 'fuite'; m.finFuite = now + 5.5; m.jeton = false; m.regard = 0; m.suite = null; fuir(sim, a, m, now); return; }
  if (tp.garde) garder(sim, a, m, c, dispo, now);
  if (dispo) {
    if (tp.esquive && c.anim.seq !== m.coupLourdVu && (c.anim.tag === 'lourde' || c.anim.tag === 'charge')) {
      m.coupLourdVu = c.anim.seq;
      if (d < 4 && now - c.anim.at < 0.3 && sim.chance(tp.esquive)) { bondArriere(sim, a, c, 3.5); return; }
    }
    if (m.suite) { const s = m.suite; m.suite = null; if (d <= s.range + 0.8 && lancer(sim, a, m, s, c)) return; }
    if (tp.appel && now >= m.appelA && !m.appels && a.rank !== 'ultra' && (v < 70 || sim.chance(0.03))) {
      for (const b of scene(sim).actifs) if (flat(a.pos, b.pos) < 20) (b.ai.m as Memoire).appels = 1;        // un seul crie pour tous : appel long et visible, le faire chanceler l'interrompt
      sim.playAnim(a, 'cri', 1.3); a.busyUntil = now + 1.3; m.finSol = now + 1.2;
      sim.after(1.2, () => { if (!a.dead && m.finSol > 0 && !incapable(sim, a) && a.anim.tag === 'cri') rameuter(sim, a, c, 30); });
      return;
    }
    if (now >= m.pause && agir(sim, a, m, c, d, now)) return;
  }
  m.regard = c.id;
  if (m.p.tireur) placerTireur(sim, a, m, c, d);
  else {
    // foule.ts a posé le but ; on trottine de loin, on tourne au pas une fois en place
    const g = Math.hypot(m.bx - a.pos.x, m.bz - a.pos.z);
    m.va = m.jeton ? g > 0.5 : true;
    m.allure = m.jeton || g > 3.5 ? 1 : 0.42;
    if (!m.jeton && sim.chance(0.015)) m.sens = -m.sens;
  }
  if (m.va) viser(sim, a, m);
}

/** Tireurs : garder l'écart sans fuir sans fin. Le souffle s'épuise, ce qui laisse une ouverture au corps à corps. */
function placerTireur(sim: SimApi, a: Actor, m: Memoire, c: Actor, d: number) {
  const [min, max] = m.p.recul;
  m.va = true;
  if (!m.vue || d > max) { m.bx = c.pos.x; m.bz = c.pos.z; m.allure = 1; m.souffle = Math.min(2.5, m.souffle + 0.05); return; }
  let y = yawTo(c.pos, a.pos);
  if (d < min && m.souffle > 0) {
    m.souffle -= 0.11; if (m.souffle <= 0) m.souffle = -2.2;                                              // essoufflé : deux secondes sur place
    y += m.sens * 0.6; m.allure = 0.92;
    if (flat(a.pos, m.camp) > m.laisse * 0.7) y = yawTo(a.pos, m.camp);
    m.bx = a.pos.x + Math.sin(y) * 4; m.bz = a.pos.z + Math.cos(y) * 4;
    return;
  }
  if (m.souffle < 2.5) { const avant = m.souffle; m.souffle += 0.08; if (avant < 0 && m.souffle >= 0) m.souffle = 2.5; }
  if (m.p.def.ai === 'soigneur') {                                                                        // derrière les siens, jamais devant
    let x = 0, z = 0, n = 0;
    for (const b of scene(sim).actifs) { const q = b.ai.m as Memoire; if (b !== a && !q.p.tireur && q.etat === 'combat' && b.targetId === c.id) { x += b.pos.x; z += b.pos.z; n++; } }
    if (n) {
      x = x / n - c.pos.x; z = z / n - c.pos.z;
      const l = Math.hypot(x, z) || 1, r = Math.max(min + 1.5, l + 5);
      m.bx = c.pos.x + (x / l) * r; m.bz = c.pos.z + (z / l) * r; m.allure = 0.8;
      m.va = Math.hypot(m.bx - a.pos.x, m.bz - a.pos.z) > 2;
      return;
    }
  }
  if (sim.chance(0.02)) m.sens = -m.sens;
  y += m.sens * 0.35; const r = Math.max(min, d) + c.radius;
  m.bx = c.pos.x + Math.sin(y) * r; m.bz = c.pos.z + Math.cos(y) * r; m.allure = 0.36;
}

/** Bouclier levé de face, baissé pendant ses attaques et après un coup lourd. */
function garder(sim: SimApi, a: Actor, m: Memoire, c: Actor, dispo: boolean, now: number) {
  const leve = dispo && now >= m.gardeA && Math.abs(wrap(yawTo(a.pos, c.pos) - a.yaw)) < 1;
  if (leve === m.garde) return;
  m.garde = leve;
  if (leve) { sim.addStatus(a, a, 'm_garde'); sim.playAnim(a, 'bloque', 0.8); } else sim.removeStatus(a, 'm_garde');
}
export function bondArriere(sim: SimApi, a: Actor, c: Actor, dist: number) {
  const m = memoire(sim, a);
  sim.runActions(a, null, [{ t: 'elan', dist, speed: 13, back: true }], { yaw: yawTo(a.pos, c.pos) });
  sim.playAnim(a, 'dash', 0.35); a.busyUntil = sim.time + 0.35; m.pause = Math.max(m.pause, sim.time + 0.5);
}

function agir(sim: SimApi, a: Actor, m: Memoire, c: Actor, d: number, now: number): boolean {
  const { soins, appuis, replis, tireur } = m.p, S = scene(sim);
  for (const ab of soins) if (pret(a, ab, now)) {
    let pire: Actor | null = null, v = 0.75;
    for (const b of S.actifs) if (!b.dead && enCombat(b) && flat(a.pos, b.pos) < ab.range) { const x = vie(b) + (b === a ? 0.25 : 0) - (b.rank !== 'normal' ? 0.1 : 0); if (x < v) { v = x; pire = b; } }
    if (pire) return lancer(sim, a, m, ab, pire);
  }
  for (const ab of appuis) if (pret(a, ab, now) && sim.chance(0.35)) {
    const releve = ab.actions.some((x) => x.t === 'special' && x.id === 'ia_releve');
    let n = 0;
    if (releve) { for (const x of S.morts) if (now - x.at < 20 && flat(x.pos, a.pos) < 18) n++; }
    else for (const b of S.actifs) if (b !== a && enCombat(b) && flat(a.pos, b.pos) < ab.range) n++;
    if (n) return lancer(sim, a, m, ab, a);
  }
  for (const ab of replis) if (d < ab.range && pret(a, ab, now) && sim.chance(tireur ? 0.5 : 0.1)) return lancer(sim, a, m, ab, c);
  if (!tireur && !m.jeton) return false;
  let o = S.ordre.get(c.id);
  if (!o) S.ordre.set(c.id, (o = { corps: 0, tir: 0 }));
  if (now < (tireur ? o.tir : o.corps)) return false;                                                     // jamais deux coups partis au même instant
  const v = vie(a) * 100;
  let choix: Attaque | null = null, total = 0;
  for (const ab of m.p.liste) {
    const u = ab.ia;
    if (d > ab.range || d < (u?.min ?? 0) || (u?.sousVie && v > u.sousVie) || !pret(a, ab, now)) continue;
    if (!m.vue && ab.range > 5) continue;
    const w = (u?.poids ?? 1) * (ab.cd > 4 ? 1.6 : 1);
    total += w;
    if (sim.rand() * total < w) choix = ab;
  }
  if (!choix) return false;
  if (Math.abs(wrap(yawTo(a.pos, c.pos) - a.yaw)) > 0.7) { m.regard = c.id; m.va = false; return true; }  // il se tourne d'abord : le dos est une ouverture
  if (!lancer(sim, a, m, choix, c)) return false;
  if (tireur) o.tir = now + 0.5; else o.corps = now + 0.42;
  return true;
}

export function lancer(sim: SimApi, a: Actor, m: Memoire, ab: Attaque, c: Actor): boolean {
  const now = sim.time, file = ab.actions.some((x) => x.t === 'teleporte' && !x.toTarget);
  const yaw = c === a ? a.yaw : wrap(yawTo(a.pos, c.pos) + (file ? Math.PI + sim.range(-0.7, 0.7) : 0));
  if (m.garde) { m.garde = false; sim.removeStatus(a, 'm_garde'); }
  // « direction » : la visée est figée dès l'annonce, pour que la forme au sol dise vrai
  const r = sim.use(a, ab, { yaw, point: { x: c.pos.x, y: c.pos.y, z: c.pos.z }, targetId: ab.target === 'direction' ? 0 : c.id });
  if (!r.ok) { m.pause = now + 0.25; return false; }
  const h = 1 + a.stats.hate / 100, dur = ((ab.cast ?? 0) + ab.lock) / h;
  if (ab.cast && ab.ia?.annonce) { sim.telegraph(a, { shape: ab.ia.annonce, pos: a.pos, yaw, delay: ab.cast / h, school: ab.school }); sim.playAnim(a, ab.anim, ab.cast / h); }
  if (m.p.def.tp.explose && ab === m.p.liste[0]) { m.releve = true; sim.after(dur - 0.1, () => { if (!a.dead && !incapable(sim, a)) sim.kill(a); else m.releve = false; }); }     // il éclate avec son coup
  m.va = false; m.pause = now + dur + sim.range(0.5, 1.4) * m.p.rythme * (m.enrage ? 0.55 : 1);
  m.suite = ab.ia?.suite ? m.p.def.abilities.find((x) => x.id === ab.ia!.suite) ?? null : null;
  if (m.suite) m.finJeton = Math.max(m.finJeton, now + dur + 2);
  else if (m.p.def.ai === 'assassin') { m.finJeton = now + dur; m.sansJeton = now + dur + 2.5; m.sens = -m.sens; }
  else if (sim.chance(0.45)) { m.finJeton = now + dur; m.sansJeton = now + dur + 1.6; }
  return true;
}

// ───────────── Fuite et retour
function fuir(sim: SimApi, a: Actor, m: Memoire, now: number) {
  m.prochaine = now + 0.2;
  const c = sim.actors.get(a.targetId) ?? sim.player;
  a.combatUntil = now + 5; m.regard = 0;
  if (now >= m.finFuite) {
    if (m.p.def.tp.voleur) { sim.emit({ t: 'annonce', text: `${a.name} s'est évanoui avec votre or.`, tone: 'info' }); sim.remove(a.id); return; }
    m.etat = 'combat'; m.echange = now; m.pause = now + 0.6; return;
  }
  if (!m.p.def.tp.voleur) {                                                                                // vers les cousins les plus proches
    let abri: Actor | null = null, dm = 48;
    for (const b of scene(sim).actifs) { const q = b.ai.m as Memoire; if (b !== a && libre(q) && q.p.def.family === m.p.def.family) { const d = flat(a.pos, b.pos); if (d < dm) { dm = d; abri = b; } } }
    if (abri && dm < 7) { sim.playAnim(a, 'cri', 0.8); a.busyUntil = now + 0.8; rameuter(sim, a, c, 22); m.finFuite = now; return; }
    if (abri) { m.bx = abri.pos.x; m.bz = abri.pos.z; m.va = true; m.allure = 1.1; viser(sim, a, m); return; }
  }
  const y = yawTo(c.pos, a.pos) + Math.sin(now * 1.3 + a.id) * 0.6;
  m.bx = a.pos.x + Math.sin(y) * 12; m.bz = a.pos.z + Math.cos(y) * 12; m.va = true; m.allure = m.p.def.tp.voleur ? 1.22 : 1.1;
  viser(sim, a, m);
}

export function repartir(sim: SimApi, a: Actor, m: Memoire) {
  m.etat = 'retour'; m.depuis = m.prochaine = sim.time; m.jeton = false; m.suite = null; m.regard = 0; a.targetId = 0; m.menace.clear(); annuler(sim, m);
  if (m.garde) { m.garde = false; sim.removeStatus(a, 'm_garde'); }
}
/** Retour au camp : intouchable et rapide, il se soigne en arrivant. */
function rentrer(sim: SimApi, a: Actor, m: Memoire, now: number) {
  m.prochaine = now + 0.2; a.iframeUntil = now + 0.35;
  const d = flat(a.pos, m.camp);
  if (d < 2.5 || now - m.depuis > 15) {
    if (d >= 2.5) { a.pos.x = a.prev.x = m.camp.x; a.pos.y = a.prev.y = m.camp.y; a.pos.z = a.prev.z = m.camp.z; }      // coincé
    m.etat = 'garde'; m.va = false; m.enrage = false; m.fuites = m.appels = 0; m.eveil = 0; m.flaneA = now + 2; a.combatUntil = 0;
    for (const id of ['m_rage', 'm_vengeur']) if (sim.status(a, id)) sim.removeStatus(a, id);
    a.hp = a.maxHp; a.rupture = 0;
    return;
  }
  m.bx = m.camp.x; m.bz = m.camp.z; m.va = true; m.allure = 1.4; viser(sim, a, m);
}

// ───────────── Cas particuliers : tas d'os, ver sous le sable
export function tomberEnTas(sim: SimApi, a: Actor, m: Memoire) {
  m.releve = true; m.etat = 'tas'; m.finSol = sim.time + 2.6; m.jeton = false; m.suite = null; annuler(sim, m);
  sim.playAnim(a, 'mort', 2.6); a.busyUntil = sim.time + 2.6;
}
function seRelever(sim: SimApi, a: Actor, m: Memoire) {
  m.etat = 'combat'; m.echange = sim.time; m.pause = sim.time + 1.2; m.prochaine = sim.time + 0.9;
  a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.35);
  sim.playAnim(a, 'apparait', 0.9); a.busyUntil = sim.time + 0.9;
}
export function plonger(sim: SimApi, a: Actor, dur: number) {
  const m = memoire(sim, a);
  m.etat = 'sol'; m.finSol = sim.time + dur; m.jeton = false; sim.addStatus(a, a, 'm_enfoui', { dur: dur + 3 });
  sim.telegraph(a, { shape: { k: 'cercle', r: 2.8 }, pos: a.pos, delay: dur + 0.85, kind: 'esquive', school: 'physique', follow: a.id, vfx: 'sable',
    effects: [{ t: 'degats', coef: 2.3, school: 'physique' }, { t: 'repousse', force: 7 }] });
}
function sousTerre(sim: SimApi, a: Actor, m: Memoire, dt: number, now: number) {
  const c = sim.actors.get(a.targetId);
  if (now < m.finSol && c && !c.dead) {
    const d = flat(a.pos, c.pos), y = yawTo(a.pos, c.pos);
    if (d > 0.4) { const v = Math.min(11, d / dt / 4); sim.move(a, Math.sin(y) * v, Math.cos(y) * v, dt); a.yaw = y; }
  } else if (now >= m.finSol + 0.85 || !c || c.dead) {
    m.etat = 'combat'; m.echange = now; m.pause = now + 1.6; m.prochaine = now;
    sim.removeStatus(a, 'm_enfoui'); sim.playAnim(a, 'apparait', 0.8); a.busyUntil = now + 0.8;
  }
}

// ───────────── Déplacement
function viser(sim: SimApi, a: Actor, m: Memoire) {
  const x = m.bx - a.pos.x, z = m.bz - a.pos.z;
  BUT.x = m.bx; BUT.y = a.pos.y; BUT.z = m.bz;
  m.cap = x * x + z * z > 1 ? chemin(sim, a, BUT) : Math.atan2(x, z);
}
const BUT = { x: 0, y: 0, z: 0 };

function bouger(sim: SimApi, a: Actor, m: Memoire, dt: number, now: number) {
  let vx = 0, vz = 0;
  const pris = !!a.cast || a.busyUntil > now, v = m.p.def.speed;
  if (!pris) {
    if (m.va) {
      const d = Math.hypot(m.bx - a.pos.x, m.bz - a.pos.z);
      if (d > 0.2) { const k = v * m.allure * Math.min(1, d / 0.9); vx = Math.sin(m.cap) * k; vz = Math.cos(m.cap) * k; }
    }
    if (m.etat === 'combat') { vx += m.sx * 5; vz += m.sz * 5; }
  }
  const k = Math.min(1, 9 * dt);
  m.vx += (vx - m.vx) * k; m.vz += (vz - m.vz) * k;
  const s2 = m.vx * m.vx + m.vz * m.vz;
  if (pris) { m.vx = m.vz = 0; return; }
  if (s2 > 0.02) sim.move(a, m.vx, m.vz, dt);
  const c = m.regard ? sim.actors.get(m.regard) : undefined;
  if (c && !(m.etat === 'combat' && m.va && m.allure === 1 && flat(a.pos, c.pos) > 10)) a.yaw = turn(a.yaw, yawTo(a.pos, c.pos), (sim.status(a, 'm_bastion') ? 1.7 : m.p.virage) * dt);
  else if (s2 > 0.1) a.yaw = turn(a.yaw, Math.atan2(m.vx, m.vz), m.p.virage * dt);
}
