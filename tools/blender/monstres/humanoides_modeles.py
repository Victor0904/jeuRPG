# Table des modèles : construction, peinture, teintes.
from humanoides_colosses import *

_mr = dict(base='#74706a', clair='#cfc8bb', sombre='#1f1c1b', rouille='#7a4322', usure=.72)
OS_PAL = {'os': dict(clair='#dccba3', moyen='#ae9364', sombre='#452e1f', dent='#d8c79a', trou='#120d0c', oeil='#7fe0c8', halo='#3fae94', metal=_mr, tissu=dict(base='#4b2f26', use=.9), cuir=dict(base='#4a3222')),
          'mousse': dict(clair='#c2c293', moyen='#858a5c', sombre='#2a2f1c', dent='#cfc58f', trou='#0c100b', oeil='#d9f07a', halo='#8cc152', mousse='#4f6a2c', bout='#6f7a48', metal={**_mr, 'rouille': '#4e5a34', 'usure': .85}, tissu=dict(base='#3e4a34', use=.9), cuir=dict(base='#3d3a24'), lueur=('#5b7f22', '#eaffa8', '#b8f060')),
          'cendre': dict(clair='#8a7d74', moyen='#4d423d', sombre='#17110f', dent='#b8a58a', trou='#0a0605', oeil='#ffb04a', halo='#ff5a1f', sale=1.2, bout='#5a4038', metal={**_mr, 'base': '#4c484a', 'clair': '#a89a90', 'rouille': '#5a2a16'}, tissu=dict(base='#3a2622', use=1.), cuir=dict(base='#33221a'), lueur=('#a63c12', '#ffe0a0', '#ff7a2b'))}
_c = lambda p, **k: {t: {**v, **{a: b[t] if isinstance(b, dict) and t in b else b for a, b in k.items()}} for t, v in p.items()}
OS_GARDE = _c(OS_PAL, tissu={'os': dict(base='#5e1f1a', use=.8), 'mousse': dict(base='#46552f', use=.9), 'cendre': dict(base='#5e2a16', use=.9)})
OS_MAGE = _c(OS_PAL, tissu={'os': dict(base='#34404a', use=.6), 'mousse': dict(base='#39452c', use=.8), 'cendre': dict(base='#3a2826', use=.7)}, tissu2={'os': dict(base='#4d4230', use=.8), 'mousse': dict(base='#5f5a34', use=.8), 'cendre': dict(base='#5c2f1c', use=.8)})
_BE = lambda m, **t: dict(source=(f'bestiaire/Exports/GLB (Godot-Unreal)/{m}.glb', f'bestiaire/Textures/T_{m}_', t))
MODELES = {'imp': _BE('Imp', mousse=(2, None), braise=(1, None), azur=(3, None)),
           'puglin': _BE('Puglin', vert=(1, None), cuivre=(2, None), azur=(3, None), mousse=(1, (38, .72, .92)), **{'or': (1, (-24, 1.05, 1.5))}),
           'squelette': dict(construit=squelette_simple, peint=peint_os, teintes=OS_PAL, lueur=2.5),
           'squelette_guerrier': dict(construit=garde_os, peint=peint_os, teintes=OS_GARDE, lueur=2.5),
           'squelette_mage': dict(construit=necrophore, peint=peint_os, teintes=OS_MAGE, lueur=2.5)}

# ───────────── Orcs, bandit, cultiste
_orc = lambda peau, **k: dict(peau=peau, metal=dict(base='#5d5b58', clair='#c6beb0', sombre='#1a1817', rouille='#6e3a1c', usure=.6), cuir=dict(base='#54371f', clair='#a87a48'), bois=dict(base='#5e4229'), fourrure=dict(base='#4a3626', clair='#9a7c58', sombre='#1a120c'), **k)
_ch = dict(guerre='#e4d8bd', lueur=('#4f7a1f', '#e6ffb0', '#a8e055'), tissu=dict(base='#5c2c1a', use=.8), tissu2=dict(base='#c9b48a', use=.5))
_ba = lambda pay, rod, base, capuche, **k: dict(capuche=capuche, paysan=pay, rodeur=rod, tissu=dict(base=base, use=.6), tissu2=dict(base='#a08a68', use=.8), cuir=dict(base='#4e3320'), metal=dict(base='#74767a', usure=.35), **k)
MODELES |= {
    'orc_guerrier': dict(construit=orc_guerrier, peint=peint_orc, teintes={'vert': _orc(1), 'rouge': _orc(2, crin='#231a18'), 'cendre': _orc(3, crin='#6a6460')}, lueur=1.5),
    'orc_chaman': dict(construit=orc_chaman, peint=peint_orc, teintes={'vert': _orc(1, **_ch), 'rouge': _orc(2, **{**_ch, 'guerre': '#1d1614', 'lueur': ('#a63c12', '#ffe0a0', '#ff7a2b'), 'tissu': dict(base='#2f2a28', use=.6)}), 'cendre': _orc(3, **{**_ch, 'guerre': '#a5281f', 'lueur': ('#2c7f96', '#d8f6ff', '#8fd0ea'), 'tissu': dict(base='#3c4a55', use=.6)})}, lueur=2.),
    'bandit': dict(construit=bandit, peint=peint_bandit, teintes={'sang': _ba('', '', '#6a1d18', '#4a3a2c'), 'mousse': _ba('2_', '2_', '#5c6828', '#3c4a2a', vire=(.80, .88, .66)), 'sable': _ba('3_', '3_', '#8a4a22', '#b08a56', vire=(1.12, 1., .78)), 'azur': _ba('', '3_', '#24566a', '#2f3f4c', vire=(.66, .78, .88), vire2=(.72, .85, 1.))}),
    'cultiste': dict(construit=cultiste, peint=peint_cultiste, teintes={
        'nuit': dict(tissu=dict(base='#2f2a35', use=.4), tissu2=dict(base='#4e191a', use=.4), galon='#a67a34', lueur=('#7a1c14', '#ffd0a0', '#ff5a2a'), ourlet='#141016'),
        'sang': dict(tissu=dict(base='#501713', use=.5), tissu2=dict(base='#2a2024', use=.4), galon='#b98a3c', lueur=('#a63c12', '#ffe8b0', '#ff8a2b'), ourlet='#1a0b0a'),
        'lune': dict(tissu=dict(base='#3d4a56', use=.4), tissu2=dict(base='#c2b490', use=.5), galon='#8f949a', laiton=dict(base='#8c8f94', clair='#eef0f0', sombre='#24272b', rouille='#4a4f55'), lueur=('#2c7f96', '#e8fbff', '#8fd0ea'), ourlet='#171b20')}, lueur=2.5)}

# ───────────── Zombie et momie
MODELES |= {
    'zombie': dict(construit=zombie, peint=peint_zombie, lueur=1.2, teintes={
        'terreux': dict(peau=dict(base='#8d9272', clair='#c3c39a', sombre='#33301f', veine='#4d5a52'), bleu='#5f6b62', bout='#6a5a48', sang='#4a1512', chair='#6e1e18', oeil='#e8e2a8', tissu=dict(base='#6a6450', use=1.), tissu2=dict(base='#443a30', use=1.), fourrure=dict(base='#2a221c', clair='#5c4c3c', sombre='#100c0a')),
        'vase': dict(peau=dict(base='#6d7d4a', clair='#aab86c', sombre='#1f2a18', veine='#2e4a34'), bleu='#46583a', bout='#4c5230', sang='#33200f', chair='#5a2a1c', oeil='#c8f07a', tissu=dict(base='#47502f', use=1.), tissu2=dict(base='#2f3524', use=1.), fourrure=dict(base='#25301c', clair='#56683a', sombre='#0d120a'), ourlet='#141a0d'),
        'livide': dict(peau=dict(base='#a7a49c', clair='#dcd6c6', sombre='#3a3238', veine='#5b4c60'), bleu='#6e6a78', bout='#5a4a50', sang='#5a1614', chair='#7c1f1c', oeil='#bfe4ee', tissu=dict(base='#4c525c', use=1.), tissu2=dict(base='#33302f', use=1.), fourrure=dict(base='#8a857a', clair='#c8c2b2', sombre='#3a3630'))}),
    'momie': dict(construit=momie, peint=peint_momie, lueur=2.5, teintes={
        'lin': dict(lin='#b39a6c', tache='#8a6238', creux='#3a2616', lueur=('#a63c12', '#fff0b8', '#ffb23a'), tissu=dict(base='#a88f62', use=.9), tissu2=dict(base='#7a2a1e', use=.6), email=('#2f6f78', '#8a241c')),
        'azur': dict(lin='#94a09c', tache='#5a7a80', creux='#1f2c33', lueur=('#2c7f96', '#e8fbff', '#8fd0ea'), tissu=dict(base='#7f9290', use=.9), tissu2=dict(base='#1f5268', use=.6), email=('#2a7f9a', '#d9c49a')),
        'nuit': dict(lin='#5c4c44', tache='#6a4030', creux='#150e0c', lueur=('#5b7f22', '#f0ffb8', '#a8e055'), tissu=dict(base='#4c3d36', use=.9), tissu2=dict(base='#2f3a26', use=.6), email=('#5c7a2a', '#1b1510'))})}

# ───────────── Colosses et créatures
MODELES |= {
    'golem': dict(construit=golem, peint=peint_golem, taille=1.38, lueur=2.2, vxo=.008, contraste=.8, teintes={
        'granit': dict(pierre=dict(base='#7a766c', clair='#c9c0ac', sombre='#2a2827', mousse='#5d7434'), lueur=('#2f7f8c', '#d6fbff', '#6fd0dc')),
        'sable': dict(pierre=dict(base='#b08a58', clair='#ecd6a4', sombre='#4a3220', strates='#8a5c34', graine=2), lueur=('#b8741c', '#fff2b8', '#ffb63a'), terre='#7a5a38'),
        'obsidienne': dict(pierre=dict(base='#4d4644', clair='#b5a8a0', sombre='#131011', rug=.55, graine=4), lueur=('#a8380e', '#ffe2a0', '#ff6a1f'), braise='#ff5a1a', terre='#4a2a20')})}
_ly = lambda base, clair, sombre, ventre, bout, oeil, pant: dict(poil=dict(base=base, clair=clair, sombre=sombre), ventre=ventre, bout=bout, oeil=oeil, fourrure=dict(base=base, clair=clair, sombre=sombre), tissu2=dict(base=pant, use=1.), cuir=dict(base='#4a3020'), metal=dict(base='#5d5c5a', rouille='#6e3a1c', usure=.7))
MODELES |= {'lycan': dict(construit=lycan, peint=peint_lycan, taille=1.13, lueur=2.2, teintes={'brun': _ly('#5c4532', '#a58560', '#1d140e', '#b89a72', '#241a14', '#ffb52e', '#3a3f4a'), 'cendre': _ly('#6f7274', '#c9cac4', '#24272a', '#dcd8ca', '#33363a', '#8fd8f0', '#5a3a2a'), 'nuit': _ly('#2b2726', '#6e655e', '#0c0a0a', '#5a4a40', '#120f0f', '#ff4a24', '#3a2624')})}
_de = lambda base, clair, tissu, lueur, laiton: dict(metal=dict(base=base, clair=clair, sombre='#0c0b0d', rouille='#4a1c10', usure=.36, rug=.40), metal2=dict(base='#2a2a2e', clair='#77757a', sombre='#0a0a0c', usure=.3), laiton=laiton, tissu=dict(base=tissu, use=.6), cuir=dict(base='#33211a'), lueur=lueur, ourlet='#120b0a')
MODELES |= {'chevalier_demon': dict(construit=chevalier_demon, peint=peint_demon, taille=1.15, lueur=2.8, teintes={
    'braise': _de('#726a6c', '#dccbbf', '#4a1310', ('#a8380e', '#ffe08a', '#ff5a1a'), dict(base='#8a5a2a', clair='#e8b870')),
    'givre': _de('#6f7a82', '#e6eff2', '#1f3f55', ('#2c7f96', '#f0fdff', '#6fd0ee'), dict(base='#7f868c', clair='#e8eef0', rouille='#4a545a')),
    'fiel': _de('#666b5a', '#cdd1b2', '#26331c', ('#4f7a1f', '#f4ffb8', '#9fe045'), dict(base='#6d6432', clair='#cdbf78'))})}
_na = lambda ecaille, clair, sombre, ventre, motif, nageoire, oeil, lueur, tissu, laiton: dict(ecaille=ecaille, clair=clair, sombre=sombre, ventre=ventre, motif=motif, nageoire=nageoire, oeil=oeil, lueur=lueur, laiton=laiton, tissu=dict(base=tissu, use=.5), cuir=dict(base='#4a3222'), metal2=dict(base='#5a4a3a', clair='#b89a6a', usure=.4))
_or = dict(base='#b08238', clair='#ffe09a', sombre='#3c260e', rouille='#3f6a58', usure=.42)
_ge = lambda peau, bout, tatou, lueur, poil, tissu: dict(peau=peau, bout=bout, tatou=tatou, lueur=lueur, fourrure=poil, tissu=dict(base=tissu, use=.7), cuir=dict(base='#4a3828'), metal=dict(base='#6c747a', clair='#dfe8ea', rouille='#4a4038', usure=.35), bois=dict(base='#54483c'))
MODELES |= {
    'naga': dict(construit=naga, peint=peint_naga, taille=1.12, lueur=2.2, teintes={
        'jade': _na('#4f7a44', '#a9c96a', '#16281c', '#d8c88e', '#22402a', '#b8622c', '#ffc23a', ('#2f8f78', '#e0fff4', '#5fe0c0'), '#561d14', _or),
        'azur': _na('#2f6d80', '#86c4c4', '#0f2430', '#d4cba4', '#173c50', '#c9963f', '#ffe06a', ('#2c7f96', '#e8fbff', '#8fd0ea'), '#22384a', _or),
        'corail': _na('#9a4a2c', '#e8a060', '#30120e', '#e6d2a0', '#541c14', '#2f7f7a', '#c8f07a', ('#b8741c', '#fff2b8', '#ffb63a'), '#23484a', _or)}),
    'givre_geant': dict(construit=givre_geant, peint=peint_geant, taille=1.86, lueur=1.8, vxo=.007, teintes={
        'givre': _ge(dict(base='#6f94a6', clair='#b9d6dc', sombre='#1f3244', veine='#4a6f8a'), '#3f5c74', '#1f3a52', ('#4a9ab8', '#eafbff', '#8fd0ea'), dict(base='#8fa0a6', clair='#eef4f4', sombre='#33424c'), '#34424e'),
        'cendre': _ge(dict(base='#8c8a8c', clair='#d2cec8', sombre='#2c2a32', veine='#5e5a68'), '#4c4a54', '#5a1f1a', ('#5a8fa0', '#f2ffff', '#a8dce8'), dict(base='#6a5a4c', clair='#c2ab8c', sombre='#221a14'), '#5a241c')})}
