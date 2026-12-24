// Allège les maillages des acteurs hors du fil principal : 10 à 40 ms par modèle, qui figeraient l'image.
import { MeshoptSimplifier } from 'meshoptimizer';
export type Demande = { id: number; pos: Float32Array; ix: Uint32Array };
export type Reponse = { id: number; r: Uint32Array[] };
/** [part des triangles gardés, écart toléré] : à moyenne distance, puis au loin */
const NIVEAUX = [[0.5, 0.008], [0.24, 0.03]];
onmessage = async ({ data: { id, pos, ix } }: MessageEvent<Demande>) => {
  await MeshoptSimplifier.ready; const r = NIVEAUX.map(([k, e]) => MeshoptSimplifier.simplify(ix, pos, 3, Math.floor((ix.length * k) / 3) * 3, e)[0]);
  postMessage({ id, r } satisfies Reponse, { transfer: r.map((x) => x.buffer) } as any);
};
