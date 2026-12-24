// Le petit théâtre des fenêtres : le héros, une monture ou un boss tourne sur un socle, dans une niche de pierre.
// Le rendu est celui de Vitrine (src/view/actors) ; ici on ajoute le décor, la bannière de classe, la rotation à la souris, à la molette et au stick, et les bêtes.
import * as THREE from 'three';
import { CLASSES } from '../../data/classes';
import type { ClassId } from '../../sim/types';
import type { ActorsSystem, HeroLook } from '../../view/actors/index';
import { MonsterBody, Vitrine } from '../../view/actors/index';
import type { ViewCtx } from '../../view/types';
import { chargeIcones, image } from '../hud/calque';
import { h } from '../widgets';

type Corps = NonNullable<Vitrine['corps']>;
export class Theatre {
  canvas = h('canvas.th-toile', { 'aria-label': 'Votre personnage, vu en pied' }); degaine = false;
  private v: Vitrine; private ctx: ViewCtx; private heros: Corps | null = null; private nait: Promise<void> | null = null; private betes = new Map<string, Corps>(); private tour = 0;
  private angle = 0.35; private vit = 0; private libre = 9; private t = 0; private ban: THREE.Mesh; private pret: Promise<unknown>;

  constructor(private sys: ActorsSystem, cls: ClassId) {
    this.v = new Vitrine(sys, this.canvas); this.ctx = { ...sys.ctx, scene: this.v.scene, prepare: (m) => m }; this.v.cam.zoom = 0.86; this.v.cam.setViewOffset(1, 1, 0, 0.07, 1, 1);
    this.ban = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.9, 24, 24), new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#5a5048', envMapIntensity: 0.3, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }));
    this.pret = Promise.all([this.decor(), this.banniere(cls)]);
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); c.classList.add('tenu'); });
    c.addEventListener('pointermove', (e) => { if (!c.hasPointerCapture(e.pointerId)) return; this.tourne(e.movementX * 0.011); this.vit = e.movementX * 0.35; });
    c.addEventListener('lostpointercapture', () => c.classList.remove('tenu'));
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoome(-Math.sign(e.deltaY) * 0.25); }, { passive: false });
    c.addEventListener('dblclick', () => { this.angle = 0.35; this.v.zoom = 0; });
  }
  tourne(rad: number) { this.angle += rad; this.libre = 0; }
  zoome(k: number) { this.v.zoom = Math.max(0, Math.min(1, this.v.zoom + k)); }
  get proche() { return this.v.zoom > 0.5; }

  /** le héros, avec cette apparence ; l'ancienne reste visible jusqu'à ce que la nouvelle soit prête */
  async montreHeros(look: HeroLook) {
    const n = ++this.tour;
    if (!this.heros) { if (!this.nait) { this.v.corps = null; this.nait = this.v.montre(look).then(() => { this.heros = this.v.corps; }).finally(() => { this.nait = null; }); } await this.nait; if (n !== this.tour) return; }   // un seul corps, même si deux fenêtres le demandent ensemble
    this.expose(this.heros!); if (this.heros!.look !== look) await this.heros!.setLook(look, this.sys.bibs);
  }
  /** monture ou boss, ramené à la taille du socle ; envergure : place en largeur, en mètres ; faux si son modèle n'existe pas */
  async montreBete(model: string, tint?: string, envergure = 3): Promise<boolean> {
    const cle = `${model}|${tint ?? ''}`, n = ++this.tour; let b = this.betes.get(cle);
    if (!b) {
      const m = await this.sys.modeles.charge(model, tint); if (!m) return false;
      const corps = new MonsterBody(this.ctx, m), g = new THREE.Group(), boite = new THREE.Box3(); for (const { geos: [x] } of m.morceaux) { x.computeBoundingBox(); boite.union(x.boundingBox!); }
      const t = boite.getSize(new THREE.Vector3()); corps.root.scale.setScalar(Math.min(1.92 / m.fiche.height, envergure / Math.max(t.x, t.z))); g.add(corps.root);
      // Vitrine ne connaît que HeroBody : on lui présente la bête avec les seuls membres qu'elle utilise
      b = { root: g, c: corps.c, anim: (dt: number) => corps.anim(dt), setLook: async () => {}, dispose: () => corps.dispose() } as unknown as Corps; this.betes.set(cle, b); await this.prepare(corps);
    }
    if (n === this.tour) this.expose(b);
    return true;
  }
  /** envoie les textures une par image, puis compile en tâche de fond : le jeu ne saute pas quand la bête paraît */
  private async prepare(b: MonsterBody) {
    const r = this.ctx.renderer, vues = new Set<THREE.Texture>(); for (const m of b.meshes) for (const x of Object.values(m.material)) if (x instanceof THREE.Texture) vues.add(x);
    for (const t of vues) { r.initTexture(t); await new Promise((ok) => requestAnimationFrame(ok)); }
    const avant = r.getRenderTarget(), cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });   // même sortie que Vitrine : mêmes programmes
    r.setRenderTarget(cible); const fini = r.compileAsync(b.root, this.v.cam, this.v.scene); r.setRenderTarget(avant); await fini; cible.dispose();
  }
  private expose(b: Corps) { this.ban.visible = b === this.heros; if (this.v.corps === b) return; this.v.corps?.root.removeFromParent(); this.v.corps = b; this.v.scene.add(b.root); this.angle = 0.35; this.v.zoom = 0; }
  joue(tag: Parameters<Vitrine['joue']>[0], dur?: number) { if (this.v.corps === this.heros) this.v.joue(tag, dur); }
  eclat(couleur: string) { if (this.v.corps === this.heros) this.heros?.flash(couleur, 0.5); }

  /** une fois par image, avant ou après le rendu du jeu ; ne coûte rien quand la toile n'est pas affichée */
  image(dt: number) {
    if (!this.canvas.isConnected) return;
    const x = navigator.getGamepads?.().find((g) => g?.connected)?.axes[2] ?? 0; if (Math.abs(x) > 0.25) this.tourne(x * dt * 3.2);
    this.t += dt; this.libre += dt; if (!this.canvas.classList.contains('tenu')) { this.angle += this.vit * dt; this.vit *= Math.exp(-dt * 5); }
    this.v.yaw = this.angle + Math.sin(this.t * 0.5) * 0.4 * Math.min(1, Math.max(0, this.libre - 1.5) / 2.5);
    if (this.heros && this.v.corps === this.heros) { this.heros.degaine = this.degaine; this.heros.c.combat = this.degaine; }
    this.v.rend(dt);
  }
  /** compile les matières et envoie les textures pendant le chargement, pour que la première ouverture soit immédiate */
  async chauffe(look: HeroLook) {
    await Promise.all([this.pret, this.montreHeros(look)]);
    Object.assign(this.canvas.style, { position: 'fixed', left: '-2000px', width: '360px', height: '600px' }); document.body.append(this.canvas);
    this.v.rend(0.016); // la relecture d'un pixel attend que la carte graphique ait vraiment fini de compiler
    const r = this.ctx.renderer, un = new THREE.WebGLRenderTarget(1, 1); await r.readRenderTargetPixelsAsync(un, 0, 0, 1, 1, new Uint8Array(4)); un.dispose(); this.canvas.remove(); this.canvas.removeAttribute('style');
  }
  dispose() { for (const b of this.betes.values()) b.dispose(); this.v.corps = this.heros; this.v.dispose(); }

  // ───────────── Décor : socle à deux marches cerclé de laiton, niche appareillée, deux lampes chaudes
  private async decor() {
    const tex = async (f: string, srgb: boolean, x: number, y: number) => { const t = (await this.ctx.assets.texture(`donjon/surfaces/${f}.webp`, { srgb, repeat: true })).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.needsUpdate = true; return t; };
    const pierre = async (f: string, x: number, y: number, couleur: string) => new THREE.MeshStandardMaterial({ map: await tex(f + '.c', true, x, y), normalMap: await tex(f + '.n', false, x, y), color: couleur, roughness: 0.88, envMapIntensity: 0.55 });
    const [mur, dessus, cote, sol] = await Promise.all([pierre('appareil', 5, 3.2, '#3a322a'), pierre('dalles', 1, 1, '#7d705d'), pierre('taille', 6, 0.35, '#6e6250'), pierre('dalles', 3, 3, '#2c2620')]);
    const laiton = new THREE.MeshStandardMaterial({ color: '#c08a38', metalness: 1, roughness: 0.34 }), g = new THREE.Group();
    const disque = (r: number, hh: number, y: number) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, hh, 72, 1), [cote, dessus, dessus]); c.position.y = y - hh / 2; const a = new THREE.Mesh(new THREE.TorusGeometry(r * 1.005, 0.014, 10, 96).rotateX(Math.PI / 2), laiton); a.position.y = y - 0.035; g.add(c, a); };
    disque(0.72, 0.14, 0); disque(0.98, 0.2, -0.14);
    const terre = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), sol); terre.position.y = -0.34; g.add(terre);
    // la niche : un peu plus d'un demi-cylindre, plus sombre en haut et sur les bords
    const n = new THREE.CylinderGeometry(2.3, 2.3, 6, 64, 12, true, Math.PI * 0.36, Math.PI * 1.28), p = n.getAttribute('position'), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 2.6, bord = Math.abs(p.getX(i)) / 2.3, k = (0.95 - 0.8 * THREE.MathUtils.smoothstep(y, 0.9, 3.4)) * (1 - 0.55 * bord ** 3) * THREE.MathUtils.smoothstep(y, -0.9, 0.5); col.fill(Math.max(0.03, k), i * 3, i * 3 + 3); }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3)); mur.vertexColors = true; mur.side = THREE.BackSide; const niche = new THREE.Mesh(n, mur); niche.position.set(0, 2.6, 0.15); g.add(niche);
    const ombre = document.createElement('canvas'); ombre.width = ombre.height = 128; const c = ombre.getContext('2d')!, d = c.createRadialGradient(64, 64, 4, 64, 64, 62); d.addColorStop(0, 'rgba(0,0,0,.82)'); d.addColorStop(0.45, 'rgba(0,0,0,.45)'); d.addColorStop(1, 'transparent'); c.fillStyle = d; c.fillRect(0, 0, 128, 128);
    const pied = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ombre), transparent: true, depthWrite: false })); pied.position.set(-0.08, 0.004, -0.06); g.add(pied);
    for (const s of [-1, 1]) { const l = new THREE.PointLight('#ff8a3a', 9, 3.4, 1.9); l.position.set(s * 1.35, 1.3, -1.15); g.add(l); }
    this.ban.position.set(0, 1.85, -1.75); g.add(this.ban);
    this.v.scene.add(g);
  }
  /** la bannière de la classe, tendue au fond de la niche */
  private async banniere(cls: ClassId) {
    await chargeIcones(); const c = document.createElement('canvas'), g = c.getContext('2d')!, L = (c.width = 512), H = (c.height = 1190), ton = new THREE.Color(CLASSES[cls].color).lerp(new THREE.Color('#0c0705'), 0.8), css = '#' + ton.getHexString();
    g.beginPath(); g.moveTo(24, 0); g.lineTo(L - 24, 0); g.lineTo(L - 24, H - 150); g.lineTo(L / 2, H - 14); g.lineTo(24, H - 150); g.closePath(); g.save(); g.clip(); g.fillStyle = css; g.fillRect(0, 0, L, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,235,200,.03)'; g.fillRect(0, (i * 97) % H, L, 3); g.fillRect((i * 53) % L, 0, 2, H); }
    g.restore(); g.lineJoin = 'round';
    for (const [w, k] of [[26, '#4d3312'], [16, '#b7842f'], [4, '#efcf86']] as const) { g.lineWidth = w; g.strokeStyle = k; g.stroke(); }
    const im = image('classe/' + cls, 16); if (im) { const t = 330, x = (L - t) / 2, y = 300; g.save(); g.beginPath(); g.arc(L / 2, y + t / 2, t / 2, 0, 7); g.clip(); g.globalAlpha = 0.92; g.drawImage(im, x, y, t, t); g.restore(); g.beginPath(); g.arc(L / 2, y + t / 2, t / 2, 0, 7); for (const [w, k] of [[20, '#4d3312'], [11, '#b7842f'], [3, '#efcf86']] as const) { g.lineWidth = w; g.strokeStyle = k; g.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = this.ban.material as THREE.MeshStandardMaterial; m.map = t; m.needsUpdate = true;
    const p = this.ban.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 9 + y * 0.6) * 0.035 * (1.2 - (y + 1.45) / 2.9) - x * x * 0.22); } this.ban.geometry.computeVertexNormals();
  }
}
