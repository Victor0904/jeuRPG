// Comportement des monstres sur le vrai noyau, en terrain plat.
import { beforeEach, describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/index';
import { AFFIXES, STATUTS_MONSTRES } from '../src/data/affixes';
import { STATUSES } from '../src/data/statuses';
import { CHAMPIONS, MONSTERS, PAR_DONJON, PAR_ZONE, TROUPES } from '../src/data/monsters';
import { MAX_CONTACT } from '../src/sim/ai/foule';
import { memoire } from '../src/sim/ai/memoire';
import { joueur, mondePlat, type Rocher } from '../src/labs/ia-monde';
import type { Actor, Effect, Intent, SimEvent } from '../src/sim/types';

const rien = (): Intent => ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() });
let sim: Sim, vus: SimEvent[];
const neuf = (o: { level?: number; rochers?: Rocher[]; graine?: number } = {}) => { sim = new Sim({ world: mondePlat(o), state: joueur(o.level ?? 10), seed: o.graine ?? 7 }); vus = []; };
const avance = (s: number, f?: (t: number) => void | Intent) => {
  for (let i = 0, n = Math.round(s * 60); i < n; i++) { const r = f?.(i / 60); sim.step(1 / 60, r || rien()); vus.push(...sim.events); sim.events.length = 0; }
};
const ici = (x: number, z: number) => ({ x, y: 0, z });
const poser = (id: string, x: number, z: number, o: Parameters<Sim['spawn']>[2] = {}) => sim.spawn(id, ici(x, z), { level: 10, ...o });
const immortel = () => { sim.player.base.vie = sim.player.maxHp = sim.player.hp = 1e9; };
const etat = (a: Actor) => memoire(sim, a).etat;
const loin = (a: Actor) => Math.hypot(a.pos.x - sim.player.pos.x, a.pos.z - sim.player.pos.z);
beforeEach(() => neuf());

describe('bestiaire', () => {
  const tous = Object.values(MONSTERS).filter((m) => m.family !== 'convoi');
  it('compte au moins 32 monstres et couvre zones et instances', () => {
    expect(tous.length).toBeGreaterThanOrEqual(32);
    for (const z of ['valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'] as const) expect(PAR_ZONE[z].length, z).toBeGreaterThanOrEqual(5);
    for (const d of ['cuivre_creux', 'crypte', 'ambre_noir', 'racines', 'galeries', 'temple', 'sang_soleil', 'tombeau', 'givrefer_mine', 'loup_blanc', 'forge', 'trone', 'faille'] as const) expect(PAR_DONJON[d].length, d).toBeGreaterThanOrEqual(3);
  });
  it('donne 2 à 4 attaques à chacun, et tout coup qui blesse fort est annoncé', () => {
    for (const m of tous) {
      expect(m.abilities.length, m.id).toBeGreaterThanOrEqual(2); expect(m.abilities.length, m.id).toBeLessThanOrEqual(4);
      expect(new Set(m.abilities.map((a) => a.id)).size, m.id).toBe(m.abilities.length);
      for (const a of m.abilities) {
        const annoncee = !!a.cast || a.actions.some((x) => x.t === 'zone' && x.telegraph && (x.delay ?? 0) >= 0.35), blesse = a.actions.some((x) => 'effects' in x && x.effects?.some((e) => e.t === 'degats'));
        if (blesse) expect(annoncee, `${m.id}/${a.id}`).toBe(true);
        for (const x of a.actions) if (x.t === 'zone' && x.telegraph === 'esquive' && !x.dur) for (const e of x.effects) if (e.t === 'degats' && e.coef >= 1.8) expect(x.delay, `${m.id}/${a.id}`).toBeGreaterThanOrEqual(0.7);
        if (a.ia?.suite) expect(m.abilities.some((b) => b.id === a.ia!.suite), a.id).toBe(true);
      }
    }
  });
  it('ne cite que des statuts, monstres et affixes existants', () => {
    const statuts = new Set([...Object.keys(STATUSES), ...STATUTS_MONSTRES.map((s) => s.id)]);
    const fx = (l: Effect[] | undefined, ou: string) => { for (const e of l ?? []) if (e.t === 'statut') expect(statuts.has(e.id), `${ou} : ${e.id}`).toBe(true); };
    for (const m of tous) for (const a of m.abilities) for (const x of a.actions) { if ('effects' in x && x.effects) fx(x.effects, a.id); if (x.t === 'elan') fx(x.hit, a.id); if (x.t === 'invoque') expect(MONSTERS[x.def], a.id).toBeTruthy(); }
    for (const a of Object.values(AFFIXES)) { fx(a.onHit, a.id); for (const x of [...(a.onDeath ?? []), ...(a.every?.actions ?? [])]) if ('effects' in x) fx(x.effects, a.id); }
    expect(Object.keys(AFFIXES)).toHaveLength(14);
    for (const c of Object.values(CHAMPIONS)) { expect(MONSTERS[c.def]).toBeTruthy(); for (const id of c.affixes) expect(AFFIXES[id], id).toBeTruthy(); }
    for (const t of Object.values(TROUPES)) for (const id of [...t.embuscade[0], t.embuscade[1], ...t.invasion[0], t.invasion[1], t.meteore]) expect(MONSTERS[id], id).toBeTruthy();
  });
  it('fait agir chaque monstre : il attaque, avec au moins deux de ses attaques', () => {
    const muets: string[] = [];
    for (const m of tous) {
      neuf({ graine: 3 }); immortel();
      const a = poser(m.id, 0, 8), faites = new Set<string>();
      sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
      const use = sim.use.bind(sim);
      sim.use = (x, ab, aim) => { const r = use(x, ab, aim); if (r.ok && x === a) faites.add(ab.id); return r; };
      // le héros va au contact la moitié du temps, ce qui déclenche aussi les ripostes des tireurs
      avance(30, (t) => { if (t > 12 && a.hp > a.maxHp * 0.45) a.hp = a.maxHp * 0.45; if (t % 10 > 5 && loin(a) > 1.8) { const y = Math.atan2(a.pos.x - sim.player.pos.x, a.pos.z - sim.player.pos.z); return { ...rien(), mx: Math.sin(y), mz: Math.cos(y) }; } });
      if (faites.size < 2 && !(m.tp.voleur || m.tp.explose)) muets.push(`${m.id} (${[...faites]})`);
    }
    expect(muets).toEqual([]);
  }, 60000);
});

describe('perception', () => {
  it('fixe le joueur avant de charger, et ignore ce qui est derrière un rocher ou trop loin', () => {
    const a = poser('loup', 0, 12, { yaw: Math.PI }), loinB = poser('bandit', 0, 60, { yaw: Math.PI });
    const etats = new Set<string>(); avance(2, () => { etats.add(etat(a)); });
    expect(etats).toContain('alerte'); expect(etat(a)).toBe('combat'); expect(etat(loinB)).toBe('garde');
    neuf({ rochers: [{ x: 0, z: 7, r: 3 }] });
    const b = poser('puglin', 0, 12, { yaw: Math.PI }); avance(1.5);
    expect(etat(b)).toBe('garde');
  });
  it('un dormeur ne bouge pas tant qu\'on ne le frôle pas', () => {
    const a = poser('mimic', 0, 9, { yaw: Math.PI }); avance(3);
    expect(etat(a)).toBe('garde'); expect(a.pos.z).toBeCloseTo(9, 1);
    sim.teleport(sim.player, ici(0, 6)); avance(1); expect(etat(a)).toBe('combat');
  });
});

describe('cohue', () => {
  it(`jamais plus de ${MAX_CONTACT} attaquants au corps à corps, les autres tournent autour`, () => {
    immortel();
    const L = Array.from({ length: 9 }, (_, i) => poser('puglin', Math.sin(i) * 12, Math.cos(i) * 12));
    for (const a of L) { a.maxHp = a.hp = 1e9; a.stats.vie = 1e9; }
    sim.apply(sim.player, L[0], [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    for (const a of L) sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    let pire = 0, jetons = 0, ronde = 0, n = 0; const attaquants = new Set<number>();
    avance(24, (t) => {
      if (t < 4) return;
      const j = L.filter((a) => memoire(sim, a).jeton).length, frappe = L.filter((a) => a.anim.tag.startsWith('attaque') && a.busyUntil > sim.time);
      for (const a of frappe) attaquants.add(a.id);
      pire = Math.max(pire, frappe.length); jetons = Math.max(jetons, j); n++;
      ronde += L.filter((a) => !memoire(sim, a).jeton && loin(a) > 3).length;
    });
    expect(jetons).toBeLessThanOrEqual(MAX_CONTACT); expect(pire).toBeLessThanOrEqual(MAX_CONTACT);
    expect(ronde / n).toBeGreaterThan(4);                                                                   // la plupart gardent leurs distances
    expect(attaquants.size).toBeGreaterThanOrEqual(7);                                                      // et chacun finit par avoir son tour
  });
  it('encercle : les corps se répartissent sans se superposer', () => {
    immortel();
    const L = Array.from({ length: 8 }, (_, i) => poser('bandit', -4 + i, 11));
    for (const a of L) sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    avance(8);
    const angles = L.map((a) => Math.atan2(a.pos.x, a.pos.z)).sort((a, b) => a - b); let trou = 0;
    angles.forEach((a, i) => { trou = Math.max(trou, i ? a - angles[i - 1] : a + 2 * Math.PI - angles[angles.length - 1]); });
    expect(trou).toBeLessThan(2.4);
    for (const a of L) for (const b of L) if (a !== b) expect(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)).toBeGreaterThan(0.5);
  });
});

describe('tempéraments', () => {
  it('le tireur garde ses distances, puis s\'essouffle', () => {
    immortel();
    const a = poser('imp', 0, 4); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    a.stats.vie = a.maxHp = a.hp = 1e9; avance(3); expect(loin(a)).toBeGreaterThan(5.5);
    const { recul } = memoire(sim, a).p; let traque = 0;
    avance(12, () => { const y = Math.atan2(a.pos.x - sim.player.pos.x, a.pos.z - sim.player.pos.z); if (loin(a) < 2.5) traque++; return { ...rien(), mx: Math.sin(y), mz: Math.cos(y) }; });
    expect(traque).toBeGreaterThan(0); expect(recul[0]).toBeLessThan(recul[1]);
  });
  it('le puglin blessé fuit et rameute les siens', () => {
    immortel();
    const a = poser('puglin', 0, 3), cousins = [poser('puglin', 0, 34), poser('puglin', 3, 35)];
    sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(0.5);
    a.hp = a.maxHp * 0.2; let fuite = false; avance(9, () => { if (etat(a) === 'fuite') fuite = true; });
    expect(fuite).toBe(true); expect(cousins.some((c) => etat(c) !== 'garde')).toBe(true);
  });
  it('le soigneur recoud un allié blessé, et l\'interrompre l\'en empêche', () => {
    immortel();
    const b = poser('puglin_mineur', 0, 4), s = poser('puglin_soigneur', 0, 10);
    for (const x of [b, s]) sim.apply(sim.player, x, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    b.hp = b.maxHp * 0.4; avance(6); expect(b.hp).toBeGreaterThan(b.maxHp * 0.55);
    b.hp = b.maxHp * 0.3; let coupes = 0; const avant = b.hp;
    avance(6, () => { if (s.cast) { sim.apply(sim.player, s, [{ t: 'interrompt' }]); coupes++; } });
    expect(coupes).toBeGreaterThan(0); expect(b.hp).toBeLessThanOrEqual(avant + 1);
  });
  it('l\'appel à l\'aide réveille la famille voisine, pas les autres', () => {
    immortel();
    const a = poser('loup', 0, 4), ami = poser('loup', 0, 26, { yaw: 0 }), autre = poser('slime', 4, 24, { yaw: 0 });
    a.maxHp = a.hp = 1e9; a.stats.vie = 1e9; sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); a.hp = 6e8;
    avance(12); expect(etat(ami)).toBe('combat'); expect(etat(autre)).toBe('garde');
  });
  it('revient au camp et se soigne quand on le mène trop loin', () => {
    immortel();
    const a = poser('bandit', 0, 5); memoire(sim, a).laisse = 25; sim.apply(sim.player, a, [{ t: 'degats', coef: 0.3, school: 'physique' }]);
    avance(11, () => ({ ...rien(), mx: 1 }));
    expect(['retour', 'garde']).toContain(etat(a)); avance(14);
    expect(etat(a)).toBe('garde'); expect(Math.hypot(a.pos.x, a.pos.z - 5)).toBeLessThan(9); expect(a.hp).toBe(a.maxHp);
  });
  it('contourne un rocher pour rejoindre sa proie', () => {
    neuf({ rochers: [{ x: 0, z: 9, r: 3 }] }); immortel();
    const a = poser('bandit', 0, 16); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    avance(6); expect(loin(a)).toBeLessThan(7);
  });
  it('la Rupture coupe ses attaques et l\'immobilise', () => {
    immortel();
    const a = poser('golem', 0, 4, { rank: 'elite', affixes: [] }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    avance(3, () => { a.hp = a.maxHp; }); sim.addRupture(a, 999); vus.length = 0; const { x, z } = a.pos;
    avance(3); expect(vus.some((e) => e.t === 'telegraphe' && e.src === a.id)).toBe(false); expect(Math.hypot(a.pos.x - x, a.pos.z - z)).toBeLessThan(0.3);
    avance(8); expect(vus.some((e) => e.t === 'telegraphe' && e.src === a.id)).toBe(true);
  });
  it('le squelette se relève une fois, sauf si un coup lourd disperse ses os', () => {
    immortel();
    const a = poser('squelette', 0, 4); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(0.3);
    a.hp = a.maxHp * 0.3; sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(0.2);
    expect(etat(a)).toBe('tas'); avance(4); expect(etat(a)).toBe('combat'); expect(a.hp).toBeGreaterThan(a.maxHp * 0.5);
    const b = poser('squelette', 3, 4); sim.apply(sim.player, b, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(0.3);
    b.hp = b.maxHp * 0.3; sim.apply(sim.player, b, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(0.2); expect(etat(b)).toBe('tas');
    sim.apply(sim.player, b, [{ t: 'degats', coef: 0.01, school: 'physique' }], { heavy: true }); avance(0.1); expect(b.dead).toBe(true);
  });
  it('la gelée se divise, le chapardeur vole et rend le triple', () => {
    immortel();
    const g = poser('slime', 0, 3); sim.apply(sim.player, g, [{ t: 'degats', coef: 999, school: 'physique' }]); avance(0.2);
    expect([...sim.actors.values()].filter((a) => a.defId === 'slime_petit')).toHaveLength(2);
    neuf(); immortel(); const or = sim.state.gold, v = poser('puglin_chapardeur', 0, 3, { yaw: Math.PI });
    avance(8); expect(sim.state.gold).toBeLessThan(or); expect(etat(v)).toBe('fuite');
    sim.kill(v, sim.player); avance(0.2); expect(sim.state.gold).toBeGreaterThan(or);
  });
  it('le ver plonge, devient intouchable, et ressort sous une zone annoncée', () => {
    immortel();
    const a = poser('ver', 0, 14, { yaw: Math.PI }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]);
    let enfoui = false; avance(14, () => { a.hp = a.maxHp; if (etat(a) === 'sol') enfoui ||= sim.isInvulnerable(a); });
    expect(enfoui).toBe(true); expect(vus.some((e) => e.t === 'telegraphe' && e.src === a.id && e.follow === a.id)).toBe(true);
  });
});

describe('alliés', () => {
  it('un compagnon suit son maître et mord ce qui l\'attaque', () => {
    immortel(); const p = sim.player, f = sim.spawn('fam_loup', ici(2, 0), { level: 10, ownerId: p.id, faction: 'heros' }), a = poser('bandit', 0, 5);
    a.stats.vie = a.maxHp = a.hp = 1e9; sim.apply(p, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(6);
    expect(vus.some((e) => e.t === 'degats' && e.src === f.id && e.dst === a.id)).toBe(true); sim.kill(a); p.combatUntil = 0;
    avance(6, () => ({ ...rien(), mx: 1, sprint: true })); expect(loin(f)).toBeLessThan(9);
  });
  it('un renfort invoqué par une bête en combat s\'y jette aussitôt', () => {
    immortel(); const a = poser('veuve_ambre', 0, 6), b = poser('araignee_petite', 0, 30, { ownerId: a.id, yaw: 0 }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); avance(1.5);
    expect(etat(b)).toBe('combat');
  });
});

describe('affixes', () => {
  const duel = (affixe: string, s = 14, def = 'bandit') => { neuf(); immortel(); const a = poser(def, 0, 4, { rank: 'elite', affixes: [affixe] }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); a.stats.vie = 1e9; a.maxHp = 1e9; a.hp = 6e8; avance(s); return a; };
  it('chacun laisse une trace en jeu', () => {
    for (const id of ['ardent', 'givrant', 'arcanique', 'ombrepas', 'foudroyant', 'geolier', 'vortex']) { const a = duel(id); expect(vus.filter((e) => (e.t === 'telegraphe' || e.t === 'zone') && e.src === a.id).length, id).toBeGreaterThan(4); }
    for (const [id, st] of [['bastion', 'm_bastion'], ['epineux', 'm_epines'], ['regenerant', 'm_chair']]) { const a = duel(id); expect(vus.some((e) => e.t === 'statut' && e.id === a.id && e.status === st), id).toBe(true); }
  });
  it('bastion : intouchable de face, fragile de dos', () => {
    const a = duel('bastion', 3, 'golem'), coup = () => { const h = a.hp; sim.apply(sim.player, a, [{ t: 'degats', coef: 5, school: 'physique', noCrit: true }]); return h - a.hp; };
    a.busyUntil = 0; avance(0.3); const y = a.yaw, face = coup();
    sim.teleport(sim.player, ici(a.pos.x - Math.sin(y) * 2.5, a.pos.z - Math.cos(y) * 2.5)); avance(0.15);
    expect(coup()).toBeGreaterThan(face * 3);
  });
  it('dédoublé, volatil et vengeur réagissent à la vie et aux morts', () => {
    neuf(); immortel(); const a = poser('bandit', 0, 4, { rank: 'elite', affixes: ['reflet'] }); sim.apply(sim.player, a, [{ t: 'degats', coef: 0.01, school: 'physique' }]); a.hp = a.maxHp * 0.4; avance(1);
    expect([...sim.actors.values()].filter((x) => x.defId === 'bandit')).toHaveLength(2);
    neuf(); immortel(); const v = poser('bandit', 0, 4, { rank: 'elite', affixes: ['volatil'] }); sim.kill(v, sim.player); avance(0.2); expect(vus.filter((e) => e.t === 'projectile')).toHaveLength(5);
    neuf(); immortel(); const w = poser('bandit', 0, 6, { rank: 'elite', affixes: ['vengeur'] }), b = poser('bandit', 2, 6); avance(0.2); sim.kill(b, sim.player); avance(0.2); expect(sim.status(w, 'm_vengeur')?.stacks).toBe(1);
  });
});
