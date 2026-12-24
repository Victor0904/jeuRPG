# Matières peintes : chaque fonction peint les texels du masque k dans la toile (couleur, rugosité, métal, émission, relief).
# Principe « peint à la main » : grands aplats dégradés, creux sombres et chauds, arêtes claires, puis usure localisée.
import numpy as np
import functools
from humanoides_lib import bruit, cellules, image, pas, mel, f32, lit_image, lit_tex

def hexa(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], f32)
def C(c): return hexa(c) if isinstance(c, str) else np.asarray(c, f32)

@functools.lru_cache(4)
def texture(f):
    """texture source, ramenée à 2048 au plus"""
    a = lit_image(f); n = max(1, a.shape[0] // 2048); h, w = a.shape[0] // n, a.shape[1] // n; return a.reshape(h, n, w, n, -1).mean((1, 3))

class Toile:
    def __init__(s, T):
        s.T, n = T, len(T.P); s.c = np.zeros((n, 3), f32); s.r = np.full(n, .8, f32); s.m = np.zeros(n, f32); s.e = np.zeros((n, 3), f32); s.h = np.zeros(n, f32)
    def masque(s, *noms, id=None):
        """texels des pièces dont le nom commence par l'un des noms, et de la matière id si donnée"""
        T = s.T; k = np.zeros(len(T.P), bool)
        for i, n in enumerate(T.noms):
            if not noms or any(n.startswith(q) for q in noms): k |= T.piece == i
        if id is not None: k &= np.isin(T.id, id)
        return np.flatnonzero(k)
    def doux(s, ident, n=1, pieces=()):
        """opacité 0..1 aux bords adoucis des texels de matière ident : évite les contours en escalier"""
        T = s.T; k = np.isin(T.id, ident) if not callable(ident) else ident(T); 
        if pieces: k &= np.isin(T.piece, [i for i, q in enumerate(T.noms) if any(q.startswith(p) for p in pieces)])
        I = image(T, k.astype(f32))[..., 0]
        for _ in range(n): I = (I * 2 + np.roll(I, 1, 0) + np.roll(I, -1, 0)) / 4; I = (I * 2 + np.roll(I, 1, 1) + np.roll(I, -1, 1)) / 4
        return I.ravel()[T.lin]
    def pose(s, k, c, r, m=0, h=0, t=1):
        """applique une matière avec opacité t"""
        t = np.broadcast_to(np.asarray(t, f32), len(k)); u = t[:, None]
        s.c[k] = s.c[k] * (1 - u) + np.asarray(c, f32) * u; s.r[k] = s.r[k] * (1 - t) + r * t; s.m[k] = s.m[k] * (1 - t) + m * t; s.h[k] = s.h[k] + h * t
    def source(s, k, base, normale=None, rug=None, canal=1, m=0.):
        """reprend les textures d'origine d'un maillage existant (couleur, relief, rugosité)"""
        T = s.T; uv = T.suv[k]; s.c[k] = lit_tex(texture(base), uv); s.m[k] = m; r = lit_tex(texture(rug), uv) if rug else None; s.r[k] = .8 if r is None else r[:, min(canal, r.shape[1] - 1)]
        if normale: n = lit_tex(texture(normale), uv) * 2 - 1; N = n[:, :1] * T.st[k] - n[:, 1:2] * T.sb[k] + n[:, 2:] * T.Nb[k]; T.N[k] = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
    def lueur(s, k, c, t): s.e[k] = np.maximum(s.e[k], np.asarray(t, f32).reshape(-1, 1) * C(c))
    def fini(s, contraste=1., haut=.16):
        """ombres peintes, arêtes et lumière du haut communes à tout le personnage"""
        T = s.T; ao = .16 + .84 * T.ao ** 1.15; o = np.stack([ao ** .85, ao, ao ** .92], 1); l = 1 - haut / 2 + haut * (T.N[:, 1] * .5 + .5)
        s.c = (s.c * mel(1, o, contraste)) * l[:, None]; return s


def os_(s, k, clair='#d9c8a0', moyen='#b0966a', sombre='#4a3222', sale=1., graine=0, mousse=None):
    T = s.T; P = T.P[k]; n1 = bruit(P, 9, 3, 1 + graine); n2 = bruit(P, 45, 3, 2 + graine); fi = bruit(P, 38, 3, 3 + graine, crete=True); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    c = mel(C(moyen), C(clair), pas(n1 * .7 + g * 1.7 + n2 * .22, -.45, .55)[:, None])
    c = mel(c, C(sombre), (pas(.42 - a * 1.2 - g * .8 + n2 * .16, .45, 1.) * .55 + pas(ao + n1 * .12, .75, .3) * .6 * sale).clip(0, .92)[:, None])
    fis = pas(fi, .86, .97) * pas(n1, -.1, .3); c = mel(c, C(sombre) * .8, (fis * .75)[:, None]); c = mel(c, C(clair) * 1.12, (pas(a, .22, .6) * .7)[:, None])
    s.pose(k, c, .68 + .18 * n2 - .1 * pas(a, .2, .6), 0, n2 * .0006 - fis * .0016)
    if mousse is not None:
        t = pas(bruit(P, 7, 4, 9 + graine) + T.N[k, 1] * .35 - g * .4, .12, .4) * .85; s.pose(k, C(mousse) * (.75 + .5 * (n2 * .5 + .5))[:, None], .95, 0, .0012 * (n2 + 1), t)

def metal(s, k, base='#7c7f82', clair='#d8dadb', sombre='#26282c', rouille='#6b3a1e', usure=.5, metalise=.85, rug=.42, graine=0, martele=.5):
    T = s.T; P = T.P[k]; n1 = bruit(P, 7, 3, 11 + graine); n2 = bruit(P, 30, 3, 12 + graine); ry = bruit(P, 55, 2, 13 + graine, et=(1, .12, 1), crete=True); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    c = mel(C(base) * .72, C(base) * 1.18, pas(n1 * .8 + n2 * .35 + T.N[k, 1] * .45, -.6, .7)[:, None])
    c = mel(c, C(sombre), (pas(.0 - a * 1.1 - g * .5, .02, .5) * .75)[:, None]); ar = pas(a + n2 * .1, .16, .5); c = mel(c, C(clair), (ar * .85)[:, None]); ra = pas(ry, .88, .99) * pas(n1, -.2, .3) * .5; c = mel(c, C(clair), (ra * .5)[:, None])
    s.pose(k, c, (rug + .2 * n2 - .16 * ar + .08).clip(.18, 1), metalise, n2 * .0007 * martele - ra * .0004)
    if usure:
        t = pas(bruit(P, 11, 4, 14 + graine) * .9 + (1 - ao) * .9 - a * 1.2 + (usure - .5) * 1.1, .28, .62) * .9; cr = mel(C(rouille), C(rouille) * [1.7, 1.45, 1.1], pas(n2, -.3, .6)[:, None]); s.pose(k, cr, .92, .15, .0009 * n2, t)

def cuir(s, k, base='#6b4a2f', clair='#a9794a', sombre='#26170f', graine=0, rug=.68):
    T = s.T; P = T.P[k]; n1 = bruit(P, 8, 3, 21 + graine); n2 = bruit(P, 40, 2, 22 + graine); d, b, v = cellules(P, 130, 23 + graine); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    c = mel(C(base) * .7, C(base) * 1.2, pas(n1 + n2 * .3, -.6, .6)[:, None]); c = mel(c, C(sombre), (pas(-a * 1.2 - g * .4, .03, .5) * .7)[:, None]); us = pas(a + n2 * .18 + n1 * .1, .14, .52); c = mel(c, C(clair), (us * .8)[:, None])
    s.pose(k, c, rug + .12 * n2 - .1 * us, 0, (b.clip(0, .25) * .0018 + n2 * .0004) * 1)

def tissu(s, k, base='#6e2a24', clair=None, sombre=None, trame=260, graine=0, use=.5, bord=None):
    T = s.T; P = T.P[k]; b = C(base); clair = b * 1.55 + .05 if clair is None else C(clair); sombre = b * [.34, .3, .38] if sombre is None else C(sombre)
    n1 = bruit(P, 6, 3, 31 + graine); n2 = bruit(P, 26, 3, 32 + graine, et=(1, .5, 1)); fil = np.sin(P[:, 1] * trame * 6.28) * np.sin((P[:, 0] + P[:, 2]) * trame * 6.28); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    pl = bruit(P, 15, 3, 34 + graine, et=(1, .09, 1)) + .5 * bruit(P, 34, 2, 35 + graine, et=(1, .12, 1)); c = mel(b * .70, b * 1.22, pas(n1 * .7 + n2 * .3 + pl * .8, -.6, .6)[:, None]); c = mel(c, sombre, (pas(-pl, .12, .42) * .45)[:, None]); c = mel(c, sombre, (pas(-a * .9 - g * 1.5, .02, .55) * .8)[:, None]); us = pas(a * .9 + g * .9 + n2 * .15, .14, .6); c = mel(c, clair, (us * .6)[:, None])
    c = c * (1 + .05 * fil * (T.res > 900))[:, None]; tache = pas(bruit(P, 4.5, 4, 33 + graine), .22, .5) * use; c = mel(c, c * [.55, .5, .46], tache[:, None]); s.pose(k, c, .93 - .04 * us, 0, fil * .0002 + n2 * .0007 + pl * .0016)

def peau(s, k, base, clair=None, sombre=None, veine=None, graine=0, rug=.58, pores=1.):
    T = s.T; P = T.P[k]; b = C(base); clair = b * 1.35 + .06 if clair is None else C(clair); sombre = b * [.5, .38, .45] if sombre is None else C(sombre)
    n1 = bruit(P, 5, 3, 41 + graine); n2 = bruit(P, 24, 3, 42 + graine); d, br, v = cellules(P, 150, 43 + graine); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    c = mel(b * .85, b * 1.12, pas(n1 + n2 * .3, -.6, .6)[:, None]); c = mel(c, sombre, (pas(-a - g * 1.6 + n2 * .06, .02, .6) * .8 + pas(ao, .7, .25) * .3).clip(0, .9)[:, None]); c = mel(c, clair, (pas(a * .7 + g * 1.5 + n2 * .1, .16, .75) * .75)[:, None])
    h = br.clip(0, .2) * .0011 * pores + n2 * .0007
    if veine is not None: r = pas(bruit(P, 13, 3, 44 + graine, crete=True), .8, .95) * pas(n1, -.15, .35); c = mel(c, C(veine), (r * .55)[:, None]); h = h + r * .0012
    s.pose(k, c, rug + .14 * n2, 0, h)

def fourrure(s, k, base, clair, sombre, dirf, graine=0, brin=165, long=.026):
    """poil peint : bruit fin moyenné le long du sens du poil (dirf(P) -> N×3), donc de vraies mèches, quelle que soit l'orientation"""
    T = s.T; P = T.P[k]; N = T.Nb[k]; D = dirf(P); D = D - (D * N).sum(1, keepdims=True) * N; D = D / (np.linalg.norm(D, axis=1, keepdims=True) + 1e-9); O = P + np.cross(D, N) * (bruit(P, 13, 2, 50 + graine) * .014)[:, None]
    tr = lambda f, l, g: np.mean([bruit(O + D * t, f, 1, g) for t in np.linspace(-l, l, 9)], 0) * 2.6
    f = tr(brin, long, 51 + graine); m = tr(brin * .36, long * 1.9, 52 + graine); n1 = bruit(P, 6, 3, 53 + graine); a, g = T.arete[k], T.galbe[k]
    c = mel(C(sombre), C(base), pas(m * .8 + f * .55 + n1 * .35 + .22, -.45, .45)[:, None]); c = mel(c, C(clair), (pas(m * .55 + f * .7 + g * .9 + a * .35 + n1 * .2, .12, 1.0) * .85)[:, None]); c = mel(c, C(sombre) * .8, (pas(-a * .7 - g * 1.4, .05, .7) * .75)[:, None]); s.pose(k, c, .86, 0, m * .0024 + f * .0014)

def pierre(s, k, base='#7d7466', clair='#b9ae99', sombre='#2d2a28', graine=0, strates=None, mousse=None, rug=.92, grain=1.):
    T = s.T; P = T.P[k]; n1 = bruit(P, 3.2, 3, 61 + graine); n2 = bruit(P, 14, 4, 62 + graine); n3 = bruit(P, 70, 2, 63 + graine); fi = bruit(P, 6, 4, 64 + graine, crete=True); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]
    c = mel(C(base) * .7, C(base) * 1.2, pas(n1 * .8 + n2 * .6, -.6, .6)[:, None])
    if strates is not None: st = np.sin((P[:, 1] + n1 * .05) * 95 + n2 * 1.2); c = mel(c, C(strates), (pas(st, .1, .8) * .45)[:, None])
    c = mel(c, C(sombre), (pas(-a * 1.1 - g * .7, .02, .55) * .8)[:, None]); fis = pas(fi, .84, .94); c = mel(c, C(sombre), (fis * .8)[:, None]); ar = pas(a + n2 * .22 + n3 * .06, .12, .5); c = mel(c, C(clair), (ar * .85)[:, None]); c = c * (1 + n3 * .13)[:, None]
    s.pose(k, c, rug - .1 * ar, 0, (n2 * .003 + n3 * .0009 - fis * .004) * grain)
    if mousse is not None: t = pas(T.N[k, 1] * .8 + n1 * .6 + n2 * .5 - a * .3, .45, .85); s.pose(k, C(mousse) * (.8 + .5 * (n3 * .5 + .5))[:, None], .97, 0, .002 * n3, t)

def bois(s, k, axe, base='#6a4a30', clair='#a98556', sombre='#2a1a10', graine=0):
    T = s.T; P = T.P[k]; ax = np.asarray(axe, float); ax /= np.linalg.norm(ax); q = P - (P @ ax)[:, None] * ax * .93; n = bruit(q, 60, 3, 71 + graine); f = bruit(q, 120, 2, 72 + graine, crete=True); n1 = bruit(P, 9, 2, 73 + graine); a, g = T.arete[k], T.galbe[k]
    c = mel(C(base) * .75, C(base) * 1.25, pas(n + n1 * .3, -.4, .5)[:, None]); fi = pas(f, .8, .95); c = mel(c, C(sombre), (fi * .7 + pas(-a - g * .5, .04, .5) * .6).clip(0, .9)[:, None]); c = mel(c, C(clair), (pas(a + n * .12, .14, .5) * .7)[:, None]); s.pose(k, c, .85, 0, n * .001 - fi * .0016)

def cristal(s, k, base, clair, coeur, graine=0, lueur=.9, rug=.22):
    T = s.T; P = T.P[k]; n = bruit(P, 11, 3, 81 + graine); d, b, v = cellules(P, 26, 82 + graine); a = T.arete[k]; c = mel(C(base), C(clair), pas(n * .6 + v * .6 + a * .9, .1, 1.)[:, None]); c = mel(c, C(clair) * 1.1, pas(a, .2, .5)[:, None]); s.pose(k, c, rug + .1 * n, 0, v * .0006)
    s.lueur(k, coeur, lueur * (.25 + .75 * pas(n + .25 * (1 - pas(a, 0, .4)), -.35, .5)))
