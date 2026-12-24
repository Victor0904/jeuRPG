// Ce que chaque monstre sait et retient. Tout tient dans a.ai.m : la vue et l'interface peuvent y lire l'état.
import { MONSTERS, type Attaque, type Monstre } from '../../data/monsters';
import { flat } from '../math';
import type { SimApi } from '../api';
import type { Actor, MonsterDef, Vec3 } from '../types';

export type Etat = 'garde' | 'alerte' | 'combat' | 'fuite' | 'retour' | 'tas' | 'sol';

/** Attaques triées une fois par type de monstre. */
export interface Profil { def: Monstre; liste: Attaque[]; soins: Attaque[]; appuis: Attaque[]; replis: Attaque[]; tireur: boolean; portee: number; recul: [number, number]; virage: number; rythme: number }
const profils = new Map<string, Profil>();
export function profil(def: MonsterDef): Profil {
  const connu = profils.get(def.id);
  if (connu && connu.def.abilities === def.abilities) return connu;
  const d: Monstre = 'tp' in def ? def as Monstre : { ...def, abilities: def.abilities, tp: {} };
  const role = (r: string) => d.abilities.filter((x) => x.ia?.role === r);
  const liste = d.abilities.filter((x) => !x.ia?.role), contact = liste.filter((x) => !x.ia?.min);
  const tireur = !!d.tp.distance || d.ai === 'distance' || d.ai === 'mage' || d.ai === 'soigneur';
  const p: Profil = { def: d, liste, soins: role('soin'), appuis: role('appui'), replis: role('repli'), tireur,
    portee: Math.min(...(contact.length ? contact : liste).map((x) => x.range), 30), recul: d.tp.distance ?? [8, 14],
    virage: d.ai === 'brute' ? 4 : 9, rythme: d.ai === 'brute' ? 1.25 : d.ai === 'nuee' ? 0.85 : tireur ? 1.2 : 1 };
  profils.set(def.id, p);
  return p;
}

export interface Memoire {
  p: Profil; etat: Etat; depuis: number; prochaine: number;
  camp: Vec3; laisse: number; bande: number; route: Vec3[] | null; etape: number; meneur: boolean;
  /** but, allure (part de la vitesse), acteur regardé (0 : droit devant), cap contournant les obstacles */
  bx: number; bz: number; va: boolean; allure: number; regard: number; flaneA: number; cap: number; vx: number; vz: number; sx: number; sz: number;
  eveil: number; reveil: number; reveilPar: number;
  jeton: boolean; jetonA: number; finJeton: number; sansJeton: number; angle: number; sens: number; pause: number; suite: Attaque | null;
  vue: boolean; vueA: number; souffle: number; menace: Map<number, number>; echange: number; coupLourdVu: number;
  zones: { zid: number; fin: number }[]; finSol: number; perdu: number; garde: boolean; gardeA: number; appelA: number; appels: number; fuites: number; finFuite: number;
  releve: boolean; vol: number; enrage: boolean;
  /** horloges et compteurs des affixes */
  aff: Record<string, number>;
}

/** État commun à une partie. */
export interface Scene { actifs: Actor[]; cadence: number; meteo: number; ordre: Map<number, { corps: number; tir: number }>; morts: { def: string; pos: Vec3; level: number; at: number }[]; bandes: number }
const scenes = new WeakMap<SimApi, Scene>();
export const scene = (sim: SimApi): Scene => {
  let s = scenes.get(sim);
  if (!s) scenes.set(sim, (s = { actifs: [], cadence: 0, meteo: 1, ordre: new Map(), morts: [], bandes: 1 }));
  return s;
};
export const oublier = (sim: SimApi) => { const s = scene(sim); s.actifs.length = s.morts.length = 0; s.cadence = 0; s.ordre.clear(); };

const INCONNU: MonsterDef = { ...MONSTERS.loup, id: 'inconnu', abilities: [] };
/** Mémoire d'un monstre, créée au premier appel. */
export function memoire(sim: SimApi, a: Actor): Memoire {
  if (a.ai.m) return a.ai.m;
  // def : champ interne du noyau ; la table sert aux acteurs créés autrement (tests)
  const def = (a as Actor & { def?: MonsterDef | null }).def ?? MONSTERS[a.defId] ?? INCONNU, t = sim.time;
  const m: Memoire = { p: profil(def), etat: 'garde', depuis: t, prochaine: t + sim.rand() * 0.4, camp: { x: a.pos.x, y: a.pos.y, z: a.pos.z }, laisse: 45, bande: 0, route: null, etape: 0, meneur: false,
    bx: a.pos.x, bz: a.pos.z, va: false, allure: 0.35, regard: 0, flaneA: 0, cap: a.yaw, vx: 0, vz: 0, sx: 0, sz: 0, eveil: 0, reveil: Infinity, reveilPar: 0,
    jeton: false, jetonA: 0, finJeton: 0, sansJeton: 0, angle: 0, sens: sim.chance(0.5) ? 1 : -1, pause: 0, suite: null, vue: true, vueA: 0, souffle: 2.5, menace: new Map(), echange: t, coupLourdVu: 0,
    zones: [], finSol: 0, perdu: 0, garde: false, gardeA: 0, appelA: 0, appels: 0, fuites: 0, finFuite: 0, releve: false, vol: 0, enrage: false, aff: {} };
  return (a.ai.m = m);
}
export const enCombat = (a: Actor) => { const e = (a.ai.m as Memoire | undefined)?.etat; return e === 'combat' || e === 'fuite' || e === 'tas' || e === 'sol'; };

export const incapable = (sim: SimApi, a: Actor) => {
  if (a.rompuUntil > sim.time) return true;
  for (const s of a.statuses) if (s.def.stun || s.def.fear) return true;
  return false;
};
export const occupe = (sim: SimApi, a: Actor) => !!a.cast || a.busyUntil > sim.time;
/** distance du centre de a au bord de b */
export const ecart = (a: Actor, b: Actor) => Math.max(0, flat(a.pos, b.pos) - b.radius);
export const vie = (a: Actor) => a.hp / a.maxHp;
/** Efface les coups annoncés mais pas encore partis. */
export const annuler = (sim: SimApi, m: Memoire) => { for (const z of m.zones) if (z.fin > sim.time) sim.cancelZone(z.zid); m.zones.length = 0; };
