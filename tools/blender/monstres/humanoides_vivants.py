# Monstres bâtis sur les corps Quaternius (texture d'origine reprise puis repeinte) : orcs, bandit, cultiste.
from humanoides_os import *

ORC, PAYSAN, RODEUR, HEROS = 'races/Exports/GLB (Godot-Unreal)/Orc_Male.glb', 'tenues/Exports/glTF (Godot-Unreal)/Outfits/Male_Peasant.gltf', 'tenues/Exports/glTF (Godot-Unreal)/Outfits/Male_Ranger.gltf', 'corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'
TX_ORC, TX_PAY, TX_ROD, TX_HER, TX_OEIL = 'races/Textures/T_Orc_Male_', 'tenues/Textures/Peasant/T_Peasant_', 'tenues/Textures/Ranger/T_Ranger_', 'corps/Base Characters/Textures/', 'races/Textures/T_Eye_'

# ───────────── Pièces moulées sur un corps
def moule(ch, off, ep, plans, bord=.003, lb=.012, m=MET, lo=None, hi=None): return coque(ch.forme(off, m, lo, hi), ep, plans, bord, lb, m)
def sangle(ch, n, p, larg, off=.010, ep=.004, m=CUI, lo=None, hi=None):
    """bande de cuir qui épouse le corps le long d'un plan"""
    n = np.asarray(n, float) / np.linalg.norm(n); a = ch.forme(off, m, lo, hi)
    def f(x, y, z): c = np.abs(n[0] * (x - p[0]) + n[1] * (y - p[1]) + n[2] * (z - p[2])) - larg; return np.maximum(np.abs(a.f(x, y, z)) - ep - .0025 * pas(np.broadcast_to(c, np.broadcast(x, y, z).shape), -.010, -.006), c)
    return Forme(f, a.lo, a.hi, m)
def toison(ops, amp=.012, freq=34, sens=(1, .22, 1), graine=0): return ops + [('d', lambda P: bruit(P, freq, 2, graine, sens) * amp + bruit(P, freq * .4, 2, graine + 1, sens) * amp)]
def manche(sq, s, ch, x0, x1, off, ep=.004, m=CUI, bord=.0035):
    """étui autour de l'avant-bras ou du bras, entre deux abscisses (fractions coude -> main)"""
    A, H = sq['lowerarm_' + s], sq['hand_' + s]; d = (H - A) / np.linalg.norm(H - A); a, b = mel(A, H, x0), mel(A, H, x1); r = .13; lo, hi = np.minimum(a, b) - [.01, r, r], np.maximum(a, b) + [.01, r, r]
    return moule(ch, off, ep, [(-d, a), (d, b)], bord, .012, m, lo, hi)
def boucle(c, l, h, R=None, m=LAI, e=.007): return groupe([M(boite(c + np.zeros(3), (l, h, e), R, .006), m), M(boule(np.asarray(c) + [0, 0, e], min(l, h) * .45), m)], .004, m)
def botte(sq, s, ch, y1, off=.010, m=CUI, semelle=True):
    """botte moulée sur le pied, semelle épaisse"""
    F_ = sq['foot_' + s]; lo, hi = np.array([F_[0] - .12, -.02, F_[2] - .13]), np.array([F_[0] + .12, y1 + .01, F_[2] + .30]); o = [('+', inter(ch.forme(off, m, lo, hi), inter(demi((0, 1, 0), (0, y1, 0)), demi((-np.sign(F_[0]), 0, 0), (np.sign(F_[0]) * .014, 0, 0))), .004)), ('+', ell((F_[0] * 1.04, .040, F_[2] + .150), (.062, .046, .092), m=m), .025)]
    if semelle: o += [('+', M(boite((F_[0] * 1.02, .010, F_[2] + .068), (.046, .012, .135), None, .012), CUI), .006), ('&', demi((0, -1, 0), (0, -.003, 0)), 0)]
    return o

def deux_cotes(ops): return [q for o in ops for q in ((o, (o[0], miroir(o[1]), *o[2:])) if o[1].lo[0] > -abs(o[1].hi[0]) * .9 else (o,))]

# ───────────── Orcs
def corps_orc(larg=1.2, haut=1.04, ventre=1.0, taux=.72, cheveux=True):
    m, sq = charge(ORC); q = sq.copie(); q.etire2('thigh', (1.18, 1, 1)); q.etire2('upperarm', (larg, 1, 1)); q.etire2('clavicle', (larg, 1, 1)); q.etire2('calf', haut); q.etire2('foot', haut); L = haut - 1
    d = (sq['calf_l'][1] - sq['foot_l'][1] + sq['thigh_l'][1] - sq['calf_l'][1]) * L; q.p[:, 1] += d; e = 1.10
    X = {'pelvis': (1.14 * ventre, 1, 1.10), 'spine_01': (1.12 * ventre, 1, 1.10 * ventre), 'spine_02': (larg * .98, 1, 1.14 * ventre), 'spine_03': (larg, 1.02, 1.18), 'neck_01': (1.22, 1, 1.18), 'Head': (e, e, e)}
    for s in 'lr': X |= {'clavicle_' + s: (larg, 1.1, 1.18), 'upperarm_' + s: (1, 1.28, 1.28), 'lowerarm_' + s: (1, 1.26, 1.26), 'hand_' + s: (1.12, 1.16, 1.16), 'thigh_' + s: (1.22, haut, 1.18), 'calf_' + s: (1.22, haut, 1.20), 'foot_' + s: (1.22, 1.12, 1.14)}
    for n in [n for n in OS if n[:-2].rsplit('_', 1)[0] in ('index_01', 'middle_01') or any(n.startswith(k) for k in ('index', 'middle', 'ring', 'pinky', 'thumb'))]: h = 'hand_' + ('l' if n.endswith('_l') else 'r'); q[n] = q[h] + (sq[n] - sq[h]) * [1.12, 1.16, 1.16]
    m = repose(m, sq, q, X); ch = m.copie(); ch.garde(m.mat == 0); ch = ChampGrille(ch.P, ch.F, .007, .09); return m, q, ch
def peau_orc(s, pal, pieces=('corps',)):
    T = s.T; k = s.masque(*pieces); b = k[T.mat[k] == 0]; i = pal['peau']; s.source(b, TX_ORC + f'BaseColor_{i}.png' if i == 1 else f'races/Textures/Variations/T_Orc_Male_BaseColor_{i}.png', TX_ORC + 'Normal.png', TX_ORC + 'Roughness.png')
    P = T.P[b]; n1, n2 = bruit(P, 7, 3, 1), bruit(P, 30, 3, 2); g = T.galbe[b]; s.c[b] = s.c[b] * (.92 + .14 * n1)[:, None]; s.c[b] = mel(s.c[b], s.c[b] * [.52, .42, .40], (pas(-g * 1.2 + n2 * .08, .04, .5) * .7)[:, None]); s.c[b] = mel(s.c[b], s.c[b] * 1.35 + .03, (pas(g * 1.1 + T.N[b, 1] * .12 + n2 * .1, .2, .8) * .55)[:, None])
    ci = pas(bruit(P, 9, 2, 5, (1, .25, .6), True), .93, .99) * pas(n1, .05, .3); s.c[b] = mel(s.c[b], C('#b98a72'), (ci * .5)[:, None]); s.h[b] += n2 * .0008 - ci * .001; s.r[b] = (s.r[b] + .06).clip(.45, 1)
    e = k[T.mat[k] == 1]; s.source(e, TX_OEIL + 'Orc.png', None, None); s.r[e] = .25; s.lueur(e, C('#ffb23a'), s.c[e].mean(1) * .5)
    h = k[T.mat[k] == 2]; s.source(h, 'races/Textures/T_FantasyHair_BaseColor_1.png', 'races/Textures/T_FantasyHair_Normal.png', 'races/Textures/T_FantasyHair_Roughness.png'); s.c[h] = s.c[h].mean(1, keepdims=True) * C(pal.get('crin', '#3a2a20')) * 2.6
    return b
def orc_guerrier():
    m, sq, ch = corps_orc(1.24, 1.03, .97); J = sq; py = J['pelvis'][1]; Pc = []; b = m.copie(); b.garde(~((m.P[m.F, 1].max(1) < .235) | (m.P[m.F, 1].min(1) > .73) & (m.P[m.F, 1].max(1) < py + .06) & (np.abs(m.P[m.F, 0]).max(1) < .35))); Pc.append(Piece('corps', maillage=soude(b, .68), ferme=False, dens=1.05))
    S2 = poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 5); cy = J['spine_03'][1]; tl, th = [-.34, py - .1, -.35], [.34, cy + .32, .35]; bras = .30
    ta = [-(J['upperarm_l'][0] + .02), py - .05, -.35], [J['upperarm_l'][0] + .02, cy + .20, .35]
    # harnais croisé, plastron de fer, ceinture
    h = [('+', sangle(ch, (.62, .78, 0), (0, cy + .005, 0), .024, .008, .005, CUI, *ta)), ('+', sangle(ch, (-.62, .78, 0), (0, cy + .005, 0), .024, .009, .005, CUI, *ta), .003)]
    q = np.array([0, cy + .012, 0]); zz = np.linspace(0, .4, 200); fz = zz[np.argmax(ch.ech(0 * zz, 0 * zz + q[1], zz) > 0)]; q[2] = fz + .020
    h += [('+', plaque([(math.cos(a) * .072, math.sin(a) * .072) for a in np.linspace(0, 6.283, 9)[:-1]], .010, q, rot('x', -6), MET, pente=.35), .004), ('+', M(cone(q + [0, 0, .004], q + [0, 0, .058], .030, .004), MET), .006)] + rivets([q + [math.cos(a) * .052, math.sin(a) * .052, .009] for a in np.linspace(.39, 6.67, 9)[:-1]], .0062)
    Pc.append(Piece('eq_harnais', h, 1100, .0052, poids=S2, dens=.9))
    yb = py + .085; c = [('+', sangle(ch, (0, 1, .05), (0, yb, 0), .040, .014, .007, CUI, [-.3, yb - .1, -.3], [.3, yb + .1, .3])), ('+', sangle(ch, (0, 1, .05), (0, yb, 0), .011, .022, .004, MET, [-.3, yb - .1, -.3], [.3, yb + .1, .3]), .002)]
    zc = zz[np.argmax(ch.ech(0 * zz, 0 * zz + yb, zz) > 0)] + .016; cr, _ = crane(np.array([0, yb + .012, zc - .02]), .62); c += [(o[0], M(o[1], OSS) if o[0] == '+' else o[1], *o[2:3]) for o in deux_cotes(cr[:12])] + [(o[0], o[1], o[2], LUE + 5) for o in deux_cotes(cr[14:16])]
    Pc.append(Piece('eq_ceinture', c, 1000, .0042, poids=poids_segments(segs_os(sq, ['pelvis', 'spine_01']), 5), dens=1.))
    # pagne de cuir et de fourrure
    o3 = (0, -.02); pa = [('+', cone_tissu(yb - .01, .50, (.236, .184), (.285, .275), o3, 4, .008, .007, 0, .25, .035, 2, m=CUI)), ('+', cone_tissu(yb - .01, .46, (.236, .184), (.285, .285), o3, 4, .008, .007, 180, .29, .035, 3, m=CUI))]
    Pc.append(Piece('eq_pagne', pa, 700, .0055, poids=poids_jupe(sq, py, .11, .75, .2), dens=.9))
    pf = [('+', cone_tissu(yb + .005, .70, (.226, .172), (.305, .245), o3, 9, .012, .017, None, None, .045, 5, m=FOU))]; Pc.append(Piece('eq_fourrure_hanches', toison(pf, .007), 1000, .006, poids=poids_jupe(sq, py + .02, .09, .8, .2), dens=.8))
    # col de fourrure, épaulière de fer à défenses à gauche, crâne de bête à droite
    nk = J['neck_01']; co = [('+', tube([nk + [0, .035, -.10], nk + [.13, .010, -.095], nk + [.205, -.035, -.01], nk + [.135, -.085, .085], nk + [0, -.125, .125]], [.062, .060, .052, .046, .036], m=FOU, plat=((0, 1, 0), .9)))]; Pc.append(Piece('eq_fourrure_col', toison(co, .013), 1100, .006, True, deux(poids_segments({'spine_03': (J['spine_03'], nk), 'clavicle_l': (J['clavicle_l'], J['upperarm_l'])}, 3)), dens=.8))
    for s, x in (('l', 1), ('r', -1)):
        u = J['upperarm_' + s] + [x * .02, .035, .0]; o = []
        if x > 0:
            for i in range(3): e = u + [x * (.010 + .055 * i), .022 - .030 * i, 0]; o += plus(coque(ell(e, (.125 - .012 * i, .108 - .008 * i, .135 - .010 * i), rot('z', -x * (12 + 14 * i))), .0065, [((-x * .45, -1, 0), e + [0, .005, 0]), ((-x, .2, 0), e + [-x * .075, 0, 0])], .005, .016, MET))
            o += [('+', M(tube([u + [.02 + .055 * j, .105 - .018 * j, dz], u + [.055 + .07 * j, .165 - .012 * j, dz * 1.25], u + [.045 + .09 * j, .235 - .02 * j, dz * 1.3]], [.024, .019, .003]), OSS), .003) for j, dz in ((0, .045), (0, -.055), (1, -.004))]; o += rivets([u + [.02, .098, .085], u + [.075, .078, .080], u + [.02, .098, -.09], u + [.075, .078, -.085]], .009)
        else: o = plus(coque(ell(u, (.112, .098, .122), rot('z', 12)), .008, [((.45, -1, 0), u + [0, .0, 0]), ((1, .2, 0), u + [.06, 0, 0])], .005, .016, CUI), coque(ell(u + [-.055, -.028, 0], (.100, .088, .112), rot('z', 26)), .008, [((.45, -1, 0), u + [-.05, -.026, 0]), ((1, .2, 0), u + [0, 0, 0])], .005, .016, CUI)) + rivets([u + [-.03 * i - .01, .098 - .012 * i, z] for i in range(3) for z in (-.05, 0, .05)], .008, MET)
        Pc.append(Piece('eq_epauliere_' + s, o, 950 if x > 0 else 520, .0052, poids=poids_rigide('upperarm_' + s, .65, 'clavicle_' + s, .35), dens=1.))
        g = [('+', manche(sq, s, ch, .30, .93, .010, .005, CUI)), ('+', manche(sq, s, ch, .40, .55, .017, .004, MET), .001), ('+', manche(sq, s, ch, .70, .85, .015, .004, MET), .001)]; Pc.append(Piece('eq_brassard_' + s, g, 520, .0052, poids=poids_rigide('lowerarm_' + s), dens=.8))
        Pc.append(Piece('eq_botte_' + s, botte(sq, s, ch, .30, .010), 700, .0055, poids=poids_segments(segs_os(sq, ['calf_' + s, 'foot_' + s, 'ball_' + s]), 5), dens=.8))
        k = mel(J['calf_' + s], J['foot_' + s], .50); Pc.append(Piece('eq_fourrure_botte_' + s, toison([('+', tore(k + [0, .02, -.008], .076, (.030, .042), None, FOU))], .010), 380, .006, poids=poids_rigide('calf_' + s), dens=.7))
    Pc.append(Piece('eq_hache', tiens(sq, hache(.66, 1.62), 'r', 1.06, avance=-.02), 850, .0048, poids=poids_rigide('hand_r'), dens=1.)); return Pc, sq
def orc_chaman():
    m, sq, ch = corps_orc(1.06, 1.05, .93); J = sq; py = J['pelvis'][1]; Pc = []; b = m.copie(); b.garde((m.P[m.F, 1].min(1) < J['Head'][1] + .165) & ~((m.mat == 2) & (m.P[m.F, 1].min(1) > J['Head'][1] + .115)) & ~((m.P[m.F, 1].min(1) > .68) & (m.P[m.F, 1].max(1) < py + .06) & (np.abs(m.P[m.F, 0]).max(1) < .35))); Pc.append(Piece('corps', maillage=soude(b, .66), ferme=False, dens=1.05)); zz = np.linspace(0, .4, 200); cy = J['spine_03'][1]; nk = J['neck_01']; H = J['Head']
    # coiffe : crâne de cerf, bois et plumes
    c = H + [0, .165, .035]; cr = [('+', M(ell(c + [0, .015, -.03], (.102, .062, .112)), OSS)), ('+', M(tube([c + [0, .018, .04], c + [0, -.012, .115], c + [0, -.052, .175]], [.066, .048, .027], plat=((0, 1, 0), 1.25)), OSS), .02), ('-', ell(c + [.047, .002, .078], (.021, .017, .026), rot('y', 32)), .006, OSS + 10), ('-', ell(c + [-.047, .002, .078], (.021, .017, .026), rot('y', -32)), .006, OSS + 10), ('-', ell(c + [0, -.034, .182], (.010, .013, .03)), .004, OSS + 10), ('-', ell(c + [0, -.085, -.02], (.092, .085, .125)), .01)]
    for x in (1, -1): cr += [('+', M(tube([c + [x * .045, .055, -.045], c + [x * .115, .135, -.075], c + [x * .150, .245, -.050], c + [x * .115, .345, .005]], [.017, .0145, .011, .003]), OSS), .01), ('+', M(tube([c + [x * .118, .140, -.074], c + [x * .185, .165, -.035], c + [x * .205, .215, .005]], [.012, .009, .003]), OSS), .006), ('+', M(tube([c + [x * .148, .235, -.052], c + [x * .205, .275, -.060], c + [x * .225, .330, -.045]], [.010, .008, .003]), OSS), .006)]
    Pc.append(Piece('eq_coiffe', cr, 1500, .0046, poids=poids_rigide('Head'), dens=1.3))
    pl = []; rg = np.random.default_rng(5)
    for i, a in enumerate(np.linspace(-68, 68, 9)): R = rot('z', -a) @ rot('x', -28); L = .20 + .05 * math.cos(math.radians(a * 1.2)); pl.append(('+', plaque([(-.010, 0), (-.021, L * .35), (-.018, L * .8), (0, L), (.019, L * .78), (.020, L * .4), (.010, 0)], .0042, c + R @ [0, .055, -.085], R, m=TI2 if i % 2 else TIS), 0))
    Pc.append(Piece('eq_plumes', pl, 700, .0036, poids=poids_rigide('Head'), dens=1.))
    # mantelet de fourrure, collier de crocs, amulette
    ma = [('+', tube([nk + [0, .04, -.10], nk + [.12, .02, -.10], nk + [.20, -.02, -.03], nk + [.15, -.07, .07], nk + [.05, -.115, .115]], [.055, .062, .060, .045, .026], m=FOU)), ('+', cone_tissu(nk[1] + .02, nk[1] - .24, (.17, .12), (.29, .19), (0, -.05), 7, .016, .017, 180, .62, .05, 9, m=FOU), .02)]; Pc.append(Piece('eq_fourrure_col', toison(ma, .009), 1600, .0062, True, poids=deux(poids_segments({'spine_03': (J['spine_03'], nk), 'clavicle_l': (J['clavicle_l'], J['upperarm_l']), 'upperarm_l': (J['upperarm_l'] + [.05, 0, 0], J['lowerarm_l'])}, 3)), dens=.75))
    co = []; pts = []
    for t in np.linspace(-1, 1, 11): x = .125 * t; y = nk[1] - .085 - .085 * (1 - t * t); z = zz[np.argmax(ch.ech(0 * zz + x, 0 * zz + y, zz) > 0)]; pts.append(np.array([x, y, z + .012]))
    co += plus(M(tube(pts, .0065), COR)); co += [('+', M(cone(p + [0, .004, .004], p + [0, -.050 - .02 * (i == 5), .012], .0115, .0015), OSS), .002) for i, p in enumerate(pts) if i not in (0, 10)]; Pc.append(Piece('eq_collier', co, 800, .0036, poids=poids_rigide('spine_03'), dens=1.))
    yb = py + .085; ce = [('+', sangle(ch, (0, 1, .04), (0, yb, 0), .030, .012, .006, CUI, [-.3, yb - .1, -.3], [.3, yb + .1, .3])), ('+', sangle(ch, (0, 1, .04), (0, yb + .004, 0), .007, .019, .005, COR, [-.3, yb - .1, -.3], [.3, yb + .1, .3]), .002)]
    zc = zz[np.argmax(ch.ech(0 * zz, 0 * zz + yb, zz) > 0)] + .016
    for x in (.115, -.12, .155): ce += [('+', M(tube([(x, yb - .02, zc - .03 - abs(x) * .25), (x * 1.08, yb - .16, zc - .01 - abs(x) * .25)], .0045), COR)), ('+', M(ell((x * 1.08, yb - .185, zc - .01 - abs(x) * .25), (.024, .030, .022)), OSS if x < .12 else CUI), .003)]
    ce += [('+', M(cyl((0, yb, zc - .004), (0, yb, zc + .012), .044, ar=.005), OSS), .002), ('+', M(ell((0, yb, zc + .013), (.021, .021, .011)), LUE), .001)]; Pc.append(Piece('eq_ceinture', ce, 900, .0042, poids=poids_segments(segs_os(sq, ['pelvis', 'spine_01']), 5), dens=.9))
    o3 = (0, -.02); pa = [('+', cone_tissu(yb, .30, (.202, .160), (.265, .265), o3, 4, .008, .006, 0, .24, .05, 12, m=TIS)), ('+', cone_tissu(yb, .26, (.202, .160), (.265, .275), o3, 4, .008, .006, 180, .27, .05, 13, m=TIS)), ('+', cone_tissu(yb + .005, .58, (.186, .144), (.265, .225), o3, 8, .011, .010, None, None, .05, 14, m=CUI))]
    Pc.append(Piece('eq_pagne', pa, 1400, .0055, poids=poids_jupe(sq, py + .02, .10, .8, .3), dens=.8))
    for s, x in (('l', 1), ('r', -1)):
        g = [('+', manche(sq, s, ch, .52, .92, .007, .005, COR, .002)), ('+', manche(sq, s, ch, .60, .66, .013, .004, CUI), .002), ('+', manche(sq, s, ch, .78, .84, .013, .004, CUI), .002)]; Pc.append(Piece('eq_brassard_' + s, g, 380, .005, poids=poids_rigide('lowerarm_' + s), dens=.8))
        k = mel(J['calf_' + s], J['foot_' + s], .62); Pc.append(Piece('eq_fourrure_botte_' + s, toison([('+', tore(k + [0, .02, -.010], .062, (.026, .060), None, FOU))], .010), 380, .006, poids=poids_rigide('calf_' + s), dens=.7))
    # bâton-totem : crâne humain, cristal et plumes
    L = .95; st = [('+', M(tube([(0, -.68, 0), (.016, -.35, .006), (-.010, 0, 0), (.012, .4, -.006), (0, L, 0)], [.013, .0175, .0155, .018, .023]), BOI))]; cr, ma_ = crane(np.zeros(3), .78, oeil=0)
    st += [(o[0], M(bouge(o[1], np.eye(3), (0, 0, 0), (0, L + .075, .02)), OSS) if o[0] == '+' else bouge(o[1], np.eye(3), (0, 0, 0), (0, L + .075, .02)), *(o[2:3] if o[0] == '+' else [o[2], OSS + 10])) for o in deux_cotes(cr[:18])]
    st = [(o[0], bouge(o[1], rot('y', -90), (0, 0, 0)), *o[2:]) for o in st]
    for x in (1, -1): st += [('+', M(tube([(x * .05, L + .13, 0), (x * .125, L + .18, 0), (x * .145, L + .27, 0), (x * .10, L + .335, 0)], [.018, .015, .010, .002]), OSS), .006), ('+', plaque([(-.008, 0), (-.018, -.06), (-.013, -.14), (0, -.18), (.015, -.13), (.018, -.05), (.008, 0)], .004, (x * .032, L - .01, 0), rot('z', x * 16), m=TI2 if x > 0 else TIS), 0)]
    st += [('+', M(ell((0, L + .205, 0), (.030, .058, .030)), LUE), 0), ('+', M(cyl((0, L - .04, 0), (0, L + .01, 0), .030, ar=.005), COR), .002), ('+', M(cyl((0, -.06, 0), (0, .07, 0), .0215, ar=.005), CUI))]
    Pc.append(Piece('eq_baton', tiens(sq, st), 1500, .0046, poids=poids_rigide('hand_r'), dens=1.)); return Pc, sq
def peint_orc(s, pal):
    T = s.T; b = peau_orc(s, pal); P = T.P[b]
    if 'guerre' in pal:                                                             # peintures rituelles : bandes au visage, au torse et aux bras
        H, sp = T.sq['Head'], T.sq['spine_03']; n = bruit(P, 38, 3, 77) * .5; x, y = np.abs(P[:, 0]), P[:, 1]; v = lambda d, l: pas(np.abs(d) + n * .007, l, l * .55)
        t = v(x - .052, .011) * (y > H[1] + .02) * (y < H[1] + .125) * (P[:, 2] > .02); t = np.maximum(t, v(y - (H[1] + .018), .007) * (P[:, 2] > .05) * (x < .05)); t = np.maximum(t, np.max([v(y - (sp[1] - .02 - .045 * i) - x * .55, .011) for i in range(3)], 0) * (P[:, 2] > 0) * (x > .035) * (x < .17)); t = np.maximum(t, np.max([v(x - (T.sq['lowerarm_l'][0] - .05 - .045 * i), .012) for i in range(3)], 0)); s.pose(b, C(pal['guerre']) * (.85 + .3 * n)[:, None], .9, 0, .0002, t * .85 * pas(n, .45, .1))
    peint_equip(s, pal); k = s.masque('eq_'); q = k[T.id[k] == OSS + 10]; s.pose(q, C('#1a120d'), .95)
    q = k[T.id[k] == LUE + 5]; len(q) and s.pose(q, C('#1a120d'), .95)

# ───────────── Humains : corps du héros sur le squelette des tenues
def tete_heros(sq, e=1.04, cou=1.485):
    m, a = charge(HEROS); m.garde(m.P[m.F, 1].min(1) > cou); q = sq.copie(); return repose(m, a, q, {'neck_01': (1, 1, 1), 'spine_03': (.96, 1, .96), 'Head': (e, e, e)})
def mains_heros(sq, x=.66, e=1.12):
    """mains (et poignets) du héros, un peu grossies"""
    m, a = charge(HEROS); m.garde((m.mat == 2) & (np.abs(m.P[m.F, 0]).min(1) > x)); q = sq.copie(); X = {}
    for s in 'lr':
        X |= {'lowerarm_' + s: (1, 1, 1), 'hand_' + s: (e, e, e)}
        for n in [n for n in OS if n.endswith('_' + s) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb')]: q[n] = q['hand_' + s] + (a[n] - a['hand_' + s]) * e
    sq.p[:] = q.p; return repose(m, a, q, X)
def peau_heros(s, k, teinte=1.):
    T = s.T; b = k[T.mat[k] == 2]; s.source(b, TX_HER + 'T_Superhero_Male_Ligh.png', TX_HER + 'T_Superhero_Male_Normal.png', TX_HER + 'T_Superhero_Male_Roughness.png'); s.c[b] = s.c[b] * C(teinte if not np.isscalar(teinte) else [teinte] * 3); g = T.galbe[b]; s.c[b] = mel(s.c[b], s.c[b] * [.6, .45, .42], (pas(-g, .04, .45) * .6)[:, None])
    e = k[T.mat[k] == 1]; s.source(e, TX_OEIL + 'Brown.png'); s.r[e] = .25; c = k[T.mat[k] == 0]; s.c[c] = C('#2c1d14'); s.r[c] = .9
def bandit():
    m, sq = charge(PAYSAN); ma = mains_heros(sq, .50); te = tete_heros(sq); Pc = []; J = sq; py = J['pelvis'][1]; H = J['Head']
    v = m.copie(); Pc.append(Piece('paysan', maillage=soude(v, .72), ferme=False, dens=.95)); te_ = te.copie(); te_.garde(te.P[te.F, 1].min(1) < H[1] + .135); Pc.append(Piece('peau_tete', maillage=soude(te_, .55), ferme=False, dens=1.25)); Pc.append(Piece('peau_mains', maillage=soude(ma, .62), ferme=False, dens=.9))
    r, _ = charge(RODEUR, seul=('Male_Ranger_Head_Hood', 'Male_Ranger_Acc_Pauldron', 'Male_Ranger_Body_Belt_1.001')); Pc.append(Piece('rodeur', maillage=soude(r, .62), ferme=False, dens=1.05))
    k = np.abs(m.P[m.F, 1]).max(1) > 0; corps = ChampGrille(np.concatenate([m.P, te.P]), np.concatenate([m.F, te.F + len(m.P)]), .007, .08); t2 = te.copie(); t2.garde(te.mat == 2); ct = ChampGrille(t2.P, t2.F, .005, .06)
    # foulard : du nez au col, pointe sur la poitrine, nœud et pans dans la nuque
    a = groupe([ct.forme(.010, TIS, H + [-.13, -.12, -.16], H + [.13, .11, .16]), ell(H + [0, .040, .040], (.068, .070, .076), m=TIS)], .035, TIS); nez = H + [0, .088, .095]
    fo = [('+', inter(a, demi((0, 1, -.35), nez), .003)), ('+', M(tube([J['neck_01'] + [0, .035, -.078], J['neck_01'] + [.085, .030, -.030], J['neck_01'] + [.082, .012, .060], J['neck_01'] + [0, -.012, .108], J['neck_01'] + [-.082, .012, .060], J['neck_01'] + [-.085, .030, -.030], J['neck_01'] + [0, .035, -.078]], .026, plat=((0, 1, 0), 1.35)), TIS), .012),
          ('+', plaque([(-.082, .03), (.082, .03), (.055, -.05), (.004, -.150), (-.05, -.055)], .0055, J['neck_01'] + [0, -.012, .128], rot('x', 12), m=TIS, courbure=lambda x, y: -x * x * 3.2), .012), ('+', M(ell(J['neck_01'] + [0, .055, -.108], (.030, .024, .020)), TIS), .008)]
    fo += [('+', plaque([(-.018, 0), (.018, 0), (.030, -.13), (.004, -.17), (-.022, -.14)], .0045, J['neck_01'] + [x * .024, .050, -.118], rot('z', x * 14) @ rot('x', 10), m=TIS), .004) for x in (1, -1)]; fo.append(('d', lambda P: bruit(P, 24, 3, 7, (.5, 1.3, 1)) * .0045 + np.sin(P[:, 1] * 165 + bruit(P, 8, 2, 6) * 6) * .0026))
    Pc.append(Piece('eq_foulard', fo, 1500, .0042, poids=lambda P: np.where((P[:, 1] > H[1] + .012)[:, None], poids_rigide('Head')(P), poids_segments({'neck_01': (J['neck_01'], H), 'spine_03': (J['spine_03'], J['neck_01']), 'Head': (H + [0, .03, 0], H + [0, .1, 0])}, 3)(P)), dens=1.2))
    # ceinturon, bourses, dague au côté, bandes aux poignets
    yb = py + .10; B = [-.3, yb - .16, -.3], [.3, yb + .14, .3]; ce = [('+', sangle(corps, (.10, 1, .03), (0, yb, 0), .024, .008, .005, CUI, *B)), ('+', sangle(corps, (-.22, 1, 0), (0, yb - .045, 0), .013, .012, .004, CUI, *B), .001)]; zz = np.linspace(0, .4, 200); zc = zz[np.argmax(corps.ech(0 * zz, 0 * zz + yb, zz) > 0)]
    ce += [('+', moins(M(boite((0, yb, zc + .014), (.030, .029, .006), None, .006), LAI), boite((0, yb, zc + .016), (.017, .016, .02), None, .003), .002), .001), ('+', M(boite((.145, yb - .058, .075), (.034, .038, .021), rot('y', 48), .014), CUI), .004), ('+', M(boite((.147, yb - .038, .078), (.036, .017, .023), rot('y', 48), .012), CUI), .002), ('+', M(boule((.163, yb - .046, .093), .007), LAI), .001), ('+', M(ell((-.165, yb - .055, .045), (.030, .038, .026)), CUI), .003), ('+', M(cyl((-.163, yb - .018, .046), (-.163, yb - .008, .046), .016, ar=.003), COR), .002)]
    d = np.array([-.175, yb - .04, -.055]); Rd = rot('x', -24) @ rot('z', 6); ce += [('+', M(boite(d + Rd @ [0, -.10, 0], (.013, .115, .022), Rd, .006), CUI)), ('+', M(cyl(d + Rd @ [0, .015, 0], d + Rd @ [0, .105, 0], .0125, ar=.004), COR)), ('+', M(boule(d + Rd @ [0, .115, 0], .017), LAI), .003), ('+', M(boite(d + Rd @ [0, .012, 0], (.011, .008, .040), Rd, .004), LAI), .002)]
    Pc.append(Piece('eq_ceinture', ce, 1400, .0042, poids=poids_segments(segs_os(sq, ['pelvis', 'spine_01']), 5), dens=1.))
    cm = ChampGrille(np.concatenate([m.P, ma.P]), np.concatenate([m.F, ma.F + len(m.P)]), .006, .06)
    for s in 'lr': Pc.append(Piece('eq_bande_' + s, [('+', manche(sq, s, cm, .28, .97, .006, .0045, TI2, .002)), ('d', lambda P: np.sin((np.abs(P[:, 0]) + P[:, 1] * .55 + P[:, 2] * .2) * 260) * .0016 + bruit(P, 30, 2, 4) * .002)], 480, .0046, poids=poids_rigide('lowerarm_' + s), dens=.85))
    # sabre court à lame courbe
    L = .60; ys = np.linspace(0, 1, 8); x0 = lambda t: -.075 * t ** 2; dos = [(x0(t) + .017 + .012 * t, .07 + L * t) for t in ys[:-1]]; fil = [(x0(t) - .019 - .014 * math.sin(t * 2.6), .07 + L * t) for t in ys[:-1]]; la = plaque(dos + [(x0(1) - .012, .07 + L)] + fil[::-1], .0062, (0, 0, 0), m=MET, pente=.36)
    sa = plus(la, M(tube([(-.055, .085, 0), (-.03, .062, 0), (0, .058, 0), (.045, .062, 0), (.066, .040, 0)], [.010, .0085, .0115, .0085, .010]), LAI), M(tube([(-.045, .062, 0), (-.062, 0, 0), (-.030, -.068, 0)], .0062), LAI), M(cyl((0, -.072, 0), (0, .055, 0), .0135, ar=.003), COR), M(ell((-.004, -.084, 0), (.020, .017, .016)), LAI), k=.002)
    Pc.append(Piece('eq_sabre', tiens(sq, sa), 560, .0040, poids=poids_rigide('hand_r'), dens=1.05)); return Pc, sq
def peint_bandit(s, pal):
    T = s.T; k = s.masque('paysan'); s.source(k, TX_PAY + pal['paysan'] + 'BaseColor.png', TX_PAY + 'Normal.png', TX_PAY + 'ORM.png'); k2 = s.masque('rodeur'); s.source(k2, TX_ROD + pal['rodeur'] + 'BaseColor.png', TX_ROD + 'Normal.png', TX_ROD + 'ORM.png')
    for q, vire_ in ((k, pal.get('vire', (1, 1, 1))), (k2, pal.get('vire2', (1, 1, 1)))): g = T.galbe[q]; n = bruit(T.P[q], 8, 4, 3); s.c[q] = s.c[q] * np.array(vire_, f32); s.c[q] = mel(s.c[q], s.c[q] * [.5, .44, .42], (pas(-g, .04, .5) * .5 + pas(n, .08, .4) * .38 + pas(T.P[q][:, 1], .45, .05) * .4).clip(0, .8)[:, None]); s.c[q] = mel(s.c[q], s.c[q] * 1.35 + .03, (pas(g, .15, .6) * .45)[:, None])
    k2 = k2[(T.P[k2, 1] > T.sq['Head'][1] - .1) & (np.abs(T.P[k2, 0]) < .16)]; l = s.c[k2].mean(1, keepdims=True); s.c[k2] = C(pal['capuche']) * (l / l.mean()) ** .8
    peau_heros(s, s.masque('peau_'), pal.get('peau', 1.)); k = s.masque('peau_tete'); k = k[T.mat[k] == 2]; q = T.P[k] - T.sq['Head']; t = pas(np.abs(q[:, 1] - .105) + bruit(T.P[k], 30, 2, 8) * .01, .034, .018) * pas(q[:, 2], .02, .06) * .72; s.c[k] = mel(s.c[k], C('#231a18'), t[:, None])       # suie autour des yeux
    peint_equip(s, pal)

def cultiste():
    m, sq = charge(PAYSAN); ma = mains_heros(sq, .60); Pc = []; J = sq; py = J['pelvis'][1]; H = J['Head']; v = m.copie(); v.garde(m.mat == 2); Pc.append(Piece('paysan', maillage=soude(v, .6), ferme=False, dens=.7)); Pc.append(Piece('peau_mains', maillage=soude(ma, .7), ferme=False, dens=.95))
    # robe longue, chasuble brodée, mantelet à pointes
    Pc.append(Piece('eq_robe', [('+', cone_tissu(1.15, .055, (.168, .142), (.285, .290), (0, -.02), 10, .018, .006, None, None, .035, 21, .85))], 2200, .006, poids=poids_jupe(sq, 1.05, .10, .9, .55), dens=.8))
    ch = [('+', cone_tissu(1.165, .22, (.184, .162), (.275, .325), (0, -.02), 3, .007, .006, 0, .20, .012, 22, m=TI2)), ('+', cone_tissu(1.165, .22, (.184, .162), (.275, .330), (0, -.02), 3, .007, .006, 180, .22, .012, 23, m=TI2)), ('+', M(tore((0, 1.135, -.02), .176, (.016, .026), rot('x', 3), ech=(1.04, .90)), COR), .003), ('+', M(tube([(.05, 1.13, .150), (.062, .98, .192), (.056, .84, .215)], .0085), COR), .004), ('+', M(ell((.056, .815, .218), (.017, .032, .016)), COR), .004), ('+', M(tube([(-.02, 1.13, .158), (-.032, 1.02, .19), (-.028, .92, .205)], .0085), COR), .004), ('+', M(ell((-.028, .895, .208), (.017, .032, .016)), COR), .004)]
    Pc.append(Piece('eq_chasuble', ch, 1500, .0055, poids=poids_jupe(sq, 1.06, .10, .9, .55), dens=.9))
    co = coque(ell((0, 1.35, -.025), (.180, .30, .148)), .006, [((0, -1, 0), (0, 1.13, 0)), ((0, 1, 0), (0, 1.52, 0))], .002, .012, TIS); Pc.append(Piece('eq_corsage', [('+', co), ('d', lambda P: bruit(P, 20, 2, 3, (1, .35, 1)) * .005)], 900, .0055, poids=poids_segments(segs_os(sq, ['spine_01', 'spine_02', 'spine_03']), 4), dens=.75))
    mt, P3 = mantelet(sq, 1.20, .37, .055, (.226, .31, .192)); Pc.append(Piece('eq_mantelet', [('+', mt)], 1700, .0055, poids=deux(poids_segments(P3, 3)), dens=1.))
    # capuche pointue et masque de laiton
    c = H + [0, .115, -.025]; ca = coque(groupe([ell(c, (.135, .155, .150)), cone(c + [0, .075, -.03], c + [0, .235, -.13], .095, .012), ell(c + [0, -.15, -.01], (.145, .10, .135))], .06), .0065, [((0, 0, 1), c + [0, 0, .128]), ((0, -1, 0), c + [0, -.22, 0])], .004, .014, TIS); ca = moins(ca, ell(c + [0, -.030, .16], (.098, .135, .12)), .008); Pc.append(Piece('eq_capuche', [('+', ca), ('d', lambda P: bruit(P, 14, 2, 8, (1, .5, 1)) * .006)], 1300, .005, poids=lambda P: np.where((P[:, 1] > H[1] + .03)[:, None], poids_rigide('Head')(P), .5 * poids_rigide('Head')(P) + .5 * poids_rigide('spine_03')(P)), dens=1.05))
    f = c + [0, -.028, .055]; mk = [('+', coque(ell(f, (.082, .118, .078)), .005, [((0, 0, -1), f + [0, 0, .008])], .002, .010, LAI)), ('+', M(tube([f + [0, .085, .055], f + [0, .02, .084], f + [0, -.028, .090]], [.007, .009, .013]), LAI), .010), ('+', M(tube([f + [.012, .030, .083], f + [.040, .040, .068], f + [.068, .030, .040]], .0075), LAI), .006), ('+', M(tube([f + [-.012, .030, .083], f + [-.040, .040, .068], f + [-.068, .030, .040]], .0075), LAI), .006)]
    for x in (1, -1): mk += [('-', ell(f + [x * .032, .012, .080], (.020, .0085, .03), rot('z', x * 14) @ rot('y', x * 22)), .002, LUE)] + [('+', M(tube([f + [x * (.018 + .017 * i), -.030, .076 - .010 * i], f + [x * (.014 + .015 * i), -.085, .062 - .009 * i]], .0038), LAI), .003) for i in range(3)]
    mk += [('-', boite(f + [0, -.062, .08], (.0026, .024, .03), None, .001), .001, CUI)] + [('+', M(ell(f + [x * .030, .012, .058], (.018, .010, .008)), LUE), 0) for x in (1, -1)]
    cr = f + [0, .074, .058]; mk += [('+', plaque([(math.sin(a) * .036, -math.cos(a) * .036) for a in np.linspace(-2.45, 2.45, 13)] + [(math.sin(a) * .023, -math.cos(a) * .023 + .009) for a in np.linspace(2.25, -2.25, 11)], .008, cr, rot('x', -36), m=LAI, pente=.6), .002), ('+', M(ell(cr + [0, .008, .004], (.0085, .0085, .007)), LUE), .001)]
    Pc.append(Piece('eq_masque', mk, 1500, .0036, poids=poids_rigide('Head'), dens=1.6))
    for s, x in (('l', 1), ('r', -1)):
        A, U, W = J['lowerarm_' + s], J['upperarm_' + s], J['hand_' + s]; g = coque(tube([U + [-x * .02, 0, 0], A, mel(A, W, .85) + [0, -.050, 0]], [.074, .068, .105], plat=((0, 0, 1), .72)), .006, [((x, 0, 0), mel(A, W, .80)), ((-x, 0, 0), U + [-x * .01, 0, 0])], .004, .016, TIS); Pc.append(Piece('eq_manche_' + s, [('+', g), ('d', lambda P: bruit(P, 16, 2, 5, (.5, 1, 1)) * .007)], 720, .0055, poids=poids_segments({'upperarm_' + s: (U, A), 'lowerarm_' + s: (A, W)}, 5), dens=.75))
        Pc.append(Piece('eq_poignet_' + s, [('+', M(tube([mel(A, W, .55), W + [-x * .005, 0, 0]], [.040, .034], lisse=1), CUI))], 160, .005, poids=poids_rigide('lowerarm_' + s), dens=.5))
    # kriss rituel
    L = .46; ys = np.linspace(0, 1, 19); on = lambda t: .012 * math.sin(t * 15) * (1 - t * .5); dr = [(on(t) + .021 * (1 - t * .75), .065 + L * t) for t in ys[:-1]]; ga = [(on(t) - .021 * (1 - t * .75), .065 + L * t) for t in ys[:-1]]; k = plus(plaque(dr + [(on(1), .065 + L)] + ga[::-1], .0062, (0, 0, 0), m=MSO, pente=.42), M(tube([(-.062, .100, 0), (-.046, .066, 0), (0, .056, 0), (.046, .066, 0), (.062, .100, 0)], [.004, .009, .0125, .009, .004]), LAI), M(cyl((0, -.068, 0), (0, .052, 0), .013, ar=.003), CUI), M(ell((0, -.084, 0), (.017, .020, .017)), LUE), M(tore((0, -.070, 0), .014, .005), LAI), k=.002)
    Pc.append(Piece('eq_kriss', tiens(sq, k), 640, .0038, poids=poids_rigide('hand_r'), dens=1.1)); return Pc, sq
def peint_cultiste(s, pal):
    T = s.T; k = s.masque('paysan'); s.source(k, TX_PAY + 'BaseColor.png', TX_PAY + 'Normal.png', TX_PAY + 'ORM.png'); s.c[k] *= .5; peau_heros(s, s.masque('peau_'), (.80, .72, .72)); peint_equip(s, pal)
    # galons dorés : bords de la chasuble, du mantelet, du bas de la robe ; signe du croissant
    P = T.P; or_ = pal['galon']; n = bruit(P, 60, 2, 40)
    def galon(k, t): metal(s, k[t > .5], or_, '#ffe6a0', '#3a2408', '#5a3a14', .3, .55, .45, 9); s.h[k] += t * .0008
    k = s.masque('eq_chasuble', id=[TI2]); q = P[k]; dy = (1.165 - q[:, 1]) / (1.165 - .22); l = np.where(q[:, 2] > 0, .10, .11) * (1 - .25 * dy); hz = np.where(q[:, 2] > 0, .1, .11); a = np.abs(np.arctan2(q[:, 0], np.abs(q[:, 2] + .02))) * .33; d = l - a; galon(k, ((d > .010) & (d < .022) | (np.abs(q[:, 1] - .262) < .008)).astype(f32))
    c = np.stack([q[:, 0], q[:, 1] - .62], 1); r = np.hypot(c[:, 0], c[:, 1]); r2 = np.hypot(c[:, 0], c[:, 1] - .022); g = ((r < .052) & (r2 > .042) | (np.hypot(c[:, 0], c[:, 1] - .022) < .013) | (np.abs(c[:, 0]) < .0035) & (c[:, 1] < -.06) & (c[:, 1] > -.20)) & (q[:, 2] > 0); galon(k, g.astype(f32))
    k = s.masque('eq_mantelet'); q = P[k]; b = bord_mantelet(T.sq, 1.20, .37, .055)(q[:, 0], q[:, 1], q[:, 2]); galon(k, ((b > .012) & (b < .027)).astype(f32))
