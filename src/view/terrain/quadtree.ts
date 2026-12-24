// Niveaux de détail du sol et de l'eau (CDLOD) : un quadtree choisit des carreaux de 16 × 16 mailles, de 6 m (maille 37,5 cm) à 1536 m.
// Le shader de sommets fond chaque niveau dans le suivant avant sa frontière : ni fissure, ni saut. Aucune dépendance à three : testable dans Node.

export const MAILLES = 16;                     // mailles par côté de carreau
export const PAS0 = 0.375;                     // m entre deux sommets au niveau le plus fin
export const NIVEAUX = 9;
export const DEBUT_FONDU = 0.76;               // part de la portée d'un niveau où commence le fondu vers le suivant
const C0 = MAILLES * PAS0, DEMI = 6144, MONDE = 3072;   // le sol dessiné déborde le monde (±3072) jusqu'à ±6144

/** Portée d'un niveau en multiples de la taille de son nœud. En dessous de 2,8 un sommet pourrait sortir du fondu : fissures. */
export const PORTEE_MIN = 2.8;

/** Bornes d'altitude par carreau et par niveau. `vide` marque les carreaux sans rien à dessiner (min > max). */
export class Bornes {
  readonly min: Float32Array[] = []; readonly max: Float32Array[] = [];
  /** lire(i, j) de la grille n × n couvrant ±3072 ; NaN = rien ici */
  constructor(g: ArrayLike<number>, n: number, readonly dehors: [number, number] | null) {
    const c = 2 * MONDE / C0, p = 2 * MONDE / (n - 1), a = new Float32Array(c * c).fill(1e9), b = new Float32Array(c * c).fill(-1e9);
    for (let j = 0; j < c; j++) {
      const j0 = Math.floor(j * C0 / p), j1 = Math.min(n - 1, Math.ceil((j + 1) * C0 / p));
      for (let i = 0; i < c; i++) {
        const i0 = Math.floor(i * C0 / p), i1 = Math.min(n - 1, Math.ceil((i + 1) * C0 / p));
        let lo = 1e9, hi = -1e9;
        for (let y = j0; y <= j1; y++) for (let x = i0, k = y * n + i0; x <= i1; x++, k++) { const h = g[k]; if (h < lo) lo = h; if (h > hi) hi = h; }
        a[j * c + i] = lo; b[j * c + i] = hi;
      }
    }
    this.min.push(a); this.max.push(b);
    for (let l = 1, m = c; l <= NIVEAUX; l++, m >>= 1) {
      const q = m >> 1, A = new Float32Array(q * q), B = new Float32Array(q * q), pa = this.min[l - 1], pb = this.max[l - 1];
      for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) {
        const k = 2 * j * m + 2 * i;
        A[j * q + i] = Math.min(pa[k], pa[k + 1], pa[k + m], pa[k + m + 1]); B[j * q + i] = Math.max(pb[k], pb[k + 1], pb[k + m], pb[k + m + 1]);
      }
      this.min.push(A); this.max.push(B);
    }
  }
}

export class Selection {
  /** par carreau : x, z du coin, maille */
  readonly data: Float32Array; n = 0;
  private ox = 0; private oz = 0; private h2 = 0; private k = 4; private rayon = 0; private plans: ArrayLike<number> | null = null;
  constructor(private bornes: Bornes, readonly max = 4096, private marge = 0) { this.data = new Float32Array(max * 3); }

  /**
   * ox, oz : œil ; haut : hauteur de l'œil au-dessus du sol ; k : portée d'un niveau (≥ PORTEE_MIN) ;
   * plans : 6 plans [nx, ny, nz, d] normales vers l'intérieur (rien = pas de tri) ; rayon : au-delà, rien n'est dessiné.
   */
  choisir(ox: number, oz: number, haut: number, k: number, plans: ArrayLike<number> | null, rayon = 1e9) {
    this.n = 0; this.ox = ox; this.oz = oz; this.h2 = haut * haut; this.k = Math.max(k, PORTEE_MIN); this.plans = plans; this.rayon = rayon;
    const s = C0 * 2 ** NIVEAUX;                 // racines : nœuds de 3072 m
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) this.noeud(NIVEAUX, -DEMI + i * s, -DEMI + j * s);
    return this.n;
  }
  private distance2(x: number, z: number, s: number) {
    const dx = Math.max(x - this.ox, this.ox - x - s, 0), dz = Math.max(z - this.oz, this.oz - z - s, 0);
    return dx * dx + dz * dz + this.h2;
  }
  /** nœud de niveau l ≥ 1, taille C0·2^l, fait de 4 carreaux de maille PAS0·2^(l-1) */
  private noeud(l: number, x: number, z: number) {
    const s = C0 * 2 ** l;
    if (!this.visible(l, x, z, s)) return;
    const d = s / 2, r = l > 1 ? this.k * d : 0, a = this.ox > x + d ? 1 : 0, b = this.oz > z + d ? 1 : 0;   // du plus proche au plus lointain
    for (let q = 0; q < 4; q++) {
      const cx = x + (((q & 1) ^ a) ? d : 0), cz = z + (((q >> 1) ^ b) ? d : 0);
      if (l > 1 && this.distance2(cx, cz, d) < r * r) this.noeud(l - 1, cx, cz);
      else if (this.n < this.max && this.visible(l - 1, cx, cz, d)) { const o = this.n++ * 3; this.data[o] = cx; this.data[o + 1] = cz; this.data[o + 2] = d / MAILLES; }
    }
  }
  private visible(l: number, x: number, z: number, s: number) {
    let lo: number, hi: number;
    if (x >= -MONDE && z >= -MONDE && x < MONDE && z < MONDE) {
      const c = 2 * MONDE / s, k = Math.floor((z + MONDE) / s) * c + Math.floor((x + MONDE) / s);
      lo = this.bornes.min[l][k]; hi = this.bornes.max[l][k];
    } else { if (!this.bornes.dehors) return false; [lo, hi] = this.bornes.dehors; }
    if (lo > hi) return false;
    lo -= this.marge; hi += this.marge;
    if (this.rayon < 1e8 && this.distance2(x, z, s) - this.h2 > this.rayon * this.rayon) return false;
    const p = this.plans;
    if (p) for (let i = 0; i < 24; i += 4) {
      const X = p[i] > 0 ? x + s : x, Y = p[i + 1] > 0 ? hi : lo, Z = p[i + 2] > 0 ? z + s : z;
      if (p[i] * X + p[i + 1] * Y + p[i + 2] * Z + p[i + 3] < 0) return false;
    }
    return true;
  }
}
