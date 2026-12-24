# python tools/planche.py sortie.jpg colonnes largeur image1 image2 ...  (planche-contact légendée)
import sys, os
from PIL import Image, ImageDraw
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [(os.path.basename(f), Image.open(f).convert('RGB')) for f in sys.argv[4:]]
ims = [(n, i.resize((w, i.height * w // i.width), Image.LANCZOS)) for n, i in ims]
h = max(i.height for _, i in ims); rows = -(-len(ims) // cols)
W = Image.new('RGB', (cols * w, rows * h)); d = ImageDraw.Draw(W)
for k, (n, i) in enumerate(ims):
    x, y = k % cols * w, k // cols * h; W.paste(i, (x, y)); d.rectangle((x, y, x + 8 + 7 * len(n), y + 16), fill=(0, 0, 0)); d.text((x + 4, y + 2), n, fill=(255, 220, 120))
W.save(out, quality=88)
