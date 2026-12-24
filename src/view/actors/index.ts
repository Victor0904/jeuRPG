// Tous les corps visibles : héros, habitants, échos, monstres, boss, montures. Crée, interpole, ralentit au loin et retire les acteurs de la simulation.
//   const acteurs = new ActorsSystem(); stage.add(acteurs) ; createVfx({ corps: (id) => acteurs.corps(id) })
import * as THREE from 'three';
import type { Sim } from '../../sim/sim';
import type { Actor, DungeonId, Rank, SimEvent } from '../../sim/types';
import type { DungeonData, Npc, WorldData } from '../../world/types';
import { MONSTERS } from '../../data/monsters';
import type { Body, ViewCtx, ViewSystem } from '../types';
import { angle } from './anime';
import { biblisHeros, chargeFonds } from './bibliotheques';
import { GardeRobe, lookJoueur, lookPnj, type HeroLook } from './garderobe';
import { ALLURES, GARDE, GESTES } from './gestes';
import { HeroBody } from './hero';
import { Modeles, MonsterBody, ObjetBody, type Modele } from './monstre';
import { LISIBLE } from './materiau';
import type { Bibliotheque } from './rig';

export { HeroBody } from './hero';
export { MonsterBody, Modeles } from './monstre';
export { lookJoueur, lookPnj, PEAUX, CHEVEUX, YEUX, NB_COIFFURES, NB_BARBES, type HeroLook } from './garderobe';
export { Vitrine } from './vitrine';

const AURA: Partial<Record<Rank, [string, number]>> = { elite: ['#ffb347', 0.5], rare: ['#58a6ff', 0.7], ultra: ['#c45cff', 0.8] };
const PORTEE = 170, NB_OMBRES = 160, LOT = 8;
interface Entree { id: number; a: Actor; b: HeroBody | MonsterBody | ObjetBody | null; h: HeroBody | null; m: MonsterBody | null; cle: string; ne: number; vu: number; parti: number; voile: number; terre: number; cap: number; eclat: number; etat: string; signeT: number; sol: (x: number, z: number) => number }

export class ActorsSystem implements ViewSystem {
  name = 'acteurs'; ctx!: ViewCtx; garde!: GardeRobe; bibs!: Map<string, Bibliotheque>; modeles!: Modeles;
  /** temps CPU de la dernière mise à jour (ms) */
  ms = 0;
  private e = new Map<number, Entree>(); private partants: Entree[] = []; private sim: Sim | null = null; private image = 0; private reserve = new Map<string, MonsterBody[]>();
  private monture: { cle: string; b: MonsterBody | null } | null = null; private sortantes: { b: MonsterBody; t: number }[] = []; private tangage = 0; private roulis = 0; private lookT = 0; private lookCle = ''; private depuisSol = 0;
  private ombres!: THREE.InstancedMesh; private oA!: THREE.InstancedBufferAttribute; private champ = new THREE.Frustum(); private n = 0;

  async init(ctx: ViewCtx) {
    this.ctx = ctx; const fonds = await chargeFonds(ctx.assets); this.garde = new GardeRobe(ctx); this.modeles = new Modeles(ctx, fonds);
    await Promise.all([this.garde.init(fonds.source), this.modeles.init()]); this.bibs = biblisHeros(fonds, this.garde); this.creeOmbres(); this.creeSignes(); ctx.scene.add(this.ombres, this.signes);
    const courants = [...ALLURES.map((x) => x.clip), 'Idle_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Death01', 'Swim_Fwd_Loop', 'Swim_Idle_Loop', ...Object.values(GARDE).flatMap((g) => [g.repos, ...(g.course ? [g.course] : [])]), ...Object.values(GESTES).flatMap((t) => Object.values(t).flatMap((g) => [g.clip, ...(g.suite ? [g.suite] : [])]))];
    this.chauffe = Promise.all([...this.bibs.values()].map((b) => b.chauffe(courants, this.tache))).then(() => {});
  }
  private chauffe: Promise<void> = Promise.resolve(); private tache = (f: () => void) => this.ctx.tache ? this.ctx.tache(f) : Promise.resolve(f());
  corps(id: number): Body | undefined { return this.e.get(id)?.b ?? undefined; }
  get joueur(): HeroBody | null { return this.sim ? this.e.get(this.sim.player.id)?.h ?? null : null; }

  /** changement de lieu : modèles, textures et shaders des créatures attendues, prêts avant l'affichage */
  async enter(space: 'monde' | DungeonId, _d: WorldData | DungeonData, sim: Sim) {
    this.sim = sim; await this.chauffe; const p = sim.player.pos, noms = new Set<string>();
    if (space === 'monde') { for (const z of sim.world.spawns ?? []) if (Math.hypot(z.x - p.x, z.z - p.z) < 700) z.monsters.forEach((m) => noms.add(m)); } else for (const d of Object.values(MONSTERS)) if (d.dungeons?.includes(space as DungeonId)) noms.add(d.id);
    for (const a of sim.actors.values()) if (a.kind !== 'pnj' && a.kind !== 'joueur') noms.add(a.defId);
    const l = await Promise.all([...Object.values(sim.state.mounts).map((m) => (typeof m === 'string' && this.modeles.fiches[m] ? this.modeles.charge(m) : null)), ...[...noms].map((n) => { const d = MONSTERS[n]; return d && !d.decor ? this.modeles.charge(d.model, d.tint) : null; })]);
    await Promise.all([...new Set(l)].map(async (m) => { if (m) this.rendre(await this.corpsDe(m)); }));
    this.synchro(sim); await Promise.race([Promise.all([...this.e.values()].map((x) => this.attente.get(x.id))), new Promise((ok) => setTimeout(ok, 8000))]);
  }
  private attente = new Map<number, Promise<void>>();
  /** un corps de ce modèle, prêt à dessiner : rangé dans la réserve, ou fabriqué, clips adaptés, programmes et textures sur la carte */
  private async corpsDe(m: Modele): Promise<MonsterBody> {
    const dispo = this.reserve.get(cleM(m))?.pop(); if (dispo) { dispo.rajeunit(); return dispo; }
    await m.bib.chauffe([...Object.values(m.fiche.clips), ...Object.values(m.fiche.maison ?? {}), ...(m.fiche.entree ? [m.fiche.entree] : [])], this.tache);
    let b!: MonsterBody; await this.tache(() => { b = new MonsterBody(this.ctx, m); }); await this.chauffeCorps(b.root); return b;
  }
  private async chauffeCorps(o: THREE.Object3D) { await this.ctx.prechauffe?.(o).catch((e) => console.warn('préchauffe', e)); }

  update(dt: number, sim: Sim, alpha: number) {
    const t0 = performance.now(); this.sim = sim; this.image++; this.n = this.nS = 0; const { camera } = this.ctx; this.synchro(sim); this.apparence(dt, sim);
    const { uAmbient: { value: amb }, uNight } = this.ctx.shared, mx = Math.max(amb.r, amb.g, amb.b, 1e-3), f = sim.dungeon ? 0.55 : 0.1 + 0.18 * uNight.value; LISIBLE.value.copy(amb).multiplyScalar(1 / mx).lerp(BLANC, 0.4).multiplyScalar(f);
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.champ.setFromProjectionMatrix(M);
    for (const x of this.e.values()) this.maj(x, dt, sim, alpha);
    for (let i = this.partants.length - 1; i >= 0; i--) { const x = this.partants[i]; x.parti += dt; x.b?.dissout(Math.min(1, x.parti / 0.7)); if (x.parti > 0.75) { this.range(x); this.partants.splice(i, 1); } }
    for (let i = this.sortantes.length - 1; i >= 0; i--) { const s = this.sortantes[i]; s.t += dt; s.b.effets.uOpac.value = Math.max(0, 1 - s.t / 0.45); s.b.anim(dt); if (s.t > 0.45) { this.rendre(s.b); this.sortantes.splice(i, 1); } }
    this.signes.count = this.nS; this.signes.visible = this.nS > 0; if (this.nS) { this.signes.instanceMatrix.needsUpdate = true; this.sA.needsUpdate = true; }
    this.ombres.count = this.n; this.ombres.visible = this.n > 0; if (this.n) { this.ombres.instanceMatrix.needsUpdate = true; this.oA.needsUpdate = true; }
    this.ms = performance.now() - t0;
  }

  onEvent(e: SimEvent, sim: Sim) {
    if (e.t === 'degats') {
      const d = this.e.get(e.dst), joueur = e.dst === sim.player.id; if (d?.b && (e.amount > 0 || e.blocked)) this.frappe(d, e.src, e.blocked ? '#ffd890' : joueur ? '#ff4a38' : '#fff0d8', e.crit || e.heavy ? 0.2 : 0.12, sim);
      if ((e.heavy || e.crit) && (e.src === sim.player.id || joueur)) { d?.h?.anime.gele(0.06); d?.m?.anime.gele(0.07); if (!joueur) this.e.get(e.src)?.h?.anime.gele(e.heavy ? 0.075 : 0.045); }
    } else if (e.t === 'evite' && e.perfect) this.e.get(e.dst)?.b?.flash('#ffe9a8', 0.3);
    else if (e.t === 'niveau') { const j = this.joueur; j?.flash('#ffd166', 0.9); j?.anime.joue({ clip: 'Joie_Saut', imp: 0.5 }, 1.2); }
    else if (e.t === 'rompu') this.e.get(e.id)?.b?.flash('#ffc04a', 0.5);
    else if (e.t === 'soin' && e.amount > 0 && e.dst === sim.player.id) this.joueur?.flash('#8cff8a', 0.18);
    else if (e.t === 'monture' && e.id === sim.player.id) this.chevauche(sim, e.mount);
    else if (e.t === 'telegraphe' && e.kind !== 'refuge') this.e.get(e.src)?.m?.annonce(sim.time, e.delay);
  }
  /** éclat bref à l'endroit touché, jamais sur tout le corps ; plus rare sur les grandes créatures, que les coups répétés blanchissaient */
  private frappe(x: Entree, src: number, couleur: string, dur: number, sim: Sim) {
    const { a } = x, s = sim.actors.get(src), t = sim.time, gros = a.height > 2.6 || a.radius > 1.1; if (t - x.eclat < (gros ? 0.2 : 0.09) && t >= x.eclat) return; x.eclat = t;
    if (!s || a === sim.player) { x.b!.flash(couleur, dur); return; }
    const dx = a.pos.x - s.pos.x, dz = a.pos.z - s.pos.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - a.radius * 0.8) / d;
    x.b!.flash(couleur, dur, IMPACT.set(s.pos.x + dx * k, a.pos.y + Math.min(a.height * 0.9, Math.max(a.height * 0.25, s.pos.y + s.height * 0.62 - a.pos.y)), s.pos.z + dz * k, Math.min(1.5, Math.max(0.55, a.height * 0.45))));
  }

  // ───────────── création et retrait
  private synchro(sim: Sim) {
    for (const a of sim.actors.values()) { let x = this.e.get(a.id); if (!x || x.a !== a) { if (x) this.retire(x); if (a.defId === 'piege') continue; if (a !== sim.player && this.loin(a) > PORTEE * PORTEE) continue; x = this.naissance(a, sim); } x.vu = this.image; }
    for (const x of this.e.values()) if (x.vu !== this.image && this.image > 0) this.retire(x);
  }
  private loin(a: Actor) { const c = this.ctx.camera.position; return (a.pos.x - c.x) ** 2 + (a.pos.z - c.z) ** 2; }
  private naissance(a: Actor, sim: Sim): Entree {
    const x: Entree = { id: a.id, a, b: null, h: null, m: null, cle: '', ne: 0, vu: this.image, parti: 0, voile: 1, terre: 0, cap: a.yaw, eclat: -1, etat: '', signeT: 9, sol: () => 0 };
    // hauteur du sol sous un point du corps, relative à ses pieds
    x.sol = (px, pz) => { const r = x.h?.root ?? x.m?.root; if (!r || !this.sim) return 0; const s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y), k = r.scale.x; return (this.sim.space.heightAt(r.position.x + (px * c + pz * s) * k, r.position.z + (pz * c - px * s) * k) - r.position.y) / k; };
    this.e.set(a.id, x); const p = this.incarne(x, sim).catch((e) => { console.warn('acteur sans corps', a.defId, e); setTimeout(() => { if (this.e.get(a.id) === x) this.e.delete(a.id); }, 3000); }).finally(() => this.attente.delete(a.id)); this.attente.set(a.id, p); return x;
  }
  private async incarne(x: Entree, sim: Sim) {
    const a = x.a, npc = a.ai.npc as Npc | undefined, d = MONSTERS[a.defId]; let look: HeroLook | null = null;
    if (a.kind === 'joueur' || a.kind === 'echo') look = lookJoueur(sim.state); else if (npc) look = lookPnj(npc.look, graine(npc.id));
    if (look) { const h = await HeroBody.create(this.ctx, this.garde, this.bibs, look); if (a.kind === 'pnj') h.degaine = false; if (a.kind === 'echo') { h.effets.uAura.value.set(0.35, 0.75, 1, 1.4); } await this.chauffeCorps(h.root); this.pret(x, (x.h = h)); return; }
    const def = d ?? (sim.actors.get(a.id) as any)?.def; if (!def) return;
    if (def.decor) { const o = await ObjetBody.create(this.ctx, def); await this.chauffeCorps(o.root); this.pret(x, o); return; }
    const m = await this.modeles.charge(def.model, def.tint); if (!m) { if (this.modeles.fiches[def.model]) throw new Error('modèle illisible'); return; }
    const b = (x.m = await this.corpsDe(m)), au = AURA[a.rank]; b.taille(a.height); if (au) { COUL.set(au[0]); b.effets.uAura.value.set(COUL.r, COUL.g, COUL.b, au[1]); } this.pret(x, b);
  }
  private pret(x: Entree, b: NonNullable<Entree['b']>) { if (this.e.get(x.id) !== x) { x.b = b; this.range(x); return; } x.b = b; x.ne = 0; if ('effets' in b) b.effets.uOpac.value = 0; this.ctx.scene.add(b.root); }
  private retire(x: Entree) { this.e.delete(x.id); if (!x.b) return; if (x.a.dead && x.b.effets.uDiss.value >= 0.99) this.range(x); else { x.parti = 0; this.partants.push(x); } }
  private range(x: Entree) { if (x.m) this.rendre(x.m); else x.b?.dispose(); x.b = x.h = x.m = null; }
  private rendre(b: MonsterBody) { b.root.removeFromParent(); const k = cleM(b.modele), l = this.reserve.get(k) ?? []; this.reserve.set(k, l); if (l.length < LOT) l.push(b); else b.dispose(); }

  // ───────────── une image d'un acteur
  private maj(x: Entree, dt: number, sim: Sim, alpha: number) {
    const { a, b } = x; if (!b) return; const cam = this.ctx.camera.position, now = sim.time - (1 - alpha) * sim.dt, r = b.root, joueur = a === sim.player;
    r.position.set(a.prev.x + (a.pos.x - a.prev.x) * alpha, a.prev.y + (a.pos.y - a.prev.y) * alpha, a.prev.z + (a.pos.z - a.prev.z) * alpha); r.rotation.y = a.prevYaw + angle(a.yaw - a.prevYaw) * alpha;
    const enVol = !!x.m?.bete && a.loco === 'dragon_vol'; let ro = 0; if (a.kind === 'boss') { const e = angle(r.rotation.y - x.cap); x.cap += e * Math.min(1, dt * (enVol ? 4 : 14)); r.rotation.y = x.cap; if (enVol) ro = Math.max(-0.7, Math.min(0.7, -e * 0.9)); }     // une grande bête ne pivote pas d'un coup
    // un volant abattu tombe ; un ver plongé s'enfonce ; un corps caché n'est plus dessiné
    if (a.dead && !joueur && !a.onGround) { const g = sim.space.heightAt(r.position.x, r.position.z); if (r.position.y > g) r.position.y = Math.max(g, r.position.y - 7 * (now - a.diedAt) ** 2); }
    let voile = 1, terre = 0; if (x.h || x.m) for (const s of a.statuses) if (s.def.stealth) { if (s.def.id === 'm_enfoui') terre = 1; else voile = Math.min(voile, s.def.hidden ? 0 : a.faction === 'heros' ? 0.42 : 0.12); }
    x.voile += (voile - x.voile) * Math.min(1, dt * 9); x.terre = Math.max(0, Math.min(1, x.terre + (terre ? dt / 0.5 : -dt / 0.3))); r.position.y += (x.m?.descente ?? 0) - x.terre * x.terre * a.height * 1.3;
    const d = r.position.distanceTo(cam), ef = b.effets; x.ne += dt; r.visible = d < PORTEE && x.voile > 0.03 && x.terre < 1;
    // apparition en fondu tramé, camouflage, éloignement
    let op = Math.min(1, x.ne / 0.4) * Math.min(1, (PORTEE - d) / 14); op *= x.voile * (1 - x.terre); if (a.kind === 'echo') op *= 0.72; if (joueur) { V.copy(r.position).y += a.height * 0.9; op *= Math.min(1, Math.max(0.12, (V.distanceTo(cam) - 0.45) / 0.65)); } ef.uOpac.value = op;
    if (a.dead && !joueur) { const n = now - a.diedAt, boss = a.rank === 'boss', [de, du] = a.kind === 'familier' || b instanceof ObjetBody ? [0.15, 0.8] : boss ? [9.5, 3.6] : [3.1, 2.4]; b.dissout(Math.min(1, Math.max(0, (n - de) / du))); } else if (joueur && ef.uDiss.value) b.dissout(0);
    if (b instanceof ObjetBody) { b.update(dt); r.updateMatrix(); r.updateMatrixWorld(true); this.pose(r.position, a.radius * 1.25, op, sim); return; }
    // cadence : pleine près de la caméra, espacée au loin ou hors champ
    S.center.copy(r.position); S.center.y += a.height * 0.5; S.radius = Math.max(1.5, a.height * 1.4); const vu = this.champ.intersectsSphere(S), gros = a.height > 3 ? 1.8 : 1; const pas = joueur ? 1 : !vu ? (d < 30 ? 3 : 8) : d < 26 * gros ? 1 : d < 48 * gros ? 2 : d < 85 * gros ? 3 : 5; b.anime_ = (this.image + a.id) % pas === 0;
    if (!joueur) b.detail(d > 60 * gros ? 2 : d > 30 * gros ? 1 : 0, d < 60 * gros && op > 0.5); if (x.m) this.signale(x, dt, r.position, d, op);
    const c = b.c; this.regarde(x, dt, sim, r.position, d); c.sol = d < 24 && c.mode === 'pied' && a.onGround ? x.sol : null;
    if (joueur) ef.uAura.value.set(1, 0.93, 0.8, this.monture?.b ? (a.loco === 'cheval' ? 0.18 : 0.32) : 0);       // un liseré clair détache le cavalier de sa monture
    if (joueur && this.monture?.b) { this.monte(x.h!, a, dt, now, sim); this.pose(this.monture.b.root.position, a.loco === 'cheval' ? 1.15 : 2.4, 1, sim); return; }
    r.rotation.order = 'YXZ'; r.rotation.x = 0; r.rotation.z = ro; b.update(dt, a, now, alpha); if (d < 70) this.pose(r.position, Math.max(0.34, a.radius) * 1.3, op * (1 - ef.uDiss.value), sim);
  }
  private regarde(x: Entree, dt: number, sim: Sim, p: THREE.Vector3, d: number) {
    const a = x.a, c = (x.h ?? x.m)!.c; if (d > 40) { c.regard = false; return; }
    let t = a.targetId ? sim.actors.get(a.targetId) : undefined; if (a === sim.player && !t) t = sim.actors.get(sim.lockId || sim.softTargetId); if (a.kind === 'pnj') { const j = sim.player; if ((j.pos.x - a.pos.x) ** 2 + (j.pos.z - a.pos.z) ** 2 < 30) t = j; }
    c.regard = !!t && !t.dead && t !== a; if (!c.regard) return; const dx = t!.pos.x - p.x, dz = t!.pos.z - p.z, l = Math.hypot(dx, dz); c.regardYaw = angle(Math.atan2(dx, dz) - x.b!.root.rotation.y); c.regardPitch = -Math.atan2(t!.pos.y + t!.height * 0.85 - (p.y + a.height * 0.9), Math.max(0.6, l)); void dt;
  }

  // ───────────── le joueur
  /** armure, arme, transmogrification ou coiffure changées : le corps suit dans l'image */
  private apparence(dt: number, sim: Sim) {
    if ((this.lookT -= dt) > 0) return; this.lookT = 0.15; const l = lookJoueur(sim.state), k = JSON.stringify(l), h = this.joueur; if (!h || k === this.lookCle) return; if (this.lookCle) { h.setLook(l, this.bibs).then(() => h.flash('#fff2cf', 0.25), () => { this.lookCle = '?'; this.lookT = 2; }); } this.lookCle = k;
    const m = a_monte(sim); if (m && !this.monture) this.chevauche(sim, m);
  }
  private async chevauche(sim: Sim, m: 'cheval' | 'dragon' | null) {
    if (this.monture?.b) { const b = this.monture.b; b.effets.uOpac.value = 1; this.sortantes.push({ b, t: 0 }); } this.monture = null; if (!m) return;
    const F = this.modeles.fiches, voulu = sim.state.mounts[m] ?? '', cle = F[voulu] ? voulu : Object.keys(F).find((k) => F[k].dossier === 'montures' && k.startsWith(m)); if (!cle) return;
    const moi = (this.monture = { cle, b: null as MonsterBody | null }), mod = await this.modeles.charge(cle); if (!mod || this.monture !== moi) return; const b = await this.corpsDe(mod); if (this.monture !== moi) { this.rendre(b); return; }
    b.root.scale.setScalar(1); b.effets.uOpac.value = 0; moi.b = b; this.montT = 0; this.ctx.scene.add(b.root);
  }
  private montT = 0;
  /** cavalier assis : la monture suit la simulation, le bassin du héros suit l'os de selle */
  private monte(h: HeroBody, a: Actor, dt: number, now: number, sim: Sim) {
    const m = this.monture!.b!, r = m.root, vol = a.loco === 'dragon_vol', v = Math.hypot(a.vel.x, a.vel.y, a.vel.z), c = m.c; this.montT += dt; m.effets.uOpac.value = Math.min(1, this.montT / 0.35);
    r.position.copy(h.root.position); r.rotation.order = 'YXZ'; r.rotation.y = h.root.rotation.y; c.vx = a.vel.x; c.vz = a.vel.z; c.yaw = r.rotation.y; c.auSol = true; c.mort = false;
    if (vol !== this.enVol) { if (vol) m.anime.joue('decollage' as any, 0.8); else m.anime.joue('atterrissage' as any, 0.7); this.enVol = vol; }
    m.clip = vol ? (a.pitch < -0.35 ? 'pique' : v < 16 ? 'surplace' : a.pitch > 0.12 || v < 34 ? 'vol' : 'plane') : undefined; if (!vol && a.loco === 'cheval' && !a.onGround) m.clip = 'saut';
    m.anim(dt); const vir = (m.anime as { virage?: number }).virage ?? 0; let ta = vol ? -a.pitch * 0.85 : 0, ro = vol ? vir * 0.75 : -vir * Math.min(0.16, v * 0.012);
    if (!vol && a.onGround) { const s = Math.sin(r.rotation.y), k = Math.cos(r.rotation.y), L = a.loco === 'cheval' ? 0.8 : 1.3, H = sim.space.heightAt.bind(sim.space), p = r.position; ta = -Math.atan2(H(p.x + s * L, p.z + k * L) - H(p.x - s * L, p.z - k * L), 2 * L) * 0.8; }
    const kd = Math.min(1, dt * 7); this.tangage += (ta - this.tangage) * kd; this.roulis += (ro - this.roulis) * kd; r.rotation.x = this.tangage; r.rotation.z = this.roulis; r.updateMatrix(); r.updateMatrixWorld(true);
    // le héros : pose de cavalier, puis placement du bassin sur la selle
    h.anime_ = true; h.update(dt, a, now); const i = h.anime.rig.os('pelvis') * 3, k = h.root.scale.x; m.selle(M); M.decompose(P, Q, E); const os = this.modeles.fiches[this.monture!.cle], j = m.modele.rig.os(os.selle ?? 'selle'); QR.fromArray(m.modele.rig.wq, j * 4).invert(); Q.multiply(QR);
    h.root.quaternion.copy(Q); V.fromArray(h.anime.wp, i).multiplyScalar(k); V.y -= 0.02; V.applyQuaternion(Q); h.root.position.copy(P).sub(V);
  }
  private enVol = false;

  // ───────────── éveil des monstres : « ? » qui se remplit quand il se doute de quelque chose, « ! » quand il attaque
  private signes!: THREE.InstancedMesh; private sA!: THREE.InstancedBufferAttribute; private nS = 0;
  private creeSignes() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = '900 112px Texturina, Georgia, serif';
    ['?', '!'].forEach((s, i) => { g.lineWidth = 20; g.strokeStyle = '#000'; g.strokeText(s, 64 + i * 128, 70); g.fillStyle = '#f00'; g.fillText(s, 64 + i * 128, 70); });       // rouge = intérieur, alpha = lettre et contour
    const t = new THREE.CanvasTexture(c), q = new THREE.PlaneGeometry(1, 1), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: t } },
      vertexShader: 'attribute vec4 aS; varying vec2 u; varying vec4 s; void main(){ u=vec2((uv.x+aS.x)*.5,uv.y); s=vec4(uv.y,aS.yzw); vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.); p.xy+=position.xy*aS.w; p.z+=.25; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D t; varying vec2 u; varying vec4 s; void main(){ vec4 c=texture2D(t,u); if(c.a*s.z<.02) discard; vec3 plein=s.y>1.5?vec3(2.2,.5,.12):vec3(1.7,.98,.3); vec3 f=mix(vec3(.30,.27,.22),plein,s.y>1.5?1.:step(s.x,.14+s.y*.74)); gl_FragColor=vec4(mix(vec3(.02,.014,.01),f,c.r),c.a*s.z); }' });
    this.signes = new THREE.InstancedMesh(q, m, 32); this.signes.frustumCulled = false; this.signes.name = 'signes-alerte'; this.signes.renderOrder = 30; this.sA = new THREE.InstancedBufferAttribute(new Float32Array(32 * 4), 4); q.setAttribute('aS', this.sA);
  }
  private signale(x: Entree, dt: number, p: THREE.Vector3, d: number, op: number) {
    const m = x.a.ai.m as { etat: string; eveil: number } | undefined; if (!m) return;
    if (m.etat !== x.etat) { x.signeT = m.etat === 'alerte' || (m.etat === 'combat' && (x.etat === 'garde' || x.etat === 'alerte')) ? 0 : 9; x.etat = m.etat; } x.signeT += dt;
    const attaque = m.etat === 'combat'; if (x.a.dead || d > 45 || this.nS >= 32 || !(m.etat === 'alerte' || (attaque && x.signeT < 0.9))) return;
    const t = x.signeT, saut = 1 + 0.45 * Math.exp(-9 * t) * Math.cos(22 * t), taille = Math.max(0.6, d * 0.06) * saut, a = Math.min(1, t / 0.08) * (attaque ? Math.min(1, (0.9 - t) / 0.2) : 1) * Math.min(1, op * 1.5) * Math.min(1, (45 - d) / 8);
    this.signes.setMatrixAt(this.nS, M.makeTranslation(p.x, p.y + x.a.height + 0.45 + taille * 0.5, p.z)); this.sA.setXYZW(this.nS++, attaque ? 1 : 0, attaque ? 2 : Math.min(1, m.eveil), a, taille);
  }

  // ───────────── ombres de contact
  private creeOmbres() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float aO; varying vec2 u; varying float o; void main(){ u=position.xz; o=aO; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float o; void main(){ float d=1.-smoothstep(.0,1.,length(u)); gl_FragColor=vec4(.02,.015,.03,d*d*o); }' });
    this.ombres = new THREE.InstancedMesh(g, m, NB_OMBRES); this.ombres.frustumCulled = false; this.ombres.name = 'ombres-contact'; this.ombres.renderOrder = 1; this.oA = new THREE.InstancedBufferAttribute(new Float32Array(NB_OMBRES), 1); g.setAttribute('aO', this.oA); this.ombres.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.oA.setUsage(THREE.DynamicDrawUsage);
  }
  /** tache sombre sous les pieds, couchée sur la pente, qui s'efface avec la hauteur */
  private pose(p: THREE.Vector3, r: number, k: number, sim: Sim) {
    if (this.n >= NB_OMBRES || k < 0.05) return; const S_ = sim.space, y = S_.heightAt(p.x, p.z), h = p.y - y, o = 0.62 * k * Math.max(0, 1 - h / 5); if (o < 0.03) return; if (S_.waterAt(p.x, p.z) > y + 0.15) return;
    V.set(S_.heightAt(p.x - 0.4, p.z) - S_.heightAt(p.x + 0.4, p.z), 0.8, S_.heightAt(p.x, p.z - 0.4) - S_.heightAt(p.x, p.z + 0.4)).normalize(); Q.setFromUnitVectors(HAUT, V); const e = r * (1 + Math.max(0, h) * 0.25); M.compose(P.set(p.x, y + 0.03, p.z), Q, E.set(e, 1, e)); this.ombres.setMatrixAt(this.n, M); this.oA.setX(this.n++, o);
  }
  dispose() { for (const x of [...this.e.values(), ...this.partants]) x.b?.dispose(); this.e.clear(); this.ombres.removeFromParent(); this.signes.removeFromParent(); }
}
const a_monte = (s: Sim) => (s.player.loco === 'cheval' ? 'cheval' : s.player.loco.startsWith('dragon') ? 'dragon' : null) as 'cheval' | 'dragon' | null;
const cleM = (m: Modele) => m.fiche.file + '|' + m.morceaux[0].mat.uuid;
const graine = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const M = new THREE.Matrix4(), P = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), QR = new THREE.Quaternion(), S = new THREE.Sphere(), HAUT = new THREE.Vector3(0, 1, 0), COUL = new THREE.Color(), IMPACT = new THREE.Vector4(), BLANC = new THREE.Color(1, 1, 1);
