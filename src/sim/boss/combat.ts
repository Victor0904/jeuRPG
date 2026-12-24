// Chef d'orchestre commun aux boss. Une mécanique est une coroutine : `yield 1.2` attend 1,2 s, `yield 0` attend le pas suivant.
// Le fil principal enchaîne la suite de la phase ; les fils secondaires (b.fil) vivent à côté : mèches, stations, pluies de pierres.
import { BOSSES, type BossDef } from '../../data/bosses';
import { chemin } from '../ai/chemin';
import type { SimApi } from '../api';
import { heroHp, levelFactor } from '../curves';
import type { Actor, AnimTag, Effect, School, Shape, SimEvent, TelegraphKind, Vec3 } from '../types';

export type Suite<T = void> = Generator<number, T, void>;
export type Meca = (b: Combat) => Suite;
/** Comportement d'un boss ; ses textes et ses sorts sont dans src/data/bosses.ts. portee : distance de contact visée. */
export interface Fiche { phases: Phase[]; portee: number }
/** at : la phase commence sous cette fraction de vie. pause : répit entre deux mécaniques (s). */
export interface Phase { at: number; texte?: string; entree?: Meca; suite: Meca[]; heroique?: Meca; pause: number }
interface Fil { g: Suite; t: number; tenace: boolean }

export interface Zone {
  f: Shape; d: number; p?: Vec3; yaw?: number;
  /** dégâts, en coefficient (1 = coup ordinaire = 8 % de la vie attendue) */
  c?: number; e?: School; plus?: Effect[]; k?: TelegraphKind; suit?: number; vfx?: string;
  /** Rupture gagnée (% de la jauge) si le joueur n'est pas touché */
  gain?: number;
  /** zone qui reste au sol : d s d'annonce, puis effets à chaque battement */
  dur?: number; tick?: number;
  fait?: (touche: boolean) => void;
}

export const cercle = (r: number): Shape => ({ k: 'cercle', r });
export const anneau = (r: number, r2: number): Shape => ({ k: 'anneau', r, r2 });
export const cone = (r: number, angle: number): Shape => ({ k: 'cone', r, angle });
export const ligne = (len: number, w: number): Shape => ({ k: 'ligne', len, w });
export const TAU = Math.PI * 2;
/** écart d'angle signé, -π..π */
export const ecart = (a: number, b: number) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
export const cap = (de: Vec3, vers: Vec3) => Math.atan2(vers.x - de.x, vers.z - de.z);

/** Poids d'un coup annoncé (coefficient ≥ 1) : une erreur sur cinq doit pouvoir coûter le combat. Les flaques et traînées (< 1) gardent leur prix. */
const FORCE = 1.6;
/** Part de vie arrachée par point de Rupture d'une grande mécanique réussie (%) : bien jouer raccourcit le combat, même cinq niveaux trop bas. */
const RECOMPENSE = 0.2;

/** combat en cours, un par simulation : reçoit les événements (voir index.ts) */
export const enCours = new WeakMap<SimApi, Combat>();

export class Combat {
  phase = 0; actif = false; fini = false; dt = 1 / 60; temps = 0;
  readonly def: BossDef; centre: Vec3; R: number;
  /** modificateurs de Faille actifs (voir faille.ts) */
  modifs = new Set<string>();
  /** dernier coup reçu par le boss */
  coup = { at: -9, lourd: false, dos: false };
  pareA = -9;
  private principal: Fil | null = null;
  private fils: Fil[] = [];
  private zones: { zid: number; fin: number; reste: boolean }[] = [];
  private suivis: number[] = [];
  private rang = 0; private entrant = false; private rompu = false; private horsArene = 0; private tombe = 0;
  private rage = 0; private premier = false; private bouge = false;

  private place: Vec3 & { yaw: number };
  constructor(readonly sim: SimApi, readonly a: Actor, readonly fiche: Fiche) {
    this.def = BOSSES[a.defId];
    // Le boss attend souvent au fond : l'arène est centrée sur sa salle, pas sur lui.
    const d = sim.dungeon, c = d?.rooms.find(r => r.kind === 'boss') ?? d?.boss;
    this.place = { ...a.pos, yaw: a.yaw };
    this.centre = c ? this.sol(c.x, c.z) : { ...a.pos };
    this.R = d ? d.boss.arena - 1 : 20;
  }
  get p() { return this.sim.player; }
  get heroique() { return !!this.sim.heroic; }

  // ───────────── Déroulement
  pas(dt: number) {
    const { sim, a, p } = this; this.dt = dt;
    if (a.dead || this.fini) return;
    if (!this.actif) { if (!p.dead && (dist(p.pos, this.centre) < this.R - 0.5 || a.hp < a.maxHp)) this.engage(); else return; }
    this.temps += dt; a.combatUntil = sim.time + 5; a.targetId = p.id;
    if (p.dead || this.tombe) { if (!this.tombe) { this.coupeTout(); this.anim('rugit', 2); } if ((this.tombe += dt) > 3 || !p.dead) this.termine(false); return; }
    this.horsArene = dist(p.pos, this.centre) > this.R + 7 ? this.horsArene + dt : 0;
    if (this.horsArene > 5) { sim.emit({ t: 'annonce', text: `${a.name} regagne sa place.`, tone: 'info' }); this.termine(false); return; }

    this.zones = this.zones.filter(z => z.fin > sim.time);
    this.fils = this.fils.filter(f => this.avance(f));
    if (a.rompuUntil > sim.time) { if (!this.rompu) { this.rompu = true; this.coupe(); } return; }
    if (this.rompu) { this.rompu = false; this.principal = { g: this.souffle(0.8), t: 0, tenace: false }; }

    // Au-delà de 9 minutes, le boss s'emporte un peu plus toutes les 20 s : aucun combat ne s'éternise.
    if (this.temps > 540 + this.rage * 20) { this.rage++; this.statut('boss_rage', 9999); if (this.rage === 1) this.dit(`${a.name} perd patience !`); }

    const suiv = this.fiche.phases[this.phase + 1];
    if (suiv && !this.entrant && a.hp / a.maxHp <= suiv.at) this.changePhase(suiv);
    this.bouge = false;
    if (!this.principal || !this.avance(this.principal)) { this.entrant = false; this.principal = { g: this.enchaine(), t: 0, tenace: false }; }
    if (a.onGround && !this.bouge && a.loco !== 'repos') a.loco = 'repos';
  }
  private avance(f: Fil) {
    if ((f.t -= this.dt) > 1e-6) return true;
    this.courant = f.g; const r = f.g.next(); this.courant = null;
    if (this.aRanger) { this.aRanger = false; f.g.return(); this.coupeTout(); return false; }
    if (r.done) return false;
    f.t = r.value; return true;
  }
  /** Un fil peut tuer le boss lui-même (réussite, épines du héros) : on ne referme pas un générateur en marche, il est rangé dès qu'il rend la main. */
  private ferme(g: Suite) { if (g === this.courant) this.aRanger = true; else g.return(); }
  private courant: Suite | null = null; private aRanger = false;
  private *enchaine(): Suite {
    const ph = this.fiche.phases[this.phase];
    const suite = this.heroique && ph.heroique ? [...ph.suite, ph.heroique] : ph.suite;
    const m = suite[this.rang++ % suite.length];
    yield* this.rode(ph.pause * (this.heroique ? 0.8 : 1));
    yield* m(this);
  }
  private engage() {
    const { sim, a } = this;
    this.actif = true; this.temps = 0; this.rang = 0; this.phase = 0; this.tombe = 0; this.horsArene = 0;
    this.premier = !sim.state.bosses[a.defId]?.kills;
    enCours.set(sim, this);
    sim.emit({ t: 'boss_debut', id: a.id, name: a.name, title: this.def.titre });
    this.dit(this.def.entree);
    this.anim('apparait', this.def.arrivee);
    const e = this.fiche.phases[0].entree, b = this;
    this.principal = { t: 0, tenace: false, g: (function* () { yield* b.souffle(b.def.arrivee); if (e) yield* e(b); })() };   // aucun coup avant la fin de l'animation d'entrée
    this.surEngage?.();
  }
  surEngage?: () => void; surPhase?: () => void;
  private changePhase(ph: Phase) {
    this.coupe(); this.phase++; this.rang = 0; this.entrant = true;
    this.sim.emit({ t: 'phase', id: this.a.id, phase: this.phase + 1, text: ph.texte });
    const b = this;
    this.principal = { t: 0, tenace: false, g: (function* () { b.anim('rugit', 1.5); yield 1.5; if (ph.entree) yield* ph.entree(b); })() };
    this.surPhase?.();
  }
  /** Arrête l'attaque en cours : fil principal, fils non tenaces, coups annoncés pas encore partis. */
  coupe() {
    if (this.principal) this.ferme(this.principal.g); this.principal = null;
    this.fils = this.fils.filter(f => f.tenace || (this.ferme(f.g), false));
    this.annule(); this.a.cast = null;
  }
  /** retire les coups annoncés pas encore partis */
  annule() { this.zones = this.zones.filter(z => z.reste || (this.sim.cancelZone(z.zid), false)); }
  private coupeTout() {
    this.coupe();
    for (const f of this.fils) this.ferme(f.g);
    for (const z of this.zones) this.sim.cancelZone(z.zid);
    for (const id of this.suivis) this.sim.remove(id);
    this.fils = []; this.zones = []; this.suivis = [];
  }
  termine(win: boolean) {
    if (!this.actif) return;
    const { sim, a } = this;
    this.coupeTout(); this.actif = false; this.fini = win; enCours.delete(sim);
    for (const id of ['boss_garde', 'boss_absent', 'boss_fissure', 'boss_rage', 'boss_ralliement']) sim.removeStatus(a, id);
    sim.emit({ t: 'boss_fin', id: a.id, win, first: win && this.premier, underlevel: Math.max(0, a.level - sim.state.level) });
    if (win) { this.dit(this.def.victoire, 'succes'); return; }
    for (const x of [...a.statuses]) sim.removeStatus(a, x.def.id);                       // saignements et poisons du héros compris
    a.pos.x = this.place.x; a.pos.y = this.place.y; a.pos.z = this.place.z; a.yaw = this.place.yaw; a.hp = a.maxHp; a.rupture = 0; a.shield = 0; a.rompuUntil = 0; this.rage = 0; a.onGround = true; a.loco = 'repos';
  }
  evenement(e: SimEvent) {
    const { sim, a, p } = this;
    if (e.t === 'degats' && e.dst === a.id && e.src !== a.id) {
      this.coup = { at: sim.time, lourd: !!e.heavy, dos: Math.abs(ecart(cap(a.pos, p.pos), a.yaw)) > 1.92 };
      if (e.heavy && a.cast) { sim.emit({ t: 'incante_fin', id: a.id, ability: a.cast.ability.id, ok: false }); a.cast = null; }
    } else if (e.t === 'parade' && e.from === a.id) this.pareA = sim.time;
    else if (e.t === 'mort' && e.id === a.id) this.termine(true);
  }

  // ───────────── Fils, textes, états
  /** tenace : survit à la Rupture et aux changements de phase (mèches, stations, flaques) */
  fil(g: Suite, tenace = false) { this.fils.push({ g, t: 0, tenace }); }
  dit(text: string, tone: 'danger' | 'succes' | 'info' = 'danger') { this.sim.emit({ t: 'annonce', text, tone }); }
  anim(tag: AnimTag, dur: number) { this.sim.playAnim(this.a, tag, dur); }
  statut(id: string, dur?: number, qui = this.a) { this.sim.addStatus(this.a, qui, id, { dur }); }
  /** Mécanique réussie : remplit la Rupture de n %. Les grandes (n ≥ 10) arrachent aussi une part de vie maximale, quel que soit le niveau du héros. */
  reussite(n: number) {
    if (n >= 10) this.sim.apply(this.p, this.a, [{ t: 'degats', coef: 0, pctMax: n * RECOMPENSE, school: 'physique', noCrit: true }]);
    this.sim.addRupture(this.a, this.a.maxRupture * n / 100);
  }
  hasard(a: number, b: number) { return this.sim.range(a, b); }

  // ───────────── Géométrie
  sol(x: number, z: number): Vec3 { return { x, y: this.sim.space.heightAt(x, z), z }; }
  /** repousse un point hors des murs et piliers du donjon */
  private libre(p: Vec3): Vec3 { this.sim.space.collide(p, 1.2, 2); p.y = this.sim.space.heightAt(p.x, p.z); return p; }
  /** point de l'arène en polaire ; r en fraction du rayon (dès 0,95 : repère géométrique, sans correction) */
  point(angle: number, r: number): Vec3 {
    const { sim, centre: c } = this, en = (y: number, k: number) => this.sol(c.x + Math.sin(y) * k * this.R, c.z + Math.cos(y) * k * this.R);
    if (r >= 0.95) return en(angle, r);
    // un refuge ou un autel doit rester accessible : sans mur entre lui et le milieu de la salle
    for (const k of [1, 0.85, 0.7, 0.5]) for (const e of [0, 0.2, -0.2, 0.4, -0.4]) {
      const y = angle + e, p = en(y, r * k);
      if (sim.space.ray({ ...c, y: c.y + 1 }, { x: Math.sin(y), y: 0, z: Math.cos(y) }, r * k * this.R) >= r * k * this.R - 0.1 && !sim.space.collide({ ...p }, 1, 2)) return p;
    }
    return this.libre(en(angle, r));
  }
  devant(d: number, yaw = this.a.yaw, de = this.a.pos): Vec3 { return this.dedans(this.sol(de.x + Math.sin(yaw) * d, de.z + Math.cos(yaw) * d)); }
  /** ramène un point dans l'arène */
  dedans(p: Vec3, marge = 1): Vec3 { const d = dist(p, this.centre), m = this.R - marge; return this.libre(d <= m ? p : this.sol(this.centre.x + (p.x - this.centre.x) * m / d, this.centre.z + (p.z - this.centre.z) * m / d)); }
  bord(de: Vec3, yaw: number) { const x = de.x - this.centre.x, z = de.z - this.centre.z, k = x * Math.sin(yaw) + z * Math.cos(yaw); return Math.max(0, -k + Math.sqrt(Math.max(0, k * k - x * x - z * z + this.R * this.R))); }
  hauteDist() { return dist(this.a.pos, this.p.pos); }

  // ───────────── Déplacements
  private tourneVers(yaw: number, v = 9) { const a = this.a, e = ecart(yaw, a.yaw); a.yaw += Math.sign(e) * Math.min(Math.abs(e), v * this.dt); }
  marche(to: Vec3, v = this.def.speed) {
    const { sim, a } = this, y = chemin(sim, a, to), k = v * a.speedMul;
    this.tourneVers(y); sim.move(a, Math.sin(y) * k, Math.cos(y) * k, this.dt); a.loco = 'course'; this.bouge = true;
  }
  *souffle(t: number): Suite { for (let s = 0; s < t; s += this.dt) { this.tourneVers(cap(this.a.pos, this.p.pos), 3); yield 0; } }
  /** répit : se rapproche du joueur sans attaquer */
  *rode(t: number): Suite {
    for (let s = 0; s < t; s += this.dt) { if (this.sim.dist(this.a, this.p) > this.fiche.portee * 0.7) this.marche(this.p.pos); else this.tourneVers(cap(this.a.pos, this.p.pos), 5); yield 0; }
  }
  /** poursuit le joueur ; accélère au bout d'une seconde pour qu'on ne le promène pas sans fin */
  *approche(portee = this.fiche.portee, max = 3): Suite {
    for (let s = 0; s < max && this.sim.dist(this.a, this.p) > portee; s += this.dt) { this.marche(this.p.pos, this.def.speed * (s > 1 ? 1.7 : 1)); yield 0; }
    yield* this.tourne(0.25);
  }
  *tourne(max: number, yaw?: number): Suite {
    for (let s = 0; s < max; s += this.dt) { const y = yaw ?? cap(this.a.pos, this.p.pos); if (Math.abs(ecart(y, this.a.yaw)) < 0.06) return; this.tourneVers(y, 14); yield 0; }
  }
  *rejoint(to: Vec3, v = this.def.speed * 1.6, max = 4): Suite { for (let s = 0; s < max && dist(this.a.pos, to) > 0.6; s += this.dt) { this.marche(to, v); yield 0; } }
  /** Charge droit devant. Renvoie 'mur' au bord de l'arène ou contre un obstacle, 'touche' si le joueur est percuté. */
  *fonce(o: { yaw: number; len: number; v: number; c: number; e?: School; plus?: Effect[]; traverse?: boolean; surPas?: () => boolean }): Suite<'mur' | 'touche' | 'libre' | 'stop'> {
    const { sim, a, p } = this; let fait = 0, touche = false; a.yaw = o.yaw;
    while (fait < o.len) {
      const x = a.pos.x, z = a.pos.z, pas = o.v * this.dt;
      sim.move(a, Math.sin(o.yaw) * o.v, Math.cos(o.yaw) * o.v, this.dt); a.loco = 'sprint'; this.bouge = true; fait += pas;
      if (!touche && sim.dist(a, p) < 0.4) {
        const pv = p.hp + p.shield; touche = true;
        this.blesse(o.c, o.e, o.plus);
        if (p.hp + p.shield < pv && !o.traverse) return 'touche';
      }
      if (o.surPas?.()) return 'stop';
      if (Math.hypot(a.pos.x - x, a.pos.z - z) < pas * 0.4 || dist(a.pos, this.centre) > this.R - a.radius) return touche && !o.traverse ? 'libre' : 'mur';
      yield 0;
    }
    return touche ? 'touche' : 'libre';
  }
  /** bond en cloche jusqu'à `to` */
  *bond(to: Vec3, dur: number, haut = 4): Suite {
    const a = this.a, x = a.pos.x, z = a.pos.z; a.yaw = cap(a.pos, to); a.onGround = false; a.loco = 'saut';
    try {
      for (let s = this.dt; s < dur; s += this.dt) {
        const k = s / dur; a.pos.x = x + (to.x - x) * k; a.pos.z = z + (to.z - z) * k;
        a.pos.y = this.sim.space.heightAt(a.pos.x, a.pos.z) + 4 * haut * k * (1 - k); a.vel.y = 0; yield 0;
      }
    } finally { this.pose(a.pos); a.onGround = true; }
  }
  pose(p: Vec3) { const a = this.a; a.pos.x = p.x; a.pos.z = p.z; a.pos.y = this.sim.space.heightAt(p.x, p.z); a.vel.x = a.vel.y = a.vel.z = 0; }
  /** courant qui entraîne le joueur (v < 0 : l'éloigne) */
  entraine(vers: Vec3, v: number) { const y = cap(this.p.pos, vers); if (dist(this.p.pos, vers) > 1.5 || v < 0) this.sim.move(this.p, Math.sin(y) * v, Math.cos(y) * v, this.dt); }

  // ───────────── Attaques
  /** Dégâts d'un coup de boss. L'écart de niveau joue déjà par levelFactor : la vie plus courte d'un héros plus jeune ne compte pas une seconde fois,
   *  et chaque coup pèse un dixième de moins à cinq niveaux d'écart, car le combat dure bien plus longtemps.
   *  En héroïque, la difficulté vient des épreuves ajoutées (heroique.ts) : les coups y sont un peu moins lourds ; en Faille, des paliers
   *  (+6 % de dégâts chacun) et de leurs modificateurs, dont l'écho qui double chaque grand coup.
   *  Le court sursis qui suit évite que deux zones ou dix projectiles superposés tuent d'un seul coup. */
  degats(c: number, e: School = 'physique', plus: Effect[] = []): Effect[] {
    const coef = c * (c >= 1 ? FORCE : 1) * (this.heroique ? 0.9 : this.sim.dungeon?.id === 'faille' ? 0.55 : 1) * Math.min(1, heroHp(this.p.level) / heroHp(this.a.level) / levelFactor(this.a.level, this.p.level) ** 1.5);
    return [{ t: 'degats', coef, school: e }, ...(c >= 1 ? [{ t: 'statut', id: 'sursis' } as Effect] : []), ...plus];
  }
  /** touche le joueur tout de suite (rayon, charge, mécanique manquée) ; esquivable : une roulade passe au travers */
  blesse(c: number, e?: School, plus?: Effect[], esquivable = true) { this.sim.apply(this.a, this.p, this.degats(c, e, plus), { dodgeable: esquivable }); }
  zone(o: Zone): number {
    const { sim, a, p } = this, dur = o.dur ?? 0, pos = o.p ?? { ...a.pos }, yaw = o.yaw ?? a.yaw;
    const effects = o.c ? this.degats(o.c, o.e, o.plus) : o.plus ?? [];
    const zid = sim.telegraph(a, {
      shape: o.f, pos, yaw, delay: o.d, kind: o.k ?? 'esquive', school: o.e ?? 'physique', effects, follow: o.suit, dur: o.dur, tick: o.tick, vfx: o.vfx,
      onFire: !o.gain && !o.fait && !(this.modifs.has('echo') && o.c) ? undefined : hit => {
        const touche = hit.includes(p);
        if (o.gain && !touche) this.reussite(o.gain);
        o.fait?.(touche);
        if (this.modifs.has('echo') && (o.c ?? 0) >= 3 && !dur && !o.suit) this.zone({ f: o.f, p: pos, yaw, d: 1.3, c: o.c! * 0.5, e: 'arcane', vfx: 'echo_astral' });
      },
    });
    this.zones.push({ zid, fin: sim.time + o.d + dur, reste: dur > 0 || o.k === 'allie' });
    return zid;
  }
  /** Coup de contact complet : approche, annonce, impact, ouverture. Renvoie ce qui est arrivé au joueur. */
  *frappe(o: { anim: AnimTag; f: Shape; d: number; c: number; k?: TelegraphKind; e?: School; plus?: Effect[]; repos?: number; avant?: number; portee?: number; gain?: number; vfx?: string; surPlace?: boolean; tourne?: number }): Suite<'pare' | 'touche' | 'rate'> {
    if (!o.surPlace) yield* this.approche(o.portee);
    const a = this.a; if (o.tourne) a.yaw += o.tourne;
    this.anim(o.anim, o.d + 0.45);
    let touche = false;
    this.zone({ f: o.f, d: o.d, c: o.c, e: o.e, k: o.k, plus: o.plus, gain: o.gain, vfx: o.vfx, p: o.avant ? this.devant(o.avant) : undefined, fait: t => { touche = t; } });
    yield o.d + 0.05;
    const pare = this.sim.time - this.pareA < 0.3;
    if (pare) { this.anim('touche', 0.9); yield 0.9; }
    yield o.repos ?? 0.4;
    return pare ? 'pare' : touche ? 'touche' : 'rate';
  }
  /** Boss sonné : grande ouverture, dégâts subis augmentés, Rupture. */
  *sonne(dur: number, gain: number): Suite { this.reussite(gain); this.anim('etourdi', dur); this.statut('boss_fissure', dur); yield dur; }
  tire(o: { yaw: number; v: number; r: number; portee: number; c: number; e: School; vfx?: string; p?: Vec3; guide?: number; perce?: number; explose?: Shape; plus?: Effect[] }) {
    const a = this.a, p = o.p ?? a.pos;
    return this.sim.shoot(a, { pos: { x: p.x, y: p.y + 1.1, z: p.z }, yaw: o.yaw, speed: o.v, radius: o.r, range: o.portee, homing: o.guide, targetId: o.guide ? this.p.id : undefined, pierce: o.perce, explode: o.explose,
      effects: this.degats(o.c, o.e, o.plus), school: o.e, vfx: o.vfx });
  }
  /** Couronne de n projectiles avec une brèche de `trou` radians, annoncée par un cercle au contact. */
  *couronne(o: { n: number; trou: number; vers?: number; v: number; c: number; e: School; vfx?: string; r?: number; d?: number }): Suite {
    const y0 = o.vers ?? this.hasard(0, TAU), d = o.d ?? 1;
    this.anim('cri', d + 0.3); this.zone({ f: cercle(3.2), d, c: o.c, e: o.e, vfx: o.vfx });
    this.zone({ f: cone(this.R * 0.8, o.trou * 57), yaw: y0, d, k: 'refuge', e: o.e });
    yield d;
    for (let i = 0; i < o.n; i++) { const y = y0 + i / o.n * TAU; if (Math.abs(ecart(y, y0)) > o.trou / 2) this.tire({ yaw: y, v: o.v, r: o.r ?? 0.5, portee: this.R * 1.6, c: o.c, e: o.e, vfx: o.vfx }); }
  }
  /** Incantation interruptible (sort d'interruption, coup lourd ou étourdissement). Renvoie vrai si elle va au bout. */
  *incante(id: string): Suite<boolean> {
    const { sim, a } = this, ab = this.def.abilities.find(x => x.id === id)!, d = ab.cast!;
    this.anim(ab.anim, d);
    a.cast = { ability: ab, start: sim.time, end: sim.time + d, channel: false, nextTick: Infinity, targetId: this.p.id, aim: { ...this.p.pos } };
    sim.emit({ t: 'incante', id: a.id, ability: id, dur: d });
    const fin = a.cast.end;
    while (sim.time < fin - 1 / 50) { if (a.cast?.ability !== ab) return false; yield 0; }
    if (!a.cast) return false;
    a.cast = null; sim.emit({ t: 'incante_fin', id: a.id, ability: id, ok: true });
    return true;
  }
  /** Interrompue : le boss vacille et la Rupture monte. Achevée : `effet`. */
  *sortilege(id: string, effet: () => Suite | void, gain = 16): Suite {
    if (yield* this.incante(id)) { const g = effet(); if (g) yield* g; } else yield* this.sonne(1.6, gain);
  }
  /** Toute l'arène explose sauf les refuges : la roulade ne sauve pas. Vrai si le joueur s'est abrité. */
  *cataclysme(o: { refuges: Vec3[]; r: number; d: number; c: number; e: School; gain: number; anim?: AnimTag; vfx?: string; plus?: Effect[]; dehors?: (p: Vec3) => boolean }): Suite<boolean> {
    const { p } = this;
    this.anim(o.anim ?? 'charge', o.d + 0.4);
    this.zone({ f: cercle(this.R + 6), p: this.centre, d: o.d, e: o.e, vfx: o.vfx });
    for (const r of o.refuges) this.zone({ f: cercle(o.r), p: r, d: o.d, k: 'refuge', e: o.e });
    yield o.d;
    const sauf = o.refuges.some(r => dist(r, p.pos) < o.r + 0.15);
    if (sauf) this.reussite(o.gain); else this.blesse(o.c, o.e, o.plus, false);
    return sauf;
  }
  /** Station à occuper `tient` s (cercle bleu) avant `dur` s. */
  station(o: { p: Vec3; r: number; dur: number; tient: number; vfx?: string; e?: School; fait: () => void; rate?: () => void }) {
    const b = this, zid = this.zone({ f: cercle(o.r), p: o.p, d: o.dur, k: 'allie', e: o.e ?? 'sacre', vfx: o.vfx }), fin = this.sim.time + o.dur;
    this.fil((function* () {
      let t = 0;
      while (b.sim.time < fin - 0.05) { if (dist(b.p.pos, o.p) < o.r && !b.p.dead) t += b.dt; if (t >= o.tient) { b.sim.cancelZone(zid); o.fait(); return; } yield 0; }
      o.rate?.();
    })(), true);
  }
  /** Lien visible entre le boss et le joueur, qui le tire à `v` m/s. Vrai si le joueur l'a rompu en dépassant `loin` m. */
  *lien(o: { dur: number; loin: number; v: number; e: School; vfx: string }): Suite<boolean> {
    const { sim, a, p } = this; let n = 0;
    for (let s = 0; s < o.dur; s += this.dt) {
      if (s >= n) { sim.emit({ t: 'eclair', from: { ...a.pos, y: a.pos.y + 1.4 }, to: { ...p.pos, y: p.pos.y + 1 }, school: o.e, vfx: o.vfx }); n += 0.2; }
      if (this.hauteDist() > o.loin) return true;
      this.entraine(a.pos, o.v); this.tourneVers(cap(a.pos, p.pos)); yield 0;
    }
    return false;
  }

  // ───────────── Renforts et objets d'arène
  /** neutre : on ne peut ni le viser ni le frapper */
  appelle(def: string, p: Vec3, o: { neutre?: boolean; name?: string } = {}): Actor {
    const m = this.sim.spawn(def, this.dedans(p, 1.5), { level: this.a.level, ownerId: this.a.id, faction: o.neutre ? 'neutre' : 'ennemi', yaw: cap(p, this.p.pos), name: o.name });
    m.targetId = this.p.id; this.suivis.push(m.id); this.sim.emit({ t: 'invocation', id: m.id }); return m;
  }
  enVie(id: number) { const m = this.sim.actors.get(id); return !!m && !m.dead; }
  retire(id: number) { if (this.enVie(id)) this.sim.remove(id); }
  compte(def: string) { let n = 0; for (const id of this.suivis) if (this.enVie(id) && this.sim.actors.get(id)!.defId === def) n++; return n; }
}
