# Araignée géante : modelée, squelettée et animée ici (proportions inspirées de la base Quaternius, CC0).
from betes import *
CARA, ABDO, PATTE, EPINE, OEIL, CROC, POIL, CHELI, FILIERE = range(1, 10)
ANG = {'P1': 30, 'P2': 66, 'P3': 104, 'P4': 146}

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .2)); B.os('Corps', (0, .02, .56), (0, -.25, .56), 'Racine'); B.os('Abdomen', (0, .20, .60), (0, .8, .84), 'Corps'); B.os('Tete', (0, -.24, .56), (0, -.46, .54), 'Corps')
    # céphalothorax : bouclier à fosse centrale, tête relevée
    sil = lambda a, t: 1 + .06 * np.cos(a * 6) * doux(.2, .5, t) * doux(1, .7, t)
    B.loft([(0, .24, .57), (0, .12, .59), (0, -.04, .60), (0, -.20, .60), (0, -.34, .58), (0, -.44, .54)], [(.05, .05), (.20, .13), (.265, .165), (.235, .165), (.17, .14), (.09, .075)], ['Corps', 'Tete'], 18, 14, zone=CARA, sec=sil, flou=.07)
    B.boule((0, -.02, .50), (.20, .26, .10), 'Corps', 12, 8, zone=CARA)
    # abdomen en goutte, filières
    B.loft([(0, .18, .60), (0, .28, .66), (0, .48, .78), (0, .74, .84), (0, .96, .76), (0, 1.08, .64)], [(.05, .05), (.17, .16), (.35, .33), (.40, .37), (.25, .24), (0, 0)], 'Abdomen', 20, 16, zone=ABDO, dens=1.0)
    for x, y, z, r in ((.045, 1.04, .62, .035), (.08, 1.0, .57, .03)): B.griffe((x, y, z), (x * 1.5, y + .12, z - .03), (0, 0, .01), r, 'Abdomen', 6, 4, zone=FILIERE, mir=True)
    # chélicères et crochets
    B.os('Cheli.L', (.075, -.40, .52), (.085, -.50, .30), 'Tete')
    B.loft([(.07, -.36, .54), (.085, -.47, .50), (.092, -.52, .40), (.085, -.51, .31)], [(.055, .05), (.075, .08), (.068, .072), (.035, .04)], 'Cheli.L', 10, 8, zone=CHELI, haut=(0, -1, 0), mir=True)
    B.griffe((.085, -.52, .33), (.045, -.47, .09), (.03, -.06, 0), .034, 'Cheli.L', 7, 6, zone=CROC, mir=True)
    # pédipalpes
    B.chaine('Palpe', [(.13, -.36, .50), (.21, -.58, .60), (.19, -.76, .34)], 'Tete', '.L')
    B.loft([(.13, -.34, .50), (.18, -.50, .60), (.215, -.60, .59), (.21, -.70, .44), (.19, -.76, .32)], [.035, .042, .038, .04, .012], ['Palpe1.L', 'Palpe2.L'], 7, 11, zone=PATTE, mir=True, flou=.03)
    # yeux : deux grands, deux moyens, quatre petits
    for x, y, z, r in ((.048, -.462, .585, .040), (.115, -.405, .610, .027), (.055, -.425, .655, .024), (.135, -.33, .655, .019)): B.boule((x, y, z), (r, r, r), 'Tete', 10, 6, zone=OEIL, mir=True, dens=1.8)
    # pattes
    for nom, a in ANG.items():
        a = math.radians(a); d = np.array([math.sin(a), -math.cos(a), 0]); L = {'P1': 1.08, 'P2': 1.0, 'P3': .98, 'P4': 1.12}[nom]
        h = np.array([.17 * d[0], -.08 + .17 * d[1] * 1.2, .54]); B.patte(nom, h, h + d * .52 * L + [0, 0, .48], h + d * .90 * L + [0, 0, -.16], h + d * 1.12 * L + [0, 0, -.54], (.062, .052, .040, .018), 'Corps', PATTE, 8, 7, 4, EPINE)
        B.sq[f'{nom}c.L'][1][2] = B.sq[f'{nom}c.R'][1][2] = 0
    # soies raides de l'abdomen et du thorax
    rng = np.random.default_rng(2)
    for i in range(74):
        t, an = rng.uniform(.12, .95), rng.uniform(-2.1, 2.1); c = np.array([0, .20 + .82 * t, .62 + .22 * math.sin(t * 2.6)]); r = .39 * math.sin(math.pi * min(t * .95 + .06, 1))**.7
        n = norm([math.sin(an), (t - .55) * .9, math.cos(an) * .95]); B.meche(c + n * r * .90, norm(n * .45 + np.array([0, .9, -.05])), n, rng.uniform(.10, .19), .034, 'Abdomen', .1, zone=POIL, seg=2, ep=.45, peau=.6)
    for i in range(20):
        an = rng.uniform(-1.5, 1.5); y = rng.uniform(-.3, .15); n = np.array([math.sin(an), 0, math.cos(an)]); B.meche(np.array([0, y, .59]) + n * np.array([.24, 0, .15]), norm(n * .5 + [0, .8, .1]), n, .10, .026, 'Corps', .1, zone=POIL, seg=2, peau=.6)
    B.attache.update(tete='Tete', torse='Corps', bouche='Cheli.L', dos='Abdomen', sol='Racine', main_d='P1c.R', main_g='P1c.L', arme_bout='Cheli.L')

def relief(T):
    P = T.P; T.q = fbm(P, 9, 4, 3); z = T.zone; h = np.zeros(len(P), f32)
    D = np.tile(np.array([0, 1, -.15], f32), (len(P), 1)); T.id, T.u, T.v, T.al = T.tuiles(z == ABDO, D, .085, .028, .022, 'meche', 4, .4, .3)
    h += np.where(z == ABDO, .0030 * T.u + .0018 * np.sqrt(np.clip(1 - T.v**2, 0, 1)), 0)
    # sillons rayonnants du bouclier
    x, y = P[:, 0], P[:, 1] + .02; a = np.arctan2(x, -y); r = np.hypot(x, y); T.sillon = doux(.22, .0, np.abs(np.sin(a * 4)) * r / .12) * doux(.03, .09, r) * doux(.30, .2, r) * (T.N[:, 2] > .2); T.fosse = doux(.05, .01, r)
    c1, c2, T.cel = cellules(P, 70, 2); T.grain = doux(.12, .0, c2 - c1)
    h += np.where((z == CARA) | (z == CHELI), -.007 * T.sillon - .012 * T.fosse + .0016 * T.q - .0008 * T.grain, 0)
    T.stries = np.sin(T.t * 60 + T.q * 4) * .5 + bruit(P, 55, 2) * .7; h += np.where(z == PATTE, .0012 * T.stries, 0); h += np.where(z == POIL, .0008 * np.sin(T.bord * 5 + T.rnd * 30), 0)
    return h.astype(f32)

#             sombre     moyen      clair      motif      anneau     œil        lueur du motif
TEINTES = {'foret':  ('#241a16', '#5b3f2b', '#94714a', '#c9712b', '#b98a4e', '#ff4a26', 0),
           'ambre':  ('#141015', '#2c2329', '#5a4a4c', '#ffa02e', '#6b4526', '#ffb441', 1),
           'ombre':  ('#0f0d10', '#241d22', '#4d4046', '#b3261f', '#39282a', '#ff3b30', 1),
           'marais': ('#18201a', '#3c4b2e', '#7d8a4d', '#b9c94a', '#98a05a', '#c9ff57', 0),
           'givre':  ('#3b4a5c', '#8fa5b6', '#dfe9ec', '#5fa9d6', '#6d8ba6', '#8fe6ff', 1)}
def couleurs(T, te):
    som, moy, cla, motif, ann, oeil, lueur = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); x, y = P[:, 0], P[:, 1]
    c = carapace(T, np.ones(n, bool), som, moy, cla); c = c * (1 - .55 * T.sillon - .5 * T.fosse * (z == CARA))[:, None] * (1 - .16 * T.grain * (z == CARA))[:, None]
    # abdomen : motif en losanges emboîtés sur le dos, cerné de sombre, flancs tigrés
    a = z == ABDO; t = (y - .2) / .85; lx = np.abs(x) + T.q * .008 + (T.al - .5) * .006; prof = np.interp(t, [.08, .2, .34, .42, .56, .66, .8, .9], [0, .10, .03, .16, .05, .12, .025, 0]); haut_ = (T.N[:, 2] > .15) * doux(.1, .4, T.N[:, 2])
    mot = doux(.012, -.012, lx - prof) * haut_; cerne = doux(.05, .0, np.abs(lx - prof)) * haut_ * (prof > 0); coeur = doux(.01, -.02, lx - prof * .45) * haut_
    ab = mel(np.broadcast_to(hexa(som), (n, 3)), hexa(moy), doux(.15, .8, T.N[:, 2] * .5 + .5 + T.q * .3)); ab = ab * (1 + (T.al - .5) * .5 + (T.u - .45) * .55)[:, None]; tig = doux(.25, .75, np.sin(t * 26 + np.abs(x) * 9 + T.q * 2) * .5 + .5) * (1 - haut_)
    ab = mel(ab, hexa(cla), tig * .3 + doux(.7, 1, T.u) * .28); ab = ab * (1 - .55 * cerne)[:, None]; mc = hexa(motif) * (.75 + .5 * T.u)[:, None]; ab = mel(ab, mc, mot); ab = mel(ab, hexa(cla), coeur * .55); c = liste(a, ab, c)
    # pattes annelées, plus sombres aux articulations
    p = z == PATTE; an = doux(.35, .55, np.sin(T.t * 9.4 + .6) * .5 + .5); pc = mel(c, hexa(ann), an * .46 * (T.N[:, 2] > -.5)); pc = pc * (1 + .12 * T.stries)[:, None]; c = liste(p, pc, c)
    c = liste(z == POIL, mel(np.broadcast_to(hexa(som), (n, 3)), hexa(cla), doux(.2, 1, T.t) * .85 + (T.rnd - .5) * .3), c); c = liste(z == EPINE, mel(np.broadcast_to(hexa(som), (n, 3)), hexa(cla), doux(.45, 1, T.t) * .7), c)
    c = liste(z == CROC, mel(mel(np.broadcast_to(hexa('#3a1712'), (n, 3)), hexa('#141014'), doux(.1, .45, T.t)), hexa('#c9b08a'), doux(.82, 1, T.t)), c); c = liste(z == FILIERE, c * .8, c)
    c = finir(T, c, T.h, .009, 1.0)
    o = z == OEIL; r = np.clip(T.N[:, 1] * -1, 0, 1); ir = mel(hexa(oeil) * .25, hexa(oeil), doux(.2, .95, r)); ir = mel(ir, hexa('#fff4dc'), doux(.90, .97, T.N[:, 2] * .62 - T.N[:, 1] * .62 + np.abs(T.N[:, 0]) * .1) * .9); c = liste(o, ir, c); emi = np.where(o[:, None], ir * .35, 0)
    if lueur: emi = emi + np.where(a[:, None], hexa(motif) * (np.maximum(mot * .16, coeur * .42))[:, None], 0)
    rug = np.where(o, .18, np.where(z == CROC, .30, np.where((z == CARA) | (z == CHELI), .48 + .15 * T.q, np.where(p, .62, .85)))); return dict(col=c, emi=emi.astype(f32), rug=rug.astype(f32))

def clips(B):
    PT = Pattes(B, {'P1.L': 0, 'P2.R': .06, 'P3.L': .03, 'P4.R': .09, 'P1.R': .5, 'P2.L': .56, 'P3.R': .53, 'P4.L': .59})
    def souffle(p, t, f=1.0):
        p.r('Abdomen', 2.2 * math.sin(t * 2.1 * f)).s('Abdomen', 1 + .012 * math.sin(t * 2.1 * f), 1, 1 + .015 * math.sin(t * 2.1 * f))
        for c, o in (('L', 0), ('R', 1.7)): p.r('Palpe1.' + c, 7 * math.sin(t * 6.28 + o), 0, 4 * math.sin(t * 3.14 + o)).r('Palpe2.' + c, 9 * math.sin(t * 6.28 + o + .6)); p.r('Cheli.' + c, 3 * math.sin(t * 6.28 + o))
    def repos(p, t, k):
        p.l('Corps', 0, 0, .018 * S(k)); p.r('Corps', 1.2 * S(k, .1)); souffle(p, t, 1.496)
        l = C(t, (0, 0), (1.9, 0), (2.1, 1), (2.3, .2), (2.5, .9), (2.8, 0)); PT.plante(p, P1L=(0, -.05 * l, .16 * l))
    B.clips['repos'] = (4.2, repos)
    def marche(p, t, k): p.l('Corps', .012 * S(k), 0, .015 * S(k, 0, 2)); p.r('Corps', 1.5 * S(k, .1, 2), 1.5 * S(k), 2.5 * S(k)); p.r('Abdomen', 2.5 * S(k, .2, 2), 0, -4 * S(k)); PT.allure(p, k, .52, .16, .62)
    B.clips['marche'] = (.80, marche)
    def course(p, t, k): p.l('Corps', 0, 0, -.05 + .035 * S(k, 0, 2)); p.r('Corps', 3 + 3 * S(k, .1, 2), 2.5 * S(k), 3 * S(k)); p.r('Abdomen', -4 + 5 * S(k, .25, 2), 0, -6 * S(k)); PT.allure(p, k, .95, .24, .52)
    B.clips['course'] = (.43, course)
    def gueule(p, a):
        for c, s_ in (('L', 1), ('R', -1)): p.r('Cheli.' + c, -a, 0, s_ * a * .5)
    def morsure(p, t, k):       # recul ramassé, bond en avant, crochets plantés
        e = C(t, (0, 0), (.30, 1), (.40, -1.25, 'a'), (.52, -1.0), (.85, 0)); p.l('Corps', 0, .20 * max(e, 0) + .40 * min(e, 0), .06 * max(e, 0) - .02 * abs(min(e, 0))); p.r('Corps', -14 * max(e, 0) - 9 * min(e, 0)); p.r('Abdomen', -10 * max(e, 0) + 9 * -min(e, 0)); gueule(p, C(t, (0, 0), (.28, 34), (.38, 38), (.44, -14, 'a'), (.85, 0)))
        PT.plante(p, P1L=(.05 * max(e, 0), -.22 * max(-e, 0), .20 * max(e, 0)), P1R=(-.05 * max(e, 0), -.22 * max(-e, 0), .20 * max(e, 0)))
    B.clips['attaque1'] = (.85, morsure)
    def pics(p, t, k):          # les deux pattes avant levées puis plantées
        e = C(t, (0, 0), (.42, 1), (.54, -.5, 'a'), (.70, -.3), (1.05, 0)); f = C(t, (0, V(0, 0, 0)), (.40, V(-.10, -.18, 1.05)), (.45, V(-.10, -.20, 1.10)), (.54, V(-.16, -.42, 0), 'a'), (.72, V(-.12, -.36, 0)), (.88, V(-.06, -.15, .12)), (1.05, V(0, 0, 0)))
        p.l('Corps', 0, .10 * e, .10 * max(e, 0) - .10 * max(-e, 0)); p.r('Corps', -22 * max(e, 0) + 16 * max(-e, 0)); p.r('Abdomen', 12 * e); gueule(p, 20 * max(e, 0)); PT.plante(p, P1L=tuple(f), P1R=(-f.x, f.y, f.z))
    B.clips['attaque2'] = (1.05, pics)
    def crache(p, t, k):        # abdomen gonflé, jet de toile par-dessus le corps
        e = C(t, (0, 0), (.45, 1), (.56, -.7, 'a'), (.72, -.4), (1.1, 0)); p.l('Corps', 0, .16 * e, -.10 * max(e, 0) + .16 * max(-e, 0)); p.r('Corps', 14 * max(e, 0) - 30 * max(-e, 0)); p.r('Abdomen', -40 * e); g = 1 + .10 * max(e, 0) - .06 * max(-e, 0); p.s('Abdomen', g, 1, g); gueule(p, C(t, (0, 0), (.45, 8), (.55, 36, 'a'), (.8, 20), (1.1, 0))); PT.plante(p)
    B.clips['lance_sort'] = (1.1, crache)
    def menace(p, t, k):
        e = C(t, (0, 0), (.30, 1, 'd'), (1.15, 1), (1.5, 0)); v = math.sin(t * 34) * e; p.l('Corps', 0, .10 * e, .14 * e); p.r('Corps', -26 * e + v * 1.2, 0, 3 * S(t, 0, 2) * e); p.r('Abdomen', 16 * e + 2 * v); gueule(p, 32 * e + 3 * v); u = (-.18 * e, -.12 * e, (.95 + .04 * v) * e); PT.plante(p, P1L=u, P1R=(.18 * e, u[1], (.95 - .04 * v) * e), P2L=(0, -.1 * e, .28 * e), P2R=(0, -.1 * e, .28 * e))
    B.clips['rugit'] = (1.5, menace)
    def touche(p, t, k): e = C(t, (0, 0), (.07, 1, 'v'), (.45, 0)); p.l('Corps', .03 * e, .16 * e, -.10 * e); p.r('Corps', -10 * e, 7 * e, -6 * e); p.r('Abdomen', 16 * e); gueule(p, 22 * e); PT.plante(p, P1L=(-.05 * e, .10 * e, .16 * e), P1R=(.05 * e, .08 * e, .10 * e))
    B.clips['touche'] = (.45, touche)
    def mort(p, t, k):          # se cabre, bascule sur le dos, pattes qui se recroquevillent
        r = C(t, (0, 0), (.22, -18, 'v'), (.62, -172, 'a'), (.74, -186), (.90, -180)); z = C(t, (0, 0), (.22, .28, 'v'), (.62, -.17, 'a'), (.72, -.12), (.84, -.17)); p.l('Corps', 0, C(t, (0, 0), (.62, .16)), z); p.r('Corps', 0, r); p.r('Abdomen', C(t, (0, 0), (.62, 6), (.72, -10, 'v'), (.9, -4)))
        f = C(t, (0, 0), (.25, .15), (.8, .55), (1.35, 1)); tr = .05 * math.sin(t * 40) * doux(.7, .85, t) * doux(1.5, 1.1, t)
        for n in PT.n:
            s_ = 1 if n[-1] == 'L' else -1; a = math.radians(ANG[n[:2]]); ax = Vector((math.cos(a), math.sin(a) * s_, 0)) if s_ > 0 else Vector((math.cos(a), -math.sin(a), 0))
            for x, ang in (('a', -34), ('b', 62), ('c', 46)): p.q[PT.os(n, x)] = Quaternion(ax, math.radians(ang * f + tr * 60))
        gueule(p, 18 * f)
    B.clips['mort'] = (1.6, mort)
    def etourdi(p, t, k): p.l('Corps', .06 * S(k), .03 * S(k, .25), -.20 + .02 * S(k, 0, 2)); p.r('Corps', 8, 9 * S(k), 8 * S(k, .2)); p.r('Abdomen', 20 + 5 * S(k, .3), 0, 6 * S(k, .4)); gueule(p, 14); PT.plante(p)
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):      # tombe au bout de son fil, amortit sur ses pattes
        z = C(t, (0, 3.2), (.42, 0, 'a'), (.54, -.24, 'v'), (.85, .05), (1.1, 0)); p.l('Corps', 0, 0, z); p.r('Corps', C(t, (0, -20), (.42, -8), (.54, 8, 'v'), (.9, 0))); p.r('Abdomen', C(t, (0, -20), (.42, -10), (.56, 22, 'v'), (.95, 0))); gueule(p, C(t, (0, 25), (.6, 30), (1.1, 0)))
        h = max(z, 0) if t < .42 else 0; r = C(t, (0, -.42), (.36, -.30), (.42, 0), (.5, .06, 'v'), (.9, 0))
        for n in PT.n: d = PT.ch[n]; u = Vector((d.x, d.y, 0)).normalized(); PT.pose(p, n, (u.x * r, u.y * r, h - .25 * min(h, 1)))
    B.clips['apparait'] = (1.1, apparait)

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'attaque3': 'lance_sort', 'saut_attaque': 'attaque1', 'frappe_sol': 'attaque2', 'lourde': 'attaque2', 'incante': 'lance_sort', 'jette': 'lance_sort', 'souffle': 'lance_sort', 'cri': 'rugit', 'invoque': 'rugit', 'dash': 'attaque1'}, height=1.1, allures={'marche': .52 / .62 / .8, 'course': .95 / .52 / .43}, emissif=1.7)
