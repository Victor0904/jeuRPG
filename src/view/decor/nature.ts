// Végétation et rochers : poses semées dans un fil à part (semis.ts), triées par amas de 32 m et par distance quand l'œil bouge, un appel de dessin par (modèle, niveau, famille).
import * as THREE from 'three';
import type { Placement, WorldData } from '../../world/types';
import type { Quality, ViewCtx } from '../types';
import { SANS_REFLET } from '../terrain';
import type { Bibliotheque, Famille, Piece } from './bibliotheque';
import { Imposteurs } from './imposteurs';
import { NA, NG, SERRE, trier, type Fiches, type Semis } from './semis';
import type { Ordre, Tuilee } from './semis.worker';

export const TUILE = 128, FONDU = 1.12;
const COEF = { basse: 0.6, moyenne: 0.8, haute: 1, ultra: 1.2 } as const, MARGE = 34;     // m : un objet hors du champ peut y porter son ombre

/** Un lot d'instances dessiné d'un coup. Une pose déjà à sa place dans le tampon n'est ni recopiée ni renvoyée : d'une image à l'autre presque rien ne change. */
class Lot {
  n = 0; mesh: THREE.Mesh; private g = new THREE.InstancedBufferGeometry(); private b!: THREE.InstancedInterleavedBuffer; private d: Float32Array; private lo = 1e9; private hi = 0; private neuf = false;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, ombre: THREE.Material | null, ordre: number, private cap = 32) {
    const g = this.g; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = 0; this.d = new Float32Array(cap * SERRE); this.brancher();
    const m = (this.mesh = new THREE.Mesh(g, mat)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = ordre; m.visible = false;
    if (ombre) { m.customDepthMaterial = ombre as THREE.MeshDepthMaterial; m.castShadow = true; } else m.receiveShadow = true;
  }
  private brancher() {
    const b = (this.b = new THREE.InstancedInterleavedBuffer(this.d, SERRE, 1)); b.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('a_lieu', new THREE.InterleavedBufferAttribute(b, 4, 0)); this.g.setAttribute('a_pose', new THREE.InterleavedBufferAttribute(b, 4, 4));
    (this.g as any)._maxInstanceCount = this.cap;       // three retient la taille du premier tampon : sans cela, un tampon agrandi serait tronqué au dessin
  }
  ajouter(s: Float32Array, o: number) {
    if (this.n === this.cap) { this.cap *= 2; const d = new Float32Array(this.cap * SERRE); d.set(this.d); this.d = d; this.neuf = true; }
    const d = this.d, i = this.n++, k = i * SERRE; if (d[k] === s[o] && d[k + 2] === s[o + 2] && d[k + 1] === s[o + 1]) return;
    for (let j = 0; j < SERRE; j++) d[k + j] = s[o + j]; if (i < this.lo) this.lo = i; if (i >= this.hi) this.hi = i + 1;
  }
  finir() {
    if (this.neuf) { this.neuf = false; this.brancher(); }
    else if (this.hi) { const b = this.b; if (b.updateRanges.length > 6) { b.clearUpdateRanges(); b.addUpdateRange(0, this.d.length); } else b.addUpdateRange(this.lo * SERRE, (this.hi - this.lo) * SERRE); b.needsUpdate = true; }
    this.lo = 1e9; this.hi = 0; this.g.instanceCount = this.n; this.mesh.visible = this.n > 0;      // toujours réécrit : la précompilation du moteur remet les anciens états de visibilité
  }
}

// ───────── ombres : un groupe d'objets par cascade, montré pendant le seul passage de cette cascade. Le guet, premier objet du décor, reconnaît la cascade en cours.
const groupes: { g: THREE.Object3D; de: number; a: number }[] = [];
/** g n'existe que pour les ombres des cascades de rang de..a */
export function pourOmbre(g: THREE.Object3D, de: number, a: number) { g.visible = false; groupes.push({ g, de, a }); }
/** à appeler au début de chaque rendu */
export const debutRendu = () => { for (const x of groupes) x.g.visible = false; };
/** Caméras d'ombre du moteur, retenues à leur premier passage, de la plus proche à la plus lointaine : chaque cascade ne reçoit que ce qui y porte ombre. */
const cascades: THREE.OrthographicCamera[] = [];
function rang(c: THREE.OrthographicCamera) {
  if (c.matrixWorld.elements[9] > 0.9999) return 1;                          // vue du ciel (abri de la pluie) : mêmes arbres que la deuxième cascade
  if (!cascades.includes(c)) { cascades.push(c); cascades.sort((a, b) => a.right - b.right); } return cascades.indexOf(c);
}
const invisible = (side: THREE.Side) => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side, shadowSide: side });
export const INVISIBLE: Record<Famille, THREE.Material> = { s: invisible(THREE.FrontSide), n: invisible(THREE.DoubleSide) };

/** s : fin des niveaux 0, 1, 2 en m pour une échelle de 1 */
export interface Type { piece: Piece; vue: Lot[][]; /** par rang de cascade */ ombres: Lot[][]; imposteur: number; taille: number; haut: number; s: [number, number, number] }
export interface Tuile { x: number; y: number; z: number; r: number; /** au-delà, rien n'est visible */ fin: number; d: Float32Array; amas: Float32Array; groupes: Float32Array }

/** Une feuille sur deux : dans la carte d'ombre, un houppier se superpose des dizaines de fois à lui-même ; la moitié suffit à le remplir et coûte moitié moins de pixels. */
function eclaircir(g: THREE.BufferGeometry) {
  const I = g.index!.array, pere = Int32Array.from({ length: g.getAttribute('position').count }, (_, i) => i), tete = (i: number) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) { pere[tete(I[t + 1])] = tete(I[t]); pere[tete(I[t + 2])] = tete(I[t]); }
  const rangs = new Map<number, number>(), garde: number[] = []; for (let t = 0; t < I.length; t += 3) { const k = tete(I[t]); if (!rangs.has(k)) rangs.set(k, rangs.size); if (rangs.get(k)! % 2 === 0) garde.push(I[t], I[t + 1], I[t + 2]); }
  if (rangs.size < 24) return g; const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(garde); return h;
}
/** Tronc et feuillage en un seul maillage, dessiné par le matériau du feuillage (genre 13 = bois) : un appel de dessin au lieu de deux. */
function souder(s: THREE.BufferGeometry, n: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry(), ns = s.getAttribute('position').count; for (const k of ['position', 'normal', 'a_normale', 'uv', 'a_couleur', '_mat']) { const a = s.getAttribute(k), b = n.getAttribute(k), t = new (a.array.constructor as any)(a.array.length + b.array.length); t.set(a.array); t.set(b.array, a.array.length); if (k === '_mat') for (let i = 0; i < ns; i++) t[i * 4 + 2] = 13; g.setAttribute(k, new THREE.BufferAttribute(t, a.itemSize, a.normalized)); }
  g.setIndex([...s.index!.array, ...Array.from(n.index!.array, (i) => i + ns)]); return g;
}
/** petite pièce déjà légère : un seul niveau de détail, donc un seul appel */
const leger = (p: Piece) => p.taille < 2.2 && p.e.tris < 260;
/** clés demandées par le monde mais absentes du catalogue */
export const inconnues = new Set<string>();

export class Nature {
  groupe = new THREE.Group(); private ombres = [0, 1, 2, 3].map(() => new THREE.Group()); private types = new Map<string, number>(); liste: Type[] = []; tuiles = new Map<string, Tuile>(); private toutes: Tuile[] = []; imposteurs: Imposteurs; private fiches: Fiches = {};
  private k = 1; private ombreDist = 200; private derniere = new Float32Array(16); private sale = 2; private heure = 0; visibles = 0; private guet: THREE.Mesh; private temoin = new THREE.Object3D();
  constructor(private ctx: ViewCtx, private lib: Bibliotheque, private w: WorldData) {
    this.groupe.name = 'decor.nature'; this.groupe.updateMatrixWorld = () => {}; /* des centaines de lots, tous à l'origine */ this.imposteurs = new Imposteurs(ctx, lib);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2]), m = (this.guet = new THREE.Mesh(g, INVISIBLE.s)); m.frustumCulled = false; m.castShadow = true; m.name = 'guet';
    m.onBeforeShadow = (_r, _o, _c, sc) => { const k = rang(sc as THREE.OrthographicCamera); for (const x of groupes) x.g.visible = k >= x.de && k <= x.a; };
    this.temoin.visible = false; this.groupe.add(m, this.temoin, this.imposteurs.groupe, ...this.ombres); this.ombres.forEach((o, i) => pourOmbre(o, i, i));
    for (const [cle, p] of lib.pieces) if (p.niveaux[0].s || p.niveaux[0].n) this.fiches[cle] = { taille: p.taille, haut: p.e.size[1], lierre: p.lierre, sway: p.e.sway };
    this.regler(ctx.quality); for (const cle of lib.pieces.keys()) if (/^(nature|perso)\//.test(cle)) this.type(cle);                        // tout est prêt derrière l'écran de chargement
  }
  regler(q: Quality) {
    this.k = COEF[q.level]; this.ombreDist = q.shadowDist; for (const t of this.liste) this.seuils(t); for (const t of this.toutes) this.portee(t); this.imposteurs.regler(q); this.sale = 2; cascades.length = 0;
  }
  private seuils(t: Type) {
    const k = this.k, T = t.taille, arbre = t.imposteur >= 0;
    if (arbre) t.s = [Math.min(60, 8 + T * 2.2) * k, Math.min(130, T * 8) * k, Math.min(260, 50 + T * 11) * k];
    else if (T < 2.2) { const fin = (T < 1.2 ? 22 + 34 * T : 30 + T * 34) * k, a = leger(t.piece) ? fin : (9 + T * 9) * k; t.s = [a, a, fin]; }   // petites plantes : un ou deux niveaux suffisent
    else t.s = [Math.min(90, 8 + T * 4) * k, Math.min(260, 14 + T * 13) * k, (T < 6 ? 30 + T * 34 : T * (/Tree|arbre/.test(t.piece.cle) ? 40 : 75)) * k];
    if (arbre) this.imposteurs.seuil(t.imposteur, t.s[2], t.s[0]);
    t.vue.forEach((v, l) => { for (const { mesh } of v) { const e = mesh.matrixWorld.elements; e[3] = l ? t.s[l - 1] : -1; e[7] = t.s[l]; } });       // lus par le nuanceur dans la dernière ligne de la matrice (matieres.ts)
  }
  type(cle: string): number {
    const deja = this.types.get(cle); if (deja !== undefined) return deja;
    const piece = this.lib.pieces.get(cle)!, T = piece.taille, petit = T < 2.2, plante = piece.e.sway === 'herbe', arbre = piece.e.sway === 'feuilles' && T > 3.4, m = this.lib.matieres, N = piece.niveaux, i = this.liste.length;
    const t: Type = { piece, vue: [[], [], []], ombres: [[], [], [], []], imposteur: arbre ? this.imposteurs.ajouter(piece) : -1, taille: T, haut: piece.e.size[1], s: [0, 0, 0] }, soude = N[2].s && N[2].n ? souder(N[2].s, N[2].n) : null;
    for (let l = 0; l < 3; l++) for (const f of ['s', 'n'] as const) {
      const g = l === 2 && soude ? (f === 'n' ? soude : undefined) : N[l][f]; if (!g || (petit && l === 1) || (l && leger(piece))) continue;
      const lot = new Lot(g, f === 's' ? m.solide : m.feuillage, null, l * 2 + (f === 'n' ? 1 : 0)); lot.mesh.name = `${cle}.${l}${f}`; t.vue[l].push(lot); this.groupe.add(lot.mesh);
      if (T < 4 || plante || (l && t.imposteur >= 0)) lot.mesh.layers.set(SANS_REFLET);      // dans l'eau, les silhouettes prennent le relais dès la fin du premier niveau
    }
    // ombres : silhouette allégée, plus encore dans les cascades lointaines ; les petites plantes n'en portent que tout près
    if (T > 0.45) for (let p = 0, o: Lot | null = null; p < 4; p++) {
      if (T < [0, 1.6, 2.6, 2.6][p] || (p > 1 && plante)) continue; const { s, n } = N[p ? 2 : 1]; if (!s && !n) continue;
      const src: THREE.BufferGeometry = p > 1 && o ? o.mesh.geometry : n ? (s ? souder(s, eclaircir(n)) : eclaircir(n)) : s!, f = n ? 'n' : 's', lot: Lot = new Lot(src, INVISIBLE[f], m.ombre[f], 0); lot.mesh.name = `${cle}.o${p}`; t.ombres[p].push(lot); this.ombres[p].add(lot.mesh); if (p) o = lot;
    }
    this.types.set(cle, i); this.liste.push(t); this.seuils(t); return i;
  }
  /** Semis → tuile prête à trier */
  private poser(cle: string, s: Semis): Tuile {
    const { d, amas, groupes, cles } = s, num = cles.map((c) => this.type(c)), t: Tuile = { x: 0, y: 0, z: 0, r: 0, fin: 0, d, amas, groupes }; for (let i = 0; i < groupes.length; i += NG) groupes[i] = num[groupes[i]];
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < amas.length; i += NA) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], amas[i + c] - amas[i + 3]); hi[c] = Math.max(hi[c], amas[i + c] + amas[i + 3]); }
    if (amas.length) { t.x = (lo[0] + hi[0]) / 2; t.y = (lo[1] + hi[1]) / 2; t.z = (lo[2] + hi[2]) / 2; t.r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; }
    this.portee(t); this.tuiles.set(cle, t); this.toutes.push(t); this.sale = Math.max(1, this.sale); return t;
  }
  private portee(t: Tuile) {
    t.fin = 0; const { amas, groupes } = t; for (let a = 0; a < amas.length; a += NA) { let m = 0; for (let i = amas[a + 5] * NG; i < amas[a + 6] * NG; i += NG) m = Math.max(m, this.liste[groupes[i]].s[2] * groupes[i + 3] * FONDU); amas[a + 4] = m; t.fin = Math.max(t.fin, m); }
  }
  /** objets d'un lieu (arbres d'une place, grandes ruines…) */
  lieu(cle: string, l: Placement[]) { this.imposteurs.recevoir('lieux', this.poser('lieu ' + cle, trier(l, this.fiches, this.w, inconnues)), this.liste); }

  // ───────── semis du monde
  private fil: Worker | null = null; private N = 0; private D = 0; private faits = 0; private recues: Tuilee[] = []; private reste = new Map<string, number>(); private dit = new THREE.Vector2(); private panne = false; total = 0;
  demarrer(x: number, z: number) {
    if (this.total) return this.suivre(x, z); this.D = this.w.size / 2; const N = (this.N = Math.round(this.w.size / TUILE)); this.total = N * N; this.dit.set(x, z);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const b = this.bloc(i, j); this.reste.set(b, (this.reste.get(b) ?? 0) + 1); }
    const f = (this.fil = new Worker(new URL('./semis.worker.ts', import.meta.url), { type: 'module' })); f.onmessage = (e: MessageEvent<Tuilee>) => { this.recues.push(e.data); };
    f.onerror = (e) => { console.error('décor : le semis à part est en panne, il continue ici', e.message); this.panne = true; f.terminate(); this.fil = null; }; f.postMessage({ x, z, base: document.baseURI, fiches: this.fiches, tuile: TUILE, bloc: Imposteurs.BLOC } satisfies Ordre);
  }
  private bloc(i: number, j: number) { return Math.floor(i / Imposteurs.BLOC) + ',' + Math.floor(j / Imposteurs.BLOC); }
  private suivre(x: number, z: number) { if (this.fil && Math.hypot(x - this.dit.x, z - this.dit.y) > 40) { this.dit.set(x, z); this.fil.postMessage({ x, z } satisfies Ordre); } }
  get enAttente() { return this.total - this.faits; }
  /** reste-t-il une tuile à semer à moins de r ? */
  manque(x: number, z: number, r: number) { return this.absente(x, z, r) >= 0; }
  private absente(x: number, z: number, r: number) {
    const { N, D } = this; let m = r, k = -1; if (this.enAttente) for (let j = Math.max(0, Math.floor((z - r + D) / TUILE)); j <= Math.min(N - 1, Math.floor((z + r + D) / TUILE)); j++) for (let i = Math.max(0, Math.floor((x - r + D) / TUILE)); i <= Math.min(N - 1, Math.floor((x + r + D) / TUILE)); i++) { const d = Math.hypot((i + 0.5) * TUILE - D - x, (j + 0.5) * TUILE - D - z); if (d < m && !this.tuiles.has(i + ',' + j)) { m = d; k = j * N + i; } }
    return k;
  }
  /** range les tuiles reçues pendant ms, et prévient le semis de la position du joueur */
  avancer(ms: number, x: number, z: number) {
    if (!this.enAttente) return; const t0 = performance.now(); this.suivre(x, z);
    do {
      let t = this.recues.shift(); if (!t && this.panne) { const k = this.absente(x, z, 1e5), tx = k % this.N, tz = Math.floor(k / this.N); t = { ...trier(this.w.scatter(tx, tz), this.fiches, this.w, inconnues), tx, tz }; } if (!t) return;
      const b = this.bloc(t.tx, t.tz), r = this.reste.get(b)! - 1; this.imposteurs.recevoir(b, this.poser(t.tx + ',' + t.tz, t), this.liste); this.reste.set(b, r); if (!r) this.imposteurs.construire(b); if (++this.faits === this.total) { this.fil?.terminate(); this.fil = null; }
    } while (performance.now() - t0 < ms);
  }

  /** Remplit les lots pour cette caméra. plans : 6 plans du champ, à plat. */
  choisir(cam: THREE.PerspectiveCamera, plans: Float32Array) {
    const amorce = this.temoin.visible; if (amorce) this.sale = 2;                                                    // le moteur montre tout pour tout envoyer à la carte : chaque lot reçoit une pose, sous terre
    const e = cam.matrixWorld.elements, der = this.derniere; let bouge = this.sale > 0; for (let i = 0; i < 16; i++) if (Math.abs(der[i] - e[i]) > 1e-5) bouge = true;
    const h0 = this.ctx.shared.uTime.value, L = this.liste, nl = L.length; if (!bouge && Math.abs(h0 - this.heure) < 0.5) return; der.set(e); if (this.sale) this.sale--; this.heure = h0;    // le soleil tourne, même vu d'un joueur immobile
    for (let i = 0; i < nl; i++) { const t = L[i]; for (const v of t.vue) for (const l of v) l.n = 0; for (const v of t.ombres) for (const l of v) l.n = 0; }
    const cx = e[12], cy = e[13], cz = e[14], OD = this.ombreDist + 20, nc = Math.min(4, cascades.length), F2 = FONDU * FONDU; this.visibles = 0;
    for (let it = 0; it < this.toutes.length; it++) {
      const tu = this.toutes[it], tx = tu.x - cx, tz = tu.z - cz, tR = tu.fin + tu.r; if (tx * tx + tz * tz > tR * tR) continue;
      let dehors = false; for (let i = 0; i < 24; i += 4) if (plans[i] * tu.x + plans[i + 1] * tu.y + plans[i + 2] * tu.z + plans[i + 3] < -tu.r - MARGE) { dehors = true; break; } if (dehors) continue;
      const { d, amas, groupes: G } = tu;
      for (let a = 0; a < amas.length; a += NA) {
        const ax = amas[a], ay = amas[a + 1], az = amas[a + 2], ar = amas[a + 3], da = Math.sqrt((ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2) - ar; if (da > amas[a + 4]) continue;
        let q = 1e9; for (let i = 0; i < 24; i += 4) { const v = plans[i] * ax + plans[i + 1] * ay + plans[i + 2] * az + plans[i + 3]; if (v < q) q = v; } if (q < -ar - MARGE) continue;
        const vu = q > -ar, coupe = q < ar; let ombre = 0;
        if (da < OD) for (let c = 0; c < nc; c++) { const sc = cascades[c], m = sc.matrixWorldInverse.elements, R = sc.right + ar; if (Math.abs(m[0] * ax + m[4] * ay + m[8] * az + m[12]) < R && Math.abs(m[1] * ax + m[5] * ay + m[9] * az + m[13]) < R) ombre |= 1 << c; }
        if (!vu && !ombre) continue;
        for (let g = amas[a + 5] * NG, gn = amas[a + 6] * NG; g < gn; g += NG) {
          const t = L[G[g]], smax = G[g + 3], [s0, s1, s2] = t.s; if (da > s2 * smax * FONDU) continue;
          const h = t.haut * 0.5, r0 = t.taille * 0.62, [v0, v1, v2] = t.vue, O = t.ombres; let om = 0; if (ombre) for (let c = 0; c < nc; c++) if (O[c].length) om |= ombre & (1 << c); if (!vu && !om) continue;
          for (let i = 0, o = G[g + 1], n = G[g + 2]; i < n; i++, o += SERRE) {
            const x = d[o], y = d[o + 1], z = d[o + 2], s = d[o + 3], dx = x - cx, dy = y - cy, dz = z - cz, D2 = (dx * dx + dy * dy + dz * dz) / (s * s); if (D2 > s2 * s2 * F2) continue;
            const r = r0 * s, yy = y + h * s; let ici = vu;
            if (coupe && vu) for (let p = 0; p < 24; p += 4) if (plans[p] * x + plans[p + 1] * yy + plans[p + 2] * z + plans[p + 3] < -r) { ici = false; break; }
            if (ici) {
              this.visibles++;
              if (D2 < s0 * s0 * F2) for (const l of v0) l.ajouter(d, o);
              if (D2 >= s0 * s0 && D2 < s1 * s1 * F2) for (const l of v1) l.ajouter(d, o);
              if (D2 >= s1 * s1) for (const l of v2) l.ajouter(d, o);
            }
            if (om) { const D = Math.sqrt(D2) * s; if (D < OD) for (let c = 0; c < nc; c++) {
              // dans le couloir de lumière de la cascade, et pas là où la précédente suffit
              if (c && D < 0.6 * cascades[c - 1].right - 4.4 * h * s) break; if (!(om & (1 << c))) continue; const sc = cascades[c], m = sc.matrixWorldInverse.elements, R = sc.right + r;
              const u = m[0] * x + m[4] * yy + m[8] * z + m[12]; if (u > R || u < -R) continue; const w = m[1] * x + m[5] * yy + m[9] * z + m[13]; if (w > R || w < -R) continue; for (const l of O[c]) l.ajouter(d, o);
            } }
          }
        }
      }
    }
    for (let i = 0; i < nl; i++) { const t = L[i]; for (const v of t.vue) for (const l of v) { if (amorce && !l.n) l.ajouter(SOUS_TERRE, 0); l.finir(); } for (const v of t.ombres) for (const l of v) { if (amorce && !l.n) l.ajouter(SOUS_TERRE, 0); l.finir(); } }
    this.imposteurs.choisir(cx, cz);
  }
}
const SOUS_TERRE = new Float32Array([0, -9000, 0, 1, 0, 0, 0, 0]);
