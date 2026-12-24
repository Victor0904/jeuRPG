// Atelier HÉROS. /lab.html?m=heros&v=<vue>
//   v=tenues&tenues=plaques_a,plaques_b&sexe=f,m               tenues complètes côte à côte
//   v=corps                                                    corps nus, coiffures
//   v=clip&clip=Dague_A&t=0,.25,.5,.75,1&arme=epee_2&az=30     planche d'un clip : une pose par temps (fraction)
//   v=jeu&n=30&betes=loup,puglin&monture=dragon                vraie simulation et ActorsSystem ; pilotage par window.__J (voir heros_jeu.ts)
//   v=vitrine                                                  portrait de la fenêtre du personnage et de l'écran de création
import { atelier, type Atelier } from './heros_scene';
import vues from './heros_vues';
import jeu from './heros_jeu';

export default async function (root: HTMLElement, p: URLSearchParams) {
  const V = { ...vues, ...jeu } as Record<string, (a: Atelier, p: URLSearchParams) => Promise<void>>, A = await atelier(root, p); await V[p.get('v') ?? 'tenues'](A, p); (window as any).__ready = true;
}
