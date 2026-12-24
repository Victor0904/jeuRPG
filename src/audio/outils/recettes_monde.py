# Butin, progression, interface, portes et coffres. Tout ce qui est musical est en ré et partage le motif d'Ambrelune : ré, la, si, mi.
from banc import *

def joue(inst, notes, st=True, **k):
    """notes : (départ s, nom, durée s, gain dB[, panoramique])"""
    return [(note(inst, n, d, st=st, **k), t, g, *p) for t, n, d, g, *p in notes]
def gliss(notes, debut, dur, g=-6): return [(note('harpe', n, .9), debut + dur * i / len(notes), g + 4 * i / len(notes) - 4, -.6 + 1.2 * i / len(notes)) for i, n in enumerate(notes)]
RE = lambda a, b: [n for n in range(a, b) if (n - 62) % 12 in (0, 2, 4, 7, 9)]                          # ré majeur pentatonique
def tutti(t, basse, acc, haut, d, g=0):
    """accord plein : contrebasses et tuba, cors et trombones, violons et trompettes"""
    return [*joue('contrebasse', [(t, basse, d, g - 6)]), *joue('tuba', [(t, basse, d, g - 8)]), *joue('trombone', [(t, n, d, g - 9, (-.4, .4)[i % 2]) for i, n in enumerate(acc[:2])]),
            *joue('cor', [(t, n, d, g - 6, (-.5, .1, .5)[i % 3]) for i, n in enumerate(acc)]), *joue('violons', [(t, n, d, g - 7, (-.6, .3)[i % 2]) for i, n in enumerate(haut)])]
def timb(t, g=0, r=1): return (V('Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum', r * 73.42 / 90.4, st=True), t, g)     # accordée sur ré2
def cymb(t, g=-8, k='ff_rr1'): return (V(f'Percussion/cymbal-crash1_{k}', st=True), t, g)
def montee(dur, g=-8, t=0): x = V(P1 + 'varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc', st=True); x = x[:int(np.argmax(suit(x, 80)))]; x = x[-int(dur * SR):]; return (fondus(x, dur * .5, .03), t + dur - len(x) / SR, g)
def voix(notes, d, v='a', g=0, a=.1, r=.9): return choeur([440 * 2 ** ((midi(n) - 69) / 12) for n in notes], d, v, g, a, r)
def scint(t, d, n, g=-14, s=1): return (reverbe(etincelles(d, n, 2300, 7000, s, .4), 1.6, -4, 9000, mono=False), t, g)

# ───────────── Butin : chaque rareté se reconnaît les yeux fermés
j = dict(st=True, h=0, max=2)
son('butin_commun', [mixe((A('dropLeather', .9), 0, 0), (A(f'item_misc_0{k}'), .01, -5)) for k in (1, 3)], -21, prio=1, h=.06, max=3, gap=.06, dist=30)
son('butin_inhabituel', mixe((ste(A('dropLeather', .95)), 0, -4), *joue('harpe', [(.02, 'A5', .5, -3), (.1, 'D6', .7, -3)])), -17, prio=2, gap=.08, dist=35, **j)
son('butin_rare', reverbe(mixe((ste(A('item_misc_06', .9)), 0, -8), *joue('harpe', [(0, 'D5', .6, -4, -.4), (.08, 'A5', .6, -4, 0), (.16, 'B5', .7, -4, .3), (.24, 'E6', 1, -3, .5)]), *joue('glock', [(.24, 'E6', .9, -10)]), scint(.2, .5, 7, -16)), 1.4, -9), -13, prio=3, gap=.1, dist=45, **j)
son('butin_epique', reverbe(mixe(*gliss(RE(62, 87), 0, .42, -5), *joue('cor', [(0, 'C4', .42, -7), (0, 'G4', .42, -7), (.42, 'D4', 1.3, -4), (.42, 'A4', 1.3, -4), (.42, 'F#4', 1.3, -6)]), *joue('violons', [(.42, 'D5', 1.3, -7), (.42, 'A5', 1.3, -8)]),
    *joue('glock', [(.42, 'A6', 1, -10), (.55, 'D7', 1, -12)]), timb(.42, -6), (ste(sub(110, 40, .5)), .42, -5), scint(.42, 1, 14, -13, 2)), 1.8, -9), -8, prio=5, gap=.2, long=3.2, **{**j, 'max': 1})
# la légendaire : l'air se fige, puis si bémol, do, ré majeur, la cadence des héros, avec chœur, cloches et poussière d'or
son('butin_legendaire', reverbe(mixe((note('cloches', 'C4', 2.2), 0, -5), (ste(sub(90, 30, 1.1, 1.3)), 0, 0), (V(P1 + 'varMetal/Gong/gong_hit_mf', st=True), 0, -14), montee(1.0, -9, .1), *gliss(RE(50, 93), .12, .88, -6),
    *tutti(.02, 'Bb1', ('Bb3', 'D4', 'F4'), ('F4', 'Bb4'), .46, -5), *tutti(.5, 'C2', ('C4', 'E4', 'G4'), ('G4', 'C5'), .48, -3), *tutti(1.0, 'D2', ('D4', 'F#4', 'A4'), ('A4', 'D5', 'F#5'), 2.0, 0),
    *joue('trompette', [(1.0, 'A4', 2.0, -9, .4), (1.0, 'D5', 2.0, -9, .5)]), (voix(('D4', 'A4', 'D5', 'F#5'), 2.8, 'a', 3, .06, 1.6), 1.0, -5), timb(1.0, -1), cymb(1.0, -9), (ste(sub(120, 32, .9)), 1.0, 0),
    *joue('glock', [(1.04, 'D6', 1, -10), (1.18, 'A6', 1, -10), (1.32, 'B6', 1, -10), (1.46, 'E7', 1.6, -9)]), (note('cloches', 'G4', 2, st=True), 1.0, -30), scint(1.0, 2.2, 40, -10, 4)), 2.6, -8, 9000), -3, prio=5, gap=.4, long=5.6, **{**j, 'max': 1})
son('butin_relique', reverbe(mixe((note('cloches', 'C4', 2.5), 0, -4), (vitesse(note('cloches', 'C4', 1.4), .5), 0, -5), (ste(sub(80, 27, 1.4, 1.2)), 0, 0), (V(P1 + 'varMetal/Gong/gong_hit_f', st=True), 0, -11), montee(1.7, -7, .1), *gliss(RE(38, 93), .5, 1.2, -7),
    (voix(('G3', 'Bb3', 'D4'), 1.0, 'o', 5, .1, .4), 0, -5), *tutti(.02, 'G1', ('G3', 'Bb3', 'D4'), ('D4', 'G4'), .8, -6), *tutti(.86, 'A1', ('A3', 'C#4', 'E4'), ('E4', 'A4'), .8, -4), *tutti(1.7, 'D2', ('D4', 'F#4', 'A4'), ('A4', 'D5', 'A5'), 2.6, 1),
    *joue('trompette', [(1.7, 'A4', 2.6, -8, .4), (1.7, 'D5', .5, -8, .5), (2.2, 'E5', .35, -8, .5), (2.5, 'F#5', 1.8, -7, .5)]), (voix(('D4', 'A4', 'D5', 'F#5', 'A5'), 3.6, 'a', 6, .06, 2), 1.7, -4), timb(.86, -7), timb(1.55, -6), timb(1.7, 0), cymb(1.7, -7), (ste(sub(120, 30, 1.2)), 1.7, 0),
    *joue('glock', [(1.75 + .11 * i, n, 1.2, -10) for i, n in enumerate(('D6', 'A6', 'B6', 'E7', 'D7', 'A7'))]), scint(1.7, 3, 60, -9, 7)), 3.2, -7, 9000), -2, prio=5, gap=.4, long=7, **{**j, 'max': 1})
son('ramasse', [mixe((A(k), 0, 0), (A('cloth4', 1.2), .01, -5)) for k in ('handleSmallLeather', 'dropLeather', 'item_misc_02')], -20, prio=2, h=.06, max=3, gap=.05, bus='interface')
son('ramasse_rare', mixe((ste(A('item_misc_04')), 0, -4), *joue('glock', [(.01, 'A5', .5, -5), (.07, 'E6', .7, -5)])), -16, prio=3, gap=.08, bus='interface', **j)
son('ramasse_legendaire', reverbe(mixe((ste(A('impactBell_heavy_000', .8)), 0, -6), *joue('harpe', [(.05 * i, n, .9, -4) for i, n in enumerate(('D5', 'A5', 'B5', 'E6', 'A6'))]), *joue('glock', [(.25, 'D7', 1, -9)]), (voix(('D4', 'A4', 'D5'), 1.4, 'a', 8, .1, 1), .05, -9), scint(.1, .8, 14, -13, 9)), 1.8, -9), -9, prio=5, gap=.2, bus='interface', **j)
son('or', [mixe((A(f'item_coins_0{1 + g}', 1.05), 0, 0), (A(f'chipsCollide{1 + g}', 1.25), .02, -8)) for g in range(3)] + [rogne(A('handleCoins2'), -20)], -20, prio=2, h=.06, max=3, gap=.05, bus='interface')
son('or_beaucoup', mixe((A('handleCoins'), 0, 0), (A('item_coins_04'), .06, -1), (A('chipsStack3', 1.2), .15, -7)), -16, prio=3, max=1, bus='interface')

# ───────────── Progression
J = dict(st=True, h=0, max=1, bus='interface', prio=5, gap=.3, long=8)
son('niveau', reverbe(mixe(*gliss(RE(50, 90), 0, .55, -6), montee(.55, -10), *joue('cor', [(0, 'D4', .28, -6), (.28, 'A4', .28, -5), (.56, 'B4', .3, -4), (.56, 'D4', 2.4, -7), (.56, 'F#4', 2.4, -7), (.86, 'A4', 2.1, -4)]), *joue('trompette', [(.56, 'D5', .3, -9), (.86, 'E5', .3, -8), (1.16, 'F#5', 1.8, -7)]),
    *joue('violons', [(.56, 'D5', 2.4, -8, -.5), (.56, 'A5', 2.4, -9, .5)]), *joue('contrebasse', [(.56, 'D2', 2.4, -6)]), timb(.56, -2), cymb(.56, -9), (voix(('D4', 'A4', 'D5', 'F#5'), 2.6, 'a', 10, .08, 1.4), .56, -8), *joue('glock', [(.6 + .12 * i, n, 1, -11) for i, n in enumerate(('D6', 'A6', 'B6', 'E7'))]), (ste(sub(120, 36, .7)), .56, -3), scint(.6, 1.6, 26, -12, 11)), 2.2, -8, 8000), -6, **J)
son('sort_debloque', reverbe(mixe((ste(bouffee(.6, 500, 3600, 12, .6, .35)), 0, -6), *joue('harpe', [(.1 * i, n, 1, -4) for i, n in enumerate(('D4', 'A4', 'B4', 'E5', 'A5'))]), *joue('flute', [(.5, 'E5', 1.2, -7)]), *joue('glock', [(.5, 'B6', 1.2, -8)]), (voix(('D4', 'A4', 'E5'), 1.8, 'ou', 13, .3, 1), .3, -7), scint(.4, 1, 16, -12, 14)), 2, -7), -10, **J)
son('decouverte', reverbe(mixe(*joue('flute', [(0, 'D5', .5, -5), (.5, 'A5', .5, -4), (1, 'B5', .6, -4), (1.6, 'E5', 1.9, -5)]), *joue('altos', [(0, 'D4', 1.6, -9, -.4), (0, 'A4', 1.6, -10, .3), (1.6, 'E4', 1.9, -9, -.4), (1.6, 'A4', 1.9, -9, .3)], attaque=.35), *joue('violoncelles', [(0, 'D3', 1.6, -8), (1.6, 'A2', 1.9, -8)], attaque=.3), *joue('harpe', [(0, 'D4', 1, -8), (.25, 'A4', 1, -9), (.5, 'D5', 1, -9), (1.6, 'A3', 1.5, -7), (1.85, 'E4', 1.5, -8), (2.1, 'B4', 1.5, -8)])), 2.4, -7), -12, **J)
son('zone_entre', reverbe(mixe(montee(1.4, -12), *joue('violoncelles', [(0, 'D2', 1.4, -6), (1.4, 'D3', 2.4, -5)], attaque=.6), *joue('altos', [(.2, 'A3', 3.6, -8, .4)], attaque=.8), *joue('cor', [(1.4, 'A3', .7, -5), (2.1, 'D4', 1.7, -4)]), timb(1.4, -9), *joue('harpe', [(1.4, 'D3', 1.5, -8), (1.55, 'A3', 1.5, -9), (1.7, 'D4', 1.5, -9)])), 2.8, -7), -13, **J)
son('quete_acceptee', reverbe(mixe((ste(A('bookFlip1')), 0, -9), *joue('harpe', [(.05, 'D4', 1, -4), (.2, 'A4', 1, -4), (.35, 'E5', 1.2, -4)]), *joue('altos', [(.05, 'D4', 1.4, -11), (.05, 'A4', 1.4, -12)], attaque=.3), *joue('cor', [(.35, 'A3', 1.1, -11)])), 1.7, -9), -12, **J)
son('quete_progres', reverbe(mixe(*joue('glock', [(0, 'A5', .5, -5), (.11, 'D6', .7, -4)]), *joue('harpe', [(0, 'A4', .6, -6), (.11, 'D5', .8, -6)])), 1.1, -11), -17, **{**J, 'prio': 3})
son('quete_prete', reverbe(mixe(*joue('cor', [(0, 'A4', .25, -5), (.25, 'D5', 1.1, -4)]), *joue('harpe', [(0, 'A4', .8, -6), (.12, 'B4', .8, -6), (.25, 'D5', 1.2, -5)]), *joue('glock', [(.25, 'D6', 1, -8), (.4, 'A6', 1, -9)])), 1.6, -9), -13, **J)
son('quete_rendue', reverbe(mixe(*joue('cor', [(0, 'D4', .32, -5), (.32, 'A4', .32, -5), (.64, 'B4', .34, -4), (.98, 'A4', 1.7, -4), (.98, 'F#4', 1.7, -7)]), *joue('violons', [(0, 'G4', .62, -9, -.4), (0, 'B4', .62, -9, .4), (.64, 'A4', .34, -9, -.4), (.64, 'C#5', .34, -9, .4), (.98, 'D5', 1.7, -7, -.4), (.98, 'F#5', 1.7, -8, .4)]), *joue('contrebasse', [(0, 'G2', .6, -7), (.64, 'A2', .32, -7), (.98, 'D2', 1.7, -5)]),
    timb(.98, -5), cymb(.98, -15, 'mf_rr1'), *joue('glock', [(.98, 'D6', 1, -9), (1.1, 'A6', 1, -10), (1.22, 'D7', 1.2, -10)]), *gliss(RE(62, 87), .98, .5, -9)), 2, -8), -8, **J)
son('haut_fait', reverbe(mixe(*joue('trompette', [(0, 'D5', .14, -7), (.16, 'D5', .14, -7), (.32, 'A5', 1, -5)]), *joue('cor', [(0, 'D4', .14, -6), (.16, 'D4', .14, -6), (.32, 'F#4', 1.1, -5), (.32, 'A4', 1.1, -6)]), timb(.32, -5), *joue('glock', [(.36, 'A6', 1, -9)])), 1.7, -9), -11, **{**J, 'long': 2.8})
D = {**J, 'bus': 'effets'}
son('boss_debut', reverbe(mixe((V(P1 + 'varMetal/Gong/gong_hit_ff', st=True), 0, -6), timb(0, -1), timb(.5, -5), timb(.75, -4), timb(1, 0), *joue('tuba', [(0, 'D2', .95, -5), (1, 'Eb2', 2, -4)], fort=1), *joue('trombone', [(0, 'D3', .95, -5, -.4), (0, 'A3', .95, -7, .4), (1, 'Eb3', 2, -4, -.4), (1, 'A3', 2, -5, .4)]), *joue('cor', [(1, 'Eb4', 2, -5)]),
    *joue('tremolo', [(0, 'D4', 3, -9, -.5), (0, 'Eb4', 3, -10, .5)]), (voix(('D3', 'Ab3', 'D4'), 3, 'o', 15, .3, 1.2), .3, -6), (ste(sub(90, 28, 1.2)), 1, 0), cymb(1, -9)), 2.6, -9, 4500), -6, **{**D, 'long': 5.5})
son('boss_fin', reverbe(mixe(montee(.5, -9), *tutti(0, 'Bb1', ('Bb3', 'D4', 'F4'), ('F4', 'Bb4'), .48, -4), *tutti(.5, 'C2', ('C4', 'E4', 'G4'), ('G4', 'C5'), .48, -3), *tutti(1, 'D2', ('D4', 'F#4', 'A4'), ('A4', 'D5', 'F#5'), 3.2, 0), *joue('trompette', [(1, 'D5', .4, -6), (1.4, 'A5', .4, -5), (1.8, 'B5', .5, -5), (2.3, 'A5', 1.9, -5)]), timb(0, -6), timb(.5, -5), timb(1, 0), timb(2.3, -4), cymb(1, -7),
    (voix(('D4', 'A4', 'D5', 'F#5'), 4, 'a', 16, .08, 2), 1, -6), *joue('cloches', [(1, 'G4', .1, -40)]), scint(1, 2.5, 30, -13, 17)), 2.6, -8, 8000), -4, **D)
son('mort_heros', reverbe(mixe((note('cloches', 'C4', 3), 0, -6), (ste(sub(80, 30, 1.6, 1.2)), 0, -1), *joue('violoncelles', [(0, 'D3', .9, -5), (.9, 'C3', .9, -5), (1.8, 'Bb2', 2.6, -5)], attaque=.12), *joue('contrebasse', [(0, 'D2', 1.8, -7), (1.8, 'G1', 2.6, -6)], attaque=.2), *joue('altos', [(0, 'A3', 1.8, -9), (1.8, 'G3', 2.6, -9)], attaque=.2), (voix(('D3', 'F3', 'A3'), 3.5, 'ou', 18, .6, 2), .4, -7)), 3, -7, 3500), -8, **J)
son('reapparait', reverbe(mixe((ste(bouffee(1.1, 300, 3200, 19, .7, .8)), 0, -8), (voix(('D4', 'A4', 'D5', 'E5'), 2.4, 'a', 20, .7, 1.2), 0, -4), *joue('harpe', [(.5 + .11 * i, n, 1.2, -6) for i, n in enumerate(('D4', 'A4', 'B4', 'E5', 'A5', 'D6'))])), 2.4, -7), -12, **J)
son('elite', reverbe(mixe(timb(0, -2), timb(.18, -4), *joue('trombone', [(.18, 'D3', .7, -5), (.18, 'Ab3', .7, -7)]), *joue('spic', [(0, 'D2', .3, -4), (.18, 'D2', .4, -3)])), 1.6, -11), -13, **{**D, 'prio': 4, 'long': 2.6})
son('rare_apparait', reverbe(mixe(*joue('harpe', [(0, 'D5', 1, -5), (.12, 'Ab5', 1, -5), (.24, 'D6', 1.2, -5)]), *joue('tremolo', [(0, 'D5', 1.3, -11)], attaque=.3), (note('cloches', 'G4', 1.4), .24, -40), (ste(cloche(587, 1.8)), .24, -6)), 2.2, -7), -13, **{**D, 'prio': 4})
son('ultra_apparait', reverbe(mixe(timb(0, 0), (V(P1 + 'varMetal/Gong/gong_hit_mf', st=True), 0, -8), *joue('tuba', [(0, 'D2', 1.8, -4)]), *joue('trombone', [(0, 'D3', 1.8, -5), (0, 'Eb3', 1.8, -7), (.4, 'A3', 1.4, -5)]), (voix(('D3', 'A3', 'Eb4'), 2.4, 'o', 21, .2, 1), 0, -5), (ste(sub(90, 30, .9)), 0, 0)), 2.4, -8, 4000), -8, **{**D, 'long': 5})
son('annonce_info', reverbe(mixe(*joue('glock', [(0, 'D6', .7, -5)]), *joue('harpe', [(0, 'D5', .9, -5)])), 1.2, -10), -19, **{**J, 'prio': 2})
son('annonce_danger', reverbe(mixe(timb(0, 0), timb(.22, -2), *joue('cor', [(.22, 'D4', .7, -6), (.22, 'Eb4', .7, -8)]), *joue('contrebasse', [(0, 'D2', .9, -6)])), 1.4, -11), -11, **{**J, 'prio': 4, 'long': 2.4})
son('annonce_succes', reverbe(mixe(*joue('cor', [(0, 'A4', .16, -5), (.16, 'D5', .9, -4), (.16, 'F#4', .9, -7)]), *joue('glock', [(.16, 'D6', .9, -8)])), 1.4, -10), -13, **{**J, 'prio': 4})

# ───────────── Interface : cuir, papier, bois et laiton, jamais de bip
I = dict(bus='interface', prio=3, h=.03, max=2, gap=.03)
def i(nom, x, vol, **k): son('ui_' + nom, [rogne(y, -24, avant=.008, queue=.12) for y in (x if isinstance(x, list) else [x])], vol, **{**I, **k})        # réponse immédiate sous le doigt
i('ouvre', mixe((A('bookOpen', .9), 0, -2), (coupe(M('OBJBag_KnapsackLeatherOpen'), 0, .4), 0, -5), (A('open_002', .8), .02, -12)), -18)
i('ferme', mixe((A('bookClose', .95), 0, 0), (A('handleSmallLeather2'), 0, -6)), -19)
i('onglet', [A(k, 1.1) for k in ('bookFlip2', 'bookFlip3', 'cardSlide1')], -17)
i('survol', [filtre(A(k, 1.05), 500, 7000) for k in ('tick_002', 'tick_004')], -26, prio=0, gap=.04, h=.06)
i('clic', [mixe((A(f'impactWood_light_00{g}', 1.7), 0, 0), (A('click_002', .9), 0, -7)) for g in range(2)], -15)
i('refus', mixe((A('impactSoft_medium_001', .9), 0, 0), (A('impactWood_medium_002', .7), .07, -3)), -18, gap=.15)
i('saisit', [A('cardSlide4', .9), A('cloth4', 1.2)], -23)
i('pose', [mixe((A('cardPlace2', .8), 0, 0), (A('dropLeather', 1.1), 0, -4)), mixe((A('cardPlace3', .8), 0, 0), (A('impactSoft_medium_002', 1.1), 0, -4))], -21)
i('equipe', [mixe((A('metalLatch', .95), 0, 0), (A('clothBelt', 1.1), .02, -4), (A(f'impactPlate_light_00{g}', .8), .05, -8)) for g in range(2)], -17)
i('retire', mixe((A('beltHandle1', .9), 0, 0), (A('metalClick', 1.1), .08, -6)), -19)
i('verrou', mixe((A('lock_01', 1.1), 0, 0), (A('switch_002', .9), .03, -8)), -20)
i('tri', mixe((A('cardFan1', 1.05), 0, 0), (A('cardShove2'), .25, -3)), -20)
i('jette', mixe((A('cloth1', .9), 0, -3), (A('impactSoft_heavy_000', 1.1), .14, 0)), -19)
i('potion', mixe((A('plop_01', 1.2), 0, -2), *[(A(f'bubble_0{1 + k % 3}', 1.25 - .08 * k), .12 + .12 * k, -2) for k in range(3)], (cloche(1175, .7), .4, -14), (cloche(1760, .6), .47, -16)), -16)
i('talent', reverbe(mixe((ste(A('item_stone_02', .9)), 0, -6), *joue('harpe', [(.02, 'A4', .7, -4), (.1, 'E5', .9, -4)])), 1.2, -10), -16, st=True)
i('talent_cle', reverbe(mixe((ste(A('item_stone_01', .7)), 0, -4), *joue('harpe', [(.02 + .08 * k, n, 1.1, -4) for k, n in enumerate(('D4', 'A4', 'B4', 'E5'))]), *joue('cor', [(.3, 'A3', 1.1, -8), (.3, 'E4', 1.1, -8)]), *joue('glock', [(.34, 'B6', 1.1, -10)]), (ste(sub(100, 45, .4)), 0, -5)), 1.8, -8), -11, st=True)
i('talents_reset', reverbe(mixe(*joue('harpe', [(.06 * k, n, .7, -5) for k, n in enumerate(('E5', 'B4', 'A4', 'E4', 'D4', 'A3'))]), (ste(bouffee(.6, 2600, 400, 25, .7)), 0, -7)), 1.2, -9), -16, st=True)
i('page', [A('bookFlip1'), A('bookFlip2', .95), coupe(M('PAPRHndl_BookPageTurns'), 0, .8)], -16)
i('sort_place', reverbe(mixe((A('item_stone_04', .9), 0, 0), (cloche(880, .5), .02, -9)), .8, -12), -18)
i('marteau', [mixe((V('Percussion/Anvil_Hit1_v2_Sum', 1 + .04 * g), 0, 0), (A('impactMetal_heavy_003', .9), 0, -6), (etincelles(.2, 6, 3000, 7000, 26 + g, .12), 0, -14)) for g in range(3)], -14, max=3)
i('forge_reussie', reverbe(mixe((V('Percussion/Anvil_Hit1_v3_Sum', st=True), 0, -3), *joue('cor', [(.12, 'D4', 1.2, -6), (.12, 'A4', 1.2, -6)]), *joue('harpe', [(.12 + .07 * k, n, 1, -6) for k, n in enumerate(('D5', 'A5', 'B5', 'E6'))]), scint(.1, .8, 14, -11, 27)), 1.7, -9), -9, st=True, prio=5)
i('transmo', reverbe(mixe((ste(bouffee(.7, 900, 4200, 28, .5, .3)), 0, -3), (ste(A('cloth2', .8)), 0, -7), *joue('glock', [(.35, 'E6', .8, -7), (.42, 'B6', .9, -8)])), 1.3, -8), -15, st=True)
i('monture', mixe((A('beltHandle2', .9), 0, 0), (coupe(M('ANMLHors_HorseNeigh', 1, 1.05), 0, .9), .05, -8)), -17)
i('voyage', reverbe(mixe((ste(bouffee(1.4, 260, 2800, 29, .7, .9)), 0, 0), *joue('harpe', [(.2 + .12 * k, n, 1.1, -7) for k, n in enumerate(('D4', 'A4', 'D5', 'E5', 'A5'))]), (voix(('D4', 'A4', 'E5'), 1.8, 'ou', 30, .6, .9), .1, -7)), 2, -7), -12, st=True, max=1)
i('entree', reverbe(mixe(timb(0, -2), *joue('cor', [(0, 'D4', 1.3, -6), (0, 'A4', 1.3, -6)]), *joue('harpe', [(.09 * k, n, 1.2, -6) for k, n in enumerate(('D4', 'A4', 'B4', 'E5', 'A5'))]), cymb(0, -17, 'mp_rr1')), 2, -8), -11, st=True, max=1)
i('dialogue', [A('cardSlide5', .8), A('cloth3', 1.2)], -23)

# ───────────── Portes, coffres, objets
W = dict(prio=3, h=.03, max=2, gap=.1, dist=50)
son('porte_ouvre', mixe((A('door_open_01', .8), 0, 0), (coupe(M('WOODFric_CreaksCreepy', 1), 0, 1.3), .15, -4), (A('metalLatch', .7), 0, -4)), -13, **W)
son('porte_ferme', mixe((A('doorClose_1', .7), .05, 0), (A('wood_slam_02', .75), .05, -2), (sub(110, 45, .3), .05, -4)), -12, **W)
son('porte_pierre', reverbe(mixe((norme(filtre(coupe(vitesse(M('WOODFric_LargeWoodMetalDrag'), .5), 0, 2.2), haut=1400), 0), 0, -2), (gronde(2.4, 31, 60) * env(int(2.4 * SR), [(0, 0), (.2, 1), (2.2, .9), (2.4, 0)]), 0, 0), (A('bfh1_rock_falling_06', .7), 1.9, -4), (sub(80, 32, .4), 2.1, 0)), 2, -9, 2500), -9, long=4, **W)
son('grille', reverbe(mixe((coupe(M('CHAINMvmt_ChainsCreepy', 1), 0, 1.5), 0, 0), (A('metal_slam_01', .75), 1.3, 0), (A('metalPot1', .5), 1.32, -8)), 1.6, -10), -11, long=3.5, **W)
son('levier', [mixe((M('MECHLvr_LeverPull', k, .75), 0, 0), (A('metal_close_01', .8), .12, -4)) for k in (1, 3)], -14, **W)
son('coffre', mixe((A('lock_open_01', .85), 0, -1), (A('wooded_box_open', .8), .2, 0), (coupe(M('WOODFric_CreaksCreepy', 2, 1.1), 0, .7), .25, -6), (A('item_coins_04', .95), .5, -8)), -11, **W)
son('coffre_riche', reverbe(mixe((ste(A('lock_open_01', .75)), 0, -1), (ste(A('wooded_box_open', .65)), .22, 0), (ste(A('item_coins_04', .9)), .55, -5), *gliss(RE(62, 90), .45, .5, -8), (voix(('D4', 'A4', 'D5'), 1.8, 'a', 32, .2, 1.1), .5, -9), scint(.5, 1, 18, -13, 33)), 1.6, -10), -8, st=True, long=4, **{**W, 'prio': 4})
son('casse_bois', [mixe((A(f'bfh1_wood_breaking_0{1 + g}', .9), 0, 0), (A(f'wood_falling_0{1 + g}'), .08, -5)) for g in range(3)], -13, **{**W, 'h': .08, 'max': 3, 'gap': .05})
son('casse_ceramique', [mixe((A(f'bfh1_breaking_0{1 + g}', 1.1), 0, 0), (M('CERMImpt_CeramicSmallImpact', 1, .8 + .1 * g), .02, -3), (A(f'bfh1_falling_0{1 + g}', 1.2), .07, -7)) for g in range(3)], -13, **{**W, 'h': .08, 'max': 3, 'gap': .05})
son('casse_pierre', [mixe((A(f'bfh1_rock_breaking_0{1 + g}'), 0, 0), (A(f'bfh1_rock_falling_0{3 + g}'), .08, -5)) for g in range(3)], -13, **{**W, 'h': .08, 'max': 3, 'gap': .05})
son('casse_cristal', [reverbe(mixe((A(f'bfh1_glass_breaking_0{2 + g}', 1.1), 0, 0), (cloche(1320 + 200 * g, .8, g=g), 0, -8)), 1, -11) for g in range(2)], -14, **{**W, 'h': .08, 'max': 3, 'gap': .05})
son('autel', reverbe(mixe((ste(A('item_stone_01', .5)), 0, -3), (voix(('D3', 'A3', 'D4'), 2, 'o', 34, .4, 1.1), 0, -2), *joue('cloches', [(.1, 'G4', .1, -40)]), (ste(cloche(293.7, 2)), .1, -5), (ste(cloche(440, 1.8)), .25, -8)), 2.4, -7), -11, st=True, **W)
son('recolte', [mixe((coupe(M('VEGELeaf_MovementThroughBushes', 1 + g), .1, .5), 0, 0), (A(f'item_wood_0{1 + g}', 1.1), .05, -4)) for g in range(2)], -18, **W)
