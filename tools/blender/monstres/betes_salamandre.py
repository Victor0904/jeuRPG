# Salamandre géante : corps écailleux bas sur pattes, voile dorsale, branchies-flammes, longue queue-fouet.
from betes import *
PEAU, GRIFFE, OEIL, DENT, GUEULE, LANGUE, VOILE_, BRANCHIE, CORNE = range(1, 10)
QU = [(0, .56, .43), (0, .88, .37), (0, 1.20, .28), (0, 1.52, .20), (0, 1.84, .15), (0, 2.12, .13), (0, 2.38, .13)]

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .3)); B.os('Bassin', (0, .56, .44), (0, .10, .48), 'Racine'); B.os('Torse', (0, .10, .48), (0, -.40, .48), 'Bassin'); B.os('Cou', (0, -.40, .48), (0, -.62, .52), 'Torse'); B.os('Tete', (0, -.62, .52), (0, -1.15, .50), 'Cou'); B.os('Machoire', (0, -.66, .46), (0, -1.12, .43), 'Tete'); q = B.chaine('Q', QU, 'Bassin'); B.os('Branchie.L', (.17, -.58, .58), (.42, -.36, .74), 'Cou')
    L = B.chaine('Lg', [(0, -.72, .465), (0, -.88, .47), (0, -1.02, .465), (0, -1.12, .46)], 'Machoire'); M = dict(zone=PEAU, mir=True)
    J = {'AV': ((.17, -.34, .45), (.45, -.24, .43), (.55, -.40, .09), (.575, -.58, .03)), 'AR': ((.14, .46, .43), (.43, .30, .45), (.53, .50, .09), (.56, .32, .03))}
    c = [B.loft([(0, .62, .43), (0, .40, .455), (0, .10, .475), (0, -.20, .475), (0, -.44, .475), (0, -.62, .52)], [(.165, .155), (.215, .185), (.265, .215), (.265, .215), (.215, .18), (.165, .14)], ['Bassin', 'Torse', 'Cou'], 22, 20, zone=PEAU, flou=.13),
         B.loft([(0, -.54, .515), (0, -.68, .555), (0, -.84, .555), (0, -1.02, .525), (0, -1.14, .505), (0, -1.20, .495)], [(.155, .13), (.225, .135), (.235, .105), (.185, .075), (.115, .055), (.03, .02)], 'Tete', 22, 15, zone=PEAU, sec=lambda a, t: 1 - .18 * np.exp(-((np.abs(a - math.pi)) / .9)**2) + .07 * np.exp(-((np.minimum(a, 2 * math.pi - a) - .95) / .22)**2) * doux(.15, .4, t)),
         B.boule((.135, -.80, .635), (.070, .085, .060), 'Tete', 12, 8, **M), B.boule((.055, -1.12, .548), (.032, .036, .024), 'Tete', 8, 6, **M),
         B.loft(QU, [(.165, .155), (.125, .135), (.088, .105), (.062, .080), (.040, .056), (.022, .034), (0, 0)], q, 14, 30, zone=PEAU, flou=.10)]
    for n, (h, g, w, p) in J.items():
        B.os(n + 'a.L', h, g, 'Torse' if n == 'AV' else 'Bassin'); B.os(n + 'b.L', g, w, n + 'a.L'); B.os(n + 'c.L', w, p, n + 'b.L'); h, g, w, p = (np.array(x) for x in (h, g, w, p))
        c += [B.loft([h, h + (g - h) * .5 + [0, 0, .01], g], [.120, .108, .080], n + 'a.L', 12, 9, **M), B.boule(g, (.084,) * 3, [n + 'a.L', n + 'b.L'], 10, 7, **M), B.loft([g, g + (w - g) * .4, w], [.080, .078, .055], n + 'b.L', 12, 9, **M), B.boule(w + [0, -.03, -.025], (.078, .090, .042), n + 'c.L', 12, 7, **M)]
        for i, (a, l) in enumerate(((-44, .15), (-12, .19), (16, .19), (50, .15))): a = math.radians(a + 8); d = np.array([math.sin(a), -math.cos(a), 0]); o = w + [0, -.03, -.035]; c.append(B.loft([o + d * .03, o + d * (.05 + l * .5) + [0, 0, .010], o + d * (.05 + l) + [0, 0, -.022]], [.034, .028, .020], n + 'c.L', 8, 7, **M)); B.griffe(o + d * (.035 + l) + [0, 0, -.015], o + d * (.125 + l) + [0, 0, -.052], (0, 0, .018), .017, n + 'c.L', 6, 4, zone=GRIFFE, mir=True)
    B.fusion(c, .0135, 3700, lisse=3, lisse_poids=6)
    # gueule : mâchoire, palais, langue, dents
    B.loft([(0, -.60, .425), (0, -.74, .425), (0, -.92, .425), (0, -1.06, .435), (0, -1.15, .450)], [(.175, .055), (.215, .058), (.190, .046), (.120, .032), (.02, .010)], 'Machoire', 18, 13, zone=PEAU, sec=lambda a, t: np.where(np.cos(a) > 0, .45, 1.))
    B.loft([(0, -.62, .455), (0, -.80, .452), (0, -.98, .452), (0, -1.09, .455)], [(.14, .012), (.175, .012), (.13, .010), (.03, .006)], 'Machoire', 12, 7, zone=GUEULE); B.loft([(0, -.62, .478), (0, -.80, .486), (0, -.98, .478), (0, -1.12, .475)], [(.13, .016), (.18, .016), (.14, .012), (.03, .008)], 'Tete', 12, 7, zone=GUEULE)
    B.loft([(0, -.70, .468), (0, -.85, .474), (0, -1.0, .470), (0, -1.11, .462)], [(.055, .014), (.058, .014), (.042, .011), (0, 0)], L, 8, 9, zone=LANGUE)
    for i in range(8):
        y = -.76 - .046 * i; x = float(np.interp(-y, [.76, .92, 1.06, 1.14], [.196, .185, .135, .07])); h = .040 + .018 * (i % 3 == 1) + .02 * (i == 6); B.griffe((x, y, .497), (x * 1.01, y - .006, .492 - h), (0, 0, 0), .0125, 'Tete', 5, 3, zone=DENT, mir=True)
        if i < 7: B.griffe((x * .93, y - .022, .448), (x * .94, y - .026, .452 + h * .8), (0, 0, 0), .011, 'Machoire', 5, 3, zone=DENT, mir=True)
    B.boule((.152, -.835, .652), (.044, .046, .042), 'Tete', 12, 8, zone=OEIL, mir=True, R=rot((0, 0, 1), 34), dens=2.)
    # voile dorsale dentelée, cornes, branchies plumeuses
    C_, _ = catmull([(0, -.46, .64), (0, -.20, .675), (0, .10, .68), (0, .40, .635), (0, .62, .575)] + [(0, y, z + r) for (_, y, z), r in zip(QU[1:], (.125, .098, .074, .050, .028, .004))], 80); dents = 17
    def voile(u, v): i = u * 79; b = np.stack([np.interp(i, range(80), C_[:, j]) for j in range(3)], -1); w = u * dents % 1; H = (np.interp(u, [0, .06, .22, .42, .65, .88, 1], [.02, .13, .235, .16, .13, .075, .0])) * (.62 + .38 * (1 - w)**1.0) ; return b + np.stack([0 * u, v * H * (.30 + .1 * v), v * H - .02 * (1 - v)], -1)
    B.grille(voile, dents * 4 + 1, 4, ['Cou', 'Torse', 'Bassin'] + q, ep=.014, zone=VOILE_, flou=.10, dens=.9, dens_dos=.9)
    for a, b, r in (((.15, -.62, .635), (.24, -.42, .74), .030), ((.20, -.66, .58), (.32, -.50, .62), .024), ((.10, -.70, .665), (.13, -.60, .74), .018)): B.griffe(a, b, (.0, .0, -.02), r, 'Tete', 7, 5, zone=CORNE, mir=True)
    rng = np.random.default_rng(3)
    for j, (d, l) in enumerate((((.75, .55, .62), .34), ((.95, .45, .22), .36), ((.85, .40, -.22), .28))):
        d = norm(d); o = np.array([.155, -.53, .57 - .055 * j]); cu = np.array([0, .03, .05]); B.griffe(o, o + d * l, cu, .022, 'Branchie.L', 6, 6, zone=BRANCHIE, mir=True); n = norm(np.cross(d, [0, 0, 1]))
        for i in range(9):
            for s_ in (-1, 1): q_ = .16 + .84 * i / 9; e = np.cross(n, d) * s_; b = o + d * l * q_ + cu * 4 * q_ * (1 - q_); B.meche(b, e * .8 + d * .75, n, .13 * (1.08 - .5 * q_), .034, 'Branchie.L', .2, zone=BRANCHIE, seg=2, ep=.25, peau=.5, mir=True)
    B.attache.update(tete='Tete', torse='Torse', bouche='Machoire', dos='Torse', sol='Racine', main_d='AVc.R', main_g='AVc.L')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 5, 4, 3); t = z == PEAU; n = len(P); r = np.hypot(P[:, 0], P[:, 2] - .47); T.ven = t * doux(-.15, -.6, T.N[:, 2]) * doux(.40, .28, np.abs(P[:, 0]))
    D = np.where((np.abs(P[:, 0]) > .30)[:, None], np.array([.35, 0, -1], f32) * np.stack([np.sign(P[:, 0]), np.ones(n), np.ones(n)], 1).astype(f32), np.tile(np.array([0, 1, -.12], f32), (n, 1))).astype(f32); tete = P[:, 1] < -.62
    a = T.tuiles(t & (T.ven < .6) & ~tete, D, .062, .052, .034, 'ecaille', 1, .35, .1); b = T.tuiles(t & (T.ven < .6) & tete, D, .036, .032, .020, 'ecaille', 2, .35, .1); T.u, T.v, T.al = (np.where(b[0] >= 0, b[k], a[k]) for k in (1, 2, 3)); T.ec = (a[0] >= 0) | (b[0] >= 0)
    T.pli = np.abs(np.sin(P[:, 1] * 62 + T.q * 1.6)); d1, d2, T.cel = cellules(P + T.q[:, None] * .07, 6.4, 4); T.lave = t * doux(.062, .0, d2 - d1) * doux(-.10, .30, bruit(P, 2.4, 6) + .25 * (np.abs(P[:, 0]) - .1)) * (1 - T.ven) * doux(-1.0, -.7, P[:, 1]); T.mar = np.maximum(bruit(P, 6.5, 7), bruit(P, 12, 8) * .8)
    e = np.where(tete, .6, 1.) * np.where(P[:, 1] > 1.2, .7, 1.); h = t * (np.where(T.ec, e * (.0058 * T.u + .0030 * np.sqrt(np.clip(1 - T.v**2, 0, 1)) - .0020 * doux(.85, 1, np.abs(T.v))), 0) * (1 - T.ven) + T.ven * (.0050 * doux(.0, .5, T.pli)) - .011 * T.lave + .003 * T.q)
    T.y = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); T.ray = np.abs((T.t * 17 % 1) - .06); h += (z == VOILE_) * (.0055 * doux(.16, .0, T.ray) + .0012 * np.sin(T.t * 340 + T.q * 4)) + ((z == CORNE) | (z == BRANCHIE)) * .0010 * np.sin(T.t * 38 + T.q * 3) + (z == LANGUE) * .002 * T.q; return h.astype(f32)

#             dos sombre, dos moyen, clair,    ventre,    motif,     voile bas, voile haut, lumière,   œil,       force de la lumière
TEINTES = {'braise': ('#1c1416', '#4e2a24', '#96523a', '#d09a6a', '#2a1a1c', '#7a1f14', '#ff9a3a', '#ff6a1e', '#ffd24a', 1.0),
           'marais': ('#15241d', '#365440', '#7f9458', '#cfc58a', '#e0b83a', '#5a2f3e', '#d8a24a', '#c8e05a', '#f0a030', .22),
           'givre':  ('#1a2c40', '#40688a', '#92bccc', '#dce6e0', '#e4f4f8', '#30507e', '#d2f0f6', '#7fd8f4', '#eaf8ff', .55)}
def couleurs(T, te):
    d0, d1, d2, ven, mo, v0, v1, lu, oe, fl = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32); t = z == PEAU
    hz = T.N[:, 2] + q * .4; c = mel(hexa(d1) * un, hexa(d0), doux(.2, .95, hz) * .75); c = mel(c, hexa(d2), doux(.35, -.35, hz) * .65); m = doux(.22, .34, T.mar) * doux(-.45, .1, T.N[:, 2]) * t; c = mel(c, hexa(mo), m * (.85 if te != 'braise' else .55)); c = c * np.where(T.ec, .84 + .30 * T.u + (T.al - .5) * .30, 1)[:, None]; c = mel(c, hexa(ven) * (.80 + .25 * doux(0, .6, T.pli))[:, None], T.ven * .92)
    mu = t * doux(-.92, -1.14, P[:, 1]); c = mel(c, hexa(d2), mu * .35); c = liste(z == GRIFFE, mel(hexa('#1a1414') * un, hexa('#b8a07a'), doux(.3, 1, T.t)), c); c = liste(z == CORNE, mel(hexa(d0) * un, hexa('#cdb48a'), doux(.15, 1, T.t)), c); c = liste(z == DENT, mel(hexa('#a07a4a') * un, hexa('#fbf0d4'), doux(0, .5, T.t)), c); c = liste(z == GUEULE, mel(hexa('#9a3a38') * un, hexa('#3a0f12'), doux(-1.0, -.66, P[:, 1])), c); c = liste(z == LANGUE, mel(hexa('#a83a44') * un, hexa('#e88a80'), T.t * .7), c)
    v = z == VOILE_; y = np.minimum(T.y * 1.02, 1); cv = mel(mel(hexa(d1) * un, hexa(v0), doux(.0, .35, y)), hexa(v1), doux(.45, 1.0, y + q * .15)); cv = cv * (1 - .38 * doux(.16, .0, T.ray) * (y < .97))[:, None]; c = liste(v, cv, c); b = z == BRANCHIE; cb = mel(hexa(v0) * un, hexa(v1), doux(.1, .95, T.t)); c = liste(b, cb, c)
    c = finir(T, c, T.h, .011, 1.0); la = T.lave * min(1, fl * 1.1); c = mel(c, mel(hexa(lu) * un, hexa('#ffe6a0') if te == 'braise' else hexa(lu), doux(.6, 1, la)), la * (.95 if fl > .5 else .0)); emi = hexa(lu) * (la * fl * .8)[:, None] * (1 if fl > .5 else 0) + np.where((v | b)[:, None], c * c * (.45 * fl * np.where(v, doux(.4, 1, y), T.t))[:, None], 0) + np.where((z == GUEULE)[:, None], hexa(lu) * (doux(-.95, -.66, P[:, 1]) * .45 * fl)[:, None], 0)
    if te == 'marais': emi = emi + hexa(mo) * hexa(mo) * (m * .10)[:, None]
    e = z == OEIL; C0 = np.array([.152, -.835, .652], f32); d = np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - C0; av = norm([.80, -.52, .16]).astype(f32); nd = norm(d); a = np.arccos(np.clip(nd @ av, -1, 1)); lat = np.abs(nd @ norm([.52, .80, 0]).astype(f32)); ir = mel(hexa(oe) * un, hexa(oe) * .35, doux(.35, .85, a)); ir = ir * (1 - .95 * doux(.17, .10, lat) * doux(.75, .6, a))[:, None]; ir = mel(ir, hexa(d0), doux(.95, 1.1, a)); c = liste(e, ir, c); emi = emi + np.where(e[:, None], ir * .45, 0)
    return dict(col=c, emi=emi.astype(f32), rug=np.where(e | (z == LANGUE) | (z == GUEULE), .28, np.where(t, .52 + .12 * q + .1 * T.ven, .55)).astype(f32))

def clips(B):
    PT = Pattes(B, {'AV.L': 0, 'AR.R': .04, 'AV.R': .5, 'AR.L': .54}); Q_ = [f'Q{i}' for i in range(1, 7)]
    def queue(p, k, a=8, n=1, d=.11, x=0): [p.r(m, x, 0, a * (.7 + .12 * i) * S(k, -d * i, n)) for i, m in enumerate(Q_)]
    def dos(p, k, a, n=1): p.r('Bassin', 0, 0, a * S(k, 0, n)).r('Torse', 0, 0, -a * 1.7 * S(k, .02, n)).r('Cou', 0, 0, a * .5 * S(k, 0, n))
    def tete(p, x=0, z=0, g=0, y=0): p.r('Cou', x * .4, 0, z * .4).r('Tete', x * .6, y, z * .6).r('Machoire', g)
    def bra(p, a, t=0): [p.r('Branchie.' + c, -a * .3 + 2 * math.sin(t * 7), 0, -a * s_) for c, s_ in (('L', 1), ('R', -1))]
    def repos(p, t, k): z = .010 * S(k, 0, 2); p.l('Bassin', 0, 0, z - .012); queue(p, k, 9); tete(p, 2 * S(k, .1), 7 * S(k), 3 + 3 * max(0, S(k, .1, 2))); bra(p, 5 * S(k, .2, 2)); PT.plante(p)
    B.clips['repos'] = (3.2, repos)
    def marche(p, t, k): p.l('Bassin', 0, 0, -.02 + .012 * S(k, .1, 2)); dos(p, k + .25, 8); queue(p, k + .1, 13); tete(p, 3, -6 * S(k, .25), 4); bra(p, 4 * S(k, 0, 2)); PT.allure(p, k, .46, .12, .62, 0, 18)
    B.clips['marche'] = (.95, marche)
    def course(p, t, k): p.l('Bassin', 0, 0, .01 + .025 * S(k, .1, 2)); dos(p, k + .25, 13); queue(p, k + .1, 17, 1, .12, -2); tete(p, 1, -9 * S(k, .25), 9); bra(p, -14); PT.allure(p, k, .72, .17, .46, 0, 30)
    B.clips['course'] = (.46, course)
    def morsure(p, t, k):         # recule tête haute, se fend, claque et secoue
        e = C(t, (0, 0), (.34, 1), (.46, -1, 'a'), (.68, -.75), (1., 0)); r, a = max(e, 0), max(-e, 0); se = math.sin((t - .48) * 34) * doux(.47, .52, t) * doux(.78, .66, t); p.l('Bassin', 0, .16 * r - .30 * a, -.05 * r); p.r('Bassin', -6 * r + 3 * a).r('Torse', -9 * r + 3 * a); tete(p, -18 * r + 8 * a, 14 * se, C(t, (0, 3), (.32, 34), (.44, 42), (.49, -3, 'a'), (.7, 0), (1., 3)), 16 * se); queue(p, k, 9, 1, .11, -7 * r); bra(p, 26 * a - 10 * r); PT.plante(p)
    B.clips['morsure'] = (1.0, morsure)
    def fouette(p, t, k):         # pivote et cingle avec la queue
        z = C(t, (0, 0), (.44, -38), (.66, 58, 'a'), (.84, 48), (1.3, 0)); p.r('Bassin', 0, 0, z).r('Torse', 0, 0, -z * .45).r('Cou', 0, 0, -z * .4); p.l('Bassin', 0, 0, -.05 * abs(z) / 50); [p.r(m, C(t, (0, 0), (.44, -5), (.7, 2), (1.3, 0)), 0, C(t, (0, 0), (.40 + .02 * i, -17), (.60 + .025 * i, 19, 'a'), (.86 + .02 * i, 9), (1.3, 0))) for i, m in enumerate(Q_)]; tete(p, 3, -z * .2, C(t, (0, 3), (.44, 12), (.66, 24), (1.3, 3))); bra(p, 16 * abs(z) / 50); PT.plante(p)
    B.clips['queue'] = (1.3, fouette)
    def souffle(p, t, k):         # gorge qui enfle, puis jet de feu balayé
        e = C(t, (0, 0), (.48, 1), (.62, -1, 'a'), (1.20, -.9), (1.6, 0)); r, a = max(e, 0), max(-e, 0); v = math.sin(t * 46) * a; p.l('Bassin', 0, .10 * r - .06 * a, -.02 * r - .02 * a); p.r('Bassin', -4 * r).r('Torse', -12 * r + 2 * a); g = 1 + .22 * r; p.s('Cou', g, 1, g); tete(p, -20 * r + 4 * a + .8 * v, 17 * math.sin((t - .62) * 5.2) * a, C(t, (0, 3), (.48, 8), (.62, 40, 'a'), (1.2, 36), (1.6, 3)) + v); queue(p, k, 8, 1, .11, -6 * r); bra(p, 34 * a + 3 * v); PT.plante(p)
    B.clips['souffle'] = (1.6, souffle)
    def rugit(p, t, k): e = C(t, (0, 0), (.32, -.5), (.52, 1, 'v'), (1.2, 1), (1.6, 0)); a = max(e, 0); v = math.sin(t * 44) * a; p.l('Bassin', 0, .04 * e, .03 * e); p.r('Bassin', -5 * e).r('Torse', -12 * e); tete(p, -22 * e + v, 1.5 * v, 40 * a + v); queue(p, k, 10, 2, .11, -7 * a); bra(p, 34 * a + 4 * v); PT.plante(p)
    B.clips['rugit'] = (1.6, rugit)
    def bond(p, t, k):            # se ramasse, bondit, retombe griffes en avant
        z = C(t, (0, 0), (.34, -.14), (.60, .52, 'v'), (.86, -.12, 'a'), (1.2, 0)); x = C(t, (0, 0), (.34, 6), (.52, -24, 'v'), (.86, 14, 'a'), (1.2, 0)); p.l('Bassin', 0, C(t, (0, 0), (.34, .12), (.86, -.12), (1.2, 0)), z).r('Bassin', x); tete(p, -x * .7, 0, C(t, (0, 3), (.34, 6), (.7, 38), (.9, 0, 'a'), (1.2, 3))); queue(p, k, 7, 1, .11, -x * .35); f = doux(.36, .46, t) * doux(.90, .80, t); bra(p, 24 * f); PT.plante(p, **{n: (0, (-.20 if n[1] == 'V' else .20) * f, max(z, 0) * f * 1.02) for n in ('AVL', 'AVR', 'ARL', 'ARR')})
    B.clips['saut_attaque'] = (1.2, bond)
    def touche(p, t, k): e = C(t, (0, 0), (.07, 1, 'v'), (.45, 0)); p.l('Bassin', 0, .08 * e, -.05 * e); p.r('Bassin', 0, 6 * e, 5 * e).r('Torse', -5 * e, 0, -9 * e); tete(p, -10 * e, -16 * e, 24 * e, 8 * e); queue(p, k, 9, 1, .11, -5 * e); bra(p, 22 * e); PT.plante(p)
    B.clips['touche'] = (.45, touche)
    def mort(p, t, k):            # se tord, s'affaisse et roule sur le flanc
        z = C(t, (0, 0), (.30, .05, 'v'), (.78, -.21, 'a'), (.88, -.18, 'v'), (1.0, -.215, 'a')); f = doux(.35, .95, t); y = C(t, (0, 0), (.30, -8, 'v'), (.80, 62, 'a'), (.95, 55, 'v'), (1.15, 60)); p.l('Bassin', 0, 0, z).r('Bassin', C(t, (0, 0), (.30, -10, 'v'), (.75, 0)), y, 10 * f).r('Torse', C(t, (0, 0), (.3, -14, 'v'), (.8, 0)), 10 * f, -16 * f); tete(p, C(t, (0, 0), (.3, -26, 'v'), (.85, 10, 'a'), (.95, 3, 'v'), (1.2, 7)), -10 * f, C(t, (0, 3), (.3, 40, 'v'), (.9, 14), (1.3, 20)), 8 * f); [p.r(m, -.87 * a, 0, .5 * a) for a, m in ((f * (10 + 5 * i), m) for i, m in enumerate(Q_))]; bra(p, -30 * f)
        for n in PT.n: s_ = 1 if n[-1] == 'L' else -1; p.r(PT.os(n, 'a'), 0, (-14 if s_ < 0 else 34) * f, 18 * f * s_).r(PT.os(n, 'b'), 0, 34 * f * s_).r(PT.os(n, 'c'), 30 * f)
    B.clips['mort'] = (1.5, mort)
    def etourdi(p, t, k): p.l('Bassin', .02 * S(k), 0, -.09); p.r('Bassin', 0, 5 * S(k)); tete(p, 12 + 4 * S(k, 0, 2), 14 * S(k, .2), 14, 10 * S(k)); queue(p, k, 5); bra(p, -16); PT.plante(p)
    B.clips['etourdi'] = (1.7, etourdi)
    def apparait(p, t, k):        # sort d'une mare : tête, puis corps, puis s'ébroue
        z = C(t, (0, -1.0), (.70, .05, 'v'), (.85, -.03), (1.0, 0)); x = C(t, (0, -34), (.55, -22), (.80, 4), (1.0, 0)); p.l('Racine', 0, 0, z * 1.0); p.r('Racine', x); s_ = math.sin(t * 30) * doux(.80, .95, t) * doux(1.45, 1.15, t); p.r('Torse', 0, 8 * s_); tete(p, -x * .5, 9 * s_, C(t, (0, 3), (.6, 30), (1.0, 10), (1.5, 3)), 12 * s_); queue(p, k, 10 + 6 * abs(s_)); bra(p, 20 * s_)
    B.clips['apparait'] = (1.5, apparait)

FICHE = dict(alias={'sprint': 'course', 'attaque1': 'morsure', 'attaque2': 'queue', 'attaque3': 'saut_attaque', 'balayage': 'queue', 'lourde': 'saut_attaque', 'frappe_sol': 'saut_attaque', 'dash': 'course', 'charge': 'course', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'lance_sort': 'souffle', 'jette': 'souffle'}, height=.95, allures={'marche': .46 / .62 / .95, 'course': .72 / .46 / .46}, emissif=1.9, ao=.35, angle=60)
