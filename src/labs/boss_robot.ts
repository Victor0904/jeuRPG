// Robot de combat contre les 12 boss, sur le vrai noyau. Il ne lit que ce qu'un joueur voit : télégraphes, tirs, barres de sort, textes.
// Utilisé par tools/boss-robot.ts (tableau), tests/boss.test.ts et l'atelier src/labs/boss.ts (vue de dessus).
// Politiques : expert (niveau −5), joueur moyen (niveau égal, une erreur sur cinq), débutant (niveau égal, ignore tout).
import '../sim/index';
import { BOSSES } from '../data/bosses';
import { CLASSES } from '../data/classes';
import { CLASS_GEAR, SLOTS, TWO_HAND } from '../data/items';
import { registry } from '../sim/api';
import { makeItem } from '../sim/loot';
import { Sim } from '../sim/sim';
import type { AbilityDef, Actor, ActionSlot, ClassId, Intent, PlayerState, Shape, SimEvent, Space, TelegraphKind, Vec3 } from '../sim/types';
import type { DungeonData, WorldData } from '../world/types';

export type Politique = 'expert' | 'moyen' | 'debutant';
const POL: Record<Politique, { reaction: number; oubli: number; sousNiveau: number }> = {
  expert: { reaction: 0.2, oubli: 0.03, sousNiveau: 5 }, moyen: { reaction: 0.38, oubli: 0.2, sousNiveau: 0 }, debutant: { reaction: 9, oubli: 1, sousNiveau: 0 },
};
const RAYON = 20, vraiDonjon = registry.data.dungeon!;
const TAU = Math.PI * 2, PAS = 1 / 60;
const ecart = (a: number, b: number) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

// ───────────── Arène plate et ronde, sans rien d'autre que le boss
const plat = (id: Space['id'], r: number): Space => ({
  id, heightAt: () => 0, waterAt: () => -Infinity, sight: () => true, ray: (_a, _d, max) => max,
  collide(p, rad) { const d = Math.hypot(p.x, p.z), m = r - rad; if (d <= m) return false; p.x *= m / d; p.z *= m / d; return true; },
});
const monde = { ...plat('monde', 500), size: 1000, heights: new Float32Array(4), n: 2, normalAt: () => ({ x: 0, y: 1, z: 0 }), biomeAt: () => ({}), splatA: new Uint8Array(16), splatB: new Uint8Array(16), n2: 2,
  zoneAt: () => 'valdore', roadAt: () => 0, pois: [], settlements: [], spawns: [], roads: [], scatter: () => [], collidersNear: () => [] } as unknown as WorldData;
const arene = (boss: string, faille: boolean, level: number): DungeonData => ({
  ...plat(faille ? 'faille' : BOSSES[boss].instance, RAYON + 2), name: 'Arène', theme: 'crypte', level, seed: 1, rooms: [], cell: 2, w: 1, h: 1, ox: 0, oz: 0,
  grid: new Uint8Array(1), floorY: new Float32Array(1), props: [], lights: [], spawns: [], hazards: [], chests: [], doors: [], entry: { x: 0, z: 14, yaw: Math.PI }, boss: { id: boss, x: 0, z: 0, yaw: 0, arena: RAYON + 1 },
} as unknown as DungeonData);

/** Héros de niveau L : équipement rare de son niveau, talents dépensés dans la première branche puis les suivantes, 5 potions. */
export function heros(cls: ClassId, level: number, rand: () => number): PlayerState {
  const c = CLASSES[cls], st = {
    name: 'Robot', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '#000', eyes: '#000' }, level, xp: 0, gold: 0, bag: [], bagSize: 40, equip: {}, transmo: {}, looks: [],
    consumables: { potion_vie: 5 }, talents: {}, bar: [...c.defaultBar], quests: {}, tracked: null, discovered: [], waypoints: [], opened: [], mounts: { cheval: null, dragon: null, looks: [] }, codex: {}, bosses: {},
    faille: 0, pity: { rare: 0, ultra: 0, legendaire: 0 }, pos: { x: 0, y: 0, z: 0 }, yaw: 0, time: 0, playtime: 0, stats: {},
  } as unknown as PlayerState;
  for (const slot of SLOTS) {
    if (slot === 'gauche' && (TWO_HAND.has(c.startWeapon) || !CLASS_GEAR[cls].offhands.length)) continue;
    const kind = slot === 'arme' ? { weapon: c.startWeapon } : slot === 'gauche' ? { offhand: c.startOffhand ?? CLASS_GEAR[cls].offhands[0] } : undefined;
    st.equip[slot] = { ...makeItem(rand, { cls, ilvl: level, rarity: level < 3 ? 'inhabituel' : 'rare', slot, kind }), slot };
  }
  let pts = level - 1; const pris = [0, 0, 0];
  for (const b of [0, 1, 2]) for (let tour = 0; tour < 4; tour++) for (const t of c.talents.filter(t => t.branch === b).sort((x, y) => x.row - y.row)) {
    if (pris[b] < t.need || (t.requires && !st.talents[t.requires])) continue;
    const n = Math.min(pts, t.maxRank - (st.talents[t.id] ?? 0)); if (n > 0) { st.talents[t.id] = (st.talents[t.id] ?? 0) + n; pts -= n; pris[b] += n; }
  }
  return st;
}

interface Tir { src: Actor; pos: Vec3; vel: Vec3; radius: number; gone: boolean }
export interface Vue { zid: number; ne: number; shape: Shape; pos: Vec3; yaw: number; tire: number; fin: number; kind: TelegraphKind; vu: number; suit: number; oublie: boolean; vfx: string }
export const dedans = (s: Shape, o: Vec3, yaw: number, x: number, z: number, m: number) => {
  const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
  if (s.k === 'cercle') return d < s.r + m;
  if (s.k === 'anneau') return d > s.r - m && d < s.r2 + m;
  const av = dx * Math.sin(yaw) + dz * Math.cos(yaw), la = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  if (s.k === 'ligne') return av > -m && av < s.len + m && la < s.w / 2 + m;
  return d < s.r + m && (d < 0.8 || Math.abs(ecart(Math.atan2(dx, dz), yaw)) < s.angle * Math.PI / 360 + m / Math.max(d, 1));
};
const deplace = (d: AbilityDef) => d.actions.some(a => a.t === 'elan' || a.t === 'teleporte');
const agit = (d: AbilityDef, t: string) => d.actions.some(a => 'effects' in a && a.effects?.some(e => e.t === t));

export interface Bilan { boss: string; cls: ClassId; pol: Politique; gagne: boolean; duree: number; vie: number; vieBoss: number; phase: number; ruptures: number; parades: number; esquives: number; coups: Record<string, number>; niveau: number; subi: number; potions: number }

export interface Options { graine?: number; heroique?: boolean; bavard?: boolean; max?: number; palier?: number; reel?: boolean }
export interface Duel { sim: Sim; b: Actor; C: { x: number; z: number }; R: number; bilan: Bilan; zones: Map<number, Vue>; projs(): Tir[]; pas(): boolean }
/** Prépare un combat ; pas() avance de 1/60 s et renvoie faux quand il est fini. */
export function duel(boss: string, cls: ClassId, pol: Politique, o: Options = {}): Duel {
  const graine = o.graine ?? 1, P = POL[pol], B = BOSSES[boss], niveauBoss = o.heroique || o.palier ? 30 : B.niveau, niveau = Math.max(1, niveauBoss - P.sousNiveau);   // héroïque et Faille se jouent au niveau 30
  let g = graine * 7919 + 13; const alea = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; };
  registry.data.dungeon = o.reel ? vraiDonjon : () => arene(boss, !!o.palier, niveauBoss);     // reel : l'arène du vrai donjon, avec ses piliers
  const sim = new Sim({ world: monde, state: heros(cls, niveau, alea), seed: graine });
  sim.enter(o.palier ? 'faille' : B.instance, { heroic: o.heroique, tier: o.palier });
  const p = sim.player; let b = [...sim.actors.values()].find(a => a.defId === boss);
  const D = sim.dungeon!, C = D.rooms.find(r => r.kind === 'boss') ?? D.boss, R = D.boss.arena - 1;
  if (!b) b = sim.spawn(boss, sim.groundAt(D.boss.x, D.boss.z), { level: niveauBoss, rank: 'boss', yaw: 0 });
  if (o.reel) {                                                          // seul avec le boss, à l'autre bout de sa salle
    for (const a of [...sim.actors.values()]) if (a !== b && a !== p && a.kind === 'monstre') sim.remove(a.id);
    for (let i = 0; i < 16; i++) { const q = sim.groundAt(C.x + Math.sin(i * TAU / 16) * R * 0.75, C.z + Math.cos(i * TAU / 16) * R * 0.75); if (!sim.space.collide({ ...q }, 0.6, 1.8)) { sim.teleport(p, q); break; } }
  }
  const it: Intent = { mx: 0, mz: 0, aimYaw: Math.PI, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
  const bilan: Bilan = { boss, cls, pol, gagne: false, duree: 0, vie: 0, vieBoss: 1, phase: 1, ruptures: 0, parades: 0, esquives: 0, coups: {}, niveau, subi: 0, potions: 0 };
  const zones = new Map<number, Vue>(), faisceaux: { de: Vec3; yaw: number; len: number; w: number; at: number; vfx: string }[] = [];
  const distance = (sim.slot('leger')?.def.range ?? 3) > 8 ? 10 : 2.2, projs = () => (sim as unknown as { projs: Tir[] }).projs;
  const lus = new WeakMap<Tir, { vu: number; oublie: boolean }>();                          // un tir se remarque, ou s'oublie, comme une zone
  let incante = 0, dir: [number, number] = [0, 0], pense = 0, lourdA = 0, lien = false, poste = false, voyage = 0, urgence = Infinity, perce: [number, number] | null = null, t0 = 0;
  const presse = (s: ActionSlot) => it.pressed.add(s);
  const lire = (e: SimEvent) => {
    if (e.t === 'telegraphe') { if (e.src !== p.id && sim.actors.get(e.src)?.faction !== 'heros') zones.set(e.zid, { zid: e.zid, ne: sim.time, shape: e.shape, pos: e.pos, yaw: e.yaw, tire: sim.time + e.delay, fin: sim.time + e.delay, kind: e.kind, vu: sim.time + P.reaction * (0.8 + 0.4 * alea()), suit: e.follow ?? 0, oublie: alea() < P.oubli && e.kind !== 'refuge', vfx: '' }); }
    else if (e.t === 'zone') { const z = zones.get(e.zid); if (z) { z.fin = sim.time + e.dur; z.vfx = e.vfx; } }
    else if (e.t === 'zone_fin') zones.delete(e.zid);
    else if (e.t === 'eclair' && (e.vfx === 'rayon' || e.vfx === 'lame_forge')) { const dx = e.to.x - e.from.x, dz = e.to.z - e.from.z; faisceaux.push({ de: e.from, yaw: Math.atan2(dx, dz), len: Math.hypot(dx, dz), w: 1, at: sim.time, vfx: e.vfx }); }
    else if (e.t === 'eclair' && (e.vfx === 'fil' || e.vfx === 'chaine')) lien = true;
    else if (e.t === 'incante' && e.id === b!.id) incante = sim.time + P.reaction + 0.15;
    else if (e.t === 'incante_fin' && e.id === b!.id) incante = 0;
    else if (e.t === 'rompu' && e.id === b!.id) bilan.ruptures++;
    else if (e.t === 'parade' && e.id === p.id) bilan.parades++;
    else if (e.t === 'esquive_parfaite') bilan.esquives++;
    else if (e.t === 'phase' && e.id === b!.id) bilan.phase = e.phase;
    else if (e.t === 'degats' && e.dst === p.id) { const k = e.src === b!.id ? b!.anim.tag + (e.ability ? '/' + e.ability : '') : e.ability ?? '?'; bilan.coups[k] = (bilan.coups[k] ?? 0) + e.amount / p.maxHp; bilan.subi += e.amount / p.maxHp; if (o.bavard) console.log(`${(sim.time - t0).toFixed(1)} s  −${(100 * e.amount / p.maxHp).toFixed(0)} % (${b!.anim.tag}, ${e.school}${e.ability ? ', ' + e.ability : ''}) → vie ${(100 * p.hp / p.maxHp).toFixed(0)} %`); }
    if (o.bavard) {
      if (e.t === 'annonce' || e.t === 'phase') console.log(`${(sim.time - t0).toFixed(1)} s  « ${e.text} »`);
      if (e.t === 'rompu') console.log(`${(sim.time - t0).toFixed(1)} s  RUPTURE (boss ${(100 * b!.hp / b!.maxHp).toFixed(0)} %)`);
    }
  };

  /** coût du meilleur cap parmi 17, sur 1,3 s ; vitesse 7 m/s */
  const choisit = (but: Vec3 | null, approche: Actor | null) => {
    const vues = [...zones.values()].filter(z => z.vu < sim.time && !z.oublie), refuges = vues.filter(z => z.kind === 'refuge'), tirs = projs().filter(q => { if (q.gone || q.src.faction !== 'ennemi') return false; let l = lus.get(q); if (!l) lus.set(q, l = { vu: sim.time + P.reaction * (0.8 + 0.4 * alea()), oublie: alea() < P.oubli }); return l.vu < sim.time && !l.oublie; });
    const derniers = faisceaux.filter(f => f.at > sim.time - 0.13), omega = derniers.map(f => { const avant = faisceaux.find(q => q.at < f.at - 0.15 && q.at > f.at - 0.35 && q.vfx === f.vfx && Math.abs(ecart(f.yaw, q.yaw)) < 0.5); return avant ? ecart(f.yaw, avant.yaw) / (f.at - avant.at) : 0; });
    const murs = [...sim.actors.values()].filter(a => a !== b && a !== approche && a.def?.inerte && !a.dead && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 11);
    if (but && o.reel) { const y = sim.steer(p, but), L = Math.min(3, Math.hypot(but.x - p.pos.x, but.z - p.pos.z)); if (Math.abs(ecart(y, Math.atan2(but.x - p.pos.x, but.z - p.pos.z))) > 0.2) but = { x: p.pos.x + Math.sin(y) * L, y: 0, z: p.pos.z + Math.cos(y) * L }; }   // contourne les piliers du donjon
    if (but) for (const m of [...murs, b!]) {                          // un obstacle barre la route : le contourner par le côté le plus court
      const y = Math.atan2(but.x - p.pos.x, but.z - p.pos.z), L = Math.hypot(but.x - p.pos.x, but.z - p.pos.z), dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z, av = dx * Math.sin(y) + dz * Math.cos(y), la = dx * Math.cos(y) - dz * Math.sin(y), l = m.radius + 0.7;
      if (av > 0 && av < L && Math.abs(la) < l) { const k = la > 0 ? -l - 0.5 : l + 0.5; but = { x: m.pos.x + Math.cos(y) * k, y: 0, z: m.pos.z - Math.sin(y) * k }; break; }
    }
    const v = (p.busyUntil > sim.time ? 4.2 : 7) * p.speedMul; let mieux: [number, number] = [0, 0], note = Infinity; urgence = Infinity; perce = null;
    const danger = (z: Vue, x: number, z2: number, t: number) => { const q = z.suit ? sim.actors.get(z.suit)?.pos ?? z.pos : z.pos; return dedans(z.shape, q, z.yaw, x, z2, 0.45) && !(refuges.some(r => Math.abs(r.tire - z.tire) < 0.4 && dedans(r.shape, r.pos, r.yaw, x, z2, -0.5)) || t < 0); };
    const ideal = approche && o.reel && !sim.sees(p, approche) ? 2 : distance;                 // tireur sans ligne de vue : se rapprocher
    for (let i = -1; i < 16; i++) {
      const sx = i < 0 ? 0 : Math.sin(i * TAU / 16), sz = i < 0 ? 0 : Math.cos(i * TAU / 16); let c = i < 0 ? 0 : 0.05;
      let fx = p.pos.x, fz = p.pos.z, ecartBut = Infinity, fait = 0; const arret = but ? Math.max(0, (but.x - p.pos.x) * sx + (but.z - p.pos.z) * sz) : Infinity;
      for (let t = 0.1; t <= 1.31; t += 0.1) {
        const l = Math.min(v * 0.1, arret - fait); fait += l; fx += sx * l; fz += sz * l;
        if (o.reel) { const q = { x: fx, y: p.pos.y, z: fz }; sim.space.collide(q, 0.4, 1.8); fx = q.x; fz = q.z; }
        const d = Math.hypot(fx - C.x, fz - C.z); if (d > R - 0.6) { fx = C.x + (fx - C.x) * (R - 0.6) / d; fz = C.z + (fz - C.z) * (R - 0.6) / d; }
        for (const z of vues) {
          if (z.kind === 'refuge' || z.kind === 'allie' || (z.suit === p.id)) continue;
          const reste = z.tire - sim.time;
          if (z.tire <= sim.time ? z.fin > sim.time + t : Math.abs(reste - t) <= 0.051 && true) { if (danger(z, fx, fz, 1)) { c += z.kind === 'parade' ? 2 : z.fin > z.tire + 0.5 ? 5 : 10; if (i < 0) urgence = Math.min(urgence, Math.max(0, reste)); } }
          else if (t > 1.25 && reste > 1.3 && danger(z, fx, fz, 1)) c += 1.5;
        }
        ecartBut = Math.min(ecartBut, but ? Math.hypot(fx - but.x, fz - but.z) * 0.9 : approche ? Math.abs(Math.hypot(fx - approche.pos.x, fz - approche.pos.z) - approche.radius - ideal) * 0.22 : 0);   // on peut s'arrêter en route
        for (const m of murs) if (Math.hypot(fx - m.pos.x, fz - m.pos.z) < m.radius + 0.5) c += 12;
        for (const q of tirs) { const x = q.pos.x + q.vel.x * t, z = q.pos.z + q.vel.z * t; if (Math.hypot(x - fx, z - fz) < q.radius + 0.75) { c += 7 - 2.5 * t; if (i < 0) urgence = Math.min(urgence, t); } }
        derniers.forEach((f, k) => { const y = f.yaw + omega[k] * (t + sim.time - f.at), dx = fx - f.de.x, dz = fz - f.de.z, av = dx * Math.sin(y) + dz * Math.cos(y), la = Math.abs(dx * Math.cos(y) - dz * Math.sin(y)); if (av > 0 && av < f.len && la < f.w + 0.55) { c += 6 - 2 * t; if (i < 0 && t < urgence) { urgence = t; const q = Math.atan2(fx - f.de.x, fz - f.de.z), sens = omega[k] > 0 ? -1 : 1; perce = [Math.cos(q) * sens, -Math.sin(q) * sens]; } } });
      }
      c += ecartBut;
      c += Math.max(0, Math.hypot(fx - C.x, fz - C.z) - R * 0.8) * 0.15;
      if (c < note) { note = c; mieux = [sx, sz]; }
    }
    return mieux;
  };

  const ennemis = () => [...sim.actors.values()].filter(a => a.faction === 'ennemi' && !a.dead && a !== b && a.defId !== 'grolk_baril' && !a.statuses.some(s => s.def.invulnerable));
  const cible = (): Actor => {
    if (P.oubli === 1) return b!;
    const l = ennemis().map(a => ({ a, d: Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) }));
    if (b!.defId === 'amenkhar' && l.some(x => x.a.defId === 'amenkhar_sarcophage')) { const z = [...zones.values()].find(z => z.kind === 'allie'); if (z) { l.sort((x, y) => Math.hypot(x.a.pos.x - z.pos.x, x.a.pos.z - z.pos.z) - Math.hypot(y.a.pos.x - z.pos.x, y.a.pos.z - z.pos.z)); return l[0].a; } }
    l.sort((x, y) => x.d - y.d);
    return l[0] && (b!.statuses.some(s => s.def.invulnerable) || l[0].d < 16) && b!.rompuUntil < sim.time ? l[0].a : b!;
  };

  /** la malédiction de ce sort sans recharge ronge déjà la cible : inutile de le relancer */
  const couve = (d: AbilityDef, c: Actor) => d.cd < 1 && d.actions.some(a => 'effects' in a && a.effects?.some(e => e.t === 'statut' && c.statuses.some(s => s.def.id === e.id && s.def.dot && s.src === p.id && s.until - sim.time > 2.5)));

  const pas = () => {
    it.pressed.clear(); it.released.clear();
    const c = cible(), dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, loin = Math.max(0, Math.hypot(dx, dz) - c.radius);
    it.aimYaw = Math.atan2(dx, dz); sim.lockId = c.id;
    if (pol === 'debutant') { const k = loin > distance ? 1 : 0; it.mx = Math.sin(it.aimYaw) * k; it.mz = Math.cos(it.aimYaw) * k; urgence = Infinity; }
    else {
      const enVue = [...zones.values()].filter(z => z.vu < sim.time);
      if (--pense <= 0) {
        pense = 3;
        const pres = (k: TelegraphKind) => enVue.filter(z => z.kind === k && z.shape.k === 'cercle').sort((a, q) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z))[0];
        const trou = enVue.find(z => z.kind === 'refuge' && z.shape.k !== 'cercle'), dt = trou ? Math.max(5, trou.shape.k === 'ligne' ? (p.pos.x - trou.pos.x) * Math.sin(trou.yaw) + (p.pos.z - trou.pos.z) * Math.cos(trou.yaw) : Math.min(12, Math.hypot(trou.pos.x - p.pos.x, trou.pos.z - p.pos.z))) : 0;
        const refuge = trou ? { pos: { x: trou.pos.x + Math.sin(trou.yaw) * dt, y: 0, z: trou.pos.z + Math.cos(trou.yaw) * dt } } : pres('refuge'), brasero = boss === 'ymirok' && (p.statuses.find(s => s.def.id === 'grand_froid')?.stacks ?? 0) < 4, allie = brasero ? undefined : pres('allie');
        const fuite = lien ? { x: p.pos.x + (p.pos.x - b.pos.x) * 9, y: 0, z: p.pos.z + (p.pos.z - b.pos.z) * 9 } : null;
        dir = choisit(refuge?.pos ?? fuite ?? allie?.pos ?? null, c); lien = false;
        const but = refuge ?? fuite ?? allie; poste = !!but; voyage = but ? Math.hypot(('pos' in but ? but.pos : but).x - p.pos.x, ('pos' in but ? but.pos : but).z - p.pos.z) : 0;
      }
      [it.mx, it.mz] = dir;
      // coup de laiton : attaque légère juste avant l'impact ; sinon roulade au dernier moment, dans le sens de la fuite
      const occupe = !!p.cast || p.busyUntil > sim.time;
      const imminent = enVue.filter(z => !z.oublie && z.tire > sim.time && z.tire - sim.time < 0.6 && (z.kind === 'esquive' || z.kind === 'parade') && !z.suit && dedans(z.shape, z.pos, z.yaw, p.pos.x, p.pos.z, 0.3) && !enVue.some(r => r.kind === 'refuge' && Math.abs(r.tire - z.tire) < 0.4)).sort((a, q) => a.tire - q.tire)[0];
      if (imminent) {
        const d = imminent.tire - sim.time;
        if (imminent.kind === 'parade') { it.held.clear(); urgence = 0; if (d < 0.11) { if (occupe) presse('roulade'); else presse('leger'); } }
        else if (d < 0.13) presse(p.stamina >= 25 ? 'roulade' : 'dash');
      } else if (urgence < 0.16) { if (perce) [it.mx, it.mz] = perce; presse(p.stamina >= 25 ? 'roulade' : 'dash'); }
      if (incante && sim.time > incante && b.cast && urgence > 0.3) {
        const coupe = (['s1', 's2', 's3', 's4', 'art'] as ActionSlot[]).find(s => { const x = sim.slot(s); return x?.usable && agit(x.def, 'interrompt') && loin <= x.def.range; });
        if (p.cast) presse('roulade'); else if (coupe) presse(coupe); else if (loin < (sim.slot('lourd')?.def.range ?? 3) + 0.4) presse('lourd'); else { it.sprint = p.stamina > 30; it.mx = Math.sin(it.aimYaw); it.mz = Math.cos(it.aimYaw); }
      }
    }
    if (pol !== 'debutant' && c === b && urgence > 0.6 && !(p.busyUntil > sim.time) && b.statuses.some(s => s.def.id === 'boss_garde') && loin <= (sim.slot('lourd')?.def.range ?? 3) + 0.5) presse('lourd');
    if (p.hp < p.maxHp * (pol === 'debutant' ? 0.35 : 0.5)) presse('potion');
    // rotation générique : ultime et sorts dès qu'ils sont prêts, art d'arme, lourde pour la Rupture, puis combo léger
    const vaCouper = pol !== 'debutant' && !!incante && !!b.cast && sim.time > incante;
    if (!vaCouper) it.sprint = voyage > 9 && p.stamina > 50;
    if (!it.pressed.size && voyage < 1.6 && !vaCouper && urgence > 0.55 && !(p.busyUntil > sim.time) && !p.cast) {
      const a = (['ult', 's1', 's2', 's3', 's4', 'art'] as ActionSlot[]).find(s => { const x = sim.slot(s); return x?.usable && !couve(x.def, c) && loin <= Math.max(x.def.range, 3) && (x.def.cast ?? 0) < urgence - 0.3 && !(poste && deplace(x.def)) && !(agit(x.def, 'interrompt') && pol !== 'debutant'); });
      if (a) presse(a);
      else if (loin <= (sim.slot('leger')?.def.range ?? 3) + (poste ? -0.3 : 0.6)) { if (sim.time - lourdA > 6 && pol !== 'debutant' && b.rompuUntil < sim.time && urgence > 1.1) { lourdA = sim.time; presse('lourd'); } else presse('leger'); }
    }
    const avant = p.hp / p.maxHp;                                        // la victoire peut faire monter de niveau, donc soigner
    sim.step(PAS, it);
    if (!t0 && b.hp < b.maxHp) t0 = sim.time;
    for (const e of sim.events) lire(e); sim.events.length = 0;
    while (faisceaux[0] && faisceaux[0].at < sim.time - 0.5) faisceaux.shift();
    bilan.vieBoss = b.hp / b.maxHp;
    bilan.duree = sim.time - t0; bilan.vie = b.dead ? avant : p.hp / p.maxHp; bilan.potions = 5 - (sim.state.consumables.potion_vie ?? 0); bilan.gagne = b.dead; if (b.dead) bilan.vieBoss = 0;
    return !b.dead && !p.dead;
  };
  return { sim, b, C, R, bilan, zones, projs, pas };
}
export function combat(boss: string, cls: ClassId, pol: Politique, o: Options = {}): Bilan {
  const d = duel(boss, cls, pol, o);
  for (let n = (o.max ?? 780) * 60; n > 0 && d.pas(); n--);
  return d.bilan;
}

export const CLASSES_TEST = Object.keys(CLASSES) as ClassId[];
