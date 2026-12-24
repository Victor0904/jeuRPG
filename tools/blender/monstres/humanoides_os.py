# Famille des squelettes : ossature sculptée d'après l'anatomie, un peu épaissie pour rester lisible de loin.
from humanoides_lib import *
from humanoides_equip import *

def sq_heros(): return charge('corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf')[1]
ML = {n: (n[:-2] + ('_r' if n.endswith('_l') else '_l') if n[-2:] in ('_l', '_r') else n) for n in OS}; MIR = [IOS[ML[n]] for n in OS]
def deux(f):
    """poids calculés sur le côté gauche (|x|), recopiés à droite"""
    def g(P): W = f(np.c_[np.abs(P[:, 0]), P[:, 1:]]); d = P[:, 0] < 0; W[d] = W[d][:, MIR]; return W
    return g

def crane(c, e=1., oeil=.0075, menton=0.):
    """crâne et mâchoire centrés en c, échelle e. Matières : 0 os, 1 orbite, 2 œil, 3 dents, 4 fosses du nez"""
    b = lambda f: bouge(f, np.eye(3), (0, 0, 0), c, e)
    o = [('+', ell((0, .036, -.022), (.076, .070, .094))), ('+', ell((0, .040, .026), (.066, .050, .056)), .03), ('+', ell((.032, .064, -.03), (.042, .040, .062)), .03),
         ('+', tube([(0, .008, .083, .0135), (.018, .009, .089, .0155), (.046, .026, .078, .0165), (.070, .036, .047, .0135), (.076, .026, .026, .009)]), .010), ('+', ell((0, .022, .078), (.022, .018, .012)), .02),
         ('+', ell((0, -.046, .052), (.043, .042, .043)), .02), ('+', ell((0, -.016, .080), (.0165, .024, .017)), .012),
         ('+', tube([(.026, -.042, .080, .011), (.050, -.030, .075, .0165), (.072, -.016, .048, .0135), (.082, -.006, .016, .0085), (.079, .002, -.014, .007)], plat=((0, 1, 0), 1.3)), .010),
         ('-', ell((.096, .022, .034), (.021, .034, .036)), .016), ('-', ell((.080, -.056, .026), (.022, .036, .042)), .02),
         ('-', groupe([ell((.036, -.004, .092), (.0262, .0195, .042), rot('z', 20) @ rot('y', 12)), ell((.030, -.011, .088), (.017, .017, .034))], .008), .003, 1),
         ('-', groupe([ell((.0068, -.045, .102), (.0074, .0140, .024), rot('z', -14)), ell((0, -.030, .104), (.0058, .014, .024))], .004), .002, 4),
         ('-', tube([(.020, .108, .045), (.014, .094, .062), (.032, .079, .074), (.027, .064, .083)], .0011), .001, 1), ('-', tube([(.014, .094, .062), (-.006, .088, .068)], .0009), .001, 1), ('-', tube([(.032, .079, .074), (.05, .082, .054)], .0009), .001, 1)]
    ops = [(a[0], b(a[1]), *([a[2] * e] + list(a[3:]) if len(a) > 2 else [])) for a in o]
    dents = []
    for i, (an, l, h) in enumerate(((9, .0082, .0135), (27, .0076, .0125), (45, .0072, .0165), (64, .0074, .011), (82, .0078, .0105))):
        a = math.radians(an); q = (math.sin(a) * .034, -.079 - h * .1, .045 + math.cos(a) * .043); dents.append(ell(q, (l, h, .0062), rot('y', an), m=3))
    ops += [('+', b(ell((0, -.068, .05), (.036, .014, .041))), .008 * e)] + [('+', Forme(b(d).f, b(d).lo, b(d).hi, 3), .0015) for d in dents]
    ops += [('+', Forme(b(boule((.033, -.005, .066), oeil)).f, b(boule((.033, -.005, .066), oeil)).lo, b(boule((.033, -.005, .066), oeil)).hi, 2), 0)] if oeil else []
    R = rot('x', 7 + menton); d2 = []
    for an, l, h in ((8, .0070, .0105), (25, .0068, .0105), (43, .0068, .0145), (62, .007, .010), (80, .0072, .0095)):
        a = math.radians(an); d2.append(ell((math.sin(a) * .0315, -.098 + h * .2, .044 + math.cos(a) * .0405), (l, h, .0058), rot('y', an), m=3))
    M = [('+', tube([(.070, -.012, -.004, .0085), (.069, -.045, -.006, .0125), (.063, -.082, .006, .0145), (.046, -.106, .040, .0125), (.022, -.119, .073, .013), (0, -.122, .080, .013)], plat=((1, 0, 0), .8)), .004),
         ('+', ell((.013, -.124, .083), (.015, .012, .011)), .012), ('+', ell((0, -.105, .045), (.033, .010, .040)), .008), ('-', ell((0, -.118, .030), (.034, .03, .042)), .008)]
    N = lambda f: bouge(b(f), R, np.array(c) + np.array([0, -.012, -.004]) * e)
    mach = [(s, N(f), *([r[0] * e] if r else [])) for s, f, *r in M] + [('+', Forme(N(d).f, N(d).lo, N(d).hi, 3), .0015) for d in d2]
    return ops, mach

def ossature(sq, cr=1.22, main=1.32, ep=1.32, dc=(0, .098, .012), menton=0., tris=1.):
    """toutes les pièces d'os. ep = épaisseur des os."""
    J = sq; e = ep; Pc = []; add = lambda *a, **k: Pc.append(Piece(*a, **k)); n = lambda t: int(t * tris)
    cc = J['Head'] + np.array(dc); a, b = crane(cc, cr, menton=menton)
    add('os_crane', a, n(2500), .0040, True, poids_rigide('Head'), 2.1); add('os_machoire', b, n(850), .0026, True, poids_rigide('Head'), 1.7)
    # colonne et cage thoracique
    s0, s3, nk = J['spine_01'], J['spine_03'], J['neck_01']; ch = courbe([J['pelvis'] + [0, .03, -.02], s0 + [0, 0, -.042], J['spine_02'] + [0, .01, -.055], s3 + [0, 0, -.092], (s3 + nk) / 2 + [0, .02, -.082], nk + [0, 0, -.022], J['Head'] + [0, .01, -.018]], 12)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ch, axis=0), axis=1))]; V = []
    for i in range(17):
        t = L[-1] * (i + .5) / 17; q = np.array([np.interp(t, L, ch[:, k]) for k in range(3)]); u = np.array([np.interp(t + .01, L, ch[:, k]) for k in range(3)]) - q; an = math.degrees(math.atan2(u[2], u[1])); R = rot('x', an); g = (1.12 - .022 * i) * e
        V += [('+', cyl(q - R @ [0, .0115, 0], q + R @ [0, .0115, 0], .0215 * g, ar=.006), .003), ('+', cone(q + R @ [0, 0, -.012], q + R @ [0, -.016 * g, -.046 * g], .008 * g, .0045, plat=((1, 0, 0), .7)), .006), ('+', cone(q + R @ [.008, 0, -.008], q + R @ [.036 * g, .004, -.02], .0075, .005), .005)]
    add('os_colonne', V, n(1700), .0045, True, poids_segments(segs_os(sq, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']), 6), .9)
    larg = [.074, .104, .126, .139, .143, .137, .122, .100]; C_ = []; y0 = nk[1] - .038; pas_ = (y0 - J['spine_02'][1] + .012) / 7
    for i, w in enumerate(larg):
        y = y0 - pas_ * i; zc = -.018 + (s3[2] + J['spine_02'][2]) / 2; dp = .070 + .034 * math.sin(math.pi * min(1, (i + 1.2) / 6)); fin = (180, 180, 180, 180, 180, 172, 148, 122)[i]; P_ = []
        for an in np.linspace(8, fin, 8):
            a = math.radians(an); t = an / 180; xx = w * math.sin(a) ** .8 if an < 179 else 0; P_.append((max(xx, .014), y + .012 * math.sin(a * 1.0) - (.034 + .009 * i) * t ** 1.4 + (.03 * max(0, t - .8) / .2 * (i > 2)), zc - dp * math.cos(a), (.0105 - .0022 * abs(t - .5)) * e))
        C_.append(('+', tube(P_, plat=((0, 1, 0), 1.35), lisse=3), .004))
    st = lambda y: zc_s + (y - (y0 - .16)) * .0
    zs = -.018 + (s3[2] + J['spine_02'][2]) / 2 + .094; C_ += [('+', plaque([(0, .012), (.024, .010), (.026, -.022), (.013, -.045), (.019, -.115), (.011, -.165), (0, -.182), (-.011, -.165), (-.019, -.115), (-.013, -.045), (-.026, -.022), (-.024, .01)], .004, (0, y0 + .006, zs - .012), rot('x', -8), r=.005), .006)]
    add('os_cage', C_, n(3300), .0045, True, poids_segments({k: v for k, v in segs_os(sq, ['spine_02', 'spine_03']).items()}, 8), .85)
    # ceintures
    U, A, H = J['upperarm_l'], J['lowerarm_l'], J['hand_l']; cl = [('+', tube([(.016, y0 + .012, zs - .006, .012 * e), (.07, y0 + .024, zs - .012, .0095 * e), (.13, y0 + .02, zs - .05, .009 * e), (U[0] - .012, U[1] + .022, U[2] + .012, .0115 * e)]), .004)]
    sc = plaque([(-.045, .058), (.052, .052), (.058, .03), (.02, -.03), (-.012, -.098), (-.03, -.096), (-.045, -.02)], .0035, (.118, U[1] - .045, -.118 + s3[2] * .5), rot('y', 155) @ rot('x', 8), r=.0035); cl += [('+', sc, 0), ('+', tube([(.072, U[1] - .008, -.126 + s3[2] * .5, .007), (.13, U[1] + .012, -.122 + s3[2] * .5, .0085), (U[0] + .004, U[1] + .026, U[2] - .012, .0125)]), .008)]
    add('os_ceinture', cl, n(1000), .0045, True, deux(poids_rigide('clavicle_l')), .8)
    # bassin
    h = J['thigh_l']; py = J['pelvis'][1]
    ai = moins(ell((.082, py + .058, -.052), (.088, .076, .034), rot('y', -38) @ rot('z', -14)), ell((.062, py + .095, .012), (.085, .088, .055), rot('y', -38)), .006)
    ba = [('+', ai, 0), ('+', tube([(.022, py + .074, -.092, .012), (.075, py + .125, -.082, .0095), (.135, py + .108, -.025, .0085), (.136, py + .074, .012, .0095)]), .01), ('+', groupe([cone((0, py + .06, -.078), (0, py - .035, -.098), .036, .014, plat=((0, 0, 1), .55))]), .012), ('+', boule(h + [-.012, .006, .004], .031), .014),
          ('+', tube([h + [-.02, -.008, .018], (.045, py - .035, .036), (.0, py - .045, .042)], .0125 * e), .008), ('+', tube([h + [-.02, -.02, -.01], (.075, py - .072, -.022), (.05, py - .088, .0), (.018, py - .062, .034)], .0125 * e), .008)]
    add('os_bassin', ba, n(1100), .0046, True, poids_rigide('pelvis'), .8)
    # bras
    D = (A - U) / np.linalg.norm(A - U); hum = [('+', boule(U + [0, .002, 0], .0235 * e)), ('+', tube([[*(U + D * .01), .017 * e], [*(U + D * .055), .0135 * e], [*((U + A) / 2 + [0, .003, 0]), .0118 * e], [*(A - D * .05), .013 * e], [*(A - D * .018), .017 * e]]), .012), ('+', ell(A - D * .008, (.0145, .015 * e, .026 * e)), .01), ('+', boule(U + [.012, .008, .017], .012 * e), .01)]
    add('os_humerus', hum, n(620), .0045, True, deux(poids_rigide('upperarm_l')), .8)
    av = [('+', tube([A + [-.016, 0, -.012], A + [.012, .002, -.010], (A + H) / 2 + [0, .004, -.014], H + [-.012, .002, -.012]], [.0145 * e, .0145 * e, .0088 * e, .0085 * e]), .004), ('+', tube([A + [.004, .0, .014], A + [.03, -.002, .013], (A + H) / 2 + [.02, -.004, .017], H + [-.01, -.001, .010]], [.0135 * e, .0095 * e, .0098 * e, .0145 * e]), .004)]
    add('os_avantbras', av, n(640), .0042, True, deux(poids_rigide('lowerarm_l')), .8)
    add('os_main', main_os(sq, main), n(1700), .0034, True, deux(poids_segments(segs_os(sq, [x + '_l' for x in DOIGTS + ['hand']]), 9, {'hand_l': 1.8})), 1.)
    # jambes
    K, F_ = J['calf_l'], J['foot_l']; fe = [('+', boule(h + [-.014, .006, .004], .0265 * e)), ('+', tube([h + [-.012, .004, .004], h + [.024, -.016, 0], h + [.022, -.07, .004], (h + K) / 2 + [.006, 0, .014], K + [0, .055, .002], K + [0, .02, -.002]], [.014 * e, .0195 * e, .0165 * e, .0135 * e, .017 * e, .022 * e]), .01), ('+', boule(h + [.03, .004, -.006], .017 * e), .014), ('+', ell(K + [.017, .006, -.006], (.0185 * e, .021, .025 * e)), .01), ('+', ell(K + [-.017, .006, -.006], (.0185 * e, .021, .025 * e)), .01)]
    add('os_femur', fe, n(900), .0046, True, deux(poids_rigide('thigh_l')), .85)
    ti = [('+', ell(K + [0, -.022, -.004], (.036 * e, .015, .028 * e))), ('+', tube([K + [-.004, -.03, .004], K + [-.004, -.09, .010], (K + F_) / 2 + [-.004, 0, .010], F_ + [-.004, .06, .010], F_ + [-.008, .012, .012]], [.024 * e, .0165 * e, .0135 * e, .0125 * e, .0185 * e]), .014), ('+', tube([K + [.03, -.034, -.014], (K + F_) / 2 + [.024, 0, -.012], F_ + [.021, -.002, .002]], [.0115 * e, .0072 * e, .0125 * e]), .004), ('+', ell(K + [0, .004, .034], (.019 * e, .023 * e, .0115 * e)), .004)]
    add('os_tibia', ti, n(900), .0045, True, deux(poids_rigide('calf_l')), .85)
    B = J['ball_l']; pi = [('+', ell(F_ + [-.002, -.042, -.022], (.020 * e, .026, .034), rot('x', -20))), ('+', ell(F_ + [-.002, -.018, .026], (.026 * e, .023, .04), rot('x', 18)), .014)]
    for i, (dx, l) in enumerate(((-.034, 1.), (-.0155, 1.02), (.002, .97), (.0185, .88), (.033, .76))):
        q = B + np.array([dx * 1.12, .006, (l - 1) * .08]); g = 1.35 if i == 0 else 1; pi += [('+', tube([F_ + [dx * .55, -.022, .045], (F_ + q) / 2 + [dx * .3, .004, .03], q], [.012 * e, .0078 * e * g, .0105 * e * g]), .005), ('+', tube([q, q + [dx * .08, .004, .03 * l], q + [dx * .1, -.004, .062 * l]], [.0095 * e * g, .0075 * e * g, .0085 * e]), .002), ('+', cone(q + [dx * .1, -.002, .062 * l], q + [dx * .12, -.012, .083 * l], .0075, .0015), .002)]
    add('os_pied', pi, n(1300), .0045, True, deux(poids_segments({'foot_l': (F_, B + [0, .01, -.03]), 'ball_l': (B + [0, 0, .01], B + [0, 0, .09])}, 6)), .8); return Pc

def main_os(sq, e=1.15, griffe=1.):
    H = sq['hand_l']; o = [('+', ell(H + [.018, 0, .002], (.027, .0125 * e, .025)))]
    for d in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        q = [sq[f'{d}_0{k}_l'] for k in (1, 2, 3)] + [sq[f'{d}_04_leaf_l']]; r = .0088 * e * (1.12 if d == 'thumb' else .85 if d == 'pinky' else 1)
        if d != 'thumb': o.append(('+', tube([H + [.022, 0, (q[0] - H)[2] * .55], (H + q[0]) / 2 + [.02, .003, (q[0] - H)[2] * .2], q[0]], [r * .95, r * .72, r * 1.05]), .004))
        for i, (a, b) in enumerate(zip(q[:-1], q[1:])): o.append(('+', tube([a, (a + b) / 2, b - (b - a) * .08], [r * (1.04 - .1 * i), r * (.74 - .06 * i), r * (.98 - .14 * i)], lisse=3), .0015))
        u = q[3] - q[2]; u /= np.linalg.norm(u); o.append(('+', tube([q[3] - u * .004, q[3] + u * .012 * griffe + [0, -.003, 0], q[3] + u * .026 * griffe + [0, -.011 * griffe, 0]], [r * .72, r * .5, .0012]), .002))
    return o

def squelette_simple():
    sq = sq_heros(); sq.etire2('upperarm', 1.10); Pc = ossature(sq, tris=.86); py = sq['pelvis'][1]
    Pc.append(Piece('eq_epee', tiens(sq, epee(.70, .027, .08, .010, 3)), 420, .0042, poids=poids_rigide('hand_r'), dens=1.))
    ce = [('+', M(tore((0, py + .085, -.03), .128, (.007, .019), rot('x', 6), ech=(1.06, .86)), CUI))] + plus(M(boite((.0, py + .078, .083), (.024, .021, .007), rot('x', -4), .004), LAI), k=.002)
    pans = [('+', cone_tissu(py + .09, .60, (.142, .115), (.165, .165), (0, -.03), 7, .012, .0045, 4, .20, .05, 1)), ('+', cone_tissu(py + .09, .56, (.142, .118), (.165, .19), (0, -.03), 7, .014, .0045, 184, .23, .06, 2)), ('+', cone_tissu(py + .09, .74, (.142, .115), (.17, .16), (0, -.03), 6, .01, .0045, 74, .09, .04, 5))]
    Pc.append(Piece('eq_ceinture', ce, 420, .0045, poids=poids_rigide('pelvis'))); Pc.append(Piece('eq_pagne', pans, 900, .0042, poids=poids_jupe(sq, py + .06, .10, .75, .3), dens=.9)); return Pc, sq

def garde_os():
    sq = sq_heros(); sq.etire2('upperarm', 1.13); Pc = ossature(sq, tris=.55, ep=1.4); py = sq['pelvis'][1]; J = sq; hd = J['Head'] + [0, .098, .012]
    # casque à nasal et cornes brisées
    c = hd + [0, .040, -.018]; e = ell(c, (.112, .118, .134)); ca = [('+', coque(e, .005, [((0, -1, .22), c + [0, -.012, .0])], .004, .020)), ('+', tube([c + [0, .085, .105], c + [0, .122, .02], c + [0, .10, -.085], c + [0, .0, -.138]], [.010, .013, .013, .009], m=LAI, plat=((1, 0, 0), .8)), .004),
          ('+', plaque([(-.013, .05), (.013, .05), (.017, -.045), (0, -.075), (-.017, -.045)], .005, c + [0, -.022, .134], rot('x', -6), m=MET), .003)]
    for x in (1, -1): ca += plus(coque(ell(c + [x * .072, -.075, .018], (.040, .085, .098)), .0045, [((-x, 0, 0), c + [x * .078, 0, 0]), ((0, 0, 1), c + [0, 0, .066]), ((0, 1, 0), c + [0, .0, 0])], .003, .010))
    ca += plus(M(tube([c + [.095, .035, 0], c + [.155, .055, .01], c + [.195, .115, .02], c + [.190, .185, .035]], [.030, .025, .017, .003]), OSS), M(tube([c + [-.095, .035, 0], c + [-.150, .053, .01], c + [-.176, .085, .015]], [.030, .025, .019]), OSS), M(anneau(c + [.108, .038, 0], (1, .25, 0), .028, .006), LAI), M(anneau(c + [-.108, .038, 0], (-1, .25, 0), .028, .006), LAI))
    ca += rivets([c + [math.sin(a) * .118, -.012 + .22 * math.cos(a) * .14, math.cos(a) * .141] for a in np.linspace(.35, 5.93, 11)], .0055)
    Pc.append(Piece('eq_casque', ca, 1100, .0042, poids=poids_rigide('Head'), dens=1.5))
    # épaulières à lames, dissymétriques
    for x, s, lam in ((1, 'l', 3), (-1, 'r', 2)):
        u = J['upperarm_' + s]; o = []
        for i in range(lam): q = u + [x * (.018 + .042 * i), .028 - .024 * i, .0]; o += plus(coque(ell(q, (.092 - .008 * i, .082 - .006 * i, .098 - .008 * i), rot('z', -x * (16 + 13 * i))), .0045, [((-x * .5, -1, 0), q + [0, .0, 0]), ((-x, .18, 0), q + [-x * .052, 0, 0])], .0035, .012, MET))
        if x > 0: o += plus(*[pique(u + [.0 + .035 * j, .100 - .012 * j, -.045 + .045 * abs(j - 1) * 0], u + [.025 + .05 * j, .165 - .015 * j, -.05], .013, MET) for j in (0, 1, 2)], k=.004)
        o += rivets([u + [x * .06, .088, .05], u + [x * .06, .088, -.05]], .006); Pc.append(Piece('eq_epauliere_' + s, o, 640 if x > 0 else 480, .0045, poids=poids_rigide('upperarm_' + s, .6, 'clavicle_' + s, .4)))
    # demi-cuirasse fendue sur les côtes, dossière absente
    b = ell((0, 1.335, -.018), (.168, .235, .128)); cu = [('+', coque(b, .005, [((0, 0, -1), (0, 0, .018)), ((0, -1, 0), (0, 1.155, 0)), ((0, 1, .25), (0, 1.462, .08))], .004, .014)), ('-', groupe([boule((.115, 1.245, .10), .046), boule((.075, 1.205, .12), .036), boule((.14, 1.29, .08), .03)], .01), .003), ('-', tube([(.06, 1.24, .12), (.03, 1.29, .13), (.045, 1.34, .13), (.01, 1.385, .13)], [.007, .005, .004, .001]), .001), ('+', plaque([(-.012, .1), (.012, .1), (.02, 0), (0, -.13), (-.02, 0)], .006, (0, 1.32, .113), rot('x', -2), m=LAI, pente=.5), .004)]
    cu += plus(*[M(tube([(x * .115, 1.43, .062), (x * .125, 1.50, .01), (x * .118, 1.49, -.08), (x * .10, 1.38, -.13), (x * .13, 1.24, -.10), (x * .150, 1.22, .01)], .012, plat=((0, 0, 1), 1)), CUI) for x in (1, -1)], k=.002)
    Pc.append(Piece('eq_cuirasse', cu, 900, .0046, poids=poids_segments(segs_os(sq, ['spine_02', 'spine_03']), 5)))
    # jupe de mailles et tassettes
    py = J['pelvis'][1]; ju = [('+', M(tore((0, py + .09, -.03), .135, (.010, .024), rot('x', 6), ech=(1.06, .88)), CUI)), ('+', M(cyl((0, py + .083, .083), (0, py + .083, .100), .028, ar=.004), LAI), .002)]; Pc.append(Piece('eq_ceinture', ju, 420, .0046, poids=poids_rigide('pelvis')))
    pa = [('+', cone_tissu(py + .085, .70, (.150, .128), (.195, .185), (0, -.03), 11, .008, .0055, None, None, .02, 3, m=MSO)), ('+', cone_tissu(py + .095, .50, (.166, .146), (.20, .228), (0, -.03), 5, .008, .005, 0, .18, .05, 6, m=TIS)), ('+', cone_tissu(py + .095, .46, (.166, .146), (.20, .235), (0, -.03), 5, .008, .005, 180, .21, .05, 7, m=TIS))]
    Pc.append(Piece('eq_jupe', pa, 1100, .0048, poids=poids_jupe(sq, py + .04, .09, .8, .3), dens=.8))
    # jambières et brassards
    for s, x in (('l', 1), ('r', -1)):
        K, F_, A, H = J['calf_' + s], J['foot_' + s], J['lowerarm_' + s], J['hand_' + s]; m = (K + F_) / 2
        g = [('+', coque(tube([K + [0, .03, .0], K + [0, -.06, -.004], F_ + [0, .06, 0]], [.052, .056, .043]), .004, [((0, 0, -1), m + [0, 0, -.012]), ((0, 1, 0), K + [0, .052, 0]), ((0, -1, 0), F_ + [0, .05, 0])], .0035, .012)), ('+', plaque([(-.028, .02), (0, .055), (.028, .02), (.02, -.03), (0, -.05), (-.02, -.03)], .006, K + [0, .01, .058], None, m=LAI, pente=.45), .004)]
        Pc.append(Piece('eq_jambiere_' + s, g, 480, .0044, poids=poids_rigide('calf_' + s), dens=.9))
        g = [('+', coque(tube([A + [x * .035, 0, 0], H + [-x * .012, 0, 0]], [.044, .036], lisse=1), .004, [((0, -1, 0), (0, A[1] - .012, 0)), ((x, 0, 0), H + [-x * .02, 0, 0]), ((-x, 0, 0), A + [x * .045, 0, 0])], .0035, .012))]; Pc.append(Piece('eq_brassard_' + s, g, 340, .0044, poids=poids_rigide('lowerarm_' + s), dens=.9))
    Pc.append(Piece('eq_hache', tiens(sq, hache(.60, 1.25)), 560, .0044, poids=poids_rigide('hand_r'), dens=1.))
    # bouclier rond mordu, sur l'avant-bras gauche : face vers le haut dans la pose en T
    A, H = J['lowerarm_l'], J['hand_l']; q = mel(A, H, .72) + [0, .062, .01]; an = np.linspace(0, 2 * math.pi, 25)[:-1]; bo = plaque([(math.cos(a) * .255, math.sin(a) * .255) for a in an], .010, q, rot('x', -90), m=BOI, courbure=lambda x, y: .028 - (x * x + y * y) * .45)
    B = [('+', bo), ('+', tore(q + [0, -.004, 0], .252, (.013, .015), None, MET), .002), ('+', M(ell(q + [0, .030, 0], (.062, .042, .062)), MET), .004), ('+', M(tore(q + [0, .024, 0], .066, (.010, .008)), LAI), .002)]
    B += [('+', M(boite(q + R @ [0, .008, .155], (.016, .006, .10), R, .004), MET), .003) for R in (rot('y', a) for a in (45, 135, 225, 315))]; B += rivets([q + rot('y', a) @ [0, .017, r] for a in (45, 135, 225, 315) for r in (.10, .165, .225)], .007)
    B += [('-', groupe([boule(q + [.215, 0, .16], .075), boule(q + [.255, 0, .085], .045)], .01), .002), ('-', boite(q + [-.13, 0, -.16], (.007, .05, .13), rot('y', 32), .003), .002)]
    Pc.append(Piece('eq_bouclier', B, 640, .0046, poids=poids_rigide('lowerarm_l'), dens=.9)); return Pc, sq

def necrophore():
    sq = sq_heros(); sq.etire2('upperarm', 1.05); Pc = ossature(sq, tris=.52, menton=5); Pc = [p for p in Pc if p.nom not in ('os_bassin', 'os_femur', 'os_ceinture')]; J = sq; py = J['pelvis'][1]; hd = J['Head'] + [0, .098, .012]
    # robe déchirée, tabard, capuche et mantelet
    ro = [('+', cone_tissu(1.13, .10, (.150, .128), (.30, .29), (0, -.03), 9, .024, .005, None, None, .10, 11, .8)), ('+', cone_tissu(1.15, .30, (.176, .156), (.285, .325), (0, -.03), 4, .008, .006, 0, .19, .05, 12, m=TI2)), ('+', M(tore((0, 1.115, -.03), .150, (.012, .030), rot('x', 4), ech=(1.04, .90)), CUI), .003), ('+', M(ell((0, 1.115, .108), (.030, .034, .013)), OSS), .003)]
    Pc.append(Piece('eq_robe', ro, 2300, .0055, poids=poids_jupe(sq, 1.06, .10, .9, .55), dens=.75))
    ha = coque(ell((0, 1.36, -.03), (.166, .30, .134)), .005, [((0, -1, 0), (0, 1.12, 0)), ((0, 1, 0), (0, 1.52, 0))], .002, .012, TIS); ha = moins(ha, tube([(0, 1.55, .13), (0, 1.40, .15), (0, 1.22, .13)], [.085, .06, .012]), .006)
    Pc.append(Piece('eq_corsage', [('+', ha), ('d', lambda P: bruit(P, 22, 2, 3, (1, .35, 1)) * .004)], 1300, .005, poids=poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 4), dens=.8))
    mt, P3 = mantelet(sq, 1.23, .40, .05, (.212, .30, .178), .078, .006, 4, .045); Pc.append(Piece('eq_mantelet', [('+', mt)], 1500, .0055, poids=deux(poids_segments(P3, 3)), dens=.85))
    c = hd + [0, .020, -.030]; ca = coque(groupe([ell(c, (.128, .150, .158)), cone(c + [0, .09, -.06], c + [0, .10, -.21], .09, .02), ell(c + [0, -.14, -.01], (.135, .09, .13))], .05), .0055, [((0, 0, 1), c + [0, 0, .125]), ((0, -1, 0), c + [0, -.20, 0])], .003, .012, TIS); ca = moins(ca, ell(c + [0, -.035, .17], (.090, .135, .13)), .008)
    Pc.append(Piece('eq_capuche', [('+', ca), ('d', lambda P: bruit(P, 16, 2, 8, (1, .5, 1)) * .005)], 1300, .005, poids=lambda P: np.array([poids_rigide('Head')(P[:1])[0] * t + poids_rigide('spine_03', .6, 'neck_01', .4)(P[:1])[0] * (1 - t) for t in pas(P[:, 1], 1.55, 1.66)]), dens=1.1))
    # manches ouvertes
    for s, x in (('l', 1), ('r', -1)):
        A, U, H = J['lowerarm_' + s], J['upperarm_' + s], J['hand_' + s]; g = tube([U + [x * .02, 0, 0], A, mel(A, H, .7) + [0, -.045, 0]], [.062, .058, .092], plat=((0, 0, 1), .75)); g = coque(g, .005, [((x, 0, 0), mel(A, H, .62)), ((-x, 0, 0), U + [x * .035, 0, 0])], .002, .012, TIS)
        Pc.append(Piece('eq_manche_' + s, [('+', g), ('d', lambda P: bruit(P, 18, 2, 5, (.5, 1, 1)) * .006)], 650, .005, poids=poids_segments({'upperarm_' + s: (U, A), 'lowerarm_' + s: (A, H)}, 5), dens=.75))
    # bâton : bois tordu, serre d'os autour d'un cristal
    L = .92; b = [('+', M(tube([(0, -.62, 0), (.014, -.3, .008), (-.008, 0, 0), (.010, .35, -.008), (0, L, 0)], [.011, .0155, .014, .016, .021]), BOI))]
    for i in range(4): a = i * math.pi / 2 + .5; d = np.array([math.cos(a), 0, math.sin(a)]); b += plus(M(tube([d * .012 + [0, L - .02, 0], d * .062 + [0, L + .055, 0], d * .066 + [0, L + .12, 0], d * .022 + [0, L + .195, 0]], [.014, .0135, .0105, .003]), OSS), k=.006)
    b += plus(M(ell((0, L + .095, 0), (.031, .056, .031)), LUE)) + plus(M(cyl((0, L - .05, 0), (0, L - .005, 0), .027, ar=.005), LAI), M(cyl((0, -.055, 0), (0, .06, 0), .0195, ar=.005), CUI))
    Pc.append(Piece('eq_baton', tiens(sq, b), 1000, .0044, poids=poids_rigide('hand_r'), dens=1.)); return Pc, sq

def peint_os(s, pal, k=None):
    """ossature nue : os, dents, orbites et yeux luisants"""
    k = s.masque('os_') if k is None else k; T = s.T; os_(s, k, pal['clair'], pal['moyen'], pal['sombre'], pal.get('sale', 1), mousse=pal.get('mousse'))
    q = T.P[k]; ex = np.maximum(pas(np.abs(q[:, 0]), .50, .92), pas(q[:, 1], .42, .02)) * .55; s.c[k] = mel(s.c[k], s.c[k] * C(pal.get('bout', '#8a6a4a')) * 1.1, ex[:, None])
    d = k[(T.id[k] == 3)]; q = bruit(T.P[d], 60, 2, 5); s.pose(d, mel(C(pal['dent']), C(pal['sombre']), (pas(-T.arete[d] + q * .2, 0, .5) * .7)[:, None]), .45, 0, 0)
    s.pose(k, C(pal['trou']), .95, t=s.doux((1, 4), 1, ('os_crane',))[k])
    cr = s.masque('os_crane'); hd = T.sq['Head']; y = k[(T.id[k] == 2)]; 
    if len(y):
        s.pose(y, C(pal['oeil']), .4); s.lueur(y, pal['oeil'], 1); c = T.P[y].copy(); c[:, 0] = np.abs(c[:, 0]); c = (c.min(0) + c.max(0)) / 2
        q = T.P[cr]; r = np.linalg.norm(np.c_[np.abs(q[:, 0]), q[:, 1:]] - c, axis=1); s.lueur(cr, pal['halo'], pas(r, .036, .006) ** 2 * np.where(np.isin(T.id[cr], (1, 2)), .75, .10))
    if any(n.startswith('eq_') for n in T.noms): peint_equip(s, pal)
