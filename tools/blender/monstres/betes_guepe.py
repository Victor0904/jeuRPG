# Guêpe géante : modelée ici d'après la silhouette dressée de la base Quaternius (CC0), ailes nervurées translucides.
from betes import *
THORAX, ABDO, TETE, OEIL, PATTE, DARD, POIL, AILE, MAND = range(1, 10)

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .2)); B.os('Corps', (0, .0, .62), (0, -.18, .66), 'Racine'); B.os('Tete', (0, -.17, .68), (0, -.36, .68), 'Corps')
    A = [(0, .10, .56), (0, .23, .46), (0, .28, .30), (0, .19, .15), (0, .05, .07)]; q = B.chaine('A', A, 'Corps'); B.os('Dard', A[-1], (0, -.12, .06), q[-1])
    B.loft([(0, .13, .55), (0, .08, .60), (0, -.02, .635), (0, -.12, .665), (0, -.19, .68)], [(.035, .035), (.11, .115), (.145, .155), (.115, .12), (.045, .045)], 'Corps', 16, 13, zone=THORAX, sec=lambda a, t: 1 + .05 * np.cos(2 * a) + .05 * np.sin(t * 16), dens=1.1)
    B.loft([(0, .08, .585), (0, .135, .55), (0, .165, .525)], [.034, .022, .036], ['Corps', 'A1'], 10, 6, zone=ABDO)
    B.annele([(0, .145, .54), (0, .225, .47), (0, .285, .34), (0, .25, .20), (0, .14, .11), (0, .03, .065)], [(.030, .030), (.135, .125), (.168, .158), (.145, .138), (.09, .085), (.030, .030)], 7, q, 18, ABDO, .09, .85, flou=.05, haut=(0, 1, .6), dens=1.15)
    B.griffe((0, .055, .075), (0, -.17, .045), (0, 0, -.035), .026, 'Dard', 8, 7, zone=DARD)
    # tête en cœur, gros yeux composés, mandibules, antennes
    B.loft([(0, -.17, .69), (0, -.21, .70), (0, -.27, .695), (0, -.335, .665), (0, -.36, .64)], [(.05, .05), (.125, .10), (.13, .115), (.085, .08), (.03, .03)], 'Tete', 16, 10, zone=TETE, dens=1.3)
    B.boule((.098, -.262, .715), (.050, .062, .084), 'Tete', 12, 9, zone=OEIL, mir=True, R=rot((0, 0, 1), 18) @ rot((0, 1, 0), 16), dens=1.5)
    B.os('Mand.L', (.045, -.33, .63), (.03, -.40, .55), 'Tete'); B.griffe((.050, -.32, .64), (.006, -.40, .555), (.035, -.012, 0), (.028, .022), 'Mand.L', 7, 6, zone=MAND, mir=True)
    an = B.chaine('Ant', [(.03, -.32, .75), (.085, -.42, .88), (.15, -.60, .86)], 'Tete', '.L'); B.loft([(.03, -.31, .74), (.06, -.37, .84), (.09, -.43, .885), (.12, -.52, .89), (.15, -.61, .85)], [.014, .012, .015, .014, .006], an, 6, 11, zone=PATTE, mir=True, flou=.02)
    # pattes pendantes
    for i, (h, g, c, f) in enumerate((((.065, -.12, .56), (.17, -.24, .56), (.16, -.30, .38), (.14, -.38, .27)), ((.08, -.03, .52), (.22, -.10, .49), (.20, -.13, .28), (.18, -.20, .15)), ((.07, .05, .50), (.21, .08, .42), (.20, .02, .20), (.17, -.04, .05)))):
        B.patte(f'P{i+1}', h, g, c, f, (.026, .021, .017, .007), 'Corps', PATTE, 7, 6, 2, None, haut=(.4, 0, 1), L_ep=1.3)
    # ailes : grande aile avant, petite aile arrière
    B.os('AileA.L', (.07, .0, .765), (.80, .34, 1.02), 'Corps'); B.os('AileB.L', (.06, .06, .745), (.52, .42, .86), 'Corps')
    def lame(o, axe, large, L, l):
        o, axe, large = np.array(o), norm(axe), np.array(large, float); large = norm(large - axe * (large @ axe)); n = np.cross(axe, large)
        return lambda u, v: o + (u * L)[..., None] * axe + ((v - .22) * l * (np.sin(math.pi * np.clip(.06 + .90 * u**.8, 0, 1))**.62) + .03 * u * u)[..., None] * large + (.012 * np.sin(v * 8) * np.sin(math.pi * u) - .05 * u * u)[..., None] * n
    B.grille(lame((.06, .0, .765), (.86, .36, .36), (-.35, .9, -.1), .86, .30), 12, 7, 'AileA.L', zone=AILE, mir=True, mat=1); B.grille(lame((.055, .055, .745), (.78, .56, .20), (-.5, .8, -.1), .56, .24), 9, 6, 'AileB.L', zone=AILE, mir=True, mat=1)
    rng = np.random.default_rng(5)                                                                                                                                  # collerette de poils
    for i in range(84):
        t, a = rng.uniform(0, 1), rng.uniform(-math.pi, math.pi); c = np.array([0, -.17 + .20 * t, .675 - .06 * t]); r = np.interp(t, [0, .3, .7, 1], [.075, .125, .145, .13]); n = np.array([math.sin(a), 0, math.cos(a)])
        if n[2] > .55 and t > .75: continue
        B.meche(c + n * r * .88, norm(n * .8 + np.array([0, .9, -.1]) + rng.normal(size=3) * .12), n, rng.uniform(.07, .11), .030, 'Corps', .15, zone=POIL, seg=2, ep=.4, peau=.7)
    B.attache.update(tete='Tete', torse='Corps', bouche='Mand.L', dos='Corps', sol='Racine', main_d='P1c.R', main_g='P1c.L', arme_bout='Dard')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 16, 4, 3); d1, d2, T.cel = cellules(P, 120, 4); T.facette = doux(.14, .02, d2 - d1); c1, _, _ = cellules(P, 60, 2); T.point = doux(.35, .1, c1)
    return (np.where((z == ABDO) | (z == THORAX) | (z == TETE), .0012 * T.q - .0010 * T.point + .003 * T.bord * (z == ABDO), 0) + np.where(z == OEIL, -.0014 * T.facette, 0) + np.where(z == POIL, .0006 * np.sin(T.bord * 6), 0)).astype(f32)

#              jaune clair  jaune      ombre      noir       reflet     œil        dard       membrane
TEINTES = {'doree':  ('#f4c54a', '#cf8a1e', '#7a3f12', '#1c1512', '#4a3a30', '#8a2c18', '#e0662a', '#e8c88a'),
           'fiel':   ('#d6e07a', '#7f9a32', '#3a4a1c', '#141a12', '#3c4a34', '#d9a52e', '#9be04a', '#c8d89a'),
           'braise': ('#ff9a4a', '#c23f1c', '#5c1510', '#17100f', '#4a2a26', '#ffcf4a', '#ff7a2b', '#f0a070')}
def couleurs(T, te):
    j1, j2, j3, noir, ref, oeil, dard, mem = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); q = T.q
    ja = mel(mel(np.broadcast_to(hexa(j3), (n, 3)), hexa(j2), doux(-.8, .3, T.N[:, 2] * .7 + q)), hexa(j1), doux(-.1, .9, T.N[:, 2] * .8 + q * .6)); nr = mel(np.broadcast_to(hexa(noir), (n, 3)), hexa(ref), doux(.1, .95, T.N[:, 2] * .6 + .35 + q * .4) * .8)
    s = (T.t * 7) % 1; co = np.cos(np.arctan2(T.sa, T.ca) * 1.0); ray = doux(.44, .50, s + .10 * np.abs(T.sa)**2 + .07 * q + .10 * np.exp(-(T.sa / .25)**2) * (T.ca > 0)); c = nr
    a = z == ABDO; c = liste(a, mel(nr, ja, ray * doux(1.0, .93, s)), c); c = c * (1 - .5 * a * doux(.12, .0, s))[:, None]
    t = z == THORAX; c = liste(t, mel(nr, ja, doux(.045, .025, np.abs(np.abs(P[:, 0]) - .060) + .012 * q) * (T.N[:, 2] > .2) * .9 + doux(.72, .78, T.t) * .0), c)
    h = z == TETE; fr = doux(.055, .03, np.abs(P[:, 0]) * .75 + np.abs(P[:, 2] - .66) * .55 + .01 * q) * (T.N[:, 1] < -.2); de = np.sqrt((np.abs(P[:, 0]) - .098)**2 + (P[:, 1] + .262)**2 * .6 + ((P[:, 2] - .715) * .72)**2); fr = np.maximum(fr, doux(.082, .074, de) * doux(.055, .062, de)); fr = np.maximum(fr, doux(.055, .045, np.abs(P[:, 0])) * doux(.672, .662, P[:, 2] + .004 * q) * (P[:, 1] < -.27)); c = liste(h, mel(nr, ja, np.maximum(fr, doux(.16, .05, T.t) * .4)), c)
    p = z == PATTE; c = liste(p, mel(ja * .92, nr, doux(.62, .8, T.t) + doux(.2, .05, T.t)), c); c = liste(z == POIL, mel(ja * .7, hexa(j1) * np.ones((n, 1), f32), doux(.1, 1, T.t) * .9 + (T.rnd - .5) * .5), c)
    c = liste(z == MAND, mel(ja, nr, doux(.45, .8, T.t)), c); c = liste(z == DARD, mel(nr, hexa(dard) * np.ones((n, 1), f32), doux(.55, 1, T.t)), c); c = finir(T, c, T.h, .006, 1.0)
    o = z == OEIL; oc = mel(hexa(oeil) * .28, hexa(oeil), doux(-.4, .9, T.N[:, 2] + .3 * q)); oc = oc * (.80 + .3 * T.cel)[:, None] * (1 - .55 * T.facette)[:, None]; oc = mel(oc, hexa('#ffe9c0'), doux(.80, .93, T.N[:, 2] * .7 - T.N[:, 1] * .6) * .7); c = liste(o, oc, c)
    w = z == AILE; v = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); u = T.t; ner = np.minimum(np.abs((v * 4 + .25 * np.sin(u * 5)) % 1 - .5) / 4, np.abs((u * 6 + v * 1.4 + .15 * np.sin(v * 20)) % 1 - .5) / 7); ner = np.maximum(doux(.024, .009, ner), doux(.86, .97, np.maximum(np.abs(2 * v - 1), .0)) * .9)
    irise = mel(mel(hexa(mem), hexa('#a8c8c0'), doux(-.3, .5, bruit(P, 7, 8))), hexa('#f6ead0'), doux(.1, .7, bruit(P, 11, 9))); c = liste(w, mel(irise, hexa(j3) * .7, ner), c); alpha = np.where(w, np.clip(.26 + .16 * q + .62 * ner + .15 * doux(.2, 0, u), .16, .95), 1.)
    emi = np.where((z == DARD)[:, None], hexa(dard) * (doux(.6, 1, T.t) * .5)[:, None], 0) + np.where(o[:, None], oc * .10, 0); rug = np.where(o, .28, np.where(w, .25, np.where(z == POIL, .9, .46 + .16 * q))); return dict(col=c, emi=emi.astype(f32), rug=rug.astype(f32), alpha=alpha.astype(f32))

def clips(B):
    def vol(p, t, amp=1.0, pli=0):          # battement calé sur 3 images : haut, milieu, bas
        i = round(t * IPS) % 3
        for c, s_ in (('L', 1), ('R', -1)): p.r('AileA.' + c, 0, (-46, 2, 40)[i] * amp * s_, (6, -8, 2)[i] * s_ + 62 * pli * s_); p.r('AileB.' + c, 0, (-34, -8, 34)[i] * amp * s_, 48 * pli * s_)
    def pattes(p, t, r=0, av=0):
        for i in (1, 2, 3):
            for c, s_, o in (('L', 1, 0), ('R', -1, 1.3)): w = math.sin(t * 6.283 / 1.2 + i + o); p.r(f'P{i}a.{c}', 5 * w + r * (18 if i > 1 else 10) - av * 40 * (i == 1), 0, 3 * w * s_).r(f'P{i}b.{c}', 6 * w - r * 22 + av * 20 * (i == 1)).r(f'P{i}c.{c}', 8 * w + r * 14)
    def abdo(p, a, l=0): [p.r(f'A{i+1}', a * g, 0, l) for i, g in enumerate((.9, 1., 1., 1.))]
    def mand(p, a): p.r('Mand.L', 0, 0, a).r('Mand.R', 0, 0, -a)
    def ant(p, t, a=7): [p.r('Ant1.' + c, a * math.sin(t * 10.47 + o), 0, a * math.sin(t * 5.236 + o)).r('Ant2.' + c, a * math.sin(t * 10.47 + o + .7)) for c, o in (('L', 0), ('R', 1.5))]
    def repos(p, t, k): p.l('Corps', .035 * S(k), .02 * S(k, .3), .05 * S(k, 0, 2)); p.r('Corps', 2 * S(k, .1, 2), 3 * S(k), 3 * S(k, .3)); abdo(p, 2.5 * S(k, .25, 2), 1.5 * S(k, .2)); p.r('Tete', 3 * S(k, .3, 2), 0, 6 * S(k, .1)); mand(p, 6 * max(0, S(k, 0, 4))); ant(p, t); pattes(p, t); vol(p, t)
    B.clips['repos'] = (2.4, repos)
    def marche(p, t, k): p.l('Corps', .02 * S(k), 0, .035 * S(k, 0, 2)); p.r('Corps', 14 + 2 * S(k, .1, 2), 3 * S(k)); p.r('Tete', -12); abdo(p, -6 + 2 * S(k, .3, 2)); ant(p, t); pattes(p, t, .6); vol(p, t)
    B.clips['marche'] = (1.2, marche)
    def course(p, t, k): p.l('Corps', .02 * S(k), 0, .03 * S(k, 0, 2)); p.r('Corps', 32 + 2 * S(k, .1, 2), 5 * S(k)); p.r('Tete', -26); abdo(p, -13 + 3 * S(k, .3, 2)); ant(p, t, 4); [p.r('Ant1.' + c, 20) for c in 'LR']; pattes(p, t, 1.4); vol(p, t, 1.1)
    B.clips['course'] = (.6, course)
    def dard(p, t, k):              # recul, abdomen ramené entre les pattes, dard planté
        e = C(t, (0, 0), (.30, 1), (.40, -1, 'a'), (.54, -.85), (.85, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .22 * r - .30 * a, .16 * r - .05 * a); p.r('Corps', 12 * r - 34 * a); p.r('Tete', -8 * r + 26 * a); abdo(p, 12 * r - 20 * a); p.r('Dard', -18 * a + 10 * r); mand(p, 18 * r); ant(p, t); pattes(p, t, 1.2 * r - .8 * a, .5 * a); vol(p, t, 1.15)
    B.clips['attaque1'] = (.85, dard)
    def morsure(p, t, k):
        e = C(t, (0, 0), (.26, 1), (.36, -1, 'a'), (.50, -.8), (.80, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .16 * r - .30 * a, .08 * r - .08 * a); p.r('Corps', -14 * r + 26 * a); p.r('Tete', -10 * r + 6 * a); abdo(p, 5 * r - 10 * a); mand(p, C(t, (0, 0), (.24, 32), (.34, 36), (.39, -8, 'a'), (.8, 0))); ant(p, t); pattes(p, t, -.5 * a, 1.0 * r + .5 * a); vol(p, t, 1.15)
    B.clips['attaque2'] = (.80, morsure)
    def charge(p, t, k): e = doux(0, .2, k) * doux(1, .85, k); p.r('Corps', 44 * e + 2 * S(k, 0, 5), 0, 0); p.l('Corps', 0, .10 * S(k, 0) * (k < .25), 0); p.r('Tete', -20 * e); abdo(p, -24 * e); p.r('Dard', -16 * e); mand(p, 16 * e); ant(p, t, 3); pattes(p, t, 1.6 * e); vol(p, t, 1.2)
    B.clips['charge'] = (.9, charge)
    def touche(p, t, k): e = C(t, (0, 0), (.06, 1, 'v'), (.45, 0)); p.l('Corps', .06 * e, .18 * e, -.06 * e); p.r('Corps', -24 * e, 16 * e, 14 * e); p.r('Tete', 16 * e); abdo(p, -9 * e, 5 * e); mand(p, 24 * e); ant(p, t); pattes(p, t, -.8 * e); vol(p, t, 1 - .4 * e)
    B.clips['touche'] = (.45, touche)
    def rugit(p, t, k): e = C(t, (0, 0), (.25, 1, 'd'), (.95, 1), (1.2, 0)); v = math.sin(t * 45) * e; p.l('Corps', 0, .05 * e, .12 * e + .01 * v); p.r('Corps', -20 * e + v); p.r('Tete', 10 * e, 0, 2 * v); abdo(p, -10 * e, v); mand(p, (22 + 12 * math.sin(t * 34)) * e); ant(p, t, 10); pattes(p, t, -.6 * e, 1.1 * e); vol(p, t, 1.25)
    B.clips['rugit'] = (1.2, rugit)
    def mort(p, t, k):              # vrille, tombe au sol, l'abdomen se recroqueville
        z = C(t, (0, 0), (.14, .10, 'v'), (.62, -.40, 'a'), (.70, -.36), (.80, -.42)); p.l('Corps', 0, C(t, (0, 0), (.62, .10)), z); p.r('Corps', C(t, (0, 0), (.14, -20, 'v'), (.62, 58, 'a'), (.8, 64)), C(t, (0, 0), (.62, 66, 'l'), (.74, 88, 'v'), (.86, 82)), C(t, (0, 0), (.62, 150, 'l'), (.8, 160, 'v'))); f = C(t, (0, 0), (.6, .2), (1.3, 1)); tr = math.sin(t * 40) * doux(.65, .75, t) * doux(1.35, 1.0, t)
        abdo(p, -26 * f + 3 * tr); p.r('Tete', 22 * f); mand(p, 12 * f); vol(p, t, 1 - doux(.3, .75, t) + .15 * abs(tr), .9 * doux(.5, .9, t))
        for i in (1, 2, 3):
            for c in 'LR': p.r(f'P{i}a.{c}', -16 * f + 5 * tr).r(f'P{i}b.{c}', 44 * f).r(f'P{i}c.{c}', 40 * f)
    B.clips['mort'] = (1.4, mort)
    def etourdi(p, t, k): p.l('Corps', .08 * S(k), .05 * S(k, .25), -.10 + .05 * S(k, 0, 2)); p.r('Corps', 8 + 8 * S(k, .2), 16 * S(k), 14 * S(k, .3)); p.r('Tete', 18, 12 * S(k, .1)); abdo(p, 6 * S(k, .3)); ant(p, t, 18); mand(p, 10); pattes(p, t, -.4); vol(p, t, .8)
    B.clips['etourdi'] = (1.8, etourdi)
    def apparait(p, t, k): e = C(t, (0, 1), (.60, 0, 'v'), (.75, -.06), (1.1, 0)); p.l('Corps', .5 * math.sin(k * 7) * max(e, 0), 1.3 * e, 1.5 * e); p.r('Corps', 40 * e, 24 * math.sin(k * 7 + 1) * max(e, 0), 120 * max(e, 0)); p.r('Tete', -20 * e); abdo(p, -14 * e); ant(p, t); pattes(p, t, 1.4 * e); vol(p, t, 1.15)
    B.clips['apparait'] = (1.1, apparait)

FICHE = dict(alias={'sprint': 'course', 'attaque3': 'charge', 'morsure': 'attaque2', 'saut_attaque': 'charge', 'lourde': 'attaque1', 'queue': 'attaque1', 'jette': 'attaque1', 'lance_sort': 'attaque1', 'dash': 'charge', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'souffle': 'rugit', 'balayage': 'attaque2', 'frappe_sol': 'attaque1'}, height=.95, allures={'marche': 2.5, 'course': 7}, emissif=1.6, voile='membrane', sol=False)
