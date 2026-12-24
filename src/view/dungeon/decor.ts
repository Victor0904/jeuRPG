// Objets des donjons : kit modelé (public/assets/donjon/kit.*), instances triées autour de la caméra, portes, coffres, leviers, pièges, objets cassables.
import * as THREE from 'three';
import type { Donjon } from '../../world/dungeons';
import { balancier, cycle, CYCLE } from '../../world/dungeons/pieges';
import { GABARITS } from '../../world/dungeons/gabarits';
import { bruit2, rng } from '../../world/dungeons/hasard';
import { sdSalle } from '../../world/dungeons/generer';
import type { Coque } from './coque';
import type { Cuisson } from './cuisson';
import type { ThemeVue } from './themes';

export interface Kit { geo: Map<string, THREE.BufferGeometry> }
interface Meta { n: number; t: number; i32: number; min: number[]; ext: number[]; p: number; nm: number; uv: number; c: number; g: number; i: number }
let kit: Promise<Kit> | null = null;
export const chargerKit = () => (kit ??= (async () => {
  const geo = new Map<string, THREE.BufferGeometry>(), base = `${import.meta.env.BASE_URL}assets/donjon/kit.`;
  await Promise.all(['structure', 'decor', 'statues', 'objets'].map(async (f) => {
    const [meta, b] = await Promise.all([fetch(base + f + '.json').then((r) => r.json() as Promise<Record<string, Meta>>), fetch(base + f + '.bin').then((r) => r.arrayBuffer())]);
    for (const [nom, m] of Object.entries(meta)) {
      const g = new THREE.BufferGeometry(), q = new Uint16Array(b, m.p, m.n * 4), P = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = m.min[k] + (q[i * 4 + k] / 65535) * m.ext[k];
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, m.nm, m.n * 4), 4, true)); g.setAttribute('uv', new THREE.Float16BufferAttribute(new Uint16Array(b, m.uv, m.n * 2), 2));
      g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(b, m.c, m.n * 4), 4, true)); g.setAttribute('aG', new THREE.BufferAttribute(new Uint8Array(b, m.g, m.n * 4), 4)); g.userData.aG = new THREE.BufferAttribute(new Uint8Array(b, m.g, m.n * 4), 4, true); // brut pour qui lit le kit, normalisé pour la carte
      g.setIndex(new THREE.BufferAttribute(m.i32 ? new Uint32Array(b, m.i, m.t) : new Uint16Array(b, m.i, m.t), 1)); g.computeBoundingBox(); geo.set(nom, g);
    }
  }));
  return { geo };
})());

const PAS = 28, O = new THREE.Object3D(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
/** Toutes les instances d'un objet ; seules les proches et visibles sont envoyées au GPU. */
export class Lot {
  mesh!: THREE.InstancedMesh; donnees: Float32Array = new Float32Array(0); n = 0; sale = true; private brut: number[] = []; private iL!: THREE.InstancedBufferAttribute; private iD!: THREE.InstancedBufferAttribute; private iT!: THREE.InstancedBufferAttribute;
  constructor(readonly asset: string, readonly geo: THREE.BufferGeometry) {}
  ajoute(m: THREE.Matrix4, l: ArrayLike<number>, sol: number, r = 1, g = 1, b = 1, em = 1) { this.brut.push(...m.elements, l[0], l[1], l[2], sol, l[3], l[4], l[5], 1, r, g, b, em); return this.n++; }
  bouge(i: number, m: THREE.Matrix4) { m.toArray(this.donnees, i * PAS); this.sale = true; }
  cache(i: number) { this.donnees.fill(0, i * PAS, i * PAS + 16); this.sale = true; }
  construire(mat: THREE.Material, parent: THREE.Object3D) {
    this.donnees = Float32Array.from(this.brut); this.brut = []; const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(this.geo.attributes)) g.setAttribute(k, this.geo.userData[k] ?? a); g.setIndex(this.geo.index); const B = this.geo.boundingBox!; g.boundingBox = B; g.boundingSphere = B.getBoundingSphere(new THREE.Sphere());
    const at = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('iL', (this.iL = at())); g.setAttribute('iD', (this.iD = at())); g.setAttribute('iT', (this.iT = at()));
    const m = (this.mesh = new THREE.InstancedMesh(g, mat, this.n)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = B.max.y - B.min.y > 0.55; m.count = 0; m.name = 'donjon ' + this.asset; parent.add(m);
  }
  trie(cam: THREE.Vector3, av: THREE.Vector3, portee: number) {
    const d = this.donnees, m = this.mesh.instanceMatrix.array as Float32Array, a = this.iL.array as Float32Array, b = this.iD.array as Float32Array, c = this.iT.array as Float32Array, P2 = portee * portee; let n = 0;
    for (let i = 0, k = 0; i < this.n; i++, k += PAS) {
      if (d[k + 15] === 0) continue; const x = d[k + 12] - cam.x, y = d[k + 13] - cam.y, z = d[k + 14] - cam.z, q = x * x + y * y + z * z; if (q > P2 || (q > 400 && x * av.x + y * av.y + z * av.z < 0.42 * Math.sqrt(q) - 7)) continue;
      for (let j = 0; j < 16; j++) m[n * 16 + j] = d[k + j]; for (let j = 0; j < 4; j++) { a[n * 4 + j] = d[k + 16 + j]; b[n * 4 + j] = d[k + 20 + j]; c[n * 4 + j] = d[k + 24 + j]; } n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.sale = false; if (!n) return;
    for (const [t, s] of [[this.mesh.instanceMatrix, 16], [this.iL, 4], [this.iD, 4], [this.iT, 4]] as const) { t.clearUpdateRanges(); t.addUpdateRange(0, n * s); t.needsUpdate = true; }
  }
}

const PORTE = { porte_herse: { haut: 5.4, vers: 5.0 }, porte_bois: { haut: 5.4, vers: 5.2 }, porte_pierre: { haut: 5.5, vers: -5.6 }, porte_racine: { haut: 5.6, vers: -5.9 } };
interface Porte { id: string; lot: Lot; i: number; x: number; y: number; z: number; yaw: number; sx: number; k: number; vers: number }
interface Coffre { id: string; lot: Lot; i: number; x: number; y: number; z: number; yaw: number; s: number; k: number; ouvert: boolean }
interface Levier { id: string; door: string; i: number; x: number; y: number; z: number; yaw: number; k: number }

export class Decor {
  readonly lots = new Map<string, Lot>(); readonly groupe = new THREE.Group(); readonly ombres: [number, number, number, number][] = [];
  private portes: Porte[] = []; private coffres: Coffre[] = []; private leviers: Levier[] = []; private casse = new Map<number, [Lot, number]>(); private lampes: number[] = [];
  private pieges: { h: Donjon['hazards'][0]; y: number; lot: Lot | null; i: number[]; x: number[]; z: number[] }[] = []; private cam = new THREE.Vector3(1e9, 0, 0); private av = new THREE.Vector3(); private leve: Lot | null = null;
  constructor(readonly d: Donjon, readonly t: ThemeVue, private k: Kit, private cu: Cuisson, private coque: Coque, private mat: THREE.Material) {
    this.groupe.name = 'donjon-decor'; for (const p of d.props) this.pose(p); d.breakables!.forEach((p) => this.casse.set(p.i, this.pose(p)!)); this.interactifs(); this.pieger(); this.habille();
    for (const l of this.lots.values()) l.construire(mat, this.groupe);
  }
  private lot(a: string) { let l = this.lots.get(a); if (!l) { const g = this.k.geo.get(a); if (!g) throw new Error('kit : objet absent ' + a); this.lots.set(a, (l = new Lot(a, g))); } return l; }
  private mat4(x: number, y: number, z: number, yaw: number, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) { O.position.set(x, y, z); O.rotation.set(rx, yaw, rz, 'YXZ'); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix; }
  /** instance fixe : éclairée au milieu de sa hauteur */
  ajoute(a: string, m: THREE.Matrix4, sol: number, haut: number, c?: THREE.Color, em = 1): [Lot, number] { const e = m.elements, l = this.cu.eclaire(e[12], sol + haut, e[14]), q = this.lot(a); if (a === 'props/Chandelier') for (let k = 0; k < 3; k++) l[k] *= 0.3; return [q, c ? q.ajoute(m, l, sol, c.r, c.g, c.b, em) : q.ajoute(m, l, sol, 1, 1, 1, em)]; }
  private c = new THREE.Color();
  private pose(p: { asset: string; x: number; y: number; z: number; yaw: number; s: number; sy?: number; tint?: string }): [Lot, number] | undefined {
    const { d } = this, g = GABARITS[p.asset], b = this.k.geo.get(p.asset)?.boundingBox; if (!b) { console.warn('donjon : objet inconnu', p.asset); return; }
    let sy = p.asset === 'obelisque' ? p.s * 1.4 : p.sy ?? p.s; if ((p.asset.startsWith('pilier_') && p.asset !== 'pilier_brise') || p.asset === 'racine_mur') { const s = d.salles[d.espace.bil(d.champs.S, p.x, p.z) > 0 ? Math.max(0, d.proprio[Math.round(p.z - d.oz) * (d.w + 1) + Math.round(p.x - d.ox)]) : 0]; if (p.asset === 'racine_mur') sy = (s.haut * 0.92) / b.max.y; else if (!s.ouvert) sy = (this.coque.plafond(s, p.x, p.z) - p.y + 0.35) / 7; }
    let c: THREE.Color | undefined; if (p.tint) { c = this.c.set(p.tint); const g = (c.r + c.g + c.b) / 3; c.r += (g - c.r) * 0.3; c.g += (g - c.g) * 0.3; c.b += (g - c.b) * 0.3; c.multiplyScalar(1.15 / Math.max(c.r, c.g, c.b)); } else if (p.asset === 'banniere') c = this.c.set(this.t.sceau).multiplyScalar(0.85);
    const haut = Math.min(2.2, (b.max.y * sy) * 0.55), mur = p.y > d.heightAt(p.x, p.z) + 1; if (g && 'r' in g) this.ombres.push([p.x, p.y, p.z, g.r * p.s * 1.75]); else if (g) this.ombres.push([p.x, p.y, p.z, Math.max(g.hx, g.hz) * p.s * 1.5]);
    return this.ajoute(p.asset, this.mat4(p.x, p.y, p.z, p.yaw, p.s, sy, p.s), mur ? d.heightAt(p.x, p.z) : p.y, mur ? p.y - d.heightAt(p.x, p.z) : haut, c);
  }
  private interactifs() {
    const { d, t } = this, P = PORTE[t.porte];
    for (const p of d.doors) { const y = d.heightAt(p.x, p.z), sx = (p.w + (d.roche ? 1.0 : 0.05)) / 6, [lot, i] = this.ajoute(t.porte, this.mat4(p.x, y, p.z, p.yaw, sx, P.haut / 5.6, 1), y, 2); this.portes.push({ id: p.id, lot, i, x: p.x, y, z: p.z, yaw: p.yaw, sx, k: d.openDoors!.has(p.id) ? 1 : 0, vers: P.vers }); }
    for (const c of d.chests) { const y = d.heightAt(c.x, c.z), s = c.big ? 1.55 : 1.1; this.ajoute('coffre_base', this.mat4(c.x, y, c.z, c.yaw, s), y, 1); const [lot, i] = this.ajoute('coffre_couvercle', this.mat4(c.x, y, c.z, c.yaw, s), y, 1), q = { id: c.id, lot, i, x: c.x, y, z: c.z, yaw: c.yaw, s, k: 0, ouvert: false }; this.coffres.push(q); this.ombres.push([c.x, y, c.z, s * 1.25]); }
    for (const a of d.altars!) { const y = d.heightAt(a.x, a.z); this.ajoute('autel', this.mat4(a.x, y, a.z, a.yaw), y, 1.6); this.ombres.push([a.x, y, a.z, 2]); }
    for (const l of d.levers!) { const y = d.heightAt(l.x, l.z); this.ajoute('levier_socle', this.mat4(l.x, y, l.z, l.yaw), y, 1); const [lot, i] = this.ajoute('levier_manche', this.mat4(l.x, y + 0.98, l.z, l.yaw, 1, 1, 1, -0.6), y, 1); this.leve = lot; this.leviers.push({ id: l.id, door: l.door, i, x: l.x, y: y + 0.98, z: l.z, yaw: l.yaw, k: 0 }); this.ombres.push([l.x, y, l.z, 0.8]); }
    for (const l of d.lights) if (l.kind === 'chandelle') { const e = d.espace, S = d.champs.S, q = 0.4, nx = e.bil(S, l.x + q, l.z) - e.bil(S, l.x - q, l.z), nz = e.bil(S, l.x, l.z + q) - e.bil(S, l.x, l.z - q), y = d.heightAt(l.x, l.z); this.ajoute('chandelle', this.mat4(l.x, l.y - 0.08, l.z, Math.atan2(nx, nz)), y, 2); } else if (l.kind === 'lustre' && !d.props.some((p) => p.asset === 'props/Chandelier' && Math.hypot(p.x - l.x, p.z - l.z) < 1)) this.ajoute('props/Chandelier', this.mat4(l.x, l.y - 0.9, l.z, 0, 1.4), d.heightAt(l.x, l.z), 4);
    for (const [p, dos] of [[d.exit!, 0], [d.entry, -1.7]] as const) { const x = p.x + Math.sin(p.yaw) * dos, z = p.z + Math.cos(p.yaw) * dos, y = d.heightAt(p.x, p.z); this.ajoute('portail', this.mat4(x, y, z, p.yaw), y, 2); }
  }
  /** détails sans collision : stalactites, gravats au pied des murs, racines */
  private habille() {
    const { d } = this, r = rng(d.seed + 5), e = d.espace, th = d.theme;
    if (d.roche) for (const s of d.salles) if (!s.ouvert) for (let k = 0, n = Math.round((s.hx * s.hz) / 9); k < n; k++) { const x = s.x + (r() * 2 - 1) * s.hx, z = s.z + (r() * 2 - 1) * s.hz; if (sdSalle(s, x, z) < 0.3 || bruit2(x / 6, 4, z / 6, 33) < -0.15) continue; const q = 0.5 + r() * 0.9, y = this.coque.plafond(s, x, z) + 0.25; this.ajoute('stalactites', this.mat4(x, y, z, r() * 6.28, q, q * (0.7 + r() * 0.8), q), d.heightAt(x, z), y - d.heightAt(x, z) - 1); }
    const gravats = d.roche ? ['eboulis', 'rocher_a'] : ['eboulis'], ch = Math.round(d.champs.w * d.champs.h * 0.012);
    for (let k = 0; k < ch; k++) { const x = d.ox + r() * d.w, z = d.oz + r() * d.h, S = e.bil(d.champs.S, x, z); if (S < 0.0 || S > 0.75 || e.bil(d.champs.T, x, z) > -0.4) continue; const q = (0.14 + r() * 0.3) * (d.roche ? 1.25 : 0.7); this.ajoute(gravats[Math.floor(r() * gravats.length)], this.mat4(x, d.heightAt(x, z) - 0.05, z, r() * 6.28, q), d.heightAt(x, z), 0.3); }
    if (th === 'racines') for (let k = 0; k < ch; k++) { const x = d.ox + r() * d.w, z = d.oz + r() * d.h, S = e.bil(d.champs.S, x, z); if (S < 0.2 || S > 2.6 || bruit2(x / 5, 8, z / 5, 3) < 0 || e.bil(d.champs.T, x, z) > -0.4) continue; const q = 0.45 + r() * 0.5; this.ajoute('fougere', this.mat4(x, d.heightAt(x, z) - 0.03, z, r() * 6.28, q), d.heightAt(x, z), 0.4); }
  }
  private pieger() {
    const { d } = this;
    for (const h of d.hazards) {
      const y = d.heightAt(h.x, h.z), s = Math.sin(h.yaw), c = Math.cos(h.yaw), q = { h, y, lot: null as Lot | null, i: [] as number[], x: [] as number[], z: [] as number[] }, au = (a: number, b: number): [number, number] => [h.x + c * a + s * b, h.z - s * a + c * b];
      const grille = (pas: number, f: (x: number, z: number, sx: number, sz: number) => void) => { const nx = Math.max(1, Math.round((2 * h.hx) / pas)), nz = Math.max(1, Math.round((2 * h.hz) / pas)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [x, z] = au(((i + 0.5) / nx * 2 - 1) * h.hx, ((j + 0.5) / nz * 2 - 1) * h.hz); f(x, z, (2 * h.hx) / nx, (2 * h.hz) / nz); } };
      const mobile = (a: string, x: number, z: number, m: THREE.Matrix4) => { const [lot, i] = this.ajoute(a, m, y, 1); q.lot = lot; q.i.push(i); q.x.push(x); q.z.push(z); };
      if (h.kind === 'pics') grille(2, (x, z, a, b) => { this.ajoute('pics_plaque', this.mat4(x, y - 0.02, z, h.yaw, a / 2, 1, b / 2), y, 0.5); mobile('pics', x, z, this.mat4(x, y - 1.1, z, h.yaw, a / 2, 1, b / 2)); });
      else if (h.kind === 'lames') mobile('lame', h.x, h.z, this.mat4(h.x, y + 5, h.z, h.yaw));
      else if (h.kind === 'rochers') { const g = rng(Math.floor(h.x * 31 + h.z * 17)); grille(1.9, (x, z) => { x += (g() - 0.5) * 0.5; z += (g() - 0.5) * 0.5; mobile('debris', x, z, this.mat4(x, y - 9, z, g() * 6)); }); }
      else if (h.kind === 'lave') grille(2.4, (x, z) => this.ajoute('geyser', this.mat4(x, y - 0.12, z, x * 7, 0.9), y, 0.5));
      else grille(1.5, (x, z) => this.ajoute('buse', this.mat4(x, y - 0.03, z, h.yaw, 0.8), y, 0.5));
      this.pieges.push(q);
    }
  }

  evenement(e: { t: string; id?: unknown; i?: number }) {
    if (e.t === 'coffre') { const c = this.coffres.find((q) => q.id === e.id); if (c) c.ouvert = true; }
    if (e.t === 'casse' && e.i !== undefined) { const q = this.casse.get(e.i); if (q) q[0].cache(q[1]); }
  }
  /** t = horloge de la simulation */
  maj(dt: number, t: number, cam: THREE.Camera, portee: number) {
    const { d } = this;
    for (const p of this.portes) { const but = d.openDoors!.has(p.id) ? 1 : 0; if (p.k === but) continue; p.k = but > p.k ? Math.min(1, p.k + dt / 1.6) : Math.max(0, p.k - dt / 0.5); const g = p.k * p.k * (3 - 2 * p.k), v = p.k > 0 && p.k < 1 ? Math.sin(t * 60) * 0.012 : 0; p.lot.bouge(p.i, this.mat4(p.x + v, p.y + p.vers * g, p.z, p.yaw, p.sx, PORTE[this.t.porte].haut / 5.6, 1)); }
    for (const c of this.coffres) if (c.ouvert && c.k < 1 || c.k === 0) { c.k = c.ouvert ? Math.min(1, c.k + dt / 0.7) : 1e-6; const g = 1 - (1 - c.k) ** 3; M4.copy(this.mat4(c.x, c.y, c.z, c.yaw, c.s)); M5.makeRotationX(1.95 * (1 - g) + Math.sin(c.k * 9) * 0.1 * (1 - c.k)).setPosition(0, 0.4286, -0.314); c.lot.bouge(c.i, M4.multiply(M5)); }
    for (const l of this.leviers) { const but = d.pulled!.has(l.id) || d.openDoors!.has(l.door) ? 1 : 0; if (l.k === but) continue; l.k = but > l.k ? Math.min(1, l.k + dt * 4) : Math.max(0, l.k - dt * 3); this.leve!.bouge(l.i, this.mat4(l.x, l.y, l.z, l.yaw, 1, 1, 1, -0.6 + 1.25 * l.k * l.k * (3 - 2 * l.k))); }
    for (const p of this.pieges) {
      if (!p.lot || Math.abs(p.h.x - cam.position.x) > 55 || Math.abs(p.h.z - cam.position.z) > 55) continue; const q = cycle(p.h, t), k = CYCLE[p.h.kind], h = p.h;
      if (h.kind === 'pics') { const y = q < k.avert ? 0 : q < k.debut ? 0.14 + Math.sin(t * 50) * 0.012 : q < k.fin ? Math.min(1, 0.14 + (q - k.debut) * h.period / 0.09) : Math.max(0, 1 - ((q - k.fin) * h.period) / 0.35); for (let n = 0; n < p.i.length; n++) p.lot.bouge(p.i[n], this.mat4(p.x[n], p.y - 1.1 + y * 1.1, p.z[n], h.yaw, 1)); }
      else if (h.kind === 'lames') { const L = Math.max(5, h.hx * 1.3), s = L / 5; p.lot.bouge(p.i[0], this.mat4(h.x, p.y + L * 0.99, h.z, h.yaw, 1, s, 1, 0, Math.asin((balancier(h, t) * (h.hx - 0.4)) / (4.4 * s)))); }
      else for (let n = 0; n < p.i.length; n++) { const dec = (n % 3) * 0.012, c0 = k.debut - 0.13 + dec, y = q < c0 ? 12 : q < k.debut + dec ? 11 * (1 - ((q - c0) / 0.13) ** 2) : 0, s = q < c0 ? 0.001 : 0.82 * (q > k.fin + 0.06 ? Math.max(0.001, 1 - (q - k.fin - 0.06) / 0.07) : 1); p.lot.bouge(p.i[n], this.mat4(p.x[n], p.y + 0.45 * s + y, p.z[n], n * 2.1, s, s, s, y * 0.3 + n, y * 0.2)); }
    }
    cam.getWorldDirection(V); const trier = V2.copy(cam.position).distanceToSquared(this.cam) > 1.4 || V.dot(this.av) < 0.995; if (trier) { this.cam.copy(cam.position); this.av.copy(V); }
    for (const l of this.lots.values()) if (trier || l.sale) l.trie(this.cam, this.av, portee);
  }
  dispose() { for (const l of this.lots.values()) { l.mesh.geometry.dispose(); l.mesh.dispose(); } }
}
