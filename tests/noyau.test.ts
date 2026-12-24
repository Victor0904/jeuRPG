import { describe, expect, it } from 'vitest';
import { registry } from '../src/sim/api';
import { banc, intention, mondePlat, PAS } from './noyau-banc';

const vit = (b: ReturnType<typeof banc>) => Math.hypot(b.j.vel.x, b.j.vel.z);

describe('déplacement', () => {
  it('atteint sa pleine vitesse (7 m/s) en 0,08 s', () => { const b = banc().va(0, 1).pas(5); expect(vit(b)).toBeCloseTo(7, 1); });
  it('s’arrête aussi vite qu’il part', () => { const b = banc().va(0, 1).avance(0.5).va(0, 0).pas(5); expect(vit(b)).toBeLessThan(0.1); });
  it('fait demi-tour sans glisser', () => {
    const b = banc().va(0, 1).avance(0.5); const z = b.j.pos.z; b.va(0, -1).pas(2);
    expect(b.j.vel.z).toBeLessThan(0); expect(b.j.pos.z).toBeLessThan(z);
  });
  it('sprinte à 9,5 m/s, sans coût hors combat', () => { const b = banc().va(1, 0); b.it.sprint = true; b.avance(2); expect(vit(b)).toBeCloseTo(9.5, 1); expect(b.j.stamina).toBe(100); expect(b.j.loco).toBe('sprint'); });
  it('ne marque aucun arrêt à la fin d’un dash', () => { const b = banc().va(0, 1).avance(0.3); b.appuie('dash'); for (let i = 0; i < 20; i++) { const z = b.j.pos.z; b.pas(); expect((b.j.pos.z - z) / PAS).toBeGreaterThan(6.5); } });
  it('longe les obstacles au lieu de les traverser, même en dash', () => {
    const b = banc({ monde: { obstacles: [{ k: 'b', x: 0, z: 5, y: 0, hx: 10, hz: 0.2, yaw: 0, h: 4 }] } }).va(0, 1); b.appuie('dash').avance(1);
    expect(b.j.pos.z).toBeLessThan(4.5);
  });
  it('saute d’environ 1,4 m et retombe', () => { const b = banc(); b.appuie('saut'); let h = 0; for (let i = 0; i < 60; i++) { b.pas(); h = Math.max(h, b.j.pos.y); } expect(h).toBeGreaterThan(1.2); expect(h).toBeLessThan(1.6); expect(b.j.onGround).toBe(true); expect(b.evts('atterrit').length).toBe(1); });
  it('tolère un saut 0,1 s après le bord', () => {
    const b = banc({ monde: { hauteur: (_x, z) => (z > 1 ? -10 : 0) } }).va(0, 1); while (b.j.onGround) b.pas(); b.pas(3).appuie('saut');
    expect(b.j.vel.y).toBeGreaterThan(5);
  });
  it('refuse de grimper une pente de 60° et glisse vers le bas', () => {
    const b = banc({ monde: { hauteur: (_x, z) => Math.max(0, z - 3) * Math.tan((60 * Math.PI) / 180) } }).va(0, 1).avance(3);
    expect(b.j.pos.y).toBeLessThan(2); b.sim.teleport(b.j, b.sim.groundAt(0, 8)); b.va(0, 0).avance(2); expect(b.j.pos.z).toBeLessThan(4);
  });
  it('monte sans peine une pente de 40°', () => { const b = banc({ monde: { hauteur: (_x, z) => Math.max(0, z) * Math.tan((40 * Math.PI) / 180) } }).va(0, 1).avance(1); expect(b.j.pos.z).toBeGreaterThan(6); });
  it('nage en eau profonde et ne peut plus attaquer', () => {
    const b = banc({ monde: { hauteur: (_x, z) => (z > 2 ? -4 : 0), eau: () => -0.2 } }).va(0, 1).avance(2);
    expect(b.j.loco).toBe('nage'); expect(b.j.pos.y).toBeGreaterThan(-1.6); b.appuie('leger'); expect(b.evts('refus').at(-1)?.why).toContain('nageant');
  });
  it('blesse après une grande chute', () => { const b = banc({ monde: { hauteur: (_x, z) => (z > 1 ? -14 : 0) } }).va(0, 1).avance(3); expect(b.j.hp).toBeLessThan(b.j.maxHp); });
});

describe('attaques', () => {
  it('enchaîne le combo léger coup après coup', () => {
    const b = banc(); b.monstre(); b.tient('leger').avance(1.6);
    const ids = b.evts('degats').map(e => e.ability); expect(ids.slice(0, 4)).toEqual(['epee_1', 'epee_2', 'epee_3', 'epee_1']);
  });
  it('garde un appui trop précoce jusqu’à la fin du geste, 0,5 s au plus', () => {
    const b = banc(); b.monstre(); b.appuie('leger').pas(2).appuie('leger').avance(0.8); expect(b.evts('degats').length).toBe(2);
    const c = banc(); c.monstre(); c.appuie('lourd').pas(2).appuie('leger').avance(1.5); expect(c.evts('lance').map(e => e.ability)).toEqual(['epee_lourde']);
  });
  it('n’oublie aucune touche d’une rafale : deux sorts à la suite, un sort pendant une roulade', () => {
    const b = banc(); b.monstre(); b.appuie('s4').pas(4).appuie('art').pas(4).appuie('leger').avance(1.5); expect(b.evts('lance').map(e => e.ability)).toEqual(['b_soin', 'epee_art', 'epee_1']);
    const c = banc(); c.appuie('roulade').pas(6).appuie('s4').avance(0.6); expect(c.evts('lance').map(e => e.ability)).toEqual(['b_soin']);
  });
  it('un sort remplace un coup léger en attente, une esquive vide la file, marteler n’empile rien', () => {
    const b = banc(); b.monstre(); b.appuie('leger').pas(3).appuie('leger').pas(3).appuie('s4').avance(1); expect(b.evts('lance').map(e => e.ability)).toEqual(['epee_1', 'b_soin']);
    const c = banc(); c.monstre(); c.appuie('leger').pas(3).appuie('s4').pas(3).appuie('roulade').avance(1.2); expect(c.evts('lance').length).toBe(1); expect(c.evts('roulade').length).toBe(1);
    const d = banc(); d.monstre(); for (let i = 0; i < 8; i++) d.appuie('leger').pas(2); d.avance(1.5); expect(d.evts('lance').length).toBe(2);
  });
  it('un sort lancé pendant une charge la remplace', () => { const b = banc(); b.monstre(); b.tient('lourd').pas(10).appuie('s4').pas(2); expect(b.evts('lance').map(e => e.ability)).toEqual(['b_soin']); });
  it('une esquive tapée juste avant la fin d’un étourdissement part à son terme', () => { const b = banc(); b.sim.addStatus(b.j, b.j, 'etourdi', { dur: 0.3 }); expect(b.j.stun).toBe(true); b.pas(8).appuie('roulade').avance(0.3); expect(b.evts('roulade').length).toBe(1); });
  it('un appui bref donne la lourde, un maintien la lourde chargée', () => {
    const b = banc(); b.monstre(); b.appuie('lourd').avance(1); expect(b.evts('degats')[0].ability).toBe('epee_lourde'); expect(b.evts('degats')[0].heavy).toBe(true);
    const c = banc(); c.monstre(); c.tient('lourd').avance(0.8).tient('lourd', false).avance(0.6); expect(c.evts('degats')[0].ability).toBe('epee_charge');
  });
  it('comble l’écart quand la cible est un peu trop loin', () => { const b = banc(); const m = b.monstre('mannequin', 5); b.appuie('leger').avance(0.5); expect(b.evts('degats').length).toBe(1); expect(b.sim.dist(b.j, m)).toBeLessThan(2.2); });
  it('se tourne vers la cible assistée', () => { const b = banc(); b.monstre('mannequin', 1.5, { x: 1.5 }); b.appuie('leger'); expect(b.j.yaw).toBeCloseTo(Math.PI / 4, 1); });
  it('la roulade annule un coup en préparation', () => { const b = banc(); b.monstre(); b.appuie('lourd').pas(3).appuie('roulade').avance(1); expect(b.evts('degats').length).toBe(0); expect(b.evts('roulade').length).toBe(1); });
  it('l’art d’arme part en recharge, sim.slot le dit', () => {
    const b = banc(); b.monstre(); b.appuie('art').pas(2); const s = b.sim.slot('art')!; expect(s.usable).toBe(false); expect(s.cdLeft).toBeGreaterThan(9); b.avance(10); expect(b.sim.slot('art')!.usable).toBe(true);
  });
  it('les dégâts valent coef × puissance (± 5 %)', () => { const b = banc(); b.monstre(); b.appuie('leger').avance(0.4); const n = b.evts('degats')[0].amount; expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(6); });
  it('armure, faiblesse et écart de niveau modifient les dégâts', () => {
    const coup = (f: (m: ReturnType<ReturnType<typeof banc>['monstre']>, b: ReturnType<typeof banc>) => void) => { const b = banc({ etat: { level: 20 } }); const m = b.monstre('mannequin', 2, { level: 20 }); f(m, b); b.sim.apply(b.j, m, [{ t: 'degats', coef: 100, school: 'physique', noCrit: true }]); return b.sim.events.filter(e => e.t === 'degats').at(-1)!.amount as number; };
    const n = coup(() => {});
    expect(coup(m => { m.stats.armure = 4000; }) / n).toBeLessThan(0.75); expect(coup((m, b) => b.sim.addStatus(b.j, m, 'b_faible')) / n).toBeGreaterThan(1.35); expect(coup(m => { m.level = 30; }) / n).toBeLessThan(0.75);
  });
  it('le vol de vie soigne', () => { const b = banc(); b.monstre(); b.j.hp = 50; b.j.base.volDeVie = 100; b.j.stats.volDeVie = 100; b.j.combatUntil = 99; b.appuie('leger').avance(1); expect(b.j.hp).toBeGreaterThan(53); });
});

describe('sorts et actions', () => {
  it('incante, tire, touche, brûle et dépense la ressource', () => {
    const b = banc(); const m = b.monstre('mannequin', 12); b.appuie('s1'); expect(b.j.cast).not.toBeNull(); expect(b.j.res).toBeGreaterThan(49); b.avance(1.2);
    expect(b.evts('incante_fin')[0].ok).toBe(true); expect(b.j.res).toBeLessThanOrEqual(30); expect(b.evts('degats').some(e => e.ability === 'b_boule')).toBe(true); expect(b.sim.status(m, 'b_feu')?.stacks).toBe(1);
    b.avance(2); expect(b.evts('degats').filter(e => e.ability === 'b_feu').length).toBe(2);
  });
  it('refuse sans cible, hors de portée ou sans ressource, avec une raison', () => {
    const b = banc(); b.appuie('s1').avance(0.3); expect(b.evts('refus')[0].why).toBe('Aucune cible');
    const c = banc(); c.monstre('mannequin', 8); c.j.res = 5; c.appuie('s1').avance(0.3); expect(c.evts('refus')[0].why).toContain('Rage');
  });
  it('la roulade interrompt l’incantation sans rien dépenser', () => { const b = banc(); b.monstre('mannequin', 8); b.appuie('s1').pas(5).appuie('roulade').pas(2); expect(b.j.cast).toBeNull(); expect(b.evts('incante_fin')[0].ok).toBe(false); expect(b.j.res).toBeGreaterThan(49); });
  it('une zone annoncée frappe à chaque battement', () => { const b = banc(); b.monstre('mannequin', 8); b.appuie('s2'); expect(b.evts('telegraphe').length).toBe(1); b.avance(3); expect(b.evts('degats').length).toBe(4); expect(b.evts('zone').length).toBe(1); expect(b.evts('zone_fin').length).toBe(1); });
  it('la ruée traverse et touche une seule fois chaque ennemi', () => { const b = banc(); b.monstre('mannequin', 4); b.monstre('mannequin', 7, { x: 0.5 }); b.appuie('s3').avance(0.8); expect(b.evts('degats').length).toBe(2); expect(b.j.pos.z).toBeGreaterThan(8.5); });
  it('se soigne et se protège : le bouclier absorbe puis expire', () => {
    const b = banc(); b.j.hp = 100; b.appuie('s4').pas(2); expect(b.j.hp).toBeGreaterThan(105); const s = b.j.shield; expect(s).toBeGreaterThan(5);
    const m = b.monstre('mannequin', 5), hp = b.j.hp; b.sim.apply(m, b.j, [{ t: 'degats', coef: 0.2, school: 'feu' }]); expect(b.j.shield).toBeLessThan(s); expect(b.j.hp).toBe(hp); b.avance(5.2); expect(b.j.shield).toBe(0);
  });
  it('la chaîne saute de proche en proche en s’affaiblissant', () => {
    const b = banc(); const m = b.monstre('mannequin', 6); b.monstre('mannequin', 10); b.monstre('mannequin', 15); b.sim.use(b.j, b.sim.resolve(b.j, 'b_chaine'), { yaw: 0, targetId: m.id }); b.pas();
    const d = b.evts('degats').map(e => e.amount); expect(d.length).toBe(3); expect(d[0]).toBeGreaterThan(d[1]); expect(d[1]).toBeGreaterThan(d[2]); expect(b.evts('eclair').length).toBe(3);
  });
  it('une canalisation agit à chaque battement', () => { const b = banc(); b.monstre('mannequin', 6); b.sim.use(b.j, b.sim.resolve(b.j, 'b_rayon'), { yaw: 0 }); b.avance(1.5); expect(b.evts('degats').length).toBe(4); expect(b.j.cast).toBeNull(); });
  it('un projectile perçant traverse, un explosif touche autour', () => {
    const b = banc(); b.monstre('mannequin', 4); b.monstre('mannequin', 7); b.sim.shoot(b.j, { yaw: 0, speed: 40, radius: 0.3, range: 20, pierce: 5, school: 'feu', effects: [{ t: 'degats', coef: 1, school: 'feu' }] }); b.avance(0.6); expect(b.evts('degats').length).toBe(2);
    const c = banc(); c.monstre('mannequin', 5); c.monstre('mannequin', 5, { x: 2 }); c.sim.shoot(c.j, { yaw: 0, speed: 40, radius: 0.3, range: 20, explode: { k: 'cercle', r: 3 }, school: 'feu', effects: [{ t: 'degats', coef: 1, school: 'feu' }] }); c.avance(0.6); expect(c.evts('degats').length).toBe(2);
  });
  it('un tir s’arrête sur un mur, un tir en cloche atteint sa cible', () => {
    const b = banc({ monde: { obstacles: [{ k: 'b', x: 0, z: 5, y: 0, hx: 3, hz: 0.3, yaw: 0, h: 4 }] } }); const m = b.monstre('mannequin', 10); b.sim.shoot(b.j, { yaw: 0, speed: 30, radius: 0.3, range: 30, school: 'feu', effects: [{ t: 'degats', coef: 1, school: 'feu' }] }); b.avance(1); expect(b.evts('degats').length).toBe(0); expect(b.evts('projectile_fin')[0].hit).toBe(false);
    const c = banc(); const t = c.monstre('mannequin', 25); c.sim.shoot(c.j, { yaw: 0, speed: 24, radius: 0.3, range: 40, arc: true, targetId: t.id, school: 'physique', effects: [{ t: 'degats', coef: 1, school: 'physique' }] }); c.avance(1.6); expect(c.evts('degats').length).toBe(1); expect(m.hp).toBe(m.maxHp);
  });
  it('la téléportation derrière la cible tourne vers elle', () => { const b = banc(); const m = b.monstre('mannequin', 8, { yaw: Math.PI }); b.sim.runActions(b.j, null, [{ t: 'teleporte', dist: 0, behind: true }], { yaw: 0, targetId: m.id }); expect(b.j.pos.z).toBeGreaterThan(8.5); expect(Math.abs(b.j.yaw)).toBeCloseTo(Math.PI, 1); });
  it('repousse de la distance demandée, sauf les boss', () => {
    const b = banc(); const m = b.monstre('bete', 3), z = m.pos.z; b.sim.apply(b.j, m, [{ t: 'repousse', force: 5 }]); b.avance(1.5); expect(m.pos.z - z).toBeGreaterThan(4.2); expect(m.pos.z - z).toBeLessThan(5.4);
    const c = b.monstre('chef', 5, { x: 10 }), x = c.pos.x; b.sim.apply(b.j, c, [{ t: 'repousse', force: 5 }]); b.avance(1); expect(c.pos.x).toBeCloseTo(x, 1);
  });
});

describe('défense', () => {
  const frappe = (b: ReturnType<typeof banc>, m: ReturnType<ReturnType<typeof banc>['monstre']>, o = {}) => { const hp = b.j.hp; b.sim.apply(m, b.j, [{ t: 'degats', coef: 1, school: 'physique', noCrit: true }], o); return hp - b.j.hp; };
  it('la roulade coûte 25 d’endurance et rend invulnérable 0,32 s', () => {
    const b = banc(); const m = b.monstre(); b.appuie('roulade'); expect(b.j.stamina).toBeCloseTo(75, 0); b.avance(0.24); expect(frappe(b, m)).toBe(0); b.avance(0.12); expect(frappe(b, m)).toBeGreaterThan(0);
  });
  it('le dash file sur 7 m avec deux charges', () => {
    const b = banc().va(0, 1); const z = b.j.pos.z; b.appuie('dash').va(0, 0).avance(0.4); expect(b.j.pos.z - z).toBeGreaterThan(6.9); expect(b.j.pos.z - z).toBeLessThan(7.8);
    b.appuie('dash').avance(0.4).appuie('dash').avance(0.3); expect(b.evts('dash').length).toBe(2); expect(b.evts('refus').at(-1)?.why).toContain('Dash');
  });
  it('l’esquive parfaite ralentit le temps, donne +20 % et entame la Rupture', () => {
    const b = banc(); const m = b.monstre('chef', 4); b.appuie('roulade').pas(3); frappe(b, m); b.pas();
    expect(b.evts('esquive_parfaite').length).toBe(1); expect(b.evts('ralenti').length).toBe(1); expect(b.sim.status(b.j, 'elan_parfait')).toBeTruthy(); expect(m.rupture).toBeGreaterThan(10);
    const t = b.sim.time; b.pas(10); expect(b.sim.time - t).toBeLessThan(10 * PAS * 0.5);
  });
  it('une roulade trop tôt n’est pas parfaite', () => { const b = banc(); const m = b.monstre('chef', 4); b.appuie('roulade').avance(0.25); frappe(b, m); b.pas(); expect(b.evts('evite')[0].perfect).toBe(false); expect(b.evts('esquive_parfaite').length).toBe(0); });
  it('une attaque légère pare un coup marqué laiton', () => { const b = banc(); const m = b.monstre('bete', 1.8); m.yaw = Math.PI; b.appuie('leger').pas(2); expect(frappe(b, m, { parryable: true })).toBe(0); b.pas(); expect(b.evts('parade').length).toBe(1); expect(m.stun).toBe(true); });
  it('le bouclier bloque de face, coûte de l’endurance, pas de dos', () => {
    const bouclier = { uid: 'x', base: '', name: '', slot: 'gauche', rarity: 'commun', ilvl: 1, reqLevel: 1, offhand: 'bouclier', stats: {}, upgrade: 0, look: { model: '', icon: '' }, value: 0 } as const;
    const b = banc({ etat: { equip: { gauche: bouclier } } }); const m = b.monstre('bete', 2.5), nu = banc(), n = frappe(nu, nu.monstre('bete', 2.5));
    b.tient('lourd').avance(0.5); expect(b.j.blocking).toBe(true); expect(frappe(b, m)).toBeLessThan(n * 0.4); expect(b.j.stamina).toBeLessThan(90);
    b.sim.teleport(m, { x: 0, y: 0, z: -2.5 }); b.j.yaw = 0; expect(frappe(b, m)).toBeGreaterThan(n * 0.8);
  });
});

describe('Rupture', () => {
  it('se remplit par les lourdes, étourdit 6 s un boss et retire une part de sa vie', () => {
    const b = banc(); const m = b.monstre('chef', 3); b.sim.addRupture(m, m.maxRupture - 1); expect(m.rompuUntil).toBe(0); b.sim.addRupture(m, 5); b.pas();
    expect(b.evts('rompu').length).toBe(1); expect(m.stun).toBe(true); expect(m.rompuUntil - b.sim.time).toBeCloseTo(6, 1); b.sim.addRupture(m, 50); b.avance(3); expect(m.rupture).toBeLessThan(m.maxRupture * 0.6);
    const hp = m.hp; b.sim.apply(b.j, m, [{ t: 'degats', coef: 0.001, school: 'physique', noCrit: true }]); b.sim.apply(b.j, m, [{ t: 'degats', coef: 0.001, school: 'physique', noCrit: true }]);
    expect(hp - m.hp).toBeCloseTo(m.maxHp * 0.0035, -1); b.avance(3.1); expect(m.rompuUntil).toBe(0); expect(m.stun).toBe(false); expect(m.rupture).toBe(0);
  });
  it('augmente de 60 % les dégâts subis', () => {
    const n = (r: boolean) => { const b = banc({ etat: { level: 10 } }); const m = b.monstre('chef', 3, { level: 10 }); if (r) { b.sim.addRupture(m, 999); m.peelAt = 1e9; } const hp = m.hp; for (let i = 0; i < 20; i++) b.sim.apply(b.j, m, [{ t: 'degats', coef: 1, school: 'physique', noCrit: true }]); return hp - m.hp; };
    expect(n(true) / n(false)).toBeCloseTo(1.6, 1);
  });
});

describe('statuts', () => {
  it('se cumulent jusqu’au maximum et modifient les statistiques', () => { const b = banc(); for (let i = 0; i < 7; i++) b.sim.addStatus(b.j, b.j, 'b_rage'); expect(b.sim.status(b.j, 'b_rage')!.stacks).toBe(5); expect(b.j.dmg).toBeCloseTo(1.5); b.avance(4.2); expect(b.j.dmg).toBe(1); });
  it('soin sur la durée et ralentissement', () => { const b = banc(); b.j.hp = 50; b.sim.addStatus(b.j, b.j, 'b_regen'); b.sim.addStatus(b.j, b.j, 'b_lent'); expect(b.j.speedMul).toBeCloseTo(0.5); b.j.combatUntil = 99; b.avance(4.1); expect(b.evts('soin').length).toBe(4); expect(b.j.speedMul).toBe(1); });
  it('le contrôle a un rendement décroissant, puis est ignoré', () => {
    const b = banc(); const m = b.monstre('bete', 5), dur: number[] = []; for (let i = 0; i < 4; i++) { b.sim.addStatus(b.j, m, 'etourdi', { dur: 2 }); const s = b.sim.status(m, 'etourdi'); dur.push(s ? s.until - b.sim.time : 0); b.sim.removeStatus(m, 'etourdi'); }
    expect(dur.map(x => +x.toFixed(2))).toEqual([2, 1, 0.5, 0]); b.pas(); expect(b.evts('evite').at(-1)?.how).toBe('immunise');
  });
  it('un boss ou un être inarrêtable ignore les étourdissements', () => { const b = banc(); const m = b.monstre('chef', 5), n = b.monstre('bete', 5); b.sim.addStatus(b.j, m, 'etourdi'); expect(m.stun).toBe(false); b.sim.addStatus(n, n, 'b_roc'); b.sim.addStatus(b.j, n, 'b_racine'); expect(n.root).toBe(false); });
  it('silence et peur empêchent d’agir', () => { const b = banc(); b.monstre('mannequin', 6); b.sim.addStatus(b.j, b.j, 'b_silence'); b.appuie('s1').pas(2); expect(b.evts('refus').at(-1)?.why).toContain('silence'); b.appuie('leger').pas(2); expect(b.j.busyUntil).toBeGreaterThan(b.sim.time);
    const c = banc(); const m = c.monstre('bete', 3); c.sim.addStatus(c.j, m, 'b_peur'); const z = m.pos.z; c.avance(1); expect(m.pos.z).toBeGreaterThan(z + 1); });
});

describe('talents', () => {
  it('respectent points, paliers et prérequis', () => {
    const b = banc({ etat: { level: 3 } }), t = (id: string) => b.sim.cmd({ t: 'talent', id }); expect(t('t_ajout').ok).toBe(false); expect(t('t_force').ok).toBe(true); expect(t('t_force').ok).toBe(true); expect(t('t_force').why).toContain('Aucun point');
    b.sim.state.level = 6; expect(t('t_force').ok).toBe(true); expect(t('t_ajout').ok).toBe(true); expect(b.sim.cmd({ t: 'talents_reset' }).ok).toBe(true); expect(b.sim.state.talents).toEqual({});
  });
  it('stat, cap, ajout, débloque', () => {
    const b = banc({ etat: { level: 20, talents: { t_force: 3, t_boule: 2, t_ajout: 1, t_deblo: 1 } } }), nu = banc({ etat: { level: 20 } });
    expect(b.j.dmg).toBeCloseTo(1.3); expect(b.j.maxHp / nu.j.maxHp).toBeCloseTo(1.15, 2);
    const r = b.sim.resolve(b.j, 'b_boule'), p = r.actions[0]; expect(r.cost).toBe(10); expect(p.t === 'projectile' && p.count).toBe(3); expect(p.t === 'projectile' && p.effects[0].t === 'degats' && p.effects[0].coef).toBeCloseTo(3); expect(nu.sim.resolve(nu.j, 'b_boule').cost).toBe(20);
    expect(b.sim.cmd({ t: 'barre', index: 0, ability: 'b_verrou' }).ok).toBe(true); expect(nu.sim.cmd({ t: 'barre', index: 0, ability: 'b_verrou' }).ok).toBe(false);
    const m = b.monstre(); b.appuie('leger').avance(0.3); expect(b.sim.status(m, 'b_feu')).toBeTruthy();
  });
  it('déclencheurs : montant × rang et délai interne', () => { const b = banc({ etat: { level: 10, talents: { t_proc: 2 } } }); b.monstre(); b.j.hp = 100; b.j.combatUntil = 99; b.tient('leger').avance(1.5); const s = b.evts('soin'); expect(s.length).toBe(2); expect(s[0].amount).toBe(Math.round(b.j.maxHp * 0.02)); });
  it('spécial : le passif reçoit chaque événement avec sa valeur × rang', () => { let n = 0, v = 0; registry.passives.b_passif = (_s, _a, e, value) => { if (e.t === 'saut') { n++; v = value; } }; const b = banc({ etat: { talents: { t_spe: 2 } } }); b.appuie('saut'); expect([n, v]).toEqual([1, 6]); });
});

describe('créatures, familiers, mort', () => {
  it('un rang multiplie vie et taille ; l’affixe agit à la touche et à la mort', () => {
    const b = banc(); const n = b.monstre('bete', 3), e = b.monstre('bete', 3, { rank: 'elite', affixes: ['b_braise'] }); expect(e.maxHp / n.maxHp).toBeCloseTo(3.2, 1); expect(e.radius).toBeGreaterThan(n.radius);
    b.sim.apply(e, b.j, [{ t: 'degats', coef: 0.1, school: 'physique' }]); expect(b.sim.status(b.j, 'b_feu')).toBeTruthy(); b.sim.kill(e, b.j); b.pas(); expect(b.evts('telegraphe').length).toBe(1); const hp = b.j.hp; b.avance(1.2); expect(b.j.hp).toBeLessThan(hp);
  });
  it('un familier hérite du maître, ses victoires lui reviennent, il disparaît à terme', () => {
    const b = banc({ etat: { level: 10 } }); const f = b.monstre('loup_ami', 2, { ownerId: 1, dur: 2 }); expect(f.kind).toBe('familier'); expect(f.maxHp).toBeCloseTo(b.j.maxHp * 0.5, -1); const m = b.monstre('bete', 4); b.sim.kill(m, f); b.pas(); expect(b.evts('mort')[0].killer).toBe(b.j.id); b.avance(2.2); expect(b.sim.actors.has(f.id)).toBe(false);
  });
  it('un écho rejoue les attaques', () => { const b = banc(); b.monstre(); b.sim.spawn('echo', { x: 1, y: 0, z: 0 }, { ownerId: b.j.id, dur: 5 }); b.appuie('leger').avance(1); const d = b.evts('degats'); expect(d.length).toBe(2); expect(d[1].src).not.toBe(b.j.id); expect(d[1].amount).toBeLessThan(d[0].amount); });
  it('le héros meurt et réapparaît au dernier autel', () => {
    const b = banc({ monde: { pois: [{ id: 'a1', kind: 'autel', name: 'A', zone: 'valdore', x: 50, z: 0, r: 5 }, { id: 'a2', kind: 'autel', name: 'B', zone: 'valdore', x: -50, z: 0, r: 5 }] }, etat: { waypoints: ['a2', 'a1'] } });
    b.sim.kill(b.j); b.pas(3); expect(b.evts('joueur_mort').length).toBe(1); expect(b.sim.cmd({ t: 'reapparaitre' }).ok).toBe(true); b.pas(); expect(b.j.dead).toBe(false); expect(b.j.pos.x).toBeCloseTo(50, 0); expect(b.j.hp).toBe(b.j.maxHp); expect(b.sim.isInvulnerable(b.j)).toBe(true);
  });
  it('le verrouillage suit la cible et passe à la suivante', () => { const b = banc(); const m = b.monstre('bete', 6), n = b.monstre('bete', 7, { x: 3 }); b.appuie('verrou'); expect(b.sim.lockId).toBe(m.id); b.appuie('cibleG'); expect(b.sim.lockId).toBe(n.id); b.va(1, 0).avance(0.3); expect(Math.abs(b.j.yaw - Math.atan2(n.pos.x - b.j.pos.x, n.pos.z - b.j.pos.z))).toBeLessThan(0.2); b.j.combatUntil = 99; b.sim.kill(n, b.j); b.pas(2); expect(b.sim.lockId).toBe(m.id); });
  it('« cible suivante » fait le tour complet, y compris dans le dos', () => {
    const b = banc(), ids = [[0, 6], [5, 0], [0, -6], [-5, 0]].map(([x, z]) => b.monstre('mannequin', z, { x }).id); b.appuie('verrou'); expect(b.sim.lockId).toBe(ids[0]);
    const g: number[] = []; for (let i = 0; i < 4; i++) { b.appuie('cibleG').pas(2); g.push(b.sim.lockId); } expect(g).toEqual([ids[1], ids[2], ids[3], ids[0]]);
    const d: number[] = []; for (let i = 0; i < 4; i++) { b.appuie('cibleD').pas(2); d.push(b.sim.lockId); } expect(d).toEqual([ids[3], ids[2], ids[1], ids[0]]);
  });
  it('un coup qui compte fait reculer, une égratignure non', () => {
    const recul = (part: number) => { const b = banc(), m = b.monstre('mannequin', 2); b.sim.apply(m, b.j, [{ t: 'degats', coef: 0, pctMax: part, school: 'physique', noCrit: true }]); b.avance(0.8); return -b.j.pos.z; };
    expect(recul(4)).toBeLessThan(0.05); const n = recul(12), f = recul(40); expect(n).toBeGreaterThan(0.2); expect(f).toBeGreaterThan(n); expect(f).toBeLessThan(1.3);
  });
  it('un gros coup protège 0,35 s du suivant, pas d’un petit ni d’un coup imparable', () => {
    const suite = (part: number, attente: number, o = {}) => { const b = banc(), m = b.monstre('mannequin', 2), coup = () => b.sim.apply(m, b.j, [{ t: 'degats', coef: 0, pctMax: part, school: 'physique', noCrit: true }], o); coup(); b.pas(attente); coup(); b.pas(); return b.evts('degats').length; };
    expect(suite(20, 10)).toBe(1); expect(suite(20, 24)).toBe(2); expect(suite(5, 10)).toBe(2); expect(suite(20, 10, { dodgeable: false })).toBe(2);
  });
  it('la potion soigne, se consomme et a sa recharge', () => { const b = banc({ etat: { consumables: { potion_vie: 2 } } }); b.j.hp = 20; b.appuie('potion').appuie('potion'); expect(b.sim.state.consumables.potion_vie).toBe(1); expect(b.j.hp).toBeGreaterThan(b.j.maxHp * 0.35); });
});

describe('montures', () => {
  const monte = (m: 'cheval' | 'dragon', monde = {}) => { const b = banc({ monde: { size: 4000, ...monde }, etat: { mounts: { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: [] } } }); expect(b.sim.cmd({ t: 'monture', mount: m }).ok).toBe(true); return b.pas(); };
  it('le cheval prend de l’élan jusqu’à 16 m/s', () => { const b = monte('cheval').va(0, 1); b.it.sprint = true; b.avance(0.5); expect(vit(b)).toBeLessThan(8); b.avance(3); expect(vit(b)).toBeCloseTo(16, 0); expect(b.j.loco).toBe('cheval'); });
  it('au galop il tourne large, au pas il tourne court', () => {
    const b = monte('cheval').va(0, 1); b.it.sprint = true; b.avance(3); const y = b.j.yaw; b.va(1, 0).avance(0.3); const vite = Math.abs(b.j.yaw - y); const c = monte('cheval').va(1, 0).avance(0.3); expect(Math.abs(c.j.yaw)).toBeGreaterThan(vite * 1.5);
  });
  it('un demi-tour lancé le fait déraper', () => { const b = monte('cheval').va(0, 1); b.it.sprint = true; b.avance(3); const z = b.j.pos.z; b.va(0, -1).avance(0.3); expect(b.j.pos.z).toBeGreaterThan(z + 1.5); b.avance(2.5); expect(b.j.vel.z).toBeLessThan(-6); });
  it('attaquer fait descendre et frapper', () => { const b = monte('cheval'); b.monstre(); b.appuie('leger').avance(0.4); expect(b.sim.ctl.mount).toBeNull(); expect(b.evts('degats').length).toBe(1); });
  it('le dragon décolle, monte en ralentissant, pique en accélérant', () => {
    const b = monte('dragon').va(0, 1); b.it.up = true; b.avance(6); expect(b.j.loco).toBe('dragon_vol'); expect(b.j.pos.y).toBeGreaterThan(60); const lent = b.sim.ctl.speed; expect(lent).toBeLessThan(30);
    b.it.up = false; b.avance(8); const plat = b.sim.ctl.speed; expect(plat).toBeGreaterThan(36); expect(plat).toBeLessThanOrEqual(43); const h = b.j.pos.y; b.avance(1); expect(Math.abs(b.j.pos.y - h)).toBeLessThan(2);
    b.it.down = true; let max = 0; for (let i = 0; i < 120 && b.j.pos.y > 20; i++) { b.pas(); max = Math.max(max, b.sim.ctl.speed); } expect(max).toBeGreaterThan(50); expect(max).toBeLessThanOrEqual(65);
  });
  it('le dragon se pose sans blesser', () => { const b = monte('dragon').va(0, 1); b.it.up = true; b.avance(3); b.it.up = false; b.it.down = true; b.avance(12); expect(b.j.loco).toBe('dragon_sol'); expect(b.j.hp).toBe(b.j.maxHp); expect(b.evts('atterrit').length).toBeGreaterThan(0); });
  it('sauter du dragon freine la chute', () => { const b = monte('dragon').va(0, 1); b.it.up = true; b.avance(4); b.it.up = false; b.appuie('monture').va(0, 0).avance(8); expect(b.sim.ctl.mount).toBeNull(); expect(b.j.onGround).toBe(true); expect(b.j.hp).toBe(b.j.maxHp); });
  it('refuse le cheval tant que le dragon vole', () => {
    const b = monte('dragon').va(0, 1); b.it.up = true; b.avance(2); const r = b.sim.cmd({ t: 'monture', mount: 'cheval' }); expect(r.ok).toBe(false); expect(r.why).toContain('dragon'); expect(b.sim.ctl.mount).toBe('dragon'); expect(b.j.pos.y).toBeGreaterThan(5);
    b.it.up = false; b.it.down = true; b.avance(12); expect(b.sim.cmd({ t: 'monture', mount: 'cheval' }).ok).toBe(true);
  });
  it('refuse de monter en combat ou sans monture', () => { const b = banc(); expect(b.sim.cmd({ t: 'monture', mount: 'dragon' }).ok).toBe(false); });
});

describe('poursuite', () => {
  // enclos en U ouvert au sud : le monstre est au fond, le héros derrière le mur du fond
  const mur = (x: number, z: number, hx: number, hz: number) => ({ k: 'b' as const, x, z, y: 0, hx, hz, yaw: 0, h: 3 });
  const enclos = [mur(0, 8, 9, 0.4), mur(-9, 0, 0.4, 8), mur(9, 0, 0.4, 8)];
  it('un monstre sort d’une cour fermée pour rejoindre le héros', () => {
    const b = banc({ monde: { obstacles: enclos }, etat: { pos: { x: 0, y: 0, z: 14 } } }), m = b.sim.spawn('mannequin', { x: 0, y: 0, z: 5 }); let t = 0;
    for (; t < 60 * 14 && b.sim.dist(m, b.j) > 1; t++) { const y = b.sim.steer(m, b.j.pos); b.sim.move(m, Math.sin(y) * 5, Math.cos(y) * 5, PAS); b.pas(); }
    expect(b.sim.dist(m, b.j)).toBeLessThanOrEqual(1); expect(t / 60).toBeLessThan(11);
  });
  it('rien n’est calculé tant que personne n’est arrêté', () => { const b = banc(); const m = b.sim.spawn('mannequin', { x: 0, y: 0, z: 9 }); for (let i = 0; i < 60; i++) { b.sim.steer(m, b.j.pos); b.pas(); } expect(b.sim.champ.vuAt).toBeLessThan(0); });
});

describe('lave', () => {
  const coulee = { hauteur: (x: number) => (x > 8 && x < 20 ? -1 : 0), eau: (x: number) => (x > 6 && x < 22 ? -0.2 : -Infinity), biome: () => ({ volcan: 1 }), zone: 'obsidienne' as const };
  it('prévient, brûle, puis rejette au sec', () => {
    const b = banc({ monde: coulee }).va(1, 0); b.avance(1); expect(b.evts('annonce').some(e => e.tone === 'danger')).toBe(true); expect(b.evts('degats').length).toBe(0);
    while (!b.evts('degats').length) b.pas(); expect(b.j.hp).toBeLessThan(b.j.maxHp * 0.92); expect(b.j.hp).toBeGreaterThan(b.j.maxHp * 0.8); b.va(0, 0).avance(0.5); expect(b.j.pos.x).toBeLessThan(8); expect(b.sim.status(b.j, 'brulure')).toBeTruthy();
  });
  it('un saut la franchit sans dommage, le dragon s’y pose, l’eau ne brûle pas', () => {
    const mince = { ...coulee, hauteur: (x: number) => (x > 8 && x < 11 ? -1 : 0) }, b = banc({ monde: mince, etat: { pos: { x: 3, y: 0, z: 0 } } }).va(1, 0); while (b.j.pos.x < 7.5) b.pas(); b.appuie('saut').avance(0.8); expect(b.j.pos.x).toBeGreaterThan(11); expect(b.evts('degats').length).toBe(0);
    const d = banc({ monde: coulee, etat: { mounts: { cheval: null, dragon: 'dragon_bronze', looks: [] } } }); d.sim.cmd({ t: 'monture', mount: 'dragon' }); d.va(1, 0).avance(2.2); expect(d.j.pos.x).toBeGreaterThan(9); expect(d.evts('degats').length).toBe(0);
    const e = banc({ monde: { ...coulee, biome: () => ({ marais: 1 }) } }).va(1, 0).avance(2); expect(e.evts('degats').length).toBe(0);
  });
});

describe('lieux', () => {
  const autel = (id: string, x: number) => ({ id, kind: 'autel' as const, name: id, zone: 'valdore' as const, x, z: 0, r: 10 });
  it('découvre un autel en passant, puis y voyage', () => {
    const b = banc({ monde: { pois: [autel('a1', 12), autel('a2', -90)] } }).va(1, 0).avance(1.5); expect(b.evts('lieu').map(e => e.poi)).toEqual(['a1']); expect(b.sim.state.waypoints).toEqual(['a1']);
    b.sim.state.waypoints.push('a2'); b.sim.cmd({ t: 'voyager', poi: 'a2' }); b.va(0, 0).pas(); expect(Math.abs(b.j.pos.x + 90)).toBeLessThan(4); b.j.combatUntil = 99; expect(b.sim.cmd({ t: 'voyager', poi: 'a1' }).ok).toBe(false);
  });
  it('parle, ouvre un coffre une seule fois, l’inscrit dans la sauvegarde', () => {
    const b = banc({ monde: { pois: [{ id: 'c1', kind: 'coffre', name: 'C', zone: 'valdore', x: 1, z: 1, r: 2 }] } }); b.pas(8); expect(b.sim.interaction()?.kind).toBe('coffre'); b.appuie('interagir').avance(0.5); b.appuie('interagir').pas();
    expect(b.evts('coffre').length).toBe(1); expect(JSON.parse(b.sim.serialize()).opened).toEqual(['c1']);
  });
  it('ne sort jamais du monde, à pied ou en vol', () => {
    const b = banc({ etat: { pos: { x: 250, y: 0, z: 0 }, mounts: { cheval: null, dragon: 'dragon_bronze', looks: [] } } }).va(1, 0).avance(3); expect(b.j.pos.x).toBeLessThanOrEqual(256);
    b.sim.cmd({ t: 'monture', mount: 'dragon' }); b.it.up = true; b.it.aimYaw = Math.PI / 2; b.avance(12); expect(b.j.pos.x).toBeLessThanOrEqual(256); expect(Number.isFinite(b.j.pos.y)).toBe(true);
  });
  it('le cheval saute un muret et refuse l’eau profonde sans y rester coincé', () => {
    const b = banc({ monde: { obstacles: [{ k: 'b', x: 0, z: 14, y: 0, hx: 20, hz: 0.3, yaw: 0, h: 1 }] }, etat: { mounts: { cheval: 'cheval_bai', dragon: null, looks: [] } } }); b.sim.cmd({ t: 'monture', mount: 'cheval' }); b.va(0, 1); b.it.sprint = true;
    while (b.j.pos.z < 9.5) b.pas(); b.appuie('saut').avance(1.5); expect(b.j.pos.z).toBeGreaterThan(16);
    const c = banc({ monde: { hauteur: (_x, z) => (z > 10 ? -5 : 0), eau: () => -0.2 }, etat: { mounts: { cheval: 'cheval_bai', dragon: null, looks: [] } } }); c.sim.cmd({ t: 'monture', mount: 'cheval' }); c.va(0, 1).avance(3); c.va(0, -1).avance(4); expect(c.j.pos.z).toBeLessThan(9); expect(c.j.pos.y).toBeCloseTo(0, 1);
  });
  it('recharger une sauvegarde redonne le même héros', () => {
    const b = banc({ etat: { level: 12, talents: { t_force: 2 } } }).va(1, 1).avance(1), c = banc({ etat: JSON.parse(b.sim.serialize()) }); expect(c.j.pos.x).toBeCloseTo(b.j.pos.x, 3); expect(c.j.maxHp).toBe(b.j.maxHp); expect(c.j.dmg).toBe(b.j.dmg);
  });
});

describe('déterminisme et performances', () => {
  const partie = (seed: number) => {
    const b = banc({ seed, etat: { level: 10 } }); for (let i = 0; i < 12; i++) b.monstre('bete', 4 + (i % 4), { x: i - 6 }); b.it = intention({ held: ['leger'], mz: 0.4 });
    for (let i = 0; i < 600; i++) { if (i % 90 === 40) b.it.pressed.add('roulade'); if (i % 200 === 10) b.it.pressed.add('s2'); b.it.aimYaw = Math.sin(i / 50); b.pas(); }
    return JSON.stringify([b.j.pos, b.journal.length, b.journal.filter(e => e.t === 'degats')]);
  };
  it('même graine et mêmes entrées : même partie', () => { expect(partie(5)).toBe(partie(5)); expect(partie(5)).not.toBe(partie(6)); });
  it('deux parties ouvertes à la fois ne se mélangent pas', () => { const a = banc(), m = a.monstre(), b = banc(), n = b.monstre('bete'), o = a.monstre('bete'); expect(new Set([a.j.id, m.id, o.id]).size).toBe(3); expect(a.sim.actors.size).toBe(3); expect(b.sim.actors.get(n.id)).toBe(n); });
  it('60 acteurs actifs en moins de 1 ms par pas', () => {
    const b = banc({ monde: mondePlat(), etat: { level: 10 } });
    registry.ai.melee = (s, a, dt) => { const y = s.steer(a, s.player.pos); a.combatUntil = s.time + 5; s.move(a, Math.sin(y) * 4, Math.cos(y) * 4, dt); if (s.near(a.pos, 6).length && Math.round(s.time * 60) % 30 === a.id % 30) s.telegraph(a, { shape: { k: 'cercle', r: 2 }, pos: s.player.pos, delay: 0.5, effects: [{ t: 'degats', coef: 0.001, school: 'feu' }] }); };
    for (let i = 0; i < 60; i++) b.monstre('mannequin', 8 + (i % 10) * 2, { x: (i % 12) - 6 });
    b.it = intention({ held: ['leger'] }); b.avance(3); const t = performance.now(); for (let i = 0; i < 600; i++) { b.sim.step(PAS, b.it); b.sim.events.length = 0; } const ms = (performance.now() - t) / 600; delete registry.ai.melee;
    console.log(`noyau : ${ms.toFixed(3)} ms par pas avec 60 acteurs`); expect(ms).toBeLessThan(1);
  });
});
