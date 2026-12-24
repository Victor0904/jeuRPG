// Icônes du jeu : une clé → un morceau d'atlas. Atlas produits par tools/icones/fabrique.py, liste des clés dans tools/icones/recettes.py.
// Tableaux peints : item/<model>, sort/<id>, talent/<id>, statut/<id>, ecole/<école>, classe/<id>, race/<id>, zone/<id>, affixe/<id>, ui/<action>.
// Sur fond transparent : ui/<menu, jauge, carte>, stat/<clé>, vide/<emplacement>, meteo/<temps>, poi/<genre>, pnj/<rôle>, rang/<rang>, manette/<bouton>, touche/<nom>.
// Objet d'équipement : toujours passer par itemKey(objet), qui applique ses teintes. Clé absente → icône d'école, jamais d'erreur.
import type { Item, School } from '../sim/types';

const BASE = 'assets/icones/', T = 2048;                                    // côté d'un atlas en pixels
interface Case { a: number; x: number; y: number; w: number; h: number }
let cases: Record<string, Case> | null = null;
let charge: Promise<void> | null = null;

const CSS = `.icone{display:inline-block;width:54px;height:54px;background-repeat:no-repeat;vertical-align:middle;flex:none}
.icone.glyphe{width:auto;height:1.9em;aspect-ratio:1}
.touche{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:1.9em;min-width:1.9em;padding:0 .12em .16em;border:.5em solid transparent;border-image:url(${BASE}touche.webp) 28 fill/.5em;
font:700 .95em/1 'Alegreya Sans',sans-serif;color:#ece0c4;text-shadow:0 1px 0 #000,0 0 3px #000a;vertical-align:middle;white-space:nowrap;flex:none}`;

/** À attendre pendant l'écran de chargement : lit la table et décode les atlas pour qu'aucune icône n'arrive en retard. */
export const loadIcons = () => charge ??= (async () => {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const c: Record<string, Case> = await (await fetch(BASE + 'atlas.json')).json();
  await Promise.all(Array.from({ length: 1 + Math.max(...Object.values(c).map((k) => k.a)) }, (_, a) => {
    const i = new Image(); i.src = `${BASE}atlas-${a}.webp`; gardees.push(i); return i.decode().catch(() => {});
  }));
  cases = c;
  for (const [el, cle, ecole] of attente.splice(0)) el.style.cssText += iconStyle(cle, ecole);
})();
const gardees: HTMLImageElement[] = [];                                      // références gardées : le navigateur ne jette pas les images décodées
const attente: [HTMLElement, string, School | undefined][] = [];             // icônes demandées avant la fin du chargement

export const hasIcon = (cle: string) => !!cases?.[cle];
/** Clé d'icône d'un objet, après loadIcons() : bijou unique s'il en a une, sinon son modèle, aux couleurs de look.tint pour les armures et les capes. */
export function itemKey(it: Pick<Item, 'look' | 'power'>): string {
  const unique = 'item/pw_' + it.power, { model, tint, icon: cle } = it.look;
  if (it.power && hasIcon(unique)) return unique;
  return tint && hasIcon('teinte/' + model) ? `${cle}|${tint}` : cle;
}
const teintes = new Map<string, string>();
/** « item/<model>|#couleur1,#couleur2 » → image colorée (gardée) : même mélange que la matière 3D des héros. */
function teint(cle: string): string | null {
  const deja = teintes.get(cle);
  if (deja) return deja;
  const [item, coul] = cle.split('|'), model = item.slice(5), n = cases?.['neutre/' + model], m = cases?.['teinte/' + model];
  if (!n || !m || !coul || !gardees[n.a].naturalWidth || !gardees[m.a].naturalWidth) return null;
  const c = Object.assign(document.createElement('canvas'), { width: n.w, height: n.h }), g = c.getContext('2d', { willReadFrequently: true })!;
  const lit = (k: Case) => { g.drawImage(gardees[k.a], k.x, k.y, k.w, k.h, 0, 0, n.w, n.h); return g.getImageData(0, 0, n.w, n.h); };
  const zone = lit(m).data, im = lit(n), px = im.data;
  const [t1, t2] = coul.split(',').map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255 * 1.24));   // 1,24 = 1,6 linéaire en sRVB
  for (let i = 0; i < px.length; i += 4) {
    const z = zone[i] / 127.5 - 1, t = z > 0 ? t1 : t2, k = Math.min(1, Math.max(0, (Math.abs(z) - 0.06) / 0.86));
    if (k) for (let j = 0; j < 3; j++) px[i + j] *= 1 + (t[j] - 1) * k;
  }
  g.putImageData(im, 0, 0);
  const brut = atob(c.toDataURL('image/png').split(',')[1]), url = URL.createObjectURL(new Blob([Uint8Array.from(brut, (x) => x.charCodeAt(0))], { type: 'image/png' }));
  teintes.set(cle, url);
  return url;
}
const trouve = (cle: string, ecole?: School) => cases && (cases[cle] ?? cases['ecole/' + (ecole ?? 'physique')]);

/** Style CSS (chaîne) à poser sur n'importe quel élément ; l'icône s'étire à sa taille. */
export function iconStyle(cle: string, ecole?: School): string {
  const url = cle.includes('|') && teint(cle);
  if (url) return `background-image:url(${url});background-size:100% 100%;background-position:0 0;background-repeat:no-repeat;`;
  const c = trouve(cle.split('|')[0], ecole);
  if (!c) return '';
  const p = (n: number) => +n.toFixed(4) + '%';
  return `background-image:url(${BASE}atlas-${c.a}.webp);background-size:${p(T / c.w * 100)} ${p(T / c.h * 100)};background-position:${p(c.x / (T - c.w) * 100)} ${p(c.y / (T - c.h) * 100)};background-repeat:no-repeat;`
    + (c.w === c.h ? '' : `aspect-ratio:${c.w}/${c.h};`);
}

/** Élément prêt à poser. Taille par CSS (54 px par défaut). ecole : repli si la clé n'existe pas. */
export function icon(cle: string, ecole?: School): HTMLElement {
  const el = document.createElement('span');
  el.className = /^(manette|touche)\//.test(cle) ? 'icone glyphe' : 'icone';
  return setIcon(el, cle, ecole);
}
/** Change l'icône d'un élément existant ; ne fait rien si c'est déjà la bonne (appelable à chaque image). */
export function setIcon<E extends HTMLElement>(el: E, cle: string, ecole?: School): E {
  if (el.dataset.icone === cle) return el;
  el.dataset.icone = cle;
  if (cases) el.style.cssText += iconStyle(cle, ecole);
  else { void loadIcons(); attente.push([el, cle, ecole]); }
  return el;
}
/** Même chose en HTML, pour les gabarits en chaîne. À n'utiliser qu'après loadIcons(). */
export const iconHtml = (cle: string, ecole?: School, classe = '') => `<span class="icone ${/^(manette|touche)\//.test(cle) ? 'glyphe ' : ''}${classe}" data-icone="${cle}" style="${iconStyle(cle, ecole)}"></span>`;

/** Bouton de manette : croix, rond, carre, triangle, l1, r1, l2, r2, l3, r3, haut, bas, gauche, droite, dpad, stick_g, stick_d, pave, options. */
export const padGlyph = (bouton: string) => icon('manette/' + bouton);
/** Touches dessinées ; toute autre touche est un capuchon de laiton et d'ardoise avec son texte. */
const TOUCHES: Record<string, string> = {
  Mouse0: 'souris_g', Mouse1: 'souris_m', Mouse2: 'souris_d', Mouse3: 'souris_4', Mouse4: 'souris_5', Mouse: 'souris',
  Space: 'espace', ShiftLeft: 'maj', ShiftRight: 'maj', Tab: 'tab', Enter: 'entree',
  ArrowUp: 'fleche_h', ArrowDown: 'fleche_b', ArrowLeft: 'fleche_g', ArrowRight: 'fleche_d',
};
/** code = event.code (ou Mouse0…Mouse4) ; label = lettre réelle du clavier, fournie par src/input. */
export function keyGlyph(code: string, label = code.replace(/^(Key|Digit)/, '')): HTMLElement {
  if (TOUCHES[code]) return icon('touche/' + TOUCHES[code]);
  const el = document.createElement('kbd');
  el.className = 'touche'; el.textContent = label; void loadIcons();
  return el;
}
