# Papillon (décor vivant) : quatre ailes peintes, corps velu, antennes en massue.
from betes import *
CORPS, AILEA, AILEB, ANT = range(1, 5)

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .01)); B.os('Corps', (0, .012, .012), (0, -.014, .013), 'Racine'); B.os('AileA.L', (.0022, -.006, .0145), (.045, -.022, .0145), 'Corps'); B.os('AileB.L', (.0022, .003, .0140), (.034, .022, .0140), 'Corps')
    B.loft([(0, .030, .0085), (0, .018, .0110), (0, .006, .0120), (0, .001, .0125), (0, -.006, .0135), (0, -.012, .0135), (0, -.0145, .0135), (0, -.0175, .0135), (0, -.021, .0130)], [.0006, .0024, .0026, .0020, .0036, .0032, .0018, .0027, 0], 'Corps', 8, 14, zone=CORPS, dens=1.5)
    for c in (1,): B.loft([(.0010, -.0195, .0145), (.006, -.031, .021), (.0105, -.040, .024), (.0115, -.0425, .0245)], [.0004, .00035, .0008, 0], 'Corps', 4, 6, zone=ANT, mir=True)
    def eventail(o, a0, a1, prof, bombe):       # secteur : u du bord d'attaque au bord arrière, v de la racine au bord
        def fn(v, u): a = np.radians(a0 + (a1 - a0) * u); r = prof(u) * v; return np.stack([o[0] + np.cos(a) * r, o[1] + np.sin(a) * r, o[2] + bombe * np.sin(math.pi * v) + .0012 * np.sin(u * 14) * v], -1)
        return fn
    B.grille(eventail((.0022, -.005, .0147), -52, 22, lambda u: .056 * (1 - .42 * u**1.6) * (1 + .03 * np.sin(u * 20)) * (1 - .10 * np.exp(-(u / .08)**2)), .0020), 5, 16, 'AileA.L', zone=AILEA, mir=True); B.grille(eventail((.0022, .003, .0140), -6, 86, lambda u: .040 * (.86 + .22 * np.sin(math.pi * u)) * (1 + .05 * np.sin(u * 26)), .0014), 5, 16, 'AileB.L', zone=AILEB, mir=True)
    B.attache.update(torse='Corps', sol='Racine')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 160, 3, 3); T.w = (z == AILEA) | (z == AILEB); y = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); T.y = y; n = np.where(z == AILEA, 7, 6); T.ner = np.abs((y * n) % 1 - .5) * 2
    return (T.w * -.00035 * doux(.80, .98, T.ner) + (z == CORPS) * .0004 * np.sin(T.t * 60 + T.q * 4)).astype(f32)

#                cœur       milieu     bord       taches     corps      type de motif
TEINTES = {'monarque': ('#f7a23c', '#e0641c', '#1f1512', '#fbf3dc', '#1c1614', 0), 'azur': ('#a8d2e6', '#4a86bd', '#1d2c4e', '#eef6f8', '#2a3040', 0), 'citron': ('#f6ea8a', '#e2c63a', '#c98f2a', '#d9742a', '#6a5a38', 1), 'paon': ('#b5451f', '#8a2a18', '#3a221c', '#e9c46a', '#33241e', 2)}
def couleurs(T, te):
    co, mi, bo, ta, cp, ty = TEINTES[te]; z, n = T.zone, len(T.P); un = np.ones((n, 1), f32); v, y = T.t, T.y; q = T.q
    c = mel(hexa(co) * un, hexa(mi), doux(.15, .85, v + q * .12)); e = doux(.74, .82, v + q * .03 + .05 * np.abs(T.ner)) if ty != 1 else doux(.955, .985, v); c = mel(c, hexa(bo), e); c = mel(c, hexa(bo), doux(.86, .97, T.ner) * (.85 if ty == 0 else .30)); pt_ = np.hypot((v - .90) * 1.0, ((y * 7) % 1 - .5) * .16) if ty == 0 else np.full(n, 9.); c = mel(c, hexa(ta), doux(.030, .020, pt_))
    if ty == 1: c = mel(c, hexa(ta), doux(.045, .030, np.hypot(v - .55, (y - .5) * .7)))
    if ty == 2: r = np.hypot((v - .64) * 1.0, (y - np.where(z == AILEA, .16, .42)) * .85); c = mel(c, hexa(ta), doux(.19, .17, r)); c = mel(c, hexa('#241a1c'), doux(.145, .13, r)); c = mel(c, hexa('#4f86b4'), doux(.10, .07, r)); c = mel(c, hexa('#e8f0f0'), doux(.03, .02, r))
    c = mel(c, hexa(bo), doux(.10, .0, v) * .7); c = liste(z == CORPS, mel(hexa(cp) * un, hexa(co), doux(.55, .85, T.t) * doux(.9, .7, T.t) * .45 + q * .2), c); c = liste(z == ANT, hexa(cp), c); c = c * (1 + .10 * q)[:, None]; return dict(col=c, rug=np.full(n, .75, f32))

def clips(B):
    def ailes(p, a, d=.0): [p.r('AileA.' + c, 0, -a * s_, 0).r('AileB.' + c, 0, -(a - d) * s_, 0) for c, s_ in (('L', 1), ('R', -1))]
    def vol(p, t, k):                # quatre battements inégaux, vol en dents de scie
        ph = 2 * math.pi * (4 * k + .06 * S(k)); a = 26 + 56 * math.cos(ph); ailes(p, a, 10 * math.cos(ph - .7)); p.l('Corps', .006 * S(k), 0, .010 * math.sin(ph - 1.9) + .012 * S(k, .2)); p.r('Corps', -18 + 9 * math.sin(ph), 8 * S(k), 10 * S(k, .3))
    B.clips['vol'] = (.50, vol)
    def repos(p, t, k): ailes(p, C(k, (0, 80), (.22, 20), (.34, 34), (.46, 12), (.62, 80), (.80, 84), (1, 80)), 4); p.r('Corps', 0, 0, 5 * S(k))
    B.clips['repos'] = (3.6, repos)

FICHE = dict(alias={'marche': 'vol', 'course': 'vol', 'sprint': 'vol'}, height=.03, allures={'marche': .8, 'course': 2.2}, dossier='faune', texture=512, ao=.01, double=True, sol=False)
