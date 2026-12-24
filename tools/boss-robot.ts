// Robot contre les 12 boss (voir src/labs/boss_robot.ts).
//   npx tsx tools/boss-robot.ts                                    tableau complet, écrit docs/BOSS.md
//   npx tsx tools/boss-robot.ts grolk,ossevain [politique] [n]     mesure rapide à l'écran
//   npx tsx tools/boss-robot.ts grolk expert guerrier [graine] [h]  un combat commenté (h = héroïque)
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { BOSSES } from '../src/data/bosses';
import { MODIFICATEURS } from '../src/sim/boss/faille';
import { CLASSES } from '../src/data/classes';
import { CLASSES_TEST, combat, type Bilan, type Options, type Politique } from '../src/labs/boss_robot';
import type { ClassId } from '../src/sim/types';

interface Tache { boss: string; cls: ClassId; pol: Politique; o: Options }
if (process.send) process.on('message', (t: Tache) => process.send!(combat(t.boss, t.cls, t.pol, t.o)));
else {
  /** joue les combats sur quelques cœurs (la machine est partagée) */
  const joue = (l: Tache[]) => new Promise<Bilan[]>(fini => {
    const out: Bilan[] = []; let i = 0, reste = l.length;
    for (let k = 0; k < Math.min(l.length, 6, availableParallelism() - 2); k++) {
      const f = fork(fileURLToPath(import.meta.url), { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }); let n = i++;
      f.on('message', (b: Bilan) => { out[n] = b; if (--reste === 0) fini(out); if (i < l.length) f.send(l[n = i++]); else f.disconnect(); }); f.send(l[n]);
    }
  });
  const moy = (l: Bilan[], f: (b: Bilan) => number) => l.reduce((s, b) => s + f(b), 0) / (l.length || 1), pc = (x: number) => `${Math.round(100 * x)} %`;
  const taches = (boss: string[], pols: Politique[], n: number, o: Options = {}): Tache[] => boss.flatMap(b => pols.flatMap(pol => CLASSES_TEST.flatMap(cls => Array.from({ length: n }, (_, i) => ({ boss: b, cls, pol, o: { ...o, graine: (o.graine ?? 1) + i } })))));
  const [boss, pol, cls, graine, h] = process.argv.slice(2);
  if (cls && Number.isNaN(+cls)) { const { coups, ...r } = combat(boss, cls as ClassId, pol as Politique, { graine: +(graine ?? 1), heroique: h === 'h', bavard: true }); console.log(r, coups); }
  else if (boss) {
    const lb = boss === 'tous' ? Object.keys(BOSSES) : boss.split(','), lp = (pol && pol !== 'tous' ? [pol] : ['expert', 'moyen', 'debutant']) as Politique[], n = +(cls ?? 3), t0 = Date.now(), l = await joue(taches(lb, lp, n, graine === 'h' ? { heroique: true } : graine === 'reel' ? { reel: true } : graine ? { palier: +graine } : {}));
    for (const b of lb) for (const q of lp) {
      const k = l.filter(x => x.boss === b && x.pol === q), c: Record<string, number> = {}; for (const x of k) for (const s in x.coups) c[s] = (c[s] ?? 0) + x.coups[s] / k.length;
      console.log(b.padEnd(10), q.padEnd(8), CLASSES_TEST.map(c => { const m = k.filter(x => x.cls === c); return `${c.slice(0, 4)} ${m.filter(x => x.gagne).length}/${n} ${moy(m, x => x.duree).toFixed(0)}s b${(100 * moy(m, x => x.vieBoss)).toFixed(0)}% R${moy(m, x => x.ruptures).toFixed(1)} v${(100 * moy(m, x => x.vie)).toFixed(0)}% subi${(100 * moy(m, x => x.subi)).toFixed(0)} pot${moy(m, x => x.potions).toFixed(1)}`; }).join(' | '));
      if (q !== 'debutant') console.log('           subi :', Object.entries(c).sort((a, z) => z[1] - a[1]).slice(0, 8).map(([s, v]) => `${s} ${(100 * v).toFixed(0)}%`).join(', '));
    }
    console.log(`${l.length} combats en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  else {
    const n = 5, ids = Object.keys(BOSSES), t0 = Date.now(), vrai = { reel: true, graine: 101 };                 // graines jamais jouées pendant les réglages
    const E = await joue(taches(ids, ['expert'], n, vrai)), M = await joue(taches(ids, ['moyen'], n, vrai)), D = await joue(taches(ids, ['debutant'], n, vrai));
    const H = await joue(taches(ids, ['moyen'], 2, { ...vrai, heroique: true })), F = await joue(taches(ids, ['moyen'], 2, { palier: 6, graine: 101 }));
    const de = (l: Bilan[], b: string) => l.filter(x => x.boss === b), gagnes = (l: Bilan[]) => l.filter(x => x.gagne), v = (l: Bilan[]) => pc(gagnes(l).length / l.length), s = (l: Bilan[]) => gagnes(l).length ? `${Math.round(moy(gagnes(l), x => x.duree))} s` : '–', vie = (l: Bilan[]) => gagnes(l).length ? pc(moy(gagnes(l), x => x.vie)) : '–';
    const tab = (tete: string[], l: string[][]) => [`| ${tete.join(' | ')} |`, `|${tete.map((_, i) => i ? ' ---: |' : ' --- |').join('')}`, ...l.map(x => `| ${x.join(' | ')} |`)].join('\n');
    const nom = (b: string) => BOSSES[b].name;
    writeFileSync(new URL('../docs/BOSS.md', import.meta.url), `# Boss : ce que mesure le robot

Tableau écrit par \`npx tsx tools/boss-robot.ts\` (${E.length + M.length + D.length + H.length + F.length} combats sur le vrai noyau, dans les vraies salles de boss des donjons ; Failles en arène nue).
Classes jouées : ${CLASSES_TEST.map(c => CLASSES[c].name).join(', ')}. ${n} combats par classe et par boss, équipement rare du niveau du héros, barre de sorts de départ, talents dépensés dans l'ordre, 5 potions.
Graines 101 et suivantes, jamais jouées pendant les réglages.
Le robot ne lit que ce qu'un joueur voit : zones au sol, tirs, rayons, barres de sort.

- **Expert, 5 niveaux de moins** : réagit en 0,2 s, oublie une zone sur trente, pare, interrompt, tient les stations bleues.
- **Moyen, au niveau du boss** : réagit en 0,4 s, oublie une zone sur cinq.
- **Débutant, au niveau du boss** : avance et frappe, sans jamais esquiver ; boit ses potions.

« Vie » : vie restante du héros au coup de grâce, victoires seules. « Subi » : dégâts encaissés sur tout le combat, en part de la vie maximale. « Boss » : vie restante du boss à la mort du débutant.

## Les trois politiques

${tab(['Boss', 'Niv.', 'Expert −5 : victoires', 'durée', 'vie', 'Ruptures', 'Moyen : victoires', 'durée', 'vie', 'subi', 'potions', 'Débutant : victoires', 'survie', 'boss'], ids.map(b => { const e = de(E, b), m = de(M, b), d = de(D, b); return [nom(b), String(BOSSES[b].niveau), v(e), s(e), vie(e), moy(e, x => x.ruptures).toFixed(1).replace('.', ','), v(m), s(m), vie(m), pc(moy(m, x => x.subi)), moy(m, x => x.potions).toFixed(1).replace('.', ','), v(d), `${Math.round(moy(d, x => x.duree))} s`, pc(moy(d, x => x.vieBoss))]; }))}

Les cinq premiers niveaux n'ont pas cinq niveaux de marge : l'expert affronte Grolk et Ossevain au niveau 1.
Cinq combats par case : un écart d'une ou deux victoires entre deux classes relève du hasard.

## Expert à −5, par classe

${tab(['Boss', ...CLASSES_TEST.map(c => CLASSES[c].name)], ids.map(b => [nom(b), ...CLASSES_TEST.map(c => { const l = de(E, b).filter(x => x.cls === c); return `${gagnes(l).length}/${l.length}, ${s(l)}`; })]))}

## Mode héroïque et Faille (joueur moyen, niveau 30)

${tab(['Boss', 'Mécanique héroïque', 'Héroïque : victoires', 'durée', 'vie', 'Faille palier 6 : victoires', 'durée', 'vie'], ids.map(b => { const h = de(H, b), f = de(F, b); return [nom(b), BOSSES[b].mecaniques.find(m => m.heroique)!.nom, v(h), s(h), vie(h), v(f), s(f), vie(f)]; }))}

Modificateurs de Faille : ${MODIFICATEURS.map(m => `**${m.nom}** (palier ${m.palier}) : ${m.desc}`).join(' ')}

## Signatures

${ids.map(b => `- **${nom(b)}** : ${BOSSES[b].signature}`).join('\n')}
`);
    console.log(`docs/BOSS.md écrit en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}
