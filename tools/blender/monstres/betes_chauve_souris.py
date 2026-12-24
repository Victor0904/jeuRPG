# Chauve-souris géante : grandes oreilles, collerette de fourrure, ailes à trois doigts et membrane festonnée.
from betes import *
PEAU, OREILLE, OEIL, DENT, GUEULE, NEZ, OS_, MEMB, POIL, GRIFFE = range(1, 11)
EPA, COU, POI = np.array([.13, -.10, .60]), np.array([.46, .06, .70]), np.array([.72, -.10, .74])
BOUT = {1: np.array([1.20, .16, .78]), 2: np.array([1.02, .46, .68]), 3: np.array([.66, .60, .60])}
HANCHE = np.array([.07, .24, .34])

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .2)); B.os('Corps', (0, .05, .46), (0, -.10, .60), 'Racine'); B.os('Tete', (0, -.14, .66), (0, -.40, .68), 'Corps'); B.os('Machoire', (0, -.26, .62), (0, -.42, .585), 'Tete')
    B.os('Bras.L', EPA, COU, 'Corps'); B.os('Avant.L', COU, POI, 'Bras.L')
    for i in BOUT: m = POI + (BOUT[i] - POI) * .5; B.os(f'Doigt{i}a.L', POI, m, 'Avant.L'); B.os(f'Doigt{i}b.L', m, BOUT[i], f'Doigt{i}a.L')
    B.os('Oreille.L', (.085, -.20, .78), (.20, -.17, 1.02), 'Tete'); B.os('Pied.L', (.06, .20, .34), (.085, .22, .14), 'Corps')
    corps = [B.loft([(0, .27, .26), (0, .20, .34), (0, .08, .46), (0, -.05, .57), (0, -.16, .65)], [(.04, .04), (.105, .095), (.155, .14), (.165, .15), (.12, .11)], 'Corps', 18, 14, zone=PEAU),
             B.boule((0, -.25, .705), (.145, .155, .135), 'Tete', 18, 12, zone=PEAU), B.loft([(0, -.30, .70), (0, -.39, .675), (0, -.455, .665)], [(.095, .075), (.068, .052), (.040, .032)], 'Tete', 14, 7, zone=PEAU),
             B.boule((.075, -.33, .765), (.055, .06, .028), 'Tete', 10, 7, zone=PEAU, mir=True, R=rot((0, 1, 0), 24) @ rot((1, 0, 0), 22)), B.boule((.10, -.24, .665), (.06, .08, .06), 'Tete', 10, 7, zone=PEAU, mir=True),
             B.boule((.10, -.06, .59), (.085, .10, .09), 'Corps', 10, 8, zone=PEAU, mir=True), B.loft([(.05, .16, .37), (.075, .21, .26), (.085, .22, .18)], [.055, .036, .020], 'Pied.L', 9, 6, zone=PEAU, mir=True)]
    peau = B.fusion(corps, .011, 1700, lisse=4, lisse_poids=4)
    ax, co, av = norm([.42, .10, 1]), norm([1, -.35, -.42]), norm([.25, -1, .1]); o = np.array([.085, -.225, .775])
    def ore(u, v): w = (2 * v - 1); l = .115 * (1 - u)**.7 * (.72 + 1.15 * u); return o + (ax * u[..., None] * .36 + co * (w * l)[..., None] - av * ((1 - w * w) * .070 * (1 - u * .7))[..., None])
    B.grille(ore, 9, 8, 'Oreille.L', ep=.010, zone=OREILLE, mir=True, dens=1.2, dens_dos=.8)
    B.boule((.070, -.372, .728), (.025, .020, .017), 'Tete', 10, 7, zone=OEIL, mir=True, R=rot((0, 0, 1), 28), dens=2.0)
    for x, s_ in ((0, 0), (.024, 1)): B.griffe((x, -.452, .672), (x * 1.6, -.462, .745 if not s_ else .70), (0, .012, 0), (.022, .010), 'Tete', 7, 4, zone=NEZ, mir=bool(s_), dens=1.3)      # feuille nasale
    # gueule
    B.loft([(0, -.23, .625), (0, -.33, .598), (0, -.41, .598), (0, -.435, .605)], [(.080, .038), (.062, .032), (.036, .020), (0, 0)], 'Machoire', 12, 8, zone=PEAU, sec=lambda a, t: 1 - .5 * np.clip(np.cos(a), 0, 1))
    B.loft([(0, -.25, .640), (0, -.34, .638), (0, -.425, .640)], [(.066, .020), (.050, .018), (.028, .012)], 'Tete', 8, 6, zone=GUEULE)
    B.loft([(0, -.26, .622), (0, -.34, .618), (0, -.40, .616)], [(.036, .012), (.032, .011), (0, 0)], 'Machoire', 8, 5, zone=GUEULE)
    for x, y, L in ((.030, -.425, .085), (.045, -.385, .034), (.052, -.350, .030), (.012, -.44, .028)): B.griffe((x, y, .643), (x, y + .008, .643 - L), (0, -.006, 0), .012 if L > .05 else .008, 'Tete', 6, 4, zone=DENT, mir=True)
    for x, y, L in ((.026, -.408, .055), (.040, -.37, .026)): B.griffe((x, y, .608), (x, y - .004, .608 + L), (0, -.005, 0), .009, 'Machoire', 6, 4, zone=DENT, mir=True)
    # ossature des ailes
    B.loft([EPA - [.05, 0, 0], EPA + [.06, .03, .02], (EPA + COU) / 2 + [0, .01, .01], COU], [.050, .052, .030, .026], 'Bras.L', 9, 8, zone=OS_, mir=True); B.loft([COU, (COU + POI) / 2 + [0, 0, .012], POI], [.027, .021, .022], 'Avant.L', 8, 7, zone=OS_, mir=True)
    B.boule(COU, (.030,) * 3, 'Bras.L', 8, 6, zone=OS_, mir=True)
    for i, e in BOUT.items(): m = (POI + e) / 2 + np.array([0, -.012, .022]); B.loft([POI, m, e], [.017, .011, .003], [f'Doigt{i}a.L', f'Doigt{i}b.L'], 6, 8, zone=OS_, mir=True, flou=.05)
    B.griffe(POI, POI + np.array([.02, -.10, .035]), (0, 0, .025), .017, 'Avant.L', 7, 5, zone=GRIFFE, mir=True)
    # membranes : surfaces tendues entre les rayons, bord de fuite festonné
    ray = {1: (POI, BOUT[1]), 2: (POI, BOUT[2]), 3: (POI, BOUT[3])}
    def pan(a, b, creux, wa, wb, nu=9, nv=7):
        """a(u), b(u) : bords ; festonne la fin (u=1) et creuse légèrement la toile"""
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        def fn(u, v): f = u * (1 - creux * np.sin(math.pi * v) * u); return a(f) * (1 - v)[..., None] + b(f) * v[..., None] - np.array([0, 0, 1.]) * (.030 * np.sin(math.pi * v) * u)[..., None]
        W = {}; U, Vv = u.ravel(), v.ravel(); U, Vv = np.r_[U, U], np.r_[Vv, Vv]
        for w, k in ((wa, 1 - Vv), (wb, Vv)):
            for n, g in w(U).items(): W[n] = W.get(n, 0) + g * k
        B.grille(fn, nu, nv, None, ep=.0035, zone=MEMB, mir=True, W=W, dens_dos=.8)
    seg = lambda i: (lambda f: ray[i][0] + (ray[i][1] - ray[i][0]) * f[..., None] + np.array([0, -.008, .014]) * np.sin(math.pi * f)[..., None]); wd = lambda i: (lambda U: {f'Doigt{i}a.L': 1 - doux(.35, .65, U), f'Doigt{i}b.L': doux(.35, .65, U)})
    pan(seg(1), seg(2), .20, wd(1), wd(2)); pan(seg(2), seg(3), .22, wd(2), wd(3))
    # pan du corps : du bras (épaule, coude, poignet) jusqu'au doigt 3 et à la hanche ; u va du bras vers le bord de fuite
    haut_ = lambda v: np.where((v < .5)[..., None], EPA + [-.02, .02, 0] + (COU - EPA) * (v * 2)[..., None], COU + (POI - COU) * (v * 2 - 1)[..., None]); bas_ = lambda v: HANCHE * (1 - v)[..., None] + BOUT[3] * v[..., None]
    def corps_(u, v): f = u * (1 - .24 * np.sin(math.pi * v)**.8 * u); return haut_(v) * (1 - f)[..., None] + bas_(v) * f[..., None] - np.array([0, 0, 1.]) * (.05 * np.sin(math.pi * v) * np.sin(math.pi * f * .5))[..., None]
    nu, nv = 9, 13; u, v = (x.ravel() for x in np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')); u, v = np.r_[u, u], np.r_[v, v]; c = doux(.30, .0, v) + 0; d3 = doux(.55, 1, v) * u; ab = doux(.42, .58, v); r = 1 - np.maximum(c, 0); r = r * (1 - d3)
    W = {'Corps': c * (1 - d3), 'Bras.L': r * (1 - ab), 'Avant.L': r * ab, 'Doigt3a.L': d3 * (1 - doux(.35, .65, u)), 'Doigt3b.L': d3 * doux(.35, .65, u)}; B.grille(corps_, nu, nv, None, ep=.0035, zone=MEMB, mir=True, W=W, dens_dos=.8)
    for dx in (-.03, 0, .03): B.griffe((.085 + dx * .5, .22, .17), (.085 + dx * 1.3, .17 - abs(dx), .10), (0, .015, 0), .011, 'Pied.L', 6, 5, zone=GRIFFE, mir=True)
    rng = np.random.default_rng(4)                          # collerette
    for i in range(120):
        t, a = rng.uniform(0, 1)**.8, rng.uniform(-math.pi, math.pi); c = np.array([0, -.17 + .26 * t, .655 - .22 * t]); r = np.interp(t, [0, .25, .6, 1], [.125, .155, .16, .14]); n = norm([math.sin(a), .62 * math.cos(a), .78 * math.cos(a)])
        B.meche(c + n * r * .93, norm(np.array([0, .72, -.62]) + n * .42 + rng.normal(size=3) * .14), n, rng.uniform(.10, .17), .042, 'Corps', .15, zone=POIL, seg=2, ep=.4, peau=.75, devers=rng.uniform(-.2, .2))
    B.attache.update(tete='Tete', torse='Corps', bouche='Machoire', dos='Corps', sol='Racine', main_d='Avant.R', main_g='Avant.L')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 12, 4, 3); D = np.tile(np.array([0, .62, -.72], f32), (len(P), 1)); t = z == PEAU; tete = P[:, 1] < -.19; D = np.where(tete[:, None], np.stack([P[:, 0] * 2.5, np.full(len(P), .9), (P[:, 2] - .69) * 2], 1), D).astype(f32)
    a = T.tuiles(t & ~tete, D, .075, .024, .018, 'meche', 1, .4, .3); b = T.tuiles(t & tete, D, .036, .014, .011, 'meche', 2, .4, .3); T.u, T.v, T.al = (np.where(b[0] >= 0, b[k], a[k]) for k in (1, 2, 3)); e = np.where(tete, .5, 1.)
    h = np.where(t, e * (.0026 * T.u + .0015 * np.sqrt(np.clip(1 - T.v**2, 0, 1))), 0)
    m = z == MEMB; f1 = np.abs(bruit(P, (9, 5, 6), 5)); f2 = np.abs(bruit(P, 21, 6)); T.veine = np.maximum(doux(.055, .0, f1), doux(.05, .0, f2) * .55) * m; h += m * (.0022 * T.veine + .0010 * T.q) + (z == OREILLE) * .0012 * np.sin(np.arctan2(T.sa, T.ca) * 8) + (z == POIL) * .0007 * np.sin(T.bord * 6 + T.rnd * 30) + (z == OS_) * .0014 * T.q
    return h.astype(f32)

#             fourrure sombre, moyenne, claire, peau,     membrane,  veines,    œil
TEINTES = {'brune':  ('#2b1f1c', '#5f4334', '#a58160', '#7d5145', '#6c3b34', '#341718', '#ffb53a', 0),
           'cendre': ('#232326', '#55545a', '#a7a299', '#6d5a5a', '#4d4650', '#241f29', '#ff5a3a', 0),
           'sang':   ('#210d10', '#5e1a1c', '#b04a36', '#7c2f2a', '#8f2a22', '#3a0b10', '#ffd45a', 0)}
def couleurs(T, te):
    som, moy, cla, peau, mem, vei, oeil, _ = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32)
    c = mel(hexa(moy) * un, hexa(som), doux(.35, 1., T.N[:, 2] + q * .4) * .8); c = mel(c, hexa(cla), doux(.1, -.7, T.N[:, 2] * .7 + T.N[:, 1] * .6 + q * .3) * .75); c = c * (1 + (T.al - .5) * .34 + (T.u - .45) * .42)[:, None]
    orb = np.hypot((np.abs(P[:, 0]) - .070) * .9, (P[:, 2] - .730) * 1.15); c = mel(c, hexa(som) * .6, (z == PEAU) * (P[:, 1] < -.27) * doux(.052, .028, orb)); mu = (z == PEAU) & (P[:, 1] < -.33); c = np.where(mu[:, None], mel(c, hexa(peau), doux(-.34, -.40, P[:, 1]) * .85), c)
    c = liste(z == POIL, mel(mel(hexa(som) * un, hexa(moy), .5 + (T.rnd - .5)), hexa(cla), doux(.25, 1, T.t) * (.45 + .5 * doux(.3, -.5, T.N[:, 2]))), c)
    o = z == OREILLE; c = liste(o, mel(hexa(som) * un, hexa(peau), doux(.95, .4, T.bord) * (T.N[:, 1] < .15) * .95), c); c = liste(z == NEZ, hexa(peau) * (.75 + .3 * T.t)[:, None], c)
    m = z == MEMB; tr = doux(1.0, .55, T.t); ce = mel(hexa(mem) * un, hexa(vei), T.veine * .75 + doux(.75, 1.0, T.t) * .35); ce = mel(ce, hexa(cla), doux(.2, .7, bruit(P, 4, 8)) * .22); ce = ce * (1 + .18 * q)[:, None]; c = liste(m, ce, c)
    c = liste(z == OS_, mel(mel(hexa(som) * un, hexa(peau), .55 + q * .4), hexa(cla), doux(.4, 1, T.N[:, 2]) * .35), c)
    c = liste(z == GUEULE, mel(hexa('#8a3338') * un, hexa('#2c0c12'), doux(-.36, -.25, P[:, 1])), c); c = liste(z == DENT, mel(hexa('#9a7a50') * un, hexa('#f6ecd2'), doux(0, .45, T.t)), c); c = liste(z == GRIFFE, mel(hexa(som) * un, hexa('#b7a27e'), doux(.2, 1, T.t)), c)
    mj = (z == PEAU) & (P[:, 2] < .612) & (P[:, 1] < -.25) & (T.N[:, 2] > .5); c = np.where(mj[:, None], hexa('#5a2126'), c); c = finir(T, c, T.h, .007, 1.0)
    e = z == OEIL; dx, dz = np.abs(P[:, 0]) - .076, P[:, 2] - .728; r = np.hypot(dx, dz * 1.3) / .022; ir = mel(hexa(oeil) * un, hexa(oeil) * .40, doux(.45, 1.05, r)); ir = ir * (1 - .92 * doux(.0048, .0028, np.abs(dx) + np.abs(dz) * .12))[:, None]; c = liste(e, ir, c); emi = np.where(e[:, None], ir * .7, 0) + np.where(m[:, None], hexa(mem) * hexa(mem) * (.05 * tr)[:, None], 0)
    rug = np.where(e | (z == GUEULE), .28, np.where(m | o, .62, np.where((z == DENT) | (z == GRIFFE), .45, .88))); return dict(col=c, emi=emi.astype(f32), rug=rug.astype(f32))

def clips(B):
    def ailes(p, k, amp=42, base=-4, pli=0.0, n=1):
        """battement : descente ample aile tendue, remontée aile pliée ; phase k"""
        ph = 2 * math.pi * (k * n % 1); a = base + amp * math.cos(ph); a2 = amp * .55 * math.cos(ph - .75); a3 = amp * .60 * math.cos(ph - 1.35); f = max(0, math.sin(ph - math.pi)) * .55 + pli
        for c, s_ in (('L', 1), ('R', -1)):
            p.r('Bras.' + c, 0, -a * s_, (-16 * f + 8 * math.sin(ph)) * s_).r('Avant.' + c, 0, -a2 * s_, 30 * f * s_)
            for i, g in ((1, 1.0), (2, .75), (3, .4)): p.r(f'Doigt{i}a.{c}', 0, -a3 * .45 * s_, 34 * f * g * s_).r(f'Doigt{i}b.{c}', 0, -a3 * .8 * s_, 0)
        return ph
    def tete(p, x=0, z=0, g=0, o=0): p.r('Tete', x, 0, z).r('Machoire', g); [p.r('Oreille.' + c, o, 0, 0) for c in 'LR']
    def pieds(p, a, t=0): [p.r('Pied.' + c, a + 6 * math.sin(t * 5 + o)) for c, o in (('L', 0), ('R', 1.5))]
    def repos(p, t, k): ph = ailes(p, k, 44, -6, 0, 4); p.l('Corps', .03 * S(k), 0, .055 * math.sin(ph - .4)); p.r('Corps', -10 + 3 * math.sin(ph), 2 * S(k)); tete(p, 10, 7 * S(k, .1), 6 + 5 * S(k, 0, 2), 8 * max(0, S(k, 0, 3))); pieds(p, 10, t)
    B.clips['repos'] = (1.6, repos)
    def marche(p, t, k): ph = ailes(p, k, 46, -4, 0, 2); p.l('Corps', .02 * S(k), 0, .05 * math.sin(ph - .4)); p.r('Corps', 8 + 3 * math.sin(ph)); tete(p, -8, 0, 6); pieds(p, 26, t)
    B.clips['marche'] = (.8, marche)
    def course(p, t, k): ph = ailes(p, k, 50, 0, .05, 1); p.l('Corps', 0, 0, .06 * math.sin(ph - .4)); p.r('Corps', 26 + 4 * math.sin(ph)); tete(p, -26, 0, 10, 24); pieds(p, 44)
    B.clips['course'] = (.33, course)
    def morsure(p, t, k):       # se cabre ailes hautes, plonge, claque des mâchoires
        e = C(t, (0, 0), (.28, 1), (.40, -1, 'a'), (.54, -.85), (.85, 0)); r, a = max(e, 0), max(-e, 0); ailes(p, C(t, (0, 0), (.28, 1.0), (.42, 1.45, 'a'), (.85, 2)), 52, 0); p.l('Corps', 0, .20 * r - .36 * a, .16 * r - .12 * a); p.r('Corps', -26 * r + 30 * a); tete(p, 14 * r - 22 * a, 0, C(t, (0, 6), (.26, 40), (.38, 46), (.43, -2, 'a'), (.85, 6)), 26 * a); pieds(p, 10 - 40 * a)
    B.clips['attaque1'] = (.85, morsure)
    def serres(p, t, k):        # pattes en avant, griffe en remontant
        e = C(t, (0, 0), (.30, 1), (.42, -1, 'a'), (.56, -.8), (.9, 0)); r, a = max(e, 0), max(-e, 0); ailes(p, C(t, (0, 0), (.30, 1.05), (.44, 1.5, 'a'), (.9, 2)), 50, -8 * a); p.l('Corps', 0, .16 * r - .30 * a, .22 * r - .16 * a); p.r('Corps', 16 * r - 46 * a); tete(p, 30 * a, 0, 26 * (r + a)); pieds(p, 40 * r - 62 * a)
    B.clips['attaque2'] = (.9, serres)
    def cri(p, t, k):           # cri strident : ailes grandes ouvertes, tête en avant qui vibre
        e = C(t, (0, 0), (.38, -.6), (.52, 1, 'v'), (1.15, 1), (1.5, 0)); v = math.sin(t * 60) * max(e, 0); ailes(p, C(t, (0, 0), (.38, .02), (.52, .30, 'v'), (1.15, .40), (1.5, 1)), 44, 10 * max(e, 0)); p.l('Corps', 0, -.10 * e, .08 * e); p.r('Corps', -8 * e + v); tete(p, -14 * e + 1.5 * v, 2 * v, C(t, (0, 6), (.38, 0), (.52, 44, 'v'), (1.15, 40), (1.5, 6)) + v, -14 * e); pieds(p, 10)
    B.clips['rugit'] = (1.5, cri)
    def touche(p, t, k): e = C(t, (0, 0), (.06, 1, 'v'), (.45, 0)); ailes(p, C(t, (0, 0), (.08, .35, 'v'), (.45, 1)), 46, 0, .5 * e); p.l('Corps', -.05 * e, .18 * e, -.05 * e); p.r('Corps', -26 * e, -14 * e, 12 * e); tete(p, 20 * e, -16 * e, 30 * e, 20 * e); pieds(p, 10 - 24 * e)
    B.clips['touche'] = (.45, touche)
    def mort(p, t, k):          # ailes qui se froissent, chute, étalée face contre terre
        z = C(t, (0, 0), (.14, .08, 'v'), (.58, -.42, 'a'), (.66, -.37, 'v'), (.76, -.43)); f = C(t, (0, 0), (.45, 1), (.62, .5, 'a'), (1.2, .22)); ailes(p, 0, C(t, (0, 42), (.14, 60, 'v'), (.5, 34), (.62, -10, 'a'), (.72, -1, 'v'), (1.3, -4)), 0, .9 * f)
        p.l('Corps', 0, .05, z); p.r('Corps', C(t, (0, -10), (.14, -34, 'v'), (.58, 40, 'a'), (.7, 26)), C(t, (0, 0), (.4, 18), (.62, 6)), C(t, (0, 0), (.58, 26))); tete(p, C(t, (0, 0), (.58, -24), (.70, 8, 'a'), (.8, 0)), 14 * k, C(t, (0, 6), (.2, 40), (.7, 16)), 24 * k); pieds(p, C(t, (0, 10), (.6, 50)))
    B.clips['mort'] = (1.3, mort)
    def etourdi(p, t, k): ph = ailes(p, k, 30, -14, .2, 4); p.l('Corps', .09 * S(k), .04 * S(k, .3), -.08 + .05 * math.sin(ph)); p.r('Corps', 6 + 8 * S(k, .2), 18 * S(k), 12 * S(k, .3)); tete(p, 20, 16 * S(k, .15), 18, 24); pieds(p, 6, t)
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):      # décroche du plafond, ailes serrées, puis les ouvre
        e = C(t, (0, 1), (.48, 0, 'a')); o = C(t, (0, 1), (.36, .9), (.52, 0, 'v')); ailes(p, C(t, (0, 0), (.40, 0), (.62, .5, 'v'), (1.1, 1)), 46 * (1 - o), 0, 1.5 * o); p.l('Corps', 0, .1 * e, 1.7 * e + C(t, (0, 0), (.48, 0), (.62, -.12, 'v'), (.9, .04), (1.1, 0))); p.r('Corps', -10 - 160 * e + C(t, (0, 0), (.5, 0), (.62, -18, 'v'), (1.1, 0))); tete(p, 10 - 10 * e, 0, C(t, (0, 0), (.4, 0), (.6, 40, 'v'), (1.1, 6))); pieds(p, 10)
    B.clips['apparait'] = (1.1, apparait)

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'cri': 'rugit', 'attaque3': 'rugit', 'saut_attaque': 'attaque2', 'lourde': 'attaque2', 'balayage': 'attaque2', 'dash': 'course', 'charge': 'course', 'lance_sort': 'rugit', 'incante': 'rugit', 'invoque': 'rugit', 'souffle': 'rugit', 'jette': 'rugit'}, height=1.0, allures={'marche': 3, 'course': 7.5}, emissif=1.6, sol=False)
