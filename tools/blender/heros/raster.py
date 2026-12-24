# Tramage de triangles dans l'espace UV et petits outils d'image, en numpy pur. Convention : ligne 0 en bas (v = 0).
import numpy as np

def trame(uv, tris, n, l=None):
    """uv : sommets × 2 (0..1) ; tris : t × 3. Renvoie (idx n×l : triangle ou -1, bary n×l×3)."""
    l = l or n
    idx = np.full((n, l), -1, np.int32); bary = np.zeros((n, l, 3), np.float32)
    P = uv[tris] * np.array([l, n]) - 0.5
    lo = np.floor(P.min(1)).astype(int); hi = np.ceil(P.max(1)).astype(int)
    a, b, c = P[:, 0], P[:, 1], P[:, 2]
    det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
    e = 1e-3
    for t in np.nonzero(np.abs(det) > 1e-9)[0]:
        x0, y0 = max(lo[t, 0], 0), max(lo[t, 1], 0); x1, y1 = min(hi[t, 0], l - 1), min(hi[t, 1], n - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        dx, dy = X - a[t, 0], Y - a[t, 1]
        v = (dx * (c[t, 1] - a[t, 1]) - dy * (c[t, 0] - a[t, 0])) / det[t]
        w = (dy * (b[t, 0] - a[t, 0]) - dx * (b[t, 1] - a[t, 1])) / det[t]
        u = 1 - v - w; m = (u >= -e) & (v >= -e) & (w >= -e)
        if not m.any(): continue
        s = np.s_[y0:y1 + 1, x0:x1 + 1]
        idx[s][m] = t; bary[s][m] = np.stack([u, v, w], -1)[m]
    return idx, bary

def interp(val, tris, idx, bary):
    """valeurs par sommet (v × k) → image n × l × k ; 0 hors des triangles"""
    k = 1 if val.ndim == 1 else val.shape[1]
    out = np.zeros((*idx.shape, k), np.float32); m = idx >= 0
    out[m] = np.einsum('ij,ijk->ik', bary[m], val.reshape(len(val), k)[tris[idx[m]]])
    return out

def dilate(img, plein, n=8):
    """étend les pixels pleins dans la marge (évite les coutures aux mipmaps), puis bouche le reste par la moyenne"""
    img = img.copy(); plein = plein.copy()
    for _ in range(n):
        s = np.zeros_like(img); c = np.zeros(plein.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            p = np.roll(plein, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * p[..., None]; c += p
        g = ~plein & (c > 0); img[g] = s[g] / c[g][:, None]; plein |= g
    if (~plein).any() and plein.any(): img[~plein] = img[plein].mean(0)
    return img

def echantillonne(tex, uv):
    """bilinéaire avec répétition ; uv : ... × 2"""
    h, l = tex.shape[:2]
    x = uv[..., 0] * l - 0.5; y = uv[..., 1] * h - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    g = lambda i, j: tex[j % h, i % l]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy

def reduit(a, k):
    h, l = a.shape[:2]; return a[:h // k * k, :l // k * k].reshape(h // k, k, l // k, k, -1).mean((1, 3))

def flou(a, r):
    """flou en boîte séparable répété 2 fois, rayon r pixels"""
    if r < 1: return a
    for _ in range(2):
        for ax in (0, 1):
            p = np.concatenate([np.repeat(a.take([0], ax), r + 1, ax), a, np.repeat(a.take([-1], ax), r, ax)], ax).cumsum(ax, dtype=np.float64)
            n = a.shape[ax]; a = ((p.take(range(2 * r + 1, 2 * r + 1 + n), ax) - p.take(range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return a

def srgb(x): x = np.clip(x, 0, None); return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
def lin(x): x = np.clip(x, 0, 1); return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def hexa(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
