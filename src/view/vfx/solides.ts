// Pièces solides éclairées par la scène : éclats de roche, cristaux, flèches, lames, ronces, marteaux… Une InstancedMesh par forme, dessinée si elle sert.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ViewCtx } from '../types';
import { MATIERE } from '../palette';
import type { Ancre } from './moteur';

export type FormeSolide = 'roche' | 'pic' | 'cristal' | 'fleche' | 'lame' | 'ronce' | 'marteau' | 'enclume' | 'fiole' | 'aiguille' | 'boule';
const CAP: Record<FormeSolide, number> = { roche: 96, pic: 72, cristal: 128, fleche: 64, lame: 48, ronce: 72, marteau: 6, enclume: 4, fiole: 8, aiguille: 6, boule: 8 };
const OMBRE = new Set<FormeSolide>(['roche', 'pic', 'cristal', 'ronce', 'enclume', 'marteau', 'aiguille', 'boule']);

const c = new THREE.Color(), teint = (g: THREE.BufferGeometry, hex: string, f = 1) => {
  const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position') n.deleteAttribute(k); n.computeVertexNormals(); c.set(hex).multiplyScalar(f);
  const a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n;
};
const lisse = (g: THREE.BufferGeometry) => { const m = mergeVertices(g.deleteAttribute('normal')); m.computeVertexNormals(); return m; };
const mel = (...g: THREE.BufferGeometry[]) => mergeGeometries(g)!, BLANC = '#ffffff';
const boite = (x: number, y: number, z: number, px = 0, py = 0, pz = 0) => new THREE.BoxGeometry(x, y, z).translate(px, py, pz);
const GEOS: Record<FormeSolide, () => THREE.BufferGeometry> = {
  roche() { const g = mergeVertices(new THREE.IcosahedronGeometry(0.5, 1).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.42 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1); p.setXYZ(i, p.getX(i) * k * 1.12, p.getY(i) * k * 0.86, p.getZ(i) * k); } return teint(g, BLANC); },
  // boule de neige tassée : ronde, à peine bosselée
  boule() { const g = new THREE.IcosahedronGeometry(0.5, 5), p = g.attributes.position, a = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const k = 1 + 0.05 * Math.sin(a.x * 13) * Math.sin(a.y * 11 + 1) + 0.035 * Math.sin(a.z * 23 + a.x * 9); a.multiplyScalar(k); p.setXYZ(i, a.x, a.y, a.z); } const t = teint(mergeVertices(g.deleteAttribute('normal').deleteAttribute('uv')), BLANC); return lisse(t); },
  // dent de roche : un éclat du sol, large au pied, cassé en biseau
  pic() {
    const g = mergeVertices(new THREE.CylinderGeometry(0.1, 0.3, 1.05, 6, 3).deleteAttribute('normal').deleteAttribute('uv').translate(0, 0.42, 0)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), h = Math.abs(Math.sin(i * 78.233) * 43758.5453 % 1), k = 0.72 + 0.6 * h, haut = y > 0.9 ? 0.3 * (p.getX(i) * 3 - 0.4) : 0; p.setXYZ(i, p.getX(i) * k + y * y * 0.12, y + haut + (h - 0.5) * 0.12, p.getZ(i) * k * 0.8); }
    const t = teint(g, BLANC), q = t.attributes.position, c0 = t.attributes.color; for (let i = 0; i < q.count; i++) { const y = q.getY(i), f = 0.55 + 0.6 * Math.min(1, Math.max(0, y)); c0.setXYZ(i, f, f * (0.94 + 0.05 * y), f * (0.86 + 0.12 * y)); } return t;
  },
  cristal: () => teint(new THREE.LatheGeometry([[0.001, -0.12], [0.1, -0.1], [0.155, 0.26], [0.12, 0.72], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6), BLANC),
  // flèche et lame pointent vers +Z
  fleche: () => mel(teint(new THREE.CylinderGeometry(0.013, 0.013, 0.86, 5).rotateX(Math.PI / 2), MATIERE.cuir, 1.5), teint(new THREE.ConeGeometry(0.036, 0.15, 4).rotateX(Math.PI / 2).translate(0, 0, 0.49), MATIERE.pierre, 1.6), ...[0, 1, 2].map((i) => teint(boite(0.004, 0.075, 0.17, 0, 0.045, -0.36).rotateZ(i * 2.094), MATIERE.os))),
  lame: () => mel(teint(new THREE.OctahedronGeometry(0.5).scale(0.13, 0.034, 0.62).translate(0, 0, 0.2), MATIERE.os, 0.9), teint(boite(0.15, 0.035, 0.035, 0, 0, -0.05), MATIERE.laiton), teint(new THREE.CylinderGeometry(0.018, 0.022, 0.15, 6).rotateX(Math.PI / 2).translate(0, 0, -0.14), MATIERE.cuir)),
  ronce() {
    const pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector3(0.42 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 13), -0.1 + 1.12 * Math.sin(t * 1.75), 0.1 * Math.sin(t * 7)); }), co = new THREE.CatmullRomCurve3(pts), tige = new THREE.TubeGeometry(co, 18, 0.052, 5), p = tige.attributes.position, o = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 6) / 18; co.getPointAt(t, o); v.fromBufferAttribute(p, i).sub(o).multiplyScalar(1.15 - t * 0.98).add(o); p.setXYZ(i, v.x, v.y, v.z); }
    const ep = [...Array(11)].map((_, i) => { const t = 0.1 + i * 0.08, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(i * 2.4), 0.35, Math.sin(i * 2.4)).normalize()); co.getPointAt(t, o); return teint(new THREE.ConeGeometry(0.028 * (1.2 - t * 0.6), 0.17 * (1.2 - t * 0.6), 4).translate(0, 0.09, 0).applyQuaternion(q).translate(o.x, o.y, o.z), MATIERE.parchemin); });
    return mel(teint(tige, BLANC), ...ep);
  },
  marteau: () => mel(teint(new THREE.CylinderGeometry(0.045, 0.05, 1.3, 7).translate(0, -0.35, 0), MATIERE.cuir), teint(boite(0.36, 0.36, 0.78, 0, 0.42, 0), MATIERE.pierre), teint(boite(0.42, 0.42, 0.13, 0, 0.42, 0.33), MATIERE.laiton), teint(boite(0.42, 0.42, 0.13, 0, 0.42, -0.33), MATIERE.laiton)),
  enclume: () => mel(teint(boite(0.62, 0.24, 1.05, 0, 0.72, 0), MATIERE.pierre, 0.75), teint(new THREE.ConeGeometry(0.2, 0.56, 6).rotateX(Math.PI / 2).translate(0, 0.76, 0.78), MATIERE.pierre, 0.75), teint(boite(0.34, 0.36, 0.5, 0, 0.42, 0), MATIERE.ardoise, 1.6), teint(boite(0.66, 0.2, 0.86, 0, 0.14, 0), MATIERE.pierre, 0.6)),
  // aiguille d'horloge ouvragée, pivot à l'origine, pointe à +Z
  aiguille() {
    const s = new THREE.Shape(([[0.022, 0], [0.016, 0.42], [0.075, 0.55], [0.018, 0.66], [0.03, 0.74], [0, 1], [-0.03, 0.74], [-0.018, 0.66], [-0.075, 0.55], [-0.016, 0.42], [-0.022, 0], [-0.014, -0.14], [0.014, -0.14]] as [number, number][]).map(([x, y]) => new THREE.Vector2(x, y))), lune = new THREE.Path(); lune.moveTo(0.034, 0.55).lineTo(0, 0.62).lineTo(-0.034, 0.55).lineTo(0, 0.48); s.holes.push(lune);
    const b = { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 1 }; return mel(teint(new THREE.ExtrudeGeometry(s, b).rotateX(Math.PI / 2), MATIERE.laiton, 1.2), teint(new THREE.TorusGeometry(0.055, 0.018, 6, 18).rotateX(Math.PI / 2), MATIERE.laiton, 1.2), teint(new THREE.CylinderGeometry(0.03, 0.04, 0.05, 10), MATIERE.pierre, 0.8), teint(new THREE.TorusGeometry(0.035, 0.012, 5, 14).rotateX(Math.PI / 2).translate(0, 0, -0.17), MATIERE.laiton, 1.2));
  },
  fiole: () => mel(teint(new THREE.LatheGeometry([[0.001, -0.14], [0.1, -0.12], [0.13, 0], [0.08, 0.1], [0.035, 0.14], [0.035, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 8), BLANC), teint(new THREE.CylinderGeometry(0.034, 0.03, 0.06, 6).translate(0, 0.24, 0), MATIERE.cuir)),
};

/** mode 0 : placée par l'appelant (tourne sur elle-même si wy) ; 1 : tombe et rebondit ; 2 : sort du sol, tient, puis rentre ; 3 : file droit et se fiche dans le sol */
export class Piece {
  f: FormeSolide = 'roche'; mode = 0; x = 0; y = 0; z = 0; q = new THREE.Quaternion(); s = 1; sy = 1; vx = 0; vy = 0; vz = 0; wx = 0; wy = 0; wz = 0; t0 = 0; fin = 0; col = new THREE.Color(); lueur = new THREE.Color(); reflet = 0; ancre: Ancre | null = null; /** propriétaire, s'il doit pouvoir la retirer */ tenu: unknown = null; ox = 0; oy = 0; oz = 0; sortie = 0.3; pousse = 0.12;
}
const m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), dq = new THREE.Quaternion(), av = new THREE.Vector3(), Zp = new THREE.Vector3(0, 0, 1);

export class Solides {
  readonly groupe = new THREE.Group(); vivants: Piece[] = []; private reserve: Piece[] = []; private lots = {} as Record<FormeSolide, { m: THREE.InstancedMesh; l: THREE.InstancedBufferAttribute; n: number }>;
  constructor(private ctx: ViewCtx, private horloge: { value: number }, private sol: (x: number, z: number) => number) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec4 aLueur; varying vec4 vLueur; varying vec3 vPierre;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLueur = aLueur; vPierre = position;');
      // la lueur suit les arêtes : un cristal s'allume par ses bords, une pierre chaude par ses creux
      sh.fragmentShader = 'varying vec4 vLueur; varying vec3 vPierre;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat v_f = 1. - abs(dot(normalize(vViewPosition), normal)); vec3 v_p = vPierre * 5.5; float v_v = abs(sin(v_p.x + 1.7 * sin(v_p.y * 1.3 + v_p.z)) + sin(v_p.z * 1.2 + 1.4 * sin(v_p.x * .9 + 2.))) * .5; totalEmissiveRadiance += vLueur.rgb * mix(.12 + 1.6 * smoothstep(.3, .02, v_v), .25 + 1.5 * v_f * v_f, vLueur.a);');
    };
    mat.customProgramCacheKey = () => 'vfx.solide'; ctx.prepare(mat); this.groupe.name = 'vfx.solides'; this.groupe.matrixAutoUpdate = false;
    for (const f of Object.keys(GEOS) as FormeSolide[]) {
      const g = GEOS[f](), n = CAP[f], l = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); l.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLueur', l);
      const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.castShadow = OMBRE.has(f); m.receiveShadow = true; m.visible = false; m.matrixAutoUpdate = false; m.name = 'vfx.' + f; this.groupe.add(m); this.lots[f] = { m, l, n: 0 };
    }
    for (let i = 0; i < 320; i++) this.reserve.push(new Piece());
  }
  prend(f: FormeSolide, x: number, y: number, z: number, s: number, vie: number, col: number, lueur = 0, force = 0): Piece {
    const p = this.reserve.pop() ?? this.vivants.shift()!, T = this.horloge.value; p.f = f; p.mode = 0; p.x = x; p.y = y; p.z = z; p.s = s; p.sy = 1; p.q.identity(); p.t0 = T; p.fin = T + vie; p.col.setHex(col); p.lueur.setHex(lueur).multiplyScalar(force * (1 - 0.5 * this.ctx.shared.uNight.value)); p.reflet = 0; p.ancre = null; p.tenu = null; p.sortie = 0.3; p.pousse = 0.12; p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0; this.vivants.push(p); return p;
  }
  /** éclat projeté : retombe, rebondit, s'enfonce */
  jette(f: FormeSolide, x: number, y: number, z: number, s: number, vx: number, vy: number, vz: number, vie: number, col: number, lueur = 0, force = 0) {
    const p = this.prend(f, x, y, z, s, vie, col, lueur, force); p.mode = 1; p.vx = vx; p.vy = vy; p.vz = vz; p.wx = (Math.random() - 0.5) * 16; p.wy = (Math.random() - 0.5) * 16; p.wz = (Math.random() - 0.5) * 16; p.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, 0.6).normalize(); return p;
  }
  /** tombe d'en haut et arrive en (x, y, z) au bout de `d` secondes ; penche = décalage au départ */
  chute(f: FormeSolide, x: number, y: number, z: number, s: number, h: number, d: number, reste: number, col: number, lueur = 0, force = 0, penche = 0) {
    const a = Math.random() * 6.283, dx = Math.sin(a) * penche, dz = Math.cos(a) * penche, p = this.prend(f, x + dx, y + h, z + dz, s, d + reste, col, lueur, force); p.mode = 3; p.vx = -dx / d; p.vy = -h / d; p.vz = -dz / d; p.wx = 0; p.sortie = Math.max(0.01, Math.min(0.4, reste)); this.oriente(p, p.vx, p.vy, p.vz); return p;
  }
  oriente(p: Piece, dx: number, dy: number, dz: number) { p.q.setFromUnitVectors(Zp, av.set(dx, dy, dz).normalize()); }
  maj(dt: number) {
    const L = this.vivants, T = this.horloge.value; let k = 0; for (const f in this.lots) this.lots[f as FormeSolide].n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (p.fin <= T) { p.ancre = null; this.reserve.push(p); continue; } L[k++] = p; let s = p.s, y = p.y, sy = p.sy; if (T < p.t0) continue; const reste = Math.min(1, (p.fin - T) / p.sortie);
      if (p.mode === 0) { if (p.wy) p.q.premultiply(dq.setFromAxisAngle(av.set(0, 1, 0), p.wy * dt)); s *= reste; }
      else if (p.mode === 1) {
        p.vy -= 17 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = this.sol(p.x, p.z) + p.s * 0.28; if (p.y < g && p.vy < 0) { p.y = g; p.vy *= -0.34; p.vx *= 0.55; p.vz *= 0.55; p.wx *= 0.5; p.wy *= 0.5; p.wz *= 0.5; if (p.vy < 0.7) { p.vy = p.vx = p.vz = 0; p.wx = p.wy = p.wz = 0; } }
        const w = Math.hypot(p.wx, p.wy, p.wz); if (w > 0.1) p.q.premultiply(dq.setFromAxisAngle(av.set(p.wx / w, p.wy / w, p.wz / w), w * dt)); y = p.y; s *= reste;
      } else if (p.mode === 2) { const a = Math.min(1, (T - p.t0) / p.pousse), e = 1 - (1 - a) ** 3; sy *= (e + 0.16 * Math.sin(Math.PI * a)) * reste; s *= (0.55 + 0.45 * e) * (0.5 + 0.5 * reste); }
      else if (p.mode === 3) { const g = this.sol(p.x, p.z); if (p.y > g) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < g) p.y = g; if (p.wx) p.q.premultiply(dq.setFromAxisAngle(av.set(0.6, 0.5, 0.62), p.wx * dt)); } y = p.y; s *= reste; }
      if (p.ancre) { p.x = p.ancre.x + p.ox; y = p.ancre.y + p.oy; p.z = p.ancre.z + p.oz; }
      const l = this.lots[p.f]; if (l.n >= CAP[p.f] || s < 0.002) continue; m4.compose(pv.set(p.x, y, p.z), p.q, sv.set(s, s * sy, s)).toArray(l.m.instanceMatrix.array, l.n * 16); p.col.toArray(l.m.instanceColor!.array, l.n * 3); const o = l.n * 4, a = l.l.array; a[o] = p.lueur.r; a[o + 1] = p.lueur.g; a[o + 2] = p.lueur.b; a[o + 3] = p.reflet; l.n++;
    }
    L.length = k;
    for (const f in this.lots) { const l = this.lots[f as FormeSolide]; l.m.count = l.n; l.m.visible = l.n > 0; if (!l.n) continue; for (const [b, t] of [[l.m.instanceMatrix, 16], [l.m.instanceColor!, 3], [l.l, 4]] as [THREE.InstancedBufferAttribute, number][]) { b.clearUpdateRanges(); b.addUpdateRange(0, l.n * t); b.needsUpdate = true; } }
  }
  ombres(oui: boolean) { for (const f in this.lots) this.lots[f as FormeSolide].m.castShadow = oui && OMBRE.has(f as FormeSolide); }
  vide() { for (const p of this.vivants) p.fin = -1; }
}
