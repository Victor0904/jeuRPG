// Héros et acteurs : les catalogues, les clips et l'animation doivent s'accorder, sans navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import '../src/sim/index';
import type { Actor, PlayerState } from '../src/sim/types';
import { MONSTERS } from '../src/data/monsters';
import { Anime, Gestuelle, conduite, conduit, type Conduite } from '../src/view/actors/anime';
import { ALLURES, GARDE, GESTES, type Style } from '../src/view/actors/gestes';
import { Bibliotheque, Rig } from '../src/view/actors/rig';
import { CAPE, etage, lookJoueur, lookPnj } from '../src/view/actors/garderobe';

const lire = (f: string): Record<string, any> => JSON.parse(fs.readFileSync('public/assets/' + f, 'utf8'));
const armures = lire('equipement/catalogue.armures.json'), armes = lire('equipement/catalogue.armes.json'), TYPES = ['tissu', 'cuir', 'mailles', 'plaques'], PIECES = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'];
let rig: Rig, bib: Bibliotheque, clips: Map<string, THREE.AnimationClip>;
beforeAll(async () => {
  await MeshoptDecoder.ready; const b = fs.readFileSync('public/assets/anims/ual.glb'), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
  rig = Rig.deScene(g.scene as THREE.Group); clips = new Map(g.animations.map((c) => [c.name, c])); bib = new Bibliotheque(rig, clips);
}, 30000);

describe('catalogue des armures', () => {
  it('contient quatre matières, trois variantes, huit emplacements et trois capes, fichiers présents', () => {
    const cles = TYPES.flatMap((t) => ['a', 'b', 'c'].flatMap((v) => PIECES.map((p) => `${t}_${v}_${p}`))).concat('cape_a', 'cape_b', 'cape_c'); expect(Object.keys(armures).sort()).toEqual(cles.sort());
    for (const [k, f] of Object.entries(armures)) {
      for (const s of ['f', 'm']) expect(fs.existsSync('public/assets/' + f.files[s]), `${k} ${s}`).toBe(true);
      for (const t of ['couleur', 'relief', 'matiere']) expect(fs.existsSync(`public/assets/${f.planche}.${t}.webp`), `${k} ${t}`).toBe(true);
      expect(f.label.length, k).toBeGreaterThan(3); expect(f.teintes, k).toHaveLength(2); expect(f.hides, k).not.toContain('cou');
    }
  });
});

describe('poids des armures', () => {
  it('aucun sommet n’est tenu par la racine ni laissé sans poids', async () => {
    const charge = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), fautes: string[] = [];
    for (const f of fs.readdirSync('public/assets/equipement/armures').filter((x) => x.endsWith('.glb'))) {
      const b = fs.readFileSync('public/assets/equipement/armures/' + f), g = await charge.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
      g.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const w = m.geometry.attributes.skinWeight, j = m.geometry.attributes.skinIndex, os = m.skeleton.bones; for (let i = 0; i < w.count; i++) { let s = 0, r = 0; for (let k = 0; k < 4; k++) { const p = w.getComponent(i, k); s += p; if (os[j.getComponent(i, k)]?.name === 'root') r += p; } if (!(s > 0.9) || r > 0.02) { fautes.push(`${f} ${i}`); break; } } });
    }
    expect(fautes).toEqual([]);
  }, 60000);
});

describe('clips', () => {
  it('chaque geste et chaque garde existent dans ual.glb', () => {
    const manque = new Set<string>(); for (const [s, t] of Object.entries(GESTES)) for (const [k, g] of Object.entries(t)) for (const c of [g.clip, g.suite]) if (c && !clips.has(c)) manque.add(`${s}.${k} → ${c}`);
    for (const g of Object.values(GARDE)) for (const c of [g.repos, g.course]) if (c && !clips.has(c)) manque.add(c); for (const c of ['Cheval_Repos', 'Cheval_Pas', 'Cheval_Galop', 'Dragon_Assis', 'Dragon_Vol', 'Dragon_Pique', 'Joie_Saut', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Death01', ...ALLURES.map((a) => a.clip)]) if (!clips.has(c)) manque.add(c);
    expect([...manque]).toEqual([]);
  });
  it('les monstres du squelette commun ne demandent que des clips fournis', () => {
    const manque: string[] = [], fiches = { ...lire('monstres/catalogue.humanoides.json'), ...lire('monstres/boss/catalogue.boss.json') };
    for (const [k, f] of Object.entries(fiches)) if (f.rig === 'ual') for (const [t, c] of Object.entries(f.clips as Record<string, string>)) if (t !== 'apparait' && !clips.has(c)) manque.push(`${k}.${t} → ${c}`);
    expect(manque).toEqual([]); for (const d of Object.values(MONSTERS)) if (!d.decor && !d.model.startsWith('boss_')) expect({ ...fiches, ...lire('monstres/catalogue.betes.json') }[d.model], d.id).toBeTruthy();
  });
});

describe('animation', () => {
  const marche = (an: Anime, c: Conduite, s: number, f?: (dt: number) => void) => { for (let i = 0; i < s * 60; i++) { an.update(1 / 60, c); f?.(1 / 60); } };
  it.each([1, 2.4, 5.4, 7, 7.7, 9.5])('à %s m/s le pied d’appui reste au sol sans patiner', (v) => {
    const an = new Anime(rig, bib), c = conduite(); c.vz = v; marche(an, c, 1.5); const os = ['ball_l', 'ball_r'].map((n) => rig.os(n) * 3), av = [0, 0], bas = [9, 9], traces: [number, number, number][] = []; os.forEach((o, k) => (av[k] = an.wp[o + 2]));
    marche(an, c, 3, (dt) => os.forEach((o, k) => { const y = an.wp[o + 1], z = an.wp[o + 2]; bas[k] = Math.min(bas[k], y); traces.push([k, y, (z - av[k]) / dt + v]); av[k] = z; }));
    // pied posé : à moins d'un centimètre de son point le plus bas. En courant, l'appui est bref et la moyenne porte sur peu d'images
    const g = traces.filter(([k, y]) => y < bas[k] + 0.01).map((t) => t[2]), m = g.reduce((a, b) => a + b, 0) / g.length; expect(g.length).toBeGreaterThan(8); expect(Math.abs(m) / v, `glissement moyen ${m.toFixed(2)} m/s`).toBeLessThan(0.06);
  });
  it('un géant deux fois plus grand à 8 m/s a la cadence d’un humain à 4 m/s', () => { const f = (v: number, e: number) => { const an = new Anime(rig, bib), c = conduite(); c.vz = v; c.echelle = e; marche(an, c, 1); const a = an.phase; an.update(1 / 60, c); return (an.phase - a + 1) % 1; }; expect(f(8, 2)).toBeCloseTo(f(4, 1), 5); });
  it('aucun geste ne produit de pose invalide, et tous se terminent', () => {
    for (const s of Object.keys(GESTES) as Style[]) for (const t of Object.keys(GESTES[s]) as Actor['anim']['tag'][]) {
      const an = new Anime(rig, bib), c = conduite(); an.style = s; c.vz = 5; an.joue(t, 0.6); marche(an, c, 0.3); expect(an.wA, `${s}.${t}`).toBeGreaterThan(0.5); expect(an.wq.every(Number.isFinite) && an.wp.every(Number.isFinite), `${s}.${t}`).toBe(true); marche(an, c, 1.5); expect(an.actif, `${s}.${t}`).toBeNull();
    }
  });
  it('attaquer en courant ne fige pas les jambes', () => {
    const an = new Anime(rig, bib), c = conduite(), p = rig.os('foot_l') * 3; an.style = 'une'; c.vz = 7; marche(an, c, 1); an.joue('attaque1', 0.6); let a = 9, b = -9; marche(an, c, 0.5, () => { a = Math.min(a, an.wp[p + 2]); b = Math.max(b, an.wp[p + 2]); }); expect(b - a).toBeGreaterThan(0.6);
  });
  it('les pieds suivent la pente', () => {
    const an = new Anime(rig, bib), c = conduite(), l = rig.os('foot_l') * 3, r = rig.os('foot_r') * 3; marche(an, c, 1); const plat = an.wp[l + 1] - an.wp[r + 1]; c.sol = (x) => x * 0.5; marche(an, c, 1); expect(an.wp[l + 1] - an.wp[r + 1] - plat).toBeCloseTo((an.wp[l] - an.wp[r]) * 0.5, 1);
  });
  it('le geste d’un coup annoncé frappe à l’instant annoncé, et le boss joue son entrée', () => {
    const k: (number | undefined)[] = [], entrees: number[] = [], g = new Gestuelle(), a = { anim: { tag: 'attaque1', seq: 1, at: 2, dur: 1.5 }, cast: null, rompuUntil: 0, statuses: [] } as unknown as Actor, an = { joue: (_t: string, _d: number, _a: number, i?: number) => k.push(i), arrete: () => {} };
    g.annonce(2, 1.05); g.suit(an, a, 2); expect(k).toEqual([1.05 / 1.5]); a.anim = { tag: 'attaque1', seq: 2, at: 9, dur: 0.6 }; g.suit(an, a, 9); expect(k[1]).toBeUndefined();
    a.anim = { tag: 'apparait', seq: 3, at: 12, dur: 4 }; g.suit(an, a, 12.1, (d) => entrees.push(d)); expect(entrees).toEqual([4]); expect(k).toHaveLength(2);
  });
  it('la main gauche tient le manche, le tas d’os s’affaisse, les bras s’écartent d’une jupe', () => {
    const an = new Anime(rig, bib), c = conduite(), G = rig.os('hand_l') * 3, D = rig.os('hand_r') * 3; an.style = 'deux'; c.combat = true; const o = new THREE.Vector3(), axe = new THREE.Vector3(0, 1, 0);
    marche(an, c, 1, () => { o.fromArray(an.wp, D); an.empoigne(1 / 60, o, axe, -0.5, 0.5); }); expect(Math.hypot(an.wp[G] - o.x, an.wp[G + 2] - o.z)).toBeLessThan(0.13);
    const b = new Anime(rig, bib), x = (n: Anime) => { n.update(1 / 60, conduite()); return n.wp[G]; }; const avant = x(b); for (let i = 0; i < 60; i++) { b.update(1 / 60, conduite()); b.ecarteBras(1 / 60, 0, 0.1); } expect(b.wp[G] - avant).toBeGreaterThan(0.05);
    const t = new Anime(rig, bib), e = conduite(); e.tas = true; marche(t, e, 2); for (let i = 1; i < rig.noms.length; i++) expect(t.wp[i * 3 + 1], rig.noms[i]).toBeLessThan(0.35);
  });
  it('l’incantation s’arrête quand le sort est interrompu, la garde suit le bouclier', () => {
    const appels: string[] = [], g = new Gestuelle(), a = { anim: { tag: 'incante', seq: 1, at: 0, dur: 2 }, cast: {}, blocking: false, rompuUntil: 0, statuses: [], vel: { x: 0, y: 0, z: 0 }, combatUntil: 0, loco: 'repos', pitch: 0, onGround: true } as unknown as Actor, an = { joue: (t: string) => appels.push(t), arrete: () => appels.push('fin') };
    g.suit(an, a, 0.1); g.suit(an, a, 0.5); expect(appels).toEqual(['incante']); a.cast = null; g.suit(an, a, 0.6); g.suit(an, a, 0.7); expect(appels).toEqual(['incante', 'fin']);
    a.anim = { tag: 'bloque', seq: 2, at: 1, dur: 60 }; a.blocking = true; g.suit(an, a, 1); expect(appels).toHaveLength(2); const c = conduite(); conduit(c, a, 1, 1); expect(c.bloque).toBe(true);
    a.anim = { tag: 'mort', seq: 3, at: 2, dur: 2.6 }; conduit(c, a, 2.5, 1); expect(c.mort).toBe(true); conduit(c, a, 5, 1); expect(c.mort).toBe(false);
  });
});

describe('apparences', () => {
  it('range la tenue d’un habitant dans ses emplacements', () => {
    const l = lookPnj({ race: 'orque', sex: 'm', hair: 2, hairColor: '#000000', outfit: ['cuir_b_torse', 'cape_a', 'hache2m_1', 'bouclier_1'], tint: ['#112233', '#445566'] }, 5); expect(l.pieces.torse).toEqual({ model: 'cuir_b_torse', tint: ['#112233', '#445566'] }); expect(l.pieces.cape?.model).toBe('cape_a'); expect(l.pieces.arme?.model).toBe('hache2m_1'); expect(l.pieces.gauche?.model).toBe('bouclier_1');
    for (const p of Object.values(l.pieces)) expect(armures[p!.model] ?? armes[p!.model], p!.model).toBeTruthy();
  });
  it('la transmogrification remplace le modèle et garde la lueur de l’objet', () => {
    const it_ = { look: { model: 'plaques_a_torse', glow: '#ff8800', icon: '' } }, l = lookJoueur({ race: 'elfe', sex: 'f', look: { skin: 1, hair: 2, hairColor: '#fff', eyes: '#00f' }, equip: { torse: it_, tete: { look: { model: 'cuir_a_tete', icon: '' } } }, transmo: { torse: 'mailles_c_torse' } } as unknown as PlayerState);
    expect(l.pieces.torse).toEqual({ model: 'mailles_c_torse', glow: '#ff8800' }); expect(l.pieces.tete?.model).toBe('cuir_a_tete');
  });
  it('étage de cape borné', () => { expect(etage(CAPE.y, 9)[0]).toBe(0); expect(etage(CAPE.y, -9)).toEqual([CAPE.y.length - 2, 1]); const [q, f] = etage(CAPE.y, (CAPE.y[1] + CAPE.y[2]) / 2); expect(q).toBe(1); expect(f).toBeCloseTo(0.5); });
});
