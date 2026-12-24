# Cheval de selle : squelette et allures du cheval Quaternius (CC0) ; anatomie resculptée, crins, bride et selle, quatre robes.
# Cotes en unités du modèle d'origine, × K mètres. Z haut, il regarde -Y, sa gauche est +X.
from betes import *
from sculpture import *
from harnais import *
from dragon_forme import PEAU, OEIL
from dragon_peinture import relief_sellerie, couleurs_sellerie
K = .46
SELLE = -.17                                             # abscisse du creux de la selle, en mètres
CRIN, OREILLE, SABOT = 21, 22, 23
AXE = ['Back', 'Torso', 'Torso2', 'Torso3', 'Neck1', 'Neck2', 'Neck3', 'Head']
MEMBRES = ('FrontShoulder', 'FrontUpperLeg', 'FrontLowerLeg', 'IKFrontLeg', 'FF', 'BackShoulder', 'BackLeg', 'BackUpperLeg', 'BackLowerLeg', 'IKBackLeg', 'FFB')
OS = {n: n for n in ['Body', *AXE, 'Ear1.L', 'Ear1.R', 'Ear3.L', 'Ear3.R', *[f'{m}.{c}' for m in MEMBRES for c in 'LR'], *[f'Tail{i}' for i in range(1, 8)]]}
PARENT = {'Back': 'Body', **{b: a for a, b in zip(AXE, AXE[1:])}, 'Tail1': 'Back', **{f'Tail{i+1}': f'Tail{i}' for i in range(1, 7)}, 'Ear1.L': 'Head', 'Ear3.L': 'Ear1.L', 'FrontShoulder.L': 'Torso2', 'BackShoulder.L': 'Back',
          **{b + '.L': a + '.L' for m in (MEMBRES[:5], MEMBRES[5:]) for a, b in zip(m, m[1:])}}
base = charger_base('creatures/Horse_qvTrSG9pZF.glb', K, OS)                      # dès l'import : le chargement vide la scène
VUES = [(90, 2), (35, 12), (0, 4), (150, 18), (-60, 45), (90, 88), (80, 6, (0, -1.28, 1.80), .95), (30, 10, (0, -1.28, 1.80), .95), (70, 16, (0, -.25, 1.35), 1.5)]
FICHE = dict(texture=1024, height=2.2, emissif=1.5, allures={'marche': 1.35, 'trot': 4.0, 'course': 11.5},
             alias={'sprint': 'course', 'cheval': 'repos', 'galop': 'course', 'pas': 'marche', 'rugit': 'cabre', 'cri': 'cabre', 'saut_attaque': 'saut_obstacle', 'apparait': 'cabre'})

def pt(*p): return np.array(p, float) * K

def colonne(P):
    """poids le long de l'échine, de la croupe à la tête"""
    h = np.array([base['h'][n] for n in AXE]); C = np.vstack([h[0] + (h[0] - h[1]), h, h[-1] + pt(0, -.6, -.55)]); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; d = np.full(len(P), 1e9); s = np.zeros(len(P))
    for i in range(len(C) - 1): v = C[i + 1] - C[i]; t = np.clip((P - C[i]) @ v / (v @ v), 0, 1); q = np.linalg.norm(P - C[i] - t[:, None] * v, axis=1); m = q < d; d[m] = q[m]; s[m] = s0[i] + t[m] * (s0[i + 1] - s0[i])
    W, reste = {}, np.ones(len(P))
    for n, l in zip(AXE[:-1], s0[2:-1]): a = doux(-1, 1, (s - l) / (.16 * K if n == 'Neck3' else .30 * K)); W[n] = reste * (1 - a); reste = reste * a
    W['Head'] = reste; return W

def construire(B):
    h = base['h']; fils = {p: n for n, p in PARENT.items() if n not in ('BackShoulder.L', 'Tail1', 'FrontShoulder.L', 'Ear1.L')}
    for n in ('Body', *PARENT): B.os(n, h[n], h[fils[n]] if n in fils and np.linalg.norm(h[fils[n]] - h[n]) > .01 else h[n] + pt(0, -.12 if n[:2] == 'FF' else 0, -.3 if n[:4] == 'Tail' else .15), PARENT.get(n))
    B.sq['Head'] = (h['Head'], h['Head'] + pt(0, -.7, -.7), 'Neck3')
    T = lambda pts, r, haut=(0, 0, 1): Tube([pt(*p) for p in pts], [(x * K, x * K) if np.isscalar(x) else (x[0] * K, x[1] * K) for x in r], haut=haut); O = lambda c, r, R=None: Oeuf(pt(*c), np.array(r) * K, R); X = lambda a: rot((1, 0, 0), a); av = (0, -1, 0)

    # ── corps : tronc, encolure, membres
    S = Sculpture(); p = S.plus
    p(T([(0, -1.60, 2.86), (0, -1.20, 2.84), (0, -.60, 2.72), (0, .10, 2.70), (0, .75, 2.82), (0, 1.28, 2.95), (0, 1.60, 2.95)], [(.34, .46), (.50, .70), (.595, .70), (.635, .67), (.585, .60), (.52, .58), (.38, .46)]), 0, colonne, paire=False)
    p(T([(0, -1.05, 3.04), (0, -1.52, 3.36), (0, -1.96, 3.79), (0, -2.30, 4.12), (0, -2.52, 4.31)], [(.30, .62), (.245, .50), (.200, .385), (.180, .325), (.13, .22)]), .16 * K, colonne, paire=False)
    p(O((0, -.98, 3.38), (.17, .52, .22)), .16 * K, colonne, paire=False); p(O((.27, 1.16, 3.06), (.34, .62, .45)), .12 * K, 'Back'); p(O((.31, 1.50, 2.66), (.30, .34, .62), X(8)), .12 * K, ['BackLeg.L'], .1)                      # garrot, croupe, fesse
    p(O((.20, -1.66, 2.66), (.24, .15, .32)), .14 * K, 'Torso3'); p(O((.37, -1.26, 2.80), (.19, .34, .52), X(-22)), .20 * K, 'FrontShoulder.L'); p(O((.44, -.98, 2.52), (.16, .28, .30), X(20)), .10 * K, 'FrontShoulder.L')                       # poitrail, épaule, triceps
    p(T([(.39, -1.25, 2.56), (.415, -1.29, 2.10), (.42, -1.35, 1.62), (.42, -1.40, 1.26)], [(.18, .31), (.150, .225), (.108, .145), (.100, .108)], av), .10 * K, 'FrontUpperLeg.L'); p(O((.42, -1.42, 1.20), (.104, .112, .145)), .05 * K, 'FrontLowerLeg.L')
    p(T([(.42, -1.39, 1.10), (.42, -1.355, .80), (.42, -1.325, .50)], [(.080, .096), (.064, .088), (.070, .092)], av), .05 * K, 'FrontLowerLeg.L'); p(O((.42, -1.325, .43), (.084, .100, .092)), .04 * K, 'IKFrontLeg.L'); p(T([(.42, -1.345, .38), (.42, -1.42, .20)], [(.066, .072), (.084, .092)], av), .04 * K, 'IKFrontLeg.L')
    p(T([(.33, 1.22, 2.85), (.385, 1.12, 2.40), (.42, 1.16, 2.10)], [(.27, .50), (.225, .42), (.165, .26)], av), .12 * K, 'BackLeg.L'); p(T([(.42, 1.13, 2.16), (.42, 1.42, 1.80), (.42, 1.72, 1.47)], [(.165, .26), (.125, .205), (.088, .135)], av), .13 * K, 'BackUpperLeg.L')
    p(O((.42, 1.84, 1.33), (.096, .130, .150), X(-12)), .05 * K, 'BackLowerLeg.L'); p(O((.42, 1.955, 1.46), (.050, .060, .095), X(-10)), .05 * K, 'BackLowerLeg.L'); p(T([(.42, 1.865, 1.24), (.42, 1.84, .85), (.42, 1.815, .50)], [(.078, .110), (.066, .092), (.072, .094)], av), .05 * K, 'BackLowerLeg.L')
    p(O((.42, 1.80, .43), (.085, .100, .092)), .04 * K, 'IKBackLeg.L'); p(T([(.42, 1.785, .37), (.42, 1.70, .20)], [(.066, .072), (.084, .092)], av), .04 * K, 'IKBackLeg.L')
    V, F, N, E = S.maille(.0125, 1850); B.peau = q = B.ajoute(V, F, deplie(V, F), S.poids(B, V, E, .05 * K, 8, .12 * K), PEAU, mir=True); q['N'] = N; surf = Surface(q)

    # ── tête : raccord à l'encolure caché sous la têtière
    S = Sculpture(); p = S.plus; ax = norm([0, -.72, -.69]); R = np.stack([[1, 0, 0], -ax, np.cross([1, 0, 0], -ax)], 1)      # colonnes : côté, vers la nuque, vers le front
    p(T([(0, -2.20, 4.02), (0, -2.42, 4.24), (0, -2.60, 4.17), (0, -2.80, 4.00), (0, -3.00, 3.81), (0, -3.18, 3.64), (0, -3.32, 3.51), (0, -3.40, 3.43)], [(.13, .24), (.178, .30), (.196, .285), (.170, .235), (.124, .175), (.106, .140), (.112, .130), (.082, .085)]), 0, paire=False)
    p(O((.105, -2.60, 3.98), (.090, .235, .215), R), .05 * K); p(O((.150, -2.74, 4.155), (.062, .120, .055), R), .04 * K); p(O((.186, -2.795, 4.075), (.036, .058, .042), R), .022 * K, creuse=True)                                  # ganache, arcade, orbite
    p(T([(.115, -2.80, 3.93), (.105, -2.95, 3.80), (.085, -3.08, 3.70)], [.022, .020, .012]), .04 * K); p(T([(0, -2.75, 4.21), (0, -3.00, 3.985), (0, -3.22, 3.775)], [(.060, .030), (.050, .028), (.045, .022)]), .05 * K, paire=False)      # crête faciale, chanfrein
    p(O((.078, -3.325, 3.575), (.048, .080, .056), R), .03 * K); p(O((.104, -3.355, 3.585), (.022, .044, .028), R @ rot((0, 0, 1), -25)), .010 * K, creuse=True)                                                                 # naseaux
    p(O((0, -3.27, 3.375), (.066, .084, .044), R), .03 * K, paire=False); p(T([(.0, -3.46, 3.435), (.066, -3.42, 3.430), (.108, -3.30, 3.470), (.112, -3.16, 3.560)], [.012, .012, .012, .009]), .010 * K, creuse=True)                         # menton, bouche
    V, F, N, _ = S.maille(.0056, 1050); q = B.ajoute(V, F, deplie(V, F, 70), {'Head': np.ones(len(V))}, PEAU, mir=True, dens=1.55); q['N'] = N; crane = Surface(q); B.boule(pt(.150, -2.795, 4.077), np.array([.048, .056, .050]) * K, 'Head', 12, 8, zone=OEIL, mir=True, dens=2.4)
    a, up, co, de = pt(.105, -2.475, 4.47), norm([.22, -.18, 1]), norm([1, .55, -.1]), norm([.45, -1, .0])                                                                                                             # oreilles en cornet
    B.grille(lambda u, v: a + (up * u[..., None] * .40 + co * ((2 * v - 1) * .098 * (1 - u)**.7 * (.75 + 1.1 * u))[..., None] - de * ((1 - (2 * v - 1)**2) * .085 * (1 - u * .55))[..., None]) * K, 7, 6, ['Ear1.L', 'Ear3.L'], ep=.011 * K, zone=OREILLE, mir=True, dens_dos=1, dens=1.3)
    for y, os_ in ((-1.44, 'FF.L'), (1.675, 'FFB.L')): B.loft_exact([pt(.42, y + dy, z) for dy, z in ((.03, .245), (.0, .20), (-.035, .10), (-.070, 0))], [(x * K, w * K) for x, w in ((.080, .090), (.100, .114), (.114, .132), (.130, .152))], os_, 12, zone=SABOT, mir=True, haut=av)
    crins(B, surf); harnachement(B, surf, crane); B.attache.update(tete='Head', torse='Torso2', bouche='Head', dos='selle', sol='Body', main_d='FF.R', main_g='FF.L')

def droit(p):
    """mèche large et mince : remet les deux pans du dessus vers l'extérieur, celui du dessous vers la peau"""
    for i, f in enumerate(p['F']):
        n = np.cross(p['V'][f[1]] - p['V'][f[0]], p['V'][f[2]] - p['V'][f[1]]); dehors = n @ p['N'][f].mean(0) > 0
        if dehors == (i % 3 == 2): p['F'][i], p['UV'][i] = f[::-1], p['UV'][i][::-1]

def crins(B, surf):
    rng = np.random.default_rng(11); nuque, garrot = pt(0, -2.44, 4.30), pt(0, -1.12, 3.20); toit = lambda o: surf.vers(o, (0, .66, .75))[0]; Q = np.array([toit(nuque * (1 - t) + garrot * t) for t in np.linspace(0, 1, 24)]); Q[0] = pt(0, -2.36, 4.56)
    Q = catmull(Q[::3], 60)[0]; f = lambda t: np.array([np.interp(t, np.linspace(0, 1, 60), Q[:, j]) for j in (0, 1, 2)]); T = norm(np.gradient(Q, axis=0))
    for i, (t, o) in enumerate(((.18, 'Neck3'), (.48, 'Neck2'), (.80, 'Neck1'))): B.os(f'Crin{i+1}', f(t), f(t) + pt(0, .05, -.4), o)
    B.os('Toupet', pt(0, -2.56, 4.50), pt(0, -2.85, 4.25), 'Head'); cous = ['Neck1', 'Neck2', 'Neck3']
    def meche(b, d, n, L, l, W, **o): q = B.meche(b, d, n, L, l, None, zone=CRIN, W={'Head': 0}, seg=4, **o); droit(q); w = W(q['V'], q['at']['t']); q['W'] = {a: np.broadcast_to(x, len(q['V'])).copy() for a, x in w.items()}; return q
    # crinière : deux rangs de chaque côté, plus fournie à droite, racines sur la crête
    n = 20
    for cote, rangs in ((-1, ((.0, 1.0), (.5, .84))), (1, ((.25, .80), (.75, .62)))):
        for dec, lg in rangs:
            for i in range(n):
                t = min(1, max(0, (i + dec + rng.uniform(-.25, .25)) / n)); b = f(t) + np.array([cote * .012 * K, 0, .012 * K]); L = (.52 + .34 * math.sin(math.pi * min(1, t * 1.05 + .12))) * lg * rng.uniform(.85, 1.15) * K; d = norm([cote * .46, .24 + rng.uniform(-.12, .12), -.86]); C0 = B.poids(b[None], cous, .22 * K); g = np.array([1 - abs(t - x) / .34 for x in (.18, .48, .80)]).clip(0); g /= g.sum()
                meche(b, d, (cote * .72, 0, .70), L, rng.uniform(.185, .245) * K, lambda V, q: {**{o: w[0] * (1 - .8 * q) for o, w in C0.items()}, **{f'Crin{j+1}': .8 * q * g[j] for j in range(3)}}, courbe=.20, ep=.16, devers=rng.uniform(-.12, .22), peau=.55, dens=.9)
    for i in range(9):                                   # toupet entre les oreilles
        x = (i - 4) / 4; meche(pt(.055 * x, -2.50 - .03 * (i % 2), 4.545), norm([.22 * x, -.74, -.42]), (0, -.5, .86), rng.uniform(.32, .46) * K, .075 * K, lambda V, q: {'Head': 1 - .8 * q, 'Toupet': .8 * q}, courbe=.24, ep=.25, devers=rng.uniform(-.15, .15), peau=.55, dens=1.1)
    # queue : âme pleine et longues mèches
    q7 = [f'Tail{i}' for i in range(1, 8)]; ame = [(0, 1.74, 3.30), (0, 1.94, 3.18), (0, 2.09, 2.80), (0, 2.12, 2.35), (0, 2.10, 1.90), (0, 2.10, 1.45), (0, 2.13, 1.02), (0, 2.16, .72)]; B.loft([pt(*a) for a in ame], [r * K for r in (.055, .085, .125, .150, .145, .115, .070, 0)], q7, 9, 13, zone=CRIN, flou=.2 * K)
    C = catmull(np.array([pt(*a) for a in ame]), 40)[0]
    for i in range(26):
        t = .10 + .55 * (i / 26)**.9; j = int(t * 39); a = i * 2.4; r = np.interp(t, [0, .2, .5, .8], [.05, .10, .14, .12]) * K; no = norm([math.cos(a), math.sin(a), .12]); d = norm(C[min(39, j + 7)] - C[j] + no * .07 * K); L = rng.uniform(1.0, 1.45) * K * (1.15 - .35 * t)
        droit(B.meche(C[j] + no * r * .75, d, no, L, rng.uniform(.13, .19) * K, q7, .10, zone=CRIN, seg=5, ep=.25, devers=rng.uniform(-.14, .14), peau=.6, dens=.9))

def harnachement(B, surf, crane):
    top = lambda y: float(surf.vers((0, y, 2.7 * K), (0, 0, 1))[0][2]); xs = lambda y: 2.78 * K; zt = top(SELLE); B.os('selle', (0, SELLE, zt + .2), (0, SELLE - .2, zt + .2), 'Torso2')
    drape(B, surf, xs, 0, 74, SELLE - .285, SELLE + .37, 10, 10, .012, TAPIS, lambda v: .94 + .10 * math.cos(2 * math.pi * v) - .16 * abs(2 * v - 1)**6, dens=1.25); drape(B, surf, xs, 8, 80, SELLE - .215, SELLE + .11, 8, 6, .030, CUIR, lambda v: 1 - .20 * abs(2 * v - 1)**3 - .06 * v, epaisseur=.013, dens=1.1)
    z = siege(B, lambda y: top(SELLE) + .5 * (top(y) - top(SELLE)) - .006, SELLE - .225, SELLE + .28, 'selle', k=.92, faces=430, troussequin=.13, pommeau=.080, panneaux=True); b = np.array([0, SELLE, z + .105]); B.sq['selle'] = (b, b + [0, -.2, 0], 'Torso2')
    etrier(B, (.265, SELLE - .03, z - .12), b + [.36, -.15, -.617], 'selle', .125)
    # sangle, collier de chasse et sa médaille
    y = -.40; Q, n, _ = sangle(B, surf, (0, y, xs(y)), (.06, 0), .070); w = surf.poids(Q); at = lambda i: {k: v[i] for k, v in w.items()}; medaille(B, Q[13] + n[13] * .008, n[13], (0, 0, 1), .026, at(13), n=8, mir=True)
    c = np.array([0, -1.44 * K, 2.96 * K]); Q, n, _ = sangle(B, surf, c, (.62, 0), .042, epaisseur=.008); w = surf.poids(Q); medaille(B, Q[-1] + [0, -.018, .018], (0, -.88, -.45), (0, 0, 1), .052, at(-1), n=10, dens=1.4); [medaille(B, Q[i] + n[i] * .008, n[i], (0, 0, 1), .017, at(i), n=6, mir=True) for i in (12, 15, 18)]
    # bride : têtière et sous-gorge (sur la jointure), frontal, muserolle, montants, anneaux de mors
    tete = {'Head': 1.}; bande = dict(epaisseur=.006, dens=1.5); sangle(B, crane, pt(0, -2.44, 4.17), (.80, 0), .024, ep=.010, n=18, **bande); sangle(B, crane, pt(0, -2.60, 4.14), (-1.00, 0), .020, 0, 100, 11, ep=.007, **bande); sangle(B, crane, pt(0, -3.01, 3.78), (-.96, 0), .022, n=16, ep=.007, **bande)
    C = [pt(0, -2.50, 4.13) * (1 - t) + pt(0, -3.13, 3.60) * t for t in np.linspace(0, 1, 9)]; Q = np.array([crane.vers(c, (1, 0, 0))[0] + [.007, 0, 0] for c in C]); b_ = norm(np.array([0, .69, -.72])) * .010
    fn = lambda u, v: Q[:, None] + b_ * (2 * v - 1)[..., None]; q = B.grille(fn, 9, 2, 'Head', ep=.005, zone=CUIR, mir=True, dens=1.5); sans_envers(q, 9, 2); mors = Q[-1] + [.004, 0, 0]
    for p_, r in ((mors, .022), (Q[1] + [.003, 0, 0], .015), (crane.vers(pt(0, -3.01, 3.78), (1, 0, 0))[0] + [.010, 0, 0], .012)): medaille(B, p_, (1, -.1, 0), (0, 0, 1), r, tete, n=8, mir=True, dens=1.5)
    # rênes : du mors aux mains du cavalier, le long de l'encolure
    main = b + [.066, -.375, .218]; R = [mors + [.004, 0, -.004], pt(.225, -2.74, 3.52), pt(.285, -2.30, 3.66), pt(.265, -1.86, 3.90), pt(.20, -1.50, 4.10), main, main + [-.004, .115, .058]]; C = catmull(np.array(R), 15)[0]; s = np.linspace(0, 1, 15); q = B.loft_exact(C, [(.0045, .010)] * 15, 'Head', 4, zone=CUIR, mir=True, dens=1.0)
    u = np.interp(q['V'][:, 1], C[:, 1], s); g = lambda x, l: np.clip(1 - np.abs(u - x) / l, 0, 1); w = {'Head': doux(.42, .0, u), 'Neck3': g(.35, .3) * .6, 'Neck2': g(.55, .3) * .5, 'selle': doux(.45, 1., u)}; t = sum(w.values()); q['W'] = {k_: v / t for k_, v in w.items()}

# ── peinture
def relief(T):
    x, y, z = T.P.T / K; T.k = (np.abs(x), y, z); T.v = np.mod(np.arctan2(np.asarray(T.sa), np.asarray(T.ca)) / (2 * np.pi), 1).astype(f32); robe = T.zone == PEAU; jambe = doux(2.2, 1.7, z); te = doux(-2.42, -2.55, y)
    # poil ras : stries couchées le long du corps, verticales sur les membres, vers le nez sur la tête
    P = T.P; q = np.stack([P[:, 1] * .72 + P[:, 2] * .69, P[:, 0], P[:, 1] * .69 - P[:, 2] * .72], 1); a = bruit(P * np.array([1, .10, 1], f32), 190, 1); b = bruit(P * np.array([1, 1, .10], f32), 190, 2); c = bruit(q.astype(f32) * np.array([.12, 1, 1], f32), 190, 3); T.poil = ((a * (1 - jambe) + b * jambe) * (1 - te) + c * te).astype(f32)
    m = T.zone == CRIN; T.ao = np.where(robe, np.maximum(T.ao, np.where((y > .8) | (y < -1.9), .72, .58)), np.where(m, np.maximum(T.ao, .55), T.ao)).astype(f32)      # ce que la queue, les crins et la ganache cachent au repos se découvre en mouvement
    T.s = (np.sin(T.bord * 6 + T.rnd * 50 + T.t * 1.5) * .5 + np.sin(T.bord * 14 + T.rnd * 90 - T.t * 2) * .5).astype(f32); ame = m & (T.rnd < 0); T.veines = doux(.075, .01, np.abs(bruit(P, 5.5, 21) + .35 * bruit(P, 14, 22)))
    h = robe * (.0007 * T.poil + .0016 * fbm(P, 9, 3, 5) + .0010 * T.veines * (te + jambe * .6)) + m * .0016 * T.s + (T.zone == SABOT) * (.0003 * np.sin(z * 260 + bruit(P, 14, 4) * 2) + .0004 * bruit(P, 160, 6)) + (T.zone == OREILLE) * .0006 * T.poil
    return (h + relief_sellerie(T)).astype(f32)

TEINTES = {
    'bai': dict(dos='#4a220f', flanc='#8a4a21', clair='#c07f44', points='#17100e', nez='#2b1c19', crin=('#0e0a0a', '#3f2a20'), sabot=('#3a2f28', '#6d5c4b'), marque='#efe7d8', balzane=(1,), oeil='#3b1d0e', tapis=('#7c2420', '#d8ae5a')),
    'blanc': dict(dos='#bfbab4', flanc='#dbd6cc', clair='#f6f2e9', points='#a8a29c', nez='#6f5c5a', crin=('#b9b1a2', '#fbf6ea'), sabot=('#6d6257', '#a79a87'), marque='#fbf8f0', balzane=(), oeil='#241611', tapis=('#28456b', '#e0c27a'), pommele='#9b9da3'),
    'noir': dict(dos='#0f0e11', flanc='#201d21', clair='#55505c', points='#0a090b', nez='#161315', crin=('#08080a', '#3c3a46'), sabot=('#1c1a1a', '#474340'), marque='#e9e6e2', balzane=(0, 3), oeil='#2a1409', tapis=('#5a1b25', '#c9b27a')),
    'spectral': dict(dos='#0d2f38', flanc='#1c545c', clair='#8fe9da', points='#0a2229', nez='#0c262c', crin=('#1f8f8a', '#d6fff2'), sabot=('#1c6f70', '#a4fff0'), marque='#c9fff0', balzane=(), oeil='#eafffa', tapis=('#15293a', '#7fb8b4'), cuir=('#26313a', '#12191f', '#5f7f86'), laiton=('#8fa9a8', '#33474a', '#dff7f0'), lueur=1)}
def couleurs(T, te):
    C = TEINTES[te]; x, y, z = T.k; n = len(x); B_ = lambda h: np.broadcast_to(hexa(h), (n, 3)); q = fbm(T.P, 3.2, 3, 1); q2 = fbm(T.P, 9, 3, 2); tete = doux(-2.42, -2.58, y); Z = T.zone; arr = y > .2
    c = mel(B_(C['flanc']), hexa(C['dos']), doux(3.02, 3.42, z + .16 * q) * (1 - tete) * .75); c = mel(c, hexa(C['clair']), doux(2.62, 2.15, z + .12 * q) * doux(1.75, 2.1, z) * (1 - tete) * .45); c = mel(c, hexa(C['clair']), doux(.1, .7, T.N[:, 2]) * doux(-.1, .5, q2) * .16)
    if 'pommele' in C: r = np.abs(bruit(T.P, 11, 8) + .3 * bruit(T.P, 22, 9)); c = mel(c, hexa(C['pommele']), doux(.10, .42, r) * doux(1.6, 2.4, z) * (1 - tete) * doux(-1.9, -1.2, y) * .55)
    c = mel(c, hexa(C['points']), doux(1.75, 1.15, z + .10 * q) * .96); c = mel(c, hexa(C['points']), doux(.10, .0, x) * doux(3.35, 3.5, z) * (y > -1.1) * .5)
    # tête : pourtour des yeux et des naseaux, bout du nez sombre, étoile et liste blanches
    c = mel(c, hexa(C['nez']), tete * doux(3.80, 3.52, z + .03 * q) * .9); oe = np.sqrt((x - .175)**2 + (y + 2.795)**2 + (z - 4.077)**2); c = mel(c, hexa(C['nez']), tete * doux(.135, .070, oe) * .8); na = np.sqrt((x - .108)**2 + (y + 3.36)**2 + (z - 3.585)**2); c = c * (1 - .75 * doux(.050, .022, na) * tete)[:, None]
    ax = -(y + 2.5) * .72 - (z - 4.2) * .69; av_ = T.N[:, 1] * -.69 + T.N[:, 2] * .72; li = np.interp(ax, [.18, .26, .34, .48, .80, .98], [.0, .066, .050, .024, .030, .0]) + .012 * q2; c = mel(c, hexa(C['marque']), tete * doux(.010, -.006, x - li) * doux(.15, .45, av_) * (te != 'spectral'))
    for i in C['balzane']: p = (x * 0 + 1) * ((T.P[:, 0] > 0) == (i % 2 == 0)) * (arr == (i > 1)); c = mel(c, hexa(C['marque']), p * doux(.86, .70, z + .06 * q2))
    c = c * (1 + .10 * T.poil + .06 * q2)[:, None]
    m = Z == CRIN; f = np.clip(T.t * .8 + .22 * T.s + (T.rnd - .5) * .35, 0, 1); c = np.where(m[:, None], mel(B_(C['crin'][0]), hexa(C['crin'][1]), f * .8), c); o = Z == OREILLE; c = np.where(o[:, None], mel(mel(B_(C['flanc']), hexa(C['points']), doux(.45, 1., T.t) * .85), hexa(C['nez']) * 1.3, doux(.75, .35, T.bord) * (T.N[:, 1] < .05) * .7), c)
    s = Z == SABOT; c = np.where(s[:, None], mel(B_(C['sabot'][0]), hexa(C['sabot'][1]), doux(-.8, 1.2, .5 * np.sin(z * 130 + 3 * q2) + 1.6 * q2) * .55) * (1 - .35 * doux(.06, .0, z))[:, None], c); c = couleurs_sellerie(T, c, C['tapis'], **{k: C[k] for k in ('cuir', 'laiton') if k in C}); c = finir(T, c, T.h, .008, .9)
    ye = Z == OEIL; cy, cz = (y + 2.795) / .055, (z - 4.080) / .050; r = np.hypot(cy, cz); ir = mel(B_(C['oeil']), hexa('#060304'), doux(.75, .35, np.hypot(cy * .62, cz * 1.5)) * (0 if 'lueur' in C else 1)); ir = ir * (1 - .8 * doux(.8, 1.1, r))[:, None] if 'lueur' not in C else ir; ir = mel(ir, hexa('#ffffff'), doux(.24, .12, np.hypot(cy + .28, cz - .36)) * .85); c = np.where(ye[:, None], ir, c)
    emi = np.zeros((n, 3), f32)
    if 'lueur' in C:                                     # spectre : crins, sabots et yeux en feu follet, veines sous la peau, membres qui s'effacent en lumière
        e = np.where(m, .18 + .82 * doux(.15, 1, f), np.where(s, .75, np.where(ye, 1., np.where(Z == PEAU, .10 + .55 * T.veines * (.35 + .65 * doux(-.2, .5, q)) + .55 * doux(1.3, .25, z) + .10 * doux(.5, -.4, T.N[:, 2]), np.where(Z == TAPIS, .10 * doux(.70, .73, T.bord), 0))))); emi = np.clip(mel(B_('#1fa39a'), hexa('#c8ffec'), doux(.35, 1., e)) * e[:, None], 0, 1).astype(f32)
    rug = np.select([ye, m, s, Z == CUIR, Z == TAPIS, Z == LAITON], [.10, .50, .42, .55, .93, .32], .52 + .10 * T.poil - .08 * doux(.3, .9, T.N[:, 2])); return dict(col=c.astype(f32), emi=emi, rug=rug.astype(f32), metal=np.where(Z == LAITON, .9, 0.).astype(f32))

# ── allures
def clips(B):
    b = base['clips']; h = {n: Vector(B.sq[n][0]) for n in B.sq}; W = lambda x: math.sin(2 * math.pi * x)
    def crin(p, t, f, a, v=0.):
        """crins : balancement a (degrés) au rythme f (Hz, entier de cycles), v = vent de la course"""
        for i in (1, 2, 3): p.r(f'Crin{i}', -v + a * .5 * W(t * f - .12 * i), a * W(t * f - .10 * i - .2), 0)
        p.r('Toupet', a * .5 * W(t * f - .3), a * .4 * W(t * f), 0)
    def jambe(p, a, c, d, alpha=0., pat=0., sab=0.):
        """boulet posé à son appui de repos + d (mètres) ; alpha couche le canon ; pat, sab : flexion du paturon et du sabot"""
        g = 1 if c == 'L' else -1; q = Quaternion((1, 0, 0), math.radians(alpha)); d = Vector((d[0] * g, d[1], d[2]))
        if a == 'Av': p.ik(f'FrontUpperLeg.{c}', f'FrontLowerLeg.{c}', f'IKFrontLeg.{c}', h[f'IKFrontLeg.{c}'] + d, q)
        else: k, j = h[f'BackLowerLeg.{c}'], h[f'IKBackLeg.{c}']; p.ik(f'BackLeg.{c}', f'BackUpperLeg.{c}', f'BackLowerLeg.{c}', j + d + q @ (k - j), q)
        p.r(f'IK{"Front" if a == "Av" else "Back"}Leg.{c}', pat); p.r(f'{"FF" if a == "Av" else "FFB"}.{c}', sab)
    def referme(p, src, t, k):
        """plusieurs clips d'origine ne finissent pas où ils commencent : on les ramène à leur première pose"""
        p.base(b[src], t); d, w = Pose(B).base(b[src], 0), float(doux(.84, 1, k))
        for n in d.q: p.q[n] = p.q[n].slerp(d.q[n], w); p.d[n] = p.d[n].lerp(d.d[n], w)
    boucle = lambda nom, src, a, v=0., n=1: B.clips.__setitem__(nom, (b[src][0], lambda p, t, k: (referme(p, src, t, k), crin(p, k, n, a, v))))
    boucle('repos', 'Idle', 2.0); boucle('repos2', 'Idle_2', 2.0); boucle('broute', 'Eating', 2.5, n=3); boucle('marche', 'Walk', 5., 2, 2); boucle('course', 'Gallop', 13., 26.)
    def trot(p, t, k):
        """allure à deux temps, par diagonales, avec un temps de suspension"""
        p.base(b['Idle'], 0); z = W(2 * k + .06); p.l('Body', 0, 0, .030 * z - .015); p.r('Back', 1.2 * W(2 * k + .3), 1.4 * W(k), 1.2 * W(k)).r('Torso2', 0, -1.2 * W(k), -1.4 * W(k)); foul, ap = .98, .40
        for a, c, ph in (('Ar', 'L', 0), ('Av', 'R', .02), ('Ar', 'R', .5), ('Av', 'L', .52)):
            f = (k + ph) % 1
            if f < ap: x = f / ap; jambe(p, a, c, (0, foul * (x - .5), .035 * doux(.75, 1, x)), 20 * (x - .35), -26 * math.sin(math.pi * x) * .55, 14 * doux(.7, 1, x))
            else: x = (f - ap) / (1 - ap); e = x * x * (3 - 2 * x); s = math.sin(math.pi * x); jambe(p, a, c, (0, foul * (.5 - e), (.26 if a == 'Av' else .19) * s**.9 + .035 * (1 - x)**3), C(x, (0, 13), (.38, 74 if a == 'Av' else 52), (.85, -10), (1, -7)), 46 * s * (1 - x * .5), 20 * s)
        p.r('Neck1', -6 + 1.4 * W(2 * k + .2)).r('Neck2', -5).r('Head', 9 - 1.6 * W(2 * k + .1)); [p.r(f'Tail{i}', -9 if i == 1 else 2 + 2 * W(2 * k - .1 * i), 0, 3 * W(k - .08 * i)) for i in range(1, 8)]; crin(p, k, 2, 8, 9)
    B.clips['trot'] = (round(.62 * IPS) / IPS, trot); B.clips['saut_obstacle'] = (b['Gallop_Jump'][0], lambda p, t, k: (p.base(b['Gallop_Jump'], t), crin(p, k, 2, 12, C(k, (0, 22), (.35, -10), (.7, 34), (1, 22)))))
    def saut(p, t, k):
        """en l'air, en boucle : antérieurs repliés, postérieurs qui traînent ; la hauteur vient du jeu"""
        p.base(b['Gallop_Jump'], .66 + .07 * W(k)); p.d['Body'] = Vector(); crin(p, k, 1, 9, 14 + 8 * W(k + .2)); [p.r(f'Tail{i}', 3 * W(k - .08 * i)) for i in range(1, 8)]
    B.clips['saut'] = (1., saut)
    def cabre(p, t, k):
        """il se dresse sur ses postérieurs, bat l'air des antérieurs et retombe"""
        a = C(t, (0, 0), (.32, -.22), (.95, 1, 's'), (1.45, .92), (2.05, 0, 'a'), (2.2, -.08), (2.5, 0)); u, r = max(a, 0), max(-a, 0); p.base(b['Idle'], 0); th = -43 * u + 5 * r; piv = (h['IKBackLeg.L'] + h['IKBackLeg.R']) / 2 + Vector((0, -.05, .55)); q = Quaternion((1, 0, 0), math.radians(th)); co = h['Body']; p.q['Body'] = q; p.d['Body'] = piv + q @ (co - piv) - co + Vector((0, 0, -.07 * r - .10 * u))
        for c, ph in (('L', 0), ('R', .5)):
            jambe(p, 'Ar', c, (.02 * u, 0, 0)); w = u * W(t * 1.7 + ph)
            if u > .02: p.r(f'FrontUpperLeg.{c}', -58 * u - 16 * w).r(f'FrontLowerLeg.{c}', 96 * u + 30 * w).r(f'IKFrontLeg.{c}', 34 * u).r(f'FF.{c}', 14 * u)
            else: jambe(p, 'Av', c, (0, 0, 0))
        p.r('Neck1', 10 * u - 6 * r).r('Neck2', 10 * u).r('Head', 14 * u + 5 * u * W(t * 2.1) - 6 * r); [p.r(f'Ear1.{c}', 26 * u) for c in 'LR']; [p.r(f'Tail{i}', -10 * u if i < 3 else 5 * u, 0, 9 * u * W(t * 1.3 - .1 * i)) for i in range(1, 8)]; crin(p, t, 1.5, 12 * u + 2, -16 * u + 8 * r)
    B.clips['cabre'] = (2.5, cabre); boucle('ruade', 'Attack_Kick', 10., 4, 2); B.clips['touche'] = (b['Idle_HitReact_Left'][0], lambda p, t, k: (p.base(b['Idle_HitReact_Left'], t), crin(p, k, 1, 9))); B.clips['mort'] = (b['Death'][0], lambda p, t, k: (p.base(b['Death'], t), crin(p, k, 1, 6 * (1 - k))))
