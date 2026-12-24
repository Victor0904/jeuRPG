// Outils de dessin du HUD : projection monde → écran, images préparées d'avance (textes, chiffres, icônes, cadres) et canvas à la bonne définition.
// Tout ce qui bouge à chaque image passe par ici : on ne fait alors que des drawImage, sans mise en page ni texte à mesurer.
import type { PerspectiveCamera } from 'three';

export type Ctx = CanvasRenderingContext2D;
export type Image2D = ImageBitmap | HTMLCanvasElement | HTMLImageElement;
export const TITRES = "'Texturina Variable'", CORPS = "'Alegreya Sans'";

/** pixels physiques par rem ; mis à jour par mesure() */
export const ecran = { L: 0, H: 0, dpr: 1, rem: 16, u: 16 };
export function mesure() {
  ecran.L = innerWidth; ecran.H = innerHeight; ecran.dpr = Math.min(2, devicePixelRatio || 1); ecran.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const u = ecran.rem * ecran.dpr;
  if (u !== ecran.u) { ecran.u = u; textes.clear(); polices.clear(); icones.clear(); memos.clear(); }
}
/** Canvas de L × H rem, net sur tout écran. taille() à rappeler après mesure(). */
export function toile(classe: string, L?: number, H?: number) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.className = classe;
  const taille = () => { const l = L ? Math.round(L * ecran.u) : Math.round(ecran.L * ecran.dpr), k = H ? Math.round(H * ecran.u) : Math.round(ecran.H * ecran.dpr); if (c.width !== l || c.height !== k) { c.width = l; c.height = k; } g.imageSmoothingQuality = 'high'; };
  return { c, g, taille };
}
/** Image fixe peinte par f. Un ImageBitmap se recopie bien moins cher qu'un canvas, et le HUD ne fait presque que ça. */
export function cree(l: number, k: number, f: (g: Ctx, l: number, k: number) => void): ImageBitmap {
  const c = new OffscreenCanvas(Math.max(1, Math.ceil(l)), Math.max(1, Math.ceil(k)));
  f(c.getContext('2d', { willReadFrequently: true }) as unknown as Ctx, c.width, c.height);   // peinture logicielle : transferToImageBitmap n'attend alors jamais la carte graphique
  return c.transferToImageBitmap();
}

/** image dessinée une fois par définition d'écran ; l et k en rem */
const memos = new Map<string, ImageBitmap>();
export function memo(cle: string, l: number, k: number, f: (g: Ctx, l: number, k: number) => void): ImageBitmap { let c = memos.get(cle); if (!c) memos.set(cle, (c = cree(l * ecran.u, k * ecran.u, f))); return c; }
/** mélange de deux couleurs #rrggbb */
export function mele(a: string, b: string, t: number): string { const h = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return '#' + [1, 3, 5].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join(''); }

// ───────────── Projection : un seul résultat réutilisé, sans allocation
const M = new Float64Array(16);
/** x, y en pixels physiques ; d = distance devant la caméra (négatif : derrière) ; echelle = pixels par mètre */
export const proj = { x: 0, y: 0, d: 0, echelle: 0 };
let focale = 1;
export function vise(cam: PerspectiveCamera) {
  cam.updateMatrixWorld();
  const p = cam.projectionMatrix.elements, v = cam.matrixWorldInverse.elements;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) M[c * 4 + r] = p[r] * v[c * 4] + p[r + 4] * v[c * 4 + 1] + p[r + 8] * v[c * 4 + 2] + p[r + 12] * v[c * 4 + 3];
  focale = p[5] * 0.5;
}
/** vrai si le point est devant la caméra */
export function projette(x: number, y: number, z: number): boolean {
  const w = M[3] * x + M[7] * y + M[11] * z + M[15];
  proj.d = w;
  if (w <= 0.05) return false;
  const L = ecran.L * ecran.dpr, H = ecran.H * ecran.dpr;
  proj.x = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * 0.5 + 0.5) * L; proj.y = (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * 0.5) * H;
  proj.echelle = (focale * H) / w;
  return true;
}
export const visible = (marge: number) => proj.x > -marge && proj.y > -marge && proj.x < ecran.L * ecran.dpr + marge && proj.y < ecran.H * ecran.dpr + marge;

// ───────────── Textes préparés
export interface Style { taille: number; couleur: string; police?: string; graisse?: number; bas?: string; contour?: string; e?: number }
const police = (s: Style) => `${s.graisse ?? 700} ${s.taille * ecran.u}px ${s.police ?? CORPS}`;
function trace(g: Ctx, t: string, x: number, y: number, s: Style) {
  const px = s.taille * ecran.u, e = (s.e ?? 0.17) * px;
  g.lineJoin = 'round'; g.strokeStyle = s.contour ?? '#120c07';
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = px * 0.14; g.shadowOffsetY = px * 0.05; g.lineWidth = e; g.strokeText(t, x, y);
  g.shadowColor = 'transparent'; g.strokeText(t, x, y);
  if (s.bas) { const d = g.createLinearGradient(0, y - px * 0.72, 0, y); d.addColorStop(0.1, s.couleur); d.addColorStop(1, s.bas); g.fillStyle = d; } else g.fillStyle = s.couleur;
  g.fillText(t, x, y);
}
const textes = new Map<string, ImageBitmap>(), regle = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')!;
/** Image d'un texte court (nom, mot de combat). Les 160 derniers sont gardés. */
export function texte(t: string, s: Style): ImageBitmap {
  const k = `${t}|${s.taille}|${s.couleur}|${s.graisse}|${s.police}`; let c = textes.get(k);
  if (c) { if (textes.size > 120) { textes.delete(k); textes.set(k, c); } return c; }          // les plus anciens à servir partent les premiers
  regle!.font = police(s);
  const px = s.taille * ecran.u, m = px * 0.3;
  c = cree(regle!.measureText(t).width + m * 2, px * 1.45, (g) => { g.font = police(s); trace(g, t, m, px * 1.02, s); });
  if (textes.size > 160) textes.delete(textes.keys().next().value!);
  textes.set(k, c);
  return c;
}

// ───────────── Chiffres : une planche par style, puis composition sans allocation
const SIGNES = '0123456789 +−%s,';
export interface Police { img: ImageBitmap; x: number[]; l: number[]; h: number; m: number }
const polices = new Map<string, Police>();
export function chiffres(cle: string, s: Style): Police {
  let p = polices.get(cle); if (p) return p;
  regle!.font = police(s);
  const px = s.taille * ecran.u, m = Math.ceil(px * 0.28), fixe = Math.max(...'0123456789'.split('').map((c) => regle!.measureText(c).width));
  const l = [...SIGNES].map((c, i) => (i < 10 ? fixe : c === ' ' ? fixe * 0.36 : regle!.measureText(c).width)), x: number[] = []; let t = 0;
  for (const v of l) { x.push(t); t += Math.ceil(v) + m * 2; }
  p = { x, l, m, h: Math.ceil(px * 1.4), img: cree(t, px * 1.4, (g) => { g.font = police(s); [...SIGNES].forEach((c, i) => trace(g, c, x[i] + m + (l[i] - regle!.measureText(c).width) / 2, px * 1.02, s)); }) };
  polices.set(cle, p);
  return p;
}
const suite = new Uint8Array(16); let long = 0;
/** prépare un nombre : milliers séparés, signe facultatif (+1, −1), suffixe (index dans SIGNES, 13 = %, 14 = s) */
export function compose(n: number, sgn = 0, suffixe = -1) {
  long = 0; let v = Math.round(Math.abs(n)), k = 0; const tmp = suite;
  if (suffixe >= 0) tmp[long++] = suffixe;
  do { if (k && k % 3 === 0) tmp[long++] = 10; tmp[long++] = v % 10; v = Math.floor(v / 10); k++; } while (v && long < 14);
  if (sgn) tmp[long++] = sgn > 0 ? 11 : 12;
}
export function largeur(p: Police) { let w = 0; for (let i = 0; i < long; i++) w += p.l[suite[i]]; return w; }
/** écrit le nombre préparé, centré sur x, milieu en y */
export function ecrit(g: Ctx, p: Police, x: number, y: number, k = 1) {
  let X = x - (largeur(p) * k) / 2; const Y = y - (p.h * k) / 2;
  for (let i = long - 1; i >= 0; i--) { const c = suite[i], w = p.l[c] + p.m * 2; if (c !== 10) g.drawImage(p.img, p.x[c], 0, w, p.h, X - p.m * k, Y, w * k, p.h * k); X += p.l[c] * k; }
}

// ───────────── Icônes de l'atlas (public/assets/icones), réduites une fois pour toutes à la taille voulue
// Les planches font 2048 × 2048 : en dessiner un bout oblige parfois à tout redécoder (100 ms). On garde donc chaque icône à part, découpée hors du fil principal.
type Morceau = { a: number; x: number; y: number; w: number; h: number };
const FAMILLES = /^(affixe|classe|pnj|poi|rang|statut|ui)\//;
let table: Record<string, Morceau> | null = null, planches: Blob[] = []; const vignettes = new Map<string, ImageBitmap | null>();
const decoupe = async (source: ImageBitmapSource, cle: string, m: Morceau) => { vignettes.set(cle, null); vignettes.set(cle, await createImageBitmap(source, m.x, m.y, m.w, m.h)); };
let charge: Promise<void> | null = null;
export const chargeIcones = () => (charge ??= (async () => {
  const t: Record<string, Morceau> = await (await fetch('assets/icones/atlas.json')).json(), l = Object.entries(t);
  planches = await Promise.all(Array.from({ length: 1 + Math.max(...l.map(([, m]) => m.a)) }, async (_, i) => (await fetch(`assets/icones/atlas-${i}.webp`)).blob()));
  for (let i = 0; i < planches.length; i++) { const im = await createImageBitmap(planches[i]); await Promise.all(l.filter(([c, m]) => m.a === i && FAMILLES.test(c)).map(([c, m]) => decoupe(im, c, m))); im.close(); }
  table = t;
})());
const icones = new Map<string, ImageBitmap | null>();
/** taille en rem ; null si l'icône n'existe pas ou n'est pas encore découpée (redemander à l'image suivante) */
export function image(cle: string, taille: number, o: { rond?: boolean } = {}): ImageBitmap | null {
  if (!table) return null;
  const k = `${cle}|${taille}|${o.rond ? 1 : 0}`, deja = icones.get(k); if (deja !== undefined) return deja;
  const m = table[cle], v = vignettes.get(cle), t = Math.round(taille * ecran.u);
  if (m && !v) { if (v === undefined) void decoupe(planches[m.a], cle, m); return null; }
  const im = v ? cree(t, t, (g) => { g.imageSmoothingQuality = 'high'; if (o.rond) { g.beginPath(); g.arc(t / 2, t / 2, t * 0.48, 0, 7); g.clip(); } g.drawImage(v, 0, 0, t, t); }) : null;
  icones.set(k, im);
  return im;
}
/** Image des matières (src/ui/hud/matieres), dessinable dès qu'elle est chargée. */
export function matiere(url: string): HTMLImageElement { const i = new Image(); i.src = url; return i; }
export const colle = (g: Ctx, i: Image2D | null, x: number, y: number, k = 1) => { if (i && i.width) g.drawImage(i, x - (i.width * k) / 2, y - (i.height * k) / 2, i.width * k, i.height * k); };
