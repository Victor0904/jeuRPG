// Fin de l'histoire : les sept lanternes se rallument une à une, avec les noms qu'on n'a pas voulu perdre ; puis l'épilogue, le bilan du héros et le générique.
// Entrée, croix ou clic : passer à la suite. Échap ou rond : aller tout de suite au bilan.
import { BOSSES } from '../../data/bosses';
import { QUESTS } from '../../data/quests';
import type { SimApi } from '../../sim/api';
import { son } from '../panels/commun';
import { aide, bouton, h, nombre } from '../widgets';
import { emblemeClasse, IMAGES, ouvreEcran, quiEst, reduit, sonorise, tempsJeu, type Ecran } from './commun';
import { creeFond } from './fond';
import { vueGenerique } from './generique';
import { EPILOGUE, LANTERNES } from './textes';

export function creeFin(racine: HTMLElement, sim: SimApi, o: { /** retour au titre, partie enregistrée */ quitte: () => void; /** « Continuer » : l'écran se ferme et la partie reprend */ fermee?: () => void }): Ecran {
  const st = sim.state, fond = creeFond('aube', { soleil: [0.5, 0.42], chaud: 1 }), texte = h('div.fin-texte', { 'aria-live': 'polite' }), L = LANTERNES.map(() => h('div.fin-lanterne', null, h('i'), h('img', { src: IMAGES.lanterne, alt: '', draggable: false })));
  let pas = 0, minuteur = 0;
  const suite = h('button.fin-suite', { type: 'button', 'aria-label': 'Continuer', onclick: () => avance() }), bas = h('div.fin-aide', null, aide(['valider', 'Suite'], ['retour', 'Passer'])), el = h('div.ui.ecran.fin', { role: 'dialog', 'aria-label': 'Fin de l’histoire' }, fond.el, h('div.fin-nuit'), h('div.fin-rang', null, ...L), texte, suite, bas);
  const montre = (...x: Node[]) => { const d = h('div.fin-page', null, ...x); texte.replaceChildren(d); };
  function avance() {
    clearTimeout(minuteur); const i = pas++;
    el.style.setProperty('--jour', String(Math.min(1, Math.max(0, i) / (LANTERNES.length + 1))));
    if (i === 0) { montre(h('p.fin-dit', null, 'Il y avait sept lanternes, et sept noms que l’on ne disait plus.')); minuteur = window.setTimeout(avance, 5200); return; }
    if (i <= LANTERNES.length) { const l = LANTERNES[i - 1]; L[i - 1].classList.add('allumee'); son('talent_cle'); montre(h('p.fin-lieu', null, l.lanterne), h('h2', null, l.nom), h('p.fin-dit', null, l.dit)); minuteur = window.setTimeout(avance, 6200); return; }
    const e = i - LANTERNES.length - 1; if (e < EPILOGUE.length) { montre(h('p.fin-dit.grand', null, EPILOGUE[e])); minuteur = window.setTimeout(avance, 3000 + EPILOGUE[e].length * 48); return; }
    bilan();
  }
  function bilan() {
    if (el.dataset.page === 'bilan') return; clearTimeout(minuteur); el.dataset.page = 'bilan'; el.style.setProperty('--jour', '1'); for (const l of L) l.classList.add('allumee');
    const s = (k: string) => nombre(st.stats[k] ?? 0), faits = Object.keys(st.quests).filter((q) => st.quests[q].state === 'rendue' && QUESTS[q] && !QUESTS[q].chapter).length, boss = Object.values(BOSSES).filter((b) => st.bosses[b.id]?.kills).length;
    const continuer = bouton('Continuer l’aventure', () => ecran.ferme(), { genre: 'cire' });
    texte.replaceChildren(h('div.fin-page.fin-bilan', null, h('p.fin-lieu', null, 'Fin de l’histoire'), h('div.fin-heros', null, emblemeClasse(st.cls), h('div', null, h('h2', null, st.name), h('p', null, `${quiEst(st)} · niveau ${st.level}`))),
      h('dl.fin-chiffres', null, ...([['Sur les chemins', tempsJeu(st.playtime)], ['Ennemis abattus', s('victoires')], ['Seigneurs vaincus', `${boss} / ${Object.keys(BOSSES).length}`], ['Services rendus', String(faits)], ['Parades', s('parades')], ['Fois tombé, fois relevé', s('morts')]] as const).map(([k, v]) => h('div', null, h('dd', null, v), h('dt', null, k)))),
      h('p.fin-apres', null, 'Les Failles s’ouvrent au-dessus de Hautebrise, les seigneurs reviennent en mode héroïque, et il reste des gens à aider.'), h('div.fin-boutons', null, bouton('Générique', generique), continuer, bouton('Retour au titre', o.quitte, { genre: 'pierre' }))));
    suite.remove(); bas.replaceChildren(aide(['valider', 'Choisir'])); continuer.focus({ preventScroll: true });
  }
  function generique() {
    const vue = vueGenerique(), defile = h('div.fin-defile.defile', null, vue), sort = () => { vif = false; g.ferme(); }, g = ouvreEcran(el, h('div.ui.ecran.fin-generique', null, defile, h('div.fin-aide', null, aide(['retour', 'Fermer']))), { retour: sort, premier: null }); let vif = !reduit(), y = 0, a = performance.now();
    const boucle = (t: number) => { if (!vif || !defile.isConnected) return; const dt = t - a; a = t; if (Math.abs(defile.scrollTop - y) > 3) y = defile.scrollTop; y += dt * 0.045 * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; defile.scrollTop = y; if (y > 0 && defile.scrollTop + defile.clientHeight >= defile.scrollHeight - 1) return void setTimeout(sort, 4000); requestAnimationFrame(boucle); }; requestAnimationFrame(boucle);
  }
  sonorise(el); const ecran = ouvreEcran(racine, el, { retour: bilan, premier: suite, fin: () => { clearTimeout(minuteur); setTimeout(() => fond.detruit(), 260); o.fermee?.(); } });
  minuteur = window.setTimeout(avance, 900); return ecran;
}
