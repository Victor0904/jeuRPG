# Registre des sons et accès aux sources. Chaque source chargée pendant une recette est notée pour les crédits.
import glob, hashlib, re, functools, tempfile
from dsp import *

BIB = {'sfx': 'audio-sfx', 'meta': 'audio-meta/ogg', 'vsco': 'audio-vsco'}
SONS, _vus = {}, set()
@functools.lru_cache(None)
def _index():
    d = {}
    for b in ('sfx', 'meta'):
        for f in glob.glob(f'{SRC}/{BIB[b]}/**/*.*', recursive=True):
            if f[-4:] in ('.ogg', '.wav', '.mp3', 'flac'): d.setdefault(os.path.basename(f).rsplit('.', 1)[0], f)
    return d
@functools.lru_cache(400)
def _lu(f, canaux):
    c = os.path.join(tempfile.gettempdir(), 'ambrelune-audio', hashlib.md5(f'{f}{canaux}'.encode()).hexdigest() + '.npy')       # décodage gardé d'un essai à l'autre
    if not os.path.exists(c): os.makedirs(os.path.dirname(c), exist_ok=True); np.save(c, lit(f, canaux).astype(np.float32))
    return np.load(c).astype(np.float64)
def _prend(f, canaux):
    _vus.add(os.path.relpath(f, SRC).replace('\\', '/')); return _lu(f, canaux)
def A(nom, r=1, st=False, brut=False):
    """son des bibliothèques d'effets, silences retirés, éventuellement ralenti (r<1) ou accéléré"""
    x = _prend(_index()[nom], 2 if st else 1); x = x if brut else rogne(x); return vitesse(norme(x, 0), r)
def M(nom, k=1, r=1, st=False, brut=False): return A(f'{nom}_OS_{k:02d}', r, st, brut)
def F(nom, ks): return [M(nom, k) for k in ks]
def V(chemin, r=1, st=False):
    x = _prend(f'{SRC}/{BIB["vsco"]}/{chemin}.wav', 2 if st else 1); return vitesse(norme(rogne(x), 0), r)
P1 = 'VSCO 1 Percussion/'

# ───────────── Orchestre (VSCO 2 CE) : la note enregistrée la plus proche, transposée
_N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
_I = {'harpe': ('Strings/Harp/KSHarp_*', 0, None), 'violons': ('Strings/Violin Section/susVib/*_v{v}', 1, (1, 2)), 'tremolo': ('Strings/Violin Section/Trem/*_v{v}', 1, (1, 2)),
      'altos': ('Strings/Viola Section/susvib/*_v{v}_1', 1, (1, 2)), 'violoncelles': ('Strings/Cello Section/susvib/*_v{v}_1', 1, (1, 3)), 'spic': ('Strings/Cello Section/spic/*_v{v}_RR1', 1, (1, 2)),
      'contrebasse': ('Strings/Solo Contrabass/SusVib/*_v{v}_rr1', 1, (1, 3)), 'cor': ('Brass/F Horn/sus/*_v{v}_1', 1, (1, 3)), 'trompette': ('Brass/Trumpet/sus/*_v{v}_rr1', 1, (1, 3)),
      'trombone': ('Brass/Tenor Trombone/sus/*_v{v}_1', 1, (1, 2)), 'tuba': ('Brass/Tuba/sus/*_v{v}_rr1_Mid', 1, (1, 3)), 'flute': ('Woodwinds/Flute/susvib/*_v1_1', 1, None),
      'glock': ('Percussion/Glock/*', 1, None), 'cloches': ('Percussion/TB_hit_*', 1, None)}
def midi(n):
    """'C4' = 60 ; '#' et 'b' admis"""
    if not isinstance(n, str): return n
    m = re.match(r'([A-G])([#b]?)(-?\d)', n); return _N[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
@functools.lru_cache(None)
def _notes(inst, v):
    motif, oct_, vs = _I[inst]; fs = glob.glob(f'{SRC}/audio-vsco/{motif.format(v=vs[v] if vs else 0)}.wav'); L = []
    for f in fs:
        m = re.search(r'_([A-G]#?)(-?\d)[_.]', os.path.basename(f).replace('_f.', '_mf.'))
        if m: L.append((midi(m[1] + m[2]) + 12 * oct_, f))
    return L
def note(inst, n, dur, fort=1, relache=.35, attaque=0, st=True):
    n = midi(n); base, f = min(_notes(inst, fort), key=lambda p: abs(p[0] - n)); x = vitesse(rogne(_prend(f, 2 if st else 1), -45), 2 ** ((n - base) / 12))
    x = norme(cale(x, min(len(x), int((dur + relache) * SR))), 0); return fondus(x, max(.002, attaque), relache)
def accord(inst, notes, dur, g=0, **k): return mixe(*[(note(inst, n, dur, **k), 0, g, (i / max(1, len(notes) - 1) - .5) * .9) for i, n in enumerate(notes)])

# ───────────── Générateurs partagés par les recettes
def nappe_f(x, *pts, exp=1): return x * (env(len(x), pts, exp) if x.ndim == 1 else env(len(x), pts, exp)[:, None])
def sub(f0, f1, dur, exp=1.6, c=.6): return nappe_f(osc(glisse(f0, f1, dur, c)), (0, 0), (.005, 1), (dur, 0), exp=exp)
def bouffee(dur, f0, f1, g, larg=.8, attaque=.03, pente=-2, exp=1.8):
    """souffle dont la couleur glisse de f0 à f1"""
    x = spectral(bruit(dur, pente, g), bande(lambda t: f0 * (f1 / f0) ** np.clip(t / dur, 0, 1), larg)); return norme(nappe_f(x, (0, 0), (attaque, 1), (dur, 0), exp=exp), 0)
def etincelles(dur, n, f0, f1, g, long=.25, pente=1, partiels=((1, 1, 1), (2.4, .35, .5), (3.9, .18, .3))):
    r = rng(g); return mixe(*[(cloche(f0 * (f1 / f0) ** r.uniform(), long * r.uniform(.6, 1.4), partiels, g + k), dur * r.uniform() ** pente, r.uniform(-14, -3)) for k in range(n)])
def fm(f, ratio, indice, dur, dec=5): t = t_(dur); return np.sin(2 * np.pi * f * t + indice * np.exp(-t * dec / dur) * np.sin(2 * np.pi * f * ratio * t)) * np.exp(-t * dec / dur)
def crepite(dur, dens, g, f=2500, dec=0):
    """crépitement de braises : impulsions filtrées"""
    r = rng(g); n = int(dur * SR); x = np.zeros(n); k = r.integers(0, n, int(dur * dens)); x[k] = r.normal(0, 1, len(k)) * r.uniform(.1, 1, len(k)) ** 3; x = filtre(x, f * .5, f * 3, 1)
    return norme(x * (np.exp(-np.arange(n) / SR * dec) if dec else 1), 0)
def electrique(dur, g, dec=6, f=1800):
    """arc électrique : bruit et bourdon hachés par une enveloppe aléatoire"""
    r = rng(g); n = int(dur * SR); m = int(dur * 220) + 2; e = np.interp(np.arange(n), np.linspace(0, n, m), r.uniform(0, 1, m) ** 4 * (r.uniform(0, 1, m) > .25)); t = np.arange(n) / SR
    b = filtre(bruit(dur, 0, g), f, 14000); z = osc(105 + 30 * np.interp(np.arange(n), np.linspace(0, n, m), r.normal(0, 1, m)), forme='scie') * .5
    return norme(sature((b * 3 + filtre(z, 500)) * e * np.exp(-t * dec / dur), 1.6), 0)
def claque(g, dur=.35):
    """claquement de foudre : quelques fronts très raides"""
    r = rng(g); n = int(dur * SR); x = np.zeros(n)
    for k in range(7): i = int(r.uniform(0, .05) ** 1.3 * SR); d = int(r.uniform(.008, .05) * SR); x[i:i + d] += r.normal(0, 1, d) * np.exp(-np.arange(d) / d * 5) * r.uniform(.4, 1)
    return norme(filtre(sature(x, 2.5), 180), 0)
def gronde(dur, g, f=70, larg=.8): return norme(spectral(bruit(dur, -6, g), bande(f, larg)), 0)
def inverse(x): return x[::-1].copy()
def chuchote(dur, g): return norme(ton(coupe(filtre(M('VOXWhsp_WhispersCreepy'), 300), .2 + g % 5 * .8, .2 + g % 5 * .8 + dur / .82), .82), 0)
def eclats(g, r=1.5, dur=.6): return coupe(filtre(A(f'bfh1_glass_falling_0{1 + g % 4}', r), 1800), 0, dur)
R = reverbe

# ───────────── Registre
def son(nom, variantes, vol=0, bus='effets', prio=2, h=.05, max=4, gap=.03, st=False, dist=None, cible=-16, long=3, banque=None, tourne=False):
    """vol : niveau dans le mixage (dB) ; prio 0..5 ; h : variation de hauteur ; max : voix simultanées ; gap : intervalle mini (s) ; dist : portée (m) ; long : durée maxi (s) ; tourne : boucle"""
    out = []
    for x in variantes if isinstance(variantes, list) else [variantes]:
        x = ste(x) if st else (x if x.ndim == 1 else x.mean(1)); x = filtre(x, bas=28)
        if not tourne: x = rogne(x, -48, queue=.08); x = coupe(x, 0, long) if len(x) > long * SR else x
        s = sonie(x); m = s - 6 - sonie(filtre(x, bas=220, ordre=3))                # présence hors des graves : le son doit passer sur de petites enceintes
        if m > 0: x = eq(x, (20, -m * 1.1), (150, -m * 1.1), (420, 0))
        x = limite(x * db(cible - sonie(x)), -2.5); out.append(x if tourne else fondus(x, .001, .03))
    assert nom not in SONS, nom
    SONS[nom] = dict(x=out, vol=vol, bus=bus, prio=prio, h=h, max=max, gap=gap, dist=dist, st=st, tourne=tourne, banque=banque, sources=sorted(_vus)); _vus.clear()
