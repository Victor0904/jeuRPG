// Entrée du module donjons : buildDungeon(id) renvoie un DungeonData complet et déterministe.
import type { DungeonId } from '../../sim/types';
import { generer, valide, atteignable, type Donjon, type Plan, type PlanSalle } from './generer';
import { graine, rng } from './hasard';
import { PLANS } from './plans';

export { PLANS } from './plans';
export { atteignable, type Donjon } from './generer';
export { CYCLE, balancier, cycle, touche } from './pieges';

export const DUNGEON_IDS = Object.keys(PLANS) as Exclude<DungeonId, 'faille'>[];

/** Donjon complet. La disposition des 12 instances est fixe ; la graine change le décor, les places et l'ordre des leviers. */
export function buildDungeon(id: DungeonId, o: { seed?: number; tier?: number; level?: number } = {}): Donjon {
  if (id === 'faille') return buildFaille(o.seed ?? 1, o.level ?? 30);
  return generer(PLANS[id], o.seed ?? graine(id));
}

// ───────────── Faille astrale : plan tiré au sort, sur des plateformes au-dessus du vide
const BANDES: string[][] = [
  ['squelette_guerrier', 'squelette', 'squelette_mage', 'zombie'], ['araignee', 'chauve_souris', 'guepe', 'treant'], ['naga', 'slime', 'elementaire', 'salamandre'],
  ['momie', 'scarabee', 'cultiste', 'golem'], ['loup', 'orc_guerrier', 'orc_chaman', 'lycan'], ['chevalier_demon', 'imp', 'cultiste', 'elementaire'],
];
const GROS = new Set(['golem', 'treant', 'lycan', 'chevalier_demon', 'naga', 'orc_guerrier', 'squelette_guerrier']);

function planFaille(seed: number, level: number): Plan {
  const r = rng(seed), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], bandes = [pick(BANDES), pick(BANDES)];
  const groupe = (elite: boolean) => { const b = pick(bandes), a = pick(b), z = pick(b), n = GROS.has(a) ? 2 : 3; return `${a}*${n} ${z}${elite ? '!' : r() < 0.5 ? '*2' : ''}`; };
  const motifs: (() => Partial<PlanSalle>)[] = [
    () => ({ trous: [{ u: 0, v: 0, hu: 6.5, hv: 6.5, rond: true }] }), () => ({ trous: [{ u: 0, v: 7, hu: 6, hv: 2.6 }, { u: 0, v: -7, hu: 6, hv: 2.6 }] }),
    () => ({ estrades: [{ u: 0, v: 5.5, hu: 4.5, hv: 4.5, rond: true, h: 1.2, pente: 2.8 }, { u: 0, v: -5.5, hu: 4.5, hv: 4.5, rond: true, h: 1.2, pente: 2.8 }] }), () => ({}),
  ];
  const pieges = (): Partial<PlanSalle> => { const kind = pick(['pics', 'feu', 'gel', 'lames'] as const); return { hx: 5.5, hz: 11.5, pieges: [-7, -2.5, 2, 6.5].map((u, i) => ({ kind, u, v: kind === 'lames' ? 0 : i % 2 ? 1.4 : -1.4, hu: kind === 'lames' ? 0.5 : 1.3, hv: kind === 'lames' ? 5 : 3.6, periode: 3.2, phase: i * 0.8 })) }; };
  const suite: PlanSalle['kind'][] = ['entree', 'combat', 'piege', 'combat', 'repos', r() < 0.6 ? 'enigme' : 'combat', 'combat', 'boss'], salles: PlanSalle[] = [];
  let cap = pick([0, 90, 180, 270]), monte = 0, secrets = 0;
  const base: Plan = { id: 'faille', name: 'Faille astrale', theme: 'faille', level, boss: pick(Object.values(PLANS)).boss, roche: false, fixtures: 'cristal_flottant', feu: '#ffd88a', portion: 1.1, bordure: ['props/Vase_2', 'urne', 'rocher_a', 'eboulis', 'props/Vase_Rubble_Medium'], casse: ['props/Vase_2', 'urne'], salles,
    deco: (c, s) => {
      if (s.kind === 'combat' || s.kind === 'enigme') { c.anneau(s, 4, Math.min(s.hx, s.hz) * 0.72, (x, z) => { c.pilier(s, c.r() < 0.6 ? 'pilier_gothique' : 'pilier_brise', x, z, 1, 1.6, 6 + c.r() * 3); }, 0.5); c.seme(s, 'cristal_a', 3, { tint: '#5cc4a8' }); c.seme(s, 'monolithe', 1); }
      if (s.kind === 'repos') for (const v of [-1, 1]) c.feu('vasque', ...c.loc(s, 1, v * 3.4), '#ffd88a');
      if (s.kind === 'boss') { c.anneau(s, 10, s.hx * 0.86, (x, z, y, i) => { if (c.libre(x, z, 1)) { if (i % 2) c.pose('monolithe', x, z, { yaw: y, s: 1.4 }); else c.pilier(s, 'pilier_gothique', x, z, 1.3, 1.6, 9 + (i % 4) * 2); } }); c.anneau(s, 6, s.hx * 0.7, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('vasque', x, z, '#ffd88a', 1.2); }, 0); const [x, z] = c.loc(s, s.hx * 0.84, 0); if (c.libre(x, z, 2)) c.pose('sphere_armillaire', x, z, { s: 1.5 }); }
    } };
  const essaie = (p: PlanSalle, caps: number[]) => { for (const q of caps) { p.cap = q; salles.push(p); if (!valide(base)) return true; salles.pop(); } return false; };
  const autour = (q: number) => { const a = [q, (q + 90) % 360, (q + 270) % 360]; for (let i = 2; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  let mere = '', levier = false;
  for (let i = 0; i < suite.length; i++) {
    const kind = suite[i], dy = i ? Math.round((r() * 6 - 3) * 2) / 2 : 0, forme = kind === 'piege' || kind === 'enigme' ? 'rect' : pick(['rect', 'octo', 'rond'] as const), t = Math.floor(10 + r() * 4) + 0.5;
    const p: PlanSalle = { nom: `s${i}`, kind, forme, hx: t, hz: forme === 'rect' ? Math.floor(9 + r() * 5) + 0.5 : t, haut: 9, ouvert: true, long: 9 + Math.floor(r() * 4) + (Math.abs(dy) > 2 ? 2 : 0), dy, ...(mere ? { de: mere } : {}) };
    if (kind === 'entree') Object.assign(p, { hx: 7.5, hz: 7.5 });
    if (kind === 'combat') { Object.assign(p, pick(motifs)()); p.groupes = [groupe(false), groupe(monte++ > 0), ...(monte > 1 ? [groupe(false)] : [])]; }
    if (kind === 'piege') Object.assign(p, pieges());
    if (kind === 'repos') Object.assign(p, { forme: 'octo', hx: 7.5, hz: 7.5, autel: { u: 3.4, v: 0 }, porte: 'pack' });
    if (kind === 'enigme') { Object.assign(p, { leviers: 3, hx: 9.5, hz: 9.5, groupes: [groupe(false)] }); levier = true; }
    else if (levier) { p.porte = 'levier'; levier = false; }
    if (kind === 'boss') Object.assign(p, { forme: pick(['rond', 'octo', 'rond']), hx: 21 + Math.floor(r() * 4), long: 13, larg: 7, porte: p.porte ?? 'pack' }), (p.hz = p.hx);
    const caps = i ? autour(cap) : [cap]; let ok = false;
    for (const q of caps) { const w = { ...p }; if (kind === 'piege' && q % 180) { w.hx = p.hz!; w.hz = p.hx; } if (essaie(w, [q])) { cap = q; ok = true; break; } }
    if (!ok) return planFaille(seed + 7919, level);
    mere = p.nom;
    if ((kind === 'combat' && secrets < 2 && r() < 0.7) || (i === suite.length - 2 && !secrets)) {
      const tr: PlanSalle = { nom: `t${i}`, kind: 'tresor', forme: 'rect', hx: 4.5, hz: 4.5, haut: 7, ouvert: true, de: mere, long: 8, larg: 3, secret: true, coffres: [{ u: 1.5, v: 0, big: secrets > 0 }] };
      if (essaie(tr, autour(cap))) secrets++;
    }
  }
  if (!essaie({ nom: 'sortie', kind: 'tresor', forme: 'rect', hx: 5.5, hz: 5.5, haut: 7, ouvert: true, de: mere, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }, autour(cap))) return planFaille(seed + 7919, level);
  return base;
}
function buildFaille(seed: number, level: number): Donjon {
  for (let s = seed; ; s += 104729) { const d = generer(planFaille(s, level), s); if (!defauts(d).length) { d.seed = seed; return d; } }
}

/** contrôle complet : tout ce qui compte est atteignable à pied, au calme et sans marche infranchissable */
export function defauts(d: Donjon): string[] {
  const ko: string[] = [], va = atteignable(d), n = d.spawns.length;
  for (const s of d.salles) if (s.plan.trous ? ![[0.8, 0], [0, 0.8], [0, 0]].some(([a, b]) => va(s.x + a * s.hx, s.z + b * s.hz)) && !va(s.x, s.z) : !va(s.x, s.z)) ko.push(`salle ${s.nom}`);
  for (const c of d.chests) if (![0, 1, 2, 3, 4, 5, 6, 7].some((i) => va(c.x + Math.sin(i * 0.785) * 1.7, c.z + Math.cos(i * 0.785) * 1.7))) ko.push(`coffre ${c.id}`);
  for (const c of [...d.altars!, ...d.levers!]) if (![0, 1, 2, 3, 4, 5, 6, 7].some((i) => va(c.x + Math.sin(i * 0.785) * 1.8, c.z + Math.cos(i * 0.785) * 1.8))) ko.push(`interaction ${c.id}`);
  for (const s of d.spawns) if (!va(s.x, s.z)) ko.push(`monstre ${s.monster} (${s.x.toFixed(0)}, ${s.z.toFixed(0)})`);
  if (!va(d.boss.x, d.boss.z)) ko.push('boss'); if (!va(d.exit!.x, d.exit!.z)) ko.push('sortie');
  if (n < 25 || n > 45) ko.push(`${n} monstres`);
  const { w, champs: { Y, S, T } } = d;
  for (let j = 0; j < d.h; j++) for (let i = 0; i < w; i++) { const k = j * (w + 1) + i; if (S[k] > 0.8 && T[k] < -0.8 && ((S[k + 1] > 0.8 && T[k + 1] < -0.8 && Math.abs(Y[k + 1] - Y[k]) > 0.95) || (S[k + w + 1] > 0.8 && T[k + w + 1] < -0.8 && Math.abs(Y[k + w + 1] - Y[k]) > 0.95))) { ko.push(`marche en (${d.ox + i}, ${d.oz + j})`); return ko; } }
  return ko;
}
export { valide } from './generer';
