// node tools/decor/modeles.mjs [nature|village|props|perso] [dossier des GLB Blender pour perso]
// Pour chaque modèle source : 1) un GLB autonome public/assets/decor/<groupe>/<Nom>.glb (textures partagées ../tex, Meshopt) ;
// 2) un lot par groupe public/assets/decor/lots/<groupe>.glb : tous les modèles, 3 niveaux de détail, attributs compacts lus par src/view/decor.
//    position (float), normal (octets ; w = part de teinte), uv, color (racine de la couleur ; a = occlusion), _mat (couche, balancement, genre, phase).
import fs from 'node:fs';
import path from 'node:path';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { FEUILLAGES, MATIERES, SOLIDES, r2 } from './regles.mjs';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const SRC = { nature: 'assets-src/nature/glTF', village: 'assets-src/village/glTF', props: 'assets-src/props/Exports/glTF', perso: process.argv[3] }, OUT = 'public/assets/decor';
const iS = Object.fromEntries(SOLIDES.map(([n], i) => [n, i])), iF = Object.fromEntries(FEUILLAGES.map(([n], i) => [n, i]));
const alea = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Lit un modèle : { s, n } = maillages « solide » et « feuillage » au format commun (tableaux dynamiques). */
async function lire(fichier, cle) {
  const doc = await io.read(fichier), res = {}, e = [], hauteur = [1e9, -1e9];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const M = node.getSkin() ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const nomMat = p.getMaterial()?.getName() ?? 'uni';
      let [couche, genre] = MATIERES[nomMat] ?? [nomMat.split('|')[0], +(nomMat.split('|')[1] ?? 0)]; // perso : « couche|genre »
      const fam = couche in iS ? 's' : 'n', num = couche in iS ? iS[couche] : iF[couche];
      if (num === undefined) throw new Error(`${cle} : matière inconnue ${nomMat}`);
      const g = (res[fam] ??= { pos: [], nor: [], uv: [], col: [], mat: [], tw: [], idx: [] }), base = g.pos.length / 3;
      const A = (n) => p.getAttribute(n), P = A('POSITION'), N = A('NORMAL'), U = A('TEXCOORD_0'), C = A('COLOR_0');
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, e); const [x, y, z] = e, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14];
        g.pos.push(X, Y, Z); hauteur[0] = Math.min(hauteur[0], Y); hauteur[1] = Math.max(hauteur[1], Y);
        N.getElement(i, e); const nx = M[0] * e[0] + M[4] * e[1] + M[8] * e[2], ny = M[1] * e[0] + M[5] * e[1] + M[9] * e[2], nz = M[2] * e[0] + M[6] * e[1] + M[10] * e[2], l = Math.hypot(nx, ny, nz) || 1;
        g.nor.push(nx / l, ny / l, nz / l);
        if (U) U.getElement(i, e); else { e[0] = X; e[1] = Y; } g.uv.push(e[0], e[1]);
        let c = [1, 1, 1], ao = 1;
        if (C) { C.getElement(i, e); if (cle.startsWith('nature/')) ao = 0.3 + 0.7 * Math.sqrt(e[0]); else { c = [e[0], e[1], e[2]]; if (cle.startsWith('perso/')) ao = e[3] ?? 1; } }
        if (nomMat === 'MI_Vine' || genre === 1) c = [1, 1, 1];
        if (nomMat === 'MI_WindowGlass') c = [0.10, 0.13, 0.16];
        if (nomMat === 'MI_Page_Empty') c = [0.85, 0.74, 0.52];
        g.col.push(...c, ao); g.mat.push(num, 0, genre, 0); g.tw.push(0);
      }
      for (const i of p.getIndices().getArray()) g.idx.push(base + i);
    }
  }
  // teinte de pose : le tissu s'il y en a, sinon tout le modèle (atténué sur le solide d'un arbre)
  const aTissu = Object.values(res).some((g) => g.mat.some((v, i) => i % 4 === 2 && v === 5)), aFeuille = res.n?.mat.some((v, i) => i % 4 === 2 && v === 1);
  for (const g of Object.values(res)) for (let i = 0; i < g.tw.length; i++) { const k = g.mat[i * 4 + 2]; g.tw[i] = aTissu ? +(k === 5) : aFeuille ? +(k === 1) : k === 3 || k === 4 || k === 6 || k === 12 ? 0 : 1; }
  vent(res, cle, hauteur);
  return res;
}

/** Composantes connexes d'un maillage (une carte de feuilles = une composante). */
function composantes(g) {
  const pere = Int32Array.from({ length: g.pos.length / 3 }, (_, i) => i), f = (i) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
  for (let t = 0; t < g.idx.length; t += 3) { pere[f(g.idx[t])] = f(g.idx[t + 1]); pere[f(g.idx[t + 1])] = f(g.idx[t + 2]); }
  const m = new Map(); for (let i = 0; i < pere.length; i++) { const r = f(i); if (!m.has(r)) m.set(r, []); m.get(r).push(i); }
  return [...m.values()];
}

/** Balancement, phase, normales sphériques et occlusion des houppiers. */
function vent(res, cle, [y0, y1]) {
  const H = Math.max(0.2, y1 - Math.max(0, y0));
  for (const g of Object.values(res)) {
    const comp = composantes(g);
    comp.forEach((c, k) => { const ph = Math.round(alea(k + 1) * 255); for (const i of c) g.mat[i * 4 + 3] = ph; });
    const yT = [1e9, -1e9]; for (let i = 0; i < g.tw.length; i++) if (g.mat[i * 4 + 2] === 5) { yT[0] = Math.min(yT[0], g.pos[i * 3 + 1]); yT[1] = Math.max(yT[1], g.pos[i * 3 + 1]); }
    for (let i = 0; i < g.tw.length; i++) {
      const k = g.mat[i * 4 + 2], y = g.pos[i * 3 + 1];
      g.mat[i * 4 + 1] = Math.round(255 * (k === 2 ? borne(y / H) ** 1.5 : k === 5 ? borne((yT[1] - y) / Math.max(0.3, yT[1] - yT[0])) : 0));
    }
  }
  // herbes, fleurs, roseaux : éclairés comme le sol qui les porte, sinon une carte sur deux paraît noire
  if (res.n) for (let i = 0; i < res.n.tw.length; i++) if (res.n.mat[i * 4 + 2] === 2) { const n = res.n.nor, k = [n[i * 3] * 0.35, Math.abs(n[i * 3 + 1]) * 0.35 + 0.8, n[i * 3 + 2] * 0.35], l = Math.hypot(...k); for (let a = 0; a < 3; a++) n[i * 3 + a] = k[a] / l; }
  const g = res.n; if (!g || !/Tree|Pine|Bush|arbre/.test(cle)) return;
  const f = []; for (let i = 0; i < g.tw.length; i++) if (g.mat[i * 4 + 2] === 1) f.push(i);
  if (!f.length) return;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of f) for (let a = 0; a < 3; a++) { const v = g.pos[i * 3 + a]; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
  const c = lo.map((v, a) => (v + hi[a]) / 2), R = lo.map((v, a) => (hi[a] - v) / 2); c[1] -= R[1] * 0.25;
  // grille de densité : l'occlusion d'une feuille = ce qu'il reste de houppier au-dessus et autour d'elle
  const G = 14, dens = new Float32Array(G ** 3), cel = (p) => p.map((v, a) => Math.floor(borne((v - lo[a]) / (hi[a] - lo[a] + 1e-6), 0, 0.999) * G));
  for (const i of f) { const [x, y, z] = cel([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]); dens[x + G * (y + G * z)]++; }
  const plein = f.length / dens.filter((v) => v > 0).length;
  const DIRS = [[0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7], [1, 0.1, 0], [-1, 0.1, 0], [0, 0.1, 1], [0, 0.1, -1]];
  const pin = /Pine/.test(cle);
  for (const comp of composantes(g)) {
    if (g.mat[comp[0] * 4 + 2] !== 1) continue;
    const m = [0, 0, 0]; for (const i of comp) for (let a = 0; a < 3; a++) m[a] += g.pos[i * 3 + a] / comp.length;
    for (const i of comp) {
      const q = pin ? [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]] : m, d0 = q.map((v, a) => (v - c[a]) / Math.max(0.3, R[a])), l = Math.hypot(...d0) || 1;
      let s = 0; for (const D of DIRS) { let t = 0; for (let k = 1; k < 8; k++) { const p = q.map((v, a) => (v - lo[a]) / (hi[a] - lo[a] + 1e-6) * G + D[a] * k); if (p.some((v) => v < 0 || v >= G)) break; t += dens[(p[0] | 0) + G * ((p[1] | 0) + G * (p[2] | 0))] / plein; } s += Math.exp(-t * 0.55); }
      g.col[i * 4 + 3] = borne(0.34 + 0.72 * (s / DIRS.length) ** 0.7);
      const kn = pin ? 0.45 : 0.72, dir = d0.map((v, a) => v / l + (a === 1 ? 0.18 : 0)), n = [0, 1, 2].map((a) => g.nor[i * 3 + a] * (1 - kn) + dir[a] * kn), ln = Math.hypot(...n) || 1;
      for (let a = 0; a < 3; a++) g.nor[i * 3 + a] = n[a] / ln;
      g.mat[i * 4 + 1] = Math.round(255 * borne(0.35 + 0.65 * Math.min(1, l)));
    }
  }
}

/** Réduit un maillage : cartes de feuilles raréfiées et agrandies, le reste simplifié par Meshopt. */
function reduire(g, part, erreur, genreFam, libre = false, relache = [1, 2.2, 5]) {
  const nv = g.pos.length / 3, comp = genreFam === 'n' ? composantes(g) : null;
  if (comp && comp.length > 40 && comp.length > g.idx.length / 3 / 12) {
    const garde = new Set(), k = 1 / Math.sqrt(part) * 0.86, h = { ...g, pos: g.pos.slice() };
    comp.map((c, i) => [alea(i * 3 + 5), c]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(10, Math.round(comp.length * part))).forEach(([, c]) => {
      const m = [0, 0, 0]; for (const i of c) for (let a = 0; a < 3; a++) m[a] += g.pos[i * 3 + a] / c.length;
      for (const i of c) { garde.add(i); for (let a = 0; a < 3; a++) h.pos[i * 3 + a] = m[a] + (g.pos[i * 3 + a] - m[a]) * k; }
    });
    h.idx = []; for (let t = 0; t < g.idx.length; t += 3) if (garde.has(g.idx[t])) h.idx.push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
    return compacter(h);
  }
  const idx = Uint32Array.from(g.idx), pos = Float32Array.from(g.pos), at = new Float32Array(nv * 6);
  for (let i = 0; i < nv; i++) { at[i * 6] = g.nor[i * 3]; at[i * 6 + 1] = g.nor[i * 3 + 1]; at[i * 6 + 2] = g.nor[i * 3 + 2]; at[i * 6 + 3] = g.uv[i * 2]; at[i * 6 + 4] = g.uv[i * 2 + 1]; at[i * 6 + 5] = g.mat[i * 4] * 4; }
  const cible = Math.max(12, Math.floor(idx.length * part / 3) * 3);
  let [r] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 6, [0.35, 0.35, 0.35, 0.15, 0.15, 1], null, cible, erreur, ['Prune']);
  // coutures de texture et arêtes vives bloquent la réduction : sur demande (arbres, ou constructions vues de loin), on les franchit de plus en plus librement ; de près cela ouvrirait des fentes
  for (const [poids, e] of [[0.2, erreur * relache[0]], [0.08, erreur * relache[1]], [0.02, erreur * relache[2]]]) if (libre && r.length > cible * 1.25) { const [q] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 6, [poids, poids, poids, poids * 0.4, poids * 0.4, 1], null, cible, e, ['Prune', 'Permissive']); if (q.length < r.length) r = q; }
  return compacter({ ...g, idx: Array.from(r) });
}
function compacter(g) {
  const m = new Map(), o = { pos: [], nor: [], uv: [], col: [], mat: [], tw: [], idx: [] };
  for (const i of g.idx) { let j = m.get(i); if (j === undefined) { j = m.size; m.set(i, j); o.pos.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); o.nor.push(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]); o.uv.push(g.uv[i * 2], g.uv[i * 2 + 1]); o.col.push(...g.col.slice(i * 4, i * 4 + 4)); o.mat.push(...g.mat.slice(i * 4, i * 4 + 4)); o.tw.push(g.tw[i]); } o.idx.push(j); }
  return o;
}

/** Ordre des sommets et triangles pour le cache de la carte graphique ; positions au millimètre (bits de poids faible nuls : fichier plus petit). */
function ordonner(g) {
  const idx = Uint32Array.from(g.idx), [remap, n] = MeshoptEncoder.reorderMesh(idx, true, true); // idx est réécrit sur place
  const inv = new Uint32Array(n); remap.forEach((v, i) => { if (v !== 0xffffffff) inv[v] = i; });
  const pick = (a, k) => { const o = new Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) o[i * k + c] = a[inv[i] * k + c]; return o; };
  return { idx, pos: pick(g.pos, 3).map((v) => Math.round(v * 1024) / 1024), nor: pick(g.nor, 3), uv: pick(g.uv, 2).map((v) => Math.round(v * 4096) / 4096), col: pick(g.col, 4), mat: pick(g.mat, 4), tw: pick(g.tw, 1) };
}

const groupes = process.argv[2] ? [process.argv[2]] : ['nature', 'village', 'props'];
for (const grp of groupes) {
  const lot = new Document(), buf = lot.createBuffer(), sc = lot.createScene(); let trisTot = 0; const mesures = {};
  lot.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  fs.mkdirSync(`${OUT}/${grp}`, { recursive: true }); fs.mkdirSync(`${OUT}/lots`, { recursive: true });
  for (const f of fs.readdirSync(SRC[grp]).filter((f) => /\.gl(tf|b)$/.test(f)).sort()) {
    const nom = f.replace(/\.\w+$/, ''), cle = `${grp}/${nom}`, res = await lire(path.join(SRC[grp], f), cle);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of Object.values(res)) g.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    const taille = Math.max(...hi.map((v, i) => v - lo[i]));
    let t0 = 0;
    for (const [fam, g0] of Object.entries(res)) {
      let g = compacter(g0); const n = g.idx.length / 3, kit = fam === 's' && grp !== 'nature', dense = fam !== 's' || /statue/.test(nom) ? 1 : n / taille > 900 ? 0.4 : grp === 'nature' ? (n > 1500 ? 0.5 : 1) : grp !== 'perso' && n / taille > 350 ? 0.5 : 1; // pièces inutilement denses (clous de porte, chaînes de briques, troncs…)
      if (dense < 1) g = grp === 'nature' ? reduire(g, dense, 0.004, fam) : reduire(g, dense, 0.008 / taille, fam, true, [1, 1.2, 1.5]);
      t0 += g.idx.length / 3;
      // une construction passe au niveau 1 à 70 m et au 2 à 210 m (villages.ts) : un pixel y couvre 5 puis 16 cm, l'écart permis se compte donc en mètres
      const niveaux = kit ? [g, reduire(g, 0.2, 0.025 / taille, fam, true, [1, 1.5, 2]), reduire(g, 0.05, 0.08 / taille, fam, true, [1, 2, 3])] : [g, reduire(g, 0.42, 0.02, fam, true), reduire(g, 0.14, 0.09, fam, true)];
      niveaux.forEach((h, l) => {
        if (l && h.idx.length > 0.9 * niveaux[l - 1].idx.length && l === 2) h = niveaux[2] = niveaux[1];
        const nv = h.pos.length / 3; if (!nv) return;
        h = ordonner(h);
        const nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4);
        for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) { nor[i * 4 + a] = Math.round(h.nor[i * 3 + a] * 127); col[i * 4 + a] = Math.round(255 * Math.sqrt(borne(h.col[i * 4 + a]))); } nor[i * 4 + 3] = Math.round(h.tw[i] * 127); col[i * 4 + 3] = Math.round(255 * h.col[i * 4 + 3]); }
        const acc = (t, a, n = false) => lot.createAccessor().setType(t).setArray(a).setNormalized(n).setBuffer(buf);
        const pr = lot.createPrimitive().setIndices(acc('SCALAR', nv > 65535 ? Uint32Array.from(h.idx) : Uint16Array.from(h.idx)))
          .setAttribute('POSITION', acc('VEC3', Float32Array.from(h.pos))).setAttribute('NORMAL', acc('VEC4', nor, true)).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(h.uv)))
          .setAttribute('COLOR_0', acc('VEC4', col, true)).setAttribute('_MAT', acc('VEC4', Uint8Array.from(h.mat)));
        sc.addChild(lot.createNode(`${nom}_${l}${fam}`).setExtras({ k: cle, l, f: fam }).setMesh(lot.createMesh().addPrimitive(pr)));
        if (!l) trisTot += h.idx.length / 3;
      });
    }
    mesures[nom] = { box: [...lo, ...hi].map(r2), tris: Math.round(t0) };
    await autonome(res, `${OUT}/${grp}/${nom}.glb`);
  }
  await fs.promises.writeFile(`${OUT}/lots/${grp}.glb`, await io.writeBinary(lot));
  if (grp === 'perso') fs.writeFileSync(`${OUT}/perso.json`, JSON.stringify(mesures));
  console.log(grp, Object.keys(mesures).length, 'modèles', Math.round(trisTot), 'triangles, lot', (fs.statSync(`${OUT}/lots/${grp}.glb`).size / 1e6).toFixed(1), 'Mo');
}

/** GLB autonome pour les autres modules : matériaux glTF ordinaires, textures partagées dans ../tex (non incluses dans le fichier). */
async function autonome(res, fichier) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buf = doc.createBuffer(), mesh = doc.createMesh(), mats = new Map(), tex = new Map();
  const image = (n) => { if (!tex.has(n)) tex.set(n, doc.createTexture(n).setImage(new Uint8Array([0])).setMimeType('image/webp')); return tex.get(n); };
  const TEINTE = { feuille: [0.10, 0.22, 0.015, 1], feuille_torse: [0.42, 0.07, 0.015, 1], aiguille: [0.045, 0.13, 0.03, 1], vigne: [0.10, 0.25, 0.02, 1] };
  for (const [fam, g] of Object.entries(res)) {
    const par = new Map(); for (let t = 0; t < g.idx.length; t += 3) { const i = g.idx[t], k = g.mat[i * 4] * 16 + g.mat[i * 4 + 2]; if (!par.has(k)) par.set(k, []); par.get(k).push(g.idx[t], g.idx[t + 1], g.idx[t + 2]); }
    for (const [k, idx] of par) {
      const h = compacter({ ...g, idx }), genre = k % 16, num = k >> 4, nv = h.pos.length / 3, nom = fam === 's' ? SOLIDES[num][0] : FEUILLAGES[num][0];
      if (!mats.has(k)) {
        const m = doc.createMaterial(`${nom}|${genre}`).setBaseColorTexture(image(nom)).setMetallicFactor(0).setRoughnessFactor(genre === 3 ? 0.12 : fam === 's' ? SOLIDES[num][4] ?? 0.85 : 0.8);
        if (fam === 's' && SOLIDES[num][2]) m.setNormalTexture(image(nom + '_n'));
        if (fam === 's' && SOLIDES[num][3]) m.setMetallicRoughnessTexture(image(nom + '_orm')).setRoughnessFactor(1).setMetallicFactor(SOLIDES[num][5] ? 1 : 0);
        if (fam === 'n') m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true).setBaseColorFactor(TEINTE[nom] ?? [1, 1, 1, 1]); else if (genre === 5 || nom === 'toile') m.setDoubleSided(true);
        if (genre === 4 || genre === 12) m.setEmissiveTexture(image(nom)).setEmissiveFactor([0.6, 0.6, 0.6]);
        if (genre === 6) m.setEmissiveFactor([1, 0.6, 0.25]);
        mats.set(k, m);
      }
      const col = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) col[i * 3 + a] = h.col[i * 4 + a] * h.col[i * 4 + 3];
      const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(mats.get(k)).setIndices(acc('SCALAR', nv > 65535 ? Uint32Array.from(h.idx) : Uint16Array.from(h.idx))).setAttribute('POSITION', acc('VEC3', Float32Array.from(h.pos)))
        .setAttribute('NORMAL', acc('VEC3', Float32Array.from(h.nor))).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(h.uv))).setAttribute('COLOR_0', acc('VEC3', col)));
    }
  }
  doc.createScene().addChild(doc.createNode().setMesh(mesh));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  // les images passent en références externes : on réécrit le bloc JSON du GLB
  const b = Buffer.from(await io.writeBinary(doc)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString());
  j.images = j.images?.map((im) => ({ uri: `../tex/${im.name}.webp`, mimeType: 'image/webp', name: im.name }));
  let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]);
  const tete = Buffer.alloc(20); b.copy(tete, 0, 0, 20); tete.writeUInt32LE(s.length, 12); const suite = b.subarray(20 + n); tete.writeUInt32LE(20 + s.length + suite.length, 8);
  fs.writeFileSync(fichier, Buffer.concat([tete, s, suite]));
}
