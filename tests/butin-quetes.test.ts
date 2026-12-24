// Quêtes : cohérence de la chaîne avec le monde réel, puis chaque type d'objectif joué dans la vraie simulation.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../src/sim/index';
import { BOSSES } from '../src/data/bosses';
import { CLASS_GEAR } from '../src/data/items';
import { CHAMPIONS, MONSTERS } from '../src/data/monsters';
import { CHAPTERS, MAIN_CHAIN, objectiveCount, PNJ_QUETES, QUESTS, type Objective, type QuestDef } from '../src/data/quests';
import { buildDungeon } from '../src/world/dungeons';
import { RANKS } from '../src/sim/curves';
import { gainXp, killXp } from '../src/sim/progress';
import { available, enderOf, nextMain, npcMark, questLines, questMarkers, questsFor, rewardOf, talkTo, timeLeft } from '../src/sim/quests';
import type { ClassId, PlayerState } from '../src/sim/types';
import type { Npc, Poi, SpawnArea } from '../src/world/types';
import { banc, mondePlat, type Banc } from './noyau-banc';

const MONDE = JSON.parse(readFileSync('public/assets/monde/monde.json', 'utf8')) as { pois: Poi[]; spawns: SpawnArea[] };
const POI = new Map(MONDE.pois.map((p) => [p.id, p])), all = Object.values(QUESTS), side = all.filter((q) => !q.chapter);
/** Chaque donneur se tient à 6 m du village de sa zone. */
const VILLAGE = Object.fromEntries(MONDE.pois.filter((p) => p.kind === 'village' || p.kind === 'capitale').map((p) => [p.zone, p]));
const NPCS: Npc[] = PNJ_QUETES.map((n, i) => ({ id: n.id, name: n.name, title: n.title, role: 'quete', x: VILLAGE[n.zone].x + (i % 4) * 14 - 20, z: VILLAGE[n.zone].z + 20, yaw: 0, look: { race: n.race, sex: n.sex, hair: 0, hairColor: '#000', outfit: [] }, lines: n.lines }));
const at = (id: string) => NPCS.find((n) => n.id === id)!;
function game(o: Partial<PlayerState> = {}, cls: ClassId = 'guerrier'): Banc {
  const w = mondePlat({ pois: MONDE.pois, npcs: NPCS, size: 6144 }), zone = (x: number, z: number) => MONDE.pois.reduce((a, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(a.x - x, a.z - z) ? p : a)).zone;
  w.zoneAt = zone; const b = banc({ monde: w, cls, etat: { level: 30, ...o, pos: { x: 0, y: 0, z: 0 } } });
  b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 1e6 });
  return b;
}
const go = (b: Banc, p: { x: number; z: number }, dx = 3) => { b.sim.teleport(b.j, { x: p.x + dx, y: 0, z: p.z }); b.pas(20); };
const before = (id: string): PlayerState['quests'] => { const out: PlayerState['quests'] = {}, add = (q: QuestDef) => { for (const r of q.requires ?? []) { add(QUESTS[r]); out[r] = { state: 'rendue', counts: QUESTS[r].objectives.map(objectiveCount) }; } }; add(QUESTS[id]); return out; };
const take = (id: string, o: Partial<PlayerState> = {}) => { const b = game({ quests: before(id), mounts: { cheval: 'cheval_bai', dragon: null, looks: [] }, ...o }); go(b, at(QUESTS[id].giver)); expect(b.sim.cmd({ t: 'quete_accepte', id }), id).toEqual({ ok: true }); return b; };
const state = (b: Banc, id: string) => b.sim.state.quests[id];
const slay = (b: Banc, def: string, name?: string) => { const m = b.sim.spawn(def, { x: b.j.pos.x + 1, y: 0, z: b.j.pos.z + 1.5 }, { level: 1, rank: name ? 'rare' : 'normal', name }); b.sim.kill(m, b.j); b.pas(3); };

/** Joue un objectif jusqu'au bout. */
function play(b: Banc, q: QuestDef, i: number, o: Objective) {
  const n = objectiveCount(o), done = () => state(b, q.id).counts[i] >= n, poi = (id: string) => POI.get(id)!;
  switch (o.k) {
    case 'tuer': case 'collecter': case 'defi': {
      const area = 'zone' in o && o.zone ? MONDE.pois.find((p) => p.zone === o.zone)! : poi(('at' in o && o.at) || 'hautebrise'); go(b, area);
      const champion = 'name' in o && o.name ? Object.values(CHAMPIONS).find((c) => c.name.includes(o.name!))!.name : undefined;
      for (let k = 0; k < 200 && !done(); k++) { slay(b, o.ids[k % o.ids.length], champion); b.avance(0.8); for (const d of b.sim.drops) if (d.quest) b.sim.teleport(b.j, d.pos), b.pas(3); }
      break;
    }
    case 'ramasser': go(b, poi(o.at)); b.avance(0.5); for (let k = 0; k < 30 && !done(); k++) { const d = b.sim.drops.find((x) => x.quest); if (d) b.sim.teleport(b.j, d.pos); b.avance(0.8); } break;
    case 'aller': go(b, poi(o.at)); b.avance(0.5); break;
    case 'toucher': go(b, poi(o.at)); expect(b.sim.interaction()?.label, q.id).toBe(o.label); b.sim.interact(); b.pas(); break;
    case 'parler': case 'livrer': go(b, at(o.npc), 1); if (o.k === 'parler') { expect(b.sim.interaction()?.id).toBe(o.npc); b.sim.interact(); } b.avance(0.5); break;
    case 'boss': for (let k = 0; k < n; k++) {
      b.j.combatUntil = 0; const id = o.id === '*' ? 'grolk' : o.id; expect(b.sim.cmd({ t: 'entrer', dungeon: BOSSES[id].instance, heroic: o.heroic })).toEqual({ ok: true }); b.pas(3); b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 1e6 });
      const m = [...b.sim.actors.values()].find((a) => a.kind === 'boss')!; b.sim.teleport(b.j, b.sim.groundAt(m.pos.x + Math.sin(m.yaw) * 4, m.pos.z + Math.cos(m.yaw) * 4)); b.avance(3); b.sim.kill(m, b.j); b.avance(0.3); b.j.combatUntil = 0; b.sim.cmd({ t: 'sortir' }); b.pas(2);
    } break;
    case 'faille': for (let k = 0; k < n; k++) { b.j.combatUntil = 0; expect(b.sim.cmd({ t: 'entrer', dungeon: 'faille' })).toEqual({ ok: true }); b.pas(3); b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 1e6 }); const m = [...b.sim.actors.values()].find((a) => a.kind === 'boss')!; b.sim.teleport(b.j, b.sim.groundAt(m.pos.x + Math.sin(m.yaw) * 4, m.pos.z + Math.cos(m.yaw) * 4)); b.avance(3); b.sim.kill(m, b.j); b.avance(0.3); b.j.combatUntil = 0; b.sim.cmd({ t: 'sortir' }); b.pas(2); } break;
    case 'defendre': go(b, poi(o.at)); for (let k = 0; k < 60 && !done(); k++) { b.avance(1); for (const a of [...b.sim.actors.values()]) if (a.faction === 'ennemi' && !a.dead) b.sim.kill(a, b.j); } break;
    case 'escorter': {
      const A = poi(o.from), B = poi(o.to), L = Math.hypot(B.x - A.x, B.z - A.z); go(b, A); b.avance(1); const e = [...b.sim.actors.values()].find((a) => a.defId === 'escorte')!; expect(e.name).toBe(at(o.npc).name); b.sim.teleport(b.j, { x: e.pos.x + 2, y: 0, z: e.pos.z }); b.avance(0.6);
      for (let k = 0; k < 400 && !done(); k++) { const d = Math.hypot(B.x - b.j.pos.x, B.z - b.j.pos.z) || 1; b.va(d > 3 ? (B.x - b.j.pos.x) / d : 0, d > 3 ? (B.z - b.j.pos.z) / d : 0).avance(1); for (const a of [...b.sim.actors.values()]) if (a.faction === 'ennemi' && !a.dead) b.sim.kill(a, b.j); }
      expect(b.evts('annonce').filter((x) => x.text.includes('On vous attendait')).length).toBe(2); expect(L).toBeLessThan(600); b.va(0, 0); break;
    }
    case 'faire': go(b, { x: 0, z: 200 }); if (o.what === 'vol' || o.what === 'galop') { b.sim.state.mounts.dragon = 'dragon_bronze'; b.j.combatUntil = 0; expect(b.sim.cmd({ t: 'monture', mount: o.what === 'vol' ? 'dragon' : 'cheval' }).ok).toBe(true); b.it.up = true; b.va(0, 1); for (let k = 0; k < 400 && !done(); k++) { b.avance(1); if (b.j.pos.z > 1500) b.sim.teleport(b.j, { ...b.j.pos, z: 0 }); if (k > 3) b.it.up = false; } b.it.up = false; b.va(0, 0); b.appuie('monture').avance(3); expect(b.j.loco).not.toMatch(/dragon|cheval/); }
      else for (let k = 0; k < n; k++) { b.sim.emit(o.what === 'parade' ? { t: 'parade', id: b.j.id, from: 1 } : { t: 'esquive_parfaite', id: b.j.id }); b.pas(); } break;
  }
  expect(done(), `${q.id} objectif ${i} (${o.k})`).toBe(true);
}

describe('cohérence des données', () => {
  it('six chapitres, au moins 24 quêtes secondaires, tous les genres demandés', () => {
    expect(new Set(MAIN_CHAIN.map((id) => QUESTS[id].chapter)).size).toBe(6); expect(CHAPTERS.length).toBe(6); expect(MAIN_CHAIN.length).toBeGreaterThanOrEqual(18); expect(side.length).toBeGreaterThanOrEqual(24);
    const kinds = new Set(side.flatMap((q) => q.objectives.map((o) => o.k))); for (const k of ['tuer', 'collecter', 'ramasser', 'escorter', 'aller', 'livrer', 'defi', 'toucher', 'defendre'] as const) expect(kinds, k).toContain(k);
    expect(QUESTS.s_cheval).toMatchObject({ level: 4, min: 4, reward: { mount: { kind: 'cheval' } } }); expect(QUESTS.s_oeuf).toMatchObject({ level: 16, min: 16, reward: { mount: { kind: 'dragon' } } });
  });
  it('lieux, personnages, monstres, champions et boss cités existent', () => {
    const npc = new Set(PNJ_QUETES.map((n) => n.id));
    for (const q of all) {
      expect(npc, q.id).toContain(q.giver); expect(npc, q.id).toContain(enderOf(q)); for (const r of q.requires ?? []) expect(QUESTS[r], `${q.id} ← ${r}`).toBeTruthy();
      for (const o of q.objectives) {
        for (const k of ['at', 'from', 'to'] as const) if (k in o && (o as any)[k]) expect(POI.has((o as any)[k]), `${q.id} : ${(o as any)[k]}`).toBe(true);
        for (const id of [...((o as any).ids ?? []), ...((o as any).ambush ?? []), ...((o as any).waves ?? []).flat()]) expect(MONSTERS[id], `${q.id} : ${id}`).toBeTruthy();
        if (o.k === 'boss' && o.id !== '*') expect(BOSSES[o.id], q.id).toBeTruthy(); if (o.k === 'parler' || o.k === 'livrer' || o.k === 'escorter') expect(npc, q.id).toContain(o.npc);
        if (o.k === 'tuer' && o.name) { const c = Object.entries(CHAMPIONS).find(([, x]) => x.name.includes(o.name!)); expect(c, q.id).toBeTruthy(); expect(o.ids).toContain(c![1].def); expect(POI.get(o.at!)).toMatchObject({ kind: 'champion', zone: c![0] }); expect(Math.abs(POI.get(o.at!)!.level! - q.level)).toBeLessThanOrEqual(1); }
        if (o.k === 'toucher' && q.objectives.length) expect(q.offer.length).toBeGreaterThan(20);
      }
    }
  });
  it('les proies demandées vivent bien dans la zone, en nombre et à portée de niveau', () => {
    const rares: string[] = [];
    for (const q of all) for (const o of q.objectives) if ((o.k === 'tuer' && !o.name) || o.k === 'collecter' || o.k === 'defi') {
      const zone = 'zone' in o ? o.zone : undefined, l = 'at' in o && o.at ? POI.get(o.at) : undefined;
      const n = MONDE.spawns.filter((s) => s.monsters.some((m) => o.ids.includes(m)) && s.level[0] <= q.level + 3 && ((!zone && !l) || s.zone === zone || (l && Math.hypot(s.x - l.x, s.z - l.z) < 140))).reduce((a, s) => a + s.count, 0);
      if (n < Math.min(8, o.n)) rares.push(`${q.id} : ${o.label} (${n})`);
    }
    expect(rares).toEqual([]);
  });
  it('les livraisons sont faisables au galop, sans être offertes', () => {
    for (const q of all) for (const o of q.objectives) if (o.k === 'livrer') { const d = Math.hypot(at(q.giver).x - at(o.npc).x, at(q.giver).z - at(o.npc).z), ratio = o.time / (d / 14); expect(ratio, `${q.id} ${d.toFixed(0)} m`).toBeGreaterThan(1.35); expect(ratio, q.id).toBeLessThan(2.3); }
  });
  it('la chaîne principale est linéaire et toutes les quêtes sont atteignables', () => {
    MAIN_CHAIN.forEach((id, i) => { if (i) expect(QUESTS[id].requires, id).toEqual([MAIN_CHAIN[i - 1]]); expect(QUESTS[id].level).toBeGreaterThanOrEqual(i ? QUESTS[MAIN_CHAIN[i - 1]].level : 0); });
    const st = { level: 30, quests: {} } as PlayerState; for (let k = 0; k < 40; k++) for (const q of all) if (available(st, q)) st.quests[q.id] = { state: 'rendue', counts: [] }; expect(all.filter((q) => !st.quests[q.id]).map((q) => q.id)).toEqual([]);
  });
  it('textes : apostrophes typographiques, espaces, longueur de dialogue', () => {
    for (const q of all) for (const [k, t] of Object.entries({ name: q.name, offer: q.offer, progress: q.progress, done: q.done, ...Object.fromEntries(q.objectives.flatMap((o, i) => [[`label${i}`, o.label], ...('text' in o ? [[`text${i}`, o.text]] : []), ...('say' in o && o.say ? [[`say${i}`, o.say]] : [])])) as Record<string, string> })) {
      expect(t, `${q.id}.${k}`).not.toMatch(/'|\s\s|\.\.\.|—|–/); expect(t, `${q.id}.${k}`).not.toMatch(/\S[!?;:](\s|$)/); expect(t.length, `${q.id}.${k}`).toBeLessThan(430); expect(t.length).toBeGreaterThan(3);
    }
  });
});

describe('déroulement', () => {
  it('chaque quête se joue du début à la fin, avec sa récompense', () => {
    for (const q of all) {
      const cls = (Object.keys(CLASS_GEAR) as ClassId[])[q.id.length % 8], b = game({ quests: before(q.id), mounts: { cheval: 'cheval_bai', dragon: null, looks: [] } }, cls), st = b.sim.state;
      go(b, at(q.giver)); expect(questsFor(b.sim, q.giver).offers.map((x) => x.id), q.id).toContain(q.id); expect(npcMark(b.sim, q.giver)).toBeTruthy(); expect(questMarkers(b.sim).some((m) => m.quest === q.id && m.kind === 'offre')).toBe(true);
      expect(b.sim.cmd({ t: 'quete_accepte', id: q.id })).toEqual({ ok: true }); expect(b.sim.cmd({ t: 'quete_rend', id: q.id }).ok).toBe(false);
      for (const s of [...new Set(q.objectives.map((o) => o.s ?? 0))].sort()) q.objectives.forEach((o, i) => { if ((o.s ?? 0) === s) { b.pas(20); if (o.k !== 'defi' && o.k !== 'faire' && !(o.k === 'boss' && o.id === '*')) { const m = questMarkers(b.sim).filter((x) => x.quest === q.id); expect(m.length + (('ids' in o) ? 1 : 0), `repère de ${q.id}`).toBeGreaterThan(0); } play(b, q, i, o); } });
      expect(state(b, q.id).state, q.id).toBe('prete'); const r = rewardOf(st, q), gold = st.gold, bag = st.bag.length; go(b, at(enderOf(q)), 1); b.pas(16); expect(npcMark(b.sim, enderOf(q)), q.id).toBe('rendre'); expect(questLines(b.sim, q.id)[0].text).toContain(at(enderOf(q)).name);
      if (r.items.length) for (const choice of [undefined, 9]) expect(b.sim.cmd({ t: 'quete_rend', id: q.id, choice }).ok).toBe(false);
      expect(b.sim.cmd({ t: 'quete_rend', id: q.id, choice: 0 }), q.id).toEqual({ ok: true }); expect(state(b, q.id).state).toBe('rendue'); expect(st.gold).toBe(gold + r.gold); expect(st.bag.length).toBe(bag + (r.items.length ? 1 : 0) + (r.power && !q.reward.don ? 1 : 0)); if (q.reward.don) expect(st.equip[q.reward.don.slot]).toMatchObject({ name: q.reward.don.name, look: { tint: q.reward.don.tint }, verrou: true }); if (r.items.length) expect(st.bag[bag].name).toBe(r.items[0].name);
      if (q.reward.mount) expect(st.mounts[q.reward.mount.kind]).toBeTruthy(); expect(b.sim.cmd({ t: 'quete_accepte', id: q.id }).ok).toBe(false); expect(b.sim.drops.some((d) => d.quest)).toBe(false);
    }
  }, 240000);
  it('un défi repart de zéro au premier coup reçu', () => {
    const b = take('s_brigands'); slay(b, 'bandit'); slay(b, 'bandit'); expect(state(b, 's_brigands').counts).toEqual([2]); const m = b.sim.spawn('bandit', { x: b.j.pos.x + 1, y: 0, z: b.j.pos.z }, { level: 5 }); b.sim.removeStatus(b.j, 'invulnerable');
    b.sim.apply(m, b.j, [{ t: 'degats', coef: 0.1, school: 'physique' }]); b.pas(2); expect(state(b, 's_brigands').counts).toEqual([0]);
  });
  it('une livraison échoue hors délai, refuse le voyage rapide et le dragon', () => {
    const b = take('s_tourte', { waypoints: ['autel_moissons'] }); expect(timeLeft(b.sim.state, 's_tourte')).toBeGreaterThan(260); expect(b.sim.cmd({ t: 'voyager', poi: 'autel_moissons' }).why).toContain('livraison'); b.sim.state.playtime += 300; b.pas(20); expect(state(b, 's_tourte')).toBeUndefined(); expect(b.evts('annonce').some((e) => e.text.startsWith('Trop tard'))).toBe(true);
    expect(b.sim.cmd({ t: 'quete_accepte', id: 's_tourte' }).ok).toBe(true); expect(timeLeft(b.sim.state, 's_tourte')).toBeGreaterThan(260); b.j.loco = 'dragon_vol'; b.sim.state.mounts.dragon = 'dragon_bronze'; b.j.combatUntil = 0; b.sim.cmd({ t: 'monture', mount: 'dragon' }); b.it.up = true; b.avance(1); expect(state(b, 's_tourte')).toBeUndefined();
  });
  it('un compagnon mort ou semé repart du début, sans perdre la quête', () => {
    const b = take('s_aubin'); go(b, POI.get('soeurs_muettes')!); b.avance(1); let e = [...b.sim.actors.values()].find((a) => a.defId === 'escorte')!; b.sim.teleport(b.j, { x: e.pos.x + 2, y: 0, z: e.pos.z }); b.avance(1); b.sim.kill(e); b.avance(1); expect(state(b, 's_aubin').state).toBe('active');
    b.avance(3); e = [...b.sim.actors.values()].find((a) => a.defId === 'escorte' && !a.dead)!; expect(e).toBeTruthy(); b.sim.teleport(b.j, { x: e.pos.x + 2, y: 0, z: e.pos.z }); b.avance(1); b.sim.teleport(b.j, { x: e.pos.x + 200, y: 0, z: e.pos.z }); b.avance(0.6);
    expect(b.evts('annonce').some((x) => x.text.includes('perdu de vue'))).toBe(true); expect(b.sim.actors.has(e.id)).toBe(false); expect(state(b, 's_aubin')).toMatchObject({ state: 'active', counts: [0] });
  });
  it('conditions : niveau, ordre, distance, sac plein, abandon, suivi', () => {
    const b = game({ level: 1 }); go(b, at('odeline')); const c = b.sim.cmd.bind(b.sim); expect(c({ t: 'quete_accepte', id: 'p1_autel' }).ok).toBe(false); expect(questsFor(b.sim, 'bastien').later.map((q) => q.id)).toContain('s_cheval'); expect(c({ t: 'quete_accepte', id: 's_cheval' }).why).toBe('Revenez au niveau 4.');
    expect(nextMain(b.sim.state)!.id).toBe('p1_feu'); go(b, { x: 0, z: 0 }); expect(c({ t: 'quete_accepte', id: 'p1_feu' }).why).toContain('Odeline'); go(b, at('odeline')); expect(c({ t: 'quete_accepte', id: 'p1_feu' }).ok).toBe(true); expect(c({ t: 'quete_accepte', id: 's_soupe' }).ok).toBe(true);
    expect(b.sim.state.tracked).toBe('p1_feu'); expect(c({ t: 'quete_suit', id: 's_soupe' }).ok).toBe(true); expect(c({ t: 'quete_abandon', id: 's_soupe' }).ok).toBe(true); expect(b.sim.state.tracked).toBe('p1_feu');
    for (let i = 0; i < 6; i++) slay(b, 'loup'); expect(state(b, 'p1_feu').state).toBe('prete'); b.sim.state.bagSize = b.sim.state.bag.length; expect(c({ t: 'quete_rend', id: 'p1_feu' }).why).toContain('Sac plein'); b.sim.state.bagSize = 40; expect(c({ t: 'quete_rend', id: 'p1_feu' }).ok).toBe(true);
  });
  it('un champion absent revient quand le héros approche, et un champion déjà vaincu n’est pas à refaire', () => {
    const hunts = all.flatMap((q) => q.objectives.flatMap((o) => (o.k === 'tuer' && o.name ? [[q, o] as const] : []))); expect(hunts.length).toBeGreaterThanOrEqual(7);
    for (const [q, o] of hunts) {
      const b = take(q.id); expect(state(b, q.id).state, q.id).toBe('active'); go(b, POI.get(o.at!)!, 12); b.avance(5);
      const here = () => [...b.sim.actors.values()].filter((a) => !a.dead && a.name.includes(o.name!)); expect(here().length, q.id).toBe(1); expect(o.ids).toContain(here()[0].defId); expect(here()[0].rank).toBe('rare');
      const c = here()[0]; b.sim.spawn(c.defId, { x: c.pos.x + 3, y: 0, z: c.pos.z }, { level: c.level, rank: 'rare', name: c.name }); b.avance(1); expect(here().length, `${q.id} : un seul champion`).toBe(1);
      b.sim.kill(here()[0], b.j); b.avance(1); expect(state(b, q.id).state, q.id).toBe('prete');
      b.sim.state.quests = before(q.id); go(b, at(q.giver)); expect(b.sim.cmd({ t: 'quete_accepte', id: q.id }).ok).toBe(true); expect(state(b, q.id).state, `${q.id} : exploit retenu`).toBe('prete');
    }
  });
  it('le repère de chasse quitte une aire vidée pour la suivante', () => {
    const b = take('s_miel'), aire = (id: string, x: number): SpawnArea => ({ id, zone: 'valdore', x, z: 0, r: 40, level: [2, 2], monsters: ['guepe'], count: 3, respawn: 90 }), x = () => questMarkers(b.sim).find((m) => m.quest === 's_miel' && m.kind === 'objectif')!.x;
    b.sim.world.spawns = [aire('a', 0), aire('b', 400)]; go(b, { x: -60, z: 0 }, 0); expect(x()).toBe(0);
    const g = b.sim.spawn('guepe', { x: 10, y: 0, z: 0 }, { level: 2 }); go(b, { x: 0, z: 0 }, 0); expect(x()).toBe(0);
    b.sim.remove(g.id); b.pas(20); expect(x()).toBe(400); go(b, { x: -60, z: 0 }, 0); expect(x()).toBe(400);      // pas de va-et-vient en s'éloignant
    b.sim.time += 100; b.pas(20); expect(x()).toBe(0);
  });
  it('un boss déjà vaincu compte pour l’histoire', () => { const b = take('p1_grolk', { bosses: { grolk: { kills: 1, heroic: 0, bestUnder: 0, bestTime: 80 } } }); expect(state(b, 'p1_grolk').state).toBe('prete'); });
  it('talkTo valide « parler » et rend la réplique, même après l’interaction', () => { const b = take('p1_grelot'); go(b, at('grelot'), 1); expect(talkTo(b.sim, 'grelot').talk[0].text).toContain('Grelot'); expect(talkTo(b.sim, 'grelot').talk.length).toBe(1); expect(state(b, 'p1_grelot').counts[0]).toBe(1); });
});

describe('rythme', () => {
  // [part des secondaires, monstres croisés par quête, dépassement toléré du niveau de la quête]
  const MIX = RANKS.normal.chance + RANKS.elite.chance * RANKS.elite.xp + RANKS.rare.chance * RANKS.rare.xp + RANKS.ultra.chance * RANKS.ultra.xp;
  for (const [who, part, wild, ahead] of [['pressé', 0, 6, 3], ['ordinaire', 2, 12, 5], ['complet', 1, 20, 6]] as const) it(`joueur ${who} : ni mur de niveau, ni promenade`, () => {
    const b = game({ level: 1 }), st = b.sim.state, late: string[] = [], over: string[] = [];
    const kill = (n: number, L: number, mul = MIX) => { for (let i = 0; i < n; i++) gainXp(b.sim, killXp(st.level, L, 'normal', mul)); };
    const finish = (q: QuestDef) => {
      for (const o of q.objectives) {
        if (o.k === 'tuer' || o.k === 'collecter' || o.k === 'defi') kill(o.k === 'tuer' && o.name ? 4 : o.n * 1.2, q.level);
        if (o.k === 'defendre') kill(o.waves.flat().length, q.level, 1);
        if (o.k === 'boss' && o.id !== '*') { const d = buildDungeon(BOSSES[o.id].instance, {}); kill(d.spawns.length * 0.85, d.level); gainXp(b.sim, killXp(st.level, d.level, 'boss')); }
      }
      kill(wild, q.level); const { xp } = rewardOf(st, q); st.quests[q.id] = { state: 'rendue', counts: [] }; gainXp(b.sim, xp);
    };
    for (const id of MAIN_CHAIN) {
      const q = QUESTS[id]; if (part) side.forEach((s, i) => { if ((i % part === 0 || s.id === 's_cheval') && s.zone === q.zone && s.level <= q.level + 2 && available(st, s)) finish(s); });
      if (st.level < q.min - (part ? 0 : 1)) late.push(`${id} : niveau ${st.level}, ${q.min} requis`); if (st.level > q.level + ahead) over.push(`${id} : niveau ${st.level} pour ${q.level}`); st.level = Math.max(st.level, q.min); finish(q);
    }
    expect(late).toEqual([]); expect(over).toEqual([]); expect(st.level).toBeGreaterThanOrEqual(29);
  }, 60000);
});
