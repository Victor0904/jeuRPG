# Corps jouables : humain, elfe, orque × femme, homme. Un seul format : squelette de 65 os aux proportions « standard » (celles des tenues),
# maillages par zone (tete, oreilles, cou, torse, bassin, bras, avant_bras, mains, jambes, mollets, pieds, yeux, sourcils), une planche 2048×1024 :
# moitié gauche = tête et yeux, moitié droite = corps.
#   corps_<race>_<sexe>.glb, corps_<race>_<sexe>.couleur|relief|matiere.png (convertis en WebP par textures.mjs)
# L'humain = corps standard + tête des « Universal Base Characters » greffée au cou.
import sys; sys.path.insert(0, __file__.replace('\\', '/').rsplit('/', 1)[0])
from commun import *
from raster import *
from mathutils.bvhtree import BVHTree
OUT = os.path.join(TMP, 'corps'); os.makedirs(OUT, exist_ok=True)
T = {
 'humain_f': SRC + '/corps/Base Characters/Textures/T_Superhero_Female_Light_BaseColor.png', 'humain_m': SRC + '/corps/Base Characters/Textures/T_Superhero_Male_Ligh.png',
 'elfe_f': SRC + '/races/Textures/T_Elf_Female_BaseColor_1.png', 'elfe_m': SRC + '/races/Textures/T_Elf_Male_BaseColor_1.png',
 'orque_f': SRC + '/races/Textures/T_Orc_Female_BaseColor_1.png', 'orque_m': SRC + '/races/Textures/T_Orc_Male_BaseColor_1.png'}
N = {
 'humain_f': SRC + '/corps/Base Characters/Textures/Normals Unity - Godot/T_Superhero_Female_Normal.png', 'humain_m': SRC + '/corps/Base Characters/Textures/Normals Unity - Godot/T_Superhero_Male_Normal.png',
 'elfe_f': SRC + '/races/Textures/T_Elf_Female_Normal.png', 'elfe_m': SRC + '/races/Textures/T_Elf_Male_Normal.png',
 'orque_f': SRC + '/races/Textures/T_Orc_Female_Normal.png', 'orque_m': SRC + '/races/Textures/T_Orc_Male_Normal.png'}
OEIL = SRC + '/races/Textures/T_Eye_Brown.png'

def os_pos(arm, nom): return np.array(arm.matrix_world @ arm.data.bones[nom].head_local)

def garde_faces(o, garde):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not garde[f.index]], context='FACES'); bm.to_mesh(o.data); bm.free()

def normales(o):
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)

def fige_normales(o):
    """mémorise les normales lisses avant découpe"""
    a = o.data.attributes.new('nrm', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', normales(o).ravel())

def rend_normales(o):
    a = o.data.attributes['nrm']; v = np.empty(len(o.data.vertices) * 3, np.float32); a.data.foreach_get('vector', v)
    o.data.attributes.remove(a); o.data.shade_smooth(); o.data.normals_split_custom_set_from_vertices(v.reshape(-1, 3))

def bvh(o):
    p = pos(o); return BVHTree.FromPolygons([Vector(v) for v in p], [tuple(f.vertices) for f in o.data.polygons])

def greffe(sexe, corps, arm):
    """tête humaine posée sur le corps standard ; renvoie (tête, yeux, sourcils)"""
    ms, a2 = importe(SUPER[sexe])
    tete = max(ms, key=lambda o: len(o.data.vertices)); reste = [o for o in ms if o is not tete]
    yeux = next(o for o in reste if 'Eye' in o.data.materials[0].name); sourcils = next(o for o in reste if o is not yeux)
    H, h = os_pos(arm, 'Head'), os_pos(a2, 'Head'); d = H - h
    coupe = os_pos(arm, 'neck_01')[2] + (0.02 if sexe == 'm' else 0.012)
    for o in (yeux, sourcils): met_pos(o, pos(o) + d)
    p = pos(tete) + d; met_pos(tete, p)
    F = np.array([p[list(f.vertices)].mean(0) for f in tete.data.polygons])
    garde_faces(tete, (F[:, 2] > coupe - .02) & (np.abs(F[:, 0]) < .17))
    # le cou épouse le corps standard : 1 à la coupe, 0 sous la mâchoire
    b = bvh(corps); p = pos(tete); haut = H[2] + (.0 if sexe == 'm' else -.005)
    dev = p[:, 1] - H[1]                                # devant = négatif
    lim = haut + np.clip(dev, -.12, .1) * .45            # la nuque raccorde plus haut que la gorge
    k = np.clip((lim - p[:, 2]) / np.maximum(lim - coupe - .005, .01), 0, 1); k = k * k * (3 - 2 * k)
    q = p.copy()
    for i in np.nonzero(k > 0)[0]:
        c = Vector(p[i]); hit = b.find_nearest(c)
        if hit[0]: q[i] = p[i] * (1 - k[i]) + np.array(hit[0]) * k[i]
    # raccord : chaque surface passe 1,5 mm sous l'autre au-delà de la ligne de coupe, sans scintillement
    nb = normales(corps); cb = pos(corps)
    for i in np.nonzero(k > 0)[0]:
        if q[i, 2] < coupe:
            _, n, _, _ = b.find_nearest(Vector(q[i])); q[i] -= np.array(n) * .0018
    met_pos(tete, q)
    bpy.data.objects.remove(a2)
    haut_ = (cb[:, 2] > coupe) & (np.abs(cb[:, 0]) < .14); cb[haut_] -= nb[haut_] * .0018; met_pos(corps, cb)
    F = np.array([cb[list(f.vertices)].mean(0) for f in corps.data.polygons])
    garde_faces(corps, (F[:, 2] < coupe + .006) | (np.abs(F[:, 0]) > .3))
    return tete, yeux, sourcils, coupe

def zones(o, arm, race, sexe):
    """zone de chaque face, par poids et par cote"""
    noms = [b.name for b in arm.data.bones]; w = poids(o, noms); p = pos(o); J = {n: os_pos(arm, n) for n in noms}
    dom = lambda *prefixes: sum(w[:, i] for i, n in enumerate(noms) if n.startswith(prefixes))
    main = dom('hand', 'index', 'middle', 'pinky', 'ring', 'thumb'); jambe = dom('thigh', 'calf'); pied = dom('foot', 'ball')
    ax = np.abs(p[:, 0]); z = p[:, 2]
    res = []
    for f in o.data.polygons:
        v = list(f.vertices); x, h = ax[v].mean(), z[v].mean(); y = p[v, 1].mean()
        if h > J['neck_01'][2] + .035 and x < .3 and x < J['upperarm_l'][0] + .06:
            oreille = race != 'humain' and x > (.088 if sexe == 'm' else .078) and h > J['Head'][2] + .04
            res.append('oreilles' if oreille else 'tete')
        elif h > J['neck_01'][2] - .075 and x < (.118 if sexe == 'm' else .098) and main[v].mean() < .1: res.append('cou')          # descend sous l'encolure des tuniques
        elif x > J['hand_l'][0] - .012 and h > 1.1: res.append('mains')
        elif x > J['lowerarm_l'][0] and h > 1.1: res.append('avant_bras')
        elif x > J['upperarm_l'][0] + .015 and h > 1.1: res.append('bras')
        elif h < J['foot_l'][2] + .035: res.append('pieds')
        elif h < J['calf_l'][2] - .02: res.append('mollets')
        elif h < J['thigh_l'][2] - .1: res.append('jambes')
        elif h < J['pelvis'][2] + .05: res.append('bassin')
        else: res.append('torse')
    return res

def iles(o):
    """indice d'îlot UV par face"""
    me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    par = list(range(len(me.polygons)))
    def r(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    vu = {}
    for f in me.polygons:
        for l in f.loop_indices:
            k = (me.loops[l].vertex_index, round(float(uv[l, 0]), 5), round(float(uv[l, 1]), 5))
            if k in vu: par[r(f.index)] = r(vu[k])
            else: vu[k] = f.index
    return np.array([r(i) for i in range(len(par))]), uv

def prepare(o):
    """triangule, garde une seule couche UV, sans attributs de couleur ni morph"""
    me = o.data
    if me.shape_keys: o.shape_key_clear()
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for m in list(o.modifiers): o.modifiers.remove(m)
    a = me.attributes.get('custom_normal')
    if a: me.attributes.remove(a)
    me.shade_smooth()

def range_uv(groupes, x0, x1, marge=.006):
    """paquets de (objet, faces par îlot, échelle) rangés par étagères dans [x0,x1]×[0,1] (unités : largeur 2). Renvoie new uv par objet."""
    B = []
    for o, ech in groupes:
        il, uv = iles(o); me = o.data; ls = np.array([list(f.loop_indices) for f in me.polygons])
        for i in np.unique(il):
            L = ls[il == i].ravel(); lo, hi = uv[L].min(0), uv[L].max(0); B.append([o, L, uv, lo, (hi - lo) * ech])
    B.sort(key=lambda b: -b[4][1])
    def essai(s):
        x, y, h, out = x0 + marge, marge, 0, []
        for b in B:
            w, t = b[4] * s
            if x + w + marge > x1: x, y, h = x0 + marge, y + h + marge, 0
            if x + w + marge > x1 or y + t + marge > 1: return None
            out.append((x, y)); x += w + marge; h = max(h, t)
        return out
    a, b = .05, 4.
    for _ in range(24):
        m = (a + b) / 2
        if essai(m): a = m
        else: b = m
    P = essai(a); res = {}
    for (o, L, uv, lo, t), (x, y) in zip(B, P):
        n = res.setdefault(o.name, np.zeros_like(uv)); s = t[0] * a / max(1e-9, (uv[L].max(0) - lo)[0])
        n[L] = (uv[L] - lo) * s + (x, y)
    print('  échelle', round(a, 3), 'îlots', len(B)); return res

def transfere(o, neuf, texs, W, H, plein, cibles):
    """recopie les textures sources vers la nouvelle planche (unités : x de 0 à W/H)"""
    me = o.data; ls = np.array([list(f.loop_indices) for f in me.polygons]); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    idx, bar = trame(neuf * np.array([H / W, 1]), ls, H, W); m = idx >= 0
    src = interp(uv, ls, idx, bar)[m]
    for t, c in zip(texs, cibles): c[m] = echantillonne(t, src)[:, :c.shape[2]]
    plein |= m; return m

def fait(cle):
    race, sexe = cle.split('_'); vide()
    base = RACE[('elfe_' if race == 'humain' else race + '_') + sexe]
    ms, arm = importe(base)
    corps = next(o for o in ms if o.name.endswith('_Body')); yeux = next(o for o in ms if o.name.endswith('_Eyes'))
    for o in (corps, yeux): prepare(o)
    for o in ms:
        if o not in (corps, yeux): bpy.data.objects.remove(o)
    coupe = None; parts = [(corps, 'elfe_' + sexe if race == 'humain' else cle)]
    if race == 'humain':
        bpy.data.objects.remove(yeux); tete, yeux, sourcils, coupe = greffe(sexe, corps, arm)
        for o in (tete, yeux, sourcils): prepare(o)
        parts.append((tete, cle)); bpy.data.objects.remove(sourcils)       # les sourcils sont dans coiffures.glb
    # une zone = un objet
    objs = []
    for o, tx in parts:
        fige_normales(o); zs = zones(o, arm, race, sexe); 
        for z in sorted(set(zs)):
            c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); garde_faces(c, [q == z for q in zs]); c['tx'] = tx; c['zone'] = z; rend_normales(c); objs.append(c)
        bpy.data.objects.remove(o)
    yeux['zone'] = 'yeux'
    H, W = 1024, 2048
    couleur = np.zeros((H, W, 3), np.float32); relief = np.zeros((H, W, 3), np.float32); matiere = np.zeros((H, W, 3), np.float32); plein = np.zeros((H, W), bool)
    tetes = [o for o in objs if o['zone'] in ('tete', 'oreilles')]; autres = [o for o in objs if o not in tetes]
    n1 = range_uv([(o, 1.) for o in tetes], 0, .86); n2 = range_uv([(o, 1.25 if o['zone'] in ('mains', 'cou') else 1.) for o in autres], 1, 2)
    peau = np.zeros((H, W), np.float32)
    for o in objs:
        neuf = (n1 if o in tetes else n2)[o.name]; c, n = lit_image(T[o['tx']])[..., :3], lit_image(N[o['tx']])[..., :3]
        m = transfere(o, neuf, (c, n), W, H, plein, (couleur, relief)); peau[m] = 1
        o['cles'] = 0; o.data.uv_layers[0].data.foreach_set('uv', (neuf * np.array([.5, 1])).astype(np.float32).ravel())
        o['m'] = o['tx']
    # peau neutre : chaque source est divisée par sa teinte de peau, la couleur vient du jeu
    src_de = np.zeros((H, W), np.int32); cote = np.zeros((H, W), np.float32); l = sorted({o['tx'] for o in objs})
    for o in objs:
        me = o.data; ls = np.array([list(f.loop_indices) for f in me.polygons]); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv)
        idx, bar = trame(uv.reshape(-1, 2), ls, H, W); src_de[idx >= 0] = l.index(o['tx']) + 1
        if o['zone'] in ('tete', 'cou', 'torse'):
            P = pos(o)[[me.loops[i].vertex_index for i in range(len(me.loops))]]; cote[idx >= 0] = interp(P, ls, idx, bar)[idx >= 0, 2]
    neutre = np.zeros_like(couleur)
    for i, tx in enumerate(l):
        m = src_de == i + 1; px = lin(couleur[m]); med = np.median(px, 0); print('  peau', tx, np.round(srgb(med), 3))
        k = .10 if 'orque' in tx else .02
        r = np.clip((px + k) / (med + k), 0, 1.6)
        lum = r @ np.array([.3, .5, .2], np.float32); r = np.clip(lum[:, None], 0, None) ** 1.25 + (r - lum[:, None]) * (.55 if 'orque' in tx else 1.35)
        # sous-vêtements et os : ne prennent pas la teinte de peau
        s = srgb(px); mx, mn = s.max(1), s.min(1); sat = (mx - mn) / np.maximum(mx, 1e-3)
        if 'humain' in tx: hors = np.clip((.18 - sat) / .06, 0, 1) * np.clip((s[:, 2] - .45) / .1, 0, 1)
        elif 'elfe' in tx: hors = np.clip((.52 - mx) / .06, 0, 1)
        else: hors = np.maximum(np.clip((s[:, 0] - s[:, 1] + .01) / .03, 0, 1) * np.clip((.36 - mx) / .05, 0, 1), np.clip((s[:, 0] - .5) / .08, 0, 1) * np.clip((s[:, 2] - .28) / .08, 0, 1))
        if coupe:                                           # fond les deux peaux l'une dans l'autre au cou
            f = np.clip(1 - np.abs(cote[m] - coupe) / .045, 0, 1); f = (f * f * (3 - 2 * f))[:, None]; r = r * (1 - f) + f * .97
        neutre[m] = srgb(np.clip(r / 1.6, 0, 1)) * (1 - hors[:, None]) + (s if 'orque' in tx or 'elfe' in tx else s * np.array([.42, .33, .27], np.float32)) * hors[:, None]
        matiere[m] = np.stack([np.zeros_like(hors), 1 - .5 * hors, np.zeros_like(hors)], 1)
        rug = .62 - .10 * np.clip(lum - 1, 0, 1)
        relief[m, 2] = rug                                  # rouge, vert = normale ; bleu = rugosité
    # yeux : coin haut droit de la moitié tête ; iris neutre à teinter
    e = lit_image(OEIL)[..., :3]; t = 140; z = np.linspace(0, 1, t, endpoint=False) + .5 / t; gx, gy = np.meshgrid(z, z)
    e = echantillonne(e, np.stack([gx, gy], -1)); r = np.hypot(gx - .497, gy - .497) / .105; iris = np.clip((1.02 - r) / .1, 0, 1)
    lum = e.max(-1); pup = np.clip((r - .36) / .14, 0, 1)
    ir = np.clip(.30 + .55 * np.clip((r - .3) / .6, 0, 1) * np.clip((.62 - gy) / .2 + .3, .35, 1.2), 0, 1) * np.clip((1.06 - r) / .16, .25, 1) * pup
    blanc = e * np.array([.98, 1.0, 1.02], np.float32) * 1.12
    ec = blanc * (1 - iris[..., None]) + ir[..., None] * iris[..., None]
    reflet = np.clip((lum - .75) / .15, 0, 1) * iris; ec = ec * (1 - reflet[..., None]) + reflet[..., None]
    y0, x0 = H - t - 6, 1024 - t - 6; s_ = np.s_[y0:y0 + t, x0:x0 + t]
    couleur[:] = neutre; couleur[s_] = ec; matiere[s_] = np.stack([np.zeros_like(iris), .5 + .5 * iris * (1 - reflet), np.zeros_like(iris)], -1); relief[s_] = (.5, .5, .18); plein[y0 - 4:y0 + t + 4, x0 - 4:x0 + t + 4] = True
    me = yeux.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    print('  uv yeux', uv.min(0), uv.max(0)); uv = (uv * t + (x0, y0)) / (W, H); me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel())
    for nom, im in (('couleur', couleur), ('relief', relief), ('matiere', matiere)):
        ecrit_png(f'{OUT}/corps_{cle}.{nom}.png', dilate(im, plein, 10))
    # export
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and 'zone' not in o: bpy.data.objects.remove(o)
        elif o.type == 'MESH':
            o.data.materials.clear(); o.name = o['zone']; o.data.name = o['zone']
            for k in list(o.keys()): del o[k]
            o.parent = arm; o.modifiers.new('a', 'ARMATURE').object = arm
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/corps_{cle}.glb', export_format='GLB', export_animations=False, export_morph=False, export_materials='NONE', export_tangents=False, export_yup=True)
    # contrôle
    m = bpy.data.materials.new('v'); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{OUT}/corps_{cle}.couleur.png'); nt.links.new(im.outputs[0], bs.inputs[0]); bs.inputs['Roughness'].default_value = .6
    ob = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ob: o.data.materials.append(m)
    c = os_pos(arm, 'Head')
    studio(f'{CAP}/corps_{cle}.png', ob, ((0, 0), (50, 5), (180, 0)), (420, 420), (0, 0, c[2] + .05, .46))
    print('FAIT', cle, sum(len(o.data.polygons) for o in ob), 'triangles')

for c in args() or list(T): fait(c)
