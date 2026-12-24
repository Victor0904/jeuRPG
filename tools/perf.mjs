// Mesure de fluidité en jeu réel : node tools/shot.mjs "/index.html" --port 5191 --w 2560 --h 1440 --steps tools/perf.mjs
// SCENES="nom::js||..." ; DUREE secondes par scène ; le robot joue pendant la mesure sauf ROBOT=0.
export default async (page) => {
  const T = +(process.env.DUREE ?? 8) * 1000;
  await page.waitForFunction(() => window.__jeu, null, { timeout: 60000 });
  for (const e of process.env.SCENES.split('||').filter(Boolean)) {
    const i = e.indexOf('::'), nom = e.slice(0, i).trim();
    await page.evaluate(e.slice(i + 2)); await page.waitForFunction(() => window.__jeu.etat().ecran === 'jeu', null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    if (process.env.ROBOT !== '0') await page.evaluate(() => { window.__jeu.invincible(true); window.__jeu.robot(true); });
    const r = await page.evaluate((T) => new Promise((ok) => {
      const d = []; let p = performance.now(); const fin = p + T;
      const f = (t) => { d.push(t - p); p = t; t < fin ? requestAnimationFrame(f) : ok(d.slice(2)); }; requestAnimationFrame(f);
    }), T);
    const s = [...r].sort((a, b) => a - b), q = (x) => s[Math.min(s.length - 1, Math.floor(s.length * x))].toFixed(1);
    console.log(`${nom.padEnd(16)} ${(1000 * r.length / r.reduce((a, b) => a + b, 0)).toFixed(0).padStart(4)} i/s | méd ${q(.5)} p95 ${q(.95)} p99 ${q(.99)} pire ${q(1)} ms | >16,7 ms : ${r.filter((x) => x > 16.7).length} | >33 ms : ${r.filter((x) => x > 33).length} / ${r.length}`);
    console.log('   ', JSON.stringify(await page.evaluate(() => window.__jeu.perf?.()))?.slice(0, 500));
    if (process.env.ROBOT !== '0') await page.evaluate(() => window.__jeu.robot(false));
  }
};
