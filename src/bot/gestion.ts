// Le robot dans son sac : équipement, talents, barre de sorts, vente, achats, forge. Uniquement par sim.cmd().
import { registry } from '../sim/api';
import { bagFree, canEquip, compare, upgradeCost } from '../sim/inventory';
import { rewardOf } from '../sim/quests';
import { shopOf } from '../sim/shop';
import type { Sim } from '../sim/sim';
import type { ClassId, Item, PlayerState, Slot } from '../sim/types';
import type { QuestDef } from '../data/quests';

/** Quatre sorts aux niveaux 10 et 20 (avant : la barre d'origine). Les mêmes que la première branche de tools/equilibre.ts. */
const BARRES: Record<ClassId, [string[], string[]]> = {
  guerrier: [['gue_balafre', 'gue_ronde', 'gue_ost', 'gue_brise'], ['gue_balafre', 'gue_curee', 'gue_refus', 'gue_brise']],
  voleur: [['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_pas'], ['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_contrat']],
  magicien: [['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_puits'], ['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_resonance']],
  demoniste: [['dem_lepre', 'dem_trait', 'dem_comete', 'dem_pacte'], ['dem_lepre', 'dem_trait', 'dem_comete', 'dem_dime']],
  pretre: [['pre_semonce', 'pre_verdict', 'pre_onction', 'pre_dalle'], ['pre_semonce', 'pre_verdict', 'pre_onction', 'pre_miroir']],
  sylvarque: [['syl_trait', 'syl_loup', 'syl_racine', 'syl_ronces'], ['syl_trait', 'syl_loup', 'syl_racine', 'syl_seve']],
  forgerune: [['for_frappe', 'for_trempe', 'for_rune', 'for_lingot'], ['for_frappe', 'for_souffle', 'for_rune', 'for_lingot']],
  chronolame: [['chr_entaille', 'chr_pas', 'chr_sablier', 'chr_salve'], ['chr_entaille', 'chr_pas', 'chr_image', 'chr_salve']],
};

const portee = (it: Item | undefined) => !!it?.weapon && !!registry.data.weapons[it.weapon]?.ranged;
/** Intérêt d'un objet en % : les dégâts comptent plus que la survie. Un tireur ne passe pas à l'épée. */
export function interet(st: PlayerState, it: Item): number {
  if (it.weapon && st.equip.arme && portee(it) !== portee(st.equip.arme)) return -99;
  const c = compare(st, it);
  return c.degats + c.survie * 0.6 + (it.power && !c.current?.power ? 4 : 0);
}
/** Sera utile dans un ou deux niveaux : on le garde. */
const promesse = (st: PlayerState, it: Item) => it.reqLevel > st.level && it.reqLevel <= st.level + 2 && canEquip({ ...st, level: it.reqLevel }, it).ok && interet(st, it) > 1;

export function sEquipe(sim: Sim): boolean {
  const st = sim.state; let fait = false;
  for (let n = 0; n < 12; n++) {
    let best: Item | null = null, bn = 0.8;
    for (const it of st.bag) if (canEquip(st, it).ok) { const v = interet(st, it); if (v > bn) { bn = v; best = it; } }
    if (!best || !sim.cmd({ t: 'equiper', uid: best.uid }).ok) break;
    fait = true;
  }
  return fait;
}

export function apprend(sim: Sim, branche: number) {
  const st = sim.state, T = sim.cls.talents, ordre = [branche, (branche + 1) % 3, (branche + 2) % 3];
  let reste = st.level - 1 - Object.values(st.talents).reduce((a, b) => a + b, 0);
  while (reste > 0) {
    let ok = false;
    for (const b of ordre) for (const t of T.filter((x) => x.branch === b).sort((x, y) => (y.keystone ? 1 : 0) - (x.keystone ? 1 : 0) || x.row - y.row)) if (!ok && sim.cmd({ t: 'talent', id: t.id }).ok) ok = true;
    if (!ok) return;
    reste--;
  }
}

export function regleBarre(sim: Sim) {
  const st = sim.state, voulu = st.level >= 20 ? BARRES[st.cls][1] : st.level >= 10 ? BARRES[st.cls][0] : null;
  voulu?.forEach((ability, index) => { if (st.bar[index] !== ability) sim.cmd({ t: 'barre', index: index as 0, ability }); });
}

export const potions = (st: PlayerState) => st.consumables.potion_vie ?? 0;
/** Une visite chez le marchand (ou presque : la forge est à trois pas). */
export function marchande(sim: Sim, stocke = 10) {
  const st = sim.state;
  sEquipe(sim);
  for (const it of [...st.bag]) if (!promesse(st, it)) sim.cmd({ t: 'vendre', uid: it.uid });
  const etal = shopOf(sim), prend = (index: number) => sim.cmd({ t: 'acheter', index }).ok, fiole = etal.stock.findIndex((s) => s.consumable?.id === 'potion_vie' && s.consumable.n === 1);
  while (fiole >= 0 && potions(st) < stocke && prend(fiole)) { /* remplit la ceinture */ }
  for (let n = 0; n < 4; n++) {
    let best = -1, bn = 5;
    etal.stock.forEach((s, i) => { if (!s.item || s.sold || s.rachat || s.price > st.gold * 0.75 || !canEquip(st, s.item).ok) return; const v = interet(st, s.item); if (v > bn) { bn = v; best = i; } });
    if (best < 0 || !prend(best)) break;
    sEquipe(sim);
  }
  // le reste de l'or va à la forge, l'arme d'abord
  for (let n = 0; n < 30; n++) {
    let best: Item | null = null, prix = st.gold * 0.4;
    for (const [s, it] of Object.entries(st.equip) as [Slot, Item][]) { const c = upgradeCost(it); if (!c || c.shards > (st.consumables.eclat_ambre ?? 0)) continue; const v = c.gold / (s === 'arme' ? 3 : 1); if (c.gold < st.gold * 0.4 && v < prix) { prix = v; best = it; } }
    if (!best || !sim.cmd({ t: 'ameliorer', uid: best.uid }).ok) break;
  }
}
export const sacPlein = (st: PlayerState) => bagFree(st) < 5;

/** Récompense de quête : le meilleur choix pour ce héros. */
export function choix(st: PlayerState, q: QuestDef): number | undefined {
  const l = rewardOf(st, q).items; if (!l.length) return undefined;
  let best = 0, bn = -1e9;
  l.forEach((it, i) => { const v = canEquip(st, it).ok ? interet(st, it) : -50 + it.value * 1e-4; if (v > bn) { bn = v; best = i; } });
  return best;
}
