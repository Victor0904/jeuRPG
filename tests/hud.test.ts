import { describe, expect, it } from 'vitest';
import type { Shape } from '../src/sim/types';
import { BOSSES } from '../src/data/bosses';
import { seuils } from '../src/ui/hud/cible';
import { bord } from '../src/ui/hud/combat';
import { conseil } from '../src/ui/hud/fins';
import { cap, ecart } from '../src/ui/hud/reperes';
import { duree, nombre, signe, voisin, type Rect } from '../src/ui/widgets';

describe('boussole', () => {
  it('donne le cap : nord 0, est +90°, sud 180°, ouest −90°', () => {
    expect(cap(0, -5)).toBeCloseTo(0); expect(cap(5, 0)).toBeCloseTo(Math.PI / 2); expect(Math.abs(cap(0, 5))).toBeCloseTo(Math.PI); expect(cap(-5, 0)).toBeCloseTo(-Math.PI / 2);
  });
  it('prend toujours le plus court écart', () => {
    for (const a of [-20, -7, -3.2, 0, 3.2, 7, 20]) { const e = ecart(a); expect(Math.abs(e)).toBeLessThanOrEqual(Math.PI + 1e-9); expect(Math.sin(e)).toBeCloseTo(Math.sin(a)); expect(Math.cos(e)).toBeCloseTo(Math.cos(a)); }
  });
});

describe('dangers : distance au bord d’une zone', () => {
  const vu = (s: Shape, x: number, z: number, yaw = 0) => bord(s, x, z, yaw) <= 0;
  it('cercle et anneau', () => {
    expect(bord({ k: 'cercle', r: 3 }, 5, 0, 0)).toBeCloseTo(2); expect(vu({ k: 'cercle', r: 3 }, 2, 0)).toBe(true);
    const a: Shape = { k: 'anneau', r: 4, r2: 8 }; expect(vu(a, 1, 0)).toBe(false); expect(vu(a, 6, 0)).toBe(true); expect(vu(a, 9, 0)).toBe(false);
  });
  it('ligne et cône suivent le yaw (0 regarde +Z)', () => {
    const l: Shape = { k: 'ligne', len: 10, w: 2 }; expect(vu(l, 0, 6)).toBe(true); expect(vu(l, 0, -1)).toBe(false); expect(vu(l, 1.5, 6)).toBe(false); expect(vu(l, 6, 0, Math.PI / 2)).toBe(true);
    const c: Shape = { k: 'cone', r: 6, angle: 90 }; expect(vu(c, 1, 4)).toBe(true); expect(vu(c, 4, 1)).toBe(false); expect(vu(c, 0, -3)).toBe(false); expect(vu(c, 0, 7)).toBe(false); expect(vu(c, 4, 1, Math.PI / 2)).toBe(true);
  });
});

describe('boss', () => {
  it('chaque boss a ses seuils de phase, décroissants, entre 0 et 1', () => {
    expect(Object.keys(BOSSES).length).toBeGreaterThan(0);
    for (const id of Object.keys(BOSSES)) { const s = seuils(id); expect(s.length, id).toBeGreaterThan(0); s.forEach((v, i) => { expect(v, id).toBeGreaterThan(0); expect(v, id).toBeLessThan(i ? s[i - 1] : 1); }); }
    expect(seuils('inconnu')).toEqual([]);
  });
  it('le conseil de mort parle du coup reçu, sans jamais trahir une mécanique héroïque', () => {
    for (const [id, b] of Object.entries(BOSSES)) {
      const m = b.mecaniques.filter((x) => !x.heroique); if (!m.length) continue;
      expect(conseil(id, m[0].nom, 5)).toContain(m[0].nom);
      for (let n = 0; n < 9; n++) for (const x of b.mecaniques) if (x.heroique) expect(conseil(id, '', n)).not.toContain(x.desc);
    }
    expect(conseil(undefined, '', 3).length).toBeGreaterThan(20);
  });
});

describe('widgets', () => {
  // 0 1 2 / 3 4 5 et un bouton isolé en bas à droite
  const r: Rect[] = [...Array.from({ length: 6 }, (_, i) => ({ left: (i % 3) * 50, right: (i % 3) * 50 + 40, top: Math.floor(i / 3) * 50, bottom: Math.floor(i / 3) * 50 + 40 })), { left: 200, right: 280, top: 160, bottom: 190 }];
  it('la navigation va au voisin attendu et s’arrête aux bords', () => {
    expect(voisin(r, 0, 'droite')).toBe(1); expect(voisin(r, 1, 'bas')).toBe(4); expect(voisin(r, 4, 'haut')).toBe(1); expect(voisin(r, 3, 'gauche')).toBe(-1); expect(voisin(r, 0, 'haut')).toBe(-1);
    expect(voisin(r, 5, 'bas')).toBe(6); expect(voisin(r, 6, 'haut')).toBe(5);
  });
  it('nombres et durées à la française', () => {
    expect(nombre(12620).replace(/\s/g, ' ')).toBe('12 620'); expect(signe(-3)).toBe('−3'); expect(signe(4)).toBe('+4');
    expect(duree(12.2)).toBe('13 s'); expect(duree(161)).toBe('2 min 41'); expect(duree(3660)).toBe('1 h 01');
  });
});
