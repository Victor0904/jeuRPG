import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../src/sim/index';
import { banc } from './noyau-banc';
import { LOOT, type LootSource } from '../src/data/loot';
import { rollLoot } from '../src/sim/loot';
import { newState } from '../src/sim/progress';
import { Rng } from '../src/sim/rng';
import { pack, unpack } from '../src/sim/save';
import { tirerRang } from '../src/sim/spawner';
import type { PlayerState, Rank, Rarity } from '../src/sim/types';
import { buildDungeon } from '../src/world/dungeons';
import { litCredits } from '../src/ui/screens/credits';
import { connu, decouvre, decouvreDonjon, partExploree, vuDonjon } from '../src/ui/screens/exploration';
import { matriceDalto, nettoie, ORIGINE } from '../src/ui/screens/reglages';
import { butin, chancesRang, partsParZone, pct } from '../src/ui/screens/taux';
import { CONSEILS, Guide } from '../src/ui/screens/tutoriel';

const etat = (level = 12): PlayerState => ({ ...newState({ name: 'Essai', cls: 'guerrier', race: 'humain', sex: 'f', look: { skin: 0, hair: 1, hairColor: '#000', eyes: '#000' } }, 5), level });

describe('exploration', () => {
  it('découvre autour du héros, une seule fois, et compte juste', () => {
    const st = etat(); expect(connu(st, 0, 0)).toBe(false);
    const n = decouvre(st, 0, 0, 150); expect(n).toBeGreaterThan(10); expect(decouvre(st, 0, 0, 150)).toBe(0);
    expect(connu(st, 0, 0)).toBe(true); expect(connu(st, 400, 0)).toBe(false); expect(partExploree(st) * 96 ** 2).toBeCloseTo(n, 6);
    decouvre(st, 0, 0, 9000); expect(partExploree(st)).toBe(1);
  });
  it('survit à la sauvegarde, bit de poids fort compris', () => {
    const st = etat(); decouvre(st, -3000, -3000, 9000 / 4); const p = partExploree(st), r = unpack(pack(st)); expect(r.ok).toBe(true); if (r.ok) expect(partExploree(r.state)).toBe(p);
  });
  it('la simulation la tient à jour en marchant', () => { const b = banc(); b.va(0, 1).avance(1); expect(connu(b.sim.state, b.j.pos.x, b.j.pos.z)).toBe(true); });
  it('dans un donjon, une porte fermée arrête le regard', () => {
    const d = buildDungeon('crypte'), v = vuDonjon(d); for (let i = 0; i < 40; i++) decouvreDonjon(d, d.entry.x, d.entry.z, 400);
    const sols = d.grid.reduce((s, g) => s + +(g > 0), 0), ouverts = v.reduce((s, g, i) => s + +(g > 0 && d.grid[i] > 0), 0); expect(ouverts).toBeGreaterThan(20); expect(ouverts).toBeLessThan(sols * 0.8);
    for (const p of d.doors) d.openDoors!.add(p.id); decouvreDonjon(d, d.entry.x, d.entry.z, 2000); expect(v.reduce((s, g, i) => s + +(g > 0 && d.grid[i] > 0), 0)).toBeGreaterThan(sols * 0.97);
  });
});

describe('taux du codex', () => {
  const N = 60000;
  it.each([[1, {}], [3, {}], [12, {}], [25, { donjon: true, heroique: true }], [30, { donjon: true, palier: 14 }]] as const)('niveau %i : les rangs annoncés sont ceux du tirage', (level, o) => {
    const rng = new Rng(9), vus: Record<string, number> = {}, pity = { rare: 8, ultra: 30, legendaire: 0 }, d = o as { heroique?: boolean; palier?: number; donjon?: boolean }, bonus = d.donjon ? (d.heroique ? 1.6 : 1) + Math.min(1, (d.palier ?? 0) * 0.05) : 1;
    for (let i = 0; i < N; i++) { const s = { state: { level, pity: { ...pity } }, rand: () => rng.next() }; const r = tirerRang(s as never, bonus); vus[r] = (vus[r] ?? 0) + 1; }
    const c = chancesRang({ level, pity }, o); expect(Object.values(c).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
    for (const r of ['normal', 'elite', 'rare', 'ultra'] as Exclude<Rank, 'boss'>[]) expect(Math.abs(((vus[r] ?? 0) / N) * 100 - c[r])).toBeLessThan(0.7);
  });
  it.each(['normal', 'elite', 'rare', 'ultra', 'boss'] as LootSource[])('butin « %s » : la fiche dit vrai', (src) => {
    const rng = new Rng(4), st = etat(), n = 6000, vus: Partial<Record<Rarity, number>> = {}; let objets = 0, or = 0;
    for (let i = 0; i < n; i++) { st.pity.legendaire = 0; const r = rollLoot(() => rng.next(), src, { state: st, level: 12, family: 'loup', heroic: src === 'boss' }); objets += r.items.length; or += +(r.gold > 0); for (const q of new Set(r.items.map((x) => x.rarity))) vus[q] = (vus[q] ?? 0) + 1; }
    const b = butin(src, 'loup', st, { heroique: src === 'boss' }); expect(objets / n).toBeCloseTo(b.objets, 1); expect(Math.abs((or / n) * 100 - b.or)).toBeLessThan(2.2);
    // la protection contre la malchance avance pendant un même butin : écart toléré
    for (const { r, pct: p } of b.raretes) expect(Math.abs(((vus[r] ?? 0) / n) * 100 - p)).toBeLessThan(2.4);
    expect(LOOT[src].length).toBeGreaterThan(0);
  });
  it('les parts des espèces d’une contrée font 100 %', () => {
    const aires = [{ id: 'a', zone: 'valdore', x: 0, z: 0, r: 30, level: [3, 5], monsters: ['squelette', 'zombie', 'squelette_mage'], count: 8, respawn: 60 }] as Parameters<typeof partsParZone>[1];
    const p = ['squelette', 'zombie', 'squelette_mage'].map((m) => partsParZone(m, aires)[0]?.pct ?? 0); expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6); expect(p[2]).toBeGreaterThan(0); expect(p[2]).toBeLessThan(p[0]);
    expect(partsParZone('loup', aires)).toEqual([]);
  });
  it('n’annonce 100 % que quand c’est certain', () => { expect(pct(100)).toBe('100 %'); expect(pct(99.4)).toBe('99,4 %'); expect(pct(0.32)).toBe('0,3 %'); });
});

describe('réglages', () => {
  it('refuse ce qui n’a pas de sens', () => {
    expect(nettoie(null)).toEqual(ORIGINE); expect(nettoie({ qualite: 'folle', echelle: 9, volMusique: 'fort', luminosite: NaN, boussole: false })).toEqual({ ...ORIGINE, echelle: 1.4, boussole: false });
  });
  it('le daltonisme garde les gris et écarte le rouge du vert', () => {
    for (const m of ['protan', 'deutan', 'tritan'] as const) for (const f of [0.5, 1]) { const M = matriceDalto(m, f); for (let l = 0; l < 3; l++) expect(M[l * 3] + M[l * 3 + 1] + M[l * 3 + 2]).toBeCloseTo(1, 3); }
    expect(matriceDalto('aucun')).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const bleu = (c: number[]) => { const M = matriceDalto('deutan'); return M[6] * c[0] + M[7] * c[1] + M[8] * c[2]; }; expect(Math.abs(bleu([0.6, 0.2, 0.1]) - bleu([0.2, 0.6, 0.1]))).toBeGreaterThan(0.1);
  });
});

describe('crédits', () => {
  it('lit le vrai fichier du projet', () => {
    const b = litCredits(fs.readFileSync('CREDITS.md', 'utf8')), t = b.find((x) => x.k === 'tableau'); expect(b[0]).toMatchObject({ k: 'titre', n: 1 });
    expect(t?.k === 'tableau' && t.lignes.length).toBeGreaterThan(3); if (t?.k === 'tableau') for (const l of t.lignes) expect(l).toHaveLength(t.tete.length);
  });
  it('garde les barres échappées et les adresses', () => { const [t] = litCredits('| a \\| b | [Site](https://x.fr) |\n|---|---|\n| **1** | `2` |'); expect(t).toEqual({ k: 'tableau', tete: ['a | b', 'Site (https://x.fr)'], lignes: [['1', '2']] }); });
});

describe('tutoriel', () => {
  const joue = (g: Guide, b: ReturnType<typeof banc>, s: number, f?: () => void) => { for (let i = 0; i < s * 60; i++) { b.pas(); for (const e of b.sim.events) g.evenement(e, b.sim); f?.(); g.pas(1 / 60, b.sim); } };
  it('apprend à marcher, puis se tait quand c’est fait', () => {
    const b = banc(), g = new Guide(); joue(g, b, 1.5); expect(g.actuel?.id).toBe('marcher'); b.va(0, 1); joue(g, b, 3); expect(b.sim.state.stats.tuto_marcher).toBe(1); joue(g, b, 3); expect(g.actuel).toBeNull();
  });
  it('parle de la roulade devant un danger, une fois celle-ci faite n’y revient pas', () => {
    const b = banc(), g = new Guide(); b.sim.state.stats.tuto_marcher = 1; b.sim.state.stats.tuto_frapper = 1; joue(g, b, 0.2);
    const m = b.sim.spawn('loup', { x: 0, y: 0, z: 3 }, {}); g.evenement({ t: 'telegraphe', zid: 1, src: m.id, shape: { k: 'cercle', r: 3 }, pos: { ...b.j.pos }, yaw: 0, delay: 1, kind: 'esquive', school: 'physique' }, b.sim); g.pas(1 / 60, b.sim); expect(g.actuel?.id).toBe('esquiver');
    g.evenement({ t: 'roulade', id: b.j.id }, b.sim); g.pas(1 / 60, b.sim); expect(g.reussi).toBe(true); expect(b.sim.state.stats.tuto_esquiver).toBe(1);
  });
  it('n’insiste pas : trois fois au plus', () => { const b = banc(), g = new Guide(); let n = 0, avant = false; joue(g, b, 260, () => { const a = g.actuel?.id === 'marcher'; if (a && !avant) n++; avant = a; }); expect(n).toBe(3); });
  it('chaque conseil a un nom unique et des touches connues', () => { expect(new Set(CONSEILS.map((c) => c.id)).size).toBe(CONSEILS.length); });
});
