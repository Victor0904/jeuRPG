// Portraits du codex : /lab.html?m=ecrans_portraits  (les prises de vue sont rangées par src/ui/screens/outils/portraits.mjs)
//   ?id=loup,grolk  seulement ceux-là · &az=  angle · planche visible à l'écran
import * as THREE from 'three';
import { atelier } from './heros_scene';
import { BOSSES } from '../data/bosses';
import { MONSTERS } from '../data/monsters';
import { chargeFonds } from '../view/actors/bibliotheques';
import { Modeles, MonsterBody } from '../view/actors/monstre';

/** cadrages particuliers : [azimut, zoom, décalage vertical] */
const CADRE: Record<string, [number, number, number]> = { ignaroth: [38, 1.35, 0.1], ver: [30, 1.05, 0], guepe: [40, 1.1, 0], chauve_souris: [25, 1.15, 0], loup: [48, 1.15, 0.06], araignee: [35, 1.1, 0], scorpion: [38, 1.1, 0], scarabee: [40, 1.1, 0], salamandre: [42, 1.15, 0] };
export default async function (root: HTMLElement, p: URLSearchParams) {
  const A = await atelier(root, new URLSearchParams({ expo: '1.35', env: '0.7', fov: '20' })), { s, cam, ctx } = A, r = ctx.renderer, seuls = p.get('id')?.split(','), T = 320, W = window as unknown as Record<string, unknown>;
  A.boucle(() => {}); r.setAnimationLoop(null); r.setSize(T, T); r.setClearColor(0, 0); s.background = null; A.terre.visible = false; cam.aspect = 1; cam.updateProjectionMatrix();
  const mod = new Modeles(ctx, await chargeFonds(ctx.assets)); await mod.init();
  const L = [...Object.values(MONSTERS).map((m) => ({ id: m.id, model: m.model, tint: m.tint })), ...Object.values(BOSSES).map((b) => ({ id: b.id, model: b.model, tint: b.tint }))].filter((x) => !seuls || seuls.includes(x.id));
  const mes = new OffscreenCanvas(T, T).getContext('2d', { willReadFrequently: true })!, sorties: Record<string, string> = {}, vus = new Map<string, string>(), manque: string[] = []; root.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#2b2622;display:flex;flex-wrap:wrap;align-content:flex-start'; r.domElement.style.display = 'none';
  for (const x of L) {
    const cle = `${x.model}|${x.tint ?? ''}`; if (vus.has(cle)) { sorties[x.id] = sorties[vus.get(cle)!]; continue; }
    const m = await mod.charge(x.model, x.tint); if (!m) { manque.push(x.id); continue; }
    const b = new MonsterBody(ctx, m); s.add(b.root); for (let i = 0; i < 40; i++) b.anim(0.03); b.root.updateMatrixWorld(true);
    const [az, zoom, dy] = CADRE[x.id] ?? CADRE[x.model] ?? [28, 1, 0], a = (az * Math.PI) / 180, dir = new THREE.Vector3(Math.sin(a), 0.16, Math.cos(a)).normalize(), droite = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), haut = new THREE.Vector3().crossVectors(dir, droite);
    const prend = (c: THREE.Vector3, t: number) => { const d = t / 2 / Math.tan((cam.fov * Math.PI) / 360); cam.near = d * 0.1; cam.far = d * 4; cam.updateProjectionMatrix(); cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); r.render(s, cam); };
    // premier essai de loin : l'image dit où se trouve la bête, le second la cadre
    const c = new THREE.Vector3(0, m.fiche.height / 2, 0); let t = m.fiche.height * 4;
    for (const marge of [1.12, 1.06]) {
      prend(c, t); mes.clearRect(0, 0, T, T); mes.drawImage(r.domElement, 0, 0); const px = mes.getImageData(0, 0, T, T).data; let x0 = T, x1 = 0, y0 = T, y1 = 0;
      for (let y = 0; y < T; y++) for (let q = 0; q < T; q++) if (px[(y * T + q) * 4 + 3] > 40) { x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 <= x0) break; c.addScaledVector(droite, ((x0 + x1) / 2 / T - 0.5) * t).addScaledVector(haut, (0.5 - (y0 + y1) / 2 / T) * t); t *= (Math.max(x1 - x0, y1 - y0) / T) * marge;
    }
    c.addScaledVector(haut, dy * t); prend(c, t / zoom);
    const img = new Image(); img.src = sorties[x.id] = r.domElement.toDataURL('image/png'); img.title = x.id; img.width = 200; root.append(img); vus.set(cle, x.id); s.remove(b.root); b.dispose();
  }
  Object.assign(W, { __portraits: sorties, __manque: manque, __ready: true });
}
