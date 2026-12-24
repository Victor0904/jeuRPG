// Les chiffres du codex : chances de rencontre et de butin, calculées avec les tables et les règles du jeu, jamais recopiées à la main.
import { odds, HEROIC_UPGRADE, LOOT, purseOf, SHARDS, type LootSource } from '../../data/loot';
import { MONSTERS } from '../../data/monsters';
import { RANKS } from '../../sim/curves';
import type { PlayerState, Rank, Rarity, ZoneId } from '../../sim/types';
import type { SpawnArea } from '../../world/types';

export type Tirable = Exclude<Rank, 'boss'>;
/** Chance (%) qu'une rencontre soit de chaque rang, protections contre la malchance comprises. Même règle que tirerRang (src/sim/spawner.ts), vérifiée par tests/ecrans.test.ts. */
export function chancesRang(st: Pick<PlayerState, 'level' | 'pity'>, o: { donjon?: boolean; heroique?: boolean; palier?: number } = {}): Record<Tirable, number> {
  if (st.level < 2) return { normal: 100, elite: 0, rare: 0, ultra: 0 };
  const b = o.donjon ? (o.heroique ? 1.6 : 1) + Math.min(1, (o.palier ?? 0) * 0.05) : 1, u = st.level < 4 ? 0 : RANKS.ultra.chance * b * (1 + st.pity.ultra * 0.006), r = RANKS.rare.chance * b * (1 + st.pity.rare * 0.02), e = RANKS.elite.chance * b;
  const ultra = Math.min(1, u), rare = Math.min(1 - ultra, r), elite = Math.min(1 - ultra - rare, e);
  return { normal: (1 - ultra - rare - elite) * 100, elite: elite * 100, rare: rare * 100, ultra: ultra * 100 };
}

const RARETES: Rarity[] = ['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'];
export interface Butin { /** nombre moyen d'objets */ objets: number; /** chance (%) d'obtenir au moins un objet de chaque rareté */ raretes: { r: Rarity; pct: number }[]; or: number; poches: [string, number][]; eclat: number }
/** Ce que laisse un adversaire de ce rang : même calcul que rollLoot (src/sim/loot.ts). */
export function butin(source: LootSource, famille: string, st: Pick<PlayerState, 'pity'>, o: { chance?: number; heroique?: boolean } = {}): Butin {
  const tirages = LOOT[source].map((l) => { const w = odds(l, o.chance, st.pity.legendaire); if (o.heroique) { const k = (w.rare * HEROIC_UPGRADE) / 100; w.rare -= k; w.epique += k; } return { k: l.chance / 100, w }; });
  const bourse = purseOf(famille);
  return {
    objets: tirages.reduce((s, t) => s + t.k, 0),
    raretes: RARETES.map((r) => ({ r, pct: (1 - tirages.reduce((q, t) => q * (1 - (t.k * t.w[r]) / 100), 1)) * 100 })).filter((x) => x.pct > 0.004),
    or: source === 'normal' ? bourse.gold : 100, poches: bourse.pockets.map(([id, p]) => [id, Math.min(100, p * (source === 'normal' ? 1 : 2.5))]), eclat: SHARDS[source][0],
  };
}

/** Part (%) d'une espèce parmi les bêtes sédentaires de chaque contrée où elle vit. Suit semerMonde (src/sim/spawner.ts) : bandes d'une même famille, tireur ou soigneur à l'arrière une fois sur deux environ. */
export function partsParZone(espece: string, aires: SpawnArea[]): { zone: ZoneId; pct: number }[] {
  const tot = new Map<ZoneId, number>(), elle = new Map<ZoneId, number>();
  for (const a of aires) {
    const l = a.monsters.filter((m) => MONSTERS[m]); if (!l.length) continue;
    const loin = l.filter((m) => MONSTERS[m].tp.distance), pres = l.filter((m) => !MONSTERS[m].tp.distance), base = pres.length ? pres : l;
    const taille = base.reduce((s, m) => { const [i, j] = MONSTERS[m].tp.groupe ?? [1, 3]; return s + Math.min(a.count, (i + j) / 2); }, 0) / base.length, appui = pres.length && loin.length && taille > 1 ? 0.55 / taille : 0;
    const parts = (m: string) => (base.includes(m) ? (1 - appui) / base.length : 0) + (loin.includes(m) ? appui / loin.length : 0);
    tot.set(a.zone, (tot.get(a.zone) ?? 0) + a.count); elle.set(a.zone, (elle.get(a.zone) ?? 0) + a.count * parts(espece));
  }
  return [...elle].map(([zone, n]) => ({ zone, pct: (n / tot.get(zone)!) * 100 })).filter((x) => x.pct > 0.5).sort((a, b) => b.pct - a.pct);
}
/** 0,3 % ; 12 % ; 100 % seulement quand c'est certain */
export const pct = (p: number) => (p >= 99.95 ? '100 %' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: p < 0.1 ? 2 : 1 }).format(p)} %`);
