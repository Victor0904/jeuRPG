// Tour du jeu : node tools/shot.mjs "/" --steps tools/tour.mjs [--port 5191]. Les étapes viennent de TOUR="nom:js;nom:js".
export default async (page, shot) => {
  const dir = process.env.DIR ?? 'captures/tour';
  await page.waitForFunction(() => window.__jeu, null, { timeout: 60000 });
  for (const e of (process.env.TOUR ?? '').split('||').filter(Boolean)) {
    const i = e.indexOf('::'), nom = e.slice(0, i).trim(), js = e.slice(i + 2);
    const t = Date.now();
    await page.evaluate(js).catch((x) => console.log(nom, 'ERREUR', String(x).slice(0, 200)));
    await page.waitForFunction(() => ['jeu', 'titre', 'creation'].includes(window.__jeu.etat().ecran), null, { timeout: 90000 }).catch(() => console.log(nom, 'pas prêt'));
    await page.waitForTimeout(+(process.env.ATTENTE ?? 2500));
    console.log(nom, `${Date.now() - t} ms`, JSON.stringify(await page.evaluate(() => window.__jeu.perf?.() ?? null))?.slice(0, 300));
    await shot(`${dir}/${nom}.png`);
  }
};
