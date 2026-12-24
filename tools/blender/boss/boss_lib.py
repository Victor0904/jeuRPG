# Boîte à outils des boss. La sculpture, le dépliage, la cuisson et les matières viennent du module monstres (humanoides_*.py) ;
# ici : formes en plus, report d'un modèle source, instances (poils, feuilles), squelettes propres, animations, écriture GLB à l'échelle du boss.
# On sculpte à taille humaine (environ 1,8 m) ; E agrandit tout à l'écriture.
import os, sys
os.environ['HUMANOIDES_CACHE'] = os.path.join(os.environ.get('TEMP', '/tmp'), 'jeurpg-boss')
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ICI, '..', 'monstres')); sys.dont_write_bytecode = True
from humanoides_lib import *
from humanoides_equip import *
from humanoides_peinture import *
import humanoides_lib as H
PEA, PE2, PIE, ORR, GEM, GLA, ECO, VAS, YEU, DEN, GRI, CIR, NOI = range(30, 43)     # peau, peau 2, pierre, or, gemme, glace, écorce, vase, œil, dents, griffes, cire, noir

# ───────────── Formes
def prisme(a, b, r, n=6, pointe=.35, m=0, tour=0., plat=1.):
    """cristal : prisme à n pans d'axe a-b, dont la fin (part pointe) s'effile ; plat écrase la section"""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; h = np.array([0, 1., 0]) if abs(u[1]) < .9 else np.array([1., 0, 0]); v = np.cross(u, h); v /= np.linalg.norm(v); w = np.cross(u, v)
    A = [(math.cos(2 * math.pi * i / n + tour), math.sin(2 * math.pi * i / n + tour)) for i in range(n)]; pe = r / (L * pointe) if pointe else 0; g = 1 / math.sqrt(1 + pe * pe)
    def f(x, y, z):
        x, y, z = x - a[0], y - a[1], z - a[2]; t = x * u[0] + y * u[1] + z * u[2]; p = x * v[0] + y * v[1] + z * v[2]; q = (x * w[0] + y * w[1] + z * w[2]) / plat; d = p * A[0][0] + q * A[0][1]
        for c, s in A[1:]: d = np.maximum(d, p * c + q * s)
        e = d - r; e = np.maximum(e, (d - (L - t) * pe) * g) if pointe else np.maximum(e, t - L); return np.maximum(e, -t)
    R = r * 1.2; return Forme(f, np.minimum(a, b) - R, np.maximum(a, b) + R, m)
def voile(x0, x1, y0, y1, zf, ep=.005, ourlet=.05, graine=0, m=TIS, r=.003):
    """drap vertical : z = zf(x, t), demi-largeur x0 en haut à x1 en bas, ourlet déchiré ; t = 0 en haut, 1 en bas"""
    rg = np.random.default_rng(graine); ph = rg.random(4) * 6.28
    def f(x, y, z):
        x, y, z = np.broadcast_arrays(x, y, z); t = ((y0 - y) / (y0 - y1)).clip(0, 1.15); w = mel(x0, x1, t); d = np.abs(z - zf(x, t)) * .75 - ep
        bas = y1 + ourlet * (np.sin(9 * x / x1 + ph[0]) * .45 + np.sin(23 * x / x1 + ph[1]) * .3 + np.abs(np.sin(7 * x / x1 + ph[2])) ** 8 * 1.5); cote = (np.abs(x) - w - ourlet * .25 * np.sin(14 * t + ph[3] * np.sign(x))) * .9
        return np.maximum(np.maximum(d, y - y0), np.maximum((bas - y) * .6, cote)) - r
    X, Tt = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1.1, 14)); zz = zf(X * max(x0, x1), Tt); w = max(x0, x1) + ourlet * .5
    return Forme(f, [-w, y1 - ourlet * 2, zz.min() - ep * 2 - .01], [w, y0 + .01, zz.max() + ep * 2 + .01], m)
def spirale(c, R0, R1, tours, r0, r1, M_=None, m=0, n=26, haut=0.):
    """volute (corne de bélier, coquille, crosse) dans le plan local XY"""
    M_ = np.eye(3) if M_ is None else np.asarray(M_); P = []
    for i in range(n): t = i / (n - 1); a = t * tours * 2 * math.pi; R = mel(R0, R1, t); P.append([*(np.asarray(c, float) + M_ @ [R * math.cos(a), R * math.sin(a), haut * t]), mel(r0, r1, t)])
    return tube(P, m=m, lisse=1)
def fronce(freq, amp, graine=0, et=(1, 1, 1), oct=3, crete=False): return ('d', lambda P: bruit(P, freq, oct, graine, et, crete) * amp)
def sm(a, k=.0): return ('+', a, k)
def cp(*fs, k=0., m=None): return [('-', f, k, m) if m is not None else ('-', f, k) for f in fs]
def L2(a, b, t): return np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float)) * t

def plate(a, ep, plans, larg=.013, m=MET, ml=LAI, saillie=.0035, k=.0):
    """plaque d'armure coupée par des plans (n, p), avec son liseré rapporté le long des coupes"""
    pl = [(np.asarray(n, float) / np.linalg.norm(n), np.asarray(p, float)) for n, p in plans]
    def f(x, y, z): c = np.max([np.broadcast_to(n[0] * (x - p[0]) + n[1] * (y - p[1]) + n[2] * (z - p[2]), np.broadcast(x, y, z).shape) for n, p in pl], 0); q = np.abs(c + larg / 2) - larg / 2; d = np.abs(a.f(x, y, z)) - ep - saillie; return np.maximum(d, q)
    return [('+', coque(a, ep, plans, 0, .01, m), k), ('+', Forme(f, a.lo - ep - .006, a.hi + ep + .006, ml), .0015)]
def gonfle(a, d): return Forme(lambda x, y, z: a.f(x, y, z) - d, a.lo - d, a.hi + d, a.m)
def boite_de(a, lo, hi): return Forme(a.f, np.maximum(a.lo, lo), np.minimum(a.hi, hi), a.m)
def sangle(peau, n, p, larg, ep=.008, m=CUI, off=.004, lo=(-9, -9, -9), hi=(9, 9, 9)):
    """bande plaquée sur un corps : tranche de la peau entre deux plans parallèles, dans une boîte"""
    n = np.asarray(n, float) / np.linalg.norm(n); p = np.asarray(p, float); lo, hi = np.asarray(lo, float), np.asarray(hi, float); c, h = (lo + hi) / 2, (hi - lo) / 2
    def f(x, y, z): return np.maximum(np.maximum(np.abs(peau.f(x, y, z) - off) - ep, np.abs(n[0] * (x - p[0]) + n[1] * (y - p[1]) + n[2] * (z - p[2])) - larg / 2), np.maximum(np.maximum(np.abs(x - c[0]) - h[0], np.abs(y - c[1]) - h[1]), np.abs(z - c[2]) - h[2]))
    return Forme(f, np.maximum(peau.lo - .03, lo), np.minimum(peau.hi + .03, hi), m)
def empoigne(q, ops, R=None, e=1., avance=0.):
    """pose des opérations d'arme (lame selon +Y) à la paume q ; R par défaut : lame vers l'avant dans la pose en T"""
    R = RA if R is None else np.asarray(R); q = np.asarray(q, float); return [(o[0], bouge(o[1], R, (0, 0, 0), q + R @ [0, avance, 0], e), *o[2:]) for o in ops]
def poids_epaule(sq, s, force=.8, d0=.0, d1=.13):
    """épaulière : tenue par la clavicule près du cou, suit le bras au bord"""
    u = sq['upperarm_' + s][0]
    def f(P): t = pas(np.abs(P[:, 0]), abs(u) + d0, abs(u) + d1) * force; W = np.zeros((len(P), 65)); W[:, IOS['clavicle_' + s]] = 1 - t; W[:, IOS['upperarm_' + s]] = t; return W
    return f

def bloc(a, b, h, l, m=PIE, ch=.012, haut=(0, 1, 0), r=.004):
    """bloc taillé d'axe a-b : demi-hauteur h (vers haut), demi-largeur l"""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; w = np.cross(u, haut); w /= np.linalg.norm(w); return M(boite((a + b) / 2, (L / 2, h, l), np.stack([u, np.cross(w, u), w], 1), r, ch=ch), m)
def taille(pts, ep, c, R=None, m=PIE, ch=.014):
    """bloc à contour polygonal (plan local XY), d'épaisseur ±ep, aux arêtes chanfreinées"""
    a = plaque(pts, ep, c, R, m); c = np.asarray(c, float); q = np.asarray(pts, float)
    def f(x, y, z): X, Y, Z = np.broadcast_arrays(*((x - c[0], y - c[1], z - c[2]) if R is None else [R[0, i] * (x - c[0]) + R[1, i] * (y - c[1]) + R[2, i] * (z - c[2]) for i in range(3)])); return np.maximum(a.f(x, y, z), (poly2(q, X, Y) + np.abs(Z) - ep + ch) * .7071)
    return Forme(f, a.lo, a.hi, m)
def eclats(c, h, n, graine, r=.035, R=None, m=None):
    """arêtes ébréchées d'un bloc de centre c et de demi-côtés h"""
    rg = np.random.default_rng(graine); R = np.eye(3) if R is None else R; o = []
    for _ in range(n): q = np.sign(rg.random(3) - .5) * h; j = rg.integers(3); q[j] *= rg.random() * 2 - 1; e = r * (.5 + rg.random(3)); o += cp(boite(np.asarray(c) + R @ q, e, rot('x', rg.random() * 90) @ rot('y', rg.random() * 90) @ rot('z', rg.random() * 90), .002), k=.002, m=m)
    return o
def soleil(c, R0, R1, n, r, Rm=None, m=ORR, court=.72):
    """couronne de rayons : n pointes longues et courtes en alternance autour de l'axe local Z"""
    Rm = np.eye(3) if Rm is None else Rm; c = np.asarray(c, float); d = lambda a: Rm @ np.array([math.sin(a), math.cos(a), 0]); return groupe([tube([[*(c + d(a) * R0), r], [*(c + d(a) * (R0 + (R1 - R0) * (1 if i % 2 == 0 else court))), r * .10]], plat=(Rm @ [0, 0, 1.], .55), lisse=1) for i, a in enumerate(np.arange(n) * 2 * math.pi / n)], 0, m)

# ───────────── Corps source reproportionné
UE = 'corps/Base Characters/Godot - UE/'
def corps(f, sq2=None, M_=None, seul=None):
    """(maillage reproportionné, squelette) ; sq2 = fonction qui modifie le squelette source"""
    m, sq = charge(f, seul); s2 = sq.copie()
    if sq2: sq2(s2)
    return repose(m, sq, s2, M_), s2
PAIRES = ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')
def os_longs(sol=None, doigts=1., **k):
    """allongements par os (les deux côtés à la fois) ; sol = hauteur des orteils après coup ; doigts = longueur des doigts"""
    def f(q):
        for n, e in k.items(): (q.etire2 if n in PAIRES else q.etire)(n, e)
        for d in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            for i in (1, 2, 3): q.etire2(f'{d}_0{i}', doigts)
        if sol is not None: q.p[1:] += [0, sol - q['ball_l'][1], 0]
    return f
def carrure(**k): return {n + c: v for n, v in k.items() for c in (('_l', '_r') if n in PAIRES else ('',))}
def reporte(T, piece, m, couleur, normale=None, force=1.):
    """couleur et relief du modèle source, lus par ses propres UV, sur les texels d'une pièce non resculptée. Renvoie (texels, couleur)."""
    i = T.noms.index(piece); k = np.flatnonzero(T.piece == i); f = m.F[T.ti[k] - T.f0[i]]; b = T.B[k]; uv = np.einsum('ij,ijk->ik', b, m.UV[f]); c = lit_tex(lit_image(couleur), uv)
    if normale:
        n = lit_tex(lit_image(normale), uv) * 2 - 1; e1, e2 = m.P[f[:, 1]] - m.P[f[:, 0]], m.P[f[:, 2]] - m.P[f[:, 0]]; d1, d2 = m.UV[f[:, 1]] - m.UV[f[:, 0]], m.UV[f[:, 2]] - m.UV[f[:, 0]]; de = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; de = np.where(np.abs(de) < 1e-12, 1e-12, de)[:, None]
        N = T.Nb[k]; t, v = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / de, (e2 * d1[:, :1] - e1 * d2[:, :1]) / de; pr = lambda a: (lambda x: x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-12))(a - (a * N).sum(1, keepdims=True) * N)
        r = N * n[:, 2:].clip(.2) + (pr(t) * n[:, :1] - pr(v) * n[:, 1:2]) * force; T.N[k] = r / np.linalg.norm(r, axis=1, keepdims=True)
    return k, c

HOMME, FEMME = ('corps/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf', ['Sphere.005_Retopology.004']), ('corps/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf', ['Superhero_Female'])
def main_(sq, c='r', e=1.3, m=PEA, griffe=0., mg=GRI, plaques=None):
    """main sculptée sur les os des doigts ; griffe = longueur (m) ; plaques = matière des lames de gantelet"""
    H_ = sq['hand_' + c]; x = 1 if c == 'l' else -1; o = [('+', M(ell(L2(H_, sq['middle_01_' + c], .50) + [0, .002, .002], (.056, .023 * e, .046 * e)), m)), ('+', M(ell(H_ + [x * .012, 0, 0], (.034, .026 * e, .030 * e)), m), .016)]
    for d in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        q = [sq[f'{d}_0{k}_{c}'] for k in (1, 2, 3)] + [sq[f'{d}_04_leaf_{c}']]; r = .0125 * e * (1.18 if d == 'thumb' else .86 if d == 'pinky' else 1); o.append(('+', M(tube([L2(H_, q[0], .55), *q], [r * 1.05, r * 1.08, r, r * .94, r * .72], lisse=2), m), .010))
        for k in (0, 1, 2): o.append(('+', M(ell(q[k] + [0, r * .25, 0], (r * 1.12,) * 3), m), .006))
        if plaques is not None:
            for k in (0, 1): a, b = q[k], q[k + 1]; o.append(('+', M(ell(L2(a, b, .5) + [0, r * .55, 0], (np.linalg.norm(b - a) * .52, r * .85, r * 1.15)), plaques), .001))
        if griffe: u = q[3] - q[2]; u = u / np.linalg.norm(u); o.append(('+', M(tube([q[3] - u * .010, q[3] + u * griffe * .45 + [0, griffe * .05, 0], q[3] + u * griffe + [0, -griffe * .30, 0]], [r * .80, r * .62, .0012]), mg), .002))
    if plaques is not None: o.append(('+', M(coque(ell(L2(H_, sq['middle_01_' + c], .46) + [0, .004, .002], (.062, .025 * e, .050 * e)), .004, [((0, -1, 0), H_ + [0, .004, 0])], .003, .010), plaques), .001))
    return o
def poids_main(sq, c): return poids_segments(segs_os(sq, [x + '_' + c for x in DOIGTS + ['hand']]), 8, {'hand_' + c: 1.8})

# ───────────── Instances : des copies d'une pièce modèle, qui partagent ses UV (poils, feuilles, écailles…)
def meche(L=.12, l=.022, courbe=.03, seg=4, ep=.45, pli=.0):
    """mèche effilée : base à l'origine, pointe vers +Y, dos vers +Z ; section en losange aplati"""
    P, F = [], []
    for i in range(seg):
        t = i / seg; w = l * (1 - t) ** .75 * (1 + .35 * math.sin(math.pi * min(1, t * 1.6))); z = -courbe * t * t; y = L * t; P += [(-w, y, z), (pli * w, y, z + w * ep), (w, y, z), (0, y, z - w * ep * .5)]
    P.append((0, L, -courbe)); n = len(P) - 1
    for i in range(seg):
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            if i < seg - 1: F += [(a, a + 4, b), (b, a + 4, b + 4)]
            else: F.append((a, n, b))
    return np.array(P, float), np.array(F)[:, ::-1]
def feuille(L=.10, l=.045, pli=.012, courbe=.02):
    """feuille à deux faces : nervure creuse, pointe vers +Y"""
    P = np.array([(0, 0, 0), (-l * .8, L * .35, pli), (0, L * .35, 0), (l * .8, L * .35, pli), (-l * .55, L * .7, pli - courbe * .5), (0, L * .7, -courbe * .5), (l * .55, L * .7, pli - courbe * .5), (0, L, -courbe)], float)
    F = np.array([(0, 2, 1), (0, 3, 2), (1, 2, 5), (1, 5, 4), (2, 3, 6), (2, 6, 5), (4, 5, 7), (5, 6, 7)]); return np.r_[P, P - [0, 0, .0015]], np.r_[F, F[:, ::-1] + 8]
def modele(nom, formes, dens=1., ou=(0, -3, 0)):
    """pièce de gabarits, rangés hors du corps ; ils ne servent que de texture et sont retirés après cuisson"""
    P, F, n = [], [], 0; dec = []
    for i, (p, f) in enumerate(formes): o = np.asarray(ou, float) + [(i % 6) * .4, -.4 * (i // 6), 0]; P.append(p + o); F.append(f + n); n += len(p); dec.append(o)
    P, F = np.concatenate(P), np.concatenate(F); q = Piece(nom, maillage=Maillage(P, F, np.eye(65)[np.zeros(len(P), int)]), dens=dens, ferme=False); q.gab = [len(p) for p, _ in formes], [len(f) for _, f in formes], dec; return q
def pose_instances(T, nom, liste):
    """liste de (gabarit, matrice 3×3 (échelle comprise), position, poids 65)"""
    i = T.noms.index(nom); nv, nf, dec = T.gab[nom]; f0 = T.f0[i]; v0 = T.vF[f0:f0 + sum(nf)].min(); cv, cf = np.r_[0, np.cumsum(nv)], np.r_[0, np.cumsum(nf)]; P, F, W, NL, U = [], [], [], [], []; n = len(T.vP)
    for g, M_, p, w in liste:
        V = T.vP[v0 + cv[g]:v0 + cv[g + 1]] - dec[g]; s = slice(f0 + cf[g], f0 + cf[g + 1]); f = T.vF[s] - v0 - cv[g]; nl = T.vNL[s] @ np.linalg.inv(M_); nl /= np.linalg.norm(nl, axis=-1, keepdims=True) + 1e-12
        P.append(V @ np.asarray(M_).T + p); F.append(f + n); n += len(V); W.append(np.tile(w, (len(V), 1)) if np.ndim(w) == 1 else w); NL.append(nl); U.append(T.vU[s])
    if P: T.vP, T.vF, T.vW, T.vNL, T.vU = (np.concatenate([a, *b]) for a, b in ((T.vP, P), (T.vF, F), (T.vW, W), (T.vNL, NL), (T.vU, U)))
def retire(T, noms):
    """enlève les gabarits du maillage final"""
    k = np.ones(len(T.vF), bool)
    for n in noms: i = T.noms.index(n); k[T.f0[i]:T.f0[i] + sum(T.gab[n][1])] = False
    T.vF, T.vNL, T.vU = T.vF[k], T.vNL[k], T.vU[k]
def seme(P, F, n, graine=0, garde=None, dist=0.):
    """points répartis sur un maillage : (positions, normales, faces) ; garde(P, N) -> probabilité ; dist = écart minimal"""
    rg = np.random.default_rng(graine); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; N = np.cross(b - a, c - a); ar = np.linalg.norm(N, axis=1); N = N / (ar[:, None] + 1e-15); f = rg.choice(len(F), n * 14, p=ar / ar.sum()); r = rg.random((len(f), 2)); s = r.sum(1) > 1; r[s] = 1 - r[s]
    q = a[f] + (b - a)[f] * r[:, :1] + (c - a)[f] * r[:, 1:]; k = np.ones(len(q), bool) if garde is None else rg.random(len(q)) < garde(q, N[f]); q, f = q[k], f[k]
    if dist:
        from mathutils.kdtree import KDTree
        ok = []; cases = {}
        for i, p in enumerate(q):
            c = tuple((p // dist).astype(int)); 
            if all(np.linalg.norm(q[j] - p) >= dist for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) for j in cases.get((c[0] + x, c[1] + y, c[2] + z), ())): cases.setdefault(c, []).append(i); ok.append(i)
            if len(ok) >= n: break
        q, f = q[ok], f[ok]
    return q[:n], N[f[:n]], f[:n]
def oriente(dir_, nor, e=1., l=None):
    """matrice : +Y local -> dir_, +Z local -> nor (au mieux) ; e = longueur, l = largeur"""
    y = np.asarray(dir_, float); y = y / (np.linalg.norm(y) + 1e-12); z = np.asarray(nor, float); z = z - (z @ y) * y; z /= np.linalg.norm(z) + 1e-12; l = e if l is None else l; return np.stack([np.cross(y, z) * l, y * e, z * l], 1)
def pelage(T, nom, P, F, W, n, dirf, garde=None, graine=0, dist=.02, leve=.35, taille=(.8, 1.25), choix=None, larg=1., enfonce=.004):
    """couvre un maillage de mèches : dirf(P) = sens du poil, leve = redressement (0 couché, 1 droit) ; choix(P) = gabarits possibles"""
    q, N, f = seme(P, F, n, graine, garde, dist); D = dirf(q); rg = np.random.default_rng(graine + 1); G = len(T.gab[nom][0]); l = []
    for i in range(len(q)):
        d = D[i] - (D[i] @ N[i]) * N[i]; d = d / (np.linalg.norm(d) + 1e-9); d = d * (1 - leve) + N[i] * leve + rg.normal(size=3) * .10; e = mel(*taille, rg.random()); c = choix(q[i]) if choix else range(G); l.append((int(rg.choice(list(c))), oriente(d, N[i], e, e * larg), q[i] - N[i] * enfonce, W[F[f[i]]].mean(0)))
    pose_instances(T, nom, l); return len(l)

# ───────────── Poids en plus
def poids_champ(*c):
    """poids par mélange de (fonction P -> poids 65, fonction P -> force)"""
    def f(P): g = np.stack([np.broadcast_to(a(P), len(P)) for _, a in c]); W = sum(w(P) * x[:, None] for (w, _), x in zip(c, g)); return W / (W.sum(1, keepdims=True) + 1e-12)
    return f
def poids_cape(sq, y0, jambes=.5, ec=.12):
    """cape : épaules en haut, bassin au milieu, cuisses et mollets en bas"""
    ys, yp, yk = sq['spine_03'][1], sq['pelvis'][1], sq['calf_l'][1]
    def f(P):
        W = np.zeros((len(P), 65)); y = P[:, 1]; a = pas(y, ys - .04, y0); b = pas(y, yp, ys - .04) * (1 - a); c = (1 - a - b) * pas(y, yp, yk + .15) * jambes; g = pas(P[:, 0], -ec, ec); W[:, IOS['spine_03']] = a + b * .5; W[:, IOS['spine_01']] = b * .5; W[:, IOS['thigh_l']] = c * g; W[:, IOS['thigh_r']] = c * (1 - g); W[:, IOS['pelvis']] = 1 - W.sum(1); return W
    return f

# ───────────── Peinture en plus
def hx(*c): return [C(x) for x in c]
def teinte(s, k, c, t, mode='mul'):
    t = np.broadcast_to(np.asarray(t, f32), len(k))[:, None]; a = s.c[k]; s.c[k] = mel(a, a * C(c) * 2 if mode == 'mul' else C(c), t)
def dos_sombre(s, k, bas, haut, c, force=.6):
    """dégradé vertical peint : ourlets sales, bouts sombres"""
    t = pas(s.T.P[k][:, 1], haut, bas) * force; s.c[k] = mel(s.c[k], C(c), t[:, None])
def oriente_ops(ops, R, c, d=(0, 0, 0)): return [(o[0], bouge(o[1], R, c, d), *o[2:]) for o in ops]
def bas_sale(s, y0, y1, c='#2a211b', force=.55, k=None):
    """boue et ombre qui montent des pieds"""
    k = np.arange(len(s.T.P)) if k is None else k; P = s.T.P[k]; t = pas(P[:, 1] + bruit(P, 9, 3, 77) * .06, y1, y0) * force; s.c[k] = mel(s.c[k], C(c), t[:, None]); s.r[k] = mel(s.r[k], .95, t); s.m[k] *= 1 - t
def fissures(s, k, freq, coeur, halo, seuil=.9, graine=0, force=1., prof=.004, masque=None, creux='#120806'):
    """réseau de fentes lumineuses (lave, soleil, sève)"""
    P = s.T.P[k]; n = bruit(P, freq * .4, 2, 91 + graine)[..., None] * .06 / max(freq * .1, .3); f = bruit(P + n, freq, 3, 90 + graine, crete=True); g = 1 if masque is None else masque; t = pas(f, seuil, seuil + .07) * g; h = pas(f, seuil - .16, seuil + .03) * g
    s.c[k] = mel(s.c[k], C(creux), (h * .75)[:, None]); s.c[k] = mel(s.c[k], C(coeur), t[:, None]); s.h[k] -= t * prof; s.m[k] *= 1 - t; e = C(halo) * (h ** 2 * .35)[:, None] + C(coeur) * t[:, None]; s.e[k] = np.maximum(s.e[k], e * force); return t
def dessin(s, k, d, c, rug=None, metal=None, bord=.0015, rel=0., us=0., graine=0):
    """motif peint : d = distance signée (m) évaluée aux texels k ; us = usure 0..1"""
    t = pas(d, bord, -bord)
    if us: t = t * (1 - pas(bruit(s.T.P[k], 26, 4, 120 + graine) + s.T.arete[k] * .5, .5 - us * .55, .75 - us * .55))
    s.c[k] = mel(s.c[k], np.broadcast_to(np.asarray(c, f32) if not isinstance(c, str) else C(c), (len(k), 3)), t[:, None]); s.h[k] += rel * t
    if rug is not None: s.r[k] = mel(s.r[k], rug, t)
    if metal is not None: s.m[k] = mel(s.m[k], metal, t)
    return t
def glyphes(X, Y, c, graine=0, vide=.12):
    """distance signée (m) à des signes gravés, un par case de côté c : soleil, croix ansée, œil, eau, gradins, pointe, crosse, scarabée"""
    i, j = np.floor(X / c).astype(int), np.floor(Y / c).astype(int); x, y = X / c - i - .5, Y / c - j - .5; h = (np.sin(i * 127.1 + j * 311.7 + graine * 74.7) * 43758.5453) % 1; t = (h * 8).astype(int); e = .045; A = np.abs(x); sg = lambda a, b, r=e: seg2(x, y, a, b, r); ro = lambda a, r, ep=e: rond2(x, y, a, r, ep); mi = lambda *a: np.min(a, 0)
    D = [mi(ro((0, 0), .27), ro((0, 0), .07, None)), mi(ro((0, .19), .13), sg((0, .06), (0, -.34)), sg((-.2, .0), (.2, .0))), mi(np.abs(np.maximum(np.hypot(x, y - .22), np.hypot(x, y + .22)) - .38) - e, ro((0, 0), .08, None), sg((.05, -.15), (.12, -.34))), mi(*[np.abs(y - q - .07 * np.where((x * 8).astype(int) % 2 == 0, 1, -1) * (1 - 2 * np.abs((x * 4) % 1 - .5))) - e * .8 for q in (-.2, 0, .2)] + [A * 0 + 9]), mi(sg((-.28, -.25), (.28, -.25)), sg((-.18, -.05), (.18, -.05)), sg((-.08, .15), (.08, .15)), sg((0, .15), (0, .32))), np.maximum(-y - .28, (A * .87 + y * .5) - .16), mi(sg((-.05, -.34), (-.05, .15)), np.where(y > .12, ro((.07, .15), .12), 9)), mi(np.hypot(x * 1.5, y) - .20, ro((0, .28), .07, None), sg((-.28, .15), (.28, -.2), .03), sg((.28, .15), (-.28, -.2), .03))]
    d = np.choose(np.clip(t, 0, 7), D); return np.where(np.maximum(A, np.abs(y)) > .47, .2, np.where((h * 97) % 1 < vide, .3, d)) * c
def runes(X, Y, c, graine=0, vide=.1):
    """distance signée (m) à des runes : un fût et deux ou trois traits obliques par case de côté c"""
    i, j = np.floor(X / c).astype(int), np.floor(Y / (c * 1.35)).astype(int); x, y = X / c - i - .5, (Y / (c * 1.35) - j - .5) * 1.35; h = (np.sin(i * 127.1 + j * 311.7 + graine * 74.7) * 43758.5453) % 1; e = .055; g = lambda a, b: seg2(x, y, a, b, e); d = g((-.18, -.5), (-.18, .5)); L = [g((-.18, .5), (.22, .2)), g((-.18, .1), (.22, -.2)), g((.22, .2), (-.18, .0)), g((.22, -.2), (.22, .5)), g((-.18, -.1), (.22, .25)), g((-.18, -.5), (.22, -.2)), g((.22, -.5), (-.18, .0))]
    for q, l in enumerate(L): d = np.where((h * 2 ** (q + 1)) % 1 < .42, np.minimum(d, l), d)
    return np.where((h * 97) % 1 < vide, .3, d) * c
def seg2(X, Y, a, b, r): u = np.subtract(b, a); t = (((X - a[0]) * u[0] + (Y - a[1]) * u[1]) / (u @ u)).clip(0, 1); return np.hypot(X - a[0] - u[0] * t, Y - a[1] - u[1] * t) - r
def rond2(X, Y, c, r, ep=None): d = np.hypot(X - c[0], Y - c[1]) - r; return d if ep is None else np.abs(d) - ep
def or_(s, k, base='#b98a35', clair='#ffe7a0', sombre='#4a2c0c', graine=0, usure=.12, rug=.34): metal(s, k, base, clair, sombre, '#5a3a18', usure, .9, rug, graine, .7)
def glace(s, k, base='#8fb9cf', clair='#f2fbff', sombre='#2c5876', coeur='#7fd0f0', graine=0, lueur=.16, givre=.6):
    """glace peinte : cœur profond, éclats, dépôt de givre sur le dessus"""
    T = s.T; P = T.P[k]; n = bruit(P, 6, 3, 131 + graine); d, b, v = cellules(P, 15, 132 + graine); a, g, ao = T.arete[k], T.galbe[k], T.ao[k]; n2 = bruit(P, 34, 3, 133 + graine)
    c = mel(C(sombre), C(base), pas(n * .7 + v * .5 + g * .6 + T.N[k, 1] * .3, -.25, .65)[:, None]); fe = pas(bruit(P, 7, 3, 134 + graine, crete=True), .80, .97) * pas(n, -.25, .25); c = mel(c, C(clair), (pas(b, .05, .0) * .08 + fe * .55)[:, None]); c = mel(c, C(clair), pas(a + n2 * .1, .10, .42)[:, None] * .9); s.pose(k, c, .22 + .12 * n, 0, v * .0012 - fe * .0008)
    s.lueur(k, coeur, lueur * pas(n + v * .4 - a, -.1, .8)); t = pas(T.N[k, 1] * .9 + n2 * .35 + n * .3, 1.05 - givre, 1.45 - givre); s.pose(k, C('#eef6fa') * (.92 + .08 * n2)[:, None], .9, 0, .002 * n2 + .002, t); s.e[k] *= (1 - t)[:, None]
def givre(s, k, force=.6, c='#eaf4fa', graine=0, seuil=.45):
    """neige et givre déposés sur ce qui regarde le ciel"""
    T = s.T; P = T.P[k]; n = bruit(P, 9, 4, 161 + graine); n2 = bruit(P, 60, 2, 162 + graine); t = pas(T.N[k, 1] + n * .55 + n2 * .15, seuil, seuil + .35) * force; s.pose(k, C(c) * (.9 + .1 * n2)[:, None], .92, 0, .0015 * (n2 + 1), t); s.e[k] *= (1 - t)[:, None]
def damasquine(s, k, c='#d8b25c', force=.7, graine=0, freq=11):
    """rinceaux incrustés dans l'acier : lignes de niveau d'un bruit lisse, usées par endroits"""
    P = s.T.P[k]; d = np.minimum(np.abs(bruit(P, freq, 2, 171 + graine)), np.abs(bruit(P, freq * 1.7, 2, 172 + graine)) * 1.3); w = pas(bruit(P, 3.5, 3, 173 + graine), -.05, .12) * force; t = pas(d, .034, .014) * w
    s.c[k] = mel(s.c[k] * (1 - pas(d, .075, .03) * w * .45)[:, None], C(c), t[:, None]); s.r[k] = mel(s.r[k], .34, t); s.h[k] += t * .0006
def ecorce(s, k, axe=(0, 1, 0), base='#6a4c34', clair='#b08d62', sombre='#1f140d', graine=0, mousse=None, freq=16, rel=1.):
    """écorce crevassée dans le sens de l'axe"""
    T = s.T; P = T.P[k]; ax = np.broadcast_to(np.asarray(axe, float), P.shape); ax = ax / (np.linalg.norm(ax, axis=1, keepdims=True) + 1e-9); w = bruit(P, 7, 3, 141 + graine)[:, None]; q = P - (P * ax).sum(1, keepdims=True) * ax * .80 + w * .018
    f = bruit(q, freq, 3, 142 + graine, crete=True); n = bruit(q, freq * 3.2, 2, 143 + graine); n1 = bruit(P, 4, 3, 144 + graine); a, g = T.arete[k], T.galbe[k]; fe = pas(f, .52, .82)
    c = mel(C(base) * .72, C(base) * 1.22, pas(n * .6 + n1 * .8, -.6, .6)[:, None]); c = mel(c, C(sombre), (fe * .85 + pas(-a - g * .6, .02, .5) * .5).clip(0, .94)[:, None]); c = mel(c, C(clair), (pas(a * .9 + n * .28 - fe * .6 + g * .2, .10, .55) * .75)[:, None]); s.pose(k, c, .93, 0, (n * .0025 - fe * .011) * rel)
    if mousse is not None: t = pas(T.N[k, 1] * .85 + n1 * .8 + bruit(P, 24, 3, 145 + graine) * .5 - a * .2, .45, .85); s.pose(k, C(mousse) * (.8 + .6 * (n * .5 + .5))[:, None], .97, 0, .004 * (n + 1), t)

# ───────────── Squelette propre : repos sans rotation, 65 os au plus (les poids du module monstres restent utilisables)
def rig_propre(defs):
    """defs : (nom, parent ou None, position). Remplace la table d'os du module pour ce lancement."""
    H.OS[:] = [d[0] for d in defs]; IOS.clear(); IOS.update({n: i for i, n in enumerate(H.OS)}); H.PARENT[:] = [-1 if d[1] is None else IOS[d[1]] for d in defs]; return Squelette([d[2] for d in defs])
def chaine(nom, parent, pts, cote=''):
    r = []
    for i, p in enumerate(pts): r.append((f'{nom}{i + 1}{cote}', parent if i == 0 else f'{nom}{i}{cote}', p))
    return r

# ───────────── Quaternions (x, y, z, w) et animation
def qm(a, b): ax, ay, az, aw = a; bx, by, bz, bw = b; return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def qi(a): return np.array([-a[0], -a[1], -a[2], a[3]])
def qv(q, v): u = q[:3]; c = 2 * np.cross(u, v); return np.asarray(v, float) + q[3] * c + np.cross(u, c)
def qa(axe, deg): a = np.asarray(axe, float); h = math.radians(deg) / 2; return np.array([*(a / np.linalg.norm(a) * math.sin(h)), math.cos(h)])
def qe(x=0, y=0, z=0): return qm(qm(qa((0, 1, 0), y), qa((1, 0, 0), x)), qa((0, 0, 1), z))
def q2v(a, b):
    """plus petite rotation de a vers b"""
    a, b = np.asarray(a, float) / np.linalg.norm(a), np.asarray(b, float) / np.linalg.norm(b); w = 1 + a @ b
    if w < 1e-6: h = np.cross(a, (1, 0, 0) if abs(a[0]) < .9 else (0, 1, 0)); return np.array([*(h / np.linalg.norm(h)), 0])
    q = np.array([*np.cross(a, b), w]); return q / np.linalg.norm(q)
def K(t, *c):
    """valeur aux clés (temps, valeur[, 'a' accélère | 'v' freine | 'l' linéaire]) ; par défaut départ et arrivée adoucis"""
    if t <= c[0][0]: return np.asarray(c[0][1], float)
    for a, b in zip(c[:-1], c[1:]):
        if t <= b[0]: u = (t - a[0]) / max(b[0] - a[0], 1e-6); m = b[2] if len(b) > 2 else ''; u = u * u if m == 'a' else 1 - (1 - u) ** 2 if m == 'v' else u if m == 'l' else u * u * (3 - 2 * u); return np.asarray(a[1], float) + (np.asarray(b[1], float) - np.asarray(a[1], float)) * u
    return np.asarray(c[-1][1], float)
def S(k, ph=0., n=1): return math.sin(2 * math.pi * (k * n + ph))

class Pose:
    """pose d'un rig propre : rotations locales (repère du modèle), décalages, cinématique directe et inverse"""
    def __init__(s, sq): s.sq, s.q, s.d = sq, {}, {}
    def r(s, n, x=0, y=0, z=0): s.q[n] = qm(s.q.get(n, np.array([0, 0, 0, 1.])), qe(x, y, z)); return s
    def l(s, n, x=0, y=0, z=0): s.d[n] = s.d.get(n, np.zeros(3)) + np.array([x, y, z], float); return s
    def monde(s, n):
        i = IOS[n]; ch = []
        while i >= 0: ch.append(i); i = H.PARENT[i]
        Q, P = np.array([0, 0, 0, 1.]), np.zeros(3); p0 = np.zeros(3)
        for i in ch[::-1]: m = H.OS[i]; P = P + qv(Q, s.sq.p[i] - p0 + s.d.get(m, 0)); Q = qm(Q, s.q.get(m, np.array([0, 0, 0, 1.]))); p0 = s.sq.p[i]
        return Q, P
    def patte(s, a, b, c, cible, pointe, dirp=None, pole=(0, 1, 0)):
        """hanche a, genou b, cheville c ; pointe = position au repos du bout ; cible = où le poser ; dirp = direction du dernier segment"""
        A, B, C_ = s.sq[a], s.sq[b], s.sq[c]; Qp, _ = s.monde(H.OS[H.PARENT[IOS[a]]]); _, ha = s.monde(a); d = C_ - pointe if dirp is None else -np.asarray(dirp, float) / np.linalg.norm(dirp) * np.linalg.norm(pointe - C_); ch = np.asarray(cible, float) + d
        l1, l2 = np.linalg.norm(B - A), np.linalg.norm(C_ - B); v = ch - ha; D = np.linalg.norm(v); u = v / max(D, 1e-9); D = min(D, (l1 + l2) * .999); D = max(D, abs(l1 - l2) * 1.02); x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = math.sqrt(max(0, l1 * l1 - x * x)); po = np.asarray(pole, float); po = po - (po @ u) * u; po /= np.linalg.norm(po) + 1e-9
        ge = ha + u * x + po * h; ch = ha + u * D; qa_ = q2v(qv(Qp, B - A), ge - ha); s.q[a] = qm(qm(qi(Qp), qa_), Qp); Qa = qm(Qp, s.q[a]); qb = q2v(qv(Qa, C_ - B), ch - ge); s.q[b] = qm(qm(qi(Qa), qb), Qa); Qb = qm(Qa, s.q[b]); vise = np.asarray(cible, float) - ch; qc = q2v(qv(Qb, pointe - C_), vise if np.linalg.norm(vise) > 1e-6 else pointe - C_); s.q[c] = qm(qm(qi(Qb), qc), Qb); return s
def cuit_propre(sq, clips, ips=30):
    """{nom: (durée, f(pose, t, k))} -> pistes"""
    r = {}
    for nom, (dur, f) in clips.items():
        n = int(round(dur * ips)) + 1; Q = {o: np.tile([0, 0, 0, 1.], (n, 1)) for o in H.OS}; D = {}
        for i in range(n):
            p = Pose(sq); f(p, min(dur, i / ips), i / (n - 1))
            for o, q in p.q.items(): Q[o][i] = q / np.linalg.norm(q)
            for o, d in p.d.items(): D.setdefault(o, np.zeros((n, 3)))[i] = d
        r[nom] = dict(ips=(n - 1) / dur, q={o: continu(q) for o, q in Q.items()}, t={o: d + sq[o] - (sq.p[H.PARENT[IOS[o]]] if H.PARENT[IOS[o]] >= 0 else 0) for o, d in D.items()})
    return r
def continu(q):
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] = -q[i]
    return q
def poses_ual():
    """l'animateur à poses clés du module héros (poses décrites par bassin, torse, mains, pieds) : ses fonctions sans ses clips"""
    src = open(os.path.join(ICI, '..', 'heros', 'anims.py'), encoding='utf-8').read(); cle = '# ═════════════ DAGUES'
    if cle not in src: raise RuntimeError('heros/anims.py a changé : repère des clips introuvable')
    g = {'__file__': os.path.join(ICI, '..', 'heros', 'anims.py'), '__name__': 'anims'}; exec(compile(src.split(cle)[0], 'anims.py', 'exec'), g); return g
def cuit_ual(A, sq):
    """clips écrits aux proportions UAL -> proportions du boss : mêmes rotations, bassin à l'échelle des jambes, pied le plus bas gardé au même niveau"""
    P0 = np.array(sq.p); r = {}; ratio = sq['thigh_l'][1] / UAL_P[IOS['thigh_l']][1]; rq = [np.array(H._ju['nodes'][H._ju['skins'][0]['joints'][k]].get('rotation', [0, 0, 0, 1]), float) for k in range(65)]
    loc = lambda P: np.array([UAL_R[PARENT[i]].T @ (P[i] - P[PARENT[i]]) if PARENT[i] >= 0 else P[i] for i in range(65)]); lb, lu = loc(P0), loc(UAL_P); ip, pieds = IOS['pelvis'], [IOS[n] for n in ('foot_l', 'foot_r', 'ball_l', 'ball_r')]; Rr = UAL_R[0]
    def bas(l, P, q, tp):
        m = 9
        for i in pieds:
            ch = []; j = i
            while j >= 0: ch.append(j); j = PARENT[j]
            Q, p = np.array([0, 0, 0, 1.]), np.zeros(3)
            for j in ch[::-1]: p = p + qv(Q, tp if j == ip else l[j]); Q = qm(Q, q.get(j, rq[j]))
            m = min(m, p[1] - P[i][1])
        return m
    for nom, c in A['CLIPS'].items():
        n = c['n']; q = {o: np.array(v, float).reshape(-1, 4) for o, v in c['q'].items()}; t = np.array(c['t'], float).reshape(-1, 3); out = np.zeros((n, 3))
        for f in range(n):
            qf = {IOS[o]: v[f] for o, v in q.items()}; tp = lb[ip] + (t[f] - lu[ip]) * ratio; d = bas(lu, UAL_P, qf, t[f]) * ratio - bas(lb, P0, qf, tp); out[f] = tp + Rr.T @ np.array([0, d, 0])
        r[nom] = dict(ips=30, q=q, t={'pelvis': out})
    return r

# ───────────── Écriture GLB
def ecrit_boss(T, nom, E, images, force=1., clips=None, propre=False):
    F, U, NL, P = T.vF, T.vU.reshape(-1, 2), T.vNL.reshape(-1, 3), T.vP * E; cle = np.c_[F.ravel(), np.round(U * 65536), np.round(NL * 64)]; _, i, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    o = np.argsort(i); rg = np.empty_like(o); rg[o] = np.arange(len(o)); i = i[o]; idx = rg[inv].astype(np.uint32); V = F.ravel()[i]; W = T.vW[V]; j4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, j4, 1); w4[w4 < .02] = 0; w4 /= w4.sum(1, keepdims=True); j4[w4 == 0] = 0
    nj = len(H.OS); R = np.tile(np.eye(3), (nj, 1, 1)) if propre else UAL_R; p = T.sq.p[:nj] * E; mi = np.tile(np.eye(4), (nj, 1, 1)); mi[:, :3, :3] = R.transpose(0, 2, 1); mi[:, :3, 3] = -np.einsum('ijk,ik->ij', mi[:, :3, :3], p); bl, vues, accs, off = [], [], [], [0]
    def vue(b, cible=None):
        z = -off[0] % 4; bl.append(b'\0' * z); off[0] += z; v = {'buffer': 0, 'byteOffset': off[0], 'byteLength': len(b)}; bl.append(b); off[0] += len(b)
        if cible: v['target'] = cible
        vues.append(v); return len(vues) - 1
    def acc(a, ct, ty, cible=None, mm=False):
        d = {'bufferView': vue(a.tobytes(), cible), 'componentType': ct, 'count': len(a), 'type': ty}
        if mm: d['min'], d['max'] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        accs.append(d); return len(accs) - 1
    v3 = lambda a, **k: acc(np.ascontiguousarray(a, f32), 5126, 'VEC3', **k)
    at = {'POSITION': v3(P[V], cible=34962, mm=True), 'NORMAL': v3(NL[i], cible=34962), 'TEXCOORD_0': acc(U[i].astype(f32), 5126, 'VEC2', 34962), 'JOINTS_0': acc(j4.astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': acc(w4.astype(f32), 5126, 'VEC4', 34962)}; ind = acc(idx, 5125, 'SCALAR', 34963); ibm = acc(mi.transpose(0, 2, 1).astype(f32).reshape(-1, 16), 5126, 'MAT4'); N = []
    for k, n in enumerate(H.OS):
        q = H.PARENT[k]; e = {'name': n, 'translation': ((R[q].T if q >= 0 else np.eye(3)) @ (p[k] - (p[q] if q >= 0 else 0))).tolist()}
        if not propre: e['rotation'] = H._ju['nodes'][H._ju['skins'][0]['joints'][k]].get('rotation', [0, 0, 0, 1])
        c = [x for x in range(nj) if H.PARENT[x] == k]
        if c: e['children'] = c
        N.append(e)
    N += [{'name': 'corps', 'mesh': 0, 'skin': 0}, {'name': 'Armature', 'children': [0, nj]}]; im, tx, an = [], [], []
    for f in images: im.append({'bufferView': vue(open(CACHE + f, 'rb').read()), 'mimeType': 'image/png', 'name': f[:-4]}); tx.append({'source': len(im) - 1, 'sampler': 0})
    mat = {'name': nom, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 1}}, 'normalTexture': {'index': 2}, 'occlusionTexture': {'index': 1}}; ext = []
    if len(images) > 3: mat |= {'emissiveTexture': {'index': 3}, 'emissiveFactor': [1, 1, 1], 'extensions': {'KHR_materials_emissive_strength': {'emissiveStrength': force}}}; ext = ['KHR_materials_emissive_strength']
    for cn, c in (clips or {}).items():
        sa, ch = [], []; n = len(next(iter(c['q'].values()))); tt = acc((np.arange(n) / c['ips']).astype(f32), 5126, 'SCALAR', mm=True)
        for o, q in c['q'].items(): sa.append({'input': tt, 'output': acc(np.ascontiguousarray(q, f32), 5126, 'VEC4'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sa) - 1, 'target': {'node': IOS[o], 'path': 'rotation'}})
        for o, d in c['t'].items(): sa.append({'input': tt, 'output': v3(d * E), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sa) - 1, 'target': {'node': IOS[o], 'path': 'translation'}})
        an.append({'name': cn, 'samplers': sa, 'channels': ch})
    j = {'asset': {'version': '2.0', 'generator': 'boss.py'}, 'scene': 0, 'scenes': [{'nodes': [nj + 1]}], 'nodes': N, 'meshes': [{'name': nom, 'primitives': [{'attributes': at, 'indices': ind, 'material': 0}]}], 'skins': [{'inverseBindMatrices': ibm, 'joints': list(range(nj)), 'skeleton': 0}], 'materials': [mat], 'textures': tx, 'images': im, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'accessors': accs, 'bufferViews': vues}
    if an: j['animations'] = an
    if ext: j['extensionsUsed'] = ext
    b = b''.join(bl); b += b'\0' * (-len(b) % 4); j['buffers'] = [{'byteLength': len(b)}]; s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(CACHE + nom + '.glb', 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(s) + len(b)) + struct.pack('<I', len(s)) + b'JSON' + s + struct.pack('<I', len(b)) + b'BIN\0' + b); dit('écrit', nom, len(idx) // 3, 'triangles', len(V), 'sommets')
