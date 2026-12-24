// Détoure un objet photographié sur fond noir (planche du kit des donjons) : remplissage depuis les bords, puis lisière adoucie.
//   node tools/shot.mjs "/lab.html?m=donjon-kit&th=crypte&f=lanterne_sol&ry=0.62" brut.png --w 2400 --h 1200 --after 1500
//   node src/ui/screens/outils/detoure.mjs brut.png src/ui/screens/images/lanterne.webp 360
import sharp from '../../../../node_modules/sharp/dist/index.mjs';
const [, , entree, sortie, haut = '360'] = process.argv, { data, info } = await sharp(entree).removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info;
const v = (i) => Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]), fond = v(0) + 5, dehors = new Uint8Array(w * h), pile = [];
for (let x = 0; x < w; x++) pile.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) pile.push(y * w, y * w + w - 1);
while (pile.length) { const i = pile.pop(); if (dehors[i] || v(i) > fond) continue; dehors[i] = 1; const x = i % w; if (x) pile.push(i - 1); if (x < w - 1) pile.push(i + 1); if (i >= w) pile.push(i - w); if (i < w * (h - 1)) pile.push(i + w); }
// ne garder que le plus gros morceau : les poussières de la scène partent
const vu = new Uint8Array(w * h); let gros = []; for (let d = 0; d < w * h; d++) { if (dehors[d] || vu[d]) continue; const l = [d]; vu[d] = 1; for (let k = 0; k < l.length; k++) for (const j of [l[k] - 1, l[k] + 1, l[k] - w, l[k] + w]) if (j >= 0 && j < w * h && !dehors[j] && !vu[j]) { vu[j] = 1; l.push(j); } if (l.length > gros.length) gros = l; }
dehors.fill(1); for (const i of gros) dehors[i] = 0;
const masque = await sharp(Buffer.from(dehors.map((d) => (d ? 0 : 255))), { raw: { width: w, height: h, channels: 1 } }).blur(0.8).raw().toBuffer({ resolveWithObject: true }), C = masque.info.channels, out = Buffer.alloc(w * h * 4);
for (let i = 0; i < w * h; i++) { out[i * 4] = data[i * 3]; out[i * 4 + 1] = data[i * 3 + 1]; out[i * 4 + 2] = data[i * 3 + 2]; out[i * 4 + 3] = Math.max(0, (masque.data[i * C] - 90) * 1.545); }
await sharp(await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()).trim({ threshold: 1 }).resize({ height: +haut }).webp({ quality: 88, alphaQuality: 90 }).toFile(sortie);
