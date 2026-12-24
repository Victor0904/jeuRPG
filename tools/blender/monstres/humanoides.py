# Monstres humanoïdes. Un modèle par lancement (environ une minute) :
#   blender -b --factory-startup -P tools/blender/monstres/humanoides.py -- squelette            sculpture + peinture
#   blender -b --factory-startup -P tools/blender/monstres/humanoides.py -- squelette peint      peinture seule (cache)
# puis : node tools/blender/monstres/humanoides.mjs squelette   (WebP, Meshopt, catalogue)
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from humanoides_lib import *
from humanoides_peinture import Toile
from humanoides_modeles import MODELES

def peins(nom, T):
    M = MODELES[nom]; base = None
    for i, (t, pal) in enumerate(M['teintes'].items()):
        s = Toile(T); M['peint'](s, pal); s.fini(M.get('contraste', 1.), M.get('haut', .16)); ecrit(f'{CACHE}{nom}.{t}.png', image(T, s.c))
        e = image(T, s.e) * (image(T, (s.e.max(1) > .004).astype(f32)) > .5); ecrit(f'{CACHE}{nom}.{t}.lueur.png', e)
        if i == 0:
            base = t; ecrit(f'{CACHE}{nom}.orm.png', image(T, np.stack([T.ao, s.r, s.m], 1))); ecrit(f'{CACHE}{nom}.normale.png', image(T, normale_tangente(T, s.h))); lum = s.e.max() > .02
    e = M.get('taille', 1.); T.vP = T.vP * e; T.sq = Squelette(T.sq.p * e)                      # agrandi à l'export
    ecrit_glb(T, nom, [f'{nom}.{base}.png', f'{nom}.orm.png', f'{nom}.normale.png'] + ([f'{nom}.{base}.lueur.png'] if lum else []), M.get('lueur', 3.)); fiche(nom, T, list(M['teintes']), lum, True)

a = sys.argv[sys.argv.index('--') + 1:]; nom = a[0]
if 'source' in MODELES[nom]: reprend(nom, *MODELES[nom]['source']); sys.exit()
if 'peint' in a: T = recharge(nom); dit('cache relu')
else:
    M = MODELES[nom]; pieces, sq = M['construit'](); T = assemble(nom, pieces, sq, M.get('res', 1024), M.get('vxo', .006)); sauve(T, nom)
peins(nom, T); dit('fini')
