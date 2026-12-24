"""RENDUS 3D des objets → assets-src/rendus/icones/<modèle>.png (fond transparent, 384 px, même lumière partout).
blender -b --factory-startup -P tools/icones/rendu3d.py -- armes|armures|objets [filtre] [--sortie dossier]
  armes   : public/assets/equipement/armes/*.glb (mise en scène de tools/blender/armes/rendu.py)
  armures : catalogue.armures.json ; écrit aussi <modèle>.neutre.png (sans teinte) et <modèle>.masque.png (R = teinte 1, V = teinte 2)
  objets  : bijoux, potions, minerais, provisions modelés par objets.py
Ne refait que ce qui manque ou ce dont la source est plus récente."""
import bpy, sys, os, math, glob, json, fnmatch, importlib.util
import numpy as np
from mathutils import Matrix, Vector
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..')); EQ = os.path.join(RACINE, 'public', 'assets', 'equipement'); SORTIE = os.path.join(RACINE, 'assets-src', 'rendus', 'icones'); TAILLE = 384
def module(nom, f): s = importlib.util.spec_from_file_location(nom, f); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
R3 = module('rendu_armes', os.path.join(RACINE, 'tools', 'blender', 'armes', 'rendu.py'))
vieux = lambda src, dst: not os.path.exists(dst) or os.path.getmtime(dst) < max(os.path.getmtime(s) for s in src)
lin = lambda c: [(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)]

def cadre(sc, cam, obs, vue, marge=1.07):
    """tourne les objets selon vue (lacet, plongée, roulis en degrés) et cadre la caméra dessus"""
    lac, plo, rou = (math.radians(x) for x in vue); R = Matrix.Rotation(rou, 4, 'Y') @ Matrix.Rotation(plo, 4, 'X') @ Matrix.Rotation(lac, 4, 'Z'); P = []
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in obs:
        if o.type not in ('MESH', 'CURVE'): continue
        e = o.evaluated_get(dg); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', a); M = np.array(o.matrix_world); P.append(a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); e.to_mesh_clear()
    Q = np.vstack(P) @ np.array(R)[:3, :3].T; lo, hi = Q.min(0), Q.max(0); r = bpy.data.objects.new('r', None); sc.collection.objects.link(r)
    for o in obs:
        if o.parent is None: o.parent = r
    r.matrix_world = Matrix.Translation(-Vector((lo + hi) / 2)) @ R; cam.data.ortho_scale = max(hi[0] - lo[0], hi[2] - lo[2]) * marge; return r
def tire(sc, f): sc.render.filepath = f; bpy.ops.render.render(write_still=True)

# ───────────── armures : lacet, plongée, roulis, un seul côté
VUES = {'tete': (32, 8, 0, 0), 'torse': (26, 6, 0, 0), 'epaules': (38, 24, 0, 1), 'mains': (0, 62, -58, 1), 'poignets': (0, 52, -58, 1), 'ceinture': (24, 24, 0, 0), 'jambes': (24, 6, 0, 0), 'pieds': (42, 22, 0, 0), 'cape': (180 - 28, 4, 0, 0)}
def matiere(P, d, masque):
    m = bpy.data.materials.new('a'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new; out = N('ShaderNodeOutputMaterial')
    def img(n, srgb):
        i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(RACINE, 'public', 'assets', P + '.' + n + '.webp'), check_existing=True); i.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; i.image.alpha_mode = 'CHANNEL_PACKED'; return i
    def ma(op, a, b=None, c=None):
        x = N('ShaderNodeMath'); x.operation = op
        for k, v in enumerate((a, b, c)):
            if v is None: continue
            if hasattr(v, 'links'): L(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x.outputs[0]
    c = img('couleur', True); t = ma('DIVIDE', ma('SUBTRACT', c.outputs['Alpha'], .35), .65)
    def pas(x): r = N('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = .12; r.inputs[2].default_value = .88; L(x, r.inputs[0]); return r.outputs[0]
    c1, c2 = pas(ma('SUBTRACT', ma('MULTIPLY', t, 2), 1)), pas(ma('SUBTRACT', 1, ma('MULTIPLY', t, 2)))
    if masque:
        k = N('ShaderNodeCombineColor'); L(c1, k.inputs[0]); L(c2, k.inputs[1]); e = N('ShaderNodeEmission'); L(k.outputs[0], e.inputs[0]); L(e.outputs[0], out.inputs[0]); return m
    col = c.outputs['Color']
    for f, teinte in ((c1, d[0]), (c2, d[1])):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.clamp_result = False; L(f, x.inputs[0]); L(col, x.inputs[6]); x.inputs[7].default_value = [v * 1.6 for v in lin(teinte)] + [1] if teinte else (1, 1, 1, 1); col = x.outputs[2]
    r = img('relief', False); s = N('ShaderNodeSeparateColor'); L(r.outputs[0], s.inputs[0]); q = img('matiere', False); sm = N('ShaderNodeSeparateColor'); L(q.outputs[0], sm.inputs[0])
    nm = N('ShaderNodeNormalMap'); k = N('ShaderNodeCombineColor'); L(s.outputs[0], k.inputs[0]); L(s.outputs[1], k.inputs[1])
    nx, ny = ma('MULTIPLY_ADD', s.outputs[0], 2, -1), ma('MULTIPLY_ADD', s.outputs[1], 2, -1); nz = ma('SQRT', ma('MAXIMUM', ma('SUBTRACT', 1, ma('ADD', ma('MULTIPLY', nx, nx), ma('MULTIPLY', ny, ny))), 0)); L(ma('MULTIPLY_ADD', nz, .5, .5), k.inputs[2]); L(k.outputs[0], nm.inputs[1])
    b = N('ShaderNodeBsdfPrincipled'); L(col, b.inputs['Base Color']); L(sm.outputs[0], b.inputs['Metallic']); L(ma('MAXIMUM', s.outputs[2], .12), b.inputs['Roughness']); L(nm.outputs[0], b.inputs['Normal'])
    if d[2]: b.inputs['Emission Color'].default_value = lin(d[2]) + [1]; L(ma('MULTIPLY', ma('MULTIPLY', sm.outputs[2], sm.outputs[2]), 4), b.inputs['Emission Strength'])
    L(b.outputs[0], out.inputs[0]); m.use_backface_culling = False; return m
def armures(filtre):
    cat = json.load(open(os.path.join(EQ, 'catalogue.armures.json'), encoding='utf8')); n = 0; sc = None
    for cle, k in cat.items():
        f = os.path.join(RACINE, 'public', 'assets', (k['files'].get('m') or k['files'].get('f')) if isinstance(k['files'], dict) else k['files']); D = os.path.join(SORTIE, cle)
        if not fnmatch.fnmatch(cle, filtre) or not os.path.exists(f): continue
        src = [f] + [os.path.join(RACINE, 'public', 'assets', k['planche'] + s) for s in ('.couleur.webp', '.relief.webp', '.matiere.webp')]
        if not vieux(src, D + '.masque.png'): continue
        sc, cam = R3.scene(TAILLE); avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); neufs = [o for o in bpy.data.objects if o not in avant]; dg = bpy.context.evaluated_depsgraph_get(); v = VUES[k['slot']]; obs = []
        for o in neufs:
            if o.type != 'MESH' or o.name.startswith('Icosphere') or '~' in o.name or '~' in o.data.name: continue
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
            if v[3]:
                import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[x for x in bm.verts if x.co.x < 0], context='VERTS'); bm.to_mesh(me); bm.free()
            q = bpy.data.objects.new(cle, me); sc.collection.objects.link(q); obs.append(q)
        for o in neufs: bpy.data.objects.remove(o)
        cadre(sc, cam, obs, v[:3])
        for suf, d, masque in (('', (*k['teintes'], k.get('lueur')), False), ('.neutre', (None, None, k.get('lueur')), False), ('.masque', None, True)):
            m = matiere(k['planche'], d, masque)
            for o in obs: o.data.materials.clear(); o.data.materials.append(m)
            if masque: sc.view_settings.view_transform = 'Raw'; sc.eevee.taa_render_samples = 16
            tire(sc, D + suf + '.png')
        n += 1
    print('ARMURES', n)

def armes(filtre):
    src = lambda f: [f] + glob.glob(os.path.join(EQ, 'armes', os.path.basename(f).split('_')[0] + '_*.webp'))      # les textures sont des fichiers à part, communs au type d'arme
    F = [f for f in sorted(glob.glob(os.path.join(EQ, 'armes', '*.glb'))) if fnmatch.fnmatch(os.path.basename(f)[:-4], filtre) and vieux(src(f), os.path.join(SORTIE, os.path.basename(f)[:-4] + '.png'))]
    if F:
        sc, cam = R3.scene(TAILLE)
        for f in F: ty = os.path.basename(f).split('_')[0]; vue = {'bouclier': 'bouclier', 'livre': 'livre'}.get(ty, 'arme'); R3.rend(sc, cam, f, SORTIE, vue, R3.CADRE.get(ty, 1) if vue == 'arme' else 1)
    print('ARMES', len(F))

def objets(filtre):
    O = module('objets', os.path.join(ICI, 'objets.py')); n = 0
    for nom, (fab, vue) in O.OBJETS.items():
        f = os.path.join(SORTIE, nom + '.png')
        if fnmatch.fnmatch(nom, filtre) and vieux([os.path.join(ICI, 'objets.py')], f):
            sc, cam = R3.scene(TAILLE); O.regle(sc); fab(); cadre(sc, cam, [o for o in sc.objects if o.type in ('MESH', 'CURVE')], vue, 1.06); tire(sc, f); n += 1
    print('OBJETS', n)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    if '--sortie' in a: i = a.index('--sortie'); SORTIE = os.path.abspath(a[i + 1]); del a[i:i + 2]
    os.makedirs(SORTIE, exist_ok=True); {'armes': armes, 'armures': armures, 'objets': objets}[a[0]](a[1] if len(a) > 1 else '*')
