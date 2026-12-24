// Assemble les montures et Ignaroth sortis de Blender (assets-src/montures/<nom>/) : WebP, matériaux, animations allégées, Meshopt, catalogues.
//   node tools/blender/montures/montures.mjs dragon cheval ignaroth
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const webp = (f, q) => sharp(f).webp({ quality: q, effort: 5, smartSubsample: true, alphaQuality: 90 }).toBuffer();
const lit = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const ecrit = (f, c) => fs.writeFileSync(f, JSON.stringify(Object.fromEntries(Object.entries(c).sort()), null, 1) + '\n');

for (const nom of process.argv.slice(2)) {
  const d = `assets-src/montures/${nom}`, f = lit(`${d}/fiche.json`), boss = nom === 'ignaroth', out = boss ? 'public/assets/monstres/boss' : 'public/assets/montures', id = boss ? 'boss_ignaroth' : nom;
  fs.mkdirSync(out, { recursive: true });
  const doc = await io.read(`${d}/geo.glb`), root = doc.getRoot(), [t0] = f.teintes;
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const tex = async (n, q) => doc.createTexture(n).setImage(await webp(`${d}/${n}.png`, q)).setMimeType('image/webp');
  const base = await tex(`base_${t0}`, 86), nor = await tex('normal', 88), orm = await tex('orm', 82), emi = await tex(`emi_${t0}`, 86);
  for (const m of root.listMaterials()) {
    const voile = m.getName() === 'voile';
    m.setBaseColorTexture(base).setBaseColorFactor([1, 1, 1, 1]).setNormalTexture(nor).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(voile);
    m.setAlphaMode(voile && f.voile === 'decoupe' ? 'MASK' : 'OPAQUE').setAlphaCutoff(0.5);
    m.setEmissiveTexture(emi).setEmissiveFactor([1, 1, 1]); if (f.emissif > 1) m.setExtension('KHR_materials_emissive_strength', doc.createExtension(KHRMaterialsEmissiveStrength).createEmissiveStrength().setEmissiveStrength(f.emissif));
  }
  for (const n of root.listNodes()) if (n.getName() === nom) n.setName(id);
  // un canal qui ne quitte jamais la pose de repos ne sert à rien : fichier et processeur allégés
  for (const a of root.listAnimations()) for (const c of a.listChannels()) {
    const n = c.getTargetNode(), p = c.getTargetPath(), r = p === 'translation' ? n.getTranslation() : p === 'rotation' ? n.getRotation() : n.getScale(), v = c.getSampler().getOutput().getArray(), k = r.length;
    let fixe = true; for (let i = 0; i < v.length && fixe; i += k) { const s = p === 'rotation' && r.reduce((t, x, j) => t + x * v[i + j], 0) < 0 ? -1 : 1; for (let j = 0; j < k; j++) if (Math.abs(v[i + j] * s - r[j]) > 1e-4) fixe = false; }
    if (fixe) { c.dispose(); a.removeChannel(c); }
  }
  await doc.transform(prune({ keepSolidTextures: true }), dedup(), resample({ tolerance: 2e-4 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${out}/${id}.glb`, doc);
  const commun = { rig: 'propre', clips: f.clips, height: f.height, attach: f.attach, allures: f.allures };
  if (boss) { const c = 'public/assets/monstres/catalogue.dragon.json'; ecrit(c, { ...lit(c), [id]: { file: `boss/${id}.glb`, ...commun } }); } else {
    // une entrée par robe : même fichier, texture à échanger (les matériaux du GLB portent la première robe)
    const c = `${out}/catalogue.json`, cat = lit(c);
    for (const t of f.teintes) {
      fs.writeFileSync(`${out}/${nom}_${t}.webp`, await webp(`${d}/base_${t}.png`, 86)); fs.writeFileSync(`${out}/${nom}_${t}_emi.webp`, await webp(`${d}/emi_${t}.png`, 86));
      cat[`${nom}_${t}`] = { file: `${nom}.glb`, teinte: t, tex: { [t]: `${nom}_${t}.webp` }, emissif: { [t]: `${nom}_${t}_emi.webp` }, ...commun, selle: 'selle', ...f.plus };
    }
    ecrit(c, cat);
  }
  const tri = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
  console.log(`${id} : ${(fs.statSync(`${out}/${id}.glb`).size / 1024).toFixed(0)} Ko, ${tri} triangles, ${root.listAnimations().length} clips, robes ${f.teintes.join(', ')}`);
}
