# Pas, armures, armes, matières touchées, défense.
from banc import *

# ───────────── Pas (cinq variantes par sol) et réceptions
def lourd(x, g=-8, f=70): return mixe((filtre(x, 80), 0, 0), (osc(glisse(f * 1.6, f * .7, .09)) * env(int(.09 * SR), [(0, 0), (.004, 1), (.09, 0)], 2), 0, g))
SOL = {'herbe': 'Grass', 'terre': 'Dirt', 'pierre': 'Concrete', 'bois': 'Wood', 'neige': 'Snow', 'metal': 'Metal'}
VOLS = {'herbe': -21, 'terre': -20, 'pierre': -20, 'bois': -19, 'neige': -20, 'metal': -21}
for sol, m in SOL.items():
    son('pas_' + sol, [lourd(M(f'FEETHmn_Shoe{m}Run', k), -15) for k in range(1, 6)], VOLS[sol], prio=1, h=.07, max=4, gap=.09, dist=30)
    son('saut_fin_' + sol, [lourd(M(f'FEETHmn_Shoe{m}Land', k), -3, 60) for k in (1, 2)], -14, prio=2, max=2, dist=40)
def sable(g):
    n = bruit(.26, -2, g); return spectral(n, lambda t, f: np.exp(-.5 * (np.log2(np.maximum(f, 1) / (1900 - 2500 * t)) / .9) ** 2)) * env(len(n), [(0, 0), (.012, 1), (.05, .35), (.09, .7), (.26, 0)], 1.6)
son('pas_sable', [lourd(mixe((sable(g), 0, 0), (A(f'footstep_snow_00{g % 5}', .8), 0, -14)), -14) for g in range(5)], -20, prio=1, h=.07, gap=.09, dist=30)
son('saut_fin_sable', [lourd(mixe((vitesse(sable(g), .7), 0, 0), (M('FEETHmn_ShoeDirtLand', 1 + g % 2), 0, -6)), -2, 60) for g in (7, 8)], -14, max=2, dist=40)
son('pas_eau', [mixe((A(f'splash_{k}', 1.15), 0, -2), (M('FEETHmn_ShoeDirtRun', 1 + i), 0, -8), (A(f'sfx100v2_footstep_wet_0{1 + i % 3}'), 0, -5)) for i, k in enumerate(('02', '03', '08', '14', '15'))], -18, prio=1, h=.08, gap=.1, dist=30)
son('saut_fin_eau', [mixe((A(k, .85), 0, 0), (A('splash_12', .8), .03, -6)) for k in ('splash_01', 'splash_05')], -11, max=2, dist=50)
son('nage', [filtre(mixe((A(k, .75), 0, 0), (A('splash_13', .9), .12, -7)), haut=5200) for k in ('splash_07', 'splash_04', 'splash_11')], -17, prio=1, h=.1, gap=.35, dist=30)
son('pas_boue', [mixe((A(f'mud_{k:02d}'), 0, 0), (M('FEETHmn_ShoeDirtRun', 1 + i), 0, -5)) for i, k in enumerate((3, 6, 9, 13, 18))], -19, prio=1, h=.07, gap=.09, dist=30)
son('saut_fin_boue', [mixe((A(f'mud_{k:02d}', .8), 0, 0), (M('FEETHmn_ShoeDirtLand', 1), 0, -4)) for k in (11, 21)], -14, max=2, dist=40)
son('chute_dure', mixe((M('FGHTImpt_PunchHardest'), 0, 0), (M('GOREBone_BonesBreaking', 1), .01, -9), (V(P1 + 'drums/bass/bdrum_muted_ff_1'), 0, -4)), -8, prio=3, max=1)

# ───────────── Frottement d'équipement, joué doucement sous les pas et les roulades
son('armure_tissu', [filtre(A(f'cloth{k}', 1.1), haut=6500) for k in (1, 2, 3, 4)], -29, prio=0, h=.1, gap=.12, dist=15)
son('armure_cuir', [A(k, 1.05) for k in ('clothBelt', 'clothBelt2', 'beltHandle1', 'handleSmallLeather', 'handleSmallLeather2')], -28, prio=0, h=.1, gap=.12, dist=15)
son('armure_mailles', [eq(A(k, r), (200, -8), (1500, 0), (6000, 2)) for k, r in (('chain_01', 1.25), ('chain_02', 1.2), ('chain_01', 1.05), ('item_coins_01', .9))], -30, prio=0, h=.1, gap=.12, dist=15)
son('armure_plaques', [mixe((filtre(A(f'impactPlate_light_00{k}', .9), haut=5000), 0, -3), (coupe(M('CLOTHMvmt_MovementWithGear', 1 + k % 4), 0, .35), 0, -4)) for k in range(4)], -29, prio=0, h=.1, gap=.12, dist=15)

# ───────────── Souffle des armes : bruit filtré dont la hauteur suit la vitesse de la lame
def souffle_arme(dur, f0, f1, g, larg=.55, pic=.45, grave=-14):
    n = bruit(dur, -1.5, g); f = lambda t: f0 + (f1 - f0) * np.exp(-.5 * ((t / dur - pic) / .22) ** 2)
    x = spectral(n, bande(f, larg)) ; b = spectral(bruit(dur, -4, g + 50), bande(lambda t: f(t) * .28, .5))
    return mixe((norme(x * env(len(x), [(0, 0), (dur * pic, 1), (dur, 0)], 2.2), 0), 0, 0), (norme(b * env(len(b), [(0, 0), (dur * pic * 1.1, 1), (dur, 0)], 2), 0), 0, grave))
def lame(x, g=-22): return mixe((x, 0, 0), (coupe(filtre(M('WEAPSwrd_SwordScrape', 1, 1.6), 2500), 0, .25), .02, g))
son('coup_leger', [mixe((souffle_arme(.26, 700, 3400 + 250 * g, g), 0, 0), (A(f'Swish {k}'), 0, -5)) for g, k in enumerate((1, 5, 2, 4))], -19, prio=1, h=.09, gap=.05, dist=35)
son('coup_moyen', [lame(mixe((souffle_arme(.36, 420, 2500 + 200 * g, g + 9), 0, 0), (M('SWSH_Swoosh', 1 + g), 0, -4))) for g in range(4)], -17, prio=1, h=.07, gap=.06, dist=40)
son('coup_lourd', [mixe((souffle_arme(.55, 200, 1350 + 150 * g, g + 20, .7, .5, -5), 0, 0), (M('WHSH_WhooshMedium', 1 + g, .85), 0, -4)) for g in range(3)], -14, prio=2, h=.06, gap=.08, dist=45)
son('coup_estoc', [mixe((souffle_arme(.2, 1400, 4600, g + 30, .4, .3), 0, 0), (A(f'Classic Swish {1 + g % 3}', 1.2), 0, -5)) for g in range(3)], -18, prio=1, h=.08, gap=.05, dist=35)
son('tourbillon', mixe(*[(souffle_arme(.42, 260, 1900 + 200 * k, 40 + k, .6), k * .23, -k * .6) for k in range(4)], (A('Twirl Smol 6'), 0, -8)), -13, prio=2, max=2, dist=45)
son('arc_tir', [mixe((corde(98 + 6 * g, .3, .8, .9, g), 0, -10), (filtre(A('knifeSlice', 1.6), 1500), 0, -10), (souffle_arme(.24, 1200, 5200, 60 + g, .5, .2), .01, -2), (A('wood_hit_03'if g else'wood_hit_02', 1.4), 0, -12)) for g in range(4)], -15, prio=2, h=.05, max=6, gap=.04, dist=50)
son('arc_lourd', [mixe((corde(62 + 5 * g, .5, .7, .93, g + 7), 0, -7), (souffle_arme(.4, 500, 3800, 70 + g, .6, .2), .01, 0), (A('wood_hit_05'), 0, -8), (V(P1 + 'drums/bass/bdrum_muted_mf_1'), 0, -8)) for g in range(2)], -12, prio=3, max=3, dist=60)
son('fleche_siffle', [filtre(A(k, .8), 900) for k in ('Whistle 1', 'Whistle 4', 'Whistle 5')], -24, prio=0, h=.12, max=3, gap=.05, dist=25)

# ───────────── Impacts : une couche d'arme (comment) et une couche de matière (quoi)
son('touche_tranchant', [mixe((A(k, .95), 0, 0), (filtre(A('chop', 1.1), 300), 0, -5), (filtre(coupe(M('GORESqsh_BloodSquishSlimy', 1 + i), .1, .33), 500), .005, -11)) for i, k in enumerate(('blade_01', 'blade_02', 'knifeSlice', 'knifeSlice2'))], -15, h=.07, max=5, gap=.035, dist=40)
son('touche_contondant', [mixe((M('FGHTImpt_PunchHarder', 1 + g), 0, 0), (A(f'impactPunch_heavy_00{g}', .85), 0, -2), (A('stomp_01', 1.2), 0, -8)) for g in range(4)], -14, h=.06, max=5, gap=.035, dist=40)
son('touche_percant', [mixe((A(f'impactPunch_medium_00{g}', 1.15), 0, -2), (A('blade_03', 1.3), 0, -3), (filtre(A('drawKnife1', 1.7), 2500), 0, -13)) for g in range(4)], -15, h=.07, max=5, gap=.035, dist=40)
son('touche_fleche', [mixe((A(f'impactWood_light_00{g}', 1.2), 0, -3), (A(f'Thunk {1 + g % 2}', 1.1), 0, 0), (corde(150 + 20 * g, .22, .5, .9, g), .015, -15)) for g in range(4)], -15, h=.08, max=5, gap=.035, dist=45)
# matière touchée
son('mat_chair', [mixe((A(f'impactSoft_heavy_00{g}'), 0, 0), (filtre(A(f'slime_1{g}', 1.2), 400), .004, -9)) for g in range(4)], -19, prio=1, h=.09, max=4, gap=.035, dist=35)
son('mat_os', [mixe((coupe(A(f'wood_cracking_0{1 + g}', 1.5), 0, .3), 0, -4), (coupe(M('GOREBone_BonesBreaking', 1 + g % 3, 1.25), .05, .4), 0, 0)) for g in range(4)], -17, prio=1, h=.09, max=4, gap=.035, dist=35)
son('mat_pierre', [mixe((A(f'impactMining_00{g}'), 0, -2), (coupe(A(f'bfh1_rock_falling_0{1 + g}', 1.1), 0, .5), .02, -8), (A(f'sfx100v2_stones_0{1 + g % 3}'), 0, -5)) for g in range(4)], -17, prio=1, h=.08, max=4, gap=.035, dist=45)
son('mat_metal', [mixe((A(f'impactMetal_medium_00{g}', .95), 0, 0), (A(f'bfh1_metal_hit_0{1 + g}', 1.1), 0, -5), (filtre(M('METLImpt_MetalHitSurface', 1 + g), 1500), 0, -10)) for g in range(4)], -18, prio=1, h=.07, max=4, gap=.04, dist=50)
son('mat_bois', [mixe((A(f'impactWood_heavy_00{g}'), 0, 0), (A(f'bfh1_wood_hit_0{1 + g % 3}'), 0, -4)) for g in range(4)], -16, prio=1, h=.08, max=4, gap=.035, dist=40)
son('mat_gelee', [mixe((A(f'slime_0{1 + 2 * g}', .8), 0, 0), (osc(glisse(190, 70, .14)) * env(int(.14 * SR), [(0, 1), (.14, 0)], 2), 0, -6)) for g in range(4)], -15, prio=1, h=.1, max=4, gap=.035, dist=35)
son('mat_carapace', [mixe((A(f'impactPlank_medium_00{g}', 1.35), 0, 0), (A(f'bug_0{5 + g}', 1.1), 0, -10), (coupe(A(f'wood_cracking_0{1 + g}', 1.9), 0, .12), 0, -5)) for g in range(4)], -17, prio=1, h=.08, max=4, gap=.035, dist=35)
son('mat_ether', [mixe((A(f'impactGlass_light_00{g}', .7), 0, -6), (reverbe(cloche(520 + 90 * g, .5, g=g), .8, -4), 0, -4), (souffle_arme(.3, 600, 2400, 80 + g), 0, -2)) for g in range(4)], -18, prio=1, h=.08, max=4, gap=.035, dist=35)
# renforts : coup critique et coup très lourd
son('critique', [mixe((A(f'impactMetal_heavy_00{g}', 1.5), 0, -4), (coupe(M('WEAPSwrd_SwordClash', 1, 1.3), 0, .45), 0, -9), (A('blade_02', .7), 0, -2), (osc(glisse(210, 48, .2)) * env(int(.2 * SR), [(0, 0), (.003, 1), (.2, 0)], 1.8), 0, 0)) for g in range(3)], -13, prio=3, h=.05, max=3, gap=.06, dist=45)
son('coup_massif', [mixe((V(P1 + f'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_ff_{1 + g % 2}'), 0, 0), (A(f'slam_0{1 + g}', .8), 0, -4), (osc(glisse(120, 34, .35)) * env(int(.35 * SR), [(0, 0), (.004, 1), (.35, 0)], 1.6), 0, -1)) for g in range(3)], -10, prio=3, h=.05, max=3, gap=.08, dist=70)
son('impact_sol', [mixe((coupe(V(P1 + f'drums/bass/bdrum_fff_{1 + g % 2}'), 0, 1.2), 0, -1), (A(f'bfh1_rock_breaking_0{1 + g}', .8), 0, -3), (A(f'bfh1_rock_falling_0{4 + g}', .9), .08, -9), (osc(glisse(95, 28, .5)) * env(int(.5 * SR), [(0, 0), (.005, 1), (.5, 0)], 1.5), 0, 0)) for g in range(3)], -8, prio=3, h=.06, max=3, gap=.1, dist=90)
son('sang', [filtre(coupe(M('GORESqsh_BloodSquishSlimy', k), .15, .75), 250) for k in (1, 2, 3)], -20, prio=1, h=.1, max=2, gap=.12, dist=25)

# ───────────── Défense : le cœur du plaisir de jeu
son('roulade', [mixe((coupe(M('CLOTHMvmt_ClothingMovement', 1 + g), 0, .55), 0, 0), (souffle_arme(.42, 260, 1100, 90 + g, .7, .35), 0, -3), (M('FEETHmn_ShoeDirtLand', 1 + g % 2, .9), .2, -6)) for g in range(3)], -16, prio=2, h=.06, max=2, dist=35)
son('dash', [mixe((souffle_arme(.4, 320, 2900, 100 + g, .65, .22, -8), 0, 0), (coupe(A('sfx100v2_air_0' + str(1 + g), 1.2), 0, .4), 0, -6), (filtre(reverbe(bruit(.12, -1, g), .7, 0), 3000), .03, -14)) for g in range(3)], -14, prio=2, h=.05, max=2, dist=40)
son('saut', [mixe((souffle_arme(.24, 350, 1300, 110 + g, .7, .3), 0, 0), (A(f'cloth{1 + g}'), 0, -2)) for g in range(3)], -22, prio=1, h=.07, max=2, dist=20)
def tinte(f, dur, g): return cloche(f, dur, ((1, 1, 1), (1.51, .5, .8), (2.31, .55, .7), (3.62, .4, .45), (5.13, .3, .3), (7.7, .2, .18)), g)
son('parade', [reverbe(mixe((A(f'impactMetal_heavy_00{g}', 1.12), 0, 0), (M('WEAPSwrd_SwordClash', 1, 1 + .06 * g), 0, -3), (tinte(1480 + 110 * g, 1.1, g), 0, -7), (tinte(2960 + 220 * g, .8, g + 5), .004, -12),
    (coupe(filtre(M('WEAPSwrd_SwordScrape', 1 + g % 2, 1.5), 3000), 0, .3), .015, -14), (osc(glisse(260, 55, .16)) * env(int(.16 * SR), [(0, 0), (.002, 1), (.16, 0)], 1.8), 0, -2)), 1.1, -15) for g in range(3)], -7, prio=5, h=.03, max=2, dist=60)
def esquive(g):
    asp = spectral(bruit(.32, -1, g), bande(lambda t: 500 + 9000 * (t / .32) ** 2, .5)) * env(int(.32 * SR), [(0, 0), (.27, 1), (.32, 0)], 3)          # l'air est aspiré…
    chute = osc(glisse(330, 62, .5, .5)) * env(int(.5 * SR), [(0, 0), (.01, 1), (.5, 0)], 1.6)                                                               # …le temps s'étire
    cl = mixe(*[(tinte(f, 1.6, g + i), i * .035, -9 - 1.5 * i, (-.6, .6, -.3, .4)[i]) for i, f in enumerate((1318.5, 1975.5, 2637, 3951))])
    return reverbe(mixe((asp, 0, -5), (chute, .24, -1), (cl, .25, 0), (ste(souffle_arme(.55, 300, 2400, g + 3, .8, .2)), .2, -7)), 2.2, -7, 9000)
son('esquive_parfaite', [esquive(g) for g in (120, 130)], -5, prio=5, h=.015, max=1, gap=.2, st=True)
son('esquive', [souffle_arme(.26, 500, 2300, 140 + g, .6, .3) for g in range(3)], -22, prio=1, h=.08, max=2, dist=30)
son('blocage', [mixe((A(f'impactPlate_heavy_00{g}', .9), 0, 0), (A(f'impactWood_heavy_00{g}', .8), 0, -3), (M('METLImpt_MetalHitSurface', 1 + g, .8), 0, -8)) for g in range(4)], -12, prio=2, h=.05, max=3, gap=.05, dist=45)
son('bouclier_pose', reverbe(mixe((A('impactBell_heavy_001', .8), 0, -4), (souffle_arme(.5, 300, 1500, 150, .8, .3), 0, -2), (cloche(392, 1.0), .03, -7), (cloche(587, .9), .06, -9)), 1.2, -9), -13, prio=2, max=2, dist=40)
son('bouclier_brise', [reverbe(mixe((A(f'bfh1_glass_breaking_0{1 + g}', .9), 0, 0), (A('impactGlass_heavy_002', .7), 0, -2), (osc(glisse(400, 60, .3)) * env(int(.3 * SR), [(0, 1), (.3, 0)], 2), 0, -4)), 1, -11) for g in range(2)], -11, prio=3, max=2, dist=45)
# Rupture : la garde de l'ennemi cède. Craquement sec, trou d'air, puis coup de gong grave
son('rupture', [reverbe(mixe((A(f'bfh1_glass_breaking_0{4 + g}', .75), 0, -1), (A('metal_slam_01', .7), 0, -3), (A('bfh1_breaking_01', .8), 0, -4), (coupe(V(P1 + 'varMetal/Gong/gong_hit_mf_2', .8), 0, 1.8), .02, -5),
    (osc(glisse(150, 30, .8)) * env(int(.8 * SR), [(0, 0), (.004, 1), (.8, 0)], 1.4), .02, 1), (tinte(880, 1.2, g), .03, -10)), 1.6, -11) for g in range(2)], -5, prio=5, h=.03, max=2, gap=.15, dist=80)
son('garde_rompue_joueur', mixe((A('metal_slam_01', .8), 0, 0), (M('METLImpt_BucketDrop', 1, .8), .02, -7), (V(P1 + 'drums/bass/bdrum_muted_fff_1'), 0, -2)), -9, prio=4, max=1)
son('peu_de_vie', sature(norme(mixe((osc(58, .16) * env(int(.16 * SR), [(0, 0), (.02, 1), (.16, 0)], 1.5), 0, 0), (osc(50, .2) * env(int(.2 * SR), [(0, 0), (.02, 1), (.2, 0)], 1.5), .2, -3), (filtre(V(P1 + 'drums/bass/bdrum_muted_mp_1'), haut=700), 0, -1), (filtre(V(P1 + 'drums/bass/bdrum_muted_pp_1'), haut=700), .2, -3)), 0), 3), -13, prio=3, h=0, max=1, gap=.5)
