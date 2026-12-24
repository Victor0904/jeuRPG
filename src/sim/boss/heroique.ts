// Mode héroïque : deux épreuves communes, aux couleurs de chaque boss, s'ajoutent à la mécanique propre de sa fiche.
// La marque ferme le terrain là où l'on a laissé tomber la sienne ; tant que l'étendard flotte, le boss encaisse presque moitié moins.
import type { School } from '../types';
import type { Combat, Suite } from './combat';
import { cercle, TAU } from './combat';

/** école et matière au sol de la marque */
const MARQUES: Record<string, [School, string]> = {
  grolk: ['feu', 'feu_sol'], ossevain: ['ombre', 'glyphe'], tissombre: ['nature', 'toile'], sylvain: ['nature', 'ronces'], goulbrak: ['nature', 'vase'], nymvara: ['givre', 'remous'],
  kharzul: ['feu', 'feu_sol'], amenkhar: ['sacre', 'sables'], ymirok: ['givre', 'glace_sol'], fenrath: ['ombre', 'glyphe'], vulkhar: ['feu', 'lave_sol'], ignaroth: ['feu', 'lave_sol'],
};
/** Suit le héros trois secondes, se fige, éclate, puis reste au sol : à déposer au bord, sous peine de manquer de place. */
function* marque(b: Combat): Suite {
  const [e, vfx] = MARQUES[b.a.defId], f = cercle(3.4);
  for (yield 12; ; yield 14) {
    b.dit('Vous êtes marqué : allez déposer la marque au bord !'); b.zone({ f, d: 3, p: { ...b.p.pos }, suit: b.p.id, e, vfx }); yield 3;
    const p = { ...b.p.pos }; b.zone({ f, p, d: 1, c: 3, e, vfx, gain: 4 }); b.zone({ f, p, d: 1.1, dur: 26, tick: 0.5, c: 0.6, e, vfx });
  }
}
export function defiHeroique(b: Combat) { if (b.heroique) b.fil(marque(b), true); }

/** À chaque changement de phase : un étendard à abattre, relié au boss qu'il protège. */
export function etendard(b: Combat) {
  if (!b.heroique || b.compte('boss_etendard')) return;
  const o = b.appelle('boss_etendard', b.point(b.hasard(0, TAU), 0.65)), haut = (y: number, p = b.a.pos) => ({ ...p, y: p.y + y });
  b.dit(`${b.a.name} se rallie à son étendard : abattez-le !`); b.statut('boss_ralliement', 9999);
  b.fil((function* () {
    for (let n = 0; b.enVie(o.id); yield 0) if ((n -= b.dt) <= 0) { n = 1; b.sim.emit({ t: 'eclair', from: haut(3, o.pos), to: haut(b.a.height * 0.6), school: MARQUES[b.a.defId][0], vfx: 'seve' }); }
    b.sim.removeStatus(b.a, 'boss_ralliement'); b.dit('L’étendard tombe !', 'succes'); b.reussite(14);
  })(), true);
}
