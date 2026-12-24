# Figures humaines des statues : corps et tenues CC0 de assets-src (Quaternius), posés à la main puis figés en une seule peau de pierre.
import os, re
from forme import *

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets-src')
CORPS = {'m': 'corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf', 'f': 'corps/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf'}
TENUE = 'tenues/Exports/glTF (Godot-Unreal)/Modular Parts/%s.gltf'; COIFFE = 'corps/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/%s.gltf'

def _tourne(ar, os_, R):
    """tourne un os (et sa suite) de R, repère monde, autour de sa tête"""
    pb = ar.pose.bones[os_]; M = ar.matrix_world @ pb.matrix; p = M.to_translation(); pb.matrix = ar.matrix_world.inverted() @ (Matrix.Translation(p) @ R.to_4x4() @ Matrix.Translation(-p) @ M); bpy.context.view_layer.update()
def _tete(ar, o): return (ar.matrix_world @ ar.pose.bones[o].matrix).to_translation()
def _repere(d, n): d = d.normalized(); n = (n - d * n.dot(d)).normalized(); return Matrix((d, n, d.cross(n))).transposed()
def _bras(ar, c, but, coude, roulis=0, casse=(0, 0, 0)):
    """amène la main du côté c au point but, coude poussé vers la direction coude ; roulis de la paume autour de l'avant-bras, casse = rotation du poignet (degrés)"""
    e, k, w = (_tete(ar, f'{n}_{c}') for n in ('upperarm', 'lowerarm', 'hand')); l1, l2 = (k - e).length, (w - k).length; d = Vector(but) - e; D = min(d.length, (l1 + l2) * .995); d.normalize()
    x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); p = Vector(coude); p = (p - d * p.dot(d)).normalized(); K = e + d * x + p * math.sqrt(max(0, l1 * l1 - x * x)); W = e + d * D
    n0 = (k - e).cross(Vector((0, -1, 0))); n1 = (K - e).cross(W - K); R1 = _repere(K - e, n1) @ _repere(k - e, n0).transposed(); _tourne(ar, 'upperarm_' + c, R1)
    k, w = _tete(ar, 'lowerarm_' + c), _tete(ar, 'hand_' + c); _tourne(ar, 'lowerarm_' + c, (w - k).rotation_difference(W - k).to_matrix())
    s = 1 if c == 'l' else -1; f = (W - k).normalized(); R = Matrix.Rotation(math.radians(roulis) * s, 3, f)
    for ax, g in zip(((1, 0, 0), (0, 1, 0), (0, 0, 1)), casse): R = Matrix.Rotation(math.radians(g) * (1 if ax[0] else s), 3, ax) @ R
    _tourne(ar, 'hand_' + c, R)

def humain(b, m, parts, bras, tete=(0, 0, 0), doigts=None, mat='uni|0', col=(1, 1, 1), tris=6000, garder=None):
    """parts : [(fichier, motif d'os gardés ou None)] ; bras : {côté: arguments de _bras} ; doigts : flexion en degrés ; garder(p) : ne garder que ces sommets (repère de la figure, en mètres)"""
    P, F = [], []; avant = set(bpy.data.objects)
    for fic, motif in parts:
        deja = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, fic)); neufs = [o for o in bpy.data.objects if o not in deja]; ar = next(o for o in neufs if o.type == 'ARMATURE'); bpy.context.view_layer.update()
        for c, a in bras.items(): _bras(ar, c, *a)
        if tete != (0, 0, 0): _tourne(ar, 'Head', Matrix.Rotation(math.radians(tete[2]), 3, 'Z') @ Matrix.Rotation(math.radians(tete[1]), 3, 'Y') @ Matrix.Rotation(math.radians(tete[0]), 3, 'X'))
        if doigts:
            for c in 'lr':
                a = (_tete(ar, 'index_01_' + c) - _tete(ar, 'pinky_01_' + c)).normalized() * (1 if c == 'l' else -1)
                for d in ('index', 'middle', 'ring', 'pinky'): [_tourne(ar, f'{d}_0{k}_{c}', Matrix.Rotation(math.radians(doigts), 3, a)) for k in (1, 2, 3)]
        dg = bpy.context.evaluated_depsgraph_get()
        for o in neufs:
            if o.type != 'MESH' or not o.vertex_groups: continue
            nom = {g.index: g.name for g in o.vertex_groups}; ok = [bool(motif is None or (v.groups and re.search(motif, nom[max(v.groups, key=lambda e: e.weight).group]))) for v in o.data.vertices]
            ev = o.evaluated_get(dg); me = ev.to_mesh(); n = len(P); P += [o.matrix_world @ v.co for v in me.vertices]; F += [[n + i for i in q.vertices] for q in me.polygons if all(ok[i] for i in q.vertices)]; ev.to_mesh_clear()
    for o in [o for o in bpy.data.objects if o not in avant]: bpy.data.objects.remove(o)
    if garder: F = [f for f in F if all(garder(P[i]) for i in f)]
    import bmesh
    me = bpy.data.meshes.new('h'); me.from_pydata(P, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4); nt = sum(len(f.verts) - 2 for f in bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / nt); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = ev.to_mesh()
    b.ajoute([v.co.copy() for v in q.vertices], [list(f.vertices) for f in q.polygons], mat, col, None, .5, m); ev.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
