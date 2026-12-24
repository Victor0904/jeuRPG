# Les tenues de mailles. A : le milicien, haubert et surcot. B : la garde d'azur, écailles et heaume ailé. C : l'égide runique, cristaux et plaques gravées.
from formes import *

@tenue
def mailles_a():
    e = Ens('mailles_a', ['#4a7a3c', '#6a4a2e']); FE = ('fer', '#8d9299'); CU = ('cuir', 't2')
    p = e.piece('torse', 'Haubert de milicien', 1, ['torse', 'bras']); M = lambda **k: mailles_p('#8f969d', bord=('or', '#a57c3a'), **k)
    tunique(p, mailles_p('#8f969d'), 0, 1.96, .012, conv=2); manche(p, M(l=.009), a1=.98, off=.017, epais=.006, lisse=3); manche(p, tissu_p('#b8a884', plis=.2), .9, 1.5, .010, nom='chemise', nv=6, dens=.5)
    p.nappe('jupon', lambda C: C.jupe(.60, 1.03, .262, None, nv=12, nu=24, plis=.006, nplis=6), M(l=.010), poids=poids_jupe, sym=True, epais=.006, bords='b')
    def surcot(t):
        tissu_p('t1', plis=.18)(t); t.bordure(.016, 'cuir', 't2', h=.0014, cotes='bdh'); t.coutures('bd', .021); s = t.H; y = s * .78; o = t.forme([(0, y - .075), (.050, y - .030), (.056, y + .040), (0, y + .040)]); t.pose(t.px(o), 'tissu', '#e2d6b4', h=.001); t.trait(np.abs(o), .007, 'cuir', 't2', h=.001); [t.trait([(0, y - .055), (0, y + .025)], .010, 'tissu', 't1', h=.001), t.trait([(0, y - .01), (.026, y + .012)], .008, 'tissu', 't1', h=.001), t.trait([(0, y - .03), (.022, y - .012)], .007, 'tissu', 't1', h=.001)]; t.sale = .3
    def pan_(C, a, b, y0): 
        h = C.torse(.30, 1.80, 11, 9, th=(a, b), off=.021, conv=3); j = pan(C, a, b, y0, h[0, 0, 1] - .012, d=.046, nu=9, nv=10, evase=1.2, sur=lambda C: C.jupe(.60, 1.03, .262, None, nv=12, nu=24, plis=.006, nplis=6)); j[-3:] = j[-3:] * np.array([.75, .5, .25])[:, None, None] + (h[0] - np.array([0, 1, 0]) * np.array([.045, .03, .012])[:, None, None]) * np.array([.25, .5, .75])[:, None, None]; return np.concatenate([j, h])
    pw = lambda C, P: np.where((P[..., 1] < 1.0)[..., None], poids_jupe(C, P), poids_corps(C, P, BUSTE))
    p.nappe('surcot', lambda C: pan_(C, 0, .95, .52), surcot, poids=pw, sym=True, epais=.004, bords='bd'); p.nappe('surcot_dos', lambda C: pan_(C, pi - .95, pi, .52), lambda t: (tissu_p('t1', plis=.2)(t), t.bordure(.016, 'cuir', 't2', h=.0014, cotes='bgh'), t.coutures('bg', .021)), poids=pw, sym=True, epais=.004, bords='bg', dens=.8)
    p = e.piece('epaules', 'Épaulières de milicien', 1)
    def spal(t): cuir_p('t2', bord=FE, cotes='bhgd', l=.010)(t); t.rivets([(t.W * k, t.H * .5) for k in (.12, .25, .75, .88)], .008, *FE)
    p.nappe('spal', lambda C: C.dome(-20, 76, -90, 90, nv=7, nu=15, r=(.108, .094, .104), off=lambda a, b: .010 * doux(.9, 1.3, b)), spal, poids=EPAULE, sym=True, epais=.009)
    p.nappe('umbo', lambda C: disque(C.ep + np.array([.075, .082, 0]) * C.k, (.75, 1, 0), .042 * C.k, .026), lambda t: (t.fond(*FE), t.haut.__iadd__(.003 * np.sin(np.clip(t.v / .4, 0, 1) * pi)), t.pose(doux(.75, .8, t.v), 'or', '#a57c3a')), ferme=True, sym=True, poids=EPAULE, ptaille=(.2, .06)); lames(p, spal, ((.06, .34, .024),), ouv=1.5)
    p = e.piece('tete', 'Casque à nasal', 1, ['cheveux', 'oreilles'])
    def timbre(C): P = C.tete(14, 89, 13, 21, conv=4, off=.020); v = np.linspace(0, 1, 13)[:, None]; P[..., 1] += .055 * C.k * v ** 2.4; return P
    p.nappe('timbre', timbre, lambda t: (t.fond(*FE), t.haut.__iadd__(t.bruit(.04) * .0009), t.bordure(.022, 'or', '#a57c3a', h=.003, cotes='b', liseré=1), t.rang(y=.011, pas=.045, r=.005), t.trait([(0, 0), (0, t.H)], .018, 'or', '#a57c3a', h=.004), t.trait([(t.W * .5, 0), (t.W * .5, t.H * .95)], .016, 'or', '#a57c3a', h=.003)), sym=True, poids=TETE, epais=.007, bords='b')
    def nasal(C): a = C.tete(14, 16, 2, 9, conv=4, off=.026, th=(0, .5))[0, 0]; b = C.tete(-9, -7, 2, 5, conv=0, off=.020, th=(0, .3))[0, 0]; t = np.linspace(1, 0, 6)[:, None]; c = a * t + b * (1 - t) + np.array([0, .004, .004]); w = .011 + .006 * (1 - t) ** 2 + .008 * t ** 3; return ruban(c * [0, 1, 1], c * [0, 1, 1] + w * np.array([[1, 0, -.35]]), 4)
    p.nappe('nasal', nasal, lambda t: (t.fond(*FE), t.bordure(.005, 'or', '#a57c3a', h=.002, cotes='bd')), sym=True, poids=TETE, epais=.006, bords='bd')
    p.nappe('camail', lambda C: C.tete(-78, 16, 13, 18, conv=3, off=lambda q, h: .013 + .024 * doux(rad(-50), rad(-78), h), ouvre=lambda ph: 1.0 * np.sqrt(np.clip(1 - ((ph + .28) / .66) ** 2, 0, 1))), mailles_p('#8f969d', bord=('or', '#a57c3a'), cotes='bg', l=.007), sym=True, poids=rigide({'Head': .75, 'neck_01': .25}), epais=.004, bords='g')
    p = e.piece('mains', 'Gants de milicien', 1, ['mains']); gant(p, gant_p('#6a4a2e')); p.nappe('revers', lambda C: C.bras(1.74, 2.02, 5, 14, off=lambda q, a: .012 + .014 * doux(2, 1.74, a)), mailles_p('#8f969d', bord=CU, cotes='h', l=.008), sym=True, ferme=True, epais=.004, bords='h', garde=['lowerarm_l'])
    p = e.piece('poignets', 'Brassards cloutés', 1); p.nappe('brassard', lambda C: C.bras(1.14, 1.86, 7, 15, off=lambda q, a: .015 + .006 * cloche(a, 1.25, .2)), lambda t: (cuir_p('t2', bord=('cuir', '#38261a'), l=.009)(t), [t.rang(y=t.H * k, pas=.036, r=.0065, mat='fer', c='#a3a8ad') for k in (.3, .5, .7)]), sym=True, ferme=True, epais=.005, bords='bh', garde=['lowerarm_l'])
    p = e.piece('ceinture', 'Ceinture de milicien', 1); p.nappe('sangle', lambda C: anneau(C, .24, .048, .040), cuir_p('t2', bord=('cuir', '#38261a'), l=.006), sym=True, epais=.005, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('boucle', lambda C: disque(C.torse(.22, .25, 2, 40, off=.050, conv=2)[0][0], (0, 0, 1), .034 * C.k, .010), lambda t: (t.fond('or', '#a57c3a'), t.haut.__iadd__(.003 * np.sin(t.v * 10)), t.pose(doux(.62, .66, t.v), 'cuir', '#38261a')), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.16, .05)); sacoche(p, 1.35, '#6a4a2e'); 
    def bout(C): b = C.torse(.19, .21, 2, 30, off=.052, conv=2)[0][2]; return ruban(b + np.array([(-.014, 0, 0), (-.013, -.09, .006), (-.012, -.19, .004), (-.004, -.215, .004)]), b + np.array([(.014, 0, 0), (.015, -.09, .006), (.014, -.19, .004), (.006, -.215, .004)]), 4, .003, (0, 0, 1))[::-1]
    p.nappe('bout', bout, cuir_p('t2', bord=('cuir', '#38261a'), cotes='gd', l=.004), poids=poids_jupe, epais=.004)
    p = e.piece('jambes', 'Braies de milicien', 1, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('#5b4c38', plis=.2), .014)
    p = e.piece('pieds', 'Bottes de milicien', 1, ['pieds']); botte(p, cuir_p('t2', bord=('cuir', '#38261a'), cotes='h', sale=.7), semelle_p(), l0=1.24, evase=.012, off=.014)
    for i, l in enumerate((1.38, 1.60, 1.80)): p.nappe(f'sangle{i}', lambda C, l=l: C.jambe(l, l + .07, 3, 16, off=.021), cuir_p('#38261a', coutures=False), sym=True, ferme=True, epais=.004, bords='bh', garde=['calf_l'], dens=.6, uv='sangle0' if i else None)
    return e

# ═════════════ MAILLES B : la garde d'azur
def aile(p, nom, base, n, L, poids, peint, ouvre=(20, 75), recule=.6, ecart=.30, larg=.030, sym=True, dens=.8, epais=.004):
    """éventail de plumes : base(C) → point ; ouvre : angles (degrés) au-dessus de l'horizontale, vers l'arrière"""
    for i in range(n):
        def plume(C, i=i): a = rad(ouvre[0] + (ouvre[1] - ouvre[0]) * i / max(1, n - 1)); d = np.array([ecart, np.sin(a), -np.cos(a) * recule]); d = d / np.linalg.norm(d); l = L * (.62 + .38 * np.sin((i + .8) / n * pi * .85)) * C.k; b = base(C) + np.array([.002 * i, .010 * i, -.004 * i]) * C.k; c = courbe(np.stack([b, b + d * l * .5 + np.array([.02, 0, 0]) * C.k, b + d * l + np.array([.004, .02, 0]) * C.k]), 7); w = (larg * np.array([.45, .85, 1, 1, .9, .62, .10]))[:, None] * C.k; s = norme(np.cross(d, [1, .1, .1])); return ruban(c - s * w, c + s * w, 5, .010 * C.k, (1, .1, 0))
        p.nappe(f'{nom}{i}', plume, peint, poids=poids, sym=sym, epais=epais, dens=dens, uv=f'{nom}0' if i else None)
@tenue
def mailles_b():
    e = Ens('mailles_b', ['#2f7f94', '#e4d9c0']); BR = ('or', '#b9823a'); AZ = '#38c6e0'
    def ecaille(pas=.034, orn=None, cotes='', l=.014, val=1.15):
        def f(t):
            t.fond('fer', '#20343a'); t.ecailles(1, pas, 't1', 'maille', val, .1, bord=('or', '#b9823a'), h=.005)
            if cotes: t.bordure(l, *BR, h=.0036, cotes=cotes, liseré=1)
            if orn: orn(t)
        return f
    def bronze(orn=None, l=.012, cotes='bhgd'):
        def f(t): t.fond(*BR); t.haut += t.bruit(.05) * .0005; t.bordure(l, 'or', '#d8a856', h=.003, cotes=cotes); orn and orn(t)
        return f
    vague = lambda t, y, l=.007: t.trait(np.abs(t.y - y - .008 * np.sin(t.x * 2 * pi / .055)), l, 'or', '#e0b469', h=.0022)
    p = e.piece('torse', "Cuirasse de la garde d'azur", 3, ['torse', 'bras']); tunique(p, tissu_p('t2', plis=.16), 0, 1.98, .010, dens=.6); manche(p, tissu_p('t2', plis=.24, bord=BR), a1=1.10, off=.016, epais=.004)
    def cuirasse(t): ecaille(.036, None, 'bh', .016)(t); s = t.H; m = t.forme([(-.1, s * .62), (.0, s * .56), (.075, s * .70), (.125, s * .98), (-.1, s * 1.1)]); t.pose(t.px(m), *BR); t.haut += .004 * doux(.0, -.008, m); t.trait(np.abs(m), .008, 'or', '#e0b469', h=.004); t.gemme(0, s * .78, .022, AZ, lue=.5, cs='#e0b469'); t.rinceau(.052, s * .84, .020, .007, c='#e0b469'); t.trait([(0, 0), (0, s * .56)], .014, *BR, h=.004)
    p.nappe('cuirasse', lambda C: C.torse(.24, 1.76, 17, 23, conv=3, xm=C.xm + .010, off=lambda q, t: .021 + .012 * cloche(q, 0, .35) * cloche(t, 1.1, .5) + .012 * doux(.40, .24, t)), cuirasse, sym=True, epais=.008, bords='bh', garde=BUSTE)
    p.nappe('col', lambda C: col(C, .040, .014, .012, bas=1.90, arr=.014), bronze(None, .009, 'h'), sym=True, epais=.006, bords='h', garde=['spine_03', 'neck_01'])
    # ptéryges : lanières de cuir et d'écailles
    for r, (y0, d, n, k) in enumerate(((.52, .030, 7, 0), (.66, .046, 7, .5))):
        def lani(C, y0=y0, d=d, n=n, k=k): return frange(C.jupe(y0, 1.0, .275 + d * .5, None, nv=9, nu=4 * n + 1, forme=1.3, marge=d), n, -.030, 3., False)
        def lani_p(t, n=n, r=r):
            u = np.mod(t.u * n, 1); d = np.minimum(u, 1 - u) * t.W / n
            if r: t.ecailles(1, t.W / n / 1.0, 't1', 'maille', 1.15, .1, bord=('or', '#b9823a'), h=.004)
            else: t.fond('cuir', 't2'); t.plis(f=.06)
            t.pose(t.px(d, .0055), *BR); t.haut += .003 * t.px(d, .0055); t.creuse(t.px(d, .0014), .008); t.coul *= (1 - .7 * t.px(d, .0014))[..., None]; t.pose(t.px(t.y, .035), *BR); [t.gemme((i + .5) * t.W / n, .018, .009, AZ, lue=.35) for i in range(n)]; t.haut += .003 * t.px(t.y, .035)
        p.nappe(f'pteryges{r}', lani, lani_p, poids=poids_jupe, sym=True, epais=.006, bords='b')
    p = e.piece('epaules', "Spallières de la garde d'azur", 3); R1 = dict(r=(.142, .122, .136), c=(.010, .012, 0), chute=.03)
    p.nappe('spal', lambda C: C.dome(-46, 58, -106, 106, nv=9, nu=21, off=lambda a, b: .012 * doux(.65, 1.0, b), **R1), bronze(lambda t: (t.gemme(t.W / 2, t.H * .50, .024, AZ, lue=.55, cs='#e0b469'), [t.rinceau(t.W / 2 + m * .062, t.H * .45, .024, .008, sens=m, c='#e0b469', ang=pi / 2) for m in (-1, 1)], [t.rinceau(t.W / 2 + m * .13, t.H * .55, .022, .007, sens=-m, c='#e0b469') for m in (-1, 1)], vague(t, t.H * .14)), .014), poids=EPAULE, sym=True, epais=.010)
    lames(p, ecaille(.032, None, 'bgd', .013), ((-.02, .28, .046), (.15, .44, .038), (.33, .60, .029)), ouv=1.85, evase=.020, dent=.02)
    aile(p, 'aile', lambda C: C.ep + np.array([.020, .120, -.030]) * C.k, 5, .235, EPAULE, plume_m := (lambda t: (t.fond('fourrure', '#eef2f0'), t.haut.__iadd__(.0012 * np.mod(t.v * t.H / .030 + np.abs(t.u - .5) * 2.2, 1)), t.coul.__imul__((.84 + .22 * np.mod(t.v * t.H / .030 + np.abs(t.u - .5) * 2.2, 1))[..., None]), t.pose(doux(.16, .02, t.v), *BR), t.trait([(t.W / 2, 0), (t.W / 2, t.H * .92)], .0055, *BR, h=.003))), ouvre=(14, 70), recule=.72, ecart=.85, larg=.030)
    p = e.piece('tete', 'Heaume ailé', 3, ['cheveux', 'oreilles'])
    p.nappe('timbre', lambda C: C.tete(15, 89, 16, 22, conv=4, lisse=2, off=lambda q, h: .021 + .010 * cloche(q, 0, .14)), lambda t: (ecaille(.034)(t), t.bordure(.026, *BR, h=.004, cotes='b', liseré=1), t.trait([(0, 0), (0, t.H)], .030, *BR, h=.005), t.gemme(0, .030, .017, AZ, lue=.7, cs='#e0b469'), t.trait([(0, .058), (.05, .046), (.10, .032)], .012, *BR, h=.004)), sym=True, poids=TETE, epais=.009, bords='b')
    def joue(C): return C.tete(-54, 20, 12, 12, conv=2, off=lambda q, h: .017 + .008 * doux(rad(-30), rad(-54), h), ouvre=lambda ph: .72 + .28 * cloche(ph, -.05, .22) - .10 * doux(-.6, -.95, ph), th=(0, 2.0))
    p.nappe('joue', joue, bronze(lambda t: (t.rinceau(t.W * .55, t.H * .66, .018, .006, c='#e0b469'), vague(t, t.H * .3, .005)), .009, 'bgdh'), sym=True, poids=TETE, epais=.007); p.nappe('nuque', lambda C: C.tete(-66, 12, 10, 12, conv=4, off=lambda q, h: .021 + .050 * doux(-.2, rad(-66), h) ** 1.5, th=(1.75, pi)), ecaille(.030, None, 'b', .012), sym=True, poids=TETE, epais=.007, bords='bg')
    aile(p, 'aile', lambda C: C.ct + np.array([.122, .030, .010]) * C.k, 6, .285, TETE, plume_m, ouvre=(12, 86), recule=1.0, larg=.028)
    p.nappe('rosace', lambda C: disque(C.ct + np.array([.128, .030, .010]) * C.k, (1, .1, .2), .036 * C.k, .018), gemme_p(AZ, .6, cs='#b9823a'), ferme=True, sym=True, poids=TETE, ptaille=(.16, .05))
    p = e.piece('mains', "Gantelets de la garde d'azur", 3, ['mains']); gant(p, gant_p('#4a3a2c', ('or', '#b9823a')))
    p.nappe('revers', lambda C: C.bras(1.62, 2.02, 6, 16, off=lambda q, a: .015 + .026 * doux(2, 1.62, a)), ecaille(.028, None, 'bh', .010), sym=True, ferme=True, epais=.006, bords='h', garde=['lowerarm_l'])
    p = e.piece('poignets', "Canons de la garde d'azur", 3); p.nappe('canon', lambda C: C.bras(1.1, 1.9, 8, 16, off=lambda q, a: .016 + .008 * cloche(a, 1.2, .18)), bronze(lambda t: (vague(t, t.H * .3), vague(t, t.H * .7), t.gemme(t.W / 2, t.H / 2, .013, AZ, lue=.5)), .010, 'bh'), sym=True, ferme=True, epais=.006, bords='bh', garde=['lowerarm_l'])
    def aileron(C): q = np.linspace(1.12, 1.86, 9); A = np.stack([C.bras(a - .01, a + .01, 2, 3, off=.010, th=(1.5 * pi - .1, 1.5 * pi + .1))[0, 1] for a in q]); h = .085 * np.sin(np.linspace(0, 1, 9) ** .75 * pi) ** .8 * C.k + .002; B = A + np.stack([-.55 * h, 0 * h, -h], -1); return ruban(A, B, 4, 0)
    p.nappe('aileron', aileron, bronze(lambda t: [t.trait([(0, t.H * k), (t.W, t.H * (k - .02))], .004, h=-.003) for k in (.2, .35, .5, .65, .8)], .006, 'd'), sym=True, epais=.007, bords='bhd', poids=rigide({'lowerarm_l': 1}))
    p = e.piece('ceinture', "Ceinturon de la garde d'azur", 3); p.nappe('sangle', lambda C: anneau(C, .22, .060, .040), lambda t: (t.fond('cuir', '#4a3a2c'), t.bordure(.008, *BR, h=.003, cotes='bh'), vague(t, t.H / 2, .006)), sym=True, epais=.006, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('coquille', lambda C: disque(C.torse(.20, .23, 2, 40, off=.056, conv=2)[0][0], (0, 0, 1), .046 * C.k, .020, k=25, dents=.08), gemme_p(AZ, .6, cs='#d8a856'), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.22, .07)); sacoche(p, -1.2, '#4a3a2c')
    p = e.piece('jambes', "Cuissards de la garde d'azur", 3, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('#3a4a50', plis=.16), .011); p.nappe('cuissard', lambda C: C.jambe(.16, .84, 8, 13, off=lambda q, l: .019 + .010 * cloche(q, pi * .6, .5), th=(pi * .5 - 1.2, pi * .5 + 1.8)), ecaille(.034, None, 'bhgd', .011), sym=True, epais=.006, garde=['thigh_l'])
    p = e.piece('pieds', "Grèves de la garde d'azur", 3, ['pieds']); botte(p, cuir_p('#4a3a2c', bord=BR, cotes='h', sale=.4), semelle_p(), l0=1.16, evase=.008, off=.013)
    p.nappe('greve', lambda C: C.jambe(.86, 1.88, 13, 12, off=lambda q, l: .021 + .012 * cloche(q, pi / 2, .4) + .030 * cloche(l, .99, .09) * cloche(q, pi / 2, .6), th=(pi / 2 - 1.25, pi / 2 + 1.35)), bronze(lambda t: (t.gemme(t.W * .48, t.H * .84, .014, AZ, lue=.5), vague(t, t.H * .70), vague(t, t.H * .12), t.haut.__iadd__(.007 * cloche(t.x, t.W * .48, .012))), .011), sym=True, epais=.007, garde=['calf_l'])
    aile(p, 'ailette', lambda C: C.jambe(1.72, 1.76, 2, 3, off=.026, th=(pi * .95, pi * 1.05))[0, 1], 3, .13, rigide({'calf_l': 1}), plume_m, ouvre=(25, 70), recule=1.0, larg=.018)
    return e

# ═════════════ MAILLES C : l'égide runique
@tenue
def mailles_c():
    e = Ens('mailles_c', ['#3f5590', '#c9d2e4'], '#5fe0ff'); AR = ('acier', '#dbe4f2'); L = '#7fe8ff'; CR = '#3fb8ee'
    def plaque(orn=None, l=.014, cotes='bhgd', c='t1'):
        def f(t): t.fond('acier', c); t.haut += t.bruit(.09) * .0003; t.bordure(l, *AR, h=.0036, cotes=cotes, liseré=1); orn and orn(t)
        return f
    cristal_p = lambda t: (t.fond('gemme', CR, .30 + .9 * np.mod(np.floor(t.u * 6) * .37 + .2, 1), lue=.55 + .4 * t.v), t.haut.__iadd__(.0), t.brille(t.px(np.abs(np.mod(t.u * 6 + .5, 1) - .5) * t.W / 6, .0016), 1.), t.coul.__iadd__((t.px(np.abs(np.mod(t.u * 6 + .5, 1) - .5) * t.W / 6, .0018) * .5)[..., None]))
    def cristal(o, d, L_, r, k=6):  # prisme à six pans, pointe taillée
        d = norme(np.asarray(d, float)); return tige(np.stack([o, o + d * L_ * .08, o + d * L_ * .66, o + d * L_]), np.array([.55, .92, 1., .03]) * r, k)
    angle = lambda t, x, y, s, l=.007, m=1: t.trait([(x, y), (x + m * s * .5, y + s * .5), (x + m * s * .5, y + s * 1.2)], l, *AR, h=.003)
    p = e.piece('torse', 'Égide runique', 5, ['torse', 'bras']); tunique(p, mailles_p('#6d7894', pas=.012), 0, 1.98, .010); manche(p, mailles_p('#6d7894', bord=AR, pas=.012, l=.010), a1=1.12, off=.013, epais=.005)
    def egide(t):
        plaque(None, .017, 'bh')(t); s = t.H; t.haut += .010 * cloche(t.x, 0, .016); h = [(0, s * .44), (.044, s * .54), (.044, s * .72), (0, s * .82)]; o = t.forme(h[:1] + h[1:3] + h[3:] + [(-.1, s * .82), (-.1, s * .44)]); t.pose(t.px(o), 'fer', '#1a2440'); t.trait(np.abs(o), .010, *AR, h=.005); t.trait([(0, s * .50), (0, s * .76)], .010, 'gemme', L, h=.002, lue=1.); t.trait([(0, s * .68), (.022, s * .60)], .008, 'gemme', L, h=.002, lue=1.); t.trait([(0, s * .58), (.018, s * .66)], .006, 'gemme', L, h=.002, lue=1.)
        t.trait([(.044, s * .54), (.10, s * .40), (.10, s * .12)], .009, *AR, h=.004); t.trait([(.044, s * .72), (.12, s * .84)], .009, *AR, h=.004); t.runes(.128, .036, .062, .006, c=L, lue=1., x0=s * .14, x1=s * .82, axe='y'); t.trait([(.158, s * .1), (.158, s * .85)], .006, *AR, h=.003); t.trait([(0, s * .16), (.05, s * .20)], .008, *AR, h=.003); t.trait([(0, s * .28), (.05, s * .32)], .008, *AR, h=.003)
    p.nappe('egide', lambda C: C.torse(.26, 1.78, 18, 24, conv=3, xm=C.xm + .012, off=lambda q, t: .022 + .020 * cloche(q, 0, .28) * cloche(t, 1.1, .5) + .012 * doux(.42, .26, t)), egide, sym=True, epais=.009, bords='bh', garde=BUSTE)
    p.nappe('col', lambda C: col(C, .072, .015, .026, bas=1.86, avant=-.018, arr=.03), plaque(lambda t: t.runes(t.H * .45, .026, .046, .0048, c=L, lue=1.), .010, 'h'), sym=True, epais=.008, bords='h', garde=['spine_03'])
    p.nappe('jupon', lambda C: C.jupe(.46, 1.02, .290, None, nv=13, nu=25, th=(.34, pi), forme=1.4, plis=.008, nplis=6), mailles_p('#6d7894', bord=AR, pas=.012, cotes='bg', l=.012), poids=poids_jupe, sym=True, epais=.005, bords='bg', dens=.8)
    def pan_r(t): t.fond('tissu', 't2'); t.trame(); t.plis(f=.12); t.bordure(.016, *AR, h=.002, cotes='bdg' if t.W < .16 else 'bd', liseré=1); t.runes(.032, .050, .070, .0075, c=CR, lue=1., x0=t.H * .20, x1=t.H * .88, axe='y'); t.trait([(0, t.H * .06), (.03, t.H * .13), (0, t.H * .20)], .007, *AR, h=.002)
    p.nappe('devant', lambda C: pan(C, 0, .40, .30, 1.0, d=.044, pointe=.09, nv=13, evase=1.7, sur=lambda C: C.jupe(.46, 1.02, .290, None, nv=13, nu=25, th=(.34, pi), forme=1.4, plis=.008, nplis=6)), pan_r, poids=poids_jupe, sym=True, epais=.005, bords='bd')
    p.nappe('lames', lambda C: frange(C.jupe(.60, .99, .335, None, nv=8, nu=25, th=(.52, pi - .3), forme=1.3, marge=.055), 3, .06, 1.8), plaque(lambda t: ([t.creuse(t.px(np.abs(t.x - t.W * k), .003), .009) for k in (1 / 3, 2 / 3)], [t.trait([(t.W * k - .02, t.H * .62), (t.W * k, t.H * .40), (t.W * k + .02, t.H * .62)], .008, *AR, h=.003) for k in (1 / 6, .5, 5 / 6)], [t.trait([(t.W * k, t.H * .28), (t.W * k, t.H * .16)], .008, 'gemme', L, h=0, lue=1.) for k in (1 / 6, .5, 5 / 6)]), .012), poids=poids_jupe, sym=True, epais=.008)
    p = e.piece('epaules', 'Spallières à cristaux', 5); R1 = dict(r=(.160, .130, .152), c=(.012, .010, 0), chute=.03)
    def anguleux(C):  # dôme facetté : trois pans francs
        P = C.dome(-46, 66, -106, 106, nv=9, nu=22, off=lambda a, b: .014 * doux(.7, 1.15, b) + .018 * (1 - np.abs(np.mod(a / rad(70) + .5, 1) - .5) * 2 * 1.), **R1); return P
    p.nappe('spal', anguleux, plaque(lambda t: ([angle(t, t.W / 2 + m * .03, t.H * .25, .05, .009, m) for m in (-1, 1)], t.runes(t.H * .30, .034, .055, .006, c=L, lue=1., x0=t.W * .10, x1=t.W * .34), t.runes(t.H * .30, .034, .055, .006, c=L, lue=1., x0=t.W * .66, x1=t.W * .90)), .018), poids=EPAULE, sym=True, epais=.012)
    for i, (b, a, d, L_, r) in enumerate(((14, 0, (.35, 1, 0), .230, .030), (30, 26, (.65, .85, .30), .165, .023), (30, -26, (.65, .85, -.34), .175, .023), (-8, 24, (-.05, 1, .30), .135, .019), (-8, -26, (-.05, 1, -.34), .145, .019), (50, 4, (1, .55, .05), .125, .019))): p.nappe(f'cristal{i}', lambda C, b=b, a=a, d=d, L_=L_, r=r: cristal(surdome(C, b, a, -.020, **R1), d, L_ * C.k, r * C.k), cristal_p, poids=EPAULE, sym=True, ferme=True, dens=.8, uv='cristal0' if i else None)
    p.nappe('griffe', lambda C: disque(surdome(C, 14, 0, -.004, **R1), (.35, 1, 0), .062 * C.k, .012, k=25, dents=.20), lambda t: (t.fond(*AR), t.haut.__iadd__(.003 * np.sin(t.v * 8)), t.pose(doux(.6, .7, t.v), 'gemme', L, 1., lue=1.)), ferme=True, sym=True, poids=EPAULE, ptaille=(.3, .07)); lames(p, plaque(None, .013, 'bgd'), ((-.0, .30, .045), (.20, .48, .036), (.38, .62, .028)), ouv=1.8, evase=.018, dent=.03)
    p = e.piece('tete', 'Heaume runique', 5, ['cheveux', 'barbe', 'oreilles'])
    def heaume(t): plaque(None, .013, 'b')(t); s = t.H; y = s * .47; t.haut += .005 * cloche(t.x, 0, .010); f = t.forme([(-.01, y + .018), (.060, y + .022), (.092, y + .034), (.084, y + .004), (.026, y - .004), (.016, s * .06), (-.01, s * .06)]); t.trait(np.abs(f), .010, *AR, h=.005); t.pose(t.px(f), 'fer', '#04070f'); t.creuse(t.px(f, .001), .004); o = t.forme([(.022, y + .006), (.068, y + .018), (.074, y + .012), (.030, y + .001)]); t.pose(t.px(o), 'gemme', L, 1.2, lue=1.); t.trait([(0, y + .04), (0, s)], .020, *AR, h=.006); t.runes(s * .74, .030, .045, .0052, c=L, lue=1., x0=.05, x1=.22); t.trait([(.115, s * .08), (.115, y + .03), (.15, y + .06), (.26, y + .05)], .009, *AR, h=.004)
    p.nappe('heaume', lambda C: C.tete(-58, 89, 20, 24, conv=4, lisse=2, off=lambda q, h: .021 + .018 * cloche(q, 0, .45) * cloche(h, -.4, .5) + .012 * cloche(q, 0, .10) + .014 * doux(rad(-38), rad(-58), h)), heaume, sym=True, poids=TETE, epais=.009, bords='b')
    p.nappe('baviere', lambda C: C.tete(-78, -46, 6, 20, conv=3, lisse=2, off=lambda q, h: .024 + .012 * doux(rad(-52), rad(-78), h)), mailles_p('#6d7894'), sym=True, poids=rigide({'Head': .5, 'neck_01': .5}))
    for i, (h, L_, r) in enumerate(((48, .125, .017), (74, .175, .021), (100, .200, .023), (126, .165, .020), (150, .12, .016))): p.nappe(f'crete{i}', lambda C, h=h, L_=L_, r=r: cristal(C.ct + np.array([0, np.sin(rad(h)), np.cos(rad(h))]) * (.125 * C.k + .004), (0, np.sin(rad(h - 6)) + .25, np.cos(rad(h - 6)) - .30), L_ * C.k, r * C.k), cristal_p, poids=TETE, ferme=True, dens=.7, uv='crete0' if i else None)
    for i, (y, z, d, L_) in enumerate(((.030, -.01, (.75, .8, -.35), .150), (-.005, -.02, (.95, .35, -.45), .105))): p.nappe(f'tempe{i}', lambda C, y=y, z=z, d=d, L_=L_: ruban_lame(C.ct + np.array([.112, y, z]) * C.k, d, L_ * C.k, .030 * C.k), plaque(lambda t: t.trait([(t.W / 2, t.H * .1), (t.W / 2, t.H * .8)], .008, 'gemme', L, h=0, lue=1.), .007), poids=TETE, sym=True, epais=.008, uv='tempe0' if i else None)
    p = e.piece('mains', 'Gantelets runiques', 5, ['mains']); gant(p, gant_p('#28304a', ('acier', 't1')))
    p.nappe('revers', lambda C: C.bras(1.56, 2.02, 6, 17, off=lambda q, a: .016 + .034 * doux(2, 1.56, a)), plaque(lambda t: t.runes(t.H * .48, .032, .042, .0052, c=L, lue=1.), .012, 'bh'), sym=True, ferme=True, epais=.008, bords='h', garde=['lowerarm_l'])
    p.nappe('sceau', lambda C: C.bras(2.02, 2.42, 5, 9, off=lambda q, a: .013 + .008 * cloche(q, pi, .5), th=(pi - 1., pi + 1.)), plaque(lambda t: t.gemme(t.W / 2, t.H / 2, .013, CR, lue=1., cs='#dbe4f2', sertie='acier'), .007), sym=True, epais=.006, poids=MAIN)
    p = e.piece('poignets', 'Canons runiques', 5); p.nappe('canon', lambda C: C.bras(1.1, 1.9, 8, 16, off=lambda q, a: .017 + .012 * cloche(a, 1.2, .16)), plaque(lambda t: [angle(t, t.W / 2 + m * .008, t.H * .2, .05, .007, m) for m in (-1, 1)], .011, 'bh'), sym=True, ferme=True, epais=.007, bords='bh', garde=['lowerarm_l'])
    for i, (a, L_) in enumerate(((1.24, .125), (1.44, .100), (1.62, .075))): p.nappe(f'eclat{i}', lambda C, a=a, L_=L_: cristal(C.bras(a - .01, a + .01, 2, 3, off=-.002, th=(1.5 * pi - .1, 1.5 * pi + .1))[0, 1], (-.75, .05, -.8), L_ * C.k, .016 * C.k), cristal_p, sym=True, ferme=True, poids=rigide({'lowerarm_l': 1}), dens=.7, uv='eclat0' if i else None)
    p = e.piece('ceinture', 'Ceinturon runique', 5); p.nappe('sangle', lambda C: anneau(C, .22, .066, .044), plaque(lambda t: t.runes(t.H / 2, .028, .044, .005, c=L, lue=1., x0=.06), .010, 'bh'), sym=True, epais=.007, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('coeur', lambda C: disque(C.torse(.20, .23, 2, 40, off=.060, conv=2)[0][0], (0, 0, 1), .052 * C.k, .024, k=13), gemme_p(CR, 1., 'acier', '#dbe4f2'), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.24, .07))
    p = e.piece('jambes', 'Cuissards runiques', 5, ['bassin', 'jambes', 'mollets']); chausse(p, mailles_p('#6d7894', pas=.012), .010, dpeint=tissu_p('#28304a')); p.nappe('cuissard', lambda C: C.jambe(.12, .86, 9, 14, off=lambda q, l: .022 + .014 * cloche(q, pi * .60, .45), th=(pi * .5 - 1.3, pi * .5 + 1.95)), plaque(lambda t: (t.trait([(t.W * .42, t.H * .1), (t.W * .42, t.H * .9)], .008, *AR, h=.004), t.runes(t.W * .60, .034, .055, .006, c=L, lue=1., axe='y', x0=t.H * .15, x1=t.H * .85)), .013), sym=True, epais=.008, garde=['thigh_l'])
    p = e.piece('pieds', 'Solerets runiques', 5, ['pieds'])
    p.nappe('tige', lambda C: C.jambe(1.04, 2.02, 13, 18, off=lambda q, l: .018 + .014 * cloche(q, pi / 2, .45) * cloche(l, 1.3, .35) + .012 * doux(1.2, 1.04, l)), plaque(lambda t: (t.trait([(t.W * .25, t.H * .05), (t.W * .25, t.H * .95)], .010, *AR, h=.005), [t.runes(t.W * (.25 + m * .13), .030, .055, .0055, c=L, lue=1., axe='y', x0=t.H * .35, x1=t.H * .9) for m in (-1, 1)]), .013, 'h'), sym=True, ferme=True, garde=['calf_l', 'foot_l'], epais=.008, bords='h')
    def soleret(t): t.fond('acier', 't1'); pas = .034; k = np.mod(t.y, pas) / pas; t.haut += .0045 * k; t.coul *= (1 - .5 * doux(.2, 0, k))[..., None]; t.pose(doux(.82, .92, k), *AR); t.sale = .15
    p.nappe('pied', lambda C: pied(C, .016, bout=.85), soleret, sym=True, garde=PIED); p.nappe('semelle', lambda C: semelle(C, .018), semelle_p('#141826'), sym=True, garde=PIED, dens=.5)
    p.nappe('genou', lambda C: C.jambe(.80, 1.24, 8, 13, off=lambda q, l: .026 + .040 * cloche(l, 1.0, .11) * cloche(q, pi / 2, .7), th=(pi / 2 - 1.5, pi / 2 + 1.6)), plaque(lambda t: t.gemme(t.W * .48, t.H / 2, .016, CR, lue=1., cs='#dbe4f2', sertie='acier'), .011), sym=True, epais=.008, poids=rigide({'thigh_l': .45, 'calf_l': .55}))
    return e
def ruban_lame(o, d, L, w):
    """lame plate effilée"""
    d = norme(np.asarray(d, float)); s = norme(np.cross(d, [1, 0, .2])); t = np.linspace(0, 1, 7)[:, None]; c = o + d * t * L; k = w * np.where(t < .55, .7 + .3 * t / .55, (1 - (t - .55) / .45) ** .8 + .02); return ruban(c - s * k, c + s * k, 5, .008, (1, 0, 0))
