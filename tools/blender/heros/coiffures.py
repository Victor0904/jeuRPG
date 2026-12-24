# Coiffures, barbes et sourcils, ajustés aux six têtes. Une seule planche 1024 neutre (la couleur vient du jeu).
#   coiffures_<race>_<sexe>.glb : maillages c1…c8 (cheveux), b1, b2 (barbes), sourcils
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0])
from commun import *
from raster import *
from mathutils.bvhtree import BVHTree
OUT = os.path.join(TMP, 'corps'); os.makedirs(OUT, exist_ok=True)
vide()
B = CHEVEUX
S1, S2 = SRC + '/corps/Hairstyles/Textures/T_Hair_1_BaseColor.png', SRC + '/corps/Hairstyles/Textures/T_Hair_2_BaseColor.png'
N1, N2 = SRC + '/corps/Hairstyles/Textures/Normals Unity - Godot/T_Hair_1_Normal.png', SRC + '/corps/Hairstyles/Textures/Normals Unity - Godot/T_Hair_2_Normal.png'
SF, NF = SRC + '/races/Textures/T_FantasyHair_BaseColor_1.png', SRC + '/races/Textures/T_FantasyHair_Normal.png'

def tete_de(cle):
    """(objet corps, position de l'os Head) d'une source"""
    ms, a = importe({'super_f': SUPER['f'], 'super_m': SUPER['m'], **RACE}[cle])
    c = max(ms, key=lambda o: len(o.data.vertices)); return c, np.array(a.matrix_world @ a.data.bones['Head'].head_local), ms, a

TETES = {k: tete_de(k) for k in ('super_f', 'super_m', *RACE)}

def crane(cle):
    """dimensions du crâne au-dessus des yeux, relatives à l'os Head : demi-largeur, arrière, avant, sommet"""
    c, H, _, _ = TETES[cle]; p = pos(c) - H; m = (p[:, 2] > .10) & (np.abs(p[:, 0]) < .3); q = p[m]
    haut = q[q[:, 2] > .125]; return np.array([np.abs(haut[np.abs(haut[:, 0]) < .1][:, 0]).max(), haut[:, 1].max(), haut[:, 1].min(), q[:, 2].max()])

def arbre(cle):
    c, H, _, _ = TETES[cle]; p = pos(c) - H; f = [tuple(q.vertices) for q in c.data.polygons if p[list(q.vertices)][:, 2].min() > -.16 and np.abs(p[list(q.vertices)][:, 0]).max() < .3]
    return BVHTree.FromPolygons([Vector(v) for v in p], f)
DIM = {k: crane(k) for k in TETES}; ARB = {k: arbre(k) for k in TETES}
print({k: np.round(v, 3) for k, v in DIM.items()})

def signe(b, q):
    c, n, _, d = b.find_nearest(Vector(q)); return (np.array(q) - np.array(c)) @ np.array(n), np.array(n)

def propre(o, H):
    me = o.data
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    if me.shape_keys: o.shape_key_clear()
    a = me.attributes.get('custom_normal')
    if a: me.attributes.remove(a)
    for m in list(o.modifiers): o.modifiers.remove(m)
    p = pos(o) - H; o.parent = None; o.matrix_world = Matrix(); met_pos(o, p)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth()
    return o

def morceaux(o):
    """sépare en morceaux connexes : [(indices de sommets, bas, haut)]"""
    me = o.data; par = list(range(len(me.vertices)))
    def r(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in me.edges: par[r(e.vertices[0])] = r(e.vertices[1])
    g = np.array([r(i) for i in range(len(par))]); P = pos(o); return [(np.nonzero(g == u)[0], P[g == u].min(0), P[g == u].max(0)) for u in np.unique(g)]

def tri(o, cond, nom):
    """copie de o réduite aux morceaux retenus"""
    ok = np.zeros(len(o.data.vertices), bool)
    for v, lo, hi in morceaux(o):
        if cond(lo, hi): ok[v] = True
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.name = nom
    bm = bmesh.new(); bm.from_mesh(c.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not ok[v.index]], context='VERTS'); bm.to_mesh(c.data); bm.free(); return c

P = {}                                                   # nom → (objet, source tête, couleur, normale)
def kit(f, src, nom, c, n):
    ms, a = importe(B + f + '.gltf'); o = propre(ms[0], np.array(a.matrix_world @ a.data.bones['Head'].head_local)); P[nom] = (o, src, c, n)
kit('Hair_Long', 'super_f', 'c1', S2, N2); kit('Hair_Buns', 'super_f', 'c2', S2, N2); kit('Hair_SimpleParted', 'super_m', 'c3', S1, N1); kit('Hair_Buzzed', 'super_m', 'c4', S1, N1)
kit('Hair_Beard', 'super_m', 'b1', S1, N1); kit('Eyebrows_Female', 'super_f', 's_super_f', S2, N2); kit('Eyebrows_Regular', 'super_m', 's_super_m', S1, N1)
sourcil = lambda lo, hi: hi[2] < .155 and lo[2] > .07 and hi[1] < -.065
barbe = lambda lo, hi: lo[2] < -.02 and lo[1] < -.12
for i, k in enumerate(RACE):
    o = propre(next(x for x in TETES[k][2] if 'Hair' in x.name), TETES[k][1])
    P[f'c{5 + i}'] = (tri(o, lambda lo, hi: not sourcil(lo, hi) and not barbe(lo, hi), f'c{5 + i}'), k, SF, NF); P['s_' + k] = (tri(o, sourcil, 's_' + k), k, SF, NF)
    if k == 'orque_m': P['b2'] = (tri(o, barbe, 'b2'), k, SF, NF)
    bpy.data.objects.remove(o)
for n, v in P.items(): v[0].name = n; print(n, len(v[0].data.polygons), 'tri')

# ── planche commune
import importlib.util
sp = importlib.util.spec_from_file_location('corps', ICI + '/corps.py'); src = open(ICI + '/corps.py', encoding='utf8').read().split('def fait(')[0]
exec(compile(src.split("OUT =")[1].split('\n', 1)[1], 'corps', 'exec'))
gros = [(v[0], .55 if n.startswith('s_') else 1.) for n, v in P.items()]
neuf = range_uv(gros, 0, 1, .005)
H = W = 1024; coul = np.zeros((H, W, 3), np.float32); rel = np.zeros((H, W, 3), np.float32); plein = np.zeros((H, W), bool); cache = {}
for n, (o, _, c, nn) in P.items():
    for f in (c, nn):
        if f not in cache: cache[f] = lit_image(f)[..., :3]
    m = transfere(o, neuf[o.name], (cache[c], cache[nn]), W, H, plein, (coul, rel))
    px = lin(coul[m]); lum = px @ np.array([.35, .5, .15], np.float32); med = np.median(lum)
    # luminance étalée : mèches lisibles, reflets francs
    r = np.clip(lum / med, .15, 2.2) ** (1.5 if c == SF else 1.15); coul[m] = srgb(np.clip(r / 1.6, 0, 1))[:, None]
    rel[m, 2] = np.clip(.62 - .16 * (r - 1), .4, .8)
    o.data.uv_layers[0].data.foreach_set('uv', neuf[o.name].astype(np.float32).ravel())
mat = np.zeros((H, W, 3), np.float32); mat[..., 1] = 1
for nom, im in (('couleur', coul), ('relief', rel), ('matiere', mat)): ecrit_png(f'{OUT}/coiffures.{nom}.png', dilate(im, plein, 10))

# ── ajustement à chaque tête
def ajuste(o, src, dst, colle=.0025, creux=.004):
    a, b = DIM[src], DIM[dst]; p = pos(o).copy(); q = p.copy()
    if src != dst:
        q[:, 0] *= b[0] / a[0]; q[:, 1] = np.where(p[:, 1] > 0, p[:, 1] * b[1] / a[1], p[:, 1] * b[2] / a[2]); q[:, 2] = np.where(p[:, 2] > 0, p[:, 2] * b[3] / a[3], p[:, 2])
        dep = np.zeros_like(q)
        for i in range(len(q)):
            d0, _ = signe(ARB[src], p[i])
            if d0 > .03: continue
            d1, n = signe(ARB[dst], q[i]); vise = max(min(d0, .012), -creux)
            if d1 < vise: dep[i] = n * (vise - d1)
        q += dep
    return q
CIBLE = {'humain_f': 'super_f', 'humain_m': 'super_m', **{k: k for k in RACE}}
Hstd = {s: TETES['elfe_' + s][1] for s in 'fm'}
for cle, dst in CIBLE.items():
    arm = TETES['elfe_' + cle[-1]][3]; J = {n: np.array(arm.matrix_world @ arm.data.bones[n].head_local) for n in ('neck_01', 'spine_03')}; H0 = Hstd[cle[-1]]; ex = []
    for n, (o, s, _, _) in P.items():
        if n.startswith('s_') and n != 's_' + dst: continue
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); q = ajuste(o, s, dst) + H0; met_pos(c, q); c.vertex_groups.clear(); c.data.shade_smooth()
        # les longues mèches suivent peu à peu le haut du dos au lieu de tourner avec la tête
        t = np.clip((H0[2] + .03 - q[:, 2]) / .20, 0, 1) * (0 if n[0] in 'bs' else .75); t = t * t * (3 - 2 * t) * (q[:, 1] > H0[1] - .07)
        gh, gs = c.vertex_groups.new(name='Head'), c.vertex_groups.new(name='spine_03')
        for i in range(len(q)):
            gh.add([i], 1 - t[i], 'REPLACE')
            if t[i] > .01: gs.add([i], t[i], 'REPLACE')
        c['n'] = 'sourcils' if n.startswith('s_') else n; c.parent = arm; c.modifiers.new('a', 'ARMATURE').object = arm; c.data.materials.clear(); ex.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        if o.name in ('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'b1', 'b2', 'sourcils'): o.name = '_' + o.name
    for c in ex: c.name = c['n']; c.data.name = c['n']; del c['n']; c.select_set(True)
    arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/coiffures_{cle}.glb', export_format='GLB', use_selection=True, export_animations=False, export_morph=False, export_materials='NONE', export_yup=True)
    # contrôle : les dix coiffures côte à côte sur la vraie tête
    ms, a3 = importe(f'{OUT}/corps_{cle}.glb') if os.path.exists(f'{OUT}/corps_{cle}.glb') else ([], None)
    ms = [o for o in ms if o.name.split('.')[0] in ('tete', 'oreilles', 'cou', 'yeux')]; vus = []; ma = bpy.data.materials.new('p'); ma.diffuse_color = (.8, .6, .5, 1)
    mh = bpy.data.materials.new('h'); mh.use_nodes = True; nt = mh.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{OUT}/coiffures.couleur.png'); nt.links.new(im.outputs[0], bs.inputs[0]); bs.inputs['Roughness'].default_value = .6
    ch = [c for c in ex if c.name[0] in 'cb']; br = next(c for c in ex if c.name == 'sourcils')
    for i, c in enumerate(ch):
        for o in [c, br, *ms]:
            v = bpy.data.objects.new('vue', o.data.copy()); bpy.context.collection.objects.link(v); v.location.x = i * .42; v.data.materials.clear(); v.data.materials.append(mh if o in (c, br) else ma); vus.append(v)
    x = .42 * (len(ch) - 1) / 2
    studio(f'{CAP}/coif_{cle}_0.png', vus, ((0, 0),), (1900, 215), (x, 0, H0[2] + .06, .475)); studio(f'{CAP}/coif_{cle}_1.png', vus, ((0, 0),), (1900, 215), (x, 0, H0[2] + .06, .475)) if 0 else None
    for v in vus: v.rotation_euler.z = math.radians(-125)
    studio(f'{CAP}/coif_{cle}_1.png', vus, ((0, 0),), (1900, 215), (x, 0, H0[2] + .06, .475))
    for o in vus + ex + ms:
        me = o.data; bpy.data.objects.remove(o)
        if me.users == 0: bpy.data.meshes.remove(me)
    if a3: bpy.data.objects.remove(a3)
    print('FAIT', cle)
