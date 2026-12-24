# Les tenues de tissu. A : le voyageur (tenue Peasant de Quaternius, complétée). B : l'arcaniste, chapeau pointu et robe évasée. C : l'archonte, collerette en halo et croissants.
from formes import *
from tenues_source import source

@tenue
def tissu_a():
    source('tissu_a', 'Peasant', ['#cdbb8e', '#58402c'], {
        'torse': ('Tunique du voyageur', 1, ['torse', 'bras'], ['Body', 'Arms<']),
        'jambes': ('Braies du voyageur', 1, ['bassin', 'jambes', 'mollets'], ['Legs']), 'pieds': ('Bottines du voyageur', 1, ['pieds', 'mollets'], ['Feet'])})
    e = Ens('tissu_a2', ['#8c5a34', '#cdbb8e'], cle='tissu_a'); CO = ('tissu', '#c9b184')
    p = e.piece('tete', 'Capuche du voyageur', 1, ['oreilles'], serre=SERRE)
    def drap(t): tissu_p('t1', plis=.18, bord=('tissu', 't2'), cotes='g', l=.016)(t); t.pose(doux(.665, .685, t.v) * t.px(t.x, .034), 'tissu', 't1')
    p.nappe('capuche', lambda C: capuche(C, .028, .045, avance=.022), drap, sym=True, poids=rigide({'Head': .85, 'neck_01': .15}), epais=.006, bords='g')
    p.nappe('gorge', lambda C: pelerine(C, 1.38, 1.98, .024, .022, .06, nv=8, cote=.2), tissu_p('t1', plis=.18, bord=('tissu', 't2'), cotes='b', l=.016), sym=True, garde=BUSTE_EP, epais=.005, bords='b')
    p = e.piece('epaules', 'Mantelet du voyageur', 1)
    p.nappe('mantelet', lambda C: pelerine(C, .86, 1.90, .030, .055, .16, nv=11), tissu_p('t1', plis=.2, bord=('tissu', 't2'), cotes='b', l=.022), sym=True, garde=BUSTE_EP, epais=.006, bords='b')
    p.nappe('rabat', lambda C: pelerine(C, 1.30, 1.93, .044, .03, .08, nv=7, cote=.3), cuir_p('#6b4a30', bord=None, cotes='b'), sym=True, garde=BUSTE_EP, epais=.005, bords='b')
    p.nappe('broche', lambda C: disque(C.torse(1.46, 1.50, 2, 40, off=.064, conv=4, lisse=4)[0][0], (0, .3, 1), .030 * C.k, .014), gemme_p('#a33a26', .3, cs='#b98a3c'), ferme=True, poids=rigide({'spine_03': 1}), ptaille=(.16, .05))
    p = e.piece('mains', 'Mitaines du voyageur', 1, ['mains']); gant(p, lambda t: (t.fond('cuir', '#6b4a30'), t.haut.__iadd__(t.bruit(.02) * .0009), [t.trait([(t.W * k, 0), (t.W * k, t.H)], .003, h=-.0014) for k in (.3, .45, .6, .75)], t.pose(doux(t.W * .02, 0, t.x - t.W * .12), 'tissu', 't2')))
    p = e.piece('poignets', 'Bandes de poignet', 1)
    def bandes(t): t.fond('tissu', 't2', 1.05); t.trame(); k = np.mod(t.y / .030 + t.u * 1., 1); t.haut += .0035 * doux(0, .25, k); t.coul *= (.45 + .55 * doux(0, .30, k) + .06 * t.bruit(.03))[..., None]; t.pose(doux(t.H * .93, t.H * .95, t.y), 'cuir', '#6b4a30', h=.002); t.pose(doux(t.H * .07, t.H * .05, t.y), 'cuir', '#6b4a30', h=.002); t.sale = .5
    p.nappe('bandes', lambda C: C.bras(1.20, 1.94, 10, 15, off=lambda q, a: .010 + .003 * np.sin(a * 40 + q)), bandes, sym=True, ferme=True, epais=.004, bords='bh', garde=['lowerarm_l'])
    p = e.piece('ceinture', 'Ceinture de corde', 1)
    def corde(t): t.fond('tissu', '#c9b184'); k = np.mod(t.x / .016 + t.v * 1.2, 1); t.haut += .003 * np.sin(k * pi); t.coul *= (.55 + .6 * np.sin(k * pi))[..., None]
    for i, (y, o) in enumerate(((.17, .032), (.225, .034))): p.nappe(f'corde{i}', lambda C, y=y, o=o: anneau(C, y, .024, o, bombe=.008), corde, sym=True, garde=['pelvis', 'spine_01'], dens=.7, uv='corde0' if i else None)
    p.nappe('noeud', lambda C: boucle(C, .20, .046, .026, .05, bombe=.014), corde, sym=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), dens=.7)
    for i, (x, L) in enumerate(((.022, .20), (-.012, .27))):
        def bout(C, x=x, L=L): b = C.torse(.19, .21, 2, 40, off=.052, conv=2)[0][0]; return tige(b + np.array([(x * .3, 0, 0), (x, -L * .35, .012), (x * 1.3, -L * .8, .010), (x * 1.5, -L, .006)]), np.array([.009, .009, .010, .015]), 7)
        p.nappe(f'bout{i}', bout, lambda t: (t.fond('tissu', '#c9b184'), t.haut.__iadd__(.002 * np.sin(t.y / .012 * 2 * pi + t.u * 6))), poids=poids_jupe, ferme=True, dens=.6, uv='bout0' if i else None)
    sacoche(p, 1.25, '#6b4a30'); sacoche(p, -1.7, '#7d5a3a', nom='bourse', l=.05, h=.062)
    return e

# ═════════════ TISSU B : l'arcaniste
def etoile(t, x, y, r, mat='or', c='#d8b04a', b=4, creux=.36, lue=None):
    a = np.arange(b * 2) * pi / b + pi / 2; k = np.where(np.arange(b * 2) % 2, creux, 1.) * r; d = t.forme(np.stack([x + np.cos(a) * k, y + np.sin(a) * k], -1)); t.pose(t.px(d), mat, c, lue=lue); t.haut += .0014 * doux(.001, -.004, d)
def lune(t, x, y, r, mat='or', c='#d8b04a', sens=1, lue=None):
    m = np.minimum(t.px(np.hypot(t.x - x, t.y - y), r), 1 - t.px(np.hypot(t.x - x - sens * r * .42, t.y - y - r * .12), r * .82)); t.pose(m, mat, c, lue=lue); t.haut += m * .0014
@tenue
def tissu_b():
    e = Ens('tissu_b', ['#3d3a92', '#cdb87e'], '#7fb4ff'); OR = ('or', '#cf9b3a'); B2 = ('soie', 't2')
    def etoffe(cotes='b', l=.026, motif=None, plis=.16, val=1.):
        def f(t):
            t.fond('tissu', 't1', val); t.trame(); t.plis(f=plis)
            if cotes: t.bordure(l, *B2, h=.0016, cotes=cotes); d = t.bord(cotes); t.trait(np.abs(d - l), .0045, *OR, h=.002); t.trait(np.abs(d - .004), .004, *OR, h=.001)
            if cotes: s = .5 + .5 * np.sin((t.x if 'b' in cotes or 'h' in cotes else t.y) * 2 * pi / .045); t.pose(t.px(np.abs(d - l * (.35 + .3 * s)), .0015) * (d < l), *OR)
            if motif: motif(t)
        return f
    p = e.piece('torse', "Robe d'arcaniste", 3, ['torse', 'bras'])
    def buste(t): etoffe(None)(t); s = t.H; t.trait([(.0, s * .32), (.055, s * .62), (.075, s * .92)], .022, *B2, h=.002); t.trait([(.0, s * .32), (.055, s * .62), (.075, s * .92)], .005, *OR, h=.004); m = t.px(t.forme([(-.1, s * .34), (.0, s * .34), (.046, s * .62), (.064, s * .95), (-.1, s * .95)])); t.pose(m, 'soie', '#e9e2cf'); t.haut += m * t.bruit(.01, (1, 6)) * .0008; t.gemme(0, s * .60, .013, '#3f7ff0', lue=.8)
    tunique(p, buste, 0, 1.96, .013, dens=1.); p.nappe('collet', lambda C: col(C, .060, .010, .026, bas=1.92, avant=-.030, arr=.012), etoffe('h', .012), sym=True, epais=.005, bords='h', garde=['spine_03', 'neck_01'])
    def evasee(C): P = C.bras(-.05, 1.98, nv=17, nu=17, off=lambda q, a: .013 + .092 * doux(.75, 1.98, a) ** 1.5 * (1 + .30 * np.cos(q)), lisse=3); return P
    p.nappe('manche', evasee, etoffe('b', .030, lambda t: [etoile(t, t.W * k, t.H * j, .011) for k, j in ((.2, .36), (.5, .42), (.8, .35), (.35, .55), (.68, .58))]), sym=True, ferme=True, epais=.005, bords='b', garde=BRAS)
    p.nappe('manche2', lambda C: C.bras(1.0, 1.96, nv=6, nu=13, off=.008), tissu_p('#e9e2cf', bord=OR), sym=True, ferme=True, garde=BRAS, dens=.5)
    def semis(t): [etoile(t, x, y, r) for x, y, r in ((.10, .20, .017), (.24, .30, .012), (.36, .18, .020), (.50, .33, .013), (.17, .46, .011), (.42, .50, .011), (.58, .20, .012))]; lune(t, .30, .13, .024) 
    p.nappe('robe', lambda C: C.jupe(.055, 1.035, .40, None, nv=17, nu=27, th=(.24, pi), forme=1.5, plis=.018, nplis=5), etoffe('bg', .036, semis), poids=poids_jupe, sym=True, epais=.006, bords='bg')
    p.nappe('devant', lambda C: C.jupe(.075, 1.03, .345, None, nv=14, nu=6, th=(0, .40), forme=1.5), lambda t: (t.fond('soie', '#e2d8bf'), t.plis(f=.14), t.bordure(.03, *OR, h=.002, cotes='b'), [etoile(t, 0, t.H * k, .024 - .003 * i, b=4) for i, k in enumerate((.16, .34, .50, .64))], lune(t, .042, t.H * .25, .015), lune(t, .042, t.H * .43, .013)), poids=poids_jupe, sym=True)
    p = e.piece('epaules', "Mantelet d'arcaniste", 3)
    p.nappe('mantelet', lambda C: frange(pelerine(C, .84, 1.92, .040, .070, .17, nv=11, nu=33), 4, .075, 1.8), etoffe('b', .024, lambda t: [etoile(t, t.W * k, t.H * .42, .017) for k in (.125, .375, .625, .875)]), sym=True, garde=BUSTE_EP, epais=.007, bords='b')
    p.nappe('rabat', lambda C: frange(pelerine(C, 1.36, 1.94, .058, .035, .09, nv=7, nu=33, cote=.25), 4, .035, 1.6), lambda t: (t.fond(*B2), t.plis(f=.1), t.bordure(.010, *OR, h=.002, cotes='b')), sym=True, garde=BUSTE_EP, epais=.006, bords='b')
    p.nappe('fermoir', lambda C: disque(C.torse(1.50, 1.54, 2, 40, off=.070, conv=4, lisse=4)[0][0], (0, .25, 1), .034 * C.k, .014), gemme_p('#3f7ff0'), ferme=True, poids=rigide({'spine_03': 1}), ptaille=(.16, .05))
    p = e.piece('tete', "Chapeau d'arcaniste", 3, serre=[0, .075, -.01, .118, .135, .130])
    axe = lambda C: courbe(C.ct + np.array([(0, .042, -.012), (0, .105, -.018), (0, .18, -.032), (.004, .255, -.070), (.012, .305, -.132), (.02, .305, -.204)]) * C.k, 16)
    def cone(C): a = axe(C); t = np.linspace(0, 1, 16); r = (.142 * (1 - t) ** .85 + .006) * C.k * (1 + .035 * np.sin(t * 26) * (t > .15)); P = tige(a, r, 22); return P
    def chapeau(t): etoffe(None)(t); t.haut += .004 * t.bruit(.05, (4, 1), 2); t.pose(doux(.15, .135, t.v), *B2); t.trait(np.abs(t.v - .145) * t.H, .006, *OR, h=.002); t.trait(np.abs(t.v - .012) * t.H, .006, *OR, h=.002); [etoile(t, t.W * k, t.H * j, r) for k, j, r in ((.12, .34, .018), (.38, .27, .014), (.62, .36, .019), (.88, .28, .013), (.25, .55, .012), (.75, .57, .012))]; lune(t, t.W * .5, t.H * .5, .018)
    def pose_cone(C): P = cone(C); return np.roll(P[:, :-1], 0, 1)[:, list(range(22)) + [0]]
    p.nappe('cone', pose_cone, chapeau, ferme=True, poids=TETE)
    def bord(C):
        a = np.linspace(0, 2 * pi, 37); o = C.ct + np.array([0, .044, -.012]) * C.k; v = np.linspace(1, 0, 7)[:, None]; r = (.137 + .155 * v * (1 + .10 * np.cos(a))) * C.k; y = -.030 * v ** 1.5 + .026 * v * np.cos(2 * a + .3) + .012 * v * np.sin(3 * a) + .026 * v * np.cos(a); return o + np.stack([np.sin(a) * r, y * C.k, np.cos(a) * r], -1)
    p.nappe('bord', bord, etoffe('b', .016, plis=.08), ferme=True, poids=TETE, epais=.007, bords='b')
    p.nappe('boucle', lambda C: disque(axe(C)[1] + np.array([0, .012, .128]) * C.k, (0, .25, 1), .030 * C.k, .012), gemme_p('#3f7ff0'), ferme=True, poids=TETE, ptaille=(.14, .05))
    def plume(C): b = axe(C)[1] + np.array([.115, .02, .03]) * C.k; c = courbe(b + np.array([(0, 0, 0), (.05, .09, -.04), (.075, .17, -.12), (.07, .19, -.22)]) * C.k, 9); w = (.030 * np.sin(np.linspace(.12, 1, 9) * pi) ** .6)[:, None] * C.k; d = np.array([.35, .1, .9]); return ruban(c - d * w, c + d * w, 5, .008 * C.k, (1, .2, 0))
    p.nappe('plume', plume, plume_p('#e9e2cf', '#7fb4ff'), poids=TETE, dens=.8)
    p = e.piece('mains', "Gants d'arcaniste", 3, ['mains']); gant(p, lambda t: (t.fond('soie', 't1', .55), t.pose(t.px(np.abs(t.x - t.W * .30), .004), *OR), etoile(t, t.W * .18, t.H * .5, .016), t.pose(doux(t.W * .5, t.W * .52, t.x) * 0, *OR)))
    p = e.piece('poignets', "Manchettes d'arcaniste", 3); p.nappe('manchette', lambda C: C.bras(1.50, 1.97, 6, 15, off=lambda q, a: .015 + .012 * np.abs(a - 1.72) * 3), lambda t: (t.fond(*B2), t.bordure(.010, *OR, cotes='bh'), t.runes(t.H / 2, .030, .034, .004, c='#7fb4ff', lue=.8)), sym=True, ferme=True, epais=.005, bords='bh', garde=['lowerarm_l'])
    p = e.piece('ceinture', "Écharpe d'arcaniste", 3)
    p.nappe('echarpe', lambda C: anneau(C, .24, .078, .034, bombe=.010), lambda t: (t.fond(*B2), t.haut.__iadd__(t.bruit(.012, (9, 1)) * .0022), t.trait([(0, t.H * .1), (t.W, t.H * .1)], .006, *OR), t.trait([(0, t.H * .9), (t.W, t.H * .9)], .006, *OR)), sym=True, epais=.006, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('boucle', lambda C: disque(C.torse(.22, .25, 2, 40, off=.052, conv=2)[0][0], (0, 0, 1), .040 * C.k, .016), gemme_p('#3f7ff0'), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.18, .06))
    p.nappe('pan', lambda C: frange(pan(C, .52, .86, .50, 1.0, d=.052, nu=7, evase=1.4, sur=lambda C: C.jupe(.055, 1.035, .40, None, nv=17, nu=27, th=(.24, pi), forme=1.5, plis=.018, nplis=5)), 1, .05), lambda t: (t.fond(*B2), t.plis(f=.14), t.bordure(.010, *OR, cotes='bgd'), etoile(t, t.W / 2, t.H * .25, .020), lune(t, t.W / 2, t.H * .45, .016)), poids=poids_jupe, epais=.004, bords='bgd')
    sacoche(p, -1.2, '#4b3320', l=.07, h=.09, off=.050)
    def rouleau(C): b = C.torse(.12, .14, 2, 3, off=.062, conv=2, th=(1.55, 1.65))[0, 1]; return tige(b + np.array([(0, .07, .06), (0, .02, .02), (0, -.03, -.02), (0, -.08, -.06)]), .017, 9)
    p.nappe('rouleau', rouleau, lambda t: (t.fond('tissu', '#e6d6ae'), t.pose(t.px(np.abs(t.v - .5) * t.H, .010), 'cuir', '#8a2f22'), t.pose(1 - t.px(np.abs(t.v - .5), .44), 'or', '#cf9b3a')), poids=rigide({'pelvis': 1}), ferme=True, dens=.6)
    p = e.piece('jambes', "Chausses d'arcaniste", 3, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('t1', .8, plis=.14), .010, dens=.55)
    p = e.piece('pieds', "Poulaines d'arcaniste", 3, ['pieds']); botte(p, etoffe('h', .014), semelle_p(), l0=1.50, off=.012, evase=.018, dens=.8)
    p.nappe('pointe', lambda C: tige(courbe(np.array([.093 if C.f else .095, .032, pied(C, .012)[0, 6, 2] - .020]) + np.array([(0, 0, 0), (.002, .004, .045), (.004, .030, .080), (.004, .058, .070)]) * C.k, 9), np.array([.030, .027, .023, .019, .015, .012, .009, .006, .002]) * C.k, 9), etoffe(None), sym=True, ferme=True, poids=rigide({'ball_l': 1}), dens=.6)
    return e

# ═════════════ TISSU C : l'archonte de l'aube. Collerette solaire, croissants d'épaule, étole de runes, diadème et rayons.
dessus_c = lambda C: C.jupe(.17, 1.035, .395, None, nv=16, nu=33, th=(.46, pi), forme=1.35, plis=.012, nplis=4, marge=.030)
@tenue
def tissu_c():
    e = Ens('tissu_c', ['#e8dfcc', '#8c2440'], '#ffcf5a'); OR = ('or', '#d19a35'); L = '#ffd768'; ROSE = '#c22a4e'
    def soie(cotes='b', l=.034, motif=None, c='t1', b='t2', plis=.14, run=False):
        def f(t):
            t.fond('soie', c); t.plis(f=plis)
            if cotes: t.bordure(l, 'soie', b, h=.0018, cotes=cotes); d = t.bord(cotes); t.trait(np.abs(d - l), .007, *OR, h=.0028); t.trait(np.abs(d - .005), .007, *OR, h=.002)
            if run: t.runes(l * .52, l * .5, .034, .0042, c=L, lue=1.)
            if motif: motif(t)
        return f
    def soleil(t, x, y, r, n=12):
        a = np.arange(n) * 2 * pi / n
        for i, w in enumerate(a): q = r * (2.3 if i % 2 else 1.8); t.trait([(x + np.cos(w) * r * 1.25, y + np.sin(w) * r * 1.25), (x + np.cos(w) * q, y + np.sin(w) * q)], r * .26, *OR, h=.002)
        t.gemme(x, y, r, ROSE, lue=.75, cs='#d19a35')
    p = e.piece('torse', "Robe d'archonte", 5, ['torse', 'bras'])
    def buste(t):
        soie(None)(t); s = t.H; m = t.px(t.forme([(-.1, 0), (.03, 0), (.052, s * .5), (.10, s * .82), (.09, s), (-.1, s)])); t.pose(m, 'soie', 't2'); t.trait([(.03, 0), (.052, s * .5), (.10, s * .82), (.09, s)], .010, *OR, h=.004); soleil(t, 0, s * .62, .017); [t.trait([(0, s * k), (.03, s * (k + .035))], .006, *OR, h=.002) for k in (.08, .18, .28, .38)]
        t.trait([(.10, s * .1), (.115, s * .5), (.15, s * .7)], .006, *OR, h=.002); t.rinceau(.13, s * .42, .022, .006, ang=-1); t.rinceau(.12, s * .22, .018, .006, sens=-1, ang=1)
    tunique(p, buste, 0, 1.96, .014, dens=1.05)
    def halo(C):  # collerette en éventail, derrière la tête
        q = np.linspace(.70, pi, 25); b = C.torse(1.80, 1.84, 2, 25, off=.020, th=(.70, pi))[1]; c = np.array([0, 0, -.04]); d = norme((b - c) * [1, 0, 1]); k = doux(.70, 1.7, q); v = np.linspace(0, 1, 7)[:, None]; f = np.abs(np.mod((q - .7) / (pi - .7) * 5.5 + .5, 1) - .5) * 2; h = (.05 + .165 * k + .022 * (1 - f) * k) * C.k; r = (.03 + .10 * k) * C.k
        return b[None] + d[None] * (r * v ** 1.25)[..., None] + np.array([0, 1, 0]) * (h * v)[..., None]
    p.nappe('halo', halo, lambda t: (t.fond('soie', 't2'), t.haut.__iadd__(.004 * np.abs(np.sin(t.u * 5.5 * pi + pi / 2))), t.bordure(.016, *OR, h=.003, cotes='hg'), [t.trait([(t.W * (i + .0) / 5.5, 0), (t.W * (i + .0) / 5.5, t.H * .86)], .009, *OR, h=.003) for i in range(1, 6)], t.runes(t.H * .72, .030, .052, .0050, c=L, lue=1.)), sym=True, epais=.007, bords='hg', garde=['spine_03'])
    p.nappe('manche', lambda C: C.bras(-.05, 2.02, nv=17, nu=17, off=lambda q, a: .013 + .110 * doux(.85, 2.02, a) ** 1.6 * (1 + .22 * np.cos(q)), lisse=3), soie('b', .040, run=True), sym=True, ferme=True, epais=.006, bords='b', garde=BRAS)
    p.nappe('manche2', lambda C: C.bras(.9, 1.96, nv=7, nu=13, off=.008), tissu_p('t2', bord=OR, mat='soie'), sym=True, ferme=True, garde=BRAS, dens=.5)
    p.nappe('dessous', lambda C: C.jupe(.045, 1.02, .385, None, nv=15, nu=25, forme=1.5, plis=.012, nplis=6), soie('b', .05, c='t2', b='#2d1420', run=True), poids=poids_jupe, sym=True, epais=.005, bords='b', dens=.75)
    p.nappe('dessus', lambda C: frange(dessus_c(C), 3, .13, 2.6), soie('bg', .034, lambda t: [soleil(t, t.W * k, t.H * .30, .014, 8) for k in (.17, .5, .83)]), poids=poids_jupe, sym=True, epais=.006, bords='bg')
    def etole(t): soie('bd', .014, c='t1')(t); soleil(t, 0, t.H * .16, .026); t.runes(0.026, .036, .060, .0065, c=L, lue=1., x0=t.H * .30, x1=t.H * .92, axe='y')
    p.nappe('etole', lambda C: pan(C, 0, .36, .24, 1.0, d=.050, pointe=.08, nv=13, evase=1.9, sur=lambda C: C.jupe(.045, 1.02, .385, None, nv=15, nu=25, forme=1.5, plis=.012, nplis=6)), etole, poids=poids_jupe, sym=True, epais=.005, bords='bd')
    p = e.piece('epaules', "Croissants de l'aube", 5)
    for i, (ry, rx, ep, dy) in enumerate(((.225, .19, .030, .020), (.185, .155, .026, .045), (.140, .118, .022, .066))):
        def croissant(C, ry=ry, rx=rx, dy=dy):  # lame en croissant posée sur l'épaule, pointes vers le haut
            a = rad(np.linspace(-128, 128, 29)); k = C.k; o = C.ep + np.array([.030, dy, 0]) * k; w = .070 * np.cos(a / 2 * 1.38) ** .9; A = np.stack([rx * np.cos(a) * .92 + .02, .055 * np.cos(a) * -1 + .100 * np.abs(np.sin(a)) ** 2.0 + .040 * (1 - np.cos(a)), -ry * np.sin(a) * .74], -1); d = norme(np.stack([np.cos(a), .15 + 0 * a, -np.sin(a) * .8], -1)); return o + ruban(A - d * w[:, None], A + d * w[:, None], 6, .020, (0, 1, 0)).transpose(1, 0, 2) * k
        p.nappe(f'croissant{i}', croissant, lambda t, i=i: (t.fond(*OR) if i != 1 else t.fond('soie', 't2'), t.bordure(.011, *OR, h=.003, cotes='bh', liseré=1), t.gemme(t.W / 2, t.H / 2, .015, ROSE, lue=.8), t.runes(t.H * .52, .022, .034, .0042, c=L, lue=1., x0=t.W * .56, x1=t.W * .80) if i == 1 else None, t.runes(t.H * .52, .022, .034, .0042, c=L, lue=1., x0=t.W * .20, x1=t.W * .44) if i == 1 else None), poids=EPAULE, sym=True, epais=.011, bords='bh', inv=True)
    p.nappe('calotte', lambda C: C.dome(-40, 74, -96, 96, nv=8, nu=17, r=(.108, .100, .108)), soie('bhgd', .014, lambda t: soleil(t, t.W / 2, t.H * .5, .018), c='t2', b='t1'), poids=EPAULE, sym=True, epais=.007)
    p.nappe('coeur', lambda C: disque(C.ep + np.array([.052, .118, 0]) * C.k, (.35, 1, 0), .030 * C.k, .018), gemme_p(ROSE), ferme=True, poids=EPAULE, sym=True, ptaille=(.14, .05))
    p = e.piece('tete', "Diadème de l'aube", 5, serre=[0, .085, -.01, .112, .155, .128])
    def bandeau(C): P = C.tete(17, 40, 5, 22, conv=3, off=lambda q, h: .032 + .004 * cloche(q, 0, .3)); q = np.linspace(0, pi, 22); v = np.linspace(0, 1, 5)[:, None]; P[..., 1] += .045 * C.k * cloche(q, 0, .30)[None] * v + .012 * np.cos(q)[None] * C.k; return P
    p.nappe('bandeau', bandeau, lambda t: (t.fond(*OR), t.bordure(.007, *OR, h=.003, cotes='bh'), t.gemme(0, t.H * .48, .016, ROSE, lue=.9), t.runes(t.H * .45, .020, .034, .0040, c=L, lue=1., x0=.05), t.rang(y=t.H * .85, pas=.03, r=.003, mat='or', c='#f0c869')), sym=True, epais=.007, poids=TETE)
    for i, (h, lg) in enumerate(((90, .235), (62, .20), (118, .20), (34, .165), (146, .165))):
        def rayon(C, h=h, lg=lg):  # rayons du halo, derrière le crâne
            a = rad(h); d = np.array([np.cos(a), np.sin(a), 0]); s = np.array([-np.sin(a), np.cos(a), 0]); o = C.ct + np.array([0, .035, -.150]) * C.k; t = np.linspace(0, 1, 7)[:, None]; w = .017 * (1 - t) ** .8 + .002; A = o + d * (.105 + lg * .72 * t) * C.k; return ruban(A - s * w * C.k, A + s * w * C.k, 5, .012 * C.k, (0, 0, 1))
        p.nappe(f'rayon{i}', rayon, lambda t: (t.fond(*OR), t.haut.__iadd__(.004 * cloche(t.u, .5, .2)), t.pose(t.px(np.abs(t.x - t.W / 2), t.W * .13) * (t.v < .8), 'gemme', L, 1., lue=.9)), poids=TETE, epais=.006, uv='rayon0' if i else None)
    p.nappe('anneau', lambda C: tige(C.ct + np.stack([np.array([np.cos(a) * .118, .035 + np.sin(a) * .118, -.148]) for a in np.linspace(0, 2 * pi, 33)]) * C.k, .0095 * C.k, 7), lambda t: (t.fond(*OR), t.runes(t.W * .5, .014, .04, .003, c=L, lue=1., axe='y')), poids=TETE, ferme=True, dens=.6)
    p.nappe('voile', lambda C: C.torse(1.30, 1.985, 8, 15, off=lambda q, t: .024 + .012 * doux(1.6, 1.3, t), th=(2.2, pi), conv=3), soie('b', .016, c='t1'), sym=True, garde=BUSTE_EP, dens=.6) if 0 else None
    p = e.piece('mains', "Gants d'archonte", 5, ['mains']); gant(p, lambda t: (t.fond('soie', 't2'), [t.trait([(t.W * .28, t.H * .5), (t.W * .55, t.H * k)], .004, *OR) for k in (.15, .3, .45, .6, .75)], t.gemme(t.W * .22, t.H * .72, .012, ROSE, lue=.8), t.gemme(t.W * .22, t.H * .26, .012, ROSE, lue=.8)))
    p = e.piece('poignets', "Bracelets d'archonte", 5); p.nappe('bracelet', lambda C: C.bras(1.42, 1.98, 7, 17, off=lambda q, a: .016 + .016 * np.abs(a - 1.7) * 3), lambda t: (t.fond(*OR), t.bordure(.010, *OR, h=.003, cotes='bh', liseré=1), t.runes(t.H / 2, .034, .036, .0046, c=L, lue=1.)), sym=True, ferme=True, epais=.006, bords='bh', garde=['lowerarm_l'])
    p = e.piece('ceinture', "Ceinture de l'aube", 5)
    p.nappe('ceinture', lambda C: anneau(C, .25, .072, .040, bombe=.006) + np.array([0, 1, 0]) * (-.030 * cloche(np.linspace(0, pi, 26), 0, .5))[None, :, None], lambda t: (t.fond('soie', 't2'), t.bordure(.012, *OR, h=.003, cotes='bh', liseré=1), t.rang(y=t.H / 2, pas=.062, r=.009, mat='gemme', c=ROSE)), sym=True, epais=.007, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('soleil', lambda C: disque(C.torse(.20, .23, 2, 40, off=.060, conv=2)[0][0], (0, 0, 1), .052 * C.k, .020, k=25, dents=.16), gemme_p(ROSE), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.24, .07))
    p.nappe('pans', lambda C: pan(C, .62, 1.02, .46, 1.0, d=.060, nu=7, evase=1.5, pointe=.09, sur=dessus_c), soie('bgd', .016, lambda t: soleil(t, t.W / 2, t.H * .26, .012, 8), c='t2', b='t1'), poids=poids_jupe, sym=True, epais=.005, bords='bgd')
    p = e.piece('jambes', "Chausses d'archonte", 5, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('t2', .8, plis=.12, mat='soie'), .010, dens=.5)
    p = e.piece('pieds', "Sandales d'archonte", 5, ['pieds']); botte(p, soie('h', .016, c='t2', b='t1'), semelle_p('#8a6a34'), l0=1.40, off=.013, evase=.016, dens=.8)
    p.nappe('lame', lambda C: C.jambe(1.42, 1.86, 7, 8, off=.022, th=(pi / 2 - .8, pi / 2 + .8)), lambda t: (t.fond(*OR), t.bordure(.008, *OR, h=.003), t.gemme(t.W / 2, t.H * .66, .011, ROSE, lue=.8), t.runes(t.W / 2, .020, .036, .004, c=L, lue=1., x0=0, x1=t.H * .5, axe='y')), sym=True, epais=.006, garde=['calf_l'])
    return e
