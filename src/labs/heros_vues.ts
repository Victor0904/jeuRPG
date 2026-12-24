import type { Atelier } from './heros_scene';
import { CHEVEUX, YEUX, type HeroLook } from '../view/actors/garderobe';
import type { RaceId, Sex, Slot } from '../sim/types';

const PIECES = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'] as Slot[];
export function look(race: RaceId, sex: Sex, tenue: string, o: Partial<HeroLook> & { arme?: string; gauche?: string; cape?: string; tint?: [string, string]; sans?: string[] } = {}): HeroLook {
  const pieces: HeroLook['pieces'] = {}; if (tenue && tenue !== 'nu') for (const s of PIECES) if (!o.sans?.includes(s)) pieces[s] = { model: `${tenue}_${s}`, tint: o.tint }; if (o.cape) pieces.cape = { model: o.cape }; if (o.arme) pieces.arme = { model: o.arme }; if (o.gauche) pieces.gauche = { model: o.gauche };
  return { race, sex, skin: 0, hair: sex === 'f' ? 1 : 3, hairColor: CHEVEUX[3], eyes: YEUX[2], pieces, ...o };
}
const liste = (p: URLSearchParams, k: string, d: string) => (p.get(k) ?? d).split(',');
export default {
  async corps(A: Atelier, p: URLSearchParams) {
    const L: [RaceId, Sex, number][] = [['humain', 'f', 1], ['humain', 'm', 3], ['elfe', 'f', 5], ['elfe', 'm', 6], ['orque', 'f', 7], ['orque', 'm', 8]], gros = p.get('gros'); let x = -((L.length - 1) * (gros ? 0.42 : 0.8)) / 2;
    const B: any[] = []; for (const [r, s, h] of L) { const b = await A.heros({ ...look(r, s, 'nu'), hair: h, hairColor: CHEVEUX[h], beard: s === 'm' ? (r === 'orque' ? 2 : 1) : 0, eyes: YEUX[h % 8] }); b.root.position.x = x; x += gros ? 0.42 : 0.8; b.anim(0.016, b.c); B.push(b); }
    A.cadre(0, gros ? 1.62 : 0.95, 0, gros ? 1.35 : 2.9, +(p.get('az') ?? 0), 3); if (!p.get('fixe')) A.boucle((dt) => B.forEach((b) => b.anim(dt, b.c)));
  },
  async clip(A: Atelier, p: URLSearchParams) {
    const noms = liste(p, 'clip', 'Dague_A'), ts = liste(p, 't', '0,.12,.25,.37,.5,.62,.75,.9').map(Number), pas = +(p.get('pas') ?? 1.15), az = +(p.get('az') ?? 35); let k = 0;
    for (const [rang, nom] of noms.entries()) for (const t of ts) {
      const b = await A.heros(look((p.get('race') ?? 'humain') as RaceId, (p.get('sexe') ?? 'm') as Sex, p.get('tenue') ?? 'nu', { arme: p.get('arme') ?? undefined, gauche: p.get('gauche') ?? undefined, cape: p.get('cape') ?? undefined }));
      b.degaine = true; const c = b.anime['c'](nom); if (!c) throw new Error('clip absent ' + nom);
      b.root.position.set((k++ % ts.length - (ts.length - 1) / 2) * pas, -rang * 2.15, 0); b.root.rotation.y = (az * Math.PI) / 180;
      b.anime.joue({ clip: nom, boucle: true, plein: true, fondu: 0.001 }, 99); for (let i = 0; i < 3; i++) b.anim(0.0001, b.c); (b.anime as any).gT = t * c.dur * 0.999; for (let i = 0; i < 40; i++) { (b.anime as any).gT = t * c.dur * 0.999 - 0.016; b.anim(0.016, b.c); }
    }
    A.terre.visible = noms.length < 2; A.cadre(0, 1.05 - (noms.length - 1) * 1.075, 0, Math.max(noms.length * 2.2, (ts.length * pas * innerHeight) / innerWidth), 0, +(p.get('el') ?? 4));
  },
  async tenues(A: Atelier, p: URLSearchParams) {
    const T = liste(p, 'tenues', 'tissu_a,cuir_a'), S = liste(p, 'sexe', 'f,m') as Sex[], R = liste(p, 'race', 'humain') as RaceId[], az = +(p.get('az') ?? 20), pas = +(p.get('pas') ?? 1.0), B: any[] = []; let k = 0; const n = T.length * S.length * R.length;
    for (const t of T) for (const r of R) for (const s of S) {
      const b = await A.heros(look(r, s, t, { cape: p.get('cape') ?? undefined, arme: p.get('arme') ?? undefined, gauche: p.get('gauche') ?? undefined, tint: p.get('tint')?.split('/') as any, sans: p.get('sans')?.split(',') })); b.root.position.x = (k++ - (n - 1) / 2) * pas; b.root.rotation.y = (az * Math.PI) / 180; b.degaine = p.get('degaine') === '1'; if (p.get('v0')) { b.c.vz = +p.get('v0')!; b.c.combat = true; } B.push(b); for (let i = 0; i < 60; i++) b.anim(0.016, b.c);
    }
    A.cadre(+(p.get('x') ?? 0), +(p.get('y') ?? 0.98), 0, +(p.get('h') ?? Math.max(2.25, (n * pas * innerHeight) / innerWidth)), 0, +(p.get('el') ?? 5)); if (!p.get('fixe')) A.boucle((dt) => B.forEach((b) => b.anim(dt, b.c)));
    (window as any).__B = B;
  },
};
