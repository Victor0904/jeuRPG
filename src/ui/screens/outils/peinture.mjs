// Passe les vues brutes au couteau (filtre de Kuwahara : aplats nets, contours gardés), puis les range en webp dans ../images.
//   BRUT=<dossier> node src/ui/screens/outils/peinture.mjs [nom …]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const BRUT = process.env.BRUT, ICI = path.resolve(import.meta.dirname, '../images'), noms = process.argv.slice(2);
function couteau(p, L, H, R) {
  const W = L + 1, S = [0, 1, 2, 3].map(() => new Float64Array(W * (H + 1))), o = Buffer.alloc(L * H * 3); // sommes cumulées : r, v, b, luminance²
  for (let y = 0; y < H; y++) { const l = [0, 0, 0, 0]; for (let x = 0; x < L; x++) { const i = (y * L + x) * 3, a = p[i], b = p[i + 1], c = p[i + 2], u = 0.3 * a + 0.59 * b + 0.11 * c, v = [a, b, c, u * u]; for (let k = 0; k < 4; k++) { l[k] += v[k]; S[k][(y + 1) * W + x + 1] = S[k][y * W + x + 1] + l[k]; } } }
  const som = (k, x0, y0, x1, y1) => S[k][y1 * W + x1] - S[k][y0 * W + x1] - S[k][y1 * W + x0] + S[k][y0 * W + x0];
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    let r = 0, g = 0, b = 0, t = 0;
    for (let q = 0; q < 4; q++) {
      const x0 = Math.max(0, q & 1 ? x : x - R), x1 = Math.min(L, (q & 1 ? x + R : x) + 1), y0 = Math.max(0, q & 2 ? y : y - R), y1 = Math.min(H, (q & 2 ? y + R : y) + 1), n = (x1 - x0) * (y1 - y0), a = som(0, x0, y0, x1, y1) / n, c = som(1, x0, y0, x1, y1) / n, d = som(2, x0, y0, x1, y1) / n, u = 0.3 * a + 0.59 * c + 0.11 * d;
      const v = Math.max(0, som(3, x0, y0, x1, y1) / n - u * u), w = 1 / (1 + v * v * 0.02); r += a * w; g += c * w; b += d * w; t += w;
    }
    const i = (y * L + x) * 3, m = 0.22; o[i] = (r / t) * (1 - m) + p[i] * m; o[i + 1] = (g / t) * (1 - m) + p[i + 1] * m; o[i + 2] = (b / t) * (1 - m) + p[i + 2] * m;
  }
  return o;
}
fs.mkdirSync(ICI, { recursive: true });
for (const f of fs.readdirSync(BRUT).filter((f) => f.endsWith('.png') && (!noms.length || noms.includes(f.slice(0, -4))))) {
  const nom = f.slice(0, -4), titre = nom === 'titre', { data, info: { width: L, height: H } } = await sharp(path.join(BRUT, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  await sharp(couteau(data, L, H, L > 2000 ? 4 : 3), { raw: { width: L, height: H, channels: 3 } }).resize(titre ? 2560 : 1600).sharpen({ sigma: 0.7 }).webp({ quality: titre ? 78 : 74, effort: 6 }).toFile(path.join(ICI, nom + '.webp'));
  const rel = path.join(BRUT, nom + '.relief'); if (fs.existsSync(rel)) await sharp(fs.readFileSync(rel), { raw: { width: 640, height: 360, channels: 1 } }).blur(1.6).webp({ quality: 88 }).toFile(path.join(ICI, nom + '.relief.webp'));
  console.log(nom, (fs.statSync(path.join(ICI, nom + '.webp')).size / 1024) | 0, 'ko');
}
