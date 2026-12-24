# blender -b --factory-startup -P planche.py -- sortie.png colonnes fichier1.glb fichier2.glb ...
# Planche-contact : chaque modèle est mis à la même hauteur dans une case.
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
out, cols, files = a[0], int(a[1]), a[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
rows = math.ceil(len(files) / cols)
for i, f in enumerate(files):
    before = set(bpy.data.objects)
    if f.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f)
    else: bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.name.startswith('Icosphere'): new.remove(o); bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in new:
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        pts += [o.matrix_world @ v.co for v in list(m.vertices)[::max(1, len(m.vertices)//400)]]
        e.to_mesh_clear()
    if not pts: continue
    lo = Vector([min(p[k] for p in pts) for k in range(3)]); hi = Vector([max(p[k] for p in pts) for k in range(3)])
    s = 1.7 / max(hi - lo)
    root = bpy.data.objects.new('r%d' % i, None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.rotation_euler = (0, 0, math.radians(-25))
    root.scale = (s, s, s)
    bpy.context.view_layer.update()
    c = root.matrix_world.to_3x3() @ ((lo + hi) / 2)
    root.location = Vector(((i % cols) * 2, 0, -(i // cols) * 2)) - c
    t = bpy.data.curves.new('t', 'FONT'); t.body = os.path.basename(f).rsplit('.', 1)[0][:22]; t.size = 0.16; t.align_x = 'CENTER'
    to = bpy.data.objects.new('t', t); to.location = ((i % cols) * 2, -1.5, -(i // cols) * 2 - 0.97); to.rotation_euler = (math.pi/2, 0, 0)
    sc.collection.objects.link(to)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(cols, rows) * 2
co = bpy.data.objects.new('c', cam); co.location = (cols - 1, -30, -(rows - 1)); co.rotation_euler = (math.pi/2, 0, 0)
sc.collection.objects.link(co); sc.camera = co
for r, e in (((50, 0, 30), 3.0), ((60, 0, -60), 1.2)):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = e; lo_ = bpy.data.objects.new('s', l); lo_.rotation_euler = [math.radians(x) for x in r]; sc.collection.objects.link(lo_)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.25, 0.27, 0.3, 1)
try: sc.render.engine = 'BLENDER_EEVEE'
except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
sc.render.resolution_x = cols * 220; sc.render.resolution_y = rows * 220
sc.view_settings.view_transform = 'Standard'
sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
