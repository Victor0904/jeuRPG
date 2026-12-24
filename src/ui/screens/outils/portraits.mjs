// Portraits du codex, un webp par espèce et par boss.
//   node tools/shot.mjs "/lab.html?m=ecrans_portraits" captures/ecrans/_portraits.png --w 1700 --h 1500 --timeout 100 --steps src/ui/screens/outils/portraits.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
export default async (page) => {
  const ou = path.resolve(import.meta.dirname, '../images/betes'), { l, manque } = await page.evaluate(() => ({ l: window.__portraits, manque: window.__manque })); fs.mkdirSync(ou, { recursive: true });
  for (const [id, u] of Object.entries(l)) await sharp(Buffer.from(u.split(',')[1], 'base64')).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(path.join(ou, id + '.webp'));
  console.log(Object.keys(l).length, 'portraits ; modèles absents :', manque.join(' ') || 'aucun');
};
