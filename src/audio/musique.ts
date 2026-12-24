// Musique : pièces d'ambiance qui laissent respirer le lieu, boucles de combat et de boss, couche de tambours calée sur la même horloge.
import { borne, gain, type FicheMusique, type Moteur } from './moteur.ts';

/** Ce que la situation demande : une boucle prioritaire (combat, boss, titre), sinon une liste de pièces jouées une à une. */
export interface Voeu { boucle: string | null; liste: readonly string[]; /** 0..1 : force des tambours */ intensite: number; /** dB */ vol: number; /** s de silence entre deux pièces */ pause: number; /** pièces à garder prêtes */ bientot: readonly string[] }
interface Piste { nom: string; src: AudioBufferSourceNode; gain: GainNode; tambours: AudioBufferSourceNode | null; couche: GainNode | null; debut: number; depuis: number; fin: number }

interface Garde { b: AudioBuffer | null; p: Promise<AudioBuffer | null>; vu: number }

/** Attente avant la pièce suivante : courte après un changement de lieu, longue après une pièce entière. */
export const silence = (pause: number, coupee: boolean, r: number) => (coupee ? 3 + 4 * r : pause * (0.7 + 0.6 * r));

export class Musique {
  boucle: Piste | null = null; piece: Piste | null = null; intensite = 0;
  private tampons = new Map<string, Garde>(); private reprise = new Map<string, number>();
  private prochaine = 0; private liste: readonly string[] = []; private rang = 0; private enRoute: string | null = null;
  constructor(private m: Moteur) {}
  private get t() { return this.m.ctx!.currentTime; }
  private fiche(nom: string): FicheMusique | undefined { return this.m.cat?.musiques[nom]; }

  /** charge et garde en mémoire (32 kHz) ; au-delà de quatre pièces, la plus ancienne inutilisée est oubliée */
  charge(nom: string): AudioBuffer | null {
    let e = this.tampons.get(nom);
    if (!e) {
      const n: Garde = (e = { b: null, p: this.m.tampon(`musique/${nom}.ogg`, 32000), vu: 0 }); this.tampons.set(nom, n); void n.p.then((b) => { n.b = b; });
      if (this.tampons.size > 6) { let vieux = '', q = Infinity; for (const [k, v] of this.tampons) if (v.vu < q && !this.joue(k) && k !== nom) { q = v.vu; vieux = k; } this.tampons.delete(vieux); }
    }
    e.vu = performance.now(); return e.b;
  }
  private joue(nom: string) { const n = nom.replace('_tambours', ''); return this.boucle?.nom === n || this.piece?.nom === n; }

  private lance(nom: string, montee: number, depuis = 0): Piste | null {
    const f = this.fiche(nom); if (!f) return null; const b = this.charge(nom), tb = f.tambours ? this.charge(`${nom}_tambours`) : null; if (!b || (f.tambours && !tb)) return null;
    const c = this.m.ctx!, t = this.t + 0.05, G = c.createGain(); G.gain.setValueAtTime(0, t); G.gain.setTargetAtTime(gain(f.vol), t, montee / 3); G.connect(this.m.entrees.musique);
    const src = c.createBufferSource(); src.buffer = b; src.connect(G); if (f.f) { src.loop = true; src.loopStart = f.d!; src.loopEnd = f.f; } src.start(t, depuis);
    const p: Piste = { nom, src, gain: G, tambours: null, couche: null, debut: t, depuis, fin: f.f ? Infinity : t + f.dur - depuis };
    if (tb) { const s = (p.tambours = c.createBufferSource()), k = (p.couche = c.createGain()); k.gain.value = 0; s.buffer = tb; s.loop = true; s.loopStart = 0; s.loopEnd = f.tambours!; s.connect(k); k.connect(G); s.start(t); }
    return p;
  }
  private eteint(p: Piste | null, dur: number) {
    if (!p) return; const t = this.t; p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, dur / 3.5); for (const s of [p.src, p.tambours]) s?.stop(t + dur * 1.4); p.src.onended = () => p.gain.disconnect();
    if (p.fin !== Infinity) { const ou = p.depuis + t - p.debut, f = this.fiche(p.nom); if (f && f.dur - ou > 25) this.reprise.set(p.nom, ou); else this.reprise.delete(p.nom); }
  }

  maj(dt: number, v: Voeu) {
    if (!this.m.ctx || !this.m.cat) return; const t = this.t; for (const n of v.bientot) this.charge(n);
    if (v.boucle !== (this.boucle?.nom ?? null)) {
      const p = v.boucle ? this.lance(v.boucle, v.boucle === 'titre' ? 2.5 : 0.5) : null;                                       // pas encore chargée : on garde ce qui joue, on réessaie à l'image suivante
      if (p || !v.boucle) { this.eteint(this.boucle, v.boucle ? 1 : 3.2); if (p && this.piece) { this.eteint(this.piece, 1.3); this.piece = null; } this.boucle = p; if (!p) this.prochaine = t + silence(v.pause, true, Math.random()); }
    }
    this.intensite += (borne(v.intensite) - this.intensite) * (1 - Math.exp(-dt * 1.5)); if (this.boucle?.couche) this.boucle.couche.gain.setTargetAtTime(this.intensite < 0.04 ? 0 : gain(-13 + 11 * this.intensite), t, 0.2);
    if (this.boucle) return;
    if (v.liste !== this.liste) { const garde = !!this.piece && v.liste.includes(this.piece.nom); this.liste = v.liste; this.rang = Math.floor(Math.random() * 4); if (!garde) { if (this.piece) this.eteint(this.piece, 4.5); this.piece = null; this.enRoute = null; this.prochaine = Math.max(this.prochaine, t + 2.5); } }
    if (this.piece && t > this.piece.fin) { this.reprise.delete(this.piece.nom); this.piece.gain.disconnect(); this.piece = null; this.prochaine = t + silence(v.pause, false, Math.random()); }
    if (this.piece || !v.liste.length) return;
    this.enRoute ??= v.liste.find((n) => this.reprise.has(n)) ?? v.liste[this.rang++ % v.liste.length]; if (t > this.prochaine - 12) this.charge(this.enRoute); if (t < this.prochaine) return;
    const ou = this.reprise.get(this.enRoute) ?? 0, p = this.lance(this.enRoute, ou ? 3 : 0.3, ou); if (p) { this.piece = p; this.enRoute = null; }
  }
  /** Niveau général de la musique, en dB (exploration, combat, boss). */
  niveau(db: number) { const c = this.m.ctx; if (c) this.m.entrees.musique.gain.setTargetAtTime(gain(db), c.currentTime, 0.6); }
}
