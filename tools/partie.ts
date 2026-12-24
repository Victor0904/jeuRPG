// Une partie complète, du niveau 1 au 30, jouée en accéléré par le robot dans la vraie simulation. Rapporte la durée de jeu, les morts, l'or, le butin, les blocages.
//   npx tsx tools/partie.ts [classe] [--habilete 0.6] [--secondaires 0.5] [--graine 1] [--heures 6]
//   --mur 55            s'arrête après 55 s de calcul (et enregistre si --etat est donné)
//   --etat fichier      reprend la partie du fichier s'il existe, et l'enregistre à la fin (pour découper une partie longue)
//   --suit              une ligne chaque minute de jeu ;  --json fichier : le bilan brut
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Robot, type Bilan } from '../src/bot/robot';
import { Sim } from '../src/sim/index';
import { newState } from '../src/sim/progress';
import type { ClassId, PlayerState } from '../src/sim/types';
import { loadWorld } from '../src/world/world';

const arg = process.argv.slice(2), opt = (n: string, d: string) => { const i = arg.indexOf('--' + n); return i < 0 ? d : arg[i + 1]; };
const cls = (arg[0] && !arg[0].startsWith('--') ? arg[0] : 'guerrier') as ClassId, graine = +opt('graine', '1'), fichier = opt('etat', ''), DT = 1 / 60;
const hms = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`, mn = (s: number) => (s / 60).toFixed(1).padStart(6);

const garde = fichier && existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) as { state: PlayerState; bilan: Bilan } : null;
const world = await loadWorld();
const state = garde?.state ?? newState({ name: 'Robot', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '#4a3020', eyes: '#446688' } }, graine);
const sim = new Sim({ world, state, seed: graine + Math.round(state.playtime) });
const robot = new Robot(sim, { habilete: +opt('habilete', '0.6'), secondaires: +opt('secondaires', '0.5'), graine });
if (garde) { const n = robot.bilan.niveaux; Object.assign(robot.bilan, garde.bilan); robot.bilan.niveaux[state.level] ??= n[state.level]; }

const t0 = performance.now(), mur = +opt('mur', '1e9') * 1000, fin = +opt('heures', '6') * 3600, suit = arg.includes('--suit');
let suivi = 0, dernier = 0;
while (state.playtime < fin && performance.now() - t0 < mur && !(robot.bilan.fini && state.level >= 30)) {
  sim.step(DT, robot.pas());
  for (const e of sim.events) robot.evenement(e);
  sim.events.length = 0;
  if (suit && state.playtime > suivi) {
    suivi = state.playtime + 60; const p = sim.player;
    console.log(`${mn(state.playtime)} min  niv ${state.level}  PV ${Math.round((p.hp / p.maxHp) * 100)} %  or ${Math.round(state.gold)}  morts ${robot.bilan.morts.length}  ${robot.lieu} (${Math.round(p.pos.x)}, ${Math.round(p.pos.z)}) ${sim.ctl.mount ?? 'à pied'}  ${robot.dit}`);
    for (const b of robot.bilan.blocages.slice(dernier)) console.log(`       BLOCAGE ${b.quoi} — ${b.but} — ${b.lieu} (${b.x}, ${b.z})`);
    dernier = robot.bilan.blocages.length;
  }
}
const B = robot.bilan, calcul = (performance.now() - t0) / 1000;
if (fichier) writeFileSync(fichier, `{"state":${sim.serialize()},"bilan":${JSON.stringify(B)}}`);
if (opt('json', '')) writeFileSync(opt('json', ''), JSON.stringify(B, null, 1));

const table = (o: Record<string, number>, f: (n: number) => string) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${f(v)}  ${k}`).join('\n');
console.log(`\n${state.cls}, habileté ${robot.o.habilete}, graine ${graine} : niveau ${state.level}, ${hms(state.playtime)} de jeu, histoire ${B.fini ? 'FINIE' : 'inachevée'} (${calcul.toFixed(0)} s de calcul)`);
console.log(`Minutes par niveau : ${B.niveaux.map((t, n) => (n && B.niveaux[n + 1] ? `${n}:${((B.niveaux[n + 1] - t) / 60).toFixed(1)}` : '')).filter(Boolean).join('  ')}`);
console.log(`Minutes par lieu\n${table(B.lieux, mn)}`);
console.log(`Minutes par activité\n${table(B.activites, mn)}`);
console.log(`Boss\n${B.boss.map((b) => `  ${mn(b.t)} min  niv ${b.niveau}  ${b.id}  ${b.duree} s, ${b.essais} essai(s), ${b.potions} potion(s)`).join('\n')}`);
console.log(`Morts : ${B.morts.length}\n${table(B.morts.reduce<Record<string, number>>((o, m) => { const k = `${m.lieu}, niv ${m.niveau}, ${m.tueur}`; o[k] = (o[k] ?? 0) + 1; return o; }, {}), (n) => String(n).padStart(4))}`);
console.log(`Or gagné ${Math.round(B.or)}, dépensé ${Math.round(B.or + 15 - state.gold)}, reste ${Math.round(state.gold)} ; butin ${JSON.stringify(B.butin)} ; tués ${JSON.stringify(B.tues)}`);
console.log(`Quêtes rendues : ${B.quetes.length} ; dernière : ${B.quetes.at(-1)?.id ?? '—'}`);
console.log(`Blocages : ${B.blocages.length}\n${B.blocages.slice(-25).map((b) => `  ${mn(b.t)} min  ${b.quoi} — ${b.but} — ${b.lieu} (${b.x}, ${b.z})`).join('\n')}`);
