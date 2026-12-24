"""Pièces communes : poignées, bagues, rivets, gemmes, cristaux, cornes, chaînes. Tout est centré sur le repère de l'arme."""
import math, random
import numpy as np
from forge import *

def manche(m, y0, y1, r, mat='cuir_brun', sx=.82, galbe=.12, n=10, k=5, **o):
    """Poignée ovale légèrement galbée (plus large vers le tranchant)."""
    p = [(y0 + (y1 - y0) * t, r * (1 + galbe * math.sin(math.pi * t))) for t in np.linspace(0, 1, k)]
    m.ajoute(tour(p, n, mat, sx=sx), **o)

def bague(m, y, r, h, mat='laiton', sx=.9, n=12, saillie=.22, **o):
    """Anneau bombé fermé sur lui-même."""
    p = [(y - h / 2, r * .8), (y - h / 2, r), (y - h * .28, r * (1 + saillie)), (y + h * .28, r * (1 + saillie)), (y + h / 2, r), (y + h / 2, r * .8)]
    m.ajoute(tour(p, n, mat, sx=sx), **o)

def boule(m, y, r, mat, sx=1., sy=1., n=12, k=6, t=None, **o):
    a = np.linspace(-math.pi / 2, math.pi / 2, k + 1); m.ajoute(tour([(r * sy * math.sin(x), r * math.cos(x)) for x in a], n, mat, sx=sx), (t or Matrix()) @ T(0, y), **o)

def rivet(m, pos, r=.006, mat='laiton', h=.7, dens=1., **o):
    """Clou à tête bombée sur la face ±X, en (z, y, x)."""
    for z, y, x in pos if hasattr(pos[0], '__len__') else [pos]:
        m.ajoute(tour([(-r * .4, r), (r * h * .35, r * .92), (r * h * .85, r * .5), (r * h, 0)], 8, mat, demi=False), T(x, y, z) @ VERS_X, 'X', dens=dens, **o)

def gemme(m, z, y, x, r, mat='rubis', chaton='or', haut=1., n=8, prof=.55, rot=0, miroir='X', t=None, dens=1.3):
    """Pierre taillée sertie sur la face ±X. haut = allongement selon Y."""
    M = (t or Matrix()) @ T(x, y, z) @ VERS_X @ E(haut, 1, 1) @ RY(rot)
    if chaton: m.ajoute(tour([(-r * .5, r * 1.32), (r * .16, r * 1.34), (r * .3, r * 1.18), (r * .22, r * .98)], max(n, 10), chaton, demi=False), M, miroir)
    m.ajoute(tour([(-r * .1, r), (r * prof * .55, r * .86), (r * prof, r * .5), (r * prof, 0)], n, mat, demi=False, a0=180 / n), M, miroir, dens=dens, vif=15)

def cristal(m, base, haut, r, mat='cristal_bleu', n=6, graine=0, t=None, pointe=.34, talon=.12, miroir='', dens=1.):
    """Prisme irrégulier à pointe, dressé sur +Y."""
    rn = random.Random(graine); B = tour([(0, r * .35), (haut * talon, r * .9), (haut * (1 - pointe), r), (haut, r * .06)], n, mat, demi=False, a0=rn.random() * 60)
    dy = [rn.uniform(-.09, .09) * haut for _ in range(n)]; dr = [rn.uniform(.82, 1.12) for _ in range(n)]
    for i, (x, y, z) in enumerate(B.V):
        k, j = divmod(i, n + 1); j %= n
        if k in (1, 2): B.V[i] = (x * dr[j], y + dy[j] * (1 if k == 2 else .5), z * dr[j])
    m.ajoute(B, (t or Matrix()) @ T(*base), miroir, dens=dens, vif=12)

def corne(m, pts, r0, r1, mat='corne', n=8, k=12, aplat=1., miroir='x', t=None, exp=1., bouts=(True, True), **o):
    """Corne, griffe ou branche dans le plan (z, y), effilée de r0 à r1."""
    C = courbe(pts, k); u = np.linspace(0, 1, k) ** exp; r = r0 + (r1 - r0) * u
    m.ajoute(balaye(C, r, r, r * aplat, ROND(n), mat, bouts, 40), t, miroir, **o)

def griffe(m, pts, l0, ep0, mat='acier', k=12, miroir='x', t=None, sec=None, exp=1.2, **o):
    """Crochet tranchant : section de lame effilée le long d'une courbe."""
    C = courbe(pts, k); u = 1 - np.linspace(0, 1, k) ** exp
    m.ajoute(balaye(C, l0 * u, l0 * u, ep0 * np.maximum(u, .05), sec or LAMEN, mat, (True, False)), t, miroir, **o)

def aciere(sec, mat): return [tuple('fil_fer' if v == 'fil' and mat == 'fer' else v for v in s) for s in sec]

def lame(m, stations, sec=LAME2, mat='acier', n=26, lisse=True, ebreche=0, graine=1, prof=.012, **o):
    """Lame droite : stations [(y, z du côté tranchant, z de l'autre côté (négatif), demi-épaisseur)]. ebreche = nombre d'entailles."""
    S = interp(stations, n, lisse) if n else np.array(stations, float); rn = random.Random(graine)
    if ebreche:
        L = [tuple(x) for x in S]; y0, y1 = S[2, 0], S[-4, 0]
        for i in range(ebreche):
            y = y0 + (y1 - y0) * (i + rn.uniform(.15, .85)) / ebreche; c = 1 if rn.random() < .7 else 2; e = rn.uniform(.006, .013); z = np.array([np.interp(q, S[:, 0], S[:, k]) for q in (y - e, y, y + e) for k in (1, 2, 3)]).reshape(3, 3)
            z[1, c - 1] -= prof * rn.uniform(.7, 1.3) * (1 if c == 1 else -1)
            L = [x for x in L if abs(x[0] - y) > e * 1.15] + [(q, *z[k]) for k, q in enumerate((y - e, y + rn.uniform(-.3, .3) * e, y + e))]
        S = np.array(sorted(L))
    zc = (S[:, 1] + S[:, 2]) / 2; C = np.stack([zc * 0, S[:, 0]], 1)
    B = balaye(C, np.maximum(S[:, 1], 0), np.maximum(-S[:, 2], 0), S[:, 3], aciere(sec, mat), mat, (False, False)); m.ajoute(B, **o)

def frette(m, y0, y1, r, brins=4, mat='corde', n=10, sx=.9, **o):
    """Ligature : tours de corde en relief."""
    h = (y1 - y0) / brins; p = [(y0, r * .8)]
    for i in range(brins): p += [(y0 + h * (i + .08), r * .96), (y0 + h * (i + .3), r * 1.12), (y0 + h * (i + .7), r * 1.12), (y0 + h * (i + .92), r * .96)]
    m.ajoute(tour(p + [(y1, r * .8)], n, mat, sx=sx), vif=o.pop('vif', 60), **o)

def ruban(m, pts, l, mat='tissu_rouge', ep=.0022, k=10, t=None, fin=.0, **o):
    """Bande d'étoffe épaisse le long d'un chemin 3D ; l par point ou constante."""
    m.ajoute(tube(courbe(pts, k), np.linspace(l, l * (1 - fin), k), 6, mat, aplat=ep / l), t, o.pop('miroir', ''), **o)

def penne(m, L, l, t, mat='plume_blanche', miroir='x', dens=1.2, **o):
    """Plume (ou feuille) nervurée : de l'origine vers +Y, longueur L, largeur l."""
    d = [(-l * .16, 0), (-l * .46, L * .22), (-l * .5, L * .55), (-l * .3, L * .84), (0, L), (l * .24, L * .86), (l * .46, L * .6), (l * .3, L * .52), (l * .46, L * .4), (l * .4, L * .16), (l * .16, 0)]
    B = plaque(d, [(0, .0004), (.92, max(l * .1, .0016))], mat, vers=lambda z, y: (0, y)); B.g = [min(max(v[1] / L, 0), 1) for v in B.V]; B.e = [min(abs(v[2]) / l * 2, 1) for v in B.V]; m.ajoute(B, t, miroir, dens=dens, **o)

def chaine(m, pts, r=.012, fil=.0032, mat='acier_noir', pas=None, t=None, miroir='', **o):
    """Maillons ovales alternés posés le long d'une courbe 3D."""
    P = np.array(pts, float); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = max(2, int(L / (pas or r * 2.05))); C = courbe(P, n + 1); M = []
    a = np.linspace(0, 2 * math.pi, 9); anneau = np.stack([0 * a, 1.35 * r * np.cos(a), .8 * r * np.sin(a)], 1)
    for i in range(n):
        d = Vector(C[i + 1] - C[i]).normalized(); q = Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4()
        M.append(Matrix.Translation(Vector((C[i] + C[i + 1]) / 2)) @ q @ RY(90 * (i % 2)))
    m.ajoute(tube(anneau, fil, 5, mat, bouts=False), None, miroir, copies=[(t or Matrix()) @ x for x in M], **o)

def anneau(m, R, r, mat='or', t=None, n=18, k=6, aplat=1., arc_=(0, 360), miroir='', **o):
    """Tore (ou arc de tore) couché dans le plan horizontal, à orienter par t. aplat < 1 : cerclage plat."""
    a = np.radians(np.linspace(*arc_, n + 1)); m.ajoute(tube(np.stack([R * np.sin(a), 0 * a, R * np.cos(a)], 1), r, k, mat, aplat, bouts=arc_ != (0, 360)), t, miroir, **o)

def pointe(m, r0, y, r, L, mat='fer', n=6, incl=0, copies=None, **o):
    """Pointe conique plantée radialement (repère de l'arme), à dupliquer avec RAYON."""
    m.ajoute(tour([(-r, r), (0, r), (L * .3, r * .7), (L, 0)], n, mat, demi=False), T(r0, y) @ RZ(incl) @ VERS_X, '', copies=copies, **o)

RAYON = lambda n, a0=0: [RY(a0 + 360 / n * i) for i in range(n)]
