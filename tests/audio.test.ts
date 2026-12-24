// Son : chaque nom que le jeu peut demander existe dans le catalogue livré, les décisions (musique, ambiance, voix) sont les bonnes, les fichiers et crédits sont là.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { registry, Sim } from '../src/sim/index';
import { BOSSES } from '../src/data/bosses';
import { buildDungeon, DUNGEON_IDS, PLANS } from '../src/world/dungeons/index';
import { acoustique, lits, lointains, type Releve } from '../src/audio/ambiance';
import { allure, armeDe, casseDe, effet, Evenements, matiereDe, PORTE, solDe, voixDe } from '../src/audio/evenements';
import { attenuation, coupure, LIEUX, victime, type Catalogue, type Jeu, type Moteur } from '../src/audio/moteur';
import { silence } from '../src/audio/musique';
import { Alerte, BOSS, COMBAT, DONJON, pieces } from '../src/audio/index';
import { equiper, Robot } from '../src/labs/ia-robot';
import { joueur, mondePlat } from '../src/labs/ia-monde';
import type { SimEvent, WeaponType, ZoneId } from '../src/sim/types';
import type { DungeonTheme } from '../src/world/types';

const A = 'public/assets/audio', cat = JSON.parse(readFileSync(`${A}/sons.json`, 'utf8')) as Catalogue, existe = (n: string) => !!cat.sons[n];
const ZONES: ZoneId[] = ['hautebrise', 'valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'], THEMES = Object.keys(DONJON) as DungeonTheme[];
const releve = (o: Partial<Releve> = {}): Releve => ({ zone: 'valdore', theme: null, nuit: 0, meteo: 'clair', k: 0, vent: 0.3, village: 0, capitale: false, eau: 0, courante: false, sousEau: false, altitude: 0, vitesse: 0, vol: false, combat: false, ...o });
/** faux moteur : note ce qu'on lui demande */
class Oreille {
  joues: string[] = []; tenus = 0; ctx = { currentTime: 0 };
  joue(n: string, _o?: Jeu) { this.joues.push(n); return true; } tient(n: string) { this.joues.push(n); this.tenus++; return { voix: 0, serie: this.tenus }; } arrete() { this.tenus--; } module() {} attenue() {} ralenti() {} distance() { return 5; } existe = existe;
}

describe('moteur', () => {
  it('baisse avec la distance, coupe les aigus, et cède la voix la moins importante', () => {
    expect(attenuation(0, 40)).toBe(1); expect(attenuation(40, 40)).toBe(0); expect(attenuation(10, 40)).toBeGreaterThan(attenuation(20, 40)); expect(coupure(30, 40)).toBeLessThan(coupure(5, 40));
    expect(victime([30, 12, 50], 20)).toBe(1); expect(victime([30, 32, 50], 20)).toBe(-1); expect(victime([30, 12, -1, 5], 20)).toBe(2);
  });
});

describe('noms', () => {
  const manque = (L: string[]) => [...new Set(L)].filter((n) => !existe(n));
  it('chaque monstre a sa voix et sa matière, chaque boss ses cris et sa musique', () => {
    const L: string[] = []; for (const d of Object.values(registry.data.monsters)) { L.push('mat_' + matiereDe(d)); const v = voixDe(d); if (v) for (const q of ['alerte', 'attaque', 'douleur', 'mort']) L.push(`m_${v}_${q}`); }
    for (const id of Object.keys(BOSSES)) { for (const q of ['cri', 'attaque', 'mort']) L.push(`boss_${id}_${q}`); expect(cat.musiques[BOSS[id]], id).toBeTruthy(); }
    expect(L.length).toBeGreaterThan(200); expect(manque(L)).toEqual([]);
  });
  it('chaque arme, sol, porte, objet cassé, école et signal', () => {
    const L: string[] = []; for (const w of ['epee', 'masse', 'dague', 'epee2m', 'hache2m', 'marteau2m', 'lance', 'baton', 'baguette', 'arc'] as WeaponType[]) L.push('coup_' + armeDe(w)[0], 'touche_' + armeDe(w)[1]);
    for (const s of ['herbe', 'terre', 'pierre', 'bois', 'neige', 'metal', 'sable', 'eau', 'boue']) L.push('pas_' + s, 'saut_fin_' + s); for (const a of ['tissu', 'cuir', 'mailles', 'plaques']) L.push('armure_' + a);
    for (const s of ['physique', 'feu', 'givre', 'arcane', 'ombre', 'sacre', 'nature', 'sang', 'foudre', 'temps']) L.push('tir_' + s, 'impact_' + s, 'incante_' + s); for (const k of ['esquive', 'parade', 'refuge', 'allie']) L.push('tele_' + k);
    for (const t of THEMES) L.push(PORTE[t]); for (const p of Object.values(PLANS)) for (const a of (p as { casse?: string[] }).casse ?? []) L.push(casseDe(a)); expect(manque(L)).toEqual([]);
  });
  it('chaque effet visuel des capacités donne un son', () => {
    const V = new Set<string>(); const fouille = (x: unknown) => { if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (k === 'vfx' && typeof v === 'string') V.add(v); else fouille(v); } }; fouille(registry.data); expect(V.size).toBeGreaterThan(40);
    for (const f of readdirSync('src/sim', { recursive: true, withFileTypes: true })) if (f.isFile() && f.name.endsWith('.ts')) for (const m of readFileSync(`${f.parentPath}/${f.name}`, 'utf8').matchAll(/vfx: '([a-z_]+)'/g)) V.add(m[1]);
    expect(manque([...V].map((v) => effet(v, existe)).filter(Boolean))).toEqual([]);
  });
  it("chaque son demandé par l'interface", () => {
    const t = /export type Son = ([^;]+);/.exec(readFileSync('src/ui/panels/commun.ts', 'utf8'))![1], L = [...t.matchAll(/'(\w+)'/g)].map((m) => (m[1] === 'or' ? 'or' : 'ui_' + m[1])); expect(L.length).toBeGreaterThan(20); expect(manque(L)).toEqual([]);
  });
  it('le galop a trois temps, le sol suit le milieu', () => {
    expect(allure(12)).toHaveLength(3); expect(allure(2)).toHaveLength(1); const sim = new Sim({ world: mondePlat({}), state: joueur(5), seed: 2 }); expect(existe('pas_' + solDe(sim, sim.player.pos))).toBe(true);
  });
});

describe('ambiance et musique', () => {
  it('tout lieu, heure et temps a ses lits, ses lointains, son acoustique et sa musique', () => {
    const L = new Set<string>(), F = new Set<string>(), M = new Set<string>();
    for (const r of [...ZONES.flatMap((zone) => [0, 0.5, 1].flatMap((nuit) => ['clair', 'pluie', 'orage', 'brume', 'blizzard', 'sable', 'cendres', 'aurore'].flatMap((meteo) => [{}, { village: 1 }, { village: 1, capitale: true }, { eau: 1 }, { eau: 1, courante: true }, { vol: true, altitude: 90, vitesse: 40 }, { sousEau: true }].map((o) => releve({ zone, nuit, meteo, k: 1, ...o }))))), ...THEMES.map((theme) => releve({ theme }))]) {
      const o = lits(r), n = Object.values(o).filter((v) => v > 0.05).length; expect(n, JSON.stringify(r)).toBeGreaterThan(0); for (const [k, v] of Object.entries(o)) { L.add(k); expect(v, k).toBeGreaterThanOrEqual(0); expect(v, k).toBeLessThanOrEqual(1); }
      for (const k in lointains(r)) F.add('loin_' + k); expect(LIEUX[acoustique(r)]).toBeTruthy(); for (const p of pieces(r)) M.add(p); expect(pieces(r).length).toBeGreaterThan(0);
    }
    for (const z of ZONES) M.add(COMBAT[z]); for (const t of THEMES) M.add(DONJON[t][0]).add(DONJON[t][1]); for (const b of Object.values(BOSS)) M.add(b); M.add('titre');
    expect([...L].filter((k) => !cat.boucles[k])).toEqual([]); expect([...F].filter((k) => !existe(k))).toEqual([]); expect([...M].filter((k) => !cat.musiques[k])).toEqual([]);
    expect(Object.keys(cat.boucles).filter((k) => !L.has(k)), 'ambiances jamais jouées').toEqual([]); expect(Object.keys(cat.musiques).filter((k) => !M.has(k)), 'musiques jamais jouées').toEqual([]);
  });
  it('la même situation rend la même liste : la musique ne repart pas pour rien', () => { expect(pieces(releve())).toBe(pieces(releve({ meteo: 'pluie' }))); expect(pieces(releve({ nuit: 1 }))).not.toBe(pieces(releve())); });
  it('la musique de combat attend un vrai combat et survit à un court répit', () => {
    const a = new Alerte(); for (let t = 0; t < 1.5; t += 0.25) a.pas(0.25, true, 0); expect(a.actif).toBe(false); for (let t = 0; t < 1.5; t += 0.25) a.pas(0.25, true, 0); expect(a.actif).toBe(true);
    for (let t = 0; t < 3; t += 0.25) a.pas(0.25, false, 0); expect(a.actif).toBe(true); for (let t = 0; t < 14; t += 0.25) a.pas(0.25, false, 0); expect(a.actif).toBe(false); const b = new Alerte(); expect(b.pas(0.25, true, 0.5)).toBe(true);
    expect(silence(45, true, 1)).toBeLessThan(silence(45, false, 0));
  });
});

describe('partie réelle', () => {
  let sim: Sim, o: Oreille, ev: Evenements;
  const partie = (s: number) => { const r = new Robot(sim, 0.8); for (let i = 0; i < s * 60; i++) { sim.step(1 / 60, r.intention()); for (const e of sim.events) { r.voir(e); ev.recoit(e, sim); } sim.events.length = 0; ev.maj(1 / 60, sim); } };
  beforeAll(() => { o = new Oreille(); ev = new Evenements(o as unknown as Moteur); });
  it('un combat de meute : coups, matières, voix, incantations rendues, aucun nom inconnu', () => {
    sim = new Sim({ world: mondePlat({}), state: joueur(12), seed: 5 }); equiper(sim, 6); const p = sim.player.pos;
    ['loup', 'squelette', 'imp', 'gobelin', 'araignee', 'treant', 'golem', 'puglin'].filter((id) => registry.data.monsters[id]).forEach((id, i) => { const a = sim.spawn(id, { x: p.x + 6 + i, y: p.y, z: p.z + i * 2 - 8 }, { level: 12, rank: i === 6 ? 'ultra' : 'normal' }); a.combatUntil = 1e6; });
    partie(30); for (const r of [/^coup_/, /^touche_/, /^mat_/, /^m_\w+_alerte/, /^m_\w+_mort/, /^pas_/]) expect(o.joues.some((n) => r.test(n)), String(r)).toBe(true);
    expect(ev.tension).toBeGreaterThan(0); expect(o.tenus).toBeGreaterThanOrEqual(0); ev.oublie(); expect(o.tenus).toBe(0); expect([...new Set(o.joues)].filter((n) => !existe(n))).toEqual([]);
  });
  it('les douze boss : cri à la rencontre, signaux, aucun nom inconnu', () => {
    for (const id of DUNGEON_IDS) {
      o.joues.length = 0; sim = new Sim({ world: mondePlat({}), state: joueur(30), seed: 5 }); sim.enter(id); equiper(sim, 40); const B = sim.dungeon!.boss; sim.teleport(sim.player, { x: B.x, y: sim.space.heightAt(B.x, B.z), z: B.z - 5 }); partie(16);
      expect(o.joues, id).toContain('boss_debut'); expect(o.joues.some((n) => n === `boss_${B.id}_cri`), id).toBe(true); expect([...new Set(o.joues)].filter((n) => !existe(n)), id).toEqual([]); ev.oublie();
    }
  }, 60000);
  it('butin : le plus précieux passe devant, un seul à la fois', () => {
    const lache = (rarity: string) => ev.recoit({ t: 'butin', drop: { id: 1, pos: { x: 0, y: 0, z: 0 }, item: { rarity } } } as unknown as SimEvent, sim); o.ctx.currentTime = 100; o.joues.length = 0; lache('rare'); lache('legendaire'); lache('epique'); expect(o.joues).toEqual(['butin_rare', 'butin_legendaire']);
  });
  it('le signal de parade sonne juste avant le coup, et se tait si le coup est annulé', () => {
    const e = { t: 'telegraphe', zid: 77, src: 1, shape: { k: 'cercle', r: 3 }, pos: { ...sim.player.pos }, yaw: 0, delay: 1, kind: 'parade', school: 'physique' } as unknown as SimEvent; const t0 = sim.time; o.joues.length = 0; ev.recoit(e, sim);
    sim.time = t0 + 0.5; ev.maj(0.01, sim); expect(o.joues).not.toContain('tele_parade'); sim.time = t0 + 0.6; ev.maj(0.01, sim); expect(o.joues).toContain('tele_parade'); o.joues.length = 0; ev.recoit(e, sim); ev.recoit({ t: 'zone_fin', zid: 77 }, sim); sim.time += 2; ev.maj(0.01, sim); expect(o.joues).not.toContain('tele_parade');
  });
  it('chaque donjon ouvre ses portes sans nom inconnu', () => { for (const id of DUNGEON_IDS) expect(existe(PORTE[buildDungeon(id).theme])).toBe(true); });
});

describe('fichiers', () => {
  it('chaque banque, boucle et musique est livrée, sous 35 Mo, avec sa licence', () => {
    for (const b of new Set(Object.values(cat.sons).map((s) => s.b))) expect(existsSync(`${A}/banque-${b}.ogg`), b).toBe(true); for (const n in cat.boucles) expect(existsSync(`${A}/boucles/${n}.ogg`), n).toBe(true); for (const [n, m] of Object.entries(cat.musiques)) { expect(existsSync(`${A}/musique/${n}.ogg`), n).toBe(true); if (m.tambours) expect(existsSync(`${A}/musique/${n}_tambours.ogg`), n).toBe(true); }
    let t = 0; for (const f of readdirSync(A, { recursive: true, withFileTypes: true })) if (f.isFile()) t += statSync(`${f.parentPath}/${f.name}`).size; expect(t).toBeLessThan(35e6);
    const c = JSON.parse(readFileSync(`${A}/credits.json`, 'utf8')) as { attributions: string[]; musiques: Record<string, { titre: string; licence: string }>; sons: Record<string, string[]> };
    for (const n in cat.musiques) { const m = c.musiques[`musique/${n}.ogg`]; expect(m?.licence, n).toBe('CC BY 4.0'); expect(c.attributions.some((a) => a.includes(m.titre)), n).toBe(true); } for (const n in cat.sons) expect(c.sons[n], n).toBeTruthy(); for (const n in cat.boucles) expect(c.sons['boucles/' + n], n).toBeTruthy();
  });
});
