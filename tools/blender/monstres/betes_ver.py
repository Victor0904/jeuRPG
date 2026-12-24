# Ver des sables : colonne d'anneaux cuirassés qui jaillit du sol, gueule à quatre mâchoires et couronnes de dents.
from betes import *
ANN, MACH, GUEULE, DENT, EPINE, SABLE, CROC, CAIL = range(1, 9)
AXE = [(0, .42, -1.10), (0, .46, -.45), (0, .40, .22), (0, .22, .82), (0, .04, 1.32), (0, -.08, 1.72), (0, -.26, 2.00)]
FIN = np.array([0, -.52, 2.14]); N_M = 4

def construire(B):
    B.os('Racine', (0, .42, 0), (0, .42, .3)); q = B.chaine('V', AXE, 'Racine'); B.os('Tete', AXE[-1], FIN, q[-1])
    B.annele(AXE + [tuple(np.array(AXE[-1]) + (FIN - AXE[-1]) * .55)], [.30, .36, .43, .42, .385, .35, .335, .325], 15, q + ['Tete'], 24, ANN, .10, .86, flou=.16, haut=(0, 1, .2), dens=1.0)
    ax = norm(FIN - np.array(AXE[-1])); c0 = np.array(AXE[-1]) + (FIN - AXE[-1]) * .40; cote = np.array([1., 0, 0]); hau = np.cross(ax, cote); hau = hau if hau[2] > 0 else -hau
    # mâchoires en pétales : coque dehors, chair et dents dedans
    for i in range(N_M):
        an = math.pi / 4 + i * math.pi / 2; r = cote * math.sin(an) + hau * math.cos(an); tg = cote * math.cos(an) - hau * math.sin(an); base = c0 + r * .27; n = f'M{i+1}'; B.os(n, base, base + ax * .5, 'Tete')
        def petale(u, v, r=r, tg=tg, dedans=0.0):
            w = 2 * v - 1; la = .285 * (1 - u)**.55 * (1 + .25 * u) + .002; bomb = .17 * np.sin(math.pi * (.18 + .72 * u)) - .19 * u**2.2; e = (1 - w * w)
            return c0 + r * .20 + ax * (u * .62 - .06)[..., None] + tg * (w * la)[..., None] + r * (bomb - .10 * w * w * (1 - u) + e * .035 - dedans * e)[..., None]
        B.grille(lambda u, v: petale(u, v), 11, 9, n, zone=MACH, dens=1.1); B.grille(lambda u, v: petale(u, 1 - v, dedans=.075), 9, 9, n, zone=GUEULE, dens=.9)
        B.griffe(petale(np.array(.93), np.array(.5)), petale(np.array(.93), np.array(.5)) + ax * .20 - r * .13, r * .035, .048, n, 7, 6, zone=CROC)
        for u in (.30, .47, .64, .80):
            for v, s_ in ((.06, 1), (.94, -1)): p = petale(np.array(u), np.array(v)); B.griffe(p + r * .01, p - r * (.115 - .04 * u) + ax * .04 + tg * s_ * .012, ax * .012, .024, n, 5, 4, zone=DENT)
        for u, v in ((.28, .32), (.28, .68), (.46, .5), (.62, .34), (.62, .66)): p = petale(np.array(u), np.array(v), dedans=.07); B.griffe(p, p - r * .085 + ax * .035, ax * .01, .017, n, 5, 3, zone=DENT)
        for u, h in ((.18, .13), (.42, .11), (.66, .08)): p = petale(np.array(u), np.array(.5)); B.griffe(p - r * .02, p + r * h - ax * h * .6, r * .01, .034 - .012 * u, n, 6, 4, zone=EPINE)
    # gosier et couronne de dents internes
    B.loft([c0 + ax * .16, c0 + ax * .02, c0 - ax * .12, c0 - ax * .22], [.26, .22, .15, .05], 'Tete', 18, 7, zone=GUEULE, haut=hau)
    for i in range(16):
        an = i * math.pi / 8; r = cote * math.sin(an) + hau * math.cos(an)
        for d, ra, L in ((.13, .245, .10), (.01, .205, .085)): p = c0 + ax * d + r * ra; B.griffe(p, p - r * L + ax * .04, ax * .01, .019, 'Tete', 5, 3, zone=DENT)
    # crêtes dorsales et barbillons latéraux
    C_, _ = catmull(AXE, 60)
    for i in range(18, 58, 5):
        t = norm(C_[i + 1] - C_[i - 1]); d = np.array([0, t[2], -t[1]]); d = d if d[1] > 0 else -d; ra = np.interp(i, [0, 20, 40, 60], [.36, .43, .385, .335]); o = q[min(5, max(0, int(i / 60 * 6 - .15)))]
        L = .20 + .08 * math.sin(i); B.griffe(C_[i] + d * ra * .92, C_[i] + d * (ra + L) - t * L * .55, d * .015, (.055, .080), o, 7, 5, zone=EPINE, haut=t); s_ = np.array([.62, 0, 0]) + d * .55
        s_ = norm(s_); B.griffe(C_[i] + s_ * ra * .94, C_[i] + s_ * (ra + L * .55) - t * L * .35, s_ * .01, .042, o, 6, 4, zone=EPINE, mir=True)
    # bourrelet de sable et mottes au pied
    rng = np.random.default_rng(3); B.os('Sable', (0, .42, -.02), (0, .42, .12), 'Racine')
    B.loft([(0, .42, -.10), (0, .42, .02), (0, .42, .15), (0, .42, .19), (0, .42, .10)], [1.02, .92, .66, .52, .40], 'Sable', 26, 11, zone=SABLE, haut=(0, 1, 0), sec=lambda a, t: 1 + .09 * np.sin(a * 5 + 1) + .06 * np.sin(a * 9) + .04 * np.sin(a * 14 + 2), dens=.7)
    for i in range(12): a, r, s_ = rng.uniform(0, 6.28), rng.uniform(.62, .98), rng.uniform(.05, .12); B.boule((math.sin(a) * r, .42 + math.cos(a) * r, .10 * (1.15 - r) / .4 + .01), (s_, s_ * .8, s_ * .7), 'Sable', 6, 4, zone=CAIL, R=rot((0, 0, 1), i * 50), sec=lambda a, t, i=i: 1 + .22 * np.sin(a * 2 + i))
    B.attache.update(tete='Tete', torse='V4', bouche='Tete', dos='V4', sol='Racine', main_d='M2', main_g='M1')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 5, 4, 3); a = (z == ANN) | (z == MACH); d1, d2, T.cel = cellules(P, 13, 2); T.ecart = doux(.13, .0, d2 - d1); d3, d4, T.cel2 = cellules(P, 34, 4); T.ride = np.abs(bruit(P, (3.2, 3.2, 26), 7))
    dos = P[:, 1] * .8 + .2; T.dos = np.where(z == ANN, doux(-.5, .25, T.ca + .15 * T.q), 1.) ; h = np.where(a, (-.013 * T.ecart + .010 * (T.cel - .5) + .004 * T.q) * T.dos + .010 * T.bord * (z == ANN) + (1 - T.dos) * -.0035 * doux(.12, .0, T.ride), 0)
    h += np.where(z == GUEULE, .010 * np.abs(np.sin(T.t * 22 + T.q * 2)) + .004 * T.q, 0) + np.where(z == SABLE, .014 * T.q + .004 * np.sin(np.hypot(P[:, 0], P[:, 1] - .42) * 70 + T.q * 6), 0) + np.where(z == EPINE, .004 * np.sin(T.t * 30 + T.q * 3), 0) + (z == CAIL) * .01 * T.q
    return h.astype(f32)

#               sombre     moyen      clair      ventre     liseré     gueule     gueule fond  sable clair, sable sombre
TEINTES = {'sable':  ('#3d2419', '#8d5a34', '#cf9a5c', '#d9b483', '#ecd0a0', '#b5483f', '#3a0d14', '#c99a5e', '#8a6038'),
           'cendre': ('#17151a', '#3c3a40', '#77706c', '#8a7d74', '#b5a898', '#d0531f', '#3a0b08', '#55504c', '#2a2726'),
           'vase':   ('#1a2420', '#435544', '#8a9468', '#a9a880', '#cfcf9c', '#8d3a56', '#2a0a1c', '#5c5a44', '#2f3428')}
def couleurs(T, te):
    som, moy, cla, ven, lis, gu, gf, sc, ss = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32); braise = te == 'cendre'
    c = mel(hexa(som) * un, hexa(moy), .55 + (T.cel - .5) * .7 + q * .4); c = mel(c, hexa(cla), doux(.3, 1., T.N[:, 2] * .5 + T.N[:, 1] * .3 + .25 + q * .3) * .55); c = c * (1 - .6 * T.ecart)[:, None]; vb = mel(hexa(ven) * un, hexa(moy), doux(.12, .0, T.ride) * .30 + .12 + q * .3); a = z == ANN
    c = np.where(a[:, None], mel(vb, c, T.dos), c); c = np.where(a[:, None], mel(c, hexa(som), doux(.35, .6, T.bord) * doux(.99, .8, T.bord) * .6), c); c = mel(c, hexa(lis), a * doux(.80, 1.0, T.bord) * (.45 + .45 * T.dos)); pied = a * doux(.55, .05, P[:, 2]); c = mel(c, hexa(sc), pied * (.45 + q * .5))
    m = z == MACH; c = np.where(m[:, None], mel(mel(c, hexa(som), doux(.1, .7, T.t) * .45), hexa(lis), doux(.80, 1.0, T.bord) * .75), c)
    g = z == GUEULE; pr = doux(.10, -.16, (P - (np.array(AXE[-1]) + (FIN - AXE[-1]) * .40)) @ norm(FIN - np.array(AXE[-1]))); gc = mel(hexa(gu) * un, hexa(gf), pr + doux(.35, .0, np.abs(np.sin(T.t * 22 + q * 2))) * .35); gc = mel(gc, hexa('#e89a86'), doux(.75, 1, np.abs(np.sin(T.t * 22 + q * 2))) * .30 * (1 - pr)); c = liste(g, gc, c)
    c = liste((z == DENT) | (z == CROC), mel(mel(hexa('#7d5a38') * un, hexa('#e8d8b0'), doux(.02, .45, T.t)), hexa('#fff6de'), doux(.7, 1, T.t) * .6), c); c = liste(z == EPINE, mel(mel(hexa(som) * un, hexa(moy), .4 + q * .3), hexa(lis), doux(.45, 1, T.t) * .85), c)
    s = z == SABLE; c = liste(s, mel(hexa(ss) * un, hexa(sc), .55 + q * .7 + .2 * np.sin(np.hypot(P[:, 0], P[:, 1] - .42) * 70 + q * 6)), c); c = liste(z == CAIL, mel(hexa(ss) * un, hexa(cla), .3 + q * .6 + T.N[:, 2] * .3), c); c = finir(T, c, T.h, .022, 1.0)
    emi = np.zeros((n, 3), f32) + np.where(g[:, None], hexa(gu) * hexa(gu) * (.12 * pr)[:, None], 0)
    if braise: f = T.ecart * doux(.0, .3, q) * (a | m) * T.dos; c = mel(c, hexa('#ff8a34'), f * .9); emi = emi + hexa('#ff5a1c') * (f * .8)[:, None] + np.where(g[:, None], hexa('#ff5a1c') * (pr * .7)[:, None], 0)
    return dict(col=c, emi=emi.astype(f32), rug=np.where(g, .34, np.where((z == DENT) | (z == CROC), .42, np.where(s, .98, .70 + .15 * q))).astype(f32))

def clips(B):
    Vn = [f'V{i}' for i in range(1, 7)]
    def corps(p, flex, tete=0, lat=0, tor=0, bas=0):      # flexion répartie, du sol à la tête
        for i, n in enumerate(Vn): g = (0, .25, .7, 1., 1.1, 1.0)[i]; p.r(n, flex * g + bas * (1, .8, .3, 0, 0, 0)[i], lat * g, tor * g)
        p.r('Tete', tete, lat * .6)
    def gueule(p, a, tr=0): 
        ax = Vector(FIN - np.array(AXE[-1])).normalized()
        for i in range(N_M): an = math.pi / 4 + i * math.pi / 2; co = Vector((1, 0, 0)); h = ax.cross(co); h = h if h.z > 0 else -h; r = co * math.sin(an) + h * math.cos(an); t = ax.cross(r); p.q[f'M{i+1}'] = Quaternion(t, math.radians(a + tr * math.sin(i * 2.1)))
    def onde(p, k, a, n=1, d=.13): [p.r(m, 0, a * S(k, -d * i, n), 0) for i, m in enumerate(Vn)]
    def repos(p, t, k): corps(p, 2 * S(k), 3 * S(k, .15), 2.5 * S(k, .1)); onde(p, k, 1.6); gueule(p, 5 + 5 * max(0, S(k, .2, 2)))
    B.clips['repos'] = (3.4, repos)
    def marche(p, t, k): corps(p, 5 + 2 * S(k, 0, 2), -8, 0); onde(p, k, 6); p.l('V1', 0, 0, -.12 + .05 * S(k, 0, 2)); gueule(p, 7); p.s('Sable', 1 + .05 * S(k, .1, 2), 1 + .05 * S(k, .1, 2), 1.15 + .2 * S(k, 0, 2))
    B.clips['marche'] = (1.2, marche)
    def course(p, t, k): corps(p, 13 + 3 * S(k, 0, 2), -26 + 4 * S(k, .2, 2), 0); onde(p, k, 9); p.l('V1', 0, 0, -.42 + .08 * S(k, 0, 2)); gueule(p, 10 + 4 * S(k, .1, 2)); p.s('Sable', 1.10 + .07 * S(k, .1, 2), 1.18, 1.5 + .3 * S(k, 0, 2))
    B.clips['course'] = (.72, course)
    def morsure(p, t, k):         # se dresse en arrière, s'abat gueule grande ouverte, referme
        f = C(t, (0, 0), (.42, -11), (.56, 24, 'a'), (.72, 21), (1.15, 0)); corps(p, f, C(t, (0, 0), (.42, -24), (.56, 10, 'a'), (.8, 4), (1.15, 0)), 0); p.l('V1', 0, C(t, (0, 0), (.42, .06), (.56, -.10, 'a'), (1.15, 0)), C(t, (0, 0), (.42, .10), (.56, -.10, 'a'), (1.15, 0))); gueule(p, C(t, (0, 5), (.36, 40), (.52, 48), (.59, -4, 'a'), (.75, 0), (1.15, 5)), 2)
    B.clips['attaque1'] = (1.15, morsure)
    def fauche(p, t, k):          # grand balayage latéral de tout le corps
        l = C(t, (0, 0), (.44, 14), (.62, -17, 'a'), (.80, -14), (1.25, 0)); corps(p, C(t, (0, 0), (.44, -3), (.58, 13, 'a'), (.8, 10), (1.25, 0)), C(t, (0, 0), (.44, -10), (.6, 8, 'a'), (1.25, 0)), l, C(t, (0, 0), (.44, 9), (.62, -13, 'a'), (1.25, 0))); gueule(p, C(t, (0, 5), (.44, 26), (.7, 14), (1.25, 5)))
    B.clips['balayage'] = (1.25, fauche)
    def plonge(p, t, k):          # rentre sous terre et resurgit à la verticale
        z = C(t, (0, 0), (.16, .16, 'v'), (.52, -3.0, 'a'), (.72, -3.0), (.92, .22, 'v'), (1.12, -.06), (1.35, 0)); p.l('V1', 0, 0, z); corps(p, C(t, (0, 0), (.16, 7), (.5, 5), (.74, -11), (.96, -10), (1.35, 0)), C(t, (0, 0), (.16, 20), (.74, -24), (1., -18), (1.35, 0))); gueule(p, C(t, (0, 5), (.5, 0), (.74, 8), (.90, 50, 'v'), (1.05, 40), (1.18, -3, 'a'), (1.35, 5))); g = C(t, (0, 1), (.5, .75), (.72, .8), (.90, 1.35, 'v'), (1.35, 1)); p.s('Sable', g, g, C(t, (0, 1), (.5, .5), (.74, .7), (.9, 1.9, 'v'), (1.35, 1)))
    B.clips['saut_attaque'] = (1.35, plonge)
    def souffle(p, t, k):         # gorge qui gonfle puis jet de sable
        e = C(t, (0, 0), (.50, 1), (.62, -1, 'a'), (1.10, -.85), (1.45, 0)); r, a = max(e, 0), max(-e, 0); v = math.sin(t * 45) * a; corps(p, -9 * r + 10 * a, -26 * r + 4 * a + v, 0); g = 1 + .20 * r - .04 * a; p.s('V6', g, 1, 1).s('V5', 1 + .12 * r, 1, 1); gueule(p, C(t, (0, 5), (.45, -4), (.62, 50, 'a'), (1.1, 44), (1.45, 5)) + 2 * v)
    B.clips['souffle'] = (1.45, souffle)
    def rugit(p, t, k): e = C(t, (0, 0), (.32, -.5), (.55, 1, 'v'), (1.35, 1), (1.7, 0)); v = math.sin(t * 42) * max(e, 0); corps(p, -8 * e, -16 * e + v, 1.2 * v, 0); p.l('V1', 0, 0, .14 * e); gueule(p, C(t, (0, 5), (.32, 0), (.55, 52, 'v'), (1.35, 46), (1.7, 5)) + 3 * v, 3)
    B.clips['rugit'] = (1.7, rugit)
    def touche(p, t, k): e = C(t, (0, 0), (.08, 1, 'v'), (.55, 0)); corps(p, -8 * e, -12 * e, 5 * e, 4 * e); gueule(p, 5 + 22 * e, 5 * e)
    B.clips['touche'] = (.55, touche)
    def mort(p, t, k):            # se cabre, tournoie, s'abat de tout son long
        f = C(t, (0, 0), (.36, -9, 'v'), (.95, 14, 'a'), (1.6, 14)); b = C(t, (0, 0), (.36, -4), (.95, 23, 'a'), (1.04, 20, 'v'), (1.14, 23, 'a')); corps(p, 0, C(t, (0, 0), (.36, -28), (.95, 4, 'a'), (1.05, -8, 'v'), (1.2, 2)), C(t, (0, 0), (.36, 5), (.95, 3)), C(t, (0, 0), (.5, 8), (.95, 5)))
        for n, g in zip(Vn, (0, .5, 1.4, 1.15, .35, .0)): p.r(n, b * g + (f * .15 if n in 'V4V5V6' else 0))
        p.l('V1', 0, 0, C(t, (0, 0), (.36, .12), (.95, -.10, 'a'), (1.6, -.12))); gueule(p, C(t, (0, 5), (.36, 46), (.95, 30), (1.06, 38, 'v'), (1.6, 20)), 6)
    B.clips['mort'] = (1.6, mort)
    def etourdi(p, t, k): corps(p, 9 + 2 * S(k, 0, 2), 20 + 6 * S(k, .2), 7 * S(k), 4 * S(k, .25)); gueule(p, 14 + 4 * S(k, 0, 2), 4)
    B.clips['etourdi'] = (1.8, etourdi)
    def apparait(p, t, k):        # la terre gonfle, le ver jaillit et retombe en place
        z = C(t, (0, -3.2), (.40, -3.0), (.72, .28, 'v'), (.98, -.08), (1.3, 0)); p.l('V1', 0, 0, z); corps(p, C(t, (0, -10), (.5, -10), (.76, -8), (1.02, 5), (1.4, 0)), C(t, (0, -24), (.7, -20), (1.02, 6), (1.4, 0))); gueule(p, C(t, (0, 0), (.45, 4), (.72, 50, 'v'), (.95, 34), (1.4, 5))); g = C(t, (0, .10), (.38, .95), (.62, 1.45, 'v'), (1.4, 1)); p.s('Sable', g, g, C(t, (0, .05), (.40, 1.9), (.62, 2.2), (1.4, 1)))
    B.clips['apparait'] = (1.4, apparait)

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'attaque2': 'balayage', 'attaque3': 'saut_attaque', 'lourde': 'saut_attaque', 'frappe_sol': 'attaque1', 'queue': 'balayage', 'dash': 'course', 'charge': 'course', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'lance_sort': 'souffle', 'jette': 'souffle'}, height=2.5, allures={'marche': 1.8, 'course': 4.5}, emissif=1.6, ao=.5, double=False)
