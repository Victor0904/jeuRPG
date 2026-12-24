// Carte du monde et plan du donjon : un parchemin que l'on fait glisser, couvert de brume là où le héros n'est jamais passé.
// Souris : glisser, molette, clic pour voir un lieu, clic droit pour poser un repère. Clavier : flèches ou ZQSD, + et −, Entrée. Manette : stick, gâchettes, croix.
// Au clavier et à la manette, le viseur reste au centre et s'accroche aux lieux proches.
import { BOSSES } from '../../data/bosses';
import { CHAMPIONS } from '../../data/monsters';
import { QUESTS } from '../../data/quests';
import type { SimApi } from '../../sim/api';
import { questMarkers, type QuestMarker } from '../../sim/quests';
import type { ZoneId } from '../../sim/types';
import { PLANS } from '../../world/dungeons/plans';
import { WORLD_SIZE, type DungeonData, type Poi, type PoiKind } from '../../world/types';
import { chargeIcones, ecran as unite, image, TITRES } from '../hud/calque';
import parcheminUrl from '../hud/matieres/parchemin.webp';
import { icon } from '../icons';
import { ZONES } from '../panels/autel';
import { confirme, son } from '../panels/commun';
import { aide, bouton, commandes, duree, h, nombre, onglets, panneau, utilise } from '../widgets';
import { cibleCarte, croix, fondImage, ouvreEcran, type Ecran } from './commun';
import { connu, GRILLE, partExploree, vue, vuDonjon } from './exploration';
import { LIEUX } from './textes';

const M = 2048, D = WORLD_SIZE / 2, K = M / WORLD_SIZE, { min, max, hypot, PI } = Math;
const GENRE: Record<PoiKind, string> = { capitale: 'Capitale', village: 'Village', donjon: 'Donjon', mine: 'Mine', autel: 'Autel de voyage', camp: 'Camp ennemi', ruines: 'Ruines', tour: 'Tour', champion: 'Repaire d’un champion', panorama: 'Point de vue', coffre: 'Cachette', faille: 'Porte des Failles' };
const FAMILLES: { id: string; nom: string; icone: string; genres: PoiKind[] }[] = [
  { id: 'autels', nom: 'Autels', icone: 'poi/autel', genres: ['autel'] }, { id: 'villes', nom: 'Villes et villages', icone: 'poi/village', genres: ['capitale', 'village'] }, { id: 'donjons', nom: 'Donjons et mines', icone: 'poi/donjon', genres: ['donjon', 'mine', 'faille'] },
  { id: 'champions', nom: 'Champions', icone: 'poi/champion', genres: ['champion'] }, { id: 'vues', nom: 'Points de vue et tours', icone: 'poi/panorama', genres: ['panorama', 'tour'] }, { id: 'camps', nom: 'Camps et ruines', icone: 'poi/camp', genres: ['camp', 'ruines'] }, { id: 'coffres', nom: 'Cachettes', icone: 'poi/coffre', genres: ['coffre'] },
];
/** place du nom de chaque contrée sur la carte peinte (px) : la brume le redit à l'encre tant que rien n'y est connu */
const NOMS: [ZoneId, number, number][] = [['givrefer', 466, 371], ['obsidienne', 1213, 245], ['cendrecarlate', 1655, 1038], ['fangebrume', 1675, 1698], ['ambrelune', 1150, 1805], ['valdore', 514, 1397], ['hautebrise', 1025, 1080]];
/** repère personnel : gardé dans la sauvegarde, lisible par la boussole */
export const repere = (sim: SimApi) => (sim.state.stats.repere_x === undefined ? null : { x: sim.state.stats.repere_x, z: sim.state.stats.repere_z });
export function poseRepere(sim: SimApi, p: { x: number; z: number } | null) { const s = sim.state.stats; if (p) { s.repere_x = Math.round(p.x); s.repere_z = Math.round(p.z); } else { delete s.repere_x; delete s.repere_z; } }

// ───────────── Brume : la grille d'exploration, lissée et froissée par un bruit, peinte sur du vieux papier
const hache = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const bruit = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hache(i, j) * (1 - u) + hache(i + 1, j) * u) * (1 - v) + (hache(i, j + 1) * (1 - u) + hache(i + 1, j + 1) * u) * v; };
function brume(vu: (i: number, j: number) => boolean, papier: ImageData): HTMLCanvasElement {
  const n = 640, c = h('canvas', { width: n, height: n }), g = c.getContext('2d')!, im = g.createImageData(n, n), d = im.data, G = GRILLE, S = new Float32Array((G + 2) ** 2), P = papier.data, L = papier.width;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (vu(i, j)) S[(j + 1) * (G + 2) + i + 1] = 1;
  const lit = (x: number, y: number) => { x = max(0, min(G + 0.99, x + 0.5)); y = max(0, min(G + 0.99, y + 0.5)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * (G + 2) + i; return (S[o] * (1 - u) + S[o + 1] * u) * (1 - v) + (S[o + G + 2] * (1 - u) + S[o + G + 3] * u) * v; };
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const a = bruit(x * 0.06, y * 0.06) - 0.5, b = bruit(x * 0.06 + 40, y * 0.06 + 7) - 0.5, e = bruit(x * 0.21 + 3, y * 0.21) - 0.5, u = (x / n) * G + a * 2.6 + e * 0.9, v = (y / n) * G + b * 2.6 + e * 0.9;
    const s = lit(u, v) * 0.5 + (lit(u - 0.7, v) + lit(u + 0.7, v) + lit(u, v - 0.7) + lit(u, v + 0.7)) * 0.125, clair = min(1, max(0, (s - 0.36) / 0.2)), bord = min(1, max(0, s / 0.4));
    const q = (((y * 1.6) % L | 0) * L + ((x * 1.6) % L | 0)) * 4, nuage = bruit(x * 0.018, y * 0.026) * 0.6 + bruit(x * 0.05 + 9, y * 0.07) * 0.4, k = (0.74 + 0.2 * nuage) * (1 - 0.42 * bord * (1 - clair));
    d[o] = P[q] * k; d[o + 1] = P[q + 1] * k * 0.97; d[o + 2] = P[q + 2] * k * 0.9; d[o + 3] = 255 * (1 - clair) * (0.93 + 0.07 * nuage);
  }
  g.putImageData(im, 0, 0); return c;
}
const charge = (u: string) => new Promise<HTMLImageElement>((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = u; });
let fonds: Promise<{ carte: HTMLImageElement; papier: ImageData; motif: HTMLImageElement }> | null = null;
/** À appeler pendant le chargement : la première ouverture est alors immédiate. */
export const chargeCarte = () => (fonds ??= (async () => {
  const [carte, motif] = await Promise.all([charge('assets/monde/carte.webp'), charge(parcheminUrl), chargeIcones(), document.fonts.load(`700 40px ${TITRES}`)]), c = h('canvas', { width: 512, height: 512 }), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(motif, 0, 0, 512, 512); return { carte, motif, papier: g.getImageData(0, 0, 512, 512) };
})());

// ───────────── Plan de donjon à l'encre : seulement ce qui a été vu
const CEL = 14;
function plan(d: DungeonData, motif: HTMLImageElement): HTMLCanvasElement {
  const c = h('canvas', { width: (d.w + 4) * CEL, height: (d.h + 4) * CEL }), g = c.getContext('2d')!, v = vuDonjon(d), sol = (i: number, j: number) => (i < 0 || j < 0 || i >= d.w || j >= d.h ? 0 : d.grid[j * d.w + i]), vu = (i: number, j: number) => i >= 0 && j >= 0 && i < d.w && j < d.h && v[j * d.w + i] === 1;
  const trace = (f: (i: number, j: number) => boolean) => { g.beginPath(); for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (vu(i, j) && f(i, j)) g.rect((i + 2) * CEL - 0.5, (j + 2) * CEL - 0.5, CEL + 1, CEL + 1); };
  // hachures autour des murs, puis sol clair, puis trait
  g.lineCap = 'round'; g.strokeStyle = 'rgba(70,40,18,.55)'; g.lineWidth = 1.6; g.beginPath();
  for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (vu(i, j) && sol(i, j)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!sol(i + a, j + b)) for (let k = 0; k < 4; k++) { const t = (k + hache(i * 7 + k, j)) / 4, l = CEL * (0.5 + 0.8 * hache(i + k * 3, j * 5 + a)), x = (i + 2 + (a ? (a > 0 ? 1 : 0) : t)) * CEL, y = (j + 2 + (b ? (b > 0 ? 1 : 0) : t)) * CEL; g.moveTo(x, y); g.lineTo(x + a * l + (b ? l * 0.45 : 0), y + b * l + (a ? l * 0.45 : 0)); }
  g.stroke();
  trace((i, j) => sol(i, j) > 0); g.fillStyle = '#e9d7ab'; g.fill(); g.save(); g.clip(); g.globalAlpha = 0.5; g.fillStyle = g.createPattern(motif, 'repeat')!; g.fillRect(0, 0, c.width, c.height); g.restore();
  trace((i, j) => sol(i, j) === 3); g.fillStyle = 'rgba(46,26,14,.78)'; g.fill(); trace((i, j) => sol(i, j) === 4); g.fillStyle = d.theme === 'forge' || d.theme === 'trone' ? 'rgba(206,86,28,.85)' : 'rgba(74,122,134,.72)'; g.fill();
  g.strokeStyle = 'rgba(80,48,22,.5)'; g.lineWidth = 1.5; g.beginPath(); for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (vu(i, j) && sol(i, j) === 2) for (let k = 0; k < 3; k++) { const y = (j + 2 + (k + 0.5) / 3) * CEL; g.moveTo((i + 2) * CEL + 2, y); g.lineTo((i + 3) * CEL - 2, y); } g.stroke();
  g.strokeStyle = '#3a210f'; g.lineWidth = 3.4; g.beginPath(); for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (vu(i, j) && sol(i, j)) { const x = (i + 2) * CEL, y = (j + 2) * CEL; if (!sol(i + 1, j)) { g.moveTo(x + CEL, y); g.lineTo(x + CEL, y + CEL); } if (!sol(i - 1, j)) { g.moveTo(x, y); g.lineTo(x, y + CEL); } if (!sol(i, j + 1)) { g.moveTo(x, y + CEL); g.lineTo(x + CEL, y + CEL); } if (!sol(i, j - 1)) { g.moveTo(x, y); g.lineTo(x + CEL, y); } }
  g.stroke();
  for (const p of d.doors) { if (!vu(Math.floor((p.x - d.ox) / d.cell), Math.floor((p.z - d.oz) / d.cell))) continue; const x = ((p.x - d.ox) / d.cell + 2) * CEL, y = ((p.z - d.oz) / d.cell + 2) * CEL, l = (p.w / 2 / d.cell) * CEL, dx = Math.cos(p.yaw) * l, dy = -Math.sin(p.yaw) * l, ouverte = d.openDoors?.has(p.id); g.lineWidth = ouverte ? 2 : 7; g.strokeStyle = ouverte ? 'rgba(90,50,20,.5)' : '#8c2f1c'; g.setLineDash(ouverte ? [3, 5] : []); g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke(); } g.setLineDash([]);
  return c;
}

export function creeCarte(racine: HTMLElement, sim: SimApi, o: { fermee?: () => void; /** le voyage est accepté : cacher le monde le temps du trajet */ voyage?: (p: Poi) => void } = {}): Ecran {
  const st = sim.state, dj = sim.dungeon, toile = h('canvas.carte-toile', { tabIndex: 0, 'aria-label': 'Carte : flèches pour se déplacer, plus et moins pour zoomer, Entrée pour choisir un lieu' }), g = toile.getContext('2d')!, cote = h('aside.carte-cote'), bulle = h('div.carte-bulle'), feuille = h('div.carte-feuille'), viseur = h('div.carte-viseur');
  let monde = !dj, F: Awaited<ReturnType<typeof chargeCarte>> | null = null, bru: HTMLCanvasElement | null = null, pl: HTMLCanvasElement | null = null, W = 0, H = 0, px = 1, vif = true, avant = 0, sale = true;
  /** centre de la vue (px de carte), échelle affichée et voulue */ let cx = M / 2, cy = M / 2, k = 0.4, vx = cx, vy = cy, vk = k, survol: Poi | null = null, choisi: Poi | null = null, /** lieu vers lequel la vue glisse : visé jusqu'à ce que le joueur bouge lui-même */ cible: Poi | null = null, centre = commandes.appareil === 'manette';
  const eteints = new Set<string>(), marques = dj ? [] : questMarkers(sim);
  const visible = (p: Poi) => st.discovered.includes(p.id) || st.waypoints.includes(p.id), entrevu = (p: Poi) => !visible(p) && connu(st, p.x, p.z), famille = (p: Poi) => FAMILLES.find((f) => f.genres.includes(p.kind))!;
  const lieux = sim.world.pois.filter((p) => visible(p) || entrevu(p)), foulees = new Set(sim.world.pois.filter(visible).map((p) => p.zone)), autels = sim.world.pois.filter((p) => p.kind === 'autel' && st.waypoints.includes(p.id)), T = (v: number) => (v + D) * K;
  const dim = () => (monde ? { l: M, h: M } : { l: pl?.width ?? 1, h: pl?.height ?? 1 }), cadre = () => { const q = dim(); return min((H * 0.985) / q.h, (W * 0.985) / q.l); }, borneK = (v: number) => max(cadre(), min(monde ? 2.1 * px : 4 * px, v));
  const ecranX = (x: number) => W / 2 + (x - cx) * k, ecranY = (y: number) => H / 2 + (y - cy) * k, monX = (sx: number) => cx + (sx - W / 2) / k, monY = (sy: number) => cy + (sy - H / 2) / k;
  const borne = () => { const q = dim(); vx = max(0, min(q.l, vx)); vy = max(0, min(q.h, vy)); };
  const planXY = (x: number, z: number): [number, number] => (monde ? [T(x), T(z)] : [((x - dj!.ox) / dj!.cell + 2) * CEL, ((z - dj!.oz) / dj!.cell + 2) * CEL]);

  // ───────────── Dessin
  function pose(cle: string, x: number, y: number, t: number, alpha = 1) { const L = t * px, i = image(cle, Math.ceil(L / unite.u)); if (!i) return; g.globalAlpha = alpha; g.drawImage(i, x - L / 2, y - L / 2, L, L); g.globalAlpha = 1; }
  function medaillon(cle: string, x: number, y: number, r: number, o2: { gris?: boolean; vise?: boolean } = {}) {
    const R = r * px * (o2.vise ? 1.2 : 1); g.save(); g.shadowColor = 'rgba(20,10,4,.65)'; g.shadowBlur = 7 * px; g.shadowOffsetY = 2 * px; g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = o2.gris ? '#8d7650' : '#2c1d10'; g.fill(); g.restore();
    pose(cle, x, y, r * 1.62 * (o2.vise ? 1.2 : 1), o2.gris ? 0.55 : 1); g.beginPath(); g.arc(x, y, R - px, 0, 7); g.lineWidth = 3.2 * px; g.strokeStyle = '#3d260f'; g.stroke(); g.lineWidth = 1.9 * px; g.strokeStyle = o2.vise ? '#fff0c4' : o2.gris ? '#a98f63' : '#d9a94e'; g.stroke();
  }
  function ecrit(t: string, x: number, y: number, taille: number, couleur = '#2c1a0c', halo = 'rgba(240,222,180,.92)', gras = 640) { g.font = `${gras} ${taille * px}px ${TITRES}, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = taille * 0.26 * px; g.strokeStyle = halo; g.strokeText(t, x, y); g.fillStyle = couleur; g.fillText(t, x, y); }
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  /** La feuille (carte et brume, ou plan) est un élément à part que le compositeur déplace : repeindre deux mille pixels de côté à chaque image coûtait 60 ms. */
  function poseFeuille() { const q = dim(); feuille.style.width = `${q.l}px`; feuille.style.height = `${q.h}px`; feuille.classList.toggle('plan', !monde); feuille.replaceChildren(...(monde ? [F!.carte, bru!] : [pl!])); }
  function dessine(ms: number) {
    if (!F) return;
    const u = rem(), bat = 0.5 + 0.5 * Math.sin(ms / 420); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); feuille.style.transform = `translate(${ecranX(0) / px}px,${ecranY(0) / px}px) scale(${k / px})`;
    if (monde) {
      for (const [z, x, y] of NOMS) if (!foulees.has(z) && ![-240, -160, -80, 0, 80, 160, 240].some((d) => connu(st, (x + d) / K - D, y / K - D))) { const X = ecranX(x), Y = ecranY(y); g.save(); (g as unknown as { letterSpacing: string }).letterSpacing = `${(5 * u * px).toFixed(1)}px`; g.globalAlpha = 0.86; ecrit(ZONES[z].nom.replace(/^.*(?:de |d’)(?=[A-Z])/, '').toUpperCase(), X, Y, 27 * u, '#5a3517', 'rgba(214,190,142,0)'); (g as unknown as { letterSpacing: string }).letterSpacing = '0px'; g.globalAlpha = 0.75; ecrit(ZONES[z].niveaux, X, Y + 27 * u * px, 17 * u, '#5a3517', 'rgba(214,190,142,0)', 500); g.restore(); }
    }
    // zones de recherche, événement, repères
    if (monde && !eteints.has('quetes')) for (const m of marques) if (m.r > 0 && m.kind === 'objectif') { const X = ecranX(T(m.x)), Y = ecranY(T(m.z)), R = max(16 * u * px, m.r * K * k); g.beginPath(); g.arc(X, Y, R, 0, 7); g.fillStyle = m.main ? 'rgba(226,150,30,.26)' : 'rgba(70,120,190,.24)'; g.fill(); g.lineWidth = 2 * px; g.setLineDash([7 * px, 6 * px]); g.lineDashOffset = -ms / 60; g.strokeStyle = m.main ? '#b5641a' : '#2d5c96'; g.stroke(); g.setLineDash([]); }
    const e = monde && sim.evenement; if (e) { const X = ecranX(T(e.x)), Y = ecranY(T(e.z)); g.beginPath(); g.arc(X, Y, (18 + 12 * bat) * u * px, 0, 7); g.lineWidth = 3 * px; g.strokeStyle = `rgba(165,40,31,${1 - bat * 0.7})`; g.stroke(); medaillon('ui/alerte', X, Y, 15 * u); ecrit(e.name, X, Y + 28 * u * px, 17 * u, '#8c1f16'); }
    if (monde) {
      const l = [...lieux].sort((a, b) => a.z - b.z), nom = k / px > 0.62, pris: number[][] = l.filter((p) => p.kind === 'village' || p.kind === 'capitale').map((p) => { const c = p.kind === 'capitale', w = p.name.length * (c ? 12 : 8) * k; return [ecranX(T(p.x)) - w, ecranY(T(p.z)) + (c ? 32 : 20) * k, ecranX(T(p.x)) + w, ecranY(T(p.z)) + (c ? 72 : 44) * k]; });
      const libre = (X: number, Y: number, w: number, t: number) => { const r = [X - w / 2, Y - t / 2, X + w / 2, Y + t / 2]; if (pris.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return false; pris.push(r); return true; };
      for (const p of l) {
        const f = famille(p), X = ecranX(T(p.x)), Y = ecranY(T(p.z)); if (eteints.has(f.id) || X < -60 || Y < -60 || X > W + 60 || Y > H + 60) continue;
        const v = visible(p), sur = p === survol || p === choisi, dormant = p.kind === 'autel' && !st.waypoints.includes(p.id);
        if ((p.kind === 'village' || p.kind === 'capitale') && !sur && (v || p.kind === 'capitale')) continue;            // déjà dessinés sur la carte
        medaillon(v ? (p.kind === 'champion' ? 'poi/champion' : 'poi/' + p.kind) : 'ui/interrogation', X, Y, (p.kind === 'autel' || p.kind === 'donjon' || p.kind === 'mine' ? 17 : 13) * u, { gris: !v || dormant, vise: sur });
        if ((nom || sur) && v && p.kind !== 'village' && p.kind !== 'capitale') { const t = (sur ? 19 : 16) * u, w = p.name.length * t * 0.56 * px, dy = [28, -27].find((d) => libre(X, Y + d * u * px, w, t * px)) ?? (sur ? -30 : 0); if (dy) ecrit(p.name, X, Y + dy * u * px, t); }
      }
    } else {
      const vu = (x: number, z: number) => { const i = Math.floor((x - dj!.ox) / dj!.cell), j = Math.floor((z - dj!.oz) / dj!.cell); return i >= 0 && j >= 0 && i < dj!.w && j < dj!.h && vuDonjon(dj!)[j * dj!.w + i] === 1; }, met = (cle: string, x: number, z: number, r: number, gris = false) => { if (!vu(x, z)) return; const [a, b] = planXY(x, z); medaillon(cle, ecranX(a), ecranY(b), r * u, { gris }); };
      met('ui/quitter', dj!.entry.x, dj!.entry.z, 14); for (const c of dj!.chests) { const pris = (sim as unknown as { place?: { opened: Set<string> } }).place?.opened.has(c.id); met('poi/coffre', c.x, c.z, c.big ? 17 : 13, pris); } for (const a of dj!.altars ?? []) met('poi/autel', a.x, a.z, 14); for (const l of dj!.levers ?? []) met('ui/interagir', l.x, l.z, 12, dj!.pulled?.has(l.id)); met('rang/boss', dj!.boss.x, dj!.boss.z, 20);
      for (const a of sim.actors.values()) if (!a.dead && a.faction === 'ennemi' && a.rank !== 'normal' && a.rank !== 'boss') met('rang/' + a.rank, a.pos.x, a.pos.z, 12);
    }
    if (!eteints.has('quetes') && monde) { const faits = new Map<string, number>(); for (const m of marques) { const cle = `${Math.round(m.x / 40)},${Math.round(m.z / 40)}`, n = faits.get(cle) ?? 0; faits.set(cle, n + 1); if (n > 2 || (m.kind === 'offre' && !connu(st, m.x, m.z) && !m.main)) continue; const X = ecranX(T(m.x)) + (n + (lieux.some((p) => hypot(p.x - m.x, p.z - m.z) < 60 && p.kind !== 'capitale') ? 1 : 0)) * 22 * u * px, Y = ecranY(T(m.z)) - (m.r > 0 ? 0 : 20 * u * px); pose(m.kind === 'offre' ? 'ui/exclamation' : m.kind === 'rendre' ? 'ui/interrogation' : 'ui/objectif', X, Y - (m.main ? bat * 4 * px : 0), (m.main ? 40 : 32) * u); } }
    const rp = monde && repere(sim); if (rp) pose('ui/repere', ecranX(T(rp.x)), ecranY(T(rp.z)) - 15 * u * px, 38 * u);
    const [hx, hy] = planXY(sim.player.pos.x, sim.player.pos.z); if (monde ? !dj : true) heros(ecranX(hx), ecranY(hy), 15 * u * px, bat); else { const ent = sim.world.pois.find((p) => p.dungeon === dj!.id); if (ent) heros(ecranX(T(ent.x)), ecranY(T(ent.z)), 15 * u * px, bat); }
  }
  /** la flèche du héros : or cerclé d'encre, au-dessus de tout */
  function heros(x: number, y: number, r: number, bat: number) {
    g.beginPath(); g.arc(x, y, r * (1.5 + bat * 0.9), 0, 7); g.lineWidth = 2 * px; g.strokeStyle = `rgba(255,236,180,${0.75 - bat * 0.6})`; g.stroke();
    g.save(); g.translate(x, y); g.rotate(PI - sim.player.yaw); g.beginPath(); g.moveTo(0, -r * 1.25); g.lineTo(r * 0.85, r * 0.9); g.lineTo(0, r * 0.45); g.lineTo(-r * 0.85, r * 0.9); g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.5; g.strokeStyle = '#1e1008'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8 * px; g.stroke(); g.shadowBlur = 0; const d = g.createLinearGradient(-r, 0, r, 0); d.addColorStop(0, '#fff0b8'); d.addColorStop(0.5, '#ffd25a'); d.addColorStop(0.51, '#e09a2a'); d.addColorStop(1, '#c97e1c'); g.fillStyle = d; g.fill(); g.restore();
  }

  // ───────────── Panneau de droite
  const loin = (p: { x: number; z: number }) => { const d = hypot(p.x - sim.player.pos.x, p.z - sim.player.pos.z); return d < 950 ? `${nombre(Math.round(d / 10) * 10)} m` : `${nombre(Math.round(d / 100) / 10)} km`; };
  function details() {
    if (!monde) { const d = dj!, v = vuDonjon(d); let n = 0, t = 0; for (let i = 0; i < v.length; i++) if (d.grid[i]) { t++; if (v[i]) n++; } const b = BOSSES[d.boss.id.replace(/^boss_/, '')]; cote.replaceChildren(panneau({ matiere: 'parchemin', classe: 'carte-fiche' }, h('div.carte-vignette', { style: fondImage(d.id) }), h('h2', null, d.name.replace(/'/g, '’')), h('p.carte-genre', null, sim.tier ? `Palier ${sim.tier}` : sim.heroic ? 'Héroïque' : `Instance de niveau ${d.level}`), h('p', null, `Exploré à ${Math.round((100 * n) / t)} %`), b && h('p', null, 'Au fond : ', h('b', null, b.name), `, ${b.titre}.`), h('ul.carte-cles', null, h('li', null, h('i.trait.ferme'), 'Porte fermée'), h('li', null, icon('ui/interagir'), 'Levier : comptez ses flammes'), h('li', null, icon('poi/autel'), 'Autel de repos')))); return; }
    const p = choisi; if (!p) { cote.replaceChildren(legende()); return; }
    const v = visible(p), a = p.kind === 'autel' && st.waypoints.includes(p.id), rep = repere(sim), dessus = rep && hypot(rep.x - p.x, rep.z - p.z) < 2, l: (Node | string | null | false)[] = [];
    if (!v) l.push(h('p', null, 'Vous avez vu quelque chose par là, de loin. Il faut s’approcher pour en savoir plus.'));
    else {
      if (p.dungeon && p.dungeon !== 'faille') { const b = Object.values(BOSSES).find((x) => x.instance === p.dungeon)!, r = st.bosses[b.id]; l.push(h('p', null, `Niveau ${PLANS[p.dungeon].level}. On y trouve `, h('b', null, b.name), `, ${b.titre}.`), h('p.carte-note', null, r?.kills ? `Vaincu ${r.kills} fois${r.bestTime ? `, meilleur temps ${duree(r.bestTime)}` : ''}.` : 'Personne n’en est encore revenu vainqueur. Pas vous, en tout cas.')); }
      if (p.kind === 'faille') l.push(h('p', null, st.level < 30 ? 'La porte s’ouvre au niveau 30.' : `Meilleur palier franchi : ${st.faille || 'aucun'}.`));
      if (p.kind === 'champion') { const c = CHAMPIONS[p.zone]; l.push(h('p', null, h('b', null, c.name), ' rôde ici. Toujours rare, toujours seul à décider quand le combat commence.')); }
      if (p.kind === 'coffre') l.push(h('p', null, st.opened.includes(p.id) ? 'Le coffre est vide : c’est vous.' : 'Il reste un coffre à ouvrir par ici.'));
      if (a) l.push(h('p', null, 'Cet autel se souvient de vous.')); else if (p.kind === 'autel') l.push(h('p', null, 'Touchez la pierre pour qu’elle se souvienne de vous.'));
      const s = sim.world.settlements.find((x) => x.poi === p.id), gens = s ? s.npcs.filter((n) => ['marchand', 'forge', 'transmo', 'ecurie', 'failles'].includes(n.role)) : []; if (gens.length) l.push(h('ul.carte-gens', null, ...gens.map((n) => h('li', null, icon('pnj/' + n.role), h('span', null, h('b', null, n.name), ` · ${n.title}`)))));
      const Q = marques.filter((m) => hypot(m.x - p.x, m.z - p.z) < max(p.r, 40) + 20); if (Q.length) l.push(h('ul.carte-gens', null, ...[...new Map(Q.map((m) => [m.quest, m])).values()].slice(0, 5).map((m) => h('li', null, icon(m.kind === 'offre' ? 'ui/exclamation' : m.kind === 'rendre' ? 'ui/interrogation' : 'ui/objectif'), h('span', null, h('b', null, QUESTS[m.quest].name), m.kind === 'offre' ? ' · à accepter' : m.kind === 'rendre' ? ' · à rendre' : '')))));
    }
    cote.replaceChildren(panneau({ matiere: 'parchemin', classe: 'carte-fiche' }, h('div.carte-vignette', { style: fondImage(v && p.dungeon ? p.dungeon : p.zone) }), h('h2', null, v ? p.name : 'Lieu inconnu'), h('p.carte-genre', null, `${v ? GENRE[p.kind] : 'À découvrir'} · ${ZONES[p.zone].nom}`), v && p.dungeon && LIEUX[p.dungeon] ? h('p.carte-note', null, LIEUX[p.dungeon]!) : null, ...l, h('p.carte-loin', null, `À ${loin(p)}`),
      h('div.carte-actions', null, a && muet(bouton('Voyager', () => part(p), { genre: 'cire', cmd: 'valider' })), muet(bouton(dessus ? 'Ôter le repère' : 'Poser un repère', () => marque(p), { icone: 'ui/repere', cmd: 'action2' })))));
  }
  const muet = <E extends HTMLElement>(b: E) => { b.tabIndex = -1; return b; };
  let lignes: HTMLElement[] = [];
  function legende() {
    const n = sim.world.pois, rang = (id: string, nom: string, ic: string, sous: string) => h('button.leg-ligne', { type: 'button', role: 'switch', tabIndex: -1, 'aria-checked': String(!eteints.has(id)), onclick: (e: Event) => { if (eteints.has(id)) eteints.delete(id); else eteints.add(id); (e.currentTarget as HTMLElement).setAttribute('aria-checked', String(!eteints.has(id))); } }, icon(ic), h('span', null, nom), h('b', null, sous));
    lignes = [rang('quetes', 'Quêtes', 'ui/objectif', String(new Set(marques.map((m) => m.quest)).size)), ...FAMILLES.map((f) => { const t = n.filter((p) => f.genres.includes(p.kind)); return rang(f.id, f.nom, f.icone, `${t.filter(visible).length} / ${t.length}`); })];
    return panneau({ matiere: 'parchemin', classe: 'carte-fiche' }, h('h2', null, 'Les Marches'), h('p.carte-genre', null, `Explorées à ${nombre(Math.round(partExploree(st) * 1000) / 10)} %`), h('div.leg', null, ...lignes), h('p.carte-note', null, 'Choisissez un lieu pour en savoir plus. Un autel reconnu vous y dépose.'));
  }
  // ───────────── Actions
  function part(p: Poi) {
    const non = sim.dungeon ? 'Sortez d’abord du donjon.' : null; if (non) return dit(non);
    confirme(`Voyager vers ${p.name} ?`, [h('p', null, `${ZONES[p.zone].nom}, à ${loin(p)}. La pierre vous y dépose aussitôt.`)], 'Partir', () => { const r = sim.cmd({ t: 'voyager', poi: p.id }); if (!r.ok) return dit(r.why ?? 'Impossible pour le moment.'); son('voyage'); ecran.ferme(); o.voyage?.(p); });
  }
  const mot = h('p.carte-mot', { role: 'status' }); let effMot = 0; const dit = (t: string) => { mot.textContent = t; mot.classList.add('visible'); son('refus'); clearTimeout(effMot); effMot = window.setTimeout(() => mot.classList.remove('visible'), 2600); };
  function marque(p: { x: number; z: number }) { const r = repere(sim); poseRepere(sim, r && hypot(r.x - p.x, r.z - p.z) < 2 + 14 / (K * k) * px ? null : p); son('sort_place'); if (choisi) details(); }
  function choisit(p: Poi | null, va = false) { choisi = p; son(p ? 'clic' : 'survol'); cible = va ? p : null; if (p && va) { vx = T(p.x); vy = T(p.z); vk = borneK(max(vk, 0.8 * px)); } details(); }
  function valide() { if (!monde) return; if (choisi && (!survol || survol === choisi)) { if (choisi.kind === 'autel' && st.waypoints.includes(choisi.id)) part(choisi); else choisit(null); } else choisit(survol); }
  const suivantAutel = (pas: number) => { if (!monde || !autels.length) return; eteints.delete('autels'); const i = choisi ? autels.indexOf(choisi) : -1; centre = true; choisit(autels[(i + pas + autels.length) % autels.length] ?? autels[0], true); };
  const visee = marques.find((m) => m.quest === cibleCarte.quete); cibleCarte.quete = '';
  const recentre = () => { const [x, y] = planXY(sim.player.pos.x, sim.player.pos.z); if (monde && dj) { const e = sim.world.pois.find((p) => p.dungeon === dj.id); if (e) { vx = T(e.x); vy = T(e.z); } } else if (visee && sale) { vx = T(visee.x); vy = T(visee.z); } else { vx = x; vy = y; } vk = borneK(monde ? 0.95 * px : cadre() * 1.7); };
  const zoome = (f: number, sx = W / 2, sy = H / 2) => { const n = borneK(vk * f), mx = vx + (sx - W / 2) / vk, my = vy + (sy - H / 2) / vk; vk = n; vx = mx - (sx - W / 2) / vk; vy = my - (sy - H / 2) / vk; borne(); };
  /** lieu sous un point de l'écran */
  const sous = (sx: number, sy: number, r = 24) => { if (!monde) return null; let b: Poi | null = null, d = r * rem() * px; for (const p of lieux) { if (eteints.has(famille(p).id)) continue; const q = hypot(ecranX(T(p.x)) - sx, ecranY(T(p.z)) - sy); if (q < d) { d = q; b = p; } } return b; };

  // ───────────── Entrées
  let tire: { x: number; y: number; ox: number; oy: number; bouge: boolean } | null = null;
  toile.addEventListener('pointerdown', (e) => { centre = false; toile.focus({ preventScroll: true }); if (e.button === 0) { tire = { x: e.clientX, y: e.clientY, ox: vx, oy: vy, bouge: false }; toile.setPointerCapture(e.pointerId); } });
  toile.addEventListener('pointermove', (e) => { const f = W / toile.clientWidth, sx = e.offsetX * f, sy = e.offsetY * f; if (tire) { if (!tire.bouge && hypot(e.clientX - tire.x, e.clientY - tire.y) > 5) { tire.bouge = true; toile.classList.add('tire'); } if (tire.bouge) { vx = tire.ox - ((e.clientX - tire.x) * f) / vk; vy = tire.oy - ((e.clientY - tire.y) * f) / vk; borne(); cx = vx; cy = vy; } } else { if (centre && !e.movementX && !e.movementY) return; centre = false; survol = sous(sx, sy); } });
  toile.addEventListener('pointerup', (e) => { const t = tire; tire = null; toile.classList.remove('tire'); if (!t || t.bouge || e.button) return; const f = W / toile.clientWidth; choisit(sous(e.offsetX * f, e.offsetY * f)); });
  toile.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!monde) return; const f = W / toile.clientWidth, p = sous(e.offsetX * f, e.offsetY * f); marque(p ?? { x: monX(e.offsetX * f) / K - D, z: monY(e.offsetY * f) / K - D }); });
  toile.addEventListener('wheel', (e) => { e.preventDefault(); const f = W / toile.clientWidth; zoome(Math.exp(-Math.sign(e.deltaY) * 0.22), e.offsetX * f, e.offsetY * f); }, { passive: false });
  toile.addEventListener('click', (e) => { if (e.detail === 0) valide(); });                                       // croix de la manette
  const tenues = new Set<string>(), PAN: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  const touche = (e: KeyboardEvent) => {
    if (document.activeElement !== toile || document.querySelector('.f-confirme') || e.ctrlKey || e.altKey) return; const c = e.code, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); utilise('clavier'); };
    if (e.type === 'keyup') { tenues.delete(c); return; }
    if (PAN[c]) { centre = true; tenues.add(c); stop(); } else if (e.key === '+' || c === 'NumpadAdd' || c === 'PageUp') { stop(); zoome(1.35); } else if (e.key === '-' || c === 'NumpadSubtract' || c === 'PageDown') { stop(); zoome(1 / 1.35); }
    else if (c === 'Home') { stop(); recentre(); } else if (e.repeat) return; else if (c === 'Enter' || c === 'Space') { stop(); valide(); } else if (!dj && c === commandes.clavier.ongletG[0]) { stop(); suivantAutel(-1); } else if (!dj && c === commandes.clavier.ongletD[0]) { stop(); suivantAutel(1); } else if (c === commandes.clavier.carte[0]) { stop(); ecran.ferme(); }
  };
  addEventListener('keydown', touche, true); addEventListener('keyup', touche, true);
  let padAvant: boolean[] = [];
  function manette(dt: number) {
    const p = navigator.getGamepads?.().find((x) => x?.connected); if (!p || document.activeElement !== toile) { padAvant = []; return; }
    const [x = 0, y = 0, , ry = 0] = p.axes, mag = hypot(x, y), b = p.buttons.map((q) => q.pressed), neuf = (i: number) => b[i] && padAvant.length > 0 && !padAvant[i];
    if (mag > 0.18) { centre = true; cible = null; const v = ((mag - 0.18) / 0.82) ** 1.6 * (900 * px) * dt * (survol ? 0.5 : 1); vx += ((x / mag) * v) / k; vy += ((y / mag) * v) / k; borne(); } else if (centre && survol && mag < 0.1) { vx += (T(survol.x) - vx) * min(1, dt * 6); vy += (T(survol.z) - vy) * min(1, dt * 6); }
    const z = (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0) + (Math.abs(ry) > 0.25 ? -ry : 0); if (Math.abs(z) > 0.05) zoome(Math.exp(z * dt * 2.2));
    if (!dj && neuf(4)) suivantAutel(-1); if (!dj && neuf(5)) suivantAutel(1); if (neuf(11)) recentre(); padAvant = b;
  }
  function boucle(ms: number) {
    if (!vif) return; requestAnimationFrame(boucle); const dt = min(0.05, (ms - avant) / 1000); avant = ms;
    const l = Math.round(toile.clientWidth * devicePixelRatio), H2 = Math.round(toile.clientHeight * devicePixelRatio); if (!l || !H2) return; if (l !== W || H2 !== H) { toile.width = W = l; toile.height = H = H2; px = devicePixelRatio; if (F) vk = borneK(vk); }
    if (F && sale) { k = cadre() * 1.05; recentre(); sale = false; cx = (vx + dim().l / 2) / 2; cy = (vy + dim().h / 2) / 2; }
    manette(dt); if (tenues.size && document.activeElement === toile) { cible = null; let a = 0, b = 0; for (const c of tenues) { a += PAN[c][0]; b += PAN[c][1]; } vx += (a * 760 * px * dt) / k; vy += (b * 760 * px * dt) / k; borne(); } else if (document.activeElement !== toile) tenues.clear();
    const s = 1 - Math.exp(-dt * 11); cx += (vx - cx) * s; cy += (vy - cy) * s; k *= (vk / k) ** s; if (centre) survol = cible ?? sous(W / 2, H / 2, 34);
    viseur.hidden = !centre || !monde; toile.style.cursor = survol && !centre ? 'pointer' : ''; dessine(ms);
    const v = survol && survol !== choisi && !tire?.bouge ? survol : null; bulle.hidden = !v; if (v) { const n = visible(v) ? v.name : 'Lieu inconnu'; if (bulle.dataset.n !== v.id) { bulle.dataset.n = v.id; bulle.replaceChildren(h('b', null, n), h('span', null, visible(v) ? GENRE[v.kind] : 'À découvrir')); } bulle.style.transform = `translate(${Math.round(ecranX(T(v.x)) / px)}px,${Math.round(ecranY(T(v.z)) / px - 26 * rem())}px) translate(-50%,-100%)`; }
  }
  const tabs = dj ? onglets([{ id: 'donjon', texte: 'Donjon', icone: 'poi/donjon' }, { id: 'monde', texte: 'Le monde', icone: 'ui/carte' }], (id) => { monde = id === 'monde'; choisi = survol = null; details(); if (F) { poseFeuille(); k = cadre(); recentre(); cx = vx; cy = vy; } toile.focus({ preventScroll: true }); }, 'donjon') : null; for (const b of tabs?.children ?? []) (b as HTMLElement).tabIndex = -1;
  const pied = aide(...((dj ? [['retour', 'Fermer']] : [['valider', 'Choisir'], ['action2', 'Repère'], ['ongletG', ''], ['ongletD', 'Autels'], ['action3', 'Légende'], ['retour', 'Fermer']]) as Parameters<typeof aide>));
  const fermer = croix(() => ecran.ferme()), el = h('div.ui.ecran.carte', null, feuille, toile, viseur, bulle, h('header.carte-tete', null, tabs, h('h1', null, dj ? '' : 'Carte')), fermer, cote, h('footer.carte-pied', null, pied, h('span.carte-souris', null, dj ? 'Glissez pour bouger, molette pour zoomer' : 'Molette : zoom · clic droit : repère')), mot);
  if (dj) (tabs as HTMLElement).classList.add('carte-onglets');
  const enLegende = () => lignes.includes(document.activeElement as HTMLElement), sort = () => { for (const l of lignes) l.tabIndex = -1; toile.focus({ preventScroll: true }); };
  const ecran = ouvreEcran(racine, el, { premier: toile, retour: () => { if (enLegende()) sort(); else if (choisi) choisit(null); else ecran.ferme(); }, fin: () => { vif = false; removeEventListener('keydown', touche, true); removeEventListener('keyup', touche, true); o.fermee?.(); },
    boutons: { action2: () => { if (!monde) return; const p = choisi ?? survol; marque(p ?? { x: monX(W / 2) / K - D, z: monY(H / 2) / K - D }); }, action3: () => { if (!monde) return; if (enLegende()) return sort(); if (choisi) choisit(null); for (const l of lignes) l.tabIndex = 0; lignes[0]?.focus(); } } });
  void chargeCarte().then((f) => { if (!vif) return; bru = brume((i, j) => vue(st, i, j), f.papier); if (dj) pl = plan(dj, f.motif); F = f; sale = true; poseFeuille(); details(); el.classList.add('prete'); });
  if (monde) details(); requestAnimationFrame((t) => { avant = t; boucle(t); });
  return ecran;
}
export type { QuestMarker };
