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
import { Modeles, MonsterBody, ObjetBody } from './monstre';
import type { Bibliotheque } from './rig';

export { HeroBody } from './hero';
export { MonsterBody, Modeles } from './monstre';
export { lookJoueur, lookPnj, PEAUX, CHEVEUX, YEUX, NB_COIFFURES, NB_BARBES, type HeroLook } from './garderobe';
export { Vitrine } from './vitrine';

const AURA: Partial<Record<Rank, [string, number]>> = { elite: ['#ffb347', 0.5], rare: ['#58a6ff', 0.7], ultra: ['#c45cff', 0.8] };
const PORTEE = 170, NB_OMBRES = 160, LOT = 8;
interface Entree { id: number; a: Actor; b: HeroBody | MonsterBody | ObjetBody | null; h: HeroBody | null; m: MonsterBody | null; cle: string; ne: number; vu: number; parti: number; regardT: number; sol: (x: number, z: number) => number }

export class ActorsSystem implements ViewSystem {
  name = 'acteurs'; ctx!: ViewCtx; garde!: GardeRobe; bibs!: Map<string, Bibliotheque>; modeles!: Modeles;
  /** temps CPU de la dernière mise à jour (ms) */
  ms = 0;
  private e = new Map<number, Entree>(); private partants: Entree[] = []; private sim: Sim | null = null; private image = 0; private reserve = new Map<string, MonsterBody[]>();
  private monture: { cle: string; b: MonsterBody | null } | null = null; private sortantes: { b: MonsterBody; t: number }[] = []; private tangage = 0; private roulis = 0; private lookT = 0; private lookCle = ''; private depuisSol = 0;
  private ombres!: THREE.InstancedMesh; private oA!: THREE.InstancedBufferAttribute; private champ = new THREE.Frustum(); private n = 0;

  async init(ctx: ViewCtx) {
    this.ctx = ctx; const fonds = await chargeFonds(ctx.assets); this.garde = new GardeRobe(ctx); this.modeles = new Modeles(ctx, fonds);
    await Promise.all([this.garde.init(fonds.source), this.modeles.init()]); this.bibs = biblisHeros(fonds, this.garde); this.creeOmbres(); ctx.scene.add(this.ombres);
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
    const g = new THREE.Group(), l = await Promise.all([...noms].map(async (n) => { const d = MONSTERS[n]; if (!d || d.decor) return null; return this.modeles.charge(d.model, d.tint); }));
    for (const m of l) if (m) { const b = new MonsterBody(this.ctx, m); g.add(b.root); (this.reserve.get(cleM(m.fiche.file, b)) ?? this.reserve.set(cleM(m.fiche.file, b), []).get(cleM(m.fiche.file, b))!).push(b); for (const x of m.morceaux) for (const t of [(x.mat as THREE.MeshStandardMaterial).map, (x.mat as THREE.MeshStandardMaterial).normalMap, (x.mat as THREE.MeshStandardMaterial).emissiveMap]) if (t) this.ctx.renderer.initTexture(t); await m.bib.chauffe(Object.values(m.fiche.clips), this.tache); }
    if (g.children.length) await this.ctx.renderer.compileAsync(g, this.ctx.camera, this.ctx.scene).catch(() => {}); g.clear();
    this.synchro(sim); await Promise.race([Promise.all([...this.e.values()].map((x) => this.attente.get(x.id))), new Promise((ok) => setTimeout(ok, 8000))]);
  }
  private attente = new Map<number, Promise<void>>();

  update(dt: number, sim: Sim, alpha: number) {
    const t0 = performance.now(); this.sim = sim; this.image++; this.n = 0; const { camera } = this.ctx; this.synchro(sim); this.apparence(dt, sim);
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.champ.setFromProjectionMatrix(M);
    for (const x of this.e.values()) this.maj(x, dt, sim, alpha);
    for (let i = this.partants.length - 1; i >= 0; i--) { const x = this.partants[i]; x.parti += dt; x.b?.dissout(Math.min(1, x.parti / 0.7)); if (x.parti > 0.75) { this.range(x); this.partants.splice(i, 1); } }
    for (let i = this.sortantes.length - 1; i >= 0; i--) { const s = this.sortantes[i]; s.t += dt; s.b.effets.uOpac.value = Math.max(0, 1 - s.t / 0.45); s.b.anim(dt); if (s.t > 0.45) { this.rendre(s.b); this.sortantes.splice(i, 1); } }
    this.ombres.count = this.n; this.ombres.visible = this.n > 0; if (this.n) { this.ombres.instanceMatrix.needsUpdate = true; this.oA.needsUpdate = true; }
    this.ms = performance.now() - t0;
  }

  onEvent(e: SimEvent, sim: Sim) {
    if (e.t === 'degats') {
      const d = this.e.get(e.dst), joueur = e.dst === sim.player.id; if (e.amount > 0 || e.blocked) d?.b?.flash(e.blocked ? '#ffd890' : joueur ? '#ff4a38' : '#ffffff', e.crit || e.heavy ? 0.2 : 0.12);
      if ((e.heavy || e.crit) && (e.src === sim.player.id || joueur)) { d?.h?.anime.gele(0.06); d?.m?.anime.gele(0.07); if (!joueur) this.e.get(e.src)?.h?.anime.gele(e.heavy ? 0.075 : 0.045); }
    } else if (e.t === 'evite' && e.perfect) this.e.get(e.dst)?.b?.flash('#ffe9a8', 0.3);
    else if (e.t === 'niveau') { const j = this.joueur; j?.flash('#ffd166', 0.9); j?.anime.joue({ clip: 'Joie_Saut', imp: 0.5 }, 1.2); }
    else if (e.t === 'rompu') this.e.get(e.id)?.b?.flash('#ffc04a', 0.5);
    else if (e.t === 'soin' && e.amount > 0 && e.dst === sim.player.id) this.joueur?.flash('#8cff8a', 0.18);
    else if (e.t === 'monture' && e.id === sim.player.id) this.chevauche(sim, e.mount);
  }

  // ───────────── création et retrait
  private synchro(sim: Sim) {
    for (const a of sim.actors.values()) { let x = this.e.get(a.id); if (!x || x.a !== a) { if (x) this.retire(x); if (a.defId === 'piege') continue; if (a !== sim.player && this.loin(a) > PORTEE * PORTEE) continue; x = this.naissance(a, sim); } x.vu = this.image; }
    for (const x of this.e.values()) if (x.vu !== this.image && this.image > 0) this.retire(x);
  }
  private loin(a: Actor) { const c = this.ctx.camera.position; return (a.pos.x - c.x) ** 2 + (a.pos.z - c.z) ** 2; }
  private naissance(a: Actor, sim: Sim): Entree {
    const x: Entree = { id: a.id, a, b: null, h: null, m: null, cle: '', ne: 0, vu: this.image, parti: 0, regardT: 0, sol: () => 0 };
    // hauteur du sol sous un point du corps, relative à ses pieds
    x.sol = (px, pz) => { const r = x.h?.root ?? x.m?.root; if (!r || !this.sim) return 0; const s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y), k = r.scale.x; return (this.sim.space.heightAt(r.position.x + (px * c + pz * s) * k, r.position.z + (pz * c - px * s) * k) - r.position.y) / k; };
    this.e.set(a.id, x); const p = this.incarne(x, sim).catch((e) => { console.warn('acteur sans corps', a.defId, e); setTimeout(() => { if (this.e.get(a.id) === x) this.e.delete(a.id); }, 3000); }).finally(() => this.attente.delete(a.id)); this.attente.set(a.id, p); return x;
  }
  private async incarne(x: Entree, sim: Sim) {
    const a = x.a, npc = a.ai.npc as Npc | undefined, d = MONSTERS[a.defId]; let look: HeroLook | null = null;
    if (a.kind === 'joueur' || a.kind === 'echo') look = lookJoueur(sim.state); else if (npc) look = lookPnj(npc.look, graine(npc.id));
    if (look) { const h = await HeroBody.create(this.ctx, this.garde, this.bibs, look); if (a.kind === 'pnj') h.degaine = false; if (a.kind === 'echo') { h.effets.uAura.value.set(0.35, 0.75, 1, 1.4); } this.pret(x, (x.h = h)); return; }
    const def = d ?? (sim.actors.get(a.id) as any)?.def; if (!def) return;
    if (def.decor) { this.pret(x, await ObjetBody.create(this.ctx, def)); return; }
    const m = await this.modeles.charge(def.model, def.tint); if (!m) { if (this.modeles.fiches[def.model]) throw new Error('modèle illisible'); return; } const dispo = this.reserve.get(m.fiche.file + '|' + (m.morceaux[0].mat as THREE.Material).uuid)?.pop(); if (dispo) dispo.rajeunit();
    const b = (x.m = dispo ?? new MonsterBody(this.ctx, m)), au = AURA[a.rank]; b.taille(a.height); if (au) { COUL.set(au[0]); b.effets.uAura.value.set(COUL.r, COUL.g, COUL.b, au[1]); } this.pret(x, b);
  }
  private pret(x: Entree, b: NonNullable<Entree['b']>) { if (this.e.get(x.id) !== x) { x.b = b; this.range(x); return; } x.b = b; x.ne = 0; if ('effets' in b) b.effets.uOpac.value = 0; this.ctx.scene.add(b.root); }
  private retire(x: Entree) { this.e.delete(x.id); if (!x.b) return; if (x.a.dead && x.b.effets.uDiss.value >= 0.99) this.range(x); else { x.parti = 0; this.partants.push(x); } }
  private range(x: Entree) { if (x.m) this.rendre(x.m); else x.b?.dispose(); x.b = x.h = x.m = null; }
  private rendre(b: MonsterBody) { b.root.removeFromParent(); const k = b.modele.fiche.file + '|' + b.modele.morceaux[0].mat.uuid, l = this.reserve.get(k) ?? []; this.reserve.set(k, l); if (l.length < LOT) l.push(b); else b.dispose(); }

  // ───────────── une image d'un acteur
  private maj(x: Entree, dt: number, sim: Sim, alpha: number) {
    const { a, b } = x; if (!b) return; const cam = this.ctx.camera.position, now = sim.time - (1 - alpha) * sim.dt, r = b.root, joueur = a === sim.player;
    r.position.set(a.prev.x + (a.pos.x - a.prev.x) * alpha, a.prev.y + (a.pos.y - a.prev.y) * alpha, a.prev.z + (a.pos.z - a.prev.z) * alpha); r.rotation.y = a.prevYaw + angle(a.yaw - a.prevYaw) * alpha;
    const d = r.position.distanceTo(cam), ef = b.effets; x.ne += dt; r.visible = d < PORTEE;
    // apparition en fondu tramé, camouflage, éloignement
    let op = Math.min(1, x.ne / 0.4) * Math.min(1, (PORTEE - d) / 14); if (x.h || x.m) for (const s of a.statuses) if (s.def.stealth) op *= a.faction === 'heros' ? 0.42 : 0.12; if (a.kind === 'echo') op *= 0.72; if (joueur && d < 1.1) op *= Math.max(0.15, (d - 0.35) / 0.75); ef.uOpac.value = op;
    if (a.dead && !joueur) { const n = now - a.diedAt, boss = a.rank === 'boss', [de, du] = a.kind === 'familier' || b instanceof ObjetBody ? [0.15, 0.8] : boss ? [9.5, 3.6] : [3.1, 2.4]; b.dissout(Math.min(1, Math.max(0, (n - de) / du))); } else if (joueur && ef.uDiss.value) b.dissout(0);
    if (b instanceof ObjetBody) { b.update(dt); r.updateMatrix(); r.updateMatrixWorld(true); this.pose(r.position, a.radius * 1.25, op, sim); return; }
    // cadence : pleine près de la caméra, espacée au loin ou hors champ
    S.center.copy(r.position); S.center.y += a.height * 0.5; S.radius = Math.max(1.5, a.height * 1.4); const vu = this.champ.intersectsSphere(S), gros = a.height > 3 ? 1.8 : 1; const pas = joueur ? 1 : !vu ? (d < 30 ? 3 : 8) : d < 26 * gros ? 1 : d < 48 * gros ? 2 : d < 85 * gros ? 3 : 5; b.anime_ = (this.image + a.id) % pas === 0;
    if (!joueur) b.detail(d > 60 * gros ? 2 : d > 30 * gros ? 1 : 0, d < 60 * gros);
    const c = b.c; this.regarde(x, dt, sim, r.position, d); c.sol = d < 24 && c.mode === 'pied' && a.onGround ? x.sol : null;
    if (joueur && this.monture?.b) { this.monte(x.h!, a, dt, now, sim); this.pose(this.monture.b.root.position, a.loco === 'cheval' ? 1.15 : 2.4, 1, sim); return; }
    r.rotation.x = r.rotation.z = 0; b.update(dt, a, now, alpha); if (d < 70) this.pose(r.position, Math.max(0.34, a.radius) * 1.3, op * (1 - ef.uDiss.value), sim);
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
    const moi = (this.monture = { cle, b: null as MonsterBody | null }), mod = await this.modeles.charge(cle); if (!mod || this.monture !== moi) return; const b = this.reserve.get(mod.fiche.file + '|' + mod.morceaux[0].mat.uuid)?.pop() ?? new MonsterBody(this.ctx, mod);
    b.rajeunit(); b.root.scale.setScalar(1); b.effets.uOpac.value = 0; moi.b = b; this.montT = 0; this.ctx.scene.add(b.root);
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
  dispose() { for (const x of [...this.e.values(), ...this.partants]) x.b?.dispose(); this.e.clear(); this.ombres.removeFromParent(); }
}
const a_monte = (s: Sim) => (s.player.loco === 'cheval' ? 'cheval' : s.player.loco.startsWith('dragon') ? 'dragon' : null) as 'cheval' | 'dragon' | null;
const cleM = (f: string, b: MonsterBody) => f + '|' + b.modele.morceaux[0].mat.uuid;
const graine = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const M = new THREE.Matrix4(), P = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), QR = new THREE.Quaternion(), S = new THREE.Sphere(), HAUT = new THREE.Vector3(0, 1, 0), COUL = new THREE.Color();
