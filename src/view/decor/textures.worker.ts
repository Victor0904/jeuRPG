// Prépare une couche de texture hors du fil principal : décodage, réductions successives, compression S3TC (BC1 ou BC3).
export type Demande = { id: number; mode: 'couleur' | 'donnees' | 'feuille'; urls: string[]; rug: number; taille: number; bc: boolean };
export type Reponse = { id: number; niveaux: Uint8Array[] };

async function pixels(url: string, t: number): Promise<Uint8ClampedArray> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: t, resizeHeight: t, resizeQuality: 'medium' });
  // un canevas 2D prémultiplie l'alpha et perd la couleur sous les bords : on passe par WebGL seulement s'il y a de la transparence
  const c = new OffscreenCanvas(t, t);
  if (!url.includes('#a')) { const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); return g.getImageData(0, 0, t, t).data; }
  const gl = c.getContext('webgl2')!, tx = gl.createTexture(), fb = gl.createFramebuffer(), px = new Uint8Array(t * t * 4);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.readPixels(0, 0, t, t, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return new Uint8ClampedArray(px.buffer);
}

function reduire(s: Uint8ClampedArray, t: number, feuille: boolean): Uint8ClampedArray {
  const h = t >> 1, o = new Uint8ClampedArray(h * h * 4);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < h; x++, k += 4) {
    const a = (y * 2 * t + x * 2) * 4, b = a + 4, c = a + t * 4, d = c + 4;
    if (feuille) { const wa = s[a + 3] + 1, wb = s[b + 3] + 1, wc = s[c + 3] + 1, wd = s[d + 3] + 1, S = wa + wb + wc + wd; for (let i = 0; i < 3; i++) o[k + i] = (s[a + i] * wa + s[b + i] * wb + s[c + i] * wc + s[d + i] * wd) / S; o[k + 3] = (S - 4) / 4; }
    else for (let i = 0; i < 4; i++) o[k + i] = (s[a + i] + s[b + i] + s[c + i] + s[d + i] + 2) >> 2;
  }
  return o;
}
/** Part des pixels qui passent la découpe : on la garde constante d'une réduction à l'autre, sinon les feuillages se vident au loin. */
const SEUIL = 102;
function couverture(s: Uint8ClampedArray, k: number) { let n = 0; for (let i = 3; i < s.length; i += 4) if (s[i] * k >= SEUIL) n++; return n / (s.length / 4); }

function bc(s: Uint8ClampedArray, t: number, alpha: boolean): Uint8Array {
  const nb = Math.max(1, t >> 2), pas = alpha ? 16 : 8, out = new Uint8Array(nb * nb * pas), p = new Uint8Array(64);
  for (let by = 0, w = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const q = (Math.min(t - 1, by * 4 + j) * t + Math.min(t - 1, bx * 4 + i)) * 4, r = (j * 4 + i) * 4; p[r] = s[q]; p[r + 1] = s[q + 1]; p[r + 2] = s[q + 2]; p[r + 3] = s[q + 3]; }
    if (alpha) {
      let a0 = 0, a1 = 255; for (let i = 3; i < 64; i += 4) { if (p[i] > a0) a0 = p[i]; if (p[i] < a1) a1 = p[i]; }
      out[w] = a0; out[w + 1] = a1;
      if (a0 > a1) {
        const e = 7 / (a0 - a1); let lo = 0, hi = 0;
        for (let i = 0; i < 16; i++) { const v = Math.round((a0 - p[i * 4 + 3]) * e), c = v === 0 ? 0 : v === 7 ? 1 : v + 1; if (i < 8) lo |= c << (i * 3); else hi |= c << ((i - 8) * 3); }
        out[w + 2] = lo; out[w + 3] = lo >> 8; out[w + 4] = lo >> 16; out[w + 5] = hi; out[w + 6] = hi >> 8; out[w + 7] = hi >> 16;
      }
      w += 8;
    }
    // droite des couleurs : diagonale de la boîte, orientée par les covariances avec le vert
    let r0 = 255, g0 = 255, b0 = 255, r1 = 0, g1 = 0, b1 = 0, mr = 0, mg = 0, mb = 0;
    for (let i = 0; i < 64; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2]; mr += r; mg += g; mb += b; if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    mr /= 16; mg /= 16; mb /= 16; let cr = 0, cb = 0;
    for (let i = 0; i < 64; i += 4) { const g = p[i + 1] - mg; cr += (p[i] - mr) * g; cb += (p[i + 2] - mb) * g; }
    let q; if (cr < 0) { q = r0; r0 = r1; r1 = q; } if (cb < 0) { q = b0; b0 = b1; b1 = q; }
    const ir = (r1 - r0) / 16, ig = (g1 - g0) / 16, ib = (b1 - b0) / 16; r0 += ir; r1 -= ir; g0 += ig; g1 -= ig; b0 += ib; b1 -= ib;
    const c565 = (r: number, g: number, b: number) => (Math.round(r * 31 / 255) << 11) | (Math.round(g * 63 / 255) << 5) | Math.round(b * 31 / 255);
    let c0 = c565(r1, g1, b1), c1 = c565(r0, g0, b0), inv = false; if (c0 < c1) { q = c0; c0 = c1; c1 = q; inv = true; }
    out[w] = c0; out[w + 1] = c0 >> 8; out[w + 2] = c1; out[w + 3] = c1 >> 8;
    if (c0 !== c1) {
      const dr = r1 - r0, dg = g1 - g0, db = b1 - b0, l = 3 / (dr * dr + dg * dg + db * db || 1); let bits = 0;
      for (let i = 0; i < 16; i++) { let v = Math.round(((p[i * 4] - r0) * dr + (p[i * 4 + 1] - g0) * dg + (p[i * 4 + 2] - b0) * db) * l); v = v < 0 ? 0 : v > 3 ? 3 : v; if (inv) v = 3 - v; bits |= (v === 3 ? 0 : v === 0 ? 1 : v === 2 ? 2 : 3) << (i * 2); }
      out[w + 4] = bits; out[w + 5] = bits >> 8; out[w + 6] = bits >> 16; out[w + 7] = bits >>> 24;
    }
    w += 8;
  }
  return out;
}

onmessage = async ({ data: d }: MessageEvent<Demande>) => {
  try {
    const t = d.taille, px = await Promise.all(d.urls.map((u) => (u ? pixels(u, t) : null))); let s: Uint8ClampedArray;
    if (d.mode === 'donnees') { // rugosité, normale y, métal, normale x
      s = new Uint8ClampedArray(t * t * 4); const [n, o] = px;
      for (let i = 0; i < s.length; i += 4) { s[i] = o ? o[i + 1] : d.rug * 255; s[i + 1] = n ? n[i + 1] : 128; s[i + 2] = o ? o[i + 2] : 0; s[i + 3] = n ? n[i] : 128; }
    } else { s = px[0]!; const o = px[1]; if (o) for (let i = 0; i < s.length; i += 4) { const k = 0.35 + 0.65 * o[i] / 255; s[i] *= k; s[i + 1] *= k; s[i + 2] *= k; } }
    const niveaux: Uint8Array[] = [], feuille = d.mode === 'feuille', cible = feuille ? couverture(s, 1) : 0;
    if (!d.bc) niveaux.push(new Uint8Array(s.buffer));
    else for (let c = t; ; c >>= 1) {
      let v = s;
      if (feuille && c < t) { let a = 1, b = 4; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (couverture(s, m) < cible) a = m; else b = m; } v = s.slice(); for (let i = 3; i < v.length; i += 4) v[i] *= b; }
      niveaux.push(bc(v, c, d.mode !== 'couleur')); if (c === 1) break; s = reduire(s, c, feuille);
    }
    postMessage({ id: d.id, niveaux } satisfies Reponse, { transfer: niveaux.map((n) => n.buffer) } as any);
  } catch (e) { setTimeout(() => { throw e; }); }
};
