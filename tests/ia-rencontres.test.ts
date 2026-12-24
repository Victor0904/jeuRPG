// Peuplement, rangs, événements, météo et budget de calcul.
import { beforeEach, describe, expect, it } from 'vitest';
import { registry, Sim } from '../src/sim/index';
import { RANKS } from '../src/sim/curves';
import { actifs, MAX_ACTIFS, nommer, tirerAffixes, tirerRang } from '../src/sim/spawner';
import { declencher } from '../src/sim/ai/evenements';
import { memoire } from '../src/sim/ai/memoire';
import { AFFIXES } from '../src/data/affixes';
import { CHAMPIONS } from '../src/data/monsters';
import { CALME, foudroyer, imposer, poids } from '../src/sim/weather';
import { joueur, mondePlat } from '../src/labs/ia-monde';
import type { Intent, SimEvent, ZoneId } from '../src/sim/types';
import type { Poi, SpawnArea } from '../src/world/types';

const rien = (): Intent => ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() });
let sim: Sim, vus: SimEvent[];
const aire = (id: string, x: number, z: number, o: Partial<SpawnArea> = {}): SpawnArea => ({ id, zone: 'valdore', x, z, r: 40, level: [3, 5], monsters: ['loup', 'puglin', 'bandit', 'bandit_arbaletrier'], count: 10, respawn: 60, ...o });
const neuf = (o: Parameters<typeof mondePlat>[0] & { level?: number; graine?: number } = {}) => { sim = new Sim({ world: mondePlat(o), state: joueur(o.level ?? 10), seed: o.graine ?? 11 }); sim.player.base.vie = sim.player.maxHp = sim.player.hp = 1e9; vus = []; };
const avance = (s: number, f?: (t: number) => void) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) { f?.(i / 60); sim.step(1 / 60, rien()); vus.push(...sim.events); sim.events.length = 0; } };
const texte = () => vus.flatMap((e) => (e.t === 'annonce' ? [e.text] : [])).join(' | ');
const ennemis = () => [...sim.actors.values()].filter((a) => a.kind === 'monstre' && a.faction === 'ennemi' && !a.dead);
beforeEach(() => neuf());

describe('rangs', () => {
  it('suivent RANKS, avec une chance un peu supérieure pour rares et Ultras', () => {
    const n = 200000, c: Record<string, number> = { normal: 0, elite: 0, rare: 0, ultra: 0 }; let sansUltra = 0, pire = 0;
    for (let i = 0; i < n; i++) { const r = tirerRang(sim); c[r]++; sansUltra = r === 'ultra' ? 0 : sansUltra + 1; pire = Math.max(pire, sansUltra); }
    const f = (r: string) => c[r] / n;
    expect(Math.abs(f('elite') - RANKS.elite.chance)).toBeLessThan(0.006);
    expect(f('rare')).toBeGreaterThan(RANKS.rare.chance); expect(f('rare')).toBeLessThan(RANKS.rare.chance * 1.3);
    expect(f('ultra')).toBeGreaterThan(RANKS.ultra.chance); expect(f('ultra')).toBeLessThan(RANKS.ultra.chance * 1.35);
    expect(pire).toBeLessThan(450);                                                                         // sans protection, les pires séries dépassent 700
  });
  it('épargnent les tout premiers niveaux', () => {
    sim.state.level = 1; for (let i = 0; i < 3000; i++) expect(tirerRang(sim)).toBe('normal');
    sim.state.level = 3; for (let i = 0; i < 3000; i++) expect(tirerRang(sim)).not.toBe('ultra');
  });
  it('donnent le bon nombre d\'affixes, compatibles et sans doublon, et un nom propre', () => {
    for (let i = 0; i < 400; i++) for (const r of ['elite', 'rare', 'ultra'] as const) {
      const A = tirerAffixes(sim, 'guepe', r, true); expect(A).toHaveLength(RANKS[r].affixes); expect(new Set(A).size).toBe(A.length);
      for (const id of A) { expect(AFFIXES[id].groupe).toBeFalsy(); expect(AFFIXES[id].sauf ?? []).not.toContain('volant'); }
    }
    expect(nommer(sim, 'loup', 'normal')).toBeUndefined(); expect(nommer(sim, 'loup', 'ultra')).toMatch(/, /);
  });
});

describe('monde ouvert', () => {
  it('peuple autour du joueur sans dépasser 40 actifs, puis libère derrière lui', () => {
    neuf({ spawns: Array.from({ length: 16 }, (_, i) => aire(`a${i}`, Math.sin(i * 0.8) * (40 + i * 4), Math.cos(i * 0.8) * (40 + i * 4))) });
    let max = 0; avance(12, () => { max = Math.max(max, actifs(sim)); });
    expect(max).toBeGreaterThan(20); expect(max).toBeLessThanOrEqual(MAX_ACTIFS);
    sim.player.combatUntil = 0; sim.teleport(sim.player, { x: 1200, y: 0, z: 0 }); avance(40); expect(ennemis().filter((a) => a.pos.x < 400).length).toBe(0);
  });
  it('réapparaît après le délai, jamais sous le nez du joueur', () => {
    neuf({ taille: 120, spawns: [aire('a', 0, 48, { r: 3, count: 2, monsters: ['slime'], respawn: 40 })] }); avance(2);
    const L = ennemis(); expect(L.length).toBe(2); for (const a of L) sim.kill(a, sim.player);
    avance(3); for (const a of ennemis()) sim.kill(a, sim.player);                                          // les petites gelées aussi
    avance(20); expect(ennemis().length).toBe(0); avance(45); expect(ennemis().length).toBe(2);
    for (const a of ennemis()) sim.kill(a); avance(3); for (const a of ennemis()) sim.kill(a); sim.teleport(sim.player, { x: 0, y: 0, z: 25 }); avance(60); expect(ennemis().length).toBe(0);
  });
  it('des bandes rôdent entre les aires, jamais aux portes d\'un village', () => {
    const v: Poi = { id: 'v', kind: 'village', name: 'V', zone: 'valdore', x: 0, z: 0, r: 60 };
    neuf({ pois: [v], spawns: [aire('a', 300, 0), aire('b', -300, 0)] }); avance(3); for (const a of ennemis()) expect(Math.hypot(a.pos.x, a.pos.z)).toBeGreaterThan(75);
    let vus = 0; for (let z = 100; z < 500; z += 100) { sim.teleport(sim.player, { x: 0, y: 0, z }); avance(3); vus += ennemis().length; } expect(vus).toBeGreaterThan(8);
  });
  it('un monstre inconnu dans les données est remplacé, pas fatal', () => { neuf({ spawns: [aire('a', 0, 50, { monsters: ['dahu'] })] }); avance(3); expect(ennemis().length).toBeGreaterThan(0); });
  it('fait patrouiller le champion de chaque zone et l\'annonce', () => {
    for (const [zone, C] of Object.entries(CHAMPIONS)) {
      const p: Poi = { id: 'c', kind: 'champion', name: 'Lieu', zone: zone as ZoneId, x: 0, z: 70, r: 30, level: 5 };
      neuf({ pois: [p], zone: zone as ZoneId }); avance(2);
      const a = ennemis().find((x) => x.name === C.name)!; expect(a.rank).toBe('rare'); expect(a.affixes).toEqual(C.affixes);
      const d = { x: a.pos.x, z: a.pos.z }; let parcouru = 0; avance(20, () => { parcouru += Math.hypot(a.pos.x - d.x, a.pos.z - d.z); d.x = a.pos.x; d.z = a.pos.z; });
      expect(parcouru, C.name).toBeGreaterThan(18); expect(texte()).toContain(C.name);
    }
  });
  it('annonce les Ultras avec leur direction', () => {
    neuf({ taille: 120, spawns: [aire('a', 0, -48, { r: 5, count: 1, monsters: ['bandit'] })] }); sim.state.pity.ultra = 1e6; avance(2);
    expect(texte()).toMatch(/Un Ultra rôde : .+ m au nord/);
  });
});

describe('événements', () => {
  const zones: ZoneId[] = ['hautebrise', 'valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'];
  const nettoyer = () => { for (const a of ennemis()) if (sim.time - a.spawnedAt > 2) sim.kill(a, sim.player); };
  it('embuscade et invasion se gagnent dans toutes les zones, avec un coffre', () => {
    for (const zone of zones) for (const k of ['embuscade', 'invasion'] as const) {
      neuf({ zone }); expect(declencher(sim, k), `${zone} ${k}`).toBe(true); avance(1); expect(sim.evenement?.kind).toBe(k);
      avance(40, nettoyer); expect(sim.evenement, `${zone} ${k}`).toBeNull(); expect(vus.some((e) => e.t === 'coffre'), `${zone} ${k}`).toBe(true); expect(vus.some((e) => e.t === 'or' && e.amount > 0)).toBe(true);
    }
  });
  it('caravane : sauvée si on intervient, perdue sinon', () => {
    const routes: [number, number][] = [[-100, 80], [0, 80], [100, 80]];
    neuf({ routes }); expect(declencher(sim, 'caravane')).toBe(true); avance(2); expect(ennemis()).toHaveLength(0);
    sim.teleport(sim.player, { x: 0, y: 0, z: 60 }); avance(1.5); expect(ennemis().length).toBeGreaterThan(2); avance(20, nettoyer); expect(texte()).toContain('sauvée');
    neuf({ routes }); declencher(sim, 'caravane'); sim.teleport(sim.player, { x: 0, y: 0, z: 45 }); avance(100, () => { for (const a of sim.actors.values()) if (a.defId === 'chariot' || a.defId === 'caravanier') a.hp = Math.min(a.hp, 3); });
    expect(texte()).toContain('perdue');
  });
  it('météores : chaque roche est annoncée, le cœur d\'étoile clôt l\'averse', () => {
    expect(declencher(sim, 'meteores')).toBe(true); avance(32); const T = vus.filter((e) => e.t === 'telegraphe' && e.school === 'feu'); expect(T.length).toBeGreaterThan(20); for (const t of T) if (t.t === 'telegraphe') expect(t.delay).toBeGreaterThan(0.6);
    const c = ennemis().find((a) => a.name === 'Cœur d\'étoile')!; expect(c).toBeTruthy(); sim.kill(c, sim.player); avance(1); expect(texte()).toContain('trésor');
  });
  it('se déclenchent seuls au bout de quelques minutes, jamais en ville', () => {
    neuf(); avance(420); expect(texte()).toMatch(/Embuscade|météores|invasion/i);
    const v: Poi = { id: 'v', kind: 'village', name: 'V', zone: 'valdore', x: 0, z: 0, r: 60 }; neuf({ pois: [v] }); avance(420); expect(sim.evenement ?? null).toBeNull(); expect(texte()).toBe('');
  }, 30000);
});

describe('donjons', () => {
  it('peuple par meutes à l\'approche, pose le boss et ouvre les portes des meutes vaincues', () => {
    sim.enter('cuivre_creux'); avance(1); const D = sim.dungeon!, boss = [...sim.actors.values()].find((a) => a.kind === 'boss')!;
    expect(boss.defId).toBe(D.boss.id); expect(Math.hypot(boss.pos.x - D.boss.x, boss.pos.z - D.boss.z)).toBeLessThan(3);
    const portes = D.doors.filter((d) => d.opensOn === 'pack'); expect(portes.length).toBeGreaterThan(0); let max = 0;
    for (const s of D.spawns) { sim.teleport(sim.player, { x: s.x, y: sim.space.heightAt(s.x, s.z), z: s.z }); avance(1, () => { max = Math.max(max, actifs(sim)); }); for (const a of ennemis()) if (!a.ownerId) sim.kill(a, sim.player); avance(0.1); }
    expect(max).toBeLessThanOrEqual(MAX_ACTIFS); for (const d of portes) expect(D.openDoors!.has(d.id), d.id).toBe(true);
    sim.cmd({ t: 'sortir' }); avance(1); expect(ennemis().every((a) => a.pos.y < 50)).toBe(true);
  }, 60000);
});

describe('météo', () => {
  it('une nouvelle partie s\'ouvre sous dix minutes de ciel clair, une partie reprise non', () => {
    for (const zone of ['hautebrise', 'fangebrume'] as const) for (const graine of [1, 2, 3]) { neuf({ zone, graine }); avance(CALME - 1, () => expect(sim.weather.kind).toBe('clair')); }
    const vus = new Set<string>(); for (let graine = 1; graine < 9; graine++) { neuf({ zone: 'fangebrume', graine }); sim.state.playtime = CALME; avance(0.1); vus.add(sim.weather.kind); } expect(vus.size).toBeGreaterThan(1);
  }, 60000);
  it('se fond d\'un temps à l\'autre, sans saut, et respecte la zone et l\'heure', () => {
    neuf({ zone: 'givrefer' }); sim.state.playtime = CALME; let k = sim.weather.k, kind = sim.weather.kind, saut = 0, change = 0; avance(0.1); k = sim.weather.k; kind = sim.weather.kind;
    avance(900, () => { if (sim.weather.kind !== kind) { expect(sim.weather.k).toBeLessThan(0.02); kind = sim.weather.kind; change++; } saut = Math.max(saut, Math.abs(sim.weather.k - k)); k = sim.weather.k; expect(poids('givrefer', sim.weather.kind, 0)).toBeGreaterThan(0); });
    expect(saut).toBeLessThan(0.01); expect(change).toBeGreaterThan(2); expect(poids('givrefer', 'aurore', 12)).toBe(0); expect(poids('valdore', 'neige', 12)).toBe(0);
  }, 30000);
  it('l\'orage frappe : éclairs lointains, foudre annoncée, monstres compris', () => {
    imposer(sim, 'orage', 1, 200); avance(60); expect(vus.filter((e) => e.t === 'foudre').length).toBeGreaterThan(5); expect(vus.some((e) => e.t === 'telegraphe' && e.school === 'foudre')).toBe(true);
    const a = sim.spawn('golem', { x: 0, y: 0, z: 30 }, { level: 10 }); avance(0.2); const h = a.hp; foudroyer(sim, { ...a.pos }); avance(1.5); expect(a.hp).toBeLessThan(h);
  });
});

describe('budget', () => {
  it('40 monstres au combat : moins de 0,4 ms d\'IA par pas', () => {
    neuf({ rochers: Array.from({ length: 40 }, (_, i) => ({ x: Math.sin(i * 2.4) * (8 + i), z: Math.cos(i * 2.4) * (8 + i), r: 1.2 })) });
    const defs = ['loup', 'puglin', 'bandit', 'imp', 'squelette_mage', 'puglin_soigneur', 'guepe', 'araignee', 'lycan', 'golem'];
    for (let i = 0; i < 40; i++) { const a = sim.spawn(defs[i % 10], { x: Math.sin(i) * (10 + i / 3), y: 0, z: Math.cos(i) * (10 + i / 3) }, { level: 10, rank: i % 8 ? 'normal' : 'rare', affixes: i % 8 ? [] : ['arcanique', 'foudroyant'] }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.001, school: 'physique' }]); }
    let ns = 0; const now = performance.now.bind(performance), avant = { ...registry.ai }, sys = registry.systems.find((s) => s.name === 'ia')!, pas = sys.step!;
    for (const k in avant) registry.ai[k] = (s, a, dt) => { const t = now(); avant[k](s, a, dt); ns += now() - t; };
    sys.step = (s, dt) => { const t = now(); pas(s, dt); ns += now() - t; };
    try { avance(4); ns = 0; let pire = 0; const pires: number[] = []; for (let i = 0; i < 1200; i++) { const a = ns; for (const b of ennemis()) b.hp = b.maxHp; sim.step(1 / 60, rien()); sim.events.length = 0; pire = Math.max(pire, ns - a); pires.push(ns - a); }
      expect(ennemis().filter((a) => memoire(sim, a).etat === 'combat').length).toBeGreaterThan(25);
      pires.sort((a, b) => a - b); const mediane = pires[600];
      console.log(`IA : médiane ${mediane.toFixed(3)} ms par pas, ${(ns / 1200).toFixed(3)} ms par pas en moyenne, ${pire.toFixed(2)} ms au pire`); expect(mediane).toBeLessThan(0.4);     // la médiane : la machine est partagée
    } finally { Object.assign(registry.ai, avant); sys.step = pas; }
  }, 30000);
});
