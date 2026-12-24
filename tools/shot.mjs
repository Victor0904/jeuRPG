// Capture et mesure d'une page du jeu dans un vrai Chromium avec la carte graphique.
// node tools/shot.mjs "/lab.html?m=terrain" captures/terrain.png [options]
//   --w 1600 --h 900     taille
//   --eval "js"          code exécuté dans la page une fois prête (peut être async), répétable
//   --after 500          attente (ms) après --eval avant la capture
//   --fps 4              mesure les images pendant N secondes (affiche moyenne, p99, pire)
//   --timeout 60         secondes max pour que window.__ready passe à true
//   --steps fichier.mjs  export default async (page, shot) => {...} pour un scénario complet
//   --port 5190          serveur Vite déjà lancé (npm run dev)
//   --dist dossier       sert ce dossier compilé au lieu du serveur Vite (ex. dist)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { servir } from './servir.mjs';

const args = process.argv.slice(2), o = { w: 1600, h: 900, after: 400, timeout: 60, port: 5190, eval: [] }, pos = [];
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) pos.push(args[i]);
  else if (args[i] === '--eval') o.eval.push(args[++i]);
  else o[args[i].slice(2)] = args[++i];
}
const [url = '/', out] = pos;
const serveur = o.dist ? await servir(o.dist) : null; if (serveur) o.port = serveur.port;
const browser = await chromium.launch({
  channel: 'chromium', // « nouveau headless » : vrai GPU
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
    '--disable-frame-rate-limit', '--disable-gpu-vsync', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: +o.w, height: +o.h } });
  const errs = new Map();
  const note = (s) => /X3595/.test(s) || errs.set(s, (errs.get(s) ?? 0) + 1);
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(`[${m.type()}] ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => note(`[exception] ${e.stack?.slice(0, 600) ?? e}`));
  page.on('requestfailed', (r) => note(`[réseau] ${r.url()} ${r.failure()?.errorText}`));
  const t0 = Date.now();
  await page.goto(`http://localhost:${o.port}${url}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: o.timeout * 1000 }).catch(() => { code = 1; console.log('PAS PRÊT : window.__ready jamais à true'); });
  console.log(`prêt en ${Date.now() - t0} ms`);
  const shot = async (f) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); await page.screenshot({ path: f }); console.log('capture', f); };
  for (const e of o.eval) { const r = await page.evaluate(e); if (r !== undefined) console.log('eval →', JSON.stringify(r)); }
  await page.waitForTimeout(+o.after);
  if (o.steps) await (await import(pathToFileURL(path.resolve(o.steps)))).default(page, shot);
  if (o.fps) {
    const r = await page.evaluate((s) => new Promise((ok) => {
      const d = []; let p = performance.now(); const end = p + s * 1000;
      const f = (t) => { d.push(t - p); p = t; t < end ? requestAnimationFrame(f) : ok(d.slice(2)); };
      requestAnimationFrame(f);
    }), +o.fps);
    r.sort((a, b) => a - b);
    const q = (x) => r[Math.min(r.length - 1, Math.floor(r.length * x))].toFixed(1);
    console.log(`images : ${(1000 / (r.reduce((a, b) => a + b, 0) / r.length)).toFixed(0)} i/s | médiane ${q(0.5)} ms | p95 ${q(0.95)} | p99 ${q(0.99)} | pire ${q(1)} (${r.length} images)`);
    const info = await page.evaluate(() => window.__renderInfo?.());
    if (info) console.log('rendu :', JSON.stringify(info));
  }
  if (out) await shot(out);
  console.log('GPU :', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'aucun'; }));
  if (errs.size) { console.log('--- messages de la page'); for (const [s, n] of errs) console.log(n > 1 ? `(×${n})` : '', s); }
} finally { await browser.close(); serveur?.ferme(); }
process.exit(code);
