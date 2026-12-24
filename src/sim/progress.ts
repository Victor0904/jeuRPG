// Nouveau héros, expérience, niveaux, compteurs et Codex.
import { CLASSES } from '../data/classes';
import { goldUnit } from '../data/items';
import { registry, type SimApi } from './api';
import { MAX_LEVEL, mobXp, RANKS, xpToNext } from './curves';
import { unlockLook } from './inventory';
import { makeItem } from './loot';
import { Rng } from './rng';
import type { PlayerState, Rank, Slot } from './types';

/** Rue nord de Clairmoulin, face à la place et à l'auberge d'Odeline. */
export const START = { x: -1655.8, y: 0, z: 1560, yaw: -0.07 };

export type Creation = Pick<PlayerState, 'name' | 'cls' | 'race' | 'sex' | 'look'>;
export function newState(o: Creation, seed = Date.now()): PlayerState {
  const c = CLASSES[o.cls], r = new Rng(seed), rand = () => r.next();
  const st: PlayerState = {
    ...o, look: { ...o.look }, level: 1, xp: 0, gold: 15, bag: [], bagSize: 40, equip: {}, transmo: {}, looks: [],
    consumables: { potion_vie: 5, tourte: 1 }, talents: {}, bar: [...c.defaultBar], quests: {}, tracked: null, discovered: [], waypoints: [], opened: [],
    mounts: { cheval: null, dragon: null, looks: [] }, codex: {}, bosses: {}, faille: 0, pity: { rare: 0, ultra: 0, legendaire: 0 },
    pos: { x: START.x, y: START.y, z: START.z }, yaw: START.yaw, time: 8 * 60, playtime: 0, stats: {},
  };
  const wear = (slot: Slot, kind = {}) => { const it = makeItem(rand, { cls: o.cls, ilvl: 1, rarity: 'commun', slot, kind }); st.equip[slot] = it; unlockLook(st, it); };
  wear('arme', { weapon: c.startWeapon });
  if (c.startOffhand) wear('gauche', { offhand: c.startOffhand });
  for (const s of ['torse', 'jambes', 'pieds'] as Slot[]) wear(s);
  return st;
}

/** Part d'expérience selon l'écart : entière jusqu'à 2 niveaux au-dessus de la proie, nulle à 6. Retient les joueurs qui font tout de trop dépasser l'histoire. */
export const gapFactor = (hero: number, mob: number) => Math.max(0, Math.min(1, 1 - (hero - mob - 2) * 0.25));
export const killXp = (hero: number, mob: number, rank: Rank, mul = 1) => Math.round(mobXp(Math.min(mob, hero + 5)) * RANKS[rank].xp * mul * gapFactor(hero, mob));

export function gainXp(sim: SimApi, amount: number) {
  const st = sim.state, n = Math.round(amount);
  if (n <= 0 || st.level >= MAX_LEVEL) return;
  st.xp += n; sim.emit({ t: 'xp', amount: n });
  const cls = registry.data.classes[st.cls]; let up = false;
  while (st.level < MAX_LEVEL && st.xp >= xpToNext(st.level)) {
    st.xp -= xpToNext(st.level); st.level++; up = true;
    sim.emit({ t: 'niveau', level: st.level });
    for (const a of [...cls.abilities, cls.ult]) if (a.level === st.level) sim.emit({ t: 'sort_debloque', ability: a.id });
  }
  if (st.level >= MAX_LEVEL) st.xp = 0;
  if (!up) return;
  const p = sim.player;
  p.level = st.level; sim.recompute(p);
  if (!p.dead) { p.hp = p.maxHp; p.stamina = p.stats.endurance; }
}
/** Part du niveau en cours, 0 à 1, pour la barre d'expérience. */
export const xpPart = (st: PlayerState) => (st.level >= MAX_LEVEL ? 1 : st.xp / xpToNext(st.level));

const count = (st: PlayerState, k: string, n = 1) => { st.stats[k] = (st.stats[k] ?? 0) + n; };
const RANK_ORDER: Rank[] = ['normal', 'elite', 'rare', 'ultra', 'boss'];
const fights = new WeakMap<SimApi, number>();              // début du combat de boss en cours

registry.systems.push({
  name: 'progression',
  onEvent(sim, e) {
    const st = sim.state, me = sim.player.id;
    switch (e.t) {
      case 'mort': {
        const a = sim.actors.get(e.id), def = a && registry.data.monsters[a.defId];
        if (e.killer !== me || !a || !def || a.faction !== 'ennemi' || def.inerte) return;
        const seen = (st.codex[a.defId] ??= { kills: 0, best: 'normal' });
        seen.kills++; if (RANK_ORDER.indexOf(a.rank) > RANK_ORDER.indexOf(seen.best)) seen.best = a.rank;
        count(st, 'victoires'); if (a.rank !== 'normal') count(st, `victoires_${a.rank}`);
        if (!a.ownerId) gainXp(sim, killXp(st.level, a.level, a.rank, def.xp * (sim.heroic ? 1.3 : 1)));
        return;
      }
      case 'boss_debut': fights.set(sim, sim.time); return;
      case 'boss_fin': {
        const a = sim.actors.get(e.id); if (!a) return;
        if (!e.win) return count(st, 'boss_perdus');
        const b = (st.bosses[a.defId] ??= { kills: 0, heroic: 0, bestUnder: 0, bestTime: 0 }), time = Math.round((sim.time - (fights.get(sim) ?? sim.time)) * 10) / 10;
        b.kills++; if (sim.heroic) b.heroic++;
        b.bestUnder = Math.max(b.bestUnder, e.underlevel);
        if (time > 0 && (!b.bestTime || time < b.bestTime)) b.bestTime = time;
        if (sim.dungeon?.id === 'faille' && a.defId === sim.dungeon.boss.id && (sim.tier ?? 0) > st.faille) {
          st.faille = sim.tier!; sim.emit({ t: 'annonce', text: `Palier ${st.faille} franchi. Le palier ${st.faille + 1} s’ouvre.`, tone: 'legende' });
        }
        // battre plus fort que soi rapporte : +15 % de l'or du boss par niveau d'écart
        if (e.underlevel) { const amount = Math.round(goldUnit(a.level) * 24 * 0.15 * e.underlevel); st.gold += amount; sim.emit({ t: 'or', amount, pos: a.pos }); }
        return;
      }
      case 'lieu': if (e.first) { count(st, 'lieux'); gainXp(sim, mobXp(st.level) * 2.5); } return;
      case 'coffre': return count(st, 'coffres');
      case 'joueur_mort': return count(st, 'morts');
      case 'parade': if (e.id === me) count(st, 'parades'); return;
      case 'esquive_parfaite': if (e.id === me) count(st, 'esquives'); return;
      case 'rompu': if (e.id !== me) count(st, 'ruptures'); return;
    }
  },
});
