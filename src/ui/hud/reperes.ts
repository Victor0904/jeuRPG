// Se repérer : boussole en haut, mini-carte ronde qui tourne avec la caméra, nom de la zone, heure et temps qu'il fait.
import type { SimApi } from '../../sim/api';
import { questMarkers, type QuestMarker } from '../../sim/quests';
import type { SimEvent, ZoneId } from '../../sim/types';
import type { DungeonData, Poi } from '../../world/types';
import { WORLD_SIZE } from '../../world/types';
import { setIcon } from '../icons';
import { h } from '../widgets';
import carteUrl from './matieres/carte.webp';
import { colle, cree, ecran, image, matiere, memo, texte, TITRES, toile, type Ctx } from './calque';
import { MOITIE, T } from './tuiles';
import type { Reglages } from './index';

export const ZONE: Record<ZoneId, string> = { valdore: 'Valdoré', ambrelune: 'Bois d’Ambrelune', fangebrume: 'Marais de Fangebrume', cendrecarlate: 'Dunes de Cendrécarlate', givrefer: 'Cimes de Givrefer', obsidienne: 'Désolation d’Obsidienne', hautebrise: 'Hautebrise' };
const { PI, min, max, sin, cos } = Math;
/** cap de boussole (0 = nord, sens horaire) d'un déplacement ; x = est, z = sud */
export const cap = (dx: number, dz: number) => Math.atan2(dx, -dz);
/** écart ramené entre -π et π */
export const ecart = (a: number) => { a %= PI * 2; return a > PI ? a - PI * 2 : a < -PI ? a + PI * 2 : a; };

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
/** fixe : toujours sur la boussole, collé au bord s'il est derrière, avec sa distance */
interface Repere { x: number; z: number; cle: string; r: number; suivi: boolean; bord: boolean; loin: number; nom: string; fixe?: boolean }

export function creeReperes(reg: Reglages) {
  const bous = toile('hud-boussole', 34, 3.4), carte = toile('hud-carte', 14.5, 14.5), anneau = matiere(carteUrl);
  const zone = h('b'), heure = h('span'), temps = h('span.icone'), el = h('div.hud-carte-bloc', null, carte.c, h('div.hud-lieu', null, zone, h('div', null, temps, heure)));
  let peintre: Worker | null = null, base: ImageBitmap | null = null, donjon: DungeonData | null = null, plein: ImageBitmap | null = null, vu: HTMLCanvasElement | null = null, vuG: Ctx | null = null, vx = 1e9, vz = 0;
  const tuiles = new Map<number, ImageBitmap>(), attendues = new Set<number>();
  let reps: Repere[] = [], tic = 9, rayon = 62, nomZone = '', nomHeure = '', sortie = false, du = 1;

  function releve(sim: SimApi) {                                            // quatre fois par seconde
    const p = sim.player.pos, l: Repere[] = [], suivi = sim.state.tracked;
    for (const m of questMarkers(sim) as QuestMarker[]) {
      const s = m.quest === suivi, suite = !suivi && m.kind === 'offre' && m.main; if (m.kind === 'offre' && !m.main && Math.hypot(m.x - p.x, m.z - p.z) > 220) continue;
      l.push({ x: m.x, z: m.z, r: m.r, cle: m.kind === 'offre' ? 'ui/exclamation' : m.kind === 'rendre' ? 'ui/interrogation' : 'ui/objectif', suivi: s, fixe: s || suite, bord: s || (m.kind === 'offre' && m.main), loin: s || suite ? 1e9 : 400, nom: m.label });
    }
    const e = sim.evenement; if (e) l.push({ x: e.x, z: e.z, r: e.r, cle: 'ui/alerte', suivi: false, fixe: true, bord: true, loin: 900, nom: e.name });
    const { repere_x: X, repere_z: Z } = sim.state.stats; if (X !== undefined && !sim.dungeon) l.push({ x: X, z: Z, r: 0, cle: 'ui/repere', suivi: false, fixe: true, bord: true, loin: 1e9, nom: 'Repère' });   // posé par le joueur sur la grande carte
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
        if (t) { g.drawImage(t, i * T - MOITIE - 0.12, j * T - MOITIE - 0.12, T + 0.24, T + 0.24); } else { g.drawImage(base, i * q, j * q, q, q, i * T - MOITIE, j * T - MOITIE, T, T); if (!attendues.has(cle)) { attendues.add(cle); peintre?.postMessage(cle); } }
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
    const S = reps.at(-1), but = S?.suivi ? max(-CHAMP, min(CHAMP, ecart(cap(S.x - x, S.z - z) - cp))) : 9;
    for (const q of reps) {
      const dx = q.x - x, dz = q.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d > q.loin || !q.nom || (d < 6 && !q.suivi)) continue;
      let a = ecart(cap(dx, dz) - cp); if (Math.abs(a) > CHAMP) { if (!q.fixe) continue; a = a > 0 ? CHAMP * 0.985 : -CHAMP * 0.985; }
      g.globalAlpha = q.fixe ? 1 : min(1, (1 - Math.abs(a) / CHAMP) * 4.5) * min(1, max(0.45, 1.25 - d / q.loin)); colle(g, image(q.cle, 2), m + a * k, y, q.suivi ? 1 : 0.86);
      if (q.fixe && (q.suivi || Math.abs(a - but) * PAR_RAD > 4)) {                 // deux distances ne se recouvrent jamais
        const t = texte(d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 5) * 5} m`, { taille: 1.12, couleur: q.suivi ? '#ffe2a0' : q.cle === 'ui/repere' ? '#ffc4b4' : '#ffc9a2' }), w = t.width / 2;
        colle(g, t, max(w, min(L - w, m + a * k)), y + u * 1.6);
      }
    }
    g.globalAlpha = 1; colle(g, index(), m, u * 0.18);
  }

  return { el, boussole: bous.c, taille() { bous.taille(); carte.taille(); ruban(); bc = 9; },
    /** la carte se peint dans un autre fil : elle arrive quand elle est prête, le jeu n'attend jamais */
    prepare() {
      if (peintre) return;
      peintre = new Worker(new URL('./tuiles.worker.ts', import.meta.url), { type: 'module' }); peintre.postMessage(document.baseURI);
      peintre.onerror = (e) => console.warn('mini-carte sans fond :', e.message);
      peintre.onmessage = (e: MessageEvent<{ cle: number; image: ImageBitmap }>) => { const { cle, image: im } = e.data; if (cle < 0) { base = im; return; } attendues.delete(cle); tuiles.set(cle, im); if (tuiles.size > 42) { const k = tuiles.keys().next().value!; tuiles.get(k)!.close(); tuiles.delete(k); } };
    },
    detruit() { peintre?.terminate(); },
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
