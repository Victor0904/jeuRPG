// Fond de la mini-carte : le monde vu de haut, peint par morceaux. Appelé par tuiles.worker.ts, jamais sur le fil principal.
import type { WorldData } from '../../world/types';
import { WORLD_SIZE } from '../../world/types';
import { cree, type Ctx } from './calque';

const { min, max } = Math;
const PX = 2, COTE = 128 * PX;
export const T = 128, MOITIE = WORLD_SIZE / 2;            // tuiles de 128 m, 2 pixels par mètre
/** teintes du sol, dans l'ordre des poids : prairie, automne, marais, désert, neige, volcan, roche, route */
const SOLS = [[104, 122, 62], [156, 104, 48], [84, 96, 66], [186, 148, 90], [198, 206, 210], [68, 58, 56], [126, 118, 104], [188, 166, 126]];
const EAU = [52, 92, 106], LAVE = [214, 92, 32];

/** peint une portion du monde (x0, z0 = coin nord-ouest) dans une image n × n ; pas = mètres par pixel */
function sol(w: WorldData, x0: number, z0: number, n: number, pas: number): ImageBitmap {
  const { splatA: A, splatB: B, n2, heights: H, n: nh, water: W, nw = 0 } = w, im = new ImageData(n, n), d = im.data, ks = (n2 - 1) / WORLD_SIZE, kh = (nh - 1) / WORLD_SIZE, kw = (nw - 1) / WORLD_SIZE, e = max(1, Math.round(pas * kh));
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) {
    const X = min(WORLD_SIZE, max(0, x0 + MOITIE + (i + 0.5) * pas)), Z = min(WORLD_SIZE, max(0, z0 + MOITIE + (j + 0.5) * pas));
    const s = (Math.round(Z * ks) * n2 + Math.round(X * ks)) * 4, hi = Math.round(X * kh), hj = Math.round(Z * kh), q = hj * nh + hi, y = H[q];
    let r = 0, v = 0, b = 0, t = 0;
    for (let k = 0; k < 4; k++) { const a = A[s + k], c = B[s + k], p = SOLS[k], u = SOLS[4 + k]; r += a * p[0] + c * u[0]; v += a * p[1] + c * u[1]; b += a * p[2] + c * u[2]; t += a + c; }
    const gx = H[hj * nh + min(nh - 1, hi + e)] - H[hj * nh + max(0, hi - e)], gz = H[min(nh - 1, hj + e) * nh + hi] - H[max(0, hj - e) * nh + hi];
    let f = min(1.45, max(0.45, 1 + (gx + gz) * 0.11 / e)) / (t || 1); if ((y / 12 | 0) !== (H[min(nh * nh - 1, q + nh)] / 12 | 0) || (y / 12 | 0) !== (H[min(nh * nh - 1, q + 1)] / 12 | 0)) f *= 0.84;     // ombre du nord-ouest, courbe tous les 12 m
    r *= f; v *= f; b *= f;
    const eau = W ? W[Math.round(Z * kw) * nw + Math.round(X * kw)] - y : -1;
    if (eau > 0.05) { const c = B[s + 1] > 90 ? LAVE : EAU, p = min(0.94, 0.62 + eau * 0.08); r += (c[0] - r) * p; v += (c[1] - v) * p; b += (c[2] - b) * p; }
    d[o] = r; d[o + 1] = v; d[o + 2] = b; d[o + 3] = 255;
  }
  return cree(n, n, (g) => g.putImageData(im, 0, 0));
}
function trace(g: Ctx, pts: readonly (readonly number[])[]) { g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); }
export function tuile(w: WorldData, tx: number, tz: number): ImageBitmap {
  const x0 = tx * T - MOITIE, z0 = tz * T - MOITIE, fond = sol(w, x0, z0, 72, T / 72);
  return cree(COTE, COTE, (g) => {
    g.imageSmoothingQuality = 'high'; g.drawImage(fond, 0, 0, COTE, COTE);
    g.scale(PX, PX); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
    for (const passe of [0, 1]) for (const r of w.roads) { if (!r.pts.some((p) => p[0] > x0 - 60 && p[0] < x0 + T + 60 && p[1] > z0 - 60 && p[1] < z0 + T + 60)) continue; trace(g, r.pts); g.strokeStyle = passe ? '#cdb588' : 'rgba(44,30,18,.55)'; g.lineWidth = r.w + (passe ? 0 : 2.4); g.stroke(); }
    for (const p of w.scatter(tx, tz)) {
      const arbre = /Tree|Pine|arbre|sapin|palmier|champi_geant/i.test(p.asset), roc = !arbre && /Rock_M|rocher|basalte|menhir/i.test(p.asset); if (!arbre && !roc) continue;
      const R = (arbre ? 2.5 : 1.7) * p.s; g.fillStyle = 'rgba(20,18,10,.34)'; g.beginPath(); g.arc(p.x + 0.7, p.z + 0.9, R, 0, 7); g.fill();
      g.fillStyle = arbre ? (/Dead|calcin/i.test(p.asset) ? '#54493c' : /Twisted/i.test(p.asset) ? '#7c5526' : '#4c5c2c') : '#7d7668'; g.beginPath(); g.arc(p.x, p.z, R * 0.92, 0, 7); g.fill();
    }
    for (const c of w.collidersNear(x0 + T / 2, z0 + T / 2, 92)) if (c.k === 'b' && c.h > 1.5) {
      g.save(); g.translate(c.x, c.z); g.rotate(-c.yaw); const maison = min(c.hx, c.hz) > 1.4 && c.h > 3; g.fillStyle = 'rgba(16,10,6,.6)'; g.fillRect(-c.hx - 0.7, -c.hz - 0.7, c.hx * 2 + 1.4, c.hz * 2 + 1.4);
      g.fillStyle = maison ? '#9a5a3c' : '#6e6252'; g.fillRect(-c.hx, -c.hz, c.hx * 2, c.hz * 2); if (maison) { g.fillStyle = 'rgba(255,220,170,.22)'; if (c.hx > c.hz) g.fillRect(-c.hx, -c.hz, c.hx * 2, c.hz); else g.fillRect(-c.hx, -c.hz, c.hx, c.hz * 2); }
      g.restore();
    }
  });
}
/** le monde entier, 6 m par pixel : sous les tuiles qui manquent encore, et seul en vol */
export const fond = (w: WorldData) => cree(1024, 1024, (g) => {
  g.drawImage(sol(w, -MOITIE, -MOITIE, 1024, WORLD_SIZE / 1024), 0, 0); g.setTransform(1024 / WORLD_SIZE, 0, 0, 1024 / WORLD_SIZE, 512, 512); g.lineJoin = 'round';
  for (const r of w.roads) { trace(g, r.pts); g.strokeStyle = 'rgba(206,182,136,.9)'; g.lineWidth = max(9, r.w); g.stroke(); }
});
