"""Épées, haches et marteaux à deux mains. L'origine est la main droite ; prise2 = main gauche, plus bas sur le manche."""
from pieces import *
from modeles import arme

# ═════════════ ÉPÉES À DEUX MAINS (garde vers 0,12 m, pointe vers 1,35 m)
G2 = dict(prise2=[0, -.17, 0])
@arme('epee2m_1', 'epee2m', 1, 'Espadon ébréché', **G2)
def _(m):
    manche(m, -.27, .09, .0175, 'lanieres_brun', galbe=.05, k=7); frette(m, -.09, -.05, .0195, 3, 'corde'); bague(m, -.272, .0175, .014, 'fer')
    m.ajoute(tour([(-.33, 0), (-.327, .02), (-.312, .03), (-.292, .029), (-.278, .017)], 8, 'fer', sx=.7), vif=30)
    m.ajoute(plaque([(-.15, .098), (-.06, .092), (.06, .09), (.155, .082), (.162, .104), (.06, .124), (-.05, .126), (-.148, .124)], [(0, .012), (.005, .0185)], 'fer')); rivet(m, [(-.1, .11, .017), (.1, .105, .017)], .0085, 'fer')
    lame(m, [(.12, .058, -.058, .0125), (.3, .07, -.07, .013), (.7, .074, -.072, .0115), (1.02, .079, -.074, .0095), (1.14, .072, -.074, .0085), (1.2, .03, -.075, .007), (1.245, -.018, -.076, .005), (1.285, -.066, -.0665, .002)], mat='fer', ebreche=6, graine=12, n=22, prof=.02)
    m.bout, m.base = [0, 1.26, -.05], [0, .2, 0]

@arme('epee2m_2', 'epee2m', 2, 'Claymore de Hautebrise', **G2)
def _(m):
    manche(m, -.27, -.095, .0165, 'lanieres_brun'); manche(m, -.075, .09, .0175, 'lanieres_brun'); bague(m, -.085, .019, .02); bague(m, -.274, .017, .014); bague(m, .094, .02, .014); boule(m, -.312, .036, 'laiton', sx=.62, n=12, k=6); rivet(m, (0, -.312, .021), .013, 'acier')
    corne(m, [(0, .1), (.07, .118), (.14, .156), (.185, .185)], .0185, .0105, 'laiton', 8, 9, miroir='xz', aplat=.8)
    m.ajoute(tube([(0, .015 * math.sin(q), .015 * math.cos(q)) for q in np.linspace(0, 6.2832, 11)], .0055, 5, 'laiton', bouts=False), None, 'Z', copies=[T(0, .198 + dy, .2 + dz) for dz, dy in ((-.004, .016), (.018, .004), (.006, -.016))])
    m.ajoute(plaque(sym([(0, .075), (.036, .088), (.055, .12), (.042, .158), (.018, .185), (0, .23)]), [(0, .015), (.006, .0235)], 'laiton')); m.decal('volutes', 0, .13, .055, .07, mats=['laiton'])
    lame(m, [(.12, .05, -.05, .014), (.3, .052, -.052, .0145), (.33, .062, -.062, .014), (.8, .06, -.06, .0125), (1.12, .053, -.053, .0105), (1.24, .034, -.034, .008), (1.33, .0005, -.0005, .002)], n=20); m.decal('chevrons', 0, .47, .42, .028, mats=['acier']); m.bout, m.base = [0, 1.32, 0], [0, .2, 0]

@arme('epee2m_3', 'epee2m', 3, 'Flamberge des Veilleurs', **G2)
def _(m):
    manche(m, -.27, -.095, .0165, 'lanieres_noir'); manche(m, -.075, .09, .0175, 'lanieres_noir'); bague(m, -.085, .019, .02, 'argent'); bague(m, -.274, .0175, .014, 'argent'); bague(m, .094, .02, .014, 'argent')
    m.ajoute(tour([(-.375, 0), (-.36, .009), (-.335, .026), (-.31, .032), (-.29, .024), (-.28, .014)], 8, 'argent'), vif=30)
    corne(m, [(0, .11), (.08, .1), (.15, .112), (.198, .15), (.192, .185), (.165, .178)], .0185, .006, 'argent', 8, 15, miroir='xz', aplat=.85, exp=1.6)
    m.ajoute(plaque(sym(joint([(0, .07), (.034, .082), (.058, .112), (.05, .145), (.028, .165)], [(.02, .2), (0, .25)])), [(0, .016), (.005, .025, 'argent'), (.010, .025, 'argent'), (.0125, .021, 'email_turquoise')], 'argent', fond='email_turquoise')); gemme(m, 0, .125, .0235, .02, 'topaze', 'or', haut=1.2)
    griffe(m, [(.04, .27), (.085, .285), (.118, .335), (.112, .37)], .02, .011, 'argent', 9, 'xz')   # crochets de parade
    k = 40; y = np.linspace(.14, 1.36, k); u = np.linspace(0, 1, k); o = np.interp(u, [0, .16, .2, .85, 1], [0, 0, 1, .9, 0]) * .013 * np.sin((u - .16) * 6.283 * 6.2); w = np.interp(u, [0, .16, .5, .86, 1], [.048, .052, .056, .043, .0005])
    m.ajoute(balaye(np.stack([u * 0, y], 1), w + o, w - o, np.interp(u, [0, .85, 1], [.0145, .0095, .002]), [(1, 0), (.62, .8, 'fil'), (.55, 1), (.3, 1), (.24, .6, 'argent'), (0, .5, 'acier_bleui'), (-.24, .6, 'acier_bleui'), (-.3, 1, 'argent'), (-.55, 1), (-.62, .8), (-1, 0, 'fil')], 'acier', (False, False), 11))
    m.decal('runes', 0, .62, .5, .026, mode='argent', mats=['acier_bleui']); m.bout, m.base = [0, 1.35, 0], [0, .22, 0]

@arme('epee2m_4', 'epee2m', 4, 'Tranche-Rempart', **G2)
def _(m):
    manche(m, -.27, -.095, .0165, 'lanieres_rouge'); manche(m, -.075, .085, .0175, 'lanieres_rouge'); bague(m, -.085, .0195, .022, 'or'); bague(m, -.274, .018, .016, 'or'); bague(m, .092, .021, .016, 'or')
    m.ajoute(plaque(sym([(0, -.385), (.014, -.35), (.044, -.335), (.05, -.3), (.026, -.278), (0, -.274)]), [(0, .011), (.005, .02), (.011, .022)], 'or')); gemme(m, 0, -.315, .0195, .018, 'rubis', 'or')
    # garde : tours crénelées et éperons
    gd = joint([(0, .08), (.07, .085), (.13, .07), (.2, .078), (.235, .11), (.225, .15), (.195, .152), (.192, .134), (.165, .134), (.162, .156), (.132, .156), (.128, .138), (.09, .15), (.062, .19), (0, .22)])
    m.ajoute(plaque(sym(gd), [(0, .014), (.005, .0235, 'or'), (.011, .0235, 'or'), (.0135, .018, 'acier_rouge')], 'or', fond='acier_rouge')); gemme(m, 0, .135, .0225, .03, 'rubis', 'or', haut=1.2); gemme(m, .165, .107, .018, .0115, 'rubis', 'or', miroir='XZ')
    # large dalle d'acier noir, évidée au talon, sertie d'or
    ct = sym([(0, .16), (.062, .18), (.07, .27), (.118, .33), (.108, .42), (.094, .5), (.094, .82), (.104, .9), (.132, 1.0), (.118, 1.1), (.07, 1.22), (0, 1.4)])
    m.ajoute(plaque(ct, [(0, .0007), (.024, .0105, 'fil'), (.027, .0135, 'or'), (.036, .0135, 'or'), (.039, .0105, 'acier_noir')], 'acier_noir'))
    lame(m, [(.2, .02, -.02, .018), (.5, .017, -.017, .0175), (1.0, .016, -.016, .016), (1.2, .0005, -.0005, .010)], [(1, .3), (.8, 1), (-.8, 1), (-1, .3)], 'or', n=6); m.decal('runes', .046, .66, .44, .03, mode='or', mats=['acier_noir']); m.decal('runes', -.046, .66, .44, .0301, mode='or', mats=['acier_noir'])
    for y, r in ((.93, .02), (.4, .017)): gemme(m, 0, y, .0145, r, 'rubis', 'or', haut=1.6)
    m.bout, m.base = [0, 1.38, 0], [0, .24, 0]

@arme('epee2m_leg', 'epee2m', 5, "Fendoir d'Ignaroth", lueur=6.0, couleur='#ff7a2b', **G2)
def _(m):
    manche(m, -.27, .075, .018, 'lanieres_noir', galbe=.06, k=6); bague(m, -.09, .0195, .016, 'or'); bague(m, -.274, .019, .018, 'or'); bague(m, .07, .0215, .018, 'or')
    corne(m, [(.012, -.275), (.045, -.305), (.042, -.352), (.01, -.385)], .0125, .002, 'corne_noire', 6, 7, copies=RAYON(4, 45)); boule(m, -.335, .026, 'braise', n=8, k=5, dens=1.2, vif=20)
    # crâne de dragon : la lame sort de sa gueule
    m.ajoute(plaque(sym([(0, .06), (.03, .066), (.062, .098), (.074, .14), (.066, .178), (.082, .215), (.07, .262), (.045, .285), (.036, .25), (0, .235)]), [(0, .02), (.008, .037), (.018, .044)], 'corne_noire'))
    m.ajoute(plaque([(.012, .19), (.03, .172), (.056, .178), (.052, .197), (.03, .206)], [(0, .043), (.004, .049)], 'or'), None, 'xz'); m.ajoute(tour([(-.004, .013), (.004, .0105), (.007, 0)], 6, 'braise', demi=False), T(.0465, .188, .036) @ RX(-28) @ VERS_X @ E(.6, 1, 1.15), 'XZ')
    m.ajoute(plaque(sym([(0, .055), (.018, .075), (.026, .12), (.014, .165), (0, .22)]), [(0, .044), (.008, .054)], 'or')); m.decal('flamme', 0, .125, .06, .035, mats=['or'])
    for z0, y0, p, r in ((.05, .10, [(.11, .075), (.185, .09), (.235, .15), (.232, .215)], .024), (.058, .14, [(.1, .15), (.145, .185), (.155, .235)], .0165)): corne(m, [(z0, y0), *p], r, .001, 'corne_noire', 8, 12, miroir='xz', exp=1.3)
    for y, L in ((.232, .038), (.262, .032)): corne(m, [(.054 if y < .25 else .06, y), (.05, y + L * .5), (.036, y + L)], .0085, .0006, 'os', 6, 5, miroir='xz')
    # lame d'obsidienne éclatée, cœur de lave
    dg = [(.066, .2), (.078, .33), (.118, .38), (.104, .46), (.112, .56), (.148, .62), (.128, .7), (.122, .82), (.152, .9), (.126, .98), (.112, 1.08), (.122, 1.16), (.07, 1.27), (.012, 1.44)]; ga = [(-.055, 1.3), (-.1, 1.17), (-.142, 1.1), (-.112, 1.0), (-.106, .88), (-.134, .8), (-.106, .72), (-.098, .6), (-.128, .5), (-.094, .42), (-.074, .3), (-.066, .2)]
    m.ajoute(plaque(dg + ga, [(0, .0006), (.24, .0125, 'obsidienne'), (.5, .0165, 'obsidienne_lave'), (.8, .0215, 'obsidienne_lave')], 'obsidienne', fond='lave', vers=lambda z, y: (.006 * math.sin(y * 9), y * .94 + .04)))
    m.decal('halo', 0, .29, .10, couleur='#ff6a1e'); m.decal('halo', 0, -.335, .04, couleur='#ff6a1e'); m.bout, m.base = [0, 1.42, .01], [0, .28, 0]

# ═════════════ HACHES À DEUX MAINS (tranchant vers +Z, tête vers 0,60 m)
H2 = dict(prise2=[0, -.32, 0])
def fer_hache(m, contour, z0, z1, mat, anneaux, **o):
    """Fer de hache : épais à l'œil (z0), nul au tranchant (z1) où les bandes extérieures (le fil) s'élargissent."""
    f = lambda a, b: lambda z, y: float(np.interp(abs(z), [z0, z0 + (z1 - z0) * .7, z1], [a, (a + b) / 2 if a > b else b, b])); m.ajoute(plaque(contour, anneaux, mat, ep=f(1, .06), rk=f(.3, 1)), vif=34, **o)

@arme('hache2m_1', 'hache2m', 1, 'Cognée de bûcheron', **H2)
def _(m):
    C = courbe([(-.012, -.52), (.004, -.3), (.0, 0), (-.012, .3), (.0, .56), (.004, .71)], 14); u = np.linspace(0, 1, 14); r = np.interp(u, [0, .04, .2, .7, 1], [.026, .0255, .0175, .0195, .021]); m.ajoute(balaye(C, r, r, r * .85, ROND(10), 'bois_brun', vif=40)); frette(m, -.40, -.27, .0225, 8, 'lanieres_brun')
    fer_hache(m, [(-.062, .53), (-.068, .60), (-.058, .655), (.03, .64), (.09, .668), (.15, .72), (.176, .705), (.186, .655), (.172, .632), (.194, .60), (.19, .53), (.166, .505), (.178, .47), (.15, .425), (.095, .488), (.03, .535)], .02, .19, 'fer', [(0, .006), (.018, .024, 'fil_fer'), (.026, .032, 'fer')])
    frette(m, .655, .69, .0265, 3, 'corde', vif=60); frette(m, .485, .525, .0265, 3, 'corde', vif=60)
    m.ajoute(tube([(.0, .505, -.03), (.036, .56, -.012), (.04, .60, .008), (.034, .645, .028), (0, .675, .032)], .0062, 5, 'corde'), None, 'X'); m.ajoute(tube([(.0, .505, .03), (.037, .56, .012), (.0415, .60, -.008), (.034, .645, -.03), (0, .675, -.032)], .0062, 5, 'corde'), None, 'X')
    m.bout, m.base = [0, .60, .18], [0, .3, 0]

@arme('hache2m_2', 'hache2m', 2, 'Hache barbue du Rempart', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0175), (.0, .0185), (.76, .0195)], 10, 'bois_brun')); manche(m, -.42, -.22, .0215, 'lanieres_brun', galbe=.04, sx=.95); manche(m, -.08, .09, .0215, 'lanieres_brun', galbe=.04, sx=.95); [bague(m, y, .0205, .014) for y in (-.43, -.21, -.09, .1)]
    m.ajoute(tour([(-.56, 0), (-.545, .016), (-.52, .025), (-.498, .02)], 8, 'laiton'), vif=30); m.ajoute(tour([(.745, .021), (.755, .029), (.78, .029), (.8, .016), (.845, 0)], 8, 'laiton'), vif=30)
    lam = joint([(.02, .54), (.07, .555)], courbe([(.1, .52), (.125, .44), (.17, .375)], 5), courbe([(.232, .45), (.256, .56), (.246, .68), (.205, .78)], 8), courbe([(.165, .742), (.11, .70), (.05, .69)], 5), [(.02, .69)])
    fer_hache(m, lam, .02, .25, 'acier', [(0, .008), (.026, .028, 'fil'), (.0285, .034, 'acier')]); m.decal('entrelacs', .115, .615, .1, .04, rot=0, mats=['acier'])
    m.ajoute(plaque([(-.02, .57), (-.06, .575), (-.082, .56), (-.125, .568), (-.125, .662), (-.082, .67), (-.06, .655), (-.02, .66)], [(0, .024), (.007, .033)], 'acier')); m.ajoute(plaque([(-.03, .53), (.03, .53), (.036, .56), (.036, .67), (.03, .70), (-.03, .70), (-.036, .67), (-.036, .56)], [(0, .034), (.005, .040)], 'laiton')); rivet(m, [(0, .56, .039), (0, .67, .039)], .0095, 'acier'); m.decal('etoile', 0, .615, .05, mats=['laiton'])
    m.ajoute(plaque([(-.013, .34), (0, .325), (.013, .34), (.013, .54), (-.013, .54)], [(0, .0195), (.003, .0235)], 'laiton')); rivet(m, [(0, .36, .0225), (0, .46, .0225)], .0068, 'acier'); m.bout, m.base = [0, .58, .24], [0, .3, 0]

@arme('hache2m_3', 'hache2m', 3, 'Double-tranchant de Givrefer', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0175), (.0, .0185), (.62, .0195)], 10, 'bois_noir')); manche(m, -.42, -.22, .0215, 'lanieres_bleu', galbe=.04, sx=.95); manche(m, -.08, .09, .0215, 'lanieres_bleu', galbe=.04, sx=.95); [bague(m, y, .0205, .014, 'argent') for y in (-.43, -.21, -.09, .1, .25)]
    m.ajoute(tour([(-.6, 0), (-.57, .01), (-.54, .024), (-.515, .026), (-.498, .02)], 8, 'argent'), vif=30)
    lam = joint([(.02, .52), (.055, .545)], courbe([(.09, .52), (.12, .45), (.165, .385)], 5), courbe([(.232, .46), (.262, .58), (.248, .70), (.19, .81)], 8), courbe([(.135, .745), (.105, .67), (.06, .645)], 5), [(.02, .66)])
    fer_hache(m, lam, .02, .255, 'acier_bleui', [(0, .006), (.027, .025, 'fil'), (.030, .031, 'argent'), (.036, .031, 'argent'), (.0385, .027, 'acier_bleui')], miroir='xZ'); m.decal('volutes', .135, .60, .11, .10, rot=-90, mode='argent', mats=['acier_bleui']); m.decal('volutes', -.135, .60, .11, .1001, rot=90, mode='argent', mats=['acier_bleui'])
    m.ajoute(plaque(sym([(0, .46), (.03, .49), (.052, .55), (.056, .60), (.048, .66), (.024, .70), (0, .72)]), [(0, .031), (.006, .042, 'argent'), (.012, .042, 'argent'), (.0145, .038, 'email_bleu')], 'argent', fond='email_bleu')); gemme(m, 0, .597, .038, .026, 'saphir', 'or', haut=1.3)
    m.ajoute(tour([(.69, .02), (.71, .028), (.73, .022), (.745, .024), (.8, .015), (.9, 0)], 8, 'argent'), vif=30)
    for x, z, a, L, k in ((.024, -.012, 194, .15, 'plume_blanche'), (.029, .010, 172, .175, 'plume_brune'), (.022, .022, 152, .12, 'plume_blanche')): penne(m, L, .040, T(x, .245, z) @ RX(a), k, 'xX')
    m.bout, m.base = [0, .6, .25], [0, .3, 0]

@arme('hache2m_4', 'hache2m', 4, 'Couperet du Suzerain', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0175), (.0, .0185), (.66, .021)], 10, 'acier_noir')); manche(m, -.42, -.22, .0215, 'lanieres_rouge', galbe=.04, sx=.95); manche(m, -.08, .09, .0215, 'lanieres_rouge', galbe=.04, sx=.95); [bague(m, y, .021, .016, 'or') for y in (-.43, -.21, -.09, .1, .22, .34)]
    m.ajoute(tour([(-.63, 0), (-.6, .008), (-.575, .02), (-.55, .029), (-.525, .027), (-.5, .02)], 8, 'or'), vif=30); gemme(m, 0, -.548, .024, .0125, 'rubis', 'or')
    # croissant géant ajouré : deux bras rejoignent le manche autour d'un jour
    lam = joint([(.018, .475), (.07, .50)], courbe([(.112, .46), (.14, .37), (.205, .285)], 6), courbe([(.288, .38), (.33, .53), (.318, .69), (.262, .82), (.17, .925)], 11), courbe([(.165, .85), (.13, .775), (.085, .735)], 5), [(.018, .72)])
    fer_hache(m, lam, .02, .325, 'acier_noir', [(0, .005), (.03, .024, 'fil'), (.033, .034, 'or'), (.042, .034, 'or'), (.045, .028, 'acier_noir')]); m.decal('volutes', .165, .605, .15, .15, rot=-90, mode='or', mats=['acier_noir'])
    corne(m, [(-.02, .62), (-.085, .64), (-.15, .615), (-.2, .55)], .032, .001, 'or', 8, 11, aplat=.75, exp=1.4); corne(m, [(-.02, .53), (-.06, .52), (-.1, .485), (-.115, .44)], .02, .001, 'or', 8, 8, aplat=.8)
    m.ajoute(plaque([(-.045, .47), (.03, .455), (.06, .50), (.05, .60), (.062, .70), (.03, .755), (-.03, .745), (-.055, .68), (-.05, .58)], [(0, .033), (.007, .046), (.016, .049)], 'or')); gemme(m, 0, .605, .048, .031, 'rubis', 'or', haut=1.25); m.decal('volutes', 0, .70, .05, .06, mats=['or'])
    m.ajoute(tour([(.73, .024), (.745, .034), (.765, .026), (.78, .028), (.85, .014), (.93, 0)], 8, 'or'), vif=30); m.bout, m.base = [0, .6, .32], [0, .3, 0]

@arme('hache2m_leg', 'hache2m', 5, 'Moissonneuse écarlate', lueur=6.0, couleur='#d2302a', **H2)
def _(m):
    # manche : colonne vertébrale noircie
    prof = []
    for i in range(16): y = -.5 + i * .066; prof += [(y, .0155), (y + .02, .0225 if y < -.1 or y > .1 else .0195), (y + .042, .0215 if y < -.1 or y > .1 else .019), (y + .058, .0155)]
    m.ajoute(tour(prof[:-4], 8, 'os', sx=.9), vif=50); manche(m, -.09, .09, .0225, 'lanieres_noir', galbe=.03, sx=.95); manche(m, -.42, -.24, .0235, 'lanieres_noir', galbe=.03, sx=.95); [bague(m, y, .0225, .012, 'acier_rouge') for y in (-.095, .095, -.425, -.235)]
    corne(m, [(.0, -.49), (.03, -.52), (.034, -.57), (.0, -.63)], .014, .001, 'corne_noire', 6, 7, copies=RAYON(3))
    # lame : croissant de sang cristallisé, porté par une mâchoire d'os
    lam = joint([(.05, .46)], courbe([(.1, .42), (.135, .33), (.21, .215)], 6), [(.25, .30), (.29, .35), (.302, .43), (.342, .49), (.338, .57), (.36, .64), (.33, .72), (.318, .80), (.268, .86), (.235, .94), (.15, 1.02)], courbe([(.165, .90), (.14, .80), (.09, .745)], 5), [(.05, .73)])
    m.ajoute(plaque(lam, [(0, .0006), (.019, .009, 'sang'), (.026, .016, 'acier_rouge'), (.05, .024, 'obsidienne_sang')], 'acier_rouge', fond='obsidienne_sang', ep=lambda z, y: float(np.interp(z, [.02, .34], [1.15, .55]))))
    for y0, y1, z1, r in ((.50, .37, .19, .0175), (.56, .50, .235, .0185), (.62, .63, .245, .0185), (.68, .755, .225, .0175)): corne(m, [(.02, y0), (.1, (y0 * .4 + y1 * .6) + (.012 if y1 > .6 else -.012)), (z1, y1)], r, .001, 'os', 6, 7, t=T(.018), miroir='xX', exp=1.2)
    # orbite et œil
    m.ajoute(plaque([(.055 * math.cos(a) * (1 + .1 * (i % 2)), .597 + .098 * math.sin(a) * (1 + .1 * (i % 2))) for i, a in enumerate(np.linspace(0, 6.283, 17)[:-1])], [(0, .028), (.01, .048), (.02, .052)], 'os')); gemme(m, 0, .6, .046, .031, 'sang_gemme', 'corne_noire', haut=1.35, prof=.7); m.ajoute(plaque([(0, .572), (.0062, .6), (0, .628), (-.0062, .6)], [(0, .0655), (.002, .0675)], 'corne_noire', flanc='corne_noire'))
    for p, r in (([(-.03, .66), (-.1, .70), (-.17, .695), (-.225, .64)], .026), ([(-.035, .59), (-.095, .595), (-.15, .57), (-.185, .515)], .021), ([(-.03, .53), (-.075, .51), (-.11, .47), (-.125, .425)], .0165)): corne(m, p, r, .001, 'corne_noire', 8, 8, exp=1.35)
    corne(m, [(0, .68), (.012, .76), (.0, .85), (-.03, .935)], .028, .001, 'os', 8, 9, exp=1.3)
    m.decal('halo', 0, .6, .085, couleur='#c01c1c'); m.bout, m.base = [0, .6, .35], [0, .32, 0]

# ═════════════ MARTEAUX À DEUX MAINS (tête vers 0,62 m, frappe vers +Z)
def bloc(m, z0, z1, y0, y1, x, b, mat, fond=None, ch=.0, **o):
    """Pavé chanfreiné : z0..z1 de long, y0..y1 de haut, demi-épaisseur x, chanfrein b ; ch : coins coupés de profil."""
    oct_ = lambda d, c: [(z0 + d + c, y0 + d), (z1 - d - c, y0 + d), (z1 - d, y0 + d + c), (z1 - d, y1 - d - c), (z1 - d - c, y1 - d), (z0 + d + c, y1 - d), (z0 + d, y1 - d - c), (z0 + d, y0 + d + c)]
    lim = (z1 - z0) / 2; c = min(ch or b * .9, lim * .96); e = min(b, lim * .92); m.ajoute(plaque(oct_(0, c), [(0, x - b), (oct_(e, min(max(c - .586 * e, 0), lim - e)), x)], mat, fond=fond), **o)

@arme('marteau2m_1', 'marteau2m', 1, 'Maillet de carrier', **H2)
def _(m):
    C = courbe([(.008, -.52), (-.004, -.3), (.0, 0), (.008, .3), (.0, .56), (.0, .80)], 14); u = np.linspace(0, 1, 14); r = np.interp(u, [0, .04, .2, 1], [.027, .026, .0185, .0225]); m.ajoute(balaye(C, r, r, r * .88, ROND(10), 'bois_brun', vif=40)); frette(m, -.40, -.27, .022, 8, 'corde', vif=60)
    ct = [(-.165, .53), (-.12, .515), (-.03, .522), (.06, .51), (.15, .52), (.182, .55), (.176, .62), (.186, .69), (.155, .728), (.06, .735), (-.05, .728), (-.13, .738), (-.172, .705), (-.166, .63), (-.178, .58)]
    m.ajoute(plaque(ct, [(0, .058), (.012, .077), (.022, .083)], 'pierre'), vif=18)
    for z in (-.082, .088): m.ajoute(tube([(x, y, z) for x, y in ((0, .507), (.07, .512), (.087, .53), (.09, .62), (.087, .715), (.07, .738), (0, .742), (-.07, .738), (-.087, .715), (-.09, .62), (-.087, .53), (-.07, .512), (0, .507))], .0125, 6, 'fer', aplat=.35, bouts=False), None, '')
    for s in (-1, 1): m.ajoute(tube([(.0, .50, -.045 * s), (.088, .53, -.035 * s), (.093, .62, 0), (.088, .71, .035 * s), (0, .752, .045 * s)], .0085, 6, 'corde'), None, 'X')
    m.ajoute(plaque([(-.008, .74), (.02, .74), (.026, .82), (-.012, .816)], [(0, .02), (.004, .023)], 'bois_clair')); m.bout, m.base = [0, .62, .16], [0, .3, 0]

@arme('marteau2m_2', 'marteau2m', 2, 'Marteau de maître-forgeron', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0185), (.0, .0195), (.56, .021)], 10, 'bois_brun')); manche(m, -.42, -.22, .0225, 'lanieres_brun', galbe=.04, sx=.95); manche(m, -.08, .09, .0225, 'lanieres_brun', galbe=.04, sx=.95); [bague(m, y, .0215, .014) for y in (-.43, -.21, -.09, .1)]; m.ajoute(tour([(-.56, 0), (-.545, .02), (-.52, .029), (-.498, .021)], 8, 'laiton'), vif=30)
    bloc(m, -.1, .1, .535, .705, .068, .014, 'acier'); bloc(m, .1, .125, .545, .695, .058, .006, 'laiton'); bloc(m, .12, .2, .515, .725, .084, .02, 'acier'); bloc(m, -.125, -.1, .545, .695, .058, .006, 'laiton')
    m.ajoute(plaque([(-.12, .55), (-.12, .69), (-.17, .672), (-.225, .632), (-.225, .608), (-.17, .568)], [(0, .035), (.012, .055)], 'acier', ep=lambda z, y: float(np.interp(z, [-.225, -.12], [.25, 1]))))
    m.ajoute(plaque([(-.045, .52), (.045, .52), (.055, .54), (.055, .70), (.045, .72), (-.045, .72), (-.055, .70), (-.055, .54)], [(0, .07), (.006, .078)], 'laiton')); m.decal('flamme', 0, .62, .105, .08, mats=['laiton']); rivet(m, [(-.04, .537, .0765), (.04, .537, .0765), (-.04, .703, .0765), (.04, .703, .0765)], .0085, 'acier')
    m.ajoute(tour([(.715, .03), (.73, .034), (.75, .025), (.775, 0)], 8, 'laiton'), vif=30); m.ajoute(tour([(.45, .021), (.47, .034), (.5, .038), (.525, .03)], 8, 'laiton'), vif=30); m.bout, m.base = [0, .62, .18], [0, .3, 0]

@arme('marteau2m_3', 'marteau2m', 3, 'Marteau runique', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0185), (.0, .0195), (.56, .021)], 10, 'bois_noir')); manche(m, -.42, -.22, .0225, 'lanieres_bleu', galbe=.04, sx=.95); manche(m, -.08, .09, .0225, 'lanieres_bleu', galbe=.04, sx=.95); [bague(m, y, .0215, .016, 'argent') for y in (-.43, -.21, -.09, .1, .28)]; m.ajoute(tour([(-.6, 0), (-.565, .012), (-.54, .028), (-.515, .029), (-.498, .021)], 8, 'argent'), vif=30)
    bloc(m, -.125, .135, .525, .715, .078, .026, 'ardoise', ch=.03)
    for z0, z1 in ((.128, .215), (-.15, -.118)): bloc(m, z0, z1, .505, .735, .092, .024, 'argent', ch=.036)
    bloc(m, .207, .226, .53, .71, .07, .008, 'acier_bleui', ch=.02)
    m.ajoute(tour([(.145, .062), (.17, .058), (.2, .036), (.225, .034), (.33, 0)], 8, 'argent'), T(0, .62) @ RX(-90), vif=30)
    for z in (-.055, .065): bloc(m, z - .011, z + .011, .515, .725, .0835, .008, 'argent')
    m.decal('runes', .005, .62, .15, .062, mode='argent', mats=['ardoise']); gemme(m, .172, .62, .09, .024, 'saphir', 'or'); m.decal('cadre', .172, .62, .16, .06, mats=['argent'])
    m.ajoute(tour([(.7, .04), (.725, .042), (.745, .026), (.765, .03), (.79, .016), (.83, 0)], 8, 'argent'), vif=30); m.ajoute(tour([(.43, .021), (.455, .036), (.49, .042), (.52, .034)], 8, 'argent'), vif=30); m.bout, m.base = [0, .62, .21], [0, .3, 0]

@arme('marteau2m_4', 'marteau2m', 4, 'Brise-Montagne', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0185), (.0, .0195), (.56, .022)], 10, 'acier_noir')); manche(m, -.42, -.22, .0225, 'lanieres_rouge', galbe=.04, sx=.95); manche(m, -.08, .09, .0225, 'lanieres_rouge', galbe=.04, sx=.95); [bague(m, y, .022, .017, 'or') for y in (-.43, -.21, -.09, .1, .24, .36)]; m.ajoute(tour([(-.64, 0), (-.6, .012), (-.565, .03), (-.53, .034), (-.498, .022)], 8, 'or'), vif=30); gemme(m, 0, -.545, .03, .013, 'rubis', 'or')
    bloc(m, -.13, .13, .515, .735, .085, .02, 'acier_noir', ch=.025)
    for s in (1, -1):   # deux masses à gradins cerclées d'or
        M = E(1, 1, s); bloc(m, .12, .15, .50, .75, .096, .01, 'or', t=M, ch=.03); bloc(m, .145, .225, .475, .775, .118, .03, 'acier_noir', t=M, ch=.055); bloc(m, .22, .25, .51, .74, .088, .014, 'or', t=M, ch=.04)
        for y, k in ((.475, 1), (.775, -1)): m.ajoute(plaque([(.142, y - .008 * k), (.23, y - .008 * k), (.23, y + .034 * k), (.21, y + .052 * k), (.162, y + .052 * k), (.142, y + .034 * k)], [(0, .108), (.008, .125)], 'or'), M)
        m.decal('losange', .186 * s, .625, .085, .05, mode='or', mats=['acier_noir'])
    m.ajoute(plaque([(.075 * math.cos(a), .625 + .1 * math.sin(a)) for a in np.linspace(0, 6.283, 13)[:-1]], [(0, .082), (.008, .099, 'or'), (.018, .099, 'or'), (.021, .092, 'acier_rouge')], 'or', fond='acier_rouge')); gemme(m, 0, .625, .092, .034, 'rubis', 'or', haut=1.2, n=10)
    for i, (l, a) in enumerate(((.13, 28), (.105, 52))):   # collerette ailée
        m.ajoute(plaque(joint([(0, -.014)], courbe([(l * .5, -.022), (l, .02)], 5), courbe([(l * .75, .016), (0, .018)], 4)), [(0, .004), (.005, .012)], 'or'), T(.0, .43 + .022 * i, .015) @ RX(-a), 'xZ')
    m.ajoute(tour([(.4, .022), (.425, .036), (.46, .044), (.5, .04)], 8, 'or'), vif=30); m.ajoute(tour([(.725, .055), (.745, .055), (.765, .034), (.785, .036), (.81, .02), (.88, 0)], 8, 'or'), vif=30); m.bout, m.base = [0, .62, .24], [0, .32, 0]

@arme('marteau2m_leg', 'marteau2m', 5, 'Enclume du Monde', lueur=6.0, couleur='#ffb93c', **H2)
def _(m):
    m.ajoute(tour([(-.5, .0185), (.0, .0195), (.5, .023)], 10, 'acier_noir')); manche(m, -.42, -.24, .0225, 'cuir_noir', galbe=.04, sx=.95); manche(m, -.08, .09, .0225, 'cuir_noir', galbe=.04, sx=.95); [bague(m, y, .0225, .017, 'or') for y in (-.43, -.23, -.09, .1)]
    m.ajoute(tour([(.12, .0275), (.45, .029)], 10, 'ardoise_lave'), dens=1.2); [bague(m, y, .031, .02, 'or') for y in (.12, .23, .34, .45)]
    corne(m, [(.012, -.5), (.038, -.53), (.036, -.58), (.008, -.62)], .0125, .002, 'or', 6, 7, copies=RAYON(4, 45)); boule(m, -.565, .024, 'soleil', n=8, k=5, dens=1.2, vif=20)
    # enclume à deux bigornes : silhouette unique, ventre creux où brûle le noyau
    haut = joint([(-.2, .70), (-.29, .735), (-.345, .79), (-.24, .80), (-.2, .82), (.14, .82), (.175, .80), (.27, .79), (.39, .735), (.28, .70), (.175, .675), (.12, .655), (-.12, .655)])
    m.ajoute(plaque(haut, [(0, .05), (.014, .088), (.028, .097)], 'ardoise_lave', ep=lambda z, y: float(np.interp(abs(z), [.17, .30, .39], [1, .62, .12]))), vif=18)
    bas = joint([(-.155, .45), (.155, .45), (.185, .475), (.175, .515), (.12, .535), (-.12, .535), (-.175, .515), (-.185, .475)]); m.ajoute(plaque(bas, [(0, .07), (.012, .094), (.022, .1)], 'ardoise'), vif=18)
    for z in (-.098, .098): bloc(m, z - .024, z + .024, .525, .665, .078, .012, 'ardoise'); bloc(m, z - .03, z + .03, .583, .607, .085, .006, 'or')
    boule(m, .595, .060, 'soleil', n=10, k=5, dens=1.2, vif=20); [anneau(m, .071, .0062, 'or', T(0, .595) @ M, 16, 5) for M in (RX(28), RX(-28) @ RZ(90))]
    m.ajoute(plaque([(-.205, .765), (.175, .765), (.185, .785), (.175, .805), (-.205, .805), (-.215, .785)], [(0, .1), (.004, .105)], 'or')); m.decal('runes', -.015, .785, .032, .36, mode='lueur', couleur='#ffb93c', mats=['or']); m.decal('runes', 0, .492, .05, .28, mode='lueur', couleur='#ffb93c', mats=['ardoise']); rivet(m, [(-.155, .49, .099), (.155, .49, .099)], .011, 'or')
    for s in (1, -1): chaine(m, [(0, .72, .235 * s), (.0, .60, .262 * s), (.0, .50, .225 * s), (0, .485, .185 * s)], .0165, .0042, 'or', pas=.043)
    for i, (z, y, h, a) in enumerate(((-.09, .845, .075, 12), (.0, .86, .10, -4), (.085, .85, .065, -16))): cristal(m, (0, 0, 0), h, .021, 'ardoise_lave', 5, 40 + i, T(0, y, z) @ RX(-a), pointe=.45, talon=.35)
    m.decal('halo', 0, .595, .12, couleur='#ff9a2a'); m.bout, m.base = [0, .74, .35], [0, .3, 0]
