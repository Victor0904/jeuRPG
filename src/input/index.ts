// Entrées du joueur : clavier, souris et manette → Intent. Usage :
//   const e = new Entrees(new Profil()); e.branche(canvas); e.surCommande = (c) => …ouvrir la fenêtre…;
//   à chaque image : e.contexte = menuOuvert ? 'menu' : 'jeu'; const it = e.maj(dt, sim, camera); puis les pas de simulation avec `it`.
// Un appui est retenu dès l'événement (ou dès la lecture de la manette, 125 fois par seconde) jusqu'au pas de simulation qui le consomme : rien ne se perd à 30 i/s.
import type { SimApi } from '../sim/api';
import type { ActionSlot, Intent, SimEvent } from '../sim/types';
import { brancheCommandes, commandes, utilise } from '../ui/widgets';
import { type Bouton, type Brute, Manette, MODIFIE, Vibreur } from './manette';
import { type Appareil, type Commande, type Liaisons, NAVIGATION, type Profil } from './reglages';

export { Profil } from './reglages';
export * as REGLAGES from './reglages';

export type Navigation = 'haut' | 'bas' | 'gauche' | 'droite' | 'valider' | 'retour' | 'action2' | 'action3' | 'ongletG' | 'ongletD';
/** Rotation demandée pendant cette image, lue par la caméra. */
export interface Regard {
  /** radians : dx > 0 tourne à gauche (yaw croissant), dy > 0 lève les yeux */
  dx: number; dy: number;
  /** crans de molette, > 0 = s'éloigner */
  zoom: number;
  /** le regard vient du stick : l'aide à la visée est permise */
  manette: boolean;
  /** s depuis le dernier mouvement de regard */
  inactif: number;
  /** changements d'épaule demandés */
  epaule: boolean;
}
/** Ce que les entrées attendent de la caméra (src/view/camera.ts). */
export interface Oeil { yaw: number; viseeYaw: number; viseePitch: number; regarde(dt: number, sim: SimApi, r: Regard): void; passe?(): boolean }

const ACTIONS: ReadonlySet<string> = new Set<ActionSlot>(['leger', 'lourd', 'art', 's1', 's2', 's3', 's4', 'ult', 'roulade', 'dash', 'saut', 'potion', 'interagir', 'monture', 'verrou', 'cibleG', 'cibleD']);
const FENETRES: ReadonlySet<Commande> = new Set<Commande>(['personnage', 'talents', 'grimoire', 'quetes', 'codex', 'carte', 'menu']);
/** en dessous : appui court */
export const COURT = 0.22, LONG = 0.35;
const PIXEL = 0.0022, STICK = 3.4;                                       // rad par pixel ; rad/s à fond
const REPETE = [0.34, 0.105] as const;                                   // navigation : attente puis cadence
const DIRS: Record<string, Navigation> = { haut: 'haut', bas: 'bas', gauche: 'gauche', droite: 'droite', ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite' };
const AZERTY: Record<string, string> = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M' };

type Attente = 'roulade' | 'verrou' | 'monture';
type ClavierNav = Navigator & { keyboard?: { getLayoutMap?(): Promise<Map<string, string>>; lock?(k: string[]): Promise<void> } };
const presseB = (b: { readonly pressed: boolean }) => b.pressed;
const LETTRE = commandes.lettre;
const maintenant = () => performance.now() / 1000;

export class Entrees {
  readonly intent: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
  readonly regard: Regard = { dx: 0, dy: 0, zoom: 0, manette: false, inactif: 9, epaule: false };
  appareil: Appareil = 'clavier';
  /** fenêtres et menu demandés, dans le jeu comme dans un menu (rappuyer = fermer) */
  surCommande?: (c: Commande) => void;
  /** Navigation dans un menu, avec répétition. À ne brancher que pour un écran qui n'utilise pas ouvreCouche() de widgets.ts, qui a déjà la sienne. */
  surNavigation?: (n: Navigation) => void;
  /** la manette en service vient d'être branchée ou débranchée */
  surManette?: (branchee: boolean) => void;
  /** pointeur capturé par le jeu */
  pointeur = false;
  /** source des manettes ; remplacée par les tests */
  manettes: () => ArrayLike<Brute | null> = () => (typeof navigator !== 'undefined' && navigator.getGamepads?.()) || [];

  private mode: 'jeu' | 'menu' = 'jeu';
  private touches = new Set<string>();                                    // codes physiquement enfoncés (clavier et souris)
  private actives = new Map<string, Commande[]>();                       // code → commandes qu'il tient
  private pad = new Manette(); private rang = -1; private brut: Brute | null = null; private vib = new Vibreur();
  private attente: { quoi: Attente; at: number; code: string } | null = null;
  private combat = false; private monte = false; private vol = false; private verrou = 0;
  private sens: 'cibleD' | 'cibleG' = 'cibleD'; private avant = 0;       // « cible suivante » : balaie vers un côté, puis repart de l'autre
  private galop = false;                                                 // galop enclenché par un appui court
  private muet = false;                                                  // lecture sans effet (changement de contexte)
  private sx = 0; private sy = 0; private elan = 0; private lisseX = 0; private lisseY = 0;
  private coupX = 0; private pret = true; private coupAt = -9;           // changement de cible d'un geste sec
  private nav: Navigation | null = null; private navAt = 0;
  private menuAt = -9; private balade = 0; private baladeAt = 0;
  private capture: { a: Appareil; ok: (r: string[] | null) => void; r?: string[] | null; code?: string } | null = null; private sourdine = 0;
  private zone: HTMLElement | null = null; private rendu = false;
  private lettres = new Map<string, string>();

  constructor(readonly profil: Profil) {
    profil.change = () => { this.relacheTout(); this.publie(); };
    if (typeof document === 'undefined') return;
    const k = (navigator as ClavierNav).keyboard;
    if (k?.getLayoutMap) void k.getLayoutMap().then((m) => { this.lettres = new Map(m); this.publie(); }, () => {});
    else if (/^fr\b(?!-(CA|CH))/.test(navigator.language)) this.lettres = new Map(Object.entries(AZERTY));      // Firefox : corrigé dès la première frappe
    this.publie();
  }
  /** montre à l'interface les touches choisies et les lettres gravées sur ce clavier */
  private publie() {
    if (typeof document === 'undefined') return;
    const une = (l: Liaisons) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v[0] ?? []])) as typeof commandes.clavier, lettre = (c: string) => (/^Digit/.test(c) ? undefined : this.lettres.get(c)?.toUpperCase()) ?? LETTRE(c);
    const clavier = une(this.profil.clavier); if (clavier.carte[0] === 'KeyM' && lettre('Semicolon') === 'M') clavier.carte = ['Semicolon'];      // KeyM et la touche marquée M ouvrent la carte : on montre celle qui porte le M
    brancheCommandes({ clavier, manette: une(this.profil.manette), lettre });
  }

  // ───────────── Contexte
  get contexte() { return this.mode; }
  set contexte(m) {
    if (m === this.mode) return;
    this.relacheTout(); this.intent.pressed.clear();
    this.muet = true; this.sonde(); this.muet = false;                   // le bouton qui ferme un menu ne fait pas rouler le héros
    this.mode = m; this.nav = null;
    if (m === 'menu') this.libere(); else if (this.appareil === 'clavier') this.verrouille();
  }
  /** lâche toutes les commandes ; les touches encore enfoncées ne comptent plus, sauf pour marcher */
  relacheTout() {
    const it = this.intent;
    for (const s of it.held) it.released.add(s);
    it.held.clear(); it.sprint = it.up = it.down = this.galop = false; it.mx = it.mz = 0; this.actives.clear(); this.attente = null;
  }

  // ───────────── Touches et boutons physiques
  /** une touche, un bouton de souris (Mouse0…) ou un bouton de manette vient d'être enfoncé */
  appuie(code: string, a: Appareil = 'clavier', t = maintenant()) {
    if (a === 'clavier') this.touches.add(code);
    if (this.muet) return;
    this.change(a);
    if (this.capture) { this.saisit(code, a); return; }
    if (this.mode === 'menu') { this.dansMenu(code, a, t); return; }
    const L = this.profil[a]; let n = 0; const l: Commande[] = [];
    for (const c in L) {
      if (NAVIGATION.includes(c as Commande)) continue;
      for (const accord of L[c as Commande]) {
        if (accord[accord.length - 1] !== code || accord.length < n || (accord.length > 1 && (this.monte || !this.tenu(accord[0], a)))) continue;   // à dos de monture, L2 seul : descendre, déraper
        if (accord.length > n) { n = accord.length; l.length = 0; }
        l.push(c as Commande);
      }
    }
    if (!l.length) return;
    this.actives.set(code, l);
    this.debute(l, code, t);
  }
  relache(code: string, a: Appareil = 'clavier', t = maintenant()) {
    if (a === 'clavier') this.touches.delete(code);
    if (this.muet) return;
    if (this.capture) { const c = this.capture; if (code === c.code) this.repond(c.r!); else if (a === c.a && code === 'l2' && !c.code) this.repond(['l2']); return; }
    const l = this.actives.get(code); if (!l) return;
    this.actives.delete(code);
    const w = this.attente;
    if (w?.code === code) {                                              // relâché avant la durée d'un maintien : c'était un appui
      this.attente = null;
      if (w.quoi === 'verrou') { this.presse(this.sens); this.avant = this.verrou; }
      else if (w.quoi === 'monture') this.presse('monture');
      else if (t - w.at < COURT) { if (this.monte) this.galop = !this.galop; else this.presse('roulade'); }
    }
    const it = this.intent;
    for (const c of l) if (ACTIONS.has(c) && it.held.delete(c as ActionSlot)) it.released.add(c as ActionSlot);
  }
  private tenu(code: string, a: Appareil) { return a === 'clavier' ? this.touches.has(code) : this.pad.course(code as Bouton) > (code === 'l2' || code === 'r2' ? MODIFIE : 0.3); }
  private presse(s: ActionSlot) { this.intent.pressed.add(s); }

  private debute(l: Commande[], code: string, t: number) {
    const it = this.intent, a = (c: Commande) => l.includes(c);
    if (a('roulade') && a('sprint')) {
      // Une seule touche pour deux gestes. En combat la roulade part à l'appui : zéro attente. Hors combat le sprint part à l'appui et la
      // roulade au relâchement bref : le héros répond aussi tout de suite, sans rouler chaque fois qu'on veut courir.
      if (this.combat && !this.monte) this.presse('roulade'); else this.attente = { quoi: 'roulade', at: t, code };
      it.held.add('roulade');
      return;
    }
    if (a('verrou') && a('cibleD')) { if (this.verrou) this.attente = { quoi: 'verrou', at: t, code }; else this.presse('verrou'); return; }
    for (const c of l) {
      if (c === 'cibleG' && (a('cibleD') || a('verrou'))) continue;       // même touche pour les trois : « suivante » suffit
      if (c === 'monture') this.attente = { quoi: 'monture', at: t, code };
      else if (ACTIONS.has(c)) { this.presse(c as ActionSlot); it.held.add(c as ActionSlot); }
      else if (c === 'sprint' && this.monte) this.attente = { quoi: 'roulade', at: t, code };       // en selle, un appui bref enclenche le galop
      else if (c === 'epaule') this.regard.epaule = true;
      else if (FENETRES.has(c)) { this.fenetre(c === 'menu' || !a('menu') ? c : 'menu', t); return; }
    }
  }
  private fenetre(c: Commande, t: number) {
    if (c === 'menu') { if (t - this.menuAt < 0.3) return; this.menuAt = t; }   // Échap libère aussi le pointeur : une seule demande
    this.surCommande?.(c);
  }
  private marche(c: Commande) { for (const a of this.profil.clavier[c]) if (this.touches.has(a[0])) return 1; return 0; }
  /** une commande est-elle tenue par une touche encore enfoncée ? */
  private active(c: Commande) { for (const l of this.actives.values()) if (l.includes(c)) return true; return false; }

  // ───────────── Menus
  private dansMenu(code: string, a: Appareil, t: number) {
    const d = DIRS[code];
    if (d) { this.nav = d; this.navAt = t + REPETE[0]; this.surNavigation?.(d); return; }
    const L = this.profil[a], c = NAVIGATION.find((x) => L[x].some((y) => y.length === 1 && y[0] === code));
    if (c && this.surNavigation) { this.surNavigation(c as Navigation); return; }
    // à la manette, seuls Options et le pavé tactile gardent leur sens ; au clavier, la touche d'une fenêtre la referme
    for (const f of FENETRES) if ((a === 'clavier' || f === 'menu' || f === 'carte') && L[f].some((y) => y.length === 1 && y[0] === code)) { this.fenetre(f, t); return; }
  }
  private repete(t: number) {
    const g = this.pad.g, p = Math.max(Math.abs(g.x), Math.abs(g.y));
    let d: Navigation | null = null;
    for (const k in DIRS) if (this.touches.has(k) || (!k.startsWith('A') && this.pad.course(k as Bouton) > 0.3)) { d = DIRS[k]; break; }
    d ??= p > (this.nav ? 0.4 : 0.6) ? (Math.abs(g.x) > Math.abs(g.y) ? (g.x > 0 ? 'droite' : 'gauche') : g.y > 0 ? 'bas' : 'haut') : null;
    if (d !== this.nav) { this.nav = d; this.navAt = t + REPETE[0]; if (d) this.surNavigation?.(d); }
    else if (d && t >= this.navAt) { this.navAt = t + REPETE[1]; this.surNavigation?.(d); }
  }

  // ───────────── Réattribution
  /** Attend la prochaine touche (ou le prochain bouton, éventuellement avec L2). Échap ou Options annule : null. */
  ecoute(a: Appareil): Promise<string[] | null> {
    this.repond(null); this.relacheTout();
    return new Promise((ok) => { this.capture = { a, ok }; });
  }
  /** vrai pendant l'écoute et juste après : l'écran des options ignore alors ses propres clics */
  get enEcoute() { return !!this.capture || maintenant() < this.sourdine; }
  private repond(r: string[] | null) { const c = this.capture; this.capture = null; this.sourdine = maintenant() + 0.12; c?.ok(r); }
  /** retient l'accord à l'appui, répond au relâchement : la touche choisie n'agit pas sur l'écran derrière */
  private saisit(code: string, a: Appareil) {
    const c = this.capture!;
    if (c.code) return;
    if (code === 'Escape' || code === 'options') c.r = null;
    else if (a !== c.a || code === 'ps' || code === 'partage' || code === 'l2') return;                // L2 seul se décide au relâchement
    else c.r = a === 'manette' && this.tenu('l2', a) ? ['l2', code] : [code];
    c.code = code;
  }

  // ───────────── Périphérique
  private change(a: Appareil) {
    if (this.appareil === a) return;
    this.appareil = a; this.relacheTout();
    if (typeof document !== 'undefined') utilise(a);
  }
  private t = 0;
  private bouton = (b: Bouton, bas: boolean) => { if (bas) this.appuie(b, 'manette', this.t); else this.relache(b, 'manette', this.t); };
  /** Lit la manette en service (ou celle qui bouge). Appelée à chaque image et entre les images. */
  sonde(t = maintenant()) {
    const l = this.manettes(); let p: Brute | null = null, autre: Brute | null = null;
    this.t = t;
    for (let i = 0; i < l.length; i++) { const g = l[i]; if (!g?.connected) continue; if (!p || g.index === this.rang) p = g; if (g.index !== this.rang && g.buttons.some(presseB)) autre = g; }
    if (autre && !p!.buttons.some(presseB)) p = autre;                    // une seconde manette prend la main si la première est au repos (certaines apparaissent en double)
    if ((p?.index ?? -1) !== this.rang) {
      const avait = this.rang >= 0;
      this.pad.vide(this.bouton);
      this.rang = p?.index ?? -1;
      if (!p) { this.brut = null; if (this.appareil === 'manette') { this.change('clavier'); if (this.mode === 'jeu') this.fenetre('menu', t); } this.surManette?.(false); return; }
      if (!avait) this.surManette?.(true);
    }
    this.brut = p; if (!p) return;
    this.pad.lit(p, this.profil.reglages.zoneMorte, this.bouton);
    const { g, d } = this.pad; if (!this.muet && this.appareil !== 'manette' && Math.hypot(g.x, g.y) + Math.hypot(d.x, d.y) > 0.35) this.change('manette');
  }

  // ───────────── Souris
  souris(dx: number, dy: number, t = maintenant()) {
    if (Math.abs(dx) > 700 || Math.abs(dy) > 500) return;                 // saut aberrant connu de Chrome sous Windows
    if (this.appareil === 'manette') {                                    // un simple frôlement de la souris ne reprend pas la main
      if (t - this.baladeAt > 0.4) { this.balade = 0; this.baladeAt = t; }
      if ((this.balade += Math.abs(dx) + Math.abs(dy)) < 60) return;
      this.change('clavier');
    }
    this.sx += dx; this.sy += dy;
  }
  molette(crans: number) { if (this.mode === 'jeu') this.regard.zoom += crans; }

  // ───────────── Une image
  /** À appeler une fois par image, avant les pas de simulation. Fait tourner la caméra, puis oriente le déplacement selon elle. */
  maj(dt: number, sim: SimApi, oeil: Oeil, t = maintenant()): Intent {
    this.sonde(t);
    const it = this.intent, r = this.regard, R = this.profil.reglages, p = sim.player, G = this.pad.g, D = this.pad.d;
    this.vol = p.loco === 'dragon_vol'; this.monte = this.vol || p.loco === 'cheval' || p.loco === 'dragon_sol'; this.verrou = sim.lockId;
    const s = sim.softTargetId ? sim.actors.get(sim.softTargetId) : undefined;
    this.combat = p.combatUntil > sim.time || this.verrou > 0 || (!!s && sim.dist(p, s) < 12);

    r.dx = r.dy = 0; r.manette = this.appareil === 'manette';
    let x = 0, y = 0;
    if (this.mode === 'menu') { this.repete(t); this.sx = this.sy = 0; r.zoom = 0; }
    else {
      if (this.avant && !it.pressed.has(this.sens)) {                      // plus personne de ce côté : demi-tour
        if (this.verrou === this.avant) { this.sens = this.sens === 'cibleD' ? 'cibleG' : 'cibleD'; this.presse(this.sens); }
        this.avant = 0;
      }
      const w = this.attente;
      if (w && t - w.at >= LONG && w.quoi !== 'roulade') { this.attente = null; if (w.quoi === 'verrou') this.presse('verrou'); else this.autreMonture(sim); }
      if (r.manette) { x = G.x; y = -G.y; }
      else { x = this.marche('droite') - this.marche('gauche'); y = this.marche('avant') - this.marche('arriere'); if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; } }
      const bouge = x !== 0 || y !== 0;
      if (!bouge || !this.monte) this.galop = false;
      it.sprint = bouge && (this.active('sprint') || this.galop); it.up = this.active('saut'); it.down = this.active('descendre');

      // regard : la souris telle quelle, le stick lissé sur trois images et accéléré quand il reste à fond
      if (r.manette) {
        const fond = Math.hypot(D.x, D.y) > 0.92; this.elan = fond ? Math.min(1, this.elan + dt / 0.45) : Math.max(0, this.elan - dt / 0.12);
        const k = 1 - Math.exp(-dt / 0.035), v = STICK * R.manette * (1 + 0.45 * Math.max(0, this.elan - 0.35)) * dt;
        this.lisseX += (D.x - this.lisseX) * k; this.lisseY += (D.y - this.lisseY) * k;
        if (Math.abs(this.lisseX) + Math.abs(this.lisseY) < 1e-3) this.lisseX = this.lisseY = 0;
        r.dx = -this.lisseX * v; r.dy = -this.lisseY * v * 0.62 * R.vertical * (R.inverseManette ? -1 : 1);
      } else { const v = PIXEL * R.souris; r.dx = -this.sx * v; r.dy = -this.sy * v * R.vertical * (R.inverseSouris ? -1 : 1); this.lisseX = this.lisseY = 0; }
      if (this.verrou) this.gesteSec(r.manette ? D.x : 0, r.manette ? 0 : this.sx, dt, t);
      this.sx = this.sy = 0;
      r.inactif = r.dx || r.dy ? 0 : r.inactif + dt;
      if (r.epaule) { R.epaule = R.epaule === 1 ? -1 : 1; r.epaule = false; this.profil.sauve(); }
    }
    if (it.pressed.size && oeil.passe?.()) { it.pressed.clear(); it.held.clear(); this.attente = null; }   // une touche abrège la présentation d'un boss, sans déclencher d'action
    oeil.regarde(dt, sim, r);
    r.zoom = 0;
    const S = Math.sin(oeil.yaw), C = Math.cos(oeil.yaw);
    it.mx = S * y - C * x; it.mz = C * y + S * x; it.aimYaw = oeil.viseeYaw; it.aimPitch = oeil.viseePitch;
    return it;
  }
  /** Cible verrouillée : un coup sec du stick droit ou de la souris passe à la voisine de ce côté. */
  private gesteSec(stickX: number, px: number, dt: number, t: number) {
    this.coupX = this.coupX * Math.exp(-dt / 0.07) + px;
    if (Math.abs(stickX) < 0.25 && Math.abs(this.coupX) < 60) this.pret = true;
    const c = Math.abs(stickX) > 0.7 ? stickX : Math.abs(this.coupX) > 230 ? this.coupX : 0;
    if (!c || !this.pret || t - this.coupAt < 0.25) return;
    this.pret = false; this.coupAt = t; this.presse(c > 0 ? 'cibleD' : 'cibleG');
  }
  /** maintien de la touche de monture : passe du cheval au dragon et inversement */
  private autreMonture(sim: SimApi) {
    if (this.vol) return;
    const l = sim.player.loco, dragon = l === 'dragon_sol' || (l !== 'cheval' && !!sim.state.mounts.dragon && (sim.state.stats.monture ?? 2) !== 1);
    sim.cmd({ t: 'monture', mount: dragon ? 'cheval' : 'dragon' });
  }

  // ───────────── Vibrations
  /** moteurs fort (grave) et faible (aigu) de 0 à 1, durée en ms */
  vibre(fort: number, faible: number, ms: number) { if (this.appareil === 'manette' && this.mode === 'jeu') this.vib.joue(this.brut, this.profil.reglages.vibrations, fort, faible, ms, maintenant()); }
  onEvent(e: SimEvent, sim: SimApi) {
    if (this.appareil !== 'manette') return;
    const p = sim.player, moi = p.id;
    switch (e.t) {
      case 'degats':
        if (e.dst === moi && e.src !== moi) { const f = Math.min(1, (e.amount / Math.max(1, p.maxHp)) * 5); if (e.blocked) this.vibre(0.35, 0.5, 110); else if (e.amount > 0) this.vibre(0.35 + 0.65 * f, 0.3 + 0.4 * f, 140 + 160 * f); }
        else if (e.src === moi && (e.heavy || e.crit)) this.vibre(e.heavy ? 0.55 : 0.2, e.heavy ? 0.4 : 0.35, e.heavy ? 130 : 70);
        break;
      case 'parade': if (e.id === moi) this.vibre(0.9, 1, 130); break;
      case 'esquive_parfaite': if (e.id === moi) this.vibre(0.15, 0.8, 190); break;
      case 'rompu': if (e.id !== moi) this.vibre(1, 0.7, 380); break;
      case 'dash': if (e.id === moi) this.vibre(0.1, 0.35, 80); break;
      case 'atterrit': if (e.id === moi && e.force > 7) this.vibre(Math.min(1, e.force / 24), 0.2, 120); break;
      case 'pas': if (e.id === moi && this.monte) this.vibre(0.12, 0.05, 40); break;
      case 'phase': this.vibre(0.8, 0.5, 700); break;
      case 'boss_debut': this.vibre(0.6, 0.4, 900); break;
      case 'foudre': { const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d < 60) this.vibre(1 - d / 70, 0.5, 260); break; }
      case 'joueur_mort': this.vibre(1, 0.6, 600); break;
      case 'niveau': this.vibre(0.3, 0.7, 350); break;
    }
  }

  // ───────────── Navigateur
  /** Capture le pointeur. Refusé juste après un Échap ou sans geste du joueur : le prochain clic dans le jeu recommence. */
  verrouille() {
    const z = this.zone; if (!z || this.pointeur) return;
    const demande = z.requestPointerLock as (o?: { unadjustedMovement: boolean }) => Promise<void> | undefined;   // sans l'accélération de Windows
    const p = demande.call(z, { unadjustedMovement: true });
    p?.catch((e: DOMException) => { if (e.name === 'NotSupportedError') return demande.call(z); }).catch(() => {});
  }
  private libere() { this.rendu = true; if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock(); }
  /** Plein écran ; Échap y ouvre le menu au lieu d'en sortir (Chrome et Edge). */
  async pleinEcran(oui = !document.fullscreenElement) {
    if (!oui) { if (document.fullscreenElement) await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (navigator as ClavierNav).keyboard?.lock?.(['Escape']).catch(() => {});
  }

  /** Branche les événements du navigateur sur la zone de jeu (le canvas). Renvoie le débranchement. */
  branche(zone: HTMLElement): () => void {
    this.zone = zone;
    const fin = new AbortController(), o = { signal: fin.signal }, S = (e: Event) => e.timeStamp / 1000;
    const saisie = (e: Event) => { const x = e.target as HTMLElement | null; return x instanceof HTMLTextAreaElement || x instanceof HTMLSelectElement || (x instanceof HTMLInputElement && !/range|checkbox|radio|button/.test(x.type)); };
    // pendant une réattribution, la touche ne doit atteindre ni l'écran ouvert ni ses raccourcis
    for (const n of ['keydown', 'keyup'] as const) addEventListener(n, (e) => { if (!this.capture) return; e.preventDefault(); e.stopImmediatePropagation(); if (n === 'keyup') this.relache(e.code, 'clavier', S(e)); else if (!e.repeat) this.appuie(e.code, 'clavier', S(e)); }, { ...o, capture: true });
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (this.mode === 'jeu') e.preventDefault(); return; }
      if (saisie(e)) return;
      // sans l'API de disposition (Firefox), la lettre s'apprend à la frappe
      if (/^(Key|Semicolon|Comma)/.test(e.code) && e.key.length === 1 && !e.ctrlKey && !e.altKey && !(navigator as ClavierNav).keyboard && this.lettres.get(e.code)?.toLowerCase() !== e.key.toLowerCase()) { this.lettres.set(e.code, e.key); this.publie(); }
      const jeu = this.mode === 'jeu';
      this.appuie(e.code, 'clavier', S(e));
      if (jeu && !e.ctrlKey && !e.metaKey && !/^F\d/.test(e.code)) e.preventDefault();                                   // Tab, Espace, Alt et les flèches appartiennent au jeu
    }, o);
    addEventListener('keyup', (e) => this.relache(e.code, 'clavier', S(e)), o);
    const dansJeu = (e: Event) => this.pointeur || e.target === zone;
    addEventListener('mousedown', (e) => {
      if (!this.capture && !dansJeu(e)) return;
      if (e.button > 2 || this.mode === 'jeu') e.preventDefault();
      if (!this.pointeur && this.mode === 'jeu' && !this.capture) { this.change('clavier'); this.verrouille(); return; }   // le clic qui capture le pointeur ne frappe pas
      this.appuie('Mouse' + e.button, 'clavier', S(e));
    }, o);
    addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); this.relache('Mouse' + e.button, 'clavier', S(e)); }, o);
    addEventListener('mousemove', (e) => { if (this.pointeur && this.mode === 'jeu') this.souris(e.movementX, e.movementY, S(e)); }, o);
    addEventListener('wheel', (e) => { if (!dansJeu(e)) return; if (this.mode === 'jeu') e.preventDefault(); this.molette(Math.max(-3, Math.min(3, e.deltaY / (e.deltaMode ? 3 : 100)))); }, { ...o, passive: false });
    addEventListener('contextmenu', (e) => { if (dansJeu(e)) e.preventDefault(); }, o);
    document.addEventListener('pointerlockchange', () => {
      this.pointeur = document.pointerLockElement === zone;
      if (this.pointeur) this.rendu = false;
      else { this.relacheTout(); if (!this.rendu && this.mode === 'jeu') this.fenetre('menu', maintenant()); }                // Échap, ou autre fenêtre : pause
    }, o);
    addEventListener('pagehide', () => this.profil.sauve(), o);                                                                 // le zoom change à la molette, sans passer par les options
    addEventListener('blur', () => { this.touches.clear(); this.relacheTout(); if (this.mode === 'jeu') this.fenetre('menu', maintenant()); }, o);
    // Entre deux images, la manette est relue toutes les 8 ms : un appui plus court qu'une image lente n'est pas perdu
    let minuteur = 0;
    const rythme = () => { const m = Array.from(this.manettes()).some((g) => g?.connected); if (m && !minuteur) minuteur = window.setInterval(() => this.sonde(), 8); else if (!m && minuteur) { clearInterval(minuteur); minuteur = 0; } this.sonde(); };
    addEventListener('gamepadconnected', rythme, o); addEventListener('gamepaddisconnected', rythme, o); rythme();
    return () => { fin.abort(); clearInterval(minuteur); this.vib.arrete(this.brut); this.libere(); this.relacheTout(); this.zone = null; this.pointeur = false; };
  }
}
