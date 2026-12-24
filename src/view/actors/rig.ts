// Squelettes et clips en tableaux plats : aucune allocation pendant l'animation, un seul bibliothécaire de clips pour tous les corps « ual ».
import * as THREE from 'three';

/** Nœuds rangés parents d'abord. Les articulations de la peau (joints) pointent vers ces nœuds. */
export class Rig {
  noms: string[] = []; parent: Int16Array; rt: Float32Array; rq: Float32Array; rs: Float32Array;
  joints: Int16Array; inv: Float32Array;                // inverse de la pose de repos, 16 par articulation
  idx = new Map<string, number>(); wq: Float32Array; wp: Float32Array;   // pose de repos dans le repère du modèle
  constructor(noeuds: { nom: string; parent: number; t: ArrayLike<number>; q: ArrayLike<number>; s: ArrayLike<number> }[], joints: number[], inv: ArrayLike<number>) {
    const n = noeuds.length;
    this.parent = Int16Array.from(noeuds, (x) => x.parent);
    this.rt = new Float32Array(n * 3); this.rq = new Float32Array(n * 4); this.rs = new Float32Array(n * 3); this.wq = new Float32Array(n * 4); this.wp = new Float32Array(n * 3);
    noeuds.forEach((x, i) => { this.noms.push(x.nom); this.idx.set(x.nom, i); this.rt.set(x.t, i * 3); this.rq.set(x.q, i * 4); this.rs.set(x.s, i * 3); });
    this.joints = Int16Array.from(joints); this.inv = Float32Array.from(inv);
    cinematique(this, this.rq, this.rt, this.wq, this.wp);
  }
  /** depuis une scène glTF : le squelette du premier maillage à peau, ou tous les nœuds si aucun (fichier d'animations) */
  static deScene(scene: THREE.Object3D): Rig {
    let peau: THREE.Skeleton | null = null;
    scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) peau ??= (o as THREE.SkinnedMesh).skeleton; });
    const garde = new Set<THREE.Object3D>(), sk = peau as THREE.Skeleton | null;
    if (sk) for (const b of sk.bones) for (let o: THREE.Object3D | null = b; o; o = o === scene ? null : o.parent) garde.add(o);
    const liste: THREE.Object3D[] = []; scene.traverse((o) => { if (!sk || garde.has(o)) liste.push(o); });
    const nn = liste.map((o) => ({ nom: o.name, parent: o.parent ? liste.indexOf(o.parent) : -1, t: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray() }));
    const inv = new Float32Array((sk?.bones.length ?? 0) * 16); sk?.boneInverses.forEach((m, i) => m.toArray(inv, i * 16));
    return new Rig(nn, sk ? sk.bones.map((b) => liste.indexOf(b)) : [], inv);
  }
  os(nom: string): number { return this.idx.get(nom) ?? -1; }
}

/** cinématique directe sans échelle : rotations et positions dans le repère du modèle */
export function cinematique(r: Rig, q: Float32Array, t: Float32Array, wq: Float32Array, wp: Float32Array) {
  const par = r.parent, n = par.length;
  for (let i = 0, a = 0, b = 0; i < n; i++, a += 4, b += 3) {
    const p = par[i], x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], tx = t[b], ty = t[b + 1], tz = t[b + 2];
    if (p < 0) { wq[a] = x; wq[a + 1] = y; wq[a + 2] = z; wq[a + 3] = w; wp[b] = tx; wp[b + 1] = ty; wp[b + 2] = tz; continue; }
    const pa = p * 4, pb = p * 3, X = wq[pa], Y = wq[pa + 1], Z = wq[pa + 2], W = wq[pa + 3];
    wq[a] = W * x + X * w + Y * z - Z * y; wq[a + 1] = W * y - X * z + Y * w + Z * x; wq[a + 2] = W * z + X * y - Y * x + Z * w; wq[a + 3] = W * w - X * x - Y * y - Z * z;
    const cx = 2 * (Y * tz - Z * ty), cy = 2 * (Z * tx - X * tz), cz = 2 * (X * ty - Y * tx);
    wp[b] = wp[pb] + tx + W * cx + Y * cz - Z * cy; wp[b + 1] = wp[pb + 1] + ty + W * cy + Z * cx - X * cz; wp[b + 2] = wp[pb + 2] + tz + W * cz + X * cy - Y * cx;
  }
}

/** pose échantillonnée à cadence fixe : q pour tous les nœuds, t et s seulement pour les nœuds qui bougent */
export class Clip {
  constructor(public nom: string, public dur: number, public n: number, public ips: number, public q: Float32Array, public nt: Int16Array, public t: Float32Array, public ns: Int16Array, public s: Float32Array) {}
  /** écrit la pose au temps `temps` (s). oq, ot : tableaux complets du rig ; os facultatif (rigs avec échelle) */
  lire(temps: number, boucle: boolean, oq: Float32Array, ot: Float32Array, os?: Float32Array) {
    let u = boucle ? temps % this.dur : temps; if (u < 0) u = boucle ? u + this.dur : 0;
    const der = this.n - 1, f = Math.min(der, u * this.ips), a = f | 0, b = a < der ? a + 1 : a, k = f - a, m = oq.length, q = this.q, A = a * m, B = b * m;
    for (let i = 0; i < m; i += 4) {
      const x = q[A + i], y = q[A + i + 1], z = q[A + i + 2], w = q[A + i + 3]; let X = q[B + i], Y = q[B + i + 1], Z = q[B + i + 2], W = q[B + i + 3];
      if (x * X + y * Y + z * Z + w * W < 0) { X = -X; Y = -Y; Z = -Z; W = -W; }
      const nx = x + (X - x) * k, ny = y + (Y - y) * k, nz = z + (Z - z) * k, nw = w + (W - w) * k, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
      oq[i] = nx * l; oq[i + 1] = ny * l; oq[i + 2] = nz * l; oq[i + 3] = nw * l;
    }
    lit3(this.nt, this.t, a, b, k, ot); if (os) lit3(this.ns, this.s, a, b, k, os);
  }
}
function lit3(noeuds: Int16Array, v: Float32Array, a: number, b: number, k: number, out: Float32Array) {
  const m = noeuds.length, A = a * m * 3, B = b * m * 3;
  for (let j = 0; j < m; j++) { const o = noeuds[j] * 3, i = j * 3; for (let c = 0; c < 3; c++) out[o + c] = v[A + i + c] + (v[B + i + c] - v[A + i + c]) * k; }
}

const IPS = 30, Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion();
/** Échantillonne un clip three sur un rig. Avec `src` (rig d'origine), adapte les rotations à l'autre pose de repos et la hauteur du bassin aux jambes. */
export function convertir(c: THREE.AnimationClip, rig: Rig, src?: Rig): Clip {
  const N = rig.noms.length, n = Math.max(2, Math.round(c.duration * IPS) + 1), ips = (n - 1) / c.duration;
  const q = new Float32Array(n * N * 4), nt: number[] = [], ns: number[] = []; let pt: { i: number; v: Float32Array }[] = [], ps: { i: number; v: Float32Array }[] = [];
  for (let f = 0; f < n; f++) q.set(rig.rq, f * N * 4);
  for (const tr of c.tracks) {
    const p = tr.name.lastIndexOf('.'), i = rig.os(tr.name.slice(0, p)), quoi = tr.name.slice(p + 1); if (i < 0) continue;
    const it = (tr as any).createInterpolant() as THREE.Interpolant, k = quoi === 'quaternion' ? 4 : 3, v = new Float32Array(n * k);
    for (let f = 0; f < n; f++) v.set(it.evaluate(Math.min(c.duration, f / ips)) as any, f * k);
    if (k === 4) for (let f = 0; f < n; f++) { q.set(v.subarray(f * 4, f * 4 + 4), (f * N + i) * 4); }
    else { const base = quoi === 'position' ? rig.rt : rig.rs; let bouge = false; for (let f = 0; f < n * 3 && !bouge; f++) bouge = Math.abs(v[f] - base[i * 3 + f % 3]) > 1e-4; if (bouge) (quoi === 'position' ? pt : ps).push({ i, v }); }
  }
  if (src) {
    // rotation monde voulue = rotation source × (repos source)⁻¹ × repos cible, ramenée dans le repère du parent cible
    const jambe = (r: Rig) => r.wp[r.os('thigh_l') * 3 + 1], ratio = jambe(rig) / jambe(src), ib = rig.os('pelvis'), sb = src.os('pelvis');
    const pre = new Float32Array(N * 4), post = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const s = src.os(rig.noms[i]); pre[i * 4 + 3] = post[i * 4 + 3] = 1; if (s < 0) continue;
      const p = rig.parent[i], sp = src.parent[s];
      if (p >= 0 && sp >= 0) Q.fromArray(rig.wq, p * 4).invert().multiply(Q2.fromArray(src.wq, sp * 4)).toArray(pre, i * 4);
      Q.fromArray(src.wq, s * 4).invert().multiply(Q2.fromArray(rig.wq, i * 4)).toArray(post, i * 4);
    }
    const anime = new Set(c.tracks.filter((t) => t.name.endsWith('.quaternion')).map((t) => rig.os(t.name.slice(0, -11))));
    for (let f = 0; f < n; f++) for (let i = 0; i < N; i++) if (anime.has(i)) { const o = (f * N + i) * 4; Q.fromArray(pre, i * 4).multiply(Q2.fromArray(q, o)).multiply(Q3.fromArray(post, i * 4)).toArray(q, o); }
    // bassin à l'échelle des jambes, puis correction image par image : le pied le plus bas reste à la hauteur prévue
    const b = pt.find((p) => p.i === ib), v = b?.v ?? new Float32Array(n * 3), rp = [0, 1, 2].map((k) => rig.rt[ib * 3 + k]), sr = [0, 1, 2].map((k) => src.rt[sb * 3 + k]);
    for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) v[f * 3 + k] = rp[k] + ((b ? v[f * 3 + k] : sr[k]) - sr[k]) * ratio;
    const sc = convertir(c, src), wq = new Float32Array(N * 4), wp = new Float32Array(N * 3), swq = new Float32Array(src.noms.length * 4), swp = new Float32Array(src.noms.length * 3), t = rig.rt.slice(), st = src.rt.slice();
    const bas = (r: Rig, w: Float32Array) => { let m = 1e9; for (const o of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) { const i = r.os(o); m = Math.min(m, w[i * 3 + 1] - r.wp[i * 3 + 1]); } return m; };
    const iq = new THREE.Quaternion().fromArray(rig.wq, rig.parent[ib] * 4).invert(), d = new THREE.Vector3();
    for (let f = 0; f < n; f++) {
      const qf = q.subarray(f * N * 4, (f + 1) * N * 4); t.set(v.subarray(f * 3, f * 3 + 3), ib * 3); cinematique(rig, qf, t, wq, wp);
      const m = src.noms.length; if (sc.nt.length) for (let j = 0; j < sc.nt.length; j++) st.set(sc.t.subarray((f * sc.nt.length + j) * 3, (f * sc.nt.length + j) * 3 + 3), sc.nt[j] * 3);
      cinematique(src, sc.q.subarray(f * m * 4, (f + 1) * m * 4), st, swq, swp);
      d.set(0, bas(src, swp) * ratio - bas(rig, wp), 0).applyQuaternion(iq); v[f * 3] += d.x; v[f * 3 + 1] += d.y; v[f * 3 + 2] += d.z;
    }
    pt = [{ i: ib, v }]; ps = [];
  }
  const range = (l: typeof pt, no: number[]) => { const o = new Float32Array(n * l.length * 3); l.forEach((p, j) => { no.push(p.i); for (let f = 0; f < n; f++) o.set(p.v.subarray(f * 3, f * 3 + 3), (f * l.length + j) * 3); }); return o; };
  const t = range(pt, nt), s = range(ps, ns);
  return new Clip(c.name, c.duration, n, ips, q, Int16Array.from(nt), t, Int16Array.from(ns), s);
}

export type Tache = (f: () => void) => Promise<void>;
/** Tous les clips d'un corps, adaptés à la demande puis gardés. maison : clips livrés dans le modèle, déjà posés sur ce squelette ; ils passent avant les communs. */
export class Bibliotheque {
  private faits = new Map<string, Clip | null>();
  constructor(public rig: Rig, private bruts: Map<string, THREE.AnimationClip>, private src?: Rig, private maison?: Map<string, THREE.AnimationClip>) {}
  clip(nom: string): Clip | null {
    let c = this.faits.get(nom);
    if (c === undefined) { const m = this.maison?.get(nom), b = m ?? this.bruts.get(nom); c = b ? convertir(b, this.rig, m ? undefined : this.src) : null; this.faits.set(nom, c); }
    return c;
  }
  /** adapte d'avance les clips courants, un par travail de la file commune, pour qu'aucun geste n'accroche la première fois */
  chauffe(noms: Iterable<string>, tache: Tache): Promise<unknown> { return Promise.all([...new Set(noms)].filter((n) => !this.faits.has(n)).map((n) => tache(() => { this.clip(n); }))); }
}

/** mélange b dans a : a = lerp(a, b, k × masque) sur les quaternions */
export function mele(a: Float32Array, b: Float32Array, k: number, masque?: Float32Array) {
  for (let i = 0, j = 0; i < a.length; i += 4, j++) {
    const m = masque ? k * masque[j] : k; if (m <= 0) continue;
    const x = a[i], y = a[i + 1], z = a[i + 2], w = a[i + 3]; let X = b[i], Y = b[i + 1], Z = b[i + 2], W = b[i + 3];
    if (x * X + y * Y + z * Z + w * W < 0) { X = -X; Y = -Y; Z = -Z; W = -W; }
    const nx = x + (X - x) * m, ny = y + (Y - y) * m, nz = z + (Z - z) * m, nw = w + (W - w) * m, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    a[i] = nx * l; a[i + 1] = ny * l; a[i + 2] = nz * l; a[i + 3] = nw * l;
  }
}
export function mele3(a: Float32Array, b: Float32Array, k: number) { for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k; }
