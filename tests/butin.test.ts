// Objets, pouvoirs, inventaire, forge, boutique, apparences, niveaux.
import { describe, expect, it } from 'vitest';
import '../src/sim/index';
import { accorde, ARMOR_TOTAL, CLASS_GEAR, goldUnit, isArmorSlot, RARITIES, RARITY_LINES, SETS, SET_SLOTS, SLOTS, TRAITS, TWO_HAND } from '../src/data/items';
import { POWERS } from '../src/data/powers';
import { CONSUMABLES } from '../src/data/consumables';
import { armorReduction, gearPower, heroHp, MAX_LEVEL, mobXp, xpToNext } from '../src/sim/curves';
import { registry } from '../src/sim/api';
import { activeSets, compare, equip, gearEffects, gearStats, give, itemStats, looksFor, transmo, unequip, upgrade, upgradeCost, visibleLook } from '../src/sim/inventory';
import { canUsePower, makeItem } from '../src/sim/loot';
import { gainXp, killXp, newState } from '../src/sim/progress';
import { Rng } from '../src/sim/rng';
import { shopOf, SHOP_ITEMS } from '../src/sim/shop';
import type { ClassId, Item, PlayerState, Rarity, Slot } from '../src/sim/types';
import { banc } from './noyau-banc';

const CLASSES = Object.keys(CLASS_GEAR) as ClassId[], LOOK = { skin: 0, hair: 0, hairColor: '#000', eyes: '#000' };
const hero = (cls: ClassId, o: Partial<PlayerState> = {}) => Object.assign(newState({ name: 'Essai', cls, race: 'humain', sex: 'f', look: LOOK }, 5), o);
const dice = (seed = 1) => { const r = new Rng(seed); return () => r.next(); };
/** Équipement complet, arme à une main et main gauche si la classe en a une. */
function dressed(cls: ClassId, L: number, rarity: Rarity, rand: () => number, twoHand: boolean): PlayerState {
  const st = hero(cls, { level: L, equip: {} }), g = CLASS_GEAR[cls], w = g.weapons.find((x) => TWO_HAND.has(x) === twoHand) ?? g.weapons[0];
  for (const slot of SLOTS) {
    if (slot === 'gauche' && (TWO_HAND.has(w) || !g.offhands.length)) continue;
    st.equip[slot] = makeItem(rand, { cls, ilvl: L, rarity, slot, kind: slot === 'arme' ? { weapon: w } : undefined });
  }
  return st;
}
const mean = (n: number, f: () => number) => { let s = 0; for (let i = 0; i < n; i++) s += f(); return s / n; };

describe('budgets', () => {
  for (const cls of CLASSES) it(`${cls} : un équipement rare complet vaut gearPower et 40 % de la vie attendue`, () => {
    const rand = dice(3);
    for (const L of [1, 10, 20, 30]) for (const two of [true, false]) {
      const shield = !two && CLASS_GEAR[cls].offhands.includes('bouclier') && CLASS_GEAR[cls].weapons.some((w) => !TWO_HAND.has(w));
      const m = mean(60, () => gearStats(dressed(cls, L, 'rare', rand, two)).puissance! / gearPower(L));
      if (shield) expect(m, `${L}`).toBeCloseTo(0.93, 1); else expect(Math.abs(m - 1), `puissance ${cls} ${L} ${two}`).toBeLessThan(0.05);
      const v = mean(60, () => gearStats(dressed(cls, L, 'rare', rand, two)).vie! / (heroHp(L) * 0.4));
      expect(Math.abs(v - (shield ? 1.12 : 1)), `vie ${cls} ${L}`).toBeLessThan(0.05);
    }
  });
  it('l’armure tient ses promesses : plaques ~35 %, tissu ~15 %', () => {
    for (const [a, want] of [['plaques', 0.35], ['mailles', 0.28], ['cuir', 0.22], ['tissu', 0.15]] as const) expect(armorReduction(ARMOR_TOTAL[a], 1)).toBeCloseTo(want, 1);
    const st = dressed('guerrier', 20, 'rare', dice(9), true);
    expect(armorReduction(gearStats(st).armure!, 20)).toBeGreaterThan(0.31); expect(armorReduction(gearStats(st).armure!, 20)).toBeLessThan(0.4);
  });
  it('les statistiques secondaires d’un équipement complet restent sous contrôle, même en relique au niveau 35', () => {
    for (const cls of CLASSES) {
      const rand = dice(11), max: Record<string, number> = {};
      for (let i = 0; i < 80; i++) { const g = gearStats(dressed(cls, 30, 'epique', rand, i % 2 === 0)); for (const [k, v] of Object.entries(g)) max[k] = Math.max(max[k] ?? 0, v!); }
      expect(max.critique, cls).toBeLessThan(35); expect(max.hate ?? 0).toBeLessThan(35); expect(max.reduction ?? 0, cls).toBeLessThan(18); expect(max.volDeVie ?? 0).toBeLessThan(14); expect(max.vitesse ?? 0).toBeLessThan(15);
    }
  });
  it('la rareté ajoute des lignes et de la puissance', () => {
    const avg = (r: Rarity) => mean(100, () => makeItem(dice(Math.random() * 1e9), { cls: 'guerrier', ilvl: 20, rarity: r, slot: 'torse' }).stats.puissance!);
    const v = (['commun', 'inhabituel', 'rare', 'epique'] as Rarity[]).map(avg);
    expect([...v].sort((a, b) => a - b)).toEqual(v);
    for (const r of ['commun', 'inhabituel', 'rare', 'epique'] as Rarity[]) expect(Object.keys(makeItem(dice(4), { cls: 'magicien', ilvl: 12, rarity: r, slot: 'tete' }).stats).length).toBe(3 + RARITY_LINES[r]);
  });
});

describe('noms et apparences', () => {
  it('accorde les adjectifs', () => {
    expect(accorde('hivernal/hivernale', 'mp')).toBe('hivernaux'); expect(accorde('hivernal/hivernale', 'fp')).toBe('hivernales'); expect(accorde('brumeux/brumeuse', 'mp')).toBe('brumeux');
    expect(accorde('usé/usée', 'fp')).toBe('usées'); expect(accorde('rustique', 'mp')).toBe('rustiques'); expect(accorde('ciré/cirée', 'm')).toBe('ciré');
  });
  it('5 000 objets : noms propres, clés du catalogue, niveaux requis, droits de la classe', () => {
    const rand = dice(21), models = new Set<string>(), names = new Set<string>();
    const KEY = /^(tissu|cuir|mailles|plaques)_[abc]_(tete|epaules|torse|mains|ceinture|jambes|pieds|poignets)$|^cape_[abc]$|^(epee|epee2m|masse|dague|hache2m|marteau2m|lance|baton|baguette|arc)_([1-4]|leg)$|^bouclier_[1-4]$|^(orbe|livre)_[1-3]$|^(cou|anneau|bijou)_[1-3]$/;
    for (let i = 0; i < 5000; i++) {
      const cls = CLASSES[i % 8], ilvl = 1 + Math.floor(rand() * 34), it = makeItem(rand, { cls, ilvl, rarity: RARITIES[Math.floor(rand() * 6)] }), g = CLASS_GEAR[cls];
      expect(it.look.model).toMatch(KEY); expect(it.look.icon).toBe(`item/${it.look.model}`); expect(it.look.tint!.every((c) => /^#[0-9a-f]{6}$/i.test(c))).toBe(true);
      expect(it.name).toMatch(/^[A-ZÉÈÀÂÊÎÔÇŒ«]/); expect(it.name).not.toMatch(/undefined|[:/]|\s\s/); expect(it.reqLevel).toBeLessThanOrEqual(MAX_LEVEL); expect(it.uid).not.toContain('-');
      if (it.weapon && it.slot === 'arme') expect(g.weapons).toContain(it.weapon); if (it.offhand) expect(g.offhands).toContain(it.offhand); if (isArmorSlot(it.slot)) expect(it.armor).toBeTruthy();
      expect(Object.values(it.stats).every((v) => v! > 0 && Number.isFinite(v))).toBe(true);
      models.add(it.look.model); names.add(it.name);
    }
    expect(names.size).toBeGreaterThan(1500); expect(models.size).toBeGreaterThan(100);
  });
  it('la silhouette progresse avec le niveau et la rareté', () => {
    const m = (ilvl: number, rarity: Rarity, slot: Slot) => makeItem(dice(2), { cls: 'guerrier', ilvl, rarity, slot, kind: slot === 'arme' ? { weapon: 'epee' } : undefined }).look.model;
    expect([m(3, 'commun', 'torse'), m(15, 'rare', 'torse'), m(28, 'rare', 'torse')]).toEqual(['plaques_a_torse', 'plaques_b_torse', 'plaques_c_torse']);
    expect(m(5, 'epique', 'torse')).toBe('plaques_b_torse'); expect(m(2, 'commun', 'arme')).toBe('epee_1'); expect(m(29, 'rare', 'arme')).toBe('epee_4');
  });
});

describe('pouvoirs et ensembles', () => {
  it('40 pouvoirs uniques, chacun a son code, un texte et un porteur ; les effets sont branchés', () => {
    const l = Object.values(POWERS); expect(l.length).toBe(40); expect(new Set(l.map((p) => p.name)).size).toBe(40);
    for (const p of l) {
      expect(p.desc.length, p.id).toBeGreaterThan(20); expect(p.flavor.length).toBeGreaterThan(5); expect(CLASSES.some((c) => canUsePower(c, p)), p.id).toBe(true); expect(TRAITS[p.trait]).toBeTruthy();
      for (const e of p.effects) if (e.t === 'special') expect(registry.passives[e.id], e.id).toBeTypeOf('function');
      if (p.source) expect(registry.bosses[p.source], `${p.id} : ${p.source}`).toBeTruthy();
    }
    for (const c of CLASSES) expect(l.filter((p) => canUsePower(c, p)).length, c).toBeGreaterThan(18);
  });
  it('12 ensembles, trois par type d’armure, avec deux paliers qui marchent', () => {
    expect(SETS.length).toBe(12); for (const a of ['tissu', 'cuir', 'mailles', 'plaques']) expect(SETS.filter((s) => s.armor === a).length).toBe(3);
    for (const s of SETS) {
      const cls = CLASSES.find((c) => CLASS_GEAR[c].armor === s.armor)!, st = hero(cls, { level: 30 });
      SET_SLOTS.slice(0, 4).forEach((slot, i) => {
        st.equip[slot] = makeItem(dice(i + 1), { cls, ilvl: 25, rarity: 'epique', slot, set: s.id }); expect(st.equip[slot]!.name).toContain(s.suffix);
        const n = gearEffects(st).length; expect(n, `${s.id} ${i + 1}`).toBe(i < 1 ? 0 : i < 3 ? s.two.effects.length : s.two.effects.length + s.four.effects.length);
      });
      expect(activeSets(st)[0].pieces).toBe(4); for (const e of s.four.effects) if (e.t === 'special') expect(registry.passives[e.id], e.id).toBeTypeOf('function');
    }
  });
  /** Le même combat, graine fixe, avec et sans l'effet : la moindre différence prouve que l'effet agit. */
  function fight(cls: ClassId, st: PlayerState): string {
    const b = banc({ cls, etat: { ...structuredClone(st), pos: { x: 0, y: 0, z: 0 } }, seed: 12 }), S = b.sim, j = b.j;
    // tant que le noyau n'émet pas « lance », on le déduit de echoes(), appelé à chaque lancement du héros
    const echoes = S.echoes.bind(S); let own = false; const ready: number[] = [];
    S.echoes = (a, aim) => { if (!own && !S.events.some((e) => e.t === 'lance' && e.ability === a.id)) S.emit({ t: 'lance', id: j.id, ability: a.id, yaw: aim.yaw, target: aim.targetId ?? 0 }); else own = true; echoes(a, aim); };
    const foes = () => [...S.actors.values()].filter((x) => x.faction === 'ennemi' && !x.dead);
    for (let i = 0; i < 90; i++) {
      while (foes().length < 4) { const n = foes().length; const m = S.spawn(['golem', 'loup', 'puglin', 'loup'][n], { x: j.pos.x + n - 1.5, y: 0, z: j.pos.z + 2.6 }, { level: 30, rank: n ? 'normal' : 'elite' }); if (n % 2) m.hp = m.maxHp * 0.2; }
      j.res = j.maxRes; j.res2 = j.maxRes2; j.stamina = 100; if (i % 9 === 8) for (const c of j.cds.values()) c.ready = Math.min(c.ready, S.time);
      const f = foes(); ready.push(Math.round([...j.cds.values()].reduce((s, c) => s + c.ready, 0) * 100));
      if (i % 15 === 5) S.emit({ t: 'esquive_parfaite', id: j.id }); if (i % 15 === 7) S.emit({ t: 'parade', id: j.id, from: f[0].id }); if (i % 15 === 9) S.addRupture(f[0], 1e6);
      j.hp = j.maxHp * [1, 0.8, 0.45, 0.22][Math.floor(i / 4) % 4]; if (i % 6 === 3) S.apply(f[0], j, [{ t: 'degats', coef: 2, school: 'physique', noCrit: true }]); if (i % 7 === 6) S.kill(f[1], j);
      b.va(0, i % 20 < 8 ? 1 : 0); b.it.sprint = i % 40 < 8;
      b.appuie((['leger', 'leger', 'leger', 'leger', 'lourd', 's1', 's2', 'roulade', 'leger', 'lourd', 's3', 's4', 'dash', 'art', 'ult', 'lourd', 'saut'] as const)[i % 17]).avance(i % 30 === 29 ? 3.5 : i % 17 > 11 ? 1.4 : 0.55);
      ready.push(Math.round(j.hp));
      if (j.dead) S.cmd({ t: 'reapparaitre' });
    }
    return JSON.stringify(b.journal.filter((e) => ['degats', 'soin', 'statut', 'mort', 'projectile', 'eclair', 'invocation', 'capacite'].includes(e.t))) + ready.join();
  }
  it('chaque pouvoir change le déroulement d’un combat', () => {
    const flat_: string[] = [];
    for (const p of Object.values(POWERS)) {
      const cls = CLASSES.find((c) => canUsePower(c, p))!, st = hero(cls, { level: 30 }), it = makeItem(dice(7), { cls, ilvl: 30, rarity: p.rarity, power: p.id }); st.equip[it.slot] = it; if (it.weapon && TWO_HAND.has(it.weapon)) delete st.equip.gauche;
      const on = fight(cls, st); delete it.power; if (on === fight(cls, st)) flat_.push(p.id);
    }
    expect(flat_).toEqual([]);
  }, 120000);
  it('chaque bonus de 4 pièces change le déroulement d’un combat', () => {
    const flat_: string[] = [];
    for (const s of SETS) {
      const cls = CLASSES.find((c) => CLASS_GEAR[c].armor === s.armor)!, st = hero(cls, { level: 30 }); SET_SLOTS.slice(0, 4).forEach((slot, i) => { st.equip[slot] = makeItem(dice(i + 1), { cls, ilvl: 30, rarity: 'epique', slot, set: s.id }); });
      const four = s.four.effects, on = fight(cls, st); s.four.effects = []; if (on === fight(cls, st)) flat_.push(s.id); s.four.effects = four;
    }
    expect(flat_).toEqual([]);
  }, 120000);
});

describe('équipement', () => {
  const make = (cls: ClassId, slot: Slot, o: object = {}): Item => makeItem(dice(slot.length * 7 + 1), { cls, ilvl: 10, rarity: 'rare', slot, ...o });
  it('une arme à deux mains range la main gauche, et interdit d’en reprendre une', () => {
    const st = hero('guerrier', { level: 10 }), two = make('guerrier', 'arme', { kind: { weapon: 'epee2m' } }), shield = make('guerrier', 'gauche');
    expect(st.equip.gauche?.offhand).toBe('bouclier'); give(st, two); give(st, shield);
    expect(compare(st, two).also?.offhand).toBe('bouclier');
    expect(equip(st, two.uid).ok).toBe(true); expect(st.equip.gauche).toBeUndefined(); expect(st.bag.filter((i) => i.offhand).length).toBe(2);
    expect(equip(st, shield.uid)).toMatchObject({ ok: false, why: expect.stringContaining('deux mains') });
    const full = hero('guerrier', { level: 10, bagSize: 1, bag: [two] }); expect(equip(full, two.uid).why).toContain('Sac plein'); expect(full.equip.gauche).toBeTruthy();
  });
  it('refuse ce que la classe ne porte pas, accepte l’armure plus légère', () => {
    const st = hero('magicien', { level: 10 }), plate = make('guerrier', 'torse'); give(st, plate); expect(equip(st, plate.uid).why).toContain('lourde');
    const cloth = make('magicien', 'torse'), g = hero('guerrier', { level: 10 }); give(g, cloth); expect(equip(g, cloth.uid).ok).toBe(true);
    const bow = make('sylvarque', 'arme', { kind: { weapon: 'arc' } }); give(st, bow); expect(equip(st, bow.uid).ok).toBe(false);
    const high = make('guerrier', 'torse', { ilvl: 25 }); give(g, high); expect(equip(g, high.uid).why).toBe('Niveau 20 requis.');
    expect(unequip(g, 'arme').ok).toBe(false); expect(unequip(g, 'torse').ok).toBe(true);
  });
  it('les anneaux remplissent les deux doigts, puis remplacent le plus faible ; un pouvoir reste unique', () => {
    const st = hero('voleur', { level: 30 }), r = [8, 20, 14].map((ilvl, i) => makeItem(dice(i + 1), { cls: 'voleur', ilvl, rarity: 'rare', slot: 'anneau1' })); r.forEach((i) => give(st, i));
    r.forEach((i) => expect(equip(st, i.uid).ok).toBe(true)); expect([st.equip.anneau1!.ilvl, st.equip.anneau2!.ilvl].sort((a, b) => a - b)).toEqual([14, 20]); expect(st.bag.map((i) => i.ilvl)).toEqual([8]);
    const [a, b] = [1, 2].map((s) => makeItem(dice(s), { cls: 'voleur', ilvl: 30, rarity: 'relique', power: 'veilleur' })); give(st, a); give(st, b); equip(st, a.uid);
    const other: Slot = st.equip.anneau1 === a ? 'anneau2' : 'anneau1'; expect(equip(st, b.uid, other).why).toContain('unique');
  });
  it('forge : +4 % par niveau, coût croissant, éclats d’ambre à partir de +6, arrêt à +10', () => {
    const st = hero('guerrier', { level: 10, gold: 1e9 }), it_ = make('guerrier', 'arme', { kind: { weapon: 'epee' } }); give(st, it_); let last = 0;
    for (let n = 1; n <= 5; n++) { const c = upgradeCost(it_)!; expect(c.gold).toBeGreaterThan(last); last = c.gold; expect(upgrade(st, it_.uid).ok).toBe(true); }
    expect(upgrade(st, it_.uid).why).toContain('éclat'); st.consumables.eclat_ambre = 15; for (let n = 6; n <= 10; n++) expect(upgrade(st, it_.uid).ok, `+${n}`).toBe(true);
    expect(st.consumables.eclat_ambre).toBe(0); expect(upgrade(st, it_.uid).why).toContain('+10'); expect(itemStats(it_).puissance! / it_.stats.puissance!).toBeCloseTo(1.4, 1);
    equip(st, it_.uid); expect(visibleLook(st, 'arme')!.glow).toBeTruthy();
  });
  it('transmogrification : apparences débloquées, compatibles, payées ; retour à l’original gratuit', () => {
    const st = hero('guerrier', { level: 20, gold: 1e5 }), nice = make('guerrier', 'torse', { ilvl: 14 }); give(st, nice); const own = st.equip.torse!.look.model;
    expect(looksFor(st, 'torse')).toContain(nice.look.model); const g = st.gold; expect(transmo(st, 'torse', nice.look.model).ok).toBe(true); expect(st.gold).toBeLessThan(g); expect(visibleLook(st, 'torse')!.model).toBe(nice.look.model);
    expect(transmo(st, 'torse', 'plaques_c_torse').ok).toBe(false); expect(transmo(st, 'arme', nice.look.model).ok).toBe(false); expect(transmo(st, 'torse', null).ok).toBe(true); expect(visibleLook(st, 'torse')!.model).toBe(own);
  });
  it('la comparaison annonce le vrai changement', () => {
    const st = hero('guerrier', { level: 12 }), better = make('guerrier', 'torse', { ilvl: 12 }); give(st, better); const c = compare(st, better), before = gearStats(st).puissance!;
    expect(c.degats).toBeGreaterThan(0); expect(c.survie).toBeGreaterThan(0); equip(st, better.uid); expect(gearStats(st).puissance! - before).toBeCloseTo(c.stats.find((s) => s.stat === 'puissance')!.diff, 1);
  });
});

describe('ordres, boutique, niveaux', () => {
  it('équiper par l’interface change les statistiques du héros', () => {
    const b = banc({ cls: 'guerrier', etat: { ...hero('guerrier', { level: 10 }), pos: { x: 0, y: 0, z: 0 } } }), it_ = makeItem(dice(2), { cls: 'guerrier', ilvl: 12, rarity: 'epique', slot: 'torse' });
    give(b.sim.state, it_); const hp = b.j.maxHp; expect(b.sim.cmd({ t: 'equiper', uid: it_.uid }).ok).toBe(true); expect(b.j.maxHp).toBeGreaterThan(hp);
    b.j.combatUntil = b.sim.time + 5; expect(b.sim.cmd({ t: 'desequiper', slot: 'torse' }).ok).toBe(false);
    b.j.hp = 1; expect(b.sim.cmd({ t: 'consommer', id: 'potion_vie' }).ok).toBe(true); b.pas(); expect(b.j.hp).toBeGreaterThan(b.j.maxHp * 0.3); expect(b.sim.cmd({ t: 'consommer', id: 'potion_vie' }).ok).toBe(false);
  });
  it('le marchand vend, rachète, se renouvelle et ne triche pas sur les prix', () => {
    const b = banc({ cls: 'pretre', etat: { ...hero('pretre', { level: 12, gold: 1e6 }), pos: { x: 0, y: 0, z: 0 } } }), st = b.sim.state, s = shopOf(b.sim);
    expect(s.stock.filter((x) => x.item).length).toBe(SHOP_ITEMS); expect(shopOf(b.sim)).toBe(s);
    const i = s.stock.findIndex((x) => x.item), it_ = s.stock[i].item!, price = s.stock[i].price; expect(b.sim.cmd({ t: 'acheter', index: i }).ok).toBe(true); expect(st.gold).toBe(1e6 - price); expect(b.sim.cmd({ t: 'acheter', index: i }).ok).toBe(false);
    expect(price).toBeGreaterThan(it_.value * 3); expect(b.sim.cmd({ t: 'vendre', uid: it_.uid }).ok).toBe(true); expect(st.gold).toBe(1e6 - price + it_.value); expect(st.bag.length).toBe(0);
    const back = st.shop!.stock.findIndex((x) => x.rachat); expect(b.sim.cmd({ t: 'acheter', index: back }).ok).toBe(true); expect(st.gold).toBe(1e6 - price); expect(st.bag[0].uid).toBe(it_.uid); expect(st.shop!.stock.some((x) => x.rachat)).toBe(false);
    st.playtime += 800; expect(shopOf(b.sim)).not.toBe(s);
    st.bag = ['commun', 'inhabituel', 'rare', 'epique'].map((r, k) => makeItem(dice(k + 40), { cls: 'pretre', ilvl: 10, rarity: r as Rarity, slot: 'cape' })); expect(b.sim.cmd({ t: 'vendre_rebut', max: 'inhabituel' }).ok).toBe(true); expect(st.bag.map((x) => x.rarity)).toEqual(['rare', 'epique']); const garde = st.bag[0]; garde.verrou = true; b.sim.cmd({ t: 'vendre_rebut', max: 'rare' }); expect(st.bag).toContain(garde); delete garde.verrou; b.sim.cmd({ t: 'vendre_rebut', max: 'rare' }); expect(st.bag).not.toContain(garde);
  });
  it('monter de niveau : reste conservé, soin complet, sorts annoncés, arrêt à 30', () => {
    const b = banc({ cls: 'magicien', etat: { ...hero('magicien'), pos: { x: 0, y: 0, z: 0 } } }), st = b.sim.state; b.j.hp = 5;
    gainXp(b.sim, xpToNext(1) + xpToNext(2) + 7); b.pas(); expect(st.level).toBe(3); expect(st.xp).toBe(7); expect(b.j.hp).toBe(b.j.maxHp); expect(b.j.level).toBe(3); expect(b.evts('niveau').map((e) => e.level)).toEqual([2, 3]);
    gainXp(b.sim, 1e12); b.pas(); expect(st.level).toBe(MAX_LEVEL); expect(st.xp).toBe(0); gainXp(b.sim, 1e6); expect(st.xp).toBe(0);
    const cls = registry.data.classes.magicien, late = [...cls.abilities, cls.ult].filter((a) => a.level > 1).map((a) => a.id); expect(b.evts('sort_debloque').map((e) => e.ability).sort()).toEqual(late.sort());
    expect(killXp(10, 10, 'normal')).toBe(mobXp(10)); expect(killXp(20, 5, 'boss')).toBe(0); expect(killXp(1, 30, 'normal')).toBe(mobXp(6));
  });
  it('une victoire paie : expérience, Codex, compteurs, butin de boss', () => {
    const b = banc({ cls: 'guerrier', etat: { ...hero('guerrier', { level: 5 }), pos: { x: 0, y: 0, z: 0 } } }), m = b.sim.spawn('loup', { x: 0, y: 0, z: 4 }, { level: 5, rank: 'rare', name: 'Essai' });
    b.sim.kill(m, b.j); b.pas(3); expect(b.sim.state.codex.loup).toEqual({ kills: 1, best: 'rare' }); expect(b.sim.state.xp).toBeGreaterThan(0); expect(b.evts('butin').some((e) => e.drop.item)).toBe(true);
    const boss = b.sim.spawn('grolk', { x: 0, y: 0, z: 6 }, { level: 3 }); b.sim.addStatus(b.j, b.j, 'invulnerable', { dur: 30 }); b.avance(4); b.sim.kill(boss, b.j); b.avance(0.5);
    expect(b.sim.state.bosses.grolk).toMatchObject({ kills: 1 }); expect(b.evts('boss_fin')[0]).toMatchObject({ win: true, first: true }); expect(b.evts('butin').filter((e) => e.drop.item).length).toBeGreaterThanOrEqual(4);
  });
  it('un consommable existe pour chaque clé citée et coûte un prix raisonnable', () => { for (const c of Object.values(CONSUMABLES)) { expect(c.name).toBeTruthy(); expect(c.value * goldUnit(1)).toBeLessThan(200); } });
});
