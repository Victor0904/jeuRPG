// Le héros en direct, avant que le monde n'existe : une petite scène autonome autour de HeroBody, fond transparent, dalles usées sous les pieds.
// Chargé à la demande par l'écran de création. Si quoi que ce soit échoue, creeVitrine() est rejetée et l'écran montre l'emblème de la classe.
import * as THREE from 'three';
import { creerAssets } from '../../view/assets';
import { biblisHeros, chargeFonds } from '../../view/actors/bibliotheques';
import { GardeRobe, lookJoueur, type HeroLook } from '../../view/actors/garderobe';
import { HeroBody } from '../../view/actors/hero';
import type { ViewCtx } from '../../view/types';
import { newState } from '../../sim/progress';
import type { AnimTag } from '../../sim/types';
import { h } from '../widgets';
import { DEPART } from './textes';

export interface VitrineHeros {
  el: HTMLElement;
  /** change l'apparence ; l'ancienne reste visible tant que la nouvelle n'est pas prête */ montre(look: HeroLook): Promise<void>;
  /** arme en main ou rangée */ degaine(oui: boolean): void;
  joue(geste: AnimTag | 'joie', dur?: number): void;
  /** 0 : en pied, 1 : visage */ zoome(z: number): void; tourne(rad: number): void;
  /** place du personnage dans la largeur, 0.5 = au milieu */ place(x: number): void;
  dispose(): void;
}
/** La vitrine se prépare dès l'écran titre ; la création prend celle qui attend, ou en fait une. Partie reprise : on la jette. */
let prete: Promise<VitrineHeros> | null = null;
export const prepareVitrine = () => (prete ??= creeVitrine().then(async (v) => { await v.montre(lookJoueur(newState({ ...DEPART, name: 'x' }, 5))); return v; }));
export const prendVitrine = () => { const v = prepareVitrine(); prete = null; return v; };
export const jetteVitrine = () => { void prete?.then((v) => v.dispose(), () => {}); prete = null; };

export async function creeVitrine(): Promise<VitrineHeros> {
  const toile = h('canvas.vitrine-toile'), r = new THREE.WebGLRenderer({ canvas: toile, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.12;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 0.1, 60), ciel = new THREE.Scene();
  ciel.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.42,.34,.27),vec3(.42,.50,.66),smoothstep(-.1,.7,n.y));c+=vec3(8.,6.2,4.)*pow(max(dot(n,normalize(vec3(.55,.55,.65))),0.),26.);c+=vec3(1.6,2.,3.)*pow(max(dot(n,normalize(vec3(-.7,.4,-.6))),0.),10.);gl_FragColor=vec4(c,1.);}' })));
  const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(ciel).texture; s.environmentIntensity = 0.55; pm.dispose();
  const cle = new THREE.DirectionalLight('#ffdcae', 2.7), contre = new THREE.DirectionalLight('#9cc0ff', 3), rappel = new THREE.DirectionalLight('#ff9a52', 1.1);
  cle.position.set(2.6, 3.6, 3.6); contre.position.set(-2.8, 2.6, -3); rappel.position.set(3, 0.8, -2.6); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.0004; cle.shadow.normalBias = 0.015; cle.shadow.radius = 3; Object.assign(cle.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.4, near: 0.5, far: 12 }); s.add(cle, contre, rappel);
  const blanc = () => ({ value: new THREE.Color(1, 1, 1) }), assets = creerAssets(r);
  const ctx = { renderer: r, scene: s, camera: cam, assets, quality: { level: 'haute' }, world: null, prepare: (m: THREE.Material) => m, light: () => ({ pos: { x: 0, y: 0, z: 0 }, intensity: 0, remove() {} }), shake() {},
    shared: { uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.7, 0.4, 0.22) }, uWet: { value: 0 }, uSnow: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uSunColor: blanc(), uAmbient: blanc(), uFogColor: blanc(), uFogDensity: { value: 0 }, uNight: { value: 0 }, uPlayer: { value: new THREE.Vector3() } } } as unknown as ViewCtx;
  const fonds = await chargeFonds(assets), garde = new GardeRobe(ctx); await garde.init(fonds.source); const bibs = biblisHeros(fonds, garde);

  // sol : des dalles qui s'effacent vers les bords, pour poser le héros dans l'illustration
  const tex = async (f: string, srgb: boolean) => { const t = (await assets.texture(`donjon/surfaces/${f}.webp`, { srgb, repeat: true })).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.4, 3.4); t.needsUpdate = true; return t; };
  const [map, normalMap] = await Promise.all([tex('dalles.c', true), tex('dalles.n', false)]), bord = document.createElement('canvas'); bord.width = bord.height = 256; const g = bord.getContext('2d')!, d = g.createRadialGradient(128, 128, 52, 128, 128, 127); d.addColorStop(0, '#fff'); d.addColorStop(0.45, '#c8c8c8'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  const dalles = new THREE.Mesh(new THREE.CircleGeometry(2.3, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, normalMap, alphaMap: new THREE.CanvasTexture(bord), transparent: true, color: '#a89478', roughness: 0.92 })); dalles.receiveShadow = true; s.add(dalles);
  const o = document.createElement('canvas'); o.width = o.height = 128; const go = o.getContext('2d')!, od = go.createRadialGradient(64, 64, 4, 64, 64, 62); od.addColorStop(0, 'rgba(0,0,0,.8)'); od.addColorStop(0.5, 'rgba(0,0,0,.4)'); od.addColorStop(1, 'transparent'); go.fillStyle = od; go.fillRect(0, 0, 128, 128);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(o), transparent: true, depthWrite: false })); contact.position.y = 0.004; s.add(contact);

  let b: HeroBody | null = null, voulu: HeroLook, cours: Promise<void> | null = null, vif = true, yaw = 0.3, y = 0.3, z = 0, zv = 0, px = 0.5, pv = 0.5, vit = 0, libre = 9, tenu = false, t = 0, arme = false, avant = 0;
  const el = h('div.vitrine', { 'aria-label': 'Votre personnage, en direct' }, toile);
  el.addEventListener('pointerdown', (e) => { tenu = true; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!tenu) return; yaw += e.movementX * 0.011; vit = e.movementX * 0.3; libre = 0; });
  el.addEventListener('lostpointercapture', () => { tenu = false; });
  el.addEventListener('wheel', (e) => { zv = Math.max(0, Math.min(1, zv - Math.sign(e.deltaY) * 0.25)); }, { passive: true });
  const boucle = (ms: number) => {
    if (!vif) return; requestAnimationFrame(boucle); if (ms - avant < 15 || document.hidden || !el.isConnected) return;
    const dt = Math.min(0.05, (ms - avant) / 1000), w = el.clientWidth, H = el.clientHeight, k = (v: number) => 1 - Math.exp(-dt * v); avant = ms; if (!b || w < 8 || H < 8) return;
    const taille = r.getSize(new THREE.Vector2()); if (taille.x !== w || taille.y !== H) r.setSize(w, H, false);
    const sx = navigator.getGamepads?.().find((p) => p?.connected)?.axes[2] ?? 0; if (Math.abs(sx) > 0.25) { yaw += sx * dt * 3.2; libre = 0; }
    t += dt; libre += dt; ctx.shared.uTime.value = t; if (!tenu) { yaw += vit * dt; vit *= Math.exp(-dt * 5); }
    const cible = yaw + Math.sin(t * 0.45) * 0.22 * Math.min(1, Math.max(0, libre - 1.5) / 3); y += (cible - y) * k(10); z += (zv - z) * k(5); pv += (px - pv) * k(5);
    b.root.rotation.y = y; b.degaine = arme; b.c.combat = arme; b.c.regard = true; b.c.regardYaw = -y; b.c.regardPitch = 0; b.anim(dt, b.c);
    const e = b.root.scale.x, haut = 2.5 + (0.8 - 2.5) * z, cy = 0.93 + (1.6 * e - 0.93) * z, dist = haut / 2 / Math.tan((cam.fov * Math.PI) / 360);
    cam.aspect = w / H; cam.position.set(0, cy + 0.3 * (1 - z), dist); cam.lookAt(0, cy, 0); cam.setViewOffset(w, H, (0.5 - pv) * w, 0, w, H); r.render(s, cam);
  };
  requestAnimationFrame(boucle);
  return { el,
    // un seul corps et un seul essayage à la fois : si l'on change de classe plus vite que le tailleur, seule la dernière demande est cousue
    montre(look) {
      voulu = look;
      return (cours ??= (async () => {
        if (!b) { const n = await HeroBody.create(ctx, garde, bibs, voulu); if (!vif) return n.dispose(); s.add(n.root); await r.compileAsync(s, cam); b = n; }
        while (vif && b.look !== voulu) await b.setLook(voulu, bibs);
      })().finally(() => { cours = null; }));
    },
    degaine(oui) { arme = oui; }, joue(q, dur = 1.1) { b?.anime.joue(q === 'joie' ? { clip: 'Joie_Saut', imp: 0.5 } : q, dur); },
    zoome(v) { zv = v; }, tourne(rad) { yaw += rad; libre = 0; }, place(x) { px = x; },
    dispose() { vif = false; b?.dispose(); s.environment?.dispose(); assets.dispose(); r.dispose(); r.forceContextLoss(); } };
}
