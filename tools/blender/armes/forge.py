"""FORGE : primitives de modélisation, dépliage, cuisson des cartes de maillage et export GLB des armes.

blender -b --factory-startup -P tools/blender/armes/forge.py -- <type> [<type>...] [--sans-cuisson]
puis   python tools/blender/armes/peindre.py <type> [...]            (textures peintes, atlas partagé par type)
puis   blender -b --factory-startup -P tools/blender/armes/rendu.py  (icônes, planches)

CONVENTION (la même dans tout le jeu, repère glTF : Y haut, mètres)
  Armes       origine au centre du poing qui serre la poignée, lame vers +Y, tranchant vers +Z, plat de la lame vers ±X.
              Arc : flèche vers +Z, branches sur ±Y, corde côté -Z. Orbe, livre : poignée serrée dans le poing, comme une arme.
  Boucliers   origine sur la manipule, face extérieure vers +Z, haut vers +Y, avant-bras derrière la planche côté +X.
  Os          hand_r / hand_l (repère glTF de l'os : +Y vers les doigts, +Z vers le pouce). Le catalogue donne pour chaque
              modèle `prise` = { os, p, q } : transformation locale à poser sous l'os. Mesurée sur UAL1/UAL2 : le poing fermé
              de tous les clips d'arme a son centre en x = ∓0,026, y = 0,104, z = -0,005.
              Arme : q = (0, √½, √½, 0) → lame vers le pouce, tranchant vers les phalanges.
              Bouclier (main gauche) : q = (½, -½, -½, ½) → face vers le dos de la main, haut vers le pouce.
Chaque pièce est modélisée en moitié x ≥ 0 puis reflétée : les deux faces partagent la même texture (densité doublée).
"""
import bpy, sys, os, json, struct, math, time
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
SORTIE = os.path.join(RACINE, 'public', 'assets', 'equipement', 'armes')
TRAVAIL = os.path.join(RACINE, 'assets-src', 'rendus', 'armes', '_travail')
sys.path.insert(0, ICI)
TAILLE = 2048  # cartes cuites ; l'atlas livré est réduit à 1024

# ───────────── Transformations
T = lambda x=0, y=0, z=0: Matrix.Translation((x, y, z))
RX = lambda d: Matrix.Rotation(math.radians(d), 4, 'X')
RY = lambda d: Matrix.Rotation(math.radians(d), 4, 'Y')
RZ = lambda d: Matrix.Rotation(math.radians(d), 4, 'Z')
E = lambda x=1, y=1, z=1: Matrix.Diagonal((x, y, z, 1))
VERS_X = RZ(-90)  # +Y → +X
VERS_Z = RX(90)   # +Y → +Z

# ───────────── Courbes et contours 2D (z, y)
def courbe(pts, n):
    """Catmull-Rom centripète passant par pts, n points répartis à longueur d'arc égale."""
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        t = [0]; 
        for a, b in ((p0, p1), (p1, p2), (p2, p3)): t.append(t[-1] + max(np.linalg.norm(b - a), 1e-6) ** .5)
        for u in np.linspace(t[1], t[2], 24, endpoint=False):
            a1 = (t[1] - u) / (t[1] - t[0]) * p0 + (u - t[0]) / (t[1] - t[0]) * p1
            a2 = (t[2] - u) / (t[2] - t[1]) * p1 + (u - t[1]) / (t[2] - t[1]) * p2
            a3 = (t[3] - u) / (t[3] - t[2]) * p2 + (u - t[2]) / (t[3] - t[2]) * p3
            b1 = (t[2] - u) / (t[2] - t[0]) * a1 + (u - t[0]) / (t[2] - t[0]) * a2
            b2 = (t[3] - u) / (t[3] - t[1]) * a2 + (u - t[1]) / (t[3] - t[1]) * a3
            out.append((t[2] - u) / (t[2] - t[1]) * b1 + (u - t[1]) / (t[2] - t[1]) * b2)
    out.append(P[-2]); out = np.array(out)
    return reechant(out, n)

def reechant(P, n):
    P = np.array(P, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, P[:, k]) for k in range(P.shape[1])], 1)

def interp(pts, n, lisse=True):
    """Stations [(y, a, b, ...)] rééchantillonnées régulièrement selon la première colonne."""
    P = np.array(pts, float); y = np.linspace(P[0, 0], P[-1, 0], n)
    if not lisse: return np.stack([y] + [np.interp(y, P[:, 0], P[:, k]) for k in range(1, P.shape[1])], 1)
    m = np.zeros_like(P); d = np.diff(P, axis=0) / np.maximum(np.diff(P[:, 0]), 1e-9)[:, None]
    for i in range(1, len(P) - 1):  # tangentes monotones (Fritsch-Carlson) : pas de rebond
        m[i] = np.where(d[i - 1] * d[i] > 0, 2 * d[i - 1] * d[i] / np.where(d[i - 1] + d[i] == 0, 1, d[i - 1] + d[i]), 0)
    m[0], m[-1] = d[0], d[-1]; k = np.clip(np.searchsorted(P[:, 0], y, 'right') - 1, 0, len(P) - 2)
    h = (P[k + 1, 0] - P[k, 0]); t = ((y - P[k, 0]) / h)[:, None]; h = h[:, None]
    return (1 + 2 * t) * (1 - t) ** 2 * P[k] + t * (1 - t) ** 2 * h * m[k] + t * t * (3 - 2 * t) * P[k + 1] + t * t * (t - 1) * h * m[k + 1]

def arc(cz, cy, r, a0, a1, n, ry=None):
    a = np.radians(np.linspace(a0, a1, n)); return np.stack([cz + r * np.cos(a), cy + (ry or r) * np.sin(a)], 1)

def sym(demi):
    """Contour fermé symétrique en z à partir de sa moitié z ≥ 0 donnée de bas en haut."""
    D = np.array(demi, float); G = D[::-1] * (-1, 1)
    if abs(D[-1, 0]) < 1e-6: G = G[1:]
    if abs(D[0, 0]) < 1e-6: G = G[:-1]
    return np.vstack([D, G])

def joint(*morceaux): return np.vstack([np.array(m, float).reshape(-1, 2) for m in morceaux])

# ───────────── Blocs
class Bloc:
    vif = 40  # angle (degrés) au-delà duquel une arête reste vive
    def __init__(s): s.V, s.F, s.U, s.M, s.e, s.g = [], [], [], [], [], None
    def quad(s, idx, uv, mat): s.F.append(tuple(idx)); s.U.append([tuple(map(float, u)) for u in uv]); s.M.append(mat)

def plaque(contour, anneaux, mat, fond=None, ep=None, vers=None, flanc=None, rk=None, ouvert=False):
    """Plaque découpée dans le plan (z, y), moitié x ≥ 0. anneaux = [(retrait, x[, mat])] de l'extérieur vers l'intérieur :
    retrait en mètres, en fraction du chemin vers la courbe `vers` si elle est fournie, ou contour explicite.
    ep(z, y) module l'épaisseur, rk(z, y) le retrait.
    ouvert : le contour va du bas au haut de l'axe z = 0 et la pièce sera complétée par miroir='z'."""
    C = np.array(contour, float)
    if len(C) > 2 and np.allclose(C[0], C[-1]): C = C[:-1]
    a = np.roll(C, -1, 0); aire = (C[:, 0] * a[:, 1] - a[:, 0] * C[:, 1]).sum()
    if aire < 0: C = C[::-1]; anneaux = [(np.array(i[0])[::-1], *i[1:]) if hasattr(i[0], '__len__') else i for i in anneaux]
    n = len(C); av, ap = np.roll(C, 1, 0), np.roll(C, -1, 0)
    unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9); couture = -1
    if ouvert:
        couture = next(j for j in range(n) if abs(C[j, 0]) < 1e-6 and abs(C[(j + 1) % n, 0]) < 1e-6); q = (couture + 1) % n
        ap[couture] = C[couture - 1] * (-1, 1); av[q] = C[(q + 1) % n] * (-1, 1)
    d1, d2 = unit(C - av), unit(ap - C)
    n1, n2 = np.stack([-d1[:, 1], d1[:, 0]], 1), np.stack([-d2[:, 1], d2[:, 0]], 1)   # vers l'intérieur
    b = unit(n1 + n2); b = b / np.maximum((b * n1).sum(1, keepdims=True), .45)
    cible = None if vers is None else np.array([vers(*p) for p in C] if callable(vers) else np.broadcast_to(np.array(vers, float), C.shape))
    if rk: b = b * np.array([[rk(*p)] for p in C])
    R, X, mats = [], [], []
    for it in anneaux:
        p = np.array(it[0], float) if hasattr(it[0], '__len__') else C + b * it[0] if cible is None else C + (cible - C) * it[0]
        for _ in range(n if cible is None else 0):   # les arêtes retournées par le retrait se referment en un point
            q = np.roll(p, -1, 0); f = np.nonzero(((q - p) * (ap - C)).sum(1) < -1e-9)[0]
            if not len(f): break
            for j in f: p[j] = p[(j + 1) % n] = (p[j] + p[(j + 1) % n]) / 2
        if ouvert: p[[couture, (couture + 1) % n], 0] = 0
        kk = np.ones(n) if ep is None else np.array([ep(*q) for q in p])
        R.append(p); X.append(it[1] * kk); mats.append(it[2] if len(it) > 2 else mat)
    B = Bloc(); B.vif = 22
    # dépliage de l'intérieur vers l'extérieur : les pentes gardent leur vraie longueur
    uv = [None] * len(R); uv[-1] = R[-1].copy()
    for i in range(len(R) - 2, -1, -1):
        d = R[i] - R[i + 1]; plat = np.linalg.norm(d, axis=1, keepdims=True); L = np.hypot(plat[:, 0], X[i] - X[i + 1])[:, None]
        uv[i] = uv[i + 1] + np.where(plat > 1e-5, d / np.maximum(plat, 1e-9), -b) * L
    base = []
    def rang(P, x, e): i0 = len(B.V); B.V += [(float(x[j]), float(P[j, 1]), float(P[j, 0])) for j in range(n)]; B.e += [e] * n; return i0
    m = len(R)
    for i in range(m): base.append(rang(R[i], X[i], 1 - i / m))
    # sens : (z, y) direct ⇒ normale -x ; on inverse donc pour la moitié x ≥ 0
    h = X[0].max()
    if h > 1e-6:
        mur = rang(R[0], np.zeros(n), 1.); s = np.r_[0, np.cumsum(np.linalg.norm(ap - C, axis=1))]; bande = h > .011
        mm = flanc or mats[0]
        for j in range(n):
            q = (j + 1) % n
            if j == couture: continue
            if bande: u = [(s[j], -9), (s[j], -9 + X[0][j]), (s[j + 1], -9 + X[0][q]), (s[j + 1], -9)]
            else: u = [uv[0][j] - b[j] * X[0][j], uv[0][j], uv[0][q], uv[0][q] - b[q] * X[0][q]]
            B.quad((mur + j, base[0] + j, base[0] + q, mur + q), u, mm)
    for i in range(1, m):
        for j in range(n):
            q = (j + 1) % n
            if j == couture: continue
            B.quad((base[i - 1] + j, base[i] + j, base[i] + q, base[i - 1] + q), (uv[i - 1][j], uv[i][j], uv[i][q], uv[i - 1][q]), mats[i])
    P = R[-1]; a = np.roll(P, -1, 0)
    if fond != '' and abs((P[:, 0] * a[:, 1] - a[:, 0] * P[:, 1]).sum()) > 1e-6:
        u = [i for i in range(n) if np.linalg.norm(P[i] - P[i - 1]) > 1e-5]
        for t in tessellate_polygon([[Vector((*P[i], 0)) for i in u]]):
            t = [u[i] for i in t]; p, q, r = (P[i] for i in t)
            if (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0: t = t[::-1]
            B.quad([base[-1] + i for i in t], [uv[-1][i] for i in t], fond or mat)
    return B

def retire(contour, d, ouvert=False):
    """Contour rétréci de d mètres vers l'intérieur (d < 0 : agrandi)."""
    C = np.array(contour, float); return [(z, y) for _, y, z in plaque(C, [(0, 0.), (d, 1.)], '', ouvert=ouvert).V[len(C):]]

def tour(profil, n=12, mat='acier', sx=1., sz=1., demi=True, a0=0., vrille=0.):
    """Révolution autour de Y. profil [(y, r[, mat de la bande qui y arrive])] de bas en haut. demi : moitié x ≥ 0 à refléter."""
    B = Bloc(); P = [(p[0], max(p[1], 0)) for p in profil]; k = n // 2 if demi else n
    A = np.linspace(-math.pi / 2, math.pi / 2, k + 1) if demi else np.linspace(-math.pi, math.pi, k + 1) + math.radians(a0)
    s = 0; pos = []
    for i, (y, r) in enumerate(P):
        if i: s += math.hypot(y - P[i - 1][0], r - P[i - 1][1])
        pos.append(s); tw = vrille * i / max(len(P) - 1, 1)
        for t in A: B.V.append((r * math.cos(t + tw) * sx, y, r * math.sin(t + tw) * sz)); B.e.append(0.)
    for i in range(1, len(P)):
        m = profil[i][2] if len(profil[i]) > 2 else mat; r0, r1 = P[i - 1][1], P[i][1]; rm = max(r0, r1)
        for j in range(k):
            a, b = (i - 1) * (k + 1) + j, i * (k + 1) + j
            B.quad((a, b, b + 1, a + 1), ((A[j] * r0, pos[i - 1]), (A[j] * r1, pos[i]), (A[j + 1] * r1, pos[i]), (A[j + 1] * r0, pos[i - 1])), m)
    return B

ROND = lambda n: [(math.cos(t), math.sin(t)) for t in np.linspace(0, math.pi, n // 2 + 1)]
# sections de lame (s de +1 = tranchant +Z à -1, h = demi-épaisseur relative[, matière de la bande qui y arrive])
LAME2 = [(1, 0), (.62, .8, 'fil'), (.3, 1), (.2, .55), (0, .45), (-.2, .55), (-.3, 1), (-.62, .8), (-1, 0, 'fil')]   # double tranchant à gouttière
LAMEN = [(1, 0), (.55, .75, 'fil'), (0, 1), (-.55, .75), (-1, 0, 'fil')]                                       # arête médiane
LAME1 = [(1, 0), (.45, .7, 'fil'), (0, 1), (-.7, 1), (-1, .7), (-1, 0)]                                       # un tranchant, dos épais

def balaye(chemin, wp, wm, t, sec, mat, bouts=(True, True), vif=13):
    """Section (demi, x ≥ 0) promenée le long d'un chemin 2D (z, y). wp/wm = largeur côté +/-, t = demi-épaisseur, par station.
    Pour un chemin montant, le côté + regarde +Z."""
    C = np.array(chemin, float); n = len(C); f = lambda a: np.broadcast_to(np.array(a, float), (n,))
    wp, wm, t = f(wp), f(wm), f(t); d = np.gradient(C, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    N = np.stack([d[:, 1], -d[:, 0]], 1); B = Bloc(); B.vif = vif; k = len(sec)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; U = np.zeros((n, k))
    for i in range(n):
        q = [(C[i] + N[i] * (s[0] * (wp[i] if s[0] > 0 else wm[i])), s[1] * t[i], s[0]) for s in sec]
        for p, x, s in q: B.V.append((float(x), float(p[1]), float(p[0]))); B.e.append(abs(s))
        u = np.r_[0, np.cumsum([math.hypot(np.linalg.norm(q[j + 1][0] - q[j][0]), q[j + 1][1] - q[j][1]) for j in range(k - 1)])]
        U[i] = u[-1] / 2 - u
    for i in range(1, n):
        for j in range(k - 1):
            a, b = (i - 1) * k + j, i * k + j
            B.quad((a + 1, b + 1, b, a), ((U[i - 1, j + 1], L[i - 1]), (U[i, j + 1], L[i]), (U[i, j], L[i]), (U[i - 1, j], L[i - 1])), sec[j + 1][2] if len(sec[j + 1]) > 2 else mat)
    for bout, i in ((bouts[0], 0), (bouts[1], n - 1)):
        if not bout or wp[i] + wm[i] < 1e-4: continue
        c = len(B.V); B.V.append((0, float(C[i, 1]), float(C[i, 0]))); B.e.append(.5); s = -1 if i == 0 else 1
        for j in range(k - 1):
            a = i * k + j; tri = (c, a, a + 1) if i == 0 else (c, a + 1, a); g = lambda v: (U[i, v - i * k], L[i] + s * (0 if v == c else 0))
            pts = [(0., L[i] + s * .004) if v == c else (U[i, v - i * k], L[i]) for v in tri]; B.quad(tri, pts, mat)
    B.g = np.repeat(L / L[-1], k).tolist() + [0. if v[1] == C[0, 1] else 1. for v in B.V[n * k:]]
    return B

def tube(P, R, n, mat, aplat=1., bouts=True):
    """Tube plein le long d'un chemin 3D (repère transporté). R par point ; aplat = rapport d'écrasement."""
    P = np.array(P, float); m = len(P); R = np.broadcast_to(np.array(R, float), (m,)); d = np.gradient(P, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    u = np.cross(d[0], (1, 0, 0)); u = np.cross(d[0], (0, 0, 1)) if np.linalg.norm(u) < .2 else u; u /= np.linalg.norm(u)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; B = Bloc(); A = np.linspace(-math.pi, math.pi, n + 1)
    for i in range(m):
        u = u - d[i] * (u @ d[i]); u /= np.linalg.norm(u); w = np.cross(d[i], u)
        for a in A: B.V.append(tuple(P[i] + R[i] * (math.cos(a) * u + math.sin(a) * w * aplat))); B.e.append(0.)
    for i in range(1, m):
        for j in range(n):
            a, b = (i - 1) * (n + 1) + j, i * (n + 1) + j
            B.quad((a, a + 1, b + 1, b), ((A[j] * R[i - 1], L[i - 1]), (A[j + 1] * R[i - 1], L[i - 1]), (A[j + 1] * R[i], L[i]), (A[j] * R[i], L[i])), mat)
    for i in ((0, m - 1) if bouts else ()):
        if R[i] < 1e-4: continue
        c = len(B.V); B.V.append(tuple(P[i])); B.e.append(0.); s = -1 if i == 0 else 1
        for j in range(n):
            a = i * (n + 1) + j; tri = (c, a + 1, a) if i == 0 else (c, a, a + 1)
            B.quad(tri, [(0, L[i] + s * R[i] * .8) if v == c else (A[v - i * (n + 1)] * R[i], L[i]) for v in tri], mat)
    B.g = np.repeat(L / L[-1], n + 1).tolist() + [0., 1.][-(len(B.V) - m * (n + 1)):] if len(B.V) > m * (n + 1) else np.repeat(L / L[-1], n + 1).tolist()
    return B

# ───────────── Modèle
class Modele:
    def __init__(s, cle, type_, palier, label, **info):
        s.cle, s.type, s.palier, s.label, s.info = cle, type_, palier, label, info
        s.V, s.F, s.U, s.M, s.src, s.piece, s.g, s.e, s.decals, s.vif, s.np = [], [], [], [], [], [], [], [], [], [0], 0
        s.bout = s.base = None; s.morph = None

    def ajoute(s, B, t=None, miroir='x', copies=None, dens=1., g=None, vif=None):
        """Pose un bloc. miroir : plans de symétrie, minuscule = repère du bloc, majuscule = repère de l'arme ('x', 'xz', 'X',
        'XZ', '') ; copies : liste de matrices (repère de l'arme). Toutes les répliques partagent la texture de la première. dens : densité de texture ; g : (g0, g1) borne le dégradé peint."""
        t = t or Matrix(); inst = [Matrix()]
        refl = lambda L, axes: L if not axes else refl(L + [E(*(-1 if axes[0] == c else 1 for c in 'xyz')) @ m for m in L], axes[1:])
        inst = refl(inst, [a for a in miroir if a.islower()]); inst = [c @ t @ m for c in (copies or [Matrix()]) for m in inst]
        inst = refl(inst, [a.lower() for a in miroir if a.isupper()])
        V = np.array(B.V)
        if B.g is None:
            ax = np.argmax(V.max(0) - V.min(0)); B.g = ((V[:, ax] - V[:, ax].min()) / max(np.ptp(V[:, ax]), 1e-9)).tolist()
        lot = [0 if u[0][1] > -5 else 1 for u in B.U]; long = {}   # 0 : dessus (long selon v), 1 : chant (long selon u)
        for q in set(lot): a = np.array([p for u, l in zip(B.U, lot) if l == q for p in u]); d = np.ptp(a, 0); long[q] = d[1 - q] * dens > .5 and d[q] * dens < .16
        seg = [(l, int(min(p[1 - l] for p in u) * dens // .36) if long[l] else 0) for u, l in zip(B.U, lot)]; cs = {k: 40. * i for i, k in enumerate(sorted(set(seg)))}
        G = np.array(B.g) if g is None else g[0] + (g[1] - g[0]) * np.array(B.g)
        s.np += 1; s.vif.append(vif or B.vif); inv0 = np.linalg.det(np.array(inst[0])[:3, :3]) < 0; vus = {}; f0 = len(s.F); nf = len(B.F); garde = {}
        for k, m in enumerate(inst):
            M = np.array(m); W = V @ M[:3, :3].T + M[:3, 3]; inv = np.linalg.det(M[:3, :3]) < 0; idx = []
            for i, p in enumerate(W):
                c = tuple(np.round(p, 5) + 0.)
                if c not in vus: vus[c] = len(s.V); s.V.append(tuple(map(float, p))); s.g.append(float(G[i])); s.e.append(float(B.e[i]))
                idx.append(vus[c])
            for j in range(nf):
                f = [idx[i] for i in B.F[j]]; u = B.U[j]; ok = [i for i in range(len(f)) if f[i] != f[i - 1]]
                if len({f[i] for i in ok}) < 3: continue
                f, u = [f[i] for i in ok], [(u[i][0] * dens + cs[seg[j]], u[i][1] * dens) for i in ok]
                if inv: f, u = f[::-1], u[::-1]
                if k == 0: garde[j] = len(s.F)
                elif j not in garde: continue
                s.F.append(tuple(f)); s.U.append(u); s.M.append(B.M[j]); s.piece.append(s.np)
                s.src.append(-1 if k == 0 else (garde[j], inv != inv0))
        return s

    def decal(s, motif, z, y, h, l=None, rot=0, mode='grave', couleur=None, axe='x', dz=None, mats=None):
        """Motif projeté sur le modèle par le peintre. mode : grave, relief, or, lueur, peint. axe : normale du plan de projection."""
        s.decals.append(dict(motif=motif, z=z, y=y, h=h, l=l or h, rot=rot, mode=mode, couleur=couleur, axe=axe, mats=mats)); return s

# ───────────── Dépliage commun, cuisson, export
def objet(nom, V, F):
    me = bpy.data.meshes.new(nom); me.from_pydata(V, [], F); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o

def emballe(mods):
    """Range tous les îlots du type dans un seul atlas 0..1 ; les répliques recopient l'UV de leur source."""
    V, F, U = [], [], []
    for m in mods:
        for i, f in enumerate(m.F):
            if m.src[i] == -1: F.append([len(V) + k for k in range(len(f))]); V += [m.V[k] for k in f]; U += m.U[i]
    # sommets fusionnés par îlot : même position + même UV
    cle, idx = {}, []; ordre = []; decal = 0; pos = 0
    for m_i, m in enumerate(mods):
        for i, f in enumerate(m.F):
            if m.src[i] != -1: continue
            for k, v in enumerate(f):
                c = (m_i, m.piece[i], v, round(m.U[i][k][0], 5), round(m.U[i][k][1], 5))
                if c not in cle: cle[c] = len(ordre); ordre.append((m.V[v][0] + m_i * 5, *m.V[v][1:]))
                idx.append(cle[c])
    F2, p = [], 0
    for f in F: F2.append(idx[p:p + len(f)]); p += len(f)
    o = objet('emballe', ordre, F2); lay = o.data.uv_layers.new(name='uv')
    assert len(o.data.loops) == len(U); lay.data.foreach_set('uv', np.array(U, 'f').ravel())
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0045, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT'); r = np.zeros(len(U) * 2, 'f'); o.data.uv_layers[0].data.foreach_get('uv', r); r = r.reshape(-1, 2)
    bpy.data.objects.remove(o); p = 0; aire = 0
    for m in mods:
        for i, f in enumerate(m.F):
            if m.src[i] == -1: m.U[i] = [tuple(x) for x in r[p:p + len(f)].tolist()]; p += len(f)
        for i, f in enumerate(m.F):
            if m.src[i] != -1: j, inv = m.src[i]; m.U[i] = m.U[j][::-1] if inv else list(m.U[j])
    q = np.array(r); print('  atlas : étendue', q.min(0).round(3), q.max(0).round(3))

def matieres(mods): return sorted({x for m in mods for x in m.M})

def cuire(mods, nom):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.use_denoising = False
    pr = bpy.context.preferences.addons['cycles'].preferences
    try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in pr.devices]; c.device = 'GPU'
    except TypeError: c.device = 'CPU'
    ms = matieres(mods); V, F, U, A = [], [], [], {k: [] for k in 'gepmi'}; loc = []; uu = []
    for i, m in enumerate(mods):
        b = len(V); V += [(v[0] + i * 5, v[1], v[2]) for v in m.V]; loc += m.V; F += [[k + b for k in f] for f in m.F]
        A['g'] += m.g; A['e'] += m.e; A['p'] += [(x * 37 % 101) / 101 for x in m.piece]; A['m'] += [ms.index(x) + 1 for x in m.M]; A['i'] += [i] * len(m.F)
        for j in range(len(m.F)): uu += [(x + (2 if m.src[j] != -1 else 0), y) for x, y in m.U[j]]
    o = objet('cuisson', V, F); me = o.data; me.uv_layers.new(name='uv').data.foreach_set('uv', np.array(uu, 'f').ravel())
    lissage(me, [m.vif[p] for m in mods for p in m.piece])
    at = me.attributes
    at.new('loc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(loc, 'f').ravel())
    for k, d in (('g', 'POINT'), ('e', 'POINT'), ('p', 'FACE'), ('m', 'FACE'), ('i', 'FACE')): at.new(k, 'FLOAT', d).data.foreach_set('value', np.array(A[k], 'f'))
    mat = bpy.data.materials.new('c'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links; me.materials.append(mat)
    sortie = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); bs = N.new('ShaderNodeBsdfPrincipled'); bv = N.new('ShaderNodeBevel')
    bv.inputs['Radius'].default_value = .0022; bv.samples = 12; L.new(bv.outputs[0], bs.inputs['Normal'])
    def attr(k): a = N.new('ShaderNodeAttribute'); a.attribute_name = k; return a
    def comb(*s):
        x = N.new('ShaderNodeCombineXYZ'); [L.new(v, x.inputs[i]) for i, v in enumerate(s)]; return x.outputs[0]
    def ao(d, dedans=False):
        a = N.new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = d; a.inside = dedans; a.samples = 32; a.only_local = False; return a.outputs['AO']
    src = {'pos': attr('loc').outputs['Vector'], 'nor': N.new('ShaderNodeNewGeometry').outputs['Normal'],
           'idx': comb(attr('m').outputs['Fac'], attr('g').outputs['Fac'], attr('e').outputs['Fac']), 'pie': comb(attr('p').outputs['Fac'], attr('i').outputs['Fac']),
           'ao': comb(ao(.09), ao(.012), ao(.007, True))}
    im = bpy.data.images.new('c', TAILLE, TAILLE, float_buffer=True, is_data=True); ti = N.new('ShaderNodeTexImage'); ti.image = im; N.active = ti
    bpy.context.view_layer.objects.active = o; o.select_set(True); sc.render.bake.margin = 0; out = {}
    def lire(): a = np.empty(TAILLE * TAILLE * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(TAILLE, TAILLE, 4)[::-1, :, :3].copy()
    for k, s in src.items():
        L.new(s, em.inputs[0]); L.new(em.outputs[0], sortie.inputs[0]); c.samples = 12 if k == 'ao' else 1
        t1 = time.time(); bpy.ops.object.bake(type='EMIT', margin=0, use_clear=True); out[k] = lire().astype('f2' if k in ('ao', 'nor', 'idx', 'pie') else 'f4'); print('   ', k, '%.1f s' % (time.time() - t1))
    L.new(bs.outputs[0], sortie.inputs[0]); c.samples = 16; sc.render.bake.normal_space = 'TANGENT'
    bpy.ops.object.bake(type='NORMAL', margin=0, use_clear=True); out['tan'] = lire().astype('f2')
    # taille d'un texel en mètres (densité uniforme) : aire 3D / aire UV
    a3 = sum(p.area for p in me.polygons); uvs = np.array(uu); a2 = 0; q = 0
    for f in F: z = uvs[q:q + len(f)]; q += len(f); z2 = np.roll(z, -1, 0); a2 += abs((z[:, 0] * z2[:, 1] - z2[:, 0] * z[:, 1]).sum()) / 2
    os.makedirs(TRAVAIL, exist_ok=True)
    np.savez(os.path.join(TRAVAIL, nom + '.npz'), **out)
    json.dump({'matieres': ms, 'texel': math.sqrt(a3 / a2) / TAILLE, 'modeles': [{'cle': m.cle, 'decals': m.decals, 'palier': m.palier} for m in mods]},
              open(os.path.join(TRAVAIL, nom + '.json'), 'w'), default=float)
    print('  cuisson', nom, '| matières', len(ms), '| px/cm (atlas 1024) %.1f' % (.01 / (math.sqrt(a3 / a2) / 1024)), '| couverture %.0f %%' % (100 * (out['idx'][..., 0] > .5).mean()))
    bpy.data.objects.remove(o)

def lissage(me, seuils):
    """Ombrage lisse, arêtes vives au-delà du seuil (degrés) propre à la pièce de chaque face."""
    me.shade_smooth(); n = len(me.polygons); N = np.empty(n * 3, 'f'); me.polygons.foreach_get('normal', N); N = N.reshape(-1, 3); le = np.empty(len(me.loops), 'i'); me.loops.foreach_get('edge_index', le)
    lt = np.empty(n, 'i'); me.polygons.foreach_get('loop_total', lt); lf = np.repeat(np.arange(n), lt); o = np.argsort(le, kind='stable'); le, lf = le[o], lf[o]; vif = np.zeros(len(me.edges), bool)
    p = np.nonzero(le[1:] == le[:-1])[0]; a, b = lf[p], lf[p + 1]; c = (N[a] * N[b]).sum(1); S = np.radians(np.array(seuils, 'f')); vif[le[p[c < np.cos(np.minimum(S[a], S[b]))]]] = True
    (me.attributes.get('sharp_edge') or me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE')).data.foreach_set('value', vif)

def glb(m, atlas):
    me = bpy.data.meshes.new(m.cle); me.from_pydata(m.V, [], m.F); lissage(me, [m.vif[p] for p in m.piece]); me.calc_loop_triangles()
    nor = np.empty(len(me.loops) * 3, 'f'); me.corner_normals.foreach_get('vector', nor); nor = nor.reshape(-1, 3)
    li = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('loops', li)
    lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv); uv = np.array([x for u in m.U for x in u], 'f')
    V = np.array(m.V, 'f'); q = np.c_[lv, np.round(nor * 127), np.round(uv * 65535)].astype('i8')
    u, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    ind = inv[li].astype('u2'); P = V[lv[pr]]; Nn = np.zeros((len(pr), 4), 'i1'); Nn[:, :3] = np.round(nor[pr] * 127); UV = np.stack([uv[pr, 0], 1 - uv[pr, 1]], 1)
    UV = np.round(np.clip(UV, 0, 1) * 65535).astype('u2'); blobs, views, acc = b'', [], []
    def ajout(a, ct, ty, cible, norm=False, bornes=False, pas=None):
        nonlocal blobs
        d = a.tobytes(); v = {'buffer': 0, 'byteOffset': len(blobs), 'byteLength': len(d), 'target': cible}
        if pas: v['byteStride'] = pas
        blobs += d + b'\0' * (-len(d) % 4); views.append(v); x = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a) if ty != 'SCALAR' else a.size, 'type': ty}
        if norm: x['normalized'] = True
        if bornes: x['min'], x['max'] = [float(k) for k in a.min(0)], [float(k) for k in a.max(0)]
        acc.append(x); return len(acc) - 1
    prim = {'attributes': {'POSITION': ajout(P, 5126, 'VEC3', 34962, bornes=True), 'NORMAL': ajout(Nn, 5120, 'VEC3', 34962, norm=True, pas=4), 'TEXCOORD_0': ajout(UV, 5123, 'VEC2', 34962, norm=True)},
            'indices': ajout(ind, 5123, 'SCALAR', 34963), 'material': 0}
    mesh = {'name': m.cle, 'primitives': [prim]}
    if m.morph:  # déformation unique (corde tirée d'un arc)
        prim['targets'] = [{'POSITION': ajout(np.array([m.morph[1](*p) for p in P], 'f') - P, 5126, 'VEC3', 34962, bornes=True)}]
        mesh['weights'] = [0]; mesh['extras'] = {'targetNames': [m.morph[0]]}
    lueur = m.info.get('lueur'); im = ['_c', '_n', '_orm'] + (['_e'] if lueur else [])
    mat = {'name': 'arme_' + atlas + ('_lueur' if lueur else ''), 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}},
           'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2, 'strength': .8}}
    ext = ['EXT_texture_webp', 'KHR_mesh_quantization']
    if lueur: mat['emissiveTexture'] = {'index': 3}; mat['emissiveFactor'] = [1, 1, 1]; mat['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': lueur}}; ext.append('KHR_materials_emissive_strength')
    j = {'asset': {'version': '2.0', 'generator': 'forge.py'}, 'extensionsUsed': ext, 'extensionsRequired': ext[:2], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': m.cle}], 'meshes': [mesh],
         'materials': [mat], 'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(im))], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
         'images': [{'uri': atlas + s + '.webp', 'mimeType': 'image/webp'} for s in im], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blobs)}]}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(os.path.join(SORTIE, m.cle + '.glb'), 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blobs)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blobs), b'BIN\0') + blobs)
    bpy.data.meshes.remove(me); return len(ind) // 3, P.min(0), P.max(0)

R2 = math.sqrt(.5)
PRISE = {'arme': dict(os='hand_r', p=[-.026, .104, -.005], q=[0, R2, R2, 0]), 'gauche': dict(os='hand_l', p=[.026, .104, -.005], q=[0, R2, R2, 0]),
         'bouclier': dict(os='hand_l', p=[.026, .104, -.005], q=[.5, -.5, -.5, .5])}

def principal(types, cuisson):
    import modeles
    os.makedirs(SORTIE, exist_ok=True); cat = os.path.join(os.path.dirname(SORTIE), 'catalogue.armes.json')
    for ty in types:
        t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles')
        mods = [f() for f in modeles.ARMURERIE[ty]]; print(ty, len(mods), 'modèles'); emballe(mods); entrees = {}
        for m in mods:
            tris, lo, hi = glb(m, ty); w = m.type if m.type not in ('bouclier', 'orbe', 'livre') else None
            e = {'slot': 'arme' if w else 'gauche', **({'weapon': w} if w else {'offhand': m.type}), 'files': 'equipement/armes/' + m.cle + '.glb', 'file': 'equipement/armes/' + m.cle + '.glb',
                 'attach': 'main_g' if not w or w == 'arc' else 'main_d', 'tier': m.palier, 'label': m.label, 'tintable': False,
                 'prise': PRISE['bouclier' if m.type == 'bouclier' else 'gauche' if not w or w == 'arc' else 'arme'],
                 'bout': m.bout or [0, float(hi[1]), 0], 'base': m.base or [0, .1, 0], 'size': [round(float(x), 3) for x in hi - lo], 'tris': tris}
            for k in ('prise2', 'corde', 'lueur', 'couleur', 'desc'):
                if k in m.info: e[k] = m.info[k]
            entrees[m.cle] = e; drap = '' if 800 <= tris <= 4000 else '  <<< HORS BUDGET'
            print('  %-14s %5d tris  %s  %s%s' % (m.cle, tris, e['size'], m.label, drap))
        ancien = json.load(open(cat, encoding='utf8')) if os.path.exists(cat) else {}
        ancien = {k: v for k, v in ancien.items() if (v.get('weapon') or v.get('offhand')) != ty}; ancien.update(entrees)
        ordre = list(modeles.ARMURERIE); ancien = dict(sorted(ancien.items(), key=lambda kv: (ordre.index(kv[1].get('weapon') or kv[1]['offhand']), kv[1]['tier'])))
        with open(cat, 'w', encoding='utf8', newline='\n') as f: f.write('{\n' + ',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in ancien.items()) + '\n}\n')
        if cuisson: cuire(mods, ty)
        print('  %.1f s' % (time.time() - t0))

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; sys.modules['forge'] = sys.modules['__main__']
    principal([x for x in a if not x.startswith('--')], '--sans-cuisson' not in a)
