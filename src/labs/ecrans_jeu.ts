// Écrans qui lisent une partie en cours : une vraie Sim sur le vrai monde, à mi-parcours, jamais avancée. Appelé par src/labs/ecrans.ts.
import { MAIN_CHAIN, QUESTS } from '../data/quests';
import { MONSTERS } from '../data/monsters';
import { BOSSES } from '../data/bosses';
import type { ClassId } from '../sim/types';
import { decouvre, decouvreDonjon } from '../ui/screens/exploration';
import { banc } from './hud-sim';

export async function jeu(root: HTMLElement, p: URLSearchParams, e: string, dit: (...x: unknown[]) => void) {
  const part = +(p.get('part') ?? 0.45), niv = +(p.get('niv') ?? Math.max(1, Math.round(part * 30))), { sim } = await banc((p.get('cls') ?? 'guerrier') as ClassId, niv, () => {}, { x: -300, z: 780, yaw: 2.4 }), st = sim.state, W = sim.world;
  // l'histoire jusqu'à « part », les lieux des contrées traversées, un bestiaire à moitié rempli
  const n = Math.floor(MAIN_CHAIN.length * part), zones = new Set<string>(['hautebrise', 'valdore']);
  MAIN_CHAIN.slice(0, n).forEach((id) => { st.quests[id] = { state: 'rendue', counts: QUESTS[id].objectives.map(() => 1) }; zones.add(QUESTS[id].zone); });
  for (const q of Object.values(QUESTS)) if (!q.chapter && q.level < niv - 4) st.quests[q.id] = { state: 'rendue', counts: [] };
  if (MAIN_CHAIN[n]) { sim.cmd({ t: 'quete_accepte', id: MAIN_CHAIN[n] }); st.quests[MAIN_CHAIN[n]] ??= { state: 'active', counts: QUESTS[MAIN_CHAIN[n]].objectives.map(() => 0) }; st.tracked = MAIN_CHAIN[n]; }
  Object.values(QUESTS).filter((q) => !q.chapter && q.level >= niv - 4 && q.min <= niv).slice(0, 5).forEach((q, i) => { st.quests[q.id] = { state: i === 3 ? 'prete' : 'active', counts: q.objectives.map((o, j) => ('n' in o && o.n && j === 0 ? Math.floor(o.n * 0.6) : 0)) }; });
  const vus = W.pois.filter((q, i) => zones.has(q.zone) && (part >= 1 || q.kind === 'autel' || q.kind === 'village' || q.kind === 'capitale' || i % 3 !== 1));
  for (const q of vus) { st.discovered.push(q.id); if (q.kind === 'autel') st.waypoints.push(q.id); decouvre(st, q.x, q.z, q.r + 260); }
  for (const r of W.roads) { const m = r.pts[r.pts.length >> 1]; if (zones.has(W.zoneAt(m[0], m[1]))) for (const [x, z] of r.pts) decouvre(st, x, z, 170); }
  const L = Object.values(MONSTERS).filter((m) => !m.inerte && m.codex); L.slice(0, Math.ceil(L.length * Math.min(1, part + 0.15))).forEach((m, i) => { st.codex[m.id] = { kills: 3 + ((i * 37) % 140), best: (['normal', 'elite', 'normal', 'rare', 'elite', 'ultra'] as const)[i % 6] }; });
  const B = Object.values(BOSSES).sort((a, b) => a.niveau - b.niveau); B.slice(0, Math.round(B.length * part)).forEach((b, i) => { st.bosses[b.id] = { kills: 1 + ((i * 5) % 7), heroic: part >= 1 ? i % 3 : 0, bestUnder: [3, 0, 5, 1, 0, 2][i % 6], bestTime: 96 + i * 21 }; });
  Object.assign(st.stats, { victoires: 1240, victoires_elite: 148, victoires_rare: 21, victoires_ultra: 2, victoires_boss: 19, boss_perdus: 7, morts: 23, parades: 312, esquives: 187, ruptures: 64, coffres: 41, lieux: vus.length, objets: 902 }); st.playtime = 3600 * 14.2 * Math.max(0.1, part * 2); st.faille = part >= 1 ? 12 : 0; Object.assign(st.pity, { rare: 31, ultra: 212, legendaire: 74 });
  Object.assign(window, { sim });
  if (e === 'carte' || e === 'donjon') {
    const { creeCarte } = await import('../ui/screens/carte');
    if (e === 'donjon') { sim.enter((p.get('id') ?? 'crypte') as 'crypte'); const d = sim.dungeon!; for (const r of d.rooms.slice(0, Math.ceil(d.rooms.length * part))) for (const dx of [-0.6, 0, 0.6]) decouvreDonjon(d, r.x + r.hx * dx, r.z, 20); if (part >= 1) decouvreDonjon(d, d.boss.x, d.boss.z, 40); const r = d.rooms[Math.floor((d.rooms.length - 1) * part)]; sim.player.pos.x = r.x; sim.player.pos.z = r.z; }
    creeCarte(root, sim, { fermee: () => dit('fermée'), voyage: (q) => dit('voyage', q.id) });
  }
  if (e === 'quetes') { const [{ creeQuetes }, { creeCarte }] = await Promise.all([import('../ui/screens/quetes'), import('../ui/screens/carte')]); creeQuetes(root, sim, { ouvre: () => creeCarte(root, sim), fermee: () => dit('fermé') }); }
  if (e === 'codex') { const { creeCodex } = await import('../ui/screens/codex'); creeCodex(root, sim, { fermee: () => dit('fermé') }); }
  if (e === 'menu' || e === 'options') {
    const [{ creeMenu }, { creeOptions }, { Entrees, Profil }, { fondImage }] = await Promise.all([import('../ui/screens/menu'), import('../ui/screens/options'), import('../input/index'), import('../ui/screens/commun')]);
    root.style.cssText = `position:fixed;inset:0;background-size:cover;background-position:center;${fondImage(p.get('fond') ?? 'fangebrume')}`; const entrees = new Entrees(new Profil(null)), options = () => creeOptions(root, entrees.profil, { entrees: p.has('seul') ? undefined : entrees, fermee: () => dit('options fermées') }); if (!p.has('seul')) { entrees.contexte = 'menu'; entrees.branche(root); }
    if (e === 'options') options(); else creeMenu(root, sim, { ouvre: (x) => dit('ouvre', x), options, sauve: () => dit('sauvé'), quitte: () => dit('quitté'), fermee: () => dit('fermé') });
  }
  if (e === 'fin') { st.level = 30; const { creeFin } = await import('../ui/screens/fin'); creeFin(root, sim, { quitte: () => dit('quitté'), fermee: () => dit('fermé') }); }
  if (e === 'tuto' || e === 'soustitres') {
    // le HUD du jeu par-dessus une illustration, un conseil choisi (&c=parade) et une parole de boss
    const [{ creeHud }, { creeEcrans }, { CONSEILS }, { fondImage }, { utilise }] = await Promise.all([import('../ui/hud/index'), import('../ui/screens/index'), import('../ui/screens/tutoriel'), import('../ui/screens/commun'), import('../ui/widgets')]);
    root.style.cssText = `position:fixed;inset:0;background-size:cover;background-position:center;${fondImage(p.get('fond') ?? 'valdore')}`; if (p.has('manette')) utilise('manette');
    const hud = creeHud(root), E = creeEcrans(root, { fin: () => dit('fin') }), veut = p.get('c'); { const cam = new (await import('three')).PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 900), P = sim.player.pos; cam.position.set(P.x + 4, P.y + 3, P.z + 6); cam.lookAt(P.x, P.y + 1.4, P.z); cam.updateMatrixWorld(); await hud.init!({ camera: cam, world: sim.world } as never); await hud.enter?.('monde', sim.world, sim as never); } Object.assign(window, { ecrans: E, CONSEILS });
    if (veut) E.tutoriel.guide.actuel = CONSEILS.find((c) => c.id === veut) ?? CONSEILS[0]; let a = performance.now(); const b = (t: number) => { const dt = (t - a) / 1000; a = t; requestAnimationFrame(b); hud.update?.(dt, sim as never, 1); if (veut) E.tutoriel.cache(false); else E.update!(dt, sim as never, 1); }; requestAnimationFrame(b);
    if (e === 'soustitres') E.sousTitres.dit('Qui marche sur mes morts ? Je les ai comptés. Il n’en manque aucun.', 'Sire Ossevain', 600);
  }
}
