# Petit modeleur procédural pour le kit des donjons (Blender en arrière-plan) : primitives biseautées, tours, tubes, rochers, statues remaillées.
# Chaque pièce sort avec des UV en mètres, l'occlusion et l'usure des arêtes dans les sommets. Repère Blender : Z haut, devant = -Y.
import bpy, bmesh, math, random, json, os
import numpy as np
from mathutils import Vector as V, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
MUR, SOL, SOL2, ROCHE, TAILLE, BOIS, METAL, ACCENT, T_BOIS, T_METAL, T_PROPS, T_TISSU = range(12)
OR = (1.9, 1.35, .55); BRONZE = (1.5, .95, .55); NOIR = (.45, .42, .42); OS = (1.5, 1.4, 1.15); BLANC = (1, 1, 1); ROUGE = (.95, .25, .2); BLEU = (.4, .75, .95); CORDE = (1.5, 1.25, .85)
RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../..')); SRC = os.path.join(RACINE, 'assets-src')
PIECES = {}

def rot(r): return Euler([math.radians(a) for a in r]).to_matrix().to_4x4()
class Piece:
    def __init__(s, nom, sol=True, ao=1.0): s.nom = nom; s.parts = []; s.sol = sol; s.ao = ao; PIECES[nom] = s
    def ajoute(s, bm, slot, at=(0, 0, 0), r=(0, 0, 0), teinte=BLANC, em=0., inst=0., uv=None, fil=None, lisse=38, maxi=.7, bosse=0., ech=1.):
        """uv : fonction (loop, face) → (u, v) avant transformation, sinon projection en boîte ; fil = axe le long duquel court le grain"""
        if bosse:
            for v in bm.verts: v.co += noise.noise_vector(v.co * 1.7 + V((len(s.parts) * 3.1, 0, 0))) * bosse
        if maxi:
            for _ in range(4):
                e = [e for e in bm.edges if e.calc_length() > maxi]
                if not e: break
                bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
        bm.normal_update(); L = bm.loops.layers.uv.verify(); ax = 'xyz'.index(fil) if fil else None
        for f in bm.faces:
            n = f.normal; k = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                p = l.vert.co
                if uv: l[L].uv = uv(l, f)
                elif ax is not None: a = [i for i in range(3) if i != k and i != ax] or [(ax + 1) % 3]; l[L].uv = (p[ax] if k != ax else p[(ax + 2) % 3], p[a[0]])
                else: l[L].uv = (p.y if k == 0 else p.x, p.z if k != 2 else p.y)
        M = Matrix.Translation(at) @ rot(r) @ Matrix.Scale(ech, 4); bm.transform(M); s.parts.append((bm, slot, teinte, em, inst, lisse)); return s
    # ── primitives
    def boite(s, d, at=(0, 0, 0), r=(0, 0, 0), slot=TAILLE, b=.04, haut=(1, 1), seg=1, **k):
        """at = centre du dessous ; haut = facteur d'échelle du dessus"""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = v.co.z > 0; v.co = V((v.co.x * d[0] * (haut[0] if t else 1), v.co.y * d[1] * (haut[1] if t else 1), (v.co.z + .5) * d[2]))
        if b: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, min(d) * .3), segments=seg, affect='EDGES', profile=.6)
        return s.ajoute(bm, slot, at, r, **k)
    def tour(s, prof, at=(0, 0, 0), r=(0, 0, 0), slot=TAILLE, n=16, cannele=0, **k):
        """profil [(rayon, z)…] tourné autour de Z"""
        bm = bmesh.new(); an = []; long = [0]
        for i in range(1, len(prof)): long.append(long[-1] + math.dist(prof[i], prof[i - 1]))
        for rr, z in prof: an.append([bm.verts.new((math.cos(a) * (q := max(rr, 1e-4) * (1 - (cannele if i % 2 else 0))), math.sin(a) * q, z)) for i, a in enumerate(2 * math.pi * j / n for j in range(n))])
        M = max(p[0] for p in prof); info = {}
        for i in range(len(prof) - 1):
            for j in range(n):
                f = [an[i][j], an[i][(j + 1) % n], an[i + 1][(j + 1) % n], an[i + 1][j]]; F = bm.faces.new(f); info[F] = (i, j)
        if prof[0][0] > .01: bm.faces.new(an[0][::-1])
        if prof[-1][0] > .01: bm.faces.new(an[-1])
        tour = max(1, round(2 * math.pi * M)); L = bm.loops.layers.uv.verify()
        for F in bm.faces:
            q = info.get(F)
            for l in F.loops: l[L].uv = (l.vert.co.x, l.vert.co.y) if q is None else ((q[1] + (1 if l.vert in (an[q[0]][(q[1] + 1) % n], an[q[0] + 1][(q[1] + 1) % n]) else 0)) / n * tour, long[q[0]] if l.vert in an[q[0]] else long[q[0] + 1])
        k.setdefault('maxi', 0); k.setdefault('uv', lambda l, f: l[L].uv.copy()); return s.ajoute(bm, slot, at, r, **k)
    def tube(s, pts, ray, slot=BOIS, n=8, ferme=True, **k):
        """balayage le long d'une ligne ; ray = rayon ou liste"""
        P = [V(p) for p in pts]; R = ray if isinstance(ray, (list, tuple)) else [ray] * len(P); bm = bmesh.new(); an = []; long = [0]; up = V((0, 0, 1)) if abs((P[1] - P[0]).normalized().z) < .9 else V((1, 0, 0)); L = bm.loops.layers.uv.verify(); info = {}
        for i in range(1, len(P)): long.append(long[-1] + (P[i] - P[i - 1]).length)
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = t.cross(up).normalized(); up = a.cross(t).normalized(); an.append([bm.verts.new(p + (a * math.cos(q) + up * math.sin(q)) * R[i]) for q in (2 * math.pi * j / n for j in range(n))])
        for i in range(len(P) - 1):
            for j in range(n): F = bm.faces.new([an[i][j], an[i][(j + 1) % n], an[i + 1][(j + 1) % n], an[i + 1][j]]); info[F] = (i, j)
        if ferme: bm.faces.new(an[0][::-1]); bm.faces.new(an[-1])
        c = 2 * math.pi * max(R)
        for F in bm.faces:
            q = info.get(F)
            for l in F.loops: l[L].uv = (l.vert.co.x, l.vert.co.y) if q is None else (long[q[0]] if l.vert in an[q[0]] else long[q[0] + 1], (q[1] + (1 if l.vert in (an[q[0]][(q[1] + 1) % n], an[q[0] + 1][(q[1] + 1) % n]) else 0)) / n * c)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); k.setdefault('maxi', 0); return s.ajoute(bm, slot, uv=lambda l, f: l[L].uv.copy(), **k)
    def rocher(s, d, at=(0, 0, 0), r=(0, 0, 0), graine=1, slot=ROCHE, coupes=16, sub=3, plat=True, **k):
        """bloc taillé à coups de plans : silhouette franche et facettes"""
        R = random.Random(graine); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.4)
        for _ in range(coupes):
            n = V((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, .8))).normalized(); c = n * (.62 + R.random() * .3); g = bm.verts[:] + bm.edges[:] + bm.faces[:]; q = bmesh.ops.bisect_plane(bm, geom=g, plane_co=c, plane_no=n, clear_outer=True)
            e = [x for x in q['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]
            if e: bmesh.ops.contextual_create(bm, geom=e)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.02); bmesh.ops.dissolve_limit(bm, angle_limit=.09, verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.045, segments=1, affect='EDGES', profile=.7, clamp_overlap=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        lo = min(v.co.z for v in bm.verts)
        for v in bm.verts: v.co = V((v.co.x * d[0] * .5 / .8, v.co.y * d[1] * .5 / .8, ((v.co.z - lo) * .5 / .8 - (.06 if plat else .4)) * d[2]))
        return s.ajoute(bm, slot, at, r, lisse=28, **k)
    def cristal(s, ray, h, at=(0, 0, 0), r=(0, 0, 0), graine=1, em=.55, slot=ACCENT, inst=1., n=6, **k):
        R = random.Random(graine); bm = bmesh.new(); bas, mil, hau = [], [], []; ep = .62 + R.random() * .16
        for j in range(n): a = 2 * math.pi * j / n + R.random() * .4; q = ray * (.8 + .35 * R.random()); bas.append(bm.verts.new((math.cos(a) * q * .62, math.sin(a) * q * .62, 0))); mil.append(bm.verts.new((math.cos(a) * q, math.sin(a) * q, h * (ep + R.random() * .10))))
        t = bm.verts.new((ray * (R.random() - .5) * .5, ray * (R.random() - .5) * .5, h))
        for j in range(n): bm.faces.new([bas[j], bas[(j + 1) % n], mil[(j + 1) % n], mil[j]]); bm.faces.new([mil[j], mil[(j + 1) % n], t])
        bm.faces.new(bas[::-1]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=ray * .07, segments=1, affect='EDGES'); return s.ajoute(bm, slot, at, r, em=em, inst=inst, lisse=12, maxi=ray * 1.6, **k)
    def plaque(s, pts, ep, at=(0, 0, 0), r=(0, 0, 0), slot=METAL, b=.02, **k):
        """polygone (x, z) extrudé sur y, centré"""
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -ep / 2, z)) for x, z in pts]); q = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[x for x in q['geom'] if isinstance(x, bmesh.types.BMVert)], vec=(0, ep, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if b: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6], offset=b, segments=1, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); return s.ajoute(bm, slot, at, r, **k)
    def maillage(s, me, slot, **k):
        bm = bmesh.new(); bm.from_mesh(me); return s.ajoute(bm, slot, **k)

    # ── sortie : occlusion par lancer de rayons, usure = convexité
    def cuit(s):
        tv, tf, o = [], [], 0
        for bm, *_ in s.parts:
            bm.verts.index_update(); tv += [v.co.copy() for v in bm.verts]; tf += [[v.index + o for v in f.verts] for f in bm.faces]; o += len(bm.verts)
        lo = V([min(v[i] for v in tv) for i in range(3)]); hi = V([max(v[i] for v in tv) for i in range(3)]); T = max(hi - lo)
        if s.sol: g = T * 3; b = len(tv); tv += [V((-g, -g, 0)), V((g, -g, 0)), V((g, g, 0)), V((-g, g, 0))]; tf.append([b, b + 1, b + 2, b + 3])
        bvh = BVHTree.FromPolygons(tv, tf); R = random.Random(5); dirs = []
        while len(dirs) < 22:
            d = V((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); dirs.append(d)
        P, N, U, C, G, I = [], [], [], [], [], []; port = min(2.2, T * .45)
        for bm, slot, te, em, inst, lisse in s.parts:
            L = bm.loops.layers.uv.active; bm.normal_update(); cache = {}; vus = {}; ang = math.radians(lisse)
            for v in bm.verts:
                n = v.normal if v.normal.length > .1 else V((0, 0, 1)); q = v.co + n * .012; k = t = 0.
                for d in dirs:
                    c = d.dot(n); e = d if c > 0 else -d; c = abs(c)
                    if c < .1: continue
                    h = bvh.ray_cast(q, e, port); t += c; k += c * (1 if h[0] is None else min(1, (h[3] / port) ** .7))
                ao = k / max(t, 1e-3); u = 0.; m = 0
                for e in v.link_edges:
                    if len(e.link_faces) == 2: a = e.calc_face_angle_signed(0); u += max(0, a); m += 1
                cache[v.index] = (max(.12, 1 - (1 - ao) * s.ao), min(1, u / max(m, 1) * 2.3))
            for f in bm.faces:
                idx = []
                for l in f.loops:
                    # normale de coin : moyenne des faces voisines sous l'angle de lissage
                    n = V((0, 0, 0))
                    for g2 in l.vert.link_faces:
                        if g2.normal.dot(f.normal) > math.cos(ang): n += g2.normal * g2.calc_area()
                    n = n.normalized() if n.length > 1e-9 else f.normal; p = l.vert.co; w = l[L].uv; ao, us = cache[l.vert.index]; key = (l.vert.index, round(n.x, 2), round(n.y, 2), round(n.z, 2), round(w.x, 3), round(w.y, 3)); i = vus.get(key)
                    if i is None: i = vus[key] = len(P); P.append((p.x, p.z, -p.y)); N.append((n.x, n.z, -n.y)); U.append((w.x, w.y)); C.append((ao, us, inst, em)); G.append((*[min(255, max(0, c * 100)) for c in te], slot))
                    idx.append(i)
                for j in range(1, len(idx) - 1): I.append((idx[0], idx[j], idx[j + 1]))
        return np.array(P, np.float32), np.array(N, np.float32), np.array(U, np.float32), np.array(C, np.float32), np.array(G, np.float32), np.array(I, np.uint32)

# ── modèles sources : pose, assemblage, remaillage
def vide(): bpy.ops.wm.read_factory_settings(use_empty=True)
def importe(chemin):
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, chemin)); return [o for o in bpy.data.objects if o not in av and not o.name.startswith('Icosphere')]
def fige(objs):
    """maillage unique évalué (armature appliquée), en repère monde"""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in objs:
        if o.type != 'MESH': continue
        m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.transform(o.matrix_world); bm.from_mesh(m)
    return bm
def vers_bm(p):
    bm = bmesh.new()
    for b, *_ in p.parts: m = bpy.data.meshes.new('t'); b.to_mesh(m); bm.from_mesh(m)
    return bm
def remaille(bm, voxel, faces, lisse=2):
    me = bpy.data.meshes.new('r'); bm.to_mesh(me); o = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('a', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('b', 'SMOOTH'); m.iterations = lisse; m.factor = .5; bpy.context.view_layer.update()
    n = len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) * 2; m = o.modifiers.new('c', 'DECIMATE'); m.ratio = min(1, faces / max(n, 1)); bpy.context.view_layer.update()
    r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return r
def oriente(arm, os_, direction, roulis=None):
    """tourne un os pour que son axe pointe vers « direction » (repère de l'armature)"""
    b = arm.pose.bones[os_]; bpy.context.view_layer.update(); y = (b.tail - b.head).normalized(); q = y.rotation_difference(V(direction).normalized()); M = Matrix.Translation(b.head) @ q.to_matrix().to_4x4() @ Matrix.Translation(-b.head) @ b.matrix; b.matrix = M; bpy.context.view_layer.update()

def exporte(sortie, noms=None):
    meta = {}; blocs = []; pos = 0; tris = 0
    def met(a):
        nonlocal pos; b = a.tobytes(); b += b'\0' * (-len(b) % 4); blocs.append(b); d = pos; pos += len(b); return d
    for nom, p in PIECES.items():
        P, N, U, C, G, I = p.cuit(); lo, hi = P.min(0), P.max(0); e = np.maximum(hi - lo, 1e-6); q = np.round((P - lo) / e * 65535).astype(np.uint16); q = np.c_[q, np.zeros(len(q), np.uint16)]
        n = np.c_[np.round(N * 127).astype(np.int8), np.zeros(len(N), np.int8)]; ix = I.astype(np.uint16 if len(P) < 65536 else np.uint32); tris += len(I)
        meta[nom] = dict(n=len(P), t=int(len(I) * 3), i32=int(ix.dtype == np.uint32), min=[round(float(x), 4) for x in lo], ext=[round(float(x), 5) for x in e], p=met(q), nm=met(n), uv=met(U.astype(np.float16)), c=met(np.round(np.clip(C, 0, 1) * 255).astype(np.uint8)), g=met(np.round(G).astype(np.uint8)), i=met(ix.ravel()))
        print(f'{nom:20s} {len(P):6d} sommets {len(I):6d} tris  {e.round(2)}', flush=True)
    os.makedirs(os.path.dirname(sortie), exist_ok=True); open(sortie + '.bin', 'wb').write(b''.join(blocs)); json.dump(meta, open(sortie + '.json', 'w'), separators=(',', ':')); print('TOTAL', len(meta), 'pièces', tris, 'tris', pos // 1024, 'Ko')
