// Sert un dossier compilé sur un port libre, le temps d'un script : const { port, ferme } = await servir('dist'); À la main : node tools/servir.mjs dossier port
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

/** Chromium avec la vraie carte graphique. libre : sans limite d'images par seconde */
export const navigateur = (libre = true) => chromium.launch({
  channel: 'chromium', // « nouveau headless » : vrai GPU
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...(libre ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])],
});

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', glb: 'model/gltf-binary', woff2: 'font/woff2', woff: 'font/woff', ogg: 'audio/ogg', mp3: 'audio/mpeg', wasm: 'application/wasm' };
export async function servir(dossier, port = 0) {
  const racine = path.resolve(dossier);
  if (!fs.existsSync(path.join(racine, 'index.html'))) throw new Error(`Pas de jeu compilé dans ${racine} : lancer npm run build.`);
  const s = http.createServer((q, r) => {
    const f = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    const st = f.startsWith(racine) && fs.statSync(f, { throwIfNoEntry: false });
    if (!st || !st.isFile()) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] ?? 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => s.listen(port, '127.0.0.1', ok));
  return { port: s.address().port, ferme: () => { s.closeAllConnections(); s.close(); } };
}
if (process.argv[1]?.endsWith('servir.mjs')) console.log('http://localhost:' + (await servir(process.argv[2], +process.argv[3])).port + '/index.html');
