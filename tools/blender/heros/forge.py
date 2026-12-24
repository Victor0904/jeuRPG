# Forge des armures : nappes enroulées autour du corps (rayons lancés sur le corps f ou m), poids, UV communs aux deux sexes, occlusion, GLB.
# Repère : celui du jeu (Y en haut, le personnage regarde +Z, sa gauche est en +X). Une nappe est une grille [v, u, 3] ; v = 1 en haut.
from commun import *
from mathutils.bvhtree import BVHTree
import json, struct
import raster as R

DOIGTS = ['index', 'middle', 'pinky', 'ring', 'thumb']
_c = lambda s: [f'{n}_{s}' for n in ['clavicle', 'upperarm', 'lowerarm', 'hand'] + [f'{d}_0{i}' for d in DOIGTS for i in (1, 2, 3)]]
OS = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'] + _c('l') + _c('r') + [f'{n}_{s}' for s in 'lr' for n in ('thigh', 'calf', 'foot', 'ball')]
VIRT = ['epaulette_l', 'epaulette_r'] + [f'jupe_{k}_{j}' for k in range(8) for j in range(3)] + [f'cape_{k}_{j}' for k in range(3) for j in range(4)]
PAL = OS + VIRT; NO = len(PAL); I = {n: i for i, n in enumerate(PAL)}
MIR = np.array([I[n[:-2] + {'_l': '_r', '_r': '_l'}[n[-2:]]] if n[-2:] in ('_l', '_r') else I[f'jupe_{(8 - int(n[5])) % 8}_{n[7]}'] if n.startswith('jupe') else I[f'cape_{2 - int(n[5])}_{n[7]}'] if n.startswith('cape') else i for i, n in enumerate(PAL)])
JUPE_Y, JUPE_R = [.98, .70, .42, .12], [.15, .2, .25, .31]          # identiques à src/view/actors/etoffe.ts
CAPE_X, CAPE_Y = [-.17, 0, .17], [1.42, 1.12, .80, .48, .16]
rad, pi = np.radians, np.pi
def doux(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def cloche(x, c, l): return np.exp(-((x - c) / l) ** 2)
def norme(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def melange(a, b, k): return a * (1 - k) + b * k

class Corps:
    def __init__(s, sexe):
        s.s = sexe; s.f = sexe == 'f'; vide(); ms, arm = importe(TMP + f'/corps/corps_humain_{sexe}.glb'); s.z = {}
        for o in ms:
            p = pos(o)[:, [0, 2, 1]] * [1, 1, -1]; o.data.calc_loop_triangles(); t = np.empty(len(o.data.loop_triangles) * 3, np.int32); o.data.loop_triangles.foreach_get('vertices', t); n = o.name.split('.')[0]; w = poids(o, OS)
            t = t.reshape(-1, 3)
            if n in s.z: a = s.z[n]; t = t + len(a[0]); s.z[n] = (np.concatenate([a[0], p]), np.concatenate([a[1], t]), np.concatenate([a[2], w]))
            else: s.z[n] = (p, t, w)
        s.j = {}
        for b in arm.data.bones: h = arm.matrix_world @ b.head_local; s.j[b.name] = np.array([h.x, h.z, -h.y])
        s.a = {}; s.tetes = []
        for r in ('elfe', 'orque'):
            vide(); ms, _ = importe(TMP + f'/corps/corps_{r}_{sexe}.glb'); o = next(o for o in ms if o.name.startswith('tete')); o.data.calc_loop_triangles(); t = [tuple(x.vertices) for x in o.data.loop_triangles]; s.tetes.append(BVHTree.FromPolygons((pos(o)[:, [0, 2, 1]] * [1, 1, -1]).tolist(), t))
        s.ep = s.j['upperarm_l']; s.k = .86 if s.f else 1.                                # échelle des grosses pièces
        s.ya, s.xm = (1.315, .152) if s.f else (1.345, .2)                                # hauteur des aisselles, demi-largeur du buste
        s.ct = np.array([0, s.j['Head'][1] + (.095 if s.f else .09), -.045 if s.f else .012])   # centre du crâne
    def arbre(s, *zs):
        if zs not in s.a:
            P, T, W, n = [], [], [], 0
            for z in zs: p, t, w = s.z[z]; P.append(p); T.append(t + n); W.append(w); n += len(p)
            P, T, W = map(np.concatenate, (P, T, W)); s.a[zs] = (BVHTree.FromPolygons(P.tolist(), T.tolist()), P, T, W)
        return s.a[zs]
    def rayons(s, O, D, zs, mx=.4, arbres=None):
        O = np.broadcast_to(O, D.shape); r = np.full(D.shape[:-1], np.nan)
        for i in np.ndindex(r.shape):
            for b in arbres or [s.arbre(*zs)[0]]:
                h = b.ray_cast(Vector(O[i]), Vector(D[i]), mx)
                if h[0] is not None: r[i] = np.nanmax([r[i], h[3]])
        return r
    # ── nappes enroulées ; off(θ, t) en mètres
    def torse(s, t0, t1, nv=18, nu=22, off=.012, th=(0, pi), conv=0, lisse=2, xm=None):
        """t : 0 = hanches (y .98), 1 = aisselles, 2 = base du cou ; θ : 0 = devant, π = dos (moitié gauche)"""
        t = np.linspace(t0, t1, nv); t = t[:, None] if t.ndim == 1 else t; th_ = np.linspace(*th, nu)[None]; t, th_ = np.broadcast_arrays(t, th_)      # t0, t1 : nombres ou une valeur par colonne
        y = np.where(t < 1, .98 + (s.ya - .98) * t, s.ya); ph = np.clip(t - 1, 0, 1) * rad(64 if s.f else 66); zc = np.where(y < 1.1, -.03, -.03) + (-.0 if s.f else .01)
        D = np.stack([np.sin(th_) * np.cos(ph), np.sin(ph), np.cos(th_) * np.cos(ph)], -1); O = np.stack([0 * y, y, zc], -1)
        r = s.rayons(O, D, ('torse', 'bassin', 'bras', 'cou')); xm = xm or s.xm; lim = xm / np.maximum(np.abs(D[..., 0]), .05); r = np.where(np.isnan(r), lim, np.minimum(r, lim)); r = np.minimum(r, .34)
        g = lambda a: _flou(a, sym=th[0] == 0, symf=abs(th[1] - pi) < 1e-3)
        for _ in range(conv):
            r = np.maximum(r, g(g(g(r))))
        for _ in range(lisse): r = g(r)
        o = off(th_, t) if callable(off) else off; return O + D * (r + o)[..., None]
    def bras(s, a0, a1, nv=10, nu=14, off=.01, lisse=2, th=(0, 2 * pi)):
        """a : 0 = épaule, 1 = coude, 2 = poignet, 2,3 = main ; θ : 0 = dessous, π/2 = devant, π = dessus. v = 1 côté épaule."""
        a = np.linspace(a1, a0, nv)[:, None]; q = np.linspace(*th, nu)[None]; a, q = np.broadcast_arrays(a, q); J = [s.j[n] for n in ('upperarm_l', 'lowerarm_l', 'hand_l')]; J.append(J[2] + (J[2] - J[1]) * .5)
        O = np.zeros((*a.shape, 3))
        for i in range(3): k = (a >= i) & ((a < i + 1) | (i == 2)) if i else a < 1; O[k] = (J[i] + (J[i + 1] - J[i]) * (a - i)[..., None] * ([1, 1, 2][i]))[k]
        D = np.stack([0 * q, -np.cos(q), np.sin(q)], -1); r = s.rayons(O, D, ('bras', 'avant_bras', 'mains'), .14)
        r = _comble(r); fer = abs(th[1] - th[0] - 2 * pi) < 1e-3
        for _ in range(lisse): r = _flou(r, ferme=fer)
        o = off(q, a) if callable(off) else off; return O + D * (r + o)[..., None]
    def jambe(s, l0, l1, nv=14, nu=16, off=.01, lisse=2, th=(0, 2 * pi), dedans=.004):
        """l : 0 = haut de cuisse (y .93), 1 = genou, 2 = cheville ; θ : 0 = intérieur, π/2 = devant, π = extérieur. v = 1 en haut."""
        l = np.linspace(l1, l0, nv)[:, None]; q = np.linspace(*th, nu)[None]; l, q = np.broadcast_arrays(l, q); g, c = s.j['calf_l'], s.j['foot_l']; h = np.array([.086, .93, -.03 if s.f else -.012]); c = c + [0, .03, 0]
        O = np.where((l < 1)[..., None], h + (g - h) * l[..., None], g + (c - g) * (l - 1)[..., None]); D = np.stack([-np.cos(q), 0 * q, np.sin(q)], -1); r = s.rayons(O, D, ('jambes', 'mollets', 'bassin'), .2)
        r = np.where(D[..., 0] < -.05, np.minimum(np.nan_to_num(r, nan=.2), (O[..., 0] - dedans) / np.maximum(-D[..., 0], .05)), r); r = _comble(r); fer = abs(th[1] - th[0] - 2 * pi) < 1e-3
        for i in range(nv - 2, -1, -1):
            if l[i, 0] > 1.72: r[i] = np.minimum(r[i], r[i + 1] * 1.02)                # la cheville reste fine : on ignore le talon
        for _ in range(lisse): r = _flou(r, ferme=fer)
        o = off(q, l) if callable(off) else off; P = O + D * (r + o)[..., None]; P[..., 0] = np.maximum(P[..., 0], dedans * .6); return P
    def tete(s, p0, p1, nv=14, nu=18, off=.012, th=(0, pi), conv=1, lisse=1, ouvre=None):
        """φ en degrés : -60 = menton, 0 = tempes, 90 = sommet ; ouvre(φ) = demi-angle de l'ouverture du visage (rad)"""
        ph = rad(np.linspace(p0, p1, nv))[:, None]; u = np.linspace(0, 1, nu)[None]; ph, u = np.broadcast_arrays(ph, u); d = ouvre(ph) if ouvre else th[0]; q = d + (th[1] - d) * u
        D = np.stack([np.sin(q) * np.cos(ph), np.sin(ph), np.cos(q) * np.cos(ph)], -1); r = s.rayons(s.ct, D, None, .3, [s.arbre('tete')[0]] + s.tetes); r = _comble(r, .115 * s.k)
        for _ in range(conv): r = np.maximum(r, _flou(_flou(_flou(r))))
        for _ in range(lisse): r = _flou(r)
        o = off(q, ph) if callable(off) else off; return s.ct + D * (r + o)[..., None]
    def jupe(s, y0, y1, r0, r1, nv=14, nu=20, th=(0, pi), forme=1.4, plis=0, nplis=9, off=None, galbe=1., marge=.02):
        """cloche de y1 (haut) à y0 (bas) ; rayons au sol r0 et en haut r1 (None = le corps)"""
        v = np.linspace(0, 1, nv)[:, None]; q = np.linspace(*th, nu)[None]; v, q = np.broadcast_arrays(v, q); y = y0 + (y1 - y0) * v; D = np.stack([np.sin(q), 0 * q, np.cos(q)], -1); O = np.stack([0 * y, y, 0 * y - .03], -1)
        c = s.rayons(O, D, ('bassin', 'jambes', 'mollets', 'torse'), .3); c = np.nan_to_num(c, nan=.0); c = np.maximum.accumulate(c[::-1], 0)[::-1] if 0 else c
        r = r0 + ((np.nanmax(c[-1]) + marge if r1 is None else r1) - r0) * v ** (1 / forme); el = 1 - .16 * np.abs(np.cos(q)) * v; r = r * el; r = np.maximum(r, c + marge); r = np.where(v > .85, melange(r, c + marge, doux(.85, 1, v)), r)
        for _ in range(3): r = _flou(r, sym=th[0] == 0, symf=abs(th[1] - pi) < 1e-3)
        r = r + plis * (1 - v) ** .8 * np.cos(q * nplis * 2); o = off(q, v) if callable(off) else 0; return O + D * (r + o)[..., None]
    def dome(s, b0, b1, a0=-100, a1=100, r=(.125, .115, .12), nv=8, nu=16, c=(0, 0, 0), chute=.02, off=None, incl=0):
        """épaulière : β (degrés) de l'encolure (-60) au bras (110) ; α de l'avant (-100) à l'arrière (100). v = 1 côté cou."""
        b = rad(np.linspace(b1, b0, nv))[:, None]; a = rad(np.linspace(a0, a1, nu))[None]; b, a = np.broadcast_arrays(b, a); k = s.k; o = off(a, b) if callable(off) else 0; rx, ry, rz = r
        x = (rx + o) * np.sin(b); h = np.cos(b * .92) ; y = (ry + o) * h * np.cos(a * .9) - chute * np.abs(np.sin(a)) ** 3 - np.where(b > 1.2, (b - 1.2) * .05, 0); z = -(rz + o) * np.sin(a) * (.55 + .45 * np.maximum(np.cos(b * .75), 0) ** .8)
        P = np.stack([x, y, z], -1); e = rad(incl); P[..., 0], P[..., 1] = P[..., 0] * np.cos(e) + P[..., 1] * np.sin(e), -P[..., 0] * np.sin(e) + P[..., 1] * np.cos(e); return s.ep + (P + np.array(c)) * k

def _flou(a, ferme=False, sym=False, symf=False):
    """moyenne [1 2 1] sur les deux axes ; sym : bord u=0 symétrique (devant), symf : bord u=1 symétrique (dos)"""
    g = a[:, -2:-1] if ferme else a[:, 1:2] if sym else a[:, :1]; d = a[:, 1:2] if ferme else a[:, -2:-1] if symf else a[:, -1:]
    e = np.concatenate([g, a, d], 1); a = (e[:, :-2] + 2 * e[:, 1:-1] + e[:, 2:]) / 4; e = np.concatenate([a[:1], a, a[-1:]], 0); return (e[:-2] + 2 * e[1:-1] + e[2:]) / 4
def _comble(r, defaut=.06):
    """trous des rayons perdus : valeur de la rangée voisine"""
    m = np.isnan(r)
    for _ in range(len(r)):
        if not m.any(): break
        for d in (1, -1):
            s = np.roll(r, d, 0); s[0 if d > 0 else -1] = np.nan; r = np.where(np.isnan(r), s, r)
        m = np.isnan(r)
    return np.nan_to_num(r, nan=defaut)

def tige(pts, r, k=8, plat=1.):
    """tube le long d'une ligne (cornes, pointes, cordons) ; r : rayon par point ; plat : aplatissement"""
    p = np.asarray(pts, float); n = len(p); r = np.broadcast_to(r, n); T = norme(np.gradient(p, axis=0)); u = np.cross(T[0], [0, 0, 1.]); u = np.cross(T[0], [0, 1., 0]) if np.linalg.norm(u) < .2 else u; u = u / np.linalg.norm(u); out = []
    for i in range(n):
        u = norme(u - T[i] * (u @ T[i])); w = np.cross(T[i], u); a = np.linspace(0, 2 * pi, k + 1); out.append(p[i] + r[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w * plat))
    return np.stack(out)
def courbe(pts, n):
    """Catmull-Rom"""
    p = np.asarray(pts, float); p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]]); t = np.linspace(0, len(p) - 3 - 1e-6, n); i = t.astype(int); f = (t - i)[:, None]; a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
def ruban(A, B, nu=5, bombe=0., vers=None):
    """nappe entre deux lignes A (u=0) et B (u=1) ; bombée selon `vers`"""
    A, B = np.asarray(A, float), np.asarray(B, float); u = np.linspace(0, 1, nu)[None, :, None]; P = A[:, None] * (1 - u) + B[:, None] * u
    if bombe: P = P + np.asarray(vers, float) * (bombe * np.sin(pi * u))
    return P
def tourne(P, axe, deg, c=(0, 0, 0)):
    a = norme(np.asarray(axe, float)); t = rad(deg); c = np.asarray(c, float); v = P - c; return c + v * np.cos(t) + np.cross(a, v) * np.sin(t) + a * (v @ a)[..., None] * (1 - np.cos(t))

# ───────────── poids
def poids_corps(C, P, garde=None, zs=('torse', 'bassin', 'bras', 'avant_bras', 'jambes', 'mollets', 'pieds', 'cou', 'mains'), lisse=1):
    b, V, T, W = C.arbre(*zs); g = P.reshape(-1, 3); out = np.zeros((len(g), NO))
    for i, p in enumerate(g):
        l, _, t, _ = b.find_nearest(Vector(p)); a, c, d = V[T[t]]; l = np.array(l); v0, v1, v2 = c - a, d - a, l - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; k = d00 * d11 - d01 * d01 or 1e-12
        y = np.clip((d11 * d20 - d01 * d21) / k, 0, 1); z = np.clip((d00 * d21 - d01 * d20) / k, 0, 1 - y); out[i, :len(OS)] = W[T[t]].T @ np.array([1 - y - z, y, z])
    if garde is not None:
        m = np.zeros(NO); m[[I[n] for n in garde]] = 1; o = out * m; s = o.sum(1, keepdims=True); o[(s < .02)[:, 0], I[garde[0]]] = 1; out = o
    out = out.reshape(*P.shape[:-1], NO)
    for _ in range(lisse if P.ndim == 3 else 0): e = np.concatenate([out[:1], out, out[-1:]]); out = (e[:-2] + 2 * e[1:-1] + e[2:]) / 4
    return out / out.sum(-1, keepdims=True)
def rigide(d):
    def f(C, P):
        w = np.zeros((*P.shape[:-1], NO))
        for n, k in d.items(): w[..., I[n]] = k
        return w
    return f
def poids_jupe(C, P):
    """8 chaînes autour du bassin, 3 segments ; fondu vers le bassin en haut"""
    w = np.zeros((*P.shape[:-1], NO)); a = (np.arctan2(P[..., 0], P[..., 2] + .03) / (pi / 4)) % 8; k0 = np.floor(a).astype(int) % 8; f = a - np.floor(a); y = P[..., 1]
    h = doux(1.02, .93, y); s1 = doux(.75, .65, y); s2 = doux(.47, .37, y); seg = [1 - s1, s1 * (1 - s2), s1 * s2]; w[..., I['pelvis']] = 1 - h
    for j in range(3):
        for c, q in ((k0, 1 - f), ((k0 + 1) % 8, f)): np.add.at(w, (*np.indices(y.shape), np.array([I[f'jupe_{k}_{j}'] for k in range(8)])[c]), h * seg[j] * q)
    return w
def poids_cape(C, P):
    w = np.zeros((*P.shape[:-1], NO)); y = P[..., 1]; l = .17 * (1 + np.clip((1.42 - y) / .31, 0, 4) * .13); a = np.clip(P[..., 0] / l + 1, 0, 2); k0 = np.minimum(np.floor(a).astype(int), 1); f = a - k0
    s = [doux(CAPE_Y[j] + .05, CAPE_Y[j] - .05, y) for j in (1, 2, 3)]; seg = [1 - s[0], s[0] * (1 - s[1]), s[0] * s[1] * (1 - s[2]), s[0] * s[1] * s[2]]; h = doux(1.47, 1.38, y); w[..., I['spine_03']] = 1 - h
    for j in range(4):
        for c, q in ((k0, 1 - f), (k0 + 1, f)): np.add.at(w, (*np.indices(y.shape), np.array([I[f'cape_{k}_{j}'] for k in range(3)])[c]), h * seg[j] * q)
    return w
BUSTE = ['spine_03', 'spine_02', 'spine_01', 'pelvis']

# ───────────── pièces, atlas, sortie
class Piece:
    def __init__(s, ens, slot, label, tier, hides, **k): s.ens, s.slot, s.nappes, s.fiche = ens, slot, [], dict(slot=slot, armor=ens.armor, tier=tier, label=label, hides=hides, **k)
    def nappe(s, nom, geo, peint, poids=None, sym=False, epais=0., bords='bhgd', ferme=False, dens=1., inv=False, ao=1., garde=None, ptaille=None, uv=None):
        """geo(C) → grille ; peint(toile) ; poids : fonction(C, P) ou None (celui du corps, limité à `garde`) ; sym : ajoute le miroir ; uv : reprend la peinture d'une autre nappe"""
        s.nappes.append(dict(nom=f'{s.slot}.{nom}', geo=geo, peint=peint, poids=poids or (lambda C, P: poids_corps(C, P, garde)), sym=sym, epais=epais, bords=bords, ferme=ferme, dens=dens, inv=inv, ao=ao, ptaille=ptaille, uv=uv and f'{s.slot}.{uv}')); return s

    def maille(s, nom, geo, peint, sym=True, dens=1.):
        """geo(C) → (sommets, normales, uv, triangles, poids) : surface libre tirée du corps"""
        s.nappes.append(dict(nom=f'{s.slot}.{nom}', geo=geo, peint=peint, libre=True, sym=sym, epais=0, ferme=False, dens=dens, inv=False, ao=0, uv=None, ptaille=None)); return s

    def meches(s, nom, geo, peint, poids, sym, garde):
        """geo(C) → liste de (bord gauche, bord droit) ; toutes partagent un petit carré de peinture"""
        def f(C):
            V, N, U, F, W, n = [], [], [], [], [], 0
            for i, (A, B, m) in enumerate(geo(C)):
                P = np.stack([A, (A + B) / 2 + norme(np.cross(B - A, np.gradient(A, axis=0))) * np.linalg.norm(B - A, axis=1, keepdims=True) * .22, B], 1); k = len(A); V.append(P.reshape(-1, 3)); N.append(norme(normales(P).reshape(-1, 3) * .25 + m)); u0 = (i * .37) % .8; u, v = np.meshgrid(u0 + np.array([0, .1, .2]), np.linspace(1, 0, k)); U.append(np.stack([u, v], -1).reshape(-1, 2)); q = np.arange(k * 3).reshape(k, 3) + n; F += [np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], -1).reshape(-1, 3), np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 3)]; n += k * 3; w = (poids or (lambda C, P: poids_corps(C, P, garde)))(C, A[:1]); W.append(np.repeat(w, k * 3, 0))
            return np.concatenate(V), np.concatenate(N), np.concatenate(U), np.concatenate(F), np.concatenate(W)
        s.maille(nom, f, peint, sym, .5); s.nappes[-1]['ptaille'] = (.16, .07); return s

def normales(P, ferme=False):
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
    if ferme: d = P[:, 1] - P[:, -2]; du[:, 0] = du[:, -1] = d / 2
    n = np.cross(du, dv); l = np.linalg.norm(n, axis=-1); m = l < 1e-10
    n = norme(n)
    if m.any(): q = norme(np.nanmean(np.where(m[..., None], np.nan, n), 1)); n = np.where(m[..., None], q[:, None], n)
    return n

class Ens:
    """une tenue : ses pièces, une planche de textures 1024"""
    def __init__(s, nom, teintes, lueur=None, cle=None): s.cle, s.nom, s.armor, s.teintes, s.lueur, s.pieces = cle or nom, nom, nom.split('_')[0] if not nom.startswith('cape') else None, teintes, lueur, []
    def piece(s, slot, label, tier, hides=(), **k): p = Piece(s, slot, label, tier, list(hides), **k); s.pieces.append(p); return p

    def forge(s, CC, T=1024, dens=700, seul=None):
        """CC : {'f': Corps, 'm': Corps}"""
        from peinture import Toile
        L = [n for p in s.pieces for n in p.nappes]; G = {}
        for n in L:
            for x, C in CC.items():
                if n.get('libre'): G[n['nom'], x] = n['geo'](C); continue
                P = np.asarray(n['geo'](C), float); N = normales(P, n['ferme'])
                if n['inv']: N = -N
                G[n['nom'], x] = (P, N)
        # taille réelle de chaque nappe → atlas
        rects = []
        for n in L:
            if n['uv']: continue
            P = G[n['nom'], 'm'][0]
            if n.get('libre'): e = np.ptp(P, 0); n['WH'] = n['ptaille'] or (e[0], e[2]); rects.append((n, n['WH'][0] * n['dens'], n['WH'][1] * n['dens'])); continue
            W = np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1).max(); H = np.linalg.norm(np.diff(P, axis=0), axis=-1).sum(0).max(); n['WH'] = n['ptaille'] or (W, H); rects.append((n, n['WH'][0] * n['dens'], n['WH'][1] * n['dens']))
        lo, hi = 100., 4000.
        for _ in range(18):
            d = (lo + hi) / 2; ok = _range(rects, d, T)
            if ok: lo, best = d, ok
            else: hi = d
        print(f'  {s.nom} : {len(rects)} nappes, densité {lo:.0f} px/m'); im = {k: np.zeros((T, T, c), np.float32) for k, c in (('coul', 3), ('rel', 3), ('mat', 3))}; im['rel'][..., :2] = .5; plein = np.zeros((T, T), bool)
        # occlusion : corps + pièce entière, sur le corps m
        C = CC['m']; dirs = _hemisphere(28)
        for p in s.pieces:
            V, F, n0 = [], [], 0; b = C.arbre('torse', 'bras', 'bassin', 'jambes', 'mollets', 'tete', 'cou', 'avant_bras'); V.append(b[1]); F += b[2].tolist(); n0 = len(b[1])
            for n in p.nappes:
                if n.get('libre'): n['AO'] = np.ones((2, 2)); continue
                P = G[n['nom'], 'm'][0]; a, q = P.shape[:2]
                for m in ([1, 1, 1], [-1, 1, 1]) if n['sym'] else ([1, 1, 1],): V.append((P * m).reshape(-1, 3)); i = np.arange(a * q).reshape(a, q) + n0; F += np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4).tolist(); n0 += a * q
            tr = BVHTree.FromPolygons(np.concatenate(V).tolist(), F)
            for n in p.nappes:
                if n['uv'] or n.get('libre'): continue
                P, N = G[n['nom'], 'm']; ao = np.ones(P.shape[:2])
                if n['ao']:
                    for i in np.ndindex(ao.shape):
                        nn = N[i]; t = norme(np.cross(nn, [.3, .8, .51])); b_ = np.cross(nn, t); o = Vector(P[i] + nn * .005); k = 0.
                        for e in dirs:
                            h = tr.ray_cast(o, Vector(t * e[0] + b_ * e[1] + nn * e[2]), .16)
                            if h[0] is not None: k += 1 - h[3] / .16
                        ao[i] = 1 - k / len(dirs)
                n['AO'] = ao
        for (n, _, _), (x, y, w, h) in zip(rects, best):
            W, H = n['WH']; t = Toile(W, H, w, h, abs(hash_(n['nom'])) % 9999); t.g = G[n['nom'], 'm'][0]; n['peint'](t); c, r, m = t.finit(_agrandit(n['AO'], h, w) ** (1.15 * n['ao'] or 1)); pad = 3; md = ('wrap' if n['ferme'] else 'edge')
            for k, a in (('coul', c), ('rel', r), ('mat', m)): im[k][y - pad:y + h + pad, x - pad:x + w + pad] = np.pad(np.pad(a, ((0, 0), (pad, pad), (0, 0)), mode=md), ((pad, pad), (0, 0), (0, 0)), mode='edge')
            n['R'] = (x, y, w, h)
        par = {n['nom']: n for n in L}
        d = TMP + '/armures'; os.makedirs(d, exist_ok=True)
        for k, f in (('coul', 'couleur'), ('rel', 'relief'), ('mat', 'matiere')): ecrit_png(f'{d}/{s.nom}.{f}.png', im[k])
        fiches = {}
        for p in s.pieces:
            for x, C in CC.items():
                V, N, U, W, F, n0 = [], [], [], [], [], 0
                for n in p.nappes:
                    q = n if not n['uv'] else par[n['uv']]; X, Y, w, h = q['R']
                    if n.get('libre'):
                        vs, ns, uv, fs, ws = G[n['nom'], x]; us = (uv * [w - 1, h - 1] + [X + .5, Y + .5]) / T; us[:, 1] = 1 - us[:, 1]; fs = np.concatenate([fs, fs[:, 2:]], 1)
                        for m in (1, -1) if n['sym'] else (1,): V.append(vs * [m, 1, 1]); N.append(ns * [m, 1, 1]); U.append(us); W.append(ws if m > 0 else ws[:, MIR]); F.append((fs if m > 0 else fs[:, ::-1]) + n0); n0 += len(vs)
                        continue
                    P, NN = G[n['nom'], x]; a, b = P.shape[:2]; u, v = np.meshgrid((X + .5 + np.linspace(0, 1, b) * (w - 1)) / T, (Y + .5 + np.linspace(0, 1, a) * (h - 1)) / T); uv = np.stack([u, 1 - v], -1); pw = n['poids'](C, P); i = np.arange(a * b).reshape(a, b); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
                    if n['inv']: f = f[:, ::-1]
                    vs, ns, us, ws, fs, k = [P.reshape(-1, 3)], [NN.reshape(-1, 3)], [uv.reshape(-1, 2)], [pw.reshape(-1, NO)], [f], a * b
                    if n['epais']:
                        for c in n['bords']:
                            if c in 'gd' and n['ferme']: continue
                            e = {'b': (np.s_[0], np.s_[1]), 'h': (np.s_[-1], np.s_[-2]), 'g': (np.s_[:, 0], np.s_[:, 1]), 'd': (np.s_[:, -1], np.s_[:, -2])}[c]; A, B = P[e[0]], P[e[1]]; o = norme(A - B); m = len(A); vs += [A, A - NN[e[0]] * n['epais'] - o * n['epais'] * .15]; ns += [norme(o + NN[e[0]] * .3), norme(o - NN[e[0]] * .4)]; us += [uv[e[0]]] * 2; ws += [pw[e[0]]] * 2; j = np.arange(m); g = np.stack([k + j[:-1], k + j[1:], k + m + j[1:], k + m + j[:-1]], -1); fs.append(g[:, ::-1] if (c in 'bd') != n['inv'] else g); k += 2 * m
                    vs, ns, us, ws, fs = map(np.concatenate, (vs, ns, us, ws, fs))
                    for m in (1, -1) if n['sym'] else (1,): V.append(vs * [m, 1, 1]); N.append(ns * [m, 1, 1]); U.append(us); W.append(ws if m > 0 else ws[:, MIR]); F.append((fs if m > 0 else fs[:, ::-1]) + n0); n0 += len(vs)
                V, N, U, W, F = map(np.concatenate, (V, N, U, W, F)); tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); ar = np.linalg.norm(np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]), axis=1); tri = tri[ar > 1e-9]
                ecrit_glb(f'{d}/{s.nom}_{p.slot}_{x}.glb', p.slot, V, N, U, W, tri)
            cle = f'{s.cle}_{p.slot}' if p.slot != 'cape' else s.nom; f = {k: v for k, v in p.fiche.items() if v is not None}
            fiches[cle] = dict(**f, files={x: f'equipement/armures/{s.nom}_{p.slot}_{x}.glb' for x in 'fm'}, tintable=True, planche=f'equipement/armures/{s.nom}', teintes=s.teintes, **({'lueur': s.lueur} if s.lueur and p.fiche.get('lueur') is None else {})); print(f'    {cle:22s} {len(tri):6d} triangles')
        ecrit_fiches(s.nom, fiches)

def ecrit_fiches(nom, fiches): json.dump(fiches, open(f'{TMP}/armures/{nom}.fiches.json', 'w', encoding='utf8'), ensure_ascii=False)
def hash_(s):
    h = 7
    for c in s: h = (h * 31 + ord(c)) & 0xffffff
    return h
def _agrandit(a, h, w):
    y, x = np.meshgrid(np.linspace(0, a.shape[0] - 1, h), np.linspace(0, a.shape[1] - 1, w), indexing='ij'); i, j = np.minimum(y.astype(int), a.shape[0] - 2), np.minimum(x.astype(int), a.shape[1] - 2); f, g = y - i, x - j
    return (a[i, j] * (1 - g) + a[i, j + 1] * g) * (1 - f) + (a[i + 1, j] * (1 - g) + a[i + 1, j + 1] * g) * f
def _hemisphere(n):
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * pi * (3 - 5 ** .5); return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], -1)
def _range(rects, d, T, m=8):
    """rangement en étagères, plus hautes d'abord"""
    S = [(max(10, int(w * d)), max(10, int(h * d))) for _, w, h in rects]
    if any(w + m > T or h + m > T for w, h in S): return None
    ciel = [(0, 0, T)]; out = [None] * len(S)                       # ligne de ciel : (x, y, largeur)
    for i in sorted(range(len(S)), key=lambda i: (-S[i][1], -S[i][0])):
        w, h = S[i][0] + m, S[i][1] + m; mieux = None
        for a in range(len(ciel)):
            x, l, y, b = ciel[a][0], 0, 0, a
            while b < len(ciel) and l < w: y = max(y, ciel[b][1]); l += ciel[b][2]; b += 1
            if l < w or y + h > T: continue
            if mieux is None or (y + h, x) < mieux[:2]: mieux = (y + h, x, y)
        if not mieux: return None
        _, x, y = mieux; out[i] = (x + m // 2, y + m // 2, S[i][0], S[i][1]); neuf = []
        for cx, cy, cl in ciel:
            if cx + cl <= x or cx >= x + w: neuf.append((cx, cy, cl)); continue
            if cx < x: neuf.append((cx, cy, x - cx))
            if cx + cl > x + w: neuf.append((x + w, cy, cx + cl - x - w))
        neuf.append((x, y + h, w)); ciel = sorted(neuf)
    return out

def ecrit_glb(f, nom, V, N, U, W, tri):
    """un maillage, 4 poids par sommet, articulations au repos à l'identité (seuls les noms comptent)"""
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = np.where(w < .01, 0, w); w /= w.sum(1, keepdims=True); us = sorted(set(o[w > 0].tolist())); r = np.zeros(NO, int); r[us] = np.arange(len(us)); J = np.where(w > 0, r[o], 0).astype(np.uint8); n = norme(N)
    L = [(V.astype('<f4'), 5126, 'VEC3', 34962), (n.astype('<f4'), 5126, 'VEC3', 34962), (U.astype('<f4'), 5126, 'VEC2', 34962), (J, 5121, 'VEC4', 34962), (w.astype('<f4'), 5126, 'VEC4', 34962), (tri.astype('<u4').ravel(), 5125, 'SCALAR', 34963), (np.tile(np.eye(4, dtype='<f4').ravel(), (len(us), 1)), 5126, 'MAT4', None)]
    b, vues, acc = b'', [], []
    for a, ct, ty, cib in L:
        d = a.tobytes(); vues.append(dict(buffer=0, byteOffset=len(b), byteLength=len(d), **({'target': cib} if cib else {}))); acc.append(dict(bufferView=len(vues) - 1, componentType=ct, count=len(a), type=ty)); b += d + b'\0' * (-len(d) % 4)
    acc[0]['min'], acc[0]['max'] = V.min(0).tolist(), V.max(0).tolist(); k = len(us)
    g = dict(asset=dict(version='2.0', generator='forge des armures'), scene=0, scenes=[dict(nodes=[k, k + 1])], nodes=[dict(name=PAL[i]) for i in us] + [dict(name='squelette', children=list(range(k))), dict(name=nom, mesh=0, skin=0)], skins=[dict(joints=list(range(k)), inverseBindMatrices=6)], meshes=[dict(name=nom, primitives=[dict(attributes=dict(POSITION=0, NORMAL=1, TEXCOORD_0=2, JOINTS_0=3, WEIGHTS_0=4), indices=5)])], buffers=[dict(byteLength=len(b))], bufferViews=vues, accessors=acc)
    j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4); open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)
