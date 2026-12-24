// Effets visuels, sans carte graphique : chaque clé vfx du jeu a son rendu, les réserves tiennent, rien ne survit à sa cause.
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { joueur, mondePlat } from '../src/labs/ia-monde';
import { registry } from '../src/sim/api';
import { Sim } from '../src/sim/index';
import type { Act } from '../src/sim/stats';
import type { ClassId, School, Shape, SimEvent } from '../src/sim/types';
import { QUALITES } from '../src/view/quality';
import type { ViewCtx } from '../src/view/types';
import { createVfx } from '../src/view/vfx';
import { NAPPES, PROJETS, STATUTS } from '../src/view/vfx/durables';
import { RECETTES } from '../src/view/vfx/recettes';
import { Relief } from '../src/view/vfx/relief';
import { PT, cadre, dedans } from '../src/view/vfx/scene';

vi.stubGlobal('location', { href: 'http://localhost/' });
const lampes = new Set<object>(), u = (v: unknown) => ({ value: v }) as never;
const ctx = () => ({
  renderer: { capabilities: { reversedDepthBuffer: true, getMaxAnisotropy: () => 1 }, properties: { get: () => ({}) } }, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), quality: QUALITES.ultra, assets: { texture: async () => new THREE.Texture() }, world: mondePlat(), prepare: <M>(m: M) => m, shake() {},
  shared: new Proxy({}, { get: (_, k) => u(k === 'uNight' ? 0 : new THREE.Color()) }), light: (o: { pos: object; intensity: number; ttl?: number }) => { const l = { pos: { ...o.pos }, intensity: o.intensity, remove: () => void lampes.delete(l) }; if (!o.ttl) lampes.add(l); return l; },
}) as unknown as ViewCtx;
const monte = async (cls: ClassId = 'guerrier') => {
  const c = ctx(), v = createVfx(), sim = new Sim({ world: c.world, state: joueur(30, cls), seed: 3 }); await v.init!(c); await v.enter!('monde', c.world, sim); const loup = sim.spawn('loup', { x: 0, y: 0, z: 4 }, { level: 30 }) as Act; loup.hp = loup.maxHp = 1e9; sim.events.length = 0;
  const passe = (s: number) => { for (let k = 0; k < s * 60; k++) { sim.step(1 / 60, { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() }); for (const e of sim.events) v.onEvent!(e, sim); sim.events.length = 0; v.update!(1 / 60, sim, 1); } };
  const vivants = () => { const x = v.x!; return { sols: x.sols.vivants.length, formes: x.formes.vivants.length, rubans: x.rubans.vivants.length, annonces: x.annonces.vivants.length, solides: x.solides.vivants.length }; };
  return { v, sim, loup, passe, vivants, ev: (e: SimEvent) => v.onEvent!(e, sim) };
};
beforeEach(() => lampes.clear());

/** toutes les clés écrites dans les données et les scripts de boss */
const cles = (() => {
  const s = new Set<string>(), lire = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? lire(`${d}/${f.name}`) : f.name.endsWith('.ts') && [...readFileSync(`${d}/${f.name}`, 'utf8').matchAll(/vfx: '([a-z_0-9]+)'/g)].forEach((m) => s.add(m[1])); };
  lire('src/data'); lire('src/sim'); return [...s].sort();
})();
const FORMES: Shape[] = [{ k: 'cercle', r: 3 }, { k: 'cone', r: 5, angle: 80 }, { k: 'ligne', len: 8, w: 2 }, { k: 'anneau', r: 2, r2: 5 }];

describe('couverture', () => {
  // déplacements et liens : traités à part dans index.ts, pas par une recette
  const A_PART = ['ether', 'fil', 'fumee', 'pas_temps', 'seve'];
  it('chaque clé vfx a une recette, une zone, un projectile ou un statut à elle', () => { expect(cles.length).toBeGreaterThan(150); expect(cles.filter((k) => !(k in RECETTES || k in NAPPES || k in PROJETS || k in STATUTS))).toEqual(A_PART); });
  it('chaque clé se joue dans toutes les formes, dans toutes les écoles, sans rien laisser', async () => {
    const { v, sim, loup, passe, vivants } = await monte(), ecoles: School[] = ['physique', 'feu', 'givre', 'arcane', 'ombre', 'sacre', 'nature', 'sang', 'foudre', 'temps']; let i = 0;
    for (const vfx of cles) for (const shape of FORMES) { sim.telegraph(loup, { shape, pos: { x: 0, y: 0, z: 3 }, delay: 0.02, kind: 'esquive', school: ecoles[i++ % 10], vfx }); if (i % 24 === 0) passe(0.1); }
    for (const vfx of cles) sim.telegraph(loup, { shape: FORMES[0], pos: { x: 0, y: 0, z: 3 }, delay: 0.3, dur: 0.5, tick: 0.2, kind: 'esquive', school: ecoles[i++ % 10], vfx });
    for (const vfx of cles) sim.shoot(loup, { yaw: i, speed: 20, radius: 0.4, range: 6, effects: [], school: ecoles[i++ % 10], vfx });
    passe(12); expect(vivants()).toEqual({ sols: 0, formes: 0, rubans: 0, annonces: 0, solides: 0 }); expect(lampes.size).toBe(0); expect(v.x!.groupe.children.filter((o) => (o as THREE.Mesh).isMesh && o.visible)).toEqual([]);
  });
});

describe('classes', () => {
  it.each(['guerrier', 'voleur', 'magicien', 'demoniste', 'pretre', 'sylvarque', 'forgerune', 'chronolame'] as ClassId[])('%s : toutes les capacités et l’ultime se jouent, puis s’effacent', async (cls) => {
    const { v, sim, loup, passe } = await monte(cls), C = registry.data.classes[cls], sol = vi.spyOn(v.x!.sols, 'pose'), forme = vi.spyOn(v.x!.formes, 'pose'), jet = vi.spyOn(v.x!, 'jet'), muets: string[] = [];
    for (const ab of [...C.abilities, C.ult]) { const n = () => sol.mock.calls.length + forme.mock.calls.length + jet.mock.calls.length, avant = n(); sim.playAnim(sim.player as Act, ab.anim, ab.lock); sim.runActions(sim.player as Act, ab, ab.actions, { yaw: 0, targetId: loup.id, point: { ...loup.pos } }); passe(1.6); if (n() - avant < 2) muets.push(ab.id); }
    expect(muets).toEqual([]);
  });
});

describe('statuts', () => {
  it('chaque statut visible a sa fiche ; elle s’en va avec lui', async () => {
    const { v, sim, loup, passe, vivants } = await monte(); expect(Object.values(registry.data.statuses).filter((s) => s.vfx && !(s.vfx in STATUTS)).map((s) => s.id)).toEqual([]);
    let pic = 0, matiere = false; for (const s of Object.values(registry.data.statuses)) if (s.vfx) { sim.addStatus(sim.player, loup, s.id, { dur: 0.5 }); passe(0.2); const n = vivants(); pic = Math.max(pic, n.sols + n.formes); matiere ||= v.x!.mat.mesh.visible; }          // les derniers statuts de la liste ne sont que lumière : on regarde tout du long
    expect(pic).toBeGreaterThan(5); expect(matiere).toBe(true);
    passe(6); expect(vivants()).toEqual({ sols: 0, formes: 0, rubans: 0, annonces: 0, solides: 0 }); expect(lampes.size).toBe(0);
  });
  it('une station de boss montre sa matière tant qu’elle attend, puis la range', async () => {
    const { sim, loup, passe, vivants } = await monte(); sim.telegraph(loup, { shape: FORMES[0], pos: { x: 0, y: 0, z: 3 }, delay: 4, kind: 'allie', school: 'givre', vfx: 'rayon_lune' }); passe(1); expect(vivants().formes).toBeGreaterThan(0); expect(lampes.size).toBe(1); passe(6); expect(vivants().formes).toBe(0); expect(lampes.size).toBe(0);
  });
  it('changer de lieu nettoie tout, lampes comprises', async () => {
    const { v, sim, loup, passe, vivants } = await monte(); sim.telegraph(loup, { shape: FORMES[0], pos: { x: 0, y: 0, z: 3 }, delay: 0.1, dur: 60, tick: 1, kind: 'esquive', school: 'feu', vfx: 'lave' }); sim.addStatus(sim.player, loup, 'brulure', { dur: 60 }); passe(0.6); expect(lampes.size).toBeGreaterThan(0);
    await v.enter!('monde', mondePlat(), sim); v.update!(1 / 60, sim, 1); expect(lampes.size).toBe(0); expect(vivants()).toEqual({ sols: 0, formes: 0, rubans: 0, annonces: 0, solides: 0 });
  });
});

describe('réserves', () => {
  it('une avalanche ne déborde jamais et ne grandit pas', async () => {
    const { v, sim, loup, passe, vivants } = await monte(), taille = () => v.x!.groupe.children.length; const avant = taille();
    for (let k = 0; k < 60; k++) { for (let j = 0; j < 12; j++) sim.telegraph(loup, { shape: FORMES[j % 4], pos: { x: j, y: 0, z: k % 7 }, delay: 0.4, dur: 4, tick: 0.5, kind: 'esquive', school: 'feu', vfx: cles[(k * 12 + j) % cles.length] }); passe(0.05); }
    const n = vivants(); expect(n.sols).toBeLessThanOrEqual(128); expect(n.annonces).toBeLessThanOrEqual(96); expect(n.solides).toBeLessThanOrEqual(320); expect(taille()).toBe(avant); expect(v.x!.lum.mesh.visible).toBe(true);
    for (const m of [v.x!.mat, v.x!.lum]) expect(((m.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount)).toBeLessThanOrEqual(5120);
  });
});

describe('géométrie', () => {
  it('le relief torique reste exact en marchant', () => {
    const h = (x: number, z: number) => Math.round(x * 3.1 + z * 7.7) % 17, r = new Relief(); r.lieu({ heightAt: h, waterAt: () => -99 });
    for (const [x, z] of [[0, 0], [3.2, -1], [30, 14], [31, 900], [-400, 899], [-399.4, 880]]) { r.maj(x, z); const ci = Math.round(x * 2), cj = Math.round(z * 2); for (let j = -96; j < 96; j += 5) for (let i = -96; i < 96; i += 5) { const a = ci + i, b = cj + j, m = (n: number) => ((n % 192) + 192) % 192; expect(r.d[m(b) * 192 + m(a)]).toBe(h(a / 2, b / 2)); } }
  });
  it('les particules naissent dans la forme qui blesse', () => {
    for (const s of FORMES) { const c = cadre(s, 10, 0, -4, 0.7, 'feu'); for (let k = 0; k < 400; k++) {
      dedans(c); const dx = PT.x - 10, dz = PT.z + 4, av = dx * Math.sin(0.7) + dz * Math.cos(0.7), co = dx * Math.cos(0.7) - dz * Math.sin(0.7), d = Math.hypot(dx, dz);
      const ok = s.k === 'cercle' ? d <= s.r + 1e-6 : s.k === 'anneau' ? d >= s.r - 1e-6 && d <= s.r2 + 1e-6 : s.k === 'cone' ? d <= s.r + 1e-6 && Math.abs(Math.atan2(co, av)) <= (s.angle * Math.PI) / 360 + 1e-6 : av >= -1e-6 && av <= s.len + 1e-6 && Math.abs(co) <= s.w / 2 + 1e-6; expect(ok).toBe(true);
    } }
  });
});
