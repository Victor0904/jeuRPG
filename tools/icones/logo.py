"""LOGO « Les Marches d'Ambrelune » : lettres de laiton et d'argent taillées, lune d'ambre levée derrière un escalier de pierre.
python tools/icones/logo.py sortie.webp      (1400×790, fond transparent ; police Texturina, licence OFL)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
import numpy as np, cv2, peintre as P
from PIL import Image, ImageDraw, ImageFont
L, H, HAUT = 1400, 710, 80
F = lambda t, w=800: (lambda f: (f.set_variation_by_axes([w, 72]), f)[1])(ImageFont.truetype(os.path.join(P.POLICES, 'Texturina.ttf'), t))

def texte(t, taille, cx, base, inter=0, poids=800, grandes=1.):
    """masque d'un texte interlettré ; grandes = agrandissement des majuscules marquées par *"""
    K = 2; i = Image.new('L', (L * K, H * K)); d = ImageDraw.Draw(i); lettres = []; n = 0
    while n < len(t): g = t[n] == '*'; n += g; lettres.append((t[n], F(int(taille * K * (grandes if g else 1)), poids))); n += 1
    larg = [f.getlength(c) + inter * K for c, f in lettres]; x = cx * K - (sum(larg) - inter * K) / 2
    for (c, f), l in zip(lettres, larg): d.text((x, base * K), c, 255, f, 'ls'); x += l
    return cv2.resize(np.asarray(i, 'f4') / 255, (L, H), interpolation=cv2.INTER_AREA)
def poly(*Q):
    m = np.zeros((H, L), 'f4')
    for q in Q: cv2.fillPoly(m, [(np.array(q, 'f8') * 16).astype('i4')], 1., cv2.LINE_AA, 4)
    return m

def logo(sortie):
    P.toile(L, H); img = np.full((H, L, 3), .035, 'f4'); al = np.zeros((H, L), 'f4'); or_, chaud = P.hexa('#ffb84a'), P.hexa('#ffd98a')
    def pose(m, mat, R=None, profil=None, e=8, cerne=7, ombre=.7, vif=1., contre=chaud, g=3, deg=None):
        nonlocal img, al
        q = dict(P.MAT[mat]); q['R'] = R or q['R']; q['profil'] = profil or q['profil']; h, d = P.volume(m, q['profil'], q['R']); h = h - P.flou(m, 26) * 16; c = np.clip(P.eclaire(P.normale(h, g, q['grain']), d, q, g, or_, contre) * vif, 0, 1)
        if deg: v = P.lisse(deg[0], deg[1], P.Y)[..., None]; c = c * (1.06 - v * deg[2] * (1 - P.hexa('#ff9a5a')) - v * .2)      # le bas des lettres s'assombrit et rougit
        t = P.tranche(m, e) if e else m; k = np.maximum(m, t); bord = (P.applique(q['r'], np.full((H, L), .2, 'f4')) + contre * .08) * vif; C = np.where(m[..., None] > .02, c * m[..., None] + bord * (1 - m[..., None]), bord)
        om = P.flou(cv2.warpAffine(k, np.float32([[1, 0, 6], [0, 1, 12]]), (L, H)), 10) * ombre; ce = np.clip(P.flou(cv2.dilate(k, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (cerne, cerne))), 1.3) * 1.15, 0, 1) if cerne else k * 0
        img = img * (1 - np.maximum(om * .75, ce * .9))[..., None]; img = img * (1 - k[..., None]) + C * k[..., None]; al = 1 - (1 - al) * (1 - k) * (1 - ce * .92) * (1 - om * .7)
    # lune d'ambre et son halo
    cx, cy, R = L / 2, 262, 236; dx, dy = P.X - cx, P.Y - cy; q = np.hypot(dx, dy); halo = np.exp(-np.maximum(q - R, 0) / 58) * P.lisse(1., .5, q / 470); img[:] = or_ * .92; al = np.maximum(al, halo * .62)      # opacité droite : la couleur reste ambrée jusqu'au bord
    disque = np.clip(R - q + .5, 0, 1); mers = P.flou(P.tord(P.bruit(12, .8, 6), 9, 46, 1.6), 2.5); t = .56 - .34 * (dx * .62 + dy * .5) / R - .30 * P.lisse(.42, .78, mers) + (P.bruit(8, 3, 5) - .5) * .20 + .16 * np.exp(-(R - q) / 9)
    for x, y, r in ((-104, -92, 30), (52, -150, 15), (128, -30, 26), (-34, -20, 12), (-160, 20, 16), (30, -84, 9), (92, 70, 15), (-70, -160, 11), (170, -100, 10)):
        k = np.hypot(dx - x, dy - y) / r; a = (dx - x + dy - y) / r; t = t - .10 * P.lisse(1.05, .8, k) * (.6 - .5 * a) + .13 * np.exp(-((k - 1.02) / .13) ** 2) * np.clip(.5 + a * .5, 0, 1) + .05 * np.exp(-((k - 1.2) / .5) ** 2)
    lune = P.pinceau(P.applique(P.rampe('#2e0f04', '#7a340a', '#c4741a', '#f2ac42', '#ffdb92', '#fff8dc'), np.clip(t, 0, 1)), 3); img = img * (1 - disque[..., None]) + lune * disque[..., None]; al = np.maximum(al, disque)
    # les marches : volée de pierre à contre-jour, nez de marche doré par la lune
    n, yb = 8, 516
    for i in range(n - 1, -1, -1):
        y, l, y2 = yb - 25 * i, 372 * .845 ** i, yb - 25 * i - 9; ec = np.abs(dx) / l; br = P.bruit(11 + i, 6, 4, 3, 0) - .5
        for Q, coul in (([(-l, y), (l, y), (l, y + 26), (-l, y + 26)], P.applique(P.rampe('#050406', '#0f0c0d', '#231a16', '#4a3524'), np.clip(.42 + br * .7 - ec * .25 - (P.Y - y) / 26 * .3, 0, 1))),
                        ([(-l, y), (l, y), (l * .965, y2), (-l * .965, y2)], P.applique(P.rampe('#2a1206', '#8a4c16', '#e79a34', '#ffe0a0'), np.clip(1.02 - ec * .85 + br * .5, 0, 1)) * (.7 + .04 * i))):
            m = poly([(cx + a, b) for a, b in Q])[..., None]; img = img * (1 - m) + coul * m; al = np.maximum(al, m[..., 0])
    al = al * np.where((P.Y > 470) & (q > R), P.lisse(yb + 26, yb - 40, P.Y), 1)
    # épée plantée au sommet, silhouette cernée de lumière
    e = cv2.imread(os.path.join(P.RENDUS, 'epee2m_2.png'), -1).astype('f4') / 255; M = cv2.getRotationMatrix2D((e.shape[1] / 2, e.shape[0] / 2), -135, .84); M[:, 2] += (cx - e.shape[1] / 2, 214 - e.shape[0] / 2); w = cv2.warpAffine(e, M, (L, H), flags=cv2.INTER_AREA); sol = yb - 25 * (n - 1) - 3; m = w[..., 3] * P.lisse(sol + 1, sol - 1, P.Y)
    bord = np.clip(m - cv2.warpAffine(m, np.float32([[1, 0, 2.2], [0, 1, 1.6]]), (L, H)), 0, 1); img = img * (1 - .5 * P.flou(m, 6)[..., None]); img = img * (1 - m[..., None]) + (w[..., 2::-1] * .30 + .015 + bord[..., None] * P.hexa('#ffdf9c')) * m[..., None]
    # filets de laiton de part et d'autre de la première ligne
    for s in (-1, 1): pose(poly([(cx + s * 372, 441), (cx + s * 640, 437), (cx + s * 640, 445)], [(cx + s * 640, 441), (cx + s * 656, 425), (cx + s * 672, 441), (cx + s * 656, 457)], [(cx + s * 353, 441), (cx + s * 362, 432), (cx + s * 371, 441), (cx + s * 362, 450)]), 'laiton', 7, 'arete', 2, 5)
    pose(texte('*Les *Marches', 104, cx, 474, 7, 700, 1.16), 'argent', 11, 'arete', 5, 9, .8, 1.1, g=7, deg=(400, 480, 0))
    pose(texte("d’*Ambrelune", 196, cx, 660, 5, 900, 1.2), 'or', 18, 'arete', 9, 11, .8, 1.12, deg=(520, 670, .34))
    img = np.clip(img, 0, 1); k = np.clip(P.flou(img, 1.4), 0, 1); img = np.clip(img + (img - k) * .6, 0, 1)
    # le halo déborde au-dessus de la lune : bande ajoutée en haut, qui s'éteint avant le bord
    y, x = np.mgrid[-HAUT:0, 0:L].astype('f4'); q = np.hypot(x - cx, y - cy); a = np.exp(-(q - R) / 58) * P.lisse(1., .5, q / 470) * .62 * P.lisse(-HAUT, -HAUT * .35, y)
    im = np.vstack([np.dstack([np.broadcast_to(or_ * .92, (HAUT, L, 3)), a]), np.dstack([img, np.clip(al, 0, 1)])]); im = (np.clip(im, 0, 1) * 255 + .5).astype('u1'); P.toile(); Image.fromarray(im).save(sortie, quality=92, method=5)
if __name__ == '__main__': logo(sys.argv[1])
