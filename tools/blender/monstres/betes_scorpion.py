# Scorpion géant : cuirasse à plaques, queue articulée, pinces mobiles.
from betes import *
PLAQUE, PATTE, EPINE, PINCE, OEIL, DARD, BULBE, VENTRE, DENT = range(1, 10)
ANG = {'P1': 52, 'P2': 82, 'P3': 110, 'P4': 140}

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .2)); B.os('Corps', (0, .05, .40), (0, -.4, .40), 'Racine')
    Q = [(0, .60, .40), (0, .84, .50), (0, .97, .72), (0, .93, .97), (0, .73, 1.12), (0, .50, 1.13)]
    q = B.chaine('Q', Q, 'Corps'); B.os('Dard', Q[-1], (0, .20, .92), q[-1])
    B.annele([(0, -.06, .42), (0, .15, .44), (0, .38, .43), (0, .62, .40)], [(.27, .15), (.305, .165), (.27, .14), (.13, .09)], 6, 'Corps', 20, PLAQUE, .10, .84)                         # tergites
    B.loft([(0, .02, .42), (0, -.14, .44), (0, -.34, .42), (0, -.50, .37), (0, -.55, .35)], [(.24, .14), (.285, .16), (.255, .135), (.17, .08), (0, 0)], 'Corps', 20, 12, zone=PLAQUE,
           sec=lambda a, t: 1 + .05 * np.abs(np.cos(a)) * np.sin(t * 9), bord=lambda a, t: doux(.72, .98, t))                                                                                   # prosome
    B.boule((0, .08, .33), (.20, .50, .10), 'Corps', 14, 10, zone=VENTRE)
    for i, n in enumerate(q):                                                                                                                                                                     # queue
        a, b = np.array(Q[i]), np.array(Q[i + 1]); d = b - a; r = .098 - .006 * i; up = norm(np.cross([1, 0, 0], d)); up = up if up @ np.array([0, .4, 1.]) > 0 or i > 2 else -up
        B.annele([a - d * .10, a + d * .3, a + d * .7, b + d * .02], [(r * .8, r * .8), (r * 1.1, r * 1.05), (r * 1.16, r * 1.12), (r * .86, r * .86)], 2, n, 12, PLAQUE, .10, .82, haut=(0, 1, .3))
        ext = norm(a + d * .5 - np.array([0, .55, .72]))                                                                                                                                          # épines côté extérieur
        for s_ in (.38, .85): B.griffe(a + d * s_ + ext * r * .8, a + d * (s_ + .28) + ext * r * 1.9, ext * .012, r * .28, n, 5, 4, zone=EPINE)
        B.griffe(a + d * .8 + np.array([r * .9, 0, 0]), a + d * 1.05 + np.array([r * 1.7, 0, 0]), (.01, 0, 0), r * .24, n, 5, 4, zone=EPINE, mir=True)
    B.boule((0, .43, 1.12), (.105, .15, .115), 'Dard', 14, 10, zone=BULBE, R=rot((1, 0, 0), 12), dens=1.3)
    B.griffe((0, .33, 1.13), (0, .15, .86), (0, -.075, .06), .045, 'Dard', 8, 8, zone=DARD)
    # yeux, chélicères
    B.boule((.040, -.30, .555), (.026, .026, .022), 'Corps', 8, 6, zone=OEIL, mir=True, dens=1.6)
    for x, y in ((.165, -.40), (.140, -.445), (.110, -.475)): B.boule((x, y, .44), (.017, .017, .015), 'Corps', 6, 5, zone=OEIL, mir=True, dens=1.6)
    B.os('Cheli.L', (.05, -.50, .36), (.05, -.62, .32), 'Corps'); B.griffe((.05, -.47, .37), (.045, -.65, .30), (.015, 0, .03), .045, 'Cheli.L', 7, 5, zone=PINCE, mir=True)
    # bras et pinces
    H, G, Ch = np.array([.20, -.38, .38]), np.array([.56, -.52, .50]), np.array([.52, -.90, .42])
    B.os('Ba.L', H, G, 'Corps'); B.os('Bb.L', G, Ch, 'Ba.L'); B.os('Bc.L', Ch, (.40, -1.45, .38), 'Bb.L'); B.os('Doigt.L', (.44, -1.16, .42), (.27, -1.48, .39), 'Bc.L')
    for a, b, o, r0, r1 in ((H, G, 'Ba.L', .062, .070), (G, Ch, 'Bb.L', .066, .078)):
        d = b - a; B.annele([a, a + d * .35, a + d * .7, b], [r0 * .8, r0 * 1.15, r1 * 1.12, r1 * .85], 2, o, 10, PINCE, .08, .85, mir=True)
        for s_ in (.35, .75): B.griffe(a + d * s_ + np.array([.03, 0, r0 * .8]), a + d * (s_ + .1) + np.array([.06, 0, r0 * 2.1]), (0, 0, .01), .018, o, 5, 4, zone=EPINE, mir=True)
    B.boule(G, (.074,) * 3, 'Ba.L', 10, 6, zone=PINCE, mir=True)
    B.loft([(.52, -.86, .42), (.53, -.98, .425), (.51, -1.12, .42), (.47, -1.24, .41), (.43, -1.32, .40)], [(.05, .05), (.125, .115), (.155, .135), (.11, .10), (.05, .05)], 'Bc.L', 14, 11, zone=PINCE, mir=True, sec=lambda a, t: 1 + .06 * np.cos(3 * a))
    B.griffe((.52, -1.17, .41), (.335, -1.60, .385), (.095, -.02, .005), (.070, .062), 'Bc.L', 9, 8, zone=PINCE, mir=True, haut=(0, 0, 1))
    B.griffe((.42, -1.15, .415), (.285, -1.52, .39), (-.075, -.01, .01), (.052, .048), 'Doigt.L', 8, 8, zone=PINCE, mir=True, haut=(0, 0, 1))
    for i in range(4):
        for a, b, c, r, o, s_ in (((.52, -1.17, .41), (.335, -1.60, .385), (.095, -.02, .005), .070, 'Bc.L', -1), ((.42, -1.15, .415), (.285, -1.52, .39), (-.075, -.01, .01), .052, 'Doigt.L', 1)):      # dents posées sur la courbe des doigts
            a, b, c = (np.array(v) for v in (a, b, c)); x = .34 + .15 * i; p = a + (b - a) * x + c * 4 * x * (1 - x); t = norm(b - a + c * 4 * (1 - 2 * x)); n = norm(np.array([-t[1], t[0], 0])); n = n * s_ * np.sign(n[0]); ra = r * (1 - x)**.75; B.griffe(p + n * ra * .7, p + n * (ra * .9 + .026), (0, 0, 0), .017, o, 5, 3, zone=DENT, mir=True)
    for y, x in ((-.08, .27), (-.24, .27), (.14, .29), (.32, .27)): B.griffe((x * .9, y, .43), (x * 1.35, y + .06, .47), (0, 0, .02), .028, 'Corps', 6, 4, zone=EPINE, mir=True)
    for nom, a in ANG.items():
        a = math.radians(a); d = np.array([math.sin(a), -math.cos(a), 0]); L = {'P1': .92, 'P2': 1., 'P3': 1.06, 'P4': 1.16}[nom]; h = np.array([.20 * d[0], -.04 + .24 * d[1], .36])
        B.patte(nom, h, h + d * .34 * L + [0, 0, .26], h + d * .62 * L + [0, 0, -.12], h + d * .80 * L + [0, 0, -.36], (.052, .044, .032, .014), 'Corps', PATTE, 8, 6, 2, EPINE); B.sq[f'{nom}c.L'][1][2] = B.sq[f'{nom}c.R'][1][2] = 0
    B.attache.update(tete='Corps', torse='Corps', bouche='Cheli.L', dos='Q1', sol='Racine', main_d='Bc.R', main_g='Bc.L', arme_bout='Dard')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 10, 4, 3); c1, c2, T.cel = cellules(P, 38, 2); d1, _, _ = cellules(P, 95, 5); T.fente = doux(.10, .0, c2 - c1); T.verrue = doux(.42, .10, d1)
    dur = (z == PLAQUE) | (z == PINCE) | (z == PATTE); h = np.where(dur, .0030 * T.q - .0035 * T.fente * doux(-.1, .3, T.q) + .0022 * T.verrue * doux(-.2, .3, T.N[:, 2]) + .003 * T.bord, 0)
    h += np.where(z == VENTRE, .004 * np.sin(P[:, 1] * 60), 0) + np.where(z == BULBE, .003 * bruit(P, 26, 3) - .002 * T.fente, 0); return h.astype(f32)

#               sombre     moyen      clair      liseré     dard       œil        venin (lueur)
TEINTES = {'sable':      ('#371a10', '#8f5226', '#d09a55', '#f0d090', '#2a1512', '#ffcf4a', '#e0692a'),
           'obsidienne': ('#121016', '#2d2830', '#5c5156', '#8a7468', '#0c0a0d', '#ff7a2b', '#ff5a1c'),
           'jade':       ('#14302a', '#2f6d58', '#7fb48a', '#d6cf94', '#10201d', '#e9f27a', '#9be04a')}
def couleurs(T, te):
    som, moy, cla, lis, dard, oeil, venin = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); lave = te == 'obsidienne'
    c = carapace(T, np.ones(n, bool), som, moy, cla, som); c = c * (1 + (T.cel - .5) * .16)[:, None]; c = c * (1 - .45 * T.fente * doux(-.1, .3, T.q))[:, None]; c = mel(c, hexa(cla), T.verrue * .28)
    c = mel(c, hexa(som), doux(.45, .75, T.bord) * doux(1, .9, T.bord) * .5); c = mel(c, hexa(lis), doux(.86, 1.0, T.bord) * .85 * (z != EPINE))                                    # liseré usé des plaques
    dos = (z == PLAQUE) & (P[:, 1] < .7); c = np.where(dos[:, None], mel(c, hexa(som), doux(.07, .02, np.abs(P[:, 0]) + T.q * .02) * .55), c)
    c = liste(z == VENTRE, mel(np.broadcast_to(hexa(cla), (n, 3)), hexa(som), .45 + T.q * .3), c); pt_ = z == PINCE; c = np.where(pt_[:, None], mel(c, hexa(som), doux(-1.25, -1.5, P[:, 1]) * .8), c)
    c = liste(z == PATTE, mel(c, hexa(som), doux(.55, 1, T.t) * .5), c); c = liste((z == EPINE) | (z == DENT), mel(np.broadcast_to(hexa(som), (n, 3)), hexa(lis), doux(.35, 1, T.t)), c)
    c = liste(z == DARD, mel(np.broadcast_to(hexa(dard), (n, 3)), hexa(venin), doux(.8, 1, T.t) * .8), c); b = z == BULBE; ve = doux(.0, .55, bruit(P, 14, 4) * .5 + .5 - T.fente * .6)
    c = liste(b, mel(mel(np.broadcast_to(hexa(som), (n, 3)), hexa(venin), ve), hexa('#fff0c0'), ve * ve * .35), c); c = finir(T, c, T.h, .010, 1.0)
    o = z == OEIL; ir = mel(hexa(oeil) * .4, hexa(oeil), doux(.0, .8, T.N[:, 2])); c = liste(o, ir, c); emi = np.where(o[:, None], ir * .30, 0) + np.where(b[:, None], hexa(venin) * (ve * ve * .55)[:, None], 0)
    if lave: f = T.fente * doux(.05, .4, T.q) * ((z == PLAQUE) | (z == PINCE)); c = mel(c, hexa('#ff8a34'), f * .9); emi = emi + hexa('#ff5a1c') * (f * .9)[:, None]
    rug = np.where(o, .2, np.where(b | (z == DARD), .3, .50 + .14 * T.q - .10 * doux(.8, 1, T.bord))); return dict(col=c, emi=emi.astype(f32), rug=rug.astype(f32))

def clips(B):
    PT = Pattes(B, {'P1.L': 0, 'P2.R': .08, 'P3.L': .04, 'P4.R': .12, 'P1.R': .5, 'P2.L': .58, 'P3.R': .54, 'P4.L': .62}); Bw = {c: Vector(B.sq['Bc.' + c][0]) for c in 'LR'}
    def bras(p, c, d=(0, 0, 0), x=0, z=0, ouvre=0):
        s_ = 1 if c == 'L' else -1; M = p.M('Corps'); w = M @ (Bw[c] + V(d[0] * s_, d[1], d[2])); q = M.to_quaternion() @ Quaternion((0, 0, 1), math.radians(z * s_)) @ Quaternion((1, 0, 0), math.radians(x))
        p.ik('Ba.' + c, 'Bb.' + c, 'Bc.' + c, w, q); p.r('Doigt.' + c, 0, 0, ouvre * s_)
    def queue(p, a, lat=0, dard=0):      # a > 0 : la queue se déroule vers l'avant
        for i, g in enumerate((.6, .8, 1., 1., .9)): p.r(f'Q{i+1}', a * g, 0, lat)
        p.r('Dard', dard)
    def repos(p, t, k): p.l('Corps', 0, 0, .012 * S(k)); queue(p, 2 * S(k, .1), 2.2 * S(k, 0, 1), 5 * S(k, .2, 2)); PT.plante(p); [bras(p, c, (0, .01 * S(k, o), .015 * S(k, o)), 2 * S(k, o), 0, 9 * max(0, S(k, o, 3))) for c, o in (('L', 0), ('R', .4))]
    B.clips['repos'] = (3.6, repos)
    def marche(p, t, k): p.l('Corps', 0, 0, .012 * S(k, 0, 2)); p.r('Corps', S(k, 0, 2), 1.5 * S(k), 3 * S(k)); queue(p, 2 * S(k, .2, 2), -2.5 * S(k, .1)); PT.allure(p, k, .40, .12, .62); [bras(p, c, (0, .03 * S(k, o), .02 * S(k, o, 2)), 0, 3 * S(k)) for c, o in (('L', 0), ('R', .5))]
    B.clips['marche'] = (.73, marche)
    def course(p, t, k): p.l('Corps', 0, 0, -.03 + .025 * S(k, 0, 2)); p.r('Corps', 3 + 2 * S(k, .1, 2), 2 * S(k), 4 * S(k)); queue(p, -4 + 3 * S(k, .2, 2), -3 * S(k, .15)); PT.allure(p, k, .74, .18, .52); [bras(p, c, (.02, -.06 + .04 * S(k, o), .05), -6, 0, 12) for c, o in (('L', 0), ('R', .5))]
    B.clips['course'] = (.40, course)
    def pince(p, t, k):                 # revers de la pince droite puis étau
        e = C(t, (0, 0), (.32, 1), (.43, -1, 'a'), (.60, -.8), (.95, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', -.05 * r, .08 * r - .22 * a, .05 * r - .02 * a); p.r('Corps', -6 * r + 4 * a, 0, -20 * r + 18 * a); queue(p, -7 * r + 4 * a, -3 * e, -10 * r); PT.plante(p)
        bras(p, 'R', (.20 * r - .22 * a, .16 * r - .20 * a, .22 * r + .02 * a), -14 * r, 34 * r - 30 * a, C(t, (0, 0), (.30, 36), (.42, 40), (.47, -4, 'a'), (.95, 0))); bras(p, 'L', (.04 * r, .06 * r, .04 * r), 0, 8 * r, 14 * r)
    B.clips['attaque1'] = (.95, pince)
    def dard(p, t, k):                  # la queue s'arme en arrière puis fouette par-dessus la tête
        e = C(t, (0, 0), (.44, 1), (.56, -1, 'a'), (.74, -.85), (1.20, 0)); r, b = max(e, 0), max(-e, 0); p.l('Corps', 0, .12 * r - .30 * b, -.05 * r + .05 * b); p.r('Corps', -5 * r + 15 * b); PT.plante(p)
        for i, (x, y) in enumerate(((-14, 45), (-16, 35), (-14, -10), (-10, -30), (-8, -25), (-26, -5))): p.r(f'Q{i+1}' if i < 5 else 'Dard', C(t, (0, 0), (.44, x), (.55 + .012 * i, y, 'a'), (.74, y * .9), (1.2, 0)))      # la base plonge, le bout se déroule
        for c in 'LR': bras(p, c, (.12 * r + .06 * b, .08 * r, .08 * r), 0, 16 * r, 24 * r)
    B.clips['queue'] = (1.2, dard)
    def etau(p, t, k):                  # les deux pinces s'ouvrent grand et se referment
        e = C(t, (0, 0), (.40, 1), (.52, -1, 'a'), (.70, -.85), (1.15, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .14 * r - .26 * a, .08 * r); p.r('Corps', -10 * r + 5 * a); queue(p, -8 * r + 7 * a, 0, -12 * r); PT.plante(p)
        for c in 'LR': bras(p, c, (.26 * r - .16 * a, .20 * r - .16 * a, .14 * r), -10 * r, 36 * r - 22 * a, C(t, (0, 0), (.38, 40), (.50, 42), (.55, -3, 'a'), (1.15, 0)))
    B.clips['balayage'] = (1.15, etau)
    def frappe(p, t, k):                # pinces levées puis abattues au sol
        e = C(t, (0, 0), (.46, 1), (.58, -1, 'a'), (.75, -.9), (1.2, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .12 * r - .12 * a, .16 * r - .08 * a); p.r('Corps', -24 * r + 8 * a); queue(p, -4 * r + 5 * a); PT.plante(p)
        for c in 'LR': bras(p, c, (.05 * r, .22 * r - .05 * a, .42 * r - .22 * a), -46 * r + 12 * a, 10 * r, 30 * r)
    B.clips['frappe_sol'] = (1.2, frappe)
    def touche(p, t, k): e = C(t, (0, 0), (.07, 1, 'v'), (.45, 0)); p.l('Corps', 0, .13 * e, -.08 * e); p.r('Corps', -7 * e, 5 * e, 6 * e); queue(p, -9 * e, 4 * e); PT.plante(p); [bras(p, c, (.08 * e, .10 * e, .10 * e), -12 * e, 20 * e, 26 * e) for c in 'LR']
    B.clips['touche'] = (.45, touche)
    def menace(p, t, k): e = C(t, (0, 0), (.32, 1, 'd'), (1.1, 1), (1.5, 0)); v = math.sin(t * 38) * e; p.l('Corps', 0, .06 * e, .10 * e); p.r('Corps', -14 * e); queue(p, -6 * e + v, 2 * v, -14 * e); PT.plante(p); [bras(p, c, (.16 * e, .14 * e, .30 * e), -34 * e, 24 * e, (24 + 18 * math.sin(t * 25 + o)) * e) for c, o in (('L', 0), ('R', 2))]
    B.clips['rugit'] = (1.5, menace)
    def mort(p, t, k):                  # la queue se crispe, le corps s'effondre, tout se relâche
        e = C(t, (0, 0), (.22, -.5, 'v'), (.62, 1, 'a'), (1.5, 1)); f = C(t, (0, 0), (.62, .4), (.80, 1.12, 'a'), (.95, .95), (1.1, 1)); a = max(e, 0); p.l('Corps', 0, .06 * a, .10 * max(-e, 0) * 2 - .25 * a); p.r('Corps', -10 * max(-e, 0) * 2, 9 * a, 6 * a)
        for i, g in enumerate((-22, -30, -34, -30, -22)): p.r(f'Q{i+1}', C(t, (0, 0), (.25, 9, 'v'), (.62, 4), (1.0, g, 'a')), 0, 5 * f)
        p.r('Dard', -20 * f); u = .22 * a
        for n in PT.n: d = PT.ch[n]; w = Vector((d.x, d.y, 0)).normalized(); PT.pose(p, n, (w.x * u * 1.0, w.y * u * .8, -.05 * a), Quaternion())
        for c, x in (('L', 1), ('R', .7)): bras(p, c, (.10 * a, .10 * a, (.02 if c == 'L' else .10) * a + .2 * max(-e, 0)), 8 * a, 20 * a * x, 18 * max(-e, 0) * 2 + 12 * a)
    B.clips['mort'] = (1.5, mort)
    def etourdi(p, t, k): p.l('Corps', .04 * S(k), 0, -.13 + .012 * S(k, 0, 2)); p.r('Corps', 4, 5 * S(k), 6 * S(k, .2)); queue(p, 8, 7 * S(k, .3), 12); PT.plante(p); [bras(p, c, (.05, .05, -.10), 12, 6 * S(k, o), 14) for c, o in (('L', 0), ('R', .5))]
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):              # jaillit du sable, queue la première
        z = C(t, (0, -1.35), (.25, -.75, 'v'), (.45, -.70), (.70, .16, 'v'), (.95, -.05), (1.2, 0)); h = min(z, 0); p.l('Racine', 0, 0, h); p.l('Corps', 0, 0, max(z, 0)); p.r('Corps', C(t, (0, -30), (.45, -28), (.75, 6), (1.2, 0))); queue(p, C(t, (0, -12), (.3, -4), (.5, -10), (.8, 6), (1.2, 0)), 4 * math.sin(t * 20) * (t < .6), 0)
        for n in PT.n: PT.pose(p, n, (0, 0, h + .25 * doux(-.02, -.5, h)))
        for c in 'LR': e = C(t, (0, 1), (.6, 1), (1.1, 0)); bras(p, c, (.10 * e, .05 * e, .30 * e), -30 * e, 14 * e, 30 * e)
    B.clips['apparait'] = (1.2, apparait)

FICHE = dict(alias={'sprint': 'course', 'attaque2': 'queue', 'attaque3': 'balayage', 'attaque4': 'frappe_sol', 'morsure': 'attaque1', 'saut_attaque': 'frappe_sol', 'lourde': 'queue', 'charge': 'course', 'dash': 'course', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'lance_sort': 'queue', 'jette': 'queue', 'souffle': 'rugit'}, height=1.2, allures={'marche': .40 / .62 / .73, 'course': .74 / .52 / .40}, emissif=1.7)
