// Couche de combat, un seul canvas plein écran : chiffres, barres au-dessus des monstres, PNJ, objets au sol, verrou, réticule, dangers hors champ.
// Réserves fixes, images préparées : aucune allocation ni mise en page pendant l'affichage.
import { registry, type SimApi } from '../../sim/api';
import { npcMark } from '../../sim/quests';
import type { Actor, Rank, Rarity, School, Shape, SimEvent, TelegraphKind } from '../../sim/types';
import { ECOLE, RARETE, TELEGRAPHE } from '../../view/palette';
import { chiffres, colle, compose, ecran, ecrit, image, largeur, mele, memo, projette, proj, texte, toile, TITRES, visible, type Ctx, type Style } from './calque';
import type { Reglages } from './index';
import { cap, ecart } from './reperes';

const { min, max, PI } = Math;
const borne = (x: number, a = 0, b = 1) => min(b, max(a, x));
const sort2 = (t: number) => 1 - (1 - t) * (1 - t);
/** teinte d'école assez claire pour être lue sur n'importe quel décor */
const LISIBLE = Object.fromEntries((Object.keys(ECOLE) as School[]).map((s) => [s, mele(ECOLE[s], '#fff4dc', s === 'ombre' || s === 'sang' ? 0.42 : 0.22)])) as Record<School, string>;
const RANG: Record<Rank, string> = { normal: '#e6d6b8', elite: '#d5dde0', rare: '#f0c65c', ultra: '#ff7a5e', boss: '#ffcf6a' };
export const TEXTE_RARETE = Object.fromEntries((Object.keys(RARETE) as Rarity[]).map((r) => [r, mele(RARETE[r], '#ffffff', 0.3)])) as Record<Rarity, string>;

const S_NOM = (couleur: string, taille = 1.12): Style => ({ taille, couleur, graisse: 700 });
/** petit : brûlures, poisons et familiers, plus discrets que les coups du héros */
type Genre = 'coup' | 'petit' | 'crit' | 'subi' | 'soin' | 'mot';
/** age : depuis le dernier coup ajouté ; ne : depuis la naissance ; aff : valeur affichée, qui court après val ; pouls : sursaut à chaque ajout */
interface Num { on: boolean; genre: Genre; cible: number; ecole: School; val: number; aff: number; mot: ImageBitmap | null; x: number; y: number; z: number; dx: number; dy: number; age: number; ne: number; vie: number; k: number; pouls: number }
/** temps pendant lequel un nouveau coup grossit le nombre déjà affiché, puis durée de vie sans ajout (s) */
const REUNIT: Record<Genre, number> = { coup: 0.42, petit: 1.15, crit: 0.2, subi: 0.3, soin: 0.8, mot: 0 }, VIE: Record<Genre, number> = { coup: 0.95, petit: 1.3, crit: 1.25, subi: 1, soin: 1.1, mot: 1.25 };
const estMal = (id?: string) => !!id && (id in registry.data.statuses || id in registry.statuses);
/** compteur de coups : la série tombe après ce délai sans toucher, et ne se montre qu'à partir de quelques coups */
const SERIE = 2.6, SERIE_MIN = 5;
interface Danger { on: boolean; zid: number; src: number; x: number; y: number; z: number; shape: Shape; yaw: number; kind: TelegraphKind; t0: number; delay: number; follow: number }
interface Plaque { trace: number; a: number; vue: boolean; quand: number; marque: string | null }

export function creeCombat(reg: Reglages) {
  const { c, g, taille } = toile('hud-combat');
  const nums: Num[] = Array.from({ length: 56 }, () => ({ on: false, genre: 'coup', cible: 0, ecole: 'physique', val: 0, aff: 0, mot: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, age: 0, ne: 0, vie: 1, k: 1, pouls: 0 }));
  const dangers: Danger[] = Array.from({ length: 24 }, () => ({ on: false, zid: 0, src: 0, x: 0, y: 0, z: 0, shape: { k: 'cercle', r: 1 }, yaw: 0, kind: 'esquive', t0: 0, delay: 1, follow: 0 }));
  const plaques = new Map<number, Plaque>();
  let horloge = 0, tour = 0, portee = 42, impact = 0, impactGenre: 'coup' | 'crit' | 'mort' = 'coup', moyenne = 0, viseur = 0, garde: { x: number; y: number }[] = Array.from({ length: 12 }, () => ({ x: 0, y: 0 })), posees = 0, purge = 0;

  const serie = { n: 0, total: 0, reste: 0, pouls: 0, a: 0 }, brise = { t: 9, x: 0, y: 0, z: 0, grand: false };

  // ───────────── Chiffres
  const style = (n: { genre: Genre; ecole: School }) => n.genre === 'subi' ? chiffres('subi', { taille: 1.7, couleur: '#ff9d86', bas: '#e0382a', police: TITRES, graisse: 760, contour: '#2a0504' })
    : n.genre === 'soin' ? chiffres('soin', { taille: 1.35, couleur: '#d8f5a6', bas: '#7dbb42', police: TITRES, graisse: 720, contour: '#0f1c06' })
    : n.genre === 'crit' ? chiffres('crit-' + n.ecole, { taille: 3, couleur: '#fffbe8', bas: n.ecole === 'physique' ? '#ffb02e' : ECOLE[n.ecole], police: TITRES, graisse: 860, contour: '#1c0d04', e: 0.15 })
    : n.genre === 'petit' ? chiffres('petit-' + n.ecole, { taille: 1.25, couleur: mele(LISIBLE[n.ecole], '#ffffff', 0.35), bas: LISIBLE[n.ecole], police: TITRES, graisse: 680 })
    : chiffres('coup-' + n.ecole, { taille: 1.75, couleur: '#fffaf0', bas: LISIBLE[n.ecole], police: TITRES, graisse: 720 });
  let cote = 1;
  function libre(): Num { let v = nums[0]; for (const n of nums) { if (!n.on) return n; if (n.age / n.vie > v.age / v.vie) v = n; } return v; }
  function lance(genre: Genre, a: Actor | undefined, p: { x: number; y: number; z: number }, val: number, ecole: School, mot: ImageBitmap | null = null) {
    const id = a?.id ?? 0;
    for (const n of nums) if (n.on && n.cible === id && n.genre === genre) {
      if (mot) { if (n.mot === mot && n.age < 0.7) { n.age = min(n.age, 0.2); return; } }
      else if (n.ecole === ecole && n.age < REUNIT[genre] && n.ne < 3.5) { n.val += val; n.age = 0; n.pouls = 1; return; }          // rafales, zones et saignements : un seul total qui grimpe
    }
    const n = libre(); cote = -cote;
    n.on = true; n.genre = genre; n.cible = id; n.ecole = ecole; n.val = n.aff = val; n.mot = mot; n.x = p.x; n.y = p.y; n.z = p.z; n.age = n.ne = n.pouls = 0; n.k = 1;
    n.dx = mot ? 0 : cote * (genre === 'petit' ? 2.6 : 1.5 + (horloge * 7.3 % 1) * 1.3); n.dy = genre === 'subi' ? -0.9 : genre === 'petit' ? 0.1 : 1; n.vie = VIE[genre];
    if (mot) { let k = 0; for (const x of nums) if (x !== n && x.on && x.mot && x.cible === id && x.ne < 0.8) k++; n.dy += k * 0.6; }                          // deux mots de suite s'empilent
    else if (genre === 'coup' || genre === 'crit') { const v = genre === 'crit' ? val / 1.6 : val; moyenne = moyenne ? moyenne + (v - moyenne) * 0.08 : v; n.k = borne(1 + 0.24 * Math.log2(v / moyenne), 0.86, 1.4); }   // un gros coup se voit à sa taille
  }
  /** mots de combat : couleur haute, couleur basse, taille. Tous peints d'avance par prechauffe(). */
  const MOTS = { 'Bloqué': ['#eef2f4', '#a9b8c2', 1.2], 'Absorbé': ['#eef2f4', '#a9b8c2', 1.2], 'Insensible': ['#dfe6ea', '#93a3ad', 1.2], 'Esquivé': ['#ece0c4', '#bfb196', 1.15], 'Paré !': ['#fff1c4', '#e0a53a', 1.7], 'Esquive parfaite !': ['#fff6da', '#8fd0ea', 1.6] } as const;
  const mot = (t: keyof typeof MOTS) => { const [couleur, bas, taille] = MOTS[t]; return texte(t, { taille, couleur, bas, police: TITRES, graisse: 780 }); };

  function evenement(e: SimEvent, sim: SimApi) {
    const me = sim.player.id;
    if (e.t === 'degats') {
      const a = sim.actors.get(e.dst), src = sim.actors.get(e.src), tete = a ? { x: a.pos.x, y: a.pos.y + a.height * (e.dst === me ? 0.95 : 0.62), z: a.pos.z } : e.pos;
      if (e.dst === me) { if (!reg.chiffres) return; if (e.amount >= 1) lance('subi', a, tete, e.amount, 'physique'); else if (e.blocked || e.absorbed) lance('mot', a, tete, 0, 'physique', mot(e.blocked ? 'Bloqué' : 'Absorbé')); }
      else if (e.src === me || src?.ownerId === me) {
        const petit = e.src !== me || estMal(e.ability);
        if (!petit) { impact = 0.16; impactGenre = e.crit ? 'crit' : 'coup'; if (serie.reste <= 0) serie.n = serie.total = 0; serie.n++; serie.reste = SERIE; serie.pouls = 1; }
        if (serie.reste > 0) serie.total += e.amount;
        if (reg.chiffres && e.amount >= 1) lance(petit ? 'petit' : e.crit ? 'crit' : 'coup', a, tete, e.amount, e.school);
      }
    } else if (e.t === 'soin') { const a = sim.actors.get(e.dst); if (reg.chiffres && a && (e.dst === me || e.src === me) && e.amount >= 1) lance('soin', a, { x: a.pos.x, y: a.pos.y + a.height, z: a.pos.z }, e.amount, 'nature'); }
    else if (e.t === 'evite') {
      const a = sim.actors.get(e.dst); if (!a) return;
      const p = { x: a.pos.x, y: a.pos.y + a.height + 0.3, z: a.pos.z };
      if (e.how === 'immunise') lance('mot', a, p, 0, 'physique', mot('Insensible'));
      else if (e.dst === me && (e.perfect || !nums.some((n) => n.on && n.mot && n.cible === me && n.ne < 0.6))) lance('mot', a, p, 0, 'physique', mot(e.how === 'parade' ? 'Paré !' : e.perfect ? 'Esquive parfaite !' : 'Esquivé'));
    } else if (e.t === 'rompu') { const a = sim.actors.get(e.id); if (a && e.id !== me) { brise.t = 0; brise.x = a.pos.x; brise.y = a.pos.y + a.height * 0.6; brise.z = a.pos.z; brise.grand = a.rank === 'boss'; } }
    else if (e.t === 'mort') { if (e.killer === me && e.id !== me) { impact = 0.3; impactGenre = 'mort'; } }
    else if (e.t === 'telegraphe') {
      if (e.kind === 'allie' || !sim.actors.has(e.src) || !sim.hostile(sim.player, sim.actors.get(e.src)!)) return;
      const d = dangers.find((x) => !x.on) ?? dangers[0];
      d.on = true; d.zid = e.zid; d.src = e.src; d.x = e.pos.x; d.y = e.pos.y; d.z = e.pos.z; d.shape = e.shape; d.yaw = e.yaw; d.kind = e.kind; d.t0 = sim.time; d.delay = max(0.1, e.delay); d.follow = e.follow ?? 0;
    } else if (e.t === 'zone_fin') { for (const d of dangers) if (d.zid === e.zid) d.on = false; }
    else if (e.t === 'espace') { for (const n of nums) n.on = false; for (const d of dangers) d.on = false; plaques.clear(); serie.reste = serie.a = 0; brise.t = 9; }
  }

  function dessineNums(dt: number) {
    for (const n of nums) {
      if (!n.on) continue;
      n.age += dt; n.ne += dt; n.pouls = max(0, n.pouls - dt * 7); n.aff = n.val - n.aff < 1.5 ? n.val : n.aff + (n.val - n.aff) * min(1, dt * 16);
      if (n.age >= n.vie) { n.on = false; continue; }
      if (!projette(n.x, n.y, n.z) || !visible(80)) continue;
      const u = ecran.u, t = n.age / n.vie, crit = n.genre === 'crit', e = borne(n.ne / (crit ? 0.11 : 0.13)), f = borne((n.ne - 0.11) / 0.14), rebond = crit ? 1 + 1.25 * (1 - sort2(e)) - 0.13 * Math.sin(f * PI) : n.genre === 'mot' ? 0.6 + 0.4 * sort2(e) + 0.14 * Math.sin(e * PI) : 1 + 0.4 * (1 - e);
      const loin = borne(12 / proj.d, 0.82, 1), k = n.k * rebond * loin * (1 + 0.2 * n.pouls) * (t > 0.7 ? 1 - (t - 0.7) * 0.5 : 1), va = sort2(borne(n.ne / 0.8)), x = proj.x + n.dx * u * 2.1 * va, y = proj.y - n.dy * u * (n.genre === 'mot' ? 3 : 1.7) * va - (n.genre === 'mot' ? u * 0.6 : 0);   // monte peu : la plaque et ses statuts restent lisibles
      g.globalAlpha = t < 0.68 ? 1 : borne((1 - t) / 0.32);
      if (n.mot) { colle(g, n.mot, x, y, k); continue; }
      const p = style(n); compose(n.aff, n.genre === 'soin' ? 1 : n.genre === 'subi' ? -1 : 0);
      if (!crit) { ecrit(g, p, x, y, k); continue; }
      const a = n.dx > 0 ? 0.06 : -0.06, C = Math.cos(a), N = Math.sin(a), l = k * (0.9 + largeur(p) / (u * 9)), fl = n.ne / 0.22;
      g.setTransform(C, N, -N, C, x, y); colle(g, eclat(), 0, 0, l);
      if (fl < 1) { g.globalAlpha = 1 - fl * fl; colle(g, gerbe(n.ecole), 0, 0, l * (0.55 + 0.75 * sort2(fl))); g.globalAlpha = 1; }          // gerbe de métal au moment du choc
      ecrit(g, p, 0, 0, k); g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.globalAlpha = 1;
  }
  /** pointes claires qui jaillissent derrière un critique */
  const gerbe = (ecole: School) => memo('gerbe-' + ecole, 11, 6.4, (q, l, h) => { q.translate(l / 2, h / 2); q.scale(1, h / l); const c = ecole === 'physique' ? '#ffc44d' : ECOLE[ecole]; for (let i = 0; i < 15; i++) { const a = (i / 15) * PI * 2 + Math.sin(i * 9) * 0.16, r = l * (i % 2 ? 0.34 : 0.48), w = 0.075, d = q.createLinearGradient(0, 0, Math.cos(a) * r, Math.sin(a) * r); d.addColorStop(0.2, '#fffbe6'); d.addColorStop(0.55, c); d.addColorStop(1, mele(c, '#2a1206', 0.5)); q.fillStyle = d; q.beginPath(); q.moveTo(Math.cos(a - w) * l * 0.12, Math.sin(a - w) * l * 0.12); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); q.lineTo(Math.cos(a + w) * l * 0.12, Math.sin(a + w) * l * 0.12); q.fill(); } });
  /** éclaboussure d'encre derrière un coup critique */
  const eclat = () => memo('eclat', 7, 4.4, (q, l, h) => { q.translate(l / 2, h / 2); q.fillStyle = 'rgba(26,12,4,.5)'; q.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * PI * 2, r = i % 2 ? 0.6 + 0.12 * Math.sin(i * 5) : 0.86 + 0.13 * Math.sin(i * 3.7); q.lineTo(Math.cos(a) * r * l * 0.49, Math.sin(a) * r * h * 0.47); } q.fill(); });

  // ───────────── Rupture : la garde vole en éclats
  const fissures = () => memo('fissures', 20, 20, (q, l) => {
    q.translate(l / 2, l / 2); q.lineJoin = 'miter'; const u = ecran.u;
    for (const [w, c] of [[0.62, 'rgba(30,14,4,.85)'], [0.36, '#e8952c'], [0.15, '#fff6d6']] as const) for (let i = 0; i < 11; i++) {
      let a = (i / 11) * PI * 2 + Math.sin(i * 5.3) * 0.2, x = Math.cos(a) * u * 0.7, y = Math.sin(a) * u * 0.7; const n = 4 + (i % 3), pas = (l * (0.36 + 0.12 * Math.sin(i * 2.7))) / n;
      for (let j = 0; j < n; j++) { const b = a + (j % 2 ? 0.34 : -0.34) * (1 + 0.5 * Math.sin(i * 3 + j * 7)), X = x + Math.cos(b) * pas, Y = y + Math.sin(b) * pas; q.strokeStyle = c; q.lineWidth = u * w * (1 - j / n); q.beginPath(); q.moveTo(x, y); q.lineTo(X, Y); if (j === 1) { q.moveTo(X, Y); q.lineTo(X + Math.cos(a + 0.9) * pas * 0.7, Y + Math.sin(a + 0.9) * pas * 0.7); } q.stroke(); x = X; y = Y; }
    }
  });
  const enseigne = () => texte('Rupture', { taille: 4.6, couleur: '#fffbe6', bas: '#ff9a24', police: TITRES, graisse: 880, contour: '#2a1002', e: 0.12 }), sousEnseigne = () => texte('Garde brisée : tous vos coups portent', { taille: 1.35, couleur: '#ffe3a4' });
  const DEBRIS = 20;
  function rupture(dt: number) {
    const t = (brise.t += dt), grand = brise.grand, duree = grand ? 1.9 : 1.3; if (t > duree) return;
    if (!projette(brise.x, brise.y, brise.z)) return;
    const u = ecran.u, L = ecran.L * ecran.dpr, H = ecran.H * ecran.dpr, x = borne(proj.x, L * 0.25, L * 0.75), y = borne(proj.y, H * 0.32, H * 0.62), T = grand ? 1 : 0.68, sortie = borne((duree - t) / 0.35);
    const o = t / 0.5; if (o < 1) for (const [w, c] of [[1.5, 'rgba(255,176,60,.5)'], [0.4, '#fff3cc']] as const) { g.globalAlpha = (1 - o) * (1 - o); g.strokeStyle = c; g.lineWidth = u * w * T * (1.4 - o); g.beginPath(); g.arc(x, y, u * 17 * T * sort2(o), 0, 7); g.stroke(); }
    const f = t / 0.75; if (f < 1) { g.globalAlpha = f < 0.4 ? 1 : (1 - f) / 0.6; colle(g, fissures(), x, y, T * (0.4 + 0.75 * sort2(borne(t / 0.12)) + f * 0.08)); }
    const e = t / 0.95; if (e < 1) {                                          // éclats de laiton : chute libre, sans rien mémoriser
      g.globalAlpha = borne((1 - e) * 2.2);
      for (let i = 0; i < DEBRIS; i++) { const a = i * 2.399, v = u * (11 + 9 * Math.sin(i * 4.1)) * T, X = x + Math.cos(a) * v * sort2(e), Y = y + Math.sin(a) * v * 0.75 * sort2(e) + u * 9 * e * e, s = u * (0.45 + 0.35 * Math.sin(i * 7.7)) * T, w = i + t * (7 + (i % 5) * 2); g.fillStyle = i % 3 ? '#e2a23c' : '#fff0c0'; g.beginPath(); g.moveTo(X + Math.cos(w) * s * 1.5, Y + Math.sin(w) * s * 1.5); g.lineTo(X + Math.cos(w + 2.2) * s, Y + Math.sin(w + 2.2) * s * 0.7); g.lineTo(X + Math.cos(w + 4) * s, Y + Math.sin(w + 4) * s); g.fill(); }
    }
    const m = borne(t / 0.13), choc = t < 0.34 ? (1 - t / 0.34) * u * 0.35 : 0, k = T * (1 + 1.7 * (1 - sort2(m)) - 0.08 * Math.sin(borne((t - 0.13) / 0.2) * PI)), Y = y - u * (grand ? 7.6 : 5.2) - (1 - sortie) * u * 1.5;
    g.globalAlpha = min(m * 1.5, sortie); colle(g, enseigne(), x + Math.sin(t * 91) * choc, Y + Math.cos(t * 77) * choc, k);
    if (grand && t > 0.2) { g.globalAlpha = min(borne((t - 0.2) / 0.15), sortie); colle(g, sousEnseigne(), x, Y + u * 3.1); }
    g.globalAlpha = 1;
  }

  // ───────────── Série de coups, au bord droit : entre le suivi et le butin, jamais sur le combat
  const ombre = () => memo('ombre-serie', 13.7, 5.8, (q, l, h) => { const d = q.createLinearGradient(0, 0, l, 0); d.addColorStop(0, 'rgba(17,12,8,0)'); d.addColorStop(0.35, 'rgba(17,12,8,.62)'); d.addColorStop(1, 'rgba(17,12,8,.72)'); q.fillStyle = d; q.fillRect(0, 0, l, h); q.globalCompositeOperation = 'destination-in'; const v = q.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.22, '#000'); v.addColorStop(0.78, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = v; q.fillRect(0, 0, l, h); });
  const serieN = () => chiffres('serie', { taille: 2.7, couleur: '#fff6dc', bas: '#dba04a', police: TITRES, graisse: 800 }), serieT = () => chiffres('serie-t', { taille: 1.15, couleur: '#e6d6b0', graisse: 700 }), coups = () => texte('coups', { taille: 1.3, couleur: '#e9d4a2', police: TITRES, graisse: 640 });
  function compteur(dt: number) {
    const u = ecran.u; serie.reste -= dt; serie.pouls = max(0, serie.pouls - dt * 6);
    serie.a = borne(serie.a + (serie.reste > 0 && serie.n >= SERIE_MIN ? dt * 8 : -dt * 3)); if (serie.a <= 0) return;
    const x = ecran.L * ecran.dpr - u * 6.2, y = ecran.H * ecran.dpr * 0.58, p = serieN();
    g.globalAlpha = serie.a * 0.92; g.drawImage(ombre(), x - u * 7.5, y - u * 2.2); compose(serie.n); const w = largeur(p); ecrit(g, p, x - w / 2, y, 1 + 0.22 * serie.pouls);
    g.drawImage(coups(), x + u * 0.1, y - u * 0.65);
    const q = borne(serie.reste / SERIE); g.fillStyle = 'rgba(12,8,5,.7)'; g.fillRect(x - u * 3, y + u * 1.55, u * 6.4, u * 0.26); g.fillStyle = '#dba04a'; g.fillRect(x - u * 2.95, y + u * 1.6, u * 6.3 * q, u * 0.16);
    compose(serie.total); ecrit(g, serieT(), x + u * 0.2, y + u * 2.6);
    g.globalAlpha = 1;
  }

  // ───────────── Barres au-dessus des têtes
  const cadreBarre = (rang: Rank, L: number) => memo(`plaque-${rang}-${L}`, L + 0.5, 1.05, (q, l, h) => {
    const u = ecran.u, e = max(1, u * 0.085), b = u * 0.25, k = RANG[rang], y0 = b, y1 = h - b, pointe = rang === 'normal' ? 0 : b * 0.9;
    const forme = (m: number) => { q.beginPath(); q.moveTo(b - m, y0 - m); q.lineTo(l - b + m, y0 - m); q.lineTo(l - b + m + pointe * 0.9, h / 2); q.lineTo(l - b + m, y1 + m); q.lineTo(b - m, y1 + m); q.lineTo(b - m - pointe * 0.9, h / 2); q.closePath(); };
    forme(e * 1.6); q.fillStyle = 'rgba(10,7,5,.85)'; q.fill();
    if (rang !== 'normal') { forme(e * 0.9); const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, mele(k, '#ffffff', 0.35)); d.addColorStop(0.5, k); d.addColorStop(1, mele(k, '#1b1006', 0.55)); q.fillStyle = d; q.fill(); }
    q.fillStyle = '#121416'; q.fillRect(b, y0, l - b * 2, y1 - y0);
  });
  const peinture = (cle: string, k: string, L: number, H = 0.55) => memo(`fond-${cle}-${L}`, L, H, (q, l, h) => { const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, mele(k, '#ffe9c0', 0.38)); d.addColorStop(0.3, k); d.addColorStop(1, mele(k, '#140805', 0.5)); q.fillStyle = d; q.fillRect(0, 0, l, h); });
  const jauge = (im: ImageBitmap, x: number, y: number, k: number, part: number) => { const w = Math.round(im.width * borne(part)); if (w > 0) g.drawImage(im, 0, 0, w, im.height, x, y, w * k, im.height * k); };

  const pile = () => chiffres('pile', { taille: 1, couleur: '#fff6e2', police: TITRES, graisse: 760 });
  const niv = (i: number) => chiffres('niv' + i, { taille: 1.15, couleur: ['#a9a294', '#f2e8d0', '#ffcf7a', '#ff8a70'][i], police: TITRES, graisse: 700 });
  function plaque(a: Actor, sim: SimApi, dt: number, alpha: number, p: Plaque) {
    const x = a.prev.x + (a.pos.x - a.prev.x) * alpha, y = a.prev.y + (a.pos.y - a.prev.y) * alpha, z = a.prev.z + (a.pos.z - a.prev.z) * alpha;
    const u = ecran.u, cible = a.id === sim.lockId || a.id === sim.softTargetId, allie = a.faction === 'heros', combat = a.combatUntil > sim.time || a.hp < a.maxHp, noble = a.rank !== 'normal';
    if (!projette(x, y + a.height + 0.32, z)) { p.a = 0; return; }
    const d = proj.d, montre = visible(40) && d < portee && p.vue && (cible || (reg.barresMonstres !== 'aucune' && (combat || noble && d < 26 || (reg.barresMonstres === 'toutes' && d < 18))));
    p.a = borne(p.a + (montre ? dt * 6 : -dt * 5)); p.trace = max(a.hp / a.maxHp, p.trace - dt * 0.55);
    if (p.a <= 0) return;
    const k = borne(13 / d, 0.68, 1) * (cible ? 1.08 : 1), L = a.rank === 'normal' ? 5 : a.rank === 'elite' ? 6 : 7, X = Math.round(proj.x), Y = Math.round(proj.y), w = L * u * k, hh = 0.55 * u * k;
    g.globalAlpha = p.a * (cible ? 1 : 0.9);
    const cadre = cadreBarre(a.rank, L); colle(g, cadre, X, Y, k);
    const x0 = X - w / 2, y0 = Y - hh / 2;
    jauge(peinture('trace', '#f2dfb2', L), x0, y0, k, p.trace);
    jauge(allie ? peinture('allie', '#6fa83c', L) : cible ? peinture('cible', '#d8402c', L) : peinture('ennemi', '#a8322a', L), x0, y0, k, a.hp / a.maxHp);
    if (a.shield > 0) jauge(peinture('garde', '#c9d6de', L, 0.2), x0, y0, k, a.shield / a.maxHp);
    if (a.maxRupture > 0 && (a.rupture > 0 || a.rompuUntil > sim.time)) { const r = a.rompuUntil > sim.time; g.fillStyle = 'rgba(10,7,5,.85)'; g.fillRect(x0 - u * 0.06, y0 + hh + u * 0.1 * k, w + u * 0.12, 0.3 * u * k); jauge(peinture(r ? 'rompu' : 'rupture', r ? '#ffd46b' : '#e08a2a', L, 0.18), x0, y0 + hh + u * 0.16 * k, k, r ? (a.rompuUntil - sim.time) / 6 : a.rupture / a.maxRupture); }
    let haut = Y - hh / 2 - u * 0.78 * k;
    if (cible || noble || (allie && d < 20)) { const n = texte(a.name, S_NOM(allie ? '#cfe6ac' : RANG[a.rank], noble ? 1.25 : 1.12)), kn = max(k, 0.9); colle(g, n, X, haut - (kn - k) * u * 0.5, kn); haut -= n.height * kn * 0.72; }
    if (noble && d < 30) { const t = 1.5, n = a.affixes.length; for (let i = 0; i < n; i++) colle(g, image('affixe/' + a.affixes[i], t), X + (i - (n - 1) / 2) * t * u * 1.12 * k, haut - u * 0.28 * k, k); }
    if (cible || noble) { const lv = a.level - sim.state.level, s = niv(lv > 3 ? 3 : lv > 0 ? 2 : lv < -4 ? 0 : 1); compose(a.level); ecrit(g, s, x0 - u * 1.25 * k, Y, max(k, 0.88)); }
    let bas = Y + hh / 2 + (a.maxRupture > 0 && a.rupture > 0 ? 0.55 : 0.2) * u * k;
    if (a.cast) {
      const q = borne((sim.time - a.cast.start) / (a.cast.end - a.cast.start)), coupe = a.cast.ability.tags?.includes('interruptible');
      g.fillStyle = 'rgba(10,7,5,.85)'; g.fillRect(x0 - u * 0.08, bas, w + u * 0.16, u * 0.42 * k);
      jauge(peinture(coupe ? 'coupe' : 'sort', coupe ? '#e0b040' : '#8fa0ab', L, 0.28), x0, bas + u * 0.07 * k, k, a.cast.channel ? 1 - q : q);
      bas += u * 0.95 * k; if (cible || noble) colle(g, texte(a.cast.ability.name, S_NOM(coupe ? '#ffdc8a' : '#dfe6ea')), X, bas, max(k, 0.9));
    } else if (d < 22 && a.statuses.length) {                                // maux posés par le héros : les quatre plus récents
      let n = 0; for (let i = a.statuses.length - 1; i >= 0 && n < 4; i--) { const s = a.statuses[i]; if (s.def.hidden || s.def.kind !== 'debuff' || s.def.id === 'rompu') continue; const t = 1.25, im = image(s.def.icon, t); if (!im) continue; const xi = x0 + (n + 0.5) * t * u * 1.1 * k, yi = bas + t * u * 0.55 * k; colle(g, im, xi, yi, k); if (s.stacks > 1 && k > 0.9) { compose(s.stacks); ecrit(g, pile(), xi + u * 0.42 * k, yi + u * 0.32 * k, k * 0.86); } n++; }
    }
  }
  function pnj(a: Actor, p: Plaque) {
    if (!projette(a.pos.x, a.pos.y + a.height + 0.35, a.pos.z) || proj.d > 48 || !visible(60)) return;
    const u = ecran.u, d = proj.d, npc = a.ai.npc as { title?: string } | undefined, k = borne(9 / d, 0.62, 1), kt = max(k, 0.9), proche = borne((13 - d) / 3); let y = proj.y;
    if (proche > 0) { g.globalAlpha = proche; if (npc?.title) { colle(g, texte(npc.title, S_NOM('#d8c9a6')), proj.x, y, kt); y -= u * 1.3 * kt; } colle(g, texte(a.name, { ...S_NOM('#f3dca4', 1.3), police: TITRES, graisse: 660 }), proj.x, y, kt); y -= u * 0.8 * kt; }
    if (p.marque) { g.globalAlpha = borne((48 - d) / 8); colle(g, image(p.marque, 2.4), proj.x, y - u * 1.2 * k - Math.sin(horloge * 2.4) * u * 0.14, k); }
  }
  const MARQUES = { principale: 'ui/exclamation', offre: 'ui/exclamation', rendre: 'ui/interrogation', parler: 'ui/interrogation', attente: 'ui/quete_active' } as const;
  const METIERS: Record<string, string> = { marchand: 'pnj/marchand', forge: 'pnj/forge', transmo: 'pnj/transmo', ecurie: 'pnj/ecurie', failles: 'pnj/failles' };

  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  function acteurs(sim: SimApi, dt: number, alpha: number) {
    let vues = 0, i = 0; tour++;
    const me = sim.player.pos;
    for (const a of sim.actors.values()) {
      i++;
      if (a.kind === 'joueur' || a.kind === 'echo' || a.dead || a.hp <= 0) continue;
      const dx = a.pos.x - me.x, dz = a.pos.z - me.z, d2 = dx * dx + dz * dz;
      if (d2 > 3000) continue;
      let p = plaques.get(a.id); if (!p) plaques.set(a.id, (p = { trace: a.hp / a.maxHp, a: 0, vue: false, quand: 0, marque: null }));
      if ((tour + i) % 16 === 0 || !p.quand) {
        p.quand = 1; A.x = me.x; A.y = me.y + 1.6; A.z = me.z; B.x = a.pos.x; B.y = a.pos.y + a.height * 0.85; B.z = a.pos.z; p.vue = d2 < 36 || sim.space.sight(A, B);
        if (a.kind === 'pnj' && (tour + i) % 64 < 16) { const m = npcMark(sim, a.defId); p.marque = m ? MARQUES[m] : METIERS[a.ai.npc?.role] ?? null; }
      }
      if (a.kind === 'pnj') { pnj(a, p); continue; }
      if (a.kind === 'boss' || registry.data.monsters[a.defId]?.inerte) continue;    // le boss a sa grande barre
      plaque(a, sim, dt, alpha, p); if (p.a > 0) vues++;
    }
    portee = vues > 18 ? max(16, portee - 1) : min(42, portee + 0.2);
    if (++purge > 600) { purge = 0; for (const id of plaques.keys()) if (!sim.actors.has(id)) plaques.delete(id); }
    g.globalAlpha = 1;
  }

  /** noms des objets au sol, décalés vers le haut quand ils se chevauchent */
  function butin(sim: SimApi) {
    const l = sim.drops; if (!l?.length) return;
    posees = 0;
    for (const d of l) {
      if (posees >= garde.length || !(d.item || d.quest)) continue;
      if (!projette(d.pos.x, d.pos.y + 0.75, d.pos.z) || proj.d > 16 || !visible(0)) continue;
      const r = d.item?.rarity ?? 'relique', n = texte(d.item?.name ?? d.quest!.name, S_NOM(TEXTE_RARETE[r], 1.15)), x = proj.x; let y = proj.y;
      for (let k = 0; k < posees; k++) if (Math.abs(garde[k].x - x) < n.width * 0.8 && Math.abs(garde[k].y - y) < ecran.u * 1.3) { y = garde[k].y - ecran.u * 1.35; k = -1; }
      garde[posees].x = x; garde[posees++].y = y;
      g.globalAlpha = borne((16 - proj.d) / 3) * 0.95;
      const im = etiquette(); g.drawImage(im, x - n.width * 0.56, y - ecran.u * 0.72, n.width * 1.12, ecran.u * 1.4); colle(g, n, x, y);
    }
    g.globalAlpha = 1;
  }
  const etiquette = () => memo('etiquette', 8, 1.4, (q, l, h) => { const d = q.createLinearGradient(0, 0, l, 0); d.addColorStop(0, 'rgba(17,12,8,0)'); d.addColorStop(0.16, 'rgba(17,12,8,.72)'); d.addColorStop(0.84, 'rgba(17,12,8,.72)'); d.addColorStop(1, 'rgba(17,12,8,0)'); q.fillStyle = d; q.fillRect(0, 0, l, h); });

  // ───────────── Verrou et réticule
  const griffes = () => memo('griffes', 7, 7, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u, r = l * 0.42; for (let i = 0; i < 3; i++) { q.rotate((PI * 2) / 3); for (const [w, k] of [[0.34, '#120b06'], [0.17, '#edc877']] as const) { q.strokeStyle = q.fillStyle = k; q.lineWidth = u * w; q.lineCap = 'butt'; q.beginPath(); q.arc(0, 0, r, -0.42, 0.42); q.stroke(); q.beginPath(); const e = w === 0.34 ? u * 0.09 : 0; q.moveTo(r - u * 0.75 - e * 1.6, 0); q.lineTo(r + u * 0.05, -u * 0.28 - e); q.lineTo(r + u * 0.05, u * 0.28 + e); q.fill(); } } });
  const reticule = (vif: boolean) => memo(vif ? 'ret1' : 'ret0', 2.6, 2.6, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u; for (const [w, k] of [[0.26, 'rgba(12,8,5,.75)'], [0.12, vif ? '#ffb27a' : '#f4e9cf']] as const) { q.strokeStyle = q.fillStyle = k; q.lineWidth = u * w; for (let i = 0; i < 4; i++) { q.rotate(PI / 2); q.beginPath(); q.moveTo(u * 0.55 - (w - 0.12) * u * 0.4, 0); q.lineTo(u * 0.95 + (w - 0.12) * u * 0.4, 0); q.stroke(); } q.save(); q.rotate(PI / 4); const t = u * (w === 0.26 ? 0.24 : 0.14); q.fillRect(-t / 2, -t / 2, t, t); q.restore(); } });
  const touche = (genre: typeof impactGenre) => memo('imp-' + genre, 3.6, 3.6, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u, a = genre === 'coup' ? 0.72 : 0.62, b = genre === 'coup' ? 1.2 : 1.5; q.rotate(PI / 4); for (const [w, k] of [[0.3, 'rgba(12,8,5,.8)'], [0.15, genre === 'mort' ? '#ff5a3c' : genre === 'crit' ? '#ffc23e' : '#fff6e2']] as const) { q.strokeStyle = k; q.lineWidth = u * w; for (let i = 0; i < 4; i++) { q.rotate(PI / 2); q.beginPath(); q.moveTo(u * a, 0); q.lineTo(u * b, 0); q.stroke(); } } });
  function mire(sim: SimApi, dt: number, alpha: number) {
    const p = sim.player, cx = (ecran.L * ecran.dpr) / 2, cy = (ecran.H * ecran.dpr) / 2, u = ecran.u, v = sim.lockId ? sim.actors.get(sim.lockId) : undefined;
    impact = max(0, impact - dt);
    let X = cx, Y = cy;
    if (v && !v.dead) {
      const y = v.prev.y + (v.pos.y - v.prev.y) * alpha + v.height * 0.55;
      if (projette(v.prev.x + (v.pos.x - v.prev.x) * alpha, y, v.prev.z + (v.pos.z - v.prev.z) * alpha)) { viseur += dt * 0.7; const k = borne((proj.echelle * max(v.radius * 2.2, v.height * 0.62)) / (u * 6), 0.42, 1.5); X = proj.x; Y = proj.y; g.globalAlpha = 0.92; g.setTransform(Math.cos(viseur) * k, Math.sin(viseur) * k, -Math.sin(viseur) * k, Math.cos(viseur) * k, X, Y); colle(g, griffes(), 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); }
    } else if (reg.reticule && p.loco !== 'cheval' && p.loco !== 'dragon_vol' && !p.dead) { g.globalAlpha = sim.softTargetId ? 0.95 : 0.6; colle(g, reticule(!!sim.softTargetId), cx, cy, sim.softTargetId ? 0.92 : 1); }
    if (impact > 0) { g.globalAlpha = borne(impact / 0.08); colle(g, touche(impactGenre), X, Y, impactGenre === 'mort' ? 1.5 - impact : 1.25 - impact * 2); }
    if (p.anim.tag === 'charge' && sim.time - p.anim.at < p.anim.dur + 1.5 && p.busyUntil >= sim.time - 0.1 && p.anim.dur > 0) {   // coup lourd qui se charge
      const q = borne((sim.time - p.anim.at) / p.anim.dur); g.globalAlpha = 0.95; g.lineCap = 'butt';
      for (const [w, k] of [[0.42, 'rgba(12,8,5,.7)'], [0.2, q >= 1 ? '#fff0bf' : '#e0a53a']] as const) { g.strokeStyle = k; g.lineWidth = u * w; g.beginPath(); g.arc(cx, cy, u * 1.9, -PI / 2, -PI / 2 + (w === 0.42 ? 1 : q) * PI * 2); g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  // ───────────── Dangers hors champ : un croissant sur le bord, dont la forme dit la réponse attendue
  const GLYPHE: Record<string, (q: Ctx, u: number) => void> = {
    esquive: (q, u) => { q.beginPath(); q.moveTo(0, -u * 0.72); q.lineTo(u * 0.78, u * 0.6); q.lineTo(-u * 0.78, u * 0.6); q.closePath(); },
    parade: (q, u) => { q.beginPath(); q.moveTo(0, -u * 0.82); q.lineTo(u * 0.66, 0); q.lineTo(0, u * 0.82); q.lineTo(-u * 0.66, 0); q.closePath(); },
    refuge: (q, u) => { q.beginPath(); q.arc(0, 0, u * 0.66, 0, 7); q.closePath(); },
  };
  const alarme = (kind: TelegraphKind) => memo('alarme-' + kind, 3.4, 3.4, (q, l) => {
    const u = ecran.u * 1.3, k = TELEGRAPHE[kind]; q.translate(l / 2, l / 2); q.lineJoin = 'round';
    GLYPHE[kind](q, u); q.strokeStyle = 'rgba(12,7,4,.9)'; q.lineWidth = u * 0.34; q.stroke(); q.strokeStyle = mele(k, '#ffffff', 0.35); q.lineWidth = u * 0.14; q.stroke();
    const d = q.createLinearGradient(0, -u, 0, u); d.addColorStop(0, mele(k, '#ffffff', 0.25)); d.addColorStop(1, mele(k, '#1b0f06', 0.35)); q.fillStyle = d; q.fill();
    q.fillStyle = '#1b0f06';
    if (kind === 'esquive') { q.fillRect(-u * 0.09, -u * 0.26, u * 0.18, u * 0.46); q.fillRect(-u * 0.09, u * 0.3, u * 0.18, u * 0.16); } else if (kind === 'parade') { q.fillRect(-u * 0.06, -u * 0.42, u * 0.12, u * 0.8); q.fillRect(-u * 0.26, u * 0.1, u * 0.52, u * 0.12); } else { q.lineWidth = u * 0.13; q.strokeStyle = '#13262e'; q.beginPath(); q.arc(0, 0, u * 0.3, 0, 7); q.stroke(); }
  });
  function perils(sim: SimApi, regard: number) {
    const p = sim.player.pos, u = ecran.u, L = ecran.L * ecran.dpr, H = ecran.H * ecran.dpr;
    for (const d of dangers) {
      if (!d.on) continue;
      const q = (sim.time - d.t0) / d.delay; if (q >= 1.05 || q < 0) { d.on = false; continue; }
      const s = sim.actors.get(d.src);
      if (d.follow) { const f = sim.actors.get(d.follow); if (f) { d.x = f.pos.x; d.z = f.pos.z; } }
      if (bord(d.shape, p.x - d.x, p.z - d.z, d.yaw) > 4.5) continue;                       // ne menace pas le héros
      const large = d.shape.k === 'cercle' && Math.hypot(d.x - p.x, d.z - p.z) < 2, sx = large || d.shape.k === 'cone' || d.shape.k === 'ligne' ? s?.pos.x ?? d.x : d.x, sz = large || d.shape.k === 'cone' || d.shape.k === 'ligne' ? s?.pos.z ?? d.z : d.z;
      if (projette(sx, d.y + 1, sz) && visible(-u * 2)) continue;                            // déjà à l'écran
      const a = ecart(cap(sx - p.x, sz - p.z) - regard), rx = min(L * 0.32, H * 0.54), ry = min(H * 0.29, H / 2 - u * 14.5), x = L / 2 + Math.sin(a) * rx, y = H / 2 - Math.cos(a) * ry, urgent = q > 0.55 ? 0.82 + 0.18 * Math.sin(horloge * 26) : 1;
      const k = TELEGRAPHE[d.kind]; g.globalAlpha = borne(q * 8) * urgent;
      const dir = Math.atan2(Math.cos(a) * -ry, Math.sin(a) * rx);
      g.lineCap = 'butt';
      for (const [w, c2, t] of [[0.78, 'rgba(12,7,4,.78)', 1], [0.44, k, max(0.02, q)]] as const) { g.strokeStyle = c2; g.lineWidth = u * w; g.beginPath(); g.arc(x - Math.cos(dir) * u * 5.6, y - Math.sin(dir) * u * 5.6, u * 7.8, dir - 0.42 * t, dir + 0.42 * t); g.stroke(); }
      colle(g, alarme(d.kind), x, y, 0.92 + 0.2 * q);
    }
    g.globalAlpha = 1;
  }

  /** prépare les planches de chiffres pendant les temps morts, pour que le premier coup critique ne coûte rien */
  function prechauffe() {
    const l: (() => unknown)[] = [() => style({ genre: 'subi', ecole: 'physique' }), () => style({ genre: 'soin', ecole: 'nature' }), ...[0, 1, 2, 3].map((i) => () => niv(i)), ...(Object.keys(ECOLE) as School[]).flatMap((ecole) => [...(['coup', 'crit', 'petit'] as const).map((genre) => () => style({ genre, ecole })), () => gerbe(ecole)]), pile, fissures, eclat, ombre, enseigne, sousEnseigne, serieN, serieT, coups, ...(Object.keys(MOTS) as (keyof typeof MOTS)[]).map((t) => () => mot(t))];
    const suite = () => { l.shift()?.(); if (l.length) (window.requestIdleCallback ?? setTimeout)(suite); }; suite();
  }
  return { c, taille, evenement, prechauffe,
    image(sim: SimApi, dt: number, alpha: number, regard: number, silence: boolean) {
      horloge += dt;
      g.clearRect(0, 0, c.width, c.height);
      if (silence) return;
      acteurs(sim, dt, alpha); butin(sim); mire(sim, dt, alpha); perils(sim, regard); dessineNums(dt); rupture(dt); compteur(dt);
    } };
}

/** distance du point (relatif au centre) au bord de la forme ; négative à l'intérieur */
export function bord(s: Shape, dx: number, dz: number, yaw: number): number {
  const d = Math.hypot(dx, dz), f = dx * Math.sin(yaw) + dz * Math.cos(yaw), l = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  if (s.k === 'cercle') return d - s.r;
  if (s.k === 'anneau') return max(s.r - d, d - s.r2);
  if (s.k === 'ligne') return max(-f, f - s.len, l - s.w / 2);
  const ecart = Math.abs(Math.atan2(l, f)) - (s.angle * PI) / 360;
  return max(d - s.r, ecart > 0 ? Math.sin(min(ecart, PI / 2)) * d : -1);
}
