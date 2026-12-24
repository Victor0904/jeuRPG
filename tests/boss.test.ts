import { describe, expect, it } from 'vitest';
import { BOSSES, OBJETS_BOSS, STATUTS_BOSS } from '../src/data/bosses';
import { MONSTERS } from '../src/data/monsters';
import { CLASSES_TEST, combat, dedans, duel } from '../src/labs/boss_robot';
import { chemin } from '../src/sim/ai/chemin';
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
      expect(b.mecaniques.filter(m => m.heroique), id).toHaveLength(3);      // la sienne, la marque du défi et l'étendard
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
  }, 60_000);
  it('attend la fin de son entrée en scène avant de frapper', () => {
    const d = duel(id, 'guerrier', 'moyen'), t0 = d.sim.time; let premier = Infinity, engage = Infinity;
    d.sim.telegraph = (poser => (src, o) => { if (src === d.b) premier = Math.min(premier, d.sim.time); return poser(src, o); })(d.sim.telegraph.bind(d.sim));
    for (let n = 30 * 60; n > 0 && premier === Infinity && d.pas(); n--) if (engage === Infinity && d.b.anim.tag === 'apparait' && d.b.anim.dur > 3) engage = d.sim.time;
    expect(engage).toBeLessThan(t0 + 10); expect(premier - engage).toBeGreaterThanOrEqual(BOSSES[id].arrivee! - 0.05); expect(premier).toBeLessThan(Infinity);
  });
  it.each([false, true])('laisse toujours une issue : un abri à portée, un pas de côté, ou une roulade à la fois (héroïque : %s)', heroique => {
    const fautes: string[] = [];
    for (const graine of [1, 2]) {
      const d = duel(id, 'guerrier', 'moyen', { heroique, graine }), p = d.sim.player; let vues: { o: Parameters<typeof d.sim.telegraph>[1]; tire: number }[] = [], neuves = 0, roulade = -9;
      d.sim.telegraph = (poser => (src, o) => { if (src === d.b && o.kind !== 'parade' && o.kind !== 'allie' && !o.follow) { vues.push({ o: { ...o, pos: { ...o.pos } }, tire: d.sim.time + o.delay }); neuves++; } return poser(src, o); })(d.sim.telegraph.bind(d.sim));
      for (let n = 400 * 60; n > 0 && d.pas(); n--) {
        if (!neuves) continue;
        const now = d.sim.time, z = vues[vues.length - 1]; neuves = 0; vues = vues.filter(v => v.tire > now - 0.1);
        const groupe = vues.filter(v => Math.abs(v.tire - z.tire) < 0.2), abris = groupe.filter(v => v.o.kind === 'refuge'), coups = groupe.filter(v => v.o.kind === 'esquive' && v.o.effects?.some(e => e.t === 'degats' && e.coef >= 1));
        if (!abris.length && !coups.length) continue;
        const dans = (v: typeof z, x: number, y: number, m: number) => dedans(v.o.shape, v.o.pos, v.o.yaw ?? 0, x, y, m), pas = 7 * (z.tire - now - 0.35); let issue = false;      // 7 m/s, un tiers de seconde pour comprendre
        for (let r = 0; r <= pas && !issue; r += 0.4) for (let i = 0; i < 24 && !issue; i++) {
          const x = p.pos.x + Math.sin(i * Math.PI / 12) * r, y = p.pos.z + Math.cos(i * Math.PI / 12) * r;
          if (Math.hypot(x - d.C.x, y - d.C.z) < d.R - 0.4) issue = abris.length ? abris.some(v => dans(v, x, y, -0.2)) : !coups.some(v => dans(v, x, y, 0.35));
        }
        if (issue) continue;
        const quoi = `${d.b.anim.tag} ${z.o.vfx ?? ''} ${JSON.stringify(z.o.shape)}`;
        if (abris.length) fautes.push(`abri hors de portée : ${quoi}`);
        else if (z.tire - roulade > 0.35 && z.tire - roulade < 0.75) fautes.push(`deux roulades en ${(z.tire - roulade).toFixed(2)} s : ${quoi}`);
        roulade = Math.max(roulade, z.tire);
      }
    }
    expect(fautes).toEqual([]);
  }, 60_000);
  it('un débutant qui ignore tout perd au niveau du boss', () => {
    for (const cls of CLASSES_TEST) expect(combat(id, cls, 'debutant').gagne, cls).toBe(false);
  }, 60_000);
  it('un joueur habile gagne avec cinq niveaux de moins', () => {
    // majorité sur trois classes : la réussite exacte par classe est dans docs/BOSS.md
    const g = ['guerrier', 'voleur', 'sylvarque'].filter(c => [1, 2].some(graine => combat(id, c as never, 'expert', { graine }).gagne));
    expect(g.length).toBeGreaterThanOrEqual(2);
  }, 60_000);
});

describe('approche', () => {
  it.each(['ossevain', 'sylvain', 'kharzul', 'ymirok'])('%s rejoint le héros malgré les piliers de sa vraie salle', id => {
    const d = duel(id, 'guerrier', 'debutant', { reel: true }), { sim, b } = d, p = sim.player, v = BOSSES[id].speed; let s = 11; const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const libre = () => { for (;;) { const y = R() * 6.283, r = Math.sqrt(R()) * (d.R - 2), q = sim.groundAt(d.C.x + Math.sin(y) * r, d.C.z + Math.cos(y) * r); if (!sim.space.collide({ ...q }, b.radius + 0.1, 2)) return q; } };
    const bloques: string[] = [];
    for (let i = 0; i < 60; i++) {
      const de = libre(), vers = id === 'ossevain' && !i ? sim.groundAt(132.7, -3.4) : libre(); Object.assign(b.pos, de); Object.assign(p.pos, vers); const max = sim.dist(b, p) * 1.6 / v + 2;
      let t = 0; for (; t < max && sim.dist(b, p) > 2.5; t += 1 / 60) { sim.time += 1 / 60; const y = chemin(sim, b, p.pos); sim.move(b, Math.sin(y) * v, Math.cos(y) * v, 1 / 60); }
      if (t >= max) bloques.push(`${de.x.toFixed(1)},${de.z.toFixed(1)} → ${vers.x.toFixed(1)},${vers.z.toFixed(1)}`);
    }
    expect(bloques).toEqual([]);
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
