import { describe, expect, it } from 'vitest';
import { BOSSES, OBJETS_BOSS, STATUTS_BOSS } from '../src/data/bosses';
import { MONSTERS } from '../src/data/monsters';
import { CLASSES_TEST, combat, duel } from '../src/labs/boss_robot';
import { registry } from '../src/sim/api';
import type { Effect } from '../src/sim/types';

const ids = Object.keys(BOSSES);
/** laisse partir les timers et le script du boss sans que personne ne joue */
const joue = (d: ReturnType<typeof duel>, max = 600) => { for (let n = max * 60; n > 0 && d.pas(); n--); return d; };

describe('fiches', () => {
  it('12 boss complets, branchés sur le noyau', () => {
    expect(ids).toHaveLength(12);
    for (const id of ids) {
      const b = BOSSES[id];
      expect(b.mecaniques.filter(m => !m.heroique).length, id).toBeGreaterThanOrEqual(5);
      expect(b.mecaniques.filter(m => m.heroique), id).toHaveLength(1);
      expect(registry.bosses[id], id).toBeDefined(); expect(registry.data.monsters[id]).toBe(b);
      for (const t of [b.titre, b.entree, b.victoire, b.signature, b.codex]) expect(t, id).toBeTruthy();
      expect(b.butin.length, id).toBeGreaterThan(0);
    }
    for (const id in { ...OBJETS_BOSS }) expect(MONSTERS[id], `${id} ne doit pas masquer le bestiaire`).toBeUndefined();
    for (const id in STATUTS_BOSS) expect(registry.statuses[id]).toBeDefined();
  });
});

describe.each(ids)('%s', id => {
  it.each([false, true])('annonce tous ses coups, ne cite que des statuts et créatures connus (héroïque : %s)', heroique => {
    const d = duel(id, 'guerrier', 'moyen', { heroique, graine: 2 }), poser = d.sim.telegraph.bind(d.sim), fautes = new Set<string>();
    d.sim.telegraph = (src, o) => {
      const effets: Effect[] = o.effects ?? [];
      if (src === d.b) {
        if (effets.some(e => e.t === 'degats') && o.delay < (o.shape.k === 'cone' && o.shape.r < 12 ? 0.6 : 1)) fautes.add(`${d.b.anim.tag} ${JSON.stringify(o.shape)} annoncé ${o.delay} s`);
        for (const e of effets) if (e.t === 'statut' && !registry.statuses[e.id] && !registry.data.statuses[e.id]) fautes.add(`statut inconnu ${e.id}`);
      }
      return poser(src, o);
    };
    joue(d); expect([...fautes]).toEqual([]);
    expect(d.b.dead || d.sim.player.dead).toBe(true);
  });
  it('un débutant qui ignore tout perd au niveau du boss', () => {
    for (const cls of CLASSES_TEST) expect(combat(id, cls, 'debutant').gagne, cls).toBe(false);
  });
  it('un joueur habile gagne avec cinq niveaux de moins', () => {
    // majorité sur trois classes : la réussite exacte par classe est dans docs/BOSS.md
    const g = ['guerrier', 'voleur', 'sylvarque'].filter(c => [1, 2].some(graine => combat(id, c as never, 'expert', { graine }).gagne));
    expect(g.length).toBeGreaterThanOrEqual(2);
  }, 60_000);
});

describe('déroulement', () => {
  it('le boss se remet en place si le héros tombe, et ne laisse ni renfort ni zone derrière lui', () => {
    const d = duel('tissombre', 'voleur', 'debutant'), { sim, b } = d, maison = { ...b.pos };
    joue(d); expect(sim.player.dead).toBe(true);
    const vide = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set<never>(), held: new Set<never>(), released: new Set<never>() };
    for (let i = 0; i < 300; i++) sim.step(1 / 60, vide);
    expect(b.hp).toBe(b.maxHp); expect(b.pos.x).toBeCloseTo(maison.x); expect(b.pos.z).toBeCloseTo(maison.z);
    expect([...sim.actors.values()].filter(a => a !== b && a.faction === 'ennemi')).toEqual([]);
  });
  it('mourir au milieu de son propre script ne casse rien', () => {
    const d = duel('grolk', 'guerrier', 'expert'), fins: boolean[] = [], emit = d.sim.emit.bind(d.sim);
    d.sim.emit = e => { if (e.t === 'boss_fin') fins.push(e.win); emit(e); };
    for (let i = 0; i < 300; i++) d.pas();
    // des épines mortelles : tout coup reçu tue le boss depuis l'intérieur du script qui frappe
    const appliquer = d.sim.apply.bind(d.sim); d.sim.apply = (s, c, e, o) => { appliquer(s, c, e, o); if (s === d.b) d.sim.kill(d.b, d.sim.player); };
    d.b.hp = d.b.maxHp; joue(d, 120); d.sim.kill(d.b, d.sim.player); d.pas();
    expect(fins).toEqual([true]);
  });
  it('les Failles ajoutent leurs modificateurs selon le palier', () => {
    const zones = (palier: number) => { const d = duel('ossevain', 'guerrier', 'moyen', { palier }), l = new Set<string>(), t = d.sim.telegraph.bind(d.sim); d.sim.telegraph = (s, o) => { l.add(o.vfx ?? ''); return t(s, o); }; joue(d, 60); return l; };
    const un = zones(1), six = zones(6);
    expect(un.has('puits_gravite')).toBe(false); expect(six.has('puits_gravite')).toBe(true); expect(six.has('etoile')).toBe(true);
  });
});
