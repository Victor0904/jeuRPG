// Animation des créatures à squelette propre (bêtes, dragons, montures) : allures mélangées et calées sur la vitesse, un geste par-dessus, fondus par pose figée.
import * as THREE from 'three';
import { mele, mele3, type Bibliotheque, type Clip, type Rig } from './rig';
import { angle, frisson, type Conduite } from './anime';
import type { AnimTag } from '../../sim/types';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), lisse = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const BOUCLES = new Set(['etourdi', 'incante', 'canalise', 'souffle_canal']), EN_VOL = new Set(['vol', 'plane', 'pique']), impacts = new WeakMap<Clip, number>();

export class AnimeBete {
  q: Float32Array; t: Float32Array; s: Float32Array; m: Float32Array;       // pose locale, puis matrices 3 × 4 dans le repère du modèle
  private q2: Float32Array; private t2: Float32Array; private s2: Float32Array; private qf: Float32Array; private tf: Float32Array; private sf: Float32Array; private kF = 0; private dF = 0.2;
  private allures: { clip: Clip; v: number }[]; private phase = Math.random(); private temps = Math.random() * 5; private vit = 0; private etat = ''; private tEtat = 0;
  private g: Clip | null = null; private gT = 0; private gDur = 1; private gBoucle = false; private gK = 0; private gI = 0; wA = 0; private fige = 0; private yawP = 0; virage = 0;
  constructor(public rig: Rig, private bib: Bibliotheque, private carte: Partial<Record<string, string>>, allures: Record<string, number>) {
    const n = rig.noms.length; this.q = rig.rq.slice(); this.t = rig.rt.slice(); this.s = rig.rs.slice(); this.m = new Float32Array(n * 12); this.q2 = rig.rq.slice(); this.t2 = rig.rt.slice(); this.s2 = rig.rs.slice(); this.qf = rig.rq.slice(); this.tf = rig.rt.slice(); this.sf = rig.rs.slice();
    this.allures = Object.entries(allures).filter(([k]) => !EN_VOL.has(k)).map(([k, v]) => ({ clip: this.c(k)!, v })).filter((x) => x.clip && x.v > 0).sort((a, b) => a.v - b.v);
  }
  private c(k: string): Clip | null { const n = this.carte[k]; return (n && this.bib.clip(n)) || null; }
  /** k : moment voulu de l'impact (part de la durée) ; sans lui, le clip se déroule à vitesse constante */
  joue(tag: AnimTag, dur: number, avance = 0, k = 0) {
    const c = this.c(tag); if (!c) return; if (this.wA > 0.02 || this.etat) this.gel(0.12);
    this.g = c; this.gBoucle = BOUCLES.has(tag); this.gDur = this.gBoucle || k ? dur : clamp(dur, c.dur * 0.45, Math.max(c.dur * 1.7, dur * 0.8)); this.gT = avance; this.gK = k; this.gI = k ? this.impact(c) : 0;
  }
  /** instant du clip où une griffe, la gueule ou la queue va le plus vite */
  private impact(c: Clip): number {
    let i = impacts.get(c); if (i !== undefined) return i; const { m } = this, n = m.length, av = new Float32Array(n); let mx = -1; i = c.dur * 0.5;
    for (let f = Math.floor(c.n * 0.2); f < c.n * 0.85; f++) { c.lire(f / c.ips, false, this.q2, this.t2, this.s2); this.monde(this.q2, this.t2, this.s2); let v = 0; for (let o = 0; o < n; o += 12) v = Math.max(v, (m[o + 9] - av[o + 9]) ** 2 + (m[o + 10] - av[o + 10]) ** 2 + (m[o + 11] - av[o + 11]) ** 2); av.set(m); if (mx < 0) mx = 0; else if (v > mx) { mx = v; i = f / c.ips; } }
    impacts.set(c, i); return i;
  }
  arrete() { if (this.g) { this.gel(0.2); this.g = null; } }
  gele(s: number) { this.fige = Math.max(this.fige, s); }
  /** garde la pose courante et fond vers la suivante en d secondes */
  private gel(d: number) { this.qf.set(this.q); this.tf.set(this.t); this.sf.set(this.s); this.kF = 1; this.dF = d; }
  private change(e: string, d: number) { if (e === this.etat) return; if (this.etat) this.gel(d); this.etat = e; this.tEtat = 0; }

  update(dt: number, e: Conduite, clip?: string) {
    if (this.fige > 0) { this.fige -= dt; dt *= 0.06; }
    this.temps += dt; this.tEtat += dt; const { q, t, s } = this, v = Math.hypot(e.vx, e.vz) / e.echelle; this.vit += (v - this.vit) * Math.min(1, dt * 10); const vit = this.vit, A = this.allures;
    const dy = angle(e.yaw - this.yawP) / Math.max(dt, 1e-3); this.yawP = e.yaw; this.virage += (clamp(-dy * 0.9, -1, 1) - this.virage) * Math.min(1, dt * 3.5);
    if (e.mort) { this.g = null; this.change('mort', 0.12); this.c('mort')?.lire(this.tEtat, false, q, t, s); }
    else if (this.g) {                                        // geste plein corps : une bête n'attaque pas en courant du haut du buste
      this.gT += dt; const c = this.g, u = this.gT / this.gDur; c.lire(this.gBoucle ? this.gT : !this.gK ? Math.min(u, 0.999) * c.dur : u < this.gK ? this.gI * (u / this.gK) : Math.min(c.dur * 0.999, this.gI + (c.dur - this.gI) * (u - this.gK) / (1.001 - this.gK)), this.gBoucle, q, t, s); this.wA = 1; this.etat = 'geste'; if (u >= 1) { this.g = null; this.gel(0.18); this.etat = ''; }
    } else {
      this.wA = 0;
      if (clip && this.c(clip)) { this.change(clip, 0.4); this.c(clip)!.lire(this.temps, true, q, t, s); const g = this.c(this.virage > 0 ? 'virage_g' : 'virage_d'), k = Math.abs(this.virage) * 0.8; if (g && k > 0.04 && clip !== 'pique') { g.lire(this.temps, true, this.q2, this.t2, this.s2); mele(q, this.q2, k); mele3(t, this.t2, k); mele3(s, this.s2, k); } }
      else if (vit > 0.25 && A.length) {
        this.change('allure', 0.2); let i = 0; while (i < A.length - 2 && vit > A[i + 1].v) i++; const a = A[i], b = A[Math.min(i + 1, A.length - 1)], k = a === b ? 0 : lisse((vit - a.v * 1.15) / Math.max(0.1, b.v * 0.85 - a.v * 1.15));
        const foulee = a.clip.dur * a.v * (1 - k) + b.clip.dur * b.v * k; this.phase = (this.phase + dt * Math.min(vit / foulee, 3.4)) % 1;
        if (k < 1) a.clip.lire(this.phase * a.clip.dur, true, q, t, s); if (k > 0) { if (k >= 1) b.clip.lire(this.phase * b.clip.dur, true, q, t, s); else { b.clip.lire(this.phase * b.clip.dur, true, this.q2, this.t2, this.s2); mele(q, this.q2, k); mele3(t, this.t2, k); mele3(s, this.s2, k); } }
      } else { const n = e.attente ? 'apparait' : 'repos'; this.change(n, 0.25); this.c(n)?.lire(e.attente ? frisson(this.temps) : this.temps, true, q, t, s); }
    }
    if (this.kF > 0) { this.kF -= dt / this.dF; if (this.kF > 0) { const k = lisse(this.kF); mele(q, this.qf, k); mele3(t, this.tf, k); mele3(s, this.sf, k); } }
    this.monde(q, t, s);
  }
  private monde(q: Float32Array, t: Float32Array, s: Float32Array) {
    const { m } = this, par = this.rig.parent;
    for (let i = 0, a = 0, b = 0, o = 0; i < par.length; i++, a += 4, b += 3, o += 12) {
      const x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], x2 = x + x, y2 = y + y, z2 = z + z, sx = s[b], sy = s[b + 1], sz = s[b + 2], p = par[i] * 12;
      const l0 = (1 - (y * y2 + z * z2)) * sx, l1 = (x * y2 + w * z2) * sx, l2 = (x * z2 - w * y2) * sx, l3 = (x * y2 - w * z2) * sy, l4 = (1 - (x * x2 + z * z2)) * sy, l5 = (y * z2 + w * x2) * sy, l6 = (x * z2 + w * y2) * sz, l7 = (y * z2 - w * x2) * sz, l8 = (1 - (x * x2 + y * y2)) * sz, tx = t[b], ty = t[b + 1], tz = t[b + 2];
      if (p < 0) { m[o] = l0; m[o + 1] = l1; m[o + 2] = l2; m[o + 3] = l3; m[o + 4] = l4; m[o + 5] = l5; m[o + 6] = l6; m[o + 7] = l7; m[o + 8] = l8; m[o + 9] = tx; m[o + 10] = ty; m[o + 11] = tz; continue; }
      for (let r = 0; r < 3; r++) { const A = m[p + r], B = m[p + 3 + r], C = m[p + 6 + r]; m[o + r] = A * l0 + B * l1 + C * l2; m[o + 3 + r] = A * l3 + B * l4 + C * l5; m[o + 6 + r] = A * l6 + B * l7 + C * l8; m[o + 9 + r] = A * tx + B * ty + C * tz + m[p + 9 + r]; }
    }
  }
  palette(out: Float32Array) {
    const { m, rig: { joints, inv } } = this;
    for (let j = 0; j < joints.length; j++) { const i = joints[j] * 12, k = j * 16; for (let c = 0; c < 4; c++) { const e = k + c * 4, a = inv[e], b = inv[e + 1], d = inv[e + 2], w = c === 3 ? 1 : 0; for (let r = 0; r < 3; r++) out[e + r] = m[i + r] * a + m[i + 3 + r] * b + m[i + 6 + r] * d + m[i + 9 + r] * w; out[e + 3] = w; } }
  }
  /** matrice d'un os, repère du modèle */
  matrice(i: number, out: THREE.Matrix4) { const m = this.m, o = i * 12; return out.set(m[o], m[o + 3], m[o + 6], m[o + 9], m[o + 1], m[o + 4], m[o + 7], m[o + 10], m[o + 2], m[o + 5], m[o + 8], m[o + 11], 0, 0, 0, 1); }
}
