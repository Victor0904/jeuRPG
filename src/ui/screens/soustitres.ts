// Sous-titres : ce que crient les boss, ce que disent les gens et le narrateur, en bas de l'écran, à la taille choisie dans les options.
// Le HUD annonce déjà les mécaniques en haut ; ici, seulement les paroles.
import type { SimApi } from '../../sim/api';
import type { SimEvent } from '../../sim/types';
import { h } from '../widgets';
import './screens.css';
import { surReglages } from './reglages';

export interface SousTitres { el: HTMLElement; /** qui : vide pour le narrateur */ dit(texte: string, qui?: string, duree?: number): void; onEvent(e: SimEvent, sim: SimApi): void; dispose(): void }
/** temps de lecture : 15 signes par seconde, entre 2,2 et 8 s */
export const lecture = (t: string) => Math.min(8, Math.max(2.2, 1 + t.length / 15));
export function creeSousTitres(racine: HTMLElement): SousTitres {
  const el = h('div.ui.soustitres', { role: 'log', 'aria-live': 'polite' }); racine.append(el); let actif = true;
  const fin = surReglages((r) => { actif = r.sousTitres; el.hidden = !actif; el.style.fontSize = `${(1.375 * r.tailleSousTitres).toFixed(3)}rem`; });
  const s: SousTitres = { el,
    dit(texte, qui, duree = lecture(texte)) { if (!actif || !texte) return; while (el.children.length > 1) el.firstElementChild!.remove(); const l = h('p', null, qui && h('b', null, qui, ' '), texte); el.append(l); setTimeout(() => { l.classList.add('part'); setTimeout(() => l.remove(), 300); }, duree * 1000); },
    onEvent(e, sim) { if (e.t === 'phase' && e.text) s.dit(e.text.replace(/^«\s*|\s*»$/g, ''), sim.actors.get(e.id)?.name); },
    dispose() { fin(); el.remove(); } };
  return s;
}
