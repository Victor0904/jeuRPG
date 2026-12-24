# Les trois capes. Elles pendent des épaules sur les os cape_* (voir src/view/actors/etoffe.ts).
from formes import *

def drape(C, y0=.20, large=1., nv=20, nu=19, plis=.016, n=3.5, dechire=0., haut=1.80):
    """moitié gauche, du milieu du dos (u=0) au bord ; le haut épouse les épaules jusqu'aux clavicules"""
    v = np.linspace(0, 1, nv)[:, None]; u = np.linspace(0, 1, nu)[None]; y1 = C.torse(1.6, 1.62, 2, 3, off=.02)[0, 2, 1]; y = y0 + (y1 - y0) * v; k = np.clip((1.42 - y) / .31, -.2, 4.1); w = .17 * (1 + k * .13) * 1.12 * large * (.93 if C.f else 1.06); z = np.interp(k, [-.2, 0, 1, 2, 3, 4], [-.150, -.160, -.190, -.212, -.232, -.252]) + (-.01 if C.f else 0)
    ond = plis * (1 - v) ** .55 * np.cos(u * n * 2 * pi); P = np.stack([u * w, y + 0 * u, z - ond + .10 * u ** 3 * (.4 + .6 * v)], -1); q = np.linspace(pi, .62, nu); t = np.linspace(1.50, haut, 7); H = C.torse(t[:, None] * 1. + 0 * q[None] if 0 else 1.50, haut, 7, nu, off=.034, th=(.62, pi), conv=3, lisse=3, xm=C.xm + .05)[:, ::-1]
    m = doux(.80, .97, v)[..., None]; i = np.linspace(0, 6, nv); f = np.clip((np.linspace(0, 1, nv) - .78) / .22, 0, 1) * 6; a = np.minimum(f.astype(int), 5); g = (f - a)[:, None, None]; G = H[a] * (1 - g) + H[a + 1] * g; P = P * (1 - m) + G * m
    if dechire: s = np.linspace(0, 1, nu); P[..., 1] += (dechire * np.abs(np.sin(s * 11.3) * np.cos(s * 5.1 + .4)))[None] * (1 - v) ** 3
    return P
def fermoir(p, c, cs):
    for m in (1,): p.nappe('agrafe', lambda C: disque(C.torse(1.68, 1.70, 2, 3, off=.050, th=(.60, .66), conv=3, xm=C.xm + .05)[0, 1], (.45, .35, 1), .028 * C.k, .012), gemme_p(c, .5, cs=cs), ferme=True, sym=True, poids=rigide({'spine_03': 1}), ptaille=(.14, .05), dens=1.)
    p.nappe('chaine', lambda C: (lambda a: tige(courbe(np.stack([a, a * [.5, 1, 1] + np.array([0, -.022, .022]), a * [0, 1, 1] + np.array([0, -.030, .030])]), 9), .0065, 6))(C.torse(1.68, 1.70, 2, 3, off=.052, th=(.60, .66), conv=3, xm=C.xm + .05)[0, 1]), lambda t: (t.fond('or', cs), t.haut.__iadd__(.002 * np.sin(t.y / .012 * 2 * pi)), t.coul.__imul__((.6 + .5 * np.sin(t.y / .012 * 2 * pi))[..., None])), ferme=True, sym=True, poids=rigide({'spine_03': 1}), dens=.8)

@tenue
def cape_a():
    e = Ens('cape_a', ['#7a3a30', '#4a3626']); p = e.piece('cape', 'Cape de laine', 1)
    def laine(t): tissu_p('t1', plis=.24)(t); t.bordure(.020, 'cuir', 't2', h=.0014, cotes='bd'); t.coutures('bd', .026, c='#d8c49a'); t.sale = .5
    p.nappe('drap', lambda C: drape(C, .28), laine, sym=True, epais=.006, bords='bd', poids=poids_cape); p.nappe('col', lambda C: pelerine(C, 1.52, 1.92, .044, .014, .06, nv=6, cote=.12), cuir_p('t2', bord=None, cotes='b'), sym=True, epais=.006, bords='b', garde=['spine_03'], dens=.7); fermoir(p, '#a33a26', '#a8803c'); return e
@tenue
def cape_b():
    e = Ens('cape_b', ['#27508f', '#c98f2c']); OR = ('or', 't2'); p = e.piece('cape', "Manteau d'Ambrelune", 3)
    def brode(t):
        t.fond('tissu', 't1'); t.trame(); t.plis(f=.20); t.bordure(.045, 'soie', 't1', val=.55, h=.0012, cotes='bd'); d = t.bord('bd'); t.trait(np.abs(d - .045), .008, *OR, h=.003); t.trait(np.abs(d - .005), .009, *OR, h=.003); a = np.where(t.y < t.W - t.x, t.x, t.y); t.trait(np.abs(d - .025 - .009 * np.sin(a * 2 * pi / .07)), .006, *OR, h=.002); t.pose(t.px(np.hypot(np.mod(a, .035) - .0175, d - .025), .0042), *OR)
        y = t.H * .56; r = .085; A = np.linspace(-pi * .62, pi * .62, 24); t.trait([(0, y - .135), (0, y + .15)], .016, *OR, h=.003); t.trait(np.stack([np.sin(A * .0 + np.linspace(0, pi, 24)) * r, y + np.cos(np.linspace(0, pi, 24)) * r], -1), .013, *OR, h=.003)
        for k in range(1, 6): w = k * pi / 6; t.trait([(np.sin(w) * r * 1.2, y + np.cos(w) * r * 1.2), (np.sin(w) * r * (1.75 if k % 2 else 1.5), y + np.cos(w) * r * (1.75 if k % 2 else 1.5))], .012, *OR, h=.003)
        t.gemme(0, y, .030, '#ffb84a', lue=.35)
    p.nappe('drap', lambda C: drape(C, .14, 1.08, plis=.020), brode, sym=True, epais=.007, bords='bd', poids=poids_cape); touffes_col(p, ('#8d8578', '#f2ece0')); fermoir(p, '#ffb84a', '#c98f2c'); return e
@tenue
def cape_c():
    e = Ens('cape_c', ['#2c2436', '#7a1f3f'], '#c06aff'); p = e.piece('cape', 'Linceul des étoiles', 5); L = '#d08aff'
    def nuit(t):
        t.fond('tissu', 't1'); t.plis(f=.26); t.coul *= (1 - .45 * doux(.6, .1, t.v))[..., None]; t.pose(doux(.13, .0, t.v) * .8, 'gemme', '#a050e0', 1., lue=.5); t.runes(t.W - .045, .056, .085, .0085, c=L, lue=1., x0=t.H * .16, x1=t.H * .92, axe='y'); t.trait(np.abs(t.W - t.x - .012), .010, 'or', '#6d5a8a', h=.003); t.trait(np.abs(t.W - t.x - .080), .006, 'or', '#6d5a8a', h=.003)
        y = t.H * .60; [t.trait([(0, y + a), (x, y + b_), (0, y + c)], .008, 'gemme', L, h=0, lue=.9) for a, x, b_, c in ((.16, .075, 0, -.16), (.09, .042, 0, -.09))]; t.pose(t.px(np.hypot(t.x, t.y - y), .017), 'gemme', L, 1.2, lue=1.)
        for _ in range(46): x_, y_ = t.rng.random() * t.W, t.rng.random() ** 1.6 * t.H * .7; t.pose(t.px(np.hypot(t.x - x_, t.y - y_), t.rng.uniform(.0014, .0034)), 'gemme', '#e8d0ff', 1., lue=.9)
        t.brille(doux(.03, .0, t.y) * .4)
    p.nappe('drap', lambda C: drape(C, .10, 1.12, nv=24, nu=29, plis=.022, n=4.5, dechire=.26), nuit, sym=True, epais=0, poids=poids_cape)
    def eclats(C): P = col(C, .110, .030, .075, th=(1.0, pi), nv=6, nu=25, bas=1.76, avant=-.05, arr=.03); d = np.abs(np.mod(np.linspace(0, 5, 25), 1) - .5) * 2; P[-1, :, 1] -= .035 * (1 - d); P[-2, :, 1] -= .012 * (1 - d); return P
    p.nappe('col', eclats, lambda t: (t.fond('fer', '#3a3048'), t.bordure(.010, 'or', '#6d5a8a', h=.003, cotes='hg'), t.runes(t.H * .45, .036, .055, .0055, c=L, lue=1.)), sym=True, epais=.008, bords='hg', garde=['spine_03']); fermoir(p, '#b05aff', '#8a74a8'); return e
