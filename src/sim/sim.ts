// La simulation : boucle à pas fixe, acteurs, grille spatiale, et l'API publique (SimApi). Aucune dépendance à three ni au DOM.
// Répartition : player.ts (héros), mounts.ts (montures), combat.ts (coups, statuts, zones, projectiles), stats.ts, places.ts (lieux).
import { registry, type Aim, type SimApi } from './api';
import * as C from './combat';
import { mobDmg, RANKS } from './curves';
import { approach, clamp, copy, flat, turn, vec, wrap, yawTo } from './math';
import * as M from './mounts';
import * as P from './player';
import * as L from './places';
import { Rng } from './rng';
import { Act, recompute, refresh, resolve, type Ctx } from './stats';
import type { AbilityDef, Action, Actor, ActionSlot, ClassDef, CmdResult, Command, Drop, DungeonId, Effect, Intent, PlayerState, Rank, Shape, SimEvent, Space, StatusInst, Vec3, WeaponDef } from './types';
import type { DungeonData, WorldData } from '../world/types';

export type SlotInfo = NonNullable<ReturnType<SimApi['slot']>>;
const IDLE: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
/** au-delà, un monstre au repos est figé */
const SLEEP = 120;
const HASH = 1023, CELL = 8;
/** part de la vie qu'un coup doit emporter pour ouvrir la grâce, et durée de celle-ci (s) */
export const GROS_COUP = 0.15, GRACE = 0.35;

export class Sim implements SimApi {
  time = 0; dt = 1 / 60; tick = 0;
  readonly world: WorldData; dungeon: DungeonData | null = null; space: Space;
  heroic = false; tier = 0; evenement: SimApi['evenement'] = null;
  state: PlayerState; cls: ClassDef; player: Act; actors = new Map<number, Act>(); events: SimEvent[] = [];
  weather: SimApi['weather'] = { kind: 'clair', k: 0 }; hour = 8; paused = false;
  lockId = 0; softTargetId = 0; drops: Drop[] = [];

  // ── interne
  ctl = new P.Ctl(); place = new L.Place(); intent: Intent = IDLE;
  zones: C.Zone[] = []; projs: C.Proj[] = [];
  private list: Act[] = [];
  private rng: Rng; private ids = 1;
  private queue: SimEvent[] = [];
  private timers: { at: number; fn: () => void; live: boolean }[] = [];
  private real = 0; private slowUntil = 0; private slowScale = 1;
  private trapActor: Act | null = null;

  constructor(o: { world: WorldData; state: PlayerState; seed?: number }) {
    this.world = o.world; this.space = o.world; this.state = o.state; this.rng = new Rng(o.seed ?? 1);
    const cls = registry.data.classes[o.state.cls];
    if (!cls) throw new Error(`Classe inconnue : ${o.state.cls} (importer src/sim/index.ts, qui remplit registry.data)`);
    this.cls = cls;
    const a = (this.player = this.addActor('joueur', vec(o.state.pos)));
    a.defId = o.state.cls; a.name = o.state.name; a.faction = 'heros'; a.yaw = a.prevYaw = o.state.yaw; a.radius = 0.4;
    recompute(this, a);
    a.hp = a.maxHp; a.res = cls.res.start; a.stamina = a.stats.endurance;
    this.hour = (o.state.time / 60) % 24;
    for (const s of this.world.settlements) this.place.npcs.push(...s.npcs);
    L.enter(this, 'monde');
  }

  /** arme en main ; à défaut, celle de départ de la classe */
  get weapon(): WeaponDef {
    const w = registry.data.weapons, t = this.state.equip.arme?.weapon;
    return (t && w[t]) || w[this.cls.startWeapon];
  }

  // ───────────── Boucle
  step(dt: number, intent: Intent) {
    if (this.paused) return;
    this.real += dt;
    const h = this.real < this.slowUntil ? dt * this.slowScale : dt;
    this.dt = h; this.time += h; this.tick++; this.intent = intent; this.top = -1; this.dirty = true;
    const list = this.list, me = this.player;
    for (let i = 0; i < list.length; i++) { const a = list[i]; a.prev.x = a.pos.x; a.prev.y = a.pos.y; a.prev.z = a.pos.z; a.prevYaw = a.yaw; }
    this.runTimers();
    P.stepPlayer(this, h);
    M.stepMount(this, h);
    for (let i = 0, n = list.length; i < n; i++) {
      const a = list[i];
      if (a.gone) continue;
      if (a.dead || this.time >= a.endAt) { if (this.time >= a.endAt) this.remove(a.id); continue; }
      if (a === me) { this.stepActor(a, h); this.regen(a, h); continue; }
      if (a.kind === 'pnj') continue;
      if (a.kind === 'monstre' && a.combatUntil < this.time && Math.abs(a.pos.x - me.pos.x) + Math.abs(a.pos.z - me.pos.z) > SLEEP) continue;
      if (a.kind === 'boss') registry.bosses[a.defId]?.update(this, a, h);
      else if (a.def && !a.def.inerte) registry.ai[a.def.ai]?.(this, a, h);
      if (!a.gone && !a.dead) this.stepActor(a, h);
    }
    this.dirty = true;
    this.crowd();
    this.champ.avance(this);
    C.stepProjs(this, h);
    C.stepZones(this);
    L.stepPlace(this, h);
    for (const m of registry.systems) m.step?.(this, h);
    this.dispatch();
    if (this.swept) { let k = 0; for (const a of list) if (!a.gone) list[k++] = a; list.length = k; this.swept = false; this.dirty = true; }   // les cases de la grille pointent dans la liste
    intent.pressed.clear(); intent.released.clear();
  }

  /** Ce qui vit dans chaque acteur : incantation, statuts, Rupture, repousse, élan, gravité. */
  private stepActor(a: Act, h: number) {
    if (a.cast) C.stepCast(this, a);
    if (a.statuses.length) C.stepStatuses(this, a);
    if (a.dead) return;
    C.stepRupture(this, a);
    if (a.affixes.length) C.stepAffixes(this, a);
    if (a.elan) this.stepElan(a, h);
    if (a.shield > 0 && this.time >= a.shieldUntil) { a.shield = 0; C.removeStatus(this, a, 'bouclier'); }
    if (a.leech > 0 && this.time >= a.leechAt) { a.leechAt = this.time + 0.4; C.heal(this, a, a, a.leech); a.leech = 0; }
    const knock = a.kx !== 0 || a.kz !== 0;
    if (a !== this.player) {
      if (a.fear && !a.stun) { const v = (a.def?.speed ?? 5) * 0.8; a.yaw = turn(a.yaw, a.fearYaw, 10 * h); this.move(a, Math.sin(a.fearYaw) * v, Math.cos(a.fearYaw) * v, h, true); }
      if (knock) this.slide(a, a.kx * h, a.kz * h);
      this.settle(a, h);
    }
    if (knock) { const k = Math.exp(-5 * h); a.kx *= k; a.kz *= k; if (Math.abs(a.kx) + Math.abs(a.kz) < 0.15) a.kx = a.kz = 0; }
  }

  /** Altitude et allure d'un monstre : suit le sol, tombe des rebords, flotte, ou vole à sa hauteur. */
  private settle(a: Act, h: number) {
    const p = a.pos, g = this.space.heightAt(p.x, p.z), fly = a.def?.flying ?? 0;
    if (fly) { p.y = approach(p.y, g + fly, 6 * h); a.onGround = false; }
    else if (a.onGround) { if (g < p.y - 0.8) { a.onGround = false; a.vel.y = 0; } else p.y = Math.max(g, this.space.waterAt(p.x, p.z) - a.height * 0.7); }
    else { a.vel.y -= P.GRAVITY * h; p.y += a.vel.y * h; if (p.y <= g) { p.y = g; a.vel.y = 0; a.onGround = true; } }
    if (a.moved !== this.tick) { a.vel.x = a.vel.z = 0; if (a.kind !== 'boss' && a.onGround) a.loco = 'repos'; }
  }

  private stepElan(a: Act, h: number) {
    const e = a.elan!, d = Math.min(e.left, e.speed * h), x = a.pos.x, z = a.pos.z;
    this.slide(a, e.x * d, e.z * d, 0.7);
    if (a !== this.player || a.onGround) a.pos.y = a.def?.flying ? a.pos.y : Math.max(this.space.heightAt(a.pos.x, a.pos.z), a.onGround ? -Infinity : a.pos.y);
    e.left -= d;
    if (e.hit) {
      for (const t of this.query(a.pos.x, a.pos.z, e.r + a.radius)) {
        if (!this.hostile(a, t) || e.done.includes(t.id) || Math.abs(t.pos.y - a.pos.y) > 3) continue;
        e.done.push(t.id);
        C.hitWith(this, a, t, e.hit, e.ctx!, { melee: true, heavy: !!e.ctx!.ab?.tags?.includes('lourd'), parryable: !!e.ctx!.ab?.tags?.includes('parade') });
      }
      this.free();
    }
    const blocked = Math.hypot(a.pos.x - x, a.pos.z - z) < d * 0.3;
    if (a.elan !== e || (e.left > 1e-6 && !blocked)) return;
    a.elan = null;
    if (a !== this.player) return;
    const v = P.RUN * a.speedMul; a.vel.x = e.x * v; a.vel.z = e.z * v;
    if (!blocked) { const reste = v * Math.max(0, h - d / e.speed); this.slide(a, e.x * reste, e.z * reste); }   // le reste du pas se court : pas d'image à l'arrêt en fin de dash
  }

  private regen(a: Act, h: number) {
    const r = this.cls.res, fight = a.combatUntil > this.time;
    if (r.regen) a.res = clamp(a.res + r.regen * h, 0, a.maxRes);
    if (r.decay && !fight) a.res = Math.max(0, a.res - r.decay * h);
    if (!fight && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.04 * h);
  }

  /** Le héros ne traverse pas les corps, sauf pendant une esquive ; les gros le poussent plus qu'il ne les pousse. */
  private crowd() {
    const a = this.player;
    if (a.dead || a.elan || this.ctl.mount || this.time < this.ctl.rollUntil) return;
    for (const t of this.query(a.pos.x, a.pos.z, a.radius)) {
      if (t === a || t.kind === 'echo' || t.kind === 'familier' || t.invul || t.elan || Math.abs(t.pos.y - a.pos.y) > t.height) continue;
      const dx = a.pos.x - t.pos.x, dz = a.pos.z - t.pos.z, d = Math.hypot(dx, dz) || 0.01, over = a.radius + t.radius * 0.85 - d;
      if (over <= 0) continue;
      const mine = t.kind === 'monstre' && t.rank === 'normal' && t.radius < 0.8 ? 0.5 : 1, k = Math.min(over, 6 * this.dt);
      this.slide(a, (dx / d) * k * mine, (dz / d) * k * mine);
      if (mine < 1) this.slide(t, (-dx / d) * k * (1 - mine), (-dz / d) * k * (1 - mine));
    }
    this.free();
  }

  // ───────────── Événements et minuteries
  emit(e: SimEvent) { this.events.push(e); this.queue.push(e); }
  /** Les réactions à une réaction attendent le pas suivant : une boucle entre effets ne peut pas bloquer la partie. */
  private dispatch() {
    const q = this.queue;
    if (!q.length) return;
    this.queue = this.spare; this.spare = q;
    for (const e of q) {
      if (e.t === 'mort' && this.actors.get(e.id)?.kind === 'boss' && this.dungeon && this.actors.get(e.id)!.defId === this.dungeon.boss.id) this.place.bossDead = true;
      for (const m of registry.systems) m.onEvent?.(this, e);
      const ps = this.player.mods!.passives;
      for (let i = 0; i < ps.length; i++) registry.passives[ps[i].id]?.(this, this.player, e, ps[i].value);
    }
    q.length = 0;
  }
  private spare: SimEvent[] = [];
  after(delay: number, fn: () => void) {
    const t = { at: this.time + delay, fn, live: true };
    this.timers.push(t);
    return () => { t.live = false; };
  }
  private runTimers() {
    const T = this.timers;
    for (let guard = 0; guard < 500; guard++) {
      let k = -1, at = this.time + 1e-9;
      for (let i = 0; i < T.length; i++) if (T[i].at < at) { at = T[i].at; k = i; }   // le plus ancien d'abord ; à égalité, le premier posé
      if (k < 0) return;
      const t = T[k]; T.splice(k, 1);
      if (t.live) t.fn();
    }
  }
  slowmo(dur: number, scale: number) { this.slowUntil = this.real + dur; this.slowScale = scale; this.emit({ t: 'ralenti', dur, scale }); }
  nextId() { return this.ids++; }

  // ───────────── Hasard
  rand() { return this.rng.next(); }
  range(a: number, b: number) { return a + (b - a) * this.rng.next(); }
  pick<T>(a: readonly T[]) { return a[Math.floor(this.rng.next() * a.length)]; }
  chance(p: number) { return p > 0 && this.rng.next() < p; }

  // ───────────── Acteurs
  addActor(kind: Actor['kind'], pos: Vec3): Act {
    const a = new Act(this.nextId(), kind, pos);
    a.spawnedAt = this.time;
    this.actors.set(a.id, a); this.list.push(a); this.dirty = true;
    return a;
  }
  spawn(defId: string, pos: Vec3, o: { level?: number; rank?: Rank; yaw?: number; ownerId?: number; faction?: Actor['faction']; dur?: number; affixes?: string[]; name?: string } = {}): Act {
    const def = registry.data.monsters[defId], owner = o.ownerId ? this.actors.get(o.ownerId) : undefined, echo = defId === 'echo';
    if (!def && !echo) throw new Error(`Créature inconnue : ${defId}`);
    const boss = !!def && (def.ai === 'boss' || defId in registry.bosses), pet = echo || def.ai === 'familier' || (!!owner && owner.faction === 'heros');
    const a = this.addActor(echo ? 'echo' : boss ? 'boss' : pet ? 'familier' : 'monstre', this.groundAt(pos.x, pos.z));
    a.defId = defId; a.def = def ?? null; a.level = o.level ?? owner?.level ?? 1; a.rank = o.rank ?? (boss ? 'boss' : 'normal'); a.affixes = o.affixes ? [...o.affixes] : [];
    a.faction = o.faction ?? owner?.faction ?? 'ennemi'; a.ownerId = o.ownerId ?? 0; a.name = o.name ?? def?.name ?? 'Écho'; a.yaw = a.prevYaw = o.yaw ?? 0;
    if (pos.y > a.pos.y + 0.5 && !def?.flying) { a.pos.y = a.prev.y = pos.y; a.onGround = false; }
    if (def) {
      a.scale = def.scale * RANKS[a.rank].scale; a.radius = def.radius * RANKS[a.rank].scale; a.height = def.height * RANKS[a.rank].scale;
      if (def.flying) { a.pos.y += def.flying; a.prev.y = a.pos.y; a.onGround = false; }
    }
    a.maxRupture = C.maxRuptureOf(a.rank);
    if (pet && owner) this.petStats(a, owner); else recompute(this, a);
    a.hp = a.maxHp;
    if (o.dur) a.endAt = this.time + o.dur;
    for (const id of a.affixes) { const s = registry.data.affixes[id]?.status; if (s) C.addStatus(this, a, a, s, { dur: 1e6 }); }
    this.playAnim(a, 'apparait', 0.6);
    if (owner) this.emit({ t: 'invocation', id: a.id });
    if (boss) registry.bosses[defId]?.init(this, a);
    return a;
  }
  /** Un familier hérite de son maître : hp et dmg de sa fiche sont des parts de la vie et de la puissance du maître. */
  private petStats(a: Act, o: Act) {
    const b = a.base, d = a.def;
    Object.assign(b, o.base);
    b.vie = o.maxHp * (d?.hp ?? 1); b.puissance = o.base.puissance * (d?.dmg ?? 1); b.volDeVie = 0; b.vitesse = 0;
    a.baseDmg = o.baseDmg; Object.assign(a.baseSchool, o.baseSchool);
    refresh(a);
  }
  /** acteur fantôme qui signe les dégâts des pièges de donjon */
  trap(level: number, x: number, z: number): Act {
    const t = (this.trapActor ??= new Act(this.nextId(), 'pnj', { x, y: 0, z }));
    t.defId = 'piege'; t.name = 'Piège'; t.level = level; t.pos.x = x; t.pos.z = z; t.pos.y = this.player.pos.y; t.faction = 'ennemi';
    t.stats.critique = 0; t.stats.puissance = mobDmg(level);
    return t;
  }
  remove(id: number) {
    const a = this.actors.get(id);
    if (!a || a === this.player) return;
    a.gone = true; this.swept = true; this.actors.delete(id);
    if (this.lockId === id) this.lockId = 0;
    if (this.softTargetId === id) this.softTargetId = 0;
    for (const z of this.zones) if (z.src === a && !z.fired && !z.ghost) C.cancelZone(this, z.id);
    this.emit({ t: 'disparait', id });
  }
  private swept = false;
  /** vide le lieu : tout sauf le joueur */
  clearPlace() {
    for (const a of [...this.actors.values()]) if (a !== this.player) this.remove(a.id);
    for (const z of this.zones) if (!z.gone) this.emit({ t: 'zone_fin', zid: z.id });
    for (const p of this.projs) p.gone = true;
    this.zones.length = this.projs.length = this.timers.length = this.drops.length = 0;
    this.lockId = this.softTargetId = 0;
    P.dropAction(this);
  }

  hostile(a: Actor, b: Actor) { return b.kind !== 'echo' && a.faction !== b.faction && a.faction !== 'neutre' && b.faction !== 'neutre'; }
  dist(a: Actor, b: Actor) { return Math.max(0, flat(a.pos, b.pos) - a.radius - b.radius); }
  groundAt(x: number, z: number): Vec3 { return { x, y: this.space.heightAt(x, z), z }; }
  private readonly e1 = { x: 0, y: 0, z: 0 }; private readonly e2 = { x: 0, y: 0, z: 0 };
  /** a voit-il b ? (yeux à 1,5 m) */
  sees(a: Actor, b: Actor) {
    copy(this.e1, a.pos); copy(this.e2, b.pos); this.e1.y += 1.5; this.e2.y += Math.min(1.5, b.height * 0.8);
    return this.space.sight(this.e1, this.e2);
  }

  // ── grille spatiale : cases de 8 m hachées, listes chaînées dans les acteurs, reconstruite au plus une fois par usage après mouvement
  private head = new Int32Array(HASH + 1).fill(-1); private dirty = true; private maxR = 1;
  private pool: Act[][] = []; private top = -1;
  private build() {
    const L = this.list, H = this.head;
    H.fill(-1); this.dirty = false; this.maxR = 0.5;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.gone || a.dead) continue;
      a.cx = Math.floor(a.pos.x / CELL); a.cz = Math.floor(a.pos.z / CELL);
      const h = (a.cx * 73856093 ^ a.cz * 19349663) & HASH;
      a.next = H[h]; H[h] = i;
      if (a.radius > this.maxR) this.maxR = a.radius;
    }
  }
  /** Vivants dont le bord est à moins de r. Liste empruntée : rendre avec free() dans l'ordre inverse, ne pas la garder. */
  query(x: number, z: number, r: number): Act[] {
    if (this.dirty) this.build();
    const out = (this.pool[++this.top] ??= []), L = this.list, H = this.head, R = r + this.maxR + 1.2;
    out.length = 0;
    const x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL), z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > L.length) { for (const a of L) if (!a.gone && !a.dead && within(a, x, z, r)) out.push(a); return out; }
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++)
      for (let i = H[(cx * 73856093 ^ cz * 19349663) & HASH]; i >= 0; i = L[i].next) { const a = L[i]; if (a.cx === cx && a.cz === cz && !a.gone && !a.dead && within(a, x, z, r)) out.push(a); }
    return out;
  }
  free() { this.top--; }
  /** Vivants dont le corps touche la forme. Liste empruntée, comme query. */
  shapeQuery(sh: Shape, p: Vec3, yaw: number): Act[] {
    const R = sh.k === 'ligne' ? sh.len : sh.k === 'anneau' ? sh.r2 : sh.r, out = this.query(p.x, p.z, R);
    let k = 0;
    for (let i = 0; i < out.length; i++) if (inside(out[i], sh, p, yaw)) out[k++] = out[i];
    out.length = k;
    return out;
  }
  near(p: Vec3, r: number, faction?: Actor['faction']): Actor[] { const o = this.query(p.x, p.z, r).filter(a => !faction || a.faction === faction); this.free(); return o; }
  inShape(shape: Shape, pos: Vec3, yaw: number, faction?: Actor['faction']): Actor[] { const o = this.shapeQuery(shape, pos, yaw).filter(a => !faction || a.faction === faction); this.free(); return o; }

  // ───────────── Déplacement
  /** Glisse de (dx, dz) avec collisions et relief, par petits pas. Une marche plus haute que `step` arrête. */
  slide(a: Act, dx: number, dz: number, step = 0.6) {
    const p = a.pos, sp = this.space, len = Math.hypot(dx, dz);
    if (len < 1e-6) return;
    const n = Math.min(12, Math.ceil(len / 0.35)), sx = dx / n, sz = dz / n, high = p.y + step + (len / n) * 1.2;
    for (let i = 0; i < n; i++) {
      const x = p.x, z = p.z;
      p.x = x + sx; p.z = z + sz;
      sp.collide(p, a.radius, a.height);
      const top = Math.max(high, i ? sp.heightAt(x, z) + step : 0);
      if (sp.heightAt(p.x, p.z) > top) {                                 // falaise : longe la paroi si un des axes est libre
        p.x = x + sx; p.z = z; sp.collide(p, a.radius, a.height);
        if (Math.abs(sx) < 1e-5 || sp.heightAt(p.x, p.z) > top) { p.x = x; p.z = z + sz; sp.collide(p, a.radius, a.height); if (Math.abs(sz) < 1e-5 || sp.heightAt(p.x, p.z) > top) { p.x = x; p.z = z; break; } }
      }
    }
    if (!this.dungeon) { const m = this.world.size / 2 - 6; p.x = clamp(p.x, -m, m); p.z = clamp(p.z, -m, m); }
  }
  move(actor: Actor, vx: number, vz: number, dt: number, forced = false) {
    const a = actor as Act;
    if (a.dead || a.stun || a.root || (a.fear && !forced)) return;
    const k = a.kind === 'boss' || a.kind === 'joueur' ? 1 : a.speedMul;
    this.slide(a, vx * k * dt, vz * k * dt);
    if (a === this.player) return;
    a.vel.x = vx * k; a.vel.z = vz * k; a.moved = this.tick;
    const v = Math.hypot(vx, vz) * k;
    if (a.kind !== 'boss') a.loco = v < 0.3 ? 'repos' : v < 3.2 ? 'marche' : 'course';
  }
  teleport(a: Act, p: Vec3) { copy(a.pos, p); copy(a.prev, p); this.dirty = true; }
  /** clignement : avance dans la direction donnée jusqu'au premier obstacle */
  blink(a: Act, dx: number, dz: number) {
    const from = vec(a.pos), d = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(d / 0.5)), p = a.pos, sp = this.space;
    for (let i = 0; i < n; i++) {
      const x = p.x, z = p.z, g = sp.heightAt(x, z);
      p.x += dx / n; p.z += dz / n; sp.collide(p, a.radius, a.height);
      const up = sp.heightAt(p.x, p.z);
      if (up > g + 1.2 || Math.hypot(p.x - x, p.z - z) < (d / n) * 0.3) { p.x = x; p.z = z; break; }
      p.y = up;
    }
    a.elan = null; a.vel.x = a.vel.z = 0; copy(a.prev, a.pos); this.dirty = true;
    if (a === this.player) a.onGround = true;
    return from;
  }

  steer(actor: Actor, p: Vec3): number {
    const a = actor as Act, direct = yawTo(a.pos, p);
    if (this.time < a.steerAt) return a.steerYaw === Infinity ? direct : a.steerYaw;
    a.steerAt = this.time + 0.18 + (a.id % 5) * 0.02;
    const d = flat(a.pos, p), sp = this.space;
    copy(this.e1, a.pos); this.e1.y += 0.9;
    const clear = (y: number, r: number) => {
      const e = this.e2; e.x = Math.sin(y); e.y = 0; e.z = Math.cos(y);
      if (sp.ray(this.e1, e, r) < r - 0.05) return false;
      const w = a.radius + 0.1, s = this.side, o = this.probe;           // épaules : deux points de sonde poussés par les obstacles
      for (s.k = 1; s.k <= 2; s.k++) { o.x = a.pos.x + e.x * r * 0.5 * s.k; o.z = a.pos.z + e.z * r * 0.5 * s.k; o.y = a.pos.y; const ox = o.x, oz = o.z; sp.collide(o, w, a.height); if (Math.hypot(o.x - ox, o.z - oz) > w * 0.6) return false; }
      return Math.abs(sp.heightAt(o.x, o.z) - a.pos.y) < r * 1.2 + 0.6;
    };
    if (d < 1.5 || (clear(direct, Math.min(d, 3.5)) && (!a.detour || this.champ.droit(this, a, p.x, p.z)))) { a.detour = false; a.steerYaw = Infinity; return direct; }
    // le héros est derrière quelque chose : le champ de poursuite, jusqu'à ce que la voie soit libre de bout en bout (sinon on retombe dans le même creux)
    if (flat(p, this.player.pos) < 3) { const y = this.flow(a); if (y !== null) { a.detour = true; return (a.steerYaw = y); } }
    for (const off of [0.45, 0.9, 1.35, 1.9, 2.5]) for (const side of [a.steerSide, -a.steerSide]) {
      const y = wrap(direct + off * side);
      if (clear(y, 2.6)) { a.steerSide = side; return (a.steerYaw = y); }
    }
    return (a.steerYaw = direct);
  }
  private side = { k: 0 }; private probe = { x: 0, y: 0, z: 0 };

  /** Cap vers le joueur en suivant le champ : la case la plus avancée du chemin qu'on peut rejoindre tout droit. */
  private flow(a: Act): number | null {
    const F = this.champ; let i = Math.floor(a.pos.x), j = Math.floor(a.pos.z), v = F.lit(i, j), x = NaN, z = NaN, x0 = 0, z0 = 0;
    F.vuAt = this.time;
    for (let n = 0; n < 14 && v !== 0; n++) {
      let bi = i, bj = j, best = v < 0 ? 1e9 : v;
      for (let o = 0; o < 8; o++) { const u = VOIS[o][0], w = VOIS[o][1], q = F.lit(i + u, j + w); if (q >= 0 && q < best && F.pas(this, i, j, u, w)) { best = q; bi = i + u; bj = j + w; } }
      if (bi === i && bj === j) break;
      i = bi; j = bj; v = best;
      const c = F.place(i, j);
      if (n && !F.droit(this, a, c.x, c.z)) break;
      x = c.x; z = c.z; if (!n) { x0 = x; z0 = z; }
    }
    if (Number.isNaN(x)) return null;
    const y = Math.atan2(x - a.pos.x, z - a.pos.z), o = this.probe;       // épaule contre un angle de mur : on vise d'abord la case voisine, qui s'en écarte
    for (const r of [0.6, 1.2]) { const ox = (o.x = a.pos.x + Math.sin(y) * r), oz = (o.z = a.pos.z + Math.cos(y) * r); o.y = a.pos.y; this.space.collide(o, a.radius, a.height); if (Math.hypot(o.x - ox, o.z - oz) > 0.15) return Math.atan2(x0 - a.pos.x, z0 - a.pos.z); }
    return y;
  }
  readonly champ = new Champ();

  playAnim(a: Actor, tag: Actor['anim']['tag'], dur: number) { a.anim.tag = tag; a.anim.seq++; a.anim.at = this.time; a.anim.dur = dur; }

  // ───────────── Combat (voir combat.ts)
  use(a: Actor, ab: AbilityDef, aim: Aim) { return C.use(this, a as Act, ab, aim); }
  runActions(a: Actor, ab: AbilityDef | null, actions: Action[], aim: Aim) { C.run(this, a as Act, actions, aim, C.freeCtx(ab)); }
  telegraph(src: Actor, o: Parameters<SimApi['telegraph']>[1]) { return C.addZone(this, src as Act, o, C.freeCtx()); }
  cancelZone(zid: number) { C.cancelZone(this, zid); }
  shoot(src: Actor, o: Parameters<SimApi['shoot']>[1]) { return C.shoot(this, src as Act, o, C.freeCtx()); }
  apply(src: Actor, dst: Actor, effects: Effect[], o: { ability?: AbilityDef; heavy?: boolean; mul?: number; parryable?: boolean; dodgeable?: boolean } = {}) { C.hitWith(this, src as Act, dst as Act, effects, C.freeCtx(o.ability), o); }
  addStatus(src: Actor, dst: Actor, id: string, o?: { dur?: number; stacks?: number }) { C.addStatus(this, src as Act, dst as Act, id, o); }
  removeStatus(a: Actor, id: string) { C.removeStatus(this, a as Act, id); }
  status(a: Actor, id: string): StatusInst | undefined { return a.statuses.find(x => x.def.id === id); }
  addRupture(dst: Actor, amount: number) { C.addRupture(this, dst as Act, amount); }
  isInvulnerable(a: Actor) { return (a as Act).invul || a.iframeUntil > this.time; }
  kill(a: Actor, killer?: Actor) { C.kill(this, a as Act, killer as Act | undefined); }
  recompute(a: Actor) { recompute(this, a as Act); }
  bestTarget(a: Act, yaw: number, range: number, cone: number) { return P.bestTarget(this, a, yaw, range, cone); }
  playerAim(ab: AbilityDef) { return P.playerAim(this, ab); }
  staminaUsed() { P.staminaUsed(this); }

  /** Les échos (invocation « echo ») rejouent, une demi-seconde plus tard, chaque attaque de leur maître. Part de puissance : a.ai.part (0,35). */
  echoes(ab: AbilityDef, aim: Aim) {
    for (const e of this.list) if (e.kind === 'echo' && e.ownerId === this.player.id && !e.gone) {
      const acts = ab.actions.filter(x => x.t === 'coup' || x.t === 'projectile' || x.t === 'chaine' || (x.t === 'zone' && x.effects.length));
      if (!acts.length) continue;
      const ctx: Ctx = C.freeCtx(ab, e.ai.part ?? 0.35);
      this.after(0.5, () => { if (e.gone) return; const t = this.actors.get(aim.targetId ?? 0); e.yaw = t ? yawTo(e.pos, t.pos) : aim.yaw; this.playAnim(e, ab.anim, ab.lock); C.run(this, e, acts, { ...aim, yaw: e.yaw }, ctx, 1); });
    }
  }

  /** Le héros vient d'être blessé : un coup qui compte le fait reculer (0,3 à 1 m), un gros coup le met un court instant à l'abri du suivant. */
  playerHurt(src: Act, n: number, before: number, dot = false) {
    const a = this.player, c = this.ctl, part = n / a.maxHp;
    if (part > 0.1 && c.mount) M.dismount(this);
    if (!dot && part > GROS_COUP) c.graceUntil = this.time + GRACE;
    if (!dot && part > 0.08 && !c.mount && !a.elan && !a.unstoppable && this.time >= c.rollUntil) {
      const d = flat(src.pos, a.pos), f = 5 * clamp(part * 4, 0.3, 1);
      if (d > 0.05 && Math.hypot(a.kx, a.kz) < f) { a.kx = ((a.pos.x - src.pos.x) / d) * f; a.kz = ((a.pos.z - src.pos.z) / d) * f; }
      if (!C.busy(this, a)) this.playAnim(a, 'touche', 0.3);
    }
    C.proc(this, 'blesse', null, src);
    if (before > a.maxHp * 0.3 && a.hp <= a.maxHp * 0.3 && a.hp > 0) C.proc(this, 'vieBasse', null, src);
  }
  hurtFall(force: number) { const a = this.player; C.hurt(this, a, a, a.maxHp * Math.min(0.9, (force - 18) * 0.04), 'physique', { pure: true }); }
  playerDied() { M.dismount(this); this.lockId = 0; P.dropAction(this); this.playAnim(this.player, 'mort', 1.5); this.emit({ t: 'joueur_mort' }); }

  /** tonneaux et urnes d'un donjon : un coup suffit */
  breakNear(a: Act, sh: Shape) {
    const d = this.dungeon;
    if (!d?.breakables || !d.breakProp || a !== this.player) return;
    const R = sh.k === 'ligne' ? sh.len : sh.k === 'anneau' ? sh.r2 : sh.r;
    for (const b of d.breakables) {
      if (d.broken?.has(b.i) || Math.abs(b.x - a.pos.x) > R + 1 || Math.abs(b.z - a.pos.z) > R + 1) continue;
      const dd = Math.hypot(b.x - a.pos.x, b.z - a.pos.z);
      if (dd > R + b.r || Math.abs(wrap(Math.atan2(b.x - a.pos.x, b.z - a.pos.z) - a.yaw)) > (sh.k === 'cercle' ? 9 : 1.2)) continue;
      d.breakProp(b.i); this.emit({ t: 'casse', i: b.i, asset: b.asset, pos: { x: b.x, y: b.y, z: b.z } });
    }
  }

  potion() {
    const a = this.player, st = this.state, all = registry.data.consumables;
    const id = 'potion_vie' in all ? 'potion_vie' : Object.keys(st.consumables).find(k => all[k]?.effects.some(e => e.t === 'soin')) ?? '', def = all[id];
    if (!def || !(st.consumables[id] > 0)) { P.refuse(this, 'Plus de potion'); return; }
    if (a.hp >= a.maxHp) { P.refuse(this, 'Vie déjà pleine'); return; }
    if ((a.cds.get(id)?.ready ?? 0) > this.time) { P.refuse(this, 'Potion pas encore prête'); return; }
    st.consumables[id]--; a.cds.set(id, { ready: this.time + def.cd, charges: 0 });
    if (!C.busy(this, a)) this.playAnim(a, 'boit', 0.6);
    C.hitWith(this, a, a, def.effects, C.freeCtx(), {});
  }

  // ───────────── Lieux (voir places.ts)
  enter(space: 'monde' | DungeonId, o?: { heroic?: boolean; tier?: number }) { L.enter(this, space, o); }
  interaction() { return L.interaction(this); }
  interact() { L.interact(this); }

  // ───────────── Interface
  resolve(a: Actor, abilityId: string) { return resolve(this, a as Act, abilityId); }
  private infos: Partial<Record<ActionSlot, SlotInfo>> = {};
  /** L'objet renvoyé est réutilisé à chaque appel : à lire, pas à garder. */
  slot(s: ActionSlot): SlotInfo | null {
    const a = this.player, def = P.slotAbility(this, s);
    if (!def) return null;
    const o = (this.infos[s] ??= { def, ready: 0, cdLeft: 0, cd: 0, charges: 0, usable: true });
    const max = def.charges ?? 1, c = def.cd ? C.cooldown(this, a, def) : null;
    o.def = def; o.cd = def.cd; o.charges = c ? c.charges : max; o.ready = c && c.charges < max ? c.ready : 0;
    o.cdLeft = c && c.charges < 1 ? Math.max(0, c.ready - this.time) : 0;
    const why = P.locked(this, def) ? `Niveau ${def.level}` : s === 'roulade' && a.stamina < 25 ? 'Endurance insuffisante' : a.maxRes && def.cost && a.res < def.cost ? `${this.cls.res.name} : pas assez`
      : a.maxRes2 && def.cost2 && a.res2 < def.cost2 ? `${this.cls.res2!.name} : pas assez` : a.dead ? 'Mort' : C.stunned(this, a) ? 'Étourdi' : undefined;
    o.why = why ?? (o.charges < 1 ? 'Pas encore prêt' : undefined); o.usable = !o.why;
    return o;
  }

  // ───────────── Ordres de l'interface
  cmd(c: Command): CmdResult {
    for (const m of registry.systems) { const r = m.cmd?.(this, c); if (r) { return r; } }
    const st = this.state, a = this.player, ok: CmdResult = { ok: true }, no = (why: string): CmdResult => ({ ok: false, why });
    switch (c.t) {
      case 'reapparaitre': return L.respawn(this);
      case 'entrer': return L.go(this, c.dungeon, c);
      case 'sortir': return a.combatUntil > this.time && !a.dead ? no('Impossible en combat') : L.leave(this);
      case 'voyager': return L.travel(this, c.poi);
      case 'monture': return M.mount(this, c.mount);
      case 'monture_look': if (!st.mounts[c.mount]) return no('Monture inconnue'); if (!st.mounts.looks.includes(c.look)) return no('Apparence non débloquée'); st.mounts[c.mount] = c.look; return ok;
      case 'talent': {
        const t = this.cls.talents.find(x => x.id === c.id);
        if (!t) return no('Talent inconnu');
        const spent = (b?: number) => this.cls.talents.reduce((n, x) => n + (b === undefined || x.branch === b ? st.talents[x.id] ?? 0 : 0), 0), r = st.talents[t.id] ?? 0;
        if (r >= t.maxRank) return no('Rang maximum atteint');
        if (spent() >= st.level - 1) return no('Aucun point de talent disponible');
        if (spent(t.branch) < t.need) return no(`${t.need} points requis dans cette branche`);
        const q = t.requires ? this.cls.talents.find(x => x.id === t.requires) : undefined;
        if (q && (st.talents[q.id] ?? 0) < q.maxRank) return no(`« ${q.name} » doit être au maximum`);
        st.talents[t.id] = r + 1; recompute(this, a); return ok;
      }
      case 'talents_reset': if (a.combatUntil > this.time) return no('Impossible en combat'); st.talents = {}; recompute(this, a); return ok;
      case 'barre': {
        const ab = a.mods!.book.get(c.ability);
        if (!ab || ab === this.cls.ult || !this.cls.abilities.some(x => x.id === c.ability)) return no('Sort inconnu');
        if (P.locked(this, ab)) return no(`Se débloque au niveau ${ab.level}`);
        if (a.combatUntil > this.time) return no('Impossible en combat');
        const old = st.bar.indexOf(c.ability); if (old >= 0) st.bar[old] = st.bar[c.index];
        st.bar[c.index] = c.ability; return ok;
      }
    }
    return no('Ordre inconnu');
  }

  serialize() {
    const a = this.player, w = this.dungeon ? this.place.world : a.pos;
    copy(this.state.pos, w); this.state.yaw = this.dungeon ? this.place.worldYaw : a.yaw;
    return JSON.stringify(this.state);
  }
}

const VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const MAILLE = 128, TRANCHE = 300;
const cleDe = (i: number, j: number) => (i + 4096) * 8192 + j + 4096, caseDe = (i: number, j: number) => (j & (MAILLE - 1)) * MAILLE + (i & (MAILLE - 1));
/** Champ de poursuite, en donjon comme dehors : distances au joueur sur une maille d'un mètre, parcours en largeur par tranches de 300 cases par pas,
 *  et seulement quand un monstre est arrêté par un obstacle. Les tableaux glissent avec le joueur ; une case sondée reste connue. */
class Champ {
  /** dernière demande : sans demande depuis 0,6 s, rien n'est calculé */
  vuAt = -9;
  private sol = new Int8Array(MAILLE * MAILLE); private bords = new Uint8Array(MAILLE * MAILLE); private x = new Float32Array(MAILLE * MAILLE); private z = new Float32Array(MAILLE * MAILLE); private y = new Float32Array(MAILLE * MAILLE); private cle = new Int32Array(MAILLE * MAILLE);
  private d = new Int16Array(MAILLE * MAILLE); private e = new Int16Array(MAILLE * MAILLE); private file = new Int32Array(MAILLE * MAILLE);   // d : en service ; e : en cours
  private ci = 1e6; private cj = 1e6; private ni = 0; private nj = 0; private k = 0; private n = 0; private pretAt = -9; private etat = 0;
  private o = { x: 0, y: 0, z: 0 };
  /** nouveau lieu */
  oublie() { this.cle.fill(0); this.ci = 1e6; this.k = this.n = 0; this.vuAt = this.pretAt = -9; }
  /** distance au joueur, -1 si inconnue */
  lit(i: number, j: number) { return Math.abs(i - this.ci) < 63 && Math.abs(j - this.cj) < 63 ? this.d[caseDe(i, j)] : -1; }
  /** où se tenir dans cette case : son centre, écarté des murs */
  place(i: number, j: number) { const k = caseDe(i, j); this.p.x = this.x[k]; this.p.z = this.z[k]; return this.p; }
  private p = { x: 0, z: 0 };
  /** peut-on se tenir dans cette case ? */
  private libre(s: Sim, i: number, j: number) {
    const k = caseDe(i, j), c = cleDe(i, j);
    if (this.cle[k] === c) return this.sol[k] === 1;
    const x = i + 0.5, z = j + 0.5, o = this.o, D = s.dungeon, g = D ? D.grid[Math.floor((z - D.oz) / D.cell) * D.w + Math.floor((x - D.ox) / D.cell)] : 1;
    this.cle[k] = c; this.y[k] = o.y = s.space.heightAt(x, z); o.x = x; o.z = z; this.sol[k] = this.bords[k] = 0;
    if ((g !== 1 && g !== 2) || (!D && L.lave(s, x, z) > -Infinity)) return false;
    s.space.collide(o, 0.45, 1.8);
    if (Math.hypot(o.x - x, o.z - z) > 0.35) return false;
    this.x[k] = o.x; this.z[k] = o.z; this.sol[k] = 1; return true;
  }
  /** Passe-t-on d'une case à sa voisine ? Un corps sondé à mi-chemin révèle les murs minces, posés entre deux centres. Chaque bord est retenu. */
  pas(s: Sim, i: number, j: number, u: number, w: number): boolean {
    if (u && w) return this.pas(s, i, j, u, 0) && this.pas(s, i + u, j, 0, w) && this.pas(s, i, j, 0, w) && this.pas(s, i, j + w, u, 0);
    if (!this.libre(s, i, j) || !this.libre(s, i + u, j + w)) return false;
    const a = caseDe(i, j), b = caseDe(i + u, j + w), k = u + w > 0 ? a : b, su = u ? 1 : 4, o = this.o;
    if (!(this.bords[k] & su)) {
      const x = (o.x = (this.x[a] + this.x[b]) / 2), z = (o.z = (this.z[a] + this.z[b]) / 2); o.y = Math.max(this.y[a], this.y[b]);
      s.space.collide(o, 0.45, 1.8);
      this.bords[k] |= Math.abs(this.y[a] - this.y[b]) <= 1.6 && Math.hypot(o.x - x, o.z - z) < 0.2 ? su * 3 : su;
    }
    return !!(this.bords[k] & (su * 2));
  }
  /** La ligne droite jusqu'à (x, z) est-elle praticable pour ce corps ? */
  droit(s: Sim, a: Act, x: number, z: number) {
    const dx = x - a.pos.x, dz = z - a.pos.z, l = Math.hypot(dx, dz), n = Math.ceil(l / 0.5), w = a.radius > 0.6 ? a.radius - 0.3 : 0, ux = (dz / (l || 1)) * w, uz = (-dx / (l || 1)) * w;
    if (l > 60) return false;
    for (let c = w ? -1 : 0; c <= (w ? 1 : 0); c++) {
      let i = Math.floor(a.pos.x + ux * c), j = Math.floor(a.pos.z + uz * c);
      for (let q = 1; q <= n; q++) { const x1 = Math.floor(a.pos.x + (dx * q) / n + ux * c), z1 = Math.floor(a.pos.z + (dz * q) / n + uz * c); if ((x1 !== i || z1 !== j) && !this.pas(s, i, j, x1 - i, z1 - j)) return false; i = x1; j = z1; }
    }
    return true;
  }
  avance(s: Sim) {
    if (s.time - this.vuAt > 0.6) return;
    const F = this.file, max = s.dungeon ? 90 : 70;
    if (this.k === this.n) {
      const i = Math.floor(s.player.pos.x), j = Math.floor(s.player.pos.z), portes = s.dungeon ? (s.dungeon.openDoors?.size ?? 0) + (s.dungeon.broken?.size ?? 0) : 0;
      if (portes !== this.etat) { this.etat = portes; this.cle.fill(0); } else if ((i === this.ci && j === this.cj) || s.time - this.pretAt < 0.2) return;
      this.e.fill(-1); this.ni = i; this.nj = j; F[0] = cleDe(i, j); this.e[caseDe(i, j)] = 0; this.libre(s, i, j); this.k = 0; this.n = 1;
    }
    const E = this.e;
    for (let t = 0; t < TRANCHE && this.k < this.n; t++) {
      const c = F[this.k++], i = Math.floor(c / 8192) - 4096, j = (c % 8192) - 4096, v = E[caseDe(i, j)] + 1;
      if (v > max) continue;
      for (let o = 0; o < 4; o++) {
        const x = i + VOIS[o][0], z = j + VOIS[o][1], q = caseDe(x, z);
        if (E[q] >= 0 || Math.abs(x - this.ni) > 62 || Math.abs(z - this.nj) > 62 || (v > 1 ? !this.pas(s, i, j, x - i, z - j) : !this.libre(s, x, z))) continue;
        E[q] = v; F[this.n++] = cleDe(x, z);
      }
    }
    if (this.k < this.n) return;
    this.e = this.d; this.d = E; this.ci = this.ni; this.cj = this.nj; this.pretAt = s.time;
  }
}

const within = (a: Act, x: number, z: number, r: number) => { const R = r + a.radius; return (a.pos.x - x) ** 2 + (a.pos.z - z) ** 2 <= R * R; };
/** Le corps (cylindre) touche-t-il la forme ? La tolérance en hauteur grandit avec la distance, pour les pentes. */
export function inside(a: Act, sh: Shape, p: Vec3, yaw: number): boolean {
  const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz), r = a.radius, tol = 2.4 + d * 0.6;
  if (a.pos.y > p.y + tol || a.pos.y + a.height < p.y - tol) return false;
  if (sh.k === 'cercle') return d <= sh.r + r;
  if (sh.k === 'anneau') return d + r > sh.r && d - r < sh.r2 && !(d + r * 0.5 < sh.r);
  if (sh.k === 'ligne') { const f = dx * Math.sin(yaw) + dz * Math.cos(yaw), l = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)); return f > -r && f < sh.len + r && l < sh.w / 2 + r; }
  if (d > sh.r + r) return false;
  if (d <= r + 0.25) return true;
  const half = (sh.angle * Math.PI) / 360, off = Math.abs(wrap(Math.atan2(dx, dz) - yaw));
  return off <= half + Math.asin(Math.min(1, r / d));
}
