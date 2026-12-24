# Anatomie des dragons : une même charpente, deux tempéraments (la monture élancée, Ignaroth massif), décrits par un génome G en unités, × G.K mètres.
# Repère Blender : Z haut, la bête regarde -Y, sa gauche est +X. Échine décrite de la nuque au bout de la queue.
from betes import *
from sculpture import *
from mathutils.bvhtree import BVHTree
PEAU, TETE, AILE, MEMB, CORNE, OEIL, DENT, GUEULE, LANGUE, CUIR, TAPIS, LAITON, CRETE, PAUP, GRIF, MACH = range(1, 17)

MONTURE = dict(K=1., faces=1850, faces_tete=800, vx=.026,
    # y, z, rayon côté, rayon haut
    echine=[(-2.92, 2.90, .13, .15), (-2.62, 2.84, .150, .185), (-2.28, 2.61, .165, .205), (-1.98, 2.30, .19, .24), (-1.66, 1.99, .235, .295), (-1.32, 1.76, .295, .375), (-.95, 1.61, .365, .475), (-.50, 1.52, .45, .56), (0, 1.53, .415, .50),
            (.45, 1.57, .325, .385), (.90, 1.55, .325, .38), (1.30, 1.48, .255, .295), (1.90, 1.35, .175, .20), (2.70, 1.17, .13, .15), (3.50, 1.03, .092, .105), (4.30, .97, .06, .068), (5.02, 1.0, .03, .034)],
    cou=[(-1.12, 1.68), (-1.45, 1.85), (-1.76, 2.08), (-2.04, 2.36), (-2.32, 2.64), (-2.60, 2.83), (-2.80, 2.89)],
    queue=[(1.12, 1.52), (1.55, 1.42), (2.0, 1.33), (2.45, 1.22), (2.9, 1.13), (3.35, 1.05), (3.8, 1.0), (4.25, .97), (4.65, .98), (5.05, 1.0)],
    corps=(.32, 1.56), thorax=(-.25, 1.58),
    epaule=(.16, -.52, 1.80), av=[(.35, -.60, 1.40), (.45, -.33, .98), (.45, -.58, .42), (.46, -.74, .09)], ar=[(.26, .95, 1.48), (.46, .55, .95), (.45, 1.10, .50), (.46, .94, .09)],
    gav=(1.22, 1.24), gar=(1.20, 1.24), doigt=.31, griffe=.17,
    aile=dict(S=(.24, -.16, 1.84), E=(1.22, .16, 2.12), W=(2.62, -.62, 2.30), r=(.120, .088, .060),
              D=[[(4.0, -.66, 2.40), (5.15, -.18, 2.34), (5.85, .62, 2.16)], [(3.78, .02, 2.42), (4.65, .95, 2.32), (5.0, 1.98, 2.08)], [(3.30, .42, 2.36), (3.78, 1.42, 2.24), (3.78, 2.48, 1.98)], [(2.68, .52, 2.26), (2.62, 1.42, 2.12), (2.42, 2.32, 1.88)]], flanc=(.26, 1.12, 1.66), feston=.17),
    tete=dict(o=(0, -2.80, 2.90), pique=15, e=1.14,
        cornes=[([(.080, .13, .110), (.135, -.10, .245), (.195, -.36, .300), (.235, -.62, .315), (.245, -.86, .385)], [.052, .047, .034, .021, 0], 8, 13), ([(.110, .06, .085), (.195, -.14, .115), (.245, -.32, .105), (.270, -.47, .130)], [.034, .029, .018, 0], 7, 8),
                ([(.150, .20, -.020), (.190, .10, -.040), (.225, -.02, -.045)], [.024, .018, 0], 6, 5), ([(.112, .33, .115), (.142, .23, .195), (.150, .14, .225)], [.020, .014, 0], 6, 5), ([(.088, .45, .090), (.108, .38, .150), (.112, .31, .170)], [.014, .010, 0], 5, 4)]))

def L_tete(G):
    t = G['tete']; a = math.radians(t['pique']); F, U = np.array([0, -math.cos(a), -math.sin(a)]), np.array([0, -math.sin(a), math.cos(a)]); o = np.array(t['o'], float)
    return (lambda x, f, h: o + (np.array([1., 0, 0]) * x + F * f + U * h) * t['e']), np.stack([[1, 0, 0], -F, U], 1)      # M : colonnes = côté, arrière, haut

class Echine:
    """repère curviligne du corps : s = distance depuis la nuque, os répartis le long"""
    def __init__(e, G):
        k = G['K']; p = np.array([(0, y * k, z * k) for y, z, _, _ in G['echine']]); r = np.array([(a * k, b * k) for _, _, a, b in G['echine']]); e.t = Tube(p, r, 120); e.C, e.R, e.H = e.t.C, e.t.R, e.t.H; e.coupe = G.get('coupe', 1.90) * k; m = p[:, 1] <= e.coupe + 1e-6; e.tronc = Tube(p[m], r[m], 90)      # au-delà de la coupe, la queue est un fuseau posé par queue_fine
        e.s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(e.C, axis=0), axis=1))]
        nc, nq = len(G['cou']) - 1, len(G['queue']) - 1; e.noms = [f'Cou{i}' for i in range(nc, 0, -1)] + ['Thorax', 'Corps', 'Bassin'] + [f'Queue{i}' for i in range(1, nq + 1)]
        L = G['cou'][nc - 1::-1] + [G['thorax'], (G['corps'][0] + .12, G['corps'][1])] + G['queue'][:nq]; e.lim = e.abscisse(np.array([(0, y * k, z * k) for y, z in L]))      # limites entre os voisins
    def abscisse(e, P, tout=False):
        P = np.asarray(P, float); d = np.full(len(P), 1e9); s = np.zeros(len(P)); ii = np.zeros(len(P), int); tt = np.zeros(len(P))
        for i in range(len(e.C) - 1):
            a, b = e.C[i], e.C[i + 1]; v = b - a; t = np.clip((P - a) @ v / (v @ v), 0, 1); q = np.linalg.norm(P - a - t[:, None] * v, axis=1); m = q < d; d[m] = q[m]; s[m] = e.s[i] + t[m] * (e.s[i + 1] - e.s[i]); ii[m] = i; tt[m] = t[m]
        return (s, ii, tt) if tout else s
    def section(e, P):
        """s, angle depuis le dessous (0 ventre, 180 dos, en degrés), distance au centre / rayon"""
        s, i, t = e.abscisse(P, True); t = t[:, None]; q = P - e.C[i] * (1 - t) - e.C[i + 1] * t; r = e.R[i] * (1 - t) + e.R[i + 1] * t; h = (q * e.H[i]).sum(1) / r[:, 1]; x = q[:, 0] / r[:, 0]
        return s, np.degrees(np.arctan2(np.abs(x), -h)), np.hypot(x, h)
    def poids(e, P):
        s = e.abscisse(P); f = np.maximum(np.interp(s, e.s, e.R.mean(1)) * .75, .04); W, reste = {}, np.ones(len(P))
        for n, l in zip(e.noms, e.lim): a = doux(-1, 1, (s - l) / f); W[n] = reste * (1 - a); reste = reste * a
        W[e.noms[-1]] = reste; return W
    def dessus(e, y=None, s=None, dh=0):
        """point sur l'arête du dos"""
        if s is None: s = np.interp(y, e.C[:, 1], e.s)
        f = lambda A: np.array([np.interp(s, e.s, A[:, j]) for j in range(A.shape[1])]); return f(e.C) + f(e.H) * (f(e.R)[1] + dh), f(e.H), f(e.t.T)

def squelette(B, G):
    k = G['K']; P = lambda *p: np.array(p[0] if len(p) == 1 else p, float) * k; m = lambda yz: P(0, *yz)
    B.os('Racine', (0, 0, 0), (0, -.5 * k, 0)); B.os('Corps', m(G['corps']), m(G['thorax']), 'Racine'); B.os('Thorax', m(G['thorax']), m(G['cou'][0]), 'Corps'); B.os('Bassin', P(0, G['corps'][0] + .12, G['corps'][1]), m(G['queue'][0]), 'Corps')
    B.cou = B.chaine('Cou', [m(p) for p in G['cou']], 'Thorax'); B.queue = B.chaine('Queue', [m(p) for p in G['queue']], 'Bassin'); Lt, _ = L_tete(G); lt = lambda *a: Lt(*a) * k
    B.os('Tete', lt(0, 0, 0), lt(0, .9, 0), B.cou[-1]); B.os('Machoire', lt(0, .08, -.10), lt(0, .95, -.13), 'Tete'); B.os('Paupiere.L', lt(*OE(G)), lt(*OE(G)) + P(.1, 0, 0), 'Tete'); B.os('Oreille.L', lt(.15, .0, .0), lt(.30, -.38, .03), 'Tete')
    a, b = G['av'], G['ar']; B.os('Epaule.L', P(G['epaule']), P(a[0]), 'Thorax'); B.os('Bras.L', P(a[0]), P(a[1]), 'Epaule.L'); B.os('AvantBras.L', P(a[1]), P(a[2]), 'Bras.L'); B.os('Main.L', P(a[2]), P(a[3]), 'AvantBras.L'); B.os('DoigtsAv.L', P(a[3]), P(a[3]) + P(0, -G['doigt'], -.05), 'Main.L')
    B.os('Cuisse.L', P(b[0]), P(b[1]), 'Bassin'); B.os('Tibia.L', P(b[1]), P(b[2]), 'Cuisse.L'); B.os('Metatarse.L', P(b[2]), P(b[3]), 'Tibia.L'); B.os('DoigtsAr.L', P(b[3]), P(b[3]) + P(0, -G['doigt'], -.05), 'Metatarse.L')
    w = G['aile']; B.os('Aile1.L', P(w['S']), P(w['E']), 'Thorax'); B.os('Aile2.L', P(w['E']), P(w['W']), 'Aile1.L'); W = np.array(w['W'], float); c = np.mean([d[0] for d in w['D']], 0); B.os('Aile3.L', P(W), P(W + (c - W) * .2), 'Aile2.L')
    for i, d in enumerate(w['D']): B.chaine(f'D{i+1}', [P(W)] + [P(x) for x in d], 'Aile3.L', '.L')
    B.os('Pli1.L', P(w['S']), P(w['E']), 'Aile1.L'); B.os('Pli2.L', P(w['E']), P(w['W']), 'Aile2.L')      # rabattent la voile avant sous le bras quand l'aile se ferme

def OE(G): return G['tete'].get('oeil', (.112, .335, .072))

def corps(B, G, E):
    """peau du tronc, du cou, de la queue et des pattes, d'une seule pièce"""
    k = G['K']; S = Sculpture(); P = lambda p: np.array(p, float) * k; T = lambda pts, r, **o: Tube([P(p) for p in pts], [(x * k, x * k) if np.isscalar(x) else (x[0] * k, x[1] * k) for x in r], **o)
    S.plus(E.tronc, 0, E.poids, paire=False); a, b, w = G['av'], G['ar'], G['aile']; ga, gr = G['gav'], G['gar']; mil = lambda p, q, t: tuple(np.array(p) * (1 - t) + np.array(q) * t); dec = lambda p, *d: tuple(np.array(p) + d)
    # poitrail, omoplates, muscles du vol
    ep = a[0]; S.plus(Oeuf(P((.10, ep[1] - .20, ep[2] - .14)), P((.17 * ga[0], .33, .22))), .12 * k, 'Thorax'); S.plus(Oeuf(P((ep[0] - .06, ep[1] + .06, ep[2] + .16)), P((.13 * ga[0], .25 * ga[0], .33)), rot((1, 0, 0), -14)), .10 * k, 'Epaule.L')
    s = w['S']; S.plus(Oeuf(P((s[0] - .05, s[1] + .02, s[2] + .0)), P((.15, .36, .14))), .10 * k, 'Thorax'); S.plus(T([dec(s, -.06, 0, -.03), mil(s, w['E'], .22), mil(s, w['E'], .5)], [w['r'][0] * 1.55, w['r'][0] * 1.25, w['r'][0] * .8]), .12 * k, 'Aile1.L')
    # patte avant
    S.plus(T([dec(ep, -.03, .04, .10), mil(ep, a[1], .45), a[1]], [(.135 * ga[0], .19 * ga[0]), (.115 * ga[0], .15 * ga[0]), .088 * ga[0]], haut=(0, -1, 0)), .09 * k, ['Bras.L'], .1 * k); S.plus(Oeuf(P(dec(a[1], 0, .035, .01)), P((.075 * ga[0],) * 3)), .05 * k, 'AvantBras.L')
    S.plus(T([a[1], dec(mil(a[1], a[2], .35), 0, .015, 0), a[2]], [.088 * ga[0], (.088 * ga[0], .108 * ga[0]), .058 * ga[1]], haut=(0, -1, 0)), .05 * k, 'AvantBras.L'); S.plus(T([a[2], mil(a[2], a[3], .5), a[3]], [.066 * ga[1], .058 * ga[1], (.082 * ga[1], .066 * ga[1])], haut=(0, -1, 0)), .04 * k, 'Main.L')
    S.plus(Oeuf(P(dec(a[3], 0, -.05, -.02)), P((.088 * ga[1], .12 * ga[1], .062))), .05 * k, 'DoigtsAv.L')
    # patte arrière
    S.plus(Oeuf(P(dec(b[0], .02, -.10, -.12)), P((.15 * gr[0], .30 * gr[0], .36 * gr[0])), rot((1, 0, 0), 22)), .13 * k, 'Cuisse.L'); S.plus(T([dec(b[0], .03, -.04, -.08), mil(b[0], b[1], .55), b[1]], [(.15 * gr[0], .25 * gr[0]), (.13 * gr[0], .185 * gr[0]), .092 * gr[0]], haut=(0, -1, 0)), .09 * k, 'Cuisse.L')
    S.plus(Oeuf(P(dec(b[1], 0, -.03, .0)), P((.08 * gr[0],) * 3)), .05 * k, 'Tibia.L'); S.plus(T([b[1], dec(mil(b[1], b[2], .36), 0, .03, -.01), b[2]], [.092 * gr[0], (.088 * gr[0], .118 * gr[0]), .052 * gr[1]], haut=(0, -1, 0)), .05 * k, 'Tibia.L')
    S.plus(Oeuf(P(dec(b[2], 0, .03, .02)), P((.05 * gr[1], .06 * gr[1], .06 * gr[1]))), .04 * k, 'Metatarse.L'); S.plus(T([b[2], mil(b[2], b[3], .5), b[3]], [.058 * gr[1], .055 * gr[1], (.08 * gr[1], .064 * gr[1])], haut=(0, -1, 0)), .04 * k, 'Metatarse.L'); S.plus(Oeuf(P(dec(b[3], 0, -.05, -.02)), P((.085 * gr[1], .12 * gr[1], .06))), .05 * k, 'DoigtsAr.L')
    for v, kk, o, fl in G.get('plus', lambda P, T: [])(P, T): S.plus(v, kk * k, o, fl * k)
    V, F, N, Ed = S.maille(G['vx'] * k, G['faces']); W = S.poids(B, V, Ed, .05 * k, 8, .14 * k); p = B.ajoute(V, F, deplie(V, F), W, PEAU, mir=True); p['N'] = N; B.sculpt, B.peau = S, p
    return p

class Surface:
    """peau complète pour poser sangles, tapis et crête dessus"""
    def __init__(s, p):
        V = p['V']; n = len(V); s.V = np.vstack([V, V * [-1, 1, 1]]); s.W = p['W']; s.arbre = BVHTree.FromPolygons(s.V.tolist(), [list(f) for f in p['F']] + [[i + n for i in f[::-1]] for f in p['F']]); s.n = n; s.kd = kdtree.KDTree(n)
        for i, v in enumerate(V): s.kd.insert(v, i)
        s.kd.balance()
    def vers(s, o, d, loin=9.):
        """dernier impact depuis l'extérieur : lance de loin vers o"""
        o, d = Vector(o), Vector(d).normalized(); h = s.arbre.ray_cast(o + d * loin, -d, loin); return (np.array(h[0]), np.array(h[1])) if h[0] else (None, None)
    def poids(s, P, noms=None):
        W = {}
        for j, p in enumerate(np.asarray(P)):
            q = s.kd.find_n((abs(p[0]), p[1], p[2]), 5); d = np.array([1 / (x[2] + .01)**2 for x in q]); d /= d.sum()
            for n, w in s.W.items():
                v = float(d @ w[[x[1] for x in q]])
                if v > 1e-3:
                    if p[0] < 0: n = n[:-2] + ('.R' if n.endswith('.L') else '.L') if n[-2:] in ('.L', '.R') else n
                    W.setdefault(n, np.zeros(len(P)))[j] = v
        return W

def pattes_doigts(B, G):
    k = G['K']; L, g = G['doigt'], G['griffe']
    for os_, q, ep, sg in (('DoigtsAv.L', G['av'][3], G['gav'][1], 1), ('DoigtsAr.L', G['ar'][3], G['gar'][1], 1)):
        q = np.array(q)
        for x, an, l in ((-.055, -16, .92), (.0, 3, 1.08), (.055, 22, .95), (-.05, -150, .55)):
            a = math.radians(an); d = np.array([math.sin(a), -math.cos(a), 0]); arr = abs(an) > 90; b = q + np.array([x * ep, -.05 + (.05 if arr else 0), -.012]); r = .050 * ep * (.85 if arr else 1); ln = L * l
            z = lambda t, h: b + d * ln * t + np.array([0, 0, h]); pts = [z(0, .012), z(.32, .055 if not arr else .03), z(.62, .03), z(.95, -.022)]
            B.loft([p * k for p in pts], [x_ * k for x_ in (r * .95, r * 1.02, r * .95, r * .78)], os_, 7, 6, zone=PEAU, mir=True, dens=.9)
            c = b + d * ln * .90 + np.array([0, 0, -.004]); B.griffe(c * k, (c + d * g * (.8 if arr else 1) + np.array([0, 0, -.058])) * k, np.array([0, 0, g * .22]) * k, (r * .66 * k, r * .82 * k), os_, 6, 4, zone=GRIF, mir=True, dens=.8)

def coons(c0, c1, d0, d1):
    """carreau tendu entre quatre courbes : c0, c1 le long de t en s = 0 et 1 ; d0, d1 le long de s en t = 0 et 1"""
    def f(s, t):
        s, t = np.asarray(s, float), np.asarray(t, float); S_, T_ = s[..., None], t[..., None]; P = lambda c, x: np.stack([np.interp(x, np.linspace(0, 1, len(c)), c[:, j]) for j in range(3)], -1)
        return (1 - S_) * P(c0, t) + S_ * P(c1, t) + (1 - T_) * P(d0, s) + T_ * P(d1, s) - ((1 - S_) * (1 - T_) * d0[0] + S_ * (1 - T_) * d0[-1] + (1 - S_) * T_ * d1[0] + S_ * T_ * d1[-1])
    return f

def aile(B, G, E):
    k = G['K']; w = G['aile']; P = lambda p: np.array(p, float) * k; S, El, W = P(w['S']), P(w['E']), P(w['W']); r0, r1, r2 = (x * k for x in w['r']); dents = w.get('dechire', 0); rg = np.random.default_rng(5)
    mil = lambda a, b, t: a * (1 - t) + b * t; up = np.array([0, 0, 1.])
    # bras : humérus et avant-bras, coude et poignet noueux
    B.loft([mil(S, El, .16), mil(S, El, .45) + up * .01 * k, mil(S, El, .8), El, mil(El, W, .22) - up * .0, mil(El, W, .55), W], [r0 * 1.02, r0 * .92, r1 * .98, r1 * 1.12, r1 * 1.05, r2 * 1.12, r2 * 1.35], ['Aile1.L', 'Aile2.L'], 10, 16, zone=AILE, mir=True, flou=r1 * 1.3)
    Ds = [np.vstack([W, *[P(x) for x in d]]) for d in w['D']]; C = [catmull(d, 25)[0] for d in Ds]
    for i, d in enumerate(Ds):
        q = [mil(d[0], d[1], .0), mil(d[0], d[1], .5), d[1], mil(d[1], d[2], .5), d[2], d[3]]; f = 1.08 if i == 0 else .9 if i < 3 else .82
        B.loft([C[i][int(round(x * 24))] for x in (0, .16, .34, .5, .67, .84, 1)], [r2 * f * x for x in (1.05, .74, .84, .56, .6, .36, .10)], [f'D{i+1}{j}.L' for j in (1, 2, 3)], 6, 12, zone=AILE, mir=True, flou=.10 * k, dens=.8)
        t = norm(C[i][-1] - C[i][-3]); B.griffe(C[i][-1] - t * .05 * k, C[i][-1] + t * .13 * k + np.array([0, .03, -.03]) * k, up * .01 * k, .016 * k, f'D{i+1}3.L', 5, 3, zone=CORNE, mir=True, dens=.7)
    a = norm(W - El); B.griffe(W + up * .02 * k, W + (a * .16 + np.array([.0, -.20, .10])) * k * w.get('pouce', 1), up * .07 * k, .040 * k, 'Aile3.L', 7, 6, zone=CORNE, mir=True); B.griffe(El + a * -.02 * k, El + np.array([-.02, .19, .07]) * k * w.get('pouce', 1), up * .03 * k, .034 * k, 'Aile2.L', 6, 5, zone=CORNE, mir=True)
    B.boule(W, (r2 * 1.45,) * 3, 'Aile2.L', 9, 6, zone=AILE, mir=True)      # poignet plein, visible aile repliée
    # membranes
    ch = lambda i: [f'D{i+1}{j}.L' for j in (1, 2, 3)]; feston = w['feston']
    def panneau(c0, c1, d0, fo, nu, nv, poids, num, creux):
        """d1 : bord de fuite festonné entre les deux pointes"""
        s = np.linspace(0, 1, 33); a, b = c0[-1], c1[-1]; vers = norm((a + b) / 2 - (c0[0] + c1[0]) / 2) * np.linalg.norm(b - a); d1 = a + (b - a) * s[:, None] - vers * (fo * 4 * s * (1 - s))[:, None]
        f = coons(c0, c1, d0, d1); n = norm(np.cross(c1[-1] - c0[0], c0[-1] - c0[0])); n = n * np.sign(n[2] or 1)
        def g(u, v):
            q = f(u, v); bomb = np.sin(np.pi * u) * np.minimum(v * 1.6, 1) * creux * k; q = q + n * bomb[..., None]
            if dents: q = q - vers / np.linalg.norm(vers) * ((v > .999) * np.abs(np.sin(u * 23 + num * 2) * np.sin(u * 9.7 + num)) * (u > .02) * (u < .98) * dents * k)[..., None]
            return q
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); p = B.grille(g, nu, nv, None, zone=MEMB, mir=True, mat=1, dens=.80, W=poids(u.ravel(), v.ravel())); p['at']['ca'], p['at']['sa'] = v.ravel().astype(f32), np.full(u.size, num, f32); p['at']['t'] = u.ravel().astype(f32); return p
    def chaine(i):
        def f(t): return B.poids(np.stack([np.interp(t, np.linspace(0, 1, 25), C[i][:, j]) for j in range(3)], 1), ch(i), .10 * k)
        return f
    def mele(*pw):
        o = {}
        for p, W_ in pw:
            for n, x in W_.items(): o[n] = o.get(n, 0) + p * x
        return o
    for i in range(3):
        d0 = np.repeat(W[None], 33, 0); panneau(C[i], C[i + 1], d0, feston * (1. if i else .8), 8, 12, lambda u, v, i=i: mele((1 - u, chaine(i)(v)), (u, chaine(i + 1)(v))), i + 1, .10)
    # grand panneau : du dernier doigt au flanc, tendu sous le bras
    bras = np.vstack([catmull(np.array([W, mil(W, El, .5) + [0, .03 * k, 0], El]), 17)[0], catmull(np.array([El, mil(El, S, .5) + [0, .04 * k, 0], S]), 17)[0][1:]]); FL = P(w['flanc']); fl = catmull(np.array([S, P((w['flanc'][0] + .05, (w['S'][1] + w['flanc'][1]) / 2, (w['S'][2] + w['flanc'][2]) / 2 + .03)), FL]), 25)[0]
    def pg(u, v):
        e = np.where(v <= 0, 1., 4 * u * (1 - u) / np.maximum(4 * u * (1 - u) + 2.2 * v, 1e-6)); A = B.poids(np.stack([np.interp(u, np.linspace(0, 1, 33), bras[:, j]) for j in range(3)], 1), ['Aile1.L', 'Aile2.L'], .08 * k); t = E.poids(np.stack([np.zeros(len(v)), *[np.interp(v, np.linspace(0, 1, 25), fl[:, j]) for j in (1, 2)]], 1)); t = {n: x for n, x in t.items() if np.max(x) > .01}
        return mele((e, A), ((1 - e) * (1 - u), chaine(3)(v)), ((1 - e) * u, t))
    panneau(C[3], fl, bras, feston * .9, 11, 11, pg, 4, .10)
    # voile avant, de l'épaule au poignet
    av = catmull(np.array([W, mil(W, S, .45) + np.array([0, -.10, -.02]) * k, S + np.array([.10, -.30, -.02]) * k]), 33)[0]; u, v = np.meshgrid(np.linspace(0, 1, 10), np.linspace(0, 1, 5), indexing='ij'); I = lambda c, x: np.stack([np.interp(x, np.linspace(0, 1, 33), c[:, j]) for j in range(3)], -1)
    fn = lambda u, v: I(bras, u) * (1 - v[..., None]) + I(av, u) * v[..., None] + up * (np.sin(np.pi * v) * np.sin(np.pi * u) * .04 * k)[..., None]
    A = B.poids(I(bras, u.ravel()), ['Aile1.L', 'Aile2.L'], .08 * k); q = doux(.0, 1, u.ravel()); av_ = {'Pli2.L': 1 - doux(.15, .85, u.ravel()), 'Pli1.L': doux(.15, .85, u.ravel()) * (1 - doux(.8, 1, u.ravel()) * .8), 'Thorax': doux(.15, .85, u.ravel()) * doux(.8, 1, u.ravel()) * .8}
    p = B.grille(fn, 10, 5, None, zone=MEMB, mir=True, mat=1, dens=.80, W=mele((1 - v.ravel(), A), (v.ravel(), av_))); p['at']['ca'], p['at']['sa'], p['at']['t'] = v.ravel().astype(f32), np.full(u.size, 0, f32), u.ravel().astype(f32)

def voile_crete(B, E, G, s0, s1, n, haut, penche=.55, zone=CRETE, os_=None):
    """crête du cou : rayons souples et voile festonnée"""
    k = G['K']; R = []
    for i in range(n):
        s = s0 + (s1 - s0) * i / (n - 1); a, h, t = E.dessus(s=s, dh=-.03 * k); H = haut((i + .5) / n) * k; d = norm(h + t * penche); R.append((a, a + d * H, s, H)); W = E.poids(np.array([a]))
        p = B.loft_exact([a, a + d * H * .35 + t * H * .015, a + d * H * .72 + t * H * .05, a + d * H * 1.10 + t * H * .14], [(.016 * k, .026 * k), (.013 * k, .020 * k), (.009 * k, .013 * k), (0, 0)], 'Corps', 5, zone=CORNE, haut=t, dens=.7); p['W'] = {n_: np.full(len(p['V']), w[0]) for n_, w in W.items() if w[0] > .01}
    A, Z, S_, _ = (np.array([r[j] for r in R]) for j in range(4)); x = np.linspace(0, 1, n)
    def fn(u, v):
        q = u * (n - 1); f = q - np.floor(q); I = lambda M: np.stack([np.interp(u, x, M[:, j]) for j in range(3)], -1); fe = 1 - .30 * 4 * f * (1 - f) * (v**1.5); return I(A) + (I(Z) - I(A)) * (v * fe)[..., None]
    nu = (n - 1) * 3 + 1; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, 4), indexing='ij'); w = E.poids(np.array([E.dessus(s=s)[0] for s in np.interp(u.ravel(), x, S_)])); w = {n_: q for n_, q in w.items() if q.max() > .01}
    p = B.grille(fn, nu, 4, None, zone=zone, mat=1, W=w, dens=.8); p['at']['ca'], p['at']['t'], p['at']['sa'] = v.ravel().astype(f32), (u.ravel() * (n - 1)).astype(f32) , np.full(u.size, 9, f32)

def lames(B, E, G, liste):
    """épines dorsales plates, couchées vers l'arrière : (s, longueur, largeur)"""
    k = G['K']
    for s, H, l in liste:
        a, h, t = E.dessus(s=s, dh=-.035 * k); W = E.poids(np.array([a])); p = B.griffe(a - t * l * .25 * k, a + (h * H * .80 + t * H * .75) * k, (h * .16 - t * .05) * H * k, (l * .22 * k, l * .62 * k), 'Corps', 5, 3, zone=CORNE, haut=t, dens=.75); p['W'] = {n: np.full(len(p['V']), w[0]) for n, w in W.items() if w[0] > .01}

def queue_fine(B, E, G, n=17, m=10):
    """fin de la queue en fuseau : trop mince pour la peau sculptée ; elle naît sous la peau et l'enveloppe"""
    k = G['K']; a = np.interp(E.coupe - .30 * k, E.C[:, 1], E.s); s = a + (E.s[-1] - a) * np.linspace(0, 1, n)**.92; I = lambda A: np.stack([np.interp(s, E.s, A[:, j]) for j in range(A.shape[1])], 1); d = (s - a) / k; f = np.interp(d, [0, .15, .30, .5], [.88, .97, 1.03, 1.0]); R = I(E.R) * f[:, None]
    p = B.loft_exact(I(E.C), [tuple(r) for r in R[:-1]] + [(0, 0)], B.queue[-1], m, zone=PEAU, haut=(0, 0, 1)); p['W'] = {n_: w for n_, w in E.poids(p['V']).items() if w.max() > .01}

def gouvernail(B, E, G, L=.95, l=.40):
    """palette au bout de la queue : voile horizontale à rayons"""
    k = G['K']; n = 5; s1 = E.s[-1]; q = B.queue; f = lambda s: np.array([np.interp(s, E.s, E.C[:, j]) for j in range(3)]); y = np.linspace(0, 1, n); A = np.array([f(s1 - L * k * (1 - .93 * x)) for x in y]); larg = np.array([.16, .62, 1., .86, .40]) * l; ar = np.array([.18, .30, .40, .52, .62]) * .8
    Z = A + np.stack([larg, ar, np.full(n, .02)], 1) * k
    for a, z in zip(A, Z): d = z - a; B.loft_exact([a, a + d * .4 + [0, -.02 * k, 0], a + d * .75 + [0, -.015 * k, 0], a + d * 1.08], [(.014 * k,) * 2, (.011 * k,) * 2, (.008 * k,) * 2, (0, 0)], q[-2:], 5, zone=CORNE, mir=True, dens=.7)
    def fn(u, v): x = u * (n - 1); g = x - np.floor(x); I = lambda M: np.stack([np.interp(u, y, M[:, j]) for j in range(3)], -1); return I(A) + (I(Z) - I(A)) * (v * (1 - .22 * 4 * g * (1 - g) * v))[..., None]
    nu = (n - 1) * 3 + 1; u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, 5), indexing='ij'); I = np.stack([np.interp(u.ravel(), y, A[:, j]) for j in range(3)], 1)
    p = B.grille(fn, nu, 5, None, zone=CRETE, mat=1, mir=True, W=B.poids(I, q[-3:], .12 * k), dens=.8); p['at']['ca'], p['at']['t'], p['at']['sa'] = v.ravel().astype(f32), (u.ravel() * (n - 1)).astype(f32), np.full(u.size, 8, f32)

def tete(B, G):
    """crâne, mâchoire, dents, yeux, cornes ; repère local : x côté, f vers le museau, h vers le haut"""
    k = G['K']; t = G['tete']; Lt, M = L_tete(G); L = lambda *a: Lt(*a) * k; e = t['e'] * k; T = lambda pts, r, **o: Tube([L(*p) for p in pts], [(x * e, x * e) if np.isscalar(x) else (x[0] * e, x[1] * e) for x in r], haut=M[:, 2], **o); O = lambda c, r, R=None: Oeuf(L(*c), np.array(r) * e, M if R is None else M @ R)
    f = t.get('forme', forme_tete); S, J = f(T, O, L)
    for sc, os_, z in ((S, 'Tete', TETE), (J, 'Machoire', MACH)):
        V, F, N, Ed = sc.maille(t.get('vx', .0115) * e, int(G['faces_tete'] * (1 if z == TETE else .30)), lisse=2); p = B.ajoute(V, F, deplie(V, F, 72), {os_: np.ones(len(V))}, z, mir=True, dens=1.75); p['N'] = N
        if z == TETE: B.crane = p
        else: B.mandibule = p
    # yeux et paupières
    c = OE(G); re = t.get('re', .047); B.boule(L(*c), (re * e,) * 3, 'Tete', 12, 8, zone=OEIL, mir=True, R=M, dens=2.6)
    def paup(a0, a1, sg):
        def fn(u, v):
            az = np.radians(-78 + 176 * u); el = np.radians(a0 + (a1 - a0) * v); r = re * (1.13 + .05 * v); x = np.cos(el) * np.sin(az); y = np.cos(el) * np.cos(az); return L(0, 0, 0) + ((np.stack([c[0] + y * r, c[1] + x * r * 1.06, c[2] + np.sin(el) * r], -1)) @ np.stack([M[:, 0], -M[:, 1], M[:, 2]])) * e
        return fn
    B.grille(paup(12, 88, 1), 9, 5, 'Paupiere.L', zone=PAUP, mir=True, dens=1.5); B.grille(paup(-30, -80, -1), 9, 4, 'Tete', zone=PAUP, mir=True, dens=1.5)
    # dents : crocs devant, puis rangée décroissante ; celles du bas passent en dedans
    dents(B, G, L, e)
    # peau tendue à la commissure : cachée bouche fermée, elle s'étire quand la mâchoire s'ouvre
    jo = t.get('joue', ((.118, .100, -.078), (.112, .094, -.108), .38)); u, v = np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 1, 5), indexing='ij')
    def joue(u, v): f_ = .02 + (jo[2] - .02) * u * (1 - .45 * u * np.sin(np.pi * v)); x = (jo[0][0] + (jo[0][1] - jo[0][0]) * u) * (1 - v) + (jo[1][0] + (jo[1][1] - jo[1][0]) * u) * v; return L(0, 0, 0) + np.stack([x, f_, jo[0][2] * (1 - v) + jo[1][2] * v], -1) @ np.stack([M[:, 0], -M[:, 1], M[:, 2]]) * e
    B.grille(joue, 6, 5, None, zone=GUEULE, mat=1, mir=True, W={'Tete': 1 - v.ravel(), 'Machoire': v.ravel()}, dens=1.2)
    # langue
    lf = t.get('langue', [(0, .12, -.125), (0, .40, -.118), (0, .66, -.112), (0, .84, -.10)]); B.loft([L(*p) for p in lf], [(.055 * e, .020 * e), (.060 * e, .020 * e), (.045 * e, .016 * e), (.006 * e, .006 * e)], 'Machoire', 8, 9, zone=LANGUE, haut=M[:, 2])
    # cornes
    for c_ in t['cornes']:
        pts, r, n, m, *cote = c_; casse = r[-1] > .012; g = cote[0] if cote else 1; p = B.loft([L(p[0] * g, *p[1:]) for p in pts], [(x * e, x * e * 1.12) for x in r[:-1]] + [(r[-1] * e,) * 2 if casse else (0, 0)], 'Tete', n, m, zone=CORNE, mir=not cote, dens=1.0)
        if casse:                                        # cassure en biseau, dentelée
            z, y = (L(q[0] * g, *q[1:]) for q in pts[-1:-3:-1]); ax = norm(z - y); d = (p['V'] - z) @ ax; b = np.abs(d) < .02 * e; p['V'][b] += ax * (np.random.default_rng(len(pts)).uniform(-1.3, .5, b.sum()) * r[-1] * e)[:, None]
    oreilles(B, G, L, e)

def forme_tete(T, O, L):
    """tête élancée : long chanfrein, arcades balayées vers les cornes, pommettes et mâchoire fines"""
    S = Sculpture(); p = S.plus; r1 = rot((1, 0, 0), 0)
    p(O((0, .10, .055), (.150, .24, .150)), 0, paire=False); p(T([(0, -.18, .02), (0, .08, .03)], [(.135, .15), (.15, .15)]), .06, paire=False)                                              # crâne, attache du cou
    p(T([(0, .22, .055), (0, .46, .030), (0, .70, .008), (0, .90, -.012), (0, 1.0, -.030)], [(.132, .115), (.100, .088), (.080, .068), (.074, .056), (.052, .036)]), .05, paire=False)                 # museau
    p(T([(0, .30, .125), (0, .55, .108), (0, .78, .066), (0, .92, .040)], [(.030, .026), (.026, .024), (.022, .020), (.02, .014)]), .035, paire=False)                                       # arête du nez
    p(O((.040, .925, .022), (.030, .060, .032)), .025); p(O((.052, .955, .032), (.013, .026, .012), rot((0, 0, 1), -20)), .010, creuse=True)                                             # naseaux
    p(T([(.070, .52, .092), (.112, .42, .122), (.142, .28, .142), (.140, .10, .165), (.115, -.06, .17)], [.014, (.030, .022), (.036, .028), (.036, .034), .040]), .030)                      # arcade
    p(T([(.070, .62, -.030), (.115, .42, -.022), (.150, .22, -.012), (.160, .03, .004)], [.022, .032, .040, .036]), .045)                                                                 # pommette
    p(O((.118, .06, -.075), (.055, .14, .085)), .06)                                                                                                                                # muscle de la mâchoire
    p(O((.150, .345, .068), (.052, .072, .042), rot((0, 0, 1), 14)), .020, creuse=True)                                                                                            # orbite
    p(O((0, .60, -.150), (.30, .52, .072)), .012, paire=False, creuse=True)                                                                                                          # palais plat
    p(T([(.040, .985, -.052), (.070, .86, -.064), (.082, .66, -.070), (.108, .42, -.078), (.128, .20, -.078)], [.016, .018, .017, .018, .020]), .018)                                          # lèvre
    p(O((0, .985, -.050), (.022, .035, .032)), .02, paire=False)                                                                                                                     # bec
    J = Sculpture(); p = J.plus
    p(T([(.105, .02, -.095), (.110, .16, -.125), (.092, .42, -.132), (.066, .70, -.126), (.040, .90, -.112)], [(.030, .050), (.032, .040), (.026, .032), (.022, .028), (.026, .028)]), .02)
    p(T([(0, .10, -.150), (0, .42, -.152), (0, .72, -.140), (0, .915, -.122)], [(.095, .026), (.080, .024), (.054, .022), (.030, .024)]), .035, paire=False)
    p(O((0, .86, -.150), (.020, .050, .034), rot((1, 0, 0), 25)), .02, paire=False)
    return S, J

def dents(B, G, L, e):
    for f, x, l, r in G['tete'].get('haut', [(.945, .050, .075, .0125), (.895, .064, .045, .010), (.835, .072, .085, .013), (.775, .076, .042, .009), (.72, .080, .036, .009), (.665, .084, .042, .009), (.61, .089, .034, .008), (.555, .095, .036, .008), (.50, .101, .030, .008), (.445, .107, .028, .007)]):
        z = G['tete'].get('hl', -.066); B.griffe(L(x, f, z), L(x * 1.02, f - .012, z - l), (L(x + .01, f + .01, z) - L(x, f, z)) * .4, r * e, 'Tete', 5, 3, zone=DENT, mir=True, dens=1.2)
    for f, x, l, r in G['tete'].get('bas', [(.905, .032, .062, .011), (.86, .042, .034, .008), (.80, .050, .036, .008), (.74, .055, .032, .008), (.68, .061, .030, .008), (.62, .067, .028, .007), (.56, .073, .026, .007)]):
        z = G['tete'].get('hb', -.108); B.griffe(L(x, f, z), L(x * 1.02, f - .008, z + l), (L(x + .01, f + .005, z) - L(x, f, z)) * .4, r * e, 'Machoire', 5, 3, zone=DENT, mir=True, dens=1.2)

def oreilles(B, G, L, e):
    """collerette mobile derrière la mâchoire : trois rayons et leur voile"""
    a = [L(*p) for p in G['tete'].get('collerette', [(.150, .06, .075), (.155, .03, .015), (.140, .02, -.055)])]; z = [L(*p) for p in G['tete'].get('collerette2', [(.36, -.42, .20), (.41, -.44, .02), (.33, -.34, -.16)])]; A, Z = np.array(a), np.array(z)
    for p, q in zip(A, Z): d = q - p; B.loft_exact([p, p + d * .4 + [0.012 * e, 0, 0], p + d * .75 + [.012 * e, 0, 0], p + d * 1.10], [(.017 * e,) * 2, (.013 * e,) * 2, (.009 * e,) * 2, (0, 0)], 'Oreille.L', 5, zone=CORNE, mir=True, dens=.9)
    def fn(u, v): x = u * 2; g = x - np.floor(np.minimum(x, 1.999)); I = lambda M: np.stack([np.interp(x, [0, 1, 2], M[:, j]) for j in range(3)], -1); return I(A) + (I(Z) - I(A)) * (v * (1 - .30 * 4 * g * (1 - g) * v))[..., None]
    p = B.grille(fn, 9, 5, 'Oreille.L', zone=CRETE, mat=1, mir=True, dens=1.1); u, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 5), indexing='ij'); p['at']['ca'], p['at']['t'], p['at']['sa'] = v.ravel().astype(f32), (u.ravel() * 2).astype(f32), np.full(u.size, 7, f32)
