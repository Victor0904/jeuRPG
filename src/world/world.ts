// Le monde ouvert : données cuites par tools/monde (relief, biomes, eaux, routes, lieux) et toutes les requêtes de la simulation.
// Fonctionne dans le navigateur et dans Node. Rien d'alloué dans les requêtes appelées à chaque pas.
import type { Vec3, ZoneId } from '../sim/types';
import { NT, semer, TUILE, type Terrain } from './scatter';
import { collisionDe, construire, type Fiche, type Pont } from './settlements';
import { WORLD_SIZE, type Biome, type Collider, type Placement, type Poi, type SpawnArea, type WorldData } from './types';

const D = WORLD_SIZE / 2, NIL = -1e4;
interface Fichier { n: number; nw: number; nz: number; min: number; pas: number; zones: ZoneId[]; pois: Poi[]; spawns: SpawnArea[]; routes: { pts: [number, number][]; w: number }[]; ponts: Pont[]; rivieres: { name: string; pts: [number, number, number, number][] }[]; lave: { name: string; pts: [number, number, number, number][] }[] }

async function lire(f: string): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof window === 'undefined') { const fs = await import(/* @vite-ignore */ 'node:' + 'fs/promises'); return new Uint8Array(await fs.readFile(new URL('../../public/assets/' + f, import.meta.url))); }
  const r = await fetch('assets/' + f); if (!r.ok) throw new Error(`Monde : ${f} introuvable (${r.status})`); return new Uint8Array(await r.arrayBuffer());
}
const texte = async (f: string) => JSON.parse(new TextDecoder().decode(await lire(f)));
const gonfler = async (f: string) => new Uint8Array(await new Response(new Blob([await lire(f)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
/** Inverse de planer16 (tools/monde/cuire.ts) : chaque valeur = gauche + haut − coin + résidu. */
function deplaner16(o: Uint8Array, m: number) { const S = m * m, q = new Uint16Array(S); for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k++) { const zz = o[k] | (o[S + k] << 8), e = (zz >> 1) ^ -(zz & 1); q[k] = e + (i && j ? q[k - 1] + q[k - m] - q[k - m - 1] : i ? q[k - 1] : j ? q[k - m] : 0); } return q; }
function deplaner8(o: Uint8Array, m: number, canaux: number) {
  const S = m * m, q = new Uint8Array(S * canaux);
  for (let c = 0; c < canaux; c++) for (let j = 0, k = 0, a = c; j < m; j++) for (let i = 0; i < m; i++, k++, a += canaux) {
    let p = 0; if (i && j) { const g = q[a - canaux], h = q[a - m * canaux], lo = g < h ? g : h, hi = g < h ? h : g; p = g + h - q[a - m * canaux - canaux]; p = p < lo ? lo : p > hi ? hi : p; } else if (i) p = q[a - canaux]; else if (j) p = q[a - m * canaux];
    q[a] = p + o[c * S + k];
  }
  return q;
}

let promesse: Promise<WorldData> | null = null;
/** Charge le monde (une seule fois, partagé par tous les appelants). */
export const loadWorld = (): Promise<WorldData> => (promesse ??= charger());

async function charger(): Promise<WorldData> {
  const [J, cat, rel, ba, bb, ea, zo] = await Promise.all([texte('monde/monde.json') as Promise<Fichier>, texte('decor/catalogue.json') as Promise<Record<string, Fiche>>, gonfler('monde/relief.bin'), gonfler('monde/biomes_a.bin'), gonfler('monde/biomes_b.bin'), gonfler('monde/eau.bin'), gonfler('monde/zones.bin')]);
  const { n, nw, nz } = J, metres = (q: Uint16Array, zero: number) => { const o = new Float32Array(q.length); for (let k = 0; k < q.length; k++) o[k] = q[k] ? J.min + q[k] * J.pas : zero; return o; }, heights = metres(deplaner16(rel, n), J.min), water = metres(deplaner16(ea, nw), NIL), splatA = deplaner8(ba, n, 4), splatB = deplaner8(bb, n, 4), zones = deplaner8(zo, nz, 1);
  return monde(J, cat, heights, water, splatA, splatB, zones);
}

function monde(J: Fichier, cat: Record<string, Fiche>, heights: Float32Array, water: Float32Array, splatA: Uint8Array, splatB: Uint8Array, zones: Uint8Array): WorldData {
  const { n, nw, nz } = J, K = (n - 1) / WORLD_SIZE, KW = (nw - 1) / WORLD_SIZE, KZ = (nz - 1) / WORLD_SIZE, MAX = n - 1.001;
  const borne = (v: number, m: number) => (v < 0 ? 0 : v > m ? m : v);

  // ───────── relief, biomes, eau
  const terrainAt = (x: number, z: number) => { const u = borne((x + D) * K, MAX), v = borne((z + D) * K, MAX), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i, h0 = heights[k] + (heights[k + 1] - heights[k]) * a, h1 = heights[k + n] + (heights[k + n + 1] - heights[k + n]) * a; return h0 + (h1 - h0) * b; };
  const canal = (S: Uint8Array, c: number, x: number, z: number) => { const u = borne((x + D) * K, MAX), v = borne((z + D) * K, MAX), i = u | 0, j = v | 0, a = u - i, b = v - j, k = (j * n + i) * 4 + c, L = n * 4; return ((S[k] * (1 - a) + S[k + 4] * a) * (1 - b) + (S[k + L] * (1 - a) + S[k + L + 4] * a) * b) / 255; };
  const roadAt = (x: number, z: number) => canal(splatB, 3, x, z);
  const penteAt = (x: number, z: number) => Math.hypot(terrainAt(x + 2, z) - terrainAt(x - 2, z), terrainAt(x, z + 2) - terrainAt(x, z - 2)) / 4;
  const eauAt = (x: number, z: number) => { // bilinéaire sur les seules cellules qui ont de l'eau
    const u = borne((x + D) * KW, nw - 1.001), v = borne((z + D) * KW, nw - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nw + i; let s = 0, t = 0;
    const e0 = water[k], e1 = water[k + 1], e2 = water[k + nw], e3 = water[k + nw + 1]; if (e0 > NIL) { const w = (1 - a) * (1 - b) + 1e-6; s += e0 * w; t += w; } if (e1 > NIL) { const w = a * (1 - b) + 1e-6; s += e1 * w; t += w; } if (e2 > NIL) { const w = (1 - a) * b + 1e-6; s += e2 * w; t += w; } if (e3 > NIL) { const w = a * b + 1e-6; s += e3 * w; t += w; }
    return t > 0.3 ? s / t : -Infinity;
  };

  // ───────── index spatial : cases de 16 m
  const C = 16, NC = WORLD_SIZE / C, caseDe = (v: number) => borne(Math.floor((v + D) / C), NC - 1);
  const cases: (Collider[] | undefined)[] = new Array(NC * NC), gros: (Collider[] | undefined)[] = new Array(NC * NC);
  /** gros = assez large pour couper la vue et la caméra (maisons, rochers, remparts), pas les troncs ni les poteaux */
  const ranger = (c: Collider, arbre = false) => {
    const R = c.k === 'c' ? c.r : Math.hypot(c.hx, c.hz), large = !arbre && c.h > 1.9 && (c.k === 'c' ? c.r > 0.85 : Math.max(c.hx, c.hz) > 0.9 && c.h > 2.2), i0 = caseDe(c.x - R), i1 = caseDe(c.x + R), j0 = caseDe(c.z - R), j1 = caseDe(c.z + R);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NC + i; (cases[k] ??= []).push(c); if (large) (gros[k] ??= []).push(c); }
  };
  const { settlements, colliders, tabliers } = construire(terrainAt, cat, J.pois, J.routes, J.ponts);
  colliders.forEach((c) => ranger(c));
  const planchers: (typeof tabliers | undefined)[] = new Array(NC * NC);
  for (const t of tabliers) { const R = Math.hypot(t.hx, t.hz); for (let j = caseDe(t.z - R); j <= caseDe(t.z + R); j++) for (let i = caseDe(t.x - R); i <= caseDe(t.x + R); i++) (planchers[j * NC + i] ??= []).push(t); }

  const heightAt = (x: number, z: number) => {
    let y = terrainAt(x, z); const l = planchers[caseDe(z) * NC + caseDe(x)]; if (!l) return y;
    for (let i = 0; i < l.length; i++) { const t = l[i], c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = x - t.x, dz = z - t.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) <= t.hx && Math.abs(v) <= t.hz) { const h = t.y + (t.arc ? t.arc * (1 - (v / t.hz) ** 2) : 0); if (h > y) y = h; } }
    return y;
  };

  // ───────── végétation : semée à la demande, collisions tirées des mêmes données
  const bio = (x: number, z: number, o: Float32Array) => { for (let c = 0; c < 4; c++) o[c] = canal(splatA, c, x, z); for (let c = 0; c < 3; c++) o[c + 4] = canal(splatB, c, x, z); let t = 0; for (let c = 0; c < 7; c++) t += o[c]; if (t > 0) for (let c = 0; c < 7; c++) o[c] /= t; else o[0] = 1; };
  // l'encombrement ne regarde que les objets fixes : le résultat ne dépend pas de l'ordre des tuiles
  const fixes = cases.map((l) => l?.slice()), decors: ([number, number, number][] | undefined)[] = new Array(NC * NC);
  for (const s of settlements) for (const p of s.props) if (!/^(village\/|props\/)/.test(p.asset)) { const k = caseDe(p.z) * NC + caseDe(p.x); (decors[k] ??= []).push([p.x, p.z, 1.2]); }
  const occupe = (x: number, z: number, r: number) => {
    for (let j = caseDe(z - r); j <= caseDe(z + r); j++) for (let i = caseDe(x - r); i <= caseDe(x + r); i++) {
      const l = fixes[j * NC + i], m = decors[j * NC + i];
      if (l) for (const c of l) { if (c.k === 'c') { if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2) return true; } else { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z, a = Math.max(0, Math.abs(dx * cs - dz * sn) - c.hx), b = Math.max(0, Math.abs(dx * sn + dz * cs) - c.hz); if (a * a + b * b < r * r) return true; } }
      if (m) for (const [a, b, q] of m) if ((a - x) ** 2 + (b - z) ** 2 < (q + r) ** 2) return true;
    }
    for (let j = caseDe(z - 12); j <= caseDe(z + 12); j++) for (let i = caseDe(x - 12); i <= caseDe(x + 12); i++) for (const t of planchers[j * NC + i] ?? []) { const c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = x - t.x, dz = z - t.z; if (Math.abs(dx * c - dz * s) < t.hx + r && Math.abs(dx * s + dz * c) < t.hz + r) return true; }
    return false;
  };
  const T: Terrain = { sol: terrainAt, pente: penteAt, eau: eauAt, route: roadAt, biome: bio, occupe, zone: zoneAt };
  const scatter = (tx: number, tz: number): Placement[] => semer(T, tx, tz, J.pois);
  // ponytail: une tuile semée reste en mémoire ; tout le monde parcouru ferait quelques dizaines de Mo (estimé), vider par ancienneté si cela gêne un jour
  const pret = new Uint8Array(NT * NT);
  const preparer = (x0: number, z0: number, x1: number, z1: number) => { // 5 m de marge : un rocher déborde de sa tuile
    const a = borne(Math.floor((x0 - 5 + D) / TUILE), NT - 1), b = borne(Math.floor((x1 + 5 + D) / TUILE), NT - 1), c = borne(Math.floor((z0 - 5 + D) / TUILE), NT - 1), d = borne(Math.floor((z1 + 5 + D) / TUILE), NT - 1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (!pret[j * NT + i]) { pret[j * NT + i] = 1; for (const p of scatter(i, j)) { const f = cat[p.asset]?.collider; if (f) ranger(collisionDe(p, f), /Tree|Pine|arbre|cactus|champi/.test(p.asset)); } }
  };

  // ───────── collisions
  const LIM = D - 14;
  const collide = (p: Vec3, r: number, h: number) => {
    preparer(p.x - r, p.z - r, p.x + r, p.z + r); let touche = false;
    for (let passe = 0; passe < 2; passe++) {
      let encore = false; const i1 = caseDe(p.x + r), j1 = caseDe(p.z + r);
      for (let j = caseDe(p.z - r); j <= j1; j++) for (let i = caseDe(p.x - r); i <= i1; i++) {
        const l = cases[j * NC + i]; if (!l) continue;
        for (let q = 0; q < l.length; q++) {
          const c = l[q]; if (p.y > c.y + c.h - 0.25 || p.y + h < c.y) continue; const dx = p.x - c.x, dz = p.z - c.z;
          if (c.k === 'c') { const R = r + c.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2); if (d > 1e-4) { p.x = c.x + dx / d * R; p.z = c.z + dz / d * R; } else p.x = c.x + R; encore = touche = true; continue; }
          const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); let u = dx * cs - dz * sn, v = dx * sn + dz * cs; const au = Math.abs(u) - c.hx, av = Math.abs(v) - c.hz; if (au >= r || av >= r) continue;
          if (au > 0 && av > 0) { const d = Math.hypot(au, av); if (d >= r) continue; u = Math.sign(u) * (c.hx + au / d * r); v = Math.sign(v) * (c.hz + av / d * r); } else if (au > av) u = (u < 0 ? -1 : 1) * (c.hx + r); else v = (v < 0 ? -1 : 1) * (c.hz + r);
          p.x = c.x + u * cs + v * sn; p.z = c.z - u * sn + v * cs; encore = touche = true;
        }
      }
      if (!encore) break;
    }
    if (p.x < -LIM) { p.x = -LIM; touche = true; } else if (p.x > LIM) { p.x = LIM; touche = true; } if (p.z < -LIM) { p.z = -LIM; touche = true; } else if (p.z > LIM) { p.z = LIM; touche = true; }
    return touche;
  };
  // un habitant posé trop près d'un étal ou d'un mur fait un pas de côté
  for (const s of settlements) for (const h of s.npcs) { const p = { x: h.x, y: heightAt(h.x, h.z), z: h.z }; for (let i = 0; i < 3 && collide(p, 0.5, 1.8); i++); h.x = p.x; h.z = p.z; }
  const collidersNear = (x: number, z: number, r: number): Collider[] => {
    preparer(x - r, z - r, x + r, z + r); const o = new Set<Collider>();
    for (let j = caseDe(z - r); j <= caseDe(z + r); j++) for (let i = caseDe(x - r); i <= caseDe(x + r); i++) for (const c of cases[j * NC + i] ?? []) if (Math.hypot(c.x - x, c.z - z) < r + (c.k === 'c' ? c.r : Math.hypot(c.hx, c.hz))) o.add(c);
    return [...o];
  };

  // ───────── rayons : entrée dans un obstacle, distance ≥ 0, ou Infinity. Parti de l'intérieur = ignoré (la caméra peut en sortir).
  const coupe = (c: Collider, ax: number, ay: number, az: number, dx: number, dy: number, dz: number) => {
    let t0 = -Infinity, t1 = Infinity; const lo = c.y - ay, hi = c.y + c.h - ay;
    if (Math.abs(dy) < 1e-7) { if (lo > 0 || hi < 0) return Infinity; } else { const a = lo / dy, b = hi / dy; t0 = Math.min(a, b); t1 = Math.max(a, b); }
    const x = ax - c.x, z = az - c.z;
    if (c.k === 'c') { const A = dx * dx + dz * dz, B = x * dx + z * dz, Q = x * x + z * z - c.r * c.r; if (A < 1e-9) { if (Q > 0) return Infinity; } else { const q = B * B - A * Q; if (q <= 0) return Infinity; const s = Math.sqrt(q); t0 = Math.max(t0, (-B - s) / A); t1 = Math.min(t1, (-B + s) / A); } }
    else {
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), u = x * cs - z * sn, v = x * sn + z * cs, du = dx * cs - dz * sn, dv = dx * sn + dz * cs;
      if (Math.abs(du) < 1e-7) { if (Math.abs(u) > c.hx) return Infinity; } else { const a = (-c.hx - u) / du, b = (c.hx - u) / du; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (Math.abs(dv) < 1e-7) { if (Math.abs(v) > c.hz) return Infinity; } else { const a = (-c.hz - v) / dv, b = (c.hz - v) / dv; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    }
    return t0 >= 0 && t0 <= t1 ? t0 : Infinity;
  };
  const ray = (a: Vec3, d: Vec3, max: number) => {
    let m = max; const pas = Math.max(0.6, max / 40); // relief : pas réguliers puis dichotomie
    for (let t = pas, av = 0; ; t += pas) { if (t > m) t = m; if (a.y + d.y * t < heightAt(a.x + d.x * t, a.z + d.z * t) + 0.05) { let lo = av, hi = t; for (let i = 0; i < 7; i++) { const q = (lo + hi) / 2; if (a.y + d.y * q < heightAt(a.x + d.x * q, a.z + d.z * q) + 0.05) hi = q; else lo = q; } m = lo; break; } if (t >= m) break; av = t; }
    const ex = a.x + d.x * m, ez = a.z + d.z * m; preparer(Math.min(a.x, ex), Math.min(a.z, ez), Math.max(a.x, ex), Math.max(a.z, ez));
    // cases traversées (Amanatides et Woo)
    let i = caseDe(a.x), j = caseDe(a.z); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, pi = Math.abs(d.x) > 1e-7 ? C / Math.abs(d.x) : Infinity, pj = Math.abs(d.z) > 1e-7 ? C / Math.abs(d.z) : Infinity;
    let ti = pi === Infinity ? Infinity : ((i + (si > 0 ? 1 : 0)) * C - D - a.x) / d.x, tj = pj === Infinity ? Infinity : ((j + (sj > 0 ? 1 : 0)) * C - D - a.z) / d.z, t = 0;
    while (t <= m) { const l = gros[j * NC + i]; if (l) for (let q = 0; q < l.length; q++) { const e = coupe(l[q], a.x, a.y, a.z, d.x, d.y, d.z); if (e < m) m = e; } if (ti < tj) { t = ti; ti += pi; i += si; } else { t = tj; tj += pj; j += sj; } if (i < 0 || j < 0 || i >= NC || j >= NC || t === Infinity) break; }
    return m;
  };
  const dir: Vec3 = { x: 0, y: 0, z: 0 };
  const sight = (a: Vec3, b: Vec3) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, L = Math.hypot(x, y, z); if (L < 0.1) return true; dir.x = x / L; dir.y = y / L; dir.z = z / L; return ray(a, dir, L) >= L - 0.3; };

  const NOMS: Biome[] = ['prairie', 'automne', 'marais', 'desert', 'neige', 'volcan', 'montagne'], tmp = new Float32Array(7);
  const villes = J.pois.filter((p) => p.kind === 'capitale' || p.kind === 'village');
  return {
    id: 'monde', size: WORLD_SIZE, heights, n, splatA, splatB, n2: n, water, nw, rivers: J.rivieres, lava: J.lave,
    heightAt, terrainAt, roadAt, collide, sight, ray, scatter, collidersNear, waterAt: eauAt,
    normalAt: (x, z) => { const gx = terrainAt(x + 1.5, z) - terrainAt(x - 1.5, z), gz = terrainAt(x, z + 1.5) - terrainAt(x, z - 1.5), L = Math.hypot(gx, 3, gz); return { x: -gx / L, y: 3 / L, z: -gz / L }; },
    biomeAt: (x, z) => {
      bio(x, z, tmp); const o: Partial<Record<Biome, number>> = {}; for (let i = 0; i < 7; i++) if (tmp[i] > 0.004) o[NOMS[i]] = tmp[i];
      if (o.desert && terrainAt(x, z) < 5 && zoneAt(x, z) !== 'cendrecarlate') { o.plage = o.desert; delete o.desert; }
      const v = villes.find((p) => Math.hypot(p.x - x, p.z - z) < p.r); if (v) { const k = 0.7 * Math.min(1, (v.r - Math.hypot(v.x - x, v.z - z)) / 12); for (const b in o) o[b as Biome]! *= 1 - k; o.ville = k; }
      return o;
    },
    zoneAt, pois: J.pois, settlements, spawns: J.spawns, roads: J.routes,
  };
  function zoneAt(x: number, z: number) { return J.zones[zones[Math.round(borne((z + D) * KZ, nz - 1)) * nz + Math.round(borne((x + D) * KZ, nz - 1))]]; }
}
