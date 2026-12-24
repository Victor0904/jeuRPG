// Peint la mini-carte dans son propre fil : semer les arbres et ranger les maisons d'une tuile coûte jusqu'à 14 ms, trop pour une image de jeu.
// Reçoit d'abord l'adresse de la page, puis des numéros de tuile (z × 100 + x) ; renvoie { cle, image }, cle -1 pour le fond entier.
import { loadWorld } from '../../world/world';
import type { WorldData } from '../../world/types';
import { fond, tuile } from './tuiles';

const moi = self as unknown as { window: unknown; fetch: typeof fetch; postMessage(m: unknown, t: Transferable[]): void };
const rend = (cle: number, image: ImageBitmap) => moi.postMessage({ cle, image }, [image]);
let monde: Promise<WorldData> | null = null;
onmessage = async (e: MessageEvent<string | number>) => {
  if (typeof e.data === 'string') {
    const page = e.data, va = fetch; moi.window = self; moi.fetch = (u, o) => va(new URL(String(u), page), o);        // loadWorld croit être dans la page
    rend(-1, fond(await (monde = loadWorld()))); return;
  }
  const w = await monde!; rend(e.data, tuile(w, e.data % 100, Math.floor(e.data / 100)));
};
