// SVG de game-icons (ou maison/<nom> : tools/icones/symboles) → masques PNG 512 px en gris (blanc = symbole). node tools/icones/masques.mjs auteur/nom ... (ou une liste sur l'entrée standard)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const R = path.resolve(import.meta.dirname, '../../assets-src/game-icons'), D = path.join(R, 'masques');
fs.mkdirSync(D, { recursive: true });
const noms = process.argv.length > 2 ? process.argv.slice(2) : fs.readFileSync(0, 'utf8').split(/\s+/).filter(Boolean);
sharp.concurrency(2);
for (const n of noms) {
  const svg = fs.readFileSync(n.startsWith('maison/') ? path.join(import.meta.dirname, 'symboles', n.slice(7) + '.svg') : path.join(R, 'icons-master', n + '.svg'), 'utf8').replace(/<path d="M0 0h512v512H0z"[^>]*\/>/, '<rect width="512" height="512" fill="#000"/>');
  await sharp(Buffer.from(svg), { density: 72 }).resize(512, 512).flatten({ background: '#000' }).toColourspace('b-w').png().toFile(path.join(D, n.replace('/', '__') + '.png'));
}
