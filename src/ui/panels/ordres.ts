// Ordres propres aux fenêtres : verrouiller un objet, ranger le sac, acheter ou réclamer une monture à l'écurie.
// Placés avant la boutique et la forge : un objet verrouillé ne peut être ni vendu ni jeté, quel que soit l'écran qui le demande.
import { registry } from '../../sim/api';
import type { CmdResult, PlayerState } from '../../sim/types';

/** Les huit montures et leur origine : une quête, un prix à l'écurie, ou un boss vaincu en héroïque. */
export interface Monture { id: string; genre: 'cheval' | 'dragon'; nom: string; desc: string; quete?: string; prix?: number; niveau?: number; boss?: string }
export const MONTURES: Monture[] = [
  { id: 'cheval_bai', genre: 'cheval', nom: 'Bai de Valdoré', desc: 'Il connaît tous les chemins de Clairmoulin, et surtout celui du retour.', quete: 'Un cheval ne ment pas' },
  { id: 'cheval_blanc', genre: 'cheval', nom: 'Neige de Givrefer', desc: 'Élevé dans la neige. On ne le voit arriver qu’à son souffle.', prix: 1100, niveau: 12 },
  { id: 'cheval_noir', genre: 'cheval', nom: 'Nuit d’Ambrelune', desc: 'Calme, sauf quand on lui parle de carottes.', prix: 4500, niveau: 18 },
  { id: 'cheval_spectral', genre: 'cheval', nom: 'Monture du serment', desc: 'Elle attendait son chevalier depuis trois siècles. Elle vous fera l’affaire.', boss: 'ossevain' },
  { id: 'dragon_bronze', genre: 'dragon', nom: 'Braise de Safira', desc: 'Sorti de l’œuf qui ne dormait pas. Il vous prend encore pour sa mère.', quete: 'L’œuf qui ne dormait pas' },
  { id: 'dragon_vert', genre: 'dragon', nom: 'Fille des Racines', desc: 'Ses écailles sentent la mousse après la pluie.', boss: 'sylvain' },
  { id: 'dragon_givre', genre: 'dragon', nom: 'Second Hiver', desc: 'Il est né le jour où le premier s’est arrêté.', boss: 'ymirok' },
  { id: 'dragon_noir', genre: 'dragon', nom: 'Héritier du Trône', desc: 'Le dernier fils d’Ignaroth. Il a choisi son camp.', boss: 'ignaroth' },
];
/** Une monture encore à obtenir : ce qui manque, ou null si l'écurie peut la remettre tout de suite. */
export function manqueMonture(st: PlayerState, m: Monture): string | null {
  if (m.quete) return `Récompense de la quête « ${m.quete} ».`;
  if (!st.mounts[m.genre]) return m.genre === 'cheval' ? 'Apprenez d’abord à monter à cheval.' : 'Il vous faut d’abord un premier dragon.';
  if (m.boss) return (st.bosses[m.boss] ?? st.bosses['boss_' + m.boss])?.heroic ? null : 'Vaincre son gardien en mode héroïque.';
  if (st.level < m.niveau!) return `Niveau ${m.niveau} requis.`;
  return st.gold < m.prix! ? 'Pas assez d’or.' : null;
}

const ok: CmdResult = { ok: true }, non = (why: string): CmdResult => ({ ok: false, why });
registry.systems.unshift({
  name: 'sac',
  cmd({ state: st }, c) {
    if (c.t === 'verrouiller') {
      const it = [...st.bag, ...Object.values(st.equip)].find((x) => x?.uid === c.uid); if (!it) return non('Objet introuvable.');
      if (it.verrou) delete it.verrou; else it.verrou = true;
      return ok;
    }
    if (c.t === 'ranger') {
      const l = c.uids.map((u) => st.bag.find((x) => x.uid === u));
      if (l.length !== st.bag.length || l.some((x, i) => !x || l.indexOf(x) !== i)) return non('Le sac a changé entre-temps.');
      st.bag = l as typeof st.bag;
      return ok;
    }
    if (c.t === 'monture_prend') {
      const m = MONTURES.find((x) => x.id === c.look); if (!m || st.mounts.looks.includes(m.id)) return non('Vous l’avez déjà.');
      const manque = manqueMonture(st, m); if (manque) return non(manque);
      st.gold -= m.prix ?? 0; st.mounts.looks.push(m.id); st.mounts[m.genre] = m.id;
      return ok;
    }
    if ((c.t === 'vendre' || c.t === 'jeter') && st.bag.find((x) => x.uid === c.uid)?.verrou) return non('Objet verrouillé.');
    return undefined;
  },
});
