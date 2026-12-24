# Peau de dragon peinte : grandes écailles qui se recouvrent, plaques ventrales, membranes veinées, corne striée ; sellerie de cuir et de laiton.
from dragon_forme import *

def relief_sellerie(T):
    """cuir grainé et cousu, étoffe tissée, laiton martelé"""
    P = T.P; cu, ta, la = T.zone == CUIR, T.zone == TAPIS, T.zone == LAITON; T.grain = bruit(P, 70, 12) * .6 + bruit(P, 150, 13) * .4; T.pli = fbm(P, 9, 3, 14)
    T.cout = np.where(cu, doux(.80, .84, T.bord) * doux(.93, .89, T.bord) * (np.sin((T.t + T.v * 1.3) * 160) > -.2), 0).astype(f32); T.trame = np.sin(P[:, 1] * 420) * np.sin((P[:, 0] + P[:, 2]) * 420)
    return cu * (.0009 * T.grain + .0025 * T.pli + .0020 * T.cout) + ta * (.0008 * T.trame + .004 * T.pli + .003 * doux(.80, .84, T.bord)) + la * (.0008 * T.grain)

def couleurs_sellerie(T, c, tapis, cuir=('#754c2c', '#4a2f1c', '#b98450'), laiton=('#c9963f', '#5f421c', '#f2d58a')):
    """tapis : (fond, galon) ; cuir et laiton : (franc, ombre, arête)"""
    n = len(T.i); B_ = lambda h: np.broadcast_to(hexa(h), (n, 3)); cu, ta, la = T.zone == CUIR, T.zone == TAPIS, T.zone == LAITON
    w = mel(B_(cuir[0]), hexa(cuir[1]), doux(-.3, .9, T.pli) * .6 + doux(.7, .3, T.ao) * .5); w = mel(w, hexa(cuir[2]), doux(.88, 1., T.bord) * .5 * (T.bord < .999) + doux(.35, .9, T.grain) * .15 + doux(.6, 1., T.N[:, 2]) * .22); w = mel(w, mel(hexa(cuir[2])[None], hexa('#efe2c0'), .6), T.cout * .9); c = np.where(cu[:, None], w, c)
    tf, tg = tapis; lo = np.abs(np.mod(T.v * 9 + .5, 1) - .5) + np.abs(np.mod(T.t * 6, 1) - .5); w = mel(B_(tf), hexa(tf) * .62, doux(-.1, .6, T.pli)); w = mel(w, hexa(tg), doux(.20, .16, np.abs(lo - .30) * 2.2) * .45); ga = doux(.70, .73, T.bord) * doux(.965, .94, T.bord); w = mel(w, hexa(tg), ga * .95)
    w = mel(w, hexa(tf) * .5, ga * (np.abs(np.mod((T.v + T.t) * 14, 1) - .5) < .14) * .8); w = w * (1 + .07 * T.trame)[:, None]; c = np.where(ta[:, None], w, c)
    w = mel(B_(laiton[0]), hexa(laiton[1]), doux(.75, .25, T.ao) * .8 + doux(.1, .6, T.pli) * .35); w = mel(w, hexa(laiton[2]), doux(.55, .95, T.N[:, 2]) * .35); return np.where(la[:, None], w, c)

def relief_dragon(T, G):
    """sculpte écailles, plaques, veines et coutures (hauteur en mètres) et garde les repères utiles aux couleurs"""
    k = G['K']; E = T.E = Echine(G); n = len(T.i); z = T.zone; P = T.P; T.k = k; e = G['tete']['e'] * k; Lt, M = L_tete(G); q = (P - Lt(0, 0, 0) * k) @ M / e; T.x, T.f, T.h_ = np.abs(q[:, 0]), -q[:, 1], q[:, 2]
    T.ao = np.where((z == MEMB) | (z == CRETE), 1, T.ao); T.ca = np.asarray(T.ca); T.v = np.where((z == MEMB) | (z == CRETE), T.ca, np.mod(np.arctan2(T.sa, T.ca) / (2 * np.pi), 1)).astype(f32)
    peau = z == PEAU; T.s, T.ang, T.d = np.zeros(n, f32), np.full(n, 90, f32), np.ones(n, f32); i = np.nonzero(peau)[0]; T.s[i], T.ang[i], T.d[i] = E.section(P[i])
    b = bruit(P, 2.2 / k, 3); pat = T.pat = np.where(peau, np.maximum(doux(1.10, 1.38, T.d), doux(.62 * k, .50 * k, P[:, 2]) * (np.abs(P[:, 0]) > .25 * k)), 0).astype(f32)
    # plaques ventrales : pas proportionnel au rayon
    pas_ = np.clip(.40 * E.R[:, 1], .055 * k, .175 * k); ph = np.r_[0, np.cumsum(np.diff(E.s) / ((pas_[1:] + pas_[:-1]) / 2))]; lim = np.interp(T.s, E.s, np.interp(E.s / E.s[-1], [0, .15, .35, .55, .75, 1], [58, 56, 46, 44, 52, 60])); ve = T.ventre = np.where(peau, doux(1.03, .97, (T.ang + b * 3) / lim) * (1 - pat), 0).astype(f32)
    p = np.interp(T.s, E.s, ph) + .10 * (T.ang / lim)**2; T.pl = (p - np.floor(p)).astype(f32); T.pn = np.floor(p); T.lat = (T.ang / lim).astype(f32)
    # sens des écailles : vers la queue sur le tronc, vers le bas sur les pattes, vers la nuque sur la tête
    D = np.zeros((n, 3), f32); tan = np.stack([np.interp(T.s, E.s, E.t.T[:, j]) for j in range(3)], 1).astype(f32); D[:] = tan * (1 - pat[:, None]) + np.array([0, .15, -1], f32) * pat[:, None]; D[i] += np.array([0, 0, -.30], f32) * (1 - pat[i, None])
    te = (z == TETE) | (z == MACH) | (z == PAUP); D[te] = (M[:, 1] + M[:, 2] * .15)[None] + np.sign(q[te, :1]) * M[None, :, 0] * .35; ai = z == AILE; w = G['aile']; ax = norm(np.array(w['W']) - np.array(w['S'])); D[ai] = ax
    nu = peau & (ve < .5); dos = nu & (T.ang > 112) & (pat < .5); fl = nu & ~dos & (pat < .5); pa = nu & (pat >= .5); ec = G.get('ecaille', 1.) * k; fin = peau & (T.d < 1.1) & (E.s[-1] - T.s < 1.7 * k); cou = (T.s < 1.9 * k)
    L = [(dos & ~cou & ~fin, .175, .150, .098), (fl & ~cou & ~fin, .150, .125, .082), ((dos | fl) & (cou | fin), .115, .098, .064), (pa, .098, .084, .055), (te, .070 * G['tete']['e'], .060 * G['tete']['e'], .039 * G['tete']['e']), (ai, .10, .085, .056)]
    T.id = np.full(n, -1); T.u, T.vv, T.al, T.ech = np.zeros(n, f32), np.zeros(n, f32), np.full(n, .5, f32), np.ones(n, f32)
    for j, (m, a, l, pp) in enumerate(L):
        r = T.tuiles(m, D, a * ec, l * ec, pp * ec, 'ecaille', 21 + j, .30, .12); g = r[0] >= 0; T.id[g] = r[0][g] + j * 100000; T.u[g], T.vv[g], T.al[g] = r[1][g], r[2][g], r[3][g]; T.ech[m] = l / .15
    rond = np.sqrt(np.clip(1 - T.vv**2, 0, 1)); g = T.id >= 0; car = np.exp(-(T.vv / .16)**2); h = np.where(g, T.ech * k * (.016 * T.u + .009 * rond + .0035 * car * T.u), 0)
    h = h * (1 - ve) + ve * k * .15 * np.clip(pas_.mean() / k, .06, .2) * (T.pl**.8 * 1.0 + .25 * np.sqrt(np.clip(1 - T.lat**2, 0, 1)))
    # gueule : palais ridé, bord des lèvres lisse
    N = T.N @ M; T.gu = np.where(z == TETE, doux(-.35, -.65, N[:, 2]) * doux(-.030, -.055, T.h_) * doux(.02, .10, T.f) * doux(.004, -.008, T.x - np.interp(T.f, [0, .2, .42, .66, .86, 1], G['tete'].get('profil', [.125, .118, .098, .072, .060, .03]))), np.where(z == MACH, doux(.25, .55, N[:, 2]) * doux(-.160, -.140, T.h_), 0)).astype(f32); T.gu = np.where(z == GUEULE, 1, T.gu); T.ao = np.maximum(T.ao, .6 * T.gu)      # occlusion cuite gueule fermée : on la relève
    h = h * (1 - T.gu) + T.gu * .004 * e * np.sin(T.f * 90); levre = T.levre = np.where((z == TETE) & (T.f > .12), doux(-.045, -.060, T.h_), np.where((z == MACH) & (T.f > .12), doux(-.112, -.100, T.h_), 0)) * (1 - T.gu); h = h * (1 - .75 * levre)
    # membranes : veines rayonnantes, rameaux, plis près du poignet
    m = z == MEMB; w1 = fbm(P, 2.6 / k, 3, 4); w2 = fbm(P, 7 / k, 3, 6); ray = np.abs(np.sin(np.pi * (T.t * np.where(T.sa > 3.5, 7, 5) + .55 * w1 * (.3 + T.v)))); T.veine = np.where(m, np.maximum(doux(.16, .02, ray) * doux(1.02, .5, T.v) * .9, doux(.075, .01, np.abs(w2 + .15 * w1)) * .55), 0).astype(f32)
    c = z == CRETE; T.fr = np.abs(T.t - np.rint(T.t)); T.veine = np.where(c, doux(.10, .02, np.abs(np.sin(np.pi * (T.t * 4 + .3 * w1)))) * .5, T.veine); T.w1, T.w2 = w1, w2
    h = h + (m | c) * k * (.0050 * T.veine + .0030 * w2 + .004 * np.sin(T.t * 34 + w1 * 5) * doux(.5, .05, T.v))
    # corne, griffes, dents : anneaux et stries
    co = z == CORNE; ang = np.arctan2(T.sa, T.ca); T.stries = (np.sin(ang * 7 + bruit(P, 9 / k, 8) * 3) * .5 + bruit(P * [1, 1, 1], 30 / k, 9) * .5).astype(f32); T.ann = np.sin(T.t * 34 + bruit(P, 6 / k, 4) * 1.2)
    h = h + co * k * (.0035 * T.ann * doux(.85, .3, T.t) + .0016 * T.stries) + (z == GRIF) * k * .0012 * T.stries
    return (h + relief_sellerie(T)).astype(f32)

def couleurs_dragon(T, G, C):
    """C : dos, flanc, clair, ventre, ventre2, memb (près des doigts, milieu, bord), corne (base, pointe), oeil (clair, sombre), tapis (fond, galon), motif"""
    k = T.k; n = len(T.i); z = T.zone; B_ = lambda h: np.broadcast_to(hexa(h), (n, 3)); q = fbm(T.P, 1.6 / k, 4, 1); q2 = fbm(T.P, 5 / k, 3, 2); peau = z == PEAU; te = (z == TETE) | (z == MACH) | (z == PAUP); ai = z == AILE
    # robe : dos sombre, flanc franc, dessous clair ; marbrures larges sur l'échine
    ang = np.where(peau, T.ang, np.where(te, 100 + 260 * (T.h_ - .02), 120)) + 14 * q; c = mel(B_(C['flanc']), hexa(C['dos']), doux(98, 142, ang)); c = mel(c, hexa(C['ventre2']), doux(82, 52, ang) * .55 * (1 - T.pat))
    ray = np.sin(T.s / k * 7.5 + q2 * 1.4 + q * 2) * peau; c = mel(c, hexa(C['motif']), doux(.35, .9, ray) * doux(75, 120, ang) * .65 * (1 - T.pat)); c = mel(c, hexa(C['dos']), T.pat * doux(.75 * k, .15 * k, T.P[:, 2]) * .75)
    c = mel(c, hexa(C['dos']), ai * .55); c = mel(c, hexa(C['clair']), ai * doux(.6, 1, T.t) * .15)
    # tête : museau clair, bandeau sombre autour des yeux, pommettes relevées
    oe = OE(G); do = np.hypot(np.hypot(T.x - oe[0], (T.f - oe[1]) * .75), (T.h_ - oe[2]) * 1.2); c = mel(c, hexa(C['clair']), te * (doux(.62, 1.0, T.f) * .35 + doux(-.02, -.07, T.h_) * .30)); c = mel(c, hexa(C['dos']) * .62, te * doux(.135, .055, do) * .85); c = mel(c, hexa(C['motif']), te * doux(.12, .20, do) * doux(.27, .20, do) * doux(.0, .06, T.h_) * .55)
    # écailles : pied sombre, dôme franc, pointe claire
    g = (T.id >= 0) & (T.ventre < .5); u, v = T.u, np.abs(T.vv); ton = np.where(g, (T.al - .5) * .30 + (u - .5) * .55 - doux(.55, 1., v) * .28, 0); c = c * (1 + ton)[:, None]; c = mel(c, hexa(C['clair']), np.where(g, doux(.62, .92, u) * doux(.95, .45, v) * (.25 + .45 * T.al) * np.where(te, .55, .8), 0)); c = mel(c, hexa(C['accent']), (g & (T.al > .93)) * .35)
    # plaques ventrales
    vt = mel(B_(C['ventre2']), hexa(C['ventre']), doux(.05, .75, T.pl)); vt = vt * (1 - .45 * doux(.16, .0, T.pl) - .22 * doux(.45, 1.0, T.lat))[:, None]; vt = vt * (1 + .10 * q2)[:, None]; vt = mel(vt, hexa(C['clair']), doux(.82, .97, T.pl) * .4); c = c * (1 - T.ventre[:, None]) + vt * T.ventre[:, None]
    # lèvres et gueule
    c = mel(c, hexa(C['dos']) * .55, T.levre * .65); c = mel(c, mel(B_('#8d3a38'), hexa('#2c0f12'), doux(.55, .05, T.f)), T.gu)
    # membranes : cœur sombre, milieu ardent, bord clair, veines
    m = z == MEMB; a, b, d = C['memb']; df = np.minimum(T.t, 1 - T.t) * 2; w = mel(B_(a), hexa(b), doux(.05, .62, T.v * (.55 + .45 * df) + .10 * q2)); w = mel(w, hexa(d), doux(.60, 1.0, T.v * (.72 + .28 * df) + .12 * q) * .85); w = mel(w, hexa(a), doux(.20, .62, fbm(T.P, 3.4 / k, 3, 17)) * .40 * doux(.25, .8, T.v))
    w = mel(w, hexa(C['veine']), T.veine * .62); w = w * (1 - .55 * doux(.965, 1.0, T.v))[:, None] * (1 - .40 * doux(.16, .0, df) * (T.sa < 3.5))[:, None]; w = w * (1 + .10 * T.w2)[:, None]; c = np.where(m[:, None], w, c)
    r = z == CRETE; w = mel(B_(a), hexa(b), doux(.0, .55, T.v)); w = mel(w, hexa(d), doux(.55, 1., T.v + .1 * q2) * .9); w = mel(w, hexa(C['veine']), T.veine * .5); w = w * (1 - .45 * doux(.10, .0, T.fr))[:, None]; c = np.where(r[:, None], w, c)
    # corne, griffes, dents, langue
    ca, cb = C['corne']; w = mel(B_(ca), hexa(cb), doux(.10, 1.0, T.t + .06 * T.stries)); w = w * (1 + .13 * T.ann * doux(.9, .2, T.t) + .10 * T.stries)[:, None]; c = np.where((z == CORNE)[:, None], w, c)
    c = np.where((z == GRIF)[:, None], mel(B_('#17120f'), hexa(C.get('griffe', '#8a7758')), doux(.25, 1.05, T.t)) * (1 + .12 * T.stries)[:, None], c); c = np.where((z == DENT)[:, None], mel(B_('#8c6a43'), hexa('#f3e8cb'), doux(0, .5, T.t)), c)
    c = np.where((z == LANGUE)[:, None], mel(B_('#b9504c'), hexa('#5f1c25'), doux(.012, 0, T.x) * .7 + doux(.35, .1, T.f) * .7), c)
    c = couleurs_sellerie(T, c, C['tapis']); cu, ta, la = z == CUIR, z == TAPIS, z == LAITON
    c = finir(T, c, T.h, .020 * k, .85, ombre=C.get('ombre', '#37364e'), haut=.16, arete=.45)
    # yeux : iris rayonnant, pupille fendue, cerne
    o = z == OEIL; re = G['tete'].get('re', .047); d1 = norm(np.array([.86, .46, .10])); hv = norm(np.array([-d1[1], d1[0], 0])); up = np.cross(d1, hv); p = np.stack([T.x - oe[0], T.f - oe[1], T.h_ - oe[2]], 1) / re; cx, cy = p @ hv, p @ up; r_ = np.hypot(cx, cy); o1, o2 = C['oeil']; ir = mel(B_(o1), hexa(o2), doux(.25, .72, r_)); ir = ir * (1 + .25 * np.sin(np.arctan2(cy, cx) * 17) * doux(.2, .5, r_))[:, None]
    pu = doux(.30, .16, np.hypot(cx * 2.9, cy * .52)); ir = ir * (1 - .97 * pu)[:, None]; ir = ir * (1 - .85 * doux(.66, .86, r_))[:, None]; ec = doux(.13, .07, np.hypot(cx + .22, cy - .26)); ir = mel(ir, hexa('#fff6df'), ec * .9); c = np.where(o[:, None], ir, c)
    emi = np.where(o[:, None], ir * (1 - pu)[:, None] * C.get('regard', .7), 0).astype(f32)
    lisse = np.where(peau | te | ai, .56 - .10 * doux(.5, 1, T.u) + .10 * T.ventre, .6); rug = np.select([o, m | r, z == CORNE, z == GRIF, (z == DENT) | (z == LANGUE), cu, ta, la], [.12, .62, .46, .34, .30, .62 - .1 * doux(.9, 1, T.bord), .93, .34 + .25 * doux(.0, .6, T.pli)], np.where(T.gu > .5, .35, lisse))
    return dict(col=c.astype(f32), emi=emi, rug=rug.astype(f32), metal=np.where(la, .9, 0.).astype(f32))
