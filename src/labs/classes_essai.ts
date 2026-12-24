// Ce que rapporte chaque talent au niveau 30 : npx tsx src/labs/classes_essai.ts classe [branche] ; ou une barre au choix : … classe branche niveau cibles sort1,sort2,sort3,sort4
import { avec, mesure, moyenne, talents } from '../../tools/equilibre';
import type { ClassId } from '../sim/types';
const [cls, b, L, n, barre] = process.argv.slice(2) as [ClassId, ...string[]];
if (L) {
  const m = mesure({ cls, branche: +b as 0, niveau: +L, cibles: +(n ?? 1), barre: barre?.split(',').map(x => `${cls.slice(0, 3)}_${x}`) });
  console.log(m.dps.toFixed(2), m.ruptures, Object.entries(m.sources).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
} else for (const branche of b ? [+b] : [0, 1, 2]) {
  const t = talents(cls, branche, avec(cls, branche), 29), o = { cls, branche: branche as 0, niveau: 30, duree: 100 }, plein = moyenne({ ...o, talents: t }, 4).dps;
  console.log(cls, branche, plein.toFixed(2), Object.entries(t).map(([id, r]) => { const s = { ...t }; delete s[id]; return `${id.slice(6)}${r} ${((1 - moyenne({ ...o, talents: s }, 4).dps / plein) * 100).toFixed(0)}`; }).join(', '));
}
