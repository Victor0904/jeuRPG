// HUD : un ViewSystem comme les autres. creeHud(racine, options) puis init, update, onEvent, enter appelés par la vue.
// Le DOM ne bouge que par transform et opacity ; ce qui suit le monde est dessiné dans des canvas (combat.ts, reperes.ts).
import type { PerspectiveCamera } from 'three';
import { registry, type SimApi } from '../../sim/api';
import type { SimEvent } from '../../sim/types';
import type { ViewSystem } from '../../view/types';
import type { DungeonData } from '../../world/types';
import { iconStyle, loadIcons } from '../icons';
import { h } from '../widgets';
import './hud.css';
import { chargeIcones, ecran, matiere, mesure, proj, projette, TITRES, visible, vise } from './calque';
import { creeCible } from './cible';
import { creeCombat } from './combat';
import { creeConsole } from './console';
import { creeDialogue, type Service } from './dialogue';
import { creeFins } from './fins';
import { creeReperes } from './reperes';
import { creeAnnonces, creeEvenement, creeInvite, creeRamasse, creeSuivi } from './textes';

/** Cadres, parchemin, cire… : sans cela, chaque matière arrive après la première fenêtre qui s'en sert, et le texte flotte sur le vide. */
const MATIERES = Object.values(import.meta.glob<string>('./matieres/*.webp', { eager: true, query: '?url', import: 'default' })).map(matiere);

/** Réglages du joueur, modifiables à tout moment. */
export interface Reglages {
  chiffres: boolean; reticule: boolean; boussole: boolean; miniCarte: boolean; suivi: boolean;
  /** toutes : dès qu'un monstre est proche ; combat : seulement s'il se bat ou est blessé */
  barresMonstres: 'toutes' | 'combat' | 'aucune';
  /** taille de toute l'interface, 0.8 à 1.4 */
  echelle: number;
}
export interface Hud extends ViewSystem {
  el: HTMLElement; reglages: Reglages;
  /** à appeler après avoir changé reglages */
  applique(): void;
  /** cache tout (mode photo, grande carte, menus plein écran) */
  visible(on: boolean): void;
  /** vrai quand le HUD attend une réponse (dialogue, bilan, mort) : figer la simulation, ignorer les commandes de jeu */
  modal(): boolean;
  parle(sim: SimApi, npc: string): void;
  /** image carrée du héros pour le médaillon ; null : emblème de classe */
  portrait(src: CanvasImageSource | null): void;
  detruit(): void;
  /** vrai pendant un plan de cinéma (CameraJeu.cinema) : ni réticule, ni invite, ni console */
  cinema?: () => boolean;
}

export function creeHud(racine: HTMLElement, o: { /** service demandé dans un dialogue : ouvrir la fenêtre voulue */ ouvre?: (quoi: Service, npc: string) => void; reglages?: Partial<Reglages>; cinema?: Hud['cinema'] } = {}): Hud {
  const reglages: Reglages = { chiffres: true, reticule: true, boussole: true, miniCarte: true, suivi: true, barresMonstres: 'combat', echelle: 1, ...o.reglages };
  const combat = creeCombat(reglages), cons = creeConsole(), cible = creeCible(), reperes = creeReperes(reglages), suivi = creeSuivi(), ann = creeAnnonces(), ev = creeEvenement((nom, but) => ann.annonce({ sur: 'Événement', nom, sous: but, ton: 'danger', dur: 3.4 })), pris = creeRamasse(), invite = creeInvite();
  const peril = h('div.hud-peril'), droite = h('div.hud-droite', null, reperes.el, ev.el, suivi.el), jeu = h('div.hud-jeu', null, combat.c, peril, reperes.boussole, cible.el, ann.titre, ann.el, droite, pris.el, invite.el, cons.el), el = h('div.ui.hud', null, jeu);
  racine.append(el);
  const dial = creeDialogue(el, o), fins = creeFins(el);
  let cam: PerspectiveCamera | null = null, montre = true, bas = false, film = false, sale = true, simu: SimApi | null = null;
  const taille = () => { sale = true; };
  addEventListener('resize', taille);
  function mesureTout() { sale = false; document.documentElement.style.setProperty('--echelle', String(reglages.echelle)); mesure(); combat.taille(); combat.prechauffe(); reperes.taille(); cons.place(); }
  const systeme = { name: 'hud', interact(sim: SimApi, id: string, kind: string) { if (kind === 'pnj' && simu === sim) dial.parle(sim, id); return false; } };
  registry.systems.push(systeme);

  return { name: 'hud', el, reglages, cinema: o.cinema,
    applique() { sale = true; reperes.boussole.hidden = !reglages.boussole; reperes.el.classList.toggle('sans-carte', !reglages.miniCarte); suivi.el.hidden = !reglages.suivi; },
    visible(on) { montre = on; jeu.classList.toggle('cache', !on); },
    modal: () => dial.ouvert() || fins.ouvert(),
    parle: dial.parle, portrait: cons.portrait,
    async init(ctx) {
      cam = ctx.camera;
      await Promise.all([loadIcons(), chargeIcones(), ...MATIERES.map((m) => m.decode().catch(() => {})), document.fonts.load(`700 20px ${TITRES}`), document.fonts.load("700 20px 'Alegreya Sans'")]);
      iconStyle('item/cape_a|#7a6248,#c9963f');                                    // la première armure teintée décode une planche entière (200 ms) : mieux vaut ici qu'au premier butin
      reperes.prepare(); this.applique!(); mesureTout();
    },
    /** tout ce qui parlait du lieu précédent s'efface, même si la simulation n'a pas pu l'annoncer (partie neuve) */
    enter(space, data, sim) { this.onEvent!({ t: 'espace', space }, sim); reperes.lieu(space === 'monde' ? null : data as DungeonData); ann.arrive(sim); },
    onEvent(e: SimEvent, sim: SimApi) { combat.evenement(e, sim); cons.evenement(e, sim); cible.evenement(e, sim); reperes.evenement(e); ann.evenement(e, sim); pris.evenement(e, sim); fins.evenement(e, sim); if (e.t === 'quete') suivi.vite(); if (e.t === 'espace') dial.quitte(); },
    update(dt, sim, alpha) {
      simu = sim;
      if (sale) mesureTout();
      fins.image(sim, dt);
      if (!montre || !cam) return;
      vise(cam);
      const p = sim.player, e = cam.matrixWorldInverse.elements, cap = Math.atan2(-e[2], e[10]), x = p.prev.x + (p.pos.x - p.prev.x) * alpha, z = p.prev.z + (p.pos.z - p.prev.z) * alpha, modal = dial.ouvert() || fins.ouvert(), y = p.prev.y + (p.pos.y - p.prev.y) * alpha;
      // sans plan annoncé, un héros sorti du champ alors que la caméra est loin de lui veut dire la même chose : on ne vise plus rien
      const cadre = projette(x, y + p.height * 0.5, z) && visible(0), h = p.height * proj.echelle / ecran.dpr, hx = proj.x / ecran.dpr, c = cam.position, plan = !!this.cinema?.() || (!cadre && Math.hypot(c.x - x, c.y - y, c.z - z) > 4);
      if (plan !== film) { film = plan; jeu.classList.toggle('film', film); }
      combat.image(sim, dt, alpha, cap, modal || film);
      cons.image(sim, dt); cible.image(sim, dt); reperes.image(sim, x, z, cap, dt); if (reglages.suivi) suivi.image(sim, dt); ev.image(sim, dt); ann.image(dt); pris.image(dt); invite.image(sim, modal || film, hx - h * 0.42, hx + h * 0.42);
      const b = !p.dead && p.hp < p.maxHp * 0.3; if (b !== bas) { bas = b; peril.classList.toggle('vu', b); }
      jeu.classList.toggle('efface', modal);
    },
    detruit() { removeEventListener('resize', taille); reperes.detruit(); registry.systems.splice(registry.systems.indexOf(systeme), 1); el.remove(); },
  };
}
