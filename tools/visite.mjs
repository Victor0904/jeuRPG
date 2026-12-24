// Visite des écrans avec de vraies touches : node tools/shot.mjs "/index.html" --port 5191 --steps tools/visite.mjs  (PARTIE=1 fenêtres, 2 combat et montures, 3 création)
export default async (page, shot) => {
  const P = process.env.PARTIE ?? '1', d = `captures/visite${P}`, w = (t) => page.waitForTimeout(t), k = (c) => page.keyboard.press(c);
  const jeu = async (js) => { await page.evaluate(js); await page.waitForFunction(() => window.__jeu.etat().ecran === 'jeu', null, { timeout: 90000 }); await w(2200); };
  await page.waitForFunction(() => window.__jeu, null, { timeout: 60000 });
  if (P === '1') {
    await jeu("__jeu.nouvelle('guerrier',{niveau:20,zone:'hautebrise',rarete:'epique',heure:10,meteo:'clair'})");
    for (const c of ['KeyI', 'KeyN', 'KeyP', 'KeyM', 'KeyJ', 'KeyK']) { await k(c); await w(1600); await shot(`${d}/${c}.png`); await k('Escape'); await w(500); }
    await k('Escape'); await w(900); await shot(`${d}/pause.png`); await k('Escape'); await w(500);
    await k('KeyE'); await w(2500); await shot(`${d}/dialogue.png`);
  } else if (P === '2') {
    await jeu("__jeu.nouvelle('magicien',{niveau:18,zone:'ambrelune',rarete:'epique',heure:16,meteo:'clair'})");
    await page.evaluate(() => { __jeu.invincible(true); __jeu.robot(true); });
    for (let i = 0; i < 5; i++) { await w(6000); await shot(`${d}/combat${i}.png`); }
    await page.evaluate(() => __jeu.robot(false)); await jeu("__jeu.teleporter({x:-300,z:700})"); await k('KeyG'); await w(900); await page.keyboard.down('KeyW'); await w(3000); await shot(`${d}/monture1.png`);
    await page.keyboard.up('KeyW'); await page.evaluate(() => console.log('etat', JSON.stringify(__jeu.etat())));
    await page.evaluate(() => { const s = __jeu.jeu?.sim ?? __jeu.sim; s?.cmd({ t: 'monture', mount: 'dragon' }); }).catch(() => {}); await w(900);
    await page.keyboard.down('KeyW'); await page.keyboard.down('Space'); await w(3500); await shot(`${d}/dragon1.png`); await page.keyboard.up('Space'); await w(3000); await shot(`${d}/dragon2.png`); await page.keyboard.up('KeyW');
    await jeu("__jeu.boss('ignaroth')"); await page.evaluate(() => __jeu.robot(true)); for (let i = 0; i < 3; i++) { await w(5000); await shot(`${d}/ignaroth${i}.png`); }
  } else {
    await k('Enter'); await w(1500); await shot(`${d}/menu.png`); await k('Enter'); await w(1200); await shot(`${d}/a.png`); await k('Enter'); await w(3500); await shot(`${d}/b.png`);
  }
};
