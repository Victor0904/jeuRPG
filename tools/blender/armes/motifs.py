"""Motifs originaux dessinés à la volée (gravures, incrustations, blasons). motif(nom, l, h) → image L, 4 px par mm."""
import math, random
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Écriture runique inventée : traits entre les points d'une grille 3 × 5 (colonne 0-2, ligne 0-4)
RUNES = ['00-04 00-22 22-04', '10-14 10-02 10-22', '00-04 04-24 02-22', '00-24 20-04', '10-14 01-21 03-23', '00-20 00-04 02-12 04-24', '20-02 02-24 12-10', '00-12 20-12 12-14', '04-10 10-24 02-22',
         '00-04 20-24 00-22', '10-01 01-14 14-23 23-10', '00-20 20-04 04-24', '20-24 20-02 02-24', '10-14 14-02 14-22', '00-03 03-14 14-23 23-20', '01-10 10-21 21-03 03-24']

@lru_cache(None)
def motif(nom, l, h):
    S = 4000; W, H = (int(np.clip(x * S, 48, 3200)) for x in (l, h)); im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); u = min(W, H); t = max(3, int(u * .09))
    vert = H >= W; long_, larg = max(W, H), u; P = (lambda s, c: (c, H - s)) if vert else (lambda s, c: (s, c))  # s le long, c en travers
    def trait(pts, e=t):
        pts = [tuple(map(float, p)) for p in pts]; d.line(pts, fill=255, width=int(e), joint='curve')
        for x, y in (pts[0], pts[-1]): d.ellipse((x - e / 2, y - e / 2, x + e / 2, y + e / 2), fill=255)
    poly = lambda pts, f=255: d.polygon([tuple(map(float, p)) for p in pts], fill=f)
    disque = lambda x, y, r, f=255: d.ellipse((x - r, y - r, x + r, y + r), fill=f)
    cx, cy, R = W / 2, H / 2, u / 2 - 6; pol = lambda r, a: (cx + r * math.cos(a), cy - r * math.sin(a))
    if nom == 'runes':
        rn = random.Random(int(l * 1e4) * 7 + int(h * 1e4)); p = larg * 1.12; n = max(1, int(long_ / p)); m = (long_ - n * p) / 2; e = larg * .13
        for i in range(n):
            for s in RUNES[rn.randrange(len(RUNES))].split():
                q = [((int(k[0]) - 1) * larg * .30, (int(k[1]) - 2) * larg * .20) for k in s.split('-')]; c = m + (i + .5) * p; o = (cx, H - c) if vert else (c, cy); trait([(o[0] + x, o[1] + y) for x, y in q], e)
    elif nom == 'entrelacs':
        A, L = larg * .36, larg * 1.9; n = 600; s = np.linspace(0, long_, n)
        for ph in (0, math.pi):
            c = larg / 2 + A * np.sin(s / L * 2 * math.pi + ph); trait([P(a, b) for a, b in zip(s, c)], larg * .17)
        for k in range(int(long_ / L * 2) + 1): a, b = P(k * L / 2 + L / 4, larg / 2); disque(a, b, larg * .09)
    elif nom == 'vagues':
        s = np.linspace(0, long_, 500); L = larg * 2.6; c = larg / 2 + larg * .33 * np.sin(s / L * 2 * math.pi); trait([P(a, b) for a, b in zip(s, c)], larg * .16)
        for i in range(int(long_ / L * 2) + 1): o = (i + .5) * L / 2; disque(*P(o, larg / 2 - larg * .22 * (1 if i % 2 == 0 else -1)), larg * .11)
    elif nom == 'feuilles':
        s = np.linspace(0, long_, 300); L = larg * 2; f = lambda x: larg / 2 + larg * .14 * np.sin(x / L * 2 * math.pi); trait([P(a, b) for a, b in zip(s, f(s))], larg * .09)
        for i in range(int(long_ / L * 2)):
            o = (i + .5) * L / 2; g = 1 if i % 2 else -1; a = np.linspace(0, 1, 12); ax = np.array([1, g * .95]); no = np.array([-g * .95, 1]) / 1.4; b = np.array([o, f(o)])
            poly([P(*(b + ax * larg * .36 * k + no * larg * .15 * math.sin(math.pi * k))) for k in a] + [P(*(b + ax * larg * .36 * k - no * larg * .15 * math.sin(math.pi * k))) for k in a[::-1]])
    elif nom == 'chevrons':
        p = larg * .55
        for i in range(int(long_ / p) + 1): o = i * p; trait([P(o, larg * .08), P(o + larg * .3, larg / 2), P(o, larg * .92)], larg * .12)
    elif nom == 'volutes':
        for g in (1, -1):
            a = np.linspace(0, 3.4 * math.pi, 90); r = W * .20 * np.exp(-a * .16); trait([(cx + g * (W * .25 + x * math.cos(q + 2.6)), cy + x * math.sin(q + 2.6) * min(1.1, H / W * 2)) for x, q in zip(r, a)], u * .075); trait([(cx, H * .94), (cx + g * W * .10, H * .74), (cx + g * W * .13, H * .5)], u * .075)
        poly([(cx, H * .04), (cx + W * .06, H * .3), (cx, H * .62), (cx - W * .06, H * .3)])
    elif nom == 'soleil':
        for i in range(16): a = i * math.pi / 8; r = R if i % 2 == 0 else R * .76; poly([pol(R * .5, a - .13), pol(r, a), pol(R * .5, a + .13)])
        disque(cx, cy, R * .44); disque(cx, cy, R * .34, 0); disque(cx, cy, R * .24)
    elif nom == 'croissant':
        disque(cx, cy, R); disque(cx + R * .34, cy - R * .1, R * .78, 0)
        for x, y, r in ((.42, .1, .17), (.62, -.42, .09)): q = [(cx + R * x + R * r * (1 if k % 2 == 0 else .4) * math.cos(k * math.pi / 4), cy + R * y + R * r * (1 if k % 2 == 0 else .4) * math.sin(k * math.pi / 4)) for k in range(8)]; poly(q)
    elif nom == 'etoile': poly([pol(R * (1 if i % 4 == 0 else .62 if i % 4 == 2 else .26), i * math.pi / 8 + math.pi / 2) for i in range(16)])
    elif nom == 'tour':  # blason de Hautebrise : tour crénelée sur trois monts
        q = lambda *p: [(cx + x * R, cy - y * R) for x, y in p]
        poly(q((-.42, -.55), (-.34, .38), (-.5, .46), (-.5, .82), (-.3, .82), (-.3, .64), (-.1, .64), (-.1, .82), (.1, .82), (.1, .64), (.3, .64), (.3, .82), (.5, .82), (.5, .46), (.34, .38), (.42, -.55)))
        poly(q((-.11, -.55), (-.11, -.2), (0, -.06), (.11, -.2), (.11, -.55)), 0); poly(q((-.06, .08), (-.06, .28), (.06, .28), (.06, .08)), 0)
        poly(q((-.98, -.92), (-.6, -.5), (-.36, -.74), (0, -.42), (.36, -.74), (.6, -.5), (.98, -.92)))
    elif nom == 'cercle':
        for r, e in ((R * .96, .05), (R * .62, .035)): d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=255, width=max(3, int(R * e)))
        for i in range(12):
            a = i * math.pi / 6; c = pol(R * .79, a); ca, sa = math.cos(a - math.pi / 2), math.sin(a - math.pi / 2)
            for s in RUNES[(i * 5) % 16].split():
                q = [((int(k[0]) - 1) * R * .075, (2 - int(k[1])) * R * .055) for k in s.split('-')]; trait([(c[0] + x * ca - y * sa, c[1] - x * sa - y * ca) for x, y in q], R * .035)
    elif nom == 'oeil':
        a = np.linspace(0, math.pi, 40); poly([(cx - math.cos(q) * W * .47, cy - math.sin(q) * H * .42) for q in a] + [(cx + math.cos(q) * W * .47, cy + math.sin(q) * H * .42) for q in a]); disque(cx, cy, H * .33, 0); disque(cx, cy, H * .27); d.ellipse((cx - H * .07, cy - H * .25, cx + H * .07, cy + H * .25), fill=0)
    elif nom == 'fleur':
        for i in range(6): a = i * math.pi / 3 + math.pi / 2; c = pol(R * .56, a); poly([pol(R * .16, a), *[(c[0] + R * .40 * math.cos(q) * math.cos(a) + R * .21 * math.sin(q) * math.sin(a), c[1] - R * .40 * math.cos(q) * math.sin(a) + R * .21 * math.sin(q) * math.cos(a)) for q in np.linspace(0, 6.283, 24)]])
        disque(cx, cy, R * .22, 0); disque(cx, cy, R * .15)
    elif nom == 'laurier':
        for g in (1, -1):
            for i in range(7):
                a = -1.35 + i * .37; c = (cx + g * R * .72 * math.cos(a), cy - R * .72 * math.sin(a)); b = a + .95; q = np.linspace(0, 6.283, 18); poly([(c[0] + g * (R * .23 * np.cos(k) * math.cos(b) - R * .085 * np.sin(k) * math.sin(b)), c[1] - (R * .23 * np.cos(k) * math.sin(b) + R * .085 * np.sin(k) * math.cos(b))) for k in q])
            trait([(cx + g * R * .66 * math.cos(a), cy - R * .66 * math.sin(a)) for a in np.linspace(-1.5, 1.1, 30)], R * .04)
    elif nom == 'flamme':
        for k, f in ((1, 255), (.6, 0), (.34, 255)):
            q = [(0, -.95), (.5, -.72), (.66, -.2), (.42, .16), (.4, -.12), (.2, .3), (.06, .96), (-.12, .5), (-.36, .18), (-.4, -.08), (-.62, .1), (-.62, -.4), (-.4, -.78)]; poly([(cx + x * k * R, cy - (y * k - .28 * (1 - k)) * R) for x, y in q], f)
    elif nom == 'ecailles':
        p = larg / 4
        for j in range(int(H / p * 1.6) + 2):
            for i in range(int(W / p) + 2): x, y = (i - .5 * (j % 2)) * p, H - j * p * .62; d.arc((x - p * .5, y - p * .55, x + p * .5, y + p * .55), 0, 180, fill=255, width=int(p * .11))
    elif nom == 'cadre': d.rectangle((u * .06, u * .06, W - u * .06, H - u * .06), outline=255, width=int(u * .05)); d.rectangle((u * .15, u * .15, W - u * .15, H - u * .15), outline=255, width=int(u * .02))
    elif nom == 'losange': poly([(cx, 6), (W - 6, cy), (cx, H - 6), (6, cy)])
    elif nom == 'disque': disque(cx, cy, R)
    elif nom == 'filet': trait([P(larg / 2, larg / 2), P(long_ - larg / 2, larg / 2)], larg * .55)
    elif nom == 'cadran':
        for r, e in ((R * .97, .05), (R * .7, .04)): d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=255, width=max(3, int(R * e)))
        for i in range(60): a = i * math.pi / 30; trait([pol(R * (.76 if i % 5 == 0 else .86), a), pol(R * .93, a)], R * (.05 if i % 5 == 0 else .018))
    else: raise KeyError(nom)
    return np.array(im.filter(ImageFilter.GaussianBlur(3.2)))

if __name__ == '__main__':  # planche de contrôle : python motifs.py sortie.png
    import sys
    L = [('runes', .3, .035), ('entrelacs', .3, .03), ('vagues', .3, .03), ('feuilles', .3, .03), ('chevrons', .3, .03), ('volutes', .1, .07), *[(k, .09, .09) for k in ('soleil', 'croissant', 'etoile', 'tour', 'cercle', 'oeil', 'fleur', 'laurier', 'flamme', 'ecailles', 'cadre', 'losange', 'disque', 'cadran')]]
    F = Image.new('L', (1900, 1500), 40); x = y = 10; hl = 0
    for k, l, h in L:
        i = Image.fromarray(motif(k, l, h)); i = i.resize((i.width * 7 // 10, i.height * 7 // 10))
        if x + i.width > 1890: x = 10; y += hl + 10; hl = 0
        F.paste(i, (x, y)); x += i.width + 10; hl = max(hl, i.height)
    F.save(sys.argv[1])
