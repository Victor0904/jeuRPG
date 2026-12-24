# Peinture des armures, texel par texel, en unités réelles (mètres). Couleurs en linéaire. Tout le « peint à la main » (arêtes claires,
# creux sombres, lumière d'en haut, touches de pinceau) vient de finit(), à partir de la hauteur sculptée.
import numpy as np
from raster import flou, srgb, lin, hexa
pi = np.pi
#        rugosité, métal, arêtes, touches
MAT = {'acier': (.38, .82, 1.1, .055), 'or': (.33, .85, 1., .06), 'fer': (.5, .75, 1., .08), 'cuir': (.64, 0, .55, .14), 'tissu': (.88, 0, .25, .10), 'soie': (.55, 0, .35, .08), 'fourrure': (.95, 0, .3, .2),
       'os': (.6, 0, .6, .14), 'gemme': (.12, .1, .5, .05), 'maille': (.42, .75, .5, .1), 'bois': (.7, 0, .5, .18), 'ecaille': (.42, .25, .8, .12)}
NEUTRE = 1 / 1.6
def doux(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

class Toile:
    def __init__(s, W, H, w, h, graine=0):
        s.W, s.H, s.w, s.h, s.d = W, H, w, h, (w / W + h / H) / 2; s.rng = np.random.default_rng(graine)
        s.u, s.v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); s.x, s.y = s.u * W, s.v * H; f = lambda v: np.full((h, w), v, np.float32)
        s.coul = np.full((h, w, 3), .2, np.float32); s.haut, s.rug, s.met, s.code, s.lue, s.ar, s.tou = f(0), f(.8), f(0), f(.5), f(0), f(.3), f(.1); s.sale = 0.
    # ── bruits
    def bruit(s, l=.05, etire=(1, 1), oct=3):
        """valeurs lissées, moyenne 0, écart ≈ 1 ; l : taille des taches en mètres"""
        o = np.zeros((s.h, s.w), np.float32); a = 1.
        for k in range(oct):
            nx, ny = max(2, int(s.W / (l * etire[0]) * 2 ** k) + 2), max(2, int(s.H / (l * etire[1]) * 2 ** k) + 2); nx, ny = min(nx, s.w + 2), min(ny, s.h + 2); g = s.rng.standard_normal((ny + 1, nx + 1)); x, y = s.u * (nx - 1), s.v * (ny - 1); i, j = x.astype(int), y.astype(int); p, q = x - i, y - j; p, q = p * p * (3 - 2 * p), q * q * (3 - 2 * q)
            o += a * ((g[j, i] * (1 - p) + g[j, i + 1] * p) * (1 - q) + (g[j + 1, i] * (1 - p) + g[j + 1, i + 1] * p) * q); a *= .55
        return o / 1.1
    def cellules(s, pas, jeu=.8):
        """Voronoï : (distance au bord des cellules, numéro)"""
        nx, ny = int(s.W / pas) + 3, int(s.H / pas) + 3; r = s.rng.random((ny, nx, 2)) * jeu + (1 - jeu) / 2; gx, gy = s.x / pas + 1, s.y / pas + 1; i, j = gx.astype(int), gy.astype(int); d1 = np.full(gx.shape, 9.); d2 = d1.copy(); n = np.zeros(gx.shape, int)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                k, l = np.clip(i + a, 0, nx - 1), np.clip(j + b, 0, ny - 1); d = np.hypot(k + r[l, k, 0] - gx, l + r[l, k, 1] - gy); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); n = np.where(m, l * nx + k, n); d1 = np.where(m, d, d1)
        return (d2 - d1) * pas, n
    # ── poser une matière
    def pose(s, m, mat, c, val=1., h=None, rug=None, lue=None):
        """m : masque 0..1 ; c : '#rrggbb', 't1' ou 't2' (zone teintée, peinte en neutre) ; val : clarté ; h : hauteur ajoutée (m)"""
        m = np.clip(np.broadcast_to(m, s.haut.shape), 0, 1).astype(np.float32); r, me, ar, to = MAT[mat]; k = m[..., None]; col = np.array([NEUTRE] * 3) if c in ('t1', 't2') else lin(hexa(c)); val = np.asarray(val); col = col * (val[..., None] if val.ndim else val)
        s.coul = s.coul * (1 - k) + col * k; mel = lambda a, b: a * (1 - m) + b * m
        s.rug = mel(s.rug, r if rug is None else rug); s.met = mel(s.met, me); s.ar = mel(s.ar, ar); s.tou = mel(s.tou, to); s.code = mel(s.code, {'t1': 1., 't2': 0.}.get(c, .5)); s.lue = mel(s.lue, 0 if lue is None else lue)
        if h is not None: s.haut = s.haut + m * h
        return s
    def fond(s, mat, c, val=1., **k): return s.pose(1., mat, c, val, **k)
    def creuse(s, m, h): s.haut = s.haut - np.clip(m, 0, 1) * h; return s
    def brille(s, m, v=1.): s.lue = np.maximum(s.lue, np.clip(m, 0, 1) * v); return s
    # ── distances (m)
    def bord(s, cotes='bhgd'): return np.minimum.reduce([{'b': s.y, 'h': s.H - s.y, 'g': s.x, 'd': s.W - s.x}[c] for c in cotes])
    def ligne(s, pts, ferme=False):
        """distance à une ligne brisée (points en mètres)"""
        p = np.asarray(pts, float); p = np.concatenate([p, p[:1]]) if ferme else p; d = np.full(s.x.shape, 9.)
        for a, b in zip(p[:-1], p[1:]):
            e = b - a; t = np.clip(((s.x - a[0]) * e[0] + (s.y - a[1]) * e[1]) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.hypot(s.x - a[0] - t * e[0], s.y - a[1] - t * e[1]))
        return d
    def forme(s, pts):
        """distance signée à un polygone (négative dedans)"""
        p = np.asarray(pts, float); d = s.ligne(p, True); c = np.zeros(s.x.shape, bool)
        for a, b in zip(p, np.roll(p, -1, 0)):
            m = (a[1] > s.y) != (b[1] > s.y); q = (b[0] - a[0]) * (s.y - a[1]) / (b[1] - a[1] + 1e-12) + a[0]; c ^= m & (s.x < q)
        return np.where(c, -d, d)
    def px(s, d, l=0.): return np.clip((l - d) * s.d + .5, 0, 1)                # masque net au pixel de « d < l »
    # ── ornements
    def bordure(s, l, mat, c, h=.0018, cotes='bhgd', val=1., liseré=None):
        d = s.bord(cotes); m = s.px(d, l); s.pose(m, mat, c, val); s.haut += m * h * doux(0, .004, np.minimum(d + .003, l - d)); s.haut -= s.px(np.abs(d - l - .0015), .0012) * .0012
        if liseré: e = s.px(np.abs(d - l * .5), l * .11); s.haut -= e * h * .6; s.coul *= (1 - .35 * e)[..., None]
        return s
    def trait(s, pts, l, mat=None, c=None, h=.0012, val=1., ferme=False, lue=None):
        d = pts if isinstance(pts, np.ndarray) and pts.shape == s.x.shape else s.ligne(pts, ferme); m = s.px(d, l / 2)
        if mat: s.pose(m, mat, c, val, lue=lue)
        elif lue: s.brille(m, lue)
        s.haut += h * np.sqrt(np.clip(1 - (d / (l / 2 + 1 / s.d)) ** 2, 0, 1)); return s
    def rivets(s, pts, r=.005, mat='acier', c='#b9bfc6', h=.003, val=1.):
        for x, y in pts:
            d = np.hypot(s.x - x, s.y - y)
            if d.min() > r * 2: continue
            s.coul *= (1 - .45 * doux(r * 1.7, r * .9, d))[..., None]; s.pose(s.px(d, r), mat, c, val); s.haut += h * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))
        return s
    def rang(s, y=None, x=None, pas=.04, dep=.5, r=.005, **k):
        """rivets alignés le long d'une horizontale (y) ou d'une verticale (x)"""
        n = max(1, round((s.W if y is not None else s.H) / pas)); q = (np.arange(n) + dep) / n * (s.W if y is not None else s.H); return s.rivets([(a, y) if y is not None else (x, a) for a in q], r, **k)
    def gemme(s, x, y, r, c, lue=.8, sx=1., sertie='or', cs='#d0a04a'):
        d = np.hypot((s.x - x) / sx, s.y - y) if np.isscalar(r) else None; s.coul *= (1 - .5 * doux(r * 1.9, r * 1.2, d))[..., None]; s.pose(s.px(d, r * 1.34), sertie, cs); s.haut += .0025 * doux(r * 1.45, r * 1.2, d); a = np.arctan2(s.y - y, (s.x - x) / sx); f = np.cos(a * 6 + .4) * .12; g = np.clip(.75 + .55 * ((s.y - y) / r) * -1 + f, .25, 1.6)
        s.pose(s.px(d, r), 'gemme', c, g, lue=lue); s.haut += s.px(d, r) * .002 * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)); e = np.hypot((s.x - x) / sx + r * .3, s.y - y - r * .35); s.coul += (s.px(e, r * .2) * .7)[..., None]; return s
    def couture(s, d, c='#d9c7a0', pas=.012, l=.0022, val=.8):
        """points de couture le long d'une ligne ; d : (distance, abscisse)"""
        d, a = d; m = s.px(np.abs(d), l / 2) * (np.mod(a, pas) < pas * .62); s.creuse(s.px(np.abs(d), l * 1.3), .0008); return s.pose(m, 'tissu', c, val, h=.0012)
    def coutures(s, cotes, dist, **k):
        for c in cotes: s.couture((({'b': s.y, 'h': s.H - s.y, 'g': s.x, 'd': s.W - s.x}[c]) - dist, s.x if c in 'bh' else s.y), **k)
        return s
    # ── surfaces répétées
    def mailles(s, m=1., pas=.013, c='#a9b0b8', val=1.):
        """anneaux de cotte de mailles, rangs décalés"""
        px = max(pas, 5.2 / s.d); j = np.floor(s.y / (px * .62)); X = np.mod(s.x / px + (j % 2) * .5, 1) - .5; Y = np.mod(s.y / (px * .62), 1) - .5; d = np.abs(np.hypot(X, Y * .72 - .05) - .33); h = np.sqrt(np.clip(1 - (d / .19) ** 2, 0, 1)); s.pose(m, 'maille', c, (.22 + .95 * h * (.75 + .5 * (Y + .5))) * val); s.haut += np.clip(m, 0, 1) * h * .0022; return s
    def ecailles(s, m=1., pas=.032, c='t1', mat='ecaille', val=1., pointe=.35, bord=None, ratio=.72, h=.004):
        """rangs qui se recouvrent, arrondis ou en pointe"""
        r = pas * ratio; H = np.zeros(s.x.shape, np.float32); V = H + .3; N = H.astype(int); B = H.copy()
        for dj in (2, 1, 0):                                                      # du rang du dessus vers celui du dessous : le plus bas des écailles recouvre
            j = np.floor(s.y / r) + dj; X = np.mod(s.x / pas + (j % 2) * .5, 1) - .5; Y = (j * r + r * .15 - s.y) / pas                 # 0 en haut de l'écaille, croît vers la pointe
            Y = Y + 0; l = .52 * np.sqrt(np.clip(1 - np.clip((Y - .18) / (.62 + pointe * .5), 0, 1) ** (2 - pointe), 0, 1)); e = l - np.abs(X); d = np.where((Y > -.9) & (Y < .8 + pointe * .5), e, -1); m_ = d > 0
            H = np.where(m_, doux(0, .16, d) * .6 + .4 * doux(-.4, .9, Y), H); V = np.where(m_, .62 + .5 * doux(.95, .0, Y) + .25 * doux(.16, .02, d), V); N = np.where(m_, (np.floor(s.x / pas + (j % 2) * .5) * 7 + j * 13).astype(int), N); B = np.where(m_, doux(.12, .05, d), B)
        V = V * (.86 + .28 * ((N * 7919) % 101) / 101) * (.35 + .65 * doux(0, .25, H)); s.pose(m, mat, c, V * val); s.haut += np.clip(m, 0, 1) * H * h
        if bord: s.pose(np.clip(m, 0, 1) * B, bord[0], bord[1], 1.)
        return s
    def poils(s, c1, c2, l=.05, sens=0.):
        """fourrure peinte : mèches qui tombent"""
        a = s.bruit(.008, (1, l / .008), 2); b = s.bruit(.02, (1, 3), 2); t = np.clip(.5 + .3 * a + .22 * b, 0, 1); s.fond('fourrure', c1); s.pose(t, 'fourrure', c2); s.haut += a * .0016; s.coul *= np.clip(.75 + .3 * a, .3, 1.6)[..., None]; return s
    def plis(s, n=8, f=.12, axe='x', l=.03):
        """plis de tissu : ombres et lumières verticales"""
        b = s.bruit(l, (1, 9) if axe == 'x' else (9, 1), 2); s.haut += b * .0022; s.coul *= (1 + f * np.clip(b, -1.6, 1.6))[..., None]; return s
    def trame(s, f=.05):
        """grain de tissage"""
        if s.d < 380: return s
        g = np.sin(s.x * pi / .0018) * np.sin(s.y * pi / .0018); s.coul *= (1 + f * g)[..., None]; return s
    def fissures(s, pas=.07, l=.0035, lue=1., c='#ff8a2a', m=1.):
        d, _ = s.cellules(pas, .95); d = d + s.bruit(.02) * .0022; k = s.px(d, l) * m; s.creuse(s.px(d, l * 2) * m, .002); s.pose(k, 'gemme', c, 1., lue=lue); return s
    def runes(s, y, h=.03, pas=.034, l=.0032, mat='gemme', c='#bfe8ff', lue=1., x0=0., x1=None, axe='x'):
        """suite de glyphes anguleux inventés, le long d'une ligne"""
        x1 = x1 if x1 is not None else (s.W if axe == 'x' else s.H); n = max(1, int((x1 - x0) / pas)); G = [[(0, 0), (0, 1), (.6, .7), (0, .45)], [(0, 1), (0, 0), (.6, 0)], [(.3, 0), (.3, 1), (.7, .7)], [(0, 0), (.35, 1), (.7, 0), (.35, .4)], [(0, .5), (.35, 1), (.7, .5), (.35, 0), (0, .5)], [(0, 0), (0, 1), (.65, 0), (.65, 1)], [(0, .8), (.6, 1), (.2, .45), (.65, 0)], [(.1, 0), (.1, 1), (.7, .55), (.1, .55)]]
        for i in range(n):
            g = np.array(G[s.rng.integers(len(G))], float) - [.35, .5]; g = g * h * [.9, 1]; o = x0 + (i + .5) * (x1 - x0) / n; p = g + ([o, y] if axe == 'x' else [y, o]); d = s.ligne(p); s.trait(d, l * 1.9, h=-.0012); s.trait(d, l, mat, c, h=0, lue=lue)
        return s
    def rinceau(s, x, y, t, l=.004, sens=1, mat='or', c='#d8aa52', tours=1.4, ang=0., h=.0016):
        """volute ornementale : spirale qui s'enroule"""
        a = np.linspace(0, tours * 2 * pi, 26); r = t * (1 - a / (tours * 2 * pi)) ** .8; p = np.stack([x + np.cos(ang + sens * a) * r, y + np.sin(ang + sens * a) * r], -1); return s.trait(s.ligne(p), l, mat, c, h=h)

    def finit(s, ao):
        """hauteur → normale, arêtes, creux ; occlusion ; touches. Renvoie (couleur sRGB, relief, matière)"""
        d = s.d; H = s.haut * d; k = 700 / d; H = H.astype(np.float32); gy, gx = np.gradient(flou(H[..., None], 0)[..., 0]); F = 1.35 / max(k, .8) * 1.; n = np.stack([-gx * F * k, -gy * F * k, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        r1, r2 = max(1, round(.004 * d)), max(2, round(.016 * d)); f = lambda a, r: flou(a[..., None], r)[..., 0]; c = (H - f(H, r1)) * 1.1 / d * 700 + (H - f(H, r2)) * .5 / d * 700; ar, cr = np.clip(c, 0, 1.4), np.clip(-c, 0, 1.4)
        b1, b2, b3 = s.bruit(.05, (1, 1.6)), s.bruit(.012, (1, 2.5), 2), s.bruit(.11); lum = 1 + s.tou * b1 + s.tou * .6 * b2; lum = lum * (1 - .5 * np.minimum(cr, 1)) * (1 + s.ar * .85 * ar) * (1 + .30 * n[..., 1] * (.5 + s.ar)); lum = lum * (.80 + .34 * doux(0, 1, s.v)); m_ = s.met > .4; lum = lum * np.where(m_, 1 + .16 * s.bruit(.16, (1, 2.2), 1), 1)
        us = np.clip(ar * 1.3 + b2 * .28 - .55, 0, 1) * s.ar * (s.lue < .2); C = s.coul * lum[..., None]; cl = C.mean(-1, keepdims=True); C = C + us[..., None] * .55 * (cl * 1.6 + .06 - C * .4) * np.where(s.met > .4, 1., .45)[..., None]
        C = C * (1 + b3[..., None] * np.array([.035, 0, -.04])); A = np.clip(ao, 0, 1); C = C * (np.array([.16, .13, .16]) + (1 - np.array([.16, .13, .16])) * A[..., None])
        if s.sale: k_ = np.clip(doux(.42, 0, s.v) + b1 * .22, 0, 1)[..., None] * s.sale; C = C * (1 - k_ * .55) + k_ * np.array([.045, .034, .022])
        rug = np.clip(s.rug + cr * .16 - ar * .1 * s.ar + b2 * .05 + b1 * .04 + (1 - A) * .1, .06, 1); return srgb(np.clip(C, 0, 1)), np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, rug], -1), np.stack([np.clip(s.met * (1 - cr * .3), 0, 1), np.clip(s.code, 0, 1), np.clip(s.lue, 0, 1)], -1)
