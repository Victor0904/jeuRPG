"""Planche de symboles bruts pour choisir : python tools/icones/symboles.py sortie.png nom nom ... (les morceaux sont numérotés avec --k)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, peintre as P, voir
a = sys.argv[1:]; k = '--k' in a; a = [x for x in a if x != '--k']; sortie = a.pop(0); t = 220 if k else 88; bons = []
for n in a:
    try: P.chemin(n); bons.append(n)
    except KeyError as e: print(e)
voir.masques(['physique; ' + n for n in bons]); out = []
for n in bons:
    m = P.masque(n); im = np.dstack([m] * 3) * 255
    if k:
        L = P.morceaux(m); im = im * .35
        for i in range(1, min(L.max(), 24) + 1):
            c = (L == i); im[c] = np.array(cv2.cvtColor(np.uint8([[[i * 47 % 180, 200, 255]]]), cv2.COLOR_HSV2RGB)[0, 0]) * .8
        im = im.astype('u1').copy()
        for i in range(1, min(L.max(), 24) + 1):
            d = cv2.distanceTransform((L == i).astype('u1'), cv2.DIST_L2, 5); y, x = np.unravel_index(d.argmax(), d.shape); cv2.putText(im, str(i), (int(x) - 12, int(y) + 10), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 255), 3, cv2.LINE_AA)
    out.append(cv2.resize(im.astype('u1'), (t, t), interpolation=cv2.INTER_AREA))
cv2.imwrite(sortie, voir.planche(out, bons, t, 1500 // (t + 8)))
