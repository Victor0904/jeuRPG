// Conseils du premier quart d'heure : un seul à la fois, quand la situation s'y prête, avec les vraies touches ou les vrais boutons.
// Un conseil s'en va dès que le joueur l'a suivi ; ce qui est acquis est noté dans sa sauvegarde (stats.tuto_<id>).
//   const t = creeTutoriel(racine);  t.update(dt, sim) à chaque image, t.onEvent(e, sim) pour chaque événement, t.cache(vrai) pendant un menu
import './screens.css';
import { MONSTERS } from '../../data/monsters';
import type { SimApi } from '../../sim/api';
import type { SimEvent } from '../../sim/types';
import { icon, keyGlyph, padGlyph } from '../icons';
import { commandes, h, touche, verdict, type Cmd } from '../widgets';
import { reglages } from './reglages';

/** Ce que le guide retient de la partie en cours, en plus de l'état de la simulation. */
interface Vecu { t: number; marche: number; cours: number; legers: number; x: number; z: number; premiers: Set<string>; danger: number }
interface Conseil {
  id: string; titre: string; /** {cmd} devient la touche ; {deplacer} et {regarder} les sticks ou la souris */ texte: string; icone: string;
  quand(s: SimApi, v: Vecu): boolean; /** acquis : par l'état, ou par un événement noté dans premiers */ fait(s: SimApi, v: Vecu): boolean;
  /** conseil d'information : s'efface seul et ne revient pas */ info?: boolean;
}
const moi = (s: SimApi) => s.player, ennemis = (s: SimApi, r: number) => s.near(s.player.pos, r, 'ennemi').filter((a) => !a.dead && !MONSTERS[a.defId]?.inerte);
const poses = (s: SimApi) => Object.values(s.state.talents).reduce((a, b) => a + b, 0), pointsLibres = (s: SimApi) => s.state.level - 1 - poses(s);
const vis = (s: SimApi, k: string) => s.interaction()?.kind === k;

export const CONSEILS: Conseil[] = [
  { id: 'marcher', titre: 'En route', icone: 'ui/repere', texte: 'Marchez avec {deplacer} et regardez autour de vous avec {regarder}.', quand: (_, v) => v.t > 1.2, fait: (_, v) => v.marche > 9 },
  { id: 'soigner', titre: 'Blessure', icone: 'ui/vie', texte: '{potion} boit une potion de vie. Il en reste toujours une au marchand.', quand: (s) => !moi(s).dead && moi(s).hp < moi(s).maxHp * 0.42 && (s.state.consumables.potion_vie ?? 0) > 0, fait: (_, v) => v.premiers.has('soin') },
  { id: 'esquiver', titre: 'Coup dangereux', icone: 'ui/roulade', texte: 'Ce qui brûle au sol va frapper. {roulade} : une roulade vous rend intouchable un court instant.', quand: (s, v) => s.time - v.danger < 1.2, fait: (_, v) => v.premiers.has('roulade') },
  { id: 'frapper', titre: 'Au combat', icone: 'ui/leger', texte: '{leger} : attaque légère. Enchaînez les coups, le dernier frappe plus fort.', quand: (s) => ennemis(s, 14).length > 0, fait: (_, v) => v.legers >= 3 },
  { id: 'lourde', titre: 'Attaque lourde', icone: 'ui/lourd', texte: '{lourd} : coup lourd. Maintenez pour le charger, il casse les gardes.', quand: (s, v) => v.legers >= 3 && ennemis(s, 9).length > 0, fait: (_, v) => v.premiers.has('lourd') },
  { id: 'sort', titre: 'Premier sort', icone: 'ui/grimoire', texte: '{s1} lance votre premier sort. Un anneau sur la case montre quand il sera prêt.', quand: (s, v) => v.premiers.has('lourd') && ennemis(s, 14).length > 0 && !!s.slot('s1')?.usable, fait: (_, v) => v.premiers.has('sort') },
  { id: 'parler', titre: 'Quelqu’un vous attend', icone: 'ui/interagir', texte: '{interagir} pour parler. Un point d’exclamation signale une quête.', quand: (s) => vis(s, 'pnj'), fait: (_, v) => v.premiers.has('acceptee') },
  { id: 'butin', titre: 'Butin', icone: 'ui/butin', texte: '{interagir} ramasse ce qui brille. La couleur dit la rareté.', quand: (s) => vis(s, 'butin'), fait: (_, v) => v.premiers.has('ramasse') },
  { id: 'equiper', titre: 'Mieux que le vôtre', icone: 'ui/equiper', texte: 'Un objet de votre sac vous rendrait plus fort. {personnage} ouvre votre équipement.', quand: (s) => !ennemis(s, 25).length && s.state.bag.some((i) => verdict(s.state, i) === 'mieux'), fait: (s, v) => v.premiers.has('ramasse') && !s.state.bag.some((i) => verdict(s.state, i) === 'mieux') },
  { id: 'quete', titre: 'Où aller', icone: 'ui/quete', texte: 'Suivez le repère de la boussole. {carte} ouvre la carte, {quetes} le journal.', quand: (_, v) => v.premiers.has('acceptee'), fait: (_, v) => v.premiers.has('objectif') },
  { id: 'courir', titre: 'Plus vite', icone: 'ui/endurance', texte: 'Maintenez {sprint} pour courir. La jauge verte est votre souffle.', quand: (s, v) => v.marche > 60 && !ennemis(s, 25).length, fait: (_, v) => v.cours > 1.5 },
  { id: 'talent', titre: 'Un point de talent', icone: 'ui/talents', texte: 'Niveau gagné ! {talents} ouvre l’arbre des talents. Rien n’est définitif : on peut tout reprendre en ville.', quand: (s) => !ennemis(s, 25).length && pointsLibres(s) > 0, fait: (s) => poses(s) > 0 },
  { id: 'grimoire', titre: 'Nouveau sort', icone: 'ui/grimoire', texte: '{grimoire} ouvre le grimoire : choisissez les quatre sorts de votre barre.', quand: (s, v) => v.premiers.has('debloque') && !ennemis(s, 25).length && s.state.level >= 3, fait: (_, v) => v.premiers.has('barre') },
  { id: 'autel', titre: 'Autel éveillé', icone: 'poi/autel', texte: 'Vous renaîtrez ici. Depuis la carte, {carte}, choisissez un autel éveillé pour y revenir en un instant.', quand: (s) => vis(s, 'autel') && !s.dungeon, fait: () => false, info: true },
  { id: 'verrou', titre: 'Plusieurs ennemis', icone: 'ui/verrou', texte: '{verrou} garde l’œil sur une cible. {cibleG} et {cibleD} passent à la suivante.', quand: (s) => ennemis(s, 12).length >= 3, fait: (s) => s.lockId > 0 },
  { id: 'dash', titre: 'Dash', icone: 'ui/dash', texte: '{dash} : un bond de sept mètres, deux charges. Bon pour fuir comme pour rattraper un archer.', quand: (s, v) => v.premiers.has('roulade') && ennemis(s, 12).length > 0 && s.state.level >= 2, fait: (_, v) => v.premiers.has('dash') },
  { id: 'rupture', titre: 'Rupture', icone: 'ui/rupture', texte: 'La jauge d’ambre sous sa vie est sa Rupture. Coups lourds, parades et esquives parfaites la remplissent ; pleine, il s’effondre et souffre bien plus.', quand: (s) => ennemis(s, 16).some((a) => a.rank !== 'normal' && a.maxRupture > 0 && a.rupture > a.maxRupture * 0.3), fait: (_, v) => v.premiers.has('rompu') },
  { id: 'parfaite', titre: 'Esquive parfaite', icone: 'ui/roulade', texte: 'Vous avez roulé au tout dernier moment : le temps ralentit, vos coups font plus mal pendant 4 secondes.', quand: (_, v) => v.premiers.has('parfaite'), fait: () => false, info: true },
  { id: 'ultime', titre: 'Ultime', icone: 'ui/ultime', texte: '{ult} : votre ultime est prêt. Gardez-le pour un adversaire qui le mérite.', quand: (s) => ennemis(s, 14).length > 0 && !!s.slot('ult')?.usable, fait: (_, v) => v.premiers.has('ult') },
  { id: 'donjon', titre: 'Entrée de donjon', icone: 'poi/donjon', texte: 'Un boss attend au fond. Ses coups s’annoncent toujours : lisez-les, et le niveau comptera moins que vos réflexes.', quand: (s) => vis(s, 'donjon'), fait: (s) => !!s.dungeon, info: true },
  { id: 'monture', titre: 'À cheval', icone: 'ui/cheval', texte: '{monture} appelle Prune. {sprint} la lance au galop.', quand: (s) => !!s.state.mounts.cheval && !s.dungeon && !ennemis(s, 25).length, fait: (_, v) => v.premiers.has('monture') },
  { id: 'mort', titre: 'Tombé au combat', icone: 'ui/mort', texte: 'On revient au dernier autel sans rien perdre. Le codex garde les faiblesses de ce qui vous a vaincu : {codex}.', quand: (s, v) => v.premiers.has('reapparait') && !moi(s).dead, fait: () => false, info: true },
];
const DUREE = 13, REPIT = 3.5, OUBLI = 50, ESSAIS = 3;
const vecu = (): Vecu => ({ t: 0, marche: 0, cours: 0, legers: 0, x: NaN, z: NaN, premiers: new Set(), danger: -9 });

/** Choisit quel conseil montrer. Sans affichage : testable avec une fausse partie. */
export class Guide {
  v = vecu(); actuel: Conseil | null = null; reussi = false; private at = 0; private libre = 0; private vus = new Map<string, { n: number; t: number }>();
  /** à chaque image ; renvoie vrai quand le conseil affiché vient de changer ou d'être réussi */
  pas(dt: number, s: SimApi): boolean {
    const v = this.v, p = s.player.pos, d = Math.hypot(p.x - v.x, p.z - v.z); v.t += dt;
    if (d < 4) { v.marche += d; } if (s.player.loco === 'sprint') v.cours += dt; v.x = p.x; v.z = p.z;
    const a = this.actuel, st = s.state.stats;
    if (a) {
      if (this.reussi) { if (v.t < this.at) return false; this.actuel = null; this.reussi = false; this.libre = v.t + REPIT; return true; }
      if (a.fait(s, v)) { st['tuto_' + a.id] = 1; this.reussi = true; this.at = v.t + 0.9; return true; }
      if (v.t < this.at) return false;
      const n = (this.vus.get(a.id)?.n ?? 0) + 1; this.vus.set(a.id, { n, t: v.t }); if (a.info || n >= ESSAIS) st['tuto_' + a.id] = 1;
      this.actuel = null; this.libre = v.t + REPIT; return true;
    }
    if (v.t < this.libre || s.player.dead) return false;
    for (const c of CONSEILS) {
      if (st['tuto_' + c.id]) continue;
      if (!c.info && c.fait(s, v)) { st['tuto_' + c.id] = 1; continue; }                                           // déjà fait sans aide : inutile d'en parler
      const u = this.vus.get(c.id); if ((u && v.t - u.t < OUBLI) || !c.quand(s, v)) continue;
      this.actuel = c; this.at = v.t + DUREE; return true;
    }
    return false;
  }
  evenement(e: SimEvent, s: SimApi) {
    const v = this.v, m = s.player.id, P = v.premiers;
    switch (e.t) {
      case 'degats': if (e.src === m && e.dst !== m) { if (e.heavy) P.add('lourd'); else v.legers++; } break;
      case 'soin': if (e.dst === m) P.add('soin'); break;
      case 'roulade': if (e.id === m) P.add('roulade'); break;
      case 'dash': if (e.id === m) P.add('dash'); break;
      case 'lance': if (e.id === m) { if (s.state.bar.includes(e.ability)) P.add('sort'); if (e.ability === s.slot('ult')?.def.id) P.add('ult'); } break;
      case 'telegraphe': { const a = s.actors.get(e.src); if (a?.faction === 'ennemi' && Math.hypot(e.pos.x - s.player.pos.x, e.pos.z - s.player.pos.z) < 9) v.danger = s.time; break; }
      case 'quete': P.add(e.state === 'progres' || e.state === 'prete' ? 'objectif' : e.state); break;
      case 'ramasse': P.add('ramasse'); break;
      case 'sort_debloque': P.add('debloque'); break;
      case 'esquive_parfaite': if (e.id === m) P.add('parfaite'); break;
      case 'rompu': P.add('rompu'); break;
      case 'monture': if (e.id === m && e.mount) P.add('monture'); break;
      case 'reapparait': P.add('reapparait'); break;
    }
  }
  /** Depuis l'interface : le joueur a fait ce geste dans une fenêtre (barre de sorts, autel…) */
  note(geste: string) { this.v.premiers.add(geste); }
}

// ───────────── Affichage : une petite ardoise à gauche, jamais au milieu
/** {cmd} → touches dessinées */
export function phrase(t: string): (Node | string)[] {
  const pad = commandes.appareil === 'manette';
  return t.split(/(\{\w+\})/).filter(Boolean).map((x) => {
    const k = /^\{(\w+)\}$/.exec(x)?.[1]; if (!k) return x;
    if (k === 'deplacer') return h('span.glyphes', null, ...(pad ? [padGlyph('stick_g')] : ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => keyGlyph(c, commandes.lettre(c)))));
    if (k === 'regarder') return h('span.glyphes', null, pad ? padGlyph('stick_d') : keyGlyph('Mouse'));
    return touche(k as Cmd);
  });
}
export interface Tutoriel { el: HTMLElement; guide: Guide; update(dt: number, sim: SimApi): void; onEvent(e: SimEvent, sim: SimApi): void; cache(oui: boolean): void; dispose(): void }
export function creeTutoriel(racine: HTMLElement): Tutoriel {
  const g = new Guide(), el = h('div.ui.tuto', { role: 'status', 'aria-live': 'polite' }); racine.append(el); let cachee = false, montre = '';
  const dessine = () => {
    const c = g.actuel, k = c && !cachee ? `${c.id}|${g.reussi}|${commandes.appareil}` : ''; if (k === montre) return; montre = k;
    el.classList.toggle('visible', !!k); el.classList.toggle('reussi', !!c && g.reussi); if (!c || !k) return;
    el.replaceChildren(h('div.tuto-carte', null, h('span.tuto-icone', null, icon(g.reussi ? 'ui/coche' : c.icone)), h('div', null, h('h3', null, c.titre), h('p', null, ...phrase(c.texte)))));
  };
  return {
    el, guide: g,
    update(dt, sim) { if (!reglages.tutoriel) { if (montre) { g.actuel = null; dessine(); } return; } if (!cachee) g.pas(dt, sim); dessine(); },
    onEvent(e, sim) { g.evenement(e, sim); }, cache(o) { cachee = o; dessine(); }, dispose() { el.remove(); },
  };
}
