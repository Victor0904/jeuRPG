# Gelée : coque translucide, noyau luisant et butin mal digéré (crâne, os, épée) qui flottent dedans.
from betes import *
GEL, CRANE, OS_, LAME, GARDE, NOYAU, BRAS, BULLE = range(1, 9)

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .30)); B.os('Milieu', (0, 0, .30), (0, 0, .62), 'Racine'); B.os('Haut', (0, 0, .62), (0, 0, .98), 'Milieu'); B.os('Noyau', (0, .02, .46), (0, .02, .66))
    b = B.chaine('Bras', [(.30, -.16, .44), (.52, -.34, .56), (.66, -.62, .52), (.70, -.92, .40)], 'Milieu', '.L')
    onde = lambda a, t: 1 + (.10 * np.sin(a * 5 + 1) + .07 * np.sin(a * 8 + 2.2) + .04 * np.sin(a * 13)) * doux(.22, .0, t) + .035 * np.sin(a * 3 + t * 5) * np.sin(t * 3.1)
    c = B.loft([(0, 0, .0), (0, 0, .035), (0, 0, .12), (0, 0, .34), (0, .01, .60), (0, .02, .82), (0, .03, .95), (0, .03, .995)], [(.60, .60), (.685, .685), (.60, .60), (.555, .55), (.475, .47), (.335, .33), (.17, .17), (0, 0)], ['Racine', 'Milieu', 'Haut'], 30, 20, zone=GEL, haut=(0, -1, 0), sec=onde, flou=.16, mat=1, dens=1.15)
    rng = np.random.default_rng(8)                      # cloques à la surface
    for i in range(11):
        a, z = rng.uniform(0, 6.28), rng.uniform(.12, .84); r = np.interp(z, [.05, .34, .6, .82, .95], [.62, .55, .47, .33, .17]); s_ = rng.uniform(.035, .085); w = B.poids(np.array([[0, 0, z]]), ['Racine', 'Milieu', 'Haut'], .16)
        p = B.boule((math.sin(a) * r * .97, -math.cos(a) * r * .97, z), (s_, s_, s_ * .9), 'Racine', 10, 7, zone=GEL, mat=1); p['W'] = {k: np.full(len(p['V']), v[0]) for k, v in w.items()}
    B.loft([(.26, -.12, .43), (.42, -.25, .52), (.57, -.44, .57), (.67, -.68, .51), (.70, -.90, .41), (.70, -1.0, .37)], [.13, .115, .09, .085, .125, 0], b, 14, 14, zone=BRAS, mir=True, mat=1, flou=.10, fantome=True)
    # contenu
    n = 'Noyau'; B.loft([(0, .17, .62), (0, .10, .665), (0, -.02, .675), (0, -.12, .63), (0, -.16, .56)], [(.05, .05), (.125, .115), (.142, .125), (.115, .105), (.070, .055)], n, 16, 12, zone=CRANE, dens=1.3)
    B.boule((.075, -.115, .565), (.045, .045, .035), n, 8, 6, zone=CRANE, mir=True); B.loft([(0, -.03, .515), (0, -.12, .485), (0, -.165, .49)], [(.080, .035), (.066, .030), (.035, .022)], n, 12, 6, zone=CRANE)
    for x in (.012, .036, .058): B.griffe((x, -.165 + x * .5, .535), (x, -.170 + x * .5, .500), (0, 0, 0), .012, n, 5, 3, zone=CRANE, mir=True); B.griffe((x, -.160 + x * .5, .485), (x, -.165 + x * .5, .520), (0, 0, 0), .010, n, 5, 3, zone=CRANE, mir=True)
    def femur(a, b_, r):
        a, b_ = np.array(a), np.array(b_); d = b_ - a; B.loft([a, a + d * .12, a + d * .5, a + d * .88, b_], [r * 1.5, r * 1.1, r * .75, r * 1.1, r * 1.5], n, 8, 9, zone=OS_, haut=(.3, .2, 1)); s_ = norm(np.cross(d, [0, .3, 1.])) * r
        for e in (a, b_): B.boule(e + s_, (r * 1.2,) * 3, n, 7, 5, zone=OS_); B.boule(e - s_, (r * 1.2,) * 3, n, 7, 5, zone=OS_)
    femur((-.30, -.10, .24), (.02, .16, .32), .024); femur((.32, .08, .22), (.14, -.20, .30), .021)
    for i in range(3): B.griffe((-.05 + i * .07, .22, .30 + i * .03), (.18 + i * .05, .02, .22 + i * .05), (.10, .12, .02), .015, n, 6, 6, zone=OS_)
    d = norm([-.30, .10, .95]); o = np.array([-.18, .12, .30])      # épée rouillée, garde et pommeau
    B.loft([o, o + d * .30, o + d * .52, o + d * .60], [(.032, .008), (.030, .008), (.024, .007), (0, 0)], n, 6, 7, zone=LAME, haut=(0, 1, 0)); g = norm(np.cross(d, [0, 1, 0])); B.loft([o - g * .085, o, o + g * .085], [.012, .016, .012], n, 7, 5, zone=GARDE); B.loft([o, o - d * .13], [.013, .013], n, 7, 3, zone=GARDE); B.boule(o - d * .15, (.024,) * 3, n, 8, 6, zone=GARDE)
    B.boule((.05, .06, .42), (.12, .11, .10), n, 12, 9, zone=NOYAU, sec=lambda a, t: 1 + .10 * np.sin(a * 3 + t * 9))
    for i in range(14): a, r, z = rng.uniform(0, 6.28), rng.uniform(.12, .40), rng.uniform(.12, .80); q = rng.uniform(.010, .026); B.boule((math.sin(a) * r * (1.05 - z * .6), math.cos(a) * r * (1.05 - z * .6), z), (q,) * 3, 'Milieu' if z > .3 else 'Racine', 7, 5, zone=BULLE)
    B.attache.update(tete='Haut', torse='Milieu', bouche='Noyau', dos='Haut', sol='Racine', main_d='Bras3.R', main_g='Bras3.L')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 4, 4, 3); g = (z == GEL) | (z == BRAS); T.gel = g; T.ao = np.where(g, .45 + .55 * doux(-.02, .22, P[:, 2]), T.ao).astype(f32); d1, d2, T.cel = cellules(P + T.q[:, None] * .03, 11, 3); T.bulle = doux(.34, .28, d1) * (T.cel > .55); T.anneau = doux(.07, .0, np.abs(d1 - .30)) * (T.cel > .55)
    T.coul = np.abs(bruit(P, (6, 6, 1.6), 5)); h = np.where(g, .010 * T.q + .008 * T.bulle * np.sqrt(np.clip(1 - (d1 / .34)**2, 0, 1)) + .006 * doux(.25, .0, T.coul), 0)
    T.fis = doux(.05, .0, np.abs(bruit(P, 16, 6))); return (h + (~g) * (.002 * bruit(P, 40, 7) - .002 * T.fis * ((z == CRANE) | (z == OS_)))).astype(f32)

#            fond       corps      clair      bord lumineux  noyau
TEINTES = {'vert':  ('#1f4a1c', '#5fa32f', '#c3dc5a', '#e8f59a', '#eaff7a'),
           'ambre': ('#6b2c0a', '#d07a1a', '#f7bb4a', '#ffe59a', '#ffd257'),
           'vase':  ('#1c2a22', '#4b5f42', '#94a26a', '#c3cc92', '#9ee06a'),
           'givre': ('#1e4460', '#5fa3c4', '#b8e2ea', '#eafcff', '#a8f0ff')}
def couleurs(T, te):
    fond, corps, clair, bl, noy = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); un = np.ones((n, 1), f32); g = T.gel; ha = P[:, 2] + T.q * .14
    c = mel(hexa(fond) * un, hexa(corps), doux(.02, .42, ha)); c = mel(c, hexa(clair), doux(.45, 1.0, ha) * .75); c = mel(c, hexa(fond), doux(.25, .0, T.coul) * .30); c = mel(c, hexa(bl), T.anneau * .55 + T.bulle * .22 + doux(.05, .015, P[:, 2]) * .5); c = mel(c, hexa(clair), (z == BRAS) * doux(.4, 1, T.t) * .6)
    c = mel(c, hexa(fond), g * doux(-.4, -.8, T.N[:, 2]) * .9); alpha = np.where(g, np.clip(.64 + .26 * doux(.45, .02, ha) - .16 * T.bulle + .12 * T.anneau + .10 * doux(.25, 0, T.coul), .42, .95), 1.)
    o = (z == CRANE) | (z == OS_); os_ = mel(hexa('#c9b98c') * un, hexa('#6f5a3a'), T.fis * .7 + doux(.0, .5, -T.q) * .5); ax = np.abs(P[:, 0]); orb = doux(.043, .036, np.hypot(ax - .058, (P[:, 2] - .615) * 1.1)) * (P[:, 1] < -.05); nez = doux(.020, .014, np.hypot(ax * 1.3, P[:, 2] - .565)) * (P[:, 1] < -.10); os_ = mel(os_, hexa('#1c120c'), (np.maximum(orb, nez)) * (z == CRANE)); os_ = mel(os_, hexa(corps), .22); c = liste(o, os_, c)
    c = liste(z == LAME, mel(mel(hexa('#8b8f8e') * un, hexa('#7a4526'), doux(-.1, .4, bruit(P, 22, 9))), hexa(corps), .2), c); c = liste(z == GARDE, mel(hexa('#a87a34') * un, hexa('#4a3018'), doux(-.2, .4, bruit(P, 30, 9))), c); c = liste(z == NOYAU, hexa(noy) * (.65 + .3 * T.q)[:, None], c); c = liste(z == BULLE, mel(hexa(bl) * un, hexa(corps), .2), c)
    c = np.where(g[:, None], finir(T, c, T.h, .03, .6, ombre=fond, ao=.5, haut=.12, arete=.4), finir(T, c, T.h, .006, 1., ao=.5)); pup = doux(.017, .010, np.hypot(ax - .056, P[:, 2] - .612)) * (P[:, 1] < -.05) * (z == CRANE)
    emi = np.where(g[:, None], hexa(corps) * hexa(corps) * (.10 + .16 * doux(.35, .9, ha) + .22 * T.anneau)[:, None], 0) + np.where((z == NOYAU)[:, None], hexa(noy) * .55, 0) + hexa(noy) * (pup * .8)[:, None] + np.where((z == BULLE)[:, None], hexa(bl) * .15, 0)
    return dict(col=c, emi=emi.astype(f32), rug=np.where(g, .20 + .10 * np.abs(T.q), np.where(z == LAME, .45, .7)).astype(f32), metal=((z == LAME) * .6 + (z == GARDE) * .7).astype(f32), alpha=alpha.astype(f32))

def clips(B):
    def forme(p, e, px=0, pz=0, lag=0, tor=0):
        """e > 0 écrase (et élargit), e < 0 étire ; px = penche (+ vers l'avant) ; lag = retard du haut"""
        z = 1 - e; xy = 1 / math.sqrt(max(z, .2)); p.s('Racine', xy, xy, z); p.r('Milieu', px, pz, tor).r('Haut', px + lag, pz, tor); p.r('Noyau', px * .5 + lag * .5, pz * .6, tor); p.l('Noyau', 0, 0, -.30 * e)
    def bras(p, g=0, d=0, xg=0, zg=0, xd=0, zd=0):
        for c, a, x, z in (('L', g, xg, zg), ('R', d, xd, -zd)): a = max(a, .02); p.s('Bras1.' + c, a, a, a); [p.r(f'Bras{i}.{c}', x * k, 0, z * k) for i, k in ((1, .6), (2, 1), (3, 1))]
    def repos(p, t, k): forme(p, .035 * S(k), 2.5 * S(k, .2), 2.5 * S(k, .45), 3 * S(k, .05)); p.l('Noyau', .02 * S(k), 0, .03 * S(k, .25)).r('Noyau', 0, 0, 14 * S(k, .1)); bras(p)
    B.clips['repos'] = (2.6, repos)
    def marche(p, t, k): e = S(k, .25); forme(p, .10 * e, 7 * S(k), 3 * S(k, .5), -8 * S(k, .15)); p.l('Racine', 0, .05 * S(k), 0); p.l('Noyau', 0, .09 * S(k, .1), .02 * e); bras(p)
    B.clips['marche'] = (1.0, marche)
    def course(p, t, k):        # bonds : écrasement, détente, étirement en l'air, choc
        h = math.sin(math.pi * min(max((k - .30) / .52, 0), 1)); e = C(k, (0, .16), (.18, .30), (.32, -.22, 'a'), (.62, -.10), (.80, -.14), (.90, .30, 'v'), (1, .16)); p.l('Racine', 0, 0, .42 * h); forme(p, e, C(k, (0, 4), (.18, 12), (.35, 16), (.7, -10), (1, 4)), 0, C(k, (0, 0), (.18, 8), (.4, -14), (.75, 10), (.92, 14, 'v'), (1, 0))); p.l('Noyau', 0, 0, .42 * h + .07 * C(k, (0, 0), (.3, -1), (.6, 1), (.9, -1), (1, 0))); bras(p)
    B.clips['course'] = (.72, course)
    def fouet(p, t, k):         # pseudopode qui jaillit et fouette
        e = C(t, (0, 0), (.36, 1), (.48, -1, 'a'), (.64, -.7), (1., 0)); r, a = max(e, 0), max(-e, 0); forme(p, .16 * r - .10 * a, -14 * r + 20 * a, 6 * r - 6 * a, -10 * r + 12 * a, -14 * r + 20 * a); bras(p, 0, C(t, (0, 0), (.14, .35), (.36, .85), (.48, 1.35, 'a'), (.62, 1.1), (.9, .1), (1, 0)), 0, 0, C(t, (0, 0), (.36, -26), (.48, 14, 'a'), (1, 0)), C(t, (0, 0), (.36, -36), (.50, 34, 'a'), (.64, 40), (1, 0)))
    B.clips['attaque1'] = (1.0, fouet)
    def etau(p, t, k):          # deux pseudopodes qui claquent devant
        e = C(t, (0, 0), (.42, 1), (.54, -1, 'a'), (.70, -.8), (1.15, 0)); r, a = max(e, 0), max(-e, 0); forme(p, .20 * r - .12 * a, -16 * r + 22 * a, 0, -12 * r + 14 * a); g = C(t, (0, 0), (.16, .4), (.42, 1.0), (.54, 1.35, 'a'), (.70, 1.2), (1.0, .1), (1.15, 0)); w = C(t, (0, 0), (.42, -34), (.55, 30, 'a'), (.7, 34), (1.15, 0)); bras(p, g, g, -8 * r, w, -8 * r, w)
    B.clips['attaque2'] = (1.15, etau)
    def bond(p, t, k):          # s'écrase, bondit très haut, retombe en flaque
        z = C(t, (0, 0), (.36, 0), (.62, 1.15, 'v'), (.70, 1.18), (.88, 0, 'a'), (1.4, 0)); p.l('Racine', 0, 0, z); forme(p, C(t, (0, 0), (.32, .42), (.42, -.34, 'a'), (.66, .02), (.84, -.24), (.93, .52, 'v'), (1.10, -.08), (1.24, .06), (1.4, 0)), C(t, (0, 0), (.32, 6), (.42, -8), (.9, 0)), 0, C(t, (0, 0), (.44, -10), (.70, 8), (.95, 14, 'v'), (1.1, -6), (1.4, 0))); p.l('Noyau', 0, 0, z + C(t, (0, 0), (.44, -.10), (.68, .10), (.93, -.10, 'v'), (1.1, .06), (1.4, 0))); bras(p)
    B.clips['saut_attaque'] = (1.4, bond)
    def crache(p, t, k): e = C(t, (0, 0), (.50, 1), (.60, -1, 'a'), (.78, -.6), (1.15, 0)); r, a = max(e, 0), max(-e, 0); forme(p, .22 * r - .16 * a, -12 * r + 24 * a, 0, -18 * r + 26 * a); g = 1 + .28 * r - .10 * a; p.s('Haut', g, g, g).s('Noyau', 1 + .15 * r, 1 + .15 * r, 1 + .15 * r); p.l('Noyau', 0, .06 * r - .14 * a, .05 * r); bras(p)
    B.clips['souffle'] = (1.15, crache)
    def touche(p, t, k): v = math.exp(-t * 6) * math.cos(t * 26); f = 1 - t / .5; forme(p, .20 * v * f, -18 * v * f, 8 * v * f, -12 * math.exp(-t * 6) * math.sin(t * 26) * f); p.l('Noyau', 0, .07 * v * f, 0); bras(p)
    B.clips['touche'] = (.5, touche)
    def mort(p, t, k):          # gonfle, éclate et s'étale ; le crâne finit posé dans la flaque
        z = C(t, (0, 1), (.22, 1.16, 'v'), (.34, 1.10), (.60, .20, 'a'), (.72, .26, 'v'), (1.0, .13), (1.5, .10)); xy = C(t, (0, 1), (.22, .92, 'v'), (.60, 1.40, 'a'), (1.0, 1.55, 'v'), (1.5, 1.60)); p.s('Racine', xy, xy, z); f = doux(.34, .70, t)
        p.r('Milieu', 5 * math.sin(t * 9) * (1 - f)); p.l('Noyau', 0, -.04 * f, C(t, (0, 0), (.22, .07, 'v'), (.62, -.40, 'a'), (.72, -.35, 'v'), (.84, -.41, 'a'))); p.r('Noyau', C(t, (0, 0), (.62, 24, 'a'), (.75, 14)), 16 * f, 18 * f); bras(p)
    B.clips['mort'] = (1.5, mort)
    def etourdi(p, t, k): forme(p, .16 + .04 * S(k, 0, 2), 9 * S(k), 9 * S(k, .25), 7 * S(k, -.1)); p.r('Noyau', 0, 20 * S(k), 30 * S(k, .2)); bras(p)
    B.clips['etourdi'] = (1.5, etourdi)
    def rugit(p, t, k): e = C(t, (0, 0), (.30, -.5), (.48, 1, 'v'), (1.0, 1), (1.3, 0)); v = math.sin(t * 40) * max(e, 0); forme(p, -.20 * e + .02 * v, -8 * e, 2 * v, 3 * v); g = .75 * max(e, 0); bras(p, g, g, -30 * g + 4 * v, -20 * g, -30 * g - 4 * v, -20 * g); p.s('Noyau', 1 + .15 * max(e, 0), 1 + .15 * max(e, 0), 1 + .15 * max(e, 0))
    B.clips['rugit'] = (1.3, rugit)
    def apparait(p, t, k):      # suinte du sol en flaque, puis se dresse
        z = C(t, (0, .04), (.35, .10), (.80, 1.22, 'v'), (.98, .86), (1.15, 1.05), (1.3, 1)); xy = C(t, (0, .25), (.35, 1.45, 'v'), (.80, .88), (.98, 1.08), (1.15, .97), (1.3, 1)); p.s('Racine', xy, xy, z); q = C(t, (0, 0), (.35, .2), (.8, 1)); p.s('Noyau', *(max(q, .01),) * 3); p.l('Noyau', 0, 0, -.42 * (1 - q) + .10 * (z - 1) * q); p.r('Noyau', 0, 0, 160 * (1 - q)); bras(p)
    B.clips['apparait'] = (1.3, apparait)

FICHE = dict(alias={'sprint': 'course', 'attaque3': 'saut_attaque', 'morsure': 'attaque1', 'balayage': 'attaque2', 'lourde': 'saut_attaque', 'frappe_sol': 'saut_attaque', 'dash': 'saut_attaque', 'charge': 'saut_attaque', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'lance_sort': 'souffle', 'jette': 'souffle'}, height=1.0, allures={'marche': 1.1, 'course': 4}, emissif=1.5, voile='coque', ao=.12, relief=1.0)
