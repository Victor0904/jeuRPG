// Code dédié des classes : actions « special », règles innées (Chaleur, Contraste, échos…) et talents à mécanique propre.
// Tout passe par trois portes : registry.specials (une action), registry.passives (un talent pris, sur chaque événement)
// et le système « classes » (règles innées de la classe jouée, sur chaque événement et à chaque pas).
import { registry, type Aim, type SimApi } from './api';
import { hurt } from './combat';
import { flat, wrap, yawTo } from './math';
import { refresh, type Act } from './stats';
import type { Sim } from './sim';
import type { AbilityDef, Action, Actor, Effect, School, SimEvent, Vec3 } from './types';
import { CLASSES } from '../data/classes';
import { FAMILIERS } from '../data/classes/familiers';
import { cercle, deg, st, zone } from '../data/classes/outils';
import { STATUSES } from '../data/statuses';
import { WEAPONS } from '../data/weapons';

Object.assign(registry.data.classes, CLASSES);
Object.assign(registry.data.weapons, WEAPONS);
Object.assign(registry.data.statuses, STATUSES);
Object.assign(registry.data.monsters, FAMILIERS);

type Degats = Extract<SimEvent, { t: 'degats' }>;
const { specials: S, passives: P } = registry;

// ───────────── Repères sur les capacités
const LEGERS = new Set<string>(), FINALS = new Set<string>(), LOURDS = new Set<string>();
for (const w of Object.values(WEAPONS)) {
  for (const l of w.light) LEGERS.add(l.id);
  FINALS.add(w.light[w.light.length - 1].id);
  LOURDS.add(w.heavy.id).add(w.heavyCharged.id);
}
const arme = (id: string) => LEGERS.has(id) || LOURDS.has(id);

// ───────────── Petits outils
/** mémoire de la classe, vidée quand on change de lieu */
const mem = (a: Actor): Record<string, any> => (a.ai.classe ??= {});
/** une fois par `s` secondes et par clé */
const cadence = (sim: SimApi, a: Actor, cle: string, s: number) => { const m = mem(a); if ((m[cle] ?? -99) + s > sim.time) return false; m[cle] = sim.time; return true; };
/** valeur d'un talent à code dédié (rang compris), 0 s'il n'est pas pris */
const val = (a: Actor, id: string) => { let v = 0; for (const p of (a as Act).mods?.passives ?? []) if (p.id === id) v += p.value; return v; };
const cumuls = (sim: SimApi, a: Actor, id: string) => sim.status(a, id)?.stacks ?? 0;
/** porte le statut à n cumuls au moins, et relance sa durée */
const pose = (sim: SimApi, src: Actor, dst: Actor, id: string, n: number, dur?: number) => sim.addStatus(src, dst, id, { stacks: Math.max(0, n - cumuls(sim, dst, id)), dur });
/** exactement n cumuls (0 = retiré), sans événement si rien ne change */
const regle = (sim: SimApi, a: Actor, id: string, n: number) => {
  const c = cumuls(sim, a, id);
  if (c === n) return;
  if (c > n) sim.removeStatus(a, id);
  if (n > 0) sim.addStatus(a, a, id, { stacks: c > n ? n : n - c });
};
const res = (a: Actor, n: number) => { a.res = Math.max(0, Math.min(a.maxRes, a.res + n)); };
const res2 = (a: Actor, n: number) => { a.res2 = Math.max(0, Math.min(a.maxRes2, a.res2 + n)); };
const soigne = (sim: SimApi, a: Actor, pct: number, coef = 0) => sim.apply(a, a, [{ t: 'soin', coef, pctMax: pct }]);
const couvre = (sim: SimApi, a: Actor, coef: number, dur: number) => sim.apply(a, a, [{ t: 'bouclier', coef, dur }]);
/** dégâts en plus sur une cible, en coefficient de puissance */
const bonus = (sim: SimApi, a: Actor, t: Actor, coef: number, school: School, ...plus: Effect[]) => { if (!t.dead) sim.apply(a, t, [deg(coef, school), ...plus], { dodgeable: false }); };
/** répète un montant déjà calculé (réductions et critique compris) */
const rejoue = (sim: SimApi, a: Actor, t: Actor, montant: number, school: School) => { if (!t.dead && montant >= 1) hurt(sim as Sim, a as Act, t as Act, montant, school, { pure: true }); };
/** déflagration immédiate ou annoncée autour d'un point */
const eclate = (sim: SimApi, a: Actor, pos: Vec3, r: number, school: School, vfx: string, effects: Effect[], delay = 0, onFire?: (hit: Actor[]) => void) =>
  sim.telegraph(a, { shape: cercle(r), pos: { ...pos }, delay, kind: 'allie', school, effects, vfx, onFire });
const nappe = (sim: SimApi, a: Actor, pos: Vec3, r: number, dur: number, tick: number, school: School, vfx: string, effects: Effect[]) =>
  sim.telegraph(a, { shape: cercle(r), pos: { ...pos }, delay: 0, dur, tick, kind: 'allie', school, effects, vfx });
/** trait de lumière d'un corps à l'autre */
const eclair = (sim: SimApi, de: Actor, vers: Actor, vfx: string, school: School = 'physique') => sim.emit({ t: 'eclair', from: { ...de.pos, y: de.pos.y + 1.2 }, to: { ...vers.pos, y: vers.pos.y + 1.2 }, school, vfx });
const ennemis = (sim: SimApi, a: Actor, pos: Vec3, r: number) => sim.near(pos, r).filter(t => !t.dead && sim.hostile(a, t));
/** a est-il dans le dos de t ? */
const dansLeDos = (a: Actor, t: Actor) => Math.abs(wrap(yawTo(t.pos, a.pos) - t.yaw)) > 1.75;
const effetsDe = (ab: AbilityDef | null, id: string): Effect[] => (ab?.actions.find(x => x.t === 'special' && x.id === id) as Extract<Action, { t: 'special' }> | undefined)?.effects ?? [];
const recharge = (sim: SimApi, a: Actor, id: string, s: number) => { const c = a.cds.get(id); if (c) c.ready -= s === Infinity ? Math.max(0, c.ready - sim.time) : s; };
/** la cible visée, sinon la plus proche devant */
const cible = (sim: SimApi, a: Actor, aim: Aim, r: number): Actor | undefined => {
  const t = aim.targetId ? sim.actors.get(aim.targetId) : undefined;
  if (t && !t.dead && sim.dist(a, t) <= r + 0.5) return t;
  return sim.inShape({ k: 'cone', r, angle: 120 }, a.pos, aim.yaw).filter(x => !x.dead && sim.hostile(a, x)).sort((x, y) => flat(a.pos, x.pos) - flat(a.pos, y.pos))[0];
};
const serviteurs = (sim: SimApi, a: Actor): Actor[] => { const l: Actor[] = []; for (const f of sim.actors.values()) if (f.ownerId === a.id && !f.dead && f.defId in FAMILIERS) l.push(f); return l; };
/** touche directe du joueur (un battement de poison porte l'identifiant du statut) */
const direct = (e: Degats) => !!e.ability && !(e.ability in STATUSES) && !(e.ability in registry.statuses);

// ───────────── Serviteurs
function appelle(sim: SimApi, a: Actor, def: string, n: number, dur: number, part = 1, passager = false) {
  for (let i = 0; i < n; i++) {
    const y = a.yaw + 0.9 * (i % 2 ? -1 : 1) + Math.floor(i / 2) * 0.7, x = a.pos.x + Math.sin(y) * 1.8, z = a.pos.z + Math.cos(y) * 1.8;
    const f = sim.spawn(def, { x, y: sim.space.heightAt(x, z), z }, { level: a.level, ownerId: a.id, faction: a.faction, dur, yaw: a.yaw });
    f.ai.part = part; f.ai.passager = passager;
    accorde(sim, a, f);
  }
}
/** la puissance d'un serviteur suit celle du maître, ses bonus et ses talents */
function accorde(sim: SimApi, a: Actor, f: Actor) {
  const m = a as Act, x = f as Act, proie = f.targetId ? sim.actors.get(f.targetId) : undefined;
  const school = x.def?.abilities[0].school ?? 'ombre';
  const p = m.stats.puissance * m.dmg * (1 + m.school[school] / 100) * (1 + val(a, 'fam_degats')) * (f.ai.part ?? 1) * (proie && sim.status(proie, 'proie') ? 1.25 : 1);
  if (Math.abs(p - x.base.puissance) < 0.5 && x.base.vie > 0 && f.ai.accorde) return;
  f.ai.accorde = true;
  x.base.puissance = p; x.base.vie = a.maxHp * 0.6 * (x.def?.hp ?? 1); x.base.critique = m.stats.critique; x.base.degatsCrit = m.stats.degatsCrit;
  x.base.hate = val(a, 'fam_hate'); x.base.reduction = 30;
  x.baseDmg = 0; for (const k in x.baseSchool) x.baseSchool[k as School] = 0;   // déjà comptés dans p
  refresh(x);
}
/** compagnon attitré : le précédent s'en va */
function compagnon(sim: SimApi, a: Actor, dur: number) {
  const loup = a.defId === 'sylvarque', def = loup ? 'fam_loup' : 'fam_diablotin', deux = val(a, 'fam_nombre') > 0;
  for (const f of serviteurs(sim, a)) if (f.defId === def && !f.ai.passager) sim.remove(f.id);
  appelle(sim, a, def, deux ? 2 : 1, dur, deux && loup ? 0.6 : 1);
  a.ai.compagnon = { fin: sim.time + dur, ici: true };
}
S.familier = (sim, a, _ab, _aim, n) => compagnon(sim, a, val(a, 'dem_seigneur') ? 3600 : n + val(a, 'fam_duree'));
S.colosse = (sim, a, _ab, _aim, n) => appelle(sim, a, 'fam_colosse', 1, n, 1, true);
S.meute = (sim, a, _ab, _aim, n) => appelle(sim, a, 'fam_loup', 3, n, 1, true);
S.hurlement = (sim, a, _ab, aim) => { for (const f of serviteurs(sim, a)) { sim.addStatus(a, f, 'hurlement'); if (aim.targetId) f.targetId = aim.targetId; } };
S.seve = (sim, a) => { for (const f of serviteurs(sim, a)) soigne(sim, f, 40); };

// ───────────── Guerrier
S.refus = (sim, a, _ab, _aim, n) => { const rage = a.res; a.res = 0; if (rage > 0) soigne(sim, a, rage * n); };

// ───────────── Voleur
/** dépense les points de combo : le premier est déjà payé par le coût */
function depense(sim: SimApi, a: Actor, t: Actor | undefined, garde = 0): number {
  const n = 1 + a.res2;
  a.res2 = garde;
  if (t && sim.status(t, 'contrat')) res(a, 4 * n);
  const p = val(a, 'vol_ombre');
  if (p) for (let i = 0; i < n; i++) if (sim.chance(p)) { sim.addStatus(a, a, 'ombre_suie', { dur: 1.5 }); break; }
  return n;
}
/** les attaques « special » ne passent pas par les touches du noyau : c'est ici qu'elles font sortir de l'ombre */
const demasque = (sim: SimApi, a: Actor, avant: boolean) => { if (avant) sim.removeStatus(a, 'ombre_suie'); };
S.orgue = (sim, a, ab, aim) => {
  const cache = !!sim.status(a, 'ombre_suie'), t0 = cible(sim, a, aim, 2.8), maitre = val(a, 'vol_maitre'), cinq = a.res2 >= 4;
  const fx = effetsDe(ab, 'orgue');
  sim.after(0.2, () => {
    const vus = t0 && !t0.dead ? [t0, ...sim.inShape({ k: 'cone', r: 3, angle: 100 }, a.pos, a.yaw).filter(t => t !== t0 && !t.dead && sim.hostile(a, t))] : [];
    const n = depense(sim, a, t0, maitre && cinq ? 1 : 0);
    for (const t of vus) sim.apply(a, t, fx, { ability: ab!, mul: n });
    if (maitre && cinq) sim.after(0.25, () => { for (const t of vus) if (!t.dead) sim.apply(a, t, fx, { ability: ab!, mul: n * maitre }); });
    if (!t0 || t0.dead) return;
    const poison = cumuls(sim, t0, 'poison'), gout = val(a, 'vol_gout'), noir = val(a, 'vol_noir');
    if (gout) { res(a, gout * poison); soigne(sim, a, gout); }
    if (noir && poison) { sim.removeStatus(t0, 'poison'); eclate(sim, a, t0.pos, 1.2, 'nature', 'poison', []); bonus(sim, a, t0, noir * poison, 'nature', st('poison')); }
    demasque(sim, a, cache);
  });
};
S.fil = (sim, a, ab, aim) => {
  const cache = !!sim.status(a, 'ombre_suie'), t = cible(sim, a, aim, 2.8);
  sim.after(0.18, () => {
    if (!t || t.dead) return;
    const n = depense(sim, a, t);
    sim.apply(a, t, [...effetsDe(ab, 'fil'), st('silence', { dur: 1.5 })], { ability: ab! });
    pose(sim, a, t, 'garrot', n);
    const p = val(a, 'vol_filtrempe'); if (p) sim.addStatus(a, t, 'poison', { stacks: p });
    demasque(sim, a, cache);
  });
};
S.mille = (sim, a, ab, aim, n) => {
  const fx = effetsDe(ab, 'mille'), pas = 2.4 / n;
  sim.addStatus(a, a, 'invulnerable', { dur: 2.45 });
  for (let i = 0; i < n; i++) sim.after(i * pas, () => {
    if (a.dead) return;
    const vus = ennemis(sim, a, a.pos, 9), t = (i % 3 && vus.find(x => x.id === aim.targetId)) || (vus.length ? sim.pick(vus) : undefined);
    if (!t) return;
    const y = sim.range(-Math.PI, Math.PI), d = t.radius + a.radius + 0.4;
    (sim as Sim).blink(a as Act, t.pos.x + Math.sin(y) * d - a.pos.x, t.pos.z + Math.cos(y) * d - a.pos.z);
    a.yaw = yawTo(a.pos, t.pos);
    sim.playAnim(a, (['attaque1', 'attaque2', 'attaque3', 'attaque4'] as const)[i % 4], pas);
    sim.apply(a, t, fx, { ability: ab! });
    if (i === n - 1) a.res2 = a.maxRes2;
  });
};

// ───────────── Démoniste
S.dime = (sim, a, _ab, _aim, n) => {
  const perte = Math.floor((a.hp * Math.max(0, n - val(a, 'dem_dimelegere'))) / 100);
  if (perte > 0) hurt(sim as Sim, a as Act, a as Act, Math.min(perte, a.hp - 1), 'sang', { pure: true });
};

// ───────────── Prêtre
S.verdict = (sim, a, ab, aim, pct) => {
  const t0 = cible(sim, a, aim, ab!.range), pts = 1 + a.res2, fx = effetsDe(ab, 'verdict');
  if (!t0) return;
  a.res2 = 0;
  soigne(sim, a, pct * pts);
  const ombre = val(a, 'pre_interieur'); if (ombre) couvre(sim, a, ombre * pts, 6);
  const midi = val(a, 'pre_midi'); if (midi && pts >= 5) pose(sim, a, a, 'midi', 2);
  const aube = val(a, 'pre_aube'), litanie = val(a, 'pre_litanie'), eclipse = val(a, 'pre_eclipse');
  const maudit = !!sim.status(t0, 'psaume');
  eclate(sim, a, t0.pos, 3.6, eclipse && maudit ? 'ombre' : 'sacre', 'colonne', [], 0.3, vus => {
    for (const t of vus) {
      const psaume = !!sim.status(t, 'psaume');
      sim.apply(a, t, fx, { ability: ab!, mul: pts * Math.min(1.6, 0.8 + 0.2 * vus.length) });
      if (litanie && psaume) bonus(sim, a, t, litanie * pts, 'ombre');
      if (eclipse && maudit) { bonus(sim, a, t, (fx[0] as { coef: number }).coef * pts * eclipse, 'ombre'); sim.addStatus(a, t, 'psaume'); }
    }
  });
  if (aube) sim.after(0.35, () => nappe(sim, a, t0.pos, 3, 4, 1, 'sacre', 'glyphe', [deg(aube, 'sacre')]));
};

// ───────────── Forgerune
/** la Surchauffe s'arrête sans vider la Chaleur */
const refroidit = (sim: SimApi, a: Actor) => { if (sim.status(a, 'surchauffe')) { mem(a).trempe = sim.time; sim.removeStatus(a, 'surchauffe'); } };
S.trempe = (sim, a) => refroidit(sim, a);
S.alliage = (sim, a, ab, _aim, n) => {
  refroidit(sim, a);
  const bu = (ab?.cost ?? 0) + a.res, tr = Math.max(1, Math.min(5, Math.floor(bu / 20)));
  a.res = 0;
  regle(sim, a, 'alliage', 0); sim.addStatus(a, a, 'alliage', { stacks: tr });
  couvre(sim, a, n * tr, 8);
};

// ───────────── Chronolame
/** un dégât différé tombe : talents d'écho */
function retour(sim: SimApi, a: Actor) { const v = val(a, 'chr_retour'); if (v && cadence(sim, a, 'retour', 0.15)) { res(a, v); soigne(sim, a, v / 2); } }
S.rappel = (sim, a, ab, _aim, pct) => {
  const h: { x: number; y: number; z: number; perdu: number }[] = mem(a).fil ?? [], p = h[0];
  if (p) {
    const perdu = Math.max(0, (mem(a).perdu ?? 0) - p.perdu);
    (sim as Sim).blink(a as Act, p.x - a.pos.x, p.z - a.pos.z);
    if (perdu > 0) soigne(sim, a, ((perdu * pct) / 100 / a.maxHp) * 100);
    h.length = 0;
  }
  sim.apply(a, a, effetsDe(ab, 'rappel'));
};
S.stase = (sim, a, _ab, aim, pct) => {
  const t = aim.targetId ? sim.actors.get(aim.targetId) : undefined;
  if (!t || t.dead) return;
  const note = { id: t.id, total: 0 };
  mem(a).note = note;
  if (t.rank !== 'boss') sim.addStatus(a, t, 'fige', { dur: 2.5 });
  sim.after(2.5, () => {
    if (mem(a).note === note) mem(a).note = null;
    if (t.dead || !note.total) return;
    eclate(sim, a, t.pos, 1.5, 'temps', 'stase_fin', []);
    rejoue(sim, a, t, (note.total * (pct + val(a, 'chr_interets'))) / 100, 'temps');
    retour(sim, a);
  });
};
S.avance = (sim, a, ab, _aim, n) => { for (const x of CLASSES.chronolame.abilities) if (x.id !== ab?.id) recharge(sim, a, x.id, n); };
S.minuit = (sim, a, ab, _aim, n) => {
  const fx = effetsDe(ab, 'minuit'), vus = ennemis(sim, a, a.pos, 12);
  eclate(sim, a, a.pos, 12, 'temps', 'minuit', []);
  sim.addStatus(a, a, 'invulnerable', { dur: 2.6 });
  for (const t of vus) if (t.rank !== 'boss') sim.addStatus(a, t, 'fige', { dur: 2.6 });
  for (let i = 0; i < n; i++) sim.after(2.4 + i * 0.05, () => { const l = vus.filter(t => !t.dead); if (l.length) sim.apply(a, l[i % l.length], fx, { ability: ab!, dodgeable: false }); if (i === n - 1) retour(sim, a); });
};

// ───────────── Règles innées, par capacité, à chaque touche directe du joueur
type Touche = (sim: SimApi, a: Actor, t: Actor, e: Degats) => void;
const TOUCHE: Record<string, Touche> = {
  gue_ronde: (sim, a, t) => { const n = cumuls(sim, t, 'saignement'); if (n) bonus(sim, a, t, 0.1 * n, 'physique'); },
  vol_surin: (sim, a, t) => { if (dansLeDos(a, t)) { bonus(sim, a, t, 0.4, 'physique'); res2(a, 1); } },
  vol_ronde: (sim, a) => { const m = mem(a); if (cadence(sim, a, 'ronde', 0.3)) m.rondeN = 0; if (m.rondeN < 3) { if (m.rondeN++) res(a, 9); res2(a, 1); } },
  syl_trait: (sim, a, t) => { for (const o of ennemis(sim, a, t.pos, 3.5)) if (o !== t) { eclair(sim, t, o, 'fleche'); bonus(sim, a, o, 0.9, 'physique'); } },
  dem_trait: (sim, a, t) => { if (sim.status(t, 'lepre') && cadence(sim, a, 'ame', 0.2)) res2(a, 1); },
  chr_entaille: (sim, a, t) => {
    const trois = val(a, 'chr_troisfois') > 0, large = trois && cadence(sim, a, 'plaie', 0.1), coef = 0.75 + val(a, 'chr_retard');
    for (const d of trois ? [1.2, 2.2] : [1.2]) sim.after(d, () => {
      if (t.dead) return;
      eclate(sim, a, t.pos, large ? 2.5 : 0.8, 'temps', 'plaie', [], 0, vus => { if (large) for (const v of vus) if (v !== t) bonus(sim, a, v, coef * 0.25, 'temps'); });
      bonus(sim, a, t, coef, 'temps');
      retour(sim, a);
    });
  },
  chr_aiguille: (sim, a, t, e) => { if ((t as Act).slow > 0 || (t as Act).stun || sim.status(t, 'plaie_differee')) rejoue(sim, a, t, e.amount * 0.3, 'temps'); },
};

/** auras : [classe, statut, condition, cumuls] ; vérifiées dix fois par seconde */
const AURAS: [string, string, (sim: SimApi, a: Actor, t: Actor | undefined) => boolean, (a: Actor) => number][] = [
  ['guerrier', 'citadelle', (_s, a) => a.shield > 0, a => (val(a, 'gue_citadelle') ? 1 : 0)],
  ['voleur', 'nuque', (sim, a, t) => !!t && sim.dist(a, t) < 6 && dansLeDos(a, t), a => val(a, 'vol_nuque')],
  ['pretre', 'foi', (_s, a) => a.shield > 0, a => val(a, 'pre_foi')],
  ['sylvarque', 'lointain', (sim, a, t) => !!t && sim.dist(a, t) > 10, a => val(a, 'syl_lointain')],
  ['forgerune', 'fusion', (_s, a) => a.res > 60, a => val(a, 'for_fusion')],
  ['forgerune', 'paix', (sim, a) => !!sim.status(a, 'ancrage'), a => val(a, 'for_paix')],
  ['forgerune', 'rivets', (sim, a) => !!sim.status(a, 'plaque_fonte'), a => (val(a, 'for_rivets') ? Math.round(val(a, 'for_rivets') / 0.25) : 0)],
];

registry.systems.push({
  name: 'classes',
  enter(sim) { const a = sim.player; a.ai.classe = {}; if (a.ai.compagnon) a.ai.compagnon.ici = false; },
  step(sim, dt) {
    const a = sim.player, m = mem(a), cls = a.defId;
    if (a.dead) return;
    m.dt = (m.dt ?? 0) + dt;
    if (m.dt < 0.1) return;
    const pas = m.dt; m.dt = 0;
    const t = sim.actors.get(sim.lockId || sim.softTargetId);
    for (const [c, id, si, n] of AURAS) if (c === cls) { const k = n(a); regle(sim, a, id, k && si(sim, a, t) ? k : 0); }
    if (cls === 'sylvarque' || cls === 'demoniste') {
      const c = a.ai.compagnon;                                            // le compagnon suit d'un lieu à l'autre
      if (c && !c.ici && sim.time < c.fin) compagnon(sim, a, c.fin - sim.time);
      for (const f of serviteurs(sim, a)) { accorde(sim, a, f); if (f.ai.m && f.stats.hate) f.ai.m.pause -= pas * f.stats.hate / 100; }
    }
    else if (cls === 'forgerune') {
      regle(sim, a, 'chauffe', Math.floor(a.res / 20));
      const chaud = sim.status(a, 'surchauffe');
      if (!chaud && a.res >= 100 && !sim.status(a, 'coeur_volcan')) sim.addStatus(a, a, 'surchauffe', { dur: val(a, 'for_rougeblanc') ? 9 : 5 });
      if (chaud && cadence(sim, a, 'ronge', 1)) hurt(sim as Sim, a as Act, a as Act, Math.min(a.hp - 1, a.maxHp * 0.02 * (1 - val(a, 'for_cuir'))), 'feu', { pure: true });
    } else if (cls === 'pretre') { if (sim.status(a, 'zenith')) res2(a, pas); }
    else if (cls === 'chronolame') {
      const h: { x: number; y: number; z: number; perdu: number }[] = (m.fil ??= []);
      h.push({ x: a.pos.x, y: a.pos.y, z: a.pos.z, perdu: m.perdu ?? 0 });
      if (h.length > 30) h.shift();
    }
  },
  onEvent(sim, e) {
    const a = sim.player, cls = a.defId;
    if (e.t === 'degats') {
      if (e.dst === a.id) {
        if (e.src === a.id) return;
        const s = sim.actors.get(e.src);
        if (cls === 'chronolame') mem(a).perdu = (mem(a).perdu ?? 0) + e.amount - (e.absorbed ?? 0);
        if (!s || s.dead || !e.ability || e.ability in STATUSES) return;
        if (cls === 'magicien' && sim.status(a, 'manteau_rime')) sim.addStatus(a, s, 'transi');
        if (cls === 'pretre' && sim.status(a, 'miroir')) bonus(sim, a, s, 0.6, 'sacre');
        return;
      }
      if (e.src !== a.id) return;
      const t = sim.actors.get(e.dst), m = mem(a);
      if (!t) return;
      if (cls === 'chronolame') {
        if (m.note?.id === t.id) m.note.total += e.amount;
        if (e.ability?.startsWith('chr_') && sim.status(a, 'remanence')) sim.after(0.5, () => { rejoue(sim, a, t, e.amount * (0.25 + val(a, 'chr_exposition')), 'temps'); retour(sim, a); });
      }
      if (cls === 'guerrier' && direct(e)) { m.dernier = e.ability; m.dernierId = t.id; }
      if (cls === 'sylvarque' && e.crit && direct(e) && sim.status(a, 'oeil_dessus')) res(a, 5);
      if (direct(e)) TOUCHE[e.ability!]?.(sim, a, t, e);
    } else if (e.t === 'mort') {
      const m = mem(a);
      if (a.ai.compagnon && sim.actors.get(e.id)?.ownerId === a.id && !serviteurs(sim, a).some(f => !f.ai.passager)) a.ai.compagnon = null;
      if (cls === 'guerrier' && m.dernierId === e.id && m.dernier === 'gue_curee' && e.killer === a.id) res(a, 28);
      if (cls === 'voleur' && m.contrat === e.id && sim.time < m.contratFin) { res2(a, 5); recharge(sim, a, 'vol_contrat', Infinity); }
    } else if (e.t === 'statut' && e.on) {
      if (cls === 'voleur' && e.status === 'contrat') { mem(a).contrat = e.id; mem(a).contratFin = sim.time + 12; }
      if (e.status === 'transi' && e.stacks >= 5) {
        const t = sim.actors.get(e.id);
        if (!t || t === a || t.dead || cumuls(sim, t, 'transi') < 5) return;
        sim.removeStatus(t, 'transi'); sim.addStatus(a, t, 'gel');
        const z = val(a, 'mag_zero'); if (z) eclate(sim, a, t.pos, 2.5, 'givre', 'nova', [deg(z, 'givre', 3)]);
      }
    } else if (e.t === 'statut' && e.status === 'surchauffe' && cls === 'forgerune' && mem(a).trempe !== sim.time) a.res = 0;
    else if (e.t === 'lance' && e.id === a.id && cls === 'magicien' && e.ability.startsWith('mag_') && e.ability !== 'mag_resonance') {
      const m = mem(a), ecole = CLASSES.magicien.abilities.find(x => x.id === e.ability)?.school ?? 'feu';
      if (m.ecole && m.ecole !== ecole) {
        sim.addStatus(a, a, 'contraste');
        const v = val(a, 'mag_contraste'); if (v) { pose(sim, a, a, 'contraste_vif', v); res(a, 2 * v); }
      }
      m.ecole = ecole;
    }
  },
});

// ───────────── Talents : fabriques
type Passif = (sim: SimApi, a: Actor, e: SimEvent, v: number) => void;
/** touche directe portée par le joueur ; quand = filtre sur la capacité */
const surTouche = (quand: (id: string) => boolean, f: (sim: SimApi, a: Actor, t: Actor, v: number, e: Degats) => void): Passif => (sim, a, e, v) => {
  if (e.t !== 'degats' || e.src !== a.id || e.dst === a.id || !direct(e) || !quand(e.ability!)) return;
  const t = sim.actors.get(e.dst); if (t) f(sim, a, t, v, e);
};
const surLance = (ids: string[], f: (sim: SimApi, a: Actor, v: number, e: Extract<SimEvent, { t: 'lance' }>) => void): Passif => (sim, a, e, v) => { if (e.t === 'lance' && e.id === a.id && ids.includes(e.ability)) f(sim, a, v, e); };
/** coup reçu d'un ennemi (pas les battements de poison) */
const surBlessure = (f: (sim: SimApi, a: Actor, src: Actor, v: number, e: Degats) => void): Passif => (sim, a, e, v) => {
  if (e.t !== 'degats' || e.dst !== a.id || e.src === a.id || !direct(e)) return;
  const s = sim.actors.get(e.src); if (s) f(sim, a, s, v, e);
};
const surServiteur = (f: (sim: SimApi, a: Actor, fam: Actor, t: Actor, v: number, e: Degats) => void): Passif => (sim, a, e, v) => {
  if (e.t !== 'degats' || e.src === a.id || !e.ability) return;
  const x = sim.actors.get(e.src), t = sim.actors.get(e.dst); if (x && t && x.ownerId === a.id && x.defId in FAMILIERS) f(sim, a, x, t, v, e);
};
const est = (...ids: string[]) => (id: string) => ids.includes(id);
const final = (id: string) => FINALS.has(id);
/** le sort suivant part tout de suite et rend son coût ; un cumul du statut par sort */
const immediat = (sort: string, statut: string): Passif => (sim, a, e) => {
  if ((e.t !== 'incante' && e.t !== 'lance') || e.id !== a.id || e.ability !== sort || !sim.status(a, statut)) return;
  if (e.t === 'incante') { if (a.cast) a.cast.end = sim.time; }
  else { res(a, sim.resolve(a, sort).cost ?? 0); regle(sim, a, statut, cumuls(sim, a, statut) - 1); }
};
const ensemble = (...l: Passif[]): Passif => (sim, a, e, v) => { for (const f of l) f(sim, a, e, v); };

// ── Guerrier
P.gue_moisson = surTouche(est('gue_ronde'), (sim, a, t, v) => { const m = mem(a); if (cadence(sim, a, 'moisson', 0.3)) m.moissonN = 0; const n = Math.min(8 - m.moissonN, v * cumuls(sim, t, 'saignement')); if (n > 0) { m.moissonN += n; res(a, n); } });
P.gue_bain = surLance(['gue_balafre'], (sim, a, v) => hurt(sim as Sim, a as Act, a as Act, Math.min(a.hp - 1, (a.maxHp * v) / 100), 'sang', { pure: true }));
P.gue_riposte = (sim, a, e, v) => { if ((e.t === 'parade' && e.id === a.id) || (e.t === 'degats' && e.dst === a.id && e.src !== a.id && direct(e))) pose(sim, a, a, 'riposte', v); };
P.gue_pointes = surBlessure((sim, a, s, v) => { if (sim.status(a, 'muraille')) bonus(sim, a, s, v, 'physique'); });
P.gue_ecorce = surTouche(final, (sim, a, _t, v) => { if (cadence(sim, a, 'ecorce', 0.4)) couvre(sim, a, v, 5); });
P.gue_citadelle = surTouche(id => LEGERS.has(id), (sim, a, _t, v) => { if (a.shield > 0 && cadence(sim, a, 'fer', 0.2)) eclate(sim, a, a.pos, 3, 'physique', 'onde', [deg(v)]); });
P.gue_charroi = (sim, a, e, v) => { if (((e.t === 'roulade' || e.t === 'dash') && e.id === a.id) || (e.t === 'lance' && e.id === a.id && (e.ability === 'gue_belier' || e.ability === 'gue_chute'))) pose(sim, a, a, 'charroi', v); };

// ── Voleur
P.vol_mauvaisair = (sim, a, e, v) => {
  if (e.t === 'statut' && e.status === 'poison' && e.on) { const t = sim.actors.get(e.id); if (t && t !== a) t.ai.poisonFin = sim.time + 8; }
  else if (e.t === 'mort') { const t = sim.actors.get(e.id); if (t && t.ai.poisonFin > sim.time) eclate(sim, a, e.pos, 4, 'nature', 'poison', [deg(v, 'nature'), st('poison', { stacks: 2 })]); }
};
P.vol_occasion = surTouche(() => true, (sim, a, t, v, e) => { if (e.crit && dansLeDos(a, t) && cadence(sim, a, 'occasion', 1)) res(a, v); });
P.vol_ombre = surLance(['vol_pas'], (sim, a) => sim.addStatus(a, a, 'ombre_suie', { dur: 1.5 }));
P.vol_cadence = surTouche(final, (sim, a, _t, v) => { if (cadence(sim, a, 'cadence', 0.4)) pose(sim, a, a, 'cadence', Math.min(3 * v, cumuls(sim, a, 'cadence') + v)); });
P.vol_garde = surLance(['vol_sangfroid'], (sim, a, v) => sim.addStatus(a, a, 'sang_froid', { dur: 5 + v }));
P.vol_double = (sim, a, e, v) => { if (e.t === 'statut' && e.on && e.status === 'contrat') { const t = sim.actors.get(e.id); if (t) pose(sim, a, t, 'contrat_double', v); } };

// ── Magicien
P.mag_bouffee = ensemble(
  surTouche(est('mag_brandon'), (sim, a, _t, v) => { if (cadence(sim, a, 'bouffee', 0.2) && sim.chance(v)) sim.addStatus(a, a, 'bouffee'); }),
  immediat('mag_brandon', 'bouffee'));
P.mag_retour = surTouche(id => id.startsWith('mag_'), (sim, a, t, v, e) => { if (e.crit && e.school === 'feu' && cadence(sim, a, 'retour', 1)) eclate(sim, a, t.pos, 2.5, 'feu', 'explosion', [deg(v, 'feu')]); });
P.mag_cendre = surBlessure((sim, a, s, v) => { if (sim.status(s, 'brulure') && cadence(sim, a, 'cendre', 2)) couvre(sim, a, v, 6); });
P.mag_brasier = surTouche(est('mag_brandon'), (sim, a, t, v) => { if (cumuls(sim, t, 'brulure') >= 3 && cadence(sim, a, 'brasier', 0.15)) { sim.removeStatus(t, 'brulure'); eclate(sim, a, t.pos, 3.5, 'feu', 'explosion', [deg(v, 'feu', 2), st('brulure')]); } });
P.mag_verglas = (sim, a, e, v) => { if (e.t === 'statut' && e.on && (e.status === 'transi' || e.status === 'gel')) { const t = sim.actors.get(e.id); if (t && t !== a) pose(sim, a, t, 'verglas', v); } };
P.mag_cuirasse = (sim, a, e, v) => {
  const m = mem(a);
  if (e.t === 'statut' && e.id === a.id && e.status === 'manteau_rime' && e.on) m.cuirasse = true;
  else if (m.cuirasse && e.t === 'statut' && e.id === a.id && !e.on && (e.status === 'bouclier' || e.status === 'manteau_rime')) { m.cuirasse = false; eclate(sim, a, a.pos, 5, 'givre', 'nova', [deg(v, 'givre', 2), st('gel', { dur: 1 })]); }
};
P.mag_sources = surTouche(arme, (sim, a, _t, v) => { if (cadence(sim, a, 'sources', 0.1)) res(a, v); });
P.mag_triade = (sim, a, e, v) => {
  if (e.t !== 'lance' || e.id !== a.id || !e.ability.startsWith('mag_') || e.ability === 'mag_resonance') return;
  const m = mem(a), ecole = CLASSES.magicien.abilities.find(x => x.id === e.ability)?.school ?? 'feu', l: School[] = (m.triade ??= []);
  if (l.includes(ecole)) l.splice(0, l.indexOf(ecole) + 1);
  l.push(ecole);
  if (l.length < 3) return;
  l.length = 0; res(a, 10);
  const t = sim.actors.get(e.target) ?? sim.actors.get(sim.softTargetId);
  (['feu', 'givre', 'arcane'] as const).forEach((s, i) => sim.shoot(a, { yaw: (t ? yawTo(a.pos, t.pos) : e.yaw) + (i - 1) * 0.7, speed: 18, radius: 0.4, range: 34, homing: 7, targetId: t?.id, effects: [deg(v, s, 1)], school: s, vfx: 'trait' }));
};

// ── Démoniste
const lepreux = (sim: SimApi, e: SimEvent) => { if (e.t === 'statut' && e.on && e.status === 'lepre') { const t = sim.actors.get(e.id); if (t) t.ai.lepreFin = sim.time + 12; return t; } };
P.dem_agonie = surTouche(est('dem_trait'), (sim, a, t, v) => pose(sim, a, t, 'agonie', Math.min(5 * v, cumuls(sim, t, 'agonie') + v)));
P.dem_langueur = (sim, a, e, v) => { const t = lepreux(sim, e); if (t) pose(sim, a, t, 'langueur', v); };
P.dem_glaneur = (sim, a, e, v) => { lepreux(sim, e); if (e.t === 'mort' && sim.actors.get(e.id)?.ai.lepreFin > sim.time) { res2(a, 1); soigne(sim, a, v); } };
P.dem_grandmal = surTouche(est('dem_trait'), (sim, a, t, v) => {
  if (!sim.status(t, 'lepre')) return;
  bonus(sim, a, t, v, 'ombre');
  const sain = ennemis(sim, a, t.pos, 8).filter(x => !sim.status(x, 'lepre')).sort((x, y) => flat(t.pos, x.pos) - flat(t.pos, y.pos))[0];
  if (sain) { eclair(sim, t, sain, 'ame', 'ombre'); sim.addStatus(a, sain, 'lepre'); }
});
P.dem_festin = surServiteur((sim, a, _f, _t, v) => { res(a, v); soigne(sim, a, v); });
P.dem_fouet = surLance(['dem_comete', 'dem_masque'], (sim, a, v) => { const l = serviteurs(sim, a); if (!l.length) return; for (const f of l) pose(sim, a, f, 'fouet', v); pose(sim, a, a, 'fouet_maitre', v); });
P.dem_chair = surBlessure((sim, a, _s, v, e) => { const f = serviteurs(sim, a)[0]; if (!f || a.hp <= 0) return; const n = (e.amount - (e.absorbed ?? 0)) * v; a.hp = Math.min(a.maxHp, a.hp + n); hurt(sim as Sim, a as Act, f as Act, n, 'ombre', { pure: true }); });
P.dem_seigneur = surTouche(est('dem_trait', 'dem_comete'), (sim, a, t, v, e) => { for (const f of serviteurs(sim, a)) sim.after(0.25, () => { if (f.dead || t.dead) return; eclair(sim, f, t, 'ame', 'feu'); rejoue(sim, a, t, e.amount * v, 'feu'); }); });
P.dem_sillage = surTouche(est('dem_comete'), (sim, a, t, v) => { if (cadence(sim, a, 'sillage', 0.5)) nappe(sim, a, t.pos, 3, 4, 1, 'feu', 'lave', [deg(v, 'feu')]); });
P.dem_fracture = surTouche(est('dem_comete'), (sim, a, t, v) => pose(sim, a, t, 'fracture', v));

// ── Prêtre
P.pre_epines = surBlessure((sim, a, s, v, e) => { if (a.shield > 0 || e.absorbed) bonus(sim, a, s, v, 'sacre'); });
P.pre_cathedrale = (sim, a, e, v) => {
  if (e.t !== 'statut' || e.id !== a.id) return;
  const m = mem(a);
  if (e.status === 'voeu' && e.on) m.cathedrale = true;
  else if (m.cathedrale && !e.on && (e.status === 'bouclier' || e.status === 'voeu')) {
    m.cathedrale = false;
    eclate(sim, a, a.pos, 6, 'sacre', 'nova', [deg(v, 'sacre', 5)]);
    nappe(sim, a, a.pos, 5, 5, 1, 'sacre', 'glyphe', [deg(0.38, 'sacre')]);
  }
};
P.pre_aveux = surTouche(id => id.startsWith('pre_'), (sim, a, t, v, e) => { if (e.school === 'sacre' && sim.status(t, 'psaume')) rejoue(sim, a, t, e.amount * v, 'ombre'); });
P.pre_midi = immediat('pre_semonce', 'midi');
P.pre_profond = surTouche(est('pre_cloitre'), (sim, a, t, v) => sim.addStatus(a, t, 'peur', { dur: v }));

// ── Sylvarque
P.syl_ricochet = surTouche(est('syl_trait'), (sim, a, t, v) => {
  const o = ennemis(sim, a, t.pos, 9).filter(x => x !== t).sort((x, y) => flat(t.pos, x.pos) - flat(t.pos, y.pos))[0];
  sim.after(0.22, () => { if (o) { eclair(sim, t, o, 'fleche'); bonus(sim, a, o, v, 'physique'); } else bonus(sim, a, t, v / 2, 'physique'); });
});
P.syl_plume = ensemble(
  surTouche(est('syl_trait'), (sim, a, _t, _v, e) => { if (e.crit && cadence(sim, a, 'plume', 7)) { sim.addStatus(a, a, 'plume'); recharge(sim, a, 'syl_racine', Infinity); } }),
  immediat('syl_racine', 'plume'));
P.syl_flair = (sim, a, e, v) => { if (e.t === 'statut' && e.on && e.status === 'proie') { const t = sim.actors.get(e.id); if (t) pose(sim, a, t, 'flair', v); } };
P.syl_peau = surServiteur((sim, a, _f, _t, v) => soigne(sim, a, v));
P.syl_crocs = surServiteur((sim, a, _f, t, v) => { if (sim.chance(v)) sim.addStatus(a, t, 'saignement'); });
P.syl_coeur = ensemble(
  surServiteur((_s, a, _f, _t, v) => res(a, v)),
  surTouche(() => true, (sim, a, t, _v, e) => {
    if (!e.crit || !cadence(sim, a, 'coeur', 1)) return;
    const f = serviteurs(sim, a).find(x => sim.dist(x, t) < 5);
    if (f) { sim.playAnim(f, 'morsure', 0.5); sim.apply(f, t, FAMILIERS.fam_loup.abilities[0].actions.flatMap(x => ('effects' in x ? x.effects ?? [] : [])), { ability: FAMILIERS.fam_loup.abilities[0] }); }
  }));
P.syl_barbes = surTouche(arme, (sim, a, t, v) => { if (sim.chance(v)) sim.addStatus(a, t, 'epine'); });
P.syl_profondes = surTouche(est('syl_ronces'), (sim, a, t, v) => pose(sim, a, t, 'racines_profondes', v));
P.syl_semis = surLance(['syl_racine', 'syl_bond'], (sim, a, v, e) => { const t = e.ability === 'syl_racine' ? sim.actors.get(e.target) : a; if (t) nappe(sim, a, t.pos, 2.5, 4, 0.5, 'nature', 'ronces', [deg(v, 'nature'), st('ronces')]); });
P.syl_foret = ensemble(
  surLance(['syl_ronces'], (sim, a, v, e) => sim.runActions(a, sim.resolve(a, 'syl_ronces'), [zone('soi', cercle(4), [deg(v, 'nature'), st('ronces')], { dur: 6, tick: 0.5, follow: true, vfx: 'ronces' })], { yaw: e.yaw })),
  surTouche(est('syl_ronces'), (_s, a) => res(a, 1)));

// ── Forgerune
/** gerbe de lave des coups d'arme : ultime et Rouge blanc */
const gerbe: Touche = (sim, a, t) => {
  const v = sim.status(a, 'coeur_volcan') ? 0.28 : 0, w = sim.status(a, 'surchauffe') ? val(a, 'for_rougeblanc') : 0;
  if (v + w > 0 && cadence(sim, a, 'gerbe', 0.2)) eclate(sim, a, t.pos, 3, 'feu', 'lave', [deg(v + w, 'feu')]);
};
for (const id of [...LEGERS, ...LOURDS]) TOUCHE[id] = (sim, a, t, e) => { if (a.defId === 'forgerune') gerbe(sim, a, t, e); };
const ecrit = (sim: SimApi, a: Actor) => { const v = val(a, 'for_ecriture'); if (v && cadence(sim, a, 'ecriture', 0.3)) pose(sim, a, a, 'ecriture', Math.min(3 * v, cumuls(sim, a, 'ecriture') + v)); };
P.for_ecriture = surTouche(est('for_rune'), (sim, a) => ecrit(sim, a));
P.for_marge = surTouche(est('for_enclume', 'for_lingot'), (sim, a, t, v) => { if (cadence(sim, t, 'marge', 3)) bonus(sim, a, t, v, 'arcane'); });
P.for_attise = surTouche(est('for_frappe'), (sim, a, t, v) => { if (cumuls(sim, t, 'brulure') >= 3 && cadence(sim, a, 'attise', 0.3)) res(a, v); });
P.for_oeuvre = surTouche(final, (sim, a, t, v) => { if (cadence(sim, a, 'oeuvre', 0.5)) eclate(sim, a, t.pos, 3, 'feu', 'rune', [deg(v, 'feu', 2)], 0.5, () => ecrit(sim, a)); });
P.for_rivets = surBlessure((sim, a, s, v) => { if (sim.status(a, 'plaque_fonte')) bonus(sim, a, s, v, 'physique'); });
P.for_rebond = surTouche(final, (sim, a, _t, v) => { if (cadence(sim, a, 'rebond', 0.4)) { recharge(sim, a, 'for_enclume', v); recharge(sim, a, 'for_fonte', v); } });
P.for_coquille = (sim, a, e, v) => { if (e.t === 'lance' && e.id === a.id && e.ability.startsWith('for_')) { const c = sim.resolve(a, e.ability).cost ?? 0; if (c) couvre(sim, a, v * c, 5); } };
P.for_pilon = surTouche(id => LOURDS.has(id), (sim, a, t, v) => { if (a.res >= 15 && cadence(sim, a, 'pilon', 0.3)) { res(a, -15); eclate(sim, a, t.pos, 3.5, 'physique', 'onde', [deg(v, 'physique', 5)]); } });

// ── Chronolame
P.chr_cadran = surTouche(final, (sim, a, t, v) => { if (cadence(sim, a, 'cadran', 0.4)) sim.after(0.5, () => { bonus(sim, a, t, v, 'temps'); retour(sim, a); }); });
P.chr_dette = surBlessure((sim, a, _s, v, e) => { const n = (e.amount - (e.absorbed ?? 0)) * v; if (n > 0) sim.after(3, () => { if (!a.dead) soigne(sim, a, (n / a.maxHp) * 100); }); });
P.chr_croisee = (sim, a, e, v) => { if (e.t === 'statut' && e.on && ['sablier', 'plaie_differee', 'ralenti', 'fige'].includes(e.status)) { const t = sim.actors.get(e.id); if (t && t !== a) pose(sim, a, t, 'croisee', v); } };
P.chr_creancier = (sim, a, e, v) => {
  const m = mem(a);
  if (e.t === 'lance' && e.id === a.id && ['chr_sablier', 'chr_stase', 'chr_rappel'].includes(e.ability)) { if (!sim.status(a, 'paradoxe')) m.creance = 0; sim.addStatus(a, a, 'paradoxe'); }
  else if (e.t === 'degats' && e.src === a.id && e.dst !== a.id && sim.status(a, 'paradoxe')) { m.creance += e.amount; m.debiteur = e.dst; }
  else if (e.t === 'statut' && e.id === a.id && e.status === 'paradoxe' && !e.on && m.creance > 0) {
    const t = sim.actors.get(m.debiteur), n = (m.creance * v) / 100; m.creance = 0;
    if (t && !t.dead) { eclate(sim, a, t.pos, 1.5, 'temps', 'stase_fin', []); rejoue(sim, a, t, n, 'temps'); retour(sim, a); }
  }
};
P.chr_tournis = (sim, a, e, v) => { if (e.t === 'statut' && e.id === a.id && e.status === 'celerite') regle(sim, a, 'tournis', e.on ? e.stacks * v : 0); };
P.chr_pointe = ensemble(
  (sim, a, e) => { if (e.t === 'statut' && e.id === a.id && e.status === 'celerite' && e.stacks >= 8 && !sim.status(a, 'pointe') && cadence(sim, a, 'pointe', 5)) { sim.addStatus(a, a, 'pointe'); recharge(sim, a, 'chr_salve', Infinity); } },
  (sim, a, e) => { if (e.t === 'lance' && e.id === a.id && e.ability === 'chr_salve') mem(a).salve = sim.status(a, 'pointe') ? sim.time + 1.3 : 0; },
  immediat('chr_salve', 'pointe'),
  surTouche(est('chr_salve'), (sim, a, t, v, e) => { if ((mem(a).salve ?? 0) > sim.time) rejoue(sim, a, t, e.amount * v, 'temps'); }));
