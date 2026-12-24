// Inventaire, équipement, forge, apparences. Fonctions pures sur PlayerState ; le système « butin » les branche sur sim.cmd.
import { CONSUMABLES } from '../data/consumables';
import { CLASS_GEAR, goldUnit, isArmorSlot, ARMORS, makeLook, rarityRank, RARITY_LABEL, SET_BY_ID, SETS, SLOTS, TWO_HAND, TWO_HAND_POWER, type SetDef } from '../data/items';
import { POWERS } from '../data/powers';
import { armorReduction, basePower, heroHp, MAX_LEVEL, ZERO } from './curves';
import type { ClassId, CmdResult, Item, ItemLook, PlayerState, Rarity, Slot, StatKey, Stats, TalentEffect } from './types';

export const UPGRADE_MAX = 10;
const UPGRADE_STEP = 0.04, UPGRADED: StatKey[] = ['puissance', 'vie', 'armure'];
const ok: CmdResult = { ok: true };
export const no = (why: string): CmdResult => ({ ok: false, why });
const r1 = (x: number) => Math.round(x * 10) / 10;

// ───────────── Statistiques
/** Statistiques réelles d'un objet : +4 % de puissance, vie et armure par niveau de forge. */
export function itemStats(it: Item): Partial<Stats> {
  const o = { ...it.stats };
  for (const k of UPGRADED) if (o[k]) o[k] = k === 'puissance' ? r1(o[k]! * (1 + UPGRADE_STEP * it.upgrade)) : Math.round(o[k]! * (1 + UPGRADE_STEP * it.upgrade));
  return o;
}
/** Une classe sans main gauche tient son arme à une main à deux paumes : elle en tire autant qu'une arme lourde. */
const gripBonus = (cls: ClassId, it: Item) => (it.weapon && !TWO_HAND.has(it.weapon) && !CLASS_GEAR[cls].offhands.length ? TWO_HAND_POWER / 0.28 : 1);

/** Somme des statistiques de l'équipement porté, forge comprise. S'ajoute à la base de niveau. */
export function gearStats(st: PlayerState): Partial<Stats> {
  const o: Partial<Stats> = {};
  for (const s of SLOTS) {
    const it = st.equip[s]; if (!it) continue;
    const x = itemStats(it), grip = gripBonus(st.cls, it);
    for (const k in x) o[k as StatKey] = (o[k as StatKey] ?? 0) + x[k as StatKey]! * (k === 'puissance' ? grip : 1);
  }
  return o;
}
/** Nombre de pièces portées par ensemble. */
export function setCounts(st: PlayerState): Record<string, number> {
  const n: Record<string, number> = {};
  for (const s of SLOTS) { const id = st.equip[s]?.set; if (id) n[id] = (n[id] ?? 0) + 1; }
  return n;
}
/** Ensembles portés et paliers atteints, pour l'interface. */
export const activeSets = (st: PlayerState): { set: SetDef; pieces: number }[] => { const n = setCounts(st); return SETS.filter((s) => n[s.id]).map((set) => ({ set, pieces: n[set.id] })); };
/** Effets des pouvoirs et des ensembles portés : mêmes types que les talents, rang 1. */
export function gearEffects(st: PlayerState): TalentEffect[] {
  const out: TalentEffect[] = [];
  for (const s of SLOTS) { const p = st.equip[s]?.power; if (p && POWERS[p]) out.push(...POWERS[p].effects); }
  for (const { set, pieces } of activeSets(st)) { if (pieces >= 2) out.push(...set.two.effects); if (pieces >= 4) out.push(...set.four.effects); }
  return out;
}

// ───────────── Comparaison
/** Indices de dégâts et de survie d'un héros, hors talents : servent aux flèches vertes et rouges. */
export function heroIndex(st: PlayerState): { degats: number; survie: number } {
  const g = gearStats(st), v = (k: StatKey) => ZERO[k] + (g[k] ?? 0);
  return {
    degats: (basePower(st.level) + v('puissance')) * (1 + (Math.min(100, v('critique')) / 100) * (v('degatsCrit') / 100)) * (1 + v('hate') / 100),
    survie: (heroHp(st.level) * 0.6 + v('vie')) / (1 - armorReduction(v('armure'), st.level)) / (1 - v('reduction') / 100),
  };
}
/** Place où irait l'objet : l'anneau vide, sinon le moins bon des deux. */
export function targetSlot(st: PlayerState, it: Item): Slot {
  if (it.slot !== 'anneau1' && it.slot !== 'anneau2') return it.slot;
  const a = st.equip.anneau1, b = st.equip.anneau2;
  if (it.power && a?.power === it.power) return 'anneau1';
  if (it.power && b?.power === it.power) return 'anneau2';
  if (!a) return 'anneau1';
  if (!b) return 'anneau2';
  return (a.stats.puissance ?? 0) * (1 + a.upgrade * UPGRADE_STEP) <= (b.stats.puissance ?? 0) * (1 + b.upgrade * UPGRADE_STEP) ? 'anneau1' : 'anneau2';
}
export interface Comparison { slot: Slot; current: Item | null; also: Item | null; stats: { stat: StatKey; diff: number }[]; degats: number; survie: number }
/** Ce que change le fait de porter l'objet : écart par statistique, dégâts et survie en %. also = main gauche rangée par une arme à deux mains. */
export function compare(st: PlayerState, it: Item, slot = targetSlot(st, it)): Comparison {
  const next: PlayerState = { ...st, equip: { ...st.equip, [slot]: it } };
  const also = slot === 'arme' && it.weapon && TWO_HAND.has(it.weapon) ? st.equip.gauche ?? null : null;
  if (also) delete next.equip.gauche;
  const a = gearStats(st), b = gearStats(next), ia = heroIndex(st), ib = heroIndex(next);
  const stats = (Object.keys(ZERO) as StatKey[]).map((stat) => ({ stat, diff: r1((b[stat] ?? 0) - (a[stat] ?? 0)) })).filter((x) => x.diff);
  return { slot, current: st.equip[slot] ?? null, also, stats, degats: r1((ib.degats / ia.degats - 1) * 100), survie: r1((ib.survie / ia.survie - 1) * 100) };
}

// ───────────── Équiper
/** Raison pour laquelle le héros ne peut pas porter cet objet, ou ok. */
export function canEquip(st: PlayerState, it: Item, slot: Slot = targetSlot(st, it)): CmdResult {
  const g = CLASS_GEAR[st.cls], ring = (s: Slot) => s === 'anneau1' || s === 'anneau2';
  if (slot !== it.slot && !(ring(slot) && ring(it.slot))) return no('Cet objet ne va pas à cet emplacement.');
  if (it.reqLevel > st.level) return no(`Niveau ${it.reqLevel} requis.`);
  if (it.classes && !it.classes.includes(st.cls)) return no('Votre classe ne peut pas porter cet objet.');
  if (it.armor && ARMORS.indexOf(it.armor) > ARMORS.indexOf(g.armor)) return no('Cette armure est trop lourde pour votre classe.');
  if (it.weapon && !g.weapons.includes(it.weapon)) return no('Votre classe ne manie pas cette arme.');
  if (it.offhand && !g.offhands.includes(it.offhand)) return no('Votre classe ne sait pas s’en servir.');
  if (slot === 'gauche') { const w = st.equip.arme?.weapon; if (w && TWO_HAND.has(w)) return no('Votre arme se tient à deux mains.'); }
  if (it.power && SLOTS.some((s) => s !== slot && st.equip[s]?.power === it.power)) return no('Ce pouvoir est unique : un seul exemplaire à la fois.');
  return ok;
}
export const bagFree = (st: PlayerState) => st.bagSize - st.bag.length;

export function equip(st: PlayerState, uid: string, want?: Slot): CmdResult {
  const i = st.bag.findIndex((x) => x.uid === uid); if (i < 0) return no('Objet introuvable.');
  const it = st.bag[i], slot = want ?? targetSlot(st, it), can = canEquip(st, it, slot);
  if (!can.ok) return can;
  const old = st.equip[slot], left = slot === 'arme' && TWO_HAND.has(it.weapon!) ? st.equip.gauche : undefined;
  if (old && left && bagFree(st) < 1) return no('Sac plein : il faut une place pour ranger la main gauche.');
  if (old) st.bag[i] = old; else st.bag.splice(i, 1);
  if (left) { delete st.equip.gauche; st.bag.push(left); }
  st.equip[slot] = it;
  // l'apparence choisie pour l'ancienne arme ne convient plus si le type change
  const t = st.transmo[slot]; if (t && !lookFits(it, slot, t)) delete st.transmo[slot];
  unlockLook(st, it);
  return ok;
}
export function unequip(st: PlayerState, slot: Slot): CmdResult {
  const it = st.equip[slot]; if (!it) return no('Rien à retirer ici.');
  if (slot === 'arme') return no('On ne part pas les mains vides : équipez une autre arme.');
  if (bagFree(st) < 1) return no('Sac plein.');
  delete st.equip[slot]; st.bag.push(it);
  return ok;
}
/** Range un objet dans le sac et débloque son apparence. */
export function give(st: PlayerState, it: Item): boolean {
  if (bagFree(st) < 1) return false;
  st.bag.push(it); unlockLook(st, it);
  return true;
}
export function addConsumable(st: PlayerState, id: string, n: number) { st.consumables[id] = Math.min(CONSUMABLES[id]?.stack ?? 99, (st.consumables[id] ?? 0) + n); }

// ───────────── Forge
/** Coût du prochain niveau. À partir de +6, la forge demande aussi des éclats d'ambre. */
export function upgradeCost(it: Item): { gold: number; shards: number } | null {
  if (it.upgrade >= UPGRADE_MAX) return null;
  const n = it.upgrade + 1, big = it.slot === 'arme' || it.slot === 'torse' ? 1.6 : 1;
  return { gold: Math.round(goldUnit(it.ilvl) * 2.2 * n ** 1.55 * (0.7 + 0.25 * rarityRank(it.rarity)) * big), shards: n < 6 ? 0 : n - 5 };
}
const findItem = (st: PlayerState, uid: string) => st.bag.find((x) => x.uid === uid) ?? SLOTS.map((s) => st.equip[s]).find((x) => x?.uid === uid);
export function upgrade(st: PlayerState, uid: string): CmdResult {
  const it = findItem(st, uid); if (!it) return no('Objet introuvable.');
  const c = upgradeCost(it); if (!c) return no('Cet objet est déjà à +10.');
  if (st.gold < c.gold) return no('Pas assez d’or.');
  if ((st.consumables.eclat_ambre ?? 0) < c.shards) return no(`Il faut ${c.shards} éclat${c.shards > 1 ? 's' : ''} d’ambre.`);
  st.gold -= c.gold; if (c.shards) st.consumables.eclat_ambre -= c.shards;
  it.upgrade++; it.value = Math.round(it.value + c.gold * 0.25);
  return ok;
}

// ───────────── Vente
/** Rebut : jusqu'à cette rareté, jamais un objet verrouillé, amélioré, d'ensemble ou à pouvoir. */
export const junk = (st: PlayerState, max: Rarity) => st.bag.filter((it) => rarityRank(it.rarity) <= rarityRank(max) && !it.verrou && !it.power && !it.set && !it.upgrade);
/** Retire l'objet du sac et paie. */
export function sell(st: PlayerState, uid: string): Item | null {
  const i = st.bag.findIndex((x) => x.uid === uid); if (i < 0) return null;
  const [it] = st.bag.splice(i, 1); st.gold += it.value;
  return it;
}

// ───────────── Apparences
const UNIQUE_LOOKS = new Map<string, ItemLook>();
/** Apparences des objets uniques : même teinte et même lueur une fois transmogrifiées. */
export const registerUniqueLook = (l: ItemLook) => { if (!UNIQUE_LOOKS.has(l.model)) UNIQUE_LOOKS.set(l.model, l); };
const HAS_LOOK = (it: Item) => !!(it.weapon || it.offhand || it.armor || it.slot === 'cape');
export function unlockLook(st: PlayerState, it: Item) { if (HAS_LOOK(it) && !st.looks.includes(it.look.model)) st.looks.push(it.look.model); }
/** L'apparence convient-elle à l'objet porté ? Même emplacement, même type d'arme ; pour l'armure, tout type que la classe peut porter. */
export function lookFits(it: Item, slot: Slot, model: string): boolean {
  if (it.weapon) return new RegExp(`^${it.weapon}_(\\d|leg)`).test(model);
  if (it.offhand) return new RegExp(`^${it.offhand}_(\\d|leg)`).test(model);
  if (slot === 'cape') return model.startsWith('cape_');
  return isArmorSlot(slot) && ARMORS.includes(model.split('_')[0] as (typeof ARMORS)[number]) && model.endsWith(`_${slot}`);
}
/** Apparences débloquées utilisables à cet emplacement. */
export const looksFor = (st: PlayerState, slot: Slot): string[] => {
  const it = st.equip[slot]; if (!it) return [];
  const max = ARMORS.indexOf(CLASS_GEAR[st.cls].armor);
  return st.looks.filter((m) => lookFits(it, slot, m) && (!it.armor || ARMORS.indexOf(m.split('_')[0] as (typeof ARMORS)[number]) <= max));
};
export const transmoCost = (st: PlayerState) => Math.round(goldUnit(st.level) * 6);
export function transmo(st: PlayerState, slot: Slot, model: string | null): CmdResult {
  if (!st.equip[slot]) return no('Rien n’est équipé ici.');
  if (model === null) { delete st.transmo[slot]; return ok; }
  if (!looksFor(st, slot).includes(model)) return no('Apparence non débloquée ou inadaptée.');
  if (st.transmo[slot] === model) return ok;
  const cost = transmoCost(st); if (st.gold < cost) return no('Pas assez d’or.');
  st.gold -= cost; st.transmo[slot] = model;
  return ok;
}
/** Ce que la vue affiche à cet emplacement : objet ou transmogrification, avec la lueur gagnée à la forge (dès +8). */
export function visibleLook(st: PlayerState, slot: Slot): ItemLook | null {
  const it = st.equip[slot]; if (!it) return null;
  const t = st.transmo[slot], base = t && t !== it.look.model ? UNIQUE_LOOKS.get(t) ?? makeLook(t, it.look.tint ?? ['#7d7466', '#c9963f']) : it.look;
  return base.glow || it.upgrade < 8 ? base : { ...base, glow: it.upgrade >= 10 ? '#ffd97a' : '#c9963f' };
}

// ───────────── Consommables
export function useConsumable(st: PlayerState, id: string): CmdResult {
  const c = CONSUMABLES[id];
  if (!c || !c.effects.length) return no('Cela ne se boit pas.');
  if (!(st.consumables[id] > 0)) return no('Vous n’en avez plus.');
  st.consumables[id]--;
  return ok;
}

/** Texte d'une ligne de rareté : « Rare · niveau 12 · requiert 7 ». */
export const itemLine = (it: Item) => `${RARITY_LABEL[it.rarity]} · niveau d’objet ${it.ilvl}${it.reqLevel > 1 ? ` · requiert le niveau ${Math.min(MAX_LEVEL, it.reqLevel)}` : ''}`;
export const setOf = (it: Item): SetDef | undefined => (it.set ? SET_BY_ID[it.set] : undefined);
