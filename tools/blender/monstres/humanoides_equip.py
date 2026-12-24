# Équipement sculpté des monstres : armes, casques, plaques, tissus. Matières (id) : 10 métal, 11 cuir, 12 bois, 13 laiton, 14 lueur,
# 15 tissu, 16 os, 17 fourrure, 18 corde, 19 métal sombre, 20 second tissu.
from humanoides_lib import *
from humanoides_peinture import *

MET, CUI, BOI, LAI, LUE, TIS, OSS, FOU, COR, MSO, TI2 = range(10, 21)
def M(f, m): f.m = m; return f
def plus(*fs, k=0): return [('+', f, k) for f in fs]

# ───────────── Tissus et coques
def cone_tissu(y0, y1, r0, r1, c=(0, 0), n=9, amp=.016, ep=.0045, th=None, larg=None, ourlet=.03, graine=0, p=1., m=TIS):
    """tissu qui tombe autour d'un axe vertical : rayons (x, z) r0 en haut, r1 en bas, n plis, th/larg = pan limité (degrés, mètres), ourlet déchiré"""
    rg = np.random.default_rng(graine); ph = rg.random(3) * 6.28; r0, r1 = np.asarray(r0, float), np.asarray(r1, float); R = max(r0.max(), r1.max()) + amp * 2 + ep + .01; hz = max(r0.max(), r1.max())
    def f(x, y, z):
        x, y, z = np.broadcast_arrays(x - c[0], y, z - c[1]); t = ((y0 - y) / (y0 - y1)).clip(0, 1.1); a = np.arctan2(x, z); tp = t ** p; rx, rz = mel(r0[0], r1[0], tp), mel(r0[1], r1[1], tp)
        o = amp * t ** .7 * (np.sin(n * a + ph[0] + np.sin(2 * a + ph[1]) * 1.3) + .45 * np.sin(2.3 * n * a + ph[2] + 4 * t)); q = np.sqrt((x / rx) ** 2 + (z / rz) ** 2); rr = np.sqrt(x * x + z * z); d = rr - (rr / np.maximum(q, 1e-4)) - o
        d = np.abs(d) * .85 - ep; bas = y1 + ourlet * (np.sin(5 * a + ph[1]) * .5 + np.sin(13 * a + ph[0]) * .35 + np.abs(np.sin(8 * a + ph[2])) ** 6 * 1.2); d = np.maximum(np.maximum(d, y - y0), (bas - y) * .7)
        if th is not None: da = (a - math.radians(th) + math.pi) % (2 * math.pi) - math.pi; d = np.maximum(d, (np.abs(da) * hz - larg / 2 * (1 - .25 * t + .05 * np.sin(17 * t + ph[0]))) * .8)
        return d
    lo, hi = np.array([c[0] - R, y1 - ourlet * 2.2, c[1] - R]), np.array([c[0] + R, y0, c[1] + R])
    return Forme(f, lo, hi, m)
def coque(a, ep, plans, bord=.003, lb=.012, m=MET):
    """plaque d'armure : peau d'une forme, coupée par des plans (n, p), avec bourrelet le long de la coupe"""
    pl = [(np.asarray(n, float) / np.linalg.norm(n), np.asarray(p, float)) for n, p in plans]
    def f(x, y, z):
        c = np.max([np.broadcast_to(n[0] * (x - p[0]) + n[1] * (y - p[1]) + n[2] * (z - p[2]), np.broadcast(x, y, z).shape) for n, p in pl], 0); e = ep + bord * pas(c, -lb * 1.25, -lb * .8); return np.maximum(np.abs(a.f(x, y, z)) - e, c)
    return Forme(f, a.lo - ep - bord, a.hi + ep + bord, m)
def bord_mantelet(sq, bas, xfin, dent, n=4, c=-.03):
    """distance (m) au bord d'une courte cape : festons sur le torse, demi-manche posée sur l'épaule"""
    U = sq['upperarm_l']
    def g(x, y, z): ax = np.abs(x); t = pas(ax, U[0] - .03, U[0] + .05); a = y - bas - dent * np.abs(np.sin(np.arctan2(x, z - c) * n)); b = np.minimum(xfin - dent * np.abs(np.sin(np.arctan2(z - U[2], y - U[1]) * 2.5)) - ax, y - U[1] + .045); return mel(a, b, t)
    return g
def mantelet(sq, bas, xfin, dent, rt=(.215, .30, .170), rb=.092, ep=.006, n=4, dechire=0., m=TIS):
    U = sq['upperarm_l']; N = sq['neck_01']; a = groupe([ell((0, N[1] - .19, -.03), rt), tube([(-xfin - .1, U[1] + .002, U[2], rb), (-U[0] * .7, U[1] + .015, U[2], rb), (0, N[1] - .02, -.03, rb * .9), (U[0] * .7, U[1] + .015, U[2], rb), (xfin + .1, U[1] + .002, U[2], rb)], lisse=3)], .05); g = bord_mantelet(sq, bas, xfin, dent, n)
    def f(x, y, z):
        x, y, z = np.broadcast_arrays(x, y, z); pli = .010 * np.sin(np.arctan2(x, z + .03) * 9) * pas(y, N[1] - .05, bas); d = np.abs(a.f(x, y, z) + pli) - ep; b = g(x, y, z)
        if dechire: b = b - dechire * np.abs(np.sin(x * 37 + z * 29) * np.sin(z * 53 - x * 11 + 1))
        return np.maximum(np.maximum(d, -b * .7), y - N[1] - .055)
    P3 = {'spine_03': (sq['spine_03'], N), 'clavicle_l': (sq['clavicle_l'], U), 'upperarm_l': (U + [.03, 0, 0], sq['lowerarm_l'])}
    return Forme(f, [-xfin - .02, bas - .06, -.26], [xfin + .02, N[1] + .06, .22], m), P3
def rivets(pts, r=.0055, m=LAI): return [('+', M(ell(p, (r, r, r)), m), .001) for p in pts]
def pique(a, b, r, m=MET, c=None):
    """pointe effilée, courbée si c (point de passage)"""
    P = [[*a, r], [*(np.asarray(c) if c is not None else (np.asarray(a) + b) / 2), r * .62], [*b, .0012]]; return tube(P, m=m, lisse=5 if c is not None else 1)
def anneau(P0, ax, R, r, m=MET, ech=(1, 1), z=None):
    """anneau d'axe ax autour de P0 (bracelet, ceinture de membre)"""
    ax = np.asarray(ax, float) / np.linalg.norm(ax); h = np.array([0, 0, 1.]) if abs(ax[2]) < .9 else np.array([1., 0, 0]); u = np.cross(ax, h); u /= np.linalg.norm(u); v = np.cross(u, ax); return tore(P0, R, r, np.stack([u, ax, v], 1), m, ech)

# ───────────── Armes : repère local lame selon +Y, tranchant vers -X, épaisseur Z ; tenues en main droite dans la pose en T
def prise(sq, c='r'): h, d = sq['hand_' + c], sq['middle_01_' + c]; return h + (d - h) * [.80, 0, 0] + [0, -.027, .004]
RA = rot('x', 90)                                                                  # local Y -> monde +Z
def tiens(sq, ops, c='r', e=1., inc=0., avance=0.):
    """pose des opérations locales dans la main ; inc = inclinaison (degrés) dans le plan de la lame"""
    q = prise(sq, c); R = RA @ rot('z', inc); return [(o[0], bouge(o[1], R, (0, 0, 0), q + R @ [0, avance, 0], e), *o[2:]) for o in ops]
def lame(L, l0, l1, ep=.006, pointe=.12, y0=.06, m=MET, casse=None, onde=0, graine=0):
    """lame à arêtes biseautées, ébréchée si casse"""
    rg = np.random.default_rng(graine); ys = np.linspace(0, L - pointe, 9); g, d = [], []
    for y in ys:
        w = mel(l0, l1, y / L) + (onde * math.sin(y * 40) if onde else 0); e = (rg.random(2) * casse if casse else (0, 0)); g.append((-w + e[0], y0 + y)); d.append((w - e[1], y0 + y))
    return plaque(d + [(l1 * .1, y0 + L)] + g[::-1], ep, (0, 0, 0), m=m, pente=.42)
def epee(L=.72, l=.026, garde=.085, casse=.006, graine=0, m=MET, mg=LAI):
    o = plus(lame(L, l, l * .82, .0055, .10, .07, m, casse, graine=graine)); o += [('-', boite((0, .07 + L * .36, .0075), (.0035, L * .32, .0035), r=.002), .002), ('-', boite((0, .07 + L * .36, -.0075), (.0035, L * .32, .0035), r=.002), .002)]
    return o + plus(M(tube([(-garde, .075, 0), (-garde * .5, .062, 0), (0, .058, 0), (garde * .5, .062, 0), (garde, .075, 0)], [.011, .0085, .012, .0085, .011]), mg), M(cyl((0, -.075, 0), (0, .055, 0), .0125, ar=.003), CUI), M(boule((0, -.088, 0), .019), mg), k=.002)
def hache(L=.62, t=1., double=False, m=MET):
    """manche en bois, fer à barbe ; double = deux tranchants"""
    p = [(-.02, .045), (-.055, .062), (-.105, .105), (-.128, .09), (-.142, .04), (-.145, -.01), (-.136, -.065), (-.118, -.115), (-.092, -.095), (-.062, -.052), (-.02, -.035)]; p = [(x * t, y * t + L - .06 * t) for x, y in p]
    o = plus(M(tube([(0, -.13, 0), (0, .1, .0), (.004, L * .6, 0), (0, L + .02, 0)], [.0145, .0125, .013, .015]), BOI)) + plus(plaque(p, .013 * t, (0, 0, 0), m=m, pente=.32), k=.004)
    if double: o += plus(plaque([(-x, y) for x, y in p], .013 * t, (0, 0, 0), m=m, pente=.32), k=.004)
    else: o += plus(pique((.01, L - .06 * t, 0), (.105 * t, L - .045 * t, 0), .02 * t, m, (.06 * t, L - .045 * t, 0)), k=.006)
    o += plus(M(cyl((0, L - .125 * t, 0), (0, L + .012 * t, 0), .024 * t, ar=.004), m), k=.003) + plus(pique((0, L, 0), (0, L + .075 * t, 0), .014 * t, m), k=.004)
    for y in (-.1, .02, .1): o += plus(M(cyl((0, y - .012, 0), (0, y + .012, 0), .0168, ar=.004), CUI if y < .1 else COR))
    return o

# ───────────── Peinture commune
def peint_equip(s, pal, prefixes=('eq_',)):
    k0 = s.masque(*prefixes); T = s.T
    def k(m): return k0[T.id[k0] == m]
    mt = pal.get('metal', {}); q = k(MET); len(q) and metal(s, q, **mt)
    q = k(MSO); len(q) and metal(s, q, **{**dict(base='#3f4146', clair='#9a9ca0', sombre='#121316', rouille='#4a2a18', usure=.35), **pal.get('metal2', {})})
    q = k(LAI); len(q) and metal(s, q, **{**dict(base='#a67a34', clair='#f0cf86', sombre='#3a260f', rouille='#3d5a44', usure=.45, rug=.38, graine=5), **pal.get('laiton', {})})
    q = k(CUI); len(q) and cuir(s, q, **pal.get('cuir', {}))
    q = k(COR); len(q) and tissu(s, q, '#8a7350', graine=8, trame=120)
    q = k(BOI); len(q) and bois(s, q, pal.get('axe_bois', (0, 0, 1)), **pal.get('bois', {}))
    q = k(TIS); len(q) and tissu(s, q, **pal.get('tissu', {}))
    q = k(TI2); len(q) and tissu(s, q, **pal.get('tissu2', pal.get('tissu', {})))
    q = np.concatenate([k(TIS), k(TI2)]); len(q) and ourlets(s, q, pal.get('ourlet', '#1d1512'))
    q = k(OSS); len(q) and os_(s, q, '#dccba3', '#b0956a', '#46301f', graine=4)
    q = k(FOU); len(q) and fourrure(s, q, **{**dict(base='#5a4634', clair='#a58a68', sombre='#1f1610', dirf=lambda P: np.tile([0, -1., .1], (len(P), 1))), **pal.get('fourrure', {})})
    q = k(LUE); len(q) and cristal(s, q, *pal.get('lueur', ('#2f8f78', '#b6fff0', '#5fe0c0')))
def ourlets(s, k, teinte='#1d1512', force=.7):
    """bas des tissus sali et effiloché : dégradé propre à chaque pièce, coulures verticales"""
    T = s.T
    for p in np.unique(T.piece[k]):
        q = k[T.piece[k] == p]; y = T.P[q, 1]; lo, hi = np.quantile(y, [.01, .99])
        if hi - lo < .12: continue
        c = bruit(T.P[q], 34, 2, 90, (1, .1, 1)); t = (pas((y - lo) / (hi - lo) + c * .22, .42, .0) * force).clip(0, 1); s.c[q] = mel(s.c[q], C(teinte), t[:, None])
        l = pas(c, .25, .6) * .22; s.c[q] = mel(s.c[q], s.c[q] * 1.5 + .02, l[:, None]); s.h[q] += c * .0012
