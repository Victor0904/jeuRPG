# Petite bibliothèque de modelage pour perso.py : primitives « taillées à la main », occlusion par sommet, écriture GLB directe.
# Repère Blender (Z haut, façade vers -Y) ; le GLB sort en Y haut, +Z devant. Matière = « couche|genre » (voir regles.mjs).
import json, math, struct
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
import bpy

PI = math.pi
def hexa(h, k=1.0):
    r = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(min(1.0, (x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) * k) for x in r)
def T(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1.0):
    S = Matrix.Diagonal((*(s if isinstance(s, tuple) else (s, s, s)), 1))
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ S
def lerp(a, b, t): return a + (b - a) * t
def bruit(p, f=1.0, o=2): return noise.fractal(Vector(p) * f, 1.0, 2.0, o, noise_basis='PERLIN_NEW')

class Forme:
    """Accumule des faces : sommets, matière, uv par coin (ou projection cubique), couleur par face (4e valeur : occlusion imposée)."""
    def __init__(s, graine=1):
        s.v = []; s.f = []; s.r = np.random.default_rng(graine); s.m = Matrix(); s.pile = []; s.ton = 0.08
    def alea(s, a=0.0, b=1.0): return a + (b - a) * float(s.r.random())
    def pousse(s, m): s.pile.append(s.m); s.m = s.m @ m
    def tire(s): s.m = s.pile.pop()
    def teinte(s, c, t=None):
        k = 1 + s.alea(-1, 1) * (s.ton if t is None else t); return tuple(min(1, x * k) for x in c)
    def ajoute(s, pts, faces, mat, col, uvs=None, ech=0.5, m=None):
        M = s.m @ m if m is not None else s.m; n = len(s.v)
        s.v += [M @ Vector(p) for p in pts]
        inv = M.determinant() < 0
        for i, f in enumerate(faces):
            u = uvs[i] if uvs else None
            if inv: f = f[::-1]; u = u[::-1] if u else None
            s.f.append((tuple(n + k for k in f), mat, u, col, ech))
        return n, len(s.v)

    # ── primitives
    def boite(s, m, x, y, z, mat, col, bis=0.04, jeu=0.0, ech=0.5, ton=None, pied=False):
        """boîte biseautée centrée (ou posée si pied), coins déplacés de jeu"""
        h = (x / 2, y / 2, z / 2); b = min(bis, *[k * 0.9 for k in h]); P = []; ids = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    j = [s.alea(-jeu, jeu) for _ in range(3)] if jeu else (0, 0, 0)
                    for a in range(3):
                        q = [sx * h[0], sy * h[1], sz * h[2]]
                        for k, sg in enumerate((sx, sy, sz)):
                            if k != a: q[k] -= sg * b
                        ids[sx, sy, sz, a] = len(P); P.append((q[0] + j[0], q[1] + j[1], q[2] + j[2] + (h[2] if pied else 0)))
        F = []
        for a in range(3):                      # 6 grandes faces
            u, w = (a + 1) % 3, (a + 2) % 3
            for sg in (-1, 1):
                q = []
                for su, sw in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    c = [0, 0, 0]; c[a] = sg; c[u] = su; c[w] = sw; q.append(ids[(*c, a)])
                F.append(q if sg > 0 else q[::-1])
        for a in range(3):                      # 12 biseaux
            u, w = (a + 1) % 3, (a + 2) % 3
            for su in (-1, 1):
                for sw in (-1, 1):
                    q = []
                    for sg, ax in ((-1, u), (1, u), (1, w), (-1, w)):
                        c = [0, 0, 0]; c[a] = sg; c[u] = su; c[w] = sw; q.append(ids[(*c, ax)])
                    F.append(q[::-1] if su * sw > 0 else q)
        for sx in (-1, 1):                      # 8 coins
            for sy in (-1, 1):
                for sz in (-1, 1):
                    q = [ids[sx, sy, sz, 0], ids[sx, sy, sz, 1], ids[sx, sy, sz, 2]]; F.append(q if sx * sy * sz > 0 else q[::-1])
        s.ajoute(P, F, mat, s.teinte(col, ton), None, ech, m)
    def revol(s, m, prof, n, mat, col, ech=0.5, rayon=None, tour=1.0, uv=None):
        """profil [(r, z)] tourné autour de z ; rayon(angle, z) module r ; tour < 1 : portion"""
        P, F, U = [], [], []; k = n if tour >= 1 else n + 1; L = 0; ls = [0]
        for a, b in zip(prof, prof[1:]): L += math.hypot(b[0] - a[0], b[1] - a[1]); ls.append(L)
        rm = max(r for r, _ in prof)
        for i, (r, z) in enumerate(prof):
            for j in range(k):
                t = j / n * 2 * PI * tour; q = r * (rayon(t, z) if rayon else 1); P.append((q * math.sin(t), -q * math.cos(t), z))
        ru = max(1, round(2 * PI * rm * ech * tour)) if not uv else uv
        for i in range(len(prof) - 1):
            for j in range(n if tour >= 1 else n):
                a, b = i * k + j, i * k + (j + 1) % k; f = [a, b, b + k, a + k]; u = [(j / n * ru, ls[i] * ech), ((j + 1) / n * ru, ls[i] * ech), ((j + 1) / n * ru, ls[i + 1] * ech), (j / n * ru, ls[i + 1] * ech)]
                if prof[i][0] < 1e-5: f = [a, b + k, a + k]; u = [u[0], u[2], u[3]]
                elif prof[i + 1][0] < 1e-5: f = [a, b, a + k]; u = u[:3]
                F.append(f); U.append(u)
        s.ajoute(P, F, mat, s.teinte(col), U, ech, m)
    def tube(s, pts, ray, n, mat, col, ech=0.5, bouts=True, aplat=1.0, m=None, rug=0.0, cote=0, vrille=0.0, uvn=None, coupe=None):
        """boyau le long de pts ; ray = nombre ou fonction(t) ; aplat = écrasement ; cote : nervures ; coupe(angle, t) : rayon relatif"""
        pts = [Vector(p) for p in pts]; k = len(pts); P, F, U = [], [], []; L = 0
        fr = ray if callable(ray) else (lambda t: ray)
        d = (pts[1] - pts[0]).normalized(); up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0)); x = d.cross(up).normalized()
        rep = uvn or max(1, round(2 * PI * fr(0.0) * ech)); ls = []
        for i, p in enumerate(pts):
            if i: L += (p - pts[i - 1]).length
            ls.append(L)
            d = (pts[min(i + 1, k - 1)] - pts[max(i - 1, 0)]).normalized(); x = (x - d * x.dot(d)).normalized(); y = d.cross(x); t = i / (k - 1); r = fr(t)
            for j in range(n):
                a = j / n * 2 * PI + vrille * t; q = r * (1 + (0.12 * math.cos(a * cote) if cote else 0)) * (coupe(a, t) if coupe else 1)
                v = p + x * math.cos(a) * q + y * math.sin(a) * q * aplat
                if rug: v += (v - p) * bruit(v, 1.3 / max(0.15, fr(0))) * rug
                P.append(v)
        for i in range(k - 1):
            for j in range(n):
                a, b = i * n + j, i * n + (j + 1) % n; F.append([a, b, b + n, a + n]); U.append([(j / n * rep, ls[i] * ech), ((j + 1) / n * rep, ls[i] * ech), ((j + 1) / n * rep, ls[i + 1] * ech), (j / n * rep, ls[i + 1] * ech)])
        if bouts:
            for i, sens in ((0, 1), (k - 1, 0)):
                if fr(i / (k - 1)) > 0.004: c = [i * n + j for j in range(n)]; F.append(c[::-1] if sens else c); U.append([(P[q][0] * ech, P[q][1] * ech) for q in F[-1]])
        s.ajoute(P, F, mat, s.teinte(col), U, ech, m)
    def roc(s, m, x, y, z, mat, col, graine=0, sub=3, coupes=12, rel=0.16, freq=1.1, ech=0.35, sol=True, strates=0):
        """rocher taillé : sphère bosselée puis rabotée par des plans"""
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); r = np.random.default_rng(graine + 77); plans = []
        for _ in range(coupes):
            d = Vector(r.normal(size=3)); d.z *= 0.75; d.normalize(); plans.append((d, 0.52 + 0.36 * r.random()))
        off = Vector(r.random(3) * 40)
        for v in bm.verts:
            p = v.co * (1 + rel * bruit(v.co + off, freq, 3))
            for d, h in plans:
                e = p.dot(d) - h
                if e > 0: p -= d * e
            if strates: k = p.z * strates; p.x *= 1 + 0.10 * (abs((k % 1) - 0.5) - 0.25); p.y *= 1 + 0.10 * (abs((k % 1) - 0.5) - 0.25)
            v.co = p
        lo = Vector([min(v.co[a] for v in bm.verts) for a in range(3)]); hi = Vector([max(v.co[a] for v in bm.verts) for a in range(3)]); d = hi - lo
        for i, v in enumerate(bm.verts): v.index = i; v.co = Vector(((v.co.x - (lo.x + hi.x) / 2) / d.x * x, (v.co.y - (lo.y + hi.y) / 2) / d.y * y, (v.co.z - lo.z) / d.z * z - (z * 0.10 if sol else z / 2)))
        s.ajoute([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat, s.teinte(col), None, ech, m); bm.free()
    def nappe(s, f, nu, nv, mat, col, uv=(0, 0, 1, 1), m=None, double=False):
        """surface f(u, v) → point ; uv = rectangle de texture"""
        P = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; F, U = [], []; k = nu + 1
        q = lambda i, j: (lerp(uv[0], uv[2], i / nu), lerp(uv[1], uv[3], j / nv))
        for j in range(nv):
            for i in range(nu): a = j * k + i; F.append([a, a + 1, a + 1 + k, a + k]); U.append([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)])
        s.ajoute(P, F, mat, s.teinte(col), U, 1, m)
        if double: s.ajoute(P, [x[::-1] for x in F], mat, s.teinte(col), [x[::-1] for x in U], 1, m)
    def houppier(s, c, ray, n, taille, mat='feuille_torse|1', col=(1, 1, 1), creux=0.55):
        """cartes de feuilles sur un ellipsoïde"""
        c, ray = Vector(c), Vector(ray)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n; a = i * 2.39996 + s.alea(-0.3, 0.3); q = math.sqrt(max(0, 1 - z * z)); d = Vector((q * math.cos(a), q * math.sin(a), z))
            if d.z < -0.55 and s.alea() < 0.6: continue
            k = s.alea(creux, 1.0) ** 0.5; p = c + Vector((d.x * ray.x, d.y * ray.y, d.z * ray.z)) * k
            nrm = (d + Vector(s.r.normal(size=3)) * 0.38).normalized(); u = nrm.cross(Vector((0.1, 0.2, 1))).normalized(); w = nrm.cross(u); r = s.alea(-PI, PI); t = taille * s.alea(0.75, 1.2) / 2
            U = (u * math.cos(r) + w * math.sin(r)) * t; W = nrm.cross(U)
            s.ajoute([p - U - W, p + U - W, p + U + W, p - U + W], [[0, 1, 2, 3]], mat, col, [[(0, 0), (1, 0), (1, 1), (0, 1)]])

def courbe(pts, n):
    """Catmull-Rom passant par pts, n points"""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []; k = len(P) - 3
    for i in range(n):
        t = i / (n - 1) * k; j = min(int(t), k - 1); t -= j; a, b, c, d = P[j:j + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out

def ecrire(b, nom, dossier, angle=38, ao_dist=None, sol=True, degrade=0.18):
    """normales lissées par angle, occlusion par lancer de rayons, assombrissement vers le pied, GLB (Y haut)"""
    tri = []
    for f, mat, u, c, e in b.f:
        for k in range(1, len(f) - 1): tri.append((f[0], f[k], f[k + 1]))
    V = np.array([tuple(v) for v in b.v], np.float32)
    lo, hi = V.min(0), V.max(0); haut = max(0.5, hi[2] - max(0, lo[2])); D = ao_dist or min(3.5, max(0.5, 0.22 * float(max(hi - lo))))
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in b.v], [], [f[0] for f in b.f]); me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(angle))
    cn = np.zeros(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    vs, fs = [Vector(v) for v in b.v], [f[0] for f in b.f if '|1' not in f[1]]
    if sol and lo[2] > -2: g = len(vs); R = 60; vs += [Vector((-R, -R, 0)), Vector((R, -R, 0)), Vector((R, R, 0)), Vector((-R, R, 0))]; fs = fs + [(g, g + 1, g + 2, g + 3)]
    bvh = BVHTree.FromPolygons(vs, fs) if fs else None
    r = np.random.default_rng(5); dirs = r.normal(size=(28, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True); dirs = [Vector(d) for d in dirs]
    cache = {}; prims = {}; li = 0
    for (f, mat, u, c, e), poly in zip(b.f, me.polygons):
        pn = poly.normal; coins = []
        ax = max(range(3), key=lambda a: abs(pn[a]))
        for k, vi in enumerate(f):
            p, n = b.v[vi], cn[li + k]; cle = (vi, round(float(n[0]), 1), round(float(n[1]), 1), round(float(n[2]), 1)); ao = cache.get(cle)
            if ao is None:
                if '|1' in mat or not bvh: ao = 1.0
                else:
                    nn = Vector(n.tolist()); o = p + nn * 0.02 + Vector(poly.center - p) * 0.02; s0 = 0; w = 0
                    for d in dirs:
                        q = d.dot(nn)
                        if q < 0: d = -d; q = -q
                        w += q; h = bvh.ray_cast(o, d, D)[3]
                        if h is not None: s0 += q * (1 - h / D)
                    ao = max(0.12, 1 - 1.05 * s0 / w)
                if degrade: ao *= 1 - degrade * (1 - min(1, max(0, p.z) / (0.35 * haut + 0.3)))
                cache[cle] = ao
            uv = u[k] if u else ((p.y if ax == 0 else p.x) * e, (p.y if ax == 2 else p.z) * e)
            coins.append(((p.x, p.z, -p.y), (n[0], n[2], -n[1]), (uv[0], 1 - uv[1]), c if len(c) > 3 else (*c, ao)))
        li += len(f); q = prims.setdefault(mat, []); [q.extend((coins[0], coins[k], coins[k + 1])) for k in range(1, len(f) - 1)]
    bin_, acc, views, pr, mats = b'', [], [], [], []
    def met(a, typ, ct, cible):
        nonlocal bin_
        d = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d), 'target': cible}); bin_ += d + b'\0' * (-len(d) % 4)
        x = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': typ}
        if typ == 'VEC3' and len(acc) % 5 == 0: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(x); return len(acc) - 1
    nt = 0
    for mat, q in prims.items():
        A = np.array([[*a, *n, *u, *c] for a, n, u, c in q], np.float32); K, inv = np.unique(np.round(A, 4), axis=0, return_inverse=True); K = K.astype(np.float32); nt += len(q) // 3
        i0 = met(K[:, 0:3].copy(), 'VEC3', 5126, 34962); acc[i0]['min'], acc[i0]['max'] = K[:, 0:3].min(0).tolist(), K[:, 0:3].max(0).tolist()
        pr.append({'attributes': {'POSITION': i0, 'NORMAL': met(K[:, 3:6].copy(), 'VEC3', 5126, 34962), 'TEXCOORD_0': met(K[:, 6:8].copy(), 'VEC2', 5126, 34962), 'COLOR_0': met(K[:, 8:12].copy(), 'VEC4', 5126, 34962)}, 'indices': met(inv.reshape(-1).astype(np.uint32), 'SCALAR', 5125, 34963), 'material': len(mats)}); mats.append({'name': mat, 'doubleSided': '|1' in mat or '|2' in mat})
    j = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': nom}], 'meshes': [{'primitives': pr}], 'materials': mats, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}).encode(); j += b' ' * (-len(j) % 4)
    open(f'{dossier}/{nom}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    print(f'{nom:22s} {nt:6d} tris  {hi[0]-lo[0]:.1f} x {hi[2]-lo[2]:.1f} x {hi[1]-lo[1]:.1f}  (bas {lo[2]:.2f})', flush=True)
    bpy.data.meshes.remove(me)
