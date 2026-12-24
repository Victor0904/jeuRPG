# Outils communs du module HÉROS : chemins, import, rendu de contrôle, export.
# Dans Blender : Z en haut, le personnage regarde -Y, sa droite est en -X. L'export glTF remet Y en haut, +Z devant.
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Quaternion

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
SRC = os.path.join(RACINE, 'assets-src')
PUB = os.path.join(RACINE, 'public', 'assets')
CAP = os.path.join(RACINE, 'captures', 'heros')
TMP = os.environ.get('HEROS_TMP', os.path.join(CAP, 'tmp'))
for d in (CAP, TMP): os.makedirs(d, exist_ok=True)
SUPER = {'f': SRC + '/corps/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf', 'm': SRC + '/corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'}
RACE = {r + s: SRC + f'/races/Exports/GLB (Godot-Unreal)/{n}_{g}.glb' for r, n in (('elfe_', 'Elf'), ('orque_', 'Orc')) for s, g in (('f', 'Female'), ('m', 'Male'))}
TENUES = SRC + '/tenues/Exports/glTF (Godot-Unreal)/Modular Parts/'
CHEVEUX = SRC + '/corps/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/'

def args():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def importe(f):
    """importe un glTF ; renvoie (maillages, armature)"""
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f, merge_vertices=False)
    neufs = [o for o in bpy.data.objects if o not in avant]
    for o in list(neufs):
        if o.type == 'MESH' and (o.name.startswith('Icosphere') or not o.data.polygons or not o.vertex_groups):
            neufs.remove(o); bpy.data.objects.remove(o)
    return [o for o in neufs if o.type == 'MESH'], next(o for o in neufs if o.type == 'ARMATURE')

def pos(o, monde=True):
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3).astype(np.float64)
    if monde:
        m = np.array(o.matrix_world); a = a @ m[:3, :3].T + m[:3, 3]
    return a

def met_pos(o, p):
    m = np.array(o.matrix_world.inverted()); p = p @ m[:3, :3].T + m[:3, 3]
    o.data.vertices.foreach_set('co', p.astype(np.float32).ravel()); o.data.update()

def poids(o, noms):
    """matrice sommets × os"""
    w = np.zeros((len(o.data.vertices), len(noms))); idx = {n: i for i, n in enumerate(noms)}
    g = {vg.index: idx.get(vg.name, -1) for vg in o.vertex_groups}
    for v in o.data.vertices:
        for e in v.groups:
            k = g.get(e.group, -1)
            if k >= 0: w[v.index, k] = e.weight
    return w

def studio(chemin, objs, vues=((0, 0),), taille=(500, 700), cadre=None, fond=(0.16, 0.17, 0.19), soleil=3.2):
    """rend les objets sous plusieurs angles (azimut, hauteur en degrés ; 0 = de face), côte à côte. cadre=(cx,cy,cz,h)"""
    sc = bpy.context.scene
    try: sc.render.engine = 'BLENDER_EEVEE'
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE'): o.hide_render = o not in objs
    bpy.context.view_layer.update()
    if cadre is None:
        P = np.concatenate([pos(o) for o in objs]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; h = max(hi[2] - lo[2], (hi[0] - lo[0]) * taille[1] / taille[0]) * 1.08
    else: c, h = np.array(cadre[:3]), cadre[3]
    if 'cam' not in bpy.data.objects:
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'
        for n, r, e, col in (('cle', (52, 0, 35), soleil, (1, .93, .82)), ('contre', (62, 0, 215), 2.6, (.75, .85, 1)), ('appoint', (70, 0, -70), .9, (.8, .88, 1))):
            l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = col; l.angle = .1; lo_ = bpy.data.objects.new(n, l); lo_.rotation_euler = [math.radians(x) for x in r]; sc.collection.objects.link(lo_)
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
        bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (*fond, 1); bg.inputs[1].default_value = 1.6
        sc.view_settings.view_transform = 'AgX' if 0 else 'Standard'; sc.eevee.taa_render_samples = 16
    cam = bpy.data.objects['cam']; sc.camera = cam
    cam.data.sensor_fit = 'VERTICAL'; cam.data.ortho_scale = h
    sc.render.resolution_x, sc.render.resolution_y = taille; sc.render.image_settings.file_format = 'PNG'
    ims = []
    for i, (az, el) in enumerate(vues):
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector(c) + d * 8; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        f = os.path.join(TMP, f'_v{i}.png'); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f, check_existing=False); a_ = np.empty(taille[0] * taille[1] * 4, np.float32); im.pixels.foreach_get(a_); ims.append(a_.reshape(taille[1], taille[0], 4)); bpy.data.images.remove(im); os.remove(f)
    ecrit_png(chemin, np.concatenate(ims, 1))
    print('rendu', chemin)

def ecrit_png(chemin, a, fmt='PNG', qualite=90):
    """a : hauteur × largeur × 3 ou 4, 0..1, déjà en espace d'affichage, ligne 0 en bas"""
    h, l = a.shape[:2]
    if a.shape[2] == 3: a = np.dstack([a, np.ones((h, l), a.dtype)])
    im = bpy.data.images.new('tmp', l, h, alpha=True); im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel())
    im.filepath_raw = chemin; im.file_format = fmt; im.save(quality=qualite) if fmt != 'PNG' else im.save(); bpy.data.images.remove(im)

def lit_image(chemin, taille=None):
    im = bpy.data.images.load(chemin, check_existing=False)
    if taille: im.scale(taille, taille)
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4); bpy.data.images.remove(im); return a
