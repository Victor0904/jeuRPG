// Fumée avec les vraies données : chaque capacité, chaque monstre et chaque instance doivent passer par le noyau sans erreur.
import { describe, expect, it, vi } from 'vitest';
import '../src/sim/index';
import { registry } from '../src/sim/api';
import { Rng } from '../src/sim/rng';
import { MONSTERS } from '../src/data/monsters';
import { DUNGEON_IDS } from '../src/world/dungeons';
import type { ClassId } from '../src/sim/types';
import { banc, PAS } from './noyau-banc';

const CLASSES = Object.values(registry.data.classes);

describe('capacités réelles', () => {
  for (const cls of CLASSES) it(`${cls.name} : tous les sorts, l’ultime, le combo, la lourde et l’art partent`, () => {
    const alerte = vi.spyOn(console, 'warn');
    for (const weapon of cls.weapons) {
      const b = banc({ cls: cls.id as ClassId, etat: { level: 30, equip: { arme: { uid: 'a', base: '', name: '', slot: 'arme', rarity: 'commun', ilvl: 30, reqLevel: 1, weapon, stats: { puissance: 180 }, upgrade: 0, look: { model: '', icon: '' }, value: 0 } } } });
      const m = b.sim.spawn('loup', { x: 0, y: 0, z: 3 }, { level: 30 }); m.def = { ...m.def!, inerte: true, hp: 1e4 }; b.sim.recompute(m); m.hp = m.maxHp;
      b.it.aimPitch = -0.3;
      for (const k of ['leger', 'lourd', 'art', 'ult'] as const) { b.j.res = b.j.maxRes; b.j.res2 = b.j.maxRes2; b.sim.teleport(b.j, { x: 0, y: 0, z: 0 }); b.appuie(k).avance(2.5); expect(b.evts('refus').map(e => e.why), `${weapon} ${k}`).toEqual([]); }
      if (weapon !== cls.weapons[0]) continue;
      for (const ab of cls.abilities) {
        b.sim.teleport(b.j, { x: 0, y: 0, z: 0 }); b.sim.teleport(m, { x: 0, y: 0, z: 3 }); b.j.res = b.j.maxRes; b.j.res2 = b.j.maxRes2; b.j.hp = b.j.maxHp; b.j.cds.clear(); b.sim.state.bar[0] = ab.id; b.j.combatUntil = 0;
        const n = b.evts('refus').length, d = b.evts('degats').length; b.appuie('s1').avance(4);
        expect(b.evts('refus').slice(n).map(e => e.why), ab.id).toEqual([]);
        if (ab.actions.some(x => (x.t === 'coup' || x.t === 'projectile' || x.t === 'chaine') && x.effects.some(e => e.t === 'degats'))) expect(b.evts('degats').length, `${ab.id} ne touche pas`).toBeGreaterThan(d);
      }
    }
    expect(alerte.mock.calls.map(c => String(c[0])).filter(x => /inconnu/i.test(x))).toEqual([]); alerte.mockRestore();
  });
  it('chaque talent se compile et donne une capacité valide', () => {
    for (const cls of CLASSES) { const b = banc({ cls: cls.id as ClassId, etat: { level: 30, talents: Object.fromEntries(cls.talents.map(t => [t.id, t.maxRank])) } }); for (const ab of [...cls.abilities, cls.ult]) { const r = b.sim.resolve(b.j, ab.id); expect(Number.isFinite(r.cd) && r.cd >= 0 && (r.cost ?? 0) >= 0, ab.id).toBe(true); } b.monstre('loup', 3); b.tient('leger').avance(3); expect(Number.isFinite(b.j.hp)).toBe(true); }
  });
});

describe('monstres et instances réels', () => {
  it('chaque monstre vit, attaque et meurt', () => {
    const muets: string[] = [], alerte = vi.spyOn(console, 'warn');
    for (const id of Object.keys(MONSTERS)) {
      const b = banc({ etat: { level: 10 } }); b.j.base.vie = 1e6; b.sim.recompute(b.j); b.j.stats.vie = 1e6; b.j.maxHp = b.j.hp = 1e6;
      const m = b.sim.spawn(id, { x: 0, y: 0, z: 8 }, { level: 10 }); if (m.def!.inerte) continue; b.sim.apply(b.j, m, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
      b.avance(14); if (!b.evts('degats').some(e => e.dst === b.j.id) && !b.evts('evite').length) muets.push(id);
      b.sim.kill(m, b.j); b.avance(1); expect(m.dead, id).toBe(true);
    }
    expect(muets).toEqual([]); expect(alerte.mock.calls.map(c => String(c[0])).filter(x => /inconnu/i.test(x))).toEqual([]); alerte.mockRestore();
  });
  it('on entre dans chaque instance, on y combat le boss, on en ressort', () => {
    for (const id of DUNGEON_IDS) {
      const b = banc({ etat: { level: 20 } }); expect(b.sim.cmd({ t: 'entrer', dungeon: id }).ok, id).toBe(true); b.pas(2); const d = b.sim.dungeon!;
      expect(b.sim.space.id).toBe(id); expect(b.sim.interaction()?.kind).toBe('sortie');
      const boss = [...b.sim.actors.values()].find(a => a.kind === 'boss')!; expect(boss, `boss de ${id}`).toBeTruthy();
      b.sim.teleport(b.j, b.sim.groundAt(d.boss.x + Math.sin(d.boss.yaw) * 5, d.boss.z + Math.cos(d.boss.yaw) * 5)); b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 60 }); b.tient('leger');
      let ms = performance.now(); b.avance(25); ms = (performance.now() - ms) / 1500; expect(ms, `${id} : ms par pas`).toBeLessThan(2);
      expect(b.evts('boss_debut').length, id).toBe(1); expect(b.evts('telegraphe').length, id).toBeGreaterThan(2);
      b.sim.kill(boss, b.j); b.avance(0.5); expect(b.evts('boss_fin')[0]?.win, id).toBe(true); expect(b.sim.place.bossDead).toBe(true);
      b.j.combatUntil = 0; expect(b.sim.cmd({ t: 'sortir' }).ok).toBe(true); b.pas(); expect(b.sim.space.id).toBe('monde'); expect(b.j.pos.x).toBeCloseTo(0, 0);
    }
  }, 60000);
  it('autel de repos, piège et objets cassables d’une instance', () => {
    const b = banc({ etat: { level: 20 } }); b.sim.cmd({ t: 'entrer', dungeon: 'crypte' }); b.pas(2); const d = b.sim.dungeon!, va = (x: number, z: number) => { b.sim.teleport(b.j, b.sim.groundAt(x, z)); b.pas(8); };
    for (const a of [...b.sim.actors.values()]) if (a !== b.j) b.sim.remove(a.id);
    const o = d.breakables![0]; va(o.x + 1, o.z); b.j.yaw = b.it.aimYaw = Math.atan2(o.x - b.j.pos.x, o.z - b.j.pos.z); b.appuie('leger').avance(0.6); expect(b.evts('casse').length).toBeGreaterThan(0); expect(d.broken!.size).toBeGreaterThan(0);
    const h = d.hazards[0]; b.j.hp = b.j.maxHp; va(h.x, h.z); b.avance(h.period * 1.2); expect(b.j.hp).toBeLessThan(b.j.maxHp); expect(b.evts('degats').at(-1)!.dst).toBe(b.j.id);
    const l = d.altars![0]; b.j.statuses.length = 0; va(l.x, l.z + 1.2); expect(b.sim.interaction()?.kind).toBe('autel'); b.appuie('interagir'); expect(b.j.hp).toBe(b.j.maxHp);
    va(d.entry.x, d.entry.z); b.sim.kill(b.j); b.avance(1); b.sim.cmd({ t: 'reapparaitre' }); expect(Math.hypot(b.j.pos.x - l.x, b.j.pos.z - l.z)).toBeLessThan(3); expect(b.sim.dungeon).toBe(d);
  });
  it('l’héroïque et les paliers de Faille durcissent les ennemis', () => {
    const vie = (dungeon: 'crypte' | 'faille', o: { heroic?: boolean; tier?: number }, faille = 0) => { const b = banc({ etat: { level: 30, faille } }); b.sim.cmd({ t: 'entrer', dungeon, ...o }); return { sim: b.sim, vie: [...b.sim.actors.values()].find(a => a.kind === 'boss')!.maxHp }; };
    const n = vie('crypte', {}), h = vie('crypte', { heroic: true }); expect(h.sim.dungeon!.level).toBe(30); expect(n.sim.dungeon!.level).toBeLessThan(10); expect(h.vie).toBeGreaterThan(n.vie * 5);
    const f = vie('faille', { tier: 9 }), g = vie('faille', { tier: 9 }, 8); expect(f.sim.tier).toBe(1); expect(g.sim.tier).toBe(9); expect(g.vie / f.vie).toBeGreaterThan(1.5);
  });
  it('résiste à un singe qui tape sur toutes les touches (8 classes, relief, eau, montures, affixes)', () => {
    const touches = ['leger', 'lourd', 'roulade', 'dash', 'saut', 'art', 's1', 's2', 's3', 's4', 'ult', 'potion', 'verrou', 'cibleG', 'monture', 'interagir'] as const, betes = Object.keys(MONSTERS), affixes = Object.keys(registry.data.affixes);
    for (const cls of CLASSES) {
      const b = banc({ cls: cls.id as ClassId, monde: { hauteur: (x, z) => Math.sin(x / 30) * 8 + Math.cos(z / 24) * 9, eau: () => -9 }, etat: { level: 30, talents: Object.fromEntries(cls.talents.map(t => [t.id, t.maxRank])), consumables: { potion_vie: 99 }, mounts: { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: [] } } });
      const s = b.sim, j = b.j, r = new Rng(9), R = () => r.next(), un = <T,>(l: readonly T[]) => l[Math.floor(R() * l.length)];
      for (let i = 0; i < 2400; i++) {
        if (i % 7 === 0) { b.va(R() * 2 - 1, R() * 2 - 1); Object.assign(b.it, { aimYaw: b.it.aimYaw + R() - 0.5, aimPitch: R() * 1.6 - 0.9, sprint: R() < 0.5, up: R() < 0.3, down: R() < 0.2 }); }
        if (i % 5 === 0) { const k = un(touches); b.it.pressed.add(k); if (R() < 0.5) b.it.held.add(k); else { for (const h of b.it.held) b.it.released.add(h); b.it.held.clear(); } }
        if (i % 200 === 0 && s.actors.size < 30) for (let n = 0; n < 5; n++) s.spawn(un(betes), { x: j.pos.x + R() * 24 - 12, y: 0, z: j.pos.z + R() * 24 - 12 }, { level: 30, rank: un(['normal', 'elite', 'rare', 'ultra'] as const), affixes: [un(affixes)] });
        if (j.dead && i % 60 === 0) s.cmd({ t: 'reapparaitre' });
        b.pas();
        if (![j.pos.x, j.pos.y, j.pos.z, j.hp, j.res, j.res2, j.stamina, j.yaw].every(Number.isFinite)) throw new Error(`${cls.id} : valeur invalide au pas ${i}`);
        if (!j.dead && j.pos.y < s.space.heightAt(j.pos.x, j.pos.z) - 0.3) throw new Error(`${cls.id} : sous le sol au pas ${i} (${j.loco})`);
      }
      expect(s.actors.size).toBeLessThan(60); expect(s.zones.length + s.projs.length).toBeLessThan(150);
    }
  });
  it('un pas de simulation reste sous 1,5 ms en pleine mêlée', () => {
    const b = banc({ etat: { level: 10 } }); b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 1e4 }); const ids = Object.keys(MONSTERS).filter(k => !MONSTERS[k].inerte);
    for (let i = 0; i < 60; i++) b.sim.spawn(ids[i % ids.length], { x: Math.sin(i) * (6 + i / 4), y: 0, z: Math.cos(i) * (6 + i / 4) }, { level: 30, rank: i % 9 ? 'normal' : 'elite' });
    b.it.held.add('leger'); b.avance(2); const t = performance.now(); for (let i = 0; i < 900; i++) { b.sim.step(PAS, b.it); b.sim.events.length = 0; } const ms = (performance.now() - t) / 900;
    console.log(`noyau + IA : ${ms.toFixed(3)} ms par pas, ${b.sim.actors.size} acteurs`); expect(ms).toBeLessThan(1.5);
  });
});
