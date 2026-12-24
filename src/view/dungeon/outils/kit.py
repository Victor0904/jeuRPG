from mathutils import Euler
# Kit des donjons : blender -b --factory-startup -P kit.py -- <structure|decor|statues|objets>  → public/assets/donjon/kit.<groupe>.{bin,json}
# Devant = -Y (devient +Z dans le jeu), origine au sol, sauf pièces murales (origine au mur) et articulées (origine au pivot).
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modeleur import *
import modeleur as M
groupe = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'structure'
pi = math.pi; R = random.Random(9)
vide()
def cercle(n, r, dec=0.): return [(math.cos(2 * pi * (i + dec) / n) * r, math.sin(2 * pi * (i + dec) / n) * r, math.degrees(2 * pi * (i + dec) / n)) for i in range(n)]
def arc(r, a0, a1, n, c=(0, 0)): return [(c[0] + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r, c[1] + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * r) for i in range(n + 1)]
def courbe(P, n=8):
    """Catmull-Rom"""
    P = [V(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]

# ═════════════ STRUCTURE : piliers (7 m), arches, étais, rails, portes
def structure():
    p = Piece('pilier_gothique')
    p.boite((1.7, 1.7, .35), b=.06).boite((1.45, 1.45, .3), (0, 0, .35), b=.09).tour([(.72, .62), (.76, .7), (.7, .8), (.6, .9)], n=8, r=(0, 0, 22.5))
    p.tour([(.52, .85), (.5, 1.3), (.5, 5.4), (.52, 5.7)], n=8, r=(0, 0, 22.5), slot=TAILLE)
    for x, y, a in cercle(4, .56): p.tour([(.2, .62), (.2, .85), (.15, .95), (.15, 5.55), (.21, 5.68), (.21, 5.8)], (x, y, 0), n=10)
    p.tour([(.56, 5.6), (.62, 5.72), (.6, 5.82), (.7, 6.1), (.92, 6.38)], n=8, r=(0, 0, 22.5)).boite((1.75, 1.75, .3), (0, 0, 6.35), b=.05).boite((1.5, 1.5, .4), (0, 0, 6.65), b=.06)
    for x, y, a in cercle(8, .74, .5): p.boite((.2, .2, .42), (x, y, 5.92), (18 * math.sin(math.radians(a)) * -1, 18 * math.cos(math.radians(a)), a), b=.05, haut=(1.5, 1.6))
    p = Piece('pilier_marbre')
    p.boite((1.75, 1.75, .3), b=.05).tour([(.8, .3), (.86, .42), (.8, .54), (.68, .6), (.68, .68), (.76, .78), (.7, .88), (.6, .94)], n=24)
    p.tour([(.6, .94), (.585, 1.3), (.56, 3), (.5, 5.75)], n=32, cannele=.09, lisse=60).tour([(.5, 5.75), (.58, 5.82), (.52, 5.9), (.56, 6.0), (.75, 6.3), (.9, 6.45)], n=24)
    for k, (ra, z, nb) in enumerate([(.6, 6.05, 8), (.72, 6.22, 8)]):
        for x, y, a in cercle(nb, ra, k * .5): p.tour([(.0, -.12), (.16, -.05), (.15, .1), (.05, .2), (0, .2)], (x, y, z), (0, 35, a), n=7)
    p.boite((1.8, 1.8, .22), (0, 0, 6.42), b=.05).boite((1.5, 1.5, .4), (0, 0, 6.63))
    p = Piece('pilier_lotus')
    p.tour([(1.05, 0), (1.05, .3), (.95, .4)], n=24).tour([(.72, .4), (.86, .9), (.88, 1.6), (.8, 4.6), (.7, 5.2)], n=20, slot=ACCENT, uv=None)
    for z in (4.75, 4.9, 5.05): p.tour([(.77, z), (.8, z + .05), (.77, z + .1)], n=20, slot=TAILLE, teinte=OR)
    for x, y, a in cercle(10, .74): p.plaque([(-.2, .4), (.2, .4), (.13, 1.0), (0, 1.45), (-.13, 1.0)], .1, (x * 1.07, y * 1.07, 0), (0, 0, a + 90), slot=TAILLE, teinte=(.5, .85, .85))
    p.tour([(.7, 5.15), (.72, 5.4), (.88, 5.9), (1.2, 6.3), (1.16, 6.38), (.8, 6.4)], n=20, cannele=.05).boite((1.5, 1.5, .62), (0, 0, 6.38))
    for x, y, a in cercle(10, .93): p.plaque([(-.24, 0), (.24, 0), (.3, .45), (0, .85), (-.3, .45)], .07, (x * .87, y * .87, 5.42), (-24, 0, a + 90), slot=TAILLE, teinte=(.55, .9, .85) if int(a) % 72 < 10 else OR)
    p = Piece('pilier_brique')
    p.boite((1.8, 1.8, .4), b=.06).boite((1.5, 1.5, 5.4), (0, 0, .4), slot=MUR, b=.05)
    for z in (2.2, 4.0): p.boite((1.62, 1.62, .22), (0, 0, z), b=.05)
    p.boite((1.75, 1.75, .3), (0, 0, 5.7)).boite((2.1, 2.1, .35), (0, 0, 6.0), b=.08).boite((1.6, 1.6, .7), (0, 0, 6.35), slot=MUR)
    p = Piece('pilier_forge')
    p.boite((1.8, 1.8, .5), slot=METAL, b=.08).boite((1.3, 1.3, 5.6), (0, 0, .5), b=.12)
    for z in (1.1, 2.9, 4.7): p.boite((1.5, 1.5, .4), (0, 0, z), slot=METAL, b=.05)
    for x, y, a in cercle(4, .68, .5): p.boite((.22, .22, 5.6), (x * 1.02, y * 1.02, .4), (0, 0, a), slot=METAL, b=.03)
    p.boite((1.6, 1.6, .35), (0, 0, 6.0), slot=METAL, b=.06, haut=(1.25, 1.25)).boite((2.0, 2.0, .7), (0, 0, 6.32), slot=METAL, b=.06)
    p = Piece('pilier_bois')
    p.boite((.5, .5, 6.6), slot=BOIS, fil='z', b=.05, bosse=.03).boite((.72, .72, .3), b=.06).boite((2.6, .45, .4), (0, 0, 6.6), slot=BOIS, fil='x', b=.05)
    for q in (-1, 1): p.boite((.26, .26, 1.7), (q * .95, 0, 5.35), (0, -q * 42 + 0, 0), slot=BOIS, fil='z', b=.04)
    for z in (1.0, 5.2): p.boite((.56, .56, .14), (0, 0, z), slot=METAL, b=.02)
    p = Piece('pilier_brise')
    p.boite((1.7, 1.7, .35), b=.06).boite((1.45, 1.45, .3), (0, 0, .35), b=.09).tour([(.6, .65), (.52, .9), (.5, 1.6)], n=8, r=(0, 0, 22.5)).rocher((1.0, 1.0, .9), (0, 0, 1.45), (12, 8, 20), 4, slot=TAILLE).rocher((.8, .7, .5), (1.05, -.5, 0), (0, 0, 30), 7, slot=TAILLE).rocher((.5, .5, .35), (.6, -1.1, 0), (0, 0, 70), 8, slot=TAILLE)
    for nom, g, large, slot in (('pilier_roche', 3, 1.0, ROCHE), ('pilier_glace', 11, .8, ACCENT)):
        p = Piece(nom); prof = [(1.5, 0), (1.25, .6), (.95, 1.5), (.72, 2.6), (.62, 3.6), (.7, 4.7), (.95, 5.7), (1.3, 6.5), (1.7, 7)]
        if slot == ACCENT: prof = [(1.4, 0), (1.0, .7), (.72, 1.8), (.5, 3.2), (.58, 4.6), (.9, 5.8), (1.6, 7)]
        prof = [V((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) for a, b in zip(prof, prof[1:]) for t in (0, .5)] + [V(prof[-1])]
        p.tour([(q[0], q[1]) for q in prof], n=14, slot=slot, bosse=.3 if slot == ROCHE else .16, lisse=24 if slot == ROCHE else 50, teinte=BLANC if slot == ROCHE else (.62, .85, 1.0), em=0 if slot == ROCHE else .06)
        for i in range(7): x, y, a = cercle(7, 1.25, .3)[i]; (p.rocher((.9, .8, .7), (x, y, 0), (0, 0, a), g + i) if slot == ROCHE else p.cristal(.16 + .1 * R.random(), .7 + R.random(), (x, y, 0), (14 * math.sin(math.radians(a)), -14 * math.cos(math.radians(a)), 0), i, em=.12, inst=0, teinte=(.6, .85, 1.)))
    p = Piece('pilier_basalte')
    for i, (x, y) in enumerate([(0, 0)] + [(c[0], c[1]) for c in cercle(6, .56)] + [(c[0], c[1]) for c in cercle(9, 1.02, .2)]):
        h = 7 if i < 7 else R.choice([.6, 1.1, 1.8, 2.6, 7, .9]); p.tour([(.31, 0), (.31, h - .05), (.27, h)], (x, y, 0), (0, 0, 30 + R.random() * 6), n=6, slot=ROCHE, lisse=20)
    p = Piece('pilier_racine')
    for i in range(7):
        a = 2 * pi * i / 7; k = [(math.cos(a + z * .22 + .3 * math.sin(z * .9 + i)) * ra, math.sin(a + z * .22 + .3 * math.sin(z * .9 + i)) * ra, z) for z, ra in ((-.1, 1.7), (.35, .95), (1.2, .55), (2.6, .42), (4.2, .42), (5.6, .6), (6.5, 1.1), (7.1, 1.9))]
        p.tube(courbe(k, 4), [(.16 + .16 * math.sin(pi * min(1, j / 27))) * (1.15 if i % 2 else .95) for j in range(29)], slot=ACCENT, n=8, lisse=60)
    p.tour([(.45, 0), (.36, 1), (.33, 3.5), (.4, 6), (.7, 7)], n=10, slot=ACCENT)
    # cadre d'étai : passage de 5 m, 4,6 m de haut, à mettre à l'échelle du couloir
    p = Piece('etai')
    for q in (-1, 1):
        p.boite((.42, .42, 4.5), (q * 2.45, 0, 0), (0, -q * 4, 0), slot=BOIS, fil='z', b=.05, bosse=.04).boite((.3, .3, 1.7), (q * 2.05, 0, 3.05), (0, -q * 44, 0), slot=BOIS, fil='z', b=.04).rocher((.7, .7, .4), (q * 2.5, 0, 0), graine=3 + q, slot=TAILLE).boite((.5, .5, .12), (q * 2.3, 0, 3.0), (0, -q * 4, 0), slot=METAL, b=.02)
        for z in (.25, .4): p.tour([(.25, 0), (.27, .05), (.25, .1)], (q * 2.12, 0, 4.0 + z * .4), (0, 90, 0), n=10, slot=BOIS, teinte=CORDE)
    p.boite((5.6, .48, .46), (0, 0, 4.4), slot=BOIS, fil='x', b=.06, bosse=.05).boite((3.6, .3, .2), (.4, .1, 4.84), (0, 2, 3), slot=BOIS, fil='x', b=.03)
    p = Piece('rail')
    for y in (-.65, 0, .65): p.boite((1.7, .24, .1), (R.uniform(-.06, .06), y, 0), (0, 0, R.uniform(-4, 4)), slot=BOIS, fil='x', b=.02)
    for q in (-1, 1): p.boite((.07, 2.0, .16), (q * .55, 0, .07), slot=METAL, b=.015, maxi=0)
    p = Piece('arche_racine')
    for i in range(5):
        k = [(math.cos(t) * (2.9 + .22 * math.sin(i * 2 + t * 3)), (i - 2) * .22 + .35 * math.sin(t * 2.3 + i * 1.7), math.sin(t) * (4.3 + .2 * math.cos(i + t * 4)) - .15) for t in [pi * q / 10 for q in range(11)]]
        p.tube(courbe(k, 3), [.13 + .15 * abs(math.cos(pi * j / 30)) + .03 * (i % 2) for j in range(31)], slot=ACCENT, n=8, lisse=60)
    for i in range(6): t = pi * (i + 1) / 7; x, z = math.cos(t) * 2.75, math.sin(t) * 4.1; p.tube(courbe([(x, 0, z), (x * .96, .1, z - .4 - .2 * (i % 3)), (x * .97, -.05, z - .9 - .3 * (i % 2))], 4), [.05 - .005 * j for j in range(9)], slot=ACCENT, n=5)
    # portes (6 m de large, 5,6 m de haut), origine au sol
    p = Piece('porte_herse', ao=.6)
    for i in range(9): x = -2.8 + i * .7; p.boite((.16, .13, 5.5), (x, 0, .28), slot=METAL, b=.03).tour([(.0, -.28), (.11, 0), (.09, .1)], (x, 0, .3), n=4, slot=METAL, r=(0, 0, 45), lisse=20)
    for z in (.9, 1.9, 2.9, 3.9, 4.9): p.boite((6.0, .2, .17), (0, 0, z), slot=METAL, b=.03, fil='x')
    for i in range(9):
        for z in (.9, 1.9, 2.9, 3.9, 4.9): p.tour([(.11, -.02), (.09, .04), (0, .07)], (-2.8 + i * .7, -.1, z + .085), (90, 0, 0), n=6, slot=METAL, lisse=60)
    p = Piece('porte_bois', ao=.7)
    for i in range(8): p.boite((.73, .18, 5.5 - .12 * (i % 3)), (-2.63 + i * .75, 0, .04), slot=BOIS, fil='z', b=.03, bosse=.01)
    for z in (.7, 2.6, 4.5): p.boite((6.1, .34, .36), (0, 0, z), slot=BOIS, fil='x', b=.05)
    for q in (-1, 1): p.boite((.3, .3, 2.5), (q * 1.45, -.02, .95), (0, q * 48, 0), slot=BOIS, fil='z', b=.04)
    for x in (-2.7, -1, 1, 2.7):
        for z in (.7, 2.6, 4.5): p.boite((.34, .4, .16), (x, 0, z + .1), slot=METAL, b=.03)
    p = Piece('porte_pierre', ao=.7)
    p.boite((6.1, .5, 5.6), slot=TAILLE, b=.08, maxi=.9).boite((5.3, .62, 4.7), (0, 0, .45), slot=ACCENT, b=.05, maxi=.9)
    p.tour([(1.25, 0), (1.25, .12), (1.1, .2), (1.0, .14), (.62, .14), (.55, .24), (0, .28)], (0, -.28, 2.9), (90, 0, 0), n=24, teinte=OR, slot=METAL)
    for x, y, a in cercle(12, 1.0): p.boite((.14, .3, .1), (x, -.42, 2.9 + y), (0, -a + 90, 0), slot=METAL, teinte=OR, b=.02)
    p = Piece('porte_racine', ao=.8)
    for i in range(11):
        x = -2.9 + i * .58; k = [(x + .5 * math.sin(z * 1.1 + i * 1.9), .14 * math.sin(z * 2 + i), z) for z in (-.1, 1, 2, 3, 4, 5, 5.7)]; p.tube(courbe(k, 3), [.19 - .003 * j + .03 * (i % 3) for j in range(19)], slot=ACCENT, n=7, lisse=60)
    for i in range(5): k = [(x, .18 * math.sin(x * 1.7 + i), .8 + i * 1.05 + .3 * math.sin(x * 1.3 + i * 2)) for x in (-3, -2, -1, 0, 1, 2, 3)]; p.tube(courbe(k, 3), .11, slot=ACCENT, n=6, lisse=60)
    # pièges
    p = Piece('pics_plaque'); p.boite((2, 2, .06), slot=METAL, b=.02, maxi=.4)
    for i in range(9): p.tour([(.13, .05), (.13, .08), (.1, .085), (.09, .0)], (-.66 + (i % 3) * .66, -.66 + i // 3 * .66, 0), n=10, slot=METAL, teinte=NOIR)
    p = Piece('pics', sol=False)
    for i in range(9): p.tour([(.09, -1.0), (.08, .55), (.0, 1.05)], (-.66 + (i % 3) * .66, -.66 + i // 3 * .66, 0), n=6, slot=METAL, lisse=20, teinte=(1.3, 1.3, 1.3))
    p = Piece('lame', sol=False)  # pivot en haut, lame vers le bas (5 m)
    p.tour([(.09, -4.1), (.09, 0)], n=8, slot=METAL).boite((.5, .34, .34), (0, 0, -.2), slot=METAL).boite((.34, .3, .6), (0, 0, -4.3), slot=METAL, b=.05)
    p.plaque([(-1.25, .28), (-.85, -.28), (-.35, -.55), (0, -.62), (.35, -.55), (.85, -.28), (1.25, .28), (.55, .1), (0, .05), (-.55, .1)], .09, (0, 0, -4.4), b=.035, teinte=(1.4, 1.4, 1.45))
    p = Piece('buse'); p.tour([(.55, 0), (.55, .08), (.42, .14), (.34, .1), (.3, .02), (0, .02)], n=12, slot=METAL)
    for i in range(3): p.boite((.62, .06, .05), (0, -.18 + i * .18, .09), slot=METAL, b=.01)
    p = Piece('geyser')
    for x, y, a in cercle(9, .95): p.rocher((.75, .6, .5 + .25 * R.random()), (x, y, 0), (0, 0, a), int(a) + 3)
    p.tour([(.95, .1), (.6, .16), (0, .1)], n=14, slot=ACCENT, teinte=(1.9, .6, .15), em=1)

# ═════════════ DÉCOR : roches, cristaux, mines, nid, racines, eaux, carrière, forge
def decor():
    for nom, d, g in (('rocher_a', (2.1, 1.7, 1.5), 21), ('rocher_b', (3.1, 2.6, 2.4), 34)): p = Piece(nom); p.rocher(d, graine=g, coupes=20).rocher((d[0] * .5, d[1] * .5, d[2] * .45), (d[0] * .42, -d[1] * .3, 0), (0, 0, 40), g + 1).rocher((d[0] * .28, d[1] * .3, d[2] * .25), (-d[0] * .45, -d[1] * .35, 0), (0, 0, 10), g + 2)
    p = Piece('eboulis')
    for i in range(11): a = R.random() * 6.28; q = R.random() ** .6 * 1.05; e = (.75 - q * .4) * (.7 + R.random() * .5); p.rocher((e, e * .9, e * .8), (math.cos(a) * q, math.sin(a) * q, 0), (R.uniform(-15, 15), R.uniform(-15, 15), R.random() * 360), 60 + i, coupes=11)
    for nom, L in (('stalagmite_a', [(0, 0, .42, 2.4), (.5, .1, .25, 1.1), (-.35, -.35, .2, .8)]), ('stalagmite_b', [(0, 0, .62, 3.7), (.75, -.2, .36, 1.9), (-.55, .45, .3, 1.3), (.1, -.75, .22, .8)])):
        p = Piece(nom)
        for i, (x, y, ra, h) in enumerate(L): p.tour([(ra * 1.35, 0), (ra * .95, h * .1), (ra * .72, h * .3), (ra * .5, h * .55), (ra * .24, h * .84), (0, h)], (x, y, 0), (R.uniform(-4, 4), R.uniform(-4, 4), 0), n=9, slot=ROCHE, bosse=.09 * ra / .42, lisse=30, inst=1)
    p = Piece('stalactites', sol=False)
    for i in range(7): a = R.random() * 6.28; q = R.random() * 1.1; h = 2.6 * (1 - q * .55) * (.6 + R.random() * .5); ra = .16 + h * .1; p.tour([(0, -h), (ra * .3, -h * .8), (ra * .6, -h * .45), (ra, -h * .1), (ra * 1.8, .5)], (math.cos(a) * q, math.sin(a) * q, 0), n=8, slot=ROCHE, bosse=.05, lisse=30, inst=1)
    def grappe(nom, L, g, socle):
        p = Piece(nom)
        for i, (x, y, ra, h, ix, iy) in enumerate(L): p.cristal(ra, h, (x, y, -.05), (ix, iy, R.random() * 60), g + i)
        for i, (x, y, a) in enumerate(cercle(5, socle, .2)): p.rocher((socle * .9, socle * .8, socle * .55), (x, y, 0), (0, 0, a), g + i, coupes=11)
    grappe('cristal_a', [(0, 0, .2, 1.6, 4, -3), (.24, .05, .14, 1.05, 4, 22), (-.22, -.1, .15, 1.15, 10, -20), (.02, -.26, .12, .8, 28, 0), (-.04, .24, .11, .75, -24, 6)], 3, .42)
    grappe('cristal_b', [(0, 0, .36, 2.5, -3, 4), (.42, .12, .25, 1.7, -4, 24), (-.42, 0, .26, 1.9, 5, -20), (.1, -.45, .2, 1.3, 27, 4), (-.12, .42, .2, 1.4, -24, -6), (.55, -.42, .13, .8, 28, 30), (-.6, -.4, .12, .7, 25, -32)], 17, .7)
    grappe('cristal_geant', [(0, 0, .85, 6.4, 3, 6), (1.0, .2, .6, 4.4, -4, 26), (-1.0, .1, .62, 4.9, 4, -20), (.2, -1.0, .5, 3.4, 27, 3), (-.3, 1.0, .5, 3.6, -24, -5), (1.3, -.9, .3, 2.0, 28, 32), (-1.4, -.9, .3, 1.8, 26, -34), (-1.1, 1.0, .25, 1.6, -30, -28)], 29, 1.35)
    # mines
    for plein in (0, 1):
        p = Piece('wagonnet_plein' if plein else 'wagonnet')
        for q in (-1, 1): p.boite((.08, 1.75, .85), (q * .52, 0, .42), (0, q * 9, 0), slot=METAL, b=.02).boite((.98, .08, .85), (0, q * .86, .42), (-q * 7, 0, 0), slot=METAL, b=.02)
        p.boite((1.0, 1.7, .1), (0, 0, .38), slot=METAL).boite((1.36, .1, .1), (0, -.95, 1.2), slot=METAL, b=.03).boite((1.36, .1, .1), (0, .95, 1.2), slot=METAL, b=.03).boite((.1, 1.98, .1), (.64, 0, 1.2), slot=METAL, b=.03).boite((.1, 1.98, .1), (-.64, 0, 1.2), slot=METAL, b=.03).boite((.5, 2.2, .14), (0, 0, .28), slot=BOIS, fil='y')
        for x in (-.55, .55):
            for y in (-.55, .55): p.tour([(.24, -.05), (.24, .02), (.29, .02), (.29, .06), (.08, .09), (0, .09)], (x, y, .25), (0, 90 if x > 0 else -90, 0), n=14, slot=METAL)
        if plein:
            for i in range(12): e = .42 + R.random() * .2; p.rocher((e, e, e), (R.uniform(-.34, .34), R.uniform(-.66, .66), .82 + R.random() * .2), (R.random() * 90, R.random() * 90, 0), 80 + i, coupes=10, plat=False, slot=ROCHE)
            for i in range(5): p.cristal(.09, .36, (R.uniform(-.3, .3), R.uniform(-.6, .6), 1.12), (R.uniform(-40, 40), R.uniform(-40, 40), 0), i, em=.35, inst=0, teinte=(.45, 1.0, .75))
    p = Piece('tas_minerai')
    for i in range(14): a = R.random() * 6.28; q = R.random() ** .7 * .95; e = .5 * (.7 + R.random() * .5); p.rocher((e, e, e * .9), (math.cos(a) * q, math.sin(a) * q, max(0, .42 - q * .45)), (R.random() * 50, 0, R.random() * 360), 110 + i, coupes=10, plat=False)
    for i in range(6): a = R.random() * 6.28; q = R.random() * .6; p.cristal(.08, .32, (math.cos(a) * q, math.sin(a) * q, .6 - q * .4), (R.uniform(-45, 45), R.uniform(-45, 45), 0), i, em=.3, inst=0, teinte=(.45, 1.0, .75))
    p = Piece('planches')
    for i in range(7): p.boite((.3, 2.7, .09), (R.uniform(-.55, .55), R.uniform(-.1, .1), .095 * (i // 3)), (0, 0, R.uniform(-7, 7)), slot=BOIS, fil='y', b=.015)
    p = Piece('echafaudage')
    for x in (-1.5, 1.5):
        for y in (-.8, .8): p.boite((.2, .2, 5.0), (x, y, 0), slot=BOIS, fil='z', b=.03, bosse=.03)
    for z in (2.2, 4.4):
        for y in (-.8, .8): p.boite((3.5, .16, .18), (0, y, z), slot=BOIS, fil='x', b=.03)
        for i in range(5): p.boite((3.6, .32, .07), (R.uniform(-.1, .1), -.68 + i * .34, z + .18), (0, 0, R.uniform(-1.5, 1.5)), slot=BOIS, fil='x', b=.015)
    for q in (-1, 1): p.boite((.13, .13, 3.6), (0, -.86 * q, 2.2), (0, q * 58, 0), slot=BOIS, fil='z', b=.02, r=None) if 0 else p.boite((.13, .13, 3.5), (-1.45 * q, -.9 * q, .3), (0, q * 57, 0), slot=BOIS, fil='z', b=.02)
    for q in (-1, 1): p.boite((.1, .1, 4.9), (.7 + q * .26, -1.25, 0), (-9, 0, 0), slot=BOIS, fil='z', b=.02)
    for i in range(10): p.boite((.6, .07, .07), (.7, -1.22 + (.4 + i * .45) * .158, .4 + i * .45), slot=BOIS, fil='x', b=.01)
    p = Piece('grue')
    p.boite((2.6, 2.6, .35), slot=BOIS, fil='x', b=.05).boite((.65, .65, 8.4), (0, 0, .3), slot=BOIS, fil='z', b=.08, bosse=.04).boite((.42, 6.6, .5), (0, -2.0, 7.6), (7, 0, 0), slot=BOIS, fil='y', b=.06)
    for q in (-1, 1): p.boite((.3, .3, 2.7), (q * .95, 0, .3), (0, -q * 32, 0), slot=BOIS, fil='z')
    p.boite((.26, .26, 3.7), (0, -.2, 5.0), (47, 0, 0), slot=BOIS, fil='z').tour([(.55, -.25), (.5, -.2), (.3, -.18), (.3, .18), (.5, .2), (.55, .25)], (0, .55, 1.6), (0, 90, 0), n=14, slot=BOIS).tube([(0, -5.0, 8.1), (0, -5.0, 4.2)], .045, slot=BOIS, teinte=CORDE, n=6).tour([(.35, -.1), (.42, 0), (.35, .1)], (0, -5.0, 8.2), (0, 90, 0), n=12, slot=METAL).tube([(0, -4.9, 8.4), (0, .3, 8.8), (0, .55, 2.1)], .04, slot=BOIS, teinte=CORDE, n=6)
    p.boite((1.3, 1.3, .9), (0, -5.0, 3.2), slot=BOIS, fil='x', b=.05, haut=(1.15, 1.15)); [p.rocher((.6, .6, .55), (R.uniform(-.35, .35), -5 + R.uniform(-.35, .35), 3.85), (0, 0, i * 50), 140 + i, plat=False, coupes=10) for i in range(5)]
    p = Piece('haut_fourneau')
    p.tour([(2.4, 0), (2.4, .7), (2.15, .8), (2.05, 2.6), (1.8, 4.2), (1.25, 5.6), (1.15, 6.9), (1.35, 7.0), (1.35, 7.4), (1.0, 7.4), (.9, 6.6)], n=20, slot=MUR)
    for z, ra in ((1.0, 2.17), (2.7, 2.08), (4.3, 1.8), (5.6, 1.3)): p.tour([(ra, z - .14), (ra + .09, z - .1), (ra + .09, z + .1), (ra, z + .14)], n=20, slot=METAL)
    p.plaque([(-.95, .3), (-.95, 1.3)] + [(q[0], q[1]) for q in arc(.95, 180, 0, 8, (0, 1.3))][1:-1] + [(.95, 1.3), (.95, .3)], .3, (0, -2.02, .25), slot=ACCENT, teinte=(1.9, .75, .2), em=1, b=0)
    for a in [180 - i * 20 for i in range(10)]: p.boite((.42, .7, .4), (math.cos(math.radians(a)) * 1.15, -2.1, 1.5 + math.sin(math.radians(a)) * 1.15), (0, 90 - a, 0), b=.06)
    for q in (-1, 1): p.boite((.5, .75, 1.5), (q * 1.22, -2.05, 0), b=.07).tube(courbe([(q * 1.9, .3, 3.4), (q * 2.9, .4, 3.2), (q * 3.1, .4, 1.6), (q * 3.1, .4, 0)], 5), .22, slot=METAL, n=10)
    p.boite((1.5, 1.6, .22), (0, -2.9, 0), slot=METAL, b=.05)
    # nid d'araignée
    def cocon(p, z0): p.tour([(.05, z0), (.24, z0 + .12), (.4, z0 + .5), (.42, z0 + .95), (.3, z0 + 1.4), (.12, z0 + 1.65), (.03, z0 + 1.8)], n=12, slot=TAILLE, bosse=.09, teinte=(1.7, 1.65, 1.5), lisse=70); [p.tube(courbe([(math.cos(a) * r_, math.sin(a) * r_, z0 + z) for a, r_, z in [(i + t * 1.2, (.27, .43, .44, .3)[min(3, int(t * 1.3))], .2 + t * .38) for t in range(5)]], 4), .018, slot=TAILLE, teinte=(2, 1.95, 1.8), n=4) for i in range(5)]
    p = Piece('cocon'); cocon(p, -.05); [p.tube([(0, 0, 1.2), (math.cos(a) * 1.0, math.sin(a) * 1.0, .02)], .014, slot=TAILLE, teinte=(2, 2, 1.8), n=4) for a in (0, 1.3, 2.4, 3.6, 5)]
    p = Piece('cocon_pendu', sol=False); cocon(p, -3.2); p.tube([(0, 0, -1.5), (.05, 0, 3)], .03, slot=TAILLE, teinte=(2, 2, 1.8), n=4)
    p = Piece('oeufs')
    for i in range(11): a = R.random() * 6.28; q = R.random() ** .6 * .68; e = .2 + R.random() * .13; p.tour([(0, -.02), (e * .8, e * .35), (e, e * .95), (e * .75, e * 1.6), (e * .3, e * 2.0), (0, e * 2.05)], (math.cos(a) * q, math.sin(a) * q, 0), (R.uniform(-14, 14), R.uniform(-14, 14), 0), n=10, slot=TAILLE, teinte=(1.9, 1.45, .8), em=.18, lisse=80)
    for i in range(9): a = i * .7; p.tube(courbe([(math.cos(a) * 1.05, math.sin(a) * 1.05, 0), (math.cos(a) * .55, math.sin(a) * .55, .3), (0, 0, .5)], 3), .02, slot=TAILLE, teinte=(2, 2, 1.8), n=4)
    def toile(nom, n, rayon, tours, ep, z0=0):
        p = Piece(nom, sol=False, ao=.2); A = [2 * pi * i / n + R.uniform(-.1, .1) for i in range(n)]; L = [rayon * R.uniform(.75, 1.1) for _ in A]
        for a, l in zip(A, L): p.tube([(0, -.05, z0), (math.cos(a) * l, 0, z0 + math.sin(a) * l)], ep, slot=TAILLE, teinte=(2.2, 2.2, 2.1), n=3, em=.05)
        for k in range(1, tours): P = [(math.cos(a) * l * k / tours * .95, -.04 + .03 * math.sin(k), z0 + math.sin(a) * l * k / tours * .95) for a, l in zip(A, L)]; Q = [V(P[i]).lerp(V(P[(i + 1) % n]), t) * (1 - .09 * math.sin(pi * t)) if z0 == 0 else V(P[i]).lerp(V(P[(i + 1) % n]), t) for i in range(n) for t in (0, .5)]; p.tube(Q + [Q[0]], ep * .7, slot=TAILLE, teinte=(2.2, 2.2, 2.1), n=3, em=.05)
    toile('toile', 9, 1.7, 7, .016, 0); toile('grande_toile', 13, 7, 11, .035, 0)
    # racines et champignons
    p = Piece('racine_sol')
    for i in range(4): a = i * 1.6 + R.random(); k = [(math.cos(a + t * .12 * (1 if i % 2 else -1)) * t, math.sin(a + t * .12 * (1 if i % 2 else -1)) * t, .02 + .22 * abs(math.sin(t * 2.1 + i))) for t in (0, .5, 1, 1.5, 2, 2.4)]; p.tube(courbe(k, 4), [.17 * (1 - j / 23) + .02 for j in range(21)], slot=ACCENT, n=7, lisse=60)
    p = Piece('racine_mur')
    for i in range(6): x = (i - 2.5) * .36; k = [(x * 1.7 + .3 * math.sin(i * 2), -.7 + .1 * i % .4, -.05), (x + .1 * math.sin(i), -.12, .7), (x * .9 + .25 * math.sin(i * 3), .02, 2.2), (x * 1.2 + .3 * math.cos(i * 2), .02, 3.9), (x * 1.6, .1, 5.6)]; p.tube(courbe(k, 5), [.17 + .05 * (i % 3) - .005 * j for j in range(21)], slot=ACCENT, n=7, lisse=60)
    p = Piece('fougere', ao=.6)
    for i in range(11):
        a = 2 * pi * i / 11 + R.random() * .3; l = .75 + R.random() * .4; bm = bmesh.new(); S = [bm.verts.new((0, 0, .02))]; g, d = [], []
        for j in range(1, 7): t = j / 6; x = l * t; z = .75 * l * math.sin(t * 2.1) * .9; w = .15 * math.sin(pi * (t * .85 + .1)); g.append(bm.verts.new((x, w, z - w * .5))); d.append(bm.verts.new((x, -w, z - w * .5))); S.append(bm.verts.new((x, 0, z)))
        for j in range(5):
            for c in (g, d): bm.faces.new([S[j + 1], S[j + 2], c[j + 1], c[j]])
        p.ajoute(bm, SOL2, (0, 0, 0), (0, 0, math.degrees(a)), teinte=(.95, 1.35, .7), maxi=0, lisse=60, inst=1)
    def champi(p, x, y, h, ra, g, teinte=(1.5, .72, .42), em=.25):
        z = V((x, y, 0)); w = .12 * h; p.tube(courbe([z, z + V((w * .5, 0, h * .4)), z + V((w, w * .3, h * .86))], 4), [ra * .3 - j * ra * .012 for j in range(9)], slot=TAILLE, teinte=(1.6, 1.45, 1.1), n=8, lisse=60)
        p.tour([(ra * .22, -.05), (ra * .85, -.10), (ra, -.02), (ra * .95, ra * .18), (ra * .7, ra * .46), (ra * .35, ra * .6), (0, ra * .64)], (x + w, y + w * .3, h * .86), (R.uniform(-9, 9), R.uniform(-9, 9), 0), n=16, slot=TAILLE, teinte=teinte, em=em, inst=1, lisse=60)
        for k in range(6): a = k * 1.05 + g; q = ra * (.45 + .3 * (k % 2)); p.tour([(ra * .12, -.02), (ra * .08, .03), (0, .04)], (x + w + math.cos(a) * q, y + w * .3 + math.sin(a) * q, h * .86 + ra * (.55 if k % 2 == 0 else .34)), (0, 0, 0), n=7, slot=TAILLE, teinte=(1.9, 1.7, 1.2), em=em * 2, lisse=60)
    p = Piece('champignon_a'); [champi(p, *q, i) for i, q in enumerate([(0, 0, 1.15, .42), (.42, -.2, .7, .27), (-.34, -.3, .5, .22), (-.1, .42, .62, .2)])]
    p = Piece('champignon_b'); [champi(p, *q, i) for i, q in enumerate([(0, 0, 3.0, 1.15), (.95, -.4, 1.7, .62), (-.8, -.5, 1.1, .45)])]
    p = Piece('souche'); p.tour([(1.2, 0), (.85, .25), (.72, .7), (.78, 1.0), (.7, 1.02), (.62, .92), (0, .9)], n=14, slot=ACCENT, bosse=.07); [p.tube(courbe([(math.cos(a) * .6, math.sin(a) * .6, .5), (math.cos(a) * 1.1, math.sin(a) * 1.1, .12), (math.cos(a) * 1.8, math.sin(a) * 1.8, -.05)], 4), [.24 - .02 * j for j in range(9)], slot=ACCENT, n=7) for a in (.3, 1.4, 2.6, 3.7, 5)]
    p = Piece('coeur_arbre')
    p.tour([(6, 0), (4.4, .8), (3.5, 2.5), (3.1, 5), (3.0, 8), (3.4, 11), (4.6, 14), (6.5, 17)], n=26, slot=ACCENT, bosse=.6, lisse=60)
    for i in range(16): a = 2 * pi * i / 16 + R.uniform(-.1, .1); w = R.uniform(-.25, .25); k = [(math.cos(a + w * t) * q, math.sin(a + w * t) * q, z) for t, (q, z) in enumerate([(9.5 + 2 * R.random(), -.3), (6.4, .5), (4.2, 2.0), (3.35, 5), (3.2, 9), (4.2, 13), (6.5, 17)])]; p.tube(courbe(k, 4), [.75 - .014 * j for j in range(25)], slot=ACCENT, n=8, lisse=60)
    p.tour([(0, -.2), (.7, -.15), (1.35, .1), (1.5, .3), (1.1, .5), (0, .6)], (0, -3.35, 4.2), (90, 0, 0), n=18, slot=TAILLE, teinte=(1.9, 1.4, .5), em=1); p.tour([(1.4, 0), (1.75, .1), (1.8, .5), (1.45, .65), (1.35, .3)], (0, -3.2, 4.2), (90, 0, 0), n=20, slot=ACCENT, bosse=.12)
    # eaux
    p = Piece('tuyau', sol=False); p.tour([(.62, -.1), (.62, .06), (.5, .1), (.44, .12), (.44, .75), (.52, .78), (.52, .95), (.4, .95), (.38, .2), (0, .2)], (0, 0, 3.1), (90, 0, 0), n=18, slot=METAL)
    for x, y, a in cercle(8, .54): p.tour([(.05, 0), (.04, .05), (0, .06)], (x, -.06, 3.1 + y), (90, 0, 0), n=6, slot=METAL)
    p.tour([(.0, 0), (.36, .02), (.36, .3)], (0, -.5, 3.1), (90, 0, 0), n=14, slot=METAL, teinte=NOIR)
    p = Piece('corail_a')
    def branche(p, a, d, ra, n, g):
        b = a + d; p.tube(courbe([a, a.lerp(b, .5) + V((R.uniform(-.05, .05), R.uniform(-.05, .05), 0)), b], 2), [ra, ra * .93, ra * .85, ra * .8, ra * .75], slot=TAILLE, n=6, teinte=(1.4, 1.35, 1.3), inst=1, lisse=60)
        if n:
            for k in range(2 + (n > 2)): branche(p, b, V((d.x * .75 + R.uniform(-.24, .24), d.y * .75 + R.uniform(-.24, .24), abs(d.z) * .78)), ra * .72, n - 1, g)
        else: p.tour([(ra * .7, -.02), (ra * 1.0, .04), (0, .1)], b, n=6, slot=TAILLE, teinte=(1.7, 1.6, 1.5), inst=1, em=.1, lisse=60)
    for i in range(4): branche(p, V((R.uniform(-.25, .25), R.uniform(-.25, .25), 0)), V((R.uniform(-.18, .18), R.uniform(-.18, .18), .42)), .085, 3, i)
    p = Piece('corail_b')
    for i in range(7): a = i * .9; q = .5 * R.random() ** .5 + .1; h = .7 + R.random() * 1.1; p.tube(courbe([(math.cos(a) * q, math.sin(a) * q, 0), (math.cos(a) * q * 1.25, math.sin(a) * q * 1.25, h * .5), (math.cos(a) * q * 1.2, math.sin(a) * q * 1.2, h)], 4), [.17, .18, .2, .2, .21, .22, .24, .25, .22], slot=TAILLE, n=10, inst=1, teinte=(1.4, 1.35, 1.3), lisse=60, ferme=False); p.tour([(.23, -.02), (.2, .03), (.12, -.1), (0, -.22)], (math.cos(a) * q * 1.2, math.sin(a) * q * 1.2, h), n=10, slot=TAILLE, teinte=(.6, .5, .5), inst=1, lisse=60)
    p.rocher((1.4, 1.3, .4), graine=5)
    p = Piece('coquille'); n = 13
    for i in range(n): a = math.radians(18 + 144 * i / (n - 1)); p.tube(courbe([(0, -.1, .05), (math.cos(a) * .55, .22, math.sin(a) * .55 + .05), (math.cos(a) * 1.05, .1, math.sin(a) * 1.05 + .05)], 4), [.05 + .013 * j for j in range(9)], slot=TAILLE, teinte=(1.6, 1.35, 1.2) if i % 2 else (1.5, 1.1, .95), n=6, lisse=60)
    p.tour([(0, 0), (.2, .02), (.24, .15), (.14, .32), (0, .34)], (0, -.35, .04), n=14, slot=TAILLE, teinte=(2, 1.95, 1.85), em=.15, lisse=60)
    p = Piece('urne'); p.tour([(.2, 0), (.24, .05), (.18, .12), (.3, .3), (.4, .58), (.37, .8), (.2, .95), (.17, 1.0), (.26, 1.1), (.22, 1.1), (.13, 1.0), (.1, .8)], n=18, lisse=60)
    for z in (.45, .7): p.tour([(.385, z - .03), (.415, z), (.385, z + .03)], n=18, slot=METAL, teinte=OR)
    for q in (-1, 1): p.tube(courbe([(q * .3, 0, .85), (q * .52, 0, .95), (q * .42, 0, 1.08), (q * .2, 0, 1.02)], 4), .035, n=6)
    p = Piece('cranes')
    def crane(p, at, r, e): p.tour([(0, 0), (.12, .02), (.17, .12), (.18, .24), (.14, .34), (.06, .39), (0, .4)], at, r, n=12, slot=TAILLE, teinte=OS, ech=e, lisse=70); q = rot(r); [p.tour([(0, 0), (.045, .01), (.05, .03)], V(at) + (q @ V((s * .065, -.145, .17))) * e, (r[0] + 90, r[1], r[2]), n=7, slot=TAILLE, teinte=(.15, .12, .1), ech=e) for s in (-1, 1)]; p.boite((.16, .14, .1), V(at) + (q @ V((0, -.1, -.04))) * e, r, slot=TAILLE, teinte=OS, b=.03, ech=e)
    for i in range(9): a = i * 2.4; q = .42 * (i / 9) ** .5; crane(p, (math.cos(a) * q, math.sin(a) * q, .04 + (.26 if i < 3 else 0)), (R.uniform(-20, 20), R.uniform(-15, 15), R.uniform(-70, 70)), .95)
    for i in range(5): a = R.random() * 6.28; p.tube([(math.cos(a) * .7, math.sin(a) * .7, .05), (math.cos(a + .8) * .55, math.sin(a + .8) * .55, .06)], [.04, .03], slot=TAILLE, teinte=OS, n=6)
    # carrière, tombeau
    p = Piece('bloc_taille'); p.boite((1.6, 1.15, .95), b=.06, bosse=.02)
    p = Piece('blocs_tas'); [p.boite((1.45, .95, .9), (x, y, z), (0, 0, a), b=.06, bosse=.02) for x, y, z, a in ((-.8, .1, 0, 3), (.82, 0, 0, -4), (.05, .1, .92, 12), (-.1, -1.0, 0, 24))]
    p = Piece('obelisque'); p.boite((1.7, 1.7, .4), b=.06).boite((1.4, 1.4, .35), (0, 0, .4), b=.06).boite((1.0, 1.0, 5.2), (0, 0, .75), slot=ACCENT if groupe == 'x' else TAILLE, haut=(.68, .68), b=.04).boite((.68, .68, .62), (0, 0, 5.95), haut=(.04, .04), slot=METAL, teinte=OR, b=.01, em=.15)
    for f in range(4):
        for k in range(5): t = k / 5; q = .505 * (1 - .32 * (.12 + t * .9)); a = math.radians(f * 90); z = 1.4 + k * .9; p.boite((.34 - .1 * t, .05, .34), (math.sin(a) * q, -math.cos(a) * q, z), (0, 0, f * 90), slot=METAL, teinte=OR, b=.02).boite((.18, .07, .1), (math.sin(a) * q, -math.cos(a) * q, z + .12), (0, 45 * (k % 2), f * 90), slot=METAL, teinte=NOIR, b=.01)
    p = Piece('canope'); p.tour([(.2, 0), (.29, .15), (.31, .4), (.24, .58), (.2, .6)], n=16, teinte=(1.3, 1.2, .95), lisse=60).tour([(.22, .58), (.24, .62), (.2, .66)], n=16, slot=METAL, teinte=OR).tour([(.17, .64), (.18, .78), (.12, .9), (0, .94)], n=12, teinte=(.55, .8, .85), lisse=60); [p.tour([(.05, 0), (0, .17)], (q * .1, 0, .86), (0, q * 14, 0), n=5, teinte=(.55, .8, .85)) for q in (-1, 1)]; p.boite((.1, .16, .08), (0, -.18, .72), teinte=(.55, .8, .85), b=.02); [p.tour([(.312, z), (.322, z + .03), (.312, z + .06)], n=16, slot=METAL, teinte=OR) for z in (.2, .42)]
    p = Piece('scarabee'); p.boite((1.7, 2.1, .35), b=.06); E = (.45, .75, .85)
    p.tour([(0, .0), (.62, .02), (.72, .18), (.6, .5), (.3, .7), (0, .74)], (0, .25, .35), n=18, slot=METAL, teinte=E, lisse=60).tour([(0, 0), (.45, .02), (.5, .16), (.36, .4), (0, .48)], (0, -.55, .35), n=16, slot=METAL, teinte=OR, lisse=60).boite((.03, 1.15, .1), (0, .32, 1.04), (-6, 0, 0), slot=METAL, teinte=OR, b=.01)
    for q in (-1, 1):
        for k in range(3): p.tube([(q * .45, -.4 + k * .45, .5), (q * .85, -.55 + k * .55, .62), (q * .95, -.75 + k * .65, .36)], [.08, .07, .05], slot=METAL, teinte=OR, n=6)
        p.tube(courbe([(q * .2, -.9, .5), (q * .34, -1.1, .62), (q * .16, -1.2, .78)], 3), .05, slot=METAL, teinte=OR, n=6)
    p.tour([(0, -.3), (.2, -.22), (.3, 0), (.2, .22), (0, .3)], (0, -1.05, 1.0), n=14, slot=METAL, teinte=(1.9, .8, .3), em=.35, lisse=60)
    p = Piece('tas_or'); p.tour([(1.15, 0), (.95, .16), (.6, .38), (.25, .52), (0, .56)], n=20, slot=METAL, teinte=OR, bosse=.09, em=.04)
    for i in range(70): a = R.random() * 6.28; q = R.random() ** .55 * 1.25; z = max(.01, .55 * (1 - (q / 1.15) ** 1.3)); p.tour([(.075, 0), (.075, .02), (.055, .026)], (math.cos(a) * q, math.sin(a) * q, z), (R.uniform(-35, 35), R.uniform(-35, 35), 0), n=9, slot=METAL, teinte=(2.2, 1.6, .6), em=.05)
    p.tour([(.1, 0), (.03, .05), (.03, .16), (.12, .24), (.14, .36)], (.4, -.3, .32), (20, 14, 0), n=12, slot=METAL, teinte=OR, lisse=60); [p.cristal(.06, .14, (R.uniform(-.6, .6), R.uniform(-.6, .6), .38), (R.uniform(-50, 50), 0, 0), i, inst=0, teinte=t, em=.4) for i, t in enumerate([(1.8, .3, .25), (.3, 1.4, .8), (.35, .8, 1.9), (1.8, .3, .25)])]
    # glace
    p = Piece('bloc_glace'); [p.cristal(.75 * e, 2.1 * e, (x, y, -.1), (ix, iy, i * 40), 40 + i, em=.08, inst=0, teinte=(.62, .86, 1.0), n=5) for i, (x, y, e, ix, iy) in enumerate([(0, 0, 1, 4, -5), (.75, -.2, .62, 6, 14), (-.7, -.15, .7, 5, -13), (.1, -.75, .45, 16, 3)])]
    # forge et trône de braise
    p = Piece('creuset'); p.tour([(.7, 0), (.95, .25), (1.2, .9), (1.3, 1.6), (1.42, 1.65), (1.42, 1.85), (1.2, 1.85), (1.12, 1.55)], n=20, slot=METAL).tour([(1.16, 1.6), (.6, 1.63), (0, 1.62)], n=20, slot=ACCENT, teinte=(1.9, .75, .2), em=1); [p.boite((.35, .35, .6), (x, y, 0), (0, 0, a), slot=METAL) for x, y, a in cercle(4, .85, .5)]; [p.tour([(.22, -.08), (.28, 0), (.22, .08)], (q * 1.42, 0, 1.5), (0, 90, 0), n=10, slot=METAL) for q in (-1, 1)]
    p = Piece('creuset_suspendu', sol=False); p.tour([(.3, -2.6), (.85, -2.4), (1.2, -1.7), (1.3, -.7), (1.42, -.65), (1.42, -.45), (1.2, -.45), (1.12, -.7)], n=20, slot=METAL).tour([(1.16, -.7), (.6, -.68), (0, -.68)], n=20, slot=ACCENT, teinte=(1.9, .75, .2), em=1).plaque([(-1.6, -.6), (-1.6, 1.2), (1.6, 1.2), (1.6, -.6), (1.42, -.6), (1.42, 1.0), (-1.42, 1.0), (-1.42, -.6)], .3)
    for i in range(18): p.tour([(.13, -.045), (.18, 0), (.13, .045)], (0, 0, 1.35 + i * .3), (90, 0, 90 * (i % 2)), n=8, slot=METAL)
    p = Piece('soufflet'); p.boite((1.2, 2.0, .14), (0, .1, .75), slot=BOIS, fil='y', b=.04).boite((1.1, 1.9, .12), (0, .1, 1.3), (-9, 0, 0), slot=BOIS, fil='y', b=.04).boite((.95, 1.7, .5), (0, .1, .86), slot=TAILLE, teinte=(.75, .45, .3), b=.12, haut=(.9, .95)).tour([(.16, 0), (.08, .7)], (0, -.85, .85), (90, 0, 0), n=10, slot=METAL).boite((.2, 1.3, .16), (0, 1.3, 1.45), slot=BOIS, fil='y'); [p.boite((.16, .16, .8), (x, y, 0), slot=BOIS, fil='z') for x in (-.5, .5) for y in (-.6, .8)]
    p = Piece('engrenage', sol=False); n = 14; P = []
    for i in range(n): P += [(math.cos(2 * pi * (i + o) / n) * q, math.sin(2 * pi * (i + o) / n) * q) for o, q in ((0, 1.18), (.16, 1.48), (.42, 1.48), (.58, 1.18))]
    p.plaque([(x, z + 1.5) for x, z in P], .3, b=.03).tour([(1.0, 0), (1.0, .05), (.9, .09), (.45, .09), (.42, .2), (.3, .26), (0, .26)], (0, -.15, 1.5), (90, 0, 0), n=20, slot=METAL); [p.boite((.2, .14, .6), (math.cos(math.radians(a)) * .43, -.24, 1.5 + math.sin(math.radians(a)) * .43), (0, 90 - a, 0), slot=METAL) for a in range(0, 360, 60)]
    p = Piece('cote_dragon'); k = courbe([(0, .3, -.3), (0, .55, 1.4), (0, .5, 3.4), (0, -.2, 5.2), (0, -1.6, 6.6), (0, -3.2, 7.2)], 5); p.tube(k, [.4 - .0135 * j + (.09 if j < 3 else 0) for j in range(len(k))], slot=TAILLE, teinte=OS, n=9, bosse=.05, lisse=60); [p.rocher((.7, .6, .45), (x, y + .3, 0), (0, 0, a), int(a) + 5, coupes=10) for x, y, a in cercle(5, .55)]
    p = Piece('pieu_obsidienne'); [p.cristal(ra, h, (x, y, -.1), (ix, iy, i * 30), 70 + i, em=0, inst=0, slot=ROCHE, n=5, teinte=(.75, .7, .78)) for i, (x, y, ra, h, ix, iy) in enumerate([(0, 0, .5, 4.2, 5, -7), (.6, -.1, .34, 2.6, 4, 19), (-.55, .1, .36, 2.9, -4, -20), (.1, -.55, .28, 1.8, 24, 0), (-.15, .55, .25, 1.5, -26, 5), (.75, .5, .18, 1.0, -20, 28)])]
    # faille
    p = Piece('monolithe'); p.rocher((1.7, 1.5, .5), graine=9, slot=TAILLE).boite((1.15, .8, 4.8), (0, 0, .2), haut=(.72, .7), b=.09, bosse=.05); [p.boite((.5 - .05 * k, .05, .07), (0, -.405 + .024 * k, 1.1 + k * .62), (0, [0, 45, -45, 90, 0, 45][k], 0), slot=TAILLE, teinte=(.7, 1.9, 1.5), em=.9, b=.01) for k in range(6)]; p.tour([(.24, 0), (.3, .02), (.24, .05), (.2, .02)], (0, -.27, 4.35), (85, 0, 0), n=16, slot=TAILLE, teinte=(.7, 1.9, 1.5), em=.9)
    p = Piece('sphere_armillaire'); p.tour([(1.5, 0), (1.5, .25), (1.2, .35), (.5, .5), (.32, .9), (.3, 1.3), (.5, 1.5)], n=20)
    for r_, (ax, ay), ra in ((1.45, (90, 0), .075), (1.38, (62, 20), .06), (1.3, (0, 0), .065), (1.2, (35, -40), .05)): # anneaux ouverts
        R3 = Euler((math.radians(ax), math.radians(ay), 0)).to_matrix(); c = [tuple(R3 @ V((math.cos(q) * r_, math.sin(q) * r_, 0)) + V((0, 0, 2.95))) for q in (2 * math.pi * k / 40 for k in range(41))]; p.tube(c, ra, slot=METAL, n=6, ferme=False, teinte=OR)
    p.tour([(0, -.5), (.32, -.38), (.5, 0), (.32, .38), (0, .5)], (0, 0, 2.95), n=16, slot=TAILLE, teinte=(1.9, 1.5, .7), em=1, lisse=60)

# ═════════════ STATUES : personnages libres (Quaternius) posés, drapés puis remaillés en pierre
def statues():
    def socle(p, r=1.1, h=.7): p.boite((r * 2.1, r * 2.1, h * .4), b=.06).boite((r * 1.75, r * 1.75, h * .6), (0, 0, h * .4), b=.07).boite((r * 1.95, r * 1.95, .1), (0, 0, h - .02), b=.03)
    def humain(objs, haut, poses):
        arm = next(o for o in objs if o.type == 'ARMATURE'); arm.animation_data_clear()
        for b in arm.pose.bones: b.matrix_basis = Matrix()
        for os_, d in poses: oriente(arm, os_, d)
        bm = fige(objs); lo = min(v.co.z for v in bm.verts); hi = max(v.co.z for v in bm.verts); bm.transform(Matrix.Scale(haut / (hi - lo), 4) @ Matrix.Translation((0, 0, -lo))); return bm
    def robe(q, h, r0, r1, n=22, plis=.12, ouv=0):  # jupe à plis
        bm = q; an = []
        for k in range(7): t = k / 6; an.append([bm.verts.new((math.cos(a) * (r1 + (r0 - r1) * t ** .75) * (1 + plis * math.sin(a * 9 + t) * (1 - t) ** .5), math.sin(a) * (r1 + (r0 - r1) * t ** .75) * .8 * (1 + plis * math.sin(a * 9 + t) * (1 - t) ** .5), h * t)) for a in (2 * pi * j / 72 for j in range(72))])
        for A, B in zip(an, an[1:]):
            for j in range(72): bm.faces.new([A[j], A[(j + 1) % 72], B[(j + 1) % 72], B[j]])
        bm.faces.new(an[0][::-1]); bm.faces.new(an[-1])
    bras = lambda q, h, l: [('upperarm_l', (q[0], q[1], q[2])), ('lowerarm_l', h), ('hand_l', l), ('upperarm_r', (-q[0], q[1], q[2])), ('lowerarm_r', (-h[0], h[1], h[2])), ('hand_r', (-l[0], l[1], l[2]))]
    def ajoute_dans(bm, f): p = Piece('_tmp'); f(p); b = vers_bm(p); m = bpy.data.meshes.new('q'); b.to_mesh(m); bm.from_mesh(m); del PIECES['_tmp']
    # chevalier gisant debout, mains sur le pommeau
    vide(); o = importe('tenues/Exports/glTF (Godot-Unreal)/Outfits/Male_Ranger.gltf'); bm = humain(o, 3.9, bras((.42, -.35, -.85), (-.62, -.62, -.18), (-.5, -.5, -.6)))
    robe(bm, 2.1, .42, .85); ajoute_dans(bm, lambda p: (p.boite((.26, .1, 2.35), (0, -.95, .05), slot=TAILLE, b=.03, haut=(1.15, 1)), p.boite((1.0, .16, .16), (0, -.95, 2.4)), p.tour([(.07, 0), (.07, .5), (.13, .56), (.13, .68), (0, .74)], (0, -.95, 2.5), n=10), [p.tour([(0, -.1), (.36, -.05), (.44, .1), (.3, .28), (0, .36)], (q * .62, .02, 3.12), (0, q * 22, 0), n=14) for q in (-1, 1)], p.tour([(.3, 0), (.36, .1), (.34, .34), (.2, .52), (0, .58)], (0, -.02, 3.42), n=14)))
    m = remaille(bm, .035, 5200, 2); p = Piece('statue_chevalier'); socle(p, 1.05, .75); p.maillage(m, TAILLE, at=(0, 0, .72), maxi=0, lisse=50); p.boite((.05, .06, .3), (-.1, -.33, 4.42), slot=TAILLE, teinte=(.12, .12, .12)).boite((.05, .06, .3), (.1, -.33, 4.42), slot=TAILLE, teinte=(.12, .12, .12)) if 0 else None
    # prêtresse des marées : vasque levée, longue robe
    vide(); o = importe('races/Exports/GLB (Godot-Unreal)/Elf_Female.glb'); bm = humain(o, 3.6, bras((.55, -.45, .12), (-.22, -.75, .55), (-.2, -.6, .3)))
    robe(bm, 2.15, .36, .95, plis=.16); ajoute_dans(bm, lambda p: (p.tour([(.1, 0), (.14, .06), (.42, .22), (.55, .42), (.5, .42), (.36, .3), (0, .22)], (0, -1.25, 2.95), n=20), [p.tube(courbe([(q * .3, .1, 3.0), (q * .55, .25, 2.2), (q * .8, .3, 1.2), (q * .95, .2, .1)], 4), [.16, .17, .18, .19, .2, .21, .22, .23, .24, .25, .26, .27, .28], n=8) for q in (-1, 1)]))
    m = remaille(bm, .035, 5600, 2); p = Piece('statue_pretresse'); socle(p, 1.05, .7); p.maillage(m, TAILLE, at=(0, 0, .67), maxi=0, lisse=50)
    # pharaon assis : corps, némès, trône
    vide(); o = importe('corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'); H = 4.4; arm = next(x for x in o if x.type == 'ARMATURE')
    bm = humain(o, H, [('thigh_l', (.12, -1, .02)), ('calf_l', (0, -.02, -1)), ('thigh_r', (-.12, -1, .02)), ('calf_r', (0, -.02, -1)), ('foot_l', (0, -1, -.4)), ('foot_r', (0, -1, -.4))] + bras((.22, -.3, -.93), (-.02, -.86, -.32), (0, -1, -.12)))
    zs = [v.co.z for v in bm.verts]; h = max(zs); tete = h - .32
    def tr(p):
        p.boite((2.3, 1.8, 1.35), (0, .55, 0), b=.05).boite((2.3, .45, h - .5), (0, 1.25, 0), b=.05).boite((2.7, 3.2, .3), (0, -.15, -.28), b=.05)
        p.tour([(.62, -.62), (.6, -.3), (.5, .12), (.42, .34), (.2, .5), (0, .54)], (0, .12, tete), n=20); [p.boite((.3, .2, .95), (q * .42, -.18, tete - 1.0), (0, q * 5, 0), b=.05) for q in (-1, 1)]; p.tube(courbe([(0, -.35, tete + .3), (0, -.62, tete + .42), (0, -.5, tete + .62)], 4), .07, n=8); p.boite((.13, .13, .42), (0, -.42, tete - .82), b=.03)
        p.boite((1.0, .5, .5), (0, -.9, 1.28), b=.1)
    ajoute_dans(bm, tr); m = remaille(bm, .045, 6500, 1); p = Piece('statue_pharaon'); p.boite((3.1, 3.7, .5), (0, -.05, 0), b=.07).maillage(m, TAILLE, at=(0, 0, .72), maxi=0, lisse=45)
    for z in (.0, .22, .44): p.boite((2.36, .05, .1), (0, -.37, 1.0 + z), slot=METAL, teinte=OR, b=.01) if 0 else None
    # loup hurlant
    vide(); o = importe('creatures/Wolf_P1gU3Qkr9r.glb'); arm = next(x for x in o if x.type == 'ARMATURE'); arm.animation_data_clear()
    for b in arm.pose.bones: b.matrix_basis = Matrix()
    bm = fige(o); lo = V([min(v.co[i] for v in bm.verts) for i in range(3)]); hi = V([max(v.co[i] for v in bm.verts) for i in range(3)]); e = 2.0 / (hi.z - lo.z); bm.transform(Matrix.Scale(e, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    m = remaille(bm, .035, 4200, 3); p = Piece('statue_loup'); p.boite((1.5, 3.0, .35), b=.06).boite((1.25, 2.7, .5), (0, 0, .35), b=.07).boite((1.4, 2.9, .12), (0, 0, .82), b=.03).maillage(m, TAILLE, at=(0, 0, .92), maxi=0, lisse=50)
    # dragon : ailes repliées en flèche, sur rocher
    vide(); o = importe('creatures/Dragon_VBvzjFIYws.glb'); [x.animation_data_clear() for x in o]; bm = fige(o); lo = V([min(v.co[i] for v in bm.verts) for i in range(3)]); hi = V([max(v.co[i] for v in bm.verts) for i in range(3)]); e = 3.2 / (hi.z - lo.z); bm.transform(Matrix.Scale(e, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    m = remaille(bm, .05, 4800, 1); p = Piece('statue_dragon'); p.boite((2.4, 2.4, .4), b=.07).boite((2.1, 2.1, .6), (0, 0, .4), b=.08).maillage(m, TAILLE, at=(0, 0, .96), maxi=0, lisse=35)
    # colosse de pierre à demi dégagé de la falaise
    p = Piece('statue_golem'); G = 200; k = dict(slot=TAILLE, plat=False, coupes=18)
    p.rocher((3.4, 2.2, 3.4), (0, .1, 2.0), graine=G, **k).rocher((2.2, 1.9, 1.5), (0, 0, .6), graine=G + 1, **k).rocher((1.35, 1.3, 1.35), (0, -.45, 4.9), graine=G + 2, **k).boite((1.1, .5, .3), (0, -.98, 5.25), (14, 0, 0), b=.08).tour([(1.6, 0), (1.6, .15), (1.4, .22), (0, .2)], (0, -.95, 3.55), (84, 0, 0), n=20, slot=METAL, teinte=OR)
    for q in (-1, 1):
        p.rocher((1.7, 1.6, 1.5), (q * 1.95, 0, 4.0), graine=G + 4 + q, **k).rocher((1.1, 1.1, 1.9), (q * 2.35, -.15, 2.3), (0, q * 8, 0), G + 7 + q, **k).rocher((1.4, 1.5, 1.7), (q * 2.5, -.55, .75), (0, 0, 0), G + 10 + q, **k).rocher((1.3, 1.4, 1.5), (q * .8, -.1, 0), graine=G + 13 + q, slot=TAILLE).tour([(0, 0), (.13, .03), (.13, .1)], (q * .28, -1.0, 5.0), (90, 0, 0), n=8, slot=TAILLE, teinte=(1.9, .8, .3), em=1)
    for x, y, a in cercle(16, 1.0): p.boite((.13, .34, .12), (x, -1.13, 3.6 + y), (0, 90 - a, 0), slot=METAL, teinte=OR, b=.02)
    p.tour([(.5, 0), (.4, .12), (0, .18)], (0, -1.12, 3.6), (84, 0, 0), n=16, slot=METAL, teinte=(1.9, .8, .3), em=.8)
    # crâne de dragon : union de volumes, orbites creusées, remaillé
    vide(); q = Piece('_c'); q.tour([(0, -1.5), (.75, -1.3), (1.15, -.5), (1.1, .4), (.8, 1.2), (.5, 1.7), (0, 1.8)], (0, .3, 1.35), (82, 0, 0), n=20).tour([(0, 0), (.55, .1), (.62, .9), (.5, 1.8), (.34, 2.5), (0, 2.65)], (0, -.9, 1.05), (96, 0, 0), n=16).boite((.95, 2.7, .28), (0, -1.55, .28), (5, 0, 0), b=.1, haut=(.8, .9)); [q.tour([(0, 0), (.3, .1), (.3, .9), (0, 1.1)], (s * .85, .6, .9), (30, s * 20, 0), n=10).tube(courbe([(s * .75, .9, 1.9), (s * 1.25, 1.7, 2.5), (s * 1.5, 2.8, 2.7), (s * 1.35, 3.9, 2.4)], 5), [.36 - .021 * j for j in range(16)], n=9).tube(courbe([(s * 1.05, .5, 1.2), (s * 1.5, 1.2, 1.2), (s * 1.75, 2.1, 1.0)], 4), [.24 - .025 * j for j in range(9)], n=8).boite((.34, .8, .22), (s * .55, -.75, 1.85), (-8, s * 18, s * -10), b=.08) for s in (-1, 1)]
    bm = vers_bm(q); del PIECES['_c']; m = remaille(bm, .055, 5000, 3); b2 = bmesh.new(); b2.from_mesh(m)
    for v in b2.verts:
        for s in (-1, 1):
            for c, ra, f in ((V((s * .72, -.62, 1.55)), .42, .55), (V((s * .2, -3.35, 1.3)), .17, .25)):
                d = (v.co - c).length
                if d < ra: v.co += V((-s * .6, .55, -.1)).normalized() * (1 - (d / ra) ** 2) * f
    p = Piece('crane_dragon'); p.ajoute(b2, TAILLE, teinte=OS, maxi=0, lisse=55)
    for s in (-1, 1):
        p.tour([(0, -.02), (.2, 0), (.24, .1)], (s * .58, -.42, 1.52), (90, 0, s * 40), n=10, slot=TAILLE, teinte=(1.9, .7, .2), em=.9)
        for i in range(6): y = -3.3 + i * .42; L = (.62, .5, .36, .3, .28, .22)[i]; w = .3 + i * .055; p.tour([(.09, 0), (.07, L * .5), (0, L)], (s * w, y, .95), (186, s * 4, 0), n=7, slot=TAILLE, teinte=(1.7, 1.6, 1.35)).tour([(.07, 0), (.05, L * .4), (0, L * .75)], (s * w * .9, y + .2, .5), (6, s * 4, 0), n=7, slot=TAILLE, teinte=(1.7, 1.6, 1.35))
    PIECES.pop('_tmp', None)

# ═════════════ OBJETS : tombes, mobilier, lumières, interactifs, et objets Quaternius
def objets():
    def sarco(p, ouvert):
        p.boite((1.75, 3.0, .22), b=.05).boite((1.4, 2.65, .75), (0, 0, .22), b=.05); [p.boite((.05, .42, .5), (q * .7, y, .34), b=.02) for q in (-1, 1) for y in (-.85, -.28, .28, .85)]; p.boite((1.6, 2.85, .14), (0, 0, .92), b=.04)
        if ouvert: p.boite((1.1, 2.3, .1), (0, 0, 1.02), slot=TAILLE, teinte=(.1, .09, .09), b=0).boite((1.6, 2.85, .24), (1.1, .2, .1), (0, 58, 8), b=.06)
        else: p.boite((1.55, 2.8, .2), (0, 0, 1.05), b=.06, haut=(.88, .94)).tour([(0, 0), (.2, .02), (.24, .12), (.15, .24), (0, .27)], (0, .95, 1.22), n=12, lisse=60).boite((.72, .95, .24), (0, .25, 1.2), b=.1, haut=(.8, .9)).boite((.6, 1.35, .18), (0, -.75, 1.2), b=.08, haut=(.75, .95)).boite((.1, 1.6, .08), (0, -.3, 1.42), b=.02).boite((.5, .1, .09), (0, .42, 1.42), b=.02)
    p = Piece('sarcophage'); sarco(p, 0); p = Piece('sarcophage_ouvert'); sarco(p, 1)
    p = Piece('stele'); p.boite((1.15, .6, .2), b=.05).plaque([(-.42, 0), (-.42, 1.05)] + arc(.42, 180, 0, 8, (0, 1.05))[1:-1] + [(.42, 1.05), (.42, 0)], .24, (0, 0, .18), slot=TAILLE, b=.04); [p.boite((.5, .04, .05), (0, -.13, .55 + i * .16), slot=TAILLE, teinte=(.4, .38, .36), b=0) for i in range(4)]; p.tour([(.14, 0), (.17, .02), (.14, .04)], (0, -.12, 1.32), (90, 0, 0), n=14)
    p = Piece('trone'); p.boite((3.2, 2.8, .3), (0, -.2, 0), b=.06).boite((2.7, 2.3, .3), (0, 0, .3), b=.06).boite((1.9, 1.5, .8), (0, .1, .6), b=.06).boite((1.55, 1.3, .16), (0, .0, 1.4), slot=T_TISSU if 0 else TAILLE, teinte=(.7, .15, .12), b=.06)
    p.plaque([(-1.1, 0), (-1.25, 2.6), (-.95, 3.1), (-.6, 2.95), (0, 4.0), (.6, 2.95), (.95, 3.1), (1.25, 2.6), (1.1, 0)], .4, (0, .85, .9), slot=TAILLE, b=.06).plaque([(-.75, .2), (-.8, 2.2), (0, 3.0), (.8, 2.2), (.75, .2)], .5, (0, .82, 1.2), slot=TAILLE, teinte=(.7, .15, .12), b=.05); [p.boite((.4, 1.5, .28), (q * .98, 0, 1.75), b=.06).tour([(.14, 0), (.26, .12), (.2, .3), (0, .38)], (q * .98, -.72, 1.95), n=10).boite((.4, .36, .5), (q * .98, -.6, 1.4), b=.05).tour([(.13, 0), (.06, .5), (0, .9)], (q * 1.12, .85, 3.9), (0, q * 10, 0), n=8, slot=METAL, teinte=OR) for q in (-1, 1)]; p.tour([(.38, 0), (.4, .05), (.25, .12), (0, .1)], (0, .6, 4.1), (90, 0, 0), n=16, slot=METAL, teinte=OR)
    p = Piece('cheminee'); [p.boite((.6, .95, 2.1), (q * 1.15, 0, 0), b=.06).boite((.78, 1.1, .25), (q * 1.15, 0, 2.05), b=.05) for q in (-1, 1)]; p.boite((3.4, 1.2, .5), (0, 0, 2.3), b=.07).boite((2.7, .95, 2.4), (0, .1, 2.8), b=.06, haut=(.6, .75)).boite((1.75, .2, 2.2), (0, .5, 0), slot=TAILLE, teinte=(.18, .15, .13)).boite((2.6, 1.3, .16), (0, -.15, 0), b=.04); [p.tube([(-.6, -.1 + i * .16, .28 + .13 * (i % 2)), (.6, .02 + i * .1, .3 + .1 * (i % 2))], .1, slot=BOIS, n=8, teinte=(.35, .25, .2)) for i in range(4)]; p.boite((1.2, .5, .1), (0, 0, .15), slot=ACCENT if 0 else TAILLE, teinte=(1.9, .6, .15), em=.9, b=.03)
    # lumières au sol
    p = Piece('brasero'); [p.tube(courbe([(math.cos(a) * .48, math.sin(a) * .48, 0), (math.cos(a) * .2, math.sin(a) * .2, .45), (math.cos(a) * .34, math.sin(a) * .34, .95)], 4), .045, slot=METAL, n=6) for a in (0, 2 * pi / 3, 4 * pi / 3)]; p.tour([(.12, .78), (.32, .86), (.44, 1.05), (.47, 1.2), (.41, 1.2), (.36, 1.08), (0, 1.04)], n=16, slot=METAL).tour([(.18, .42), (.21, .45), (.18, .48)], n=12, slot=METAL); [p.rocher((.2, .18, .16), (R.uniform(-.22, .22), R.uniform(-.22, .22), 1.05), (0, 0, i * 40), i, slot=TAILLE, teinte=(1.6, .5, .15), em=.8, coupes=8) for i in range(9)]
    p = Piece('vasque'); p.boite((.95, .95, .2), b=.05).tour([(.34, .2), (.2, .36), (.17, .9), (.24, 1.1)], n=8, r=(0, 0, 22.5)).tour([(.2, 1.05), (.5, 1.22), (.66, 1.45), (.7, 1.55), (.6, 1.55), (.5, 1.42), (0, 1.38)], n=20).tour([(.68, 1.46), (.73, 1.5), (.68, 1.54)], n=20, slot=METAL, teinte=OR); [p.rocher((.24, .2, .16), (R.uniform(-.3, .3), R.uniform(-.3, .3), 1.38), (0, 0, i * 40), i, slot=TAILLE, teinte=(1.4, .9, .5), em=.7, coupes=8) for i in range(8)]
    CI = (1.9, 1.75, 1.35)
    def bougie(p, x, y, h, ra=.055, z=0): p.tour([(ra * 1.5, z), (ra * 1.15, z + .03), (ra, z + .07), (ra * .95, z + h), (ra * .6, z + h + .01), (0, z + h - .02)], (x, y, 0), n=9, slot=TAILLE, teinte=CI, em=.16, lisse=50).tour([(.007, z + h - .02), (.005, z + h + .05)], (x, y, 0), n=4, slot=TAILLE, teinte=(.1, .1, .1))
    p = Piece('bougies'); [bougie(p, *q) for q in ((0, 0, .5, .075), (.2, .05, .34, .06), (-.18, .1, .4, .06), (.06, -.2, .25, .06), (-.14, -.16, .16, .065), (.22, -.16, .13, .06))]; p.tour([(.36, 0), (.3, .02), (0, .025)], n=14, slot=TAILLE, teinte=CI, bosse=.03)
    p = Piece('chandelle', sol=False); p.boite((.2, .22, .05), (0, -.1, -.2), slot=METAL).boite((.05, .05, .2), (0, -.03, -.36), slot=METAL); bougie(p, 0, -.12, .16, .05, -.15)
    p = Piece('lanterne_sol'); LU = (1.9, 1.35, .6)
    def lant(p, x, y, z, e=1): p.boite((.3, .3, .06), (x, y, z), slot=METAL).tour([(.10, z + .06), (.12, z + .2), (.10, z + .4)], (x, y, 0), n=8, slot=TAILLE, teinte=LU, em=1).boite((.32, .32, .16), (x, y, z + .42), slot=METAL, haut=(.3, .3)).tour([(.05, -.015), (.065, 0), (.05, .015)], (x, y, z + .64), (90, 0, 0), n=8, slot=METAL); [p.boite((.03, .03, .38), (x + a * .13, y + b * .13, z + .05), slot=METAL, b=0) for a in (-1, 1) for b in (-1, 1)]
    p.boite((.44, .44, .3), b=.05); lant(p, 0, 0, .3)
    # lumières murales : origine au mur, à 2,7 m du sol
    p = Piece('torche', sol=False); p.boite((.24, .08, .5), (0, -.04, -.3), slot=METAL).tube(courbe([(0, -.06, -.15), (0, -.24, -.22), (0, -.36, -.12)], 4), .035, slot=METAL, n=6).tour([(.05, -.35), (.06, .05), (.1, .22), (.13, .3), (.09, .32), (0, .3)], (0, -.36, 0), (-7, 0, 0), n=10, slot=BOIS).tour([(.085, .02), (.15, .16), (.17, .3), (.14, .3)], (0, -.36, 0), (-7, 0, 0), n=8, slot=METAL).tour([(.1, -.03), (.115, 0), (.1, .03)], (0, -.36, -.1), n=10, slot=METAL); [p.boite((.03, .03, .16), (math.cos(a) * .15, -.38 + math.sin(a) * .15, .26), slot=METAL, b=0) for a in (0, 1.57, 3.14, 4.71)]
    p = Piece('lanterne', sol=False); p.boite((.16, .08, .8), (0, -.04, -.4), slot=BOIS, fil='z').boite((.1, .62, .1), (0, -.32, .28), slot=BOIS, fil='y').boite((.07, .07, .5), (0, -.2, -.1), (-48, 0, 0), slot=BOIS, fil='z').tour([(.04, -.012), (.055, 0), (.04, .012)], (0, -.42, .24), (0, 90, 0), n=8, slot=METAL); lant(p, 0, -.42, -.42)
    p = Piece('applique', sol=False); p.tour([(.26, 0), (.26, .05), (.2, .1), (0, .1)], (0, 0, 0), (90, 0, 0), n=16, slot=METAL, teinte=BRONZE).tube(courbe([(0, -.08, 0), (0, -.28, -.1), (0, -.4, .08)], 4), .04, slot=METAL, teinte=BRONZE, n=6); [p.tube(courbe([(0, -.4, .06), (math.cos(a) * .16, -.42 + math.sin(a) * .16, .12), (math.cos(a) * .27, -.42 + math.sin(a) * .27, .34)], 4), [.03 + .006 * j for j in range(9)], slot=METAL, teinte=BRONZE, n=5, lisse=60) for a in [2 * pi * i / 11 for i in range(11)]]; p.tour([(0, .08), (.13, .12), (.18, .26), (0, .3)], (0, -.42, 0), n=12, slot=TAILLE, teinte=(1.9, 1.5, .8), em=.9, lisse=60)
    p = Piece('lampe_seve', sol=False); [p.tube(courbe([(q * .3, 0, -.6 + .2 * i), (q * .2, -.2, -.3), (q * .14 * (i - 1), -.42, -.1 + .05 * i), (0, -.44, .32)], 4), [.07 - .003 * j for j in range(13)], slot=ACCENT, n=6, lisse=60) for i in range(3) for q in (-1, 1)]; p.tour([(0, 0), (.13, .05), (.17, .2), (.11, .36), (0, .44)], (0, -.42, -.02), n=12, slot=TAILLE, teinte=(1.9, 1.45, .5), em=1, lisse=60)
    p = Piece('cristal_flottant', sol=False); p.tour([(0, 0), (.13, .16), (.13, .38), (0, .72)], (0, -.55, 0), n=6, slot=TAILLE, teinte=(1.9, 1.6, .85), em=1, lisse=15).tour([(.26, -.03), (.3, -.03), (.3, .03), (.26, .03), (.26, -.03)], (0, -.55, .3), (20, 12, 0), n=24, slot=METAL, teinte=OR).tour([(.34, -.025), (.37, -.025), (.37, .025), (.34, .025), (.34, -.025)], (0, -.55, .3), (-55, 20, 0), n=24, slot=METAL, teinte=OR)
    # interactifs
    p = Piece('autel'); p.tour([(1.35, 0), (1.35, .18), (1.2, .24), (1.2, .4), (1.05, .46)], n=8, r=(0, 0, 22.5)).tour([(.55, .44), (.4, .6), (.36, 1.1), (.5, 1.3), (.8, 1.4), (.8, 1.55), (.66, 1.55), (.55, 1.46), (0, 1.44)], n=8, r=(0, 0, 22.5)).tour([(.81, 1.42), (.86, 1.47), (.81, 1.52)], n=8, slot=METAL, teinte=OR, r=(0, 0, 22.5)); [p.plaque([(-.16, 0), (-.2, 1.5), (-.05, 2.3), (.05, 2.3), (.2, 1.5), (.16, 0)], .2, (x, y, .2), (-8, 0, a + 90), slot=TAILLE, b=.03).plaque([(-.05, 0), (-.05, .9), (0, 1.1), (.05, .9), (.05, 0)], .06, (x * .91, y * .91, .7), (-8, 0, a + 90), slot=TAILLE, teinte=(1.9, 1.45, .6), em=1, b=0) for x, y, a in cercle(4, 1.12, .5)]
    p = Piece('levier_socle'); p.boite((.75, .65, .16), b=.04).boite((.5, .42, .75), (0, 0, .16), b=.05, haut=(.85, .85)).boite((.36, .5, .16), (0, 0, .88), slot=METAL, b=.04).boite((.12, .52, .1), (0, 0, .97), slot=METAL, teinte=NOIR)
    p = Piece('levier_manche', sol=False); p.boite((.08, .08, .85), slot=METAL, b=.02).tour([(0, 0), (.085, .04), (.1, .12), (.07, .2), (0, .22)], (0, 0, .82), n=10, slot=METAL, teinte=ROUGE, lisse=60)
    p = Piece('portail'); [p.boite((.7, .8, .4), (q * 1.75, 0, 0), b=.06).boite((.5, .6, 2.3), (q * 1.75, 0, .4), b=.06) for q in (-1, 1)]
    for i in range(9): a = 180 - i * 22.5; p.boite((.66, .68, .56), (math.cos(math.radians(a)) * 1.78, 0, 2.7 + math.sin(math.radians(a)) * 1.78 - .0), (0, 90 - a, 0), b=.06)
    p.boite((.7, .8, .7), (0, -.02, 4.2), slot=METAL, teinte=OR, b=.06, haut=(1.2, 1)); [p.boite((.12, .04, .3), (math.cos(math.radians(a)) * 1.98, -.35, 2.7 + math.sin(math.radians(a)) * 1.98), (0, 90 - a, 0), slot=TAILLE, teinte=(1.9, 1.5, .7), em=.9, b=0) for a in (22, 45, 67, 113, 135, 158)]; p.boite((4.6, 1.8, .14), b=.05)
    p = Piece('debris', sol=False); p.rocher((2.6, 2.2, 1.5), (0, 0, 0), graine=301, plat=False, slot=TAILLE).boite((1.6, 1.4, .3), (0, 0, .85), (4, 3, 12), b=.06)
    # objets Quaternius (CC0) : mêmes UV, mêmes textures d'atelier
    TR = {'Barrel': 0, 'Crate_Wooden': 0, 'Crate_Metal': 0, 'Vase_2': 0, 'Vase_4': 0, 'Vase_Rubble_Medium': 0, 'Bucket_Wooden_1': 0, 'Bucket_Metal': 0, 'Anvil_Log': 0, 'WeaponStand': 0, 'Table_Large': 0, 'Bench': 0, 'Bookcase_2': 0, 'Workbench': 0, 'Cage_Small': 0, 'Barrel_Holder': 0, 'Dummy': 0, 'CandleStick_Stand': 0, 'Chandelier': 0, 'Banner_1_Cloth': 0, 'Chest_Wood': 0}
    def quat(f, noeuds=None, nom=None, pivot=(0, 0, 0)):
        o = [x for x in importe(f'props/Exports/glTF/{f}.gltf') if x.type == 'MESH' and (not noeuds or any(n in x.name for n in noeuds))]; p = Piece(nom or 'props/' + f, ao=.7, sol='Chandelier' not in f and 'Banner' not in f and 'Lid' not in str(noeuds)); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        for x in o:
            me = bpy.data.meshes.new_from_object(x.evaluated_get(dg)); me.transform(x.matrix_world); me.transform(Matrix.Translation(-V(pivot))); uv = me.uv_layers[0].name if me.uv_layers else None
            for i, mat in enumerate(me.materials):
                n = mat.name if mat else ''; slot = T_METAL if 'Metal' in n else T_BOIS if 'Furniture' in n else T_TISSU if 'Cloth' in n or 'Banner' in n else T_PROPS
                bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f_ for f_ in bm.faces if f_.material_index != i], context='FACES')
                if not bm.faces: continue
                bmesh.ops.triangulate(bm, faces=bm.faces[:]); L0 = bm.loops.layers.uv[uv]
                te = BLANC
                CL = [*bm.loops.layers.float_color.values(), *bm.loops.layers.color.values()]; CV = [*bm.verts.layers.float_color.values(), *bm.verts.layers.color.values()]
                if 'Vertex' in n and (CL or CV): l = bm.faces[:][0].loops[0]; te = tuple(min(2.5, 1.25 * float(q)) for q in (l[CL[0]] if CL else l.vert[CV[0]])[:3])
                if not i: print(f, [m.name for m in me.materials], te)
                p.ajoute(bm, slot, uv=lambda l, f_: l[L0].uv.copy(), maxi=0, lisse=45, teinte=te, inst=1 if slot == T_TISSU else 0)
        for x in list(bpy.data.objects): bpy.data.objects.remove(x)
    for f in TR:
        if f != 'Chest_Wood': quat(f)
    quat('Chest_Wood', ['Base'], 'coffre_base'); quat('Chest_Wood', ['Lid'], 'coffre_couvercle', (0, .314, .4286))
    PIECES['banniere'] = PIECES.pop('props/Banner_1_Cloth'); PIECES['banniere'].nom = 'banniere'

dict(structure=structure, decor=decor, statues=statues, objets=objets)[groupe]()
exporte(os.path.join(RACINE, 'public/assets/donjon/kit.' + groupe))
