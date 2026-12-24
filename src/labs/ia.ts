// Atelier de l'IA, vue de dessus : /lab.html?m=ia&s=meute (voir SCENES). Six instants d'un même combat, ou lecture en direct (&direct=1).
import { AFFIXES } from '../data/affixes';
import { MONSTERS } from '../data/monsters';
import { Sim } from '../sim/index';
import { memoire } from '../sim/ai/memoire';
import { declencher } from '../sim/ai/evenements';
import { imposer } from '../sim/weather';
import type { Actor, Shape, SimEvent, Vec3 } from '../sim/types';
import { joueur, mondePlat, type Rocher } from './ia-monde';
import { equiper, Robot } from './ia-robot';

const ROCS: Rocher[] = [{ x: 9, z: 4, r: 1.6 }, { x: -7, z: 9, r: 2.2 }, { x: -10, z: -6, r: 1.4 }, { x: 4, z: -11, r: 1.8 }];
const cercle = (sim: Sim, ids: string[], r = 12, arc = 1.6) => ids.map((id, i) => { const y = (i / Math.max(1, ids.length - 1) - 0.5) * arc; return sim.spawn(id, { x: Math.sin(y) * r, y: 0, z: Math.cos(y) * r }, { level: 10, yaw: y + Math.PI }); });
const SCENES: Record<string, (sim: Sim) => void> = {
  meute: (s) => { cercle(s, ['loup', 'loup', 'loup', 'loup', 'loup', 'loup']); },
  puglins: (s) => { cercle(s, ['puglin', 'puglin', 'puglin_mineur', 'puglin_mineur', 'puglin', 'puglin_soigneur', 'puglin']); },
  crypte: (s) => { cercle(s, ['squelette', 'squelette_guerrier', 'squelette', 'squelette_mage', 'zombie', 'zombie']); },
  desert: (s) => { cercle(s, ['scorpion', 'ver', 'bandit_sables', 'bandit_sables', 'scarabee_solaire', 'momie']); },
  orcs: (s) => { cercle(s, ['orc_guerrier', 'orc_guerrier', 'orc_chaman', 'lycan', 'loup_givre', 'loup_givre']); },
  tireurs: (s) => { cercle(s, ['imp', 'imp', 'bandit_arbaletrier', 'cultiste', 'bandit', 'bandit']); },
  ultra: (s) => { s.spawn('chevalier_demon', { x: 0, y: 0, z: 9 }, { level: 10, rank: 'ultra', affixes: ['arcanique', 'geolier', 'ardent'], name: 'Sire Malecendre, Fléau des Marches', yaw: Math.PI }); },
  orage: (s) => { cercle(s, ['bandit', 'bandit', 'bandit']); s.spawn('bandit', { x: 3, y: 0, z: 9 }, { level: 10, rank: 'elite', affixes: ['foudroyant'], yaw: Math.PI }); imposer(s, 'orage', 1, 300); },
  invasion: (s) => { s.step(1 / 60, new Robot(s).intention()); declencher(s, 'invasion'); },
  caravane: (s) => { s.step(1 / 60, new Robot(s).intention()); declencher(s, 'caravane'); s.teleport(s.player, { x: 0, y: 0, z: 55 }); },
  meteores: (s) => { s.step(1 / 60, new Robot(s).intention()); declencher(s, 'meteores'); },
};
const TEINTE: Record<string, string> = { melee: '#b5723c', nuee: '#c9a13f', brute: '#8f3b2c', assassin: '#6d5a86', distance: '#4f8a5b', mage: '#7a4fa0', soigneur: '#5fae3f', volant: '#3f86c9', familier: '#5cc4a8' };
const COUL = { esquive: '224,102,42', parade: '201,150,63', refuge: '143,208,234', allie: '140,193,82' };
interface Vue { id: number; shape: Shape; pos: Vec3; yaw: number; t0: number; t1: number; kind: keyof typeof COUL; dur: number; suit: number }

export default function (root: HTMLElement, params: URLSearchParams) {
  const nom = params.get('s') ?? 'meute', direct = params.has('direct'), cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  cv.width = innerWidth; cv.height = innerHeight; root.append(cv); document.body.style.margin = '0';
  const sim = new Sim({ world: mondePlat({ rochers: ROCS, routes: [[-70, 72], [0, 72], [70, 72]] }), state: joueur(10, (params.get('cls') as 'guerrier') ?? 'guerrier'), seed: +(params.get('graine') ?? 5) }), bot = new Robot(sim, +(params.get('adresse') ?? 0.75));
  equiper(sim, 1.5);
  const zones = new Map<number, Vue>(), traces = new Map<number, number[]>(), journal: string[] = [];
  const voir = (e: SimEvent) => {
    bot.voir(e);
    if (e.t === 'telegraphe') zones.set(e.zid, { id: e.zid, shape: e.shape, pos: e.pos, yaw: e.yaw, t0: sim.time, t1: sim.time + e.delay, kind: e.kind, dur: 0, suit: e.follow ?? 0 });
    if (e.t === 'zone') { const z = zones.get(e.zid); if (z) { z.dur = e.dur; z.t1 = sim.time; } else zones.set(e.zid, { id: e.zid, shape: e.shape, pos: e.pos, yaw: e.yaw, t0: sim.time, t1: sim.time, kind: 'esquive', dur: e.dur, suit: e.follow ?? 0 }); }
    if (e.t === 'zone_fin') zones.delete(e.zid);
    if (e.t === 'annonce') journal.push(e.text);
  };
  SCENES[nom]?.(sim);
  const avance = (s: number) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) { sim.step(1 / 60, bot.intention()); for (const e of sim.events) voir(e); sim.events.length = 0; if (i % 6 === 0) for (const a of sim.actors.values()) { const t = traces.get(a.id) ?? []; t.push(a.pos.x, a.pos.z); if (t.length > 40) t.splice(0, 2); traces.set(a.id, t); } } };

  const dessiner = (X: number, Y: number, W: number, H: number) => {
    const E = Math.min(W, H) / 34, p = sim.player.pos, x = (v: number) => X + W / 2 + (v - p.x) * E, y = (v: number) => Y + H / 2 + (v - p.z) * E;
    g.save(); g.beginPath(); g.rect(X + 2, Y + 2, W - 4, H - 4); g.clip(); g.fillStyle = '#262a2e'; g.fillRect(X, Y, W, H);
    g.strokeStyle = '#31363b'; for (let i = -40; i <= 40; i += 4) { const a = x(Math.round(p.x / 4) * 4 + i), b = y(Math.round(p.z / 4) * 4 + i); g.beginPath(); g.moveTo(a, Y); g.lineTo(a, Y + H); g.moveTo(X, b); g.lineTo(X + W, b); g.stroke(); }
    g.fillStyle = '#4a463f'; for (const r of ROCS) { g.beginPath(); g.arc(x(r.x), y(r.z), r.r * E, 0, 7); g.fill(); }
    for (const z of zones.values()) {
      const o = z.suit ? sim.actors.get(z.suit)?.pos ?? z.pos : z.pos, k = z.dur ? 1 : Math.min(1, (sim.time - z.t0) / Math.max(0.01, z.t1 - z.t0)), s = z.shape;
      g.fillStyle = `rgba(${COUL[z.kind]},${0.12 + 0.4 * k})`; g.strokeStyle = `rgba(${COUL[z.kind]},0.95)`; g.beginPath();
      const a = Math.PI / 2 - z.yaw;
      if (s.k === 'cercle') g.arc(x(o.x), y(o.z), s.r * E, 0, 7);
      else if (s.k === 'anneau') { g.arc(x(o.x), y(o.z), s.r2 * E, 0, 7); g.moveTo(x(o.x) + s.r * E, y(o.z)); g.arc(x(o.x), y(o.z), s.r * E, 0, 7, true); }
      else if (s.k === 'cone') { const h = (s.angle * Math.PI) / 360; g.moveTo(x(o.x), y(o.z)); g.arc(x(o.x), y(o.z), s.r * E, a - h, a + h); g.closePath(); }
      else { const dx = Math.sin(z.yaw), dz = Math.cos(z.yaw), w = s.w / 2; g.moveTo(x(o.x + dz * w), y(o.z - dx * w)); g.lineTo(x(o.x + dz * w + dx * s.len), y(o.z - dx * w + dz * s.len)); g.lineTo(x(o.x - dz * w + dx * s.len), y(o.z + dx * w + dz * s.len)); g.lineTo(x(o.x - dz * w), y(o.z + dx * w)); g.closePath(); }
      g.fill('evenodd'); g.stroke();
    }
    const corps = (a: Actor, c: string) => {
      const t = traces.get(a.id); if (t) { g.strokeStyle = c + '66'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < t.length; i += 2) g.lineTo(x(t[i]), y(t[i + 1])); g.stroke(); g.lineWidth = 1; }
      const px = x(a.pos.x), py = y(a.pos.z), r = Math.max(3, a.radius * E); g.fillStyle = c; g.globalAlpha = a.dead ? 0.25 : 1; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
      g.strokeStyle = '#ece0c4'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(a.yaw) * r * 1.7, py + Math.cos(a.yaw) * r * 1.7); g.stroke(); g.lineWidth = 1; g.globalAlpha = 1;
    };
    g.textAlign = 'center';
    for (const a of sim.actors.values()) {
      if (a === sim.player) continue;
      corps(a, a.defId === 'chariot' ? '#8a6b45' : TEINTE[MONSTERS[a.defId]?.ai] ?? '#888'); if (a.dead || a.faction !== 'ennemi') continue;
      const m = memoire(sim, a), px = x(a.pos.x), py = y(a.pos.z), r = a.radius * E;
      if (m.jeton) { g.strokeStyle = '#e0662a'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, r + 4, 0, 7); g.stroke(); g.lineWidth = 1; }
      g.fillStyle = '#111'; g.fillRect(px - 16, py - r - 12, 32, 4); g.fillStyle = '#a5281f'; g.fillRect(px - 16, py - r - 12, 32 * Math.max(0, a.hp / a.maxHp), 4);
      g.fillStyle = '#d9c49a'; g.font = '11px sans-serif'; g.fillText((a.rank === 'normal' ? '' : a.rank + ' ') + (m.etat === 'combat' ? (a.busyUntil > sim.time || a.cast ? a.anim.tag : '') : m.etat), px, py - r - 15);
    }
    for (const q of (sim as unknown as { projs: { pos: Vec3 }[] }).projs) { g.fillStyle = '#ffd97a'; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.z), 4, 0, 7); g.fill(); }
    corps(sim.player, '#ece0c4'); g.textAlign = 'left'; g.fillStyle = '#ece0c4'; g.font = '14px sans-serif'; g.fillText(`${nom}  ${sim.time.toFixed(1)} s  vie ${Math.round((sim.player.hp / sim.player.maxHp) * 100)} %`, X + 12, Y + 22);
    if (journal.length) { g.fillStyle = '#c9963f'; g.fillText(journal[journal.length - 1], X + 12, Y + H - 14); }
    g.restore();
  };
  Object.assign(window, { __sim: sim, __avance: avance, __affixes: AFFIXES });
  if (direct) { const f = () => { avance(1 / 60); dessiner(0, 0, cv.width, cv.height); requestAnimationFrame(f); }; f(); (window as { __ready?: boolean }).__ready = true; return; }
  const pas = +(params.get('pas') ?? 1.3); avance(+(params.get('debut') ?? 1.5));
  const W = cv.width / 3, H = cv.height / 2;
  for (let i = 0; i < 6; i++) { if (i) avance(pas); dessiner((i % 3) * W, Math.floor(i / 3) * H, W, H); }
  (window as { __ready?: boolean }).__ready = true;
}
