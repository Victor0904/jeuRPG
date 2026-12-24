// Donjons : parcours complet des 12 instances, 200 failles, collisions, vue, portes, leviers et pièges.
import { describe, expect, it } from 'vitest';
import { atteignable, buildDungeon, defauts, DUNGEON_IDS, PLANS, valide, type Donjon } from '../src/world/dungeons';
import { CYCLE, cycle, touche } from '../src/world/dungeons/pieges';

describe('instances', () => {
  for (const id of DUNGEON_IDS) it(`${id} : tout est atteignable, rythme et effectifs tenus`, () => {
    expect(valide(PLANS[id])).toBeNull();
    const d = buildDungeon(id);
    expect(defauts(d)).toEqual([]);                                       // salles, coffres, autels, leviers, monstres, boss, sortie, marches
    expect(d.salles.length).toBeGreaterThanOrEqual(8); expect(d.salles.length).toBeLessThanOrEqual(12);
    expect(d.spawns.length).toBeGreaterThanOrEqual(25); expect(d.spawns.length).toBeLessThanOrEqual(45);
    for (const k of ['entree', 'combat', 'piege', 'tresor', 'enigme', 'repos', 'boss'] as const) expect(d.salles.some((s) => s.kind === k), k).toBe(true);
    const boss = d.salles.find((s) => s.kind === 'boss')!;
    expect(Math.min(boss.hx, boss.hz)).toBeGreaterThanOrEqual(18); expect(Math.max(boss.hx, boss.hz)).toBeLessThanOrEqual(26);
    expect(Math.max(...d.salles.map((s) => s.y)) - Math.min(...d.salles.map((s) => s.y))).toBeGreaterThanOrEqual(1);
    for (const s of d.salles) if (!s.ouvert) expect(s.haut).toBeGreaterThanOrEqual(5);
    for (const l of d.liens) expect(l.haut).toBeGreaterThanOrEqual(5);
    let dedans = 0; for (let i = 0; i < 72; i++) if (d.espace.libre(boss.x + Math.sin(i / 11.46) * (d.boss.arena - 1), boss.z + Math.cos(i / 11.46) * (d.boss.arena - 1))) dedans++;
    expect(d.boss.arena).toBeGreaterThanOrEqual(18); expect(dedans, 'bord d’arène praticable').toBe(72);   // le boss vise jusqu’à arena - 1 du centre de sa salle
  }, 20000);

  it('même graine, même donjon ; autre graine, autre décor', () => {
    const vue = (d: Donjon) => JSON.stringify([d.props, d.spawns, d.levers, d.chests, [...d.grid]]);
    expect(vue(buildDungeon('crypte'))).toBe(vue(buildDungeon('crypte')));
    expect(vue(buildDungeon('crypte', { seed: 9 }))).not.toBe(vue(buildDungeon('crypte')));
  });

  it('portes : le boss est derrière une porte fermée, tout s’ouvre dans l’ordre du jeu', () => {
    for (const id of DUNGEON_IDS) {
      const d = buildDungeon(id), va = atteignable(d, false);
      expect(va(d.boss.x, d.boss.z), `${id} : boss accessible sans combattre`).toBe(false);
      expect(d.openDoors!.size).toBe(0);
      // on progresse comme un joueur : une meute vaincue ou un levier tiré n'ouvre que si on peut l'atteindre
      const fait = new Set<string>();
      for (let tour = 0; tour < 12; tour++) {
        const v = atteignable(d, false);
        for (const p of d.doors) if (!fait.has(p.id)) {
          const ok = p.opensOn === 'pack' ? d.spawns.filter((s) => s.pack === p.pack).every((s) => v(s.x, s.z)) : p.opensOn === 'boss' ? v(d.boss.x, d.boss.z) : d.levers!.filter((l) => l.door === p.id).every((l) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => v(l.x + Math.sin(i * 0.785) * 1.6, l.z + Math.cos(i * 0.785) * 1.6)));
          if (ok) { d.openDoor!(p.id); fait.add(p.id); }
        }
      }
      expect(d.doors.filter((p) => !fait.has(p.id)).map((p) => p.id), id).toEqual([]);
      expect(atteignable(d, false)(d.exit!.x, d.exit!.z)).toBe(true);
    }
  }, 60000);

  it('leviers : le bon ordre ouvre, une erreur remet à zéro', () => {
    for (const id of DUNGEON_IDS) {
      const d = buildDungeon(id), l = [...d.levers!].sort((a, b) => a.order - b.order); expect(l.length).toBeGreaterThanOrEqual(2);
      expect(d.pull!(l[1].id)).toBe('faux'); expect(d.pulled!.size).toBe(0);
      l.forEach((q, i) => expect(d.pull!(q.id)).toBe(i === l.length - 1 ? 'ouvert' : 'ok'));
      expect(d.openDoors!.has(l[0].door)).toBe(true); expect(d.pull!(l[0].id)).toBe('deja');
    }
  });
});

it('200 graines de Faille : toutes valides', () => {
  const vus = new Set<string>(); let pire = 0;
  for (let s = 1; s <= 200; s++) {
    const t = performance.now(), d = buildDungeon('faille', { seed: s * 7717 }); pire = Math.max(pire, performance.now() - t);
    expect(defauts(d), `graine ${s}`).toEqual([]); vus.add(d.salles.map((r) => `${r.x},${r.z}`).join());
  }
  expect(vus.size).toBeGreaterThan(190); console.log(`Faille la plus lente : ${pire.toFixed(0)} ms`);
}, 240000);

describe('requêtes', () => {
  it('collide garde le corps dans l’espace libre, sight et ray s’arrêtent aux murs', () => {
    for (const id of ['cuivre_creux', 'crypte', 'forge'] as const) {
      const d = buildDungeon(id); let g = 1; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
      for (const p of d.doors) d.openDoor!(p.id);
      for (let k = 0; k < 40; k++) {                                       // marches au hasard, pas de 25 cm comme à 60 Hz en sprint
        const s = d.spawns[Math.floor(al() * d.spawns.length)], p = { x: s.x, y: d.heightAt(s.x, s.z), z: s.z }; let a = al() * 6.28;
        for (let i = 0; i < 300; i++) {
          if (i % 40 === 0) a = al() * 6.28; p.x += Math.sin(a) * 0.25; p.z += Math.cos(a) * 0.25; d.collide(p, 0.45, 1.8); p.y = d.heightAt(p.x, p.z);
          expect(d.espace.libre(p.x, p.z), `${id} sorti en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
        }
        const q = Math.sin(a), c = Math.cos(a), r = d.ray({ x: p.x, y: p.y + 1.5, z: p.z }, { x: q, y: 0, z: c }, 60);
        expect(r).toBeLessThan(60);
        const bx = p.x + q * (r + 4), bz = p.z + c * (r + 4); if (d.espace.bil(d.champs.S, bx, bz) < 0) expect(d.sight({ x: p.x, y: p.y + 1.5, z: p.z }, { x: bx, y: p.y + 1.5, z: bz })).toBe(false);
      }
    }
  }, 30000);

  it('une porte fermée arrête le corps et le regard', () => {
    const d = buildDungeon('crypte'), p = d.doors[0], s = Math.sin(p.yaw), c = Math.cos(p.yaw), y = d.heightAt(p.x, p.z) + 1.5, a = { x: p.x - s * 2, y, z: p.z - c * 2 }, b = { x: p.x + s * 2, y, z: p.z + c * 2 };
    expect(d.sight(a, b)).toBe(false); const q = { x: p.x - s * 0.3, y: y - 1.5, z: p.z - c * 0.3 }; d.collide(q, 0.45, 1.8); expect((q.x - p.x) * s + (q.z - p.z) * c).toBeLessThan(-0.8);
    d.openDoor!(p.id); expect(d.sight(a, b)).toBe(true);
  });

  it('objets cassés : le passage se libère ; pièges : une fenêtre sûre dans chaque cycle', () => {
    const d = buildDungeon('cuivre_creux'), b = d.breakables!.find((q) => q.r > 0.3)!, p = { x: b.x + 0.05, y: b.y, z: b.z };
    expect(d.collide({ ...p }, 0.4, 1.8)).toBe(true); d.breakProp!(b.i); const q = { ...p }; d.collide(q, 0.1, 1.8); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.35);
    for (const id of DUNGEON_IDS) for (const h of buildDungeon(id).hazards) {
      let sur = 0, dur = 0; for (let t = 0; t < h.period; t += h.period / 60) (touche(h, h.x, h.z, 0.4, t) ? dur++ : sur++);
      expect(dur, `${id} ${h.id}`).toBeGreaterThan(0); expect(sur).toBeGreaterThan(15); if (h.kind !== 'lames') expect(CYCLE[h.kind].debut - CYCLE[h.kind].avert).toBeGreaterThan(0.1); expect(cycle(h, 0)).toBeGreaterThanOrEqual(0);
    }
  });
});
