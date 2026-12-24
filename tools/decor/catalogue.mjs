// node tools/decor/catalogue.mjs : écrit public/assets/decor/catalogue.json depuis les sources et la table PERSO (rapide, sans convertir).
import fs from 'node:fs';
import path from 'node:path';
import { AVEC, PERSO, TABLIERS, balancement, collisionPack, persoCollision, r2 } from './regles.mjs';
const OUT = 'public/assets/decor', cat = {};
const PACKS = { nature: 'assets-src/nature/glTF', village: 'assets-src/village/glTF', props: 'assets-src/props/Exports/glTF' };
for (const [g, d] of Object.entries(PACKS)) for (const f of fs.readdirSync(d).filter((f) => f.endsWith('.gltf'))) {
  const nom = f.slice(0, -5), cle = `${g}/${nom}`, j = JSON.parse(fs.readFileSync(path.join(d, f)));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let tris = 0, tronc = 0;
  for (const n of j.nodes) if (n.mesh !== undefined) for (const p of j.meshes[n.mesh].primitives) {
    const a = j.accessors[p.attributes.POSITION], t = n.translation ?? [0, 0, 0], s = n.scale ?? [1, 1, 1];
    tris += j.accessors[p.indices].count / 3;
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i] * s[i] + t[i]); hi[i] = Math.max(hi[i], a.max[i] * s[i] + t[i]); }
    if (g === 'nature' && /Bark/.test(j.materials[p.material].name)) { // rayon du tronc à hauteur d'homme
      const bv = j.bufferViews[a.bufferView], b = fs.readFileSync(path.join(d, nom + '.bin'));
      const v = new Float32Array(b.buffer.slice(b.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), b.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0) + a.count * 12));
      const r = []; for (let i = 0; i < v.length; i += 3) if (v[i + 1] > 0.4 && v[i + 1] < 1.4) r.push(Math.hypot(v[i], v[i + 2]));
      tronc = r.sort((x, y) => x - y)[Math.floor(r.length * 0.7)] ?? 0.3;
    }
  }
  const collider = collisionPack(cle, lo, hi, tronc), sway = balancement(cle);
  cat[cle] = { file: `${g}/${nom}.glb`, size: lo.map((x, i) => r2(hi[i] - x)), tris, box: [...lo, ...hi].map(r2), ...(collider && { collider }), ...(sway && { sway }) };
}
const mesures = fs.existsSync(`${OUT}/perso.json`) ? JSON.parse(fs.readFileSync(`${OUT}/perso.json`)) : {}; // boîte et triangles réels, écrits par la conversion
for (const [n, [x, y, z, c, sway]] of Object.entries(PERSO)) {
  const m = mesures[n], collider = persoCollision(c);
  cat[`perso/${n}`] = { file: `perso/${n}.glb`, size: m ? [0, 1, 2].map((i) => r2(m.box[i + 3] - m.box[i])) : [x, y, z], tris: m?.tris ?? 0, box: m?.box ?? [-x / 2, 0, -z / 2, x / 2, y, z / 2], ...(collider && { collider }), ...(sway && { sway }), ...(TABLIERS[n] && { tablier: TABLIERS[n] }), ...(AVEC[n] && { avec: AVEC[n] }) };
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/catalogue.json`, '{\n' + Object.entries(cat).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log(Object.keys(cat).length, 'clés');
