"""Mains gauches : boucliers (face +Z), orbes et livres (poignée serrée dans le poing, comme une arme)."""
from pieces import *
from modeles import arme

# ═════════════ BOUCLIERS
FACE = RY(-90)             # la face +x d'une plaque devient l'avant +Z, son z devient -X
C0 = (.075, 0, .078)       # centre du bouclier : décalé vers l'avant-bras, devant le dos de la main
def pose(dz=0, dy=0): return T(C0[0], dy, C0[2] + dz) @ FACE
def pose2(dz=0, x=0, y=0): return T(C0[0] + x, y, C0[2] + dz) @ VERS_Z   # pour les révolutions tournées vers l'avant
def dos(m, contour, mat='bois_brun', cuir='cuir_brun', metal='fer'):
    """Envers : planche, manipule au poing et énarme d'avant-bras."""
    m.ajoute(plaque(contour, [(0, .004), (.012, .009)], mat, ouvert=True), pose() @ E(-1, 1, 1), 'z', dens=.6)
    m.ajoute(tube(courbe([(0, -.085, .07), (0, -.078, .02), (0, -.05, .0), (0, .05, .0), (0, .078, .02), (0, .085, .07)], 14), .0135, 8, cuir), None, '', dens=.8)
    m.ajoute(tube(courbe([(.205, -.085, .068), (.205, -.07, -.02), (.205, 0, -.048), (.205, .07, -.02), (.205, .085, .068)], 11), .024, 6, cuir, aplat=.16), None, '', dens=.7)
    for x, y in ((0, -.085), (0, .085), (.205, -.085), (.205, .085)): m.ajoute(tour([(-.002, .015), (.004, .013), (.007, 0)], 8, metal, demi=False), T(x, y, .069) @ RX(-90), '', dens=.8)

@arme('bouclier_1', 'bouclier', 1, 'Rondache fendue')
def _(m):
    a = np.radians(np.linspace(0, 360, 33)[:-1]); r = np.full(32, .325); C = [(r[i] * math.sin(q), r[i] * math.cos(q)) for i, q in enumerate(a)]
    C = C[:26] + [(-.268, .10), (-.215, .115), (-.225, .165), (-.165, .205), (-.18, .27)] + C[30:]       # éclat manquant, en haut
    m.ajoute(plaque(C, [(0, .006), (.008, .014)], 'bois_gris'), pose(), ''); m.ajoute(plaque(C, [(0, .004), (.01, .008)], 'bois_gris'), pose() @ E(-1, 1, 1), '', dens=.6)
    for x in (-.2, -.075, .06, .19): m.decal('filet', C0[0] + x, 0, .62, .011, mode='grave', axe='z', mats=['bois_gris'])
    # cerclage de fer interrompu par la cassure
    b = np.radians(np.linspace(-32, 292, 27)); m.ajoute(plaque([(.342 * math.sin(q), .342 * math.cos(q)) for q in -b] + [(.296 * math.sin(q), .296 * math.cos(q)) for q in -b[::-1]], [(0, .012), (.005, .021)], 'fer'), pose(), '')
    for q in np.radians(np.arange(-20, 290, 34)): m.ajoute(tour([(-.004, .0105), (.004, .009), (.007, 0)], 6, 'fer', demi=False), pose2(.0205, .319 * math.sin(q), .319 * math.cos(q)), '')
    m.ajoute(plaque([(-.026, -.3), (.026, -.3), (.03, .3), (-.03, .3)], [(0, .015), (.004, .02)], 'fer'), pose() @ RX(90), ''); m.ajoute(tour([(0, .115), (.012, .115), (.018, .1), (.026, .082), (.055, .066), (.074, .036), (.08, 0)], 14, 'fer', demi=False), pose2(.01), '')
    m.ajoute(tube(courbe([(0, -.085, .07), (0, -.078, .02), (0, -.05, .0), (0, .05, .0), (0, .078, .02), (0, .085, .07)], 14), .0135, 8, 'cuir_brun'), None, '', dens=.8); m.ajoute(tube(courbe([(.205, -.085, .068), (.205, -.07, -.02), (.205, 0, -.048), (.205, .07, -.02), (.205, .085, .068)], 11), .024, 6, 'cuir_brun', aplat=.16), None, '', dens=.7)
    m.bout, m.base = [C0[0], 0, .17], [C0[0], 0, .05]

def ecu(m, demi, rebord, champ, metal, bombe=.035, h=.022, coeur=None, bas=-.33):
    """Champ bombé cerné d'un rebord métallique. `coeur` : point de l'arête centrale visé depuis le bord ; il est borné
    en haut et en bas, sinon les créneaux du bord visent l'axe dans le désordre et le champ se replie (plis noirs)."""
    coeur = coeur or (lambda z, y: (0, min(y * .62, .15) if y > 0 else max(y * .75, bas)))
    m.ajoute(plaque(demi, [(0, .008), (.007, h), (rebord, h), (rebord + .006, h - .009)], metal, fond='', ouvert=True), pose(), 'z')
    I = retire(demi, rebord - .005, True); f = lambda t: .012 + bombe * (1 - (1 - t) ** 2); m.ajoute(plaque(I, [(0, .010)] + [(t, f(t)) for t in (.25, .5, .75, 1)], champ, vers=coeur, ouvert=True, fond=''), pose(), 'z', vif=55)

@arme('bouclier_2', 'bouclier', 2, 'Écu de Hautebrise')
def _(m):
    D = joint([(0, -.47)], courbe([(.10, -.385), (.205, -.24), (.27, -.05), (.282, .14), (.285, .30)], 9), [(.27, .325), (.13, .335), (0, .365)]); ecu(m, D, .034, 'email_rouge', 'laiton'); dos(m, D, metal='laiton')
    m.decal('tour', C0[0], .06, .30, mode='or', axe='z', mats=['email_rouge']); m.decal('chevrons', C0[0], -.20, .035, .3, mode='or', axe='z', mats=['email_rouge'])
    for z, y in ((.262, .30), (.263, .12), (.235, -.10), (.165, -.27), (.02, -.44)): m.ajoute(tour([(-.004, .0135), (.005, .0115), (.010, 0)], 7, 'acier', demi=False), T(C0[0]) @ T(z - .014 if z > .05 else 0, y, C0[2] + .021) @ VERS_Z, '', copies=[Matrix(), T(2 * C0[0]) @ E(-1, 1, 1)] if z > .05 else None)
    m.bout, m.base = [C0[0], .1, .17], [C0[0], 0, .05]

@arme('bouclier_3', 'bouclier', 3, 'Pavois du Lac-Miroir')
def _(m):
    D = joint([(0, -.56)], courbe([(.055, -.44), (.14, -.27), (.21, -.08), (.235, .1), (.232, .22)], 8), [(.265, .33), (.31, .43), (.215, .385), (.145, .365), (.08, .40), (0, .475)]); ecu(m, D, .030, 'email_bleu', 'argent', .05, .025, bas=-.42); dos(m, D, 'bois_noir', 'cuir_bleu', 'argent')
    m.ajoute(plaque(joint([(0, -.44)], [(.026, -.36), (.030, -.14), (.062, -.09), (.098, 0), (.062, .09), (.030, .15), (.036, .29), (0, .38)]), [(0, .036), (.005, .070), (.011, .075)], 'argent', ouvert=True), pose(), 'z'); m.ajoute(tour([(0, .082), (.012, .080), (.02, .068), (.018, .056)], 14, 'or', demi=False), pose2(.066), ''); m.ajoute(tour([(0, .057), (.024, .050), (.042, .03), (.046, 0)], 10, 'saphir', demi=False, a0=18), pose2(.070), '', vif=15, dens=1.2)
    for s in (1, -1): m.decal('volutes', C0[0] + .13 * s, .17, .15, .13, rot=-22 * s, mode='argent', axe='z', mats=['email_bleu'])
    m.decal('entrelacs', C0[0], -.27, .22, .026, axe='z', mats=['argent']); m.decal('vagues', C0[0] + .10, -.19, .2, .026, rot=-20, mode='argent', axe='z', mats=['email_bleu']); m.bout, m.base = [C0[0], .1, .19], [C0[0], 0, .05]

@arme('bouclier_4', 'bouclier', 4, "Mur du Haut-Capitaine")
def _(m):
    D = joint([(0, -.60), (.075, -.53), (.10, -.545), (.20, -.43), (.245, -.32), (.232, -.25), (.262, -.18), (.275, .15), (.262, .24), (.305, .31), (.32, .44), (.24, .40), (.175, .435), (.10, .41), (.05, .50), (0, .54)]); ecu(m, D, .036, 'acier_noir', 'or', .045, .028); dos(m, D, 'bois_noir', 'cuir_rouge', 'or')
    # aigle d'or : rémiges déployées, corps et cœur de rubis
    for l, y, r in ((.21, .02, 62), (.215, .035, 45), (.20, .05, 28), (.165, .062, 11)): m.ajoute(plaque(joint([(-.017, 0)], courbe([(-.026, l * .5), (-.006, l)], 5), courbe([(.021, l * .7), (.022, l * .3), (.015, 0)], 4)), [(0, .004), (.007, .0145)], 'or'), T(C0[0] - .038, y - .03, C0[2] + .046 - r * .0002) @ FACE @ RX(r), '', copies=[Matrix(), T(2 * C0[0]) @ E(-1, 1, 1)])
    m.ajoute(plaque(joint([(0, -.31), (.045, -.22), (.024, -.15), (.062, -.07), (.066, .03), (.036, .10), (.030, .15), (0, .155)]), [(0, .040), (.009, .070), (.02, .078)], 'or', ouvert=True), pose(), 'z'); m.ajoute(tour([(0, .056), (.010, .055), (.016, .046), (.012, .036)], 12, 'or', demi=False), pose2(.076, 0, -.01), ''); m.ajoute(tour([(0, .038), (.016, .033), (.028, .02), (.03, 0)], 9, 'rubis', demi=False, a0=20), pose2(.079, 0, -.01), '', vif=15, dens=1.3)
    m.ajoute(plaque([(-.030, .10), (.030, .10), (.030, .150), (.058, .163), (.080, .150), (.088, .122), (.104, .150), (.100, .182), (.078, .207), (.042, .222), (.0, .222), (-.030, .238), (-.026, .205), (-.052, .200), (-.036, .172), (-.056, .150), (-.034, .140)], [(0, .052), (.007, .080), (.014, .086)], 'or'), pose(), '')
    m.ajoute(tour([(-.004, .009), (.004, .007), (.006, 0)], 7, 'rubis', demi=False), pose2(.0855, -.042, .184), '', vif=12)
    for y in (-.40, .34): m.ajoute(tour([(-.005, .031), (.008, .029), (.014, .02), (.010, .015)], 8, 'or', demi=False), pose2(.052, 0, y), ''); m.ajoute(tour([(0, .021), (.016, .015), (.02, 0)], 8, 'rubis', demi=False), pose2(.054, 0, y), '', vif=15)
    m.decal('runes', C0[0] + .17, -.17, .24, .034, mode='or', axe='z', mats=['acier_noir']); m.decal('laurier', C0[0], -.40, .16, mode='or', axe='z', mats=['acier_noir']); m.bout, m.base = [C0[0], .1, .2], [C0[0], 0, .05]

@arme('bouclier_leg', 'bouclier', 5, "Rempart de l'Aube", lueur=4.5, couleur='#ffd97a')
def _(m):
    a = np.radians(np.linspace(180, 0, 13)); D = [(.255 * math.sin(q), .255 * math.cos(q)) for q in a]; D[0], D[-1] = (0, -.255), (0, .255); ecu(m, D, .034, 'email_blanc', 'or', .05, .03, (0, 0)); dos(m, D, 'bois_noir', 'cuir_brun', 'or')
    # soleil levant : rayons de lame autour du disque, grand rai de garde vers le bas
    for ang, L, w in ((180, .40, .092), (151, .19, .058), (126, .27, .070), (101, .185, .056), (77, .25, .066), (52, .18, .056), (28, .25, .062), (0, .28, .072)):
        c = [(-w, 0), (-w * .55, L * .3), (-w * .62, L * .5), (0, L), (w * .62, L * .5), (w * .55, L * .3), (w, 0)]; cp = [Matrix()] if ang in (0, 180) else [Matrix(), T(2 * C0[0]) @ E(-1, 1, 1)]
        m.ajoute(plaque(c, [(0, .002), (.34, .013, 'or'), (.52, .021, 'or')], 'or', fond='lumiere', vers=lambda z, y, L=L: (0, y * .8 + .03)), T(C0[0], 0, C0[2] + .003) @ FACE @ RX(ang) @ T(0, .232), 'x', copies=cp)
    # ailes couchées sur le disque et cœur solaire
    for l, y, r in ((.175, -.02, 78), (.18, 0, 60), (.165, .02, 42), (.135, .035, 24)): m.ajoute(plaque(joint([(-.015, 0)], courbe([(-.024, l * .5), (-.006, l)], 4), courbe([(.019, l * .7), (.019, l * .3), (.013, 0)], 4)), [(0, .004), (.0065, .0135)], 'or'), T(C0[0] - .05, y - .015, C0[2] + .052 - r * .0001) @ FACE @ RX(r), '', copies=[Matrix(), T(2 * C0[0]) @ E(-1, 1, 1)])
    m.ajoute(tour([(-.02, .098), (.014, .096), (.024, .082), (.020, .070)], 16, 'or', demi=False), pose2(.052), ''); m.ajoute(tour([(-.004, .071), (.026, .064), (.048, .042), (.056, 0)], 10, 'soleil', demi=False, a0=18), pose2(.058), '', vif=15, dens=1.3)
    m.decal('cercle', C0[0], 0, .43, mode='lueur', couleur='#ffc04a', axe='z', mats=['email_blanc']); m.bout, m.base = [C0[0], .1, .2], [C0[0], 0, .05]

# ═════════════ ORBES (poignée au poing, sphère vers 0,18 m)
@arme('orbe_1', 'orbe', 1, 'Globe de voyante')
def _(m):
    m.ajoute(tour([(-.095, 0), (-.09, .017), (-.075, .022), (-.062, .0165), (-.03, .0185), (.03, .0185), (.055, .016), (.068, .025, 'fer'), (.082, .031, 'fer'), (.092, .022, 'fer'), (.1, .034, 'fer'), (.108, .036, 'fer'), (.112, .0, 'fer')], 12, 'bois_brun')); frette(m, -.045, .045, .0205, 8, 'lanieres_brun', sx=1.)
    boule(m, .18, .075, 'verre', n=16, k=10, dens=1.2, vif=60); corne(m, [(.028, .10), (.064, .115), (.086, .155), (.084, .20), (.066, .232)], .0105, .0025, 'fer', 6, 10, copies=RAYON(4, 45)); m.decal('halo', .02, .16, .05, couleur='#3c6a6e'); m.bout, m.base = [0, .18, 0], [0, .1, 0]

@arme('orbe_2', 'orbe', 2, "Sphère armillaire")
def _(m):
    manche(m, -.06, .052, .0165, 'lanieres_bleu'); m.ajoute(tour([(-.105, 0), (-.1, .011), (-.082, .023), (-.066, .02), (-.058, .013)], 8, 'laiton'), vif=30); m.ajoute(tour([(.05, .017), (.058, .024), (.07, .026), (.08, .016), (.09, .013), (.098, .018), (.104, 0)], 12, 'laiton'))
    for M, R, r in ((T(0, .195), .098, .0062), (T(0, .195) @ VERS_X, .096, .0068), (T(0, .195) @ RZ(23.5), .086, .0085), (T(0, .195) @ RY(52) @ VERS_X, .090, .0055)): anneau(m, R, r, 'laiton', M, 24, 6, .75)
    m.ajoute(tour([(-.108, .0035), (.108, .0035)], 6, 'acier', demi=False), T(0, .195) @ RZ(23.5), ''); [m.ajoute(tour([(-.012, 0), (0, .010), (.022, 0)], 6, 'laiton', demi=False), T(0, .195) @ RZ(23.5 + a) @ T(0, .108), '') for a in (0, 180)]
    B = tour([(-.05, 0), (-.034, .032), (0, .048), (.034, .032), (.05, 0)], 9, 'saphir', demi=False); m.ajoute(B, T(0, .195), '', dens=1.4, vif=12); m.bout, m.base = [0, .195, 0], [0, .1, 0]

@arme('orbe_3', 'orbe', 3, 'Œil du Dragon')
def _(m):
    manche(m, -.06, .05, .0165, 'lanieres_noir'); m.ajoute(tour([(-.125, 0), (-.105, .009), (-.092, .02), (-.075, .023), (-.06, .013)], 8, 'or'), vif=30); gemme(m, 0, -.084, .02, .009, 'emeraude', 'or'); m.ajoute(tour([(.048, .017), (.056, .026), (.07, .028), (.08, .020), (.092, .034), (.108, .046), (.118, .042), (.122, .0)], 12, 'or'))
    # serres écaillées aux ongles sombres
    k = 11; C = courbe([(.034, .10), (.078, .112), (.104, .16), (.098, .215), (.070, .25)], k); u = np.linspace(0, 1, k); r = np.interp(u, [0, .15, .3, .45, .6, .75, 1], [.015, .017, .0135, .0165, .012, .013, .008]); m.ajoute(balaye(C, r, r, r, ROND(8), 'or', vif=40), copies=RAYON(5)); corne(m, [(.074, .246), (.058, .266), (.036, .272)], .0095, .0008, 'corne_noire', 6, 6, copies=RAYON(5))
    boule(m, .195, .078, 'emeraude', n=14, k=9, dens=1.25, vif=14); m.ajoute(plaque([(0, -.056), (.012, -.02), (.012, .02), (0, .056), (-.012, .02), (-.012, -.02)], [(0, .074), (.004, .0795)], 'or'), T(0, .195), 'x'); anneau(m, .115, .0048, 'or', T(0, .16) @ RX(12), 26, 5); [m.ajoute(tour([(-.014, 0), (0, .0115), (.014, 0)], 6, 'emeraude', demi=False), T(0, .16) @ RX(12) @ RY(a) @ T(.115), '', vif=12) for a in (18, 90, 162, 234, 306)]
    m.bout, m.base = [0, .195, 0], [0, .1, 0]

@arme('orbe_leg', 'orbe', 5, 'Cœur de Faille', lueur=6.0, couleur='#ffba50')
def _(m):
    manche(m, -.06, .05, .0165, 'lanieres_violet'); m.ajoute(tour([(-.135, 0), (-.11, .010), (-.095, .021), (-.075, .023), (-.06, .013)], 8, 'or'), vif=30); m.ajoute(tour([(.048, .017), (.056, .026), (.07, .028), (.08, .018), (.095, .024), (.105, .012)], 12, 'or'))
    corne(m, [(.018, .09), (.066, .095), (.108, .13), (.128, .19), (.118, .25)], .0125, .001, 'obsidienne', 8, 11, miroir='xZ', exp=1.2); corne(m, [(.018, .085), (.05, .08), (.082, .095)], .0085, .001, 'or', 6, 6, copies=RAYON(4, 45))
    # éclipse : astre noir constellé, couronne d'ambre en flammes
    boule(m, .215, .072, 'ciel', n=16, k=11, dens=1.35, vif=60); fl = [(math.sin(q) * r, .215 + math.cos(q) * r) for i in range(36) for q, r in [(i * math.pi / 18 + (.05 if i % 2 else 0), .094 if i % 2 else (.142 if i % 6 == 0 else .118))]]
    m.ajoute(plaque(fl, [(0, .0004), (.26, .0035), (.5, .0055)], 'lune', vers=(0, .215), fond='lune')); anneau(m, .104, .0055, 'or', T(0, .215) @ RX(66) @ RZ(14), 28, 5); anneau(m, .125, .0045, 'or', T(0, .215) @ RX(-58) @ RZ(-20), 30, 5)
    for M, q in ((RX(66) @ RZ(14), .104), (RX(-58) @ RZ(-20), .125)): [m.ajoute(tour([(-.012, 0), (0, .0105), (.012, 0)], 5, 'lune', demi=False), T(0, .215) @ M @ RY(b) @ T(q), '', vif=10) for b in (40, 160, 280)]
    for i, (x, y, z, h) in enumerate(((.05, .335, .05, .045), (-.055, .325, -.03, .038), (.02, .35, -.055, .032), (-.03, .345, .06, .03))): cristal(m, (0, 0, 0), h, .011, 'obsidienne', 5, 60 + i, T(x, y, z) @ RX(20 * i - 30) @ RZ(25), pointe=.45, talon=.35)
    m.decal('halo', 0, .215, .085, couleur='#b8651a'); m.bout, m.base = [0, .215, 0], [0, .1, 0]

# ═════════════ LIVRES (la main serre l'anse du dos ; le livre pend côté +Z)
def reliure(m, w, h, ep, cuir, tranche='papier', nerfs='cuir_brun', nn=4, anse='cuir_brun', metal='fer', z0=.05):
    """Deux plats, un dos arrondi à nerfs, les tranches de pages et l'anse."""
    m.ajoute(plaque([(z0, -h / 2), (z0 + w, -h / 2), (z0 + w + .004, -h / 2 + .006), (z0 + w + .004, h / 2 - .006), (z0 + w, h / 2), (z0, h / 2)], [(0, .002), (.004, .0075)], cuir), T(ep / 2 - .002), 'X'); m.ajoute(plaque([(z0, -h / 2), (z0 + w, -h / 2), (z0 + w, h / 2), (z0, h / 2)], [(0, .001)], cuir), T(ep / 2 - .003) @ E(-1, 1, 1), 'X', dens=.4)
    m.ajoute(plaque([(z0 + .004, -h / 2 + .009), (z0 + w - .010, -h / 2 + .009), (z0 + w - .015, 0), (z0 + w - .010, h / 2 - .009), (z0 + .004, h / 2 - .009)], [(0, ep / 2 - .002)], tranche))
    m.ajoute(balaye([(z0, -h / 2), (z0, h / 2)], .0, .021, ep / 2 + .0045, [(0, 1), (-.5, .93), (-.85, .6), (-1, 0)], cuir, vif=40), g=(0, 1))
    for i in range(nn): y = -h * .36 + h * .72 * i / (nn - 1); m.ajoute(balaye([(z0, y - .009), (z0, y - .005), (z0, y + .005), (z0, y + .009)], .0, [.021, .0275, .0275, .021], [ep / 2 + .005, ep / 2 + .0105, ep / 2 + .0105, ep / 2 + .005], [(0, 1), (-.5, .93), (-.85, .6), (-1, 0)], nerfs, vif=40))
    m.ajoute(tube(courbe([(0, -.092, z0 - .012), (0, -.084, .006), (0, -.055, 0), (0, .055, 0), (0, .084, .006), (0, .092, z0 - .012)], 13), .0115, 8, anse), None, '', dens=.8); [m.ajoute(tour([(-.005, .017), (.005, .017), (.008, .01), (.008, 0)], 8, metal, demi=False), T(0, y, z0 - .017) @ RX(-90), '') for y in (-.092, .092)]
    return z0, ep / 2 + .0055

def coins(m, z0, w, h, x, metal, t=.052, haut=.0065):
    """Coins de métal des plats, côté gouttière."""
    m.ajoute(plaque([(z0 + w + .007, h / 2 + .003), (z0 + w - t, h / 2 + .003), (z0 + w - t * .62, h / 2 - t * .32), (z0 + w - t * .34, h / 2 - t * .34), (z0 + w - t * .32, h / 2 - t * .62), (z0 + w + .007, h / 2 - t)], [(0, -.006), (.0005, haut * .6), (.004, haut)], metal), T(x), 'XY')

@arme('livre_1', 'livre', 1, 'Recueil aux pages cornées')
def _(m):
    w, h = .235, .325; z0, x = reliure(m, w, h, .075, 'cuir_brun', nerfs='cuir_brun')
    for y in (-.085, .09): m.ajoute(plaque([(z0 - .018, y - .015), (z0 + w + .018, y - .014), (z0 + w + .018, y + .014), (z0 - .018, y + .015)], [(0, .044), (.003, .047)], 'cuir_noir')); m.ajoute(plaque([(z0 + .125, y - .022), (z0 + .165, y - .022), (z0 + .165, y + .022), (z0 + .125, y + .022)], [(0, .047), (.004, .0525)], 'fer'))
    m.ajoute(plaque([(z0 + .03, -.02), (z0 + .09, -.045), (z0 + .105, .02), (z0 + .05, .045)], [(0, .001), (.003, .0028)], 'cuir_rouge'), T(x), 'x'); rivet(m, [(z0 + .04, -.012, x + .001), (z0 + .088, -.035, x + .001), (z0 + .097, .015, x + .001), (z0 + .053, .036, x + .001)], .0042, 'fer')
    for i, (y, a, dx) in enumerate(((.10, 8, .012), (-.06, -7, -.010), (.02, 4, .022))): m.ajoute(plaque([(0, -.05), (.05, -.052), (.056, .0), (.046, .048), (0, .05)], [(0, .0008)], 'papier'), T(dx, y, z0 + w - .03) @ RX(a), 'x', dens=.8)
    m.ajoute(tube(courbe([(0, -h / 2 + .02, z0 + .1), (.004, -h / 2 - .03, z0 + .11), (-.004, -h / 2 - .075, z0 + .1)], 6), .0085, 6, 'tissu_rouge', aplat=.2), None, ''); m.decal('etoile', z0 + .15, .01, .07, mats=['cuir_brun']); m.bout, m.base = [0, 0, .3], [0, 0, .05]

@arme('livre_2', 'livre', 2, 'Grimoire des marées')
def _(m):
    w, h = .245, .335; z0, x = reliure(m, w, h, .078, 'cuir_bleu', nerfs='laiton', metal='laiton'); coins(m, z0, w, h, x, 'laiton'); m.decal('cadre', z0 + .128, 0, .285, .195, mode='or', mats=['cuir_bleu']); m.decal('croissant', z0 + .128, 0, .115, mode='or', mats=['cuir_bleu'])
    m.ajoute(tour([(-.004, .076), (.005, .076), (.008, .070), (.006, .064)], 18, 'laiton', demi=False), T(x, 0, z0 + .128) @ VERS_X, 'X')
    for y in (-.088, .088): m.ajoute(plaque([(z0 + w - .055, y - .012), (z0 + w - .03, y - .018), (z0 + w + .018, y - .015), (z0 + w + .018, y + .015), (z0 + w - .03, y + .018), (z0 + w - .055, y + .012), (z0 + w - .07, y)], [(0, .046), (.003, .0515)], 'laiton')); rivet(m, (z0 + w - .036, y, .051), .0068, 'acier')
    m.ajoute(tube(courbe([(.006, -h / 2 + .02, z0 + .08), (.01, -h / 2 - .04, z0 + .09), (.002, -h / 2 - .085, z0 + .08)], 6), .0085, 6, 'tissu_ocre', aplat=.2), None, ''); m.bout, m.base = [0, 0, .3], [0, 0, .05]

@arme('livre_3', 'livre', 3, "Bréviaire de l'Inquisiteur")
def _(m):
    w, h = .25, .345; z0, x = reliure(m, w, h, .088, 'cuir_noir', nerfs='or', nn=5, anse='cuir_rouge', metal='or'); coins(m, z0, w, h, x, 'or', .07, .009); m.decal('cadre', z0 + .13, 0, .315, .22, mode='or', mats=['cuir_noir'])
    # croix rayonnante à cabochon de rubis
    a = [(math.sin(q) * r, math.cos(q) * r) for i in range(16) for q, r in [(i * math.pi / 8, (.105 if i % 8 == 0 else .078) if i % 4 == 0 else .05 if i % 2 == 0 else .022)]]; m.ajoute(plaque([(z + z0 + .13, y) for z, y in a], [(0, .001), (.5, .0125)], 'or', vers=(z0 + .13, 0)), T(x), 'X'); gemme(m, z0 + .13, 0, x + .009, .026, 'rubis', 'or', haut=1.2)
    for y in (-.1, .1): m.ajoute(plaque([(z0 + w - .075, y), (z0 + w - .05, y - .02), (z0 + w - .02, y - .013), (z0 + w + .02, y - .018), (z0 + w + .02, y + .018), (z0 + w - .02, y + .013), (z0 + w - .05, y + .02)], [(0, .050), (.004, .0575)], 'or')); gemme(m, z0 + w - .047, y, .057, .0085, 'rubis', None)
    chaine(m, [(.0, .11, z0 - .028), (.0, .165, z0 - .035), (0, .2, z0 + .03), (0, .178, z0 + .09)], .0115, .003, 'or', pas=.028); m.ajoute(tube(courbe([(.006, -h / 2 + .02, z0 + .08), (.012, -h / 2 - .045, z0 + .092), (.002, -h / 2 - .10, z0 + .08)], 6), .010, 6, 'tissu_rouge', aplat=.2), None, ''); m.bout, m.base = [0, 0, .3], [0, 0, .05]

@arme('livre_leg', 'livre', 5, 'Codex de la Pénombre', lueur=4.5, couleur='#9a68c8')
def _(m):
    w, h = .26, .355; z0, x = reliure(m, w, h, .096, 'cuir_ombre', tranche='ombre', nerfs='os', nn=5, anse='cuir_noir', metal='argent'); c = z0 + .132
    # l'œil du codex : paupières de corne, iris de pénombre, fente noire
    p = lambda k: [(c + .098 * k * math.cos(q), .074 * k * math.sin(q) * (1 - .25 * abs(math.cos(q)) ** 3)) for q in np.linspace(0, 6.2832, 23)[:-1]]
    m.ajoute(plaque(p(1), [(0, .0), (.010, .0125), (p(.76), .0155), (p(.62), .007)], 'corne_noire', fond='email_noir'), T(x), 'X'); m.ajoute(tour([(0, .044), (.010, .040), (.018, .026), (.020, 0)], 14, 'ombre', demi=False), T(x + .004, 0, c) @ VERS_X, 'X', vif=60, dens=1.3); m.ajoute(plaque([(c, -.036), (c + .0085, 0), (c, .036), (c - .0085, 0)], [(0, .012), (.003, .0215)], 'email_noir'), T(x + .004), 'X')
    for q, L in ((62, .058), (90, .07), (118, .058), (-62, .05), (-90, .058), (-118, .05)): m.ajoute(tour([(0, .0105), (L * .5, .0065), (L, 0)], 6, 'os', demi=False), T(x + .006, math.sin(math.radians(q)) * .062, c + math.cos(math.radians(q)) * .078) @ RX(90 - q), 'X')
    # crocs le long de la gouttière, cornes aux quatre coins, chaînes
    for i, y in enumerate((-.135, -.095, -.055, -.015, .025, .065, .105, .14)): corne(m, [(z0 + w - .008, y), (z0 + w + .02, y + .004), (z0 + w + .034, y - .012)], .0105, .0006, 'os', 6, 5, t=T(.024 * (1 if i % 2 else -1)))
    for s in (1, -1): corne(m, [(z0 + w - .055, (h / 2 - .03) * s), (z0 + w - .005, (h / 2 + .004) * s), (z0 + w + .03, (h / 2 + .045) * s), (z0 + w + .022, (h / 2 + .09) * s)], .019, .001, 'corne_noire', 7, 9, t=T(.030), miroir='xX', exp=1.3)
    for y in (.125, -.125): chaine(m, [(.055, y, z0 - .012), (.062, y * .92, z0 + .06), (.058, y * .72, z0 + .085)], .0105, .0028, 'argent', pas=.026, miroir='X')
    m.decal('cadre', c, 0, .325, .235, mode='argent', mats=['cuir_ombre']); m.decal('halo', c, 0, .075, couleur='#6a3a94'); m.bout, m.base = [0, 0, .32], [0, 0, .05]
