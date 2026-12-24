# Boîte à outils sonore hors ligne : numpy pour le calcul, ffmpeg pour lire et écrire. Mono = [n], stéréo = [n, 2], 48 kHz, flottants.
import os, subprocess, functools
import numpy as np
SR = 48000
RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SRC = os.path.join(RACINE, 'assets-src')

# ───────────── Fichiers
def lit(chemin, canaux=1, debut=0, duree=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(debut)] + (['-t', str(duree)] if duree else []) + ['-i', chemin, '-f', 'f32le', '-ac', str(canaux), '-ar', str(SR), '-']
    x = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    return x if canaux == 1 else x.reshape(-1, canaux)
def ecrit(chemin, x, args):
    x = np.asarray(x, np.float32); ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', *args, chemin], input=x.tobytes(), check=True)

# ───────────── Bases
db = lambda d: 10 ** (d / 20)
def t_(dur): return np.arange(int(dur * SR)) / SR
def rng(g): return np.random.default_rng(g)
def cale(x, n):
    if len(x) >= n: return x[:n]
    return np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])
def ste(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def mixe(*pistes, dur=None):
    """pistes : (signal, départ s, gain dB[, panoramique -1..1])"""
    L = [(p[0], int(p[1] * SR), db(p[2]), p[3] if len(p) > 3 else 0) for p in pistes]
    n = int(dur * SR) if dur else max(len(x) + d for x, d, *_ in L)
    st = any(x.ndim == 2 or pan for x, _, _, pan in L); y = np.zeros((n, 2) if st else n)
    for x, d, g, pan in L:
        x = x[: max(0, n - d)]
        if st: x = ste(x) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 2 ** .5
        y[d:d + len(x)] += x * g
    return y
def env(n, pts, exp=1):
    """enveloppe par points (temps s, valeur), courbée par exp"""
    p = np.array(pts, float); return np.interp(np.arange(n) / SR, p[:, 0], p[:, 1]) ** exp
def fondus(x, a=.002, b=.02):
    x = x.copy(); na, nb = min(int(a * SR), len(x)), min(int(b * SR), len(x)); f = lambda r: r if x.ndim == 1 else r[:, None]
    if na: x[:na] *= f(np.sin(np.linspace(0, np.pi / 2, na)) ** 2)
    if nb: x[-nb:] *= f(np.cos(np.linspace(0, np.pi / 2, nb)) ** 2)
    return x
def rogne(x, seuil=-50, avant=.003, queue=.03):
    """retire les silences de tête et de queue (seuil sous la crête)"""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); k = np.flatnonzero(m > m.max() * db(seuil))
    if not len(k): return x
    return fondus(x[max(0, k[0] - int(avant * SR)): min(len(x), k[-1] + int(queue * SR))], min(avant, .002), queue)
def coupe(x, a, b): return fondus(x[int(a * SR):int(b * SR)], .004 if a else .001, (b - a) * .35)
def norme(x, crete=-1): return x * (db(crete) / max(1e-9, np.abs(x).max()))
def par_canal(f):
    @functools.wraps(f)
    def g(x, *a, **k): return f(x, *a, **k) if x.ndim == 1 else np.stack([f(x[:, i], *a, **k) for i in range(x.shape[1])], 1)
    return g

# ───────────── Filtres (domaine fréquentiel, phase nulle : hors ligne, c'est sans défaut)
@par_canal
def filtre(x, bas=0, haut=0, ordre=2):
    n = len(x); m = n + 2048; f = np.fft.rfftfreq(m, 1 / SR); g = np.ones_like(f)
    if bas: g /= np.sqrt(1 + (bas / np.maximum(f, 1e-3)) ** (2 * ordre))
    if haut: g /= np.sqrt(1 + (f / haut) ** (2 * ordre))
    return np.fft.irfft(np.fft.rfft(x, m) * g, m)[:n]
@par_canal
def eq(x, *pts):
    """courbe de gain : (Hz, dB)… interpolée en fréquence logarithmique"""
    n = len(x); m = n + 2048; f = np.maximum(np.fft.rfftfreq(m, 1 / SR), 1); p = np.array(pts, float)
    return np.fft.irfft(np.fft.rfft(x, m) * 10 ** (np.interp(np.log(f), np.log(p[:, 0]), p[:, 1]) / 20), m)[:n]
@par_canal
def spectral(x, gain, N=2048):
    """filtre variable : gain(t [T,1] en s, f [1,F] en Hz) → amplitude"""
    h = N // 4; w = np.hanning(N + 1)[:N]; y = np.concatenate([np.zeros(N), x, np.zeros(N)]); T = (len(y) - N) // h + 1
    i = np.arange(N)[None] + h * np.arange(T)[:, None]; S = np.fft.rfft(y[i] * w, axis=1)
    S *= gain((np.arange(T)[:, None] * h - N / 2) / SR, np.fft.rfftfreq(N, 1 / SR)[None])
    z = np.fft.irfft(S, N, axis=1) * w; out = np.zeros(len(y)); np.add.at(out, i, z)
    return out[N:N + len(x)] / 1.5
def bande(fc, largeur):
    """cloche en octaves autour de fc(t) : à donner à spectral()"""
    F = fc if callable(fc) else (lambda t: fc); L = largeur if callable(largeur) else (lambda t: largeur)
    return lambda t, f: np.exp(-.5 * (np.log2(np.maximum(f, 1) / F(t)) / L(t)) ** 2)
def suit(x, ms=15):
    """enveloppe lissée d'un signal"""
    e = np.abs(x) if x.ndim == 1 else np.abs(x).mean(1); k = max(1, int(ms / 1000 * SR)); c = np.cumsum(np.concatenate([np.zeros(k), e, np.zeros(k)]))
    return ((c[k:] - c[:-k]) / k)[k // 2: k // 2 + len(e)]

# ───────────── Sources
def bruit(dur, pente=0, g=0, stereo=False):
    """bruit coloré : pente en dB par octave (0 blanc, -3 rose, -6 brun)"""
    if stereo: return np.stack([bruit(dur, pente, g), bruit(dur, pente, g + 9973)], 1)
    n = int(dur * SR); X = np.fft.rfft(rng(g).standard_normal(n)); f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20)
    y = np.fft.irfft(X * (f / 1000) ** (pente / 6.02), n); return y / (y.std() * 4)
def osc(f, dur=None, forme='sin', phase=0):
    """oscillateur : f en Hz, nombre ou tableau (glissé). scie et carré à bande limitée par sommation"""
    f = np.full(int(dur * SR), float(f)) if np.isscalar(f) else np.asarray(f, float); p = 2 * np.pi * np.cumsum(f) / SR + phase
    if forme == 'sin': return np.sin(p)
    y = np.zeros_like(p); fm = f.max()
    for k in range(1, min(60, int(SR / 2.2 / fm)) + 1, 1 if forme == 'scie' else 2): y += np.sin(k * p) / k
    return y * .6
def glisse(a, b, dur, courbe=1):
    u = np.linspace(0, 1, int(dur * SR)) ** courbe; return a * (b / a) ** u
def cloche(f, dur, partiels=((1, 1, 1), (2.0, .6, .75), (2.76, .5, .55), (4.07, .3, .4), (5.4, .25, .3), (6.8, .15, .2)), g=0):
    """partiels : (rapport, amplitude, durée relative)"""
    t = t_(dur); r = rng(g); return sum(a * np.sin(2 * np.pi * f * k * t + r.uniform(0, 6.28)) * np.exp(-t * 6 / (dur * d)) for k, a, d in partiels) * np.minimum(1, t / .001)
def corde(f, dur, eclat=.5, amort=.996, g=0):
    """corde pincée (Karplus-Strong), calculée période par période"""
    P = int(SR / f); r = rng(g); b = filtre(r.uniform(-1, 1, P * 4), haut=2000 + 9000 * eclat)[P:2 * P]; out = [b]
    for _ in range(int(dur * f)): b = amort * .5 * (b + np.roll(b, 1)); out.append(b)
    y = fondus(np.concatenate(out)[: int(dur * SR)], 0, dur * .4); return y / (np.abs(y).max() + 1e-9)
def choeur(notes, dur, voyelle='a', g=0, attaque=.4, relache=.8, haut=5200):
    """nappe vocale : scies désaccordées, vibrato, formants"""
    F = {'a': ((730, 0), (1090, -4), (2440, -14), (3300, -20)), 'o': ((480, 0), (820, -5), (2400, -22), (3200, -28)), 'ou': ((320, 0), (700, -10), (2300, -30), (3100, -36))}[voyelle]
    r = rng(g); t = t_(dur); y = np.zeros((len(t), 2))
    for f in notes:
        for v in range(5):
            fv = f * 2 ** (r.normal(0, .09) / 12) * (1 + .006 * np.sin(2 * np.pi * (4.7 + r.uniform(0, 1)) * t + r.uniform(0, 6)) * np.minimum(1, t / .5))
            pan = r.uniform(-.8, .8); y += (osc(fv, forme='scie', phase=r.uniform(0, 6)))[:, None] * np.array([1 - pan, 1 + pan]) / 2
    y += bruit(dur, -3, g + 1, True) * .25
    form = lambda t, f: sum(10 ** (d / 20) * np.exp(-.5 * ((f - c) / (70 + c * .06)) ** 2) for c, d in F) + .012 * (f < haut)
    y = spectral(y, form); e = np.minimum(1, t / attaque) * np.minimum(1, (dur - t) / relache); return y / np.abs(y).max() * (e ** 1.3)[:, None]

# ───────────── Transformations
@par_canal
def vitesse(x, r):
    """hauteur et durée ensemble, comme une bande : r = 0.5 → une octave plus bas, deux fois plus long"""
    if abs(r - 1) < 1e-4: return x
    if r > 1: x = filtre(x, haut=.45 * SR / r, ordre=6)
    n = int(len(x) / r); p = np.arange(n) * r; i = np.clip(p.astype(int), 1, max(1, len(x) - 3)); u = p - i
    a, b, c, d = x[i - 1], x[i], x[np.minimum(i + 1, len(x) - 1)], x[np.minimum(i + 2, len(x) - 1)]
    return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))        # Hermite
@par_canal
def etire(x, r, N=2048):
    """durée × r sans changer la hauteur (vocodeur de phase)"""
    h = N // 4; w = np.hanning(N + 1)[:N]; y = np.concatenate([np.zeros(N), x, np.zeros(N + h)]); pas = np.arange(0, (len(y) - N - h) / h - 1, 1 / r)
    i = np.arange(N)[None] + h * np.arange((len(y) - N) // h)[:, None]; S = np.fft.rfft(y[i] * w, axis=1); om = 2 * np.pi * h * np.arange(N // 2 + 1) / N
    ph = np.angle(S[0]); out = np.zeros(len(pas) * h + N)
    for k, p in enumerate(pas):
        a = int(p); u = p - a; m = (1 - u) * np.abs(S[a]) + u * np.abs(S[a + 1]); out[k * h:k * h + N] += np.fft.irfft(m * np.exp(1j * ph), N) * w
        d = np.angle(S[a + 1]) - np.angle(S[a]) - om; ph = ph + om + d - 2 * np.pi * np.round(d / (2 * np.pi))
    n = int(len(x) * r); y = cale(out[int(N * r):], n); return y * np.sqrt((x ** 2).mean() / max(1e-12, (y ** 2).mean()))
def ton(x, r): return etire(vitesse(x, r), r)
def sature(x, g=2): return np.tanh(x * g) / np.tanh(g)
def convolue(a, b):
    n = len(a) + len(b) - 1; m = 1 << int(np.ceil(np.log2(n)))
    if a.ndim == 1 and b.ndim == 1: return np.fft.irfft(np.fft.rfft(a, m) * np.fft.rfft(b, m), m)[:n]
    a, b = ste(a), ste(b); return np.stack([convolue(a[:, i], b[:, i]) for i in range(2)], 1)
@functools.lru_cache(None)
def salle(dur=1.5, clair=6000, g=1, pre=.012):
    """réponse impulsionnelle stéréo : réflexions puis queue dont les aigus meurent plus vite"""
    x = bruit(dur, -1, g, True); y = spectral(x, lambda t, f: 10 ** (-3 * np.maximum(t, 0) / dur * (1 + np.maximum(f, 50) / clair)))
    r = rng(g); e = np.zeros((int(.09 * SR), 2))
    for k in range(14): e[int(r.uniform(.004, .085) * SR), k % 2] = r.choice([-1, 1]) * r.uniform(.3, 1)
    y = mixe((y, 0, 0), (e, 0, -3)); y /= np.sqrt((y ** 2).sum(0).mean()); return np.concatenate([np.zeros((int(pre * SR), 2)), y])
def reverbe(x, dur=1.5, humide=-10, clair=6000, g=1, mono=None):
    mono = x.ndim == 1 if mono is None else mono; y = convolue(ste(x), salle(dur, clair, g)); r = np.sqrt((ste(x) ** 2).mean() / max(1e-12, (y[:len(x)] ** 2).mean()))
    z = mixe((ste(x), 0, 0), (y * r, 0, humide)); return z.mean(1) if mono else z
def grains(sources, dur, densite, g=0, hauteur=(.8, 1.3), vol=(-12, 0), enveloppe=None, pan=0):
    """pluie de petits sons : densite par seconde, enveloppe(t) = probabilité relative"""
    r = rng(g); L = []
    for _ in range(int(dur * densite)):
        t = r.uniform(0, dur)
        if enveloppe and r.uniform() > enveloppe(t): continue
        L.append((vitesse(sources[r.integers(len(sources))], r.uniform(*hauteur)), t, r.uniform(*vol), r.uniform(-pan, pan) if pan else 0))
    return mixe(*L) if L else np.zeros(int(dur * SR))
def boucle(x, fondu=1.5):
    """boucle sans couture : la fin se fond dans le début (puissance constante)"""
    n = int(fondu * SR); u = np.linspace(0, np.pi / 2, n); u = u if x.ndim == 1 else u[:, None]
    y = x[:-n].copy(); y[:n] = y[:n] * np.sin(u) + x[-n:] * np.cos(u); return y

# ───────────── Mesures (pondération K, UIT-R BS.1770)
@functools.lru_cache(8)
def _poids(m):
    f = np.fft.rfftfreq(m, 1 / SR); z = np.exp(-2j * np.pi * f / SR); H = lambda b, a: (b[0] + b[1] * z + b[2] * z * z) / (1 + a[0] * z + a[1] * z * z)
    return np.abs(H((1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, .73248077421585)) * H((1, -2, 1), (-1.99004745483398, .99007225036621)))
def sonie(x, fen=.2):
    """sonie maximale (LUFS) sur une fenêtre glissante de `fen` s"""
    x = ste(x) if x.ndim == 2 else x[:, None]; m = 1 << int(np.ceil(np.log2(len(x) + 4096))); e = np.zeros(len(x))
    for c in range(x.shape[1]): e += np.fft.irfft(np.fft.rfft(x[:, c], m) * _poids(m), m)[:len(x)] ** 2
    k = int(fen * SR); c = np.cumsum(np.concatenate([[0], e, np.zeros(k)])); return -.691 + 10 * np.log10(max(1e-12, (c[k:] - c[:-k]).max() / k))
def limite(x, plafond=-1.5, ms=4):
    """limiteur à anticipation"""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); g = np.minimum(1, db(plafond) / np.maximum(m, 1e-9)); w = 1 << int(np.log2(2 * ms / 1000 * SR))
    if g.min() >= 1: return x
    q = np.pad(g, w, constant_values=1); k = 1
    while k < w: q[:-k] = np.minimum(q[:-k], q[k:]); k *= 2                 # minimum sur les w échantillons qui suivent
    c = np.cumsum(np.concatenate([[0], q])); s = np.minimum(((c[w:] - c[:-w]) / w)[1:len(m) + 1], g); return x * (s if x.ndim == 1 else s[:, None])

# ───────────── Images : spectrogramme pour vérifier à l'œil ce qu'on ne peut pas écouter
def image(sons, chemin, larg=300, haut=150, col=6):
    from PIL import Image, ImageDraw
    L = list(sons.items()); im = Image.new('RGB', (col * larg, -(-len(L) // col) * (haut + 14)), (16, 14, 12)); d = ImageDraw.Draw(im)
    for k, (nom, x) in enumerate(L):
        m = x if x.ndim == 1 else x.mean(1); N = 1024; h = max(64, len(m) // (larg - 6)); m = np.pad(m, N // 2); T = (len(m) - N) // h + 1
        S = np.abs(np.fft.rfft(m[np.arange(N)[None] + h * np.arange(T)[:, None]] * np.hanning(N), axis=1)); f = np.geomspace(40, 20000, haut); b = np.clip((f / SR * N).astype(int), 0, N // 2)
        A = np.clip((20 * np.log10(S[:, b] + 1e-6) - 20 * np.log10(S.max() + 1e-6) + 70) / 70, 0, 1).T[::-1]; rgb = np.stack([A ** .7, A ** 1.5, np.clip(A * 2 - 1, 0, 1) ** 2 + .15 * A], 2)
        X, Y = (k % col) * larg, k // col * (haut + 14); im.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (X, Y + 14)); d.text((X + 2, Y + 1), f'{nom} {len(x) / SR:.2f}s', fill=(230, 210, 170))
    im.save(chemin)
