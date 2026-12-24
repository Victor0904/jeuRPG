// Illustrations des écrans prises dans le vrai monde du jeu, avec une héroïne posée dans le décor. Images brutes dans BRUT, peintes ensuite par peinture.mjs.
//   BRUT=<dossier> node tools/shot.mjs "/lab.html?m=decor&q=ultra&vue=foret" --w 2560 --h 1440 --timeout 90 --steps src/ui/screens/outils/monde.mjs
import fs from 'node:fs';
const BRUT = process.env.BRUT, SEULS = process.env.SEULS?.split(',');
/** vue du décor · héros [distance, décalage, angle] · tour : degrés ajoutés au cap */
const VUES = {
  titre: { poi: 'souche_offrandes', d: 60, a: 80, dy: 2.2, h: 18.6, pitch: 4, tour: 36, heros: [4.3, 1.75, 0.25], relief: true },
  aube: { x: -300, z: 900, y: 2.6, yaw: 230, pitch: 3, h: 7.3, heros: [4.4, 1.5, 0.2] },
  hautebrise: { poi: 'hautebrise', d: 210, a: 255, dy: 12, h: 17.4 },
  valdore: { poi: 'moulin_quatre_vents', d: 58, a: 160, dy: 4, h: 8.4 },
  ambrelune: { poi: 'feuillerousse', d: 95, a: 75, dy: 3, h: 18.3, pitch: 3, tour: 22 },
  fangebrume: { poi: 'pont_vaseux', d: 85, a: 70, dy: 4, h: 18 },
  cendrecarlate: { poi: 'arche_rouge', d: 62, a: 165, dy: 4, h: 17.6 },
  givrefer: { poi: 'citadelle_loup_blanc', d: 105, a: 20, dy: 7, h: 16.6 },
  obsidienne: { poi: 'dernier_feu', d: 100, a: 160, dy: 10, h: 18 },
};
export default async (page) => {
  await page.evaluate(async () => {
    const { chargeFonds, biblisHeros } = await import('/src/view/actors/bibliotheques.ts'), { GardeRobe } = await import('/src/view/actors/garderobe.ts'), { HeroBody } = await import('/src/view/actors/hero.ts');
    const ctx = __stage.ctx, fonds = await chargeFonds(ctx.assets), garde = new GardeRobe(ctx); await garde.init(fonds.source);
    const P = {}; for (const s of ['epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds']) P[s] = { model: 'cuir_c_' + s }; P.cape = { model: 'cape_b', tint: ['#7d2a1c', '#c9963f'] }; P.arme = { model: 'epee2m_2' };
    const b = await HeroBody.create(ctx, garde, biblisHeros(fonds, garde), { race: 'humain', sex: 'f', skin: 1, hair: 5, hairColor: '#a8632e', eyes: '#3f7a4a', pieces: P }); ctx.scene.add(b.root);
    window.__heros = (o) => { b.root.visible = !!o; if (!o) return; const [d, l, yaw] = o, c = ctx.camera, e = c.matrixWorld.elements, f = new THREE.Vector3(-e[8], 0, -e[10]).normalize(), r = new THREE.Vector3(e[0], 0, e[2]).normalize(), x = c.position.x + f.x * d + r.x * l, z = c.position.z + f.z * d + r.z * l; b.root.position.set(x, __monde.heightAt(x, z), z); b.root.rotation.y = Math.atan2(f.x, f.z) + yaw; for (let i = 0; i < 90; i++) b.anim(0.016, b.c); };
    /** proximité (0 = ciel, 255 = devant l'objectif), pour l'effet de relief du titre */
    window.__relief = () => {
      const r = ctx.renderer, c = ctx.camera, L = 640, H = 360, rt = new THREE.WebGLRenderTarget(L, H), inv = r.capabilities.reversedDepthBuffer, n = c.near, f = c.far;
      const g = (x) => x.toFixed(4), z = inv ? `${g(n * f)}/(d*${g(f - n)}+${g(n)})` : `${g(n * f)}/(${g(f)}-d*${g(f - n)})`;
      const m = new THREE.ShaderMaterial({ uniforms: { t: { value: __stage.post.hdr.depthTexture } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 v;uniform highp sampler2D t;void main(){float s=0.;for(int i=0;i<16;i++){float d=texture2D(t,v+(vec2(i%4,i/4)-1.5)/vec2(2560.,1440.)).r;s=max(s,sqrt(min(1.,3.2/(${z}))));}gl_FragColor=vec4(vec3(s),1.);}` });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); r.setRenderTarget(rt); r.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); const p = new Uint8Array(L * H * 4); r.readRenderTargetPixels(rt, 0, 0, L, H, p); r.setRenderTarget(null);
      const o = []; for (let y = H - 1; y >= 0; y--) for (let x = 0; x < L; x++) o.push(p[(y * L + x) * 4]); return o;
    };
  });
  for (const [nom, { heros, tour, relief, ...v }] of Object.entries(VUES)) {
    if (SEULS && !SEULS.includes(nom)) continue;
    await page.evaluate(async ([v, tour, heros]) => {
      await __va({ meteo: 'clair', k: 1, attente: 900, ...v });
      if (tour) { const e = __stage.ctx.camera.matrixWorld.elements; await __va({ yaw: Math.atan2(-e[8], -e[10]) * 57.2958 + tour, pitch: v.pitch, attente: 900 }); }
      __heros(heros);
    }, [v, tour, heros]);
    await page.waitForTimeout(700); await page.screenshot({ path: `${BRUT}/${nom}.png` });
    if (relief) fs.writeFileSync(`${BRUT}/${nom}.relief`, Buffer.from(await page.evaluate(() => __relief())));
    console.log(nom);
  }
};
