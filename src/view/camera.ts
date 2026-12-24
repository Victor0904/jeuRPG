// Caméra à la troisième personne : suivi, collision, verrouillage, montures, vol, secousses, dialogues, présentation des boss.
//   const cam = new CameraJeu(profil.reglages); cam.init(ctx)
//   à chaque image : entrees.maj(dt, sim, cam) (qui appelle cam.regarde), pas de simulation, cam.onEvent(e, sim), puis cam.update(dt, sim, alpha)
//   AVANT les autres systèmes de la vue, qui lisent ctx.camera.
// Confort : le regard du joueur s'applique sans retard, seuls le héros et le décor sont amortis ; toutes les formules sont exactes quel que
// soit dt, une image longue ne fait donc ni saut ni tremblement ; rien ne tourne tout seul près du centre de l'écran.
import * as THREE from 'three';
import type { Oeil, Regard } from '../input';
import type { Reglages } from '../input/reglages';
import type { SimApi } from '../sim/api';
import { clamp, lerp, wrap } from '../sim/math';
import type { Sim } from '../sim/sim';
import type { Actor, SimEvent, Vec3 } from '../sim/types';
import type { Collider } from '../world/types';
import type { ViewCtx, ViewSystem } from './types';

const { abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), doux = (x: number) => { x = sat(x); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180, BAS = -1.25, HAUT = 0.85, REPOS = -0.2, MARGE = 0.14, COIN = 0.2;

/** Valeur amortie sans jamais dépasser son but ; exacte quel que soit dt. T : temps de réponse. Une impulsion s'ajoute à v. */
export class Ressort {
  v = 0;
  constructor(public x = 0) {}
  vers(but: number, T: number, dt: number) { const w = 2 / T, d = this.x - but, j = (this.v + w * d) * dt, e = exp(-w * dt); this.x = but + (d + j) * e; this.v = (this.v - w * j) * e; return this.x; }
  angle(but: number, T: number, dt: number) { return (this.x = wrap(this.vers(this.x + wrap(but - this.x), T, dt))); }
  pose(x: number) { this.x = x; this.v = 0; }
}
/** Suit une cible qui avance en ligne droite de a0 à a1 pendant dt, avec un retard constant : à vitesse égale, l'écart ne dépend pas du nombre d'images par seconde. */
export const suit = (x: number, a0: number, a1: number, T: number, dt: number) => { const r = ((a1 - a0) / dt) * T; return a1 - r + (x - a0 + r) * exp(-dt / T); };

const hache = (n: number) => { const s = sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
/** bruit continu et dérivable, de -1 à 1 : une secousse qui en vient ne vibre pas comme un sinus */
export const bruit = (t: number, k: number) => { const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10); return lerp(hache(i + k * 57), hache(i + 1 + k * 57), u); };

type Mode = 'pied' | 'cheval' | 'dragon' | 'vol' | 'mort';
interface Plan { genre: 'boss' | 'dialogue' | 'ouverture'; a: Actor; t: number; dur: number; k: number; cote: number; sort: boolean; cri?: boolean; seul?: boolean }

export class CameraJeu implements ViewSystem, Oeil {
  readonly name = 'camera';
  cam!: THREE.PerspectiveCamera;
  /** direction voulue par le joueur (rad) ; tangage > 0 = vers le haut */
  yaw = 0; pitch = REPOS;
  /** direction de visée depuis la tête du héros vers ce qui est au centre de l'écran : corrige le décalage d'épaule */
  viseeYaw = 0; viseePitch = 0;
  /** distance réelle caméra-pivot, après collision (m) */
  distance = 5;

  private mode: Mode = 'pied'; private neuf = true; private t = 0; private modeAt = -9;
  private h: Vec3 = { x: 0, y: 0, z: 0 }; private s: Vec3 = { x: 0, y: 0, z: 0 };                    // héros interpolé, pivot amorti
  private dist = new Ressort(5); private haut = new Ressort(1.6); private lat = new Ressort(0.4); private champ = new Ressort(58);
  private lacet = new Ressort(); private tangage = new Ressort(); private roulis = new Ressort(); private auto = new Ressort(); private leve = new Ressort();
  private ouvert = new Ressort(1); private souple = new Ressort(1); private colle = 0; private latLibre = 1; private laisse = 1.5;
  private cible = 0; private cibleAt = 0; private ecX = 0; private ecY = 0;                         // verrouillage : cible et écart de regard du joueur
  private inactif = 9; private stick = false; private frein = 1; private douceId = 0; private douceAng = 0;
  private corrX = 0; private corrY = 0; private loin = 20;
  private zoom = new Ressort(); private zoomBut = 0; private zoomFin = 0; private zoomT = 0.1;
  private kx = new Ressort(); private ky = new Ressort(); private tasse = new Ressort();
  private secousse = 0; private chute = 1;
  private boss = 0; private foule = 0; private fouleAt = 0; private vus = new Set<string>(); private recadre = 0;
  private plan: Plan | null = null;
  private a: Vec3 = { x: 0, y: 0, z: 0 }; private d: Vec3 = { x: 0, y: 0, z: 0 };                   // arguments de ray, réutilisés
  private pos = new THREE.Vector3(); private q = new THREE.Quaternion(); private pos2 = new THREE.Vector3(); private q2 = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(private R: Reglages) {}
  init(ctx: Pick<ViewCtx, 'camera'>) { this.cam = ctx.camera; }
  enter(_e: unknown, _d: unknown, sim: Sim) { this.finsX = Infinity; this.boss = 0; this.plan = null; this.derriere(sim); }
  /** replace la caméra derrière le héros sans transition (téléportation, réapparition) */
  derriere(sim: SimApi) { this.yaw = sim.player.yaw; this.pitch = REPOS; this.instantane(); }
  /** prochaine image sans amorti */
  instantane() { this.neuf = true; }

  // ───────────── Regard du joueur (avant la simulation)
  regarde(_dt: number, sim: SimApi, r: Regard) {
    if (r.zoom) this.R.distance = clamp(this.R.distance * 1.13 ** r.zoom, 2.6, 8.5);
    this.inactif = r.inactif; this.stick = r.manette;
    if (sim.lockId && this.mode === 'pied') { this.ecX = clamp(this.ecX + (r.manette ? 0 : r.dx * 0.5), -0.5, 0.5); this.ecY = clamp(this.ecY + r.dy * 0.6, -0.4, 0.4); }
    else {
      const k = r.manette ? this.frein : 1;
      this.yaw = wrap(this.yaw + r.dx * k); this.pitch = clamp(this.pitch + r.dy * k, BAS, HAUT);
      if (r.dx) this.lacet.v = 0; if (r.dy) this.tangage.v = 0;
    }
    this.vise();
  }
  private vise() { this.viseeYaw = wrap(this.yaw + this.corrX); this.viseePitch = clamp(this.pitch + this.corrY, -1.45, 1.45); }

  // ───────────── Effets
  /** secousse par bruit : force 0 à 1, durée en s. Les secousses ne s'additionnent pas, la plus forte l'emporte. */
  tremble(force: number, dur = 0.4) { if (force > this.secousse) { this.secousse = min(1, force); this.chute = this.secousse / dur; } }
  /** resserre (degrés < 0) ou ouvre le champ pendant dur s, puis revient en douceur */
  coupDeZoom(degres: number, dur: number, T = 0.1) { this.zoomBut = degres; this.zoomFin = this.t + dur; this.zoomT = T; }

  /** Plan d'épaule sur un habitant pendant un dialogue ; null pour rendre la vue au joueur. */
  dialogue(a: Actor | null) {
    if (a) this.plan = { genre: 'dialogue', a, t: 0, dur: Infinity, k: this.plan?.k ?? 0, cote: 0, sort: false };
    else if (this.plan?.genre === 'dialogue') this.plan.sort = true;
  }
  /** Présentation d'un boss : la caméra s'avance vers lui, tourne pendant son cri, puis revient derrière le héros, face à lui. 2,6 s en tout. */
  introBoss(a: Actor) { this.plan = { genre: 'boss', a, t: 0, dur: 1.85, k: 0, cote: 0, sort: false }; }
  /** Début de partie : la caméra découvre le paysage de haut, puis descend se poser derrière le héros. */
  ouverture(sim: SimApi, dur: number) { this.plan = { genre: 'ouverture', a: sim.player, t: 0, dur: dur * 0.6, k: 1, cote: dur * 0.4, sort: false }; }
  /** une touche abrège la présentation ; vrai si l'appui a servi à cela */
  passe() { const p = this.plan; if (!p || p.genre === 'dialogue' || p.sort) return false; if (p.t > 0.3) p.sort = true; return true; }
  /** un plan de cinéma est à l'écran : masquer le réticule */
  get cinema() { return !!this.plan; }

  onEvent(e: SimEvent, sim: SimApi) {
    const p = sim.player, moi = p.id;
    switch (e.t) {
      case 'esquive_parfaite': if (e.id === moi) { this.coupDeZoom(-10, 0.3, 0.09); this.roulis.v += (this.R.epaule * 0.5); } break;
      case 'parade': if (e.id === moi) { this.coupDeZoom(-6, 0.12, 0.07); this.ky.v += 0.5; } break;
      case 'rompu': if (e.id !== moi) this.coupDeZoom(-7, 0.4, 0.12); break;
      case 'dash': if (e.id === moi) this.coupDeZoom(7, 0.14, 0.12); break;
      case 'degats': {
        if (e.dst === moi && e.src !== moi && e.amount > 0) {              // le choc pousse la tête dans le sens du coup
          const s = sim.actors.get(e.src); if (!s) break;
          const a = atan2(p.pos.x - s.pos.x, p.pos.z - s.pos.z) - this.yaw, f = min(1, 0.35 + (e.amount / max(1, p.maxHp)) * 4) * (e.blocked ? 0.5 : 1);
          this.kx.v += sin(a) * 0.55 * f; this.ky.v -= cos(a) * 0.45 * f;
        } else if (e.src === moi && e.heavy) this.ky.v -= 0.28;
        break;
      }
      case 'atterrit': if (e.id === moi) this.tasse.v -= min(4, e.force * 0.16); break;
      case 'phase': { const b = sim.actors.get(e.id); if (b) this.tremble(0.75 * this.proche(b, 30), 1.3); break; }
      case 'boss_debut': {
        const b = sim.actors.get(e.id); if (!b) break;
        this.boss = b.id;
        if (this.vus.has(b.defId)) this.recadre = 0.7; else { this.vus.add(b.defId); this.introBoss(b); }
        break;
      }
      case 'boss_fin': this.boss = 0; break;
      case 'reapparait': this.plan = null; this.derriere(sim); break;
      case 'joueur_mort': this.plan = null; break;
    }
  }
  private proche(a: Actor, portee: number) { return sat(1.2 - hypot(a.pos.x - this.h.x, a.pos.z - this.h.z) / portee); }

  // ───────────── Une image (après la simulation, avant les autres systèmes de la vue)
  update(dt: number, sim: Sim, alpha: number) {
    dt = clamp(dt, 1e-4, 0.1); this.t += dt;
    const { R, h, s } = this, p = sim.player, M = R.mouvement, k = clamp(alpha, 0, 1);
    const x = lerp(p.prev.x, p.pos.x, k), y = lerp(p.prev.y, p.pos.y, k), z = lerp(p.prev.z, p.pos.z, k), vh = hypot(p.vel.x, p.vel.z), v = hypot(vh, p.vel.y);
    const mode: Mode = p.dead ? 'mort' : p.loco === 'dragon_vol' ? 'vol' : p.loco === 'dragon_sol' ? 'dragon' : p.loco === 'cheval' ? 'cheval' : 'pied';
    if (mode !== this.mode) { this.mode = mode; this.modeAt = this.t; }
    if (hypot(x - h.x, y - h.y, z - h.z) > 25 + v * dt * 2) this.neuf = true;    // déplacé d’un coup (les sauts magiques, plus courts, gardent l’élan)
    const neuf = this.neuf, vol = mode === 'vol', pied = mode === 'pied', monte = vol || mode === 'dragon' || mode === 'cheval';

    // ── pivot : en retard de quelques centièmes ; en saut, la hauteur suit à peine
    if (neuf) { s.x = x; s.y = y; s.z = z; }
    else {
      const T = vol ? 0.06 : 0.075, Ty = vol ? 0.09 : p.onGround ? 0.13 : 0.3, but = vol ? 6 : monte ? 2.6 : 1.5, lim = (this.laisse = max(but, but + (this.laisse - but) * exp(-dt / 0.3)));   // la laisse se resserre en douceur à l'atterrissage
      s.x = suit(s.x, h.x, x, T, dt); s.z = suit(s.z, h.z, z, T, dt); s.y = suit(s.y, h.y, y, Ty, dt);
      const e = hypot(s.x - x, s.z - z); if (e > lim) { s.x = x + ((s.x - x) * lim) / e; s.z = z + ((s.z - z) * lim) / e; }
      const ly = lim * 0.85; s.y = clamp(s.y, y - ly, y + ly);
    }
    h.x = x; h.y = y; h.z = z;
    if (this.t > this.fouleAt) this.compte(sim);

    // ── orientation guidée
    const verrou = sim.lockId ? sim.actors.get(sim.lockId) : undefined;
    let grand = 0, ecart = 0;                                                  // hauteur et distance de ce qu'il faut cadrer
    if (verrou && !verrou.dead && pied) {
      if (verrou.id !== this.cible) { if (!this.cible) this.lacet.v = this.tangage.v = 0; this.cible = verrou.id; this.cibleAt = this.t; this.ecX = 0; }
      const tx = lerp(verrou.prev.x, verrou.pos.x, k), ty = lerp(verrou.prev.y, verrou.pos.y, k), tz = lerp(verrou.prev.z, verrou.pos.z, k), D = hypot(tx - s.x, tz - s.z), d = this.dist.x;
      const r = exp(-dt / 0.9); if (this.inactif > 0.25) { this.ecX *= r; this.ecY *= r; }
      // l'écart d'épaule est compensé : la cible au centre, le héros à côté (de près, elle est poussée du côté libre). Au contact, une large zone morte évite de tournoyer.
      const but = atan2(tx - s.x, tz - s.z) + this.lat.x / (D + d) + R.epaule * 0.05 * sat((9 - D) / 4) + this.ecX, e = wrap(but - this.yaw), zone = D < 0.6 ? 3 : lerp(0.32, 0.03, sat((D - 1.1) / 3)), T = lerp(0.55, 0.3, sat((this.t - this.cibleAt) / 0.7)) + 0.3 * sat((abs(e) - 0.6) / 1.4);   // cible passée dans le dos : demi-tour sans coup de fouet
      this.lacet.x = this.yaw; this.yaw = this.lacet.angle(abs(e) > zone ? but - Math.sign(e) * zone : this.yaw, T, dt);
      const haut = atan2(ty + verrou.height * 0.95 - (s.y + 1.5), D + d), dessus = 1.9 + (1.9 - (ty - s.y + verrou.height * 0.55)) * (d / max(1.5, D)) * 0.8 - this.haut.x;   // assez haut pour voir une cible basse par-dessus le casque
      this.tangage.x = this.pitch; this.pitch = clamp(this.tangage.vers(min(REPOS + 0.03 + clamp(haut, -0.7, 0.7) * 0.5, -Math.asin(clamp(dessus / d, -0.5, 0.4))) + this.ecY, 0.32, dt), BAS, HAUT);
      grand = verrou.height; ecart = D;
    } else {
      this.cible = 0; this.ecX = this.ecY = 0;
      this.guide(dt, sim, p, mode, vh, k);
    }

    // ── cadrage voulu
    const b = this.boss ? sim.actors.get(this.boss) : undefined; if (b?.dead || (this.boss && !b)) this.boss = 0;
    if (b && pied) { grand = max(grand, b.height * 0.85); ecart ||= hypot(b.pos.x - s.x, b.pos.z - s.z); }
    const combat = p.combatUntil > sim.time, allure = p.loco === 'sprint' ? 1 : 0, zr = R.distance;
    let D: number, H: number, L = 0, F = R.champ;
    if (vol) { const q = sat((v - 14) / 51); D = zr * 1.7 + 4.5 + 3 * q; H = 5; F += (4 + 17 * q ** 1.4) * M; }
    else if (mode === 'dragon') { D = zr * 1.6 + 3.4; H = 4; }
    else if (mode === 'cheval') { const q = sat((vh - 6) / 10); D = zr * 1.3 + 0.7 + 0.8 * q; H = 2.3; L = 0.25; F += 8 * q * M; }
    else if (mode === 'mort') { D = max(5.5, zr * 1.15); H = 0.9; F -= 4 * M; }
    else {
      D = zr * (1 + (combat ? 0.12 + 0.07 * min(3, max(0, this.foule - 1)) : 0)) + clamp(grand - 2, 0, 5) * 0.3 + (grand > 2 ? clamp(grand * 1.75 - ecart, 0, 7) * 0.3 : 0) + min(ecart, 12) * 0.07 + 0.25 * allure;
      if (sim.weapon.ranged && combat && !verrou) D *= 0.93;
      H = 1.62 + clamp(grand - 2, 0, 5) * 0.06; L = lerp(0.5, 0.2, sat((zr - 2.6) / 5.9)) * (verrou ? 1.8 : sim.weapon.ranged ? 1.35 : 1);
      F += (4 * allure + (b ? 3 : 0)) * M;
    }
    // de haut : un peu de recul ; de dessous : la caméra s'avance au lieu de racler le sol
    if (this.pitch < -0.3 && !vol) D *= 1 + 0.22 * doux((-this.pitch - 0.3) / 0.8);
    else if (this.pitch > 0) { H += 0.18 * doux(this.pitch / 0.6); D = min(D, max(1.1, (H - 0.45) / sin(max(0.05, this.pitch)))); }
    L *= R.epaule;
    const tr = this.t - this.modeAt < 1.2 ? 0.75 : 0.42;                       // monter en selle, décoller : transition plus ample
    if (neuf) { this.dist.pose(D); this.haut.pose(H); this.lat.pose(L); this.champ.pose(F); this.leve.pose(0); this.ouvert.pose(1); this.souple.pose(1); this.latLibre = 1; this.lacet.pose(0); this.tangage.pose(0); this.auto.pose(0); this.roulis.pose(0); this.tasse.pose(0); this.neuf = false; }
    else { this.dist.vers(D, tr, dt); this.haut.vers(H, tr, dt); this.lat.vers(L, 0.45, dt); this.champ.vers(F, vol ? 0.7 : 0.45, dt); }

    // ── roulis : penche avec le virage
    const virage = sim.dt > 0 ? wrap(p.yaw - p.prevYaw) / sim.dt : 0;
    this.roulis.vers((vol ? clamp(virage * 0.17, -0.27, 0.27) * sat(v / 30) : mode === 'cheval' ? clamp(virage * 0.022, -0.05, 0.05) * sat(vh / 12) : 0) * M, vol ? 0.7 : 0.35, dt);
    this.zoom.vers(this.t < this.zoomFin ? this.zoomBut * M : 0, this.t < this.zoomFin ? this.zoomT : 0.45, dt);
    this.kx.vers(0, 0.2, dt); this.ky.vers(0, 0.2, dt); this.tasse.vers(0, 0.28, dt);
    if (!Number.isFinite(this.pitch + this.yaw)) { this.yaw = p.yaw; this.pitch = REPOS; }

    this.place(dt, sim, mode, neuf);
    if (pied) this.converge(dt, sim); else this.corrX = this.corrY = 0;
    this.assiste(sim, k);
    this.vise();

    // ── secousses : bruit, au carré de la force ; vibration de l'air au-delà de 45 m/s
    this.secousse = max(0, this.secousse - this.chute * dt);
    const f = (this.secousse ** 2 + (vol ? 0.05 * sat((v - 45) / 20) : 0)) * M, n = this.t * 15;
    this.e.set(this.vueY + this.ky.x * M + bruit(n, 1) * 0.034 * f, this.yaw + Math.PI + this.kx.x * M + bruit(n, 2) * 0.034 * f, this.roulis.x + bruit(n, 3) * 0.045 * f);
    this.q.setFromEuler(this.e); this.pos.y += bruit(n, 4) * 0.07 * f + this.tasse.x * M;
    let fov = this.champ.x + this.zoom.x;
    if (this.plan) fov = this.cinematique(dt, sim, k, fov);

    const c = this.cam; c.position.copy(this.pos); c.quaternion.copy(this.q);
    if (abs(c.fov - fov) > 0.005) { c.fov = fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }

  /** Sans verrouillage : la caméra se replace d'elle-même derrière la course, seulement si le joueur n'y touche pas. */
  private guide(dt: number, sim: Sim, p: Actor, mode: Mode, vh: number, k: number) {
    let but = 0, repos = 0;
    if (this.recadre > 0) {                                                    // boss déjà connu : la vue se tourne vers lui
      const b = sim.actors.get(this.boss); this.recadre -= dt; this.auto.pose(0);
      if (b && this.inactif > 0.1) { this.lacet.x = this.yaw; this.yaw = this.lacet.angle(atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z), 0.4, dt); }
      return;
    }
    if (mode === 'mort') { this.yaw = wrap(this.yaw + 0.13 * dt); this.pitch += (-0.5 - this.pitch) * (1 - exp(-dt / 1.6)); return; }
    const vol = mode === 'vol', monte = mode !== 'pied', attend = this.inactif - (monte ? (this.stick ? 0.45 : 1) : 0.6), suitCap = this.R.recentrage && attend > 0 && vh > 3.5 && (monte || (this.stick && p.combatUntil < sim.time));
    if (suitCap) {
      const cap = monte ? p.prevYaw + wrap(p.yaw - p.prevYaw) * k : atan2(p.vel.x, p.vel.z), e = wrap(cap - this.yaw);
      but = sin(e) * (vol ? 1.7 : monte ? 1.5 : 0.85) * doux(attend / 0.8);    // course vers la caméra : aucun demi-tour forcé
      if (vol) repos = clamp(p.pitch * 0.55 - 0.12, -0.42, 0.3);
      else if (this.stick) { const s = this.s, X = sin(this.yaw), Z = cos(this.yaw), g = sim.space; repos = clamp(REPOS + Math.atan((g.heightAt(s.x + X * 5, s.z + Z * 5) - g.heightAt(s.x - X * 2, s.z - Z * 2)) / 7) * 0.6, -0.6, 0.12); }
      if (vol || this.stick) this.pitch += (repos - this.pitch) * (1 - exp((-dt * doux(attend / 0.8)) / 1.1));
    }
    this.yaw = wrap(this.yaw + this.auto.vers(but, this.inactif === 0 ? 0.08 : 0.3, dt) * dt);
  }
  private compte(sim: SimApi) {
    this.fouleAt = this.t + 0.25; let n = 0; const p = sim.player;
    for (const a of sim.actors.values()) if (a.faction === 'ennemi' && !a.dead && a.combatUntil > sim.time && hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 14) n++;
    this.foule = n;
  }

  // ───────────── Position : épaule, relief, obstacles
  private vueY = 0;
  private rayon(sim: SimApi, x: number, y: number, z: number, dx: number, dy: number, dz: number, m: number) { const { a, d } = this; a.x = x; a.y = y; a.z = z; d.x = dx; d.y = dy; d.z = dz; return sim.space.ray(a, d, m); }
  private place(dt: number, sim: SimApi, mode: Mode, neuf: boolean) {
    const { h, s } = this, sp = sim.space, H = this.haut.x, vol = mode === 'vol';
    // de la tête du héros au pivot en retard : jamais de l'autre côté d'un mur après un dash
    let px = s.x, py = s.y + H, pz = s.z; const ty = h.y + H * 0.94; let vx = px - h.x, vy = py - ty, vz = pz - h.z, l = hypot(vx, vy, vz);
    if (l > 0.03) { const q = this.rayon(sim, h.x, ty, h.z, vx / l, vy / l, vz / l, l + 0.35); if (q < l + 0.35) { const c = max(0, q - 0.35) / l; px = h.x + vx * c; py = ty + vy * c; pz = h.z + vz * c; } }
    const S = sin(this.yaw), C = cos(this.yaw), sp_ = sin(this.pitch), cp = cos(this.pitch);
    // épaule : rentre vite si un mur la gêne, ressort lentement ; collée au héros, la vue passe par-dessus l'épaule et non dans sa nuque
    const pres = vol ? 0 : 1 - doux((this.distance - 0.4) / 1.3), sg = this.lat.x < 0 ? -1 : 1, lat = this.lat.x + sg * pres * 0.2, al = abs(lat);
    if (al > 0.02) { const r = this.rayon(sim, px, py, pz, -C * sg, 0, S * sg, al + 0.32), q = max(0, r - 0.32) / al; this.latLibre = q < this.latLibre ? min(max(q, this.latLibre - dt * 9), max(0, r - 0.08) / al) /* en douceur, mais jamais à travers le mur (dash) */ : min(q, this.latLibre + dt * 1.6); }
    px -= C * lat * this.latLibre; pz += S * lat * this.latLibre;
    // relief : la caméra monte par-dessus la pente qui la gênerait, en regardant un peu plus bas
    const D = this.dist.x * (1 + this.zoom.x * 0.011), reel = min(D, D * this.ouvert.x + 0.3), qx = px - S * cp * reel, qz = pz - C * cp * reel, sol = max(sp.heightAt(qx, qz), sp.waterAt(qx, qz)) + (vol ? 1.6 : sim.dungeon ? 0.42 : 0.66), manque = max(0, sol - (py - sp_ * reel));
    if (neuf) this.leve.pose(manque); else this.leve.vers(manque, manque > this.leve.x ? 0.12 : 0.55, dt);
    this.vueY = this.pitch - atan2(this.leve.x, reel) * 0.6;
    vx = -S * cp * D; vy = -sp_ * D + this.leve.x * (D / max(0.5, reel)); vz = -C * cp * D; l = hypot(vx, vy, vz); vx /= l; vy /= l; vz /= l;
    // obstacles : cinq rayons (centre et coins de l'image) pour la butée franche, quatre écartés pour s'approcher d'avance
    let libre = this.rayon(sim, px, py, pz, vx, vy, vz, l + MARGE);
    if (!vol) {
      const ux = -S * sp_ * COIN, uy = cp * COIN, uz = -C * sp_ * COIN;
      libre = min(libre, this.rayon(sim, px + ux, py + uy, pz + uz, vx, vy, vz, l + MARGE), this.rayon(sim, px - ux, py - uy, pz - uz, vx, vy, vz, l + MARGE),
        this.rayon(sim, px - C * COIN, py, pz + S * COIN, vx, vy, vz, l + MARGE), this.rayon(sim, px + C * COIN, py, pz - S * COIN, vx, vy, vz, l + MARGE));
      let gene = 0;
      for (let i = 0; i < 4; i++) { const w = (i & 1 ? 1 : -1) * (i < 2 ? 0.34 : 0.75), c = cos(w), n = sin(w); gene += (1 - this.rayon(sim, px, py, pz, vx * c + vz * n, vy, vz * c - vx * n, l) / l) * (i < 2 ? 0.42 : 0.2); }
      const but = 1 - min(0.65, gene); if (neuf) this.souple.pose(but); else this.souple.vers(but, but < this.souple.x ? 0.2 : 0.8, dt);
    } else this.souple.vers(1, 0.6, dt);
    const g = this.boss ? sim.actors.get(this.boss) : undefined; if (g && !g.dead && !vol) libre = min(libre, this.corps(g, px, py, pz, vx, vy, vz, l + MARGE));
    // butée : immédiate (on ne voit jamais l'intérieur d'un mur) ; retour lent, après une courte attente
    const butee = clamp((libre - MARGE) / l, 0, 1), but = min(butee, this.souple.x);
    if (neuf) this.ouvert.pose(but);
    else if (butee < this.ouvert.x) { this.ouvert.pose(butee); this.colle = 0.25; }
    else if ((this.colle -= dt) <= 0 || but < this.ouvert.x) { this.ouvert.vers(but, but < this.ouvert.x ? 0.1 : 0.55, dt); if (this.ouvert.x > butee) this.ouvert.pose(butee); }
    const d = (this.distance = l * this.ouvert.x);
    this.pos.set(px + vx * d, py + vy * d + pres * 0.32, pz + vz * d);
    if (!vol) this.contourne(dt, sim, px, py, pz, d, neuf);
    const bas = max(sp.heightAt(this.pos.x, this.pos.z), sp.waterAt(this.pos.x, this.pos.z)) + 0.45; if (this.pos.y < bas && !sim.dungeon) this.pos.y = bas;
  }
  private fins: Collider[] = []; private finsX = Infinity; private finsZ = 0; private ecart = new Ressort();
  /** Troncs, poteaux et étals ne coupent pas le rayon (la caméra sauterait à chaque arbre dépassé) : elle passe à côté, comme on penche la tête. En donjon, ils s'effacent. */
  private contourne(dt: number, sim: SimApi, px: number, py: number, pz: number, d: number, neuf: boolean) {
    const { h, pos: o } = this; if (sim.dungeon) return;
    if (hypot(h.x - this.finsX, h.z - this.finsZ) > 4) { this.finsX = h.x; this.finsZ = h.z; this.fins = sim.world.collidersNear(h.x, h.z, 14).filter((c) => c.h > 1.6 && (c.k === 'c' || max(c.hx, c.hz) < 1)); }
    const vx = o.x - px, vz = o.z - pz, L = hypot(vx, vz), S = vx / (L || 1), C = vz / (L || 1); let droite = 0, gauche = 0;
    if (L > 1) for (const c of this.fins) {
      const x = c.x - px, z = c.z - pz, t = x * S + z * C, e = x * C - z * S, r = c.k === 'c' ? c.r : max(c.hx, c.hz), Y = lerp(py, o.y, min(1, t / L)); if (Y < c.y || Y > c.y + c.h) continue;
      const f = t / L, b = ((r + 0.45 - abs(e)) / clamp(f, 0.5, 1)) * doux((f - 0.22) / 0.25) * doux((L + r + 1 - t) / 0.8); if (b <= 0) continue;      // plus l'obstacle est près du héros, plus il faut s'écarter pour le voir
      if (abs(e) < 0.06 ? this.ecart.x < 0 : e > 0) gauche = max(gauche, b); else droite = max(droite, b);
    }
    const lat = this.lat.x * this.latLibre, but = clamp(droite - gauche, -min(1.4, max(0, L * 0.45 + lat)), min(1.4, max(0, L * 0.45 - lat))) /* le héros reste dans le cadre */; if (neuf) this.ecart.pose(but); else this.ecart.vers(but, 0.24, dt);
    const g = this.ecart.x < 0 ? -1 : 1, q = min(abs(this.ecart.x), max(0, this.rayon(sim, o.x, o.y, o.z, C * g, 0, -S * g, abs(this.ecart.x) + 0.3) - 0.3)) * g; if (abs(q) > 0.001) { o.x += C * q; o.z -= S * q; }
    for (const c of this.fins) if (c.k === 'c' && o.y > c.y && o.y < c.y + c.h) { const x = o.x - c.x, z = o.z - c.z, l = hypot(x, z), R = c.r + 0.2; if (l < R && l > 1e-4) { o.x = c.x + (x / l) * R; o.z = c.z + (z / l) * R; } }     // jamais dans l'écorce
  }
  /** distance d'entrée du rayon dans le corps d'un boss */
  private corps(b: Actor, x: number, y: number, z: number, dx: number, dy: number, dz: number, m: number) {
    const r = b.radius * 1.15, ex = x - b.pos.x, ez = z - b.pos.z, A = dx * dx + dz * dz, B = ex * dx + ez * dz, c = ex * ex + ez * ez - r * r, q = B * B - A * c;
    if (c < 0 || q < 0 || A < 1e-6 || B > 0) return m;
    const t = (-B - Math.sqrt(q)) / A, Y = y + dy * t;
    return Y > b.pos.y && Y < b.pos.y + b.height ? min(m, t) : m;
  }

  /** Le héros vise ce qui est au centre de l'écran, bien que la caméra soit décalée sur son épaule. */
  private converge(dt: number, sim: SimApi) {
    const S = sin(this.yaw), C = cos(this.yaw), sp = sin(this.vueY), cp = cos(this.vueY), { pos: o, h } = this, av = this.distance + 0.4;   // on part du plan du héros, pas de la caméra
    let t = av + this.rayon(sim, o.x + S * cp * av, o.y + sp * av, o.z + C * cp * av, S * cp, sp, C * cp, 60);
    const a = sim.actors.get(sim.lockId || sim.softTargetId);
    if (a && !a.dead) { const dx = a.pos.x - o.x, dy = a.pos.y + a.height * 0.55 - o.y, dz = a.pos.z - o.z, D = hypot(dx, dy, dz); if ((dx * S * cp + dy * sp + dz * C * cp) / D > 0.985) t = min(t, D); }
    this.loin = 1 / lerp(1 / this.loin, 1 / max(av + 1.5, t), 1 - exp(-dt / 0.07));
    const X = o.x + S * cp * this.loin - h.x, Y = o.y + sp * this.loin - h.y - 1.7, Z = o.z + C * cp * this.loin - h.z;
    this.corrX = wrap(atan2(X, Z) - this.yaw); this.corrY = atan2(Y, hypot(X, Z)) - this.pitch;
  }

  /** Aide à la visée de la manette : le stick freine sur un ennemi, et la vue accompagne une partie de son mouvement. */
  private assiste(sim: SimApi, k: number) {
    const a = sim.softTargetId && !sim.lockId && this.stick && this.mode === 'pied' && !this.plan ? sim.actors.get(sim.softTargetId) : undefined;
    this.frein = 1; if (!a || a.dead || this.R.assistance <= 0) { this.douceId = 0; return; }
    const o = this.pos, dx = lerp(a.prev.x, a.pos.x, k) - o.x, dz = lerp(a.prev.z, a.pos.z, k) - o.z, dy = lerp(a.prev.y, a.pos.y, k) + a.height * 0.55 - o.y, D = hypot(dx, dz), ang = atan2(dx, dz);
    const demi = atan2(a.radius + 0.3, D), e = hypot(wrap(ang - this.yaw), (atan2(dy, D) - this.vueY) * 0.6), w = (1 - doux((e - demi) / (demi * 1.6 + 0.04))) * this.R.assistance;
    this.frein = 1 - 0.5 * w;
    if (a.id === this.douceId && (this.inactif < 0.4 || hypot(sim.player.vel.x, sim.player.vel.z) > 1)) this.yaw = wrap(this.yaw + clamp(wrap(ang - this.douceAng), -0.05, 0.05) * 0.55 * w);
    this.douceId = a.id; this.douceAng = ang;
  }

  // ───────────── Plans de cinéma, fondus avec la vue du jeu
  private cinematique(dt: number, sim: SimApi, k: number, fov: number): number {
    const p = this.plan!, { a } = p, { h } = this; p.t += dt;
    if (p.t > p.dur || a.dead || (p.genre === 'boss' && !sim.actors.has(a.id))) p.sort = true;
    if (p.genre === 'ouverture' && hypot(sim.player.vel.x, sim.player.vel.z) > 1) p.sort = true;
    p.k = p.sort ? p.k - dt / (p.genre === 'boss' ? 0.75 : p.genre === 'dialogue' ? 0.55 : p.cote) : min(1, p.k + dt / (p.genre === 'boss' ? 0.85 : 0.7));
    if (p.k <= 0) { this.plan = null; return fov; }
    const ax = lerp(a.prev.x, a.pos.x, k), ay = lerp(a.prev.y, a.pos.y, k), az = lerp(a.prev.z, a.pos.z, k), q = this.pos2; let F: number, vx: number, vy: number, vz: number;
    if (p.genre === 'boss') {
      // contre-plongée au ras du sol : en pied, puis la caméra s'avance vers son visage ; la vue du jeu se tourne vers lui pendant ce temps
      const H = a.height, D = hypot(h.x - ax, h.z - az), av = doux(p.t / 2.3), ang = atan2(h.x - ax, h.z - az) + this.R.epaule * (0.62 - 0.3 * p.t), Y = ay + H * 0.5, y = ay + 0.5 + H * 0.06 * av, voulu = max(H, a.radius * 2) * lerp(1.7, 1.05, av) + a.radius * 0.8 + max(0, a.radius - H * 0.35) * H * 0.8;   // bête longue ou large : son cou et ses pattes dépassent
      let ex = sin(ang) * voulu, ey = y - Y, ez = cos(ang) * voulu; const l = hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
      const d = max(a.radius + 1, min(l, this.rayon(sim, ax, Y, az, ex, ey, ez, l + 0.3) - 0.3)); q.set(ax + ex * d, Y + ey * d, az + ez * d); F = 46;
      vx = ax; vy = ay + H * lerp(0.52, 0.66, av); vz = az;
      if (D > 0.5) { this.lacet.x = this.yaw; this.yaw = this.lacet.angle(atan2(ax - h.x, az - h.z), 0.4, dt); this.pitch += (REPOS + 0.03 - this.pitch) * (1 - exp(-dt / 0.3)); }
      if (p.t > 0.55 && !p.cri) { p.cri = true; this.tremble(0.55, 1.4); }
    } else if (p.genre === 'ouverture') {
      // de haut et de loin, dans l'axe du regard : la vue descend et s'approche pendant que l'horizon reste à l'image
      const u = 1 - exp(-p.t * 0.5), S = sin(this.yaw), C = cos(this.yaw), y = h.y + 1.7, r0 = lerp(17, 9, u), h0 = lerp(9.5, 5, u); let ex = -S * r0 - C * 3.2 * this.R.epaule, ey = h0, ez = -C * r0 + S * 3.2 * this.R.epaule; const l = hypot(ex, ey, ez); ex /= l; ey /= l; ez /= l;
      const d = min(l, max(2, this.rayon(sim, h.x, y, h.z, ex, ey, ez, l + 0.5) - 0.5)); q.set(h.x + ex * d, max(y + ey * d, sim.space.heightAt(h.x + ex * d, h.z + ez * d) + 1.5), h.z + ez * d); F = 50;
      vx = q.x + S * 40; vy = q.y - 40 * lerp(0.13, 0.2, u); vz = q.z + C * 40;
    } else {
      const D = max(1.6, hypot(ax - h.x, az - h.z)), fx = (ax - h.x) / D, fz = (az - h.z) / D, y = h.y + 1.68, balance = sin(p.t * 0.35) * 0.04;
      const place = (c: number) => { const ex = -fx * 0.65 - fz * c, ez = -fz * 0.65 + fx * c /* assez de côté pour qu'une grosse armure ne cache pas l'habitant */, l = hypot(ex, ez), r = this.rayon(sim, h.x, y, h.z, ex / l, 0, ez / l, l + 0.25); q.set(h.x + (ex / l) * min(l, max(0.35, r - 0.25)), y, h.z + (ez / l) * min(l, max(0.35, r - 0.25))); return r; };
      /** place libre de ce côté ; un poteau devant l'habitant le disqualifie presque */
      const note = (c: number) => { const r = min(1.6, place(c)); return this.fins.some((o) => { const x = ax - q.x, z = az - q.z, l = hypot(x, z), X = o.x - q.x, Z = o.z - q.z, t = (X * x + Z * z) / l; return t > 0 && t < l && abs(X * z - Z * x) / l < (o.k === 'c' ? o.r : max(o.hx, o.hz)) + 0.35; }) ? r * 0.3 : r; };
      if (!p.cote) { const a = note(this.R.epaule), b = note(-this.R.epaule); p.cote = a >= b ? this.R.epaule : -this.R.epaule; p.seul = max(a, b) < 1; }
      if (p.seul) q.set(h.x + fx * 0.5 + fz * 0.3 * p.cote, y, h.z + fz * 0.5 - fx * 0.3 * p.cote); else place(p.cote);      // adossé à un mur : l'habitant seul, vu par les yeux du héros
      q.x += -fz * balance; q.z += fx * balance; q.y += balance * 0.4; F = 36;
      vx = ax; vy = ay + a.height * 0.75; vz = az;                              // le visage dans le tiers haut : la feuille du dialogue tient le bas de l'écran
    }
    const dx = vx - q.x, dy = vy - q.y, dz = vz - q.z; this.e.set(atan2(dy, hypot(dx, dz)), atan2(dx, dz) + Math.PI, bruit(this.t * 0.4, 7) * 0.006); this.q2.setFromEuler(this.e);
    const m = doux(p.k), arc = p.genre === 'boss' ? sin(m * Math.PI) * 1.1 : 0;     // le travelling contourne la tête du héros
    this.pos.lerp(q, m); this.pos.x -= cos(this.yaw) * arc * this.R.epaule; this.pos.z += sin(this.yaw) * arc * this.R.epaule; this.pos.y += arc * 0.45;
    this.q.slerp(this.q2, m);
    return lerp(fov, F, m);
  }
}
