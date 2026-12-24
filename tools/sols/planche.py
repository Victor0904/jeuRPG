"""Planche de contrôle : chaque sol répété 2 × 2 (raccords visibles) -> captures/terrain/sols/planche.png"""
import os, sys
from PIL import Image
T = os.path.join(os.path.dirname(__file__), '..', '..', 'captures', 'terrain', 'sols')
noms = sys.argv[1:] or ['herbe', 'automne', 'vase', 'sable', 'neige', 'basalte', 'roche', 'terre', 'pave']
c = 3 if len(noms) > 2 else len(noms); t = 640 if len(noms) > 2 else 900
P = Image.new('RGB', (c * t, -(-len(noms) // c) * t))
for i, n in enumerate(noms):
    im = Image.open(os.path.join(T, n + '_c.png')).resize((t // 2, t // 2), Image.LANCZOS)
    for a in (0, 1):
        for b in (0, 1): P.paste(im, (i % c * t + a * t // 2, i // c * t + b * t // 2))
P.save(os.path.join(T, 'planche.png'))
