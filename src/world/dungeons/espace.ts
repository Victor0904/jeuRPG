// Requêtes géométriques d'un donjon : collisions, visibilité, rayon de caméra. Aucune allocation par appel.
import type { Vec3 } from '../../sim/types';
import type { Collider } from '../types';

/** Champs échantillonnés aux coins des cellules de 1 m : (w+1) × (h+1) valeurs. */
export interface Champs {
  w: number; h: number; ox: number; oz: number;
  S: Float32Array;   // distance au mur, positive dans l'espace ouvert
  T: Float32Array;   // positive au-dessus d'un gouffre ou d'un liquide profond
  Y: Float32Array;   // altitude du sol
  H: Float32Array;   // altitude de naissance de la voûte (1e3 = à ciel ouvert)
  W: Float32Array;   // altitude de l'eau peu profonde, -Infinity sinon
}
/** Segments de contour, rangés par cellule (marching squares) : la normale (-dz, dx) regarde l'espace libre. */
export interface Segments { debut: Int32Array; x1: Float32Array; z1: Float32Array; x2: Float32Array; z2: Float32Array; mur: Uint8Array }
export interface Porte { x: number; z: number; yaw: number; w: number; id: string }

export const EPAISSEUR_PORTE = 0.45;

export class Espace {
  private haches = new Map<number, Collider[]>();
  private portes: { c: Collider & { k: 'b' }; id: string }[] = [];
  readonly ouvertes = new Set<string>();
  colliders: Collider[] = [];
  private nx = 0; private nz = 0; private t = 0;                        // sorties des fonctions internes

  constructor(readonly c: Champs, readonly s: Segments) {}

  private cle(x: number, z: number) { return Math.floor((x - this.c.ox) / 4) * 4096 + Math.floor((z - this.c.oz) / 4); }
  ajoute(o: Collider) {
    this.colliders.push(o);
    const r = o.k === 'c' ? o.r : Math.hypot(o.hx, o.hz);
    for (let x = Math.floor((o.x - r - this.c.ox) / 4); x <= Math.floor((o.x + r - this.c.ox) / 4); x++)
      for (let z = Math.floor((o.z - r - this.c.oz) / 4); z <= Math.floor((o.z + r - this.c.oz) / 4); z++) {
        const k = x * 4096 + z, l = this.haches.get(k); if (l) l.push(o); else this.haches.set(k, [o]);
      }
  }
  retire(o: Collider) {
    for (const l of this.haches.values()) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); }
    const i = this.colliders.indexOf(o); if (i >= 0) this.colliders.splice(i, 1);
  }
  porte(p: Porte, y: number) { this.portes.push({ id: p.id, c: { k: 'b', x: p.x, z: p.z, y, yaw: p.yaw, hx: p.w / 2 + 0.8, hz: EPAISSEUR_PORTE, h: 6 } }); }

  bil(f: Float32Array, x: number, z: number) {
    const { w, h, ox, oz } = this.c, u = Math.max(0, Math.min(w - 1e-3, x - ox)), v = Math.max(0, Math.min(h - 1e-3, z - oz));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (w + 1) + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + w + 1] * (1 - a) + f[k + w + 2] * a) * b;
  }
  hauteur(x: number, z: number) { return this.bil(this.c.Y, x, z); }
  eau(x: number, z: number) {
    const { w, h, ox, oz, W } = this.c, i = Math.floor(x - ox), j = Math.floor(z - oz);
    if (i < 0 || j < 0 || i >= w || j >= h) return -Infinity;
    const k = j * (w + 1) + i, y = Math.max(W[k], W[k + 1], W[k + w + 1], W[k + w + 2]);
    return y > this.hauteur(x, z) ? y : -Infinity;
  }
  libre(x: number, z: number) { return this.bil(this.c.S, x, z) > 0 && this.bil(this.c.T, x, z) < 0; }

  /** pousse un disque hors d'un obstacle ; renvoie la profondeur (nx, nz = direction de sortie) */
  private penetre(o: Collider, x: number, z: number, r: number): number {
    if (o.k === 'c') {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), p = o.r + r - d;
      if (p <= 0) return 0;
      if (d > 1e-6) { this.nx = dx / d; this.nz = dz / d; } else { this.nx = 1; this.nz = 0; }
      return p;
    }
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), dx = x - o.x, dz = z - o.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    const qx = Math.max(-o.hx, Math.min(o.hx, lx)), qz = Math.max(-o.hz, Math.min(o.hz, lz));
    let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), p: number;
    if (d > 1e-6) { p = r - d; if (p <= 0) return 0; ex /= d; ez /= d; }
    else { const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz); if (px < pz) { ex = lx < 0 ? -1 : 1; ez = 0; p = px + r; } else { ex = 0; ez = lz < 0 ? -1 : 1; p = pz + r; } }
    this.nx = ex * c + ez * s; this.nz = -ex * s + ez * c;
    return p;
  }

  collide(p: Vec3, r: number, height: number): boolean {
    const { w, h, ox, oz } = this.c, s = this.s; let touche = false;
    for (let tour = 0; tour < 4; tour++) {
      let bouge = false;
      // centre passé derrière un mur ou au-dessus d'un gouffre : on ramène vers le contour le plus proche
      if (!this.libre(p.x, p.z)) {
        let best = Infinity, bx = 0, bz = 0;
        for (let R = 2; R <= 64 && best === Infinity; R *= 2) {
          const i0 = Math.max(0, Math.floor(p.x - ox) - R), i1 = Math.min(w - 1, Math.floor(p.x - ox) + R), j0 = Math.max(0, Math.floor(p.z - oz) - R), j1 = Math.min(h - 1, Math.floor(p.z - oz) + R);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let q = s.debut[j * w + i]; q < s.debut[j * w + i + 1]; q++) {
            const ax = s.x1[q], az = s.z1[q], dx = s.x2[q] - ax, dz = s.z2[q] - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l2)), cx = ax + u * dx, cz = az + u * dz, d = Math.hypot(p.x - cx, p.z - cz);
            if (d < best) { const l = Math.sqrt(l2); best = d; bx = cx - (dz / l) * (r + 1e-3); bz = cz + (dx / l) * (r + 1e-3); }
          }
        }
        if (best === Infinity) return touche;
        p.x = bx; p.z = bz; bouge = true;
      }
      const i0 = Math.max(0, Math.floor(p.x - r - ox)), i1 = Math.min(w - 1, Math.floor(p.x + r - ox)), j0 = Math.max(0, Math.floor(p.z - r - oz)), j1 = Math.min(h - 1, Math.floor(p.z + r - oz));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let q = s.debut[j * w + i]; q < s.debut[j * w + i + 1]; q++) {
        const ax = s.x1[q], az = s.z1[q], dx = s.x2[q] - ax, dz = s.z2[q] - az, l2 = dx * dx + dz * dz; if (l2 < 1e-9) continue;
        const u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l2)), ex = p.x - ax - u * dx, ez = p.z - az - u * dz, d = Math.hypot(ex, ez);
        if (d >= r - 1e-5) continue;
        if (d > 1e-6) { p.x += (ex / d) * (r - d); p.z += (ez / d) * (r - d); } else { const l = Math.sqrt(l2); p.x -= (dz / l) * r; p.z += (dx / l) * r; }
        bouge = true;
      }
      const l = this.haches.get(this.cle(p.x, p.z));
      if (l) for (const o of l) { if (p.y >= o.y + o.h || p.y + height <= o.y) continue; const d = this.penetre(o, p.x, p.z, r); if (d > 1e-5) { p.x += this.nx * d; p.z += this.nz * d; bouge = true; } }
      // grands obstacles à cheval sur une tuile voisine : le rayon du corps peut dépasser
      if (r > 0.6) for (let a = 0; a < 4; a++) {
        const v = this.haches.get(this.cle(p.x + (a & 1 ? r : -r), p.z + (a & 2 ? r : -r)));
        if (v && v !== l) for (const o of v) { if (p.y >= o.y + o.h || p.y + height <= o.y) continue; const d = this.penetre(o, p.x, p.z, r); if (d > 1e-5) { p.x += this.nx * d; p.z += this.nz * d; bouge = true; } }
      }
      for (const { c, id } of this.portes) if (!this.ouvertes.has(id) && Math.abs(c.x - p.x) < c.hx + 2 && Math.abs(c.z - p.z) < c.hx + 2) { const d = this.penetre(c, p.x, p.z, r); if (d > 1e-5) { p.x += this.nx * d; p.z += this.nz * d; bouge = true; } }
      if (!bouge) break;
      touche = true;
    }
    return touche;
  }

  /** premier mur (pas les bords de gouffre) sur le rayon horizontal, en m */
  rayMur(x: number, z: number, dx: number, dz: number, max: number): number {
    const { w, h, ox, oz } = this.c, s = this.s;
    let i = Math.floor(x - ox), j = Math.floor(z - oz);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ax = Math.abs(dx) < 1e-9 ? Infinity : 1 / Math.abs(dx), az = Math.abs(dz) < 1e-9 ? Infinity : 1 / Math.abs(dz);
    let tx = ax === Infinity ? Infinity : (dx > 0 ? i + 1 - (x - ox) : x - ox - i) * ax, tz = az === Infinity ? Infinity : (dz > 0 ? j + 1 - (z - oz) : z - oz - j) * az, t = 0;
    while (t <= max) {
      if (i < 0 || j < 0 || i >= w || j >= h) return t;
      let best = Infinity;
      for (let q = s.debut[j * w + i]; q < s.debut[j * w + i + 1]; q++) if (s.mur[q]) {
        const ex = s.x2[q] - s.x1[q], ez = s.z2[q] - s.z1[q], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-12) continue;
        const px = s.x1[q] - x, pz = s.z1[q] - z, u = (px * ez - pz * ex) / det, v = (px * dz - pz * dx) / det;
        if (u >= -1e-6 && v >= -1e-6 && v <= 1 + 1e-6 && u < best) best = u;
      }
      if (best <= max) return Math.max(0, best);
      if (tx < tz) { t = tx; tx += ax; i += si; } else { t = tz; tz += az; j += sj; }
    }
    return Infinity;
  }
  /** intersection rayon / obstacle à la hauteur courante ; t en sortie dans this.t */
  private rayObs(o: Collider, x: number, z: number, dx: number, dz: number): boolean {
    if (o.k === 'c') {
      const ex = x - o.x, ez = z - o.z, b = ex * dx + ez * dz, c = ex * ex + ez * ez - o.r * o.r, d = b * b - c;
      if (d < 0 || c < 0) return false; this.t = -b - Math.sqrt(d); return this.t >= 0;
    }
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), ex = x - o.x, ez = z - o.z, px = ex * c - ez * s, pz = ex * s + ez * c, vx = dx * c - dz * s, vz = dx * s + dz * c;
    let t0 = -Infinity, t1 = Infinity;
    if (Math.abs(vx) < 1e-9) { if (Math.abs(px) > o.hx) return false; } else { const a = (-o.hx - px) / vx, b = (o.hx - px) / vx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (Math.abs(vz) < 1e-9) { if (Math.abs(pz) > o.hz) return false; } else { const a = (-o.hz - pz) / vz, b = (o.hz - pz) / vz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 > t1 || t0 < 0) return false; this.t = t0; return true;
  }

  sight(a: Vec3, b: Vec3): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 1e-3) return true;
    const ux = dx / L, uz = dz / L, pente = (b.y - a.y) / L;
    if (this.rayMur(a.x, a.z, ux, uz, L) < L) return false;
    for (const { c, id } of this.portes) if (!this.ouvertes.has(id) && this.rayObs(c, a.x, a.z, ux, uz) && this.t < L) return false;
    for (let t = 0; t < L; t += 1) if (this.hauteur(a.x + ux * t, a.z + uz * t) > a.y + pente * t) return false;
    // piliers et grands obstacles, tuile par tuile le long de la ligne
    let k0 = -1;
    for (let t = 0; t <= L + 2; t += 2) {
      const q = Math.min(t, L), k = this.cle(a.x + ux * q, a.z + uz * q); if (k === k0) continue; k0 = k;
      const l = this.haches.get(k); if (l) for (const o of l) if (o.h > 2.2 && this.rayObs(o, a.x, a.z, ux, uz) && this.t < L) { const y = a.y + pente * this.t; if (y > o.y && y < o.y + o.h) return false; }
    }
    return true;
  }

  /** caméra : murs, portes fermées, gros obstacles (> 1,5 m de demi-largeur), sol et naissance des voûtes. Les piliers fins s'effacent dans la vue. */
  ray(a: Vec3, d: Vec3, max: number): number {
    const L = Math.hypot(d.x, d.z); let best = max;
    if (L > 1e-4) {
      const ux = d.x / L, uz = d.z / L, m = this.rayMur(a.x, a.z, ux, uz, best * L) / L; if (m < best) best = m;
      for (const { c, id } of this.portes) if (!this.ouvertes.has(id) && this.rayObs(c, a.x, a.z, ux, uz) && this.t / L < best) best = this.t / L;
      let k0 = -1;
      for (let t = 0; t <= best * L + 2; t += 2) {
        const k = this.cle(a.x + ux * t, a.z + uz * t); if (k === k0) continue; k0 = k;
        const l = this.haches.get(k); if (l) for (const o of l) if ((o.k === 'c' ? o.r : Math.min(o.hx, o.hz)) > 1.5 && this.rayObs(o, a.x, a.z, ux, uz)) { const q = this.t / L, y = a.y + d.y * q; if (q < best && y > o.y && y < o.y + o.h) best = q; }
      }
    }
    for (let t = 0, p = 0; t <= best; p = t, t += 0.5) {
      const x = a.x + d.x * t, z = a.z + d.z * t, y = a.y + d.y * t;
      const bas = this.bil(this.c.T, x, z) < 0 ? this.hauteur(x, z) + 0.15 : -Infinity, haut = this.bil(this.c.H, x, z) - 0.2;
      if (y < bas || y > haut) { let lo = p, hi = t; for (let n = 0; n < 6; n++) { const m = (lo + hi) / 2, X = a.x + d.x * m, Z = a.z + d.z * m, yy = a.y + d.y * m; if (yy < (this.bil(this.c.T, X, Z) < 0 ? this.hauteur(X, Z) + 0.15 : -Infinity) || yy > this.bil(this.c.H, X, Z) - 0.2) hi = m; else lo = m; } return Math.min(best, lo); }
    }
    return Math.max(0, best);
  }
}
