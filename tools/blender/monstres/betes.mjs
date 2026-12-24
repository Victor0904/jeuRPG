// Assemble les bêtes sorties de Blender (assets-src/betes/<nom>/) : textures WebP, matériaux, animations allégées, Meshopt, catalogue.
//   node tools/blender/monstres/betes.mjs loup araignee …   (sans nom : toutes)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const src = 'assets-src/betes', noms = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(src).filter((d) => fs.existsSync(`${src}/${d}/fiche.json`));
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const webp = (f, q) => sharp(f).webp({ quality: q, effort: 5, smartSubsample: true }).toBuffer();

for (const nom of noms) {
  const d = `${src}/${nom}`, f = JSON.parse(fs.readFileSync(`${d}/fiche.json`, 'utf8')), faune = f.dossier !== 'monstres';
  const out = faune ? 'public/assets/decor/faune' : 'public/assets/monstres', cat = `${out}/${faune ? 'catalogue.json' : 'catalogue.betes.json'}`;
  fs.mkdirSync(out, { recursive: true });
  const doc = await io.read(`${d}/geo.glb`), root = doc.getRoot(), [t0] = f.teintes;
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const tex = async (n, q) => doc.createTexture(n).setImage(await webp(`${d}/${n}.png`, q)).setMimeType('image/webp');
  const base = await tex(`base_${t0}`, 86), nor = await tex('normal', 88), orm = await tex('orm', 82);
  const emi = fs.existsSync(`${d}/emi_${t0}.png`) ? await tex(`emi_${t0}`, 86) : null;
  for (const m of root.listMaterials()) {
    m.setBaseColorTexture(base).setBaseColorFactor([1, 1, 1, 1]).setNormalTexture(nor).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(f.double).setAlphaMode('OPAQUE');
    if (emi) { m.setEmissiveTexture(emi).setEmissiveFactor([1, 1, 1]); if (f.emissif > 1) m.setExtension('KHR_materials_emissive_strength', doc.createExtension(KHRMaterialsEmissiveStrength).createEmissiveStrength().setEmissiveStrength(f.emissif)); }
    if (m.getName() === 'voile') m.setAlphaMode(f.voile === 'decoupe' ? 'MASK' : 'BLEND').setDoubleSided(f.voile !== 'coque');
  }
  await doc.transform(prune(), dedup(), resample({ tolerance: 2e-4 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${out}/${nom}.glb`, doc);
  const tx = {}, em = {};
  for (const t of f.teintes) {
    fs.writeFileSync(`${out}/${nom}_${t}.webp`, await webp(`${d}/base_${t}.png`, 86)); tx[t] = `${nom}_${t}.webp`;
    if (fs.existsSync(`${d}/emi_${t}.png`)) { fs.writeFileSync(`${out}/${nom}_${t}_emi.webp`, await webp(`${d}/emi_${t}.png`, 86)); em[t] = `${nom}_${t}_emi.webp`; }
  }
  // relit le catalogue au dernier moment : plusieurs bêtes peuvent être assemblées à la suite
  const c = fs.existsSync(cat) ? JSON.parse(fs.readFileSync(cat, 'utf8')) : {};
  c[nom] = { file: `${nom}.glb`, rig: 'propre', tex: tx, ...(Object.keys(em).length ? { emissif: em } : {}), clips: f.clips, height: f.height, attach: f.attach, allures: f.allures };
  fs.writeFileSync(cat, JSON.stringify(Object.fromEntries(Object.entries(c).sort()), null, 1) + '\n');
  const tri = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
  console.log(`${nom} : ${(fs.statSync(path.join(out, nom + '.glb')).size / 1024).toFixed(0)} Ko, ${tri} triangles, ${root.listAnimations().length} clips, teintes ${f.teintes.join(', ')}`);
}
