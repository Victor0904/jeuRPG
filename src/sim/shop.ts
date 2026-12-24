// Marchand : le même étal chez tous les marchands, renouvelé avec le temps de jeu et le niveau. Rachat des dernières ventes.
import { CONSUMABLES } from '../data/consumables';
import { goldUnit, rarityRank } from '../data/items';
import { registry } from './api';
import { MAX_LEVEL } from './curves';
import { addConsumable, bagFree, give, junk, no, sell } from './inventory';
import { makeItem, type Rand } from './loot';
import type { Item, PlayerState, Rarity } from './types';

/** Répartition des raretés sur l'étal (%), affichée par le Codex. */
export const SHOP_ODDS: [Rarity, number][] = [['commun', 10], ['inhabituel', 47], ['rare', 36], ['epique', 7]];
export const SHOP_REFRESH = 720, SHOP_ITEMS = 8, BUYBACK = 6;
const MARKUP = 5;
/** Ce que le marchand a toujours, par niveau d'accès. */
const SHELF: [id: string, n: number, from: number][] = [['potion_vie', 1, 1], ['potion_vie', 5, 1], ['potion_esprit', 1, 3], ['elixir_forge', 1, 6], ['elixir_pierre', 1, 6], ['elixir_vent', 1, 6], ['eclat_ambre', 1, 10]];

type Shop = NonNullable<PlayerState['shop']>;
export function restock(st: PlayerState, rand: Rand): Shop {
  const stock: Shop['stock'] = SHELF.filter((s) => st.level >= s[2]).map(([id, n]) => ({ consumable: { id, n }, price: Math.max(1, Math.round(CONSUMABLES[id].value * n * goldUnit(st.level) * (n > 1 ? 0.9 : 1))) }));
  for (let i = 0; i < SHOP_ITEMS; i++) {
    let x = rand() * 100; const rarity = SHOP_ODDS.find(([, w]) => (x -= w) < 0)?.[0] ?? 'inhabituel';
    const item = makeItem(rand, { cls: st.cls, ilvl: Math.min(st.level + (rand() < 0.4 ? 1 : 0), MAX_LEVEL), rarity, owned: st });
    stock.push({ item, price: item.value * MARKUP });
  }
  // le rachat survit au renouvellement
  stock.push(...(st.shop?.stock ?? []).filter((s) => s.rachat && !s.sold));
  return (st.shop = { until: st.playtime + SHOP_REFRESH, level: st.level, stock });
}
/** Étal à jour : à appeler à l'ouverture de l'écran du marchand. */
export const shopOf = (sim: { state: PlayerState; rand(): number }): Shop => {
  const s = sim.state.shop;
  return !s || sim.state.playtime >= s.until || s.level !== sim.state.level ? restock(sim.state, () => sim.rand()) : s;
};
function buyback(st: PlayerState, it: Item) {
  const l = (st.shop ??= { until: 0, level: 0, stock: [] }).stock;
  l.push({ item: it, price: it.value, rachat: true });
  const old = l.filter((s) => s.rachat); if (old.length > BUYBACK) l.splice(l.indexOf(old[0]), 1);
}

registry.systems.push({
  name: 'boutique',
  cmd(sim, c) {
    const st = sim.state;
    if (c.t === 'vendre') {
      const it = sell(st, c.uid); if (!it) return no('Objet introuvable.');
      buyback(st, it); sim.emit({ t: 'or', amount: it.value }); return { ok: true };
    }
    if (c.t === 'vendre_rebut') {
      if (rarityRank(c.max) > rarityRank('rare')) return no('Les objets épiques et au-delà se vendent un par un.');
      const l = junk(st, c.max); if (!l.length) return no('Rien à vendre.');
      for (const it of l) { sell(st, it.uid); buyback(st, it); }
      sim.emit({ t: 'or', amount: l.reduce((s, i) => s + i.value, 0) }); return { ok: true };
    }
    if (c.t === 'acheter') {
      const s = st.shop?.stock[c.index];
      if (!s || s.sold) return no('Déjà vendu.');
      if (st.gold < s.price) return no('Pas assez d’or.');
      if (s.item && bagFree(st) < 1) return no('Sac plein.');
      if (s.consumable && (st.consumables[s.consumable.id] ?? 0) + s.consumable.n > CONSUMABLES[s.consumable.id].stack) return no('Vous ne pouvez pas en porter plus.');
      st.gold -= s.price; sim.emit({ t: 'or', amount: -s.price });
      if (s.item) give(st, s.item);
      if (s.consumable) addConsumable(st, s.consumable.id, s.consumable.n); else s.sold = true;
      if (s.rachat) st.shop!.stock.splice(c.index, 1);
      return { ok: true };
    }
    return undefined;
  },
});
