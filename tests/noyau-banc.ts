// Banc d'essai commun : un petit monde plat (WorldData factice), un état de joueur, des données minimales et de quoi faire avancer la partie.
// Avec les vraies données du jeu : importer d'abord '../src/sim/index', puis banc({ cls: 'guerrier' }).
import { registry } from '../src/sim/api';
import { Sim } from '../src/sim/sim';
import type { Act } from '../src/sim/stats';
import type { AbilityDef, ActionSlot, ClassDef, ClassId, Intent, MonsterDef, PlayerState, StatusDef, Vec3, WeaponDef, WeaponType, ZoneId } from '../src/sim/types';
import type { Collider, Npc, Poi, WorldData } from '../src/world/types';

export interface OptMonde { hauteur?: (x: number, z: number) => number; eau?: (x: number, z: number) => number; biome?: WorldData['biomeAt']; zone?: ZoneId; obstacles?: Collider[]; pois?: Poi[]; npcs?: Npc[]; size?: number }
/** Monde plat de 512 m. Obstacles : cercles et boîtes sans rotation. */
export function mondePlat(o: OptMonde = {}): WorldData {
  const h = o.hauteur ?? (() => 0), obs = o.obstacles ?? [], size = o.size ?? 512, n = 2;
  const dans = (c: Collider, x: number, y: number, z: number) => y >= c.y && y < c.y + c.h && (c.k === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r : Math.abs(x - c.x) < c.hx && Math.abs(z - c.z) < c.hz);
  const ray = (a: Vec3, d: Vec3, max: number) => { for (let t = 0; t < max; t += 0.1) { const x = a.x + d.x * t, y = a.y + d.y * t, z = a.z + d.z * t; if (y < h(x, z) - 0.01 || obs.some(c => dans(c, x, y, z))) return t; } return max; };
  return {
    id: 'monde', size, n, heights: new Float32Array(n * n), n2: 1, splatA: new Uint8Array(4), splatB: new Uint8Array(4),
    heightAt: h, waterAt: o.eau ?? (() => -Infinity), normalAt: () => ({ x: 0, y: 1, z: 0 }), biomeAt: o.biome ?? (() => ({ prairie: 1 })), zoneAt: x => o.zone ?? (x > 200 ? 'ambrelune' : 'valdore'), roadAt: () => 0,
    pois: o.pois ?? [], settlements: o.npcs ? [{ poi: '', props: [], npcs: o.npcs, lights: [] }] : [], spawns: [], roads: [], scatter: () => [], collidersNear: () => obs,
    collide(p, r, height) {
      let hit = false;
      for (const c of obs) {
        if (p.y >= c.y + c.h || p.y + height <= c.y) continue;
        if (c.k === 'c') { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-6, m = c.r + r; if (d < m) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; hit = true; } }
        else {
          const dx = p.x - c.x, dz = p.z - c.z, ox = c.hx + r - Math.abs(dx), oz = c.hz + r - Math.abs(dz);
          if (ox > 0 && oz > 0) { hit = true; if (ox < oz) p.x += (Math.sign(dx) || 1) * ox; else p.z += (Math.sign(dz) || 1) * oz; }
        }
      }
      return hit;
    },
    ray, sight(a, b) { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); return l < 1e-3 || ray(a, { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }, l) >= l - 1e-6; },
  };
}

// ───────────── Données minimales, utilisées si registry.data est vide
const ab = (id: string, o: Partial<AbilityDef>): AbilityDef => ({ id, name: id, desc: '', icon: '', school: 'physique', level: 1, cd: 0, lock: 0.4, range: 3, target: 'direction', anim: 'attaque1', actions: [], ...o });
const coup = (coef: number, delay = 0.1, rupture = 0) => ({ t: 'coup' as const, shape: { k: 'cone' as const, r: 3, angle: 120 }, delay, effects: [{ t: 'degats' as const, coef, school: 'physique' as const, noCrit: true, rupture }] });
const arme = (type: WeaponType, ranged: boolean): WeaponDef => ({
  type, name: type, ranged, twoHand: false, chargeTime: 0.6,
  light: [1, 2, 3].map(i => ab(`${type}_${i}`, { anim: `attaque${i}` as 'attaque1', gain: 5, tags: ['leger'], range: ranged ? 25 : 3,
    actions: ranged ? [{ t: 'projectile', speed: 40, radius: 0.3, range: 30, effects: [{ t: 'degats', coef: 0.5, school: 'physique', noCrit: true }], vfx: 'fleche' }] : [coup(0.5)] })),
  heavy: ab(`${type}_lourde`, { anim: 'lourde', lock: 0.8, tags: ['lourd'], actions: [coup(1, 0.2, 20)] }),
  heavyCharged: ab(`${type}_charge`, { anim: 'charge', lock: 0.8, tags: ['lourd', 'charge'], actions: [coup(2, 0.1, 40)] }),
  art: ab(`${type}_art`, { anim: 'art', cd: 10, actions: [coup(1.5)] }),
});
export const CLASSE: ClassDef = {
  id: 'guerrier', name: 'Banc', pitch: '', color: '#fff', armor: 'plaques', weapons: ['epee', 'arc'], offhands: ['bouclier'], startWeapon: 'epee',
  res: { name: 'Rage', max: 100, regen: 0, color: '#fff', start: 50, decay: 3 }, res2: { name: 'Points', max: 5, color: '#fff' }, hpMul: 1, armorMul: 1, branches: ['A', 'B', 'C'],
  defaultBar: ['b_boule', 'b_zone', 'b_ruee', 'b_soin'],
  ult: ab('b_ult', { level: 10, cd: 90, tags: ['ultime'], actions: [coup(5)] }),
  abilities: [
    ab('b_boule', { school: 'feu', cost: 20, cast: 0.5, range: 25, target: 'ennemi', actions: [{ t: 'projectile', speed: 30, radius: 0.4, range: 30, homing: 3, effects: [{ t: 'degats', coef: 1.5, school: 'feu', noCrit: true }, { t: 'statut', id: 'b_feu' }] }] }),
    ab('b_zone', { school: 'givre', cd: 8, range: 20, target: 'visee', actions: [{ t: 'zone', at: 'visee', shape: { k: 'cercle', r: 4 }, delay: 0.5, dur: 2, tick: 0.5, effects: [{ t: 'degats', coef: 0.2, school: 'givre', noCrit: true }] }] }),
    ab('b_ruee', { cd: 10, charges: 1, range: 10, actions: [{ t: 'elan', dist: 10, speed: 25, hit: [{ t: 'degats', coef: 1, school: 'physique', noCrit: true }], hitRadius: 1.5 }] }),
    ab('b_soin', { school: 'sacre', cd: 5, target: 'aucune', actions: [{ t: 'soi', effects: [{ t: 'soin', coef: 1 }, { t: 'bouclier', coef: 1, dur: 5 }] }] }),
    ab('b_chaine', { school: 'foudre', range: 20, target: 'ennemi', actions: [{ t: 'chaine', jumps: 2, range: 8, falloff: 0.5, effects: [{ t: 'degats', coef: 1, school: 'foudre', noCrit: true }] }] }),
    ab('b_rayon', { school: 'arcane', range: 20, channel: { dur: 1, tick: 0.25 }, actions: [{ t: 'coup', shape: { k: 'ligne', len: 20, w: 2 }, effects: [{ t: 'degats', coef: 0.3, school: 'arcane', noCrit: true }] }] }),
    ab('b_verrou', { level: 99, actions: [coup(1)] }),
  ],
  talents: [
    { id: 't_force', name: 'Force', desc: '', icon: '', branch: 0, row: 0, col: 0, maxRank: 3, need: 0, effects: [{ t: 'stat', mod: { stat: 'degats', add: 10 } }, { t: 'stat', mod: { stat: 'vie', mul: 5 } }] },
    { id: 't_boule', name: 'Boule', desc: '', icon: '', branch: 0, row: 0, col: 2, maxRank: 2, need: 0, effects: [{ t: 'cap', ability: 'b_boule', field: 'degats', mul: 50 }, { t: 'cap', ability: 'b_boule', field: 'cost', add: -5 }, { t: 'cap', ability: 'b_boule', field: 'nombre', add: 1 }] },
    { id: 't_ajout', name: 'Ajout', desc: '', icon: '', branch: 0, row: 1, col: 0, maxRank: 1, need: 3, requires: 't_force', effects: [{ t: 'ajout', ability: 'leger', effects: [{ t: 'statut', id: 'b_feu' }] }] },
    { id: 't_proc', name: 'Proc', desc: '', icon: '', branch: 1, row: 0, col: 0, maxRank: 2, need: 0, effects: [{ t: 'declenche', on: 'touche', chance: 1, icd: 1, self: true, effects: [{ t: 'soin', coef: 0, pctMax: 1 }] }] },
    { id: 't_deblo', name: 'Débloque', desc: '', icon: '', branch: 2, row: 0, col: 0, maxRank: 1, need: 0, effects: [{ t: 'debloque', ability: 'b_verrou' }] },
    { id: 't_spe', name: 'Spécial', desc: '', icon: '', branch: 2, row: 0, col: 2, maxRank: 2, need: 0, effects: [{ t: 'special', id: 'b_passif', value: 3 }] },
  ],
};
const statut = (id: string, o: Partial<StatusDef>): StatusDef => ({ id, name: id, desc: '', icon: '', kind: 'debuff', dur: 4, ...o });
const STATUTS: StatusDef[] = [
  statut('b_feu', { maxStacks: 3, dot: { coef: 0.1, every: 1, school: 'feu' } }), statut('b_regen', { kind: 'buff', hot: { coef: 0.5, every: 1 } }), statut('b_lent', { slow: 50 }), statut('b_racine', { root: true }),
  statut('brulure', {}), statut('b_silence', { silence: true }), statut('b_peur', { fear: true }), statut('b_rage', { kind: 'buff', maxStacks: 5, mods: [{ stat: 'degats', add: 10 }] }), statut('b_faible', { taken: 50 }), statut('b_roc', { kind: 'buff', unstoppable: true }),
];
const bete = (id: string, o: Partial<MonsterDef> = {}): MonsterDef => ({ id, name: id, family: 'banc', model: 'loup', scale: 1, radius: 0.5, height: 1.8, hp: 1, dmg: 1, speed: 5, ai: 'melee', aggro: 0, abilities: [], xp: 1, loot: '', codex: '', ...o });

export function installe() {
  const d = registry.data;
  if (Object.keys(d.classes).length) return;
  d.classes.guerrier = CLASSE; d.weapons.epee = arme('epee', false); d.weapons.arc = arme('arc', true);
  for (const s of STATUTS) d.statuses[s.id] = s;
  for (const m of [bete('mannequin', { hp: 1000 }), bete('bete'), bete('chef', { ai: 'boss', radius: 1.5, height: 4 }), bete('loup_ami', { ai: 'familier', hp: 0.5, dmg: 0.4 })]) d.monsters[m.id] = m;
  d.consumables.potion_vie = { id: 'potion_vie', name: 'Potion', desc: '', icon: '', effects: [{ t: 'soin', coef: 0, pctMax: 35 }], cd: 18, value: 1 };
  d.affixes.b_braise = { id: 'b_braise', name: 'Braise', desc: '', onHit: [{ t: 'statut', id: 'b_feu' }], onDeath: [{ t: 'zone', at: 'soi', shape: { k: 'cercle', r: 4 }, delay: 1, effects: [{ t: 'degats', coef: 1, school: 'feu' }], telegraph: 'esquive' }] };
}

/** État neuf d'un personnage. */
export function etat(o: Partial<PlayerState> = {}): PlayerState {
  const cls = registry.data.classes[o.cls ?? 'guerrier'];
  return {
    name: 'Essai', cls: 'guerrier', race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '#000', eyes: '#000' }, level: 1, xp: 0, gold: 0, bag: [], bagSize: 40, equip: {}, transmo: {}, looks: [], consumables: {},
    talents: {}, bar: [...cls.defaultBar], quests: {}, tracked: null, discovered: [], waypoints: [], opened: [], mounts: { cheval: null, dragon: null, looks: [] }, codex: {}, bosses: {}, faille: 0,
    pity: { rare: 0, ultra: 0, legendaire: 0 }, pos: { x: 0, y: 0, z: 0 }, yaw: 0, time: 480, playtime: 0, stats: {}, ...o,
  };
}
export const intention = (o: Partial<Omit<Intent, 'pressed' | 'held' | 'released'>> & { held?: ActionSlot[] } = {}): Intent =>
  ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, ...o, pressed: new Set(), released: new Set(), held: new Set(o.held) });

export const PAS = 1 / 60;
export class Banc {
  sim: Sim; it = intention();
  /** tous les événements depuis le début */
  journal: Sim['events'] = [];
  constructor(o: { monde?: OptMonde | WorldData; etat?: Partial<PlayerState>; cls?: ClassId; seed?: number } = {}) {
    installe();
    const world = o.monde && 'heightAt' in o.monde ? o.monde : mondePlat(o.monde as OptMonde);
    this.sim = new Sim({ world, state: etat({ ...(o.cls && { cls: o.cls }), ...o.etat }), seed: o.seed ?? 7 });
    this.vide();
  }
  get j(): Act { return this.sim.player; }
  private vide() { this.journal.push(...this.sim.events); this.sim.events.length = 0; }
  pas(n = 1) { for (let i = 0; i < n; i++) { this.sim.step(PAS, this.it); this.vide(); } return this; }
  avance(s: number) { return this.pas(Math.round(s / PAS)); }
  /** appuie et relâche au pas suivant */
  appuie(...k: ActionSlot[]) { for (const x of k) this.it.pressed.add(x); return this.pas(); }
  tient(k: ActionSlot, oui = true) { if (oui) { this.it.held.add(k); this.it.pressed.add(k); } else { this.it.held.delete(k); this.it.released.add(k); } return this.pas(); }
  va(mx: number, mz: number) { this.it.mx = mx; this.it.mz = mz; return this; }
  /** monstre à d mètres devant (au sud), côté x */
  monstre(def = 'mannequin', d = 2.5, o: Parameters<Sim['spawn']>[2] & { x?: number } = {}): Act { return this.sim.spawn(def, { x: this.j.pos.x + (o.x ?? 0), y: 0, z: this.j.pos.z + d }, o); }
  evts<T extends Sim['events'][number]['t']>(t: T) { return this.journal.filter(e => e.t === t) as Extract<Sim['events'][number], { t: T }>[]; }
}
export const banc = (o?: ConstructorParameters<typeof Banc>[0]) => new Banc(o);
