"""RENDU D'ICÔNES : un PNG à fond transparent par modèle GLB, vue 3/4, lumière principale en haut à gauche.
Sert aux armes et, tel quel, aux armures ou à tout autre objet du jeu.

blender -b --factory-startup -P tools/blender/armes/rendu.py -- [options] fichier.glb [...]
  --sortie D    dossier des PNG (défaut assets-src/rendus/armes) ; le nom du PNG est celui du GLB
  --taille 256  côté en pixels
  --vue V       arme     : diagonale, pointe en haut à droite, plat face caméra (défaut pour <type>_<palier>.glb d'une arme)
                bouclier : face avant (+Z) tournée de 24° ;  livre : couverture (±X) tournée de 24°
                piece    : face avant (+Z), 28° de lacet et 14° de plongée (armures, objets)   ← à utiliser pour les armures
                plat     : profil exact, debout (contrôle des silhouettes)
  --cadre f     ne cadre que la fraction haute f de l'objet (armes longues : la tête reste lisible à 54 px)
  --noeud N     ne garde que les maillages dont le nom contient N (GLB qui regroupe plusieurs pièces)
Armures skinnées : la pose de repos du GLB est rendue ; le cadrage suit les sommets réels.
Exemple : blender -b --factory-startup -P tools/blender/armes/rendu.py -- --sortie assets-src/rendus/armures --vue piece public/assets/equipement/armures/*.glb
"""
import bpy, sys, os, math, glob
import numpy as np
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
VUES = {'arme': (90 - 26, 8, 45), 'plat': (90, 0, 0), 'bouclier': (24, 7, 0), 'livre': (90 + 32, 10, 12), 'piece': (28, 14, 0)}   # lacet, plongée, roulis (degrés)
CADRE = {'lance': .42, 'baton': .52, 'hache2m': .74, 'marteau2m': .74, 'epee2m': 1, 'arc': 1}

def scene(taille):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; r = sc.render; r.engine = 'BLENDER_EEVEE'; r.film_transparent = True; r.resolution_x = r.resolution_y = taille
    sc.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.eevee.taa_render_samples = 48
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.location = (0, -20, 0); cam.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    for d, e, c in (((-.75, -.75, 1.05), 4.2, '#fff1d8'), ((1, -.5, .1), 1.1, '#a9c4e4'), ((.5, 1, .55), 3.2, '#ffd9a0'), ((-.9, .8, -.2), 1.4, '#9fc0e8')):
        l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = .35; l.color = [(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)]; o = bpy.data.objects.new('l', l); o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    # environnement peint : ciel clair en haut à gauche, horizon chaud, sol sombre (reflets des métaux)
    g, rmp, tc, mp = (nt.nodes.new(x) for x in ('ShaderNodeTexGradient', 'ShaderNodeValToRGB', 'ShaderNodeTexCoord', 'ShaderNodeMapping')); mp.inputs['Rotation'].default_value = (0, math.radians(62), 0); mp.inputs['Location'].default_value = (.5, 0, 0)
    mp.inputs['Scale'].default_value = (.5, .5, .5); el = rmp.color_ramp.elements; el[0].position = .12; el[0].color = (.035, .03, .028, 1); el[1].position = .92; el[1].color = (1.25, 1.3, 1.35, 1)
    for p, c in ((.42, (.16, .13, .11, 1)), (.56, (.62, .52, .42, 1)), (.68, (.42, .5, .6, 1))): x = el.new(p); x.color = c
    L = nt.links; L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], g.inputs[0]); L.new(g.outputs[0], rmp.inputs[0]); L.new(rmp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .85
    return sc, cam

def rend(sc, cam, f, sortie, vue, cadre, noeud=None):
    avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f)); neufs = [o for o in bpy.data.objects if o not in avant]
    for n in (n for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'): n.inputs['Emission Strength'].default_value = min(n.inputs['Emission Strength'].default_value, 1.25)   # pas de halo ici : la lueur garde sa teinte
    for o in list(neufs):
        if o.name.startswith('Icosphere') or (noeud and o.type == 'MESH' and noeud not in o.name): neufs.remove(o); bpy.data.objects.remove(o)
    lac, plo, rou = (math.radians(x) for x in VUES[vue]); R = Matrix.Rotation(rou, 4, 'Y') @ Matrix.Rotation(plo, 4, 'X') @ Matrix.Rotation(lac, 4, 'Z')
    racine = bpy.data.objects.new('r', None); sc.collection.objects.link(racine)
    for o in neufs:
        if o.parent is None: o.parent = racine
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in neufs:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3, 'f'); m.vertices.foreach_get('co', a); a = a.reshape(-1, 3); M = np.array(o.matrix_world); P.append(a @ M[:3, :3].T + M[:3, 3]); e.to_mesh_clear()
    P = np.vstack(P); haut = P[:, 2] >= P[:, 2].max() - np.ptp(P[:, 2]) * cadre; Q = P[haut] @ np.array(R)[:3, :3].T; lo, hi = Q.min(0), Q.max(0); c = (lo + hi) / 2
    racine.matrix_world = Matrix.Translation(-Vector(c)) @ R; cam.data.ortho_scale = max(hi[0] - lo[0], hi[2] - lo[2]) * 1.07; sc.render.filepath = os.path.join(sortie, os.path.basename(f)[:-4] + '.png'); bpy.ops.render.render(write_still=True)
    for o in [racine, *neufs]: bpy.data.objects.remove(o)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; o = {'sortie': os.path.join(RACINE, 'assets-src', 'rendus', 'armes'), 'taille': '256', 'vue': None, 'cadre': None, 'noeud': None}; F = []
    while a:
        x = a.pop(0)
        if x.startswith('--'): o[x[2:]] = a.pop(0)
        else: F += sorted(glob.glob(x)) if '*' in x else [x]
    S = os.path.abspath(o['sortie']); os.makedirs(S, exist_ok=True); sc, cam = scene(int(o['taille']))
    for f in F:
        ty = os.path.basename(f).split('_')[0]; vue = o['vue'] or {'bouclier': 'bouclier', 'livre': 'livre'}.get(ty, 'arme'); rend(sc, cam, f, S, vue, float(o['cadre'] or (CADRE.get(ty, 1) if vue == 'arme' else 1)), o['noeud'])
    print(len(F), 'icônes →', S)
