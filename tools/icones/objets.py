"""Objets modelés pour les icônes : bijoux, uniques, potions, provisions, minerais, or. Chargé par rendu3d.py (« objets »).
Repère : la caméra regarde vers +Y, x à droite, z en haut. OBJETS[nom] = (fabrique, (lacet, plongée, roulis))."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
pi = math.pi
lin = lambda c: tuple((int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,)

def regle(sc):
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = 72; c.use_denoising = True; c.max_bounces = 10; c.film_transparent_glass = True
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; break
        except TypeError: pass
    p.get_devices()
    for d in p.devices: d.use = d.type != 'CPU'
    c.device = 'GPU'

# ───────────── matières
def _mat(f):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); f(nt, nt.nodes.new, nt.links.new, b); return m
def _relief(nt, N, L, b, ech, force):
    if force: t = N('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = ech; t.inputs['Detail'].default_value = 4; u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = force; u.inputs['Distance'].default_value = .05; L(t.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
def _usure(nt, N, L, sombre, clair):
    """arêtes claires, creux sombres"""
    g = N('ShaderNodeNewGeometry'); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .44; e[0].color = sombre; e[1].position = .57; e[1].color = clair; L(g.outputs['Pointiness'], r.inputs[0])
    t = N('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .55; q = N('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .3; q.color_ramp.elements[0].color = (.35, .3, .3, 1); q.color_ramp.elements[1].position = .6; L(t.outputs[0], q.inputs[0]); L(r.outputs[0], x.inputs[6]); L(q.outputs[0], x.inputs[7]); return x.outputs[2]
def metal(c='#d9a13f', rug=.26, mart=.25, sombre=None):
    def f(nt, N, L, b): k = lin(c); L(_usure(nt, N, L, tuple(v * .22 for v in k[:3]) + (1,), tuple(min(1, v * 1.35 + .03) for v in k[:3]) + (1,)), b.inputs['Base Color']); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rug; _relief(nt, N, L, b, 9, mart)
    return _mat(f)
def mate(c, rug=.7, rel=.4, ech=14, sheen=0):
    def f(nt, N, L, b): k = lin(c); L(_usure(nt, N, L, tuple(v * .3 for v in k[:3]) + (1,), tuple(min(1, v * 1.4 + .02) for v in k[:3]) + (1,)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = rug; b.inputs['Sheen Weight'].default_value = sheen; _relief(nt, N, L, b, ech, rel)
    return _mat(f)
def gemme(c, clair=None, lum=1.5):
    """pierre taillée : sombre côté lumière, embrasée du côté opposé, reflets nets"""
    def f(nt, N, L, b):
        g = N('ShaderNodeNewGeometry'); d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = Vector((.62, -.25, -.74)); L(g.outputs['Normal'], d.inputs[0]); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = 0; e[0].color = tuple(v * .10 for v in lin(c)[:3]) + (1,); e[1].position = 1; e[1].color = lin(clair or c); m = e.new(.62); m.color = tuple(v * .75 for v in lin(c)[:3]) + (1,)
        a = N('ShaderNodeMapRange'); a.inputs[1].default_value = -.8; a.inputs[2].default_value = .75; L(d.outputs['Value'], a.inputs[0]); L(a.outputs[0], r.inputs[0]); b.inputs['Base Color'].default_value = tuple(v * .35 for v in lin(c)[:3]) + (1,); b.inputs['Roughness'].default_value = .06; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .02; L(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = lum * .5
    return _mat(f)
def verre(c='#e6f3ee'):
    def f(nt, N, L, b): b.inputs['Base Color'].default_value = lin(c); b.inputs['Transmission Weight'].default_value = 1; b.inputs['Roughness'].default_value = .02; b.inputs['IOR'].default_value = 1.18; b.inputs['Coat Weight'].default_value = 1
    return _mat(f)
def liquide(bas, haut, lum=1.1):
    def f(nt, N, L, b):
        t = N('ShaderNodeTexCoord'); s = N('ShaderNodeSeparateXYZ'); L(t.outputs['Generated'], s.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.2; n.inputs['Distortion'].default_value = 1.6; a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = .45; L(n.outputs[0], a.inputs[0]); L(s.outputs[2], a.inputs[2]); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .2; e[0].color = lin(bas); e[1].position = 1.; e[1].color = lin(haut); L(a.outputs[0], r.inputs[0]); b.inputs['Base Color'].default_value = tuple(v * .3 for v in lin(bas)[:3]) + (1,); L(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = lum * .62; b.inputs['Roughness'].default_value = .12
    return _mat(f)

# ───────────── formes
def objet(me, mat, lisse=True, subd=0, loc=(0, 0, 0), rot=(0, 0, 0), ech=1.):
    o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); o.location = loc; o.rotation_euler = rot; o.scale = (ech,) * 3 if isinstance(ech, (int, float)) else ech
    for p in me.polygons: p.use_smooth = lisse
    if subd: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = subd
    return o
def bm_objet(bm, mat, **k): me = bpy.data.meshes.new('m'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return objet(me, mat, **k)
def doux(P, n=6):
    """Catmull-Rom sur un profil"""
    Q = [P[0]] + list(P) + [P[-1]]; R = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):
        for i in range(n): t = i / n; R.append(tuple(max(0, v) if k == 0 else v for k, v in enumerate(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1))))
    return R + [P[-1]]
def tour(profil, mat, n=48, **k):
    """solide de révolution autour de z ; profil = [(rayon, z)...]"""
    bm = bmesh.new(); an = [[bm.verts.new((r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), z)) for i in range(n)] if r > 1e-5 else [bm.verts.new((0, 0, z))] for r, z in profil]
    for a, b in zip(an, an[1:]):
        for i in range(n):
            q = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    return bm_objet(bm, mat, **k)
def boule(r, mat, loc=(0, 0, 0), ech=1., n=32, **k): bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=r); return bm_objet(bm, mat, loc=loc, ech=ech, **k)
def boite(d, mat, biseau=.04, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=d, verts=bm.verts); o = bm_objet(bm, mat, lisse=False, **k); b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 3; return o
def fil(pts, r, mat, ferme=False, res=6, loc=(0, 0, 0), rot=(0, 0, 0), rayons=None):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; s = c.splines.new('NURBS' if not ferme else 'POLY'); s.points.add(len(pts) - 1)
    for i, (p, q) in enumerate(zip(s.points, pts)): p.co = (*q, 1); p.radius = rayons[i] if rayons else 1
    s.use_cyclic_u = ferme; s.use_endpoint_u = True; s.order_u = 4; c.use_fill_caps = True; o = bpy.data.objects.new('f', c); bpy.context.scene.collection.objects.link(o); c.materials.append(mat); o.location = loc; o.rotation_euler = rot; return o
def tore(R, r, mat, plat=1., n=96, **k):
    """anneau de rayon R autour de l'axe y ; section aplatie en épaisseur de plat"""
    bm = bmesh.new(); V = [[bm.verts.new(((R + r * plat * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * plat * math.cos(b)) * math.sin(a))) for b in (2 * pi * j / 20 for j in range(20))] for a in (2 * pi * i / n for i in range(n))]
    for i in range(n):
        for j in range(20): bm.faces.new((V[i][j], V[(i + 1) % n][j], V[(i + 1) % n][(j + 1) % 20], V[i][(j + 1) % 20]))
    return bm_objet(bm, mat, **k)
def taille(r, mat, n=8, h=.55, table=.55, loc=(0, 0, 0), rot=(0, 0, 0), ech=1.):
    """pierre taillée, table vers -y"""
    bm = bmesh.new(); R = [(table * r, -h * r, 0), (r * .86, -h * .55 * r, .5), (r, 0, 0), (r * .55, h * .75 * r, .5), (0, h * 1.15 * r, 0)]; an = [[bm.verts.new((q * math.cos(2 * pi * (i + d) / n + pi / n), y, q * math.sin(2 * pi * (i + d) / n + pi / n))) for i in range(n)] if q > 0 else [bm.verts.new((0, y, 0))] for q, y, d in R]; bm.faces.new(an[0])
    for s, (a, b) in enumerate(zip(an, an[1:])):
        for i in range(n):
            if len(b) == 1: bm.faces.new((a[i], a[(i + 1) % n], b[0])); continue
            j = (i + 1) % n; d = 0 if s % 2 == 0 else 1
            if d == 0: bm.faces.new((a[i], a[j], b[i])); bm.faces.new((a[j], b[j], b[i]))
            else: bm.faces.new((a[i], b[i], b[(i + 1) % n])); bm.faces.new((a[i], b[j], a[j]))
    return bm_objet(bm, mat, lisse=False, loc=loc, rot=rot, ech=ech)
def cristal(r, h, mat, n=6, **k):
    bm = bmesh.new(); a = [bm.verts.new((r * .82 * math.cos(2 * pi * i / n), r * .82 * math.sin(2 * pi * i / n), 0)) for i in range(n)]; b = [bm.verts.new((r * math.cos(2 * pi * i / n), r * math.sin(2 * pi * i / n), h * .7)) for i in range(n)]; t = bm.verts.new((r * .15, 0, h)); bm.faces.new(a)
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])); bm.faces.new((b[i], b[(i + 1) % n], t))
    return bm_objet(bm, mat, lisse=False, **k)
def roche(r, mat, g=1, plat=.8, ech=1., loc=(0, 0, 0), rug=.32):
    rd = random.Random(g); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r); P = [(Vector((rd.gauss(0, 1), rd.gauss(0, 1), rd.gauss(0, 1))).normalized(), rd.uniform(1 - rug, .97)) for _ in range(26)]
    for v in bm.verts:
        v.co.z *= plat
        for d, q in P:
            k = v.co.dot(d) - r * q * (plat + (1 - plat) * (1 - abs(d.z)))
            if k > 0: v.co -= d * k
    return bm_objet(bm, mat, lisse=False, loc=loc, ech=ech)
def chaine(pts, mat, r=.032, maille=.1):
    """maillons alternés le long d'une ligne"""
    L = [0]; P = [Vector(p) for p in pts]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    n = int(L[-1] / (maille * 1.25)); bm = bmesh.new(); bm.free()
    for i in range(n + 1):
        s = L[-1] * i / n; j = max(1, next((k for k, v in enumerate(L) if v >= s - 1e-6), len(L) - 1)); t = (s - L[j - 1]) / max(1e-6, L[j] - L[j - 1]); p = P[j - 1].lerp(P[j], t); d = (P[j] - P[j - 1]).normalized(); q = d.to_track_quat('X', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(pi / 2 * (i % 2) + .5, 4, 'X'); m = maille
        o = fil([Vector((math.cos(a) * m * (1.05 if abs(math.cos(a)) > .3 else 1), 0, math.sin(a) * m * .62)) for a in (2 * pi * k / 14 for k in range(14))], r, mat, True, 3); o.matrix_world = Matrix.Translation(p) @ q
def sautoir(l=1.05, h=1.3, z=0., n=26): return [(l * math.sin(t) * (1 - .35 * max(0, -math.cos(t))) , .32 * -abs(math.cos(t * .5)) + .16, z + h * (-math.cos(t)) + (0)) for t in (-pi * .86 + 2 * pi * .86 * i / (n - 1) + pi for i in range(n))][::1]
def collier_pts(l, haut, bas, n=30): return [(l * math.sin(2 * pi * i / n) * (.62 + .38 * math.sin(pi * i / n * 2 - pi / 2) * -1 if False else 1), .22 * math.cos(2 * pi * i / n), (haut + bas) / 2 + (haut - bas) / 2 * math.cos(2 * pi * i / n) - .0) for i in range(n + 1)]
def griffes(R, mat, n=4, r=.05, y=-.1, loc=(0, 0, 0), a0=pi / 4):
    for i in range(n): a = a0 + 2 * pi * i / n; c, s = math.cos(a), math.sin(a); fil([(loc[0] + c * R * 1.05, loc[1] + .22, loc[2] + s * R * 1.05), (loc[0] + c * R * 1.16, loc[1] + .05, loc[2] + s * R * 1.16), (loc[0] + c * R * 1.02, loc[1] + y - .04, loc[2] + s * R * 1.02), (loc[0] + c * R * .78, loc[1] + y - .08, loc[2] + s * R * .78)], r, mat, rayons=[1.4, 1.2, .9, .5])
OR, ARG, CUI, FER, NOI = '#e0a840', '#c3c8cc', '#c4713a', '#6d7072', '#2c2a30'

# ───────────── bijoux
def anneau(m=OR, chaton=None, pierre=None, clair=None, n=8, larg=.2, ecus=False, rivets=0, torsade=False, forme='rond', lum=1.6):
    M = metal(m); R = .92
    if torsade:
        for d in (0, pi): fil([((R + .085 * math.cos(9 * t + d)) * math.cos(t), .11 * math.sin(9 * t + d), (R + .085 * math.cos(9 * t + d)) * math.sin(t)) for t in (2 * pi * i / 160 for i in range(160))], .1, M, True)
    else:
        tore(R, larg, M, .5)
        for s in (-1, 1): tore(R + .035, .035, metal(m, .18, 0), 1.3, loc=(0, s * larg * .82, 0))
    for i in range(rivets): a = 2 * pi * i / rivets + .2; boule(.05, metal(m, .15, 0), (math.cos(a) * (R + .1), 0, math.sin(a) * (R + .1)))
    if not pierre: return
    C = metal(chaton or m); z = R + .24
    if ecus:
        tour([(0, -.14), (.42, -.12), (.52, 0), (.5, .1), (.44, .13), (.4, .09), (0, .09)], C, loc=(0, 0, z), ech=(1.12, .86, 1.))
        taille(.3, gemme(pierre, clair, lum), n, .5, loc=(0, 0, z + .13), rot=(-pi / 2, 0, 0), ech=(1.15, 1, .9))
        for s in (-1, 1): fil([(s * .42, 0, z - .05), (s * .66, 0, z - .16), (s * .84, 0, z - .42), (s * .93, 0, z - .8)], .12, C, rayons=[1.1, 1.2, .8, .3])
    else:
        tour([(0, -.16), (.22, -.14), (.3, 0), (.36, .1), (.33, .14), (.27, .1), (0, .1)], C, loc=(0, 0, z)); taille(.37, gemme(pierre, clair, lum), n, .7, loc=(0, 0, z + .16), rot=(-pi / 2, 0, 0))
        for i in range(4): a = pi / 4 + i * pi / 2; c, s = math.cos(a), math.sin(a); fil([(c * .3, s * .3, z - .05), (c * .4, s * .4, z + .1), (c * .37, s * .37, z + .24), (c * .27, s * .27, z + .31)], .05, C, rayons=[1.2, 1, .9, .6])
VA = (30, 26, 14)
def pendentif():
    fil(collier_pts(.78, 1.5, -.35), .045, mate('#5a3a22', .8, .5)); tour([(0, -.02), (.13, 0), (.2, .16), (.12, .3), (.07, .36), (0, .36)], metal(CUI), loc=(0, -.22, -.62)); tore(.09, .03, metal(CUI), loc=(0, -.22, -.24))
    taille(.52, gemme('#e08a1e', '#ffd878', 1.5), 7, .5, .5, loc=(0, -.22, -1.05), ech=(.82, .8, 1.15))
    for x in (-1, 1): boule(.11, mate('#cdbb94', .5), (x * .33, -.17, -.16)); boule(.08, metal(CUI), (x * .52, -.1, .06))
def collier(m=OR, pierre='#1f8f5a', clair='#8ff0b0', n=8):
    chaine(collier_pts(.86, 1.45, -.4), metal(m)); D = (0, -.3, -.92); M = metal(m); tore(.55, .1, M, 1, loc=D); tour([(0, 0), (.5, 0), (.5, .1), (0, .14)], M, loc=(D[0], D[1] + .1, D[2]), rot=(pi / 2, 0, 0)); taille(.36, gemme(pierre, clair), n, .6, loc=(D[0], D[1] - .12, D[2]))
    for i in range(12): a = 2 * pi * i / 12; c, s = math.cos(a), math.sin(a); fil([(D[0] + c * .56, D[1], D[2] + s * .56), (D[0] + c * .7, D[1], D[2] + s * .7), (D[0] + c * (.86 if i % 3 == 0 else .74), D[1], D[2] + s * (.86 if i % 3 == 0 else .74))], .075, M, rayons=[1, .7, .15])
    for x in (-1, 1): taille(.16, gemme(pierre, clair), 6, .6, loc=(x * .5, -.2, -.28)); tore(.17, .04, M, loc=(x * .5, -.2, -.28))
def torque(m=OR, pierre='#b01828', clair='#ff8a70'):
    A = [1.5 * pi + .42 + (2 * pi - .84) * i / 90 for i in range(91)]; M = metal(m)
    for d in (0, 2 * pi / 3, 4 * pi / 3): fil([((1 + .1 * math.cos(16 * t + d)) * math.cos(t), .1 * math.sin(16 * t + d), (1 + .1 * math.cos(16 * t + d)) * math.sin(t)) for t in A], .1, M)
    for t in (A[0], A[-1]):
        p = (math.cos(t), 0, math.sin(t)); boule(.27, M, p); tore(.27, .06, metal(m, .15, 0), loc=p, rot=(0, 0, pi / 2)); s = 1 if p[0] > 0 else -1; taille(.18, gemme(pierre, clair), 8, .6, loc=(p[0] - s * .02, -.24, p[2])); 
        for q in (.35, .5): a = t + (q if s < 0 else q) * (1 if t == A[0] else -1); tore(.2, .05, metal(m, .15, 0), loc=(math.cos(a), 0, math.sin(a)), rot=(0, -a, pi / 2) if False else (0, -a - pi / 2, 0) if False else (pi / 2, 0, 0) if False else (0, -a, 0))
def breloque():
    M = metal(CUI); tore(.26, .055, M, loc=(0, 0, 1.15)); fil([(0, 0, .9), (0, -.02, .62)], .04, mate('#5a3a22')); os_ = mate('#e2d2a8', .45, .25)
    fil([(-.3, 0, .5), (-.42, 0, .1), (-.2, 0, -.35), (.25, 0, -.75)], .19, os_, rayons=[1.2, 1.1, .8, .12]); tour([(0, -.1), (.24, -.1), (.27, 0), (.24, .1), (0, .1)], M, loc=(-.27, 0, .55), rot=(0, .35, 0))
    for i, (x, z, c) in enumerate(((.16, .52, '#2f7a78'), (.3, .32, '#b5402c'), (.42, .1, '#2f7a78'))): boule(.12, gemme(c, None, .5), (x, -.1, z)); 
    for s, c in ((0, '#8a4a22'), (.22, '#d9c9a4')):
        bm = bmesh.new(); V = [[bm.verts.new((.5 + s + .16 * math.sin(pi * (j / 14) ** .7) * (k - 1) + .1 * (j / 14) ** 2, .02 * abs(k - 1) - s * .2, -.05 - j * .075)) for k in range(3)] for j in range(15)]
        for a, b in zip(V, V[1:]):
            for k in range(2): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bm_objet(bm, mate(c, .6, .8, 30)); fil([(.5 + s, -.03 - s * .2, .02), (.5 + s + .05, -.03 - s * .2, -.6), (.6 + s, -.03 - s * .2, -1.1)], .025, mate('#efe2c0', .4, 0))
def talisman(m=OR, fond='#2d3438', pierre='#3f86c9', clair='#bfe6ff', trait='#e0a840'):
    M = metal(m); P = [(0, -.14), (.9, -.14), (.98, -.05), (.98, .05), (.9, .14), (.82, .1), (0, .1)]; tour(P, M, 8, lisse=False, rot=(pi / 2, 0, 0)); tour([(0, 0), (.8, 0), (.78, .06), (0, .06)], mate(fond, .5, .5, 8), 8, lisse=False, loc=(0, -.09, 0), rot=(pi / 2, 0, 0)); T = metal(trait, .2, 0)
    for i in range(8): a = pi / 8 + 2 * pi * i / 8; c, s = math.cos(a), math.sin(a); boule(.075, T, (c * .86, -.15, s * .86)); a += pi / 8; c, s = math.cos(a), math.sin(a); fil([(c * .4, -.17, s * .4), (c * .56, -.17, s * .56), (c * .68, -.17, s * .68)], .04, T, rayons=[.4, 1.2, .4])
    tore(.36, .06, T, loc=(0, -.17, 0)); taille(.31, gemme(pierre, clair, 1.8), 8, .6, loc=(0, -.2, 0)); tore(.17, .055, M, loc=(0, 0, 1.12), rot=(0, 0, .5))
def oeil(iris='#d8842a', clair='#ffe08a', m=OR, socle=True):
    M = metal(m); 
    def f(nt, N, L, b):
        t = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); L(t.outputs['Object'], mp.inputs[0]); s = N('ShaderNodeSeparateXYZ'); L(mp.outputs[0], s.inputs[0]); m2 = lambda op, a, v: (lambda x: (setattr(x, 'operation', op), L(a, x.inputs[0]), L(v, x.inputs[1]) if hasattr(v, 'links') else setattr(x.inputs[1], 'default_value', v), x.outputs[0])[-1])(N('ShaderNodeMath'))
        x2, z2 = m2('MULTIPLY', s.outputs[0], s.outputs[0]), m2('MULTIPLY', s.outputs[2], s.outputs[2]); fente = m2('SQRT', m2('ADD', m2('MULTIPLY', x2, 22.), m2('MULTIPLY', z2, 1.6)), 0); ray = m2('SQRT', m2('ADD', x2, z2), 0); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Distortion'].default_value = 2; ray = m2('ADD', ray, m2('MULTIPLY', n.outputs[0], .22))
        r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .15; e[0].color = lin(clair); e[1].position = .85; e[1].color = lin('#1a0805'); q = e.new(.55); q.color = lin(iris); L(ray, r.inputs[0]); p = N('ShaderNodeMapRange'); p.inputs[1].default_value = .72; p.inputs[2].default_value = .8; L(fente, p.inputs[0]); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (.002, .001, .001, 1); L(p.outputs[0], x.inputs[0]); L(r.outputs[0], x.inputs[7]); L(x.outputs[2], b.inputs['Base Color']); L(x.outputs[2], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.1; b.inputs['Roughness'].default_value = .05; b.inputs['Coat Weight'].default_value = 1
    boule(.72, _mat(f), n=64)
    for i in range(5): a = -pi / 2 + (i - 2) * .95; c, s = math.cos(a), math.sin(a); fil([(c * .25, .55, s * .25 - .2), (c * .85, .5, s * .85), (c * .98, -.1, s * .98), (c * .72, -.62, s * .72)], .13, M, rayons=[1.3, 1.25, .9, .15])
    tour([(0, -1.35), (.12, -1.3), (.2, -1.15), (.12, -1.05), (.3, -.95), (.34, -.8), (.2, -.7), (0, -.7)], M); tore(.18, .05, M, loc=(0, 0, 1.0))
def larme():
    chaine(collier_pts(.8, 1.45, -.2), metal(NOI, .3)); taille(.62, gemme('#d8380c', '#ffc23a', 2.6), 9, .55, .45, loc=(0, -.26, -.95), ech=(.8, .8, 1.25))
    for x in (-1, 1): fil([(0, -.2, -.1), (x * .42, -.2, -.35), (x * .66, -.3, -.95), (x * .34, -.45, -1.55), (x * .02, -.5, -1.78)], .1, metal(NOI, .25), rayons=[1.2, 1.3, 1, .7, .15])
def lunes():
    chaine(collier_pts(.82, 1.45, -.2), metal(ARG)); 
    for R, x, z, c, d in ((.62, -.05, -.88, ARG, 1), (.4, .1, -.8, '#a86ad0', -1)):
        P = []; 
        for i in range(25): a = -2.2 + 4.4 * i / 24; P.append((x + d * R * -math.cos(a), -.26 - .12 * (d < 0), z + R * math.sin(a)))
        fil(P, .15 if d > 0 else .12, metal(c, .2), rayons=[max(.05, math.sin(pi * i / 24)) for i in range(25)])
    taille(.17, gemme('#8a5cc0', '#f0d0ff', 2.2), 8, .7, loc=(-.0, -.42, -.86))
def sablier_fele():
    M = metal('#c8a35a'); G = [(.5, .82), (.52, .6), (.36, .25), (.08, .02), (.08, -.02), (.36, -.25), (.52, -.6), (.5, -.82)]; tour(G, verre('#d8f0e8')); tour([(0, -.8), (.46, -.8), (.47, -.62), (.3, -.42), (0, -.3)], liquide('#1f8a70', '#9ff5d8', 1.6)); tour([(0, .1), (.14, .18), (.34, .42), (.32, .45), (0, .4)], liquide('#1f8a70', '#9ff5d8', 1.6)); fil([(0, 0, .15), (0, 0, -.4)], .02, liquide('#3fd0a8', '#c0ffe8', 2.5))
    for s in (-1, 1): tour([(0, s * .8), (.62, s * .8), (.7, s * .86), (.7, s * .95), (.55, s * 1.05), (0, s * 1.06)], M)
    for i in range(4): a = .5 + i * pi / 2; fil([(.6 * math.cos(a), .6 * math.sin(a), -.85), (.66 * math.cos(a), .66 * math.sin(a), -.3), (.56 * math.cos(a), .56 * math.sin(a), 0), (.66 * math.cos(a), .66 * math.sin(a), .3), (.6 * math.cos(a), .6 * math.sin(a), .85)], .055, M)
    fil([(.12, -.46, .62), (.2, -.42, .46), (.06, -.4, .36), (.16, -.3, .2)], .016, mate('#ffffff', .3, 0))
def coeur_reine():
    boule(.62, gemme('#3a6a18', '#c8ff6a', 1.5), (0, 0, 0), (1, .8, 1.15)); N_ = metal(NOI, .25, .1)
    for i in range(8): 
        s = -1 if i < 4 else 1; k = i % 4; z = .55 - k * .36; fil([(s * .3, -.35, z * .6), (s * .75, -.5, z + .32), (s * 1.0, -.15, z - .02), (s * (.95 - k * .1), .0, z - .5)], .085, N_, rayons=[1.2, 1, .8, .12])
    boule(.3, N_, (0, -.35, .62)); boule(.42, N_, (0, .1, -.72), (1, .8, .9)); tore(.16, .05, metal(OR), loc=(0, 0, 1.08))
    for x in (-.12, .12): boule(.06, gemme('#c81818', '#ff9a70', 3), (x, -.62, .68))
def cloche():
    M = metal(OR, .24, .3); tour(doux([(0, .72), (.2, .72), (.36, .62), (.46, .35), (.52, 0), (.62, -.35), (.82, -.62), (.84, -.72), (.74, -.72), (.55, -.4), (0, -.3)]), M); tore(.2, .065, M, loc=(0, 0, .9)); boule(.17, metal(FER), (0, 0, -.76)); 
    for z, R in ((-.52, .76), (.18, .505)): tore(R, .035, metal(OR, .15, 0), loc=(0, 0, z), rot=(pi / 2, 0, 0))
    r = mate('#5f6b3c', .8, .4, 20); tore(.24, .07, r, loc=(0, 0, .74), rot=(pi / 2, 0, 0)); fil([(.1, -.24, .74), (.22, -.38, .58), (.3, -.42, .3), (.2, -.54, .0), (.34, -.56, -.25)], .065, r, rayons=[1.1, 1.1, 1, .8, .3]); fil([(-.12, -.22, .74), (-.3, -.3, .55), (-.36, -.34, .25), (-.28, -.42, .08)], .06, r, rayons=[1.1, 1, .8, .3])
def ecaille():
    N_ = mate('#2a2226', .28, .35, 7); L_ = gemme('#e0401a', '#ffc040', 2.2)
    for i, (x, z, e, r) in enumerate(((0, -.1, 1.1, 0), (-.46, .5, .72, .45), (.46, .5, .72, -.45))):
        bm = bmesh.new(); V = []
        for j in range(13):
            t = j / 12; w = .75 * math.sin(pi * min(1, t * .62 + .38)) ** .8 if t < 1 else 0; V.append([bm.verts.new((w * k / 4, -.32 * (1 - (k / 4) ** 2) * (1 - t * .4) - .1 * (k == 0), .85 - t * 1.9)) for k in range(-4, 5)])
        for a, b in zip(V, V[1:]):
            for k in range(8): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); o = bm_objet(bm, N_, loc=(x, .12 * i, z), rot=(0, r, 0), ech=e, subd=1); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = .12
        o2 = objet(o.data.copy(), L_, loc=(x, .12 * i + .1, z), rot=(0, r, 0), ech=e * 1.07); o2.data.materials.clear(); o2.data.materials.append(L_)
    tore(.18, .06, metal(OR), loc=(0, 0, 1.16))

# ───────────── potions et provisions
def bouchon(z, r=.2): tour([(0, 0), (r * .85, 0), (r * 1.05, .3), (r * .95, .34), (0, .35)], mate('#a9753f', .85, .8, 26), loc=(0, 0, z))
def cordon(z, r, c='#c9b285'): 
    for i in range(3): tore(r, .035, mate(c, .8, .5, 40), loc=(0, 0, z + i * .055), rot=(pi / 2, 0, 0))
def etiquette(c, z=-.45, y=-.8): boite((.52, .04, .42), mate('#e4cf9c', .8, .3), .02, loc=(.0, y, z), rot=(.12, .1, 0)); taille(.13, gemme(c, None, 1.2), 4, .3, loc=(0, y - .06, z), rot=(.12, .1, 0))
def potion(bas, haut, forme='rond', scelle=CUI, lum=1.1):
    F = {'rond': [(0, -1), (.5, -.98), (.84, -.7), (.95, -.3), (.86, .08), (.55, .36), (.3, .5), (.26, .62), (.27, .92), (.36, .97), (.36, 1.05), (.27, 1.06)], 'haut': [(0, -1.15), (.5, -1.15), (.58, -1.05), (.56, -.6), (.42, -.1), (.26, .35), (.2, .7), (.21, .98), (.3, 1.02), (.3, 1.1), (.21, 1.1)], 'coeur': [(0, -1.05), (.2, -1), (.55, -.62), (.86, -.12), (.86, .2), (.62, .42), (.32, .5), (.24, .62), (.25, .92), (.34, .96), (.34, 1.04), (.25, 1.05)], 'trapu': [(0, -.95), (.72, -.95), (.84, -.84), (.84, .1), (.74, .28), (.38, .4), (.32, .52), (.33, .78), (.43, .82), (.43, .92), (.33, .93)]}[forme]
    G = F; F = F if forme == 'trapu' else doux(F); n = 6 if forme == 'trapu' else 64; tour(F, verre(), n, lisse=forme != 'trapu'); k = .86; niv = .12; D = [(r * k, z * k - .05) for r, z in F if z < niv]; D += [(D[-1][0] * .96, D[-1][1] + .02), (0, D[-1][1] + .03)]; tour(D, liquide(bas, haut, lum), n, lisse=forme != 'trapu'); F = G; z = F[-1][1]; bouchon(z - .12, F[-1][0] * .9); cordon(F[-5][1] + .02, F[-5][0] + .035)
    if scelle: 
        M = metal(scelle); r0 = max(r for r, _ in F)
        if forme == 'trapu':
            for q in (-.72, -.02): tour([(r0 * 1.0, -.07), (r0 * 1.06, -.05), (r0 * 1.06, .05), (r0 * 1.0, .07)], M, 6, lisse=False, loc=(0, 0, q))
        else: tour([(F[-6][0] + .02, F[-6][1] - .06), (F[-6][0] + .08, F[-6][1]), (F[-5][0] + .06, F[-5][1] + .02), (F[-5][0] + .02, F[-5][1] + .05)], M)
    rd = random.Random(3)
    for _ in range(9): a, q = rd.uniform(3.6, 5.8), rd.uniform(.3, .6); boule(rd.uniform(.03, .08), gemme(haut, '#ffffff', 1.4), (q * math.cos(a), q * math.sin(a) - .1, rd.uniform(-.7, -.05)), n=12)
def tourte():
    C = mate('#c98a3f', .6, .55, 12); tour([(0, -.32), (.86, -.32), (1.12, .1), (1.2, .12), (1.2, .2), (1.05, .2), (0, .2)], metal(FER, .4)); tour([(0, .1), (1.05, .12), (1.0, .3), (.7, .47), (.35, .55), (0, .57)], mate('#6b2418', .3, .5, 9))
    for d in range(2):
        for i in range(-2, 3):
            q = i * .38; w = math.sqrt(max(0, 1.02 - q * q)); P = [(x, q, .3 + .32 * max(0, 1 - (x * x + q * q)) ** .7 + (.05 if (j + i + d) % 2 else 0)) for j, x in enumerate([-w + 2 * w * k / 10 for k in range(11)])]; fil([(y, x, z) if d else (x, y, z) for x, y, z in P], .11, C, res=3)
    fil([(1.07 * math.cos(a), 1.07 * math.sin(a), .24 + .03 * math.sin(a * 22)) for a in (2 * pi * i / 120 for i in range(120))], .14, C, True)
    for x, y in ((.3, -.35), (-.38, -.18), (.05, .3)): boule(.1, gemme('#a01830', '#ff7a70', .9), (x, y, .56))
def eclat(c1='#e07a10', c2='#ffd66a'):
    G = gemme(c1, c2, 1.9)
    for x, z, r, h, a in ((0, -.75, .42, 1.75, .06), (-.42, -.75, .27, 1.05, -.42), (.42, -.75, .3, 1.2, .42), (.12, -.7, .2, .8, .85), (-.15, -.72, .2, .75, -.85)): cristal(r, h, G, loc=(x, -.05 if abs(x) < .2 else .05, z), rot=(0, a, .3))
    M = metal(NOI, .3); tore(.55, .07, M, loc=(0, 0, -.72), rot=(pi / 2 - .1, 0, 0)); fil([(.52, 0, -.7), (.72, -.1, -.3), (.6, -.15, .3), (.3, -.2, .55)], .06, M, rayons=[1, 1, .8, .3]); boite((.9, .7, .12), M, .03, loc=(0, 0, -.88))
def minerai(r='#5d554b', c1='#c4713a', c2='#ffb070', lum=.7, metalq=True, g=1):
    roche(1., mate(r, .9, 1., 3), g, .8, rug=.42); rd = random.Random(g + 5)
    for i in range(11):
        a, b = -2.85 + 2.3 * (i * .381966 % 1) + rd.uniform(-.1, .1), -.35 + 1.25 * i / 10 + rd.uniform(-.08, .08); p = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b) * .85)) * .78; q = rd.uniform(.2, .36)
        if metalq: roche(q, metal(c1, .25, .4), g * 7 + i, 1, loc=p)
        else: o = cristal(q * .55, q * 2.6, gemme(c1, c2, lum + 1), loc=p * .86); o.rotation_euler = p.to_track_quat('Z', 'Y').to_euler()
def pieces():
    M = metal('#e8b448', .22, .15); rd = random.Random(8)
    def piece(p, r): 
        o = tour([(0, -.045), (.36, -.045), (.4, -.03), (.4, .03), (.36, .055), (.32, .035), (0, .035)], M, 40, loc=p, rot=r); e = taille(.13, metal('#f6d27a', .2, 0), 4, .3, loc=p, rot=r); e.rotation_euler = (Matrix.Rotation(r[1], 4, 'Y') @ Matrix.Rotation(r[0] - pi / 2, 4, 'X')).to_euler(); e.location = Vector(p) + (Matrix.Rotation(r[1], 4, 'Y') @ Matrix.Rotation(r[0], 4, 'X')) @ Vector((0, 0, .04))
    for x, y, n in ((-.45, .1, 6), (.3, .35, 9), (.55, -.35, 3), (-.15, -.5, 2)):
        for i in range(n): piece((x + rd.uniform(-.04, .04), y + rd.uniform(-.04, .04), i * .1), (rd.uniform(-.04, .04), rd.uniform(-.04, .04), 0))
    piece((-.7, -.62, .16), (.9, -.5, 0)); piece((.98, -.72, .1), (.5, .6, 0)); piece((.18, -.95, .12), (1.05, .2, 0))
def bourse():
    tour(doux([(0, -.8), (.55, -.78), (.85, -.45), (.88, -.1), (.66, .28), (.34, .5), (.26, .58), (.36, .72), (.52, .88), (.46, .9), (.2, .75), (0, .7)]), mate('#6b4222', .8, 1., 5), 64); cordon(.52, .3, '#c9963f')
    pieces_ = metal('#e8b448', .2, .1)
    for i, (x, y, a) in enumerate(((.75, -.6, 1.2), (-.7, -.7, .4), (.25, -.95, .9))): tour([(0, -.04), (.28, -.04), (.3, 0), (.28, .05), (0, .035)], pieces_, loc=(x, y, -.68), rot=(a, .3 * i, 0))
def oeuf_dragon():
    rd = random.Random(2); G = [(math.sin(pi * i / 20) * (.78 - .14 * math.cos(pi * i / 20)), -math.cos(pi * i / 20) * 1.05) for i in range(21)]; G[0], G[-1] = (0, -1.05), (0, 1.05); tour(G, mate('#4a1f1c', .35, .3, 6)); E = mate('#8a3a26', .3, .25, 8)
    for j in range(1, 13):
        z = -math.cos(pi * j / 13.); R = math.sin(pi * j / 13.) * (.78 - .14 * math.cos(pi * j / 13.)); n = max(5, int(R * 22))
        for i in range(n):
            a = 2 * pi * (i + .5 * (j % 2)) / n
            if math.sin(a) < .3: o = tour([(0, .05), (.09, .03), (.14, -.02)], E if rd.random() < .75 else metal('#c98a3a', .3), 6, lisse=False, loc=(R * math.cos(a), R * math.sin(a), z * 1.05)); o.rotation_euler = Vector((R * math.cos(a), R * math.sin(a), z * .35)).to_track_quat('Z', 'Y').to_euler()

F0, P0 = (22, 8, 0), (18, 14, -10)
OBJETS = {
    'anneau_1': (lambda: anneau(CUI, rivets=9), VA), 'anneau_2': (lambda: anneau(OR, None, '#1f63b8', '#9fdcff'), VA), 'anneau_3': (lambda: anneau(OR, None, '#a81226', '#ff8a6a', ecus=True, n=8, larg=.24), VA),
    'cou_1': (pendentif, (14, 4, 0)), 'cou_2': (collier, (14, 4, 0)), 'cou_3': (torque, (16, 16, 0)),
    'bijou_1': (breloque, F0), 'bijou_2': (talisman, F0), 'bijou_3': (oeil, (14, 4, 0)),
    'potion_vie': (lambda: potion('#7a0710', '#ff5a3c', 'coeur', OR), P0), 'potion_esprit': (lambda: potion('#0d3f8a', '#7fd8ff', 'rond', ARG), P0), 'elixir_forge': (lambda: potion('#b0340a', '#ffc53a', 'trapu', NOI, 1.7), P0),
    'elixir_pierre': (lambda: potion('#4a4438', '#c9bd9a', 'trapu', CUI, .7), P0), 'elixir_vent': (lambda: potion('#1f7a68', '#d8fff0', 'haut', ARG, 1.3), P0),
    'tourte': (tourte, (20, 34, 0)), 'eclat_ambre': (eclat, (12, 6, 0)), 'or': (pieces, (16, 30, 0)), 'bourse': (bourse, (12, 16, 0)), 'oeuf_dragon': (oeuf_dragon, (12, 10, 10)),
    'minerai_cuivre': (lambda: minerai('#5d554b', '#c4713a'), F0), 'minerai_ambre': (lambda: minerai('#3a3027', '#d87a14', '#ffd66a', .8, False, 2), F0), 'minerai_vase': (lambda: minerai('#4a5348', '#5a9a7a', '#c0ffd8', .5, False, 3), F0),
    'minerai_soleil': (lambda: minerai('#8a5a3a', '#c0261a', '#ff9a5a', 1., False, 4), F0), 'minerai_givre': (lambda: minerai('#5a6670', '#4f9ac0', '#e0fbff', .9, False, 5), F0), 'minerai_obsidienne': (lambda: minerai('#221f24', '#e0501a', '#ffb040', 1.2, False, 6), F0),
    # uniques (src/data/powers.ts)
    'pw_duelliste': (lambda: anneau(OR, None, '#b01a22', '#ffb0a0', n=4, torsade=True), VA), 'pw_foule': (lambda: anneau(CUI, OR, '#d8521a', '#ffd060', ecus=True, rivets=11), VA), 'pw_eclair': (lambda: anneau('#8fa3b2', ARG, '#4f8fe0', '#f0faff', ecus=True, n=6, lum=2.6), VA),
    'pw_parieur': (lambda: anneau(OR, None, '#1f8f3f', '#b0ff9a', n=6, rivets=7), VA), 'pw_veilleur': (lambda: anneau('#d8c08a', OR, '#e0a020', '#fff6c0', ecus=True, n=10, larg=.28, lum=2.4), VA),
    'pw_larme': (larme, (14, 4, 0)), 'pw_mercenaire': (lambda: torque('#d8a23a', '#c98a20', '#ffe08a'), (16, 16, 0)), 'pw_lunes': (lunes, (14, 4, 0)),
    'pw_sablier': (sablier_fele, (20, 10, -12)), 'pw_reine': (coeur_reine, (14, 6, 0)), 'pw_cloche': (cloche, (20, 4, 10)), 'pw_ecaille': (ecaille, (18, 6, 0)),
}
