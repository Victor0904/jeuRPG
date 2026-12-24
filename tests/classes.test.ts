// Classes, armes et statuts : cohérence des données, puis chaque talent et chaque spécial joué dans la vraie simulation.
import { describe, expect, it } from 'vitest';
import { registry } from '../src/sim/api';
import { CLASSES, texteSort, texteTalent } from '../src/data/classes';
import { FAMILIERS } from '../src/data/classes/familiers';
import { STATUSES } from '../src/data/statuses';
import { WEAPONS } from '../src/data/weapons';
import type { AbilityDef, ActionSlot, ClassDef, ClassId, Effect } from '../src/sim/types';
import { barre, mesure, relaisLance, talents } from '../tools/equilibre';
import { banc } from './noyau-banc';

const L = Object.values(CLASSES), sorts = (c: ClassDef) => [...c.abilities, c.ult], armes = Object.values(WEAPONS), attaques = armes.flatMap(w => [...w.light, w.heavy, w.heavyCharged, w.art]);
/** tous les effets d'un objet de données, à n'importe quelle profondeur */
const effets = (o: unknown): Effect[] => Array.isArray(o) ? o.flatMap(effets) : o && typeof o === 'object' ? [...('t' in o && ['degats', 'statut', 'soin', 'bouclier'].includes((o as Effect).t) ? [o as Effect] : []), ...Object.values(o).flatMap(effets)] : [];
const speciaux = (ab: AbilityDef) => ab.actions.flatMap(x => (x.t === 'special' ? [x.id] : []));

describe('données', () => {
  it('8 classes, 10 armes, identifiants uniques', () => {
    expect(L.length).toBe(8); expect(armes.length).toBe(10);
    const ids = [...L.flatMap(c => [...sorts(c), ...c.talents]), ...attaques, ...Object.values(FAMILIERS).flatMap(f => f.abilities)].map(x => x.id);
    expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
    const noms = L.flatMap(c => [...sorts(c), ...c.talents].map(x => x.name));
    expect(noms.filter((x, i) => noms.indexOf(x) !== i)).toEqual([]);
  });
  for (const c of L) it(`${c.name} : 9 sorts, 1 ultime, 3 × 7 talents, 3 clés de voûte, barre de départ`, () => {
    expect(c.abilities.length).toBe(9); expect(c.ult.tags).toContain('ultime'); expect(c.talents.length).toBe(21);
    expect(c.abilities.filter(x => x.level === 1).length).toBeGreaterThan(0); expect(Math.max(...sorts(c).map(x => x.level))).toBeLessThanOrEqual(20);
    expect(c.defaultBar.length).toBe(4); for (const id of c.defaultBar) expect(c.abilities.some(x => x.id === id), id).toBe(true);
    for (const w of [...c.weapons, c.startWeapon]) expect(WEAPONS[w], w).toBeTruthy();
    for (const b of [0, 1, 2]) {
      const t = c.talents.filter(x => x.branch === b);
      expect(t.length).toBe(7); expect(t.filter(x => x.keystone).length).toBe(1); expect(new Set(t.map(x => `${x.row}/${x.col}`)).size).toBe(7);
      for (const x of t) if (x.requires) { const q = t.find(y => y.id === x.requires); expect(q, `${x.id} exige ${x.requires}`).toBeTruthy(); expect(q!.row).toBeLessThan(x.row); }
      for (const x of t) for (const e of x.effects) if ((e.t === 'cap' || e.t === 'ajout')) expect(sorts(c).some(a => a.id === e.ability), `${x.id} → ${e.ability}`).toBe(true);
      // 29 points : clé de voûte de la branche atteinte, tous les points placés, sans jamais enfreindre une règle
      for (const avec of [0, 1, 2].filter(x => x !== b)) { const r = talents(c.id, b, avec, 29); expect(Object.values(r).reduce((x, y) => x + y, 0)).toBe(29); expect(r[t.find(x => x.keystone)!.id]).toBe(1); }
    }
  });
  it('statuts, spéciaux et talents dédiés référencés existent', () => {
    const connus = { ...STATUSES, ...registry.statuses };
    for (const [o, nom] of [...L.map(c => [c, c.id] as const), ...attaques.map(a => [a, a.id] as const), ...Object.values(FAMILIERS).map(f => [f, f.id] as const)])
      for (const e of effets(o)) if (e.t === 'statut') expect(connus[e.id], `${nom} → ${e.id}`).toBeTruthy();
    for (const c of L) for (const a of sorts(c)) for (const s of speciaux(a)) expect(registry.specials[s], s).toBeTypeOf('function');
    for (const s of Object.values(STATUSES)) { expect(s.dur, s.id).toBeGreaterThan(0); expect(s.desc.length, s.id).toBeGreaterThan(5); }
  });
  it('textes : valeurs remplies, aucun repère oublié, une phrase finie', () => {
    for (const c of L) {
      for (const a of sorts(c)) { const s = texteSort(a); expect(s, a.id).not.toMatch(/[{}]|NaN|undefined| 0 %/); expect(s, a.id).toMatch(/[.)]$/); }
      for (const t of c.talents) for (const r of [1, t.maxRank]) { const s = texteTalent(t, r); expect(s, t.id).not.toMatch(/[{}]|NaN|undefined/); expect(s, t.id).toMatch(/[.)]$/); }
    }
    for (const a of attaques) expect(texteSort(a), a.id).not.toMatch(/[{}]| 0 %/);
  });
  it('les armes ne se jouent pas pareil : cadence, portée ou forme propres', () => {
    const signature = armes.map(w => `${w.light.length}/${w.light.map(x => x.lock).join()}/${Math.max(...w.light.map(x => x.range))}/${w.chargeTime}`);
    expect(new Set(signature).size).toBe(10);
  });
});

/** 40 s de jeu qui déclenchent tout : chaque sort, combos, lourdes, coups reçus, esquive parfaite, parade, vie basse, victimes. */
function partie(cls: ClassId, t: Record<string, number>, branche: number) {
  const c = CLASSES[cls], arme = c.startWeapon;
  const b = banc({ cls, etat: { level: 30, talents: t, equip: { arme: { uid: 'a', base: '', name: '', slot: 'arme', rarity: 'commun', ilvl: 30, reqLevel: 1, weapon: arme, stats: { puissance: 180, critique: 30 }, upgrade: 0, look: { model: '', icon: '' }, value: 0 } } } });
  const s = b.sim, a = b.j; relaisLance(s);
  const m = s.spawn('mannequin', { x: 0, y: 0, z: 2.4 }, { level: 30, rank: 'boss', yaw: Math.PI });
  s.lockId = m.id;
  const frappe = () => s.apply(m, a, [{ t: 'degats', coef: 1.2, school: 'physique' }], { ability: WEAPONS.masse.heavy, parryable: true });
  const place = (d = 2.4) => { s.teleport(a, { x: 0, y: 0, z: 0 }); s.teleport(m, { x: 0, y: 0, z: d }); m.hp = m.maxHp * 0.3; };
  let suivi = 0;
  const tour = [...c.abilities.map(x => x.id), c.ult.id];
  for (const [i, id] of [...tour, ...barre(cls, branche)].entries()) {                                 // chaque sort, puis la barre de la branche, de loin pour les tireurs
    const d = i >= tour.length && WEAPONS[arme].ranged ? 12 : 2.4;
    place(d); a.res = a.maxRes * (i % 5 === 4 ? 1 : 0.65); a.res2 = a.maxRes2; a.hp = Math.max(a.hp, a.maxHp * 0.6);
    const proie = s.spawn('mannequin', { x: 1.5, y: 0, z: d + 0.2 }, { level: 30 }); proie.hp = proie.maxHp * 0.02;
    for (const x of [m, proie]) for (const st of ['poison', 'lepre', 'psaume', 'ralenti']) s.addStatus(a, x, st);
    if (cls === 'chronolame') s.addStatus(a, a, 'celerite', { stacks: 6 });
    b.avance(0.55); s.state.bar[0] = id; a.cds.delete(id); b.appuie(id === c.ult.id ? 'ult' : 's1'); b.avance(0.5); frappe(); b.avance(0.35);
    b.tient('leger').avance(0.6); b.tient('leger', false); b.appuie('art').avance(0.45);
    if (!proie.dead) s.kill(proie, a);
    suivi += a.res + a.res2 + a.hp + [...a.cds.values()].reduce((n, c) => n + c.ready, 0);
  }
  b.tient('leger').avance(3.2); b.tient('leger', false);
  b.avance(0.9); a.res = a.maxRes; b.appuie('lourd').avance(1.3);
  place(); b.appuie('roulade'); b.pas(3); frappe(); b.avance(1);                                      // esquive parfaite
  place(); a.yaw = 0; a.parryUntil = s.time + 0.3; frappe(); b.avance(0.8);                            // parade
  a.hp = a.maxHp * 0.32; frappe(); frappe(); b.avance(3.5);                                             // vie basse
  suivi += [...a.cds.values()].reduce((n, c) => n + c.ready, 0);
  return { b, suivi };
}
const trace = ({ b, suivi }: ReturnType<typeof partie>) => [suivi, b.evts('degats').filter(e => e.src !== e.dst).reduce((n, e) => n + e.amount, 0), b.evts('soin').length, b.evts('soin').reduce((n, e) => n + e.amount, 0), b.evts('statut').length, b.j.maxHp, b.j.stats.armure, b.j.stats.vitesse, b.sim.cls.abilities.reduce((n, x) => n + (b.sim.resolve(b.j, x.id).charges ?? 1), 0)].map(x => Math.round(x * 100)).join();

describe('chaque talent change la partie', () => {
  for (const c of L) it(c.name, () => {
    const { b } = partie(c.id, {}, 0); expect([b.evts('esquive_parfaite').length, b.evts('parade').length]).toEqual([1, 1]);
    const nu = [0, 1, 2].map(b => trace(partie(c.id, {}, b))), muets: string[] = [];
    for (const t of c.talents) {
      const r: Record<string, number> = { [t.id]: t.maxRank };
      if (trace(partie(c.id, r, t.branch)) === nu[t.branch]) muets.push(t.id);
    }
    expect(muets).toEqual([]);
  }, 30000);
});

describe('mécaniques', () => {
  const essai = (cls: ClassId, bar: string[], t: Record<string, number> = {}) => {
    const b = banc({ cls, etat: { level: 30, talents: t, bar: [...bar, '', '', '', ''].slice(0, 4) as never } }); relaisLance(b.sim);
    const m = b.sim.spawn('mannequin', { x: 0, y: 0, z: 2.4 }, { level: 30, rank: 'boss', yaw: Math.PI }); b.sim.lockId = m.id; b.j.res = b.j.maxRes; b.j.res2 = b.j.maxRes2;
    return { b, m, s: b.sim, a: b.j, a_: (id: string) => b.sim.status(b.j, id), m_: (id: string) => b.sim.status(m, id) };
  };
  const lance = (e: ReturnType<typeof essai>, k: ActionSlot, s = 1.4) => { e.b.appuie(k).avance(s); return e; };
  it('magicien : changer d’école donne Contraste, répéter non', () => {
    const e = essai('magicien', ['mag_brandon', 'mag_echarde']);
    lance(e, 's1'); expect(e.a_('contraste')).toBeFalsy(); lance(e, 's1'); expect(e.a_('contraste')).toBeFalsy(); lance(e, 's2', 0.7); expect(e.a_('contraste')).toBeTruthy();
  });
  it('voleur : le Point d’orgue suit les points de combo et les dépense', () => {
    const coup = (n: number) => { const e = essai('voleur', ['vol_orgue']); e.a.stats.critique = 0; e.a.res2 = n; lance(e, 's1', 0.8); expect(e.a.res2).toBe(0); return e.b.evts('degats').filter(x => x.ability === 'vol_orgue').reduce((x, y) => x + y.amount, 0); };
    expect(coup(5) / coup(1)).toBeCloseTo(5, 0);
  });
  it('voleur : le coup de surin dans le dos donne un point de plus', () => {
    const face = essai('voleur', ['vol_surin']), dos = essai('voleur', ['vol_surin']); dos.m.yaw = 0; face.a.res2 = dos.a.res2 = 0;
    lance(face, 's1', 0.4); lance(dos, 's1', 0.4); expect([face.a.res2, dos.a.res2]).toEqual([1, 2]);
  });
  it('forgerune : 100 Chaleur ouvrent la Surchauffe, la Trempe la ferme sans vider la forge', () => {
    const e = essai('forgerune', ['for_trempe', 'for_frappe']); lance(e, 's2', 0.7); expect(e.a_('surchauffe')).toBeTruthy(); const pv = e.a.hp; e.b.avance(1.2); expect(e.a.hp).toBeLessThan(pv);
    lance(e, 's1', 0.3); expect(e.a_('surchauffe')).toBeFalsy(); expect(e.a.res).toBeGreaterThan(30);
  });
  it('démoniste : un seul diablotin, deux avec la Deuxième signature, et le trait arrache une âme aux lépreux', () => {
    const n = (t: Record<string, number>) => { const e = essai('demoniste', ['dem_pacte'], t); lance(e, 's1'); e.b.j.cds.clear(); lance(e, 's1'); return [...e.s.actors.values()].filter(x => x.defId === 'fam_diablotin' && !x.dead).length; };
    expect([n({}), n({ dem_t_deuxieme: 1 })]).toEqual([1, 2]);
    const e = essai('demoniste', ['dem_trait', 'dem_lepre']); e.a.res2 = 0; lance(e, 's1'); expect(e.a.res2).toBe(0); lance(e, 's2'); lance(e, 's1'); expect(e.a.res2).toBe(1);
  });
  it('prêtre : le Verdict vaut sa Ferveur ; un Verdict plein ouvre deux Semonces instantanées', () => {
    const e = essai('pretre', ['pre_verdict', 'pre_semonce'], { pre_t_midi: 1 }); lance(e, 's1', 0.8); expect(e.a_('midi')?.stacks).toBe(2);
    const t = e.s.time; e.b.appuie('s2').avance(0.1); expect(e.a.cast).toBeNull(); expect(e.b.evts('incante').at(-1)!.dur).toBeGreaterThan(0.3); expect(e.s.time - t).toBeLessThan(0.2); expect(e.a_('midi')?.stacks).toBe(1);
  });
  it('sylvarque : le loup mord la Proie', () => {
    const e = essai('sylvarque', ['syl_loup', 'syl_trait']); lance(e, 's1'); lance(e, 's2', 5);
    const loup = [...e.s.actors.values()].find(x => x.defId === 'fam_loup')!; expect(e.b.evts('degats').filter(x => x.src === loup.id && x.dst === e.m.id).length).toBeGreaterThan(1);
  });
  it('chronolame : la plaie se rouvre 1,2 s plus tard, le Rappel ramène en arrière', () => {
    const e = essai('chronolame', ['chr_entaille', 'chr_rappel']); lance(e, 's1', 0.6); const n = e.b.evts('degats').length; e.b.avance(1); expect(e.b.evts('degats').length).toBe(n + 1);
    e.s.teleport(e.a, { x: 0, y: 0, z: -30 }); e.b.avance(3.2); e.b.va(0, -1).avance(2); e.b.va(0, 0); const z = e.a.pos.z; e.b.appuie('s2').avance(0.3); expect(Math.hypot(e.a.pos.x, e.a.pos.z + 30)).toBeLessThan(Math.abs(z + 30));
  });
  it('chronolame : la Stase fige un monstre et rend une part des coups reçus', () => {
    const e = essai('chronolame', ['chr_stase']); const x = e.s.spawn('mannequin', { x: 0, y: 0, z: 2.4 }, { level: 30 }); x.maxHp = x.hp = 1e6; e.s.lockId = x.id; e.m.gone = true;
    lance(e, 's1', 0.5); expect(e.s.status(x, 'fige')).toBeTruthy(); e.s.apply(e.a, x, [{ t: 'degats', coef: 5, school: 'physique' }], { ability: WEAPONS.epee.heavy }); const pv = x.hp; e.b.avance(2.4); expect(x.hp).toBeLessThan(pv);
  });
  it('les trois ultimes à code dédié frappent douze à quatorze fois', () => {
    for (const [c, id, n] of [['voleur', 'vol_mille', 14], ['chronolame', 'chr_minuit', 12]] as const) { const e = essai(c, []); lance(e, 'ult', 4); expect(e.b.evts('degats').filter(x => x.ability === id).length, id).toBe(n); }
    const e = essai('sylvarque', []); lance(e, 'ult', 2); expect([...e.s.actors.values()].filter(x => x.defId === 'fam_loup').length).toBe(3); e.b.avance(9); expect([...e.s.actors.values()].filter(x => x.defId === 'fam_loup' && !x.dead && !x.gone).length).toBe(0);
  });
});

it('équilibre : à équipement égal, aucune classe ne s’échappe (mesure courte, le détail est dans docs/EQUILIBRE.md)', () => {
  const d = L.map(c => Math.max(...([0, 1, 2] as const).map(branche => mesure({ cls: c.id, branche, niveau: 30, duree: 45 }).dps)));
  expect(Math.max(...d) / Math.min(...d)).toBeLessThan(1.35);
}, 20000);
