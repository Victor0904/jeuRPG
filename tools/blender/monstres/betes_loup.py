# Loup : anatomie, poids et allures du loup Quaternius (CC0) ; tête, gueule, crinière, griffes, fourrure et attaques refaites.
from betes import *
import bmesh
K = .46
OS = {n: n for n in ['Body', 'Back', 'Torso', 'Torso2', 'Torso3', 'Neck1', 'Neck2', 'Neck3', 'Head'] + [f'Ear{i}.{c}' for i in (1, 3) for c in 'LR']
      + [f'{a}.{c}' for a in ('FrontShoulder', 'FrontUpperLeg', 'FrontLowerLeg', 'BackShoulder', 'BackLeg', 'BackUpperLeg', 'BackLowerLeg', 'IKFrontLeg', 'IKBackLeg', 'FF', 'FFB') for c in 'LR'] + ['Tail1', 'Tail3', 'Tail4', 'Tail6']}
PARENT = {'Back': 'Body', 'Torso': 'Back', 'Torso2': 'Torso', 'Torso3': 'Torso2', 'Neck1': 'Torso3', 'Neck2': 'Neck1', 'Neck3': 'Neck2', 'Head': 'Neck3', 'Tail1': 'Back', 'Tail3': 'Tail1', 'Tail4': 'Tail3', 'Tail6': 'Tail4',
          'Ear1.L': 'Head', 'Ear3.L': 'Ear1.L', 'FrontShoulder.L': 'Torso3', 'FrontUpperLeg.L': 'FrontShoulder.L', 'FrontLowerLeg.L': 'FrontUpperLeg.L', 'IKFrontLeg.L': 'FrontLowerLeg.L', 'FF.L': 'IKFrontLeg.L',
          'BackShoulder.L': 'Back', 'BackLeg.L': 'BackShoulder.L', 'BackUpperLeg.L': 'BackLeg.L', 'BackLowerLeg.L': 'BackUpperLeg.L', 'IKBackLeg.L': 'BackLowerLeg.L', 'FFB.L': 'IKBackLeg.L'}
VERS = {'Ear2': 'Ear1', 'Ear4': 'Ear3', 'Tail2': 'Tail1', 'Tail5': 'Tail4', 'Tail7': 'Tail6', 'Tail8': 'Tail6'}   # os d'origine regroupés
PEAU, OEIL, NEZ, GUEULE, DENT, LANGUE, GRIFFE, MECHE, OREILLE = range(1, 10)
base = None

def pt(x, y, z): return np.array([x, y, z]) * K

def construire(B):
    global base
    base = charger_base('creatures/Wolf_P1gU3Qkr9r.glb', K, OS); h = base['h']
    fils = {p: n for n, p in PARENT.items()}
    for n in ['Body'] + [n for n in PARENT]:
        t = h[fils[n]] if n in fils and np.linalg.norm(h[fils[n]] - h[n]) > .01 else h[n] + (pt(0, .15, 0) if n[:4] in ('Tail', 'Body') else pt(0, -.2, 0) if n == 'Head' else pt(.02, -.04, .12) if n[:3] == 'Ear' else pt(0, -.1, -.03))
        B.os(n, h[n], t, PARENT.get(n))
    B.os('Machoire', pt(0, -1.98, 1.96), pt(0, -2.5, 1.86), 'Head')

    # corps d'origine : on coupe la tête, on élargit le poitrail, on épaissit les pattes
    V = base['V'] / K; W = {}
    for n, w in base['W'].items():
        r = n.split('.'); m = VERS.get(r[0], r[0]) + ('.' + r[1] if len(r) > 1 else '')
        if m in B.sq: W[m] = W.get(m, 0) + w
    garde = V[:, 1] > -1.72; F = [f for f in base['F'] if garde[f].all()]
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.normal_update(); bm.verts.index_update()
    N = np.array([v.normal for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    y, z = V[:, 1], V[:, 2]; poitrail = np.exp(-((y + .95) / .55)**2) * doux(1.0, 1.5, z); patte = 1 - doux(1.0, 1.5, z)
    V = V + N * (.035 + .02 * patte * doux(.12, .3, z) + .02 * (1 - doux(.1, .25, z)))[:, None]
    V[:, 0] *= 1 + .22 * poitrail; V[:, 2] += .16 * poitrail * doux(1.6, 2.1, z) - .10 * poitrail * doux(1.6, 1.3, z)
    s = sum(W.values()); W = {n: w / np.maximum(s, 1e-6) for n, w in W.items()}
    corps = B.ajoute(V * K, F, [[(0, 0)] * len(f) for f in F], W, PEAU)

    # tête : crâne et museau, dessous aplati pour la gueule
    plat = lambda a, t: 1 - .45 * doux(.45, .7, t) * np.clip(-np.cos(a), 0, 1)
    tete = [B.loft([pt(0, *p) for p in ((-1.45, 1.86), (-1.72, 2.02), (-1.95, 2.13), (-2.12, 2.10), (-2.30, 2.02), (-2.52, 1.99), (-2.68, 1.98))],
                   [(.36 * K, .40 * K), (.36 * K, .37 * K), (.36 * K, .30 * K), (.25 * K, .22 * K), (.190 * K, .165 * K), (.155 * K, .13 * K), (.07 * K, .06 * K)], ['Neck2', 'Neck3', 'Head'], 20, 26, zone=PEAU, sec=plat, flou=.05)]
    tete.append(B.boule(pt(.16, -2.08, 2.255), (.13 * K, .19 * K, .065 * K), 'Head', 10, 8, zone=PEAU, R=rot((1, 0, 0), 24) @ rot((0, 1, 0), 22), mir=True))      # arcades
    tete.append(B.boule(pt(.22, -1.90, 1.97), (.15 * K, .24 * K, .18 * K), 'Head', 10, 8, zone=PEAU, mir=True))                                                      # joues
    peau = B.fusion([corps] + tete, .012, 3300, lisse=5, lisse_poids=3, dens=1.0)

    # oreilles en cornet
    a, ax, co, av = pt(.215, -1.86, 2.30), norm([.20, -.12, 1]), norm([1, .35, -.2]), norm([.25, -1, .05])
    oreille = lambda u, v: a + (ax * u[..., None] * .37 + co * ((2 * v - 1) * .180 * (1 - u)**.75 * (.8 + .75 * u))[..., None] - av * ((1 - (2 * v - 1)**2) * .10 * (1 - u * .6))[..., None]) * K
    B.grille(oreille, 7, 7, ['Ear1.L', 'Ear3.L'], ep=.02 * K, zone=OREILLE, mir=True, dens_dos=1)
    # yeux, truffe
    B.boule(pt(.170, -2.195, 2.165), (.074 * K, .05 * K, .052 * K), 'Head', 12, 8, zone=OEIL, mir=True, R=rot((0, 0, 1), 32), dens=2.2)
    B.boule(pt(0, -2.68, 2.035), (.085 * K, .07 * K, .062 * K), 'Head', 10, 7, zone=NEZ, dens=1.4)
    # mâchoire, langue, crocs
    creux = lambda a, t: 1 - .55 * np.clip(np.cos(a), 0, 1)
    B.loft([pt(0, *p) for p in ((-1.92, 1.93), (-2.1, 1.875), (-2.35, 1.86), (-2.58, 1.88), (-2.63, 1.895))], [(.21 * K, .12 * K), (.18 * K, .11 * K), (.12 * K, .085 * K), (.085 * K, .06 * K), (0, 0)], 'Machoire', 14, 12, zone=PEAU, sec=creux, dens=1.2)
    B.loft([pt(0, *p) for p in ((-2.02, 1.93), (-2.25, 1.925), (-2.45, 1.925), (-2.56, 1.92))], [(.08 * K, .03 * K), (.085 * K, .03 * K), (.07 * K, .025 * K), (0, 0)], 'Machoire', 8, 8, zone=LANGUE)
    B.loft([pt(0, *p) for p in ((-1.98, 1.96), (-2.2, 1.955), (-2.42, 1.93), (-2.6, 1.915))], [(.17 * K, .05 * K), (.15 * K, .05 * K), (.115 * K, .04 * K), (.07 * K, .03 * K)], 'Head', 8, 8, zone=GUEULE)
    for x, y, L, r in ((.100, -2.56, .15, .026), (.05, -2.62, .07, .015), (.118, -2.46, .085, .018), (.128, -2.38, .075, .018), (.14, -2.30, .07, .018)):
        B.griffe(pt(x, y, 1.955), pt(x * 1.02, y + .02, 1.955 - L), pt(.01, -.02 if L > .1 else 0, 0), r * K, 'Head', 6, 4, zone=DENT, mir=True)
    for x, y, L, r in ((.075, -2.52, .15, .022), (.095, -2.42, .065, .016), (.11, -2.34, .06, .016), (.125, -2.26, .055, .016)):
        B.griffe(pt(x, y, 1.90), pt(x, y - .01, 1.90 + L), pt(.01, -.01, 0), r * K, 'Machoire', 6, 4, zone=DENT, mir=True)
    # griffes
    for os_, y0 in (('FF.L', -1.30), ('FFB.L', .74)):
        for i, x in enumerate((-.10, -.035, .035, .10)):
            c = pt(.33 + x, y0 + abs(x) * .5, .085); B.griffe(c, c + pt(x * .3, -.13, -.075), pt(0, -.01, .03), .024 * K, os_, 6, 4, zone=GRIFFE, mir=True)
    mèches(B, peau)
    B.attache.update(tete='Head', torse='Torso2', bouche='Machoire', dos='Torso', sol='Body', main_d='FF.R', main_g='FF.L')

def sens_poil(P):
    """sens du poil : vers l'arrière et le bas, le long des pattes et de la queue, depuis le museau"""
    x, y, z = P.T / K; n = len(P); d = np.tile(np.array([0, 1, -.30], f32), (n, 1)); d[:, 0] = np.sign(x) * .05
    p = (1 - doux(.95, 1.45, z)) * (y < 1.35); d = d * (1 - p[:, None]) + np.array([0, .25, -1], f32) * p[:, None]
    c = doux(-.75, -1.15, y) * doux(1.95, 1.35, z) * (z > .9); d = d * (1 - c[:, None]) + np.array([0, .35, -1], f32) * c[:, None]      # poitrail
    t = doux(-1.80, -2.05, y); r = np.stack([x * 1.6, np.full(n, .55), (z - 2.02) * 1.3], 1); d = d * (1 - t[:, None]) + r * t[:, None]
    q = doux(.85, 1.05, y) * (z > 1.6); d = d * (1 - q[:, None]) + np.array([0, 1, 0], f32) * q[:, None]
    return norm(d).astype(f32)

def mèches(B, peau):
    V, F = peau['V'], peau['F']; N = np.zeros_like(V)
    for f in F: n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]); N[f] += n
    N = norm(N); D = sens_poil(V); x, y, z = V.T / K; rng = np.random.default_rng(3)
    def semer(m, pas, L, l, courbe, leve=0.0, ep=.30):
        pris = []
        for i in rng.permutation(np.nonzero(m)[0]):
            if any(((V[i] - V[j])**2).sum() < (pas * K)**2 for j in pris): continue
            pris.append(i); d = norm(D[i] + N[i] * leve + rng.normal(size=3) * .13); q = rng.uniform(.75, 1.3)
            B.meche(V[i] - N[i] * .012 - d * .01, d, N[i], L * q * K, l * rng.uniform(.8, 1.2) * K, None, courbe, zone=MECHE, ep=ep, devers=rng.uniform(-.22, .22), W={n: np.full(10, w[i]) for n, w in peau['W'].items() if w[i] > .02})
    semer((y > -1.74) & (y < -1.0) & (z > 1.45), .145, .44, .125, .16, .26)                                   # crinière
    semer((y > -1.35) & (y < -.75) & (z > 1.05) & (z < 1.62) & (N[:, 1] < .1), .14, .38, .115, .14, .20)      # poitrail
    semer((abs(x) < .15) & (y > -1.0) & (y < .75) & (z > 1.9), .13, .36, .11, .12, .30)                       # échine
    semer((y > -1.97) & (y < -1.74) & (abs(x) > .20) & (z < 2.14), .10, .30, .10, .14, .30)                   # joues
    semer((y > 1.15) & (z > 1.5), .13, .46, .12, .10, .20)                                                    # queue
    semer((z > .95) & (z < 1.45) & (N[:, 1] > .45) & (y > -.95) & (y < 1.3), .12, .27, .09, .10, .20)         # coudes et culotte
    semer((z < 1.36) & (z > 1.05) & (N[:, 2] < -.6) & (y > -.6) & (y < .5), .16, .22, .10, .05, .15)          # ventre

def relief(T):
    x, y, z = T.P.T / K; T.k = (x, y, z); poil = (T.zone == PEAU); T.poil = poil
    D = sens_poil(T.P); tete = poil & (y < -1.86); long_ = poil & ~tete; bas = long_ & (z < .95)
    a = T.tuiles(long_ & ~bas, D, .30 * K, .082 * K, .068 * K, 'meche', 1, .4, .35); b = T.tuiles(tete, D, .13 * K, .045 * K, .036 * K, 'meche', 2, .4, .3); c = T.tuiles(bas, D, .17 * K, .06 * K, .046 * K, 'meche', 3, .35, .3)
    T.id = np.where(b[0] >= 0, b[0] + 90000, np.where(c[0] >= 0, c[0] + 60000, a[0])); T.u, T.v, T.al = (np.where(b[0] >= 0, b[k], np.where(c[0] >= 0, c[k], a[k])) for k in (1, 2, 3)); e = np.where(b[0] >= 0, .35, np.where(c[0] >= 0, .55, 1.)).astype(f32)
    nu = poil & (T.id < 0); T.u[nu] = .15
    brins = np.sin(T.v * 7 + T.al * 40 + T.u * 2) * .5 + np.sin(T.v * 15 + T.al * 90) * .35; T.brins = brins
    h = e * (.0085 * T.u + .0045 * np.sqrt(np.clip(1 - T.v**2, 0, 1)) + .0011 * brins) * poil
    m = T.zone == MECHE; s = np.sin(T.bord * 5 + T.rnd * 50 + T.t * 1.5) * .6 + np.sin(T.bord * 11 + T.rnd * 90 - T.t * 2) * .4; h = h + m * .0014 * s; T.s = s
    h = h + (T.zone == NEZ) * .0012 * bruit(T.P, 260) + (T.zone == OREILLE) * .0012 * np.sin(T.ca * 9 + bruit(T.P, 60) * 2) + (T.zone == GUEULE) * .0025 * np.sin(y * 70)
    return h.astype(f32)

#            dos        flanc      ventre     masque     mèche claire  œil (deux tons)        lueur
TEINTES = {'gris':     ('#3a3532', '#7b7064', '#d2c3a4', '#332c29', '#dccfb2', '#ffc23a', '#d9620f', 0),
           'roux':     ('#4d2c1c', '#99592f', '#d9b27c', '#38211a', '#e3bd84', '#e9e25a', '#8f9a1c', 0),
           'ombre':    ('#14141a', '#302e39', '#5a5560', '#0f0e13', '#7d7682', '#ff5a24', '#b01810', 0),
           'blanc':    ('#8e9cab', '#c9d2d8', '#f2efe6', '#6d7c8d', '#fbf8ef', '#8fe0ff', '#2f7fc4', 0),
           'spectral': ('#3d4c50', '#7f9793', '#cfdccf', '#2f3b40', '#e6efe0', '#f0ffd8', '#a8d8a0', 1)}
def couleurs(T, te):
    dos, flanc, ventre, masque, clair, o1, o2, lueur = TEINTES[te]; x, y, z = T.k; n = len(x); q = fbm(T.P, 5 / K * .5, 3, 1)
    hd = z + .10 * q                                                         # dégradé dos → flanc → ventre
    c = mel(np.broadcast_to(hexa(flanc), (n, 3)), hexa(dos), doux(1.72, 2.0, hd + .10 * doux(-1.3, -.6, y)) * (y < 1.0)); c = mel(c, hexa(dos), doux(1.0, 2.2, y) * .55 * (z > 1.4))
    c = mel(c, hexa(ventre), doux(1.62, 1.28, hd) * doux(.85, 1.15, z) * .85); c = mel(c, hexa(ventre), doux(-.95, -1.25, y) * doux(1.72, 1.45, hd) * .9)
    c = mel(c, hexa(dos), doux(1.05, .75, z) * .45 * (y < 1.5)); c = mel(c, hexa(ventre), doux(.32, .16, z) * .6)
    t = doux(-1.80, -1.95, y); vis = mel(np.broadcast_to(hexa(flanc), (n, 3)), hexa(masque), doux(.15, .05, abs(x) - .02) * doux(2.02, 2.10, z) + doux(.13, .05, np.hypot(np.hypot(abs(x) - .165, y + 2.19), (z - 2.16) * 1.3)) * 1.1)
    vis = mel(vis, hexa(ventre), doux(2.04, 1.94, z + .03 * q) * .9); vis = mel(vis, hexa(ventre), doux(.09, .05, np.hypot(np.hypot(abs(x) - .15, (y + 2.13) * .8), (z - 2.29) * 1.6)) * .40); c = mel(c, vis, t)
    p = T.poil; m = T.zone == MECHE
    ton = np.where(p, (T.al - .5) * .34 + (T.u - .45) * np.where(y < -1.9, .22, .42) + T.brins * .05, np.where(m, (T.rnd - .5) * .26 + (T.t - .4) * .30 + T.s * .11, 0))
    c = c * (1 + ton)[:, None]; c = mel(c, hexa(clair), np.where(p, doux(.62, 1.0, T.u) * np.where(y < -1.9, .12, .42) * (T.al > .3), np.where(m, doux(.5, 1, T.t) * .5, 0)))
    c = np.where((T.zone == OREILLE)[:, None], mel(mel(c, hexa(masque), .25), hexa('#a8705c') * (.35 + .65 * hexa(flanc)), doux(.55, .3, T.bord) * (T.N[:, 1] < .1)), c)
    c = np.where((T.zone == NEZ)[:, None], hexa('#1c1719') * (1 + .5 * doux(.3, .9, T.N[:, 2]))[:, None], c)
    c = np.where((T.zone == GUEULE)[:, None], mel(np.broadcast_to(hexa('#7c2f33'), (n, 3)), hexa('#2a0d12'), doux(-2.5, -2.05, y)), c)
    lg = (T.zone == LANGUE); c = np.where(lg[:, None], mel(np.broadcast_to(hexa('#b34a4d'), (n, 3)), hexa('#6a1f29'), doux(.03, 0, abs(x)) * .7 + doux(-2.3, -2.02, y) * .8), c)
    machoire = p & (y < -1.95) & (z < 1.965) & (T.N[:, 2] > .55); c = np.where(machoire[:, None], hexa('#5c2329'), c)
    d = T.zone == DENT; c = np.where(d[:, None], mel(np.broadcast_to(hexa('#8d6a44'), (n, 3)), hexa('#f4ead0'), doux(.0, .45, T.t)), c)
    g = T.zone == GRIFFE; c = np.where(g[:, None], mel(np.broadcast_to(hexa('#2a2320'), (n, 3)), hexa('#9a8a70'), doux(.3, 1, T.t)), c)
    c = finir(T, c, T.h, .011, 1.0)
    # yeux peints : iris clair, pupille fendue, paupière sombre
    o = T.zone == OEIL; cx, cz = (abs(x) - .200), (z - 2.160); r = np.hypot(cx * 1.1, cz * 1.15) / .05; ir = mel(np.broadcast_to(hexa(o1), (n, 3)), hexa(o2), doux(.35, 1.0, r)); ir = ir * (1 - .94 * doux(.62, .40, np.hypot(cx, cz * .75) / .03))[:, None]; ir = ir * (1 - .75 * doux(.85, 1.15, r))[:, None]
    c = np.where(o[:, None], ir, c); emi = np.where(o[:, None], ir * .40, 0)
    if lueur: emi = emi + c * (.10 + .55 * doux(.5, 1, np.where(m, T.t, T.u * p)))[:, None] * np.array([.5, 1, .85], f32)
    rug = np.where(p | m, .86, np.where(o | (T.zone == NEZ) | lg | (T.zone == GUEULE), .32, .55)); return dict(col=c, emi=emi.astype(f32), rug=rug.astype(f32))

def clips(B):
    b = base['clips']
    def gueule(p, a): p.r('Machoire', a - 8); return p
    def patte(p, c, av, d, tourne=0):        # déplace une patte (repère du corps) par cinématique inverse
        if av: h = Vector(B.sq['IKFrontLeg.' + c][0]); p.ik('FrontUpperLeg.' + c, 'FrontLowerLeg.' + c, 'IKFrontLeg.' + c, h + V(*d), Quaternion((1, 0, 0), math.radians(tourne)))
        else: h = Vector(B.sq['IKBackLeg.' + c][0]); p.ik('BackUpperLeg.' + c, 'BackLowerLeg.' + c, 'IKBackLeg.' + c, h + V(*d), Quaternion((1, 0, 0), math.radians(tourne)))
    def plantees(p, sauf=()):
        for c in 'LR':
            for av in (True, False):
                if (c, av) not in sauf: patte(p, c, av, (0, 0, 0))
    B.clips['repos'] = (b['Idle'][0], lambda p, t, k: gueule(p.base(b['Idle'], t), 5 + 4 * S(k, 0, 2)))
    B.clips['marche'] = (b['Walk'][0], lambda p, t, k: gueule(p.base(b['Walk'], t), 5 + 2 * S(k)).r('Head', 6).r('Neck1', 5))
    B.clips['course'] = (b['Gallop'][0], lambda p, t, k: gueule(p.base(b['Gallop'], t), 13 + 5 * S(k)))
    # morsure : recul, détente brève, gueule qui claque
    B.clips['attaque1'] = (.93, lambda p, t, k: gueule(p.base(b['Attack'], C(t, (0, 0), (.32, .36), (.44, .60, 'a'), (.56, .72, 'v'), (.93, 1.333))), C(t, (0, 5), (.30, 38), (.40, 44), (.46, -2, 'a'), (.60, 0), (.93, 5))).r('Head', C(t, (0, 0), (.34, -14), (.46, 10, 'a'), (.6, 4), (.93, 0))))
    # coup de patte : assise, balayage de la patte droite
    def griffe(p, t, k):
        p.base(b['Idle'], .2); e = C(t, (0, 0), (.34, 1), (.48, -1, 'a'), (.62, -.8), (1.0, 0))
        p.l('Back', 0, .05 * max(e, 0), -.05 * abs(e)).r('Back', -9 * max(e, 0) + 5 * max(-e, 0), 0, 6 * e).r('Torso2', -8 * max(e, 0) + 6 * max(-e, 0), 6 * e, 8 * e).r('Neck2', 6 * max(e, 0), 0, -8 * e)
        plantees(p, {('R', True)}); q = C(t, (0, V(0, 0, 0)), (.18, V(-.05, -.02, .20)), (.36, V(-.24, -.16, .52)), (.48, V(.22, -.42, .20), 'a'), (.60, V(.26, -.22, .02), 'v'), (1.0, V(0, 0, 0))); patte(p, 'R', True, tuple(q), C(t, (0, 0), (.36, -55), (.48, 25, 'a'), (1.0, 0)))
        gueule(p, C(t, (0, 5), (.34, 26), (.5, 14, 'a'), (1.0, 5)))
    B.clips['attaque2'] = (1.0, griffe)
    # bond : on se ramasse, on saute, on mord à l'arrivée
    B.clips['saut_attaque'] = (1.05, lambda p, t, k: gueule(p.base(b['Jump_ToIdle'], C(t, (0, .10), (.30, .30), (.62, .80, 'l'), (.74, 1.0, 'a'), (1.05, 1.333))), C(t, (0, 5), (.4, 30), (.62, 46), (.72, -2, 'a'), (1.05, 5))).r('Head', C(t, (0, 0), (.6, -12), (.74, 12, 'a'), (1.05, 0))))
    B.clips['touche'] = (.5, lambda p, t, k: gueule(p.base(b['Idle_HitReact_Left'], C(t, (0, 0), (.10, .16, 'v'), (.5, .667))), C(t, (0, 5), (.08, 34, 'v'), (.5, 5))))
    B.clips['mort'] = (1.3, lambda p, t, k: gueule(p.base(b['Death'], min(t * .95, 1.0416)), C(t, (0, 5), (.2, 40), (.7, 12), (.9, 18), (1.3, 14))))
    # hurlement : les pattes restent plantées, le cou se dresse
    def hurle(p, t, k):
        p.base(b['Idle'], .2); e = C(t, (0, 0), (.25, -.45), (.7, 1, 'd'), (1.7, 1), (2.2, 0)); v = .6 * S(t, 0, 7) * (1 if .8 < t < 1.7 else 0)
        p.l('Back', 0, .06 * max(e, 0), -.07 * max(e, 0)).r('Back', -7 * max(e, 0)).r('Torso2', -5 * e); plantees(p)
        for n, a in (('Neck1', 14), ('Neck2', 18), ('Neck3', 14), ('Head', 12)): p.r(n, -a * e + v)
        p.r('Ear1.L', 22 * max(e, 0)).r('Ear1.R', 22 * max(e, 0)).r('Tail1', -10 * e).r('Tail3', -8 * e); gueule(p, C(t, (0, 5), (.3, 0), (.75, 34), (1.6, 28), (2.1, 5)) + v)
    B.clips['rugit'] = (2.2, hurle)
    def sonne(p, t, k):
        p.base(b['Idle'], .2); p.l('Back', .03 * S(k), 0, -.06 + .015 * S(k, .2, 2)).r('Back', 3, 4 * S(k)); plantees(p)
        for n, a in (('Neck1', 12), ('Neck2', 12), ('Head', 8)): p.r(n, a, 5 * S(k, .15), 9 * S(k, .1))
        p.r('Ear1.L', 30).r('Ear1.R', 30); gueule(p, 14 + 4 * S(k, 0, 2))
    B.clips['etourdi'] = (1.6, sonne)
    def souffle(p, t, k):       # inspire tête haute, puis souffle givré, gueule au ras du sol, qui balaie
        p.base(b['Idle'], .2); e = C(t, (0, 0), (.48, 1), (.64, -1, 'a'), (1.20, -.9), (1.6, 0)); r, a = max(e, 0), max(-e, 0); v = math.sin(t * 46) * a; l = 15 * math.sin((t - .64) * 5.4) * a
        p.l('Back', 0, .07 * r - .05 * a, -.03 * r - .07 * a).r('Back', -6 * r + 5 * a).r('Torso2', -5 * r + 5 * a, 0, l * .3); plantees(p)
        for n, x in (('Neck1', 10), ('Neck2', 12), ('Head', 4)): p.r(n, -x * r + x * 1.1 * a + .5 * v, 0, l * .4)
        p.r('Ear1.L', 26 * a).r('Ear1.R', 26 * a).r('Tail1', -12 * a); gueule(p, C(t, (0, 5), (.46, 12), (.64, 44, 'a'), (1.2, 38), (1.6, 5)) + v)
    B.clips['souffle'] = (1.6, souffle)
    B.clips['apparait'] = (1.33, lambda p, t, k: gueule(p.base(b['Jump_ToIdle'], C(t, (0, .28), (.45, .8, 'l'), (.62, 1.0), (1.33, 1.333))), C(t, (0, 25), (.8, 30), (1.33, 5))))
    for n, (d, f) in B.clips.items(): B.clips[n] = (d, lambda p, t, k, f=f: (f(p, t, k), p.s('Head', 1.20, 1.10, 1.22)))      # tête plus forte : elle paraît petite dans la crinière

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'attaque3': 'saut_attaque', 'lourde': 'saut_attaque', 'dash': 'saut_attaque', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'balayage': 'attaque2', 'queue': 'attaque2', 'frappe_sol': 'saut_attaque', 'charge': 'course', 'lance_sort': 'souffle', 'jette': 'souffle'}, height=1.25, allures={'marche': 1.05, 'course': 4.4}, relief=1.0, emissif=1.6)
