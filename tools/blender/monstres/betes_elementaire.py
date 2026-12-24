# Élémentaire : blocs de roche en lévitation autour d'un cœur ardent, tourbillon à la place des jambes, éclats en orbite.
from betes import *
ROC, COEUR, OEIL, VENT, FLAMME, ECLAT, CRISTAL = range(1, 8)
CC = np.array([0, .02, 1.24])

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .4)); B.os('Corps', (0, .02, 1.0), (0, .02, 1.45), 'Racine'); B.os('Coeur', CC, CC + [0, 0, .2], 'Corps'); B.os('Tete', (0, -.06, 1.66), (0, -.10, 1.95), 'Corps'); B.os('Machoire', (0, -.08, 1.66), (0, -.26, 1.60), 'Tete')
    B.os('Vent1', (0, 0, .02), (0, 0, .5), 'Racine'); B.os('Vent2', (0, 0, .5), (0, 0, .95), 'Racine'); B.os('Orbite', (0, 0, 1.15), (0, 0, 1.4), 'Racine'); B.os('Flamme', (0, .02, 1.88), (0, .10, 2.2), 'Tete')
    B.os('Epaule.L', (.46, .02, 1.52), (.70, .0, 1.50), 'Corps'); B.os('Avant.L', (.70, -.02, 1.30), (.76, -.16, .98), 'Epaule.L'); B.os('Main.L', (.77, -.20, .92), (.78, -.30, .66), 'Avant.L')
    r = B.roche; M = dict(mir=True)
    # torse : cage de blocs ouverte sur le cœur
    r((.21, -.17, 1.42), (.20, .13, .15), 'Corps', 18, ROC, rot((0, 1, 0), 18), 3, .18, **M); r((.27, -.10, 1.16), (.13, .12, .16), 'Corps', 16, ROC, rot((0, 1, 0), -14), 4, .15, **M); r((0, -.20, 1.03), (.15, .11, .10), 'Corps', 16, ROC, None, 5, .1)
    r((0, .25, 1.36), (.30, .16, .24), 'Corps', 22, ROC, rot((1, 0, 0), -10), 6, .15); r((.22, .20, 1.12), (.15, .14, .15), 'Corps', 16, ROC, None, 7, .15, **M); r((0, .12, .90), (.18, .15, .12), 'Corps', 18, ROC, None, 8, .12); r((.13, .02, 1.60), (.15, .15, .09), 'Corps', 16, ROC, rot((0, 1, 0), 24), 9, .1, **M)
    r((.0, .0, .72), (.12, .12, .13), 'Vent2', 14, ROC, None, 10, .12); r((.03, .01, .50), (.085, .08, .10), 'Vent2', 12, ROC, None, 11, .12); r((-.02, 0, .32), (.055, .055, .075), 'Vent1', 12, ROC, None, 12, .1)
    # tête : crâne, arcade, mâchoire, cornes en éclats
    r((0, .0, 1.87), (.155, .17, .14), 'Tete', 20, ROC, None, 13, .10); r((.075, -.150, 1.885), (.105, .060, .042), 'Tete', 14, ROC, rot((0, 1, 0), 0) @ rot((0, 0, 1), 14) @ rot((0, 1, 0), -20), 14, .05, **M); r((0, -.165, 1.80), (.050, .040, .055), 'Tete', 12, ROC, None, 15, .05); r((.105, -.115, 1.775), (.050, .060, .050), 'Tete', 12, ROC, None, 25, .05, **M)
    r((0, -.13, 1.665), (.120, .095, .055), 'Machoire', 16, ROC, rot((1, 0, 0), -10), 16, .08); B.boule((.068, -.128, 1.838), (.042, .034, .020), 'Tete', 10, 7, zone=OEIL, mir=True, R=rot((0, 1, 0), -14), dens=1.6)
    B.griffe((.12, .02, 1.93), (.27, .06, 2.14), (.05, 0, -.03), (.052, .040), 'Tete', 6, 5, zone=CRISTAL, **M); B.griffe((.15, .06, 1.84), (.28, .13, 1.93), (.03, 0, -.02), (.036, .030), 'Tete', 6, 4, zone=CRISTAL, **M)
    # bras : épaulière, avant-bras massif, poing et doigts
    r((.56, .02, 1.53), (.20, .19, .16), 'Epaule.L', 20, ROC, rot((0, 1, 0), 22), 17, .14, **M); r((.66, .01, 1.33), (.085, .085, .10), 'Epaule.L', 14, ROC, None, 18, .1, **M); r((.74, -.09, 1.11), (.135, .135, .19), 'Avant.L', 20, ROC, rot((1, 0, 0), -22) @ rot((0, 1, 0), -8), 19, .14, **M)
    r((.78, -.25, .82), (.135, .12, .115), 'Main.L', 18, ROC, rot((1, 0, 0), -22), 20, .1, **M)
    for i, (x, y, z) in enumerate(((.70, -.34, .715), (.775, -.365, .70), (.85, -.34, .715), (.68, -.22, .74))): r((x, y, z), (.042, .046, .070), 'Main.L', 12, ROC, rot((1, 0, 0), -14), 30 + i, .08, **M)
    for a, b, q in (((.56, -.02, 1.67), (.66, -.06, 1.93), .050), ((.66, .06, 1.63), (.82, .08, 1.84), .044), ((.50, .12, 1.66), (.54, .20, 1.85), .040), ((.84, -.06, 1.20), (.97, -.02, 1.34), .036), ((.83, .02, 1.10), (.95, .10, 1.19), .030)): B.griffe(a, b, (0, 0, .0), (q, q * .8), 'Epaule.L' if a[2] > 1.4 else 'Avant.L', 6, 3, zone=CRISTAL, **M)
    for x, y, z, X, Y, Z in ((.0, .36, 1.50, .02, .54, 1.78), (.14, .34, 1.42, .24, .52, 1.60), (-.14, .34, 1.42, -.24, .52, 1.62), (.0, .38, 1.28, .0, .56, 1.38)): B.griffe((x, y, z), (X, Y, Z), (0, .02, -.01), (.050, .040), 'Corps', 6, 4, zone=CRISTAL)
    # cœur et anneaux de vent, flammes
    B.boule(CC, (.165, .15, .175), 'Coeur', 18, 12, zone=COEUR, dens=1.2, sec=lambda a, t: 1 + .06 * np.sin(a * 5 + t * 9))
    for i in range(6):
        a = i * math.pi / 3; B.meche(CC + np.array([math.sin(a) * .10, -.05, math.cos(a) * .10]), (math.sin(a), -.55, math.cos(a) + .6), (0, -1, 0), .22, .10, 'Coeur', .2, zone=FLAMME, seg=4, ep=.1, mat=1, peau=.2)
    def ruban(z0, z1, r0, r1, tours, ph, l, os_, nu=34):
        def fn(u, v): a = ph + u * tours * 2 * math.pi; rr = r0 + (r1 - r0) * u + .05 * (v - .5) + .02 * np.sin(a * 3); return np.stack([np.sin(a) * rr, -np.cos(a) * rr, z0 + (z1 - z0) * u + (v - .5) * l * np.sin(math.pi * np.clip(u * .92 + .04, 0, 1))**.5], -1)
        B.grille(fn, nu, 4, os_, zone=VENT, mat=1, dens=.8)
    for i in range(3): ruban(.04, .56, .54, .24, .95, i * 2.094, .26, 'Vent1'); ruban(.40, .98, .26, .20, .90, i * 2.094 + 1, .22, 'Vent2', 28)
    for i in range(9): a = i * 2 * math.pi / 9; d = np.array([math.sin(a), -math.cos(a), 0]); B.meche(np.array([0, .05, 1.92]) + d * .10, d * .55 + [0, .45, 1.], d, .24 + .10 * ((i * 5) % 3) / 2, .13, 'Flamme', .25, zone=FLAMME, seg=4, ep=.12, mat=1, peau=.2)
    rng = np.random.default_rng(6)
    for i in range(11): a, d, z = i * .571 * 2.1, rng.uniform(.62, .92), rng.uniform(-.55, .62); q = rng.uniform(.030, .065); r((math.sin(a) * d, -math.cos(a) * d, 1.15 + z * .8), (q, q * .8, q * 1.3), 'Orbite', 10, ECLAT, rot((1, 1, 0), i * 40), 50 + i, .1)
    B.attache.update(tete='Tete', torse='Corps', bouche='Machoire', dos='Corps', sol='Racine', main_d='Main.R', main_g='Main.L')

def relief(T):
    P, z = T.P, T.zone; T.roc = (z == ROC) | (z == ECLAT); T.q = fbm(P, 5, 4, 3); d1, d2, T.cel = cellules(P + T.q[:, None] * .03, 6.5, 2); T.lave = doux(.085, .0, d2 - d1) * doux(-.25, .15, bruit(P, 3.2, 6) + .05); T.fis = doux(.05, .0, np.abs(bruit(P, 15, 7))); T.strate = bruit(P, (4, 4, 26), 8)
    h = T.roc * (-.018 * T.lave - .005 * T.fis + .004 * T.q + .0035 * T.strate - .012 * doux(.86, 1.0, T.bord) - .006 * doux(.3, .7, bruit(P, 26, 9)) * doux(.6, 1, T.bord)); T.ecl = np.minimum(np.abs(np.sin(np.arctan2(T.sa, T.ca) * 3)), 1); return (h + (z == CRISTAL) * (.003 * bruit(P, (20, 20, 9), 4)) + (z == COEUR) * .010 * T.q).astype(f32)

#             roche sombre, moyenne, claire,  cristal sombre, clair,   lumière,   lumière vive, vent,     alpha du vent
TEINTES = {'braise': ('#1f1a1c', '#4a3c3a', '#8d7566', '#5e1a10', '#ff8f3a', '#ff6a1e', '#ffe08a', '#ff8a3a', .75),
           'givre':  ('#25344a', '#58779a', '#b9d3de', '#4f93bc', '#eefaff', '#7fd0f2', '#f2fdff', '#d5eef6', .70),
           'marais': ('#1d2419', '#465238', '#8c9468', '#3a5a2a', '#c6e07a', '#9fd84a', '#f0ffb0', '#a8c878', .60)}
def couleurs(T, te):
    r0, r1, r2, k0, k1, lu, lv, ve, av = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32); rc = T.roc
    c = mel(hexa(r1) * un, hexa(r0), doux(.15, -.5, q + T.strate * .5) * .6 + T.fis * .6 + (T.rnd - .5) * .4); c = mel(c, hexa(r2), doux(.55, 1., T.N[:, 2] * .5 + T.N[:, 0] * .15 + .35 + q * .3) * .45); c = mel(c, hexa(r2) * 1.05, doux(.84, .95, T.bord) * doux(-.45, .3, q + bruit(P, 22, 3) * .5) * .75)
    if te == 'givre': c = mel(c, hexa('#f4fbff'), doux(.35, .75, T.N[:, 2] + q * .6) * .85)
    if te == 'marais': c = mel(c, hexa('#6f8a30'), doux(.25, .7, T.N[:, 2] + q * .8) * .85)
    d = CC - P; dc = np.linalg.norm(d, axis=1); fa = np.clip((T.N * d).sum(1) / dc, 0, 1) * doux(.62, .16, dc) * rc; lz = T.lave * rc * (te != 'givre' or 1) * np.where(z == ECLAT, .4, 1); c = mel(c, hexa(r0) * .5, doux(.0, .35, T.lave) * rc * .6); c = finir(T, c, T.h, .016, 1.0)
    li = np.clip(lz * 1.1 * (.55 + .45 * doux(1.1, .2, dc)), 0, 1); c = mel(c, mel(hexa(lu) * un, hexa(lv), doux(.6, 1, li)), li); emi = mel(hexa(lu) * un, hexa(lv), doux(.65, 1., li)) * (li * .75)[:, None] + hexa(lu) * (fa * .42)[:, None]
    k = z == CRISTAL; ck = mel(mel(hexa(r1) * un, hexa(k0), doux(.0, .35, T.t)), hexa(k1), doux(.35, 1, T.t + q * .15) * .9); ck = ck * (.82 + .30 * doux(.2, .9, T.ecl))[:, None]; c = liste(k, ck, c); emi = emi + np.where(k[:, None], hexa(k1) * (.32 * doux(.45, 1., T.t))[:, None], 0)
    o = z == COEUR; b = np.abs(bruit(P, 11, 5)); cc = mel(mel(hexa(lv) * un, hexa(lu), doux(.05, .4, b)), hexa(k0), doux(.45, .8, b)); c = liste(o, cc, c); emi = emi + np.where(o[:, None], cc * .95, 0); e = z == OEIL; oe = mel(hexa(lv), hexa(lu), .30); c = liste(e, oe, c); emi = emi + np.where(e[:, None], oe * .60, 0)
    v = z == VENT; y = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); s_ = bruit(np.stack([T.t * 5, y * 5.5 + T.t * 1.5, T.rnd * 30], 1).astype(f32), 1, 4) * .6 + bruit(np.stack([T.t * 13, y * 13 + T.t * 3, T.rnd * 30], 1).astype(f32), 1, 5) * .4; bo = np.sin(math.pi * np.clip(y, 0, 1)) * doux(0, .14, T.t) * doux(1, .80, T.t); al = np.clip(doux(-.25, .55, s_) * bo * av * 1.25, 0, 1)
    cv = mel(hexa(ve) * un, hexa(lv), doux(.1, .7, s_) * .6); fo = 1. if te == 'braise' else .35; c = liste(v, cv, c); emi = emi + np.where(v[:, None], cv * cv * .55 * fo, 0)
    f = z == FLAMME; g = 1 - np.abs(T.bord); af = np.clip(doux(1.0, .25, T.t + (1 - g) * .45 + q * .2) * doux(.0, .5, g + .25), 0, 1) * .92; cf = mel(hexa(lv) * un, hexa(lu), doux(.05, .6, T.t + (1 - g) * .3)); c = liste(f, cf, c); emi = emi + np.where(f[:, None], cf * .60, 0)
    return dict(col=c, emi=emi.astype(f32), rug=np.where(k, .35, np.where(o | f | v, .6, .82 + .1 * q)).astype(f32), alpha=np.where(v, al, np.where(f, af, 1.)).astype(f32))

def clips(B):
    def fond(p, t, dur, amp=1, tours=1, br=(0, 0, 0)):      # vie permanente : tourbillon, orbite, cœur qui bat, flamme ; tours entiers = clip bouclable
        k = t / dur; p.r('Vent1', 0, 0, -120 * round(3 * tours) * k).r('Vent2', 0, 0, -120 * round(2 * tours + 1) * k).r('Orbite', 0, 0, 360 * tours * k if tours == int(tours) else 120 * k); g = 1 + .05 * S(k, 0, max(1, round(dur * 1.2))); p.s('Coeur', g, g, g); f = 1 + .10 * S(k, .2, max(1, round(dur * 2.4))); p.s('Flamme', 1, 1, f); p.r('Flamme', 5 * S(k, 0, max(1, round(dur * 1.6))), 5 * S(k, .3, max(1, round(dur * 1.3))))
    def bras(p, c, av=0, ec=0, cou=0, d=(0, 0, 0), tor=0, tm=0): s_ = 1 if c == 'L' else -1; p.r('Epaule.' + c, -av, -ec * s_, tor * s_).r('Avant.' + c, -cou).l('Main.' + c, d[0] * s_, d[1], d[2]).r('Main.' + c, -tm)
    def corps(p, z=0, x=0, tor=0, inc=0, ty=0, y=0): p.l('Corps', 0, ty, z).r('Corps', x, inc, tor).r('Tete', y - x * .5, -inc * .4, -tor * .3); p.l('Vent2', 0, ty * .5, z * .6).r('Vent2', x * .4, inc * .4)
    def repos(p, t, k): fond(p, t, 3.0); corps(p, .035 * S(k), 2 * S(k, .2), 3 * S(k, .1), 0, 0, 2 * S(k, .3)); p.r('Machoire', 3 + 3 * S(k, .1)); [bras(p, c, 4 * S(k, d), 3 + 3 * S(k, d - .05), 8 + 5 * S(k, d - .1), (0, 0, .03 * S(k, d - .12))) for c, d in (('L', 0), ('R', .12))]
    B.clips['repos'] = (3.0, repos)
    def marche(p, t, k): fond(p, t, 1.2); corps(p, .035 * S(k, 0, 2), 11, 6 * S(k), 4 * S(k, .1), 0, 4); p.r('Machoire', 4); bras(p, 'L', -10 + 16 * S(k), 6, 18, (0, .03, .02 * S(k, -.1))); bras(p, 'R', -10 - 16 * S(k), 6, 18, (0, .03, -.02 * S(k, -.1))); p.r('Flamme', 14)
    B.clips['marche'] = (1.2, marche)
    def course(p, t, k): fond(p, t, .8, 1, 1); corps(p, .04 * S(k, 0, 2) - .05, 27, 5 * S(k), 4 * S(k, .1), -.06, 10); p.r('Machoire', 9); [bras(p, c, -46 + 7 * S(k, d), 14, 24, (0, .08, 0)) for c, d in (('L', 0), ('R', .4))]; p.r('Flamme', 34); p.r('Vent1', -16)
    B.clips['course'] = (.8, course)
    def poing(p, t, k):           # le poing droit se détache et part comme un boulet
        fond(p, t, 1.0); e = C(t, (0, 0), (.34, -1), (.46, 1, 'a'), (.62, .85), (1., 0)); r, a = max(-e, 0), max(e, 0); corps(p, -.03 * r, -9 * r + 15 * a, -30 * r + 32 * a, 0, .08 * r - .16 * a); bras(p, 'R', C(t, (0, 0), (.34, 48), (.46, 78, 'a'), (.62, 74), (1., 0)), 10 * r, C(t, (0, 8), (.34, 62), (.46, 6, 'a'), (1., 8)), (0, C(t, (0, 0), (.34, .06), (.48, -.62, 'a'), (.60, -.60), (.88, 0)), C(t, (0, 0), (.34, 0), (.48, -.05, 'a'), (.88, 0)))); bras(p, 'L', 20 * r - 20 * a, 14, 24); p.r('Machoire', 4 + 14 * a)
    B.clips['attaque1'] = (1.0, poing)
    def etau(p, t, k):            # les deux poings s'écartent puis claquent devant
        fond(p, t, 1.15); e = C(t, (0, 0), (.42, -1), (.54, 1, 'a'), (.72, .85), (1.15, 0)); r, a = max(-e, 0), max(e, 0); corps(p, .04 * r - .04 * a, -12 * r + 16 * a, 0, 0, .06 * r - .12 * a); p.r('Machoire', 4 + 16 * a)
        for c in 'LR': bras(p, c, 58 * r + 72 * a, 58 * r - 10 * a, 16, (.16 * r - .36 * a, .05 * r - .26 * a, 0))
    B.clips['attaque2'] = (1.15, etau)
    def seisme(p, t, k):          # s'élève, ramasse tout, s'écrase
        fond(p, t, 1.4); z = C(t, (0, 0), (.52, .34, 'v'), (.60, .35), (.74, -.42, 'a'), (.95, -.38), (1.4, 0)); e = C(t, (0, 0), (.54, -1), (.74, 1, 'a'), (.95, .9), (1.4, 0)); r, a = max(-e, 0), max(e, 0); corps(p, z, -14 * r + 34 * a, 0, 0, 0, -8 * a); p.r('Machoire', 4 + 18 * abs(e)); g = 1 + .35 * a; p.s('Vent1', g, g, 1 - .35 * a); p.s('Vent2', 1, 1, 1 + z * .5)
        for c in 'LR': bras(p, c, 156 * r + 58 * a, 14 * r, 26 * r + 4 * a, (0, -.10 * a, -.16 * a + .08 * r))
        o = 1 + .4 * a - .25 * r; p.s('Orbite', o, o, 1)
    B.clips['frappe_sol'] = (1.4, seisme)
    def lance(p, t, k):           # concentre l'énergie entre les mains puis la projette
        fond(p, t, 1.2); e = C(t, (0, 0), (.50, -1), (.62, 1, 'a'), (.80, .9), (1.2, 0)); r, a = max(-e, 0), max(e, 0); v = math.sin(t * 40) * r; corps(p, .05 * r, -10 * r + 16 * a, 0, 0, .08 * r - .12 * a); g = 1 + .28 * r + .02 * v - .18 * a; p.s('Coeur', g, g, g); p.r('Machoire', 3 + 10 * a)
        for c in 'LR': bras(p, c, C(t, (0, 0), (.50, 52), (.62, 84, 'a'), (.80, 78), (1.2, 0)), 4, C(t, (0, 8), (.50, 60), (.62, 8, 'a'), (1.2, 8)), (-.20 * r + .006 * v, .02 * r - .22 * a, 0), 0, 20 * r - 50 * a)
        o = 1 - .35 * r + .25 * a; p.s('Orbite', o, o, 1)
    B.clips['lance_sort'] = (1.2, lance)
    def incante(p, t, k):         # bras ouverts, éclats qui accélèrent, cœur qui enfle
        fond(p, t, 1.8, 1, 2); e = C(t, (0, 0), (.5, 1, 'v'), (1.35, 1), (1.8, 0)); v = math.sin(t * 30) * e; corps(p, .16 * e, -10 * e, 0, 0, 0, -8 * e); g = 1 + .22 * e + .03 * v; p.s('Coeur', g, g, g); p.r('Machoire', 3 + 12 * e); o = 1 + .30 * e; p.s('Orbite', o, o, 1 + .15 * e); [bras(p, c, 40 * e + 4 * math.sin(t * 6 + d) * e, 66 * e, 34 * e, (.06 * e, 0, .10 * e + .02 * math.sin(t * 8 + d) * e), 0, 20 * e) for c, d in (('L', 0), ('R', 1))]; p.s('Vent1', 1 + .15 * e, 1 + .15 * e, 1)
    B.clips['incante'] = (1.8, incante)
    def rugit(p, t, k): fond(p, t, 1.5, 1, 1); e = C(t, (0, 0), (.30, -.7), (.48, 1, 'v'), (1.1, 1), (1.5, 0)); a, r = max(e, 0), max(-e, 0); v = math.sin(t * 44) * a; corps(p, -.08 * r + .06 * a, 16 * r - 14 * a, 1.2 * v, 0, 0, -10 * a + v); p.r('Machoire', 30 * a + v); p.s('Flamme', 1 + .4 * a, 1 + .4 * a, 1 + .5 * a); [bras(p, c, 26 * r - 10 * a, 44 * a, 40 * r + 30 * a, (-.12 * r + .05 * a, 0, 0)) for c in 'LR']; o = 1 - .3 * r + .35 * a; p.s('Orbite', o, o, 1)
    B.clips['rugit'] = (1.5, rugit)
    def touche(p, t, k): fond(p, t, .5); e = C(t, (0, 0), (.07, 1, 'v'), (.5, 0)); corps(p, .03 * e, -15 * e, 10 * e, 5 * e, .13 * e, -8 * e); p.r('Machoire', 18 * e); [bras(p, c, -16 * e, 18 * e, 14 * e, (.10 * e, .06 * e, .05 * e)) for c in 'LR']; o = 1 + .22 * e; p.s('Orbite', o, o, o)
    B.clips['touche'] = (.5, touche)
    def mort(p, t, k):            # le cœur s'emballe puis s'éteint, les blocs tombent un à un
        fond(p, t, 1.7); g = C(t, (0, 1), (.42, 1.45, 'v'), (.60, .06, 'a')); p.s('Coeur', g, g, g); s_ = C(t, (0, 1), (.42, 1.25), (.78, .02, 'a')); p.s('Vent1', s_, s_, s_).s('Vent2', s_, s_, s_).s('Flamme', s_, s_, s_); v = math.sin(t * 45) * doux(.1, .4, t) * doux(.62, .5, t)
        def chute(t0, sol, reb=.05): return C(t, (0, 0), (t0, .10 if t0 > .5 else 0), (t0 + .36, sol, 'a'), (t0 + .46, sol + reb, 'v'), (t0 + .56, sol, 'a'))
        z = chute(.58, -.82); p.l('Corps', 0, .02, z).r('Corps', 3 * v + C(t, (0, 0), (.58, -8), (1.0, 24, 'a'), (1.2, 20)), 2 * v + C(t, (0, 0), (.6, 0), (1.05, 9)), 0); p.l('Tete', 0, C(t, (0, 0), (.6, 0), (1.2, -.42)), C(t, (0, 0), (.62, .05), (1.02, -.62, 'a'), (1.12, -.56, 'v'), (1.22, -.62, 'a'))).r('Tete', C(t, (0, 0), (.62, -14), (1.05, 44), (1.3, 38)), C(t, (0, 0), (.62, 0), (1.3, 34))); p.r('Machoire', 22)
        for c, t0, d in (('L', .50, 0), ('R', .56, .06)): s2 = 1 if c == 'L' else -1; f = doux(t0, t0 + .4, t); p.l('Epaule.' + c, .16 * f * s2, d, -.42 * f).r('Epaule.' + c, -20 * f, 36 * f * s2).l('Avant.' + c, .12 * f * s2, -.10 * f, .22 * f).r('Avant.' + c, -64 * f).l('Main.' + c, .06 * s2 * f, -.12 * f, .04 * f)
        o = C(t, (0, 1), (.42, 1.2), (1.2, 1.05)); p.s('Orbite', o, o, max(.02, 1 - .97 * doux(.55, 1.0, t))); p.l('Orbite', 0, 0, chute(.55, -1.12, .03))
    B.clips['mort'] = (1.7, mort)
    def etourdi(p, t, k): fond(p, t, 1.6); corps(p, -.10 + .03 * S(k, 0, 2), 12, 8 * S(k), 8 * S(k, .25), 0, 10); p.r('Machoire', 14); [bras(p, c, -6 + 5 * S(k, d), 0, 2, (0, 0, -.06 + .03 * S(k, d))) for c, d in (('L', 0), ('R', .3))]
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):        # le tourbillon naît, les blocs jaillissent du sol et s'assemblent
        fond(p, t, 1.5, 1, 2); s_ = C(t, (0, .05), (.55, 1.35, 'v'), (1.1, 1)); p.s('Vent1', s_, s_, C(t, (0, .05), (.5, 1))).s('Vent2', s_, s_, C(t, (0, .05), (.6, 1))); g = C(t, (0, .02), (.6, .1), (.95, 1.35, 'v'), (1.2, 1)); p.s('Coeur', g, g, g); f = C(t, (0, .02), (.9, .05), (1.15, 1.3, 'v'), (1.5, 1)); p.s('Flamme', f, f, f)
        mo = lambda a: C(t, (0, -1), (a, -1), (a + .40, .10, 'v'), (a + .60, 0)); p.l('Corps', 0, 0, 1.75 * min(mo(.15), .06)); p.r('Corps', 0, 0, 120 * min(mo(.15), 0)); p.l('Tete', 0, 0, .9 * mo(.42)); p.r('Tete', 0, 0, -160 * min(mo(.42), 0)); [(p.l('Epaule.' + c, 0, 0, .8 * mo(a)), p.r('Epaule.' + c, 0, 0, 90 * min(mo(a), 0)), p.l('Main.' + c, 0, 0, .4 * mo(a + .1))) for c, a in (('L', .30), ('R', .36))]; o = C(t, (0, 1.8), (1.1, .9), (1.5, 1)); p.s('Orbite', o, o, 1).l('Orbite', 0, 0, C(t, (0, -1.9), (.7, .1, 'v'), (1.2, 0)))
    B.clips['apparait'] = (1.5, apparait)

FICHE = dict(alias={'sprint': 'course', 'attaque3': 'frappe_sol', 'lourde': 'frappe_sol', 'saut_attaque': 'frappe_sol', 'balayage': 'attaque2', 'cri': 'rugit', 'souffle': 'lance_sort', 'jette': 'attaque1', 'invoque': 'incante', 'canalise': 'incante', 'charge': 'course', 'dash': 'course', 'morsure': 'attaque2'}, height=2.0, allures={'marche': 1.6, 'course': 4.5}, emissif=2.2, voile='membrane', ao=.28, angle=22, sol=False)
