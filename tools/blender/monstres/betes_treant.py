# Tréant : tronc noueux au visage creusé, bras en branches maîtresses, pieds-racines, ramure de vraies feuilles.
from betes import *
TRONC, BRAS, JAMBE, RACINE_, OEIL, FEUILLE, BARBE, CHAMP, COEUR, LIERRE = range(1, 11)
BOUCHE, YEUX = .500, .690                       # hauteurs sur le tronc (0..1)

def visage(a, t):
    a = (a + math.pi) % (2 * math.pi) - math.pi; x = np.abs(a); g = lambda v, l: np.exp(-(v / l)**2)
    f = 1 + .045 * np.sin(a * 6 + 2 + t * 3) + .030 * np.sin(a * 11 - t * 6) + .10 * g(t, .10)
    f -= .34 * g(x - .43, .20) * g(t - YEUX, .036)                                                   # orbites
    f += .30 * g(x - .42, .32) * g(t - (YEUX + .064 + .10 * (x - .42)), .026) + .28 * g(a, .15) * g(t - .605, .050) + .10 * g(x - .55, .20) * g(t - .585, .040)      # sourcils, nez, pommettes
    return f - .50 * np.exp(-(x / .50)**4) * g(t - (BOUCHE + .015 + .05 * x * x + .008 * np.sin(a * 19)), .036)          # bouche

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .4)); B.os('Bassin', (0, .03, .66), (0, .01, 1.0), 'Racine'); B.os('Torse', (0, .01, 1.0), (0, -.02, 1.42), 'Bassin'); B.os('Tete', (0, -.02, 1.42), (0, .04, 2.0), 'Torse'); B.os('Couronne', (0, .04, 2.0), (0, .06, 2.6), 'Tete'); B.os('Machoire', (0, -.06, 1.30), (0, -.42, 1.14), 'Torse')
    ep, co, po, bo = (.33, .0, 1.56), (.70, .06, 1.27), (.86, -.12, .82), (.88, -.26, .56); B.os('Bras.L', ep, co, 'Torse'); B.os('Avant.L', co, po, 'Bras.L'); B.os('Main.L', po, bo, 'Avant.L'); B.os('Doigts.L', bo, (.88, -.42, .34), 'Main.L')
    ha, ge, ch, pi = (.17, .02, .74), (.31, -.12, .42), (.33, .03, .13), (.34, -.24, .05); B.os('JAa.L', ha, ge, 'Bassin'); B.os('JAb.L', ge, ch, 'JAa.L'); B.os('JAc.L', ch, pi, 'JAb.L'); rng = np.random.default_rng(21); M = dict(mir=True)
    tr = [B.loft([(0, .05, .54), (0, .02, .80), (0, 0, 1.10), (0, -.03, 1.45), (0, .0, 1.80), (.02, .05, 2.06), (.03, .06, 2.12)], [(.27, .24), (.35, .31), (.365, .335), (.355, .335), (.30, .29), (.21, .20), (.10, .10)], ['Bassin', 'Torse', 'Tete'], 88, 110, zone=TRONC, haut=(0, -1, 0), sec=visage, flou=.12),
          B.loft([(-.25, -.20, 1.19), (-.14, -.335, 1.135), (0, -.38, 1.115), (.14, -.335, 1.135), (.25, -.20, 1.19)], [(.07, .06), (.085, .075), (.09, .08), (.085, .075), (.07, .06)], 'Machoire', 14, 16, zone=TRONC, sec=lambda a, t: 1 + .08 * np.sin(t * 30 + a * 3)),
          B.loft([ep, (.50, .05, 1.47), co], [.165, .125, .115], ['Bras.L'], 14, 12, zone=BRAS, sec=lambda a, t: 1 + .08 * np.sin(a * 4 + t * 8), **M), B.loft([co, (.79, .03, 1.08), (.85, -.07, .90), po], [.115, .165, .160, .110], 'Avant.L', 14, 14, zone=BRAS, sec=lambda a, t: 1 + .10 * np.sin(a * 5 + t * 6), **M), B.boule(co, (.125, .12, .12), ['Bras.L', 'Avant.L'], 12, 8, zone=BRAS, **M),
          B.loft([po, (.875, -.18, .70), bo], [(.105, .10), (.135, .090), (.115, .060)], 'Main.L', 12, 8, zone=BRAS, **M),
          B.loft([(.12, .03, .92), ha, (.27, -.07, .56), ge], [.16, .19, .155, .135], ['JAa.L'], 14, 12, zone=JAMBE, sec=lambda a, t: 1 + .09 * np.sin(a * 5 + t * 5), **M), B.boule(ge, (.145, .14, .13), ['JAa.L', 'JAb.L'], 12, 8, zone=JAMBE, **M), B.loft([ge, (.33, -.04, .27), ch], [.13, .125, .155], 'JAb.L', 14, 10, zone=JAMBE, sec=lambda a, t: 1 + .09 * np.sin(a * 5 + 2), **M), B.boule((.335, .0, .10), (.17, .17, .10), 'JAc.L', 14, 8, zone=JAMBE, **M)]
    for a, L in ((-34, .40), (4, .46), (40, .40), (100, .30), (168, .30), (-120, .26)): d = np.array([math.sin(math.radians(a)), -math.cos(math.radians(a)), 0]); n = np.array([d[1], -d[0], 0]); o = np.array([.335, .0, .10]); B.parts and tr.append(B.loft([o + d * .08, o + d * .20 + [0, 0, -.015], o + d * (.05 + L * .75) + n * .03 + [0, 0, -.055], o + d * (.05 + L) - n * .02 + [0, 0, -.085]], [.085, .068, .042, .014], 'JAc.L', 9, 9, zone=RACINE_, **M))
    for x, y, L, r in ((-.085, -.06, .36, .034), (.005, -.09, .40, .036), (.095, -.05, .35, .032)): b = np.array(bo) + [x * .8, 0, .02]; tr.append(B.loft([b, b + np.array([x * .75, y * .8, -.10]), b + np.array([x * 1.0, y * 2.0, -.22]), b + np.array([x * .7, y * 2.9, -L])], [r * 1.25, r * 1.1, r * .8, r * .3], ['Main.L', 'Doigts.L'], 8, 9, zone=BRAS, flou=.04, **M))
    tr.append(B.loft([(.80, -.18, .74), (.68, -.27, .68), (.64, -.36, .60), (.68, -.43, .53)], [.050, .042, .030, .010], 'Main.L', 8, 8, zone=BRAS, **M))
    # moignons, branches de la couronne
    for a, b, c, r, o in (((.40, .05, 1.56), (.52, .20, 1.78), (.50, .30, 1.98), .070, 'Torse'), ((.24, .20, 1.10), (.40, .34, 1.20), (.46, .42, 1.34), .060, 'Torse'), ((-.36, .04, 1.58), (-.52, .10, 1.80), (-.60, .06, 2.02), .075, 'Torse')): tr.append(B.loft([a, b, c], [r * 1.3, r * .9, r * .28], o, 9, 8, zone=BRAS))
    for d, L, r in (((.75, .05, .75), .72, .085), ((-.78, -.05, .70), .74, .090), ((.10, -.55, .80), .60, .070), ((-.12, .70, .70), .66, .075), ((.0, .05, 1), .62, .085)): d = norm(d); o = np.array([0, .04, 1.92]); tr.append(B.loft([o, o + d * L * .4 + [0, 0, -.02], o + d * L * .75 + [0, 0, .05], o + d * L + [0, 0, .14]], [r * 1.5, r, r * .7, r * .25], ['Tete', 'Couronne'], 9, 10, zone=BRAS, flou=.08))
    B.fusion(tr, .017, 4600, lisse=2, lisse_poids=5)
    for s_ in (1,): B.boule((.138, -.268, 1.590), (.056, .040, .042), 'Tete', 12, 8, zone=OEIL, mir=True, dens=1.6)
    for i in range(9): x = -.17 + .34 * i / 8; h = .06 + .045 * ((i * 7) % 4) / 3; up = i % 2; B.griffe((x, -.285 + .5 * x * x, 1.415 if up else 1.215), (x * .97, -.30 + .5 * x * x, 1.415 - h if up else 1.215 + h), (0, -.004, 0), .022, 'Tete' if up else 'Machoire', 6, 3, zone=BRAS)      # échardes
    # ramure : cœurs sombres et feuilles, éclairés comme des boules
    G = [((0, .10, 2.44), (.52, .48, .28)), ((.46, .06, 2.30), (.33, .32, .24)), ((-.50, .0, 2.32), (.35, .33, .25)), ((.08, -.28, 2.36), (.34, .26, .21)), ((-.10, .46, 2.28), (.36, .28, .23)), ((.50, .30, 2.02), (.17, .17, .14)), ((-.60, .07, 2.06), (.16, .16, .13))]
    for i, (c, r) in enumerate(G):
        c, r = np.array(c), np.array(r); o = 'Couronne' if i < 5 else 'Torse'; B.boule(c, r * .72, o, 10, 6, zone=COEUR, dens=.4, sec=lambda a, t: 1 + .12 * np.sin(a * 4 + t * 7)); nb = int(200 * (r[0] * r[1] + r[0] * r[2]) / .27)
        for j in range(nb):
            u = 1 - 2 * (j + .5) / nb; f = j * 2.39996; n = np.array([math.sqrt(1 - u * u) * math.cos(f), math.sqrt(1 - u * u) * math.sin(f), u]); n = norm(n + rng.normal(size=3) * .12); p = c + n * r * rng.uniform(.72, .98)
            if any(((p - k[0]) / k[1] @ ((p - k[0]) / k[1])) < .5 for q, k in enumerate(G) if q != i): continue
            d = norm(n * .75 + rng.normal(size=3) * .55 + [0, 0, -.30]); B.meche(p, d, n, rng.uniform(.15, .23), rng.uniform(.10, .135), o, .22, zone=FEUILLE, seg=2, ep=.20, peau=.92, dens=.75)
    for i in range(26): a = rng.uniform(-1, 1); x = .24 * a; B.meche((x, -.40 + .55 * x * x + rng.uniform(0, .05), 1.13 - .02 * abs(a)), (x * .6 + rng.normal() * .08, -.05, -1), (0, -1, 0), rng.uniform(.16, .36) * (1 - .45 * abs(a)), .055, 'Machoire', .10, zone=BARBE, seg=3, ep=.3, peau=.6, devers=rng.uniform(-.15, .15))
    for sx in (-1, 1):
        for i in range(11): x = sx * rng.uniform(.30, .56); B.meche((x, rng.uniform(-.10, .12), 1.50 - .25 * (abs(x) - .30)), (sx * .1, rng.normal() * .1, -1), (0, -1 if i % 2 else 1, .2), rng.uniform(.12, .28), .055, 'Bras.L' if sx > 0 else 'Bras.R', .1, zone=BARBE, seg=2, ep=.3, peau=.6)
    for x, y, z, r in ((.33, .14, 1.02, .085), (.35, .10, 1.14, .060), (-.36, -.02, .96, .080), (-.35, .06, .86, .055), (-.30, .16, 1.62, .06)): n = norm([x, y, 0]); B.boule((x + n[0] * r * .3, y + n[1] * r * .3, z), (r, r, r * .38), 'Torse' if z < 1.4 else 'Tete', 12, 7, zone=CHAMP, sec=lambda a, t: np.where(np.cos(a) < 0, .55, 1.))
    B.attache.update(tete='Tete', torse='Torse', bouche='Machoire', dos='Couronne', sol='Racine', main_d='Main.R', main_g='Main.L')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 3.5, 4, 3); T.bois = (z >= TRONC) & (z <= RACINE_); sx = np.sign(P[:, 0]); n = len(P)
    D = np.tile(np.array([0, 0, 1], f32), (n, 1)); D = np.where((z == BRAS)[:, None] & (P[:, 2] < 1.6)[:, None], np.stack([-.38 * sx, np.full(n, .10), np.full(n, .80)], 1), D); D = np.where((z == RACINE_)[:, None], norm(np.stack([P[:, 0] - .335 * sx, P[:, 1], np.zeros(n)], 1)), D); D = norm(D).astype(f32)
    l = (P * D).sum(1); tor = bruit(P, 2.2, 8) * .35; Q = ((P - D * l[:, None]) * 8.5 + D * (l * 1.5)[:, None] + tor[:, None]).astype(f32); T.cre = np.abs(bruit(Q, 1, 1)); T.fin = np.abs(bruit(Q, 2.7, 2)); T.pl = bruit(Q, 1, 1); tv = np.abs(np.modf(np.abs(l * 7 + bruit(P, 6, 4) * 1.2 + T.pl * 2))[0] - .5)
    T.cra = np.maximum(doux(.17, .0, T.cre), doux(.10, .0, T.fin) * .5); T.cra = np.maximum(T.cra, doux(.06, .0, tv) * .45); T.mou = np.clip(doux(.25, .85, T.N[:, 2] + T.q * .9) + doux(.5, .1, P[:, 2]) * doux(-.1, .5, T.q) * .8, 0, 1) * (z != OEIL); T.mg = bruit(P, 48, 9) * .5 + bruit(P, 95, 10) * .5
    fa = T.bois & (P[:, 1] < -.10) & (np.abs(P[:, 0]) < .26) & (P[:, 2] > 1.10) & (P[:, 2] < 1.72); T.fa = fa * doux(.27, .18, np.abs(P[:, 0]))
    h = T.bois * (-.024 * T.cra * (1 - .55 * T.fa) + .010 * T.pl + .003 * T.q); h = np.where(T.bois, h * (1 - .75 * T.mou) + .010 * T.mou * (.6 + T.mg), h)
    h += (z == FEUILLE) * (-.004 * np.abs(T.bord) + .0015 * np.sin(T.t * 26 - np.abs(T.bord) * 5)) + (z == BARBE) * .002 * np.sin(T.bord * 6 + T.rnd * 20) + (z == CHAMP) * .003 * np.sin(np.hypot(P[:, 0], P[:, 1]) * 260); return h.astype(f32)

#              écorce sombre, moyenne, claire,  mousse,    feuille sombre, moyenne, claire, yeux,   quantité de mousse
TEINTES = {'chene':   ('#2c1f17', '#644a33', '#a88a62', '#6f8a30', '#2f4a1a', '#5f8a2c', '#a8bf4c', '#ffc648', .75),
           'mousse':  ('#1e2119', '#47503a', '#83886a', '#5c8a3a', '#1f3a22', '#3f6e3a', '#86a85a', '#b8f070', 1.35),
           'automne': ('#281a18', '#5e4238', '#a98672', '#8a7a34', '#6b2412', '#c25a1c', '#f0a83a', '#ff8a34', .55)}
def couleurs(T, te):
    b0, b1, b2, mo, f0, f1, f2, ye, km = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32)
    c = mel(hexa(b1) * un, hexa(b0), T.cra * .85 + doux(.1, -.6, q) * .35); c = mel(c, hexa(b2), doux(.05, .55, T.pl + q * .25) * (1 - T.cra) * .75); c = mel(c, hexa(b2) * .95, T.fa * doux(.3, 0, T.cra) * .35)
    m = np.clip(T.mou * km, 0, 1); cm = mel(mel(hexa(mo) * .55 * un, hexa(mo), .5 + T.mg), hexa(f2), doux(.2, .7, T.mg) * .5); c = mel(c, cm, T.bois * doux(.25, .6, m + T.mg * .15))
    cl = mel(mel(hexa(f0) * un, hexa(f1), .15 + .75 * doux(1.95, 2.65, P[:, 2] + q * .1) + (T.rnd - .5) * .5), hexa(f2), doux(.25, 1, T.t) * .35 + doux(.3, 1., T.N[:, 2]) * .30 + (T.rnd > .85) * .3); cl = mel(cl, hexa(f2), doux(.14, .02, np.abs(T.bord)) * .45); c = liste(z == FEUILLE, cl, c); c = liste(z == COEUR, hexa(f0) * .45, c)
    c = liste(z == BARBE, mel(mel(hexa(mo) * .5 * un, hexa(mo), T.t * .8 + T.rnd * .3), hexa(f2), doux(.6, 1, T.t) * .4), c); d = z == CHAMP; c = liste(d, np.where((T.N[:, 2] > .1)[:, None], mel(hexa('#a8542c') * un, hexa('#e8b070'), doux(-.1, .5, bruit(P, 40, 3)) * .7), hexa('#e8d6b0')), c)
    c = finir(T, c, T.h, .022, 1.0, ao=np.where((z == FEUILLE), .45, 1.0), haut=.30)
    fond = T.bois * doux(-.290, -.215, P[:, 1]) * doux(.21, .17, np.abs(P[:, 0])) * doux(1.22, 1.26, P[:, 2]) * doux(1.44, 1.39, P[:, 2]) * (P[:, 1] < -.05); orb = T.bois * doux(.085, .045, np.hypot(np.abs(P[:, 0]) - .138, (P[:, 2] - 1.590) * 1.1)) * (P[:, 1] < -.05); c = mel(c, hexa(b0) * .35, np.maximum(fond * .9, orb * .7))
    o = z == OEIL; r = np.hypot((np.abs(P[:, 0]) - .138) / .05, (P[:, 2] - 1.590) / .042); co = mel(hexa('#fff6cc') * un, hexa(ye), doux(.05, .6, r)); c = liste(o, co, c)
    emi = np.where(o[:, None], co * (.9 - .45 * doux(.5, 1, r))[:, None], 0) + hexa(ye) * hexa(ye) * (orb * .28 * (1 - o) + fond * .22)[:, None]
    f = z == FEUILLE; emi = emi + np.where(f[:, None], c * c * .10, 0); return dict(col=c, emi=emi.astype(f32), rug=np.where(o, .3, np.where(f, .62, np.where(d, .6, .88))).astype(f32))

def clips(B):
    PT = Pattes(B, {'JA.L': 0, 'JA.R': .5})
    def bras(p, c, av=0, ec=0, cou=0, tor=0, main=0): s_ = 1 if c == 'L' else -1; p.r('Bras.' + c, -av, -ec * s_, tor * s_).r('Avant.' + c, -cou).r('Main.' + c, -main).r('Doigts.' + c, -main * .6)
    def corps(p, z=0, x=0, y=0, tor=0, inc=0, ty=0):        # x = penche, tor = lacet, inc = roulis
        p.l('Bassin', 0, ty, z); p.r('Bassin', x * .35, inc * .5, tor * .3).r('Torse', x * .40, inc * .3, tor * .45).r('Tete', x * .25 + y, inc * .2, tor * .25)
    def ram(p, t, a=1, dx=0): p.r('Couronne', dx + 2 * a * math.sin(t * 2.1), 1.8 * a * math.sin(t * 1.7 + 1))
    def repos(p, t, k): corps(p, -.018 + .018 * S(k), 1.5 * S(k, .1), 1.5 * S(k, .3), 2 * S(k, .15), 1 * S(k, .5)); p.r('Couronne', 1.6 * S(k, .05), 1.6 * S(k, .3)); p.r('Machoire', 3 + 3 * S(k, .2)); [bras(p, c, 3 + 3 * S(k, -.05 + d), 3 + 2 * S(k, d), 8 + 4 * S(k, -.1 + d), 0, 6 * S(k, -.15 + d)) for c, d in (('L', 0), ('R', .08))]; PT.plante(p)
    B.clips['repos'] = (4.2, repos)
    def marche(p, t, k): corps(p, -.05 + .045 * S(k, .12, 2), 5 + 2 * S(k, 0, 2), -2, 9 * S(k, .25), 6 * S(k, .02)); p.r('Couronne', 3 * S(k, -.1, 2), 5 * S(k, -.1)); p.r('Machoire', 3); bras(p, 'L', -20 * S(k, .24), 5, 14 + 9 * S(k, .15), 0, 8 * S(k, .1)); bras(p, 'R', 20 * S(k, .24), 5, 14 - 9 * S(k, .15), 0, -8 * S(k, .1)); PT.allure(p, k, .72, .20, .62, 0, 16)
    B.clips['marche'] = (1.5, marche)
    def course(p, t, k): corps(p, -.09 + .08 * S(k, .10, 2), 20 + 4 * S(k, 0, 2), -12, 14 * S(k, .25), 7 * S(k, .02)); p.r('Couronne', -6 + 5 * S(k, -.1, 2), 6 * S(k, -.1)); p.r('Machoire', 10); bras(p, 'L', 10 - 38 * S(k, .24), 12, 34 + 14 * S(k, .15), 0, 10); bras(p, 'R', 10 + 38 * S(k, .24), 12, 34 - 14 * S(k, .15), 0, 10); PT.allure(p, k, 1.05, .34, .46, 0, 30)
    B.clips['course'] = (.92, course)
    def balaie(p, t, k):          # grand revers du bras droit, tout le tronc tourne
        e = C(t, (0, 0), (.46, -1), (.62, 1, 'a'), (.80, .85), (1.25, 0)); r, a = max(-e, 0), max(e, 0); corps(p, -.07 * r - .10 * a, -6 * r + 15 * a, 0, -34 * r + 34 * a, 5 * r - 6 * a, .05 * r - .10 * a); bras(p, 'R', C(t, (0, 0), (.46, 46), (.62, 62, 'a'), (.85, 48), (1.25, 0)), C(t, (0, 3), (.46, 78), (.60, 40, 'a'), (.72, 4), (1.25, 3)), C(t, (0, 8), (.46, 46), (.62, 10, 'a'), (1.25, 8)), C(t, (0, 0), (.46, -20), (.62, 40, 'a'), (1.25, 0)), 14 * r); bras(p, 'L', -14 * a + 18 * r, 14, 20); p.r('Couronne', C(t, (0, 0), (.46, 3), (.70, -9), (.95, 6), (1.25, 0)), C(t, (0, 0), (.46, -8), (.64, 10, 'a'), (.85, -8), (1.25, 0))); p.r('Machoire', 6 + 14 * a); PT.plante(p, JAR=(0, C(t, (0, 0), (.30, .05), (.58, -.26, 'a'), (.95, -.26), (1.25, 0)), C(t, (0, 0), (.42, .02), (.50, .12), (.58, 0, 'a'), (.95, 0), (1.1, .07), (1.25, 0))))
    B.clips['attaque1'] = (1.25, balaie)
    def crochet(p, t, k):         # coup plongeant du bras gauche
        e = C(t, (0, 0), (.44, -1), (.58, 1, 'a'), (.76, .9), (1.2, 0)); r, a = max(-e, 0), max(e, 0); corps(p, .03 * r - .16 * a, -12 * r + 26 * a, 0, 22 * r - 24 * a, -5 * r + 5 * a); bras(p, 'L', C(t, (0, 0), (.44, 158), (.58, 48, 'a'), (.76, 40), (1.2, 0)), 14 * r, C(t, (0, 8), (.44, 58), (.58, 6, 'a'), (1.2, 8)), -10 * a, 20 * r); bras(p, 'R', -26 * a, 12, 26); p.r('Couronne', C(t, (0, 0), (.44, 6), (.66, -12), (.9, 7), (1.2, 0))); p.r('Machoire', 6 + 12 * a); PT.plante(p)
    B.clips['attaque2'] = (1.2, crochet)
    def martele(p, t, k):         # deux poings levés au ciel puis séisme
        e = C(t, (0, 0), (.70, -1), (.88, 1, 'a'), (1.15, .95), (1.8, 0)); r, a = max(-e, 0), max(e, 0); v = math.sin(t * 55) * math.exp(-max(t - .88, 0) * 9) * (t > .88); corps(p, .05 * r - .26 * a + .02 * v, -16 * r + 44 * a, -6 * r - 14 * a, 0, 1.5 * v, .10 * r + .08 * a)
        for c in 'LR': bras(p, c, C(t, (0, 0), (.70, 168), (.88, 62, 'a'), (1.15, 58), (1.8, 0)), C(t, (0, 3), (.70, 16), (.88, -6, 'a'), (1.8, 3)), C(t, (0, 8), (.70, 44), (.88, 2, 'a'), (1.8, 8)), 0, C(t, (0, 0), (.7, 24), (.88, -10, 'a'), (1.8, 0)))
        p.r('Couronne', C(t, (0, 0), (.70, 10), (.96, -22), (1.2, 12), (1.45, -4), (1.8, 0))); p.r('Machoire', C(t, (0, 3), (.7, 22), (1.2, 16), (1.8, 3))); PT.plante(p)
    B.clips['frappe_sol'] = (1.8, martele)
    def incante(p, t, k):         # bras en corolle, ramure qui frissonne : appelle les racines
        e = C(t, (0, 0), (.55, 1, 'v'), (1.55, 1), (2.0, 0)); v = math.sin(t * 24) * e; corps(p, -.04 * e, -7 * e, -6 * e, 3 * math.sin(t * 3) * e); [bras(p, c, 66 * e + 5 * math.sin(t * 5 + d) * e, 40 * e, 34 * e + 7 * math.sin(t * 5 + d - .6) * e, 0, 26 * e) for c, d in (('L', 0), ('R', .8))]; p.r('Couronne', 1.4 * v, 1.2 * math.sin(t * 21) * e, 6 * math.sin(t * 3) * e); p.r('Machoire', 3 + 11 * e); g = 1 + .05 * e + .012 * v; p.s('Couronne', g, g, g); PT.plante(p)
    B.clips['incante'] = (2.0, incante)
    def souffle(p, t, k):         # inspire, puis souffle une bourrasque de feuilles
        e = C(t, (0, 0), (.52, -1), (.66, 1, 'a'), (1.15, .9), (1.6, 0)); r, a = max(-e, 0), max(e, 0); v = math.sin(t * 48) * a; corps(p, .03 * r - .10 * a, -13 * r + 24 * a, -8 * r - 4 * a + .6 * v); [bras(p, c, -16 * r - 26 * a, 14 * r + 30 * a, 16 + 14 * a) for c in 'LR']; p.r('Couronne', 6 * r - 14 * a + 2 * v); p.r('Machoire', C(t, (0, 3), (.52, 6), (.66, 34, 'a'), (1.15, 30), (1.6, 3)) + v); PT.plante(p)
    B.clips['souffle'] = (1.6, souffle)
    def lance(p, t, k):           # arrache une ronce du sol et la projette
        e = C(t, (0, 0), (.50, -1), (.64, 1, 'a'), (.80, .9), (1.3, 0)); r, a = max(-e, 0), max(e, 0); corps(p, -.05 * r - .06 * a, -10 * r + 18 * a, 0, -28 * r + 26 * a); bras(p, 'R', C(t, (0, 0), (.50, 120), (.64, 84, 'a'), (.80, 60), (1.3, 0)), C(t, (0, 3), (.50, 34), (.64, 0, 'a'), (1.3, 3)), C(t, (0, 8), (.50, 78), (.62, 4, 'a'), (1.3, 8)), 0, C(t, (0, 0), (.5, 34), (.64, -24, 'a'), (1.3, 0))); bras(p, 'L', 44 * r - 18 * a, 14, 22); p.r('Couronne', C(t, (0, 0), (.5, 5), (.7, -10), (.95, 6), (1.3, 0))); p.r('Machoire', 6 + 12 * a); PT.plante(p)
    B.clips['jette'] = (1.3, lance)
    def rugit(p, t, k): e = C(t, (0, 0), (.36, -.7), (.58, 1, 'v'), (1.55, 1), (2.0, 0)); a = max(e, 0); v = math.sin(t * 40) * a; corps(p, -.05 * abs(e), 10 * -min(e, 0) - 12 * a, -12 * a + .8 * v, 1.2 * v); [bras(p, c, 26 * a + 14 * -min(e, 0), 52 * a, 40 * a + 1.5 * v, 0, -14 * a) for c in 'LR']; p.r('Couronne', 1.8 * v, 1.4 * math.sin(t * 33) * a); p.r('Machoire', C(t, (0, 3), (.36, 0), (.58, 34, 'v'), (1.55, 30), (2.0, 3)) + v); PT.plante(p)
    B.clips['rugit'] = (2.0, rugit)
    def touche(p, t, k): e = C(t, (0, 0), (.09, 1, 'v'), (.6, 0)); corps(p, -.03 * e, -10 * e, -5 * e, 9 * e, 4 * e, .05 * e); [bras(p, c, -10 * e, 16 * e, 20 * e) for c in 'LR']; p.r('Couronne', C(t, (0, 0), (.14, 10, 'v'), (.36, -7), (.6, 0)), 5 * e); p.r('Machoire', 3 + 16 * e); PT.plante(p)
    B.clips['touche'] = (.6, touche)
    def mort(p, t, k):            # vacille, puis tombe en arrière comme un arbre abattu
        x = C(t, (0, 0), (.45, 7), (.80, -4), (1.48, -84, 'a'), (1.60, -80, 'v'), (1.72, -86, 'a')); f = doux(.8, 1.5, t); p.r('Racine', x); p.l('Racine', 0, .10 * f, .38 * f); corps(p, 0, C(t, (0, 0), (.45, 12), (.85, -8), (1.45, 5), (1.62, -5), (1.9, -2)), 0, C(t, (0, 0), (.45, 8), (1, -4))); p.r('Couronne', C(t, (0, 0), (.45, 5), (1.2, 16), (1.56, -14, 'a'), (1.8, 16))); s_ = 1 - .16 * doux(1.44, 1.6, t); p.s('Couronne', 1.06, 1, 1); p.r('Machoire', C(t, (0, 3), (.45, 26), (1.5, 20), (1.9, 12)))
        [bras(p, c, C(t, (0, 0), (.45, 24), (1.0, 58), (1.5, 26, 'a'), (1.62, 34, 'v'), (1.9, 8)), C(t, (0, 3), (.9, 44), (1.5, 58), (1.9, 44)) + d, C(t, (0, 8), (.9, 34), (1.9, 12))) for c, d in (('L', 0), ('R', 10))]; [p.r('JAa.' + c, -14 * f * d, 0, 0).r('JAb.' + c, 16 * f * d) for c, d in (('L', 1), ('R', .3))]
    B.clips['mort'] = (2.1, mort)
    def etourdi(p, t, k): corps(p, -.07, 12 + 3 * S(k, .2, 2), 8, 8 * S(k), 8 * S(k, .25)); p.r('Couronne', 5 * S(k, .1, 2), 8 * S(k, .1)); p.r('Machoire', 12); [bras(p, c, -6 + 6 * S(k, d), 4, 4) for c, d in (('L', 0), ('R', .3))]; PT.plante(p)
    B.clips['etourdi'] = (2.0, etourdi)
    def apparait(p, t, k):        # s'extirpe du sol, déploie bras et ramure
        z = C(t, (0, -2.5), (1.05, .10, 'v'), (1.25, -.06), (1.6, 0)); p.l('Racine', 0, 0, z); e = C(t, (0, 1), (.75, .9), (1.2, 0)); corps(p, 0, 26 * e + C(t, (0, 0), (1.1, -10), (1.6, 0)), 10 * e, 26 * e * math.sin(t * 5)); [bras(p, c, C(t, (0, 150), (.7, 150), (1.2, 26), (1.8, 0)), 20 * e + C(t, (0, 0), (1.2, 44), (1.8, 0)), 40 * e + 8) for c in 'LR']; g = C(t, (0, .35), (.7, .45), (1.25, 1.10, 'v'), (1.6, 1)); p.s('Couronne', g, g, g); p.r('Couronne', 2 * math.sin(t * 20) * e); p.r('Machoire', C(t, (0, 0), (1, 6), (1.25, 28, 'v'), (1.8, 3)))
    B.clips['apparait'] = (1.8, apparait)

FICHE = dict(alias={'sprint': 'course', 'balayage': 'attaque1', 'attaque3': 'frappe_sol', 'lourde': 'frappe_sol', 'saut_attaque': 'frappe_sol', 'lance_sort': 'jette', 'invoque': 'incante', 'canalise': 'incante', 'cri': 'rugit', 'charge': 'course', 'dash': 'course', 'morsure': 'attaque2', 'queue': 'attaque1'}, height=2.8, allures={'marche': .72 / .62 / 1.5, 'course': 1.05 / .46 / .92}, emissif=2.0, ao=.55, angle=80)
