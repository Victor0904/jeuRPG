# Biche : la peau du cerf, plus petite et sans bois.
import betes_cerf as cerf
from betes_cerf import couleurs, clips, TEINTES
K = .37
def construire(B): cerf.construire(B, K, False)
def relief(T): return cerf.relief(T, K)
FICHE = dict(cerf.FICHE, height=1.52, allures={'marche': 1.05, 'course': 4.9})
