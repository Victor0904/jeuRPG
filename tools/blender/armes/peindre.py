"""PEINTRE : habille les cartes cuites par forge.py comme un peintre de textures (rampes de couleur, coups de brosse,
arêtes usées, creux assombris, gravures) et écrit l'atlas partagé d'un type : <type>_c, _n, _orm et _e (.webp, 1024).

python tools/blender/armes/peindre.py <type> [...]      ORM : R occlusion, G rugosité, B métal.
"""
import json, os, sys, time
import numpy as np
from PIL import Image
import motifs

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
SORTIE = os.path.join(RACINE, 'public', 'assets', 'equipement', 'armes'); TRAVAIL = os.path.join(RACINE, 'assets-src', 'rendus', 'armes', '_travail')
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], 'f4') / 255
rampe = lambda *h: np.array([hexa(x) for x in h])
pas = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mel = lambda a, b, t: a + (b - a) * (t[:, None] if np.ndim(a) > 1 or np.ndim(b) > 1 or len(np.shape(b)) == 1 and np.shape(b)[0] == 3 else t)

# ───────────── Bruits : volumes périodiques échantillonnés en 3D (aucune couture)
def _volumes():
    f = os.path.join(TRAVAIL, 'bruits.npz')
    if os.path.exists(f): d = np.load(f); return d['nuage'], d['cell']
    n = 128; r = np.random.default_rng(7); k = np.fft.fftfreq(n) * n; q = np.sqrt(k[:, None, None] ** 2 + k[None, :, None] ** 2 + k[None, None, :] ** 2)
    a = np.where((q >= 3) & (q < 50), q + 1e-9, np.inf) ** -2.35; v = np.fft.ifftn(np.fft.fftn(r.standard_normal((n, n, n))) * a).real
    v = np.argsort(np.argsort(v.ravel())).reshape(v.shape) / v.size  # histogramme aplati 0..1
    g = 7; p = (np.stack(np.meshgrid(*[np.arange(g)] * 3, indexing='ij'), -1) + r.random((g, g, g, 3))) / g
    x = (np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing='ij'), -1) + .5) / n; c = (x * g).astype(int); d1 = np.full((n, n, n), 9.); d2 = d1.copy()
    for o in np.ndindex(3, 3, 3):
        i = c + np.array(o) - 1; w = np.floor(i / g); j = i - (w * g).astype(int); d = np.linalg.norm(p[j[..., 0], j[..., 1], j[..., 2]] + w - x, axis=-1) * g
        d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    os.makedirs(TRAVAIL, exist_ok=True); np.savez(f, nuage=v.astype('f4'), cell=np.stack([d1, d2 - d1], -1).astype('f4')); return _volumes()
NUAGE, CELL = _volumes()

def tri(vol, P):
    n = vol.shape[0]; X = P * n; i = np.floor(X).astype('i4'); f = (X - i).astype('f4'); i %= n; j = (i + 1) % n; s = 0
    if vol.ndim > 3: f = f[..., None]
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                s = s + vol[(j if a else i)[:, 0], (j if b else i)[:, 1], (j if c else i)[:, 2]] * w
    return s

class C:
    """Points à peindre : position, normale, occlusion, arêtes… et brosses associées."""
    def __init__(s, **k): s.__dict__.update(k)
    def nuage(s, f, sx=1, sy=1, sz=1, o=0): return tri(NUAGE, s.P * np.array([f * sx, f * sy, f * sz], 'f4') * .2 + o * .137 + s.p[:, None] * 3.7)
    def cell(s, f, o=0, sy=1): return tri(CELL, s.P * np.array([f, f * sy, f], 'f4') / 7 + o * .31 + s.p[:, None] * 2.3)
    def garde(s, m): return C(**{k: (v[m] if isinstance(v, np.ndarray) else v) for k, v in s.__dict__.items()})

def teinte(R, v):
    v = np.clip(v, 0, 1) * (len(R) - 1); i = np.minimum(v.astype(int), len(R) - 2); return mel(R[i], R[i + 1], (v - i))

LUM = np.array([.30, .62, .72], 'f4')
def modele(c, g=.24, lum=.24, ao=.6, creux=.34, nuage=.2, etire=1.):
    """Valeur 0..1 commune à toutes les matières : dégradé, lumière peinte par plans, occlusion, grands coups de brosse."""
    N = c.N; l = np.abs(N[:, 0]) * LUM[0] + N[:, 1] * LUM[1] * .75 + N[:, 2] * LUM[2]
    return .47 + g * (c.g - .5) + lum * (l - .12) + nuage * (c.nuage(9, 1, etire, 1) - .5) * 1.6 - ao * (1 - c.ao) - creux * (1 - c.cav)

# ───────────── Matières : renvoient couleur, rugosité, métal, relief (m), émission
def metal(R, rug=.36, met=.72, usure=.4, rouille=0., coups=.3, grain=1.):
    R = rampe(*R)
    def f(c):
        n = len(c.P); v = modele(c, nuage=.13, etire=.3 + .5 * (1 - grain), lum=.32); br = c.nuage(34, 1, .16, 1, 3); fin = c.nuage(90, 1, .12, 1, 5)
        v += grain * (.13 * (br - .5) * 2 + .05 * (fin - .5) * 2)
        v += (.05 + .10 * grain) * pas(.72, .9, np.sin((c.P[:, 1] * 2.1 + c.P[:, 2] * 3.6 + c.P[:, 0] * 4.4 + c.nuage(5, o=2) * .16) * 6.283 * 1.7))            # reflets obliques peints
        ar = pas(.2, .62, c.arete) * (.45 + .8 * c.nuage(40, o=7)); v += usure * ar + .26 * pas(.03, .16, c.ride) * (.3 + c.nuage(30, 1, .3, 1, 8)) * pas(.5, .8, c.cav)
        h = .00035 * (c.nuage(26, o=9) - .5); d = c.cell(30, 4)[:, 0]
        if coups: k = pas(.42, .1, d) * pas(.45, .7, c.nuage(12, o=11)); v -= .10 * coups * k; h -= .0011 * coups * k                 # martelage
        ray = pas(.965, .995, c.nuage(150, .25, .05, 1, 13)) * coups; v += .16 * ray; h -= .0002 * ray
        rgb = teinte(R, v); ch = (c.nuage(5, o=15) - .5)[:, None]; rgb = rgb * (1 + ch * np.array([.10, .0, -.12], 'f4'))
        r = rug + .22 * (1 - c.cav) + .12 * (br - .5) - .1 * ar; m = np.full(n, met, 'f4')
        if rouille:
            k = pas(.5, .74, c.nuage(17, o=21) * .75 + .5 * (1 - c.cav) + .25 * (1 - c.ao) + .22 * c.nuage(70, o=23) - (1 - rouille) * .5) * (1 - .75 * pas(.35, .7, c.arete) * (c.nuage(60, o=2) > .35))
            rr = teinte(rampe('#24120a', '#4d2413', '#80401c', '#a8602c'), .2 + .75 * c.nuage(48, o=25) - .2 * (1 - c.ao)); rgb = mel(rgb, rr, k * .9); r = r + (.88 - r) * k; m *= 1 - .85 * k; h += .0004 * k * c.nuage(110, o=27)
        return rgb, r, m, h, None
    return f

def cuir(R, laniere=0., piqure=False):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.1, nuage=.24); gr = c.cell(170, 1)[:, 1]; h = .00022 * pas(0, .3, gr); v += .05 * (gr - .4) + .1 * (c.nuage(60, o=3) - .5)
        if laniere:
            a = np.arctan2(c.P[:, 2], np.abs(c.P[:, 0])) / 6.283; t = (c.P[:, 1] / laniere + a * 1.6) % 1; b = np.minimum(t, 1 - t)
            v += .20 * (t - .5) - .42 * pas(.13, .0, b); h += .0016 * pas(0, .22, b) * (.55 + .45 * t)
        v += .34 * pas(.2, .6, c.arete) * c.nuage(30, o=5) * 1.3; u = pas(.62, .82, c.nuage(22, o=8)) * .10; rgb = teinte(R, v + u)
        return rgb, .74 - .16 * u * 4 + .1 * (1 - c.cav), np.zeros(len(v), 'f4'), h, None
    return f

def bois(R, fil=1.):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.12, nuage=.16); w = c.nuage(7, 1, .3, 1, 2); an = np.abs(((c.P[:, 0] * .7 + c.P[:, 2]) * 95 + w * 7) % 1 - .5) * 2; fi = c.nuage(80, 1.2, .07, 1.2, 4)
        v += fil * (.13 * (an - .5) + .26 * (fi - .5)); cr = pas(.33, .2, fi) * fil; v -= .22 * cr; nd = c.cell(5.5, 6, .5)[:, 0]; v -= .16 * pas(.24, .08, nd)
        v += .36 * pas(.22, .6, c.arete) * (.3 + c.nuage(38, o=9)); return teinte(R, v), .78 - .08 * an, np.zeros(len(v), 'f4'), .0007 * fil * (fi - .5) - .0005 * cr, None
    return f

def pierre(R, eclat=1., met=0., rug=.86):
    R = rampe(*R)
    def f(c):
        d = c.cell(16, 2); v = modele(c, nuage=.2, g=.16); fc = c.nuage(20, o=4); v += .16 * (fc - .5) + .16 * (c.nuage(75, o=6) - .5) + .10 * (d[:, 0] - .45)
        k = pas(.10, .02, d[:, 1]) * pas(.5, .65, c.nuage(8, o=9)); v -= .3 * k * eclat; ar = pas(.2, .55, c.arete) * (.2 + 1.1 * c.nuage(26, o=5)); v += .46 * ar * eclat
        return teinte(R, v), rug - .1 * ar, np.full(len(v), met, 'f4'), .0016 * eclat * (fc - .5) - .0012 * k + .0008 * (d[:, 0] - .5), None
    return f

def email(R, rug=.3, eclats=.5):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.26, nuage=.15, ao=.55); v += .09 * (c.nuage(28, o=3) - .5) + .28 * pas(.3, .7, c.arete); k = pas(.93, .97, c.nuage(24, o=6) + .2 * pas(.3, .7, c.arete)); rgb = mel(teinte(R, v), np.array([.45, .42, .38], 'f4'), k * eclats)
        return rgb, rug + .3 * k + .08 * c.nuage(40, o=9), np.full(len(v), .15, 'f4') + .4 * k, -.0004 * k, None
    return f

def tissu(R):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.3, nuage=.3) + .14 * (np.sin(c.P[:, 2] * 260 + c.nuage(9) * 9) * .5) + .2 * pas(.3, .7, c.arete) - .06; tr = np.sin(c.P[:, 1] * 2600) * np.sin(c.P[:, 2] * 2600)
        return teinte(R, v + .03 * tr), np.full(len(v), .9, 'f4'), np.zeros(len(v), 'f4'), .0002 * tr, None
    return f

def gemme(R, em=0., rug=.1):
    """Pierre peinte : sombre côté lumière, embrasée à l'opposé, éclat blanc net sur la facette éclairée."""
    R = rampe(*R)
    def f(c):
        N = c.N; l = np.abs(N[:, 0]) * .45 + N[:, 1] * .7 - N[:, 2] * .35; v = .5 - .42 * l + .30 * (c.nuage(38, o=2) - .5) + .16 * (c.g - .5); ve = pas(.07, .0, c.cell(42, 5)[:, 1]); v += .16 * ve
        s = pas(.72, .93, l) * .7 + .3 * pas(.55, .95, c.arete); rgb = mel(teinte(R, v), R[-1], np.clip(s, 0, 1) * .8); e = None
        if em: e = teinte(R, v * .95 + .25 * s) * (em * (.22 + .85 * np.clip(v + .35 * s, 0, 1)))[:, None]
        return rgb, np.full(len(v), rug, 'f4') + .1 * ve, np.full(len(v), .05, 'f4'), -.0003 * ve, e
    return f

def energie(R, em=1., veines=0.):
    """Matière lumineuse : cœur clair, bords plus saturés."""
    R = rampe(*R)
    def f(c):
        v = .36 + .55 * (c.nuage(16, o=1) - .5) + .3 * (c.nuage(50, 1, .4, 1, 3) - .5) + .16 * np.abs(c.N[:, 0]) - .2 * (1 - c.cav); rgb = teinte(R, v)
        return rgb * .5, np.full(len(v), .45, 'f4'), np.zeros(len(v), 'f4'), .0004 * (c.nuage(40, o=8) - .5), rgb * em
    return f

def fissure(base, R, f0=11., larg=.075, em=1., prof=.0022, seuil=.42, sy=.6):
    """Roche, chitine ou cristal sombre parcouru de fentes incandescentes."""
    R = rampe(*R)
    def f(c):
        rgb, r, m, h, _ = base(c); q = C(**{**c.__dict__, 'P': c.P + (c.nuage(22, o=31)[:, None] - .5) * .03}); d = q.cell(f0, 3, sy)[:, 1]; w = larg * pas(seuil - .12, seuil + .25, c.nuage(5.5, o=33) + .1)
        k = pas(1, .25, d / np.maximum(w, 1e-4)) * (w > .004); lu = pas(3.6, .6, d / np.maximum(w, 1e-4)) * (w > .004) * (1 - k); e = teinte(R, .35 + .65 * pas(.9, .1, d / np.maximum(w, 1e-4)))
        rgb = mel(rgb, e, k); rgb = rgb + (R[1] * .42)[None] * lu[:, None]; return rgb, r, m * (1 - k), h - prof * k, e * k[:, None] * em + (R[1] * .30 * em)[None] * lu[:, None]
    return f

def os_(R):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.3, nuage=.18, ao=.75, creux=.5) + .16 * (c.nuage(55, 1, .12, 1, 4) - .5) + .08; k = pas(.07, .015, c.cell(13, 5, .35)[:, 1]) * pas(.45, .62, c.nuage(9, o=8)); v -= .34 * k; v += .22 * pas(.25, .6, c.arete)
        return teinte(R, v), np.full(len(v), .6, 'f4'), np.zeros(len(v), 'f4'), -.0008 * k + .0004 * (c.nuage(40, o=9) - .5), None
    return f

def nacre(R):
    R = rampe(*R)
    def f(c):
        v = modele(c, g=.2, nuage=.2) + .1; t = c.nuage(10, o=3) * 6.283 + c.N[:, 1] * 2; ir = np.stack([np.sin(t), np.sin(t + 2.1), np.sin(t + 4.2)], 1) * .06; st = np.abs((c.g * 22) % 1 - .5) * 2; v += .1 * (st - .5) + .2 * pas(.3, .6, c.arete)
        return teinte(R, v) + ir, np.full(len(v), .24, 'f4'), np.full(len(v), .2, 'f4'), .0007 * st, None
    return f

def papier(R):
    R = rampe(*R)
    def f(c):
        s = np.abs((c.P[:, 0] + c.P[:, 2] * .02) * 520 % 1 - .5) * 2; v = modele(c, g=.05, nuage=.2, ao=.7) + .22 * (s - .5) + .12
        return teinte(R, v), np.full(len(v), .92, 'f4'), np.zeros(len(v), 'f4'), .0003 * s, None
    return f

def plume(R, barbes=30):
    """Barbes obliques de part et d'autre du rachis ; e = distance au rachis."""
    R = rampe(*R)
    def f(c):
        b = np.sin((c.g * barbes - c.e * barbes * .15) * 6.283 / 2 + c.nuage(30) * 2) * .5; v = modele(c, g=.5, nuage=.15) + .13 * b + .25 * pas(.16, .05, c.e) + .06
        return teinte(R, v), np.full(len(v), .7, 'f4'), np.zeros(len(v), 'f4'), .0004 * b, None
    return f

ACIER = ('#10151c', '#303b46', '#64727d', '#a3b0b7', '#f2f8f8'); NOIR = ('#07080b', '#14171d', '#272c34', '#4a525d', '#a5b0ba'); OR = ('#270f05', '#6b360e', '#bd8026', '#ecbb4c', '#fff6c4')
OBS = ('#050406', '#0f0d11', '#1e1b22', '#3a3540', '#8d8794'); CHITINE = ('#060507', '#151016', '#2a1f2b', '#4d3a4c', '#a892a0'); IVOIRE = ('#3a2a1c', '#7d6545', '#bfa67c', '#e8dabb', '#fffaea')
MATIERES = {
    'fer': metal(('#0f0d0c', '#2d2927', '#56514c', '#857e75', '#cfc8ba'), .56, .6, .42, .62, .9), 'fil_fer': metal(('#1c1a19', '#4a4643', '#7b756e', '#aca599', '#ece6d8'), .46, .65, .5, .4, .9),
    'fer_noir': metal(('#0b0a0a', '#1d1b1b', '#35322f', '#5a544d', '#a1988a'), .6, .55, .4, .25, .9),
    'acier': metal(ACIER, coups=.35), 'fil': metal(('#28323b', '#5d6c78', '#97a7b1', '#d2dee2', '#ffffff'), .24, .78, .35, 0, .25), 'acier_clair': metal(('#222a33', '#566470', '#8f9ea8', '#c9d5da', '#ffffff'), .28, coups=.2),
    'acier_noir': metal(NOIR, .42, .62, .5, 0, .4), 'acier_bleui': metal(('#081019', '#17293d', '#2a4a69', '#54809f', '#b9dcec'), .3, .7, .45, 0, .25), 'acier_rouge': metal(('#120607', '#34100f', '#66201b', '#a14a36', '#eeb596'), .36, .62, .45, 0, .3),
    'acier_vert': metal(('#07100d', '#14302a', '#28564a', '#558b75', '#bfe3cf'), .34, .66, .45, 0, .3),
    'argent': metal(('#1a1d24', '#474e58', '#868f98', '#c5cdd0', '#ffffff'), .28, .74, .4, 0, .25, .5), 'laiton': metal(('#1c0f07', '#4e3012', '#8d6428', '#c9963f', '#f8e09a'), .4, .7, .42, 0, .5, .45),
    'or': metal(OR, .27, .74, .4, 0, .3, .35), 'or_rose': metal(('#260c08', '#652a1c', '#ae6040', '#e2a077', '#ffe8d0'), .28, .74, .4, 0, .2), 'cuivre': metal(('#1d0a06', '#522012', '#93482a', '#cc7f50', '#fbd2a8'), .4, .7, .42, 0, .5), 'bronze': metal(('#140d08', '#3b2817', '#6c4c29', '#a27c45', '#e4c88d'), .46, .66, .42, .0, .7),
    'or_blanc': metal(('#33200f', '#7c5a30', '#c4a266', '#efdcae', '#fffdf0'), .26, .7, .4, 0, .2, .35),
    'cuir_brun': cuir(('#150b06', '#38210f', '#6b4a2f', '#94704b', '#d3b083')), 'cuir_noir': cuir(('#080606', '#191413', '#322825', '#574842', '#9a867a')), 'cuir_rouge': cuir(('#170505', '#44100d', '#7c2219', '#ab4a33', '#e39b78')), 'cuir_bleu': cuir(('#06090f', '#121f30', '#24405c', '#446a88', '#97bccd')),
    'cuir_vert': cuir(('#080b06', '#1b2714', '#364a26', '#5d7443', '#a7ba83')), 'cuir_violet': cuir(('#0b060e', '#24142b', '#452a50', '#6d4b78', '#b496b8')),
    'lanieres_brun': cuir(('#150b06', '#3c2413', '#73502f', '#a07a50', '#dcbb8c'), .021), 'lanieres_noir': cuir(('#070606', '#1a1615', '#352c29', '#5d4f49', '#a3907f'), .021), 'lanieres_rouge': cuir(('#160405', '#4a110f', '#86251c', '#b7523a', '#eba884'), .019),
    'lanieres_bleu': cuir(('#060a10', '#142338', '#294867', '#4c7694', '#a4c9d6'), .02), 'lanieres_ivoire': cuir(('#3a2918', '#7a6040', '#b89c70', '#dfcca2', '#fff6dc'), .018), 'lanieres_vert': cuir(('#080c07', '#1d2b17', '#3a5230', '#647d4c', '#b2c592'), .02), 'lanieres_violet': cuir(('#0b060e', '#2a1733', '#4f305c', '#7b5587', '#c3a5c6'), .02),
    'bois_brun': bois(('#120a05', '#33200f', '#5f4022', '#8d683c', '#caa269')), 'bois_clair': bois(('#22150a', '#57391d', '#8d6536', '#bd9358', '#ecd097')), 'bois_noir': bois(('#080504', '#1b120d', '#352419', '#5a4231', '#9b7d5f')), 'bois_gris': bois(('#14110e', '#3a332b', '#665b4d', '#968a77', '#cfc4ac')), 'bois_rouge': bois(('#150604', '#40150d', '#712d1a', '#a1553a', '#dba27c')), 'bois_blanc': bois(('#352a1e', '#776650', '#b5a386', '#dccfb4', '#fffaea'), .6),
    'corde': cuir(('#22180c', '#5a4425', '#927445', '#bfa26d', '#ecd9a9'), .009), 'corde_arc': cuir(('#2a2115', '#6b5a3e', '#a69372', '#d3c4a2', '#fff6dc'), .006),
    'pierre': pierre(('#15130f', '#3b362f', '#69614f', '#978d78', '#d6ccb4')), 'ardoise': pierre(('#090b0d', '#1c2125', '#363e45', '#5d6870', '#a9b6ba')), 'marbre': pierre(('#3b352c', '#80776a', '#b9b0a0', '#dcd6c8', '#ffffff'), .6, rug=.5),
    'email_bleu': email(('#050c1a', '#0f2a4a', '#1e5480', '#3f86b4', '#a9def0')), 'email_rouge': email(('#190405', '#4c0d0f', '#8c1f1b', '#c24a33', '#f5ab83')), 'email_vert': email(('#04120d', '#0d3428', '#1f6148', '#4c9670', '#b6e8bf')), 'email_blanc': email(('#5e4c34', '#ad986f', '#e6d6b0', '#fbf3dd', '#ffffff'), .34, 0.),
    'email_noir': email(('#050506', '#101116', '#20232b', '#3e444f', '#99a4ae')), 'email_violet': email(('#0c0613', '#28153a', '#4b2c62', '#7a5390', '#cfaed8')), 'email_turquoise': email(('#04110f', '#0c342f', '#1d6358', '#45998a', '#b4ecd9')),
    'tissu_rouge': tissu(('#170405', '#4a0f0e', '#8b231b', '#b9503a', '#eaa384')), 'tissu_bleu': tissu(('#050a14', '#122844', '#254d74', '#4b7ea2', '#a9d2e2')), 'tissu_vert': tissu(('#070c06', '#1d2e16', '#3c5729', '#678447', '#b9cf8f')), 'tissu_violet': tissu(('#0c0611', '#2b1638', '#51305f', '#7f578b', '#c9a8cd')), 'tissu_ocre': tissu(('#1d1006', '#56340f', '#98661f', '#c99a47', '#f2d899')), 'tissu_gris': tissu(('#0f0d0b', '#322c26', '#5f564b', '#8d8272', '#cabfa8')),
    'os': os_(('#241708', '#66492a', '#a98a5e', '#dcc79e', '#fff6dd')), 'corne': os_(('#0c0806', '#2e2119', '#604a38', '#a08568', '#e6d2ae')), 'corne_noire': os_(('#060506', '#171317', '#302830', '#5c4f58', '#b0a2a4')), 'bois_cerf': os_(IVOIRE), 'ecorce': bois(('#0b0704', '#25180d', '#4a3420', '#775a3a', '#b59468'), 1.7),
    'nacre': nacre(('#3b2a33', '#8d707c', '#cdb2b4', '#f1e0d8', '#ffffff')), 'corail': os_(('#2c0a0d', '#79242a', '#bd5048', '#e88d73', '#ffd9bd')), 'papier': papier(('#2e2010', '#7d6540', '#bfa878', '#e4d3a6', '#fff8de')), 'chitine': os_(CHITINE),
    'plume_blanche': plume(('#4d4235', '#968a78', '#cfc6b4', '#f0eadc', '#ffffff')), 'plume_brune': plume(('#160d07', '#43301e', '#7c5f3f', '#b3946a', '#ecd9b0')), 'plume_rouge': plume(('#1d0506', '#5e1512', '#a5281f', '#e0662a', '#ffd08a')), 'feuille': plume(('#0a1207', '#26401a', '#4b702b', '#8cc152', '#e2f4a6'), 9), 'feuille_or': plume(('#2a1206', '#7a3a10', '#c4732a', '#e9ad4c', '#fff0b4'), 9),
    'rubis': gemme(('#1a0206', '#5c0810', '#ad1822', '#f0503e', '#ffe0cc')), 'saphir': gemme(('#030a1e', '#0b2c62', '#1d64ac', '#5bb0e2', '#eefbff')), 'emeraude': gemme(('#02120b', '#0a4229', '#1c8250', '#6acb80', '#f0ffe0')), 'ambre': gemme(('#260a02', '#7a2c06', '#cc6a12', '#ffb63e', '#fff6cc')), 'amethyste': gemme(('#10051c', '#371652', '#6d3b92', '#b17fce', '#fbeaff')), 'diamant': gemme(('#2c3642', '#7088a0', '#b2cad8', '#e2f0f4', '#ffffff')), 'topaze': gemme(('#04161a', '#0d4a50', '#238b8a', '#7ad6c4', '#f0fff6')),
    'cristal_bleu': gemme(('#061428', '#144674', '#3a89bd', '#90d2ee', '#ffffff'), rug=.16), 'cristal_vert': gemme(('#04160c', '#12502c', '#389052', '#98dc84', '#fbffe6'), rug=.16), 'cristal_violet': gemme(('#12071f', '#3f1f5e', '#7b4c9e', '#c698dc', '#fff2ff'), rug=.16), 'cristal_rouge': gemme(('#1c0305', '#640c12', '#b52a28', '#f4735a', '#fff0e2'), rug=.16),
    'verre': gemme(('#0a1a1e', '#1f4a54', '#4c8a90', '#a4d6d0', '#ffffff'), rug=.08),
    # matières lumineuses des légendaires
    'soleil': gemme(('#8a3a06', '#e08a1c', '#ffc858', '#ffeeb0', '#ffffff'), 1.), 'lumiere': energie(('#b8620e', '#f0a832', '#ffd97a', '#fff2c4', '#ffffff'), 1.), 'eclair': gemme(('#1c3c78', '#4a86cc', '#98cdf8', '#dcf2ff', '#ffffff'), 1.), 'foudre': energie(('#2e5ea6', '#74aee8', '#bfe0ff', '#eaf6ff', '#ffffff'), 1.),
    'lave': energie(('#6a0e02', '#d23a08', '#ff7a2b', '#ffbe5c', '#fff4c0'), 1.), 'braise': gemme(('#5a0c02', '#c43608', '#ff7a2b', '#ffc466', '#fffadc'), 1.), 'poison': energie(('#1c3c08', '#4f8a1c', '#8cc152', '#ccf088', '#fbffd8'), .95), 'poison_gemme': gemme(('#123006', '#417a16', '#8cc152', '#d2f48c', '#fdffe0'), .95),
    'sang': energie(('#2c0204', '#74070b', '#c01a1c', '#f04030', '#ffb090'), 1.), 'sang_gemme': gemme(('#2c0204', '#74070c', '#c41e1e', '#f8503c', '#ffd8c8'), 1.), 'temps': energie(('#0c4238', '#2a8a74', '#5cc4a8', '#aef0d6', '#f6fff8'), 1.), 'temps_gemme': gemme(('#083a32', '#1f7e6c', '#5cc4a8', '#b4f4da', '#ffffff'), 1.),
    'lune': gemme(('#8a4206', '#d9841c', '#ffba50', '#ffe6a4', '#ffffff'), 1.), 'arcane': energie(('#48205c', '#8c52a8', '#c98be0', '#f0ccf8', '#ffffff'), .95), 'perle': gemme(('#5c3570', '#a070b4', '#dcb0e4', '#f8e4f8', '#ffffff'), .9), 'givre': energie(('#1c4c70', '#4a96c0', '#8fd0ea', '#d4f2fb', '#ffffff'), 1.), 'givre_gemme': gemme(('#123c60', '#3c88b4', '#8fd0ea', '#d8f4fc', '#ffffff'), 1.),
    'ombre': energie(('#241038', '#523080', '#7a4fa0', '#bc92d8', '#f6e6ff'), .95),
}
feu = ('#5a0a02', '#c8320a', '#ff7a2b', '#ffc864', '#fff8d0')
MATIERES.update({
    'obsidienne': metal(OBS, .22, .3, .5, 0, .3), 'obsidienne_lave': fissure(metal(OBS, .3, .3, .5, 0, .3), feu, 13, .085), 'ardoise_lave': fissure(pierre(('#0a0a0b', '#1e1f22', '#393a3d', '#625f5c', '#b5aa9a')), ('#7a2a04', '#e07a14', '#ffb93c', '#ffe690', '#ffffff'), 9, .06, seuil=.5),
    'obsidienne_sang': fissure(metal(('#080304', '#1a090b', '#321317', '#57292d', '#b07a78'), .3, .4, .5, 0, .3), ('#3c0306', '#8c0a0e', '#c81c1a', '#f4452e', '#ffa070'), 11, .05, 1., .002, .5), 'chitine_poison': fissure(os_(CHITINE), ('#1c3c08', '#5a9a20', '#8cc152', '#d8f698', '#ffffff'), 20, .07, .9, .001, .46, .4), 'os_sang': fissure(os_(('#1c100a', '#54392a', '#92704f', '#cbb08a', '#f6e8cc')), ('#3c0306', '#9c1014', '#d2302a', '#ff7a58', '#ffe4cc'), 12, .06, .9, .0012, .5, .35),
    'acier_orage': fissure(metal(('#0a0f18', '#1f2c3d', '#41566c', '#7f97ab', '#e0f0fa'), .3), ('#1c4a90', '#5a9ce0', '#bfe0ff', '#f0faff', '#ffffff'), 10, .05, 1., .0008, .52, .5), 'bois_lune': fissure(bois(('#0c0705', '#2a190e', '#523621', '#83603d', '#c9a271'), 1.4), ('#8a4206', '#e08c1e', '#ffba50', '#ffe6a4', '#ffffff'), 8, .05, .9, .0014, .5, .22),
    'cerf_givre': fissure(os_(IVOIRE), ('#1c4c70', '#4a96c0', '#8fd0ea', '#e0f6fd', '#ffffff'), 11, .05, .9, .001, .5, .3), 'cuir_ombre': fissure(cuir(('#070509', '#181020', '#30223c', '#544260', '#a08cac')), ('#36185c', '#7a4fa0', '#b088d4', '#ecd6fa', '#ffffff'), 12, .045, .9, .001, .5, 1.),
    'ciel': fissure(gemme(('#04050f', '#0c1230', '#1c2a5a', '#44609c', '#c4d8f4'), .25, .12), ('#8a4a10', '#e0a040', '#ffe0a0', '#ffffff', '#ffffff'), 26, .05, 1., .0, .55, 1.),
})

# ───────────── Image entière
def remplit(im, m):
    """Étale les couleurs des îlots dans les marges (pyramide pondérée) : ni couture ni liseré avec les mipmaps."""
    if im.shape[0] <= 2: return np.where(m[..., None] > 0, im / np.maximum(m, 1e-6)[..., None], im.sum((0, 1)) / max(m.sum(), 1e-6))
    s = lambda a: a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]
    p, q = s(im * m[..., None]), s(m); b = remplit(np.where(q[..., None] > 0, p / np.maximum(q, 1e-6)[..., None], 0), np.minimum(q, 1)); g = b.repeat(2, 0).repeat(2, 1)
    return im * m[..., None] + g * (1 - m[..., None])

def borde(im, m, n=10):
    """Prolonge chaque îlot de n texels avec la couleur de son propre bord, avant que la pyramide ne mêle les voisins."""
    im, m = im.copy(), m > 0
    for _ in range(n):
        y, x = np.nonzero(~m & (np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1))); a = np.zeros((len(y), im.shape[2]), 'f4'); w = np.zeros((len(y), 1), 'f4')
        for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)): i, j = (y + dy) % len(m), (x + dx) % len(m); k = m[i, j][:, None]; a += im[i, j] * k; w += k
        im[y, x] = a / w; m[y, x] = True
    return remplit(im, m.astype('f4'))

def kuwahara(im, r):
    """Filtre à l'aplat : chaque pixel prend la moyenne du quadrant le plus calme → aspect de touche posée."""
    h, w, _ = im.shape; L = im @ np.array([.3, .6, .1], 'f4'); S = np.dstack([im, L * L, L]).astype('f8'); I = np.pad(S, ((r + 1, r), (r + 1, r), (0, 0)), 'edge').cumsum(0).cumsum(1); best = None
    k = r + 1; y, x = np.arange(h), np.arange(w)
    for oy in (0, r):
        for ox in (0, r):
            a, b, c, d = y + oy, y + oy + k, x + ox, x + ox + k; q = (I[np.ix_(b, d)] - I[np.ix_(a, d)] - I[np.ix_(b, c)] + I[np.ix_(a, c)]) / k ** 2; va = np.maximum(q[..., 3] - q[..., 4] ** 2, 0) + 1e-5; w8 = 1 / va ** 3
            best = [q[..., :3] * w8[..., None], w8] if best is None else [best[0] + q[..., :3] * w8[..., None], best[1] + w8]
    return (best[0] / best[1][..., None]).astype('f4')

def reduit(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def ecrit(nom, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(os.path.join(SORTIE, nom + '.webp'), quality=q, method=6)

def peindre(ty):
    t0 = time.time(); D = np.load(os.path.join(TRAVAIL, ty + '.npz')); J = json.load(open(os.path.join(TRAVAIL, ty + '.json'))); D = {k: D[k].astype('f4') for k in D.files}
    H = D['pos'].shape[0]; M = D['idx'][..., 0] > .5; iy, ix = np.nonzero(M); g = lambda k, i=None: D[k][iy, ix] if i is None else D[k][iy, ix, i]
    N = g('nor'); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); n = len(iy)
    c = C(P=g('pos'), N=N, ao=np.clip(g('ao', 0), 0, 1), cav=np.clip(g('ao', 1), 0, 1), arete=1 - np.clip(g('ao', 2), 0, 1), g=g('idx', 1), e=g('idx', 2), p=g('pie', 0), ride=np.linalg.norm(g('tan')[:, :2] * 2 - 1, axis=1))
    mid, mod = np.round(g('idx', 0)).astype(int) - 1, np.round(g('pie', 1)).astype(int)
    rgb, rug, met, h, em = np.zeros((n, 3), 'f4'), np.zeros(n, 'f4'), np.zeros(n, 'f4'), np.zeros(n, 'f4'), np.zeros((n, 3), 'f4')
    for i, nom in enumerate(J['matieres']):
        s = np.nonzero(mid == i)[0]
        if not len(s): continue
        a, r, m, hh, e = MATIERES[nom](c.garde(s)); rgb[s], rug[s], met[s], h[s] = a, r, m, hh
        if e is not None: em[s] = e
    or_ = rampe(*OR); argent = rampe('#1a1d24', '#474e58', '#868f98', '#c5cdd0', '#ffffff')
    for i, mo in enumerate(J['modeles']):
        for d in mo['decals']:
            s = np.nonzero((mod == i) & (np.isin(mid, [J['matieres'].index(x) for x in d['mats'] if x in J['matieres']]) if d['mats'] else True))[0]; P, Nn = c.P[s], c.N[s]
            if d['motif'] == 'halo':  # lumière qui déborde d'une partie émissive sur ce qui l'entoure
                k = np.exp(-(((P[:, 2] - d['z']) ** 2 + (P[:, 1] - d['y']) ** 2 + P[:, 0] ** 2) / d['h'] ** 2)) * (.35 + .65 * c.nuage(18, o=40)[s]); q = hexa(d['couleur']); rgb[s] += q * (k * .30)[:, None]; em[s] += q * (k * .34)[:, None]; continue
            ax = 'xyz'.index(d['axe']); u, v = {0: (P[:, 2] - d['z'], P[:, 1] - d['y']), 1: (P[:, 2] - d['z'], P[:, 0] - d['y']), 2: (P[:, 0] - d['z'], P[:, 1] - d['y'])}[ax]
            t = np.radians(d['rot']); u, v = (u * np.cos(t) + v * np.sin(t)) / d['l'] + .5, (-u * np.sin(t) + v * np.cos(t)) / d['h'] + .5
            ok = (u > 0) & (u < 1) & (v > 0) & (v < 1) & ((np.abs(Nn[:, ax]) if ax == 0 else Nn[:, ax]) > .3); s, u, v = s[ok], u[ok], v[ok]
            im = motifs.motif(d['motif'], d['l'], d['h']); a = im[np.minimum(((1 - v) * im.shape[0]).astype(int), im.shape[0] - 1), np.minimum((u * im.shape[1]).astype(int), im.shape[1] - 1)] / 255.
            k, halo = pas(.45, .6, a), pas(.05, .5, a) * (1 - pas(.45, .6, a)); us = 1 - .4 * pas(.76, .92, c.nuage(34, o=50)[s]); mode = d['mode']; rgb[s] *= (1 - .5 * halo)[:, None]
            if mode == 'grave': rgb[s] *= (1 - .62 * k)[:, None]; h[s] -= .0014 * pas(.3, .7, a); rug[s] += .15 * k
            elif mode in ('or', 'argent'): q = teinte(or_ if mode == 'or' else argent, .62 + .3 * (c.nuage(24, o=51)[s] - .5) - .5 * (1 - c.ao[s]) + .2 * (c.g[s] - .5)); k = k * us; rgb[s] = mel(rgb[s], q, k); met[s] = mel(met[s], .74, k); rug[s] = mel(rug[s], .28, k); h[s] += .0009 * pas(.3, .7, a)
            elif mode == 'lueur': q = hexa(d['couleur']); co = pas(.6, .95, a); e = q * k[:, None] + (1 - q) * (co * .75)[:, None]; rgb[s] = mel(rgb[s], e * .6, k); em[s] = em[s] * (1 - k)[:, None] + e * k[:, None] + q * (halo * .28)[:, None]; h[s] -= .001 * k; met[s] *= 1 - k
            elif mode == 'peint': q = hexa(d['couleur']) * (.62 + .75 * modele(c.garde(s)))[:, None]; rgb[s] = mel(rgb[s], q, k * us); met[s] *= 1 - .8 * k * us; rug[s] = mel(rug[s], .6, k * us)
            elif mode == 'relief': h[s] += .0022 * pas(.2, .8, a); rgb[s] *= (1 + .3 * k)[:, None]
    # relief → normales, dans le repère de l'UV
    im = np.zeros((H, H), 'f4'); im[iy, ix] = h; tx = J['texel']; dif = lambda a, b: np.where(np.roll(M, -1, b) & np.roll(M, 1, b), (np.roll(a, -1, b) - np.roll(a, 1, b)) / (2 * tx), 0)
    gx, gy = dif(im, 1)[iy, ix], -dif(im, 0)[iy, ix]; t = g('tan') * 2 - 1; t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6); t[:, 0] -= np.clip(gx, -1.2, 1.2); t[:, 1] -= np.clip(gy, -1.2, 1.2); t[:, 2] = np.maximum(t[:, 2], .15); t /= np.linalg.norm(t, axis=1, keepdims=True)
    # le relief se lit aussi dans la couleur : lumière peinte sur les gravures
    rgb *= np.clip(1 - .38 * gy + .22 * gx, .55, 1.5)[:, None]
    plein = lambda a, d=3: (lambda q: (q.__setitem__((iy, ix), a), q)[1])(np.zeros((H, H, d), 'f4')); etale = lambda a: borde(plein(a), M)
    A = etale(np.clip(rgb, 0, 1)); K = kuwahara(A, 5); A = A * .38 + K * .62; flou = kuwahara_boite(A, 5); A = A + (A - flou) * .55
    X = etale(em); X = X * .5 + kuwahara(X, 4) * .5 if em.any() else X; Nn = etale(t * .5 + .5); O = etale(np.stack([.25 + .75 * c.ao * (.5 + .5 * c.cav), np.clip(rug, .06, 1), np.clip(met, 0, 1)], 1))
    os.makedirs(SORTIE, exist_ok=True); ecrit(ty + '_c', reduit(A), 88); ecrit(ty + '_n', reduit(Nn), 90); ecrit(ty + '_orm', reduit(O), 84)
    if em.any(): ecrit(ty + '_e', reduit(X), 84)
    print('%s peint en %.1f s, %d texels, %s' % (ty, time.time() - t0, n, {k: '%d ko' % (os.path.getsize(os.path.join(SORTIE, ty + k + '.webp')) // 1024) for k in ('_c', '_n', '_orm', '_e') if os.path.exists(os.path.join(SORTIE, ty + k + '.webp'))}))

def kuwahara_boite(a, r):
    I = np.pad(a.astype('f8'), ((r + 1, r), (r + 1, r), (0, 0)), 'edge').cumsum(0).cumsum(1); k = 2 * r + 1; return ((I[k:, k:] - I[:-k, k:] - I[k:, :-k] + I[:-k, :-k]) / k ** 2).astype('f4')

if __name__ == '__main__':
    for ty in sys.argv[1:]: peindre(ty)
