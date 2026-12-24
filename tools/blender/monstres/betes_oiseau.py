# Petit oiseau (décor vivant) : modelé ailes ouvertes, repliées par les os quand il est posé.
from betes import *
CORPS, AILE, QUEUE, BEC, OEIL, PATTE = range(1, 7)

def construire(B):
    B.os('Racine', (0, 0, 0), (0, 0, .04)); B.os('Corps', (0, .02, .095), (0, -.06, .12), 'Racine'); B.os('Tete', (0, -.065, .128), (0, -.12, .150), 'Corps'); B.os('Queue', (0, .075, .085), (0, .18, .075), 'Corps'); B.os('Aile1.L', (.030, -.040, .122), (.105, -.035, .124), 'Corps'); B.os('Aile2.L', (.105, -.035, .124), (.21, .0, .122), 'Aile1.L'); B.os('Patte.L', (.015, .008, .068), (.016, .0, .0), 'Corps')
    c = [B.loft([(0, .095, .083), (0, .055, .090), (0, .005, .098), (0, -.045, .112), (0, -.080, .135), (0, -.100, .152)], [(.010, .008), (.029, .027), (.041, .040), (.039, .040), (.030, .031), (.024, .024)], ['Corps', 'Tete'], 16, 14, zone=CORPS, flou=.015), B.boule((0, -.093, .152), (.0305, .034, .030), 'Tete', 14, 9, zone=CORPS), B.boule((.018, .012, .072), (.015, .020, .018), 'Corps', 8, 6, zone=CORPS, mir=True)]
    B.fusion(c, .004, 330, lisse=2, lisse_poids=3)
    B.loft([(0, -.120, .152), (0, -.134, .150), (0, -.153, .144)], [(.0085, .0090), (.0055, .0065), (0, 0)], 'Tete', 8, 6, zone=BEC, dens=1.4); B.boule((.0245, -.106, .158), (.0055, .0070, .0070), 'Tete', 8, 6, zone=OEIL, mir=True, dens=2)
    def aile(u, v): ch = np.interp(u, [0, .30, .55, .85, 1], [.062, .070, .068, .046, .010]); dent = 1 - .10 * (np.abs((u * 9) % 1 - .5) * 2) * (v > .9); return np.stack([.026 + .185 * u, -.046 + .020 * np.sin(u * 2.6) * u + .026 * u * u + ch * v * dent, .124 + .012 * np.sin(math.pi * v) * (1 - u * .6) - .004 * u], -1)
    B.grille(aile, 10, 6, ['Aile1.L', 'Aile2.L'], ep=.0028, zone=AILE, mir=True, flou=.02, dens_dos=.8, fantome=True)
    B.grille(lambda u, v: np.stack([(v - .5) * (.020 + .036 * u), .078 + .105 * u - .012 * np.abs(2 * v - 1)**2 * -1 * u, .088 - .010 * u - .006 * np.abs(2 * v - 1)], -1), 5, 6, 'Queue', ep=.002, zone=QUEUE, dens_dos=.8)
    B.loft([(.016, .008, .062), (.017, .012, .032), (.017, .002, .006)], [.0042, .0026, .0026], 'Patte.L', 6, 5, zone=PATTE, mir=True)
    for a in (-34, 0, 34, 180): d = np.array([math.sin(math.radians(a)), -math.cos(math.radians(a)), 0]); B.griffe((.017, .002, .005), np.array([.017, .002, .0]) + d * .022, (0, 0, .003), .0024, 'Patte.L', 5, 3, zone=PATTE, mir=True)
    B.attache.update(tete='Tete', torse='Corps', sol='Racine', dos='Corps')

def relief(T):
    P, z = T.P, T.zone; T.q = fbm(P, 40, 3, 3); D = np.tile(np.array([0, 1, -.3], f32), (len(P), 1)); _, T.u, T.v, T.al = T.tuiles(z == CORPS, D, .018, .011, .0075, 'ecaille', 1, .35, .1); y = np.arctan2(T.sa, T.ca) % (2 * math.pi) / (2 * math.pi); T.y = y
    w = z == AILE; r = np.where(y > .52, T.t * 9 - y * 1.6, T.t * 13 + .5 * (y > .28) - y * 1.2); T.pl = np.abs(r % 1 - .5) * 2; T.rang = np.where(y > .52, (y - .52) / .48, np.where(y > .28, (y - .28) / .24, y / .28)); qf = z == QUEUE; T.pl = np.where(qf, np.abs((y * 6) % 1 - .5) * 2, T.pl)
    return ((z == CORPS) * .0006 * T.u + (w | qf) * (.0007 * (1 - T.pl**3) + w * .0006 * T.rang)).astype(f32)

#                 dos        ailes     barre      poitrine   ventre     joue       bec
TEINTES = {'rougegorge': ('#5e4a34', '#4a3a2c', '#8f7450', '#d9622a', '#e9dfca', '#d9622a', '#3a2c22'),
           'mesange':    ('#5a7a4a', '#33587e', '#e8ecec', '#e6c444', '#efd978', '#f4f2e8', '#24262c'),
           'corbeau':    ('#1b1d26', '#14161e', '#3b4358', '#20222b', '#262831', '#20222b', '#15151a'),
           'moineau':    ('#7a5a3c', '#5c3f2a', '#e0cba0', '#b7a488', '#d9ccb4', '#cfc2aa', '#5a4636')}
def couleurs(T, te):
    dos, ai, ba, po, ve, jo, be = TEINTES[te]; z, P, n = T.zone, T.P, len(T.P); un = np.ones((n, 1), f32); h = T.N[:, 2] + T.q * .3; b = doux(.15, -.25, h - .6 * T.N[:, 1] * -1 * -1)
    c = mel(hexa(dos) * un, hexa(ve), doux(.05, -.35, h)); f = doux(.03, -.03, P[:, 1]) * doux(.35, -.25, T.N[:, 2] + T.N[:, 1] * .7 + T.q * .2); c = mel(c, hexa(po), f); jv = doux(-.080, -.092, P[:, 1]) * doux(.165, .155, P[:, 2] + T.q * .004); c = mel(c, hexa(jo), jv)
    if te == 'mesange': c = mel(c, hexa('#2a3f66'), doux(.166, .172, P[:, 2])); c = mel(c, hexa('#1c1f2a'), np.maximum(doux(.0045, .002, np.abs(P[:, 2] - .158 - (P[:, 1] + .1) * .1)) * (P[:, 1] < -.07), doux(.012, .006, np.abs(P[:, 0])) * (T.N[:, 1] < -.2) * (P[:, 2] < .145)))
    if te == 'moineau': c = mel(c, hexa('#3a2a1e'), (T.al > .6) * doux(.0, .3, T.N[:, 2]) * .7)
    c = c * (1 + (T.al - .5) * .20 + (T.u - .5) * .26)[:, None]; w = (z == AILE) | (z == QUEUE); cw = mel(hexa(ai) * un, hexa(dos), (T.rang < .9) * (T.y < .28) * .7); cw = mel(cw, hexa(ba), np.where(z == AILE, doux(.80, .95, T.rang) * (T.y < .52), 0) * .85 + doux(.8, 1., T.pl) * .22); cw = cw * (1 - .28 * doux(.75, 1, T.pl))[:, None] * (.86 + .22 * T.rang)[:, None]; c = liste(w, cw, c)
    c = liste(z == BEC, mel(hexa(be) * un, hexa('#c9a05a') if te != 'corbeau' else hexa('#3a3a42'), doux(.3, 1, T.t) * .5), c); c = liste(z == PATTE, hexa('#5a4234') if te != 'corbeau' else hexa('#1c1b20'), c); c = finir(T, c, T.h, .003, 1., ao=.7); e = z == OEIL; c = liste(e, mel(hexa('#120c0c') * un, hexa('#fff6e4'), doux(.86, .93, T.N[:, 2] * .8 + np.abs(T.N[:, 0]) * .5 - T.N[:, 1] * .2)), c)
    return dict(col=c, rug=np.where(e, .2, .45 if te == 'corbeau' else .8).astype(f32))

def clips(B):
    def plie(p, e=1.0, fr=0):        # aile repliée le long du flanc
        for c, s_ in (('L', 1), ('R', -1)): p.r('Aile1.' + c, -17 * e, 0, 0).r('Aile1.' + c, 0, 55 * s_ * e, 0).r('Aile1.' + c, 0, 0, (80 + fr) * s_ * e).r('Aile2.' + c, 0, 0, 16 * s_ * e); p.l('Aile1.' + c, -.002 * s_ * e, 0, -.011 * e)
    def bat(p, k, amp=52, inc=0):
        ph = 2 * math.pi * k; a = 8 + amp * math.cos(ph); b = amp * .7 * math.cos(ph - .9); r = max(0, -math.sin(ph))
        for c, s_ in (('L', 1), ('R', -1)): p.r('Aile1.' + c, inc, -a * s_, 12 * r * s_).r('Aile2.' + c, 0, -b * s_, 34 * r * s_)
        p.l('Corps', 0, 0, -.012 * math.sin(ph - .3))
    def patte(p, a): [p.r('Patte.' + c, a) for c in 'LR']
    def saute(k): return max(0, math.sin(math.pi * k))
    def repos(p, t, k):              # coups de tête saccadés, picore, se rengorge
        plie(p); z = C(t, (0, 0), (.5, 0), (.58, 38), (1.2, 38), (1.28, -30), (2.0, -30), (2.08, 0), (3.4, 0)); x = C(t, (0, 0), (2.2, 0), (2.34, 46), (2.42, 30), (2.52, 48), (2.60, 32), (2.72, 48), (2.95, 0), (3.4, 0)); p.r('Corps', x * .55).r('Tete', x * .6, 0, z); p.r('Queue', -6 * max(0, S(k, 0, 6))); patte(p, -x * .55); p.l('Corps', 0, 0, .0015 * S(k, 0, 4))
    B.clips['repos'] = (3.4, repos)
    def marche(p, t, k): h = saute(k * 1.4 if k < .714 else 0) if k < .714 else 0; plie(p, 1, 0); p.l('Racine', 0, 0, .022 * h); p.r('Corps', -10 * h); patte(p, 26 * h); p.r('Tete', 8 * h); p.r('Queue', 10 * h)
    B.clips['marche'] = (.36, marche)
    def vol(p, t, k): bat(p, k); p.r('Corps', -4); patte(p, 74); p.r('Queue', 3 * S(k)); p.r('Tete', 4)
    B.clips['vol'] = (.20, vol)
    def plane(p, t, k): [p.r('Aile1.' + c, 0, (-9 + 3 * S(k)) * s_, 4 * s_).r('Aile2.' + c, 0, (-5 + 4 * S(k, -.1)) * s_, 6 * s_) for c, s_ in (('L', 1), ('R', -1))]; p.r('Corps', -2, 5 * S(k)); patte(p, 78); p.r('Queue', 0, -6 * S(k))
    B.clips['plane'] = (2.4, plane)
    def envol(p, t, k):              # s'accroupit puis jaillit
        e = C(t, (0, 1), (.16, 1), (.26, 0, 'v')); z = C(t, (0, 0), (.16, -.022), (.60, .34, 'a')); p.l('Racine', 0, 0, max(z, 0)); p.l('Corps', 0, 0, min(z, 0)); p.r('Corps', C(t, (0, 0), (.16, 10), (.30, -34, 'v'), (.60, -8))); patte(p, C(t, (0, 0), (.16, -10), (.3, 30), (.6, 74)))
        if e > .5: plie(p, e)
        else: bat(p, (t - .22) / .19, 62)
    B.clips['envol'] = (.60, envol)

FICHE = dict(alias={'course': 'vol', 'sprint': 'vol', 'chute': 'plane', 'saut': 'envol'}, height=.18, allures={'marche': .35, 'course': 7}, dossier='faune', texture=512, ao=.025, double=False)
