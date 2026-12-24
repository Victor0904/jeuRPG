# Boîte à outils des monstres humanoïdes : sculpture par champs de distance, maillage, dépliage, poids, cuisson et écriture GLB.
# Tout est dans le repère glTF du jeu (Y en haut, +Z devant, gauche du personnage = +X), pose en T, mètres.
# Chaîne : opérations de sculpture -> grille -> maillage dense (OpenVDB) -> décimation (Blender) -> dépliage -> texels évalués
# directement dans le champ (normales exactes, creux, arêtes) -> peinture numpy -> GLB à la main (squelette UAL inchangé).
import bpy, openvdb, json, math, os, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
SRC = RACINE + '/assets-src/'
CACHE = os.environ.get('HUMANOIDES_CACHE', os.path.join(os.environ.get('TEMP', '/tmp'), 'jeurpg-humanoides')).replace('\\', '/') + '/'
os.makedirs(CACHE, exist_ok=True)
f32 = np.float32
T0 = time.time()
def dit(*a): print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)

# ───────────── Lecture glTF / GLB
def lit_gltf(f):
    b = open(f, 'rb').read(); d = os.path.dirname(f)
    if b[:4] == b'glTF':
        n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bufs = [b[28 + n:]]
    else:
        j = json.loads(b); bufs = [open(os.path.join(d, x['uri'].replace('%20', ' ')), 'rb').read() for x in j['buffers']]
    CT = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = NC[a['type']]; t = np.dtype(CT[a['componentType']])
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * c
        r = np.ndarray((a['count'], c), t, bufs[v['buffer']], o, (st, t.itemsize)).copy()
        return r.astype(f32) / np.iinfo(t).max if a.get('normalized') else r
    return j, acc

def q2m(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def rot(axe, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axe])

def os_monde(j):
    """nom -> (position, rotation) au repos dans le monde, dans l'ordre des articulations"""
    N = j['nodes']; r = {}
    def va(i, R, p):
        n = N[i]; R2 = R @ q2m(n.get('rotation', [0, 0, 0, 1])); p2 = p + R @ np.array(n.get('translation', [0, 0, 0.]))
        r[n.get('name', '?')] = (p2, R2)
        for c in n.get('children', []): va(c, R2, p2)
    for i in j['scenes'][0]['nodes']: va(i, np.eye(3), np.zeros(3))
    return r

_ju, _ = lit_gltf(SRC + 'anims1/Unreal-Godot/UAL1_Standard.glb')
OS = [_ju['nodes'][i]['name'] for i in _ju['skins'][0]['joints']]                 # les 65 noms, dans l'ordre
IOS = {n: i for i, n in enumerate(OS)}
_par = {_ju['nodes'][c]['name']: n['name'] for n in _ju['nodes'] for c in n.get('children', [])}
PARENT = [IOS.get(_par[n], -1) for n in OS]
_w = os_monde(_ju)
UAL_P = np.array([_w[n][0] for n in OS]); UAL_R = np.array([_w[n][1] for n in OS])  # repos UAL : orientation gardée telle quelle

class Squelette:
    """Positions des articulations du modèle. L'orientation au repos est TOUJOURS celle d'UAL : les pistes de rotation
    d'ual.glb s'appliquent donc sans reciblage, quelles que soient les proportions."""
    def __init__(s, pos): s.p = np.array(pos, float)
    def __getitem__(s, n): return s.p[IOS[n]]
    def __setitem__(s, n, v): s.p[IOS[n]] = v
    def copie(s): return Squelette(s.p.copy())
    def sous(s, n):
        k = [IOS[n]]
        for i, p in enumerate(PARENT):
            if p in k: k.append(i)
        return k
    def etire(s, n, f):
        """allonge l'os qui mène à n (vecteur parent -> n multiplié par f) ; f scalaire ou (3,)"""
        i = IOS[n]; d = (s.p[i] - s.p[PARENT[i]]) * (np.asarray(f) - 1); s.p[s.sous(n)] += d; return s
    def etire2(s, n, f):
        for c in 'lr': s.etire(f'{n}_{c}', f)
        return s
    def decale(s, n, d): s.p[s.sous(n)] += d; return s
    def tourne(s, n, R, seul=None):
        """tourne la sous-chaîne autour de n (sert à voûter un dos dans la pose de repos)"""
        k = s.sous(n); c = s.p[IOS[n]].copy(); s.p[k] = (s.p[k] - c) @ np.asarray(R).T + c; return s

class Maillage:
    """P sommets, F triangles, W poids denses (N×65), UV source, images source par triangle"""
    def __init__(s, P, F, W, UV=None, mat=None, noms=None, N=None): s.P, s.F, s.W, s.UV, s.mat, s.noms, s.N, s.UVc = P, F, W, UV, mat, noms, N, None
    def copie(s): return Maillage(*[None if a is None else a.copy() for a in (s.P, s.F, s.W, s.UV, s.mat)], s.noms, s.N)
    def garde(s, mf):
        """ne garde que les faces du masque"""
        F = s.F[mf]; u, inv = np.unique(F, return_inverse=True); s.F = inv.reshape(-1, 3); s.P = s.P[u]; s.W = s.W[u]
        if s.UV is not None: s.UV = s.UV[u]
        if s.N is not None: s.N = s.N[u]
        if s.mat is not None: s.mat = s.mat[mf]
        return s

def charge(f, seul=None, sauf=None):
    """glTF -> (Maillage réuni, Squelette). mat = indice du primitif d'origine ; noms = ses noms."""
    j, acc = lit_gltf(SRC + f); w = os_monde(j); J = [j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
    pos = UAL_P.copy(); connus = [n in w for n in OS]
    for i, n in enumerate(OS):
        if n in w: pos[i] = w[n][0]
        else: pos[i] = pos[PARENT[i]] + (UAL_P[i] - UAL_P[PARENT[i]]) * .8                  # auriculaire, bout du pied : os vides
    P, F, W, U, M, noms, Ns, n0 = [], [], [], [], [], [], [], 0
    for m in j['meshes']:
        nom = m.get('name', '')
        if nom.startswith('Icosphere') or (seul and nom not in seul) or (sauf and nom in sauf): continue
        for p in m['primitives']:
            a = p['attributes']; V = acc(a['POSITION']).astype(float); jo = acc(a['JOINTS_0']); we = acc(a['WEIGHTS_0'])
            X = np.zeros((len(V), 65)); idx = np.array([IOS[n] for n in J])[jo]
            for k in range(4): X[np.arange(len(V)), idx[:, k]] += we[:, k]
            f_ = acc(p['indices']).reshape(-1, 3).astype(int); P.append(V); F.append(f_ + n0); W.append(X); Ns.append(acc(a['NORMAL']).astype(float)); U.append(acc(a['TEXCOORD_0'])); M.append(np.full(len(f_), len(noms))); noms.append(nom); n0 += len(V)
    return Maillage(np.concatenate(P), np.concatenate(F), np.concatenate(W), np.concatenate(U), np.concatenate(M), noms, np.concatenate(Ns)), Squelette(pos)

def soude(m, taux=1.):
    """fusionne les sommets dédoublés aux coutures (UV source gardés par coin dans UVc) et décime au taux voulu"""
    _, i0, inv = np.unique(m.P.round(5), axis=0, return_index=True, return_inverse=True); F = inv.ravel()[m.F]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    r = Maillage(m.P[i0], F[ok], m.W[i0], None, m.mat[ok], m.noms); r.UVc = m.UV[m.F[ok]]
    if taux < 1:
        o = objet(r.P, r.F); me = o.data; me.uv_layers.new(name='u').data.foreach_set('uv', r.UVc.astype(f32).ravel())
        for i in range(len(m.noms)): me.materials.append(bpy.data.materials.new(str(i)))
        me.polygons.foreach_set('material_index', r.mat.astype(np.int32)); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = taux; d.use_collapse_triangulate = True
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); P, F = tableaux(me); u = np.empty(F.size * 2, f32); me.uv_layers[0].data.foreach_get('uv', u); k = np.empty(len(F), np.int32); me.polygons.foreach_get('material_index', k)
        q, inv = np.unique(F, return_inverse=True); P = P[q]; bpy.data.objects.remove(o); r = Maillage(P, inv.reshape(-1, 3), poids_corps(r)(P), None, k, m.noms); r.UVc = u.reshape(-1, 3, 2)
    return r

def repose(m, sq, sq2, M=None):
    """adapte un corps source à un nouveau squelette. M : {os: matrice 3×3 ou (sx,sy,sz)} appliquée autour de l'articulation (héritée par les enfants sauf valeur propre)."""
    G = []
    for i, n in enumerate(OS):
        if M and n in M: G.append(np.diag(M[n]) if np.ndim(M[n]) == 1 else np.asarray(M[n]))
        else: G.append(G[PARENT[i]] if PARENT[i] >= 0 else np.eye(3))
    r = np.zeros_like(m.P)
    for i in range(65):
        k = m.W[:, i] > 0
        if k.any(): r[k] += m.W[k, i, None] * ((m.P[k] - sq.p[i]) @ G[i].T + sq2.p[i])
    m = m.copie(); m.P = r / m.W.sum(1, keepdims=True); return m

# ───────────── Bruits (vectorisés, déterministes)
_pg = np.random.default_rng(7); _perm = _pg.permutation(256).astype(np.int32); _perm = np.concatenate([_perm, _perm, _perm])
_grad = _pg.normal(size=(256, 3)).astype(f32); _grad /= np.linalg.norm(_grad, axis=1, keepdims=True); _al = _pg.random((256, 4)).astype(f32)
def _h(i, j, k): return _perm[_perm[_perm[i & 255] + (j & 255)] + (k & 255)]
def perlin(X, Y, Z):
    x0, y0, z0 = np.floor(X), np.floor(Y), np.floor(Z); i, j, k = x0.astype(np.int32), y0.astype(np.int32), z0.astype(np.int32)
    x, y, z = X - x0, Y - y0, Z - z0; u, v, w = (t * t * t * (t * (t * 6 - 15) + 10) for t in (x, y, z)); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                g = _grad[_h(i + a, j + b, k + c)]
                r = r + (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w) * (g[..., 0] * (x - a) + g[..., 1] * (y - b) + g[..., 2] * (z - c))
    return (r * 1.6).astype(f32)
def bruit(P, freq, oct=3, graine=0, et=(1, 1, 1), crete=False):
    """bruit fractal ~[-1,1] ; et = étirement par axe ; crete = arêtes vives (0..1)"""
    r = 0; a = 1; s = 0
    for o in range(oct):
        n = perlin(P[..., 0] * freq * et[0] + graine * 17.3 + o * 5.1, P[..., 1] * freq * et[1] + graine * 3.7, P[..., 2] * freq * et[2] - graine * 9.1)
        r = r + a * ((1 - np.abs(n) * 2).clip(0) if crete else n); s += a; a *= .5; freq *= 2.03
    return r / s
def cellules(P, freq, graine=0, et=(1, 1, 1)):
    """Worley : (distance au plus proche F1, F2-F1, valeur aléatoire de la cellule)"""
    X = np.stack([P[..., i] * freq * et[i] + graine * (7.7 + i) for i in range(3)], -1); B = np.floor(X).astype(np.int32); f = X - B
    d1 = np.full(X.shape[:-1], 9, f32); d2 = d1.copy(); v = np.zeros_like(d1)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = _al[_h(B[..., 0] + a, B[..., 1] + b, B[..., 2] + c)]
                d = np.sqrt((a + q[..., 0] - f[..., 0]) ** 2 + (b + q[..., 1] - f[..., 1]) ** 2 + (c + q[..., 2] - f[..., 2]) ** 2)
                m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); v = np.where(m, q[..., 3], v); d1 = np.where(m, d, d1)
    return d1, d2 - d1, v
def pas(x, a, b): t = ((x - a) / (b - a)).clip(0, 1); return t * t * (3 - 2 * t)
def mel(a, b, t): return a + (b - a) * t

# ───────────── Formes : objets (f(x,y,z) -> distance, boîte lo/hi, matière)
class Forme:
    __slots__ = ('f', 'lo', 'hi', 'm')
    def __init__(s, f, lo, hi, m=0): s.f, s.lo, s.hi, s.m = f, np.asarray(lo, float), np.asarray(hi, float), m
def lisse_min(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = (.5 + .5 * (b - a) / k).clip(0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def boule(c, r, m=0):
    c = np.asarray(c, float); return Forme(lambda x, y, z: np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r, c - r, c + r, m)
def ell(c, r, R=None, m=0):
    """ellipsoïde de rayons r, tourné par R (colonnes = axes)"""
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), 3)
    def f(x, y, z):
        x, y, z = x - c[0], y - c[1], z - c[2]
        if R is not None: x, y, z = (R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3))
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    e = r if R is None else np.sqrt(((np.asarray(R) * r) ** 2).sum(1)); return Forme(f, c - e, c + e, m)
def courbe(P, n=5):
    """Catmull-Rom : points de contrôle (colonnes libres, ex. x,y,z,rayon) -> points denses"""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); r = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        for t in np.arange(n) / n: r.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(r + [P[-1]])
def tube(P, r=None, m=0, plat=None, lisse=4, k=0, cannele=None):
    """tube de rayon variable. P : points (x,y,z[,r]). plat=(axe, facteur) aplatit la section selon l'axe. cannele=(n, prof, torsion)"""
    P = np.asarray(P, float)
    if P.shape[1] == 3: P = np.c_[P, np.broadcast_to(r, len(P))]
    if lisse > 1 and len(P) > 2: P = courbe(P, lisse)
    P[:, 3] = P[:, 3].clip(1e-4); n = None
    if plat: n = np.asarray(plat[0], float); n /= np.linalg.norm(n); g = 1 / plat[1]
    def f(x, y, z):
        d = None
        for a, b in zip(P[:-1], P[1:]):
            u = b[:3] - a[:3]; L = max(u @ u, 1e-12); px, py, pz = x - a[0], y - a[1], z - a[2]
            t = ((px * u[0] + py * u[1] + pz * u[2]) / L).clip(0, 1); qx, qy, qz = px - t * u[0], py - t * u[1], pz - t * u[2]
            if n is not None: s = (qx * n[0] + qy * n[1] + qz * n[2]) * (g - 1); qx, qy, qz = qx + s * n[0], qy + s * n[1], qz + s * n[2]
            e = np.sqrt(qx * qx + qy * qy + qz * qz) - (a[3] + (b[3] - a[3]) * t)
            if n is not None: e = e / max(g, 1) ** .5
            d = e if d is None else lisse_min(d, e, k)
        return d
    R = P[:, 3].max() * (1 if not plat else max(1, plat[1])); return Forme(f, P[:, :3].min(0) - R, P[:, :3].max(0) + R, m)
def cone(a, b, ra, rb, m=0, plat=None): return tube([[*a, ra], [*b, rb]], m=m, plat=plat, lisse=1)
def _loc(c, R, x, y, z):
    x, y, z = x - c[0], y - c[1], z - c[2]
    return (x, y, z) if R is None else tuple(R[0, i] * x + R[1, i] * y + R[2, i] * z for i in range(3))
def boite(c, h, R=None, r=0, m=0, ch=0):
    """boîte de demi-tailles h, arrondie de r, chanfreinée de ch"""
    c, h = np.asarray(c, float), np.asarray(h, float)
    def f(x, y, z):
        x, y, z = _loc(c, R, x, y, z); a, b, d = np.abs(x) - h[0] + r, np.abs(y) - h[1] + r, np.abs(z) - h[2] + r
        e = np.sqrt(a.clip(0) ** 2 + b.clip(0) ** 2 + d.clip(0) ** 2) + np.minimum(np.maximum(np.maximum(a, b), d), 0) - r
        if ch: e = np.maximum(e, np.maximum(np.maximum(a + b, b + d), a + d) * .7071 + ch * .7071 - r * .4142 - r * 0)
        return e
    e = h if R is None else (np.abs(R) * h).sum(1); return Forme(f, c - e, c + e, m)
def cyl(a, b, r, m=0, r2=None, ar=0, trou=0):
    """cylindre (ou cône tronqué) d'axe a-b, arête arrondie ar, percé si trou > 0"""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; r2 = r if r2 is None else r2
    def f(x, y, z):
        px, py, pz = x - a[0], y - a[1], z - a[2]; t = px * u[0] + py * u[1] + pz * u[2]
        q = np.sqrt(((px - t * u[0]) ** 2 + (py - t * u[1]) ** 2 + (pz - t * u[2]) ** 2)); R_ = r + (r2 - r) * (t / L).clip(0, 1); dr = q - R_
        if trou: dr = np.maximum(dr, R_ - trou - q)
        dx, dy = dr + ar, np.abs(t - L / 2) - L / 2 + ar
        return np.minimum(np.maximum(dx, dy), 0) + np.sqrt(dx.clip(0) ** 2 + dy.clip(0) ** 2) - ar
    R_ = max(r, r2); e = R_ * np.sqrt((1 - u * u).clip(0)); return Forme(f, np.minimum(a, b) - e, np.maximum(a, b) + e, m)
def tore(c, R, r, M=None, m=0, ech=(1, 1)):
    """anneau dans le plan local XZ, section r (scalaire ou (radial, axial)), ech = ovalisation"""
    c = np.asarray(c, float); ra, rb = (r, r) if np.isscalar(r) else r
    def f(x, y, z):
        x, y, z = _loc(c, M, x, y, z); q = np.sqrt((x / ech[0]) ** 2 + (z / ech[1]) ** 2) - R
        return (np.sqrt((q / ra) ** 2 + (y / rb) ** 2) - 1) * min(ra, rb)
    e = R * max(ech) + max(ra, rb); return Forme(f, c - e, c + e, m)
def poly2(pts, X, Y):
    """distance signée 2D à un polygone"""
    p = np.asarray(pts, float); n = len(p); d = np.full(np.broadcast(X, Y).shape, 1e9, f32); s = np.ones_like(d)
    for i in range(n):
        a, b = p[i], p[i - 1]; ex, ey = b - a; wx, wy = X - a[0], Y - a[1]; t = ((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12)).clip(0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1, c2, c3 = Y >= a[1], Y < b[1], ex * wy > ey * wx
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return np.sqrt(d) * s
def plaque(pts, ep, c, R=None, m=0, pente=None, courbure=None, r=0):
    """polygone 2D (plan local XY) épaissi de ±ep selon Z local. pente = biseau (épaisseur = pente × distance au bord : lame).
    courbure(x, y) = décalage local en Z (plaques bombées)"""
    c = np.asarray(c, float); p = np.asarray(pts, float); g = np.abs(p).max(0)
    def f(x, y, z):
        x, y, z = _loc(c, R, x, y, z); x, y, z = np.broadcast_arrays(x, y, z); d2 = poly2(p, x, y)
        if courbure is not None: z = z - courbure(x, y)
        e = ep if pente is None else np.minimum(ep, (-d2).clip(0) * pente); dz = np.abs(z) - e
        if pente is not None: dz = dz * (1 / math.sqrt(1 + pente * pente))
        return np.minimum(np.maximum(d2, dz), 0) + np.sqrt(d2.clip(0) ** 2 + dz.clip(0) ** 2) - r
    z = ep + r
    if courbure is not None:
        gx, gy = np.meshgrid(np.linspace(p[:, 0].min(), p[:, 0].max(), 9), np.linspace(p[:, 1].min(), p[:, 1].max(), 9)); z += np.abs(courbure(gx, gy)).max()
    lo, hi = np.r_[p.min(0) - r, -z], np.r_[p.max(0) + r, z]; cc, h = (lo + hi) / 2, (hi - lo) / 2; R_ = np.eye(3) if R is None else np.asarray(R)
    cc = c + R_ @ cc; e = np.abs(R_) @ h; return Forme(f, cc - e, cc + e, m)
def groupe(fs, k=0, m=0):
    """union lisse de plusieurs formes, traitée comme une seule"""
    lo = np.min([f.lo for f in fs], 0) - k; hi = np.max([f.hi for f in fs], 0) + k
    def f(x, y, z):
        d = fs[0].f(x, y, z)
        for g in fs[1:]: d = lisse_min(d, g.f(x, y, z), k)
        return d
    return Forme(f, lo, hi, m)
def moins(a, b, k=0):
    def f(x, y, z): return -lisse_min(-a.f(x, y, z), b.f(x, y, z), k)
    return Forme(f, a.lo, a.hi, a.m)
def inter(a, b, k=0): return Forme(lambda x, y, z: -lisse_min(-a.f(x, y, z), -b.f(x, y, z), k), np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi), a.m)
def demi(n, p):
    """demi-espace gardé du côté opposé à n, passant par p"""
    n = np.asarray(n, float); n = n / np.linalg.norm(n); d = n @ np.asarray(p, float); return Forme(lambda x, y, z: x * n[0] + y * n[1] + z * n[2] - d, [-9] * 3, [9] * 3)
def creuse(a, ep): return Forme(lambda x, y, z: np.abs(a.f(x, y, z)) - ep, a.lo - ep, a.hi + ep, a.m)
def bouge(a, R, c=(0, 0, 0), t=(0, 0, 0), e=1.):
    """tourne la forme a de R autour de c puis la déplace de t, échelle e"""
    R = np.asarray(R, float); c = np.asarray(c, float); t = np.asarray(t, float)
    def f(x, y, z):
        x, y, z = _loc(c + t, R, x, y, z); return a.f(x / e + c[0], y / e + c[1], z / e + c[2]) * e
    q = np.array([[(a.lo, a.hi)[i][0], (a.lo, a.hi)[j][1], (a.lo, a.hi)[k][2]] for i in (0, 1) for j in (0, 1) for k in (0, 1)]); q = (q - c) * e @ R.T + c + t
    return Forme(f, q.min(0), q.max(0), a.m)
def miroir(a): return Forme(lambda x, y, z: a.f(-x, y, z), a.lo * [-1, 1, 1] if 0 else [-a.hi[0], a.lo[1], a.lo[2]], [-a.lo[0], a.hi[1], a.hi[2]], a.m)

class ChampGrille:
    """champ de distance d'un maillage fermé, échantillonné : sert de corps de base aux sculptures"""
    def __init__(s, P, F, vx=.005, bande=.07):
        t = openvdb.createLinearTransform(vx); g = openvdb.FloatGrid.createLevelSetFromPolygons(P.astype(f32), triangles=F.astype(np.uint32), transform=t, halfWidth=bande / vx)
        s.vx = vx; s.i0 = np.floor(P.min(0) / vx).astype(int) - int(bande / vx) - 1; n = np.ceil(P.max(0) / vx).astype(int) + int(bande / vx) + 2 - s.i0
        s.a = np.full(n, bande, f32); g.copyToArray(s.a, ijk=tuple(int(i) for i in s.i0)); s.lo, s.hi = P.min(0), P.max(0); s.bande = bande
    def ech(s, x, y, z):
        x, y, z = np.broadcast_arrays(x, y, z); u = [(c / s.vx - o).astype(f32) for c, o in zip((x, y, z), s.i0)]
        i = [np.floor(c).astype(np.int32).clip(0, n - 2) for c, n in zip(u, s.a.shape)]; t = [(c - j).clip(0, 1) for c, j in zip(u, i)]
        a = s.a.ravel(); sy, sz = s.a.shape[1], s.a.shape[2]; b = (i[0] * sy + i[1]) * sz + i[2]; X, Y, Z = t; r = 0
        for dx in (0, 1):
            for dy in (0, 1):
                c = b + (dx * sy + dy) * sz; r = r + (X if dx else 1 - X) * (Y if dy else 1 - Y) * (a[c] * (1 - Z) + a[c + 1] * Z)
        return r
    def forme(s, off=0, m=0, lo=None, hi=None):
        """le corps grossi de off, limité à une boîte"""
        return Forme(lambda x, y, z: s.ech(x, y, z) - off, s.lo - off if lo is None else lo, s.hi + off if hi is None else hi, m)

# ───────────── Sculpture : liste d'opérations (signe, forme, lissage[, matière de coupe])
class Grille:
    def __init__(s, lo, hi, vx):
        s.vx = vx; s.i0 = np.floor(np.asarray(lo) / vx).astype(int) - 3; n = np.ceil(np.asarray(hi) / vx).astype(int) + 4 - s.i0
        s.ax = [((np.arange(k) + o) * vx).astype(f32) for k, o in zip(n, s.i0)]; s.d = np.full(n, 9, f32); s.id = None
    def fen(s, lo, hi):
        w = tuple(slice(*np.searchsorted(a, (l, h))) for a, l, h in zip(s.ax, lo, hi))
        if any(k.stop <= k.start for k in w): return None, None
        return w, (s.ax[0][w[0]][:, None, None], s.ax[1][w[1]][None, :, None], s.ax[2][w[2]][None, None, :])
class Points:
    def __init__(s, P, ident=False): s.P = P.astype(f32); s.d = np.full(len(P), 9, f32); s.id = np.zeros(len(P), np.int16) if ident else None; s.dm = s.d.copy(); s.vx = .004
    def fen(s, lo, hi):
        P = s.P; k = np.flatnonzero((P[:, 0] > lo[0]) & (P[:, 0] < hi[0]) & (P[:, 1] > lo[1]) & (P[:, 1] < hi[1]) & (P[:, 2] > lo[2]) & (P[:, 2] < hi[2]))
        return (None, None) if not len(k) else (k, (P[k, 0], P[k, 1], P[k, 2]))
def sculpte(ops, g):
    for op in ops:
        s, fo, k = op[0], op[1], op[2] if len(op) > 2 else 0; mc = op[3] if len(op) > 3 else None; b = k + 4 * g.vx + .006
        if s == 'd':                                                                   # déplacement : fo(P) -> mètres ajoutés à la distance (près de la surface)
            if isinstance(g, Grille):
                w = np.nonzero(np.abs(g.d) < 5 * g.vx + .01); P = np.stack([a[i] for a, i in zip(g.ax, w)], -1); g.d[w] += fo(P)
            else: g.d += fo(g.P)
            continue
        w, X = g.fen(fo.lo - b, fo.hi + b)
        if s == '&':
            e = np.full_like(g.d, 9)
            if w is not None: e[w] = fo.f(*X)
            g.d = -lisse_min(-g.d, -e, k); continue
        if w is None: continue
        e = fo.f(*X).astype(f32); d = g.d[w]
        if s == '+':
            if g.id is not None:
                q = e < g.dm[w]; i = g.id[w]; i[q] = fo.m; g.id[w] = i; g.dm[w] = np.minimum(g.dm[w], e)
            g.d[w] = lisse_min(d, e, k)
        else:
            if g.id is not None and mc is not None: q = -e > d - .0015; i = g.id[w]; i[q] = mc; g.id[w] = i
            if g.id is not None: g.dm[w] = np.maximum(g.dm[w], -e)
            g.d[w] = -lisse_min(-d, e, k)
    return g
def boite_ops(ops):
    l = [o[1] for o in ops if o[0] == '+']; return np.min([f.lo for f in l], 0) - .012, np.max([f.hi for f in l], 0) + .012

class Piece:
    """un morceau du monstre : sculpture (ops) ou maillage existant. poids : fonction P -> N×65. dens : densité de texels relative."""
    def __init__(s, nom, ops=None, tris=1000, vx=.004, sym=False, poids=None, dens=1., maillage=None, box=None, ferme=True, lissage=0, angle=None, relax=4):
        s.nom, s.ops, s.tris, s.vx, s.sym, s.poids, s.dens, s.maillage, s.box, s.ferme, s.lissage, s.angle, s.relax = nom, ops, tris, vx, sym, poids, dens, maillage, box, ferme, lissage, angle, relax

def objet(P, F, nom='o'):
    me = bpy.data.meshes.new(nom); n = F.shape[1]; me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(f32).ravel())
    me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, n, dtype=np.int32))
    me.update(calc_edges=True); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
def tableaux(me):
    P = np.empty(len(me.vertices) * 3, f32); me.vertices.foreach_get('co', P); F = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', F)
    return P.reshape(-1, 3).astype(float), F.reshape(-1, 3)

E4 = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], f32)
def eval_piece(p, P, ident=False): return sculpte(p.ops, Points(np.c_[np.abs(P[:, 0]), P[:, 1:]] if p.sym else P, ident))
def gradient(p, q, h): return sum(eval_piece(p, q + E4[e] * h).d[:, None] * E4[e] for e in range(4)) / (4 * h)
def projette(p, q, n, h, maxi):
    """ramène des points sur la surface sculptée (Newton)"""
    for _ in range(n):
        G = gradient(p, q, h); d = eval_piece(p, q).d; s = (d / (G * G).sum(1).clip(.25))[:, None] * G; l = np.linalg.norm(s, axis=1, keepdims=True); q = q - s * np.minimum(1, maxi / (l + 1e-9))
    return q
def detend(p, P, F, tours):
    """régularise les triangles décimés : glissement tangent vers la moyenne des voisins, puis retour sur la surface"""
    a, b = np.r_[F[:, 0], F[:, 1], F[:, 2]], np.r_[F[:, 1], F[:, 2], F[:, 0]]; nb = np.bincount(a, minlength=len(P)).clip(1)
    for _ in range(tours):
        n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); vn = np.stack([np.bincount(F.ravel(), np.repeat(n[:, k], 3), minlength=len(P)) for k in range(3)], 1); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-15
        d = np.stack([np.bincount(a, P[b, k], minlength=len(P)) for k in range(3)], 1) / nb[:, None] - P; d -= (d * vn).sum(1, keepdims=True) * vn; axe = np.abs(P[:, 0]) < 1e-5; d[axe, 0] = 0; P = projette(p, P + d * .45, 1, p.vx * .5, p.vx)
    return P

def maille(p):
    """ops -> (P, F) décimé au nombre de triangles voulu"""
    lo, hi = p.box or boite_ops(p.ops); lo = np.array(lo, float); hi = np.array(hi, float)
    if p.sym: lo[0] = 0
    g = sculpte(p.ops, Grille(lo, hi, p.vx)); d = g.d; i0 = g.i0.copy()
    if p.sym: d = np.concatenate([d[:3:-1], d[3:]]); i0[0] = -(len(g.ax[0]) - 4)           # plan x=0 à l'indice 3
    v = openvdb.FloatGrid(9.); v.copyFromArray(d.clip(-3 * p.vx, 3 * p.vx) + 1e-7, ijk=(0, 0, 0)); P, T, Q = v.convertToPolygons(0, 0)
    if not len(P): raise RuntimeError('pièce vide : ' + p.nom)
    P = (P + i0) * p.vx; F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]], T]).astype(int)
    # copyFromArray garde la valeur 9 hors du tableau ; l'orientation VDB est vers l'intérieur : on la retourne si besoin
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0: F = F[:, ::-1]
    n = len(F); o = objet(P, F)
    if p.lissage: m = o.modifiers.new('l', 'SMOOTH'); m.iterations = p.lissage; m.factor = .5
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, p.tris / n); m.use_collapse_triangulate = True
    if p.sym: m.use_symmetry = True; m.symmetry_axis = 'X'
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); P, F = tableaux(me)
    u, inv = np.unique(F, return_inverse=True); P, F = P[u], inv.reshape(-1, 3); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    P = detend(p, P, F, p.relax); dit(f'  {p.nom}: {n} -> {len(F)} triangles'); return P, F

# ───────────── Poids
def poids_rigide(*n):
    """tout sur un os, ou répartition fixe ('Head',) / ('upperarm_l', .7, 'clavicle_l', .3)"""
    W = np.zeros(65)
    if len(n) == 1: W[IOS[n[0]]] = 1
    else:
        for a, b in zip(n[::2], n[1::2]): W[IOS[a]] = b
    return lambda P: np.tile(W, (len(P), 1))
def poids_corps(m, melange=None):
    """copie les poids du point le plus proche d'un corps de référence"""
    t = BVHTree.FromPolygons(m.P.tolist(), m.F.tolist())
    def f(P):
        W = np.zeros((len(P), 65))
        for i, p in enumerate(P):
            q, _, k, _ = t.find_nearest(Vector(p)); a, b, c = m.P[m.F[k]]; W[i] = bary(np.array(q)[None], a[None], b[None], c[None])[0] @ m.W[m.F[k]]
        return W
    return f
def bary(q, a, b, c):
    u, v, w = b - a, c - a, q - a; d00, d01, d11, d20, d21 = ((x * y).sum(-1) for x, y in ((u, u), (u, v), (v, v), (w, u), (w, v))); de = d00 * d11 - d01 * d01 + 1e-20
    s, t = (d11 * d20 - d01 * d21) / de, (d00 * d21 - d01 * d20) / de; r = np.stack([1 - s - t, s, t], -1).clip(0); return r / r.sum(-1, keepdims=True)
def poids_segments(segs, p=4, ray=None):
    """poids selon la distance aux segments {os: (a, b)} ; p grand = presque rigide"""
    def f(P):
        W = np.zeros((len(P), 65))
        for n, (a, b) in segs.items():
            a, b = np.asarray(a, float), np.asarray(b, float); u = b - a; t = ((P - a) @ u / (u @ u + 1e-12)).clip(0, 1)[:, None]
            d = np.linalg.norm(P - a - t * u, axis=1) / (ray or {}).get(n, 1); W[:, IOS[n]] += 1 / (d + 1e-3) ** p
        return W / W.sum(1, keepdims=True)
    return f
def segs_os(sq, noms):
    """segments {os: (articulation, enfant)} pour une liste d'os"""
    suiv = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'Head', 'clavicle': 'upperarm', 'upperarm': 'lowerarm', 'lowerarm': 'hand', 'thigh': 'calf', 'calf': 'foot', 'foot': 'ball', 'ball': 'ball_leaf'}; r = {}
    for n in noms:
        if n in suiv: r[n] = (sq[n], sq[suiv[n]]); continue
        if n == 'Head': r[n] = (sq[n], sq[n] + [0, .2, 0]); continue
        b, c = n[:-2], n[-2:]
        if b in suiv: r[n] = (sq[n], sq[suiv[b] + c])
        elif b == 'hand': r[n] = (sq[n], (sq['middle_01' + c] + sq[n]) / 2)
        else: d, k = b.rsplit('_', 1); e = f'{d}_0{int(k) + 1}' + ('_leaf' if k == '03' else '') + c; r[n] = (sq[n], sq[e])
    return r
DOIGTS = [f'{d}_0{k}' for d in ('index', 'middle', 'ring', 'pinky', 'thumb') for k in (1, 2, 3)]
def poids_jupe(sq, y0, ec=.06, force=.85, bas=.45):
    """tissu qui tombe du bassin : suit le bassin en haut, les cuisses puis les mollets en bas, gauche et droite fondues au milieu"""
    hy, ky = sq['thigh_l'][1], sq['calf_l'][1]
    def f(P):
        W = np.zeros((len(P), 65)); g = pas(P[:, 0], -ec, ec); t = pas(P[:, 1], y0, mel(y0, ky, .75)) * force; c = pas(P[:, 1], ky + .05, ky - .3) * bas * (t > 0)
        for q, s in ((g, 'l'), (1 - g, 'r')): W[:, IOS['thigh_' + s]] = q * t * (1 - c); W[:, IOS['calf_' + s]] = q * t * c
        W[:, 0:1] = 0; W[:, IOS['pelvis']] = 1 - t; return W
    return f

# ───────────── Dépliage et texels
def flou3(a, r):
    """flou de boîte 3D (deux passes ~ gaussien), r en voxels"""
    for _ in range(2):
        for ax in range(3):
            n = a.shape[ax]; c = np.cumsum(a, ax, dtype=f32); c = np.concatenate([np.zeros_like(np.take(c, [0], ax)), c], ax)
            i = np.arange(n); h = np.minimum(i + r + 1, n); l = np.maximum(i - r, 0); a = ((np.take(c, h, ax) - np.take(c, l, ax)) / (2 * r + 1)).astype(f32)
    return a
class Volume:
    def __init__(s, a, i0, vx): s.a, s.i0, s.vx = a, np.asarray(i0, float), vx
    def ech(s, P): c = object.__new__(ChampGrille); c.a, c.i0, c.vx = s.a, s.i0, s.vx; return c.ech(P[:, 0], P[:, 1], P[:, 2])
    def moitie(s):
        a = s.a[:s.a.shape[0] // 2 * 2, :s.a.shape[1] // 2 * 2, :s.a.shape[2] // 2 * 2]
        a = sum(a[i::2, j::2, k::2] for i in (0, 1) for j in (0, 1) for k in (0, 1)) / 8; return Volume(a, (s.i0 + .5) / 2, s.vx * 2)
    def flou(s, r): return Volume(flou3(s.a, r), s.i0, s.vx)

class Texels: pass

def decoupe(P, F, angle=70):
    """répartit les faces en îlots de dépliage : croissance de régions dont les normales restent dans un cône, puis fusion des miettes"""
    import heapq
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ar = np.linalg.norm(n, axis=1) + 1e-15; n0 = n; r0 = (n / ar[:, None]).tolist(); seuil = ar.sum() * 4e-4; per = sum(((P[F[:, i]] - P[F[:, i - 1]]) ** 2).sum(1) for i in range(3)); fin = ((ar * 3.46 / per < .15) & (ar < np.median(ar) * .7)).tolist(); co = math.cos(math.radians(angle)); cote = {}; vois = [[] for _ in F]
    for f, (a, b, c) in enumerate(F.tolist()):
        for e in ((a, b), (b, c), (c, a)):
            e = e if e[0] < e[1] else (e[1], e[0]); g = cote.get(e)
            if g is None: cote[e] = f
            else: vois[f].append(g); vois[g].append(f)
    v3 = np.array([(v + [i] * 3)[:3] for i, v in enumerate(vois)])
    for _ in range(2): n = n + n[v3].sum(1) * .6; n *= (ar / (np.linalg.norm(n, axis=1) + 1e-15))[:, None]            # normales adoucies : contours d'îlots réguliers
    u = n / ar[:, None]; ul, nl = u.tolist(), n.tolist(); axes = []; k = 0
    ch = np.full(len(F), -1)
    for s in np.argsort(-ar):
        if ch[s] >= 0: continue
        N = list(nl[s]); t = [(0., int(s))]; nb = 0
        while t:
            d, f = heapq.heappop(t)
            if ch[f] >= 0: continue
            l = math.sqrt(N[0] ** 2 + N[1] ** 2 + N[2] ** 2); a = ul[f]
            b = r0[f]
            if nb and ((a[0] * N[0] + a[1] * N[1] + a[2] * N[2]) / l < co or (not fin[f] and (b[0] * N[0] + b[1] * N[1] + b[2] * N[2]) / l < .12)): continue
            ch[f] = k; nb += 1; q = nl[f]; N = [N[0] + q[0], N[1] + q[1], N[2] + q[2]]; l = math.sqrt(N[0] ** 2 + N[1] ** 2 + N[2] ** 2)
            for g in vois[f]:
                if ch[g] < 0: b = ul[g]; heapq.heappush(t, (1 - (b[0] * N[0] + b[1] * N[1] + b[2] * N[2]) / l, g))
        axes.append(np.array(N) / (math.sqrt(sum(x * x for x in N)) + 1e-12)); k += 1
    for tour in range(4):                                                              # miettes : l'îlot entier rejoint le voisin le mieux orienté
        nb = np.bincount(ch, minlength=k); aire = np.bincount(ch, ar, minlength=k); S = np.stack([np.bincount(ch, n0[:, i], minlength=k) for i in range(3)], 1); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-15
        petit = (nb <= 12) | (aire < seuil); mieux = {}; fc = {}
        for f in np.flatnonzero(petit[ch]).tolist(): fc.setdefault(int(ch[f]), []).append(f)
        r = np.arange(k)
        for c, fs in fc.items():
            for e in {int(ch[g]) for f in fs for g in vois[f]} - {c}:
                if (aire[e], e) > (aire[c], c):
                    d = n0[fs] @ S[e]; bon = d[d > .1 * ar[fs]].sum() / aire[c] - 4 * -d[d < 0].sum() / aire[c]
                    if bon > max(mieux.get(c, 0), .1): mieux[c] = bon; r[c] = e
        for _ in range(8): r = r[r]
        if (r == np.arange(k)).all(): break
        ch = r[ch]
    return np.unique(ch, return_inverse=True)[1], vois

def couvre(U, res, tol):
    """(triangle, x, y, barycentriques) de tous les pixels couverts ; tol en pixels autour du bord (négatif : intérieur strict)"""
    px = U - .5; a = np.floor(px.min(1)).astype(int).clip(0, res - 1); b = np.ceil(px.max(1)).astype(int).clip(0, res - 1) + 1; wh = b - a; n = wh[:, 0] * wh[:, 1]
    ti = np.repeat(np.arange(len(U)), n); off = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n); x = a[ti, 0] + off % wh[ti, 0]; y = a[ti, 1] + off // wh[ti, 0]
    p0, p1, p2 = px[ti, 0], px[ti, 1], px[ti, 2]; ar = (p1[:, 0] - p0[:, 0]) * (p2[:, 1] - p0[:, 1]) - (p1[:, 1] - p0[:, 1]) * (p2[:, 0] - p0[:, 0]); ar = np.where(np.abs(ar) < 1e-9, 1e-9, ar)
    w1 = ((x - p0[:, 0]) * (p2[:, 1] - p0[:, 1]) - (y - p0[:, 1]) * (p2[:, 0] - p0[:, 0])) / ar; w2 = ((p1[:, 0] - p0[:, 0]) * (y - p0[:, 1]) - (p1[:, 1] - p0[:, 1]) * (x - p0[:, 0])) / ar
    B = np.stack([1 - w1 - w2, w1, w2], -1); k = (B > -tol / np.sqrt(np.abs(ar).clip(1e-3))[:, None]).all(1); return ti[k], x[k], y[k], B[k]

def aplatit(P, F, ch, tours=160):
    """projette chaque îlot sur son plan moyen puis le détend (aussi rigide que possible) : renvoie U (F×3×2) en mètres"""
    c3 = np.repeat(ch, 3); _, i, v = np.unique(np.c_[c3, F.ravel()], axis=0, return_index=True, return_inverse=True); v = v.ravel().reshape(-1, 3); V = P[F.ravel()[i]]; cv = c3[i]; m = ch.max() + 1
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ar = np.linalg.norm(n, axis=1) + 1e-14; N = np.stack([np.bincount(ch, n[:, k], minlength=m) for k in range(3)], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-15
    N[np.abs(N).sum(1) < .5] = [0, 0, 1]; a = np.cross(N, np.where(np.abs(N[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]])); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(N, a); u = (V * a[cv]).sum(1) + 1j * (V * b[cv]).sum(1)
    e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; l = np.linalg.norm(e1, axis=1) + 1e-12; x = (e1 * e2).sum(1) / l; t = np.stack([0 * l, l, x + 1j * np.sqrt(((e2 * e2).sum(1) - x * x).clip(0))], 1); t = t - t.mean(1, keepdims=True)
    w = np.repeat(ar, 3); sw = np.bincount(v.ravel(), w); vr = v.ravel()
    for _ in range(tours):
        q = u[v]; c = q.mean(1, keepdims=True); r = ((q - c) * t.conj()).sum(1); r /= np.abs(r) + 1e-15; g = ((t * r[:, None] + c).ravel()) * w; u = (np.bincount(vr, g.real) + 1j * np.bincount(vr, g.imag)) / sw
    q = u[v]; return np.stack([q.real, q.imag], -1), n, N

def deplie(P, F, dens, marge, angle):
    """îlots -> aplatissement -> contrôle des replis (îlots redécoupés plus fin) -> rangement. Renvoie l'objet et U (F×3×2, v vers le bas)"""
    ch, vois = decoupe(P, F, angle); L = np.zeros((len(F), 3, 2)); reste = np.arange(len(F))
    for essai in range(14):                                                            # seuls les îlots modifiés sont repris
        cu, c_ = np.unique(ch[reste], return_inverse=True); U, n, N = aplatit(P, F[reste], c_); m = len(cu); lo = np.full((m, 2), 9e9); np.minimum.at(lo, np.repeat(c_, 3), U.reshape(-1, 2)); L[reste] = U - lo[c_][:, None]
        t, x, y, B = couvre(L[reste] * 700, 4096, -.03); cl = (c_[t].astype(np.int64) * 4096 + y) * 4096 + x; q = np.argsort(cl, kind='stable'); cl, t = cl[q], t[q]; d = cl[1:] == cl[:-1]; t1, t2 = t[1:][d], t[:-1][d]   # chaque îlot testé seul, 1,4 mm par pixel
        nb, tot = np.bincount(c_[t1], minlength=m), np.bincount(c_[t], minlength=m); mauvais = np.flatnonzero((nb > 5) & (nb > tot * .004)); k = ch.max() + 1; dit(k, 'îlots,', len(mauvais), 'repliés')
        if not len(mauvais) or essai == 13: break
        change = []
        for c in mauvais:                                                              # les deux faces superposées deviennent les germes de deux îlots
            i = np.flatnonzero(c_[t1] == c); q = i[len(i) // 2]; a_, b_ = int(reste[t1[q]]), int(reste[t2[q]]); vu = {a_: 0, b_: 1}; file = [a_, b_]; ici = ch[a_]
            for f in file:
                for g in vois[f]:
                    if g not in vu and ch[g] == ici: vu[g] = vu[f]; file.append(g)
            for f, v in vu.items():
                if v: ch[f] = k
            change += file; k += 1
        reste = np.array(sorted(change))
    ch = np.unique(ch, return_inverse=True)[1]; m = ch.max() + 1
    U = L * dens[:, None, None]; U *= math.sqrt(.6 / (np.abs(np.cross(U[:, 1] - U[:, 0], U[:, 2] - U[:, 0])).sum() / 2)); o = objet(P, F); bpy.context.view_layer.objects.active = o; o.select_set(True); me = o.data; me.uv_layers.new(name='UV')
    k = np.floor(np.arange(m) % 40)[ch], np.floor(np.arange(m) // 40)[ch]; U += np.stack(k, -1)[:, None] * 1.5; me.uv_layers[0].data.foreach_set('uv', U.astype(f32).ravel())             # îlots séparés : Blender les reconnaît par leurs UV
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='ADD', margin=marge / 2, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    U = np.empty(len(me.loops) * 2, f32); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 3, 2).astype(float); U[..., 1] = 1 - U[..., 1]
    dit('dépliage', f'{100 * np.abs(np.cross(U[:, 1] - U[:, 0], U[:, 2] - U[:, 0])).sum() / 2:.0f} % de la texture'); return o, U

def assemble(nom, pieces, sq, res=1024, vxo=.006, marge=.003, angle=72):
    """fabrique le maillage final déplié et l'état de chaque texel. Résultat mis en cache (npz) pour repeindre sans tout refaire."""
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    Ps, Fs, Ws, pid, n0 = [], [], [], [], 0
    for i, p in enumerate(pieces):
        P, F = maille(p) if p.ops else (p.maillage.P, p.maillage.F); W = p.poids(P) if p.poids else p.maillage.W
        p.n0, p.f0 = n0, sum(map(len, Fs)); Ps.append(P); Fs.append(F + n0); Ws.append(W); pid.append(np.full(len(F), i)); n0 += len(P)
    P, F, W, pid = np.concatenate(Ps), np.concatenate(Fs), np.concatenate(Ws), np.concatenate(pid); W = W / W.sum(1, keepdims=True)
    dit(nom, len(F), 'triangles au total')
    o, U = deplie(P, F, np.array([p.dens for p in pieces])[pid], marge, angle)
    # normales de sommet (pondérées par l'aire), éventuellement coupées aux angles vifs par pièce
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); vn = np.zeros_like(P)
    for k in range(3): np.add.at(vn, F[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12; NL = vn[F]; fu = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-15)
    for i, p in enumerate(pieces):
        if p.angle:
            k = np.flatnonzero(pid == i); co = math.cos(math.radians(p.angle)); inc = {}
            for f in k:
                for v in F[f]: inc.setdefault(v, []).append(f)
            for f in k:
                for c in range(3): v = np.array(inc[F[f, c]]); q = fu[v] @ fu[f] > co; s = fn[v[q]].sum(0); NL[f, c] = s / (np.linalg.norm(s) + 1e-15)
    # pixels couverts : tous les candidats d'un coup
    px = U * res - .5; ti, x, y, B = couvre(U * res, res, .75); s = np.argsort(B.min(1), kind='stable')
    ti, x, y, B = (v[s] for v in (ti, x, y, B)); lin = y * res + x; ij = np.full(res * res, -1); ij[lin] = np.arange(len(lin)); k = ij[ij >= 0]; ti, x, y, B = ti[k], x[k], y[k], B[k]
    T = Texels(); T.res, T.ti, T.lin, T.B = res, ti, y * res + x, B.astype(f32); T.P = np.einsum('ij,ijk->ik', B, P[F[ti]]).astype(f32); T.Nb = np.einsum('ij,ijk->ik', B, NL[ti]); T.Nb /= np.linalg.norm(T.Nb, axis=1, keepdims=True) + 1e-12
    T.piece = pid[ti].astype(np.int16); T.noms = [p.nom for p in pieces]; T.id = np.zeros(len(ti), np.int16); T.N = T.Nb.copy(); T.P0 = T.P.copy(); T.Q = T.P.copy()
    # gradients de u et v (par pixel) dans l'espace : même repère tangent que three.js
    e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; g = np.linalg.inv(np.stack([e1, e2, fu], 1) + np.eye(3) * 1e-9); d1, d2 = px[:, 1] - px[:, 0], px[:, 2] - px[:, 0]
    T.gu = np.einsum('ijk,ik->ij', g, np.stack([d1[:, 0], d2[:, 0], 0 * d1[:, 0]], -1)); T.gv = np.einsum('ijk,ik->ij', g, np.stack([d1[:, 1], d2[:, 1], 0 * d1[:, 0]], -1)); T.gu, T.gv = (np.nan_to_num(q, nan=0, posinf=0, neginf=0).clip(-1e5, 1e5) for q in (T.gu, T.gv))
    T.suv, T.st, T.sb, T.mat = np.zeros((len(ti), 2), f32), np.zeros((len(ti), 3), f32), np.zeros((len(ti), 3), f32), np.zeros(len(ti), np.int16)
    for i, p in enumerate(pieces):
        if p.maillage is None or p.maillage.UVc is None: continue
        k = np.flatnonzero(T.piece == i); f = ti[k] - p.f0; uc = p.maillage.UVc; T.suv[k] = np.einsum('ij,ijk->ik', B[k], uc[f]); T.mat[k] = p.maillage.mat[f]; t = p.maillage.P[p.maillage.F]; a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; c, d = uc[:, 1] - uc[:, 0], uc[:, 2] - uc[:, 0]
        de = c[:, 0] * d[:, 1] - c[:, 1] * d[:, 0]; de = np.where(np.abs(de) < 1e-12, 1e-12, de)[:, None]; n = lambda v: v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12); T.st[k] = n((a * d[:, 1:] - b * c[:, 1:]) / de)[f]; T.sb[k] = n((b * c[:, :1] - a * d[:, :1]) / de)[f]
    dit(len(ti), 'texels')
    # projection de chaque texel sur la vraie surface sculptée : position, normale, matière
    lo, hi = P.min(0) - .15, P.max(0) + .15; occ = Grille(lo, hi, vxo)
    for i, p in enumerate(pieces):
        if not p.ops: continue
        k = np.flatnonzero(T.piece == i); q = T.P[k].copy(); h = p.vx * .45
        q = projette(p, q, 2, h, 1.5 * p.vx)
        G = gradient(p, q, h); l = np.linalg.norm(G, axis=1, keepdims=True); G /= l + 1e-9; bon = ((G * T.Nb[k]).sum(1) > .15) & (np.linalg.norm(q - T.P[k], axis=1) < 6 * p.vx)
        T.N[k[bon]] = G[bon]; T.P[k[bon]] = q[bon]; T.id[k] = eval_piece(p, q, True).id
        g = sculpte(p.ops, Grille(lo if not p.sym else [0, *lo[1:]], hi, vxo)); d = g.d
        if p.sym:
            d = d[3:]; m = -occ.i0[0]; n = min(len(d), occ.d.shape[0] - m); occ.d[m:m + n] = np.minimum(occ.d[m:m + n], d[:n]); n = min(len(d), m + 1); occ.d[m - n + 1:m + 1] = np.minimum(occ.d[m - n + 1:m + 1], d[:n][::-1])
        else: occ.d = np.minimum(occ.d, d)
    for i, p in enumerate(pieces):
        if p.ops: continue
        m = p.maillage; rg = np.random.default_rng(i); a = np.linalg.norm(np.cross(m.P[m.F[:, 1]] - m.P[m.F[:, 0]], m.P[m.F[:, 2]] - m.P[m.F[:, 0]]), axis=1) / 2; f = rg.choice(len(a), 600000, p=a / a.sum()); r = rg.random((len(f), 2)); s = r.sum(1) > 1; r[s] = 1 - r[s]
        q = m.P[m.F[f, 0]] * (1 - r.sum(1))[:, None] + m.P[m.F[f, 1]] * r[:, :1] + m.P[m.F[f, 2]] * r[:, 1:]; c = tuple((np.round(q / vxo).astype(int) - occ.i0).T); occ.d[c] = np.minimum(occ.d[c], -vxo)
        if p.ferme: c = ChampGrille(m.P, m.F, vxo, vxo * 4); s = tuple(slice(int(x), int(x) + n) for x, n in zip(c.i0 - occ.i0, c.a.shape)); occ.d[s] = np.minimum(occ.d[s], c.a)
    dit('champ évalué')
    V = Volume((.5 - occ.d / vxo).clip(0, 1), occ.i0, vxo); v1 = V.flou(1); v2 = V.moitie().flou(1); v3 = V.moitie().moitie().flou(2)
    N = T.N.astype(f32); T.arete = (.5 - v1.ech(T.P)) * 2; T.galbe = (.5 - v2.ech(T.P)) * 2; T.masse = (.5 - v3.ech(T.P)) * 2
    oc = lambda v, r: v.ech(T.P + N * r); o1, o2, o3 = oc(v1, vxo * 1.6), oc(v2, vxo * 4), oc(v3, vxo * 10)
    T.ao = ((1 - (o1 - .12).clip(0) * 1.1) * (1 - (o2 - .08).clip(0) * 1.15) * (1 - (o3 - .1).clip(0) * 1.1)).clip(0, 1).astype(f32)
    T.pieces, T.sq, T.vP, T.vF, T.vW, T.vNL, T.vU = pieces, sq, P, F, W, NL, U; bpy.data.objects.remove(o); dit('ombres et arêtes'); return T

def sauve(T, nom):
    np.savez(CACHE + nom + '.npz', noms=np.array(T.noms), sq=T.sq.p, **{k: v for k, v in vars(T).items() if k not in ('pieces', 'noms', 'sq')})
def recharge(nom):
    z = np.load(CACHE + nom + '.npz'); T = Texels()
    for k in z.files: setattr(T, k, z[k])
    T.noms = [str(n) for n in T.noms]; T.sq = Squelette(T.sq); T.res = int(T.res); return T

# ───────────── Images
def image(T, v, fond=None):
    """valeurs par texel -> image, vides comblés par diffusion (aucun liseré aux mipmaps)"""
    v = np.asarray(v, f32); v = v[:, None] if v.ndim == 1 else v; R = T.res; I = np.zeros((R * R, v.shape[1]), f32); M = np.zeros(R * R, f32); I[T.lin] = v; M[T.lin] = 1; I, M = I.reshape(R, R, -1), M.reshape(R, R, 1)
    niv = [(I, M)]
    while niv[-1][0].shape[0] > 1:
        a, m = niv[-1]; s = lambda q: q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]; mm = s(m); niv.append((s(a * m) / mm.clip(1), (mm > 0).astype(f32)))
    r = niv[-1][0]
    for a, m in niv[-2::-1]: r = np.where(m > 0, a, r.repeat(2, 0).repeat(2, 1))
    return r
def ecrit(f, a, nb=8):
    import OpenImageIO as oiio
    a = np.asarray(a); a = a[..., None] if a.ndim == 2 else a; o = oiio.ImageOutput.create(f); o.open(f, oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], 'uint8')); o.write_image((a.clip(0, 1) * 255 + .5).astype(np.uint8).copy(order='C')); o.close()
def lit_image(f):
    import OpenImageIO as oiio
    i = oiio.ImageInput.open(SRC + f)
    if i is None: raise RuntimeError(oiio.geterror() + f)
    a = np.asarray(i.read_image('float'), f32); i.close(); return a[..., :3]
def lit_tex(I, uv):
    h, w = I.shape[:2]; x, y = (uv[:, 0] % 1) * w - .5, (uv[:, 1] % 1) * h - .5; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); a, b = (x - x0)[:, None], (y - y0)[:, None]
    g = lambda i, j: I[j % h, i % w]; return ((g(x0, y0) * (1 - a) + g(x0 + 1, y0) * a) * (1 - b) + (g(x0, y0 + 1) * (1 - a) + g(x0 + 1, y0 + 1) * a) * b).astype(f32)

def normale_tangente(T, relief):
    """normale de la sculpture + relief peint (mètres) -> carte normale glTF, dans le repère que three.js reconstruit"""
    N = T.N.astype(float); H = image(T, relief)[..., 0]
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2; gu, gv = T.gu[T.ti], T.gv[T.ti]
    g = gx.ravel()[T.lin][:, None] * gu + gy.ravel()[T.lin][:, None] * gv; l = np.linalg.norm(g, axis=1, keepdims=True); g *= np.minimum(1, 1.1 / (l + 1e-9)); N = N - g; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    Nb = T.Nb; pr = lambda t: t - (t * Nb).sum(1, keepdims=True) * Nb; t, b = pr(gu), pr(gv); s = 1 / np.sqrt(np.maximum((t * t).sum(1), (b * b).sum(1)) + 1e-20)[:, None]; t, b = t * s, b * s
    tt, tb, bb = (t * t).sum(1), (t * b).sum(1), (b * b).sum(1); de = tt * bb - tb * tb; de = np.where(np.abs(de) < 1e-4, 1e-4, de); nt, nb_ = (N * t).sum(1), (N * b).sum(1)
    x, y = (bb * nt - tb * nb_) / de, (tt * nb_ - tb * nt) / de; z = (N * Nb).sum(1).clip(.12); n = np.stack([x, -y, z], 1); n[:, :2] = n[:, :2].clip(-2.5, 2.5); n /= np.linalg.norm(n, axis=1, keepdims=True); return n * .5 + .5

# ───────────── Écriture GLB (non compressé : tools/blender/monstres/humanoides.mjs s'occupe de WebP et Meshopt)
def ecrit_glb(T, nom, images, force_emissive=1.):
    F, U, NL, P = T.vF, T.vU.reshape(-1, 2), T.vNL.reshape(-1, 3), T.vP; cle = np.c_[F.ravel(), np.round(U * 65536), np.round(NL * 64)]; _, i, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    ordre = np.argsort(i); rg = np.empty_like(ordre); rg[ordre] = np.arange(len(ordre)); i = i[ordre]; idx = rg[inv].astype(np.uint32); V = F.ravel()[i]; W = T.vW[V]
    j4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, j4, 1); w4[w4 < .02] = 0; w4 /= w4.sum(1, keepdims=True); j4[w4 == 0] = 0
    mi = np.tile(np.eye(4), (65, 1, 1)); mi[:, :3, :3] = UAL_R.transpose(0, 2, 1); mi[:, :3, 3] = -np.einsum('ijk,ik->ij', mi[:, :3, :3], T.sq.p)
    bl, vues, accs = [], [], []
    def vue(b, cible=None):
        while sum(map(len, bl)) % 4: bl.append(b'\0')
        v = {'buffer': 0, 'byteOffset': sum(map(len, bl)), 'byteLength': len(b)}; bl.append(b)
        if cible: v['target'] = cible
        vues.append(v); return len(vues) - 1
    def acc(a, ct, ty, cible=None, mm=False):
        d = {'bufferView': vue(a.tobytes(), cible), 'componentType': ct, 'count': len(a), 'type': ty}
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(d); return len(accs) - 1
    at = {'POSITION': acc(P[V].astype(f32), 5126, 'VEC3', 34962, True), 'NORMAL': acc(NL[i].astype(f32), 5126, 'VEC3', 34962), 'TEXCOORD_0': acc(U[i].astype(f32), 5126, 'VEC2', 34962), 'JOINTS_0': acc(j4.astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': acc(w4.astype(f32), 5126, 'VEC4', 34962)}
    ind = acc(idx, 5125, 'SCALAR', 34963); ibm = acc(mi.transpose(0, 2, 1).astype(f32).reshape(-1, 16), 5126, 'MAT4')
    N = []
    for k, n in enumerate(OS):
        p = PARENT[k]; Rp = UAL_R[p] if p >= 0 else np.eye(3); t = Rp.T @ (T.sq.p[k] - (T.sq.p[p] if p >= 0 else 0)); e = {'name': n, 'translation': t.tolist(), 'rotation': _ju['nodes'][_ju['skins'][0]['joints'][k]].get('rotation', [0, 0, 0, 1])}
        c = [q for q in range(65) if PARENT[q] == k]
        if c: e['children'] = c
        N.append(e)
    N += [{'name': 'corps', 'mesh': 0, 'skin': 0}, {'name': 'Armature', 'children': [0, 65]}]
    im, tx = [], []
    for f in images:
        im.append({'bufferView': vue(open(CACHE + f, 'rb').read()), 'mimeType': 'image/png', 'name': f[:-4]}); tx.append({'source': len(im) - 1, 'sampler': 0})
    mat = {'name': nom, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}}, 'normalTexture': {'index': 2}, 'occlusionTexture': {'index': 1}}; ext = []
    if len(images) > 3:
        mat |= {'emissiveTexture': {'index': 3}, 'emissiveFactor': [1, 1, 1]}
        if force_emissive != 1: mat['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': force_emissive}}; ext = ['KHR_materials_emissive_strength']
    j = {'asset': {'version': '2.0', 'generator': 'humanoides.py'}, 'scene': 0, 'scenes': [{'nodes': [66]}], 'nodes': N, 'meshes': [{'name': nom, 'primitives': [{'attributes': at, 'indices': ind, 'material': 0}]}], 'skins': [{'inverseBindMatrices': ibm, 'joints': list(range(65)), 'skeleton': 0}],
         'materials': [mat], 'textures': tx, 'images': im, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'accessors': accs, 'bufferViews': vues}
    if ext: j['extensionsUsed'] = ext
    b = b''.join(bl); b += b'\0' * (-len(b) % 4); j['buffers'] = [{'byteLength': len(b)}]; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(CACHE + nom + '.glb', 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(s) + len(b)) + struct.pack('<I', len(s)) + b'JSON' + s + struct.pack('<I', len(b)) + b'BIN\0' + b)
    dit('écrit', nom, len(idx) // 3, 'triangles', len(V), 'sommets')

def reprend(nom, src, tex, teintes, force=3., taille=1024):
    """modèle du bestiaire gardé tel quel (maillage, UV, textures) : seul le squelette est remis au repos UAL (os manquants ajoutés, vides)"""
    m, sq = charge(src); T = Texels(); T.vP, T.vF, T.vW, T.sq = m.P, m.F, m.W / m.W.sum(1, keepdims=True), sq; T.vU, T.vNL = m.UV[m.F].astype(float), m.N[m.F]
    def ecris(f, a): n = a.shape[0] // taille; ecrit(CACHE + f, a[:n * taille, :n * taille].reshape(taille, n, taille, n, -1).mean((1, 3)))
    for t, (f, hsv) in teintes.items(): a = lit_image(tex + f'BaseColor_{f}.png'); ecris(f'{nom}.{t}.png', vire(a, *hsv) if hsv else a)
    for t, f in (('orm', 'ORM'), ('normale', 'Normal'), ('lueur', 'Emissive')): ecris(f'{nom}.{t}.png', lit_image(tex + f + '.png'))
    ecrit_glb(T, nom, [f'{nom}.{next(iter(teintes))}.png', f'{nom}.orm.png', f'{nom}.normale.png', f'{nom}.lueur.png'], force); fiche(nom, T, list(teintes), False)
def vire(a, dt, sat, val):
    """décale la teinte (degrés) des texels colorés, règle saturation et valeur ; les gris (os, métal) et les bruns (bois) ne bougent pas"""
    m, M_ = a.min(-1), a.max(-1); c = M_ - m; w = (pas(c / (M_ + 1e-5), .2, .5) * pas(a[..., 1] / (a[..., 0] + 1e-5), .72, .92))[..., None]; g = a.mean(-1, keepdims=True); q = math.radians(dt); k = np.array([1, 1, 1]) / math.sqrt(3); v = a - g
    r = v * math.cos(q) + np.cross(np.broadcast_to(k, a.shape), v) * math.sin(q); return (a * (1 - w) + (g + r * sat) * val * w).clip(0, 1)
def fiche(nom, T, teintes, emissif, corps=False):
    """résumé lu par humanoides.mjs. hauteur = sommet du crâne : ni bois, ni cornes, ni couronne (le jeu met le corps à l'échelle d'après elle)"""
    h = float(T.vP[(T.vW[:, IOS['hand_r']] < .5) & (T.vW[:, IOS['hand_l']] < .5), 1].max()); h = min(h, T.sq['Head'][1] * 1.135) if corps else h
    json.dump({'teintes': teintes, 'emissif': bool(emissif), 'hauteur': round(h, 2), 'triangles': len(T.vF)}, open(CACHE + nom + '.json', 'w'))
