# Atelier des montures et des dragons : modeleur, peintre, animateur.
#   blender -b --factory-startup -P tools/blender/montures/montures.py -- dragon|ignaroth|cheval [--forme] [--peinture] [--anims] [--modele] [--brouillon]
# Sorties intermédiaires dans assets-src/montures/<nom>/ ; montures.mjs assemble, compresse et tient les catalogues.
import bpy, sys, os, math, time, importlib, pickle
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', 'monstres')]; sys.dont_write_bytecode = True
import betes
import numpy as np
betes.CACHE = os.path.join(betes.RACINE, 'assets-src', 'montures')
def miroir(p):
    """moitié droite : échange les os .L et .R (nos peaux sculptées portent les deux près de l'axe)"""
    m = np.array([-1, 1, 1]); autre = {'.L': '.R', '.R': '.L'}
    return dict(p, **({'N': p['N'] * m} if 'N' in p else {}), V=p['V'] * m, F=[f[::-1] for f in p['F']], UV=[u[::-1] for u in p['UV']], W={n[:-2] + autre[n[-2:]] if n[-2:] in autre else n: w for n, w in p['W'].items()}, mir=False)
betes.miroir = miroir

def apercu(B, sortie, vues, larg=1500, haut=900, col=3):
    """planche grise rapide de la forme (Workbench)"""
    from mathutils import Vector
    parts = B.parts + [betes.miroir(p) for p in B.parts if p['mir']]; o = betes.objet('apercu', parts); betes.adoucir(o.data, parts, 50); sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = True; sh.show_backface_culling = False
    for i, c in enumerate(((.62, .60, .57, 1), (.75, .52, .36, 1))): m = bpy.data.materials.new(str(i)); m.diffuse_color = c; o.data.materials.append(m)
    sc.world.color = (.25, .26, .28); sc.display.render_aa = '8'; ca = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', ca); sc.collection.objects.link(co); sc.camera = co; ca.type = 'ORTHO'; ca.clip_end = 500
    w, h = larg // col, haut // math.ceil(len(vues) / col); sc.render.resolution_x, sc.render.resolution_y = w, h; images = []
    V = np.vstack([p['V'] for p in parts]); c0 = (V.min(0) + V.max(0)) / 2; ray = np.ptp(V, axis=0).max()
    for az, el, *cad in vues:                       # azimut 0 = de face, 90 = son flanc gauche
        a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); c = Vector(cad[0]) if cad else Vector(c0); co.location = c + d * 60; co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); ca.ortho_scale = cad[1] if cad else ray * 1.05
        sc.render.filepath = os.path.join(bpy.app.tempdir, 'v.png'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath, check_existing=False); px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); images.append(px.reshape(h, w, 4)); bpy.data.images.remove(im)
    while len(images) % col: images.append(np.zeros((h, w, 4), np.float32))
    pl = np.vstack([np.hstack(images[i:i + col]) for i in range(0, len(images), col)][::-1]); os.makedirs(os.path.dirname(sortie), exist_ok=True); betes.png(sortie, (np.clip(pl[..., :3], 0, 1) * 255).astype(np.uint8)); bpy.data.objects.remove(o); print('  aperçu', sortie)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]; opt = {a for a in args if a.startswith('--')}
    for nom in [a for a in args if not a.startswith('--')]:
        t0 = time.time(); d = os.path.join(betes.CACHE, nom); os.makedirs(d, exist_ok=True); mod = importlib.import_module(nom); print(f'== {nom}', flush=True); dit = lambda *a: print(f'  [{time.time() - t0:.1f} s]', *a, flush=True)
        cache = os.path.join(d, 'modele')
        if '--anims' in opt:                             # rejoue seulement l'animation sur le dernier modèle
            bpy.ops.wm.open_mainfile(filepath=cache + '.blend'); B = pickle.load(open(cache + '.pkl', 'rb')); fin, arm = bpy.data.objects[nom], bpy.data.objects['squelette']
        elif '--peinture' not in opt:
            betes.vider(); B = betes.Bete(nom); mod.construire(B); dit(f"modèle, {sum((len(f) - 2) * (2 if p['mir'] else 1) for p in B.parts for f in p['F'])} triangles, {len(B.sq)} os"); z = {}
            for p in B.parts: i = int(p['at']['zone'][0]); z[i] = z.get(i, 0) + sum(len(f) - 2 for f in p['F']) * (2 if p['mir'] else 1); s_ = sum(np.asarray(w) for w in p['W'].values()); assert np.min(s_) > .2, f'sommets sans os, zone {i}'
            dit('triangles par zone', dict(sorted(z.items())))
            if '--forme' in opt: apercu(B, os.path.join(betes.RACINE, 'captures', 'montures', nom + '_forme.png'), mod.VUES, 1800, 1350 if len(mod.VUES) > 6 else 900); dit('aperçu'); continue
            fin = betes.preparer(B, sol=False, dist_ao=mod.FICHE.get('ao'), angle=mod.FICHE.get('angle', 50)); arm = betes.armature(B); pickle.dump(B, open(cache + '.pkl', 'wb')); bpy.ops.wm.save_as_mainfile(filepath=cache + '.blend'); dit('préparé')
        if '--peinture' not in opt: mod.clips(B); betes.animer(B, arm); dit('animé'); betes.exporter(B, fin, arm, mod); dit('exporté')
        if not opt & {'--anims', '--modele'}: betes.peindre(mod, nom, 1024 if '--brouillon' in opt else 2048)
        dit('fini')
