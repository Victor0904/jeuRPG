import { beforeEach, describe, expect, it } from 'vitest';
import '../src/sim/index';
import { banc, type Banc } from './noyau-banc';
import { makeItem } from '../src/sim/loot';
import { newState } from '../src/sim/progress';
import { Rng } from '../src/sim/rng';
import { CLASSES, texteTalent } from '../src/data/classes';
import { BOSSES } from '../src/data/bosses';
import { LOOT } from '../src/data/loot';
import { registry } from '../src/sim/api';
import { MONTURES } from '../src/ui/panels/ordres';
import * as L from '../src/ui/panels/logique';
import type { ClassId, Rarity, Slot } from '../src/sim/types';

const r = new Rng(42), rand = () => r.next();
function heros(cls: ClassId = 'guerrier', level = 20): Banc {
  const st = { ...newState({ name: 'Essai', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 1, hairColor: '#000', eyes: '#000' } }, 5), level };
  const b = banc({ cls, etat: st });
  return b;
}
const objet = (b: Banc, rarity: Rarity, ilvl = 20, slot?: Slot) => { const it = makeItem(rand, { cls: b.sim.state.cls, ilvl, rarity, slot }); b.sim.state.bag.push(it); return it; };

describe('sac', () => {
  let b: Banc; beforeEach(() => { b = heros(); });
  it('trie sans perdre d’objet, le plus rare devant', () => {
    for (const x of ['commun', 'epique', 'rare', 'legendaire', 'inhabituel', 'commun'] as Rarity[]) objet(b, x);
    for (const t of L.TRIS) {
      const uids = L.trie(b.sim.state, t.id); expect(new Set(uids)).toEqual(new Set(b.sim.state.bag.map((i) => i.uid)));
      expect(b.sim.cmd({ t: 'ranger', uids }).ok).toBe(true); expect(b.sim.state.bag.map((i) => i.uid)).toEqual(uids);
    }
    b.sim.cmd({ t: 'ranger', uids: L.trie(b.sim.state, 'rarete') });
    expect(b.sim.state.bag[0].rarity).toBe('legendaire');
  });
  it('refuse un ordre périmé ou en double', () => {
    const a = objet(b, 'rare'), c = objet(b, 'rare');
    expect(b.sim.cmd({ t: 'ranger', uids: [a.uid] }).ok).toBe(false);
    expect(b.sim.cmd({ t: 'ranger', uids: [a.uid, a.uid] }).ok).toBe(false);
    expect(b.sim.state.bag).toEqual([a, c]);
  });
  it('un objet verrouillé ne se vend pas, ne se jette pas et n’est pas du rebut', () => {
    const it_ = objet(b, 'commun', 1); expect(L.rebut(b.sim.state, 'commun', false)).toContain(it_);
    b.sim.cmd({ t: 'verrouiller', uid: it_.uid });
    expect(b.sim.cmd({ t: 'vendre', uid: it_.uid }).ok).toBe(false); expect(b.sim.cmd({ t: 'jeter', uid: it_.uid }).ok).toBe(false);
    expect(L.rebut(b.sim.state, 'commun', false)).toHaveLength(0);
    b.sim.cmd({ t: 'verrouiller', uid: it_.uid }); expect(it_.verrou).toBeUndefined();
    expect(b.sim.cmd({ t: 'vendre', uid: it_.uid }).ok).toBe(true);
  });
  it('le rebut laisse ce qui améliore le héros', () => {
    const bon = objet(b, 'rare', 22, 'tete'); expect(L.gain(b.sim.state, bon)!).toBeGreaterThan(0);
    expect(L.rebut(b.sim.state, 'rare')).not.toContain(bon); expect(L.rebut(b.sim.state, 'rare', false)).toContain(bon);
  });
});

describe('écurie', () => {
  it('vend, réclame et refuse au bon moment', () => {
    const b = heros('guerrier', 12), st = b.sim.state, prend = (look: string) => b.sim.cmd({ t: 'monture_prend', look }).ok;
    st.gold = 5000; expect(prend('cheval_blanc')).toBe(false);                          // pas encore de cheval
    st.mounts = { cheval: 'cheval_bai', dragon: null, looks: ['cheval_bai'] };
    expect(prend('cheval_bai')).toBe(false); expect(prend('cheval_noir')).toBe(false); expect(prend('cheval_blanc')).toBe(true);
    expect(st.gold).toBe(3900); expect(st.mounts.cheval).toBe('cheval_blanc'); expect(prend('cheval_blanc')).toBe(false);
    expect(prend('cheval_spectral')).toBe(false); st.bosses.ossevain = { kills: 1, heroic: 1, bestUnder: 0, bestTime: 60 }; expect(prend('cheval_spectral')).toBe(true); expect(st.gold).toBe(3900);
    st.bosses.ymirok = { kills: 1, heroic: 1, bestUnder: 0, bestTime: 60 }; expect(prend('dragon_givre')).toBe(false);
  });
});

describe('statistiques', () => {
  it('les sources retombent sur la valeur affichée', () => {
    for (const cls of Object.keys(CLASSES) as ClassId[]) {
      const b = heros(cls, 18), s = b.sim.player.stats, st = b.sim.state;
      for (const k of ['puissance', 'vie', 'armure', 'critique', 'endurance'] as const) expect(L.sources(k, s, st).reduce((a, x) => a + x[1], 0)).toBeCloseTo(s[k], 0);
      expect(L.sources('vie', s, st).some(([n]) => n.startsWith('Talents'))).toBe(false);
    }
  });
});

describe('talents', () => {
  it('l’état affiché prédit toujours la réponse du noyau', () => {
    for (const cls of Object.keys(CLASSES) as ClassId[]) {
      const b = heros(cls, 30), c = CLASSES[cls], st = b.sim.state;
      for (let i = 0; i < 400; i++) {
        const t = c.talents[Math.floor(rand() * c.talents.length)], e = L.etatTalent(st, c, t), avant = st.talents[t.id] ?? 0;
        expect(b.sim.cmd({ t: 'talent', id: t.id }).ok, `${t.id} ${JSON.stringify(e)}`).toBe(e.ok); expect(st.talents[t.id] ?? 0).toBe(avant + (e.ok ? 1 : 0));
      }
      const p = L.points(st, c); expect(p.libres + p.branches[0] + p.branches[1] + p.branches[2]).toBe(29);
    }
  });
  it('le texte découpé est celui des classes', () => {
    for (const c of Object.values(CLASSES)) for (const t of c.talents) for (let k = 0; k <= t.maxRank; k++) expect(L.morceaux(t, k).map((x) => x.texte).join('').replace(/−/g, '-')).toBe(texteTalent(t, k).replace(/−/g, '-').replace(/^Clé de voûte\. /, ''));   // la bulle porte déjà la mention
  });
});

describe('sorts', () => {
  it('aucune accolade ne reste dans les textes', () => {
    for (const c of Object.values(CLASSES)) for (const a of [...c.abilities, c.ult]) expect(L.texteChiffre(a, 100).map((x) => x.texte).join('')).not.toMatch(/[{}]/);
    for (const w of Object.values(registry.data.weapons)) for (const a of [...w.light, w.heavy, w.heavyCharged, w.art]) expect(L.texteChiffre(a, 100).map((x) => x.texte).join('')).not.toMatch(/[{}]/);
  });
});

describe('donjons', () => {
  it('les boss des montures existent', () => { for (const m of MONTURES) if (m.boss) expect(BOSSES[m.boss], m.id).toBeTruthy(); });
  it('chaque instance a son boss', () => { for (const b of Object.values(BOSSES)) expect(L.bossDe(b.instance)).toBe(b); expect(Object.keys(BOSSES)).toHaveLength(12); });
  it('les pourcentages suivent les tables de butin', () => {
    const st = heros().sim.state, b = BOSSES.grolk, x = L.butinBoss(b, st), leg = x.raretes.find((q) => q.r === 'legendaire')!;
    expect(leg.pct).toBeCloseTo(LOOT.boss[0].rarity.legendaire, 5);                 // une seule ligne en donne
    expect(L.butinBoss(b, st, { premiere: true }).raretes.find((q) => q.r === 'legendaire')!.pct).toBeGreaterThan(leg.pct + 10);
    const h = L.butinBoss(b, st, { heroique: true }); expect(h.raretes.find((q) => q.r === 'epique')!.pct).toBeGreaterThan(x.raretes.find((q) => q.r === 'epique')!.pct);
    expect(x.pouvoirs.reduce((s, p) => s + p.pct, 0)).toBeLessThanOrEqual(leg.pct + x.raretes.find((q) => q.r === 'relique')!.pct + 1e-6);
  });
});

describe('garde-robe', () => {
  it('dit d’où vient chaque apparence, comme la fabrique de butin', () => {
    expect(L.origineLook('plaques_a_torse', 'torse', { armor: 'plaques' })).toEqual({ rare: 1, epique: 0 });
    expect(L.origineLook('plaques_c_torse', 'torse', { armor: 'plaques' })).toEqual({ rare: 21, epique: 11 });
    expect(L.origineLook('epee_leg', 'arme', { weapon: 'epee' })).toBeNull();
  });
});
