// Caméra : les scènes de l'atelier rejouées sans rendu, plus de longues promenades au hasard dans un vrai donjon et sur le vrai relief.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { partie, SCENES, terrainEssai } from '../src/labs/entrees';
import { joueur } from '../src/labs/ia-monde';
import type { Vec3 } from '../src/sim/types';
import { Ressort, suit } from '../src/view/camera';
import type { Donjon } from '../src/world/dungeons';
import type { WorldData } from '../src/world/types';
import { loadWorld } from '../src/world/world';

const oeil = () => new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 500), RAD = Math.PI / 180;
type P = ReturnType<typeof partie>;
/** monte une scène de l'atelier */
const scene = (nom: string) => {
  const S = SCENES[nom], w = terrainEssai(), st = joueur(20, S.cls ?? 'guerrier'), d = S.depart ?? [0, 0, 0], c = oeil(); st.pos = { x: d[0], y: w.heightAt(d[0], d[1]), z: d[1] }; st.yaw = d[2]; st.mounts = { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: [] };
  const p = partie(w, st, c); p.cam.enter(null, null, p.sim); S.debut?.(p.jeu); if (nom !== 'boss') p.image(1 / 60); let t = 0;
  return { p, c, get t() { return t; }, joue(a: number, dt = 1 / 60, vu?: (t: number) => void) { while (t < a - 1e-9) { S.fait(p.jeu, t); p.image(dt); t += dt; vu?.(t); } } };
};
const ecran = (c: THREE.Camera, p: Vec3, h = 0) => new THREE.Vector3(p.x, p.y + h, p.z).project(c);
const tete = (p: P) => { const j = p.sim.player, k = p.acc * 60; return { x: j.prev.x + (j.pos.x - j.prev.x) * k, y: j.prev.y + (j.pos.y - j.prev.y) * k + 1.7, z: j.prev.z + (j.pos.z - j.prev.z) * k }; };
const roulis = (c: THREE.Camera) => new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ').z;

describe('amortis', () => {
  it('ressort et suivi : même résultat à 24, 60 et 240 images par seconde', () => {
    const joue = (n: number) => { const r = new Ressort(0); let x = 0; for (let i = 0; i < n; i++) { r.vers(10, 0.3, 1 / n); x = suit(x, (i / n) * 7, ((i + 1) / n) * 7, 0.1, 1 / n); } return [r.x, x]; };
    const a = joue(24), b = joue(60), c = joue(240); for (const i of [0, 1]) { expect(a[i]).toBeCloseTo(b[i], 6); expect(b[i]).toBeCloseTo(c[i], 6); }
    const r = new Ressort(0); for (let i = 0; i < 300; i++) expect(r.vers(1, 0.3, 1 / 60)).toBeLessThanOrEqual(1);
  });
});

describe('suivi', () => {
  it('30, 60, 144 i/s : même cadrage au même instant', () => {
    const vues = [1 / 30, 1 / 60, 1 / 144].map((dt) => { const s = scene('course'); return [1.5, 2.2, 3.3, 5.5].map((a) => { s.joue(a, dt); const v = ecran(s.c, tete(s.p)); return [v.x, v.y, s.c.fov]; }); });
    for (const v of vues) v.forEach((l, i) => { expect(Math.abs(l[0] - vues[1][i][0])).toBeLessThan(0.02); expect(Math.abs(l[1] - vues[1][i][1])).toBeLessThan(0.03); expect(Math.abs(l[2] - vues[1][i][2])).toBeLessThan(0.3); });
  });
  it('la souris agit dans l’image même, en entier', () => {
    const s = scene('course'); s.joue(0.2); const y = s.p.cam.yaw; s.p.e.souris(-100, 0, s.p.temps); s.p.image(1 / 60);
    expect(s.p.cam.yaw - y).toBeCloseTo(0.22, 5); const d = s.c.getWorldDirection(new THREE.Vector3()); expect(Math.atan2(d.x, d.z)).toBeCloseTo(s.p.cam.yaw, 5);
  });
  it('immobile et sans regard, l’image ne bouge plus', () => {
    const s = scene('mort'); s.joue(0.9); const a = s.c.matrixWorld.clone(); s.p.image(1 / 60); s.c.matrixWorld.elements.forEach((v, i) => expect(v).toBeCloseTo(a.elements[i], 4));
  });
  it('téléportation : derrière le héros tout de suite, sans glissade', () => {
    const s = scene('course'); s.joue(1); const j = s.p.sim.player; Object.assign(j.pos, { x: 100, y: 0, z: 100 }); Object.assign(j.prev, j.pos); s.p.cam.derriere(s.p.sim); s.p.image(1 / 60);
    expect(s.c.position.distanceTo(new THREE.Vector3(100, 1.6, 100))).toBeLessThan(6); const v = ecran(s.c, tete(s.p)); expect(Math.abs(v.x)).toBeLessThan(0.3);
  });
  it('le tir part vers ce qui est au centre de l’écran, malgré l’épaule', () => {
    const s = scene('epaule'); s.joue(1); const { cam, sim } = s.p, h = tete(s.p), d = s.c.getWorldDirection(new THREE.Vector3()), o = s.c.position;
    // point vu au centre : ici le sol ou 60 m
    const t = sim.space.ray({ x: o.x + d.x * 6, y: o.y + d.y * 6, z: o.z + d.z * 6 }, { x: d.x, y: d.y, z: d.z }, 60) + 6, but = o.clone().addScaledVector(d, t), l = but.distanceTo(new THREE.Vector3(h.x, h.y, h.z)), cp = Math.cos(cam.viseePitch);
    expect(but.distanceTo(new THREE.Vector3(h.x + Math.sin(cam.viseeYaw) * cp * l, h.y + Math.sin(cam.viseePitch) * l, h.z + Math.cos(cam.viseeYaw) * cp * l))).toBeLessThan(0.35);
  });
});

describe('verrouillage', () => {
  for (const nom of ['meute', 'colosse']) it(`${nom} : héros et cible restent à l’écran, sans à-coup`, () => {
    const s = scene(nom), q = new THREE.Quaternion(); let cible = 0, depuis = 0; q.copy(s.c.quaternion);
    s.joue(SCENES[nom].duree, 1 / 60, (t) => {
      const id = s.p.sim.lockId; if (id !== cible) { cible = id; depuis = t; } const w = (s.c.quaternion.angleTo(q) / RAD) * 60; q.copy(s.c.quaternion); expect(w).toBeLessThan(150);
      if (!id || t - depuis < 1) return; const a = s.p.sim.actors.get(id)!;
      for (const v of [ecran(s.c, tete(s.p)), ecran(s.c, a.pos, a.height * 0.5), ecran(s.c, a.pos, a.height * 0.9)]) { expect(Math.abs(v.x)).toBeLessThan(0.75); expect(Math.abs(v.y)).toBeLessThan(0.98); }
    });
    expect(cible).toBeGreaterThan(0);
  });
  it('traverser sa cible au contact ne fait pas tournoyer la vue', () => {
    const s = scene('meute'); s.joue(1.5); const a = s.p.sim.actors.get(s.p.sim.lockId)!, j = s.p.sim.player, q = s.c.quaternion.clone(); let pire = 0;
    for (let i = 0; i < 90; i++) { const z = a.pos.z - 1.5 + (i / 90) * 3; j.pos.x = a.pos.x + 0.1; j.pos.z = z; s.p.image(1 / 60); if (i > 20) pire = Math.max(pire, (s.c.quaternion.angleTo(q) / RAD) * 60); q.copy(s.c.quaternion); }
    expect(pire).toBeLessThan(200);
  });
});

describe('aide à la visée (manette)', () => {
  /** archère face à un bandit, stick droit poussé à demi pendant 0,25 s ; dv = vitesse latérale de la cible */
  const vise = (assistance: number, stickX: number, dv = 0, x = 0) => {
    const s = scene('epaule'), a = [...s.p.sim.actors.values()].find((o) => o.defId === 'bandit')!, axes = [0, 0, 0.9, 0]; s.p.profil.reglages.assistance = assistance; a.pos.x = a.prev.x = x;
    s.p.e.manettes = () => [{ index: 0, id: 'DualSense', mapping: 'standard', connected: true, axes, buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }]; s.p.image(1 / 60); axes[2] = 0; for (let i = 0; i < 40; i++) s.p.image(1 / 60);
    const o = s.c.position; s.p.cam.yaw = Math.atan2(a.pos.x - o.x, a.pos.z - o.z); s.p.image(1 / 60); axes[2] = stickX; const y = s.p.cam.yaw, x0 = a.pos.x;
    for (let i = 0; i < 15; i++) { a.pos.x = x0 + (dv * i) / 60; s.p.image(1 / 60); } return s.p.cam.yaw - y;
  };
  it('le stick freine sur l’ennemi, jamais au point de bloquer', () => { const sans = vise(0, 0.6), avec = vise(1, 0.6); expect(sans).toBeLessThan(-0.05); expect(avec / sans).toBeLessThan(0.93); expect(avec / sans).toBeGreaterThan(0.4); });
  it('la vue accompagne en partie une cible qui se déplace, seulement pendant que le joueur vise ; réglage à 0 : rien', () => {
    const ecart = (assistance: number, stick: number) => vise(assistance, stick, 3) - vise(assistance, stick, 0), but = Math.atan2(0.7, 19);
    expect(ecart(1, -0.3)).toBeGreaterThan(but * 0.2); expect(ecart(1, -0.3)).toBeLessThan(but * 0.9); expect(ecart(1, 0)).toBe(0); expect(Math.abs(ecart(0, -0.3))).toBeLessThan(1e-6);
  });
});

describe('vol du dragon', () => {
  it('champ et recul croissent avec la vitesse, l’horizon penche dans le virage, tout revient au sol', () => {
    const s = scene('dragon'); s.joue(4.4); const f = s.c.fov, d = s.p.cam.distance; expect(Math.abs(roulis(s.c))).toBeLessThan(0.02);
    s.joue(6.4); expect(roulis(s.c)).toBeGreaterThan(0.06); expect(s.c.fov).toBeGreaterThan(f); expect(s.p.cam.distance).toBeGreaterThan(d);
    s.joue(8.3); expect(roulis(s.c)).toBeLessThan(-0.06); s.joue(13); expect(s.c.fov).toBeLessThan(60);
  });
});

describe('plans de cinéma', () => {
  it('boss : cadré en entier pendant son cri, rendu au joueur en moins de 2,7 s, face à lui', () => {
    const s = scene('boss'), b = [...s.p.sim.actors.values()].find((a) => a.defId === 'kharzul')!; s.joue(1.2); expect(s.p.cam.cinema).toBe(true);
    for (const h of [0.35, 1]) { const v = ecran(s.c, b.pos, b.height * h); expect(Math.abs(v.x)).toBeLessThan(0.4); expect(Math.abs(v.y)).toBeLessThan(1); }
    expect(s.c.position.distanceTo(new THREE.Vector3(b.pos.x, 2, b.pos.z))).toBeLessThan(11);
    s.joue(2.7); expect(s.p.cam.cinema).toBe(false); expect(Math.abs(ecran(s.c, b.pos, 2).x)).toBeLessThan(0.3);
    // seconde rencontre : pas de film
    s.p.jeu.ev({ t: 'boss_debut', id: b.id, name: '', title: '' }); s.p.image(1 / 60); expect(s.p.cam.cinema).toBe(false);
  });
  it('boss : une touche abrège, sans déclencher l’action', () => {
    const s = scene('boss'); s.joue(0.8); s.p.e.appuie('Mouse0', 'clavier', s.p.temps); s.p.image(1 / 60); expect(s.p.sim.player.anim.tag).not.toMatch(/^attaque/);
    s.joue(1.7); expect(s.p.cam.cinema).toBe(false);
  });
  it('dialogue : visage de l’habitant dans la moitié haute, puis retour exact à la vue du jeu', () => {
    const s = scene('dialogue'), a = [...s.p.sim.actors.values()].find((x) => x.kind === 'pnj')!; s.joue(1.5); const v = ecran(s.c, a.pos, 1.62); expect(Math.abs(v.x)).toBeLessThan(0.3); expect(v.y).toBeGreaterThan(0.1); expect(v.y).toBeLessThan(0.75);
    s.joue(3.3); expect(s.p.cam.cinema).toBe(false); expect(s.c.fov).toBeCloseTo(58, 1);
  });
});

describe('obstacles', () => {
  let vrai: WorldData; beforeAll(async () => { vrai = await loadWorld(); }, 60_000);
  /** marche, saute, tourne au hasard à cadence irrégulière ; la caméra ne doit jamais entrer dans un volume ni passer sous le sol */
  const promene = (p: P, c: THREE.Camera, secondes: number, graine: number) => {
    let g = graine; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, codes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyF']; const D = p.sim.dungeon as Donjon | null, E = D?.espace; let murs = 0, n = 0, sous = -Infinity;
    p.sim.player.hp = p.sim.player.maxHp = 1e9;
    for (let t = 0, fin = 0; t < secondes;) {
      const dt = al() < 0.05 ? 0.045 : 0.006 + al() * 0.012; if (t > fin) { fin = t + 0.3 + al() * 1.2; for (const k of codes) p.jeu.touche(k, al() < (k === 'KeyW' ? 0.6 : 0.15)); p.jeu.tourne(al() < 0.6 ? (al() - 0.5) * 500 : 0, al() < 0.4 ? (al() - 0.5) * 160 : 0); }
      p.image(dt); t += dt; n++; const { x, y, z } = c.position; expect(Number.isFinite(x + y + z)).toBe(true);
      if (E) { if (E.bil(E.c.S, x, z) <= 0 || y > E.bil(E.c.H, x, z)) murs++; if (E.libre(x, z)) sous = Math.max(sous, E.hauteur(x, z) - y); continue; }   // murs et voûtes ; les gouffres et les piliers fins ne comptent pas
      sous = Math.max(sous, p.sim.space.heightAt(x, z) - y); 
      for (const k of p.sim.world.collidersNear(x, z, 12)) { const w = k.k === 'b' ? k.yaw : 0, s = Math.sin(w), q = Math.cos(w), X = x - k.x, Z = z - k.z; if (y > k.y && y < k.y + k.h && (k.k === 'c' ? Math.hypot(X, Z) < k.r : Math.abs(X * q - Z * s) < k.hx && Math.abs(X * s + Z * q) < k.hz)) { murs++; break; } }
    }
    return { murs: murs / n, sous };
  };
  it('terrain d’essai : ni dans un mur, ni sous terre', () => { const c = oeil(), p = partie(terrainEssai(), joueur(20), c); p.cam.enter(null, null, p.sim); for (const [x, z] of [[16, 8.8], [-20, 20], [8, 42]]) { Object.assign(p.sim.player.pos, { x, y: 0, z }); p.cam.derriere(p.sim); const r = promene(p, c, 25, x * 31 + 7); expect(r.murs).toBe(0); expect(r.sous).toBeLessThan(0); } });
  it('vrai donjon : ni dans un mur, ni sous le sol', () => {
    const c = oeil(), p = partie(vrai, joueur(20), c); p.sim.enter('crypte'); p.cam.enter(null, null, p.sim); for (const d of p.sim.dungeon!.doors) p.sim.dungeon!.openDoors!.add(d.id); for (const a of [...p.sim.actors.values()]) if (a !== p.sim.player) p.sim.remove(a.id);
    const r = promene(p, c, 60, 99); expect(r.murs).toBe(0); expect(r.sous).toBeLessThan(0.02);
  }, 30_000);
  it('vrai relief : jamais sous terre ni dans un tronc, dans six régions', () => {
    for (const [x, z] of [[-1655, 1590], [1900, -430], [-1600, -1400], [200, 1700], [-300, 700], [-1160, 1010]]) {
      const st = joueur(20), c = oeil(); st.pos = { x, y: vrai.heightAt(x, z), z }; const p = partie(vrai, st, c); p.cam.enter(null, null, p.sim); const r = promene(p, c, 25, Math.abs(x) + 3); expect(r.sous, `${x},${z}`).toBeLessThan(0); expect(r.murs, `${x},${z}`).toBeLessThan(0.002);
    }
  }, 60_000);
  it('un tronc entre la caméra et le héros : la vue passe à côté, en douceur, puis revient', () => {
    for (const x of [-0.3, 0, 0.35]) {
      const w = terrainEssai(), c = oeil(), l: ReturnType<WorldData['collidersNear']> = []; w.collidersNear = () => l; const st = joueur(20); st.pos = { x: 60, y: w.heightAt(60, 60), z: 60 }; const p = partie(w, st, c); p.cam.enter(null, null, p.sim);
      const T = { k: 'c' as const, x: 60 + x, z: 57.4, y: st.pos.y - 1, r: 0.4, h: 9 }; l.push(T); let a = c.position.clone(), pire = 0;
      for (let i = 0; i < 90; i++) { p.image(1 / 60); if (i > 1) pire = Math.max(pire, c.position.distanceTo(a) * 60); a = c.position.clone(); }
      const j = p.sim.player.pos, dx = j.x - a.x, dz = j.z - a.z, L = Math.hypot(dx, dz); expect(Math.abs((T.x - a.x) * dz - (T.z - a.z) * dx) / L, `tronc à ${x}`).toBeGreaterThan(T.r + 0.05); expect(pire).toBeLessThan(9);
      p.jeu.touche('KeyW', true); for (let i = 0; i < 180; i++) p.image(1 / 60); p.jeu.touche('KeyW', false); const h = p.sim.player.pos, R = p.profil.reglages; expect(Math.hypot(c.position.x - h.x, c.position.z - h.z)).toBeGreaterThan(R.distance * 0.6);
    }
  });
  it('coûte moins de 0,15 ms par image dans un donjon', () => {
    const c = oeil(), p = partie(vrai, joueur(20), c); p.sim.enter('crypte'); p.cam.enter(null, null, p.sim); p.image(1 / 60); const t = performance.now(); for (let i = 0; i < 2000; i++) p.cam.update(1 / 60, p.sim, 0.5); const ms = (performance.now() - t) / 2000; console.info(`caméra : ${ms.toFixed(4)} ms`); expect(ms).toBeLessThan(0.15);
  });
});
