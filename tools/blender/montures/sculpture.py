# Sculpture organique : volumes elliptiques fondus (champ de distance), peau extraite par OpenVDB, retopologie en quads d'une moitié,
# normales tirées du champ, poids d'os tirés des volumes. Complète la boîte à outils des bêtes (tools/blender/monstres/betes.py).
import bpy, bmesh, openvdb, math, time
from mathutils.bvhtree import BVHTree
import numpy as np
from betes import catmull, catmull_en, norm, doux, actif, f32

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return a + (b - a) * h - k * h * (1 - h)

class Tube:
    """boudin de section elliptique le long d'une courbe ; r = (rx côté, rz haut) par point, m = nombre d'anneaux"""
    def __init__(s, pts, r, m=None, haut=(0, 0, 1)):
        r = np.array([(x, x) if np.isscalar(x) else x for x in r], float); m = m or max(4, 5 * len(pts))
        s.C, u = catmull(pts, m); s.R = np.maximum(catmull_en(r, u) if len(r) > 2 else r[0] + (r[1] - r[0]) * u[:, None], 1e-3); T = norm(np.gradient(s.C, axis=0)); h = np.asarray(haut, float); H = []
        for t in T: h = norm(h - t * (h @ t)); H.append(h)
        s.H = np.array(H); s.T = T; s.S = np.cross(s.H, T); g = s.R.max(1)[:, None]; s.lo, s.hi = (s.C - g).min(0), (s.C + g).max(0)
    def fenetres(s, marge):
        for i in range(len(s.C) - 1):
            g = max(s.R[i].max(), s.R[i + 1].max()) + marge; yield i, np.minimum(s.C[i], s.C[i + 1]) - g, np.maximum(s.C[i], s.C[i + 1]) + g
    def d(s, P, i):
        a, b = s.C[i], s.C[i + 1]; e = b - a; t = np.clip((P - a) @ e / max(e @ e, 1e-12), 0, 1)[..., None]; q = P - a - t * e
        mix = lambda X: norm(X[i] * (1 - t) + X[i + 1] * t); r = s.R[i] * (1 - t) + s.R[i + 1] * t; S, H, T = mix(s.S), mix(s.H), mix(s.T); rm = r.mean(-1)
        x, y, z = (q * S).sum(-1), (q * H).sum(-1), (q * T).sum(-1); rx, rz = r[..., 0], r[..., 1]
        k0 = np.sqrt((x / rx)**2 + (y / rz)**2 + (z / rm)**2); k1 = np.sqrt((x / rx**2)**2 + (y / rz**2)**2 + (z / rm**2)**2)
        return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -np.minimum(rx, rz)).astype(f32)

class Oeuf(Tube):
    """ellipsoïde de rayons r = (x, y, z), orienté par R (3×3)"""
    def __init__(s, c, r, R=None): s.c, s.r, s.M = np.asarray(c, float), np.asarray(r, float), np.eye(3) if R is None else np.asarray(R); g = np.abs(s.M) @ s.r; s.lo, s.hi = s.c - g, s.c + g
    def fenetres(s, marge): yield 0, s.lo - marge, s.hi + marge
    def d(s, P, i): q = (P - s.c) @ s.M; k0 = np.linalg.norm(q / s.r, axis=-1); k1 = np.linalg.norm(q / s.r**2, axis=-1); return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -s.r.min()).astype(f32)

class Sculpture:
    """ops : (volume, fondu k, os, flou des poids, creuse, paire). Les volumes « paire » (côté gauche, x > 0) existent aussi à droite."""
    def __init__(s): s.ops, s.apres = [], None
    def plus(s, v, k=.08, os=None, flou=.12, paire=True, creuse=False): s.ops.append((v, k, os, flou, creuse, paire)); return v
    def _un(s, v, P, marge=None):
        d = np.full(P.shape[:-1], 9, f32)
        for i, _, _ in v.fenetres(0): d = np.minimum(d, v.d(P, i))
        return d
    def champ(s, P):
        """distance signée aux points P (n×3)"""
        D = np.full(len(P), 9, f32); Q = P * [-1, 1, 1]
        for v, k, _, _, cr, pa in s.ops:
            for X in ((P, Q) if pa else (P,)): e = s._un(v, X); D = -smin(-D, e, k) if cr else smin(D, e, k)
        return D if s.apres is None else s.apres(P, D)
    def grille(s, vx):
        plein = [o for o in s.ops if not o[4]]; lo = np.min([o[0].lo for o in plein], 0) - 4 * vx - .05; hi = np.max([o[0].hi for o in plein], 0) + 4 * vx + .05; lo[0] = -4.5 * vx
        n = np.ceil((hi - lo) / vx).astype(int) + 1; ax = [lo[i] + vx * np.arange(n[i]) for i in range(3)]; D = np.full(n, 9, f32)
        for v, k, _, _, cr, pa in s.ops:
            m = k + 4 * vx; tmp = {}
            for sg in ((1, -1) if pa else (1,)):
                a, b = v.lo - m, v.hi + m
                if sg < 0: a, b = np.array([-b[0], a[1], a[2]]), np.array([-a[0], b[1], b[2]])
                i0 = np.clip(((a - lo) / vx).astype(int), 0, n); i1 = np.clip(np.ceil((b - lo) / vx).astype(int) + 1, 0, n)
                if (i1 <= i0).any(): continue
                E = np.full(i1 - i0, 9, f32)
                for i, a, b in v.fenetres(m):
                    if sg < 0: a, b = np.array([-b[0], a[1], a[2]]), np.array([-a[0], b[1], b[2]])
                    j0 = np.clip(((a - lo) / vx).astype(int), i0, i1); j1 = np.clip(np.ceil((b - lo) / vx).astype(int) + 1, i0, i1)
                    if (j1 <= j0).any(): continue
                    P = np.stack(np.meshgrid(*[ax[c][j0[c]:j1[c]] for c in range(3)], indexing='ij'), -1).astype(f32)
                    if sg < 0: P[..., 0] *= -1
                    w = tuple(slice(p, q) for p, q in zip(j0 - i0, j1 - i0)); E[w] = np.minimum(E[w], v.d(P, i))
                w = tuple(slice(p, q) for p, q in zip(i0, i1)); D[w] = -smin(-D[w], E, k) if cr else smin(D[w], E, k)
        if s.apres is not None:
            P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3).astype(f32); q = np.abs(D.ravel()) < 6 * vx; e = D.ravel(); e[q] = s.apres(P[q], e[q]); D = e.reshape(D.shape)
        for ax in range(3): X = D.copy(); t = [slice(None)] * 3; h, b, m = list(t), list(t), list(t); h[ax], b[ax], m[ax] = slice(2, None), slice(None, -2), slice(1, -1); X[tuple(m)] = (D[tuple(h)] + 2 * D[tuple(m)] + D[tuple(b)]) / 4; D = X
        return D, lo
    def maille(s, vx, faces, lisse=2, essai=0):
        """moitié x ≥ 0 en quads : V, F, N ; le bord ouvert est exactement en x = 0"""
        t0 = time.time(); D, lo = s.grille(vx); t1 = time.time(); g = openvdb.FloatGrid(4 * vx); g.copyFromArray(np.clip(D, -4 * vx, 4 * vx).astype(np.float64), tolerance=0); P, Q = g.convertToQuads(0.)
        P = np.asarray(P, float) * vx + lo; me = bpy.data.meshes.new('brut'); me.from_pydata(P.tolist(), [], np.asarray(Q)[:, ::-1].tolist()); bm = bmesh.new(); bm.from_mesh(me)
        for v in bm.verts:
            if abs(v.co.x) < vx * .3: v.co.x = 0          # la grille est centrée : les sommets médians sont déjà dans le plan
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < 0], context='VERTS'); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=max(vx * .05, 1.2e-4))      # QuadriFlow refuse les arêtes de moins de 0,1 mm
        faute = lambda: {v for e in bm.edges if len(e.link_faces) > 2 or not e.link_faces for v in e.verts} | {v for v in bm.verts if not v.is_manifold}
        # garde le plus gros morceau
        vu, gros = set(), []
        for v in bm.verts:
            if v in vu: continue
            pile, m = [v], []; vu.add(v)
            while pile:
                a = pile.pop(); m.append(a)
                for e in a.link_edges:
                    b = e.other_vert(a)
                    if b not in vu: vu.add(b); pile.append(b)
            if len(m) > len(gros): gros = m
        gs = set(gros); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in gs], context='VERTS')
        for _ in range(4):                               # pincements : on ôte les sommets fautifs et on rebouche
            m = faute()
            if not m: break
            bmesh.ops.delete(bm, geom=list(m), context='VERTS'); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary and max(abs(v.co.x) for v in e.verts) > vx * .06], sides=40); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new('brut', me); bpy.context.scene.collection.objects.link(o); actif(o); nv = len(me.vertices); brut = [v.co.copy() for v in list(me.vertices)[::7]]
        r = bpy.ops.object.quadriflow_remesh(mode='FACES', target_faces=faces, use_preserve_sharp=False, use_preserve_boundary=True, seed=1 + essai)
        # un membre effondré se voit à l'écart avec la sculpture : on recommence avec une autre graine
        rate = 'FINISHED' not in r or len(o.data.polygons) > faces * 1.7
        if not rate: b = bmesh.new(); b.from_mesh(o.data); arbre = BVHTree.FromBMesh(b); b.free(); rate = np.percentile([arbre.find_nearest(p)[3] for p in brut], 99) > vx * 3; print(f'  retopologie, essai {essai} : {"rejetée" if rate else "gardée"}')
        if rate:
            bpy.data.objects.remove(o)
            if essai == 5: raise RuntimeError('retopologie impossible')
            return s.maille(vx * (1.04 if essai % 2 else .97), faces, lisse, essai + 1)
        t2 = time.time(); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=vx * .1); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary and max(abs(v.co.x) for v in e.verts) > vx], sides=24); bm.verts.index_update()
        bord = np.array([any(e.is_boundary for e in v.link_edges) for v in bm.verts]); V = np.array([v.co for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]
        tri = [f for f in F if len(f) > 4]; bm.free(); bpy.data.objects.remove(o); V[bord & (np.abs(V[:, 0]) < vx * 3), 0] = 0; mi = bord & (V[:, 0] == 0)
        def ech(P):                                      # champ lu dans la grille (trilinéaire)
            q = np.clip((P - lo) / vx, 0, np.array(D.shape) - 1.001); i = q.astype(int); f = q - i; r = 0
            for a in (0, 1):
                for b in (0, 1):
                    for c in (0, 1): r = r + D[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2])
            return r
        def nor(P, h=vx * .9): return norm(np.stack([ech(P + e) - ech(P - e) for e in np.eye(3) * h], 1))
        E = np.array(sorted({tuple(sorted((f[i], f[(i + 1) % len(f)]))) for f in F for i in range(len(f))})); deg = np.bincount(E.ravel(), minlength=len(V)).clip(1)[:, None]
        for i in range(lisse + 1):                       # retour sur la surface exacte, puis détente tangentielle
            for _ in range(2): n = nor(V); V = V - n * np.clip(ech(V), -vx, vx)[:, None]; V[mi, 0] = 0
            if i < lisse: X = np.zeros_like(V); np.add.at(X, E[:, 0], V[E[:, 1]]); np.add.at(X, E[:, 1], V[E[:, 0]]); dl = X / deg - V; dl -= n * (dl * n).sum(1)[:, None]; V = V + .5 * dl * ~mi[:, None]
        N = nor(V); N[mi, 0] = 0; N = norm(N); c = np.array([V[f[2 % len(f)]] - V[f[0]] for f in F]); e_ = np.array([V[f[-1]] - V[f[1]] for f in F])
        if np.einsum('ij,ij->i', np.cross(c, e_), N[[f[0] for f in F]]).mean() < 0: F = [f[::-1] for f in F]
        print(f'  peau : {nv} sommets bruts → {len(F)} faces, bord {mi.sum()}, autre bord {(bord & ~mi).sum()}, {len(tri)} polygones ; champ {t1 - t0:.1f} s, retopologie {t2 - t1:.1f} s, retour {time.time() - t2:.1f} s')
        return V, F, N, E
    def poids(s, B, V, E, sigma=.05, lisse=8, milieu=.14):
        """poids d'os : chaque volume attire les sommets proches de sa surface ; symétrisés au plan médian"""
        W, som = {}, np.zeros(len(V)); L = [(s._un(v, V), o, fl) for v, _, o, fl, cr, _ in s.ops if o and not cr]; m = np.min([d for d, _, _ in L], 0)
        for d, o, fl in L:
            w = np.exp(-np.maximum(d - m, 0) / sigma); som += w
            for n, x in (o(V) if callable(o) else B.poids(V, o, fl)).items(): W[n] = W.get(n, 0) + w * x
        noms = list(W); A = np.stack([W[n] for n in noms], 1) / som[:, None]; deg = np.bincount(E.ravel(), minlength=len(V)).clip(1)[:, None]
        for _ in range(lisse): X = np.zeros_like(A); np.add.at(X, E[:, 0], A[E[:, 1]]); np.add.at(X, E[:, 1], A[E[:, 0]]); A = .5 * A + .5 * X / deg
        q = .5 * (1 - doux(0, milieu, V[:, 0])); W = {}
        for n, a in zip(noms, A.T):
            if n.endswith('.L'): W[n] = W.get(n, 0) + a * (1 - q); W[n[:-2] + '.R'] = a * q
            else: W[n] = a
        return W

def deplie(V, F, angle=66, marge=.002):
    """dépliage automatique à l'échelle du mètre"""
    me = bpy.data.meshes.new('u'); me.from_pydata(np.asarray(V).tolist(), [], F); o = bpy.data.objects.new('u', me); bpy.context.scene.collection.objects.link(o); actif(o); me.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=marge); bpy.ops.object.mode_set(mode='OBJECT'); me = o.data
    uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); A3 = sum(p.area for p in me.polygons); A2 = 0
    for p in me.polygons: q = uv[list(p.loop_indices)]; A2 += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1))) / 2
    uv *= math.sqrt(A3 / A2); UV = [[tuple(uv[i]) for i in p.loop_indices] for p in me.polygons]; bpy.data.objects.remove(o); return UV
