// Fusionne des pièces posées en un seul maillage par famille (repère du maillage). Générateur : le travail se découpe sur plusieurs images.
import * as THREE from 'three';
import type { Famille, Piece } from './bibliotheque';

/** d : 16 nombres, voir pose.ts ; sous : numéro de sous-cellule (villages.ts), les pièces d'une même sous-cellule doivent se suivre */
export interface Posee { piece: Piece; d: Float32Array; o: number; sous?: number }
const o8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

export function* fusionner(l: Posee[], niveau: number, f: Famille): Generator<void, THREE.BufferGeometry | null> {
  let nv = 0, ni = 0; for (const { piece } of l) { const g = piece.niveaux[niveau][f]; if (g) { nv += g.getAttribute('position').count; ni += g.index!.count; } }
  if (!ni) return null;
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4), tei = new Uint8Array(nv * 4), cou = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  /** premier indice de chaque sous-cellule, et la fin */ const debuts: Record<number, [number, number]> = {}; let v = 0, k = 0, r2 = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const { piece, d, o, sous = 0 } of l) {
    const g = piece.niveaux[niveau][f]; if (!g) continue;
    const P = g.getAttribute('position').array, N = g.getAttribute('a_normale').array, U = g.getAttribute('uv').array, C = g.getAttribute('a_couleur').array, M = g.getAttribute('_mat').array, I = g.index!.array, n = P.length / 3;
    const x = d[o], y = d[o + 1], z = d[o + 2], s = d[o + 3], c = d[o + 4], q = d[o + 5], ph = Math.floor(d[o + 6] * 255), t0 = o8(d[o + 8]), t1 = o8(d[o + 9]), t2 = o8(d[o + 10]), c0 = o8(d[o + 12]), c1 = o8(d[o + 13]), c2 = o8(d[o + 14]), c3 = o8(d[o + 15]);
    col.set(C as Uint8Array, v * 4); uv.set(U as Float32Array, v * 2); mat.set(M as Uint8Array, v * 4);
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = (v + i) * 3, e = i * 4, h = (v + i) * 4, px = P[a] * s, pz = P[a + 2] * s, X = x + c * px + q * pz, Y = y + P[a + 1] * s, Z = z + c * pz - q * px, R = X * X + Y * Y + Z * Z;
      pos[b] = X; pos[b + 1] = Y; pos[b + 2] = Z; if (R > r2) r2 = R; if (X < lo[0]) lo[0] = X; if (X > hi[0]) hi[0] = X; if (Y < lo[1]) lo[1] = Y; if (Y > hi[1]) hi[1] = Y; if (Z < lo[2]) lo[2] = Z; if (Z > hi[2]) hi[2] = Z;
      nor[h] = c * N[e] + q * N[e + 2]; nor[h + 1] = N[e + 1]; nor[h + 2] = c * N[e + 2] - q * N[e]; nor[h + 3] = N[e + 3];
      if (M[e + 2] !== 5) mat[h + 3] = (M[e + 2] === 3 ? 0 : M[e + 3]) + ph; tei[h] = t0; tei[h + 1] = t1; tei[h + 2] = t2; tei[h + 3] = sous; cou[h] = c0; cou[h + 1] = c1; cou[h + 2] = c2; cou[h + 3] = c3;
    }
    for (let i = 0; i < I.length; i++) idx[k + i] = I[i] + v;
    (debuts[sous] ??= [k, k])[1] = k + I.length; v += n; k += I.length; yield;
  }
  const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute, na = new A(nor, 4, true); g.userData.debuts = debuts;
  g.setAttribute('position', new A(pos, 3)); g.setAttribute('normal', na); g.setAttribute('a_normale', na); g.setAttribute('uv', new A(uv, 2)); g.setAttribute('a_couleur', new A(col, 4, true)); g.setAttribute('_mat', new A(mat, 4)); g.setAttribute('a_teinte', new A(tei, 4, true)); g.setAttribute('a_couvre', new A(cou, 4, true)); g.setIndex(new A(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.sqrt(r2)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); return g;
}
export const d_un = <T,>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
