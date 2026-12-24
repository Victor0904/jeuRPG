"""Lances, bâtons, baguettes, arcs."""
from pieces import *
from modeles import arme

# ═════════════ LANCES (hampe de -0,90 à 0,95 m, fer jusqu'à ~1,40 m ; origine = main droite)
H = dict(prise2=[0, -.38, 0])
def hampe(m, y0, y1, r, mat, garnitures=(), metal='laiton', cuir='lanieres_brun', n=10):
    """Hampe avec deux poignées gainées (main droite, main gauche) et bagues."""
    m.ajoute(tour([(y0, r * .92), (0, r), (y1, r * 1.02)], n, mat)); [manche(m, a, b, r + .0025, cuir, sx=.96, galbe=.03) for a, b in ((-.09, .10), (-.48, -.29))]; [bague(m, y, r + .003, .014, metal) for y in (-.095, .105, -.485, -.285, *garnitures)]

@arme('lance_1', 'lance', 1, 'Pique de paysan', **H)
def _(m):
    C = courbe([(.006, -.88), (-.006, -.5), (.0, 0), (.007, .5), (.0, .98)], 14); m.ajoute(balaye(C, .0165, .0165, .0165, ROND(10), 'bois_gris', vif=40)); frette(m, -.08, .09, .0195, 9, 'lanieres_brun'); frette(m, .86, .97, .0205, 7, 'corde')
    m.ajoute(tube([(.017, .93, .01), (.035, .88, .022), (.032, .82, .03)], [.005, .0045, .002], 5, 'corde'), None, ''); m.ajoute(tube([(-.015, .90, .012), (-.02, .85, .032), (-.012, .79, .034)], [.005, .0045, .002], 5, 'corde'), None, '')
    m.ajoute(tour([(.945, .0185), (.955, .0235), (1.03, .02), (1.05, .012)], 10, 'fer')); lame(m, [(1.02, .014, -.014, .012), (1.06, .024, -.022, .0125), (1.11, .052, -.05, .0115), (1.15, .049, -.052, .0105), (1.24, .029, -.031, .0075), (1.31, .008, -.0115, .004), (1.325, .0005, -.0005, .002)], LAMEN, 'fer', n=22, ebreche=4, graine=6, prof=.012)
    m.ajoute(tour([(-.93, 0), (-.9, .012), (-.87, .0185), (-.85, .0185)], 8, 'fer'), vif=30); m.bout, m.base = [0, 1.32, 0], [0, 1.0, 0]

@arme('lance_2', 'lance', 2, 'Lance de patrouille', **H)
def _(m):
    hampe(m, -.88, .95, .0165, 'bois_brun', (.4, .92)); m.ajoute(tour([(-.98, 0), (-.93, .012), (-.9, .021), (-.87, .02)], 8, 'laiton'), vif=30)
    m.ajoute(tour([(.92, .02), (.935, .028), (.965, .024), (1.03, .02), (1.045, .026), (1.06, .017)], 10, 'laiton')); corne(m, [(.012, .985), (.045, .985), (.075, 1.005), (.09, 1.04)], .0115, .003, 'laiton', 6, 8, miroir='xz')
    lame(m, [(1.04, .018, -.018, .0135), (1.08, .03, -.03, .014), (1.15, .062, -.062, .013), (1.2, .063, -.063, .0118), (1.33, .034, -.034, .0085), (1.45, .0005, -.0005, .002)], [(1, 0), (.58, .75, 'fil'), (.16, .85), (.12, 1), (0, 1), (-.12, 1), (-.16, .85), (-.58, .75), (-1, 0, 'fil')], n=20)
    for a, L, k in ((15, .27, 'tissu_rouge'), (70, .22, 'tissu_rouge')): ruban(m, [(.02, .925, 0), (.035, .87, .008), (.026, .80, -.006), (.045, .925 - L, .006)], .021, k, .003, 9, RY(a), .35)
    m.ajoute(tour([(.905, .019), (.912, .026), (.93, .026), (.938, .019)], 10, 'tissu_rouge')); m.bout, m.base = [0, 1.44, 0], [0, 1.03, 0]

@arme('lance_3', 'lance', 3, 'Pertuisane du Lac', **H)
def _(m):
    hampe(m, -.88, .95, .0165, 'bois_noir', (.3, .5), 'argent', 'lanieres_bleu'); m.ajoute(tour([(-1.02, 0), (-.95, .01), (-.93, .02), (-.905, .026), (-.87, .02)], 8, 'argent'), vif=30)
    # pompon de crins, douille d'argent
    m.ajoute(tour([(.775, .044), (.80, .047), (.86, .038), (.905, .026), (.915, .018)], 14, 'tissu_bleu'), vif=20); m.ajoute(tour([(.90, .022), (.915, .031), (.94, .031), (.955, .023), (1.02, .021), (1.035, .03), (1.055, .03), (1.07, .018)], 10, 'argent'))
    aile = joint([(0, 1.05), (.03, 1.055)], courbe([(.07, 1.04), (.115, 1.055), (.145, 1.10), (.14, 1.16)], 7), courbe([(.118, 1.12), (.085, 1.11), (.058, 1.135)], 4), [(.05, 1.18), (.022, 1.2), (0, 1.24)])
    m.ajoute(plaque(sym(aile), [(0, .003), (.007, .0125, 'argent'), (.010, .0125, 'argent'), (.012, .0095, 'email_bleu')], 'argent', fond='email_bleu')); gemme(m, 0, 1.115, .0115, .02, 'saphir', 'or', haut=1.2)
    lame(m, [(1.13, .034, -.034, .012), (1.2, .043, -.043, .0125), (1.32, .053, -.053, .011), (1.40, .043, -.043, .009), (1.56, .0005, -.0005, .002)], [(1, 0), (.62, .8, 'fil'), (.56, 1), (.3, 1), (.24, .6, 'or'), (0, .55, 'acier_bleui'), (-.24, .6, 'acier_bleui'), (-.3, 1, 'or'), (-.56, 1), (-.62, .8), (-1, 0, 'fil')], n=18)
    m.bout, m.base = [0, 1.55, 0], [0, 1.08, 0]

@arme('lance_4', 'lance', 4, 'Glaive du Dragonnier', **H)
def _(m):
    hampe(m, -.88, .9, .0165, 'acier_noir', (.24, .36, .72), 'or', 'lanieres_rouge'); m.ajoute(tour([(-1.06, 0), (-.97, .012), (-.95, .024), (-.92, .03), (-.89, .024), (-.87, .02)], 8, 'or'), vif=30); gemme(m, 0, -.925, .026, .0125, 'rubis', 'or')
    m.ajoute(tour([(.70, .040), (.725, .044), (.79, .036), (.835, .025), (.845, .018)], 14, 'tissu_rouge'), vif=20); m.ajoute(tour([(.83, .022), (.845, .033), (.87, .033), (.885, .024), (.92, .023), (.95, .032), (.97, .02)], 10, 'or'))
    # gueule de dragon qui crache la lame
    tete = [(-.026, .885), (.026, .885), (.05, .915), (.064, .95), (.09, .985), (.106, 1.03), (.110, 1.075), (.094, 1.10), (.078, 1.07), (.058, 1.035), (.034, 1.008), (0, 1.0), (-.03, 1.03), (-.044, 1.075), (-.048, 1.115), (-.062, 1.15), (-.09, 1.145), (-.098, 1.11), (-.088, 1.07), (-.094, 1.03), (-.08, .99), (-.052, .945)]
    m.ajoute(plaque(tete, [(0, .012), (.007, .024), (.018, .029)], 'or')); m.decal('ecailles', .02, .945, .09, .10, mats=['or']); gemme(m, -.054, 1.018, .026, .0095, 'rubis', 'or', haut=1.25)
    m.ajoute(plaque([(-.098, 1.045), (-.07, 1.052), (-.035, 1.032), (-.028, 1.012), (-.05, 1.034), (-.085, 1.03)], [(0, .024), (.004, .038)], 'or'))
    for z, y, r, L in ((-.036, 1.065, -78, .026), (-.043, 1.10, -80, .022), (-.05, 1.13, -70, .018), (.066, 1.045, 70, .026), (.084, 1.078, 66, .024)): m.ajoute(tour([(-.004, .0065), (L * .5, .004), (L, 0)], 6, 'os', demi=False), T(.012, y, z) @ RX(r), 'X')
    for p, r in (([(-.055, .955), (-.105, .955), (-.14, .915), (-.145, .86)], .0165), ([(-.078, .995), (-.135, 1.015), (-.185, .985), (-.205, .915)], .0185)): corne(m, p, r, .001, 'corne_noire', 8, 9, exp=1.3, t=T(.008), miroir='xX')
    n = 23; C = courbe([(.0, 1.0), (.012, 1.12), (.03, 1.27), (.018, 1.42), (-.05, 1.60)], n); u = np.linspace(0, 1, n)
    m.ajoute(balaye(C, np.interp(u, [0, .14, .55, .82, 1], [.035, .06, .082, .055, .0005]), np.interp(u, [0, .15, .4, .47, .52, .8, 1], [.03, .038, .044, .075, .044, .032, .0005]), np.interp(u, [0, .7, 1], [.0135, .0095, .002]),
                     [(1, 0), (.5, .7, 'fil'), (.46, 1, 'or'), (.36, 1, 'or'), (.32, .8, 'or'), (-.55, .85, 'acier_noir'), (-.62, 1, 'or'), (-.8, .8, 'or'), (-1, 0, 'fil')], 'acier_noir', (False, False)))
    m.decal('runes', .012, 1.27, .26, .034, rot=-5, mode='or', mats=['acier_noir']); m.bout, m.base = [0, 1.59, -.05], [0, 1.02, .03]

@arme('lance_leg', 'lance', 5, 'Paradoxe', lueur=6.0, couleur='#5cc4a8', **H)
def _(m):
    hampe(m, -.86, .86, .0165, 'acier_noir', (.22, .30, .62), 'or_blanc', 'lanieres_noir')
    # sablier au talon
    for y, k in ((-1.03, 1), (-.87, -1)): m.ajoute(tour([(y - .006, .0), (y - .006, .038), (y + .006, .038), (y + .006, .0)], 8, 'or_blanc'), vif=30)
    m.ajoute(tour([(-1.024, .029), (-.985, .024), (-.952, .0065), (-.918, .024), (-.876, .029)], 8, 'temps_gemme'), vif=20, dens=1.2); m.ajoute(tour([(-1.025, .0045), (-.875, .0045)], 6, 'or_blanc', demi=False), T(.033), '', copies=RAYON(4, 45))
    # cadran d'horloge traversé par la lame
    a = np.radians(np.linspace(0, 360, 25)[:-1]); R = lambda r: [(r * math.sin(q), 1.06 + r * math.cos(q)) for q in a]
    m.ajoute(plaque(R(.165), [(0, .006), (.006, .013), (R(.135), .013), (R(.128), .006), (R(.128), .0)], 'or_blanc', fond='')); m.decal('cadran', 0, 1.06, .33, mode='lueur', couleur='#5cc4a8', mats=['or_blanc'])
    for i in (1, 2, 3, 4, 5, 7, 8, 9, 10, 11): m.ajoute(tour([(0, .006 if i % 3 else .0085), (.016 if i % 3 else .034, 0)], 4, 'or_blanc', demi=False), T(0, 1.06) @ RX(30 * i) @ T(0, .161), '')
    anneau(m, .098, .0068, 'temps', T(0, 1.06) @ RY(28) @ VERS_X, 24, 5); anneau(m, .068, .0052, 'or_blanc', T(0, 1.06) @ RY(-38) @ VERS_X, 20, 5)
    for ang, L, w in ((57, .118, .009), (-72, .085, .0115)): m.ajoute(plaque([(-w, 0), (0, -.02), (w, 0), (w * .5, L * .6), (w * 1.3, L * .72), (0, L), (-w * 1.3, L * .72), (-w * .5, L * .6)], [(0, .002), (.003, .0045)], 'or'), T(.021, 1.06) @ RX(ang), 'X')
    m.ajoute(tour([(.84, .02), (.855, .032), (.88, .032), (.895, .025), (.92, .028)], 10, 'or_blanc'))
    # lame fendue : deux instants d'un même coup
    lame(m, [(.88, .026, -.026, .0145), (.95, .034, -.034, .015), (1.06, .043, -.043, .0155), (1.2, .032, -.032, .0145), (1.3, .029, -.029, .0135)], [(1, .2), (.7, .9, 'or_blanc'), (.4, 1, 'or_blanc'), (.3, .7, 'temps'), (-.3, .7, 'temps'), (-.4, 1, 'temps'), (-.7, .9, 'or_blanc'), (-1, .2, 'or_blanc')], 'or_blanc', n=10)
    n = 18; C = courbe([(.018, 1.2), (.042, 1.27), (.048, 1.38), (.03, 1.50), (.004, 1.68)], n); u = np.linspace(0, 1, n)
    m.ajoute(balaye(C, np.interp(u, [0, .2, .5, 1], [.02, .046, .04, .001]), np.interp(u, [0, .3, 1], [.016, .021, .001]), np.interp(u, [0, .6, 1], [.0145, .0105, .002]), [(1, 0), (.42, .72, 'fil'), (.3, 1, 'acier_vert'), (-.2, 1, 'or_blanc'), (-.35, .7, 'or_blanc'), (-1, .25, 'temps'), (-1, 0, 'temps')], 'acier_vert', (True, False)))
    C = courbe([(-.018, 1.2), (-.046, 1.27), (-.05, 1.35), (-.034, 1.43), (-.012, 1.535)], 15); u = np.linspace(0, 1, 15)
    m.ajoute(balaye(C, np.interp(u, [0, .3, 1], [.016, .021, .001]), np.interp(u, [0, .2, .5, 1], [.02, .046, .04, .001]), np.interp(u, [0, .6, 1], [.0145, .0105, .002]), [(1, 0), (1, .25, 'temps'), (.35, .7, 'temps'), (.2, 1, 'or_blanc'), (-.3, 1, 'or_blanc'), (-.42, .72, 'acier_vert'), (-1, 0, 'fil')], 'acier_vert', (True, False)))
    gemme(m, 0, 1.06, .016, .021, 'temps_gemme', 'or_blanc'); m.decal('halo', 0, 1.06, .09, couleur='#3fae92'); m.bout, m.base = [0, 1.66, 0], [0, .95, 0]

# ═════════════ BÂTONS (de -0,85 à ~1,05 m)
@arme('baton_1', 'baton', 1, 'Bâton noueux', **H)
def _(m):
    P = courbe([(.012, -.88, 0), (-.012, -.62, .012), (.012, -.32, -.01), (0, 0, 0), (-.008, .28, .012), (.014, .52, -.008), (0, .72, .0)], 22); u = np.linspace(0, 1, 22); r = np.interp(u, [0, .05, .3, .55, .8, 1], [.02, .0185, .0195, .0195, .024, .031]) * (1 + .13 * np.sin(u * 47) * np.sin(u * 13)); m.ajoute(tube(P, r, 9, 'ecorce'), None, '')
    for p, r0 in (([(0, .69, 0), (.012, .78, .062), (.0, .88, .085), (-.012, .98, .058), (0, 1.04, .008)], .025), ([(0, .69, 0), (-.012, .76, -.052), (.0, .85, -.082), (.006, .92, -.07)], .021), ([(0, .72, .0), (.035, .79, .0), (.06, .83, .02)], .013)): q = courbe(p, 10); m.ajoute(tube(q, np.linspace(r0, r0 * .32, 10) * (1 + .1 * np.sin(np.arange(10) * 2.1)), 7, 'ecorce'), None, '')
    for y, z, x in ((-.4, .014, .012), (.36, .0, .02), (.6, -.02, .012)): m.ajoute(tour([(-.004, .011), (.006, .0085), (.011, .004), (.012, 0)], 6, 'ecorce', demi=False), T(x * .8, y, z) @ RY(-60 if z < 0 else 20) @ VERS_X, '')
    m.ajoute(tube(courbe([(0, 1.0, .02), (.0, .95, .018), (.0, .92, .014)], 5), .0028, 4, 'corde'), None, ''); cristal(m, (0, 0, 0), .088, .0185, 'cristal_vert', 6, 4, T(0, .84, .014), pointe=.4, talon=.3); frette(m, .665, .725, .035, 4, 'corde', sx=1.); frette(m, -.085, .095, .0245, 8, 'lanieres_brun', sx=1.)
    ruban(m, [(.02, .69, -.03), (.035, .64, -.04), (.03, .58, -.036), (.036, .52, -.048)], .017, 'plume_brune', .0028, 8, None, .8); ruban(m, [(-.01, .69, -.036), (.0, .65, -.05), (-.01, .6, -.05), (.0, .555, -.062)], .015, 'plume_blanche', .0028, 8, None, .8); m.bout, m.base = [0, 1.0, 0], [0, .7, 0]

@arme('baton_2', 'baton', 2, "Bâton d'apprenti", **H)
def _(m):
    hampe(m, -.82, .7, .017, 'bois_brun', (.3,)); m.ajoute(tour([(-.88, 0), (-.87, .014), (-.84, .024), (-.81, .019)], 8, 'laiton'), vif=30); m.ajoute(tour([(.5, .0175), (.52, .024, 'bois_brun'), (.56, .019, 'bois_brun'), (.6, .027, 'bois_brun'), (.66, .021, 'bois_brun'), (.67, .03, 'laiton'), (.7, .034, 'laiton'), (.72, .022, 'laiton'), (.73, .016, 'laiton')], 12, 'bois_brun'))
    a = np.radians(np.linspace(-160, 160, 23)); C = np.stack([.105 * np.sin(a), .845 + .115 * np.cos(a)], 1)
    m.ajoute(balaye(C, np.interp(np.abs(a), [0, 2.8], [.017, .011]), np.interp(np.abs(a), [0, 2.8], [.017, .011]), .0115, ROND(8), 'laiton', vif=40))
    for s in (1, -1): boule(m, 0, .0155, 'laiton', t=T(0, .737, .036 * s), n=8, k=4)
    m.ajoute(tour([(.955, .012), (.97, .021), (.985, .017), (1.05, 0)], 8, 'laiton'), vif=30); [m.ajoute(tour([(0, .010), (.012, .014), (.05, 0)], 6, 'laiton', demi=False), T(0, .845) @ RX(s * 90) @ T(0, .118), '') for s in (1, -1)]
    cristal(m, (0, .752, 0), .185, .036, 'cristal_bleu', 6, 8, pointe=.36, talon=.26); corne(m, [(.0, .725), (.03, .74), (.041, .775), (.034, .81)], .008, .002, 'laiton', 6, 6, copies=RAYON(4, 45)); m.decal('chevrons', 0, .4, .13, .028, mats=['bois_brun']); m.bout, m.base = [0, .95, 0], [0, .72, 0]

@arme('baton_3', 'baton', 3, 'Crosse du Cercle', **H)
def _(m):
    hampe(m, -.82, .5, .017, 'bois_blanc', (.28,), 'argent', 'lanieres_vert'); m.ajoute(tour([(-.92, 0), (-.87, .012), (-.845, .025), (-.81, .019)], 8, 'argent'), vif=30)
    # crosse : une seule branche qui s'enroule, puis porte l'émeraude
    a = np.linspace(0, 1, 34); th = np.radians(205 - 570 * np.linspace(0, 1, 26)); rr = np.interp(a[8:], [a[8], 1], [.135, .034]); c = (.02, .83); sp = np.stack([c[0] + rr * np.cos(th), c[1] + rr * np.sin(th)], 1); base = courbe([(0, .48), (-.012, .58), (-.06, .68), tuple(sp[0])], 9)[:-1]; C = np.vstack([base, sp]); u = np.linspace(0, 1, len(C))
    m.ajoute(balaye(C, np.interp(u, [0, .3, 1], [.0185, .024, .0075]), np.interp(u, [0, .3, 1], [.0185, .024, .0075]), np.interp(u, [0, .3, 1], [.0185, .021, .0075]), ROND(8), 'bois_blanc', vif=40)); m.ajoute(tour([(.44, .019), (.455, .029), (.48, .029), (.5, .022)], 10, 'argent')); bague(m, .53, .023, .016, 'argent')
    gemme(m, .02, .832, .0, .036, 'emeraude', 'argent', haut=1.25, prof=.75, n=8)
    for q, pli, L in ((178, 30, .07), (128, 24, .08), (92, 26, .085), (52, 22, .08), (12, 26, .07), (-32, 20, .055)):   # feuilles plantées sur le dos de la branche, couchées dans le sens de la pousse
        p = sp[np.argmin(abs(np.degrees(th) - q))]; d = (p - c) / np.linalg.norm(p - c); z, y = p + d * .013; r = 90 - q + pli
        m.ajoute(plaque(joint([(0, 0)], courbe([(-.016, L * .35), (-.012, L * .7), (0, L)], 4), courbe([(.012, L * .7), (.016, L * .35)], 3)), [(0, .0015), (.45, .006)], 'feuille', vers=lambda z_, y_: (0, y_)), T(0, y, z) @ RX(r), dens=1.1)
    for i, (y, s) in enumerate(((.56, 1), (.62, -1))): m.ajoute(plaque(joint([(0, 0)], courbe([(-.014, .025), (-.01, .048), (0, .068)], 4), courbe([(.01, .048), (.014, .025)], 3)), [(0, .0015), (.45, .006)], 'feuille', vers=lambda z_, y_: (0, y_)), T(0, y, .004 - .02 * i) @ RX(62 * s))
    m.decal('feuilles', 0, .2, .13, .028, mats=['bois_blanc']); m.bout, m.base = [0, .98, 0], [0, .55, 0]

@arme('baton_4', 'baton', 4, "Sceptre de l'Archimage", **H)
def _(m):
    hampe(m, -.82, .55, .017, 'acier_noir', (.2, .28, .42), 'or', 'lanieres_violet'); m.ajoute(tour([(-.96, 0), (-.885, .014), (-.865, .029), (-.835, .031), (-.81, .02)], 8, 'or'), vif=30); gemme(m, 0, -.85, .026, .0125, 'amethyste', 'or')
    m.ajoute(tour([(.5, .019), (.515, .031), (.55, .034), (.565, .025), (.60, .028), (.625, .046), (.655, .052), (.675, .034), (.69, 0)], 12, 'or')); m.decal('volutes', 0, .64, .05, .05, mats=['or'])
    # quatre bras d'or en couronne, reliés par un anneau à joyaux
    k = 14; C = courbe([(.034, .64), (.085, .67), (.112, .75), (.102, .85), (.066, .925), (.078, .985), (.112, 1.03)], k); u = np.linspace(0, 1, k); m.ajoute(balaye(C, np.interp(u, [0, .3, .75, 1], [.014, .021, .013, .001]), np.interp(u, [0, .3, .75, 1], [.014, .014, .010, .001]), np.interp(u, [0, .3, 1], [.0135, .0125, .001]), [(1, 0), (.6, .75), (0, 1), (-.6, .75), (-1, 0)], 'or', (True, False), 20), copies=RAYON(4))
    corne(m, [(.108, .70), (.14, .705), (.165, .735), (.168, .775)], .0115, .001, 'or', 6, 7, copies=RAYON(4)); anneau(m, .1125, .0062, 'or', T(0, .79) @ E(1, 1.8, 1), 24, 6); gemme(m, 0, .79, .113, .0135, 'amethyste', 'or', miroir='X'); gemme(m, 0, .79, .113, .0135, 'amethyste', 'or', miroir='X', t=RY(90))
    cristal(m, (0, .675, 0), .30, .055, 'cristal_violet', 7, 21, pointe=.42, talon=.24); [cristal(m, (0, 0, 0), .11, .017, 'cristal_violet', 5, 30 + i, T(0, .685) @ RY(45 + 90 * i) @ RZ(-34) @ T(0, .01)) for i in range(4)]
    for a, L in ((25, .30), (205, .25)): ruban(m, [(.03, .53, 0), (.055, .47, .012), (.042, .38, -.01), (.07, .53 - L, .008)], .022, 'tissu_violet', .003, 9, RY(a), .4)
    m.bout, m.base = [0, 1.0, 0], [0, .62, 0]

@arme('baton_leg', 'baton', 5, "Veilleuse d'Ambrelune", lueur=6.0, couleur='#ffba50', **H)
def _(m):
    # deux racines torsadées
    for g in (0, 1): y = np.linspace(-.86, .56, 32); f = (y * 6.2 + math.pi * g); rr = np.interp(y, [-.86, -.1, .1, .56], [.011, .0105, .0105, .019]); m.ajoute(tube(np.stack([rr * np.cos(f), y, rr * np.sin(f)], 1), np.interp(y, [-.86, -.7, .3, .56], [.009, .014, .0145, .019]), 7, 'bois_lune'), None, '')
    manche(m, -.09, .10, .0275, 'lanieres_brun', sx=.96, galbe=.03); [bague(m, y, .0285, .014, 'or') for y in (-.095, .105)]; manche(m, -.48, -.31, .0275, 'lanieres_brun', sx=.96, galbe=.03); [bague(m, y, .0285, .014, 'or') for y in (-.485, -.305)]
    m.ajoute(tour([(-.985, 0), (-.93, .014), (-.9, .029), (-.865, .031), (-.845, .022)], 8, 'or'), vif=30)
    # berceau de racines
    for p, r in (([(0, .54), (.045, .60), (.10, .625), (.158, .605), (.185, .565)], .020), ([(0, .54), (-.04, .60), (-.085, .64), (-.14, .64), (-.18, .60)], .021), ([(0, .56), (.02, .64), (.06, .685), (.075, .73)], .015)): corne(m, p, r, .003, 'bois_lune', 8, 11, exp=1.2)
    # croissant d'ambre et lune flottante
    a = np.radians(np.linspace(-222, 42, 27)); q = np.linspace(0, 1, 27); w = np.sin(q * math.pi) ** .75; C = np.stack([.0 + .19 * np.cos(a), .845 + .19 * np.sin(a)], 1)
    m.ajoute(balaye(C, .004 + .036 * w, .003 + .037 * w, .003 + .021 * w, [(1, 0), (.86, .6, 'or'), (.62, .75, 'or'), (.55, .62, 'or'), (0, 1, 'lune'), (-.55, .62, 'lune'), (-.62, .75, 'or'), (-.86, .6, 'or'), (-1, 0, 'or')], 'or', vif=20), dens=1.05)
    boule(m, .885, .066, 'lune', n=12, k=7, dens=1.15, vif=12); anneau(m, .092, .0052, 'or', T(0, .885) @ RX(24) @ RZ(18), 24, 5)
    for b in (70, 200, 330): m.ajoute(tour([(-.012, 0), (0, .0105), (.012, 0)], 5, 'lune', demi=False), T(0, .885) @ RX(24) @ RZ(18) @ RY(b) @ T(.092), '', vif=10)
    # feuilles d'automne et pendeloques
    for z, y, r, L in ((.165, .59, 95, .085), (.12, .622, 40, .07), (-.13, .645, -45, .08), (-.175, .61, -105, .085), (-.06, .625, -20, .06), (.07, .725, 25, .07)): m.ajoute(plaque(joint([(0, 0)], courbe([(-.021, L * .3), (-.014, L * .68), (0, L)], 4), courbe([(.014, L * .68), (.021, L * .3)], 3)), [(0, .0015), (.45, .007)], 'feuille_or', vers=lambda z_, y_: (0, y_)), T(0, y, z) @ RX(r), dens=1.1)
    for z, y in ((.186, .555), (-.183, .59)): m.ajoute(tube([(0, y + .01, z), (0, y - .05, z)], .0028, 4, 'or'), None, ''); cristal(m, (0, y - .115, z), .07, .0115, 'lune', 5, 7, pointe=.45, talon=.45)
    m.decal('halo', 0, .86, .16, couleur='#ff9a2e'); m.decal('halo', 0, .60, .12, couleur='#c86a14'); m.bout, m.base = [0, 1.05, 0], [0, .62, 0]

# ═════════════ BAGUETTES (0,45 m, tenue comme une dague)
@arme('baguette_1', 'baguette', 1, 'Brindille taillée')
def _(m):
    P = courbe([(0, -.085, 0), (.003, 0, -.002), (-.004, .1, .004), (.006, .2, -.004), (0, .30, .006), (.003, .36, .0)], 18); u = np.linspace(0, 1, 18); m.ajoute(tube(P, np.interp(u, [0, .08, .4, 1], [.0155, .0165, .0125, .0055]) * (1 + .12 * np.sin(u * 31)), 9, 'ecorce'), None, ''); frette(m, -.05, .05, .0175, 9, 'corde', sx=1.)
    for p, r in (([(0, .17, 0), (.008, .21, .026), (.0, .245, .04)], .0085), ([(0, .24, 0), (-.012, .275, -.018), (-.01, .315, -.026)], .0072), ([(0, .095, .0), (.018, .115, -.008), (.028, .135, -.01)], .0075)): m.ajoute(tube(courbe(p, 6), np.linspace(r, .002, 6), 6, 'ecorce'), None, '')
    for i, (p, r, L) in enumerate((((.0, .245, .04), 38, .05), ((-.01, .315, -.026), -30, .042), ((.0, .35, 0), 8, .055))): m.ajoute(plaque(joint([(0, 0)], courbe([(-.011, L * .35), (-.007, L * .7), (0, L)], 4), courbe([(.007, L * .7), (.011, L * .35)], 3)), [(0, .001), (.45, .0035)], 'feuille', vers=lambda z_, y_: (0, y_)), T(*p) @ RX(r))
    cristal(m, (0, 0, 0), .04, .0085, 'cristal_vert', 5, 2, T(0, .335, 0), pointe=.5, talon=.3); m.bout, m.base = [0, .38, 0], [0, .1, 0]

@arme('baguette_2', 'baguette', 2, 'Baguette de noyer')
def _(m):
    m.ajoute(tour([(-.095, 0, 'laiton'), (-.09, .013, 'laiton'), (-.075, .018, 'laiton'), (-.064, .015, 'laiton'), (-.055, .0155), (-.03, .0185), (0, .0155), (.03, .0185), (.055, .0155), (.064, .0135), (.07, .0205, 'laiton'), (.084, .0205, 'laiton'), (.09, .013, 'laiton'), (.12, .0145), (.15, .0105), (.2, .012), (.26, .009), (.275, .0155, 'laiton'), (.29, .0155, 'laiton'), (.298, .009, 'laiton')], 12, 'bois_brun')); [bague(m, y, .0165, .005, 'laiton', saillie=.15) for y in (0, .13, .23)]
    corne(m, [(.006, .285), (.022, .30), (.024, .33), (.014, .355)], .0052, .001, 'laiton', 6, 7, copies=RAYON(4, 45)); cristal(m, (0, .292, 0), .095, .0165, 'cristal_bleu', 6, 9, pointe=.4, talon=.25); m.bout, m.base = [0, .38, 0], [0, .1, 0]

@arme('baguette_3', 'baguette', 3, 'Os de naga')
def _(m):
    prof = [(-.055, .0165)]
    for i in range(6): y = -.05 + i * .0185; prof += [(y + .004, .0175), (y + .009, .0185), (y + .0155, .0155)]
    m.ajoute(tour(prof, 10, 'os'), vif=60); m.ajoute(tour([(-.1, 0), (-.092, .011), (-.075, .0195), (-.06, .017), (-.055, .012)], 8, 'argent'), vif=30); gemme(m, 0, -.077, .0165, .0085, 'topaze', 'argent'); bague(m, .066, .0185, .012, 'argent')
    corne(m, [(0, .06), (.007, .13), (-.007, .2), (.010, .27), (.034, .33), (.026, .385)], .0155, .0045, 'os', 10, 22, exp=1.1); [corne(m, [(-.004, y), (-.024, y + .012), (-.036, y + .035)], .0068 - i * .0007, .0005, 'os', 6, 5) for i, y in enumerate((.12, .16, .2, .24))]
    t = np.linspace(0, 1, 26); m.ajoute(tube(np.stack([(.0175 - .007 * t) * np.cos(t * 15.7), .075 + .2 * t, (.0175 - .007 * t) * np.sin(t * 15.7) + np.interp(t, [0, .3, .65, 1], [0, .006, -.006, .010])], 1), .0032, 5, 'argent'), None, '')
    corne(m, [(.03, .315), (.055, .335), (.066, .375), (.05, .412), (.028, .42)], .0095, .0015, 'argent', 6, 9); gemme(m, .036, .372, .0, .0185, 'topaze', 'argent', haut=1.25, prof=.8); m.bout, m.base = [0, .42, .03], [0, .1, 0]

@arme('baguette_4', 'baguette', 4, "Baguette d'apparat")
def _(m):
    manche(m, -.05, .055, .0155, 'lanieres_rouge'); m.ajoute(tour([(-.115, 0), (-.095, .009), (-.085, .0185), (-.068, .0205), (-.055, .013)], 8, 'or'), vif=30); gemme(m, 0, -.077, .018, .0085, 'rubis', 'or'); bague(m, 0, .0178, .005, 'or', saillie=.15)
    m.ajoute(tour([(.052, .016), (.062, .023), (.078, .025), (.09, .015), (.115, .0115), (.15, .013), (.21, .0105), (.255, .0095), (.265, .018), (.282, .02), (.294, .012), (.30, .0)], 12, 'or'))
    for g in (0, 1): t = np.linspace(0, 1, 22); m.ajoute(tube(np.stack([.0155 * np.cos(t * 11 + math.pi * g), .095 + .16 * t, .0155 * np.sin(t * 11 + math.pi * g)], 1), .003, 5, 'argent'), None, '')
    for l, y, r in ((.088, .285, 38), (.07, .275, 14)): m.ajoute(plaque(joint([(0, -.008)], courbe([(l * .5, -.013), (l, .012)], 5), courbe([(l * .75, .009), (0, .009)], 4)), [(0, .0015), (.0035, .005)], 'or'), T(0, y, .008) @ RX(-r), 'xZ')
    k = 13; C = courbe([(.010, .285), (.036, .305), (.047, .345), (.034, .388), (.012, .41)], k); u = np.linspace(0, 1, k); m.ajoute(balaye(C, .0062 - .004 * u, .0062 - .004 * u, .0062 - .004 * u, ROND(6), 'or', vif=40), copies=RAYON(3)); boule(m, .347, .027, 'rubis', n=8, k=6, sy=1.25, dens=1.3, vif=12)
    m.ajoute(plaque([(math.sin(a) * r, .43 + math.cos(a) * r) for i in range(8) for a, r in [(i * math.pi / 4, (.042 if i % 4 == 0 else .024) if i % 2 == 0 else .0095)]], [(0, .001), (.6, .0085)], 'or', vers=(0, .43))); m.bout, m.base = [0, .46, 0], [0, .1, 0]

@arme('baguette_leg', 'baguette', 5, 'Murmure de Nymvara', lueur=6.0, couleur='#c98be0')
def _(m):
    manche(m, -.055, .05, .0155, 'lanieres_violet'); bague(m, -.057, .0165, .01, 'or'); bague(m, .056, .0185, .012, 'or'); corne(m, [(0, -.055), (-.004, -.082), (.012, -.108), (.036, -.104), (.036, -.084), (.024, -.08)], .0135, .0025, 'corail', 8, 12, exp=1.2)
    corne(m, [(0, .055), (.004, .11), (-.006, .16), (.0, .205)], .0155, .0125, 'corail', 10, 8)
    t = np.linspace(0, 1, 26); m.ajoute(tube(np.stack([.0185 * np.cos(t * 14), .07 + .13 * t, .0185 * np.sin(t * 14)], 1), .0035, 5, 'arcane'), None, '')
    # nautile : spirale logarithmique dont la bouche s'ouvre vers la cible
    k = 40; th = np.linspace(0, 2 * math.pi * 2.05, k); e = np.exp(-th * .215); c = (-.012, .272); C = np.stack([c[0] + .083 * e * np.cos(1.15 + th), c[1] + .083 * e * np.sin(1.15 + th)], 1); r = .043 * e
    m.ajoute(balaye(C, r, r, r * .92, ROND(10), 'nacre', (True, True), 40))
    for i in range(2, 22, 2): q = C[i] + (C[i] - np.array(c)) / np.linalg.norm(C[i] - np.array(c)) * r[i] * .9; d = (C[i] - np.array(c)) / np.linalg.norm(C[i] - np.array(c)); L = .036 * e[i]; corne(m, [tuple(q), tuple(q + d * L * .5 + np.array([d[1], -d[0]]) * L * .18), tuple(q + d * L)], .0085 * e[i], .0005, 'or', 6, 4)
    o = C[0]; tg = C[0] - C[1]; an = math.degrees(math.atan2(tg[0], tg[1])); M = T(0, o[1], o[0]) @ RX(an); m.ajoute(tour([(-.006, .040), (.002, .047), (.008, .045), (.004, .037), (-.01, .028), (-.012, 0, 'arcane')], 12, 'or'), M); boule(m, .012, .031, 'perle', n=10, k=7, t=M, dens=1.3, vif=12)
    # rameaux de corail
    for p, r0 in (([(-.004, .19), (.035, .205), (.062, .235), (.072, .275)], .0095), ([(-.004, .185), (-.045, .19), (-.082, .21), (-.105, .25)], .0095), ([(-.07, .204), (-.078, .18), (-.10, .165)], .006), ([(.055, .225), (.078, .222), (.095, .24)], .0055)): corne(m, p, r0, .0025, 'corail', 6, 8)
    m.decal('halo', float(o[0]), float(o[1]) + .012, .05, couleur='#c98be0'); m.decal('halo', 0, .14, .05, couleur='#9a5cb0'); m.bout, m.base = [0, float(o[1]) + .04, float(o[0])], [0, .1, 0]

# ═════════════ ARCS (tenus par la main gauche : flèche vers +Z, corde côté -Z)
def corde_arc(m, y, z, repos=-.17, r=.0024, mat='corde_arc'):
    """Corde en deux brins ; la clé de forme « tire » la recule de 0,42 m et fait fléchir les branches."""
    P = np.array([(0, -y, z), (0, -y * .5, (z + repos) / 2), (0, 0, repos), (0, y * .5, (z + repos) / 2), (0, y, z)]); m.ajoute(tube(P, r, 5, mat, bouts=False), None, '')
    m.ajoute(tube([(0, -.035, repos), (0, .035, repos)], r * 1.6, 5, 'lanieres_brun', bouts=False), None, ''); m.info['corde'] = [0, 0, repos]; tire = .42; flex = y * .17; bend = .10
    def f(px, py, pz):
        k = min(abs(py) / y, 1.15); droite = z + (repos - z) * (1 - k); est = abs(pz - droite) < .011 and abs(px) < .008 and pz < -.02
        if est: return (px, py - math.copysign(flex * k * k * min(k, 1), py), pz + (-bend) * k * k + (-(tire) * (1 - k)))
        return (px, py - math.copysign(flex * k ** 3, py), pz - bend * k * k)
    m.morph = ('tire', f)

def branches(m, pts, w, t, sec, mat, k=22, **o):
    """Deux branches symétriques : chemin (z, y) de la poignée à la pointe, w = largeur (dans le plan), t = demi-épaisseur."""
    C = courbe(pts, k); u = np.linspace(0, 1, k); W = np.interp(u, *zip(*w)); m.ajoute(balaye(C, W, W, np.interp(u, *zip(*t)), sec, mat, vif=o.pop('vif', 24)), None, 'xY', **o); return C

@arme('arc_1', 'arc', 1, 'Arc de braconnier')
def _(m):
    branches(m, [(.0, .0), (.006, .2), (-.02, .42), (-.085, .62), (-.14, .72)], [(0, .0185), (.3, .0165), (1, .0085)], [(0, .016), (.4, .0155), (1, .0075)], ROND(8), 'bois_gris', 20, vif=40); frette(m, -.065, .065, .021, 10, 'lanieres_brun', sx=.95); frette(m, .33, .385, .0195, 4, 'corde', miroir='xY', sx=1.); frette(m, .1, .125, .02, 2, 'corde', miroir='xY', sx=1.)
    m.ajoute(tour([(-.003, .009), (.006, .007), (.008, 0)], 6, 'ecorce', demi=False), T(.012, .24, .004) @ VERS_X, '')
    ruban(m, [(.012, .35, -.016), (.02, .30, -.02), (.014, .25, -.016), (.02, .2, -.026)], .014, 'plume_brune', .0026, 8, None, .8); ruban(m, [(-.004, .35, -.02), (.0, .31, -.034), (-.004, .27, -.036), (.0, .23, -.048)], .012, 'plume_blanche', .0026, 8, None, .8)
    m.ajoute(plaque([(-.02, .0), (.0, -.03), (.014, -.026), (.01, .03), (-.01, .028)], [(0, .012), (.004, .017)], 'cuir_brun')); corde_arc(m, .708, -.135); m.bout, m.base = [0, .72, -.14], [0, .1, 0]

@arme('arc_2', 'arc', 2, 'Arc de chasse')
def _(m):
    C = branches(m, [(.004, .06), (.028, .2), (.018, .4), (-.06, .6), (-.118, .69), (-.112, .775)], [(0, .021), (.25, .0245), (.8, .014), (1, .0095)], [(0, .0165), (.5, .0125), (1, .0085)], [(1, 0), (.8, .85), (0, 1), (-.8, .85), (-1, 0)], 'bois_rouge', 22)
    manche(m, -.065, .065, .0195, 'lanieres_vert', galbe=.08); [bague(m, y, .021, .012, 'laiton') for y in (-.07, .07)]; m.ajoute(plaque([(-.022, .07), (.028, .07), (.05, .11), (.052, .17), (.03, .2), (.004, .17), (-.012, .12)], [(0, .014), (.005, .0215)], 'laiton'), None, 'xY'); m.decal('feuilles', .018, .135, .09, .032, rot=-8, mats=['laiton']); m.decal('feuilles', .018, -.135, .09, .0321, rot=8, mats=['laiton'])
    m.ajoute(plaque([(-.128, .685), (-.105, .68), (-.1, .73), (-.088, .775), (-.092, .81), (-.112, .815), (-.128, .77), (-.132, .72)], [(0, .008), (.004, .0125)], 'laiton'), None, 'xY'); frette(m, -.02, .02, .013, 3, 'corde', t=T(0, .44, .003) @ RX(-14), miroir='xY', sx=1.2)
    corde_arc(m, .735, -.118); m.bout, m.base = [0, .81, -.11], [0, .1, 0]

@arme('arc_3', 'arc', 3, 'Arc composite du Veilleur')
def _(m):
    branches(m, [(.006, .05), (.05, .18), (.055, .36), (-.02, .54), (-.12, .64), (-.135, .74), (-.085, .82)], [(0, .023), (.25, .028), (.75, .018), (1, .006)], [(0, .0175), (.5, .0135), (1, .006)], [(1, 0), (.86, .8, 'corne'), (.35, .9, 'corne'), (.25, 1, 'argent'), (0, 1, 'argent'), (-.12, .85, 'argent'), (-.8, .8, 'email_bleu'), (-1, 0, 'argent')], 'corne', 26)
    manche(m, -.06, .06, .0195, 'lanieres_bleu', galbe=.08); m.ajoute(plaque(joint([(-.026, .06), (.03, .055)], courbe([(.07, .09), (.098, .15), (.092, .22)], 5), courbe([(.07, .175), (.04, .17), (.03, .24)], 5), [(.006, .19), (-.018, .13)]), [(0, .012), (.005, .0215, 'argent'), (.009, .0215, 'argent'), (.011, .0185, 'email_bleu')], 'argent', fond='email_bleu'), None, 'xY'); gemme(m, .014, .105, .0195, .014, 'saphir', 'or', miroir='XY')
    griffe(m, [(-.1, .62), (-.07, .68), (-.06, .74), (-.085, .80)], .02, .008, 'acier', 8, 'xY'); griffe(m, [(.05, .3), (.095, .36), (.105, .44), (.085, .5)], .021, .008, 'acier', 9, 'xY')
    [m.ajoute(plaque([(-.024, 0), (.024, 0), (.026, .014), (-.026, .014)], [(0, .013), (.003, .017)], 'argent'), T(0, y, z) @ RX(r), 'xY') for y, z, r in ((.36, .055, -8), (.52, -.005, -34))]; corde_arc(m, .715, -.137); m.bout, m.base = [0, .82, -.085], [0, .1, 0]

@arme('arc_4', 'arc', 4, 'Arc du Maître-Veneur')
def _(m):
    # deux ailes de faucon : bras sculptés, rémiges d'or
    P = [(.004, .05), (.06, .16), (.085, .33), (.03, .52), (-.07, .64), (-.13, .74), (-.115, .86)]
    branches(m, P, [(0, .024), (.3, .034), (.75, .021), (1, .003)], [(0, .0185), (.5, .015), (1, .004)], [(1, 0), (.84, .75, 'or'), (.7, 1, 'or'), (.55, .8, 'or'), (-.55, .8, 'bois_noir'), (-.7, 1, 'or'), (-.84, .75, 'or'), (-1, 0, 'or')], 'bois_noir', 28)
    manche(m, -.055, .055, .0195, 'lanieres_rouge', galbe=.08); [bague(m, y, .021, .012, 'or') for y in (-.06, .06)]
    C = courbe(P, 60)
    for u, L, r in ((.34, .175, 30), (.44, .20, 20), (.54, .20, 9), (.64, .185, -3), (.74, .16, -15), (.83, .12, -26)):
        z, y = C[int(u * 59)]; m.ajoute(plaque(joint([(-.017, 0)], courbe([(-.021, L * .5), (.002, L)], 5), courbe([(.021, L * .74), (.024, L * .4), (.014, 0)], 4)), [(0, .0015), (.006, .0085)], 'or'), T(0, y - .02, z + .012) @ RX(r + 26), 'xY')
    m.ajoute(plaque(joint([(-.03, .055), (.035, .05)], courbe([(.085, .08), (.12, .13), (.128, .195)], 5), courbe([(.1, .165), (.075, .17), (.06, .235)], 4), [(.026, .2), (-.016, .13)]), [(0, .013), (.005, .024), (.012, .026)], 'or'), None, 'xY'); gemme(m, .022, .112, .0245, .019, 'rubis', 'or', haut=1.2, miroir='XY')
    m.decal('feuilles', .07, .37, .15, .028, rot=-9, mode='or', mats=['bois_noir']); m.decal('feuilles', .07, -.37, .15, .0281, rot=9, mode='or', mats=['bois_noir']); corde_arc(m, .765, -.128); m.bout, m.base = [0, .86, -.115], [0, .1, 0]

@arme('arc_leg', 'arc', 5, 'Ramure du Loup Blanc', lueur=6.0, couleur='#8fd0ea')
def _(m):
    P = [(-.004, .05), (.05, .15), (.085, .3), (.05, .48), (-.05, .62), (-.125, .74), (-.13, .88)]
    branches(m, P, [(0, .027), (.3, .029), (.7, .021), (1, .002)], [(0, .024), (.4, .0215), (.8, .0145), (1, .002)], ROND(10), 'cerf_givre', 26, vif=45)
    for p, r in (([(.075, .23), (.135, .27), (.185, .345), (.205, .44)], .0185), ([(.150, .29), (.2, .295), (.245, .33)], .0105), ([(.08, .36), (.135, .43), (.16, .52), (.15, .61)], .0165), ([(.03, .52), (.075, .60), (.085, .69), (.065, .765)], .0145), ([(-.045, .615), (-.02, .70), (-.03, .78)], .0115)): corne(m, p, r, .0008, 'cerf_givre', 8, 10, 1., 'xY', exp=1.25)
    # tête de loup d'argent au centre, regard vers la cible
    manche(m, -.05, .05, .0205, 'lanieres_noir', galbe=.06); [bague(m, y, .0225, .012, 'argent') for y in (-.055, .055)]
    loup = [(-.03, .062), (.03, .058), (.078, .064), (.124, .074), (.135, .086), (.10, .096), (.142, .100), (.152, .114), (.138, .128), (.10, .137), (.076, .156), (.058, .175), (.062, .245), (.028, .198), (.0, .19), (-.022, .248), (-.045, .178), (-.062, .135), (-.052, .09)]
    m.ajoute(plaque(loup, [(0, .010), (.006, .023), (.015, .031)], 'argent'), None, 'xY'); m.ajoute(tour([(-.004, .010), (.004, .008), (.007, 0)], 6, 'givre_gemme', demi=False), T(.029, .137, .055) @ RX(-20) @ VERS_X @ E(.7, 1, 1.5), 'XY', vif=12)
    m.ajoute(plaque([(.02, .158), (.055, .152), (.092, .134), (.06, .144), (.03, .146)], [(0, .026), (.003, .037)], 'acier_noir'), None, 'xY')
    corne(m, [(.098, .086), (.103, .072), (.097, .058)], .0055, .0005, 'os', 6, 4, t=T(.008), miroir='xY')
    for (z, y), h, r, g in (((.082, .30), .10, 62, 2), ((-.05, .62), .07, -70, 3)): cristal(m, (0, 0, 0), h, .013, 'givre_gemme', 5, g, T(0, y, z) @ RX(r + 60), pointe=.5, talon=.3, miroir='Y')
    corde_arc(m, .80, -.133, mat='givre', r=.0034); m.decal('halo', .06, .28, .09, couleur='#4a9cc8'); m.decal('halo', .06, -.28, .09, couleur='#4a9cc8'); m.bout, m.base = [0, .88, -.13], [0, .1, 0]
