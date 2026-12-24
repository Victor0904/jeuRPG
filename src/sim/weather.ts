// Météo : chaque zone tire son temps, les changements se fondent en une dizaine de secondes. L'orage frappe vraiment.
import { registry, type SimApi } from './api';
import type { Vec3, ZoneId } from './types';
import { frapperMonstres } from './ai/evenements';

export type Temps = SimApi['weather']['kind'];
/** Poids de tirage par zone. Les conditions d'heure sont dans `poids`. */
const CIELS: Record<ZoneId, Partial<Record<Temps, number>>> = {
  hautebrise: { clair: 50, nuages: 26, pluie: 14, brume: 6, orage: 4 },
  valdore: { clair: 50, nuages: 22, pluie: 15, brume: 7, orage: 6 },
  ambrelune: { clair: 38, nuages: 24, brume: 18, pluie: 14, orage: 6 },
  fangebrume: { brume: 42, pluie: 26, orage: 14, nuages: 14, clair: 4 },
  cendrecarlate: { clair: 62, sable: 26, nuages: 10, orage: 2 },
  givrefer: { neige: 36, clair: 22, blizzard: 16, nuages: 12, aurore: 14 },
  obsidienne: { cendres: 56, nuages: 20, orage: 16, clair: 8 },
};
const FORCE: Record<Temps, [number, number]> = { clair: [0.3, 1], nuages: [0.5, 1], pluie: [0.45, 1], orage: [0.75, 1], brume: [0.5, 1], neige: [0.4, 0.9], blizzard: [0.8, 1], sable: [0.6, 1], cendres: [0.4, 0.95], aurore: [0.6, 1] };
const VENT: Record<Temps, number> = { clair: 0.15, nuages: 0.3, pluie: 0.45, orage: 0.85, brume: 0.08, neige: 0.3, blizzard: 1, sable: 0.95, cendres: 0.35, aurore: 0.15 };
/** secondes pour passer de rien à plein, ou l'inverse */
const FONDU = 11;
/** temps de jeu pendant lequel le ciel reste clair (s) */
export const CALME = 600;

export const nuit = (h: number) => h < 5.5 || h > 20;
export function poids(zone: ZoneId, k: Temps, heure: number): number {
  const w = CIELS[zone][k] ?? 0;
  if (k === 'aurore') return nuit(heure) ? w * 2.5 : 0;                                                    // une aurore ne se voit que la nuit
  if (k === 'brume' && heure > 4.5 && heure < 9) return w * 2.5;
  if (k === 'orage' && heure > 14 && heure < 21) return w * 1.6;
  return w;
}
export function tirerTemps(sim: SimApi, zone: ZoneId, sauf?: Temps): Temps {
  const L = (Object.keys(CIELS[zone]) as Temps[]).filter((k) => k !== sauf);
  let x = sim.rand() * L.reduce((s, k) => s + poids(zone, k, sim.hour), 0);
  return L.find((k) => (x -= poids(zone, k, sim.hour)) < 0) ?? L[0];
}

interface Ciel { zone: ZoneId | null; suivant: Temps | null; cible: number; fin: number; vent: number; lointain: number; proche: number }
const ciels = new WeakMap<SimApi, Ciel>();
const ciel = (sim: SimApi) => { let c = ciels.get(sim); if (!c) ciels.set(sim, (c = { zone: null, suivant: null, cible: 0, fin: 0, vent: 0, lointain: 0, proche: 0 })); return c; };

/** Impose un temps (quêtes, tests, options). Il dure `dur` secondes. */
export function imposer(sim: SimApi, k: Temps, force = 1, dur = 240) { const c = ciel(sim); c.zone = sim.world.zoneAt(sim.player.pos.x, sim.player.pos.z); c.suivant = null; sim.weather.kind = k; sim.weather.k = c.cible = force; c.fin = sim.time + dur; }

function pas(sim: SimApi, dt: number) {
  const c = ciel(sim), W = sim.weather, now = sim.time;
  if (sim.dungeon) { if (W.k > 0) W.k = Math.max(0, W.k - dt / 2); W.wind = 0; return; }
  const zone = sim.world.zoneAt(sim.player.pos.x, sim.player.pos.z);
  if (zone !== c.zone) {
    const debut = c.zone === null; c.zone = zone;
    if (debut) {                                                                                             // une nouvelle partie s'ouvre sur dix minutes de ciel clair
      const calme = CALME - sim.state.playtime;
      W.kind = calme > 0 ? 'clair' : tirerTemps(sim, zone); W.k = c.cible = sim.range(...FORCE[W.kind]); c.fin = now + Math.max(calme, sim.range(120, 240)); c.vent = sim.rand() * 6.283;
    }
    else if (!poids(zone, W.kind, sim.hour)) c.suivant = tirerTemps(sim, zone);                             // ce temps n'existe pas ici
  }
  if (!c.suivant && (now >= c.fin || (W.kind === 'aurore' && !nuit(sim.hour)))) c.suivant = tirerTemps(sim, zone, W.kind);
  if (c.suivant) {
    W.k -= dt / FONDU;
    if (W.k <= 0) { W.kind = c.suivant; c.suivant = null; W.k = 0; c.cible = sim.range(...FORCE[W.kind]); c.fin = now + sim.range(110, 260); c.proche = now + 14; }
  } else if (W.k !== c.cible) W.k = W.k < c.cible ? Math.min(c.cible, W.k + dt / FONDU) : Math.max(c.cible, W.k - dt / FONDU);
  // vent : tourne lentement, forcit avec le temps qu'il fait, en rafales
  c.vent += (Math.sin(now * 0.05) * 0.02 + Math.sin(now * 0.013) * 0.01) * dt;
  W.windYaw = c.vent;
  W.wind = Math.min(1, Math.max(0, (0.12 + (VENT[W.kind] - 0.12) * W.k) * (1 + 0.25 * Math.sin(now * 0.7) * Math.sin(now * 0.23))));
  if (W.kind === 'orage' && W.k > 0.55) orage(sim, c, now);
}

/** Éclairs lointains pour l'ambiance ; de temps en temps, la foudre vise près du héros, avec un cercle pour l'éviter. */
function orage(sim: SimApi, c: Ciel, now: number) {
  const p = sim.player;
  if (now >= c.lointain) {
    c.lointain = now + sim.range(3, 9) / sim.weather.k;
    const y = sim.rand() * 6.283, d = sim.range(70, 280), x = p.pos.x + Math.sin(y) * d, z = p.pos.z + Math.cos(y) * d;
    sim.emit({ t: 'foudre', pos: { x, y: sim.space.heightAt(x, z), z } });
  }
  if (now < c.proche) return;
  c.proche = now + sim.range(11, 20);
  if (p.dead || sim.world.pois.some((q) => (q.kind === 'village' || q.kind === 'capitale') && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < q.r + 10)) return;
  const y = sim.rand() * 6.283, d = sim.rand() * 6, x = p.pos.x + p.vel.x * 0.8 + Math.sin(y) * d, z = p.pos.z + p.vel.z * 0.8 + Math.cos(y) * d;
  foudroyer(sim, { x, y: sim.space.heightAt(x, z), z });
}
export function foudroyer(sim: SimApi, pos: Vec3) {
  const src = sim.trap?.(sim.state.level, pos.x, pos.z);
  if (!src) return;
  src.yaw = 0;
  sim.telegraph(src, { shape: { k: 'cercle', r: 3 }, pos, delay: 1.3, kind: 'esquive', school: 'foudre', vfx: 'foudre', effects: [{ t: 'degats', coef: 1.8, school: 'foudre' }, { t: 'statut', id: 'electrise' }],
    onFire: () => { sim.emit({ t: 'foudre', pos }); frapperMonstres(sim, pos, 3, 'foudre'); } });
}

registry.systems.push({ name: 'meteo', step: pas });
