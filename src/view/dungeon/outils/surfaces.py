# Surfaces peintes des donjons : python surfaces.py [nom…] → public/assets/donjon/surfaces/<nom>.c.webp (couleur, alpha = hauteur) et <nom>.n.webp (normale xy, rugosité).
# Tout se répète sans couture. Les briques, le bois et l'enduit partent des textures Quaternius (CC0) ; le reste est calculé puis « peint » : arêtes claires, creux sombres, coups de brosse.
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N = 1024
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.normpath(os.path.join(ICI, '../../../..'))
SRC = os.path.join(RACINE, 'assets-src/village/Textures'); OUT = os.path.join(RACINE, 'public/assets/donjon/surfaces')
os.makedirs(OUT, exist_ok=True)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N
fx = np.fft.fftfreq(N)[:, None]; fy = np.fft.rfftfreq(N)[None, :]; F2 = fx**2 + fy**2

def flou(a, s): return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * F2), s=(N, N)).astype(np.float32)
def norme(a, lo=0., hi=1., p=0.3):
    q, r = np.percentile(a, p), np.percentile(a, 100 - p); return np.clip((a - q) / (r - q), 0, 1) * (hi - lo) + lo
def lisse(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bruit(c, graine, oct=4, ay=1.0, gain=0.5):
    """bruit de valeur périodique ; c = cellules par tuile, ay = étirement vertical"""
    r = np.random.default_rng(graine); s = np.zeros((N, N), np.float32); w = 1.
    for o in range(oct):
        cx = int(c * 2**o); cy = max(1, int(round(cx * ay))); g = r.random((cy, cx)).astype(np.float32)
        u, v = X * cx, Y * cy; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b)
        q = lambda di, dj: g[(j + dj) % cy, (i + di) % cx]
        s += w * ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b); w *= gain
    return norme(s, -1, 1)
def cellules(c, graine, jit=0.9, warp=0., ay=1., fw=5):
    """Voronoï périodique : F1, F2, identifiant 0..1, vecteur vers le germe"""
    r = np.random.default_rng(graine); cy = max(1, int(round(c * ay))); P = r.random((cy, c, 2)).astype(np.float32) * jit + (1 - jit) / 2; I = r.random((cy, c)).astype(np.float32)
    u, v = X * c, Y * cy
    if warp: u = u + warp * bruit(fw, graine + 1, 3); v = v + warp * bruit(fw, graine + 2, 3)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); f1 = np.full((N, N), 9., np.float32); f2 = f1.copy(); ident = np.zeros((N, N), np.float32); dx = ident.copy(); dy = ident.copy()
    for a in range(-2, 3):
        for b in range(-2, 3):
            p = P[(j + b) % cy, (i + a) % c]; ex = i + a + p[..., 0] - u; ey = j + b + p[..., 1] - v; d = np.sqrt(ex * ex + ey * ey); m = d < f1
            f2 = np.where(m, f1, np.minimum(f2, d)); ident = np.where(m, I[(j + b) % cy, (i + a) % c], ident); dx = np.where(m, ex, dx); dy = np.where(m, ey, dy); f1 = np.where(m, d, f1)
    return f1, f2, ident, dx, dy
def facettes(c, graine, pente=1., warp=0.25, ay=1., bombe=.75):
    """roche taillée : maximum de plans inclinés, un par germe"""
    r = np.random.default_rng(graine); cy = max(1, int(round(c * ay))); P = r.random((cy, c, 2)).astype(np.float32); G = (r.random((cy, c, 2)).astype(np.float32) - .5) * 2 * pente; B = r.random((cy, c)).astype(np.float32) * .8
    u = X * c + warp * bruit(c, graine + 1, 3); v = Y * cy + warp * bruit(c, graine + 2, 3); i, j = np.floor(u).astype(int), np.floor(v).astype(int); h = np.full((N, N), -9., np.float32); idt = np.zeros((N, N), np.float32); I = r.random((cy, c)).astype(np.float32)
    for a in range(-2, 3):
        for b in range(-2, 3):
            J, K = (j + b) % cy, (i + a) % c; ex = u - (i + a + P[J, K, 0]); ey = v - (j + b + P[J, K, 1]); q = B[J, K] + G[J, K, 0] * ex + G[J, K, 1] * ey - bombe * (ex * ex + ey * ey); m = q > h; h = np.where(m, q, h); idt = np.where(m, I[J, K], idt)
    return norme(h, p=0.02), idt
def fissures(c, graine, ep=0.03, warp=0.5): f1, f2, *_ = cellules(c, graine, 1., warp); return 1 - lisse(0, ep, f2 - f1)

_brosse = None
def brosse(k=1.):
    """coups de pinceau (Quaternius, CC0), -1..1"""
    global _brosse
    if _brosse is None:
        b = norme(np.asarray(Image.open(os.path.join(SRC, 'T_BrushedNoise.png')).convert('L').resize((N, N), Image.LANCZOS), np.float32), -1, 1)
        for ax, C in ((0, Y), (1, X)): m = lisse(0, .12, np.minimum(C, 1 - C)); b = b * m + np.roll(b, N // 2, ax) * (1 - m)   # raccord sans couture
        _brosse = b
    return _brosse * k
def hexa(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def rampe(t, *c):
    t = np.clip(t, 0, 1) * (len(c) - 1); i = np.minimum(t.astype(int), len(c) - 2); f = (t - i)[..., None]; C = np.stack([hexa(x) for x in c]); return C[i] * (1 - f) + C[i + 1] * f
def normale(h, force):
    """force = profondeur du relief en pixels ; convention OpenGL (vert vers le haut)"""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * force; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * force; z = 1 / np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx * z, gy * z, z], -1)
def ecrit(nom, c, h, n, r):
    c = np.clip(c, 0, 1); h = np.clip(h, 0, 1); a = np.dstack([c, h]); Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, nom + '.c.webp'), quality=86, alpha_quality=80, method=6)
    b = np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(np.broadcast_to(r, h.shape), 0, 1)]); Image.fromarray((b * 255 + .5).astype(np.uint8), 'RGB').save(os.path.join(OUT, nom + '.n.webp'), quality=88, method=6)
def peint(h, c, force=60, rug=.85, arete=.5, creux=.55, trait=.07, lum=.22, s=6):
    """de la hauteur et d'une couleur de base à la surface finie"""
    n = normale(flou(h, .8), force); k = h - flou(h, s); k2 = h - flou(h, s * 4); e = lisse(.02, .16, k); o = lisse(.0, .22, -k) * .6 + lisse(0, .3, -k2) * .6
    ec = np.clip(1 + lum * (n[..., 1] * .9 - n[..., 0] * .45) * 1.2 + trait * brosse() + .05 * bruit(3, 77, 3), .3, 1.6)
    c = c * ec[..., None]; c = c * (1 - creux * np.clip(o, 0, 1))[..., None]; clair = c * 1.25 + np.array([.10, .085, .06]); c = c + (clair - c) * (arete * e)[..., None]
    return c, n, np.clip(rug + .1 * o - .12 * e + .04 * brosse(), .05, 1)

S = {}
def surface(f): S[f.__name__] = f; return f
def quaternius(nom, base, n, r, ech=1):
    c = np.asarray(Image.open(os.path.join(SRC, base)).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 255; m = np.asarray(Image.open(os.path.join(SRC, n)).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 127.5 - 1
    ru = np.asarray(Image.open(os.path.join(SRC, r)).convert('L').resize((N, N), Image.LANCZOS), np.float32) / 255
    # hauteur retrouvée à partir de la normale (Frankot-Chellappa)
    p, q = -m[..., 0] / np.maximum(m[..., 2], .2), m[..., 1] / np.maximum(m[..., 2], .2); wx, wy = 2j * np.pi * fy, 2j * np.pi * fx; d = np.abs(wx)**2 + np.abs(wy)**2; d[0, 0] = 1
    h = np.fft.irfft2((np.conj(wx) * np.fft.rfft2(p) + np.conj(wy) * np.fft.rfft2(q)) / d, s=(N, N)).astype(np.float32); h = norme(h - flou(h, 60))
    return c, h, m, ru
@surface
def brique():
    c, h, m, r = quaternius('brique', 'T_Brick_BaseColor.png', 'T_Brick_Normal.png', 'T_Brick_Roughness.png'); o = lisse(.0, .25, flou(h, 8) - h); c = c * (1 - .45 * o)[..., None] * (1 + .10 * bruit(3, 4, 3))[..., None]; ecrit('brique', c, h, m * 1.15, r)
@surface
def moellon():
    c, h, m, r = quaternius('moellon', 'T_UnevenBrick_BaseColor.png', 'T_UnevenBrick_Normal.png', 'T_UnevenBrick_Roughness.png'); o = lisse(.0, .3, flou(h, 10) - h); ecrit('moellon', c * (1 - .4 * o)[..., None], h, m * 1.15, r)
@surface
def bois():
    t = np.asarray(Image.open(os.path.join(SRC, 'T_WoodTrim_BaseColor.png')).convert('RGB'), np.float32) / 255; nn = np.asarray(Image.open(os.path.join(SRC, 'T_WoodTrim_Normal.png')).convert('RGB'), np.float32) / 127.5 - 1; T = t.shape[0]; r = np.random.default_rng(3)
    c = np.zeros((N, N, 3), np.float32); m = np.zeros((N, N, 3), np.float32); h = np.zeros((N, N), np.float32); H = N // 5
    for k in range(5):
        y0 = int(T * (.02 + r.random() * .10)); dec = int(r.random() * T); b = N - 4 * H if k == 4 else H; bande = np.roll(t, dec, 1)[y0:y0 + int(T * .17)]; bn = np.roll(nn, dec, 1)[y0:y0 + int(T * .17)]
        cc = np.asarray(Image.fromarray((np.clip(bande, 0, 1) * 255).astype(np.uint8)).resize((N, b), Image.LANCZOS), np.float32) / 255; cn = np.dstack([np.asarray(Image.fromarray(bn[..., q]).resize((N, b), Image.BILINEAR)) for q in range(3)])
        v = np.linspace(0, 1, b)[:, None]; bord = lisse(0, .07, np.minimum(v, 1 - v)); joint = int(r.random() * N); d = np.abs((np.arange(N) - joint + N / 2) % N - N / 2)[None, :]; bord = bord * lisse(1, 7, d)
        y = k * H; c[y:y + b] = cc * (.82 + .3 * r.random()) * (.28 + .72 * bord)[..., None]; m[y:y + b] = cn; h[y:y + b] = bord * (.8 + .2 * r.random())
        for cx in (joint - 26, joint + 26): 
            dd = np.hypot((np.arange(N)[None, :] - cx + N / 2) % N - N / 2, (np.arange(b)[:, None] - b * .5)); clou = 1 - lisse(6, 9, dd); c[y:y + b] = c[y:y + b] * (1 - clou[..., None]) + np.array([.2, .19, .19]) * clou[..., None]; h[y:y + b] += clou * .15
    n = normale(flou(h, 1), 26); n = np.dstack([n[..., 0] + m[..., 0] * .8, n[..., 1] + m[..., 1] * .8, n[..., 2]]); ecrit('bois', c * (1 + .06 * brosse())[..., None], h, n, .78 + .1 * (1 - h))
@surface
def taille():  # pierre dressée : statues, piliers, corniches
    h = .5 + .14 * bruit(5, 11, 5) + .05 * bruit(40, 12, 3, .5); cr = fissures(2, 13, .018, .8) * lisse(.0, .5, bruit(3, 14, 3)); tr = np.maximum(0, bruit(22, 15, 2)) ** 3; h = h - .35 * cr - .25 * tr
    c = rampe(.55 + .2 * bruit(3, 16, 3) + .03 * brosse(), '#7f7668', '#91887a', '#a3998a'); ecrit('taille', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 26, .82, .45, .5, .025, .2)))
@surface
def appareil():  # grand appareil : blocs dressés à bossage, un sur deux fendu
    R = 4; v = Y * R; j = np.floor(v).astype(int); r = np.random.default_rng(181); dec = np.array([0, .5, .22, .68])[j % R]; larg = np.array([2, 2, 3, 2])[j % R]; u = (X + dec / 2 + .0015 * bruit(12, 182, 3)) * larg; i = np.floor(u).astype(int) % larg; a, b = u - np.floor(u), v - j + .004 * bruit(12, 183, 3)
    T = r.random((R, 3)); t = T[j % R, i]; q = np.minimum(np.minimum(a, 1 - a) * R / larg, np.minimum(b, 1 - b)); q = np.where(q < .5, q, .5) + .012 * bruit(22, 184, 3); pl = lisse(.012, .035, q); bos = lisse(.05, .13, q); inc = (a - .5) * (T[(j + 1) % R, i] - .5) * .12
    cr = fissures(3, 185, .016, .7) * lisse(.2, .6, bruit(3, 186, 3)) * pl; h = .12 + pl * .42 + bos * .22 + inc + .05 * bruit(9, 187, 4) + .03 * bruit(36, 188, 2) - .28 * cr; c = rampe(t * .7 + .15 + .16 * bruit(5, 189, 3), '#857d70', '#978f81', '#aaa192'); c = c * pl[..., None] + hexa('#453d33') * (1 - pl[..., None])
    ecrit('appareil', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 44, .78, .55, .5, .03, .2)))
@surface
def dalles():  # pavage irrégulier
    f1, f2, i, dx, dy = cellules(5, 21, .75, .16, fw=9); b = f2 - f1; pl = lisse(.015, .14, b + .015 * bruit(30, 22, 2)); bomb = lisse(0, .6, b) * .25; inc = (dx * (i - .5) + dy * ((i * 7.3) % 1 - .5)) * .35
    cr = fissures(3, 23, .02, .7) * lisse(.1, .6, bruit(4, 24, 3)) * pl; h = .15 + pl * (.6 + bomb * .4 + inc + .10 * (i - .5)) + .05 * bruit(14, 25, 4) - .25 * cr; t = i * .75 + .25 * ((i * 13.7) % 1) + .18 * bruit(5, 26, 3)
    c = rampe(t, '#6b655c', '#7f776a', '#8f8678', '#75706a'); j = rampe(.5 + .5 * bruit(20, 27, 3), '#3a3127', '#51453a'); c = j * (1 - pl[..., None]) + c * pl[..., None]; ecrit('dalles', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 46, .78, .6, .5, .09, .22)))
@surface
def carreaux():  # grandes dalles régulières, coins éclatés
    G = [(0, 0, 2, 2), (2, 0, 1, 1), (3, 0, 1, 2), (2, 1, 1, 1), (0, 2, 1, 1), (1, 2, 2, 1), (3, 2, 1, 1), (0, 3, 1, 1), (1, 3, 1, 1), (2, 3, 2, 1)]; d = np.full((N, N), -1., np.float32); i = np.zeros((N, N), np.float32); r = np.random.default_rng(31); u = X * 4 + .012 * bruit(12, 32, 3); v = Y * 4 + .012 * bruit(12, 33, 3); inc = np.zeros((N, N), np.float32)
    for (x, y, w, hh) in G:
        q = np.minimum(np.minimum(u - x, x + w - u), np.minimum(v - y, y + hh - v)); q = np.where(q > 0, np.minimum(q, .9 * (np.hypot(np.minimum(u - x, x + w - u), np.minimum(v - y, y + hh - v)) - .06)), q); m = q > d; d = np.where(m, q, d); k = r.random(); i = np.where(m, k, i); a, b = r.random(2) - .5; inc = np.where(m, (u - x - w / 2) * a * .10 + (v - y - hh / 2) * b * .10, inc)
    pl = lisse(.01, .055, d + .012 * bruit(26, 34, 2)); cr = fissures(3, 35, .016, .7) * lisse(.15, .55, bruit(3, 36, 3)) * pl; h = .15 + pl * (.7 + inc) + .045 * bruit(12, 37, 4) - .3 * cr; t = i * .7 + .22 * bruit(5, 38, 4) + .2
    c = rampe(t, '#6e685e', '#857d70', '#978e7f'); c = c * pl[..., None] + hexa('#3b332a') * (1 - pl[..., None]); ecrit('carreaux', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 40, .74, .6, .5, .10, .2)))
@surface
def terre():
    a = bruit(5, 41, 5); f1, f2, i, dx, dy = cellules(13, 42, .95, .1); k = lisse(-.1, .5, bruit(4, 48, 3)) * (i > .35); R = (.2 + .3 * ((i * 9.1) % 1)) * k + 1e-3; ang = np.abs(np.cos(np.arctan2(dy, dx) * 2 + i * 40)) * .28 + .86; g = np.minimum(1, 1.5 * np.sqrt(np.clip(1 - (f1 * ang / R) ** 2, 0, 1))) * (.6 + .4 * ((i * 3.7) % 1)); f1b, _, ib, *_ = cellules(38, 43, .9); gb = (ib > .82) * np.sqrt(np.clip(1 - (f1b / .34) ** 2, 0, 1))
    h = .38 + .2 * a + .06 * bruit(24, 44, 3) + .32 * g + .12 * gb * (g < .05); c = rampe(.5 + .45 * a + .1 * brosse(), '#4c3a28', '#64503a', '#7a644a'); p = rampe((i * 5.3) % 1, '#6e655a', '#8a8072', '#7b6a55'); m = lisse(.05, .3, g)[..., None]; c = c * (1 - m) + p * m; m = (lisse(.1, .5, gb) * (g < .05))[..., None] * .7; c = c * (1 - m) + hexa('#857762') * m
    ecrit('terre', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 44, .92, .4, .6, .10, .2)))
def _roche(g, cs, force=95, c0=3, ay=1., rug=.82, arete=.75):
    a, i = facettes(c0, g, 1.45, .12, ay, .85); b, ib = facettes(c0 * 3, g + 1, 1.45, .12, ay, .85); d, _ = facettes(c0 * 9, g + 2, 1.2, .2, ay); cr = fissures(c0 * 2, g + 3, .035, .22) * lisse(.0, .45, bruit(4, g + 5, 3)); h = norme(a * 1.0 + b * .62 + d * .08 - cr * .12, p=.05)
    t = h * .5 + .25 * ib + .2 * i + .12 * bruit(4, g + 4, 3) + .05 * brosse(); c = rampe(t, *cs); return h, *peint(h, c, force, rug, arete, .55, .09, .30, 5)
@surface
def roche(): h, c, n, r = _roche(51, ['#4d463e', '#6a6157', '#807668', '#958a79']); ecrit('roche', c, h, n, r)
@surface
def eclats(): h, c, n, r = _roche(61, ['#1f1c20', '#2f2b30', '#413b40', '#5a5156'], 120, 4, .7, .32, .9); ecrit('eclats', c, h, n, r)
@surface
def strates():
    w = bruit(2, 71, 4) * .035 + bruit(9, 72, 3) * .012; v = (Y + w) % 1; r = np.random.default_rng(73); lim = np.sort(np.r_[0, r.random(9) * .96 + .02]); i = np.searchsorted(lim, v, 'right') - 1; hi = r.random(10); bas = lim[i]; haut = np.r_[lim, 1.][i + 1]; q = (v - bas) / np.maximum(haut - bas, 1e-3)
    a, ia = facettes(4, 74, 1., .3, .8); b, ib = facettes(12, 75, 1.2, .3, .7); h = norme(hi[i] * .55 + lisse(0, .12, q) * lisse(1, .8, q) * .3 + a * .5 + b * .22, p=.05); c = rampe(hi[(i + 3) % 10] * .7 + .25 * ib + .1 * bruit(4, 76, 3), '#7d5a3f', '#a27a54', '#bf9a6c', '#8f6646'); ecrit('strates', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 85, .88, .65, .5, .09, .28, 5)))
@surface
def glace():
    a, i = facettes(3, 81, .9, .35); b, ib = facettes(8, 82, 1., .3); h = norme(a + b * .25, p=.05); v1 = fissures(2, 83, .022, .7) * .6; v2 = fissures(5, 84, .02, .6) * .22; v = np.clip(v1 + v2, 0, 1); t = .55 * h + .25 * i + .2 * bruit(3, 85, 4); c = rampe(t, '#33607f', '#4d86a8', '#7db4cf', '#a9d4e4'); c = c + (hexa('#e4f4f8') - c) * (.55 * v)[..., None]; bul = lisse(.55, .9, bruit(30, 86, 2)) * .25; c = c + bul[..., None] * .4
    c, n, r = peint(h, c, 60, .22, .7, .25, .06, .25, 6); ecrit('glace', c, h, n, np.clip(r + .35 * v, .1, 1))
@surface
def basalte():  # croûte de lave : les fissures (hauteur faible) peuvent luire
    f1, f2, i, dx, dy = cellules(4, 91, .9, .35, fw=6); b = f2 - f1; g1, g2, j, *_ = cellules(11, 92, .9, .3); pl = lisse(.02, .16, b); pl2 = lisse(.0, .12, g2 - g1); a, _ = facettes(8, 93, 1.1, .3); h = .08 + pl * (.45 + .28 * pl2 * a + .1 * i + .1 * a) + .03 * bruit(24, 94, 3) * pl
    c = rampe(.4 * a + .3 * i + .2 * j, '#29242480'[:7], '#3a3432', '#4d4541'); ecrit('basalte', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 70, .85, .55, .4, .08, .25)))
@surface
def ecorce():
    w = .05 * bruit(4, 101, 4); f1, f2, i, *_ = cellules(9, 102, .9, .5, .22, 6); b = lisse(.0, .35, f2 - f1); l = bruit(26, 103, 4, .12); h = norme(b * .65 + l * .16 + .15 * bruit(5, 104, 3, .4) + w); mo = lisse(.15, .7, bruit(4, 105, 4)) ; c = rampe(h * .8 + .2 * i, '#33261a', '#553f2a', '#775b3d', '#8f7350'); c = c + (hexa('#5c6b30') - c) * (.45 * mo * lisse(.4, .9, h))[..., None]; ecrit('ecorce', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 75, .9, .55, .6, .06, .22, 5)))
@surface
def mousse():
    r = np.random.default_rng(111); im = Image.new('L', (N, N), 0); co = Image.new('L', (N, N), 0); d = ImageDraw.Draw(im); e = ImageDraw.Draw(co)
    for k in range(5200):
        x, y, a, L, t = r.random() * N, r.random() * N, r.random() * 6.28, 9 + r.random() * 17, r.random(); w = L * .34; h = int(60 + 195 * k / 5200); u = np.array([np.cos(a), np.sin(a)]); p = np.array([-u[1], u[0]]); P = [u * L, u * L * .25 + p * w, -u * L, u * L * .25 - p * w]
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -40 < x + ox < N + 40 and -40 < y + oy < N + 40: Q = [(q[0] + x + ox, q[1] + y + oy) for q in P]; d.polygon(Q, fill=h); e.polygon(Q, fill=int(255 * t))
    h = flou(np.asarray(im, np.float32) / 255, 1.2); t = np.asarray(co, np.float32) / 255; g = bruit(4, 112, 4); h = norme(h + .25 * g); c = rampe(h * .55 + t * .35 + .15 * g, '#26301a', '#3c4a22', '#566429', '#75803a'); m = lisse(.86, .9, t)[..., None]; c = c * (1 - m * .7) + hexa('#8a6a34') * m * .7; ecrit('mousse', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 34, .92, .35, .6, .06, .2, 5)))
@surface
def marbre():
    G = 3; u, v = X * G, Y * G; i, j = np.floor(u), np.floor(v); a, b = u - i, v - j; losange = np.abs(a - .5) + np.abs(b - .5); coin = np.minimum(np.abs(a - np.round(a)), 9) + np.abs(b - np.round(b)); pet = coin < .17; bord = np.where(pet, .17 - coin, np.minimum(np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)), (coin - .17) * .7)); pl = lisse(.004, .022, bord + .003 * bruit(20, 121, 2)); idc = (np.sin(i * 12.9 + j * 78.2) * 43758.5) % 1
    ve = np.abs(bruit(3, 122, 5) + .35 * bruit(9, 123, 3)); ve = 1 - lisse(0, .09, ve); cr = fissures(3, 124, .014, .7) * lisse(.2, .6, bruit(3, 125, 3)); h = .2 + pl * (.72 + .05 * (idc - .5)) + .02 * bruit(8, 126, 4) - .3 * cr; c = rampe(.55 + .3 * bruit(4, 127, 4) + .25 * (idc - .5), '#9fa79d', '#bcc1b3', '#d3d3c3'); c = c - ve[..., None] * np.array([.16, .13, .13]); c = np.where(pet[..., None], hexa('#2f6466') * (1 + .15 * bruit(9, 128, 3))[..., None], c); c = c * pl[..., None] + hexa('#4a5348') * (1 - pl[..., None])
    ecrit('marbre', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 24, .32, .4, .5, .05, .12)))
@surface
def mosaique():  # vagues de tesselles
    G = 40; cy = np.sin(X * 2 * np.pi * 4) * .022; u, v = X * G, (Y + cy) * G; i, j = np.floor(u).astype(int), np.floor(v).astype(int); r = np.random.default_rng(131); jit = r.random((G, G)); a, b = u - i, v - j; bord = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); pl = lisse(.05, .16, bord); idc = jit[j % G, i % G]; bande = (j % G) // 5
    pal = np.stack([hexa(x) for x in ['#1f4f58', '#2f7a7c', '#58a59a', '#cfc7a4', '#c9963f', '#2a5f70', '#7fb8a8', '#1b3b48']]); c = pal[bande % 8] * (.78 + .44 * idc)[..., None]; manq = (r.random((G, G)) < .04)[j % G, i % G]; pl = np.where(manq, .1, pl); h = .2 + pl * (.6 + .18 * idc) + .02 * bruit(9, 132, 3); c = c * pl[..., None] + hexa('#57503f') * (1 - pl[..., None]); ecrit('mosaique', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 20, .35, .35, .4, .05, .12, 4)))
@surface
def glyphes():
    r = np.random.default_rng(141); im = Image.new('L', (N * 2, N * 2), 0); d = ImageDraw.Draw(im); M = N * 2
    def signe(x, y, s, k):
        L = max(6, int(s * .07)); P = lambda *q: [(x + a * s, y + b * s) for a, b in q]
        if k == 0: d.ellipse(P((-.34, -.42), (.34, .12)), outline=255, width=L); d.line(P((0, .1), (0, .46)), fill=255, width=L); d.line(P((-.26, .26), (.26, .26)), fill=255, width=L)
        elif k == 1: d.arc(P((-.44, -.3), (.44, .34)), 200, 340, 255, L); d.arc(P((-.44, -.36), (.44, .22)), 20, 160, 255, L); d.ellipse(P((-.12, -.14), (.12, .1)), fill=255); d.line(P((-.1, .18), (-.18, .46)), fill=255, width=L); d.line(P((.1, .16), (.34, .38)), fill=255, width=L)
        elif k == 2: d.polygon(P((-.1, -.42), (.12, -.34), (.1, -.1), (.42, .2), (.36, .26), (.02, .12), (-.06, .34), (-.3, .1), (-.16, -.1)), fill=255); d.line(P((-.04, .3), (-.04, .46)), fill=255, width=L)
        elif k == 3:
            for q in (-.24, 0, .24): d.line(P(*[(-.42 + .12 * z, q + (.07 if z % 2 else -.07)) for z in range(8)]), fill=255, width=L, joint='curve')
        elif k == 4: d.ellipse(P((-.2, -.1), (.2, .36)), fill=255); d.ellipse(P((-.12, -.3), (.12, -.08)), fill=255); [d.line(P((0, .05 + q), (.4 * z, -.12 + q * 1.8)), fill=255, width=L) for z in (-1, 1) for q in (0, .1, .2)]; d.ellipse(P((-.13, -.5), (.13, -.3)), outline=255, width=L)
        elif k == 5: d.rectangle(P((-.36, -.36), (.36, .36)), outline=255, width=L); d.rectangle(P((-.12, -.12), (.12, .36)), outline=255, width=L)
        elif k == 6: d.polygon(P((-.38, .38), (0, -.4), (.38, .38)), outline=255, width=L); d.line(P((-.2, .1), (.2, .1)), fill=255, width=L)
        else: d.ellipse(P((-.3, -.3), (.3, .3)), outline=255, width=L); d.ellipse(P((-.08, -.08), (.08, .08)), fill=255); [d.line(P((np.cos(t) * .32, np.sin(t) * .32), (np.cos(t) * .46, np.sin(t) * .46)), fill=255, width=L) for t in np.arange(8) * np.pi / 4]
    for q in range(4):
        y0 = q * M // 4; d.rectangle([0, y0, M, y0 + 12], fill=255); d.rectangle([0, y0 + 26, M, y0 + 32], fill=200)
        for k in range(6): signe((k + .5) * M / 6 + (r.random() - .5) * 20, y0 + M / 8 + 14, M / 7.4, int(r.integers(8))); d.rectangle([k * M // 6 - 3, y0 + 50, k * M // 6 + 3, y0 + M // 4 - 26], fill=170)
    g = flou(np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255, 1.3); us = lisse(-.75, .15, bruit(4, 142, 4)); g = g * us; a = bruit(5, 143, 5); cr = fissures(3, 144, .018, .8) * lisse(.2, .6, bruit(3, 145, 3)); h = .72 + .07 * a - .42 * g - .3 * cr; c = rampe(.5 + .35 * a + .1 * brosse(), '#a08258', '#bd9d6c', '#d2b583'); pig = rampe(.5 + .5 * bruit(3, 146, 1), '#2f6f78', '#a8512e', '#2f6f78'); c = c + (pig - c) * (.6 * g * lisse(-.3, .4, bruit(6, 147, 3)))[..., None]
    ecrit('glyphes', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 40, .84, .55, .5, .08, .2, 4)))
@surface
def metal():
    G = 2; u, v = X * G, Y * G * 2; j = np.floor(v); u = u + .5 * (j % 2); i = np.floor(u); a, b = u - i, v - j; idc = (np.sin(i % G * 12.9 + j % 4 * 78.2) * 43758.5) % 1; bord = np.minimum(np.minimum(a, 1 - a) * 2, np.minimum(b, 1 - b)); pl = lisse(.01, .045, bord); riv = np.zeros((N, N), np.float32)
    for rx in (.07, .36, .64, .93):
        for ry in (.12, .88): dd = np.hypot((a - rx) * 2, b - ry); riv = np.maximum(riv, np.sqrt(np.clip(1 - (dd / .055) ** 2, 0, 1)))
    co = .07 * bruit(7, 151, 3) + .03 * bruit(28, 152, 2); h = .3 + pl * .35 + co + riv * .3; ro = lisse(.25, .85, bruit(4, 153, 5) + .5 * (1 - lisse(0, .12, bord))); c = rampe(.5 * idc + .3 + .2 * bruit(6, 154, 3), '#3c3b3d', '#4e4d50', '#64626480'[:7]); c = c + (hexa('#6b3d22') - c) * (.65 * ro)[..., None]; c, n, r = peint(h, c, 34, .42, .8, .55, .07, .2, 4); ecrit('metal', c, h, n, np.clip(r + .35 * ro, .2, 1))
@surface
def neige():
    a = bruit(3, 161, 4); h = .5 + .28 * a + .05 * bruit(14, 162, 3); c = rampe(h + .05 * brosse(), '#9fb6cc', '#c9d9e6', '#eef4f7'); ecrit('neige', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 40, .62, .3, .25, .04, .15, 10)))
@surface
def sable():
    w = .03 * bruit(3, 171, 3); ph = (Y * 13 + X * 3 + w * 30) * 2 * np.pi; o = .5 + .5 * np.sin(ph + .5 * np.sin(ph)); h = .4 + .22 * o * (.5 + .5 * bruit(3, 172, 2)) + .18 * bruit(3, 173, 4) + .03 * bruit(60, 174, 2); c = rampe(.5 + .3 * bruit(4, 175, 4) + .25 * (o - .5), '#9c7748', '#bd9660', '#d8b47e'); ecrit('sable', *(lambda c, n, r: (c, h, n, r))(*peint(h, c, 40, .93, .3, .4, .06, .2, 8)))
@surface
def cristal():
    a, i = facettes(3, 181, 1.3, .1, .5); b, ib = facettes(9, 182, 1.2, .1, .4); h = norme(a + b * .3, p=.05); v = fissures(4, 183, .04, .6) * .6; c = rampe(.6 * h + .25 * i + .2 * ib, '#8a8a8a', '#b5b5b5', '#dcdcdc', '#ffffff'); c = c + v[..., None] * .2; c, n, r = peint(h, c, 60, .16, .9, .3, .05, .25, 5); ecrit('cristal', c, h, n, r)

def garniture(nom, src):
    """textures d'atelier des objets Quaternius (CC0), réduites et rangées comme les autres surfaces (alpha = occlusion, ou découpe du tissu)"""
    P = os.path.join(RACINE, 'assets-src/props/Exports/glTF/T_Trim_' + src); q = lambda s, m: np.asarray(Image.open(P + s + '.png').convert(m).resize((N, N), Image.LANCZOS), np.float32) / 255
    c, o, n = q('_BaseColor', 'RGBA'), q('_ORM', 'RGB'), q('_Normal', 'RGB') * 2 - 1; ecrit(nom, c[..., :3], c[..., 3] if src == 'Cloth' else o[..., 0], n, o[..., 1])
for a, b in (('t_bois', 'Furniture'), ('t_metal', 'Metal'), ('t_props', 'Props'), ('t_tissu', 'Cloth')): S[a] = lambda a=a, b=b: garniture(a, b)

for nom in (sys.argv[1:] or S): S[nom](); print(nom, os.path.getsize(os.path.join(OUT, nom + '.c.webp')) // 1024, os.path.getsize(os.path.join(OUT, nom + '.n.webp')) // 1024, 'Ko', flush=True)
