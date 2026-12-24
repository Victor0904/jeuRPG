// Corps habillé : le joueur, les habitants et les échos. Équipement échangeable à chaud, armes en main ou au dos, cape et jupe vivantes.
import * as THREE from 'three';
import type { Actor, WeaponType } from '../../sim/types';
import type { Body, ViewCtx } from '../types';
import { Anime, Gestuelle, Squelette, conduit, conduite, type Conduite } from './anime';
import { LONGUES, STYLE } from './gestes';
import { Bibliotheque } from './rig';
import { Etoffe } from './etoffe';
import { GardeRobe, PALETTE, type HeroLook, type Habit } from './garderobe';
import { eclaire, matiereActeur, matiereHeros, nouveauxEffets, type Effets } from './materiau';

type Point = Parameters<Body['point']>[0];
const OS_POINT: Record<Point, [string, number, number, number]> = { main_d: ['hand_r', 0, 0.1, 0], main_g: ['hand_l', 0, 0.1, 0], tete: ['Head', 0, 0.12, 0], torse: ['spine_03', 0, 0, 0], sol: ['root', 0, 0, 0], bouche: ['Head', 0, 0.03, 0.12], arme_bout: ['hand_r', 0, 0.1, 0.8], dos: ['spine_03', 0, 0, -0.2] };
/** rangement quand l'arme n'est pas en main : os, position (m, repère du corps au repos), rotation (degrés, X puis Y puis Z du corps) */
const FOURREAU: Record<string, [string, number, number, number, number, number, number]> = {
  epee: ['pelvis', 0.26, 1.03, 0.12, -130, 0, 9], masse: ['pelvis', 0.22, 1.0, 0.06, -155, 0, 6], dague: ['pelvis', -0.2, 0.99, 0.05, -150, 0, -6], dague_g: ['pelvis', 0.2, 0.99, 0.05, -150, 0, 6], baguette: ['pelvis', 0.2, 1.0, 0.05, -145, 0, 5],
  long: ['spine_03', -0.22, 1.56, -0.2, 0, 90, -156], lance: ['spine_03', -0.02, 1.08, -0.2, 0, 90, 24], arc: ['spine_03', 0.03, 1.2, -0.19, 0, 90, 30], bouclier: ['spine_03', 0, 1.24, -0.15, 0, 180, 0], livre: ['pelvis', 0.21, 0.92, 0.02, 0, 90, 0], orbe: ['pelvis', 0.21, 0.9, 0.02, 0, 0, 0],
};
const TAILLE = { humain: 1, elfe: 1.02, orque: 1.07 } as const;
interface Arme { o: THREE.Group; os: number; main: THREE.Matrix4; osF: number; four: THREE.Matrix4; k: number; bout: THREE.Vector3; base: THREE.Vector3; prise2: number; cle: string; mats: THREE.Material[]; type: string; corde?: { m: THREE.Mesh; inv: THREE.Matrix4; repos: number; course: number } }
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), z3 = new THREE.Vector3();

export class HeroBody implements Body {
  root = new THREE.Group(); anime: Anime; c: Conduite = conduite(); effets: Effets; look: HeroLook; habit: Habit | null = null; mesh: THREE.SkinnedMesh; armes: { arme?: Arme; gauche?: Arme } = {};
  private sk = new Squelette(PALETTE.length); private etoffe: Etoffe; private mat: THREE.MeshStandardMaterial; private tour = 0; private eclat = 0; private eclatDur = 1; private reste = 0; private gestes = new Gestuelle(); private loin = false;
  /** armes sorties ; piloté par le combat, forçable (fenêtre du personnage) */
  degaine: boolean | null = null; private sortie = 1; private vent = new THREE.Vector3();

  private constructor(private ctx: ViewCtx, private garde: GardeRobe, bib: Bibliotheque, look: HeroLook) {
    this.look = look; this.effets = nouveauxEffets(ctx.shared.uTime); this.mat = matiereHeros(ctx, garde.piles, this.effets);
    this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), this.mat); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(this.sk, m1.identity()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7); this.mesh.name = 'heros'; this.root.add(this.mesh); this.anime = new Anime(garde.rigs.get(look.sex)!, bib); this.etoffe = new Etoffe(this.anime);
  }
  static async create(ctx: ViewCtx, garde: GardeRobe, bibs: Map<string, Bibliotheque>, look: HeroLook): Promise<HeroBody> { const b = new HeroBody(ctx, garde, bibs.get(look.sex)!, look); await b.setLook(look, bibs); return b; }

  /** Change tout ou partie de l'apparence. L'ancien habit reste affiché jusqu'à ce que le nouveau soit prêt. */
  async setLook(look: HeroLook, bibs?: Map<string, Bibliotheque>): Promise<void> {
    const n = ++this.tour, h = await this.garde.habille(look), [ar, ga] = await Promise.all([this.chargeArme(look, 'arme'), this.chargeArme(look, 'gauche')]);
    if (n !== this.tour) { this.garde.libere(h); return; }
    if (look.sex !== this.look.sex && bibs) { this.anime = new Anime(this.garde.rigs.get(look.sex)!, bibs.get(look.sex)!); this.etoffe = new Etoffe(this.anime); }
    if (this.habit) {                          // déjà à l'écran : la nouvelle tenue et les nouvelles armes sont préparées avant de paraître
      const g = new THREE.Group(), m = new THREE.SkinnedMesh(h.geo, this.mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.sk, m1.identity()); g.add(m); for (const [s, x] of [['arme', ar], ['gauche', ga]] as const) if (x && x !== this.armes[s]) g.add(x.o);
      await this.ctx.prechauffe?.(g).catch(() => {}); if (n !== this.tour) { this.garde.libere(h); return; }
    }
    const vieux = this.habit; this.habit = h; this.look = look; this.mesh.geometry = this.loin ? h.loin : h.geo; this.mesh.visible = true; if (vieux) this.garde.libere(vieux);
    this.pose(ar, 'arme'); this.pose(ga, 'gauche'); this.root.scale.setScalar(TAILLE[look.race]);
    const t = this.garde.catalogue[look.pieces.arme?.model ?? '']?.weapon as WeaponType | undefined; this.anime.style = t ? STYLE[t] : 'nu';
  }
  private async chargeArme(look: HeroLook, slot: 'arme' | 'gauche'): Promise<Arme | null> {
    const p = look.pieces[slot], f = p && (this.garde.catalogue[p.model] as any); if (!p || !f?.file) return null;
    const cle = `${p.model}|${p.glow ?? ''}|${look.sex}`; if (this.armes[slot]?.cle === cle) return this.armes[slot]!;
    const g = await this.ctx.assets.glb(f.file).catch(() => null); if (!g) return null;
    const o = g.scene.clone(true), r = this.garde.rigs.get(look.sex)!, src = this.garde.source, dG = slot === 'gauche' && f.prise?.os === 'hand_r', prise = dG ? { os: 'hand_l', p: [-f.prise.p[0], f.prise.p[1], f.prise.p[2]], q: f.prise.q } : f.prise ?? { os: slot === 'arme' ? 'hand_r' : 'hand_l', p: [-0.026, 0.104, -0.005], q: [0, Math.SQRT1_2, Math.SQRT1_2, 0] }, mats: THREE.Material[] = [];
    o.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true; m.material = matiereActeur(this.ctx, m.material as THREE.Material, this.effets); const s = m.material as THREE.MeshStandardMaterial; if (p.glow && s.emissive) { s.emissive.set(p.glow); s.emissiveIntensity = Math.max(1.6, s.emissiveIntensity); } mats.push(m.material as THREE.Material); });
    o.matrixAutoUpdate = false; const os = r.os(prise.os), so = src.os(prise.os);
    // la prise est donnée dans l'os du squelette d'animation : on la passe dans celui du corps
    const main = new THREE.Matrix4().compose(v1.fromArray(prise.p), q1.fromArray(prise.q), un); q1.fromArray(src.wq, so * 4); q2.fromArray(r.wq, os * 4).invert().multiply(q1); main.premultiply(m2.makeRotationFromQuaternion(q2));
    const type: string = f.weapon ?? f.offhand ?? 'epee', cf = slot === 'gauche' && type === 'dague' ? 'dague_g' : FOURREAU[type] ? type : type === 'epee2m' ? 'long' : ['hache2m', 'marteau2m', 'baton'].includes(type) ? 'lance' : 'epee', F = FOURREAU[cf], fo = r.os(F[0]);
    m1.compose(v1.set(F[1], F[2], F[3]), q1.setFromEuler(new THREE.Euler(F[4] * RAD, F[5] * RAD, F[6] * RAD, 'ZYX')), un); m2.compose(v2.fromArray(r.wp, fo * 3), q2.fromArray(r.wq, fo * 4), un).invert();
    let corde: Arme['corde']; if (f.corde) o.traverse((x) => { const m = x as THREE.Mesh, d = m.geometry?.morphAttributes?.position?.[0]; if (!d) return; let z = 0; for (let i = 0; i < d.count; i++) z = Math.min(z, d.getZ(i)); if (z < -0.01) corde = { m, inv: new THREE.Matrix4(), repos: f.corde[2], course: -z }; });
    return { o, corde, os, main, osF: fo, four: m2.clone().multiply(m1), k: 1, bout: new THREE.Vector3().fromArray(f.bout ?? [0, 0.8, 0]), base: new THREE.Vector3().fromArray(f.base ?? [0, 0.1, 0]), prise2: f.prise2?.[1] ?? -0.25, cle, mats, type };
  }
  private pose(a: Arme | null, slot: 'arme' | 'gauche') { const v = this.armes[slot]; if (v === a) return; if (v) { this.root.remove(v.o); v.mats.forEach((m) => m.dispose()); } this.armes[slot] = a ?? undefined; if (a) { a.k = this.sortie; this.root.add(a.o); } }

  point(nom: Point, out: THREE.Vector3): THREE.Vector3 {
    const an = this.anime, ar = this.armes.arme; if (nom === 'arme_bout' && ar) return out.copy(ar.bout).applyMatrix4(ar.o.matrix).applyMatrix4(this.root.matrixWorld);
    const [o, x, y, z] = OS_POINT[nom], i = an.rig.os(o); out.set(x, y, z); if (nom === 'main_d' || nom === 'main_g' || nom === 'arme_bout') out.applyQuaternion(q1.fromArray(an.wq, i * 4)); else out.applyQuaternion(q1.fromArray(an.wq, i * 4).multiply(q2.fromArray(an.rig.wq, i * 4).invert()));
    if (nom === 'sol') return out.setFromMatrixPosition(this.root.matrixWorld); return out.add(v1.fromArray(an.wp, i * 3)).applyMatrix4(this.root.matrixWorld);
  }
  /** base de la lame en repère monde, pour les traînées d'arme */
  armeBase(out: THREE.Vector3) { const a = this.armes.arme; return a ? out.copy(a.base).applyMatrix4(a.o.matrix).applyMatrix4(this.root.matrixWorld) : this.point('main_d', out); }
  flash(color: string, dur: number, impact?: THREE.Vector4) { eclaire(this.effets, color, impact); this.eclat = this.eclatDur = Math.max(0.05, dur); }

  /** dt = temps réel de l'image ; now = temps de simulation interpolé. La racine (position, lacet) est posée par ActorsSystem ou par l'appelant. */
  update(dt: number, a: Actor, now: number, _alpha = 1) {
    conduit(this.c, a, now, this.root.scale.x); this.c.yaw = this.root.rotation.y; this.gestes.suit(this.anime, a, now); this.anim(dt, this.c);
  }
  /** faux : cette image garde la pose précédente (acteurs lointains) */
  anime_ = true;
  /** avance l'animation d'après la conduite ; utilisable sans Actor (portrait, création) */
  anim(dt: number, c: Conduite) {
    if (this.eclat > 0) { this.eclat -= dt; this.effets.uFlash.value.w = Math.max(0, this.eclat / this.eclatDur); }
    this.reste += dt; if (!this.anime_) return; const d = Math.min(this.reste, 0.1); this.reste = 0;
    const an = this.anime, r = an.rig, M = this.sk.boneMatrices!; an.update(d, c); const A = this.armes.arme; if (A && this.sortie > 0.98 && LONGUES.has(an.style) && !c.mort) this.manche(d, A); if (this.habit?.jupe) this.degage(d, c, this.habit.jupe); an.palette(M, r.joints, r.inv);
    if (this.habit) { const w = this.ctx.shared.uWind.value; this.vent.set(w.x, w.y, w.z); this.etoffe.maj(d, this.habit, M, this.root.position, c.yaw, this.vent, c.vx, c.vz, c.mode === 'cheval' || c.mode === 'dragon'); }
    this.sk.envoie();
    const sort = this.degaine ?? (c.combat && c.mode === 'pied'); this.sortie += ((sort || an.wA > 0.3 && this.degaine === null && c.mode === 'pied' && !an.actif?.haut ? 1 : 0) - this.sortie) * Math.min(1, d * 16);
    for (const s of ['arme', 'gauche'] as const) { const x = this.armes[s]; if (x) this.place(x); }
    const x = this.armes.arme; if (x?.corde) this.bande(x);
  }
  /** la main gauche tient le manche des armes longues, autour du point prévu par le modèle */
  private manche(d: number, A: Arme) { this.osMat(A.os, m1).multiply(A.main); this.anime.empoigne(d, v1.setFromMatrixPosition(m1), v2.setFromMatrixColumn(m1, 1), A.prise2 - 0.25, A.type === 'epee2m' ? -0.1 : A.base.y - 0.1); }
  /** au repos et en marche, les mains passent devant l'étoffe d'une jupe large au lieu d'y entrer */
  private degage(d: number, c: Conduite, jupe: number[]) {
    const { wp, rig, wA } = this.anime, o = rig.os('pelvis') * 3, libre = c.mode === 'pied' && !c.combat && !c.mort && wA < 0.3;
    for (const s of [0, 1] as const) { const h = rig.os(s ? 'hand_r' : 'hand_l') * 3, X = wp[h] - wp[o], Z = wp[h + 2] - wp[o + 2]; this.anime.ecarteBras(d, s, libre ? this.etoffe.rayon(X, Z, wp[h + 1] - 0.06, jupe) + 0.07 - Math.hypot(X, Z) : 0); }
  }
  /** la corde de l'arc suit la main droite tant que le geste la tient */
  private bande(x: Arme) {
    const c = x.corde!, g = this.anime.geste_(); let k = 0; if (g && this.sortie > 0.98 && (g.nom === 'Arc_Tient' || g.nom === 'Arc_Bande' || ((g.nom === 'Arc_Rapide' || g.nom === 'Arc_Tire') && g.avant))) { v1.fromArray(this.anime.wp, this.anime.rig.os('hand_r') * 3).applyMatrix4(c.inv.copy(x.o.matrix).invert()); k = Math.min(1, Math.max(0, (c.repos - v1.z - 0.1) / c.course)); }
    c.m.morphTargetInfluences![0] += (k - c.m.morphTargetInfluences![0]) * 0.6;
  }
  private place(x: Arme) {
    const k = this.sortie; if (k > 0.98) { this.osMat(x.os, m1).multiply(x.main); x.o.matrix.copy(m1); }
    else if (k < 0.02) { x.o.matrix.copy(this.range(x, m1)); }
    else { this.osMat(x.os, m1).multiply(x.main).decompose(v1, q1, z3); this.range(x, m2).decompose(v2, q2, z3); x.o.matrix.compose(v2.lerp(v1, k), q2.slerp(q1, k), un); }
    x.o.matrixWorldNeedsUpdate = true;
  }
  /** arme rangée ; au dos, elle s'écarte de l'épaisseur de l'armure et de la cape */
  private range(x: Arme, m: THREE.Matrix4) {
    this.osMat(x.osF, m).multiply(x.four); const i = x.osF * 4, h = this.habit, d = h ? h.dos + (h.cape ? 0.03 : 0) : 0, dos = this.anime.rig.noms[x.osF] === 'spine_03'; if (!dos && h?.jupe && x === this.armes.arme) this.etoffe.ecarte(m, x.bout.y, h.jupe); if (!d || !dos) return m;
    V_.set(0, 0, -d).applyQuaternion(Q_.fromArray(this.anime.rig.wq, i).invert()).applyQuaternion(Q_.fromArray(this.anime.wq, i)); m.elements[12] += V_.x; m.elements[13] += V_.y; m.elements[14] += V_.z; return m;
  }
  private osMat(i: number, m: THREE.Matrix4) { const an = this.anime; return m.compose(P_.fromArray(an.wp, i * 3), Q_.fromArray(an.wq, i * 4), un); }

  /** niveau de détail : maillage allégé, ombre coupée au loin */
  detail(niveau: number, ombre: boolean) { const loin = niveau > 0; if (this.habit && loin !== this.loin) { this.loin = loin; this.mesh.geometry = loin ? this.habit.loin : this.habit.geo; } this.mesh.castShadow = ombre; for (const a of Object.values(this.armes)) a?.o.traverse((m) => { m.castShadow = ombre; }); }
  dissout(k: number) { this.effets.uDiss.value = k; }
  dispose() { this.tour++; if (this.habit) this.garde.libere(this.habit); this.habit = null; this.mat.dispose(); this.sk.dispose(); this.pose(null, 'arme'); this.pose(null, 'gauche'); this.root.removeFromParent(); }
}
const RAD = Math.PI / 180, P_ = new THREE.Vector3(), Q_ = new THREE.Quaternion(), V_ = new THREE.Vector3();
