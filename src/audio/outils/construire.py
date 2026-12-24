# Construit public/assets/audio : banques d'effets, boucles d'ambiance, catalogue sons.json et credits.json.
#   python src/audio/outils/musiques.py            télécharge les musiques (une fois)
#   python src/audio/outils/construire.py sons     recettes → banques (en parallèle, une minute environ sur machine libre)
#   python src/audio/outils/construire.py boucles  ambiances
#   python src/audio/outils/construire.py musique  découpe, boucles, couche de percussions
#   python src/audio/outils/construire.py catalogue
import sys, json, pickle, importlib, tempfile, multiprocessing as mp
from banc import *
SORTIE = os.path.join(RACINE, 'public', 'assets', 'audio'); CACHE = os.path.join(tempfile.gettempdir(), 'ambrelune-audio')
DEBIT = {'corps': 64, 'magie': 52, 'monde': 64, 'voix': 40, 'boss': 48, 'loin': 36, 'jingles': 80}
def opus(f, x, kbps, musique=False): ecrit(f, x, ['-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', *(['-frame_duration', '60'] if musique else [])])
def range_(nom, module, s): return 'boss' if nom.startswith('boss_') and s['bus'] == 'voix' else 'jingles' if s['st'] else 'loin' if nom.startswith('loin_') else module
def recette(m):
    importlib.import_module('recettes_' + m); pickle.dump(SONS, open(f'{CACHE}/sons-{m}.pkl', 'wb')); return m, len(SONS)
def json_(nom, d): open(f'{CACHE}/{nom}.json', 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False))

def sons(mods):
    with mp.Pool(4) as p:                                                              # « sons monde » ne refait que cette famille, « sons rien » ne fait qu'encoder
        for r in p.imap_unordered(recette, [m for m in mods or ['corps', 'magie', 'voix', 'monde'] if m != 'rien']): print(*r, flush=True)
    B, cat, src = {}, {}, {}
    for m in ('corps', 'magie', 'voix', 'monde'):
        for nom, s in pickle.load(open(f'{CACHE}/sons-{m}.pkl', 'rb')).items(): B.setdefault(range_(nom, m, s), []).append((nom, s))
    for b, L in B.items():
        st = b == 'jingles'; P, t = [], 0
        def pose(x): nonlocal t; P.append(ste(x) if st else x); t += len(x)
        vide = np.zeros(int(.06 * SR)); pose(vide)
        for nom, s in L:
            v = []
            for x in s['x']:
                if s['tourne']: x_ = x; pose(x[-int(.06 * SR):])                      # amorce et queue continues autour de la boucle : la couture reste propre après compression
                else: pose(vide[: int(.012 * SR)])
                v.append([round(t / SR, 6), round(len(x) / SR, 6)]); pose(x); pose(x[:int(.06 * SR)] if s['tourne'] else vide)
            e = {'b': b, 'v': v, 'vol': s['vol'], 'bus': s['bus'], 'prio': s['prio'], 'h': s['h'], 'max': s['max'], 'gap': s['gap']}
            if s['dist']: e['dist'] = s['dist']
            if s['tourne']: e['tourne'] = 1
            cat[nom] = e; src[nom] = s['sources']
        opus(f'{SORTIE}/banque-{b}.ogg', np.concatenate(P), DEBIT[b]); print(b, len(L), f'{t / SR:.0f} s', os.path.getsize(f'{SORTIE}/banque-{b}.ogg') // 1024, 'Ko', flush=True)
    json_('sons', cat); json_('src-sons', src)

def boucles(_):
    from boucles import BOUCLES
    os.makedirs(f'{SORTIE}/boucles', exist_ok=True); cat, src = {}, {}; pre = int(.1 * SR)
    for nom, d in BOUCLES.items():
        x = d['x']; opus(f'{SORTIE}/boucles/{nom}.ogg', np.concatenate([x[-pre:], x, x[:pre]]), 52)
        y, n = lit(f'{SORTIE}/boucles/{nom}.ogg', 2), len(x); k = np.arange(int(.03 * SR), int(.17 * SR)); d_ = k[np.argmin(np.abs(y[k] - y[k + n]).sum(1) + np.abs(y[k - 1] - y[k + n - 1]).sum(1))]   # après compression, on boucle là où les deux passages coïncident le mieux
        cat[nom] = {'d': round(d_ / SR, 6), 'f': round((d_ + n) / SR, 6), 'vol': d['vol']}; src[nom] = d['sources']
    json_('boucles', cat); json_('src-boucles', src); print(len(cat), 'boucles', sum(os.path.getsize(f'{SORTIE}/boucles/{n}.ogg') for n in cat) // 1024, 'Ko')

if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
    if sys.argv[1] in ('musique', 'catalogue'): import partition; getattr(partition, sys.argv[1])(sys.argv[2:])
    else: globals()[sys.argv[1]](sys.argv[2:])
