// Lecture directe des GLB du module (corps, coiffures, armures) : tableaux prêts à fusionner, sans objets three intermédiaires.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export interface Morceau { nom: string; n: number; pos: Float32Array; nrm: Int8Array; uv: Uint16Array; si: Uint8Array; sw: Uint8Array; idx: Uint32Array; loin: Uint32Array }
export interface Noeud { nom: string; parent: number; t: number[]; q: number[]; s: number[] }
export interface Fichier { morceaux: Morceau[]; noeuds: Noeud[]; joints: number[]; inv: Float32Array }

const TA: Record<number, any> = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const K: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const MAX: Record<number, number> = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5126: 1 };

/** os(nom) = numéro dans la palette commune */
export async function lireGlb(url: string, os: (nom: string) => number): Promise<Fichier> {
  const rep = await fetch(url); if (!rep.ok) throw new Error(`${url} : ${rep.status}`);
  const ab = await rep.arrayBuffer(); await MeshoptDecoder.ready;
  const dv = new DataView(ab), lj = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, lj))), bin = new Uint8Array(ab, 28 + lj), vues: Uint8Array[] = [];
  const vue = (i: number): Uint8Array => vues[i] ??= (() => {
    const v = j.bufferViews[i], m = v.extensions?.EXT_meshopt_compression;
    if (!m) return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    const out = new Uint8Array(m.count * m.byteStride); MeshoptDecoder.decodeGltfBuffer(out, m.count, m.byteStride, bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength), m.mode, m.filter); return out;
  })();
  /** composantes brutes, serrées */
  const acc = (i: number): { a: any; k: number; n: number; ct: number } => {
    const a = j.accessors[i], k = K[a.type], C = TA[a.componentType], v = vue(a.bufferView), pas = j.bufferViews[a.bufferView].byteStride ?? j.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride ?? k * C.BYTES_PER_ELEMENT, off = a.byteOffset ?? 0;
    const out = new C(a.count * k), src = new DataView(v.buffer, v.byteOffset, v.byteLength), w = C.BYTES_PER_ELEMENT;
    if (pas === k * w && (v.byteOffset + off) % w === 0) out.set(new C(v.buffer, v.byteOffset + off, a.count * k));
    else { const lit = ({ 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' } as any)[a.componentType]; for (let n = 0; n < a.count; n++) for (let c = 0; c < k; c++) out[n * k + c] = (src as any)[lit](off + n * pas + c * w, true); }
    return { a: out, k, n: a.count, ct: a.componentType };
  };
  /** convertit vers une plage entière, en complétant à 4 composantes si demandé */
  const vers = (i: number, C: any, max: number, kk: number) => { const s = acc(i), o = new C(s.n * kk), f = max / MAX[s.ct]; for (let n = 0; n < s.n; n++) for (let c = 0; c < s.k && c < kk; c++) o[n * kk + c] = Math.round(s.a[n * s.k + c] * f); return o; };
  const peau = j.skins?.[0], carte: number[] = (peau?.joints ?? []).map((n: number) => Math.max(0, os(j.nodes[n].name)));
  const parent = new Map<number, number>(); j.nodes.forEach((n: any, i: number) => n.children?.forEach((c: number) => parent.set(c, i)));
  // nœuds du squelette, parents d'abord
  const ordre: number[] = [], voir = (i: number) => { ordre.push(i); j.nodes[i].children?.forEach(voir); }; j.nodes.forEach((_: any, i: number) => { if (!parent.has(i)) voir(i); });
  const garde = new Set<number>(); for (const n of peau?.joints ?? []) for (let i: number | undefined = n; i !== undefined; i = parent.get(i)) garde.add(i);
  const liste = ordre.filter((i) => garde.has(i));
  const parNom = new Map<string, any>(j.meshes.map((m: any) => [m.name, m]));
  const morceaux: Morceau[] = j.meshes.filter((m: any) => !m.name.endsWith('~')).map((m: any) => {
    const p = m.primitives[0], at = p.attributes, pos = acc(at.POSITION), js = acc(at.JOINTS_0), si = new Uint8Array(pos.n * 4); for (let i = 0; i < si.length; i++) si[i] = carte[js.a[i]] ?? 0;
    const idx = Uint32Array.from(acc(p.indices).a as Uint32Array), l = parNom.get(m.name + '~');
    return { nom: m.name, n: pos.n, pos: pos.a, nrm: vers(at.NORMAL, Int8Array, 127, 4), uv: vers(at.TEXCOORD_0, Uint16Array, 65535, 2), si, sw: vers(at.WEIGHTS_0, Uint8Array, 255, 4), idx, loin: l ? Uint32Array.from(acc(l.primitives[0].indices).a as Uint32Array) : idx };
  });
  return {
    morceaux, joints: (peau?.joints ?? []).map((n: number) => liste.indexOf(n)), inv: peau ? (acc(peau.inverseBindMatrices).a as Float32Array) : new Float32Array(),
    noeuds: liste.map((i) => ({ nom: j.nodes[i].name, parent: parent.has(i) ? liste.indexOf(parent.get(i)!) : -1, t: j.nodes[i].translation ?? [0, 0, 0], q: j.nodes[i].rotation ?? [0, 0, 0, 1], s: j.nodes[i].scale ?? [1, 1, 1] })),
  };
}
