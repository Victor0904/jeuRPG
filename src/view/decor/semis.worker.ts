// Sème tout le monde hors du fil principal, au plus près du joueur d'abord. Il a sa propre copie du monde, rendue avec le fil quand tout est semé.
import type { Placement } from '../../world/types';
import { loadWorld } from '../../world/world';
import { trier, type Fiches, type Semis } from './semis';

export type Ordre = { x: number; z: number; /** au premier message seulement */ base?: string; fiches?: Fiches; tuile?: number; bloc?: number };
export type Tuilee = Semis & { tx: number; tz: number };
let x = 0, z = 0;
onmessage = ({ data }: MessageEvent<Ordre>) => { x = data.x; z = data.z; if (data.fiches) travailler(data as Required<Ordre>).catch((e) => setTimeout(() => { throw e; })); };

async function travailler({ base, fiches, tuile, bloc }: Required<Ordre>) {
  const lire = self.fetch.bind(self); self.fetch = (u, o) => lire(typeof u === 'string' ? new URL(u, base) : u, o); Object.assign(self, { window: self });      // loadWorld() se croit dans la page
  const w = await loadWorld(), N = Math.round(w.size / tuile), D = w.size / 2, fait = new Uint8Array(N * N), dist = (i: number, j: number, c: number) => Math.hypot((i + 0.5) * c - D - x, (j + 0.5) * c - D - z);
  for (let n = 0, t0 = performance.now(); n < N * N; n++) {
    // les tuiles voisines, puis bloc par bloc : les silhouettes d'un bloc se construisent quand il est entier
    let m = Infinity, k = 0; for (let q = 0; q < N * N; q++) if (!fait[q]) { const i = q % N, j = Math.floor(q / N), d = dist(i, j, tuile), v = d < 520 ? d : 1000 + dist(Math.floor(i / bloc), Math.floor(j / bloc), bloc * tuile); if (v < m) { m = v; k = q; } }
    fait[k] = 1; const tx = k % N, tz = Math.floor(k / N), r: Tuilee = { ...trier(w.scatter(tx, tz) as Placement[], fiches, w), tx, tz };
    postMessage(r, { transfer: [r.d.buffer, r.amas.buffer, r.groupes.buffer] } as StructuredSerializeOptions);
    if (performance.now() - t0 > 12) { await new Promise((ok) => setTimeout(ok)); t0 = performance.now(); }                                                    // laisse passer les nouvelles positions
  }
}
