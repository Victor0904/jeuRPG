// Animation d'un humanoïde : allure calée sur la vitesse, couche haut du corps, fondus, regard, inclinaison, appui des pieds. Zéro allocation par image.
import * as THREE from 'three';
import { Bibliotheque, Clip, mele, mele3, type Rig } from './rig';
import { ALLURES, GARDE, GESTES, type Geste, type Style } from './gestes';
import type { Actor, AnimTag } from '../../sim/types';

const PI = Math.PI, TAU = PI * 2, clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const angle = (a: number) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
const lisse = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/** squelette sans objets Bone : la palette est écrite directement */
export class Squelette extends THREE.Skeleton {
  declare frame: number;
  constructor(public nb: number) {
    super([], []); const c = Math.ceil(Math.sqrt(nb * 4) / 4) * 4; this.boneMatrices = new Float32Array(c * c * 4);
    for (let i = 0; i < nb; i++) for (const k of [0, 5, 10, 15]) this.boneMatrices[i * 16 + k] = 1;
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, c, c, THREE.RGBAFormat, THREE.FloatType); this.boneTexture.needsUpdate = true;
  }
  override update() {}
  envoie() { this.boneTexture!.needsUpdate = true; }
}

export interface Conduite {                            // ce que l'animation a besoin de savoir, rempli par le corps
  vx: number; vz: number; yaw: number; auSol: boolean; vy: number; combat: boolean; bloque: boolean; mode: 'pied' | 'nage' | 'cheval' | 'dragon'; montureV: number; pique: boolean; mort: boolean; incante: AnimTag | null; echelle: number;
  regardYaw: number; regardPitch: number; regard: boolean;   // direction de la cible, repère du corps
  sol: ((x: number, z: number) => number) | null;            // hauteur du sol relative aux pieds, repère du corps ; null = plat
  tas: boolean;                                              // os en tas, avant de se relever
  attente?: string;                                          // clip d'entrée dont le boss tient la première pose, à peine animée, tant que le combat n'a pas commencé
}
/** aller et retour lent sur le premier quart de seconde d'un clip */
export const frisson = (t: number) => 0.12 * (1 + Math.sin(t * 1.5));
export const conduite = (): Conduite => ({ vx: 0, vz: 0, yaw: 0, auSol: true, vy: 0, combat: false, bloque: false, mode: 'pied', montureV: 0, pique: false, mort: false, incante: null, echelle: 1, regardYaw: 0, regardPitch: 0, regard: false, sol: null, tas: false });

export const etourdi = (a: Actor, now: number) => { if (a.rompuUntil > now) return true; for (const s of a.statuses) if (s.def.stun || s.def.fear) return true; return false; };
/** état de l'acteur → conduite. Le système ajoute ce qui demande la scène : regard, sol sous les pieds, monture. */
export function conduit(c: Conduite, a: Actor, now: number, echelle: number) {
  c.vx = a.vel.x; c.vz = a.vel.z; c.vy = a.vel.y; c.auSol = a.onGround; c.combat = a.combatUntil > now || !!a.cast; c.bloque = a.blocking; c.echelle = echelle; c.mort = a.dead || (a.anim.tag === 'mort' && now < a.anim.at + a.anim.dur);
  c.mode = a.loco === 'nage' ? 'nage' : a.loco === 'cheval' ? 'cheval' : a.loco === 'dragon_sol' || a.loco === 'dragon_vol' ? 'dragon' : 'pied'; c.montureV = Math.hypot(a.vel.x, a.vel.z); c.pique = a.pitch < -0.35;
}
/** rejoue le geste de la simulation quand son numéro change, et coupe celui qui n'a plus lieu d'être */
export class Gestuelle {
  private seq = -1; private incantait = false; private sonne = false; private coupA = -1; private coupDans = 0; private arme = ''; private armeFin = 0;
  /** un coup annoncé au sol frappera dans `dans` secondes : le geste lancé au même instant tombera pile à ce moment */
  annonce(at: number, dans: number) { if (at - this.coupA > 0.02) { this.coupA = at; this.coupDans = dans; } }
  /** entree : joue l'arrivée du boss, d'une durée de `dur` */
  suit(an: { joue(t: AnimTag, d: number, av: number, k?: number): void; arrete(): void }, a: Actor, now: number, entree?: (dur: number, avance: number) => void) {
    const g = a.anim;
    if (g.seq !== this.seq) {
      const av = Math.max(0, now - g.at), pile = Math.abs(g.at - this.coupA) < 0.03 && this.coupDans < g.dur * 1.05, suite = g.tag === this.arme && Math.abs(g.at - this.armeFin) < 0.1;
      if (g.tag === 'apparait' && g.dur > 2 && entree) { if (av < g.dur) entree(g.dur, av); }
      else if (g.tag !== 'mort' && !(g.tag === 'bloque' && (a.blocking || g.dur <= 0)) && now - g.at < g.dur) an.joue(g.tag, g.dur, av, suite ? 0.02 : pile ? clamp(this.coupDans / g.dur, 0.2, 1) : undefined);
      this.arme = pile && this.coupDans > g.dur * 0.95 ? g.tag : ''; this.armeFin = g.at + g.dur;                // élan seul : la frappe, relancée à l'impact, reprend où il s'arrête
      this.seq = g.seq; this.incantait = !!a.cast && (g.tag === 'incante' || g.tag === 'canalise'); this.sonne = g.tag === 'etourdi';
    }
    if ((this.incantait && !a.cast) || (this.sonne && !etourdi(a, now))) { an.arrete(); this.incantait = this.sonne = false; }
  }
}

const infos = new WeakMap<Clip, { imp?: number; phase?: number }>();
export class Anime {
  style: Style = 'nu'; readonly N: number;
  q: Float32Array; t: Float32Array; wq: Float32Array; wp: Float32Array;
  phase = Math.random(); vit = 0;                       // phase de foulée, vitesse lissée
  private os: Record<'root' | 'pelvis' | 's1' | 's2' | 's3' | 'cou' | 'tete' | 'thl' | 'cal' | 'fol' | 'bal' | 'thr' | 'car' | 'for' | 'bar' | 'mr' | 'ml', number>;
  private qs: Float32Array; private ts: Float32Array; private kS = 0; private dS = 0.2;      // fondu de la base : pose figée
  private qa: Float32Array; private ta: Float32Array; private qp: Float32Array; private tp: Float32Array; private kP = 0;   // geste en cours, geste précédent figé
  private qo: Float32Array; private to: Float32Array;
  private haut: Float32Array; private bras: Float32Array; private ex: Float32Array; private exA: Uint8Array;
  private etat = ''; private tEtat = 0; private temps = Math.random() * 7;
  private g: Geste | null = null; private gClip: Clip | null = null; private gSuite: Clip | null = null; private gT = 0; private gDur = 1; private gImp = 0.2; private gK = 0.4; private gA = 0; private gB = 1; private gFin = false; wA = 0; wJ = 0; private fige = 0;
  private jambeYaw = 0; private recule = 1; private pench = 0; private roulis = 0; private yawP = 0; private vP = 0; private ry = 0; private rp = 0; private piedL = 0; private piedR = 0; private bassin = 0; private ikK = 0; private tombe = 0;

  /** allures à la taille de ce squelette : un géant couvre plus de terrain par foulée */
  private taille: number; private allures: { clip: string; v: number }[];
  /** carte : clips propres au modèle (clé = geste ou allure) ; vit : vitesses réelles de ces allures quand elles ne sont pas celles du héros */
  constructor(public rig: Rig, private bib: Bibliotheque, private carte: Partial<Record<string, string>> = {}, vit: Partial<Record<string, number>> = {}) {
    const N = this.N = rig.noms.length, f4 = () => rig.rq.slice(), f3 = () => rig.rt.slice(); this.q = f4(); this.t = f3(); this.wq = rig.wq.slice(); this.wp = rig.wp.slice();
    this.qs = f4(); this.ts = f3(); this.qa = f4(); this.ta = f3(); this.qp = f4(); this.tp = f3(); this.qo = f4(); this.to = f3(); this.ex = new Float32Array(N * 4); this.exA = new Uint8Array(N);
    const o = (n: string) => rig.os(n); this.taille = rig.wp[o('thigh_l') * 3 + 1] / 0.97;
    this.allures = ALLURES.map((x, i) => { const k = ['marche', 'course', 'sprint'][i], c = carte[k]; return c && c !== x.clip && vit[k] ? { clip: c, v: vit[k]! / this.taille } : x; });
    this.os = { root: o('root'), pelvis: o('pelvis'), s1: o('spine_01'), s2: o('spine_02'), s3: o('spine_03'), cou: o('neck_01'), tete: o('Head'), thl: o('thigh_l'), cal: o('calf_l'), fol: o('foot_l'), bal: o('ball_l'), thr: o('thigh_r'), car: o('calf_r'), for: o('foot_r'), bar: o('ball_r'), mr: o('hand_r'), ml: o('hand_l') };
    this.haut = new Float32Array(N); this.bras = new Float32Array(N);
    for (let i = 0; i < N; i++) { for (let p = i; p >= 0; p = rig.parent[p]) { if (p === this.os.s1) this.haut[i] = 1; if (rig.noms[p].startsWith('clavicle')) this.bras[i] = 1; } }
  }
  private c(nom: string): Clip | null { return this.bib.clip(this.carte[nom] ?? nom) ?? this.bib.clip(nom); }

  /** instant où la main va le plus vite : l'impact quand la table ne le donne pas */
  private impact(c: Clip, a: number, b: number): number {
    const i = infos.get(c) ?? {}; infos.set(c, i); if (i.imp !== undefined) return i.imp;
    const r = this.rig, N = this.N, wp = new Float32Array(N * 3), wq = new Float32Array(N * 4), t = r.rt.slice(), q = new Float32Array(N * 4), pr = [0, 0, 0, 0, 0, 0]; let mx = 0, best = (a + b) / 2;
    for (let f = Math.ceil(a * c.ips); f <= Math.min(c.n - 1, b * c.ips); f++) {
      c.lire(f / c.ips, false, q, t); fk(r, q, t, wq, wp); let v = 0;
      [this.os.mr, this.os.ml].forEach((o, k) => { v = Math.max(v, Math.hypot(wp[o * 3] - pr[k * 3], wp[o * 3 + 1] - pr[k * 3 + 1], wp[o * 3 + 2] - pr[k * 3 + 2])); for (let j = 0; j < 3; j++) pr[k * 3 + j] = wp[o * 3 + j]; });
      if (f > Math.ceil(a * c.ips) && v > mx) { mx = v; best = f / c.ips; }
    }
    return (i.imp = best);
  }
  /** phase où le pied gauche est le plus en avant : aligne marche, course et sprint */
  private calage(c: Clip): number {
    const i = infos.get(c) ?? {}; infos.set(c, i); if (i.phase !== undefined) return i.phase;
    const r = this.rig, N = this.N, wp = new Float32Array(N * 3), wq = new Float32Array(N * 4), t = r.rt.slice(), q = new Float32Array(N * 4); let mx = -9, best = 0;
    for (let f = 0; f < c.n - 1; f++) { c.lire(f / c.ips, false, q, t); fk(r, q, t, wq, wp); const d = wp[this.os.fol * 3 + 2] - wp[this.os.for * 3 + 2]; if (d > mx) { mx = d; best = f / (c.n - 1); } }
    return (i.phase = best);
  }

  /** lance un geste ; dur = durée voulue par la simulation, avance = temps déjà écoulé, k = moment de l'impact (part de la durée) */
  joue(tag: AnimTag | Geste, dur: number, avance = 0, k = 0.4) {
    const g = typeof tag === 'object' ? tag : this.carte[tag] ? { ...(GESTES[this.style][tag] ?? {}), clip: this.carte[tag]!, imp: undefined, suite: undefined } as Geste : GESTES[this.style][tag]; if (!g) return;
    const c = this.c(g.clip); if (!c) return;
    if (this.wA > 0.02) { this.qp.set(this.qa); this.tp.set(this.ta); this.kP = 1; }
    this.g = g; this.gClip = c; this.gSuite = g.suite ? this.c(g.suite) : null; this.gA = g.a ?? 0; this.gB = Math.min(g.b ?? c.dur, c.dur); this.gImp = g.imp !== undefined && g.imp < this.gB ? g.imp : this.impact(c, this.gA, this.gB); this.gDur = Math.max(0.12, dur); this.gT = avance; this.gK = k; this.gFin = false;
  }
  arrete() { this.gFin = true; }
  get actif() { return this.g; }
  /** clip en cours, et s'il est encore avant son impact */
  geste_() { return this.g && this.wA > 0.5 ? { nom: this.g.clip, avant: this.g.boucle || this.gT / this.gDur < this.gK } : null; }
  /** arrêt sur impact */
  gele(s: number) { this.fige = Math.max(this.fige, s); }

  update(dt: number, e: Conduite) {
    if (this.fige > 0) { this.fige -= dt; dt *= 0.06; }
    this.temps += dt; this.tEtat += dt;
    this.base(dt, e); this.geste(dt, e); this.corrections(dt, e);
    fk(this.rig, this.q, this.t, this.wq, this.wp, this.ex, this.exA);
    if (e.sol && this.ikK > 0.01) this.appuis(dt, e);
    if (e.tas || this.tas > 0.01) this.effondre(dt, e.tas);
  }

  /** les os se détachent et s'entassent là où le corps est tombé */
  private tas = 0;
  private effondre(dt: number, oui: boolean) {
    this.tas += ((oui ? 1 : 0) - this.tas) * Math.min(1, dt * (oui ? 5 : 9)); const k = this.tas, { wp, wq } = this, p = this.os.pelvis * 3, X0 = wp[p], Z0 = wp[p + 2], T = this.taille;
    for (let i = 1; i < this.N; i++) { const j = i * 3, h = (i * 0.618) % 1; wp[j] += (X0 + (wp[j] - X0) * 0.42 - wp[j]) * k; wp[j + 2] += (Z0 + (wp[j + 2] - Z0) * 0.42 - wp[j + 2]) * k; wp[j + 1] += ((0.05 + 0.2 * h * h) * T - wp[j + 1]) * k; A.setFromAxisAngle(Y, (h - 0.5) * 2.6 * k); B.fromArray(wq, i * 4).premultiply(A).toArray(wq, i * 4); }
  }

  // ───────────── couche de base : allures, saut, nage, monture
  private change(n: string, fondu: number) { if (n === this.etat) return; if (this.etat) { this.qs.set(this.q0); this.ts.set(this.t0); this.kS = 1; this.dS = fondu; } this.etat = n; this.tEtat = 0; }
  private q0 = new Float32Array(0); private t0 = new Float32Array(0);
  private base(dt: number, e: Conduite) {
    if (!this.q0.length) { this.q0 = this.q.slice(); this.t0 = this.t.slice(); }
    const { q, t } = this, v = Math.hypot(e.vx, e.vz) / (e.echelle * this.taille); this.vit += (v - this.vit) * Math.min(1, dt * 14); const vit = this.vit; let ik = 1;
    if (e.mort) { this.change('mort', 0.1); this.c('Death01')?.lire(this.tEtat, false, q, t); ik = 0; }
    else if (e.mode === 'cheval' || e.mode === 'dragon') {
      const n = e.mode === 'cheval' ? (e.montureV > 6 ? 'Cheval_Galop' : e.montureV > 0.5 ? 'Cheval_Pas' : 'Cheval_Repos') : e.pique ? 'Dragon_Pique' : e.montureV > 0.5 && !e.auSol ? 'Dragon_Vol' : 'Dragon_Assis';
      this.change(n, 0.3); this.c(n)?.lire(this.temps, true, q, t); ik = 0;
    } else if (e.mode === 'nage') { const n = vit > 0.4 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop'; this.change(n, 0.25); this.c(n)?.lire(this.temps * (n === 'Swim_Fwd_Loop' ? clamp(vit / 2.2, 0.6, 1.8) : 1), true, q, t); ik = 0; }
    else if (!e.auSol) {
      ik = 0; this.tombe = Math.max(this.tombe, -e.vy);
      if (this.etat !== 'saut' && this.etat !== 'chute') this.change(e.vy > 1 ? 'saut' : 'chute', 0.1);
      const s = this.c('Jump_Start'), l = this.c('Jump_Loop');
      if (this.etat === 'saut' && s && this.tEtat + 0.42 < s.dur) s.lire(0.42 + this.tEtat, false, q, t); else l?.lire(this.temps, true, q, t);
    } else {
      if (this.tombe > 0) { if (this.tombe > 5 && this.wA < 0.3) this.joue({ clip: 'Jump_Land', a: 0.05, b: 0.75, imp: 0.2 }, clamp(this.tombe / 18, 0.28, 0.7)); this.tombe = 0; }
      if (vit > 0.35) {
        this.change('allure', 0.16);
        // sens de marche par rapport au regard : pas chassés et recul en tournant les hanches
        const m = angle(Math.atan2(e.vx, e.vz) - e.yaw); if (this.recule > 0 ? Math.abs(m) > 1.95 : Math.abs(m) < 1.6) this.recule = -this.recule;
        const cible = this.recule > 0 ? m : angle(m - PI); this.jambeYaw += angle(cible - this.jambeYaw) * Math.min(1, dt * 11);
        // mélange de deux allures voisines, même phase
        const A = this.allures, i = vit < 5.2 ? 0 : 1, k = i ? lisse((vit - 7.9) / 0.9) : lisse((vit - 1.5) / 1.6), a = this.c(A[i].clip), b = this.c(A[i + 1].clip); if (!a || !b) return;
        const foulee = a.dur * A[i].v * (1 - k) + b.dur * A[i + 1].v * k, freq = Math.min(vit / foulee, 2.1); this.phase = (this.phase + dt * freq * this.recule + 1) % 1;
        if (k < 1) a.lire(((this.phase + this.calage(a)) % 1) * a.dur, true, q, t);
        if (k > 0) { if (k >= 1) b.lire(((this.phase + this.calage(b)) % 1) * b.dur, true, q, t); else { b.lire(((this.phase + this.calage(b)) % 1) * b.dur, true, this.qo, this.to); mele(q, this.qo, k); mele3(t, this.to, k); } }
        ik = 1 - lisse((vit - 2) / 3) * 0.75;
      } else {
        this.jambeYaw *= 1 - Math.min(1, dt * 9); this.recule = 1; const n = e.attente ?? (e.combat ? this.carte.garde ?? GARDE[this.style].repos : this.carte.repos ?? 'Idle_Loop'); this.change(n, 0.25); this.c(n)?.lire(e.attente ? frisson(this.temps) : this.temps, true, q, t);
      }
      // port de l'arme longue : les bras suivent la foulée sans la quitter
      const port = GARDE[this.style].course; if (port && e.combat && this.etat === 'allure') { const c = this.c(port); if (c) { c.lire(this.phase * c.dur, true, this.qo, this.to); mele(q, this.qo, 1, this.bras); } }
    }
    if (e.bloque && this.wA < 0.5) { const c = this.c(this.carte.bloque ?? 'Idle_Shield_Loop'); if (c) { c.lire(this.temps, true, this.qo, this.to); mele(q, this.qo, 1, this.bras); mele(q, this.qo, 0.5, this.haut); } }
    if (this.kS > 0) { this.kS -= dt / this.dS; if (this.kS > 0) { const k = lisse(this.kS); mele(q, this.qs, k); mele3(t, this.ts, k); } }
    this.q0.set(q); this.t0.set(t); this.ikK += (ik - this.ikK) * Math.min(1, dt * 10);
  }

  // ───────────── geste : plein corps à l'arrêt, haut du corps en mouvement
  private geste(dt: number, e: Conduite) {
    const g = this.g; if (!g || !this.gClip) { this.wA = 0; return; }
    this.gT += dt; const c = this.gClip, u = this.gT / this.gDur, L = this.gB - this.gA, I = this.gK; let vivant = !this.gFin && !e.mort;
    if (g.boucle) { const tt = this.gA + (this.gT % L); c.lire(tt, false, this.qa, this.ta); if (u >= 1) vivant = false; }
    else {
      // l'impact tombe au moment voulu ; un long élan ralentit avant de frapper, la fin traîne un peu pour ne pas couper le geste net
      const x = u / I, tt = u < I ? this.gA + (this.gImp - this.gA) * (I * this.gDur > 0.6 ? x < 0.7 ? 0.62 * lisse(x / 0.7) : 0.62 + 0.38 * ((x - 0.7) / 0.3) ** 2 : x) : this.gImp + (this.gB - this.gImp) * Math.min(1, (u - I) / Math.max(0.3, (1 - I) * 1.42));
      if (this.gSuite && u > I) { const reste = this.gB - this.gImp, s = (u - I) * this.gDur; if (s > reste) this.gSuite.lire(s - reste, false, this.qa, this.ta); else c.lire(this.gImp + s, false, this.qa, this.ta); }
      else c.lire(tt, false, this.qa, this.ta);
      if (u >= 1) vivant = false;
    }
    if (this.kP > 0) { this.kP -= dt / 0.09; if (this.kP > 0) { const k = lisse(this.kP); mele(this.qa, this.qp, k); mele3(this.ta, this.tp, k); } }
    const f = g.fondu ?? 0.08; this.wA = clamp(this.wA + (vivant ? dt / f : -dt / (g.plein ? 0.16 : 0.22)), 0, 1); if (this.wA <= 0 && !vivant) { this.g = null; return; }
    const jc = g.plein ? 1 : g.haut ? 0 : e.auSol && e.mode === 'pied' ? 1 - lisse((this.vit - 0.4) / 1.4) : 0; this.wJ += (jc - this.wJ) * Math.min(1, dt * (g.plein ? 40 : 12));
    const w = lisse(this.wA), wj = w * this.wJ, { q, qa } = this, p = this.os.pelvis * 4, s = this.os.s1 * 4;
    // le buste garde l'orientation du geste même si les hanches courent
    A.fromArray(qa, p); B.fromArray(qa, s); A.multiply(B); const enSelle = e.mode !== 'pied' || g.haut;
    for (let i = 0; i < q.length; i += 4) if (!this.haut[i >> 2]) melePoint(q, qa, i, wj);
    if (!enSelle) { B.fromArray(q, p).invert().multiply(A).toArray(qa, s); }
    for (let i = 0; i < q.length; i += 4) if (this.haut[i >> 2]) melePoint(q, qa, i, w);
    const b = this.os.pelvis * 3; for (let k = 0; k < 3; k++) this.t[b + k] += (this.ta[b + k] - this.t[b + k]) * wj;
    this.jambeYaw *= 1 - wj; if (g.plein) this.ikK *= 1 - w;
  }

  // ───────────── inclinaison, hanches, regard : rotations monde ajoutées pendant la cinématique
  private corrections(dt: number, e: Conduite) {
    const { os: o, exA } = this; exA.fill(0);
    const dy = angle(e.yaw - this.yawP) / Math.max(dt, 1e-3); this.yawP = e.yaw; const acc = (this.vit - this.vP) / Math.max(dt, 1e-3); this.vP = this.vit;
    const course = lisse((this.vit - 2) / 4) * (e.auSol ? 1 : 0); this.roulis += (clamp(-dy * 0.055, -0.3, 0.3) * course - this.roulis) * Math.min(1, dt * 7); this.pench += (clamp(acc * 0.012, -0.16, 0.2) - this.pench) * Math.min(1, dt * 6);
    if (Math.abs(this.roulis) + Math.abs(this.pench) > 0.002) { E.set(this.pench, 0, this.roulis); this.ajoute(o.root, A.setFromEuler(E)); }
    const y = this.jambeYaw; if (Math.abs(y) > 0.01) { this.ajoute(o.pelvis, A.setFromAxisAngle(Y, y)); this.ajoute(o.s1, A.setFromAxisAngle(Y, -y * 0.45)); this.ajoute(o.s2, A.setFromAxisAngle(Y, -y * 0.35)); this.ajoute(o.s3, A.setFromAxisAngle(Y, -y * 0.2)); }
    const vu = e.regard && Math.abs(e.regardYaw) < 1.9 && !e.mort && !(this.g?.plein && this.wA > 0.3), k = Math.min(1, dt * 6), at = 1 - this.wA * 0.6;
    this.ry += ((vu ? clamp(e.regardYaw, -1.15, 1.15) * at : 0) - this.ry) * k; this.rp += ((vu ? clamp(e.regardPitch, -0.6, 0.5) * at : 0) - this.rp) * k;
    if (Math.abs(this.ry) + Math.abs(this.rp) > 0.01) { E.set(this.rp * 0.25, this.ry * 0.2, 0, 'YXZ'); this.ajoute(o.s3, A.setFromEuler(E)); E.set(this.rp * 0.3, this.ry * 0.35, 0, 'YXZ'); this.ajoute(o.cou, A.setFromEuler(E)); E.set(this.rp * 0.45, this.ry * 0.45, 0, 'YXZ'); this.ajoute(o.tete, A.setFromEuler(E)); }
  }
  private ajoute(i: number, q: THREE.Quaternion) { if (i < 0) return; const j = i * 4; if (this.exA[i]) { B.fromArray(this.ex, j); B.premultiply(q).toArray(this.ex, j); } else { this.exA[i] = 1; q.toArray(this.ex, j); } }

  // ───────────── pieds posés sur la pente
  private appuis(dt: number, e: Conduite) {
    const { wp, os: o } = this, s = e.sol!, K = this.ikK, k = Math.min(1, dt * 14);
    const hl = clamp(s(wp[o.fol * 3], wp[o.fol * 3 + 2] + 0.05), -0.45, 0.45) * K, hr = clamp(s(wp[o.for * 3], wp[o.for * 3 + 2] + 0.05), -0.45, 0.45) * K;
    this.piedL += (hl - this.piedL) * k; this.piedR += (hr - this.piedR) * k; this.bassin += (Math.min(this.piedL, this.piedR, 0) - this.bassin) * k;
    if (Math.abs(this.piedL) + Math.abs(this.piedR) < 0.004) return;
    for (let i = 0; i < this.N; i++) if (i !== o.root) wp[i * 3 + 1] += this.bassin;
    const px = clamp((s(0, 0.18) - s(0, -0.18)) / 0.36, -0.7, 0.7);
    this.jambe(o.thl, o.cal, o.fol, o.bal, this.piedL - this.bassin, px * K); this.jambe(o.thr, o.car, o.for, o.bar, this.piedR - this.bassin, px * K);
  }
  private jambe(th: number, ca: number, fo: number, ba: number, dy: number, pente: number) {
    const { wp, wq } = this; a.fromArray(wp, th * 3); b.fromArray(wp, ca * 3); c.fromArray(wp, fo * 3); const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    d.copy(c); d.y += dy; f.copy(d).sub(a); let L = f.length(); const mx = (l1 + l2) * 0.998; if (L > mx) { f.multiplyScalar(mx / L); d.copy(a).add(f); L = mx; } f.normalize();
    // plan du genou : celui de l'animation
    g_.copy(b).sub(a); g_.addScaledVector(f, -g_.dot(f)); if (g_.lengthSq() < 1e-6) g_.set(0, 0, 1); g_.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); n.copy(a).addScaledVector(f, x).addScaledVector(g_, h);
    u.copy(b).sub(a).normalize(); w.copy(n).sub(a).normalize(); A.setFromUnitVectors(u, w); B.fromArray(wq, th * 4).premultiply(A).toArray(wq, th * 4);
    u.copy(c).sub(b).normalize(); w.copy(d).sub(n).normalize(); A.setFromUnitVectors(u, w); B.fromArray(wq, ca * 4).premultiply(A).toArray(wq, ca * 4);
    n.toArray(wp, ca * 3); u.fromArray(wp, ba * 3).sub(c); d.toArray(wp, fo * 3); A.setFromAxisAngle(X, -Math.atan(pente)); B.fromArray(wq, fo * 4).premultiply(A).toArray(wq, fo * 4); B.fromArray(wq, ba * 4).premultiply(A).toArray(wq, ba * 4); u.applyQuaternion(A).add(d).toArray(wp, ba * 3);
  }

  // ───────────── seconde main sur le manche
  private brasG: { u: number; l: number; m: number; su: number[]; sl: number[] } | null = null; private kG = 0;
  /** la main gauche rejoint le manche (de o, direction d, entre a et b mètres, repère du corps) quand le geste l'en approche */
  empoigne(dt: number, o: THREE.Vector3, dir: THREE.Vector3, min: number, max: number) {
    const { rig: r, wp, wq } = this;
    if (!this.brasG) { const u = r.os('upperarm_l'), l = r.os('lowerarm_l'); this.brasG = { u, l, m: r.os('hand_l'), su: this.sous(u), sl: this.sous(l) }; }
    const G = this.brasG; c.fromArray(wp, G.m * 3); g_.set(-0.02, 0.09, 0).multiplyScalar(this.taille).applyQuaternion(B.fromArray(wq, G.m * 4)); c.add(g_);      // creux de la paume
    d.copy(c).sub(o); const paume = 0.1 * this.taille; let s = clamp(d.dot(dir), min, max); if (Math.abs(s) < paume) s = s > 0 && max > paume ? paume : -paume; d.copy(o).addScaledVector(dir, s); const e = d.distanceTo(c); this.kG += ((1 - lisse((e / this.taille - 0.24) / 0.2)) - this.kG) * Math.min(1, dt * 14); if (this.kG < 0.02) return;
    d.lerpVectors(c, d, this.kG).sub(g_); a.fromArray(wp, G.u * 3); b.fromArray(wp, G.l * 3); c.fromArray(wp, G.m * 3); const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    f.copy(d).sub(a); let L = f.length(); const mx = (l1 + l2) * 0.995; if (L > mx) { d.copy(a).addScaledVector(f, mx / L); L = mx; } f.normalize(); g_.copy(b).sub(a); g_.addScaledVector(f, -g_.dot(f)); if (g_.lengthSq() < 1e-6) g_.set(0, -1, 0); g_.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); n.copy(a).addScaledVector(f, x).addScaledVector(g_, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    this.pivote(G.u, G.su, A.setFromUnitVectors(u.copy(b).sub(a).normalize(), w.copy(n).sub(a).normalize()));
    b.fromArray(wp, G.l * 3); c.fromArray(wp, G.m * 3); this.pivote(G.l, G.sl, A.setFromUnitVectors(u.copy(c).sub(b).normalize(), w.copy(d).sub(b).normalize()));
  }
  private sous(x: number) { const l: number[] = [], P = this.rig.parent; for (let i = x + 1; i < this.N; i++) { let p = P[i]; while (p > x) p = P[p]; if (p === x) l.push(i); } return l; }
  /** écarte un bras du corps : la main reste hors d'une jupe large. manque : distance à gagner */
  ecarteBras(dt: number, cote: 0 | 1, manque: number) {
    const e = this.ecart, u = (this.bras2 ??= ['upperarm_l', 'upperarm_r'].map((n) => { const i = this.rig.os(n); return [i, this.sous(i)] as const; }))[cote]; e[cote] += (clamp(manque / (0.5 * this.taille), 0, 0.6) - e[cote]) * Math.min(1, dt * 7);
    if (e[cote] > 0.004) this.pivote(u[0], u[1], A.setFromAxisAngle(Z, cote ? -e[cote] : e[cote]));
  }
  private bras2?: (readonly [number, number[]])[]; private ecart = [0, 0];
  /** tourne un os et tout ce qu'il porte autour de son articulation */
  private pivote(i: number, enfants: number[], q: THREE.Quaternion) {
    const { wp, wq } = this; B.fromArray(wq, i * 4).premultiply(q).toArray(wq, i * 4); const X0 = wp[i * 3], Y0 = wp[i * 3 + 1], Z0 = wp[i * 3 + 2];
    for (const j of enfants) { B.fromArray(wq, j * 4).premultiply(q).toArray(wq, j * 4); v_.set(wp[j * 3] - X0, wp[j * 3 + 1] - Y0, wp[j * 3 + 2] - Z0).applyQuaternion(q); wp[j * 3] = X0 + v_.x; wp[j * 3 + 1] = Y0 + v_.y; wp[j * 3 + 2] = Z0 + v_.z; }
  }

  /** écrit la palette : matrice du nœud × inverse du repos, pour chaque articulation */
  palette(out: Float32Array, joints: Int16Array, inv: Float32Array, base = 0) {
    const { wq, wp } = this;
    for (let j = 0; j < joints.length; j++) {
      const i = joints[j], a4 = i * 4, b3 = i * 3, x = wq[a4], y = wq[a4 + 1], z = wq[a4 + 2], w = wq[a4 + 3], x2 = x + x, y2 = y + y, z2 = z + z;
      const m0 = 1 - (y * y2 + z * z2), m1 = x * y2 + w * z2, m2 = x * z2 - w * y2, m4 = x * y2 - w * z2, m5 = 1 - (x * x2 + z * z2), m6 = y * z2 + w * x2, m8 = x * z2 + w * y2, m9 = y * z2 - w * x2, m10 = 1 - (x * x2 + y * y2);
      const o = (base + j) * 16, k = j * 16;
      for (let c_ = 0; c_ < 4; c_++) { const r = k + c_ * 4, p = inv[r], q_ = inv[r + 1], s = inv[r + 2], e = o + c_ * 4; out[e] = m0 * p + m4 * q_ + m8 * s; out[e + 1] = m1 * p + m5 * q_ + m9 * s; out[e + 2] = m2 * p + m6 * q_ + m10 * s; }
      out[o + 12] += wp[b3]; out[o + 13] += wp[b3 + 1]; out[o + 14] += wp[b3 + 2]; out[o + 3] = out[o + 7] = out[o + 11] = 0; out[o + 15] = 1;
    }
  }
}
const A = new THREE.Quaternion(), B = new THREE.Quaternion(), E = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), f = new THREE.Vector3(), g_ = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), v_ = new THREE.Vector3();

function melePoint(q: Float32Array, b_: Float32Array, i: number, m: number) {
  if (m <= 0) return; const x = q[i], y = q[i + 1], z = q[i + 2], w_ = q[i + 3]; let X_ = b_[i], Y_ = b_[i + 1], Z_ = b_[i + 2], W_ = b_[i + 3]; if (x * X_ + y * Y_ + z * Z_ + w_ * W_ < 0) { X_ = -X_; Y_ = -Y_; Z_ = -Z_; W_ = -W_; }
  const nx = x + (X_ - x) * m, ny = y + (Y_ - y) * m, nz = z + (Z_ - z) * m, nw = w_ + (W_ - w_) * m, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw); q[i] = nx * l; q[i + 1] = ny * l; q[i + 2] = nz * l; q[i + 3] = nw * l;
}
/** cinématique directe ; ex : rotations monde ajoutées à certains nœuds (leurs enfants suivent) */
function fk(r: Rig, q: Float32Array, t: Float32Array, wq: Float32Array, wp: Float32Array, ex?: Float32Array, exA?: Uint8Array) {
  const par = r.parent, N = par.length;
  for (let i = 0, a4 = 0, b3 = 0; i < N; i++, a4 += 4, b3 += 3) {
    const p = par[i], x = q[a4], y = q[a4 + 1], z = q[a4 + 2], w_ = q[a4 + 3], tx = t[b3], ty = t[b3 + 1], tz = t[b3 + 2]; let rx = x, ry = y, rz = z, rw = w_;
    if (p < 0) { wp[b3] = tx; wp[b3 + 1] = ty; wp[b3 + 2] = tz; }
    else {
      const pa = p * 4, pb = p * 3, X_ = wq[pa], Y_ = wq[pa + 1], Z_ = wq[pa + 2], W_ = wq[pa + 3];
      rx = W_ * x + X_ * w_ + Y_ * z - Z_ * y; ry = W_ * y - X_ * z + Y_ * w_ + Z_ * x; rz = W_ * z + X_ * y - Y_ * x + Z_ * w_; rw = W_ * w_ - X_ * x - Y_ * y - Z_ * z;
      const cx = 2 * (Y_ * tz - Z_ * ty), cy = 2 * (Z_ * tx - X_ * tz), cz = 2 * (X_ * ty - Y_ * tx);
      wp[b3] = wp[pb] + tx + W_ * cx + Y_ * cz - Z_ * cy; wp[b3 + 1] = wp[pb + 1] + ty + W_ * cy + Z_ * cx - X_ * cz; wp[b3 + 2] = wp[pb + 2] + tz + W_ * cz + X_ * cy - Y_ * cx;
    }
    if (exA && exA[i]) { const X_ = ex![a4], Y_ = ex![a4 + 1], Z_ = ex![a4 + 2], W_ = ex![a4 + 3], qx = rx, qy = ry, qz = rz, qw = rw; rx = W_ * qx + X_ * qw + Y_ * qz - Z_ * qy; ry = W_ * qy - X_ * qz + Y_ * qw + Z_ * qx; rz = W_ * qz + X_ * qy - Y_ * qx + Z_ * qw; rw = W_ * qw - X_ * qx - Y_ * qy - Z_ * qz; }
    wq[a4] = rx; wq[a4 + 1] = ry; wq[a4 + 2] = rz; wq[a4 + 3] = rw;
  }
}
