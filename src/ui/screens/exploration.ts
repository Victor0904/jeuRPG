// Brouillard d'exploration : ce que le héros a vu du monde (gardé dans sa sauvegarde) et du donjon en cours (oublié en sortant).
// Aucune dépendance au navigateur : importer ce fichier suffit pour que la simulation tienne le brouillard à jour.
import { registry, type SimApi } from '../../sim/api';
import type { PlayerState } from '../../sim/types';
import { WORLD_SIZE, type DungeonData } from '../../world/types';

/** cases de 64 m ; un bit par case, rangé par mots de 32 dans state.stats['vu_<mot>'] */
export const GRILLE = 96, CASE = WORLD_SIZE / GRILLE;
const mot = (k: number) => 'vu_' + (k >> 5);
export const caseDe = (v: number) => Math.max(0, Math.min(GRILLE - 1, Math.floor((v + WORLD_SIZE / 2) / CASE)));
export const vue = (st: PlayerState, i: number, j: number) => { const k = j * GRILLE + i; return i >= 0 && j >= 0 && i < GRILLE && j < GRILLE && (((st.stats[mot(k)] ?? 0) >>> (k & 31)) & 1) === 1; };
export const connu = (st: PlayerState, x: number, z: number) => vue(st, caseDe(x), caseDe(z));

/** Découvre les cases à moins de r mètres ; renvoie combien étaient nouvelles. */
export function decouvre(st: PlayerState, x: number, z: number, r: number): number {
  let n = 0;
  for (let j = caseDe(z - r); j <= caseDe(z + r); j++) for (let i = caseDe(x - r); i <= caseDe(x + r); i++) {
    if (vue(st, i, j) || Math.hypot((i + 0.5) * CASE - WORLD_SIZE / 2 - x, (j + 0.5) * CASE - WORLD_SIZE / 2 - z) > r) continue;
    const k = j * GRILLE + i; st.stats[mot(k)] = ((st.stats[mot(k)] ?? 0) | (1 << (k & 31))) >>> 0; n++;
  }
  return n;
}
/** part du monde explorée, 0 à 1 */
export function partExploree(st: PlayerState): number {
  let n = 0; for (const k in st.stats) if (k.startsWith('vu_')) for (let v = st.stats[k] >>> 0; v; v &= v - 1) n++;
  return n / GRILLE ** 2;
}

// ───────────── Donjon : on voit ce que l'on peut atteindre à pied, portes fermées comprises
const vus = new WeakMap<DungeonData, Uint8Array>();
export const vuDonjon = (d: DungeonData) => { let v = vus.get(d); if (!v) vus.set(d, (v = new Uint8Array(d.w * d.h))); return v; };
export function decouvreDonjon(d: DungeonData, x: number, z: number, r = 17): number {
  const v = vuDonjon(d), i0 = Math.floor((x - d.ox) / d.cell), j0 = Math.floor((z - d.oz) / d.cell), pas = Math.ceil(r / d.cell);
  if (i0 < 0 || j0 < 0 || i0 >= d.w || j0 >= d.h) return 0;
  const closes = d.doors.filter((p) => !d.openDoors?.has(p.id)), mur = (i: number, j: number) => { const cx = d.ox + (i + 0.5) * d.cell, cz = d.oz + (j + 0.5) * d.cell; return closes.some((p) => { const dx = cx - p.x, dz = cz - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw); return Math.abs(dx * s + dz * c) < d.cell && Math.abs(dx * c - dz * s) < p.w / 2 + d.cell; }); };
  let n = 0, bord = [j0 * d.w + i0]; const faits = new Set(bord);
  for (let k = 0; k <= pas && bord.length; k++) {
    const suite: number[] = [];
    for (const c of bord) {
      const i = c % d.w, j = (c - i) / d.w; if (!v[c]) { v[c] = 1; n++; }
      if (!d.grid[c] || (k && mur(i, j))) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = i + a, y2 = j + b, q = y2 * d.w + x2; if (x2 < 0 || y2 < 0 || x2 >= d.w || y2 >= d.h || faits.has(q)) continue; faits.add(q); suite.push(q); }
    }
    bord = suite;
  }
  return n;
}

const suivi = new WeakMap<SimApi, number>();
registry.systems.push({
  name: 'exploration',
  step(sim) {
    if (sim.time < (suivi.get(sim) ?? 0)) return;
    suivi.set(sim, sim.time + 0.4); const p = sim.player.pos;
    if (sim.dungeon) decouvreDonjon(sim.dungeon, p.x, p.z);
    else decouvre(sim.state, p.x, p.z, 150 + Math.min(260, Math.max(0, p.y - sim.space.heightAt(p.x, p.z)) * 2.5));      // du ciel, on voit plus loin
  },
  enter(sim) { suivi.delete(sim); },
  onEvent(sim, e) {
    if (e.t !== 'lieu' || sim.dungeon) return;
    const l = sim.world.pois.find((x) => x.id === e.poi); if (l) decouvre(sim.state, l.x, l.z, l.kind === 'panorama' || l.kind === 'tour' ? 620 : l.r + 170);
  },
});
