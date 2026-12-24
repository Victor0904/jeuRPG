// Sauvegarde : aller-retour, versions, fichiers abîmés, emplacements, export et import.
import { describe, expect, it } from 'vitest';
import '../src/sim/index';
import { SLOTS } from '../src/data/items';
import { equip, give } from '../src/sim/inventory';
import { makeItem } from '../src/sim/loot';
import { newState } from '../src/sim/progress';
import { Rng } from '../src/sim/rng';
import { checksum, deleteSlot, fileName, importFile, listSlots, loadSlot, MIGRATIONS, pack, repair, saveSlot, unpack, VERSION, type Store } from '../src/sim/save';
import { restock } from '../src/sim/shop';
import type { PlayerState } from '../src/sim/types';
import { banc } from './noyau-banc';

const memory = (): Store & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
/** Partie avancée : équipement, sac, forge, quêtes, boutique, Codex. */
function rich(): PlayerState {
  const r = new Rng(4), rand = () => r.next(), st = newState({ name: 'Héloïse d’Œuf', cls: 'voleur', race: 'elfe', sex: 'f', look: { skin: 2, hair: 4, hairColor: '#a5522f', eyes: '#5a7a6a' } }, 9);
  st.level = 23; st.xp = 412; st.gold = 98765; 
  for (const slot of SLOTS) { const it = makeItem(rand, { cls: 'voleur', ilvl: 24, rarity: 'epique', slot }); give(st, it); equip(st, it.uid); }
  for (let i = 0; i < 12; i++) give(st, makeItem(rand, { cls: 'voleur', ilvl: 25, rarity: i < 3 ? 'legendaire' : 'rare' }));
  st.bag[0].upgrade = 7; st.transmo = { torse: 'cuir_a_torse' }; st.consumables = { potion_vie: 12, eclat_ambre: 31 }; st.discovered = ['clairmoulin', 'hautebrise']; st.waypoints = ['autel_moissons']; st.opened = ['crique_contrebande'];
  st.quests = { p1_feu: { state: 'rendue', counts: [5] }, p1_autel: { state: 'prete', counts: [1, 2] }, s_soupe: { state: 'active', counts: [2] } }; st.tracked = 's_soupe';
  st.mounts = { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: ['cheval_bai', 'dragon_bronze'] }; st.codex = { loup: { kills: 44, best: 'ultra' } }; st.bosses = { grolk: { kills: 3, heroic: 1, bestUnder: 2, bestTime: 91.4 } };
  st.faille = 4; st.pity = { rare: 3, ultra: 40, legendaire: 88 }; st.pos = { x: -1200.5, y: 44.2, z: 1800 }; st.yaw = 1.2; st.time = 9001; st.playtime = 7200; st.stats = { morts: 12, premiere_grolk: 1 };
  restock(st, rand);
  return st;
}

describe('aller-retour', () => {
  it('tout revient à l’identique', () => { const st = rich(), back = unpack(pack(st)); expect(back.ok).toBe(true); if (back.ok) expect(back.state).toEqual(st); });
  it('la simulation sauvegardée repart avec les mêmes statistiques', () => {
    const b = banc({ cls: 'voleur', etat: { ...rich(), pos: { x: 3, y: 0, z: 9 } } }); b.va(1, 0).avance(1); b.sim.serialize();
    const l = unpack(pack(b.sim.state)); if (!l.ok) throw new Error(l.why); const c = banc({ cls: 'voleur', etat: l.state }); c.sim.recompute(c.j);
    expect(c.j.stats).toEqual(b.j.stats); expect(c.j.maxHp).toBe(b.j.maxHp); expect(c.j.pos.x).toBeCloseTo(b.j.pos.x, 5);
  });
});

describe('fichiers abîmés', () => {
  it('un texte tronqué, modifié ou étranger est refusé avec une raison', () => {
    const t = pack(rich());
    for (const bad of ['', 'bonjour', '{}', 'null', '[]', t.slice(0, -40), t.replace('98765', '99999'), t.replace('"ambrelune"', '"autre"'), t.replace(`"v":${VERSION}`, '"v":99')]) { const r = unpack(bad); expect(r.ok).toBe(false); if (!r.ok) expect(r.why.length).toBeGreaterThan(10); }
  });
  it('un contenu déraillé mais signé est remis en état, jamais propagé', () => {
    const st = rich() as any; Object.assign(st, { gold: -5, level: 400, xp: NaN, bag: [null, 3, { uid: 'x' }, ...st.bag, st.bag[0]], quests: { inconnue: { state: 'active', counts: [1] }, constructor: { state: 'active' }, s_soupe: { state: 'prete', counts: [1, 5] }, p1_feu: 'oui' }, codex: { loup: null }, bar: ['a', 'b'], pos: { x: 1e9, y: 0, z: 0 }, mounts: null, talents: { faux: 9, vol_x: 'a' }, consumables: { potion_vie: 9999, poison: 3 }, equip: { torse: st.equip.jambes } });
    const s = JSON.stringify(st), r = unpack(`{"format":"ambrelune","v":${VERSION},"saved":1,"check":"${checksum(s)}","state":${s}}`); if (!r.ok) throw new Error(r.why); const o = r.state;
    expect(o.gold).toBe(0); expect(o.level).toBe(30); expect(o.xp).toBe(0); expect(o.bag).toEqual(rich().bag); expect(o.quests).toEqual({ s_soupe: { state: 'active', counts: [1] } }); expect(o.bar.length).toBe(4); expect(Math.abs(o.pos.x)).toBeLessThan(3072);
    expect(o.consumables).toEqual({ potion_vie: 20 }); expect(o.equip.torse).toBeUndefined(); expect(o.equip.arme).toBeTruthy(); expect(o.mounts).toEqual({ cheval: null, dragon: null, looks: [] }); const b = banc({ cls: 'voleur', etat: { ...o, pos: { x: 0, y: 0, z: 0 } } }); b.avance(0.2); expect(b.j.hp).toBeGreaterThan(0);
  });
  it('un fichier importé ne peut pas glisser de balise dans l’interface', () => {
    const st = rich(); st.name = '<img src=x>'; st.bag[0].name = 'Épée<script>'; const r = unpack(pack(st)); if (!r.ok) throw new Error(r.why); expect(JSON.stringify(r.state)).not.toMatch(/[<>]/);
  });
  it('sans classe valide, il n’y a pas de héros', () => { expect(repair({ name: 'X', cls: 'boulanger' })).toBeNull(); expect(repair({ cls: 'guerrier' })).toBeNull(); });
});

describe('versions', () => {
  it('une sauvegarde de version 0 traverse toutes les migrations', () => {
    const { looks: _, pity: __, transmo: ___, shop: ____, ...old } = rich(), s = JSON.stringify({ ...old, mounts: { cheval: 'cheval_bai', dragon: null } }), r = unpack(`{"format":"ambrelune","v":0,"saved":5,"check":"${checksum(s)}","state":${s}}`);
    if (!r.ok) throw new Error(r.why); expect(r.state.pity).toEqual({ rare: 0, ultra: 0, legendaire: 0 }); expect(r.state.looks).toEqual([]); expect(r.state.mounts.cheval).toBe('cheval_bai'); expect(r.state.gold).toBe(98765);
  });
  it('chaque version jusqu’à l’actuelle a sa migration', () => { for (let v = 0; v < VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf('function'); });
});

describe('emplacements', () => {
  it('trois emplacements indépendants, copie de secours, suppression', () => {
    const s = memory(), a = rich(), b = { ...rich(), name: 'Second', level: 4 }; expect(listSlots(s).every((x) => x.empty)).toBe(true);
    expect(saveSlot(1, a, s).ok).toBe(true); expect(saveSlot(2, b, s).ok).toBe(true); expect(listSlots(s).map((x) => x.state?.name)).toEqual([a.name, 'Second', undefined]);
    expect(saveSlot(1, { ...a, gold: 1 }, s).ok).toBe(true); s.m.set('ambrelune.partie.1', s.m.get('ambrelune.partie.1')!.slice(0, 500));
    const l = loadSlot(1, s); expect(l).toMatchObject({ ok: true, rescued: true }); if (l.ok) expect(l.state.gold).toBe(98765);
    expect(saveSlot(1, a, s).ok).toBe(true); expect(unpack(s.m.get('ambrelune.partie.1.secours')).ok, 'une copie abîmée ne remplace pas la bonne').toBe(true);
    s.m.set('ambrelune.partie.2', 'cassé'); expect(listSlots(s)[1].damaged).toBeTruthy(); deleteSlot(1, s); expect(listSlots(s)[0].empty).toBe(true); expect([...s.m.keys()].some((k) => k.includes('.1'))).toBe(false);
  });
  it('un navigateur plein donne une raison, pas une exception', () => { const s = memory(); s.setItem = () => { throw new Error('QuotaExceeded'); }; expect(saveSlot(1, rich(), s)).toMatchObject({ ok: false, why: expect.stringContaining('exportez') }); });
  it('export puis import par fichier', async () => {
    const st = rich(); expect(fileName(st, new Date('2026-12-24T10:00:00Z'))).toBe('ambrelune-heloiseduf-niv23-2026-12-24.json');
    const r = await importFile(new Blob([pack(st)])); expect(r.ok).toBe(true); if (r.ok) expect(r.state).toEqual(st); expect((await importFile(new Blob(['x']))).ok).toBe(false);
  });
});
