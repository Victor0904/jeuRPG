# Sire Ossevain, chevalier sans repos : squelette en harnois, tabard mi-parti, épée bâtarde gravée, écu entaillé d'un seul côté,
# trousseau de clés et cierges de veille fondus sur l'épaule.
from boss_lib import *
from humanoides_os import ossature, sq_heros, peint_os, OS as _
HAUTEUR = 2.6
LUEUR = 3.2

def epaule(u, x, lames, r=(.104, .092, .112)):
    o = []
    for i in range(lames): q = u + [x * (.010 + .046 * i), .030 - .030 * i, 0]; o += plate(ell(q, (r[0] - .008 * i, r[1] - .004 * i, r[2] - .007 * i), rot('z', -x * (14 + 14 * i))), .006, [((-x * .45, -1, 0), q + [0, -.004, 0]), ((-x, .2, 0), q + [-x * .062, 0, 0])])
    return o
def jambe(sq, s):
    K, F_, H_, B = sq['calf_' + s], sq['foot_' + s], sq['thigh_' + s], sq['ball_' + s]; m = (K + F_) / 2
    c = plus(coque(tube([L2(H_, K, .30), L2(H_, K, .62), K + [0, .06, 0]], [.100, .092, .072]), .006, [((0, 1, 0), L2(H_, K, .34)), ((0, -1, 0), K + [0, .072, 0])], .004, .014))
    g = plate(tube([K + [0, .02, 0], K + [0, -.07, -.012], K + [0, -.17, -.016], F_ + [0, .06, .004], F_ + [0, .0, .01]], [.064, .074, .074, .054, .062]), .006, [((0, 1, 0), K + [0, -.012, 0]), ((0, -1, 0), F_ + [0, .012, 0])]) + plus(cone(K + [0, -.05, .056], F_ + [0, .06, .050], .008, .006), k=.008)
    g += plus(ell(K + [0, .012, .022], (.070, .070, .066)), k=.004) + plus(M(plaque([(-.036, .02), (0, .074), (.036, .02), (.030, -.036), (0, -.064), (-.030, -.036)], .009, K + [0, .010, .086], None, pente=.5), LAI), k=.004) + plus(plaque([(0, .05), (.05, .06), (.075, 0), (.05, -.05), (0, -.035)], .006, K + [(.05 if s == 'l' else -.05), .008, .0], rot('y', -72 if s == 'l' else 72) @ rot('z', 0 if s == 'l' else 180), pente=.4), k=.004)
    p = plus(groupe([ell(F_ + [0, -.020, -.026], (.043, .050, .052)), ell(L2(F_, B, .6) + [0, .012, 0], (.050, .042, .088)), cone(B + [0, .020, 0], B + [0, -.002, .120], .044, .006, plat=((0, 1, 0), .62))], .02)); p += [('-', demi((0, 1, 0), (0, .001, 0)).__class__(lambda x, y, z: y - .0, [-1] * 3, [1, .02, 1]), .004)]
    for i in range(4): q = L2(F_ + [0, .03, .05], B + [0, .016, .05], i / 3); p += [('-', tore(q + [0, -.022, 0], .058 - .004 * i, .0028, rot('x', 62)), .004)]
    return c, g, p
def cierge(c, h, r, penche=(0, 0)):
    d = np.array([penche[0], 1, penche[1]], float); d /= np.linalg.norm(d); b = c + d * h; o = plus(M(cyl(c - d * .02, b, r, ar=.004, r2=r * .86), CIR), k=.006)
    for i, a in enumerate((.4, 1.9, 3.4, 5.0)): e = np.array([math.cos(a) * r, 0, math.sin(a) * r]); l = h * (.35 + .5 * ((i * 7) % 4) / 4); o += plus(M(tube([b + e * .8, b + e * 1.06 - d * l * .5, b + e * 1.12 - d * l], [.005, .006, .009]), CIR), k=.005)
    return o + cp(ell(b, (r * .6, .006, r * .6)), k=.003) + plus(M(tube([b, b + d * .012 + [.002, 0, 0], b + d * .032, b + d * .060 + [.002, 0, .002]], [.008, .0155, .0125, .002]), LUE))
def construit():
    sq = sq_heros(); sq.etire2('upperarm', 1.34).etire2('lowerarm', 1.04).etire2('hand', 1.04); J = sq; py = J['pelvis'][1]
    Pc = [p for p in ossature(sq, cr=1.14, ep=1.5, main=1.5, tris=.8) if p.nom in ('os_crane', 'os_machoire', 'os_colonne', 'os_humerus', 'os_avantbras', 'os_main')]; hd = J['Head'] + [0, .098, .012]
    for p in Pc: p.vx = max(p.vx, .0036)
    add = lambda n, o, t, w, v=.0046, **k: Pc.append(Piece(n, o, t, v, poids=w, **k)); rg = np.random.default_rng(3)
    # heaume ouvert, couronné : bandeau, cinq fleurons, jugulaires, cimier de laiton
    c = hd + [0, .046, -.018]; e = groupe([ell(c, (.110, .120, .134)), cone(c + [0, .05, -.03], c + [0, .175, -.055], .09, .02)], .06)
    ca = plus(coque(e, .007, [((0, -1, .42), c + [0, .004, 0])], .004, .02)) + plus(M(tube([c + [0, .080, .118], c + [0, .150, .030], c + [0, .168, -.055], c + [0, .090, -.135], c + [0, -.03, -.150]], [.010, .013, .016, .013, .009], plat=((1, 0, 0), .7)), LAI), k=.004)
    ca += plus(M(tore(c + [0, .010, .004], .124, (.010, .016), rot('x', -21), ech=(.94, 1.12)), LAI), k=.002)
    for i, a in enumerate((0, 38, -38, 78, -78, 122, -122)):
        q = c + rot('x', -21) @ (rot('y', a) @ np.array([0, 0, 1.]) * [.118, 1, .141]) + [0, .016, .004]; h = (.098, .080, .080, .064, .064, .05, .05)[i]; ca += plus(M(plaque([(-.017, 0), (.017, 0), (.010, h * .36), (.022, h * .56), (0, h), (-.022, h * .56), (-.010, h * .36)], .007, q, rot('y', a) @ rot('x', 10), pente=.7), LAI), k=.003)
        if i < 3: ca += plus(M(ell(q + [0, .004, 0] + rot('y', a) @ np.array([0, 0, .012]), (.011, .013, .008)), GEM), k=.0)
    for x in (1, -1): ca += plus(coque(ell(c + [x * .078, -.085, .012], (.046, .098, .104)), .006, [((-x, 0, 0), c + [x * .082, 0, 0]), ((0, -.25, 1), c + [0, -.06, .066]), ((0, 1, 0), c + [0, .012, 0])], .004, .012), k=.004)
    ca += rivets([c + rot('x', -21) @ (rot('y', a) @ np.array([0, 0, 1.]) * [.125, 1, .149]) + [0, .010, .004] for a in range(19, 360, 36)], .0065); add('eq_heaume', ca, 2050, poids_rigide('Head'), .0042, dens=1.5)
    cm = plus(M(cone_tissu(c[1] - .03, 1.40, (.120, .135), (.205, .165), (0, c[2] - .005), 14, .006, .006, 180, .52, .02, 6), MSO)); add('eq_camail', cm, 700, poids_champ((poids_rigide('Head'), lambda P: pas(P[:, 1], 1.50, 1.62)), (poids_rigide('spine_03'), lambda P: 1 - pas(P[:, 1], 1.50, 1.62))), .005, dens=.8)
    # plumet : crins de tissu qui retombent
    pl = []
    for i in range(7): a = (i - 3) / 3; q = c + [0, .155, -.075]; pl += plus(M(tube([q, q + [a * .020, .085 - abs(a) * .02, -.050], q + [a * .055, .060 - abs(a) * .03, -.150], q + [a * .080, -.080 - rg.random() * .05, -.215], q + [a * .090, -.24 - rg.random() * .09, -.205 + abs(a) * .03]], [.013, .021, .025, .019, .003]), TI2), k=.012)
    add('eq_plumet', pl, 1100, poids_champ((poids_rigide('Head'), lambda P: pas(P[:, 1], 1.42, 1.62)), (poids_rigide('spine_03'), lambda P: 1 - pas(P[:, 1], 1.42, 1.62))), .0046)
    # gorgerin, plastron à arête, dossière, braconnière
    b = groupe([ell((0, 1.350, -.024), (.232, .205, .168)), ell((0, 1.19, -.026), (.166, .15, .128))], .05); cu = plus(coque(b, .007, [((0, -1, 0), (0, 1.115, 0)), ((0, 1, .18), (0, 1.505, .06))], .005, .016)) + plus(cone((0, 1.47, .128), (0, 1.14, .104), .010, .012), k=.022)
    for x in (1, -1): cu += cp(cyl(J['upperarm_l'] * [x, 1, 1] + [-x * .07, -.015, 0], J['upperarm_l'] * [x, 1, 1] + [x * .2, -.015, 0], .085), k=.006); cu += plus(tube([(x * .175, 1.42, .110), (x * .130, 1.33, .142), (x * .040, 1.25, .138), (0, 1.235, .134)], .0055), k=.005)
    cu += plate(tube([(0, 1.45, -.018), (0, 1.535, -.02), (0, 1.60, -.014)], [.150, .102, .112]), .007, [((0, 1, -.35), (0, 1.580, .0)), ((0, -1, 0), (0, 1.46, 0))], .015, k=.004) + rivets([(x * .165, 1.17 + .0, .06) for x in (1, -1)] + [(math.sin(a) * .102, 1.545, -.02 + math.cos(a) * .102) for a in np.linspace(-1.2, 1.2, 5)], .0065)
    add('eq_cuirasse', cu, 2000, poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 5), .005)
    fa = []
    for i in range(3): y = 1.13 - .043 * i; fa += plate(tube([(0, y + .04, -.028), (0, y - .06, -.030)], [.158 + .012 * i, .178 + .014 * i], lisse=1), .006, [((0, -1, 0), (0, y - .038, 0)), ((0, 1, 0), (0, y + .012, 0))], .010)
    fa += plus(M(cone_tissu(1.05, .70, (.178, .168), (.225, .215), (0, -.03), 13, .007, .006, None, None, .018, 3), MSO)); add('eq_braconniere', fa, 1650, poids_jupe(sq, py + .06, .09, .8, .2), .0052, dens=.85)
    # ceinture et trousseau de clés
    ce = plus(M(tore((0, 1.045, -.03), .196, (.010, .021), rot('z', -5), ech=(1.02, .95)), CUI), M(cyl((0, 1.045, .150), (0, 1.045, .176), .034, ar=.005), LAI)) + cp(cyl((0, 1.045, .16), (0, 1.045, .19), .018), k=.002); k0 = np.array([.178, 1.0, .092]); ce += plus(M(tore(k0, .034, .0045, rot('x', 90) @ rot('y', 0)), MET))
    for i, l in enumerate((.115, .145, .095)): d = rot('z', (i - 1) * 16) @ np.array([0, -1., 0]); q = k0 + d * .034; e_ = q + d * l; n = rot('z', 90) @ d; ce += plus(M(tore(q + d * .018, .015, .0045, rot('x', 90)), LAI), M(cyl(q + d * .03, e_, .0055), LAI), M(boite(e_ - d * .012 + n * .013, (.014, .0045, .004), None, .001), LAI), M(boite(e_ - d * .032 + n * .010, (.011, .0045, .004), None, .001), LAI))
    add('eq_ceinture', ce, 1000, poids_champ((poids_rigide('pelvis'), lambda P: 1.)), .0040)
    # tabard mi-parti
    zf = lambda s_: (lambda x, t: s_ * (.168 - .032 * np.exp(-((t - .30) / .16) ** 2) + .080 * t ** 1.5 - (x * 2.6) ** 2 * .10 * (1 - t * .6) + .014 * t * np.sin(x * 34 + 2.2 * t)) - .024)
    add('eq_tabard', plus(voile(.125, .150, 1.43, .40, zf(1), .0055, .06, 5)), 1000, poids_champ((poids_segments(segs_os(sq, ['spine_02', 'spine_03']), 4), lambda P: pas(P[:, 1], 1.02, 1.12)), (poids_jupe(sq, py + .05, .10, .9, .4), lambda P: 1 - pas(P[:, 1], 1.02, 1.12))), .0052, dens=1.25)
    # cape déchirée
    cz = lambda x, t: -.178 - .150 * t ** .8 + (x * 1.75) ** 2 * .16 * (1 - t * .75) + (.012 + .030 * t) * np.sin(x * 25 + 1.2 * np.sin(3 * t)) * t ** .5
    add('eq_cape', plus(M(voile(.250, .400, 1.51, .16, cz, .006, .13, 9), TI2)), 1700, poids_cape(sq, 1.42, .55), .0062, dens=.75)
    # épaulières dissymétriques, cierges sur la gauche
    U, V = J['upperarm_l'], J['upperarm_r']; ep = epaule(U, 1, 4, (.142, .116, .146)) + plus(coque(ell(U + [-.020, .050, -.005], (.130, .160, .140)), .007, [((0, -1, 0), U + [0, .062, 0]), ((1, 0, 0), U + [-.045, 0, 0]), ((-.95, 0, .3), U + [-.112, 0, 0])], .006, .016), k=.004)
    ep += plus(M(ell(U + [.030, .118, .0], (.070, .020, .066)), CIR), k=.012) + cierge(U + [.022, .125, .026], .085, .021, (.05, .05)) + cierge(U + [.052, .118, -.022], .060, .018, (.18, -.1)) + cierge(U + [.004, .125, -.030], .115, .019, (-.04, -.08))
    ep += plus(M(tube([U + [.07, .105, .03], U + [.098, .075, .034], U + [.112, .030, .034]], [.010, .010, .012]), CIR), M(tube([U + [.02, .11, .06], U + [.024, .075, .108], U + [.026, .03, .118]], [.010, .010, .013]), CIR), k=.008) + rivets([U + [.05, .083, .075], U + [.05, .083, -.075]], .007); add('eq_epauliere_l', ep, 2300, poids_epaule(sq, 'l', .8, .05, .17), .0044, dens=1.15)
    ep = epaule(V, -1, 4, (.142, .116, .146)) + rivets([V + [-.05, .083, .075], V + [-.05, .083, -.075]], .007) + plus(pique(V + [-.02, .125, 0], V + [-.050, .235, -.02], .024, LAI), pique(V + [-.075, .10, 0], V + [-.150, .175, -.02], .020, LAI), k=.006); add('eq_epauliere_r', ep, 1300, poids_epaule(sq, 'r', .8, .05, .17), .0046)
    # bras : canon et cubitière à droite, canon seul à gauche ; os visibles ailleurs
    for s, x in (('l', 1), ('r', -1)):
        A, W_, u = J['lowerarm_' + s], J['hand_' + s], J['upperarm_' + s]; g = plate(tube([A + [x * .02, 0, 0], L2(A, W_, .45), W_ + [-x * .03, 0, 0], W_ + [x * .02, 0, 0]], [.060, .056, .046, .066]), .006, [((x, 0, 0), W_ + [x * .012, 0, 0]), ((-x, 0, 0), A + [x * .045, 0, 0])])
        g += plus(M(anneau(L2(A, W_, .35), (1, 0, 0), .057, (.005, .008)), LAI), M(anneau(L2(A, W_, .62), (1, 0, 0), .054, (.005, .008)), LAI), k=.002)
        if s == 'r': g += plus(ell(A + [0, 0, 0], (.060, .054, .060)), pique(A + [0, 0, -.04], A + [x * .015, 0, -.115], .026, LAI), k=.006)
        add('eq_canon_' + s, g, 620 if s == 'l' else 820, poids_rigide('lowerarm_' + s), .0046)
    g = plus(coque(tube([L2(V, J['lowerarm_r'], .35), L2(V, J['lowerarm_r'], .85)], [.060, .052], lisse=1), .006, [((1, 0, 0), L2(V, J['lowerarm_r'], .38)), ((-1, 0, 0), L2(V, J['lowerarm_r'], .83))], .005, .012)); add('eq_brassard_r', g, 380, poids_rigide('upperarm_r'))
    for s in 'lr':
        c_, g, p = jambe(sq, s); add('eq_cuissard_' + s, c_, 420, poids_rigide('thigh_' + s)); add('eq_greve_' + s, g, 900, poids_rigide('calf_' + s)); F_, B = J['foot_' + s], J['ball_' + s]; add('eq_soleret_' + s, p, 650, poids_segments({'foot_' + s: (F_, B + [0, .01, -.03]), 'ball_' + s: (B + [0, 0, .02], B + [0, 0, .12])}, 6))
    # épée bâtarde : gouttière gravée, quillons à anneaux
    e = plus(lame(1.02, .034, .026, .0085, .15, .085, MET, .006, graine=8)); e += [('-', M(boite((0, .43, z), (.0075, .32, .0042), r=.002), LUE), .001, LUE) for z in (.0088, -.0088)]
    e += plus(M(tube([(-.150, .125, 0), (-.115, .092, 0), (-.05, .076, 0), (0, .070, 0), (.05, .076, 0), (.115, .092, 0), (.150, .125, 0)], [.010, .0125, .0105, .017, .0105, .0125, .010]), LAI), M(tore((0, .088, .018), .024, .0055, rot('x', 90)), LAI), M(tore((0, .088, -.018), .024, .0055, rot('x', 90)), LAI), M(cyl((0, -.16, 0), (0, .065, 0), .0145, ar=.003), CUI), M(tore((0, -.045, 0), .0145, .004), LAI), M(ell((0, -.185, 0), (.032, .032, .020)), LAI), M(cyl((0, -.185, -.024), (0, -.185, .024), .014, ar=.004), GEM), k=.002); add('eq_epee', tiens(sq, e, inc=0), 1300, poids_rigide('hand_r'), .0040, dens=1.2)
    # écu : entailles, toutes du même côté
    A, W_ = J['lowerarm_l'], J['hand_l']; q = L2(A, W_, .62) + [0, .072, .02]; R = rot('y', 0) @ rot('x', -90); po = [(-.205, .23), (0, .262), (.205, .23), (.212, .05), (.178, -.14), (.10, -.29), (0, -.385), (-.10, -.29), (-.178, -.14), (-.212, .05)]; cb = lambda x, y: .038 - x * x * 1.25 - y * y * .12
    B = plus(plaque(po, .010, q, R, m=BOI, courbure=cb)); bo = np.array(po + [po[0]]); B += plus(M(tube([q + R @ [x, y, cb(x, y)] for x, y in bo], .0135, lisse=1), MET), k=.002) + plus(M(tube([q + R @ [0, y, cb(0, y) + .010] for y in np.linspace(.25, -.37, 6)], .009, lisse=1), LAI), k=.003)
    B += rivets([q + R @ [x * .86, y * .88, cb(x * .86, y * .88) + .012] for x, y in po], .009) + cp(*[boite(q + R @ [-.205 + d, y, .02], (.05, .006 + .004 * (i % 2), .09), R @ rot('z', a), .002) for i, (d, y, a) in enumerate(((0, .16, 18), (.01, .07, -12), (-.01, -.02, 25), (.03, -.13, -8), (.05, -.21, 30)))], k=.002); add('eq_ecu', B, 1500, poids_rigide('lowerarm_l'), .005, dens=1.25)
    return Pc, sq

BLEU, IVOIRE = '#33485c', '#cbb88e'
def armes(X, Y, e):
    """meuble : clé dressée sous une flamme"""
    X, Y = X / e, Y / e; cle = np.minimum.reduce([rond2(X, Y, (0, -.42), .16, .045), seg2(X, Y, (0, -.25), (0, .28), .045), seg2(X, Y, (0, .24), (.17, .24), .04), seg2(X, Y, (0, .10), (.13, .10), .04)]); fl = np.minimum(np.hypot(X, (Y - .52) * .8) - .11, poly2([(-.10, .55), (-.02, .70), (.0, .92), (.07, .72), (.105, .55)], X, Y)); return np.minimum(cle, fl) * e
def peint(s):
    T = s.T; k = s.masque('os_'); peint_os(s, dict(clair='#e2d2aa', moyen='#b39a6e', sombre='#4a3222', dent='#d8c79a', trou='#0d1212', oeil='#8ff0dc', halo='#3fae94'), k)
    peint_equip(s, dict(metal=dict(base='#66707a', clair='#cdd6da', sombre='#161b22', rouille='#5d3822', usure=.42), metal2=dict(base='#4a4f55', clair='#a5a9ab', sombre='#111316', rouille='#4a2a18', usure=.5), laiton=dict(base='#a87b34', clair='#f2d38c', sombre='#3a260f', rouille='#3e5a48', usure=.35), cuir=dict(base='#4d3524'), tissu=dict(base=IVOIRE, clair='#ece0c4', sombre='#5c4a34', use=.7), tissu2=dict(base='#38434f', clair='#7d8b96', sombre='#12161c', use=.6), bois=dict(base='#5a4030'), axe_bois=(0, 0, 1), lueur=('#2f8f78', '#c8fff2', '#5fe0c0')))
    # mailles : anneaux peints
    k = s.masque(id=MSO); P = T.P[k]; a = np.arctan2(P[:, 0], P[:, 2] + .03) * .19; an = np.sin(a * 6.28 / .0135) * np.sin(P[:, 1] * 6.28 / .012 + np.floor(a / .0135) * 3.14); s.c[k] *= (1 + .42 * an)[:, None]; s.h[k] += an * .0016
    k = s.masque('eq_', id=MET); damasquine(s, k, '#c9a558', .55, 3, 12)
    # cire, flammes, pierres
    k = s.masque(id=CIR); P = T.P[k]; n = bruit(P, 30, 3, 4); s.pose(k, mel(C('#c9b387'), C('#f2e6c6'), pas(n * .4 + T.arete[k] + T.N[k, 1] * .4, -.3, .6)[:, None]), .45, 0, n * .0006); u = T.sq['upperarm_l']; s.lueur(k, '#ffb45a', .34 * pas(P[:, 1], u[1] + .15, u[1] + .24)); s.lueur(k, '#ffb45a', .06)
    k = np.flatnonzero((T.id == LUE) & (T.piece == T.noms.index('eq_epauliere_l'))); s.pose(k, C('#ffc04a'), .6); s.e[k] = 0; s.lueur(k, '#ffb23c', .55)
    k = s.masque(id=GEM); s.pose(k, mel(C('#1f5a52'), C('#7fe8d0'), pas(T.arete[k] + T.N[k, 1] * .3, 0, .6)[:, None]), .2); s.lueur(k, '#3fae94', .35)
    # tabard mi-parti, galon et meuble
    k = s.masque('eq_tabard'); P = T.P[k]; X, Y = P[:, 0], P[:, 1]
    b0 = s.c[k].copy(); dessin(s, k, X, C(BLEU) * (.75 + .5 * b0.mean(1, keepdims=True) / .7), bord=.002); t = (1.43 - Y) / 1.03; w = mel(.125, .150, t); dessin(s, k, (w - np.abs(X)) - .012, '#8a6a35', us=.5, graine=3); dessin(s, k, np.abs(X) - .0045, '#8a6a35', us=.4, graine=4)
    d = armes(X, Y - 1.245, .115); dessin(s, k, d - .006, '#1c1a1c', us=.25); dessin(s, k, d, '#d9ab4c', .5, .35, us=.42, rel=.0008, graine=7); d = armes(X, Y - .74, .10); dessin(s, k, d - .005, '#1c1a1c', us=.3); dessin(s, k, d, '#d9ab4c', .5, .35, us=.6, rel=.0008, graine=9); dos_sombre(s, k, .38, .85, '#2a1d14', .85)
    k = s.masque('eq_cape'); dos_sombre(s, k, .10, .95, '#17130f', .8); P = T.P[k]; dessin(s, k, (mel(.250, .400, (1.51 - P[:, 1]) / 1.35) - np.abs(P[:, 0])) - .016, '#6f7f8b', us=.5, graine=12)
    # écu : champ mi-parti, meuble, éraflures
    k = s.masque('eq_ecu', id=BOI); A, W_ = T.sq['lowerarm_l'], T.sq['hand_l']; q = L2(A, W_, .62) + [0, .072, .02]; X, Y = T.P[k][:, 0] - q[0], -(T.P[k][:, 2] - q[2]); f = T.N[k, 1] > -.2; kk, X, Y = k[f], X[f], Y[f]
    v = .8 + .4 * pas(bruit(T.P[kk], 12, 3, 5), -.5, .5)[:, None]; t = pas(bruit(T.P[kk], 20, 4, 6) + T.arete[kk] * .6 + pas(X, -.05, -.21) * .30, .62, .34); s.pose(kk, np.where((X > 0)[:, None], C(BLEU), C(IVOIRE)) * v, .62, 0, 0, t); d = armes(X, Y - .02, .20); dessin(s, kk, d - .008, '#1c1a1c', us=.3, graine=1); dessin(s, kk, d, '#d9ab4c', .45, .5, us=.4, rel=.0012, graine=2)
    # plumet et bas de l'armure
    k = s.masque('eq_plumet'); P = T.P[k]; n = bruit(P, 60, 2, 8, (1.5, .15, 1.5)); s.c[k] = mel(C('#1c2a38'), C('#5f7f96'), pas(n + T.galbe[k] + T.arete[k] * .6, -.35, .6)[:, None]); s.h[k] += n * .003; bas_sale(s, .0, .22, '#2a221b', .4, s.masque('eq_soleret', 'eq_greve'))

CLIPS = dict(repos=('Repos', 'Sword_Idle'), garde=('Repos', 'Sword_Idle'), attaque4='Sword_Heavy_Combo', lourde=('Jugement', 'DeuxMains_C'), incante=('Priere', 'Incante_Boucle'), canalise=('Priere', 'Canalise_Boucle'), cri=('Rugit', 'Cri'), rugit=('Rugit', 'Cri'), apparait=('Entree', 'Invoque'))
from clips_ual import ossevain as clips
