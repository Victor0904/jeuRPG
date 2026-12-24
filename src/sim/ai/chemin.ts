// Cap vers un but. Le noyau (sim.steer) contourne les obstacles simples ; qui piétine ou tourne en rond derrière un pilier
// reçoit un vrai chemin : parcours en largeur sur une grille d'un mètre autour de lui, vers la case libre la plus proche du but.
import type { SimApi } from '../api';
import type { Actor, Vec3 } from '../types';
import { flat, yawTo } from '../math';

interface Suivi { x: number; z: number; at: number; vu: number; route: number[]; fin: number }
const suivis = new WeakMap<Actor, Suivi>();
const H = 12, N = 2 * H + 1, D = new Int16Array(N * N), F = new Int16Array(N * N), Y = new Float32Array(N * N), O = { x: 0, y: 0, z: 0 };

export function chemin(sim: SimApi, a: Actor, to: Vec3): number {
  const now = sim.time, p = a.pos; let s = suivis.get(a);
  if (!s || now - s.vu > 0.5) { s ??= {} as Suivi; Object.assign(s, { x: p.x, z: p.z, at: now, route: [], fin: 0 }); suivis.set(a, s); }
  s.vu = now;
  if (now - s.at > 0.7) {                                                         // un tiers du chemin attendu : il est coincé
    if (now >= s.fin && Math.hypot(p.x - s.x, p.z - s.z) < 0.35 * (now - s.at) * Math.hypot(a.vel.x, a.vel.z)) { s.route = route(sim, a, to); s.fin = now + 4; }
    s.x = p.x; s.z = p.z; s.at = now;
  }
  if (now < s.fin) {
    const r = s.route; while (r.length && Math.hypot(r[0] - p.x, r[1] - p.z) < 0.7) r.splice(0, 2);
    if (r.length) return Math.atan2(r[0] - p.x, r[1] - p.z);
    s.fin = 0;
  }
  return sim.steer(a, to);
}

/** cases à suivre, à plat : x0, z0, x1, z1… */
function route(sim: SimApi, a: Actor, to: Vec3): number[] {
  const { x: ax, z: az } = a.pos, sp = sim.space, rayon = Math.max(0.45, a.radius * 0.9);
  D.fill(-1); let n = 1, but = H * N + H, mieux = flat(a.pos, to); D[but] = 0; F[0] = but; Y[but] = a.pos.y;
  for (let k = 0; k < n; k++) {
    const c = F[k], i = c % N, j = (c - i) / N;
    for (const [u, v] of VOISINS) {
      const x = i + u, z = j + v, q = z * N + x; if (x < 0 || z < 0 || x >= N || z >= N || D[q] !== -1) continue;
      const X = ax + x - H, Z = az + z - H, y = sp.heightAt(X, Z); if (Math.abs(y - Y[c]) > 1.1) continue;
      O.x = X; O.y = y; O.z = Z; sp.collide(O, rayon, a.height); if (Math.hypot(O.x - X, O.z - Z) > 0.12) { D[q] = -2; continue; }
      if (u && v && (D[j * N + x] === -2 || D[z * N + i] === -2)) continue;        // pas de coin coupé
      D[q] = c; Y[q] = y; F[n++] = q; const d = Math.hypot(X - to.x, Z - to.z); if (d < mieux - 0.2) { mieux = d; but = q; }
    }
  }
  const r: number[] = []; for (let c = but; c !== H * N + H; c = D[c]) r.unshift(ax + (c % N) - H, az + Math.floor(c / N) - H);
  return r;
}
const VOISINS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
