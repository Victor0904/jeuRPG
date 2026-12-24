// Planches de contrôle à 54 px dans un vrai navigateur : node tools/shot.mjs "/lab.html?m=icones&f=logo" captures/icones/p_logo.png --timeout 3 --steps tools/icones/planches.mjs
// Si le serveur commun (hmr coupé) ne connaît pas encore l'atelier, il est importé à la main.
const VUES = [['sorts', 'f=sort', 1010], ['talents', 'f=talent,statut', 900], ['objets', 'f=item', 560], ['interface', 'f=ui,poi,pnj,rang,stat,vide,meteo,ecole,classe,race,zone,affixe,manette,touche', 1330], ['teintes', 'f=objets', 1500], ['touches', 'f=touches', 560], ['logo', 'f=logo', 640]];
export default async (page, shot) => {
  for (const [nom, q, h] of VUES) {
    await page.setViewportSize({ width: 1600, height: h });
    await page.goto(new URL('/lab.html?m=icones&' + q, page.url()).href);
    const seul = await page.waitForFunction(() => window.__ready === true, null, { timeout: 5000 }).then(() => true, () => false);
    const r = await page.evaluate(async (seul) => {
      if (!seul) { document.body.innerHTML = '<div id="app"></div>'; await (await import('/src/labs/icones.ts')).default(document.getElementById('app'), new URLSearchParams(location.search)); }
      return { icones: document.querySelectorAll('.icone').length, sansImage: [...document.querySelectorAll('.icone')].filter((e) => !e.style.backgroundImage).length, haut: document.body.scrollHeight };
    }, seul);
    console.log(nom, JSON.stringify(r)); await page.waitForTimeout(300); await shot(`captures/icones/p_${nom}.png`);
  }
};
