// Équilibrage des classes : la vraie simulation, un robot qui joue la rotation de chaque branche, des mannequins qui encaissent.
//   npx tsx tools/equilibre.ts                      tableau complet, écrit docs/EQUILIBRE.md
//   npx tsx tools/equilibre.ts guerrier             une classe, à l'écran
//   npx tsx tools/equilibre.ts guerrier 0 30 1      une branche, un niveau, n cibles : détail par source
//   npx tsx tools/equilibre.ts barres [classe] [niveau] [cibles]   cherche les quatre meilleurs sorts de chaque branche
//   npx tsx tools/equilibre.ts armes                chaque arme de chaque classe au niveau 30
//   npx tsx tools/equilibre.ts terrain [classe] [niveau]   vraies meutes, robot joueur : secondes par meute, vie perdue, morts (avec un niveau : détail par source)
import { writeFileSync } from 'node:fs';
import { registry } from '../src/sim/api';
import '../src/sim/specials';
import '../src/sim/index';
import { gearPower, heroHp, power, REF_DPS, refDps } from '../src/sim/curves';
import { yawTo } from '../src/sim/math';
import { Sim } from '../src/sim/sim';
import type { Act } from '../src/sim/stats';
import type { ActionSlot, ArmorType, ClassId, Intent, Item, MonsterDef, PlayerState, WeaponType, ZoneId } from '../src/sim/types';
import { CLASSES } from '../src/data/classes';
import { WEAPONS } from '../src/data/weapons';
import { Rng } from '../src/sim/rng';
import { mondePlat } from '../tests/noyau-banc';

const IA = registry.systems.filter(s => s.name === 'ia');
registry.systems = registry.systems.filter(s => s.name === 'classes');   // ni météo, ni apparitions, ni quêtes : on mesure les classes seules

// ───────────── Mannequin : face au joueur, frappe toutes les 2 s, se tourne avec un temps de retard
const mannequin: MonsterDef = { id: 'mannequin', name: 'Mannequin', family: 'test', model: '', scale: 1, radius: 0.8, height: 2.2, hp: 1, dmg: 1, speed: 0, ai: 'melee', aggro: 0, abilities: [], xp: 0, loot: '', codex: '' };
registry.data.monsters.mannequin = mannequin;
const COUP = { id: 'mannequin_coup', name: '', desc: '', icon: '', school: 'physique' as const, level: 1, cd: 0, lock: 0, range: 0, target: 'aucune' as const, anim: 'attaque1' as const, actions: [] };

// ───────────── Constructions : talents de la branche d'abord, clé de voûte dès que possible, puis une seconde branche
type Cond = (s: Sim, t: Act, n: number) => boolean;
interface Branche { barres: Record<10 | 20 | 30, string[]>; avec: 0 | 1 | 2; arme?: WeaponType; loin?: number }
const cumul = (a: Act, id: string) => a.statuses.find(x => x.def.id === id)?.stacks ?? 0;
const reste = (s: Sim, a: Act, id: string) => (a.statuses.find(x => x.def.id === id)?.until ?? 0) - s.time;
const vie = (t: Act) => t.hp / t.maxHp;
const pret = (s: Sim, id: string) => { if (!s.state.bar.includes(id)) return false; const c = s.player.cds.get(id); return !c || c.charges > 0 || c.ready <= s.time; };

/** foule : la barre qu'on prend contre un groupe */
const JEU: Record<ClassId, { arme: WeaponType; loin: number; foule: Branche['barres']; branches: [Branche, Branche, Branche]; ordre: [string, Cond?][] }> = {
  guerrier: { arme: 'epee', loin: 0.8,
    foule: { 10: ['gue_balafre', 'gue_ronde', 'gue_ost', 'gue_brise'], 20: ['gue_balafre', 'gue_curee', 'gue_ost', 'gue_brise'], 30: ['gue_balafre', 'gue_curee', 'gue_ost', 'gue_brise'] },
    branches: [
      { avec: 2, barres: { 10: ['gue_balafre', 'gue_ronde', 'gue_ost', 'gue_brise'], 20: ['gue_balafre', 'gue_curee', 'gue_ost', 'gue_brise'], 30: ['gue_balafre', 'gue_curee', 'gue_chute', 'gue_brise'] } },
      { avec: 0, barres: { 10: ['gue_balafre', 'gue_muraille', 'gue_ost', 'gue_brise'], 20: ['gue_balafre', 'gue_muraille', 'gue_ost', 'gue_brise'], 30: ['gue_balafre', 'gue_muraille', 'gue_ost', 'gue_brise'] } },
      { avec: 0, barres: { 10: ['gue_balafre', 'gue_belier', 'gue_ost', 'gue_brise'], 20: ['gue_balafre', 'gue_belier', 'gue_chute', 'gue_brise'], 30: ['gue_balafre', 'gue_belier', 'gue_chute', 'gue_brise'] } },
    ],
    ordre: [['ult'], ['gue_ost', (s) => s.player.res < 80], ['gue_muraille'], ['gue_brise'], ['gue_belier', (s) => s.player.res < 85], ['gue_chute'], ['gue_curee', (s, t) => vie(t) < 0.35 || s.player.res > 45], ['art'],
      ['gue_ronde', (_s, t, n) => cumul(t, 'saignement') >= 4 || n > 1], ['gue_balafre']] },
  voleur: { arme: 'dague', loin: 0.7,
    foule: { 10: ['vol_orgue', 'vol_fiole', 'vol_ronde', 'vol_pas'], 20: ['vol_orgue', 'vol_fiole', 'vol_ronde', 'vol_pas'], 30: ['vol_orgue', 'vol_fiole', 'vol_ronde', 'vol_contrat'] },
    branches: [
      { avec: 1, barres: { 10: ['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_pas'], 20: ['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_contrat'], 30: ['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_contrat'] } },
      { avec: 2, barres: { 10: ['vol_surin', 'vol_orgue', 'vol_pas', 'vol_rideau'], 20: ['vol_surin', 'vol_orgue', 'vol_pas', 'vol_contrat'], 30: ['vol_surin', 'vol_orgue', 'vol_pas', 'vol_contrat'] } },
      { avec: 1, barres: { 10: ['vol_surin', 'vol_orgue', 'vol_pas', 'vol_fiole'], 20: ['vol_surin', 'vol_orgue', 'vol_sangfroid', 'vol_pas'], 30: ['vol_surin', 'vol_orgue', 'vol_sangfroid', 'vol_pas'] } },
    ],
    ordre: [['vol_contrat'], ['ult', (s) => s.player.res2 <= 2], ['vol_sangfroid', (s) => s.player.res2 <= 2], ['vol_rideau', (s) => s.player.res2 >= 4], ['vol_fiole', (s, t) => cumul(t, 'poison') < 4],
      ['vol_fil', (s, t) => s.player.res2 >= 4 && reste(s, t, 'garrot') < 1], ['vol_orgue', (s) => s.player.res2 >= 5], ['vol_pas', (s) => s.player.res2 <= 4], ['art'], ['vol_ronde', (_s, _t, n) => n > 1], ['vol_surin']] },
  magicien: { arme: 'baton', loin: 12,
    foule: { 10: ['mag_brandon', 'mag_tisons', 'mag_puits', 'mag_echarde'], 20: ['mag_brandon', 'mag_tisons', 'mag_puits', 'mag_resonance'], 30: ['mag_brandon', 'mag_tisons', 'mag_puits', 'mag_resonance'] },
    branches: [
      { avec: 2, barres: { 10: ['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_puits'], 20: ['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_resonance'], 30: ['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_resonance'] } },
      { avec: 2, loin: 4, barres: { 10: ['mag_echarde', 'mag_couronne', 'mag_brandon', 'mag_puits'], 20: ['mag_echarde', 'mag_couronne', 'mag_brandon', 'mag_manteau'], 30: ['mag_echarde', 'mag_puits', 'mag_brandon', 'mag_manteau'] } },
      { avec: 0, barres: { 10: ['mag_echarde', 'mag_puits', 'mag_brandon', 'mag_saut'], 20: ['mag_echarde', 'mag_puits', 'mag_brandon', 'mag_resonance'], 30: ['mag_echarde', 'mag_puits', 'mag_brandon', 'mag_resonance'] } },
    ],
    ordre: [['mag_resonance', (s) => s.player.res < 60], ['ult'], ['mag_manteau'], ['mag_tisons'], ['mag_puits'], ['mag_rayon'], ['mag_couronne', (s, t) => s.dist(s.player, t) < 5.5], ['mag_echarde'], ['mag_saut', (s, t) => s.dist(s.player, t) < 3], ['art'],
      ['mag_brandon']] },
  demoniste: { arme: 'baton', loin: 12,
    foule: { 10: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_pacte'], 20: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'], 30: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'] },
    branches: [
      { avec: 2, barres: { 10: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_soif'], 20: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'], 30: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'] } },
      { avec: 2, barres: { 10: ['dem_lepre', 'dem_trait', 'dem_pacte', 'dem_comete'], 20: ['dem_lepre', 'dem_trait', 'dem_pacte', 'dem_comete'], 30: ['dem_lepre', 'dem_trait', 'dem_pacte', 'dem_comete'] } },
      { avec: 0, loin: 3.5, barres: { 10: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_pacte'], 20: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'], 30: ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime'] } },
    ],
    ordre: [['dem_pacte', (s) => ![...s.actors.values()].some(f => f.defId === 'fam_diablotin' && !f.dead)], ['ult'], ['dem_dime', (s) => s.player.res2 <= 2], ['dem_contagion', (s, t, n) => n > 1 || reste(s, t, 'lepre') < 2], ['dem_lepre', (s, t) => reste(s, t, 'lepre') < 1.5], ['dem_cercle', (s, t) => s.dist(s.player, t) < 5],
      ['dem_comete'], ['art'], ['dem_soif'], ['dem_trait']] },
  pretre: { arme: 'baton', loin: 12,
    foule: { 10: ['pre_semonce', 'pre_verdict', 'pre_psaume', 'pre_dalle'], 20: ['pre_semonce', 'pre_verdict', 'pre_dalle', 'pre_miroir'], 30: ['pre_semonce', 'pre_verdict', 'pre_dalle', 'pre_miroir'] },
    branches: [
      { avec: 1, barres: { 10: ['pre_semonce', 'pre_verdict', 'pre_psaume', 'pre_dalle'], 20: ['pre_semonce', 'pre_verdict', 'pre_hampe', 'pre_miroir'], 30: ['pre_semonce', 'pre_verdict', 'pre_hampe', 'pre_miroir'] } },
      { avec: 0, arme: 'masse', barres: { 10: ['pre_semonce', 'pre_verdict', 'pre_voeu', 'pre_dalle'], 20: ['pre_semonce', 'pre_verdict', 'pre_voeu', 'pre_dalle'], 30: ['pre_semonce', 'pre_verdict', 'pre_voeu', 'pre_miroir'] } },
      { avec: 0, barres: { 10: ['pre_semonce', 'pre_verdict', 'pre_psaume', 'pre_onction'], 20: ['pre_semonce', 'pre_verdict', 'pre_psaume', 'pre_miroir'], 30: ['pre_semonce', 'pre_verdict', 'pre_psaume', 'pre_miroir'] } },
    ],
    ordre: [['pre_miroir', (s) => s.player.res2 <= 2], ['ult'], ['pre_voeu'], ['pre_psaume', (s, t) => reste(s, t, 'psaume') < 1], ['pre_verdict', (s) => s.player.res2 >= 5], ['pre_dalle', (s, t) => s.dist(s.player, t) < 5], ['pre_hampe'], ['pre_cloitre'], ['art'], ['pre_semonce']] },
  sylvarque: { arme: 'arc', loin: 13,
    foule: { 10: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_racine'], 20: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_meute'], 30: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_meute'] },
    branches: [
      { avec: 1, barres: { 10: ['syl_trait', 'syl_loup', 'syl_racine', 'syl_ronces'], 20: ['syl_trait', 'syl_loup', 'syl_racine', 'syl_oeil'], 30: ['syl_trait', 'syl_loup', 'syl_racine', 'syl_oeil'] } },
      { avec: 0, barres: { 10: ['syl_trait', 'syl_loup', 'syl_racine', 'syl_ronces'], 20: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_meute'], 30: ['syl_trait', 'syl_loup', 'syl_meute', 'syl_oeil'] } },
      { avec: 1, arme: 'lance', barres: { 10: ['syl_trait', 'syl_loup', 'syl_racine', 'syl_ronces'], 20: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_racine'], 30: ['syl_trait', 'syl_loup', 'syl_ronces', 'syl_meute'] } },
    ],
    ordre: [['syl_loup', (s) => ![...s.actors.values()].some(f => f.defId === 'fam_loup' && !f.dead && !f.ai.passager)], ['syl_oeil'], ['ult'], ['syl_meute'], ['syl_ronces'], ['syl_racine'], ['syl_volee', (s, t, n) => n > 1 || s.dist(s.player, t) < 4], ['art'], ['syl_trait']] },
  forgerune: { arme: 'marteau2m', loin: 0.8,
    foule: { 10: ['for_frappe', 'for_rune', 'for_lingot', 'for_enclume'], 20: ['for_frappe', 'for_lingot', 'for_enclume', 'for_ancrage'], 30: ['for_frappe', 'for_lingot', 'for_enclume', 'for_ancrage'] },
    branches: [
      { avec: 1, barres: { 10: ['for_frappe', 'for_trempe', 'for_rune', 'for_lingot'], 20: ['for_frappe', 'for_souffle', 'for_rune', 'for_lingot'], 30: ['for_frappe', 'for_souffle', 'for_rune', 'for_lingot'] } },
      { avec: 0, barres: { 10: ['for_frappe', 'for_lingot', 'for_rune', 'for_enclume'], 20: ['for_frappe', 'for_lingot', 'for_rune', 'for_ancrage'], 30: ['for_frappe', 'for_lingot', 'for_rune', 'for_ancrage'] } },
      { avec: 1, barres: { 10: ['for_frappe', 'for_rune', 'for_fonte', 'for_enclume'], 20: ['for_frappe', 'for_rune', 'for_fonte', 'for_enclume'], 30: ['for_frappe', 'for_rune', 'for_fonte', 'for_enclume'] } },
    ],
    ordre: [['ult'], ['for_enclume'], ['for_alliage', (s) => s.player.res > 75], ['for_fonte'], ['for_rune'], ['for_frappe'], ['for_lingot'], ['for_souffle'], ['for_ancrage'], ['art'], ['for_trempe', (s) => s.player.res >= 75 && !(s.state.talents.for_t_rougeblanc && cumul(s.player, 'surchauffe'))]] },
  chronolame: { arme: 'lance', loin: 1.2,
    foule: { 10: ['chr_entaille', 'chr_pas', 'chr_sablier', 'chr_salve'], 20: ['chr_entaille', 'chr_pas', 'chr_salve', 'chr_image'], 30: ['chr_entaille', 'chr_pas', 'chr_image', 'chr_avance'] },
    branches: [
      { avec: 2, barres: { 10: ['chr_entaille', 'chr_pas', 'chr_sablier', 'chr_salve'], 20: ['chr_entaille', 'chr_pas', 'chr_image', 'chr_avance'], 30: ['chr_entaille', 'chr_pas', 'chr_salve', 'chr_image'] } },
      { avec: 0, barres: { 10: ['chr_pas', 'chr_stase', 'chr_sablier', 'chr_salve'], 20: ['chr_sablier', 'chr_salve', 'chr_stase', 'chr_aiguille'], 30: ['chr_sablier', 'chr_salve', 'chr_stase', 'chr_aiguille'] } },
      { avec: 0, barres: { 10: ['chr_entaille', 'chr_pas', 'chr_salve', 'chr_stase'], 20: ['chr_entaille', 'chr_pas', 'chr_salve', 'chr_image'], 30: ['chr_entaille', 'chr_pas', 'chr_salve', 'chr_image'] } },
    ],
    ordre: [['ult'], ['chr_avance', (s) => s.player.res < 75], ['chr_sablier'], ['chr_stase'], ['chr_image'], ['chr_aiguille', (_s, t) => cumul(t, 'plaie_differee') > 0 || cumul(t, 'sablier') > 0], ['chr_salve'], ['chr_pas'], ['chr_entaille', (s, t) => !cumul(t, 'plaie_differee')], ['art'], ['chr_entaille']] },
};

/** Dépense `pts` : la chaîne qui mène à la clé de voûte d'abord, le reste de la branche, puis l'autre branche. */
export const avec = (cls: ClassId, b: number) => JEU[cls].branches[b].avec, barre = (cls: ClassId, b: number) => JEU[cls].branches[b].barres[30];
export function talents(cls: ClassId, b: number, avec: number, pts: number): Record<string, number> {
  const l = CLASSES[cls].talents, pris: Record<string, number> = {}, n = (x: number) => l.reduce((s, t) => s + (t.branch === x ? pris[t.id] ?? 0 : 0), 0);
  const ordre = (x: number) => { const t = l.filter(o => o.branch === x), cle = t.find(o => o.keystone)!, chaine: string[] = []; for (let c = cle.requires; c; c = t.find(o => o.id === c)!.requires) chaine.unshift(c); return [cle, ...chaine.map(id => t.find(o => o.id === id)!), ...t.filter(o => o !== cle && !chaine.includes(o.id))]; };
  for (let i = 0; i < pts; i++) for (const x of [b, avec, 3 - b - avec]) {
    const t = ordre(x).find(o => (pris[o.id] ?? 0) < o.maxRank && n(x) >= o.need && (!o.requires || (pris[o.requires] ?? 0) >= l.find(q => q.id === o.requires)!.maxRank));
    if (t) { pris[t.id] = (pris[t.id] ?? 0) + 1; break; }
  }
  return pris;
}

const ARMURE: Record<ArmorType, number> = { plaques: 215, mailles: 156, cuir: 113, tissu: 71 };
/** Même équipement pour tous : la moitié « objets » de curves.ts, et des statistiques secondaires modestes. */
function etat(cls: ClassId, L: number, t: Record<string, number>, barre: string[], arme: WeaponType): PlayerState {
  const c = CLASSES[cls], base = { uid: '', base: '', name: '', rarity: 'rare' as const, ilvl: L, reqLevel: 1, upgrade: 0, look: { model: '', icon: '' }, value: 0 };
  const torse: Item = { ...base, uid: 't', slot: 'torse', stats: { puissance: gearPower(L), vie: heroHp(L) * 0.4, armure: ARMURE[c.armor] * 1.1 ** (L - 1), critique: L * 0.25, hate: L * 0.2, degatsCrit: L * 0.4 } };
  return {
    name: 'Robot', cls, race: 'humain', sex: 'f', look: { skin: 0, hair: 0, hairColor: '', eyes: '' }, level: L, xp: 0, gold: 0, bag: [], bagSize: 30,
    equip: { torse, arme: { ...base, uid: 'a', slot: 'arme', weapon: arme, stats: {} } }, transmo: {}, looks: [], consumables: {}, talents: t, bar: [...barre, '', '', '', ''].slice(0, 4) as PlayerState['bar'], quests: {}, tracked: null,
    discovered: [], waypoints: [], opened: [], mounts: { cheval: null, dragon: null, looks: [] }, codex: {}, bosses: {}, faille: 0, pity: { rare: 0, ultra: 0, legendaire: 0 }, pos: { x: 0, y: 0, z: 0 }, yaw: 0, time: 600, playtime: 0, stats: {},
  };
}

export interface Essai { cls: ClassId; branche?: 0 | 1 | 2; niveau: 10 | 20 | 30 | number; cibles?: number; duree?: number; graine?: number; barre?: string[]; arme?: WeaponType; talents?: Record<string, number>; survie?: boolean; rupture?: boolean }
export interface Mesure { dps: number; sources: Record<string, number>; ruptures: number; tenue: number }
/** dps en multiples de la puissance attendue au niveau. survie : secondes tenues sous des coups qui grossissent de 3 % par seconde, sans esquive. */
export function mesure(o: Essai): Mesure {
  const j = JEU[o.cls], b = o.branche ?? 0, br = j.branches[b], pal = o.niveau >= 30 ? 30 : o.niveau >= 20 ? 20 : 10, arme = o.arme ?? br.arme ?? j.arme;
  const s = new Sim({ world: mondePlat({ size: 2048 }), state: etat(o.cls, o.niveau, o.talents ?? talents(o.cls, b, br.avec, o.niveau - 1), o.barre ?? br.barres[pal], arme), seed: 1000 + (o.graine ?? 1) * 7919 });
  const a = s.player, n = o.cibles ?? 1, T = o.duree ?? 100, loin = WEAPONS[arme].ranged ? br.loin ?? j.loin : Math.min(j.loin, 1);
  const l = Array.from({ length: n }, (_, i) => { const t = s.spawn('mannequin', { x: i === 0 ? 0 : i === 1 ? 2.2 : -2.2, y: 0, z: loin + 1.2 + (i ? 0.8 : 0) }, { level: o.niveau, rank: 'boss', yaw: Math.PI }); if (o.rupture === false) t.maxRupture = 0; return t; });
  const it: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
  const slots: Record<string, ActionSlot> = { ult: 'ult', art: 'art' }; s.state.bar.forEach((id, i) => { if (id) slots[id] = `s${i + 1}` as ActionSlot; });
  const sources: Record<string, number> = {}; let total = 0, ruptures = 0, coup = 1, tenue = 0;
  s.lockId = l[0].id;
  for (let i = 0; i < T * 60; i++) {
    const t = l[0], d = s.dist(a, t), y = yawTo(a.pos, t.pos);
    if (!o.survie) a.hp = Math.max(a.hp, a.maxHp * 0.7);
    for (const x of l) { x.hp = x.maxHp * Math.max(0.02, 1 - s.time / T); if (s.time > coup - 0.3 || x.rompuUntil > s.time) continue; const w = yawTo(x.pos, a.pos), k = Math.atan2(Math.sin(w - x.yaw), Math.cos(w - x.yaw)); x.yaw += Math.max(-0.04, Math.min(0.04, k)); }
    if (s.time >= coup) {
      coup += o.survie ? 1 : 2;
      s.apply(t, a, [{ t: 'degats', coef: o.survie ? 2.2 * 1.03 ** s.time : 1, school: 'physique', noCrit: true }], { ability: COUP, dodgeable: false });
      if (o.survie && a.dead) return { dps: 0, sources, ruptures, tenue: s.time };
    }
    it.aimYaw = y; it.mx = it.mz = 0;
    if (d > loin + 0.6) { it.mx = Math.sin(y); it.mz = Math.cos(y); } else if (d < loin - 3) { it.mx = -Math.sin(y); it.mz = -Math.cos(y); }
    it.held.clear();
    if (!a.cast && a.busyUntil <= s.time + 0.05 && !a.elan) {
      let fait = false;
      if (o.survie && vie(a) < 0.55) for (const id of ['gue_refus', 'gue_muraille', 'mag_manteau', 'pre_onction', 'pre_voeu', 'syl_seve', 'for_fonte', 'for_ancrage', 'dem_soif', 'chr_rappel', 'vol_sangfroid']) if (slots[id] && s.slot(slots[id])?.usable) { it.pressed.add(slots[id]); fait = true; break; }
      if (!fait) for (const [id, si] of j.ordre) {
        const c = slots[id]; if (!c) continue;
        const q = s.slot(c); if (!q?.usable || (id === 'ult' && o.niveau < 10) || (si && !si(s, t, n))) continue;
        if (d > q.def.range + 0.4 && q.def.range > 0 && q.def.target !== 'visee') continue;
        it.pressed.add(c); fait = true; break;
      }
      // Marteau-pilon : les lourdes chargées remplacent le combo tant qu'il y a de la Chaleur
      if (!fait) { if (s.state.talents.for_t_pilon && a.res >= 15 && s.ctl.combo === 0) it.pressed.add('lourd'); else it.held.add('leger'); }
    }
    s.step(1 / 60, it);
    for (const e of s.events) {
      if (e.t === 'degats' && e.src !== e.dst && e.dst !== a.id && l.some(x => x.id === e.dst)) { total += e.amount; const k = e.src === a.id ? e.ability || 'talents' : s.actors.get(e.src)?.defId ?? 'serviteur'; sources[k] = (sources[k] ?? 0) + e.amount; }
      else if (e.t === 'rompu') ruptures++;
    }
    s.events.length = 0;
    tenue = s.time;
  }
  const u = power(o.niveau) * T;
  for (const k in sources) sources[k] /= u;
  return { dps: total / u, sources, ruptures, tenue };
}
/** contre un groupe, le joueur garde sa barre ou prend celle de foule : la meilleure des deux */
const groupe = (o: Essai & { niveau: 10 | 20 | 30 }) => Math.max(moyenne({ ...o, cibles: 3 }, 3).dps, moyenne({ ...o, cibles: 3, barre: JEU[o.cls].foule[o.niveau] }, 3).dps);
export const moyenne = (o: Essai, n = 6) => { let d = 0, t = 0; for (let g = 1; g <= n; g++) { const m = mesure({ ...o, graine: g }); d += m.dps; t += m.tenue; } return { dps: d / n, tenue: t / n }; };

// ───────────── Ligne de commande
const NIVEAUX = [10, 20, 30] as const, IDS = Object.keys(CLASSES) as ClassId[];
const f2 = (x: number) => x.toFixed(2).replace('.', ',');

function tableau(ids: ClassId[]) {
  const R = ids.map(cls => ({ cls, br: ([0, 1, 2] as const).map(branche => ({ un: NIVEAUX.map(niveau => moyenne({ cls, branche, niveau }).dps), trois: NIVEAUX.map(niveau => groupe({ cls, branche, niveau })), tenue: moyenne({ cls, branche, niveau: 30, survie: true, duree: 240 }, 2).tenue })), nu: moyenne({ cls, niveau: 30, talents: {} }).dps }));
  for (const r of R) for (let b = 0; b < 3; b++) console.log(r.cls.padEnd(11), CLASSES[r.cls].branches[b].padEnd(12), r.br[b].un.map(f2).join('  '), ' ×3', r.br[b].trois.map(f2).join('  '), ' tenue', r.br[b].tenue.toFixed(0).padStart(3), b ? '' : ` nu ${f2(r.nu)}`);
  return R;
}
const armes = () => IDS.map(cls => ({ cls, l: CLASSES[cls].weapons.map(arme => ({ nom: WEAPONS[arme].name, d: ([0, 1, 2] as const).map(branche => moyenne({ cls, branche, niveau: 30, arme, duree: 60 }, 2).dps) })) }));
function document(R: ReturnType<typeof tableau>) {
  const best = R.map(r => NIVEAUX.map((_, i) => Math.max(...r.br.map(b => b.un[i])))), moy = R.map(r => NIVEAUX.map((_, i) => r.br.reduce((s, b) => s + b.un[i], 0) / 3));
  const best3 = R.map(r => NIVEAUX.map((_, i) => Math.max(...r.br.map(b => b.trois[i]))));
  const ecart = (l: number[]) => (Math.max(...l) / Math.min(...l) - 1) * 100;
  const pire = R.flatMap(r => NIVEAUX.map((_, i) => 1 - Math.min(...r.br.map(b => b.un[i])) / Math.max(...r.br.map(b => b.un[i]))));
  const A = armes();
  const md = `# Équilibre des classes

Mesuré par \`npx tsx tools/equilibre.ts\` (ce fichier est écrit par l'outil, ne pas le modifier à la main).

**Méthode.** La vraie simulation, à 60 pas par seconde. Un robot joue la rotation de la branche pendant 100 s contre un mannequin de rang boss du même
niveau, qui se tourne vers lui, le frappe toutes les 2 s, se fait rompre (Rupture) et descend de 100 % à 0 % de vie. Équipement identique pour
tous : la moitié « objets » de \`curves.ts\`, plus critique 7,5 %, hâte 6 % et dégâts critiques 12 % au niveau 30. Six graines par mesure. Le robot n'esquive
pas et ne vise pas : un bon joueur fait mieux, un débutant moins bien, dans les mêmes proportions d'une classe à l'autre.

**Unité.** Dégâts par seconde en multiples de la puissance attendue (\`power(L)\`). Repère de \`curves.ts\`, Rupture non comprise : ${f2(REF_DPS)} sans talents, ${f2(refDps(30) / power(30))} avec 29 talents.

## Résultat

- Écart entre classes, cible unique, meilleure branche de chacune : ${NIVEAUX.map((n, i) => `**${ecart(best.map(b => b[i])).toFixed(1).replace('.', ',')} %** au niveau ${n}`).join(', ')} (objectif : 12 % au plus).
- Écart entre classes, trois cibles, meilleure branche de chacune : ${NIVEAUX.map((n, i) => `**${ecart(best3.map(b => b[i])).toFixed(1).replace('.', ',')} %** au niveau ${n}`).join(', ')} (objectif : 25 % au plus).
- Écart entre classes, cible unique, moyenne des trois branches : ${NIVEAUX.map((n, i) => `${ecart(moy.map(b => b[i])).toFixed(1).replace('.', ',')} % au niveau ${n}`).join(', ')}.
- Pire retard d'une branche sur la meilleure de sa classe : **${(Math.max(...pire) * 100).toFixed(1).replace('.', ',')} %** (objectif : 15 % au plus).

| Classe | Branche | Niv. 10 | Niv. 20 | Niv. 30 | 3 cibles (10) | 3 cibles (20) | 3 cibles (30) | Tenue sans esquive (30) |
|---|---|---|---|---|---|---|---|---|
${R.map(r => r.br.map((b, i) => `| ${i ? '' : `**${CLASSES[r.cls].name}**`} | ${CLASSES[r.cls].branches[i]} | ${b.un.map(f2).join(' | ')} | ${b.trois.map(f2).join(' | ')} | ${b.tenue.toFixed(0)} s |`).join('\n')).join('\n')}

« 3 cibles » : total infligé à trois mannequins serrés, avec la barre de la branche ou la barre de foule de la classe, la meilleure des deux (\`barres <classe> 30 3\` cherche mieux). « Tenue » : secondes passées debout, sans esquiver, sous un coup par seconde de 18 % de la vie attendue
d'un héros, qui grossit de 3 % par seconde ; le robot utilise ses protections sous 55 % de vie si la barre de sa branche en contient.

Sans aucun talent, au niveau 30 : ${R.map(r => `${CLASSES[r.cls].name} ${f2(r.nu)}`).join(', ')}.

## Barres et armes mesurées

| Classe | Arme | Branche | Quatre sorts au niveau 30 |
|---|---|---|---|
${R.map(r => r.br.map((_, i) => `| ${i ? '' : CLASSES[r.cls].name} | ${WEAPONS[JEU[r.cls].branches[i].arme ?? JEU[r.cls].arme].name} | ${CLASSES[r.cls].branches[i]} | ${JEU[r.cls].branches[i].barres[30].map(id => CLASSES[r.cls].abilities.find(x => x.id === id)!.name).join(', ')} |`).join('\n')).join('\n')}

Toutes les armes de chaque classe, niveau 30, une cible, dans l'ordre des branches :

${A.map(r => `- **${CLASSES[r.cls].name}** : ${r.l.map(x => `${x.nom} ${x.d.map(f2).join(' / ')}`).join(' ; ')}`).join('\n')}
`;
  writeFileSync('docs/EQUILIBRE.md', md);
  console.log(md.split('\n').filter(x => x.startsWith('- ')).join('\n'));
}
// ───────────── Le terrain : trois à cinq monstres de la zone, le robot joueur (src/bot) avec l'habileté d'un joueur moyen, comme dans tools/partie.ts
const PALIERS = [2, 4, 7, 11, 15, 19, 24, 29], ZONES: ZoneId[] = ['valdore', 'ambrelune', 'fangebrume', 'cendrecarlate', 'givrefer', 'obsidienne'];
async function terrain(cls: ClassId, L: number, meutes: number, branche = 0) {
  const [{ Combat }, { apprend, regleBarre }] = await Promise.all([import('../src/bot/combat'), import('../src/bot/gestion')]), c = CLASSES[cls];
  registry.systems = [...IA, ...registry.systems.filter(s => s.name === 'classes')];
  const st = etat(cls, L, {}, [...c.defaultBar], c.startWeapon); if (c.startOffhand) st.equip.gauche = { ...st.equip.arme!, uid: 'g', slot: 'gauche', weapon: undefined, offhand: c.startOffhand };
  const s = new Sim({ world: mondePlat({ size: 2048 }), state: st, seed: 7919 }), a = s.player, r = new Rng(38 + L), it: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
  apprend(s, branche); regleBarre(s);
  const bot = new Combat(s, 0.6, () => r.next()), pas = () => { it.mx = it.mz = 0; it.sprint = false; it.pressed.clear(); it.held.clear(); };
  const betes = Object.values(registry.data.monsters).filter(m => m.zones?.includes(ZONES[Math.min(5, Math.floor((L - 1) / 5))]) && !m.inerte && !m.flying && !/petit|chapardeur/.test(m.id));
  let temps = 0, recu = 0, morts = 0, vide = 0, n = 0; const src: Record<string, number> = {};
  for (let g = 0; g < meutes; g++) {
    a.hp = a.maxHp; a.stamina = 100; const y = r.next() * 6.28, t0 = s.time;
    const l = Array.from({ length: 3 + Math.floor(r.next() * 3) }, () => { const d = 17 + r.next() * 5, w = y + (r.next() - 0.5) * 0.6; return s.spawn(betes[Math.floor(r.next() * betes.length)].id, { x: a.pos.x + Math.sin(w) * d, y: 0, z: a.pos.z + Math.cos(w) * d }, { level: L, rank: r.next() < 0.12 ? 'elite' : 'normal', yaw: w + Math.PI }); });
    while (!a.dead && l.some(m => !m.dead) && s.time < t0 + 90) {
      pas(); const v = bot.vise(56, () => true); if (v) bot.agit(it, s.dist(a, v) > 9 && v.combatUntil < s.time ? v.pos : null);
      s.step(1 / 60, it); n++; if (a.res < a.maxRes * 0.2) vide++;
      for (const e of s.events) { bot.evenement(e); if (e.t !== 'degats' || e.src === e.dst) continue; if (e.dst === a.id) recu += (e.amount - (e.absorbed ?? 0)) / a.maxHp; else if (e.src === a.id || s.actors.get(e.src)?.ownerId === a.id) { const k = e.src === a.id ? e.ability || 'talents' : 'serviteurs'; src[k] = (src[k] ?? 0) + e.amount; } }
      s.events.length = 0;
    }
    temps += s.time - t0; if (a.dead) { morts++; s.cmd({ t: 'reapparaitre' }); }
    for (const m of [...s.actors.values()]) if (m.faction === 'ennemi') s.remove(m.id);
    for (let i = 0; i < 90; i++) { pas(); s.step(1 / 60, it); } s.events.length = 0; bot.vide();
  }
  return { temps: temps / meutes, recu: recu / meutes, morts, vide: vide / n, src };
}
function* paires(l: string[], k: number, d = 0): Generator<string[]> { if (!k) { yield []; return; } for (let i = d; i <= l.length - k; i++) for (const r of paires(l, k - 1, i + 1)) yield [l[i], ...r]; }

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/equilibre.ts')) {
  const [q, b, L, n] = process.argv.slice(2), t0 = Date.now();
  if (q === 'barres') for (const cls of b ? [b as ClassId] : IDS) for (const branche of [0, 1, 2] as const) {
    const l = [...paires(CLASSES[cls].abilities.filter(x => x.level <= +(L ?? 30)).map(x => x.id), 4)].map(barre => ({ barre, d: moyenne({ cls, branche, niveau: +(L ?? 30), cibles: +(n ?? 1), barre, duree: 60 }, 1).dps })).sort((x, y) => y.d - x.d);
    console.log(cls, CLASSES[cls].branches[branche], l.slice(0, 4).map(x => `${f2(x.d)} ${x.barre.map(i => i.slice(4)).join('+')}`).join(' | '), '| barre choisie', f2(moyenne({ cls, branche, niveau: +(L ?? 30), cibles: +(n ?? 1), duree: 60 }, 1).dps));
  } else if (q === 'terrain') {
    if (L) { const r = await terrain(b as ClassId, +L, 60, +(n ?? 0)), T = Object.values(r.src).reduce((x, y) => x + y, 0); console.log(r.temps.toFixed(1), 's, reçu', r.recu.toFixed(2), 'morts', r.morts); for (const [k, v] of Object.entries(r.src).sort((x, y) => y[1] - x[1])) console.log(' ', k.padEnd(18), `${((100 * v) / T).toFixed(0)} %`); }
    else for (const cls of b ? [b as ClassId] : IDS) { const R = []; for (const L of PALIERS) R.push(await terrain(cls, L, 24)); const m = (f: (x: (typeof R)[0]) => number) => R.reduce((s, x) => s + f(x), 0); console.log(cls.padEnd(11), R.map(x => x.temps.toFixed(1).padStart(5)).join(' '), ' moyenne', (m(x => x.temps) / R.length).toFixed(1), '| vie perdue', R.map(x => x.recu.toFixed(2)).join(' '), '| morts', m(x => x.morts), '| à sec', R.map(x => `${(x.vide * 100).toFixed(0)} %`).join(' ')); }
  } else if (q === 'armes') for (const r of armes()) console.log(CLASSES[r.cls].name.padEnd(11), r.l.map(x => `${x.nom} ${x.d.map(f2).join('/')}`).join('  '));
  else if (b !== undefined) {
    const m = mesure({ cls: q as ClassId, branche: +b as 0, niveau: +(L ?? 30), cibles: +(n ?? 1) });
    console.log(f2(m.dps), 'ruptures', m.ruptures); for (const [k, v] of Object.entries(m.sources).sort((x, y) => y[1] - x[1])) console.log(' ', k.padEnd(18), f2(v), `${((100 * v) / m.dps).toFixed(0)} %`);
  } else if (q) tableau([q as ClassId]); else document(tableau(IDS));
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
