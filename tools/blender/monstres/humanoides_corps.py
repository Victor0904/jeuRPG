# Monstres resculptés : le corps du héros devient un champ de distance que l'on creuse, étire et recouvre.
from humanoides_vivants import *

LG = ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot']
def corps(prop=None, X=None, vx=.005, doigts=1.):
    """corps du héros aux proportions voulues. prop : fonction qui déplace les articulations ; X : échelles par os (côté gauche recopié à droite)"""
    m, a = charge(HEROS); m.garde(m.mat > 0); q = a.copie(); prop and prop(q); E = {}
    for n, v in (X or {}).items():
        if n in LG: E[n + '_l'] = E[n + '_r'] = v
        else: E[n] = v
    for s in 'lr':
        for n in [n for n in OS if n.endswith('_' + s) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb')]: q[n] = q['hand_' + s] + (a[n] - a['hand_' + s]) * E.get('hand_' + s, (1, 1, 1)); E.setdefault(n, tuple(np.array(E.get('hand_' + s, (1, 1, 1))) * [1, doigts, doigts]))
    m = repose(m, a, q, E); w = soude_simple(m); return m, q, ChampGrille(w.P, w.F, vx, .09)
def soude_simple(m): _, i0, inv = np.unique(m.P.round(5), axis=0, return_index=True, return_inverse=True); return Maillage(m.P[i0], inv.ravel()[m.F], m.W[i0])
def trous(seuil=.25, freq=9, graine=0, et=(1, 1, 1), force=.05): return ('d', lambda P: force * pas(bruit(P, freq, 3, graine, et), seuil, seuil + .10))
def devant(ch, y, x=0.): z = np.linspace(0, .5, 400); return z[np.argmax(ch.ech(0 * z + x, 0 * z + y, z) > 0)]
def habit(ch, off, ep, y0, y1, xm=9, m=TIS, d=(0, 0, 0)):
    """vêtement moulé entre deux hauteurs, |x| < xm"""
    a = ch.forme(off, m); return Forme(lambda x, y, z: np.maximum.reduce(np.broadcast_arrays(np.abs(a.f(x, y, z)) - ep, y0 - y, y - y1, np.abs(x) - xm)), a.lo, a.hi, m)

# ───────────── Zombie : chairs ouvertes, haillons
def zombie():
    def prop(q): q.decale('neck_01', [0, -.012, .022]); q.decale('Head', [0, -.012, .028]); q.etire2('upperarm', .97); q.etire2('hand', 1.03)
    m, sq, ch = corps(prop, {'spine_01': (.92, 1, .98), 'spine_02': (.94, 1, .92), 'spine_03': (.94, 1, .93), 'neck_01': (.78, 1, .80), 'Head': (1.04, 1.04, 1.04), 'upperarm': (1, .80, .80), 'lowerarm': (1, .84, .84), 'hand': (1.18, 1.05, 1.10), 'thigh': (.86, 1, .86), 'calf': (.84, 1, .84), 'foot': (1.05, 1, 1.08)}); J = sq; H = J['Head']; W = poids_corps(m); Pc = []
    b = [('+', ch.forme(0, 0))]
    # visage : orbites profondes, joues creuses, nez rongé, bouche béante, joue droite arrachée
    h = lambda x, y, z: H + [x * 1.04, y * 1.04, z * 1.04]
    for x in (1, -1): b += [('-', ell(h(x * .033, .098, .098), (.0205, .0165, .030)), .010, 1), ('-', ell(h(x * .070, .045, .060), (.020, .032, .030)), .022), ('-', ell(h(x * .084, .105, .035), (.014, .028, .03)), .018), ('+', M(boule(h(x * .032, .094, .070), .0150), 4), .001), ('+', tube([h(x * .010, .108, .098), h(x * .034, .1165, .094), h(x * .060, .112, .070)], [.0085, .0105, .007]), .008)]
    b += [('-', ell(h(0, .060, .125), (.0105, .012, .020)), .005, 1), ('-', ell(h(.004, .022, .105), (.030, .0165, .042), rot('z', 7)), .006, 1), ('-', ell(h(-.048, .030, .075), (.024, .022, .030)), .006, 2)]
    for i in range(6): a = math.radians(-62 + 20 * i); b += [('+', M(ell(h(math.sin(a) * .028, .034 - .001 * i, .060 + math.cos(a) * .031), (.0052, .0085, .0045), rot('y', -62 + 20 * i)), 3), .001), ('+', M(ell(h(math.sin(a) * .027 + .003, .008, .058 + math.cos(a) * .030), (.005, .0075, .0045), rot('y', -62 + 20 * i)), 3), .001)]
    # flanc gauche ouvert sur les côtes, épaule mordue, avant-bras droit décharné, plaie à la cuisse
    f = np.array([.098, 1.225, .055]); b += [('-', ell(f, (.052, .072, .058), rot('y', 40)), .008, 2)]
    for i in range(4): y = 1.268 - .030 * i; b += [('+', M(tube([(.030, y - .010, .098 - .004 * i), (.075, y, .088 - .003 * i), (.118, y + .012, .048), (.132, y + .020, .000)], [.0068, .0078, .0072, .006]), 3), .003)]
    b += [('-', ell(J['upperarm_l'] + [-.012, .070, .012], (.040, .030, .036)), .008, 2)]; A, B = J['lowerarm_r'], J['hand_r']; b += [('-', tube([mel(A, B, .30) + [0, .010, .012], mel(A, B, .72) + [0, .012, .010]], [.030, .026], lisse=1), .010, 2)]
    b += [('+', M(tube([mel(A, B, .05) + [0, y, z], mel(A, B, .5) + [0, y * 1.5, z * 1.4], mel(A, B, .98) + [0, y, z]], [.0095, .0075, .0105]), 3), .002) for y, z in ((.006, .010), (.002, -.010))]; b += [('-', ell(J['thigh_r'] + [-.020, -.27, .075], (.030, .055, .025), rot('z', 15)), .008, 2)]
    b += [('d', lambda P: bruit(P, 24, 3, 3) * .0032 + bruit(P, 9, 3, 4, (1, .5, 1), True).clip(.5, 1) * -.003)]
    Pc.append(Piece('corps', b, 8600, .0052, poids=W, dens=1.05, box=boite_corps(m)))
    # cheveux filasses
    ch_ = []; rg = np.random.default_rng(3)
    for i in range(15): a = rg.uniform(1.2, 5.1); e = rg.uniform(.6, 1.05); q = h(math.sin(a) * .066, .155 + rg.uniform(-.02, .035), -.010 + math.cos(a) * .078); r = np.array([math.sin(a), 0, math.cos(a)]); ch_ += [('+', tube([q, q + r * .018 + [0, -.035 * e, 0], q + r * .022 + [rg.uniform(-.01, .01), -.10 * e, 0], q + r * .012 + [rg.uniform(-.015, .015), -.155 * e, 0]], [.011, .012, .009, .0015], m=FOU, plat=(r, .45)), .003)]
    Pc.append(Piece('eq_cheveux', ch_, 900, .0040, poids=poids_rigide('Head'), dens=.8))
    # haillons : chemise ouverte au flanc, pantalon déchiré, corde
    U = J['upperarm_l'][0]; che = [('+', habit(ch, .012, .0042, 1.03, 1.50, U + .115)), ('-', ell(f + [.012, 0, .01], (.082, .105, .09), rot('y', 40)), .012), ('-', ell(J['upperarm_l'] + [-.03, .06, .01], (.075, .07, .09)), .012), ('-', ell((0, 1.50, .10), (.045, .10, .10)), .012), trous(.36, 10, 5, (1, .55, 1)), ('d', lambda P: (bruit(P, 17, 2, 6, (1, .3, 1)) + .4) * .006 - .010 * pas(P[:, 1], 1.12, 1.02))]
    Pc.append(Piece('eq_chemise', che, 2300, .0052, poids=W, dens=.85)); py = J['pelvis'][1]
    pa = [('+', habit(ch, .012, .0045, .20, py + .10, .30, TI2)), ('-', boite((0, py - .52, 0), (.007, .40, .3)), .008), ('-', ell(J['calf_l'] + [.01, -.02, .06], (.05, .07, .06)), .01), ('-', ell(J['thigh_r'] + [-.020, -.27, .10], (.055, .085, .06)), .01), ('-', boite((-.15, .27, 0), (.14, .13, .2), rot('z', 14)), .02), trous(.33, 9, 9, (1, .5, 1)), ('d', lambda P: (bruit(P, 15, 2, 7, (1, .35, 1)) + .35) * .007 - .012 * pas(P[:, 1], .50, .30))]
    Pc.append(Piece('eq_pantalon', pa, 2300, .0055, poids=W, dens=.85)); Pc.append(Piece('eq_corde', [('+', sangle(ch, (.06, 1, .05), (0, py + .085, 0), .013, .018, .006, COR, [-.3, py - .05, -.3], [.3, py + .2, .3])), ('+', M(tube([(.03, py + .08, devant(ch, py + .08) + .022), (.045, py - .02, devant(ch, py) + .035), (.040, py - .13, devant(ch, py) + .038)], [.011, .009, .011]), COR), .004)], 500, .0048, poids=poids_segments(segs_os(sq, ['pelvis', 'spine_01']), 5), dens=.7)); return Pc, sq
def boite_corps(m): return m.P.min(0) - .03, m.P.max(0) + .03
def peint_zombie(s, pal):
    T = s.T; k = s.masque('corps'); P = T.P[k]; peau(s, k, **pal['peau']); n1, n2 = bruit(P, 6, 4, 60), bruit(P, 28, 3, 61); H = T.sq['Head']
    bl = pas(n1 + .12 * n2, .14, .42) * .65; s.c[k] = mel(s.c[k], C(pal['bleu']), bl[:, None]); ex = np.maximum(pas(np.abs(P[:, 0]), .62, .95), pas(P[:, 1], .28, .02)) * .75; s.c[k] = mel(s.c[k], s.c[k] * C(pal['bout']) * 1.6, ex[:, None])
    d2 = np.minimum.reduce([np.linalg.norm((P - c) / r, axis=1) for c, r in (((.098, 1.225, .065), .075), (T.sq['upperarm_l'] + [-.012, .06, .012], .055), (mel(T.sq['lowerarm_r'], T.sq['hand_r'], .5), .095), (T.sq['thigh_r'] + [-.02, -.27, .07], .062), (H + [-.05, .032, .085], .036))]); sg = pas(d2 + n2 * .16, 1.25, .85) * .75; s.c[k] = mel(s.c[k], C(pal['sang']) * (.8 + .4 * n2)[:, None], sg[:, None]); s.r[k] = s.r[k] - .22 * sg
    f = s.doux([2], 1, ['corps'])[k]; fi = bruit(P, 45, 2, 62, (.5, 2.2, 1), True); s.pose(k, mel(C(pal['chair']) * .7, C(pal['chair']) * 1.5, pas(fi, .5, .95)[:, None]), .42, 0, fi * .0014, f); t = s.doux([1], 1, ['corps'])[k]; s.pose(k, C('#1c0d0c'), .7, 0, 0, t)
    q = k[T.id[k] == 3]; os_(s, q, '#cdb98a', '#8a6d42', '#3a2115', 1.2); q = k[T.id[k] == 4]; s.pose(q, C(pal['oeil']) * .85, .3); r = T.P[q] - (H + np.array([0, .0998, .0759])); a = np.hypot(np.abs(r[:, 0]) - .0345, r[:, 1]); s.c[q] = mel(s.c[q], s.c[q] * [.62, .55, .42], pas(a, .0075, .004)[:, None]); s.lueur(q, C(pal['oeil']), .5 * pas(a, .012, .003))
    oe = H + np.array([.033, .098, .092]) * 1.04; a = np.linalg.norm((np.c_[np.abs(P[:, 0]), P[:, 1:]] - oe) / [1.25, 1, 1.2], axis=1); s.c[k] = np.where((T.id[k] == 4)[:, None], s.c[k], mel(s.c[k], C('#2a1512'), (pas(a + n2 * .006, .044, .018) * .88)[:, None])); lv = np.linalg.norm((P - H - np.array([0, .022, .098])) / [1.5, 1, 1.2], axis=1); s.c[k] = mel(s.c[k], C(pal['sang']) * .8, (pas(lv + n2 * .008, .040, .018) * .7)[:, None])
    peint_equip(s, pal)

# ───────────── Momie : bandelettes sculptées, parures funéraires
def bandes(P, sq, w=.040, h=.0062):
    """relief de bandelettes enroulées : dents de scie obliques autour de chaque membre ; rend aussi le numéro et la phase de bande"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; U, T_, H = sq['upperarm_l'], sq['thigh_l'], sq['Head']; n = bruit(P, 5, 3, 21); g = np.sign(P[:, 0])
    bras, tete, jambe = x > U[0] - .02, y > sq['neck_01'][1] + .015, (y < T_[1] - .06); out = np.zeros(len(P)), np.zeros(len(P)); ph = np.zeros((2, len(P)))
    for j, (inc, ec) in enumerate(((.55, 1.), (-.75, 1.12))):
        a = np.arctan2(z - U[2], y - U[1]); v = np.where(bras, x + inc * .5 * w * np.sin(a + j * 2) * 1.8, 0.); c = np.where(jambe, T_[0], 0); a2 = np.arctan2(x - c, z + .02); v = np.where(~bras, y + inc * np.where(tete, .9, np.where(jambe, .7, 1.5)) * w * np.sin(a2 * g * np.where(jambe, 1, 1) + j * 1.7) * 1.7, v); ph[j] = (v + n * .012) / (w * ec * np.where(tete, .72, 1))
    f = ph - np.floor(ph); dent = f ** 1.6 * pas(f, 1., .93); sel = pas(bruit(P, 6.5, 2, 22), -.03, .03); d = mel(dent[0], dent[1], sel); num = np.where(sel > .5, np.floor(ph[1]) + 500, np.floor(ph[0])); return d * h + sel * .003, num, np.where(sel > .5, f[1], f[0])
def momie():
    def prop(q): q.decale('Head', [0, -.005, .015])
    m, sq, ch = corps(prop, {'spine_01': (.88, 1, .90), 'spine_02': (.92, 1, .90), 'spine_03': (.98, 1, .94), 'neck_01': (.86, 1, .88), 'Head': (1.02, 1.02, 1.0), 'upperarm': (1, .84, .84), 'lowerarm': (1, .90, .90), 'hand': (1.10, 1.12, 1.12), 'thigh': (.90, 1, .90), 'calf': (.92, 1, .92), 'foot': (1.10, 1.1, 1.06)}, doigts=1.1); J = sq; H = J['Head']; W = poids_corps(m); Pc = []; e = 1.02; h = lambda x, y, z: H + [x * e, y * e, z * e]
    b = [('+', ch.forme(.004, 0)), ('+', ell(h(0, .105, .010), (.083, .108, .098)), .03)]
    b += [('d', lambda P: -bandes(P, sq)[0] + bruit(P, 20, 2, 8) * .0018)]
    b += [('-', tube([h(-.062, .100, .080), h(-.030, .096, .108), h(.012, .099, .114), h(.058, .108, .088)], [.010, .0165, .0165, .010], plat=((0, 1, 0), .9)), .003, 1)] + [('+', M(boule(h(x * .031, .098, .083), .0105), 4), .001) for x in (1, -1)]
    b += [('-', ell(h(-.012, .028, .112), (.024, .011, .03), rot('z', -10)), .003, 1), ('-', ell((-.075, 1.20, .10), (.040, .058, .05), rot('z', 18)), .005, 2), ('-', ell(J['lowerarm_l'] + [.09, .02, .03], (.055, .028, .03)), .005, 2), ('-', ell(J['calf_r'] + [-.01, -.15, .05], (.030, .070, .03)), .005, 2)]
    b += [('+', M(tube([(-.035, y - .008, .078), (-.075, y, .070), (-.112, y + .012, .040)], .0068), 3), .003) for y in (1.225, 1.197, 1.169)] + [('+', M(tube([J['lowerarm_l'] + [.02, .004, .010], J['lowerarm_l'] + [.18, .006, .010]], .009), 3), .003), ('+', M(tube([J['calf_r'] + [-.01, -.05, .014], J['calf_r'] + [-.01, -.26, .010]], .0115), 3), .003)]
    Pc.append(Piece('corps', b, 9200, .0050, poids=W, dens=1.05, box=boite_corps(m)))
    # bandelettes défaites
    rg = np.random.default_rng(8); l = []; att = [(J['lowerarm_l'] + [.03, -.030, 0], .26), (J['lowerarm_l'] + [.17, -.026, .01], .17), (J['lowerarm_r'] + [-.06, -.030, 0], .31), (J['hand_r'] + [.03, -.02, 0], .18), (J['upperarm_l'] + [.10, -.04, -.01], .20)]
    for i, (q, L) in enumerate(att): l.append((q, L, ('lowerarm_' if i < 4 else 'upperarm_') + ('l' if q[0] > 0 else 'r')))
    l += [(h(.055, .125, -.085), .30, 'Head'), (h(-.030, .090, -.098), .22, 'Head'), (np.array([.09, 1.30, -.125]), .30, 'spine_03')]
    for i, (q, L, o) in enumerate(l):
        w = rg.uniform(-.02, .02, 2); v = np.array([np.sign(q[0]) * .92, -.38, 0]) if 'arm' in o else np.array([0, -1., -.16]); n = np.array([.38 * np.sign(q[0]), .92, 0]) if 'arm' in o else np.array([0, 0, 1.])
        Pc.append(Piece(f'eq_bande_{i}', [('+', tube([q - v * .02, q + v * L * .3 - n * .012, q + v * L * .65 + [0, w[0], w[1]], q + v * L + [0, w[1], w[0] * 2]], [.0165, .017, .0155, .012], m=TIS, plat=(n, .24))), ('d', lambda P: bruit(P, 45, 2, 9) * .002)], 110, .0036, poids=poids_rigide(o), dens=.7))
    # parures : gorgerin, ceinture au scarabée et tablier, bracelets, uræus
    N = J['neck_01']; go = ch.forme(.016, LAI, [-.24, 1.30, -.22], [.24, 1.56, .22]); ray = lambda x, y, z: np.sqrt(x * x + (y - N[1] - .02) ** 2 * 1.25 + (z + .02) ** 2 * .35); g = Forme(lambda x, y, z: np.maximum(np.abs(go.f(x, y, z)) - .0055 - .003 * np.abs(np.sin(ray(x, y, z) * 118)), np.maximum(ray(x, y, z) - .175, .080 - ray(x, y, z))), go.lo, go.hi, LAI); Pc.append(Piece('eq_gorgerin', [('+', g)], 1300, .0046, poids=W, dens=1.15))
    py = J['pelvis'][1]; yb = py + .09; zc = devant(ch, yb); B = [-.3, yb - .1, -.3], [.3, yb + .1, .3]; ce = [('+', sangle(ch, (0, 1, .04), (0, yb, 0), .026, .014, .006, LAI, *B)), ('+', M(ell((0, yb, zc + .024), (.030, .036, .014)), LUE), .002), ('+', M(tore((0, yb, zc + .020), .033, .006, rot('x', 90), ech=(1, 1.16)), LAI), .002)]
    for x in (1, -1): ce += [('+', M(tube([(x * .030, yb + .012, zc + .020), (x * .068, yb + .040, zc + .012), (x * .098, yb + .028, zc - .008), (x * .072, yb + .002, zc + .010), (x * .034, yb - .012, zc + .018)], [.008, .010, .005, .009, .007], plat=((0, 0, 1), .6)), LAI), .003)]
    Pc.append(Piece('eq_ceinture', ce, 1000, .0040, poids=poids_segments(segs_os(sq, ['pelvis', 'spine_01']), 5), dens=1.))
    ta = [('+', cone_tissu(yb - .005, .52, (.166, .150), (.19, .225), (0, -.03), 3, .006, .0055, 0, .15, .03, 31, m=TI2)), ('+', cone_tissu(yb - .005, .56, (.166, .150), (.19, .215), (0, -.03), 3, .006, .0055, 180, .18, .05, 32, m=TI2)), ('+', cone_tissu(yb - .005, .74, (.160, .144), (.20, .18), (0, -.03), 7, .008, .0055, None, None, .05, 33, m=TIS))]; Pc.append(Piece('eq_tablier', ta, 1100, .0050, poids=poids_jupe(sq, py + .05, .10, .75, .25), dens=.9))
    cb = ch
    for s, x in (('l', 1), ('r', -1)): Pc.append(Piece('eq_bracelet_' + s, [('+', manche(sq, s, cb, .74, .97, .013, .005, LAI, .004))], 240, .0048, poids=poids_rigide('lowerarm_' + s), dens=.8))
    c = h(0, .165, .0); Pc.append(Piece('eq_diademe', [('+', M(tore(c, .092, (.007, .012), rot('x', 8), ech=(.93, 1.10)), LAI)), ('+', M(tube([c + [0, -.004, .106], c + [0, .030, .124], c + [0, .056, .112], c + [0, .076, .120], c + [0, .078, .140]], [.008, .0095, .008, .0125, .004], plat=((0, 0, 1), .8)), LAI), .003), ('+', M(ell(c + [0, .058, .114], (.021, .021, .007)), LAI), .003), ('+', M(boule(c + [0, .0, .106], .009), LUE), .001)], 700, .0036, poids=poids_rigide('Head'), dens=1.1)); return Pc, sq
def peint_momie(s, pal):
    T = s.T; k = s.masque('corps'); P = T.P[k]; d, num, f = bandes(P, T.sq); r = np.random.default_rng(1).random(2048)[(num.astype(int)) % 2048]; b = C(pal['lin']); n1, n2 = bruit(P, 7, 4, 70), bruit(P, 40, 2, 71)
    c = b * (.66 + .50 * r)[:, None]; c = mel(c, c * C(pal['tache']) * 1.5, (pas(n1, -.02, .35) * .75)[:, None]); s.pose(k, c, .94); fil = np.sin(np.where(np.abs(P[:, 0]) > .2, P[:, 0], P[:, 1]) * 2200); s.h[k] = fil * .00016 + n2 * .0007; bo = pas(f, .12, .02) + pas(f, .90, .97); s.c[k] = mel(s.c[k], C(pal['creux']), (bo * .72).clip(0, .85)[:, None]); s.c[k] = mel(s.c[k], b * 1.45, (pas(f, .70, .86) * pas(f, .95, .88) * .55)[:, None])
    g = T.galbe[k]; s.c[k] = mel(s.c[k], C(pal['creux']), (pas(-g, .02, .4) * .5)[:, None]); ex = np.maximum(pas(np.abs(P[:, 0]), .68, .95), pas(P[:, 1], .25, .02)) * .55; s.c[k] = mel(s.c[k], C(pal['creux']), ex[:, None])
    q = k[T.id[k] == 1]; s.pose(q, C('#120c0a'), .9); q = k[T.id[k] == 2]; peau(s, q, '#4a3426', '#8a6a48', '#1c110c', graine=3); q = k[T.id[k] == 3]; os_(s, q, '#b89c6a', '#7a5c36', '#2c1a10', 1.2); q = k[T.id[k] == 4]; s.pose(q, C(pal['lueur'][1]), .4); s.lueur(q, C(pal['lueur'][1]), 1.); a = s.doux([4], 5, ['corps'])[k]; s.lueur(k, C(pal['lueur'][2]), a * .5)
    peint_equip(s, pal); k = s.masque('eq_gorgerin'); q = T.P[k]; N = T.sq['neck_01']; ra = np.sqrt(q[:, 0] ** 2 + (q[:, 1] - N[1] - .02) ** 2 * 1.25 + (q[:, 2] + .02) ** 2 * .35); i = np.floor(ra * 118 / math.pi).astype(int); an = np.floor((np.arctan2(q[:, 0], N[1] - q[:, 1]) + 4) * 13); t = ((i % 2 == 0) & (an % 2 == 0)).astype(f32) * .9; cl = np.where((an % 4 == 0)[:, None], C(pal['email'][0]), C(pal['email'][1])); s.pose(k, cl * (.8 + .3 * bruit(q, 30, 2, 5))[:, None], .32, 0, 0, t)
