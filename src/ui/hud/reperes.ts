// Se repérer : boussole en haut, mini-carte ronde qui tourne avec la caméra, nom de la zone, heure et temps qu'il fait.
import type { SimApi } from '../../sim/api';
import { questMarkers, type QuestMarker } from '../../sim/quests';
import type { SimEvent, ZoneId } from '../../sim/types';
import type { DungeonData, Poi, WorldData } from '../../world/types';
import { WORLD_SIZE } from '../../world/types';
import { setIcon } from '../icons';
import { h } from '../widgets';
import carteUrl from './matieres/carte.webp';
import { colle, cree, ecran, image, matiere, memo, texte, TITRES, toile, type Ctx } from './calque';
import type { Reglages } from './index';

export const ZONE: Record<ZoneId, string> = { valdore: 'Valdoré', ambrelune: 'Bois d’Ambrelune', fangebrume: 'Marais de Fangebrume', cendrecarlate: 'Dunes de Cendrécarlate', givrefer: 'Cimes de Givrefer', obsidienne: 'Désolation d’Obsidienne', hautebrise: 'Hautebrise' };
const { PI, min, max, sin, cos } = Math;
/** cap de boussole (0 = nord, sens horaire) d'un déplacement ; x = est, z = sud */
export const cap = (dx: number, dz: number) => Math.atan2(dx, -dz);
/** écart ramené entre -π et π */
export const ecart = (a: number) => { a %= PI * 2; return a > PI ? a - PI * 2 : a < -PI ? a + PI * 2 : a; };

const T = 128, PX = 2, COTE = T * PX, MOITIE = WORLD_SIZE / 2;            // tuiles de 128 m, 2 pixels par mètre
/** teintes du sol, dans l'ordre des poids : prairie, automne, marais, désert, neige, volcan, roche, route */
const SOLS = [[104, 122, 62], [156, 104, 48], [84, 96, 66], [186, 148, 90], [198, 206, 210], [68, 58, 56], [126, 118, 104], [188, 166, 126]];
const EAU = [52, 92, 106], LAVE = [214, 92, 32];

/** peint une portion du monde (x0, z0 = coin nord-ouest) dans une image n × n ; pas = mètres par pixel */
function sol(w: WorldData, x0: number, z0: number, n: number, pas: number): ImageBitmap {
  const { splatA: A, splatB: B, n2, heights: H, n: nh, water: W, nw = 0 } = w, im = new ImageData(n, n), d = im.data, ks = (n2 - 1) / WORLD_SIZE, kh = (nh - 1) / WORLD_SIZE, kw = (nw - 1) / WORLD_SIZE, e = max(1, Math.round(pas * kh));
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) {
    const X = min(WORLD_SIZE, max(0, x0 + MOITIE + (i + 0.5) * pas)), Z = min(WORLD_SIZE, max(0, z0 + MOITIE + (j + 0.5) * pas));
    const s = (Math.round(Z * ks) * n2 + Math.round(X * ks)) * 4, hi = Math.round(X * kh), hj = Math.round(Z * kh), q = hj * nh + hi, y = H[q];
    let r = 0, v = 0, b = 0, t = 0;
    for (let k = 0; k < 4; k++) { const a = A[s + k], c = B[s + k], p = SOLS[k], u = SOLS[4 + k]; r += a * p[0] + c * u[0]; v += a * p[1] + c * u[1]; b += a * p[2] + c * u[2]; t += a + c; }
    const gx = H[hj * nh + min(nh - 1, hi + e)] - H[hj * nh + max(0, hi - e)], gz = H[min(nh - 1, hj + e) * nh + hi] - H[max(0, hj - e) * nh + hi];
    let f = min(1.45, max(0.45, 1 + (gx + gz) * 0.11 / e)) / (t || 1); if ((y / 12 | 0) !== (H[min(nh * nh - 1, q + nh)] / 12 | 0) || (y / 12 | 0) !== (H[min(nh * nh - 1, q + 1)] / 12 | 0)) f *= 0.84;     // ombre du nord-ouest, courbe tous les 12 m
    r *= f; v *= f; b *= f;
    const eau = W ? W[Math.round(Z * kw) * nw + Math.round(X * kw)] - y : -1;
    if (eau > 0.05) { const c = B[s + 1] > 90 ? LAVE : EAU, p = min(0.94, 0.62 + eau * 0.08); r += (c[0] - r) * p; v += (c[1] - v) * p; b += (c[2] - b) * p; }
    d[o] = r; d[o + 1] = v; d[o + 2] = b; d[o + 3] = 255;
  }
  return cree(n, n, (g) => g.putImageData(im, 0, 0));
}
function trace(g: Ctx, pts: readonly (readonly number[])[]) { g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); }
function tuile(w: WorldData, tx: number, tz: number): ImageBitmap {
  const x0 = tx * T - MOITIE, z0 = tz * T - MOITIE, fond = sol(w, x0, z0, 72, T / 72);
  return cree(COTE, COTE, (g) => {
    g.imageSmoothingQuality = 'high'; g.drawImage(fond, 0, 0, COTE, COTE);
    g.scale(PX, PX); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
    for (const passe of [0, 1]) for (const r of w.roads) { if (!r.pts.some((p) => p[0] > x0 - 60 && p[0] < x0 + T + 60 && p[1] > z0 - 60 && p[1] < z0 + T + 60)) continue; trace(g, r.pts); g.strokeStyle = passe ? '#cdb588' : 'rgba(44,30,18,.55)'; g.lineWidth = r.w + (passe ? 0 : 2.4); g.stroke(); }
    for (const p of w.scatter(tx, tz)) {
      const arbre = /Tree|Pine|arbre|sapin|palmier|champi_geant/i.test(p.asset), roc = !arbre && /Rock_M|rocher|basalte|menhir/i.test(p.asset); if (!arbre && !roc) continue;
      const R = (arbre ? 2.5 : 1.7) * p.s; g.fillStyle = 'rgba(20,18,10,.34)'; g.beginPath(); g.arc(p.x + 0.7, p.z + 0.9, R, 0, 7); g.fill();
      g.fillStyle = arbre ? (/Dead|calcin/i.test(p.asset) ? '#54493c' : /Twisted/i.test(p.asset) ? '#7c5526' : '#4c5c2c') : '#7d7668'; g.beginPath(); g.arc(p.x, p.z, R * 0.92, 0, 7); g.fill();
    }
    for (const c of w.collidersNear(x0 + T / 2, z0 + T / 2, 92)) if (c.k === 'b' && c.h > 1.5) {
      g.save(); g.translate(c.x, c.z); g.rotate(-c.yaw); const maison = min(c.hx, c.hz) > 1.4 && c.h > 3; g.fillStyle = 'rgba(16,10,6,.6)'; g.fillRect(-c.hx - 0.7, -c.hz - 0.7, c.hx * 2 + 1.4, c.hz * 2 + 1.4);
      g.fillStyle = maison ? '#9a5a3c' : '#6e6252'; g.fillRect(-c.hx, -c.hz, c.hx * 2, c.hz * 2); if (maison) { g.fillStyle = 'rgba(255,220,170,.22)'; if (c.hx > c.hz) g.fillRect(-c.hx, -c.hz, c.hx * 2, c.hz); else g.fillRect(-c.hx, -c.hz, c.hx, c.hz * 2); }
      g.restore();
    }
  });
}
/** plan d'un donjon : 5 pixels par cellule, dalles et murs */
function plan(d: DungeonData): ImageBitmap {
  const k = 5, C = ['', '#75684f', '#97835c', '#1a1613', '#5a4a3a'], lave = /forge|trone|carriere/.test(d.theme);
  return cree(d.w * k, d.h * k, (g) => {
    const v = (i: number, j: number) => (i < 0 || j < 0 || i >= d.w || j >= d.h ? 0 : d.grid[j * d.w + i]);
    g.fillStyle = '#d8c290'; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (v(i, j)) g.fillRect(i * k - 2, j * k - 2, k + 4, k + 4);
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) { const c = v(i, j); if (!c) continue; g.fillStyle = c === 4 ? (lave ? '#d65c20' : '#345c6a') : C[c]; g.fillRect(i * k, j * k, k, k); if (c < 3 && (i + j) % 2) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(i * k, j * k, k, k); } if (c === 2 && j % 2) { g.fillStyle = 'rgba(40,24,10,.35)'; g.fillRect(i * k, j * k, k, 1.5); } }
  });
}

const HEURE = (x: number) => { const m = Math.floor(((x % 24) + 24) % 24 * 12) * 5; return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
interface Repere { x: number; z: number; cle: string; r: number; suivi: boolean; bord: boolean; loin: number; nom: string }

export function creeReperes(reg: Reglages) {
  const bous = toile('hud-boussole', 34, 3.4), carte = toile('hud-carte', 14.5, 14.5), anneau = matiere(carteUrl);
  const zone = h('b'), heure = h('span'), temps = h('span.icone'), el = h('div.hud-carte-bloc', null, carte.c, h('div.hud-lieu', null, zone, h('div', null, temps, heure)));
  let monde: WorldData | null = null, base: ImageBitmap | null = null, donjon: DungeonData | null = null, plein: ImageBitmap | null = null, vu: HTMLCanvasElement | null = null, vuG: Ctx | null = null, vx = 1e9, vz = 0;
  const tuiles = new Map<number, ImageBitmap>(), attente: number[] = []; let oisif = false;
  let reps: Repere[] = [], tic = 9, rayon = 62, nomZone = '', nomHeure = '', sortie = false, du = 1;

  function prochaine() {                                                    // une tuile par temps mort du navigateur
    oisif = false; const k = attente.shift(); if (k === undefined || !monde) return;
    tuiles.set(k, tuile(monde, k % 100, Math.floor(k / 100))); if (tuiles.size > 42) tuiles.delete(tuiles.keys().next().value!);
    if (attente.length) demande();
  }
  const demande = () => { if (!oisif) { oisif = true; (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 30)))(prochaine, { timeout: 400 }); } };

  function releve(sim: SimApi) {                                            // quatre fois par seconde
    const p = sim.player.pos, l: Repere[] = [], suivi = sim.state.tracked;
    for (const m of questMarkers(sim) as QuestMarker[]) {
      const s = m.quest === suivi; if (m.kind === 'offre' && !m.main && Math.hypot(m.x - p.x, m.z - p.z) > 220) continue;
      l.push({ x: m.x, z: m.z, r: m.r, cle: m.kind === 'offre' ? 'ui/exclamation' : m.kind === 'rendre' ? 'ui/interrogation' : 'ui/objectif', suivi: s, bord: s || (m.kind === 'offre' && m.main), loin: s ? 1e9 : 400, nom: m.label });
    }
    const e = sim.evenement; if (e) l.push({ x: e.x, z: e.z, r: e.r, cle: 'ui/alerte', suivi: false, bord: true, loin: 900, nom: e.name });
    if (!sim.dungeon) for (const q of sim.world.pois as Poi[]) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 900 && q.kind !== 'coffre' && (sim.state.discovered.includes(q.id) || q.kind === 'village' || q.kind === 'capitale')) l.push({ x: q.x, z: q.z, r: 0, cle: 'poi/' + q.kind, suivi: false, bord: false, loin: 650, nom: q.name }); }
    else { const d = sim.dungeon!; if (d.exit && sortie) l.push({ x: d.exit.x, z: d.exit.z, r: 0, cle: 'poi/donjon', suivi: false, bord: true, loin: 400, nom: 'Sortie' }); for (const a of d.altars ?? []) if (vuEn(a.x, a.z)) l.push({ x: a.x, z: a.z, r: 0, cle: 'poi/autel', suivi: false, bord: false, loin: 0, nom: '' }); for (const c of d.chests) if (vuEn(c.x, c.z)) l.push({ x: c.x, z: c.z, r: 0, cle: 'poi/coffre', suivi: false, bord: false, loin: 0, nom: '' }); }
    reps = l.sort((a, b) => Number(a.suivi) - Number(b.suivi));
    const nz = sim.dungeon ? sim.dungeon.name : ZONE[sim.world.zoneAt(p.x, p.z)]; if (nz !== nomZone) zone.textContent = nomZone = nz;
    const hh = sim.dungeon ? (sim.tier ? `Palier ${sim.tier}` : sim.heroic ? 'Mode héroïque' : `Niveau ${sim.dungeon.level}`) : HEURE(sim.hour); if (hh !== nomHeure) heure.textContent = nomHeure = hh;
    const k = sim.weather.kind, nuit = sim.hour < 6 || sim.hour > 20.5; setIcon(temps, sim.dungeon ? 'poi/donjon' : 'meteo/' + (k === 'clair' && nuit ? 'nuit' : k));
  }
  const vuEn = (x: number, z: number) => vusCases.has(Math.floor(x / 8) * 4096 + Math.floor(z / 8));
  const vusCases = new Set<number>();
  function decouvre(d: DungeonData, x: number, z: number) {
    if (!vuG || !plein || Math.hypot(x - vx, z - vz) < 1.5) return;
    vx = x; vz = z;
    const k = 5 / d.cell, X = (x - d.ox) * k, Z = (z - d.oz) * k, R = 13 * k; vuG.save(); vuG.beginPath(); vuG.arc(X, Z, R, 0, 7);
    for (const s of d.rooms) if (Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz) { vuG.rect((s.x - s.hx - d.ox) * k - 3, (s.z - s.hz - d.oz) * k - 3, s.hx * 2 * k + 6, s.hz * 2 * k + 6); for (let a = s.x - s.hx; a <= s.x + s.hx; a += 4) for (let b = s.z - s.hz; b <= s.z + s.hz; b += 4) vusCases.add(Math.floor(a / 8) * 4096 + Math.floor(b / 8)); }
    vuG.clip(); vuG.drawImage(plein, 0, 0); vuG.restore();
    for (let a = -13; a <= 13; a += 4) for (let b = -13; b <= 13; b += 4) if (a * a + b * b < 180) vusCases.add(Math.floor((x + a) / 8) * 4096 + Math.floor((z + b) / 8));
  }

  const point = (k: string, t: number) => memo(`pt-${k}-${t}`, t, t, (q, l) => { q.fillStyle = 'rgba(12,7,4,.9)'; q.beginPath(); q.arc(l / 2, l / 2, l * 0.48, 0, 7); q.fill(); q.fillStyle = k; q.beginPath(); q.arc(l / 2, l / 2, l * 0.31, 0, 7); q.fill(); });
  const halo = () => memo('halo-carte', 14.5, 14.5, (q, l) => { const d = q.createRadialGradient(l / 2, l / 2, l * 0.27, l / 2, l / 2, l * 0.42); d.addColorStop(0, 'rgba(16,10,6,0)'); d.addColorStop(1, 'rgba(16,10,6,.62)'); q.fillStyle = d; q.beginPath(); q.arc(l / 2, l / 2, l * 0.42, 0, 7); q.fill(); });
  const fleche = () => memo('fleche-heros', 1.9, 1.9, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u; q.lineJoin = 'round'; q.beginPath(); q.moveTo(0, -u * 0.78); q.lineTo(u * 0.56, u * 0.62); q.lineTo(0, u * 0.3); q.lineTo(-u * 0.56, u * 0.62); q.closePath(); q.strokeStyle = '#1b0f06'; q.lineWidth = u * 0.3; q.stroke(); const d = q.createLinearGradient(-u * 0.5, 0, u * 0.5, 0); d.addColorStop(0, '#fff3cf'); d.addColorStop(0.5, '#f0cf85'); d.addColorStop(0.51, '#b8842f'); d.addColorStop(1, '#8f6322'); q.fillStyle = d; q.fill(); });
  const secteur = () => memo('regard', 9, 9, (q, l) => { const d = q.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); d.addColorStop(0, 'rgba(255,240,200,.42)'); d.addColorStop(1, 'rgba(255,240,200,0)'); q.fillStyle = d; q.beginPath(); q.moveTo(l / 2, l / 2); q.arc(l / 2, l / 2, l / 2, -PI / 2 - 0.62, -PI / 2 + 0.62); q.fill(); });

  function dessineCarte(sim: SimApi, x: number, z: number, cp: number, dt: number) {
    const g = carte.g, S = carte.c.width, m = S / 2, R = S * 0.408, but = sim.player.loco === 'dragon_vol' ? 330 : sim.player.loco === 'cheval' ? 105 : donjon ? 40 : 62;
    rayon += (but - rayon) * min(1, dt * 2.5); const k = R / rayon, C = cos(cp), N = sin(cp);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(m, m, R + 2, 0, 7); g.clip();
    g.fillStyle = donjon ? '#14100d' : '#37505a'; g.fillRect(0, 0, S, S);
    g.setTransform(C * k, -N * k, N * k, C * k, m - (C * x + N * z) * k, m - (-N * x + C * z) * k);
    if (donjon) { decouvre(donjon, x, z); if (vu) g.drawImage(vu, donjon.ox, donjon.oz, donjon.w * donjon.cell, donjon.h * donjon.cell); }
    else if (base) {
      const t0 = Math.floor((x - rayon + MOITIE) / T), t1 = Math.floor((x + rayon + MOITIE) / T), s0 = Math.floor((z - rayon + MOITIE) / T), s1 = Math.floor((z + rayon + MOITIE) / T);
      if (rayon > 150) g.drawImage(base, -MOITIE, -MOITIE, WORLD_SIZE, WORLD_SIZE);
      else for (let j = s0; j <= s1; j++) for (let i = t0; i <= t1; i++) {
        if (i < 0 || j < 0 || i >= 48 || j >= 48) continue;
        const cle = j * 100 + i, t = tuiles.get(cle), q = base.width / 48;
        if (t) { g.drawImage(t, i * T - MOITIE - 0.12, j * T - MOITIE - 0.12, T + 0.24, T + 0.24); } else { g.drawImage(base, i * q, j * q, q, q, i * T - MOITIE, j * T - MOITIE, T, T); if (!attente.includes(cle)) { attente.push(cle); demande(); } }
      }
    }
    for (const q of reps) if (q.r > 8) { g.beginPath(); g.arc(q.x, q.z, q.r, 0, 7); g.fillStyle = q.cle === 'ui/alerte' ? 'rgba(224,102,42,.22)' : 'rgba(237,200,119,.2)'; g.fill(); g.strokeStyle = q.cle === 'ui/alerte' ? 'rgba(240,120,60,.85)' : 'rgba(245,214,140,.8)'; g.lineWidth = 1.6 / k; g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    colle(g, halo(), m, m);
    for (const a of sim.actors.values()) {
      if (a.dead || a.kind === 'joueur' || a.kind === 'echo' || a.kind === 'pnj') continue;
      const dx = a.pos.x - x, dz = a.pos.z - z, X = (C * dx + N * dz) * k, Y = (-N * dx + C * dz) * k; if (X * X + Y * Y > R * R * 0.9) continue;
      if (donjon && !vuEn(a.pos.x, a.pos.z)) continue;
      const ami = a.faction === 'heros', eveil = a.combatUntil > sim.time;
      if (a.kind === 'boss' || a.rank !== 'normal') colle(g, image('rang/' + a.rank, 1.5), m + X, m + Y); else colle(g, point(ami ? '#9ccf5a' : a.faction === 'neutre' ? '#d8cba6' : eveil ? '#ff5638' : '#b8402f', eveil ? 0.72 : 0.6), m + X, m + Y);
    }
    for (const d of sim.drops ?? []) if (d.item && /rare|epique|legendaire|relique/.test(d.item.rarity)) { const dx = d.pos.x - x, dz = d.pos.z - z, X = (C * dx + N * dz) * k, Y = (-N * dx + C * dz) * k; if (X * X + Y * Y < R * R * 0.9) colle(g, image('ui/butin', 1.35), m + X, m + Y); }
    colle(g, secteur(), m, m);
    for (const q of reps) if (!q.bord) repere(g, q, x, z, C, N, k, m, R);
    g.restore();
    g.setTransform(cos(PI - sim.player.yaw - cp), sin(PI - sim.player.yaw - cp), -sin(PI - sim.player.yaw - cp), cos(PI - sim.player.yaw - cp), m, m); colle(g, fleche(), 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    if (anneau.naturalWidth) g.drawImage(anneau, 0, 0, S, S);
    for (const q of reps) if (q.bord) repere(g, q, x, z, C, N, k, m, R);
    const n = texte('N', { taille: 1.3, couleur: '#ffe7ae', bas: '#d29a3e', police: TITRES, graisse: 800 }); colle(g, n, m + sin(-cp) * S * 0.442, m - cos(cp) * S * 0.442);
  }
  function repere(g: Ctx, q: Repere, x: number, z: number, C: number, N: number, k: number, m: number, R: number) {
    const dx = q.x - x, dz = q.z - z; let X = (C * dx + N * dz) * k, Y = (-N * dx + C * dz) * k; const d = Math.hypot(X, Y), lim = R * 0.9;
    if (d > lim) { if (!q.bord) return; X *= lim / d; Y *= lim / d; } else if (q.r > 8 && d < q.r * k * 0.5) return;
    g.globalAlpha = d > lim && !q.suivi ? 0.8 : 1; colle(g, image(q.cle, q.cle.startsWith('poi') ? 1.75 : 1.65), m + X, m + Y, q.suivi ? 1.18 : 1); g.globalAlpha = 1;
  }

  // ───────────── Boussole
  const LETTRES = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const rail = () => memo('rail', 34, 3.4, (q, l) => {
    const u = ecran.u, y = u * 0.95, d = q.createLinearGradient(0, 0, l, 0); d.addColorStop(0, 'rgba(18,13,9,0)'); d.addColorStop(0.18, 'rgba(18,13,9,.62)'); d.addColorStop(0.82, 'rgba(18,13,9,.62)'); d.addColorStop(1, 'rgba(18,13,9,0)');
    q.fillStyle = d; q.fillRect(0, y - u * 0.75, l, u * 1.5);
    const f = q.createLinearGradient(0, 0, l, 0); f.addColorStop(0, 'rgba(201,150,63,0)'); f.addColorStop(0.2, 'rgba(201,150,63,.9)'); f.addColorStop(0.5, '#f3d58a'); f.addColorStop(0.8, 'rgba(201,150,63,.9)'); f.addColorStop(1, 'rgba(201,150,63,0)');
    q.fillStyle = f; const t = max(1, Math.round(u * 0.08)); q.fillRect(0, y - u * 0.75 - t, l, t); q.fillRect(0, y + u * 0.75, l, t);
  });
  const index = () => memo('index', 1, 0.8, (q, l, H) => { q.beginPath(); q.moveTo(l * 0.1, 0); q.lineTo(l * 0.9, 0); q.lineTo(l * 0.5, H * 0.95); q.closePath(); q.fillStyle = '#f3d58a'; q.strokeStyle = '#1b0f06'; q.lineWidth = ecran.u * 0.12; q.stroke(); q.fill(); });
  // le tour complet (graduations et lettres) est peint une fois ; à l'écran on n'en montre qu'une fenêtre, fondue aux bords
  const CHAMP = 1.28, PAR_RAD = (34 * 0.47) / CHAMP, TOUR = PI * 2 * PAR_RAD, VUE = CHAMP * PAR_RAD;
  const ruban = () => memo('ruban', TOUR + VUE * 2, 1.9, (q, l) => {
    const u = ecran.u, y = u * 0.95;
    for (let i = -48; i < 96; i++) {
      const x = (VUE + (i / 48) * TOUR) * u; if (x < -u * 2 || x > l + u * 2) continue;
      const k = ((i % 48) + 48) % 48;
      if (k % 6 === 0) { const p = k % 12 === 0; colle(q, texte(LETTRES[k / 6], { taille: p ? 1.3 : 1, couleur: k === 0 ? '#ffe2a0' : p ? '#f2e6ca' : '#cbbb98', police: TITRES, graisse: p ? 760 : 620 }), x, y); }
      else { const h2 = u * (k % 3 === 0 ? 0.35 : 0.2); q.fillStyle = k % 3 === 0 ? 'rgba(240,220,170,.85)' : 'rgba(225,205,160,.5)'; q.fillRect(x - u * 0.08, y - h2, u * 0.16, h2 * 2); }
    }
  });
  const fondu = () => memo('fondu', VUE * 2, 1.9, (q, l, H) => { const d = q.createLinearGradient(0, 0, l, 0); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(0.12, '#000'); d.addColorStop(0.88, '#000'); d.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = d; q.fillRect(0, 0, l, H); });
  let bx = 0, bz = 0, bc = 9;
  function dessineBoussole(x: number, z: number, cp: number) {
    if (x === bx && z === bz && cp === bc && tic) return;                    // rien n'a bougé
    bx = x; bz = z; bc = cp;
    const g = bous.g, L = bous.c.width, u = ecran.u, m = L / 2, y = u * 0.95, k = PAR_RAD * u, masque = fondu(), r = ruban();
    g.globalAlpha = 1; g.clearRect(0, 0, L, bous.c.height);
    g.drawImage(r, Math.round((((cp % (PI * 2)) + PI * 2) % (PI * 2)) * k), 0, masque.width, r.height, m - masque.width / 2, 0, masque.width, r.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(masque, m - masque.width / 2, 0, masque.width, bous.c.height); g.globalCompositeOperation = 'destination-over'; g.drawImage(rail(), 0, 0); g.globalCompositeOperation = 'source-over';
    for (const q of reps) {
      const dx = q.x - x, dz = q.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d > q.loin || !q.nom || (d < 6 && !q.suivi)) continue;
      let a = ecart(cap(dx, dz) - cp); if (Math.abs(a) > CHAMP) { if (!q.suivi) continue; a = a > 0 ? CHAMP * 0.985 : -CHAMP * 0.985; }
      g.globalAlpha = q.suivi ? 1 : min(1, (1 - Math.abs(a) / CHAMP) * 4.5) * min(1, max(0.45, 1.25 - d / q.loin)); colle(g, image(q.cle, 2), m + a * k, y, q.suivi ? 1 : 0.86);
      if (q.suivi) colle(g, texte(d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 5) * 5} m`, { taille: 1, couleur: '#ffe2a0' }), m + a * k, y + u * 1.6);
    }
    g.globalAlpha = 1; colle(g, index(), m, u * 0.18);
  }

  return { el, boussole: bous.c, taille() { bous.taille(); carte.taille(); bc = 9; },
    prepare(w: WorldData) { monde = w; base ??= cree(1024, 1024, (g) => { g.drawImage(sol(w, -MOITIE, -MOITIE, 1024, WORLD_SIZE / 1024), 0, 0); g.setTransform(1024 / WORLD_SIZE, 0, 0, 1024 / WORLD_SIZE, 512, 512); g.lineJoin = 'round'; for (const r of w.roads) { trace(g, r.pts); g.strokeStyle = 'rgba(206,182,136,.9)'; g.lineWidth = max(9, r.w); g.stroke(); } }); },
    lieu(d: DungeonData | null) { donjon = d; plein = d ? plan(d) : null; vu = plein && Object.assign(document.createElement('canvas'), { width: plein.width, height: plein.height }); vuG = vu?.getContext('2d') ?? null; vx = 1e9; vusCases.clear(); sortie = false; tic = 9; },
    evenement(e: SimEvent) { if (e.t === 'quete' || e.t === 'lieu') tic = 9; else if (e.t === 'boss_fin' && e.win) sortie = true; },
    image(sim: SimApi, x: number, z: number, cp: number, dt: number) {
      if ((tic += dt) > 0.25) { tic = 0; releve(sim); }
      if (dt && (du += dt) < 1 / 75) return;                                       // au-delà de 75 images par seconde, une image sur deux suffit
      if (reg.boussole) dessineBoussole(x, z, cp);
      if (reg.miniCarte) dessineCarte(sim, x, z, cp, du);
      du = 0;
    } };
}
