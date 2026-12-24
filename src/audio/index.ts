// Son du jeu : un système de la vue comme les autres.
//   const son = creeSon();  jeu.systemes.push(son)      → init(ctx), enter(lieu), onEvent(e), update(dt)
//   son.titre()                                         → musique de l'écran titre, jusqu'au premier enter()
// L'interface passe par l'événement « ui-son » (src/ui/panels/commun.ts) ; les volumes viennent de src/ui/screens/reglages.ts, qui les garde.
import type * as THREE from 'three';
import type { DungeonId, SimEvent, ZoneId } from '../sim/types';
import type { Sim } from '../sim/sim';
import type { DungeonTheme } from '../world/types';
import type { ViewSystem } from '../view/types';
import { surReglages } from '../ui/screens/reglages.ts';
import { Ambiance, type Releve } from './ambiance.ts';
import { Evenements } from './evenements.ts';
import { borne, Moteur } from './moteur.ts';
import { Musique, type Voeu } from './musique.ts';

export const DONJON: Record<DungeonTheme, [piece: string, combat: string]> = {
  mine_cuivre: ['d_mine', 'combat_1'], crypte: ['d_crypte', 'combat_2'], mine_ambre: ['d_mine', 'combat_1'], racines: ['d_racines', 'combat_3'], galeries: ['d_eaux', 'combat_2'], temple: ['d_eaux', 'combat_3'], carriere: ['d_forge', 'combat_4'],
  tombeau: ['d_tombeau', 'combat_4'], mine_glace: ['d_mine', 'combat_3'], citadelle: ['d_crypte', 'combat_3'], forge: ['d_forge', 'combat_2'], trone: ['d_trone', 'combat_2'], faille: ['d_faille', 'combat_1'],
};
export const COMBAT: Record<ZoneId, string> = { hautebrise: 'combat_1', valdore: 'combat_1', ambrelune: 'combat_1', fangebrume: 'combat_2', cendrecarlate: 'combat_4', givrefer: 'combat_3', obsidienne: 'combat_2' };
export const BOSS: Record<string, string> = { grolk: 'boss_2', ossevain: 'boss_3', tissombre: 'boss_3', sylvain: 'boss_2', goulbrak: 'boss_2', nymvara: 'boss_4', kharzul: 'boss_1', amenkhar: 'boss_2', ymirok: 'boss_1', fenrath: 'boss_3', vulkhar: 'boss_1', ignaroth: 'boss_4' };
const DEUX = new Set<ZoneId>(['valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer']), LISTES: Record<string, readonly string[]> = {};
const liste = (...n: string[]) => (LISTES[n.join()] ??= n), VIDE: readonly string[] = [];                // même contenu, même tableau : la musique ne repart que si la liste change vraiment
/** niveaux de la musique, dB : elle accompagne, elle ne couvre pas */
export const NIVEAUX = { calme: -13, combat: -12.5, boss: -11, titre: -9 };

/** Pièces calmes selon le lieu, l'heure et le vol. Fonction pure. */
export function pieces(r: Pick<Releve, 'zone' | 'theme' | 'nuit' | 'village' | 'capitale' | 'vol' | 'altitude'>): readonly string[] {
  if (r.theme) return liste(DONJON[r.theme][0]); if (r.vol && r.altitude > 25) return liste('vol');
  if (r.village > 0.35) return r.nuit > 0.5 ? liste('village_nuit') : r.capitale ? liste('capitale', 'village') : liste('village');
  return r.nuit > 0.5 ? (DEUX.has(r.zone) ? liste('nuit', r.zone + '_2') : liste('nuit', r.zone)) : DEUX.has(r.zone) ? liste(r.zone, r.zone + '_2') : liste(r.zone);
}
/** Entrée et sortie de la musique de combat : on n'y va pas pour une guêpe, on n'en sort pas au premier répit. */
export class Alerte {
  actif = false; private depuis = 0; private repos = 0; private joue = 0;
  pas(dt: number, combat: boolean, tension: number) {
    if (combat) { this.depuis += dt; this.repos = 0; } else { this.repos += dt; if (this.repos > 1.5) this.depuis = 0; }
    if (!this.actif) { if (combat && (this.depuis > 2.2 || tension > 0.3)) { this.actif = true; this.joue = 0; } } else { this.joue += dt; if (this.repos > 3.5 && this.joue > 12) this.actif = false; }
    return this.actif;
  }
  raz() { this.actif = false; this.depuis = this.repos = 0; }
}

export interface Son extends ViewSystem { readonly moteur: Moteur; readonly musique: Musique; readonly ambiance: Ambiance; readonly evenements: Evenements; titre(): void; /** joue un son du catalogue par son nom */ joue(nom: string): void }
let unique: Son | null = null;
/** Le son du jeu (un seul par page : un second appel renvoie le même). */
export function creeSon(): Son {
  if (unique) return unique;
  const m = new Moteur(), mus = new Musique(m), amb = new Ambiance(m), ev = new Evenements(m), alerte = new Alerte(); let cam: THREE.Camera | null = null, releve: Releve | null = null, tic = 0, boss = '', bossId = -1, accueil = 0, niveau = 0; const oeil = { x: 0, y: 0, z: 0 };
  const voeu: Voeu = { boucle: null, liste: VIDE, intensite: 0, vol: 0, pause: 40, bientot: VIDE }, regle = (db: number) => { if (db !== niveau) mus.niveau((niveau = db)); };
  surReglages((r) => { m.muetHorsJeu = r.muetHorsJeu; m.regleVolumes({ general: r.volGeneral, musique: r.volMusique, effets: r.volEffets, ambiance: r.volAmbiance, voix: r.volVoix, interface: r.volInterface }); });
  document.addEventListener('ui-son', (e) => { const n = (e as CustomEvent<string>).detail; m.joue(n === 'or' ? 'or' : 'ui_' + n); });
  const finAccueil = () => { clearInterval(accueil); accueil = 0; };

  /** relevé des lieux, quatre fois par seconde */
  function observe(sim: Sim): Releve {
    const J = sim.player, p = J.pos, D = sim.dungeon, w = sim.world; let village = 0, capitale = false, eau = 0, bas = 1e9, haut = -1e9;
    if (!D) {
      for (const q of w.pois) if (q.kind === 'village' || q.kind === 'capitale') { const v = borne(1.6 - Math.hypot(q.x - p.x, q.z - p.z) / Math.max(20, q.r) / 0.9); if (v > village) { village = v; capitale = q.kind === 'capitale'; } }
      for (let i = 0; i < 8; i++) { const a = i * 0.785, d = i % 2 ? 9 : 22, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = w.waterAt(x, z); if (y > w.heightAt(x, z) + 0.15) { eau += i % 2 ? 0.2 : 0.1; bas = Math.min(bas, y); haut = Math.max(haut, y); } }
    }
    const h = sim.hour, nuit = h < 5 || h > 21 ? 1 : h < 7 ? (7 - h) / 2 : h > 19 ? (h - 19) / 2 : 0, c = cam?.position, W = sim.weather;
    return { zone: D ? 'valdore' : w.zoneAt(p.x, p.z), theme: D?.theme ?? null, nuit, meteo: W.kind, k: D ? 0 : W.k, vent: borne(W.wind ?? 0.3), village, capitale, eau: borne(eau), courante: haut - bas > 0.06, sousEau: !!c && sim.space.waterAt(c.x, c.z) > c.y + 0.05, altitude: Math.max(0, p.y - sim.space.heightAt(p.x, p.z)), vitesse: Math.hypot(J.vel.x, J.vel.y, J.vel.z), vol: J.loco === 'dragon_vol' || J.loco === 'chute', combat: alerte.actif };
  }
  function musique(sim: Sim, r: Releve) {
    const c = r.theme ? DONJON[r.theme][1] : COMBAT[r.zone], b = sim.dungeon ? (BOSS[sim.dungeon.boss.id] ?? 'boss_1') : null, mort = sim.player.dead, enc = boss !== '' && !mort;
    voeu.boucle = mort ? null : enc ? BOSS[boss] ?? 'boss_1' : alerte.actif ? c : null; voeu.liste = mort || boss ? VIDE : pieces(r); voeu.pause = r.theme ? 22 : r.vol ? 8 : r.village > 0.35 ? 25 : 45; voeu.bientot = b ? liste(c, b, c + '_tambours', b + '_tambours') : sim.player.loco.startsWith('dragon') ? liste('vol') : liste(c, c + '_tambours');
    regle(enc ? NIVEAUX.boss : alerte.actif ? NIVEAUX.combat : NIVEAUX.calme);
  }

  unique = {
    name: 'son', moteur: m, musique: mus, ambiance: amb, evenements: ev, joue: (n) => void m.joue(n),
    titre() { if (accueil) return; voeu.boucle = 'titre'; voeu.liste = VIDE; accueil = window.setInterval(() => { if (m.ctx) { regle(NIVEAUX.titre); mus.maj(0.25, voeu); } }, 250); },
    init(ctx) { cam = ctx.camera; },
    enter(espace: 'monde' | DungeonId, _d, sim) { finAccueil(); ev.oublie(); boss = ''; alerte.raz(); tic = 0; if (espace !== 'monde') { if (m.ctx) void m.banque('boss'); else m.quandPret(() => void m.banque('boss')); } releve = observe(sim); musique(sim, releve); },
    onEvent(e: SimEvent, sim) {
      if (e.t === 'boss_debut') { bossId = e.id; boss = sim.actors.get(e.id)?.defId ?? 'inconnu'; } else if (e.t === 'boss_fin' || e.t === 'reapparait') boss = '';
      if (m.ctx) ev.recoit(e, sim);
    },
    update(dt, sim) {
      if (!m.ctx || !m.cat) return; const J = sim.player, p = J.pos;
      if (cam) { const M = cam.matrixWorld.elements; oeil.x = p.x + (cam.position.x - p.x) * 0.2; oeil.y = p.y + 1; oeil.z = p.z + (cam.position.z - p.z) * 0.2; m.oreille(oeil, M[0], M[2]); } else m.oreille(p, 1, 0);
      if (dt > 0) ev.maj(dt, sim); m.suit();
      if ((tic -= dt) <= 0 || !releve) { tic = 0.25; alerte.pas(0.25, J.combatUntil > sim.time && !J.dead, ev.tension); releve = observe(sim); amb.maj(releve, p); musique(sim, releve); }
      const a = boss ? sim.actors.get(bossId) : null; voeu.intensite = a ? borne(1 - a.hp / a.maxHp) * 0.9 + 0.1 * ev.tension : ev.tension; mus.maj(dt, voeu);
    },
  };
  return unique;
}
