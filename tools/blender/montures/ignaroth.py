# Ignaroth, dragon noir du trône de cendre : la charpente de dragon_forme alourdie, cornes brisées, voilures déchirées, braise dans les fissures.
from dragon_forme import *
from dragon_peinture import *
from dragon_anim import *

def muscles(P, T):
    """volumes propres à la bête : garrot bossu, pectoraux, jabot, mollets"""
    return [(Oeuf(P((.10, -.42, 2.30)), P((.24, .50, .20)), rot((1, 0, 0), 10)), .16, 'Thorax', .1), (Oeuf(P((.24, -.80, 1.50)), P((.26, .40, .34))), .14, 'Thorax', .1),
            (Oeuf(P((.06, -1.62, 2.00)), P((.16, .46, .20)), rot((1, 0, 0), -34)), .14, 'Cou1', .1), (Oeuf(P((.44, .62, 1.24)), P((.19, .25, .28))), .12, 'Cuisse.L', .08), (Oeuf(P((.56, -.50, .92)), P((.13, .16, .24))), .08, 'AvantBras.L', .06)]

def forme_ignaroth(T, O, L):
    """tête bestiale : chanfrein court et bosselé, arcades en surplomb, mâchoire de broyeur"""
    S = Sculpture(); p = S.plus
    p(O((0, .08, .07), (.20, .26, .18)), 0, paire=False); p(T([(0, -.20, .02), (0, .08, .04)], [(.19, .20), (.20, .20)]), .06, paire=False)
    p(T([(0, .22, .075), (0, .46, .060), (0, .70, .048), (0, .87, .026), (0, .97, -.004)], [(.175, .135), (.146, .115), (.128, .100), (.116, .084), (.084, .052)]), .05, paire=False)
    p(T([(0, .28, .165), (0, .50, .150), (0, .70, .128), (0, .86, .085)], [(.042, .034), (.040, .036), (.044, .036), (.032, .024)]), .035, paire=False)
    p(O((.062, .900, .062), (.044, .072, .044)), .025); p(O((.082, .940, .070), (.019, .034, .017), rot((0, 0, 1), -20)), .010, creuse=True)
    p(T([(.082, .57, .125), (.140, .44, .158), (.186, .29, .180), (.190, .09, .205), (.160, -.08, .215)], [.024, (.044, .034), (.054, .042), (.052, .046), .052]), .028)
    p(T([(.110, .64, -.018), (.150, .44, -.012), (.195, .24, -.004), (.210, .04, .010)], [.030, .042, .052, .048]), .04); p(O((.160, .05, -.080), (.075, .17, .110)), .06)
    p(O((.196, .350, .078), (.058, .076, .044), rot((0, 0, 1), 16)), .020, creuse=True); p(O((0, .60, -.150), (.40, .56, .072)), .012, paire=False, creuse=True)
    p(T([(.060, .950, -.050), (.100, .84, -.062), (.120, .64, -.068), (.142, .42, -.076), (.164, .20, -.076)], [.022, .025, .023, .024, .026]), .018); p(O((0, .955, -.045), (.036, .044, .040)), .02, paire=False)
    J = Sculpture(); p = J.plus
    p(T([(.142, .02, -.105), (.148, .16, -.145), (.126, .42, -.152), (.100, .70, -.146), (.064, .885, -.128)], [(.044, .068), (.046, .058), (.038, .047), (.034, .042), (.038, .042)]), .02)
    p(T([(0, .10, -.180), (0, .42, -.188), (0, .72, -.174), (0, .895, -.146)], [(.135, .036), (.115, .034), (.088, .032), (.052, .036)]), .035, paire=False); p(O((0, .84, -.200), (.030, .070, .052), rot((1, 0, 0), 25)), .02, paire=False)
    return S, J

G = dict(K=1.6, faces=3300, faces_tete=1250, vx=.032, ecaille=1.45, tempo=1.25, coupe=1.95, rabat=125,
    echine=[(-2.75, 2.62, .185, .195), (-2.45, 2.66, .215, .24), (-2.12, 2.57, .245, .285), (-1.80, 2.37, .285, .35), (-1.48, 2.14, .355, .435), (-1.15, 1.95, .445, .54), (-.75, 1.82, .54, .66), (-.30, 1.73, .60, .72), (.15, 1.69, .54, .63),
            (.55, 1.69, .42, .49), (.95, 1.66, .42, .47), (1.35, 1.57, .34, .385), (1.95, 1.40, .25, .275), (2.75, 1.18, .19, .205), (3.6, .98, .14, .15), (4.5, .86, .095, .102), (5.4, .84, .055, .06), (6.1, .88, .03, .034)],
    cou=[(-1.30, 1.98), (-1.58, 2.17), (-1.86, 2.37), (-2.10, 2.53), (-2.36, 2.63), (-2.56, 2.655), (-2.70, 2.64)],
    queue=[(1.18, 1.61), (1.62, 1.49), (2.12, 1.35), (2.65, 1.205), (3.2, 1.07), (3.75, .95), (4.3, .88), (4.9, .845), (5.5, .845), (6.1, .88)],
    corps=(.32, 1.67), thorax=(-.35, 1.75),
    epaule=(.24, -.62, 2.00), av=[(.48, -.74, 1.46), (.64, -.42, 1.02), (.62, -.72, .46), (.63, -.92, .10)], ar=[(.36, .98, 1.56), (.62, .55, 1.02), (.60, 1.18, .55), (.62, 1.00, .10)],
    gav=(1.85, 1.75), gar=(1.70, 1.65), doigt=.42, griffe=.27, plus=muscles, rentre=(((-.08, .34, .80), 92, 30), ((-.08, 1.05, .98), 96, 26)),
    aile=dict(S=(.38, -.18, 2.12), E=(1.46, .22, 2.50), W=(2.98, -.64, 2.70), r=(.175, .130, .088), dechire=.13, pouce=1.7,
              D=[[(4.50, -.72, 2.82), (5.80, -.22, 2.76), (6.55, .68, 2.54)], [(4.24, .06, 2.84), (5.22, 1.08, 2.72), (5.62, 2.26, 2.44)], [(3.72, .48, 2.78), (4.26, 1.62, 2.62), (4.26, 2.84, 2.32)], [(3.04, .58, 2.66), (2.98, 1.62, 2.48), (2.76, 2.68, 2.20)]], flanc=(.34, 1.20, 1.78), feston=.24),
    tete=dict(o=(0, -2.62, 2.64), pique=11, e=1.38, forme=forme_ignaroth, oeil=(.152, .335, .080), re=.044, vx=.0125, profil=[.165, .158, .136, .112, .092, .055],
        haut=[(.925, .066, .115, .018), (.865, .094, .070, .014), (.795, .108, .135, .020), (.725, .113, .064, .013), (.655, .118, .056, .013), (.585, .124, .066, .013), (.515, .131, .050, .012), (.445, .138, .046, .012), (.375, .145, .040, .011)], hl=-.070,
        bas=[(.870, .054, .105, .017), (.815, .070, .050, .012), (.750, .084, .064, .013), (.680, .092, .052, .012), (.610, .099, .048, .011), (.540, .106, .044, .011), (.470, .112, .040, .010)], hb=-.120,
        langue=[(0, .12, -.140), (0, .40, -.132), (0, .64, -.124), (0, .82, -.108)], joue=((.160, .134, -.078), (.150, .130, -.124), .40),
        collerette=[(.200, .04, .095), (.215, .00, .010), (.190, .00, -.075)], collerette2=[(.46, -.44, .25), (.53, -.46, .02), (.43, -.36, -.22)],
        # la grande corne gauche est cassée au ras, la droite a perdu sa pointe ; la corne du nez n'est plus qu'un moignon
        cornes=[([(.105, .13, .120), (.190, -.10, .275), (.285, -.34, .340)], [.088, .082, .066], 9, 9, 1), ([(.105, .13, .120), (.190, -.10, .275), (.300, -.42, .345), (.395, -.74, .300), (.440, -.98, .180)], [.088, .082, .064, .046, .028], 9, 14, -1),
                ([(.150, .06, .085), (.270, -.14, .120), (.350, -.34, .080), (.385, -.52, .020)], [.052, .045, .030, 0], 7, 8), ([(.0, .74, .120), (.0, .715, .220), (.0, .675, .280)], [.046, .036, .026], 7, 6, 1),
                ([(.200, .18, -.020), (.265, .06, -.050), (.320, -.09, -.060)], [.036, .026, 0], 6, 5), ([(.150, .34, .165), (.196, .23, .255), (.205, .12, .300)], [.030, .021, 0], 6, 5), ([(.118, .47, .140), (.146, .39, .215), (.150, .31, .245)], [.022, .015, 0], 5, 4),
                ([(.135, .20, -.165), (.165, .12, -.235), (.170, .02, -.275)], [.026, .018, 0], 5, 4)]))
VUES = [(35, 14), (90, 2), (0, 5), (150, 22), (-60, 50), (90, 88), (90, 4, (0, -5.0, 4.2), 3.6), (40, 20, (0, -1.6, 3.0), 5.0), (-60, 12, (0, -4.6, 4.2), 3.8)]
FICHE = dict(texture=1024, height=5.2, emissif=2.2, allures={'marche': 2.0, 'course': 8.7, 'vol': 30, 'plane': 34, 'pique': 48},
             alias={'attaque1': 'griffe', 'attaque2': 'griffe_g', 'balayage': 'battement', 'saut_attaque': 'decollage', 'sprint': 'course', 'dragon_sol': 'repos', 'dragon_vol': 'freinage', 'rugit': 'rugissement', 'cri': 'rugissement', 'incante': 'charge', 'apparait': 'atterrissage', 'surplace': 'freinage', 'souffle_canal': 'souffle'})

def construire(B):
    k = G['K']; squelette(B, G); E = B.echine = Echine(G); corps(B, G, E); tete(B, G); pattes_doigts(B, G); aile(B, G, E); queue_fine(B, E, G, 18, 11); gouvernail(B, E, G, 1.0, .52)
    # échine hérissée : grandes lames du cou à la queue, puis deux rangs plus courts sur les flancs du garrot
    n = 23; s0, s1 = .30 * k, E.s[-1] - 1.0 * k; x = np.linspace(0, 1, n); lames(B, E, G, [(s0 + (s1 - s0) * q, .20 + .26 * math.sin(math.pi * min(1, q * 1.5 + .06))**1.3 * (1 - .45 * q) + .05 * (i % 2), .20 - .09 * q) for i, q in enumerate(x)])
    surf = Surface(B.peau)
    for y, a, H in [(-1.25, 146, .20), (-.92, 142, .25), (-.58, 140, .27), (-.24, 143, .24), (.66, 142, .19), (.98, 140, .21), (1.30, 142, .18)] + [(-1.75, 138, .15), (-2.05, 138, .13)]:
        z = float(np.interp(y * k, E.C[:, 1], E.C[:, 2])); r = math.radians(a); o, nr = surf.vers((0, y * k, z), (math.sin(r), 0, -math.cos(r))); w = surf.poids(np.array([o])); p = B.griffe(o - nr * .05 * k, o + (nr * H + np.array([0, H * .75, 0])) * k, np.array([0, -.04, .05]) * k, (.055 * k, .085 * k), 'Corps', 5, 4, zone=CORNE, mir=True, dens=.75); p['W'] = {n_: np.full(len(p['V']), v[0]) for n_, v in w.items()}
    # ergots des coudes et des jarrets
    for q, os_, d in ((G['av'][1], 'AvantBras.L', (.05, .30, .10)), (G['ar'][2], 'Metatarse.L', (.03, .27, .11))): q = np.array(q) * k; B.griffe(q + np.array([0, .04, 0]) * k, q + np.array(d) * k, np.array([0, 0, .03]) * k, .055 * k, os_, 6, 5, zone=CORNE, mir=True, dens=.75)

BRAISE = [hexa(c) for c in ('#7a1206', '#ff4a0c', '#ffc04a')]
TEINTES = {'noir': dict(dos='#0f0e11', flanc='#29262a', clair='#6d6460', ventre='#5a4a40', ventre2='#2c2422', motif='#08070a', accent='#7d6a5e', memb=('#160a0b', '#4a1613', '#8a2c18'), veine='#0c0506', oeil=('#ffd23a', '#ff4a10'), corne=('#141113', '#7c6f60'), tapis=('#000000', '#000000'), griffe='#5d5348', ombre='#1d1a26', regard=1.)}

def craquelures(P, pas, graine):
    """distance au bord des cellules d'un pavage irrégulier (Voronoï) : des fissures anguleuses, comme une croûte de lave"""
    tab = np.random.default_rng(graine).random((4096, 3)).astype(f32); q = (P / pas).astype(f32); c0 = np.floor(q).astype(np.int64); voisins = [np.array(v) for v in np.ndindex(3, 3, 3)]
    def germe(v): c = c0 + v - 1; return c + tab[(c[:, 0] * 73856093 ^ c[:, 1] * 19349663 ^ c[:, 2] * 83492791) & 4095]
    d1 = np.full(len(q), 9., f32); g1 = np.zeros_like(q)
    for v in voisins: g = germe(v); d = ((g - q)**2).sum(1); m = d < d1; d1[m] = d[m]; g1[m] = g[m]
    bord = np.full(len(q), 9., f32)
    for v in voisins: g = germe(v); e = g - g1; l = np.sqrt((e * e).sum(1)); m = l > 1e-4; bord[m] = np.minimum(bord[m], (((g[m] + g1[m]) / 2 - q[m]) * e[m]).sum(1) / l[m])
    return bord * pas

def relief(T):
    h = relief_dragon(T, G); k = G['K']; z = T.zone; P = T.P; sym = P * [0, 1, 1] + np.abs(P * [1, 0, 0]); n = len(P)
    # la croûte se fend au poitrail, à la gorge, aux flancs, à la naissance des ailes et le long des mâchoires
    foyer = np.zeros(n, f32)
    for c, r, a in (((.0, -1.05, 1.45), 1.10, 1.), ((.0, -1.75, 2.0), .80, 1.), ((.35, .10, 1.55), .95, .9), ((.0, -2.30, 2.45), .60, .85), ((.45, .75, 1.40), .70, .85), ((.45, -.55, 1.7), .75, 1.), ((0, 1.7, 1.45), .8, .7), ((.6, -.1, 2.2), .5, .7)): d = np.linalg.norm(sym - np.array(c) * k, axis=1) / (r * k); foyer = np.maximum(foyer, a * doux(1., .25, d))
    te = (z == TETE) | (z == MACH); foyer = np.where(te, .62 * doux(.95, .55, T.f), foyer); foyer = np.clip(foyer + .45 * bruit(P, 1.5 / k, 34), 0, 1) * doux(.0, .25, foyer); m = np.nonzero(((z == PEAU) | (z == AILE) | te) & (foyer > .05))[0]
    p = P[m] + np.stack([fbm(P[m], 1.6 / k, 3, 40 + i) for i in range(3)], 1) * .10 * k; e = np.where(te[m], .55, 1.); f = foyer[m]; vie = .62 + .5 * bruit(P[m], 2.4 / k, 44)
    g, q = np.zeros(len(m), f32), np.zeros(len(m), f32)
    for tete_ in (False, True):
        i = te[m] == tete_; t = .55 if tete_ else 1.; g[i] = craquelures(p[i], .58 * k * t, 7) / (k * t); q[i] = craquelures(p[i], .21 * k * t, 8) / (k * t)
    grand = doux(.024, .004, g / (.45 + .55 * f)) * doux(.12, .40, f); petit = doux(.0105, .002, q) * doux(.45, .80, f) * .8; x = np.maximum(grand, petit) * np.clip(vie, 0, 1); T.fis, T.lueur = np.zeros(n, f32), np.zeros(n, f32); T.fis[m] = x; T.lueur[m] = np.maximum(doux(.11, .01, g) * doux(.2, .6, f), doux(.05, .0, q) * doux(.5, .9, f) * .7) * np.clip(vie, 0, 1)
    T.joint = np.clip(np.where(T.id >= 0, doux(.30, .02, T.u), 0) + np.where(T.ventre > .5, doux(.14, .01, T.pl), 0), 0, 1).astype(f32)
    return (h - T.fis * .014 * k).astype(f32)

def couleurs(T, te):
    c = couleurs_dragon(T, G, TEINTES[te]); r = np.clip(np.maximum(T.fis, T.lueur * T.joint * .55), 0, 1)
    feu = mel(mel(np.broadcast_to(BRAISE[0], (len(r), 3)), BRAISE[1], doux(.10, .60, r)), BRAISE[2], doux(.80, 1., r) * .8); c['col'] = mel(c['col'] * (1 - .40 * T.lueur * (1 - r))[:, None], feu * .55, doux(.1, .5, r))
    # halo de braise sous les écailles, gorge incandescente, veines des ailes qui rougeoient près du bras
    g = T.gu * doux(.55, .05, T.f); v = np.where(T.zone == MEMB, T.veine * doux(.55, .05, T.v) * .8, 0); c['emi'] = np.clip(c['emi'] + feu * (doux(.06, .5, r) * (.30 + .70 * r))[:, None] + BRAISE[0] * (T.lueur * .35)[:, None] + BRAISE[1] * (g * .7)[:, None] + BRAISE[0] * v[:, None], 0, 1).astype(f32); return c

def clips(B):
    k = G['K']; B.attache.update(tete='Tete', torse='Thorax', bouche='Machoire', dos='Thorax', sol='Racine', main_d='Main.R', main_g='Main.L', aile_d='D13.R', aile_g='D13.L', queue='Queue9')
    s = clips_communs(B, G); clip = lambda nom, d, fn: B.clips.__setitem__(nom, (round(d * IPS) / IPS, fn)); W = lambda x: math.sin(2 * math.pi * x); veille = lambda i, u, t: (C(u, (0, 3), (.5, 1), (1, -3)), 0, (1.2 + 4 * u) * math.sin(1.9 * t - i * .55))
    COU0 = [-3, -2, 0, 1, 2, 2]
    # ── corps à corps ; l'impact tombe au temps annoncé par le combat (secondes)
    def morsure(p, t, kk):
        a = C(t, (0, 0), (.62, 1), (.74, 1), (.90, 0, 'a')); f = C(t, (0, 0), (.74, 0), (.90, 1, 'a'), (1.02, .95), (1.35, 0)); s.tronc(p, y=.16 * a - .42 * f, z=.02 * a - .22 * f, tang=-5 * a + 8 * f, flex=-3 * a + 4 * f); s.appuis(p)
        s.cou(p, -34 * a + 26 * f, 10 * a, 0, [x + y * a + w * f for x, y, w in zip(COU0, (-12, -8, 0, 8, 14, 16), (2, 4, 2, -4, -8, -10))]); p.r('Tete', 4 + 22 * a - 16 * f, 0, -8 * a + 10 * f * math.sin((t - .9) * 22) * (t > .92)); s.aile(p, 1 - .34 * a - .22 * f, leve=16 * a + 8 * f, avance=6 * a, coude=5 * a)
        s.queue(p, lambda i, u: tuple(x + y for x, y in zip(veille(i, u, t), (-3 * a + 2 * f, 0, 3 * f * math.sin(8 * t - i * .6))))); s.face(p, C(t, (0, 2), (.60, 12), (.84, 34), (.905, 0, 'a'), (1.0, 3), (1.35, 2)), 22 * a, -10 + 34 * a)
    clip('morsure', 1.35, morsure)
    def griffe(c, ti, d):
        o = 'R' if c == 'L' else 'L'; g = 1 if c == 'L' else -1
        def f(p, t, kk):
            a = C(t, (0, 0), (ti - .24, 1), (ti - .14, 1), (ti, 0, 'a')); b = C(t, (0, 0), (ti - .14, 0), (ti + .03, 1, 'a'), (ti + .16, .9), (d, 0)); s.tronc(p, y=.10 * a - .26 * b, z=.14 * a - .10 * b, tang=-15 * a + 3 * b, roul=9 * g * a - 6 * g * b, lac=16 * g * a - 22 * g * b, tors=6 * g * a - 9 * g * b); s.appuis(p, [('Av', c)])
            s.patte(p, 'Av', c, (.34 * a - .62 * b, .05 * a - .62 * b, 1.10 * a + .16 * b * (1 - b) * 4 + .12 * b), 62 * a - 18 * b, -46 * a + 20 * b); s.cou(p, -8 * a + 13 * b, -12 * g * a + 20 * g * b, 0, COU0); p.r('Tete', 4 + 4 * a - 4 * b, 4 * g * a, -4 * g * a + 6 * g * b)
            s.aile(p, 1 - .55 * a - .35 * b, leve=26 * a + 6 * b, avance=5 * a, coude=6 * a - 3 * b, cote=c); s.aile(p, 1 - .38 * a - .30 * b, leve=14 * a + 12 * b, coude=4 * a, cote=o); s.queue(p, lambda i, u: tuple(x + y for x, y in zip(veille(i, u, t), (0, 0, (-4 * a + 6 * b) * g * (1 - .3 * u))))); s.face(p, C(t, (0, 2), (ti - .2, 16), (ti + .1, 22), (d, 2)), 20 * a, 10 * a - 10)
        return f
    clip('griffe', 1.25, griffe('R', .80, 1.25)); clip('griffe_g', 1.15, griffe('L', .70, 1.15))
    def queue(p, t, kk):
        a = C(t, (0, 0), (.55, 1), (.70, 1), (1.0, 0)); x = C(t, (0, 0), (.62, 0), (1.10, 1, 's'), (1.4, .0)); lac = -20 * a + 34 * C(t, (0, 0), (.62, 0), (1.02, 1), (1.4, 0)); s.tronc(p, z=-.12 * max(a, x), lac=lac, roul=-4 * a + 6 * x, tang=3 * x, tors=-5 * a + 7 * x); s.appuis(p); s.cou(p, 4, -.8 * lac, 0, COU0); p.r('Tete', 2, 0, -.4 * lac)
        s.aile(p, 1 - .30 * a - .35 * x, leve=12 * a + 14 * x, coude=4 * x)
        def fouet(i, u): r = .055 * i; b = C(t - r, (0, 0), (.50, -1), (.62, -1), (1.02 - .03 * i, 1.15, 'a'), (1.20, .9), (1.42 + .3 * (1 - u), 0)); q = C(t, (1.15, 1), (1.4, 0)); return (C(t - r, (0, 0), (.5, -4), (.95, 3.5), (1.4, 0)) + C(u, (0, 3), (.5, 1), (1, -3)), 0, (12.5 + 4 * u) * b * (q if t > 1.15 else 1))
        s.queue(p, fouet); s.face(p, 6 + 12 * x, 0, 6 * x - 10)
    clip('queue', 1.4, queue)
    def battement(p, t, kk):
        a = C(t, (0, 0), (.62, 1), (.84, 1), (1.12, 0)); b = C(t, (0, 0), (.80, 0), (1.10, 1, 'a'), (1.34, .8), (1.8, 0)); s.tronc(p, z=.24 * a - .14 * b, y=.12 * a - .10 * b, tang=-20 * a + 5 * b, flex=-4 * a + 5 * b)
        for c in 'LR': s.patte(p, 'Ar', c); s.patte(p, 'Av', c, (.06 * a, .02 * a, .52 * a), 34 * a, -26 * a)
        s.cou(p, 14 * a + 12 * b, 0, 0, COU0); p.r('Tete', 4 + 6 * a - 8 * b); q = lambda r: C(t - r, (0, 0), (.62, 1), (.82, 1), (1.12, -1, 'a'), (1.30, -.7), (1.75, 0)); s.aile(p, C(t, (0, 1), (.55, .04), (.7, 0), (1.25, .02), (1.8, 1)), leve=8 + 46 * max(q(0), 0) - 26 * max(-q(0), 0), avance=-16 * max(q(0), 0) + 34 * max(-q(0), 0), vrille=16 * a + 10 * b, coude=-8 * q(.05), poignet=-15 * q(.10), doigts=-10 * q(.15))
        s.queue(p, lambda i, u: ((-5 + 6 * u) * a + 3 * b, 0, 2 * math.sin(4 * t - i * .6))); s.face(p, C(t, (0, 2), (.7, 10), (1.05, 28), (1.4, 18), (1.8, 2)), 0, 24 * a - 10)
    clip('battement', 1.8, battement)
    # ── souffles
    def souffle(p, t, kk):
        a = C(t, (0, 0), (.85, 1), (1.02, 1), (1.22, 0, 'a')); f = C(t, (0, 0), (1.02, 0), (1.24, 1, 'a'), (4.1, 1), (4.7, 0)); v = f * math.sin(t * 41); s.tronc(p, y=.18 * a - .24 * f, z=.10 * a - .20 * f + .006 * v, tang=-9 * a + 5 * f, flex=-5 * a + 2 * f); s.appuis(p)
        s.cou(p, -30 * a + 20 * f + .5 * v, 3 * f * W(t / 1.7), 0, [x + y * a + w * f for x, y, w in zip(COU0, (-10, -6, 0, 7, 12, 14), (6, 6, 2, -4, -8, -10))]); p.r('Tete', 4 + 20 * a - 13 * f + .8 * v, 0, 3 * f * W(t / 1.7 - .1)); s.aile(p, 1 - .42 * a - .52 * f, leve=18 * a + 20 * f + .8 * v, avance=4 * f, vrille=6 * f, coude=5 * a + 2 * f, poignet=3 * f + .6 * v, doigts=.8 * v)
        s.queue(p, lambda i, u: tuple(x + y for x, y in zip(veille(i, u, t), (-2 * a - (2 - 3 * u) * f, 0, (1 + 3 * u) * f * math.sin(5 * t - i * .6))))); p.s('Thorax', *(1 + .035 * a - .015 * f,) * 3); s.face(p, C(t, (0, 2), (.8, 9), (1.05, 4), (1.22, 31, 'v'), (4.1, 29), (4.6, 2)) + v, 10 * f, -10 + 30 * max(a, f))
    clip('souffle', 5.0, souffle)
    def souffle_vol(p, t, kk):
        B.clips['freinage'][1](p, t, (t * 3 / 4.5 * 4 / 3) % 1); f = C(t, (0, 0), (.45, -.6), (.75, 1, 'a'), (3.9, 1), (4.5, 0)); a, f = max(-f, 0), max(f, 0); v = f * math.sin(t * 41); s.cou(p, -16 * a + 26 * f + .4 * v, 9 * f * math.sin((t - .7) * 1.9), 0, [-4 * a + 5 * f, -2 * a + 5 * f, 4 * f, 0, 4 * a - 2 * f, 6 * a - 4 * f]); p.r('Tete', 14 * a - 4 * f + .8 * v); s.face(p, 25 * f + v, 8 * f, 20 * f)
    clip('souffle_vol', 4.5, souffle_vol)
    def charge(p, t, kk):
        """il se gonfle de braise, tremble, puis tout éclate à 3,8 s"""
        a = C(t, (0, 0), (1.4, .8), (3.55, 1), (3.80, 0, 'a')); e = C(t, (0, 0), (3.55, 0), (3.80, 1, 'a'), (4.0, .9), (4.2, .75)); v = a * doux(.8, 3.4, t) * math.sin(t * 47); s.tronc(p, z=-.26 * a + .10 * e + .008 * v, tang=4 * a - 13 * e, flex=8 * a - 6 * e, roul=.5 * v); s.appuis(p); s.cou(p, 26 * a - 20 * e + .6 * v, 0, 0, [x + y * a + w * e for x, y, w in zip(COU0, (8, 6, 2, 2, 4, 6), (-9, -6, 0, 4, 5, 4))]); p.r('Tete', 12 * a - 16 * e + v)
        s.aile(p, C(t, (0, 1), (1.4, .72), (3.55, .82), (3.80, .02, 'a'), (4.2, .04)), leve=8 * a + 36 * e + v, avance=14 * a, vrille=10 * e, coude=4 * e, poignet=5 * e, doigts=3 * e + v); s.queue(p, lambda i, u: (3 * a - 4 * e * (1 - u), 0, (4 + 7 * u) * a * math.sin(3.1 * t - i * .5) + 2 * e)); p.s('Thorax', *(1 + .06 * a + .006 * v,) * 3); s.face(p, 6 * a + 30 * e + .8 * v, 30 * a, -10 - 18 * a + 50 * e)
    clip('charge', 4.2, charge)
    # ── subis
    def touche(p, t, kk):
        a = C(t, (0, 0), (.14, 1, 'v'), (.40, .4), (.9, 0)); s.tronc(p, y=.14 * a, z=-.08 * a, tang=-4 * a, roul=5 * a, lac=7 * a); s.appuis(p); s.cou(p, -15 * a, 18 * a, 10 * a, COU0); p.r('Tete', 4 - 9 * a, 12 * a, 14 * a); s.aile(p, 1 - .28 * a, leve=16 * a, coude=6 * a); s.queue(p, lambda i, u: tuple(x + y for x, y in zip(veille(i, u, t), (0, 0, -7 * a * math.cos(i * .5))))); s.face(p, 24 * a + 2, 45 * a, 30 * a - 10)
    clip('touche', .9, touche)
    AFF = dict(z=-.62, tang=4)                           # affalé : le ventre touche presque terre, pattes écartées
    def affale(p, e, r=0., rl=0.):
        s.tronc(p, z=AFF['z'] * e + .02 * r, tang=AFF['tang'] * e, roul=rl)
        for c in 'LR': s.patte(p, 'Av', c, (.16 * e, -.30 * e, 0), 0, 0, None, 14 * e); s.patte(p, 'Ar', c, (.20 * e, -.06 * e, 0), 0, 0, None, 16 * e)
    def etourdi(p, t, kk):
        r = W(2 * kk); affale(p, .62, r, 2.5 * W(kk)); s.cou(p, 34 + 2.5 * r, 11 * W(kk), 0, [8, 6, 2, -2, -6, -8]); p.r('Tete', -6 + 3 * W(2 * kk - .1), 9 * W(kk - .12), 8 * W(kk - .1)); s.aile(p, .70, leve=-7 + 2 * r, avance=8, vrille=-4, coude=-3, poignet=-4 + r, doigts=-2); s.queue(p, lambda i, u: (C(u, (0, 2.5), (.4, -.5), (1, -2)), 0, (1 + 2 * u) * W(kk - .07 * i))); s.face(p, 13 + 3 * r, 48 + 10 * W(kk), -34)
    clip('etourdi', 2.8, etourdi)
    def mort(p, t, kk):
        a = C(t, (0, 0), (.45, 1, 'v'), (1.0, .7), (1.5, 0)); e = C(t, (0, 0), (.7, .12), (1.45, .8, 'a'), (1.62, 1.0, 'l'), (3.6, 1)); r = C(t, (0, 0), (.9, 0), (1.62, 1, 'a'), (1.8, .92), (3.6, 1)); affale(p, e * (1 + .52 * r), 0, 17 * r); p.l('Corps', -.10 * r * k, -.10 * r * k, 0)
        h = C(t, (0, 0), (.45, -1, 'v'), (.95, -.8), (1.85, 1, 'a'), (2.0, .93), (2.2, 1), (3.6, 1)); m, b = max(-h, 0), max(h, 0); s.cou(p, -26 * m, 10 * m + 26 * b, 14 * m - 12 * b, [x + y * m + w * b for x, y, w in zip(COU0, (-8, -4, 0, 4, 6, 6), (36, 27, 6, -14, -24, -24))]); p.r('Tete', 4 - 12 * m - 12 * b, 10 * m + 14 * b, 8 * b)
        o = C(t, (0, 0), (.5, 1), (1.2, .9), (2.2, .55), (3.6, .5)); s.aile(p, 1 - .85 * o, leve=C(t, (0, 0), (.5, 40), (1.3, 22), (2.05, -21, 'a'), (3.6, -23)), avance=C(t, (0, 0), (1.3, 0), (2.1, 14)), coude=C(t, (0, 0), (.6, -8), (1.6, 6), (2.15, -2), (3.6, -3)), poignet=C(t, (0, 0), (.7, -10), (1.7, 10), (2.25, 1), (3.6, 0)), doigts=C(t, (0, 0), (.8, -6), (1.8, 8), (2.35, 3), (3.6, 2)))
        s.queue(p, lambda i, u: (C(u, (0, 3), (.5, 1), (1, -3)) * (1 - b) + b * C(u, (0, 4.5), (.35, -3.0), (1, -1.6)) - 3 * m, 0, (5 * u + 2) * (1 - b) * math.sin(5 * t - i * .6) + 4.5 * b)); s.face(p, C(t, (0, 2), (.45, 31, 'v'), (1.1, 26), (2.0, 10), (3.6, 12)), C(t, (0, 0), (1.6, 10), (2.7, 82)), C(t, (0, -10), (.4, 26), (2.2, -40)))
    clip('mort', 3.6, mort)
