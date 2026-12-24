import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Entrees, type Oeil } from '../src/input';
import { BOUTONS, type Bouton, type Brute, Manette, stick } from '../src/input/manette';
import { CURSEURS, Profil, liaisonsOrigine } from '../src/input/reglages';
import type { ActionSlot } from '../src/sim/types';
import { banc, PAS, type Banc } from './noyau-banc';

/** manette simulée, disposition standard */
class Fausse {
  index = 0; id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'; mapping: GamepadMappingType = 'standard'; connected = true;
  buttons = Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })); axes = [0, 0, 0, 0];
  vibrationActuator = { playEffect: vi.fn(async (..._: unknown[]) => 'complete') };
  met(b: Bouton, v: number | boolean = true) { const x = +v; this.buttons[BOUTONS.indexOf(b)] = { pressed: x > 0.1, value: x }; return this; }
}
const magasin = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };
const oeil = (): Oeil => ({ yaw: 0, viseeYaw: 0, viseePitch: 0, regarde(_d, _s, r) { this.yaw += r.dx; } });

let b: Banc, e: Entrees, o: Oeil, t: number, pads: (Brute | null)[];
beforeEach(() => { b = banc(); e = new Entrees(new Profil(magasin())); o = oeil(); t = 100; pads = []; e.manettes = () => pads; });
/** une image de n pas de simulation ; renvoie les actions vues par le premier pas */
const image = (n = 1): ActionSlot[] => { t += n * PAS; const it = e.maj(n * PAS, b.sim, o, t), vu = [...it.pressed]; b.it = it; b.pas(n); return vu; };
const images = (s: number, n = 1) => { const l: ActionSlot[] = []; for (let k = 0; k < Math.round(s / PAS / n); k++) l.push(...image(n)); return l; };

describe('clavier et souris', () => {
  it('à 30 i/s, un appui de 5 ms entre deux images déclenche l’action, une seule fois', () => {
    image(2); e.appuie('Mouse0', 'clavier', t + 0.01); e.relache('Mouse0', 'clavier', t + 0.015);
    expect(image(2)).toEqual(['leger']); expect(e.intent.held.size).toBe(0); expect(image(2)).toEqual([]);
    expect(b.j.anim.tag).toBe('attaque1');
  });
  it('à 240 i/s, l’appui attend le pas de simulation qui le consomme', () => {
    e.appuie('KeyF', 'clavier', t); e.relache('KeyF', 'clavier', t);
    e.maj(1 / 240, b.sim, o, t); e.maj(1 / 240, b.sim, o, t);
    expect(e.intent.pressed.has('dash')).toBe(true); expect(e.intent.released.has('dash')).toBe(true);
  });
  it('Z Q S D physiques : le déplacement suit la caméra, longueur 1 en diagonale', () => {
    e.appuie('KeyW', 'clavier', t); image(); expect(e.intent.mz).toBeCloseTo(1); expect(e.intent.mx).toBeCloseTo(0);
    o.yaw = Math.PI / 2; image(); expect(e.intent.mx).toBeCloseTo(1); expect(e.intent.mz).toBeCloseTo(0);
    o.yaw = 0; e.appuie('KeyD', 'clavier', t); image(); expect(Math.hypot(e.intent.mx, e.intent.mz)).toBeCloseTo(1); expect(e.intent.mx).toBeLessThan(-0.5);   // droite = -x en regardant +z
  });
  it('souris vers la droite : la caméra tourne à droite ; un saut aberrant est ignoré', () => {
    e.souris(100, 0, t); image(); expect(o.yaw).toBeCloseTo(-0.22); e.souris(3000, 0, t); image(); expect(o.yaw).toBeCloseTo(-0.22);
  });
  it('hors combat : le sprint part à l’appui, la roulade au relâchement bref', () => {
    e.appuie('KeyW', 'clavier', t); e.appuie('ShiftLeft', 'clavier', t); expect(image()).toEqual([]); expect(e.intent.sprint).toBe(true);
    images(0.08); e.relache('ShiftLeft', 'clavier', t); expect(image()).toEqual(['roulade']); expect(e.intent.sprint).toBe(false);
    e.appuie('ShiftLeft', 'clavier', t); images(0.5); e.relache('ShiftLeft', 'clavier', t); expect(images(0.2)).toEqual([]);
  });
  it('en combat : la roulade part à l’appui, dans l’image même', () => {
    b.j.combatUntil = b.sim.time + 9; image(); e.appuie('ShiftLeft', 'clavier', t); expect(image()).toEqual(['roulade']); expect(b.evts('roulade').length).toBe(1);
    images(0.1); e.relache('ShiftLeft', 'clavier', t); expect(images(0.3)).toEqual([]);
  });
  it('Tab : verrouille, puis cible suivante à l’appui court, libère au maintien', () => {
    b.monstre('mannequin', 5); b.monstre('mannequin', 6, { x: 3 }); image();
    e.appuie('Tab', 'clavier', t); expect(image()).toEqual(['verrou']); e.relache('Tab', 'clavier', t); const un = b.sim.lockId; expect(un).toBeGreaterThan(0);
    image(); e.appuie('Tab', 'clavier', t); images(0.1); e.relache('Tab', 'clavier', t); expect(images(0.05).slice(0, 2)).toEqual(['cibleD', 'cibleG']); const deux = b.sim.lockId; expect(deux).not.toBe(un); expect(deux).toBeGreaterThan(0);   // l'autre est à gauche
    e.appuie('Tab', 'clavier', t); images(0.1); e.relache('Tab', 'clavier', t); images(0.05); expect(b.sim.lockId).toBe(un); image();
    e.appuie('Tab', 'clavier', t); images(0.45); expect(b.sim.lockId).toBe(0); e.relache('Tab', 'clavier', t); expect(images(0.1)).toEqual([]);
  });
  it('coup sec de souris, cible verrouillée : change de cible une seule fois', () => {
    b.monstre('mannequin', 5); image(); e.appuie('Mouse1', 'clavier', t); e.relache('Mouse1', 'clavier', t); image(); expect(b.sim.lockId).toBeGreaterThan(0); image();
    const vu: ActionSlot[] = []; for (let i = 0; i < 6; i++) { e.souris(80, 0, t); vu.push(...image()); } expect(vu).toEqual(['cibleD']);
    images(0.5); for (let i = 0; i < 60; i++) { e.souris(4, 0, t); vu.push(...image()); } expect(vu).toEqual(['cibleD']);
  });
  it('monture : appui court et maintien ; en selle, un appui bref enclenche le galop', () => {
    b = banc({ etat: { mounts: { cheval: 'cheval_bai', dragon: 'dragon_bronze', looks: [] } } }); image();
    e.appuie('KeyG', 'clavier', t); expect(images(0.5)).toEqual([]); expect(b.j.loco).toBe('cheval'); e.relache('KeyG', 'clavier', t); expect(images(0.1)).toEqual([]);
    e.appuie('KeyW', 'clavier', t); e.appuie('ShiftLeft', 'clavier', t); image(); e.relache('ShiftLeft', 'clavier', t); images(1); expect(e.intent.sprint).toBe(true); expect(b.evts('roulade').length).toBe(0);
    e.relache('KeyW', 'clavier', t); image(); expect(e.intent.sprint).toBe(false);
    e.appuie('KeyG', 'clavier', t); images(0.1); e.relache('KeyG', 'clavier', t); images(0.1); expect(b.j.loco).toBe('repos');
  });
});

describe('manette', () => {
  let p: Fausse; beforeEach(() => { p = new Fausse(); pads = [p]; image(); });
  it('un appui relâché entre deux images est gardé ; la manette prend la main et la rend', () => {
    p.met('r1'); e.sonde(t); p.met('r1', 0); e.sonde(t + 0.008); expect(image(2)).toEqual(['leger']); expect(e.appareil).toBe('manette');
    e.souris(5, 0, t); expect(e.appareil).toBe('manette'); e.souris(80, 0, t); expect(e.appareil).toBe('clavier');
  });
  it('L2 change les boutons ; L2 seul descend ; L2 + R2 tirés ensemble donnent l’ultime', () => {
    p.met('l2', 0.6); image(); expect(e.intent.down).toBe(true); p.met('carre'); expect(image()).toEqual(['s1']); p.met('carre', 0); p.met('rond'); expect(image()).toEqual(['s3']); p.met('rond', 0).met('r1'); expect(image()).toEqual(['art']);
    p.met('r1', 0).met('l2', 0); image(); p.met('carre'); expect(image()).toEqual(['interagir']); p.met('carre', 0); image();
    p.met('l2', 0.15).met('r2', 0.5); expect(image()).toEqual(['ult']);
  });
  it('gâchette qui tremble autour du seuil : un seul appui, maintien continu', () => {
    p.met('r2', 0.34); expect(image()).toEqual(['lourd']); for (const v of [0.28, 0.33, 0.25, 0.4]) { p.met('r2', v); expect(image()).toEqual([]); expect(e.intent.held.has('lourd')).toBe(true); }
    p.met('r2', 0.1); image(); expect(e.intent.held.has('lourd')).toBe(false);
  });
  it('rond : roulade en appui, sprint en maintien ; sur le dragon, L2 + rond ne lance pas de sort', () => {
    p.axes[1] = -1; p.met('rond'); image(); expect(e.intent.sprint).toBe(true); expect(e.intent.mz).toBeGreaterThan(0.99); images(0.08); p.met('rond', 0); expect(image()).toEqual(['roulade']);
    b.j.loco = 'dragon_vol'; image(); b.j.loco = 'dragon_vol'; e.maj(PAS, b.sim, o, t); p.met('l2', 1); e.sonde(t); p.met('rond'); e.sonde(t); const it = e.maj(PAS, b.sim, o, t); expect([...it.pressed]).toEqual([]); expect(it.sprint && it.down).toBe(true);
  });
  it('sticks : zone morte radiale, plein régime avant le bord, axe dominant', () => {
    const v = { x: 0, y: 0 }; expect(stick(0.07, 0.06, 0.1, 1, v)).toEqual({ x: 0, y: 0 }); stick(0.67, 0.67, 0.1, 1, v); expect(Math.hypot(v.x, v.y)).toBeCloseTo(1); stick(0.52, 0, 0.1, 1, v); expect(v.x).toBeCloseTo(0.5); stick(0.52, 0, 0.1, 2, v); expect(v.x).toBeCloseTo(0.25);
    p.axes[2] = 1; p.axes[3] = 0.1; const y0 = o.yaw; images(0.5); expect(o.yaw).toBeLessThan(y0 - 1); expect(e.regard.dy).toBeCloseTo(0);
  });
  it('le stick droit donne la même rotation à 30 et à 144 i/s', () => {
    p.axes[2] = 0.8; const tour = (dt: number) => { const c = oeil(), f = new Entrees(new Profil(null)); f.manettes = () => pads; let u = 50; for (let i = 0; i < Math.round(1 / dt); i++) f.maj(dt, b.sim, c, (u += dt)); return c.yaw; };
    expect(tour(1 / 30) / tour(1 / 144)).toBeCloseTo(1, 1);
  });
  it('débranchée en pleine action : tout est lâché, le menu s’ouvre, puis elle revient', () => {
    const cmd: string[] = [], vu: boolean[] = []; e.surCommande = (c) => cmd.push(c); e.surManette = (x) => vu.push(x); p.axes[1] = -1; p.met('r2', 1); image(); expect(e.intent.held.has('lourd')).toBe(true);
    pads = [null]; image(); expect(e.intent.held.size).toBe(0); expect(e.intent.mz).toBe(0); expect(cmd).toEqual(['menu']); expect(e.appareil).toBe('clavier');
    pads = [p]; image(); expect(vu).toEqual([false, true]);
  });
  it('même manette vue en double (Steam, DS4Windows) : une seule action', () => {
    const q = new Fausse(); q.index = 1; pads = [p, q]; p.met('r1'); q.met('r1'); expect(images(0.1)).toEqual(['leger']);
  });
  it('DualSense brute (Firefox) : boutons, croix et stick droit remis en ordre', () => {
    const f = new Fausse(); f.id = '054c-0ce6-DualSense Wireless Controller'; f.mapping = '' as GamepadMappingType; f.buttons = Array.from({ length: 19 }, () => ({ pressed: false, value: 0 })); f.axes = [0, 0, 0, -1, -1, 0.9];
    const m = new Manette(), vu: string[] = [], c = (x: Bouton, bas: boolean) => { if (bas) vu.push(x); };
    m.lit(f, 0.1, c); expect(vu).toEqual([]); expect(m.d.y).toBeGreaterThan(0.8); for (const i of [0, 1, 2, 3, 13, 15, 18]) f.buttons[i] = { pressed: true, value: 1 }; m.lit(f, 0.1, c);
    expect(vu.sort()).toEqual(['carre', 'croix', 'droite', 'haut', 'pave', 'rond', 'triangle']);
    const h = new Manette(); vu.length = 0; h.lit({ ...f, buttons: f.buttons.map(() => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, -5 / 7] } as unknown as Brute, 0.1, c); expect(vu).toEqual(['haut', 'droite']);
  });
  it('vibre selon le réglage, une secousse faible ne coupe pas une forte', () => {
    p.met('r1'); image(); e.vibre(1, 1, 400); e.vibre(0.2, 0.1, 100); expect(p.vibrationActuator.playEffect).toHaveBeenCalledTimes(1);
    expect(p.vibrationActuator.playEffect.mock.calls[0][1]).toMatchObject({ strongMagnitude: 0.8 }); e.profil.reglages.vibrations = 0; e.vibre(1, 1, 400); expect(p.vibrationActuator.playEffect).toHaveBeenCalledTimes(1);
  });
});

describe('menus', () => {
  it('navigation à la croix et au stick, avec répétition', () => {
    const p = new Fausse(), vu: string[] = []; pads = [p]; e.contexte = 'menu'; e.surNavigation = (n) => vu.push(n);
    p.met('bas'); images(0.2); expect(vu).toEqual(['bas']); images(0.5); expect(vu.length).toBeGreaterThanOrEqual(4); p.met('bas', 0); image(); const n = vu.length; images(0.5); expect(vu.length).toBe(n);
    p.axes[0] = 1; image(); p.axes[0] = 0; image(); p.met('croix'); image(); p.met('croix', 0).met('l1'); image(); expect(vu.slice(n)).toEqual(['droite', 'valider', 'ongletG']); expect(e.intent.mx + e.intent.mz).toBe(0);
  });
  it('le bouton qui ferme le menu n’agit pas dans le jeu ; marcher reprend', () => {
    const p = new Fausse(); pads = [p]; e.contexte = 'menu'; image(); p.met('rond'); p.axes[1] = -1; e.contexte = 'jeu'; expect(images(0.1)).toEqual([]); expect(e.intent.sprint).toBe(false); expect(e.intent.mz).toBeGreaterThan(0.9); p.met('rond', 0); expect(images(0.1)).toEqual([]);
  });
  it('carte : KeyM et la touche marquée M d’un clavier français', () => { const vu: string[] = []; e.surCommande = (c) => vu.push(c); for (const c of ['KeyM', 'Semicolon']) { e.appuie(c, 'clavier', t); e.relache(c, 'clavier', t); } expect(vu).toEqual(['carte', 'carte']); });
  it('les touches de fenêtre passent dans les deux sens, les actions non', () => {
    const vu: string[] = []; e.surCommande = (c) => vu.push(c); e.appuie('KeyI', 'clavier', t); e.relache('KeyI', 'clavier', t); e.contexte = 'menu'; e.appuie('KeyI', 'clavier', t); e.appuie('KeyF', 'clavier', t); expect(vu).toEqual(['personnage', 'personnage']); expect(e.intent.pressed.size).toBe(0);
  });
  it('à la manette, Options ouvre le menu et rien d’autre', () => {
    const p = new Fausse(), vu: string[] = []; pads = [p]; e.surCommande = (c) => vu.push(c); image(); p.met('options'); image(); p.met('options', 0).met('pave'); image(); expect(vu).toEqual(['menu', 'carte']);
  });
});

describe('réglages', () => {
  it('réattribution : échange en cas de conflit, sauvegarde, retour à l’origine', () => {
    const m = magasin(), p = new Profil(m); expect(p.affecte('clavier', 'dash', ['KeyX'])).toBe('potion'); expect(p.clavier.potion).toEqual([['KeyF']]); expect(p.clavier.dash).toEqual([['KeyX'], ['Mouse3']]);
    const q = new Profil(m); expect(q.clavier).toEqual(p.clavier); expect(q.affecte('clavier', 'sprint', ['ControlLeft'])).toBe(null); expect(q.clavier.roulade).toEqual([['ShiftLeft']]);
    expect(q.affecte('clavier', 'sprint', ['ShiftLeft'])).toBe(null);           // roulade et sprint partagent leur touche
    q.touchesOrigine('clavier'); expect(new Profil(m).clavier).toEqual(liaisonsOrigine('clavier'));
  });
  it('l’ancienne touche reste à la commande qui la partage : l’autre se retrouve sans touche', () => { const p = new Profil(null); expect(p.affecte('clavier', 'roulade', ['KeyF'])).toBe('dash'); expect(p.clavier.dash).toEqual([['Mouse3']]); expect(p.clavier.sprint).toEqual([['ShiftLeft']]); });
  it('roulade et sprint séparés : la roulade redevient immédiate partout', () => {
    e.profil.affecte('clavier', 'sprint', ['ControlLeft']); e.appuie('ShiftLeft', 'clavier', t); expect(image()).toEqual(['roulade']);
  });
  it('stockage abîmé ou hors bornes : valeurs saines', () => {
    const m = magasin(); m.setItem('ambrelune.commandes', '{pas du json'); expect(new Profil(m).reglages.souris).toBe(1);
    m.setItem('ambrelune.commandes', JSON.stringify({ reglages: { souris: 1e9, champ: 'x', recentrage: 0, epaule: 7 }, clavier: { dash: 'KeyF', saut: [[]], potion: [['KeyT']], menu: [['KeyT']] } })); const p = new Profil(m);
    expect(p.reglages).toMatchObject({ souris: CURSEURS.souris.max, champ: 58, recentrage: true, epaule: 1 }); expect(p.clavier.dash).toEqual(liaisonsOrigine('clavier').dash); expect(p.clavier.saut).toEqual([['Space']]); expect(p.clavier.potion).toEqual([['KeyT']]); expect(p.clavier.menu).toEqual([['Escape']]);
  });
  it('écoute : répond au relâchement, avec L2, L2 seul, ou rien sur Échap', async () => {
    const p = new Fausse(); pads = [p]; image();
    let r = e.ecoute('manette'); p.met('l2', 1); e.sonde(t); p.met('triangle'); e.sonde(t); expect(e.enEcoute).toBe(true); p.met('triangle', 0); e.sonde(t); expect(await r).toEqual(['l2', 'triangle']); p.met('l2', 0); e.sonde(t);
    r = e.ecoute('manette'); p.met('l2', 1); e.sonde(t); p.met('l2', 0); e.sonde(t); expect(await r).toEqual(['l2']);
    r = e.ecoute('clavier'); e.appuie('Escape'); e.relache('Escape'); expect(await r).toBe(null); r = e.ecoute('clavier'); e.appuie('Mouse4'); e.relache('Mouse4'); expect(await r).toEqual(['Mouse4']); expect(e.intent.pressed.size).toBe(0);
  });
});
