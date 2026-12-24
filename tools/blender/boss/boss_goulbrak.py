# Goulbrak, Ventre-des-Galeries : colosse de vase bossu et bancal, énorme bras droit cerclé de chaîne, crâne de géant sur l'épaule gauche,
# côtes plantées dans le ventre, vertèbres en crête, épaves de mineurs avalées, gueule garnie d'os.
from boss_lib import *
from humanoides_os import crane
HAUTEUR, TAILLE, LUEUR, VXO, FOULEE = 4.0, 1.86, 2.0, .009, None
def squelette():
    _, q = charge(HOMME[0], HOMME[1]); q = q.copie(); os_longs(.03, 1.5, spine_02=1.05, spine_03=1.20, thigh=1.75, calf=.72, foot=.74)(q); q.etire('upperarm_r', 2.0).etire('lowerarm_r', 1.42).etire('hand_r', 1.55).etire('upperarm_l', 1.75).etire('lowerarm_l', .98).etire('hand_l', 1.05)
    for d in ('index', 'middle', 'ring', 'pinky', 'thumb'): [q.etire(f'{d}_0{k}_r', 1.35) for k in (1, 2, 3)]; q.etire(f'{d}_04_leaf_r', 1.4)
    q.decale('neck_01', [0, -.10, .10]); q.decale('Head', [0, -.115, .10]); return q
def construit():
    J = sq = squelette(); Pc = []; add = lambda n, o, t, w, v=.0065, **k: Pc.append(Piece(n, o, t, v, poids=w, **k)); H_, N, py = J['Head'], J['neck_01'], J['pelvis'][1]; rg = np.random.default_rng(14); ye = J['upperarm_r'][1]
    U, A, D, u, a, d = (J[n] for n in ('upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l')); v = lambda f: M(f, VAS); hd = H_ + [0, .055, .045]
    o = [('+', v(ell((-.02, 1.24, -.01), (.33, .27, .25)))), ('+', v(ell((0, py + .10, .055), (.29, .24, .25))), .08), ('+', v(ell((-.09, 1.50, -.17), (.29, .20, .21))), .08), ('+', v(ell((.20, 1.42, -.08), (.19, .15, .18))), .07), ('+', v(ell(hd, (.170, .135, .170))), .07), ('+', v(ell(hd + [0, .055, .070], (.145, .045, .085))), .03), ('+', v(ell(hd + [.01, -.110, .060], (.150, .070, .135))), .03)]
    o += [('+', v(tube([(-.18, ye + .01, -.05), U, L2(U, A, .5), A, L2(A, D, .5), D + [.02, 0, 0]], [.19, .195, .155, .160, .185, .165], k=.03)), .06), ('+', v(tube([(.18, ye, -.05), u, L2(u, a, .5), a, L2(a, d, .5), d], [.14, .130, .100, .095, .105, .070], k=.02)), .06)]
    for s, x in (('l', 1), ('r', -1)): T_, K_, F_, B = J['thigh_' + s], J['calf_' + s], J['foot_' + s], J['ball_' + s]; o += [('+', v(tube([T_ + [0, .05, 0], K_, F_ + [0, .02, 0]], [.170, .150, .165], k=.03)), .07), ('+', v(ell(L2(F_, B, .5) + [x * .015, -.015, .01], (.165, .075, .205))), .05)] + [('+', v(ell(B + [x * .015 + (i - 1) * .085, -.005, .105 - .02 * abs(i - 1)], (.050, .048, .070))), .02) for i in range(3)]
    # gueule tordue, orbites, coulures
    gu = tube([hd + [-.135, -.045, .06], hd + [-.07, -.072, .16], hd + [.02, -.060, .19], hd + [.10, -.040, .15], hd + [.140, .005, .05]], [.020, .046, .052, .040, .012], plat=((0, 1, 0), .82)); o += [('-', gu, .012, NOI)]; ye_ = [(hd + [-.062, .040, .138], .034), (hd + [.058, .052, .140], .024), (hd + [.106, .030, .108], .015)]
    for p, r in ye_: o += [('-', ell(p + [0, .002, .018], (r * 1.35, r * 1.05, r * 1.5)), .010, NOI)]
    ye_ = [(p - [0, 0, r * .55], r * 1.12) for p, r in ye_]
    pl = [v(inter(boule(p + [0, .04 * r, 0], 1.24 * r), demi((-.42 if p[0] < hd[0] else .42, -1, -.35), p + [0, .30 * r, .5 * r]))) for p, r in ye_]          # paupière lourde, qui tombe vers le nez
    add('eq_yeux', [('+', M(boule(p, r), YEU)) for p, r in ye_] + [('+', f, .001) for f in pl], 560, poids_rigide('Head'), .0040, dens=1.8)
    for i in range(34):
        an = rg.random() * 6.28; y = rg.uniform(py - .02, 1.40); R_ = .27 if y > 1.1 else .26; p = np.array([math.sin(an) * R_, y, math.cos(an) * R_ * .85 + .02]); L = rg.uniform(.06, .17); o.append(('+', v(tube([p, p + [0, -L * .7, .010 * math.cos(an)], p + [0, -L, .012 * math.cos(an)]], [.022, .015, .021], lisse=2)), .022))
    for i in range(16): t = rg.random(); p = L2(U, D, t) if i < 11 else L2(u, d, t); r = .16 if i < 11 else .10; b = rg.uniform(-2.8, 2.8); o.append(('+', v(ell(p + [0, math.cos(b) * r * .85, math.sin(b) * r * .85], (rg.uniform(.04, .08),) * 3)), .035))
    o += [('-', M(boite((0, -.09, 0), (1, .09, 1)), VAS)), ('d', lambda P: bruit(P, 5, 3, 4) * .022 + bruit(P, 15, 3, 5, (1, .55, 1)) * .010)]
    seg = segs_os(sq, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'Head'] + [n + '_' + s for s in 'lr' for n in ('upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')]); seg['clavicle_l'] = (J['clavicle_l'], u); seg['clavicle_r'] = (J['clavicle_r'], U); W = poids_segments(seg, 5, dict(pelvis=2.2, spine_01=2.4, spine_02=2.6, spine_03=2.4, Head=1.5, clavicle_l=1.2, clavicle_r=1.2, upperarm_r=1.6, lowerarm_r=1.7, hand_r=1.5, thigh_l=1.4, thigh_r=1.4, calf_l=1.5, calf_r=1.5, foot_l=1.3, foot_r=1.3)); add('corps', o, 8200, W, .0082, dens=1.)
    add('main_r', main_(sq, 'r', 3.1, VAS) + [('+', v(ell(L2(D, J['middle_01_r'], .55), (.150, .110, .150))), .04), ('d', lambda P: bruit(P, 15, 3, 6) * .010)], 1700, poids_main(sq, 'r'), .0070); add('main_l', main_(sq, 'l', 1.7, VAS, .13, OSS), 1300, poids_main(sq, 'l'), .0050)
    # dents : éclats d'os et vieilles défenses
    de = []
    for i, t in enumerate(np.linspace(.08, .92, 11)):
        c = L2(hd + [-.130, -.045, .075], hd + [.135, .000, .070], t) + [0, 0, .105 * math.sin(math.pi * t)]; L = (.050, .085, .045, .060, .095, .050, .070, .042, .080, .055, .040)[i]; de.append(('+', M(tube([c + [0, .026, -.085], c + [.004, .010, -.010], c + [.0, .048 - L, .006]], [.012, .0095, .0015]), DEN)))
        if i % 2 == 0: de.append(('+', M(tube([c + [.012, -.060, -.02], c + [.012, -.030, .004], c + [.008, -.060 + L * .95, .012]], [.014, .0110, .0015]), DEN)))
    add('eq_dents', de, 1100, poids_rigide('Head'), .0046, dens=1.2)
    # côtes de bête plantées dans le ventre
    co = []
    for x in (1, -1):
        for i in range(5):
            y = 1.200 - .078 * i; L = (.30, .42, .30, .55, .36)[(i + (x > 0) * 2) % 5]; pt = []
            for j, f in enumerate(np.linspace(1.95, L, 7)): yy = y + .045 * math.sin(f * 1.4) - .030; e = math.sqrt(max(.05, 1 - ((yy - py - .10) / .27) ** 2)); g = .99 if j == 0 else 1.10; pt.append((x * math.sin(f) * .29 * e * g, yy, .055 + math.cos(f) * .25 * e * g + .012))
            co.append(('+', M(tube(pt, [.018, .021, .022, .021, .019, .015, .006]), OSS)))
    co += [('+', M(tube([(.01, 1.20, .300), (.0, 1.08, .335), (.01, .95, .325)], [.020, .024, .012], plat=((0, 0, 1), .6)), OSS), .006)]; add('eq_cotes', co, 1700, poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 5), .0058)
    # crête de vertèbres, bois flotté
    ec = []
    for i, t in enumerate(np.linspace(0, 1, 7)):
        p = np.array([-.07 + .02 * math.sin(i * 2), mel(1.02, 1.70, t), -.255 - .13 * math.sin(math.pi * t)]); n = np.array([0, mel(-.05, .95, t), -mel(1, .35, t)]); n /= np.linalg.norm(n); L = (.09, .15, .21, .26, .28, .22, .15)[i]; ec += [('+', M(ell(p, (.050, .040, .044)), OSS)), ('+', M(tube([p, p + n * L * .5 + [0, .012, 0], p + n * L + [.0, .055, 0]], [.030, .022, .003]), OSS), .010)] + [('+', M(tube([p, p + n * .05 + [x * .075, .02, 0]], [.020, .007], lisse=1), OSS), .010) for x in (1, -1)]
    add('eq_echine', ec, 1700, poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 5), .0060)
    # crâne de géant sur l'épaule gauche ; trois crânes d'hommes pris dans la vase
    c = u + [.035, .165, .015]; cr, _ = crane(c, 1.85, 0); add('os_epaule', oriente_ops(cr, rot('y', 16) @ rot('x', -4) @ rot('z', 10), c), 2000, poids_epaule(sq, 'l', .16, .0, .18), .0060, dens=1.1)
    for i, (c, e, R_, w) in enumerate([(np.array([.215, py - .03, .205]), .88, rot('y', 34) @ rot('x', -14) @ rot('z', 18), poids_rigide('pelvis')), (L2(A, D, .34) + [0, .125, .110], .92, rot('y', -25) @ rot('x', -40), poids_rigide('lowerarm_r')), (J['thigh_r'] + [-.05, -.20, .125], .84, rot('z', -28) @ rot('x', -8), poids_rigide('thigh_r'))]): cr, _ = crane(c, e, 0); add(f'os_noye{i}', oriente_ops(cr, R_, c), 620, w, .0046, dens=1.05)
    # épaves : heaume de mineur, bouclier, épée rouillée, roue de vanne, lanterne, planches
    ep = []; p = np.array([-.250, 1.655, -.045]); R_ = rot('z', 16) @ rot('x', 10); g = lambda f, k=0., *m: ('+', bouge(f, R_, (0, 0, 0), p), k, *m); ep += [g(M(coque(ell((0, 0, 0), (.088, .080, .096)), .006, [((0, -1, 0), (0, -.01, 0))], .003, .01), MET)), g(M(tore((0, -.008, 0), .100, (.022, .006), ech=(.94, 1.06)), MET), .003), g(M(cyl((0, .0, .095), (0, .055, .095), .018), CIR), .004)]
    p = np.array([.055, 1.10, -.275]); R_ = rot('y', 172) @ rot('x', 12) @ rot('z', 24); g = lambda f, k=0.: ('+', bouge(f, R_, (0, 0, 0), p), k); ep += [g(M(taille([(-.105, .125), (.105, .125), (.110, .0), (.066, -.110), (0, -.165), (-.066, -.110), (-.110, .0)], .012, (0, 0, 0), None, BOI, .004), BOI)), g(M(tore((0, .0, .010), .040, .010, rot('x', 90)), MET), .002), g(M(ell((0, 0, .012), (.032, .032, .020)), MET), .002), g(M(boite((0, .10, .012), (.100, .010, .005)), MET), .001)]
    q = np.array([.115, 1.60, -.13]); R_ = rot('z', -26) @ rot('x', -30); ep += [(o_[0], bouge(o_[1], R_ @ rot('z', 180), (0, 0, 0), q + R_ @ [0, .24, 0], .92), *o_[2:]) for o_ in epee(.50, .030, .095, .012, 3, MET, MSO)]
    p = L2(U, A, .55) + [0, .06, .155]; ep += [('+', M(tore(p, .072, .0115, rot('x', 78)), LAI)), ('+', M(cyl(p - [0, 0, .05], p + [0, .004, .022], .020, ar=.005), LAI), .002)] + [('+', M(tube([p, p + rot('x', 78) @ (rot('y', 72 * i) @ np.array([0, 0, .070]))], .0085, lisse=1), LAI), .002) for i in range(5)]
    p = np.array([.245, py + .015, .150]); ep += [('+', M(cyl(p + [0, .050, 0], p + [0, .068, 0], .034, r2=.020, ar=.004), MSO)), ('+', M(cyl(p + [0, -.058, 0], p + [0, -.042, 0], .036, ar=.004), MSO)), ('+', M(cyl(p + [0, -.045, 0], p + [0, .052, 0], .026, ar=.004), LUE)), ('+', M(tore(p + [0, .085, 0], .020, .004, rot('x', 90)), MSO), .001)] + [('+', M(tube([p + [math.cos(b) * .031, -.05, math.sin(b) * .031], p + [math.cos(b) * .031, .055, math.sin(b) * .031]], .004, lisse=1), MSO), .001) for b in np.arange(4) * 1.571]
    for i, (p, L, R_) in enumerate([(np.array([-.26, 1.40, -.24]), .24, rot('z', 38) @ rot('x', -30)), (np.array([.02, 1.58, -.24]), .20, rot('z', -12) @ rot('x', -48)), (np.array([-.17, 1.64, -.16]), .17, rot('z', 22) @ rot('x', -14))]): ep.append(('+', M(boite(p, (.034, L, .010), R_, .003), BOI)))
    seg2_ = {'spine_03': (J['spine_03'], N), 'spine_02': (J['spine_02'], J['spine_03']), 'pelvis': (J['pelvis'], J['spine_01']), 'upperarm_r': (U, A)}; add('eq_epaves', ep, 2500, poids_segments(seg2_, 7), .0050, dens=1.1)
    # chaîne d'ancre enroulée au bras droit
    ch = []; n = 30
    for i in range(n): t = i / (n - 1); an = t * 6.28 * 2.6 + .6; r = .188 - .01 * t; p = np.array([mel(A[0] - .02, D[0] + .08, t), A[1] + math.cos(an) * r, A[2] + math.sin(an) * r]); tg = np.array([-.10, -math.sin(an), math.cos(an)]); tg /= np.linalg.norm(tg); no = np.array([0, math.cos(an), math.sin(an)]); bi = np.cross(tg, no); R_ = np.stack([tg, no if i % 2 else bi, np.cross(tg, no if i % 2 else bi)], 1); ch.append(('+', M(tore(p, .0215, .0078, R_, ech=(1.35, .85)), MSO)))
    add('eq_chaine', ch, 1500, poids_segments(segs_os(sq, ['lowerarm_r', 'hand_r']), 7), .0050, dens=.95)
    # roseaux et quenouilles sur la bosse
    ro = []
    for i in range(9): p = np.array([rg.uniform(-.27, .12), 1.64, rg.uniform(-.27, -.08)]); q = p + [rg.uniform(-.10, .10), rg.uniform(.20, .38), rg.uniform(-.10, .06)]; ro.append(('+', M(tube([p - [0, .06, 0], L2(p, q, .5) + [.01, 0, 0], q], [.0075, .0058, .003]), FOU))); ro += [('+', M(tube([L2(p, q, .70), L2(p, q, .93)], .0165, lisse=1), COR), .003)] if i % 2 == 0 else []
    add('eq_roseaux', ro, 700, poids_rigide('spine_03'), .0050, dens=.7); Pc.append(modele('algues', [meche(.17, .014, .02, 3, .25), meche(.26, .012, .03, 4, .25), feuille(.12, .045, .010, .03)], 1.1)); return Pc, sq
def peint(s):
    T = s.T; J = T.sq; k = s.masque('corps', 'main_', 'eq_yeux', id=VAS); P = T.P[k]; a, g, ao, n_ = T.arete[k], T.galbe[k], T.ao[k], T.N[k, 1]; n1, n2 = bruit(P, 4, 4, 5), bruit(P, 22, 3, 6); co = bruit(P, 17, 3, 7, (1, .16, 1)); hu = pas(n1 + co * .5, -.25, .35)
    c = mel(C('#2f2b1c'), C('#6d6440'), pas(n1 * .6 + n2 * .35 + g * 1.0 + n_ * .25, -.45, .6)[:, None]); c = mel(c, C('#a89c66'), (pas(a * .8 + g * 1.1 + n2 * .22, .12, .7) * .8)[:, None]); c = mel(c, C('#14130c'), (pas(-a - g * 1.4, .02, .55) * .8 + pas(ao, .7, .2) * .3).clip(0, .9)[:, None]); s.pose(k, c, mel(.72, .20, hu) + .08 * n2, 0, co * .0022 + n2 * .0016)
    t = pas(n_ * .75 + n1 * .8 + n2 * .35, .42, .78); s.pose(k, mel(C('#3c4a1c'), C('#93a545'), pas(n2 + bruit(P, 60, 2, 9) * .5, -.4, .5)[:, None]), .88, 0, .003 * (n2 + 1), t * .92); t = pas(co - .2 * n_, .30, .55) * pas(-n_, -.6, .3); s.c[k] = mel(s.c[k], C('#5f7a2e'), (t * .45)[:, None]); s.r[k] = mel(s.r[k], .16, t)
    bas_sale(s, .03, .62, '#1c190f', .55, k); bu = cellules(P, 26, 31)[0]; t = pas(bu, .30, .18) * pas(bruit(P, 6, 2, 12), .15, .35); s.h[k] += t * .003; s.c[k] = mel(s.c[k], C('#b8b46a'), (t * .35)[:, None]); s.lueur(k, '#8fd42e', pas(ao, .50, .12) * .12)
    k = s.masque('corps', id=VAS); P = T.P[k]; t = pas(-T.arete[k] - T.galbe[k] * .7 + bruit(P, 6, 3, 78) * .35, .12, .55); s.c[k] = mel(s.c[k], C('#a4cf38'), (t * .55)[:, None]); s.r[k] = mel(s.r[k], .12, t * .8); s.lueur(k, '#8fd020', t * .16)
    k = s.masque(id=NOI); s.pose(k, C('#160f0a'), .35); s.lueur(k, '#7fbf24', .10); k = s.masque(id=YEU); P = T.P[k]; cs = [J['Head'] + [0, .055, .045] + np.array(q) for q in ([-.062, .040, .1193], [.058, .052, .1268], [.106, .030, .0998])]; rr = np.array([.0381, .0269, .0168]); d = np.array([np.linalg.norm(P - q, axis=1) for q in cs]); i = d.argmin(0); q = (P - np.array(cs)[i]) / rr[i][:, None]; pu = pas(np.hypot(q[:, 0] * 2.6, q[:, 1]), .62, .42) * (q[:, 2] > 0); ir = pas(np.hypot(q[:, 0], q[:, 1]), .95, .2); s.pose(k, mel(C('#7a8f1c'), C('#f4ff8a'), ir[:, None]), .15); s.c[k] = mel(s.c[k], C('#0c0f04'), pu[:, None]); s.lueur(k, '#c6f03c', (.35 + .55 * ir) * (1 - pu))
    peint_equip(s, dict(metal=dict(base='#5b4a3c', clair='#b59a7c', sombre='#1c130d', rouille='#7a3c1a', usure=.85, rug=.62), metal2=dict(base='#4a3a30', clair='#94785e', sombre='#150e0a', rouille='#6d3517', usure=.80), laiton=dict(base='#7d6a3a', clair='#c9b06c', sombre='#231c0c', rouille='#3f7a5e', usure=.75), bois=dict(base='#4d4433', clair='#8d8262', sombre='#15120c'), axe_bois=(0, 1, 0), fourrure=dict(base='#5f7a2c', clair='#b6cf62', sombre='#25300f')))
    k = s.masque(id=(OSS, DEN)); os_(s, k, '#cfc398', '#8f8456', '#2a2413', 1.3, 4, '#5f7030'); k = s.masque('os_'); os_(s, k, '#c9bd92', '#877c50', '#28220f', 1.4, 2, '#5f7030'); q = k[np.isin(T.id[k], (1, 4))]; s.pose(q, C('#15130a'), .8); s.lueur(q, '#86c22a', .30)
    for q in (s.masque('eq_cotes', 'os_', 'eq_echine', 'eq_epaves', 'eq_chaine'),): P = T.P[q]; t = pas(bruit(P, 12, 4, 41, (1, .3, 1)) + (1 - T.ao[q]) * .8 - T.arete[q] * .5, .12, .42) * .85; s.pose(q, mel(C('#26230f'), C('#6b6238'), pas(bruit(P, 40, 2, 42), -.4, .5)[:, None]), .30, 0, .0012, t)
    k = s.masque(id=CIR); s.pose(k, C('#cbbd8c'), .6); k = s.masque(id=LUE); s.pose(k, C('#d6e86a'), .4); s.e[k] = 0; s.lueur(k, '#b8e03a', .7); k = s.masque('eq_roseaux', id=COR); s.pose(k, C('#5a3a20') * (.85 + .3 * bruit(T.P[k], 60, 2, 3))[:, None], .95)
    k = s.masque('algues'); P = T.P[k]; y = P[:, 1] + 3; n = bruit(P, 50, 2, 3, (1, .15, 1)); s.pose(k, mel(C('#26330f'), C('#8fa63c'), pas(y + n * .04, .0, .2)[:, None]), .45, 0, n * .0008)
def instances(T):
    i = T.noms.index('corps'); F = T.vF[T.f0[i]:T.f0[i + 1]]; P = T.vP
    pelage(T, 'algues', P, F, T.vW, 170, lambda q: np.c_[np.sign(q[:, 0]) * np.where(np.abs(q[:, 0]) > .36, 1., .1), np.where(np.abs(q[:, 0]) > .36, -.25, -1.), q[:, 2] * .15], garde=lambda q, N: (np.abs(N[:, 1]) < .75) * (q[:, 1] > .35) * (q[:, 1] < 1.62) * (.3 + .7 * (bruit(q, 5, 2, 8) > .05)) * (1 - (q[:, 2] > .16) * (np.abs(q[:, 0]) < .2) * (q[:, 1] > 1.2)), graine=5, dist=.05, leve=.10, taille=(.7, 1.3), choix=lambda q: (0, 1, 1) if q[1] < 1.5 else (0, 2))
CLIPS = dict(repos=('Repos', 'Idle_Loop'), garde=('Repos', 'Idle_Loop'), marche=('Marche_Lourde', 'Walk_Loop'), attaque1=('Poing_D', 'Zombie_Scratch'), attaque2=('Poing_G', 'Zombie_Scratch'), attaque3=('Revers', 'Melee_Hook'), attaque4=('Masse_Sol', 'Melee_Hook'), lourde=('Masse_Sol', 'Melee_Hook'), frappe_sol=('Masse_Sol', 'Invoque'), balayage=('Revers', 'Melee_Hook'), souffle=('Vomit', 'Cri'), jette=('Vomit', 'OverhandThrow'), cri=('Rugit', 'Cri'), rugit=('Rugit', 'Cri'), mort=('Fond', 'Death01'), apparait=('Entree', 'Invoque'))
from clips_ual import goulbrak as clips
