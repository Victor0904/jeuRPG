// Atelier des boss : le robot se bat en vue de dessus. /lab.html?m=boss&boss=grolk&cls=guerrier&pol=expert&heroique=1&reel=1&t=30
// ?planche=1 : une vignette par mécanique (la première fois que chaque texte ou forme apparaît). Espace : pause. Flèches : vitesse.
import { BOSSES } from '../data/bosses';
import type { ClassId, SimEvent } from '../sim/types';
import { duel, type Duel, type Politique } from './boss_robot';

const TEINTE = { esquive: '#e0662a', parade: '#c9963f', refuge: '#8fd0ea', allie: '#8fd0ea' };
const E = 15;                                                          // pixels par mètre

/** cases de l'arène prises par un mur ou un pilier du donjon */
const cases = new WeakMap<Duel, [number, number][]>();
function murs(d: Duel) {
  let l = cases.get(d); if (l) return l; cases.set(d, (l = []));
  for (let x = -d.R; x < d.R; x += 0.5) for (let z = -d.R; z < d.R; z += 0.5) if (x * x + z * z < d.R * d.R && d.sim.space.collide({ x: d.C.x + x, y: d.b.pos.y, z: d.C.z + z }, 0.05, 1.8)) l.push([d.C.x + x, d.C.z + z]);
  return l;
}

function dessine(g: CanvasRenderingContext2D, d: Duel, textes: { at: number; s: string }[], ex = E) {
  const { sim, b, C, R } = d, p = sim.player, w = g.canvas.width, h = g.canvas.height;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b1510'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2 + 14); g.scale(ex, ex);
  g.fillStyle = '#3a2e22'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.fillStyle = '#120d09'; for (const [x, z] of murs(d)) g.fillRect(x - C.x - 0.25, z - C.z - 0.25, 0.5, 0.5);
  g.strokeStyle = '#4a3c2c'; g.lineWidth = 0.05; for (let i = -R; i <= R; i += 4) { const c = Math.sqrt(R * R - i * i); g.beginPath(); g.moveTo(i, -c); g.lineTo(i, c); g.moveTo(-c, i); g.lineTo(c, i); g.stroke(); }
  g.save(); g.beginPath(); g.arc(0, 0, R + 0.6, 0, 7); g.clip(); g.translate(-C.x, -C.z);
  for (const z of d.zones.values()) {
    const q = z.suit ? sim.actors.get(z.suit)?.pos ?? z.pos : z.pos, parti = z.tire <= sim.time, k = parti ? 1 : 1 - (z.tire - sim.time) / Math.max(0.01, z.tire - z.ne), s = z.shape;
    g.save(); g.translate(q.x, q.z); g.rotate(-z.yaw); g.fillStyle = g.strokeStyle = TEINTE[z.kind]; g.lineWidth = 0.12;
    const trace = () => { g.beginPath(); if (s.k === 'cercle') g.arc(0, 0, s.r, 0, 7); else if (s.k === 'anneau') { g.arc(0, 0, s.r2, 0, 7); g.moveTo(s.r, 0); g.arc(0, 0, s.r, 0, 7, true); } else if (s.k === 'ligne') g.rect(-s.w / 2, 0, s.w, s.len); else { const a = s.angle * Math.PI / 360; g.moveTo(0, 0); g.arc(0, 0, s.r, Math.PI / 2 - a, Math.PI / 2 + a); g.closePath(); } };
    trace(); g.globalAlpha = parti ? 0.42 : 0.1 + 0.28 * k; g.fill('evenodd'); g.globalAlpha = 0.9; g.stroke(); g.restore();
  }
  for (const q of d.projs()) if (!q.gone) { g.fillStyle = q.src === p ? '#ece0c4' : '#ff7a2b'; g.beginPath(); g.arc(q.pos.x, q.pos.z, Math.max(0.18, q.radius * (q.src === p ? 0.5 : 1)), 0, 7); g.fill(); }
  g.restore(); g.translate(-C.x, -C.z);
  for (const a of sim.actors.values()) {
    if (a.dead) continue;
    const cache = a.statuses.some(s => s.def.stealth);
    g.save(); g.globalAlpha = cache ? 0.25 : 1; g.translate(a.pos.x, a.pos.z);
    g.fillStyle = a === p ? '#5fae3f' : a === b ? '#a5281f' : a.faction === 'neutre' ? '#7d7466' : '#a45b3f'; g.beginPath(); g.arc(0, 0, a.radius + (a === p ? 0.1 : 0), 0, 7); g.fill();
    g.rotate(-a.yaw); g.fillStyle = '#ece0c4'; g.beginPath(); g.moveTo(-0.25, a.radius); g.lineTo(0.25, a.radius); g.lineTo(0, a.radius + 0.7); g.fill();
    if (a === b && a.ai.vol > 0.5) { g.strokeStyle = '#ece0c4'; g.lineWidth = 0.1; g.beginPath(); g.arc(0, 0, a.radius + a.ai.vol * 0.3, 0, 7); g.stroke(); }
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.fillStyle = '#ece0c4'; g.font = `600 ${Math.round(ex * 1.05)}px "Alegreya Sans", sans-serif`;
  const barre = (y: number, v: number, c: string, x0 = w * 0.2, l = w * 0.6) => { g.fillStyle = '#262a2e'; g.fillRect(x0, y, l, 9); g.fillStyle = c; g.fillRect(x0, y, l * Math.max(0, Math.min(1, v)), 9); };
  barre(20, b.hp / b.maxHp, '#a5281f'); barre(31, b.rupture / b.maxRupture, '#c9963f'); barre(h - 16, p.hp / p.maxHp, '#5fae3f', w * 0.35, w * 0.3);
  g.fillStyle = '#ece0c4'; g.fillText(`${b.name}, phase ${d.bilan.phase}, ${d.bilan.duree.toFixed(0)} s`, w / 2, 15);
  if (b.cast) { barre(42, (sim.time - b.cast.start) / (b.cast.end - b.cast.start), '#d9c49a', w * 0.35, w * 0.3); g.fillStyle = '#d9c49a'; g.fillText(b.cast.ability.name, w / 2, 66); }
  const t = textes.at(-1); if (t && t.at > sim.time - 3) { g.fillStyle = '#e8b64f'; g.fillText(t.s, w / 2, h - 26); }
}

export default function (root: HTMLElement, q: URLSearchParams) {
  const boss = q.get('boss') ?? 'grolk', cls = (q.get('cls') ?? 'guerrier') as ClassId, pol = (q.get('pol') ?? 'expert') as Politique;
  document.body.style.cssText = 'margin:0;background:#1b1510;color:#ece0c4;font:16px "Alegreya Sans",sans-serif';
  const d = duel(boss, cls, pol, { heroique: q.has('heroique'), reel: q.has('reel'), graine: +(q.get('graine') ?? 1), palier: +(q.get('palier') ?? 0) || undefined }), textes: { at: number; s: string }[] = [];
  const emit = d.sim.emit.bind(d.sim);
  d.sim.emit = (e: SimEvent) => { if (e.t === 'annonce' || (e.t === 'phase' && e.text)) { textes.push({ at: d.sim.time, s: e.text! }); } emit(e); };
  const toile = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; root.append(c); return c.getContext('2d')!; };
  if (q.has('planche')) {
    const n = +(q.get('n') ?? 15), vus = new Set<string>(); let faits = 0, pose = 0; root.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px';
    for (let i = 0; i < 60 * 600 && faits < n && d.pas(); i++) {
      // une image par combinaison nouvelle « geste + formes au sol »
      const cle = [...new Set([...d.zones.values()].filter(z => z.tire - d.sim.time < 0.35 && z.tire > d.sim.time).map(z => z.kind + z.shape.k))].sort().join() + '|' + d.b.anim.tag;
      if (d.sim.time > pose && !cle.startsWith('|') && !vus.has(cle)) { vus.add(cle); pose = d.sim.time + 1; faits++; dessine(toile(316, 330), d, textes, 7.2); }
    }
    (window as unknown as { __ready: boolean }).__ready = true; return;
  }
  const g = toile(900, 760); let vite = 1, arret = false;
  for (let i = 0; i < +(q.get('t') ?? 0) * 60 && d.pas(); i++);
  addEventListener('keydown', e => { if (e.code === 'Space') arret = !arret; if (e.code === 'ArrowRight') vite = Math.min(16, vite * 2); if (e.code === 'ArrowLeft') vite = Math.max(0.25, vite / 2); });
  let avant = performance.now(), reste = 0, fini = false;
  const boucle = (t: number) => { reste += arret || fini ? 0 : Math.min(0.1, (t - avant) / 1000) * vite; avant = t; while (reste > 1 / 60 && !fini) { fini = !d.pas(); reste -= 1 / 60; } dessine(g, d, textes); (window as unknown as { __ready: boolean }).__ready = true; requestAnimationFrame(boucle); };
  requestAnimationFrame(boucle); document.title = BOSSES[boss].name;
}
