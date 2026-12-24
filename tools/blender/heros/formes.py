# Formes et peintures communes aux tenues : pantalons, manches, gants, bottes, ceintures, lames, cornes.
from forge import *
from peinture import Toile, NEUTRE
JAMBES = ['thigh_l', 'calf_l', 'foot_l', 'pelvis']; BRAS = ['upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_l', 'spine_03']; PIED = ['foot_l', 'ball_l', 'calf_l']
TETE = rigide({'Head': 1}); EPAULE = rigide({'epaulette_l': 1}); MAIN = rigide({'hand_l': 1})

# ═════════════ formes communes
def culotte(C, off=.012, y1=1.03):
    """bassin fermé en dessous : les tuyaux de jambes en sortent"""
    n, m = 12, 20; f = np.linspace(0, 1, n)[:, None]; q = np.linspace(0, pi, m)[None]; f, q = np.broadcast_arrays(f, q); yb = .968 if C.f else .93; ph = np.where(f < .55, rad(-88) * (1 - f / .55), 0); y = np.where(f < .55, yb, yb + (y1 - yb) * (f - .55) / .45); D = np.stack([np.sin(q) * np.cos(ph), np.sin(ph), np.cos(q) * np.cos(ph)], -1); O = np.stack([0 * y, y, 0 * y - .025], -1)
    r = C.rayons(O, D, ('bassin', 'jambes', 'torse'), .3); lim = np.where(ph < 0, .175 * np.cos(ph) ** 2 + (.05 if C.f else .10) * np.sin(ph) ** 2, .2); r = np.minimum(np.nan_to_num(r, nan=.045 if C.f else .3), lim)
    for _ in range(3): r = _fl(r)
    return O + D * (r + off)[..., None]
from forge import _flou, poids_corps, I
_fl = lambda r: _flou(r, sym=True, symf=True)
def poids_culotte(C, P):
    """l'entrejambe tient au bassin : les cuisses n'emmènent que les côtés, chacune le sien"""
    w = poids_corps(C, P, ['pelvis', 'thigh_l', 'thigh_r', 'spine_01']); x = P[..., 0]
    for o, k in (('thigh_l', x), ('thigh_r', -x)): w[..., I[o]] *= doux(.012, .085, k)
    w[..., I['pelvis']] += 1 - w.sum(-1); return w
def chausse(p, peint, off=.012, l1=1.95, bas=None, dens=.8, dpeint=None):
    """pantalon : bassin + deux tuyaux"""
    p.nappe('culotte', lambda C: culotte(C, off), dpeint or peint, poids_culotte, sym=True, dens=dens * .7); p.nappe('tuyau', lambda C: C.jambe(-.15, l1, nv=18, nu=17, off=bas or off, lisse=2), peint, sym=True, ferme=True, garde=JAMBES, dens=dens)
def manche(p, peint, a0=-.05, a1=1.1, off=.012, dens=.8, nv=11, epais=0., nom='manche', garde=BRAS, lisse=2):
    p.nappe(nom, lambda C: C.bras(a0, a1, nv=nv, nu=15, off=off, lisse=lisse), peint, sym=True, ferme=True, garde=garde, dens=dens, epais=epais, bords='b')
def tunique(p, peint, t0=-.05, t1=1.95, off=.012, dens=.8, conv=1, nv=18, **k):
    p.nappe('tunique', lambda C: C.torse(t0, t1, nv=nv, nu=20, off=off, conv=conv), peint, sym=True, garde=BUSTE + ['neck_01'], dens=dens, **k)
def col(C, h=.05, r0=.012, r1=.02, th=(0, pi), nv=4, nu=18, bas=1.86, avant=0., arr=0.):
    """collet dressé à la base du cou ; avant / arr : hauteur ajoutée devant / derrière"""
    b = C.torse(bas - .02, bas, 2, nu, off=r0, th=th)[-1]; q = np.linspace(*th, nu); c = b.copy(); c[:, 0] = 0; c[:, 2] = -.045 if C.f else -.025; d = norme((b - c) * [1, 0, 1]); hh = (h + avant * (1 + np.cos(q)) / 2 + arr * (1 - np.cos(q)) / 2) * C.k; v = np.linspace(0, 1, nv)[:, None]
    return b[None] + (d[None] * (r1 * v ** 1.4)[..., None]) + np.array([0, 1, 0]) * (hh[None] * v)[..., None]
def gant(p, peint, off=.0028, dens=1.25):
    """gant tiré de la main du corps : dessus et paume projetés à plat"""
    def g(sens):
        def f(C):
            P, T, W = C.z['mains']; g_ = np.nonzero(P[:, 0] > 0)[0]; o = np.full(len(P), -1); T = T[(P[T][:, :, 0] > 0).all(1)]; n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, i], n) for i in range(3)]; N = norme(N); T = T[(n[:, 1] > 0) == sens]; u = np.unique(T); o[u] = np.arange(len(u)); Q = P[u]; lo, hi = P[g_].min(0), P[g_].max(0); uv = np.stack([(Q[:, 0] - lo[0]) / (hi[0] - lo[0]), (Q[:, 2] - lo[2]) / (hi[2] - lo[2])], -1); return Q + N[u] * off, N[u], uv, o[T], np.pad(W[u], ((0, 0), (0, NO - len(OS))))
        return f
    p.maille('gant', g(True), peint, dens=dens); p.maille('paume', g(False), peint, dens=dens * .6); return p
def pied(C, off=.012, z0=None, z1=None, nv=13, nu=13, haut=1., bout=.55, pointe=0.):
    """dessus de chaussure : arceaux de la pointe (v=0) au talon (v=1), du bord extérieur au bord intérieur"""
    P = C.z['pieds'][0]; P = P[P[:, 0] > 0]; a, b = P[:, 2].min() - off * .6, P[:, 2].max() + off * 1.3; z = np.linspace(z1 or b, z0 or a, nv); s = np.linspace(0, pi, nu); out = []
    for i, w in enumerate(z):
        q = P[np.abs(P[:, 2] - np.clip(w, a + .03, b - .035)) < .022]; x0, x1 = q[:, 0].min() - off, q[:, 0].max() + off; h = min(q[q[:, 1] < .115][:, 1].max() + off, .125) * haut; f = np.clip((b - w) / .05, 0, 1); f = (1 - (1 - f) ** 2) ** bout; g = np.clip((w - a) / .035, 0, 1); g = (1 - (1 - g) ** 2) ** .5; k = f * g; cx = (x0 + x1) / 2; l = (x1 - x0) / 2 * max(k, .02); out.append(np.stack([cx + l * np.sign(np.cos(s)) * np.abs(np.cos(s)) ** .8, h * (.35 + .65 * f) * np.sin(s) ** .7 + pointe * (1 - f), np.full(nu, w)], -1))
    return np.stack(out)
def semelle(C, off=.016, h=.02, talon=.0):
    """tranche de semelle : contour du pied, fermé"""
    A = pied(C, off, nv=12); c = np.concatenate([A[:, 0], A[::-1, -1]]); c = np.concatenate([c, c[:1]]); c[:, 1] = 0; m = c[:, :].mean(0); lo = c.copy(); lo[:, 1] = -.004; hi = c.copy(); hi[:, 1] = h + talon * doux(-.02, -.08, c[:, 2]); f = m + (lo - m) * .02; f[:, 1] = -.004; return np.stack([f, lo, hi])
def botte(p, peint, psem, l0=1.35, off=.012, evase=.0, dens=.85, poff=.012, tige_off=None, pointe=0., revers=None, talon=0.):
    p.nappe('tige', lambda C: C.jambe(l0, 2.02, nv=12, nu=17, off=tige_off or (lambda q, l: off + evase * doux(l0 + .28, l0, l) + .004 * doux(1.8, 2, l)), lisse=2), peint, sym=True, ferme=True, garde=['calf_l', 'foot_l'], dens=dens, epais=.006, bords='h')
    p.nappe('pied', lambda C: pied(C, poff, pointe=pointe), peint, sym=True, garde=PIED, dens=dens); p.nappe('semelle', lambda C: semelle(C, poff + .004, .02, talon), psem, sym=True, garde=PIED, dens=.6)
def anneau(C, t, h, off, nu=26, bombe=.003, th=(0, pi)):
    """ceinture : bande autour de la taille, à la hauteur t du buste"""
    b = C.torse(t - .02, t + .02, 3, nu, off=off, conv=2, th=th)[1]; n = b * [1, 0, 1]; n = norme(n - np.array([0, 0, -.025])); v = np.linspace(-1, 1, 5)[:, None]; return b[None] + (np.array([0, 1, 0]) * h / 2) * v[..., None] + n[None] * (bombe * (1 - v ** 2))[..., None]
def boucle(C, t, off, l, h, y=0., bombe=.012, x=0.):
    """plaque bombée à l'avant de la ceinture (moitié gauche si sym)"""
    b = C.torse(t - .02, t + .02, 3, 40, off=off, conv=2)[1]; u = np.linspace(0, 1, 7); X = u * l; i = b[:, 0].argmax() + 1; z = np.interp(X, b[:i, 0], b[:i, 2]); v = np.linspace(-1, 1, 7)[:, None]; e = (1 - u[None] ** 2) ** .5 * (1 - v ** 2) ** .5; return np.stack([np.broadcast_to(X, (7, 7)), b[0, 1] + y + v * h / 2 * (1 - .0 * u), z + bombe * e + .003], -1)
def pan(C, x0, x1, y0, y1, d=.03, bas=0., nu=7, nv=10, evase=1.1, courbe_=.0, th0=None, pointe=0., sur=None):
    """pan de tissu ou tassette qui pend de la ceinture ; x en demi-largeurs, suit la hanche ; pointe : bas en V"""
    q0, q1 = (x0, x1); v = np.linspace(0, 1, nv)[:, None]; q = np.linspace(q0, q1, nu)[None]; v, q = np.broadcast_arrays(v, q); y = y0 + (y1 - y0) * v; O = np.stack([0 * y, y, 0 * y - .03], -1); D = np.stack([np.sin(q), 0 * q, np.cos(q)], -1); c = C.rayons(O, D, ('bassin', 'jambes', 'torse'), .3); c = np.nan_to_num(c, nan=.12); c = np.maximum.accumulate(c[::-1], 0)[::-1]
    for _ in range(3): c = _flou(c, sym=x0 == 0)
    w = (q - q0) / (q1 - q0); m = (1 - np.abs(2 * w - 1)) if x0 != 0 else (1 - w); r = c + d + evase * .06 * (1 - v) + courbe_ * np.sin(pi * w); r = np.maximum(r, _dessus(sur(C), q, y) + .010) if sur else r; P = O + D * r[..., None]; P[..., 1] -= pointe * m * (1 - v) ** 2; return P
def _dessus(P, q, y):
    """rayon d'une jupe déjà posée, à l'angle q et à la hauteur y : ce qui passe par-dessus ne la traverse pas"""
    a = np.arctan2(P[0, :, 0], P[0, :, 2] + .03); a[-1] = max(a[-1], a[-2]); R_ = np.hypot(P[..., 0], P[..., 2] + .03); i = np.interp(y, P[:, 0, 1], np.arange(len(P))); j = np.interp(q, a, np.arange(len(a))); i0, j0 = np.minimum(i.astype(int), len(P) - 2), np.minimum(j.astype(int), len(a) - 2); f, g = i - i0, j - j0; return (R_[i0, j0] * (1 - g) + R_[i0, j0 + 1] * g) * (1 - f) + (R_[i0 + 1, j0] * (1 - g) + R_[i0 + 1, j0 + 1] * g) * f
def lames(p, peint, rangs=((-.02, .26, .040), (.16, .40, .032), (.31, .54, .025)), ouv=1.75, evase=.012, epais=.008, dens=1., dent=0., nu=17):
    """lames articulées sous l'épaulière : bandes autour du bras, du haut vers le coude"""
    for i, (a0, a1, o) in enumerate(rangs): p.nappe(f'lame{i}', lambda C, a0=a0, a1=a1, o=o: C.bras(a0, a1, nv=5, nu=nu, off=lambda q, a: (o + evase * doux(a0, a1, a) + .010 * cloche(q, pi, .5)) * C.k, th=(pi - ouv, pi + ouv), lisse=3) + np.array([1, 0, 0]) * (dent * doux(a0, a1, np.linspace(a1, a0, 5))[:, None] * np.maximum(np.cos(np.linspace(-ouv, ouv, nu)), 0)[None])[..., None], peint, poids=rigide({'epaulette_l': 1 - i * .3, 'upperarm_l': i * .3}), sym=True, epais=epais, bords='bgd', dens=dens)
def corne(C, base, pts, r, k=8, n=9, plat=1., tete=False):
    """corne ou pointe : points relatifs à la base, rayon qui s'effile"""
    p = courbe(np.asarray(pts, float) * C.k, n) + base; t = np.linspace(0, 1, n); return tige(p, r * C.k * (1 - t ** 1.4 * .96), k, plat)
def surdome(C, b, a, h=0., **k):
    """point de la surface d'une épaulière"""
    return C.dome(b, b + 1, a, a + 1, nv=2, nu=2, off=h, **k)[0, 0]

# ═════════════ peintures communes
def semelle_p(c='#2a1c13'):
    def f(t): t.fond('cuir', c); t.coul *= (.75 + .5 * t.v)[..., None]; t.trait([(0, t.H * .8), (t.W, t.H * .8)], .004, h=-.002); t.sale = .7
    return f
def tissu_p(c, val=1., mat='tissu', bord=None, cotes='b', plis=.12, matelas=0., liseré=None, l=.014):
    """étoffe : trame, plis, bord ; matelas : pas du matelassage en losanges"""
    def f(t):
        t.fond(mat, c, val); t.trame()
        if matelas:
            a, b = (t.x + t.y) / matelas, (t.x - t.y) / matelas; d = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))) * matelas * .7; t.haut += .004 * doux(0, matelas * .3, d); t.coul *= (.62 + .45 * doux(0, matelas * .18, d))[..., None]
        else: t.plis(f=plis)
        if bord: t.bordure(l, *bord, h=.0012, cotes=cotes); t.coutures(cotes, l + .004, c=liseré or '#cdb98c')
    return f
def cuir_p(c, val=1., bord=None, cotes='bh', l=.012, coutures=True, sale=0.):
    def f(t):
        t.fond('cuir', c, val); g, _ = t.cellules(.006, .9); t.haut += .0005 * doux(0, .0015, g); t.haut += t.bruit(.05, (2, 1)) * .0012; t.sale = sale
        if bord: t.bordure(l, *bord, h=.0016, cotes=cotes); 
        if coutures: t.coutures(cotes, (l if bord else 0) + .006, c='#c8a877')
    return f
def mailles_p(c='#a9b0b8', val=1., pas=.013, bord=None, cotes='b', l=.012):
    def f(t):
        t.mailles(1, pas, c, val); t.haut += t.bruit(.06, (1, 2)) * .002
        if bord: t.bordure(l, *bord, cotes=cotes)
    return f
def gant_p(c, plaques=None, val=1., doigts=True):
    """gant : cuir, lames articulées sur les doigts si plaques=(matière, couleur)"""
    def f(t):
        t.fond('cuir', c, val); t.haut += t.bruit(.02) * .0008
        if plaques:
            pas = .021; k = np.mod(t.x, pas) / pas; m = doux(t.W * .16, t.W * .18, t.x); t.pose(m, *plaques); t.haut += m * .003 * k; t.coul *= (1 - .55 * m * doux(.16, 0, k))[..., None]
        else: 
            for x in (.42, .55, .68, .81): t.trait([(t.W * x, 0), (t.W * x, t.H)], .003, h=-.0012)
    return f

FORGES = {}
def tenue(f): FORGES[f.__name__] = f; return f


# ═════════════ accessoires
def sacoche(p, ang, c, l=.062, h=.075, t=.12, nom='sacoche', off=.045, ep=.034, metal='#b08a4a'):
    """sacoche bombée accrochée à la ceinture ; ang : angle autour de la taille (négatif = à droite)"""
    def geo(C):
        q = abs(ang); b = C.torse(t - .01, t + .01, 2, 3, off=off, conv=2, th=(q - .05, q + .05))[0, 1]; d = np.array([np.sin(q), 0, np.cos(q)]); s = np.array([np.cos(q), 0, -np.sin(q)]); u = np.linspace(-1, 1, 9)[None]; v = np.linspace(-1, 1, 8)[:, None]; e = ((1 - np.abs(u) ** 3.2) * (1 - np.abs(v) ** 3.2)) ** .45; w = l / 2 * (1 + .10 * (1 - v)); P = b + s * (u * w)[..., None] + np.array([0, 1, 0]) * (v * h / 2 - .012)[..., None] + d * (ep * e - .012)[..., None]; return P * [1 if ang > 0 else -1, 1, 1]
    def pt(t_):
        cuir_p(c, bord=None, coutures=False)(t_); y = t_.H * .45 + .012 * np.cos((t_.u - .5) * pi) * -1; m = t_.y > y; t_.haut += m * .003; t_.coul *= (1 - .45 * t_.px(np.abs(t_.y - y + .002), .003))[..., None]; t_.couture((t_.y - y - .006, t_.x), c='#c8a877'); t_.coutures('bgd', .006); t_.rivets([(t_.W / 2, t_.H * .45 + .004)], .007, 'or', metal)
    p.nappe(nom, geo, pt, poids=rigide({'pelvis': .75, 'spine_01': .25}), inv=ang < 0, dens=.8); return p
def capuche(C, off=.026, pointe=.03, ouv=1.0, bas=-62, avance=.02, nv=18, nu=20):
    """capuche : coque du crâne ouverte sur le visage, pointe en arrière, bord avancé"""
    return C.tete(bas, 89, nv, nu, conv=5, lisse=3, off=lambda q, h: off + avance * cloche(h, .55, .7) * doux(1.7, .3, q) + pointe * cloche(q, pi, .9) * cloche(h, .75, .5) + .012 * cloche(q, pi, 1.0) + .020 * doux(rad(-35), rad(bas), h), ouvre=lambda ph: ouv * np.sqrt(np.clip(1 - ((ph + .16) / .86) ** 2, 0, 1)) ** .8)
SERRE = [0, .085, .004, .100, .118, .112]                       # cheveux tassés sous une capuche
def frange(P, n, h, k=1.6, pointu=True):
    """découpe le bas d'une nappe en n festons"""
    u = np.linspace(0, 1, P.shape[1]); t = np.abs(np.mod(u * n, 1) - .5) * 2; t = t if pointu else t ** 3; v = np.linspace(0, 1, P.shape[0])[:, None]; P = P.copy(); P[..., 1] += h * t[None] * (1 - v) ** k; return P
def pelerine(C, t0=.95, t1=1.95, off=.03, evase=.05, large=.13, nv=10, nu=25, cote=.52):
    """mantelet posé sur les épaules : descend devant et derrière, s'arrête sur le haut des bras"""
    q = np.linspace(0, pi, nu); return C.torse(t0 + cote * np.sin(q) ** 2, t1, nv, nu, conv=4, lisse=4, xm=C.xm + large * C.k, off=lambda q, t: off + evase * (1 - np.linspace(0, 1, nv)[:, None]) ** 1.5)
BUSTE_EP = ['spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'neck_01']
def disque(o, n, r, bombe, k=15, dents=0.):
    """médaillon bombé, u = angle, v = du bord (0) au centre (1)"""
    z = norme(np.asarray(n, float)); x = norme(np.cross([0, 1, 0], z)); y = np.cross(z, x); a = np.linspace(0, 2 * pi, k); q = np.array([1, .93, .72, .70, .45, .004])[:, None]; h = np.array([0, .45, .55, .75, .95, 1.])[:, None] * bombe; R_ = r * q * (1 + dents * np.where(q > .8, np.cos(a * (k // 2)), 0)); return o + x * (np.cos(a) * R_)[..., None] + y * (np.sin(a) * R_)[..., None] + z * h[..., None]
def gemme_p(c, lue=.85, mat='or', cs='#cf9b3a'):
    """peinture d'un disque() : anneau de métal et pierre au centre"""
    def f(t): t.fond(mat, cs); t.haut += .003 * np.sin(np.clip(t.v / .38, 0, 1) * pi); f_ = .75 + .5 * np.cos(t.u * 2 * pi * 3 + .6) * .4 + .5 * np.sin(t.u * 2 * pi); m = doux(.40, .44, t.v); t.pose(m, 'gemme', c, np.clip(f_, .35, 1.6), lue=lue); t.coul += (m * doux(.10, .03, np.hypot(t.u - .33, (t.v - .72) * .5)) * .7)[..., None]
    return f
def plume_p(c1, c2, val=1.):
    """plume : u en travers, v le long"""
    def f(t): t.fond('fourrure', c1, val); d = np.abs(t.u - .5) * 2; k = np.mod(t.v * t.H / .009 + d * 1.4, 1); t.haut += .0014 * k; t.coul *= (.72 + .4 * k)[..., None]; t.pose(doux(.55, 1., t.v) * .85, 'fourrure', c2); t.trait(np.abs(t.u - .5) * t.W, .004, 'os', '#efe6cf', h=.002)
    return f

def fourrure_p(c1='#4a3a2c', c2='#b8a284', l=.05):
    return lambda t: t.poils(c1, c2, l)
def meche_p(c1, c2):
    """mèche : racine sombre en haut, pointe claire en bas"""
    def f(t): t.fond('fourrure', c1); b = t.bruit(.010, (1, 9), 2); t.pose(np.clip(doux(.95, .15, t.v) * .85 + b * .16, 0, 1), 'fourrure', c2); t.haut += b * .0010; t.coul *= (1 + .16 * b)[..., None]
    return f
def touffes(p, nom, geo, n, L, graine=1, poids=None, c=('#3c2e22', '#a8927a'), sym=True, large=.30, garde=None):
    """rangées de mèches de fourrure en volume, plantées sur une nappe geo(C)"""
    def f(C):
        P = geo(C); N = normales(P); r = np.random.default_rng(graine); out = []
        nv, nu = P.shape[:2]
        n_ = int(n * 1.7)
        for k in range(n_):
            u, v = np.clip((k + .5 + r.uniform(-.3, .3)) / n_, 0, .999) * (nu - 1), r.uniform(0, 1) * (nv - 1); i, j = min(int(v), nv - 2), min(int(u), nu - 2); a, b = v - i, u - j; g = lambda A: (A[i, j] * (1 - a) + A[i + 1, j] * a) * (1 - b) + (A[i, j + 1] * (1 - a) + A[i + 1, j + 1] * a) * b; o, m, d = g(P), norme(g(N)), norme(P[i, j] - P[i + 1, j]); s = norme(np.cross(m, d)); h = L * r.uniform(.75, 1.3) * C.k; q = r.uniform(-.35, .35); t = np.linspace(0, 1, 4)[:, None]; c_ = o - m * .006 + (m * .42 * np.sin(t * 2.2) + d * t * .95 + s * q * t) * h; w = h * large * .5 * np.sin(np.clip(1 - t, 0, 1) ** .6 * pi * .5) + .0006; out.append((c_ - s * w, c_ + s * w, m))
        return out
    p.meches(nom, f, meche_p(*c), poids, sym, garde)
def touffes_col(p, c):
    """col de fourrure posé sur les épaules"""
    g = lambda C: pelerine(C, 1.22, 1.93, .048, .030, .10, nv=8, nu=25, cote=.34); p.nappe('fourrure', g, fourrure_p(*c), sym=True, garde=BUSTE_EP, epais=.012, bords='b', dens=.6); touffes(p, 'meches', g, 52, .070, 11, garde=BUSTE_EP, c=c)
