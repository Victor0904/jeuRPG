# Fabrique un boss :  blender -b --factory-startup -P tools/blender/boss/boss.py -- grolk [forme] [peint] [clips] [res=1024]
#   (peint clips : reprend la peinture déjà cuite, ne refait que les animations)
#   forme = sculpture, dépliage, cuisson (gardées en cache) ; peint = matières, animations, GLB. Sans mot : les deux.
# puis : node tools/blender/boss/boss.mjs grolk   (WebP, Meshopt, catalogue)
# Chaque boss est un module boss_<nom>.py : HAUTEUR, construit() -> (pièces, squelette), peint(s), et selon les cas
# instances(T), clips(A ou sq), CLIPS (étiquette -> clip), ATTACHES, PROPRE, LUEUR.
import os, sys, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from boss_lib import *
a = sys.argv[sys.argv.index('--') + 1:]; nom = a[0]; B = importlib.import_module('boss_' + nom); id_ = 'boss_' + nom; propre = getattr(B, 'PROPRE', False)
res = next((int(x[4:]) for x in a if x.startswith('res=')), 2048)
pieces, sq = B.construit()                                                         # rapide : seules des fonctions sont créées
if 'forme' in a or 'peint' not in a:
    T = assemble(id_, pieces, sq, res, getattr(B, 'VXO', .006), .0022, 72); T.f0 = np.array([p.f0 for p in pieces]); T.gab = {p.nom: p.gab for p in pieces if hasattr(p, 'gab')}; g = T.gab; del T.gab; sauve(T, id_); T.gab = g
else: T = recharge(id_); T.gab = {p.nom: p.gab for p in pieces if hasattr(p, 'gab')}; dit('cache relu')
if 'peint' in a or 'forme' not in a:
    T.vF, T.vU, T.vNL = T.vF.copy(), T.vU.copy(), T.vNL.copy()
    if 'clips' not in a:
        s = Toile(T); B.peint(s); s.fini(getattr(B, 'CONTRASTE', 1.), getattr(B, 'HAUT', .2)); dit('peint')
        ecrit(CACHE + id_ + '.couleur.png', image(T, s.c)); ecrit(CACHE + id_ + '.orm.png', image(T, np.stack([T.ao, s.r, s.m], 1))); ecrit(CACHE + id_ + '.normale.png', image(T, normale_tangente(T, s.h)))
        ecrit(CACHE + id_ + '.lueur.png', image(T, s.e) * (image(T, (s.e.max(1) > .004).astype(f32)) > .5)); dit('images')
    if hasattr(B, 'instances'): B.instances(T)
    if T.gab: retire(T, T.gab)
    if propre: clips = cuit_propre(sq, B.clips(sq))
    else: A = poses_ual(); B.clips(A); clips = cuit_ual(A, sq)
    corps_ = T.vW[:, [IOS[n] for n in IOS if n.startswith('hand_') or n[:-5] in ('index', 'middle', 'ring', 'pinky', 'thumb')]].sum(1) < .5 if not propre else np.ones(len(T.vP), bool); u = np.unique(T.vF); u = u[corps_[u]]; h = float(T.vP[u, 1].max()); E = B.HAUTEUR / getattr(B, 'TAILLE', h)
    dit('clips', list(clips)); ecrit_boss(T, id_, E, [f'{id_}.{x}.png' for x in ('couleur', 'orm', 'normale', 'lueur')], getattr(B, 'LUEUR', 3.), clips, propre)
    json.dump({'rig': 'propre' if propre else 'ual', 'hauteur': B.HAUTEUR, 'triangles': len(T.vF), 'clips': B.CLIPS, 'attaches': getattr(B, 'ATTACHES', None), 'maison': list(clips), 'foulee': getattr(B, 'FOULEE', None), 'jambe': None if propre else round(float(sq['thigh_l'][1] * E / UAL_P[IOS['thigh_l']][1]), 3)}, open(CACHE + id_ + '.json', 'w'), ensure_ascii=False)
dit('fini')
