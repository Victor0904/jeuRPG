// Monstres, boss, montures et objets d'arène : un modèle chargé une fois (géométries, textures, clips), un corps léger par acteur.
import * as THREE from 'three';
import type { Actor, AnimTag, MonsterDef } from '../../sim/types';
import type { Body, ViewCtx } from '../types';
import { Anime, Gestuelle, Squelette, conduit, conduite, type Conduite } from './anime';
import { AnimeBete } from './bete';
import type { Fonds } from './bibliotheques';
import { eclaire, matiereActeur, nouveauxEffets, type Effets } from './materiau';
import { Bibliotheque, Rig, type Tache } from './rig';
import type { Demande, Reponse } from './allege.worker';
import { LONGUES, type Style } from './gestes';

type Point = Parameters<Body['point']>[0];
export interface Fiche { file: string; rig: 'ual' | 'propre'; teinte?: string; tex?: Record<string, string>; emissif?: Record<string, string>; clips: Record<string, string>; height: number; attach?: Partial<Record<string, string>>; allures?: Record<string, number>; selle?: string; dossier: string; /** boss au squelette commun : gestes et allures livrés dans leur GLB */ maison?: Record<string, string>; /** clip joué quand le combat s'engage */ entree?: string }
interface Morceau { /** plein, moyen, lointain */ geos: THREE.BufferGeometry[]; mat: THREE.Material }
export interface Modele { fiche: Fiche; rig: Rig; morceaux: Morceau[]; bib: Bibliotheque; sphere: THREE.Sphere }
/** surface des objets d'arène tirés du kit de donjon : texture, mètres par tuile, teinte, métal, relief, lueur (couleur, force) */
type Surface = [string, number, string, number, number, string?, number?];
const SURFACE_METAL: Surface = ['metal', 2, '#ffcf80', 0.85, 1.2], SURFACES: Record<string, Surface> = { obelisque: ['glyphes', 2.6, '#f0cf9f', 0, 2.5, '#ffb84a', 1.6], sarcophage: ['taille', 2.2, '#f2cf92', 0, 2.5], brasero: ['taille', 2, '#9fb0c0', 0, 2, '#ff5a14', 3], oeufs: ['marbre', 1.6, '#d9cfe0', 0, 1, '#8c4fd0', 0.32], pieu_obsidienne: ['basalte', 3.2, '#c3aebf', 0.15, 4] };
/** teintes des objets du kit de donjon (part teintable) */
const TEINTES: Record<string, string> = { sable: '#c9a468', or: '#d9a441', braise: '#e0662a', ombre: '#7a4fa0', obsidienne: '#3a3444', givre: '#8fd0ea' };

export class Modeles {
  fiches: Record<string, Fiche> = {}; private faits = new Map<string, Promise<Modele | null>>(); private bibs = new Map<string, { rig: Rig; bib: Bibliotheque }>();
  constructor(private ctx: ViewCtx, private fonds: Fonds) {}
  async init() {
    const lit = async (d: string, f: string) => { const c = await this.ctx.assets.json<Record<string, Fiche>>(`${d}/${f}`).catch(() => ({})); for (const [k, v] of Object.entries(c)) this.fiches[k] = { ...v, dossier: d }; };
    await Promise.all([lit('monstres', 'catalogue.humanoides.json'), lit('monstres', 'catalogue.betes.json'), lit('monstres', 'catalogue.dragon.json'), lit('monstres', 'boss/catalogue.boss.json'), lit('montures', 'catalogue.json')]);
  }
  charge(model: string, tint?: string): Promise<Modele | null> {
    const cle = `${model}|${tint ?? ''}`; let p = this.faits.get(cle); if (!p) { p = this.construit(model, tint).catch((e) => { console.warn('modèle illisible', model, e); this.faits.delete(cle); return null; }); this.faits.set(cle, p); } return p;
  }
  private async construit(model: string, tint?: string): Promise<Modele | null> {
    const f = this.fiches[model]; if (!f) return null;
    const { assets } = this.ctx, g = await assets.glb(`${f.dossier}/${f.file}`), t = tint && f.tex?.[tint] ? tint : f.teinte ?? Object.keys(f.tex ?? {})[0];
    // les textures de teinte arrivent retournées (convention three) : on les relit dans le sens du glTF
    const tex = async (u?: string) => { if (!u) return null; const x = (await assets.texture(`${f.dossier}/${u}`, { srgb: true })).clone(); x.repeat.set(1, -1); x.offset.set(0, 1); x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; };
    const [map, emi] = await Promise.all([tex(f.tex?.[t!]), tex(f.emissif?.[t!])]), mats = new Map<THREE.Material, THREE.Material>();
    let fait = this.bibs.get(model); if (!fait) { const propres = new Map(g.animations.map((c) => [c.name, c])); const rig = Rig.deScene(g.scene); fait = { rig, bib: f.rig === 'ual' ? new Bibliotheque(rig, this.fonds.clips, this.fonds.source, propres) : new Bibliotheque(rig, propres) }; this.bibs.set(model, fait); }
    const morceaux: Morceau[] = [], sphere = new THREE.Sphere(new THREE.Vector3(0, f.height * 0.5, 0), f.height * (f.selle || model === 'boss_ignaroth' ? 2.6 : 1.1));
    const l: THREE.SkinnedMesh[] = []; g.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) l.push(o as THREE.SkinnedMesh); });
    for (const [i, o] of l.entries()) {
      const src = o.material as THREE.MeshStandardMaterial; let m = mats.get(src) as THREE.MeshStandardMaterial | undefined;
      if (!m) { m = src.clone(); if (map) m.map = map; if (emi) m.emissiveMap = emi; if (m.name === 'spectre') { m.transparent = true; m.depthWrite = true; } mats.set(src, m); }
      o.geometry.boundingSphere = sphere; morceaux.push({ geos: [o.geometry], mat: m });
      void allege(o.geometry).then((l) => { morceaux[i].geos = l; });                  // le modèle plein sert en attendant
    }
    return { fiche: f, rig: fait.rig, bib: fait.bib, morceaux, sphere };
  }
}
/** la même géométrie avec la moitié, puis le quart des triangles : sommets partagés, seul l'index change */
let ouvrier: Worker | null = null, numero = 0; const attend = new Map<number, (r: Uint32Array[]) => void>();
function allege(g: THREE.BufferGeometry): Promise<THREE.BufferGeometry[]> {
  return (g.userData.niveaux ??= (async () => {
    const p = g.getAttribute('position'), ix = g.index!; if (ix.count < 9000) return [g];
    const pos = new Float32Array(p.count * 3), id = ++numero; for (let i = 0; i < p.count; i++) { pos[i * 3] = p.getX(i); pos[i * 3 + 1] = p.getY(i); pos[i * 3 + 2] = p.getZ(i); }
    if (!ouvrier) { ouvrier = new Worker(new URL('./allege.worker.ts', import.meta.url), { type: 'module' }); ouvrier.onmessage = ({ data }: MessageEvent<Reponse>) => { attend.get(data.id)?.(data.r); attend.delete(data.id); }; }
    const l = await new Promise<Uint32Array[]>((ok) => { attend.set(id, ok); ouvrier!.postMessage({ id, pos, ix: Uint32Array.from(ix.array) } satisfies Demande); });
    return [g, ...l.map((r) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(p.count < 65536 ? Uint16Array.from(r) : r, 1)); o.boundingSphere = g.boundingSphere; return o; })];
  })());
}
const styleDe = (c: Record<string, string>): Style => { const a = c.attaque1 ?? ''; return a.startsWith('DeuxMains') ? 'deux' : a.startsWith('Lance') ? 'lance' : a.startsWith('Incante') ? 'baton' : a.startsWith('Sword') ? 'une' : a.startsWith('Arc') ? 'arc' : 'nu'; };
/** membrane transparente (ailes de guêpe, gelée) : ni ombre portée ni ombre reçue, qui la rendaient opaque */
const vitre = (m: THREE.Material) => m.transparent && m.name === 'voile';
const DECALE: Partial<Record<Point, [number, number, number]>> = { main_d: [0, 0.1, 0], main_g: [0, 0.1, 0], tete: [0, 0.12, 0], bouche: [0, 0.03, 0.12], dos: [0, 0, -0.2], arme_bout: [0, 0.05, 0.75] };

export class MonsterBody implements Body {
  root = new THREE.Group(); c: Conduite = conduite(); effets: Effets; ual: Anime | null = null; bete: AnimeBete | null = null; meshes: THREE.SkinnedMesh[] = [];
  /** clip d'ambiance imposé (montures en vol) */
  clip: string | undefined;
  private sk: Squelette; private gestes = new Gestuelle(); private eclat = 0; private eclatDur = 1; private reste = 0;
  constructor(ctx: ViewCtx, public modele: Modele) {
    const f = modele.fiche, clips = { ...f.clips, ...f.maison }; this.effets = nouveauxEffets(ctx.shared.uTime); this.sk = new Squelette(modele.rig.joints.length);
    if (f.rig === 'ual') { const zombie = clips.repos !== 'Idle_Loop'; this.ual = new Anime(modele.rig, modele.bib, zombie || styleDe(f.clips) === 'nu' ? { ...clips, garde: clips.garde ?? clips.repos } : clips, f.allures); this.ual.style = styleDe(f.clips); }
    else this.bete = new AnimeBete(modele.rig, modele.bib, f.clips, f.allures ?? {});
    if (this.ual && f.entree) this.arrivee = (dur, av) => { const e = modele.bib.clip(f.entree!); if (e) this.ual!.joue({ clip: e.nom, plein: true, boucle: true }, Math.min(dur, e.dur - 0.04), av); };
    for (const p of modele.morceaux) { const m = new THREE.SkinnedMesh(p.geos[0], matiereActeur(ctx, p.mat, this.effets)); m.bindMode = THREE.DetachedBindMode; m.bind(this.sk, ID); m.castShadow = m.receiveShadow = !vitre(p.mat); m.boundingSphere = modele.sphere; m.name = 'monstre'; this.meshes.push(m); this.root.add(m); }
  }
  get anime(): Anime | AnimeBete { return (this.ual ?? this.bete)!; }
  /** échelle qui donne au modèle la hauteur voulue par la simulation */
  taille(h: number) { this.root.scale.setScalar(h / this.modele.fiche.height); }
  point(nom: Point, out: THREE.Vector3): THREE.Vector3 {
    const f = this.modele.fiche; if (nom === 'sol') return out.setFromMatrixPosition(this.root.matrixWorld);
    const i = Math.max(0, this.modele.rig.os(f.attach?.[nom] ?? '')), d = DECALE[nom];
    if (this.ual) { const an = this.ual, k = f.height / 1.8; out.set(0, 0, 0); if (d) { out.fromArray(d).multiplyScalar(k); q1.fromArray(an.wq, i * 4); if (nom !== 'main_d' && nom !== 'main_g' && nom !== 'arme_bout') q1.multiply(q2.fromArray(an.rig.wq, i * 4).invert()); out.applyQuaternion(q1); } out.add(v1.fromArray(an.wp, i * 3)); }
    else { const m = this.bete!.m, o = i * 12; out.set(m[o + 9], m[o + 10], m[o + 11]); }
    return out.applyMatrix4(this.root.matrixWorld);
  }
  /** matrice monde de l'os de selle */
  selle(out: THREE.Matrix4) { return this.bete!.matrice(Math.max(0, this.modele.rig.os(this.modele.fiche.selle ?? 'selle')), out).premultiply(this.root.matrix); }
  flash(color: string, dur: number, impact?: THREE.Vector4) { eclaire(this.effets, color, impact); this.eclat = this.eclatDur = Math.max(0.05, dur); }
  /** un coup de cet acteur est annoncé : sa frappe tombera avec les dégâts */
  annonce(at: number, dans: number) { this.gestes.annonce(at, dans); }
  update(dt: number, a: Actor, now: number) {
    const { c, modele: { fiche } } = this, vol = a.loco === 'dragon_vol' && !!this.bete; conduit(c, a, now, this.root.scale.x); if (fiche.rig === 'propre' || a.kind === 'monstre' && a.vel.y === 0) c.auSol = true;
    c.tas = a.ai.m?.etat === 'tas' ? now - a.anim.at > 0.7 : a.dead && fiche.file.startsWith('squelette') && now - a.diedAt > 0.8;
    // un boss attend dans la première pose de son entrée ; Ignaroth plane au-dessus de l'arène, puis se pose
    const arrive = a.anim.tag === 'apparait' && a.anim.dur > 2; if (arrive || a.dead || a.combatUntil > now || a.hp < a.maxHp) this.entre = true;
    const t = now - a.anim.at, D = a.anim.dur * 0.55, dort = a.kind === 'boss' && !this.entre, plonge = !!this.bete && !fiche.entree && !!fiche.clips.surplace && (dort || (arrive && t < D)); c.attente = dort ? fiche.entree : undefined; this.descente = !plonge ? 0 : dort ? 15 : 15 * (1 - t / D) ** 1.6;
    if (vol !== this.enVol) { this.bete!.joue((vol ? 'decollage' : 'atterrissage') as AnimTag, vol ? 1.2 : 0.8); this.enVol = vol; }
    if (vol) { const v = Math.hypot(a.pos.x - a.prev.x, a.pos.z - a.prev.z) * 60; this.clip = v > 24 ? (a.ai.vol < 7 ? 'souffle_vol' : 'plane') : v > 5 ? 'vol' : 'surplace'; } else if (a.kind === 'boss') this.clip = plonge ? 'surplace' : undefined;
    if (!vol && !plonge) this.gestes.suit(this.anime, a, now, this.arrivee); this.anim(dt);
  }
  private enVol = false; private entre = false; /** hauteur ajoutée par la vue */ descente = 0;
  /** entrée en scène d'un boss au squelette commun : son clip à vitesse réelle */
  private arrivee: ((dur: number, avance: number) => void) | undefined;
  anim(dt: number) {
    if (this.eclat > 0) { this.eclat -= dt; this.effets.uFlash.value.w = Math.max(0, this.eclat / this.eclatDur); }
    this.reste += dt; if (!this.anime_) return; const d = Math.min(this.reste, 0.12), M = this.sk.boneMatrices!; this.reste = 0;
    if (this.ual) { this.ual.update(d, this.c); if (LONGUES.has(this.ual.style) && !this.c.mort) this.manche(d); this.ual.palette(M, this.modele.rig.joints, this.modele.rig.inv); } else { this.bete!.update(d, this.c, this.clip); this.bete!.palette(M); }
    this.sk.envoie();
  }
  /** armes longues sculptées avec le corps : le manche passe dans la paume droite, le long de l'axe z de la main */
  private manche(d: number) { const an = this.ual!, i = an.rig.os('hand_r'), T = this.modele.fiche.height / 1.8; q1.fromArray(an.wq, i * 4); an.empoigne(d, v1.set(-0.026, 0.104, -0.005).multiplyScalar(T).applyQuaternion(q1).add(v2.fromArray(an.wp, i * 3)), v2.set(0, 0, 1).applyQuaternion(q1), -0.75 * T, 0.75 * T); }
  /** faux : cette image garde la pose précédente (acteurs lointains) */
  anime_ = true;
  detail(niveau: number, ombre: boolean) { this.modele.morceaux.forEach((p, i) => { const m = this.meshes[i]; m.geometry = p.geos[Math.min(niveau, p.geos.length - 1)]; m.castShadow = ombre && !vitre(p.mat); }); }
  dissout(k: number) { this.effets.uDiss.value = k; }
  /** remet à neuf un corps rangé, avant de le confier à un autre acteur */
  rajeunit() { this.effets.uDiss.value = 0; this.effets.uOpac.value = 1; this.effets.uFlash.value.w = 0; this.effets.uAura.value.set(0, 0, 0, 0); this.eclat = 0; this.gestes = new Gestuelle(); this.clip = undefined; this.enVol = this.entre = false; this.root.rotation.set(0, 0, 0); this.c = conduite(); }
  dispose() { for (const m of this.meshes) (m.material as THREE.Material).dispose(); this.sk.dispose(); this.root.removeFromParent(); }
}

/** Objet d'arène (baril, œuf, chariot) : pas de squelette, il tremble quand on le frappe et se dissout une fois détruit. */
export class ObjetBody implements Body {
  root = new THREE.Group(); effets: Effets; private t = 0; private eclat = 0; private h = 1;
  private constructor(ctx: ViewCtx) { this.effets = nouveauxEffets(ctx.shared.uTime); }
  static async create(ctx: ViewCtx, d: MonsterDef): Promise<ObjetBody> {
    const b = new ObjetBody(ctx), nom = d.decor!; b.h = d.height;
    if (nom.includes('/')) { const cat = await ctx.assets.json<Record<string, { file: string }>>('decor/catalogue.json'), g = await ctx.assets.glb(`decor/${cat[nom]?.file ?? nom + '.glb'}`), o = g.scene.clone(true); o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) m.material = matiereActeur(ctx, m.material as THREE.Material, b.effets); }); b.root.add(o); }
    else {
      const { chargerKit } = await import('../dungeon/decor'), g = (await chargerKit()).geo.get(nom); if (!g) throw new Error('objet inconnu ' + nom);
      // kit de donjon : aC = occlusion, usure, part teintable, lueur ; aG = couleur, surface. Un lot de triangles par surface, un autre pour ce qui brille.
      const n = g.getAttribute('position').count, aC = g.getAttribute('aC'), aG = g.getAttribute('aG'), ix = g.index!, col = new Float32Array(n * 3), t = new THREE.Color(TEINTES[d.tint ?? ''] ?? '#ffffff'), lots = new Map<number, number[]>();
      for (let i = 0; i < n; i++) { const ao = (0.3 + 0.7 * aC.getX(i)) * (1 + 0.45 * aC.getY(i)) * 0.0125, k = aC.getZ(i); col[i * 3] = aG.getX(i) * ao * (1 + (t.r - 1) * k); col[i * 3 + 1] = aG.getY(i) * ao * (1 + (t.g - 1) * k); col[i * 3 + 2] = aG.getZ(i) * ao * (1 + (t.b - 1) * k); }
      for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), s = aC.getW(a) > 0.12 ? -1 : aG.getW(a); (lots.get(s) ?? lots.set(s, []).get(s)!).push(a, ix.getX(i + 1), ix.getX(i + 2)); }
      const mats: THREE.Material[] = [], ordre: number[] = [], o = new THREE.BufferGeometry();
      for (const [s, l] of lots) {
        const [f, pas, c, metal, bosse, feu = '#000000', force = 1] = s === 6 ? SURFACE_METAL : SURFACES[nom] ?? SURFACES.sarcophage, map = (await ctx.assets.texture(`donjon/surfaces/${f}.c.webp`, { srgb: true, repeat: true })).clone(); map.repeat.setScalar(1 / pas); o.addGroup(ordre.length, l.length, mats.length); ordre.push(...l);
        mats.push(matiereActeur(ctx, new THREE.MeshStandardMaterial({ vertexColors: true, color: c, map, bumpMap: map, bumpScale: bosse, metalness: metal, roughness: metal ? 0.42 : 0.82, emissive: s < 0 ? feu : 0, emissiveIntensity: force }), b.effets));
      }
      o.setAttribute('position', g.getAttribute('position')); o.setAttribute('normal', g.getAttribute('normal')); o.setAttribute('uv', g.getAttribute('uv')); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setIndex(ordre); b.root.add(new THREE.Mesh(o, mats));
    }
    b.root.traverse((o) => { o.castShadow = o.receiveShadow = true; }); b.root.scale.setScalar(d.scale); return b;
  }
  point(nom: Point, out: THREE.Vector3) { return out.set(0, nom === 'sol' ? 0 : nom === 'tete' ? this.h : this.h * 0.55, 0).add(this.root.position); }
  update(dt: number) { if (this.eclat > 0) { this.eclat -= dt; this.t += dt; const k = Math.max(0, this.eclat / 0.25); this.effets.uFlash.value.w = k; this.root.rotation.z = Math.sin(this.t * 55) * 0.05 * k; } }
  flash(color: string) { eclaire(this.effets, color); this.eclat = 0.25; }
  dissout(k: number) { this.effets.uDiss.value = k; }
  dispose() { this.root.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) x.dispose(); }); this.root.removeFromParent(); }
}
const ID = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
