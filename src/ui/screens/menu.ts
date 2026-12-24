// Menu de pause : le jeu reste visible à droite. À la manette, c'est d'ici que l'on ouvre toutes les fenêtres.
import { PLANS } from '../../world/dungeons/plans';
import { QUESTS } from '../../data/quests';
import type { SimApi } from '../../sim/api';
import { questLines } from '../../sim/quests';
import { xpPart } from '../../sim/progress';
import { icon } from '../icons';
import { ZONES } from '../panels/autel';
import { confirme, son } from '../panels/commun';
import { barre, bouton, h, nombre, or, panneau, touche, type Cmd } from '../widgets';
import { emblemeClasse, ouvreEcran, quiEst, sonorise, tempsJeu, typo, type Ecran } from './commun';
import { ASTUCES } from './textes';

export type Fenetre = 'personnage' | 'talents' | 'grimoire' | 'quetes' | 'carte' | 'codex';
const FENETRES: [Fenetre, string, string][] = [['personnage', 'Personnage', 'ui/personnage'], ['talents', 'Talents', 'ui/talents'], ['grimoire', 'Grimoire', 'ui/grimoire'], ['quetes', 'Journal', 'ui/quetes'], ['carte', 'Carte', 'ui/carte'], ['codex', 'Codex', 'ui/codex']];
export function creeMenu(racine: HTMLElement, sim: SimApi, o: { ouvre: (f: Fenetre) => void; options: () => void; sauve: () => void; quitte: () => void; fermee?: () => void }): Ecran {
  const st = sim.state, dj = sim.dungeon, zone = sim.world.zoneAt(sim.player.pos.x, sim.player.pos.z), q = st.tracked ? QUESTS[st.tracked] : null, xp = barre('var(--laiton)', { fine: true, trace: false }); xp.met(xpPart(st));
  const lieu = dj ? `${typo(dj.name)}${sim.tier ? `, palier ${sim.tier}` : sim.heroic ? ', héroïque' : ''}` : ZONES[zone].nom, astuces = ASTUCES.filter((a) => !a.lieu || a.lieu === (dj?.id ?? zone)), astuce = astuces[Math.floor(Math.random() * astuces.length)];
  const reprendre = bouton('Reprendre', () => ecran.ferme(), { genre: 'cire', cmd: 'retour' }), garde = bouton('Enregistrer', () => { o.sauve(); son('page'); mot.textContent = 'Partie enregistrée'; mot.classList.add('visible'); setTimeout(() => mot.classList.remove('visible'), 2200); }), mot = h('p.pause-mot', { role: 'status' });
  const el = h('div.ui.ecran.pause', { role: 'dialog', 'aria-label': 'Pause' }, h('nav.pause-nav', null, h('h1', null, 'Pause'), h('p.pause-lieu', null, lieu), reprendre,
    h('div.pause-grille', null, ...FENETRES.map(([id, nom, ic]) => h('button.pause-tuile', { type: 'button', onclick: () => { ecran.ferme(); o.ouvre(id); } }, icon(ic), h('span', null, nom), touche(id as Cmd)))),
    bouton('Options', o.options), garde, bouton('Retour au titre', () => confirme('Revenir à l’écran titre ?', [h('p', null, dj ? 'La partie est enregistrée. Vous reprendrez devant l’entrée du donjon : la visite en cours sera perdue.' : 'La partie est enregistrée : vous la reprendrez ici même.')], 'Quitter', o.quitte), { genre: 'pierre' }), mot),
    panneau({ matiere: 'parchemin', classe: 'pause-fiche' }, h('div.pause-heros', null, emblemeClasse(st.cls), h('div', null, h('h2', null, st.name), h('p', null, quiEst(st)))), h('div.pause-niveau', null, h('b', null, `Niveau ${st.level}`), xp.el), h('p.pause-lot', null, or(st.gold), h('span', null, icon('ui/temps'), tempsJeu(st.playtime))),
      q && h('div.pause-quete', null, h('h4', null, q.name), h('ul', null, ...questLines(sim, q.id).filter((l) => l.open && !l.done).map((l) => h('li', null, l.text, l.need > 1 && h('b', null, ` ${nombre(l.count)} / ${nombre(l.need)}`))))), h('p.pause-astuce', null, typo(astuce.texte))));
  sonorise(el); const ecran = ouvreEcran(racine, el, { retour: () => ecran.ferme(), premier: reprendre, fin: o.fermee }); return ecran;
}
