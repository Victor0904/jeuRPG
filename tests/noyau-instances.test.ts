// De bout en bout : un automate traverse une instance entière (meutes, portes, leviers dans l'ordre, boss) avec les seules touches du joueur.
import { expect, it } from 'vitest';
import '../src/sim/index';
import type { Actor, DungeonId } from '../src/sim/types';
import { banc } from './noyau-banc';

interface But { x: number; z: number; r: number; a?: Actor; levier?: boolean; salle?: number }
const C = 0.5;                                                             // maille de recherche de chemin, en mètres

for (const id of ['cuivre_creux', 'galeries', 'temple', 'tombeau'] as DungeonId[]) it(`${id} se termine`, () => {
  const b = banc({ etat: { level: 30 } }), s = b.sim, j = b.j;
  s.cmd({ t: 'entrer', dungeon: id }); b.pas(2);
  const d = s.dungeon!, W = Math.ceil((d.w * d.cell) / C), H = Math.ceil((d.h * d.cell) / C), prev = new Int32Array(W * H), libre = new Int8Array(W * H).fill(-1), vues = new Set<number>();
  const cx = (c: number) => d.ox + ((c % W) + 0.5) * C, cz = (c: number) => d.oz + (Math.floor(c / W) + 0.5) * C, cell = (x: number, z: number) => Math.floor((z - d.oz) / C) * W + Math.floor((x - d.ox) / C);
  let portes = 0;
  const ok = (c: number) => {
    if (libre[c] < 0) {
      const x = cx(c), z = cz(c), g = d.grid[Math.floor((z - d.oz) / d.cell) * d.w + Math.floor((x - d.ox) / d.cell)], p = { x, y: d.heightAt(x, z), z };
      d.collide(p, 0.45, 1.8); libre[c] = (g === 1 || g === 2) && Math.hypot(p.x - x, p.z - z) < 0.3 ? 1 : 0;
    }
    return libre[c] === 1;
  };
  const chemin = (buts: But[]) => {
    if (portes !== d.openDoors!.size) { libre.fill(-1); portes = d.openDoors!.size; }
    const s0 = cell(j.pos.x, j.pos.z), Q = [s0]; prev.fill(-1); prev[s0] = s0;
    for (let k = 0; k < Q.length; k++) {
      const c = Q[k], but = buts.find(q => Math.hypot(q.x - cx(c), q.z - cz(c)) < q.r);
      if (but) { const L = [c]; for (let q = c; q !== s0; L.push(q)) q = prev[q]; return { but, L: L.reverse() }; }
      for (const q of [c - 1, c + 1, c - W, c + W]) if (q >= 0 && q < W * H && prev[q] < 0 && ok(q)) { prev[q] = c; Q.push(q); }
    }
    return null;
  };
  let ch: ReturnType<typeof chemin> = null, t = 0;
  for (; t < 60 * 400 && !s.place.bossDead; t++) {
    if (t % 60 === 0) s.addStatus(j, j, 'invulnerable', { dur: 5 });
    j.stats.puissance = 3000;                                              // on vérifie le parcours, pas l'équilibrage
    if (t % 20 === 0) {
      const vifs = [...s.actors.values()].filter(a => a.faction === 'ennemi' && !a.dead), vers = (a: Actor): But => ({ x: a.pos.x, z: a.pos.z, r: a.radius + 1.5, a });
      const lv = [...d.levers!].filter(l => !d.openDoors!.has(l.door) && !d.pulled!.has(l.id)).sort((x, y) => x.order - y.order)[0];
      ch = chemin(vifs.filter(a => a.kind === 'monstre').map(vers)) ?? (lv && chemin([{ x: lv.x, z: lv.z, r: 1.5, levier: true }])) ?? chemin(vifs.filter(a => a.kind === 'boss').map(vers))
        ?? chemin(d.rooms.filter(r => !vues.has(r.id)).map(r => ({ x: r.x, z: r.z, r: 3, salle: r.id })));
      if (ch?.but.salle !== undefined && ch.L.length < 8) vues.add(ch.but.salle);
      if (ch?.but.levier && s.interaction()?.kind === 'levier') b.it.pressed.add('interagir');
    }
    let yaw = j.yaw, va = 0; b.it.held.delete('leger');
    if (ch) {
      const { but: { a }, L } = ch, n = L[Math.min(L.length - 1, Math.max(0, L.indexOf(cell(j.pos.x, j.pos.z))) + 2)];
      yaw = Math.atan2(cx(n) - j.pos.x, cz(n) - j.pos.z); va = 1;
      if (a && s.dist(j, a) < 3 && s.sees(j, a)) { yaw = Math.atan2(a.pos.x - j.pos.x, a.pos.z - j.pos.z); va = s.dist(j, a) > 1.2 ? 1 : 0; b.it.held.add('leger'); }
    }
    b.it.aimYaw = yaw; b.va(Math.sin(yaw) * va, Math.cos(yaw) * va); b.pas();
  }
  expect(s.place.bossDead, `bloqué en ${j.pos.x.toFixed(0)}, ${j.pos.z.toFixed(0)} ; portes ouvertes : ${[...d.openDoors!]}`).toBe(true);
  expect(b.evts('boss_fin')[0].win).toBe(true); expect(d.doors.every(p => p.opensOn !== 'levier' || d.openDoors!.has(p.id))).toBe(true);
}, 30000);
