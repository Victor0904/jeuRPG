// Dernière étape des outils HÉROS : compresse et range dans public/assets ce que les scripts Blender ont écrit.
// node tools/blender/heros/emballe.mjs anims | corps | armures [filtre]        (dossier de travail : HEROS_TMP)
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, prune, quantize, reorder, resample, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const TMP = process.env.HEROS_TMP ?? 'captures/heros/tmp', PUB = 'public/assets';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const meshopt = (doc) => doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const ko = (f) => (fs.statSync(f).size / 1024).toFixed(0) + ' Ko';
const dossier = (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };

async function anims() {
  const doc = await io.read('assets-src/anims1/Unreal-Godot/UAL1_Standard.glb');
  mergeDocuments(doc, await io.read('assets-src/anims2/Unreal-Godot/UAL2_Standard.glb'));
  const root = doc.getRoot(), scenes = root.listScenes(), os = new Map();
  scenes[0].traverse((n) => { if (!os.has(n.getName())) os.set(n.getName(), n); });
  const vus = new Set();
  for (const a of root.listAnimations()) {
    if (vus.has(a.getName())) { a.dispose(); continue; }                  // A_TPose est dans les deux fichiers
    vus.add(a.getName());
    for (const c of a.listChannels()) {
      const nom = c.getTargetNode().getName(), p = c.getTargetPath();
      // rotations partout, translation seulement pour la racine et le bassin : les longueurs d'os viennent du corps
      if (p === 'scale' || nom.includes('leaf') || (p === 'translation' && nom !== 'pelvis' && nom !== 'root')) c.dispose();
      else c.setTargetNode(os.get(nom));
    }
  }
  const buf = root.listBuffers()[0];
  if (fs.existsSync(TMP + '/maison.json')) {
    const J = JSON.parse(fs.readFileSync(TMP + '/maison.json', 'utf8'));
    for (const [nom, c] of Object.entries(J.clips)) {
      root.listAnimations().find((a) => a.getName() === nom)?.dispose();
      const a = doc.createAnimation(nom), t = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: c.n }, (_, i) => i / J.fps)).setBuffer(buf);
      const piste = (os_, chemin, type, v) => { const s = doc.createAnimationSampler().setInput(t).setOutput(doc.createAccessor().setType(type).setArray(new Float32Array(v)).setBuffer(buf)).setInterpolation('LINEAR'); a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(os_).setTargetPath(chemin).setSampler(s)); };
      piste(os.get('pelvis'), 'translation', 'VEC3', c.t);
      for (const [o, q] of Object.entries(c.q)) piste(os.get(o), 'rotation', 'VEC4', q);
    }
  }
  scenes.slice(1).forEach((s) => s.dispose());
  scenes[0].traverse((n) => { n.setMesh(null); n.setSkin(null); });
  root.listSkins().forEach((s) => s.dispose()); root.listMeshes().forEach((m) => m.dispose()); root.listMaterials().forEach((m) => m.dispose()); root.listTextures().forEach((t) => t.dispose());
  await doc.transform(resample({ tolerance: 1e-4 }), prune({ keepLeaves: true, keepAttributes: true }), dedup(), unpartition(), quantize({ quantizeNormal: 12 }));
  // les nœuds sans enfant ni canal sont gardés : le squelette reste complet
  meshopt(doc);
  const f = dossier(PUB + '/anims/ual.glb'); await io.write(f, doc);
  console.log('ual.glb', root.listAnimations().length, 'clips', ko(f));
}

/** aucun sommet n'est tenu par la racine ni laissé sans poids (il resterait planté au sol) : il prend les poids de son voisin le plus proche */
function poids(doc) {
  const root = doc.getRoot().listSkins()[0]?.listJoints().findIndex((j) => j.getName() === 'root') ?? -1;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'); if (!J) continue; const n = P.getCount(), nus = [], bons = [];
    for (let i = 0; i < n; i++) { const j = J.getElement(i, []), w = W.getElement(i, []).map((x, k) => (j[k] !== root && x > 0 ? x : 0)), s = w.reduce((a, b) => a + b, 0); if (s < 0.2) nus.push(i); else { bons.push(i); W.setElement(i, w.map((x) => x / s)); J.setElement(i, j.map((x, k) => (w[k] ? x : 0))); } }
    for (const i of nus) { const a = P.getElement(i, []); let d = 1e9, v = bons[0]; for (const b of bons) { const q = P.getElement(b, []), e = (q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 + (q[2] - a[2]) ** 2; if (e < d) { d = e; v = b; } } J.setElement(i, J.getElement(v, [])); W.setElement(i, W.getElement(v, [])); }
    if (nus.length) console.log('  ', m.getName(), nus.length, 'sommets sans poids rattachés');
  }
}
/** GLB sans matériau : positions exactes, le reste quantifié, Meshopt */
async function modele(src, dst) {
  const doc = await io.read(src), e = [0, 0]; poids(doc);
  // corps : la planche 2:1 devient deux couches carrées (tête à gauche, corps à droite)
  if (/corps_/.test(path.basename(src))) for (const m of doc.getRoot().listMeshes()) { const a = m.listPrimitives()[0].getAttribute('TEXCOORD_0'); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); a.setElement(i, [['tete', 'oreilles', 'yeux'].includes(m.getName()) ? e[0] * 2 : e[0] * 2 - 1, e[1]]); } }
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/^(COLOR|TANGENT|TEXCOORD_[1-9])/.test(s)) p.setAttribute(s, null);
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/, quantizeTexcoord: 16, quantizeNormal: 10 }), unpartition());
  // niveau lointain : maillage « nom~ » sans nœud, mêmes sommets, 30 % des triangles
  for (const m of doc.getRoot().listMeshes()) {
    const p = m.listPrimitives()[0], pos = p.getAttribute('POSITION'), P = new Float32Array(pos.getCount() * 3), v = []; for (let i = 0; i < pos.getCount(); i++) P.set(pos.getElement(i, v), i * 3);
    const idx = Uint32Array.from(p.getIndices().getArray()), [bas] = MeshoptSimplifier.simplify(idx, P, 3, Math.max(24, Math.floor((idx.length * 0.3) / 3) * 3), 0.03, ['Prune']), n = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(bas.length ? bas : idx).setBuffer(pos.getBuffer()));
    for (const s of p.listSemantics()) n.setAttribute(s, p.getAttribute(s)); doc.createMesh(m.getName() + '~').addPrimitive(n);
  }
  meshopt(doc); await io.write(dossier(dst), doc); return dst;
}
/** couleur + code de teinte dans l'alpha (pleine définition), relief (normale xy + rugosité), matiere (métal, –, lueur) */
async function planche(src, dst, t = 1024) {
  const r = [], lit = (n) => sharp(`${src}.${n}.png`).removeAlpha(), m = await lit('couleur').metadata(), T = m.height > t ? { height: t, kernel: 'lanczos3' } : null, red = (i, h) => (h ? i.resize({ height: h, kernel: 'lanczos3' }) : i), l = Math.round((m.width * Math.min(t, m.height)) / m.height), hh = Math.min(t, m.height);
  const code = await red(lit('matiere'), T?.height).extractChannel(1).linear(0.65, 0.35 * 255).raw().toBuffer(), rgb = await red(lit('couleur'), T?.height).raw().toBuffer();
  await sharp(rgb, { raw: { width: l, height: hh, channels: 3 } }).joinChannel(code, { raw: { width: l, height: hh, channels: 1 } }).webp({ quality: 88, alphaQuality: 95, effort: 5, smartSubsample: true }).toFile(dossier(`${dst}.couleur.webp`)); r.push(ko(`${dst}.couleur.webp`));
  for (const [n, q, k] of [['relief', 90, t], ['matiere', 82, t / 2]]) { await red(lit(n), k < m.height ? k : null).webp({ quality: q, effort: 5, smartSubsample: true }).toFile(dossier(`${dst}.${n}.webp`)); r.push(ko(`${dst}.${n}.webp`)); }
  return r.join(' + ');
}

async function corps(filtre = '') {
  for (const f of fs.readdirSync(TMP + '/corps')) {
    if (!f.includes(filtre)) continue;
    if (f.endsWith('.glb')) console.log(f, ko(await modele(`${TMP}/corps/${f}`, `${PUB}/heros/${f}`)));
    else if (f.endsWith('.couleur.png')) console.log(f, await planche(`${TMP}/corps/${f.slice(0, -12)}`, `${PUB}/heros/${f.slice(0, -12)}`));
  }
}
async function armures(filtre = '') {
  // catalogue : les fiches forgées remplacent celles d'avant, les tenues non reforgées restent
  const T = Object.assign(JSON.parse(fs.readFileSync(PUB + '/equipement/catalogue.armures.json', 'utf8')), ...fs.readdirSync(TMP + '/armures').filter((f) => f.endsWith('.fiches.json')).sort().map((f) => JSON.parse(fs.readFileSync(`${TMP}/armures/${f}`, 'utf8'))));
  fs.writeFileSync(PUB + '/equipement/catalogue.armures.json', '{\n' + Object.entries(T).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); console.log('catalogue', Object.keys(T).length);
  for (const f of fs.readdirSync(TMP + '/armures')) {
    if (!f.includes(filtre)) continue;
    if (f.endsWith('.glb')) await modele(`${TMP}/armures/${f}`, `${PUB}/equipement/armures/${f}`);
    else if (f.endsWith('.couleur.png')) console.log(f, await planche(`${TMP}/armures/${f.slice(0, -12)}`, `${PUB}/equipement/armures/${f.slice(0, -12)}`));
  }
}
await ({ anims, corps, armures })[process.argv[2]](process.argv[3]);
