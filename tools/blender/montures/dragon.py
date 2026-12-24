# Dragon-monture d'Ambrelune : la charpente élancée de dragon_forme, sa sellerie, ses quatre robes et ses allures.
from dragon_forme import *
from harnais import *
G = MONTURE
SELLE = -1.02
VUES = [(35, 14), (90, 2), (0, 5), (150, 22), (-60, 50), (90, 88), (90, 4, (0, -3.0, 2.8), 2.0), (40, 20, (0, -1.1, 1.8), 2.4), (90, 5, (0, .1, 1.1), 2.4)]
FICHE = dict(texture=1024, height=3.55, allures={'marche': 1.4, 'course': 6.8, 'vol': 42, 'plane': 42, 'pique': 62},
             alias={'sprint': 'course', 'dragon_sol': 'repos', 'dragon_vol': 'vol', 'rugit': 'rugissement', 'cri': 'rugissement', 'apparait': 'atterrissage', 'surplace': 'freinage'})

def sellerie(B, E):
    surf = Surface(B.peau); xs = lambda y: float(np.interp(y, E.C[:, 1], E.C[:, 2])); top = lambda y: E.dessus(y=y)[0][2]; os_ = 'selle'
    B.os(os_, (0, SELLE, top(SELLE) + .20), (0, SELLE - .3, top(SELLE) + .20), 'Thorax')
    drape(B, surf, xs, 0, 84, -1.50, -.60, 11, 9, .010, TAPIS, lambda v: .90 + .12 * math.cos(2 * math.pi * v) - .20 * abs(2 * v - 1)**6, dens=.95)          # tapis
    drape(B, surf, xs, 10, 62, -1.27, -.76, 7, 6, .034, CUIR, lambda v: 1 - .28 * abs(2 * v - 1)**3, epaisseur=.020)                                                   # quartiers
    h = siege(B, lambda y: top(y) + .012, SELLE - .33, SELLE + .36, os_, faces=270); B.sq[os_] = (np.array([0, SELLE, h + .105]), np.array([0, SELLE - .3, h + .105]), 'Thorax'); b = np.array([0, SELLE, h + .105])
    # poignées de corne sous les mains du cavalier, étriers sous ses semelles
    m = b + [.118, -.375, .225]; B.loft([(.055, SELLE - .33, top(SELLE - .33) + .08), (.085, SELLE - .40, m[2] - .14), m + [-.004, -.004, -.04], m + [.024, -.010, .055]], [.026, .021, .019, .021], os_, 8, 10, zone=CUIR, mir=True); B.boule(m + [.027, -.012, .068], (.027,) * 3, os_, 7, 5, zone=LAITON, mir=True)
    B.boule((.060, SELLE - .36, top(SELLE - .36) + .105), (.038, .038, .030), os_, 8, 5, zone=LAITON, mir=True); etrier(B, (.36, SELLE + .01, h - .10), b + [.42, -.01, -.577], os_)
    # collier et sangle devant les épaules
    for y, pl, l in ((-1.52, .42, .085), (-.93, .16, .075)):
        c = np.array([0, y, xs(y)]); Q, n, _ = sangle(B, surf, c, (pl, 0), l); w = surf.poids(Q); at = lambda i: {k: v[i] for k, v in w.items()}
        if pl > .3: medaille(B, Q[-1] + [0, -.035, .035], (0, -.92, -.40), (0, 0, 1), .105, at(-1), n=11, dens=1.4); [medaille(B, Q[i] + n[i] * .010, n[i], (0, 0, 1), .034, at(i), n=5, mir=True) for i in (13, 16, 18)]
        else: medaille(B, Q[9] + n[9] * .010, n[9], (0, 0, 1), .046, at(9), n=8, mir=True)
    # couverture roulée derrière le troussequin
    y = SELLE + .47; z = top(y) + .085; B.loft([(0, y, z), (.13, y, z + .002), (.24, y + .005, z - .012), (.285, y + .005, z - .02), (.29, y + .005, z - .02)], [.078, .078, .076, .070, 0], os_, 10, 8, zone=TAPIS, mir=True, haut=(0, 0, 1), dens=.8)
    B.loft_exact([(.128, y, z), (.158, y, z)], [.084, .084], os_, 10, zone=CUIR, mir=True, haut=(0, 0, 1))

def construire(B):
    squelette(B, G); E = B.echine = Echine(G); corps(B, G, E); tete(B, G); pattes_doigts(B, G); aile(B, G, E); voile_crete(B, E, G, .12, 1.45, 8, lambda q: .10 + .24 * math.sin(math.pi * min(1, q * 1.15 + .02))**.8)
    n = 15; s0 = np.interp(-.20, E.C[:, 1], E.s); s1 = E.s[-1] - .95
    lames(B, E, G, [(s0 + (s1 - s0) * i / (n - 1), .20 + .08 * math.sin(math.pi * i / (n - 1)) - .08 * i / n, .15 - .07 * i / n) for i in range(n)]); queue_fine(B, E, G); gouvernail(B, E, G); sellerie(B, E)
    L, _ = L_tete(G); c = G['tete']['cornes'][0]                                  # bagues de laiton sur les grandes cornes
    for q, r in ((.20, .053), (.34, .047)): p = catmull(np.array([L(*x) for x in c[0]]), 30)[0]; i = int(q * 29); t = norm(p[i + 1] - p[i - 1]); B.loft_exact([p[i] - t * .022, p[i] - t * .012, p[i] + t * .012, p[i] + t * .022], [r * 1.0, r * 1.18, r * 1.18, r], 'Tete', 8, zone=LAITON, mir=True)

from dragon_peinture import *
from dragon_anim import *
COM = dict(corne=('#3a2c22', '#d8c197'), tapis=('#8a2b22', '#d8ae5a'))
TEINTES = {
    'bronze': dict(COM, dos='#3d2313', flanc='#8e5526', clair='#dca254', ventre='#e9c98c', ventre2='#b07c44', motif='#28170f', accent='#ffd98a', memb=('#5a2413', '#b8521f', '#f0a04a'), veine='#4a1a0e', oeil=('#ffe27a', '#d8661a')),
    'vert': dict(COM, dos='#16351f', flanc='#3f7a37', clair='#b8cf6a', ventre='#d9cf95', ventre2='#8d9350', motif='#0f2418', accent='#e6e08a', memb=('#1f3d22', '#6d8a2e', '#d3c257'), veine='#1b2f16', oeil=('#ffd35a', '#c8791c'), corne=('#2f2a1e', '#cdbb8b'), tapis=('#5b3a1f', '#d8ae5a')),
    'givre': dict(COM, dos='#3b5a78', flanc='#86a9bf', clair='#eef7fa', ventre='#f1efe4', ventre2='#a9bcc6', motif='#2c4763', accent='#ffffff', memb=('#3f6486', '#7fb0cc', '#d8eef2'), veine='#345573', oeil=('#d6f6ff', '#3f8fc4'), corne=('#51606c', '#eaf0ee'), tapis=('#27405a', '#d9d3bf'), griffe='#8f9aa0'),
    'noir': dict(COM, dos='#17161a', flanc='#37343a', clair='#8d8580', ventre='#7a6a5c', ventre2='#453c39', motif='#0e0d11', accent='#c06a3a', memb=('#2a0f12', '#7a1f1c', '#c6502c'), veine='#1c0a0d', oeil=('#ffb04a', '#c8281a'), corne=('#1b181a', '#8f8272'), tapis=('#3a3a40', '#c9963f'), ombre='#2b2a3c')}
def relief(T): return relief_dragon(T, G)
def couleurs(T, te): return couleurs_dragon(T, G, TEINTES[te])
def clips(B):
    B.attache.update(tete='Tete', torse='Thorax', bouche='Machoire', dos='selle', sol='Racine', main_d='Main.R', main_g='Main.L', aile_d='D13.R', aile_g='D13.L', queue='Queue9'); clips_communs(B, G)
