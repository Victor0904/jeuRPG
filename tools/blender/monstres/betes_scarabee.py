# Scarabée géant : élytres ornés qui s'ouvrent sur de vraies ailes, corne fourchue, liserés d'or.
from betes import *
ELY, PRONO, TETE, CORNE, PATTE, EPINE, OEIL, VENTRE, AILE, MAND = range(1, 11)
ANG = {'P1': 42, 'P2': 92, 'P3': 138}

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .15)); B.os('Corps', (0, .10, .30), (0, -.2, .30), 'Racine'); B.os('Tete', (0, -.33, .30), (0, -.55, .27), 'Corps')
    B.os('Elytre.L', (.05, -.09, .48), (.17, .45, .46), 'Corps'); B.os('Aile1.L', (.10, -.02, .44), (.52, .16, .46), 'Corps'); B.os('Aile2.L', (.52, .16, .46), (.86, .42, .46), 'Aile1.L')
    # ventre annelé, pronotum, tête en pelle
    B.annele([(0, -.08, .27), (0, .15, .28), (0, .38, .27), (0, .56, .25)], [(.26, .13), (.29, .15), (.25, .13), (.10, .06)], 6, 'Corps', 16, VENTRE, .06, .9)
    B.loft([(0, .01, .30), (0, -.08, .32), (0, -.22, .325), (0, -.34, .30), (0, -.40, .27)], [(.27, .18), (.325, .235), (.30, .22), (.215, .15), (.12, .08)], 'Corps', 22, 13, zone=PRONO, bord=lambda a, t: np.maximum(doux(.10, .0, t), doux(.85, 1., t)), dens=1.15,
           sec=lambda a, t: 1 - .10 * np.exp(-(np.sin(a) / .13)**2) * (np.cos(a) > 0) * doux(.1, .35, t) + .05 * np.exp(-((np.abs(np.sin(a)) - .92) / .12)**2))
    B.loft([(0, -.32, .28), (0, -.42, .27), (0, -.53, .235), (0, -.61, .20)], [(.13, .10), (.17, .095), (.165, .055), (.11, .018)], 'Tete', 18, 9, zone=TETE, bord=lambda a, t: doux(.75, 1., t))
    for x, y in ((.0, -.655), (.065, -.635), (.12, -.585)): B.griffe((x, y + .06, .205), (x * 1.18, y, .19), (0, 0, .004), (.030, .014), 'Tete', 6, 3, zone=TETE, mir=x > 0)
    # corne fourchue
    k = dict(zone=CORNE, dens=1.2); B.loft([(0, -.43, .32), (0, -.55, .40), (0, -.64, .53), (0, -.65, .64), (0, -.65, .69)], [(.058, .062), (.044, .048), (.034, .036), (.036, .028), (0, 0)], 'Tete', 10, 13, haut=(0, 1, .4), sec=lambda a, t: 1 + .06 * np.sin(t * 40), **k)
    B.griffe((.006, -.645, .635), (.105, -.63, .80), (.022, -.014, 0), .028, 'Tete', 7, 6, mir=True, **k);
    B.boule((.135, -.42, .285), (.036, .040, .036), 'Tete', 10, 7, zone=OEIL, mir=True, dens=1.6)
    B.os('Mand.L', (.05, -.55, .19), (.05, -.70, .16), 'Tete'); B.griffe((.055, -.52, .19), (.018, -.72, .165), (.055, 0, 0), (.030, .020), 'Mand.L', 7, 6, zone=MAND, mir=True)
    # antennes en massue
    B.os('Ant.L', (.11, -.52, .27), (.24, -.66, .36), 'Tete'); B.loft([(.10, -.50, .26), (.17, -.58, .33), (.23, -.66, .36), (.27, -.735, .35), (.285, -.785, .34)], [.013, .011, .012, .027, 0], 'Ant.L', 8, 10, zone=PATTE, mir=True)
    # élytres : coque épaisse, un peu plus longue que le ventre
    def ely(u, v):
        t = u**.92; la = .335 * np.sin(math.pi * (.30 + .70 * t))**.62 * (1 - .02 * t); la = np.where(t > .999, .0, la); a = v * math.radians(104); y = -.10 + .73 * t; ha = .26 * np.sin(math.pi * (.33 + .67 * t))**.60
        return np.stack([.006 + la * np.sin(a), y, .27 + ha * np.cos(a) - .05 * t * t], -1)
    B.grille(ely, 15, 12, 'Elytre.L', ep=.016, zone=ELY, mir=True, dens=1.15, dens_dos=.35)
    # ailes membraneuses, repliées (échelle quasi nulle) hors du vol
    def aile(u, v): return np.stack([.10 + .80 * u, -.02 + .10 * u + (.05 + .36 * np.sin(math.pi * (.14 + .80 * u))**.8) * (v - .12), .455 + .02 * np.sin(v * 9) * u + .01 * u], -1)
    B.grille(aile, 9, 6, ['Aile1.L', 'Aile2.L'], ep=0, zone=AILE, mir=True, mat=1, flou=.10, fantome=True)
    for nom, a in ANG.items():
        a = math.radians(a); d = np.array([math.sin(a), -math.cos(a), 0]); L = {'P1': .95, 'P2': .92, 'P3': 1.12}[nom]; h = np.array([.17 * d[0] + .02, -.02 + .20 * d[1], .23])
        B.patte(nom, h, h + d * .24 * L + [0, 0, .13], h + d * .42 * L + [0, 0, -.10], h + d * .56 * L + [0, 0, -.23], (.050, .042, .026, .010), 'Corps', PATTE, 8, 6, 3, EPINE, L_ep=1.5, bosse=1.3); B.sq[f'{nom}c.L'][1][2] = B.sq[f'{nom}c.R'][1][2] = 0
    B.attache.update(tete='Tete', torse='Corps', bouche='Mand.L', dos='Corps', sol='Racine', main_d='P1c.R', main_g='P1c.L', arme_bout='Tete')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 14, 4, 3); a = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); T.v = np.where(z == ELY, a, 0); T.dehors = T.N[:, 2] > -.35
    s = np.abs((T.v * 6.0) % 1 - .5) * 2; T.sillon = doux(.80, .98, s) * (z == ELY) * (T.bord < .97); d1, _, T.cel = cellules(P, 85, 5); T.point = doux(.36, .12, d1)
    h = np.where(z == ELY, .0032 * (1 - s**2) - .0035 * T.sillon - .0016 * T.point * doux(.7, .3, s), 0) + np.where((z == PRONO) | (z == TETE), .0012 * T.q - .0018 * T.point, 0) + np.where(z == CORNE, .002 * np.sin(T.t * 60 + T.q * 3), 0)
    x, y = P[:, 0], P[:, 1]; r = np.hypot(x, (y + .20) * 1.0); an = np.arctan2(x, -(y + .20)); T.disque = doux(.062, .056, r); ray = doux(.35, .15, np.abs(np.sin(an * 6)) + (r - .08) * 4); T.soleil = np.maximum(T.disque, doux(.070, .076, r) * doux(.135, .125, r) * ray) * (z == PRONO) * (T.N[:, 2] > .35)
    or_e = np.where((z == ELY) & T.dehors, np.maximum(doux(.90, .94, T.bord), 0), 0); v2 = T.v; volute = np.abs(np.hypot((T.t - .22) * 2.4, (v2 - .34) * 1.5) - .13); volute = np.minimum(volute, np.abs(np.hypot((T.t - .22) * 2.4, (v2 - .34) * 1.5) - .05)); branche = np.abs(v2 - .34 - .14 * np.sin((T.t - .3) * 7)) + 1 * (T.t < .30) + 1 * (T.t > .86)
    T.or_ = np.clip(or_e + ((z == ELY) & T.dehors) * np.maximum(doux(.022, .012, volute), doux(.026, .016, branche)) + T.soleil + ((z == PRONO) | (z == TETE)) * doux(.80, .95, T.bord), 0, 1); return (h + .0026 * T.or_).astype(f32)

#              sombre     moyen      clair      or         ombre d'or  œil       membrane   gemme (lueur)
TEINTES = {'lapis':   ('#0d1a2e', '#1f4a6d', '#4f93a3', '#d9a64a', '#6e4318', '#ffb83d', '#c98a4a', '#3fb8b0'),
           'solaire': ('#2a0f0c', '#8a2a16', '#d8622a', '#f0c25c', '#7a3d12', '#ffe07a', '#ffb060', '#ffb02e'),
           'jade':    ('#0f211a', '#27573a', '#78a45a', '#c9963f', '#5f3f18', '#f0e08a', '#a8b070', '#c8e060')}
def couleurs(T, te):
    som, moy, cla, or_, oro, oeil, mem, gem = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); c = carapace(T, np.ones(n, bool), som, moy, cla)
    e = z == ELY; ec = mel(mel(np.broadcast_to(hexa(som), (n, 3)), hexa(moy), doux(1.15, .25, T.v) * .95 + .18 + T.q * .15), hexa(cla), doux(.55, .0, np.abs(T.v - .22) * 1.7) * doux(.0, .25, T.t) * doux(.95, .5, T.t) * .75); ec = ec * (1 - .5 * T.sillon)[:, None] * (1 - .22 * T.point)[:, None]; ec = np.where((T.dehors)[:, None], ec, hexa(som) * .8); c = liste(e, ec, c)
    c = liste(z == VENTRE, mel(mel(np.broadcast_to(hexa(som), (n, 3)), hexa(moy), .30 + T.q * .3), hexa(oro), doux(.6, 1, T.bord) * .7), c); c = liste(z == PATTE, mel(np.broadcast_to(hexa(som), (n, 3)), hexa(moy), doux(-.3, .9, T.N[:, 2]) * .65), c)
    c = liste((z == EPINE) | (z == MAND), mel(np.broadcast_to(hexa(som), (n, 3)), hexa(oro), doux(.3, 1, T.t) * .9), c); co = z == CORNE; c = liste(co, mel(np.broadcast_to(hexa(som), (n, 3)), hexa(or_), doux(.25, .95, T.t) * .85 + .08 * np.sin(T.t * 60)), c)
    o_ = T.or_ + co * doux(.55, .9, T.t); oc = mel(mel(np.broadcast_to(hexa(oro), (n, 3)), hexa(or_), .62 + .5 * T.q + .3 * T.N[:, 2]), hexa('#fff0b8'), doux(.2, .6, T.q) * .5); c = mel(c, oc, T.or_); g = T.disque * (z == PRONO) * doux(.05, .038, np.hypot(P[:, 0], P[:, 1] + .20)) * (T.N[:, 2] > .3)
    gc = mel(hexa(gem) * .5, hexa(gem), doux(-.05, .04, P[:, 1] + .20 + P[:, 0])) ; c = mel(c, gc, g); c = finir(T, c, T.h, .007, 1.0)
    o = z == OEIL; ir = mel(hexa(oeil) * .3, hexa(oeil), doux(-.3, .8, T.N[:, 2])); c = liste(o, ir, c); a = z == AILE; u, v = T.t, np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); ner = np.minimum(np.abs((v * 5 + u * 1.2) % 1 - .5) / 5, np.abs((u * 7 + v) % 1 - .5) / 9); ner = doux(.022, .008, ner); bo = doux(.86, .98, T.bord)
    c = liste(a, mel(mel(hexa(mem), hexa('#f4e6c0'), .3 + .5 * T.q), hexa(som), np.maximum(ner, bo) * .85), c); alpha = np.where(a, np.clip(.42 + .5 * np.maximum(ner, bo) + .15 * T.q, .3, .95), 1.)
    emi = np.where(o[:, None], ir * .35, 0) + hexa(gem) * (g * .55)[:, None]; me = np.clip(o_ * .85, 0, .85) * (T.or_ > .3); return dict(col=c, emi=emi.astype(f32), rug=np.where(o, .25, np.where(T.or_ > .4, .36 + .15 * T.q, np.where(e | (z == PRONO) | (z == TETE), .40 + .16 * T.q + .2 * T.sillon, .6))).astype(f32), metal=me.astype(f32), alpha=alpha.astype(f32))

def clips(B):
    PT = Pattes(B, {'P1.L': 0, 'P2.R': .04, 'P3.L': .08, 'P1.R': .5, 'P2.L': .54, 'P3.R': .58})
    def ailes(p, ouvre=0, t=0, vol=0):          # ouvre 0..1 : élytres écartés ; ailes déployées et battantes
        for c, s_ in (('L', 1), ('R', -1)):
            p.r('Elytre.' + c, -16 * ouvre, -34 * s_ * ouvre, 58 * s_ * ouvre); e = max(.012, vol); p.s('Aile1.' + c, e, e, e); f = (-38, 8, 44)[round(t * IPS) % 3] * vol; p.r('Aile1.' + c, 0, f * s_, -22 * s_ * (1 - vol)).r('Aile2.' + c, 0, f * .5 * s_)
    def antennes(p, t, a=8): [p.r('Ant.' + c, a * math.sin(t * 7.854 + o), 0, a * .8 * math.sin(t * 3.927 + o)) for c, o in (('L', 0), ('R', 1.4))]
    def mand(p, a): p.r('Mand.L', 0, 0, a).r('Mand.R', 0, 0, -a)
    def repos(p, t, k): p.l('Corps', 0, 0, .008 * S(k, 0, 2)); p.r('Tete', 3 * S(k, .1, 2), 0, 5 * S(k)); q = max(0, S(k, .1)) * .10; ailes(p, q); antennes(p, t); mand(p, 5 * max(0, S(k, 0, 4))); PT.plante(p)
    B.clips['repos'] = (3.2, repos)
    def marche(p, t, k): p.l('Corps', 0, 0, .008 * S(k, 0, 2)); p.r('Corps', 1.5 * S(k, 0, 2), 2.5 * S(k), 2.5 * S(k)); p.r('Tete', 2 * S(k, .2, 2), 0, -3 * S(k)); ailes(p, .03); antennes(p, t, 6); PT.allure(p, k, .28, .08, .62)
    B.clips['marche'] = (.60, marche)
    def course(p, t, k): p.l('Corps', 0, 0, .02 * S(k, 0, 2)); p.r('Corps', 2 + 3 * S(k, .1, 2), 4 * S(k), 4 * S(k)); p.r('Tete', 8); ailes(p, .10 + .04 * S(k, 0, 2)); antennes(p, t, 5); PT.allure(p, k, .56, .13, .52)
    B.clips['course'] = (.33, course)
    def morsure(p, t, k):
        e = C(t, (0, 0), (.27, 1), (.37, -1, 'a'), (.50, -.8), (.85, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .12 * r - .24 * a, .02 * r); p.r('Corps', 6 * r - 8 * a); p.r('Tete', 24 * r - 26 * a); ailes(p, .25 * r); mand(p, C(t, (0, 0), (.25, 30), (.35, 34), (.40, -6, 'a'), (.85, 0))); PT.plante(p)
    B.clips['attaque1'] = (.85, morsure)
    def corne(p, t, k):         # la corne plonge puis arrache vers le haut
        e = C(t, (0, 0), (.34, 1), (.46, -1, 'a'), (.62, -.85), (1.0, 0)); r, a = max(e, 0), max(-e, 0); p.l('Corps', 0, .10 * r - .20 * a, -.05 * r + .08 * a); p.r('Corps', 12 * r - 24 * a); p.r('Tete', 30 * r - 32 * a, 0, 0); ailes(p, .45 * a); PT.plante(p, P1L=(0, -.08 * a, .10 * a), P1R=(0, -.08 * a, .10 * a))
    B.clips['attaque2'] = (1.0, corne)
    def charge(p, t, k):        # ailes ouvertes, course rasante corne baissée
        e = doux(0, .18, k) * doux(1, .86, k); p.l('Corps', 0, 0, .10 * e + .015 * S(k, 0, 6)); p.r('Corps', 12 * e); p.r('Tete', 16 * e); ailes(p, e, t, e); mand(p, 14 * e)
        for i, n in enumerate(PT.n): w = PT.ch[n]; PT.pose(p, n, (0, .10 * e, .12 * e + .02 * S(k, i * .17, 4) * e), Quaternion((1, 0, 0), math.radians(24 * e)))
    B.clips['charge'] = (1.0, charge)
    def frappe(p, t, k):        # s'élève sur ses ailes et retombe de tout son poids
        z = C(t, (0, 0), (.14, -.06), (.48, .58, 'v'), (.56, .58), (.68, -.10, 'a'), (.82, .02), (1.1, 0)); v = C(t, (0, 0), (.14, 1), (.55, 1), (.75, .0), (1.1, 0)); p.l('Racine', 0, 0, max(z, 0)); p.l('Corps', 0, 0, min(z, 0)); p.r('Corps', C(t, (0, 0), (.45, -16), (.66, 8, 'a'), (1.1, 0))); ailes(p, v, t, v); mand(p, 16 * v)
        for n in PT.n: d = PT.ch[n]; h = max(z, 0); PT.pose(p, n, (d.x * -.12 * (h > .02), 0, h * .92))
    B.clips['frappe_sol'] = (1.1, frappe)
    def touche(p, t, k): e = C(t, (0, 0), (.06, 1, 'v'), (.40, 0)); p.l('Corps', 0, .09 * e, -.05 * e); p.r('Corps', -8 * e, 8 * e, 6 * e); p.r('Tete', -14 * e); ailes(p, .35 * e); mand(p, 20 * e); PT.plante(p)
    B.clips['touche'] = (.40, touche)
    def rugit(p, t, k): e = C(t, (0, 0), (.25, 1, 'd'), (.95, 1), (1.25, 0)); p.l('Corps', 0, .03 * e, .06 * e); p.r('Corps', -16 * e); p.r('Tete', -12 * e + 3 * math.sin(t * 40) * e); ailes(p, e, t, .9 * e); mand(p, (20 + 12 * math.sin(t * 30)) * e); PT.plante(p, P1L=(0, -.04 * e, .14 * e), P1R=(0, -.04 * e, .14 * e))
    B.clips['rugit'] = (1.25, rugit)
    def mort(p, t, k):          # projeté sur le dos, pattes qui pédalent puis se replient
        r = C(t, (0, 0), (.16, -14, 'v'), (.50, -168, 'a'), (.62, -188), (.78, -176), (.92, -180)); z = C(t, (0, 0), (.24, .42, 'v'), (.52, -.01, 'a'), (.62, .06, 'v'), (.74, .0, 'a')); p.l('Corps', 0, 0, z); p.r('Corps', 0, r, 0); f = C(t, (0, 0), (.6, .2), (1.4, 1)); tr = math.sin(t * 26) * doux(.45, .6, t) * doux(1.45, 1.0, t); ailes(p, C(t, (0, 0), (.3, .30), (.55, .05), (1.5, .02))); p.r('Tete', 14 * f); mand(p, 14 * f); antennes(p, t, 4 * (1 - f))
        for n in PT.n:
            s_ = 1 if n[-1] == 'L' else -1; a = math.radians(ANG[n[:2]]); ax = Vector((math.cos(a), math.sin(a) * s_, 0))
            for x, g in (('a', -20), ('b', 66), ('c', 40)): p.q[PT.os(n, x)] = Quaternion(ax, math.radians(g * f + tr * (18 if n[1] in '13' else -18)))
    B.clips['mort'] = (1.5, mort)
    def etourdi(p, t, k): p.l('Corps', .02 * S(k), 0, -.07); p.r('Corps', 5, 9 * S(k), 7 * S(k, .2)); p.r('Tete', 14, 8 * S(k, .3)); ailes(p, .16 + .05 * S(k, 0, 2)); antennes(p, t, 16); mand(p, 10); PT.plante(p)
    B.clips['etourdi'] = (1.6, etourdi)
    def apparait(p, t, k):      # arrive en vol, se pose, referme ses élytres
        z = C(t, (0, 1.5), (.55, .06, 'v'), (.62, -.05, 'a'), (.80, .01), (1.15, 0)); v = C(t, (0, 1), (.62, 1), (.90, 0)); o = C(t, (0, 1), (.74, 1), (1.05, 0, 'a')); p.l('Racine', 0, C(t, (0, .9), (.55, .02, 'v'), (.62, 0)), max(z, 0)); p.l('Corps', 0, 0, min(z, 0)); p.r('Corps', C(t, (0, 20), (.45, -12), (.62, 4), (1, 0))); ailes(p, o, t, v); antennes(p, t)
        for n in PT.n: h = p.M('Racine').translation; PT.pose(p, n, (0, h.y, h.z + .06 * min(1, max(z, 0) * 4)))
    B.clips['apparait'] = (1.15, apparait)

FICHE = dict(alias={'sprint': 'course', 'morsure': 'attaque1', 'attaque3': 'frappe_sol', 'saut_attaque': 'frappe_sol', 'lourde': 'attaque2', 'balayage': 'attaque2', 'dash': 'charge', 'cri': 'rugit', 'invoque': 'rugit', 'incante': 'rugit', 'lance_sort': 'rugit', 'souffle': 'rugit'}, height=.65, allures={'marche': .28 / .62 / .60, 'course': .56 / .52 / .33}, emissif=1.7, voile='membrane')
