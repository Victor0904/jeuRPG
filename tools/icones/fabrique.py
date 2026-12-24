"""FABRIQUE DES ATLAS : python tools/icones/fabrique.py          (relançable à tout moment ; ne repeint que ce qui a changé)
Avant, si des modèles d'armes, d'armures ou d'objets ont changé : blender -b --factory-startup -P tools/icones/rendu3d.py -- armes|armures|objets [filtre]
Écrit dans public/assets/icones : atlas-N.webp (2048×2048), atlas.json, touche.webp (capuchon étirable), logo.webp et credits.json (auteurs des symboles).
Une clé du jeu sans recette reçoit une icône composée d'après son nom, et elle est signalée ; un rendu 3D absent arrête tout."""
import sys, os, json, hashlib, subprocess, time, unicodedata, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from multiprocessing import Pool
import peintre as P, voir, logo
from recettes import RECETTES

SORTIE = os.path.join(P.RACINE, 'public', 'assets', 'icones'); CACHE = os.path.join(P.RACINE, 'assets-src', 'rendus', 'icones-cache')
T, CASE, JEU = 2048, 128, 2                                               # côté d'atlas (T de src/ui/icons.ts), côté d'une icône, marge autour

# ───────────── secours : nouvelle capacité sans recette → symbole d'après les mots du nom, matière d'après l'école
MOTS = {'morsure croc mord gueule': 'bestial-fangs', 'griffe lacer serre': 'triple-scratches', 'poing coup frapp cogn': 'fist', 'seisme sol tremble pietin': 'earth-crack', 'charge rue bond': 'charging-bull', 'fleche tir trait carreau': 'arrow-flights',
        'boule orbe sphere': 'burning-dot', 'pluie averse': 'heavy-rain', 'cri hurle chant rugi': 'shouting', 'bouclier garde rempart': 'checked-shield', 'soin guer regen': 'health-increase', 'invo appel lev': 'raise-skeleton', 'toile piege': 'spider-web',
        'poison venin spore': 'poison-bottle', 'eclair foudre orage': 'lightning-tree', 'gel glace givre': 'snowflake-2', 'feu flamme braise brul': 'small-fire', 'sang saign': 'droplets', 'ombre nuit': 'shadow-grasp', 'temps heure sablier': 'hourglass',
        'racine ronce epine': 'thorny-vine', 'saut vol aile': 'feathered-wing', 'lame epee taille tranch': 'broadsword', 'oeil regard': 'semi-closed-eye', 'coeur vie': 'hearts', 'pas course vitesse': 'walking-boot'}
ECOLE = {'physique': ('physique:halo', 'acier', 'crossed-swords'), 'feu': ('feu:flammes', 'flamme', 'small-fire'), 'givre': ('givre:cristal', 'glace', 'snowflake-2'), 'arcane': ('arcane:volute', 'arcane', 'crystal-shine'), 'ombre': ('ombre:fumee', 'ombre', 'shadow-grasp'),
         'sacre': ('sacre:rayons', 'lumiere', 'sun'), 'nature': ('nature:halo', 'feuille', 'three-leaves'), 'sang': ('sang:halo', 'sang', 'droplets'), 'foudre': ('foudre:pluie', 'foudre', 'lightning-tree'), 'temps': ('temps:runes', 'temps', 'hourglass')}
def secours(c):
    n = ''.join(x for x in unicodedata.normalize('NFD', (c['nom'] + ' ' + c['cle']).lower()) if not unicodedata.combining(x)); f, m, s = ECOLE[c['ecole'] or 'physique']
    for mots, sym in MOTS.items():
        if any(re.search(r'\b' + w, n) for w in mots.split()): s = sym; break
    return f'{f}; {s} {m} s1.1; +poussiere'

# ───────────── peinture avec cache : l'empreinte couvre la recette, le peintre, les masques et les rendus utilisés
_peintre = open(os.path.join(P.ICI, 'peintre.py'), 'rb').read()
def empreinte(cle, rec):
    h = hashlib.sha1(_peintre + f'{cle}|{rec}|{CASE}'.encode())
    for q in rec.split(';')[1:]:
        s = (q.split() or ['+'])[0]
        if s[0] == '+' or s.startswith('texte/'): continue
        if s[0] == '@': F = [os.path.join(P.RENDUS, s[1:] + '.png')] + ([os.path.join(P.RENDUS, s[1:].replace('.neutre', '.masque') + '.png')] if s.endswith('.neutre') else [])
        else: F = [os.path.join(P.SRC, 'masques', P.chemin(s).replace('/', '__') + '.png')]
        for f in F: h.update(open(f, 'rb').read())
    return h.hexdigest()[:20]
def cellule(a):
    """(clé, recette) → icône finale, RGB ou RVBA, ou gris pour un masque de teinte"""
    cle, rec = a; f = os.path.join(CACHE, empreinte(cle, rec) + '.png')
    if os.path.exists(f): return np.asarray(Image.open(f))
    if cle.startswith('teinte/'): im = cv2.resize(P.teinte(rec), (CASE // 2,) * 2, interpolation=cv2.INTER_AREA)
    else:
        im = P.peindre(rec, cle); k = 96 / im.shape[0] if cle[:7] in ('manette', 'touche/') else CASE / max(im.shape[:2])
        if im.shape[2] == 4: x = im.astype('f4'); x[..., :3] *= x[..., 3:] / 255; x = cv2.resize(x, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); x[..., :3] /= np.maximum(x[..., 3:], 1) / 255; im = np.clip(x + .5, 0, 255).astype('u1')
        else: x = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype('f4'); im = np.clip(x + (x - cv2.GaussianBlur(x, (0, 0), .8)) * .45, 0, 255).astype('u1')
    Image.fromarray(im).save(f + '.tmp', 'PNG'); os.replace(f + '.tmp', f); return im

def range_(cases):
    """rayonnages : [(clé, image)] → pages d'images 2048² et {clé: case}"""
    pages, table = [], {}; x = y = haut = 0
    transp = lambda im: im.ndim == 2 or im.shape[2] == 4                   # les masques de teinte finissent la page transparente
    for cle, im in sorted(cases, key=lambda c: (transp(c[1]), -c[1].shape[0], c[0])):
        rgba = transp(im); h, l = im.shape[:2]; m = JEU
        if not pages or pages[-1][1] != rgba or y + max(haut, h + 2 * m) > T: pages.append((np.zeros((T, T, 4 if rgba else 3), 'u1'), rgba)); x = y = haut = 0
        if x + l + 2 * m > T: x, y, haut = 0, y + haut, 0
        if y + h + 2 * m > T: pages.append((np.zeros((T, T, 4 if rgba else 3), 'u1'), rgba)); x = y = haut = 0
        q = np.dstack([im] * 3 + [np.full_like(im, 255)]) if im.ndim == 2 else im; pages[-1][0][y:y + h + 2 * m, x:x + l + 2 * m] = cv2.copyMakeBorder(q, m, m, m, m, cv2.BORDER_REPLICATE)
        table[cle] = dict(a=len(pages) - 1, x=x + m, y=y + m, w=l, h=h); x += l + 2 * m; haut = max(haut, h + 2 * m)
    return [p for p, _ in pages], table

def main():
    sys.stdout.reconfigure(encoding='utf8'); t0 = time.time(); os.makedirs(SORTIE, exist_ok=True); os.makedirs(CACHE, exist_ok=True)
    cles = json.loads(subprocess.run(['npx', 'tsx', 'tools/icones/cles.ts'], cwd=P.RACINE, capture_output=True, text=True, encoding='utf8', check=True, shell=os.name == 'nt').stdout)
    auto = {c['cle']: secours(c) for c in cles if c['cle'] not in RECETTES}; toutes = {**RECETTES, **auto}
    for k in auto: print('  icône composée d’office, à choisir à la main dans recettes.py :', k, '→', auto[k])
    def but(k):
        while toutes[k][0] == '=': k = toutes[k][1:]
        return k
    vraies = {k: v for k, v in toutes.items() if v[0] != '=' and k != 'touche/vierge'}; vraies.update({'teinte/' + k[7:]: v for k, v in vraies.items() if k.startswith('neutre/')})
    voir.masques(list(vraies.values()) + [toutes['touche/vierge']])
    absents = sorted({q.split()[0][1:] for v in vraies.values() for q in v.split(';')[1:] if q.strip()[:1] == '@' and not os.path.exists(os.path.join(P.RENDUS, q.split()[0][1:] + '.png'))})
    if absents: sys.exit('Rendus 3D absents, lancer rendu3d.py : ' + ' '.join(absents))
    with Pool(6) as p: ims = p.map(cellule, list(vraies.items()), 4)
    pages, table = range_(list(zip(vraies, ims)))
    for k, v in toutes.items():
        if v[0] == '=': table[k] = table[but(k)]
    manque = [c['cle'] for c in cles if c['cle'] not in table]; assert not manque, manque
    for i, p in enumerate(pages): Image.fromarray(p).save(os.path.join(SORTIE, f'atlas-{i}.webp'), quality=85, method=6)
    for f in os.listdir(SORTIE):
        if (m := re.fullmatch(r'atlas-(\d+)\.webp', f)) and int(m[1]) >= len(pages): os.remove(os.path.join(SORTIE, f))
    json.dump(dict(sorted(table.items())), open(os.path.join(SORTIE, 'atlas.json'), 'w', encoding='utf8'), separators=(',', ':'))
    Image.fromarray(cv2.resize(P.peindre(toutes['touche/vierge'], 'touche/vierge')[4:252, 4:252], (96, 96), interpolation=cv2.INTER_AREA)).save(os.path.join(SORTIE, 'touche.webp'), quality=92)
    fl = os.path.join(SORTIE, 'logo.webp'); date = os.path.getmtime
    if not os.path.exists(fl) or date(fl) < max(date(os.path.join(P.ICI, f)) for f in ('logo.py', 'peintre.py')): logo.logo(fl)
    # auteurs des symboles réellement utilisés (CC BY 3.0 : la mention est obligatoire)
    noms = sorted({P.chemin(q.split()[0]) for v in vraies.values() for q in v.split(';')[1:] if q.strip() and q.strip()[0] not in '+@' and q.split()[0][:6] not in ('texte/', 'maison')}); par = {}
    for n in noms: a, s = n.split('/'); par.setdefault(a, []).append(s)
    json.dump(dict(source='https://game-icons.net', licence='CC BY 3.0', auteurs=par), open(os.path.join(SORTIE, 'credits.json'), 'w', encoding='utf8'), indent=1)
    poids = sum(os.path.getsize(os.path.join(SORTIE, f)) for f in os.listdir(SORTIE)) / 1e6
    print(f'{len(cles)} clés demandées, toutes couvertes ; {len(table)} clés, {len(vraies)} images, {len(pages)} atlas, {poids:.1f} Mo, {len(noms)} symboles de {len(par)} auteurs, {time.time() - t0:.0f} s')
if __name__ == '__main__': main()
