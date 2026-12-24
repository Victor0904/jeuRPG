// Vue de contrôle : relief ombré. npx tsx tools/monde/voir.ts grille.f32 sortie.png [n] [x0 z0 taille]
import fs from 'node:fs';
import sharp from 'sharp';
import { clamp, lire } from './grille';
const [, , f, out, N = '513', X = '-3072', Z = '-3072', T = '6144'] = process.argv, b = fs.readFileSync(f), g = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = +N, W = 1024, px = Buffer.alloc(W * W * 3), s = +T / W;
const rampe: [number, number[]][] = [[-40, [30, 60, 90]], [-0.01, [90, 140, 160]], [0, [205, 190, 140]], [6, [140, 160, 90]], [60, [120, 150, 80]], [140, [150, 140, 100]], [260, [140, 125, 110]], [420, [200, 200, 205]], [650, [255, 255, 255]]];
for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
  const x = +X + (i + 0.5) * s, z = +Z + (j + 0.5) * s, h = lire(g, n, x, z), e = Math.max(s, 6144 / (n - 1)), gx = (lire(g, n, x + e, z) - lire(g, n, x - e, z)) / (2 * e), gz = (lire(g, n, x, z + e) - lire(g, n, x, z - e)) / (2 * e);
  const l = clamp((0.55 * gx + 0.55 * gz + 0.75) / Math.hypot(gx, gz, 1) + 0.12, 0.1, 1.15); let q = 1; while (q < rampe.length - 1 && h > rampe[q][0]) q++;
  const [a, ca] = rampe[q - 1], [d, cd] = rampe[q], t = clamp((h - a) / (d - a)); for (let c = 0; c < 3; c++) px[(j * W + i) * 3 + c] = clamp((ca[c] + (cd[c] - ca[c]) * t) * l, 0, 255);
}
await sharp(px, { raw: { width: W, height: W, channels: 3 } }).png().toFile(out);
