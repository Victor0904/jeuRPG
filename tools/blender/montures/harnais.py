# Sellerie : tapis et sangles posés sur la peau, siège sculpté, poignées, étriers. Partagé par le dragon et les chevaux.
from betes import *
from sculpture import *
from dragon_forme import CUIR, TAPIS, LAITON, Surface

def sur_peau(surf, centre, ang, plan=(0, 0), ep=.012):
    """point de la peau vu du centre sous l'angle `ang` (0 = dessus, 90 = flanc gauche), plan incliné : dy = plan[0]·cos + plan[1]"""
    a = math.radians(ang); d = np.array([math.sin(a), plan[0] * math.cos(a), math.cos(a)]); p, n = surf.vers(centre, d); return None if p is None else p + n * ep

def sans_envers(p, nu, nv):
    """ôte la face cachée contre la peau, garde la tranche"""
    q = (nu - 1) * (nv - 1); p['F'], p['UV'] = p['F'][:q] + p['F'][2 * q:], p['UV'][:q] + p['UV'][2 * q:]; return p

def drape(B, surf, centre, a0, a1, y0, y1, nu, nv, ep, zone, ourlet=None, dens=1.0, epaisseur=.014, dens_dos=.25):
    """pièce d'étoffe ou de cuir plaquée sur la peau, entre deux angles (0 = dos) et deux abscisses ; ourlet(v) règle l'angle du bas"""
    P = np.zeros((nu, nv, 3))
    for j in range(nv):
        v = j / (nv - 1); y = y0 + (y1 - y0) * v; c = np.array([0, y, centre(y)]); am = a1 * (ourlet(v) if ourlet else 1)
        for i in range(nu): q = sur_peau(surf, c, a0 + (am - a0) * i / (nu - 1), (0, 0), ep); P[i, j] = q if q is not None else P[i - 1, j]
    if a0 == 0: P[0, :, 0] = 0
    for _ in range(2): X = P.copy(); X[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; X[:, 1:-1] = (X[:, :-2] + 2 * X[:, 1:-1] + X[:, 2:]) / 4; P = X
    fn = lambda u, v: P; p = B.grille(fn, nu, nv, None, ep=epaisseur, zone=zone, mir=True, W={'Racine': 0}, dens=dens, dens_dos=dens_dos); p['W'] = surf.poids(p['V']); return sans_envers(p, nu, nv)

def sangle(B, surf, c, plan, larg, a0=0, a1=180, n=22, ep=.010, epaisseur=.012, zone=CUIR, dens=1.0):
    """ruban fermé autour du corps dans un plan incliné ; renvoie les points du milieu"""
    A = np.linspace(a0, a1, n); Q = np.array([sur_peau(surf, np.asarray(c, float), a, plan, ep) for a in A]); Q[[0, -1], 0] = np.where(np.array([a0, a1]) % 180 == 0, 0, Q[[0, -1], 0])
    for _ in range(3): X = Q.copy(); X[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4; Q = X
    T = norm(np.gradient(Q, axis=0)); nr = norm(Q - np.asarray(c, float)); nr = norm(nr - T * (nr * T).sum(1)[:, None]); b = np.cross(nr, T)
    def fn(u, v): return Q[:, None] + b[:, None] * ((v - .5) * larg)[..., None] + nr[:, None] * (np.abs(v - .5) * -.004)[..., None]
    p = B.grille(fn, n, 3, None, ep=epaisseur, zone=zone, mir=True, W={'Racine': 0}, dens=dens, dens_dos=.2); w = surf.poids(Q); idx = np.repeat(np.arange(n), 3); p['W'] = {k: np.r_[x[idx], x[idx]] for k, x in w.items()}; sans_envers(p, n, 3); return Q, nr, b

def medaille(B, c, nor, haut, r, W, zone=LAITON, bosse=.35, n=12, dens=1.0, mir=False):
    """disque bombé de laiton"""
    nor = norm(nor); s = norm(np.cross(haut, nor)); h = np.cross(nor, s); R = np.stack([s, nor, h], 1); q = [-.10, .25, .45, .62]; pts = [np.asarray(c, float) + nor * r * bosse * x for x in q]
    p = B.loft_exact(pts, [(r, r), (r * .97, r * .97), (r * .6, r * .6), (0, 0)], 'Racine', n, zone=zone, haut=h, dens=dens, mir=mir); p['W'] = {k: np.full(len(p['V']), float(np.ravel(w)[0])) for k, w in W.items()}; return p

def etrier(B, haut, sole, os_, larg=.135):
    """étrivière et étrier de laiton ; sole = point sous la semelle du cavalier"""
    s = np.asarray(sole, float); a = np.asarray(haut, float); t = s + [0, 0, .165]; l = larg / 2
    d = t - a; ox = norm(np.cross(d, [0, 1, 0])); fn = lambda u, v: a + d * u[..., None] + np.array([0, .040, 0]) * (v - .5)[..., None] + ox * (np.sin(np.pi * u) * .012)[..., None]; B.grille(fn, 5, 2, os_, ep=.010, zone=CUIR, mir=True, dens=.9)
    ar = [s + [l * x, 0, z] for x, z in ((-1.0, -.005), (-1.02, .05), (-.72, .115), (0, .158), (.72, .115), (1.02, .05), (1.0, -.005))]; B.loft(ar, [.010, .011, .011, .013, .011, .011, .010], os_, 5, 8, zone=LAITON, mir=True, haut=(0, 1, 0)); B.boite(s + [0, 0, -.010], (larg + .02, .070, .018), os_, ch=.006, zone=LAITON, mir=True)

def siege(B, top, y0, y1, os_, k=1., faces=340, troussequin=.17, pommeau=.10, panneaux=False):
    """siège sculpté du pommeau (y0, avant) au troussequin (y1) ; top(y) = arête du dos. Renvoie la hauteur du creux."""
    S = Sculpture(); y = lambda t: y0 + (y1 - y0) * t; z = lambda t, h: top(y(t)) + h * k; m = lambda x, t, h: (x * k, y(t), z(t, h))
    S.plus(Tube([m(0, -.02, pommeau), m(0, .20, .060), m(0, .48, .040), m(0, .78, .075), m(0, .98, troussequin * .85)], [(.085 * k, .038 * k), (.135 * k, .046 * k), (.175 * k, .048 * k), (.175 * k, .050 * k), (.130 * k, .036 * k)]), 0, paire=False)
    S.plus(Tube([m(0, 1.03, troussequin * 1.18), m(.10, 1.0, troussequin * 1.05), m(.175, .88, troussequin * .62), m(.195, .72, .05)], [.026 * k, .027 * k, .026 * k, .018 * k]), .03 * k)
    S.plus(Tube([m(0, -.06, pommeau * 1.25), m(.065, -.02, pommeau * 1.05), m(.125, .12, .045)], [.028 * k, .027 * k, .018 * k]), .03 * k)
    if panneaux: S.plus(Tube([m(.085, .16, -.010), m(.105, .45, -.018), m(.115, .90, -.004)], [(.050 * k, .050 * k), (.075 * k, .052 * k), (.062 * k, .050 * k)]), .035 * k)      # matelassure qui remplit le vide jusqu'au dos
    V, F, N, E = S.maille(.011 * k, faces); p = B.ajoute(V, F, deplie(V, F, 70), {os_: np.ones(len(V))}, CUIR, mir=True, dens=1.3); p['N'] = N; return z(.48, .088)
