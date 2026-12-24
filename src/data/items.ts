// Objets : bases, noms accordés, budgets de statistiques, apparences, ensembles. Données pures ; le tirage est dans src/sim/loot.ts.
import { gearPower, heroHp } from '../sim/curves';
import type { ArmorType, ClassId, ItemLook, OffhandType, Rarity, Slot, StatKey, TalentEffect, WeaponType } from '../sim/types';

export const RARITIES: Rarity[] = ['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'];
export const RARITY_LABEL: Record<Rarity, string> = { commun: 'Commun', inhabituel: 'Inhabituel', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire', relique: 'Relique' };
export const rarityRank = (r: Rarity) => RARITIES.indexOf(r);

export const SLOTS: Slot[] = ['tete', 'cou', 'epaules', 'cape', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds', 'anneau1', 'anneau2', 'bijou', 'arme', 'gauche'];
export const SLOT_LABEL: Record<Slot, string> = {
  tete: 'Tête', cou: 'Cou', epaules: 'Épaules', cape: 'Cape', torse: 'Torse', poignets: 'Poignets', mains: 'Mains', ceinture: 'Ceinture', jambes: 'Jambes', pieds: 'Pieds',
  anneau1: 'Anneau', anneau2: 'Anneau', bijou: 'Bijou', arme: 'Main droite', gauche: 'Main gauche',
};
export const ARMOR_SLOTS = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'] as const;
export type ArmorSlot = (typeof ARMOR_SLOTS)[number];
export const isArmorSlot = (s: Slot): s is ArmorSlot => (ARMOR_SLOTS as readonly Slot[]).includes(s);

export const ARMORS: ArmorType[] = ['tissu', 'cuir', 'mailles', 'plaques'];
export const ARMOR_LABEL: Record<ArmorType, string> = { tissu: 'Tissu', cuir: 'Cuir', mailles: 'Mailles', plaques: 'Plaques' };
export const WEAPON_LABEL: Record<WeaponType, string> = {
  epee: 'Épée', masse: 'Masse', dague: 'Dague', epee2m: 'Épée à deux mains', hache2m: 'Hache à deux mains', marteau2m: 'Marteau à deux mains',
  lance: 'Lance', baton: 'Bâton', baguette: 'Baguette', arc: 'Arc',
};
export const OFFHAND_LABEL: Record<OffhandType, string> = { bouclier: 'Bouclier', dague: 'Dague de main gauche', orbe: 'Orbe', livre: 'Livre' };
export const TWO_HAND: ReadonlySet<WeaponType> = new Set<WeaponType>(['epee2m', 'hache2m', 'marteau2m', 'lance', 'baton', 'arc']);

/** Qui porte quoi (docs/CONCEPTION.md, « Classes »). Une classe porte aussi les armures plus légères que la sienne. */
export const CLASS_GEAR: Record<ClassId, { armor: ArmorType; weapons: WeaponType[]; offhands: OffhandType[] }> = {
  guerrier: { armor: 'plaques', weapons: ['epee', 'masse', 'hache2m', 'epee2m'], offhands: ['bouclier'] },
  voleur: { armor: 'cuir', weapons: ['dague', 'epee'], offhands: ['dague'] },
  magicien: { armor: 'tissu', weapons: ['baton', 'baguette'], offhands: ['orbe'] },
  demoniste: { armor: 'tissu', weapons: ['baton', 'baguette'], offhands: ['livre'] },
  pretre: { armor: 'tissu', weapons: ['masse', 'baton'], offhands: ['livre'] },
  sylvarque: { armor: 'mailles', weapons: ['arc', 'lance'], offhands: [] },
  forgerune: { armor: 'mailles', weapons: ['marteau2m', 'masse'], offhands: ['bouclier'] },
  chronolame: { armor: 'cuir', weapons: ['lance', 'epee', 'epee2m'], offhands: [] },
};

// ───────────── Budgets
/** Multiplicateur du budget principal. « Rare » = l'équipement attendu par curves.ts. */
export const RARITY_MUL: Record<Rarity, number> = { commun: 0.72, inhabituel: 0.86, rare: 1, epique: 1.14, legendaire: 1.26, relique: 1.36 };
/** Nombre de statistiques secondaires. */
export const RARITY_LINES: Record<Rarity, number> = { commun: 0, inhabituel: 1, rare: 2, epique: 3, legendaire: 3, relique: 4 };
const PRICE_MUL: Record<Rarity, number> = { commun: 1, inhabituel: 2.2, rare: 5, epique: 14, legendaire: 40, relique: 70 };

/** Part de gearPower par emplacement. Un équipement complet fait 1 : arme à deux mains, ou arme + main gauche offensive. */
const W_POWER: Record<Slot, number> = {
  arme: 0.28, gauche: 0.12, tete: 0.07, epaules: 0.06, torse: 0.09, jambes: 0.08, mains: 0.05, pieds: 0.04, poignets: 0.035, ceinture: 0.035,
  cape: 0.03, cou: 0.035, anneau1: 0.03, anneau2: 0.03, bijou: 0.015,
};
export const TWO_HAND_POWER = 0.4;
const SHIELD_POWER = 0.05;
/** Part des 40 % de vie apportés par les objets. Le bouclier vient en plus. */
const W_HP: Record<Slot, number> = {
  arme: 0, gauche: 0, tete: 0.1, epaules: 0.09, torse: 0.15, jambes: 0.13, mains: 0.07, pieds: 0.07, poignets: 0.06, ceinture: 0.07,
  cape: 0.05, cou: 0.06, anneau1: 0.05, anneau2: 0.05, bijou: 0.05,
};
const SHIELD_HP = 0.12;
const W_ARMOR: Record<ArmorSlot, number> = { tete: 0.15, epaules: 0.13, torse: 0.24, jambes: 0.2, mains: 0.09, pieds: 0.09, ceinture: 0.05, poignets: 0.05 };
/** Armure d'un équipement complet de niveau 1 : plaques ≈ 35 % de réduction, mailles 28 %, cuir 22 %, tissu 15 %. */
export const ARMOR_TOTAL: Record<ArmorType, number> = { plaques: 215, mailles: 156, cuir: 113, tissu: 71 };
const SHIELD_ARMOR = 60;

export interface Budget { puissance: number; vie: number; armure: number }
/** Budget principal d'un objet, avant variation de ±8 %. */
export function budget(slot: Slot, ilvl: number, rarity: Rarity, k: { armor?: ArmorType; weapon?: WeaponType; offhand?: OffhandType }): Budget {
  const m = RARITY_MUL[rarity], shield = k.offhand === 'bouclier', soft = 1 + (m - 1) * 0.6, growth = 1.1 ** (ilvl - 1);
  const wp = shield ? SHIELD_POWER : k.weapon && slot === 'arme' && TWO_HAND.has(k.weapon) ? TWO_HAND_POWER : W_POWER[slot];
  return {
    puissance: gearPower(ilvl) * wp * m,
    vie: heroHp(ilvl) * 0.4 * (shield ? SHIELD_HP : W_HP[slot]) * m,
    armure: growth * soft * (shield ? SHIELD_ARMOR : k.armor && isArmorSlot(slot) ? ARMOR_TOTAL[k.armor] * W_ARMOR[slot] : slot === 'cape' ? 5 : 0),
  };
}

/** Statistiques secondaires : valeur d'une ligne au niveau 30 (en points de %), et emplacements réservés. */
export type Secondary = Exclude<StatKey, 'puissance' | 'vie' | 'armure'>;
export const SECONDARY: Record<Secondary, { base: number; label: string; only?: Slot[] }> = {
  critique: { base: 0.95, label: 'Chance de critique' },
  degatsCrit: { base: 2.7, label: 'Dégâts critiques' },
  hate: { base: 0.95, label: 'Hâte' },
  vitesse: { base: 1.6, label: 'Vitesse de déplacement', only: ['pieds', 'cape', 'jambes', 'bijou'] },
  volDeVie: { base: 0.35, label: 'Vol de vie' },
  reduction: { base: 0.5, label: 'Dégâts subis réduits' },
  soinsRecus: { base: 2, label: 'Soins reçus' },
  endurance: { base: 2.5, label: 'Endurance maximale' },
  rupture: { base: 2.6, label: 'Puissance de Rupture' },
  chance: { base: 2.2, label: 'Chance de butin' },
};
const LINE_SLOT: Partial<Record<Slot, number>> = { arme: 1.5, torse: 1.2, jambes: 1.2, tete: 1.1, bijou: 1.7, poignets: 0.9, ceinture: 0.9 };
export const lineValue = (s: Secondary, slot: Slot, ilvl: number, twoHand = false) =>
  SECONDARY[s].base * (twoHand ? 2.4 : LINE_SLOT[slot] ?? 1) * (0.6 + 0.4 * Math.min(ilvl, 45) / 30);

/** Or attendu d'un monstre normal de niveau L : l'unité de toute l'économie. */
export const goldUnit = (L: number) => 3 * 1.11 ** (L - 1);
/** Prix de vente. */
export const itemValue = (slot: Slot, ilvl: number, r: Rarity) => Math.max(1, Math.round(goldUnit(ilvl) * 0.9 * PRICE_MUL[r] * (slot === 'arme' || slot === 'torse' ? 1.5 : 1)));

// ───────────── Noms : « nom:genre » (m, f, mp, fp) et adjectifs « masculin/féminin »
export type Gender = 'm' | 'f' | 'mp' | 'fp';
const noun = (s: string) => { const [name, g] = s.split(':'); return { name, g: g as Gender }; };
export function accorde(adj: string, g: Gender): string {
  const [m, f = m] = adj.split('/'), w = g[0] === 'f' ? f : m;
  if (!g[1] || /[sx]$/.test(w)) return w;
  return /al$/.test(w) ? w.slice(0, -2) + 'aux' : w + 's';
}

export type Variant = 'a' | 'b' | 'c';
/** Un nom par variante de modèle a, b, c : le nom suit la silhouette. */
const ARMOR_NOUNS: Record<ArmorType, Record<ArmorSlot, [string, string, string]>> = {
  tissu: {
    tete: ['Capuche:f', 'Coiffe:f', 'Diadème:m'], epaules: ['Épaulettes:fp', 'Mantelet:m', 'Amict:m'], torse: ['Tunique:f', 'Robe:f', 'Toge:f'],
    poignets: ['Bandelettes:fp', 'Manchettes:fp', 'Bracelets:mp'], mains: ['Mitaines:fp', 'Gants:mp', 'Doigtiers:mp'], ceinture: ['Cordelière:f', 'Écharpe:f', 'Ceinture:f'],
    jambes: ['Braies:fp', 'Chausses:fp', 'Jambières:fp'], pieds: ['Sandales:fp', 'Chaussons:mp', 'Bottines:fp'],
  },
  cuir: {
    tete: ['Bonnet:m', 'Cagoule:f', 'Masque:m'], epaules: ['Épaulettes:fp', 'Rabats:mp', 'Épaulières:fp'], torse: ['Gilet:m', 'Pourpoint:m', 'Justaucorps:m'],
    poignets: ['Lanières:fp', 'Bracelets:mp', 'Brassards:mp'], mains: ['Mitaines:fp', 'Gants:mp', 'Gantelets:mp'], ceinture: ['Ceinturon:m', 'Baudrier:m', 'Ceinture:f'],
    jambes: ['Braies:fp', 'Pantalon:m', 'Jambières:fp'], pieds: ['Souliers:mp', 'Bottes:fp', 'Cuissardes:fp'],
  },
  mailles: {
    tete: ['Calotte:f', 'Coiffe:f', 'Cervelière:f'], epaules: ['Camail:m', 'Épaulières:fp', 'Spallières:fp'], torse: ['Cotte:f', 'Haubergeon:m', 'Haubert:m'],
    poignets: ['Bracelets:mp', 'Brassards:mp', 'Manchettes:fp'], mains: ['Gants:mp', 'Mitons:mp', 'Gantelets:mp'], ceinture: ['Ceinturon:m', 'Chaîne:f', 'Baudrier:m'],
    jambes: ['Chausses:fp', 'Jambières:fp', 'Cuissots:mp'], pieds: ['Bottes:fp', 'Bottines:fp', 'Solerets:mp'],
  },
  plaques: {
    tete: ['Casque:m', 'Bassinet:m', 'Heaume:m'], epaules: ['Épaulières:fp', 'Ailettes:fp', 'Spallières:fp'], torse: ['Plastron:m', 'Corselet:m', 'Cuirasse:f'],
    poignets: ['Bracelets:mp', 'Brassards:mp', 'Canons de bras:mp'], mains: ['Gants:mp', 'Gantelets:mp', 'Poings:mp'], ceinture: ['Ceinturon:m', 'Tassettes:fp', 'Faulde:f'],
    jambes: ['Jambières:fp', 'Cuissots:mp', 'Grèves:fp'], pieds: ['Bottes:fp', 'Solerets:mp', 'Poulaines:fp'],
  },
};
/** Un nom par palier de modèle 1 à 4. */
const WEAPON_NOUNS: Record<WeaponType, string[]> = {
  epee: ['Épée:f', 'Glaive:m', 'Lame:f', 'Estramaçon:m'], epee2m: ['Grande épée:f', 'Espadon:m', 'Claymore:f', 'Flamberge:f'],
  masse: ['Gourdin:m', 'Masse:f', 'Masse d’armes:f', 'Casse-tête:m'], dague: ['Couteau:m', 'Dague:f', 'Poignard:m', 'Miséricorde:f'],
  hache2m: ['Cognée:f', 'Grande hache:f', 'Hache de guerre:f', 'Doloire:f'], marteau2m: ['Maillet:m', 'Merlin:m', 'Marteau de guerre:m', 'Pilon:m'],
  lance: ['Épieu:m', 'Lance:f', 'Pique:f', 'Pertuisane:f'], baton: ['Bâton:m', 'Bourdon:m', 'Crosse:f', 'Sceptre:m'],
  baguette: ['Baguette:f', 'Badine:f', 'Férule:f', 'Caducée:m'], arc: ['Arc:m', 'Arc de chasse:m', 'Arc long:m', 'Grand arc:m'],
};
const OFFHAND_NOUNS: Record<OffhandType, string[]> = {
  bouclier: ['Rondache:f', 'Targe:f', 'Écu:m', 'Pavois:m'], dague: WEAPON_NOUNS.dague, orbe: ['Orbe:m', 'Sphère:f', 'Globe:m'], livre: ['Carnet:m', 'Grimoire:m', 'Codex:m'],
};
const MISC_NOUNS: Partial<Record<Slot, string[]>> = {
  cape: ['Cape:f', 'Mante:f', 'Manteau:m'], cou: ['Pendentif:m', 'Collier:m', 'Torque:m'],
  anneau1: ['Anneau:m', 'Bague:f', 'Chevalière:f'], bijou: ['Breloque:f', 'Talisman:m', 'Fétiche:m'],
};

type Matter = 'souple' | 'dur' | 'fin';
/** Origine de l'objet, par tranche de niveau : adjectifs et teintes [matière, accent]. */
export interface Origin { upTo: number; adj: Record<Matter, string[]>; tints: [string, string][] }
export const ORIGINS: Origin[] = [
  { upTo: 5, adj: { souple: ['rustique', 'champêtre', 'paysan/paysanne', 'écru/écrue'], dur: ['rustique', 'martelé/martelée', 'riveté/rivetée', 'poli/polie'], fin: ['rustique', 'patiné/patinée', 'champêtre', 'gravé/gravée'] },
    tints: [['#7a5f3f', '#c9a35a'], ['#5f6b3c', '#c2a45c'], ['#8a4b35', '#d0b07a']] },
  { upTo: 10, adj: { souple: ['forestier/forestière', 'ambré/ambrée', 'roussi/roussie', 'sylvestre'], dur: ['ambré/ambrée', 'forestier/forestière', 'trempé/trempée', 'ciselé/ciselée'], fin: ['ambré/ambrée', 'sylvestre', 'noueux/noueuse', 'automnal/automnale'] },
    tints: [['#8c4a24', '#dd9a3a'], ['#6e3b22', '#c9963f'], ['#50542c', '#d48a35']] },
  { upTo: 15, adj: { souple: ['ciré/cirée', 'brumeux/brumeuse', 'huilé/huilée', 'moiré/moirée'], dur: ['verdi/verdie', 'englouti/engloutie', 'damassé/damassée', 'brumeux/brumeuse'], fin: ['nacré/nacrée', 'brumeux/brumeuse', 'abyssal/abyssale', 'englouti/engloutie'] },
    tints: [['#4a5d50', '#9aa66f'], ['#3c5558', '#b0b08a'], ['#58523c', '#7fa08a']] },
  { upTo: 20, adj: { souple: ['ocré/ocrée', 'nomade', 'brodé/brodée', 'écarlate'], dur: ['solaire', 'doré/dorée', 'cuivré/cuivrée', 'écarlate'], fin: ['solaire', 'doré/dorée', 'écarlate', 'émaillé/émaillée'] },
    tints: [['#a8542c', '#e6c06a'], ['#8f2f25', '#e0a94c'], ['#b98a4a', '#f0dca4']] },
  { upTo: 25, adj: { souple: ['fourré/fourrée', 'hivernal/hivernale', 'boréal/boréale', 'argenté/argentée'], dur: ['givré/givrée', 'hivernal/hivernale', 'boréal/boréale', 'argenté/argentée'], fin: ['givré/givrée', 'boréal/boréale', 'cristallin/cristalline', 'argenté/argentée'] },
    tints: [['#6f8798', '#dfe8ee'], ['#455a70', '#b9cad6'], ['#8b8f97', '#e8e2d0']] },
  { upTo: 30, adj: { souple: ['cendré/cendrée', 'ardent/ardente', 'noirci/noircie', 'braisé/braisée'], dur: ['noirci/noircie', 'ardent/ardente', 'vitrifié/vitrifiée', 'volcanique'], fin: ['ardent/ardente', 'volcanique', 'noirci/noircie', 'incandescent/incandescente'] },
    tints: [['#33292a', '#d2552a'], ['#4a2420', '#e88a35'], ['#26262b', '#b5452a']] },
  { upTo: Infinity, adj: { souple: ['astral/astrale', 'constellé/constellée', 'stellaire', 'insondable'], dur: ['astral/astrale', 'constellé/constellée', 'stellaire', 'météorique'], fin: ['astral/astrale', 'constellé/constellée', 'stellaire', 'insondable'] },
    tints: [['#2b3448', '#d9c47a'], ['#3a3148', '#c9b8e0'], ['#1f3a40', '#a8d8c8']] },
];
export const originOf = (ilvl: number) => ORIGINS.find((o) => ilvl <= o.upTo)!;
const WORN: Record<Matter, string[]> = {
  souple: ['usé/usée', 'rapiécé/rapiécée', 'élimé/élimée', 'délavé/délavée'], dur: ['usé/usée', 'cabossé/cabossée', 'rouillé/rouillée', 'ébréché/ébréchée'], fin: ['usé/usée', 'terni/ternie', 'fêlé/fêlée', 'modeste'],
};
const matterOf = (slot: Slot, k: { armor?: ArmorType; weapon?: WeaponType; offhand?: OffhandType }): Matter =>
  k.offhand === 'livre' || k.armor === 'tissu' || k.armor === 'cuir' || slot === 'cape' ? 'souple'
    : k.offhand === 'orbe' || k.weapon === 'baton' || k.weapon === 'baguette' || k.weapon === 'arc' || slot === 'cou' || slot === 'bijou' || slot.startsWith('anneau') ? 'fin' : 'dur';

/** Le suffixe annonce les deux statistiques secondaires dominantes : [rare, épique]. */
export const TRAITS: { stats: [Secondary, Secondary]; rare: string; epic: string }[] = [
  { stats: ['critique', 'degatsCrit'], rare: 'de l’Épervier', epic: 'du Regard sans pitié' },
  { stats: ['critique', 'hate'], rare: 'du Lynx', epic: 'des Mille Entailles' },
  { stats: ['hate', 'endurance'], rare: 'du Lévrier', epic: 'du Souffle infini' },
  { stats: ['hate', 'degatsCrit'], rare: 'de la Guêpe', epic: 'de l’Orage d’été' },
  { stats: ['degatsCrit', 'rupture'], rare: 'du Bourreau', epic: 'de la Dernière Sentence' },
  { stats: ['rupture', 'reduction'], rare: 'du Bélier', epic: 'du Rempart brisé' },
  { stats: ['volDeVie', 'critique'], rare: 'de la Sangsue', epic: 'du Festin rouge' },
  { stats: ['reduction', 'soinsRecus'], rare: 'du Veilleur', epic: 'de la Veille éternelle' },
  { stats: ['reduction', 'volDeVie'], rare: 'du Sanglier', epic: 'du Vieux Solitaire' },
  { stats: ['endurance', 'rupture'], rare: 'de l’Ours', epic: 'de la Montagne qui marche' },
  { stats: ['soinsRecus', 'hate'], rare: 'de la Source', epic: 'de l’Aube promise' },
  { stats: ['chance', 'critique'], rare: 'de la Pie', epic: 'du Trésor des fous' },
  { stats: ['vitesse', 'hate'], rare: 'du Renard', epic: 'des Quatre Chemins' },
];

// ───────────── Apparences
export const variantOf = (ilvl: number, r: Rarity): Variant => 'abc'[Math.max(0, Math.min(2, (ilvl > 20 ? 2 : ilvl > 10 ? 1 : 0) + (rarityRank(r) >= 3 ? 1 : 0)))] as Variant;
export const tierOf = (ilvl: number, r: Rarity, max: number) => Math.min(max, 1 + Math.floor(Math.min(ilvl, 30) / 30 * (max - 0.01)) + (rarityRank(r) >= 3 ? 1 : 0));
/** Mélange deux couleurs « #rrggbb ». */
export function mix(a: string, b: string, t: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
/** Un commun est terne et gris, un rare franc, un épique profond et rehaussé de laiton. */
export function tintOf([main, accent]: [string, string], r: Rarity): [string, string] {
  if (r === 'commun') return [mix(main, '#7d7466', 0.6), mix(accent, '#7d7466', 0.65)];
  if (r === 'inhabituel') return [mix(main, '#7d7466', 0.2), mix(accent, '#7d7466', 0.25)];
  if (r === 'rare') return [main, accent];
  return [mix(main, '#1b1510', 0.25), mix(accent, '#e8b64f', 0.5)];
}

export interface Kind { armor?: ArmorType; weapon?: WeaponType; offhand?: OffhandType }
/** Clé de modèle du catalogue d'équipement et nom commun qui lui correspond. */
export function modelOf(slot: Slot, ilvl: number, r: Rarity, k: Kind): { model: string; name: string; g: Gender } {
  if (k.weapon) { const n = tierOf(ilvl, r, 4); return { model: `${k.weapon}_${n}`, ...noun(WEAPON_NOUNS[k.weapon][n - 1]) }; }
  if (k.offhand) { const l = OFFHAND_NOUNS[k.offhand], n = tierOf(ilvl, r, l.length); return { model: `${k.offhand}_${n}`, ...noun(l[n - 1]) }; }
  const v = variantOf(ilvl, r), i = 'abc'.indexOf(v);
  if (k.armor && isArmorSlot(slot)) return { model: `${k.armor}_${v}_${slot}`, ...noun(ARMOR_NOUNS[k.armor][slot][i]) };
  const s = slot === 'anneau2' ? 'anneau1' : slot;
  return { model: s === 'cape' ? `cape_${v}` : `${s === 'anneau1' ? 'anneau' : s}_${i + 1}`, ...noun(MISC_NOUNS[s]![i]) };
}
export const makeLook = (model: string, tint: [string, string], glow?: string): ItemLook => ({ model, tint, icon: `item/${model}`, ...(glow ? { glow } : {}) });

/** Nom complet et accordé. pick tire un élément d'une liste. */
export function itemName(slot: Slot, ilvl: number, r: Rarity, k: Kind, trait: number, pick: <T>(a: readonly T[]) => T): string {
  const n = modelOf(slot, ilvl, r, k), m = matterOf(slot, k);
  if (r === 'commun') return `${n.name} ${accorde(pick(WORN[m]), n.g)}`;
  if (rarityRank(r) >= 3) return `${n.name} ${TRAITS[trait].epic}`;
  const adj = accorde(pick(originOf(ilvl).adj[m]), n.g);
  return r === 'inhabituel' ? `${n.name} ${adj}` : `${n.name} ${adj} ${TRAITS[trait].rare}`;
}

// ───────────── Ensembles : 3 par type d'armure, 5 pièces, bonus à 2 et 4 pièces
export const SET_SLOTS: ArmorSlot[] = ['tete', 'epaules', 'torse', 'mains', 'jambes'];
export interface SetDef { id: string; name: string; suffix: string; armor: ArmorType; from: number; trait: number; tint: [string, string]; glow?: string; flavor: string; two: { desc: string; effects: TalentEffect[] }; four: { desc: string; effects: TalentEffect[] } }
const stat = (stat: Extract<TalentEffect, { t: 'stat' }>['mod']['stat'], add?: number, mul?: number): TalentEffect => ({ t: 'stat', mod: { stat, ...(add ? { add } : {}), ...(mul ? { mul } : {}) } });
const special = (id: string, value = 1): TalentEffect => ({ t: 'special', id, value });
export const SETS: SetDef[] = [
  { id: 'cendrier', name: 'Cénacle des cendres', suffix: 'du Cénacle des cendres', armor: 'tissu', from: 6, trait: 3, tint: ['#5a2a22', '#e88a35'], flavor: 'Ils se réunissaient autour d’un feu. Il n’en est resté que le feu.',
    two: { desc: '+5 % de dégâts.', effects: [stat('degats', 0, 5)] }, four: { desc: 'Chaque sixième sort lancé fait tomber une braise du ciel sur votre cible : 260 % de puissance dans un rayon de 4 m.', effects: [special('ens_cendrier')] } },
  { id: 'noyes', name: 'Chœur des noyés', suffix: 'du Chœur des noyés', armor: 'tissu', from: 14, trait: 10, tint: ['#2f4d52', '#b9c9a8'], flavor: 'Ils chantent sous l’eau. On ne comprend que le refrain.',
    two: { desc: '+10 % de soins reçus, +6 % de vie.', effects: [stat('soinsRecus', 10), stat('vie', 0, 6)] }, four: { desc: 'Perdre 25 % de votre vie en moins de 4 s vous enveloppe d’une vague : bouclier de 350 % de puissance et ennemis repoussés. Recharge 20 s.', effects: [special('ens_noyes')] } },
  { id: 'lune', name: 'Lune d’ambre', suffix: 'de la Lune d’ambre', armor: 'tissu', from: 22, trait: 0, tint: ['#3b2f4a', '#e0a94c'], glow: '#e0a94c', flavor: 'Une nuit par an, elle brille du même jaune que les lanternes.',
    two: { desc: '+4 % de chance de critique.', effects: [stat('critique', 4)] }, four: { desc: 'Une esquive parfaite fait éclater un croissant de lune : 320 % de puissance autour de vous, et vos temps de recharge avancent de 2 s.', effects: [special('ens_lune')] } },
  { id: 'crepuscule', name: 'Crépuscule', suffix: 'du Crépuscule', armor: 'cuir', from: 6, trait: 12, tint: ['#3a2b30', '#b5713a'], flavor: 'L’heure où les gardes bâillent.',
    two: { desc: '+6 % de vitesse de déplacement.', effects: [stat('vitesse', 6)] }, four: { desc: 'Après une roulade, votre prochaine touche dans les 2 s inflige 120 % de puissance en plus et rend 15 points d’endurance.', effects: [special('ens_crepuscule')] } },
  { id: 'scarabee', name: 'Scarabée d’or', suffix: 'du Scarabée d’or', armor: 'cuir', from: 14, trait: 11, tint: ['#7a4a22', '#f0c14f'], flavor: 'Le roi en portait un sur chaque paupière.',
    two: { desc: '+12 % de chance de butin.', effects: [stat('chance', 12)] }, four: { desc: 'Chaque ennemi tué donne Fièvre de l’or : +5 % de hâte et +3 % de dégâts pendant 8 s, jusqu’à 5 fois.', effects: [special('ens_scarabee')] } },
  { id: 'loup', name: 'Loup blanc', suffix: 'du Loup blanc', armor: 'cuir', from: 22, trait: 1, tint: ['#c9cfd4', '#5f7f98'], glow: '#8fd0ea', flavor: 'La meute ne vous a pas choisi. Elle a cessé de vous poursuivre.',
    two: { desc: '+4 % de hâte.', effects: [stat('hate', 4)] }, four: { desc: 'Vos coups sur un ennemi à moins de 35 % de vie infligent 25 % de dégâts en plus et vous soignent de 12 % de puissance.', effects: [special('ens_loup')] } },
  { id: 'meute', name: 'Meute rousse', suffix: 'de la Meute rousse', armor: 'mailles', from: 6, trait: 0, tint: ['#7a3b20', '#d9a24a'], flavor: 'À la tombée du jour, la lisière prend leur couleur.',
    two: { desc: '+4 % de chance de critique.', effects: [stat('critique', 4)] }, four: { desc: 'Vos coups critiques lancent un croc spectral qui poursuit la cible : 90 % de puissance. Recharge 0,8 s.', effects: [special('ens_meute')] } },
  { id: 'enclume', name: 'Enclume chantante', suffix: 'de l’Enclume chantante', armor: 'mailles', from: 14, trait: 9, tint: ['#4a4038', '#e0662a'], flavor: 'Frappée trois fois à minuit, elle donne encore le la.',
    two: { desc: '+12 % de puissance de Rupture.', effects: [stat('rupture', 12)] }, four: { desc: 'Chaque troisième coup lourd abat une enclume de feu : 300 % de puissance dans un rayon de 5 m et un surplus de Rupture.', effects: [special('ens_enclume')] } },
  { id: 'marees', name: 'Marées de fer', suffix: 'des Marées de fer', armor: 'mailles', from: 22, trait: 2, tint: ['#40566a', '#cfe0e0'], glow: '#5cc4a8', flavor: 'Avancer, reculer, avancer encore : la mer gagne toujours comme ça.',
    two: { desc: '+15 d’endurance maximale.', effects: [stat('endurance', 15)] }, four: { desc: 'Le dash déclenche une lame de fond : 160 % de puissance devant vous. Chaque ennemi touché vous rend 8 points d’endurance.', effects: [special('ens_marees')] } },
  { id: 'contremaitre', name: 'Contremaître', suffix: 'du Contremaître', armor: 'plaques', from: 6, trait: 5, tint: ['#5c4a34', '#c97a3a'], flavor: 'Le règlement intérieur est gravé dans la jambière gauche.',
    two: { desc: '+12 % de puissance de Rupture.', effects: [stat('rupture', 12)] }, four: { desc: 'Rompre la garde d’un ennemi fait trembler le sol : 350 % de puissance dans un rayon de 7 m et +15 % de hâte pendant 8 s.', effects: [special('ens_contremaitre')] } },
  { id: 'serment', name: 'Premier Serment', suffix: 'du Premier Serment', armor: 'plaques', from: 14, trait: 7, tint: ['#8a8578', '#d9b45a'], flavor: '« Tant que je me tiens là, il ne passe rien. »',
    two: { desc: '+8 % de vie, 3 % de dégâts subis en moins.', effects: [stat('vie', 0, 8), stat('reduction', 3)] }, four: { desc: 'Une parade réussie vous donne un bouclier de 200 % de puissance et renvoie une onde sacrée : 180 % de puissance devant vous.', effects: [special('ens_serment')] } },
  { id: 'braisesombre', name: 'Braise sombre', suffix: 'de la Braise sombre', armor: 'plaques', from: 22, trait: 4, tint: ['#2a2224', '#e0502a'], glow: '#e0662a', flavor: 'Vulkhar n’a jamais enlevé la sienne. Il ne le pouvait plus.',
    two: { desc: '+5 % de dégâts.', effects: [stat('degats', 0, 5)] }, four: { desc: 'Sous 50 % de vie, vous entrez en Fournaise : +22 % de dégâts et 6 % de vol de vie.', effects: [special('ens_braisesombre')] } },
];
export const SET_BY_ID: Record<string, SetDef> = Object.fromEntries(SETS.map((s) => [s.id, s]));
/** Une pièce d’ensemble suit la silhouette épique de son niveau. */
export const setPiece = (s: SetDef, slot: ArmorSlot, ilvl: number) => { const m = modelOf(slot, ilvl, 'epique', { armor: s.armor }); return { model: m.model, name: `${m.name} ${s.suffix}` }; };
