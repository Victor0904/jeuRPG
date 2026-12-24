// Lumières : ombres du soleil (ou de la lune) en cascades stables, et réserve de lumières ponctuelles.
//
// Les cascades passent par WebGLShadowMap de three (matériaux de profondeur, squelettes, instances, alpha), mais avec notre propre objet
// « shadow » : un atlas unique, donc une seule texture par matériau, et on choisit chaque image quelles cascades redessiner.
import * as THREE from 'three';
import type { Quality, ViewCtx } from './types';
import type { Vec3 } from '../sim/types';

const MAX = 4, PREMIERE = 14, RECUL = 260;      // m : portée de la première cascade, marge derrière pour les objets hauts
const v = new THREE.Vector3(), centre = new THREE.Vector3(), ancre = new THREE.Vector3(), haut = new THREE.Vector3(), droite = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const m4 = new THREE.Matrix4(), biais = new THREE.Matrix4();

/** Écarte aussi les objets trop petits pour laisser une ombre lisible dans une cascade lointaine. */
class FrustumFin extends THREE.Frustum {
  mini = 0;
  intersectsSphere(s: THREE.Sphere) { return s.radius >= this.mini && super.intersectsSphere(s); }
}

export class Cascades {
  // ── interface attendue par WebGLShadowMap
  readonly isLight = false; autoUpdate = true; needsUpdate = false; readonly mapSize = new THREE.Vector2(1, 1); readonly camera = new THREE.OrthographicCamera();
  map: THREE.WebGLRenderTarget;
  private etendue = new THREE.Vector2(2, 2);
  getFrameExtents() { return this.etendue; }
  getViewportCount() { return this.actives.length; }
  getViewport(k: number) { return this.cases[this.actives[k]]; }
  getCamera(k: number) { return this.cams[this.actives[k]]; }
  getFrustum(k: number) {
    // appelée juste avant le dessin de la cascade : on limite et on efface seulement sa case de l'atlas
    if (k > 0) { this.renderer.state.scissor(this.zones[this.actives[k]]); this.renderer.clear(); }
    return this.frustums[this.actives[k]];
  }
  updateMatrices() { /* déjà faites dans prepare() */ }

  readonly uniforms = {
    r_ombres: { value: null as THREE.Texture | null }, r_ombreMat: { value: Array.from({ length: MAX }, () => new THREE.Matrix4()) },
    r_ombreInfo: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },   // taille d'un texel (m), biais, coin de la case (x, y)
    r_ombreAtlas: { value: new THREE.Vector4() },                                     // taille d'une case en uv (x, y), 1 / pixels (x, y)
    r_ombreNb: { value: 0 }, r_ombreForce: { value: 1 },
  };
  private cams: THREE.OrthographicCamera[] = []; private frustums: FrustumFin[] = []; private cases: THREE.Vector4[] = []; private zones: THREE.Vector4[] = [];
  private actives: number[] = []; private image = 0; private nb = 0; private portees: number[] = []; private rayons: number[] = []; private milieux: number[] = [];
  private fov = 0; private aspect = 0; private dernier = new THREE.Vector3(1e9, 0, 0); private inverse: boolean; private renderer: THREE.WebGLRenderer; private dist = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    this.inverse = renderer.capabilities.reversedDepthBuffer;
    for (let i = 0; i < MAX; i++) {
      const c = new THREE.OrthographicCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; (c as any)._reversedDepth = this.inverse;
      this.cams.push(c); this.frustums.push(new FrustumFin()); this.cases.push(new THREE.Vector4(i % 2, i >> 1, 1, 1)); this.zones.push(new THREE.Vector4());
    }
    this.map = this.cible(1, 1);
  }
  private cible(w: number, h: number) {
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    d.format = THREE.DepthFormat; d.compareFunction = this.inverse ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    return new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthTexture: d, generateMipmaps: false });
  }
  regler(q: Quality) {
    const nb = Math.min(MAX, q.cascades), lignes = nb > 2 ? 2 : 1;
    this.dist = q.shadowDist; this.nb = nb; this.fov = 0; this.uniforms.r_ombreNb.value = nb;
    if (this.mapSize.x !== q.shadowSize || this.etendue.y !== lignes) {
      this.mapSize.set(q.shadowSize, q.shadowSize); this.etendue.set(2, lignes);
      this.map.depthTexture!.dispose(); this.map.dispose();
      this.map = this.cible(q.shadowSize * 2, q.shadowSize * lignes);
      this.map.scissorTest = true;
      for (let i = 0; i < MAX; i++) this.zones[i].set((i % 2) * q.shadowSize, (i >> 1) * q.shadowSize, q.shadowSize, q.shadowSize);
    }
    this.uniforms.r_ombres.value = this.map.depthTexture;
    this.uniforms.r_ombreAtlas.value.set(0.5, 1 / lignes, 1 / (q.shadowSize * 2), 1 / (q.shadowSize * lignes));
    this.toutRefaire();
  }
  /** après une téléportation ou un changement de lieu : toutes les cascades sont redessinées */
  toutRefaire() { this.dernier.set(1e9, 0, 0); }

  private decouper(cam: THREE.PerspectiveCamera) {
    // l'ouverture est arrondie : un effet de zoom léger ne change pas la taille des texels, donc rien ne tremble
    const fov = Math.ceil((cam.fov + 1) / 8) * 8;
    if (fov === this.fov && cam.aspect === this.aspect) return;
    this.fov = fov; this.aspect = cam.aspect;
    const t = Math.tan(fov * Math.PI / 360), k = t * t * (1 + cam.aspect * cam.aspect);
    for (let i = 0; i < this.nb; i++) {
      this.portees[i] = PREMIERE * (this.dist / PREMIERE) ** (i / Math.max(1, this.nb - 1));
      const n = i ? this.portees[i - 1] * 0.85 : 0, f = this.portees[i], c = Math.min(f, (n + f) / 2 * (1 + k));   // plus petite sphère autour de la tranche
      this.milieux[i] = c; this.rayons[i] = Math.sqrt((f - c) ** 2 + f * f * k) * 1.04;
    }
  }

  /** Place les cascades. dir = vers la source de lumière. Choisit celles à redessiner : les deux proches toujours, les lointaines à tour de rôle. */
  prepare(cam: THREE.PerspectiveCamera, dir: THREE.Vector3) {
    this.decouper(cam);
    this.image++;
    const saut = this.dernier.distanceToSquared(cam.position) > 400;
    this.dernier.copy(cam.position);
    this.actives.length = 0;
    for (let i = 0; i < this.nb; i++) if (saut || i < (this.nb > 2 ? 2 : 1) || (this.nb === 3 || this.nb === 2 ? this.image % 2 === 0 : this.image % 2 === i % 2)) this.actives.push(i);
    droite.crossVectors(Y, dir).normalize(); haut.crossVectors(dir, droite);
    // l'accroche au texel se fait autour d'un point fixe proche : loin de l'origine, la rotation lente du soleil ferait glisser toute la grille
    ancre.set(Math.round(cam.position.x / 64) * 64, Math.round(cam.position.y / 64) * 64, Math.round(cam.position.z / 64) * 64);
    const avant = v.set(0, 0, -1).transformDirection(cam.matrixWorld), taille = this.mapSize.x;
    for (const i of this.actives) {
      const r = this.rayons[i], texel = 2 * r / taille, portee = 2 * r + RECUL, c = this.cams[i];
      centre.copy(cam.position).addScaledVector(avant, this.milieux[i]).sub(ancre);
      const x = Math.round(centre.dot(droite) / texel) * texel, y = Math.round(centre.dot(haut) / texel) * texel, z = centre.dot(dir);
      centre.copy(ancre).addScaledVector(droite, x).addScaledVector(haut, y).addScaledVector(dir, z + r + RECUL);
      c.left = c.bottom = -r; c.right = c.top = r; c.near = 0; c.far = portee; c.updateProjectionMatrix();
      c.matrixWorld.makeBasis(droite, haut, dir).setPosition(centre); c.matrixWorldInverse.copy(c.matrixWorld).invert();
      m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      const f = this.frustums[i]; f.setFromProjectionMatrix(m4, c.coordinateSystem, this.inverse); f.mini = i < 2 ? 0 : texel * 1.6;
      if (this.inverse) biais.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1); else biais.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      this.uniforms.r_ombreMat.value[i].multiplyMatrices(biais, m4);
      this.uniforms.r_ombreInfo.value[i].set(texel, (this.inverse ? 1 : -1) * (0.02 + texel * 0.35) / portee, this.cases[i].x * 0.5, this.cases[i].y * this.uniforms.r_ombreAtlas.value.y);
    }
    this.map.scissor.copy(this.zones[this.actives[0]]);
  }
}

/** Filtre en tente 5×5 (9 lectures) pour les cascades proches, 3×3 (4 lectures) pour les autres : pénombre lisse, sans grain. */
export const GLSL_OMBRES = /* glsl */`
uniform highp sampler2DShadow r_ombres;
uniform mat4 r_ombreMat[${MAX}]; uniform vec4 r_ombreInfo[${MAX}]; uniform vec4 r_ombreAtlas; uniform int r_ombreNb; uniform float r_ombreForce;
float r_pcf3(vec2 uv, float z) {
  vec2 inv = r_ombreAtlas.zw, px = uv / inv, base = floor(px + .5), s = px + .5 - base; base = (base - .5) * inv;
  vec2 w0 = 3. - 2. * s, w1 = 1. + 2. * s, a = ((2. - s) / w0 - 1.) * inv, b = (s / w1 + 1.) * inv;
  return (w0.x * w0.y * textureLod(r_ombres, vec3(base + a, z), 0.) + w1.x * w0.y * textureLod(r_ombres, vec3(base + vec2(b.x, a.y), z), 0.)
    + w0.x * w1.y * textureLod(r_ombres, vec3(base + vec2(a.x, b.y), z), 0.) + w1.x * w1.y * textureLod(r_ombres, vec3(base + b, z), 0.)) / 16.;
}
float r_pcf5(vec2 uv, float z) {
  vec2 inv = r_ombreAtlas.zw, px = uv / inv, base = floor(px + .5), s = px + .5 - base; base = (base - .5) * inv;
  vec2 w0 = 4. - 3. * s, w2 = 1. + 3. * s, a = ((3. - 2. * s) / w0 - 2.) * inv, b = ((3. + s) / 7.) * inv, c = (s / w2 + 2.) * inv;
  return (w0.x * w0.y * textureLod(r_ombres, vec3(base + a, z), 0.) + 7. * w0.y * textureLod(r_ombres, vec3(base + vec2(b.x, a.y), z), 0.) + w2.x * w0.y * textureLod(r_ombres, vec3(base + vec2(c.x, a.y), z), 0.)
    + 7. * w0.x * textureLod(r_ombres, vec3(base + vec2(a.x, b.y), z), 0.) + 49. * textureLod(r_ombres, vec3(base + b, z), 0.) + 7. * w2.x * textureLod(r_ombres, vec3(base + vec2(c.x, b.y), z), 0.)
    + w0.x * w2.y * textureLod(r_ombres, vec3(base + vec2(a.x, c.y), z), 0.) + 7. * w2.y * textureLod(r_ombres, vec3(base + vec2(b.x, c.y), z), 0.) + w2.x * w2.y * textureLod(r_ombres, vec3(base + c, z), 0.)) / 144.;
}
/** p, n en repère monde ; 1 = éclairé */
float r_ombreSoleil(vec3 p, vec3 n, float ndl) {
  float somme = 0., reste = 1.;
  for (int i = 0; i < r_ombreNb; i++) {
    vec4 f = r_ombreInfo[i];
    vec3 c = (r_ombreMat[i] * vec4(p + n * f.x * (1.1 + 2.4 * (1. - ndl)), 1.)).xyz;
    vec2 e = abs(c.xy - .5) * 2.; float bord = max(e.x, e.y);
    if (bord < .985) {
      float t = smoothstep(.86, .985, bord);
      vec2 uv = f.zw + c.xy * r_ombreAtlas.xy; float z = clamp(c.z + f.y, 0., 1.);
      somme += reste * (1. - t) * (i < 2 ? r_pcf5(uv, z) : r_pcf3(uv, z));
      reste *= t;
      if (reste < .01) break;
    }
  }
  return mix(1., somme + reste, r_ombreForce);
}
`;

// ───────────── Lumières ponctuelles
export const MAX_LUMIERES = 16;
type Lumiere = { pos: Vec3; intensity: number; r: number; g: number; b: number; rayon: number; ttl: number; age: number; vacille: number; k: number; choisie: boolean; score: number; remove(): void };

/**
 * Autant de lumières qu'on veut ; seules les plus utiles sont calculées. Une lumière qui entre ou sort de la sélection le fait en fondu.
 * Une lumière sans ttl (torche, fenêtre) est atténuée en plein jour dehors, où elle ne se verrait pas.
 */
export class Lumieres {
  private toutes: Lumiere[] = []; private actives: Lumiere[] = []; private nb = 8; private temps = 0;
  readonly uniforms = {
    r_lumPos: { value: Array.from({ length: MAX_LUMIERES }, () => new THREE.Vector4()) }, r_lumCol: { value: Array.from({ length: MAX_LUMIERES }, () => new THREE.Vector4()) }, r_lumNb: { value: 0 },
  };
  regler(q: Quality) { this.nb = Math.min(MAX_LUMIERES, q.lights); }
  get total() { return this.toutes.length; }
  vider() { this.toutes.length = 0; this.actives.length = 0; this.uniforms.r_lumNb.value = 0; }

  ajoute: ViewCtx['light'] = (o) => {
    const c = new THREE.Color(o.color), liste = this.toutes;
    const l: Lumiere = {
      pos: { x: o.pos.x, y: o.pos.y, z: o.pos.z }, intensity: o.intensity, r: c.r, g: c.g, b: c.b, rayon: o.r, ttl: o.ttl ?? 0, age: 0, vacille: o.flicker ? 1 + Math.random() * 100 : 0,
      k: o.ttl ? 1 : 0, choisie: false, score: 0,
      remove() { const i = liste.indexOf(l); if (i >= 0) { liste[i] = liste[liste.length - 1]; liste.pop(); } },
    };
    liste.push(l);
    return l;
  };

  /** jour : 0..1, part de lumière du jour dehors (0 en donjon) */
  maj(dt: number, cam: THREE.Camera, avant: THREE.Vector3, jour: number) {
    this.temps += dt;
    const t = this.toutes, a = this.actives, p = cam.position;
    a.length = 0;
    for (let i = t.length - 1; i >= 0; i--) {
      const l = t[i]; l.age += dt;
      if (l.ttl && l.age >= l.ttl) { l.remove(); continue; }
      const dx = l.pos.x - p.x, dy = l.pos.y - p.y, dz = l.pos.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // hors champ derrière la caméra et trop loin pour déborder : inutile
      const devant = dx * avant.x + dy * avant.y + dz * avant.z > -l.rayon;
      l.score = devant && l.intensity > 0.001 ? l.intensity * l.rayon * (l.ttl ? 3 : 1 - 0.85 * jour) * (l.choisie ? 1.25 : 1) / (4 + d) : 0;
      l.choisie = false;
      if (l.score > 0.01) this.inserer(l); else l.k = 0;
    }
    const pos = this.uniforms.r_lumPos.value, col = this.uniforms.r_lumCol.value;
    let n = 0;
    for (const l of a) {
      l.choisie = true;
      l.k = Math.min(1, l.k + dt * 4);
      let f = l.intensity * l.k * (l.ttl ? Math.min(1, (l.ttl - l.age) / (l.ttl * 0.6)) : 1 - 0.85 * jour);
      if (l.vacille) { const s = this.temps * 7 + l.vacille; f *= 0.86 + 0.09 * Math.sin(s) + 0.06 * Math.sin(s * 2.7 + 1) + 0.04 * Math.sin(s * 5.3); }
      // la dernière place de la sélection s'éteint doucement avant d'être cédée
      if (a.length === this.nb && this.seuil > 0) f *= Math.min(1, Math.max(0, (l.score / this.seuil - 1) * 4));
      pos[n].set(l.pos.x, l.pos.y, l.pos.z, l.rayon);
      col[n++].set(l.r * f, l.g * f, l.b * f, 9 / (l.rayon * l.rayon) + 0.15);
    }
    this.uniforms.r_lumNb.value = n;
  }
  /** garde les nb meilleures, triées ; seuil = meilleur score refusé */
  private seuil = 0;
  private inserer(l: Lumiere) {
    const a = this.actives;
    if (!a.length) this.seuil = 0;
    let i = a.length;
    while (i > 0 && a[i - 1].score < l.score) i--;
    if (i >= this.nb) { this.seuil = Math.max(this.seuil, l.score); l.k = 0; return; }
    a.push(l); for (let j = a.length - 1; j > i; j--) a[j] = a[j - 1]; a[i] = l;      // sans splice : aucune allocation par image
    if (a.length > this.nb) { const x = a.pop()!; this.seuil = Math.max(this.seuil, x.score); x.k = 0; }
  }
}

/** À placer dans main(), après les autres lumières directes. */
export const GLSL_LUMIERES_PARS = /* glsl */`
uniform vec4 r_lumPos[${MAX_LUMIERES}]; uniform vec4 r_lumCol[${MAX_LUMIERES}]; uniform int r_lumNb;
`;
export const GLSL_LUMIERES = /* glsl */`
for (int i = 0; i < r_lumNb; i++) {
  vec3 r_l = r_lumPos[i].xyz - r_monde; float r_d2 = dot(r_l, r_l), r_r2 = r_lumPos[i].w * r_lumPos[i].w;
  if (r_d2 < r_r2) {
    float r_a = 1. - r_d2 / r_r2;
    directLight.direction = normalize((viewMatrix * vec4(r_l, 0.)).xyz);
    directLight.color = r_lumCol[i].rgb * r_a * r_a / (1. + r_d2 * r_lumCol[i].w);
    directLight.visible = true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
}
`;
