// Garde-robe : charge corps, coiffures et armures, range leurs planches dans des piles de textures et fusionne un personnage en UNE géométrie.
import * as THREE from 'three';
import type { ViewCtx } from '../types';
import type { ItemLook, PlayerState, RaceId, Sex, Slot } from '../../sim/types';
import type { Npc } from '../../world/types';
import { lireGlb, type Fichier, type Morceau } from './glb';
import { Rig } from './rig';
import type { Piles } from './materiau';

/** Apparence complète d'un humanoïde habillé. hair : 0 = chauve, 1 à 8 ; beard : 0 à 2 ; skin : rang dans PEAUX[race]. */
export interface HeroLook { race: RaceId; sex: Sex; skin: number; hair: number; hairColor: string; eyes: string; beard?: number; pieces: Partial<Record<Slot, Pick<ItemLook, 'model' | 'tint' | 'glow'>>> }

export const PEAUX: Record<RaceId, string[]> = {
  humain: ['#c8926d', '#bd8055', '#ad6c3e', '#95572f', '#7e4423', '#5e311a', '#412214', '#cea489'],
  elfe: ['#cb9975', '#d0ac94', '#b2774d', '#8e5530', '#9886a9', '#6783a0', '#bd9559', '#65517e'],
  orque: ['#617b27', '#466626', '#77893f', '#3e5c48', '#557371', '#735b31', '#883f22', '#3b4934'],
};
export const CHEVEUX = ['#2a1d16', '#4a2f1e', '#7a4a28', '#a8632e', '#c98a3c', '#e4c078', '#efe3c6', '#b8b4ac', '#8c2f1c', '#30343c', '#4c6b58', '#5a3a58'];
export const YEUX = ['#6b4326', '#3f7a4a', '#3d73a8', '#7f8c96', '#c08a2e', '#8c3a2a', '#6fb0a0', '#8a63a0'];
export const NB_COIFFURES = 8, NB_BARBES = 2;

export function lookJoueur(s: Pick<PlayerState, 'race' | 'sex' | 'look' | 'equip' | 'transmo'>): HeroLook {
  const pieces: HeroLook['pieces'] = {};
  for (const [slot, it] of Object.entries(s.equip) as [Slot, PlayerState['equip'][Slot]][]) if (it) { const t = s.transmo[slot]; pieces[slot] = t ? { model: t, glow: it.look.glow } : it.look; }
  return { race: s.race, sex: s.sex, skin: s.look.skin, hair: s.look.hair, hairColor: s.look.hairColor, eyes: s.look.eyes, beard: s.look.beard, pieces };
}
const PREFIXE: Record<string, Slot> = { tete: 'tete', epaules: 'epaules', torse: 'torse', mains: 'mains', ceinture: 'ceinture', jambes: 'jambes', pieds: 'pieds', poignets: 'poignets' };
/** outfit : liste de clés du catalogue (armures, cape_x, armes) */
export function lookPnj(l: Npc['look'], graine = 0): HeroLook {
  const pieces: HeroLook['pieces'] = {};
  for (const m of l.outfit) { const s = m.startsWith('cape') ? 'cape' : PREFIXE[m.split('_')[2]] ?? (/^(bouclier|livre|orbe)/.test(m) ? 'gauche' : 'arme'); pieces[s] = { model: m, tint: l.tint }; }
  return { race: l.race, sex: l.sex, skin: graine % 6, hair: l.hair, hairColor: l.hairColor, eyes: YEUX[graine % 4], beard: l.sex === 'm' ? [0, 1, 0, 2][(graine >> 2) & 3] : 0, pieces };
}

/** Fiche d'une armure dans catalogue.armures.json. `planche` : base des trois textures ; `teintes` : couleurs d'origine des deux zones ; `lueur` : couleur d'origine de la lueur. */
export interface FicheArmure { slot: Slot; files: { f: string; m: string }; hides: string[]; tier: number; label: string; tintable: boolean; planche: string; teintes: [string, string]; lueur?: string; serre?: number[] }
export interface FicheArme { slot: Slot; file: string; attach?: string; weapon?: string; offhand?: string; label: string }

// ───────────── Palette d'os : 53 os utiles + os calculés (épaulières, jupe, cape), commune à tous les humanoïdes habillés
const DOIGTS = ['index', 'middle', 'pinky', 'ring', 'thumb'];
const cote = (s: string) => ['clavicle', 'upperarm', 'lowerarm', 'hand', ...DOIGTS.flatMap((d) => [1, 2, 3].map((i) => `${d}_0${i}`))].map((n) => `${n}_${s}`);
export const OS = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...cote('l'), ...cote('r'), ...['l', 'r'].flatMap((s) => ['thigh', 'calf', 'foot', 'ball'].map((n) => `${n}_${s}`))];
export const N_OS = OS.length, N_JUPE = 8, N_JUPE_SEG = 3, N_CAPE = 3, N_CAPE_SEG = 4;
export const VIRTUELS = ['epaulette_l', 'epaulette_r', ...Array.from({ length: N_JUPE * N_JUPE_SEG }, (_, i) => `jupe_${(i / N_JUPE_SEG) | 0}_${i % N_JUPE_SEG}`), ...Array.from({ length: N_CAPE * N_CAPE_SEG }, (_, i) => `cape_${(i / N_CAPE_SEG) | 0}_${i % N_CAPE_SEG}`)];
export const PALETTE = [...OS, ...VIRTUELS];
/** repos des os calculés, les mêmes que dans tools/blender/heros/forge.py */
export const JUPE = { y: [0.98, 0.7, 0.42, 0.12], r: [0.15, 0.2, 0.25, 0.31] };
export const CAPE = { x: [-0.17, 0, 0.17], y: [1.42, 1.12, 0.8, 0.48, 0.16], z: [-0.16, -0.19, -0.21, -0.23, -0.25] };
const RANG = new Map(PALETTE.map((n, i) => [n, i]));
for (const n of ['ball_leaf_l', 'ball_leaf_r']) RANG.set(n, RANG.get(n.replace('_leaf', ''))!);
for (const d of DOIGTS) for (const s of ['l', 'r']) RANG.set(`${d}_04_leaf_${s}`, RANG.get(`${d}_03_${s}`)!);

/** jupe : de combien l'étoffe dépasse l'anneau de ses os, à chaque articulation ; dos : épaisseur de l'armure sous la cape */
export interface Habit { geo: THREE.BufferGeometry; loin: THREE.BufferGeometry; tris: number; jupe: number[] | null; cape: boolean; dos: number; couches: string[] }
interface Piece { m: Morceau; c: number; t1: number[]; t2: number[]; g: number[]; serre?: number[]; cape?: boolean }
const TAILLE = 1024;

export class GardeRobe {
  catalogue: Record<string, FicheArmure & FicheArme> = {};
  piles!: Piles; rigs = new Map<Sex, Rig>(); source!: Rig;                 // rig des clips (ual.glb)
  private fichiers = new Map<string, Promise<Fichier>>(); private couche = new Map<string, { i: number; p: Promise<void>; n: number }>(); private libres: number[] = [];
  constructor(private ctx: ViewCtx, private base = 'assets/') {}

  async init(source: Rig) {
    this.source = source;
    const lit = (f: string) => this.ctx.assets.json<Record<string, any>>(f).catch(() => ({}));
    const [a, b] = await Promise.all([lit('equipement/catalogue.armures.json'), lit('equipement/catalogue.armes.json')]); Object.assign(this.catalogue, a, b);
    // 32 couches : les 6 corps, les coiffures, les 12 tenues et les 3 capes tiennent ensemble. ponytail: textures non compressées (380 Mo en 1024), KTX2 si la mémoire vidéo manque
    const n = 32, t = ['basse', 'moyenne'].includes(this.ctx.quality.level) ? TAILLE / 2 : TAILLE;
    const pile = (cote_: number, srgb: boolean) => {
      const x = new THREE.DataArrayTexture(null as any, cote_, cote_, n); x.format = THREE.RGBAFormat; x.type = THREE.UnsignedByteType; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = Math.min(8, this.ctx.renderer.capabilities.getMaxAnisotropy()); x.needsUpdate = true; x.source.dataReady = false; this.ctx.renderer.initTexture(x); x.generateMipmaps = false; return x;
    };
    this.piles = { coul: pile(t, true), rel: pile(t, false), mat: pile(t / 2, false) }; this.libres = Array.from({ length: n }, (_, i) => n - 1 - i);
    for (const s of ['f', 'm'] as Sex[]) {
      // le rig du héros : articulations rangées dans l'ordre de la palette
      const f = await this.fichier(`heros/corps_humain_${s}.glb`), noms = f.joints.map((j) => f.noeuds[j].nom), inv = new Float32Array(N_OS * 16);
      OS.forEach((n, i) => inv.set(f.inv.subarray(noms.indexOf(n) * 16, noms.indexOf(n) * 16 + 16), i * 16));
      this.rigs.set(s, new Rig(f.noeuds, OS.map((n) => f.noeuds.findIndex((x) => x.nom === n)), inv));
    }
  }
  private fichier(f: string) { let p = this.fichiers.get(f); if (!p) { p = lireGlb(this.base + f, (n) => RANG.get(n) ?? -1); p.catch(() => this.fichiers.delete(f)); this.fichiers.set(f, p); } return p; }

  /** Réserve la couche d'une planche ; « x#0 » et « x#1 » sont les moitiés gauche et droite d'une planche 2:1. */
  private reserve(cle: string): { i: number; p: Promise<void> } {
    let c = this.couche.get(cle); if (c) { c.n++; return c; }
    if (!this.libres.length) for (const [k, v] of this.couche) if (v.n <= 0) { this.couche.delete(k); this.libres.push(v.i); break; }
    const i = this.libres.pop(); if (i === undefined) throw new Error('garde-robe : plus de couche libre');
    const [f, moitie] = cle.split('#');
    const envoie = async (nom: string, pile: THREE.DataArrayTexture) => {
      const r = await fetch(`${this.base}${f}.${nom}.webp`); if (!r.ok) throw new Error(`${f}.${nom} : ${r.status}`);
      const t = pile.image.width, brut: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, e = await createImageBitmap(await r.blob(), brut), c_ = e.height;
      let im = await createImageBitmap(e, +(moitie ?? 0) * c_, 0, c_, c_, c_ === t ? brut : { ...brut, resizeWidth: t, resizeHeight: t, resizeQuality: 'high' }); e.close();
      for (let niv = 0, cote_ = t; cote_ >= 1; niv++, cote_ >>= 1) {        // un niveau de mipmap à la fois : seule cette couche est touchée
        if (niv) { const e = await createImageBitmap(im, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: cote_, resizeHeight: cote_, resizeQuality: 'medium' }); im.close(); im = e; } else await prochaineImage();
        const s = new THREE.Texture(im); s.flipY = false; s.colorSpace = pile.colorSpace; s.generateMipmaps = false; this.ctx.renderer.copyTextureToTexture(s, pile, null, new THREE.Vector3(0, 0, i), 0, niv);
      }
      im.close();
    };
    // un échec rend la couche (une fois les trois envois finis) : la prochaine demande retentera le chargement
    const p = Promise.allSettled([envoie('couleur', this.piles.coul), envoie('relief', this.piles.rel), envoie('matiere', this.piles.mat)]).then((r) => { const e = r.find((x) => x.status === 'rejected'); if (e) { this.couche.delete(cle); this.libres.push(i); throw (e as PromiseRejectedResult).reason; } });
    c = { i, n: 1, p }; this.couche.set(cle, c); return c;
  }
  private rend(couches: string[]) { for (const c of couches) { const x = this.couche.get(c); if (x) x.n--; } }
  libere(h: Habit) { this.rend(h.couches); h.geo.dispose(); h.loin.dispose(); }

  /** Fusionne corps visible, coiffure et armures. Les pièces absentes du catalogue sont ignorées. */
  async habille(l: HeroLook): Promise<Habit> {
    const cle = `${l.race}_${l.sex}`, couches: string[] = [], parts: Piece[] = [], att: Promise<any>[] = [];
    const prend = (c: string) => { const r = this.reserve(c); couches.push(c); att.push(r.p); return r.i; };
    const armures = (Object.entries(l.pieces) as [Slot, { model: string; tint?: [string, string]; glow?: string }][]).map(([, p]) => ({ p, f: this.catalogue[p.model] })).filter((x) => x.f?.planche);
    const cache = new Set(armures.flatMap((x) => x.f.hides)), serre = armures.find((x) => x.f.serre)?.f.serre;
    const [corps, poils, ...fs] = await Promise.all([this.fichier(`heros/corps_${cle}.glb`), this.fichier(`heros/coiffures_${cle}.glb`), ...armures.map((x) => this.fichier(x.f.files[l.sex]).catch(() => null))]);
    const tete = prend(`heros/corps_${cle}#0`), peauC = prend(`heros/corps_${cle}#1`), poil = prend('heros/coiffures');
    const P = PEAUX[l.race], peau = [...rgb(P[((l.skin % P.length) + P.length) % P.length]), 0], blanc = [255, 255, 255, 255], nul = [0, 0, 0, 0], ch = [...rgb(l.hairColor), 255];
    for (const m of corps.morceaux) if (!cache.has(m.nom)) parts.push({ m, c: ['tete', 'oreilles', 'yeux'].includes(m.nom) ? tete : peauC, t1: m.nom === 'yeux' ? [...rgb(l.eyes), 255] : peau, t2: blanc, g: nul });
    for (const m of poils.morceaux) {
      const barbe = m.nom[0] === 'b';
      if (m.nom === 'sourcils' || (m.nom === `c${l.hair}` && !cache.has('cheveux')) || (barbe && m.nom === `b${l.beard ?? 0}` && !cache.has('barbe'))) parts.push({ m, c: poil, t1: ch, t2: blanc, g: nul, serre: m.nom[0] === 'c' ? serre : undefined });
    }
    armures.forEach(({ p, f }, i) => {
      const fi = fs[i]; if (!fi) return;                         // pièce introuvable : ignorée, le reste s'affiche
      const c = prend(f.planche), t = p.tint ?? f.teintes, g = p.glow ?? f.lueur, a: number[] = [...rgb(t[0]), 255], b: number[] = [...rgb(t[1] ?? f.teintes[1]), 255], e = g ? [...rgb(g), p.glow ? 255 : 150] : nul;
      for (const m of fi.morceaux) parts.push({ m, c, t1: a, t2: b, g: e, cape: f.slot === 'cape' });
    });
    const ratee = (await Promise.allSettled(att)).find((r) => r.status === 'rejected'); if (ratee) { this.rend(couches); throw (ratee as PromiseRejectedResult).reason; }
    // ── fusion : 5 à 10 ms, dans la file commune, donc une tenue par image
    let habit!: Habit; await (this.ctx.tache ?? (async (f: () => void) => f()))(() => { habit = this.fusionne(l, parts, armures, couches); }); return habit;
  }
  private fusionne(l: HeroLook, parts: Piece[], armures: { f: FicheArmure }[], couches: string[]): Habit {
    let nv = 0, ni = 0, nl = 0; for (const { m } of parts) { nv += m.n; ni += m.idx.length; nl += m.loin.length; }
    const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), co = new Uint8Array(nv), t1 = new Uint8Array(nv * 4), t2 = new Uint8Array(nv * 4), lu = new Uint8Array(nv * 4), idx = new Uint32Array(ni), lo = new Uint32Array(nl);
    let v = 0, i = 0, j = 0; const H = this.rigs.get(l.sex)!, hw = H.wp, ho = H.os('Head') * 3;
    for (const { m, c, t1: a, t2: b, g, serre: se } of parts) {
      pos.set(m.pos, v * 3); nrm.set(m.nrm, v * 4); uv.set(m.uv, v * 2); si.set(m.si, v * 4); sw.set(m.sw, v * 4); co.fill(c, v, v + m.n);
      for (let k = v * 4; k < (v + m.n) * 4; k += 4) { t1.set(a, k); t2.set(b, k); lu.set(g, k); }
      if (se) for (let k = v * 3; k < (v + m.n) * 3; k += 3) {   // cheveux tassés dans la capuche : ellipsoïde centré par rapport à la tête
        const x = (pos[k] - hw[ho]) / se[3], y = (pos[k + 1] - hw[ho + 1] - se[1]) / se[4], z = (pos[k + 2] - hw[ho + 2] - se[2]) / se[5], r = Math.sqrt(x * x + y * y + z * z);
        if (r > 1) { const q = (1 + (r - 1) * .08) / r; pos[k] = hw[ho] + x * q * se[3]; pos[k + 1] = hw[ho + 1] + se[1] + y * q * se[4]; pos[k + 2] = hw[ho + 2] + se[2] + z * q * se[5]; }
      }
      for (let k = 0; k < m.idx.length; k++) idx[i + k] = m.idx[k] + v; for (let k = 0; k < m.loin.length; k++) lo[j + k] = m.loin[k] + v;
      v += m.n; i += m.idx.length; j += m.loin.length;
    }
    // ── étoffe : la cape passe au-dessus du dos de l'armure et de la jupe, on mesure donc les deux
    const dansJupe = (k: number) => { let s = 0; for (let q = k * 4; q < k * 4 + 4; q++) if (si[q] >= N_OS + 2 && si[q] < N_OS + 2 + N_JUPE * N_JUPE_SEG) s += sw[q]; return s > 127; };
    let jupe: number[] | null = null, dos = 0, debutCape = nv; const iCape = armures.findIndex((x) => x.f.slot === 'cape'); if (iCape >= 0) { debutCape = 0; for (const p of parts) { if (p.cape) break; debutCape += p.m.n; } }
    const dz: number[] = [];
    for (let k = 0; k < nv; k++) {
      const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
      if (dansJupe(k)) { jupe ??= [0, 0, 0, 0]; const [q, f] = etage(JUPE.y, y), r = Math.hypot(x, z + 0.03) - JUPE.r[q] - (JUPE.r[q + 1] - JUPE.r[q]) * f; if (z < 0) { const n = f < 0.5 ? q : q + 1; jupe[n] = Math.max(jupe[n], r); } }
      else if (k < debutCape && y > 1.05 && y < 1.4 && Math.abs(x) < 0.14 && z < 0) dz.push(-z);
    }
    dz.sort((a, b) => a - b); dos = Math.max(0, (dz[(dz.length * 0.9) | 0] ?? 0) + 0.02 - 0.165);
    if (iCape >= 0) {
      // relief du dos (omoplates, mantelet, plumes, sacoche) sur une grille de 2 cm : aucun point de la cape ne reste dessous ; les omoplates reculent encore quand les bras descendent
      const NX = 28, NY = 48, dosG = new Float32Array(NX * NY), G = (x: number, y: number) => { const i = Math.floor((x + 0.28) / 0.02), j = Math.floor((y - 0.66) / 0.02); return i > 1 && j > 1 && i < NX - 2 && j < NY - 2 ? j * NX + i : -1; };
      for (let k = 0; k < debutCape; k++) { const z = -pos[k * 3 + 2], g = z > 0 && z < 0.3 && !dansJupe(k) ? G(pos[k * 3], pos[k * 3 + 1]) : -1; if (g >= 0 && z > dosG[g]) dosG[g] = z; }
      const relief = (g: number) => { let m = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) m = Math.max(m, dosG[g + j * NX + i]); return m; };
      for (let k = debutCape, n = k + parts.find((p) => p.cape)!.m.n; k < n; k++) { const y = pos[k * 3 + 1]; if (pos[k * 3 + 2] < 0) pos[k * 3 + 2] -= dos * Math.min(1, Math.max(0, (1.58 - y) / 0.14)); const g = pos[k * 3 + 2] < 0 ? G(pos[k * 3], y) : -1; if (g >= 0) pos[k * 3 + 2] = Math.min(pos[k * 3 + 2], -relief(g) - 0.022 - 0.03 * Math.min(1, Math.max(0, Math.abs(pos[k * 3]) * 16 - 0.6)) * (y > 1.1 ? 1 : 0)); }
    }
    const geo = new THREE.BufferGeometry(), at = (n: string, a: any, k: number, norm = false) => geo.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
    at('position', pos, 3); at('normal', nrm, 4, true); at('aUv', uv, 2, true); at('skinIndex', si, 4); at('skinWeight', sw, 4, true); at('aCouche', co, 1); at('aT1', t1, 4, true); at('aT2', t2, 4, true); at('aLueur', lu, 4, true);
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.6);
    const loin = new THREE.BufferGeometry(); for (const n in geo.attributes) loin.setAttribute(n, geo.attributes[n]); loin.setIndex(new THREE.BufferAttribute(lo, 1)); loin.boundingSphere = geo.boundingSphere;
    return { geo, loin, tris: ni / 3, jupe, dos, cape: iCape >= 0, couches };
  }
}
/** intervalle et fraction de y dans une suite décroissante */
export function etage(ys: number[], y: number): [number, number] { let q = 0; while (q < ys.length - 2 && y < ys[q + 1]) q++; return [q, Math.min(1, Math.max(0, (ys[q] - y) / (ys[q] - ys[q + 1])))]; }
const rgb = (h: string): [number, number, number] => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const prochaineImage = () => new Promise<void>((ok) => (document.hidden ? setTimeout(ok, 0) : requestAnimationFrame(() => ok())));
