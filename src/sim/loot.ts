// Fabrication et chute des objets. Le hasard est toujours passé en paramètre (sim.rand) : même graine, même butin.
import { CONSUMABLES } from '../data/consumables';
import { CLASS_GEAR, budget, goldUnit, isArmorSlot, itemName, itemValue, lineValue, makeLook, modelOf, originOf, rarityRank, RARITY_LINES, RARITY_MUL, SECONDARY, setPiece, SETS, SET_SLOTS, tintOf, TRAITS, TWO_HAND, type Kind, type Secondary } from '../data/items';
import { HEROIC_UPGRADE, LOOT, odds, purseOf, SHARDS, type LootSource } from '../data/loot';
import { POWERS, type PowerDef } from '../data/powers';
import { registry, type SimApi } from './api';
import { MAX_LEVEL } from './curves';
import { addConsumable, bagFree, equip, give, no, registerUniqueLook, transmo, unequip, upgrade, useConsumable } from './inventory';
import type { ClassId, CmdResult, Drop, Item, MonsterDef, PlayerState, Rarity, Slot, Vec3 } from './types';

export type Rand = () => number;
const r1 = (x: number) => Math.round(x * 10) / 10;
const pickOf = (rand: Rand) => <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
function weighted<T>(rand: Rand, list: readonly (readonly [T, number])[]): T {
  let x = rand() * list.reduce((s, l) => s + l[1], 0);
  for (const [v, w] of list) if ((x -= w) < 0) return v;
  return list[list.length - 1][0];
}

// ───────────── Objets
/** Modèle d'un objet unique : silhouette épique de son niveau, ou modèle légendaire du type d'arme. */
const uniqueModel = (p: PowerDef, k: Kind, ilvl: number) => (k.weapon ? `${k.weapon}_leg` : modelOf(p.slot, Math.max(ilvl, 21), 'legendaire', k).model);
for (const p of Object.values(POWERS)) if (p.kind.weapon) registerUniqueLook(makeLook(`${p.kind.weapon}_leg`, p.tint, p.glow));

export const canUsePower = (cls: ClassId, p: PowerDef) =>
  (!p.kind.weapon || CLASS_GEAR[cls].weapons.includes(p.kind.weapon)) && (!p.kind.offhand || CLASS_GEAR[cls].offhands.includes(p.kind.offhand));

export interface MakeOpts { cls: ClassId; ilvl: number; rarity: Rarity; slot?: Slot; kind?: Kind; power?: string; set?: string; owned?: PlayerState; source?: string }
export function makeItem(rand: Rand, o: MakeOpts): Item {
  const pick = pickOf(rand), ilvl = Math.max(1, Math.round(o.ilvl)), g = CLASS_GEAR[o.cls];
  let { rarity } = o, slot = o.slot ?? rollSlot(rand, o.cls, o.owned), kind: Kind = o.kind ?? {};

  // légendaire ou relique : c'est le pouvoir qui décide de l'objet
  let p = o.power ? POWERS[o.power] : undefined;
  if (!p && (rarity === 'legendaire' || rarity === 'relique')) p = rollPower(rand, o, rarity);
  if (p) { rarity = p.rarity; slot = p.slot; kind = { ...p.kind }; }
  else if (rarity === 'legendaire' || rarity === 'relique') rarity = 'epique';

  if (slot === 'anneau2') slot = 'anneau1';
  if (slot === 'arme' && !kind.weapon) { const cur = o.owned?.equip.arme?.weapon; kind = { weapon: cur && g.weapons.includes(cur) && rand() < 0.4 ? cur : pick(g.weapons) }; }
  if (slot === 'gauche' && !kind.offhand) kind = { offhand: pick(g.offhands) };
  if (isArmorSlot(slot) && !kind.armor) kind = { armor: g.armor };

  const set = o.set ? SETS.find((s) => s.id === o.set) : !p && rarity === 'epique' ? rollSet(rand, kind, slot, ilvl, o.owned) : undefined;

  // budget principal, ± 8 %
  const b = budget(slot, ilvl, rarity, kind), vary = () => 0.92 + rand() * 0.16;
  const stats: Item['stats'] = {};
  if (b.puissance) stats.puissance = Math.max(0.1, r1(b.puissance * vary()));
  if (b.vie) stats.vie = Math.max(1, Math.round(b.vie * vary()));
  if (b.armure) stats.armure = Math.max(1, Math.round(b.armure * vary()));

  // statistiques secondaires : les deux du caractère, puis au hasard sans doublon
  const fits = (s: Secondary) => !SECONDARY[s].only || SECONDARY[s].only!.includes(slot);
  const trait = p ? p.trait : set ? set.trait : pick(TRAITS.map((t, i) => [t, i] as const).filter(([t]) => t.stats.every(fits)).map(([, i]) => i));
  const lines = RARITY_LINES[rarity] + (slot === 'bijou' && rarity !== 'commun' ? 1 : 0), chosen: Secondary[] = [];
  const all = (Object.keys(SECONDARY) as Secondary[]).filter(fits), wanted = TRAITS[trait].stats.filter(fits);
  while (chosen.length < lines) chosen.push(wanted.length ? wanted.shift()! : pick(all.filter((s) => !chosen.includes(s))));
  const twoHand = !!kind.weapon && TWO_HAND.has(kind.weapon), soft = 1 + (RARITY_MUL[rarity] - 1) * 0.6;
  chosen.forEach((s, i) => { stats[s] = Math.max(0.1, r1(lineValue(s, slot, ilvl, twoHand) * soft * vary() * (i < 2 ? 1.1 : 0.85))); });

  const m = set ? setPiece(set, slot as (typeof SET_SLOTS)[number], ilvl) : modelOf(slot, ilvl, rarity, kind);
  const model = p ? uniqueModel(p, kind, ilvl) : m.model;
  return {
    uid: Math.floor(rand() * 2 ** 32).toString(36) + Math.floor(rand() * 2 ** 32).toString(36),
    base: p ? `unique:${p.id}` : set ? `ensemble:${set.id}` : model,
    name: p ? p.name : set ? m.name : itemName(slot, ilvl, rarity, kind, trait, pick),
    slot, rarity, ilvl, reqLevel: Math.max(1, Math.min(MAX_LEVEL, ilvl - 5)), ...kind, stats, upgrade: 0,
    look: p ? makeLook(model, p.tint, p.glow) : set ? makeLook(model, set.tint, set.glow) : makeLook(model, tintOf(pick(originOf(ilvl).tints), rarity)),
    value: itemValue(slot, ilvl, rarity), ...(p ? { power: p.id, flavor: p.flavor } : {}), ...(set ? { set: set.id, flavor: set.flavor } : {}),
  };
}
/** Un tirage sur trois vise l'un des quatre emplacements les plus faibles du héros. */
function rollSlot(rand: Rand, cls: ClassId, st?: PlayerState): Slot {
  const list: [Slot, number][] = [['arme', 1.8], ['gauche', CLASS_GEAR[cls].offhands.length ? 1 : 0], ['anneau1', 1.4]];
  for (const s of ['tete', 'cou', 'epaules', 'cape', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds', 'bijou'] as Slot[]) list.push([s, 1]);
  if (st && rand() < 0.34) {
    const rank = (s: Slot) => { const it = st.equip[s]; return it ? it.ilvl * RARITY_MUL[it.rarity] : -1; };
    const open = list.filter(([s, w]) => w > 0 && !(s === 'gauche' && st.equip.arme?.weapon && TWO_HAND.has(st.equip.arme.weapon)));
    return pickOf(rand)(open.map((l) => l[0]).sort((a, b) => rank(a) - rank(b)).slice(0, 4));
  }
  return weighted(rand, list);
}
/** Un boss lâche six fois plus souvent ses propres trésors ; un pouvoir déjà possédé est trois fois plus rare. */
function rollPower(rand: Rand, o: MakeOpts, rarity: Rarity): PowerDef | undefined {
  const has = new Set([...(o.owned?.bag ?? []), ...Object.values(o.owned?.equip ?? {})].map((i) => i?.power));
  const list = Object.values(POWERS).filter((p) => p.rarity === rarity && canUsePower(o.cls, p) && (!o.slot || p.slot === o.slot))
    .map((p) => [p, (o.source && p.source === o.source ? 6 : 1) * (has.has(p.id) ? 0.33 : 1)] as const);
  return list.length ? weighted(rand, list) : undefined;
}
/** 40 % des armures épiques sont des pièces d'ensemble ; un ensemble commencé revient plus souvent, une pièce déjà portée moins. */
function rollSet(rand: Rand, k: Kind, slot: Slot, ilvl: number, st?: PlayerState) {
  if (!k.armor || !(SET_SLOTS as readonly Slot[]).includes(slot) || rand() > 0.4) return undefined;
  const list = SETS.filter((s) => s.armor === k.armor && s.from <= ilvl).map((s) => [s, 1 + 2 * Math.min(2, Object.values(st?.equip ?? {}).filter((i) => i?.set === s.id && i.slot !== slot).length)] as const);
  return list.length ? weighted(rand, list) : undefined;
}

// ───────────── Tirages
export interface LootResult { items: Item[]; gold: number; consumables: { id: string; n: number }[] }
export interface LootOpts { state: PlayerState; level: number; family?: string; luck?: number; heroic?: boolean; boss?: string }
export function rollLoot(rand: Rand, source: LootSource, o: LootOpts): LootResult {
  const st = o.state, out: LootResult = { items: [], gold: 0, consumables: [] };
  const bonus = { normal: 0, elite: 0, rare: 1, ultra: 2, boss: 1, premiere: 2, coffre: 0, grand_coffre: 1 }[source];
  for (const r of LOOT[source]) {
    if (rand() * 100 >= r.chance) continue;
    const w = odds(r, o.luck, st.pity.legendaire);
    let rarity = weighted(rand, Object.entries(w) as [Rarity, number][]);
    if (o.heroic && rarity === 'rare' && rand() * 100 < HEROIC_UPGRADE) rarity = 'epique';
    const it = makeItem(rand, { cls: st.cls, ilvl: o.level + bonus + (o.heroic ? 2 : 0) + (rand() < 0.3 ? 1 : 0), rarity, owned: st, source: o.boss });
    // seules les sources qui peuvent donner un légendaire font avancer la protection
    if (it.power) st.pity.legendaire = 0; else if (r.rarity.legendaire > 0) st.pity.legendaire++;
    out.items.push(it);
  }
  if (source === 'premiere') return out;
  const u = goldUnit(o.level), chest = source === 'coffre' || source === 'grand_coffre', purse = purseOf(o.family ?? '');
  const mul = { normal: 1, elite: 3, rare: 6, ultra: 20, boss: 24, coffre: 6, grand_coffre: 14 }[source];
  if (chest || source !== 'normal' || rand() * 100 < purse.gold) out.gold = Math.max(1, Math.round(u * mul * (chest || source === 'boss' ? 1 : purse.mul) * (0.75 + rand() * 0.5)));
  const [pct, max] = SHARDS[source];
  if (rand() * 100 < pct) out.consumables.push({ id: 'eclat_ambre', n: 1 + Math.floor(rand() * max) });
  if (chest || source === 'boss') out.consumables.push({ id: 'potion_vie', n: source === 'coffre' ? 1 : 2 });
  else for (const [id, chance] of purse.pockets) if (rand() * 100 < chance * (source === 'normal' ? 1 : 2.5)) out.consumables.push({ id, n: 1 });
  return out;
}

// ───────────── Butin au sol
let dropSeq = 1;
const drops = (sim: SimApi) => (sim.drops ??= []);
/** Pose un butin près de pos, en éventail, sur le sol. */
export function dropAt(sim: SimApi, pos: Vec3, what: Omit<Drop, 'id' | 'pos' | 'at'>, spread = 1.4): Drop {
  const a = sim.rand() * Math.PI * 2, r = spread * (0.35 + 0.65 * sim.rand()), p = { x: pos.x + Math.sin(a) * r, y: pos.y, z: pos.z + Math.cos(a) * r };
  sim.space.collide(p, 0.3, 0.5); p.y = sim.space.heightAt(p.x, p.z);
  const d: Drop = { id: dropSeq++, pos: p, at: sim.time, ...what };
  drops(sim).push(d); sim.emit({ t: 'butin', drop: d });
  return d;
}
export function spill(sim: SimApi, pos: Vec3, r: LootResult) {
  if (r.gold) dropAt(sim, pos, { gold: r.gold });
  for (const c of r.consumables) dropAt(sim, pos, { consumable: c });
  for (const item of r.items) dropAt(sim, pos, { item }, 2);
}
/** Ramasse un butin. Renvoie faux si le sac est plein. */
export function take(sim: SimApi, d: Drop): boolean {
  const st = sim.state;
  if (d.item && !give(st, d.item)) { sim.emit({ t: 'refus', why: 'Sac plein' }); return false; }
  if (d.gold) { st.gold += d.gold; sim.emit({ t: 'or', amount: d.gold, pos: d.pos }); }
  if (d.consumable) addConsumable(st, d.consumable.id, d.consumable.n);
  if (d.item) st.stats.objets = (st.stats.objets ?? 0) + 1;
  const l = drops(sim), i = l.indexOf(d); if (i >= 0) l.splice(i, 1);
  sim.emit({ t: 'ramasse', drop: d });
  return true;
}
const LIFETIME = 300, REACH = 2.4, TAKE = 3.2;
/** On ne perd jamais un bel objet en changeant de lieu : or, fioles et objets épiques ou mieux sont ramassés au départ, s'il reste de la place. */
function rescue(sim: SimApi) {
  for (const d of [...drops(sim)]) if (d.gold || d.consumable || (d.item && rarityRank(d.item.rarity) >= 3 && bagFree(sim.state) > 0)) take(sim, d);
}

const monster = (id: string): MonsterDef | undefined => registry.data.monsters[id];
/** « boss_grolk » ou « grolk » → « grolk ». */
export const bossKey = (id: string) => id.replace(/^boss_/, '');

registry.systems.push({
  name: 'butin',
  step(sim) {
    const l = sim.drops; if (!l?.length || sim.player.dead) return;
    const p = sim.player.pos;
    for (let i = l.length - 1; i >= 0; i--) {
      const d = l[i], near = (d.pos.x - p.x) ** 2 + (d.pos.z - p.z) ** 2 < REACH * REACH && Math.abs(d.pos.y - p.y) < 3;
      if (near && !d.item && sim.time - d.at > 0.6) take(sim, d);
      else if (sim.time - d.at > LIFETIME && !d.quest) l.splice(i, 1);
    }
  },
  onEvent(sim, e) {
    if (e.t === 'mort' && e.killer === sim.player.id) {
      const a = sim.actors.get(e.id), def = a && monster(a.defId);
      if (!a || !def || a.ownerId || a.faction !== 'ennemi' || (def as { inerte?: boolean }).inerte) return;
      const o: LootOpts = { state: sim.state, level: a.level, family: def.loot, luck: sim.player.stats.chance, heroic: sim.heroic, boss: a.rank === 'boss' ? bossKey(a.defId) : undefined };
      const r = rollLoot(sim.rand.bind(sim), a.rank, o);
      if (a.rank === 'boss' && !(sim.state.stats[`premiere_${o.boss}`] > 0)) { sim.state.stats[`premiere_${o.boss}`] = 1; r.items.unshift(...rollLoot(sim.rand.bind(sim), 'premiere', o).items); }
      spill(sim, a.pos, r);
    }
    if (e.t === 'coffre') {
      const d = sim.dungeon, big = !!d?.chests.find((c) => c.id === e.id)?.big, L = d ? d.level : Math.max(1, sim.state.level);
      spill(sim, e.pos, rollLoot(sim.rand.bind(sim), big ? 'grand_coffre' : 'coffre', { state: sim.state, level: L, luck: sim.player.stats.chance, heroic: sim.heroic }));
    }
  },
  interact(sim, id, kind) {
    if (kind === 'donjon' || kind === 'sortie') rescue(sim);
    if (kind !== 'butin') return false;
    const d = sim.drops?.find((x) => String(x.id) === id);
    return !!d && take(sim, d);
  },
  offers(sim) {
    let best: Drop | null = null, bd = TAKE;
    for (const d of sim.drops ?? []) if (d.item) { const x = Math.hypot(d.pos.x - sim.player.pos.x, d.pos.z - sim.player.pos.z); if (x < bd) { bd = x; best = d; } }
    return best && { kind: 'butin', id: String(best.id), label: best.item!.name, d: bd };
  },
  cmd(sim, c): CmdResult | undefined {
    const st = sim.state;
    const changed = (r: CmdResult) => { if (r.ok) sim.recompute(sim.player); return r; };
    switch (c.t) {
      case 'entrer': case 'sortir': case 'voyager': rescue(sim); return undefined;
      case 'equiper': return sim.player.combatUntil > sim.time && st.bag.find((i) => i.uid === c.uid)?.slot !== 'arme' ? no('Pas en plein combat : seule l’arme se change.') : changed(equip(st, c.uid, c.slot));
      case 'desequiper': return sim.player.combatUntil > sim.time ? no('Pas en plein combat.') : changed(unequip(st, c.slot));
      case 'jeter': { const i = st.bag.findIndex((x) => x.uid === c.uid); if (i < 0) return no('Objet introuvable.'); st.bag.splice(i, 1); return { ok: true }; }
      case 'ameliorer': return changed(upgrade(st, c.uid));
      case 'transmo': return transmo(st, c.slot, c.model);
      case 'consommer': {
        if (sim.player.dead) return no('Trop tard.');
        const def = CONSUMABLES[c.id], cd = sim.player.cds.get(c.id);
        if (cd && cd.ready > sim.time) return no('Pas encore prêt.');
        const r = useConsumable(st, c.id);
        if (r.ok) { sim.player.cds.set(c.id, { ready: sim.time + def.cd, charges: 0 }); sim.playAnim(sim.player, 'boit', 0.8); sim.apply(sim.player, sim.player, def.effects); }
        return r;
      }
    }
    return undefined;
  },
});
