# Voix : héros, familles de monstres, douze boss, montures, dragon, bêtes au loin.
from banc import *

def rauque(x, g=2.5, f=55, prof=.6):
    """grain de gorge : modulation d'amplitude rapide et irrégulière, puis saturation douce"""
    n = len(x); m = max(4, int(n / SR * 24)); fr = f * 2 ** (np.interp(np.arange(n), np.linspace(0, n, m), rng(n % 997).normal(0, .25, m)))
    return norme(sature(norme(x * (1 - prof * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(fr) / SR))), 0), g), 0)
def grave(x, g=5, f=160): return eq(x, (60, g), (f, g), (f * 4, 0), (9000, -3))
def cri(f, dur, g, forme=((0, .7), (.15, 1), (.7, .85), (1, .5)), formants=((600, 1), (1300, .6), (2600, .3)), souffle=.35, raucite=.12, larg=.16):
    """cri animal synthétique : source glottique instable, formants, souffle"""
    n = int(dur * SR); u = np.linspace(0, 1, n); p = np.array(forme); r = rng(g); j = np.interp(np.arange(n), np.linspace(0, n, max(4, int(dur * 40))), r.normal(0, raucite * .25, max(4, int(dur * 40))))
    x = osc(f * np.interp(u, p[:, 0], p[:, 1]) * 2 ** j, forme='scie') + bruit(dur, -2, g) * souffle * 3
    x = spectral(x, lambda t, q: sum(a * np.exp(-.5 * (np.log2(np.maximum(q, 1) / c) / larg) ** 2) for c, a in formants) + .02)
    return norme(nappe_f(x, (0, 0), (dur * .08, 1), (dur * .7, .8), (dur, 0), exp=1.3), 0)
def m(*p): return mixe(*[(x, d, g) for x, d, g in p])

# ───────────── Héros : la race décale la hauteur à la lecture (orque plus grave, elfe un peu plus clair)
def hero(s, noms):
    a, b = noms; E = 'VOXEfrt_%sEffort'; H = ('VOXFem_%sHurt' if s == 'f' else 'VOXMale_%sHurt'); D = ('VOXFem_%sDeath' if s == 'f' else 'VOXMale_%sDeath')
    k = dict(bus='voix', dist=50)
    son(f'voix_{s}_effort', [coupe(M(E % a), 0, .42), coupe(M(E % b), 0, .4), coupe(M(H % b, 1, 1.06), 0, .3), coupe(M(H % a, 3, 1.05), 0, .32)], -19, prio=2, h=.04, max=1, gap=.5, **k)
    son(f'voix_{s}_douleur', [M(H % x, i) for x, i in ((a, 1), (b, 1), (a, 2), (b, 2), (b, 3))], -15, prio=3, h=.04, max=1, gap=.45, **k)
    son(f'voix_{s}_mort', [M(D % x, i) for x, i in ((a, 1), (b, 1), (b, 2))], -11, prio=5, h=.03, max=1, **k)
hero('m', ('Male01', 'Male02')); hero('f', ('Female01', 'Female02'))

# ───────────── Familles : alerte, attaque, douleur, mort
def famille(nom, alerte, attaque, douleur, mort, vol=-14, h=.08):
    for q, x, d, p, n in (('alerte', alerte, 0, 2, 2), ('attaque', attaque, -2, 2, 3), ('douleur', douleur, -4, 1, 2), ('mort', mort, 0, 3, 3)):
        son(f'm_{nom}_{q}', x, vol + d, bus='voix', prio=p, h=h, max=n, gap=.12, dist=60)
G = [f'monster_{k:02d}' for k in range(1, 21)]
famille('loup', [m((coupe(A('Growl 1', 1.25), 0, 1.1), 0, 0), (A('barking_01', .8), .75, 0)), m((coupe(A('Growl 2', 1.3), 0, .9), 0, 0), (M('ANMLDog_DogBark', 1, .72), .6, -1))],
    [m((M('ANMLDog_DogBark', 1 + g, (.7, .8)[g]), 0, 0), (coupe(A('Growl', 1.4), .2, .7), 0, -5)) for g in (0, 1)] + [m((A('barking_02', .72), 0, 0), (A('monster_10', 1.1), 0, -6))],
    [cri(620, .32, 1, ((0, .8), (.3, 1.1), (1, .6)), ((900, 1), (1900, .5))), cri(560, .38, 2, ((0, 1), (.2, 1.15), (1, .55)), ((850, 1), (1800, .5)))],
    [m((cri(520, .75, 3, ((0, 1), (.2, 1.1), (1, .35)), ((800, 1), (1700, .5))), 0, 0), (coupe(A('Growl 2', 1), 0, .5), .3, -8))])
famille('gelee', [A('burble_01', .8), A('creature_slime_02', .7)], [A('creature_slime_01', .85), A('slime_05', .7), A('creature_slime_04', .8)], [A('slime_08', .9), A('slime_13', .8)],
    [m((A('slime_09', .55), 0, 0), (A('mud_05', .7), .15, -3), (sub(170, 50, .3), 0, -4)), m((A('creature_slime_02', .5), 0, 0), (A('bubble_01', .6), .4, -5))], -14)
famille('puglin', [coupe(M('CREAHmn_TrollLaugh', k, 1.45), 0, .9) for k in (1, 3)], [M('CREAHmn_TrollEffort', 1, 1.45), M('CREAHmn_TrollHurt', 2, 1.6), A('misc_08', 1.0)], [M('CREAHmn_TrollHurt', 1, 1.5), M('CREAHmn_TrollHurt', 3, 1.55), A('hurt_03', .95)], [M('CREAHmn_TrollDeath', 1, 1.4), M('CREAHmn_TrollDeath', 2, 1.45)], -14)
famille('brigand', [M('VOXEfrt_Male02Effort', 1, .92), coupe(M('VOXLaff_Male02Laugh', 2, .95), 0, .9)], [M('VOXEfrt_Male01Effort', 1, .94), M('VOXEfrt_Male02Effort', 1, .88), coupe(M('VOXMale_Male02Hurt', 3, .95), 0, .35)], [M('VOXMale_Male02Hurt', k, .92) for k in (1, 2)] + [M('VOXMale_Male01Hurt', 3, .9)], [M('VOXMale_Male02Death', k, .92) for k in (1, 3)] + [M('VOXMale_Male01Death', 1, .92)], -16)
famille('insecte', [m((A('bug_02', .7), 0, 0), (A('alien_04', .8), .05, -3)), A('bug_07', .6)], [A(f'bug_{k:02d}', .8) for k in (1, 3, 9)], [A('bug_10', 1), A('bug_12', .95)], [m((A('alien_10', .7), 0, 0), (A('wood_cracking_02', 1.3), .05, -3)), m((A('bug_04', .6), 0, 0), (A('mud_02', 1), .1, -4))], -16)
famille('bete', [A('alien_07', 1.2), cri(2600, .35, 5, ((0, .8), (.5, 1.1), (1, .7)), ((3200, 1), (5200, .5)))], [cri(3000, .2, 6 + g, ((0, 1), (.4, 1.2), (1, .7)), ((3600, 1), (6000, .4))) for g in range(3)], [cri(2700, .16, 10, ((0, 1.1), (1, .7)), ((3200, 1), (5600, .4)))], [cri(2500, .5, 11, ((0, 1.1), (.2, 1.2), (1, .4)), ((3000, 1), (5000, .4)))], -20)
famille('squelette', [m((coupe(M('GOREBone_BonesBreaking', 2, 1.15), 0, .9), 0, 0), (coupe(M('CREAMnstr_CreatureCreepy', 1, 1.2), .3, 1.1), 0, -7)), m((A('wood_cracking_03', 1.4), 0, 0), (A('breath', .8), .1, -4))], [m((coupe(A(f'attack_0{3 + g}', .9), 0, .5), 0, 0), (coupe(M('GOREBone_BonesBreaking', 1 + g, 1.4), 0, .25), 0, -6)) for g in (0, 1)] + [m((A('breath_02', .7), 0, 0), (A('wood_cracking_04', 1.7), 0, -5))],
    [coupe(M('GOREBone_BonesBreaking', 1 + g, 1.3), .1, .45) for g in range(3)], [m((M('GOREBone_BonesBreaking', 2 + g, .95), 0, 0), (A(f'bfh1_wood_falling_0{1 + g}', 1.2), .12, -5)) for g in range(2)], -15)
famille('zombie', [coupe(M('VOXMale_GroanCreepy', 1, .85), .1, 1.7), coupe(M('CREAMnstr_CreatureCreepy', 3, .95), .2, 1.6)], [A('grunt_01', .8), A('monster_16', .7), m((A('troll_02', .8), 0, 0), (A('monster_02', .8), 0, -4))], [A('grunt_04', .85), A('grunt_08', .8)], [m((coupe(M('VOXMale_GroanCreepy', 1, .75), 1.2, 2.6), 0, 0), (coupe(M('GORESqsh_BloodSquishSlimy', 2), .2, .8), .4, -8)), A('die_03', .7)], -14)
famille('imp', [coupe(M('VOXLaff_EvilLaugh', k, 1.7), 0, 1) for k in (1, 3)], [A('cute_08', .8), A('hurt_02', .85), M('CREAHmn_TrollHurt', 2, 1.8)], [A('hurt_03', 1.1), A('cute_07', .9)], [coupe(M('CREAHmn_TrollDeathScream', 1, 1.9), 0, .9), A('die_04', 1)], -16)
famille('demon', [m((rauque(M('CREAHmn_OgreEffort', 1, .62)), 0, 0), (gronde(1, 12, 60) * env(SR, [(0, 0), (.2, 1), (1, 0)]), 0, -6)), rauque(coupe(M('CREAHmn_OgreLaugh', 1, .6), 0, 1.8))], [rauque(M('CREAHmn_OgreHurt', 1 + g, .68)) for g in range(3)], [M('CREAHmn_OgreHurt', 3, .75), A('monster_15', .8)], [m((rauque(M('CREAHmn_OgreDeath', 1, .6)), 0, 0), (coupe(chuchote(1.4, 2), 0, 1.4), .5, -9))], -12)
famille('araignee', [m((A('alien_08', .8), 0, 0), (A('bug_08', .7), .1, -3)), A('attack_03', .7)], [m((A(f'alien_0{1 + g}', .9), 0, 0), (A(f'bug_0{1 + g}', .9), 0, -4)) for g in range(3)], [A('alien_11', 1), A('bug_11', .9)], [m((A('alien_09', .65), 0, 0), (A('slime_11', .8), .3, -4)), m((A('alien_12', .6), 0, 0), (A('wood_cracking_01', 1.4), .1, -5))], -15)
famille('sylve', [m((coupe(M('WOODFric_CreaksCreepy', 1, .8), 0, 1.6), 0, 0), (A('monster_07', .6), .1, -3)), m((A('wood_squeak_01', .6), 0, 0), (A('grunt_09', .5), 0, -2))], [m((A(f'wood_cracking_0{1 + g}', .75), 0, -1), (A(f'monster_0{8 + g}' if g < 2 else 'monster_10', .6), 0, -2)) for g in range(3)], [A('wood_hit_04', .8), A('wood_cracking_02', .9)], [m((A('wood_breaking_01', .6), 0, 0), (A('wood_falling_02', .7), .35, -2), (A('monster_20', .6), 0, -5))], -13)
famille('culte', [R(m((chuchote(1.1, 0), 0, 0), (coupe(M('VOXLaff_EvilLaugh', 2, .95), 0, 1.1), 0, -5)), 1.2, -8), R(chuchote(1.2, 2), 1.4, -6)], [coupe(A(f'human_0{k}', .85), 0, .6) for k in (1, 4, 6)], [M('VOXMale_Male01Hurt', 1, .95), M('VOXMale_Male01Hurt', 3)], [R(M('VOXMale_Male01Death', k, .95), 1.2, -10) for k in (2, 3)], -16)
famille('naga', [m((filtre(bouffee(1, 3500, 5200, 20, .6, .15, 0), 1500), 0, -3), (coupe(M('VOXFem_GroanCreepy', 1, .85), .4, 1.4), 0, -3)), m((A('alien_05', .7), 0, 0), (filtre(bouffee(.8, 5200, 3000, 21, .6, .05, 0), 1500), 0, -4))], [m((A('attack_02', .8), 0, 0), (M('VOXFem_Female02Hurt', 1 + g, .72), 0, -4)) for g in range(3)], [M('VOXFem_Female01Hurt', 3, .7), M('VOXFem_Female02Hurt', 2, .68)], [m((M('VOXFem_Female01Death', 1, .68), 0, 0), (filtre(bouffee(1.2, 5000, 2500, 22, .6, .1, 0), 1500), 0, -6))], -16)
famille('reptile', [m((A('roar_04', .9), 0, 0), (filtre(bouffee(.9, 2600, 1600, 23, .7, .1, -1), 700), 0, -4)), A('creature_roar_02', .9)], [m((A(k, .95), 0, 0), (bouffee(.4, 2800, 1400, 24, .6), 0, -7)) for k in ('creature_monster_04', 'monster_18', 'roar_03')], [A('creature_hurt_01', .95), A('creature_hurt_02', .95)], [m((A('creature_die_01', .8), 0, 0), (A('roar_04', .7), 0, -4))], -14)
famille('esprit', [R(m((cri(420, 1.1, 30, ((0, .7), (.5, 1.2), (1, .9)), ((700, 1), (1500, .4)), .8, .04), 0, 0), (chuchote(1, 4), 0, -5)), 1.8, -4)], [R(cri(560, .5, 31 + g, ((0, 1.2), (.4, 1.4), (1, .7)), ((900, 1), (2000, .4)), .9, .05), 1.4, -5) for g in range(2)], [R(cri(640, .35, 34, ((0, 1.2), (1, .8)), ((900, 1), (2100, .4)), .9, .05), 1.2, -5)], [R(cri(520, 1.3, 35, ((0, 1.2), (.2, 1.4), (1, .3)), ((800, 1), (1800, .4)), .9, .05), 2, -4)], -18)
famille('ver', [m((A('creature_roar_01', .5), 0, 0), (gronde(1.3, 40, 60) * env(int(1.3 * SR), [(0, 0), (.3, 1), (1.3, 0)]), 0, -2))], [m((A('creature_monster_03', .6), 0, 0), (A('spit_02', .6), .1, -5)), A('monster_04', .7)], [A('monster_05', .7), A('creature_misc_05', .7)], [m((A('creature_die_01', .55), 0, 0), (coupe(M('GORESqsh_BloodSquishSlimy', 3, .7), .1, 1.2), .2, -6))], -11)
famille('golem', [m((A('bfh1_rock_falling_05', .5), 0, 0), (coupe(M('CREAHmn_GiantEffort', 1, .75), 0, 1.6), 0, -2)), m((A('stones_03', .5), 0, 0), (A('monster_20', .5), 0, -2))], [m((A(f'bfh1_rock_hit_01', .7 + .08 * g), 0, 0), (A(f'roar_0{1 + g}', .5), 0, -1)) for g in range(3)], [A('bfh1_rock_falling_02', .8), A('stones_02', .7)], [m((A('bfh1_rock_breaking_01', .6), 0, 0), (A('bfh1_rock_falling_08', .7), .3, -2), (coupe(M('CREAHmn_GiantDeath', 2, .7), 0, 1.8), 0, -3))], -11)
famille('lycan', [m((coupe(A('Growl 1', .95), 0, 1.6), 0, 0), (A('roar_05', .85), .5, 0))], [m((A(k, .85), 0, 0), (A('attack_02', .9), 0, -7)) for k in ('roar_02', 'creature_roar_03', 'roar_06')], [m((A('monster_10', .8), 0, 0), (cri(330, .4, 50, ((0, 1), (.3, 1.2), (1, .6)), ((700, 1), (1500, .5))), 0, -4))], [m((cri(300, 1.2, 51, ((0, 1), (.15, 1.25), (1, .35)), ((650, 1), (1400, .5))), 0, 0), (coupe(A('Growl 2', .8), 0, 1.4), .1, -4))], -12)
famille('geant', [coupe(M('CREAHmn_GiantEffort'), 0, 1.7), coupe(M('CREAHmn_GiantLaugh', 1), 0, 2)], [coupe(M('CREAHmn_GiantHurt', 1 + g, 1.1), 0, 1.1) for g in range(3)], [coupe(M('CREAHmn_GiantHurt', 1 + g, 1.2), 0, .8) for g in range(2)], [coupe(M('CREAHmn_GiantDeath', 1 + g), 0, 2.6) for g in range(2)], -10, .05)
famille('orc', [M('CREAHmn_OgreEffort', 1, .85), M('CREAHmn_OgreLaugh', 3, .88)], [M('CREAHmn_OgreEffort', 1, .95), M('CREAHmn_OgreHurt', 1, .9), M('CREAHmn_OgreHurt', 3, .88)], [M('CREAHmn_OgreHurt', 2, .92), A('grunt_03', .85)], [M('CREAHmn_OgreDeath', 1, .9), M('CREAHmn_OgreDeath', 2, .9)], -13)
famille('elementaire', [m((bouffee(1.2, 160, 900, 60, .9, .4), 0, 0), (A('monster_19', .5), 0, -3))], [m((bouffee(.6, 260, 1500, 61 + g, .9, .1), 0, 0), (A(f'monster_1{6 + g}', .55), 0, -3)) for g in range(2)], [m((bouffee(.3, 900, 400, 64, .8), 0, 0), (A('monster_14', .6), 0, -3))], [m((bouffee(1.4, 1200, 110, 65, 1.1, .02), 0, 0), (A('monster_19', .45), 0, -3), (sub(120, 34, .8), 0, -3))], -13)

# ───────────── Boss : cri d'entrée, attaque, mort
def boss(nom, entree, attaques, mort, rev=2.4, vol=-6):
    son(f'boss_{nom}_cri', R(entree, rev, -9, 3500), vol, bus='voix', prio=5, h=.02, max=1, gap=.5, dist=200, long=6)
    son(f'boss_{nom}_attaque', attaques, vol - 5, bus='voix', prio=4, h=.05, max=2, gap=.35, dist=140)
    son(f'boss_{nom}_mort', R(mort, rev + .6, -7, 3000), vol, bus='voix', prio=5, h=.01, max=1, dist=250, long=7)
MG = lambda k, n, r=1: M(f'CREAHmn_{k}', n, r)
boss('grolk', m((rauque(MG('TrollLaugh', 2, .8), 1.6), 0, 0), (MG('OgreEffort', 1, .9), 1.35, 0)), [MG('TrollEffort', 1, .82), MG('TrollHurt', 2, .8), MG('OgreHurt', 1, .95)], MG('TrollDeathScream', 1, .8), 1.8)
boss('ossevain', m((coupe(M('CREAMnstr_CreatureCreepyReverb', 2, .85), 0, 3), 0, 0), (M('GOREBone_BonesBreaking', 3, .7), .1, -5), (M('VOXLaff_EvilLaugh', 2, .72), .6, -3)), [m((A(k, .6), 0, 0), (coupe(M('GOREBone_BonesBreaking', 1 + g), 0, .5), 0, -5)) for g, k in enumerate(('monster_16', 'attack_04'))], m((M('VOXMale_Male02DeathScream', 1, .65), 0, 0), (M('GOREBone_BonesBreaking', 2, .6), 1.3, -2), (A('bfh1_wood_falling_01', .7), 2, -4)))
boss('tissombre', m((A('alien_09', .4), 0, 0), (A('alien_10', .38), .5, 0), (A('monster_17', .6), .2, -3), (A('bug_02', .45), .9, -4)), [m((A(f'alien_0{8 + g}', .5), 0, 0), (A('attack_03', .6), 0, -4)) for g in range(2)], m((A('scream_01', .5), 0, 0), (A('alien_10', .35), .5, -2), (A('mud_05', .5), 1.4, -4)))
boss('sylvain', m((coupe(M('WOODFric_CreaksCreepy', 2, .6), 0, 3), 0, 0), (rauque(MG('GiantEffort', 1, .8), 1.5, 30, .35), .3, 0)), [m((A(f'wood_cracking_0{1 + g}', .55), 0, -1), (coupe(MG('GiantHurt', 1 + g, .85), 0, 1.3), 0, 0)) for g in range(2)], m((MG('GiantDeath', 1, .8), 0, 0), (A('wood_breaking_02', .5), 1, -1), (A('wood_falling_05', .55), 2, 0)))
boss('goulbrak', m((A('burp_02', .5), 0, 0), (MG('GiantLaugh', 3, .9), .8, 0), (A('burble_01', .4), .4, -4)), [m((A('burp_01', .55), 0, 0), (A('spit_01', .6), .2, -3)), m((A('grunt_07', .55), 0, 0), (A('mud_08', .6), 0, -3))], m((MG('GiantDeath', 3, .85), 0, 0), (A('burble_02', .4), .6, -2), (A('splash_05', .5), 2.4, -3)))
boss('nymvara', m((cri(700, 2.2, 70, ((0, .8), (.3, 1.3), (.6, 1.1), (1, .7)), ((900, 1), (1900, .5), (3100, .3)), .3, .03), 0, 0), (M('VOXFem_GroanCreepy', 1, .8), 0, -5), (filtre(bouffee(2, 3000, 5500, 70, .6, .5, 0), 1500), 0, -8)), [m((M('VOXEfrt_Female01Effort', 1, .75), 0, 0), (bouffee(.6, 700, 2600, 71, .6), 0, -5)), M('VOXEfrt_Female02Effort', 1, .72)], m((M('VOXFem_Female01DeathScream', 1, .72), 0, 0), (cri(600, 2.4, 72, ((0, 1.3), (.2, 1.4), (1, .3)), ((850, 1), (1800, .5)), .4, .03), .2, -5)))
boss('kharzul', m((rauque(MG('OgreDeathScream', 1, .72), 2, 45, .5), 0, 0), (V(P1 + 'drums/bass/bdrum_fff_1'), .02, -5)), [rauque(MG('OgreEffort', 1, .72), 1.8), MG('OgreHurt', 1, .72), MG('OgreHurt', 3, .7)], m((MG('OgreDeath', 3, .65), 0, 0), (MG('OgreDeathScream', 1, .6), 0, -3)), 1.8)
boss('amenkhar', m((coupe(M('VOXMale_GroanCreepy', 1, .65), 0, 3.4), 0, 0), (chuchote(3, 0), 0, -4), (norme(filtre(bruit(3, -1, 73), 1800, 6000), 0) * env(3 * SR, [(0, 0), (1.5, 1), (3, 0)]), 0, -12)), [m((A('monster_16', .55), 0, 0), (chuchote(.8, 1), 0, -5)), m((A('grunt_01', .6), 0, 0), (bouffee(.6, 2600, 900, 74, .8), 0, -5))], m((coupe(M('VOXMale_Male01DeathScream', 1, .6), 0, 4), 0, 0), (norme(filtre(bruit(4, -1, 75), 1200, 6000), 0) * env(4 * SR, [(0, 0), (2.4, 1), (4, 0)], 1.5), 0, -7)))
boss('ymirok', m((MG('GiantLaugh', 2, .75), 0, 0), (A('bfh1_glass_breaking_06', .5), .1, -9), (gronde(3, 76, 50) * env(3 * SR, [(0, 0), (.4, 1), (3, 0)]), 0, -6)), [m((coupe(MG('GiantHurt', 1 + g, .8), 0, 1.4), 0, 0), (A(f'impactGlass_heavy_00{1 + g}', .6), 0, -8)) for g in range(2)], m((MG('GiantDeathScream', 1, .75), 0, 0), (A('bfh1_glass_falling_02', .5), 2.8, -4), (A('bfh1_rock_falling_08', .5), 3.2, -2)))
boss('fenrath', m((coupe(A('Growl 1', .72), 0, 1.8), 0, -2), (A('roar_05', .62), 1.1, 0), (cri(260, 2.4, 77, ((0, .7), (.25, 1.35), (.7, 1.3), (1, .7)), ((520, 1), (1100, .5), (2300, .2)), .15, .03), 1.9, -3)), [m((A('roar_02', .62), 0, 0), (M('ANMLDog_DogBark', 1, .45), 0, -2)), m((A('creature_roar_03', .62), 0, 0), (M('ANMLDog_DogBark', 2, .45), 0, -2))], m((cri(300, 2.6, 78, ((0, 1), (.15, 1.4), (.5, 1), (1, .3)), ((560, 1), (1200, .5)), .2, .05), 0, 0), (coupe(A('Growl 2', .6), 0, 2.4), .5, -3)))
def dragon(r, g, dur=2.6): return m((rauque(A('creature_roar_03', .5 * r), 2.2, 38, .4), 0, 0), (A('roar_05', .48 * r), .08, -1), (A('Voice 3', .7 * r)[:int(dur * SR)], 0, -4), (cri(150 * r, dur, g, ((0, .7), (.18, 1.3), (.55, 1.1), (1, .5)), ((480, 1), (980, .8), (2100, .5), (3600, .25)), .7, .16, .3), 0, -2), (gronde(dur, g, 60) * env(int(dur * SR), [(0, 0), (.15, 1), (dur, 0)], 1.4), 0, -3))
boss('vulkhar', m((rauque(MG('GiantDeathScream', 1, .7), 2.2, 32, .5), 0, 0), (crepite(3.5, 130, 79, 1500), 0, -13), (V('Percussion/Anvil_Hit1_v3_Sum', .5), .05, -7)), [m((rauque(coupe(MG('GiantHurt', 1 + g, .72), 0, 1.4), 2), 0, 0), (crepite(.8, 160, 80 + g, dec=3), 0, -12)) for g in range(2)], m((rauque(MG('GiantDeath', 1, .6), 2), 0, 0), (A('explosion', .45), 2.6, -3), (A('bfh1_rock_falling_08', .5), 3.2, -3)))
boss('ignaroth', dragon(.85, 82, 3.4), [dragon(1.05, 83 + g, 1.3) for g in range(2)], m((dragon(.8, 85, 3.6), 0, 0), (MG('GiantDeathScream', 1, .55), .6, -4)), 3, -3)

# ───────────── Montures
son('cheval_hennit', [M('ANMLHors_HorseNeigh', 1), M('ANMLHors_HorseNeigh', 1, .92)], -12, bus='voix', prio=3, h=.05, max=1, gap=1, dist=90)
son('cheval_souffle', [mixe(*[(spectral(bruit(.1, -2, 100 + g + k), bande(900, .8)) * 8 * env(int(.1 * SR), [(0, 0), (.02, 1), (.1, 0)]), k * .085, -2 * k) for k in range(4)], (bouffee(.45, 700, 400, 105 + g, .7), 0, -5)) for g in range(2)], -20, bus='voix', prio=1, h=.08, max=1, gap=1.5, dist=35)
def sabot(sol, g):
    c = {'dur': (A(f'impactWood_medium_00{g}', 1.25), 0, 0), 'mou': (A(f'impactSoft_medium_00{g}', .85), 0, 0), 'neige': (M('FEETHmn_ShoeSnowRun', 1 + g, .85), 0, 0)}[sol]
    e = {'dur': (M('FEETHmn_ShoeConcreteRun', 1 + g, .9), 0, -5), 'mou': (M('FEETHmn_ShoeDirtRun', 1 + g, .8), 0, -1), 'neige': (A(f'impactSoft_medium_00{g}', .8), 0, -3)}[sol]
    return m(c, e, (sub(120, 55, .1), 0, -5))
for s, vol in (('dur', -18), ('mou', -17), ('neige', -18)): son('sabot_' + s, [sabot(s, g) for g in range(5)], vol, prio=1, h=.07, max=6, gap=.045, dist=45)
son('selle', [m((A('clothBelt2', .85), 0, 0), (A('chain_01', 1.3), .1, -9)), m((A('handleSmallLeather2', .7), 0, 0), (A('beltHandle2', .9), .15, -3))], -20, prio=2, max=1, dist=25)
son('siffle_monture', mixe((osc(np.interp(np.arange(int(.55 * SR)) / SR, [0, .12, .2, .24, .4, .55], [1500, 2250, 2250, 1650, 2500, 2100])) * env(int(.55 * SR), [(0, 0), (.02, 1), (.19, .9), (.22, .1), (.26, 1), (.5, .8), (.55, 0)]), 0, 0), (bouffee(.55, 2100, 2300, 110, .4, .02, 0, .8), 0, -14)), -19, prio=2, max=1, dist=60)
def aile(g, r=1): return m((bouffee(.62 / r, 110 * r, 420 * r, 120 + g, .9, .2, -3), 0, 0), (coupe(A('cloth3', .42 * r), 0, .6), .05, -8), (sub(75 * r, 38 * r, .34, 1.3), .14, -3), (coupe(A('cloth4', .4 * r), 0, .5), .12, -10))
son('aile', [aile(g) for g in range(4)], -12, prio=2, h=.06, max=3, gap=.12, dist=120)
son('aile_petite', [vitesse(aile(g + 5), 2.2) for g in range(2)], -24, prio=0, h=.12, max=2, gap=.15, dist=25)
son('dragon_cri', [R(dragon(1, 90, 2.2), 2.2, -9, 4000), R(dragon(1.1, 91, 1.8), 2.2, -9, 4000)], -7, bus='voix', prio=4, h=.04, max=1, gap=1.5, dist=250, long=4.5)
son('dragon_grogne', [m((coupe(A('Growl 2', .55), 0, 1.8), 0, 0), (A('breath', .4), .4, -6)), m((coupe(A('Growl', .6), 0, 1.6), 0, 0), (A('snore', .5), .3, -5))], -18, bus='voix', prio=2, h=.07, max=1, gap=2, dist=60)
son('dragon_pas', [m((V(P1 + f'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_{k}_1'), 0, 0), (M('FEETHmn_ShoeDirtLand', 1 + g % 2, .6), 0, -2), (sub(80, 34, .25), 0, 0)) for g, k in enumerate(('f', 'mf', 'f'))], -14, prio=2, h=.08, max=3, gap=.1, dist=80)
son('dragon_envol', m((aile(8, .8), 0, 0), (aile(9, .9), .5, -1), (bouffee(1.2, 200, 900, 130, 1, .1), 0, -4)), -9, prio=4, max=1, dist=120)
son('dragon_pose', m((aile(10, .8), 0, 0), (V(P1 + 'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_ff_1'), .42, 0), (A('bfh1_rock_falling_03', .8), .45, -8), (sub(75, 28, .45), .42, 1)), -9, prio=4, max=1, dist=120)
# pas lourd des géants et des boss
son('pas_geant', [m((V(P1 + f'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_{k}_1', .8), 0, 0), (sub(70, 30, .3), 0, 1), (A(f'sfx100v2_stones_0{1 + g}', .7), .02, -9)) for g, k in enumerate(('ff', 'f', 'ff'))], -14, prio=2, h=.07, max=3, gap=.18, dist=80)

# ───────────── Au loin : bêtes et bruits que l'ambiance sème autour du joueur
def loin(nom, x, vol=-24, d=2.2, hum=-3, haut=4200, **k): son('loin_' + nom, [R(filtre(y, haut=haut), d, hum, 2600, mono=True) for y in x], vol, bus='ambiance', prio=0, h=.05, max=2, gap=.3, long=6, **k)
def hurle(f, d, g): return cri(f, d, g, ((0, .62), (.14, 1), (.3, 1.06), (.72, 1), (.88, .9), (1, .6)), ((f * 1.05, 1), (f * 2.1, .35), (f * 3.1, .1)), .06, .012, .22)
loin('loup', [hurle(430, 3.2, 140), m((hurle(395, 2.8, 141), 0, 0), (hurle(505, 2.6, 142), 1.1, -4)), hurle(470, 2.4, 143)], -23, 3, -2)
def hou(f, d, g): return osc(f * np.interp(np.linspace(0, 1, int(d * SR)), [0, .2, .8, 1], [.94, 1, 1, .95])) * env(int(d * SR), [(0, 0), (.05, 1), (d * .7, .9), (d, 0)], 1.3) + .06 * bouffee(d, f * 1.5, f * 1.4, g, .3, .05)
loin('chouette', [m((hou(392, .3, 1), 0, -3), (hou(392, .16, 2), .5, -6), (hou(388, .75, 3), .74, 0)), m((hou(360, .4, 4), 0, 0), (hou(352, .9, 5), .7, -1))], -25)
loin('corbeau', [mixe(*[(cri(640, .3, 150 + g * 5 + k, ((0, .9), (.3, 1.05), (1, .8)), ((1150, 1), (1900, .8), (3000, .4)), .9, .3, .2), k * .42, -k) for k in range(2 + g)]) for g in range(2)], -27)
loin('aigle', [cri(2500, .85, 160 + g, ((0, .85), (.12, 1.15), (.5, 1), (1, .72)), ((2700, 1), (4200, .3)), .25, .03) for g in range(2)], -29)
def chant(g):
    r = rng(g); L = []; t = 0
    for _ in range(r.integers(3, 8)):
        d = r.uniform(.05, .16); a, b, c = r.uniform(2600, 5200, 3); n = int(d * SR); L.append((osc(np.interp(np.linspace(0, 1, n), [0, .5, 1], [a, b, c])) * env(n, [(0, 0), (d * .3, 1), (d, 0)], 1.2), t, r.uniform(-6, 0))); t += d + r.uniform(.03, .14)
    return mixe(*L)
loin('oiseau', [chant(170 + g) for g in range(6)], -29, 1.4, -8, 9000)
loin('grenouille', [mixe(*[(spectral(osc(105 + 8 * g, .22, 'scie') * (.5 + .5 * np.sign(np.sin(2 * np.pi * 26 * t_(.22)))), bande(1100 + 200 * g, .35)) * 5 * env(int(.22 * SR), [(0, 0), (.05, 1), (.22, 0)]), k * .34, -k) for k in range(3)]) for g in range(3)], -27, 1.2, -9)
loin('goutte', [R(osc(glisse(900 + 300 * g, 1900 + 400 * g, .05)) * env(int(.05 * SR), [(0, 0), (.004, 1), (.05, 0)], 1.5), 1.6, 0, mono=True) for g in range(4)], -25, 2.4, 0, 9000)
loin('craquement', [coupe(M('WOODFric_CreaksCreepy', k, .85), 0, 1.8) for k in (1, 2)] + [A('wood_squeak_02', .7)], -27, 2)
loin('chaines', [coupe(M('CHAINMvmt_ChainsCreepy', k, .9), 0, 2) for k in (1, 2)], -27, 2.6, 0)
loin('eboulis', [A('bfh1_rock_falling_06', .7), A('stones_01', .7), A('bfh1_rock_falling_04', .75)], -26, 2.6, 0, 3000)
loin('murmure', [chuchote(2.4, 0), chuchote(1.8, 3), inverse(chuchote(2, 1))], -29, 3, 2, 3500)
loin('gemissement', [coupe(M('VOXMale_GroanCreepy', 1, .8), 0, 2.5), coupe(M('VOXFem_GroanCreepy', 1, .8), .3, 2.6), coupe(M('CREAMnstr_CreatureCreepyReverb', 1, .8), 0, 3)], -29, 3.2, 1, 2200)
loin('rafale', [bouffee(2.6, 260, 620, 180 + g, .7, 1.2, -3, 1.2) for g in range(3)], -24, 1.6, -8)
loin('givre', [m((A(f'impactGlass_medium_00{g}', .5), 0, 0), (cri(900, .8, 185 + g, ((0, 1.4), (.1, 1), (1, .5)), ((1400, 1), (2600, .4)), .05, .01), 0, -6)) for g in range(3)], -27, 2.8, 0)
loin('braise', [m((crepite(1.2, 90, 190 + g, 2200, 2), 0, 0), (A(f'spell_fire_0{4 + g}', .55), 0, -6)) for g in range(3)], -26, 1.2, -9)
loin('forge', [mixe(*[(M('METLImpt_HammerAnvil', 1, .95 + .02 * k), k * .62, -2 * (k % 2)) for k in range(3 + g)]) for g in range(2)], -26, 1.6, -4, 6000)
loin('cloche', [mixe((note('cloches', 'C4', 3, st=False, relache=1), 0, 0), (note('cloches', 'C4', 3, st=False, relache=1), 2.2, -1)), note('cloches', 'G4', 3, st=False, relache=1)], -25, 3, 0, 3500)
loin('ferme', [M('BIRDFowl_Chicken'), M('ANMLFarm_Sheep', 1), M('ANMLFarm_Sheep', 2), M('BIRDFowl_Duck'), M('ANMLDog_DogBark', 1), coupe(M('ANMLHors_HorseNeigh'), 0, 1.6), M('ANMLFarm_PigSqueal', 2, .8)], -28, 1.2, -6)
loin('grondement', [sature(gronde(4, 195 + g, 85, 1.1), 5) * env(4 * SR, [(0, 0), (1.4, 1), (4, 0)]) for g in range(2)], -22, 2, -8, 400)
loin('insecte', [A(f'bug_{k:02d}', .8) for k in (5, 6, 13)], -30, 1, -8)
loin('os', [coupe(M('GOREBone_BonesBreaking', k, .9), 0, .8) for k in (1, 3)], -28, 2.8, 0)
