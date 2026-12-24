# Cerf : anatomie, bois et allures du cerf Quaternius (CC0) ; peau refondue, pelage peint, yeux et oreilles refaits.
from betes import *
OS = {n: n for n in ['Body', 'Back', 'Torso', 'Torso2', 'Torso3', 'Neck1', 'Neck2', 'Neck3', 'Head', 'Tail1', 'Tail2'] + [f'{a}.{c}' for a in ('FrontShoulder', 'FrontUpperLeg', 'FrontLowerLeg', 'BackShoulder', 'BackLeg', 'BackUpperLeg', 'BackLowerLeg', 'IKFrontLeg', 'IKBackLeg', 'FF', 'FFB') for c in 'LR']}
PARENT = {'Back': 'Body', 'Torso': 'Back', 'Torso2': 'Torso', 'Torso3': 'Torso2', 'Neck1': 'Torso3', 'Neck2': 'Neck1', 'Neck3': 'Neck2', 'Head': 'Neck3', 'Tail1': 'Back', 'Tail2': 'Tail1', 'FrontShoulder.L': 'Torso2', 'FrontUpperLeg.L': 'FrontShoulder.L', 'FrontLowerLeg.L': 'FrontUpperLeg.L', 'IKFrontLeg.L': 'FrontLowerLeg.L', 'FF.L': 'IKFrontLeg.L',
          'BackShoulder.L': 'Back', 'BackLeg.L': 'BackShoulder.L', 'BackUpperLeg.L': 'BackLeg.L', 'BackLowerLeg.L': 'BackUpperLeg.L', 'IKBackLeg.L': 'BackLowerLeg.L', 'FFB.L': 'IKBackLeg.L'}
PEAU, BOIS, OEIL, OREILLE = 1, 2, 3, 4
K, OE = .44, (.300, -2.45, 3.86)      # échelle ; œil
base = None

def construire(B, k=K, arme=True):
    global base
    base = charger_base('betes-cerf/Stag_tQdzbZ1Cmw.glb', k, OS); h = base['h']; fils = {p: n for n, p in PARENT.items()}; u = k
    for n in ['Body', *PARENT]: B.os(n, h[n], h[fils[n]] if n in fils and np.linalg.norm(h[fils[n]] - h[n]) > .01 else h[n] + np.array([0, .10 if n[:4] == 'Tail' or n == 'Body' else -.12, 0]), PARENT.get(n))
    W = {}
    for n, w in base['W'].items(): m = {'Tail3': 'Tail2'}.get(n, n); W[m] = W.get(m, 0) + w if m in B.sq else W.get(m, 0)
    W = {n: w for n, w in W.items() if n in B.sq}; s = sum(W.values()); W = {n: w / np.maximum(s, 1e-6) for n, w in W.items()}; V = base['V']; x, y, z = V.T / k; M = dict(mir=True); q = lambda *p: np.array(p) * k
    sans = (np.abs(x) > .37) & (z > 3.7); F = [f for f in base['F'] if not sans[f].any()]                    # oreilles d'origine retirées
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]                                                       # la fusion par voxels exige un volume clos
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass                                                                                   # face en double dans la base
    bm.verts.index_update(); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); F = [[v.index for v in f.verts] for f in bm.faces]; print('  bords ouverts :', sum(e.is_boundary for e in bm.edges)); bm.free()
    B.fusion([B.ajoute(V, F, [[(0, 0)] * len(f) for f in F], W, PEAU)], .0125 * k / K, 1350, lisse=6, lisse_poids=2)
    o, ax, co, av = q(.20, -2.13, 4.00), norm([.92, .30, .52]), norm([-.35, -.1, 1]), norm([.35, -1, .15])
    B.grille(lambda u, v: o + (ax * u[..., None] * .62 + co * ((2 * v - 1) * .135 * np.sin(math.pi * (.14 + .85 * u))**.8)[..., None] - av * ((1 - (2 * v - 1)**2) * .075 * (1 - u * .7))[..., None]) * k, 7, 6, 'Head', ep=.018 * k, zone=OREILLE, mir=True, dens_dos=1)
    B.boule(q(*OE), (.050 * k, .082 * k, .074 * k), 'Head', 10, 7, zone=OEIL, dens=2, R=rot((0, 0, 1), 10), **M)
    if arme:                                                                                                      # bois : merrain et andouillers
        B.loft([q(*p) for p in ((.12, -2.22, 3.98), (.17, -2.20, 4.14), (.36, -2.02, 4.42), (.64, -1.72, 4.78), (.80, -1.44, 5.18), (.70, -1.26, 5.60))], [.095 * k, .085 * k, .072 * k, .062 * k, .046 * k, 0], 'Head', 9, 17, zone=BOIS, sec=lambda a, t: 1 + .10 * np.sin(a * 4 + t * 9) * (1 - t), **M); B.loft([q(.125, -2.22, 4.02), q(.145, -2.215, 4.075), q(.165, -2.21, 4.12)], [.10 * k, .125 * k, .09 * k], 'Head', 10, 4, zone=BOIS, **M)
        for p0, p1, c, r in (((.18, -2.20, 4.16), (.26, -2.86, 4.52), (0, -.02, -.12), .058), ((.38, -2.00, 4.45), (.56, -2.50, 4.96), (0, -.06, -.10), .052), ((.65, -1.71, 4.80), (.92, -2.06, 5.28), (.06, -.05, -.06), .050), ((.79, -1.46, 5.14), (1.06, -1.38, 5.52), (.06, 0, -.04), .040), ((.78, -1.44, 5.20), (.82, -.98, 5.50), (.03, .05, -.05), .038)): B.griffe(q(*p0), q(*p1), q(*c), r * k, 'Head', 7, 6, zone=BOIS, **M)
    B.attache.update(tete='Head', torse='Torso2', sol='Body', dos='Torso')

def relief(T, k=K):
    T.k = k; P, z = T.P, T.zone; T.q = fbm(P, 8, 3, 3); T.u = T.v = T.al = np.zeros(len(P), f32); D = np.tile(np.array([0, 1, -.45], f32), (len(P), 1)); D[P[:, 2] < T.P[:, 2].max() * .32] = (0, .1, -1)
    _, T.u, T.v, T.al = T.tuiles(z == PEAU, D, .085, .026, .021, 'meche', 1, .4, .3); return ((z == PEAU) * (.0020 * T.u + .0010 * np.sqrt(np.clip(1 - T.v**2, 0, 1))) + (z == BOIS) * .004 * (np.abs(bruit(P, (40, 40, 12), 4)) + .3 * T.q)).astype(f32)

#            dos        flanc      ventre     tête       bois       bout des bois
TEINTES = {'roux':  ('#4c3022', '#8a5a34', '#d9c39a', '#5f3f2a', '#4c3524', '#d8c39a'),
           'brun':  ('#33261e', '#6a4d35', '#b59c76', '#43301f', '#3a2a20', '#c4b08c'),
           'neige': ('#8d949b', '#cfd2ce', '#f4f0e6', '#a7a7a2', '#6d655c', '#f2e8d2')}
def couleurs(T, te):
    dos, fla, ven, tet, b0, b1 = TEINTES[te]; z, n = T.zone, len(T.P); x, y, h = (T.P / T.k).T; q = T.q; un = np.ones((n, 1), f32)
    c = mel(hexa(fla) * un, hexa(dos), doux(2.55, 3.0, h + q * .3) * (y > -1.9) * .85); c = mel(c, hexa(ven), doux(1.98, 1.72, h + q * .2) * doux(1.35, 1.75, h) * .6); c = mel(c, hexa(dos), doux(1.3, .7, h) * .55)
    c = mel(c, hexa(ven), doux(-1.35, -1.75, y) * doux(-.1, -.5, T.N[:, 1] + .4 * T.N[:, 2] + q * .3) * (h < 3.55) * .8); c = mel(c, hexa(ven), doux(1.30, 1.50, y) * doux(.42, .25, np.abs(x)) * doux(1.8, 2.1, h) * doux(2.95, 2.75, h) * .9)      # collerette, miroir
    t = doux(-2.0, -2.25, y) * (h > 3.0); c = mel(c, hexa(tet), t * .6); r = np.linalg.norm(np.stack([np.abs(x), y, h], 1) - np.array(OE), axis=1); c = mel(c, hexa(ven), t * doux(.21, .12, r) * .55); c = mel(c, hexa(ven), t * doux(-2.55, -2.85, y) * doux(3.5, 3.3, h) * .7); c = mel(c, hexa('#1a1312'), t * doux(-2.93, -2.98, y) * (h > 3.22))
    c = c * (1 + (T.al - .5) * .26 + (T.u - .45) * .28)[:, None]; o = z == OREILLE; c = liste(o, mel(mel(hexa(fla) * un, hexa(dos), doux(.7, 1, T.t)), hexa(ven), doux(.8, .4, T.bord) * (T.N[:, 1] < .1) * .8), c); tach = doux(.55, .8, bruit(T.P, 9 * .44 / T.k, 8)) * doux(2.2, 2.5, h) * (y > -1.5); c = mel(c, hexa(ven), tach * .30); c = mel(c, hexa('#1c1512'), doux(.26, .18, h) * (z == PEAU))
    b = z == BOIS; pointe = doux(4.6, 5.3, h) * .5 + doux(.55, 1., np.abs(x)) * .25; c = liste(b, mel(mel(hexa(b0) * un, hexa(b1), pointe + q * .3), hexa(b0) * .6, doux(.12, .0, np.abs(bruit(T.P, (40, 40, 12), 4))) * .6), c); c = finir(T, c, T.h, .012, 1.)
    e = z == OEIL; c = liste(e, mel(hexa('#160d0a') * un, hexa('#fff4e0'), doux(.86, .94, T.N[:, 2] * .75 + np.abs(T.N[:, 0]) * .55 - T.N[:, 1] * .25)), c); return dict(col=c, rug=np.where(e, .2, np.where(b, .6, .88)).astype(f32))

def clips(B):
    b = base['clips']
    for n, o in (('repos', 'Idle'), ('marche', 'Walk'), ('course', 'Gallop'), ('broute', 'Eating'), ('alerte', 'Idle_2'), ('touche', 'Idle_HitReact_Left'), ('mort', 'Death'), ('saut', 'Jump_toIdle'), ('attaque1', 'Attack_Headbutt'), ('attaque2', 'Attack_Kick')): B.clips[n] = (b[o][0], lambda p, t, k, o=o: p.base(b[o], t))

FICHE = dict(alias={'sprint': 'course'}, height=1.85, allures={'marche': 1.25, 'course': 5.8}, dossier='faune', texture=512, ao=.35, double=False)
