"""Peint les 9 sols du jeu et les range en deux bandes verticales (une tuile 1024² par couche).

  python tools/sols/sols.py                peint tout ce qui manque puis assemble
  python tools/sols/sols.py herbe roche    repeint seulement ces couches puis assemble

Sorties : public/assets/sols/couleur.webp (sRGB) et relief.webp (R, V = normale x, z ; B = hauteur).
Intermédiaires et planche de contrôle : captures/terrain/sols/.
"""
import sys, os, time
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from peinture import *

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TMP = os.path.join(RACINE, 'captures', 'terrain', 'sols')
FIN = os.path.join(RACINE, 'public', 'assets', 'sols')


def tapis(t, n, graine, tons, long=(34, 74), larg=(7, 12), couches=3, h=(.25, .85), champ=None):
    """Herbe : des touffes de brins, du fond sombre vers le dessus clair."""
    r = np.random.default_rng(graine)
    var = bruit(3, graine + 1, 3); teinte = bruit(5, graine + 2, 3); sens = bruit(4, graine + 3, 2) * np.pi * 2
    for c in range(couches):
        k = c / max(1, couches - 1)
        for _ in range(n // couches // 6):
            x, y = r.random(2) * N
            ix, iy = int(x), int(y)
            if champ is not None and r.random() > champ[iy, ix]: continue
            v = var[iy, ix]; te = teinte[iy, ix]
            bas = tons[0] * (.72 + .4 * k); haut = melange(tons[1], tons[2], np.float32(te)) * (.66 + .3 * k + .2 * (v - .5))
            if r.random() < .05 * k: haut = tons[3] * (.9 + .15 * r.random())
            a0 = sens[iy, ix] + r.normal() * .5
            for _ in range(6):
                l = r.uniform(*long) * (.8 + .4 * v)
                brin(t, x + r.normal() * 17, y + r.normal() * 17, a0 + r.normal() * .55, l, r.uniform(*larg), bas, haut * (1 + r.normal() * .07),
                     h[0] + .1 * k, h[1] * (.6 + .4 * k), r.normal() * .9)


def herbe():
    v = bruit(4, 11, 4)
    t = Toile(melange(coul('#3f5526'), coul('#557031'), v), .15)
    tapis(t, 46000, 1, [coul('#58722f'), coul('#7d983f'), coul('#97a648'), coul('#b4b95e')], long=(60, 130), larg=(9, 15))
    c = t.c * (.9 + .2 * bruit(2, 14, 3))[..., None]
    c = melange(c, kuwahara(c, 9), .7); c = melange(c, flou(c, 60), .22)
    return modele(c, t.h, 26, .16, .22, 16), flou(t.h, 1.5), 16


FEUILLE = np.array([[0, -1], [.32, -.55], [.3, -.42], [.78, -.38], [.5, -.05], [.7, .22], [.28, .3], [.1, .62], [0, 1.05], [-.1, .62], [-.28, .3], [-.7, .22], [-.5, -.05], [-.78, -.38], [-.3, -.42], [-.32, -.55]], np.float32)


def feuille(t, x, y, taille, a, col, h, r, simple):
    ca, sa = np.cos(a), np.sin(a); pli = .55 + .45 * r.random()
    m = lambda q: np.stack([x + (q[:, 0] * pli * ca - q[:, 1] * sa) * taille, y + (q[:, 0] * pli * sa + q[:, 1] * ca) * taille], 1)
    if simple:   # ovale pointu
        u = np.linspace(-1, 1, 9); w = .46 * (1 - np.abs(u) ** 1.7)
        g, d = np.stack([-w, u], 1), np.stack([w, u], 1)
        ombre = m(np.concatenate([g, d[::-1]]).astype(np.float32)) + taille * .16
        t.pose(ombre, col * .3, h - .12)
        t.pose(m(np.concatenate([g, np.stack([0 * u, u], 1)[::-1]]).astype(np.float32)), np.clip(col * 1.12, 0, 1), h)
        t.pose(m(np.concatenate([d, np.stack([0 * u, u], 1)[::-1]]).astype(np.float32)), col * .8, h - .05)
    else:        # feuille lobée : un triangle par segment du contour, moitié claire, moitié sombre
        for i in range(len(FEUILLE)):
            q = np.array([[0, .1], FEUILLE[i], FEUILLE[(i + 1) % 16]], np.float32)
            t.pose(m(q) + taille * .15, col * .3, h - .12)
        for i in range(len(FEUILLE)):
            q = np.array([[0, .1], FEUILLE[i], FEUILLE[(i + 1) % 16]], np.float32)
            t.pose(m(q), np.clip(col * ((1.14 if i < 8 else .82) + .06 * (i % 2)), 0, 1), h)
    n = m(np.array([[-.035, -.85], [.035, -.85], [.03, 1.25], [-.03, 1.25]], np.float32))
    t.pose(n, col * .55, h - .02)


def automne():
    v = bruit(4, 21, 4)
    t = Toile(melange(coul('#4a3a20'), coul('#6b5228'), v), .12)
    tapis(t, 26000, 2, [coul('#4d4322'), coul('#8a7a35'), coul('#a88a3c'), coul('#c9a552')], h=(.2, .6))
    r = np.random.default_rng(22)
    tas = bruit(5, 23, 4)
    tons = [coul(c) for c in ('#b5542a', '#c77a2e', '#d19a3c', '#9c3a24', '#8a5a2c', '#7a4a2a', '#c9662c')]
    for k in range(3):
        for _ in range(1500):
            x, y = r.random(2) * N
            if r.random() > lisse(.2, .8, tas[int(y), int(x)]) * .75 + .22: continue
            feuille(t, x, y, r.uniform(24, 44), r.random() * 6.3, tons[r.integers(7)] * (.62 + .17 * k) * (1 + r.normal() * .08), .55 + .12 * k + r.random() * .05, r, r.random() < .55)
    c = melange(t.c, kuwahara(t.c, 5), .45)
    return modele(c, t.h, 26, .2, .35, 12), flou(t.h, 1.2), 16


def vase():
    g = bruit(3, 31, 5); f = bruit(7, 33, 4)
    h = .4 * g + .45 * f
    eau = lisse(.36, .24, h)
    cible = melange(melange(coul('#3a3322'), coul('#5d5233'), lisse(.25, .75, h)), coul('#6d6a3c'), lisse(.6, .9, bruit(5, 35, 4)) * .55)
    cible = melange(cible, coul('#333325'), eau * .7)
    t = Toile(cible, 0); t.h[:] = h
    ang = bruit(3, 36, 2) * np.pi * 2
    coups(t, cible, 5200, 110, 34, ang, 37, .06, 4, .03)
    coups(t, cible, 12000, 52, 15, ang + .5, 38, .08, 3, .03)
    r = np.random.default_rng(39)
    for _ in range(420):                                     # racines et brindilles
        x, y = r.random(2) * N
        if eau[int(y), int(x)] > .5: continue
        brin(t, x, y, r.random() * 6.3, r.uniform(60, 210), r.uniform(7, 15), coul('#2a2115'), coul('#6b5434') * r.uniform(.7, 1.1), .7, .62, r.normal() * 1.4, 8)
    tapis(t, 5200, 32, [coul('#333a1e'), coul('#5f6b30'), coul('#76793a'), coul('#8f8b4a')], h=(.4, .8), champ=lisse(.55, .85, h) * .9)
    for _ in range(320):
        x, y = r.random(2) * N; galet(t, x, y, r.uniform(8, 22), coul('#5b5341') * r.uniform(.8, 1.1), .6, r)
    c = melange(t.c, kuwahara(t.c, 6), .5)
    h = flou(t.h, 2) * (1 - eau) + .3 * eau                    # les creux gardent une surface d'eau plate
    return modele(c, h, 40, .3, .5, 16), np.clip(h, 0, 1), 26


def sable():
    d = (bruit(2, 41, 3) - .5) * 1.5 + (bruit(6, 42, 3) - .5) * .32
    ph = (Y / N * 13 + d * 2.2) % 1
    ride = np.where(ph < .7, lisse(0, .7, ph), lisse(1, .7, ph))     # pente douce au vent, raide sous le vent
    force = .35 + .65 * lisse(.2, .7, bruit(3, 43, 3))
    h = ride * force * .6 + bruit(4, 44, 3) * .3
    cible = melange(coul('#b98a4c'), coul('#e0b878'), lisse(.1, .85, h))
    cible = melange(cible, coul('#c98f52'), bruit(3, 45, 4) * .5)
    t = Toile(cible, 0); t.h[:] = h
    ang = (bruit(2, 41, 3) - .5) * 1.2
    coups(t, cible, 6000, 130, 26, ang, 46, .035, 4)
    coups(t, cible, 13000, 60, 11, ang, 47, .045, 3)
    r = np.random.default_rng(48)
    for _ in range(520):
        x, y = r.random(2) * N; galet(t, x, y, r.uniform(5, 17) * (1.6 if r.random() < .05 else 1), melange(coul('#a5835a'), coul('#cdb389'), r.random()), t.h[int(y), int(x)] + .05, r)
    c = melange(t.c, kuwahara(t.c, 6), .5)
    return modele(c, flou(t.h, 3), 60, .3, .35, 18), np.clip(flou(t.h, 2), 0, 1), 40


def neige():
    h = .6 * bruit(2, 51, 3) + .28 * bruit(5, 52, 3) + .12 * bruit(9, 53, 3, fy=16)
    cible = melange(coul('#c6d5e3'), coul('#f0f4f6'), lisse(.15, .7, h))
    nx, ny = normale(flou(h, 6), 420)
    l = -nx * .7 - ny * .7
    cible = melange(cible, coul('#a6bdd2'), np.clip(-l, 0, 1) * .5)
    cible = melange(cible, coul('#fff8ea'), np.clip(l, 0, 1) * .7)
    t = Toile(cible, 0); t.h[:] = h
    ang = bruit(2, 54, 2) * np.pi * 1.2
    coups(t, cible, 4200, 170, 46, ang, 55, .02, 4)
    coups(t, cible, 9000, 80, 20, ang, 56, .028, 3)
    r = np.random.default_rng(57)
    for _ in range(900):                                     # cristaux
        x, y = r.random(2) * N; s = r.uniform(2, 5)
        t.pose(np.array([[x - s, y], [x, y - s * 1.6], [x + s, y], [x, y + s * 1.6]], np.float32), (1, 1, 1))
    return np.clip(melange(t.c, kuwahara(t.c, 8), .6), 0, 1), h, 46


def basalte():
    bord, ident, _, _ = cellules(5, 5, 61, .95, True)
    bord, ident = deforme(90, 5, 62, bord, ident); bord, ident = deforme(22, 22, 60, bord, ident)
    t1, it = taille(9, 9, 63, 1.1); t1, it = deforme(24, 14, 64, t1, it)
    t2, _ = taille(24, 24, 59, 1.); t2 = deforme(12, 30, 58, t2)
    plaque = lisse(10, 60, bord)
    h = np.clip(.18 + plaque * (.34 + .22 * par_cellule(ident, 65)) + (t1 - .25) * .42 * (.3 + .7 * plaque) + (t2 - .25) * .1, 0, 1)
    nx, ny = normale(flou(h, 3), 150); l = -nx * .7 - ny * .7
    cible = melange(coul('#2e2825'), coul('#544c47'), lisse(.25, .95, h))
    cible = melange(cible, coul('#63524a'), lisse(.55, .95, bruit(4, 67, 4)) * .55)
    cible = cible * (.86 + .28 * par_cellule(it, 68))[..., None]
    cible = melange(cible, coul('#17110f'), np.clip(-l, 0, 1) * .75); cible = melange(cible, coul('#8a7b70'), np.clip(l, 0, 1) * .55)
    t = Toile(cible, 0); t.h[:] = h
    ang = par_cellule(it, 69) * np.pi
    coups(t, cible, 6000, 92, 28, ang, 70, .05, 4, .02)
    coups(t, cible, 12000, 42, 13, ang + .5, 71, .06, 3, .02)
    c = melange(t.c, kuwahara(t.c, 7), .6)
    c = modele(c, h, 40, .2, .5, 14)
    # fissures : froides et noires presque partout, incandescentes par endroits seulement ; hauteur nulle = masque d'émission
    vie = lisse(.5, .72, bruit(3, 73, 3)); large = 5 + 25 * vie * bruit(9, 72, 3)
    noir = lisse(20, 4, bord + (bruit(18, 74, 2) - .5) * 12)
    c = melange(c, coul('#120c0a'), noir * .92)
    feu = lisse(1, 0, bord / large) * vie
    lave = melange(coul('#4a0f09'), coul('#d9481c'), lisse(.1, .5, feu)); lave = melange(lave, coul('#ffc65a'), lisse(.55, .95, feu))
    halo = np.clip(flou(feu, 26) * 1.6, 0, 1) * (1 - lisse(.0, .2, feu))
    c = c + halo[..., None] * coul('#c2401a') * .4
    c = melange(c, lave, lisse(.02, .25, feu))
    h = np.clip(flou(h, 1.4) * (1 - .8 * noir), .12, 1)
    return c, h * (1 - lisse(.02, .5, feu)), 60


def bord_de(ident):
    """1 sur les frontières entre blocs visibles, 0 ailleurs."""
    return ((ident != np.roll(ident, 1, 0)) | (ident != np.roll(ident, 1, 1)) | (ident != np.roll(ident, -1, 0)) | (ident != np.roll(ident, -1, 1))).astype(np.float32)


def roche():
    # falaise taillée : de grandes dalles à facettes planes, des éclats plus petits, quelques bancs en surplomb ; arêtes franches, fissures par endroits
    a, ia = taille(3, 5, 281, 1.25, 5, .9); a, ia = deforme(34, 5, 82, a, ia)
    b, ib = taille(6, 12, 283, 1.2, 5, .9); b, ib = deforme(20, 9, 84, b, ib)
    c1, ic = taille(15, 26, 285, 1.1, 5, .8); c1 = deforme(10, 20, 86, c1)
    y = Y + (bruit(2, 181, 3) - .5) * 420 + (bruit(9, 182, 3) - .5) * 60; ph = (y / N * 5) % 1                      # bancs : la roche avance peu à peu puis rentre d'un coup
    banc = ph * lisse(1, .955, ph) * lisse(.3, .62, bruit(3, 183, 3)); ligne = lisse(.94, .965, ph) * lisse(1, .985, ph) * lisse(.35, .6, bruit(3, 183, 3))
    h = .52 * a + .3 * b + .11 * c1 + .15 * (1 - banc) + .02 * bruit(14, 91, 3)
    lo, hi = np.percentile(h, (.3, 99.7)); h = np.clip((h - lo) / (hi - lo), 0, 1)
    fend = np.clip(flou(bord_de(ia), 3.2) * 7, 0, 1) * lisse(.42, .62, bruit(4, 87, 2)); fin = np.clip(flou(bord_de(ib), 2.) * 5, 0, 1) * lisse(.5, .7, bruit(6, 88, 2)); fend = np.maximum(fend, ligne)
    h = h * (1 - .3 * fend) * (1 - .12 * fin)
    nx, ny = normale(flou(h, 2), 420); l = -nx * .5 - ny * .86
    cible = melange(coul('#625a4e'), coul('#8d8373'), lisse(.05, .85, h))
    cible = melange(cible, coul('#86705a'), bruit(3, 92, 4) * .45)
    cible = cible * (.9 + .2 * par_cellule(ia, 93))[..., None] * (.92 + .16 * par_cellule(ib, 94))[..., None]
    cible = melange(cible, coul('#383330'), np.clip(-l * 1.1, 0, 1) * .78)
    cible = melange(cible, coul('#c9bb9f'), np.clip(l * 1.05, 0, 1) * .6)
    t = Toile(cible, 0); t.h[:] = h
    ang = np.arctan2(nx, -ny) + (bruit(4, 95, 2) - .5) * .4                     # le pinceau suit les arêtes
    coups(t, cible, 5000, 110, 34, ang, 96, .022, 4, 0)
    coups(t, cible, 13000, 48, 14, ang, 97, .03, 3, 0)
    c = melange(melange(cible, t.c, .7), kuwahara(t.c, 8), .6)
    creux = np.clip((flou(h, 24) - h) * 4.5, 0, 1); c = melange(c, coul('#2b2624'), creux * .6)
    c = melange(c, coul('#26211f'), fend * .72); c = melange(c, coul('#38322e'), fin * .5)
    arete = np.clip((flou(h, 1.5) - flou(h, 8)) * 16, 0, 1) * lisse(-.1, .3, l)          # filet de lumière sur l'arête haute des dalles
    c = melange(c, coul('#e2d6ba'), arete * .7)
    return np.clip(c, 0, 1), h, 110


def terre():
    g = bruit(3, 101, 4); f = bruit(8, 102, 4)
    h = .35 + .3 * g + .18 * f
    cible = melange(coul('#6d5337'), coul('#a08258'), lisse(.1, .95, .35 * g + .65 * f))
    cible = melange(cible, coul('#b89a6c'), lisse(.62, .95, bruit(5, 103, 4)) * .6)
    t = Toile(cible, 0); t.h[:] = h
    ang = bruit(2, 104, 2) * np.pi * 2
    coups(t, cible, 6500, 110, 34, ang, 105, .05, 4, .03)
    coups(t, cible, 13000, 50, 14, ang + .6, 106, .07, 3, .03)
    r = np.random.default_rng(107); tas = bruit(5, 108, 3)
    for _ in range(3400):
        x, y = r.random(2) * N
        if r.random() > lisse(.4, .95, tas[int(y), int(x)]) * .8 + .1: continue
        s = r.uniform(5, 15) if r.random() < .9 else r.uniform(16, 38)
        galet(t, x, y, s, melange(coul('#80694c'), coul('#a08f72'), r.random()) * r.uniform(.8, 1.05), t.h[int(y), int(x)] + .1, r)
    tapis(t, 2600, 109, [coul('#4a4a26'), coul('#7d8a3e'), coul('#9a9348'), coul('#b5a75c')], long=(24, 48), h=(.4, .7), champ=lisse(.7, .95, bruit(6, 110, 3)))
    c = melange(t.c, kuwahara(t.c, 5), .45)
    return modele(c, t.h, 34, .26, .45, 14), np.clip(flou(t.h, 1.4), 0, 1), 26


def pave():
    bord, ident, mx, my = cellules(14, 17, 111, .5, True); bord, ident, mx, my = deforme(13, 12, 112, bord, ident, mx, my)
    joint = 7
    d = np.clip((bord - joint) / 36, 0, 1)
    dome = np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1))
    a, b, c_ = (par_cellule(ident, s) - .5 for s in (113, 114, 115))
    pierre = lisse(joint - 3, joint + 5, bord)
    h = pierre * (.5 + .3 * dome + .12 * c_ + (mx * a + my * b) / 60 * .08 + (bruit(12, 116, 4) - .5) * .1) + (1 - pierre) * (.3 + .1 * bruit(16, 117, 3))
    col = melange(melange(coul('#7d7467'), coul('#90866f'), par_cellule(ident, 118)), coul('#85725a'), lisse(.75, .98, par_cellule(ident, 119)) * .8)
    col = col * (.92 + .15 * par_cellule(ident, 120))[..., None] * (.93 + .14 * bruit(3, 127, 3))[..., None]
    nx, ny = normale(flou(h, 3), 90)
    l = -nx * .7 - ny * .7
    col = melange(col, coul('#544d44'), np.clip(-l, 0, 1) * .5); col = melange(col, coul('#c2b598'), np.clip(l, 0, 1) * .4)
    sol = melange(coul('#5b4d39'), coul('#62603a'), lisse(.5, .8, bruit(6, 121, 3)))
    cible = melange(sol, col, pierre)
    t = Toile(cible, 0); t.h[:] = h
    ang = par_cellule(ident, 122) * np.pi
    coups(t, cible, 9000, 42, 17, ang, 123, .03, 4, .01)
    coups(t, cible, 15000, 26, 8, ang + .4, 124, .04, 3, .01)
    t.c = melange(sol * (.88 + .24 * bruit(16, 125, 3))[..., None], t.c, lisse(joint - 5, joint + 1, bord))
    tapis(t, 2200, 126, [coul('#4a5230'), coul('#66703a'), coul('#7a8042'), coul('#8d8a4e')], long=(11, 24), larg=(4, 7), h=(.35, .55), champ=(1 - pierre) * lisse(.55, .8, bruit(6, 121, 3)))
    c = melange(t.c, kuwahara(t.c, 5), .55)
    h = np.clip(flou(np.where(pierre > .5, h, t.h * .85), 1.6), 0, 1)
    return modele(c, h, 26, .12, .45, 11), h, 34


COUCHES = [herbe, automne, vase, sable, neige, basalte, roche, terre, pave]


def ecrit(f):
    c, h, force = f()
    h = np.clip(h, 0, 1); p = lambda a: cv2.resize(a, (OUT, OUT), interpolation=cv2.INTER_AREA)
    h1 = p(h); nx, ny = normale(h1, force * OUT / N * 1.6)
    # hauteur étalée sur 0..1 : le mélange par hauteur compare les couches entre elles ; le basalte garde 0 = lave
    lo, hi = (0, h1.max()) if f is basalte else np.percentile(h1, (.5, 99.5))
    h1 = np.clip((h1 - lo) / (hi - lo), 0, 1)
    b = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
    Image.fromarray(b(p(np.clip(c, 0, 1)))).save(os.path.join(TMP, f.__name__ + '_c.png'))
    Image.fromarray(b(np.stack([nx * .5 + .5, ny * .5 + .5, h1], 2))).save(os.path.join(TMP, f.__name__ + '_n.png'))


def assemble():
    for suf, nom, q in (('_c', 'couleur', 86), ('_n', 'relief', 88)):
        im = [np.asarray(Image.open(os.path.join(TMP, f.__name__ + suf + '.png'))).copy() for f in COUCHES]
        for f, i in zip(COUCHES, im):    # le motif large est retiré (il dessinerait une grille au loin) : le shader apporte les grandes variations
            if f not in (basalte, pave):
                v = i[..., (0, 1, 2) if suf == '_c' else (2, 2, 2)].astype(np.float32) / 255; v = np.clip(v - (flou(v, 60) - v.mean((0, 1))) * .9, 0, 1) * 255 + .5
                i[..., (0, 1, 2) if suf == '_c' else (2,)] = v[..., :3 if suf == '_c' else 1]
        Image.fromarray(np.concatenate(im)).save(os.path.join(FIN, nom + '.webp'), quality=q, method=6)
        print(nom, os.path.getsize(os.path.join(FIN, nom + '.webp')) // 1024, 'Ko')
        if suf == '_c':
            print('moyennes linéaires :', [[round(float(v), 4) for v in ((i / 255.) ** 2.2).mean((0, 1))] for i in im])


if __name__ == '__main__':
    os.makedirs(TMP, exist_ok=True); os.makedirs(FIN, exist_ok=True)
    voulu = set(sys.argv[1:])
    for f in COUCHES:
        if f.__name__ in voulu or (not voulu and not os.path.exists(os.path.join(TMP, f.__name__ + '_n.png'))):
            t0 = time.time(); ecrit(f); print(f.__name__, round(time.time() - t0, 1), 's', flush=True)
    if all(os.path.exists(os.path.join(TMP, f.__name__ + '_n.png')) for f in COUCHES):
        assemble()
