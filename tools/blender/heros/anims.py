# Clips maison : poses clés décrites par le bassin, le torse, les pieds et la direction de l'arme, résolues en IK sur le squelette UAL, 30 images/s.
# Repère glTF : Y haut, +Z devant, +X = gauche du personnage. Sortie : maison.json, fusionné dans ual.glb par emballe.mjs.
import json, struct, os, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(ICI + '/../../..'); IPS = 30
TMP = os.environ.get('HEROS_TMP', RACINE + '/captures/heros/tmp')

# ───────────── quaternions (x, y, z, w)
def qm(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def qi(a): return np.array([-a[0], -a[1], -a[2], a[3]])
def qv(q, v): u = q[:3]; c = 2 * np.cross(u, v); return np.asarray(v) + q[3] * c + np.cross(u, c)
def qa(axe, deg): h = np.radians(deg) / 2; return np.array([*(np.array(axe, float) * np.sin(h)), np.cos(h)])
def euler(lacet, tangage, roulis): return qm(qm(qa((0, 1, 0), lacet), qa((1, 0, 0), tangage)), qa((0, 0, 1), roulis))
def slerp(a, b, t):
    if np.dot(a, b) < 0: b = -b
    d = min(1, np.dot(a, b)); o = np.arccos(d)
    if o < 1e-4: r = a + (b - a) * t
    else: r = (np.sin((1 - t) * o) * a + np.sin(t * o) * b) / np.sin(o)
    return r / np.linalg.norm(r)
def nrm(v): v = np.asarray(v, float); return v / max(1e-9, np.linalg.norm(v))
def mq(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0] * 4
        q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q, float); return q / np.linalg.norm(q)
def repere(a, b): a = nrm(a); b = nrm(np.asarray(b, float) - a * np.dot(a, b)); return np.stack([a, b, np.cross(a, b)], 1)
def vers(a0, b0, a1, b1): return mq(repere(a1, b1) @ repere(a0, b0).T)      # rotation qui amène (a0, b0) sur (a1, b1)

# ───────────── squelette source
def glb(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[20 + n + 8:]
J1, B1 = glb(RACINE + '/assets-src/anims1/Unreal-Godot/UAL1_Standard.glb'); J2, B2 = glb(RACINE + '/assets-src/anims2/Unreal-Godot/UAL2_Standard.glb')
N = J1['nodes']; PAR = {N[c]['name']: n['name'] for n in N for c in n.get('children', [])}
ORDRE = []
def voir(i): ORDRE.append(N[i]['name']); [voir(c) for c in N[i].get('children', [])]
voir(next(i for i, n in enumerate(N) if n.get('name') == 'root'))
LQ = {n['name']: np.array(n.get('rotation', [0, 0, 0, 1]), float) for n in N if 'name' in n}; LT = {n['name']: np.array(n.get('translation', [0, 0, 0]), float) for n in N if 'name' in n}
WQ, WP = {}, {}
for o in ORDRE:
    p = PAR.get(o)
    if p not in WQ: WQ[o], WP[o] = LQ[o], LT[o]
    else: WQ[o] = qm(WQ[p], LQ[o]); WP[o] = WP[p] + qv(WQ[p], LT[o])
OSS = [o for o in ORDRE if 'leaf' not in o]
def pose_clip(nom, t):
    """rotations locales d'un clip UAL à l'instant t"""
    for J, B in ((J1, B1), (J2, B2)):
        for a in J['animations']:
            if a['name'] != nom: continue
            r = {}
            for c in a['channels']:
                if c['target']['path'] != 'rotation': continue
                s = a['samplers'][c['sampler']]; ac = lambda i, k: np.frombuffer(B, np.float32, J['accessors'][i]['count'] * k, J['bufferViews'][J['accessors'][i]['bufferView']].get('byteOffset', 0) + J['accessors'][i].get('byteOffset', 0)).reshape(-1, k)
                T, V = ac(s['input'], 1)[:, 0], ac(s['output'], 4); i = min(len(T) - 1, int(np.searchsorted(T, t))); r[J['nodes'][c['target']['node']]['name']] = V[i].astype(float)
            return r
DOIGT = [f'{d}_0{i}' for d in ('index', 'middle', 'ring', 'pinky', 'thumb') for i in (1, 2, 3)]
def mains(nom, t, cote): p = pose_clip(nom, t); return {d: p[f'{d}_{cote}'] for d in DOIGT}
miroir = lambda q: np.array([q[0], -q[1], -q[2], q[3]])
MAIN = {}
def _mains():
    poing = mains('Sword_Idle', 0, 'r'); ouverte = mains('Idle_Loop', 0, 'r'); sort = mains('Spell_Simple_Idle_Loop', .5, 'r')
    # passage d'une main à l'autre par la rotation monde relative au repos, en miroir du plan X
    def autre(h):
        r = {}
        for d in DOIGT:
            pr, pl = PAR[d + '_r'], PAR[d + '_l']
            delta = qm(qm(WQ[pr], h[d]), qi(WQ[d + '_r'])) if d.endswith('01') else None
            # delta local autour du repos : L = P⁻¹ · D · W
            D = qm(qm(WQ[pr], h[d]), qi(WQ[d + '_r'])); D = np.array([D[0], -D[1], -D[2], D[3]]); r[d] = qm(qm(qi(WQ[pl]), D), WQ[d + '_l'])
        return r
    for n, h in (('poing', poing), ('ouverte', ouverte), ('sort', sort)): MAIN[n + '_r'] = h; MAIN[n + '_l'] = autre(h)
_mains()

# ───────────── pose à partir d'une description
GRIP = {'r': np.array([-.104, -.026, -.005]), 'l': np.array([.104, -.026, -.005])}          # centre de la paume depuis l'os de la main, au repos
DEF = dict(b=(0, 0, 0), br=(0, 0, 0), t=(0, 0, 0), h=(0, 0, 0), pl=(.10, 0, .02, 8, 0), pr=(-.10, 0, -.02, -8, 0),
           mr=(-.28, .95, .12), dr=(0, -.25, 1), er=(0, -1, -.25), ml=(.28, .95, .12), dl=(0, -.25, 1), el=(0, -1, -.25), s=None, cr=(-.6, -.75, -.35), cl=(.6, -.75, -.35), fr='poing', fl='poing', poids=None)
def ik(a, b, l1, l2, pole):
    """a → b ; renvoie la position de l'articulation du milieu"""
    v = b - a; d = np.linalg.norm(v); d2 = min(d, (l1 + l2) * .9985); u = v / max(d, 1e-6); b = a + u * d2
    x = (l1 * l1 - l2 * l2 + d2 * d2) / (2 * d2); h = np.sqrt(max(0, l1 * l1 - x * x)); p = np.asarray(pole, float); p = nrm(p - u * np.dot(p, u)); return a + u * x + p * h, b
def resout(k):
    """description → rotations locales + translation du bassin"""
    W, P = {}, {}
    W['root'] = WQ['root']; P['root'] = WP['root']
    rb = euler(*k['br']); W['pelvis'] = qm(rb, WQ['pelvis']); P['pelvis'] = WP['pelvis'] + np.array(k['b'], float)
    rt = euler(*k['t'])
    def fils(o, rot): p = PAR[o]; P[o] = P[p] + qv(W[p], LT[o]); W[o] = qm(rot, WQ[o])
    un = np.array([0, 0, 0, 1.])
    for i, o in enumerate(('spine_01', 'spine_02', 'spine_03')): fils(o, qm(rb, slerp(un, rt, (i + 1) / 3)))
    rc = qm(rb, rt); rh = euler(*k['h']); fils('neck_01', slerp(rc, rh, .45)); fils('Head', rh)
    for c in 'rl':
        s = -1 if c == 'r' else 1
        d, e = nrm(k['d' + c]), np.asarray(k['e' + c], float); g = np.asarray(k['m' + c], float)
        if c == 'l' and k['s'] is not None: d = nrm(k['dr']); e = np.asarray(k['el'], float); g = np.asarray(k['mr'], float) + d * k['s']
        R = vers((0, 0, 1), (s, 0, 0), d, e); cible = g - qv(R, GRIP[c])
        # la clavicule accompagne un peu la main
        cl = 'clavicle_' + c; ua, la, ha = 'upperarm_' + c, 'lowerarm_' + c, 'hand_' + c
        fils(cl, rc); ep = P[cl] + qv(W[cl], LT[ua]); v = nrm(cible - ep); d0 = nrm(qv(rc, (s, 0, 0))); W[cl] = qm(slerp(un, vers(d0, (0, 0, 1) if abs(d0[2]) < .9 else (0, 1, 0), nrm(d0 + v * .28 + np.array([0, .06, 0])), (0, 0, 1) if abs(d0[2]) < .9 else (0, 1, 0)), .8), W[cl])
        ep = P[cl] + qv(W[cl], LT[ua]); P[ua] = ep
        l1, l2 = np.linalg.norm(LT[la]), np.linalg.norm(LT[ha]); co, fin = ik(ep, cible, l1, l2, qv(slerp(un, rc, .6), k['c' + c]))
        a0, f0 = nrm(WP[la] - WP[ua]), nrm(WP[ha] - WP[la]); a1, f1 = nrm(co - ep), nrm(fin - co)
        plie = f1 - a1 * np.dot(f1, a1); plie = nrm(plie) if np.linalg.norm(plie) > .03 else nrm(np.cross(a1, np.cross(np.asarray(k['c' + c]), a1)) * -1)
        W[ua] = qm(vers(a0, (0, 0, 1), a1, plie), WQ[ua]); P[la] = co; plie2 = nrm(np.cross(np.cross(a1, plie), f1)); rl = vers(f0, (0, 0, 1), f1, plie2)
        # la moitié de la torsion du poignet passe dans l'avant-bras
        rel = qm(qi(rl), R); tw = np.dot(rel[:3], f0); q = nrm(np.array([*(f0 * tw), rel[3]])) if abs(tw) + abs(rel[3]) > 1e-4 else un
        W[la] = qm(qm(rl, slerp(un, q, .5)), WQ[la]); P[ha] = fin; W[ha] = qm(R, WQ[ha])
        th, ca, fo, ba = 'thigh_' + c, 'calf_' + c, 'foot_' + c, 'ball_' + c; x, y, z, lac, tan = k['p' + c]
        P[th] = P['pelvis'] + qv(W['pelvis'], LT[th]); rf = euler(lac, tan, 0); bo = WP[ba] - WP[fo]; sol = np.array([x, y, z])
        # le pied pivote sur l'avant quand le talon se lève
        che = sol + np.array([0, WP[fo][1], 0]) if tan <= 0 else sol + qv(euler(lac, 0, 0), bo * np.array([1, 0, 1])) + np.array([0, WP[ba][1], 0]) - qv(rf, bo)
        ge, fin = ik(P[th], che, np.linalg.norm(LT[ca]), np.linalg.norm(LT[fo]), qv(euler(lac * .8 + s * 6, 0, 0), (0, .12, 1)))
        a0, f0 = nrm(WP[ca] - WP[th]), nrm(WP[fo] - WP[ca]); a1, f1 = nrm(ge - P[th]), nrm(fin - ge); plie = f1 - a1 * np.dot(f1, a1); plie = nrm(plie) if np.linalg.norm(plie) > .02 else -qv(euler(lac, 0, 0), (0, 0, 1))
        W[th] = qm(vers(a0, (0, 0, -1), a1, plie), WQ[th]); W[ca] = qm(vers(f0, (0, 0, -1), f1, nrm(np.cross(np.cross(a1, plie), f1))), WQ[ca]); W[fo] = qm(rf, WQ[fo]); W[ba] = qm(slerp(rf, euler(lac, 0, 0), .9 if tan > 0 else 0), WQ[ba])
        for q_ in (ca, fo, ba, th): P.setdefault(q_, None)
    L = {}
    for o in OSS:
        p = PAR.get(o)
        if o in W and o != 'root': L[o] = qm(qi(W[p]), W[o])
    for c in 'rl':
        a, b, t = k['f' + c] if isinstance(k['f' + c], tuple) else (k['f' + c], k['f' + c], 0)
        for d in DOIGT: L[f'{d}_{c}'] = slerp(MAIN[f'{a}_{c}'][d], MAIN[f'{b}_{c}'][d], t)
    L['root'] = LQ['root']; return L, qv(qi(WQ['root']), P['pelvis'] - WP['root'])

# ───────────── interpolation des clés : Hermite monotone par composante, directions en quaternions
def pchip(T, V, t):
    i = int(np.clip(np.searchsorted(T, t, side='right') - 1, 0, len(T) - 2)); h = np.diff(T); D = np.diff(V, axis=0) / h[:, None]
    def pente(j):
        if j == 0: return D[0] * (0 if len(T) > 2 else 1)
        if j == len(T) - 1: return D[-1] * 0
        a, b = D[j - 1], D[j]; w1, w2 = 2 * h[j] + h[j - 1], h[j] + 2 * h[j - 1]; m = np.zeros_like(a); g = a * b > 0; m[g] = (w1 + w2) / (w1 / a[g] + w2 / b[g]); return m
    s = (t - T[i]) / h[i]; m0, m1 = pente(i) * h[i], pente(i + 1) * h[i]
    return (2 * s**3 - 3 * s**2 + 1) * V[i] + (s**3 - 2 * s**2 + s) * m0 + (-2 * s**3 + 3 * s**2) * V[i + 1] + (s**3 - s**2) * m1
CLIPS = {}
def clip(nom, dur, *cles, boucle=False, souffle=0, base=None):
    """cles : (temps, {canaux changés}) ; chaque clé hérite de la précédente"""
    K, cur = [], dict(DEF, **(base or {}))
    for t, c in cles: cur = dict(cur, **c); K.append((t, dict(cur)))
    if boucle: K.append((dur, dict(K[0][1])))
    elif K[-1][0] < dur: K.append((dur, dict(K[-1][1])))
    T = np.array([k[0] for k in K], float); n = int(round(dur * IPS)) + 1; Q = {o: [] for o in OSS}; TR = []
    num = [c for c in ('b', 'br', 't', 'h', 'pl', 'pr', 'mr', 'ml', 'cr', 'cl')]; V = {c: np.array([k[c] for _, k in K], float) for c in num}
    s0 = [k['s'] for _, k in K]
    ori = {}
    for c in 'rl':
        sg = -1 if c == 'r' else 1; q = [vers((0, 0, 1), (sg, 0, 0), k['dr'] if c == 'l' and k['s'] is not None else k['d' + c], k['e' + c]) for _, k in K]
        for i in range(1, len(q)):
            if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
        ori[c] = np.array(q)
    for f in range(n):
        t = min(dur, f / IPS); k = {c: pchip(T, V[c], t) for c in num}; i = int(np.clip(np.searchsorted(T, t, side='right') - 1, 0, len(T) - 2)); u = (t - T[i]) / (T[i + 1] - T[i])
        for c in 'rl':
            sg = -1 if c == 'r' else 1; q = nrm(pchip(T, ori[c], t)); k['d' + c] = qv(q, (0, 0, 1)); k['e' + c] = qv(q, (sg, 0, 0)); a, b = K[i][1]['f' + c], K[i + 1][1]['f' + c]; k['f' + c] = (a, b, u) if a != b else a
        k['s'] = None if s0[i] is None or s0[i + 1] is None else float(pchip(T, np.array(s0, float)[:, None], t)[0])
        if s0[i] is None and s0[i + 1] is not None or s0[i] is not None and s0[i + 1] is None:       # la main gauche rejoint ou quitte le manche
            a, b = (K[i][1], K[i + 1][1]); g = lambda x: np.array(x['mr'], float) + nrm(x['dr']) * x['s'] if x['s'] is not None else np.array(x['ml'], float); w = u * u * (3 - 2 * u); k['ml'] = g(a) * (1 - w) + g(b) * w
        if souffle: a = np.sin(2 * np.pi * t / dur); k['b'] = k['b'] + np.array([0, -.006 * souffle * (1 + a), 0]); k['t'] = k['t'] + np.array([0, -1.2 * souffle * a, 0]); o = np.array([0, .007 * souffle * a, 0]); k['mr'] = k['mr'] + o; k['ml'] = k['ml'] + o
        L, tr = resout(k); TR += list(tr)
        for o in OSS: Q[o].append(L[o])
    for o in OSS:
        q = np.array(Q[o])
        for i in range(1, len(q)):
            if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
        Q[o] = [round(float(x), 5) for x in q.ravel()]
    CLIPS[nom] = {'n': n, 'q': Q, 't': [round(float(x), 5) for x in TR]}

def balaie(d, sens): return tuple(np.cross((0, sens, 0), nrm(d)))                 # tranchant dans le sens du geste : +1 droite → gauche

# ═════════════ DAGUES : deux lames, buste bas, coups secs
GD = dict(b=(0, -.13, 0), br=(-22, 6, 0), t=(6, 14, 0), h=(0, 2, 0), pl=(.12, 0, .20, 6, 0), pr=(-.15, 0, -.20, -48, 0),
          mr=(-.24, 1.12, .20), dr=(.25, .45, .85), er=(.1, -.85, .45), ml=(.17, 1.17, .36), dl=(-.45, .45, .75), el=(-.1, -.85, .5))
clip('Dague_Garde', 1.8, (0, GD), (.9, dict(mr=(-.23, 1.10, .22), ml=(.18, 1.19, .34), t=(8, 15, 1))), boucle=True, souffle=.8)
clip('Dague_A', .55, (0, GD), (.07, dict(br=(-42, 6, 0), t=(-24, 12, 0), mr=(-.36, 1.24, -.02), dr=(-.1, .35, .9), er=(.5, -.6, .3), ml=(.2, 1.2, .3))),
     (.19, dict(b=(.02, -.15, .16), br=(8, 8, 0), t=(32, 10, 0), mr=(.02, 1.30, .66), dr=(.12, .05, 1), er=(.8, -.5, 0), ml=(.26, 1.08, .06), pl=(.12, 0, .34, 6, 0), pr=(-.14, 0, -.16, -40, 28))),
     (.27, dict(mr=(.10, 1.25, .58))), (.55, GD))
clip('Dague_B', .55, (0, dict(GD, b=(.02, -.15, .10), br=(0, 8, 0), t=(24, 10, 0), pl=(.12, 0, .30, 6, 0))), (.07, dict(t=(34, 10, 0), ml=(.38, 1.28, .0), dl=(.2, .3, .9), el=(-.5, -.6, .3), mr=(-.02, 1.2, .3))),
     (.19, dict(b=(-.02, -.16, .20), br=(-30, 8, 0), t=(-34, 10, 0), ml=(-.04, 1.28, .68), dl=(-.15, .05, 1), el=(-.8, -.5, 0), mr=(-.30, 1.10, .04))), (.27, dict(ml=(-.12, 1.22, .58))), (.55, GD))
clip('Dague_C', .6, (0, dict(GD, b=(0, -.16, .10))), (.09, dict(b=(0, -.27, .08), br=(-34, 12, 0), t=(-20, 22, 0), mr=(-.30, .78, .10), dr=(.1, -.2, 1), er=(0, 0, 1), ml=(.22, 1.12, .26))),
     (.21, dict(b=(0, -.05, .22), br=(4, -4, 0), t=(22, -8, 0), h=(0, -8, 0), mr=(-.02, 1.46, .50), dr=(.05, .92, .4), er=(0, -.3, 1), ml=(.30, .98, -.02), pr=(-.14, 0, -.10, -30, 34))),
     (.30, dict(mr=(.04, 1.56, .36), dr=(.1, 1, .05))), (.6, dict(GD)))
clip('Dague_D', .8, (0, dict(GD, b=(0, -.12, .10))), (.13, dict(b=(0, -.10, .02), br=(-6, -4, 0), t=(0, -10, 0), mr=(-.42, 1.38, .02), dr=(-.5, .7, .5), er=(.6, -.2, .7), ml=(.42, 1.38, .02), dl=(.5, .7, .5), el=(-.6, -.2, .7))),
     (.27, dict(b=(0, -.20, .30), br=(0, 14, 0), t=(0, 20, 0), mr=(.16, 1.12, .60), dr=(.75, -.1, .65), er=(.6, -.6, -.5), ml=(-.16, 1.18, .60), dl=(-.75, -.1, .65), el=(-.6, -.6, -.5), pl=(.13, 0, .46, 6, 0), pr=(-.14, 0, -.06, -30, 30))),
     (.38, dict(mr=(.28, 1.02, .38), ml=(-.28, 1.08, .38))), (.8, GD))
clip('Dague_Plongee', .9, (0, GD), (.18, dict(b=(0, -.26, -.10), br=(-50, 16, 0), t=(-20, 16, 0), mr=(-.36, 1.05, -.16), dr=(0, .1, 1), er=(.4, -.8, 0), ml=(.10, 1.20, .30))),
     (.36, dict(b=(0, -.30, .36), br=(12, 20, 0), t=(30, 14, 0), h=(0, -6, 0), mr=(.0, 1.12, .98), dr=(.05, .05, 1), er=(.9, -.3, 0), ml=(.34, .95, -.10), pl=(.12, 0, .62, 4, 0), pr=(-.14, 0, -.30, -34, 42))),
     (.50, dict(mr=(.02, 1.10, .94))), (.9, GD))

# ═════════════ DEUX MAINS : épée, hache, marteau
G2 = dict(b=(0, -.10, 0), br=(-24, 4, 0), t=(4, 8, 0), h=(0, 0, 0), pl=(.13, 0, .20, 8, 0), pr=(-.16, 0, -.18, -50, 0), mr=(-.13, 1.08, .30), dr=(.28, .82, .42), er=(-.1, -.45, .85), s=-.20, el=(-.5, -.5, .6))
clip('DeuxMains_Garde', 2.4, (0, G2), (1.2, dict(mr=(-.12, 1.06, .31), dr=(.30, .80, .46), t=(6, 9, 0))), boucle=True, souffle=1)
EP = dict(mr=(-.20, 1.30, .14), dr=(-.35, .72, -.62), er=(-.25, .55, .75), s=-.22, el=(.3, -.7, .6))                  # arme sur l'épaule, pour courir
clip('DeuxMains_Course', 1.0, (0, dict(G2, br=(0, 6, 0), t=(-6, 6, 0), pl=DEF['pl'], pr=DEF['pr'], **EP)), (.5, dict(mr=(-.20, 1.27, .15), t=(6, 6, 0))), boucle=True)
clip('DeuxMains_A', 1.1, (0, G2), (.26, dict(b=(-.06, -.14, -.08), br=(-58, 4, 0), t=(-38, 4, 4), h=(-14, 0, 0), mr=(-.46, 1.22, -.10), dr=(-.42, .42, -.80), er=balaie((-.42, .1, -.80), 1), el=(.4, -.6, .5), s=-.17)),
     (.37, dict(b=(0, -.17, .10), br=(-18, 8, 0), t=(-6, 8, 0), h=(0, 2, 0), mr=(-.22, 1.13, .50), dr=(-.75, .06, .66), er=balaie((-.75, 0, .66), 1), pl=(.14, 0, .36, 8, 0))),
     (.44, dict(b=(.03, -.17, .16), br=(10, 8, 0), t=(24, 6, 0), mr=(.10, 1.08, .55), dr=(.42, -.02, .9), er=balaie((.42, 0, .9), 1), pr=(-.15, 0, -.10, -34, 26))),
     (.58, dict(b=(.05, -.15, .16), br=(26, 6, 0), t=(44, 4, -4), h=(16, 0, 0), mr=(.36, 1.06, .20), dr=(.86, .10, -.50), er=balaie((.86, 0, -.5), 1), el=(.2, -.6, -.6))), (.74, dict(mr=(.36, 1.05, .16))), (1.1, G2))
clip('DeuxMains_B', 1.1, (0, dict(G2, mr=(.10, 1.08, .30))), (.26, dict(b=(.06, -.14, .04), br=(30, 4, 0), t=(44, 4, -4), h=(14, 0, 0), mr=(.30, 1.22, .02), dr=(.62, .45, -.62), er=balaie((.62, .1, -.62), -1), el=(-.2, -.6, -.6), s=-.17)),
     (.37, dict(b=(0, -.17, .14), br=(4, 8, 0), t=(16, 8, 0), h=(0, 2, 0), mr=(.18, 1.14, .50), dr=(.75, .06, .66), er=balaie((.75, 0, .66), -1), pl=(.14, 0, .34, 8, 0))),
     (.44, dict(b=(-.03, -.17, .18), br=(-18, 8, 0), t=(-14, 6, 0), mr=(-.14, 1.10, .58), dr=(-.42, -.02, .9), er=balaie((-.42, 0, .9), -1), pr=(-.15, 0, -.08, -40, 22))),
     (.58, dict(b=(-.06, -.15, .14), br=(-44, 6, 0), t=(-38, 4, 4), h=(-14, 0, 0), mr=(-.46, 1.08, .16), dr=(-.9, .14, -.42), er=balaie((-.9, 0, -.42), -1), el=(.5, -.6, .3))), (.74, dict(mr=(-.46, 1.06, .13))), (1.1, G2))
HAUT = dict(b=(0, -.02, -.04), br=(-10, -10, 0), t=(-6, -20, 0), h=(0, -10, 0), mr=(-.06, 1.86, .02), dr=(-.05, .30, -.95), er=(0, .95, .30), s=-.18, el=(.2, .9, .2), cr=(-.7, .1, .5), cl=(.7, .1, .5))
BAS = dict(b=(0, -.30, .20), br=(-6, 26, 0), t=(0, 24, 0), h=(0, 4, 0), mr=(-.02, .74, .64), dr=(.02, -.18, 1), er=(0, -1, -.18), el=(.2, -1, 0), cr=(-.8, -.5, -.2), cl=(.8, -.5, -.2), pl=(.15, 0, .48, 8, 0), pr=(-.16, 0, -.14, -40, 34))
clip('DeuxMains_C', 1.3, (0, G2), (.32, dict(HAUT)), (.40, dict(mr=(-.05, 1.84, .10), dr=(-.02, .75, -.6), er=(0, .6, .75))), (.47, dict(b=(0, -.12, .16), br=(-6, 10, 0), t=(0, 8, 0), mr=(-.03, 1.42, .58), dr=(0, .62, .78), er=(0, -.78, .62), pl=(.15, 0, .40, 8, 0))),
     (.54, dict(BAS)), (.80, dict(b=(0, -.27, .18), mr=(-.02, .78, .62))), (1.3, G2))
SOL = dict(pl=(.13, .42, .10, 6, 30), pr=(-.13, .50, -.16, -20, 45))
clip('DeuxMains_Saut', 1.25, (0, G2), (.14, dict(b=(0, -.34, -.04), br=(-14, 22, 0), t=(-6, 16, 0), mr=(-.24, .86, .20), dr=(-.3, .1, -.95), er=(0, .95, .1), cr=(-.7, -.4, -.3))),
     (.34, dict(HAUT, b=(0, .52, .10), br=(-8, -14, 0), **SOL)), (.46, dict(b=(0, .50, .30), br=(-4, 4, 0), t=(0, -4, 0), mr=(-.05, 1.72 + .52, .30), dr=(0, .8, -.6))),
     (.58, dict(BAS, b=(0, -.36, .34), mr=(-.02, .70, .80), pl=(.17, 0, .54, 10, 0), pr=(-.18, 0, .02, -34, 36))), (.86, dict(b=(0, -.33, .32), mr=(-.02, .74, .78))), (1.25, G2))
def tour(nom, dur, tours, hauteur=1.10):
    """tourbillon : le corps entier tourne, l'arme à l'horizontale"""
    c = [(0, dict(G2)), (.16, dict(b=(0, -.16, 0), br=(-60, 4, 0), t=(-30, 4, 0), h=(-40, 0, 0), mr=(-.42, hauteur + .05, -.08), dr=(-.6, .1, -.8), er=balaie((-.6, 0, -.8), 1), el=(.4, -.6, .5), s=-.17))]
    pas = int(tours * 8); t0, t1 = .22, dur - .34
    for i in range(pas + 1):
        a = -60 + 360 * tours * i / pas; u = t0 + (t1 - t0) * i / pas; r = lambda x, z: (x * np.cos(np.radians(a)) + z * np.sin(np.radians(a)), z * np.cos(np.radians(a)) - x * np.sin(np.radians(a)))
        m, d = r(-.10, .54), r(-.30, .95); w = a + 25; p = i % 4 / 4
        fl, fr = r(.15, .10), r(-.15, -.10); lv = .10 * np.sin(np.pi * ((i % 4) / 2 % 1)) if 0 < i < pas else 0
        c.append((u, dict(b=(0, -.16, 0), br=(a, 6, 0), t=(18, 5, 0), h=(w, 0, 0), mr=(m[0], hauteur, m[1]), dr=(d[0], 0, d[1]), er=balaie((d[0], 0, d[1]), 1), el=(0, -1, 0), s=-.17, pl=(fl[0], lv if (i // 2) % 2 else 0, fl[1], a + 10, 0), pr=(fr[0], 0 if (i // 2) % 2 else lv, fr[1], a - 30, 12))))
    fin = c[-1][1]; g = dict(G2); tr = 360 * round((fin['br'][0] + 24) / 360)
    g.update(br=(G2['br'][0] + tr, 4, 0), h=(tr, 0, 0), pl=(*G2['pl'][:3], 8 + tr, 0), pr=(*G2['pr'][:3], -50 + tr, 0)); c.append((dur, g)); clip(nom, dur, *c)
tour('DeuxMains_Tournoiement', 1.2, 1.17)
tour('DeuxMains_Valse', 2.1, 3.17)

# ═════════════ LANCE : main droite en arrière, main gauche devant
GL = dict(b=(0, -.12, 0), br=(-48, 4, 0), t=(-10, 8, 0), h=(0, 0, 0), pl=(.13, 0, .24, 4, 0), pr=(-.15, 0, -.22, -62, 0), mr=(-.24, 1.00, .02), dr=(.30, .14, .94), er=(-.2, -.9, .2), s=.52, el=(.45, -.85, 0), cr=(-.7, -.4, -.6), cl=(.7, -.7, 0))
clip('Lance_Garde', 2.2, (0, GL), (1.1, dict(mr=(-.24, .98, .04), t=(-8, 9, 0))), boucle=True, souffle=1)
clip('Lance_Course', 1.0, (0, dict(GL, br=(0, 6, 0), t=(-14, 6, 0), pl=DEF['pl'], pr=DEF['pr'], mr=(-.28, .98, .02), dr=(.34, .30, .9))), (.5, dict(mr=(-.27, .96, .05), t=(-4, 6, 0))), boucle=True)
clip('Lance_A', .85, (0, GL), (.18, dict(b=(-.02, -.15, -.10), br=(-62, 2, 0), t=(-18, 6, 0), mr=(-.36, 1.10, -.28), dr=(.36, .10, .93), s=.56)),
     (.32, dict(b=(0, -.20, .30), br=(-4, 10, 0), t=(20, 10, 0), mr=(-.06, 1.18, .62), dr=(.06, .02, 1), er=(-.9, -.4, 0), s=.30, pl=(.13, 0, .54, 4, 0), pr=(-.15, 0, -.16, -44, 32))), (.42, dict(mr=(-.07, 1.17, .58))), (.85, GL))
clip('Lance_B', .95, (0, GL), (.22, dict(b=(.04, -.14, .0), br=(16, 4, 0), t=(34, 4, 0), h=(8, 0, 0), mr=(.02, 1.16, .30), dr=(.86, .24, .10), er=balaie((.86, 0, .1), -1), s=.44, el=(0, -1, .2))),
     (.35, dict(b=(0, -.17, .14), br=(-20, 6, 0), t=(4, 6, 0), h=(0, 0, 0), mr=(-.14, 1.12, .40), dr=(.10, .0, 1), er=balaie((.1, 0, 1), -1), pl=(.14, 0, .36, 4, 0))),
     (.47, dict(b=(-.03, -.17, .14), br=(-50, 6, 0), t=(-26, 4, 0), h=(-8, 0, 0), mr=(-.34, 1.08, .22), dr=(-.80, -.05, .6), er=balaie((-.8, 0, .6), -1), el=(.3, -.8, .4))), (.62, dict(mr=(-.36, 1.06, .16))), (.95, GL))
clip('Lance_C', 1.2, (0, GL), (.18, dict(b=(0, -.16, -.04), br=(-70, 2, 0), t=(-30, 4, 0), h=(-20, 0, 0), mr=(-.34, 1.20, -.12), dr=(-.35, .5, -.8), er=(-.5, .4, .6), s=.40, el=(.3, -.5, .6))),
     (.34, dict(b=(0, -.06, .02), br=(-20, -6, 0), t=(0, -12, 0), h=(0, -4, 0), mr=(-.16, 1.66, .16), dr=(.0, .9, .3), er=(0, -.3, .9), s=.36, el=(.2, -.3, .9), cr=(-.8, 0, .2))),
     (.48, dict(b=(0, -.34, .30), br=(-10, 22, 0), t=(6, 22, 0), mr=(-.10, .88, .50), dr=(.06, -.22, 1), er=(-.1, -1, -.2), s=.42, el=(.2, -1, 0), pl=(.15, 0, .56, 6, 0), pr=(-.16, 0, -.10, -44, 34), cr=(-.8, -.4, -.4))), (.72, dict(b=(0, -.31, .28), mr=(-.10, .92, .48))), (1.2, GL))
clip('Lance_Charge', 1.0, (0, GL), (.20, dict(b=(0, -.24, -.16), br=(-64, 10, 0), t=(-16, 10, 0), mr=(-.38, 1.02, -.30), dr=(.34, .06, .94), s=.56)), (.36, dict(b=(0, -.32, .46), br=(-2, 24, 0), t=(16, 12, 0), h=(0, -8, 0), mr=(-.05, 1.02, .88), dr=(.05, .04, 1), er=(-.9, -.4, 0), s=.30, pl=(.13, 0, .74, 4, 0), pr=(-.15, 0, -.26, -44, 48))), (.55, dict(mr=(-.05, 1.02, .85))), (1.0, GL))

# ═════════════ ARC : main gauche sur l'arc, main droite sur la corde (os utilisés par la vue pour tendre la corde)
GA = dict(b=(0, -.06, 0), br=(-52, 0, 0), t=(-10, 4, 0), h=(0, 0, 0), pl=(.12, 0, .18, 0, 0), pr=(-.12, 0, -.18, -72, 0), ml=(.22, 1.02, .34), dl=(-.42, .85, .30), el=(.35, -.25, .9), mr=(-.20, 1.02, .16), dr=(-.2, .5, .8), er=(.3, -.8, .4), fr='poing', cr=(-.8, -.2, -.6), cl=(.6, -.8, 0))
TEND = dict(b=(0, -.08, 0), br=(-64, 0, 0), t=(-22, 0, 0), h=(0, 0, 4), ml=(.05, 1.46, .64), dl=(-.10, 1, .02), el=(.12, 0, 1), mr=(-.07, 1.49, .04), dr=(-.1, 1, .1), er=(.12, -.05, 1), cr=(-1, .25, -.5), cl=(.6, -.7, .1))
clip('Arc_Garde', 2.2, (0, GA), (1.1, dict(ml=(.23, 1.00, .35))), boucle=True, souffle=1)
clip('Arc_Bande', .75, (0, GA), (.20, dict(TEND, br=(-56, 2, 0), t=(-12, 2, 0), ml=(.06, 1.30, .56), mr=(.0, 1.30, .42), er=(.12, -.1, 1))), (.34, dict(ml=(.05, 1.44, .63), mr=(-.01, 1.44, .40))), (.75, TEND))
clip('Arc_Tient', 1.6, (0, TEND), (.8, dict(mr=(-.072, 1.488, .034), ml=(.05, 1.457, .642))), boucle=True, souffle=.4)
clip('Arc_Tire', .7, (0, TEND), (.05, dict(mr=(-.16, 1.49, -.10), dr=(-.4, .9, -.1), er=(.2, .1, .95), ml=(.05, 1.47, .66), t=(-26, -2, 0))), (.20, dict(mr=(-.26, 1.44, -.16), dr=(-.6, .75, 0), ml=(.06, 1.44, .64), dl=(-.10, .97, .22))), (.38, dict(mr=(-.24, 1.38, -.10), ml=(.08, 1.40, .62))), (.7, GA))
clip('Arc_Rapide', .55, (0, dict(TEND, mr=(.0, 1.44, .40))), (.17, TEND), (.21, dict(mr=(-.16, 1.49, -.10), dr=(-.4, .9, -.1), er=(.2, .1, .95), t=(-26, -2, 0))), (.34, dict(mr=(-.22, 1.40, .02))), (.55, dict(TEND, mr=(.0, 1.42, .36))))

# ═════════════ MAGIE
GI = dict(b=(0, -.05, 0), br=(-10, 2, 0), t=(4, 4, 0), pl=(.12, 0, .12, 10, 0), pr=(-.13, 0, -.12, -30, 0), fr='sort', fl='sort', cr=(-.9, -.45, -.2), cl=(.9, -.45, -.2))
PM = dict(GI, mr=(-.15, 1.22, .40), dr=(-.25, .75, -.45), er=(.25, .55, .8), ml=(.15, 1.22, .40), dl=(.25, .75, -.45), el=(-.25, .55, .8))
clip('Incante_Boucle', 1.6, (0, PM), (.4, dict(mr=(-.19, 1.27, .38), ml=(.12, 1.18, .42), t=(8, 2, 2))), (.8, dict(mr=(-.20, 1.20, .40), ml=(.20, 1.27, .38), t=(4, 5, 0))), (1.2, dict(mr=(-.12, 1.18, .43), ml=(.19, 1.25, .38), t=(0, 3, -2))), boucle=True)
clip('Incante_Lance', .8, (0, PM), (.12, dict(b=(0, -.09, -.06), br=(-24, -6, 0), t=(-14, -8, 0), mr=(-.26, 1.36, .10), dr=(-.2, .9, -.3), er=(0, .3, .95), ml=(.20, 1.34, .12), dl=(.2, .9, -.3), el=(0, .3, .95))),
     (.24, dict(b=(0, -.14, .16), br=(-4, 10, 0), t=(6, 12, 0), mr=(-.12, 1.36, .68), dr=(-.75, .65, 0), er=(0, .92, .4), ml=(.12, 1.36, .68), dl=(.75, .65, 0), el=(0, .92, .4), pl=(.13, 0, .30, 8, 0), pr=(-.13, 0, -.12, -30, 22))), (.40, dict(mr=(-.13, 1.34, .65), ml=(.13, 1.34, .65))), (.8, dict(PM)))
clip('Incante_Une', .7, (0, dict(PM, fr='poing', ml=(.18, 1.10, .28))), (.12, dict(b=(0, -.08, -.04), br=(-40, -4, 0), t=(-24, -4, 0), mr=(-.40, 1.42, -.06), dr=(-.2, .9, -.35), er=(.2, .3, .9))),
     (.23, dict(b=(0, -.13, .14), br=(6, 8, 0), t=(22, 10, 0), mr=(-.08, 1.36, .66), dr=(.05, .45, .9), er=(.2, -.9, .45), ml=(.30, 1.04, .02), pl=(.13, 0, .28, 8, 0), pr=(-.13, 0, -.12, -30, 24))), (.38, dict(mr=(-.06, 1.32, .62))), (.7, dict(PM, fr='poing', ml=(.18, 1.10, .28))))
CA = dict(GI, b=(0, -.12, .04), br=(-14, 8, 0), t=(4, 6, 0), pl=(.15, 0, .26, 10, 0), pr=(-.16, 0, -.16, -36, 0), mr=(-.14, 1.32, .60), dr=(-.72, .62, 0), er=(.1, .85, .5), ml=(.14, 1.28, .58), dl=(.72, .62, 0), el=(-.1, .85, .5))
clip('Canalise_Boucle', 1.0, (0, CA), (.25, dict(mr=(-.15, 1.335, .585), ml=(.14, 1.29, .60), t=(6, 7, 1))), (.5, dict(mr=(-.13, 1.315, .61), ml=(.15, 1.27, .58), t=(3, 5, 0), b=(0, -.13, .05))), (.75, dict(mr=(-.14, 1.33, .59), ml=(.13, 1.285, .60), t=(5, 7, -1))), boucle=True)
clip('Invoque', 1.3, (0, PM), (.30, dict(b=(0, -.22, .04), br=(-6, 24, 0), t=(0, 20, 0), h=(0, 20, 0), mr=(-.26, .66, .44), dr=(-1, 0, .1), er=(0, -.4, .9), ml=(.26, .66, .44), dl=(1, 0, .1), el=(0, -.4, .9))),
     (.62, dict(b=(0, .0, .0), br=(0, -8, 0), t=(0, -14, 0), h=(0, -22, 0), mr=(-.48, 1.78, .18), dr=(-.6, 0, -.8), er=(-.4, .9, .2), ml=(.48, 1.78, .18), dl=(.6, 0, -.8), el=(.4, .9, .2), cr=(-.8, -.3, .4), cl=(.8, -.3, .4))), (.85, dict(mr=(-.50, 1.76, .16), ml=(.50, 1.76, .16))), (1.3, PM))
clip('Cri', 1.1, (0, dict(GI, fr='poing', fl='poing', mr=(-.30, 1.02, .20), ml=(.30, 1.02, .20))), (.22, dict(b=(0, -.18, .06), br=(-6, 20, 0), t=(0, 24, 0), h=(0, 26, 0), mr=(-.22, 1.10, .36), dr=(.6, .6, .4), er=(.5, -.5, .6), ml=(.22, 1.10, .36), dl=(-.6, .6, .4), el=(-.5, -.5, .6))),
     (.40, dict(b=(0, -.12, .0), br=(0, -10, 0), t=(0, -24, 0), h=(0, -24, 0), mr=(-.56, 1.14, -.02), dr=(0, .5, .8), er=(-.6, -.7, .3), ml=(.56, 1.14, -.02), dl=(0, .5, .8), el=(.6, -.7, .3), pl=(.20, 0, .18, 18, 0), pr=(-.20, 0, -.12, -34, 0), cr=(-.6, -.2, -.8), cl=(.6, -.2, -.8))),
     (.75, dict(mr=(-.55, 1.16, -.04), ml=(.55, 1.16, -.04), h=(0, -20, 0))), (1.1, dict(GI, fr='poing', fl='poing', mr=(-.30, 1.02, .20), ml=(.30, 1.02, .20))))

# ═════════════ BOUCLIER, ESQUIVES, VIE
GB = dict(b=(0, -.12, 0), br=(24, 4, 0), t=(10, 8, 0), pl=(.13, 0, .22, 4, 0), pr=(-.15, 0, -.18, -46, 0), ml=(.10, 1.22, .40), dl=(-.75, .60, .1), el=(-.3, -.2, .95), mr=(-.34, 1.06, .02), dr=(.0, .75, .65), er=(0, -.6, .75))
clip('Bouclier_Coup', .85, (0, GB), (.16, dict(b=(0, -.18, -.10), br=(44, 4, 0), t=(26, 10, 0), h=(0, 4, 0), ml=(.22, 1.18, .16), mr=(-.30, 1.02, .16))),
     (.29, dict(b=(0, -.17, .36), br=(-14, 14, 0), t=(-22, 12, 0), h=(0, 0, 0), ml=(-.02, 1.32, .66), dl=(-.85, .5, .1), el=(0, -.1, 1), mr=(-.38, 1.0, -.20), pl=(.13, 0, .56, 4, 0), pr=(-.15, 0, -.06, -40, 34))), (.42, dict(ml=(-.02, 1.30, .62))), (.85, GB))
clip('Dash', .5, (0, dict(b=(0, -.16, .0), br=(0, 18, 0), t=(0, 10, 0), h=(0, -4, 0), mr=(-.30, .92, -.04), ml=(.28, 1.06, .20), pl=(.10, 0, .24, 4, 0), pr=(-.10, 0, -.22, -10, 40))),
     (.10, dict(b=(0, -.27, .12), br=(0, 38, 0), t=(-8, 14, 0), h=(0, -8, 0), mr=(-.36, .86, -.34), dr=(-.2, .1, -1), er=(-.3, -.9, 0), ml=(.26, 1.02, .34), pl=(.10, .10, .52, 4, 0), pr=(-.10, .16, -.62, -6, 72))),
     (.28, dict(b=(0, -.25, .12), mr=(-.38, .88, -.36), pl=(.10, .06, .54, 4, 0), pr=(-.10, .14, -.60, -6, 70))), (.5, dict(b=(0, -.12, .04), br=(-10, 8, 0), t=(4, 8, 0), h=(0, 0, 0), mr=(-.26, 1.0, .16), dr=(.1, .3, .9), er=(0, -.9, .3), ml=(.24, 1.04, .22), pl=(.12, 0, .20, 4, 0), pr=(-.13, 0, -.20, -30, 10))))
clip('Etourdi_Boucle', 2.0, (0, dict(b=(-.02, -.12, .0), br=(-6, 10, -4), t=(-6, 24, -4), h=(-14, 34, -10), mr=(-.26, .84, .22), dr=(.1, -.7, .6), er=(0, -.7, -.7), ml=(.24, .82, .26), dl=(-.1, -.7, .6), el=(0, -.7, -.7), pl=(.15, 0, .10, 14, 0), pr=(-.15, 0, -.08, -24, 0), fr='ouverte', fl='ouverte')),
     (.5, dict(b=(.03, -.14, .02), br=(0, 12, 2), t=(4, 27, 2), h=(4, 38, 6), mr=(-.23, .82, .27), ml=(.27, .84, .21))), (1.0, dict(b=(.04, -.12, .0), br=(6, 10, 4), t=(8, 24, 5), h=(16, 34, 12), mr=(-.22, .84, .22), ml=(.28, .85, .20))), (1.5, dict(b=(.0, -.15, -.02), br=(0, 12, 0), t=(0, 28, 0), h=(0, 40, 0), mr=(-.25, .82, .18), ml=(.25, .82, .24))), boucle=True)
clip('Boire', 1.1, (0, dict(mr=(-.24, 1.0, .18))), (.24, dict(b=(0, -.02, 0), t=(6, -4, 0), h=(0, -14, 0), ml=(.14, 1.42, .28), dl=(-.45, .82, .30), el=(-.6, -.2, -.6), cl=(.9, -.3, .2))), (.40, dict(t=(4, -12, 0), h=(0, -32, 0), ml=(.07, 1.62, .22), dl=(-.35, .10, -.95), el=(-.7, .5, .1), cl=(.9, .1, .2))), (.72, dict(t=(4, -13, 0), h=(0, -35, 0), ml=(.07, 1.64, .21))), (.88, dict(t=(0, 0, 0), h=(0, 0, 0), ml=(.26, 1.24, .30), dl=(-.2, .9, .3), el=(-.6, -.3, .4))), (1.1, dict(ml=(.28, .98, .14), dl=(0, -.25, 1), el=(0, -1, -.25), cl=DEF['cl'], b=(0, 0, 0))))
J0 = dict(mr=(-.28, .95, .12), ml=(.28, .95, .12))
VI = dict(b=(0, .46, .0), br=(0, -10, 0), t=(6, -14, 0), h=(0, -20, 0), mr=(-.30, 2.32, .10), dr=(-.1, 1, .1), er=(0, .1, 1), ml=(.36, 2.20, .06), dl=(.1, 1, 0), el=(0, 0, 1), cr=(-.8, .2, .4), cl=(.8, .2, .4), pl=(.12, .40, -.16, 6, 50), pr=(-.12, .46, -.28, -6, 62))
AT = dict(b=(0, -.24, .02), br=(0, 14, 0), t=(0, 12, 0), h=(0, 0, 0), mr=(-.26, 1.16, .22), dr=(.1, .9, .3), er=(0, -.3, .9), ml=(.34, .98, .16), cr=DEF['cr'], cl=DEF['cl'], pl=(.14, 0, .06, 12, 0), pr=(-.14, 0, -.04, -14, 0))
clip('Joie_Saut', 2.0, (0, J0), (.22, dict(b=(0, -.30, .02), br=(0, 20, 0), t=(0, 16, 0), h=(0, 4, 0), mr=(-.38, .80, -.20), ml=(.38, .80, -.20))), (.46, VI), (.60, dict(b=(0, .42, .0))), (.80, AT), (1.02, dict(b=(0, -.30, .02), mr=(-.36, .84, -.10), ml=(.36, .84, -.10))), (1.24, dict(VI, b=(0, .30, 0), br=(10, -8, 0), mr=(-.28, 2.14, .16), ml=(.42, 1.30, .22), dl=(-.1, .8, .5), pl=(.12, .26, -.10, 6, 44), pr=(-.12, .30, -.22, -6, 56))), (1.52, AT), (2.0, dict(J0, b=(0, 0, 0), br=(0, 0, 0), t=(0, 0, 0), dr=DEF['dr'], er=DEF['er'], pl=DEF['pl'], pr=DEF['pr'])))

# ═════════════ MONTURES : le bassin reste à (0, .917, -.05), les pieds pendent dans les étriers
ASSIS = dict(b=(0, 0, 0), br=(0, 6, 0), t=(0, 4, 0), h=(0, 2, 0), pl=(.36, .30, .10, 12, -6), pr=(-.36, .30, .10, -12, -6), mr=(-.08, 1.16, .34), dr=(.55, .8, .2), er=(.3, -.35, .9), ml=(.08, 1.16, .34), dl=(-.55, .8, .2), el=(-.3, -.35, .9), cr=(-.7, -.7, -.3), cl=(.7, -.7, -.3))
clip('Cheval_Repos', 2.4, (0, ASSIS), (1.2, dict(t=(2, 5, 0))), boucle=True, souffle=.7)
clip('Cheval_Pas', 1.2, (0, dict(ASSIS, br=(3, 6, 2))), (.3, dict(b=(0, -.012, .01), t=(-2, 6, -2), mr=(-.08, 1.15, .36), ml=(.08, 1.15, .36))), (.6, dict(b=(0, 0, 0), br=(-3, 6, -2), t=(2, 4, 2), mr=(-.08, 1.16, .34), ml=(.08, 1.16, .34))), (.9, dict(b=(0, -.012, .01), t=(2, 6, 2), mr=(-.08, 1.15, .36), ml=(.08, 1.15, .36))), boucle=True)
GAL = dict(ASSIS, b=(0, .05, .04), br=(0, 22, 0), t=(0, 14, 0), h=(0, 4, 0), pl=(.34, .30, -.02, 10, 8), pr=(-.34, .30, -.02, -10, 8), mr=(-.09, 1.14, .48), ml=(.09, 1.14, .48))
clip('Cheval_Galop', .6, (0, GAL), (.18, dict(b=(0, .10, .07), br=(0, 27, 0), mr=(-.09, 1.13, .55), ml=(.09, 1.13, .55))), (.40, dict(b=(0, .02, .01), br=(0, 19, 0), t=(0, 17, 0), mr=(-.09, 1.12, .43), ml=(.09, 1.12, .43))), boucle=True)
DRA = dict(ASSIS, br=(0, 16, 0), t=(0, 10, 0), h=(0, 0, 0), pl=(.42, .34, -.06, 14, 6), pr=(-.42, .34, -.06, -14, 6), mr=(-.17, 1.10, .46), dr=(.8, .5, .2), ml=(.17, 1.10, .46), dl=(-.8, .5, .2))
clip('Dragon_Assis', 2.4, (0, DRA), (1.2, dict(t=(0, 12, 0))), boucle=True, souffle=.7)
clip('Dragon_Vol', 1.8, (0, dict(DRA, b=(0, .01, .02), br=(0, 24, 0), t=(0, 12, 0), h=(0, -2, 0))), (.6, dict(b=(0, -.02, .0), br=(0, 21, 0), mr=(-.17, 1.08, .45), ml=(.17, 1.08, .45))), (1.2, dict(b=(0, .03, .03), br=(0, 26, 0), mr=(-.17, 1.12, .48), ml=(.17, 1.12, .48))), boucle=True)
clip('Dragon_Pique', 1.0, (0, dict(DRA, b=(0, -.03, .10), br=(0, 50, 0), t=(0, 16, 0), h=(0, 22, 0), pl=(.40, .42, -.26, 12, 26), pr=(-.40, .42, -.26, -12, 26), mr=(-.16, .98, .62), ml=(.16, .98, .62))), (.5, dict(b=(0, -.02, .11), mr=(-.16, .99, .63), ml=(.16, .99, .63))), boucle=True)

# ═════════════ Roulade rapide : le cœur du « Roll » UAL resserré à 0,55 s
def resserre(nom, src, t0, t1, dur):
    T = [pose_clip(src, t0 + (t1 - t0) * (f / IPS) / dur) for f in range(int(round(dur * IPS)) + 1)]
    for J, B in ((J1, B1),):
        a = next(x for x in J['animations'] if x['name'] == src); c = next(c for c in a['channels'] if J['nodes'][c['target']['node']]['name'] == 'pelvis' and c['target']['path'] == 'translation'); s = a['samplers'][c['sampler']]
        g = lambda i, k: np.frombuffer(B, np.float32, J['accessors'][i]['count'] * k, J['bufferViews'][J['accessors'][i]['bufferView']].get('byteOffset', 0) + J['accessors'][i].get('byteOffset', 0)).reshape(-1, k); tt, tv = g(s['input'], 1)[:, 0], g(s['output'], 3)
    tr = [float(np.interp(t0 + (t1 - t0) * (f / IPS) / dur, tt, tv[:, k])) for f in range(len(T)) for k in range(3)]
    CLIPS[nom] = {'n': len(T), 'q': {o: [round(float(x), 5) for p in T for x in p.get(o, LQ[o])] for o in OSS}, 't': tr}
resserre('Roulade_Rapide', 'Roll', .10, 1.12, .6)

if __name__ == '__main__':
    os.makedirs(TMP, exist_ok=True); json.dump({'fps': IPS, 'clips': CLIPS}, open(TMP + '/maison.json', 'w')); print(len(CLIPS), 'clips maison :', ', '.join(CLIPS))
