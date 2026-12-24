// Monde ouvert : requêtes, lieux, habitations, végétation, apparitions et chemins praticables sur les vraies données.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { MONSTERS } from '../src/data/monsters';
import type { WorldData } from '../src/world/types';
import { VILLAGES } from '../src/world/settlements';
import { loadWorld } from '../src/world/world';

let w: WorldData; const cat = JSON.parse(fs.readFileSync('public/assets/decor/catalogue.json', 'utf8'));
beforeAll(async () => { w = await loadWorld(); }, 30000);
const hasard = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const auHasard = (n: number, f: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) f(hasard() * 5900 - 2950, hasard() * 5900 - 2950); };

describe('requêtes', () => {
  it('le relief est continu et interpolé entre les points de la grille', () => {
    const p = w.size / (w.n - 1);
    for (let i = 0; i < 500; i++) { const a = 20 + Math.floor(hasard() * 2000), b = 20 + Math.floor(hasard() * 2000); expect(w.terrainAt!(a * p - 3072, b * p - 3072)).toBeCloseTo(w.heights[b * w.n + a], 4); }
    auHasard(3000, (x, z) => { const y = w.terrainAt!(x, z); expect(Number.isFinite(y)).toBe(true); expect(Math.abs(w.terrainAt!(x + 0.05, z) - y)).toBeLessThan(0.4); expect(w.heightAt(x, z)).toBeGreaterThanOrEqual(y); });
  });
  it('biomes normalisés, normales unitaires, zone connue partout', () => {
    auHasard(2000, (x, z) => { const s = Object.values(w.biomeAt(x, z)).reduce((a, b) => a + b, 0); expect(s).toBeGreaterThan(0.97); expect(s).toBeLessThan(1.03); const n = w.normalAt(x, z); expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 5); expect(n.y).toBeGreaterThan(0); expect(w.zoneAt(x, z)).toBeTruthy(); });
  });
  it('collide repousse hors des murs et des bornes du monde', () => {
    const c = w.collidersNear(0, 0, 60).find((o) => o.k === 'b' && o.hx > 3)!, p = { x: c.x, y: c.y + 1, z: c.z }; expect(w.collide(p, 0.4, 1.8)).toBe(true); expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeGreaterThan(2);
    const q = { x: 9999, y: 0, z: 0 }; w.collide(q, 0.4, 1.8); expect(q.x).toBeLessThan(3072);
  });
  it('un mur coupe la vue et raccourcit le rayon de la caméra, le relief aussi', () => {
    const c = w.collidersNear(0, 0, 60).find((o) => o.k === 'b' && o.hx > 3 && o.h > 6) as { x: number; z: number; y: number; hx: number; hz: number; yaw: number }, s = Math.sin(c.yaw), k = Math.cos(c.yaw), d = c.hz + 4, y = w.heightAt(c.x, c.z) + 1.6;
    const a = { x: c.x + s * d, y, z: c.z + k * d }, b = { x: c.x - s * d, y, z: c.z - k * d }; expect(w.sight(a, b)).toBe(false); expect(w.sight(a, { ...a, x: a.x + 0.5 })).toBe(true);
    const r = w.ray(a, { x: -s, y: 0, z: -k }, 20); expect(r).toBeGreaterThan(3); expect(r).toBeLessThan(5);
    expect(w.ray({ x: 0, y: w.heightAt(14, 0) + 10, z: 14 }, { x: 0, y: -1, z: 0 }, 50)).toBeLessThan(11);
  });
  it('les requêtes sont assez rapides pour un pas de simulation', () => {
    const p = { x: 0, y: 0, z: 0 }, t = performance.now(); for (let i = 0; i < 20000; i++) { p.x = (i * 7.3) % 200 - 100; p.z = (i * 3.1) % 200 - 100; p.y = w.heightAt(p.x, p.z); w.collide(p, 0.4, 1.8); } expect((performance.now() - t) / 20000).toBeLessThan(0.02);
  });
});

describe('lieux', () => {
  it('au moins 45 lieux nommés, une capitale, six villages, une entrée par donjon et par mine', () => {
    expect(w.pois.length).toBeGreaterThanOrEqual(45); expect(new Set(w.pois.map((p) => p.id)).size).toBe(w.pois.length); expect(new Set(w.pois.map((p) => p.name)).size).toBe(w.pois.length);
    const n = (k: string) => w.pois.filter((p) => p.kind === k).length; expect(n('capitale')).toBe(1); expect(n('village')).toBe(6); for (const p of w.pois) if (p.kind === 'donjon' || p.kind === 'mine') { expect(p.dungeon, p.id).toBeTruthy(); expect(p.yaw, p.id).toBeTypeOf('number'); }
    for (const p of w.pois) expect(w.zoneAt(p.x, p.z), p.id).toBe(p.zone);
  });
  it('aucune maison dans l’eau, aucun bâtiment qui dépasse d’une pente', () => {
    for (const v of VILLAGES) for (const b of v.bats) {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), y0 = w.terrainAt!(v.x + b.x, v.z + b.z);
      for (const [u, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = u * b.w / 2, lz = d * b.d / 2, x = v.x + b.x + lx * c + lz * s, z = v.z + b.z - lx * s + lz * c; if (v.poi === 'pont_vaseux') { expect(w.heightAt(x * 0.999 + (v.x + b.x) * 0.001, z * 0.999 + (v.z + b.z) * 0.001)).toBeGreaterThan(w.waterAt(x, z) + 0.8); continue; } expect(w.waterAt(x, z), `${v.poi} ${b.t}`).toBeLessThan(w.terrainAt!(x, z)); expect(Math.abs(w.terrainAt!(x, z) - y0), `${v.poi} ${b.t} ${b.x.toFixed(0)},${b.z.toFixed(0)}`).toBeLessThan(0.7); }
    }
  });
  it('les bâtiments ne se chevauchent pas et laissent les rues libres', () => {
    for (const v of VILLAGES) v.bats.forEach((a, i) => {
      for (const b of v.bats.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${v.poi} ${a.t}/${b.t} ${a.x.toFixed(0)},${a.z.toFixed(0)}`).toBeGreaterThan((Math.min(a.w, a.d) + Math.min(b.w, b.d)) / 2);
      if (v.poi !== 'pont_vaseux') for (const d of [-0.5, 0, 0.5]) { const x = v.x + a.x + Math.sin(a.yaw) * a.d * d, z = v.z + a.z + Math.cos(a.yaw) * a.d * d; expect(w.roadAt(x, z), `${v.poi} ${a.t} ${a.x.toFixed(0)},${a.z.toFixed(0)}`).toBeLessThan(0.5); }
    });
  });
  it('au moins 45 habitants, au sec, hors des murs, avec des répliques', () => {
    const l = w.settlements.flatMap((s) => s.npcs); expect(l.length).toBeGreaterThanOrEqual(45); expect(new Set(l.map((n) => n.id)).size).toBe(l.length);
    for (const n of l) { expect(n.lines.length, n.id).toBeGreaterThan(0); const p = { x: n.x, y: w.heightAt(n.x, n.z), z: n.z }; w.collide(p, 0.3, 1.8); expect(Math.hypot(p.x - n.x, p.z - n.z), n.id).toBeLessThan(0.05); expect(w.waterAt(n.x, n.z), n.id).toBeLessThan(p.y + 0.3); }
    for (const r of ['marchand', 'forge', 'transmo', 'ecurie', 'failles', 'quete']) expect(l.some((n) => n.role === r), r).toBe(true);
  });
  it('tous les objets posés existent dans le catalogue du décor', () => {
    const inconnus = new Set<string>(); for (const s of w.settlements) for (const p of s.props) { if (!cat[p.asset]) inconnus.add(p.asset); if (!Number.isFinite(p.x + p.y + p.z + p.yaw + p.s)) inconnus.add('NaN ' + p.asset); } expect([...inconnus]).toEqual([]);
  });
});

describe('végétation', () => {
  it('déterministe, jamais sur une route, dans une maison ou au fond de l’eau', () => {
    let total = 0; const inconnus = new Set<string>();
    for (let k = 0; k < 160; k++) {
      const tx = Math.floor(hasard() * 48), tz = Math.floor(hasard() * 48), l = w.scatter(tx, tz); if (k < 10) expect(w.scatter(tx, tz)).toEqual(l); total += l.length; expect(l.length).toBeLessThan(560);
      for (const p of l) { if (!cat[p.asset]) inconnus.add(p.asset); expect(w.roadAt(p.x, p.z), p.asset).toBeLessThan(0.06); if (!/nenuphar|roseaux/.test(p.asset)) expect(w.waterAt(p.x, p.z) - w.terrainAt!(p.x, p.z), p.asset).toBeLessThan(1); }
    }
    expect([...inconnus]).toEqual([]); expect(total / 160).toBeGreaterThan(60);
    let dedans = 0; for (const v of VILLAGES) for (let tz = Math.floor((v.z - 130 + 3072) / 128); tz <= (v.z + 130 + 3072) / 128; tz++) for (let tx = Math.floor((v.x - 130 + 3072) / 128); tx <= (v.x + 130 + 3072) / 128; tx++) for (const p of w.scatter(tx, tz)) for (const b of v.bats) if (Math.hypot(p.x - v.x - b.x, p.z - v.z - b.z) < Math.min(b.w, b.d) / 2) dedans++;
    expect(dedans).toBe(0);
  });
});

describe('apparitions', () => {
  it('monstres connus, niveaux 1 à 30 couverts, loin des villes et hors de l’eau', () => {
    const niv = new Set<number>(); for (const s of w.spawns) {
      for (const m of s.monsters) expect(m in MONSTERS, m).toBe(true); expect(s.level[0]).toBeLessThanOrEqual(s.level[1]); for (let l = s.level[0]; l <= s.level[1]; l++) niv.add(l);
      for (const v of VILLAGES) expect(Math.hypot(s.x - v.x, s.z - v.z), s.id).toBeGreaterThan(s.r + 60); expect(w.zoneAt(s.x, s.z), s.id).toBe(s.zone);
    }
    for (const p of w.pois) if (p.level) niv.add(p.level); expect(w.spawns.length).toBeGreaterThan(140); for (let l = 1; l <= 30; l++) expect(niv.has(l), 'niveau ' + l).toBe(true);
  });
});

describe('chemins', () => {
  it('à pied depuis Hautebrise, on atteint chaque ville, chaque entrée de donjon et chaque lieu', () => {
    // propagation sur une grille de 4 m : marche refusée si la pente dépasse 45°, si l'eau impose de nager ou si un obstacle barre la cellule
    const m = 1537, pas = 6144 / (m - 1), y = new Float32Array(m * m), ok = new Uint8Array(m * m), vu = new Uint8Array(m * m), p = { x: 0, y: 0, z: 0 };
    for (let j = 1; j < m - 1; j++) for (let i = 1; i < m - 1; i++) { const x = i * pas - 3072, z = j * pas - 3072, k = j * m + i; y[k] = w.heightAt(x, z); ok[k] = w.waterAt(x, z) - y[k] < 1.2 ? 1 : 0; }
    for (const s of w.settlements) for (const q of s.props) { const k = Math.round((q.z + 3072) / pas) * m + Math.round((q.x + 3072) / pas); if (ok[k]) { p.x = (k % m) * pas - 3072; p.z = Math.floor(k / m) * pas - 3072; p.y = y[k]; const x = p.x, z = p.z; w.collide(p, 0.4, 1.8); if (Math.hypot(p.x - x, p.z - z) > 1.2) ok[k] = 0; } }
    const c = (x: number, z: number) => Math.round((z + 3072) / pas) * m + Math.round((x + 3072) / pas), file = [c(0, 16)]; vu[file[0]] = 1;
    for (let t = 0; t < file.length; t++) { const k = file[t]; for (const d of [1, -1, m, -m]) { const e = k + d; if (!vu[e] && ok[e] && Math.abs(y[e] - y[k]) < pas) { vu[e] = 1; file.push(e); } } }
    const loupes = w.pois.filter((q) => { const s = Math.sin(q.yaw ?? 0), k = Math.cos(q.yaw ?? 0), d = q.kind === 'donjon' || q.kind === 'mine' ? 6 : 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (vu[c(q.x + s * d + a * pas, q.z + k * d + b * pas)]) return false; return true; }).map((q) => q.id);
    expect(loupes).toEqual(['ilot_noye'].filter((i) => loupes.includes(i))); // l'îlot se rejoint à la nage
  });
  it('les routes sont praticables : pente douce, au sec ou sur un pont', () => {
    let raides = 0, noyes = 0, n = 0; for (const r of w.roads) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue; n++; if (Math.abs(w.heightAt(bx, bz) - w.heightAt(ax, az)) / L > 0.5) raides++; if (w.waterAt(bx, bz) > w.heightAt(bx, bz) + 0.5) noyes++; }
    expect(raides / n).toBeLessThan(0.01); expect(noyes / n).toBeLessThan(0.01);
  });
});
