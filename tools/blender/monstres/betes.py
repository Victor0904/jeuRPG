# Atelier des bêtes : modeleur, peintre et animateur par script.
#   blender -b --factory-startup -P tools/blender/monstres/betes.py -- loup [araignee …] [--peinture | --anims]
# Chaque bête est un module betes_<nom>.py : construire(B), relief(T), couleurs(T, teinte), clips(B), TEINTES, FICHE.
# Sorties intermédiaires : assets-src/betes/<nom>/ (geo.glb, *.png, fiche.json). betes.mjs assemble et compresse vers public/.
# Repère Blender : Z haut, la bête regarde -Y, sa gauche est +X (suffixe .L). L'export glTF donne Y haut, +Z devant.
import bpy, bmesh, sys, os, json, math, time, zlib, struct, importlib
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from mathutils import Vector, Matrix, Quaternion, Euler, kdtree

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
CACHE = os.path.join(RACINE, 'assets-src', 'betes')
IPS = 30
FILS = ThreadPoolExecutor(8)
f32 = np.float32

# ═════════════ Géométrie

def catmull(pts, m):
    """m points répartis également en longueur sur une courbe de Catmull-Rom ; renvoie aussi le paramètre 0..1 des points de contrôle"""
    p = np.asarray(pts, float)
    if len(p) == 2: q = np.linspace(0, 1, m); return p[0] + (p[1] - p[0]) * q[:, None], q
    e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); n = len(p) - 1
    s = np.linspace(0, n, 40 * n + 1); i = np.minimum(s.astype(int), n - 1); f = (s - i)[:, None]
    a, b, c, d = e[i], e[i + 1], e[i + 2], e[i + 3]
    q = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    u = np.linspace(0, L[-1], m)
    return np.stack([np.interp(u, L, q[:, k]) for k in range(q.shape[1])], 1), np.interp(u, L, s / n)

def norm(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def doux(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def rot(axe, deg): return np.array(Matrix.Rotation(math.radians(deg), 3, Vector(axe)))

class Bete:
    def __init__(s, nom):
        s.nom, s.parts, s.sq, s.mir, s.rng = nom, [], {}, set(), np.random.default_rng(7)
        s.clips, s.attache = {}, {}

    # ── squelette : os(nom, tête, queue, parent) ; un nom en .L crée son symétrique .R
    def os(s, nom, h, t, parent=None):
        s.sq[nom] = (np.array(h, float), np.array(t, float), parent)
        if nom.endswith('.L'):
            m = np.array([-1, 1, 1]); pr = parent[:-2] + '.R' if parent and parent.endswith('.L') else parent
            s.sq[nom[:-2] + '.R'] = (s.sq[nom][0] * m, s.sq[nom][1] * m, pr)
    def chaine(s, prefixe, pts, parent, suf=''):
        """suite d'os prefixe1..n le long de pts ; renvoie la liste des noms"""
        noms = []
        for i in range(len(pts) - 1): s.os(f'{prefixe}{i+1}{suf}', pts[i], pts[i + 1], noms[-1] if noms else parent); noms.append(f'{prefixe}{i+1}{suf}')
        return noms

    def poids(s, P, os_, flou):
        """poids des points P sur un os (rigide) ou une chaîne d'os (fondu de largeur `flou` m aux articulations)"""
        n = len(P)
        if isinstance(os_, str): return {os_: np.ones(n)}
        H = [s.sq[o][0] for o in os_] + [s.sq[os_[-1]][1]]
        L = np.r_[0, np.cumsum([np.linalg.norm(H[i + 1] - H[i]) for i in range(len(H) - 1)])]
        best = np.full(n, 1e9); u = np.zeros(n)
        for i in range(len(H) - 1):
            d = H[i + 1] - H[i]; k = np.clip(((P - H[i]) @ d) / max(d @ d, 1e-12), 0, 1)
            e = np.linalg.norm(P - (H[i] + k[:, None] * d), axis=1); m = e < best
            best[m] = e[m]; u[m] = L[i] + k[m] * (L[i + 1] - L[i])
        w, reste = {}, np.ones(n)
        for i in range(len(os_) - 1, 0, -1):
            a = doux(L[i] - flou, L[i] + flou, u); w[os_[i]] = reste * a; reste = reste * (1 - a)
        w[os_[0]] = reste
        return w

    def ajoute(s, V, F, UV, W, zone=0, t=None, a=None, bord=None, mir=False, mat=0, dens=1.0, fantome=False):
        n = len(V); z = lambda v, d=0.0: np.broadcast_to(np.asarray(d if v is None else v, f32), (n,)).copy()
        a = z(a); part = dict(V=np.asarray(V, float), F=F, UV=UV, W=W, mir=mir, mat=mat, dens=dens, fantome=fantome,
                              at=dict(zone=z(zone), t=z(t), ca=np.cos(a), sa=np.sin(a), bord=z(bord), rnd=z(s.rng.random())))
        s.parts.append(part); return part

    def loft(s, pts, r, os_, n=12, m=None, zone=0, haut=(0, 0, 1), sec=None, flou=None, mir=False, bord=None, mat=0, dens=1.0, vrille=0, lineaire=False, fantome=False):
        """tube le long de pts ; r = rayon ou (rx côté, rz haut) par point ; sec(angle, t) = facteur de rayon (angle 0 = haut, sens vers la gauche +X)"""
        r = np.array([(x, x) if np.isscalar(x) else x for x in r], float); m = m or max(4, 3 * len(pts))
        C, u = catmull(pts, m)
        k = np.linspace(0, 1, len(r))
        R = np.stack([np.interp(u, k, r[:, i]) for i in (0, 1)], 1) if lineaire or len(r) == 2 else catmull_en(r, u)
        R = np.maximum(R, 0); T = norm(np.gradient(C, axis=0))
        h = np.asarray(haut, float); H = []
        for i in range(m):
            h = norm(h - T[i] * (h @ T[i])); H.append(h)
        H = np.array(H); S = np.cross(H, T)            # côté : +X quand la bête regarde -Y et que haut = +Z
        S = -S if (S[m // 2][0] < 0 and abs(T[m // 2][1]) > .5 and T[m // 2][1] < 0) else S
        A = np.arange(n) * 2 * math.pi / n; long_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        V, idx, tt, aa, cc = [], [], [], [], []
        for i in range(m):
            q = i / (m - 1)
            if max(R[i]) < 1e-5: idx.append([len(V)] * n); V.append(C[i]); tt.append(q); aa.append(0); cc.append(C[i]); continue
            f = sec(A, q) if sec else 1.0; a = A + math.radians(vrille) * q
            ring = C[i] + (np.sin(a) * R[i, 0] * f)[:, None] * S[i] + (np.cos(a) * R[i, 1] * f)[:, None] * H[i]
            idx.append(list(range(len(V), len(V) + n))); V += list(ring); tt += [q] * n; aa += list(A); cc += [C[i]] * n
        F, UV = [], []
        circ = 2 * math.pi * np.sqrt((R[:, 0]**2 + R[:, 1]**2) / 2)
        cis = np.max(np.abs(np.diff(circ)) / np.maximum(np.diff(long_), 1e-6)) / 2; g = 1 if cis < .9 or n < 10 else 3 if cis < 3 else 4      # fuseaux : évite le cisaillement des UV
        for i in range(m - 1):
            for j in range(n):
                b = j * g // n; mi = (b + .5) / g; uv = lambda i, jj: ((jj / n - mi) * circ[i] + b * 30, long_[i])
                j2 = (j + 1) % n; q = [(idx[i][j], uv(i, j)), (idx[i][j2], uv(i, j + 1)), (idx[i + 1][j2], uv(i + 1, j + 1)), (idx[i + 1][j], uv(i + 1, j))]
                if idx[i][j] == idx[i][j2]: q[0] = (q[0][0], uv(i, j + .5)); del q[1]
                elif idx[i + 1][j] == idx[i + 1][j2]: q[2] = (q[2][0], uv(i + 1, j + .5)); del q[3]
                F.append([x[0] for x in q]); UV.append([x[1] for x in q])
        for i, sens in ((0, -1), (m - 1, 1)):          # bouts plats
            if max(R[i]) >= 1e-5:
                o = len(V); V.append(C[i]); tt.append(i / (m - 1)); aa.append(0); cc.append(C[i - sens])      # centre pris vers l'intérieur : `oriente` sait où est le dehors
                for j in range(n):
                    j2 = (j + 1) % n; e = lambda jj: (R[i, 0] * math.sin(A[jj]) + 5 * (i + 1), R[i, 1] * math.cos(A[jj]) + 9)
                    f, g = [idx[i][j2], idx[i][j], o], [e(j2), e(j), (5 * (i + 1), 9)]
                    F.append(f if sens < 0 else f[::-1]); UV.append(g if sens < 0 else g[::-1])
        V = np.array(V); F, UV = oriente(V, F, UV, np.array(cc))
        tt, aa = np.array(tt), np.array(aa)
        W = s.poids(np.array(cc), os_, flou if flou else max(1e-4, float(R.max()) * .8))
        p = s.ajoute(V, F, UV, W, zone, tt, aa, bord(aa, tt) if callable(bord) else bord, mir, mat, dens, fantome)
        return p

    def boule(s, c, r, os_, nu=12, nv=8, zone=0, R=None, sec=None, **k):
        """ellipsoïde de rayons r=(x,y,z), axe des pôles = Y, orienté par R (3×3)"""
        R = np.eye(3) if R is None else np.asarray(R); q = -np.cos(np.linspace(0, math.pi, nv + 1))
        c = np.asarray(c, float); pts = [c + R @ np.array([0, r[1] * x, 0]) for x in q]; e = np.sqrt(np.maximum(0, 1 - q**2)); e[[0, -1]] = 0
        return s.loft_exact(pts, [(r[0] * a, r[2] * a) for a in e], os_, nu, zone=zone, haut=R @ np.array([0, 0, 1.]), sec=sec, **k)

    def loft_exact(s, pts, r, os_, n=12, **k):
        """loft dont les anneaux sont exactement les points donnés (pas de rééchantillonnage)"""
        g = globals(); cat, cen = g['catmull'], g['catmull_en']
        g['catmull'] = lambda p, m: (np.asarray(p, float), np.linspace(0, 1, len(p))); g['catmull_en'] = lambda r, u: r
        try: return s.loft(pts, r, os_, n, m=len(pts), **k)
        finally: g['catmull'], g['catmull_en'] = cat, cen

    def griffe(s, base, pointe, courbe, r, os_, n=6, m=5, zone=0, **k):
        """corne, croc, griffe : cône courbé vers `courbe` (vecteur m)"""
        a, b, c = (np.asarray(x, float) for x in (base, pointe, courbe)); q = np.linspace(0, 1, m)
        pts = [a + (b - a) * x + c * 4 * x * (1 - x) for x in q]; r = np.array((r, r) if np.isscalar(r) else r, float)
        rr = [tuple(r * (1 - x)**.75) for x in q[:-1]] + [(0, 0)]
        k.setdefault('haut', c if np.linalg.norm(c) > 1e-6 else (0, 0, 1))
        return s.loft_exact(pts, rr, os_, n, zone=zone, **k)

    def meche(s, base, dir_, nor, L, l, os_, courbe=.25, zone=0, seg=3, ep=.35, W=None, peau=.75, devers=0.0, **k):
        """mèche de poils : lame à trois pans, effilée, qui retombe vers la peau ; `peau` = part de la normale de la peau dans l'éclairage"""
        d, no = norm(dir_), np.asarray(nor, float); no = norm(no - d * (no @ d)); b = np.cross(d, no); base = np.asarray(base, float)
        axe = lambda q: base + d * L * q + no * L * courbe * math.sin(q * 2.4) * (1 - .35 * q) + b * L * devers * q * q
        V, F, UV, t = [], [], [], []
        for i in range(seg):
            q = i / seg; c = axe(q); w = l / 2 * (.62 + 1.5 * q - 2.1 * q * q)
            V += [c - b * w, c + no * w * 2 * ep, c + b * w]; t += [q] * 3
        V.append(axe(1.)); t.append(1.); o = len(V) - 1
        for i in range(seg):
            for j in range(3):
                j2 = (j + 1) % 3; u = lambda ii, jj: ((jj - 1.5) * l * .5 * (1 - ii / seg * .7), ii / seg * L)
                if i < seg - 1: F.append([i*3+j, i*3+j2, i*3+3+j2, i*3+3+j]); UV.append([u(i, j), u(i, j + 1), u(i + 1, j + 1), u(i + 1, j)])
                else: F.append([i*3+j, i*3+j2, o]); UV.append([u(i, j), u(i, j + 1), (0, L)])
        V = np.array(V); F, UV = oriente(V, F, UV, np.repeat(np.array([axe(i / seg) + no * l * .1 for i in range(seg)] + [V[-1]]), [3] * seg + [1], axis=0))
        p = s.ajoute(V, F, UV, W or s.poids(V, os_, L * .3), zone, np.array(t), None, np.array([-1, 0, 1] * seg + [0]), **k)
        cote = np.tile(np.array([-.7, .35, .7]), seg).tolist() + [0]; p['N'] = norm(np.array([no * (peau + .25) + b * c * (1 - peau * .6) + d * .15 for c in cote])); return p

    def grille(s, fn, nu, nv, os_, ep=0, zone=0, flou=.05, mir=False, mat=0, dens=1.0, W=None, dens_dos=.45, fantome=False):
        """surface paramétrique P = fn(u, v) (tableaux 0..1) ; ep > 0 lui donne une épaisseur vers l'intérieur"""
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); P = np.asarray(fn(u, v), float)
        Lu = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1); Lv = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0)
        X, Y = np.r_[0, np.cumsum(Lu)], np.r_[0, np.cumsum(Lv)]
        id_ = lambda i, j: i * nv + j; quads = [(i, j) for i in range(nu - 1) for j in range(nv - 1)]
        V = P.reshape(-1, 3); t, a = u.ravel(), v.ravel(); bord = (np.maximum(abs(2 * u - 1), abs(2 * v - 1))).ravel()
        F = [[id_(i, j), id_(i + 1, j), id_(i + 1, j + 1), id_(i, j + 1)] for i, j in quads]
        UV = [[(X[i], Y[j]), (X[i + 1], Y[j]), (X[i + 1], Y[j + 1]), (X[i], Y[j + 1])] for i, j in quads]
        if ep:
            N = norm(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))).reshape(-1, 3); o = len(V)
            e = ep * (1 - .75 * bord**6); V = np.vstack([V, V - N * e[:, None]]); t, a, bord = np.r_[t, t], np.r_[a, a], np.r_[bord, bord]
            F += [[o + x for x in f[::-1]] for f in F[:len(quads)]]; UV += [[(p[0] * dens_dos + 50, p[1] * dens_dos) for p in w[::-1]] for w in UV[:len(quads)]]
            tour = [(i, 0) for i in range(nu)] + [(nu - 1, j) for j in range(1, nv)] + [(i, nv - 1) for i in range(nu - 2, -1, -1)] + [(0, j) for j in range(nv - 2, 0, -1)]
            x = 0
            for q in range(len(tour)):
                p1, p2 = id_(*tour[q]), id_(*tour[(q + 1) % len(tour)]); l = np.linalg.norm(V[p1] - V[p2])
                F.append([p2, p1, o + p1, o + p2]); UV.append([(x + l + 90, 0), (x + 90, 0), (x + 90, ep), (x + l + 90, ep)]); x += l
        return s.ajoute(V, F, UV, W or s.poids(V, os_, flou), zone, t, a * 2 * math.pi, bord, mir, mat, dens, fantome)

    def boite(s, c, d, os_, R=None, ch=.012, zone=0, k=1, **x):
        """boîte de côtés d à arêtes chanfreinées ; bord = 1 sur les arêtes"""
        R = np.eye(3) if R is None else np.asarray(R); h = np.array(d, float) / 2; ch = min(ch, h.min() * .8); V, idx, F, UV, bo = [], {}, [], [], []
        def som(q):
            cle = tuple(np.round(q, 6))
            if cle not in idx:
                p = np.sign(q) * np.where(abs(q) > .999, h, h - ch * 1.8 * (abs(q) > .5)) * (abs(q) > .01); i = np.clip(p, -(h - ch), h - ch); e = p - i; L = np.linalg.norm(e); idx[cle] = len(V); V.append(np.asarray(c, float) + R @ (i + (e / L * ch if L > 1e-9 else 0))); bo.append(float((abs(q) > .999).sum() > 1))
            return idx[cle]
        g = [-1, -.6, .6, 1]
        for ax in range(3):
            a, b = [i for i in range(3) if i != ax]
            for sg in (-1, 1):
                def P(i, j): q = np.zeros(3); q[ax] = sg; q[a], q[b] = g[i], g[j]; return q
                co = lambda i, j: (np.interp(g[i], [-1, -.6, .6, 1], [-h[a], -h[a] + ch * 1.8, h[a] - ch * 1.8, h[a]]) + ax * 9 + sg * 30, np.interp(g[j], [-1, -.6, .6, 1], [-h[b], -h[b] + ch * 1.8, h[b] - ch * 1.8, h[b]]))
                for i in range(3):
                    for j in range(3): F.append([som(P(i, j)), som(P(i + 1, j)), som(P(i + 1, j + 1)), som(P(i, j + 1))]); UV.append([co(i, j), co(i + 1, j), co(i + 1, j + 1), co(i, j + 1)])
        V = np.array(V); F, UV = oriente(V, F, UV, np.tile(np.asarray(c, float), (len(V), 1))); return s.ajoute(V, F, UV, s.poids(V, os_, .05), zone, None, None, np.array(bo), **x)

    def roche(s, c, r, os_, n=16, zone=0, R=None, graine=0, plat=.0, **k):
        """bloc de pierre à facettes : enveloppe convexe de points tirés sur un ellipsoïde ; chaque facette est un îlot, bord = 1 sur ses arêtes"""
        g = np.random.default_rng(graine); D = norm(g.normal(size=(n * 3, 3))); pris = [D[0]]
        for d in D[1:]:
            if len(pris) < n and max(d @ q for q in pris) < 1 - 1.5 / n: pris.append(d)
        c = np.asarray(c, float); R = np.eye(3) if R is None else np.asarray(R); r = np.broadcast_to(np.asarray(r, float), 3); Q = np.array(pris) * r * g.uniform(1 - plat, 1, (len(pris), 1))
        bm = bmesh.new(); [bm.verts.new(q) for q in Q]; bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(16), verts=bm.verts, edges=bm.edges)
        V, F, UV, bo = [], [], [], []
        for i, f in enumerate(bm.faces):
            P = np.array([v.co for v in f.verts]); m = P.mean(0); nn = np.array(f.normal); e = norm(P[1] - P[0]); b = np.cross(nn, e); o = len(V); V += [m, *P]; bo += [0] + [1] * len(P); u = lambda q: ((q - m) @ e + i * 7, (q - m) @ b)
            for j in range(len(P)): j2 = (j + 1) % len(P); F.append([o, o + 1 + j, o + 1 + j2]); UV.append([u(m), u(P[j]), u(P[j2])])
        bm.free(); V = c + np.array(V) @ R.T; F, UV = oriente(V, F, UV, np.tile(c, (len(V), 1))); return s.ajoute(V, F, UV, s.poids(V, os_, .05), zone, None, None, np.array(bo), **k)

    def fusion(s, parts, voxel, faces, lisse=3, lisse_poids=6, zone=None, dens=1.0):
        """fond des volumes en une seule peau continue : union par voxels, lissage, réduction à 2 × `faces` triangles, poids et zones repris des volumes"""
        for p in parts:
            for i, q in enumerate(s.parts):
                if q is p: del s.parts[i]; break
        sources = list(parts) + [miroir(p) for p in parts if p['mir']]
        o = objet('fusion', sources); actif(o)
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
        l = o.modifiers.new('l', 'SMOOTH'); l.factor = .5; l.iterations = lisse
        for q in ('r', 'l'): bpy.ops.object.modifier_apply(modifier=q)
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 2 * faces / sum(len(p.vertices) - 2 for p in o.data.polygons)); d.use_symmetry = True; bpy.ops.object.modifier_apply(modifier='d'); o.data.validate()
        bm = bmesh.new(); bm.from_mesh(o.data)      # la réduction symétrique laisse des triangles repliés sur l'axe
        while pli := [f for f in bm.faces if any(e.is_boundary for e in f.edges) and any(len(e.link_faces) > 2 for e in f.edges)]: bmesh.ops.delete(bm, geom=pli, context='FACES')
        bm.to_mesh(o.data); bm.free()
        me = o.data; V = np.array([v.co for v in me.vertices]); F = [list(p.vertices) for p in me.polygons]
        S = np.vstack([p['V'] for p in sources]); kd = kdtree.KDTree(len(S))
        for i, v in enumerate(S): kd.insert(v, i)
        kd.balance()
        noms = sorted({n for p in sources for n in p['W']}); WS = np.zeros((len(S), len(noms))); o0 = 0; AT = {k: np.concatenate([p['at'][k] for p in sources]) for k in sources[0]['at']}
        for p in sources:
            for n_, w in p['W'].items(): WS[o0:o0 + len(p['V']), noms.index(n_)] = w
            o0 += len(p['V'])
        W = np.zeros((len(V), len(noms))); at = {k: np.zeros(len(V), f32) for k in AT}
        for i, v in enumerate(V):
            q = kd.find_n(v, 6); d = np.array([1 / (x[2] + voxel * .5)**2 for x in q]); d /= d.sum(); j = [x[1] for x in q]
            W[i] = d @ WS[j]
            for k in AT: at[k][i] = AT[k][j[0]] if k in ('zone', 'rnd') else d @ AT[k][j]
        E = np.array([(e.vertices[0], e.vertices[1]) for e in me.edges]); deg = np.bincount(E.ravel(), minlength=len(V)).clip(1)[:, None]
        for _ in range(lisse_poids):
            X = np.zeros_like(W); np.add.at(X, E[:, 0], W[E[:, 1]]); np.add.at(X, E[:, 1], W[E[:, 0]]); W = .5 * W + .5 * X / deg
        if zone is not None: at['zone'][:] = zone
        # dépliage automatique, remis à l'échelle en mètres
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        A3 = sum(p.area for p in me.polygons); A2 = 0
        for p in me.polygons: q = uv[list(p.loop_indices)]; A2 += abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1))) / 2
        uv *= math.sqrt(A3 / A2); UV = [[tuple(uv[i]) for i in p.loop_indices] for p in me.polygons]
        bpy.data.objects.remove(o)
        part = s.ajoute(V, F, UV, {n_: W[:, i] for i, n_ in enumerate(noms)}, dens=dens); part['at'] = at
        return part

    # ── pièces communes aux insectes et aux lézards
    def annele(s, pts, r, nseg, os_, n=14, zone=0, levre=.09, creux=.86, bouts=True, **k):
        """corps en anneaux qui se recouvrent : chaque anneau s'évase vers l'arrière en une lèvre (attribut bord = 1)"""
        r = np.array([(x, x) if np.isscalar(x) else x for x in r], float); C, u = catmull(pts, 60 * nseg + 1); R = np.maximum(catmull_en(r, u), 0); q0 = np.linspace(0, 1, len(C))
        Q, fa, bo = [], [], []
        for i in range(nseg):
            for f, a, b in ((0, creux, .55), (.10, 1., 0), (.55, 1 + levre * .55, .1), (.97, 1 + levre, 1)): Q.append((i + f) / nseg); fa.append(a); bo.append(b)
        Q.append(1.); fa.append(creux); bo.append(.5); at = lambda A: np.stack([np.interp(Q, q0, A[:, i]) for i in range(A.shape[1])], 1)
        rr = at(R) * np.array(fa)[:, None]; m = len(Q); cen = at(C)
        return s.loft_exact(cen, [tuple(x) for x in rr], os_, n, zone=zone, bord=lambda a, t: np.interp(t, np.linspace(0, 1, m), bo), **k)
    def patte(s, nom, hanche, genou, cheville, pied, r, parent, zone=0, n=8, m=6, epines=0, zone_ep=None, haut=(0, 0, 1), L_ep=2.2, bosse=1.15):
        """patte à trois segments (os noma.L, nomb.L, nomc.L) avec articulations renflées et épines ; r = rayons hanche, genou, cheville, bout"""
        H, G, Ch, P = (np.array(x, float) for x in (hanche, genou, cheville, pied)); a, b, c = (f'{nom}{x}.L' for x in 'abc')
        s.os(a, H, G, parent); s.os(b, G, Ch, a); s.os(c, Ch, P, b); g = lambda A, B, q: A + (B - A) * q; k = dict(zone=zone, mir=True, haut=haut)
        s.loft([H, g(H, G, .3), g(H, G, .7), G], [r[0] * .8, r[0] * bosse, r[0] * .95, r[1] * .85], a, n, m, **k)
        s.boule(G, (r[1] * 1.04,) * 3, a, n, 5, **{x: k[x] for x in ('zone', 'mir')})
        s.loft([G, g(G, Ch, .3), g(G, Ch, .75), Ch], [r[1] * .8, r[1] * 1.08, r[2] * 1.05, r[2] * .9], b, n, m, **k)
        s.loft([Ch, g(Ch, P, .25), g(Ch, P, .7), P], [r[2] * .95, r[2] * 1.15, r[3] * 1.2, r[3] * .25], [b, c], n, 5, flou=r[2] * .6, **k)
        for A, B, o, r0, r1 in ((H, G, a, r[0], r[1]), (G, Ch, b, r[1], r[2])):
            d = norm(B - A); h = norm(np.array(haut, float) - d * (np.array(haut, float) @ d)); e = np.cross(d, h)
            for i in range(epines):
                q = (i + .7) / (epines + .4); an = (.55 if i % 2 else -.55) + s.rng.normal() * .15; n_ = h * math.cos(an) + e * math.sin(an); ra = r0 + (r1 - r0) * q; L = ra * L_ep * s.rng.uniform(.7, 1.2)
                s.griffe(g(A, B, q) + n_ * ra * .7, g(A, B, q) + n_ * (ra * .8 + L) + d * L * .7, n_ * L * .08, ra * .26, o, 4, 3, zone=zone if zone_ep is None else zone_ep, mir=True)

def catmull_en(r, u):
    """valeurs de contrôle interpolées (Catmull-Rom) aux paramètres u"""
    n = len(r) - 1; e = np.vstack([2 * r[0] - r[1], r, 2 * r[-1] - r[-2]]); s = u * n; i = np.minimum(s.astype(int), n - 1); f = (s - i)[:, None]
    a, b, c, d = e[i], e[i + 1], e[i + 2], e[i + 3]
    q = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)
    return np.clip(q, np.minimum(b, c) * .85, np.maximum(b, c) * 1.15)

def oriente(V, F, UV, C):
    """retourne les faces dont la normale ne s'éloigne pas du centre C (par sommet)"""
    G, H = [], []
    for f, u in zip(F, UV):
        p = V[f]; n = np.cross(p[1] - p[0], p[2] - p[0]) + (np.cross(p[2] - p[0], p[3] - p[0]) if len(f) == 4 else 0)
        c = V[f].mean(0) - C[f].mean(0)
        if n @ c < 0: f, u = f[::-1], u[::-1]
        G.append(f); H.append(u)
    return G, H

def miroir(p):
    m = np.array([-1, 1, 1]); W = {(n[:-2] + '.R' if n.endswith('.L') else n): w for n, w in p['W'].items()}
    return dict(p, **({'N': p['N'] * m} if 'N' in p else {}), V=p['V'] * m, F=[f[::-1] for f in p['F']], UV=[u[::-1] for u in p['UV']], W=W, mir=False)

def actif(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def adoucir(me, parts, angle):
    """arêtes vives au-delà de `angle`, puis normales imposées des pièces qui en ont (p['N'] : mèches fondues dans la peau)"""
    me.set_sharp_from_angle(angle=math.radians(angle))
    if not any('N' in p for p in parts): return
    c = np.zeros(len(me.loops) * 3, f32); me.corner_normals.foreach_get('vector', c); c = c.reshape(-1, 3); i = 0
    for p in parts:
        n = sum(len(f) for f in p['F'])
        if 'N' in p: c[i:i + n] = np.asarray(p['N'])[np.concatenate([np.asarray(f) for f in p['F']])]
        i += n
    me.normals_split_custom_set(norm(c).tolist())

def objet(nom, parts, dens=True):
    V = np.vstack([p['V'] for p in parts]); F, UV, mats, o = [], [], [], 0
    for p in parts:
        F += [[o + i for i in f] for f in p['F']]; d = p['dens'] if dens else 1; UV += [[(a * d, b * d) for a, b in u] for u in p['UV']]; mats += [p['mat']] * len(p['F']); o += len(p['V'])
    me = bpy.data.meshes.new(nom); me.from_pydata(V.tolist(), [], F); me.update()
    l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array([c for u in UV for c in u], f32).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(F)); me.polygons.foreach_set('material_index', mats)
    ob = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(ob); return ob

# ═════════════ Du modèle à la toile (texels)

def preparer(B, taille_ao=1024, dist_ao=None, sol=True, angle=50):
    """emballe les UV, cuit l'occlusion, écrit geo.npz ; renvoie l'objet final à peau (moitiés recopiées en miroir)"""
    base, mir = B.parts, [miroir(p) for p in B.parts if p['mir']]
    o = objet('A', base); actif(o); t0 = time.time()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0035, shape_method='AABB' if '--brouillon' in sys.argv else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); print(f'  emballage {time.time() - t0:.1f} s')
    me = o.data; adoucir(me, base, angle)
    uv = np.zeros(len(me.loops) * 2, f32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    print(f'  UV : {uv.min(0)} {uv.max(0)}')
    i = 0
    for p in base:
        U = []
        for f in p['F']: U.append([tuple(uv[i + k]) for k in range(len(f))]); i += len(f)
        p['UV'] = U
    mir = [miroir(p) for p in base if p['mir']]
    # occlusion (les pièces translucides ou cachées au repos sont écartées à 100 m)
    x = np.vstack([p['V'] + ([100, 0, 0] if p['fantome'] or p['mat'] else [0, 0, 0]) for p in base]); me.vertices.foreach_set('co', x.astype(f32).ravel()); me.update()
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
    try:
        pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e: print('  Cycles sur processeur :', e)
    sc.cycles.samples = 96; sc.world = sc.world or bpy.data.worlds.new('m')
    co = np.vstack([p['V'] for p in base]); g = float(np.ptp(co, axis=0).max()); sc.world.light_settings.distance = dist_ao or g * .22
    vus = [q for q in mir if not (q['fantome'] or q['mat'])]; occ = [objet('M', vus)] if vus else []
    if sol:
        bpy.ops.mesh.primitive_plane_add(size=g * 6, location=(0, 0, -.004)); occ.append(bpy.context.object)
    img = bpy.data.images.new('ao', taille_ao, taille_ao, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    ma = bpy.data.materials.new('cuisson'); ma.use_nodes = True; nd = ma.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; ma.node_tree.nodes.active = nd
    me.materials.clear()
    for _ in range(2): me.materials.append(ma)
    actif(o); t0 = time.time(); sc.render.bake.margin = 4; sc.render.bake.use_clear = True; bpy.ops.object.bake(type='AO')
    px = np.zeros(taille_ao * taille_ao * 4, f32); img.pixels.foreach_get(px); ao = px.reshape(taille_ao, taille_ao, 4)[:, :, 0]
    print(f'  occlusion {time.time() - t0:.1f} s, moyenne {ao[ao > 0].mean():.2f}')
    # triangles avec normales de coin
    me.vertices.foreach_set('co', co.astype(f32).ravel()); me.update()
    me.calc_loop_triangles(); nt = len(me.loop_triangles); lt = np.zeros(nt * 3, int); me.loop_triangles.foreach_get('loops', lt); vt = np.zeros(nt * 3, int); me.loop_triangles.foreach_get('vertices', vt)
    nc = np.zeros(len(me.loops) * 3, f32); me.corner_normals.foreach_get('vector', nc)
    at = {k: np.concatenate([p['at'][k] for p in base]) for k in base[0]['at']}
    np.savez(os.path.join(CACHE, B.nom, 'geo.npz'), V=co.astype(f32), vt=vt.reshape(-1, 3), uv=uv[lt].reshape(-1, 3, 2), N=nc.reshape(-1, 3)[lt].reshape(-1, 3, 3), ao=ao, **{'at_' + k: v for k, v in at.items()})
    for x in occ + [o]: bpy.data.objects.remove(x)
    fin = objet(B.nom, base + mir, dens=False); adoucir(fin.data, base + mir, angle)
    parts = base + mir; noms = list(B.sq); W = np.zeros((sum(len(p['V']) for p in parts), len(noms))); d = 0
    for p in parts:
        for n_, w in p['W'].items(): W[d:d + len(p['V']), noms.index(n_)] = w
        d += len(p['V'])
    bas = np.sort(W, axis=1)[:, -4][:, None] if len(noms) > 4 else 0; W = np.where(W >= bas, W, 0); W[W < .015] = 0; W /= W.sum(1, keepdims=True)
    for j, n_ in enumerate(noms):
        g_ = fin.vertex_groups.new(name=n_)
        for i in np.nonzero(W[:, j])[0]: g_.add([int(i)], float(W[i, j]), 'REPLACE')
    for nm in ('corps', 'voile'): fin.data.materials.append(bpy.data.materials.new(nm))
    print(f'  maillage : {sum(len(p.vertices) - 2 for p in fin.data.polygons)} triangles, {len(noms)} os')
    return fin

# ── bruits, par blocs sur plusieurs fils
_r = np.random.default_rng(11); _PERM = _r.permutation(4096).astype(np.int32); _G = norm(_r.normal(size=(4096, 3))).astype(f32); _A = _r.random((4096, 4)).astype(f32)
def _blocs(fn, n, k=120000):
    return np.concatenate(list(FILS.map(lambda i: fn(slice(i, i + k)), range(0, n, k)))) if n else np.zeros(0, f32)
def _h(x, y, z): return _PERM[(_PERM[(_PERM[x & 4095] + y) & 4095] + z) & 4095]
def bruit(P, f, graine=0):
    """bruit de gradient, environ -1..1 ; f = fréquence (nombre ou triplet, 1/m)"""
    f = np.asarray(f, f32)
    def go(s):
        q = P[s] * f + graine * 17.31; i = np.floor(q).astype(np.int32); r = (q - i).astype(f32); u = r * r * r * (r * (r * 6 - 15) + 10); o = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    g = _G[_h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c)]; d = g[:, 0] * (r[:, 0] - a) + g[:, 1] * (r[:, 1] - b) + g[:, 2] * (r[:, 2] - c)
                    o = o + d * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
        return (o * 1.6).astype(f32)
    return _blocs(go, len(P))
def fbm(P, f, n=4, graine=0): f = np.asarray(f, f32); return sum(bruit(P, f * 2**i, graine + i * 3) * .5**i for i in range(n)) / 1.4
def cellules(P, f, graine=0):
    """Voronoï : distance au 1er et au 2e germe (en cellules) et tirage 0..1 de la cellule"""
    f = np.asarray(f, f32)
    def go(s):
        q = P[s] * f + graine * 13.7; i = np.floor(q).astype(np.int32); r = (q - i).astype(f32); n = len(q)
        d1, d2, c = np.full(n, 9, f32), np.full(n, 9, f32), np.zeros(n, f32)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for e in (-1, 0, 1):
                    g = _A[_h(i[:, 0] + a, i[:, 1] + b, i[:, 2] + e)]; d = np.sqrt((g[:, 0] + a - r[:, 0])**2 + (g[:, 1] + b - r[:, 1])**2 + (g[:, 2] + e - r[:, 2])**2)
                    m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); c = np.where(m, g[:, 3], c); d1 = np.where(m, d, d1)
        return np.stack([d1, d2, c], 1)
    o = _blocs(go, len(P)); return o[:, 0], o[:, 1], o[:, 2]

def hexa(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], f32)
def mel(a, b, k):
    k = np.clip(np.asarray(k, f32), 0, 1); a, b = np.asarray(a, f32), np.asarray(b, f32)
    return a + (b - a) * (k[:, None] if k.ndim == 1 and (a.ndim == 2 or b.ndim == 2 or a.shape == (3,)) else k)
def rampe(x, *arrets):
    """dégradé peint : rampe(x, (0, '#..'), (.5, '#..'), (1, '#..'))"""
    p = [a for a, _ in arrets]; c = np.array([hexa(b) for _, b in arrets]); return np.stack([np.interp(x, p, c[:, i]) for i in range(3)], 1).astype(f32)

class Toile:
    """tous les texels utiles du modèle, à plat : position P, normale N, attributs, occlusion"""
    def __init__(s, nom, R=2048):
        g = np.load(os.path.join(CACHE, nom, 'geo.npz')); s.R = R; t0 = time.time()
        uv, V, vt = g['uv'] * R, g['V'], g['vt']; K = [k[3:] for k in g if k.startswith('at_') and k != 'at_zone']
        attr = np.concatenate([V[vt], g['N']] + [g['at_' + k][vt][:, :, None] for k in K], 2).astype(f32); zo = g['at_zone'][vt]
        idx = np.full(R * R, -1, np.int32); sur = np.zeros(R * R, bool); bary = np.zeros((R * R, 3), f32)
        for f in range(len(uv)):
            a, b, c = uv[f]; x0, y0 = np.floor(uv[f].min(0) - 1).astype(int).clip(0, R - 1); x1, y1 = np.ceil(uv[f].max(0) + 1).astype(int).clip(0, R)
            d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(d) < 1e-9: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2
            m = np.minimum(np.minimum(w0, w1), w2); tol = 1.2 / math.sqrt(abs(d)); k = (Y - .5).astype(int) * R + (X - .5).astype(int)
            dans = m >= -1e-4; pose = dans | ((m > -tol) & (idx[k] < 0)); kk = k[pose]
            pose2 = pose & ~(sur[k] & ~dans); kk = k[pose2]; idx[kk] = f; bary[kk] = np.stack([w0[pose2], w1[pose2], w2[pose2]], 1); sur[k[dans]] = True
        s.i = np.nonzero(idx >= 0)[0]; f = idx[s.i]; w = np.clip(bary[s.i], 0, 1); w /= w.sum(1, keepdims=True); s.masque = idx >= 0
        A = np.einsum('ij,ijk->ik', w, attr[f]); s.P, s.N = A[:, :3], norm(A[:, 3:6]).astype(f32)
        for j, k in enumerate(K): setattr(s, k, A[:, 6 + j])
        s.zone = np.rint(zo[f, w.argmax(1)]).astype(int); s.face = f
        # longueur (m) d'un texel le long de u et de v
        e1, e2 = V[vt[:, 1]] - V[vt[:, 0]], V[vt[:, 2]] - V[vt[:, 0]]; u1, u2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; d = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; d[abs(d) < 1e-9] = 1e-9
        Tu = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / d[:, None]; Tv = (e2 * u1[:, :1] - e1 * u2[:, :1]) / d[:, None]
        s.lu, s.lv = (np.linalg.norm(x, axis=1).clip(1e-7)[f].astype(f32) for x in (Tu, Tv)); s.texel = float(np.median(np.sqrt(s.lu * s.lv)))
        ao = np.asarray(g['ao'], f32); n = ao.shape[0]; y, x = np.divmod(s.i, R); fx, fy = ((x + .5) * n / R - .5).clip(0, n - 1.001), ((y + .5) * n / R - .5).clip(0, n - 1.001); ix, iy = fx.astype(int), fy.astype(int); fx, fy = fx - ix, fy - iy
        s.ao = ((ao[iy, ix] * (1 - fx) + ao[iy, ix + 1] * fx) * (1 - fy) + (ao[iy + 1, ix] * (1 - fx) + ao[iy + 1, ix + 1] * fx) * fy).astype(f32)
        s.lo, s.hi, s.reduc = s.P.min(0), s.P.max(0), {}
        print(f'  toile : {len(s.i)} texels ({100 * len(s.i) / R / R:.0f} %), {s.texel * 1000:.2f} mm/texel, {time.time() - t0:.1f} s')
    def plan(s, x, vide=0.0): o = np.full((s.R * s.R,) + x.shape[1:], vide, f32); o[s.i] = x; return o.reshape((s.R, s.R) + x.shape[1:])
    def flou(s, x, r):
        """flou en boîte (deux passes) de rayon r mètres, limité aux texels utiles"""
        n = max(1, int(round(r / s.texel))); a, m = s.plan(x), s.plan(np.ones(len(s.i), f32))
        for _ in range(2):
            for ax in (0, 1):
                for q in range(2):
                    z = a if q == 0 else m; c = np.cumsum(np.pad(z, [(n + 1, n) if k == ax else (0, 0) for k in (0, 1)]), axis=ax, dtype=np.float64)
                    z = (c[2 * n + 1:] - c[:-2 * n - 1]) if ax == 0 else (c[:, 2 * n + 1:] - c[:, :-2 * n - 1])
                    if q == 0: a = z
                    else: m = z
        return (a.ravel()[s.i] / np.maximum(m.ravel()[s.i], 1e-6)).astype(f32)
    def normales(s, h, force=1.0):
        """normale tangente (convention glTF, +Y vers le haut de l'image) tirée du relief h en mètres"""
        H, M = s.plan(h), s.masque.reshape(s.R, s.R); g = []
        for ax, l in ((1, s.lu), (0, s.lv)):
            av, ar = np.roll(H, -1, ax), np.roll(H, 1, ax); ma, mr = np.roll(M, -1, ax), np.roll(M, 1, ax)
            d = np.where(ma & mr, (av - ar) / 2, np.where(ma, av - H, np.where(mr, H - ar, 0))); g.append(np.clip(d.ravel()[s.i] / l * force, -2.5, 2.5))
        n = np.stack([-g[0], -g[1], np.ones(len(g[0]), f32)], 1); return norm(n).astype(f32) * .5 + .5
    def tuiles(s, masque, dir_, L, l, pas, forme='meche', graine=0, var=.35, courbe=.25, prof=.5):
        """mèches, écailles, plumes ou feuilles qui se recouvrent comme des tuiles dans le sens dir_ (tableau n×3).
        Renvoie id (-1 = nu), u (0 racine..1 pointe), v (-1..1 en travers), tirage par tuile."""
        rng = np.random.default_rng(graine); cand = np.nonzero(masque)[0]; n = len(s.i); vide = (np.full(n, -1, np.int32), np.zeros(n, f32), np.zeros(n, f32), np.zeros(n, f32))
        if not len(cand): return vide
        # germes espacés de `pas`
        essais = rng.choice(cand, min(len(cand), int(12 * len(cand) * s.texel**2 / pas**2) + 50), replace=False) if len(cand) > 50 else cand
        pris, germes = {}, []
        for i in essais:
            p = s.P[i]; c = tuple((p // pas).astype(int)); ok = True
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for e in (-1, 0, 1):
                        for q in pris.get((c[0] + a, c[1] + b, c[2] + e), ()):
                            if ((s.P[q] - p)**2).sum() < pas * pas and s.N[q] @ s.N[i] > 0: ok = False; break
                        if not ok: break
                    if not ok: break
                if not ok: break
            if ok: pris.setdefault(c, []).append(i); germes.append(i)
        # texels rangés par cellule
        cel = L * .75; k = np.floor((s.P - s.lo) / cel).astype(np.int64) + 1; dim = k.max(0) + 3; cle = (k[:, 0] * dim[1] + k[:, 1]) * dim[2] + k[:, 2]; ordre = np.argsort(cle, kind='stable'); ct = cle[ordre]
        uc, deb = np.unique(ct, return_index=True); fin = np.r_[deb[1:], len(ct)]; ou = {int(a): (int(b), int(c)) for a, b, c in zip(uc, deb, fin)}
        PO, NO = s.P[ordre], s.N[ordre]; id_, U, Vv, pr = np.full(n, -1, np.int32), np.zeros(n, f32), np.zeros(n, f32), np.full(n, -1, f32); al = rng.random((len(germes), 4)).astype(f32)
        L_ = np.broadcast_to(np.asarray(L, f32), (n,)) if np.ndim(L) else None
        for g, i in enumerate(germes):
            nn = s.N[i]; d = dir_[i] - nn * (dir_[i] @ nn); q = np.linalg.norm(d)
            if q < 1e-4: continue
            d /= q; b = np.cross(nn, d); a = (al[g, 2] - .5) * var * 1.2; d, b = d * math.cos(a) + b * math.sin(a), b * math.cos(a) - d * math.sin(a)
            Lg = L * (1 + (al[g, 0] - .5) * var * 1.4); lg = l * (1 + (al[g, 1] - .5) * var); p0 = s.P[i] - d * Lg * .5; c0 = ((s.P[i] - s.lo) // cel).astype(int) + 1
            for x in (-1, 0, 1):
                for y in (-1, 0, 1):
                    for z in (-1, 0, 1):
                        r = ou.get(int(((c0[0] + x) * dim[1] + c0[1] + y) * dim[2] + c0[2] + z))
                        if r is None: continue
                        sl = slice(*r); e = PO[sl] - p0; u = (e @ d) / Lg; v = (e @ b) / (lg / 2) - (al[g, 3] - .5) * 2 * courbe * u * u * Lg / lg
                        if forme == 'meche': w = np.clip(u / .18, 0, 1)**.6 * np.clip(1 - u, 0, 1)**.62 * 1.25
                        elif forme == 'ecaille': w = np.sqrt(np.clip(1 - np.clip((u - .45) / .55, 0, 1)**2, 0, 1)) * np.clip(u / .1, 0, 1)
                        else: w = np.sin(np.clip(u, 0, 1) * math.pi)**.75      # feuille
                        m = (u > 0) & (u < 1) & (np.abs(v) < w) & (NO[sl] @ nn > .15) & (np.abs(e @ nn) < Lg * prof)
                        if not m.any(): continue
                        j = ordre[sl][m]; pp = u[m] + al[g, 0] * .3; q = pp > pr[j]; j = j[q]
                        pr[j] = pp[q]; id_[j] = g; U[j] = u[m][q]; Vv[j] = (v[m] / np.maximum(w[m], 1e-3))[q]
        T = rng.random(len(germes)).astype(f32); print(f'  {len(germes)} tuiles ({forme})')
        return id_, U, Vv, np.where(id_ >= 0, T[id_], .5).astype(f32)

def finir(T, col, h=None, r=.012, creux=1.0, ombre='#3b3a55', lumiere='#fff0d0', ao=1.0, haut=.22, trait=.05, arete=.6):
    """finition peinte : ombres froides dans l'occlusion et les creux, arêtes éclaircies, dégradé haut/bas, touches de pinceau"""
    o, l = hexa(ombre), hexa(lumiere); k = np.clip(T.ao, 0, 1)**(1.15 * ao)
    if h is not None:
        c = (T.flou(h, r) - h) / r; k = k * np.clip(1 - np.clip(c, 0, 1) * 2.4 * creux, .25, 1); col = col + (l * .5 + col * .5) * (np.clip(-c, 0, .5) * arete * creux)[:, None]
    col = col * (o * 1.05 + (1 - o * 1.05) * k[:, None])
    z = T.N[:, 2]; col = col * (1 + haut * z[:, None] * np.where(z > 0, 1, .9)[:, None] * (1 + (l - .85) * np.sign(z)[:, None] * .6))
    q = bruit(T.P, 1 / max(T.texel * 40, .02), 5) * .6 + bruit(T.P, 1 / max(T.texel * 14, .007), 6) * .4
    return col * (1 + trait * q[:, None])

def carapace(T, m, sombre, moyen, clair, tache=None, f=1.0):
    """chitine peinte : dégradé dessus/dessous, marbrures, liseré clair aux bords des plaques"""
    n = len(T.P); z = T.N[:, 2] * .5 + .5; q = fbm(T.P, 6 * f, 4, 2); c = mel(np.broadcast_to(hexa(sombre), (n, 3)), hexa(moyen), doux(.15, .85, z + q * .35)); c = mel(c, hexa(clair), doux(.72, 1.05, z + q * .3) * .55)
    if tache: c = mel(c, hexa(tache), doux(.15, .4, fbm(T.P, 11 * f, 3, 9)) * .6)
    return np.where(m[:, None], c, 0).astype(f32)
def liste(m, v, reste): return np.where(m[:, None] if np.ndim(v) == 2 or np.shape(v) == (3,) else m, v, reste)

def png(chemin, a):
    a = np.ascontiguousarray(np.flipud(a)); h, w, c = a.shape; brut = np.empty((h, w * c + 1), np.uint8); brut[:, 0] = 0; brut[:, 1:] = a.reshape(h, -1)
    b = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(chemin, 'wb').write(b'\x89PNG\r\n\x1a\n' + b(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {1: 0, 3: 2, 4: 6}[c], 0, 0, 0)) + b(b'IDAT', zlib.compress(brut.tobytes(), 1)) + b(b'IEND', b''))

def image(T, x, sortie):
    """réduit à la taille finale, étale les bords, renvoie uint8"""
    x = np.clip(x, 0, 1)
    if sortie not in T.reduc:       # une fois par taille : moyenne des texels, puis pixel source de chaque pixel vide
        q = T.R // sortie; y_, x_ = np.divmod(T.i, T.R); j = (y_ // q) * sortie + x_ // q; n = np.bincount(j, minlength=sortie * sortie); src = np.where(n > 0, np.arange(sortie * sortie), -1).reshape(sortie, sortie)
        for _ in range(12):
            for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)): r = np.roll(src, d, ax); src = np.where(src < 0, r, src)
        T.reduc[sortie] = j, np.maximum(n, 1), src.ravel()
    j, n, src = T.reduc[sortie]; a = np.stack([np.bincount(j, x[:, c], minlength=sortie * sortie) / n for c in range(x.shape[1])], 1)
    a = np.where(src[:, None] >= 0, a[np.maximum(src, 0)], x.mean(0)); return (a.reshape(sortie, sortie, -1) * 255 + .5).astype(np.uint8)

def peindre(mod, nom, R=2048):
    d = os.path.join(CACHE, nom); T = Toile(nom, R); t0 = time.time(); S = mod.FICHE.get('texture', 1024)
    T.h = h = mod.relief(T); png(os.path.join(d, 'normal.png'), image(T, T.normales(h, mod.FICHE.get('relief', 1.0)), S))
    for i, te in enumerate(mod.TEINTES):
        c = mod.couleurs(T, te); col = np.clip(c['col'], 0, 1)
        if 'alpha' in c: col = np.concatenate([col, c['alpha'][:, None]], 1)
        png(os.path.join(d, f'base_{te}.png'), image(T, col, S))
        if c.get('emi') is not None: png(os.path.join(d, f'emi_{te}.png'), image(T, c['emi'], S // 2))
        if i == 0: png(os.path.join(d, 'orm.png'), image(T, np.stack([np.clip(T.ao, 0, 1), np.broadcast_to(c.get('rug', .8), T.ao.shape), np.broadcast_to(c.get('metal', 0.), T.ao.shape)], 1), S // 2))
    print(f'  peinture {time.time() - t0:.1f} s')

# ═════════════ Animation

def C(t, *k):
    """courbe par clés (temps, valeur[, allure]) ; allure de l'arrivée : s doux, a accélère, v vif puis amorti, l linéaire, d dépasse puis revient"""
    if t <= k[0][0]: return k[0][1]
    for a, b in zip(k, k[1:]):
        if t < b[0]:
            x = (t - a[0]) / (b[0] - a[0]); e = b[2] if len(b) > 2 else 's'
            x = x * x * (3 - 2 * x) if e == 's' else x * x * x if e == 'a' else 1 - (1 - x)**3 if e == 'v' else x if e == 'l' else 1 + 2.7 * (x - 1)**3 + 1.7 * (x - 1)**2
            return a[1] + (b[1] - a[1]) * x
    return k[-1][1]
def S(k, ph=0, n=1): return math.sin(2 * math.pi * (k * n + ph))
def V(x, y, z): return Vector((x, y, z))

class Pose:
    """rotations (degrés) et décalages exprimés dans les axes de la bête au repos : x = tangage (+ baisse l'avant), y = roulis, z = lacet (+ vers la gauche)"""
    def __init__(s, B): s.B, s.q, s.d, s.e, s.fixe = B, {}, {}, {}, {}
    def r(s, n, x=0, y=0, z=0):
        s.q[n] = s.q.get(n, Quaternion()) @ (Quaternion((0, 0, 1), math.radians(z)) @ Quaternion((1, 0, 0), math.radians(x)) @ Quaternion((0, 1, 0), math.radians(y))); return s
    def l(s, n, x=0, y=0, z=0): s.d[n] = s.d.get(n, Vector()) + Vector((x, y, z)); return s
    def s(s, n, x=1, y=1, z=1): e = s.e.get(n, (1, 1, 1)); s.e[n] = (e[0] * x, e[1] * y, e[2] * z); return s
    def base(s, clip, t):
        """pose d'un clip importé (charger_base) au temps t, sur les os présents"""
        dur, L = clip; x = min(max(t / dur, 0), 1) * (len(L) - 1); i = min(int(x), len(L) - 2); f = x - i
        for n in s.B.sq:
            if n not in L[0]: continue
            p = s.B.sq[n][2]; h = Vector(s.B.sq[n][0]); a, b = ((D[p].inverted() @ D[n]) if p in D else D[n] for D in (L[i], L[i + 1]))
            s.q[n] = a.to_quaternion().slerp(b.to_quaternion(), f); s.d[n] = (a @ h).lerp(b @ h, f) - h
        return s
    def loc(s, n):
        h = Vector(s.B.sq[n][0]); m = Matrix.Translation(h + s.d.get(n, Vector())) @ s.q.get(n, Quaternion()).to_matrix().to_4x4()
        if n in s.e: m = m @ Matrix.Diagonal((*s.e[n], 1))
        return m @ Matrix.Translation(-h)
    def M(s, n):
        if n is None: return Matrix.Identity(4)
        return s.M(s.B.sq[n][2]) @ s.loc(n)
    def ik(s, a, b, c, cible, pied=None, pole=None):
        """amène la tête de l'os c (ou la queue de b si c est None) sur `cible` ; `pied` = orientation absolue du pied par rapport au repos"""
        sq = s.B.sq; Mp = s.M(sq[a][2]); I = Mp.inverted(); T = I @ Vector(cible); ha = Vector(sq[a][0]) + s.d.get(a, Vector()); hb0, ha0 = Vector(sq[b][0]), Vector(sq[a][0]); hc = Vector(sq[c][0]) if c else Vector(sq[b][1])
        e1, e2 = hb0 - ha0, hc - hb0; L1, L2 = e1.length, e2.length; D = T - ha; dist = min(max(D.length, abs(L1 - L2) + 1e-4), (L1 + L2) * .9995); u = D.normalized(); u0 = (hc - ha0).normalized()
        k = (e1 - u0 * e1.dot(u0)) if pole is None else I.to_3x3() @ Vector(pole)
        if pole is None: k = u0.rotation_difference(u) @ k
        k = (k - u * k.dot(u)).normalized(); ca = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist); ca = min(1, max(-1, ca)); g = ha + u * L1 * ca + k * L1 * math.sqrt(1 - ca * ca); T2 = ha + u * dist
        n0 = e1.cross(e2); n0 = (n0 if n0.length > 1e-7 else e1.cross(e1.orthogonal())).normalized(); n1 = (g - ha).cross(T2 - g); n1 = (n1 if n1.length > 1e-7 else u.cross(k)).normalized()
        base = lambda x, n: Matrix((x.normalized(), n, x.normalized().cross(n))).transposed()
        Ra = base(g - ha, n1) @ base(e1, n0).transposed(); Rb = base(T2 - g, n1) @ base(e2, n0).transposed()
        s.q[a] = Ra.to_quaternion(); s.q[b] = (Ra.transposed() @ Rb).to_quaternion()
        if c and pied is not None: s.q[c] = ((Mp.to_3x3() @ Rb).to_quaternion().inverted() @ pied)
        return s

class Pattes:
    """pattes a-b-c posées au sol par cinématique inverse ; noms = {'P1.L': phase, …}"""
    def __init__(s, B, noms): s.B, s.n = B, noms; s.ch = {n: Vector(B.sq[s.os(n, 'c')][0]) for n in noms}
    def os(s, n, x): a, c = n.split('.'); return f'{a}{x}.{c}'
    def pose(s, p, n, d=(0, 0, 0), pied=None): return p.ik(s.os(n, 'a'), s.os(n, 'b'), s.os(n, 'c'), s.ch[n] + Vector(d), pied or Quaternion())
    def plante(s, p, sauf=(), **dec):
        for n in s.n:
            if n not in sauf: s.pose(p, n, dec.get(n.replace('.', ''), (0, 0, 0)))
    def allure(s, p, k, foulee, levee, appui=.6, cap=0.0, deroule=0):
        """cycle sur place : vitesse au sol = foulee / (appui × durée) ; cap = direction en degrés"""
        c, z = math.sin(math.radians(cap)), -math.cos(math.radians(cap))
        for n, ph in s.n.items():
            f = (k + ph) % 1
            if f < appui: a, h, r = .5 - f / appui, 0, 0
            else: q = (f - appui) / (1 - appui); a, h, r = -.5 + q * q * (3 - 2 * q), math.sin(math.pi * q)**.8 * levee, math.sin(2 * math.pi * q) * deroule
            s.pose(p, n, (c * foulee * a, z * foulee * a, h), Quaternion((1, 0, 0), math.radians(r)) if r else None)

def charger_base(fichier, k, noms):
    """importe un GLB animé : maillage soudé, poids, squelette et clips (matrices de déformation par os, à IPS images/s), à l'échelle k.
    noms = {os d'origine: nom voulu}. Renvoie dict(V, F, W, h, clips) ; vide la scène ensuite."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(RACINE, 'assets-src', fichier)); sc = bpy.context.scene
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mw = arm.matrix_world.copy(); E, EI = Matrix.Scale(k, 4), Matrix.Scale(1 / k, 4)
    V, F, W, Mt = [], [], {}, []; ob = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups]
    for o in ob:
        g = {v.index: v.name for v in o.vertex_groups}; d = len(V); V += [k * (o.matrix_world @ v.co) for v in o.data.vertices]; F += [[d + i for i in p.vertices] for p in o.data.polygons]; Mt += [o.data.materials[p.material_index].name for p in o.data.polygons]
        for v in o.data.vertices:
            for q in v.groups: W.setdefault(g[q.group], {})[d + v.index] = q.weight
    cle, un, renum = {}, [], []
    for v in V:
        c = tuple(round(x, 5) for x in v)
        if c not in cle: cle[c] = len(un); un.append(tuple(v))
        renum.append(cle[c])
    F2 = [[renum[i] for i in f] for f in F]; ok = [len(set(f)) == len(f) for f in F2]
    W2 = {n: np.zeros(len(un)) for n in W}
    for n, w in W.items():
        for i, x in w.items(): W2[n][renum[i]] = x
    ad = arm.animation_data_create()
    for t_ in list(ad.nla_tracks): ad.nla_tracks.remove(t_)
    ad.action = None; depart = {pb.name: pb.matrix_basis.copy() for pb in arm.pose.bones}
    rest = {n: mw @ arm.data.bones[o].matrix_local for o, n in noms.items()}; ri = {n: m.inverted() for n, m in rest.items()}; clips = {}
    for a in list(bpy.data.actions):
        nom = a.name.split('|')[-1]
        if nom in clips: continue
        for pb in arm.pose.bones: pb.matrix_basis = depart[pb.name]      # les os sans clé gardent la pose d'origine
        ad.action = a
        if a.slots: ad.action_slot = a.slots[0]
        dur = a.frame_range[1] / sc.render.fps; n_ = round(dur * IPS) + 1; L = []
        for i in range(n_):
            x = i / (n_ - 1) * a.frame_range[1]; sc.frame_set(int(x), subframe=x - int(x))
            L.append({n: E @ (mw @ arm.pose.bones[o].matrix @ ri[n]) @ EI for o, n in noms.items()})
        clips[nom] = (dur, L)
    r = dict(V=np.array(un), F=[f for f, q in zip(F2, ok) if q], mat=[m for m, q in zip(Mt, ok) if q], W=W2, h={n: np.array(k * m.translation) for n, m in rest.items()}, clips=clips)
    vider(); return r

def armature(B):
    a = bpy.data.armatures.new('squelette'); o = bpy.data.objects.new('squelette', a); bpy.context.scene.collection.objects.link(o); actif(o)
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in B.sq.items(): e = a.edit_bones.new(n); e.head, e.tail = Vector(h), Vector(t); e.parent = a.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in o.pose.bones: pb.rotation_mode = 'QUATERNION'
    return o

def animer(B, arm):
    ad = arm.animation_data_create(); R = {n: arm.data.bones[n].matrix_local.copy() for n in B.sq}; RI = {n: m.inverted() for n, m in R.items()}
    for nom, (dur, fn) in B.clips.items():
        nf = max(2, round(dur * IPS) + 1); K = {n: np.zeros((nf, 10)) for n in B.sq}
        for f in range(nf):
            p = Pose(B); t = f / (nf - 1) * dur; fn(p, t, t / dur)
            for n in B.sq:
                l, q, e = (RI[n] @ p.loc(n) @ R[n]).decompose()
                if f and np.dot(K[n][f - 1, 3:7], q) < 0: q = -q
                K[n][f] = (*l, *q, *e)
        act = bpy.data.actions.new(nom); act.use_fake_user = True; ad.action = act; sl = act.slots.new(id_type='OBJECT', name='squelette'); ad.action_slot = sl; x = np.arange(nf, dtype=f32)
        for n in B.sq:
            for ch, i0, nb in (('location', 0, 3), ('rotation_quaternion', 3, 4), ('scale', 7, 3)):
                for i in range(nb):
                    y = K[n][:, i0 + i]
                    if ch == 'scale' and np.ptp(y) < 1e-6 and abs(y[0] - 1) < 1e-6: continue
                    fc = act.fcurve_ensure_for_datablock(arm, f'pose.bones["{n}"].{ch}', index=i); fc.keyframe_points.add(nf); fc.keyframe_points.foreach_set('co', np.stack([x, y.astype(f32)], 1).ravel()); fc.keyframe_points.foreach_set('interpolation', [1] * nf); fc.update()
    for t_ in ad.nla_tracks: ad.nla_tracks.remove(t_)

def exporter(B, fin, arm, mod):
    d = os.path.join(CACHE, B.nom); fin.parent = arm; m = fin.modifiers.new('s', 'ARMATURE'); m.object = arm
    sc = bpy.context.scene; sc.render.fps = IPS
    bpy.ops.object.select_all(action='DESELECT'); fin.select_set(True); arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(d, 'geo.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_materials='EXPORT', export_rest_position_armature=True, export_morph=False, export_tangents=False, export_def_bones=False)
    F = mod.FICHE; h = max(v[2] for p in B.parts for v in p['V'])
    json.dump(dict(nom=B.nom, teintes=mod.TEINTES if isinstance(mod.TEINTES, list) else list(mod.TEINTES), clips={**{k: k for k in B.clips}, **{k: v for k, v in F.get('alias', {}).items()}},
        height=round(F.get('height', h), 2), attach=B.attache, allures=F.get('allures', {}), emissif=F.get('emissif', 1.0), voile=F.get('voile'), dossier=F.get('dossier', 'monstres'), double=F.get('double', False)), open(os.path.join(d, 'fiche.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)

def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True); w = bpy.data.worlds.new('m'); bpy.context.scene.world = w

if __name__ == '__main__':
    sys.modules['betes'] = sys.modules['__main__']
    args = sys.argv[sys.argv.index('--') + 1:]; opt = {a for a in args if a.startswith('--')}
    for nom in [a for a in args if not a.startswith('--')]:
        t0 = time.time(); print(f'== {nom}'); os.makedirs(os.path.join(CACHE, nom), exist_ok=True); mod = importlib.import_module('betes_' + nom)
        if '--peinture' not in opt:
            vider(); B = Bete(nom); mod.construire(B); print(f'  modèle {time.time() - t0:.1f} s'); fin = preparer(B, sol=mod.FICHE.get('sol', True), dist_ao=mod.FICHE.get('ao'), angle=mod.FICHE.get('angle', 50)); arm = armature(B); mod.clips(B); animer(B, arm); print(f'  animé {time.time() - t0:.1f} s'); exporter(B, fin, arm, mod); print(f'  exporté {time.time() - t0:.1f} s')
        if '--anims' not in opt: peindre(mod, nom, 1024 if '--brouillon' in opt else 2048)
        print(f'== {nom} : {time.time() - t0:.1f} s')
