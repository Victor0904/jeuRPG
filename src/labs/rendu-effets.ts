// Captures des effets de jeu et des niveaux de qualité : node tools/shot.mjs "/lab.html?m=rendu&ech=1" --steps src/labs/rendu-effets.ts --timeout 100
export default async function (page: any, shot: (f: string) => Promise<void>) {
  const E = (s: string) => page.evaluate(s), pose = async (nom: string, avant: string, ms = 80) => { await E(avant); await page.waitForTimeout(ms); await shot(`captures/rendu/${nom}.png`); };
  await E('__regle({ h: 11 })'); await page.waitForTimeout(500);
  // les valeurs sont tenues à chaque image le temps de la photo
  await pose('effet-coup', 'window.__image = () => __stage.post.frapper(1)');
  await pose('effet-vie-basse', 'window.__image = null; __sim.player.hp = 12', 1500);
  await pose('effet-ralenti', '__sim.player.hp = 100; window.__image = () => __stage.post.ralentir(1)', 1500);
  await E('window.__image = null'); await page.waitForTimeout(1500);
  for (const q of ['basse', 'moyenne', 'haute', 'ultra']) await pose('qualite-' + q, `__stage.setLevel('${q}'); __stage.teleported()`, 1200);
  for (const e of [77, 58]) await pose('echelle-' + e, `__stage.resolution.fixe = ${e / 100}; __stage.setLevel('ultra')`, 900);
}
