# Musiques : découpe, fondus, boucles calées sur la mesure, couche de percussions synchronisée ; puis catalogue et crédits.
import json
from banc import *
from banc import _vus
from construire import SORTIE, CACHE, opus, json_
from musiques import DOSSIER, PISTES
P = f'{SORTIE}/musique'
# Pièces d'ambiance : jouées une fois, le moteur laisse ensuite respirer le lieu. (titre, début s, durée s, fondu d'entrée, fondu de sortie)
PIECES = {
    'hautebrise': ('Echoes Of Home', 0, 118, .5, 9), 'valdore': ('Reawakening', 0, 122, .5, 9), 'valdore_2': ('Into The Wilds', 0, 112, .3, 9), 'ambrelune': ('Memories Of Stone', 0, 112, .3, 9), 'ambrelune_2': ('Ascending the Vale', 0, 107, .2, 8),
    'fangebrume': ('Shadows and Dust', 14, 118, 3, 9), 'fangebrume_2': ('Myst on the Moor', 0, 104, .2, 9), 'cendrecarlate': ('Chronicle', 64, 116, 4, 9), 'cendrecarlate_2': ('Mystery Bazaar', 0, 112, .3, 9),
    'givrefer': ('Path Through The Mountains', 0, 116, .5, 9), 'givrefer_2': ('Night Vigil', 0, 100, .3, 9), 'obsidienne': ('Balefire', 0, 112, .5, 9), 'nuit': ('Permafrost', 0, 116, .5, 9),
    'village': ('Village Consort', 0, 112, .1, 5), 'village_nuit': ('Midnight Tale', 0, 101, .1, 4), 'capitale': ('Lord of the Land', 0, 105, .2, 7), 'vol': ('Ride The Wind', 32, 122, 2.5, 9),
    'd_mine': ('Descent', 0, 118, .5, 8), 'd_crypte': ('Angevin', 0, 110, .3, 9), 'd_eaux': ('Decoherence', 8, 118, 4, 10), 'd_racines': ('Invocation', 0, 112, .5, 9), 'd_tombeau': ('Return of the Mummy', 0, 108, .2, 8),
    'd_forge': ('Song Of The Forge', 8, 112, 3, 9), 'd_trone': ('Hour Of The Witch', 0, 112, .3, 8), 'd_faille': ('Celestial', 0, 118, 1, 10),
}
# Pièces en boucle : (titre, entrée s, début de boucle s, battements par minute, battements dans la boucle, temps par mesure)
TOURNE = {
    'titre': ('Wayfarer', 0, 60.5, 90, 150, 4),
    'combat_1': ('Clash Defiant', 200.8, 200.8, 170, 288, 4), 'combat_2': ('Corruption', 14.5, 14.5, 160, 224, 4), 'combat_3': ('Five Armies', 38.9, 38.9, 114, 140, 4), 'combat_4': ('Curse of the Scarab', 163.7, 163.7, 190, 224, 4),
    'boss_1': ('Juggernaut', 125.8, 125.8, 125, 160, 4), 'boss_2': ('Goliath', 187.6, 187.6, 360, 560, 7), 'boss_3': ('Hunted', 32.8, 32.8, 140, 146, 4), 'boss_4': ('Balefire', 199, 199, 120, 190, 4),
}
PERCU = ('combat_1', 'combat_2', 'combat_3', 'combat_4', 'boss_1', 'boss_2', 'boss_3', 'boss_4')

def niveau(x, cible=-16):
    """gain vers la sonie visée, mesurée sur la médiane haute des fenêtres de 3 s"""
    n = 3 * SR; s = sorted(sonie(x[i:i + n], 3) for i in range(0, len(x) - n, n)); return limite(x * db(cible - float(np.mean(s[len(s) // 3:]))), -1.5, 5)
def attaques(x):
    m = x.mean(1); N, h = 1024, 240; i = np.arange(N)[None] + h * np.arange((len(m) - N) // h)[:, None]; S = np.log(np.abs(np.fft.rfft(m[i] * np.hanning(N), axis=1)) + 1e-2)
    d = np.maximum(0, np.diff(S, axis=0)); return d.sum(1), d[:, 1:4].sum(1), h / SR          # tout le spectre, graves
def grille(x, bpm, mesure):
    """instant du premier temps fort et netteté de la pulsation (0 = aucune, 0,2 = très nette)"""
    o, g, pas = attaques(x); t = (np.arange(len(o)) + 2.5) * pas; v = o - o.mean(); z = {m: (v * np.exp(-2j * np.pi * t * m * bpm / 60)).sum() for m in (1, 2)}; m = max(z, key=lambda k: abs(z[k])); q = m * bpm / 60; ph = (-np.angle(z[m]) / (2 * np.pi) % 1) / q
    e = g / g.mean() + o / o.mean(); n = mesure * m; f = [e[np.clip(((ph + (k + n * np.arange(int(len(x) / SR * q / n) - 1)) / q) / pas - 2.5).round().astype(int), 0, len(e) - 1)].mean() for k in range(n)]
    return ph + int(np.argmax(f)) / q, abs(z[m]) / np.abs(v).sum()

def percussions(n, bpm, mesure, g):
    """grands tambours, caisse et métal écrits sur la grille du morceau : deux mesures d'appel, deux de réponse, relance toutes les huit"""
    T = 60 / bpm; r = rng(g); gros = [V(P1 + f'drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_{k}') for k in ('ff_1', 'ff_2', 'f_1')]; sec = [V(P1 + f'drums/other/ethnic/giant/sticks/EthnicLargeSticks_hit_{k}') for k in ('f_1', 'f_2', 'mf_1', 'mf_2')]
    peau = [V(P1 + f'drums/tenor/tenor_lower/tenor_{k}') for k in ('ff_1', 'ff_2', 'f_1', 'f_2')]; fer = V('Percussion/BrakeDrum1_Hammer_v2_Sum'); cais = V(P1 + 'drums/bass/bdrum_ff_1')
    dbl = 1 if bpm > 300 else 2 if bpm > 135 else 4; pas = T / dbl; N = mesure * dbl                                    # la croche ou la double selon le tempo
    motif = {7: ('x..x.x.', 'x.x.x.x')}.get(N, ('x..x..x.x..x..x.' * 4, '..x.x..x..x.x.xx' * 4)); y = np.zeros(n + 4 * SR)
    def frappe(s, t, v):
        i = max(0, int((t + r.normal(0, .003)) * SR))
        if i < n: s = s[:4 * SR]; y[i:i + len(s)] += s * db(v + r.normal(0, 1))
    mes = 0
    while (mes + .5) * mesure * T < n / SR:
        base = mes * mesure * T; fin = mes % 8 == 7
        for k in range(N):
            t = base + k * pas; a = motif[mes % 4 // 2]; fort = k == 0
            if a[k] == 'x' and not (fin and k >= N // 2): frappe(gros[r.integers(3)], t, 0 if fort else -4 - 2 * (k % 2))
            if fort: frappe(cais, t, -3)
            if motif[1][k] == 'x' and mes % 2: frappe(sec[r.integers(4)], t, -9)
            if (dbl > 1 and k % dbl == dbl // 2) or (k + mes) % 5 == 0: frappe(peau[r.integers(4)], t, -13)
            if fin and k >= N // 2: frappe(peau[r.integers(4)], t, -9 + 6 * (k - N / 2) / N * 2); frappe(sec[r.integers(4)], t, -9 + 6 * (k - N / 2) / N * 2)
            if k == N // 2 and mes % 4 == 3: frappe(fer, t, -12)
        mes += 1
    y[: 4 * SR] += y[n:]; return y[:n]                                              # la queue des derniers coups revient au début de la boucle

def musique(noms):
    os.makedirs(P, exist_ok=True); f = f'{CACHE}/musique.json'; cat = json.load(open(f, encoding='utf8')) if os.path.exists(f) else {}
    for nom, (titre, a, d, fa, fb) in PIECES.items():
        if noms and nom not in noms: continue
        x = lit(f'{DOSSIER}/{titre}.mp3', 2, a, d); x = niveau(fondus(x, fa, fb)); opus(f'{P}/{nom}.ogg', x, 48, True)
        cat[nom] = {'titre': titre, 'vol': 0, 'dur': round(len(x) / SR, 2)}; print(nom, titre, f'{len(x) / SR:.0f} s', os.path.getsize(f'{P}/{nom}.ogg') // 1024, 'Ko', flush=True)
    for nom, (titre, e, a, bpm, temps, mesure) in TOURNE.items():
        if noms and nom not in noms: continue
        L = int(round(temps * 60 / bpm * SR)); c = int((1.5 if nom == 'titre' else .12) * SR); x = lit(f'{DOSSIER}/{titre}.mp3', 2); q, conf = grille(x[int(a * SR):int(a * SR) + L], bpm, mesure)
        i = int(a * SR); j = i + int(round(q * SR)) if e else i; k = int(e * SR) if e != a else j                       # la boucle commence sur un premier temps
        ref = x[j:j + SR].mean(1); w = int(.012 * SR); zone = x[j + L - w:j + L + SR + w].mean(1); cc = np.array([np.dot(ref, zone[s:s + SR]) for s in range(2 * w)]); L += int(np.argmax(cc)) - w     # recalage fin au échantillon près
        rho = cc.max() / np.sqrt((ref ** 2).sum() * (zone[int(np.argmax(cc)):][:SR] ** 2).sum())
        y = x[k:j + L].copy(); u = np.linspace(0, np.pi / 2, c)[:, None]; y[-c:] = y[-c:] * np.cos(u) + x[j - c:j] * np.sin(u); y = niveau(y); d = (j - k) / SR; pre = int(.1 * SR)
        z = fondus(np.concatenate([y, y[j - k:j - k + pre]]), .004 if k == j else .5, .001); opus(f'{P}/{nom}.ogg', z, 50, True)
        cat[nom] = {'titre': titre, 'vol': 0, 'dur': round(len(y) / SR, 2), 'd': round(d, 6), 'f': round(d + L / SR, 6), 'bpm': bpm}; print(nom, titre, f'boucle {L / SR:.3f} s, couture {rho:.2f}, grille {conf:.2f}', os.path.getsize(f'{P}/{nom}.ogg') // 1024, 'Ko', flush=True)
        if nom in PERCU:
            # une phrase de tambours qui tombe juste dans la boucle : 16 à 28 mesures si leur nombre divise celui du morceau, sinon toute la longueur
            M_ = temps // mesure; ph = next((m for m in (24, 28, 20, 16) if temps % mesure == 0 and M_ % m == 0), 0); n = L * ph / M_ if ph else L
            _vus.clear(); t = niveau(percussions(int(round(n)), 60 * temps * SR / L, mesure, len(nom) + int(bpm)), -15); opus(f'{P}/{nom}_tambours.ogg', np.concatenate([t, t[:pre]]), 36, True)
            cat[nom]['tambours'] = round(n / SR, 6); json_('src-tambours', sorted(_vus)); print(f'   tambours {n / SR:.1f} s', os.path.getsize(f'{P}/{nom}_tambours.ogg') // 1024, 'Ko', flush=True)
        json.dump(cat, open(f, 'w', encoding='utf8'), ensure_ascii=False)
    json.dump(cat, open(f, 'w', encoding='utf8'), ensure_ascii=False)


# ───────────── Crédits et catalogue
CC0, BY = 'CC0 1.0', 'CC BY 4.0'
MIROIR = 'https://github.com/Robj1925/free-sfx-library'
ORIGINES = [
    ('audio-meta/', 'Oculus Audio Pack 01', 'Oculus VR, LLC', BY, 'https://github.com/facebookincubator/Meta-open-sound', '« Oculus Audio Pack 01 » by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0. Sons découpés, mélangés et traités.'),
    ('audio-vsco/', 'VSCO 2: Community Edition', 'Sam Gossner, Versilian Studios', CC0, 'https://github.com/sgossner/VSCO-2-CE', None),
    ('audio-sfx/kenney_impactsounds', 'Impact Sounds', 'Kenney (kenney.nl)', CC0, MIROIR, None), ('audio-sfx/kenney_interfacesounds', 'Interface Sounds', 'Kenney (kenney.nl)', CC0, MIROIR, None),
    ('audio-sfx/kenney_rpgaudio', 'RPG Audio', 'Kenney (kenney.nl)', CC0, MIROIR, None), ('audio-sfx/kenney_casinoaudio', 'Casino Audio', 'Kenney (kenney.nl)', CC0, MIROIR, None),
    ('audio-sfx/Micro Pack', 'Micro Packs (Kitchen Knives, Organic Wooshes)', 'Ben Burnes', CC0, MIROIR, None), ('audio-sfx/redeclipse', 'Red Eclipse, ambiances', 'garsipal', CC0, MIROIR, None),
    ('audio-sfx/beast_or_animal', 'beast_or_animal', 'collection lavender.pet', CC0, MIROIR, None), ('audio-sfx/', 'Packs CC0 numérotés (RPG, creature, breaking, wood-metal, mud, water-slime, bang…)', 'rubberduck, collection lavender.pet', CC0, MIROIR, None),
]
def catalogue(_):
    J = lambda n: json.load(open(f'{CACHE}/{n}.json', encoding='utf8')); mus = J('musique')
    json.dump({'sons': J('sons'), 'boucles': J('boucles'), 'musiques': mus}, open(f'{SORTIE}/sons.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    src, fic = {**J('src-sons'), **{'boucles/' + k: v for k, v in J('src-boucles').items()}, 'musique/*_tambours': J('src-tambours')}, {}
    def origine(s): return next(o[1] for o in ORIGINES if s.startswith(o[0]))
    det = {}
    for k, v in src.items(): det[k] = sorted({f'{origine(s)} : {os.path.basename(s)}' for s in v}) or ['synthèse originale']
    for m, d in mus.items():
        aut, lien = PISTES[d['titre']]; page = 'www.scottbuckley.com.au' if 'Buckley' in aut else 'incompetech.com'
        fic[f'musique/{m}.ogg'] = {'titre': d['titre'], 'auteur': aut, 'licence': BY, 'source': lien, 'modification': 'extrait, fondus, niveau ; boucle calée' if 'f' in d else 'extrait, fondus, niveau'}
    tit = lambda a: sorted({d['titre'] for d in mus.values() if a in PISTES[d['titre']][0]})
    attributions = [f"« {t} » by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au" for t in tit('Buckley')] + [f"« {t} » Kevin MacLeod (incompetech.com), Licensed under Creative Commons: By Attribution 4.0, http://creativecommons.org/licenses/by/4.0/" for t in tit('MacLeod')] + [ORIGINES[0][5]]
    packs = [dict(titre=o[1], auteur=o[2], licence=o[3], source=o[4]) for o in ORIGINES if any(origine(s) == o[1] for v in src.values() for s in v)]
    json.dump({'attributions': attributions, 'packs': packs, 'musiques': fic, 'sons': det}, open(f'{SORTIE}/credits.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, F in os.walk(SORTIE) for f in F); print(len(J('sons')), 'sons,', len(J('boucles')), 'boucles,', len(mus), 'musiques,', f'{tot / 1048576:.1f} Mo')
