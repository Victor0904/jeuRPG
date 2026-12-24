# Les trois tenues de plaques.
from formes import *
from forge import _flou

# ═════════════ PLAQUES B : le croisé d'Ambrelune. Grandes épaulières à haute-pièce, filets d'or, heaume clos à cimier, tabard.
@tenue
def plaques_b():
    e = Ens('plaques_b', ['#98a6ba', '#1f468a']); OR = ('or', '#c98f2c')
    def acier(orn=None, l=.017, cotes='bhgd', val=1., rivets=True):
        def f(t):
            t.fond('acier', 't1', val); t.haut += t.bruit(.07) * .0003; t.bordure(l, *OR, h=.0032, cotes=cotes, liseré=1)
            if orn: orn(t)
            if rivets: [t.rang(**{k: (l * 2.1 if c in 'bg' else (t.H if c == 'h' else t.W) - l * 2.1)}, pas=.045, r=.0042) for c in cotes if c in 'bh' for k in ['y']]
        return f
    def croix(t, x, y, s, l=.012):
        """croix fleuronnée, moitié gauche"""
        for p in ([(x, y - s), (x, y + s * .8)], [(x, y + s * .15), (x + s * .62, y + s * .15)]): t.trait(p, l, *OR, h=.004)
        for q in ((x, y + s * .8), (x + s * .62, y + s * .15)): t.gemme(q[0], q[1], l * .75, '#3f7fd6', lue=0)
        t.gemme(x, y + s * .15, l * 1.1, '#2f7ff0', lue=.55)
    def plastron(t):
        acier(None, .020, 'hbd', rivets=False)(t); q = t.x; t.haut += .010 * cloche(q, 0, .022); s = t.H
        t.trait([(0, s * .30), (.055, s * .36), (.10, s * .52), (.105, s * .72), (.075, s * .9)], .011, *OR, h=.0026); t.trait([(0, s * .24), (.075, s * .30), (.125, s * .5)], .004, h=-.002); t.trait([(.14, s * .15), (.16, s * .45), (.15, s * .8)], .004, h=-.002)
        croix(t, 0, s * .60, .082, .020); t.rinceau(.066, s * .47, .020, l=.007, ang=2, sens=-1); t.rinceau(.06, s * .84, .018, l=.007, ang=-1)
        t.trait([(t.W, s * .1), (t.W, s * .9)], .02, *OR, h=.003); [t.trait([(t.W - .02, s * y), (t.W - .13, s * (y + .06))], .004, h=-.002) for y in (.25, .4, .55, .7)]; t.rang(x=None, y=s * .06, pas=.05, r=.0045)
    p = e.piece('torse', 'Cuirasse du croisé', 4, ['torse', 'bras'])
    tunique(p, tissu_p('t2', .55, matelas=.035), 0, 1.98, .010); manche(p, mailles_p('#9aa3ae', 1., bord=OR, l=.01), a1=1.12, off=.011, epais=.004)
    p.nappe('plastron', lambda C: C.torse(.30, 1.80, 18, 24, conv=3, lisse=2, xm=C.xm + .014, off=lambda q, t: .021 + .016 * cloche(q, 0, .3) * cloche(t, 1.05, .6) + .014 * doux(.45, .3, t) + .006 * doux(1.6, 1.8, t)), plastron, sym=True, epais=.009, bords='bh', garde=BUSTE)
    for i, (a, b, o) in enumerate(((.02, .20, .034), (.13, .33, .027))): p.nappe(f'faude{i}', lambda C, a=a, b=b, o=o: C.torse(a, b, 4, 22, conv=2, off=lambda q, t: o + .016 * doux(b, a, t)), acier(l=.009, cotes='b'), sym=True, epais=.006, bords='b', garde=['pelvis', 'spine_01'])
    def tabard(t):
        t.fond('tissu', 't2'); t.trame(); t.plis(f=.14); t.bordure(.020, *OR, h=.0016, cotes='bd', liseré=1); s = t.H; t.sale = .35; croix(t, 0, s * .44, .075, .019)
    p.nappe('tabard', lambda C: pan(C, 0, .52, .40, 1.0, d=.032, pointe=.07, nv=12, evase=1.0), tabard, poids=poids_jupe, sym=True, epais=.004, bords='bd')
    p.nappe('dos', lambda C: pan(C, pi - .62, pi, .42, 1.0, d=.030, nv=12, evase=1.2), lambda t: tissu_p('t2', bord=OR, cotes='bg', l=.016)(t), poids=poids_jupe, sym=True, epais=.004, bords='bg')
    p.nappe('gorgerin', lambda C: col(C, .060, .014, .010, avant=.010, arr=.025, bas=1.90), acier(l=.016, cotes='h', rivets=False), sym=True, epais=.008, bords='h', garde=['spine_03', 'neck_01'])

    p = e.piece('epaules', 'Spallières du croisé', 4)
    R1 = dict(r=(.155, .135, .150), c=(.012, .012, .0), chute=.03)
    def spal(t):
        acier(None, .023, 'bhgd', rivets=False)(t); s, w = t.H, t.W; t.haut += .008 * cloche(t.x, w / 2, .05)
        for m in (-1, 1): t.trait([(w / 2, s * .16), (w / 2 + m * .06, s * .34), (w / 2 + m * .085, s * .62), (w / 2 + m * .04, s * .84)], .012, *OR, h=.003); t.rinceau(w / 2 + m * .045, s * .40, .022, l=.008, sens=m, ang=pi / 2); t.rinceau(w / 2 + m * .135, s * .5, .026, l=.008, sens=-m, ang=0)
        t.gemme(w / 2, s * .55, .024, '#2f7ff0', lue=.6)
    p.nappe('spal', lambda C: C.dome(-52, 62, -112, 112, nv=11, nu=22, off=lambda a, b: .012 * doux(.75, 1.08, b) + .006 * np.cos(a * 2), **R1), spal, poids=EPAULE, sym=True, epais=.013)
    lames(p, acier(l=.014, cotes='bgd', rivets=False))
    def garde(C):  # haute-pièce : garde dressée contre le cou
        a = rad(np.linspace(-78, 78, 15)); b = np.stack([surdome(C, -40, np.degrees(x), .0, **R1) for x in a]); d = norme(np.stack([-.55 + 0 * a, .9 + 0 * a, -np.sin(a) * .35], -1)); h = (.03 + .062 * np.cos(a) ** 1.2) * C.k; v = np.linspace(0, 1, 5)[:, None]; return b[None] + d[None] * (h[None] * v)[..., None] + np.array([.012, 0, 0]) * (np.sin(v * pi / 2))[..., None] * -1
    p.nappe('garde', garde, acier(lambda t: t.gemme(t.W / 2, t.H * .55, .010, '#2f7ff0', lue=.5), l=.010, cotes='hgd', rivets=False), poids=EPAULE, sym=True, epais=.010)

    p = e.piece('tete', 'Grand heaume à cimier', 4, ['cheveux', 'barbe', 'oreilles'])
    ouv = lambda ph: 0 * ph
    def heaume(t):
        t.fond('acier', 't1'); s = t.H; t.haut += .004 * cloche(t.x, 0, .01); t.bordure(.012, *OR, h=.003, cotes='b', liseré=1); fy = s * .475
        t.trait([(0, fy + .026), (.075, fy + .020), (.12, fy + .012)], .010, *OR, h=.003); t.trait([(0, fy - .02), (.075, fy - .015), (.12, fy - .008)], .008, *OR, h=.003); t.trait([(0, s * .02), (0, s * .97)], .018, *OR, h=.005)
        f = t.forme([(.012, fy + .012), (.072, fy + .008), (.078, fy - .003), (.012, fy - .007)]); t.pose(t.px(f), 'fer', '#050506'); t.creuse(t.px(f, .001), .004)
        for i in range(4):
            for j in range(3): d = np.hypot((t.x - .028 - j * .017), t.y - s * .30 + i * .017 - j * .004); t.pose(t.px(d, .0036), 'fer', '#08080a'); t.creuse(t.px(d, .0045), .002)
        t.trait([(.118, s * .05), (.118, s * .9)], .008, *OR, h=.0026); t.rivets([(.10, fy + .034), (.05, fy + .038), (.10, fy - .03)], .0045); t.rinceau(.165, s * .36, .024, sens=-1, ang=pi); t.rinceau(.165, s * .60, .02, ang=pi)
    p.nappe('heaume', lambda C: C.tete(-58, 89, 20, 24, conv=4, lisse=2, off=lambda q, h: .020 + .016 * cloche(q, 0, .5) * cloche(h, -.25, .55) + .010 * cloche(q, 0, .16) + .012 * doux(rad(-40), rad(-58), h)), heaume, sym=True, poids=TETE, epais=.008, bords='b')
    p.nappe('fond', lambda C: C.tete(-50, 40, 6, 12, conv=2, off=.010, th=(0, 1.0)), lambda t: t.fond('fer', '#040405'), sym=True, poids=TETE, dens=.25)
    p.nappe('baviere', lambda C: C.tete(-78, -46, 6, 20, conv=3, lisse=2, off=lambda q, h: .026 + .012 * doux(rad(-52), rad(-78), h)), mailles_p('#9aa3ae'), sym=True, poids=rigide({'Head': .5, 'neck_01': .5}))
    def cimier(C):  # crête de plumes : deux faces d'un éventail
        a = rad(np.linspace(62, -100, 22)); c = C.ct + [0, .015, -.01]; r = .122 * C.k + .012; i = np.stack([0 * a, np.sin(a + pi / 2 - .0) * 0 + np.cos(a - .0), np.sin(a)], -1); i = np.stack([0 * a, np.cos(a), np.sin(a)], -1); L = (.05 + .075 * np.sin(np.clip((np.linspace(0, 1, 22)) * 1.15, 0, 1) * pi) ** .7) * C.k; t = np.linspace(0, 1, 5)[:, None]; P = c + i[None] * (r + L[None] * t)[..., None]; P[..., 0] = .013 * (1 - t * .7); P[..., 2] -= t * .03 * C.k; return P
    def plumes(t):
        t.fond('fourrure', 't2'); k = np.mod(t.x + t.y * .18, .016) / .016; t.haut += .003 * np.sin(k * pi); t.coul *= (.6 + .7 * np.sin(k * pi) * (.6 + .6 * t.v))[..., None]; t.pose(doux(.08, .0, t.v), *OR); t.haut += .003 * doux(.1, 0, t.v)
    p.nappe('cimier', cimier, plumes, poids=TETE, sym=True, dens=.9)
    p.nappe('arete', lambda C: tige(np.stack([[0, C.ct[1] + .015 + np.cos(a) * (.13 * C.k + .008), C.ct[2] - .01 + np.sin(a) * (.13 * C.k + .008)] for a in rad(np.linspace(78, -96, 16))]), .009, 6), lambda t: t.fond(*OR), poids=TETE, ferme=True, dens=.4)

    p = e.piece('mains', 'Gantelets du croisé', 4, ['mains']); gant(p, gant_p('#33241b', ('acier', 't1')))
    p.nappe('revers', lambda C: C.bras(1.62, 2.02, 6, 16, off=lambda q, a: .016 + .03 * doux(2, 1.62, a) + .006 * np.cos(q + pi)), acier(l=.011, cotes='bh'), sym=True, ferme=True, epais=.007, bords='h', garde=['lowerarm_l'])
    p.nappe('dosmain', lambda C: C.bras(2.0, 2.42, 5, 9, off=lambda q, a: .012 + .006 * cloche(q, pi, .5), th=(pi - 1.0, pi + 1.0)), acier(lambda t: t.gemme(t.W / 2, t.H * .5, .009, '#2f7ff0', lue=.5), l=.007, rivets=False), sym=True, epais=.005, poids=MAIN)
    p = e.piece('poignets', 'Canons du croisé', 4)
    def canon(t): acier(None, .010, 'bh')(t); w, s = t.W / 2, t.H; t.haut += .005 * cloche(t.x, w, .014); [t.trait([(w, s * .2), (w + m * .04, s * .45), (w, s * .8)], .005, *OR) for m in (-1, 1)]
    p.nappe('canon', lambda C: C.bras(1.1, 1.9, 8, 16, off=lambda q, a: .017 + .010 * cloche(a, 1.2, .18) + .006 * cloche(q, pi, .4)), canon, sym=True, ferme=True, epais=.006, bords='bh', garde=['lowerarm_l'])
    p.nappe('cubitiere', lambda C: C.bras(.78, 1.24, 7, 11, off=lambda q, a: .016 + .038 * cloche(a, 1.0, .13) * cloche(q, 1.5 * pi, .8), th=(1.5 * pi - 1.5, 1.5 * pi + 1.5)), acier(lambda t: t.gemme(t.W / 2, t.H / 2, .010, '#2f7ff0', lue=.5), l=.009, rivets=False), sym=True, epais=.006, poids=rigide({'lowerarm_l': .5, 'upperarm_l': .5}))

    p = e.piece('ceinture', 'Ceinturon du croisé', 4)
    def sangle(t): t.fond('cuir', '#4a2f1d'); t.bordure(.007, *OR, h=.002, cotes='bh'); t.rang(y=t.H / 2, pas=.05, r=.006, mat='or', c='#d9a441')
    p.nappe('sangle', lambda C: anneau(C, .22, .058, .043), sangle, sym=True, epais=.006, bords='bh', garde=['pelvis', 'spine_01'])
    def fermail(t): t.fond(*OR); t.haut += .003 * doux(.0, .01, t.bord('bhd')); s = t.H; t.gemme(0, s / 2, .020, '#2f7ff0', lue=.7); t.trait([(.03, s * .2), (.05, s * .5), (.03, s * .8)], .004, h=-.002)
    p.nappe('fermail', lambda C: boucle(C, .22, .046, .062, .088, bombe=.016), fermail, sym=True, epais=.008, bords='bhd', poids=rigide({'pelvis': .5, 'spine_01': .5}))

    p = e.piece('jambes', 'Cuissards du croisé', 4, ['bassin', 'jambes', 'mollets']); chausse(p, mailles_p('#8f98a4'), .010, dpeint=tissu_p('t2', .5))
    p.nappe('cuissard', lambda C: C.jambe(.12, .86, 9, 14, off=lambda q, l: .022 + .012 * cloche(q, pi * .62, .5) + .006 * doux(.7, .86, l), th=(pi * .5 - 1.35, pi * .5 + 2.0)), acier(lambda t: (t.trait([(t.W * .42, t.H * .1), (t.W * .5, t.H * .5), (t.W * .42, t.H * .92)], .005, *OR), t.rinceau(t.W * .66, t.H * .55, .022, ang=pi)), l=.011), sym=True, epais=.007, garde=['thigh_l'])
    p.nappe('tassette', lambda C: pan(C, .50, 1.75, .70, .965, d=.040, nv=8, nu=10, evase=1.1, pointe=.05), acier(lambda t: (t.trait([(t.W * .1, t.H * .5), (t.W * .9, t.H * .5)], .004, h=-.003), t.rinceau(t.W / 2, t.H * .28, .02), t.rinceau(t.W / 2, t.H * .72, .02, sens=-1)), l=.012), poids=poids_jupe, sym=True, epais=.008, bords='bgd')
    p = e.piece('pieds', 'Solerets du croisé', 4, ['pieds'])
    def soleret(t): t.fond('acier', 't1'); pas = .03; k = np.mod(t.y, pas) / pas; t.haut += .0035 * k; t.coul *= (1 - .5 * doux(.2, 0, k))[..., None]; t.pose(doux(.86, .95, k), *OR); t.sale = .3
    def greve(t): acier(None, .012, 'h')(t); w, s = t.W * .25, t.H; t.haut += .008 * cloche(t.x, w, .014); t.trait([(w, s * .1), (w, s * .8)], .006, *OR); [t.trait([(w, s * .35), (w + m * .05, s * .55), (w, s * .8)], .005, *OR) for m in (-1, 1)]; t.pose(t.px(np.abs(t.x - t.W * .75), .012), 'cuir', '#3a2618'); t.sale = .25
    p.nappe('tige', lambda C: C.jambe(1.08, 2.02, 13, 18, off=lambda q, l: .017 + .012 * cloche(q, pi / 2, .5) * cloche(l, 1.3, .3) + .008 * doux(1.18, 1.08, l) + .006 * doux(1.85, 2, l)), greve, sym=True, ferme=True, garde=['calf_l', 'foot_l'], epais=.007, bords='h')
    p.nappe('pied', lambda C: pied(C, .015, bout=.7), soleret, sym=True, garde=PIED); p.nappe('semelle', lambda C: semelle(C, .018), semelle_p(), sym=True, garde=PIED, dens=.5)
    p.nappe('genou', lambda C: C.jambe(.80, 1.24, 8, 13, off=lambda q, l: .026 + .044 * cloche(l, 1.0, .10) * cloche(q, pi / 2, .8) + .03 * cloche(l, 1.0, .16) * cloche(q, pi * .98, .35), th=(pi / 2 - 1.5, pi / 2 + 1.7)), acier(lambda t: t.gemme(t.W * .47, t.H / 2, .013, '#2f7ff0', lue=.55), l=.011, rivets=False), sym=True, epais=.008, poids=rigide({'thigh_l': .45, 'calf_l': .55}))
    return e


# ═════════════ PLAQUES A : le soldat. Chapel de fer à large bord, plastron sobre, gambison matelassé, sangles de cuir.
@tenue
def plaques_a():
    e = Ens('plaques_a', ['#8d9299', '#7d3226']); CU = ('cuir', '#4a2f1d')
    def fer(orn=None, l=.012, cotes='bh', rivets=True):
        def f(t):
            t.fond('fer', 't1'); t.haut += t.bruit(.04) * .0009; d = t.bord(cotes); t.haut += .0025 * doux(l * 1.2, l * .4, d) - .0014 * t.px(np.abs(d - l * 1.4), .0016)
            r = np.clip(t.bruit(.03) * .5 - .35, 0, 1); t.pose(r * .5, 'fer', '#5b3a26')                                   # traces de rouille
            if orn: orn(t)
            if rivets: [t.rang(y=(l * .5 if c == 'b' else t.H - l * .5), pas=.06, r=.005) for c in cotes if c in 'bh']
        return f
    p = e.piece('torse', 'Plastron de soldat', 1, ['torse', 'bras']); G = tissu_p('t2', matelas=.042)
    tunique(p, G, -.05, 1.98, .012); manche(p, G, a1=1.14, off=.014, epais=.004); p.nappe('jupon', lambda C: C.jupe(.80, 1.02, .235, None, nv=7), tissu_p('t2', matelas=.042, bord=CU), poids=poids_jupe, sym=True, epais=.006, bords='b')
    def plastron(t): fer(None, .014, 'bh', rivets=False)(t); t.haut += .006 * cloche(t.x, 0, .02); s = t.H; t.pose(t.px(np.abs(t.x - t.W * .46 - .0 * t.y), .015), *CU); t.creuse(t.px(np.abs(np.abs(t.x - t.W * .46) - .016), .0015), .002); t.rivets([(t.W * .46, s * .3), (t.W * .46, s * .7)], .008); t.trait([(.0, s * .72), (.07, s * .75), (.13, s * .82)], .004, h=-.002)
    p.nappe('plastron', lambda C: C.torse(.34, 1.62, 15, 22, conv=3, xm=C.xm + .008, off=lambda q, t: .021 + .010 * cloche(q, 0, .4) * cloche(t, 1.0, .5) + .012 * doux(.46, .34, t)), plastron, sym=True, epais=.007, bords='bh', garde=BUSTE)
    p.nappe('col', lambda C: col(C, .038, .012, .012, bas=1.92), G, sym=True, epais=.006, bords='h', garde=['spine_03', 'neck_01'])
    p = e.piece('epaules', 'Spallières de soldat', 1)
    p.nappe('spal', lambda C: C.dome(-34, 66, -98, 98, nv=8, nu=17, r=(.112, .098, .112), off=lambda a, b: .008 * doux(.8, 1.15, b)), fer(lambda t: t.rivets([(t.W / 2, t.H * .55)], .013), l=.014, cotes='bhgd'), poids=EPAULE, sym=True, epais=.008)
    lames(p, fer(l=.010, cotes='bgd', rivets=False), ((.02, .27, .030), (.20, .42, .022)), ouv=1.6)
    p = e.piece('tete', 'Chapel de fer', 1, ['cheveux', 'oreilles'])
    p.nappe('timbre', lambda C: C.tete(27, 89, 10, 18, conv=3, off=lambda q, h: .022 + .010 * cloche(q % pi, 0, .12)), fer(lambda t: t.haut.__iadd__(.006 * cloche(t.x, 0, .012)), l=.012, cotes='b'), sym=True, poids=TETE)
    def aile(C):
        a = C.tete(26, 28, 2, 22, conv=3, off=.021)[0]; c = C.ct * [1, 0, 1]; d = norme((a - c) * [1, 0, 1]); v = np.linspace(1, 0, 6)[:, None, None]; return a[None] + d[None] * .080 * C.k * v - np.array([0, 1, 0]) * (.040 * C.k * v ** 1.25)
    p.nappe('aile', aile, fer(None, l=.012, cotes='b'), sym=True, poids=TETE, epais=.006, bords='b')
    p.nappe('camail', lambda C: C.tete(-76, 26, 13, 18, conv=3, off=lambda q, h: .014 + .02 * doux(rad(-50), rad(-76), h), ouvre=lambda ph: 1.02 * np.sqrt(np.clip(1 - ((ph + .28) / .62) ** 2, 0, 1))), mailles_p('#80868d', bord=CU, cotes='bg', l=.008), sym=True, poids=rigide({'Head': .75, 'neck_01': .25}), epais=.004, bords='g')
    p = e.piece('mains', 'Gants de soldat', 1, ['mains']); gant(p, gant_p('#5a3c26')); p.nappe('revers', lambda C: C.bras(1.70, 2.02, 5, 14, off=lambda q, a: .013 + .018 * doux(2, 1.7, a)), cuir_p('#4a2f1d', bord=('fer', '#8d9299')), sym=True, ferme=True, epais=.005, bords='h', garde=['lowerarm_l'])
    p.nappe('dosmain', lambda C: C.bras(2.02, 2.38, 4, 8, off=.012, th=(pi - .9, pi + .9)), fer(l=.007, cotes='bhgd', rivets=False), sym=True, epais=.004, poids=MAIN)
    p = e.piece('poignets', 'Brassards de soldat', 1); 
    def brassard(t): fer(None, .010, 'bh')(t); [t.pose(t.px(np.abs(t.y - t.H * k), .009), *CU) for k in (.32, .7)]; t.rivets([(t.W * .5, t.H * .32), (t.W * .5, t.H * .7)], .006)
    p.nappe('canon', lambda C: C.bras(1.16, 1.84, 7, 15, off=lambda q, a: .015 + .006 * cloche(a, 1.25, .2)), brassard, sym=True, ferme=True, epais=.005, bords='bh', garde=['lowerarm_l'])
    p = e.piece('ceinture', 'Ceinture de soldat', 1)
    p.nappe('sangle', lambda C: anneau(C, .22, .05, .036), cuir_p('#4a2f1d', l=.006), sym=True, epais=.005, bords='bh', garde=['pelvis', 'spine_01'])
    p.nappe('boucle', lambda C: boucle(C, .22, .038, .036, .062, bombe=.008), lambda t: (t.fond('fer', '#9aa0a6'), t.pose(t.px(t.forme([(-.1, t.H * .28), (.022, t.H * .28), (.022, t.H * .72), (-.1, t.H * .72)])), *CU), t.trait([(0, t.H * .2), (0, t.H * .8)], .007, 'fer', '#9aa0a6', h=.003)), sym=True, epais=.005, bords='bhd', poids=rigide({'pelvis': .5, 'spine_01': .5}))
    sacoche(p, -1.15, '#5a3a24'); sacoche(p, 1.9, '#4a2f1d', nom='bourse', l=.045, h=.07)
    p = e.piece('jambes', 'Chausses de soldat', 1, ['bassin', 'jambes', 'mollets']); chausse(p, tissu_p('#4b4238', plis=.16), .012)
    p.nappe('cuissard', lambda C: C.jambe(.16, .80, 7, 10, off=lambda q, l: .020 + .008 * cloche(q, pi * .6, .5), th=(pi * .55 - 1.0, pi * .55 + 1.3)), fer(l=.011, cotes='bhgd'), sym=True, epais=.006, garde=['thigh_l'])
    p.nappe('sangle', lambda C: C.jambe(.42, .52, 3, 16, off=.016), cuir_p('#4a2f1d', coutures=False), sym=True, ferme=True, epais=.004, bords='bh', garde=['thigh_l'], dens=.6)
    p = e.piece('pieds', 'Bottes ferrées', 1, ['pieds']); botte(p, cuir_p('#4b3120', bord=CU, cotes='h', sale=.6), semelle_p(), l0=1.12, evase=.010, revers=1)
    p.nappe('greve', lambda C: C.jambe(1.10, 1.84, 9, 10, off=lambda q, l: .021 + .010 * cloche(q, pi / 2, .4), th=(pi / 2 - 1.15, pi / 2 + 1.35)), fer(lambda t: t.haut.__iadd__(.005 * cloche(t.x, t.W * .46, .012)), l=.012, cotes='bhgd'), sym=True, epais=.006, garde=['calf_l'])
    p.nappe('genou', lambda C: C.jambe(.84, 1.20, 6, 10, off=lambda q, l: .022 + .026 * cloche(l, 1.0, .13) * cloche(q, pi / 2, .7), th=(pi / 2 - 1.2, pi / 2 + 1.3)), fer(lambda t: t.rivets([(t.W / 2, t.H / 2)], .010), l=.010, cotes='bhgd', rivets=False), sym=True, epais=.006, poids=rigide({'thigh_l': .45, 'calf_l': .55}))
    return e

# ═════════════ PLAQUES C : le seigneur de braise. Fer noir fendu de lave, cornes, pointes, tissu en lambeaux.
@tenue
def plaques_c():
    e = Ens('plaques_c', ['#4a4146', '#6e1a12'], '#ff4a0a'); CUI = ('or', '#a5562a'); LAVE = '#ff7a24'
    def noir(orn=None, l=.015, cotes='bhgd', fis=.0, pas=.09):
        def f(t):
            t.fond('fer', 't1'); g, n = t.cellules(.05, .9); t.haut += .0016 * doux(0, .008, g); t.coul *= (.82 + .34 * ((n * 7919) % 97) / 97)[..., None]
            if fis: t.fissures(pas, .0023, .95, LAVE, m=doux(-.1, .5, t.bruit(.12, oct=1) + fis))
            t.bordure(l, *CUI, h=.0034, cotes=cotes, liseré=1)
            if orn: orn(t)
        return f
    P_ = lambda t: (t.fond('os', '#2a2224'), t.pose(doux(.55, 1., t.v) * .8, 'os', '#8c6a52'), t.haut.__iadd__(np.sin(t.y * 2 * pi / .02) * .0010))        # corne : anneaux, pointe claire
    p = e.piece('torse', 'Carapace de braise', 5, ['torse', 'bras'])
    tunique(p, cuir_p('#2b1e1e'), 0, 1.98, .010); manche(p, mailles_p('#6b6468', 1.), a1=1.12, off=.011)
    def plastron(t):
        noir(None, .019, 'bh', fis=.35, pas=.085)(t); s = t.H; t.haut += .012 * cloche(t.x, 0, .018); q = t.forme([(0, s * .42), (.045, s * .56), (.03, s * .70), (0, s * .66)]); t.trait(np.abs(q), .012, *CUI, h=.004); t.pose(t.px(q), 'gemme', LAVE, .9 + 1.4 * doux(-.03, 0, q) * 0, lue=1.); t.coul += (t.px(q, -.010) * .35)[..., None] * np.array([1, .75, .3])
        for k in (.18, .28, .38): t.trait([(0, s * k), (.07, s * (k + .035)), (.15, s * (k + .11))], .009, *CUI, h=.004)
        t.trait([(.05, s * .76), (.13, s * .86)], .009, *CUI, h=.004)
    p.nappe('plastron', lambda C: C.torse(.28, 1.80, 18, 24, conv=3, xm=C.xm + .018, off=lambda q, t: .023 + .024 * cloche(q, 0, .22) * cloche(t, 1.15, .5) + .018 * doux(.45, .28, t) + .010 * doux(1.6, 1.8, t)), plastron, sym=True, epais=.012, bords='bh', garde=BUSTE)
    def colp(C):  # collerette de pointes
        P = col(C, .085, .016, .055, nv=5, nu=25, bas=1.82, avant=-.04, arr=.05); q = np.linspace(0, 1, 25); d = np.abs(np.mod(q * 6, 1) - .5) * 2; P[-1, :, 1] += .030 * d * C.k; P[-2, :, 1] += .012 * d * C.k; return P
    p.nappe('col', colp, noir(None, .012, 'h', fis=.2, pas=.06), sym=True, epais=.009, bords='h', garde=['spine_03'])
    def lambeau(t): tissu_p('t2', plis=.2)(t); t.trait([(0, 0), (0, t.H)], .018, *CUI, h=.002) if 0 else None; b = doux(.35, .0, t.v); t.coul *= (1 - .75 * b)[..., None]; t.brille(b * doux(.6, 1.2, t.bruit(.02)) * .6); t.runes(t.W * .5, .040, .075, .0065, c=LAVE, lue=.9, x0=t.H * .3, x1=t.H * .85, axe='y'); t.sale = .2
    def dechire(C, a, b, y0, n, d=.034, **k):
        P = pan(C, a, b, y0, 1.0, d=d, nu=4 * n + 1, nv=11, **k); u = np.linspace(0, 1, 4 * n + 1); t = np.abs(np.mod(u * n, 1) - .5) * 2; r = .5 + .5 * np.sin(np.arange(4 * n + 1) * 2.4); P[..., 1] += ((.13 * t * (.6 + .4 * r))[None] * (1 - np.linspace(0, 1, 11)[:, None]) ** 2.2); return P
    p.nappe('devant', lambda C: dechire(C, 0, .42, .30, 2, pointe=.05), lambeau, poids=poids_jupe, sym=True); p.nappe('dos', lambda C: dechire(C, 1.75, pi, .34, 4, evase=1.8), tissu_p('t2', .9, plis=.22), poids=poids_jupe, sym=True, dens=.8)
    p.nappe('faude', lambda C: C.torse(.0, .30, 5, 22, conv=2, off=lambda q, t: .028 + .024 * doux(.3, .0, t)), noir(None, .012, 'b', fis=.1), sym=True, epais=.008, bords='b', garde=['pelvis', 'spine_01'])
    p = e.piece('epaules', 'Spallières de braise', 5); R1 = dict(r=(.172, .150, .165), c=(.012, .008, 0), chute=.03)
    p.nappe('spal', lambda C: C.dome(-46, 66, -108, 108, nv=11, nu=22, off=lambda a, b: .020 * doux(.7, 1.15, b) + .014 * cloche(np.mod(a + pi / 12, pi / 3) - pi / 6, 0, .12), **R1), noir(lambda t: [t.trait([(t.W * k, t.H * .1), (t.W * (.5 + (k - .5) * .7), t.H * .9)], .011, *CUI, h=.004) for k in (.2, .4, .6, .8)], .022, fis=.75), poids=EPAULE, sym=True, epais=.014)
    for i, (b, a, L, r) in enumerate(((8, 0, .20, .030), (22, 44, .15, .024), (22, -44, .15, .024), (52, 0, .13, .022), (50, 66, .10, .018), (50, -66, .10, .018))):
        def pique(C, b=b, a=a, L=L):
            o = surdome(C, b, a, -.014, **R1); q = norme(o - C.ep) * [1, 1, 1]; h = norme(q + [.0, .35, 0]); return corne(C, o, [(0, 0, 0), q * L * .45, q * L * .7 + h * L * .35, q * L * .72 + np.array([0, 1, 0]) * L * .75], .0, 8) if 0 else tige(courbe(np.stack([o, o + q * L * .4 * C.k, o + (q * .62 + np.array([0, .35, 0])) * L * C.k, o + (q * .70 + np.array([0, .85, 0])) * L * C.k]), 9), r_(L, C) * (1 - np.linspace(0, 1, 9) ** 1.3 * .97), 7)
        r_ = lambda L, C: (.012 + L * .09) * C.k
        p.nappe(f'pique{i}', pique, P_, poids=EPAULE, sym=True, ferme=True, dens=.7, uv='pique0' if i else None)
    lames(p, noir(None, .014, 'bgd', fis=.1), ((.0, .30, .046), (.20, .46, .037), (.37, .62, .029)), ouv=1.9, evase=.018, dent=.03, epais=.009)
    p = e.piece('tete', 'Heaume du seigneur de braise', 5, ['cheveux', 'barbe', 'oreilles'])
    def heaume(t):
        noir(None, .014, 'b', fis=.15, pas=.07)(t); s = t.H; t.haut += .006 * cloche(t.x, 0, .010); y = s * .47
        o = t.forme([(.010, y - .004), (.074, y + .024), (.080, y + .012), (.040, y - .010), (.014, y - .016)]); t.trait(np.abs(o), .009, *CUI, h=.004); t.pose(t.px(o), 'gemme', LAVE, 1.1, lue=1.); t.coul += (t.px(o, -.004) * .5)[..., None] * np.array([1, .8, .4])
        for k in range(4): t.pose(t.px(t.forme([(.010 + k * .017, s * .10), (.018 + k * .017, s * .10), (.017 + k * .018, s * .32), (.013 + k * .018, s * .33)])), 'fer', '#080505'); 
        t.trait([(0, y + .03), (.05, y + .045), (.10, y + .040), (.125, y)], .012, *CUI, h=.005); t.trait([(.098, y - .02), (.105, s * .05)], .009, *CUI, h=.003); t.trait([(0, y + .05), (0, s)], .018, *CUI, h=.006); t.trait([(.16, s * .4), (.18, s * .7), (.12, s * .9)], .009, *CUI, h=.003)
    p.nappe('heaume', lambda C: C.tete(-60, 89, 20, 24, conv=4, lisse=2, off=lambda q, h: .021 + .030 * cloche(q, 0, .42) * cloche(h, -.55, .5) + .014 * cloche(q, 0, .10) * doux(-.2, .5, h) + .018 * doux(rad(-38), rad(-60), h)), heaume, sym=True, poids=TETE, epais=.009, bords='b')
    p.nappe('corne', lambda C: tige(courbe(C.ct + np.array([(.085, .070, .02), (.165, .100, .015), (.225, .175, .03), (.215, .275, .07), (.165, .345, .115)]) * C.k, 16), np.concatenate([[.036], .036 * (1 - np.linspace(0, 1, 15) ** 1.5 * .96)]) * C.k, 10), P_, poids=TETE, sym=True, ferme=True, dens=.8)
    p.nappe('bague', lambda C: tige(C.ct + np.array([(.078, .066, .02), (.100, .076, .019), (.122, .084, .018)]) * C.k, np.array([.046, .049, .043]) * C.k, 10), lambda t: (t.fond(*CUI), t.trait([(0, t.H / 2), (t.W, t.H / 2)], .006, h=.003)), poids=TETE, sym=True, ferme=True, dens=.7)
    for i, (h, L) in enumerate(((58, .10), (92, .12), (126, .10), (158, .075))):
        def crete(C, h=h, L=L): a = rad(h); d = np.array([0, np.sin(a), np.cos(a)]); o = C.ct + d * (.128 * C.k + .010); q = np.array([0, np.sin(a - .0), np.cos(a) - .35]); q = q / np.linalg.norm(q); return tige(courbe(np.stack([o - d * .02, o + d * L * .4 * C.k, o + (d * .5 + q * .6) * L * C.k]), 7), .017 * C.k * (1 - np.linspace(0, 1, 7) ** 1.2 * .96), 6, .55)
        p.nappe(f'crete{i}', crete, P_, poids=TETE, ferme=True, dens=.6, uv='crete0' if i else None)
    p.nappe('baviere', lambda C: C.tete(-78, -46, 6, 20, conv=3, lisse=2, off=lambda q, h: .024 + .012 * doux(rad(-52), rad(-78), h)), mailles_p('#6b6468'), sym=True, poids=rigide({'Head': .5, 'neck_01': .5}))
    p = e.piece('mains', 'Griffes de braise', 5, ['mains']); gant(p, gant_p('#201718', ('fer', 't1')))
    p.nappe('revers', lambda C: C.bras(1.55, 2.02, 6, 17, off=lambda q, a: .016 + .044 * doux(2, 1.55, a) * (.75 + .25 * np.cos(q - pi)) + .010 * doux(1.7, 1.55, a) * np.cos(q * 6)), noir(None, .013, 'bh', fis=.4, pas=.06), sym=True, ferme=True, epais=.008, bords='h', garde=['lowerarm_l'])
    p.nappe('dosmain', lambda C: C.bras(2.0, 2.44, 5, 9, off=lambda q, a: .012 + .010 * cloche(q, pi, .45), th=(pi - 1.0, pi + 1.0)), noir(lambda t: t.pose(t.px(np.hypot(t.x - t.W / 2, t.y - t.H / 2), .009), 'gemme', LAVE, 1.2, lue=1), .008), sym=True, epais=.006, poids=MAIN)
    p = e.piece('poignets', 'Canons de braise', 5)
    p.nappe('canon', lambda C: C.bras(1.1, 1.9, 8, 16, off=lambda q, a: .018 + .014 * cloche(a, 1.2, .16)), noir(None, .012, 'bh', fis=.5, pas=.07), sym=True, ferme=True, epais=.007, bords='bh', garde=['lowerarm_l'])
    for i, a in enumerate((1.16, 1.42, 1.66)):
        def ergot(C, a=a, i=i): o = C.bras(a - .01, a + .01, 2, 5, off=-.004, th=(1.5 * pi - .2, 1.5 * pi + .2))[0, 2]; L = (.13, .10, .075)[i] * C.k; return tige(courbe(np.stack([o, o + np.array([-.15, .0, -.5]) * L, o + np.array([-.62, .06, -.95]) * L]), 7), (.020 - i * .003) * C.k * (1 - np.linspace(0, 1, 7) ** 1.3 * .97), 7, .8)
        p.nappe(f'ergot{i}', ergot, P_, sym=True, ferme=True, poids=rigide({'lowerarm_l': 1}), dens=.7, uv='ergot0' if i else None)
    p = e.piece('ceinture', 'Ceinturon de braise', 5)
    p.nappe('sangle', lambda C: anneau(C, .22, .066, .046), lambda t: (cuir_p('#231717', bord=CUI, l=.009, coutures=False)(t), t.rang(y=t.H / 2, pas=.045, r=.008, mat='or', c='#a5562a')), sym=True, epais=.007, bords='bh', garde=['pelvis', 'spine_01'])
    def crane(t): t.fond(*CUI); s = t.H; t.haut += .004 * doux(0, .012, t.bord('bhd')); o = t.forme([(.008, s * .52), (.030, s * .62), (.034, s * .50), (.018, s * .42)]); t.pose(t.px(o), 'gemme', LAVE, 1.2, lue=1.); t.creuse(t.px(o, .002), .003); [t.trait([(x, s * .10), (x, s * .28)], .003, h=-.002) for x in (.006, .016, .026)]; t.trait([(0, s * .3), (.006, s * .4)], .006, h=-.003)
    p.nappe('crane', lambda C: boucle(C, .22, .050, .066, .105, bombe=.026), crane, sym=True, epais=.009, bords='bhd', poids=rigide({'pelvis': .5, 'spine_01': .5}))
    p = e.piece('jambes', 'Cuissards de braise', 5, ['bassin', 'jambes', 'mollets']); chausse(p, mailles_p('#6b6468'), .010, dpeint=cuir_p('#2b1e1e'))
    p.nappe('cuissard', lambda C: C.jambe(.12, .86, 9, 14, off=lambda q, l: .023 + .014 * cloche(q, pi * .62, .5), th=(pi * .5 - 1.35, pi * .5 + 2.0)), noir(None, .014, fis=-.1), sym=True, epais=.008, garde=['thigh_l'])
    for i, (y0, y1, d) in enumerate(((.74, .97, .046), (.64, .82, .056))):
        def tass(C, y0=y0, y1=y1, d=d): P = pan(C, .46, 1.95, y0, y1, d=d, nv=6, nu=17, evase=1.0); t = np.abs(np.mod(np.linspace(0, 1, 17) * 4, 1) - .5) * 2; P[..., 1] += (.045 * t)[None] * (1 - np.linspace(0, 1, 6)[:, None]) ** 1.5; return P
        p.nappe(f'tassette{i}', tass, noir(None, .013, 'bgd', fis=.25), poids=poids_jupe, sym=True, epais=.009, bords='bgd')
    p = e.piece('pieds', 'Solerets de braise', 5, ['pieds'])
    p.nappe('tige', lambda C: C.jambe(1.05, 2.02, 13, 18, off=lambda q, l: .019 + .016 * cloche(q, pi / 2, .4) * cloche(l, 1.3, .35) + .014 * doux(1.2, 1.05, l)), noir(lambda t: t.trait([(t.W * .25, t.H * .05), (t.W * .25, t.H * .95)], .012, *CUI, h=.005), .014, 'h', fis=.3), sym=True, ferme=True, garde=['calf_l', 'foot_l'], epais=.008, bords='h')
    def soleret(t): t.fond('fer', 't1'); pas = .034; k = np.mod(t.y, pas) / pas; t.haut += .005 * k; t.coul *= (1 - .55 * doux(.2, 0, k))[..., None]; t.pose(doux(.84, .93, k), *CUI); t.sale = .2
    p.nappe('pied', lambda C: pied(C, .017, bout=1.0, pointe=.01), soleret, sym=True, garde=PIED); p.nappe('semelle', lambda C: semelle(C, .019), semelle_p('#120d0d'), sym=True, garde=PIED, dens=.5)
    p.nappe('genou', lambda C: C.jambe(.80, 1.24, 8, 13, off=lambda q, l: .026 + .036 * cloche(l, 1.0, .12) * cloche(q, pi / 2, .7), th=(pi / 2 - 1.5, pi / 2 + 1.7)), noir(None, .012), sym=True, epais=.008, poids=rigide({'thigh_l': .45, 'calf_l': .55}))
    def eperon(C): o = C.jambe(.98, 1.02, 2, 5, off=.040, th=(pi / 2 - .1, pi / 2 + .1))[0, 2]; L = .13 * C.k; return tige(courbe(np.stack([o, o + np.array([.05, .1, .5]) * L, o + np.array([.05, .75, .8]) * L]), 8), .024 * C.k * (1 - np.linspace(0, 1, 8) ** 1.3 * .97), 8)
    p.nappe('eperon', eperon, P_, sym=True, ferme=True, poids=rigide({'thigh_l': .45, 'calf_l': .55}), dens=.7)
    return e
