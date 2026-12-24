import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ChronoGpu, niveauPour, NIVEAUX, PLANCHER, QUALITES, Resolution } from '../src/view/quality';
import { directionLune, directionSoleil, phases } from '../src/view/sky';
import { Cascades, Lumieres, MAX_LUMIERES } from '../src/view/lights';
import { Intemperies } from '../src/view/weather';
import { DONJONS, METEO, ZONES } from '../src/view/palette';

describe('cycle du jour', () => {
  it('les poids des phases font toujours 1 et changent sans saut', () => {
    let avant = phases(0).slice();
    for (let h = 0; h <= 24; h += 0.02) {
      const p = phases(h).slice(); expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      expect(Math.max(...p.map((x, i) => Math.abs(x - avant[i])))).toBeLessThan(0.05); avant = p;
    }
    expect(phases(0)[0]).toBe(1); expect(phases(12)[2]).toBe(1); expect(phases(24)[0]).toBeCloseTo(1);
  });
  it('le soleil se lève à l’est, culmine à midi au sud, se couche à l’ouest ; la lune prend le relais', () => {
    const v = new THREE.Vector3();
    expect(directionSoleil(7, v).x).toBeGreaterThan(0.8); expect(directionSoleil(13, v).y).toBeGreaterThan(0.75); expect(directionSoleil(13, v).z).toBeGreaterThan(0.5); expect(directionSoleil(19, v).x).toBeLessThan(-0.8);
    for (let h = 0; h < 24; h += 0.25) {
      const s = directionSoleil(h, new THREE.Vector3()), l = directionLune(h, new THREE.Vector3());
      expect(s.length()).toBeCloseTo(1, 3); expect(l.length()).toBeCloseTo(1, 2); expect(Math.max(s.y, l.y)).toBeGreaterThan(-0.01);
    }
  });
});

describe('palette', () => {
  it('chaque zone, météo et donjon est complet et reste dans ses bornes', () => {
    expect(Object.keys(ZONES)).toHaveLength(7); expect(Object.keys(METEO)).toHaveLength(10); expect(Object.keys(DONJONS)).toHaveLength(13);
    for (const z of Object.values(ZONES)) for (const t of [z.zenith, z.horizon, z.soleil, z.ciel, z.sol, z.brume]) { expect(t).toHaveLength(4); for (const c of t) expect(c).toMatch(/^#[0-9a-f]{6}$/); }
    for (const m of Object.values(METEO)) for (const k of ['couvert', 'soleil', 'voile', 'teinter', 'vent', 'pluie', 'neige', 'mouille', 'blanc'] as const) { expect(m[k]).toBeGreaterThanOrEqual(0); expect(m[k]).toBeLessThanOrEqual(1); }
  });
});

describe('qualité', () => {
  it('un GPU plus rapide ne reçoit jamais un niveau plus bas', () => {
    let rang = NIVEAUX.length;
    for (let ms = 0.05; ms < 30; ms *= 1.15) { const r = NIVEAUX.indexOf(niveauPour(ms, 2560 * 1440)); expect(r).toBeLessThanOrEqual(rang); rang = r; }
    expect(niveauPour(0.05, 1920 * 1080)).toBe('ultra'); expect(niveauPour(60, 2560 * 1440)).toBe('basse');
    for (const n of NIVEAUX) expect(QUALITES[n].level).toBe(n);
  });
  /** GPU simulé dont le coût suit le nombre de pixels */
  const jouer = (r: Resolution, cout: number, s: number) => { let n = 0; for (let t = 0; t < s; t += 1 / 60) if (r.pas(cout * r.echelle ** 2, 16.7, 1 / 60)) n++; return n; };
  it('la résolution descend sous la charge, tient le budget, puis remonte vite', () => {
    const r = new Resolution(12.5, 0.5); jouer(r, 24, 8); expect(r.echelle).toBeLessThan(0.78); expect(24 * r.echelle ** 2).toBeLessThan(13.6);
    jouer(r, 5, 4); expect(r.echelle).toBe(1);
  });
  it('à charge constante elle se fixe : pas de va-et-vient', () => {
    const r = new Resolution(12.5, 0.5); jouer(r, 17, 10); expect(jouer(r, 17, 60)).toBeLessThanOrEqual(1);
  });
  it('des pointes isolées, même énormes et répétées, ne changent rien', () => {
    const r = new Resolution(); jouer(r, 4, 2); let n = 0;
    for (let i = 0; i < 3000; i++) { const p = i % 9 === 0; if (r.pas(p ? 400 : 4, p ? 200 : 16.7, p ? 0.2 : 1 / 60)) n++; } expect(n).toBe(0); expect(r.echelle).toBe(1);
  });
  it('plancher respecté, et la netteté est rendue quand baisser ne sert à rien', () => {
    const r = new Resolution(12.5, PLANCHER.ultra); jouer(r, 60, 20); expect(r.echelle).toBe(0.75);
    const v = new Resolution(12.5, 0.75); let bas = 0; for (let i = 0; i < 3600; i++) { v.pas(20, 20, 1 / 50); if (v.echelle < 1) bas++; } expect(bas / 3600).toBeLessThan(0.1);
  });
  it('sans chronomètre de carte, elle se guide sur la cadence', () => {
    const r = new Resolution(12.5, 0.5), f = (cout: number, s: number) => { let bas = 0; for (let t = 0; t < s; t += 1 / 60) { r.pas(0, Math.max(16.7, cout * r.echelle ** 2), 1 / 60); if (r.echelle < 0.8) bas++; } return bas / (s * 60); };
    f(30, 15); expect(f(30, 60)).toBeGreaterThan(0.75); f(8, 90); expect(r.echelle).toBe(1);
  });
  it('le chronomètre additionne les tranches répétées d’une même image et oublie le chargement', () => {
    const durees: number[] = []; let i = 0;
    const gl = { QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2, getExtension: () => ({ GPU_DISJOINT_EXT: 9 }), getParameter: () => false, createQuery: () => ({}), beginQuery: (_: number, q: any) => { q.ms = durees[i++ % durees.length]; }, endQuery() {}, getQueryParameter: (q: any, p: number) => (p === 2 ? true : q.ms * 1e6) };
    const c = new ChronoGpu({ getContext: () => gl } as any); c.detail = true;
    const image = () => { c.debut('ciel'); c.marque('scène'); c.marque('ombres'); c.marque('scène'); c.fin(); };
    durees.push(500, 500, 500, 500); image(); image(); c.oublier();
    durees.length = 0; durees.push(0.5, 1, 2, 3); i = 0; for (let k = 0; k < 6; k++) image();
    expect(c.ms).toBeCloseTo(6.5); expect(c.pire).toBeCloseTo(6.5); expect(c.tranches).toEqual({ ciel: expect.closeTo(0.5), scène: expect.closeTo(4), ombres: expect.closeTo(2) });
  });
});

describe('réserve de lumières', () => {
  it('garde les plus utiles, respecte le plafond, rend la place', () => {
    const l = new Lumieres(), cam = new THREE.PerspectiveCamera(), av = new THREE.Vector3(0, 0, -1); l.regler(QUALITES.ultra); cam.updateMatrixWorld();
    const ref = Array.from({ length: 60 }, (_, i) => l.ajoute({ pos: { x: 0, y: 0, z: -3 - i * 2 }, color: '#ff9a48', intensity: 10, r: 10 })); expect(l.total).toBe(60);
    for (let i = 0; i < 60; i++) l.maj(1 / 60, cam, av, 0);
    const n = l.uniforms.r_lumNb.value; expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(MAX_LUMIERES);
    const zs = l.uniforms.r_lumPos.value.slice(0, n).map((p) => p.z); expect(Math.max(...zs)).toBe(-3); expect(zs).toEqual([...zs].sort((a, b) => b - a));
    ref.forEach((r) => r.remove()); l.maj(1 / 60, cam, av, 0); expect(l.total).toBe(0); expect(l.uniforms.r_lumNb.value).toBe(0);
  });
  it('une lumière à durée de vie disparaît seule', () => {
    const l = new Lumieres(), cam = new THREE.PerspectiveCamera(), av = new THREE.Vector3(0, 0, -1); l.regler(QUALITES.haute); l.ajoute({ pos: { x: 0, y: 0, z: -3 }, color: '#fff', intensity: 5, r: 8, ttl: 0.3 });
    for (let i = 0; i < 30; i++) l.maj(1 / 60, cam, av, 0); expect(l.total).toBe(0);
  });
});

describe('foudre', () => {
  it('éclaire sans rien tracer dans le ciel, et reste une lueur faible quand les éclairs sont adoucis', () => {
    const ciel = { uniforms: {}, bruit: null, temps: {}, particules: {}, eclair: 0, eclairDir: new THREE.Vector3() }, sc = new THREE.Scene(), m = new Intemperies({ capabilities: { reversedDepthBuffer: true } } as any, sc, ciel as any, { uTime: { value: 0 } } as any, () => {});
    expect(m.groupe.children.every((x) => x.name.startsWith('meteo.'))).toBe(true); const n = m.groupe.children.length, oeil = new THREE.Vector3(0, 2, 0), ici = { x: 5, y: 0, z: 5 };
    m.foudre(ici, oeil); expect(ciel.eclair).toBe(1); expect(m.groupe.children).toHaveLength(n);
    ciel.eclair = 0; m.doux = true; m.foudre(ici, oeil); expect(ciel.eclair).toBeGreaterThan(0.05); expect(ciel.eclair).toBeLessThan(0.2);
  });
});

describe('ombres en cascade', () => {
  const faire = (inverse: boolean) => { const c = new Cascades({ capabilities: { reversedDepthBuffer: inverse } } as any); c.regler(QUALITES.ultra); return c; };
  const frac = (x: number) => x - Math.floor(x), ecart = (a: number, b: number) => { const d = Math.abs(frac(a) - frac(b)); return Math.min(d, 1 - d); };
  const soleil = new THREE.Vector3(0.45, 0.7, 0.55).normalize(), taille = QUALITES.ultra.shadowSize;
  it.each([false, true])('un point fixe garde sa place dans le texel quand la caméra marche et tourne (profondeur inversée : %s)', (inverse) => {
    const c = faire(inverse), cam = new THREE.PerspectiveCamera(58, 16 / 9), p = new THREE.Vector3(3.3, 1.2, -4.1); let ref: number[] | null = null;
    for (let i = 0; i < 200; i++) {
      cam.position.set(Math.sin(i * 0.05) * 8, 2 + Math.sin(i * 0.11), i * 0.07); cam.rotation.set(0.1 * Math.sin(i * 0.03), i * 0.017, 0); cam.updateMatrixWorld(); c.toutRefaire(); c.prepare(cam, soleil);
      const px = [0, 1, 2, 3].flatMap((k) => { const q = p.clone().applyMatrix4(c.uniforms.r_ombreMat.value[k]); return [q.x * taille, q.y * taille]; });
      if (ref) px.forEach((x, k) => expect(ecart(x, ref![k])).toBeLessThan(0.02)); else ref = px;
    }
  });
  it('les deux cascades proches sont refaites à chaque image, les lointaines une fois sur deux', () => {
    const c = faire(true), cam = new THREE.PerspectiveCamera(58, 16 / 9), vues = [0, 0, 0, 0]; cam.updateMatrixWorld(); c.prepare(cam, soleil); expect(c.getViewportCount()).toBe(4);
    for (let i = 0; i < 100; i++) { c.prepare(cam, soleil); for (let k = 0; k < c.getViewportCount(); k++) vues[(c as any).actives[k]]++; expect(c.getViewportCount()).toBe(3); }
    expect(vues).toEqual([100, 100, 50, 50]);
  });
  it('la première cascade couvre ce que voit la caméra tout près', () => {
    const c = faire(true), cam = new THREE.PerspectiveCamera(58, 16 / 9); cam.position.set(100, 5, -300); cam.updateMatrixWorld(); c.prepare(cam, soleil);
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) for (const d of [0.5, 12]) {
      const q = new THREE.Vector3(x * Math.tan(29 * Math.PI / 180) * 16 / 9 * d, y * Math.tan(29 * Math.PI / 180) * d, -d).applyMatrix4(cam.matrixWorld).applyMatrix4(c.uniforms.r_ombreMat.value[0]);
      for (const v of [q.x, q.y, q.z]) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1); }
    }
  });
});
