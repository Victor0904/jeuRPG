// Atelier HÉROS, vue « jeu » : la vraie simulation sur un terrain vallonné et le vrai ActorsSystem. window.__J pilote la scène pas à pas (captures reproductibles).
//   cls, race, sexe, tenue, cape, arme, gauche    le joueur        n   habitants qui marchent        betes, rang   monstres alignés
//   monture=cheval|dragon      relief=0..1        az, el, h        caméra (degrés, hauteur visible)
//   scene=1 (vrai rendu), heure, meteo, zone
import * as THREE from 'three';
import { Sim } from '../sim/index';
import { mount } from '../sim/mounts';
import { imposer } from '../sim/weather';
import type { ActionSlot, Actor, ClassId, Intent, Item, Rank, Slot } from '../sim/types';
import type { Npc } from '../world/types';
import { ActorsSystem, Vitrine, CHEVEUX } from '../view/actors/index';
import type { Atelier } from './heros_scene';
import { look } from './heros_vues';
import { joueur, mondePlat } from './ia-monde';

const TENUES = ['tissu', 'cuir', 'mailles', 'plaques'].flatMap((m) => ['a', 'b', 'c'].map((v) => `${m}_${v}`)), PIECES = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'];
export default {
  async jeu(A: Atelier, p: URLSearchParams) {
    const n = +(p.get('n') ?? 0), R = +(p.get('relief') ?? 0), bosse = (x: number, z: number) => R * (Math.sin(x * 0.35) * 0.7 + Math.cos(z * 0.28 + x * 0.1) * 0.8 - 0.8 + Math.sin(x * 1.3 + z) * 0.08);
    const cls = (p.get('cls') ?? 'guerrier') as ClassId, st = joueur(30, cls); st.race = (p.get('race') ?? 'humain') as any; st.sex = (p.get('sexe') ?? 'f') as any; st.look = { skin: 1, hair: st.sex === 'f' ? 5 : 3, hairColor: CHEVEUX[3], eyes: '#3d73a8' };
    const met = (slot: Slot, model: string | null, o: Partial<Item> = {}) => { if (model) st.equip[slot] = { uid: slot, base: '', name: '', slot, rarity: 'epique', ilvl: 30, reqLevel: 1, stats: {}, upgrade: 0, value: 0, look: { model, icon: '', glow: p.get('lueur') ?? undefined }, ...o }; };
    const T = p.get('tenue') ?? 'plaques_b'; for (const s of PIECES) met(s as Slot, `${T}_${s}`); met('cape', p.get('cape')); st.time = +(p.get('heure') ?? 10) * 60; st.mounts = { cheval: p.get('cheval') ?? 'cheval_bai', dragon: p.get('dragon') ?? 'dragon_bronze', looks: [] };
    const monde = { ...mondePlat({}), heightAt: bosse }, sys = new ActorsSystem(); await sys.init(A.ctx); const cat = sys.garde.catalogue, ar = p.get('arme') ?? 'epee_2', ga = p.get('gauche'); met('arme', ar, { weapon: cat[ar]?.weapon as any }); met('gauche', ga, { offhand: cat[ga ?? '']?.offhand as any, weapon: cat[ga ?? '']?.weapon as any });
    const sim = new Sim({ world: monde as any, state: st, seed: 5 }), it: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
    imposer(sim, (p.get('meteo') ?? 'clair') as any, 1, 1e6); const promeneurs: { a: Actor; w: number; r: number; v: number; x: number; z: number }[] = [];
    // habitants : placés par la simulation, promenés ici en cercles pour éprouver les allures
    for (let i = 0; i < n; i++) {
      const w = (i * 2.4) % 6.28, x = ((i % 10) - 4.5) * 2.2, z = -3 - Math.floor(i / 10) * 2.6, t = TENUES[i % 12], npc: Npc = { id: 'h' + i, name: '', title: '', role: 'habitant', x, z, yaw: w, lines: [], look: { race: (['humain', 'elfe', 'orque'] as const)[i % 3], sex: i % 2 ? 'f' : 'm', hair: 1 + (i % 8), hairColor: CHEVEUX[i % 12], outfit: [...PIECES.map((s) => `${t}_${s}`), ...(i % 4 ? [] : ['cape_' + 'abc'[(i / 4) % 3 | 0]])], tint: i > 11 ? ([['#7a2f2a', '#c9963f'], ['#2f4a6b', '#d9d2c0'], ['#3f5a34', '#b98a3a']][i % 3] as [string, string]) : undefined } };
      const a = sim.spawn('loup', { x, y: bosse(x, z), z }); a.kind = 'pnj'; a.defId = npc.id; a.faction = 'neutre'; a.height = 1.8; a.radius = 0.4; a.ai.npc = npc; promeneurs.push({ a, w, r: 0.9, v: [0, 1.2, 3, 6, 8.4][i % 5], x, z });
    }
    const betes = (p.get('betes') ?? '').split(',').filter(Boolean), pas = +(p.get('pas') ?? 2.4), rangs = (p.get('rang') ?? 'normal').split(',') as Rank[]; betes.forEach((b, i) => { const x = (i - (betes.length - 1) / 2) * pas, z = +(p.get('d') ?? 3.5), a = sim.spawn(b, { x, y: bosse(x, z), z }, { level: 30, rank: rangs[i % rangs.length], yaw: Math.PI }); a.def = { ...a.def!, inerte: a.def!.inerte ?? !p.get('ia') }; });
    await sys.enter('monde', monde as any, sim); A.terre.geometry = new THREE.PlaneGeometry(120, 120, 240, 240).rotateX(-Math.PI / 2); A.terre.rotation.x = 0; const P = A.terre.geometry.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setY(i, bosse(P.getX(i), P.getZ(i))); A.terre.geometry.computeVertexNormals(); A.stage?.enter?.('monde', monde as any, sim);
    const cam = { az: +(p.get('az') ?? 30), el: +(p.get('el') ?? 10), h: +(p.get('h') ?? 3.2), y: +(p.get('y') ?? 1), suit: true, x: 0, z: 0 }, cible = new THREE.Vector3(), H = 1 / 60;
    const image = (dt: number) => {
      sim.step(dt, it); it.pressed.clear(); it.released.clear();
      for (const o of promeneurs) { const a = o.a; o.w += (o.v / (o.v > 5 ? 3 : o.r)) * dt; const r = o.v > 5 ? 3 : o.r; a.prev = { ...a.pos }; a.prevYaw = a.yaw; if (o.v) { a.pos.x = o.x + Math.sin(o.w) * r; a.pos.z = o.z + Math.cos(o.w) * r; a.vel.x = Math.cos(o.w) * o.v; a.vel.z = -Math.sin(o.w) * o.v; a.yaw = o.w + Math.PI / 2; } a.pos.y = bosse(a.pos.x, a.pos.z); a.onGround = true; }
      for (const e of sim.events) { sys.onEvent(e, sim); A.stage?.onEvent?.(e, sim); } sim.events.length = 0; A.stage?.update?.(dt, sim, 1);
      sys.update(dt, sim, 1); const j = sys.joueur?.root.position ?? sim.player.pos; if (cam.suit) cible.set(j.x + cam.x, j.y + cam.y, j.z + cam.z); A.cadre(cible.x, cible.y, cible.z, cam.h, cam.az, cam.el); A.sol.position.set(j.x + 4, j.y + 6, j.z + 6); A.sol.target.position.set(j.x, j.y, j.z);
    };
    let libre = false; const touches = (k: string) => { for (const x of k.split(',')) if (x) it.pressed.add(x as ActionSlot); };
    const J = { sim, sys, it, cam, THREE,
      /** avance de s secondes ; k : touches pressées au premier pas */
      avance(s: number, k = '') { touches(k); for (let i = 0; i < Math.max(1, Math.round(s / H)); i++) image(H); A.r.render(); },
      libre(o: boolean) { libre = o; }, attend: () => new Promise<void>((ok) => setTimeout(ok, 900)),
      /** temps CPU moyen et pire de sys.update sur k images, sans rendu */
      mesure(k = 300) { const m: number[] = []; for (let i = 0; i < k; i++) { image(H); m.push(sys.ms); } m.sort((a, b) => a - b); return { moyenne: +(m.reduce((a, b) => a + b, 0) / k).toFixed(3), mediane: +m[k >> 1].toFixed(3), p95: +m[Math.floor(k * 0.95)].toFixed(3), corps: sim.actors.size }; } };
    J.avance(1); await J.attend(); if (p.get('monture')) { mount(sim, p.get('monture') as 'cheval' | 'dragon'); J.avance(0.1); await J.attend(); await J.attend(); }
    J.avance(1); A.boucle((dt) => { if (libre) image(Math.min(dt, 0.05)); }); (window as any).__J = J;
  },
  async vitrine(A: Atelier, p: URLSearchParams) {
    const sys = new ActorsSystem(); await sys.init(A.ctx); const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:60px;top:40px;width:520px;height:820px;background:linear-gradient(#3b4650,#191512);border:2px solid #c9963f'; document.body.append(c); const v = new Vitrine(sys, c); const t = p.get('tenue') ?? 'mailles_c';
    await v.montre({ ...look('elfe', 'f', t, { cape: 'cape_b', arme: 'epee_3' }), hair: 5 }); v.zoom = +(p.get('zoom') ?? 0); A.boucle((dt) => v.rend(dt)); (window as any).__V = v; await new Promise((ok) => setTimeout(ok, 1500));
  },
};
