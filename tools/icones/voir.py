"""Planche d'essai : python tools/icones/voir.py sortie.png [--t 128] "recette" "recette"...  ou des clés de recettes.py"""
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, peintre as P
from multiprocessing import Pool

def masques(recs):
    """produit les masques manquants des recettes"""
    noms = {P.chemin(c.split()[0]) for r in recs for c in r.split(';')[1:] if c.strip() and c.strip()[0] not in '+@' and c.split()[0][:6] != 'texte/'}
    manque = [n for n in sorted(noms) if not os.path.exists(os.path.join(P.SRC, 'masques', n.replace('/', '__') + '.png'))]
    if manque: subprocess.run(['node', os.path.join(P.ICI, 'masques.mjs')], input='\n'.join(manque), text=True, check=True)
def une(kr): return P.peindre(kr[1], kr[0])
def toutes(a, n=6):
    with Pool(min(n, len(a))) as p: return p.map(une, a, 4)
def planche(imgs, noms, t, cols=None, legende=True):
    cols = cols or min(len(imgs), max(1, 1500 // (t + 8))); h = t + (22 if legende else 8); lig = -(-len(imgs) // cols); out = np.full((lig * h + 8, cols * (t + 8) + 8, 3), (24, 21, 18), 'u1')
    for i, (im, n) in enumerate(zip(imgs, noms)):
        x, y = 8 + (i % cols) * (t + 8), 8 + (i // cols) * h; k = t / max(im.shape[:2]); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); out[y:y + im.shape[0], x:x + im.shape[1]] = im
        if legende: cv2.putText(out, n.encode('ascii', 'replace').decode()[:max(6, t // 7)], (x, y + t + 11), cv2.FONT_HERSHEY_SIMPLEX, .34, (190, 200, 205), 1, cv2.LINE_AA)
    return out
if __name__ == '__main__':
    a = sys.argv[1:]; sortie = a.pop(0); t = 128
    if a[0] == '--t': a.pop(0); t = int(a.pop(0))
    if any(';' not in r for r in a):
        from recettes import RECETTES; import fnmatch
        a = [(k, RECETTES[k]) for q in a for k in fnmatch.filter(RECETTES, q) if RECETTES[k][0] != '=']
    else: a = [(r.split(';')[1].split()[0], r) for r in a]
    masques([r for _, r in a]); os.makedirs(os.path.dirname(os.path.abspath(sortie)), exist_ok=True)
    sur = lambda i: i if i.shape[2] == 3 else (i[..., :3] * (i[..., 3:] / 255.) + np.array([38, 42, 46]) * (1 - i[..., 3:] / 255.)).astype('u1')      # transparents : posés sur l'ardoise de l'interface
    cv2.imwrite(sortie, planche([sur(i)[..., ::-1] for i in toutes(a)], [k.split('/')[-1] for k, _ in a], t))
