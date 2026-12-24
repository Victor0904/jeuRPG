// Végétation et rochers : tuiles de scatter() en tableaux compacts, tri par champ et par distance à chaque image, un appel de dessin par (modèle, niveau, famille).
import * as THREE from 'three';
import type { Placement, WorldData } from '../../world/types';
import type { Quality, ViewCtx } from '../types';
import { SANS_REFLET } from '../terrain';
import type { Bibliotheque, Famille, Piece } from './bibliotheque';
import { ecrirePose, PAS } from './pose';
import { Imposteurs } from './imposteurs';

export const TUILE = 128, FONDU = 1.12;
const COEF = { basse: 0.6, moyenne: 0.8, haute: 1, ultra: 1.2 } as const;

/** Un lot d'instances dessiné d'un coup : tampon rempli par le processeur, renvoyé à la carte seulement s'il a changé. */
class Lot {
  n = 0; mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private b: THREE.InstancedInterleavedBuffer; d: Float32Array;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, private ombre: THREE.Material | null, ordre: number, private cap = 32) {
    const g = (this.g = new THREE.InstancedBufferGeometry()); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = 0;
    this.d = new Float32Array(cap * PAS); this.b = this.brancher();
    const m = (this.mesh = new THREE.Mesh(g, mat)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = ordre; m.visible = false;
    if (ombre) { m.customDepthMaterial = ombre as THREE.MeshDepthMaterial; m.castShadow = true; } else m.receiveShadow = true;
  }
  private brancher() {
    const b = new THREE.InstancedInterleavedBuffer(this.d, PAS, 1); b.setUsage(THREE.DynamicDrawUsage);
    ['a_lieu', 'a_sens', 'a_teinte', 'a_couvre'].forEach((k, i) => this.g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    (this.g as any)._maxInstanceCount = this.cap;       // three retient la taille du premier tampon : sans cela, un tampon agrandi serait tronqué au dessin
    return b;
  }
  ajouter(s: Float32Array, o: number, dIn: number, dOut: number) {
    if (this.n === this.cap) { this.cap *= 2; const d = new Float32Array(this.cap * PAS); d.set(this.d); this.d = d; this.neuf = true; }
    const d = this.d, k = this.n++ * PAS; for (let i = 0; i < PAS; i++) d[k + i] = s[o + i];
    d[k + 6] = dIn; d[k + 7] = dOut;
  }
  private neuf = false;
  finir() {
    if (this.neuf) { this.neuf = false; this.b = this.brancher(); }
    else if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * PAS); this.b.needsUpdate = true; }
    if (!this.ombre) this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;                    // toujours réécrit : la précompilation du moteur remet les anciens états de visibilité
  }
  /** dessiné dans l'ombre seulement, pour la cascade de ce rang */
  ombreSeule(k: number) {
    ombreSeulement(this.mesh); this.mesh.onBeforeShadow = (_r, _s, _c, sc) => { this.g.instanceCount = rang(sc as THREE.OrthographicCamera) === k ? this.n : 0; };
    return this;
  }
}
/** Un objet qui ne sert qu'à l'ombre n'a rien à faire dans la liste d'affichage (elle coûte au processeur même sans rien dessiner). three parcourt la scène deux fois par rendu,
 *  d'abord pour l'affichage puis pour les ombres : le témoin, premier objet du décor, compte les passages. */
let passages = 0;
export const debutRendu = () => { passages = 0; };
export function temoin() { const o = new THREE.Mesh(new THREE.BufferGeometry()); o.layers.test = () => { passages++; return false; }; o.name = 'temoin'; return o; }
export function ombreSeulement(m: THREE.Mesh) { m.layers.test = () => passages > 1; }
/** Caméras d'ombre du moteur, retenues à leur premier passage, de la plus proche à la plus lointaine : chaque cascade ne reçoit que ce qui y porte ombre. */
const cascades: THREE.OrthographicCamera[] = [];
function rang(c: THREE.OrthographicCamera) {
  if (c.matrixWorld.elements[9] > 0.9999) return 1;                          // vue du ciel (abri de la pluie) : mêmes arbres que la deuxième cascade
  if (!cascades.includes(c)) { cascades.push(c); cascades.sort((a, b) => a.right - b.right); } return cascades.indexOf(c);
}

interface Type { piece: Piece; vue: (Partial<Record<Famille, Lot>>)[]; /** par rang de cascade */ ombres: Lot[][]; imposteur: number; taille: number; haut: number; /** seuils en m pour une échelle de 1 : fin du niveau 0, 1, 2 */ s: [number, number, number] }
export interface Groupe { t: Type; d: Float32Array; n: number }
export interface Tuile { x: number; z: number; r: number; y0: number; y1: number; groupes: Groupe[] }

/** Une feuille sur deux : dans la carte d'ombre, un houppier se superpose des dizaines de fois à lui-même ; la moitié suffit à le remplir et coûte moitié moins de pixels. */
function eclaircir(g: THREE.BufferGeometry) {
  const I = g.index!.array, pere = Int32Array.from({ length: g.getAttribute('position').count }, (_, i) => i), tete = (i: number) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) { pere[tete(I[t + 1])] = tete(I[t]); pere[tete(I[t + 2])] = tete(I[t]); }
  const rangs = new Map<number, number>(), garde: number[] = []; for (let t = 0; t < I.length; t += 3) { const k = tete(I[t]); if (!rangs.has(k)) rangs.set(k, rangs.size); if (rangs.get(k)! % 2 === 0) garde.push(I[t], I[t + 1], I[t + 2]); }
  if (rangs.size < 24) return g; const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(garde); return h;
}
/** petite pièce déjà légère : un seul niveau de détail, donc un seul appel */
const leger = (p: Piece) => p.taille < 2.2 && p.e.tris < 260;

export class Nature {
  groupe = new THREE.Group(); private types = new Map<string, Type>(); private liste: Type[] = []; tuiles = new Map<string, Tuile>(); imposteurs: Imposteurs;
  private k = 1; private ombreDist = 200; private derniere = new Float32Array(16); private sale = true; private heure = 0; visibles = 0;
  private aFaire: { tx: number; tz: number; bloc: string }[] = []; private fait = 0; total = 0;
  constructor(private ctx: ViewCtx, private lib: Bibliotheque, private w: WorldData) {
    this.groupe.name = 'decor.nature'; this.groupe.add(temoin()); this.groupe.updateMatrixWorld = () => {}; /* des centaines de lots, tous à l'origine */ this.imposteurs = new Imposteurs(ctx, lib); this.groupe.add(this.imposteurs.groupe); this.regler(ctx.quality);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2]), guet = new Lot(g, lib.matieres.solide, lib.matieres.ombre.s, 0).ombreSeule(9).mesh; guet.visible = true; this.groupe.add(guet); // toujours là : fait connaître les cascades
  }
  regler(q: Quality) { this.k = COEF[q.level]; this.ombreDist = q.shadowDist; for (const t of this.liste) this.seuils(t); this.imposteurs.regler(q, this.k); this.sale = true; cascades.length = 0; }
  private seuils(t: Type) {
    const k = this.k, T = t.taille, arbre = t.imposteur >= 0;
    if (arbre) t.s = [Math.min(60, 8 + T * 2.2) * k, Math.min(130, T * 8) * k, Math.min(260, 50 + T * 11) * k];
    else if (T < 2.2) { const fin = (T < 1.2 ? 22 + 34 * T : 30 + T * 34) * k, a = leger(t.piece) ? fin : (9 + T * 9) * k; t.s = [a, a, fin]; }   // petites plantes : un ou deux niveaux suffisent
    else t.s = [Math.min(90, 8 + T * 4) * k, Math.min(260, 14 + T * 13) * k, (T < 6 ? 30 + T * 34 : T * (/Tree|arbre/.test(t.piece.cle) ? 40 : 75)) * k];
    if (arbre) this.imposteurs.seuil(t.imposteur, t.s[2]);
  }
  type(cle: string): Type | null {
    let t = this.types.get(cle); if (t) return t;
    const piece = this.lib.pieces.get(cle); if (!piece || !(piece.niveaux[0].s || piece.niveaux[0].n)) return null;
    const T = piece.taille, petit = T < 2.2, plante = piece.e.sway === 'herbe', arbre = piece.e.sway === 'feuilles' && T > 3.4, m = this.lib.matieres;
    t = { piece, vue: [{}, {}, {}], ombres: [[], [], [], []], imposteur: arbre ? this.imposteurs.ajouter(piece) : -1, taille: T, haut: piece.e.size[1], s: [0, 0, 0] }; this.seuils(t);
    for (let l = 0; l < 3; l++) for (const f of ['s', 'n'] as const) {
      const g = piece.niveaux[l][f]; if (!g || (petit && l === 1) || (l && leger(piece))) continue;
      const lot = new Lot(g, f === 's' ? m.solide : m.feuillage, null, l * 2 + (f === 'n' ? 1 : 0)); if (T < 4 || plante) lot.mesh.layers.set(SANS_REFLET); lot.mesh.name = `${cle}.${l}${f}`; t.vue[l][f] = lot; this.groupe.add(lot.mesh);
    }
    // ombres : silhouette allégée, plus encore dans les cascades lointaines ; les petites plantes n'en portent que tout près
    if (T > 0.45) for (const f of ['s', 'n'] as const) for (let p = 0; p < 4; p++) {
      if (T < [0, 1.6, 2.6, 2.6][p] || (p > 1 && plante)) continue; const g = piece.niveaux[p ? 2 : 1][f]; if (!g) continue;
      const lot = new Lot(f === 'n' ? eclaircir(g) : g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: f === 'n' ? THREE.DoubleSide : THREE.FrontSide, shadowSide: f === 'n' ? THREE.DoubleSide : THREE.FrontSide }), m.ombre[f], 0).ombreSeule(p); t.ombres[p].push(lot); this.groupe.add(lot.mesh);
    }
    this.types.set(cle, t); this.liste.push(t); return t;
  }
  /** Placement[] → tuile prête à trier */
  convertir(l: Placement[], x: number, z: number, demi: number): Tuile {
    const par = new Map<Type, Placement[]>(), out: Tuile = { x, z, r: demi * 1.42, y0: 1e9, y1: -1e9, groupes: [] };
    for (const p of l) { const t = this.type(p.asset); if (!t) { inconnues.add(p.asset); continue; } const a = par.get(t); if (a) a.push(p); else par.set(t, [p]); out.y0 = Math.min(out.y0, p.y); out.y1 = Math.max(out.y1, p.y + t.haut * p.s); const dx = Math.hypot(p.x - x, p.z - z) + t.taille * p.s * 0.6; if (dx > out.r) out.r = dx; }
    for (const [t, a] of par) { const d = new Float32Array(a.length * PAS); a.forEach((p, i) => ecrirePose(d, i * PAS, this.w, p, t.piece)); out.groupes.push({ t, d, n: a.length }); }
    return out;
  }
  poser(cle: string, t: Tuile | null) { if (t) this.tuiles.set(cle, t); else this.tuiles.delete(cle); this.sale = true; }

  /** File des tuiles du monde, des plus proches aux plus lointaines, par blocs d'imposteurs entiers. */
  demarrer(x: number, z: number) {
    const N = Math.round(this.w.size / TUILE), B = Imposteurs.BLOC, D = this.w.size / 2; x += D; z += D;                 // tuile 0 = coin nord-ouest du monde
    const blocs = new Map<string, { d: number; l: { tx: number; tz: number; bloc: string }[] }>();
    for (let tz = 0; tz < N; tz++) for (let tx = 0; tx < N; tx++) {
      const bx = Math.floor(tx / B), bz = Math.floor(tz / B), k = bx + ',' + bz; let b = blocs.get(k); if (!b) blocs.set(k, (b = { d: Math.hypot((bx + 0.5) * B * TUILE - x, (bz + 0.5) * B * TUILE - z), l: [] })); b.l.push({ tx, tz, bloc: k });
    }
    const pres = (t: { tx: number; tz: number }) => Math.hypot((t.tx + 0.5) * TUILE - x, (t.tz + 0.5) * TUILE - z);
    const tous = [...blocs.values()].sort((a, b) => a.d - b.d).flatMap((b) => b.l), proches = tous.filter((t) => pres(t) < 520).sort((a, b) => pres(a) - pres(b)), vus = new Set(proches);
    this.aFaire = [...proches, ...tous.filter((t) => !vus.has(t))]; this.fait = 0; this.total = this.aFaire.length;
    this.reste.clear(); for (const t of this.aFaire) this.reste.set(t.bloc, (this.reste.get(t.bloc) ?? 0) + 1);
  }
  private reste = new Map<string, number>();
  get enAttente() { return this.aFaire.length - this.fait; }
  /** reste-t-il une tuile à semer à moins de r ? */
  manque(x: number, z: number, r: number) { const D = this.w.size / 2; for (let i = this.fait; i < Math.min(this.aFaire.length, this.fait + 120); i++) { const t = this.aFaire[i]; if (Math.hypot((t.tx + 0.5) * TUILE - D - x, (t.tz + 0.5) * TUILE - D - z) < r) return true; } return false; }
  /** sème pendant ms ; les tuiles autour de (x, z) passent en tête de file */
  avancer(ms: number, x?: number, z?: number) {
    const t0 = performance.now(), D = this.w.size / 2;
    if (x !== undefined && this.enAttente) { const tx = Math.floor((x + D) / TUILE), tz = Math.floor((z! + D) / TUILE); for (let i = this.fait, k = this.fait; i < this.aFaire.length && k < this.fait + 9; i++) { const a = this.aFaire[i]; if (Math.abs(a.tx - tx) <= 1 && Math.abs(a.tz - tz) <= 1) { this.aFaire[i] = this.aFaire[k]; this.aFaire[k++] = a; } } }
    while (this.fait < this.aFaire.length) {
      const { tx, tz, bloc } = this.aFaire[this.fait++], t = this.convertir(this.w.scatter(tx, tz), (tx + 0.5) * TUILE - D, (tz + 0.5) * TUILE - D, TUILE / 2);
      this.tuiles.set(tx + ',' + tz, t); if (x === undefined || Math.hypot(t.x - x, t.z - z!) < 450) this.sale = true;      // au loin, le tri suivant suffit
      this.imposteurs.recevoir(bloc, t.groupes);
      const r = this.reste.get(bloc)! - 1; this.reste.set(bloc, r); if (!r) this.imposteurs.construire(bloc);
      if (performance.now() - t0 > ms) break;
    }
  }

  /** Remplit les lots pour cette caméra. plans : 6 plans du champ, à plat. */
  choisir(cam: THREE.PerspectiveCamera, plans: Float32Array) {
    const e = cam.matrixWorld.elements, der = this.derniere; let bouge = this.sale; for (let i = 0; i < 16; i++) if (Math.abs(der[i] - e[i]) > 1e-5) bouge = true;
    const h0 = this.ctx.shared.uTime.value; if (!bouge && Math.abs(h0 - this.heure) < 0.5) return; der.set(e); this.sale = false; this.heure = h0;    // le soleil tourne, même vu d'un joueur immobile
    for (const t of this.liste) { for (const v of t.vue) { if (v.s) v.s.n = 0; if (v.n) v.n.n = 0; } for (const o of t.ombres) for (const l of o) l.n = 0; }
    const cx = e[12], cy = e[13], cz = e[14], OD = this.ombreDist + 20, marge = 34, nc = Math.min(4, cascades.length); this.visibles = 0;
    for (const tu of this.tuiles.values()) {
      const dt = Math.hypot(tu.x - cx, tu.z - cz) - tu.r; if (dt > 2200) continue;
      // tuile entière hors du champ (marge comprise : son ombre peut y entrer)
      const my = (tu.y0 + tu.y1) / 2, R = Math.hypot(tu.r, (tu.y1 - tu.y0) / 2); let dehors = false, coupe = false;
      for (let i = 0; i < 24; i += 4) { const s = plans[i] * tu.x + plans[i + 1] * my + plans[i + 2] * tu.z + plans[i + 3]; if (s < -R - marge) { dehors = true; break; } if (s < R + marge) coupe = true; }
      if (dehors) continue;
      for (const { t, d, n } of tu.groupes) {
        const s0 = t.s[0], s1 = t.s[1], s2 = t.s[2]; if (dt > s2 * 2.2) continue;
        const h = t.haut * 0.5, r0 = t.taille * 0.62, no = Math.min(nc, t.ombres[2].length ? 4 : t.ombres[1].length ? 2 : t.ombres[0].length);
        for (let i = 0, o = 0; i < n; i++, o += PAS) {
          const x = d[o], y = d[o + 1], z = d[o + 2], s = d[o + 3], dx = x - cx, dy = y - cy, dz = z - cz, D = Math.sqrt(dx * dx + dy * dy + dz * dz), S2 = s2 * s; if (D > S2 * FONDU) continue;
          let q = 1e9; if (coupe) { const yy = y + h * s; for (let p = 0; p < 24; p += 4) { const v = plans[p] * x + plans[p + 1] * yy + plans[p + 2] * z + plans[p + 3]; if (v < q) q = v; } }
          const r = r0 * s; if (q < -r - marge) continue;
          if (q > -r) {
            const S0 = s0 * s, S1 = s1 * s; this.visibles++;
            if (D < S0 * FONDU) { const v = t.vue[0]; v.s?.ajouter(d, o, -1, S0); v.n?.ajouter(d, o, -1, S0); }
            if (D >= S0 && D < S1 * FONDU) { const v = t.vue[1]; v.s?.ajouter(d, o, S0, S1); v.n?.ajouter(d, o, S0, S1); }
            if (D >= S1) { const v = t.vue[2]; v.s?.ajouter(d, o, S1, S2); v.n?.ajouter(d, o, S1, S2); }
          }
          if (D < OD) for (let c = 0; c < no; c++) {
            // dans le couloir de lumière de la cascade, et pas là où la précédente suffit
            const cam = cascades[c], m = cam.matrixWorldInverse.elements, yy = y + h * s, R = cam.right + r; if (c && D < 0.6 * cascades[c - 1].right - 4.4 * h * s) break;
            const u = m[0] * x + m[4] * yy + m[8] * z + m[12]; if (u > R || u < -R) continue; const w = m[1] * x + m[5] * yy + m[9] * z + m[13]; if (w > R || w < -R) continue;
            for (const l of t.ombres[c]) l.ajouter(d, o, 0, 1);
          }
        }
      }
    }
    for (const t of this.liste) { for (const v of t.vue) { v.s?.finir(); v.n?.finir(); } for (const o of t.ombres) for (const l of o) l.finir(); }
    this.imposteurs.choisir(cx, cz);
  }
}
/** clés demandées par le monde mais absentes du catalogue */
export const inconnues = new Set<string>();
