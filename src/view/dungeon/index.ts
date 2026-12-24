// Affichage des donjons : ViewSystem « donjon ». Construit la géométrie à l'entrée, anime portes, pièges, feux et coffres à chaque image.
import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { DungeonId, SimEvent } from '../../sim/types';
import type { DungeonData, WorldData } from '../../world/types';
import type { Donjon } from '../../world/dungeons';
import type { ViewCtx, ViewSystem } from '../types';
import { Coque } from './coque';
import { Cuisson, type Lampe } from './cuisson';
import { chargerKit, Decor } from './decor';
import { Effets } from './effets';
import { creerMatieres, type Matieres } from './matieres';
import { THEMES } from './themes';

/** part fixe (cuite) et part vivante (dynamique) de chaque luminaire */
const FORCE: Record<string, [number, number]> = { torche: [2.6, 4.2], lanterne: [2.3, 3.4], applique: [2.4, 3.4], lampe_seve: [2.4, 3.4], cristal_flottant: [2.3, 3], brasero: [3, 5], vasque: [2.8, 4.6], bougies: [1.6, 1.8], chandelle: [1.1, 0], lustre: [2.6, 2.5], lanterne_sol: [2, 2.6], cristal: [1.9, 1.6], forge: [3.2, 3], coulee: [3.2, 3], foyer: [3, 4], seve: [2.2, 2], spore: [1.5, 1], sacre: [2, 1.6] };
const V = new THREE.Vector3(), BLANC = new THREE.Color('#fff0dc');

export interface VueDonjon extends ViewSystem { stats(): { morceaux: number; lots: number; construction: number } }
export function creerVueDonjon(): VueDonjon {
  let ctx: ViewCtx, mat: Matieres, groupe: THREE.Group | null = null, coques: THREE.Mesh[] = [], decor: Decor | null = null, fx: Effets | null = null, lum: { remove(): void }[] = [], boss = false, d: Donjon | null = null, construction = 0, tour = 0, heros: ReturnType<ViewCtx['light']> | null = null;
  const eclats = { m: null as THREE.InstancedMesh | null, v: new Float32Array(60 * 8), n: 0, vif: false }, O = new THREE.Object3D(), c = new THREE.Color();
  const vider = () => { if (groupe) ctx.scene.remove(groupe); for (const m of coques) m.geometry.dispose(); decor?.dispose(); fx?.dispose(); for (const l of lum) l.remove(); coques = []; lum = []; heros = null; decor = null; fx = null; groupe = null; d = null; if (eclats.m) eclats.m.visible = false; };

  const briser = (e: { asset: string; pos: { x: number; y: number; z: number } }) => { // éclats de bois ou de terre cuite
    const bois = /Crate|Barrel|Bucket|souche|planches/.test(e.asset); eclats.m!.visible = true; eclats.vif = true;
    for (let k = 0; k < 12; k++) { const i = eclats.n++ % 60, a = Math.random() * 6.28, q = 1.4 + Math.random() * 2.6; eclats.v.set([e.pos.x + Math.cos(a) * 0.2, e.pos.y + 0.2 + Math.random() * 0.6, e.pos.z + Math.sin(a) * 0.2, Math.cos(a) * q, 2 + Math.random() * 3.4, Math.sin(a) * q, 1.1 + Math.random() * 0.5, 0.6 + Math.random() * 0.8], i * 8); eclats.m!.setColorAt(i, c.set(bois ? '#7a5230' : /cocon|oeufs/.test(e.asset) ? '#cfc4a0' : '#a8683c').multiplyScalar(0.7 + Math.random() * 0.5)); }
    eclats.m!.instanceColor!.needsUpdate = true;
  };
  const majEclats = (dt: number) => {
    if (!eclats.vif || !d) return; eclats.vif = false; const v = eclats.v;
    for (let i = 0; i < 60; i++) { const k = i * 8; if (v[k + 6] <= 0) { O.scale.setScalar(0); O.updateMatrix(); eclats.m!.setMatrixAt(i, O.matrix); continue; } eclats.vif = true; v[k + 6] -= dt; v[k + 4] -= 13 * dt; v[k] += v[k + 3] * dt; v[k + 1] += v[k + 4] * dt; v[k + 2] += v[k + 5] * dt; const s = d.heightAt(v[k], v[k + 2]) + 0.05; if (v[k + 1] < s) { v[k + 1] = s; v[k + 4] *= -0.35; v[k + 3] *= 0.6; v[k + 5] *= 0.6; }
      O.position.set(v[k], v[k + 1], v[k + 2]); O.rotation.set(v[k + 6] * 7 + i, v[k + 6] * 5, i); const e = v[k + 7] * Math.min(1, v[k + 6] * 3); O.scale.set(e, e, e); O.updateMatrix(); eclats.m!.setMatrixAt(i, O.matrix); }
    eclats.m!.instanceMatrix.needsUpdate = true;
  };

  return {
    name: 'donjon',
    async init(x) {
      ctx = x; mat = creerMatieres(ctx); void chargerKit();
      eclats.m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), ctx.prepare(new THREE.MeshStandardMaterial({ roughness: 0.85 })), 60); eclats.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(180).fill(1), 3); eclats.m.frustumCulled = false; eclats.m.castShadow = true; eclats.m.visible = false; ctx.scene.add(eclats.m);
    },
    async enter(space: 'monde' | DungeonId, data: WorldData | DungeonData) {
      vider(); boss = false; const moi = ++tour; if (space === 'monde') return;
      const D = data as Donjon, t = THEMES[D.theme], [kit] = await Promise.all([chargerKit(), mat.pose(t)]), t0 = performance.now(); if (moi !== tour) return; d = D; groupe = new THREE.Group(); groupe.name = 'donjon';
      const lampes: Lampe[] = D.lights.map((l) => ({ x: l.x, y: l.y, z: l.z, r: l.r * 1.25, color: '#' + c.set(l.color).lerp(BLANC, 0.22).getHexString(), k: (FORCE[l.kind] ?? [2])[0] }));
      if (D.liquide === 'lave') { const { w, h, ox, oz, T } = D.champs; for (let j = 2; j < h; j += 4) for (let i = 2; i < w; i += 4) { const k = j * (w + 1) + i, p = D.proprio[k]; if (T[k] > 0.2 && p >= 0) lampes.push({ x: ox + i, y: D.salles[p].y + 0.4, z: oz + j, r: 9, color: '#ff8c4a', k: 0.8 }); } }
      // cristaux, champignons et coffres teintent ce qui les entoure : les salles au trésor se lisent de loin
      for (const p of D.props) { const q = p.asset.startsWith('cristal_') ? 1 : p.asset.startsWith('champignon') ? 0.3 : 0; if (q) lampes.push({ x: p.x, y: p.y + 1.1 * p.s, z: p.z, r: 4 + 2 * p.s, color: p.tint ?? '#ffb070', k: 1.3 * q }); }
      for (const p of D.chests) lampes.push({ x: p.x, y: D.heightAt(p.x, p.z) + 1.6, z: p.z, r: p.big ? 8 : 6, color: '#ffd28a', k: 1.5 });
      for (const a of D.altars!) lampes.push({ x: a.x, y: D.heightAt(a.x, a.z) + 2.2, z: a.z, r: 9, color: '#ffe0a0', k: 2 }); lampes.push({ x: D.entry.x, y: D.heightAt(D.entry.x, D.entry.z) + 2, z: D.entry.z, r: 8, color: '#a8d0c0', k: 1.4 });
      const cu = new Cuisson(D, lampes), coque = new Coque(D, t); coques = coque.maillages(cu, mat.coque); for (const m of coques) groupe.add(m);
      decor = new Decor(D, t, kit, cu, coque, mat.kit); groupe.add(decor.groupe); fx = new Effets(ctx, D, t, coque, decor.ombres); groupe.add(fx.groupe);
      for (const l of D.lights) { const k = (FORCE[l.kind] ?? [0, 2])[1]; if (k) lum.push(ctx.light({ pos: { x: l.x, y: l.y, z: l.z }, color: l.color, intensity: k * 0.72, r: l.r, flicker: l.flicker })); }
      c.set(t.fond[0]).lerp(new THREE.Color('#ffe2b8'), 0.6); lum.push((heros = ctx.light({ pos: { x: D.entry.x, y: 3, z: D.entry.z }, color: '#' + c.getHexString(), intensity: 3.4, r: 10 })));
      ctx.scene.add(groupe); construction = performance.now() - t0; ctx.camera.updateMatrixWorld(); decor.maj(0, 0, ctx.camera, 90);
    },
    update(dt, sim: Sim) { if (!d || !decor) return; const j = sim.player.pos, q = ctx.camera.position, L = Math.hypot(q.x - j.x, q.z - j.z) || 1; if (heros) { heros.pos.x = j.x + ((q.x - j.x) / L) * 1.3; heros.pos.y = j.y + 2.9; heros.pos.z = j.z + ((q.z - j.z) / L) * 1.3; } // lueur qui suit le héros : il reste lisible entre deux torches
      decor.maj(dt, sim.time, ctx.camera, ctx.quality.level === 'basse' ? 48 : ctx.quality.level === 'moyenne' ? 65 : 90); fx!.maj(dt, sim.time, boss); majEclats(dt); },
    onEvent(e: SimEvent) {
      if (!d || !decor) return; decor.evenement(e);
      if (e.t === 'casse') briser(e); else if (e.t === 'boss_fin' && e.win) boss = true;
      else if (e.t === 'porte') { const p = d.doors.find((q) => q.id === e.id); if (p && V.set(p.x, d.heightAt(p.x, p.z), p.z).distanceTo(ctx.camera.position) < 30) ctx.shake(0.12, 1.2); }
    },
    stats: () => ({ morceaux: coques.length, lots: decor?.lots.size ?? 0, construction }),
  };
}
