// Vues du monde dans le vrai jeu, caméra libre ou caméra du joueur, sans interface.
//   VUES="nom | x z hauteur cap tangage [champ] ; nom | joueur x z cap" HEURE=9 METEO=clair DIR=captures/monde/tmp node tools/shot.mjs "/index.html" --steps tools/monde/vues.mjs
//   cap en degrés : 0 = sud (+z), 90 = est, 180 = nord, 270 = ouest. hauteur en m au-dessus du sol. BROUILLON=dossier : monde cuit et settlements.ts pris là (essai sans toucher au jeu des autres).
import fs from 'node:fs';
import { transformSync } from 'esbuild';

export default async (page, shot) => {
  const { VUES, HEURE = 9, METEO = 'clair', DIR = 'captures/monde/tmp', BROUILLON, HUD, NIVEAU = 10 } = process.env;
  if (BROUILLON) {
    await page.route('**/assets/monde/*', (r) => r.fulfill({ path: BROUILLON + '/public/assets/monde/' + new URL(r.request().url()).pathname.split('/').pop() }));
    for (const f of ['settlements', 'scatter', 'world']) await page.route(`**/src/world/${f}.ts*`, (r) => r.fulfill({ contentType: 'text/javascript', body: transformSync(fs.readFileSync(`${BROUILLON}/src/world/${f}.ts`, 'utf8'), { loader: 'ts', target: 'es2022' }).code.replace(/from "(\.\.?\/[^"]+)"/g, (_, u) => `from "${new URL(u, 'http://x/src/world/').pathname}.ts"`) }));
    await page.reload(); await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
  }
  let neuf = true;
  for (const l of VUES.split(';').filter((v) => v.trim())) {
    const [nom, v] = l.split('|').map((s) => s.trim()), m = v.split(/\s+/), joueur = m[0] === 'joueur', [x, z, ...r] = (joueur ? m.slice(1) : m).map(Number);
    await page.evaluate(async ({ x, z, neuf, H, M, n }) => { if (neuf) await __jeu.nouvelle('guerrier', { niveau: n, zone: { x, z }, heure: H, meteo: M, rarete: 'rare' }); else await __jeu.teleporter({ x, z }); __jeu.heure(H); __jeu.invincible(true); }, { x, z, neuf, H: +HEURE, M: METEO, n: +NIVEAU }); neuf = false;
    await page.waitForFunction(() => __jeu.etat().ecran === 'jeu', null, { timeout: 90000 });
    await page.evaluate(({ x, z, r, joueur, hud }) => {
      const J = __jeu.jeu, c = J.camera, W = (window.__vue ??= { maj: c.update.bind(c) }); document.getElementById('interface').style.visibility = hud ? '' : 'hidden';
      if (joueur) { c.update = W.maj; J.sim.player.yaw = J.sim.player.prevYaw = r[0] * Math.PI / 180; c.derriere(J.sim); return; }
      const [h, cap, tangage, champ = 55] = r, k = J.stage.ctx.camera, w = J.sim.world, y = Math.max(w.heightAt(x, z), w.waterAt(x, z)) + h, a = cap * Math.PI / 180, t = tangage * Math.PI / 180;
      c.update = () => { k.position.set(x, y, z); k.fov = champ; k.updateProjectionMatrix(); k.lookAt(x + Math.sin(a) * Math.cos(t), y + Math.sin(t), z + Math.cos(a) * Math.cos(t)); k.updateMatrixWorld(); };
    }, { x, z, r, joueur, hud: !!HUD });
    await page.waitForTimeout(+(process.env.ATTENTE ?? 3500)); await shot(`${DIR}/${nom}.png`);
    if (process.env.PERF) console.log(nom, JSON.stringify(await page.evaluate(() => __jeu.perf().rendu)));
  }
};
