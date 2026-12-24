// Sauvegarde : trois emplacements, chacun avec sa copie de secours, format versionné, somme de contrôle, export et import en fichier.
import { CLASSES } from '../data/classes';
import { CONSUMABLES } from '../data/consumables';
import { RARITIES, SETS, SLOTS } from '../data/items';
import { POWERS } from '../data/powers';
import { objectiveCount, QUESTS } from '../data/quests';
import { MAX_LEVEL, xpToNext } from './curves';
import { newState } from './progress';
import type { Item, PlayerState, Slot } from './types';

export const VERSION = 1, SAVE_SLOTS = [1, 2, 3] as const;
export type SaveSlot = (typeof SAVE_SLOTS)[number];
/** localStorage, ou un objet équivalent dans les tests. */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface File_ { format: 'ambrelune'; v: number; saved: number; check: string; state: PlayerState }
export type Loaded = { ok: true; state: PlayerState; saved: number; rescued?: boolean } | { ok: false; why: string };

/** Passage d'une version à la suivante : MIGRATIONS[n] transforme un état de version n en version n + 1. */
type Raw = Record<string, any>;
export const MIGRATIONS: Record<number, (s: Raw) => Raw> = {
  // version 0 : prototype sans boutique, sans apparences ni protection contre la malchance
  0: (s) => ({ ...s, looks: s.looks ?? [], transmo: s.transmo ?? {}, pity: s.pity ?? { rare: 0, ultra: 0, legendaire: 0 }, mounts: { looks: [], cheval: null, dragon: null, ...s.mounts } }),
};

/** FNV-1a 32 bits : détecte un fichier tronqué ou abîmé (ce n'est pas une protection contre la triche). */
export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function pack(state: PlayerState, saved = Date.now()): string {
  const s = JSON.stringify(state);
  return `{"format":"ambrelune","v":${VERSION},"saved":${saved},"check":"${checksum(s)}","state":${s}}`;
}
export function unpack(text: string | null | undefined): Loaded {
  if (!text) return { ok: false, why: 'Emplacement vide.' };
  let f: File_;
  try { f = JSON.parse(text); } catch { return { ok: false, why: 'Sauvegarde illisible : le fichier est abîmé.' }; }
  if (!f || f.format !== 'ambrelune' || !f.state || typeof f.state !== 'object' || !Number.isInteger(f.v)) return { ok: false, why: 'Ce fichier n’est pas une sauvegarde des Marches d’Ambrelune.' };
  if (f.v > VERSION) return { ok: false, why: 'Cette sauvegarde vient d’une version plus récente du jeu.' };
  if (f.check !== checksum(JSON.stringify(f.state))) return { ok: false, why: 'Sauvegarde abîmée : la somme de contrôle ne correspond pas.' };
  let state: PlayerState | null = null;
  try {
    // un fichier importé vient de n'importe où : aucun balisage ne doit atteindre l'interface
    let s: Raw = JSON.parse(JSON.stringify(f.state), (_, v) => (typeof v === 'string' ? v.replace(/[<>"`]/g, '') : v));
    for (let v = f.v; v < VERSION; v++) s = MIGRATIONS[v](s);
    state = repair(s);
  } catch { /* contenu impossible à convertir : traité comme incomplet */ }
  return state ? { ok: true, state, saved: Number(f.saved) || 0 } : { ok: false, why: 'Sauvegarde incomplète : le héros est introuvable.' };
}

// ───────────── Remise en état : tout ce qui manque ou déraille reprend une valeur sûre
const num = (x: unknown, d: number, min = -Infinity, max = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : d);
const obj = (x: unknown): Raw => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Raw) : {});
const strings = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((s): s is string => typeof s === 'string'))] : []);
const numbers = (x: unknown) => Object.fromEntries(Object.entries(obj(x)).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) as Record<string, number>;

/** « constructor » et compagnie ne sont pas des identifiants du jeu. */
const own = <T>(t: Record<string, T>, id: unknown): T | undefined => (typeof id === 'string' && Object.hasOwn(t, id) ? t[id] : undefined);

function item(x: unknown): Item | null {
  const i = obj(x);
  if (typeof i.uid !== 'string' || typeof i.name !== 'string' || !SLOTS.includes(i.slot) || !RARITIES.includes(i.rarity) || typeof i.look?.model !== 'string') return null;
  const it = { ...i, ilvl: num(i.ilvl, 1, 1, 60), reqLevel: num(i.reqLevel, 1, 1, MAX_LEVEL), upgrade: Math.round(num(i.upgrade, 0, 0, 10)), value: num(i.value, 1, 0), stats: numbers(i.stats) } as Item;
  if (it.power && !own(POWERS, it.power)) delete it.power;                    // pouvoir retiré du jeu : l'objet reste, sans lui
  if (it.set && !SETS.some((s) => s.id === it.set)) delete it.set;
  return it;
}
export function repair(raw: Raw): PlayerState | null {
  const cls = own(CLASSES, raw.cls);
  if (!cls || typeof raw.name !== 'string') return null;
  const base = newState({ name: raw.name.slice(0, 24) || 'Sans-Nom', cls: raw.cls, race: ['humain', 'elfe', 'orque'].includes(raw.race) ? raw.race : 'humain', sex: raw.sex === 'm' ? 'm' : 'f', look: { skin: 0, hair: 0, hairColor: '#6b4a2f', eyes: '#5a7a6a', ...obj(raw.look) } }, 1);
  const uids = new Set<string>(), unique = (i: Item | null): i is Item => !!i && !uids.has(i.uid) && !!uids.add(i.uid);
  const equip: PlayerState['equip'] = {}, homeOf = (s: Slot) => (s === 'anneau2' ? 'anneau1' : s);
  for (const s of SLOTS) { const it = item(obj(raw.equip)[s]); if (unique(it) && homeOf(it.slot) === homeOf(s)) equip[s] = it; }
  if (!equip.arme) equip.arme = base.equip.arme;                         // un héros a toujours une arme
  const level = Math.round(num(raw.level, 1, 1, MAX_LEVEL)), pos = obj(raw.pos), m = obj(raw.mounts), known = new Set([...cls.abilities, cls.ult].map((a) => a.id));
  const talents: Record<string, number> = {}; let points = level - 1;
  for (const t of cls.talents) { const r = Math.min(points, t.maxRank, Math.max(0, Math.round(num(obj(raw.talents)[t.id], 0)))); if (r) { talents[t.id] = r; points -= r; } }
  const quests: PlayerState['quests'] = {};
  for (const [id, q] of Object.entries(obj(raw.quests))) {
    const def = own(QUESTS, id), state = obj(q).state; if (!def || !['active', 'prete', 'rendue'].includes(state)) continue;
    quests[id] = { state, counts: def.objectives.map((o, i) => num(obj(q).counts?.[i], 0, 0, objectiveCount(o))) };
    if (state === 'prete' && def.objectives.some((o, i) => quests[id].counts[i] < objectiveCount(o))) quests[id].state = 'active';
  }
  const bar = Array.isArray(raw.bar) && raw.bar.length === 4 && new Set(raw.bar).size === 4 && raw.bar.every((a: string) => known.has(a)) ? (raw.bar as PlayerState['bar']) : base.bar;
  const shop = obj(raw.shop), stock = (Array.isArray(shop.stock) ? shop.stock : []).filter((s: Raw) => (s?.item ? item(s.item) : own(CONSUMABLES, s?.consumable?.id)) && Number.isFinite(s.price));
  return {
    ...base, level, xp: level >= MAX_LEVEL ? 0 : num(raw.xp, 0, 0, xpToNext(level) - 1), gold: Math.round(num(raw.gold, 0, 0, 1e12)),
    bagSize: Math.round(num(raw.bagSize, base.bagSize, base.bagSize, 200)), equip, bag: (Array.isArray(raw.bag) ? raw.bag : []).map(item).filter(unique),
    transmo: Object.fromEntries(Object.entries(obj(raw.transmo)).filter(([s, v]) => SLOTS.includes(s as Slot) && typeof v === 'string')), looks: strings(raw.looks),
    consumables: Object.fromEntries(Object.entries(numbers(raw.consumables)).filter(([id]) => own(CONSUMABLES, id)).map(([id, n]) => [id, Math.round(Math.max(0, Math.min(CONSUMABLES[id].stack, n)))])),
    talents, bar, quests, tracked: typeof raw.tracked === 'string' && quests[raw.tracked] ? raw.tracked : null,
    discovered: strings(raw.discovered), waypoints: strings(raw.waypoints), opened: strings(raw.opened),
    mounts: { cheval: typeof m.cheval === 'string' ? m.cheval : null, dragon: typeof m.dragon === 'string' ? m.dragon : null, looks: strings(m.looks) },
    codex: Object.fromEntries(Object.entries(obj(raw.codex)).filter(([k, c]) => /^\w+$/.test(k) && Number.isFinite(obj(c).kills)).map(([k, c]) => [k, { kills: c.kills, best: ['normal', 'elite', 'rare', 'ultra', 'boss'].includes(c.best) ? c.best : 'normal' }])),
    bosses: Object.fromEntries(Object.entries(obj(raw.bosses)).map(([k, b]) => [k, { kills: num(obj(b).kills, 0, 0), heroic: num(obj(b).heroic, 0, 0), bestUnder: num(obj(b).bestUnder, 0, 0), bestTime: num(obj(b).bestTime, 0, 0) }])),
    faille: Math.round(num(raw.faille, 0, 0, 1e4)), pity: { rare: num(raw.pity?.rare, 0, 0), ultra: num(raw.pity?.ultra, 0, 0), legendaire: num(raw.pity?.legendaire, 0, 0) },
    pos: [pos.x, pos.y, pos.z].every(Number.isFinite) && Math.abs(pos.x) < 3072 && Math.abs(pos.z) < 3072 ? { x: pos.x, y: pos.y, z: pos.z } : base.pos,
    yaw: num(raw.yaw, 0), time: num(raw.time, 480, 0), playtime: num(raw.playtime, 0, 0), stats: numbers(raw.stats),
    ...(stock.length ? { shop: { until: num(shop.until, 0), level: num(shop.level, 0), stock } } : {}),
  };
}

// ───────────── Emplacements
const key = (n: SaveSlot) => `ambrelune.partie.${n}`, spare = (n: SaveSlot) => `${key(n)}.secours`;
/** Écrit puis relit. L'ancienne sauvegarde, si elle est saine, devient la copie de secours. Renvoie une raison en cas d'échec. */
export function saveSlot(n: SaveSlot, state: PlayerState, store: Store = localStorage): { ok: boolean; why?: string } {
  const text = pack(state);
  try {
    const old = store.getItem(key(n));
    if (old && old !== text && unpack(old).ok) store.setItem(spare(n), old);
    store.setItem(key(n), text);
    return store.getItem(key(n)) === text ? { ok: true } : { ok: false, why: 'Le navigateur n’a pas gardé la sauvegarde.' };
  } catch { return { ok: false, why: 'Plus de place dans le navigateur : exportez votre partie en fichier.' }; }
}
/** Charge un emplacement ; s'il est abîmé, la copie de secours prend le relais (rescued). */
export function loadSlot(n: SaveSlot, store: Store = localStorage): Loaded {
  const a = unpack(store.getItem(key(n))); if (a.ok) return a;
  const b = unpack(store.getItem(spare(n)));
  return b.ok ? { ...b, rescued: true } : a;
}
export function deleteSlot(n: SaveSlot, store: Store = localStorage) { store.removeItem(key(n)); store.removeItem(spare(n)); }
export interface SlotInfo { slot: SaveSlot; empty: boolean; damaged?: string; saved?: number; state?: PlayerState }
/** Pour l'écran titre : contenu des trois emplacements. */
export const listSlots = (store: Store = localStorage): SlotInfo[] => SAVE_SLOTS.map((slot) => {
  const l = loadSlot(slot, store);
  return l.ok ? { slot, empty: false, saved: l.saved, state: l.state } : store.getItem(key(slot)) ? { slot, empty: false, damaged: l.why } : { slot, empty: true };
});

// ───────────── Fichier
export const fileName = (st: PlayerState, at = new Date()) => `ambrelune-${st.name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '').toLowerCase() || 'heros'}-niv${st.level}-${at.toISOString().slice(0, 10)}.json`;
/** Télécharge la partie (navigateur). */
export function exportFile(st: PlayerState) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack(st)], { type: 'application/json' }));
  a.href = url; a.download = fileName(st); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Lit un fichier choisi par le joueur. Rien n'est écrit : à l'appelant de choisir l'emplacement, puis saveSlot(). */
export const importFile = async (f: Blob): Promise<Loaded> => (f.size > 8e6 ? { ok: false, why: 'Fichier trop gros pour être une sauvegarde.' } : unpack(await f.text()));
