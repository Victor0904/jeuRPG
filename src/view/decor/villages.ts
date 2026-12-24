// Villages, camps, ruines et lieux : pièces fusionnées par cellule de 48 m (vue lointaine : par bloc de 4 × 4 cellules) et par niveau de détail, construites au fil de l'eau (jamais plus de 2 ms par image).
import * as THREE from 'three';
import type { Placement, Settlement, WorldData } from '../../world/types';
import type { Quality, ViewCtx } from '../types';
import type { Bibliotheque, Famille, Piece } from './bibliotheque';
import { fusionner, type Posee } from './fusion';
import { inconnues, ombreSeulement, type Nature } from './nature';
import { ecrirePose, PAS } from './pose';

const C = 48, FAM: Famille[] = ['s', 'n'];
type Niveau = { etat: 0 | 1 | 2; m: THREE.Mesh[] };                 // vide, en construction, prêt
interface Cellule { l: Posee[]; petits: Posee[]; x: number; y: number; z: number; r: number; niv: Niveau[]; ombre: THREE.Mesh[] }
interface Bloc extends Niveau { l: Posee[]; x: number; y: number; z: number; r: number; /** plus grande pièce : fixe la distance de disparition */ taille: number }
/** cheminée ou feu de camp : la fumée en part */
export interface Foyer { x: number; y: number; z: number; camp: boolean }

/** pièces plates au ras du sol : l'herbe ne pousse pas au travers */
const PLATES = /autel|Floor|RockPath|estrade|fontaine|puits|tente|Stair|entree_|Stall|Table|crypte/;

export class Villages {
  dalles: { x: number; z: number; yaw: number; hx: number; hz: number }[] = [];
  groupe = new THREE.Group(); private cellules = new Map<string, Cellule>(); private blocs = new Map<string, Bloc>(); private travaux: Generator<void, void>[] = []; private seuils = [70, 210, 1800];
  foyers: Foyer[] = []; private roues: { g: THREE.Group; d: number; x: number; y: number; z: number }[] = []; private coffres = new Map<string, { g: THREE.Group; k: number; ouvert: boolean }>();
  constructor(private ctx: ViewCtx, private lib: Bibliotheque, nature: Nature, private w: WorldData) {
    this.groupe.name = 'decor.villages'; this.regler(ctx.quality);
    for (const s of w.settlements) this.repartir(s, nature); nature.imposteurs.construire('lieux');
  }
  regler(q: Quality) { const k = { basse: 0.65, moyenne: 0.85, haute: 1, ultra: 1.25 }[q.level]; this.seuils = [70 * k, 210 * k, Math.min(q.viewDist, 2600)]; for (const b of this.blocs.values()) for (const m of b.m) this.bornes(m, b); }
  private repartir(s: Settlement, nature: Nature) {
    const grands: Placement[] = [], poi = this.w.pois.find((p) => p.id === s.poi), mobiles = s.props.filter((p) => p.asset === 'perso/moulin_ailes');
    for (const p of s.props) {
      const piece = this.lib.pieces.get(p.asset); if (!piece) { inconnues.add(p.asset); continue; }
      if (p.asset === 'perso/moulin_ailes') { this.roue(piece, p.x, p.y, p.z, p.yaw, p.s); continue; }
      if (piece.e.avec && !mobiles.length) for (const a of piece.e.avec) { const c = Math.cos(p.yaw), q = Math.sin(p.yaw), [x, y, z] = a.p, r = this.lib.pieces.get(a.k)!; this.roue(r, p.x + (c * x + q * z) * p.s, p.y + y * p.s, p.z + (c * z - q * x) * p.s, p.yaw, p.s); }
      if (p.asset === 'props/Chest_Wood' && poi?.kind === 'coffre') { this.coffre(s.poi, piece, p); continue; }
      if ((piece.e.sway === 'feuilles' && piece.taille > 3.4) || piece.taille * p.s > 14) { grands.push(p); continue; }
      if (/Prop_Chimney|feu_camp/.test(p.asset)) this.foyers.push({ x: p.x, y: p.y + piece.e.box[4] * p.s * 0.95, z: p.z, camp: p.asset === 'perso/feu_camp' });
      if (PLATES.test(p.asset)) { const [a, , c, d, , f] = piece.e.box, u = (a + d) / 2 * p.s, v = (c + f) / 2 * p.s, k = Math.cos(p.yaw), q = Math.sin(p.yaw); this.dalles.push({ x: p.x + k * u + q * v, z: p.z + k * v - q * u, yaw: p.yaw, hx: (d - a) / 2 * p.s, hz: (f - c) / 2 * p.s }); }
      const i = Math.floor(p.x / C), j = Math.floor(p.z / C), k = i + ',' + j; let c = this.cellules.get(k);
      if (!c) this.cellules.set(k, (c = { l: [], petits: [], x: (i + 0.5) * C, y: p.y, z: (j + 0.5) * C, r: 0, niv: [0, 1].map(() => ({ etat: 0, m: [] })), ombre: [] }));
      const d = new Float32Array(PAS); ecrirePose(d, 0, this.w, p, piece, true); c.r = Math.max(c.r, Math.hypot(p.x - c.x, p.z - c.z, p.y - c.y) + piece.taille * p.s); d[0] -= c.x; d[1] -= c.y; d[2] -= c.z;
      const T = piece.taille * p.s; (T > 0.9 ? c.l : c.petits).push({ piece, d, o: 0 }); if (T < 1.4) continue;
      const bi = Math.floor(i / 4), bj = Math.floor(j / 4), kb = bi + ',' + bj; let b = this.blocs.get(kb); if (!b) this.blocs.set(kb, (b = { l: [], x: (bi * 4 + 2) * C, y: p.y, z: (bj * 4 + 2) * C, r: 0, etat: 0, m: [], taille: 0 }));
      const e = d.slice(); e[0] = p.x - b.x; e[1] = p.y - b.y; e[2] = p.z - b.z; e[11] = i - bi * 4 + (j - bj * 4) * 4; b.l.push({ piece, d: e, o: 0 }); b.taille = Math.max(b.taille, T); b.r = Math.max(b.r, Math.hypot(e[0], e[1], e[2]) + T);
    }
    if (grands.length) { let x = 0, z = 0; for (const p of grands) { x += p.x / grands.length; z += p.z / grands.length; } const t = nature.convertir(grands, x, z, 10); nature.poser('lieu ' + s.poi, t); nature.imposteurs.recevoir('lieux', t.groupes); }
  }
  /** seuils lus par le nuanceur dans la dernière ligne de la matrice (voir matieres.ts) */
  private bornes(m: THREE.Mesh, b: Bloc) { const e = m.matrix.elements; e[3] = this.seuils[1]; e[7] = this.fin(b); e[11] = 1; m.matrixWorld.copy(m.matrix); }
  private fin(b: Bloc) { return Math.min(this.seuils[2], Math.max(this.seuils[1] * 1.8, b.taille * 110)); }
  private maille(g: THREE.BufferGeometry, f: Famille, x: number, y: number, z: number) {
    const M = this.lib.matieres, m = new THREE.Mesh(g, f === 's' ? M.solideFusion : M.feuillageFusion); m.matrixAutoUpdate = false; m.matrix.makeTranslation(x, y, z); m.matrixWorld.copy(m.matrix); m.receiveShadow = true;
    const b = g.boundingSphere!; b.radius += b.center.length(); b.center.set(0, 0, 0);            // centrée : la matrice garde ses seuils sans gêner le tri
    return m;
  }
  private *batir(c: Cellule, l: number): Generator<void, void> {
    const n = c.niv[l], liste = l ? c.l : [...c.l, ...c.petits];
    for (const f of FAM) {
      const g = yield* fusionner(liste, l, f); if (!g || n.etat !== 1) continue;
      const m = this.maille(g, f, c.x, c.y, c.z); m.name = `lieu.${l}${f}`; m.renderOrder = 7 + l; m.visible = false; n.m.push(m); this.groupe.add(m);
      if (l === 1) { // l'ombre vient toujours du niveau moyen
        const s = this.maille(g, f, c.x, c.y, c.z); s.material = invisible[f] as any; s.customDepthMaterial = this.lib.matieres.ombre[f === 's' ? 'sf' : 'nf']; s.castShadow = true; s.receiveShadow = false; ombreSeulement(s); c.ombre.push(s); this.groupe.add(s);
      }
      yield;
    }
    n.etat = n.etat === 1 ? 2 : 0;
  }
  private *batirBloc(b: Bloc): Generator<void, void> {
    for (const f of FAM) { const g = yield* fusionner(b.l, 2, f); if (!g) continue; const m = this.maille(g, f, b.x, b.y, b.z); m.name = `lieu.2${f}`; m.renderOrder = 9; this.bornes(m, b); b.m.push(m); this.groupe.add(m); yield; }
    b.etat = 2; b.l = [];
  }
  private vider(c: Cellule, l: number) { const n = c.niv[l]; for (const m of n.m) { this.groupe.remove(m); m.geometry.dispose(); } n.m = []; n.etat = 0; if (l === 1) { for (const o of c.ombre) this.groupe.remove(o); c.ombre = []; } }

  /** choisit les niveaux et avance les constructions ; ms = budget. Renvoie le nombre de travaux restants. */
  maj(x: number, y: number, z: number, ms: number): number {
    const [d0, d1] = this.seuils;
    for (const c of this.cellules.values()) {
      const d = Math.hypot(c.x - x, c.y - y, c.z - z);
      for (let l = 1; l >= 0; l--) { const n = c.niv[l], loin = l ? d1 * 1.12 + 90 : d0 * 1.12 + 45; if (n.etat === 0 && d < loin) { n.etat = 1; this.travaux.unshift(this.batir(c, l)); } else if (n.etat === 2 && d > loin * 1.35 + 30) this.vider(c, l); }
      // un niveau pas encore prêt est remplacé par le suivant, sans trou
      const p0 = c.niv[0].etat === 2, p1 = c.niv[1].etat === 2, v0 = p0 && d < d0 * 1.12, v1 = p1 && (d > d0 || !p0) && d < d1 * 1.12;
      this.montrer(c, 0, v0, 0, d0); this.montrer(c, 1, v1, p0 ? d0 : 0, d1);
      for (const o of c.ombre) o.visible = d < this.ctx.quality.shadowDist * 1.3 + c.r;
    }
    for (const b of this.blocs.values()) {
      const d = Math.hypot(b.x - x, b.y - y, b.z - z), loin = this.fin(b) * 1.12 + b.r; if (b.etat === 0 && d < loin + 150) { b.etat = 1; this.travaux.push(this.batirBloc(b)); }
      for (const m of b.m) m.visible = d < loin && d + b.r + C > d1;
    }
    const t0 = performance.now(); while (this.travaux.length) { if (this.travaux[0].next().done) this.travaux.shift(); if (performance.now() - t0 > ms) break; }
    return this.travaux.length;
  }
  private montrer(c: Cellule, l: number, v: boolean, a: number, b: number) { for (const m of c.niv[l].m) { m.visible = v; if (v) { const e = m.matrix.elements; if (e[3] !== a || e[7] !== b) { e[3] = a; e[7] = b; m.matrixWorld.copy(m.matrix); } } } }

  // ───────── pièces mobiles : ailes de moulin, couvercles de coffre
  private piece(p: Piece, l: number, tri?: (y: number) => boolean) {
    const g = new THREE.Group(), d = new Float32Array(PAS); ecrirePose(d, 0, this.w, { asset: p.cle, x: 0, y: 0, z: 0, yaw: 0, s: 1 }, p, true);
    for (const f of FAM) { const it = fusionner([{ piece: p, d, o: 0 }], l, f); let r = it.next(); while (!r.done) r = it.next(); const geo = r.value; if (!geo) continue; if (tri) { const P = geo.getAttribute('position'), I = geo.index!.array, k: number[] = []; for (let i = 0; i < I.length; i += 3) if (tri((P.getY(I[i]) + P.getY(I[i + 1]) + P.getY(I[i + 2])) / 3)) k.push(I[i], I[i + 1], I[i + 2]); geo.setIndex(k); }
      const M = this.lib.matieres, m = new THREE.Mesh(geo, f === 's' ? M.solideFusion : M.feuillageFusion); m.customDepthMaterial = M.ombre[f === 's' ? 'sf' : 'nf']; m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
  private roue(p: Piece, x: number, y: number, z: number, yaw: number, s: number) { const g = this.piece(p, 1); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.scale.setScalar(s); g.userData.phase = x; this.groupe.add(g); this.roues.push({ g, d: 0, x, y, z }); }
  private coffre(id: string, p: Piece, q: Placement) {
    // le couvercle pivote sur l'arête arrière : on sépare les triangles au-dessus de la charnière
    const h = p.e.size[1] * 0.56, g = new THREE.Group(), bas = this.piece(p, 0, (y) => y < h), haut = this.piece(p, 0, (y) => y >= h), pivot = new THREE.Group(), zc = p.e.box[2];
    pivot.position.set(0, h, zc); haut.position.set(0, -h, -zc); pivot.add(haut); g.add(bas, pivot); g.position.set(q.x, q.y, q.z); g.rotation.y = q.yaw; g.scale.setScalar(q.s); this.groupe.add(g); this.coffres.set(id, { g, k: 0, ouvert: false });
  }
  ouvrir(id: string, tout_de_suite = false) { const c = this.coffres.get(id); if (c) { c.ouvert = true; if (tout_de_suite) { c.k = 0.999; } } }
  animer(dt: number, vent: number, x: number, z: number) {
    for (const r of this.roues) { r.g.visible = Math.hypot(r.x - x, r.z - z) < 1500; if (r.g.visible) r.g.rotation.z -= dt * (0.25 + 1.1 * vent); }
    for (const c of this.coffres.values()) { c.g.visible = Math.hypot(c.g.position.x - x, c.g.position.z - z) < 160; if (c.ouvert && c.k < 1) { c.k = Math.min(1, c.k + dt * 1.6); const t = c.k, e = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; c.g.children[1].rotation.x = -1.85 * e; } }
  }
}
const invisible: Record<Famille, THREE.Material> = { s: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide }), n: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }) };
