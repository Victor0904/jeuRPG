# Boucles d'ambiance stéréo, sans couture : lits enregistrés (Oculus Audio Pack, Red Eclipse) et textures de synthèse.
from banc import *
from banc import _vus
BOUCLES = {}
def lit_(nom, debut, dur):                                                       # extrait d'un lit enregistré, ramené à un niveau commun
    x = _brut(nom); n = int(dur * SR); i = int(debut * SR)
    if len(x) < i + n: x = np.concatenate([boucle(x, min(1.5, len(x) / SR / 4))] * (1 + (i + n) // max(1, len(x) - int(1.5 * SR))) )
    return x[i:i + n] * db(-20 - sonie(x[i:i + n], 3))
def _brut(nom): return A(nom, st=True, brut=True)
def vent(dur, f, g, larg=.7, rafales=.5, periode=7, pente=-3):
    """vent : bruit dont la couleur et la force suivent des rafales lentes, différentes à gauche et à droite"""
    y = []
    for c in range(2):
        r = rng(g * 10 + c); p = r.uniform(0, 6.28, 4); lent = lambda t: (np.sin(2 * np.pi * t / periode + p[0]) + .6 * np.sin(2 * np.pi * t / (periode * .43) + p[1]) + .35 * np.sin(2 * np.pi * t / (periode * .19) + p[2])) / 1.95
        x = bruit(dur, pente, g * 10 + c); y.append(spectral(x, lambda t, q: np.exp(-.5 * (np.log2(np.maximum(q, 1) / (f * 2 ** (rafales * 1.2 * lent(t)))) / larg) ** 2) * (1 + rafales * .8 * lent(t))))
    x = np.stack(y, 1); return x * db(-20 - sonie(x, 3))
def drone(dur, notes, g, mouvement=.15):
    t = t_(dur); r = rng(g); y = np.zeros((len(t), 2))
    for f in notes:
        for v in range(3): y += (np.sin(2 * np.pi * f * 2 ** (r.normal(0, .05) / 12) * t + r.uniform(0, 6)) * (1 + mouvement * 3 * np.sin(2 * np.pi * t * r.uniform(.05, .2) + r.uniform(0, 6))))[:, None] * np.array([r.uniform(.3, 1), r.uniform(.3, 1)]) / (f / notes[0]) ** .8
    return y * db(-20 - sonie(y, 3))
def seme(dur, sources, n, g, vol=(-14, -3), pan=.9, h=(.85, 1.15)):
    r = rng(g); L = [(vitesse(sources[r.integers(len(sources))], r.uniform(*h)), r.uniform(0, max(.1, dur - 1.5)), r.uniform(*vol), r.uniform(-pan, pan)) for _ in range(n)]; return mixe((np.zeros((10, 2)), 0, 0), *L, dur=dur)
def grillons(dur, g, f=4300, n=5):
    t = t_(dur); r = rng(g); y = np.zeros((len(t), 2))
    for k in range(n):
        ff = f * r.uniform(.85, 1.2); c = r.uniform(1.6, 2.8); e = (np.sin(2 * np.pi * c * t + r.uniform(0, 6)) > .2) * np.maximum(0, np.sin(2 * np.pi * r.uniform(28, 40) * t)) ** 2; p = r.uniform(.1, .9); y += (np.sin(2 * np.pi * ff * t) * e)[:, None] * np.array([1 - p, p]) * r.uniform(.3, 1)
    return y * db(-20 - sonie(y, 3))
def b(nom, *couches, dur=16, fondu=2.5, vol=-26):
    """couches : (signal de dur + fondu secondes, gain dB)"""
    n = int((dur + fondu) * SR); x = sum(ste(c)[:n] * db(g) for c, g in couches); x = boucle(filtre(x, bas=30), fondu); x = limite(x * db(-20 - sonie(x, 3)), -3); BOUCLES[nom] = dict(x=x, vol=vol + 10, sources=sorted(_vus)); _vus.clear()
D = 18.5
# ───────────── Dehors, par milieu
b('vent_doux', (vent(D, 420, 1, .8, .45), 0), (vent(D, 1500, 2, .6, .6, 5), -12), vol=-31)
b('vent_haut', (vent(D, 330, 3, .75, .8, 6), 0), (vent(D, 900, 4, .35, .9, 9), -9), (drone(D, (523.3, 784), 5, .3), -26), vol=-27)
b('prairie_jour', (lit_('WINDVege_LightWindTreesBirds_LOOP_01', 0, D), 0), (vent(D, 500, 6), -8), vol=-28)
b('foret_jour', (lit_('AMBForst_Forest_LOOP_01', 0, D), 0), (lit_('WINDVege_LightWindTreesBirds_LOOP_01', 4, D), -7), vol=-27)
b('nuit', (lit_('AMBForst_Night_LOOP_01', 0, D), 0), (grillons(D, 7), -18), vol=-29)
b('marais', (lit_('AMBForst_Night_LOOP_01', 5, D), -5), (seme(D, [A('bubble_01', .7), A('bubble_02', .6), A('plop_01', .8)], 16, 8), -4), (grillons(D, 9, 3100, 4), -13), (vent(D, 260, 10), -6), vol=-27)
b('canyon', (vent(D, 480, 11, .5, .9, 8), 0), (lit_('WINDVege_WindTreesBirdsFlies_LOOP_01', 0, D), -9), (grillons(D, 12, 6200, 3), -20), vol=-28)
b('neige', (vent(D, 620, 13, .38, .9, 9), 0), (vent(D, 210, 14, .7, .5), -2), (lit_('eerie_wind', 0, D), -8), vol=-27)
b('volcan', (vent(D, 90, 15, .8, .4, 6, -5), 0), (lit_('fire_loop', 0, D), -7), (ste(crepite(D, 25, 16, 1400)), -22), vol=-29)
b('rivage', (lit_('AMBLake_LakeShore_LOOP_01', 0, D), 0), vol=-26)
b('riviere', (lit_('WATRFlow_River_LOOP_01', 0, D), 0), (lit_('WATRFlow_CreekInWoods_LOOP_01', 0, D), -5), vol=-25)
b('sous_eau', (filtre(lit_('AMBUndwtr_Underwater_LOOP_01', 0, D), bas=60, ordre=3), 0), vol=-20)
b('village', (lit_('AMBFarm_FarmGeneric_LOOP_01', 0, D), 0), (lit_('CRWDConv_Restaurant_LOOP_01', 0, D), -14), vol=-28)
b('capitale', (lit_('CRWDConv_Restaurant_LOOP_01', 6, D), -3), (lit_('AMBFarm_FarmGeneric_LOOP_01', 4, D), -6), (vent(D, 420, 17), -6), vol=-28)
# ───────────── Temps qu'il fait
b('pluie', (lit_('RAINVege_ForestRain_LOOP_01', 0, D), 0), vol=-22)
b('pluie_forte', (lit_('RAIN_CityRain_LOOP_01', 0, D), 0), (lit_('RAINVege_ForestRain_LOOP_01', 3, D), -2), (vent(D, 300, 18, .8, .8), -4), vol=-19)
b('tempete', (vent(D, 520, 19, .55, 1, 5), 0), (vent(D, 1100, 20, .3, 1, 7), -6), (vent(D, 170, 21, .8, .7, 4), -2), vol=-23)
b('sable', (vent(D, 2600, 22, .6, .8, 4, -1), 0), (vent(D, 420, 23, .5, .9, 6), -3), vol=-22)
b('brume', (lit_('eerie_wind', 0, D), 0), (drone(D, (110, 164.8), 24), -10), vol=-29)
b('cendres', (vent(D, 300, 25, .7, .6), 0), (ste(crepite(D, 18, 26, 2600)), -20), vol=-28)
b('aurore', (drone(D, (293.7, 440, 659.3, 880), 27, .3), 0), (lit_('MUSCChim_WindChimes_LOOP_02', 0, D), -10), vol=-33)
b('vent_vol', (vent(D, 700, 28, .9, .35, 3), 0), (vent(D, 190, 29, .8, .4, 2.2), -1), vol=-20)
# ───────────── Donjons
goutte = [reverbe(osc(glisse(900 + 250 * g, 1800 + 300 * g, .05)) * env(int(.05 * SR), [(0, 0), (.004, 1), (.05, 0)], 1.5), 1.4, 0) for g in range(4)]
b('mine', (lit_('AMBHome_RoomTone_LOOP_01', 0, D), -3), (vent(D, 130, 30, .7, .4), 0), (seme(D, goutte, 9, 31), -6), vol=-26)
b('crypte', (lit_('eerie_ambience', 0, D), 0), (vent(D, 180, 32, .5, .6), -3), vol=-26)
b('eaux_profondes', (lit_('water_drops', 0, D), 0), (lit_('WATRLap_WaterLapping_LOOP_01', 0, D), -7), (vent(D, 120, 33), -4), vol=-25)
b('racines', (vent(D, 150, 34, .7, .4), 0), (seme(D, [A('creak1', .6), A('creak2', .5), A('wood_squeak_01', .5)], 6, 35, (-16, -7)), -5), (seme(D, goutte, 5, 36), -9), (grillons(D, 37, 2700, 2), -22), vol=-26)
b('tombeau', (vent(D, 240, 38, .35, .7, 9), 0), (drone(D, (73.4, 110), 39), -5), (vent(D, 3000, 40, .5, .6), -19), vol=-27)
b('glace', (vent(D, 500, 41, .3, .8, 8), 0), (drone(D, (196, 293.7, 622), 42, .35), -9), vol=-27)
b('forge', (lit_('fire_loop', 1, D), 0), (vent(D, 75, 43, .6, .3, 3, -6), 0), (lit_('MACHMisc_MachineHum_LOOP_01', 0, D), -13), vol=-28)
b('citadelle', (vent(D, 360, 44, .4, 1, 7), 0), (lit_('ominous', 0, D), -4), vol=-26)
b('trone', (lit_('ominous', 2, D), 0), (drone(D, (55, 82.4, 116.5), 45, .3), -2), (lit_('fire_loop', 0, D), -11), vol=-27)
b('faille', (lit_('alien_world', 0, D), 0), (drone(D, (146.8, 220, 329.6, 493.9), 46, .3), -5), vol=-26)
