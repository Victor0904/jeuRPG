# Allures et gestes communs aux dragons. Angles en degrés, longueurs en unités du génome (× K). Temps en secondes, k = avancement 0..1.
from betes import *
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
Q = lambda axe, deg: Quaternion(axe, math.radians(deg))
def cadre(d, n): d = Vector(d).normalized(); n = Vector(n); n = (n - d * n.dot(d)).normalized(); return Matrix((d, n, d.cross(n))).transposed()
def miroir_q(q): return Quaternion((q.w, q.x, -q.y, -q.z))

# aile repliée : direction de chaque os (gauche) et normale du dessus de la membrane, tournée vers l'extérieur
PLIEE = {'Aile1': ((.30, .92, .24), (.80, -.35, .48)), 'Aile2': ((.13, -.90, .42), (.96, .20, .12)), 'Aile3': ((.0, .95, -.30), (1, 0, .10)),
         'D1': ((-.02, .97, -.20), (1, 0, .06)), 'D2': ((-.05, .95, -.32), (1, 0, .06)), 'D3': ((-.075, .91, -.43), (1, 0, .06)), 'D4': ((-.10, .84, -.56), (1, 0, .06))}

class Corps:
    def __init__(s, B, G):
        s.B, s.G, s.k = B, G, G['K']; s.nc, s.nq = len(G['cou']) - 1, len(G['queue']) - 1; s.os = ['Aile1', 'Aile2', 'Aile3'] + [f'D{i}{j}' for i in range(1, 5) for j in (1, 2, 3)]; s.axe, s.q1 = {}, {}; A = {'Thorax': Matrix.Identity(3)}
        for n in s.os:                                   # rotation locale repliée et axe de flexion vers le haut
            h, t, par = B.sq[n + '.L']; d = Vector(t - h); up = Vector((0, 0, 1)); s.axe[n] = d.cross(up).normalized(); dr, nr = G.get('pliee', PLIEE)[n if n[0] == 'A' else n[:2]]; dr = Vector(dr)
            if n[0] == 'D': dr = dr + Vector((-.03, 0, -.07)) * (int(n[2]) - 1)
            A[n] = cadre(dr, nr) @ cadre(d, up).transposed(); s.q1[n] = (A[par.split('.')[0]].transposed() @ A[n]).to_quaternion()
        s.pli = {n: Vector(np.array(B.sq[n + '.L'][1]) - np.array(B.sq[n + '.L'][0])).normalized() for n in ('Pli1', 'Pli2')}
        s.pied = {(a, c): Vector(B.sq[f'Doigts{a}.{c}'][0]) for a in ('Av', 'Ar') for c in 'LR'}
    # ── ailes
    def aile(s, p, pli=0., leve=0., avance=0., vrille=0., coude=0., poignet=0., doigts=0., eventail=0., cote='LR'):
        """pli 0 étendue, 1 repliée ; leve : relève l'épaule ; coude, poignet, doigts : flexion vers le haut ; eventail > 0 resserre les doigts"""
        for n in s.os:
            q = Quaternion().slerp(s.q1[n], min(1, max(0, pli))); f = {'Aile1': 0, 'Aile2': coude, 'Aile3': poignet}.get(n, doigts)
            if f: q = q @ Quaternion(s.axe[n], math.radians(f))
            if n == 'Aile1': q = Q(Z, -avance) @ Q(Y, -leve) @ Q(X, vrille) @ q
            if eventail and n in ('D11', 'D21', 'D31', 'D41'): q = q @ Q(Z, eventail * (int(n[1]) - 2.5) * -9)
            for c in cote: p.q[f'{n}.{c}'] = q if c == 'L' else miroir_q(q)
        for n in ('Pli1', 'Pli2'):
            q = Quaternion(s.pli[n], math.radians(s.G.get('rabat', 125) * min(1, max(0, pli))))
            for c in cote: p.q[f'{n}.{c}'] = q if c == 'L' else miroir_q(q)
    def battement(s, p, f, force=1., haut=8., **o):
        """coup d'aile à la phase f (0 = ailes hautes, 0,46 = ailes basses) : l'épaule mène, le bout suit, l'aile se referme en remontant"""
        f = f % 1; w = f / .46 * .5 if f < .46 else .5 + (f - .46) / .54 * .5; c = lambda r: math.cos(2 * math.pi * (w - r)); v = lambda r: math.sin(2 * math.pi * (w - r)); m = max(0, -v(.04))
        s.aile(p, pli=o.get('pli', 0) + .30 * force * m**1.3, leve=haut + 38 * force * c(0), avance=o.get('avance', 0) + 7 * force * v(.05) , vrille=o.get('vrille', 0) - 11 * force * v(.02), coude=9 * force * v(.05) - 3, poignet=13 * force * v(.11) - 3, doigts=8.5 * force * v(.17) + 1.5, eventail=.35 * m)
        return w
    # ── chaînes
    def cou(s, p, t=0., l=0., r=0., prof=None):
        """tangage, lacet, roulis répartis ; prof = tangages ajoutés os par os, de la base à la nuque"""
        for i in range(s.nc): p.r(f'Cou{i+1}', t / s.nc + (prof[i] if prof else 0), r / s.nc, l / s.nc)
    def queue(s, p, fn):
        """fn(i, u) → (tangage, roulis, lacet) ; i = rang, u = 0 à la base, 1 au bout"""
        for i in range(s.nq): p.r(f'Queue{i+1}', *fn(i, i / (s.nq - 1)))
    def face(s, p, bouche=0., paupiere=0., collerette=0.):
        p.r('Machoire', bouche)
        for c, g in (('L', 1), ('R', -1)): p.r(f'Paupiere.{c}', paupiere); p.r(f'Oreille.{c}', 0, 0, g * collerette)
    # ── pattes
    def patte(s, p, a, c, d=(0, 0, 0), alpha=0., orteils=0., corps=None, lacet=0.):
        """pose la plante à son appui de repos + d ; alpha couche le métacarpe vers l'arrière ; corps = os dont le repère porte la cible (vol)"""
        k = s.k; g = 1 if c == 'L' else -1; cible = s.pied[a, c] + Vector((d[0] * g, d[1], d[2])) * k; q = Q(Z, lacet * g) @ Q(X, alpha); A, F, M = (('Bras', 'AvantBras', 'Main') if a == 'Av' else ('Cuisse', 'Tibia', 'Metatarse')); m = f'{M}.{c}'
        if corps: M4 = p.M(corps); cible = M4 @ cible; q = M4.to_quaternion() @ q
        p.ik(f'{A}.{c}', f'{F}.{c}', m, cible + q @ (Vector(s.B.sq[m][0]) - s.pied[a, c]), q); p.r(f'Doigts{a}.{c}', orteils)
    def appuis(s, p, sauf=()):
        for a in ('Av', 'Ar'):
            for c in 'LR':
                if (a, c) not in sauf: s.patte(p, a, c)
    def rentre(s, p, e=1., dep=0.):
        """pattes repliées en vol : les avant contre le poitrail, les arrière le long de la queue ; e = 0..1"""
        av, ar = s.G.get('rentre', (((-.05, .30, .86), 96, 34), ((-.07, .98, 1.06), 100, 28))); m = lambda a, b: a + (b - a) * e
        for c in 'LR':
            d = dep * (1 if c == 'L' else -1); s.patte(p, 'Av', c, [x * e + (d if j == 2 else 0) for j, x in enumerate(av[0])], av[1] * e, av[2] * e, 'Thorax'); s.patte(p, 'Ar', c, [x * e - (d if j == 2 else 0) for j, x in enumerate(ar[0])], ar[1] * e, ar[2] * e, 'Bassin')
    def marche(s, p, k, phases, foulee, levee, appui, deroule=34, sort=.0):
        """cycle sur place : vitesse au sol = foulee × K / (appui × durée)"""
        for (a, c), ph in phases.items():
            f = (k + ph) % 1
            if f < appui: x = f / appui; y, h, al = foulee * (x - .5), 0, deroule * doux(.62, 1, x); s.patte(p, a, c, (0, y, .10 * doux(.72, 1, x) * levee / .3), al, -al * .85)
            else: x = (f - appui) / (1 - appui); e = x * x * (3 - 2 * x); al = C(x, (0, deroule), (.35, deroule * 1.5), (.85, -8), (1, 0)); s.patte(p, a, c, (sort * math.sin(math.pi * x), foulee * (.5 - e), levee * math.sin(math.pi * x**.85)**.9 + .10 * levee / .3 * (1 - x)**3), al, C(x, (0, -deroule * .85), (.3, 22), (.8, -14), (1, 0)))
    def tronc(s, p, z=0., y=0., x=0., tang=0., roul=0., lac=0., flex=0., tors=0.):
        """corps entier ; flex > 0 creuse l'avant et l'arrière vers le bas (dos rond), tors = torsion latérale de la colonne"""
        p.l('Corps', x * s.k, y * s.k, z * s.k).r('Corps', tang, roul, lac).r('Thorax', flex, 0, tors).r('Bassin', -flex, 0, -tors)

VOL_COU = [9, 8, 6, 2, -3, -7]
MARCHE = {('Ar', 'L'): 0., ('Av', 'L'): .77, ('Ar', 'R'): .5, ('Av', 'R'): .27}
GALOP = {('Ar', 'L'): 0., ('Ar', 'R'): .09, ('Av', 'R'): .47, ('Av', 'L'): .57}

def clips_communs(B, G):
    s = Corps(B, G); T_ = G.get('tempo', 1.); W = lambda k, ph=0, n=1: math.sin(2 * math.pi * (k * n + ph)); onde = lambda t, A, f, i, r=.09: A * math.sin(2 * math.pi * (t * f - i * r)); clip = lambda nom, d, fn: B.clips.__setitem__(nom, (round(d * T_ * IPS) / IPS, fn)); s.clip = clip
    nq = s.nq
    # ── au sol
    def repos(p, t, k):
        r = W(k, 0, 2); reg = C(k, (0, 0), (.10, 0), (.20, 1), (.40, 1), (.52, -.75), (.70, -.75), (.82, 0), (1, 0)); bas = C(k, (0, 0), (.42, 0), (.55, .5), (.68, .5), (.8, 0), (1, 0)); fr = C(k, (0, 0), (.60, 0), (.64, 1), (.70, .2), (.75, .7), (.83, 0), (1, 0))
        s.tronc(p, z=-.02 + .014 * r, tang=.5 * r, roul=.6 * W(k), x=.012 * W(k)); s.appuis(p); s.cou(p, -2 + 1.6 * W(k, .08, 2) + 9 * bas, 26 * reg, 0, [-3, -2, 0, 1, 2, 2]); p.r('Tete', 4 - 5 * bas + 1.2 * W(k, .15, 2), 9 * reg, 11 * reg)
        s.aile(p, 1 - .035 * fr, leve=1.2 * r + 5 * fr, coude=1.5 * W(k, .1, 2)); s.queue(p, lambda i, u: (C(u, (0, 3), (.5, 1), (1, -3)) + .7 * W(k, -.1 * i, 2), 0, (1.2 + 4.2 * u) * W(k, -.085 * i)))
        cl = max(C(k, (0, 0), (.145, 0), (.155, 1), (.165, 1), (.185, 0)), C(k, (0, 0), (.50, 0), (.51, 1), (.52, 1), (.54, 0)), C(k, (0, 0), (.86, 0), (.87, 1), (.88, 1), (.90, 0))); s.face(p, 1.5 + 1.2 * W(k, .05, 2), 62 * cl, -10 + 16 * abs(reg) * (reg < 0) + 3 * r)
    clip('repos', 6., repos)
    def marche(p, t, k):
        s.tronc(p, z=-.05 + .030 * W(k, .10, 2), tang=1.2 * W(k, .3, 2), roul=2.6 * W(k, .02), lac=1.6 * W(k, .22), x=.03 * W(k, .25), tors=3.4 * W(k, .20)); s.marche(p, k, MARCHE, 1.02, .30, .62, sort=.05)
        for c, ph in (('L', .77), ('R', .27)): p.r(f'Epaule.{c}', 7 * W(k, ph + .2))
        s.cou(p, 5 + 3.0 * W(k, .42, 2), -5 * W(k, .20), 0, [3, 2, 0, -1, -2, -2]); p.r('Tete', 2 - 2.4 * W(k, .36, 2), 0, 2 * W(k, .15)); s.aile(p, .97, leve=2.4 * W(k, .55, 2), coude=2.5 * W(k, .65, 2), poignet=1.5 * W(k, .7, 2)); s.queue(p, lambda i, u: (C(u, (0, 2), (1, -2)) + 1.0 * W(k, .2 - .1 * i, 2), 0, (2.6 + 4.4 * u) * W(k, .10 - .095 * i))); s.face(p, 3 + 2 * W(k, .1, 2), 0, -12)
    clip('marche', 1.2, marche)
    def course(p, t, k):
        e = W(k, .12); s.tronc(p, z=.02 + .13 * W(k, -.02), tang=-5.5 * W(k, .25) - 1, flex=8.5 * W(k, .33), roul=1.6 * W(k)); s.marche(p, k, GALOP, 1.62, .46, .34, 46); s.cou(p, 13 - 8 * W(k, .22), 0, 0, [5, 4, 2, 0, -2, -3]); p.r('Tete', -3 + 6 * W(k, .14))
        s.aile(p, .80 + .05 * e, leve=9 + 9 * W(k, .85), coude=6 * W(k, .75), poignet=5 * W(k, .65), doigts=2.5 * W(k, .55), avance=-4); s.queue(p, lambda i, u: (-1.5 + (3.0 + 3.5 * u) * W(k, .30 - .085 * i), 0, 1.6 * W(k, -.09 * i))); s.face(p, 9 + 4 * W(k, .2), 4, -24)
    clip('course', .70, course)
    def rugissement(p, t, k):
        e = C(k, (0, 0), (.20, -.55), (.32, 1, 'd'), (.72, 1), (1, 0)); v = (1 if .32 < k < .74 else 0) * math.sin(t * 46) * C(k, (.32, 1), (.74, .3)); o = C(k, (0, 0), (.20, .35), (.36, 1, 'd'), (.72, .92), (1, 0)); a, r = max(e, 0), max(-e, 0) / .55
        s.tronc(p, z=-.10 * r - .05 * a, y=.12 * r - .10 * a, tang=-5 * r + 3 * a); s.appuis(p); s.cou(p, -24 * r + 16 * a + .8 * v, 6 * W(k, 0, 1) * a, 0, [(-7 * r - 9 * a), (-4 * r - 3 * a), 0, 3 * a, 6 * r + 3 * a, 10 * r + 1 * a]); p.r('Tete', 16 * r - 17 * a + 1.3 * v, 4 * W(k, .1) * a)
        s.aile(p, 1 - .74 * o, leve=6 + 34 * o + 1.2 * v, avance=6 * o, vrille=8 * o, coude=5 * o + v, poignet=5 * o, doigts=3 * o + .8 * v); s.queue(p, lambda i, u: ((-4 + 3 * u) * a + 3 * r, 0, (3 + 8 * u) * a * math.sin(t * 7.5 - i * .55) + 2 * W(k, -.08 * i))); s.face(p, C(k, (0, 2), (.20, 8), (.31, 30, 'd'), (.70, 27), (.84, 6), (1, 2)) + 1.5 * v, 16 * a, -10 + 34 * a)
    clip('rugissement', 2.6, rugissement)
    # ── en vol
    def corps_vol(p, k, f, a=1., tang=0.):
        s.tronc(p, z=-.15 * a * math.cos(2 * math.pi * (f - .13)), tang=tang + 2.6 * a * math.sin(2 * math.pi * (f - .05)), flex=2.2 * a * math.sin(2 * math.pi * (f + .02)))
        s.cou(p, 3.2 * a * math.cos(2 * math.pi * (f - .20)) - tang * .6, 0, 0, VOL_COU); p.r('Tete', -3 - tang * .4 - 3.0 * a * math.cos(2 * math.pi * (f - .27))); s.rentre(p, 1, .02 * a * math.sin(2 * math.pi * f)); s.queue(p, lambda i, u: (C(u, (0, 3), (.5, 0), (1, -3)) + (1.6 + 2.6 * u) * a * math.cos(2 * math.pi * (f - .18 - .075 * i)), 0, .9 * W(k, -.08 * i)))
    def vol(p, t, k): corps_vol(p, k, k); s.battement(p, k); s.face(p, 2 + 1.5 * W(k), 0, -26)
    clip('vol', 1.13, vol)
    def ailes_plane(p, k, cote='LR', leve=0., pli=0., ph=0.):
        s.aile(p, pli + .02 * W(k, ph), leve=7 + leve + 2.2 * W(k, ph) + .8 * W(k, ph + .3, 3), vrille=2 + 1.6 * W(k, ph + .2, 2), coude=-1 + 1.2 * W(k, ph + .4), poignet=2 + 1.8 * W(k, ph + .3), doigts=2.4 + 1.1 * W(k, ph + .15) + .5 * W(k, ph + .1, 5), cote=cote)
    def plane(p, t, k): corps_vol(p, k, k, .22); ailes_plane(p, k); p.r('Corps', 0, 1.2 * W(k)); s.cou(p, 0, 3 * W(k, .1)); s.face(p, 1 + W(k, .2), 60 * C(k, (0, 0), (.44, 0), (.455, 1), (.47, 1), (.49, 0)), -30 + 2 * W(k, 0, 5))
    clip('plane', 4., plane)
    def pique(p, t, k):
        v = W(k, 0, 6); s.tronc(p, z=.02 * W(k, 0, 2), roul=1.4 * W(k), tang=.4 * W(k, .3, 2)); s.cou(p, 9 + .5 * W(k, .1, 3), 0, 0, [9, 8, 6, 3, -4, -9]); p.r('Tete', -5 + .5 * v, 0, .6 * W(k)); s.rentre(p, 1.); p.r('Main.L', 6).r('Main.R', 6)
        s.aile(p, .64 + .012 * W(k, .2, 2), leve=4 + 1.3 * W(k, .1, 2), avance=-9, vrille=-3, coude=1.2 * W(k, 0, 3), poignet=1.6 * W(k, .1, 6), doigts=1.4 * W(k, .25, 6), eventail=.5); s.queue(p, lambda i, u: (-1.2 * (1 - u) + (.4 + 1.4 * u) * W(k, -.12 * i, 3), 0, (.3 + 1.2 * u) * W(k, .2 - .11 * i, 2))); s.face(p, 0, 14, -52 + 3 * v)
    clip('pique', 1.4, pique)
    def virage(g):                                       # g = +1 vers la gauche
        def f(p, t, k):
            corps_vol(p, k, k, .30); p.r('Corps', 0, 10 * g + 1.5 * W(k, 0, 2), 0).r('Thorax', 0, 0, 4 * g).r('Bassin', 0, 0, -4 * g); s.cou(p, -4, 21 * g, -7 * g); p.r('Tete', 0, -5 * g, 9 * g); D, E_ = ('L', 'R') if g > 0 else ('R', 'L')
            ailes_plane(p, k, D, leve=-5, pli=.13); s.aile(p, .0, leve=15 + 3 * W(k, .1, 2), avance=5, vrille=6, coude=2, poignet=4 + 2 * W(k, .2, 2), doigts=3.5 + W(k, .3, 2), cote=E_); s.queue(p, lambda i, u: (0, 0, -(1.8 + 2.4 * u) * g + .8 * W(k, -.09 * i, 2))); s.face(p, 2, 0, -24)
        return f
    clip('virage_g', 2.4, virage(1)); clip('virage_d', 2.4, virage(-1))
    def frein(p, t, k, a=1.):
        """cabré, ailes en parachute qui brassent l'air vers l'avant : sert aussi de vol sur place"""
        f = k; s.tronc(p, z=-.16 * math.cos(2 * math.pi * (f - .13)), tang=-31 * a + 3 * math.sin(2 * math.pi * f), flex=-2 + 3 * W(f, .1)); w = s.battement(p, f, .95, 14, avance=12, vrille=16); s.cou(p, 25 * a + 3 * math.cos(2 * math.pi * (f - .22)), 0, 0, [-5, -2, 3, 5, 3, 0]); p.r('Tete', 13 * a - 3 * math.cos(2 * math.pi * (f - .3)))
        for c, ph in (('L', 0), ('R', .12)): s.patte(p, 'Av', c, (-.02, -.10 + .05 * W(f, ph), .30 + .06 * W(f, ph + .2)), 24, -30, 'Thorax'); s.patte(p, 'Ar', c, (.03, .10 + .05 * W(f, ph + .4), .10 + .05 * W(f, ph + .1)), 30, -36, 'Bassin')
        s.queue(p, lambda i, u: (C(u, (0, -6), (.5, -3), (1, 5)) + (1.8 + 3 * u) * math.cos(2 * math.pi * (f - .2 - .08 * i)), 0, 1.4 * W(k, -.1 * i))); s.face(p, 6 + 3 * W(f), 0, 6)
    clip('freinage', 1.0, frein)
    def decollage(p, t, k):
        a = C(k, (0, 0), (.20, 1), (.34, 0, 'a'), (1, 0)); b = C(k, (0, 0), (.20, 0), (.40, 1, 'v'), (.80, .5), (1, 0)); r = C(k, (0, 0), (.32, 0), (.80, 1), (1, 1)); L = lambda x, y, e=r: x + (y - x) * e
        s.tronc(p, z=-.36 * a + .20 * b - .15 * r * math.cos(2 * math.pi * -.13), y=.12 * a - .10 * b, tang=5 * a - 27 * b, flex=5 * a - 5 * b); f = C(k, (0, 0), (.30, 0), (1, 1, 'l'))
        if k < .30: s.aile(p, C(k, (0, 1), (.24, .10), (.30, 0)), leve=C(k, (0, 0), (.27, 56), (.30, 54)), vrille=6 * a, coude=C(k, (0, 0), (.15, -12), (.30, -3)), poignet=C(k, (0, 0), (.18, -14), (.30, -6)), doigts=C(k, (0, 0), (.20, -7), (.30, -4)))
        else: q = (k - .30) / .70; s.battement(p, q, 1.25 - .25 * q, 14 - 6 * q)
        for c in 'LR':
            if k < .33: s.patte(p, 'Av', c, (0, 0, .18 * doux(.24, .33, k)), 30 * doux(.22, .33, k), -20 * doux(.22, .33, k)); s.patte(p, 'Ar', c, (0, .0, 0), 26 * doux(.24, .33, k), -24 * doux(.24, .33, k))
        if k >= .33:                                     # les pattes quittent le sol tendues, puis se rangent
            e = C(k, (.33, 0), (.86, 1), (1, 1)); av, ar = G.get('rentre', (((-.05, .30, .86), 96, 34), ((-.07, .98, 1.06), 100, 28)))
            for c in 'LR': s.patte(p, 'Av', c, [x * e + y * (1 - e) for x, y in zip(av[0], (0, .10, .05))], L(30, av[1], e), L(-20, av[2], e), 'Thorax'); s.patte(p, 'Ar', c, [x * e + y * (1 - e) for x, y in zip(ar[0], (0, .35, -.16))], L(48, ar[1], e), L(-10, ar[2], e), 'Bassin')
        s.cou(p, 10 * a - 6 * b + 3.2 * r * math.cos(2 * math.pi * -.2) - 0, 0, 0, [x * r for x in VOL_COU]); p.r('Tete', -8 * a + 12 * b - 3 * r - 3 * r * math.cos(2 * math.pi * -.27)); s.queue(p, lambda i, u: (4 * a - (5 - 3 * u) * b + r * (C(u, (0, 3), (.5, 0), (1, -3)) + (1.6 + 2.6 * u) * math.cos(2 * math.pi * (f - .18 - .075 * i))) * f, 0, 0)); s.face(p, C(k, (0, 2), (.3, 12), (.6, 14), (1, 2)), 0, -26 * r + 14 * b)
    clip('decollage', 1.6, decollage)
    def atterrissage(p, t, k):
        a = C(k, (0, .25), (.16, 1, 'v'), (.42, .15), (.55, .28), (.8, 0), (1, 0)); c_ = C(k, (0, 1), (.22, .12), (.4, 0), (1, 0)); o = C(k, (0, 0), (.24, 0), (.74, 1), (1, 1)); s.tronc(p, z=-.36 * a + .06 * c_, y=.10 * c_ - .06 * a, tang=-15 * c_ + 4 * a, flex=5 * a); s.appuis(p)
        s.aile(p, o, leve=C(k, (0, 44), (.20, -6, 'v'), (.40, 30), (.70, 6), (1, 0)), avance=C(k, (0, 14), (.2, 24), (.45, 4), (1, 0)), vrille=C(k, (0, 18), (.4, 6), (.8, 0)), coude=C(k, (0, -4), (.12, 9), (.35, -8), (.6, 4), (.9, 0)), poignet=C(k, (0, -6), (.14, 14), (.38, -10), (.65, 4), (.9, 0)), doigts=C(k, (0, -3), (.16, 9), (.42, -6), (.7, 1), (.9, 0)))
        s.cou(p, 12 * c_ + 16 * a - 2, 0, 0, [-3 - 2 * c_, -2, 0, 1, 2, 2]); p.r('Tete', 4 + 6 * c_ - 13 * a); s.queue(p, lambda i, u: ((-5 + 8 * u) * c_ + (4 - 7 * u) * a + C(u, (0, 3), (.5, 1), (1, -3)) * (1 - c_), 0, 2.5 * u * math.sin(6 * k - i * .5) * (1 - k))); s.face(p, C(k, (0, 8), (.15, 14), (.5, 2), (1, 1.5)), C(k, (0, 0), (.12, 40), (.3, 0)), C(k, (0, 8), (.3, 16), (1, -10)))
    clip('atterrissage', 1.5, atterrissage)
    return s
