// Ambiance : lits en boucle mélangés selon le milieu, l'heure, le temps et le donjon, plus des bruits lointains semés autour du héros.
import type { DungeonTheme } from '../world/types';
import type { ZoneId } from '../sim/types';
import { borne, gain, type Lieu, type Moteur, type Point } from './moteur.ts';

/** Relevé des lieux, rafraîchi quatre fois par seconde. */
export interface Releve {
  zone: ZoneId; theme: DungeonTheme | null; /** 0..1 */ nuit: number; meteo: string; k: number; vent: number; village: number; capitale: boolean; /** 0..1 : proximité de l'eau */ eau: number; /** eau courante, sinon lac ou mer */ courante: boolean; sousEau: boolean; /** m au-dessus du sol */ altitude: number; vitesse: number; vol: boolean; combat: boolean;
}
const THEMES: Record<DungeonTheme, { lit: string; lieu: Lieu; loin: Record<string, number> }> = {
  mine_cuivre: { lit: 'mine', lieu: 'mine', loin: { goutte: 7, eboulis: 26, craquement: 22, forge: 48 } }, mine_ambre: { lit: 'mine', lieu: 'mine', loin: { goutte: 9, eboulis: 24, craquement: 20, insecte: 18 } },
  crypte: { lit: 'crypte', lieu: 'crypte', loin: { gemissement: 26, os: 30, chaines: 38, murmure: 32, goutte: 14 } }, racines: { lit: 'racines', lieu: 'foret', loin: { craquement: 13, goutte: 11, grenouille: 21, insecte: 16 } },
  galeries: { lit: 'eaux_profondes', lieu: 'eau', loin: { goutte: 5, grenouille: 24, chaines: 45 } }, temple: { lit: 'eaux_profondes', lieu: 'eau', loin: { goutte: 6, murmure: 28, grondement: 40 } },
  carriere: { lit: 'canyon', lieu: 'canyon', loin: { eboulis: 20, forge: 22, rafale: 18 } }, tombeau: { lit: 'tombeau', lieu: 'crypte', loin: { murmure: 26, eboulis: 30, rafale: 30, insecte: 24 } },
  mine_glace: { lit: 'glace', lieu: 'glace', loin: { givre: 15, goutte: 12, eboulis: 30 } }, citadelle: { lit: 'citadelle', lieu: 'salle', loin: { loup: 40, rafale: 14, chaines: 35, givre: 28 } },
  forge: { lit: 'forge', lieu: 'salle', loin: { forge: 11, braise: 9, chaines: 24, grondement: 30 } }, trone: { lit: 'trone', lieu: 'salle', loin: { braise: 14, murmure: 24, grondement: 22, gemissement: 40 } }, faille: { lit: 'faille', lieu: 'neant', loin: { murmure: 18, givre: 22, grondement: 26 } },
};
const LIT_ZONE: Record<ZoneId, [jour: string, vent: string, lieu: Lieu]> = {
  hautebrise: ['prairie_jour', 'vent_haut', 'dehors'], valdore: ['prairie_jour', 'vent_doux', 'dehors'], ambrelune: ['foret_jour', 'vent_doux', 'foret'], fangebrume: ['marais', 'brume', 'foret'], cendrecarlate: ['canyon', 'vent_doux', 'canyon'], givrefer: ['neige', 'vent_haut', 'dehors'], obsidienne: ['volcan', 'cendres', 'canyon'],
};
const LOIN_JOUR: Record<ZoneId, Record<string, number>> = {
  hautebrise: { oiseau: 9, aigle: 40, rafale: 30 }, valdore: { oiseau: 6, corbeau: 38 }, ambrelune: { oiseau: 8, corbeau: 24, craquement: 40 }, fangebrume: { grenouille: 8, corbeau: 30, insecte: 16, craquement: 34 }, cendrecarlate: { aigle: 26, rafale: 20, insecte: 22 }, givrefer: { rafale: 17, givre: 34, corbeau: 45 }, obsidienne: { grondement: 24, braise: 13, eboulis: 30 },
};
const LOIN_NUIT: Record<ZoneId, Record<string, number>> = {
  hautebrise: { chouette: 20, loup: 60, rafale: 34 }, valdore: { chouette: 17, loup: 48 }, ambrelune: { chouette: 13, loup: 36, craquement: 30 }, fangebrume: { grenouille: 7, chouette: 28, gemissement: 60, murmure: 55 }, cendrecarlate: { loup: 50, rafale: 22, insecte: 14 }, givrefer: { loup: 24, rafale: 18, givre: 28 }, obsidienne: { grondement: 20, braise: 14, gemissement: 60 },
};
const RURAL: Record<string, number> = { ferme: 13, forge: 19, cloche: 95 };

/** Volume voulu (0..1) de chaque lit. Fonction pure. */
export function lits(r: Releve, out: Record<string, number> = {}): Record<string, number> {
  for (const k in out) out[k] = 0;
  if (r.sousEau) { out.sous_eau = 1; return out; }
  if (r.theme) { out[THEMES[r.theme].lit] = 1; return out; }
  const [jour, vent] = LIT_ZONE[r.zone], pluie = r.meteo === 'pluie' || r.meteo === 'orage' ? r.k : 0, tempete = r.meteo === 'blizzard' ? r.k : 0, sable = r.meteo === 'sable' ? r.k : 0, calme = 1 - 0.75 * Math.max(pluie, tempete, sable), haut = borne((r.altitude - 25) / 90), bas = 1 - haut, foret = r.zone === 'fangebrume' || r.zone === 'givrefer' || r.zone === 'obsidienne' || r.zone === 'cendrecarlate' ? 1 : 0;
  out[jour] = calme * bas * (foret ? 1 : 1 - r.nuit) * (1 - 0.6 * r.village); if (!foret || r.zone === 'cendrecarlate') out.nuit = Math.max(out.nuit ?? 0, calme * bas * r.nuit * (r.zone === 'cendrecarlate' ? 0.5 : 1));
  out[vent] = Math.max(out[vent] ?? 0, (0.45 + 0.55 * r.vent) * (1 - 0.8 * tempete)); if (haut) out.vent_haut = Math.max(out.vent_haut ?? 0, haut);
  if (r.village) out[r.capitale ? 'capitale' : 'village'] = r.village * (1 - 0.65 * r.nuit) * (1 - 0.6 * pluie) * bas;
  if (pluie) { out.pluie = pluie * (r.meteo === 'orage' ? 0.4 : 1); if (r.meteo === 'orage') out.pluie_forte = pluie; } if (tempete) out.tempete = tempete; if (sable) out.sable = sable;
  if (r.meteo === 'brume') out.brume = Math.max(out.brume ?? 0, r.k); if (r.meteo === 'cendres') out.cendres = Math.max(out.cendres ?? 0, r.k); if (r.meteo === 'aurore') out.aurore = r.k * r.nuit;
  if (r.eau) out[r.courante ? 'riviere' : 'rivage'] = r.eau * bas * calme; if (r.vol) out.vent_vol = borne((r.vitesse - 7) / 40) ** 1.2;
  return out;
}
/** Bruits lointains possibles et leur intervalle moyen (s). */
export function lointains(r: Releve): Record<string, number> { return r.sousEau ? {} : r.theme ? THEMES[r.theme].loin : r.village > 0.5 && r.nuit < 0.5 ? RURAL : r.k > 0.5 && r.meteo !== 'brume' && r.meteo !== 'nuages' && r.meteo !== 'clair' ? { rafale: 16 } : r.nuit > 0.5 ? LOIN_NUIT[r.zone] : LOIN_JOUR[r.zone]; }
export const acoustique = (r: Releve): Lieu => (r.sousEau ? 'eau' : r.theme ? THEMES[r.theme].lieu : r.village > 0.5 ? 'village' : LIT_ZONE[r.zone][2]);

interface Lit { src: AudioBufferSourceNode; gain: GainNode; voulu: number; vide: number }
export class Ambiance {
  private actifs = new Map<string, Lit>(); private tampons = new Map<string, AudioBuffer | null>(); private voulus: Record<string, number> = {}; private echeances = new Map<string, number>(); private ici: Point = { x: 0, y: 0, z: 0 };
  constructor(private m: Moteur) {}
  /** quatre fois par seconde */
  maj(r: Releve, p: Point) {
    const c = this.m.ctx, cat = this.m.cat; if (!c || !cat) return; const t = c.currentTime; lits(r, this.voulus);
    for (const nom in this.voulus) if (this.voulus[nom] > 0.01 && !this.actifs.has(nom)) this.ouvre(nom);
    for (const [nom, l] of this.actifs) {
      const v = this.voulus[nom] ?? 0; if (Math.abs(v - l.voulu) > 0.01) { l.voulu = v; l.gain.gain.setTargetAtTime(gain(cat.boucles[nom].vol) * v, t, nom === 'vent_vol' ? 0.25 : 1.1); }
      if (v > 0.01) l.vide = t; else if (t - l.vide > 6) { l.src.stop(); l.gain.disconnect(); this.actifs.delete(nom); this.tampons.delete(nom); }
    }
    this.m.place(acoustique(r)); if (r.combat) return;                                          // les bêtes se taisent pendant qu'on se bat
    const L = lointains(r); for (const nom in L) {
      const e = this.echeances.get(nom); if (e === undefined || e < t - 30) { this.echeances.set(nom, t + L[nom] * Math.random()); continue; } if (t < e) continue;
      const a = Math.random() * 6.283, d = 14 + 22 * Math.random(); this.ici.x = p.x + Math.cos(a) * d; this.ici.y = p.y + 4; this.ici.z = p.z + Math.sin(a) * d;
      this.m.joue('loin_' + nom, { pos: this.ici, vol: 4 - 5 * Math.random() }); this.echeances.set(nom, t + L[nom] * (0.5 + Math.random()));
    }
  }
  private ouvre(nom: string) {
    const f = this.m.cat!.boucles[nom], b = this.tampons.get(nom); if (!f || b === null) return; if (!b) { this.tampons.set(nom, null); void this.m.tampon(`boucles/${nom}.ogg`, 32000).then((x) => { if (x) this.tampons.set(nom, x); }); return; }
    const c = this.m.ctx!, src = c.createBufferSource(), g = c.createGain(); g.gain.value = 0; src.buffer = b; src.loop = true; src.loopStart = f.d; src.loopEnd = f.f; src.connect(g); g.connect(this.m.entrees.ambiance); src.start(0, f.d + Math.random() * (f.f - f.d)); this.actifs.set(nom, { src, gain: g, voulu: -1, vide: c.currentTime });
  }
  /** lits audibles, pour l'atelier et les essais */
  etat() { const o: Record<string, number> = {}; for (const [k, l] of this.actifs) o[k] = l.voulu; return o; }
}
