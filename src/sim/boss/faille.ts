// Modificateurs de Faille : s'ajoutent à n'importe quel boss dans les Failles astrales.
import type { Combat, Suite } from './combat';
import { cercle, TAU } from './combat';

export interface Modificateur { id: string; nom: string; desc: string; palier: number; fil?(b: Combat): Suite }
export const MODIFICATEURS: Modificateur[] = [
  { id: 'echo', nom: 'Écho astral', palier: 1, desc: 'Les grands coups du boss résonnent : la même zone frappe une seconde fois, à moitié force, 1,3 s plus tard. Ne revenez pas trop vite.' },
  { id: 'gravite', nom: 'Puits de gravité', palier: 3, desc: 'Toutes les 16 s, un puits vous aspire pendant 3 s puis s’effondre. S’en arracher remplit la Rupture.',
    fil: function* (b) {
      for (;;) {
        yield 16;
        const p = b.devant(5, b.hasard(0, TAU), b.p.pos);
        b.zone({ f: cercle(4.2), p, d: 3, c: 3.2, e: 'arcane', vfx: 'puits_gravite', gain: 7 });
        for (let t = 0; t < 2.9; t += b.dt) { b.entraine(p, 3); yield 0; }
      }
    } },
  { id: 'etoiles', nom: 'Pluie d’étoiles', palier: 6, desc: 'Toutes les 14 s, trois étoiles tombent sur vos pas. La dernière laisse un éclat bleu : le ramasser à temps remplit la Rupture.',
    fil: function* (b) {
      for (;;) {
        yield 14; let p = b.p.pos;
        for (let i = 0; i < 3; i++) { p = { ...b.p.pos }; b.zone({ f: cercle(2.6), p, d: 1.2, c: 2.4, e: 'arcane', vfx: 'etoile' }); yield 0.75; }
        yield 0.6; b.station({ p, r: 1.8, dur: 5, tient: 0.05, vfx: 'eclat_etoile', e: 'arcane', fait: () => b.reussite(12) });
      }
    } },
];

/** Un modificateur dès le premier palier, deux au 3e, trois au 6e. */
export function modifieFaille(b: Combat) {
  if (b.sim.dungeon?.id !== 'faille') return;
  for (const m of MODIFICATEURS) if ((b.sim.tier ?? 1) >= m.palier) { b.modifs.add(m.id); if (m.fil) b.fil(m.fil(b), true); }
}
