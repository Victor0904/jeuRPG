// Traduit la simulation en sons : chaque SimEvent, plus ce qui ne s'annonce pas (cris selon l'animation, battements d'ailes, pas des géants, cœur qui bat).
import type { Actor, Drop, MonsterDef, Rarity, School, SimEvent, Vec3, WeaponType } from '../sim/types';
import { registry } from '../sim/api';
import type { Sim } from '../sim/sim';
import type { DungeonTheme } from '../world/types';
import { borne, type Moteur, type Tenue } from './moteur.ts';

// ───────────── Correspondances (fonctions pures, vérifiées par tests/audio.test.ts)
export type Matiere = 'chair' | 'os' | 'pierre' | 'metal' | 'bois' | 'gelee' | 'carapace' | 'ether';
const MATIERE: Record<string, Matiere> = { gelee: 'gelee', insecte: 'carapace', araignee: 'carapace', sylve: 'bois', golem: 'pierre', esprit: 'ether', elementaire: 'ether', ver: 'gelee', convoi: 'bois' };
const BOSS_MATIERE: Record<string, Matiere> = { ossevain: 'os', tissombre: 'carapace', sylvain: 'bois', goulbrak: 'gelee', ymirok: 'pierre', vulkhar: 'metal', ignaroth: 'carapace', kharzul: 'chair' };
const OBJET: Record<string, Matiere> = { grolk_baril: 'bois', tissombre_oeuf: 'gelee', sylvain_pousse: 'bois', goulbrak_gelee: 'gelee', nymvara_reflet: 'ether', kharzul_obelisque: 'pierre', amenkhar_sarcophage: 'pierre', ymirok_brasero: 'metal', ignaroth_pilier: 'pierre' };
export function matiereDe(d: Pick<MonsterDef, 'id' | 'family'>): Matiere {
  if (d.id.startsWith('squelette')) return 'os'; if (d.id === 'mimic' || d.id === 'chariot') return 'bois'; if (d.id === 'chevalier_demon' || d.id === 'fam_colosse') return 'metal'; if (d.id === 'elementaire_givre' || d.id === 'givre_geant') return 'pierre'; if (d.id.startsWith('scarabee')) return 'carapace';
  return BOSS_MATIERE[d.id] ?? OBJET[d.id] ?? MATIERE[d.family] ?? 'chair';
}
/** famille de voix d'un monstre ; null : muet */
export function voixDe(d: Pick<MonsterDef, 'id' | 'family'>): string | null {
  if (d.family === 'objet' || d.family === 'convoi' || d.family === 'boss') return null; if (d.family === 'mort_vivant') return d.id.startsWith('squelette') ? 'squelette' : 'zombie';
  if (d.id.startsWith('imp') || d.id === 'fam_diablotin') return 'imp'; if (d.id === 'fam_colosse') return 'golem'; if (d.id === 'fam_loup') return 'loup'; return d.family === 'familier' ? null : d.family;
}
const LAME: Record<WeaponType, [souffle: string, touche: string]> = { epee: ['moyen', 'tranchant'], masse: ['moyen', 'contondant'], dague: ['leger', 'tranchant'], epee2m: ['lourd', 'tranchant'], hache2m: ['lourd', 'tranchant'], marteau2m: ['lourd', 'contondant'], lance: ['estoc', 'percant'], baton: ['moyen', 'contondant'], baguette: ['leger', 'contondant'], arc: ['leger', 'fleche'] };
export const armeDe = (w: WeaponType | undefined) => LAME[w ?? 'masse'];
export const PORTE: Record<DungeonTheme, 'porte_pierre' | 'grille' | 'porte_ouvre'> = { mine_cuivre: 'porte_ouvre', crypte: 'grille', mine_ambre: 'porte_ouvre', racines: 'porte_pierre', galeries: 'grille', temple: 'porte_pierre', carriere: 'porte_pierre', tombeau: 'porte_pierre', mine_glace: 'porte_ouvre', citadelle: 'porte_ouvre', forge: 'grille', trone: 'grille', faille: 'porte_pierre' };
export const casseDe = (asset: string) => (/Vase|urne|Pot/.test(asset) ? 'casse_ceramique' : /cristal/.test(asset) ? 'casse_cristal' : /cocon|champignon/.test(asset) ? 'vfx_spores' : /Barrel|Crate|canope|planche|bois/i.test(asset) ? 'casse_bois' : 'casse_pierre');
/** ce qu'on entend quand un objet de boss cède (œuf, baril, obélisque) */
export const DEBRIS: Record<Matiere, string> = { bois: 'casse_bois', pierre: 'casse_pierre', metal: 'casse_pierre', os: 'casse_pierre', carapace: 'casse_ceramique', ether: 'casse_cristal', gelee: 'mat_gelee', chair: 'mat_gelee' };
const STATUT: Record<string, string> = { brulure: 'brulure', gel: 'gel', transi: 'gel', fige: 'gel', etourdi: 'etourdi', rompu: '', poison: 'poison', plaie_infectee: 'poison', saignement: 'saignement', garrot: 'saignement', silence: 'silence', epine: 'poison' };
const RANG: Rarity[] = ['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'];
/** même son sous un autre nom d'effet : les noms propres à une vue ou à un boss retombent sur une signature existante */
const VFX: Record<string, string> = {
  morsure: 'crocs', ruee: 'dash', gelee: 'flaque', caillou: 'rocher', poussiere: 'fumee', dard: 'fleche', tournoie: 'tourbillon', impact_sol: 'fracas', vase: 'flaque', vortex: 'puits', eclair: 'foudre', foudre: 'foudre',
  tornade: 'souffle', cage: 'silence', soleil: 'pluie_feu', fleche_lourde: 'arc_lourd', trait: 'comete', boule: 'tir', ombre: 'tir', feu: 'tir', nature: 'tir', arcane: 'tir', givre: 'tir', glace: 'tir', sang: 'tir',
  dague: 'couteau', croc: 'crocs', geyser: 'eau', tentacule: 'langue', seve: 'racines', lame_forge: 'lave', gueule: 'crocs', trace_griffes: 'griffe', griffes_sol: 'griffe', impact_roche: 'rocher', caisse: 'rocher',
  eclat_gres: 'rocher', onde_terre: 'fissure', dalle: 'fissure', tremblement: 'fissure', fissure_glace: 'fissure', impact_lave: 'lave', fissure_lave: 'lave', lave_sol: 'lave', boule_feu: 'tir', embrasement: 'explosion',
  onde_feu: 'onde', onde_lune: 'onde', onde_soleil: 'onde', onde_glace: 'onde', tombe_glace: 'onde', glas: 'onde', souffle_givre: 'souffle', blizzard: 'souffle', nova_obsidienne: 'nova', impact_soleil: 'nova', jugement: 'nova',
  eclat_etoile: 'nova', jugement_soleil: 'colonne', rayon_dore: 'colonne', zenith: 'colonne', rayon_lune: 'rayon', puits_ombre: 'puits', puits_gravite: 'puits', echo_astral: 'puits', venin: 'poison', nuage: 'poison',
  spores_sol: 'spores', eclipse: 'suie', ombre_au_sol: 'suie', maree: 'vague', grande_maree: 'vague', bassin: 'eau', remous: 'eau', eclaboussure: 'eau', ecume: 'eau', lance_eau: 'eau', vanne: 'eau', sables: 'sable',
  toile_vibre: 'toile', fil: 'toile', marteau_vol: 'couteau', marteau_retour: 'couteau', harpon: 'couteau', epee_spectrale: 'couteau', racine: 'racines', feuille: 'racines', feuilles: 'racines', epines: 'racines',
  bandelette: 'bandelettes', passage_feu: 'souffle_feu', flammes: 'souffle_feu', brasier: 'souffle_feu', volcan: 'souffle_feu', bord_brulant: 'souffle_feu', feu_sol: 'souffle_feu', surchauffe: 'souffle_feu', loup_spectral: 'ame',
  loup_ombre: 'ame', dragon_ombre: 'ame', peur: 'ame', flamme_noire: 'ame', garde: 'bouclier', citadelle: 'bouclier', miroir: 'bouclier', invulnerable: 'bouclier', meneur: 'aura', enrage: 'aura', parfait: 'aura', etoile: 'comete',
  orbe: 'comete', boule_neige: 'tir', impact_glace: 'eclat', glace_sol: 'eclat', tourbillon: 'tourbillon', chaine: 'foudre',
};
/** nom du son d'un effet visuel, ou '' pour s'en remettre à l'école de magie */
export function effet(vfx: string | undefined, existe: (n: string) => boolean): string { if (!vfx) return ''; const v = VFX[vfx] ?? vfx; if (v === 'tir') return ''; if (v === 'dash' || v === 'tourbillon' || v === 'arc_lourd') return v; if (v === 'foudre') return 'impact_foudre'; return existe('vfx_' + v) ? 'vfx_' + v : ''; }
/** galop : instants des posers dans une foulée, selon l'allure (m/s) */
export const allure = (v: number): readonly number[] => (v > 9 ? [0, 0.085, 0.165] : v > 4.5 ? [0, 0.13] : [0]);
const BIOME: Record<string, string> = { prairie: 'herbe', automne: 'herbe', marais: 'boue', desert: 'sable', neige: 'neige', volcan: 'terre', montagne: 'pierre', plage: 'sable', ville: 'pierre' };
const SOL: Record<DungeonTheme, string> = { mine_cuivre: 'terre', crypte: 'pierre', mine_ambre: 'terre', racines: 'herbe', galeries: 'pierre', temple: 'pierre', carriere: 'sable', tombeau: 'sable', mine_glace: 'neige', citadelle: 'pierre', forge: 'metal', trone: 'pierre', faille: 'pierre' };
export function solDe(sim: Pick<Sim, 'dungeon' | 'world' | 'space'>, p: Vec3): string {
  if (sim.space.waterAt(p.x, p.z) > p.y + 0.06) return 'eau'; const D = sim.dungeon; if (D) return SOL[D.theme];
  const w = sim.world; if (w.terrainAt && w.heightAt(p.x, p.z) > w.terrainAt(p.x, p.z) + 0.12) return 'bois';
  let m = 0, b = 'prairie'; const B = w.biomeAt(p.x, p.z) as Record<string, number>; for (const k in B) if (B[k] > m) { m = B[k]; b = k; } return w.roadAt(p.x, p.z) > 0.5 && b !== 'neige' && b !== 'desert' ? (b === 'ville' ? 'pierre' : 'terre') : BIOME[b];
}

interface Memoire { seq: number; x: number; z: number; pas: number; aile: number; eveil: boolean }
const ATTAQUE = new Set(['attaque1', 'attaque2', 'attaque3', 'attaque4', 'lourde', 'saut_attaque', 'frappe_sol', 'balayage', 'morsure', 'souffle', 'queue', 'lance_sort', 'jette', 'art']);

export class Evenements {
  /** 0..1 : tension du moment, lue par la musique */
  tension = 0;
  private vus = new Map<number, Memoire>(); private tenues = new Map<number, { t: Tenue; debut: number; dur: number }>(); private zones = new Map<number, { t: Tenue; fin: number }>();
  private fleches = new Set<number>(); private attente: { a: number; nom: string; pos: Vec3 | null; zid: number; vol: number }[] = [];
  private coeur = 0; private aile = 0; private nage = 0; private balaye = 0; private loco = ''; private foulee = 0; private grogne = 20; private grand = -99; private butinRang = -1; private butinA = -99;
  constructor(private m: Moteur) {}
  /** lieu quitté : on oublie tout */
  oublie() { for (const t of this.tenues.values()) this.m.arrete(t.t); for (const z of this.zones.values()) this.m.arrete(z.t); this.tenues.clear(); this.zones.clear(); this.vus.clear(); this.attente.length = 0; this.fleches.clear(); this.loco = ''; }

  private def(a: Actor) { return registry.data.monsters[a.defId]; }
  /** cri d'un acteur : héros, monstre ou boss */
  crie(sim: Sim, a: Actor, quoi: 'alerte' | 'attaque' | 'douleur' | 'mort', vol = 0) {
    if (a.kind === 'joueur' || a.kind === 'echo') { if (quoi === 'alerte') return; const s = sim.state; this.m.joue(`voix_${s.sex}_${quoi === 'attaque' ? 'effort' : quoi}`, { h: s.race === 'orque' ? 0.84 : s.race === 'elfe' ? 1.05 : 1, vol }); return; }
    const d = this.def(a); if (!d) return; const taille = (a.rank === 'ultra' ? 0.8 : a.rank === 'elite' || a.rank === 'rare' ? 0.9 : 1) * (/petit/.test(a.defId) ? 1.3 : 1);
    if (a.kind === 'boss' || d.family === 'boss') { if (quoi !== 'douleur') this.m.joue(`boss_${a.defId}_${quoi === 'alerte' ? 'cri' : quoi}`, { pos: a.pos, vol }); return; }
    const v = voixDe(d); if (v) this.m.joue(`m_${v}_${quoi}`, { pos: a.pos, h: taille, vol: vol + (a.rank === 'normal' ? 0 : 3) });
  }
  private plus(sim: Sim, delai: number, nom: string, pos: Vec3 | null, zid = 0, vol = 0) { this.attente.push({ a: sim.time + delai, nom, pos, zid, vol }); }
  private ecole(e: 'tir' | 'impact', s: School, pos: Vec3, vol = 0) { this.m.joue(`${e}_${s}`, { pos, vol }); }

  recoit(e: SimEvent, sim: Sim) {
    const m = this.m, J = sim.player, A = (id: number) => sim.actors.get(id);
    switch (e.t) {
      case 'degats': {
        const a = A(e.src), v = A(e.dst); if (!v) return; const moi = e.dst === J.id, fait = e.src === J.id, dot = !e.ability && !e.heavy && !e.crit && !e.blocked, loin = fait || moi ? 0 : -6;
        if (e.blocked) { m.joue('blocage', { pos: e.pos }); return; } if (dot) { this.ecole('impact', e.school, e.pos, -13); return; }
        if (e.school === 'physique') {
          const w = fait ? armeDe(sim.state.equip.arme?.weapon)[1] : a && a.kind === 'monstre' ? (/loup|naga|reptile|lycan|araignee|insecte|bete/.test(this.def(a)?.family ?? '') ? 'tranchant' : 'contondant') : 'contondant';
          m.joue('touche_' + w, { pos: e.pos, vol: loin });
        } else this.ecole('impact', e.school, e.pos, loin - 3);
        const mat = moi || v.kind === 'joueur' ? (sim.state.equip.torse?.armor === 'plaques' ? 'metal' : 'chair') : this.def(v) ? matiereDe(this.def(v)) : 'chair'; m.joue('mat_' + mat, { pos: e.pos, vol: loin + (e.school === 'physique' ? 0 : -6) });
        if (e.crit) m.joue('critique', { pos: e.pos, vol: loin }); if (e.heavy) m.joue('coup_massif', { pos: e.pos, vol: loin });
        if (moi) { if (e.absorbed && v.shield <= 0) m.joue('bouclier_brise', { pos: e.pos }); if (e.amount > v.maxHp * 0.06) this.crie(sim, v, 'douleur'); if (e.amount > v.maxHp * 0.25) m.attenue('musique', 5, 0.35); }
        else if (!v.dead && (e.crit || e.heavy || Math.random() < 0.22)) this.crie(sim, v, 'douleur', loin);
        return;
      }
      case 'soin': if (e.src === J.id && e.dst === J.id && e.amount >= J.maxHp) m.joue('autel'); else if (e.amount > 0 && (e.dst === J.id || e.src === J.id) && e.amount > J.maxHp * 0.03) m.joue('vfx_soin', { pos: A(e.dst)?.pos, vol: -3 }); return;
      case 'evite': if (e.how === 'parade') return; if (e.how === 'immunise') m.joue('mat_ether', { pos: e.pos }); else if (!e.perfect) m.joue('esquive', { pos: e.pos }); return;
      case 'parade': m.joue('parade', { pos: A(e.id)?.pos }); if (e.id === J.id) m.attenue(['musique', 'ambiance'], 7, 0.25, 0.6); return;
      case 'esquive_parfaite': m.joue('esquive_parfaite'); m.attenue(['musique', 'ambiance'], 9, 0.45, 0.8); return;
      case 'rompu': { const a = A(e.id); if (e.id === J.id) m.joue('garde_rompue_joueur'); else { m.joue('rupture', { pos: a?.pos }); m.attenue(['musique', 'ambiance'], 8, 0.5); } return; }
      case 'ralenti': m.ralenti(e.dur, e.scale); return;
      case 'mort': { const a = A(e.id); this.arreteTenue(e.id); if (!a || a.kind === 'joueur') return; this.crie(sim, a, 'mort'); const d = this.def(a); if (d && (d.inerte || a.rank !== 'normal' || a.height > 2.6)) m.joue(d.inerte ? DEBRIS[matiereDe(d)] : 'impact_sol', { pos: a.pos, delai: d.inerte ? 0 : 0.45, vol: -3 }); return; }

      case 'incante': { const a = A(e.id); if (!a || e.dur < 0.25) return; this.arreteTenue(e.id); const t = m.tient('incante_' + (a.cast?.ability.school ?? 'arcane'), { pos: a.pos, monte: Math.min(0.8, e.dur) }); if (t) this.tenues.set(e.id, { t, debut: sim.time, dur: e.dur }); return; }
      case 'incante_fin': this.arreteTenue(e.id); return;
      case 'capacite': {
        const a = A(e.id), act = e.action, v = effet(e.vfx, (n) => m.existe(n)); if (!a) return;
        if (act.t === 'coup') {
          const w = a.id === J.id && e.school !== 'arcane' ? armeDe(sim.state.equip.arme?.weapon)[0] : a.height > 2.6 ? 'lourd' : 'moyen', lourd = a.anim.tag === 'lourde' || a.anim.tag === 'saut_attaque';
          m.joue('coup_' + (lourd && w !== 'estoc' ? 'lourd' : w), { pos: e.pos }); if (v) m.joue(v, { pos: e.pos }); else if (e.school !== 'physique') this.ecole('tir', e.school, e.pos, -5);
          if (a.id === J.id && (lourd || Math.random() < 0.22)) this.crie(sim, a, 'attaque');
        } else if (act.t === 'elan') m.joue(v || 'dash', { pos: e.pos }); else if (act.t === 'invoque') m.joue(v || 'vfx_invocation', { pos: e.pos });
        else if (act.t === 'soi') { const soin = act.effects.some((x) => x.t === 'soin'); m.joue(v || (act.effects.some((x) => x.t === 'bouclier') ? 'bouclier_pose' : soin ? 'vfx_soin' : 'vfx_aura'), { pos: e.pos }); }
        else if (v) m.joue(v, { pos: e.pos }); else this.ecole('tir', e.school, e.pos);
        return;
      }
      case 'projectile': { const a = A(e.src), moi = e.src === J.id, v = effet(e.vfx, (n) => m.existe(n)); if (v === 'vfx_fleche') { m.joue('arc_tir', { pos: e.pos, vol: moi ? 0 : -4 }); if (!moi) this.fleches.add(e.pid); } else if (v) m.joue(v, { pos: e.pos, vol: moi ? 0 : -4 }); else this.ecole('tir', e.school, e.pos, moi ? 0 : -4); if (a && !moi && Math.random() < 0.15) this.crie(sim, a, 'attaque'); return; }
      case 'projectile_fin': if (this.fleches.delete(e.pid) && !e.hit && m.distance(e.pos) < 7) m.joue('fleche_siffle', { pos: e.pos }); return;
      case 'telegraphe': {
        const d = m.distance(e.pos); if (e.kind === 'parade') { if (d < 22) { if (e.delay > 0.75) m.joue('tele_esquive', { pos: e.pos, vol: -5 }); this.plus(sim, Math.max(0, e.delay - 0.42), 'tele_parade', { ...e.pos }, e.zid); } }          // la cloche tombe juste avant l'instant où il faut parer
        else if (e.kind === 'esquive') { if (d < 26 && e.delay > 0.35) m.joue('tele_esquive', { pos: e.pos }); } else if (d < 60) m.joue('tele_' + e.kind, { pos: e.pos });
        return;
      }
      case 'zone': {
        this.attente = this.attente.filter((x) => x.zid !== e.zid); const v = effet(e.vfx, (n) => m.existe(n)); if (v) m.joue(v, { pos: e.pos }); else this.ecole('impact', e.school, e.pos);
        const R = e.shape.k === 'cercle' ? e.shape.r : 0; if (R > 5 && e.dur < 0.5) m.joue('impact_sol', { pos: e.pos, vol: -4 });
        if (e.dur > 1.5 && this.zones.size < 4) { const t = m.tient('incante_' + (e.school === 'physique' ? 'nature' : e.school), { pos: { ...e.pos }, vol: -3, monte: 0.5 }); if (t) this.zones.set(e.zid, { t, fin: sim.time + e.dur }); }
        return;
      }
      case 'zone_fin': { this.attente = this.attente.filter((x) => x.zid !== e.zid); const z = this.zones.get(e.zid); if (z) { m.arrete(z.t, 0.5); this.zones.delete(e.zid); } return; }
      case 'eclair': { const v = effet(e.vfx, (n) => m.existe(n)); if (v) m.joue(v, { pos: e.from, vol: -4 }); else this.ecole('tir', e.school, e.from, -2); return; }
      case 'statut': { if (!e.on) return; const a = A(e.id); if (!a) return; if (e.status === 'bouclier') m.joue('bouclier_pose', { pos: a.pos }); else if (STATUT[e.status]) m.joue('statut_' + STATUT[e.status], { pos: a.pos }); return; }
      case 'invocation': { const a = A(e.id); if (a) { m.joue('vfx_fumee', { pos: a.pos, vol: -2 }); this.crie(sim, a, 'alerte', -4); } return; }
      case 'disparait': { const a = A(e.id); this.arreteTenue(e.id); if (a) m.joue('vfx_fumee', { pos: a.pos, vol: -4 }); return; }

      case 'roulade': { const a = A(e.id); m.joue('roulade', { pos: a?.pos }); if (e.id === J.id) this.equipement(sim, 6); return; }
      case 'dash': m.joue('dash', { pos: A(e.id)?.pos }); return;
      case 'saut': m.joue('saut', { pos: A(e.id)?.pos }); if (e.id === J.id && Math.random() < 0.3) this.crie(sim, J, 'attaque', -5); return;
      case 'atterrit': { const a = A(e.id); if (!a) return; const f = borne((e.force - 4) / 14); m.joue('saut_fin_' + solDe(sim, a.pos), { pos: a.pos, vol: -9 + 9 * f }); if (e.force > 18) { m.joue('chute_dure', { pos: a.pos }); this.crie(sim, a, 'douleur'); } if (e.id === J.id) this.equipement(sim, 3); return; }
      case 'pas': return this.pas(sim, A(e.id));
      case 'monture': { if (e.mount === 'cheval') { m.joue('siffle_monture'); m.joue('selle', { delai: 0.25 }); m.joue('cheval_hennit', { delai: 0.45, vol: -4 }); } else if (e.mount === 'dragon') { m.joue('siffle_monture'); m.joue('dragon_cri', { pos: A(e.id)?.pos, delai: 0.35, vol: -3 }); } else m.joue('selle'); return; }

      case 'rencontre': { const a = A(e.id); if (!a || m.distance(a.pos) > 60) return; this.crie(sim, a, 'alerte', 3); if (e.rank === 'normal' || e.rank === 'boss' || sim.time - this.grand < 7) return; this.grand = sim.time; m.joue(e.rank === 'ultra' ? 'ultra_apparait' : e.rank === 'rare' ? 'rare_apparait' : 'elite', { vol: e.rank === 'elite' && sim.dungeon ? -7 : 0 }); return; }
      case 'boss_debut': { const a = A(e.id); m.attenue(['musique', 'ambiance'], 12, 2.2, 1.5); m.joue('boss_debut'); if (a) this.plus(sim, 0.9, `boss_${a.defId}_cri`, a.pos); return; }
      case 'phase': { const a = A(e.id); if (!a) return; m.joue('annonce_danger'); m.joue(`boss_${a.defId}_cri`, { pos: a.pos, delai: 0.25 }); return; }
      case 'boss_fin': if (e.win) { m.attenue('musique', 30, 5.5, 3); this.plus(sim, 1.1, 'boss_fin', null); } return;
      case 'butin': return this.butin(e.drop);
      case 'ramasse': { const r = RANG.indexOf(e.drop.item?.rarity ?? 'commun'); m.joue(e.drop.quest ? 'recolte' : r >= 4 ? 'ramasse_legendaire' : r >= 2 ? 'ramasse_rare' : 'ramasse'); return; }
      case 'or': m.joue(e.amount > 120 + 25 * J.level ? 'or_beaucoup' : 'or'); return;
      case 'niveau': m.joue('niveau'); m.attenue(['musique', 'ambiance'], 14, 3, 1.5); return;
      case 'sort_debloque': m.joue('sort_debloque', { delai: 1.6 }); return;
      case 'quete': if (e.state !== 'progres') m.attenue('musique', 7, e.state === 'rendue' ? 2.4 : 1.4); m.joue('quete_' + e.state); return;
      case 'zone_entre': m.joue('zone_entre'); return;
      case 'lieu': if (e.first) { m.joue('decouverte'); m.attenue('musique', 7, 3); } return;
      case 'annonce': if (e.tone === 'legende') { if (this.m.ctx!.currentTime - this.butinA > 3) m.joue('haut_fait'); } else m.joue('annonce_' + e.tone); return;
      case 'refus': m.joue('ui_refus', { vol: -4 }); return;
      case 'joueur_mort': this.crie(sim, J, 'mort'); m.joue('mort_heros', { delai: 0.35 }); m.attenue(['musique', 'ambiance', 'effets'], 14, 4, 2); return;
      case 'reapparait': m.joue('reapparait'); return;
      case 'casse': m.joue(casseDe(e.asset), { pos: e.pos }); return;
      case 'foudre': { const d = m.distance(e.pos); if (d < 75) { m.joue('foudre_proche', { pos: e.pos }); m.attenue('musique', 5, 0.5); } else this.plus(sim, Math.min(3, d / 340), 'tonnerre_loin', null, 0, 4 - d / 40); return; }
      case 'coffre': { const c = sim.dungeon?.chests.find((x) => x.id === e.id); m.joue(c?.big || e.id.startsWith('evenement') ? 'coffre_riche' : 'coffre', { pos: e.pos }); return; }
      case 'porte': { const d = sim.dungeon?.doors.find((x) => x.id === e.id); if (!d) return; const l = d.opensOn === 'levier' ? 0.35 : 0; if (l) m.joue('levier'); m.joue(e.open ? PORTE[sim.dungeon!.theme] : 'porte_ferme', { pos: { x: d.x, y: J.pos.y + 1.5, z: d.z }, delai: l }); return; }
    }
  }

  /** Plusieurs objets tombent ensemble : on entend le plus précieux, et il a la scène pour lui. */
  private butin(d: Drop) {
    const m = this.m, t = m.ctx?.currentTime ?? 0; if (!d.item) { if (d.gold) m.joue('vfx_pieces', { pos: d.pos, vol: -4 }); else m.joue('butin_commun', { pos: d.pos }); return; }
    const r = RANG.indexOf(d.item.rarity), libre = t - this.butinA > (this.butinRang >= 4 ? 4 : this.butinRang === 3 ? 1.6 : 0.5); if (!libre && r <= this.butinRang) { if (r < 2) m.joue('butin_commun', { pos: d.pos, vol: -4 }); return; }
    if (r >= 1) { this.butinRang = r; this.butinA = t; } if (r >= 4) { m.attenue(['musique', 'ambiance'], 18, r === 5 ? 5.5 : 4.2, 2.5); m.attenue(['effets', 'voix'], 7, 3, 1.2); } else if (r === 3) m.attenue('musique', 8, 1.8);
    m.joue('butin_' + d.item.rarity, r < 2 ? { pos: d.pos } : undefined);
  }
  private equipement(sim: Sim, vol: number) { this.m.joue('armure_' + (sim.state.equip.torse?.armor ?? 'tissu'), { vol }); }
  private pas(sim: Sim, a?: Actor) {
    if (!a) return; const m = this.m, sol = solDe(sim, a.pos);
    if (a.loco === 'dragon_sol') { m.joue('dragon_pas', { pos: a.pos }); return; }
    if (a.loco === 'cheval') {
      const v = Math.hypot(a.vel.x, a.vel.z), T = allure(v); if (T.length === 3 && this.foulee++ % 2) return;                                                                     // au galop, une foulée couvre deux « pas » de la simulation
      const s = sol === 'pierre' || sol === 'bois' || sol === 'metal' ? 'dur' : sol === 'neige' || sol === 'sable' ? 'neige' : 'mou'; for (const t of T) m.joue('sabot_' + s, { pos: a.pos, delai: t, vol: t ? -2 : 0 });
      if (sol === 'eau') m.joue('pas_eau', { pos: a.pos }); if (Math.random() < 0.02) m.joue('cheval_souffle', { pos: a.pos }); return;
    }
    const f = a.loco === 'marche' ? -7 : a.loco === 'sprint' ? 2 : 0; m.joue('pas_' + sol, { pos: a.pos, vol: f }); if (f >= 0) this.equipement(sim, f);
  }
  private arreteTenue(id: number) { const t = this.tenues.get(id); if (t) { this.m.arrete(t.t); this.tenues.delete(id); } }

  /** À chaque image. */
  maj(dt: number, sim: Sim) {
    const m = this.m, J = sim.player, now = sim.time;
    for (let i = this.attente.length - 1; i >= 0; i--) { const x = this.attente[i]; if (now < x.a) continue; this.attente.splice(i, 1); m.joue(x.nom, x.pos ? { pos: x.pos, vol: x.vol } : { vol: x.vol }); }
    for (const [id, t] of this.tenues) { const k = borne((now - t.debut) / t.dur); if (now > t.debut + t.dur + 1 || !sim.actors.has(id)) this.arreteTenue(id); else m.module(t.t, 0.35 + 0.65 * k, 0.9 + 0.35 * k * k); }
    for (const [id, z] of this.zones) if (now > z.fin) { m.arrete(z.t, 0.6); this.zones.delete(id); }
    if (sim.paused || J.dead) return;
    // monture ailée : envol, battements au rythme de l'effort, atterrissage
    if (J.loco !== this.loco) { if (J.loco === 'dragon_vol') { m.joue('dragon_envol', { pos: J.pos }); this.aile = 0.9; } else if (this.loco === 'dragon_vol' && J.loco === 'dragon_sol') m.joue('dragon_pose', { pos: J.pos }); this.loco = J.loco; }
    if (J.loco === 'dragon_vol') { const v = Math.hypot(J.vel.x, J.vel.z), effort = borne(0.45 + J.vel.y / 14 - v / 90); this.aile -= dt * (0.25 + effort); if (this.aile <= 0) { this.aile = 0.72; m.joue('aile', { pos: J.pos, vol: -6 + 6 * effort, h: 0.92 + 0.12 * effort }); } if ((this.grogne -= dt) < 0) { this.grogne = 22 + 25 * Math.random(); m.joue(Math.random() < 0.3 ? 'dragon_cri' : 'dragon_grogne', { pos: J.pos, vol: -4 }); } }
    if (J.loco === 'nage' && (this.nage -= dt * Math.min(1, Math.hypot(J.vel.x, J.vel.z) / 2)) < 0) { this.nage = 0.85; m.joue('nage', { pos: J.pos }); }
    if (J.hp < J.maxHp * 0.25 && (this.coeur -= dt) < 0) { this.coeur = 0.65 + 1.6 * (J.hp / J.maxHp); m.joue('peu_de_vie', { vol: 3 - 16 * (J.hp / J.maxHp) }); }
    if ((this.balaye -= dt) > 0) return; const pas = 0.09 - this.balaye; this.balaye = 0.09;

    // tour des acteurs proches, onze fois par seconde : éveil, attaques, rugissements, pas lourds ; et tension pour la musique
    let nb = 0, fort = 0;
    for (const a of sim.actors.values()) {
      if (a === J || a.kind === 'pnj' || a.kind === 'echo' || Math.abs(a.pos.x - J.pos.x) > 60 || Math.abs(a.pos.z - J.pos.z) > 60) continue; let v = this.vus.get(a.id); if (!v) this.vus.set(a.id, (v = { seq: a.anim.seq, x: a.pos.x, z: a.pos.z, pas: 0, aile: Math.random(), eveil: a.combatUntil > now }));
      if (a.dead) continue; const combat = a.combatUntil > now && a.faction === 'ennemi'; if (combat) { nb++; fort = Math.max(fort, a.rank === 'boss' ? 1 : a.rank === 'ultra' ? 0.9 : a.rank === 'rare' ? 0.6 : a.rank === 'elite' ? 0.45 : 0); }
      if (combat && !v.eveil) this.crie(sim, a, 'alerte'); v.eveil = combat;
      if (a.anim.seq !== v.seq) { v.seq = a.anim.seq; const t = a.anim.tag; if (t === 'rugit' || t === 'cri') this.crie(sim, a, 'alerte'); else if (ATTAQUE.has(t) && Math.random() < (a.kind === 'boss' ? 0.55 : 0.4)) this.crie(sim, a, 'attaque'); }
      const H = a.height, dx = a.pos.x - v.x, dz = a.pos.z - v.z, d = Math.hypot(dx, dz); v.x = a.pos.x; v.z = a.pos.z; if (this.def(a)?.flying && a.kind !== 'boss') { if ((v.aile -= pas) < 0) { v.aile = 0.5 + 0.4 * Math.random(); if (voixDe(this.def(a)) === 'bete' || voixDe(this.def(a)) === 'imp') m.joue('aile_petite', { pos: a.pos }); } continue; } if (H < 2.7 || !a.onGround || d > 6) continue; v.pas += d; if (v.pas > H * 0.62) { v.pas = 0; m.joue('pas_geant', { pos: a.pos, vol: borne((H - 3) / 3, 0, 1) * 5 - 5, h: 1.15 - 0.05 * Math.min(6, H - 2.7) }); }
    }
    if (this.vus.size > 400) for (const id of this.vus.keys()) if (!sim.actors.has(id)) this.vus.delete(id);
    const vise = borne(Math.max(fort, (nb - 2) * 0.14) + (J.hp < J.maxHp * 0.35 && nb ? 0.3 : 0)); this.tension += (vise - this.tension) * Math.min(1, pas * (vise > this.tension ? 2.5 : 0.5));
  }
}
