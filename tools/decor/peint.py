# python tools/decor/peint.py dossier_sortie : matières répétables « peintes à la main » des créations perso/.
# Chaque matière : <nom>.png (couleur), <nom>_n.png (normale OpenGL), <nom>_orm.png (occlusion, rugosité, métal).
import sys, os
import numpy as np
from PIL import Image
N = 1024
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.rfftfreq(N) * N, indexing='ij')
yy, xx = np.meshgrid(np.arange(N) / N, np.arange(N) / N, indexing='ij')

def bruit(seed, f0=4, pente=1.6, ax=1.0, ay=1.0, fmax=400):
    """bruit périodique (FFT), 0..1, étirable : ax > 1 = plus fin en x"""
    r = np.random.default_rng(seed)
    f = np.sqrt((fx / ax) ** 2 + (fy / ay) ** 2)
    a = np.where((f >= f0 * 0.5) & (f < fmax), 1 / np.maximum(f, f0) ** pente, 0)
    n = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(fx.shape)), s=(N, N))
    lo, hi = np.percentile(n, [1, 99]); return np.clip((n - lo) / (hi - lo), 0, 1)

def flou(a, s):
    k = np.exp(-2 * (np.pi * s / N) ** 2 * (fx ** 2 + fy ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * k, s=(N, N))

def deforme(a, dx, dy):
    iy = ((yy + dy) * N).astype(int) % N; ix = ((xx + dx) * N).astype(int) % N
    return a[iy, ix]

def voronoi(seed, n, sx=1.0, sy=1.0, dx=0, dy=0):
    """F1, F2 et numéro de cellule, périodique"""
    r = np.random.default_rng(seed); p = r.random((n, 2))
    X, Y = (xx + dx) % 1, (yy + dy) % 1
    d1 = np.full((N, N), 9.0); d2 = d1.copy(); idc = np.zeros((N, N), int)
    for i, (px, py) in enumerate(p):
        ex = np.abs(X - px); ex = np.minimum(ex, 1 - ex) * sx
        ey = np.abs(Y - py); ey = np.minimum(ey, 1 - ey) * sy
        d = np.sqrt(ex * ex + ey * ey)
        m = d < d1
        d2 = np.where(m, d1, np.minimum(d2, d)); idc = np.where(m, i, idc); d1 = np.where(m, d, d1)
    return d1, d2, idc, r.random(n)

def mix(a, b, t): return a + (b - a) * t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def coul(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
def rampe(t, *cs):
    cs = [coul(c) for c in cs]; t = np.clip(t, 0, 1) * (len(cs) - 1); i = np.clip(t.astype(int), 0, len(cs) - 2); f = (t - i)[..., None]
    a = np.array(cs); return a[i] * (1 - f) + a[i + 1] * f

def ecrit(nom, c, h, force=6.0, rug=0.85, metal=0.0, ao=1.0):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 512 * force; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 512 * force
    # la lumière peinte vient du haut-gauche, comme dans les packs
    lum = np.clip((gx * 0.5 + gy) * 0.35, -0.16, 0.2); c = np.clip(c + lum[..., None] * (0.35 + c), 0, 1)
    n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    creux = np.clip(1 - ao * np.maximum(0, flou(h, 14) - h) * 3.2, 0.25, 1)
    r = np.clip(rug if np.ndim(rug) else np.full((N, N), rug), 0.05, 1); m = np.full((N, N), metal) if np.ndim(metal) == 0 else metal
    sv = lambda a, s: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{out}/{nom}{s}.png')
    sv(c * (0.55 + 0.45 * creux)[..., None], ''); sv(n * 0.5 + 0.5, '_n'); sv(np.dstack([creux, r, m]), '_orm')
    print(nom)

touche = bruit(1, 5, 1.7, ax=0.35, ay=2.0, fmax=110)       # coups de pinceau presque horizontaux
touchev = bruit(2, 5, 1.7, ax=2.2, ay=0.35, fmax=110)      # verticaux
gros, fin = bruit(3, 2, 2.0), bruit(4, 24, 1.4, fmax=160)
w1, w2 = bruit(5, 3, 2.4, fmax=14) - 0.5, bruit(6, 3, 2.4, fmax=14) - 0.5

def facettes(seed, n, warp=0.06, sx=1, sy=1):
    d1, d2, i, v = voronoi(seed, n, sx, sy, w1 * warp, w2 * warp); return d2 - d1, i, v, d1

# roche : grands éclats taillés, neutre (se teinte par sommet)
b, i, v, d = facettes(11, 15, 0.035, 1, 0.7); b2, i2, v2, _ = facettes(12, 46, 0.03, 1, 0.55); vu = ss(0.50, 0.62, bruit(14, 3, 2.0, fmax=12)); vu2 = ss(0.52, 0.66, bruit(15, 4, 2.0, fmax=16))
r = np.random.default_rng(3); plan = lambda n, i, f: np.sin((xx * np.cos(q := r.random(n) * 6.28)[i] + yy * np.sin(q)[i]) * 6.28 * f)     # chaque éclat penche de son côté
lit = ss(0.0, 0.10, np.abs(((yy * 7 + 0.5 * w1 + 0.25 * w2) % 1) - 0.5)); lit = 1 - (1 - lit) * ss(0.48, 0.62, bruit(16, 3, 2.0, fmax=9))        # lits de la pierre, interrompus
h = 0.26 * v[i] + 0.20 * plan(15, i, 1) + 0.10 * v2[i2] + 0.06 * plan(46, i2, 2) + 0.20 * vu * (ss(0, 0.05, b) - 1) + 0.06 * vu2 * (ss(0, 0.04, b2) - 1) + 0.09 * lit + 0.07 * touche + 0.05 * fin
t = 0.40 + 0.26 * (v[i] - 0.5) + 0.16 * (v2[i2] - 0.5) + 0.30 * (touche - 0.5) + 0.34 * (gros - 0.5)
c = rampe(t, '#5a5650', '#7d766e', '#9b9388', '#c3bbab')
ecrit('roche', c * (1 - 0.20 * vu * ss(0.03, 0, b) - 0.12 * (1 - lit))[..., None], flou(h, 1.6), 4.6)

# grès : strates horizontales érodées
st = deforme(yy, 0, 0) + 0.05 * (bruit(21, 1, 2.2) - 0.5) + 0.012 * (bruit(22, 8, 1.4) - 0.5)
ban = np.random.default_rng(5).random(18); k = (st * 18) % 18; ki = k.astype(int) % 18; kf = k - np.floor(k)
v = ban[ki] * (1 - ss(0.8, 1, kf)) + ban[(ki + 1) % 18] * ss(0.8, 1, kf)
h = 0.5 * v + 0.22 * ss(0, 0.16, kf) * ss(1, 0.86, kf) + 0.16 * touche + 0.06 * fin
bv, _, _, _ = facettes(23, 16, 0.12, 1, 0.5); h -= 0.25 * ss(0.02, 0, bv)
c = rampe(0.15 + 0.65 * v + 0.35 * (touche - 0.5) + 0.12 * (fin - 0.5), '#8f4426', '#b9633a', '#d08a52', '#e6b679', '#f0cf98')
ecrit('gres', c, h, 6)

# glace : bleu pâle, fractures blanches, voiles internes
b, i, v, _ = facettes(31, 20, 0.16); b2, i2, v2, _ = facettes(32, 60, 0.14)
h = 0.30 * v[i] + 0.12 * v2[i2] + 0.12 * touchev; fis = ss(0.018, 0.0, b) * 0.9 + ss(0.008, 0, b2) * 0.45
t = 0.25 + 0.4 * v[i] + 0.2 * v2[i2] + 0.35 * (gros - 0.5) + 0.25 * (touchev - 0.5)
c = rampe(t, '#5f9dc0', '#8cc3dc', '#b9e0ee', '#e6f6fb'); c = mix(c, np.ones(3), np.clip(fis, 0, 0.85)[..., None])
ecrit('glace', c, h + 0.1 * fis, 4, 0.16 + 0.3 * fis + 0.12 * touchev, ao=0.4)

# basalte et obsidienne : presque noir, éclats, bulles
b, i, v, _ = facettes(41, 34, 0.08, 1, 0.6); bul, _, _, d = facettes(42, 260, 0.02)
h = 0.35 * v[i] + 0.35 * ss(0, 0.04, b) + 0.16 * touchev + 0.08 * fin - 0.12 * ss(0.014, 0.006, d)
c = rampe(0.2 + 0.45 * v[i] + 0.4 * (touchev - 0.5) + 0.15 * (fin - 0.5), '#1d1b1e', '#2c2a2d', '#403c3e', '#5b5452')
ecrit('basalte', c + (ss(0.05, 0.012, b) * ss(0, 0.012, b))[..., None] * 0.09, h, 7, 0.55 + 0.35 * v[i])

# braise : croûte noire fissurée, lave dans les fentes (émissif : parties saturées)
b, i, v, _ = facettes(51, 40, 0.13); fen = ss(0.045, 0.004, b) * ss(0.25, 0.65, bruit(52, 2, 1.8) + 0.25 * v[i])
h = 0.5 * ss(0.0, 0.07, b) + 0.2 * v[i] + 0.15 * touche + 0.08 * fin
c = rampe(0.2 + 0.4 * v[i] + 0.35 * (touche - 0.5), '#17120f', '#2a211c', '#43362e'); lave = rampe(fen, '#5a1204', '#d8430c', '#ff9a2e', '#ffe08a')
ecrit('braise', mix(c, lave, ss(0.08, 0.4, fen)[..., None]), h, 7, 0.9)

# os : ivoire strié, craquelures brunes
b, _, _, _ = facettes(61, 14, 0.18, 1, 0.22)
h = 0.4 * touchev + 0.25 * gros + 0.12 * ss(0, 0.012, b); t = 0.45 + 0.35 * (touchev - 0.5) + 0.5 * (gros - 0.5)
c = rampe(t, '#a48d68', '#cdb992', '#e6d9b8', '#f5edd6'); c = mix(c, coul('#6d5638'), (ss(0.009, 0, b) * 0.5 * ss(0.5, 0.65, bruit(62, 3, 2.0, fmax=10)))[..., None])
ecrit('os', c, h, 4, 0.7)

# toile : peau tendue, coutures et pièces
b, i, v, _ = facettes(71, 9, 0.04); tr = 0.5 + 0.25 * np.sin(xx * 6.2832 * 128) * np.sin(yy * 6.2832 * 128)
h = 0.25 * gros + 0.2 * touchev + 0.25 * ss(0, 0.02, b) + 0.06 * tr; pt = (ss(0.03, 0.022, b) * ss(0.012, 0.018, b)) * (np.sin((xx + yy) * 6.2832 * 44) > 0.2)
c = rampe(0.3 + 0.3 * v[i] + 0.4 * (touchev - 0.5) + 0.35 * (gros - 0.5), '#6d4f35', '#94714b', '#b8966a', '#d3b88a')
ecrit('toile', mix(c * (0.93 + 0.14 * tr)[..., None], coul('#e9d9b4'), (pt * 0.8)[..., None]), h + 0.15 * pt, 5, 0.9)

# paille : brins tombants
b1, b2_ = bruit(81, 30, 0.7, ax=3.2, ay=0.18), bruit(82, 60, 0.6, ax=3.5, ay=0.25); rang = (yy * 4 + 0.10 * (bruit(83, 10, 1.0, ax=3) - 0.5)) % 1
h = 0.5 * b1 + 0.25 * b2_ + 0.45 * rang; c = rampe(0.12 + 0.5 * b1 + 0.2 * b2_ + 0.25 * rang, '#6b4a1e', '#a67a34', '#d3a850', '#f0d588')
ecrit('paille', c, h, 7, 0.95)

# uni : blanc peint, pour tout ce qui se teinte par sommet (stuc, tissu, bois peint, marbre)
h = 0.16 * touche + 0.20 * gros + 0.04 * fin; t = 0.62 + 0.30 * (touche - 0.5) + 0.35 * (gros - 0.5) + 0.05 * (fin - 0.5)
ecrit('uni', rampe(t, '#d6d1c8', '#e6e2d9', '#f4f1e9', '#ffffff'), h, 2.5, 0.75)

# glyphes : pierre pâle gravée, signes inventés qui luisent (émissif : parties saturées), grille 4 × 4
from PIL import ImageDraw
G = 4; im = Image.new('L', (N * 2, N * 2), 0); dr = ImageDraw.Draw(im); r = np.random.default_rng(17); T = N * 2 // G
for a in range(G):
    for bb in range(G):
        ox, oy = a * T + T / 2, bb * T + T / 2; R = T * 0.30; e = 26
        P = [(ox + R * x, oy + R * y) for x, y in ((0, -1.1), (.75, -.55), (.75, .55), (0, 1.1), (-.75, .55), (-.75, -.55), (0, 0), (0, -.5), (0, .5))]
        gl = [(0, 6), (6, 3)] if (a + bb) % 2 else [(5, 6), (1, 6), (6, 3)]
        gl += [tuple(r.choice(9, 2, replace=False)) for _ in range(3)]
        for p, q in gl:
            dr.line([P[p], P[q]], fill=255, width=e)
            for s in (p, q): dr.ellipse([P[s][0] - e / 2, P[s][1] - e / 2, P[s][0] + e / 2, P[s][1] + e / 2], fill=255)
        if r.random() < 0.6: dr.arc([ox - R * 1.15, oy - R * 1.15, ox + R * 1.15, oy + R * 1.15], *sorted(r.integers(0, 360, 2)), fill=255, width=e - 6)
g = np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.0
b, i, v, _ = facettes(91, 18, 0.10); h = 0.18 * v[i] + 0.12 * touche + 0.2 * ss(0, 0.02, b) - 0.35 * flou(g, 2.5)
c = rampe(0.45 + 0.3 * v[i] + 0.3 * (touche - 0.5), '#6a665f', '#918b80', '#b9b1a2')
ecrit('glyphes', mix(c * (1 - 0.35 * ss(0.05, 0.6, flou(g, 5)))[..., None], coul('#ffc25a'), ss(0.35, 0.8, g)[..., None]), h, 6, 0.85)
