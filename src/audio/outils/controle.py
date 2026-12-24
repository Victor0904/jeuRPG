"""Contrôle objectif des fichiers livrés, relus après compression : niveaux, écrêtage, durée, attaque, coutures, poids, crédits.
   python src/audio/outils/controle.py          bilan et anomalies (code 1 s'il y en a)"""
import sys, json, re, subprocess
from dsp import *
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'public', 'assets', 'audio'); C = json.load(open(f'{A}/sons.json', encoding='utf8')); K = json.load(open(f'{A}/credits.json', encoding='utf8')); soucis = []
def souci(*a): soucis.append(' '.join(map(str, a)))
def dbfs(v): return 20 * np.log10(max(1e-9, float(v)))
def crete(x):
    """crête vraie, suréchantillonnée quatre fois par transformée de Fourier"""
    n = len(x); X = np.fft.rfft(x, axis=0); Z = np.zeros((2 * n + 1, *x.shape[1:]), complex); Z[:len(X)] = X; return np.abs(np.fft.irfft(Z, 4 * n, axis=0)).max() * 4
def plat(x): x = np.abs(ste(x)); h = x.max(); r = (x >= h * .9999) & (h > .98); return int((r[1:] & r[:-1] & (np.roll(r, 1, 0)[:-1])).sum())
def aigu(x): m = ste(x).mean(1); return dbfs(np.sqrt((filtre(m, 220) ** 2).mean())) - dbfs(np.sqrt((m ** 2).mean()))
def attaque(x): m = np.abs(ste(x)).max(1); return int(np.argmax(m > m.max() * .1)) / SR * 1000
def saut(a, b): return float(np.abs(a - b).max())

def sons():
    B = {b: lit(f'{A}/banque-{b}.ogg', 2 if b == 'jingles' else 1) for b in {s['b'] for s in C['sons'].values()}}; L = []
    for nom, s in C['sons'].items():
        for k, (d, n) in enumerate(s['v']):
            x = B[s['b']][int(d * SR):int((d + n) * SR)]; q = f'{nom}/{k}'
            if len(x) < .015 * SR: souci(q, 'trop court'); continue
            c, l, a = dbfs(crete(x)), float(np.max(sonie(x))), attaque(x); L.append((nom, c, l, a, n, l + s['vol']))
            if c > .5: souci(q, f'crête vraie {c:.1f} dB')
            if plat(x): souci(q, 'écrêté')
            if not (-24 if n > .05 else -27) < l < -13: souci(q, f'niveau {l:.1f}')
            if abs(x.mean()) > .01: souci(q, 'composante continue')
            if aigu(x) < -16: souci(q, f'inaudible sur petites enceintes ({aigu(x):.0f} dB au-dessus de 220 Hz)')
            if nom.startswith('ui_') and a > 45: souci(q, f'attaque lente {a:.0f} ms')
            if re.match('touche_|mat_|parade|critique|blocage|pas_[a-z]+$|impact_', nom) and a > 60: souci(q, f'attaque lente {a:.0f} ms')
            if n > 9: souci(q, f'long {n:.1f} s')
            if s.get('tourne'):
                i, j = int(d * SR), int((d + n) * SR); pas = np.abs(np.diff(x, axis=0)).max(); e = saut(B[s['b']][j - 1], B[s['b']][i])
                if e > pas * 1.3 + .003: souci(q, f'couture {e:.3f} contre {pas:.3f}')
    N = np.array([l[1:] for l in L]); print(f'{len(C["sons"])} sons, {len(L)} variantes : crête max {N[:, 0].max():.1f} dB, niveau {N[:, 1].min():.1f} à {N[:, 1].max():.1f} (médiane {np.median(N[:, 1]):.1f}) LUFS, durée {N[:, 3].min():.2f} à {N[:, 3].max():.1f} s')
    m = {}
    for l in L: m.setdefault(l[0], []).append(l[5])
    m = sorted((float(np.mean(v)), k) for k, v in m.items()); print('dans le jeu, du plus fort au plus discret :', ', '.join(f'{k} {v:.0f}' for v, k in m[::-1][:14]), '…', ', '.join(f'{k} {v:.0f}' for v, k in m[:10]))
def longue(f, d=None, fin=None):
    x = lit(f, 2); y = x if d is None else x[int(d * SR):int(fin * SR)]; r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8').stderr.split('Summary')[-1]
    I, P = float(re.search(r'I:\s+(-?[\d.]+)', r)[1]), float(re.search(r'Peak:\s+(-?[\d.]+)', r)[1]); return x, y, I, P
def boucles():
    N = []
    for nom, b in C['boucles'].items():
        x, y, I, P = longue(f'{A}/boucles/{nom}.ogg', b['d'], b['f']); i, j = int(b['d'] * SR), int(b['f'] * SR); w = int(.05 * SR); N.append((I, P)); pas = np.abs(np.diff(y, axis=0)).max(); e = saut(x[j - 1], x[i]); r = np.array([np.sqrt((y[k:k + SR // 2] ** 2).mean()) for k in range(0, len(y) - SR // 2, SR // 2)])
        if P > 0: souci('boucle', nom, f'crête {P}')
        if not -26 < I < -15: souci('boucle', nom, f'niveau {I}')
        if e > pas * 1.3 + .003: souci('boucle', nom, f'couture {e:.3f} contre {pas:.3f}')
        if abs(dbfs(np.sqrt((x[i:i + w] ** 2).mean())) - dbfs(np.sqrt((x[j:j + w] ** 2).mean()))) > 2.5: souci('boucle', nom, 'le début et la fin ne se recouvrent pas')
        if dbfs(r.max()) - dbfs(np.median(r)) > 9: souci('boucle', nom, 'un accident se remarquera à chaque tour')
    print(len(N), 'ambiances : niveau', min(N)[0], 'à', max(N)[0], 'LUFS, crête max', max(n[1] for n in N))
def musiques():
    N = []
    for nom, m in C['musiques'].items():
        for f in [nom] + ([nom + '_tambours'] if m.get('tambours') else []):
            x, y, I, P = longue(f'{A}/musique/{f}.ogg'); N.append((I, P)); t = f != nom
            if P > .5: souci('musique', f, f'crête {P}')
            if not (-22 if t else -18.5) < I < -13: souci('musique', f, f'niveau {I}')
            if t and abs(m['f'] - m['d'] - round((m['f'] - m['d']) / m['tambours']) * m['tambours']) > .002: souci('musique', f, 'les tambours ne tombent pas juste dans la boucle')
            if (m.get('tambours', 0) if t else m.get('f', m['dur'])) > len(x) / SR: souci('musique', f, 'fichier plus court que la fiche')
            if not t and not m.get('f') and np.sqrt((x[-SR // 10:] ** 2).mean()) > .003: souci('musique', f, 'fin coupée net')
            if m.get('f') and not t:
                i, j, w = int(m['d'] * SR), int(m['f'] * SR), int(.03 * SR)
                if len(x) - j > w and np.corrcoef(x[i:i + w, 0], x[j:j + w, 0])[0, 1] < .5: souci('musique', f, 'couture infidèle')
    print(len(N), 'fichiers de musique : niveau', min(N)[0], 'à', max(N)[0], 'LUFS, crête max', max(n[1] for n in N))
def dossier():
    F = [os.path.relpath(os.path.join(r, f), A).replace('\\', '/') for r, _, g in os.walk(A) for f in g]; t = sum(os.path.getsize(f'{A}/{f}') for f in F) / 1e6; print(len(F), 'fichiers,', f'{t:.1f} Mo'); cite = json.dumps(K, ensure_ascii=False)
    if t > 35: souci(f'poids {t:.1f} Mo')
    for f in F:
        n = f.rsplit('/', 1)[-1][:-4]
        if f.endswith('.ogg') and not f.startswith('banque') and not n.endswith('_tambours') and f'"boucles/{n}"' not in cite and f not in cite: souci(f, 'sans crédit')
    for n in C['sons']:
        if f'"{n}"' not in cite: souci(n, 'sans crédit')
dossier(); sons(); boucles(); musiques()
print('\n'.join(['—', *soucis]) if soucis else 'aucune anomalie'); sys.exit(bool(soucis))
