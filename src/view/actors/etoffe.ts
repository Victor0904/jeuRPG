// Os calculés : épaulières (à mi-chemin entre clavicule et bras), jupe (8 chaînes repoussées par les jambes), cape (verlet avec inertie et collisions).
// Repère du corps. Les positions de repos sont les mêmes que dans tools/blender/heros/forge.py.
import * as THREE from 'three';
import type { Anime } from './anime';
import { CAPE, JUPE, N_CAPE, N_CAPE_SEG, N_JUPE, N_JUPE_SEG, N_OS, type Habit } from './garderobe';

const Y = new THREE.Vector3(0, 1, 0), A = new THREE.Quaternion(), B = new THREE.Quaternion(), RP = new THREE.Quaternion(), RB = new THREE.Quaternion(), R = new THREE.Quaternion();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
const ROT = new THREE.Matrix4();
const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

function ecrit(out: Float32Array, i: number, q: THREE.Quaternion, p: THREE.Vector3, rx: number, ry: number, rz: number) {
  const { x, y, z, w: k } = q, o = i * 16, m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y + k * z), m2 = 2 * (x * z - k * y), m4 = 2 * (x * y - k * z), m5 = 1 - 2 * (x * x + z * z), m6 = 2 * (y * z + k * x), m8 = 2 * (x * z + k * y), m9 = 2 * (y * z - k * x), m10 = 1 - 2 * (x * x + y * y);
  out[o] = m0; out[o + 1] = m1; out[o + 2] = m2; out[o + 3] = 0; out[o + 4] = m4; out[o + 5] = m5; out[o + 6] = m6; out[o + 7] = 0; out[o + 8] = m8; out[o + 9] = m9; out[o + 10] = m10; out[o + 11] = 0;
  out[o + 12] = p.x - (m0 * rx + m4 * ry + m8 * rz); out[o + 13] = p.y - (m1 * rx + m5 * ry + m9 * rz); out[o + 14] = p.z - (m2 * rx + m6 * ry + m10 * rz); out[o + 15] = 1;
}

export class Etoffe {
  private x = new Float32Array(N_JUPE * N_JUPE_SEG); private v = new Float32Array(N_JUPE * N_JUPE_SEG);
  private p = new Float32Array(N_CAPE * (N_CAPE_SEG + 1) * 3); private o = new Float32Array(N_CAPE * (N_CAPE_SEG + 1) * 3); private pret = false; private J = new Float32Array(N_JUPE * 4 * 3);   // articulations de la jupe
  private os: { pel: number; s3: number; cl: number; cr: number; ul: number; ur: number; j: number[][] }; private t = Math.random() * 9;
  private anc = new THREE.Vector3(); private ancYaw = 0;
  constructor(private an: Anime) {
    const r = an.rig, k = (n: string) => r.os(n);
    this.os = { pel: k('pelvis'), s3: k('spine_03'), cl: k('clavicle_l'), cr: k('clavicle_r'), ul: k('upperarm_l'), ur: k('upperarm_r'), j: ['l', 'r'].map((s) => [k('thigh_' + s), k('calf_' + s), k('foot_' + s)]) };
  }
  /** rotation d'un os par rapport à son repos, repère du corps */
  private delta(i: number, out: THREE.Quaternion) { return out.fromArray(this.an.wq, i * 4).multiply(B.fromArray(this.an.rig.wq, i * 4).invert()); }

  /** pos, yaw : racine du corps dans le monde (inertie) ; vent : x, z, force */
  maj(dt: number, h: Habit, out: Float32Array, pos: THREE.Vector3, yaw: number, vent: THREE.Vector3, vx: number, vz: number, siege: boolean) {
    const { an, os } = this, r = an.rig, wp = an.wp; this.t += dt;
    // épaulières : 42 % de la rotation du bras
    for (let s = 0; s < 2; s++) { const cl = s ? os.cr : os.cl, ub = s ? os.ur : os.ul; this.delta(cl, A); R.copy(A); this.delta(ub, A); R.slerp(A, 0.42); a.fromArray(wp, ub * 3); ecrit(out, N_OS + s, R, a, r.wp[ub * 3], r.wp[ub * 3 + 1], r.wp[ub * 3 + 2]); }
    if (h.jupe) this.jupe(dt, out, vent, vx, vz, yaw, siege);
    if (h.cape) this.cape(dt, h, out, pos, yaw, vent, siege);
    this.anc.copy(pos); this.ancYaw = yaw;
  }

  /** de combien écarter le point q de la jupe (axe c, direction d) pour passer au large des jambes */
  private appui(q: THREE.Vector3) {
    const wp = this.an.wp; let m = -9;
    for (const [t, g, f] of this.os.j) for (let n = 0; n < 2; n++) {
      const p = (n ? g : t) * 3, r = (n ? f : g) * 3, h = wp[r + 1] - wp[p + 1], s = clamp(Math.abs(h) < 1e-3 ? 1 : (q.y - wp[p + 1]) / h, 0, 1), ray = n ? 0.09 : 0.13 - 0.035 * s, dy = Math.abs(wp[p + 1] + h * s - q.y); if (dy > 0.2) continue;
      m = Math.max(m, (((wp[p] + (wp[r] - wp[p]) * s - c.x) * d.x + (wp[p + 2] + (wp[r + 2] - wp[p + 2]) * s - c.z) * d.z) * 1.08 + ray) * (1 - Math.max(0, dy - 0.08) * 3));
    }
    return m - (q.x - c.x) * d.x - (q.z - c.z) * d.z;
  }
  private jupe(dt: number, out: Float32Array, vent: THREE.Vector3, vx: number, vz: number, yaw: number, siege: boolean) {
    const f = Math.min(1, (siege ? 3.5 : 7) / (Math.hypot(vx, vz) || 1)); vx *= f; vz *= f;       // au galop, la robe ne se met pas à l'horizontale
    const { an, os } = this, r = an.rig, wp = an.wp, cz = r.wp[os.pel * 3 + 2];
    this.delta(os.pel, RP); b.set(0, 1, 0).applyQuaternion(RP); const droit = b.y; e.set(0, 0, 1).applyQuaternion(RP); const lacet = Math.atan2(e.x, e.z); RB.setFromAxisAngle(Y, droit > 0 ? lacet : 0).slerp(RP, droit > 0.75 ? 0.35 : 1);
    c.fromArray(wp, os.pel * 3); const sy = Math.sin(yaw), cy = Math.cos(yaw), lx = vx * cy - vz * sy, lz = vx * sy + vz * cy, wx = vent.x * cy - vent.y * sy, wz = vent.x * sy + vent.y * cy, py = r.wp[os.pel * 3 + 1];
    for (let k = 0; k < N_JUPE; k++) {
      const az = (k * Math.PI) / 4, sx = Math.sin(az), cx = Math.cos(az); d.set(sx, 0, cx).applyQuaternion(RB); const dl = Math.hypot(d.x, d.z) || 1; d.set(d.x / dl, 0, d.z / dl);
      a.set(sx * JUPE.r[0], JUPE.y[0] - py, cx * JUPE.r[0]).applyQuaternion(RP).add(c);
      const pousse = -(lx * d.x + lz * d.z) * 0.007 + (wx * d.x + wz * d.z) * vent.z * 0.05;
      for (let j = 0; j < N_JUPE_SEG; j++) {
        const i = k * N_JUPE_SEG + j; u.set(sx * (JUPE.r[j + 1] - JUPE.r[j]), JUPE.y[j + 1] - JUPE.y[j], cx * (JUPE.r[j + 1] - JUPE.r[j])); const L = u.length(); u.applyQuaternion(RB); w.copy(a).add(u);
        // la jupe reste une cloche convexe autour des deux jambes : distance d'appui de chaque jambe dans la direction de la chaîne
        let besoin = this.appui(w); if (j === 0) besoin = Math.max(besoin, 2 * this.appui(w.copy(a).addScaledVector(u, 0.5)));   // le haut de cuisse aussi
        const cible = clamp(Math.max(besoin, pousse * (j + 1) + Math.sin(this.t * 2.1 + k * 1.7 + j) * 0.006 * (j + 1) * (0.4 + vent.z)), -0.06, 0.5);
        if (this.x[i] < besoin) { this.v[i] = Math.max(this.v[i], (besoin - this.x[i]) * 9); this.x[i] += (besoin - this.x[i]) * Math.min(1, dt * 40); }
        this.v[i] += ((cible - this.x[i]) * 70 - this.v[i] * 9) * dt; this.x[i] = clamp(this.x[i] + this.v[i] * dt, -0.08, 0.55);
        // segment : du haut (a) vers le bas repoussé, longueur gardée
        const ud = u.dot(d), ed = clamp(ud + this.x[i], -0.9 * L, (siege && j ? 0.8 - j * 0.25 : 0.96) * L); e.copy(u).addScaledVector(d, -ud).setLength(Math.sqrt(L * L - ed * ed)).addScaledVector(d, ed); A.setFromUnitVectors(b.copy(u).multiplyScalar(1 / L), w.copy(e).multiplyScalar(1 / L)); R.copy(A).multiply(RB);
        ecrit(out, N_OS + 2 + i, R, a, sx * JUPE.r[j], JUPE.y[j], cx * JUPE.r[j] + cz); a.toArray(this.J, (k * 4 + j) * 3); a.add(e); if (j === N_JUPE_SEG - 1) a.toArray(this.J, (k * 4 + 3) * 3);
      }
    }
  }

  private cape(dt: number, h_: Habit, out: Float32Array, pos: THREE.Vector3, yaw: number, vent: THREE.Vector3, siege: boolean) {
    const { an, os, p, o } = this, r = an.rig, wp = an.wp, S = N_CAPE_SEG + 1; this.delta(os.s3, RP); c.fromArray(wp, os.s3 * 3); const rx = r.wp[os.s3 * 3], ry = r.wp[os.s3 * 3 + 1], rz = r.wp[os.s3 * 3 + 2];
    const repos = (k: number, j: number, v: THREE.Vector3) => v.set(CAPE.x[k] * (1 + j * 0.13) - rx, CAPE.y[j] - ry, CAPE.z[j] - h_.dos - rz).applyQuaternion(RP).add(c);
    const dep = pos.distanceTo(this.anc);
    if (!this.pret || dep > 3) { for (let k = 0; k < N_CAPE; k++) for (let j = 0; j < S; j++) { repos(k, j, a); a.toArray(p, (k * S + j) * 3); a.toArray(o, (k * S + j) * 3); } this.pret = true; }
    else {
      // le monde reste fixe : les points reculent quand le corps avance ou tourne
      const dy = yaw - this.ancYaw, cs = Math.cos(-dy), sn = Math.sin(-dy), cy = Math.cos(-yaw), sy = Math.sin(-yaw), f = Math.min(1, (14 * dt) / (dep || 1)), X = (this.anc.x - pos.x) * f, Z = (this.anc.z - pos.z) * f, tx = X * cy + Z * sy, tz = -X * sy + Z * cy, ty = (this.anc.y - pos.y) * f;       // au-delà de 14 m/s, la cape claque au lieu de se raidir
      for (const l of [p, o]) for (let i = 0; i < l.length; i += 3) { const x = l[i], z = l[i + 2]; l[i] = x * cs + z * sn + tx; l[i + 1] += ty; l[i + 2] = -x * sn + z * cs + tz; }
    }
    const n = Math.max(1, Math.min(3, Math.round(dt * 60))), h = Math.min(dt, 0.05) / n, cw = Math.cos(yaw), sw = Math.sin(yaw), g = 0.55 + 0.45 * Math.sin(this.t * 1.7) * Math.sin(this.t * 0.9 + 1), wx = (vent.x * cw - vent.y * sw) * vent.z * 7 * g, wz = (vent.x * sw + vent.y * cw) * vent.z * 7 * g;
    for (let s = 0; s < n; s++) {
      for (let k = 0; k < N_CAPE; k++) for (let j = 0; j < S; j++) {
        const i = (k * S + j) * 3; if (j === 0) { repos(k, 0, a); a.toArray(p, i); a.toArray(o, i); continue; }
        const bat = Math.min(1.6, dep / (dt || 1) * 0.1), fx = wx + Math.sin(this.t * 3.1 + j * 1.3 + k * 2) * 0.7 * (0.3 + vent.z) + Math.sin(this.t * 13 - j * 1.4 + k * 0.5) * 5 * bat, am = 0.978;
        const vx = (p[i] - o[i]) * am, vy = (p[i + 1] - o[i + 1]) * (p[i + 1] > o[i + 1] ? 0.86 : am), vz = (p[i + 2] - o[i + 2]) * am; o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
        p[i] += clamp(vx, -0.2, 0.2) + fx * h * h; p[i + 1] += clamp(vy, -0.2, 0.2) + (Math.sin(this.t * 17 - j * 1.7 + k * 0.7) * 9 * bat - 11) * h * h; p[i + 2] += clamp(vz, -0.2, 0.2) + (wz - 0.6) * h * h;
      }
      for (let it = 0; it < 3; it++) {
        for (let k = 0; k < N_CAPE; k++) for (let j = 1; j < S; j++) {
          const i = (k * S + j) * 3, q = i - 3, L = CAPE.y[j - 1] - CAPE.y[j]; let X = p[i] - p[q], Yy = p[i + 1] - p[q + 1], Z = p[i + 2] - p[q + 2]; const l = Math.hypot(X, Yy, Z) || 1, f = (l - L) / l, m = j === 1 ? 1 : 0.5; X *= f; Yy *= f; Z *= f;
          p[i] -= X * m; p[i + 1] -= Yy * m; p[i + 2] -= Z * m; if (j > 1) { p[q] += X * 0.5; p[q + 1] += Yy * 0.5; p[q + 2] += Z * 0.5; }
        }
        for (let j = 1; j < S; j++) for (let k = 0; k < N_CAPE - 1; k++) {   // la largeur se tient
          const i = (k * S + j) * 3, q = ((k + 1) * S + j) * 3, L = 0.17 * (1 + j * 0.13); const X = p[q] - p[i], Yy = p[q + 1] - p[i + 1], Z = p[q + 2] - p[i + 2], l = Math.hypot(X, Yy, Z) || 1, f = (0.5 * (l - L)) / l; p[i] += X * f; p[i + 1] += Yy * f; p[i + 2] += Z * f; p[q] -= X * f; p[q + 1] -= Yy * f; p[q + 2] -= Z * f;
        }
        for (let k = 0; k < N_CAPE; k++) for (let j = 1; j < S; j++) {
          const i = (k * S + j) * 3; this.hors(i, os.s3, os.pel, 0.19 + h_.dos); if (!siege || j > 2) for (const [t, g_, f] of os.j) { this.hors(i, t, g_, 0.135); this.hors(i, g_, f, 0.115); } if (h_.jupe && it === 2 && j > 1) this.surJupe(i, h_.jupe, os.pel); p[i + 1] = Math.max(0.03, Math.min(p[i + 1], p[k * S * 3 + 1] - 0.09 * j));   // ni sous le sol, ni plus haut que les épaules
        }
      }
    }
    for (let k = 0; k < N_CAPE; k++) for (let j = 0; j < N_CAPE_SEG; j++) {
      const i = (k * S + j) * 3; a.fromArray(p, i); b.fromArray(p, i + 3).sub(a).normalize();
      const ox = CAPE.x[k] * (1 + j * 0.13), nx = CAPE.x[k] * (1 + (j + 1) * 0.13); u.set(nx - ox, CAPE.y[j + 1] - CAPE.y[j], CAPE.z[j + 1] - CAPE.z[j]).normalize().applyQuaternion(RP); A.setFromUnitVectors(u, b); R.copy(A).multiply(RP);
      ecrit(out, N_OS + 2 + N_JUPE * N_JUPE_SEG + k * N_CAPE_SEG + j, R, a, ox, CAPE.y[j], CAPE.z[j] - h_.dos);
    }
  }
  /** la cape glisse par-dessus la jupe */
  private surJupe(i: number, plus: number[], pel: number) {
    const { p, an } = this, X = p[i] - an.wp[pel * 3], Z = p[i + 2] - an.wp[pel * 3 + 2], r = Math.hypot(X, Z); if (r < 1e-3 || Z > 0.05) return;
    const R = this.rayon(X, Z, p[i + 1], plus) + 0.055; if (r < R) { p[i] += X * (R / r - 1); p[i + 2] += Z * (R / r - 1); }
  }
  /** arme portée au côté : la lame se couche sur l'étoffe au lieu de la traverser. m : arme dans le repère du corps, lame vers +y, longue de `long` */
  ecarte(m: THREE.Matrix4, long: number, plus: number[]) {
    const e = m.elements, o = this.os.pel * 3, wp = this.an.wp; u.set(e[4], e[5], e[6]); let th = 0; w.set(0, 0, 0);
    for (let s = 0.15; s <= 1.01; s += 0.17) { const l = s * long, X = e[12] + u.x * l - wp[o], Z = e[14] + u.z * l - wp[o + 2], r = Math.hypot(X, Z) || 1, t = (this.rayon(X, Z, e[13] + u.y * l, plus) + 0.025 - r) / (l + 0.12); if (t > th) { th = t; w.set(X / r, 0, Z / r); } }
    this.penche += (Math.min(0.9, th) - this.penche) * 0.4; if (th > 0) this.dehors.copy(w); if (this.penche < 0.005) return;
    const k = this.penche * 0.12; A.setFromUnitVectors(u, w.copy(u).addScaledVector(this.dehors, this.penche).normalize()); a.set(e[12] + this.dehors.x * k, e[13], e[14] + this.dehors.z * k); m.setPosition(0, 0, 0).premultiply(ROT.makeRotationFromQuaternion(A)).setPosition(a);
  }
  private penche = 0; private dehors = new THREE.Vector3();
  /** distance de l'axe du bassin à l'étoffe de la jupe, dans la direction et à la hauteur données ; 0 sous l'ourlet */
  rayon(X: number, Z: number, y: number, plus: number[]) {
    const { J, an } = this, pel = this.os.pel;
    const az = ((Math.atan2(X, Z) / (Math.PI / 4)) + 8) % 8, k0 = az | 0, f = az - k0; let R = 0;
    for (const [k, w] of [[k0 % 8, 1 - f], [(k0 + 1) % 8, f]]) { let q = 0; const o = k * 12; while (q < 2 && y < J[o + q * 3 + 4]) q++; const g = o + q * 3, t = clamp((J[g + 1] - y) / (J[g + 1] - J[g + 4] || 1), 0, 1), jx = J[g] + (J[g + 3] - J[g]) * t - an.wp[pel * 3], jz = J[g + 2] + (J[g + 5] - J[g + 2]) * t - an.wp[pel * 3 + 2]; if (y < J[o + 10] - 0.05) return 0; R += (Math.hypot(jx, jz) + Math.max(plus[q], plus[q + 1])) * w; }
    return R;
  }
  /** pousse un point de cape hors d'une capsule, vers l'arrière si besoin */
  private hors(i: number, m: number, n: number, ray: number) {
    const { p } = this, wp = this.an.wp, ax = wp[m * 3], ay = wp[m * 3 + 1], az = wp[m * 3 + 2], bx = wp[n * 3] - ax, by = wp[n * 3 + 1] - ay, bz = wp[n * 3 + 2] - az, t = clamp(((p[i] - ax) * bx + (p[i + 1] - ay) * by + (p[i + 2] - az) * bz) / (bx * bx + by * by + bz * bz + 1e-6), 0, 1);
    let X = p[i] - ax - bx * t, Yy = p[i + 1] - ay - by * t, Z = p[i + 2] - az - bz * t; if (Z > -0.02) Z = -0.02 - Z * 0.3; const l = Math.hypot(X, Yy, Z); if (l >= ray || l < 1e-5) return; const f = ray / l; X *= f; Yy *= f; Z *= f; p[i] = ax + bx * t + X; p[i + 1] = ay + by * t + Yy; p[i + 2] = az + bz * t + Z;
  }
}
