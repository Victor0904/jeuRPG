# blender -b --factory-startup -P tools/decor/perso.py -- dossier_sortie [noms…] : fabrique les créations « perso/ » (dimensions : regles.mjs).
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forme import *
from humain import *

PIECES = {}
def piece(f): PIECES[f.__name__] = f; return f

# ── couleurs (multiplient la matière)
BLANC = (1, 1, 1); PIERRE = hexa('#cfc6b6'); PALE = hexa('#efe8da'); SOMBRE = hexa('#8d857a'); MOUSSE = hexa('#9aa676'); FROID = hexa('#a9b6c4'); BRUN = hexa('#cba786'); BOIS = hexa('#fbe6c8'); GRIS = hexa('#b8aca0')
OR = hexa('#f6c658'); LAITON = hexa('#e6b75c'); FER = hexa('#6f6a68'); NOIR = hexa('#0c0a09'); ROUGE = hexa('#a5281f'); AMBRE = hexa('#ffb040'); ECUME = hexa('#5cc4a8'); CREME = hexa('#ece0c4'); SABLE = hexa('#e3bd86')
# rectangles de l'atlas flore (u0, v0, u1, v1), v vers le haut
def case(x, y, w, h): return (x / 4 + 0.004, 1 - (y + h) / 4 + 0.002, (x + w) / 4 - 0.004, 1 - y / 4 - 0.004)
FL = dict(roseau=case(0, 0, 1, 2), quenouille=case(1, 0, 1, 2), nenuphar=case(2, 0, 1, 1), lotus=case(3, 0, 1, 1), palme=case(2, 1, 2, 1), ble=case(0, 2, 1, 2), brindille=case(1, 2, 1, 2), tournesol=case(2, 2, 1, 1), toile=case(3, 2, 1, 1), fougere=case(2, 3, 2, 1))

def planche(b, x, y, z, a, c, ech=0.5, col=BOIS, m=None, jeu=0.015, bis=0.015):
    """pièce de bois : on lit le bandeau « planches » de T_WoodTrim (uv en long)"""
    M = T(x, y, z) if m is None else m; n0 = len(b.f); b.boite(M, *a, 'bois|0', col, bis, jeu)
    L = max(range(3), key=lambda k: a[k]); dec = b.alea()
    for i in range(n0, len(b.f)):
        f = b.f[i]; lo = [b.v[k] for k in f[0]]; inv = (b.m @ M).inverted_safe(); q = [inv @ p for p in lo]; o = [k for k in range(3) if k != L]
        nrm = (q[1] - q[0]).cross(q[2] - q[0]); ax = max(range(3), key=lambda k: abs(nrm[k])); w = o[0] if ax == o[1] else o[1]
        if ax == L: uv = [(p[o[0]] * 0.4 + dec, 0.52 + (p[o[1]] / max(a[o[1]], 0.01) + 0.5) * 0.08) for p in q]
        else: uv = [(p[L] * 0.35 + dec, 0.40 + (p[w] / max(a[w], 0.01) + 0.5) * min(0.26, a[w] * 0.5)) for p in q]
        b.f[i] = (f[0], f[1], uv, f[3], f[4])
def rondin(b, p, q, r, col=BRUN, n=8, r2=None, mat='ecorce|0', pointe=False, rug=0.06):
    P = [Vector(p).lerp(Vector(q), i / 4) for i in range(5)]; k = lambda t: lerp(r, r2 if r2 else r * 0.9, t) * (0.02 if pointe and t > 0.99 else 1)
    if pointe: P = P[:-1] + [P[3].lerp(P[4], 0.55), P[4]]
    b.tube(P, k, n, mat, col, 0.6, rug=rug)
    if not pointe:
        d = (Vector(q) - Vector(p)).normalized(); b.tube([Vector(q) - d * 0.01, Vector(q) + d * 0.012], (r2 or r * 0.9) * 0.96, n, 'uni|0', hexa('#c79a63'), 0.6)
def corde(b, p, r, e=0.045, tours=3, m=None):
    for i in range(tours): b.revol(T(p[0], p[1], p[2] + i * e * 1.6), [(r, -e), (r + e, -e * 0.5), (r + e, e * 0.5), (r, e)], 10, 'uni|0', hexa('#b89a62'))
def torus(b, m, R, r, n, k, mat, col, ray=None):
    b.revol(m, [(R + r * math.cos(i / k * 2 * PI), r * math.sin(i / k * 2 * PI)) for i in range(k + 1)], n, mat, col, rayon=ray)
def lanterne(b, x, y, z, s=1.0, col=AMBRE):
    m = T(x, y, z, s=s)
    b.revol(m, [(0.0, -0.02), (0.13, 0), (0.15, 0.04), (0.11, 0.07)], 6, 'uni|0', FER); b.revol(m, [(0.10, 0.07), (0.115, 0.34)], 6, 'uni|6', col); b.revol(m, [(0.17, 0.33), (0.15, 0.38), (0.05, 0.50), (0.0, 0.54)], 6, 'uni|0', FER)
    for i in range(6): a = i * PI / 3; b.boite(m @ T(0.118 * math.sin(a), -0.118 * math.cos(a), 0.2, rz=a), 0.022, 0.022, 0.28, 'uni|0', FER, 0.004)
def flamme(b, x, y, z, h, l):
    for i in range(3): b.nappe(lambda u, v, a=i * PI / 3: (x + (u - 0.5) * l * math.cos(a), y + (u - 0.5) * l * math.sin(a), z + v * h), 1, 2, 'feuille|10', BLANC)
def brasero(b, x, y, z, s=1.0):
    m = T(x, y, z, s=s); b.revol(m, [(0.05, 0.0), (0.22, 0.02), (0.10, 0.12), (0.10, 0.5), (0.34, 0.72), (0.46, 0.95), (0.40, 0.95), (0.30, 0.82), (0, 0.8)], 10, 'metal|0', hexa('#8a7a6a')); b.revol(m, [(0.38, 0.88), (0.2, 0.98), (0, 1.0)], 8, 'braise|4', BLANC, 1.2)
    flamme(b, x, y, z + 0.9 * s, 1.0 * s, 0.62 * s)
def mur(b, m, L, e, prof, lig, bloc, mat='roche|0', col=PIERRE, trou=None, jeu=0.03, ton=0.13):
    """appareil de blocs en quinconce ; prof(x) = hauteur ; trou(x, z) = vide"""
    z = 0; k = 0
    while z < 40:
        h = lig * b.alea(0.9, 1.1); x = -L / 2 - (bloc * 0.5 if k % 2 else 0); un = False
        while x < L / 2 - 0.05:
            l = bloc * b.alea(0.75, 1.25); x0, x1 = max(x, -L / 2), min(x + l, L / 2); x += l
            if x1 - x0 < 0.15: continue
            c = (x0 + x1) / 2
            if z + h * 0.6 > prof(c) or (trou and trou(c, z + h / 2)): continue
            un = True; b.boite(m @ T(c, b.alea(-0.03, 0.03), z + h / 2, rz=b.alea(-0.02, 0.02)), x1 - x0 - 0.02, e * b.alea(0.94, 1.06), h - 0.02, mat, col, 0.05, jeu, 0.45, ton)
        z += h; k += 1
        if not un: break
def marches(b, y0, w, n, h=0.18, d=0.36, col=PIERRE, mat='roche|0'):
    for i in range(n):
        x = -w / 2
        while x < w / 2 - 0.1: l = min(b.alea(0.9, 1.5), w / 2 - x); b.boite(T(x + l / 2, y0 + i * d, h * (i + 0.5)), l - 0.02, d + 0.1, h, mat, col, 0.035, 0.015, 0.45); x += l
def glyphe(b, m, s, n, col=BLANC):
    """signe lumineux gravé (genre 12 : seul le trait se dessine) ; m : face avant vers -Y"""
    u, v = n % 4 / 4, (n // 4) % 4 / 4; e = s / 2; b.ajoute([(-e, 0, -e), (e, 0, -e), (e, 0, e), (-e, 0, e)], [[0, 1, 2, 3]], 'glyphes|12', col, [[(u + .02, v + .02), (u + .23, v + .02), (u + .23, v + .23), (u + .02, v + .23)]], 1, m)
def gemme(b, m, r, h, mat, col, n=6, bas=0.35):
    b.revol(m, [(0, -h * bas), (r, 0), (r * 0.86, h * 0.45), (0, h)], n, mat, col, 0.5)

# ═════════════ LIEUX
@piece
def autel_teleport(b):
    for k, (r0, r1, z, n) in enumerate(((2.15, 3.0, 0.07, 16), (1.25, 2.12, 0.13, 11))):
        for i in range(n):
            a = i / n * 2 * PI; l = (r0 + r1) / 2 * 2 * PI / n; b.boite(T(math.sin(a) * (r0 + r1) / 2, -math.cos(a) * (r0 + r1) / 2, z - 0.1, rz=a), l - 0.04, r1 - r0 - 0.04, 0.26, 'uni|0', PIERRE, 0.04, 0.03, 0.45)
    b.revol(T(0, 0, 0), [(1.25, 0.1), (1.22, 0.24), (0.7, 0.24)], 24, 'glyphes|4', PALE, 0.42); b.revol(T(), [(0.72, 0.2), (0.72, 0.42), (0.5, 0.62), (0.42, 1.0), (0.62, 1.12), (0.6, 1.22), (0, 1.18)], 8, 'roche|0', PALE, 0.5)
    for i in range(6): a = i * PI / 3 + PI / 6; glyphe(b, T(math.sin(a) * 0.73, -math.cos(a) * 0.73, 0.33, rz=a), 0.2, i)
    gemme(b, T(0, 0, 2.0), 0.36, 1.05, 'uni|4', AMBRE); [gemme(b, T(0.62 * math.sin(a), -0.62 * math.cos(a), 1.75 + 0.2 * (i % 2)), 0.10, 0.32, 'uni|4', AMBRE, 5) for i, a in enumerate((0.4, 2.5, 4.6))]
    for i in range(5):
        a = i * 2 * PI / 5 + PI; b.pousse(T(math.sin(a) * 2.45, -math.cos(a) * 2.45, 0, rz=a)); H = (4.5, 3.9, 4.2, 4.2, 3.9)[i]
        P = courbe([(0, 0, -0.3), (0, -0.16, H * 0.35), (0, 0.10, H * 0.7), (0, 0.72, H)], 10)
        b.tube(P, lambda t: 0.52 * (1 - 0.62 * t ** 1.5), 5, 'roche|0', PALE, 0.45, aplat=0.62, rug=0.05, vrille=0.15)
        for k, t in enumerate((3, 5)): p = P[t]; glyphe(b, T(0, p.y + 0.30 - 0.03 * k, p.z, rx=0.06 - 0.22 * k, rz=PI), 0.42 - 0.08 * k, i * 2 + k + 3)
        for z in (0.45, 0.62): b.boite(T(0, 0, z), 1.02, 0.7, 0.10, 'metal|0', OR, 0.02, 0.01)
        b.tire()

@piece
def portail_failles(b):
    R, z0 = 3.7, 4.9; marches(b, -2.3, 8.4, 3, 0.2, 0.5, PIERRE); b.boite(T(0, 0.35, 0.3), 8.6, 3.0, 0.6, 'roche|0', PIERRE, 0.06, 0.03)
    n = 20
    for i in range(n):
        a = i / n * 2 * PI
        if abs(a - PI) < 0.25: continue
        g = 1.0 + 0.16 * (i % 5 == 0); b.boite(T(math.sin(a) * R, 0, z0 + math.cos(a) * R, ry=a), 1.06, 1.15 * g, 0.98 * g, 'roche|0', PALE if i % 2 else PIERRE, 0.07, 0.03, 0.5)
        if i % 2 == 0: [glyphe(b, T(math.sin(a) * R, sy * (0.585 * g), z0 + math.cos(a) * R, ry=a) @ T(rz=0 if sy < 0 else PI), 0.62, i // 2 + 3) for sy in (-1, 1)]
    for r, w in ((R - 0.56, 0.06), (R + 0.56, 0.08)): torus(b, T(0, 0, z0, rx=PI / 2), r, w, 40, 6, 'metal|0', OR)
    for sy in (-1, 1): D = [(math.sin(q), math.cos(q)) for q in [k / 48 * 2 * PI for k in range(48)]]; q = list(range(48)); b.ajoute([(x * (R - .45), sy * .01, z0 + z * (R - .45)) for x, z in D], [q if sy > 0 else q[::-1]], 'uni|8', ECUME, [[(D[k][0], D[k][1] + 1) for k in (q if sy > 0 else q[::-1])]])
    for sx in (-1, 1):
        b.pousse(T(sx * 4.6, 0, 0)); b.boite(T(0, 0, 0.5), 1.7, 1.9, 1.0, 'roche|0', PIERRE, 0.08, 0.04); P = courbe([(0, 0, 0.9), (sx * 0.25, 0, 3.2), (sx * 0.05, 0, 6.2), (-sx * 0.9, 0, 9.0)], 12)
        b.tube(P, lambda t: 0.62 * (1 - 0.8 * t ** 1.6) + 0.04, 6, 'roche|0', PALE, 0.45, rug=0.05); [torus(b, T(*P[k], ry=0.02), 0.62 * (1 - 0.8 * (k / 11) ** 1.6) + 0.06, 0.07, 12, 6, 'metal|0', OR) for k in (2, 5, 8)]; b.tire()
        brasero(b, sx * 3.6, -2.0, 0.6, 0.9)
    gemme(b, T(0, 0, z0 + R + 0.75), 0.42, 0.9, 'uni|4', AMBRE)

def tunnel(b, w, h, y, rond=0.35, sorte=0, mat='roche|14', z0=0.0):
    """ouverture sur un couloir peint par le nuanceur (genre 14) : une seule face, au seuil. Le relief du monde remplit l'entrée juste derrière : un vrai boyau ne se verrait pas. sorte : 0 porte au fond, 1 noir, 2 glace, 3 lave"""
    n = 13; h -= z0; P = [(-w / 2, 0)] + [(-w / 2 * math.cos(a), h * (1 - rond) + h * rond * math.sin(a)) for a in [i / (n - 1) * PI for i in range(n)]] + [(w / 2, 0)]; P = P[::-1]
    b.ajoute([(x, y, z + z0) for x, z in P], [list(range(len(P)))], mat, (w / 8, h / 8, sorte / 3, 1.0), [[(x, 1 - z) for x, z in P]])
@piece
def entree_mine(b):
    for i, (x, y, X, Y, Z) in enumerate(((-4.6, 1.2, 6.4, 7.6, 6.4), (4.7, 1.0, 6.0, 7.2, 5.6), (0, 3.2, 10, 6.4, 8.6), (-6, -1.6, 2.6, 2.6, 2.2), (5.9, -2.1, 2.2, 2.4, 1.7), (-2.2, 4.4, 6, 3, 6.4))): b.roc(T(x, y, 0, rz=i), X, Y, Z, 'roche|7', GRIS, i + 3, 3 if i < 3 else 2, 13)
    b.roc(T(0, 0.9, 4.0), 7.4, 4.6, 3.4, 'roche|7', GRIS, 9, 3, 10, sol=False)
    tunnel(b, 3.3, 3.5, -2.0, sorte=1)
    for k, y in enumerate((-2.25, -1.0, 0.4)):
        for sx in (-1, 1): rondin(b, (sx * 1.75, y, -0.2), (sx * 1.5, y, 3.35), 0.22, r2=0.2, rug=0.1); b.boite(T(sx * 1.75, y, 0.1), 0.6, 0.6, 0.24, 'roche|0', PIERRE, 0.04, 0.03)
        rondin(b, (-2.25, y, 3.5), (2.25, y, 3.5), 0.23, r2=0.22, rug=0.1)
        for sx in (-1, 1): rondin(b, (sx * 1.6, y, 2.5), (sx * 0.8, y, 3.35), 0.1)
    for i in range(9): planche(b, -2.0 + i * 0.5, -0.95, 3.79, (0.46, 3.3 + b.alea(-0.3, 0.3), 0.07), 0, m=T(-2.0 + i * 0.5, -0.95, 3.79, ry=b.alea(-0.05, 0.05), rx=b.alea(-0.03, 0.03)))
    for sx in (-1, 1): b.tube([(sx * 0.62, -5.0, 0.10), (sx * 0.62, -3, 0.10), (sx * 0.62, 2, 0.10)], 0.055, 5, 'metal|0', hexa('#9a8d84'))
    for i in range(11): planche(b, 0, -4.7 + i * 0.62, 0.03, (1.9 + b.alea(-0.15, 0.15), 0.2, 0.12), 0, m=T(0, -4.7 + i * 0.62, 0.03, rz=b.alea(-0.06, 0.06)))
    rondin(b, (-1.9, -2.3, 3.1), (-1.9, -3.0, 3.25), 0.06); lanterne(b, -1.9, -2.95, 2.62, 1.0); lanterne(b, 1.35, -1.0, 2.75, 0.9)
    # wagonnet
    b.pousse(T(0, -3.9, 0.16)); [b.revol(T(sx * 0.62, sy * 0.42, 0.16, ry=PI / 2), [(0, -0.05), (0.18, -0.05), (0.18, 0.05), (0, 0.05)], 10, 'metal|0', FER) for sx in (-1, 1) for sy in (-1, 1)]
    P = [(-0.5, -0.65, 0.25), (0.5, -0.65, 0.25), (0.5, 0.65, 0.25), (-0.5, 0.65, 0.25), (-0.72, -0.9, 1.0), (0.72, -0.9, 1.0), (0.72, 0.9, 1.0), (-0.72, 0.9, 1.0)]
    b.ajoute(P, [[0, 3, 2, 1], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'metal|0', hexa('#a08a78'), None, 0.6); b.ajoute(P, [[4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]], 'metal|0', hexa('#6a5a4c'), None, 0.6)
    [b.roc(T(b.alea(-0.4, 0.4), b.alea(-0.6, 0.6), 0.75, rz=i), 0.55, 0.5, 0.45, 'uni|0' if i % 3 else 'metal|0', hexa('#b8693a') if i % 3 else OR, i, 1, 6) for i in range(9)]; b.tire()

def fronton(b, w, z, y, e, h, col, mat='roche|0'):
    P = [(-w / 2, y, z), (w / 2, y, z), (0, y, z + h), (-w / 2, y + e, z), (w / 2, y + e, z), (0, y + e, z + h)]; b.ajoute(P, [[0, 1, 2], [5, 4, 3], [1, 4, 5, 2], [3, 0, 2, 5], [0, 3, 4, 1]], mat, col, None, 0.45)
def crane(b, m, s, col=CREME, cornes=0):
    b.pousse(m @ T(s=s)); b.roc(T(0, 0.05, 0.42), 0.8, 0.95, 0.78, 'os|0', col, 3, 2, 4, 0.05, sol=False); b.roc(T(0, -0.32, 0.12), 0.5, 0.5, 0.42, 'os|0', col, 5, 2, 6, 0.05, sol=False)
    for sx in (-1, 1): b.roc(T(sx * 0.19, -0.40, 0.40), 0.24, 0.18, 0.24, 'uni|0', NOIR, 4, 1, 0, 0, sol=False)
    b.roc(T(0, -0.55, 0.22), 0.12, 0.10, 0.14, 'uni|0', NOIR, 4, 1, 0, 0, sol=False); [b.boite(T(-0.17 + i * 0.085, -0.52, -0.06), 0.07, 0.07, 0.14, 'os|0', col, 0.015) for i in range(5)]
    if cornes: [b.tube(courbe([(sx * 0.3, 0, 0.6), (sx * 0.75, 0.05, 0.75), (sx * 0.95, -0.1, 1.25)], 6), lambda t: 0.13 * (1 - t) + 0.01, 6, 'os|0', hexa('#8a7a66')) for sx in (-1, 1)]
    b.tire()
@piece
def porte_crypte(b):
    marches(b, -3.7, 6.4, 3, 0.2, 0.42, FROID); b.boite(T(0, 0.8, 0.3), 8.4, 6.2, 0.6, 'roche|0', FROID, 0.06, 0.03)
    b.boite(T(0, 1.2, 2.7), 6.6, 4.6, 4.2, 'brique|0', hexa('#b7bcc0'), 0.03); tunnel(b, 2.1, 3.45, -1.12, 0.3, 0, 'brique|14', 0.6)
    for sx in (-1, 1):
        for x in (1.7, 3.4):
            b.pousse(T(sx * x, -1.9, 0.6)); b.boite(T(0, 0, 0.16), 0.95, 0.95, 0.32, 'roche|0', FROID, 0.05); b.revol(T(0, 0, 0.3), [(0.40, 0), (0.42, 0.08), (0.34, 0.2), (0.30, 3.2), (0.40, 3.35), (0.44, 3.5)], 12, 'uni|0', hexa('#a9afb4'), 0.5, lambda a, z: 1 - 0.05 * abs(math.sin(a * 6))); b.boite(T(0, 0, 3.92), 1.0, 1.0, 0.26, 'roche|0', FROID, 0.05); b.tire()
        b.boite(T(sx * 1.32, -1.2, 2.0), 0.42, 0.34, 2.9, 'roche|0', FROID, 0.05, 0.02); brasero(b, sx * 2.55, -2.6, 0.6, 0.8)
    b.boite(T(0, -1.2, 3.62), 3.1, 0.4, 0.42, 'roche|0', FROID, 0.05, 0.02)
    # porte entrouverte, bardée de fer
    for sx, a in ((-1, 0.25), (1, -0.9)):
        b.pousse(T(sx * 1.0, -1.1, 0.6, rz=a if sx < 0 else -a)); b.boite(T(-sx * 0.5, 0, 1.35), 0.98, 0.1, 2.7, 'metal|0', hexa('#5d6266'), 0.02); [b.boite(T(-sx * 0.5, -0.06, z), 0.98, 0.05, 0.14, 'metal|0', hexa('#a98a5a'), 0.01) for z in (0.35, 1.35, 2.35)]; [b.roc(T(-sx * (0.12 + 0.19 * i), -0.09, z), 0.07, 0.06, 0.07, 'metal|0', LAITON, 1, 1, 0, 0, sol=False) for i in range(5) for z in (0.35, 1.35, 2.35)]; b.tire()
    b.boite(T(0, -0.4, 4.95), 8.2, 5.4, 0.42, 'roche|0', FROID, 0.06, 0.02); fronton(b, 8.0, 5.15, -3.0, 5.6, 1.9, hexa('#9aa3ab')); fronton(b, 6.2, 5.35, -3.06, 0.2, 1.35, hexa('#6f777e')); crane(b, T(0, -3.25, 5.55), 0.95)
    [b.boite(T(sx * 3.9, -2.8, 5.45), 0.5, 0.5, 0.6, 'roche|0', FROID, 0.06) for sx in (-1, 1)]; b.boite(T(0, -2.8, 7.0), 0.5, 0.6, 0.35, 'roche|0', FROID, 0.06)
    [b.roc(T(sx * 4.3, y, 0, rz=y), 1.3, 1.1, 0.8, 'roche|7', FROID, i, 2) for i, (sx, y) in enumerate(((-1, -1.5), (1, 1.2), (1, -2.6)))]

def racine(b, pts, r0, r1, col=BLANC, n=8, k=14, mat='ecorce_torse|0', vr=1.6): b.tube(courbe(pts, k), lambda t: lerp(r0, r1, t ** 0.8), n, mat, col, 0.35, rug=0.18, cote=3, vrille=vr)
@piece
def entree_racines(b):
    for i, (x, y, X, Y, Z) in enumerate(((-5.6, 1.2, 5.4, 7, 5.6), (5.6, 1.4, 5.6, 7, 6.2), (0, 3.6, 11, 5.6, 8.4))): b.roc(T(x, y, 0, rz=i * 2), X, Y, Z, 'roche|7', MOUSSE, i + 21, 3, 12)
    tunnel(b, 5.0, 5.4, -1.6, 0.6, 1)
    for sx in (-1, 1):
        racine(b, [(sx * 7.4, -3.2, -0.3), (sx * 5.0, -2.6, 1.2), (sx * 3.0, -2.2, 4.4), (sx * 0.8, -2.0, 6.7), (-sx * 1.8, -1.2, 8.4)], 0.55, 0.85, n=10, k=18); racine(b, [(sx * 4.2, -3.6, -0.3), (sx * 3.2, -2.5, 2.2), (sx * 2.9, -1.9, 5.0), (sx * 1.0, -1.4, 7.3), (sx * 0.4, 0, 10)], 0.62, 0.7, n=10, k=18)
        racine(b, [(sx * 2.7, -1.6, -0.2), (sx * 2.5, -2.4, 3.0), (sx * 4.0, -1.4, 6.6), (sx * 6.4, 0, 7.4), (sx * 7.6, 1.0, 5.2), (sx * 7.7, 1.4, 1)], 0.4, 0.45, n=8, k=20); racine(b, [(sx * 1.9, -2.3, 6.0), (sx * 1.3, -2.8, 4.8), (sx * 1.6, -2.9, 3.7)], 0.16, 0.03, n=6, k=8)
        for i in range(4): a = 0.5 + i * 0.5; racine(b, [(sx * (3.4 + i * 0.9), -2.6, 0.8), (sx * (4.2 + i), -3.6 - 0.3 * i, 0.4), (sx * (5 + i * 0.8), -4.4 + 0.4 * i, -0.2)], 0.3, 0.06, n=6, k=8)
        champ(b, T(sx * 3.9, -4.0, 0.0), 1.0, 0.5, hexa('#e8a24a'), 4); champ(b, T(sx * 5.0, -3.5, 0.3), 0.7, 0.36, hexa('#e8a24a'), 4); lanterne(b, sx * 1.6, -2.95, 3.05, 1.3)
    racine(b, [(-3.0, -1.9, 7.2), (0, -2.7, 7.9), (3.2, -1.9, 7.4), (6, 0, 8.4)], 0.5, 0.3, n=9, k=14); b.roc(T(0, 0.8, 7.8), 6, 4.6, 3.2, 'roche|7', MOUSSE, 33, 3, 8, sol=False)
    glyphe(b, T(0, -3.32, 8.0, rx=-0.1), 1.0, 9)
    for i in range(16): x = b.alea(-4, 4); l = b.alea(0.8, 2.2); z = 7.6 - abs(x) * 0.5; b.nappe(lambda u, v: (x + (u - 0.5) * 0.9, -2.75 - 0.15 * math.sin(u * 3), z - v * l), 1, 2, 'vigne|1', BLANC, (0.05, 0.02, 0.95, 0.98))
@piece
def entree_temple(b):
    C = hexa('#a9b89c'); D = hexa('#7f9484')
    for i, (w, h, z) in enumerate(((14.6, 2.4, 0), (12.0, 2.2, 2.4), (9.0, 2.0, 4.6), (6.0, 1.8, 6.6))):
        y0 = 1.6 + i * 0.7
        for sx in (-1, 1): x0 = 1.9 if i < 2 else 0; L = w / 2 - x0; mur(b, T(sx * (x0 + L / 2), y0 - 1.0, z), L, 1.1, lambda x: h - 0.2, 0.72, 1.35, 'roche|0', C)
        b.boite(T(0, y0 + 2.2, z + h / 2), w - 0.3, 5.4 - i, h, 'roche|0', D, 0.1); b.boite(T(0, y0 - 1.0, z + h - 0.08), w + 0.4, 1.5, 0.34, 'roche|0', PALE if i % 2 else C, 0.06, 0.03)
    tunnel(b, 3.0, 4.0, -0.2, 0.12, z0=0.5); marches(b, -3.6, 5.2, 4, 0.16, 0.5, C)
    for sx in (-1, 1):
        b.boite(T(sx * 1.95, -0.2, 2.1), 0.9, 1.1, 4.2, 'roche|0', PALE, 0.08, 0.04); [glyphe(b, T(sx * 1.95, -0.77, z), 0.62, int(z * 3)) for z in (1.0, 1.9, 2.8)]
        b.pousse(T(sx * 4.6, -2.6, 0)); b.boite(T(0, 0, 0.45), 1.9, 1.9, 0.9, 'roche|0', D, 0.1, 0.04); P = []
        for k in range(26): t = k / 25; a = t * 2 * PI * 2.2; r = 0.72 * (1 - 0.3 * t); P.append((r * math.sin(a) * sx, -r * math.cos(a), 1.05 + t * 2.4))
        P += [(0, -0.5, 4.0), (0, -0.95, 4.7), (0, -1.35, 4.75)]; b.tube(courbe(P, 60), lambda t: 0.33 * (1 - 0.2 * t) if t < 0.93 else 0.40 * (1 - (t - 0.93) * 6), 8, 'uni|0', hexa('#5f9482'), 0.6, cote=0); [b.tube([(q * 0.18, -1.15, 4.95), (q * 0.5, -0.8, 5.25), (q * 0.62, -0.45, 5.7)], lambda t: 0.09 * (1 - t) + 0.01, 5, 'uni|0', PALE) for q in (-1, 1)]; [b.roc(T(q * 0.2, -1.35, 4.92), 0.13, 0.13, 0.13, 'uni|4', AMBRE, 1, 1, 0, 0, sol=False) for q in (-1, 1)]; b.tire()
    b.boite(T(0, -0.3, 4.35), 5.0, 1.2, 0.8, 'roche|0', PALE, 0.08, 0.03); b.roc(T(0, -0.95, 4.35), 0.9, 0.3, 0.7, 'uni|4', ECUME, 1, 2, 0, 0, sol=False); torus(b, T(0, -0.92, 4.35, rx=PI / 2, s=(1.35, 1, 1)), 0.42, 0.07, 20, 6, 'metal|0', OR)
    [b.roc(T(x, y, 0, rz=x), 1.8, 1.5, 1.1, 'roche|7', MOUSSE, i, 2) for i, (x, y) in enumerate(((-6.8, -1.6), (6.9, -0.6), (-2.7, -3.9)))]
    for i in range(12): x = b.alea(-6, 6); z = 4.6 if abs(x) > 4 else 6.6; b.nappe(lambda u, v: (x + (u - 0.5) * 1.4, 0.05 + (z > 5) * 0.7 - 0.1 * math.sin(u * 3), z - v * 1.9), 1, 2, 'vigne|1', BLANC, (0.05, 0.02, 0.95, 0.98))
@piece
def entree_tombeau(b):
    G = hexa('#f2cf9c')
    for sx in (-1, 1):
        P = []; 
        for z, w, d in ((0, 5.4, 5.4), (9.6, 4.0, 4.0)): P += [(-w / 2, -d / 2, z), (w / 2, -d / 2, z), (w / 2, d / 2, z), (-w / 2, d / 2, z)]
        b.pousse(T(sx * 4.8, 0.6, 0)); b.ajoute(P, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], 'brique|0', G, None, 0.17)
        for z in (0.35, 3.2, 6.2): w = 5.4 - 1.4 * z / 9.6 + 0.25; b.boite(T(0, 0, z), w, w, 0.34, 'uni|0', SABLE, 0.05, 0.02)
        b.boite(T(0, 0, 9.9), 4.9, 4.9, 0.7, 'uni|0', SABLE, 0.12); b.boite(T(0, 0, 10.35), 4.4, 4.4, 0.3, 'brique|0', G, 0.05)
        for k in range(3): [glyphe(b, T(-1.15 + 1.15 * j, -2.72 + 0.0729 * (4.05 + k * 0.95), 4.05 + k * 0.95, rx=-0.073), 0.85, k * 3 + j + 4 * (sx > 0), hexa('#ffdca0')) for j in range(3)] if k < 2 else None
        b.boite(T(0, -2.9, 0.4), 3.4, 1.6, 0.8, 'brique|0', G, 0.08, 0.03)                      # gardien assis à tête de scarabée
        b.boite(T(0, -2.5, 1.5), 1.5, 1.1, 1.5, 'uni|0', SABLE, 0.12); b.boite(T(0, -2.3, 2.9), 1.7, 0.95, 1.6, 'uni|0', SABLE, 0.25); [b.boite(T(q * 0.45, -3.2, 1.55), 0.5, 1.1, 0.5, 'uni|0', SABLE, 0.1) for q in (-1, 1)]; [b.boite(T(q * 0.45, -3.6, 1.0), 0.48, 0.45, 1.3, 'uni|0', SABLE, 0.1) for q in (-1, 1)]
        b.roc(T(0, -2.45, 4.0), 1.15, 1.1, 1.1, 'uni|0', SABLE, 4, 2, 5, 0.05, sol=False); [b.tube([(q * 0.2, -2.9, 4.3), (q * 0.42, -3.2, 4.7), (q * 0.12, -3.35, 5.1)], lambda t: 0.09 * (1 - t) + 0.02, 5, 'metal|0', OR) for q in (-1, 1)]; [b.roc(T(q * 0.26, -2.98, 4.05), 0.18, 0.12, 0.18, 'uni|4', AMBRE, 1, 1, 0, 0, sol=False) for q in (-1, 1)]; b.tire()
    tunnel(b, 3.7, 5.3, -0.6, 0.02, 0, 'brique|14', 0.25); [b.boite(T(sx * 2.35, -0.25, 2.7), 1.12, 1.5, 5.4, 'uni|0', SABLE, 0.06, 0.02) for sx in (-1, 1)]; b.boite(T(0, 1.6, 6.9), 6.0, 4.2, 2.2, 'brique|0', G, 0.1); b.boite(T(0, -0.6, 5.65), 5.2, 1.0, 0.9, 'uni|0', SABLE, 0.08); b.boite(T(0, -0.5, 8.1), 6.6, 1.4, 0.5, 'uni|0', SABLE, 0.1)
    b.revol(T(0, -0.75, 7.1, rx=PI / 2), [(0.95, -0.1), (0.95, 0.18), (0.75, 0.26), (0, 0.32)], 20, 'metal|0', OR); [b.tube(courbe([(q * 0.9, -0.85, 7.0), (q * 2.0, -0.85, 7.7), (q * 2.9, -0.8, 7.2)], 8), lambda t: 0.30 * (1 - t) + 0.05, 6, 'metal|0', OR, aplat=0.4) for q in (-1, 1)]; b.roc(T(0, -1.05, 7.1), 0.7, 0.25, 0.9, 'uni|4', hexa('#e0662a'), 1, 2, 0, 0, sol=False)
    for i in range(4): b.boite(T(0, -3.4 + i * 0.75, 0.05 + i * 0.05), 4.6 - 0.2 * i, 0.8, 0.12 + i * 0.1, 'brique|0', G, 0.03, 0.02)
@piece
def entree_glace(b):
    F = hexa('#a8bccd')
    for sx in (-1, 1):
        b.pousse(T(sx * 4.6, 0.5, 0)); mur(b, T(), 4.2, 3.2, lambda x: 8.4, 0.95, 1.6, 'roche|0', F); b.boite(T(0, 0, 8.7), 4.8, 3.8, 0.6, 'roche|0', PALE, 0.1, 0.03)
        for i, (x, y, r, h) in enumerate(((0, 0, 1.0, 4.4), (-1.3, 0.5, 0.55, 2.8), (1.3, -0.4, 0.6, 3.2), (0.4, 1.1, 0.5, 2.2))): cristal(b, T(x, y, 8.8, rx=b.alea(-0.1, 0.1), ry=x * 0.12), r, h)
        for i in range(7): cristal(b, T(-1.9 + i * 0.62, -1.72, 8.5, rx=PI), 0.13, b.alea(0.7, 1.9))
        for x in (-2.4, 2.4): cristal(b, T(x, -1.8, -0.2, ry=x * 0.08, rx=0.15), 0.55, b.alea(2, 3.4))
        b.roc(T(0, -2.2, 0), 3.4, 2.4, 1.0, 'uni|0', hexa('#eef4fa'), 5, 2, 2, 0.2); b.boite(T(0, -1.72, 5.2), 1.5, 0.2, 2.0, 'metal|0', hexa('#8fa6b8'), 0.05); crane(b, T(0, -1.95, 4.9), 1.0, hexa('#e2edf5'), 1); b.tire()
        b.tube(courbe([(sx * 2.7, -1.0, 0), (sx * 2.65, -1.0, 4.4), (sx * 1.9, -1.0, 6.9), (0, -1.0, 9.0)], 14), 0.42, 6, 'glace|9', BLANC, 0.5, rug=0.12); b.tube(courbe([(sx * 2.2, -0.6, 0), (sx * 2.2, -0.6, 4.4), (sx * 1.5, -0.6, 6.4), (0, -0.6, 8.2)], 12), 0.24, 6, 'roche|0', PALE, 0.5); lanterne(b, sx * 1.75, -1.2, 3.2, 1.4, hexa('#8fd0ea'))
    tunnel(b, 4.6, 8.0, -0.55, 0.5, 2, z0=0.4); b.roc(T(0, 3.6, 8.7), 8.4, 5.6, 5.2, 'roche|7', F, 41, 3, 14, sol=False); b.roc(T(0, 5.0, 0), 8.6, 4.4, 8, 'roche|7', F, 42, 3, 14); marches(b, -3.4, 5.2, 3, 0.16, 0.6, PALE); cristal(b, T(0, -0.9, 9.0), 0.7, 3.8)
@piece
def entree_obsidienne(b):
    N = hexa('#a89c98')
    for sx in (-1, 1):
        for i, (x, y, r, h) in enumerate(((3.4, 0, 1.3, 8.2), (4.9, 0.7, 1.4, 10.6), (6.4, 0.2, 1.1, 7.4), (4.3, -1.3, 0.8, 5.2), (5.8, -1.5, 0.75, 3.8), (7.2, -0.9, 0.6, 2.6), (3.2, 1.8, 1.2, 9.4))): pic(b, T(sx * x, y, -0.3, ry=-sx * (0.05 + 0.03 * i), rx=0.04 * (i % 3)), r, h, N, i)
        for i in range(5): b.tube(courbe([(sx * (2.9 + i * 0.7), -1.35 - 0.2 * (i % 2), 0.1), (sx * (3.1 + i * 0.62), -1.5, 1.6 + i * 0.4), (sx * (3.0 + i * 0.75), -1.25, 3.4 + (i % 3))], 8), lambda t: 0.13 * (1 - t) + 0.015, 5, 'braise|4', hexa('#ffcf9a'), 0.7)
        b.tube(courbe([(sx * 2.6, -1.0, 7.4), (sx * 4.2, -1.8, 8.6), (sx * 4.6, -2.8, 10.6), (sx * 3.4, -3.3, 12.6)], 14), lambda t: 0.75 * (1 - t) ** 0.8 + 0.03, 8, 'basalte|0', N, 0.5, cote=0, rug=0.08); brasero(b, sx * 3.0, -3.2, 0, 1.4)
        for i in range(9): t = i / 8; b.pousse(T(sx * lerp(2.3, 0.5, t), -1.5, 6.6 - math.sin(t * PI / 2) * 1.6, ry=sx * (0.9 - t), rz=(i % 2) * PI / 2)); torus(b, T(rx=PI / 2, s=(0.75, 1.15, 1)), 0.22, 0.06, 10, 5, 'metal|0', hexa('#6a605c')); b.tire()
    tunnel(b, 4.8, 6.0, -0.6, 0.3, 3, 'basalte|14'); b.boite(T(0, 0, 7.0), 6.6, 2.6, 2.0, 'basalte|0', N, 0.2, 0.12); b.roc(T(0, 2, 6.6), 9, 4.6, 5.0, 'basalte|0', N, 51, 3, 14, sol=False); crane(b, T(0, -1.55, 6.3), 1.7, hexa('#4a403c'), 1); [b.roc(T(q * 0.32, -2.27, 6.98), 0.26, 0.16, 0.26, 'uni|4', hexa('#ff6a1c'), 1, 1, 0, 0, sol=False) for q in (-1, 1)]
    for i in range(4): b.boite(T(0, -3.4 + i * 0.7, 0.05 + i * 0.07), 5.4 - 0.2 * i, 0.76, 0.14 + i * 0.14, 'basalte|0', N, 0.05, 0.03)

@piece
def arche_elfique(b):
    B = hexa('#efe9dc')
    for sx in (-1, 1):
        b.boite(T(sx * 3.1, 0, 0.18), 1.7, 1.9, 0.36, 'uni|0', B, 0.06, 0.02); b.revol(T(sx * 3.1, 0, 0.34), [(0.78, 0), (0.8, 0.12), (0.55, 0.36), (0.48, 0.6)], 16, 'uni|0', B)
        for k, (r, o, y) in enumerate(((0.30, 0, 0), (0.17, 0.34, -0.3), (0.17, 0.34, 0.3), (0.13, -0.3, 0))): b.tube(courbe([(sx * (3.1 + o * 0.5), y, 0.5), (sx * (3.25 + o * 0.4), y * 0.8, 3.4), (sx * (2.9 + o * 0.6), y * 0.7, 6.0), (sx * (1.6 + o * 0.5), y * 0.4, 8.2), (0, 0, 9.5 + o * 0.6)], 22), lambda t: r * (1 - 0.35 * t), 8, 'uni|0', B, 0.4)
        P = courbe([(sx * 3.4, -0.45, 0.6), (sx * 2.9, -0.45, 2.6), (sx * 3.4, -0.4, 4.6), (sx * 2.4, -0.4, 6.8), (sx * 1.4, -0.35, 8.4), (0, -0.3, 9.3)], 26); b.tube(P, 0.05, 5, 'metal|0', OR)
        for k in range(3, 24, 2): p = P[k]; a = (1 if k % 4 == 1 else -1) * 0.9; feuille3d(b, T(*p, ry=a + sx * 0.5, rx=0.2), 0.5, OR, 'metal|0')
        [b.tube(courbe([(sx * 3.15, 0, z), (sx * 3.9, 0, z + 0.5), (sx * 3.7, 0, z + 1.2), (sx * 3.35, 0, z + 0.95)], 10), lambda t: 0.10 * (1 - t) + 0.02, 6, 'uni|0', B) for z in (4.2, 6.0)]
        lanterne(b, sx * 2.35, -0.05, 5.0, 1.3); b.tube([(sx * 2.35, -0.05, 5.7), (sx * 2.35, 0, 7.2)], 0.02, 4, 'metal|0', OR)
    b.tube(courbe([(-1.2, 0, 8.3), (0, 0, 7.6), (1.2, 0, 8.3)], 10), 0.11, 6, 'uni|0', B); gemme(b, T(0, 0, 9.0), 0.3, 0.7, 'uni|4', hexa('#ffd97a')); [feuille3d(b, T(0, 0, 9.5, ry=a), 1.1, OR, 'metal|0') for a in (-0.8, 0, 0.8)]
def feuille3d(b, m, l, col, mat): b.nappe(lambda u, v: ((u - 0.5) * l * 0.42 * math.sin(PI * min(1, v * 0.95 + 0.04)) ** 0.8, -0.10 * l * (1 - abs(u - 0.5) * 2) - 0.12 * l * v * v, v * l), 2, 4, mat, col, m=m, double=True)

@piece
def grand_arbre(b):
    b.ton = 0.05; C = hexa('#d9cbb8')
    for i in range(7):                                                                          # troncs tressés
        a = i / 7 * 2 * PI; tw = 1.5; P = []
        for k in range(9): t = k / 8; r = lerp(3.3, 1.25, min(1, t * 1.6)) * (1 + 1.1 * (1 - min(1, t * 5)) ** 2) + max(0, t - 0.72) * 9; A = a + tw * t; P.append((math.cos(A) * r, math.sin(A) * r, t * 25 - 0.6))
        b.tube(courbe(P, 30), lambda t: 1.75 * (1 - 0.62 * t) * (1 - 0.35 * max(0, 0.08 - t) / 0.08), 11, 'ecorce_torse|0', C, 0.25, rug=0.16, cote=4, vrille=2.0)
    b.tube([(0, 0, -0.5), (0, 0, 10), (0, 0, 21)], lambda t: 3.0 * (1 - 0.5 * t), 12, 'ecorce_torse|0', hexa('#8a7e70'), 0.25)
    for i in range(9): a = i / 9 * 2 * PI + 0.3; L = b.alea(9, 13); racine(b, [(math.cos(a) * 4, math.sin(a) * 4, 2.2), (math.cos(a + .15) * L * .62, math.sin(a + .15) * L * .62, 1.0), (math.cos(a + .35) * L * .85, math.sin(a + .35) * L * .85, 0.55), (math.cos(a + .3) * L * 1.1, math.sin(a + .3) * L * 1.1, -0.5)], 1.15, 0.14, C, 9, 14)
    bouts = []
    for i in range(12):
        a = i * 2.39996; e = b.alea(0.75, 1.15); L = b.alea(11, 17) * (1 if i < 8 else 0.55); z0 = 17 + (i % 4) * 2.1; P = [(math.cos(a) * 1.6, math.sin(a) * 1.6, z0), (math.cos(a) * L * .42, math.sin(a) * L * .42, z0 + L * .30), (math.cos(a + .2) * L * .75, math.sin(a + .2) * L * .75, z0 + L * .42), (math.cos(a + .3) * L, math.sin(a + .3) * L, z0 + L * (.62 if i < 8 else 1.3))]
        racine(b, P, 0.95, 0.2, C, 8, 14); bouts.append(P[3])
        for sg in (-1, 1): q = Vector(P[2]); d = Vector((math.cos(a + sg * 0.9), math.sin(a + sg * 0.9), 0.5)) * L * 0.36; racine(b, [q, q + d * 0.5 + Vector((0, 0, 0.6)), q + d], 0.42, 0.08, C, 6, 8); bouts.append(tuple(q + d))
    for i, p in enumerate(bouts): r = b.alea(4.6, 6.2); b.houppier((p[0], p[1], p[2] + 1.6), (r, r, r * 0.62), 105, 2.7)
    b.houppier((0, 0, 40), (9, 9, 6), 260, 3.0); b.houppier((0, 0, 33), (12, 12, 6), 200, 3.0)
    for i in range(20): p = bouts[i % len(bouts)]; x, y = p[0] * 0.92 + b.alea(-1.5, 1.5), p[1] * 0.92 + b.alea(-1.5, 1.5); z = p[2] - b.alea(3, 7); b.tube([(x, y, z), (x, y, p[2])], 0.025, 3, 'uni|0', BRUN, bouts=False); lanterne(b, x, y, z - 0.9, 1.7)
    b.roc(T(0, -4.55, 2.2, rx=0.12), 2.6, 1.2, 4.2, 'uni|0', NOIR, 1, 2, 0, 0.05, sol=False); b.roc(T(0, -4.75, 1.7), 1.2, 0.8, 1.6, 'uni|6', AMBRE, 1, 2, 0, 0.05, sol=False); torus(b, T(0, -4.85, 2.3, rx=PI / 2 + 0.12, s=(1, 1.55, 1)), 1.35, 0.24, 18, 7, 'ecorce_torse|0', C)

# ═════════════ OS
@piece
def os_crane(b):
    I = BLANC; n, k = 18, 13; prof = [(4.2, 1.2, 1.4, 1.9), (3.6, 1.9, 2.0, 2.0), (2.6, 2.3, 2.3, 2.0), (1.4, 2.25, 2.1, 1.95), (0.3, 1.75, 1.6, 1.75), (-0.9, 1.35, 1.15, 1.45), (-2.2, 1.15, 0.95, 1.2), (-3.3, 1.05, 0.85, 1.05), (-4.1, 0.75, 0.62, 0.95), (-4.5, 0.25, 0.25, 0.85)]
    P, F, U = [], [], []
    for i, (y, w, h, z) in enumerate(prof):
        for j in range(n): a = j / n * 2 * PI; x, q = math.cos(a), math.sin(a); s = 1.0 if q > 0 else 0.55; P.append((w * x * (1 - 0.14 * max(0, q) ** 2), y, z + h * q * s + 0.16 * bruit((x * 2, y, q * 2))))
    for i in range(len(prof) - 1):
        for j in range(n): a0, b0 = i * n + j, i * n + (j + 1) % n; F.append([a0, a0 + n, b0 + n, b0]); U.append([(j / n * 4, i * .4), (j / n * 4, i * .4 + .4), ((j + 1) / n * 4, i * .4 + .4), ((j + 1) / n * 4, i * .4)])
    F.append(list(range(n))[::-1][::-1]); U.append([(math.cos(j), math.sin(j)) for j in range(n)]); b.ajoute(P, F, 'os|0', I, U)
    for sx in (-1, 1):
        b.roc(T(sx * 1.95, 0.55, 2.35, rz=sx * 0.5), 0.8, 1.5, 1.2, 'uni|0', hexa('#1a120c'), 2, 2, 0, 0, sol=False); b.tube(courbe([(sx * 1.35, -0.75, 2.6), (sx * 2.0, -0.2, 3.3), (sx * 2.45, 1.0, 3.35), (sx * 2.35, 2.0, 2.6)], 10), 0.36, 7, 'os|0', I, rug=0.1); b.roc(T(sx * 0.42, -4.05, 1.35), 0.4, 0.7, 0.42, 'uni|0', hexa('#1a120c'), 2, 2, 0, 0, sol=False)
        b.tube(courbe([(sx * 1.5, 2.6, 3.3), (sx * 2.5, 3.6, 4.1), (sx * 2.9, 4.6, 3.6), (sx * 2.4, 5.0, 2.6)], 14), lambda t: 0.62 * (1 - t) ** 0.8 + 0.04, 9, 'os|0', hexa('#b9a88a'), 0.5, cote=0, rug=0.10)
        b.tube(courbe([(sx * 2.15, 2.5, 1.0), (sx * 1.9, 0.6, 0.35), (sx * 1.25, -2.2, 0.15), (sx * 0.4, -3.9, 0.2)], 12), lambda t: 0.42 * (1 - 0.35 * t), 8, 'os|0', I, 0.5, aplat=0.8)
        for i in range(8): y = -0.2 - i * 0.5; w = 1.42 - i * 0.075; b.tube([(sx * w, y, 0.95), (sx * w * 1.02, y - 0.06, 0.6), (sx * w * 0.95, y - 0.02, 0.62 - (0.9 if i == 6 else 0.5))], lambda t: 0.17 * (1 - t) + 0.01, 6, 'os|0', PALE)
        for i in range(6): y = -0.6 - i * 0.55; w = 1.5 - i * 0.14; b.tube([(sx * w, y, 0.3), (sx * w, y, 0.62), (sx * w * 0.97, y + 0.05, 0.92)], lambda t: 0.13 * (1 - t) + 0.01, 5, 'os|0', PALE)
def vertebre(b, m, s, col=BLANC):
    b.pousse(m @ T(s=s)); b.revol(T(0, 0, 0, rx=PI / 2), [(0, -0.42), (0.42, -0.4), (0.5, -0.32), (0.36, 0), (0.5, 0.32), (0.42, 0.4), (0, 0.42)], 10, 'os|0', col); b.tube([(0, 0, 0.3), (0, 0.15, 0.95), (0, 0.42, 1.45)], lambda t: 0.24 * (1 - 0.7 * t), 6, 'os|0', col, aplat=0.45); [b.tube([(q * 0.35, 0, 0.1), (q * 0.85, 0.1, 0.3), (q * 1.15, 0.2, 0.1)], lambda t: 0.18 * (1 - 0.6 * t), 6, 'os|0', col, aplat=0.6) for q in (-1, 1)]; b.tire()
@piece
def os_cotes(b):
    for i in range(12): t = i / 11; vertebre(b, T(0.3 * math.sin(i), -6 + 12 * t, 0.35 + 0.35 * math.sin(t * PI), rx=0.08 * (6 - i) * 0.3), 1.35 - 0.5 * abs(t - 0.45))
    for i in range(7):
        y = -4.4 + i * 1.5; k = 1 - 0.42 * abs(i - 2.6) / 3.6
        for sx in (-1, 1):
            if (i, sx) in ((6, 1), (4, -1)): continue
            c = 0.62 if (i, sx) == (3, 1) else 1; P = courbe([(sx * 0.5, y, 0.7), (sx * 3.2 * k, y + 0.2, 1.6), (sx * 5.0 * k, y + 0.5, 4.2 * k), (sx * 4.1 * k, y + 0.7, 6.9 * k), (sx * 1.6 * k, y + 0.8, 8.2 * k)], 18); P = P[:int(18 * c)]
            b.tube(P, lambda t: 0.40 * k * (1 - 0.72 * t) + 0.03, 8, 'os|0', BLANC, 0.5, aplat=0.62, rug=0.06)
    P = courbe([(3.2, -5.6, -0.2), (3.6, -4.2, 0.35), (4.6, -2.8, 0.0)], 8); b.tube(P, lambda t: 0.30 * (1 - t) + 0.05, 7, 'os|0', BLANC); b.roc(T(-3.6, 5.2, 0), 1.6, 1.2, 0.5, 'os|0', hexa('#d8c9a6'), 7, 2)
@piece
def os_colonne(b):
    for i in range(17): t = i / 16; vertebre(b, T(0.55 * math.sin(t * 5), -7.6 + 15.2 * t, 0.15 + 0.75 * math.sin(t * PI) ** 0.6 - 0.35 * (t > 0.9), rz=0.25 * math.cos(t * 5), rx=(0.5 - t) * 0.35, ry=b.alea(-0.2, 0.2)), 1.15 - 0.45 * t)
@piece
def os_defense(b):
    b.tube(courbe([(-1.6, 0.2, -0.8), (-1.9, 0, 1.6), (-0.7, -0.1, 4.6), (2.2, 0, 6.8)], 22), lambda t: 0.72 * (1 - t) ** 0.7 + 0.03, 12, 'os|0', BLANC, 0.45, rug=0.05); b.tube(courbe([(1.0, 0.5, -0.4), (1.4, 0.4, 0.8), (2.3, 0.3, 1.7)], 10), lambda t: 0.34 * (1 - t) + 0.03, 8, 'os|0', BLANC, 0.5); b.roc(T(-1.5, 0, 0), 2.4, 1.9, 0.6, 'gres|7', PALE, 3, 2)

# ═════════════ DÉSERT
def strate(b, i0, amp=0.20, f=1.15, axe=None):
    """érosion en terrasses : décale chaque sommet horizontalement selon son altitude"""
    for i in range(i0, len(b.v)):
        p = b.v[i]; k = p.z * f + bruit((p.x * 0.12, p.y * 0.12, 0)) * 1.2; q = amp * ((math.floor(k) * 0.618 % 1) - 0.5) * 2 + amp * 0.5 * (abs(k % 1 - 0.5) - 0.25); c = axe(p) if axe else Vector((0, 0, p.z)); d = p - c; d.z = 0
        if d.length > 1e-3: b.v[i] = p + d.normalized() * q
def arche(b, L, H, r, prof, g):
    i0 = len(b.v); P = courbe([(-L * .46, 0, -1.2), (-L * .43, 0.3, H * .42), (-L * .22, 0, H * .82), (L * .06, -0.3, H * .90), (L * .30, 0, H * .70), (L * .42, 0.2, H * .34), (L * .44, 0, -1.2)], 34)
    b.tube(P, lambda t: r * (1.35 - 1.05 * math.sin(PI * t) ** 0.8 + 0.12 * math.sin(t * 19 + g)), 18, 'gres|0', BLANC, 0.16, aplat=prof, rug=0.22); strate(b, i0, 0.30, 1.1, lambda p: min(P, key=lambda q: (q - p).length_squared))
    for x, X, Y, Z in ((-L * .44, r * 3.4, r * 3.2, H * .16), (L * .43, r * 3.2, r * 3.0, H * .13), (-L * .25, r * 1.4, r * 1.3, H * .06), (L * .22, r * 1.0, r * 1.2, H * .05)): b.roc(T(x, b.alea(-.4, .4), 0, rz=x), X, Y, Z, 'gres|7', BLANC, int(x * 7) + 60, 3 if Z > 1 else 2, 12, strates=3)
@piece
def arche_gres_1(b): arche(b, 25, 17.4, 2.3, 1.15, 1)
@piece
def arche_gres_2(b): arche(b, 13, 11.2, 1.45, 1.2, 4)
def pilier(b, R, H, g, chapeau):
    i0 = len(b.v); pr = [(R * (0.62 + 0.38 * (1 - t) ** 2.2 + 0.13 * math.sin(t * 9 + g) - 0.22 * math.exp(-((t - 0.8) / 0.09) ** 2)), t * H - 0.4) for t in [i / 26 for i in range(27)]]; pr.append((0, H - 0.2)); b.revol(T(), pr, 18, 'gres|0', BLANC, 0.18, lambda a, z: 1 + 0.20 * bruit((math.sin(a) * 1.3, math.cos(a) * 1.3 + g, z * 0.10))); strate(b, i0, 0.22, 1.25)
    b.roc(T(0.15 * R, 0, H * 0.93, rz=g), R * chapeau, R * chapeau * 0.9, H * 0.13, 'gres|7', BLANC, g + 3, 3, 9, strates=3, sol=False); [b.roc(T(math.cos(a) * R * 1.1, math.sin(a) * R * 1.1, 0, rz=a), R * .8, R * .7, R * .42, 'gres|7', BLANC, i + g, 2, strates=2) for i, a in enumerate((0.4, 2.3, 4.4))]
@piece
def pilier_gres_1(b): pilier(b, 2.7, 14.2, 2, 2.0)
@piece
def pilier_gres_2(b): pilier(b, 1.7, 7.6, 5, 1.9)
def fut(b, h, w0, w1, col, m=None, pointe=True):
    P = [(sx * w / 2, sy * w / 2, z) for z, w in ((0, w0), (h, w1)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b.ajoute(P, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], 'uni|0', SABLE, None, 0.4, m)
    if pointe: b.ajoute([(-w1 * .56, -w1 * .56, h), (w1 * .56, -w1 * .56, h), (w1 * .56, w1 * .56, h), (-w1 * .56, w1 * .56, h), (0, 0, h + w1 * 1.35)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [3, 2, 1, 0]], 'metal|0', OR, None, 0.5, m)
    for k in range(int(h / 1.15) - 1): z = 1.4 + k * 1.15; w = lerp(w0, w1, z / h); p = (w0 - w1) / 2 / h; [glyphe(b, (m or T()) @ T(rz=q * PI / 2) @ T(0, -w / 2 - 0.012, z, rx=-p), w * 0.62, k * 3 + q) for q in range(4)]
@piece
def obelisque(b):
    b.boite(T(0, 0, 0.2), 3.0, 3.0, 0.5, 'uni|0', SABLE, 0.08, 0.04); b.boite(T(0, 0, 0.65), 2.3, 2.3, 0.5, 'uni|0', SABLE, 0.08, 0.03); b.pousse(T(0, 0, 0.88)); fut(b, 8.6, 1.55, 0.98, PALE); b.tire()
@piece
def obelisque_brise(b):
    b.boite(T(-1.8, 0, 0.12), 2.9, 2.9, 0.5, 'uni|0', SABLE, 0.08, 0.05); b.pousse(T(-1.8, 0, 0.35, ry=0.05)); fut(b, 3.1, 1.55, 1.36, PALE, None, False); b.roc(T(0, 0, 3.1), 1.45, 1.4, 1.0, 'uni|0', SABLE, 3, 2, 14, sol=False); b.tire()
    b.pousse(T(0.4, -0.5, 0.45, ry=PI / 2 + 0.12, rz=-0.25)); fut(b, 3.3, 1.3, 1.0, PALE); b.tire(); [b.roc(T(x, y, 0, rz=x), .8, .7, .5, 'uni|0', SABLE, i, 2) for i, (x, y) in enumerate(((0.2, 1.1), (-3.2, -1.3), (1.5, -1.4)))]
def palmier(b, H, dx, n, L):
    P = courbe([(0, 0, -0.3), (dx * .12, 0, H * .35), (dx * .5, 0, H * .72), (dx, 0, H)], 24); b.tube(P, lambda t: (0.24 - 0.09 * t + 0.12 * max(0, 0.12 - t) / 0.12) * (1.10 if int(t * 23) % 2 else 0.93), 9, 'ecorce|0', hexa('#fff2d2'), 0.7); c = P[-1]
    b.roc(T(c.x, c.y, c.z - 0.05), 0.55, 0.55, 0.6, 'ecorce|0', hexa('#a98a5a'), 1, 2, 0, 0.2, sol=False); [b.roc(T(c.x + .26 * math.cos(a), c.y + .26 * math.sin(a), c.z - .22), .24, .24, .28, 'uni|0', hexa('#7a4f2a'), 2, 1, 0, 0, sol=False) for a in (0.3, 1.9, 3.4, 5.0)]
    for i in range(n):
        a = i * 2.39996; e = 0.95 - 1.15 * (i / n); l = L * b.alea(0.85, 1.1); d = Vector((math.cos(a), math.sin(a), 0)); w = Vector((-d.y, d.x, 0)); tw = b.alea(-0.2, 0.2)
        def f(u, v): s = v * l; p = c + d * s * math.cos(e * (1 - v * 0.4)) * (1 - 0.18 * v) + Vector((0, 0, s * math.sin(e) * (1 - v * 0.7) - (v ** 2.1) * l * 0.62)); k = (u - 0.5) * 2; return p + w * k * l * 0.21 + Vector((0, 0, -abs(k) * l * 0.10 + k * tw * 0.3))
        r = FL['palme']; P2 = [f(i2 / 2, j / 6) for j in range(7) for i2 in range(3)]; F, U = [], []
        for j in range(6):
            for i2 in range(2): q = j * 3 + i2; F.append([q, q + 1, q + 4, q + 3]); uu = lambda I, J: (lerp(r[0], r[2], J / 6), lerp(r[1], r[3], I / 2)); U.append([uu(i2, j), uu(i2 + 1, j), uu(i2 + 1, j + 1), uu(i2, j + 1)])
        b.ajoute(P2, F, 'flore|2', b.teinte(BLANC, 0.12) if i < n * 0.8 else hexa('#cda860'), U)
@piece
def palmier_1(b): palmier(b, 7.6, 1.5, 17, 3.7)
@piece
def palmier_2(b): palmier(b, 4.8, -0.9, 15, 3.5)
@piece
def cactus_1(b):
    V = hexa('#6f9a54'); b.ton = 0.04; f = lambda r: (lambda t: r * (1 if t < 0.88 else math.sqrt(max(0.02, 1 - ((t - 0.88) / 0.13) ** 2))))
    b.tube([(0, 0, -0.2 + i * 0.33) for i in range(14)], f(0.34), 16, 'uni|0', V, 0.6, cote=8)
    for sx, z, h in ((-1, 1.5, 1.7), (1, 2.1, 1.35)): b.tube(courbe([(0, 0, z), (sx * 0.62, 0, z + 0.05), (sx * 0.85, 0, z + 0.45), (sx * 0.86, 0, z + h)], 14), f(0.22), 12, 'uni|0', V, 0.6, cote=6)
    [b.roc(T(x, 0, z), .22, .22, .18, 'uni|0', hexa('#e5679a'), i, 1, 0, 0.3, sol=False) for i, (x, z) in enumerate(((0.05, 4.1), (-0.86, 3.2), (0.86, 3.45)))]
@piece
def cactus_2(b):
    for i, (x, y, r) in enumerate(((0, 0, 0.5), (0.52, 0.22, 0.32), (-0.42, 0.36, 0.28), (0.2, -0.5, 0.24))): b.revol(T(x, y, -0.05), [(r * math.sin(a) + 0.001, r * 1.7 * (1 - math.cos(a)) / 2 + 0.0) for a in [k / 8 * PI for k in range(9)]][:-1] + [(0, r * 1.62)], 20, 'uni|0', hexa('#7fa35c'), 0.6, lambda a, z: 1 + 0.09 * math.cos(a * 10)); b.roc(T(x, y, r * 1.6), r * .5, r * .5, .14, 'uni|0', hexa('#f0b23c'), i, 1, 0, 0.3, sol=False)
def cartes(b, n, R, h, l, rect, mat='flore|2', col=BLANC, pli=0.12, dehors=0.25, ny=2):
    for i in range(n):
        a = i * 2.39996; r = R * math.sqrt((i + 0.5) / n); x, y = r * math.cos(a), r * math.sin(a); t = b.alea(0, PI); H = h * b.alea(0.8, 1.05); d = Vector((math.cos(a), math.sin(a), 0)) * dehors * r / max(R, 0.01) * H; c = Vector((math.cos(t), math.sin(t), 0)); q = rect if b.alea() < 0.5 else (rect[2], rect[1], rect[0], rect[3])
        b.nappe(lambda u, v: Vector((x, y, -0.03 + v * H)) + c * (u - 0.5) * l + d * v * v + Vector((-c.y, c.x, 0)) * pli * math.sin(u * PI), 2 if pli else 1, ny, mat, b.teinte(col, 0.12), q)
@piece
def buisson_sec(b): cartes(b, 7, 0.35, 1.2, 1.25, FL['brindille'], dehors=0.5)

# ═════════════ NEIGE
def cristal(b, m, r, h, mat='glace|9', col=BLANC):
    k = [b.alea(0.8, 1.15) for _ in range(6)]; dx, dy = b.alea(-.25, .25) * r, b.alea(-.25, .25) * r; n = 6; P = [(r * 0.86 * q * math.cos(i * PI / 3), r * 0.86 * q * math.sin(i * PI / 3), 0) for i, q in enumerate(k)] + [(r * q * math.cos(i * PI / 3), r * q * math.sin(i * PI / 3), h * (0.62 + 0.14 * k[(i + 2) % 6])) for i, q in enumerate(k)] + [(dx, dy, h)]
    b.ajoute(P, [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[n + i, n + (i + 1) % n, 12] for i in range(n)], mat, b.teinte(col, 0.1), [[(i / 3, 0), (i / 3 + .33, 0), (i / 3 + .33, h * .3), (i / 3, h * .3)] for i in range(n)] + [[(i / 3, h * .3), (i / 3 + .33, h * .3), (i / 3 + .16, h * .42)] for i in range(n)], 1, m)
def gerbe(b, n, R, H, r):
    cristal(b, T(0, 0, -0.3, rx=0.06, ry=0.05), r, H + 0.3)
    for i in range(n): a = i * 2.39996 + 0.4; q = 0.35 + 0.65 * (i + 1) / n; e = 0.25 + 0.55 * q; cristal(b, T(math.cos(a) * R * q, math.sin(a) * R * q, -0.25, rx=-math.sin(a) * e, ry=math.cos(a) * e), r * b.alea(0.4, 0.72), H * (1.02 - 0.62 * q) * b.alea(0.8, 1.1))
    b.roc(T(0, 0, 0), R * 1.7, R * 1.6, R * 0.5, 'roche|7', FROID, 4, 2, 10)
@piece
def cristal_glace_1(b): gerbe(b, 9, 1.0, 3.5, 0.44)
@piece
def cristal_glace_2(b): gerbe(b, 13, 1.7, 7.4, 0.88)
@piece
def cristal_glace_3(b): gerbe(b, 6, 0.48, 1.25, 0.2)

# ═════════════ VOLCAN
def prisme(b, x, y, r, h, col): P = []; a0 = 0.2; t = (b.alea(-.12, .12), b.alea(-.12, .12)); P = [(x + r * math.cos(i * PI / 3 + a0), y + r * math.sin(i * PI / 3 + a0), -0.4) for i in range(6)] + [(x + r * .96 * math.cos(i * PI / 3 + a0), y + r * .96 * math.sin(i * PI / 3 + a0), h + r * (t[0] * math.cos(i * PI / 3) + t[1] * math.sin(i * PI / 3))) for i in range(6)] + [(x + r * .8 * math.cos(i * PI / 3 + a0), y + r * .8 * math.sin(i * PI / 3 + a0), h + 0.07) for i in range(6)]; b.ajoute(P, [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)] + [[6 + i, 6 + (i + 1) % 6, 12 + (i + 1) % 6, 12 + i] for i in range(6)] + [[12, 13, 14, 15, 16, 17]], 'basalte|0', b.teinte(col, 0.22), None, 0.45)
def orgues(b, N, r, f):
    for q in range(-N, N + 1):
        for s in range(-N, N + 1):
            if abs(q + s) > N: continue
            x, y = r * 1.73 * (q + s / 2), r * 1.5 * s; d = math.hypot(x, y) / (r * 1.73 * N + 0.01); h = f(d, x, y) * b.alea(0.82, 1.15)
            if h > 0.25: prisme(b, x, y, r * 0.985, h, hexa('#b3a8a4'))
@piece
def basalte_1(b): orgues(b, 3, 0.52, lambda d, x, y: 5.2 * (1 - d) ** 0.7 + 0.5)
@piece
def basalte_2(b): orgues(b, 4, 0.66, lambda d, x, y: max(0.4, 8.8 - 7.8 * d - 0.35 * x))
@piece
def basalte_3(b): orgues(b, 3, 0.40, lambda d, x, y: 1.35 - 1.0 * d)
def pic(b, m, r, h, col, g=0):
    n = 6; P, F = [], []; k = [b.alea(0.75, 1.2) for _ in range(n)]; z = [0, 0.35, 0.7, 1]; w = [1, 0.8, 0.42, 0]; dx, dy = b.alea(-.4, .4) * r, b.alea(-.4, .4) * r
    for j in range(3): P += [(r * w[j] * k[(i + j) % n] * math.cos(i * PI / 3 + j * .2) + dx * z[j] ** 2, r * w[j] * k[(i + j) % n] * math.sin(i * PI / 3 + j * .2) + dy * z[j] ** 2, h * (z[j] + (0.06 * (k[i] - 1) if j else 0))) for i in range(n)]
    P.append((dx, dy, h)); F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(2) for i in range(n)] + [[2 * n + i, 2 * n + (i + 1) % n, 3 * n] for i in range(n)]; b.ajoute(P, F, 'basalte|0', b.teinte(col, 0.15), None, 0.4, m)
@piece
def rocher_lave(b):
    b.roc(T(0, 0, -0.1), 3.8, 3.4, 2.2, 'braise|4', BLANC, 4, 3, 10, ech=0.22); [b.roc(T(math.cos(a) * r, math.sin(a) * r, z, rz=a, rx=0.2), X, X * .9, Z, 'basalte|0', hexa('#b3a8a4'), i, 2, 12) for i, (a, r, z, X, Z) in enumerate(((0.3, 1.4, 0, 1.9, 1.7), (1.9, 1.3, 0, 1.7, 2.2), (3.4, 1.5, 0, 2.0, 1.3), (4.9, 1.3, 0, 1.8, 1.9), (0.9, 0.3, 1.5, 1.9, 1.5)))]; [pic(b, T(x, y, 0.8, ry=x * .3, rx=-y * .3), .45, 2.0, hexa('#a89c98')) for x, y in ((0.9, 0.5), (-0.8, 0.3))]
def branche(b, p, d, l, r, prof, mat, col, tord=0.35, div=(2, 3), mini=0.035):
    q = p + d * l; mil = p + d * l * 0.5 + Vector(b.r.normal(size=3)) * l * 0.08; P = courbe([p - d * r * 0.5, mil, q], 6); b.tube(P, lambda t: lerp(r, r * 0.68, t), max(5, int(9 - (3 - prof))), mat, col, 0.5, rug=0.12, bouts=prof == 0)
    if prof == 0 or r < mini: return
    n = div[0] if b.alea() < 0.6 else div[1]
    for i in range(n): e = Vector(b.r.normal(size=3)); e = (e - d * e.dot(d)).normalized(); branche(b, q - d * r * 0.3, (d + e * b.alea(tord, tord * 2.1) + Vector((0, 0, 0.16))).normalized(), l * b.alea(0.6, 0.85), r * 0.66, prof - 1, mat, col, tord, div, mini)
def calcine(b, H, r, prof):
    N = hexa('#6e6664'); [racine(b, [(0, 0, 0.7), (math.cos(a) * r * 2.4, math.sin(a) * r * 2.4, 0.25), (math.cos(a) * r * 4.4, math.sin(a) * r * 4.4, -0.25)], r * 0.6, 0.05, N, 7, 8, 'ecorce_morte|0') for a in (0.3, 1.6, 2.8, 4.1, 5.3)]
    P = courbe([(0, 0, -0.3), (0.12, 0.08, H * .22), (-0.1, 0, H * .45)], 10); b.tube(P, lambda t: r * (1.25 - 0.5 * t), 11, 'ecorce_morte|0', N, 0.5, rug=0.2, cote=4, vrille=1.0)
    c = Vector((-0.1, 0, H * .43)); [branche(b, c, Vector((math.cos(a) * .7, math.sin(a) * .7, e)).normalized(), H * k, r * .56, prof, 'ecorce_morte|0', N, 0.45) for a, e, k in ((0.2, 1.2, .21), (2.3, .9, .18), (4.2, 1.5, .23))]
    for i in range(5): a = i * 1.9; b.tube(courbe([(math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, 0.15 + .2 * i), (math.cos(a + .25) * r * 1.02, math.sin(a + .25) * r * 1.02, H * .15 + .2 * i), (math.cos(a + .1) * r * .86, math.sin(a + .1) * r * .86, H * .28 + .15 * i)], 6), lambda t: r * .14 * math.sin(PI * min(.97, t + .05)) + .008, 4, 'braise|4', hexa('#ffd8a8'), 0.8)
@piece
def arbre_calcine_1(b): calcine(b, 8.6, 0.42, 3)
@piece
def arbre_calcine_2(b): calcine(b, 6.6, 0.36, 3)
@piece
def arbre_calcine_3(b):
    N = hexa('#6e6664'); b.tube(courbe([(0, 0, -0.3), (0, 0, 1.0), (0.08, 0, 1.9)], 8), lambda t: 0.52 - 0.12 * t, 11, 'ecorce_morte|0', N, 0.5, rug=0.2, cote=4); [b.tube([(0.08 + .32 * math.cos(a), .32 * math.sin(a), 1.7), (0.08 + .36 * math.cos(a), .36 * math.sin(a), 1.7 + h)], lambda t: .12 * (1 - t) + .01, 5, 'ecorce_morte|0', N) for a, h in ((0, 1.1), (1.1, .5), (2.2, .85), (3.3, .4), (4.4, 1.2), (5.4, .6))]
    b.roc(T(.08, 0, 1.75), .72, .72, .25, 'braise|4', BLANC, 3, 2, 0, 0.2, sol=False); [racine(b, [(0, 0, .6), (math.cos(a) * .9, math.sin(a) * .9, .2), (math.cos(a) * 1.6, math.sin(a) * 1.6, -.2)], .28, .04, N, 6, 7, 'ecorce_morte|0') for a in (0.5, 2.0, 3.3, 4.9)]

# ═════════════ FORÊT ET MARAIS
def champ(b, m, H, R, col, lueur=0, taches=0, pied=PALE, galbe=0.55, pench=0.12):
    b.pousse(m); P = courbe([(0, 0, -0.1 * H), (pench * H * .3, 0, H * .3), (pench * H, 0, H * .82)], 9); c = P[-1]; b.tube(P, lambda t: R * .17 * (1.45 - 1.1 * t + .75 * t * t), 10, 'uni|0', pied, 0.5, cote=0, rug=0.06)
    b.revol(T(c.x, c.y, c.z - R * .10, ry=pench * 1.6), [(R * .15, 0.02 * R), (R * .55, R * .10), (R * .97, R * .02)], 22, 'uni|4' if lueur else 'uni|0', hexa('#ffb45a') if lueur == 4 else (hexa('#58d0b0') if lueur else hexa('#e8d3ac')), 0.6, lambda a, z: 1 + 0.02 * math.cos(a * 22))
    b.revol(T(c.x, c.y, c.z - R * .10, ry=pench * 1.6), [(R * .97, R * .02), (R * 1.02, R * .10), (R * .95, R * .26), (R * .72, R * galbe * .78), (R * .38, R * galbe), (0, R * galbe * 1.08)], 22, 'uni|0', col, 0.45, lambda a, z: 1 + 0.05 * math.sin(a * 3 + H) + 0.03 * math.sin(a * 7))
    if taches:
        for i in range(taches): a = i * 2.39996; t = 0.25 + 0.6 * ((i * .618) % 1); r = R * t; z = R * galbe * 1.05 * math.sqrt(max(0, 1 - (t * .98) ** 2.6)); n = Vector((math.cos(a) * t, math.sin(a) * t, .75)).normalized(); q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4(); s = R * b.alea(.07, .15); b.revol(T(c.x, c.y, c.z - R * .10, ry=pench * 1.6) @ T(math.cos(a) * r, math.sin(a) * r, z) @ q, [(s, -s * .3), (s * .85, s * .22), (0, s * .36)], 8, 'uni|0', CREME)
    b.revol(T(P[5].x, 0, P[5].z), [(R * .16, R * .07), (R * .30, -R * .03), (R * .27, -R * .07), (R * .14, 0)], 16, 'uni|0', pied, rayon=lambda a, z: 1 + .10 * math.cos(a * 6)); b.tire()
@piece
def champi_geant_1(b): champ(b, T(), 4.8, 2.05, hexa('#c2491f'), 0, 16); champ(b, T(1.15, -.7, 0, rz=1), 1.5, .62, hexa('#d0641f'), 0, 7); champ(b, T(-.9, -.9, 0, rz=3), .95, .42, hexa('#d0641f'), 0, 5)
@piece
def champi_geant_2(b): champ(b, T(rz=.4), 8.2, 3.1, hexa('#b06a2c'), 4, 0, hexa('#d8c4a0'), .42, .07); champ(b, T(1.5, .9, 0, rz=2.2), 4.4, 1.5, hexa('#bf7c34'), 4, 0, hexa('#d8c4a0'), .42); champ(b, T(-1.5, .4, 0, rz=4.0), 3.0, 1.1, hexa('#a55f28'), 4, 0, hexa('#d8c4a0'), .42)
@piece
def champi_geant_3(b): [champ(b, T(x, y, 0, rz=i * 1.3), h, r, hexa('#3f7f78'), 1, 6, hexa('#a9c4b4'), .8, .16) for i, (x, y, h, r) in enumerate(((0, 0, 2.7, 1.0), (1.2, .4, 1.9, .72), (-1.1, .5, 1.6, .66), (.4, -1.0, 1.2, .5), (-.8, -.8, .8, .36), (1.4, -.8, .7, .3)))]
@piece
def roseaux_1(b): cartes(b, 9, 0.6, 2.2, 1.0, FL['roseau'], dehors=.2); cartes(b, 3, 0.4, 2.3, .9, FL['quenouille'], dehors=.1)
@piece
def roseaux_2(b): cartes(b, 16, 1.05, 2.4, 1.15, FL['roseau'], dehors=.22); cartes(b, 7, 0.9, 2.8, 1.1, FL['quenouille'], dehors=.1)
def nenu(b, L):
    for x, y, r, a in L: b.nappe(lambda u, v: (x + ((u - .5) * math.cos(a) - (v - .5) * math.sin(a)) * 2 * r, y + ((u - .5) * math.sin(a) + (v - .5) * math.cos(a)) * 2 * r, .025 + .09 * r * ((u - .5) ** 2 + (v - .5) ** 2) * 4), 3, 3, 'flore|2', b.teinte(BLANC, .15), FL['nenuphar'])
def lotus(b, x, y, s): [b.nappe(lambda u, v, k=k: (x + (u - .5) * 2 * s * (1 - .25 * k), y + (v - .5) * 2 * s * (1 - .25 * k), .06 + .05 * k * s + 2.2 * s * (1 - .1 * k) * ((u - .5) ** 2 + (v - .5) ** 2) * (1 + .6 * k)), 4, 4, 'flore|2', BLANC, FL['lotus']) for k in range(3)]
@piece
def nenuphar_1(b): nenu(b, ((0, 0, .62, 0), (.72, .5, .4, 2), (-.65, .45, .46, 4), (.1, -.8, .36, 1))); lotus(b, .25, .15, .24)
@piece
def nenuphar_2(b): nenu(b, ((0, 0, .8, 0), (1.3, .5, .6, 2), (-1.2, .6, .7, 4), (.3, -1.2, .55, 1), (-1.1, -.9, .5, 5), (1.3, -.8, .45, 3), (.2, 1.3, .5, 2.4))); lotus(b, .4, .25, .3); lotus(b, -1.0, -.4, .22)
@piece
def souche(b):
    b.revol(T(), [(0.98, -0.2), (0.80, 0.12), (0.68, 0.5), (0.70, 0.86), (0.62, 0.95)], 18, 'ecorce|0', BLANC, .6, lambda a, z: 1 + .14 * math.cos(a * 5) * (1.2 - z) + .06 * math.sin(a * 11)); [b.revol(T(0, 0, .94 - .004 * i), [(r, 0), (r * .8, .006), (r * .8 - .001, .006)] if i < 4 else [(r, 0), (0, .006)], 18, 'uni|0', hexa('#c99a62') if i % 2 else hexa('#a8763f'), rayon=lambda a, z: 1 + .05 * math.cos(a * 5)) for i, r in enumerate((.63, .50, .40, .30, .19))]
    [racine(b, [(math.cos(a) * .6, math.sin(a) * .6, .3), (math.cos(a) * 1.0, math.sin(a) * 1.0, .1), (math.cos(a + .3) * 1.5, math.sin(a + .3) * 1.5, -.2)], .24, .04, BLANC, 6, 7, 'ecorce|0') for a in (0.2, 1.4, 2.7, 3.9, 5.2)]; [champ(b, T(math.cos(a) * .78, math.sin(a) * .78, z, s=.3), 1, .5, hexa('#d08a3c')) for a, z in ((4.0, .3), (4.4, .12), (5.7, .25))]
@piece
def tronc_couche(b):
    P = courbe([(-3.6, 0, .55), (-1, .06, .5), (1.4, -.05, .48), (3.5, .1, .4)], 14); b.tube(P, lambda t: .62 - .14 * t, 14, 'ecorce|0', BLANC, .6, rug=.10, cote=5, bouts=False); [b.revol(T(*P[i], ry=s * PI / 2, rz=.03), [(r, 0), (r * .72, -.02), (r * .62, -.5), (0, -.55)], 14, 'uni|0', hexa('#7d5530')) for i, s, r in ((0, -1, .62), (13, 1, .48))]
    [b.tube([(x, 0, .8), (x + .2 * s, .3 * s, 1.15), (x + .35 * s, .5 * s, 1.5)], lambda t: .13 * (1 - .6 * t), 7, 'ecorce|0', BLANC) for x, s in ((-1.7, 1), (.9, -1), (2.3, 1))]
    for i in range(9): x = -2.8 + i * .62 + b.alea(-.2, .2); b.roc(T(x, -.45 + b.alea(-.1, .1), .62 + b.alea(-.1, .15), rx=.2), .42, .30, .09, 'uni|0', hexa('#d98f3e'), i, 1, 0, .15, sol=False)
    for i in range(5): b.roc(T(-2.6 + i * 1.3, .05, 1.0 - .05 * i, rz=i), 1.0, .62, .18, 'uni|0', hexa('#7c8f3e'), i, 2, 0, .3, sol=False)
@piece
def racine_arche(b):
    racine(b, [(-4.0, 0, -.5), (-3.3, .2, 2.4), (-1.0, 0, 4.4), (1.8, -.2, 4.0), (3.6, 0, 1.8), (4.0, .1, -.5)], .62, .5, n=11, k=26); racine(b, [(-3.2, -.8, -.4), (-2.9, -.4, 1.8), (-1.2, -.4, 3.6), (1.2, .5, 3.9), (3.0, .5, 2.2), (3.4, .8, -.4)], .3, .26, n=8, k=22); [racine(b, [(x, 0, z), (x + .15, -.2, z - .7), (x - .1, -.1, z - 1.5)], .09, .02, n=5, k=6) for x, z in ((-1.4, 3.8), (.2, 4.0), (1.6, 3.6))]
    [racine(b, [(s * 3.8, 0, .6), (s * 4.3, -.6, .3), (s * 4.5, -1.3, -.2)], .3, .05, n=6, k=6) for s in (-1, 1)]

# ═════════════ ROCHERS
@piece
def rocher_1(b): b.roc(T(), 5.0, 4.6, 4.6, 'roche|7', BLANC, 101, 4, 16, ech=.28); b.roc(T(2.0, -1.5, 0, rz=2), 2.6, 2.2, 1.9, 'roche|7', BLANC, 102, 3, 13, ech=.28); b.roc(T(-2.1, -1.2, 0, rz=1), 1.7, 1.6, 1.0, 'roche|7', BLANC, 103, 2)
@piece
def rocher_2(b): b.roc(T(-1, .4, 0), 6.6, 6.0, 6.8, 'roche|7', BLANC, 111, 4, 18, ech=.25); b.roc(T(2.7, -.6, 0, rz=2), 4.4, 4.6, 4.2, 'roche|7', BLANC, 112, 3, 15, ech=.25); b.roc(T(-2.7, -2.4, 0, rz=1), 3.0, 2.6, 1.9, 'roche|7', BLANC, 113, 3, ech=.25); b.roc(T(1.0, -3.0, 0), 1.6, 1.5, .9, 'roche|7', BLANC, 114, 2, ech=.25)
@piece
def rocher_3(b): b.roc(T(0, .2, -.3), 3.5, 3.2, 9.4, 'roche|7', BLANC, 121, 4, 18, ech=.28); b.roc(T(1.2, -.8, 0, ry=.15), 2.4, 2.2, 5.4, 'roche|7', BLANC, 122, 3, 14, ech=.28); b.roc(T(-1.4, -.9, 0, rz=1), 2.0, 2.0, 2.2, 'roche|7', BLANC, 123, 3, ech=.28)
@piece
def falaise(b):
    for i, (x, y, X, Y, Z) in enumerate(((-5.8, .8, 6.6, 6.4, 11.4), (-.6, 1.2, 7.4, 7.0, 14.6), (5.2, 1.0, 7.0, 6.4, 12.6), (-3.2, -1.9, 4.8, 3.8, 7.6), (2.6, -2.0, 5.0, 3.8, 8.8), (7.2, -1.6, 3.6, 3.4, 5.4), (-7.4, -2.0, 3.2, 3.0, 3.6), (.2, -3.4, 2.8, 2.2, 2.6))): b.roc(T(x, y, -.4, rz=i * .7), X, Y, Z, 'roche|7', BLANC, 131 + i, 4 if Z > 9 else 3, 17, .2, 1.4, ech=.2)
@piece
def menhir(b):
    b.roc(T(0, 0, -.2, ry=.05), 1.5, .95, 4.6, 'roche|7', PALE, 141, 3, 14, .08, ech=.4); [glyphe(b, T(.02 - .03 * i, -.47 + .02 * i, 1.3 + i * .75, rx=-.02), .55, 5 + i * 3) for i in range(3)]; [b.roc(T(x, y, 0, rz=x), .6, .5, .35, 'roche|7', PALE, 142 + i, 2) for i, (x, y) in enumerate(((.75, -.3), (-.7, .2), (-.3, -.6)))]

# ═════════════ RUINES ET STATUES
@piece
def ruine_mur(b): mur(b, T(), 5.8, .85, lambda x: 3.7 - .9 * max(0, x) - .5 * abs(math.sin(x * 2.3)), .52, .95, col=PIERRE, trou=lambda x, z: abs(x + 1.3) < .55 and 1.2 < z < 2.5); [b.boite(T(x, y, .14, rz=x), .8, .6, .42, 'roche|7', PIERRE, .06, .06) for x, y in ((2.2, -.9), (1.2, -.75), (2.7, .8))]
@piece
def ruine_arche(b):
    for sx in (-1, 1): mur(b, T(sx * 2.25, 0, 0), 1.35, 1.3, lambda x: 3.3, .55, .9)
    for i in range(11):
        a = PI * (i + .5) / 11
        if i in (8,): continue
        b.boite(T(-math.cos(a) * 2.2, b.alea(-.03, .03), 3.15 + math.sin(a) * 2.2, ry=a - PI / 2), .66, 1.25, .95, 'roche|0', PIERRE, .06, .03)
    b.boite(T(0, -.62, 5.42), .7, .2, 1.0, 'roche|0', PALE, .06); glyphe(b, T(0, -.735, 5.42), .5, 6); [b.boite(T(x, y, .2, rz=x * 2, rx=.2), .85, .7, .55, 'roche|7', PIERRE, .07, .06) for x, y in ((1.0, -1.0), (1.9, 1.1), (-.8, .8))]
def colonne(b, m, h, brise=False):
    b.pousse(m); b.boite(T(0, 0, .16), 1.5, 1.5, .34, 'roche|0', PIERRE, .06, .03); b.revol(T(0, 0, .3), [(.68, 0), (.7, .12), (.58, .28)], 18, 'uni|0', PALE); n = round(h / 1.1)
    for i in range(n): z = .55 + i * 1.1; b.revol(T(b.alea(-.03, .03), b.alea(-.03, .03), z, rz=b.alea(0, .3)), [(.50, 0), (.54 - .012 * i, .04), (.53 - .012 * i, 1.04), (.49, 1.08)] + ([(.2, 1.3), (0, 1.12)] if brise and i == n - 1 else [(0, 1.08)]), 20, 'uni|0', hexa('#ded5c2'), .5, lambda a, zz: 1 - .055 * abs(math.sin(a * 5)) ** .5)
    if not brise: z = .55 + n * 1.1; b.revol(T(0, 0, z), [(.46, 0), (.62, .2), (.74, .34), (.72, .42), (0, .42)], 18, 'uni|0', PALE); b.boite(T(0, 0, z + .5), 1.6, 1.6, .24, 'roche|0', PIERRE, .06, .03)
    b.tire()
@piece
def ruine_colonne(b): colonne(b, T(), 3.9)
@piece
def ruine_colonne_brisee(b): colonne(b, T(-1.2, 0, 0), 1.2, True); b.pousse(T(.35, -.1, .5, ry=PI / 2 - .06, rz=.3)); [b.revol(T(0, 0, z), [(0, 0), (.50, .02), (.52, .06), (.50, 1.0), (0, 1.04)], 20, 'uni|0', hexa('#ded5c2'), .5, lambda a, zz: 1 - .055 * abs(math.sin(a * 5)) ** .5) for z in (0, 1.12)]; b.tire()
@piece
def ruine_tour(b):
    n, R, h = 15, 4.0, .92
    for k in range(14):
        for i in range(n):
            a = (i + .5 * (k % 2)) / n * 2 * PI; lim = 9.2 + 3.6 * math.sin(a + .8) + .9 * math.sin(a * 5)
            if k * h > lim or (k < 4 and abs(math.atan2(math.sin(a), math.cos(a))) < .30) or (k in (6, 7) and i % 5 == 2): continue
            b.boite(T(math.sin(a) * R, -math.cos(a) * R, (k + .5) * h, rz=a), 2 * PI * R / n - .03, .95 + b.alea(-.08, .08), h - .03, 'roche|0', PIERRE, .07, .04, .42, .14)
    b.boite(T(0, -R - .05, 3.95), 2.9, 1.25, .5, 'roche|0', PALE, .08, .03); b.revol(T(0, 0, 0), [(3.6, .06), (0, .1)], 15, 'roche|7', SOMBRE); [rondin(b, (math.cos(a) * 3.7, math.sin(a) * 3.7, 5.3), (-math.cos(a) * 1.2, -math.sin(a) * 1.2, 5.3 - c), .16) for a, c in ((.4, 0), (1.3, 1.6), (2.4, .2))]
    [b.boite(T(math.cos(a) * r, math.sin(a) * r, .22, rz=a * 3, rx=.15), 1.1, .8, .6, 'roche|7', PIERRE, .08, .07) for a, r in ((.2, 5.2), (.7, 4.9), (1.4, 5.3), (4.0, 5.0))]; [b.nappe(lambda u, v, a=a, z=z: (math.sin(a + (u - .5) * .5) * 4.62, -math.cos(a + (u - .5) * .5) * 4.62, z - v * 2.6), 2, 2, 'vigne|1', BLANC, (.03, .02, .97, .98)) for a, z in ((1.0, 6.5), (1.35, 8.0), (2.3, 9.5), (3.0, 7.0), (3.4, 5.0), (5.2, 4.5))]
def socle(b, h=1.0, w=2.2, g=3): b.boite(T(0, 0, .14), w, w, .32, 'roche|0', PIERRE, .06, .03); b.boite(T(0, 0, h * .55 + .1), w * .8, w * .8, h * .9, 'roche|0', PALE, .06, .02); b.boite(T(0, 0, h + .12), w * .92, w * .92, .22, 'roche|0', PIERRE, .06, .02); glyphe(b, T(0, -w * .4 - .012, h * .55 + .08), .5, g)
S1 = hexa('#cdc5b4')
def drap(b, L, z0, z1, y, large, plis, c=S1, creux=.05, fond=0.):
    """étoffe de pierre pendue dans le dos (y > 0) ou devant ; large(v) = demi-largeur, plis = nombre"""
    f = lambda u, v: ((u - .5) * 2 * large(v), y(v) + (creux * v + .012) * math.sin(u * plis * 2 * PI + .6 * math.sin(v * 3)) - fond * (1 - (2 * u - 1) ** 2), lerp(z0, z1, v)); b.nappe(f, plis * 5, L, 'uni|0', c, double=True)
def garde(b, bas=False):
    """chevalier encapuchonné, les mains posées sur le pommeau de son épée ; bas : brisé à la taille"""
    R = [(TENUE % ('Male_Ranger_' + n), None) for n in ('Body', 'Body_Belts', 'Legs', 'Feet_Boots', 'Feet_KneePads', 'Arms', 'Arms_Bracer', 'Acc_Pauldron', 'Head_Hood')] + [(CORPS['m'], '^(neck|Head|hand|index|middle|ring|pinky|thumb)')]
    mains = {'l': ((.045, -.315, 1.13), (1, .35, -.2), 10, (35, 0, 0)), 'r': ((-.05, -.315, 1.16), (-1, .35, -.2), 10, (35, 0, 0))}; k = 2.3
    if bas: humain(b, T(s=k), R[:5], {}, col=S1, tris=3000, garder=lambda p: p.z < 1.02 + .10 * math.sin(p.x * 17 + p.y * 9)); b.roc(T(0, .02, 2.20, s=(1, .8, 1)), .80, .84, .5, 'roche|0', S1, 6, 2, 14, sol=False)
    else:
        humain(b, T(s=k), R, mains, (14, 0, 0), 38, col=S1, tris=7600); b.pousse(T(0, -.315 * k, 0))
        b.boite(T(0, 0, 1.05), .22, .06, 2.1, 'metal|0', hexa('#b9b6ae'), .028); b.boite(T(0, 0, 2.1), .92, .12, .12, 'metal|0', LAITON, .03); [b.roc(T(sx * .47, 0, 2.1), .17, .17, .17, 'metal|0', LAITON, 1, 1, 0, 0, sol=False) for sx in (-1, 1)]; b.tube([(0, 0, 2.12), (0, 0, 2.55)], .055, 8, 'uni|0', hexa('#6b5c4c')); b.roc(T(0, 0, 2.6), .2, .2, .2, 'metal|0', LAITON, 1, 1, 0, 0, sol=False); b.tire()
        drap(b, 9, 3.34, .03, lambda v: .36 + .34 * v + .16 * math.sin(v * PI), lambda v: .64 + .36 * v ** .8, 6, creux=.085, fond=.06); [b.roc(T(sx * .5, .08, 3.36), .2, .2, .16, 'metal|0', LAITON, 1, 1, 0, 0, sol=False) for sx in (-1, 1)]
    drap(b, 5, 2.32, .92, lambda v: .20 + .05 * v, lambda v: -.47 + .10 * v, 2, creux=.03)
@piece
def statue_garde(b): socle(b, 1.05); b.pousse(T(0, 0, 1.27)); garde(b); b.tire()
@piece
def statue_dame(b):
    """dame à la coupe de flamme : robe longue, chevelure, voile dans le dos, couronne de rayons"""
    socle(b, .95, 2.2, 10); b.pousse(T(0, 0, 1.17)); k = 2.2
    mains = {'l': ((.135, -.30, 1.17), (.8, .5, -1), 62, (-12, 0, -18)), 'r': ((-.135, -.30, 1.17), (-.8, .5, -1), 62, (-12, 0, -18))}
    humain(b, T(s=k), [(CORPS['f'], '^(neck|Head|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)'), (TENUE % 'Female_Peasant_Body', None), (COIFFE % 'Hair_Long', None)], mains, (12, 0, 0), 14, col=S1, tris=8200)
    pli = lambda a, z: 1 + (.075 * math.cos(a * 11 + .5 * math.sin(z * 2)) + .05 * math.cos(a * 5 + 1.3) + .03 * math.sin(a * 23)) * max(0, 1 - z / 2.25) ** .7
    b.revol(T(0, .03, 0, s=(1.06, .94, 1)), [(.86, .0), (.84, .05), (.70, .35), (.56, .95), (.46, 1.55), (.40, 1.95), (.33, 2.25)], 66, 'uni|0', S1, .5, pli); b.revol(T(0, .02, 2.30, s=(1.1, .86, 1)), [(.31, -.06), (.345, 0), (.31, .06)], 22, 'metal|0', LAITON)
    drap(b, 9, 3.12, .02, lambda v: .26 + .62 * v ** 1.3 + .10 * math.sin(v * PI), lambda v: .47 + .46 * v ** .7, 7, creux=.09, fond=.05)
    b.revol(T(0, -.80, 2.62), [(.05, -.10), (.09, -.04), (.26, .06), (.35, .22), (.37, .26), (.31, .25), (.2, .14), (0, .10)], 20, 'metal|0', LAITON); gemme(b, T(0, -.80, 2.93), .15, .46, 'uni|4', AMBRE); [gemme(b, T(.17 * math.sin(a), -.80 - .17 * math.cos(a), 2.88), .07, .22, 'uni|4', AMBRE, 5) for a in (.5, 2.6, 4.7)]
    b.pousse(T(0, .0, 3.78, rx=.22)); torus(b, T(0, 0, 0, s=(.86, 1, 1)), .285, .028, 26, 6, 'metal|0', LAITON); [b.tube([(.245 * math.sin(a), -.285 * math.cos(a), 0), (.31 * math.sin(a), -.35 * math.cos(a), .24 + .10 * (i % 2 == 0))], lambda t: .026 * (1 - t) + .005, 5, 'metal|0', LAITON) for i, a in enumerate([(q - 5) * .3 for q in range(11)])]; b.tire(); b.tire()
@piece
def statue_brisee(b):
    b.pousse(T(-.9, .1, 0, ry=.04)); socle(b, .5, 2.1); b.pousse(T(0, 0, .7)); garde(b, True); b.tire(); b.tire()
    humain(b, T(1.15, -.35, .42, rx=.35, ry=1.25, rz=.5) @ T(0, 0, -1.62 * 2.5, s=2.5), [(CORPS['m'], '^(neck|Head)'), (TENUE % 'Male_Ranger_Head_Hood', None)], {}, col=S1, tris=2600)
    b.roc(T(.7, .9, .0), 1.2, .9, .6, 'roche|7', S1, 3, 2, 14); b.boite(T(1.9, .55, .12, rz=.8), 1.9, .24, .08, 'metal|0', hexa('#b6b4ae'), .03); [b.roc(T(x, y, 0, rz=x), .5, .45, .3, 'roche|7', S1, i, 2) for i, (x, y) in enumerate(((.1, -1.2), (2.1, -.9), (-2.0, -.9)))]

# ═════════════ CAMPS
CUIR = hexa('#ffe9c4')
@piece
def tente_1(b):
    H, W, L = 2.7, 2.1, 2.4; bosse = lambda u, v: .16 * math.sin(u * PI) * math.sin(v * PI * 3) - .20 * math.sin(v * PI)
    for sx in (-1, 1): b.nappe(lambda u, v: (sx * (W * v + bosse(u, v) * .7), -L + 2 * L * u + (0), H * (1 - v) + .10 * math.sin(u * PI * 2) * (1 - v) - .15 * math.sin(u * PI) * (1 - v) + .04), 10, 7, 'toile|0', CUIR, (0, 0, 2, 1.4), double=True)
    b.nappe(lambda u, v: ((u - .5) * 2 * W * v, L - .05, H * (1 - v)), 4, 4, 'toile|0', hexa('#b99a72'), (0, 0, 1.6, 1.4), double=True); [b.nappe(lambda u, v, sx=sx: (sx * (W * v * (1 - .55 * u)), -L + .04 - .35 * u * math.sin(v * PI * .8), H * (1 - v)), 4, 5, 'toile|0', hexa('#cfae82'), (0, 0, .8, 1.2), double=True) for sx in (-1, 1)]
    for y in (-L, L): [rondin(b, (sx * (W + .12), y, 0), (-sx * .28, y, H + .42), .075, r2=.05) for sx in (-1, 1)]
    rondin(b, (0, -L - .3, H - .04), (0, L + .3, H - .04), .07); [b.tube([(sx * W * .55, y, H * .45), (sx * (W + .55), y * 1.12, .05)], .018, 4, 'uni|0', hexa('#b89a62')) for sx in (-1, 1) for y in (-L * .9, L * .9)]; [rondin(b, (sx * (W + .6), y * 1.13, -.1), (sx * (W + .5), y * 1.12, .32), .05) for sx in (-1, 1) for y in (-L * .9, L * .9)]; crane(b, T(0, -L - .12, H + .1), .42, cornes=1)
    b.nappe(lambda u, v: ((u - .5) * 1.7, -L + .3 + v * 2.6, .06 + .02 * math.sin(u * 9)), 4, 4, 'uni|0', ROUGE)
@piece
def tente_2(b):
    n, H, R = 14, 3.7, 2.8; pli = lambda a, z: 1 + .05 * math.cos(a * n) * (1 - z / H); b.revol(T(), [(R, .02), (R * .97, .8), (R * .72, 1.7), (R * .36, 3.0), (R * .16, H)], n * 3, 'toile|0', CUIR, .35, pli); b.revol(T(), [(R * 1.03, .06), (R * 1.03, .34), (R * .97, .36)], n * 3, 'uni|0', ROUGE, .4, pli)
    for i in range(n // 2): a = i * 4 * PI / n + .22; rondin(b, (math.cos(a) * R * 1.0, math.sin(a) * R * 1.0, 0), (-math.cos(a) * .42, -math.sin(a) * .42, H + .75), .065, r2=.045)
    b.roc(T(0, -R * .86, .95, rx=-.30), 1.5, .5, 2.1, 'uni|0', NOIR, 2, 2, 0, 0, sol=False); [b.nappe(lambda u, v, s=s: (s * (.15 + .75 * u), -R * (.99 - .33 * v) - .12 - .16 * math.sin(u * PI), 2.05 * v + .02), 3, 4, 'toile|0', hexa('#c39d6c'), (0, 0, .6, 1.2), double=True) for s in (-1, 1)]
    [b.tube(courbe([(s * 1.15, -R * .95, 0), (s * 1.5, -R * 1.2, 1.3), (s * .9, -R * 1.05, 2.5), (s * .1, -R * .95, 2.9)], 14), lambda t: .20 * (1 - t) + .02, 8, 'os|0', BLANC) for s in (-1, 1)]; crane(b, T(0, -R * .78, 2.55), .62, cornes=1); corde(b, (0, 0, H - .1), R * .17, .04, 4); [b.boite(T(s * 1.9, -2.6, .3, rz=s), .55, .55, .6, 'bois|0', BOIS, .03) for s in (1,)]
def masque(b, z, s, col, dents=True):
    b.pousse(T(0, 0, z, s=s)); b.revol(T(), [(.40, 0), (.46, .1), (.46, .95), (.40, 1.05)], 10, 'ecorce|0', BRUN, .6); b.boite(T(0, -.40, .74), .82, .22, .16, 'uni|0', col, .04, .02); [b.roc(T(q * .19, -.42, .56), .22, .16, .17, 'uni|0', CREME, 1, 1, 0, 0, sol=False) for q in (-1, 1)]; [b.roc(T(q * .19, -.49, .56), .10, .08, .10, 'uni|4', hexa('#ff7a2b'), 1, 1, 0, 0, sol=False) for q in (-1, 1)]
    b.boite(T(0, -.47, .42), .16, .26, .30, 'uni|0', col, .05); b.boite(T(0, -.42, .16), .56, .16, .16, 'uni|0', NOIR, .03); 
    if dents: [b.revol(T(q * .10 - .05 * (1 if q > 0 else -1), -.50, .22, rx=PI), [(.05, 0), (0, .17)], 5, 'os|0', BLANC) for q in (-2, -1, 1, 2)]
    b.tire()
@piece
def totem_1(b):
    masque(b, .0, 1.25, ROUGE); masque(b, 1.32, 1.12, LAITON); masque(b, 2.5, 1.0, hexa('#3f7f78')); [b.nappe(lambda u, v, s=s: (s * (.35 + .55 * v), .05 + .1 * u, 3.0 + (u - .5) * (.75 - .3 * v) + .5 * v), 2, 4, 'uni|0', ROUGE, double=True) for s in (-1, 1)]; crane(b, T(0, -.1, 3.62), 1.05, cornes=1); [b.roc(T(math.cos(a) * .7, math.sin(a) * .6, 0, rz=a), .5, .45, .4, 'roche|7', PIERRE, i, 2) for i, a in enumerate((.3, 1.7, 2.9, 4.2, 5.4))]
@piece
def totem_2(b):
    rondin(b, (0, 0, -.2), (0, 0, 3.0), .13, r2=.09, rug=.15); rondin(b, (-1.1, 0, 2.2), (1.1, .02, 2.35), .08, r2=.07); crane(b, T(0, -.14, 2.55), .72, cornes=1); [crane(b, T(s * .95, -.1, 1.72 + .08 * s), .42) for s in (-1, 1)]; [b.nappe(lambda u, v, x=x, l=l: (x + (u - .5) * .22 * (1 - .4 * v), -.10, 2.18 - v * l), 1, 4, 'uni|5', ROUGE, double=True) for x, l in ((-.55, 1.1), (.5, .9), (.72, .6), (-.32, .7))]; corde(b, (0, 0, 2.05), .12, .03, 4); [b.roc(T(math.cos(a) * .4, math.sin(a) * .35, 0, rz=a), .42, .36, .3, 'roche|7', PIERRE, i, 2) for i, a in enumerate((.3, 2.4, 4.4))]
@piece
def feu_camp(b): [b.roc(T(math.cos(a) * .82, math.sin(a) * .82, 0, rz=a * 3), .42, .36, .34, 'roche|0', SOMBRE, i, 2, 10) for i, a in enumerate([k / 9 * 2 * PI for k in range(9)])]; [rondin(b, (math.cos(a) * .62, math.sin(a) * .62, .08), (-math.cos(a) * .12, -math.sin(a) * .12, .62), .085, hexa('#5a4634')) for a in (.3, 1.6, 2.8, 4.1, 5.3)]; b.revol(T(), [(.66, .02), (.4, .13), (0, .17)], 14, 'braise|4', BLANC, 1.1); flamme(b, 0, 0, .1, 1.25, 1.0)
@piece
def palissade(b): [rondin(b, (-1.78 + i * .445, b.alea(-.05, .05), -.3), (-1.78 + i * .445 + b.alea(-.05, .05), b.alea(-.08, .08), 2.9 + b.alea(-.25, .4)), .215 + b.alea(-.02, .02), BLANC, 8, pointe=True, rug=.08) for i in range(9)]; [rondin(b, (-2.0, .25, z), (2.0, .25, z + .05), .09) for z in (.8, 2.0)]; [corde(b, (-1.78 + i * .445, .02, 2.0), .22, .03, 2) for i in range(0, 9, 2)]
@piece
def tour_guet(b):
    for sx in (-1, 1):
        for sy in (-1, 1): rondin(b, (sx * 1.9, sy * 1.9, -.3), (sx * 1.35, sy * 1.35, 8.0), .17, r2=.13)
    for z0, z1, w in ((.6, 3.2, 1.8), (3.3, 5.6, 1.62)):
        for q in range(4): b.pousse(T(rz=q * PI / 2)); rondin(b, (-w, -w * .99, z0), (w * .92, -w * .93, z1), .08); rondin(b, (-w * .93, -w * .95, z1), (w * .93, -w * .95, z1), .09); b.tire()
    for i in range(9): planche(b, 0, 0, 0, (.42, 3.6, .09), 0, m=T(-1.7 + i * .425, 0, 5.75, rz=b.alea(-.02, .02)))
    for q in range(4): b.pousse(T(rz=q * PI / 2)); [rondin(b, (-1.7, -1.72, z), (1.7, -1.72, z), .06) for z in (6.25, 6.75)] if q != 2 else rondin(b, (-1.7, -1.72, 6.75), (-.5, -1.72, 6.75), .06); b.tire()
    P = [(sx * 2.15, sy * 2.15, 7.85) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [b.nappe(lambda u, v, i=i: Vector(P[i]).lerp(Vector(P[(i + 1) % 4]), u).lerp(Vector((0, 0, 9.4)), v) - Vector((0, 0, .22 * math.sin(u * PI) * (1 - v) + .16 * math.sin(v * PI))), 5, 4, 'toile|0', CUIR, (0, 0, 1.6, 1), double=True) for i in range(4)]
    [rondin(b, (x, 2.05, -.2), (x, 1.55, 6.4), .06) for x in (-.3, .3)]; [rondin(b, (-.34, 2.03 - .078 * i * .5, .35 + i * .42), (.34, 2.03 - .078 * i * .5, .35 + i * .42), .035) for i in range(14)]; lanterne(b, 1.4, -1.75, 7.0, 1.1); b.nappe(lambda u, v: ((u - .5) * .9, -1.82, 6.7 - v * 1.7 * (1 - .22 * abs(u - .5) * 2)), 4, 5, 'uni|5', ROUGE, double=True)
def etoffe(b, w, h, m, col, embl=None, dech=False, bord=OR):
    b.nappe(lambda u, v: ((u - .5) * w, 0, -v * h * (1 - (.10 + .10 * math.sin(u * 23) if dech else .20 * abs(u - .5) * -2 + .10) * v)), 6, 12, 'uni|5', col, (0, 0, w, h), m, True)
    if bord and not dech: [b.nappe(lambda u, v, s=s: (s * (w / 2 - .07 * u - .02), -.012, -v * h * (1 - (.20 * -(abs(s * (.5 - (.07 * u + .02) / w))) * 2 + .10) * v)), 1, 12, 'uni|5', bord, m=m) for s in (-1, 1)]
    if embl:
        for y in (-.014, .014):
            for q in embl: b.ajoute([(p[0] * w, y, -p[1] * h) for p in q], [[0, 1, 2, 3]] if y > 0 else [[3, 2, 1, 0]], 'uni|5', bord or CREME, None, .5, m)
def tours(cx, cy, r, n, k): return [[(cx + r * math.sin(a), cy + r * math.cos(a) * k), (cx + r * .42 * math.sin(a - PI / n), cy + r * .42 * math.cos(a - PI / n) * k), (cx, cy), (cx + r * .42 * math.sin(a + PI / n), cy + r * .42 * math.cos(a + PI / n) * k)] for a in [i / n * 2 * PI + PI for i in range(n)]]
@piece
def banniere_camp(b): rondin(b, (0, 0, -.3), (0, 0, 4.7), .085, r2=.055); rondin(b, (-.8, -.05, 4.15), (.8, -.05, 4.2), .055); corde(b, (0, 0, 4.08), .08, .03, 3); etoffe(b, 1.35, 2.7, T(0, -.13, 4.14), ROUGE, [[(-.28, .30), (0, .22), (.28, .30), (0, .42)], [(-.10, .44), (.10, .44), (.05, .60), (-.05, .60)]], True, hexa('#1b1510')); crane(b, T(0, -.05, 4.62), .42, cornes=1)
@piece
def pieux(b):
    for i in range(5): x = -1.05 + i * .52; s = 1 if i % 2 else -1; rondin(b, (x, s * .62, -.15), (x + .05, -s * .55, 1.55), .085, BLANC, 7, pointe=True)
    rondin(b, (-1.3, 0, .72), (1.3, 0, .74), .1); [corde(b, (x, 0, .72), .10, .025, 2) for x in (-.5, .55)]

# ═════════════ VILLAGES
@piece
def banniere(b): b.revol(T(), [(.34, -.1), (.34, .12), (.22, .3), (.10, .42)], 10, 'roche|0', PIERRE); b.tube([(0, 0, .3), (0, 0, 3), (0, 0, 5.75)], .062, 8, 'bois|0', hexa('#a87c50')); b.tube([(-.85, -.04, 5.2), (.85, -.04, 5.2)], .042, 6, 'metal|0', LAITON); [b.roc(T(x, -.04, z), .16, .16, .18, 'metal|0', LAITON, 1, 1, 0, 0, sol=False) for x, z in ((-.88, 5.2), (.88, 5.2))]; gemme(b, T(0, 0, 5.85), .10, .32, 'metal|0', LAITON, 4); etoffe(b, 1.35, 3.3, T(0, -.10, 5.17), BLANC, tours(0, .34, .30, 8, .41) + [[(-.30, .62), (0, .56), (.30, .62), (0, .70)]])
@piece
def corde_linge(b):
    """corde tendue entre deux perches, linge qui sèche"""
    H, L = 2.05, 2.1; corde_z = lambda x: H - .13 * (1 - (x / L) ** 2)
    for sx in (-1, 1): rondin(b, (sx * L, 0, -.3), (sx * (L + .10), 0, H + .16), .055, r2=.042); rondin(b, (sx * (L + .06), -.22, H - .02), (sx * (L + .06), .22, H - .02), .03); b.tube([(sx * (L + .08), 0, H), (sx * (L + .85), 0, .02)], .011, 4, 'uni|0', hexa('#b89a62')); rondin(b, (sx * (L + .85), 0, -.12), (sx * (L + .90), 0, .16), .03)
    b.tube([(x, 0, corde_z(x)) for x in [-L + i * L / 5 for i in range(11)]], .012, 4, 'uni|0', hexa('#b89a62'))
    def pend(x, l, h, c, n=5, haut=1.0, bas=1.0, y=.0): z = corde_z(x) + .015; b.nappe(lambda u, v: (x + (u - .5) * l * lerp(haut, bas, v), y + (.012 + .035 * v) * math.sin(u * 9 + x * 5) + .02 * v, z - h * v - .03 * v * math.sin(u * PI)), n, 5, 'uni|5', c, (0, 0, l * .6, h * .6), double=True); [b.boite(T(x + q * l * haut * .42, 0, z + .01), .022, .05, .085, 'uni|0', hexa('#c79a63'), .004) for q in (-1, 1)]
    pend(-1.38, 1.05, 1.18, hexa('#f3ecdc'), 7); pend(-.36, .62, .72, hexa('#8fa9c2')); [pend(-.36 + q * .39, .20, .40, hexa('#8fa9c2'), 2, 1.0, .8) for q in (-1, 1)]; pend(.38, .44, .24, hexa('#a8794f')); [b.nappe(lambda u, v, q=q: (.38 + q * .115 + (u - .5) * .20, .03 * v + .01 * math.sin(u * 5), corde_z(.38) - .22 - .66 * v), 2, 4, 'uni|5', hexa('#a8794f'), (0, 0, .15, .4), double=True) for q in (-1, 1)]; pend(1.30, .95, .86, hexa('#c96f5a'), 6)
@piece
def moulin(b):
    b.revol(T(), [(3.85, -.4), (3.75, .4), (3.5, 2.3), (3.62, 2.4), (3.6, 2.6), (3.4, 2.62)], 20, 'moellon|0', BLANC, .3); b.revol(T(), [(3.38, 2.6), (2.75, 7.0), (2.6, 8.6)], 20, 'platre|0', PALE, .3); [b.revol(T(0, 0, z), [(r, -.14), (r + .12, -.1), (r + .12, .1), (r, .14)], 20, 'bois|0', BOIS, .3) for z, r in ((5.0, 3.02), (8.6, 2.6))]
    for i in range(10): a = (i + .5) / 10 * 2 * PI; P = [(math.sin(a) * r, -math.cos(a) * r, z) for z, r in ((2.6, 3.42), (8.6, 2.64))]; planche(b, 0, 0, 0, (.24, .16, 6.05), 0, m=T((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, 5.6, rz=a) @ T(rx=.128))
    b.revol(T(0, 0, 8.7), [(3.25, -.2), (3.2, .02), (2.3, 1.5), (1.2, 3.3), (0, 4.5)], 20, 'tuiles|0', hexa('#d8c0b0'), .4); b.roc(T(0, 0, 13.2), .3, .3, .45, 'metal|0', LAITON, 1, 1, 0, 0, sol=False); b.tube([(0, 0, 9.4), (0, -2, 9.4), (0, -4.1, 9.4)], .24, 10, 'bois|0', BOIS); b.boite(T(0, -2.6, 9.4), 1.4, 1.2, 1.4, 'bois|0', BOIS, .06)
    b.boite(T(0, -3.45, 1.35), 1.9, .7, 2.9, 'pierre|0', PALE, .05); b.boite(T(0, -3.62, 1.2), 1.2, .5, 2.4, 'bois|0', hexa('#c88a5a'), .03); [b.boite(T(0, -3.9, z), 1.0, .06, .1, 'metal|0', FER, .01) for z in (.6, 1.9)]; b.boite(T(.42, -3.92, 1.25), .1, .08, .1, 'metal|0', LAITON, .02)
    for a, z in ((0, 6.2), (2.1, 4.1), (4.2, 4.1), (3.1, 6.6), (1.3, 6.6), (5.0, 6.6)): r = 3.38 - (z - 2.6) * .13; m = T(math.sin(a) * r, -math.cos(a) * r, z, rz=a); b.boite(m, .95, .3, 1.25, 'bois|0', BOIS, .04); b.boite(m @ T(0, -.12, 0), .7, .12, 1.0, 'uni|3', BLANC, .01); b.boite(m @ T(0, -.19, 0), .06, .05, 1.0, 'bois|0', BOIS, .01); b.boite(m @ T(0, -.19, 0), .7, .05, .06, 'bois|0', BOIS, .01)
@piece
def moulin_ailes(b):
    b.revol(T(rx=PI / 2), [(0, -.4), (.42, -.38), (.42, .25), (.2, .5), (0, .55)], 12, 'bois|0', BOIS)
    for q in range(4):
        b.pousse(T(ry=q * PI / 2 + .3)); rondin(b, (0, 0, 0), (0, 0, 6.4), .13, r2=.07, mat='bois|0', col=BOIS); [b.boite(T(.55, .06, 1.2 + i * .62), 1.3, .05, .06, 'bois|0', BOIS, .01) for i in range(9)]; [b.boite(T(x, .06, 3.7), .06, .06, 5.1, 'bois|0', BOIS, .01) for x in (.55, 1.18)]
        b.nappe(lambda u, v: (.10 + 1.05 * u, .0 - .16 * math.sin(u * PI) * math.sin(v * PI), 1.25 + 4.9 * v), 4, 8, 'toile|0', hexa('#fff2d8'), (0, 0, .5, 2), double=True); b.tire()
@piece
def puits(b):
    for k in range(3): [b.boite(T(math.sin(a) * 1.02, -math.cos(a) * 1.02, .14 + k * .3, rz=a), .60, .34, .28, 'roche|0', PIERRE, .05, .03) for a in [(i + .5 * (k % 2)) / 11 * 2 * PI for i in range(11)]]
    b.revol(T(), [(1.24, .92), (1.24, 1.06), (.80, 1.06), (.80, .92)], 14, 'roche|0', PALE, .5); b.revol(T(), [(.84, .45), (0, .45)], 14, 'uni|9', hexa('#2f5a66')); [planche(b, s * 1.02, 0, 1.9, (.17, .17, 2.0), 0) for s in (-1, 1)]; rondin(b, (-1.0, 0, 2.2), (1.0, 0, 2.2), .11, mat='bois|0', col=BOIS); b.tube([(1.0, 0, 2.2), (1.28, 0, 2.2), (1.28, 0, 1.9), (1.42, 0, 1.9)], .03, 5, 'metal|0', FER); corde(b, (0, 0, 2.2), .02, .03, 1); b.tube([(0, 0, 2.15), (0, 0, 1.5)], .018, 4, 'uni|0', hexa('#b89a62')); b.revol(T(0, 0, 1.16), [(.13, 0), (.18, .32), (.15, .32), (0, .2)], 10, 'meuble|0', BLANC)
    for s in (-1, 1): b.ajoute([(-1.4, 0, 3.4), (1.4, 0, 3.4), (1.4, s * 1.25, 2.62), (-1.4, s * 1.25, 2.62)], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]], 'tuiles|0', BLANC, [[(0, 1), (1.6, 1), (1.6, .2), (0, .2)] if s < 0 else [(0, .2), (1.6, .2), (1.6, 1), (0, 1)]]); b.boite(T(0, s * .62, 2.96, rx=-s * .558), 2.72, 1.42, .06, 'bois|0', BOIS, .01)
    planche(b, 0, 0, 3.42, (2.9, .16, .12), 0)
@piece
def fontaine(b):
    n = 16
    for k, (r, h, z, w) in enumerate(((4.1, .55, .2, .8), (3.95, .42, .68, .7))): [b.boite(T(math.sin(a) * r, -math.cos(a) * r, z, rz=a), 2 * PI * r / n - .02, w, h, 'roche|0', PALE if k else PIERRE, .06, .02) for a in [i / n * 2 * PI for i in range(n)]]
    b.revol(T(), [(4.35, .88), (4.35, 1.02), (3.5, 1.02), (3.5, .88)], 32, 'uni|0', PALE, .5); b.revol(T(), [(3.62, .74), (0, .74)], 32, 'uni|9', hexa('#3f8296'), .3)
    b.revol(T(), [(1.1, 0), (1.1, .9), (.55, 1.2), (.40, 1.9), (.55, 2.3), (1.7, 2.62), (1.95, 2.85), (1.85, 2.9), (1.6, 2.74), (.0, 2.70)], 24, 'uni|0', PALE, .5); b.revol(T(), [(1.72, 2.80), (0, 2.80)], 20, 'uni|9', hexa('#3f8296'), .3); b.revol(T(0, 0, 2.7), [(.42, 0), (.26, .3), (.24, .9), (.36, 1.1), (.86, 1.3), (1.0, 1.45), (.9, 1.5), (.0, 1.38)], 20, 'uni|0', PALE, .5)
    [b.tube(courbe([(math.sin(a) * .1, -math.cos(a) * .1, 4.0), (math.sin(a) * .42, -math.cos(a) * .42, 4.6), (math.sin(a) * .2, -math.cos(a) * .2, 5.3), (math.sin(a) * .55, -math.cos(a) * .55, 5.8)], 10), lambda t: .13 * (1 - .8 * t), 7, 'metal|0', LAITON) for a in [i / 4 * 2 * PI for i in range(4)]]; gemme(b, T(0, 0, 5.0), .2, .6, 'uni|4', AMBRE); 
    for i in range(8): a = (i + .5) / 8 * 2 * PI; d = Vector((math.sin(a), -math.cos(a), 0)); t = Vector((math.cos(a), math.sin(a), 0)); b.nappe(lambda u, v: d * (1.9 + .9 * v ** .6) + t * (u - .5) * (.5 + .2 * v) + Vector((0, 0, 2.86 - 2.1 * v * v)), 1, 5, 'feuille|11', hexa('#cfeaf2'))
    for i in range(5): a = i / 5 * 2 * PI; d = Vector((math.sin(a), -math.cos(a), 0)); t = Vector((math.cos(a), math.sin(a), 0)); b.nappe(lambda u, v: d * (.95 + .4 * v ** .6) + t * (u - .5) * .4 + Vector((0, 0, 4.17 - 1.35 * v * v)), 1, 4, 'feuille|11', hexa('#cfeaf2'))
@piece
def lampadaire(b): b.revol(T(), [(.24, -.1), (.24, .1), (.15, .22), (.09, .5), (.055, .7), (.05, 3.3), (.08, 3.36), (.05, 3.42)], 10, 'metal|0', FER); b.tube(courbe([(0, 0, 3.4), (.02, 0, 3.85), (.35, 0, 4.05), (.62, 0, 3.85)], 9), .032, 6, 'metal|0', FER); b.tube(courbe([(0, 0, 3.1), (.28, 0, 3.3), (.36, 0, 3.7), (.2, 0, 3.8)], 8), .02, 5, 'metal|0', FER); lanterne(b, .62, 0, 3.3, 1.0); [b.revol(T(0, 0, z), [(.075, -.03), (.095, 0), (.075, .03)], 10, 'metal|0', LAITON) for z in (.72, 2.0, 3.2)]
@piece
def panneau(b):
    rondin(b, (0, 0, -.3), (.03, 0, 2.85), .085, r2=.07, rug=.1)
    for z, a, s, l in ((2.4, .18, 1, 1.15), (1.95, -.35, -1, 1.05), (1.52, .5, 1, .95)): b.pousse(T(0, 0, z, rz=a, ry=b.alea(-.06, .06))); e = .15; P = [(-.18 * s, -.13, -e), (l * .8 * s, -.13, -e), (l * s, -.13, 0), (l * .8 * s, -.13, e), (-.18 * s, -.13, e)]; P += [(x, -.07, zz) for x, _, zz in P]; F = [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[(i + 1) % 5, i, i + 5, (i + 1) % 5 + 5] for i in range(5)]; F = F if s > 0 else [f[::-1] for f in F]; b.ajoute(P, F, 'bois|0', BOIS, [[(P[k][0] * .4, .47 + P[k][2] * .35) for k in f] for f in F]); [b.boite(T(s * (.12 + i * .15), -.137, 0), .09, .01, .07 + .05 * (i % 2), 'uni|0', hexa('#3a2616'), .002) for i in range(4)]; b.tire()
    [b.roc(T(x, y, 0, rz=x), .36, .3, .24, 'roche|7', PIERRE, i, 2) for i, (x, y) in enumerate(((.2, -.1), (-.18, .1)))]
@piece
def borne(b): b.roc(T(0, 0, -.1), .72, .5, 1.5, 'roche|7', PALE, 151, 3, 14, .06, ech=.6); glyphe(b, T(0, -.262, .78, rx=-.03), .4, 2); b.roc(T(.3, -.25, 0), .35, .3, .2, 'roche|7', PALE, 3, 2); b.roc(T(-.32, .1, 0), .3, .3, .22, 'roche|7', PALE, 4, 2)
@piece
def meule_foin(b): b.revol(T(), [(1.32, -.05), (1.40, .35), (1.28, .95), (.82, 1.6), (.3, 2.0), (0, 2.1)], 22, 'paille|0', BLANC, .6, lambda a, z: 1 + .05 * math.sin(a * 5) + .04 * math.sin(a * 11 + z * 4)); rondin(b, (0, 0, 1.8), (.04, 0, 2.5), .05); b.tube([(1.1, -.95, 0), (.6, -.75, 1.5)], .03, 5, 'bois|0', BOIS)
@piece
def botte_foin(b): b.revol(T(0, .75, .68, rx=PI / 2), [(0, -.02), (.6, 0), (.70, .08), (.70, 1.42), (.6, 1.5), (0, 1.52)], 20, 'paille|0', BLANC, .7, lambda a, z: 1 + .025 * math.sin(a * 9)); [b.revol(T(0, .75, .68, rx=PI / 2), [(.71, z - .04), (.735, z), (.71, z + .04)], 20, 'uni|0', hexa('#8a6a3a')) for z in (.45, 1.05)]
@piece
def epouvantail(b):
    rondin(b, (0, 0, -.3), (0, 0, 1.95), .06); rondin(b, (-.9, 0, 1.45), (.9, 0, 1.5), .045); b.revol(T(0, 0, .72, s=(1, .62, 1)), [(.42, 0), (.36, .35), (.30, .75), (.12, .92)], 14, 'uni|0', hexa('#7a4a34'), .5, lambda a, z: 1 + .09 * math.cos(a * 7)); [b.tube([(s * .2, 0, 1.5), (s * .55, 0, 1.46), (s * .8, 0, 1.40)], lambda t: .13 - .02 * t, 8, 'uni|0', hexa('#7a4a34')) for s in (-1, 1)]; [b.tube([(s * .78, 0, 1.4), (s * (.95 + .02 * i), .03 * i - .05, 1.36 - .05 * i)], lambda t: .05 * (1 - t) + .01, 4, 'paille|0', BLANC) for s in (-1, 1) for i in range(4)]
    b.roc(T(0, 0, 1.92), .40, .38, .44, 'toile|0', hexa('#ecd8a8'), 2, 2, 0, .06, sol=False); [b.boite(T(s * .08, -.185, 1.96), .05, .02, .05, 'uni|0', NOIR, .004) for s in (-1, 1)]; b.boite(T(0, -.18, 1.83), .16, .02, .025, 'uni|0', NOIR, .003); b.revol(T(0, .02, 2.08, rx=.12), [(.42, 0), (.40, .03), (.20, .08), (.16, .32), (.05, .42), (0, .43)], 14, 'paille|0', hexa('#d8b070'), .9); b.boite(T(.12, -.23, 1.25, ry=.2), .22, .02, .22, 'uni|0', LAITON, .004)
@piece
def ble(b): cartes(b, 12, .72, 1.12, .62, FL['ble'], pli=0, dehors=.14)
@piece
def tas_buches(b):
    for k, n in enumerate((5, 4, 5, 3)): [rondin(b, (-1.12 + (.2 if n == 4 else 0) + i * .52 + (.35 if n == 3 else 0), -.5 + b.alea(-.06, .06), .17 + k * .30), (-1.12 + (.2 if n == 4 else 0) + i * .52 + (.35 if n == 3 else 0), .48, .17 + k * .30), .17 + b.alea(-.02, .02), r2=.16) for i in range(n)]
    for s in (-1, 1): rondin(b, (s * 1.32, 0, -.1), (s * 1.34, 0, 1.3), .06)
@piece
def rempart(b):
    b.boite(T(0, .1, 2.9), 8.0, 1.7, 6.6, 'brique|0', PIERRE, .02, ech=.2); b.boite(T(0, 0, .45), 8.02, 2.3, 1.1, 'moellon|0', PIERRE, .12, ech=.2); b.boite(T(0, 0, 6.05), 8.02, 2.4, .34, 'roche|0', PALE, .06); [b.boite(T(x, -.98, 5.72), .34, .5, .5, 'roche|0', PIERRE, .06, .02) for x in (-3.5, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.5)]
    for x in (-3.0, -1.0, 1.0, 3.0): b.boite(T(x, -.95, 6.85), 1.2, .46, 1.3, 'brique|0', PALE, .05, ech=.3); b.boite(T(x, -.95, 7.52), 1.32, .6, .14, 'roche|0', PALE, .04)
    b.boite(T(0, .95, 6.5), 8.0, .3, .6, 'brique|0', PALE, .03, ech=.3); [b.boite(T(x, -.77, 3.6), .22, .1, 1.2, 'uni|0', NOIR, .01) for x in (-2, 2)]; [b.boite(T(s * 3.86, -.8, 3.2), .5, .4, 5.2, 'roche|0', PIERRE, .06, .02) for s in (-1, 1)]
@piece
def rempart_porte(b):
    n, w, h = 12, 2.3, 3.2; arc = [(-w, 0)] + [(-w * math.cos(a), h + 2.0 * math.sin(a)) for a in [i / n * PI for i in range(n + 1)]] + [(w, 0)]
    for y, s in ((-1.5, 1), (1.5, -1)):
        P = [(x, y, z) for x, z in arc] + [(-6 if x < 0 or (x == 0 and i < n / 2) else 6, y, 0) for i, x in enumerate((-1, 1))] + [(-6, y, 9), (6, y, 9)]; k = len(arc); F = []
        F.append([k, 0, 1]); F.append([k, 1, k + 2])
        for i in range(1, k - 2): F.append([k + 2 if i <= (k - 1) // 2 else k + 3, i, i + 1])
        m = (k - 1) // 2 + 1; F.append([k + 2, m, k + 3]); F.append([k + 3, k - 2, k + 1]); F.append([k + 1, k - 2, k - 1]); b.ajoute(P, F if s > 0 else [f[::-1] for f in F], 'brique|0', PIERRE, None, .2)
    for i in range(len(arc) - 1): (x0, z0), (x1, z1) = arc[i], arc[i + 1]; b.ajoute([(x0, -1.5, z0), (x1, -1.5, z1), (x1, 1.5, z1), (x0, 1.5, z0)], [[3, 2, 1, 0]], 'brique|0', SOMBRE, None, .2)
    b.ajoute([(-6, -1.5, 9), (6, -1.5, 9), (6, 1.5, 9), (-6, 1.5, 9), (-6, -1.5, 0), (6, -1.5, 0), (6, 1.5, 0), (-6, 1.5, 0)], [[0, 1, 2, 3], [1, 5, 6, 2], [3, 7, 4, 0]], 'brique|0', PIERRE, None, .2)
    for i in range(13): a = PI * (i + .5) / 13; [b.boite(T(-math.cos(a) * 2.62, y, h + math.sin(a) * 2.32, ry=a - PI / 2), .62, .35, .62, 'roche|0', PALE, .05, .02) for y in (-1.55, 1.55)]
    for sx in (-1, 1):
        [b.boite(T(sx * 2.6, y, .55 + k * .8), .66 if k % 2 else .5, .35, .78, 'roche|0', PALE, .05, .02) for y in (-1.55, 1.55) for k in range(4)]; b.boite(T(sx * 4.9, -1.7, 4.4), 1.7, .9, 9.2, 'moellon|0', PIERRE, .08, ech=.2); b.boite(T(sx * 4.9, -1.7, 9.4), 2.1, 1.4, .5, 'roche|0', PALE, .08); lanterne(b, sx * 3.75, -1.95, 3.4, 1.5); b.tube([(sx * 3.75, -1.5, 4.25), (sx * 3.75, -1.98, 4.3)], .04, 5, 'metal|0', FER)
        b.pousse(T(sx * 4.9, -2.24, 8.4)); etoffe(b, 1.1, 3.4, T(), BLANC, tours(0, .30, .30, 8, .33)); b.tube([(-.62, -.02, 0), (.62, -.02, 0)], .035, 6, 'metal|0', LAITON); b.tire()
    b.boite(T(0, 0, 9.15), 12.3, 3.5, .34, 'roche|0', PALE, .06); [b.boite(T(x, y, 9.95), 1.1, .5, 1.3, 'brique|0', PALE, .05, ech=.3) for x in (-5.3, -3.2, -1.05, 1.05, 3.2, 5.3) for y in (-1.45, 1.45)]; [b.tube([(x, -.2, 5.6), (x, -.2, 3.9)], .055, 5, 'metal|0', FER) for x in [-2.0 + i * .4 for i in range(11)]]; [b.tube([(-2.2, -.2, z), (2.2, -.2, z)], .05, 5, 'metal|0', FER) for z in (4.2, 4.7)]; b.boite(T(0, -1.72, 6.6), 1.5, .3, 1.6, 'roche|0', PALE, .1); glyphe(b, T(0, -1.885, 6.6), 1.1, 1)
@piece
def rempart_tour(b):
    b.revol(T(), [(3.35, -.4), (3.3, .6), (3.0, .9), (2.75, 8.0)], 20, 'moellon|0', PIERRE, .3); b.revol(T(), [(2.75, 8.0), (3.25, 8.6), (3.25, 9.1), (3.0, 9.12), (0, 9.1)], 20, 'brique|0', PALE, .35); [b.revol(T(0, 0, z), [(r, -.12), (r + .1, -.08), (r + .1, .08), (r, .12)], 20, 'roche|0', PALE) for z, r in ((3.2, 2.93), (7.9, 2.76))]
    [b.boite(T(math.sin(a) * 3.05, -math.cos(a) * 3.05, 9.7, rz=a), 1.0, .42, 1.2, 'brique|0', PALE, .05, ech=.3) for a in [i / 10 * 2 * PI for i in range(10)]]; [rondin(b, (math.sin(a) * 2.5, -math.cos(a) * 2.5, 9.1), (math.sin(a) * 2.5, -math.cos(a) * 2.5, 11.0), .1, mat='bois|0', col=BOIS) for a in [(i + .5) / 6 * 2 * PI for i in range(6)]]; b.revol(T(0, 0, 10.9), [(0, .1), (3.3, -.05), (3.35, .05), (2.0, 1.1), (.9, 2.0), (0, 2.7)], 20, 'tuiles|0', hexa('#9fb0cc'), .4); gemme(b, T(0, 0, 13.4), .12, .5, 'metal|0', LAITON, 4)
    for a, z in ((0, 5.4), (1.6, 4.2), (3.1, 5.8), (4.7, 6.4)): r = 2.95 - (z - .9) * .035; b.boite(T(math.sin(a) * r, -math.cos(a) * r, z, rz=a), .62, .22, 1.35, 'roche|0', PALE, .05); b.boite(T(math.sin(a) * (r + .08), -math.cos(a) * (r + .08), z, rz=a), .32, .12, 1.0, 'uni|3', BLANC, .01)

# ═════════════ EAU
@piece
def pont_bois(b):
    z = lambda y: 1.2 + .4 * (1 - (y / 6) ** 2)
    for sx in (-1, 1): b.tube([(sx * 1.35, y, z(y) - .24) for y in [-6 + i for i in range(13)]], .15, 8, 'ecorce|0', BRUN)
    for i in range(30): y = -5.9 + i * .407; planche(b, 0, 0, 0, (3.3 + b.alea(-.12, .12), .37, .085), 0, m=T(b.alea(-.04, .04), y, z(y) - .045, rx=-.8 * y / 36, rz=b.alea(-.02, .02)))
    for sx in (-1, 1):
        for y in (-5.7, -2.9, 0, 2.9, 5.7): rondin(b, (sx * 1.6, y, -1.4 if abs(y) < 5 else -.4), (sx * 1.6, y, z(y) + 1.05), .11, r2=.09)
        b.tube(courbe([(sx * 1.6, y, z(y) + .92 - (.10 if i % 2 else 0)) for i, y in enumerate((-5.8, -4.3, -2.9, -1.4, 0, 1.4, 2.9, 4.3, 5.8))], 25), .05, 6, 'uni|0', hexa('#b89a62')); [corde(b, (sx * 1.6, y, z(y) + .86), .10, .03, 3) for y in (-5.7, -2.9, 0, 2.9, 5.7)]
    [rondin(b, (-1.6, y, .2), (1.6, y, .75), .08) for y in (-2.9, 2.9)]; lanterne(b, 1.6, -5.7, 2.35, 1.0)
@piece
def pont_pierre(b):
    zt = lambda y: 2.4 + 1.2 * (1 - (y / 11) ** 2); n = 24; ys = [-11 + 22 * i / n for i in range(n + 1)]
    def zb(y):
        for c, r in ((-5.4, 3.1), (0, 0), (5.4, 3.1)):
            if r and abs(y - c) < r: return -1.0 + math.sqrt(r * r - (y - c) ** 2) * .95
        return -1.6
    zz = [zb(y) for y in [-11 + 22 * i / 88 for i in range(89)]]
    for sx in (-1, 1):
        P, F = [], []
        for i in range(89): y = -11 + 22 * i / 88; P += [(sx * 2.5, y, zz[i]), (sx * 2.5, y, zt(y) - .05)]
        F = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(88)]; b.ajoute(P, F if sx > 0 else [f[::-1] for f in F], 'brique|0', PIERRE, None, .35)
        for i in range(n): y = (ys[i] + ys[i + 1]) / 2; a = math.atan2(zt(ys[i + 1]) - zt(ys[i]), ys[i + 1] - ys[i]); b.boite(T(sx * 2.55, y, zt(y) + .42, rx=a), .42, .90, .72, 'roche|0', PIERRE, .05, .02); b.boite(T(sx * 2.55, y, zt(y) + .86, rx=a), .56, .94, .18, 'roche|0', PALE, .05, .02); b.boite(T(sx * 2.62, y, zt(y) - .06, rx=a), .30, .94, .22, 'roche|0', PALE, .04)
        for c in (-5.4, 5.4): [b.boite(T(sx * 2.55, c - math.cos(q) * 3.25, -1.0 + math.sin(q) * 3.1, rx=-(q - PI / 2)), .3, .72, .55, 'roche|0', PALE, .05, .02) for q in [PI * (i + .5) / 13 for i in range(13)]]
        [b.boite(T(sx * 2.55, y, zt(y) + .75), .8, .8, 1.5, 'roche|0', PALE, .07, .02) for y in (-10.7, 0, 10.7)]; [lanterne(b, sx * 2.55, y, zt(y) + 1.55, 1.3) for y in (-10.7, 10.7)]; b.boite(T(sx * 2.75, 0, .4), 1.1, 1.9, 3.4, 'roche|0', PIERRE, .2)
    for i in range(88): 
        if zz[i] > -1.5 or zz[i + 1] > -1.5: y0, y1 = -11 + 22 * i / 88, -11 + 22 * (i + 1) / 88; b.ajoute([(-2.5, y0, zz[i]), (2.5, y0, zz[i]), (2.5, y1, zz[i + 1]), (-2.5, y1, zz[i + 1])], [[3, 2, 1, 0]], 'brique|0', SOMBRE, None, .35)
    for i in range(n): b.ajoute([(-2.4, ys[i], zt(ys[i])), (2.4, ys[i], zt(ys[i])), (2.4, ys[i + 1], zt(ys[i + 1])), (-2.4, ys[i + 1], zt(ys[i + 1]))], [[0, 1, 2, 3]], 'moellon|0', PIERRE, None, .4)
@piece
def quai(b):
    for i in range(20): planche(b, 0, 0, 0, (4.0 + b.alea(-.12, .12), .385, .09), 0, col=hexa('#c9b394'), m=T(b.alea(-.05, .05), -3.8 + i * .4, 1.955, rz=b.alea(-.015, .015), rx=b.alea(-.02, .02)))
    [rondin(b, (x, -4, 1.76), (x, 4, 1.76), .13) for x in (-1.5, 0, 1.5)]
    for y in (-3.6, 0, 3.6): [rondin(b, (s * 1.85, y, -2.2), (s * 1.85, y, 2.55 if y else 2.0), .17, r2=.15) for s in (-1, 1)]; rondin(b, (-1.9, y, .4), (1.9, y, 1.5), .08)
    [corde(b, (s * 1.85, -3.6, 2.2), .165, .04, 4) for s in (-1, 1)]
def coque(b, L, W, H, ys, zq, mat, col, ouv=None, ep=.08, rang=7):
    """coque à clins : sections en U le long de y"""
    f = lambda u, v: (math.sin((v) * PI / 2) ** .62 * W / 2 * (max(0, 1 - abs(u) ** 2.6)) ** .72, u * L / 2, zq(u) + (H + .30 * H * abs(u) ** 3 - zq(u)) * (1 - math.cos(v * PI / 2)) ** .85)
    for s in (-1, 1):
        for k in range(rang):
            for i in range(ys):
                u0, u1 = -1 + 2 * i / ys, -1 + 2 * (i + 1) / ys
                if ouv and ouv(s, (u0 + u1) / 2, (k + .5) / rang): continue
                P = [f(u0, k / rang), f(u1, k / rang), f(u1, (k + 1.12) / rang), f(u0, (k + 1.12) / rang)]; o = .035 * (1 - k % 2 * .0); P = [(s * (p[0] + (o if q < 2 else 0)), p[1], p[2]) for q, p in enumerate(P)]; uv = [(u0 * L * .2, .42 + .05 * k % .2), (u1 * L * .2, .42 + .05 * k % .2), (u1 * L * .2, .50 + .05 * k % .2), (u0 * L * .2, .50 + .05 * k % .2)]
                b.ajoute(P, [[0, 1, 2, 3] if s > 0 else [3, 2, 1, 0]], mat, b.teinte(col, .12), [uv if s > 0 else uv[::-1]]); b.ajoute([(p[0] - s * ep, p[1], p[2]) for p in P], [[3, 2, 1, 0] if s > 0 else [0, 1, 2, 3]], mat, tuple(x * .6 for x in col), [uv[::-1] if s > 0 else uv])
    return f
@piece
def barque(b):
    f = coque(b, 4.5, 1.7, .62, 12, lambda u: .02 + .22 * abs(u) ** 3, 'bois|0', BOIS, rang=5)
    for s in (-1, 1): b.tube([(s * f(u, 1)[0], f(u, 1)[1], f(u, 1)[2] + .02) for u in [-1 + i / 8 for i in range(17)]], .045, 6, 'bois|0', hexa('#a87c50'))
    [planche(b, 0, y, .42, (1.5 - .1 * abs(y), .28, .05), 0) for y in (-1.1, .2, 1.3)]; [b.tube([(s * .25, -1.6, .55), (s * .32, 1.0, .6)], .028, 5, 'bois|0', BOIS) for s in (-1, 1)]; [b.boite(T(s * .33, 1.35, .61), .16, .7, .03, 'bois|0', BOIS, .01) for s in (-1, 1)]; [planche(b, 0, y, .12, (.9, .3, .03), 0) for y in (-1.2, -.4, .4, 1.2)]
@piece
def epave(b):
    b.pousse(T(0, 0, -.6, ry=.30, rx=-.05)); C = hexa('#a08f7c'); f = coque(b, 17, 6.4, 4.4, 26, lambda u: .1 + 1.6 * abs(u) ** 4, 'bois|0', C, lambda s, u, v: (s > 0 and -.25 < u < .22 and v > .22 + .3 * abs(u + .02)) or (s < 0 and .30 < u < .52 and .35 < v < .85) or (v > .82 and math.sin(u * 31 + s) > .1) or (u > .72 and v > .5 and s > 0), .14, 8)
    for i in range(15): u = -.88 + i * .126; [b.tube([tuple(Vector((s * f(u, v)[0] * .95, f(u, v)[1], f(u, v)[2])) for v in [k / 8 for k in range(1, 9)])[k] for k in range(8)], .13, 6, 'bois|0', hexa('#7d6a58'), aplat=1) for s in (-1, 1)]
    b.tube([(0, u * 8.5, .02 + 1.6 * abs(u) ** 4) for u in [-1 + i / 10 for i in range(21)]], .22, 7, 'bois|0', hexa('#7d6a58')); b.tube(courbe([(0, -8.3, 1.6), (0, -9.0, 4.4), (0, -8.6, 6.2)], 8), .24, 7, 'bois|0', C); [planche(b, 0, 0, 0, (4.9 * (1 - (abs(y) / 8.6) ** 3), .42, .1), 0, col=C, m=T(b.alea(-.2, .2), y, 3.0, rz=b.alea(-.05, .05), ry=b.alea(-.05, .05))) for y in [3.0 + i * .46 for i in range(9)] + [-6.0 + i * .46 for i in range(6)]]
    rondin(b, (0, -1.2, .3), (.3, -1.0, 7.4), .26, C, 9, .16, 'bois|0'); rondin(b, (-1.9, -1.15, 5.9), (2.1, -1.0, 6.3), .10, C, 7, .07, 'bois|0'); b.tire(); b.pousse(T(.0, 0, 0, ry=.30)); b.nappe(lambda u, v: (-1.7 + 3.2 * u, -1.25 - .4 * math.sin(v * PI) - .08 * math.sin(u * 14), 5.4 + .3 * u - v * (2.3 + .7 * math.sin(u * 17))), 9, 6, 'uni|5', hexa('#cbbd9f'), double=True); b.tire()
    rondin(b, (3.0, 2.4, .1), (4.2, 6.6, .3), .16, C, 8, .1, 'bois|0'); [b.boite(T(x, y, .3, rz=x, rx=.2), .8, .8, .75, 'bois|0', C, .03) for x, y in ((3.3, -1.6), (3.9, .3))]; b.roc(T(-1.2, -5.8, -.1), 5, 4, 1.0, 'roche|7', hexa('#cbb58e'), 6, 2, 0, .3)

args = sys.argv[sys.argv.index('--') + 1:]; dossier, noms = args[0], args[1:] or list(PIECES); os.makedirs(dossier, exist_ok=True); rates = []
for i, n in enumerate(noms):
    b = Forme(sum(map(ord, n)))
    try: PIECES[n](b); ecrire(b, n, dossier)
    except Exception as e: import traceback; traceback.print_exc(); rates.append(n)
print('RATÉS :', rates, len(PIECES), 'pièces')
