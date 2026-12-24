// Lumière fixe d'un donjon : chaque torche éclaire les sommets et les objets qu'elle voit (les murs l'arrêtent), avec sa direction dominante.
import * as THREE from 'three';
import type { Donjon } from '../../world/dungeons';

export interface Lampe { x: number; y: number; z: number; r: number; color: string; k: number }
interface L { x: number; y: number; z: number; r: number; w: number; cr: number; cg: number; cb: number; i0: number; j0: number; n: number; vu: Uint8Array }
const T = 8;

export class Cuisson {
  private cases = new Map<number, L[]>(); readonly out = new Float32Array(6);
  constructor(readonly d: Donjon, lampes: Lampe[]) {
    const { espace: e, champs: { S, w, h, ox, oz } } = d, c = new THREE.Color();
    for (const { r: coeur, ...q } of lampes) { // r : portée franche ; au-delà, un rebond faible déborde dans la salle
      const p = { ...q, r: coeur * 1.6 };
      c.set(p.color); const i0 = Math.floor(p.x - ox - p.r), j0 = Math.floor(p.z - oz - p.r), n = Math.ceil(p.r * 2) + 2, vu = new Uint8Array(n * n), l: L = { x: p.x, y: p.y, z: p.z, r: p.r, w: 9 / (coeur * coeur) + 0.12, cr: c.r * p.k, cg: c.g * p.k, cb: c.b * p.k, i0, j0, n, vu };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const I = i0 + i, J = j0 + j; if (I < 0 || J < 0 || I > w || J > h) continue;
        const dx = ox + I - p.x, dz = oz + J - p.z, L2 = Math.hypot(dx, dz); if (L2 > p.r || S[J * (w + 1) + I] < 0.1) continue;
        vu[j * n + i] = L2 < 0.6 || e.rayMur(p.x, p.z, dx / L2, dz / L2, L2) >= L2 ? 2 : 1;
      }
      // les coins pris dans un mur prennent la valeur de leurs voisins visibles, sinon les murs seraient bordés de noir
      for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (!vu[j * n + i]) { let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (vu[(j + b) * n + i + a] === 2) m = 3; vu[j * n + i] = m; }
      for (let x = Math.floor((p.x - p.r) / T); x <= Math.floor((p.x + p.r) / T); x++) for (let z = Math.floor((p.z - p.r) / T); z <= Math.floor((p.z + p.r) / T); z++) { const k = x * 65536 + z, q = this.cases.get(k); if (q) q.push(l); else this.cases.set(k, [l]); }
    }
  }
  /** out : couleur (3), direction dominante × part dirigée (3). Sans normale : un objet entier. */
  eclaire(x: number, y: number, z: number, nx = 0, ny = 0, nz = 0): Float32Array {
    const o = this.out, l = this.cases.get(Math.floor(x / T) * 65536 + Math.floor(z / T)), mur = nx || ny || nz; o.fill(0); if (!l) return o;
    const { ox, oz } = this.d.champs, px = x + nx * 0.5, pz = z + nz * 0.5; let P = 0;
    for (const q of l) {
      const dx = q.x - x, dy = q.y - y, dz = q.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > q.r * q.r) continue;
      const u = px - ox - q.i0, v = pz - oz - q.j0, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= q.n - 1 || j >= q.n - 1) continue;
      const a = u - i, b = v - j, g = q.vu, k = j * q.n + i, vis = (+(g[k] > 1) * (1 - a) + +(g[k + 1] > 1) * a) * (1 - b) + (+(g[k + q.n] > 1) * (1 - a) + +(g[k + q.n + 1] > 1) * a) * b; if (vis < 0.01) continue;
      const D = Math.sqrt(d2) || 1e-3, f = 1 - d2 / (q.r * q.r), att = (vis * f * f) / (1 + d2 * q.w), ndl = mur ? (dx * nx + dy * ny + dz * nz) / D : 0.5, w = att * (mur ? Math.max(0, Math.min(1, ndl * 4 + 0.6)) : 1);
      const r = att * 0.1 + w + vis * f * f * 0.035; o[0] += q.cr * r; o[1] += q.cg * r; o[2] += q.cb * r;
      const p = w * (q.cr + q.cg + q.cb); o[3] += (dx / D) * p; o[4] += (dy / D) * p; o[5] += (dz / D) * p; P += r * (q.cr + q.cg + q.cb);
    }
    if (P > 1e-6) { o[3] /= P; o[4] /= P; o[5] /= P; } return o;
  }
}
