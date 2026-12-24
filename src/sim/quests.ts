// Moteur de quêtes : suivi des objectifs, escortes, vagues, livraisons, récompenses, et lecture pour l'interface (dialogues, repères, suivi).
import { BOSSES } from '../data/bosses';
import { CLASS_GEAR, goldUnit } from '../data/items';
import { CHAMPIONS, MONSTERS } from '../data/monsters';
import { MAIN_CHAIN, objectiveCount, QUESTS, type Objective, type QuestDef } from '../data/quests';
import type { Npc, Poi } from '../world/types';
import { engager } from './ai/cerveau';
import { registry, type SimApi } from './api';
import { MAX_LEVEL, xpToNext } from './curves';
import { addConsumable, bagFree, give, no } from './inventory';
import { bossKey, dropAt, makeItem } from './loot';
import { flat, turn, yawTo } from './math';
import { gainXp } from './progress';
import { Rng } from './rng';
import type { Sim } from './sim';
import { naitre, placeLibre } from './spawner';
import type { Actor, AiKind, AnimTag, CmdResult, Item, PlayerState, Vec3, ZoneId } from './types';

// ───────────── Mémoire de travail (non sauvegardée : elle se reconstruit)
interface Escort { quest: string; obj: number; id: number; joined: boolean; ambushes: number; foes: number[] }
interface Wave { quest: string; obj: number; foes: number[]; next: number }
interface Run { tic: number; last: Vec3; escort: Escort | null; wave: Wave | null; npcs: Map<string, Npc>; marks: QuestMarker[]; marksAt: number; vides: Map<string, number>; guet: { q: string; depuis: number; vu: number } }
const runs = new WeakMap<SimApi, Run>();
const run = (sim: SimApi): Run => {
  let r = runs.get(sim);
  if (!r) runs.set(sim, (r = { tic: 0, last: { ...sim.player.pos }, escort: null, wave: null, npcs: new Map(sim.world.settlements.flatMap((s) => s.npcs.map((n) => [n.id, n] as const))), marks: [], marksAt: -1, vides: new Map(), guet: { q: '', depuis: 0, vu: 0 } }));
  return r;
};
const poi = (sim: SimApi, id: string): Poi | undefined => sim.world.pois.find((p) => p.id === id);
const near = (sim: SimApi, p: { x: number; z: number } | undefined, r: number) => !!p && !sim.dungeon && Math.hypot(p.x - sim.player.pos.x, p.z - sim.player.pos.z) <= r;
const zoneNow = (sim: SimApi, p: Vec3): ZoneId | undefined => (sim.dungeon ? sim.world.pois.find((q) => q.dungeon === sim.dungeon!.id)?.zone : sim.world.zoneAt(p.x, p.z));
const nameOf = (sim: SimApi, npc: string) => run(sim).npcs.get(npc)?.name ?? 'le donneur de la quête';
export const enderOf = (q: QuestDef) => q.ender ?? q.giver;

// ───────────── Avancement
const need = objectiveCount;
/** Étape en cours : la plus petite étape inachevée, Infinity quand tout est fait. */
const stage = (q: QuestDef, c: number[]) => q.objectives.reduce((m, o, i) => (c[i] < need(o) ? Math.min(m, o.s ?? 0) : m), Infinity);
const open = (q: QuestDef, c: number[], i: number) => c[i] < need(q.objectives[i]) && (q.objectives[i].s ?? 0) <= stage(q, c);
/** Objectifs ouverts des quêtes en cours. */
function* live(sim: SimApi): Generator<[QuestDef, number, Objective, number[]]> {
  for (const [id, s] of Object.entries(sim.state.quests)) {
    const q = QUESTS[id]; if (!q || s.state !== 'active') continue;
    for (let i = 0; i < q.objectives.length; i++) if (open(q, s.counts, i)) yield [q, i, q.objectives[i], s.counts];
  }
}
const lineText = (o: Objective, c: number) => (need(o) > 1 ? `${o.label} : ${Math.floor(c)}/${need(o)}` : o.label);
function bump(sim: SimApi, q: QuestDef, i: number, n = 1, quiet = false) {
  const s = sim.state.quests[q.id]; if (s?.state !== 'active' || !open(q, s.counts, i)) return;
  const o = q.objectives[i], before = stage(q, s.counts);
  s.counts[i] = Math.min(need(o), s.counts[i] + n);
  if (quiet && s.counts[i] < need(o)) return;
  sim.emit({ t: 'quete', id: q.id, state: 'progres', text: lineText(o, s.counts[i]) });
  if (s.counts[i] >= need(o)) tidy(sim, q.id, i);
  const now = stage(q, s.counts);
  if (now === Infinity) { s.state = 'prete'; sim.emit({ t: 'quete', id: q.id, state: 'prete', text: `${q.name} : parlez à ${nameOf(sim, enderOf(q))}` }); }
  else if (now > before) for (const x of q.objectives) if ((x.s ?? 0) === now) sim.emit({ t: 'quete', id: q.id, state: 'progres', text: lineText(x, 0) });
}
/** Retire du sol les objets d'une quête (ou d'un seul objectif) et oublie escorte et vagues. */
function tidy(sim: SimApi, id: string, obj?: number) {
  const l = sim.drops ?? [], r = run(sim);
  for (let k = l.length - 1; k >= 0; k--) if (l[k].quest?.id === id && (obj === undefined || l[k].quest!.obj === obj)) l.splice(k, 1);
  if (obj !== undefined) return;
  if (r.escort?.quest === id) { sim.remove(r.escort.id); r.escort = null; }
  if (r.wave?.quest === id) { for (const f of r.wave.foes) sim.remove(f); r.wave = null; }
}

const lateKey = (id: string) => `livraison_${id}`;
/** Secondes restantes d'une livraison en cours. */
export const timeLeft = (st: PlayerState, id: string): number | null => (st.quests[id]?.state === 'active' && st.stats[lateKey(id)] ? Math.max(0, st.stats[lateKey(id)] - st.playtime) : null);
function fail(sim: SimApi, q: QuestDef, why: string) {
  drop(sim, q.id);
  sim.emit({ t: 'annonce', text: `${why} Reparlez à ${nameOf(sim, q.giver)} pour recommencer.`, tone: 'danger' });
}
function drop(sim: SimApi, id: string) {
  const st = sim.state;
  tidy(sim, id); delete st.quests[id]; delete st.stats[lateKey(id)];
  if (st.tracked === id) st.tracked = nextTracked(st);
}
const nextTracked = (st: PlayerState) => { const on = Object.keys(st.quests).filter((id) => st.quests[id].state !== 'rendue'); return on.find((id) => QUESTS[id]?.chapter) ?? on[0] ?? null; };

// ───────────── Conditions
const unlocked = (st: PlayerState, q: QuestDef) => !st.quests[q.id] && (q.requires ?? []).every((r) => st.quests[r]?.state === 'rendue');
export const available = (st: PlayerState, q: QuestDef) => unlocked(st, q) && st.level >= q.min;
/** Prochaine quête principale, même si le niveau manque encore ; null quand l'histoire est finie. */
export const nextMain = (st: PlayerState): QuestDef | null => { const id = MAIN_CHAIN.find((m) => st.quests[m]?.state !== 'rendue'); return id ? QUESTS[id] : null; };

// ───────────── Récompenses
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h; };
/** items : un au choix ; power : offert d'office */
export interface Reward { xp: number; gold: number; items: Item[]; power: Item | null }
/** Récompense exacte, connue d'avance : le même héros revoit toujours les mêmes objets. L'expérience est une part de niveau, comptée au niveau du héros jusqu'à 3 au-dessus de la quête : en avance, on avance encore. */
export function rewardOf(st: PlayerState, q: QuestDef): Reward {
  const r = q.reward, rng = new Rng(hash(q.id + st.cls + st.name)), rand = () => rng.next(), g = CLASS_GEAR[st.cls], held = st.equip.arme?.weapon;
  const items = (r.choice?.slots ?? []).filter((s) => s !== 'gauche' || g.offhands.length)
    .map((slot) => makeItem(rand, { cls: st.cls, ilvl: q.level + 1, rarity: r.choice!.rarity, slot, kind: slot === 'arme' && held && g.weapons.includes(held) ? { weapon: held } : undefined }));
  let fixe = r.power ? makeItem(rand, { cls: st.cls, ilvl: q.level + 5, rarity: 'relique', power: r.power }) : null;
  if (r.don) { const { tint, name, flavor, ...o } = r.don, it = makeItem(rand, { cls: st.cls, ilvl: q.level + 3, ...o }); fixe = { ...it, name, flavor, look: { ...it.look, tint }, verrou: true }; }
  return {
    xp: st.level >= MAX_LEVEL ? 0 : Math.round(r.xp * xpToNext(Math.max(q.level, Math.min(st.level, q.level + 3)))), items, power: fixe,
    // au niveau maximum, l'expérience se change en or
    gold: Math.round(goldUnit(q.level) * (r.gold + (st.level >= MAX_LEVEL ? r.xp * 60 : 0))),
  };
}
function reward(sim: SimApi, q: QuestDef, choice?: number): CmdResult {
  const st = sim.state, r = rewardOf(st, q), won = [...(r.items.length ? [r.items[choice ?? -1]] : []), ...(r.power ? [r.power] : [])];
  if (won.some((i) => !i)) return no('Choisissez votre récompense.');
  if (bagFree(st) < won.length) return no('Sac plein : faites de la place pour la récompense.');
  st.quests[q.id].state = 'rendue'; delete st.stats[lateKey(q.id)];
  if (st.tracked === q.id || !st.tracked) st.tracked = nextTracked(st);
  sim.emit({ t: 'quete', id: q.id, state: 'rendue', text: q.name });
  for (const item of won) { give(st, item); sim.emit({ t: 'ramasse', drop: { id: 0, pos: { ...sim.player.pos }, item, at: sim.time } }); }
  if (q.reward.don && r.power && !st.equip[q.reward.don.slot]) sim.cmd({ t: 'equiper', uid: r.power.uid });
  if (r.gold) { st.gold += r.gold; sim.emit({ t: 'or', amount: r.gold }); }
  for (const [id, n] of q.reward.consumables ?? []) addConsumable(st, id, n);
  const m = q.reward.mount;
  if (m) {
    st.mounts[m.kind] ??= m.look; if (!st.mounts.looks.includes(m.look)) st.mounts.looks.push(m.look);
    sim.emit({ t: 'annonce', text: m.kind === 'cheval' ? 'Prune vous suivra partout, sauf sous terre.' : 'Votre dragon a choisi. Levez les yeux.', tone: 'legende' });
  }
  if (q.chapter && MAIN_CHAIN.filter((id) => QUESTS[id].chapter === q.chapter).every((id) => st.quests[id]?.state === 'rendue')) sim.emit({ t: 'annonce', text: `Chapitre ${q.chapter} terminé`, tone: 'legende' });
  gainXp(sim, r.xp);
  return { ok: true };
}

// ───────────── Lecture pour l'interface
export interface Dialogue {
  npc: Npc | undefined;
  ready: QuestDef[];                                                     // à rendre ici : texte done, récompenses rewardOf()
  talk: { quest: QuestDef; text: string }[];                             // réplique liée à une quête en cours
  offers: QuestDef[];                                                    // à proposer : texte offer
  active: QuestDef[];                                                    // en cours, à rendre ici : texte progress
  later: QuestDef[];                                                     // pas encore le niveau (min)
}
export function questsFor(sim: SimApi, npc: string): Dialogue {
  const st = sim.state, all = Object.values(QUESTS), on = (s: string) => all.filter((q) => st.quests[q.id]?.state === s && enderOf(q) === npc);
  return {
    npc: run(sim).npcs.get(npc), ready: on('prete'), active: on('active'),
    talk: all.flatMap((quest) => (st.quests[quest.id] && st.quests[quest.id].state !== 'rendue' ? quest.objectives.flatMap((o) => (o.k === 'parler' && o.npc === npc && (o.s ?? 0) <= stage(quest, st.quests[quest.id].counts) ? [{ quest, text: o.text }] : [])) : [])),
    offers: all.filter((q) => q.giver === npc && available(st, q)), later: all.filter((q) => q.giver === npc && unlocked(st, q) && st.level < q.min),
  };
}
/** À appeler quand le dialogue s'ouvre : valide les objectifs « parler », puis renvoie de quoi l'afficher. */
export function talkTo(sim: SimApi, npc: string): Dialogue {
  for (const [q, i, o] of [...live(sim)]) if (o.k === 'parler' && o.npc === npc) bump(sim, q, i);
  return questsFor(sim, npc);
}
/** Signe au-dessus d'un PNJ : quête à prendre (principale ou non), à rendre, en cours. */
export function npcMark(sim: SimApi, npc: string): 'principale' | 'offre' | 'rendre' | 'parler' | 'attente' | null {
  const d = questsFor(sim, npc);
  if (d.ready.length) return 'rendre';
  for (const [, , o] of live(sim)) if ((o.k === 'parler' || o.k === 'livrer') && o.npc === npc) return 'parler';
  return d.offers.some((q) => q.chapter) ? 'principale' : d.offers.length ? 'offre' : d.active.length ? 'attente' : null;
}
export interface QuestLine { text: string; count: number; need: number; done: boolean; open: boolean }
/** Lignes du suivi à l'écran et du journal. */
export function questLines(sim: SimApi, id: string): QuestLine[] {
  const q = QUESTS[id], s = sim.state.quests[id]; if (!q || !s) return [];
  if (s.state === 'prete') return [{ text: `Parler à ${nameOf(sim, enderOf(q))}`, count: 0, need: 1, done: false, open: true }];
  return q.objectives.map((o, i) => ({ text: o.label, count: Math.floor(s.counts[i]), need: need(o), done: s.counts[i] >= need(o), open: open(q, s.counts, i) }));
}
export interface QuestMarker { quest: string; kind: 'offre' | 'rendre' | 'objectif'; main: boolean; x: number; z: number; r: number; label: string }
/** Repères pour la carte, la boussole et le monde (r = 0 : point, sinon zone de recherche). Recalculés quatre fois par seconde. */
export function questMarkers(sim: SimApi): QuestMarker[] {
  const r = run(sim); if (r.marksAt >= 0 && sim.time - r.marksAt < 0.25 && sim.time >= r.marksAt) return r.marks;
  r.marksAt = sim.time;
  const st = sim.state, out: QuestMarker[] = [], npc = (id: string) => r.npcs.get(id);
  const add = (q: QuestDef, kind: QuestMarker['kind'], p: { x: number; z: number } | undefined, label: string, rad = 0) => { if (p) out.push({ quest: q.id, kind, main: !!q.chapter, x: p.x, z: p.z, r: rad, label }); };
  if (sim.dungeon) {
    for (const [q, , o] of live(sim)) if (o.k === 'boss' && o.id === bossKey(sim.dungeon.boss.id)) add(q, 'objectif', sim.dungeon.boss, o.label);
    return (r.marks = out);
  }
  for (const q of Object.values(QUESTS)) {
    if (available(st, q)) add(q, 'offre', npc(q.giver), q.name);
    else if (st.quests[q.id]?.state === 'prete') add(q, 'rendre', npc(enderOf(q)), q.name);
  }
  for (const [q, i, o] of live(sim)) switch (o.k) {
    case 'tuer': case 'collecter': {
      const at = o.k === 'tuer' && o.at ? poi(sim, o.at) : undefined;
      if (at) { add(q, 'objectif', at, o.label, Math.max(at.r, 40)); break; }
      let best: { x: number; z: number; r: number } | undefined, d = Infinity;
      for (const a of sim.world.spawns) if ((!o.zone || a.zone === o.zone) && a.monsters.some((m) => o.ids.includes(m))) {
        const k = q.id + a.id; let x = Math.hypot(a.x - sim.player.pos.x, a.z - sim.player.pos.z);
        // aire nettoyée : le repère mène à la suivante, le temps qu'elle se repeuple
        if (x < a.r * 0.6 && ![...sim.actors.values()].some((m) => !m.dead && o.ids.includes(m.defId) && Math.hypot(m.pos.x - a.x, m.pos.z - a.z) < a.r + 25)) r.vides.set(k, sim.time + 90);
        if ((r.vides.get(k) ?? 0) > sim.time) x += 1e5;
        if (x < d) { d = x; best = a; }
      }
      add(q, 'objectif', best, o.label, best?.r); break;
    }
    case 'boss': add(q, 'objectif', sim.world.pois.find((p) => p.dungeon === BOSSES[o.id]?.instance), o.label); break;
    case 'faille': add(q, 'objectif', sim.world.pois.find((p) => p.kind === 'faille'), o.label); break;
    case 'parler': case 'livrer': add(q, 'objectif', npc(o.npc), o.label); break;
    case 'escorter': add(q, 'objectif', poi(sim, r.escort?.quest === q.id && r.escort.obj === i && r.escort.joined ? o.to : o.from), o.label); break;
    case 'aller': case 'toucher': case 'defendre': add(q, 'objectif', poi(sim, o.at), o.label); break;
    case 'ramasser': { const l = (sim.drops ?? []).filter((x) => x.quest?.id === q.id && x.quest.obj === i); if (l.length) for (const x of l) add(q, 'objectif', x.pos, o.item); else add(q, 'objectif', poi(sim, o.at), o.label, o.r ?? 20); break; }
  }
  return (r.marks = out);
}

// ───────────── Escorte : le compagnon suit le héros, qui choisit la route
registry.data.monsters.escorte = { ...MONSTERS.caravanier, id: 'escorte', name: 'Compagnon', ai: 'escorte' as AiKind, hp: 4, abilities: [], codex: '' };
(registry.ai as Record<string, typeof escorte>).escorte = escorte;
function escorte(sim: SimApi, a: Actor, dt: number) {
  const p = sim.player, d = flat(a.pos, p.pos), fight = a.combatUntil > sim.time;
  if (!fight && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.05 * dt);
  if (!a.ai.joined || p.dead) return;
  if (d > 26 && d < 60 && p.loco !== 'cheval' && p.onGround) {            // coincé derrière un rocher : il réapparaît dans le dos du héros (pas après un voyage rapide)
    a.pos.x = a.prev.x = p.pos.x - Math.sin(p.yaw) * 3; a.pos.z = a.prev.z = p.pos.z - Math.cos(p.yaw) * 3; sim.space.collide(a.pos, a.radius, a.height); a.pos.y = a.prev.y = sim.space.heightAt(a.pos.x, a.pos.z); return;
  }
  if (d < (a.ai.go ? 2.6 : 4)) { a.ai.go = false; a.yaw = turn(a.yaw, yawTo(a.pos, p.pos), 6 * dt); return; }
  a.ai.go = true;
  const y = sim.steer(a, p.pos), v = Math.min(8.5, 2.5 + d);
  a.yaw = turn(a.yaw, y, 9 * dt); sim.move(a, Math.sin(y) * v, Math.cos(y) * v, dt);
}
// ───────────── Survol : le dragon traverse le ciel au-dessus du héros. Rien à combattre, une promesse.
registry.data.monsters.survol = { ...BOSSES.ignaroth, id: 'survol', ai: 'survol' as AiKind, abilities: [], radius: 0, height: 10, flying: 15 };
(registry.ai as Record<string, typeof survol>).survol = survol;
function survol(sim: SimApi, a: Actor, dt: number) {
  a.pos.x += Math.sin(a.yaw) * 27 * dt; a.pos.z += Math.cos(a.yaw) * 27 * dt;
  if (sim.time >= a.anim.at + a.anim.dur) sim.playAnim(a, (a.ai.vu ? 'vol' : 'plane') as AnimTag, a.ai.vu ? 1.13 : 4);
  if (!a.ai.vu && flat(a.pos, sim.player.pos) < 40) { a.ai.vu = true; a.anim.dur = 0; sim.emit({ t: 'rencontre', id: a.id, rank: 'normal' }); }
  if (a.ai.vu && !a.ai.dit && flat(a.pos, sim.player.pos) > 55) { a.ai.dit = true; say(sim, 'Des ailes. Immenses. Le temps de lever la tête, il ne reste que le vent.', 'legende'); }
}
function passe(sim: SimApi) {
  const p = sim.player, yaw = (sim as Sim).intent.aimYaw, a = sim.spawn('survol', { x: p.pos.x - Math.sin(yaw) * 100, y: 0, z: p.pos.z - Math.cos(yaw) * 100 }, { yaw, faction: 'neutre', dur: 12 });      // dans l'axe du regard : on le voit s'éloigner
  a.kind = 'familier'; a.defId = 'ignaroth';                             // familier : il vit même loin du héros ; ignaroth : il en a le cri
}

/** Fait surgir une troupe autour d'un point et la lance : les pairs sur a, les impairs sur b. */
function assault(sim: SimApi, defs: string[], c: Vec3, r: number, level: number, a: Actor, b: Actor): number[] {
  const y0 = sim.rand() * 6.283;
  return defs.map((def, i) => {
    const y = y0 + (i / defs.length) * 2.4, p = placeLibre(sim, c.x + Math.sin(y) * r, c.z + Math.cos(y) * r, 5, MONSTERS[def].radius) ?? { ...c };
    const m = naitre(sim, def, p, { level, yaw: yawTo(p, c), laisse: 90 });
    sim.after(0.4 + i * 0.2, () => { if (!m.dead) engager(sim, m, i % 2 || a.dead ? b : a); });
    return m.id;
  });
}
const prouesse = (nom: string) => `champion_${nom}`;
/** Le champion d'une quête est mort depuis peu ou manque à l'appel : il revient quand le héros approche de son repaire. */
function stepChampion(sim: SimApi, q: QuestDef, o: Objective & { k: 'tuer' }) {
  const l = o.name && o.at ? poi(sim, o.at) : undefined, c = l && CHAMPIONS[l.zone]; if (!c || !near(sim, l, 80)) return;
  const la = [...sim.actors.values()].filter((a) => !a.dead && a.name.includes(o.name!)), double = la.slice(1).find((a) => a.combatUntil < sim.time);
  if (double) sim.remove(double.id); if (la.length) return;
  const g = run(sim).guet; if (g.q !== q.id || sim.time - g.vu > 1) { g.q = q.id; g.depuis = sim.time; } g.vu = sim.time;
  if (sim.time - g.depuis < 4) return;                                   // laisse le temps aux apparitions ordinaires : jamais deux champions à la fois
  const p = placeLibre(sim, l.x, l.z, 30, 1); if (p) naitre(sim, c.def, p, { level: l.level ?? q.level, rank: 'rare', affixes: c.affixes, name: c.name, laisse: 60 });
}
const alive = (sim: SimApi, l: number[]) => l.some((id) => { const a = sim.actors.get(id); return !!a && !a.dead; });
const say = (sim: SimApi, text: string, tone: 'info' | 'danger' | 'succes' | 'legende' = 'info') => sim.emit({ t: 'annonce', text, tone });

function stepEscort(sim: SimApi, q: QuestDef, i: number, o: Objective & { k: 'escorter' }) {
  const r = run(sim), from = poi(sim, o.from), to = poi(sim, o.to); if (!from || !to || sim.dungeon) return;
  let e = r.escort; const name = nameOf(sim, o.npc);
  if (!e) {
    if (!near(sim, from, 70)) return;
    const p = placeLibre(sim, from.x, from.z, Math.max(6, from.r * 0.5)) ?? { x: from.x, y: sim.space.heightAt(from.x, from.z), z: from.z };
    const a = sim.spawn('escorte', p, { level: q.level, faction: 'heros', name });
    a.kind = 'familier'; a.ai.npc = r.npcs.get(o.npc); a.ai.joined = false;
    r.escort = { quest: q.id, obj: i, id: a.id, joined: false, ambushes: 0, foes: [] };
    return;
  }
  if (e.quest !== q.id || e.obj !== i) return;                            // une escorte à la fois
  const a = sim.actors.get(e.id), lost = (text: string) => { sim.remove(e!.id); r.escort = null; say(sim, text, 'danger'); };
  if (!a) { r.escort = null; return; }
  if (a.dead) return lost(`${name} est à terre. Il faudra repartir de : ${from.name}.`);
  const d = flat(a.pos, sim.player.pos);
  if (!e.joined) { if (d < 6) { e.joined = a.ai.joined = true; say(sim, `${name} vous suit. Direction : ${to.name}.`); } else if (d > 140) { sim.remove(e.id); r.escort = null; } return; }
  if (d > 120) return lost(`${name} vous a perdu de vue et rebrousse chemin.`);
  const total = Math.hypot(from.x - to.x, from.z - to.z), left = Math.hypot(a.pos.x - to.x, a.pos.z - to.z);
  if (e.ambushes < 2 && left < total * (e.ambushes ? 0.35 : 0.7)) { e.ambushes++; e.foes = assault(sim, o.ambush, a.pos, 14, q.level, a, sim.player); say(sim, `On vous attendait ! Protégez ${name}.`, 'danger'); }
  if (left < Math.max(14, to.r) && !alive(sim, e.foes)) { r.escort = null; a.ai.joined = false; sim.after(12, () => sim.remove(a.id)); bump(sim, q, i); }
}

function stepWaves(sim: SimApi, q: QuestDef, i: number, o: Objective & { k: 'defendre' }, counts: number[]) {
  const r = run(sim), p = poi(sim, o.at); if (!p || sim.dungeon) return;
  const w = r.wave;
  if (!w) { if (near(sim, p, 30) && !sim.player.dead) { const d = o.delai ?? 2.5; r.wave = { quest: q.id, obj: i, foes: [], next: sim.time + d }; sim.after(d - 2.5, () => say(sim, o.annonce, 'danger')); } return; }
  if (w.quest !== q.id || w.obj !== i) return;
  if (sim.player.dead || !near(sim, p, 75)) { for (const f of w.foes) sim.remove(f); r.wave = null; say(sim, 'Position abandonnée. Revenez pour reprendre la défense.'); return; }
  if (w.foes.length && !alive(sim, w.foes)) { w.foes = []; w.next = sim.time + 3; bump(sim, q, i); if (counts[i] >= need(o)) r.wave = null; return; }
  if (!w.foes.length && sim.time >= w.next) { w.foes = assault(sim, o.waves[counts[i]], { x: p.x, y: sim.player.pos.y, z: p.z }, 18, q.level, sim.player, sim.player); if (counts[i]) say(sim, `Vague ${counts[i] + 1} sur ${o.waves.length} !`, 'danger'); }
}

/** Pose au sol, près du lieu, ce qui manque encore à ramasser. */
function stepPickups(sim: SimApi, q: QuestDef, i: number, o: Objective & { k: 'ramasser' }, counts: number[]) {
  const p = poi(sim, o.at); if (!p || !near(sim, p, 130)) return;
  const there = (sim.drops ?? []).filter((d) => d.quest?.id === q.id && d.quest.obj === i).length, rad = o.r ?? Math.max(10, Math.min(26, p.r));
  for (let k = there; k < need(o) - counts[i]; k++) {
    const y = sim.rand() * 6.283, at = placeLibre(sim, p.x, p.z, rad, 0.4) ?? { x: p.x + Math.sin(y) * rad * 0.6, y: 0, z: p.z + Math.cos(y) * rad * 0.6 };
    dropAt(sim, at, { quest: { id: q.id, obj: i, name: o.item, icon: o.icon } }, 0);
  }
}

// ───────────── Système
const TOUCH = 9;
registry.systems.push({
  name: 'quetes',
  enter(sim) { const r = run(sim); r.escort = null; r.wave = null; r.last = { ...sim.player.pos }; r.marksAt = -1; },
  step(sim) {
    const r = run(sim), p = sim.player;
    const moved = Math.hypot(p.pos.x - r.last.x, p.pos.z - r.last.z), ride = p.loco === 'cheval' ? 'galop' : p.loco === 'dragon_vol' ? 'vol' : null;
    r.last.x = p.pos.x; r.last.z = p.pos.z;
    if (ride && moved > 0 && moved < 3) for (const [q, i, o] of [...live(sim)]) if (o.k === 'faire' && o.what === ride) bump(sim, q, i, moved, true);
    if (sim.time < r.tic) return;
    r.tic = sim.time + 0.25;
    for (const [q, i, o, c] of [...live(sim)]) switch (o.k) {
      case 'aller': { const l = poi(sim, o.at); if (l && near(sim, l, Math.max(12, Math.min(45, l.r)))) bump(sim, q, i); break; }
      case 'ramasser': stepPickups(sim, q, i, o, c); break;
      case 'tuer': stepChampion(sim, q, o); break;
      case 'escorter': stepEscort(sim, q, i, o); break;
      case 'defendre': stepWaves(sim, q, i, o, c); break;
      case 'livrer':
        if (near(sim, r.npcs.get(o.npc), 7)) bump(sim, q, i);
        else if (p.loco === 'dragon_vol') fail(sim, q, 'À dos de dragon, le colis n’a pas supporté l’altitude.');
        else if (timeLeft(sim.state, q.id) === 0) fail(sim, q, 'Trop tard !');
    }
  },
  onEvent(sim, e) {
    const me = sim.player.id, all = (f: (q: QuestDef, i: number, o: Objective, c: number[]) => void) => { for (const [q, i, o, c] of [...live(sim)]) f(q, i, o, c); };
    switch (e.t) {
      case 'mort': {
        const a = sim.actors.get(e.id); if (!a || e.killer !== me || a.faction !== 'ennemi') return;
        const zone = zoneNow(sim, e.pos); if (a.rank === 'rare' && Object.values(CHAMPIONS).some((c) => c.name === a.name)) sim.state.stats[prouesse(a.name)] = 1;
        const here = (o: { zone?: ZoneId; at?: string }) => { const l = o.at ? poi(sim, o.at) : undefined; return (!o.zone && !l) || (!!o.zone && zone === o.zone) || (!!l && !sim.dungeon && Math.hypot(l.x - e.pos.x, l.z - e.pos.z) < Math.max(140, l.r * 3)); };
        all((q, i, o, c) => {
          if (o.k === 'defi' && o.ids.includes(a.defId)) bump(sim, q, i);
          if (o.k === 'tuer' && o.ids.includes(a.defId) && (o.name ? a.name.includes(o.name) : here(o))) bump(sim, q, i);
          if (o.k === 'collecter' && o.ids.includes(a.defId) && here(o)) {
            // chaque échec augmente la chance suivante d'un quart
            const k = `essais_${q.id}_${i}`, st = sim.state.stats, tries = st[k] ?? 0, there = (sim.drops ?? []).filter((d) => d.quest?.id === q.id && d.quest.obj === i).length;
            if (c[i] + there >= need(o)) return;
            if (sim.rand() * 100 < o.pct * (1 + tries * 0.25)) { delete st[k]; dropAt(sim, e.pos, { quest: { id: q.id, obj: i, name: o.item, icon: 'ui/quete' } }, 0.8); } else st[k] = tries + 1;
          }
        });
        return;
      }
      case 'ramasse': { const d = e.drop.quest; if (d && QUESTS[d.id]) bump(sim, QUESTS[d.id], d.obj); return; }
      case 'degats':
        if (e.dst === me && e.src !== me && e.amount > 0 && !e.blocked) all((q, i, o, c) => { if (o.k === 'defi' && c[i] > 0) { c[i] = 0; sim.emit({ t: 'quete', id: q.id, state: 'progres', text: 'Touché ! On recommence à zéro.' }); } });
        return;
      case 'boss_fin': {
        const a = sim.actors.get(e.id); if (!e.win || !a) return;
        const id = bossKey(a.defId), rift = sim.dungeon?.id === 'faille';
        all((q, i, o) => { if (o.k === 'faille' ? rift : o.k === 'boss' && !rift && (o.id === '*' || o.id === id) && (!o.heroic || sim.heroic)) bump(sim, q, i); });
        return;
      }
      case 'parade': case 'esquive_parfaite': case 'rompu': {
        const what = e.t === 'parade' ? 'parade' : e.t === 'rompu' ? 'rupture' : 'esquive';
        if ((e.id === me) !== (what === 'rupture')) all((q, i, o) => { if (o.k === 'faire' && o.what === what) bump(sim, q, i); });
        return;
      }
    }
  },
  offers(sim) {
    let best: { kind: 'levier' | 'oeuf'; label: string; id: string; d: number } | null = null;
    for (const [q, i, o] of live(sim)) if (o.k === 'toucher') {
      const p = poi(sim, o.at); if (!p || !near(sim, p, TOUCH)) continue;
      const d = Math.max(0, Math.hypot(p.x - sim.player.pos.x, p.z - sim.player.pos.z) - 4);          // passe avant l'autel ou le coffre du même lieu
      if (!best || d < best.d) best = { kind: o.as ?? 'levier', label: o.label, id: `quete:${q.id}:${i}`, d };
    }
    return best;
  },
  interact(sim, id, kind) {
    if (kind === 'pnj') { talkTo(sim, id); return false; }                // l'interface ouvre le dialogue
    const [tag, quest, i] = id.split(':'); if (tag !== 'quete' || !QUESTS[quest]) return false;
    const o = QUESTS[quest].objectives[+i];
    if (o?.k === 'toucher') { if (o.say) say(sim, o.say, QUESTS[quest].chapter ? 'legende' : 'info'); if (o.survol) passe(sim); }
    bump(sim, QUESTS[quest], +i);
    return true;
  },
  cmd(sim, c): CmdResult | undefined {
    const st = sim.state, away = (npc: string) => { const n = run(sim).npcs.get(npc); return !!n && !near(sim, n, 9); };
    switch (c.t) {
      case 'quete_accepte': {
        const q = QUESTS[c.id];
        if (!q || st.quests[c.id]) return no('Cette quête n’est pas à prendre.');
        if (!unlocked(st, q)) return no('Il est trop tôt pour cette quête.');
        if (st.level < q.min) return no(`Revenez au niveau ${q.min}.`);
        if (away(q.giver)) return no(`Parlez d’abord à ${nameOf(sim, q.giver)}.`);
        for (const o of q.objectives) if (o.k === 'livrer') { if (!st.mounts.cheval) return no('Il vous faut un cheval.'); st.stats[lateKey(q.id)] = st.playtime + o.time; }
        st.quests[q.id] = { state: 'active', counts: q.objectives.map(() => 0) };
        if (!st.tracked || q.chapter) st.tracked = q.id;
        sim.emit({ t: 'quete', id: q.id, state: 'acceptee', text: q.name });
        // un boss ou un champion déjà vaincu n'est pas à refaire
        q.objectives.forEach((o, i) => { if (o.k === 'boss' ? q.chapter && st.bosses[o.id]?.kills : o.k === 'tuer' && o.name && Object.values(CHAMPIONS).some((c) => c.name.includes(o.name!) && st.stats[prouesse(c.name)])) bump(sim, q, i); });
        return { ok: true };
      }
      case 'quete_rend': {
        const q = QUESTS[c.id];
        if (!q || st.quests[c.id]?.state !== 'prete') return no('Cette quête n’est pas terminée.');
        if (away(enderOf(q))) return no(`Parlez à ${nameOf(sim, enderOf(q))}.`);
        return reward(sim, q, c.choice);
      }
      case 'quete_abandon': if (!st.quests[c.id] || st.quests[c.id].state === 'rendue') return no('Cette quête n’est pas en cours.'); drop(sim, c.id); return { ok: true };
      case 'quete_suit': if (c.id !== null && (!st.quests[c.id] || st.quests[c.id].state === 'rendue')) return no('Cette quête n’est pas en cours.'); st.tracked = c.id; return { ok: true };
      case 'voyager': for (const [, , o] of live(sim)) if (o.k === 'livrer') return no('Pas pendant une livraison : à cheval !'); return undefined;
    }
    return undefined;
  },
});
