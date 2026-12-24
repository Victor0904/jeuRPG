// Acteur interne, statistiques, talents compilés et capacités modifiées par les talents.
import { registry } from './api';
import { basePower, heroHp, mobDmg, mobHp, RANKS, ZERO } from './curves';
import { gearEffects, gearStats } from './inventory';
import { clamp } from './math';
import type { AbilityDef, Action, Actor, Effect, MonsterDef, School, Shape, StatKey, StatMod, Stats, StatusDef, StatusInst, TalentEffect, Vec3 } from './types';
import type { Sim } from './sim';

export const SCHOOLS: School[] = ['physique', 'feu', 'givre', 'arcane', 'ombre', 'sacre', 'nature', 'sang', 'foudre', 'temps'];
const STAT_KEYS = Object.keys(ZERO) as StatKey[];

export type Proc = Extract<TalentEffect, { t: 'declenche' }> & { rank: number; next: number };
/** Talents, pouvoirs et ensembles du joueur, prêts à l'emploi. */
export class Mods {
  caps: (Extract<TalentEffect, { t: 'cap' }> & { rank: number })[] = [];
  adds: { ability: string; effects: Effect[]; rank: number }[] = [];
  procs: Proc[] = [];
  unlocked = new Set<string>();
  passives: { id: string; value: number }[] = [];
  /** capacités de base (classe, ultime, arme) puis leur version modifiée */
  book = new Map<string, AbilityDef>();
  cache = new Map<string, AbilityDef>();
}

/** Déplacement imposé : charge, bond, recul. */
export interface Elan { x: number; z: number; left: number; speed: number; ctx: Ctx | null; hit: Effect[] | null; r: number; done: number[]; mul: number; targetId: number }
/** Une utilisation de capacité : sert à n'accorder les gains qu'une fois, à la première touche. */
export interface Ctx { ab: AbilityDef | null; gained: boolean; mul: number; seq: number;
  /** action volontaire : l'interruption de l'acteur annule ses coups différés, et ses touches déclenchent les talents */
  bind: boolean }

export class Act implements Actor {
  defId = ''; name = ''; level = 1; affixes: string[] = [];
  rank: Actor['rank'] = 'normal'; faction: Actor['faction'] = 'ennemi';
  prev: Vec3; vel: Vec3 = { x: 0, y: 0, z: 0 }; yaw = 0; prevYaw = 0; pitch = 0; radius = 0.4; height = 1.8; scale = 1;
  onGround = true; loco: Actor['loco'] = 'repos'; speedMul = 1;
  hp = 1; maxHp = 0; shield = 0; res = 0; maxRes = 0; res2 = 0; maxRes2 = 0; stamina = 100;
  rupture = 0; maxRupture = 0; rompuUntil = 0;
  stats: Stats = { ...ZERO }; statuses: StatusInst[] = []; cds = new Map<string, { ready: number; charges: number }>();
  cast: Actor['cast'] = null; busyUntil = 0;
  anim: Actor['anim'] = { tag: 'apparait', seq: 0, at: 0, dur: 0 };
  iframeUntil = 0; blocking = false; parryUntil = 0;
  targetId = 0; ownerId = 0; combatUntil = 0; dead = false; diedAt = 0; spawnedAt = 0;
  ai: Record<string, any> = {};

  // ── interne au noyau
  def: MonsterDef | null = null;
  mods: Mods | null = null;
  base: Stats = { ...ZERO };            // avant statuts
  baseDmg = 0; baseSchool: Record<School, number> = zeroSchools(); // % de dégâts, avant statuts
  dmg = 1; school: Record<School, number> = zeroSchools();       // après statuts : multiplicateur global, % par école
  taken = 1; slow = 0; stun = false; root = false; silence = false; fear = false; invul = false; stealth = false; unstoppable = false;
  seq = 0;                              // change quand l'action en cours est annulée
  moveMul = 1;                          // vitesse permise pendant l'action en cours
  dodgeAt = -9;                         // début de la dernière esquive
  blockAt = -9;                         // début du blocage (parade au bouclier)
  kx = 0; kz = 0;                       // élan de repousse, m/s
  elan: Elan | null = null;
  shieldUntil = 0; endAt = Infinity; moved = -1; gone = false; ruptureAt = 0; peelAt = 0;
  dr = 0; drUntil = 0; immuneMsgAt = 0; fearYaw = 0;
  leech = 0; leechAt = 0; flinchAt = 0; stride = 0;
  steerAt = 0; steerYaw = 0; steerSide = 1; detour = false;
  every: number[] = [];                 // prochain déclenchement des affixes périodiques
  // grille spatiale
  cell = 0; next = -1; cx = 0; cz = 0;

  constructor(public id: number, public kind: Actor['kind'], public pos: Vec3) { this.prev = { ...pos }; }
}
function zeroSchools(): Record<School, number> { return { physique: 0, feu: 0, givre: 0, arcane: 0, ombre: 0, sacre: 0, nature: 0, sang: 0, foudre: 0, temps: 0 }; }

/** Statuts dont le noyau a besoin même sans les données du jeu. */
const BUILTIN: Record<string, StatusDef> = {
  rompu: { id: 'rompu', name: 'Rompu', desc: 'Garde brisée : subit 60 % de dégâts en plus.', icon: 'statut/rompu', kind: 'debuff', dur: 6, stun: true, taken: 60 },
  elan_parfait: { id: 'elan_parfait', name: 'Instant parfait', desc: 'Esquive parfaite : dégâts +20 %.', icon: 'statut/elan_parfait', kind: 'buff', dur: 4, mods: [{ stat: 'degats', add: 20 }] },
  etourdi: { id: 'etourdi', name: 'Étourdi', desc: 'Sonné : ne peut plus agir.', icon: 'statut/etourdi', kind: 'debuff', dur: 1.5, stun: true },
  invulnerable: { id: 'invulnerable', name: 'Intouchable', desc: 'Aucun coup ne porte.', icon: 'statut/invulnerable', kind: 'buff', dur: 2, invulnerable: true },
  bouclier: { id: 'bouclier', name: 'Bouclier', desc: 'Une protection absorbe les dégâts.', icon: 'statut/bouclier', kind: 'buff', dur: 8 },
};
const missing = new Set<string>();
export function statusDef(id: string): StatusDef | undefined {
  const d = registry.data.statuses[id] ?? registry.statuses[id] ?? BUILTIN[id];
  if (!d && !missing.has(id)) { missing.add(id); console.warn(`Statut inconnu : ${id}`); }
  return d;
}

// ───────────── Statistiques
const mulAcc: Record<string, number> = {};
function addMod(a: Stats, m: StatMod, k: number, o: { dmg: number; school: Record<School, number> }) {
  if (m.stat === 'degats') o.dmg += ((m.add ?? 0) + (m.mul ?? 0)) * k;
  else if (m.stat in o.school) o.school[m.stat as School] += ((m.add ?? 0) + (m.mul ?? 0)) * k;
  else {
    const s = m.stat as StatKey;
    if (m.add) a[s] += m.add * k;
    if (m.mul) mulAcc[s] = (mulAcc[s] ?? 0) + m.mul * k;
  }
}
const applyMul = (a: Stats) => { for (const k of STAT_KEYS) if (mulAcc[k]) { a[k] *= 1 + mulAcc[k] / 100; mulAcc[k] = 0; } };
const acc = { dmg: 0, school: zeroSchools() };

/** Base du héros : niveau, équipement, talents. Reconstruit aussi le livre de capacités. */
function heroBase(s: Sim, a: Act) {
  const st = s.state, cls = s.cls, b = a.base, m = new Mods(), gear = gearStats(st);
  a.level = st.level;
  Object.assign(b, ZERO);
  for (const k of STAT_KEYS) b[k] += gear[k] ?? 0;
  b.puissance += basePower(st.level); b.vie += heroHp(st.level) * 0.6; b.armure *= cls.armorMul;
  acc.dmg = 0; for (const k of SCHOOLS) acc.school[k] = 0;
  const old = a.mods, take = (e: TalentEffect, rank: number) => {
    if (e.t === 'stat') addMod(b, e.mod, rank, acc);
    else if (e.t === 'cap') m.caps.push({ ...e, rank });
    else if (e.t === 'ajout') m.adds.push({ ability: e.ability, effects: e.effects, rank });
    else if (e.t === 'declenche') m.procs.push({ ...e, rank, next: old?.procs[m.procs.length]?.next ?? 0 });
    else if (e.t === 'debloque') m.unlocked.add(e.ability);
    else m.passives.push({ id: e.id, value: e.value * rank });
  };
  for (const t of cls.talents) { const r = st.talents[t.id] ?? 0; if (r > 0) for (const e of t.effects) take(e, r); }
  for (const e of gearEffects(st)) take(e, 1);
  applyMul(b); b.vie *= cls.hpMul;
  a.baseDmg = acc.dmg; for (const k of SCHOOLS) a.baseSchool[k] = acc.school[k];
  a.maxRes = cls.res.max; a.maxRes2 = cls.res2?.max ?? 0;
  for (const ab of cls.abilities) m.book.set(ab.id, ab);
  m.book.set(cls.ult.id, cls.ult);
  const w = s.weapon, magic = cls.ecole && (w.type === 'baton' || w.type === 'baguette') ? cls.ecole : null;
  for (const ab of [...w.light, w.heavy, w.heavyCharged, w.art]) m.book.set(ab.id, magic ? recolor(ab, magic) : ab);
  a.mods = m;
}
const recolor = (ab: AbilityDef, school: School): AbilityDef => JSON.parse(JSON.stringify(ab), (k, v) => (k === 'school' && v === 'arcane' ? school : v));

/** Difficulté des instances : [vie, dégâts] en héroïque, puis par palier de Faille au-delà du premier (cumulé). */
const HEROIC = [1.35, 1.25], TIER = [1.12, 1.06];
function monsterBase(s: Sim, a: Act) {
  const d = a.def!, R = RANKS[a.rank], b = a.base, k = (i: number) => (a.faction === 'ennemi' && s.dungeon ? (s.heroic ? HEROIC[i] : 1) * TIER[i] ** Math.max(0, s.tier - 1) : 1);
  Object.assign(b, ZERO);
  b.critique = 0; b.puissance = mobDmg(a.level) * d.dmg * R.dmg * k(1); b.vie = mobHp(a.level) * d.hp * R.hp * k(0); b.armure = d.armor ?? 0;
}

export function recompute(s: Sim, a: Act) {
  if (a === s.player) heroBase(s, a);
  else if (a.def) monsterBase(s, a);
  refresh(a);
}

/** Applique les statuts par-dessus la base. */
export function refresh(a: Act) {
  const o = a.stats;
  for (const k of STAT_KEYS) o[k] = a.base[k];
  acc.dmg = a.baseDmg; for (const k of SCHOOLS) acc.school[k] = a.baseSchool[k];
  a.stun = a.root = a.silence = a.fear = a.invul = a.stealth = a.unstoppable = false;
  let taken = 1, free = 1;
  for (const st of a.statuses) {
    const d = st.def;
    if (d.mods) for (const m of d.mods) addMod(o, m, st.stacks, acc);
    if (d.taken) taken *= Math.max(0.1, 1 + (d.taken * st.stacks) / 100);
    if (d.slow) free *= 1 - clamp(d.slow * st.stacks, 0, 90) / 100;
    a.stun ||= !!d.stun; a.root ||= !!d.root; a.silence ||= !!d.silence; a.fear ||= !!d.fear;
    a.invul ||= !!d.invulnerable; a.stealth ||= !!d.stealth; a.unstoppable ||= !!d.unstoppable;
  }
  applyMul(o);
  a.dmg = Math.max(0.1, 1 + acc.dmg / 100); for (const k of SCHOOLS) a.school[k] = acc.school[k];
  a.taken = taken;
  if (a.rank === 'boss') free = 1 - (1 - free) * 0.4;           // un boss se laisse peu ralentir
  a.slow = a.unstoppable ? 0 : 1 - Math.max(0.2, free);
  a.speedMul = Math.max(0.2, 1 + o.vitesse / 100) * (1 - a.slow);
  o.hate = clamp(o.hate, -60, 120); o.reduction = Math.min(75, o.reduction);
  const max = Math.max(1, Math.round(o.vie));
  if (max !== a.maxHp) { if (a.maxHp > 0 && !a.dead) a.hp = Math.max(1, (a.hp / a.maxHp) * max); a.maxHp = max; }
}

// ───────────── Capacités modifiées par les talents
/** key : id de capacité, étiquette (AbilityDef.tags) ou '*' */
export const matches = (ab: AbilityDef, key: string) => key === ab.id || key === '*' || !!ab.tags?.includes(key);

export function findAbility(s: Sim, a: Act, id: string): AbilityDef | undefined {
  if (a.mods) return a.mods.book.get(id);
  if (a.kind === 'echo') return s.player.mods!.book.get(id);
  return a.def?.abilities.find(x => x.id === id);
}

export function resolve(s: Sim, a: Act, id: string): AbilityDef {
  const m = a.mods, hit = m?.cache.get(id);
  if (hit) return hit;
  const def = findAbility(s, a, id);
  if (!def) throw new Error(`Capacité inconnue : ${id} (${a.defId})`);
  if (!m) return def;
  const r = modified(def, m);
  m.cache.set(id, r);
  return r;
}

function modified(def: AbilityDef, m: Mods): AbilityDef {
  const f: Record<string, { add: number; mul: number }> = {};
  let touched = false;
  for (const c of m.caps) if (matches(def, c.ability)) {
    const x = (f[c.field] ??= { add: 0, mul: 0 }); x.add += (c.add ?? 0) * c.rank; x.mul += (c.mul ?? 0) * c.rank; touched = true;
  }
  const adds = m.adds.filter(x => matches(def, x.ability));
  if (!touched && !adds.length) return def;
  const ab: AbilityDef = structuredClone(def);
  const g = (k: string, v: number) => { const x = f[k]; return x ? Math.max(0, (v + x.add) * (1 + x.mul / 100)) : v; };
  ab.cd = g('cd', ab.cd);
  if (ab.cost) ab.cost = Math.round(g('cost', ab.cost));
  if (ab.cast) ab.cast = g('cast', ab.cast);
  ab.range = g('range', ab.range);
  if (f.charges) ab.charges = Math.max(1, Math.round(g('charges', ab.charges ?? 1)));
  // « duree » allonge ce que la capacité pose (zone, canal, renfort) ; à défaut, ses statuts et boucliers
  const lasting = !!ab.channel || ab.actions.some(x => (x.t === 'zone' && x.dur) || x.t === 'invoque');
  if (ab.channel) ab.channel.dur = g('duree', ab.channel.dur);
  const shape = (x: Shape) => {
    if (x.k === 'ligne') { x.w = g('rayon', x.w); x.len = g('range', x.len); }
    else { x.r = g('rayon', x.r); if (x.k === 'anneau') x.r2 = g('rayon', x.r2); }
  };
  const fx = (list: Effect[] | undefined) => {
    for (const e of list ?? []) {
      if (e.t === 'degats' || e.t === 'soin' || e.t === 'bouclier' || e.t === 'execute') e.coef = g('degats', e.coef);
      if (e.t === 'bouclier' && !lasting) e.dur = g('duree', e.dur);
      if (e.t === 'statut') { if (f.duree && !lasting) e.dur = g('duree', e.dur ?? statusDef(e.id)?.dur ?? 0); if (f.degats) e.mul = g('degats', 1); }
    }
  };
  let placed = false;
  const extra = (list: Effect[]) => { placed = true; for (const x of adds) for (const e of x.effects) list.push(scaleEffect(e, x.rank)); };
  for (const x of ab.actions) {
    if ('shape' in x) shape(x.shape);
    if ('effects' in x) fx(x.effects);
    if (x.t === 'projectile') { x.range = g('range', x.range); x.count = Math.max(1, Math.round(g('nombre', x.count ?? 1))); if (x.explode) shape(x.explode); }
    else if (x.t === 'zone') { fx(x.allies); if (x.dur) x.dur = g('duree', x.dur); }
    else if (x.t === 'elan') { fx(x.hit); x.dist = g('range', x.dist); if (x.hitRadius) x.hitRadius = g('rayon', x.hitRadius); }
    else if (x.t === 'teleporte') x.dist = g('range', x.dist);
    else if (x.t === 'chaine') { x.jumps = Math.round(g('nombre', x.jumps)); x.range = g('rayon', x.range); }
    else if (x.t === 'invoque') { x.count = Math.max(1, Math.round(g('nombre', x.count))); x.dur = g('duree', x.dur); }
    else if (x.t === 'special' && x.n) x.n = g('nombre', x.n);
  }
  if (adds.length) {
    const offensive = (x: Action) => x.t === 'coup' || x.t === 'projectile' || x.t === 'chaine' || (x.t === 'zone' && x.effects.length > 0) || (x.t === 'elan' && !!x.hit);
    for (const x of ab.actions) if (offensive(x)) extra(x.t === 'elan' ? x.hit! : (x as { effects: Effect[] }).effects);
    if (!placed) { const self = ab.actions.find(x => x.t === 'soi'); if (self?.t === 'soi') extra(self.effects); else { const list: Effect[] = []; extra(list); ab.actions.push({ t: 'soi', effects: list }); } }
  }
  return ab;
}
export function scaleEffect(e: Effect, k: number): Effect {
  const o = { ...e };
  if ('coef' in o) o.coef *= k;
  if ('pctMax' in o && o.pctMax) o.pctMax *= k;
  if (o.t === 'ressource' || o.t === 'recharge') o.amount *= k;
  return o;
}
