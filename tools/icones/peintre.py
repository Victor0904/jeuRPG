"""PEINTRE D'ICÔNES : transforme un symbole plat (masque) ou un rendu 3D en petite peinture : volume, matière, lumière en haut à gauche,
tranche visible en bas à droite, fond d'ardoise peint éclairé par la couleur de l'école, éclats, touche de pinceau.
Les recettes (recettes.py) sont des chaînes :  "école:décor ; couche ; couche ; +effet +effet"
  couche = symbole matière [options]     symbole = nom game-icons (« lorc/ » puis « delapouite/ » par défaut), maison/nom, texte/L1 ou @modèle = rendu 3D de assets-src/rendus/icones
  options : s1.1 taille, r-20 rotation (°), x.5 y.5 centre, f miroir, i inclinaison 3/4 plus forte, d de face, e6 tranche (px), o.5 opacité, z flou d'arrière-plan, v1.5 vivacité d'un rendu 3D,
            p:suie  remplit les creux de la silhouette avec une seconde matière, en retrait,
            k2,3:or  matière des morceaux 2 et 3 (du plus grand au plus petit), h45,.3:or  matière du demi-plan au-delà de .3 dans la direction 45°
"""
import os, math, zlib
import numpy as np, cv2

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SRC = os.path.join(RACINE, 'assets-src', 'game-icons'); RENDUS = os.path.join(RACINE, 'assets-src', 'rendus', 'icones'); POLICES = os.path.join(RACINE, 'assets-src', 'polices-icones')
S = 256
def toile(l=S, h=S):
    """change la taille de travail (le logo est plus large que haut)"""
    global X, Y, U, V; Y, X = np.mgrid[0:h, 0:l].astype('f4'); U, V = X / l, Y / h; _B.clear()
_B = {}; toile()
ALPHA = None                                                             # opacité cumulée des couches quand le fond est « vide »
cv2.setNumThreads(1)

def hexa(c): return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], 'f4')
def rampe(*cs):
    P = np.array([hexa(c) for c in cs]); t = np.linspace(0, len(cs) - 1, 512); i = np.minimum(t.astype(int), len(cs) - 2); f = (t - i)[:, None]
    return (P[i] * (1 - f) + P[i + 1] * f).astype('f4')
def applique(r, t): return r[np.clip(t * 511, 0, 511).astype(np.int32)]
def flou(a, s): return cv2.GaussianBlur(a, (0, 0), s) if s > .3 else a
def lisse(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ecran(a, b): return 1 - (1 - a) * (1 - b)

# ───────────── bruits
def bruit(g, f, oct=4, etire=1, angle=0):
    """fbm 0..1 ; f = fréquence, etire = allongement des taches dans la direction angle (coups de brosse)"""
    k = (g % 23, f, oct, etire, angle)
    if k not in _B:
        r = np.random.default_rng(k[0] * 7919 + int(f * 13)); a = np.zeros(X.shape, 'f4'); amp = 1; tot = 0; c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        u, v = (X * c + Y * s) / S / etire, (Y * c - X * s) / S
        for o in range(oct):
            q = f * 2 ** o; T = r.random((64, 64)).astype('f4'); a += amp * cv2.remap(T, ((u * q + 7.3 * o) % 63).astype('f4'), ((v * q + 3.1 * o) % 63).astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP); tot += amp; amp *= .5
        a /= tot; lo, hi = np.percentile(a, (1, 99)); _B[k] = np.clip((a - lo) / (hi - lo), 0, 1).astype('f4')
    return _B[k]
def tord(a, g, force, f=3):
    """déforme une image par un champ de bruit"""
    return cv2.remap(a, X + (bruit(g, f, 3) - .5) * force * 2, Y + (bruit(g + 5, f, 3) - .5) * force * 2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

# ───────────── matières : rampe sombre → clair, profil du volume, comportement de la lumière
def M(r, profil='bombe', R=22, spec=.35, dur=18, metal=0, grain=.1, rim=.5, emis=0): return dict(r=rampe(*r), profil=profil, R=R, spec=spec, dur=dur, metal=metal, grain=grain, rim=rim, emis=emis)
MAT = {
    'acier': M(('#0d1015', '#2b333c', '#5b6771', '#97a2a6', '#dcdccf', '#fffaea'), 'arete', 26, .8, 30, .5, .07, .8),
    'fer': M(('#0c0c0e', '#26282b', '#474a4c', '#73736f', '#a9a496', '#e9dfc6'), 'bombe', 14, .45, 16, .35, .16, .6),
    'noir': M(('#050507', '#131419', '#262830', '#43454d', '#777673', '#d9cfb8'), 'arete', 22, .6, 24, .4, .1, .9),
    'or': M(('#241006', '#5f3410', '#a56a1f', '#d9a13f', '#f7d885', '#fffbe0'), 'bombe', 14, .85, 26, .45, .07, .7),
    'laiton': M(('#1c1008', '#4a2f14', '#87602a', '#bd8f42', '#e6c57c', '#fff3cf'), 'bombe', 13, .7, 22, .4, .1, .6),
    'argent': M(('#14161c', '#3b4250', '#77818e', '#b3bac0', '#e9e8de', '#ffffff'), 'bombe', 14, .9, 28, .45, .06, .8),
    'cuivre': M(('#1d0a07', '#55210f', '#96461f', '#cd7a3e', '#f2b57c', '#ffecc9'), 'bombe', 14, .7, 22, .4, .1, .6),
    'cuir': M(('#150b06', '#3a2212', '#64401f', '#8e6233', '#bb8c52', '#e8c48b'), 'bombe', 18, .22, 10, 0, .22, .4),
    'bois': M(('#140a05', '#3a2111', '#6a4322', '#966a3a', '#c39a60', '#ecd09a'), 'bombe', 16, .15, 8, 0, .3, .4),
    'os': M(('#1f140c', '#5b442c', '#a08560', '#d0b98f', '#efe2c2', '#fffbea'), 'bombe', 24, .25, 12, 0, .14, .5),
    'pierre': M(('#0f0f10', '#2f3030', '#57554f', '#84807399'[:7], '#b4ab97', '#ded4bb'), 'bombe', 20, .12, 8, 0, .34, .4),
    'parchemin': M(('#2a1a0c', '#6e4f2c', '#ab8856', '#d6b983', '#efdcae', '#fff8dc'), 'plat', 9, .1, 8, 0, .16, .3),
    'peau': M(('#25100b', '#6b3222', '#a95c3e', '#d68d63', '#f3bd90', '#ffe7c6'), 'bombe', 26, .25, 12, 0, .1, .6),
    'fourrure': M(('#0e0e13', '#2c2f3a', '#565b68', '#888d96', '#bfc1c0', '#f3efe2'), 'bombe', 26, .1, 8, 0, .4, .8),
    'tissu': M(('#16060a', '#43111a', '#7c1f26', '#b03a32', '#d86d50', '#f7b28a'), 'bombe', 20, .1, 8, 0, .16, .5),
    'plume': M(('#17120f', '#4a3f35', '#857765', '#bfb199', '#e9dfc9', '#fffcf0'), 'bombe', 14, .15, 8, 0, .26, .5),
    'chair': M(('#1a0305', '#560d10', '#94201c', '#c9443a', '#ec8168', '#ffd0b0'), 'bombe', 24, .6, 26, 0, .14, .6),
    'sang': M(('#1a0204', '#5a080c', '#9c1413', '#cf2f22', '#f3705a', '#ffd9c4'), 'bombe', 18, .95, 40, 0, .05, .6),
    'feuille': M(('#0b1407', '#24400f', '#47701d', '#76a130', '#b2cf5b', '#f0f7b4'), 'bombe', 18, .3, 14, 0, .2, .5),
    'ronce': M(('#0c0d06', '#2b2b12', '#4e4f1f', '#7b7a36', '#adab5c', '#e4e0a0'), 'bombe', 14, .25, 12, 0, .26, .6),
    'venin': M(('#071006', '#1a3a0c', '#3d7314', '#77ac25', '#bfe04c', '#fbffc0'), 'bombe', 18, .95, 34, 0, .06, .6, .15),
    'suie': M(('#060509', '#1b1822', '#3a3446', '#665d76', '#a49bb4', '#efe8f4'), 'bombe', 22, .3, 12, 0, .3, 1),
    'ombre': M(('#08040f', '#291444', '#523080', '#8a5cba', '#c9a0e4', '#fdeeff'), 'bombe', 20, .6, 18, 0, .2, 1, .15),
    'glace': M(('#081522', '#1b4059', '#3f7f9c', '#7fbcd2', '#c5e8f0', '#ffffff'), 'arete', 24, 1, 34, .15, .1, 1, .1),
    'verre': M(('#0c1518', '#28434a', '#55808a', '#93bcc0', '#d3ebe4', '#ffffff'), 'bombe', 16, 1, 44, .1, .04, .9),
    'flamme': M(('#4a0c04', '#9c1f08', '#dd4d10', '#ff8d24', '#ffc954', '#fff6d2'), 'bombe', 30, .1, 6, 0, .2, 0, 1),
    'lave': M(('#1a0604', '#4d1208', '#a32c0c', '#ee6516', '#ffb03c', '#fff0b4'), 'bombe', 20, .3, 12, 0, .3, .4, .6),
    'arcane': M(('#1d0b2b', '#512168', '#8a45a6', '#c07fd6', '#ebbdf3', '#fff4ff'), 'bombe', 24, .4, 14, 0, .16, 0, .9),
    'lumiere': M(('#6b3a0a', '#b87818', '#eab33a', '#ffdd7c', '#fff3c0', '#ffffff'), 'bombe', 24, .3, 10, 0, .1, 0, 1),
    'esprit': M(('#0a1a1c', '#1d4448', '#437e7f', '#7fbab2', '#c0e6d9', '#fafff4'), 'bombe', 26, .3, 10, 0, .24, .4, .7),
    'temps': M(('#062019', '#114a3d', '#2b8570', '#5cc4a8', '#a9ecd4', '#f6fff6'), 'bombe', 22, .4, 14, 0, .12, .2, .75),
    'foudre': M(('#152644', '#355c9c', '#6fa1dd', '#b5d8fb', '#e8f6ff', '#ffffff'), 'bombe', 16, .3, 10, 0, .1, 0, 1),
    'eau': M(('#04141f', '#0d3a52', '#1f6d8a', '#4aa5b8', '#9adbdc', '#f4ffff'), 'bombe', 20, .95, 30, 0, .12, .7, .1),
    'encre': M(('#020203', '#0a090c', '#15131a', '#262330', '#474257', '#8d86a3'), 'bombe', 20, .5, 20, 0, .1, 1),
    'ivoire': M(('#3a2413', '#8c6a42', '#c9a874', '#ecd5a8', '#fbf0d6', '#ffffff'), 'bombe', 20, .4, 16, 0, .08, .5),
    'rubis': M(('#1c0208', '#5e0716', '#a80f24', '#e33b3f', '#ff9a86', '#fff0e6'), 'arete', 26, 1, 40, .1, .04, .8, .15),
    'ambre': M(('#2a0d02', '#74300a', '#bd6312', '#ec9a2c', '#ffd06d', '#fff8d6'), 'arete', 26, 1, 36, .1, .06, .8, .25),
}
# ───────────── écoles : lueur, contre-jour, rampe du fond
ECOLES = {
    'physique': ('#e8dcc0', '#c9a66a', ('#0c0c0e', '#1d2023', '#363b3f', '#5d5f5c', '#948a76')),
    'feu': ('#ff7a2b', '#ff9a3c', ('#0d0707', '#2a120c', '#5b210e', '#a03d12', '#ea7a26')),
    'givre': ('#8fd0ea', '#a9e4f7', ('#070c13', '#122434', '#23465c', '#3f7891', '#86bfd2')),
    'arcane': ('#c98be0', '#dca0ee', ('#0b0812', '#21152f', '#432657', '#74478d', '#b07fc6')),
    'ombre': ('#7a4fa0', '#a274cf', ('#060509', '#130f1c', '#291c3a', '#48305f', '#7a5a98')),
    'sacre': ('#ffd97a', '#ffe7a6', ('#110c08', '#332313', '#6b4a1e', '#b08433', '#f0cd74')),
    'nature': ('#8cc152', '#b7dd74', ('#080b07', '#17220f', '#2e431a', '#50702a', '#8dab4c')),
    'sang': ('#c22e2e', '#ff6a50', ('#0b0506', '#270a0c', '#541114', '#8d1f1c', '#c94a38')),
    'foudre': ('#bfe0ff', '#d6ecff', ('#080a12', '#161f34', '#2c3f63', '#4f6f9e', '#93b6dc')),
    'temps': ('#5cc4a8', '#8be8cc', ('#060c0b', '#10241f', '#1e463d', '#357766', '#6db89f')),
    'ardoise': ('#9aa3a8', '#c9d2d4', ('#0f1113', '#1c1f22', '#2f3438', '#4b5256', '#70777a')),
    'laiton': ('#c9963f', '#ecc070', ('#0e0b08', '#221a11', '#41311d', '#6b4f2a', '#a37b3f')),
    'vide': ('#c9963f', '#ecc070', ('#0b0907',) * 2),                       # fond transparent : symboles de menu, de carte et de jauge
}
ECOLES = {k: (hexa(a), hexa(b), rampe(*r)) for k, (a, b, r) in ECOLES.items()}

# ───────────── masques et transformations
_noms = {}
def chemin(n):
    """« nom » → « auteur/nom » (lorc puis delapouite d'abord)"""
    if '/' in n: return n
    if not _noms:
        b = os.path.join(SRC, 'icons-master')
        for d in sorted((d for d in os.listdir(b) if os.path.isdir(os.path.join(b, d)) and d != 'badges'), key=lambda d: ({'lorc': 0, 'delapouite': 1}.get(d, 2), d)):
            for f in os.listdir(os.path.join(b, d)):
                if f.endswith('.svg'): _noms.setdefault(f[:-4], d + '/' + f[:-4])
    if n not in _noms: raise KeyError('symbole inconnu : ' + n)
    return _noms[n]
def matrice(o, src):
    """source src×src → toile : taille, rotation, miroir, inclinaison 3/4 (le côté gauche s'avance, le haut s'éloigne)"""
    k = o['s'] * S / src * .9; c, s = math.cos(math.radians(o['r'])), math.sin(math.radians(o['r'])); fx = -1 if o['f'] else 1; q = 0 if o['d'] else .16 if o['i'] else .07
    A = np.array([[1, 0, -src / 2], [0, 1, -src / 2], [0, 0, 1]], 'f8'); F = np.diag([fx * k, k, 1.]); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    P = np.array([[1 - q * .5, 0, 0], [-q * .25, 1 - q * .35, 0], [q / S * .9, -q / S * .55, 1]]); T = np.array([[1, 0, o['x'] * S], [0, 1, o['y'] * S], [0, 0, 1]])
    return T @ P @ R @ F @ A
_msk = {}
def masque(n):
    if n.startswith('texte/') and n not in _msk:
        from PIL import Image, ImageDraw, ImageFont
        i = Image.new('L', (512, 512)); ImageDraw.Draw(i).text((256, 262), n[6:], 255, ImageFont.truetype(os.path.join(POLICES, 'AlegreyaSans-ExtraBold.ttf'), 230), 'mm'); _msk[n] = np.asarray(i, 'f4') / 255
    if n not in _msk:
        a = cv2.imread(os.path.join(SRC, 'masques', chemin(n).replace('/', '__') + '.png'), 0)
        if a is None: raise FileNotFoundError('masque à produire : ' + chemin(n))
        _msk[n] = a.astype('f4') / 255
    return _msk[n]
def morceaux(m):
    """étiquettes des morceaux, du plus grand (1) au plus petit ; les miettes suivent le dernier"""
    n, L, st, _ = cv2.connectedComponentsWithStats((m > .5).astype('u1'), connectivity=4); ordre = 1 + np.argsort(-st[1:, 4]); rang = np.zeros(n, 'i4'); rang[ordre] = np.arange(1, n); return rang[L]

L1 = np.array([-.52, -.62, .59], 'f4'); L1 /= np.linalg.norm(L1)        # lumière principale (x à droite, y en bas, z vers l'œil)
L2 = np.array([.72, .55, .25], 'f4'); L2 /= np.linalg.norm(L2)           # contre-jour, couleur de l'école
H1 = L1 + np.array([0, 0, 1], 'f4'); H1 /= np.linalg.norm(H1)

def volume(m, profil, R):
    d = cv2.distanceTransform((m > .5).astype('u1'), cv2.DIST_L2, 5); t = np.minimum(d / R, 1)
    if profil == 'arete': h = np.minimum(d, R * 1.6) * .62
    elif profil == 'plat': h = np.sqrt(np.maximum(0, 1 - (1 - t) ** 2)) * R * .5
    else: h = np.sqrt(np.maximum(0, 1 - (1 - t) ** 2)) * R * .8
    h = flou(h, 1.1 if profil == 'arete' else 1.8) + flou(m, 26) * 16
    return h, d
def normale(h, g, grain, fin=1.):
    b = (bruit(g, 9, 3, 3.5, 35) - .5) * 9 * grain + (bruit(g + 3, 26, 2, 2, -30) - .5) * 4.5 * grain
    h = h + b; gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; n = np.dstack([-gx * fin, -gy * fin, np.ones_like(gx)]); return n / np.linalg.norm(n, axis=2, keepdims=True)

def eclaire(n, d, mt, g, lueur, contre):
    """volume → couleur peinte"""
    dif = n @ L1; hl = np.clip(n @ H1, 0, 1) ** mt['dur'] * mt['spec']; t = .4 + .5 * dif - .12
    if mt['metal']:                                                       # bandes de reflet : ciel, horizon sombre, sol chaud
        a = n[..., 1] * .8 + n[..., 0] * .45; t += mt['metal'] * (.34 * np.exp(-((a + .5) / .2) ** 2) - .3 * np.exp(-((a - .08) / .13) ** 2) + .2 * np.exp(-((a - .5) / .16) ** 2))
    t += (.5 - U * .5 - V * .5) * .3 + (bruit(g + 1, 5, 4, 2.5, 40) - .5) * .5 * mt['grain'] * 1.3    # dégradé d'ensemble, taches de pinceau
    t -= .16 * np.exp(-d / 2.2)                                                                       # arêtes noircies
    if mt['emis'] >= .6: t = t * .55 + np.clip(flou(np.minimum(d, 34), 3) / 30, 0, 1) * .4 + .13 + (V - .5) * .12
    c = applique(mt['r'], np.clip(t, 0, 1)); c = c + hl[..., None] * (applique(mt['r'], np.full((1, 1), .97, 'f4')) * .9)
    r = np.clip(n @ L2 - .18, 0, 1) ** 1.6 * mt['rim'] * 1.5 * np.exp(-d / 9); c = ecran(np.clip(c, 0, 1), np.clip(r[..., None] * contre, 0, 1))
    return c

def tranche(m, e):
    """épaisseur vue en bas à droite"""
    r = m.copy()
    for i in range(1, e + 1): r = np.maximum(r, cv2.warpAffine(m, np.float32([[1, 0, i * .8], [0, 1, i]]), m.shape[::-1]))
    return r

def plein(m):
    """silhouette pleine : creux et fentes bouchés"""
    b = cv2.morphologyEx((np.pad(m, 40) > .5).astype('u1'), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))); f = b.copy(); cv2.floodFill(f, None, (0, 0), 1); return flou((b | (1 - f)).astype('f4'), 1.2)[40:-40, 40:-40]

DEF = dict(s=1., r=0., x=.5, y=.5, f=False, i=False, d=False, e=5, o=1., z=0., v=1.18, p=None, k=[], h=[])
def lire_couche(txt):
    p = txt.split(); o = dict(DEF, sym=p[0], mat='acier', k=[], h=[])
    for q in p[1:]:
        if q in MAT: o['mat'] = q
        elif q == 'f': o['f'] = True
        elif q in ('i', 'd'): o[q] = True
        elif q[0] == 'k' and ':' in q: a, b = q[1:].split(':'); o['k'].append(([int(z) for z in a.split(',')], b))
        elif q[0] == 'h' and ':' in q: a, b = q[1:].split(':'); a = a.split(','); o['h'].append((float(a[0]), float(a[1]), b))
        elif q[:2] == 'p:': o['p'] = q[2:]
        elif q[0] in 'srxyoezv': o[q[0]] = int(q[1:]) if q[0] == 'e' else float(q[1:] or 1)
        else: raise ValueError('option inconnue « %s » dans « %s »' % (q, txt))
    if o['s'] == 1. and 's1' not in txt: o['s'] = .96
    return o

def couche(img, o, g, ec):
    global ALPHA; lueur, contre, _ = ec
    if o['sym'][0] == '@':
        a = cv2.imread(os.path.join(RENDUS, o['sym'][1:] + '.png'), cv2.IMREAD_UNCHANGED)
        if a is None: raise FileNotFoundError('rendu à produire : ' + o['sym'])
        a = a.astype('f4') / 255; a[..., :3] = a[..., 2::-1] * a[..., 3:]; W = cv2.warpPerspective(a, matrice(o, a.shape[0]), (S, S), flags=cv2.INTER_AREA); m = W[..., 3]; C = W[..., :3] / np.maximum(m, 1e-3)[..., None]
        d = cv2.distanceTransform((m > .5).astype('u1'), cv2.DIST_L2, 5); C = np.clip(C * 1.06, 0, 1); lum = C @ np.array([.3, .59, .11], 'f4'); C = np.clip(lum[..., None] + (C - lum[..., None]) * o['v'], 0, 1)
        gx, gy = cv2.Sobel(flou(m, 2.5), cv2.CV_32F, 1, 0), cv2.Sobel(flou(m, 2.5), cv2.CV_32F, 0, 1); rim = np.clip(-(gx * L2[0] + gy * L2[1]) * 1.6, 0, 1) * np.exp(-d / 5); C = ecran(C, np.clip(rim[..., None] * contre * .8, 0, 1))
        corps = m; emis = 0
    else:
        src = masque(o['sym'])
        if o['p']: img = couche(img, dict(o, sym=o['sym'], mat=o['p'], p=None, k=[], h=[], plein=True, e=o['e'] and o['e'] + 2), g + 1, ec); o = dict(o, e=0, colle=True)
        if o.get('plein'): src = plein(src)
        H = matrice(o, 512); m = cv2.warpPerspective(src, H, (S, S), flags=cv2.INTER_AREA if o['s'] < 1.6 else cv2.INTER_LINEAR); mt = MAT[o['mat']]; emis = mt['emis']
        if emis >= 1 and o['mat'] == 'flamme': m = tord(m, g, 5, 6)
        zones = [(None, o['mat'])]
        if o['k'] or o['h']:
            lab = morceaux(src); qual = np.zeros((512, 512), 'f4'); yy, xx = np.mgrid[0:512, 0:512] / 512 - .5
            for i, (ks, mm) in enumerate(o['k']): qual[np.isin(lab, ks)] = i + 1; zones.append((i + 1, mm))
            for j, (ang, pos, mm) in enumerate(o['h']):
                i = len(o['k']) + j + 1; an = math.radians(ang); qual[(xx * math.cos(an) - yy * math.sin(an)) > pos] = i; zones.append((i, mm))
            qual = cv2.warpPerspective(cv2.dilate(qual, np.ones((3, 3))), H, (S, S), flags=cv2.INTER_NEAREST)
        C = np.zeros((S, S, 3), 'f4')
        for i, mm in zones:
            q = MAT[mm]; mi = m if i is None else m * (qual == i); h, d = volume(m if i is None else mi, q['profil'], q['R'] * max(.5, min(1.5, o['s']))); c = eclaire(normale(h, g, q['grain']), d, q, g, lueur, contre)
            C = c if i is None else np.where((qual == i)[..., None], c, C); emis = max(emis, q['emis'] * .6 if i else 0)
        corps = m
        if o['e'] and mt['emis'] < .9:
            t = tranche(m, o['e']); bord = np.clip(t - m, 0, 1); sombre = applique(mt['r'], np.full((S, S), .17, 'f4') + (bruit(g, 8) - .5) * .12); C = C * m[..., None] + (sombre + contre * .10) * bord[..., None]; corps = np.maximum(m, t); C = C / np.maximum(corps, 1e-3)[..., None]
    if o['z']: corps = flou(corps, o['z']); C = cv2.GaussianBlur(C, (0, 0), o['z'])
    corps = corps * o['o']
    if o.get('plein'): C = C * .8
    # ombre portée, cerne d'encre, lueur
    dec, fl = ((2.5, 3.5), 2.5) if o.get('colle') else ((7, 10), 7); omb = flou(cv2.warpAffine(corps, np.float32([[1, 0, dec[0]], [0, 1, dec[1]]]), (S, S)), fl); img = img * (1 - .62 * omb * (1 - min(emis, 1) * .8))[..., None]
    if ALPHA is not None: omb = omb * .55
    elif emis > .1:
        k = min(1, emis); lum = MAT[o['mat']]['r'][330] if o['sym'][0] != '@' else lueur; img = ecran(img, np.clip((flou(corps, 6)[..., None] * .55 + flou(corps, 20)[..., None] * .75) * lum * k, 0, 1))
    cerne = np.clip(flou(cv2.dilate(corps, np.ones((3, 3) if o.get('colle') else (5, 5))), 1.2), 0, 1); img = img * (1 - cerne[..., None] * (.55 if o.get('colle') else .82 if emis < .6 else .35))
    if ALPHA is not None: ALPHA = 1 - (1 - ALPHA) * (1 - corps) * (1 - cerne * .8) * (1 - omb * .6)
    a = np.clip(corps, 0, 1)[..., None]; return img * (1 - a) + np.clip(C, 0, 1) * a

# ───────────── décors du fond
def polaire(cx, cy): dx, dy = X - cx * S, Y - cy * S; return np.hypot(dx, dy) / S, np.arctan2(dy, dx)
def fond(nom, ec, g):
    lueur, contre, r = ec; rho, th = polaire(.5, .52); t = .2 + .3 * (bruit(g, 3, 5, 2.2, 38) - .5) + .1 * (bruit(g + 2, 14, 3, 4, 38) - .5); t += .26 * np.exp(-(((U - .34) ** 2 + (V - .3) ** 2) / .12)); plus = np.zeros((S, S), 'f4')
    if nom == 'halo': t += .5 * np.exp(-(rho / .34) ** 2)
    elif nom == 'rayons':
        a = np.sin(th * 9 + g) * .5 + np.sin(th * 17 + g * 2) * .35 + np.sin(th * 31) * .15; t += (.5 + .5 * a) * .42 * np.exp(-(rho / .55) ** 2) * lisse(.03, .2, rho) + .5 * np.exp(-(rho / .2) ** 2)
    elif nom == 'volute':
        a = np.sin(th * 3 + 9 * np.log(rho + .06) + (bruit(g, 4) - .5) * 5); t += (.5 + .5 * a) * .42 * np.exp(-(rho / .5) ** 2) + .24 * np.exp(-(rho / .18) ** 2)
    elif nom == 'fumee':
        b = tord(bruit(g + 4, 4, 5), g, 34); t = t * .6 + b ** 1.6 * .72 * (1 - .4 * V)
    elif nom == 'flammes':
        v = V + (bruit(g + 4, 5, 4) - .5) * .5; b = tord(bruit(g, 7, 4, .45, 0), g, 16); t = t * .7 + np.clip(lisse(.35, 1.1, v) * (.55 + .8 * b), 0, 1) * .8
    elif nom == 'cristal':
        p = np.random.default_rng(g).random((26, 2)) * S; D = np.stack([np.hypot(X - a, (Y - b) * .7 + (X - a) * .35) for a, b in p]); i = D.argmin(0); D.sort(0); t = t * .75 + np.random.default_rng(g + 1).random(26).astype('f4')[i] * .38 + .22 * np.exp(-(D[1] - D[0]) / 2.5) + .2 * np.exp(-(rho / .3) ** 2)
    elif nom == 'sol':
        hor = .6; prof = np.clip((V - hor) / (1 - hor), 0, 1); u = (U - .5) / (.35 + prof * .9); f = np.abs(bruit(g, 5, 4) - .5); u = bruit(g + 6, 6, 4, 2.6, 0); t += np.where(V > hor, .12 * (u - .5) + .2 * prof - .1, .3 * np.exp(-((V - hor) / .16) ** 2)); plus = np.where(V > hor - .02, np.exp(-np.abs(tord(bruit(g + 9, 5, 2, 1.6, 0), g, 12) - .5) / .02) * .75, 0) * lisse(.6, .7, V)
    elif nom == 'vitesse':
        b = bruit(g, 16, 2, 11, -32); t += (b - .45) * .55 + .24 * np.exp(-(rho / .34) ** 2)
    elif nom == 'pluie':
        b = bruit(g, 20, 2, 9, 68); t += np.clip(b - .55, 0, 1) * .9 + .2 * (1 - V)
    elif nom == 'runes':
        yy = (V - .55) * 1.25; q = np.hypot(U - .5, yy); an = np.arctan2(yy, U - .5); plus = np.exp(-((q - .43) / .007) ** 2) + np.exp(-((q - .335) / .006) ** 2) + np.exp(-((q - .383) / .02) ** 2) * (np.sin(an * 24 + np.sin(an * 7) * 3) > .35) * .8; t += .4 * np.exp(-(rho / .3) ** 2)
    elif nom == 'nuit': t = t * .55 + .36 * np.exp(-(rho / .3) ** 2)
    elif nom != 'nu': raise ValueError('décor inconnu : ' + nom)
    t *= 1 - .75 * lisse(.42, .78, np.hypot(U - .47, V - .46)); c = applique(r, np.clip(t, 0, 1)); return ecran(c, np.clip(plus[..., None] * lueur * .85, 0, 1)) if plus.any() else c

# ───────────── effets de premier plan
def trait_lumiere(img, pts, l, coul, coeur=1.):
    a = np.zeros((S, S), 'f4'); P = (np.array(pts) * 16).astype('i4')
    for i in range(len(P) - 1): cv2.line(a, P[i].tolist(), P[i + 1].tolist(), 1., max(1, int(round(l * (1 - .6 * i / len(P))))), cv2.LINE_AA, 4)
    return ecran(img, np.clip(flou(a, l * 2.2)[..., None] * coul * 1.5 + (flou(a, .7) * coeur)[..., None], 0, 1))
def croissant(cx, cy, R, a0, a1, ep, biais=.5):
    """arc effilé : la trace d'une lame"""
    dx, dy = X - cx * S, Y - cy * S; q = np.hypot(dx, dy) / S; an = np.degrees(np.arctan2(dy, dx)); u = ((an - a0) % 360) / ((a1 - a0) % 360 or 360); f = np.where(u <= 1, np.sin(np.clip(u, 0, 1) ** biais * math.pi), 0); e = ep * f + 1e-5; w = (q - R) / e
    return np.where(u <= 1, np.clip(1 - np.abs(w), 0, 1) ** .7 * (f > .02), 0).astype('f4'), np.clip(1 + w, 0, 2)
def etoile(img, x, y, r, coul):
    dx, dy = np.abs(X - x * S), np.abs(Y - y * S); a = np.exp(-(dx * dy) / (r * .55) - (dx + dy) / r) + np.exp(-(dx ** 2 + dy ** 2) / (r * .35) ** 2); return ecran(img, np.clip(a[..., None] * (coul * .5 + .5), 0, 1))
def points(img, rg, n, coul, rmin, rmax, zone=lambda r: (r.random(), r.random()), traine=0, ang=-60, clair=1.):
    a = np.zeros((S, S), 'f4')
    for _ in range(n):
        x, y = zone(rg); r = rg.uniform(rmin, rmax); an = math.radians(ang + rg.normal(0, 14)); L = traine * rg.uniform(.4, 1); p = (int(x * S * 16), int(y * S * 16)); q = (int((x * S + math.cos(an) * L) * 16), int((y * S + math.sin(an) * L) * 16)); cv2.line(a, p, q, float(rg.uniform(.55, 1)), max(1, int(r * 2)), cv2.LINE_AA, 4)
    return ecran(img, np.clip(flou(a, rmax * 2.4)[..., None] * coul * 1.6 + flou(a, .6)[..., None] * (coul * .45 + .55) * clair, 0, 1))
def effet(img, nom, ec, g):
    lueur, contre, _ = ec; rg = np.random.default_rng(g + zlib.crc32(nom.encode())); bords = lambda r: (lambda a, q: (.5 + math.cos(a) * q, .5 + math.sin(a) * q))(r.uniform(0, 6.28), r.uniform(.3, .56)); base, _, var = nom.partition(':')
    if base == 'etincelles': return points(img, rg, 15, hexa('#ffc46b'), .7, 1.7, bords, 13, var and float(var) or -55)
    if base == 'braises': return points(img, rg, 20, hexa('#ff8a32'), .7, 2., lambda r: (r.random(), r.uniform(.1, .95)), 5, -80)
    if base == 'neige': return points(img, rg, 22, hexa('#cfeefa'), .7, 2.1, bords)
    if base == 'poussiere': return points(img, rg, 24, lueur, .6, 1.8, bords)
    if base == 'pluie': return points(img, rg, 20, hexa('#bfe6ee'), .5, .9, lambda r: (r.random(), r.random()), 26, 68, .7)
    if base == 'lueur':
        x, y = (float(z) for z in var.split(',')) if var else (.3, .27); return etoile(img, x, y, 13, lueur)
    if base == 'gouttes':
        m = np.zeros((S, S), 'f4')
        for _ in range(13):
            x, y = bords(rg); r = rg.uniform(1.5, 5.5); an = math.atan2(y - .5, x - .5)
            for j in range(4): cv2.circle(m, (int((x * S - math.cos(an) * j * r * .9) * 16), int((y * S - math.sin(an) * j * r * .9) * 16)), int(r * (1 - j * .25) * 16), 1., -1, cv2.LINE_AA, 4)
        mt = MAT['venin' if var == 'venin' else 'eau' if var == 'eau' else 'sang']; h, d = volume(m, 'bombe', 6); c = eclaire(normale(h, g, .05), d, mt, g, lueur, contre); k = flou(cv2.dilate(m, np.ones((3, 3))), 1)[..., None] * .7; img = img * (1 - k); return img * (1 - m[..., None]) + c * m[..., None]
    if base == 'eclats':
        m = np.zeros((S, S), 'f4')
        for _ in range(11):
            x, y = bords(rg); an = math.atan2(y - .5, x - .5) + rg.normal(0, .3); L, l = rg.uniform(8, 21), rg.uniform(2.5, 6); c, s = math.cos(an), math.sin(an); P = np.array([[L, 0], [0, l], [-L * .5, l * .3], [-L * .3, -l]]) @ np.array([[c, s], [-s, c]]) + [x * S, y * S]; cv2.fillPoly(m, [(P * 16).astype('i4')], 1., cv2.LINE_AA, 4)
        mt = MAT[var or 'pierre']; h, d = volume(m, 'arete', 10); c = eclaire(normale(h, g, .1), d, mt, g, lueur, contre); k = flou(cv2.dilate(m, np.ones((3, 3))), 1)[..., None] * .7; img = img * (1 - k); return img * (1 - m[..., None]) + c * m[..., None]
    if base == 'eclairs':
        for _ in range(3):
            a = rg.uniform(0, 6.28); p = np.array([.5 + math.cos(a) * .62, .5 + math.sin(a) * .62]) * S; q = np.array([.5, .5]) * S + rg.normal(0, 30, 2); n = 9; P = [p + (q - p) * i / n + rg.normal(0, 9, 2) * (0 < i < n) for i in range(n + 1)]; img = trait_lumiere(img, P[:rg.integers(6, 9)], 3, lueur)
        return img
    if base in ('entaille', 'entailles', 'tour'):
        # entaille = arc devant l'objet ; var = angle de départ
        a0 = float(var) if var else -200
        for i in range(3 if base == 'entailles' else 1):
            cx, cy, R = .52 + i * .1, .56 + i * .09, .41 if base != 'tour' else .43; m, w = croissant(cx, cy, R, a0, a0 + (330 if base == 'tour' else 175), .1 if base != 'entailles' else .055)
            q = np.hypot(X - cx * S, Y - cy * S) / S; T = np.random.default_rng(g + i).random(256).astype('f4'); fil = np.interp(q * 520 % 255, np.arange(256), flou(T[None], 1.1)[0]).astype('f4')      # filets dans la traînée
            corps = m * lisse(.1, 1.75, w) * (.35 + 1.1 * fil); vif = m * lisse(1.45, 1.75, w)
            img = ecran(img * (1 - .2 * m[..., None]), np.clip(flou(m, 7)[..., None] * lueur * .45 + corps[..., None] * (lueur * .8 + contre * .2) * .8 + vif[..., None] * .75, 0, 1))
        return img
    raise ValueError('effet inconnu : ' + nom)

def pinceau(img, r=2):
    """filtre de Kuwahara : chaque touche prend la couleur du quadrant le plus uni"""
    k = 2 * r + 1; g = img @ np.array([.3, .59, .11], 'f4'); m = cv2.blur(img, (r + 1, r + 1)); mg = cv2.blur(g, (r + 1, r + 1)); v = cv2.blur(g * g, (r + 1, r + 1)) - mg * mg; q = r / 2; best = None
    for dx in (-q, q):
        for dy in (-q, q):
            A = np.float32([[1, 0, dx], [0, 1, dy]]); vi = cv2.warpAffine(v, A, g.shape[::-1], borderMode=cv2.BORDER_REPLICATE); mi = cv2.warpAffine(m, A, g.shape[::-1], borderMode=cv2.BORDER_REPLICATE)
            if best is None: best, out = vi, mi
            else: s = vi < best; best = np.where(s, vi, best); out = np.where(s[..., None], mi, out)
    return out

def teinte(recette):
    """zones à teindre du rendu 3D d'une recette, en gris : 1 = première couleur, 0 = seconde, .5 = laisser tel quel"""
    for q in recette.split(';')[1:]:
        if q.strip()[0] == '@':
            o = lire_couche(q); a = cv2.imread(os.path.join(RENDUS, o['sym'][1:].replace('.neutre', '') + '.masque.png'), cv2.IMREAD_UNCHANGED).astype('f4') / 255; t = .5 + .5 * (a[..., 2] - a[..., 1]) * a[..., 3]
            return (cv2.warpPerspective(t, matrice(o, t.shape[0]), (S, S), flags=cv2.INTER_AREA, borderValue=.5) * 255 + .5).astype('u1')
def peindre(recette, cle=''):
    """recette → image uint8 S×S, RGB, ou RVBA si l'école est « vide » (« vide:220x160 » recadre au centre)"""
    global ALPHA
    p = [q.strip() for q in recette.split(';')]; ecole, _, decor = p[0].partition(':'); ec = ECOLES[ecole]; g = zlib.crc32((cle or recette).encode()) % 9973; vide = ecole == 'vide'; ALPHA = np.zeros((S, S), 'f4') if vide else None; img = fond('nu' if vide else decor or 'halo', ec, g)
    for q in p[1:]:
        if q[0] == '+':
            for e in q.replace('+', ' ').split(): img = effet(img, e, ec, g)
        elif q: img = couche(img, lire_couche(q), g, ec)
    img = np.clip(img, 0, 1).astype('f4'); img = img * .35 + pinceau(img, 4) * .65
    vig = 1 - (0 if vide else .5) * lisse(.44, .76, np.hypot(U - .48, V - .48)); img = img * vig[..., None]
    n = flou(img, 1.4); img = np.clip(img + (img - n) * .75, 0, 1); lum = (img @ np.array([.3, .59, .11], 'f4'))[..., None]; img = np.clip(lum + (img - lum) * 1.1, 0, 1); img = img + (img * img * (3 - 2 * img) - img) * .35
    if vide:
        im = (np.dstack([np.clip(img, 0, 1), np.clip(ALPHA, 0, 1)]) * 255 + .5).astype('u1'); l, h = (int(z) for z in (decor or '256x256').split('x')); return im[(S - h) // 2:(S + h) // 2, (S - l) // 2:(S + l) // 2].copy()
    # liseré discret : arête claire en haut à gauche, sombre en bas à droite
    b = np.minimum(np.minimum(X, Y), np.minimum(S - 1 - X, S - 1 - Y)); img = img * np.where(b < 3, .35, 1)[..., None]; lis = ((b >= 3) & (b < 5)) * np.where(np.minimum(X, Y) < np.minimum(S - X, S - Y), .17, -.10); img = img + lis[..., None] * np.array([1, .92, .74], 'f4')
    return (np.clip(img, 0, 1) * 255 + .5).astype('u1')
