# Grolk, contremaître de Cuivre-Creux : puglin géant sous un casque de mineur trop petit, coiffé d'un gros cierge ; pioche à deux pointes,
# roue de wagonnet en épaulière, hotte de minerai, bâtons de poudre en bandoulière, ceinturon à lanterne.
# Le corps vient du puglin du Bestiary (Quaternius, QAL), reproportionné ; tout l'équipement est sculpté ici.
from boss_lib import *
HAUTEUR, LUEUR, VXO, TEX = 3.0, 3.0, .009, 'bestiaire/Textures/T_Puglin_'
def base():
    m, sq = charge('bestiaire/Exports/GLB (Godot-Unreal)/Puglin.glb', sauf=['Puglin_Stick']); s2 = Squelette(sq.p * 1.72)
    s2.etire2('calf', 1.30).etire2('foot', 1.25); s2.p[1:] += [0, .02 - s2['ball_l'][1], 0]
    s2.etire('spine_02', 1.5).etire('spine_03', 1.6).etire('neck_01', 1.15); s2.etire2('upperarm', 1.45).etire2('lowerarm', 1.16).etire2('hand', 1.12); g = lambda *a: np.array(a) * 1.72
    M_ = {'root': g(1, 1, 1), 'pelvis': g(1.30, 1.15, 1.25), 'spine_01': g(1.45, 1.25, 1.40), 'spine_02': g(1.55, 1.35, 1.50), 'spine_03': g(1.50, 1.35, 1.40), 'neck_01': g(1.25, 1.1, 1.15), 'Head': g(.82, .82, .84)}
    for c in 'lr': M_ |= {'clavicle_' + c: g(1.35, 1.45, 1.45), 'upperarm_' + c: g(1.2, 1.65, 1.6), 'lowerarm_' + c: g(1.16, 1.75, 1.7), 'hand_' + c: g(1.35, 1.35, 1.35), 'thigh_' + c: g(1.35, 1.25, 1.35), 'calf_' + c: g(1.35, 1.25, 1.35), 'foot_' + c: g(1.3, 1.2, 1.25)}
    return repose(m, sq, s2, M_), s2
def pioche():
    o = plus(M(tube([(0, -.42, 0), (.006, -.1, 0), (-.004, .35, 0), (0, .88, 0)], [.030, .025, .026, .034]), BOI), M(cyl((0, -.44, 0), (0, -.36, 0), .036, ar=.008), MET))
    o += plus(M(tube([(.02, .80, 0), (-.16, .815, 0), (-.34, .755, 0), (-.50, .615, 0)], [.052, .046, .032, .004], plat=((0, 0, 1), .85)), MET), M(tube([(-.02, .80, 0), (.15, .815, 0), (.30, .780, 0), (.43, .705, 0)], [.052, .044, .036, .030], plat=((0, 0, 1), .8)), MET), k=.012)
    o += plus(M(plaque([(-.07, -.055), (.07, -.055), (.085, .06), (-.085, .06)], .013, (.43, .690, 0), rot('z', 62) @ rot('x', 0), pente=.35), MET), k=.018) + plus(M(boite((0, .805, 0), (.062, .070, .056), None, .01, ch=.018), MSO), k=.006) + plus(M(cyl((0, .66, 0), (0, .70, 0), .043, ar=.006), LAI), M(cyl((0, .52, 0), (0, .54, 0), .036, ar=.005), LAI), M(boite((0, .60, .028), (.014, .14, .007), None, .003), MSO), M(boite((0, .60, -.028), (.014, .14, .007), None, .003), MSO), k=.003)
    for y in np.linspace(-.27, .09, 8): o += plus(M(tore((0, y, 0), .028, (.007, .017), rot('z', 8)), CUI))
    return o + rivets([(x, .805, z) for x in (-.03, .03) for z in (.058, -.058)], .010) + cp(*[ell((-.18 - .08 * i, .85 - .035 * i, .045), (.012, .02, .02), rot('z', 30 * i)) for i in range(3)], k=.004)
def baton_poudre(a, b, r=.024):
    a, b = np.asarray(a, float), np.asarray(b, float); u = (b - a) / np.linalg.norm(b - a); return plus(M(cyl(a, b, r, ar=.005), TI2), M(cyl(b - u * .001, b + u * .006, r * .8), CIR), M(tube([b, b + u * .03 + [.004, 0, .004], b + u * .05 + [.014, 0, .012]], .0042), COR)) + plus(M(cyl(L2(a, b, .42), L2(a, b, .58), r + .0035, ar=.002), CIR))
def construit():
    m, sq = base(); J = sq; U, V = J['upperarm_l'], J['upperarm_r']; cg = ChampGrille(m.P, m.F, .006, .07); pe = cg.forme(0); Pc = [Piece('corps', maillage=m, dens=1.05)]; hd = J['Head'] + [0, .345, .025]; rg = np.random.default_rng(5); add = lambda n, o, t, w, v=.0055, **k: Pc.append(Piece(n, o, t, v, poids=w, **k)); R = rot('x', 13) @ rot('z', -7)
    # casque de fer riveté, plaque porte-cierge, jugulaire
    c = hd + [.02, .035, -.02]; C_ = lambda f: bouge(f, R, (0, 0, 0), c, .90); d = ell((0, 0, 0), (.265, .235, .300)); ca = [('+', C_(M(coque(d, .010, [((0, -1, 0), (0, .0, 0))], .004, .02), MET)))]
    ca += [('+', C_(M(tore((0, .006, .01), .300, (.062, .012), ech=(.94, 1.08)), MET)), .010), ('+', C_(M(tore((0, .012, .01), .358, (.011, .013), ech=(.95, 1.07)), LAI)), .003), ('+', C_(M(tore((0, .034, .0), .268, (.010, .020), ech=(.985, 1.105)), CUI)), .003)]
    for a in (0, 90): ca += [('+', C_(M(tube([rot('y', a) @ [math.sin(t) * (.268 if a else .302), math.cos(t) * .240, 0] if a == 90 else [math.sin(t) * .270, math.cos(t) * .240, 0] for t in np.linspace(-1.45, 1.45, 9)], .014, plat=((0, 0, 1) if a == 0 else (1, 0, 0), 1.9), lisse=1), LAI)), .003)]
    ca += [('+', C_(M(ell((math.sin(a) * .272, .036, math.cos(a) * .306), (.014,) * 3), LAI)), .001) for a in np.linspace(0, 6.283, 13)[:-1]] + [('+', C_(M(ell((0, .245, 0), (.040, .020, .040)), LAI)), .004)]
    ca += [('-', C_(ell((-.17, .15, .14), (.05, .045, .05))), .02), ('-', C_(tube([(.10, .20, .17), (.15, .14, .22), (.17, .09, .23)], [.004, .008, .003])), .003)]   # choc et entaille
    f = np.array([0, .075, .300]); ca += [('+', C_(M(plaque([(-.075, -.06), (.075, -.06), (.085, .02), (.05, .075), (-.05, .075), (-.085, .02)], .010, f, rot('x', -14)), LAI)), .003), ('+', C_(M(cyl(f + [0, -.052, .055], f + [0, -.030, .055], .078, ar=.006), LAI)), .004)]
    b = f + [0, -.03, .058]; ca += [('+', C_(M(cyl(b, b + [0, .150, 0], .050, r2=.044, ar=.010), CIR)), .004), ('+', C_(M(ell(b + [0, .010, .004], (.082, .024, .070)), CIR)), .014), ('-', C_(ell(b + [0, .155, 0], (.032, .014, .032))), .004)]
    for a, l in ((.3, .12), (1.2, .07), (2.0, .15), (3.4, .09), (4.6, .13), (5.6, .06)): e = np.array([math.sin(a) * .050, 0, math.cos(a) * .050]); ca += [('+', C_(M(tube([b + e * .9 + [0, .148, 0], b + e * 1.08 + [0, .148 - l * .5, 0], b + e * 1.14 + [0, .148 - l, 0]], [.010, .012, .017]), CIR)), .008)]
    ca += [('+', C_(M(tube([b + [0, .140, 0], b + [.002, .175, 0]], .005), NOI)), 0), ('+', C_(M(tube([b + [0, .168, 0], b + [0, .192, .004], b + [0, .228, 0], b + [.006, .285, -.006]], [.012, .026, .021, .001]), LUE)), 0)]
    b2 = np.array([-.185, .175, .06]); ca += [('+', C_(M(cyl(b2, b2 + [-.018, .075, 0], .030, r2=.026, ar=.008), CIR)), .006), ('+', C_(M(ell(b2 + [0, .008, 0], (.052, .020, .048)), CIR)), .014), ('+', C_(M(tube([b2 + [-.018, .072, 0], b2 + [-.022, .098, 0], b2 + [-.024, .140, 0]], [.007, .015, .001]), LUE)), 0)]
    add('eq_casque', ca, 2700, poids_rigide('Head'), .0050, dens=1.35)
    add('eq_jugulaire', plus(sangle(pe, (0, .12, 1), (0, 1.5, .37), .036, .009, CUI, .006, (-.42, 1.10, .2), (.42, 1.80, .6))), 500, poids_rigide('Head'), .0065)
    # roue de wagonnet sur l'épaule gauche, corde et cuir sur la droite
    q = U + [.060, .235, -.02]; Rr = rot('z', -24) @ rot('x', 8); W_ = lambda f, k=.004: ('+', bouge(f, Rr, (0, 0, 0), q), k); ro = [W_(M(tore((0, 0, 0), .215, (.030, .042)), MSO)), W_(M(tore((0, -.034, 0), .240, (.034, .012)), MSO)), W_(M(cyl((0, -.03, 0), (0, .055, 0), .062, ar=.010), MSO), .006), W_(M(cyl((0, .05, 0), (0, .075, 0), .036, ar=.008), LAI), .003)]
    for i in range(6):
        if i != 4: ro.append(W_(M(tube([rot('y', 60 * i) @ [.05, .012, 0], rot('y', 60 * i) @ [.20, .0, 0]], [.026, .019], plat=((0, 1, 0), .7), lisse=1), MSO), .010))
    ro.append(W_(M(tube([rot('y', 240) @ [.05, .012, 0], rot('y', 240) @ [.115, .004, 0]], [.026, .015], lisse=1), MSO), .010)); ro += [('+', sangle(pe, (1, .15, 0), U + [.02, 0, 0], .055, .010, CUI, .006, (.2, 1.0, -.45), (.6, 1.75, .3))), W_(M(cyl((0, -.09, 0), (0, -.045, 0), .115, ar=.02), CUI), .010)]
    add('eq_roue', ro, 2200, poids_epaule(sq, 'l', .22, .0, .18), .0062)
    co = [('+', sangle(pe, (1, -.1, 0), V + [.035, 0, 0], .16, .012, CUI, .006, (-.68, 1.0, -.45), (-.2, 1.75, .3)))]
    for i in range(5): co += plus(M(anneau(V + [-.06 + .038 * i, .015, -.02], (1, .12 * (i % 2 - .5), .05), .178 + .006 * (i % 3), .021, COR, (1.05, .92)), COR))
    add('eq_corde', co, 1500, poids_epaule(sq, 'r', .7, .0, .18), .0062)
    # tablier de cuir, bretelles, bandoulière de poudre
    ta = [('+', boite_de(M(coque(gonfle(pe, .016), .008, [((0, -1, 0), (0, .60, 0)), ((0, 1, .0), (0, 1.17, 0)), ((0, 0, -1), (0, 0, .07)), ((1, 0, .3), (.25, 0, .15)), ((-1, 0, .3), (-.25, 0, .15))], .005, .014), CUI), (-.4, .55, -.1), (.4, 1.25, .6)))]
    tf = lambda x, t: .285 - .02 * t - x * x * .9 + .010 * t * np.sin(x * 28); ta += plus(M(voile(.215, .200, .92, .42, tf, .010, .035, 4, CUI), CUI), k=.02); add('eq_tablier', ta, 1100, poids_champ((poids_segments(segs_os(sq, ['pelvis', 'spine_01', 'spine_02']), 4), lambda P: pas(P[:, 1], .70, .86)), (poids_jupe(sq, .88, .10, .75, .1), lambda P: 1 - pas(P[:, 1], .70, .86))), .0065)
    ban = [('+', sangle(pe, (.62, -.62, .1), (.02, 1.10, 0), .070, .010, CUI, .012, (-.5, .8, -.5), (.5, 1.55, .5)))]; n = np.array([.62, -.62, .1]); n /= np.linalg.norm(n); t = np.array([.62, .62, 0]) / .877
    for i, a in enumerate(np.linspace(-.19, .17, 6)):
        o_, dz = np.array([.02, 1.03, .6]) + t * a, np.array([0, 0, -1.]); s_ = np.linspace(0, .7, 141); dd = cg.ech(*(o_ + s_[:, None] * dz).T); j = int(np.argmax(dd < .02)); h = o_ + s_[j] * dz + [0, 0, .030]; ban += baton_poudre(h - n * .065 * -1, h + n * .070 * -1)
    add('eq_poudre', ban, 1700, poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 4), .0055)
    # ceinturon du contremaître, lanterne, carnet de paie, sifflet
    ce = [('+', sangle(pe, (0, 1, -.10), (0, .905, 0), .085, .012, CUI, .012, (-.6, .7, -.6), (.6, 1.1, .6))), ('+', M(boite((0, .885, .335), (.075, .062, .014), rot('x', 4), .006, ch=.01), LAI)), ('-', boite((0, .885, .355), (.045, .034, .012), rot('x', 4), .004), .002), ('+', M(boite((.012, .885, .345), (.040, .008, .010), rot('x', 4), .003), MET), 0)]
    k0 = np.array([.335, .80, .10]); ce += plus(M(tube([k0 + [-.03, .10, 0], k0 + [.0, .06, 0], k0 + [.0, .02, 0]], .008), MET), M(cyl(k0 + [0, -.012, 0], k0 + [0, .012, 0], .055, r2=.030, ar=.006), LAI), M(cyl(k0 + [0, -.165, 0], k0 + [0, -.140, 0], .058, ar=.006), LAI), M(cyl(k0 + [0, -.142, 0], k0 + [0, -.010, 0], .044, ar=.006), LUE), M(tore(k0 + [0, .045, 0], .028, .005, rot('x', 90)), MET))
    for a in range(5): e = np.array([math.cos(a * 1.257), 0, math.sin(a * 1.257)]) * .052; ce += plus(M(tube([k0 + e + [0, -.145, 0], k0 + e + [0, -.008, 0]], .006, lisse=1), LAI))
    q = np.array([-.325, .80, .10]); Rq = rot('y', -62) @ rot('z', 6); ce += plus(M(boite(q, (.060, .075, .020), Rq, .008), CIR), M(boite(q + Rq @ [0, 0, .022], (.065, .080, .006), Rq, .003), CUI), M(boite(q - Rq @ [0, 0, .022], (.065, .080, .006), Rq, .003), CUI), M(boite(q + Rq @ [.0, .01, .0], (.069, .012, .031), Rq, .003), CUI)); add('eq_ceinturon', ce, 2000, poids_rigide('pelvis', .75, 'spine_01', .25), .0052, dens=1.1)
    # hotte de minerai de cuivre
    h = np.array([0, 1.20, -.52]); ho = []; Rh = rot('x', -10)
    for i in range(9): a = (i - 4) * .36; e = np.array([math.sin(a) * .205, 0, -math.cos(a) * .165 + .02]); ho += [('+', bouge(M(boite((0, 0, 0), (.036, .235, .012), None, .004), BOI), Rh @ rot('y', 180 - math.degrees(a)), (0, 0, 0), h + Rh @ (e + [0, rg.random() * .03, 0])), .001)]
    ho += [('+', M(bouge(boite((0, 0, 0), (.225, .225, .014), None, .004), Rh, (0, 0, 0), h + Rh @ [0, 0, .075]), BOI)), ('+', M(bouge(boite((0, 0, 0), (.20, .014, .115), None, .004), Rh, (0, 0, 0), h + Rh @ [0, -.21, -.02]), BOI))]
    for y in (-.13, .10): ho += [('+', bouge(M(moins(tore((0, 0, 0), .212, (.011, .024), ech=(1.03, .86)), boite((0, 0, .2), (.4, .1, .13))), MSO), Rh, (0, 0, 0), h + Rh @ [0, y, .015]), .001)]
    for i in range(15): a = i * 2.4; r = .035 + .15 * ((i * .618) % 1); p = h + Rh @ np.array([math.cos(a) * r, .20 + .10 * (1 - r / .19) + rg.random() * .03, math.sin(a) * r * .7 - .02]); d_ = rg.normal(size=3); d_ /= np.linalg.norm(d_); ho += [('+', prisme(p - d_ * .055, p + d_ * .055, .055 + .025 * rg.random(), 5, .5, PIE if i % 3 else ORR, rg.random() * 3), .002)]
    ho += plus(M(prisme(h + [.09, .20, -.03], h + [.17, .43, -.06], .036, 6, .45), GEM), M(prisme(h + [-.10, .20, -.02], h + [-.15, .37, .02], .028, 6, .45), GEM)); add('eq_hotte', ho, 2700, poids_rigide('spine_03', .7, 'spine_02', .3), .0060, dens=.8)
    add('eq_bretelles', [('+', sangle(pe, (1, 0, 0), (x * .235, 0, 0), .055, .010, CUI, .010, (-.4, .95, -.5), (.4, 1.75, .35))) for x in (1, -1)], 700, poids_segments({'spine_03': (J['spine_03'], J['neck_01']), 'spine_02': (J['spine_02'], J['spine_03']), 'clavicle_l': (J['clavicle_l'], U), 'clavicle_r': (J['clavicle_r'], V)}, 4), .0065)
    # brassards de cuivre, chaîne brisée, jambières de sangles
    for s, x in (('l', 1), ('r', -1)):
        A, H_ = J['lowerarm_' + s], J['hand_' + s]; g = [('+', sangle(pe, (1, 0, 0), L2(A, H_, .56), .150, .010, CUI, .008, (-9, 1.0, -.5), (9, 1.8, .5)))] + [('+', sangle(pe, (1, 0, 0), L2(A, H_, t), .024, .013, LAI, .014, (-9, 1.0, -.5), (9, 1.8, .5)), .002) for t in (.30, .84)]
        for i in range(5): a = i * 1.257 + .3; e = np.array([0, math.cos(a), math.sin(a)]); p = L2(A, H_, .57) + e * .30; ts = np.linspace(0, .28, 57); dd = cg.ech(*(p - ts[:, None] * e).T); j = int(np.argmax(dd < .016)); p = p - e * ts[j]; g += plus(M(pique(p - e * .01, p + e * .055, .022), MSO), k=.004)
        if s == 'l':
            p = L2(A, H_, .84) + [0, -.135, .02]
            for i in range(5): g += plus(M(tore(p + [.004 * i, -.042 * i, 0], .024, .0075, rot('x', 90) if i % 2 else rot('z', 90), ech=(.75, 1.25) if i % 2 == 0 else (.75, 1.25)), MSO))
        add('eq_brassard_' + s, g, 1100 if s == 'l' else 800, poids_rigide('lowerarm_' + s), .0058); K_, F_ = J['calf_' + s], J['foot_' + s]
        add('eq_jambe_' + s, [('+', sangle(pe, (.10 * (i % 2 - .5), 1, 0), L2(K_, F_, .52 + .13 * i), .050, .009, TIS, .006 + .003 * (i % 2), (min(0, x), 0, -.4), (max(0, x), .55, .3))) for i in range(4)], 520, poids_segments(segs_os(sq, ['calf_' + s, 'foot_' + s]), 5), .006)
    h, d = J['hand_r'], J['middle_01_r']; add('eq_pioche', empoigne(h + (d - h) * [.92, 0, 0] + [0, -.058, .0], pioche(), e=1.12, avance=-.02), 1500, poids_rigide('hand_r'), .0050, dens=1.1); return Pc, sq

def peint(s):
    T = s.T; m, sq = base(); k, c = reporte(T, 'corps', m, TEX + 'BaseColor_1.png', TEX + 'Normal.png', 1.1); P = T.P[k]
    c = vire(c, -8, .92, 1.36); n = bruit(P, 5, 3, 1); g = T.galbe[k]; s.pose(k, c, .62)
    teinte(s, k, '#a0583c', pas(n + g * .9 - .25 * (P[:, 1] < 1.1), .15, .75) * .35); teinte(s, k, '#9c6048', pas(P[:, 2], .60, .80) * (P[:, 1] > 1.2) * .40); teinte(s, k, '#b06a48', pas(np.abs(P[:, 0]), .45, .72) * (np.abs(P[:, 1] - 1.55) < .3) * (P[:, 2] > .16) * .5)
    teinte(s, k, '#4b4a3c', pas(P[:, 2], .05, -.30) * .5); teinte(s, k, '#2b2622', pas(bruit(P, 9, 4, 3) + pas(P[:, 1], .5, .0) * .5, .30, .62) * .55, 'mix')                                # suie de mine
    e = lit_image(TEX + 'Emissive.png'); uv = np.einsum('ij,ijk->ik', T.B[k], m.UV[m.F[T.ti[k] - T.f0[T.noms.index('corps')]]]); el = lit_tex(e, uv).max(1); s.lueur(k, '#ff9226', el * .42); o = lit_tex(lit_image(TEX + 'ORM.png'), uv); s.r[k] = (o[:, 1] * .95).clip(.35, 1); s.c[k] = mel(s.c[k], C('#ffd98a'), pas(el, .2, .7)[:, None])
    peint_equip(s, dict(metal=dict(base='#6d6a66', clair='#cfc9bd', sombre='#1c1a1a', rouille='#7a4526', usure=.55), metal2=dict(base='#4b4744', clair='#a39a8e', sombre='#131110', rouille='#6a3517', usure=.62), laiton=dict(base='#b0693a', clair='#f3b98a', sombre='#3a1a0d', rouille='#3f7a66', usure=.52), cuir=dict(base='#6a4429', clair='#b98452', sombre='#22130b'), tissu=dict(base='#8f7c5c', use=.9), tissu2=dict(base='#a5281f', clair='#d8604a', sombre='#3d0d0c', use=.35), bois=dict(base='#7a5233', clair='#bd8d58'), axe_bois=(0, 0, 1)))
    k = s.masque('eq_hotte', id=BOI); bois(s, k, (0, 1, .15), '#7b5a3a', '#c09a6a', '#2a1b11', 3)
    k = s.masque(id=PIE); pierre(s, k, '#6f6458', '#b3a48e', '#26211f'); fissures(s, k, 9, '#d98a4e', '#000000', .88, 3, 0., .002, creux='#7a3a1c'); s.m[k] = np.maximum(s.m[k], pas(bruit(T.P[k], 14, 3, 6), .2, .4) * .7); k = s.masque(id=ORR); or_(s, k, '#b9683a', '#ffc79a', '#40190c', 2, .3); k = s.masque(id=GEM); cristal(s, k, '#2f7d68', '#9fe8cc', '#4fc0a0', lueur=.35)
    k = s.masque(id=CIR); P = T.P[k]; n = bruit(P, 24, 3, 4); s.pose(k, mel(C('#c2a878'), C('#f3e6c2'), pas(n * .4 + T.arete[k] + T.N[k, 1] * .4, -.3, .6)[:, None]), .5, 0, n * .0008); cq = s.masque('eq_casque', id=CIR); s.lueur(cq, '#ffab4a', .10 + .45 * pas(T.P[cq][:, 1] - T.sq['Head'][1], .42, .56))
    k = s.masque(id=NOI); s.pose(k, C('#15100c'), .9); k = s.masque(id=LUE); s.pose(k, C('#e8923a'), .6); s.e[k] = 0; s.e[k] = mel(C('#e8641a'), C('#ffc860'), pas(T.galbe[k] + bruit(T.P[k], 18, 2, 3) * .2, -.2, .5)[:, None]) * .52; k = s.masque('eq_ceinturon', id=LUE); s.e[k] = 0; s.lueur(k, '#ff9d3a', .5 + .5 * pas(bruit(T.P[k], 14, 2, 9), -.3, .4))
    # lueur du cierge peinte sur le casque
    k = s.masque('eq_casque', id=(MET, LAI)); t = pas(np.linalg.norm(T.P[k] - T.sq['Head'] - [0, .50, .33], axis=1), .34, .10); s.lueur(k, '#c8641e', t * .22)

CLIPS = dict(repos=('Repos', 'DeuxMains_Garde'), garde='DeuxMains_Garde', course='DeuxMains_Course', attaque1='DeuxMains_A', attaque2='DeuxMains_B', attaque3='DeuxMains_C', attaque4='DeuxMains_C', charge=('Charge', 'Shield_Dash'), jette=('Jet', 'OverhandThrow'), cri=('Rugit', 'Cri'), rugit=('Rugit', 'Cri'), apparait=('Entree', 'Invoque'))
from clips_ual import grolk as clips
