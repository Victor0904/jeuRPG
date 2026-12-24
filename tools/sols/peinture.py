"""Boîte à peindre : toile torique (tout ce qu'on y pose se raccorde aux bords), bruit, cellules, coups de pinceau.

Tout est peint en 2048² puis réduit en 1024². Les couleurs sont en sRGB 0..1, le relief en 0..1.
"""
import numpy as np, cv2

N, OUT = 2048, 1024
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)


def coul(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def melange(a, b, t):
    if np.ndim(t) == 2 and np.ndim(a) != 2 and np.ndim(b) != 2:
        t = t[..., None]
    return a + (b - a) * t


def flou(a, s):
    """Flou gaussien torique."""
    p = int(s * 3) + 2
    b = cv2.copyMakeBorder(a, p, p, p, p, cv2.BORDER_WRAP)
    return cv2.GaussianBlur(b, (0, 0), s)[p:-p, p:-p]


def _poids(k):
    """Matrice N × k d'interpolation cubique (B-spline) torique : exacte, contrairement à cv2.remap qui arrondit au 1/32 de case."""
    u = (np.arange(N) + .5) * k / N - .5; i = np.floor(u).astype(int); f = (u - i).astype(np.float32)
    w = np.zeros((N, k), np.float32); l = np.arange(N)
    for d, p in ((-1, (1 - f) ** 3 / 6), (0, (3 * f ** 3 - 6 * f ** 2 + 4) / 6), (1, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6), (2, f ** 3 / 6)):
        np.add.at(w, (l, (i + d) % k), p)
    return w


def bruit(f, graine, octaves=4, gain=.5, fy=None):
    """Bruit torique 0..1 : f périodes sur la largeur (fy sur la hauteur), contraste étalé."""
    r = np.random.default_rng(graine)
    s = np.zeros((N, N), np.float32); a = 1.
    for o in range(octaves):
        kx, ky = f << o, (fy or f) << o
        s += a * (_poids(ky) @ r.normal(size=(ky, kx)).astype(np.float32) @ _poids(kx).T)
        a *= gain
    lo, hi = np.percentile(s, (1, 99))
    return np.clip((s - lo) / (hi - lo), 0, 1).astype(np.float32)


def deforme(amp, f, graine, *images):
    """Déplace des images par le même bruit torique (bords irréguliers, faits main). Les entiers restent nets."""
    mx = ((X + (bruit(f, graine, 3) - .5) * amp) % N).astype(np.float32); my = ((Y + (bruit(f, graine + 1, 3) - .5) * amp) % N).astype(np.float32)
    s = [cv2.remap(np.pad(a.astype(np.float32), 1, mode='wrap'), mx + 1, my + 1, cv2.INTER_NEAREST if a.dtype == np.int32 else cv2.INTER_LINEAR).astype(a.dtype) for a in images]
    return s if len(s) > 1 else s[0]


def cellules(kx, ky, graine, jeu=.8, decale=False):
    """Voronoï torique. Renvoie (distance au bord de la cellule en px, id, vecteur au centre en px)."""
    r = np.random.default_rng(graine)
    cx, cy = N / kx, N / ky
    jx = (r.random((ky, kx)).astype(np.float32) - .5) * jeu + .5
    jy = (r.random((ky, kx)).astype(np.float32) - .5) * jeu + .5
    if decale:
        jx += (np.arange(ky) % 2 * .5)[:, None].astype(np.float32)
    gx, gy = np.floor(X / cx).astype(np.int32), np.floor(Y / cy).astype(np.int32)
    best = np.full((N, N), 1e9, np.float32); mx = np.zeros_like(best); my = np.zeros_like(best); ident = np.zeros((N, N), np.int32)
    def centre(i, j):
        a, b = (gx + i) % kx, (gy + j) % ky
        return (gx + i + jx[b, a]) * cx - X, (gy + j + jy[b, a]) * cy - Y, b * kx + a
    vois = [(i, j) for j in range(-2, 3) for i in range(-2, 3)]
    for i, j in vois:
        rx, ry, idc = centre(i, j)
        d = rx * rx + ry * ry
        k = d < best
        best[k] = d[k]; mx[k] = rx[k]; my[k] = ry[k]; ident[k] = idc[k]
    bord = np.full((N, N), 1e9, np.float32)
    for i, j in vois:
        rx, ry, idc = centre(i, j)
        ex, ey = rx - mx, ry - my
        l = np.sqrt(ex * ex + ey * ey)
        d = np.where(l > 1, (.5 * (mx + rx) * ex + .5 * (my + ry) * ey) / np.maximum(l, 1), 1e9)
        np.minimum(bord, d, out=bord)
    return bord, ident, mx, my


def taille(kx, ky, graine, pente=1., cotes=7, plat=.35, decale=True):
    """Roche taillée : chaque bloc est un solide convexe à `cotes` facettes planes, le plus haut l'emporte.
    Renvoie (hauteur, id du bloc visible). Hauteur en cases, ~0..1."""
    r = np.random.default_rng(graine)
    cx, cy = N / kx, N / ky
    jx, jy = r.random((ky, kx)).astype(np.float32), r.random((ky, kx)).astype(np.float32)
    if decale: jx += (np.arange(ky) % 2 * .5)[:, None].astype(np.float32)
    z0 = (r.random((ky, kx)) * .55).astype(np.float32)
    ang = np.sort(r.random((ky, kx, cotes)) * .7 + np.arange(cotes), 2) * 2 * np.pi / cotes
    raide = pente * (.55 + 1.1 * r.random((ky, kx, cotes)))
    fx, fy = (np.cos(ang) * raide).astype(np.float32), (np.sin(ang) * raide).astype(np.float32)
    tx, ty = ((r.random((ky, kx)) - .5) * plat).astype(np.float32), ((r.random((ky, kx)) - .5) * plat).astype(np.float32)
    gx, gy = np.floor(X / cx).astype(np.int32), np.floor(Y / cy).astype(np.int32)
    h = np.full((N, N), -9, np.float32); ident = np.zeros((N, N), np.int32)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = (gx + i) % kx, (gy + j) % ky
            rx, ry = X / cx - (gx + i + jx[b, a]), Y / cy - (gy + j + jy[b, a])
            e = np.zeros((N, N), np.float32)
            for k in range(cotes): np.maximum(e, rx * fx[b, a, k] + ry * fy[b, a, k], out=e)
            z = z0[b, a] + rx * tx[b, a] + ry * ty[b, a] - np.maximum(e - .22, 0)
            v = z > h; h[v] = z[v]; ident[v] = (b * kx + a)[v]
    return h, ident


def par_cellule(ident, graine, n=None):
    """Une valeur aléatoire 0..1 par cellule."""
    r = np.random.default_rng(graine).random(int(ident.max()) + 1).astype(np.float32)
    return r[ident]


class Toile:
    """Couleur + relief. pose() dessine un polygone convexe en le répétant de l'autre côté des bords."""
    def __init__(self, col, h):
        self.c = np.ascontiguousarray(np.broadcast_to(col, (N, N, 3)).astype(np.float32).copy())
        self.h = np.broadcast_to(np.float32(h), (N, N)).astype(np.float32).copy()

    def pose(self, pts, col, h=None):
        x0, y0 = pts.min(0); x1, y1 = pts.max(0)
        c = (float(col[0]), float(col[1]), float(col[2]))
        for ox in (0, N if x0 < 0 else 0, -N if x1 >= N else 0) if (x0 < 0 or x1 >= N) else (0,):
            for oy in (0, N if y0 < 0 else 0, -N if y1 >= N else 0) if (y0 < 0 or y1 >= N) else (0,):
                p = np.round(pts + (ox, oy)).astype(np.int32)
                cv2.fillConvexPoly(self.c, p, c)
                if h is not None:
                    cv2.fillConvexPoly(self.h, p, float(h))


def coups(t, cible, n, long, larg, angle, graine, jit=.05, poils=3, bombe=0.):
    """Repeint la toile par n coups de pinceau : couleur prise dans `cible`, sens donné par `angle`.
    Chaque coup est fait de quelques poils parallèles à la teinte à peine différente."""
    r = np.random.default_rng(graine)
    px, py = r.random(n) * N, r.random(n) * N
    L = long * (.6 + .8 * r.random(n)); W = larg * (.6 + .8 * r.random(n))
    for i in range(n):
        ix, iy = int(px[i]), int(py[i])
        a = angle[iy, ix] + r.normal() * .22
        ca, sa = np.cos(a), np.sin(a)
        c = cible[iy, ix] * (1 + r.normal() * jit) + r.normal(size=3) * jit * .25
        h0 = t.h[iy, ix]
        w = W[i] / poils
        for k in range(poils):
            o = (k - (poils - 1) / 2) * w
            l0, l1 = -L[i] * (.42 + .1 * r.random()), L[i] * (.42 + .1 * r.random())
            q = np.array([[l0, -w * .3], [l0 * .6, -w * .62], [l1 * .7, -w * .62], [l1, -w * .1], [l1 * .7, w * .62], [l0 * .6, w * .62], [l0, w * .3]], np.float32)
            q[:, 1] += o
            p = np.stack([ix + q[:, 0] * ca - q[:, 1] * sa, iy + q[:, 0] * sa + q[:, 1] * ca], 1)
            t.pose(p, np.clip(c * (1 + (k - 1) * jit * .5 + r.normal() * jit * .35), 0, 1), h0 + bombe * (r.random() - .3) if bombe else None)


def brin(t, x, y, a, long, larg, bas, haut, h0, h1, courbe, seg=4):
    """Brin d'herbe : ruban effilé, sombre au pied, clair à la pointe."""
    u = np.linspace(0, 1, seg + 1)
    ang = a + courbe * u
    pas = long / seg
    cx = x + np.concatenate([[0], np.cumsum(np.cos(ang[:-1]) * pas)]); cy = y + np.concatenate([[0], np.cumsum(np.sin(ang[:-1]) * pas)])
    w = larg * .5 * (1 - u ** 1.6) + .4
    nx, ny = -np.sin(ang) * w, np.cos(ang) * w
    for i in range(seg):
        k = (i + .5) / seg
        t.pose(np.array([[cx[i] - nx[i], cy[i] - ny[i]], [cx[i + 1] - nx[i + 1], cy[i + 1] - ny[i + 1]],
                         [cx[i + 1] + nx[i + 1], cy[i + 1] + ny[i + 1]], [cx[i] + nx[i], cy[i] + ny[i]]], np.float32),
               bas + (haut - bas) * k, h0 + (h1 - h0) * k)


def galet(t, x, y, r0, col, h0, rng, aplat=.75):
    """Petit caillou peint : ombre portée, corps, lumière en haut à gauche."""
    n = 9; a = np.linspace(0, 2 * np.pi, n, endpoint=False) + rng.random() * 6
    rr = r0 * (.82 + .3 * rng.random(n)); rot = rng.random() * np.pi
    q = np.stack([np.cos(a) * rr, np.sin(a) * rr * aplat], 1)
    q = q @ np.array([[np.cos(rot), np.sin(rot)], [-np.sin(rot), np.cos(rot)]])
    q = cv2.convexHull(q.astype(np.float32))[:, 0]
    c0 = np.array([x, y], np.float32)
    t.pose(c0 + q * 1.1 + r0 * .2, col * .42, h0 * .6)
    for k, (s, d, l) in enumerate([(1, 0, .72), (.86, -.07, .92), (.62, -.16, 1.1), (.32, -.26, 1.27)]):
        t.pose(c0 + q * s + d * r0, np.clip(col * l, 0, 1), h0 + (.06 + .07 * k) * min(1, r0 / 26))


def kuwahara(c, r):
    """Filtre de Kuwahara : aplats de peinture aux bords francs."""
    p = 2 * r + 2
    a = cv2.copyMakeBorder(c.astype(np.float32), p, p, p, p, cv2.BORDER_WRAP)
    g = a.mean(2)
    k = r + 1
    m = cv2.blur(a, (k, k)); mg = cv2.blur(g, (k, k)); v = cv2.blur(g * g, (k, k)) - mg * mg
    best = None
    for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        sx, sy = dx * (r // 2 + r % 2), dy * (r // 2 + r % 2)
        mm, vv = np.roll(m, (-sy, -sx), (0, 1)), np.roll(v, (-sy, -sx), (0, 1))
        if best is None: best, bv = mm.copy(), vv.copy()
        else:
            q = vv < bv; best[q] = mm[q]; bv[q] = vv[q]
    return best[p:-p, p:-p]


def normale(h, force):
    """Normale (repère texture, y vers le bas de l'image) d'un relief 0..1 de `force` pixels de haut."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * force
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * force
    l = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return -dx * l, -dy * l


def modele(c, h, force=60, k=.35, ao=.5, s=10):
    """Lumière peinte dans la matière : haut-gauche clair, creux sombres et un peu froids."""
    nx, ny = normale(flou(h, 2), force)
    l = (-nx * .7 - ny * .7) * k
    creux = np.clip((flou(h, s) - h) * 4, -.5, 1) * ao
    c = c * (1 + l - creux)[..., None]
    return np.clip(c + np.clip(l, 0, 1)[..., None] * coul('#ffe9bd') * .12, 0, 1)
