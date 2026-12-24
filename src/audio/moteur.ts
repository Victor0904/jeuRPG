// Moteur sonore (WebAudio) : cinq bus, réserve de voix à priorité, spatialisation légère, réverbération par lieu, atténuation de la musique,
// limiteur de sortie. Rien n'est créé avant le premier geste du joueur (règle des navigateurs) ; tout appel antérieur est simplement ignoré.
export type Bus = 'musique' | 'effets' | 'ambiance' | 'interface' | 'voix';
export interface FicheSon { b: string; /** variantes : [départ, durée] dans la banque, s */ v: [number, number][]; /** dB */ vol: number; bus: Bus; prio: number; /** variation de hauteur, octaves/12 → fraction */ h: number; max: number; gap: number; /** portée, m */ dist?: number; tourne?: 1 }
export interface FicheBoucle { /** début et fin de boucle, s */ d: number; f: number; vol: number }
export interface FicheMusique { titre: string; vol: number; dur: number; d?: number; f?: number; bpm?: number; /** durée de la phrase de tambours, s : un diviseur de la boucle */ tambours?: number }
export interface Catalogue { sons: Record<string, FicheSon>; boucles: Record<string, FicheBoucle>; musiques: Record<string, FicheMusique> }
export interface Point { x: number; y: number; z: number }
export interface Volumes { general: number; musique: number; effets: number; ambiance: number; voix: number; interface: number }
export interface Jeu { pos?: Point; /** dB en plus de la fiche */ vol?: number; /** multiplicateur de hauteur */ h?: number; /** s */ delai?: number }

export const gain = (db: number) => 10 ** (db / 20);
export const borne = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** volume selon la distance : plein jusqu'à 3 m, nul à la portée */
export const attenuation = (d: number, portee: number) => borne(1 - Math.max(0, d - 3) / Math.max(1, portee - 3)) ** 1.7;
/** l'air mange les aigus : fréquence de coupure, Hz */
export const coupure = (d: number, portee: number) => 900 + 19000 * borne(1 - d / portee) ** 2.2;
/** voix à sacrifier : la moins importante, si elle l'est moins que la nouvelle ; -1 sinon. Une voix libre vaut -1. */
export function victime(scores: ArrayLike<number>, score: number) { let k = -1, m = score; for (let i = 0; i < scores.length; i++) if (scores[i] < m) { m = scores[i]; k = i; if (m < 0) break; } return k; }

const VOIX = 40, /** gain avant le limiteur : l'exploration tourne vers -30 LUFS, le combat vers -20 */ POUSSE = 10 ** (8 / 20), RACINE = 'assets/audio/', NIVEAU: Record<Bus, number> = { musique: -11, effets: 0, ambiance: 2.5, interface: 0, voix: 0 };
/** durée (s), éclat (Hz), quantité (dB) */
export const LIEUX = { dehors: [0.7, 3200, -27], foret: [1.1, 2400, -24], canyon: [2.4, 3000, -19], village: [0.8, 3600, -24], mine: [1.6, 2600, -15], crypte: [2.4, 3000, -13], salle: [3.4, 2600, -12], glace: [3.2, 6500, -13], eau: [2.6, 1800, -14], neant: [4.5, 3800, -11] } as const;
export type Lieu = keyof typeof LIEUX;
/** Réponse impulsionnelle d'énergie 1 ; les enveloppes avancent par produits, sans exponentielle à chaque échantillon : 4 ms au pire. */
function reponse(c: BaseAudioContext, l: Lieu): AudioBuffer {
  const [dur, eclat] = LIEUX[l], sr = c.sampleRate, n = Math.floor(dur * sr), ir = c.createBuffer(2, n, sr), dec = Math.exp(-6.9 / n), monte = 0.012 * sr;
  for (let k = 0; k < 2; k++) {
    const x = ir.getChannelData(k); let e = 0, z = 0, a = 0, v = 1;
    for (let i = 0; i < n; i++) { if (!(i & 255)) a = 1 - Math.exp((-2 * Math.PI * eclat * (0.25 + 0.75 * Math.exp((-3 * i) / n))) / sr); v *= dec; z += a * ((Math.random() * 2 - 1) * v * (i < monte ? i / monte : 1) - z); x[i] = z; }
    for (let j = 0; j < 9; j++) x[Math.floor((0.006 + 0.07 * Math.random()) * sr)] += (Math.random() < 0.5 ? -1 : 1) * 0.12 * Math.random();
    for (let i = 0; i < n; i++) e += x[i] * x[i]; e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) x[i] *= e;
  }
  return ir;
}

interface Voix { filtre: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode; src: AudioBufferSourceNode | null; nom: string; score: number; fin: number; bus: Bus | ''; pos: Point | null; fiche: FicheSon | null; /** niveau de départ, puis réglage en cours */ base: number; vol: number; serie: number }
/** poignée d'un son en boucle */
export interface Tenue { voix: number; serie: number }

export class Moteur {
  ctx: AudioContext | null = null; cat: Catalogue | null = null;
  readonly stats = { joues: 0, refuses: 0, voles: 0, absents: new Set<string>() };
  volumes: Volumes = { general: 0.8, musique: 0.7, effets: 0.9, ambiance: 0.8, voix: 1, interface: 0.7 }; muetHorsJeu = true;
  entrees = {} as Record<Bus, GainNode>;                                        // où brancher une source
  sortie!: GainNode; analyse!: AnalyserNode;
  private reglage = {} as Record<Bus, GainNode>; private creux = {} as Record<Bus, GainNode>; private tenu = {} as Record<Bus, { db: number; fin: number }>; private flou!: BiquadFilterNode; private conv!: ConvolverNode; private retour!: GainNode; private reponses = new Map<Lieu, AudioBuffer>(); private lieu: Lieu | '' = ''; private voulu: Lieu = 'dehors';
  private voix: Voix[] = []; private scores = new Float32Array(VOIX); private dernier = new Map<string, number>(); private variante = new Map<string, number>(); private serie = 0;
  private banques = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>(); private abonnes: (() => void)[] = [];
  private ox = 0; private oy = 0; private oz = 0; private dx = 1; private dz = 0; private tempo = 1; private finRalenti = 0; private fondu = 1;

  constructor(private horloge: () => number = Math.random) {
    if (typeof window === 'undefined') return;
    const go = () => { if (this.demarre()) for (const t of ['pointerdown', 'keydown', 'touchend']) removeEventListener(t, go, true); };
    for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, go, true);
    document.addEventListener('visibilitychange', () => this.presence()); addEventListener('blur', () => this.presence()); addEventListener('focus', () => this.presence());
    if (navigator.userActivation?.hasBeenActive) go();
  }
  /** appelé une fois le son possible (et tout de suite s'il l'est déjà) */
  quandPret(f: () => void) { if (this.ctx && this.cat) f(); else this.abonnes.push(f); }

  /** Ouvre la sortie son. Vrai si elle tourne ou va tourner. */
  demarre(): boolean {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return true; }
    let c: AudioContext; try { c = this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return false; }
    this.monte(c, c.destination); void c.resume(); void this.catalogue(); return true;
  }
  async catalogue() {
    try { this.cat ??= (await (await fetch(RACINE + 'sons.json')).json()) as Catalogue; } catch (e) { console.warn('le catalogue des sons est introuvable', e); return; }
    for (const b of ['jingles', 'corps', 'magie', 'monde', 'voix', 'loin']) void this.banque(b);
    for (const f of this.abonnes.splice(0)) f();
  }
  /** Câble la table de mixage dans un contexte (l'atelier s'en sert aussi hors temps réel). */
  monte(c: BaseAudioContext, vers: AudioNode) {
    const G = (g: number, ...o: AudioNode[]) => { const n = c.createGain(); n.gain.value = g; for (const x of o) n.connect(x); return n; };
    // limiteur : le compresseur du navigateur remonte de lui-même le niveau d'environ 5 dB, compté dans les volumes des fiches
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16;
    this.analyse = c.createAnalyser(); this.analyse.fftSize = 2048; const fin = G(0.86, this.analyse, vers); lim.connect(fin); this.sortie = G(1, lim);
    this.flou = c.createBiquadFilter(); this.flou.type = 'lowpass'; this.flou.frequency.value = 20000; this.flou.Q.value = 0.4; this.flou.connect(this.sortie);
    this.conv = c.createConvolver(); this.conv.normalize = false; this.retour = G(0, this.flou); this.conv.connect(this.retour);
    for (const b of ['musique', 'effets', 'ambiance', 'interface', 'voix'] as Bus[]) {
      const cr = G(1, b === 'interface' ? this.sortie : this.flou), re = G(1, cr); this.creux[b] = cr; this.reglage[b] = re; this.entrees[b] = G(gain(NIVEAU[b]), re);
      if (b === 'effets' || b === 'voix') cr.connect(this.conv);
    }
    for (let i = 0; i < VOIX; i++) { const pan = c.createStereoPanner(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.connect(g); g.connect(pan); this.scores[i] = -1; this.voix.push({ filtre: f, gain: g, pan, src: null, nom: '', score: -1, fin: 0, bus: '', pos: null, fiche: null, base: 1, vol: 1, serie: 0 }); }
    this.regleVolumes(this.volumes); this.place(this.voulu);
  }

  // ───────────── Réglages
  regleVolumes(v: Volumes) { this.volumes = v; const c = this.ctx; if (!c && !this.sortie) return; const t = c?.currentTime ?? 0; for (const b of Object.keys(this.reglage) as Bus[]) this.reglage[b].gain.setTargetAtTime(v[b] ** 1.6, t, 0.03); this.sortie.gain.setTargetAtTime(v.general ** 1.6 * this.fondu * POUSSE, t, 0.05); }
  /** onglet caché ou fenêtre quittée : silence si le joueur l'a voulu */
  private presence() { const c = this.ctx; if (!c) return; const la = !document.hidden && document.hasFocus(); this.fondu = la || !this.muetHorsJeu ? 1 : 0; this.regleVolumes(this.volumes); if (document.hidden && this.muetHorsJeu) setTimeout(() => { if (document.hidden) void c.suspend(); }, 400); else if (c.state === 'suspended') void c.resume(); }
  /** Baisse des bus de `db` pendant `dur` s, puis les laisse remonter. Une petite baisse n'interrompt pas une grande déjà en cours. */
  attenue(bus: Bus | Bus[], db: number, dur: number, retour = 0.9) {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    for (const b of Array.isArray(bus) ? bus : [bus]) { const a = this.tenu[b]; if (a && a.fin > t && a.db > db) continue; this.tenu[b] = { db, fin: t + dur }; const p = this.creux[b].gain; p.cancelScheduledValues(t); p.setTargetAtTime(gain(-db), t, 0.05); p.setTargetAtTime(1, t + dur, retour / 3); }
  }
  /** Ralenti de l'action : tout s'assourdit et descend de ton, puis revient d'un coup d'aile. */
  ralenti(dur: number, echelle: number) { const c = this.ctx; if (!c) return; const t = c.currentTime, p = this.flou.frequency; p.cancelScheduledValues(t); p.setTargetAtTime(700 + 5000 * echelle, t, 0.03); p.setTargetAtTime(20000, t + dur * 0.8, 0.09); this.tempo = 0.72 + 0.28 * echelle; this.finRalenti = t + dur; }
  /** Acoustique du lieu : réponse impulsionnelle calculée (réflexions, puis queue dont les aigus s'éteignent d'abord). */
  place(l: Lieu) {
    this.voulu = l; if (!this.conv || this.lieu === l) return; this.lieu = l; const c = this.conv.context, q = LIEUX[l][2]; let ir = this.reponses.get(l); if (!ir) this.reponses.set(l, (ir = reponse(c, l)));
    this.conv.buffer = ir; this.retour.gain.setTargetAtTime(gain(q), (c as AudioContext).currentTime, 0.1);
  }
  /** Oreille : position du héros, et direction « à droite » de la caméra (x, z). */
  oreille(p: Point, rx: number, rz: number) { this.ox = p.x; this.oy = p.y; this.oz = p.z; const l = Math.hypot(rx, rz) || 1; this.dx = rx / l; this.dz = rz / l; }
  distance(p: Point) { return Math.hypot(p.x - this.ox, p.y - this.oy, p.z - this.oz); }

  // ───────────── Fichiers
  async tampon(chemin: string, hz?: number): Promise<AudioBuffer | null> {
    try { const d = await (await fetch(RACINE + chemin)).arrayBuffer(); return await (hz ? new OfflineAudioContext(2, 1, hz) : this.ctx!).decodeAudioData(d); } catch (e) { console.warn('son illisible :', chemin, e); return null; }
  }
  /** Charge une banque (les voix, moins riches en aigus, sont décodées à 32 kHz pour ménager la mémoire). */
  banque(b: string) { let x = this.banques.get(b); if (!x) { x = this.tampon(`banque-${b}.ogg`, b === 'voix' || b === 'boss' || b === 'loin' || b === 'jingles' ? 32000 : undefined).then((t) => { if (t) this.banques.set(b, t); return t; }); this.banques.set(b, x); } return x; }
  existe(nom: string) { return !!this.cat?.sons[nom]; }

  // ───────────── Lecture
  /** Joue un son. Renvoie faux s'il est trop loin, trop fréquent, inconnu, pas encore chargé, ou si rien de moins important ne peut lui céder sa voix. */
  joue(nom: string, o: Jeu = {}): boolean { return this.lance(nom, o) >= 0; }
  /** Lance un son en boucle attaché à un point ; à rendre à arrete(). */
  tient(nom: string, o: Jeu & { monte?: number } = {}): Tenue | null { const i = this.lance(nom, o, o.monte ?? 0.15); return i < 0 ? null : { voix: i, serie: this.voix[i].serie }; }
  arrete(t: Tenue | null, dur = 0.12) { if (!t) return; const v = this.voix[t.voix]; if (v.serie !== t.serie || !v.src) return; const c = this.ctx!.currentTime; v.gain.gain.cancelScheduledValues(c); v.gain.gain.setTargetAtTime(0, c, dur / 3); v.src.stop(c + dur * 1.5); v.fin = c + dur * 1.5; v.pos = null; }
  /** volume (0..1) et hauteur d'une boucle tenue */
  module(t: Tenue | null, vol: number, h = 1) { if (!t) return; const v = this.voix[t.voix]; if (v.serie !== t.serie || !v.src) return; v.vol = vol; v.src.playbackRate.setTargetAtTime(h, this.ctx!.currentTime, 0.05); }

  private lance(nom: string, o: Jeu, monte = 0): number {
    const c = this.ctx, f = this.cat?.sons[nom]; if (!c || !this.cat) return -1; if (!f) { this.stats.absents.add(nom); return -1; }
    const buf = this.banques.get(f.b); if (!(buf instanceof AudioBuffer)) { void this.banque(f.b); return -1; }
    const t = c.currentTime + (o.delai ?? 0); if (t - (this.dernier.get(nom) ?? -9) < f.gap) return -1;
    let g = gain(f.vol + (o.vol ?? 0)), d = 0; const portee = f.dist ?? 60; if (o.pos) { d = this.distance(o.pos); if (d >= portee) return -1; g *= attenuation(d, portee); }
    let n = 0; for (let i = 0; i < VOIX; i++) { const v = this.voix[i]; if (v.src && v.nom === nom) n++; }
    const score = f.prio * 10 + (f.tourne ? 6 : 0) + 8 * Math.min(1, g * 6), i = n >= f.max ? this.plusVieille(nom) : victime(this.scores, score); if (i < 0) { this.stats.refuses++; return -1; }
    const v = this.voix[i]; if (v.src) { this.stats.voles++; v.src.onended = null; try { v.src.stop(); } catch { /* déjà finie */ } v.src.disconnect(); }
    let k = Math.floor(this.horloge() * f.v.length); if (f.v.length > 1 && k === this.variante.get(nom)) k = (k + 1) % f.v.length; this.variante.set(nom, k); this.dernier.set(nom, t);
    const s = c.createBufferSource(), [deb, dur] = f.v[k], h = (o.h ?? 1) * 2 ** (f.h * (this.horloge() * 2 - 1)) * (f.bus !== 'interface' && c.currentTime < this.finRalenti ? this.tempo : 1);
    s.buffer = buf; s.playbackRate.value = h; s.connect(v.filtre); if (v.bus !== f.bus) { v.pan.disconnect(); v.pan.connect(this.entrees[f.bus]); v.bus = f.bus; }
    v.src = s; v.nom = nom; v.fiche = f; v.score = this.scores[i] = score; v.serie = ++this.serie; v.base = gain(f.vol + (o.vol ?? 0)); v.vol = 1; v.fin = f.tourne ? Infinity : t + dur / h; v.pos = f.tourne || dur > 1.2 ? o.pos ?? null : null;
    const G = v.gain.gain; G.cancelScheduledValues(0); if (monte) { G.setValueAtTime(0, t); G.setTargetAtTime(g, t, monte / 2); } else G.setValueAtTime(g, t);
    v.filtre.frequency.cancelScheduledValues(0); v.filtre.frequency.setValueAtTime(o.pos ? Math.min(20000, coupure(d, portee)) : 20000, t); v.pan.pan.cancelScheduledValues(0); v.pan.pan.setValueAtTime(o.pos ? this.cote(o.pos, d) : 0, t);
    s.onended = () => { if (v.src === s) { s.disconnect(); v.src = null; v.pos = null; this.scores[i] = -1; } };
    if (f.tourne) { s.loop = true; s.loopStart = deb; s.loopEnd = deb + dur; s.start(t, deb); } else s.start(t, deb, dur);
    this.stats.joues++; return i;
  }
  private plusVieille(nom: string) { let k = -1, m = Infinity; for (let i = 0; i < VOIX; i++) { const v = this.voix[i]; if (v.src && v.nom === nom && v.serie < m) { m = v.serie; k = i; } } return k; }
  private cote(p: Point, d: number) { return d < 0.5 ? 0 : borne((((p.x - this.ox) * this.dx + (p.z - this.oz) * this.dz) / d) * 0.8 * Math.min(1, d / 5), -0.8, 0.8); }
  /** À chaque image : les sons longs et les boucles suivent leur source. */
  suit() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    for (let i = 0; i < VOIX; i++) { const v = this.voix[i]; if (!v.src || !v.pos || !v.fiche) continue; const p = v.fiche.dist ?? 60, d = this.distance(v.pos); v.gain.gain.setTargetAtTime(v.base * v.vol * attenuation(d, p), t, 0.06); v.pan.pan.setTargetAtTime(this.cote(v.pos, d), t, 0.06); v.filtre.frequency.setTargetAtTime(Math.min(20000, coupure(d, p)), t, 0.06); }
  }
  actives() { let n = 0; for (const v of this.voix) if (v.src) n++; return n; }
}
