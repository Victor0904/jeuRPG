// Lieux : changement de lieu, découverte, interactions, portes et pièges de donjon, mort et réapparition. Module « noyau ».
import { registry } from './api';
import { touche } from '../world/dungeons/pieges';
import { freeCtx, hitWith } from './combat';
import { clamp, TAU } from './math';
import { dismount } from './mounts';
import { dropAction, refuse } from './player';
import type { Act } from './stats';
import type { CmdResult, DungeonId, School, Vec3 } from './types';
import type { DungeonData, Hazard, Npc, Poi } from '../world/types';
import type { Sim } from './sim';

export type Interaction = { kind: 'pnj' | 'donjon' | 'coffre' | 'butin' | 'autel' | 'sortie' | 'levier' | 'oeuf'; label: string; id: string };

/** État du lieu courant. */
export class Place {
  /** dernière position dans le monde ouvert (sauvegarde et sortie de donjon) */
  world: Vec3 = { x: 0, y: 0, z: 0 }; worldYaw = 0;
  /** dernier autel touché dans le donjon */
  altar: { x: number; z: number; yaw: number } | null = null;
  opened = new Set<string>();           // coffres de cette visite
  zone = ''; bossDead = false; trapAt = 0; laveDit = 0;
  npcs: Npc[] = []; villagers = new Map<string, Act>();
  cached: Interaction | null = null; cachedAt = -1;
}

// ───────────── Changement de lieu
export function enter(s: Sim, id: 'monde' | DungeonId, o: { heroic?: boolean; tier?: number } = {}) {
  const pl = s.place, a = s.player;
  const make = registry.data.dungeon;
  let d: DungeonData | null = null;
  if (id !== 'monde') {
    if (!make) throw new Error('Aucun générateur de donjon enregistré (registry.data.dungeon)');
    d = make(id, { heroic: o.heroic, tier: o.tier, seed: id === 'faille' ? Math.floor(s.rand() * 2 ** 31) : 0 });
  }
  if (!s.dungeon) { pl.world.x = a.pos.x; pl.world.y = a.pos.y; pl.world.z = a.pos.z; pl.worldYaw = a.yaw; }
  dismount(s); s.clearPlace(); s.champ.oublie();
  s.dungeon = d; s.space = d ?? s.world; s.heroic = !!o.heroic; s.tier = o.tier ?? 0;
  pl.altar = null; pl.opened.clear(); pl.bossDead = false; pl.zone = ''; pl.cachedAt = -1; pl.villagers.clear();
  if (d) { s.teleport(a, s.groundAt(d.entry.x, d.entry.z)); a.yaw = d.entry.yaw; }
  else { s.teleport(a, s.groundAt(pl.world.x, pl.world.z)); a.yaw = pl.worldYaw; }
  a.prevYaw = a.yaw; a.onGround = true; a.vel.x = a.vel.y = a.vel.z = 0;
  s.emit({ t: 'espace', space: id });
  for (const m of registry.systems) m.enter?.(s, id);
}
export function leave(s: Sim): CmdResult {
  if (!s.dungeon) return { ok: false, why: 'Vous êtes déjà dehors' };
  const pl = s.place;                                                    // on ressort tourné vers le large
  pl.worldYaw += Math.PI;
  enter(s, 'monde');
  return { ok: true };
}
export function travel(s: Sim, id: string): CmdResult {
  const p = s.world.pois.find(x => x.id === id), a = s.player;
  if (!p || !s.state.waypoints.includes(id)) return { ok: false, why: 'Autel inconnu' };
  if (a.dead) return { ok: false, why: 'Mort' };
  if (a.combatUntil > s.time) return { ok: false, why: 'Impossible en combat' };
  const at = before(s, p);
  if (s.dungeon) { s.place.world = at; s.place.worldYaw = Math.atan2(p.x - at.x, p.z - at.z); enter(s, 'monde'); }
  else { dismount(s); s.clearPlace(); s.teleport(a, at); a.yaw = a.prevYaw = Math.atan2(p.x - at.x, p.z - at.z); s.place.villagers.clear(); s.emit({ t: 'espace', space: 'monde' }); for (const m of registry.systems) m.enter?.(s, 'monde'); }
  touchAltar(s, id);
  return { ok: true };
}
/** place libre à 3 m devant un lieu */
function before(s: Sim, p: { x: number; z: number; yaw?: number }): Vec3 {
  const y = p.yaw ?? 0, at = s.groundAt(p.x + Math.sin(y) * 3, p.z + Math.cos(y) * 3);
  s.space.collide(at, 0.5, 1.8);
  return s.groundAt(at.x, at.z);
}
/** le dernier autel utilisé est en fin de liste : c'est là qu'on réapparaît */
function touchAltar(s: Sim, id: string) {
  const w = s.state.waypoints, i = w.indexOf(id), known = i >= 0;
  if (known) w.splice(i, 1);
  w.push(id);
  return !known;
}

export function respawn(s: Sim): CmdResult {
  const a = s.player;
  if (!a.dead) return { ok: false, why: 'Vous êtes en vie' };
  let at: Vec3, yaw = 0;
  if (s.dungeon) { const e = s.place.altar ?? s.dungeon.entry; at = s.groundAt(e.x, e.z); yaw = e.yaw; }
  else {
    const last = s.state.waypoints[s.state.waypoints.length - 1], far = (p: Poi) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z), near = (l: Poi[]) => l.reduce<Poi | null>((b, p) => (!b || far(p) < far(b) ? p : b), null);
    const p = s.world.pois.find(x => x.id === last) ?? near(s.world.pois.filter(x => x.kind === 'village' || x.kind === 'capitale')) ?? { x: s.place.world.x, z: s.place.world.z };
    at = before(s, p); yaw = Math.atan2(p.x - at.x, p.z - at.z);
  }
  a.dead = false; a.hp = a.maxHp; a.res = s.cls.res.start; a.res2 = 0; a.stamina = a.stats.endurance; a.combatUntil = 0; a.targetId = 0; a.dr = 0; a.onGround = true;
  a.vel.x = a.vel.y = a.vel.z = 0;
  s.teleport(a, at); a.yaw = a.prevYaw = yaw;
  s.playAnim(a, 'apparait', 0.8);
  s.addStatus(a, a, 'invulnerable', { dur: 3 });
  s.emit({ t: 'reapparait' });
  return { ok: true };
}

// ───────────── Interactions
/** Ce que ferait la touche « interagir » : le plus proche l'emporte. Recalculé dix fois par seconde. */
export function interaction(s: Sim): Interaction | null {
  const pl = s.place;
  if (pl.cachedAt >= 0 && s.tick - pl.cachedAt < 6) return pl.cached;
  pl.cachedAt = s.tick;
  const p = s.player.pos; let best = Infinity, out: Interaction | null = null;
  const offer = (kind: Interaction['kind'], id: string, label: string, x: number, z: number, r: number) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < r && d < best) { best = d; out = { kind, id, label }; }
  };
  if (s.player.dead) return (pl.cached = null);
  for (const m of registry.systems) { const o = m.offers?.(s); if (o && o.d < best) { best = o.d; out = { kind: o.kind, id: o.id, label: o.label }; } }
  for (const d of s.drops) if (!d.quest) offer('butin', String(d.id), d.item?.name ?? (d.consumable ? registry.data.consumables[d.consumable.id]?.name ?? 'Objet' : `${d.gold ?? 0} pièces d’or`), d.pos.x, d.pos.z, 2.4);
  if (s.dungeon) {
    const d = s.dungeon;
    for (const c of d.chests) if (!pl.opened.has(c.id)) offer('coffre', c.id, c.big ? 'Ouvrir le grand coffre' : 'Ouvrir le coffre', c.x, c.z, 2.6);
    for (const l of d.levers ?? []) if (!d.pulled?.has(l.id) && !d.openDoors?.has(l.door)) offer('levier', l.id, 'Tirer le levier', l.x, l.z, 2.4);
    for (const l of d.altars ?? []) offer('autel', l.id, 'Se recueillir', l.x, l.z, 2.8);
    if (d.exit && pl.bossDead) offer('sortie', 'sortie', 'Sortir', d.exit.x, d.exit.z, 3.5);
    offer('sortie', 'sortie', 'Sortir', d.entry.x, d.entry.z, 2.5);
  } else {
    for (const n of pl.npcs) offer('pnj', n.id, `Parler à ${n.name}`, n.x, n.z, 3.2);
    for (const q of s.world.pois) {
      if (Math.abs(q.x - p.x) > 12 || Math.abs(q.z - p.z) > 12) continue;
      if (q.dungeon) offer('donjon', q.dungeon, `Entrer : ${q.name}`, q.x, q.z, 7);
      else if (q.kind === 'faille') offer('donjon', 'faille', q.name, q.x, q.z, 6);
      else if (q.kind === 'autel') offer('autel', q.id, q.name, q.x, q.z, 5);
      else if (q.kind === 'coffre' && !pl.opened.has(q.id) && !s.state.opened.includes(q.id)) offer('coffre', q.id, 'Ouvrir le coffre', q.x, q.z, 2.8);
    }
  }
  return (pl.cached = out);
}

export function interact(s: Sim) {
  const a = s.player, it = interaction(s);
  if (!it || a.dead) return;
  s.place.cachedAt = -1;
  s.playAnim(a, 'interagit', 0.5);
  let done = false;
  for (const m of registry.systems) if (m.interact?.(s, it.id, it.kind)) { done = true; break; }
  const d = s.dungeon;
  if (it.kind === 'coffre') {
    s.place.opened.add(it.id);
    if (!d && !s.state.opened.includes(it.id)) s.state.opened.push(it.id);
    if (!done) s.emit({ t: 'coffre', id: it.id, pos: { ...a.pos } });
  }
  if (done) return;
  if (it.kind === 'donjon') { const r = go(s, it.id as DungeonId, {}); if (!r.ok) refuse(s, r.why!); }
  else if (it.kind === 'sortie') leave(s);
  else if (it.kind === 'autel') {
    a.hp = a.maxHp; a.stamina = a.stats.endurance;
    s.emit({ t: 'soin', src: a.id, dst: a.id, amount: a.maxHp, crit: false });
    if (d) s.place.altar = d.altars!.find(x => x.id === it.id)!; else touchAltar(s, it.id);
    s.emit({ t: 'annonce', text: 'Vous réapparaîtrez ici', tone: 'info' });
  } else if (it.kind === 'levier' && d?.pull) {
    const r = d.pull(it.id), l = d.levers!.find(x => x.id === it.id)!;
    if (r === 'ouvert') s.emit({ t: 'porte', id: l.door, open: true });
    s.emit({ t: 'annonce', text: r === 'ouvert' ? 'Une porte s’ouvre' : r === 'faux' ? 'Les leviers se relèvent : ce n’est pas le bon ordre' : 'Un déclic, plus loin', tone: r === 'faux' ? 'danger' : 'info' });
  }
}

export function go(s: Sim, id: DungeonId, o: { heroic?: boolean; tier?: number }): CmdResult {
  const a = s.player;
  if (a.dead) return { ok: false, why: 'Mort' };
  if (a.combatUntil > s.time) return { ok: false, why: 'Impossible en combat' };
  if (s.dungeon) return { ok: false, why: 'Sortez d’abord d’ici' };
  enter(s, id, { heroic: o.heroic, tier: id === 'faille' ? clamp(o.tier ?? Infinity, 1, s.state.faille + 1) : undefined });
  return { ok: true };
}

// ───────────── À chaque pas
export function stepPlace(s: Sim, dt: number) {
  const a = s.player, st = s.state;
  st.time += dt; st.playtime += dt;
  s.hour = (st.time / 60) % 24;                                          // un jour dure 24 minutes
  if (s.dungeon) { hazards(s, s.dungeon); return; }
  if (s.place.zone === 'obsidienne' && !a.dead) brule(s);
  if (s.tick % 20 || a.dead) return;
  const p = a.pos, z = s.world.zoneAt(p.x, p.z);
  if (z !== s.place.zone) { s.place.zone = z; s.emit({ t: 'zone_entre', zone: z }); }
  for (const q of s.world.pois) {
    const r = clamp(q.r, 8, 90);
    if (q.kind === 'coffre' || Math.abs(q.x - p.x) > r || Math.abs(q.z - p.z) > r || Math.hypot(q.x - p.x, q.z - p.z) > r || st.discovered.includes(q.id)) continue;
    st.discovered.push(q.id);
    if (q.kind === 'autel') touchAltar(s, q.id);
    s.emit({ t: 'lieu', poi: q.id, name: q.name, first: true });
  }
  villagers(s);
}

/** Les habitants deviennent des acteurs (faction neutre) quand on approche. */
function villagers(s: Sim) {
  const pl = s.place, p = s.player.pos;
  for (const n of pl.npcs) {
    const d = Math.hypot(n.x - p.x, n.z - p.z), on = pl.villagers.get(n.id);
    if (!on && d < 110) {
      const v = s.addActor('pnj', s.groundAt(n.x, n.z)); v.defId = n.id; v.name = n.name; v.faction = 'neutre'; v.yaw = v.prevYaw = n.yaw; v.hp = v.maxHp = 1; v.ai.npc = n;
      pl.villagers.set(n.id, v);
    } else if (on && d > 130) { s.remove(on.id); pl.villagers.delete(n.id); }
    else if (on) on.targetId = d < 4 ? s.player.id : 0;                  // la vue tourne la tête vers le héros
  }
}

/** altitude de la lave à cet endroit, -Infinity s'il n'y en a pas (l'eau du biome volcan) */
export function lave(s: Sim, x: number, z: number): number {
  const W = s.world, w = W.waterAt(x, z);
  return w > W.heightAt(x, z) + 0.05 && (W.biomeAt(x, z).volcan ?? 0) > 0.5 ? w : -Infinity;
}
/** La lave prévient à l'approche ; au contact elle brûle (14 % de la vie), démonte, et rejette vers la terre ferme la plus proche. Le dragon n'y craint rien. */
function brule(s: Sim) {
  const a = s.player, p = a.pos, pl = s.place;
  if (s.ctl.mount === 'dragon' || a.elan) return;
  if (s.tick % 10 === 0 && s.time >= pl.laveDit) {
    const r = 3.5 + Math.hypot(a.vel.x, a.vel.z) * 0.6;
    for (let i = 0; i < 8; i++) if (lave(s, p.x + Math.sin((i / 8) * TAU) * r, p.z + Math.cos((i / 8) * TAU) * r) > p.y - 3) { pl.laveDit = s.time + 40; s.emit({ t: 'annonce', text: 'De la lave ! N’y posez pas le pied', tone: 'danger' }); break; }
  }
  if (s.time < pl.trapAt || p.y > lave(s, p.x, p.z) + 0.15) return;
  pl.trapAt = s.time + 0.4;
  dismount(s);
  const t = s.trap(s.state.level, p.x, p.z); t.name = 'Lave';
  hitWith(s, t, a, [{ t: 'degats', coef: 0, pctMax: 14, school: 'feu', noCrit: true }, { t: 'statut', id: 'brulure' }], freeCtx(), { dodgeable: false });
  if (a.dead) return;
  dropAction(s);
  for (let r = 1; r <= 12; r++) for (let i = 0; i < 16; i++) {
    const x = Math.sin((i / 16) * TAU), z = Math.cos((i / 16) * TAU);
    if (r < 12 && (lave(s, p.x + x * r, p.z + z * r) > -Infinity || s.world.heightAt(p.x + x * r, p.z + z * r) > p.y + 1 + r * 0.8)) continue;
    a.elan = { x, z, left: r + 1, speed: 15, ctx: null, hit: null, r: 0, done: [], mul: 1, targetId: 0 };
    s.playAnim(a, 'touche', 0.4); return;
  }
}

const DEBUFF: Partial<Record<Hazard['kind'], string>> = { feu: 'brulure', lave: 'brulure', poison: 'poison', gel: 'transi' };
const SCHOOL: Partial<Record<Hazard['kind'], School>> = { feu: 'feu', lave: 'feu', poison: 'nature', gel: 'givre' };
/** Pièges : même horloge et même forme que la vue (pieges.ts) ; blessent au plus une fois toutes les 0,6 s. Une roulade les traverse. */
function hazards(s: Sim, d: DungeonData) {
  const a = s.player;
  if (a.dead || s.time < s.place.trapAt) return;
  for (const h of d.hazards) {
    if (Math.abs(a.pos.x - h.x) > 14 || Math.abs(a.pos.z - h.z) > 14 || !touche(h, a.pos.x, a.pos.z, a.radius, s.time) || a.pos.y > s.space.heightAt(h.x, h.z) + 1.4) continue;
    s.place.trapAt = s.time + 0.6;
    const t = s.trap(d.level, h.x, h.z), school = SCHOOL[h.kind] ?? 'physique', st = DEBUFF[h.kind];
    hitWith(s, t, a, [{ t: 'degats', coef: h.dmg, school, noCrit: true }, ...(st ? [{ t: 'statut', id: st } as const] : [])], freeCtx(), {});
    return;
  }
}
