# Mimic : coffre de bois ferré qui se lève sur quatre pattes, gueule de crocs, langue articulée, pièces d'or en appât.
from betes import *
BOIS, FER, CHAIR, DENT, LANGUE, OEIL, OR, PATTE, GRIFFE = range(1, 10)
Z0, HB, LX, LY = .32, .46, .55, .36            # dessous de la caisse, hauteur, demi-largeur, demi-profondeur
CH = np.array([0, LY, Z0 + HB + .02]); OUV = 42; RO = rot((1, 0, 0), -OUV)      # charnière, ouverture du couvercle dans la pose de liaison

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .2)); B.os('Caisse', (0, 0, Z0 + .20), (0, 0, Z0 + .45), 'Racine')
    rng = np.random.default_rng(12); Z1 = Z0 + HB
    def boite(c, d, os_='Caisse', R=None, ch=.012, **k): return B.boite(c, d, os_, R=R, ch=ch, **k)
    # caisse : trois rangs de planches par face, fond, ferrures
    for i in range(3):
        z = Z0 + HB * (i + .5) / 3
        for s_ in (-1, 1):
            boite((rng.uniform(-.004, .004), s_ * (LY - .025) + rng.uniform(-.006, .006), z), (LX * 2 - .04, .05, HB / 3 - .008), zone=BOIS); boite((s_ * (LX - .025) + rng.uniform(-.006, .006), 0, z), (.05, LY * 2 - .06, HB / 3 - .008), zone=BOIS)
    boite((0, 0, Z0 + .02), (LX * 2 - .06, LY * 2 - .06, .04), zone=BOIS)
    for sx in (-1, 1):
        for sy in (-1, 1): boite((sx * (LX - .025), sy * (LY - .025), Z0 + HB / 2), (.10, .10, HB + .02), zone=FER, ch=.018)
        boite((sx * .26, -LY - .006, Z0 + HB / 2), (.075, .034, HB + .012), zone=FER); boite((sx * .26, LY + .006, Z0 + HB / 2), (.075, .034, HB + .012), zone=FER)
        boite((sx * (LX + .002), 0, Z1 - .02), (.036, LY * 2 - .05, .055), zone=FER); boite((sx * (LX + .002), 0, Z0 + .03), (.036, LY * 2 - .05, .055), zone=FER)
        B.loft([(sx * (LX + .01), -.11, Z0 + .29), (sx * (LX + .055), -.10, Z0 + .24), (sx * (LX + .065), 0, Z0 + .19), (sx * (LX + .055), .10, Z0 + .24), (sx * (LX + .01), .11, Z0 + .29)], [.017] * 5, 'Caisse', 7, 12, zone=FER, haut=(1, 0, 0))      # poignées
    for sy in (-1, 1): boite((0, sy * (LY + .002), Z1 - .02), (LX * 2 - .05, .036, .055), zone=FER); boite((0, sy * (LY + .002), Z0 + .03), (LX * 2 - .05, .036, .055), zone=FER)
    for sx in (-1, 1):
        for z in (Z0 + .10, Z0 + .23, Z0 + .36): B.boule((sx * .26, -LY - .025, z), (.016, .012, .016), 'Caisse', 7, 4, zone=FER)
        for z in (Z0 + .07, Z0 + .39): B.boule((sx * (LX - .02), -LY - .028, z), (.016, .012, .016), 'Caisse', 7, 4, zone=FER)
    # couvercle construit fermé puis basculé
    B.os('Couvercle', CH, CH + RO @ np.array([0, -LY * 2, .15]), 'Caisse'); n0 = len(B.parts); L = 'Couvercle'; zc = Z1 + .03
    for i in range(6):
        a = math.radians(-75 + 30 * i); boite((rng.uniform(-.005, .005), math.sin(a) * (LY - .025), zc + math.cos(a) * .285), (LX * 2 - .04, .205 - .02 * abs(math.cos(a)), .045), L, R=rot((1, 0, 0), -math.degrees(a)) , zone=BOIS)
    for sx in (-1, 1): B.grille(lambda u, v, sx=sx: np.stack([np.full(u.shape, sx * (LX - .03)), np.cos(v * math.pi) * (LY - .03) * u * -sx, zc + np.sin(v * math.pi) * .28 * u], -1), 4, 11, L, ep=.04, zone=BOIS)
    for x, l in ((-.26, .075), (.26, .075), (-LX + .03, .075), (LX - .03, .075)):
        B.grille(lambda u, v, x=x, l=l: np.stack([x + (u - .5) * l, -np.cos(v * math.pi) * (LY + .018), zc - .02 + np.sin(v * math.pi) * .345], -1), 4, 17, L, ep=.030, zone=FER)
        for q in (.16, .34, .5, .66, .84): B.boule((x, -math.cos(q * math.pi) * (LY + .022), zc - .02 + math.sin(q * math.pi) * .350), (.015, .015, .015), L, 7, 4, zone=FER)
    for sy in (-1, 1): boite((0, sy * (LY + .004), zc - .008), (LX * 2 - .04, .036, .055), L, zone=FER)
    for sx in (-1, 1): boite((sx * (LX - .002), 0, zc - .008), (.036, LY * 2 - .04, .055), L, zone=FER)
    boite((0, -LY - .030, zc - .045), (.17, .036, .19), L, zone=FER, ch=.016, k=2)
    # chair du palais, yeux, dents du haut
    B.grille(lambda u, v: np.stack([(u - .5) * (LX * 2 - .12), (.5 - v) * (LY * 2 - .10), zc - .012 + .16 * np.sin(math.pi * u)**.6 * np.sin(math.pi * v)**.6], -1), 13, 9, L, zone=CHAIR, dens=.8)
    for sx in (-1, 1): B.boule((sx * .17, -.02, zc + .115), (.075, .060, .060), L, 14, 9, zone=OEIL, dens=1.5); B.boule((sx * .17, .02, zc + .135), (.105, .090, .075), L, 12, 7, zone=CHAIR)
    def gencive(o, z, s_): 
        for a, b in (((-LX + .06, -LY + .06), (LX - .06, -LY + .06)), ((-LX + .06, -LY + .06), (-LX + .06, LY - .08)), ((LX - .06, -LY + .06), (LX - .06, LY - .08))):
            B.loft([(*a, z), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + .012 * s_), (*b, z)], [(.050, .040)] * 3, o, 8, 14, zone=CHAIR, haut=(0, 0, s_), sec=lambda an, t: 1 + .14 * np.sin(t * 44))
    def crocs(o, z, s_, dec):
        n = 8
        for i in range(n):
            x = -LX + .10 + (i + dec) * (2 * LX - .20) / n; h = (.17 if i in (1, 6) else .10 + .04 * rng.random()); B.griffe((x, -LY + .055, z), (x + rng.uniform(-.012, .012), -LY + .035, z + s_ * h), (0, -.014, 0), (.034, .028), o, 7, 4, zone=DENT)
        for sx in (-1, 1):
            for i in range(4): y = -LY + .16 + (i + dec * .8) * .13; h = .075 + .05 * rng.random(); B.griffe((sx * (LX - .06), y, z), (sx * (LX - .045), y, z + s_ * h), (sx * .010, 0, 0), .026, o, 6, 4, zone=DENT)
    gencive(L, zc + .002, -1); crocs(L, zc, -1, .25)
    for p in B.parts[n0:]: p['V'] = (p['V'] - CH) @ RO.T + CH
    # intérieur du bas : gencives, plancher de chair, pièces, langue
    gencive('Caisse', Z1 - .015, 1); crocs('Caisse', Z1 + .005, 1, .75)
    B.grille(lambda u, v: np.stack([(u - .5) * (LX * 2 - .12), (v - .5) * (LY * 2 - .10), Z1 - .04 - .17 * np.sin(math.pi * u)**.7 * np.sin(math.pi * v)**.7 + .015 * np.sin(u * 17) * np.sin(v * 13)], -1), 15, 11, 'Caisse', zone=CHAIR, dens=.8)
    lg = B.chaine('L', [(0, .12, Z1 - .13), (0, -.08, Z1 - .02), (0, -.27, Z1 + .085), (0, -.45, Z1 + .045), (0, -.555, Z1 - .11), (0, -.60, Z1 - .29), (0, -.66, Z1 - .42)], 'Caisse')
    B.loft([(0, .16, Z1 - .15), (0, -.08, Z1 - .02), (0, -.27, Z1 + .085), (0, -.45, Z1 + .045), (0, -.555, Z1 - .11), (0, -.60, Z1 - .29), (0, -.66, Z1 - .43)], [(.12, .05), (.125, .050), (.115, .042), (.105, .036), (.095, .032), (.075, .026), (.012, .008)], lg, 14, 25, zone=LANGUE, flou=.06, sec=lambda a, t: 1 - .22 * np.exp(-(np.sin(a) / .25)**2) * (np.cos(a) > 0), dens=1.1)
    for i in range(15):
        x, y = rng.uniform(-.40, .40), rng.uniform(-.22, .22); x += .16 * np.sign(x) * (abs(x) < .16); c = np.array([x, y, Z1 - .10 + rng.uniform(0, .05)]); d = norm([rng.normal() * .5, rng.normal() * .5, 1]); B.loft([c - d * .006, c + d * .006], [.036, .036], 'Caisse', 12, 2, zone=OR, haut=(1, 0, 0), dens=1.2)
    # pattes trapues à trois griffes
    for nm, sy in (('PA', -1), ('PB', 1)):
        h, g, c, f = (.40, sy * .22, Z0 + .06), (.63, sy * .37, Z0 + .11), (.63, sy * .43, .10), (.655, sy * .43 - .115, .035); B.patte(nm, h, g, c, f, (.095, .072, .052, .045), 'Caisse', PATTE, 10, 7, 0, haut=(0, 0, 1), bosse=1.2)
        for dx in (-.045, 0, .045): B.griffe((.65 + dx, sy * .43 - .10, .045), (.655 + dx * 1.6, sy * .43 - .215, .0), (0, -.01, .025), .022, f'{nm}c.L', 6, 5, zone=GRIFFE, mir=True)
        B.griffe((.625, sy * .43 + .02, .06), (.62, sy * .43 + .10, .0), (0, .01, .02), .018, f'{nm}c.L', 6, 4, zone=GRIFFE, mir=True)
    for p in B.parts: p['fantome'] = p['at']['zone'][0] in (PATTE, GRIFFE)      # rentrées au repos : elles ne doivent pas noircir la caisse
    B.attache.update(tete='Couvercle', torse='Caisse', bouche='L2', dos='Couvercle', sol='Racine', main_d='PAc.R', main_g='PAc.L', arme_bout='L6')

def relief(T):
    P, z = T.P, T.zone; Q = P.copy(); couv = (P[:, 2] > Z0 + HB + .03) & ((z == BOIS) | (z == FER)); Q = np.where(couv[:, None], (P - CH) @ RO + CH, P).astype(f32); T.Q = Q; T.q = fbm(Q, 9, 4, 3)
    # veines du bois le long de X (ou de Y sur les côtés), nœuds, fentes, coups
    bo = (z == BOIS); cote = np.abs(T.N[:, 0]) > .7; L = np.where(cote, Q[:, 1], Q[:, 0]); H = np.where(cote, Q[:, 0], Q[:, 1]) + Q[:, 2] * 1.7; w = np.stack([L * 1.6, H * 26, T.rnd * 40], 1).astype(f32); d1, _, no = cellules(np.stack([L, Q[:, 2] + H * .3, T.rnd * 9], 1).astype(f32), 4.2, 8); noe = doux(.20, .02, d1) * (no > .62)
    v = bruit(w + noe[:, None] * 2.2, 1, 1) * .6 + bruit(w * np.array([1, 2.6, 1], f32) + noe[:, None] * 3, 1, 2) * .4; T.veine, T.noeud = v, noe; T.fente = doux(.05, .0, np.abs(bruit(w * np.array([.7, .5, 1], f32), 1, 6))) * doux(.1, .5, T.q + .2); T.coup = doux(.36, .55, bruit(Q, 34, 9))
    h = bo * (.0032 * v - .006 * T.fente - .004 * noe - .0018 * T.coup + .003 * T.q); f = z == FER; T.martele = cellules(Q, 34, 5)[0]; h += f * (.0028 * T.martele + .0022 * T.q)
    c = (z == CHAIR) | (z == LANGUE); h += c * (.006 * T.q + .003 * np.sin(np.hypot(P[:, 0], P[:, 1]) * 80 + T.q * 5) * (z == CHAIR) + .0022 * cellules(P, 85, 5)[0] * (z == LANGUE)); pa = z == PATTE; T.ec = T.tuiles(pa, np.tile(np.array([0, -.2, -1], f32), (len(P), 1)), .055, .045, .030, 'ecaille', 4, .3, .1); h += pa * (.0045 * T.ec[1])
    return (h + (z == OR) * .003 * doux(.8, .6, T.bord)).astype(f32)

#             bois sombre, moyen, clair,   fer sombre, clair,  liseré,    chair,     chair fond, œil,       patte sombre, claire
TEINTES = {'chene':  ('#3a2214', '#7a4b28', '#b98349', '#2b2d2f', '#6f7270', '#b98a45', '#8e3440', '#30101a', '#ffc23a', '#3d1f28', '#8a4a4c'),
           'dore':   ('#2a1418', '#5c2424', '#94483a', '#5e3c14', '#c9963f', '#f3d585', '#5c3a6a', '#1e0f28', '#8ff0c0', '#2c2036', '#6e5076'),
           'moisi':  ('#23261c', '#4c5236', '#87895a', '#3a2c22', '#80583a', '#a87848', '#5f6a34', '#1e2412', '#ff6a3a', '#28301c', '#66703e')}
def couleurs(T, te):
    b0, b1, b2, f0, f1, lis, ch, chf, oe, p0, p1 = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q; un = np.ones((n, 1), f32)
    c = mel(hexa(b1) * un, hexa(b0), doux(.0, -.7, T.veine) * .75 + T.noeud * .8 + (T.rnd - .5) * .55); c = mel(c, hexa(b2), doux(.1, .8, T.veine) * .55 + doux(.5, 1., T.bord) * .45 * doux(-.4, .3, q)); c = c * (1 - .6 * T.fente)[:, None] * (1 - .25 * T.coup)[:, None]
    f = z == FER; bo = doux(.35, 1., T.bord); fc = mel(mel(hexa(f0) * un, hexa(f1), .35 + q * .5 + T.martele * .35), hexa(lis), bo * doux(-.35, .35, q) * .75); rouille = doux(.15, .55, bruit(T.Q, 7, 12)) * .5; fc = mel(fc, hexa('#6e3a1c'), rouille * (te != 'dore')); c = liste(f, fc, c)
    ser = f & (np.abs(T.Q[:, 0]) < .09) & (T.Q[:, 1] < -LY - .02) & (T.Q[:, 2] > Z0 + HB - .15); zz = Z0 + HB - .015; tr = np.maximum(doux(.020, .016, np.hypot(T.Q[:, 0], T.Q[:, 2] - zz)), doux(.009, .006, np.abs(T.Q[:, 0])) * (T.Q[:, 2] < zz) * (T.Q[:, 2] > zz - .055)) * ser; an = doux(.007, .002, np.abs(np.hypot(T.Q[:, 0], T.Q[:, 2] - zz) - .040)) * ser; c = mel(mel(c, hexa(lis), an * .8), hexa('#120a0a'), tr)
    g = z == CHAIR; pr = np.where(P[:, 2] < Z0 + HB + .05, doux(Z0 + HB - .04, Z0 + HB - .20, P[:, 2]), .35); c = liste(g, mel(mel(hexa(ch) * un, hexa(chf), pr * .85 + q * .3), hexa('#d88a80'), doux(.2, .6, q) * .35), c)
    l = z == LANGUE; c = liste(l, mel(mel(hexa(ch) * 1.25 * un, hexa(chf), doux(.028, .0, np.abs(P[:, 0])) * .55 * (T.ca > 0) + doux(.35, .0, T.t) * .8), hexa('#f0a090'), doux(.55, 1., T.t) * .45 + q * .15), c)
    c = liste(z == DENT, mel(mel(hexa('#7a5230') * un, hexa('#dfcb9c'), doux(.0, .35, T.t)), hexa('#fbf3da'), doux(.45, 1, T.t)), c); c = liste(z == GRIFFE, mel(hexa('#1d1716') * un, hexa('#a99574'), doux(.25, 1, T.t)), c)
    pa = z == PATTE; _, u, v, al = T.ec; c = liste(pa, mel(hexa(p0) * un, hexa(p1), .25 + .55 * u + (al - .5) * .5 + q * .3), c); c = liste(z == OR, mel(hexa('#8a5a1c') * un, hexa('#f2c65a'), .55 + q * .4 + .25 * T.N[:, 2]), c); c = finir(T, c, T.h, .010, 1.0)
    o = z == OEIL; av = RO @ np.array([0, -.80, -.60]); r = np.arccos(np.clip(T.N @ norm(av).astype(f32), -1, 1)); ir = mel(hexa(oe) * un, hexa(oe) * .35, doux(.30, .75, r)); lat = np.abs(T.N[:, 0]); ir = ir * (1 - .95 * doux(.16, .10, lat) * doux(.62, .5, r))[:, None]; ir = mel(ir, hexa('#c9a58a') * .55, doux(.78, .95, r)); c = liste(o, ir, c)
    emi = np.where(o[:, None], ir * (.75 * doux(.95, .75, r))[:, None], 0) + hexa(oe) * (tr * .35)[:, None] + np.where((z == OR)[:, None], hexa('#ffb840') * .05, 0)
    return dict(col=c, emi=emi.astype(f32), rug=np.where(f, .46 + .2 * q + .2 * rouille, np.where(l | o, .25, np.where(g, .36, np.where(z == OR, .30, np.where(z == DENT, .42, .80))))).astype(f32), metal=(f * .75 * (1 - rouille) + (z == OR) * .95).astype(f32))

def clips(B):
    PT = Pattes(B, {'PA.L': 0, 'PB.R': .05, 'PA.R': .5, 'PB.L': .55}); BAS = -Z0 + .005
    def couv(p, a): p.r('Couvercle', -a + OUV)                    # a = ouverture réelle en degrés (0 = fermé)
    def langue(p, a=0, l=0, r=0.0):                               # a > 0 : se lève ; r = rentrée dans la gueule
        for i in range(1, 7): p.r(f'L{i}', -a * (.4 + .12 * i), 0, l * (.3 + .15 * i))
        if r > 0: p.s('L1', 1 - .55 * r, 1 - .8 * r, 1 - .5 * r); p.l('L1', 0, .10 * r, -.10 * r); p.r('L2', 12 * r).r('L3', 10 * r)
    def cache(p, e):                                              # e = 1 : pattes rentrées sous la caisse posée au sol
        for n in PT.n:
            if e > .985: p.s(PT.os(n, 'a'), .02, .02, .02); s_ = 1 if n[-1] == 'L' else -1; p.l(PT.os(n, 'a'), -.10 * s_, 0, .05)
            else: d = PT.ch[n]; PT.pose(p, n, (-d.x * .12 * e, 0, 0)); g = 1 - .35 * e
    def repos(p, t, k):                                           # coffre innocent… jusqu'à ce que le couvercle frémisse
        p.l('Caisse', 0, 0, BAS); a = C(t, (0, 0), (2.4, 0), (2.7, 11), (3.3, 9), (3.45, 12), (3.62, 0, 'a'), (3.70, 2.5, 'v'), (3.8, 0, 'a'), (5.2, 0)); couv(p, a); langue(p, 0, 0, 1); cache(p, 1); p.r('Caisse', 0, .8 * math.sin(t * 40) * doux(2.3, 2.6, t) * doux(3.6, 3.3, t))
    B.clips['repos'] = (5.2, repos)
    def marche(p, t, k): p.l('Caisse', .02 * S(k), 0, -.02 + .035 * S(k, .1, 2)); p.r('Caisse', 2 * S(k, 0, 2), 6 * S(k), 5 * S(k, .1)); couv(p, 24 + 9 * S(k, .2, 2)); langue(p, 5 * S(k, .1, 2), 9 * S(k)); PT.allure(p, k, .42, .15, .60, 0, 14)
    B.clips['marche'] = (.80, marche)
    def course(p, t, k):                                          # bonds de grenouille, couvercle qui claque
        h = .5 - .5 * math.cos(2 * math.pi * k); p.l('Caisse', 0, 0, .20 * h - .07); p.r('Caisse', 15 * S(k, .05), 0, 0); couv(p, 20 + 32 * h); langue(p, 26 * S(k, -.12), 6 * S(k))
        for n in PT.n:
            av = n[1] == 'A'; f = (k + (.0 if av else .16)) % 1; e = math.sin(math.pi * doux(.18, .92, f)); PT.pose(p, n, (0, (-.24 if av else .22) * math.cos(2 * math.pi * f), .26 * e), Quaternion((1, 0, 0), math.radians(30 * math.sin(2 * math.pi * f))))
    B.clips['course'] = (.50, course)
    def morsure(p, t, k):                                         # se cabre gueule béante, s'abat, claque
        e = C(t, (0, 0), (.34, 1), (.46, -1, 'a'), (.60, -.8), (.95, 0)); r, a = max(e, 0), max(-e, 0); p.l('Caisse', 0, .16 * r - .30 * a, .12 * r - .06 * a); p.r('Caisse', -24 * r + 16 * a); couv(p, C(t, (0, 22), (.32, 78), (.43, 84), (.485, 1, 'a'), (.54, 9, 'v'), (.60, 2, 'a'), (.95, 22))); langue(p, 18 * r - 10 * a, 0, .7 * a); PT.plante(p, PAL=(0, -.16 * a, .13 * r), PAR=(0, -.16 * a, .13 * r))
    B.clips['attaque1'] = (.95, morsure)
    def fouet(p, t, k):                                           # la langue s'enroule en arrière puis fouette loin devant
        e = C(t, (0, 0), (.42, 1), (.53, -1, 'a'), (.70, -.9), (1.15, 0)); r, a = max(e, 0), max(-e, 0); p.l('Caisse', 0, .10 * r - .12 * a, -.04 * r); p.r('Caisse', -8 * r + 9 * a, 0, -12 * r + 12 * a); couv(p, C(t, (0, 22), (.40, 58), (.8, 62), (1.15, 22))); PT.plante(p)
        g = 1 + .9 * a; [p.r(f'L{i}', C(t, (0, 0), (.42, -34), (.42 + .02 * i, -20), (.53 + .012 * i, -16 if i < 3 else -13 if i < 6 else -6, 'a'), (.75, -12), (1.15, 0)), 0, C(t, (0, 0), (.42, -14), (.53 + .015 * i, 9, 'a'), (.8, 5), (1.15, 0))) for i in range(1, 7)]; p.s('L3', 1, g, 1)
    B.clips['attaque2'] = (1.15, fouet)
    def crache(p, t, k):                                          # secoue la caisse et crache une gerbe d'or
        e = C(t, (0, 0), (.55, 1), (.66, -1, 'a'), (.90, -.8), (1.3, 0)); r, a = max(e, 0), max(-e, 0); v = math.sin(t * 50) * r; p.l('Caisse', .008 * v, .12 * r - .16 * a, -.13 * r + .10 * a); p.r('Caisse', 12 * r - 20 * a, 1.6 * v); couv(p, C(t, (0, 22), (.50, 2), (.58, 1), (.67, 88, 'v'), (.95, 74), (1.3, 22))); langue(p, 20 * a, 4 * v, .8 * r); PT.plante(p)
    B.clips['jette'] = (1.3, crache)
    def rugit(p, t, k): e = C(t, (0, 0), (.28, -.6), (.48, 1, 'v'), (1.25, 1), (1.6, 0)); v = math.sin(t * 46) * max(e, 0); p.l('Caisse', 0, 0, .10 * e); p.r('Caisse', -13 * e + v, 1.5 * v); couv(p, C(t, (0, 22), (.28, 3), (.48, 80, 'v'), (1.25, 72), (1.6, 22)) + 3 * v); langue(p, 20 * max(e, 0) + 4 * v, 9 * math.sin(t * 13) * max(e, 0), .5 * max(-e, 0)); PT.plante(p, PAL=(.05 * max(e, 0), 0, 0), PAR=(-.05 * max(e, 0), 0, 0))
    B.clips['rugit'] = (1.6, rugit)
    def touche(p, t, k): e = C(t, (0, 0), (.07, 1, 'v'), (.48, 0)); p.l('Caisse', 0, .12 * e, -.05 * e); p.r('Caisse', -13 * e, 7 * e, 5 * e); couv(p, 22 + 32 * e); langue(p, 24 * e, 12 * e); PT.plante(p)
    B.clips['touche'] = (.48, touche)
    def mort(p, t, k):                                            # chancelle, s'écrase, couvercle ouvert, langue étalée
        z = C(t, (0, 0), (.25, .10, 'v'), (.62, BAS, 'a'), (.70, BAS + .05, 'v'), (.80, BAS, 'a')); p.l('Caisse', 0, C(t, (0, 0), (.62, .06)), z); p.r('Caisse', C(t, (0, 0), (.25, -16, 'v'), (.62, 5, 'a'), (.71, -3, 'v'), (.80, 0, 'a')), C(t, (0, 0), (.25, 5), (.62, -3), (.8, 0)), C(t, (0, 0), (.62, 9))); couv(p, C(t, (0, 22), (.25, 70, 'v'), (.62, 40, 'a'), (.72, 88, 'v'), (.95, 104, 'a'), (1.05, 98), (1.15, 102)))
        f = doux(.45, .95, t); [p.r(f'L{i}', (-3, -4, -6, 8, 22, 22)[i - 1] * -f + C(t, (0, 0), (.3, -18), (.6, 0)), 0, (0, 5, 8, 10, 14, 10)[i - 1] * f) for i in range(1, 7)]
        for n in PT.n: d = PT.ch[n]; s_ = 1 if d.x > 0 else -1; PT.pose(p, n, (.16 * f * s_, .05 * f * (1 if d.y > 0 else -1), .0), Quaternion((0, 1, 0), math.radians(24 * f * s_)))
    B.clips['mort'] = (1.5, mort)
    def etourdi(p, t, k): p.l('Caisse', .04 * S(k), 0, -.12 + .015 * S(k, 0, 2)); p.r('Caisse', 4, 7 * S(k), 7 * S(k, .2)); couv(p, 46 + 9 * S(k, .1, 2)); langue(p, -4, 14 * S(k, .1)); PT.plante(p)
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):                                        # le coffre tremble, puis bondit sur ses pattes en hurlant
        e = C(t, (0, 1), (.62, 1), (.80, 0, 'v')); z = C(t, (0, 0), (.62, 0), (.82, .30, 'v'), (1.0, 0, 'a'), (1.08, -.08, 'v'), (1.35, 0)); v = math.sin(t * 60) * doux(.05, .3, t) * doux(.66, .58, t); p.l('Caisse', 0, 0, BAS * e + z); p.r('Caisse', C(t, (0, 0), (.62, 0), (.82, -20, 'v'), (1.05, 6, 'a'), (1.4, 0)), 3 * v); couv(p, C(t, (0, 0), (.45, 4), (.60, 2), (.78, 84, 'v'), (1.2, 60), (1.7, 22)) + 2 * abs(v)); langue(p, C(t, (0, 0), (.62, 0), (.82, 30), (1.2, 6), (1.7, 0)), 8 * math.sin(t * 15) * (t > .7) * doux(1.6, 1.2, t), e)
        if e > .985: cache(p, 1)
        else: [PT.pose(p, n, (0, 0, max(0, z) * .8)) for n in PT.n]
    B.clips['apparait'] = (1.7, apparait)

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'attaque3': 'jette', 'queue': 'attaque2', 'balayage': 'attaque2', 'souffle': 'jette', 'lance_sort': 'jette', 'lourde': 'attaque1', 'saut_attaque': 'attaque1', 'frappe_sol': 'attaque1', 'dash': 'course', 'charge': 'course', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit'}, height=1.2, allures={'marche': .42 / .60 / .80, 'course': 4.8}, emissif=1.7, double=True, ao=.35, angle=40)
