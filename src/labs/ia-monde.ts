// Terrain d'essai de l'IA : plaine plate (ou presque) avec quelques rochers, sans rien charger. Sert aux tests et à l'atelier « ia ».
import type { ClassId, PlayerState, Space, Vec3, ZoneId } from '../sim/types';
import type { Poi, SpawnArea, WorldData } from '../world/types';

export interface Rocher { x: number; z: number; r: number }
export function mondePlat(o: { rochers?: Rocher[]; spawns?: SpawnArea[]; pois?: Poi[]; zone?: ZoneId; routes?: [number, number][]; taille?: number } = {}): WorldData {
  const R = o.rochers ?? [], u8 = new Uint8Array(4);
  const ray = (a: Vec3, d: Vec3, max: number) => {
    let m = max;
    for (const q of R) { const x = q.x - a.x, z = q.z - a.z, t = x * d.x + z * d.z, h2 = x * x + z * z - t * t; if (t > 0 && h2 < q.r * q.r) m = Math.min(m, Math.max(0, t - Math.sqrt(q.r * q.r - h2))); }
    return m;
  };
  const espace: Space = {
    id: 'monde', heightAt: () => 0, waterAt: () => -Infinity, ray,
    collide(p, r) { let t = false; for (const q of R) { const x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z) || 0.01, k = q.r + r; if (d < k) { p.x = q.x + (x / d) * k; p.z = q.z + (z / d) * k; t = true; } } return t; },
    sight(a, b) { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l < 0.1 || ray(a, { x: x / l, y: 0, z: z / l }, l) >= l - 0.01; },
  };
  return { ...espace, size: o.taille ?? 6144, heights: new Float32Array(4), n: 2, normalAt: () => ({ x: 0, y: 1, z: 0 }), biomeAt: () => ({ prairie: 1 }), splatA: u8, splatB: u8, n2: 1,
    zoneAt: () => o.zone ?? 'valdore', roadAt: () => 0, pois: o.pois ?? [], settlements: [], spawns: o.spawns ?? [], roads: o.routes ? [{ pts: o.routes, w: 4 }] : [], scatter: () => [], collidersNear: () => [] };
}
export const joueur = (level = 10, cls: ClassId = 'guerrier'): PlayerState => ({
  name: 'Essai', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '#000', eyes: '#000' }, level, xp: 0, gold: 500, bag: [], bagSize: 30, equip: {}, transmo: {}, looks: [], consumables: {}, talents: {},
  bar: ['', '', '', ''], quests: {}, tracked: null, discovered: [], waypoints: [], opened: [], mounts: { cheval: null, dragon: null, looks: [] }, codex: {}, bosses: {}, faille: 1, pity: { rare: 0, ultra: 0, legendaire: 0 },
  pos: { x: 0, y: 0, z: 0 }, yaw: 0, time: 600, playtime: 0, stats: {},
});
