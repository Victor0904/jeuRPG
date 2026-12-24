// Quatre niveaux de qualité, choix automatique au premier lancement, résolution dynamique et mesure du temps GPU.
import * as THREE from 'three';
import type { Quality, QualityLevel } from './types';

export const QUALITES: Record<QualityLevel, Quality> = {
  basse: { level: 'basse', pixelRatio: 0.75, shadowSize: 1024, cascades: 2, shadowDist: 70, viewDist: 1400, grass: 0.25, grassDist: 35, trees: 0.6, ssao: false, bloom: true, godrays: false, reflections: false, particles: 0.3, lights: 4 },
  moyenne: { level: 'moyenne', pixelRatio: 1, shadowSize: 1536, cascades: 3, shadowDist: 130, viewDist: 2600, grass: 0.5, grassDist: 60, trees: 0.8, ssao: true, bloom: true, godrays: true, reflections: false, particles: 0.55, lights: 8 },
  haute: { level: 'haute', pixelRatio: 1, shadowSize: 2048, cascades: 4, shadowDist: 230, viewDist: 4200, grass: 0.8, grassDist: 90, trees: 1, ssao: true, bloom: true, godrays: true, reflections: true, particles: 0.8, lights: 12 },
  ultra: { level: 'ultra', pixelRatio: 1, shadowSize: 2048, cascades: 4, shadowDist: 340, viewDist: 6500, grass: 1, grassDist: 130, trees: 1, ssao: true, bloom: true, godrays: true, reflections: true, particles: 1, lights: 16 },
};
export const NIVEAUX: QualityLevel[] = ['basse', 'moyenne', 'haute', 'ultra'];

/** ms = temps du banc d'essai ci-dessous (indépendant de l'écran) ; pixels = taille de l'affichage. Une RTX 5070 le fait en 0,5 ms environ. */
export function niveauPour(ms: number, pixels: number): QualityLevel {
  const charge = ms * Math.max(0.6, pixels / (1920 * 1080));
  return charge < 1.8 ? 'ultra' : charge < 4 ? 'haute' : charge < 10 ? 'moyenne' : 'basse';
}

const BANC = 1024;
/** Mesure la carte graphique avec un calcul fixe (bruit sur 1024²), puis choisit un niveau. Environ 100 ms, pendant le chargement. */
export async function detecter(renderer: THREE.WebGLRenderer, pixels: number): Promise<{ niveau: QualityLevel; ms: number }> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const rt = new THREE.WebGLRenderTarget(BANC, BANC, { type: THREE.HalfFloatType, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float t;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      void main(){ float a = 0.; vec2 p = v*8.+t; for (int i=0;i<160;i++){ p = mat2(.8,.6,-.6,.8)*p*1.03+.1; a += h(floor(p))*sin(p.x+a); } gl_FragColor = vec4(a); }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), cam = new THREE.OrthographicCamera(), px = new Uint16Array(4);
  quad.frustumCulled = false;
  const finir = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, px);   // force l'attente du GPU
  const tour = (n: number) => {
    renderer.setRenderTarget(rt);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { mat.uniforms.t.value += 0.37; renderer.render(quad, cam); }
    finir();
    return performance.now() - t0;
  };
  await renderer.compileAsync(quad, cam);
  tour(4);                                       // réveille le GPU, sorti de veille
  let ms = Infinity;
  // l'écart entre 10 et 2 dessins retire le coût fixe de la lecture
  for (let i = 0; i < 4; i++) { const a = tour(2), b = tour(10); ms = Math.min(ms, Math.max(0.05, (b - a) / 8)); }
  renderer.setRenderTarget(null);
  rt.dispose(); mat.dispose(); quad.geometry.dispose();
  return { niveau: niveauPour(ms, pixels), ms };
}

// ───────────── Résolution dynamique
const PAS = [1, 0.92, 0.84, 0.75, 0.67, 0.58, 0.5], FENETRE = 45;
/** en dessous, l'image serait floue sans que le gain le justifie */
export const PLANCHER: Record<QualityLevel, number> = { basse: 0.5, moyenne: 0.58, haute: 0.75, ultra: 0.75 };
/** Médiane des dernières mesures : vingt images ratées d'affilée (compilation, envoi de texture, ramasse-miettes) ne la bougent pas. */
class Mediane {
  n = 0; private t = new Float32Array(FENETRE); private tri = new Float32Array(FENETRE);
  ajoute(v: number) { this.t[this.n++ % FENETRE] = v; }
  get pleine() { return this.n >= FENETRE; }
  get valeur() { this.tri.set(this.t); return this.tri.sort()[FENETRE >> 1]; }
}
/**
 * Choisit l'échelle de rendu pour tenir la cadence, d'après la médiane des trois derniers quarts de seconde. Descend d'un ou deux pas ; si la descente n'a presque rien
 * rapporté (scène dominée par la géométrie, carte prise par un autre programme), rend la netteté et n'essaie plus pendant un moment. Remonte d'un coup à
 * l'échelle que la carte peut tenir ; une remontée ratée double l'attente avant la suivante : l'image ne « respire » pas.
 */
export class Resolution {
  i = 0; budget: number; min: number;
  private gpu = new Mediane(); private cadence = new Mediane(); private repos = 0; private calme = 0; private attente = 0.5; private essai = 0; private vaine = 0; private avant: { i: number; ms: number } | null = null;
  /** budget : ms de GPU visées par image ; min : échelle plancher */
  constructor(budget = 13, min = 0.5) { this.budget = budget; this.min = min; }
  get echelle() { return Math.max(this.min, PAS[this.i]); }
  /** gpuMs = dernière mesure de la carte (0 : pas de nouvelle mesure, ou mesure impossible), frameMs = durée de l'image. Renvoie true si l'échelle vient de changer. */
  pas(gpuMs: number, frameMs: number, dt: number): boolean {
    if (dt > 0.25) return false;                 // onglet masqué ou chargement : mesure sans valeur
    this.repos -= dt; this.essai -= dt; this.vaine -= dt; if (this.repos > 0) return false;      // les images qui suivent un changement ne comptent pas
    if (gpuMs > 0) this.gpu.ajoute(gpuMs); this.cadence.ajoute(frameMs);
    const m = this.gpu.n ? this.gpu : this.cadence; if (!m.pleine || m.n % 6) return false;
    const avecGpu = m === this.gpu, ms = m.valeur, trop = ms > (avecGpu ? this.budget : 18.2), a = this.avant; this.avant = null;
    if (a && ms > a.ms * (1 - 0.35 * (1 - (PAS[this.i] / PAS[a.i]) ** 2))) { this.vaine = 25; return this.change(a.i); }
    if (trop && this.echelle > this.min && this.i < PAS.length - 1 && this.vaine <= 0) {
      if (this.essai > 0) this.attente = Math.min(20, this.attente * 2);
      const vise = avecGpu ? PAS[this.i] * Math.sqrt(this.budget * 0.92 / ms) : 0; this.avant = { i: this.i, ms };
      return this.change(this.i + (PAS[this.i + 1] > Math.max(vise, this.min) && avecGpu && this.i + 2 < PAS.length ? 2 : 1));
    }
    if (!this.i) return false;
    // la meilleure échelle qui tiendrait dans le budget si le coût suivait les pixels (en vrai, il monte moins vite)
    let j = this.i; if (avecGpu) while (j > 0 && ms * (PAS[j - 1] / PAS[this.i]) ** 2 < this.budget * 0.88) j--; else if (ms < 17.2) j--;
    this.calme = j < this.i ? this.calme + 6 * dt : 0;
    if (j === this.i || this.calme < (avecGpu ? this.attente : this.attente * 6)) return false;
    if (this.essai < -30) this.attente = 0.5; this.essai = 5; return this.change(j);
  }
  private change(i: number) { this.i = i; this.repos = 0.25; this.calme = 0; this.gpu.n = this.cadence.n = 0; return true; }
}

// ───────────── Temps GPU
/**
 * Chronomètre GPU (EXT_disjoint_timer_query_webgl2). En marche normale : une mesure par image. Avec `detail`, chaque appel à marque()
 * ferme la tranche en cours et en ouvre une autre : on obtient le coût de chaque étape.
 */
export class ChronoGpu {
  /** moyenne glissante, et dernière mesure brute (0 si aucune n'est arrivée depuis la dernière lecture) */
  ms = 0; private brut = 0; tranches: Record<string, number> = {}; detail = false; pire = 0;
  private gl: WebGL2RenderingContext; private ext: any; private libres: WebGLQuery[] = []; private file: { q: WebGLQuery; nom: string; image: number }[] = [];
  private ouverte = false; private image = 0; private somme = 0; private imageSomme = -1; private partiel: Record<string, number> = {}; private ignore = -1;
  constructor(renderer: THREE.WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  get disponible() { return !!this.ext; }
  prend() { const b = this.brut; this.brut = 0; return b; }
  private ouvre(nom: string) {
    const q = this.libres.pop() ?? this.gl.createQuery()!;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.ouverte = true;
    this.file.push({ q, nom, image: this.image });
  }
  private ferme() { if (this.ouverte) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.ouverte = false; } }
  debut(nom = 'image') { if (!this.ext) return; this.lire(); this.image++; if (this.file.length < 120) this.ouvre(nom); }
  marque(nom: string) { if (this.detail && this.ouverte) { this.ferme(); this.ouvre(nom); } }
  fin() { if (this.ext) this.ferme(); }
  private lire() {
    const gl = this.gl, faux = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    while (this.file.length && gl.getQueryParameter(this.file[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, nom, image } = this.file.shift()!, ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      this.libres.push(q);
      if (faux || image <= this.ignore) continue;
      if (image !== this.imageSomme) { if (this.imageSomme >= 0) this.note(this.somme); this.imageSomme = image; this.somme = 0; }
      this.somme += ms;
      if (this.detail) this.partiel[nom] = (this.partiel[nom] ?? 0) + ms;       // une tranche peut s'ouvrir plusieurs fois par image : on additionne
    }
  }
  private note(ms: number) {
    this.brut = ms; this.ms = this.ms ? this.ms * 0.9 + ms * 0.1 : ms; this.pire = Math.max(this.pire, ms);
    if (this.detail) for (const n in this.partiel) { this.tranches[n] = (this.tranches[n] ?? this.partiel[n]) * 0.9 + this.partiel[n] * 0.1; this.partiel[n] = 0; }
  }
  /** oublie le passé : à appeler après un chargement, dont les images géantes fausseraient la moyenne et le pire */
  oublier() { this.ms = this.brut = this.pire = this.somme = 0; this.imageSomme = -1; this.tranches = {}; this.partiel = {}; this.ignore = this.image; }
}
