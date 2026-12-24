// Plusieurs vues d'un boss dans un seul Chromium : node tools/blender/boss/photo.mjs grolk "vue=angles" "vue=tete" … → captures/boss_modeles/grolk_1.png …
// L'atelier est importé directement : il marche même si le serveur commun n'a pas encore vu le fichier.
import { chromium } from 'playwright';
const [b, ...vues] = process.argv.slice(2), nav = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  for (const [i, v] of vues.entries()) {
    const page = await nav.newPage({ viewport: { width: 1500, height: 844 } }), err = new Set();
    page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('clip absent')) err.add(m.text().slice(0, 300)); }); page.on('pageerror', (e) => err.add(String(e.stack).slice(0, 500)));
    await page.goto('http://localhost:5190/lab.html');
    await page.waitForFunction(() => document.body.textContent.includes('Ateliers'), null, { timeout: 30000 });   // la page vide a fini d'écrire sa liste
    await page.evaluate(async (q) => { document.body.innerHTML = '<div id="app"></div>'; await (await import('/src/labs/boss_modeles.ts')).default(document.getElementById('app'), new URLSearchParams(q)); }, `b=${b}&${v}`).catch((e) => err.add(String(e)));
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 }).catch(() => err.add('pas prêt'));
    await page.waitForTimeout(200); await page.screenshot({ path: `captures/boss_modeles/${b.replaceAll(',', '-')}_${i + 1}.png` });
    if (i === 0) console.log(JSON.stringify(await page.evaluate(() => window.__infos))); for (const e of err) console.log('!', e); await page.close();
  }
} finally { await nav.close(); }
