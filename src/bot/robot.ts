// Robot joueur : joue l'histoire du début à la fin comme une personne. Il n'agit que par une Intent à chaque pas et par sim.cmd() ; il lit ce que
// l'interface montre (quêtes, repères, étal, comparaison d'objets). Marche dans Node (tools/partie.ts) et dans le navigateur (window.__jeu.robot).
//   const r = new Robot(sim, { habilete: 0.6 });  à chaque pas : sim.step(1 / 60, r.pas()); for (const e of sim.events) r.evenement(e);
import { BOSSES } from '../data/bosses';
import { CONSUMABLES } from '../data/consumables';
import { goldUnit } from '../data/items';
import { MAIN_CHAIN, objectiveCount, QUESTS, type Objective, type QuestDef } from '../data/quests';
import { MAX_LEVEL } from '../sim/curves';
import { available, enderOf, nextMain, timeLeft } from '../sim/quests';
import type { Sim } from '../sim/sim';
import type { Act } from '../sim/stats';
import type { DungeonId, Intent, Rarity, SimEvent, Vec3 } from '../sim/types';
import type { DungeonData, Npc, SpawnArea } from '../world/types';
import { CarteDonjon, carteDe, cheminProche, type Pt } from './chemins';
import { Combat } from './combat';
import { apprend, choix, marchande, potions, regleBarre, sacPlein, sEquipe } from './gestion';

export interface OptionsRobot {
  /** 0 = débutant, 0,6 = joueur moyen, 1 = expert */
  habilete?: number;
  /** part des quêtes secondaires acceptées, 0 à 1 (celles des montures le sont toujours) */
  secondaires?: number;
  graine?: number;
  /** branche de talents, 0 à 2 */
  branche?: number;
}
export interface Mort { t: number; niveau: number; lieu: string; tueur: string }
export interface Blocage { t: number; lieu: string; x: number; z: number; but: string; quoi: string }
export interface Bilan {
  /** temps de jeu (s) à l'arrivée de chaque niveau ; index = niveau */
  niveaux: number[]; lieux: Record<string, number>; activites: Record<string, number>; morts: Mort[]; blocages: Blocage[]; quetes: { id: string; t: number; niveau: number }[];
  boss: { id: string; t: number; niveau: number; duree: number; essais: number; potions: number }[]; or: number; butin: Partial<Record<Rarity, number>>; tues: Record<string, number>; fini: boolean;
}

const M_MONTURES = new Set(['s_cheval', 's_oeuf']), JOUEUR_HABILE = new Set(['s_brigands', 's_danse', 's_quarante_un']);
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const cap = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, b.z - a.z);
type But = { q: QuestDef; faire: 'accepte' | 'rend'; npc: string } | { q: QuestDef; faire: 'objectif'; i: number; o: Objective } | { faire: 'marchand'; npc: string } | { faire: 'chasse' };

export class Robot {
  readonly bilan: Bilan = { niveaux: [], lieux: {}, activites: {}, morts: [], blocages: [], quetes: [], boss: [], or: 0, butin: {}, tues: {}, fini: false };
  readonly combat: Combat; readonly o: Required<OptionsRobot>;
  /** ce que le robot est en train de faire, en clair */
  dit = '';
  private it: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
  private g: number; private npcs = new Map<string, Npc>(); private villes: { x: number; z: number; r: number }[];
  private but: But | null = null; private revoir = 0; private refus = new Set<string>(); private passe = new Map<string, number>();
  // déplacement
  private route: Pt[] = []; private etape = 0; private vers: Pt | null = null; private refaire = 0; private proche = false; private finA = 0; private evite = new Set<number>();
  private ref: Pt = { x: 0, z: 0 }; private refA = 0; private coince = 0; private ecart: { yaw: number; fin: number } | null = null; private monteA = 0; private visee: Pt = { x: 1e9, z: 0 }; private reste = Infinity; private gagneA = 0;
  // chasse
  private vues = new Map<string, number>(); private aire: SpawnArea | null = null; private coin = 0; private videA = 0;
  // lieux
  private carte: CarteDonjon | null = null; private faits = new Set<string>(); private entreA = 0;
  private echecs = new Map<string, number>(); private attend = new Map<string, number>(); private bossA = 0; private bossId = ''; private potionsA = 0;
  private butins = new Map<number, number>(); private mortA = 0; private reposA = 0; private tueur = ''; private marcheA = -999; private equipeA = 0;

  constructor(private sim: Sim, o: OptionsRobot = {}) {
    this.o = { habilete: 0.6, secondaires: 0.5, graine: 1, branche: 0, ...o };
    this.g = this.o.graine * 7919 + 13; this.combat = new Combat(sim, this.o.habilete, () => this.alea());
    for (const s of sim.world.settlements) for (const n of s.npcs) this.npcs.set(n.id, n);
    this.villes = sim.world.pois.filter((p) => p.kind === 'village' || p.kind === 'capitale');
    this.bilan.niveaux[sim.state.level] = sim.state.playtime;
    this.range(); this.lieuChange();
  }
  private alea() { this.g = (this.g * 1103515245 + 12345) % 2147483648; return this.g / 2147483648; }
  get lieu() { return this.sim.dungeon?.id ?? (this.sim.place.zone || this.sim.world.zoneAt(this.sim.player.pos.x, this.sim.player.pos.z)); }
  private range() { apprend(this.sim, this.o.branche); regleBarre(this.sim); sEquipe(this.sim); }
  private lieuChange() {
    this.combat.vide(); this.route = []; this.vers = null; this.carte = this.sim.dungeon ? new CarteDonjon(this.sim.dungeon) : null; this.but = null; this.revoir = 0;
    this.faits.clear(); this.plan = null; this.planA = 0; this.butins.clear(); this.entreA = this.sim.time; this.ref = { ...this.sim.player.pos }; this.refA = this.sim.time; this.coince = 0;
  }
  private bloque(quoi: string) {
    const p = this.sim.player.pos;
    this.bilan.blocages.push({ t: Math.round(this.sim.state.playtime), lieu: this.lieu, x: Math.round(p.x), z: Math.round(p.z), but: this.dit, quoi });
  }

  // ───────────── Événements
  evenement(e: SimEvent) {
    const s = this.sim, st = s.state, me = s.player.id, B = this.bilan;
    this.combat.evenement(e);
    switch (e.t) {
      case 'niveau': B.niveaux[e.level] = st.playtime; this.range(); this.revoir = 0; break;
      case 'espace': this.lieuChange(); break;
      case 'reapparait': this.combat.vide(); this.route = []; this.vers = null; this.planA = 0; this.but = null; break;
      case 'or': if (e.amount > 0) B.or += e.amount; break;
      case 'ramasse': if (e.drop.item) { const r = e.drop.item.rarity; B.butin[r] = (B.butin[r] ?? 0) + 1; this.equipeA = 1; } break;
      case 'degats': if (e.dst === this.gainId && e.src === me) this.gainA = s.time; if (e.dst === me && e.amount > 0) { const a = s.actors.get(e.src); this.tueur = a && a !== s.player ? a.name + (a.rank === 'normal' ? '' : ` (${a.rank})`) : e.src === me ? 'Chute' : 'Piège'; } break;
      case 'mort': if (e.killer === me) { const a = s.actors.get(e.id); if (a) B.tues[a.rank] = (B.tues[a.rank] ?? 0) + 1; } break;
      case 'joueur_mort':
        B.morts.push({ t: Math.round(st.playtime), niveau: st.level, lieu: this.lieu, tueur: this.tueur }); this.mortA = s.time;
        if (this.bossId) { const n = (this.echecs.get(this.bossId) ?? 0) + 1; this.echecs.set(this.bossId, n); }
        break;
      case 'boss_debut': if (s.actors.get(e.id)?.kind === 'boss') { this.bossId = s.actors.get(e.id)!.defId; this.bossA = st.playtime; this.potionsA = potions(st); } break;
      case 'boss_fin': if (e.win && this.bossId) B.boss.push({ id: this.bossId, t: Math.round(st.playtime), niveau: st.level, duree: Math.round(st.playtime - this.bossA), essais: (this.echecs.get(this.bossId) ?? 0) + 1, potions: this.potionsA - potions(st) }); this.bossId = ''; break;
      case 'quete': if (e.state === 'rendue') { B.quetes.push({ id: e.id, t: Math.round(st.playtime), niveau: st.level }); if (e.id === MAIN_CHAIN[MAIN_CHAIN.length - 1]) B.fini = true; } if (e.state !== 'progres') this.revoir = 0; this.passe.set(e.id, 0); break;
    }
  }

  // ───────────── Un pas
  pas(): Intent {
    const s = this.sim, p = s.player, it = this.it, now = s.time, B = this.bilan;
    it.mx = it.mz = 0; it.sprint = it.up = it.down = false; it.pressed.clear(); it.held.clear(); it.released.clear();
    B.lieux[this.lieu] = (B.lieux[this.lieu] ?? 0) + s.dt;
    let fait = 'voyage';
    if (p.dead) { this.dit = 'mort'; fait = 'mort'; if (now > this.mortA + 4) this.releve(); }
    else if (this.lutte()) fait = 'combat';
    else if (this.soigne()) fait = 'repos';
    else if (this.butin()) fait = 'butin';
    else { if (this.equipeA && p.combatUntil < now) { this.equipeA = 0; sEquipe(s); } if (s.dungeon) { this.donjon(s.dungeon); fait = 'donjon'; } else this.dehors(); }
    B.activites[fait] = (B.activites[fait] ?? 0) + s.dt;
    return it;
  }
  private releve() {
    const s = this.sim, id = s.dungeon?.boss.id;
    s.cmd({ t: 'reapparaitre' });
    // trois défaites contre le même boss : on revient un niveau plus tard
    if (id && (this.echecs.get(id) ?? 0) % 3 === 0 && (this.echecs.get(id) ?? 0) > 0 && s.state.level < MAX_LEVEL) { this.attend.set(id, s.state.level + 1); s.cmd({ t: 'sortir' }); }
    this.bossId = '';
  }
  private presse(k: 'interagir' | 'monture' | 'saut') { this.it.pressed.add(k); }

  /** Se bat s'il le faut. Vrai = le pas est pris. */
  private lutte(): boolean {
    const s = this.sim, p = s.player, o = this.but && 'o' in this.but ? this.but.o : null, enSelle = !!s.ctl.mount, D = s.dungeon;
    if (enSelle && (s.ctl.airborne || p.loco === 'cheval') && this.vers && dist(p.pos, this.vers) > 25) return false;    // au galop, on ne s'arrête pas pour des loups
    const enForme = p.hp > p.maxHp * (D ? 0.7 : 0.55), nom = o?.k === 'tuer' ? o.name : undefined;
    const proie = (a: Act) => {
      const d = dist(a.pos, p.pos); if (!enForme || a.def?.inerte) return false;
      if (D) return a.kind === 'boss' ? d < D.boss.arena - 2 && p.hp > p.maxHp * 0.9 : d < 17 && s.sees(p, a);
      if (o && (o.k === 'tuer' || o.k === 'collecter' || o.k === 'defi') && o.ids.includes(a.defId) && (!nom || a.name.includes(nom))) return d < 55;
      if (this.but?.faire === 'chasse' && a.rank !== 'ultra') return d < 45 && a.level <= s.state.level + 3;
      return o?.k === 'defendre' && d < 45;
    };
    const c = this.combat.vise(D ? 34 : 56, proie);
    if (!c) { if (s.lockId) this.it.pressed.add('verrou'); return false; }
    this.dit = `combat : ${c.name}`;
    if (enSelle) { if (s.ctl.airborne) return false; this.presse('monture'); return true; }
    const d = s.dist(p, c), duel = c.kind === 'boss' && c.combatUntil > s.time; let route: Pt | null = null;
    // cible qu'on n'arrive pas à toucher (perchée, derrière un mur ou une grille) : on se replace, puis on l'oublie une minute
    if (c.id !== this.gainId || d < this.gainD - 1) { this.gainId = c.id; this.gainD = d; this.gainA = s.time; }
    const vain = s.time - this.gainA;
    // combat qui n'avance plus (il se soigne, il rentre chez lui et revient) : on passe son chemin
    if (c.id !== this.duelId || c.hp < this.duelHp - c.maxHp * 0.02) { this.duelId = c.id; this.duelHp = c.hp; this.duelA = s.time; }
    if (s.time - this.duelA > 100 && c.kind !== 'boss') { this.combat.ignore.set(c.id, s.time + 180); this.duelId = 0; this.bloque(`combat sans fin : ${c.name}`); return true; }
    if (vain > 20 && c.kind !== 'boss') { this.combat.ignore.set(c.id, s.time + 60); this.gainId = 0; this.bloque(`cible hors d'atteinte : ${c.name}`); return true; }
    if ((d > 9 && c.combatUntil < s.time) || !s.sees(p, c) || vain > 8) { this.mene(c.pos, 2); route = this.route[this.etape] ?? c.pos; if (!duel && (d > 24 || !s.sees(p, c) || vain > 8)) { this.marche(true); return true; } }
    // un objet de quête au sol se ramasse en marchant dessus, même au milieu du combat
    if (c.kind !== 'boss') route ??= s.drops.filter((x) => x.quest && dist(x.pos, p.pos) < 16).sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0]?.pos ?? null;
    this.combat.agit(this.it, route);
    this.ref.x = p.pos.x; this.ref.z = p.pos.z; this.refA = this.gagneA = s.time; this.reste = Infinity; this.coince = 0;      // danser n'est pas être coincé
    return true;
  }
  private duelId = 0; private duelHp = 0; private duelA = 0; private gainId = 0; private gainA = 0; private gainD = 0;

  private soigne(): boolean {
    const s = this.sim, p = s.player, D = s.dungeon, v = p.hp / p.maxHp;
    if (s.ctl.mount || p.combatUntil > s.time) return false;
    if (v < (D ? 0.55 : 0.45)) this.reposA = 1;
    if (!this.reposA || v > (D ? 0.92 : 0.8)) { this.reposA = 0; return false; }
    this.dit = 'reprend son souffle';
    return true;
  }

  private butin(): boolean {
    const s = this.sim, p = s.player; if (!s.drops.length || (s.ctl.mount && this.vers)) return false;
    let best = null as (typeof s.drops)[number] | null, bd = 26;
    const plein = s.state.bag.length >= s.state.bagSize;
    for (const d of s.drops) { if (d.quest || (d.item && plein)) continue; const x = dist(d.pos, p.pos); if (x < bd && Math.abs(d.pos.y - p.pos.y) < 6 && (this.butins.get(d.id) ?? 0) < 9) { bd = x; best = d; } }
    if (!best) return false;
    this.dit = 'ramasse'; this.butins.set(best.id, (this.butins.get(best.id) ?? 0) + s.dt);
    if (this.va(best.pos, best.item ? 1.6 : 0.6) && best.item && s.tick % 12 === 0) this.presse('interagir');
    else if (best.item && s.interaction()?.id === String(best.id) && s.tick % 12 === 0) this.presse('interagir');
    return true;
  }

  // ───────────── Déplacement
  /** Prépare le chemin vers un point ; refait s'il a bougé ou vieilli. */
  private mene(but: Pt, arret: number) {
    const s = this.sim, p = s.player.pos, now = s.time, d = dist(p, but);
    if (this.vers && dist(this.vers, but) < Math.max(1.5, arret, d * 0.12) && now < this.refaire && this.etape < this.route.length) return;
    if (dist(this.visee, but) > Math.max(6, d * 0.12)) { this.visee = { x: but.x, z: but.z }; this.reste = Infinity; this.gagneA = now; }
    this.vers = { x: but.x, z: but.z }; this.etape = 0; this.proche = false;
    if (this.carte) { const c = this.carte.chemin(p, but); this.route = c?.length ? c : [this.vers]; if (c && arret < 1.5) this.route.push(this.vers); this.refaire = now + 6; return; }
    const l = this.enVille(but) || (d < 36 && !s.ctl.mount) ? cheminProche(s, but) : null;
    if (l) { this.route = l; this.proche = true; this.refaire = now + 5; if (arret < 1.5) l.push(this.vers); }
    else { this.route = carteDe(s.world).chemin(p, but, this.evite); this.refaire = now + (d < 60 ? 5 : 45); }
  }
  /** le but et le héros sont dans la même ville : chemin fin, rue par rue */
  private enVille(but: Pt) { const p = this.sim.player.pos, v = this.villes.find((v) => dist(v, but) < v.r + 8); return !!v && dist(v, p) < v.r + 15 && dist(p, but) < 105; }
  /** Va vers un point. Vrai quand on y est. */
  va(but: Pt, arret: number, o: { pied?: boolean; cheval?: boolean } = {}): boolean {
    const s = this.sim, p = s.player, d = dist(p.pos, but), m = s.ctl.mount, st = s.state;
    if (d <= arret && !s.ctl.airborne) { if (m && !o.cheval) this.selle(); return !m || !!o.cheval; }
    const ville = !s.dungeon && !s.ctl.airborne && this.enVille(but);
    if (ville && !this.proche && s.time > this.finA) { this.finA = s.time + 5; this.vers = null; }
    this.mene(but, arret);
    // monture : le dragon pour les grandes distances, le cheval pour le reste
    if (!s.dungeon && s.time > this.monteA) {
      const veut = o.pied ? null : st.mounts.dragon && !o.cheval && d > 260 ? 'dragon' : st.mounts.cheval && (o.cheval || d > 70) ? 'cheval' : null;
      if (!m && veut) { if (p.combatUntil < s.time) { this.monteA = s.time + 1.5; if (!s.cmd({ t: 'monture', mount: veut }).ok) this.monteA = s.time + 3; else this.vers = null; } }
      else if (m && !s.ctl.airborne && (o.pied || (d < Math.max(ville ? 60 : 9, arret) && !o.cheval) || (m === 'dragon' && !veut) || (m === 'dragon' && d < 200))) this.selle();
    }
    if (m === 'dragon') this.vole(but, d); else this.marche(true);
    return false;
  }
  private selle() { if (this.sim.time > this.monteA) { this.monteA = this.sim.time + 1; this.presse('monture'); this.vers = null; } }

  private vole(but: Pt, d: number) {
    const s = this.sim, p = s.player, it = this.it, y = cap(p.pos, but), sp = s.space;
    it.mx = Math.sin(y); it.mz = Math.cos(y); it.aimYaw = y; it.aimPitch = 0; it.sprint = d > 300;
    if (!s.ctl.airborne) { it.up = true; return; }
    let sol = -1e9; for (let k = 0; k <= 150; k += 25) sol = Math.max(sol, sp.heightAt(p.pos.x + it.mx * k, p.pos.z + it.mz * k));
    const alt = p.pos.y - sol, ici = p.pos.y - sp.heightAt(p.pos.x, p.pos.z);
    if (d < 40 + s.ctl.speed * 0.4) { if (s.time > this.monteA) this.selle(); }                        // saute : la chute est freinée jusqu'au sol
    else if (alt < 62) it.up = true; else if (ici > 140 && d < 700) it.down = true;
  }

  /** Avance d'un pas sur la route préparée. */
  private marche(vite: boolean) {
    const s = this.sim, p = s.player, it = this.it, now = s.time, cheval = s.ctl.mount === 'cheval', tol = s.dungeon || this.proche ? 0.8 : cheval ? 7 : 4;
    while (this.etape < this.route.length - 1) {
      const a = this.route[this.etape], b = this.route[this.etape + 1], L = dist(a, b) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, dx = p.pos.x - a.x, dz = p.pos.z - a.z;
      // étape dépassée : seulement si l'on est déjà sur le segment suivant, pas à côté (l'eau au pied d'un ponton)
      if (dist(p.pos, a) < tol || (dx * ux + dz * uz > 0 && Math.abs(dx * uz - dz * ux) < tol && dist(p.pos, a) < tol * 2.5)) this.etape++; else break;
    }
    const c = this.route[Math.min(this.etape, this.route.length - 1)] ?? this.vers; if (!c) return;
    if (this.etape >= this.route.length - 1 && dist(p.pos, c) < 0.5) this.etape = this.route.length;
    let y = this.proche || (s.dungeon && !p.elan) ? cap(p.pos, c) : s.steer(p, c as Vec3);
    if (this.ecart) { if (now > this.ecart.fin) this.ecart = null; else y = this.ecart.yaw; }
    it.mx = Math.sin(y); it.mz = Math.cos(y); it.aimYaw = y; it.aimPitch = -0.1; it.sprint = vite && (p.combatUntil < now || p.stamina > 60);
    if (cheval && this.etape >= this.route.length - 2 && dist(p.pos, c) < 14) it.sprint = false;
    // coincé ? saut, puis pas de côté, puis nouveau chemin fin, puis on laisse la monture et on fuit cette case
    if (now - this.refA < 1) return;
    const bouge = dist(p.pos, this.ref); this.ref.x = p.pos.x; this.ref.z = p.pos.z; const dt = now - this.refA; this.refA = now;
    // tourner en rond compte aussi : le chemin restant doit raccourcir
    let reste = dist(p.pos, c); for (let i = this.etape + 1; i < this.route.length; i++) reste += dist(this.route[i - 1], this.route[i]);
    if (reste < this.reste - 1.5) { this.reste = reste; this.gagneA = now; }
    if (now - this.gagneA > 12) { this.gagneA = now - 8; this.coince = Math.max(this.coince, 2) + 1; if (s.ctl.mount && !s.ctl.airborne) { this.selle(); this.monteA = now + 12; } }
    else if (dt > 2.5 || bouge > 2.2) { if (this.coince > 0) this.coince -= 0.5; return; } else this.coince++;
    this.presse('saut');
    if (this.coince >= 2) this.ecart = { yaw: y + (this.alea() < 0.5 ? 1 : -1) * (1.2 + this.alea() * 1.2), fin: now + 0.5 + this.alea() * 0.6 };
    if (this.coince >= 3 && cheval) { this.selle(); this.monteA = now + 8; }
    if (this.coince >= 4 && this.vers && !s.dungeon) { const l = cheminProche(s, this.vers); if (l) { this.route = l; this.etape = 0; this.proche = true; this.refaire = now + 6; } }
    if (this.coince >= 4 && s.dungeon) this.refaire = 0;
    if (this.coince >= 8) { const k = carteDe(s.world).caseDe(c); if (!s.dungeon) { this.evite.add(k); this.refaire = 0; this.vers = null; } }
    if (this.coince >= 16) { this.bloque('immobile'); this.coince = 0; if (p.combatUntil < now) { if (s.dungeon) s.cmd({ t: 'sortir' }); else { const w = s.state.waypoints; if (w.length) s.cmd({ t: 'voyager', poi: w[w.length - 1] }); } } }
  }

  // ───────────── Dehors
  private dehors() {
    const s = this.sim;
    if (s.time >= this.revoir || !this.but) { this.revoir = s.time + 8; this.decide(); }
    const b = this.but!; if ('q' in b) this.passe.set(b.q.id, (this.passe.get(b.q.id) ?? 0) + s.dt);
    if (b.faire === 'marchand') { const n = this.npcs.get(b.npc)!; this.dit = `va chez ${n.name}`; if (this.va(n, 3)) { marchande(s); this.marcheA = s.state.playtime; this.revoir = 0; } }
    else if (b.faire === 'chasse') { this.dit = `chasse (niveau ${s.state.level})`; this.chasse((a) => a.level[1] <= s.state.level + 1 && a.level[0] >= s.state.level - 3); }
    else if (b.faire === 'objectif') { this.dit = `${b.q.name} : ${b.o.label}`; this.objectif(b.q, b.i, b.o); }
    else {
      const n = this.npcs.get(b.npc)!; this.dit = `${b.faire === 'rend' ? 'rend' : 'prend'} « ${b.q.name} » (${n.name})`;
      if (this.va(n, 4)) { const r = b.faire === 'rend' ? s.cmd({ t: 'quete_rend', id: b.q.id, choice: choix(s.state, b.q) }) : s.cmd({ t: 'quete_accepte', id: b.q.id }); if (!r.ok) { if (sacPlein(s.state)) this.marcheA = -999; else { this.bloque(`${b.faire} ${b.q.id} : ${r.why}`); this.refus.add(b.q.id); } } else if (b.faire === 'rend') sEquipe(s); this.revoir = 0; }
    }
  }
  /** Veut-il cette quête secondaire ? Toujours la même réponse pour la même partie. */
  private veut(q: QuestDef): boolean {
    if (this.refus.has(q.id)) return false; if (q.chapter || M_MONTURES.has(q.id)) return true;
    if (JOUEUR_HABILE.has(q.id) && this.o.habilete < 0.8) return false;
    let h = this.o.graine * 31; for (const c of q.id) h = (h * 33 + c.charCodeAt(0)) % 100003;
    return (h % 100) / 100 < this.o.secondaires && !q.objectives.some((o) => o.k === 'faille' || o.k === 'defi' && this.o.habilete < 0.8 || (o.k === 'boss' && o.heroic));
  }
  private pret(o: Objective) { return o.k !== 'boss' || o.id === '*' || this.sim.state.level >= Math.max(BOSSES[o.id].niveau - Math.round(Math.max(0, this.o.habilete - 0.5) * 6), this.attend.get(o.id) ?? 0); }

  private decide() {
    const s = this.sim, st = s.state, p = s.player.pos, avant = this.but;
    const marchands = [...this.npcs.values()].filter((n) => n.role === 'marchand').sort((a, b) => dist(a, p) - dist(b, p)), m = marchands[0], prix = CONSUMABLES.potion_vie.value * goldUnit(st.level);
    const manque = sacPlein(st) || (potions(st) < 4 && st.gold > prix * 4);
    if (m && ((manque && (dist(m, p) < 1400 || st.bag.length >= st.bagSize - 1)) || (dist(m, p) < 60 && st.playtime - this.marcheA > 420)) && st.playtime - this.marcheA > 90) { this.but = { faire: 'marchand', npc: m.id }; return; }
    let best: But | null = null, bn = Infinity;
    const note = (b: But, x: Pt | undefined, bonus: number) => { if (!x) return; const n = dist(p, x) - bonus - (avant && 'q' in avant && 'q' in b && avant.q === b.q && avant.faire === b.faire ? 150 : 0); if (n < bn) { bn = n; best = b; } };
    const suite = nextMain(st), poi = (id: string) => s.world.pois.find((q) => q.id === id), zone = suite?.zone;
    for (const [id, e] of Object.entries(st.quests)) {
      const q = QUESTS[id]; if (e.state === 'rendue' || !q || this.refus.has(id)) continue;
      const livre = q.objectives.some((o) => o.k === 'livrer'), prime = (q.chapter ? 350 : 0) + (M_MONTURES.has(id) ? 1200 : 0) + (livre ? 5000 : 0);
      if (e.state === 'prete') { note({ q, faire: 'rend', npc: enderOf(q) }, this.npcs.get(enderOf(q)), prime + 200); continue; }
      // une quête n'avance plus : dix minutes de patience pour l'histoire, six pour une secondaire, qui est alors abandonnée
      if ((this.passe.get(id) ?? 0) > (q.chapter ? 600 : 360)) { this.bloque(`quête ${id} sans progrès`); this.passe.set(id, 0); if (!q.chapter && !M_MONTURES.has(id)) { this.refus.add(id); s.cmd({ t: 'quete_abandon', id }); continue; } }
      const etape = Math.min(...q.objectives.map((o, i) => (e.counts[i] < objectiveCount(o) ? o.s ?? 0 : 99)));
      q.objectives.forEach((o, i) => { if (e.counts[i] < objectiveCount(o) && (o.s ?? 0) <= etape && this.pret(o)) note({ q, faire: 'objectif', i, o }, this.ou(o), prime); });
    }
    const actives = Object.keys(st.quests).filter((id) => st.quests[id].state === 'active' && !QUESTS[id].chapter).length;
    for (const q of Object.values(QUESTS)) if (available(st, q) && this.veut(q) && (q.chapter || M_MONTURES.has(q.id) || (actives < 6 && st.level <= q.level + 3))) {
      const n = this.npcs.get(q.giver); if (!n) continue;
      const loin = !q.chapter && !M_MONTURES.has(q.id) && q.zone !== zone && dist(n, p) > 500; if (loin) continue;
      note({ q, faire: 'accepte', npc: q.giver }, n, q.chapter ? 300 : M_MONTURES.has(q.id) ? 400 : 150);
    }
    void poi; this.but = best ?? { faire: 'chasse' };
  }
  /** Où se passe un objectif. */
  private ou(o: Objective): Pt | undefined {
    const s = this.sim, P = s.world.pois, at = (id: string) => P.find((p) => p.id === id);
    switch (o.k) {
      case 'tuer': case 'collecter': return (o.k === 'tuer' && o.at ? at(o.at) : undefined) ?? this.aireDe((a) => a.monsters.some((m) => o.ids.includes(m)) && (!o.zone || a.zone === o.zone)) ?? undefined;
      case 'defi': return this.aireDe((a) => a.monsters.some((m) => o.ids.includes(m))) ?? undefined;
      case 'boss': return P.find((p) => p.dungeon === BOSSES[o.id]?.instance);
      case 'parler': case 'livrer': return this.npcs.get(o.npc);
      case 'escorter': return at(o.from);
      case 'aller': case 'toucher': case 'ramasser': case 'defendre': return at(o.at);
      default: return s.player.pos;
    }
  }
  private aireDe(ok: (a: SpawnArea) => boolean): SpawnArea | null {
    const s = this.sim, p = s.player.pos, t = s.state.playtime; let best: SpawnArea | null = null, bd = Infinity;
    for (const a of s.world.spawns) if (ok(a)) { const vu = this.vues.get(a.id), d = dist(a, p) + (vu !== undefined && t - vu < 260 ? 900 + (260 - t + vu) * 4 : 0) - (a === this.aire ? 60 : 0); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  /** Parcourt les aires de monstres : le centre, puis quatre coins ; une aire vidée est laissée tranquille un moment. */
  private chasse(ok: (a: SpawnArea) => boolean) {
    const s = this.sim, a = this.aire && ok(this.aire) && !this.videA ? this.aire : this.aireDe(ok); this.videA = 0;
    if (!a) { this.va({ x: 0, z: 60 }, 5); return; }
    if (a !== this.aire) { this.aire = a; this.coin = 0; }
    const y = this.coin * 1.57 + 0.6, r = this.coin ? a.r * 0.65 : 0;
    if (this.va({ x: a.x + Math.sin(y) * r, z: a.z + Math.cos(y) * r }, 7) || (this.coin && this.coince > 5)) { this.vers = null; if (++this.coin > 4) { this.vues.set(a.id, s.state.playtime); this.aire = null; this.videA = 1; } }
  }

  private objectif(q: QuestDef, i: number, o: Objective) {
    const s = this.sim, p = s.player, poi = (id: string) => s.world.pois.find((x) => x.id === id)!;
    const touche = (id: string) => { if (s.interaction()?.id !== id) return false; if (s.tick % 15 === 0) { this.presse('interagir'); this.revoir = Math.min(this.revoir, s.time + 0.3); } return true; };
    switch (o.k) {
      case 'tuer':
        if (o.at && !o.zone) { const l = poi(o.at), y = Math.floor(s.time / 14) * 1.3; this.va({ x: l.x + Math.sin(y) * Math.min(40, l.r * 0.6), z: l.z + Math.cos(y) * Math.min(40, l.r * 0.6) }, 6); return; }
        this.chasse((a) => a.monsters.some((m) => o.ids.includes(m)) && (!o.zone || a.zone === o.zone)); return;
      case 'collecter': { const d = s.drops.find((x) => x.quest?.id === q.id && dist(x.pos, p.pos) < 60); if (d) { this.va(d.pos, 0.8, { pied: true }); return; } this.chasse((a) => a.monsters.some((m) => o.ids.includes(m)) && (!o.zone || a.zone === o.zone)); return; }
      case 'defi': this.chasse((a) => a.monsters.some((m) => o.ids.includes(m))); return;
      case 'ramasser': { let best: Pt | null = null, bd = 90; for (const d of s.drops) if (d.quest?.id === q.id) { const x = dist(d.pos, p.pos) + (this.butins.get(d.id) ?? 0) * 8; if (x < bd) { bd = x; best = d.pos; this.butins.set(d.id, (this.butins.get(d.id) ?? 0) + s.dt); } } this.va(best ?? poi(o.at), best ? 0.8 : 6, { pied: !!best }); return; }
      case 'aller': this.va(poi(o.at), 6); return;
      case 'toucher': { const l = poi(o.at); if (dist(l, p.pos) < 9.5 && !s.ctl.mount && touche(`quete:${q.id}:${i}`)) return; this.va(l, 2.5); return; }
      case 'parler': { const n = this.npcs.get(o.npc)!; if (!s.ctl.mount && touche(n.id)) return; this.va(n, dist(n, p.pos) < 6 ? 0.9 : 2.2); return; }
      case 'boss': {
        const l = s.world.pois.find((x) => x.dungeon === BOSSES[o.id].instance)!;
        if (this.va(l, 6)) { const r = s.cmd({ t: 'entrer', dungeon: l.dungeon as DungeonId }); if (!r.ok && p.combatUntil < s.time) this.bloque(`entrer ${l.dungeon} : ${r.why}`); }
        return;
      }
      case 'escorter': {
        const a = [...s.actors.values()].find((x) => x.defId === 'escorte' && !x.dead), l = poi(o.to);
        if (!a) { this.va(poi(o.from), 5); return; }
        if (!a.ai.joined) { this.va(a.pos, 3.5); return; }
        if (dist(a.pos, p.pos) > 16) return; this.va(l, 3, { pied: true }); this.it.sprint = false; return;
      }
      case 'livrer': if (timeLeft(s.state, q.id) !== null) this.va(this.npcs.get(o.npc)!, 5, { cheval: true }); return;
      case 'defendre': this.va(poi(o.at), 8); return;
      case 'faire':
        if (o.what === 'vol' || o.what === 'galop') { const y = Math.floor(s.time / 50) * 2.4, c = this.npcs.get(q.giver)!; this.va({ x: c.x + Math.sin(y) * 900, z: c.z + Math.cos(y) * 700 }, 30, { cheval: o.what === 'galop' }); return; }
        this.chasse((a) => a.level[1] <= s.state.level + 1 && a.level[0] >= s.state.level - 3); return;
      case 'faille': { const l = s.world.pois.find((x) => x.kind === 'faille')!; if (this.va(l, 5)) s.cmd({ t: 'entrer', dungeon: 'faille', tier: s.state.faille + 1 }); return; }
    }
  }

  // ───────────── En donjon
  /** Décide quoi faire ensuite, toutes les 1,5 s : coffre ou autel proche, boss si la voie est libre, sinon la clé la plus proche (levier ou meute) d'une porte fermée. */
  private planifie(D: DungeonData) {
    const s = this.sim, p = s.player.pos, fini = s.place.bossDead, long = this.carte!.distances(p); let bd = fini ? 160 : 34; this.plan = null;
    const pose = (x: Pt, id: string, kind: Plan['kind']) => { const l = long(x); if (l < bd) { bd = l; this.plan = { x: x.x, z: x.z, id, kind }; } };
    for (const c of D.chests) if (!s.place.opened.has(c.id) && !this.faits.has(c.id)) pose(c, c.id, 'coffre');
    if (!fini) for (const a of D.altars ?? []) if (!this.faits.has(a.id)) pose(a, a.id, 'autel');
    if (this.plan || fini) return;
    bd = Infinity; pose(D.boss, '', 'boss'); if (this.plan) return;
    for (const q of D.doors) if (!D.openDoors?.has(q.id)) {
      if (q.opensOn === 'levier') { const l = (D.levers ?? []).filter((x) => x.door === q.id && !D.pulled?.has(x.id)).sort((a, b) => a.order - b.order)[0]; if (l) pose(l, l.id, 'levier'); }
      else if (q.opensOn === 'pack') D.spawns.forEach((x, i) => { if (x.pack === q.pack && !this.faits.has(`meute${i}`)) pose(x, `meute${i}`, 'meute'); });
    }
    if (!this.plan) this.faits.clear();                                     // tout est visité et rien ne s'ouvre : on refait le tour
  }
  private donjon(D: DungeonData) {
    const s = this.sim, p = s.player, boss = [...s.actors.values()].find((a) => a.kind === 'boss' && a.defId === D.boss.id && !a.dead);
    if (s.time - this.entreA > 2400) { this.bloque(`donjon ${D.id} sans fin`); this.entreA = s.time; this.attend.set(D.boss.id, s.state.level + 1); s.cmd({ t: 'sortir' }); return; }
    if (s.time < this.gesteA) return;                                       // le temps d'ouvrir
    if (s.time >= this.planA) { this.planA = s.time + 1.5; this.planifie(D); }
    const t = this.plan;
    if (!t) { if (!s.place.bossDead && boss) { this.dit = 'cherche un passage'; if (s.sees(p, boss)) this.va(boss.pos, 3); return; } this.dit = 'quitte le donjon'; if (p.combatUntil < s.time) { if (!s.place.bossDead) this.bloque(`${D.boss.id} absent`); s.cmd({ t: 'sortir' }); } return; }
    if (t.kind === 'boss') {
      this.dit = `va vers ${boss?.name ?? 'le boss'}`; if (!boss) { this.plan = null; return; }
      if (p.hp < p.maxHp * 0.92 && dist(p.pos, D.boss) < D.boss.arena + 8 && p.combatUntil < s.time) { this.dit = 'souffle avant le boss'; return; }
      this.va(dist(p.pos, boss.pos) < D.boss.arena ? boss.pos : D.boss, 3); return;
    }
    if (t.kind === 'meute') { this.dit = 'cherche la meute qui garde la porte'; if (this.va(t, 3)) { this.faits.add(t.id); this.planA = 0; } return; }
    this.dit = t.kind === 'coffre' ? 'ouvre un coffre' : t.kind === 'autel' ? 'se recueille' : 'tire les leviers';
    if (s.interaction()?.id === t.id) { if (s.tick % 12 === 0) { this.presse('interagir'); if (t.kind !== 'levier') this.faits.add(t.id); this.planA = this.gesteA = s.time + 0.4; } return; }
    if (this.va(t, 1.4) && (this.dejaA += s.dt) > 3) { this.dejaA = 0; this.faits.add(t.id); this.planA = 0; }
  }
  private plan: Plan | null = null; private planA = 0; private gesteA = 0; private dejaA = 0;
}
interface Plan extends Pt { id: string; kind: 'coffre' | 'autel' | 'boss' | 'levier' | 'meute' }
