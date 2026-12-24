// Atelier ENTRÉES ET CAMÉRA : /lab.html?m=entrees   jouable tel quel (cliquer pour capturer la souris, ou manette). Échap libère.
//   scene=course|mur|couloir|pente|meute|colosse|boss|cheval|dragon|dialogue|esquive|mort|epaule   scénario joué au clavier et à la souris simulés
//   planche=8          images réparties sur la durée du scénario, en une seule capture ; de, a = bornes en secondes
//   courbes=1          à la place : vitesses de rotation et de déplacement de la caméra, à cadence irrégulière
//   corps=0            capsules au lieu des vrais modèles       lieu=monde&x=&z=&yaw=   vrai relief et vrais obstacles, dessinés en volumes simples
import * as THREE from 'three';
import { Entrees, Profil } from '../input';
import { Sim } from '../sim/index';
import { mount } from '../sim/mounts';
import type { Act } from '../sim/stats';
import type { Actor, Item, PlayerState, SimEvent, Slot, Space, Vec3 } from '../sim/types';
import { imposer } from '../sim/weather';
import { ActorsSystem } from '../view/actors';
import { CameraJeu } from '../view/camera';
import { createStage } from '../view/stage';
import type { Collider, WorldData } from '../world/types';
import { loadWorld } from '../world/world';
import { joueur, mondePlat } from './ia-monde';

// ───────────── Terrain d'essai : plaine, colline, maison, couloir, piliers ; rayons exacts
const boite = (x: number, z: number, hx: number, hz: number, h: number): Collider => ({ k: 'b', x, z, y: 0, hx, hz, yaw: 0, h });
const OBSTACLES: Collider[] = [boite(16, 14, 5, 4, 6), boite(16, 26, 5, 4, 5), boite(-22, 30, 0.5, 16, 4), boite(-18, 30, 0.5, 16, 4), boite(-20, 46.5, 2.5, 0.5, 4), ...[0, 1, 2].map((i): Collider => ({ k: 'c', x: 8, z: 40 + i * 6, y: 0, r: 1.1, h: 7 }))];
const colline = (x: number, z: number) => { const d = Math.hypot(x, z + 70); return d < 40 ? 14 * (0.5 + 0.5 * Math.cos((d / 40) * Math.PI)) : 0; };
export function terrainEssai(obs = OBSTACLES, sol = colline): WorldData {
  const coupe = (c: Collider, a: Vec3, d: Vec3) => {
    const x = a.x - c.x, z = a.z - c.z; let t0 = d.y ? Math.min((c.y - a.y) / d.y, (c.y + c.h - a.y) / d.y) : a.y > c.y && a.y < c.y + c.h ? -Infinity : Infinity, t1 = d.y ? Math.max((c.y - a.y) / d.y, (c.y + c.h - a.y) / d.y) : Infinity;
    if (c.k === 'c') { const A = d.x * d.x + d.z * d.z, B = x * d.x + z * d.z, q = B * B - A * (x * x + z * z - c.r * c.r); if (q <= 0 || A < 1e-9) return Infinity; t0 = Math.max(t0, (-B - Math.sqrt(q)) / A); t1 = Math.min(t1, (-B + Math.sqrt(q)) / A); }
    else for (const [p, v, h] of [[x, d.x, c.hx], [z, d.z, c.hz]]) { if (Math.abs(v) < 1e-9) { if (Math.abs(p) > h) return Infinity; continue; } t0 = Math.max(t0, Math.min((-h - p) / v, (h - p) / v)); t1 = Math.min(t1, Math.max((-h - p) / v, (h - p) / v)); }
    return t0 >= 0 && t0 <= t1 ? t0 : Infinity;
  };
  const ray: Space['ray'] = (a, d, max) => {
    let m = max; for (const c of obs) m = Math.min(m, coupe(c, a, d));
    for (let t = 0, av = 0; t <= m; av = t, t += 0.4) if (a.y + d.y * t < sol(a.x + d.x * t, a.z + d.z * t) + 0.05) { let lo = av, hi = t; for (let i = 0; i < 8; i++) { const q = (lo + hi) / 2; if (a.y + d.y * q < sol(a.x + d.x * q, a.z + d.z * q) + 0.05) hi = q; else lo = q; } return lo; }
    return m;
  };
  const collide: Space['collide'] = (p, r, h) => {
    let touche = false;
    for (const c of obs) {
      if (p.y >= c.y + c.h || p.y + h <= c.y) continue; const x = p.x - c.x, z = p.z - c.z;
      if (c.k === 'c') { const l = Math.hypot(x, z) || 1e-6, m = c.r + r; if (l < m) { p.x = c.x + (x / l) * m; p.z = c.z + (z / l) * m; touche = true; } }
      else { const ox = c.hx + r - Math.abs(x), oz = c.hz + r - Math.abs(z); if (ox > 0 && oz > 0) { touche = true; if (ox < oz) p.x += Math.sign(x) * ox; else p.z += Math.sign(z) * oz; } }
    }
    return touche;
  };
  const sight: Space['sight'] = (a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); return l < 0.1 || ray(a, { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }, l) >= l - 0.05; };
  return { ...mondePlat(), heightAt: sol, ray, collide, sight, collidersNear: () => obs };
}

export interface Jeu { e: Entrees; cam: CameraJeu; sim: Sim; touche(code: string, bas: boolean): void; /** tourne à cette vitesse, en degrés par seconde */ tourne(lacet: number, tangage?: number): void; monstre(id: string, x: number, z: number, o?: { yaw?: number; boss?: boolean }): Act; ev(e: SimEvent): void }
export interface Scene { depart?: [number, number, number]; cls?: 'guerrier' | 'sylvarque'; duree: number; debut?(j: Jeu): void; /** à chaque image */ fait(j: Jeu, t: number): void }
const bat = (t: number, de: number, a: number) => t >= de && t < a;
/** un appui de 60 ms à chacun de ces instants (un seul appel par touche et par image) */
const tape = (j: Jeu, c: string, t: number, ...d: number[]) => j.touche(c, d.some((x) => bat(t, x, x + 0.06)));
const cap = (a: Actor, b: Actor) => Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
export const SCENES: Record<string, Scene> = {
  course: { duree: 6, fait(j, t) { j.touche('KeyW', bat(t, 0.3, 4.6)); j.touche('ShiftLeft', bat(t, 1.6, 4.6)); j.touche('KeyA', bat(t, 2.6, 3.4)); j.tourne(bat(t, 1.8, 2.8) ? 60 : 0); tape(j, 'Space', t, 3.6); } },
  mur: { depart: [16, 8.8, 0], duree: 6, fait(j, t) { j.tourne(bat(t, 0.4, 5.6) ? 70 : 0); } },
  couloir: { depart: [-20, 10, 0], duree: 7, fait(j, t) { j.touche('KeyW', bat(t, 0.2, 4.8)); j.tourne(bat(t, 5, 6.6) ? 120 : 0); } },
  pente: { depart: [0, -34, Math.PI], duree: 11, fait(j, t) { j.touche('KeyW', t > 0.2); } },
  meute: { duree: 9, debut(j) { j.monstre('loup', 0, 7); j.monstre('bandit', 5, 9); j.monstre('bandit', -5, 8); }, fait(j, t) { tape(j, 'Tab', t, 0.8, 4.6, 7.4); j.touche('KeyD', bat(t, 1.6, 3.2)); j.touche('KeyW', bat(t, 3.2, 4)); j.touche('KeyA', bat(t, 5.4, 7)); } },
  colosse: { duree: 8, debut(j) { j.monstre('sylvain', 0, 9, { boss: true }); }, fait(j, t) { tape(j, 'Tab', t, 0.8); j.touche('KeyW', bat(t, 1.8, 2.7)); j.touche('KeyD', bat(t, 3.4, 5.6)); j.touche('KeyS', bat(t, 6, 7.4)); } },
  boss: { duree: 4.2, debut(j) { const b = j.monstre(new URLSearchParams(globalThis.location?.search).get('qui') ?? 'kharzul', 0, 15, { boss: true }); j.ev({ t: 'boss_debut', id: b.id, name: '', title: '' }); }, fait() {} },
  cheval: { duree: 8, debut(j) { mount(j.sim, 'cheval'); }, fait(j, t) { j.touche('KeyW', t > 0.3 && t < 7); tape(j, 'ShiftLeft', t, 0.8); j.touche('KeyA', bat(t, 3.4, 5.4)); } },
  dragon: { duree: 13, debut(j) { mount(j.sim, 'dragon'); }, fait(j, t) { j.touche('KeyW', t > 0.6); j.touche('Space', bat(t, 0.8, 3.6)); j.tourne(bat(t, 4.5, 6.5) ? 50 : bat(t, 6.8, 8.4) ? -60 : 0, bat(t, 9, 9.8) ? -50 : 0); j.touche('KeyC', bat(t, 9.4, 11.4)); } },
  dialogue: { duree: 3.4, debut(j) { const a = j.monstre('bandit', 0.4, 2.3); a.kind = 'pnj'; a.faction = 'neutre'; a.height = 1.8; a.name = 'Odeline'; j.cam.dialogue(a); }, fait(j, t) { if (t > 2.4) j.cam.dialogue(null); } },
  esquive: { duree: 1.6, debut(j) { j.monstre('bandit', 0, 2.6); }, fait(j, t) { j.touche('KeyD', bat(t, 0.1, 0.8)); if (t > 0.3 && t < 0.32) { j.sim.slowmo(0.35, 0.3); j.ev({ t: 'esquive_parfaite', id: j.sim.player.id }); } tape(j, 'ShiftLeft', t, 0.25); } },
  mort: { duree: 6, fait(j, t) { if (t > 1 && !j.sim.player.dead) { j.sim.kill(j.sim.player); } } },
  epaule: { cls: 'sylvarque', duree: 4, debut(j) { j.monstre('bandit', 1, 14); }, fait(j, t) { tape(j, 'KeyV', t, 1.2); if (bat(t, 2.4, 2.42)) j.e.molette(-3); if (bat(t, 3.2, 3.22)) j.e.molette(8); } },
};

/** Partie sans rendu, dans l'ordre exact que doit suivre src/game.ts : sert à l'atelier et aux tests. */
export function partie(world: WorldData, st: PlayerState, camera: THREE.PerspectiveCamera, auto = true) {
  const sim = new Sim({ world, state: st, seed: 5 }); sim.hour = 10; imposer(sim, 'clair', 1, 1e6);
  const profil = new Profil(auto ? null : undefined), e = new Entrees(profil), cam = new CameraJeu(profil.reglages); cam.init({ camera }); if (auto) e.manettes = () => [];
  const etat = new Map<string, boolean>(), v = [0, 0];
  const jeu: Jeu = { e, cam, sim,
    touche(c, bas) { const l = etat.get(c) ?? false; if (l === bas) return; etat.set(c, bas); if (bas) e.appuie(c, 'clavier', P.temps); else e.relache(c, 'clavier', P.temps); },
    tourne(l, h = 0) { v[0] = l; v[1] = h; },
    monstre(id, x, z, o = {}) { const a = sim.spawn(id, { x, y: world.heightAt(x, z), z }, { level: 20, yaw: o.yaw ?? Math.PI, rank: o.boss ? 'boss' : 'normal' }) as Act; a.def = a.def && { ...a.def, ai: 'aucune' as never }; if (o.boss) a.kind = 'monstre'; a.base.vie *= 50; a.hp = a.maxHp *= 50; return a; },
    ev(x) { sim.events.push(x); } };
  const P = { ...jeu, jeu, profil, temps: 0, acc: 0, recu: (_: SimEvent) => {},
    image(dt: number) {
      P.temps += dt; if (v[0] || v[1]) e.souris((-v[0] * Math.PI / 180 / 0.0022) * dt, (-v[1] * Math.PI / 180 / 0.0022) * dt, P.temps); const it = e.maj(dt, sim, cam, auto ? P.temps : undefined);
      for (P.acc += dt; P.acc >= 1 / 60 - 1e-9; P.acc -= 1 / 60) { sim.step(1 / 60, it); for (const x of sim.events) { cam.onEvent(x, sim); e.onEvent(x, sim); P.recu(x); } sim.events.length = 0; }
      cam.update(dt, sim, P.acc * 60);
    } };
  return P;
}

export default async function (root: HTMLElement, p: URLSearchParams) {
  const n = (k: string, d: number) => +(p.get(k) ?? d), nom = p.get('scene') ?? '', S = SCENES[nom], planche = n('planche', 0), courbes = p.has('courbes'), auto = !!S && (planche > 0 || courbes);
  const col = planche > 12 ? 4 : planche > 4 ? 3 : 2, W = planche ? Math.floor(innerWidth / col) : innerWidth, H = planche ? Math.round((W * 9) / 16) : innerHeight; root.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px`;
  const reel = p.get('lieu') === 'monde', world = reel ? await loadWorld() : terrainEssai(), st = joueur(20, S?.cls ?? 'guerrier'), d = reel ? [n('x', -1655), n('z', 1590), n('yaw', 0)] : S?.depart ?? [0, 0, 0];
  st.pos = { x: d[0], y: world.heightAt(d[0], d[1]), z: d[1] }; st.yaw = d[2]; st.mounts = { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: [] };
  const met = (slot: Slot, model: string, o: Partial<Item> = {}) => { st.equip[slot] = { uid: slot, base: '', name: '', slot, rarity: 'rare', ilvl: 20, reqLevel: 1, stats: {}, upgrade: 0, value: 0, look: { model, icon: '' }, ...o }; };
  for (const s of ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'] as Slot[]) met(s, `${S?.cls ? 'mailles_a' : 'plaques_b'}_${s}`); if (S?.cls) met('arme', 'arc_2', { weapon: 'arc' }); else met('arme', 'epee_2', { weapon: 'epee' });

  const stage = await createStage({ root, world, niveau: 'haute' }), { ctx } = stage; stage.resolution.fixe = 1; stage.setLevel('haute');
  // ── décor : damier de 1 m (repère de vitesse), obstacles en volumes
  const cx = d[0], cz = d[1], T = reel ? 360 : 480, N = 240, g = new THREE.PlaneGeometry(T, T, N, N).rotateX(-Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) + cx, world.heightAt(q.getX(i) + cx, q.getZ(i) + cz), q.getZ(i) + cz); g.computeVertexNormals();
  const ms = new THREE.MeshStandardMaterial({ color: '#77804f', roughness: 0.95 }); ms.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <map_fragment>', 'vec2 c_ = floor(vM.xz), d_ = floor(vM.xz / 8.); diffuseColor.rgb *= .88 + .12 * mod(c_.x + c_.y, 2.) + .16 * mod(d_.x + d_.y, 2.);'); };
  const sol = new THREE.Mesh(g, ctx.prepare(ms)); sol.receiveShadow = true; ctx.scene.add(sol); const pierre = ctx.prepare(new THREE.MeshStandardMaterial({ color: '#9a8a72', roughness: 0.9 }));
  const vus: Collider[] = reel ? world.collidersNear(cx, cz, 150) : OBSTACLES; for (const c of vus) { const m = new THREE.Mesh(c.k === 'c' ? new THREE.CylinderGeometry(c.r, c.r, c.h, 20) : new THREE.BoxGeometry(c.hx * 2, c.h, c.hz * 2), pierre); m.position.set(c.x, c.y + c.h / 2, c.z); if (c.k === 'b') m.rotation.y = c.yaw; m.castShadow = m.receiveShadow = true; ctx.scene.add(m); }

  const P = partie(world, st, ctx.camera as THREE.PerspectiveCamera, auto), { sim, cam, e, jeu } = P;
  // ── corps : vrais modèles, ou capsules à nez
  const acteurs = p.get('corps') === '0' ? null : new ActorsSystem(), capsules = new Map<number, THREE.Group>(); if (acteurs) await acteurs.init(ctx);
  const capsule = (a: Actor) => { const o = new THREE.Group(), r = Math.min(a.radius, a.height * 0.4), m = ctx.prepare(new THREE.MeshStandardMaterial({ color: a.kind === 'joueur' ? '#3f86c9' : '#a5281f', roughness: 0.6 })), k = new THREE.Mesh(new THREE.CapsuleGeometry(r, a.height - 2 * r, 6, 18), m), z = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, r * 0.4, r * 0.9), m); k.position.y = a.height / 2; z.position.set(0, a.height * 0.85, r); for (const x of [k, z]) { x.castShadow = true; o.add(x); } ctx.scene.add(o); return o; };

  cam.enter(null, null, sim); S?.debut?.(jeu); await acteurs?.enter('monde', world, sim); await stage.enter?.('monde', world, sim);
  P.recu = (x) => { acteurs?.onEvent(x, sim); stage.onEvent?.(x, sim); };
  const image = (dt: number) => {
    P.image(dt); const al = P.acc * 60; acteurs?.update(dt, sim, al);
    if (!acteurs) for (const a of sim.actors.values()) { const c = capsules.get(a.id) ?? capsules.set(a.id, capsule(a)).get(a.id)!; c.position.set(a.prev.x + (a.pos.x - a.prev.x) * al, a.prev.y + (a.pos.y - a.prev.y) * al, a.prev.z + (a.pos.z - a.prev.z) * al); c.rotation.y = a.yaw; }
    stage.update?.(dt, sim, al); stage.render(dt);
  };
  Object.assign(window, { __J: { ...P, image, stage }, __renderInfo: () => stage.stats() });
  image(1 / 60); await stage.precompile(); if (acteurs) { for (let i = 0; i < 12; i++) { await new Promise((ok) => setTimeout(ok, 150)); acteurs.update(0.1, sim, 1); } } stage.teleported(); if (S) for (let i = 0; i < 20; i++) stage.render(0.3);

  if (auto && planche) {
    const cv = document.createElement('canvas'), k = cv.getContext('2d')!; cv.width = W * col; cv.height = H * Math.ceil(planche / col); cv.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; document.body.append(cv);
    const de = n('de', 0), a = n('a', S.duree), total = Math.round(a * 60); let i = 0; P.temps = 0;
    for (let f = 0; f <= total; f++) {
      const t = f / 60; S.fait(jeu, t); const prend = i < planche && t >= de + ((a - de) * i) / Math.max(1, planche - 1) - 1e-6; image(1 / 60); if (!prend) continue;
      const X = (i % col) * W, Y = Math.floor(i / col) * H; k.drawImage(ctx.renderer.domElement, X, Y, W, H); k.fillStyle = '#1b1510cc'; k.fillRect(X, Y, 250, 20); k.fillStyle = '#ece0c4'; k.font = '13px sans-serif';
      const c = ctx.camera; k.fillText(`${nom} ${t.toFixed(2)} s   d ${cam.distance.toFixed(1)}  fov ${c.fov.toFixed(0)}  v ${Math.hypot(sim.player.vel.x, sim.player.vel.y, sim.player.vel.z).toFixed(0)}`, X + 6, Y + 14); i++; await new Promise((r) => setTimeout(r));
    }
  } else if (auto) {
    // ── fluidité : cadence irrégulière (7 à 33 ms), aucune image dessinée ; on trace ce que l'œil perçoit
    const L: number[][] = [], c = ctx.camera, v0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), tete = new THREE.Vector3(); let g0 = 7; const hasard = () => (g0 = (g0 * 16807) % 2147483647) / 2147483647; P.temps = 0;
    for (let t = 0; t < S.duree;) { const dt = hasard() < 0.08 ? 0.033 : 0.007 + hasard() * 0.011; S.fait(jeu, t); v0.copy(c.position); q0.copy(c.quaternion); P.image(dt); t += dt; const al = P.acc * 60, j = sim.player; tete.set(j.prev.x + (j.pos.x - j.prev.x) * al, j.prev.y + (j.pos.y - j.prev.y) * al + 1.6, j.prev.z + (j.pos.z - j.prev.z) * al).project(c); L.push([t, (c.quaternion.angleTo(q0) * 57.3) / dt, c.position.distanceTo(v0) / dt, tete.x, tete.y, c.fov, cam.distance]); }
    const cv = document.createElement('canvas'), k = cv.getContext('2d')!; cv.width = innerWidth; cv.height = innerHeight; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:9;background:#1b1510'; document.body.append(cv); k.font = '14px sans-serif';
    [['rotation (°/s)', '#e0662a'], ['déplacement (m/s)', '#c9963f'], ['héros à l’écran, x', '#8fd0ea'], ['héros à l’écran, y', '#5fae3f'], ['champ (°)', '#a45bc4'], ['distance (m)', '#d9c49a']].forEach(([nomC, coul], i) => { const h = cv.height / 6, y = i * h, val = L.map((l) => l[i + 1]), lo = Math.min(...val), hi = Math.max(...val, lo + 1e-3); k.strokeStyle = coul; k.lineWidth = 1.5; k.beginPath(); L.forEach((l, j) => k.lineTo((l[0] / S.duree) * cv.width, y + h - 12 - ((val[j] - lo) / (hi - lo)) * (h - 34))); k.stroke(); k.fillStyle = coul; k.fillText(`${nomC}   ${lo.toFixed(2)} … ${hi.toFixed(2)}`, 8, y + 15); k.fillStyle = '#3a2e22'; k.fillRect(0, y + h - 2, cv.width, 1); });
    Object.assign(window, { __courbes: L });
  } else {
    const aide = document.createElement('div'); aide.style.cssText = 'position:fixed;left:16px;bottom:14px;font:15px sans-serif;color:#ece0c4;text-shadow:0 1px 2px #000;pointer-events:none;white-space:pre'; document.body.append(aide);
    if (!S) { for (const [m, x, z] of [['loup', 3, 14], ['bandit', -3, 16], ['bandit', 6, 20]] as const) jeu.monstre(m, x, z); jeu.monstre('kharzul', -4, 60, { boss: true }); }
    e.branche(ctx.renderer.domElement); e.surCommande = (c) => { aide.dataset.c = c; };
    let av = performance.now(), t = 0; const boucle = (m: number) => { requestAnimationFrame(boucle); const dt = Math.min(0.1, (m - av) / 1000); av = m; t += dt; if (S) S.fait(jeu, t % (S.duree + 1)); image(dt); aide.textContent = `${e.pointeur || e.appareil === 'manette' ? '' : 'Cliquer pour jouer. '}${e.appareil}   tenu : ${[...e.intent.held].join(' ')}   ${aide.dataset.c ?? ''}`; }; requestAnimationFrame(boucle);
  }
  (window as unknown as { __ready: boolean }).__ready = true;
}
