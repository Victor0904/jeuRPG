# Lapin de garenne (décor vivant).
from betes import *
PEAU, OREILLE, OEIL, NEZ, QUEUE, MOUST = range(1, 7)

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .05)); B.os('Bassin', (0, .11, .12), (0, .02, .13), 'Racine'); B.os('Torse', (0, .02, .13), (0, -.09, .15), 'Bassin'); B.os('Tete', (0, -.10, .16), (0, -.21, .175), 'Torse'); B.os('Queue', (0, .165, .12), (0, .21, .14), 'Bassin')
    B.os('AV.L', (.032, -.075, .115), (.034, -.115, .015), 'Torse'); B.os('Cuisse.L', (.045, .09, .125), (.060, .115, .03), 'Bassin'); B.os('PiedAR.L', (.060, .115, .028), (.060, .0, .012), 'Cuisse.L'); B.os('Or1.L', (.018, -.140, .218), (.030, -.120, .285), 'Tete'); B.os('Or2.L', (.030, -.120, .285), (.040, -.085, .355), 'Or1.L'); M = dict(zone=PEAU, mir=True)
    c = [B.loft([(0, .185, .10), (0, .13, .118), (0, .06, .130), (0, -.02, .128), (0, -.08, .142), (0, -.12, .165)], [(.028, .030), (.066, .068), (.074, .076), (.060, .062), (.046, .054), (.034, .038)], ['Bassin', 'Torse'], 18, 16, zone=PEAU, flou=.04), B.boule((0, -.150, .187), (.041, .052, .042), 'Tete', 14, 10, zone=PEAU), B.boule((0, -.196, .176), (.026, .026, .023), 'Tete', 10, 8, zone=PEAU), B.boule((.020, -.172, .168), (.022, .028, .020), 'Tete', 8, 6, **M),
         B.boule((.050, .095, .085), (.032, .058, .056), 'Cuisse.L', 12, 9, R=rot((1, 0, 0), -24), **M), B.loft([(.060, .130, .026), (.061, .07, .019), (.062, .010, .017), (.062, -.012, .014)], [.017, .017, .018, .008], 'PiedAR.L', 10, 8, **M), B.loft([(.030, -.070, .118), (.034, -.090, .065), (.034, -.108, .020), (.034, -.128, .013)], [.023, .0145, .0135, .009], 'AV.L', 10, 9, **M)]
    B.fusion(c, .0055, 620, lisse=3, lisse_poids=3)
    a, ax, co, av = np.array([.016, -.143, .216]), norm([.14, .22, 1]), norm([1, .25, -.18]), norm([.35, -1, .25])
    B.grille(lambda u, v: a + (ax * .150)[None, None] * u[..., None] + np.array([0, .018, 0]) * (u * u)[..., None] + co * ((2 * v - 1) * .024 * np.sin(math.pi * (.10 + .88 * u))**.7)[..., None] - av * ((1 - (2 * v - 1)**2) * .013 * (1 - u * .6))[..., None], 7, 6, ['Or1.L', 'Or2.L'], ep=.0035, zone=OREILLE, mir=True, dens_dos=1)
    B.boule((.0355, -.172, .194), (.0080, .0098, .0098), 'Tete', 10, 7, zone=OEIL, mir=True, dens=2); B.boule((0, -.2195, .180), (.0075, .005, .0055), 'Tete', 7, 5, zone=NEZ, dens=1.5)
    for i in range(3): B.meche((.014, -.210, .172 - i * .004), (1, .15, .25 - i * .25), (0, -1, 0), .055, .0022, 'Tete', -.1, zone=MOUST, seg=1, ep=.5, mir=True)
    B.loft([(0, .178, .112), (0, .192, .124), (0, .204, .142), (0, .206, .162)], [(.012, .012), (.024, .021), (.022, .018), (0, 0)], 'Queue', 10, 8, zone=QUEUE)
    B.attache.update(tete='Tete', torse='Torse', sol='Racine', dos='Torse')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 24, 3, 3); D = np.tile(np.array([0, 1, -.35], f32), (len(P), 1)); D[P[:, 1] < -.13] = (0, .9, .25)
    _, T.u, T.v, T.al = T.tuiles((z == PEAU) | (z == QUEUE), D, .030, .009, .0075, 'meche', 1, .45, .3); return (((z == PEAU) | (z == QUEUE)) * (.0012 * T.u + .0006 * np.sqrt(np.clip(1 - T.v**2, 0, 1)))).astype(f32)

TEINTES = {'garenne': ('#4d3a2a', '#8f7252', '#c8aa80', '#efe4cc'), 'gris': ('#3a3a3c', '#75726c', '#aaa498', '#ebe6da'), 'neige': ('#9aa2a8', '#d6d8d6', '#efece2', '#fbf8f0')}
def couleurs(T, te):
    som, moy, cla, bla = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); un = np.ones((n, 1), f32); h = T.N[:, 2] + T.q * .5
    c = mel(hexa(moy) * un, hexa(som), doux(.2, 1., h) * .65); c = mel(c, hexa(cla), doux(.2, -.3, h) * .7); c = mel(c, hexa(bla), doux(-.45, -.8, T.N[:, 2]) * .9 + doux(.045, .02, P[:, 2]) * .35 + doux(-.198, -.212, P[:, 1]) * .6); r = np.hypot(np.hypot(np.abs(P[:, 0]) - .036, P[:, 1] + .172), P[:, 2] - .194); c = mel(c, hexa(bla), doux(.019, .012, r) * .5)
    c = c * (1 + (T.al - .5) * .36 + (T.u - .4) * .36)[:, None]; c = liste(z == OREILLE, mel(mel(hexa(moy) * un, hexa(som), doux(.75, 1, T.t)), hexa('#d99a88'), doux(.8, .4, T.bord) * (T.N[:, 1] < 0) * .75), c); c = liste(z == QUEUE, mel(hexa(bla) * un, hexa(som), doux(.1, -.7, T.N[:, 1]) * .8) * (1 + (T.al - .5) * .2 + (T.u - .4) * .25)[:, None], c); c = finir(T, c, T.h, .004, 1.)
    e = z == OEIL; c = liste(e, mel(hexa('#1c100c') * un, hexa('#fff4e0'), doux(.86, .94, T.N[:, 2] * .75 + np.abs(T.N[:, 0]) * .55 - T.N[:, 1] * .25)), c); c = liste(z == NEZ, hexa('#b06a62'), c); c = liste(z == MOUST, hexa('#e8dcc4'), c); return dict(col=c, rug=np.where(e, .2, .9).astype(f32))

def clips(B):
    def bond(p, k, haut, lon, amp):          # un bond : détente des cuisses, vol, réception sur l'avant
        h = math.sin(math.pi * doux(.18, .80, k)) * haut; p.l('Bassin', 0, 0, h - .012 * (1 - doux(.0, .2, k) * doux(1, .85, k))); x = amp * math.sin(2 * math.pi * (k - .12)); p.r('Bassin', x); p.r('Torse', -x * .5 + amp * .5 * math.cos(2 * math.pi * k)); p.r('Tete', -x * .7)
        for c in 'LR': p.r('Cuisse.' + c, C(k, (0, 0), (.25, 48, 'v'), (.55, 20), (.85, -38), (1, 0)) * lon).r('PiedAR.' + c, C(k, (0, 0), (.25, 30, 'v'), (.6, 10), (.85, 22), (1, 0)) * lon).r('AV.' + c, C(k, (0, 0), (.30, 34, 'v'), (.62, -58), (.82, -30), (1, 0)) * lon); p.r('Or1.' + c, 22 * lon + 16 * math.sin(2 * math.pi * (k - .3))).r('Or2.' + c, 8 * lon + 10 * math.sin(2 * math.pi * (k - .4)))
    def oreilles(p, a, b): p.r('Or1.L', a, 0, 0).r('Or1.R', b, 0, 0)
    def repos(p, t, k): v = math.sin(t * 38) * (math.sin(t * 2.2) > .2); p.r('Tete', 1.2 * v + 3 * S(k), 0, 12 * S(k, .1)); p.r('Torse', 1.5 * S(k, 0, 3)); oreilles(p, 14 * max(0, S(k, 0, 2)), 24 * max(0, S(k, .35, 3)) - 6)
    B.clips['repos'] = (4.0, repos); B.clips['marche'] = (.62, lambda p, t, k: bond(p, k, .035, .55, 7)); B.clips['course'] = (.36, lambda p, t, k: bond(p, k, .11, 1.05, 17))
    def broute(p, t, k): p.r('Torse', 14).r('Tete', 34 + 2.5 * math.sin(t * 22), 0, 5 * S(k)); p.l('Bassin', 0, 0, .0); oreilles(p, 18 + 6 * S(k), 18 + 6 * S(k, .3)); [p.r('AV.' + c, -18) for c in 'LR']
    B.clips['broute'] = (2.4, broute)
    def alerte(p, t, k): e = C(t, (0, 0), (.25, 1, 'v'), (2.0, 1), (2.4, 0)); p.r('Bassin', -30 * e).l('Bassin', 0, .02 * e, .03 * e).r('Torse', -20 * e).r('Tete', 42 * e, 0, 18 * math.sin(t * 2.6) * e); [p.r('Cuisse.' + c, 30 * e).r('AV.' + c, 24 * e) for c in 'LR']; oreilles(p, -16 * e, -16 * e)
    B.clips['alerte'] = (2.4, alerte)
    def mort(p, t, k): f = C(t, (0, 0), (.30, 1, 'a'), (.38, .93, 'v'), (.46, 1, 'a')); p.l('Racine', .05 * f, 0, .065 * f + .05 * math.sin(math.pi * min(t / .3, 1))).r('Racine', 0, 86 * f, 0); [p.r('AV.' + c, -28 * f).r('Cuisse.' + c, 26 * f) for c in 'LR']; oreilles(p, 40 * f, 30 * f); p.r('Tete', -10 * f)
    B.clips['mort'] = (.8, mort)

FICHE = dict(alias={'sprint': 'course', 'touche': 'alerte', 'saut': 'course', 'cri': 'alerte'}, height=.36, allures={'marche': .7, 'course': 5}, dossier='faune', texture=512, ao=.05, double=False)
