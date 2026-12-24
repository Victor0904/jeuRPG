// Atelier FENÊTRES. /lab.html?m=fenetres&f=personnage|talents|grimoire|marchand|forge|transmo|ecurie|autel|donjon
//   cls=guerrier  niv=22  race=humain  sexe=f  id=crypte (donjon ou autel)  plat=1 (sans 3D : portraits peints, chargement rapide)
//   window.__F = { fenetres, sim } ; window.__ouvre(nom) → ms jusqu'à la première image
import * as THREE from 'three';
import '../sim/index';
import { CLASSES } from '../data/classes';
import { TWO_HAND } from '../data/items';
import { Sim } from '../sim/sim';
import { xpToNext } from '../sim/curves';
import { unlockLook } from '../sim/inventory';
import { makeItem } from '../sim/loot';
import { newState } from '../sim/progress';
import { Rng } from '../sim/rng';
import type { ClassId, Item, PlayerState, RaceId, Rarity, Sex, Slot } from '../sim/types';
import { creerAssets } from '../view/assets';
import { ActorsSystem } from '../view/actors/index';
import type { ViewCtx } from '../view/types';
import { loadWorld } from '../world/world';
import { creeFenetres, type NomFenetre } from '../ui/panels/index';
import { h } from '../ui/widgets';

/** Un héros bien avancé : équipement varié, sac garni, talents, montures, boss vaincus. */
function etat(cls: ClassId, race: RaceId, sex: Sex, level: number): PlayerState {
  const r = new Rng(7), rand = () => r.next(), st: PlayerState = { ...newState({ name: sex === 'f' ? 'Maëlis' : 'Aldric', cls, race, sex, look: { skin: 2, hair: 3, hairColor: '#7a3a1e', eyes: '#5b7f8c', beard: sex === 'f' ? 0 : 1 } }, 7), level, xp: 0, gold: 18432 };
  const fait = (rarity: Rarity, slot: Slot, d = 0, o: Partial<Parameters<typeof makeItem>[1]> = {}): Item => { const it = makeItem(rand, { cls, ilvl: level + d, rarity, slot, ...o }); unlockLook(st, it); return it; };
  const R: [Slot, Rarity, number, number][] = [['tete', 'epique', 1, 4], ['cou', 'rare', 0, 0], ['epaules', 'epique', 1, 3], ['cape', 'rare', 0, 2], ['torse', 'legendaire', 2, 6], ['poignets', 'rare', -1, 0], ['mains', 'epique', 0, 2], ['ceinture', 'inhabituel', -2, 0], ['jambes', 'epique', 0, 3], ['pieds', 'rare', -1, 1], ['anneau1', 'epique', 1, 0], ['anneau2', 'rare', -1, 0], ['bijou', 'rare', 0, 0], ['arme', 'legendaire', 2, 8]];
  for (const [s, ra, d, up] of R) st.equip[s] = { ...fait(ra, s, d), upgrade: up };
  if (TWO_HAND.has(st.equip.arme!.weapon!)) delete st.equip.gauche; else if (CLASSES[cls].startOffhand) st.equip.gauche = fait('epique', 'gauche', 1);
  const S: [Rarity, Slot, number][] = [['legendaire', 'anneau1', 3], ['relique', 'cou', 3], ['epique', 'tete', 3], ['epique', 'jambes', 2], ['epique', 'arme', 2], ['rare', 'torse', 1], ['rare', 'mains', 2], ['rare', 'cape', 1], ['rare', 'pieds', 1], ['rare', 'bijou', 2], ['rare', 'ceinture', 1], ['inhabituel', 'epaules', 0], ['inhabituel', 'arme', -1], ['inhabituel', 'pieds', -2], ['inhabituel', 'anneau1', -2], ['commun', 'torse', -4], ['commun', 'mains', -5], ['commun', 'cape', -3], ['commun', 'jambes', -4], ['epique', 'poignets', 5], ['rare', 'tete', 0], ['inhabituel', 'poignets', -1]];
  for (const [ra, s, d] of S) st.bag.push(fait(ra, s, d));
  for (const ra of ['commun', 'inhabituel', 'rare', 'epique'] as Rarity[]) for (let i = 0; i < 14; i++) for (const s of ['tete', 'epaules', 'torse', 'mains', 'jambes', 'pieds', 'cape', 'arme'] as Slot[]) fait(ra, s, i - 14);
  st.bag[8].verrou = true; st.consumables = { potion_vie: 14, potion_esprit: 6, elixir_forge: 3, elixir_pierre: 2, tourte: 4, eclat_ambre: 23 };
  st.mounts = { cheval: 'cheval_bai', dragon: level >= 16 ? 'dragon_bronze' : null, looks: level >= 16 ? ['cheval_bai', 'dragon_bronze'] : ['cheval_bai'] };
  for (const [id, k, hero, t] of [['grolk', 6, 2, 94], ['ossevain', 4, 1, 121], ['tissombre', 3, 0, 143], ['sylvain', 2, 0, 168], ['goulbrak', 1, 0, 190], ['nymvara', 1, 0, 214]] as const) { st.bosses[id] = { kills: k, heroic: hero, bestUnder: 0, bestTime: t }; st.stats['premiere_' + id] = 1; }
  st.waypoints = ['autel_hautebrise', 'autel_moissons', 'autel_feuilles_mortes', 'autel_noyes', 'autel_zenith']; st.faille = 3; st.pity.legendaire = 24;
  return st;
}

export default async function (root: HTMLElement, p: URLSearchParams) {
  const cls = (p.get('cls') ?? 'guerrier') as ClassId, st = etat(cls, (p.get('race') ?? 'humain') as RaceId, (p.get('sexe') ?? 'f') as Sex, +(p.get('niv') ?? 22)), world = await loadWorld(), a = world.pois.find((q) => q.id === 'autel_feuilles_mortes')!;
  // la garde-robe d'un collectionneur : la moitié des apparences que la classe peut porter
  const mats = ['tissu', 'cuir', 'mailles', 'plaques'], armures = Object.keys(await (await fetch('assets/equipement/catalogue.armures.json')).json()), armes = Object.keys(await (await fetch('assets/equipement/catalogue.armes.json')).json());
  [...armures.filter((m) => m.startsWith('cape') || mats.indexOf(m.split('_')[0]) <= mats.indexOf(CLASSES[cls].armor)), ...armes].forEach((m, i) => { if (i % 5 && !st.looks.includes(m)) st.looks.push(m); });
  st.pos = { x: a.x + 4, y: world.heightAt(a.x + 4, a.z), z: a.z }; const sim = new Sim({ world, state: st, seed: 3 });
  // les talents passent par le noyau : seuls des choix permis sont faits, en gardant deux points
  for (let k = 0; k < 3; k++) for (const b of [0, 0, 1]) for (const t of CLASSES[cls].talents.filter((x) => x.branch === b)) if (Object.values(st.talents).reduce((x, y) => x + y, 0) < st.level - 3) sim.cmd({ t: 'talent', id: t.id });
  st.xp = xpToNext(st.level) * 0.62; sim.recompute(sim.player);
  const fond = h('div', { style: `position:fixed;inset:0;background:#3a4438 url(/captures/decor/${p.get('fond') ?? '_v_foret'}.png) center/cover` }); root.append(fond);

  let acteurs: ActorsSystem | undefined;
  if (!p.get('plat')) {
    // mêmes réglages que le rendu du jeu (src/view/stage.ts)
    const r = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, reversedDepthBuffer: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.setSize(4, 4);
    const c3 = () => ({ value: new THREE.Color(1, 1, 1) });
    const ctx: ViewCtx = { renderer: r, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), assets: creerAssets(r), quality: { level: 'haute', shadowSize: 1024 } as ViewCtx['quality'], world, prepare: (m) => m, light: () => ({ pos: { x: 0, y: 0, z: 0 }, intensity: 0, remove() {} }), shake() {},
      shared: { uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.7, 0.7, 0.18) }, uWet: { value: 0 }, uSnow: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uSunColor: c3(), uAmbient: c3(), uFogColor: c3(), uFogDensity: { value: 0 }, uNight: { value: 0 }, uPlayer: { value: new THREE.Vector3() } } };
    acteurs = new ActorsSystem(); await acteurs.init(ctx);
  }
  const fenetres = creeFenetres({ racine: document.body, sim, acteurs }), sons: string[] = [];
  document.addEventListener('ui-son', (e) => sons.push((e as CustomEvent<string>).detail)); await fenetres.pret;
  let avant = performance.now(); const boucle = (t: number) => { const dt = Math.min(0.05, (t - avant) / 1000); avant = t; sim.events.length = 0; if (acteurs) acteurs.ctx.shared.uTime.value += dt; fenetres.image(dt); requestAnimationFrame(boucle); }; requestAnimationFrame(boucle);
  const PNJ: Partial<Record<NomFenetre, { name: string; title: string; line: string }>> = { marchand: { name: 'Odeline', title: 'Aubergiste', line: 'Tout est frais, sauf les épées.' }, forge: { name: 'Bastien Fer-Doux', title: 'Forgeron', line: 'Tenez ça. Non, par l’autre bout.' }, transmo: { name: 'Liselotte', title: 'Couturière d’apparences', line: 'Soyez terrible, mais soyez-le avec goût.' }, ecurie: { name: 'Maître Anselin', title: 'Palefrenier', line: 'Celui-là mord. Celui-là aussi.' } };
  const ouvre = (f: NomFenetre) => new Promise<number>((ok) => { const t = performance.now(); fenetres.ouvre(f, { id: p.get('id') ?? (f === 'autel' ? 'autel_feuilles_mortes' : undefined), pnj: PNJ[f] }); requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => ok(performance.now() - t); c.port2.postMessage(0); }); });
  Object.assign(window, { __F: { fenetres, sim, sons, acteurs }, __ouvre: ouvre }); await document.fonts.ready; await ouvre((p.get('f') ?? 'personnage') as NomFenetre);
  setTimeout(() => { (window as any).__ready = true; }, 900);
}
