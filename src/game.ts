// Le jeu assemblé : états (titre, création, chargement, partie, pause), boucle à pas fixe avec interpolation, systèmes de la vue, distribution des
// événements, changement de lieu, sauvegarde automatique. Un module absent ou en panne est signalé puis ignoré : le reste continue.
import type { Entrees } from './input/index';
import type { Commande } from './input/reglages';
import { Robot, type OptionsRobot } from './bot/robot';
import { registry } from './sim/api';
import { wrap } from './sim/math';
import type { Creation } from './sim/progress';
import type { SaveSlot } from './sim/save';
import type { Sim } from './sim/sim';
import type { Actor, DungeonId, Intent, PlayerState, SimEvent, Vec3 } from './sim/types';
import type { ActorsSystem, Vitrine } from './view/actors/index';
import type { CameraJeu } from './view/camera';
import type { Stage } from './view/stage';
import type { ViewSystem } from './view/types';
import type { Fenetres, NomFenetre } from './ui/panels/index';
import type { Hud } from './ui/hud/index';
import type { Chargement } from './ui/screens/chargement';
import type { Npc, WorldData } from './world/types';

const PAS = 1 / 60, MAX_PAS = 5, SAUVEGARDE = 60;
type Module = Record<string, any>;
const MODULES = import.meta.glob<Module>(['./view/{stage,water,camera}.ts', './view/{terrain,decor,dungeon,actors,vfx}/index.ts', './sim/index.ts', './sim/progress.ts', './sim/save.ts', './world/world.ts', './input/index.ts', './ui/{hud,panels}/index.ts', './ui/screens/*.ts', './audio/index.ts']);
/** Charge un module du jeu ; null (et un avertissement) s'il manque ou ne se charge pas. */
export async function charge<T extends object = Module>(chemin: string): Promise<T | null> {
  const f = MODULES[`./${chemin}.ts`]; if (!f) { console.warn(`module absent : ${chemin}`); return null; }
  try { return (await f()) as T; } catch (e) { console.error(`module en panne : ${chemin}`, e); return null; }
}

/** repère de durée, visible dans l'onglet Performances du navigateur et lu par tools/controle.mjs */
const mesure = async <T>(nom: string, p: T | Promise<T>) => { const start = performance.now(); try { return await p; } finally { performance.measure(nom, { start }); } };

const AUBEPIN: Creation = { name: 'Aubépin', cls: 'guerrier', race: 'humain', sex: 'f', look: { skin: 1, hair: 1, hairColor: '#7a3b1f', eyes: '#4f7a5a' } };
const ECRANS = { menu: 'creeMenu', carte: 'creeCarte', quetes: 'creeQuetes', codex: 'creeCodex', fin: 'creeFin' };
type Plein = keyof typeof ECRANS;
/** corps : modèles et tenues lisibles ; fin : tous les systèmes de la vue sont prêts */
interface Mise { corps: Promise<unknown>; fin: Promise<void> }
export type Etat = 'titre' | 'creation' | 'chargement' | 'jeu';
/** Mesures de la dernière seconde écoulée, en ms par image. */
const N = 512;
class Mesures {
  private ms = new Float32Array(N); private cpu = new Float32Array(N); private i = 0; private n = 0; private tri = new Float32Array(N);
  readonly postes = new Map<string, number>(); /** coût de chaque poste à la dernière image (ms) */ readonly derniers = new Map<string, number>(); /** ce qui a coûté cher dans l'image la plus longue */ private pire = 0; private coupable = '';
  image(ms: number, cpu: number) {
    if (cpu > this.pire) { this.pire = cpu; this.coupable = [...this.derniers].filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '); }
    this.ms[this.i] = ms; this.cpu[this.i] = cpu; this.i = (this.i + 1) % N; if (this.n < N) this.n++;
  }
  poste(nom: string, ms: number) { this.derniers.set(nom, ms); const v = this.postes.get(nom); this.postes.set(nom, v === undefined ? ms : v + (ms - v) * 0.05); }
  oublie() { this.i = this.n = this.pire = 0; }
  private quantile(t: Float32Array, q: number) { this.tri.set(t); const l = this.tri.subarray(0, this.n).sort(); return this.n ? +l[Math.min(this.n - 1, Math.floor(this.n * q))].toFixed(2) : 0; }
  bilan() {
    let s = 0; for (let k = 0; k < this.n; k++) s += this.ms[k];
    return { images: this.n, ips: this.n ? Math.round((1000 * this.n) / s) : 0, mediane: this.quantile(this.ms, 0.5), p99: this.quantile(this.ms, 0.99), pire: this.quantile(this.ms, 1), cpu: this.quantile(this.cpu, 0.5), cpuP99: this.quantile(this.cpu, 0.99), cpuPire: Math.round(this.pire), coupable: this.coupable, postes: Object.fromEntries([...this.postes].map(([k, v]) => [k, +v.toFixed(3)])) };
  }
}

export class Jeu {
  etat: Etat = 'titre';
  sim: Sim | null = null; stage: Stage | null = null; camera: CameraJeu | null = null; hud: Hud | null = null; entrees: Entrees | null = null; fenetres: Fenetres | null = null;
  robot: Robot | null = null;
  /** systèmes de la vue, dans l'ordre de mise à jour */
  systemes: ViewSystem[] = [];
  readonly mesures = new Mesures();
  /** emplacement de sauvegarde ; null : partie d'essai, jamais enregistrée */
  place: SaveSlot | null = null;
  /** accélère la simulation (essais) : 1 = normal */
  vitesse = 1;
  private monde: Promise<WorldData> | null = null; private pretA: Promise<Mise> | null = null; private chargement: Chargement | null = null;
  private avant = 0; private reste = 0; private menu: { ferme(): void } | null = null; private sale = 0; private figeA = 0; private lieu: 'monde' | DungeonId = 'monde';
  private fautes = new Map<string, number>(); private rates = 0; private suivant: 'monde' | DungeonId | null = null; private invincible = false; private acteurs: ActorsSystem | null = null; private vide: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };

  constructor(readonly toile: HTMLElement, readonly racine: HTMLElement, private voile: HTMLElement, private panne: HTMLElement) {
    addEventListener('pagehide', () => this.sauve()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.sauve(); if (this.etat === 'jeu' && !this.robot) this.ouvreMenu(); } else this.avant = performance.now(); });
    registry.systems.push({ name: 'interlocuteur', interact: (s, id, kind) => { if (kind === 'pnj' && s === this.sim) this.parle = id; return false; } });
    requestAnimationFrame(this.image);
  }

  // ───────────── Écrans hors partie
  /** titre ou création : fermé dès qu'une partie se lance, d'où qu'elle vienne */
  private accueil: { ferme(): void } | null = null;
  async titre(direct = false) {
    this.etat = 'titre'; void this.charges(); void charge<typeof import('./audio/index')>('audio/index').then((a) => a?.creeSon().titre()); const m = await charge<typeof import('./ui/screens/titre')>('ui/screens/titre');
    if (!m) { await this.lance(await this.heros(AUBEPIN), 1); return; }
    const e = this.accueil = m.creeTitre(this.racine, { direct, version: 'Version 1.0', joue: (n, s) => void this.lance(s, n, true), cree: (n) => { e.ferme(); void this.creation(n); }, options: () => void this.options() });
    this.leve(); void this.anticipe();
  }
  private async creation(place: SaveSlot) {
    this.etat = 'creation'; const m = await charge<typeof import('./ui/screens/creation')>('ui/screens/creation'); if (!m) return this.titre(true);
    const e = this.accueil = m.creeCreation(this.racine, { fait: (c) => void this.heros(c).then((s) => this.lance(s, place, true)), retour: () => { e.ferme(); void this.titre(true); } });
  }
  private async heros(c: Creation) { return (await charge<typeof import('./sim/progress')>('sim/progress'))!.newState(c); }
  private leve() { this.voile.classList.add('leve'); }
  private baisse() { this.voile.classList.remove('leve'); return new Promise((ok) => setTimeout(ok, 300)); }

  // ───────────── Préparation : une seule fois par page
  private charges() { return (this.monde ??= charge<typeof import('./world/world')>('world/world').then((m) => m!.loadWorld())); }
  private prepare() { return (this.pretA ??= this.prepareTout()); }
  /** se résout dès que tout est lancé : le fil principal sert alors à autre chose pendant que le décor se décode */
  private async prepareTout(): Promise<Mise> {
    // tout le code part en même temps ; le relief et les lots du décor, longs à décoder, dès que la carte graphique répond
    const code = Promise.all([
      charge<typeof import('./view/terrain/index')>('view/terrain/index'), charge<typeof import('./view/water')>('view/water'), charge<typeof import('./view/decor/index')>('view/decor/index'), charge<typeof import('./view/dungeon/index')>('view/dungeon/index'),
      charge<typeof import('./view/actors/index')>('view/actors/index'), charge<typeof import('./view/camera')>('view/camera'), charge<typeof import('./view/vfx/index')>('view/vfx/index'), charge<typeof import('./ui/hud/index')>('ui/hud/index'),
      charge<typeof import('./ui/screens/index')>('ui/screens/index'), charge<typeof import('./audio/index')>('audio/index'), charge('sim/index'), charge('sim/save'), charge('ui/panels/index'), charge('ui/screens/chargement'),
    ]);
    const [world, st, inp] = await Promise.all([this.charges(), charge<typeof import('./view/stage')>('view/stage'), charge<typeof import('./input/index')>('input/index')]);
    if (!st) throw new Error('Le rendu (src/view/stage.ts) est introuvable.');
    const stage = (this.stage = await st.createStage({ root: this.toile, world, niveau: 'auto' })), ctx = stage.ctx, toile = ctx.renderer.domElement;
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.eteinte(); });
    if (inp) { const e = (this.entrees = new inp.Entrees(new inp.Profil())); e.contexte = 'menu'; e.branche(toile); e.surCommande = (c) => this.commande(c); }
    const [ter, eau, dec, don, act, cam, vfx, hud, ec, au] = await code;
    if (cam && this.entrees) this.camera = new cam.CameraJeu(this.entrees.profil.reglages);
    const terrain = ter?.creerTerrain() ?? null, acteurs = (this.acteurs = act && new act.ActorsSystem());
    this.hud = hud?.creeHud(this.racine, { ouvre: (role, npc) => this.fenetres?.service(role, npc), cinema: () => !!this.camera?.cinema }) ?? null;
    const demarre = async (s: ViewSystem | null | undefined) => { if (s) try { await mesure(`init ${s.name}`, s.init?.(ctx)); return s; } catch (e) { console.error(`système « ${s.name} » en panne au démarrage`, e); if (s === stage) throw e; } return null; };
    const sol = demarre(terrain), surLeSol = (s?: ViewSystem | null) => sol.then(() => demarre(s));      // l'eau et le décor lisent le relief que le terrain calcule
    void import('./view/decor/bibliotheque').then((m) => m.bibliotheque(ctx)).catch(() => {});             // une panne est signalée par le décor lui-même
    // la caméra d'abord : tous les autres lisent sa position. Le HUD après la vue : il projette les corps à l'écran. Puis conseils, sous-titres, exploration et son.
    const corps = demarre(acteurs), vue = Promise.all([demarre(this.camera as ViewSystem | null), demarre(stage), sol, surLeSol(terrain && eau?.creerEau(terrain)), surLeSol(dec?.creerDecor(terrain ?? undefined)), demarre(don?.creerVueDonjon()), corps,
      demarre(vfx?.createVfx({ profondeur: stage.meteo.profondeur as never, corps: (id) => acteurs?.corps(id) })), demarre(this.hud), demarre(ec?.creeEcrans(this.racine, { fin: () => void this.ouvreEcran('fin') })), demarre(au?.creeSon())]);
    return { corps, fin: vue.then((l) => { this.systemes = l.filter((s) => s !== null); return this.branche(toile); }) };
  }

  /** Pendant que le joueur lit le titre : tout se charge, puis le lieu où il entrera sans doute (sa dernière partie, sinon le village de départ) est monté
   *  en silence derrière l'écran. La vraie entrée retrouve alors textures, modèles et shaders déjà en place. Abrégé dès qu'il choisit. */
  private avance: Promise<void> | null = null; private presse = false;
  private anticipe() { return (this.avance ??= this.anticipeTout().catch((e) => console.warn('préparation en avance interrompue', e))); }
  private async anticipeTout() {
    const garde = (this.garde = await charge<typeof import('./sim/save')>('sim/save')); if (!garde) return;
    const der = garde.listSlots().filter((s) => s.state).sort((a, b) => (b.saved ?? 0) - (a.saved ?? 0))[0]?.state;
    if (!der) await charge<typeof import('./ui/screens/heros3d')>('ui/screens/heros3d').then((m) => m?.prepareVitrine()).catch(() => {});      // première partie : le héros de la création d'abord, c'est lui que le joueur verra en premier
    const { fin } = await this.prepare(); if (this.presse) return; const [sim, fen] = await this.partie(der ?? await this.heros(AUBEPIN));
    try { await fin; if (!this.presse) await this.installe('monde', sim); if (!this.presse) await Promise.all([this.stage!.precompile(), this.portrait(sim), fen?.pret.catch(() => {})]); } finally { fen?.dispose(); }
  }
  /** réglages du joueur (qualité, interface, couleurs) et écrans permanents */
  private async branche(toile: HTMLCanvasElement) {
    const { stage, hud } = this, r = await charge<typeof import('./ui/screens/reglages')>('ui/screens/reglages'); if (!r || !stage) return; let niveau = 'auto';
    r.brancheReglages(toile);
    r.surReglages((o) => {
      if (o.qualite !== niveau) { niveau = o.qualite; if (o.qualite !== 'auto') { stage.setLevel(o.qualite); for (const s of this.systemes) if (s !== stage) s.setQuality?.(stage.ctx.quality); } }
      stage.resolution.fixe = o.dynamique ? undefined : o.resolution; stage.post.exposition = o.luminosite;
      if (hud) { for (const k of Object.keys(hud.reglages) as never[]) if (k in o) hud.reglages[k] = o[k]; hud.applique(); }
    });
  }

  // ───────────── Partie
  /** ouverture : la partie commence par un plan sur le paysage */
  async lance(state: PlayerState, place: SaveSlot | null, ouverture = false) {
    this.accueil?.ferme(); this.accueil = null;
    if (this.etat === 'chargement') return; this.etat = 'chargement'; this.place = place; this.presse = true; this.ferme();
    try {
      const world = await this.charges(), c = await this.ecranCharge(world.zoneAt(state.pos.x, state.pos.z)); c?.progres(0.04, 'On déplie la carte');
      if (!this.stage) c?.progres(0.08, 'On plante les forêts'); void this.suit(c); const { fin } = await this.prepare();
      this.garde ??= await charge<typeof import('./sim/save')>('sim/save');
      this.fenetres?.dispose(); this.robot = null; const [sim, fen] = await this.partie(state); this.sim = sim; this.fenetres = fen; void fen?.pret.catch((e) => this.faute('fenêtres', e)); void this.portrait(sim);
      // les créatures des environs se préparent pendant que le décor se décode ; si la vue est déjà montée (titre), elles le sont aussi
      const tot = this.systemes.length ? null : mesure('acteurs en avance', this.acteurs?.enter('monde', sim.world, sim))?.catch(() => {});
      await fin; await this.avance; await tot; c?.progres(0.5, 'On réveille les Marches');
      this.plan = ouverture ? (state.playtime < 60 ? 5.2 : 2.6) : 0;
      await this.entre('monde', c);
    } catch (e) { this.arret('Le jeu n’a pas pu démarrer. Il lui faut une carte graphique compatible WebGL 2, avec l’accélération matérielle activée dans le navigateur.', e); }
  }
  private async partie(state: PlayerState): Promise<[Sim, Fenetres | null]> {
    const [{ corps }, { Sim }, pan] = await Promise.all([this.prepare(), charge<typeof import('./sim/index')>('sim/index').then((m) => m!), charge<typeof import('./ui/panels/index')>('ui/panels/index')]);
    const sim = new Sim({ world: await this.charges(), state, seed: Math.floor(Math.random() * 1e9) });
    const deja = sim.events.findIndex((e) => e.t === 'espace'); if (deja >= 0) sim.events.splice(deja, 1);      // la simulation annonce son entrée dans le monde : c'est ce qu'on est en train de charger
    await corps; return [sim, pan?.creeFenetres({ racine: this.racine, sim, acteurs: this.acteurs ?? undefined }) ?? null];
  }
  private async ecranCharge(lieu: Parameters<Chargement['debut']>[0]['lieu']) {
    this.chargement ??= (await charge<typeof import('./ui/screens/chargement')>('ui/screens/chargement'))?.creeChargement(this.racine) ?? null;
    const d = this.sim?.dungeon; this.chargement?.debut({ lieu, heroique: !!d && this.sim!.heroic, palier: d?.id === 'faille' ? this.sim!.tier : undefined }); return this.chargement;
  }
  private async suit(c: Chargement | null) { while (!this.stage) await new Promise((ok) => setTimeout(ok, 50)); c?.suit(this.stage.ctx.assets.progress, 0.08, 0.48); }

  /** Construit la vue du lieu où se trouve le héros, puis la fait vivre trois images : textures, corps et effets sont en place. */
  private async installe(space: 'monde' | DungeonId, sim: Sim, fait = () => {}) {
    const data = sim.dungeon ?? sim.world, l = this.etat === 'chargement' ? this.systemes : this.systemes.filter((s) => s.name !== 'son' && s.name !== 'ecrans');      // derrière l'écran titre : sa musique continue, aucun conseil ne paraît
    // la caméra se pose avant que le décor ne choisisse ce qu'il montre
    this.camera?.enter(space, data, sim); this.camera?.update(PAS, sim, 1); this.stage!.ctx.camera.updateMatrixWorld();
    await Promise.all(l.map(async (s) => { try { if (s !== (this.camera as ViewSystem | null)) await mesure(`entrée ${s.name}`, s.enter?.(space, data, sim)); } catch (e) { this.faute(s.name, e); } fait(); }));
    try { this.acteurs?.update(1, sim, 1); } catch (e) { this.faute('acteurs', e); }             // les corps du lieu quitté finissent de se dissoudre hors champ
    for (let i = 0; i < 3; i++) this.vue(PAS, 1, false, sim, l);
  }
  /** Entre dans un lieu, derrière l'écran de chargement. */
  private plan = 0;
  private async entre(space: 'monde' | DungeonId, c: Chargement | null) {
    const sim = this.sim!, stage = this.stage!; this.lieu = space; let fait = 0;
    c?.suit(() => ({ loaded: fait, total: this.systemes.length }), 0.5, 0.86);
    await this.installe(space, sim, () => { fait++; }); if (this.plan) { this.camera?.ouverture(sim, this.plan); this.vue(PAS, 1); this.plan = 0; }
    c?.progres(0.88, 'On allume les lanternes');
    await Promise.all([mesure('précompilation', stage.precompile()), Promise.race([this.fenetres?.pret.catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))])]); stage.teleported();
    await c?.fin(); this.leve();
    this.avant = performance.now(); this.reste = 0; this.sale = performance.now(); this.entrees?.relacheTout(); this.etat = 'jeu'; this.mesures.oublie(); this.sauve();
  }
  /** Le héros a changé de lieu : l'image se fige, fondu, chargement, puis la partie reprend. */
  private async change(space: 'monde' | DungeonId) {
    this.etat = 'chargement'; this.ferme(); await this.baisse();
    try { const p = this.sim!.player.pos; await this.entre(space, await this.ecranCharge(space === 'monde' ? this.sim!.world.zoneAt(p.x, p.z) : space)); }
    catch (e) { this.arret('Ce lieu n’a pas pu s’ouvrir.', e); }
  }

  // ───────────── Boucle
  private image = (t: number) => {
    requestAnimationFrame(this.image);
    const ms = t - this.avant; this.avant = t; if (this.etat !== 'jeu' || !this.sim) return;
    const sim = this.sim, t0 = performance.now(), dt = Math.min(0.1, Math.max(0, ms / 1000)), M = this.mesures, cam = this.camera;
    const modal = !this.robot && !!this.hud?.modal(); this.dialogue(modal, sim); const fige = !!this.menu || !!this.fenetres?.ouverte || (modal && t0 > this.figeA); if (!modal) this.figeA = t0 + 350;    // l'élan du héros retombe avant que le dialogue ne fige tout
    let it = this.vide;
    if (this.entrees) { this.entrees.contexte = fige || modal ? 'menu' : 'jeu'; if (cam) it = this.entrees.maj(dt, sim, cam); if (fige || modal || this.robot) it = this.vide; }
    if (it !== this.vide && it.pressed.has('interagir') && this.fenetres?.pour(sim.interaction())) it.pressed.delete('interagir');

    let tr = 0; if (!fige) {
      this.reste += dt * this.vitesse; let n = 0; const max = MAX_PAS * Math.max(1, this.vitesse);
      while (this.reste >= PAS && n++ < max && !this.suivant) {
        this.reste -= PAS;
        try { if (this.robot) { const t = performance.now(); it = this.robot.pas(); tr += performance.now() - t; } sim.step(PAS, it); this.rates = 0; } catch (e) { this.faute('simulation', e); if (++this.rates > 20) return this.arret('La partie s’est arrêtée sur une erreur. Votre dernière sauvegarde est intacte.', e); }
        if (this.invincible) sim.player.hp = sim.player.maxHp;
        this.distribue(sim);
      }
      if (n > max) this.reste = 0;                                          // image trop longue : le temps ralentit plutôt que de s'emballer
    }
    const t1 = performance.now(); M.poste('simulation', t1 - t0 - tr); M.poste('robot', tr);      // le robot cherche son chemin : ce temps n'existe pas pour un joueur
    if (this.robot) this.accompagne(dt); if ((this.veille -= dt) <= 0 && !fige) { this.veille = 1; void this.portrait(sim); this.devance(sim); }
    if (this.suivant) { const s = this.suivant; this.suivant = null; void this.change(s); return; }
    this.vue(dt, fige ? 1 : this.reste / PAS, fige && !modal);
    try { this.fenetres?.image(dt); } catch (e) { this.faute('fenêtres', e); }
    const t2 = performance.now(); try { this.stage!.render(dt); } catch (e) { this.faute('rendu', e); }
    const t3 = performance.now(); M.poste('rendu', t3 - t2); M.image(ms, t3 - t0);
    if (t3 - this.sale > SAUVEGARDE * 1000 && sim.player.combatUntil < sim.time && !sim.player.dead) this.sauve();
  };
  /** fige : les corps et les effets s'arrêtent, le vent et l'eau continuent */
  private vue(dt: number, alpha: number, fige = false, sim = this.sim!, l = this.systemes) {
    for (let i = 0; i < l.length; i++) {
      const s = l[i]; if (!s.update) continue; const t = performance.now();
      try { s.update(fige && (s.name === 'acteurs' || s.name === 'vfx') ? 0 : dt, sim, alpha); } catch (e) { this.faute(s.name, e); }
      this.mesures.poste(s.name, performance.now() - t);
    }
  }
  private distribue(sim: Sim) {
    const E = sim.events;
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; try { this.entrees?.onEvent(e, sim); this.fenetres?.evenement(e); this.robot?.evenement(e); } catch (x) { this.faute('événements', x); }
      for (const s of this.systemes) if (s.onEvent) try { s.onEvent(e, sim); } catch (x) { this.faute(s.name, x); }
      if (e.t === 'espace') this.suivant = e.space; else if (e.t === 'niveau' || (e.t === 'quete' && e.state === 'rendue')) this.sale = 0;
    }
    E.length = 0;
  }
  /** habitant à qui le joueur parle : la caméra le cadre tant que le dialogue est ouvert */
  private parle = ''; private face: Actor | null = null;
  private dialogue(modal: boolean, sim: Sim) {
    if (!modal) { this.parle = ''; if (this.face) { this.face = null; this.camera?.dialogue(null); } return; }
    if (this.face || !this.parle) return;
    for (const a of sim.actors.values()) if ((a.ai.npc as Npc | undefined)?.id === this.parle) { this.face = a; this.camera?.dialogue(a); return; }
  }
  /** Visage du héros dans le médaillon du HUD, refait quand son apparence change. */
  private veille = 0; private visage: { v: Vitrine; toile: HTMLCanvasElement } | null = null; private allure = ''; private seance: Promise<void> | null = null;
  private portrait(sim: Sim) { return (this.seance ??= this.photographie(sim).catch((e) => this.faute('portrait', e)).finally(() => { this.seance = null; })); }
  private async photographie(sim: Sim) {
    const { acteurs, hud, stage } = this; if (!acteurs || !hud || !stage) return; const m = await charge<typeof import('./view/actors/index')>('view/actors/index'), look = m!.lookJoueur(sim.state), cle = JSON.stringify(look); if (cle === this.allure) return; this.allure = cle;
    if (!this.visage) { const toile = document.createElement('canvas'); toile.style.cssText = 'position:fixed;left:-999px;width:192px;height:192px'; this.visage = { v: new m!.Vitrine(acteurs, toile), toile }; }
    const { v, toile } = this.visage, r = stage.ctx.renderer; await v.montre(look); v.zoom = 1; v.yaw = 0.42;
    const avant = r.getRenderTarget(); r.setRenderTarget(stage.post.hdr); const compile = r.compileAsync(v.scene, v.cam); r.setRenderTarget(avant); await compile;      // le pilote compile à côté : le premier rendu n'attend plus
    const un = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!, vide = () => { un.clearRect(0, 0, 1, 1); un.drawImage(toile, toile.width / 2, toile.height / 2, 1, 1, 0, 0, 1, 1); return !un.getImageData(0, 0, 1, 1).data[3]; };
    document.body.append(toile); for (let i = 0; i < 90 && (i < 14 || vide()); i++) { v.rend(0.1); await new Promise((ok) => setTimeout(ok, 30)); }      // le cadrage glisse jusqu'au visage ; l'image revient de la carte quelques instants plus tard
    toile.remove(); hud.portrait(toile);
  }
  /** Le héros approche d'un donjon : ses créatures se chargent une par une, l'entrée n'attend plus qu'elles soient lues. */
  private vus = new Set<string>();
  private devance(sim: Sim) {
    if (sim.dungeon || !this.acteurs) return; const p = sim.player.pos;
    for (const q of sim.world.pois) if (q.dungeon && !this.vus.has(q.dungeon) && Math.hypot(q.x - p.x, q.z - p.z) < 160) {
      this.vus.add(q.dungeon); const l = Object.values(registry.data.monsters).filter((d) => d.dungeons?.includes(q.dungeon!) && !d.decor), modeles = this.acteurs.modeles;
      void (async () => { for (const d of l) { await modeles.charge(d.model, d.tint).catch(() => {}); await new Promise((ok) => setTimeout(ok, 250)); } })(); return;
    }
  }
  /** Note une erreur. Un système qui échoue trente fois est débranché ; le jeu continue sans lui. */
  private faute(qui: string, e: unknown) {
    const n = (this.fautes.get(qui) ?? 0) + 1; this.fautes.set(qui, n); if (n <= 3) console.error(`« ${qui} » a échoué`, e);
    if (n === 30) { const i = this.systemes.findIndex((s) => s.name === qui); if (i >= 0 && this.systemes[i] !== this.stage) { this.systemes.splice(i, 1); console.error(`« ${qui} » est débranché après trente erreurs.`); } }
    if (qui === 'rendu' && n > 120) this.arret('L’affichage ne répond plus.', e);
  }
  private arret(texte: string, e?: unknown, bouton = 'Recharger le jeu') {
    if (e) console.error(texte, e); this.etat = 'titre'; const P = this.panne; P.querySelector('h1')!.textContent = 'La lanterne s’est éteinte'; P.querySelector('p')!.textContent = texte; P.querySelector('small')!.textContent = e ? String((e as Error).message ?? e) : '';
    const b = P.querySelector('button')!; b.textContent = bouton; b.onclick = () => location.reload(); P.hidden = false; b.focus();
  }
  /** Carte graphique perdue (pilote redémarré, veille, trop d'onglets) : la moitié des textures est calculée sur elle, tout reconstruire sur place serait plus long
   *  que recharger. La partie est sauvée et la page y revient seule ; si cela se répète dans la minute, elle attend le joueur. */
  private eteinte() {
    if (this.etat === 'jeu' || this.etat === 'chargement') { this.sauve(); if (this.place) sessionStorage.setItem('ambrelune.reprise', String(this.place)); }
    const der = Number(sessionStorage.getItem('ambrelune.eteinte')) || 0; sessionStorage.setItem('ambrelune.eteinte', String(Date.now()));
    this.arret(this.place ? 'Votre ordinateur a repris la carte graphique au jeu. Votre partie est sauvegardée : elle reprend où vous étiez.' : 'Votre ordinateur a repris la carte graphique au jeu.', undefined, 'Reprendre');
    if (Date.now() - der > 60000) { const va = () => { if (!document.hidden) setTimeout(() => location.reload(), 2500); else document.addEventListener('visibilitychange', va, { once: true }); }; va(); }
  }

  // ───────────── Menus
  private commande(c: Commande) {
    if (this.etat !== 'jeu' || !this.sim) return;
    if (this.fenetres?.ouverte) { if (c === 'menu') this.fenetres.ferme(); return; }
    if (c === 'personnage' || c === 'talents' || c === 'grimoire') { if (!this.menu) this.fenetres?.bascule(c as NomFenetre); return; }
    if (c === 'menu' || c === 'carte' || c === 'quetes' || c === 'codex') void this.ouvreEcran(c);
  }
  private ferme() { const m = this.menu; this.menu = null; m?.ferme(); this.fenetres?.ferme(); }
  private ouvreMenu() { if (!this.menu) void this.ouvreEcran('menu'); }
  /** Écrans plein cadre. Ils se ferment seuls (touche retour) et préviennent par « fermee ». */
  private async ouvreEcran(c: Plein, quete?: string) {
    if (this.menu) { this.ferme(); return; }
    const garde = (this.menu = { ferme() {} }), m = await charge(`ui/screens/${c}`), cree = m?.[ECRANS[c]] as ((r: HTMLElement, s: Sim, o: object) => { ferme(): void }) | undefined;
    if (this.menu !== garde || !this.sim) return;
    if (!cree) console.error(`écran « ${c} » : ${ECRANS[c]} introuvable`);
    let e: { ferme(): void } | null = null; const fermee = () => { if (this.menu === e) this.menu = null; };
    const vers = (x: Plein | NomFenetre, q?: string) => { this.ferme(); if (x in ECRANS) void this.ouvreEcran(x as Plein, q); else this.fenetres?.ouvre(x as NomFenetre); };
    this.menu = e = cree?.(this.racine, this.sim, { fermee, quete, carte: (id: string) => vers('carte', id), ouvre: vers, options: () => void this.options(), sauve: () => this.sauve(), quitte: () => this.quitte() }) ?? null;
    if (c === 'menu') this.sauve();
  }
  private async options() {
    const [o, i] = await Promise.all([charge<typeof import('./ui/screens/options')>('ui/screens/options'), charge<typeof import('./input/index')>('input/index')]);
    if (o && i) o.creeOptions(this.racine, this.entrees?.profil ?? new i.Profil(), { entrees: this.entrees });
  }
  /** retour au titre : la page repart de zéro, ce qui rend toute la mémoire de la carte graphique */
  private quitte() { this.sauve(); sessionStorage.setItem('ambrelune.titre', '1'); setTimeout(() => location.assign(location.pathname), 60); }

  // ───────────── Sauvegarde
  private garde: typeof import('./sim/save') | null = null;
  /** immédiate : elle doit aboutir même quand la page se ferme */
  sauve() {
    const s = this.sim; if (!s || !this.place || (this.etat !== 'jeu' && this.etat !== 'chargement')) return; this.sale = performance.now(); s.serialize();
    const r = this.garde?.saveSlot(this.place, s.state); if (r && !r.ok) console.warn('sauvegarde refusée :', r.why);
  }

  // ───────────── Robot et essais
  mene(o: OptionsRobot | null) { this.robot = o && this.sim ? new Robot(this.sim, o) : null; this.entrees?.relacheTout(); }
  /** avec le robot aux commandes, la caméra reste dans son dos et les dialogues se ferment seuls */
  private accompagne(dt: number) {
    const c = this.camera, s = this.sim!; if (c && !s.lockId) c.yaw = wrap(c.yaw + wrap(s.player.yaw - c.yaw) * (1 - Math.exp(-dt * 1.6)));
    if (this.hud?.modal() && !s.player.dead) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
  }
  invincibles(on: boolean) { this.invincible = on; if (this.sim) this.sim.player.invul = on; }
  /** noms des systèmes et modules qui ont échoué, avec le nombre de fois */
  pannes() { return Object.fromEntries(this.fautes); }
  /** traite tout de suite un changement de lieu demandé hors de la boucle */
  async saute() { this.distribue(this.sim!); const s = this.suivant; this.suivant = null; if (s) await this.change(s); }
  async pose(p: Vec3) { const s = this.sim!; s.teleport(s.player, s.groundAt(p.x, p.z)); await this.change(this.lieu); }
}
