# Les tenues de cuir. A : l'éclaireur (tenue Ranger de Quaternius, complétée). B : le traqueur, col de fourrure, masque et lanières. C : le dracocuir, écailles, cornes et runes.
from formes import *
from tenues_source import source

@tenue
def cuir_a():
    source('cuir_a', 'Ranger', ['#46702f', '#6e4526'], {
        'tete': ("Capuche d'éclaireur", 1, ['oreilles'], ['Head_Hood']), 'epaules': ("Épaulières d'éclaireur", 1, [], ['Acc_Pauldron']), 'torse': ("Pourpoint d'éclaireur", 1, ['torse', 'bras', 'avant_bras'], ['Body', 'Arms<']),
        'poignets': ("Brassards d'éclaireur", 1, [], ['Arms_Bracer']), 'ceinture': ("Sangles d'éclaireur", 1, [], ['Body_Belts']), 'jambes': ("Chausses d'éclaireur", 1, ['bassin', 'jambes', 'mollets'], ['Legs']), 'pieds': ("Bottes d'éclaireur", 1, ['pieds'], ['Feet_Boots', 'Feet_KneePads'])}, miroir=('epaules',))
    e = Ens('cuir_a2', ['#6e4526', '#46702f'], cle='cuir_a'); p = e.piece('mains', "Gants d'éclaireur", 1, ['mains'])
    gant(p, lambda t: (gant_p('#6e4526')(t), t.pose(1, 'cuir', 't1', np.clip(t.coul.mean(-1) * 9, .5, 1.4)), t.trait([(t.W * .30, 0), (t.W * .30, t.H)], .004, h=-.0016)))
    p.nappe('revers', lambda C: C.bras(1.78, 2.02, 4, 14, off=lambda q, a: .010 + .010 * doux(2, 1.78, a)), cuir_p('t1', bord=('cuir', 't2')), sym=True, ferme=True, epais=.004, bords='h', garde=['lowerarm_l'], dens=.8); return e

# ═════════════ CUIR B : le traqueur des brumes
@tenue
def cuir_b():
    e = Ens('cuir_b', ['#6b4a30', '#35564e']); FE = ('fer', '#8f8a80'); CL = '#3a271a'; F1, F2 = '#4b3b2d', '#c0a988'
    def peau(orn=None, bord=True, cotes='bh', l=.012, c='t1', val=1.):
        def f(t):
            t.fond('cuir', c, val); g, _ = t.cellules(.007, .9); t.haut += .0007 * doux(0, .002, g) + t.bruit(.06) * .0010; t.coul *= (1 + .10 * t.bruit(.03))[..., None]
            if bord: t.bordure(l, 'cuir', CL, h=.0022, cotes=cotes); t.coutures(cotes, l + .006, c='#d2b88a', pas=.014, l=.003)
            if orn: orn(t)
        return f
    def lacet(t, x, y0, y1, n, w=.022):
        for i in range(n): y = y0 + (y1 - y0) * (i + .5) / n; d = (y1 - y0) / n * .5; t.trait([(x - w, y - d), (x + w, y + d)], .005, 'cuir', '#c8a877', h=.0024); t.trait([(x + w, y - d), (x - w, y + d)], .005, 'cuir', '#d8bd8d', h=.003); t.rivets([(x - w, y - d), (x + w, y - d)], .0045, *FE)
    p = e.piece('torse', 'Cuirasse du traqueur', 3, ['torse', 'bras']); tunique(p, tissu_p('t2', plis=.2), -.05, 1.97, .011); manche(p, tissu_p('t2', plis=.24, bord=('cuir', CL)), a1=1.12, off=.014, epais=.004)
    def gilet(t):
        peau(None, cotes='bh', l=.014)(t); s = t.H; lacet(t, 0, s * .12, s * .86, 7, .020); m = t.ligne([(.045, 0), (.055, s * .45), (.10, s * .8), (.10, s)]); t.trait(m, .010, 'cuir', CL, h=.003); t.couture((m - .010, t.y), c='#d2b88a')
        for k in (.2, .42, .64): t.trait([(.07, s * k), (.15, s * (k + .06)), (.25, s * (k + .02))], .005, h=-.003)
        t.haut += .003 * np.mod(t.y / .085, 1) * doux(.06, .08, t.x)
    p.nappe('gilet', lambda C: C.torse(.16, 1.66, 16, 22, conv=2, xm=C.xm + .005, off=lambda q, t: .019 + .012 * doux(.35, .16, t)), gilet, sym=True, epais=.006, bords='bh', garde=BUSTE)
    def baudrier(C):  # lanière de l'épaule gauche à la hanche droite, devant et derrière
        q = np.linspace(-1.05, 1.15, 26); t = 1.02 + .60 * np.sin(q * 1.15); A = np.stack([C.torse(a - .001, a + .001, 2, 3, off=.031, conv=0, lisse=0, th=(b - .01, b + .01))[0, 1] for a, b in zip(t, q)]); T = norme(np.gradient(A, axis=0)); n = norme(A * [1, 0, 1] + [0, 0, .03]); s = np.cross(n, T); A = _liss(A); return ruban(A - s * .023, A + s * .023, 5, .004, (0, 0, 1)).transpose(1, 0, 2)
    p.nappe('baudrier', baudrier, lambda t: (peau(None, l=.005, c=CL, val=1.3)(t), t.rang(y=t.H / 2, pas=.055, r=.006, mat='fer', c='#a8a297')), epais=.006, bords='bh', garde=BUSTE, inv=True)
    for i, (x, dy) in enumerate(((-.03, .0), (.035, -.055), (.10, -.11))):   # dagues de lancer sur la lanière
        def etui(C, x=x, dy=dy): b = np.array([x, 1.20 + dy + .0, 0]); a = C.torse(.9, .92, 2, 40, off=.040, conv=0)[0]; k = a[:, 0].argmax() + 1; b[2] = np.interp(abs(x), a[:k, 0], a[:k, 2]); d = norme(np.array([.45, .85, 0])); s = np.array([d[1], -d[0], 0]); t = np.linspace(-1, 1, 7)[:, None]; w = np.where(t > .1, .006, .0135 * (1 - np.clip(-t, 0, 1) ** 3)); return ruban(b + d * t * .055 - s * w, b + d * t * .055 + s * w, 5, .012, (0, 0, 1))
        p.nappe(f'etui{i}', etui, lambda t: (t.fond('cuir', CL, 1.2), t.pose(t.v > .56, 'cuir', '#7a5b3c'), t.trait([(0, t.H * .56), (t.W, t.H * .56)], .009, *FE, h=.002), t.pose(t.v > .95, *FE)), epais=.006, bords='gd', garde=BUSTE, uv='etui0' if i else None, dens=1.2)
    def basque(C): return frange(C.jupe(.70, 1.02, .245, None, nv=9, nu=33, forme=1.3, marge=.036), 4, .09, 1.4)
    p.nappe('basque', basque, peau(lambda t: [t.creuse(t.px(np.abs(np.mod(t.u * 4 + .5, 1) - .5) * t.W / 4, .002) * (t.v < .8), .004)], cotes='b', l=.013), poids=poids_jupe, sym=True, epais=.006, bords='b')
    p = e.piece('epaules', 'Pelisse du traqueur', 3); base = lambda C: pelerine(C, 1.02, 1.93, .042, .040, .17, nv=9, nu=25, cote=.40)
    p.nappe('pelisse', base, fourrure_p(F1, F2), sym=True, garde=BUSTE_EP, epais=.012, bords='b', dens=.8); touffes(p, 'meches', base, 62, .075, garde=BUSTE_EP, c=(F1, F2)); touffes(p, 'meches2', lambda C: base(C)[5:], 34, .060, 7, garde=BUSTE_EP, c=(F1, F2))
    p.nappe('spal', lambda C: C.dome(-8, 74, -88, 88, nv=7, nu=15, r=(.130, .112, .122), c=(.01, .012, 0), off=lambda a, b: .010 * doux(.8, 1.3, b)), peau(lambda t: (t.trait([(t.W / 2, 0), (t.W / 2, t.H)], .012, 'cuir', CL), t.rivets([(t.W * k, t.H * .5) for k in (.2, .35, .65, .8)], .008, *FE)), cotes='bhgd'), poids=EPAULE, sym=True, epais=.009); lames(p, peau(None, cotes='bgd', l=.010), ((.03, .30, .034), (.22, .45, .026)), ouv=1.6)
    def croc(C, i=0): a = [-.055, -.02, .02, .055][i]; b = C.torse(1.42, 1.44, 2, 40, off=.075, conv=3, lisse=4)[0]; k = b[:, 0].argmax() + 1; o = np.array([a, b[0, 1] - .012 + abs(a) * .5, np.interp(abs(a), b[:k, 0], b[:k, 2])]); L = .055 * C.k * (1.15 - abs(a) * 4); return tige(courbe(np.stack([o, o + np.array([0, -L * .6, .012]), o + np.array([a * .1, -L, .002])]), 6), .010 * (1 - np.linspace(0, 1, 6) ** 1.5 * .95), 7)
    for i in range(4): p.nappe(f'croc{i}', lambda C, i=i: croc(C, i), lambda t: (t.fond('os', '#e4d8bd'), t.pose(doux(.3, .0, t.v), 'cuir', CL)), poids=rigide({'spine_03': 1}), ferme=True, dens=.9, uv='croc0' if i else None)
    p = e.piece('tete', 'Capuchon et masque du traqueur', 3, ['barbe', 'oreilles'], serre=SERRE)
    p.nappe('capuche', lambda C: capuche(C, .028, .06, ouv=1.02, avance=.030), lambda t: (tissu_p('t2', plis=.2)(t), t.bordure(.016, 'cuir', 't1', h=.002, cotes='g'), t.coutures('g', .020), t.pose(doux(.665, .685, t.v) * t.px(t.x, .034), 'tissu', 't2'), t.trait([(t.W * .55, t.H * .2), (t.W * .62, t.H * .6), (t.W * .5, t.H * .9)], .004, h=-.002)), sym=True, poids=rigide({'Head': .85, 'neck_01': .15}), epais=.007, bords='g')
    def masque(C): P = C.tete(-58, -6, 9, 13, conv=3, off=lambda q, h: .010 + .022 * cloche(q, 0, .30) * cloche(h, -.28, .30), th=(0, 1.35)); return P
    p.nappe('masque', masque, peau(lambda t: (t.trait([(0, t.H * .30), (.05, t.H * .42), (.11, t.H * .80)], .004, h=-.003), [t.pose(t.px(np.hypot(t.x - .024, t.y - t.H * k), .003), 'cuir', '#120c08') for k in (.40, .50, .60)]), cotes='h', l=.009, val=.8), sym=True, poids=TETE, epais=.005, bords='h')
    p.nappe('gorge', lambda C: pelerine(C, 1.45, 1.98, .022, .016, .03, nv=6, cote=.1), tissu_p('t2', plis=.2), sym=True, garde=BUSTE_EP)
    def plume(C, i=0): b = C.ct + np.array([-.118 + i * .012, .045 - i * .028, .02 - i * .03]) * C.k; c = courbe(b + np.array([(0, 0, 0), (-.030, .06, -.05), (-.045 - i * .012, .10 - i * .02, -.13), (-.04, .10 - i * .03, -.21)]) * C.k, 8); w = (.021 * np.sin(np.linspace(.14, 1, 8) * pi) ** .6)[:, None] * C.k; d = np.array([.35, .9, .2]); return ruban(c - d * w, c + d * w, 5, .006, (-1, 0, 0))
    for i in range(3): p.nappe(f'plume{i}', lambda C, i=i: plume(C, i), plume_p('#3d5a50', '#d9cdb2'), poids=TETE, uv='plume0' if i else None)
    p = e.piece('mains', 'Mitaines du traqueur', 3, ['mains']); gant(p, lambda t: (gant_p(CL, val=1.3)(t), t.pose(doux(t.W * .60, t.W * .62, t.x), 'cuir', '#7a5b3c'), t.rivets([(t.W * .40, t.H * k) for k in (.56, .66, .76, .86)], .007, *FE)))
    p = e.piece('poignets', 'Brassards lacés du traqueur', 3); 
    p.nappe('brassard', lambda C: C.bras(1.12, 1.94, 9, 16, off=lambda q, a: .014 + .008 * cloche(a, 1.25, .2)), peau(lambda t: lacet(t, t.W * .5, t.H * .1, t.H * .9, 5, .018), l=.012), sym=True, ferme=True, epais=.006, bords='bh', garde=['lowerarm_l'])
    gb = lambda C: C.bras(1.04, 1.22, 5, 19, off=.026); p.nappe('fourrure', gb, fourrure_p(F1, F2), sym=True, ferme=True, garde=['lowerarm_l'], dens=.6); touffes(p, 'meches', gb, 22, .045, 3, garde=['lowerarm_l'], c=(F1, F2))
    p = e.piece('ceinture', 'Ceinturon du traqueur', 3); p.nappe('sangle', lambda C: anneau(C, .22, .056, .038), lambda t: (peau(None, l=.006, c=CL, val=1.3)(t), t.rang(y=t.H / 2, pas=.048, r=.006, mat='fer', c='#a8a297')), sym=True, epais=.006, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('sangle2', lambda C: anneau(C, .13, .034, .046) + np.array([0, 1, 0]) * (.05 * np.linspace(-1, 1, 26))[None, :, None] * 0, peau(None, l=.005, c='t1'), sym=True, epais=.005, bords='bh', garde=['pelvis'], dens=.7)
    p.nappe('boucle', lambda C: disque(C.torse(.20, .23, 2, 40, off=.052, conv=2)[0][0], (0, 0, 1), .038 * C.k, .012, k=9), lambda t: (t.fond(*FE), t.haut.__iadd__(.003 * np.sin(t.v * 9)), t.pose(doux(.55, .6, t.v), 'os', '#d9cba9')), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.16, .05))
    sacoche(p, 1.15, '#5a3e28'); sacoche(p, -1.0, '#6b4a30', nom='s2', l=.05, h=.066); sacoche(p, -1.75, '#5a3e28', nom='s3', l=.07, h=.088)
    p = e.piece('jambes', 'Chausses du traqueur', 3, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('#3b3026', plis=.18), .012)
    p.nappe('renfort', lambda C: C.jambe(.10, .92, 9, 12, off=.019, th=(pi * .5 - 1.0, pi * .5 + 1.9)), peau(lambda t: [t.trait([(0, t.H * k), (t.W, t.H * (k - .06))], .005, h=-.003) for k in (.3, .5, .7)], cotes='bhgd', l=.010), sym=True, epais=.005, garde=['thigh_l'])
    p = e.piece('pieds', 'Bottes du traqueur', 3, ['pieds']); botte(p, peau(None, cotes='h', l=.012, val=.85), semelle_p(), l0=1.22, evase=.014, off=.014)
    p.nappe('lanieres', lambda C: C.jambe(1.36, 1.86, 9, 17, off=.021), lambda t: (peau(None, bord=False, val=.75)(t), lacet(t, t.W * .25, 0, t.H, 4, .035), t.trait([(0, t.H * .5), (t.W, t.H * .5)], .014, 'cuir', CL)), sym=True, ferme=True, epais=.004, bords='bh', garde=['calf_l'])
    gj = lambda C: C.jambe(1.16, 1.36, 5, 21, off=.034); p.nappe('fourrure', gj, fourrure_p(F1, F2), sym=True, ferme=True, garde=['calf_l'], dens=.6); touffes(p, 'meches', gj, 26, .060, 5, garde=['calf_l'], c=(F1, F2))
    return e
def _liss(A):
    for _ in range(3): B = np.concatenate([A[:1], A, A[-1:]]); A = (B[:-2] + 2 * B[1:-1] + B[2:]) / 4
    return A

# ═════════════ CUIR C : le dracocuir
@tenue
def cuir_c():
    e = Ens('cuir_c', ['#8a2436', '#3a2a24'], '#a8ff5a'); L = '#b4ff62'; OS_ = ('os', '#d9c9a4'); BR = ('or', '#9a6a34')
    os_p = lambda t: (t.fond('os', '#cbb78e'), t.pose(doux(.45, .0, t.v), 'os', '#4a3428'), t.haut.__iadd__(np.sin(t.y * 2 * pi / .016) * .0011 * doux(.7, .3, t.v)))
    def ecaille(pas=.034, orn=None, cotes='', l=.014, val=1., c='t1'):
        def f(t):
            t.fond('cuir', 't2'); t.ecailles(1, pas, c, val=val, pointe=.55, h=.006); t.coul *= (1 + .25 * t.bruit(.10, oct=1))[..., None]
            if cotes: t.bordure(l, 'cuir', 't2', h=.003, cotes=cotes); d = t.bord(cotes); t.trait(np.abs(d - l), .005, *BR, h=.003)
            if orn: orn(t)
        return f
    def cuir2(orn=None, cotes='bh', l=.012):
        def f(t): t.fond('cuir', 't2'); g, _ = t.cellules(.008, .9); t.haut += .0009 * doux(0, .002, g); t.bordure(l, *BR, h=.0026, cotes=cotes); orn and orn(t)
        return f
    p = e.piece('torse', 'Cuirasse de dracocuir', 5, ['torse', 'bras']); tunique(p, cuir2(cotes='h'), -.05, 1.98, .011, dens=.7); manche(p, ecaille(.026), a1=1.12, off=.013)
    def plastron(t):
        ecaille(.038, None, 'h')(t); s = t.H; m = t.px(t.forme([(-.1, 0), (.052, 0), (.070, s * .5), (.060, s * .80), (-.1, s * .92)])); t.pose(m, 'cuir', '#b99a6c', 1.); k = np.mod(t.y, .036) / .036; t.haut += m * .006 * k; t.coul *= (1 - .55 * m * doux(.2, 0, k))[..., None]; t.trait([(.052, 0), (.070, s * .5), (.060, s * .80), (0, s * .92)], .012, 'cuir', 't2', h=.005); t.trait([(.052, 0), (.070, s * .5), (.060, s * .80), (0, s * .92)], .004, *BR, h=.006); t.gemme(0, s * .72, .020, '#5fd02a', lue=.9, cs='#9a6a34'); [t.trait([(.10, s * y), (.16, s * (y + .05)), (.20, s * y)], .006, 'gemme', L, h=0, lue=.9) for y in (.3, .5, .7)]
    p.nappe('plastron', lambda C: C.torse(.16, 1.74, 17, 23, conv=2, xm=C.xm + .010, off=lambda q, t: .021 + .014 * cloche(q, 0, .3) * cloche(t, 1.1, .5) + .014 * doux(.36, .16, t)), plastron, sym=True, epais=.008, bords='bh', garde=BUSTE)
    p.nappe('col', lambda C: frange(col(C, .078, .016, .034, bas=1.86, avant=-.035, arr=.03, nu=25)[::-1], 5, -.022, 1.4)[::-1], ecaille(.026, None, 'h', .010), sym=True, epais=.008, bords='h', garde=['spine_03'])
    for i, (t_, r_) in enumerate(((1.45, .085), (1.18, .075), (.92, .065), (.66, .052), (.42, .040))):  # crête dorsale
        def crete(C, t_=t_, r_=r_): o = C.torse(t_ - .01, t_ + .01, 2, 3, off=.012, conv=2, th=(pi - .02, pi))[0, 2]; L_ = r_ * C.k; return tige(courbe(np.stack([o, o + np.array([0, .25, -.6]) * L_, o + np.array([0, -.25, -1.15]) * L_]), 6), .020 * C.k * (r_ / .085) * (1 - np.linspace(0, 1, 6) ** 1.2 * .96), 7, .6)
        p.nappe(f'crete{i}', crete, os_p, poids=rigide({'spine_03': 1} if t_ > 1.3 else {'spine_02': .7, 'spine_03': .3} if t_ > .8 else {'spine_01': 1}), ferme=True, dens=.6, uv='crete0' if i else None)
    p.nappe('pan', lambda C: pan(C, 0, .42, .34, 1.0, d=.036, pointe=.10, nv=13, evase=1.5), cuir2(lambda t: (t.runes(.030, .050, .075, .0075, c=L, lue=1., x0=t.H * .18, x1=t.H * .86, axe='y')), 'bd', .013), poids=poids_jupe, sym=True, epais=.005, bords='bd')
    p.nappe('queue', lambda C: frange(pan(C, 1.35, pi, .20, 1.0, d=.034, nu=25, nv=14, evase=2.2), 3, .16, 2.4), ecaille(.044, None, 'bg', .014, val=.85), poids=poids_jupe, sym=True, epais=.006, bords='bg', dens=.8)
    p = e.piece('epaules', 'Épaulières de dracocuir', 5); R1 = dict(r=(.150, .128, .146), c=(.012, .012, 0), chute=.028)
    p.nappe('spal', lambda C: C.dome(-44, 68, -104, 104, nv=10, nu=21, off=lambda a, b: .014 * doux(.7, 1.15, b) + .016 * cloche(a, 0, .22), **R1), ecaille(.036, lambda t: (t.trait([(t.W * .30, 0), (t.W * .36, t.H)], .006, 'gemme', L, h=0, lue=.9), t.trait([(t.W * .70, 0), (t.W * .64, t.H)], .006, 'gemme', L, h=0, lue=.9)), 'bhgd', .016), poids=EPAULE, sym=True, epais=.012)
    for i, (b, a, L_) in enumerate(((-26, 0, .110), (0, 0, .150), (26, 0, .175), (52, 0, .150), (34, 40, .10), (34, -40, .10))):
        def dent(C, b=b, a=a, L_=L_): o = surdome(C, b, a, .002, **R1); q = norme(o - C.ep - np.array([0, .0, 0])); s = np.array([.75, .35, 0.]); k = L_ * C.k; return tige(courbe(np.stack([o - q * .02, o + q * k * .45, o + (q * .62 + s * .28) * k + np.array([0, .0, -.02]), o + (q * .55 + s * .72) * k + np.array([0, .01, -.05])]), 9), (.010 + L_ * .115) * C.k * (1 - np.linspace(0, 1, 9) ** 1.25 * .97), 8, .7)
        p.nappe(f'dent{i}', dent, os_p, poids=EPAULE, sym=True, ferme=True, dens=.6, uv='dent2' if i != 2 else None)
    lames(p, ecaille(.028, None, 'bgd', .011), ((.02, .30, .038), (.20, .47, .030), (.38, .60, .024)), ouv=1.8, evase=.014, dent=.025)
    p = e.piece('tete', 'Crâne de dragon', 5, ['cheveux', 'oreilles'])
    def crane(C):  # museau en visière au-dessus du visage
        P = C.tete(8, 89, 16, 23, conv=4, lisse=2, off=lambda q, h: .026 + .006 * cloche(q, .55, .25) * cloche(h, .45, .3)); m = cloche(np.linspace(0, pi, 23), 0, .62)[None] * doux(.75, .0, np.linspace(0, 1, 16)[:, None]) ** 1.3; P[..., 2] += .085 * m * C.k; P[..., 1] -= .028 * m ** 2 * C.k; return P
    def crane_p(t):
        ecaille(.032, None, 'b', .013)(t); s = t.H; t.haut += .008 * cloche(t.x, .0, .014) + .010 * cloche(t.ligne([(.03, s * .28), (.085, s * .34)]), 0, .012); o = t.forme([(.040, s * .20), (.078, s * .25), (.070, s * .165), (.045, s * .15)]); t.trait(np.abs(o), .009, *OS_, h=.004); t.pose(t.px(o), 'gemme', L, 1.3, lue=1.); t.pose(t.px(np.hypot(t.x - .016, t.y - s * .07), .006), 'cuir', '#100a08')
    p.nappe('crane', crane, crane_p, sym=True, poids=TETE, epais=.010, bords='b')
    p.nappe('joue', lambda C: C.tete(-62, 20, 13, 13, conv=3, off=lambda q, h: .018 + .012 * doux(rad(-38), rad(-62), h), ouvre=lambda ph: .92 + 0 * ph), ecaille(.028, None, 'g', .011), sym=True, poids=TETE, epais=.007, bords='g')
    for i in range(5):
        def croc(C, i=i): q = .10 + i * .17; P = crane(C)[0]; a = np.linspace(0, pi, 23); o = np.array([np.interp(q, a, P[:, k]) for k in range(3)]) - [0, 0, .008]; L_ = (.050 - i * .006) * C.k; return tige(np.stack([o + [0, .006, 0], o + np.array([0, -.5, .06]) * L_, o + np.array([-.05, -1, -.10]) * L_]), np.array([.0085, .006, .0008]) * C.k, 6)
        p.nappe(f'croc{i}', croc, lambda t: t.fond('os', '#efe4c8'), poids=TETE, sym=True, ferme=True, dens=.5, uv='croc0' if i else None)
    for i, (pts, r) in enumerate((([(.070, .100, -.02), (.120, .155, -.09), (.150, .180, -.19), (.130, .240, -.29)], .030), ([(.100, .045, -.03), (.155, .070, -.10), (.185, .075, -.18), (.180, .110, -.25)], .022), ([(.100, -.02, -.02), (.145, -.03, -.08), (.165, -.035, -.14)], .016))): p.nappe(f'corne{i}', lambda C, pts=pts, r=r: tige(courbe(C.ct + np.array(pts) * C.k, 13), r * C.k * (1 - np.linspace(0, 1, 13) ** 1.4 * .96), 9), os_p, poids=TETE, sym=True, ferme=True, dens=.7, uv='corne0' if i else None)
    p = e.piece('mains', 'Griffes de dracocuir', 5, ['mains']); gant(p, lambda t: (t.fond('cuir', 't2'), t.ecailles(doux(t.W * .5, t.W * .46, t.x), .022, 't1', h=.003), t.pose(doux(t.W * .86, t.W * .88, t.x), *OS_), [t.trait([(t.W * k, 0), (t.W * k, t.H)], .004, h=-.0016) for k in (.55, .66, .77)]))
    p.nappe('revers', lambda C: frange(C.bras(1.58, 2.02, 6, 25, off=lambda q, a: .015 + .034 * doux(2, 1.58, a))[::-1], 6, 0)[::-1] + np.array([-1, 0, 0]) * (.028 * np.abs(np.mod(np.linspace(0, 6, 25), 1) - .5) * 2)[None, :, None] * np.linspace(0, 1, 6)[:, None, None] ** 2, ecaille(.026, None, 'h', .010), sym=True, ferme=True, epais=.007, bords='h', garde=['lowerarm_l'])
    p = e.piece('poignets', 'Brassards de dracocuir', 5); p.nappe('brassard', lambda C: C.bras(1.1, 1.92, 9, 16, off=lambda q, a: .015 + .010 * cloche(a, 1.22, .2)), ecaille(.028, lambda t: t.runes(t.W / 2, .030, .042, .005, c=L, lue=1., axe='y'), 'bh', .012), sym=True, ferme=True, epais=.006, bords='bh', garde=['lowerarm_l'])
    for i, a in enumerate((1.18, 1.40, 1.62)):
        def lame(C, a=a, i=i): o = C.bras(a - .01, a + .01, 2, 5, off=-.004, th=(1.5 * pi - .2, 1.5 * pi + .2))[0, 2]; L_ = (.12, .10, .08)[i] * C.k; return tige(courbe(np.stack([o, o + np.array([-.25, .0, -.5]) * L_, o + np.array([-.85, .05, -.80]) * L_]), 7), (.018 - i * .002) * C.k * (1 - np.linspace(0, 1, 7) ** 1.3 * .97), 7, .45)
        p.nappe(f'lame{i}', lame, os_p, sym=True, ferme=True, poids=rigide({'lowerarm_l': 1}), dens=.6, uv='lame0' if i else None)
    p = e.piece('ceinture', 'Ceinturon de dracocuir', 5); p.nappe('sangle', lambda C: anneau(C, .22, .064, .040), cuir2(lambda t: t.ecailles(t.px(np.abs(t.y - t.H / 2), .016), .024, 't1', h=.003), l=.009), sym=True, epais=.007, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('oeil', lambda C: disque(C.torse(.20, .23, 2, 40, off=.056, conv=2)[0][0], (0, 0, 1), .046 * C.k, .020, k=25, dents=.10), lambda t: (gemme_p('#5fd02a', .9, 'os', '#cbb78e')(t), t.pose(doux(.06, .035, np.abs(t.u - .5 * (t.u > .25) * (t.u < .75) - 1. * (t.u >= .75))) * doux(.45, .5, t.v), 'gemme', '#0c1408', lue=0)), ferme=True, poids=rigide({'pelvis': .5, 'spine_01': .5}), ptaille=(.22, .07)); sacoche(p, -1.3, '#3a2a24', metal='#9a6a34'); 
    p = e.piece('jambes', 'Cuissards de dracocuir', 5, ['bassin', 'jambes', 'mollets']); chausse(p, cuir2(cotes='h'), .011, dens=.65); p.nappe('cuissard', lambda C: C.jambe(.10, .90, 10, 14, off=lambda q, l: .020 + .010 * cloche(q, pi * .62, .5), th=(pi * .5 - 1.2, pi * .5 + 2.0)), ecaille(.036, None, 'bhgd', .012), sym=True, epais=.007, garde=['thigh_l'])
    for i, (y0, y1, d) in enumerate(((.76, .98, .044), (.66, .84, .054))): p.nappe(f'tassette{i}', lambda C, y0=y0, y1=y1, d=d: frange(pan(C, .52, 1.55, y0, y1, d=d, nv=7, nu=17), 2, .06, 1.6), ecaille(.030, None, 'bgd', .011), poids=poids_jupe, sym=True, epais=.008, bords='bgd')
    p = e.piece('pieds', 'Serres de dracocuir', 5, ['pieds']); botte(p, ecaille(.030, None, 'h', .012), semelle_p('#1c1410'), l0=1.08, off=.015, evase=.016)
    p.nappe('greve', lambda C: C.jambe(.86, 1.86, 13, 10, off=lambda q, l: .024 + .012 * cloche(q, pi / 2, .4) + .030 * cloche(l, .99, .09) * cloche(q, pi / 2, .6), th=(pi / 2 - 1.0, pi / 2 + 1.1)), cuir2(lambda t: (t.runes(t.W * .48, .034, .050, .006, c=L, lue=1., axe='y', x0=t.H * .1, x1=t.H * .7)), 'bhgd', .010), sym=True, epais=.007, garde=['calf_l'])
    for i, x in enumerate((-.032, 0, .032)):
        def griffe(C, x=x): o = pied(C, .012)[1, 6]; o = np.array([(.093 if C.f else .095) + x, .030, o[2] - .012]); return tige(courbe(o + np.array([(0, 0, 0), (x * .3, .022, .034), (x * .5, -.012, .064)]) * C.k, 7), .0135 * C.k * (1 - np.linspace(0, 1, 7) ** 1.3 * .96), 7)
        p.nappe(f'griffe{i}', griffe, os_p, sym=True, ferme=True, poids=rigide({'ball_l': 1}), dens=.6, uv='griffe0' if i else None)
    return e
