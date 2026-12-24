# Forge des tenues : blender -b --factory-startup -P tools/blender/heros/armures.py -- plaques_b [plaques_c …]     (rien = toutes)
# puis : node tools/blender/heros/emballe.mjs armures. Chaque tenue est une suite de nappes (forge.py) avec leur peinture (peinture.py).
import os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formes import FORGES, Corps, args
import tenues_tissu, tenues_cuir, tenues_mailles, tenues_plaques, capes

CC = {s: Corps(s) for s in 'fm'}
for n in args() or list(FORGES): t = time.time(); FORGES[n]().forge(CC); print('FAIT', n, round(time.time() - t, 1), 's')
