# Magie : dix écoles (incantation, tir, impact, zone), sorts à signature propre, télégraphes, foudre et tonnerre.
from banc import *

# ───────────── Tir et impact par école (variantes)
TIR = {
    'physique': lambda g: mixe((bouffee(.35, 500, 1900, g, .6), 0, 0), (A(f'Swish {1 + g}'), 0, -6)),
    'feu': lambda g: mixe((A(f'spell_fire_0{(1, 2, 6)[g]}', 1.05), 0, 0), (bouffee(.55, 250, 1500, g, 1), 0, -2), (crepite(.6, 260, g, dec=5), .03, -11), (sub(160, 60, .25), 0, -5)),
    'givre': lambda g: mixe((bouffee(.5, 1800, 6500, g, .7, .02, 0), 0, -3), (etincelles(.3, 9, 2200, 6000, g, .3), 0, -4), (eclats(g, 1.7, .35), 0, -10), (cloche(1175 + 90 * g, .6, g=g), 0, -11)),
    'arcane': lambda g: R(mixe((fm(420 + 60 * g, 1.5, 6, .5), 0, -3), (osc(glisse(380, 1500 + 200 * g, .22, .6)) * env(int(.22 * SR), [(0, 0), (.01, 1), (.22, 0)], 1.5), 0, -6), (bouffee(.4, 900, 3600, g, .6), 0, -4), (etincelles(.25, 6, 1500, 4200, g), .05, -9)), .9, -10),
    'ombre': lambda g: R(mixe((bouffee(.6, 1100, 180, g, .8), 0, 0), (chuchote(.5, g), 0, -8), (fm(92 + 8 * g, 1.41, 5, .55, 4), 0, -3)), 1.1, -8, 2500),
    'sacre': lambda g: R(mixe((bouffee(.45, 1200, 4800, g, .7), 0, -6), (note('glock', ('A5', 'C6', 'E6')[g], .8, st=False), 0, -5), (cloche(880 + 110 * g, .9), 0, -5), (cloche(1320 + 165 * g, .7), .03, -8)), 1.2, -8, 8000),
    'nature': lambda g: mixe((bouffee(.45, 500, 2400, g, .7), 0, 0), (coupe(M('VEGELeaf_MovementThroughBushes', 1 + g, 1.3), .1, .55), 0, -2), (A(f'wood_cracking_0{1 + g}', 1.3), .02, -13)),
    'sang': lambda g: mixe((coupe(M('GORESqsh_BloodSquishSlimy', 1 + g, .9), .1, .6), 0, 0), (bouffee(.45, 300, 900, g, .7), 0, -3), (sub(110, 55, .3), 0, -5)),
    'foudre': lambda g: mixe((electrique(.45, g), 0, -1), (claque(g, .2), 0, -3), (sub(240, 70, .2), 0, -8)),
    'temps': lambda g: R(mixe((inverse(cloche(660 + 80 * g, .35, g=g)), 0, -4), (A('tick_00' + str((1, 2, 4)[g]), .8), .33, -3), (fm(330 + 40 * g, 2.01, 3, .7), .33, -6), (bouffee(.4, 2600, 700, g, .5), .05, -7)), 1.2, -8, 7000),
}
IMP = {
    'physique': lambda g: mixe((A(f'impactPunch_heavy_00{g}', .85), 0, 0), (A(f'sfx100v2_stones_0{1 + g}'), 0, -5), (sub(140, 45, .25), 0, -2)),
    'feu': lambda g: mixe((A(f'spell_fire_0{(3, 4, 5)[g]}', .95), 0, -2), (A(f'bang_0{(2, 7, 8)[g]}', .75), 0, -4), (bouffee(.8, 1400, 160, g, 1.2, .004), 0, -1), (crepite(1, 300, g + 9, dec=4), .02, -11), (sub(170, 38, .45), 0, 0)),
    'givre': lambda g: mixe((A(f'bfh1_glass_breaking_0{1 + g}', 1.25), 0, -2), (eclats(g, 1.35, .7), .03, -6), (bouffee(.4, 5200, 900, g, .9, .003, 0), 0, -5), (etincelles(.35, 8, 1900, 5200, g + 3, .35), .01, -8), (sub(190, 60, .2), 0, -4)),
    'arcane': lambda g: R(mixe((fm(210 + 30 * g, 1.99, 9, .6), 0, -2), (osc(glisse(1700, 180, .3, .5)) * env(int(.3 * SR), [(0, 0), (.003, 1), (.3, 0)], 1.8), 0, -6), (bouffee(.5, 3200, 400, g, .9, .004), 0, -4), (etincelles(.4, 9, 1200, 4600, g + 7), .03, -9), (sub(150, 45, .35), 0, -1)), 1, -10),
    'ombre': lambda g: R(mixe((sub(120, 30, .6), 0, 0), (bouffee(.7, 700, 120, g + 4, 1, .004), 0, -2), (chuchote(.6, g + 2), .04, -9), (fm(70, 1.41, 8, .7, 4), 0, -4)), 1.4, -8, 2200),
    'sacre': lambda g: R(mixe((note('cloches', ('G4', 'C5', 'F5')[g], 1.2, st=False), 0, -6), (choeur((392, 494, 587), .9, 'a', g, .02, .7).mean(1), 0, -6), (cloche(1568, .9, g=g), 0, -9), (bouffee(.5, 5000, 900, g, .9, .004), 0, -5), (sub(180, 60, .3), 0, -3)), 1.5, -8, 8000),
    'nature': lambda g: mixe((coupe(M('VEGELeaf_MovementThroughBushes', 1 + g), .1, .7), 0, -2), (A(f'wood_breaking_0{1 + g % 2}', 1.2), 0, -4), (A(f'impactWood_medium_00{g}', .8), 0, -2), (sub(130, 50, .25), 0, -3)),
    'sang': lambda g: mixe((coupe(M('GORESqsh_BloodSquishSlimy', 2 + g, .85), .1, .75), 0, 0), (A(f'impactSoft_heavy_00{g}', .8), 0, -1), (sub(100, 40, .35), 0, -2), (coupe(A(f'splash_0{3 + g}', .7), 0, .5), .02, -9)),
    'foudre': lambda g: mixe((claque(g + 10), 0, 0), (electrique(.6, g + 10, 7), .01, -4), (sub(200, 40, .3), 0, -2), (gronde(.8, g) * env(int(.8 * SR), [(0, 1), (.8, 0)], 2), .02, -7)),
    'temps': lambda g: R(mixe((note('cloches', ('C5', 'G4', 'F5')[g], 1.2, st=False), 0, -5), (vitesse(cloche(990, .8, g=g), .5), 0, -7), (etincelles(.4, 7, 900, 2600, g, .4, .6), .02, -9), (sub(140, 50, .4), 0, -2), (A(f'tick_00{(1, 2, 4)[g]}', .6), .12, -8)), 1.6, -8, 6000),
}
for e in TIR:
    son('tir_' + e, [TIR[e](g) for g in range(3)], *((-13.5, 'effets', 2, .05, 5, .04, False, 55, -18.5) if e == 'foudre' else (-16, 'effets', 2, .05, 5, .04, False, 55)))   # l'arc électrique, tout en pointes, garde de la marge
    son('impact_' + e, [IMP[e](g) for g in range(3)], -14, prio=2, h=.06, max=5, gap=.04, dist=65)

# ───────────── Incantation : nappe en boucle dont le moteur monte le volume et la hauteur jusqu'au tir
L = 3.4
BOU = {
    'physique': lambda: mixe((gronde(L, 1, 120), 0, 0), (crepite(L, 30, 1, 900), 0, -12)),
    'feu': lambda: mixe((norme(spectral(bruit(L, -3, 2), bande(lambda t: 420 + 120 * np.sin(5 * t), .9)), 0), 0, -2), (crepite(L, 140, 2), 0, -8), (gronde(L, 2, 80), 0, -4)),
    'givre': lambda: mixe((norme(spectral(bruit(L, 0, 3), bande(lambda t: 4200 + 900 * np.sin(2.7 * t), .5)), 0), 0, -8), (etincelles(L, 26, 1600, 5200, 3, .5), 0, -5), (osc(587, L) + osc(880.6, L) * .6, 0, -20)),
    'arcane': lambda: mixe((sum(osc(f * (1 + .004 * np.sin(2 * np.pi * v * t_(L)))) * (.6 + .4 * np.sin(2 * np.pi * v * 1.7 * t_(L))) for f, v in ((220, 1.3), (330.5, 1.9), (441, 2.3), (662, 3.1))), 0, -10), (etincelles(L, 18, 1300, 3900, 4), 0, -8), (norme(spectral(bruit(L, -2, 4), bande(lambda t: 1500 + 700 * np.sin(3.3 * t), .4)), 0), 0, -8)),
    'ombre': lambda: mixe((osc(55 * (1 + .01 * np.sin(4 * t_(L))), forme='scie') * .5 + osc(58.3, L, 'scie') * .4, 0, -6), (chuchote(L, 0), 0, -3), (gronde(L, 5, 95), 0, -3)),
    'sacre': lambda: mixe((choeur((293.7, 440, 587.3), L, 'a', 6, .01, .01).mean(1), 0, -2), (etincelles(L, 12, 1760, 3520, 6, .8), 0, -10)),
    'nature': lambda: mixe((norme(coupe(M('VEGELeaf_MovementThroughBushes', 3, .8), .05, L), 0), 0, -4), (norme(spectral(bruit(L, -2, 7), bande(lambda t: 800 + 300 * np.sin(2.2 * t), .5)), 0), 0, -4), (etincelles(L, 8, 900, 1800, 7, .4), 0, -13)),
    'sang': lambda: mixe(*[(sub(75, 45, .22), k * .85, 0) for k in range(4)], *[(sub(65, 40, .2), k * .85 + .24, -3) for k in range(4)], (boucle(norme(filtre(M('GORESqsh_BloodSquishSlimy', 4, .7)[int(.3 * SR):int((.3 + L + .5) * SR)], haut=1500), 0), .5), 0, -7), dur=L),
    'foudre': lambda: mixe((electrique(L, 8, .0001), 0, -2), (osc(100, L, 'scie') * .4, 0, -14)),
    'temps': lambda: mixe(*[(A(f'tick_00{1 + k % 2}', .9 if k % 2 else .75), k * L / 8, -3) for k in range(8)], (inverse(R(cloche(523, 1.6), 1.6, -3)), 0, -9), (inverse(R(cloche(784, 1.6), 1.6, -3)), 1.4, -9), (sum(osc(round(f * L) / L, L) for f in (261.8, 392.7)), 0, -20), dur=L),
}
for e, f in BOU.items(): son('incante_' + e, f() if e in ('sang', 'temps') else boucle(f()[:int(L * SR)], .5), -22, prio=2, h=.02, max=3, dist=35, tourne=True)

# ───────────── Sorts à signature propre : leur nom d'effet visuel suffit à les retrouver (vfx_<nom>)
def v(nom, x, vol=-14, **k): son('vfx_' + nom, x, vol, **{**dict(prio=3, h=.04, max=3, gap=.06, dist=65), **k})
v('eclat', [R(mixe((fm(300 + 50 * g, 2.5, 7, .4), 0, -3), (eclats(g, 1.6, .4), 0, -6), (bouffee(.3, 2500, 700, g, .8, .003), 0, -3)), .8, -11) for g in range(2)])
v('nova', [R(mixe((bouffee(.9, 260, 3200, 20 + g, .9, .02), 0, 0), (sub(170, 34, .6), 0, 0), (fm(140, 1.5, 9, .8), 0, -5)), 1.4, -9) for g in range(2)], -11)
v('ether', R(mixe((bouffee(.7, 600, 3500, 22, .7, .2), 0, 0), (etincelles(.6, 14, 900, 3600, 22, .4), 0, -6), (fm(165, 3.01, 4, .8), 0, -5)), 1.6, -7))
v('puits', R(mixe((inverse(bouffee(1.1, 160, 2200, 23, 1, .01)), 0, -1), (sub(90, 26, 1.4, 1.2), .5, 0), (gronde(1.8, 23, 50) * env(int(1.8 * SR), [(0, 0), (.9, 1), (1.8, 0)]), 0, -4), (chuchote(1.2, 1), .2, -13)), 2, -8, 3000), -10, max=2, prio=4)
v('pluie_feu', mixe((bouffee(1.4, 900, 260, 24, 1, .2), 0, -2), *[(TIR['feu'](k % 3), k * .22, -6 - k) for k in range(5)]), -12, max=2)
v('rayon', R(mixe((osc(glisse(180, 720, .5, .5), forme='scie') * env(int(.5 * SR), [(0, 0), (.02, 1), (.5, 0)], 1.4), 0, -9), (bouffee(.8, 600, 4500, 25, .5, .02), 0, 0), (sub(130, 50, .4), 0, -2)), 1, -9))
v('aura', R(mixe((bouffee(1, 400, 1600, 26, .8, .25), 0, -3), (cloche(523, 1.3), .1, -8), (cloche(784, 1.2), .18, -10), (sub(110, 80, .6), 0, -5)), 1.6, -7), -16)
v('meteore', mixe((nappe_f(osc(glisse(2100, 260, 1.15, 1.4)), (0, 0), (.9, .5), (1.15, 0), exp=2), 0, -14), (nappe_f(norme(spectral(bruit(1.2, -3, 27), bande(lambda t: 1500 - 950 * t, .8)), 0), (0, 0), (1.1, 1), (1.2, 0), exp=2.2), 0, 0), (crepite(1.2, 200, 27), 0, -12)), -12, max=2, dist=110)
v('explosion', [mixe((A(k, .75), 0, 0), (V(P1 + 'drums/bass/bdrum_fff_1'), 0, -2), (bouffee(1.3, 1800, 90, 30 + g, 1.4, .003), 0, -1), (A(f'bfh1_rock_falling_0{2 + g}', .8), .12, -10), (sub(150, 26, .8, 1.4), 0, 1), (crepite(1.2, 180, g, dec=3), .06, -14)) for g, k in enumerate(('explosion', 'cannon_02', 'bang_10'))], -7, prio=4, dist=130)
v('cratere', mixe((A('explosion', .6), 0, 0), (V(P1 + 'varMetal/Gong/gong_hit_fff', .7), 0, -7), (A('bfh1_rock_breaking_03', .7), .02, -4), (A('bfh1_rock_falling_08', .75), .2, -8), (sub(120, 22, 1.3, 1.3), 0, 1), (bouffee(1.8, 1500, 70, 33, 1.5, .004), 0, -2)), -4, prio=5, max=1, dist=160, long=4)
v('colonne', R(mixe((IMP['sacre'](1), .25, -3), (choeur((293.7, 440, 587, 880), 1.4, 'a', 34, .25, .9).mean(1), 0, -2), (bouffee(1.1, 400, 6000, 34, .7, .3), 0, -3)), 1.8, -8, 9000), -11, max=2)
v('portail', R(mixe((spectral(bruit(1.8, -2, 35), bande(lambda t: 500 * 2 ** (1.4 * np.sin(5.5 * t)), .35)) * 6 * env(int(1.8 * SR), [(0, 0), (.5, 1), (1.8, 0)], 1.3), 0, 0), (sub(70, 140, 1.4, 1.1), 0, -4), (etincelles(1.4, 16, 700, 2800, 35, .5), 0, -9)), 2, -6), -11, max=1, prio=4)
v('siphon', R(mixe((inverse(bouffee(.9, 300, 1600, 36, .6, .02)), 0, 0), (chuchote(.9, 3), 0, -7), (sub(60, 95, .8, 1.2), 0, -3)), 1.2, -8, 3000))
v('comete', R(mixe((bouffee(.7, 1200, 5200, 37, .6, .1, 0), 0, -1), (etincelles(.7, 14, 1500, 5000, 37, .4), 0, -5), (fm(500, 2.02, 4, .7), 0, -7)), 1.3, -8))
v('glyphe', R(mixe((A('item_stone_01', .7), 0, -3), (cloche(392, 1.2, g=38), .02, -4), (cloche(466, 1.1, g=39), .08, -6), (bouffee(.5, 300, 1500, 38, .7), 0, -6)), 1.4, -7))
v('rune', R(mixe((A('item_stone_03', .6), 0, -2), (cloche(294, 1.3, g=40), .01, -4), (cloche(440, 1.1, g=41), .05, -7), (gronde(.6, 40, 90) * env(int(.6 * SR), [(0, 1), (.6, 0)], 2), 0, -5)), 1.4, -7))
v('ame', R(mixe((chuchote(1.1, 4), 0, -4), (choeur((196, 233), 1.3, 'ou', 42, .3, .8).mean(1), 0, -2), (bouffee(.9, 900, 2600, 42, .4, .3), 0, -8)), 2, -5, 3500), -17)
v('silence', R(mixe((inverse(cloche(1200, .5)), 0, -4), (bouffee(.5, 4000, 150, 43, .8, .01), .1, 0), (sub(200, 40, .5), .45, -1)), .5, -14))
v('fiole', [mixe((A(f'bfh1_glass_breaking_0{4 + g}', 1.35), 0, 0), (A(f'splash_{("03", "08", "14")[g]}', 1.1), .01, -5), (filtre(bouffee(.9, 5200, 2600, 44 + g, .7, .03, 0, 1.4), 1500), .04, -10)) for g in range(3)], -13)
v('flaque', [mixe((A(f'slime_0{4 + g}', .6), 0, 0), (A(f'bubble_0{1 + g}', .7), .15, -4), (A(f'bubble_0{2 + g % 2}', .55), .32, -7), (filtre(bouffee(1, 3500, 2200, 47 + g, .7, .1, 0, 1.3), 1500), 0, -13)) for g in range(2)], -15)
v('suie', mixe((bouffee(.9, 1100, 160, 50, 1.1, .01), 0, 0), (sub(130, 60, .3), 0, -4), (crepite(.9, 70, 50, dec=3), 0, -14)), -14)
v('vapeur', [mixe((bouffee(1.1, 6500, 2800, 52 + g, .8, .02, 0, 1.4), 0, 0), (A(f'sfx100v2_air_0{1 + g}'), 0, -7)) for g in range(2)], -16)
v('lave', [mixe((A(f'burble_0{1 + g}', .45), 0, 0), (gronde(1.4, 55 + g, 80) * env(int(1.4 * SR), [(0, 0), (.1, 1), (1.4, 0)], 1.5), 0, -3), (crepite(1.3, 90, 55 + g, 1800, 2), 0, -12)) for g in range(2)], -14)
v('lingot', [mixe((V('Percussion/Anvil_Hit1_v3_Sum', .8), 0, -1), (A(f'metal_falling_0{1 + g}', .8), .03, -6), (sub(130, 40, .3), 0, -1), (crepite(.5, 200, g, 3500, 7), 0, -14)) for g in range(2)], -11)
v('enclume', [R(mixe((V('Percussion/Anvil_Hit1_v3_Sum', 1 + .05 * g), 0, 0), (M('METLImpt_HammerAnvil'), 0, -5), (etincelles(.3, 10, 2600, 6500, 57 + g, .18), .01, -10), (sub(150, 46, .3), 0, -1)), 1, -13) for g in range(2)], -9, prio=4)
v('souffle_feu', mixe((nappe_f(norme(spectral(bruit(2.2, -3, 58), bande(lambda t: 520 + 260 * np.exp(-2 * t) + 90 * np.sin(21 * t), 1.1)), 0), (0, 0), (.12, 1), (1.6, .8), (2.2, 0)), 0, 0), (crepite(2.2, 260, 58), 0, -10), (gronde(2.2, 58, 65) * env(int(2.2 * SR), [(0, 0), (.1, 1), (2.2, 0)]), 0, -2), (A('spell_fire_03', .7), 0, -5)), -10, max=2, prio=4, dist=100)
v('fleche', [mixe((souffle_, 0, 0), (A(f'Whistle {2 + g}', .8), .02, -12)) for g, souffle_ in enumerate((bouffee(.26, 1400, 5200, 60, .5, .02), bouffee(.24, 1600, 4600, 61, .5, .02)))], -17)
v('pluie_fleches', mixe(*[(A(f'Whistle {1 + k % 6}', .7 + .05 * (k % 5)), .06 * k, -14 + 6 * np.sin(k)) for k in range(14)], (bouffee(1.2, 2400, 700, 62, .8, .3), 0, -4)), -13, max=2)
v('ronces', mixe(*[(A(f'wood_cracking_0{1 + k % 4}', .8 + .1 * k), .07 * k, -2 * k) for k in range(5)], (coupe(M('VEGELeaf_MovementThroughBushes', 2, .8), .1, .9), 0, -3), (A('bfh1_rock_falling_03', .8), 0, -9)), -13)
v('crocs', [mixe((A('creature_monster_01', .8), 0, -1), (A(f'eat_0{(2, 4)[g]}', .9), .02, 0), (coupe(M('GOREBone_BonesBreaking', 1 + g, 1.3), 0, .3), .03, -7), (sub(120, 60, .15), .03, -4)) for g in range(2)], -14)
v('taille_temps', R(mixe((bouffee(.45, 500, 3200, 64, .5, .15), 0, 0), (inverse(cloche(1046, .4)), 0, -7), (cloche(1568, .8), .38, -8)), 1.2, -9))
v('pas_temps', R(mixe((inverse(bouffee(.35, 3000, 400, 65, .6, .01)), 0, -1), (A('tick_002', .7), .33, -4), (bouffee(.35, 600, 3200, 66, .6, .01), .35, -2)), 1, -9))
v('sablier', R(mixe(*[(A('tick_001', .8 - .03 * k), .16 * k, -4) for k in range(5)], (norme(spectral(bruit(1.1, 0, 67), bande(5200, .5)) * env(int(1.1 * SR), [(0, 0), (.2, 1), (1.1, 0)]), 0), 0, -9), (vitesse(note('cloches', 'C5', 1, st=False), .75), .02, -7)), 1.4, -9), -13)
v('stase', R(mixe((vitesse(cloche(1319, 1.2, g=68), .5), 0, -2), (nappe_f(osc(glisse(900, 110, .8, .4)), (0, 0), (.01, 1), (.8, 0), exp=1.6), 0, -7), (gronde(1.2, 68, 60) * env(int(1.2 * SR), [(0, 1), (1.2, 0)], 2), 0, -4)), 2.4, -5, 5000), -12)
v('image', R(mixe((etincelles(.5, 12, 1400, 3800, 69, .35), 0, -3), (bouffee(.5, 1500, 4200, 69, .5, .1), 0, -4)), 1.2, -7), -17)
v('aiguille', [mixe((coupe(filtre(M('WEAPSwrd_SwordScrape', 1, 2.1), 3000), 0, .3), 0, -5), (cloche(2637, .5, g=70 + g), 0, -6), (bouffee(.2, 2500, 6500, 70 + g, .4, .02), 0, 0)) for g in range(2)], -16)
v('minuit', R(mixe((vitesse(note('cloches', 'C4', 2.2, st=False, relache=1), .5), 0, 0), (note('cloches', 'C4', 2, st=False), 0, -6), (V(P1 + 'varMetal/Gong/gong_hit_f', .7), 0, -9), (sub(98, 48, .7), 0, -2)), 2.8, -8, 5000), -5, prio=5, max=1, dist=160, long=6)
v('estoc', [mixe((bouffee(.22, 1300, 5200, 72 + g, .4, .03), 0, 0), (coupe(M('WEAPSwrd_SwordScrape', 2, 1.7), 0, .25), 0, -12)) for g in range(2)], -16)
v('lame_vent', [mixe((bouffee(.5, 700, 3800, 74 + g, .5, .1), 0, 0), (A(f'Classic Swish {1 + g}', .8), 0, -5), (cloche(1760, .5), .1, -16)) for g in range(2)], -15)
v('fissure', [mixe((A(f'bfh1_rock_breaking_0{1 + g}', .7), 0, 0), (A('stones_03', .7), .1, -4), (gronde(1.1, 76 + g, 55) * env(int(1.1 * SR), [(0, 0), (.02, 1), (1.1, 0)], 1.6), 0, 0)) for g in range(2)], -11, dist=90)
v('souffle', [mixe((bouffee(.8, 260, 1500, 78 + g, 1, .12), 0, 0), (A(f'sfx100v2_air_0{2 + g}', .8), 0, -6)) for g in range(2)], -14)
v('luciole', [R(etincelles(.35, 5, 1800, 4200, 80 + g, .3), .9, -6) for g in range(3)], -22, prio=1)
v('soin', [R(mixe((note('harpe', a, .8, st=False), 0, -3), (note('harpe', b, .8, st=False), .07, -4), (note('harpe', c, .9, st=False), .14, -4), (bouffee(.7, 900, 3200, 82, .6, .25), 0, -9), (cloche(1175, .9), .16, -14)), 1.4, -8, 8000) for a, b, c in (('D5', 'A5', 'D6'), ('G4', 'D5', 'B5'))], -15)
v('cri', mixe((bouffee(.8, 300, 1300, 84, .9, .04), 0, 0), (V(P1 + 'drums/bass/bdrum_muted_ff_1'), 0, -2), (A('sfx100v2_air_02', .7), 0, -8)), -13)
v('bouclier', R(mixe((cloche(330, 1.1, g=85), 0, -3), (cloche(495, 1, g=86), .02, -6), (bouffee(.6, 400, 1800, 85, .8, .1), 0, -2)), 1.2, -9), -15)
v('fracas', [mixe((A(f'slam_0{3 + g}', .8), 0, 0), (A(f'bfh1_rock_breaking_0{1 + g}', .85), 0, -3), (sub(130, 34, .5), 0, 0), (V(P1 + f'drums/bass/bdrum_ff_1'), 0, -3)) for g in range(2)], -10, dist=90)
v('onde', [mixe((bouffee(.7, 900, 180, 88 + g, 1.1, .01), 0, 0), (sub(140, 32, .6), 0, 0), (A('impactPlate_heavy_001', .6), 0, -8)) for g in range(2)], -11, dist=80)
v('marque', R(mixe((A('impactMetal_light_002', 1.3), 0, -5), (inverse(cloche(740, .3)), 0, -8), (cloche(988, .7), .28, -5)), .9, -9), -17)
v('invocation', R(mixe((bouffee(1, 200, 2400, 90, .8, .4), 0, 0), (choeur((147, 220, 277), 1.3, 'o', 90, .4, .6).mean(1), 0, -4), (sub(60, 130, .9, 1.2), 0, -3), (IMP['arcane'](0), .85, -6)), 1.6, -8), -12)
# effets de monstres
v('poison', [mixe((A(f'spit_0{1 + g}', .8), 0, 0), (A(f'bubble_0{1 + g}', .8), .1, -5), (filtre(bouffee(.6, 4500, 2500, 91 + g, .6, .05, 0), 1500), .05, -11)) for g in range(2)], -15)
v('acide', [mixe((A(f'spit_0{2 + g}', .7), 0, 0), (filtre(bouffee(1, 6000, 3000, 93 + g, .8, .02, 0, 1.3), 1500), .05, -5), (A('bubble_03', .8), .2, -8)) for g in range(2)], -15)
v('toile', [mixe((A(f'slime_1{2 + g}', .8), 0, 0), (bouffee(.3, 2200, 700, 95 + g, .6, .01), 0, -3), (A('cloth3', .8), 0, -6)) for g in range(2)], -16)
v('spores', [mixe((bouffee(.7, 1500, 500, 97 + g, .9, .015), 0, 0), (A(f'plop_0{1 + g}', .7), 0, -3), (crepite(.6, 60, 97 + g, 3500, 5), .03, -14)) for g in range(2)], -16)
v('eau', [mixe((A(f'splash_0{4 + g}', .85), 0, 0), (bouffee(.5, 500, 1800, 99 + g, .7), 0, -6)) for g in range(2)], -14)
v('vague', mixe((bouffee(1.6, 260, 1900, 101, 1.1, .7, -3, 1.3), 0, 0), (A('splash_05', .6), .75, -4), (A('splash_11', .6), .9, -7), (gronde(1.6, 101, 70) * env(int(1.6 * SR), [(0, 0), (.8, 1), (1.6, 0)]), 0, -4)), -10, dist=100)
v('bulle', [mixe((A(f'bubble_0{1 + g}', .8), 0, 0), (A(f'plop_0{1 + g % 2}', 1.1), .06, -3)) for g in range(3)], -17)
v('dynamite', mixe((filtre(bouffee(1, 7000, 4500, 102, .6, .02, 0, .8), 2500), 0, -3), (crepite(1, 260, 102, 5000), 0, -6)), -17)
v('sable', [mixe((bouffee(.7, 2600, 900, 104 + g, .9, .03, -1), 0, 0), (A('footstep_snow_002', .6), 0, -5)) for g in range(2)], -14)
v('resine', [mixe((A(f'slime_0{6 + g}', .55), 0, 0), (A(f'mud_0{4 + g}', .8), .02, -3)) for g in range(2)], -15)
v('racines', [mixe((A(f'wood_cracking_0{3 + g}', .7), 0, 0), (A('bfh1_rock_falling_01', .8), .03, -5), (sub(100, 45, .4), 0, -2), (coupe(M('VEGELeaf_MovementThroughBushes', 1 + g, .8), .1, .7), .05, -7)) for g in range(2)], -12)
v('bandelettes', [mixe((A(f'cloth{1 + g}', .75), 0, 0), (bouffee(.4, 700, 2400, 106 + g, .6, .12), 0, -2)) for g in range(2)], -17)
v('couteau', [bouffee(.2, 1500, 4800, 108 + g, .45, .03) for g in range(3)], -19)
v('rocher', [mixe((bouffee(.6, 180, 700, 110 + g, .8, .15), 0, 0), (A(f'item_stone_0{1 + g}', .5), 0, -4), (gronde(.6, 110 + g, 70) * env(int(.6 * SR), [(0, 0), (.1, 1), (.6, 0)]), 0, -4)) for g in range(2)], -13)
v('langue', [mixe((A(f'creature_slime_0{1 + g}', 1.1), 0, 0), (bouffee(.3, 500, 2200, 112 + g, .6, .08), 0, -3)) for g in range(2)], -16)
v('pieces', [mixe((A(f'item_coins_0{1 + g}'), 0, 0), (A(f'chipsHandle{1 + g}', 1.2), .04, -7)) for g in range(3)], -16)
v('fumee', [mixe((bouffee(.6, 1300, 280, 114 + g, 1, .008), 0, 0), (sub(150, 70, .15), 0, -5)) for g in range(2)], -16)
v('obsidienne', [mixe((A(f'bfh1_glass_breaking_0{5 + g}', .6), 0, 0), (A('bfh1_rock_breaking_02', .9), 0, -4), (cloche(620, .6, g=g), 0, -12)) for g in range(2)], -13)
v('follet', [R(mixe((osc(700 + 260 * np.sin(2 * np.pi * (3 + g) * t_(.5))) * env(int(.5 * SR), [(0, 0), (.1, 1), (.5, 0)], 1.5), 0, -4), (etincelles(.4, 5, 1500, 3500, 116 + g), 0, -6)), 1.2, -6) for g in range(2)], -19)
v('griffe', [mixe((bouffee(.22, 900, 3800, 118 + g, .5, .04), 0, 0), (coupe(M('METLFric_ScratchCreepy', 1 + g, 1.6), .1, .3), 0, -10), (A(f'chop', 1.2), .03, -4)) for g in range(2)], -16)

# ───────────── Statuts et télégraphes : brefs, lisibles, jamais envahissants
son('statut_brulure', mixe((A('spell_fire_07', 1.2), 0, 0), (crepite(.4, 260, 120, dec=6), 0, -8)), -21, prio=1, max=2, gap=.15, dist=30)
son('statut_gel', R(mixe((eclats(1, 1.8, .4), 0, 0), (cloche(2093, .5), 0, -8), (A('impactGlass_medium_001', 1.1), 0, -5)), .7, -11), -19, prio=1, max=2, gap=.15, dist=30)
son('statut_etourdi', R(mixe(*[(cloche(f, .5, g=k), .07 * k, -4) for k, f in enumerate((1175, 1397, 1175, 1568))]), .8, -9), -20, prio=1, max=2, gap=.15, dist=30)
son('statut_poison', mixe((A('bubble_01', .9), 0, 0), (A('bubble_02', .7), .1, -3)), -22, prio=1, max=2, gap=.15, dist=30)
son('statut_saignement', coupe(M('GORESqsh_BloodSquishSlimy', 1, 1.2), .1, .4), -23, prio=1, max=2, gap=.15, dist=25)
son('statut_silence', R(mixe((inverse(bouffee(.3, 300, 2400, 121, .5, .01)), 0, 0), (sub(180, 90, .2), .27, -3)), .5, -12), -20, prio=1, max=2, gap=.15, dist=30)
def tele(f, dur, g, grain): return mixe((nappe_f(osc(f[0] * (f[1] / f[0]) ** np.linspace(0, 1, int(dur * SR))), (0, 0), (dur * .75, 1), (dur, 0), exp=1.6), 0, -6), (nappe_f(norme(spectral(bruit(dur, -1, g), bande(lambda t: grain * (1 + t / dur), .5)), 0), (0, 0), (dur * .8, 1), (dur, 0), exp=1.7), 0, -3))
son('tele_esquive', [mixe((tele((196, 294), .5, 122 + g, 900), 0, 0), (sub(90, 60, .2), 0, -4)) for g in range(2)], -18, prio=3, h=.03, max=2, gap=.18, dist=45)
son('tele_parade', R(mixe((cloche(1760, .55, ((1, 1, 1), (1.5, .6, .8), (2.99, .3, .4))), 0, 0), (cloche(2637, .45, ((1, 1, 1), (2.01, .3, .4))), .06, -3), (A('impactMetal_light_001', 1.6), 0, -9)), .7, -12), -11, prio=5, h=0, max=2, gap=.18, dist=60)
son('tele_refuge', R(mixe((choeur((440, 554, 659), .9, 'a', 124, .2, .5).mean(1), 0, 0), (cloche(880, .9), 0, -7)), 1.2, -9), -15, prio=4, h=0, max=1, gap=.3, dist=70)
son('tele_allie', R(mixe((cloche(784, .7), 0, -3), (cloche(1175, .7), .08, -5)), 1, -9), -20, prio=2, h=0, max=1, gap=.3, dist=40)

# ───────────── Tonnerre et foudre
def tonnerre(g, pres):
    r = rng(g); d = 5.5 if pres else 7; n = int(d * SR); m = int(d * 9); e = np.interp(np.arange(n), np.linspace(0, n, m), r.uniform(.15, 1, m) ** 1.6 * np.exp(-np.linspace(0, 1, m) * (3.2 if pres else 2.4)))
    rl = norme(spectral(bruit(d, -5, g, True), bande(lambda t: (150 if pres else 85) * np.exp(-t / 5), 1.1)), 0) * e[:, None]; rl = nappe_f(rl, (0, 0 if not pres else 1), (.35 if not pres else .01, 1), (d - 1, .5), (d, 0))
    if not pres: return R(rl, 2.5, -6, 900)
    c = mixe((claque(g, .5), 0, 0, -.3), (claque(g + 1, .4), .045, -3, .4), (electrique(.35, g, 6, 2500), 0, -6, .1), (sub(110, 24, 1.2, 1.3), .01, 0)); return R(mixe((c, 0, 0), (rl, .03, -3), (ste(A('sfx100v2_thunder_01', .8)), .05, -6)), 2.8, -10, 3000)
son('foudre_proche', [tonnerre(g, True) for g in (200, 210)], -4, prio=5, h=.05, max=2, gap=.2, st=True, dist=220, long=6)
son('tonnerre_loin', [tonnerre(g, False) for g in (220, 230, 240)], -13, prio=2, h=.1, max=2, gap=1, st=True, long=7.5, bus='ambiance')
