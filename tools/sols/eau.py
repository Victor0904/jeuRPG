"""Textures animées par le shader : eau.webp (R, V = pente des vagues ; B = dentelle d'écume) et lave.webp (R, V = pente ; B = chaleur). 512²."""
import os, sys
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from peinture import *
FIN = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'sols'); O = 512
petit = lambda a: cv2.resize(a, (O, O), interpolation=cv2.INTER_AREA)


def dentelle(k, graine, ep):
    """Mailles d'écume : bords de cellules déformées, d'épaisseur irrégulière."""
    b, _, _, _ = cellules(k, k, graine, 1.); b = deforme(N / k * .55, k, graine + 1, b)
    return 1 - lisse(0, 1, b / (ep * (.45 + 1.1 * bruit(k, graine + 2, 3))))


def pentes(h, force):
    h = petit(h); nx, ny = normale(h, force)
    return nx * .5 + .5, ny * .5 + .5


def ecrit(nom, *c):
    im = np.stack([np.clip(x * 255 + .5, 0, 255).astype(np.uint8) for x in c], 2)
    Image.fromarray(im).save(os.path.join(FIN, nom), quality=90, method=6); print(nom, os.path.getsize(os.path.join(FIN, nom)) // 1024, 'Ko')


r = np.random.default_rng(5); h = np.zeros((N, N), np.float32)
for _ in range(90):                                       # houle : ondes périodiques, crêtes pincées
    k = 2 + 22 * r.random() ** 1.7; a = r.normal() * .95
    kx, ky = round(k * np.cos(a)), round(k * np.sin(a))
    if kx == ky == 0: continue
    q = np.hypot(kx, ky); s = np.sin((X * kx + Y * ky) * 2 * np.pi / N + r.random() * 6.3).astype(np.float32)
    h += (1 - np.sqrt(np.abs(s) * .5 + .02)) * q ** -1.15
h = (h - h.min()) / (h.max() - h.min())
ecume = np.clip(np.maximum(dentelle(7, 11, 62), dentelle(13, 21, 30) * .8) * (.72 + .4 * bruit(4, 31, 4)), 0, 1)
ecrit('eau.webp', *pentes(flou(h, 3), 26), petit(ecume))

croute, ident, mx, my = cellules(6, 6, 41, .95, True); croute, ident = deforme(120, 5, 42, croute, ident)
fin, _, _, _ = cellules(15, 15, 43, .95); fin = deforme(60, 12, 44, fin)
chaud = np.clip((1 - lisse(0, 95, croute)) * .85 + (1 - lisse(0, 26, fin)) * .38 + (bruit(5, 45, 5) - .55) * .75, 0, 1)
ecrit('lave.webp', *pentes(flou(1 - chaud, 5) * .8 + bruit(14, 46, 4) * .2, 40), petit(chaud))
Image.fromarray(np.concatenate([np.asarray(Image.open(os.path.join(FIN, f)).convert('RGB').split()[2]) for f in ('eau.webp', 'lave.webp')], 1)).save(os.path.join(FIN, '..', '..', '..', 'captures', 'terrain', 'sols', 'eau_lave.png'))
