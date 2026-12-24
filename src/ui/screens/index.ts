// Écrans du jeu : titre, création, chargement, carte, journal, codex, pause, options, conseils, sous-titres, fin. Chacun a son fichier et s'ouvre par creeX(racine, …).
// Ce fichier tient ce qui vit pendant toute la partie : brouillard d'exploration, conseils du début, paroles, et le moment où l'histoire s'achève.
//   const ecrans = creeEcrans(racine, { fin: () => … creeFin(racine, sim, { quitte }) });  systemes.push(ecrans)
import { MAIN_CHAIN } from '../../data/quests';
import type { ViewSystem } from '../../view/types';
import { coucheOuverte } from '../widgets';
import './exploration';
import { creeSousTitres, type SousTitres } from './soustitres';
import { creeTutoriel, type Tutoriel } from './tutoriel';

export interface Ecrans extends ViewSystem { tutoriel: Tutoriel; sousTitres: SousTitres; dispose(): void }
export function creeEcrans(racine: HTMLElement, o: { /** la dernière quête vient d'être rendue et le dialogue est refermé */ fin?: () => void } = {}): Ecrans {
  const tutoriel = creeTutoriel(racine), sousTitres = creeSousTitres(racine); let fini = false;
  return {
    name: 'ecrans', tutoriel, sousTitres,
    update(dt, sim) { const c = coucheOuverte(); tutoriel.cache(c); tutoriel.update(dt, sim); if (fini && !c) { fini = false; o.fin?.(); } },
    onEvent(e, sim) { tutoriel.onEvent(e, sim); sousTitres.onEvent(e, sim); if (e.t === 'quete' && e.state === 'rendue' && e.id === MAIN_CHAIN.at(-1)) fini = true; },
    dispose() { tutoriel.dispose(); sousTitres.dispose(); },
  };
}
