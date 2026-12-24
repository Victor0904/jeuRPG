// Calculs des fenêtres, sans DOM : tri et filtres du sac, statistiques expliquées, état des talents, chances de butin d'un boss, difficulté.
import { CLASSES } from '../../data/classes';
import { BOSSES, type BossDef } from '../../data/bosses';
import { CLASS_GEAR, modelOf, rarityRank, SECONDARY, SLOTS, TWO_HAND, type Kind } from '../../data/items';
import { HEROIC_UPGRADE, LOOT, odds } from '../../data/loot';
import { POWERS, type PowerDef } from '../../data/powers';
import { armorReduction, basePower, heroHp, MAX_LEVEL, ZERO } from '../../sim/curves';
import { canEquip, compare, gearStats, junk } from '../../sim/inventory';
import { canUsePower } from '../../sim/loot';
import type { AbilityDef, Action, ClassDef, DungeonId, Effect, Item, PlayerState, Rarity, Slot, StatKey, Stats, TalentDef } from '../../sim/types';

const FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }), n1 = (x: number) => FR.format(Math.round(x * 10) / 10);

// ───────────── Sac
export type Filtre = 'tout' | 'armes' | 'armures' | 'bijoux' | 'mieux';
const BIJOUX: Slot[] = ['cou', 'anneau1', 'anneau2', 'bijou'];
/** gain total (dégâts + survie, en %) si l'objet est porté ; null s'il ne peut pas l'être */
export function gain(st: PlayerState, it: Item): number | null { if (!canEquip(st, it).ok) return null; const c = compare(st, it); return c.degats + c.survie; }
export const FILTRES: { id: Filtre; texte: string; icone: string; garde(st: PlayerState, it: Item): boolean }[] = [
  { id: 'tout', texte: 'Tout', icone: 'ui/sac', garde: () => true },
  { id: 'armes', texte: 'Armes et mains gauches', icone: 'ui/leger', garde: (_, it) => !!(it.weapon || it.offhand) },
  { id: 'armures', texte: 'Armures et capes', icone: 'vide/torse', garde: (_, it) => !!it.armor || it.slot === 'cape' },
  { id: 'bijoux', texte: 'Bijoux', icone: 'vide/anneau1', garde: (_, it) => BIJOUX.includes(it.slot) },
  { id: 'mieux', texte: 'Améliorations', icone: 'ui/mieux', garde: (st, it) => (gain(st, it) ?? 0) >= 0.15 },
];
export type Tri = 'rarete' | 'niveau' | 'place' | 'gain';
export const TRIS: { id: Tri; texte: string }[] = [{ id: 'rarete', texte: 'Rareté' }, { id: 'niveau', texte: 'Niveau d’objet' }, { id: 'place', texte: 'Emplacement' }, { id: 'gain', texte: 'Gain pour vous' }];
/** Nouvel ordre du sac (uids). À égalité : rareté, puis niveau, puis emplacement, puis nom. */
export function trie(st: PlayerState, tri: Tri): string[] {
  const place = (it: Item) => (it.slot === 'arme' ? -2 : it.slot === 'gauche' ? -1 : SLOTS.indexOf(it.slot));
  const cles: Record<Tri, (it: Item) => number> = { rarete: (it) => -rarityRank(it.rarity), niveau: (it) => -it.ilvl, place, gain: (it) => -(gain(st, it) ?? -1e6) };
  const suite = [cles[tri], cles.rarete, cles.niveau, cles.place];
  return st.bag.map((it) => ({ it, k: suite.map((f) => f(it)) })).sort((a, b) => { for (let i = 0; i < suite.length; i++) if (a.k[i] !== b.k[i]) return a.k[i] - b.k[i]; return a.it.name.localeCompare(b.it.name, 'fr'); }).map((x) => x.it.uid);
}
/** Ce que vend « vendre le rebut » : jamais un objet verrouillé, amélioré, d'ensemble ou à pouvoir. garde : laisse de côté ce qui améliorerait le héros. */
export const rebut = (st: PlayerState, max: Rarity, garde = true) => junk(st, max).filter((it) => !(garde && (gain(st, it) ?? 0) >= 0.15));
/** Niveau d'objet moyen ; une arme à deux mains compte pour les deux mains. */
export function niveauObjet(st: PlayerState): number {
  const deux = !!st.equip.arme?.weapon && TWO_HAND.has(st.equip.arme.weapon), sansGauche = deux || !CLASS_GEAR[st.cls].offhands.length;
  let s = 0; for (const k of SLOTS) s += (k === 'gauche' && sansGauche ? st.equip.arme : st.equip[k])?.ilvl ?? 0;
  return Math.round(s / SLOTS.length);
}

/** Où trouver une apparence : niveau d'objet à partir duquel un rare, puis un épique, la porte (0 : jamais). null : réservée aux légendaires. */
export function origineLook(model: string, slot: Slot, k: Kind): { rare: number; epique: number } | null {
  const des = (r: Rarity) => { for (let n = 1; n <= MAX_LEVEL; n++) if (modelOf(slot, n, r, k).model === model) return n; return 0; }, rare = des('rare'), epique = des('epique');
  return rare || epique ? { rare, epique } : null;
}

// ───────────── Statistiques expliquées
export const GROUPES: { titre: string; stats: StatKey[] }[] = [
  { titre: 'Attaque', stats: ['critique', 'degatsCrit', 'hate', 'rupture'] },
  { titre: 'Défense', stats: ['reduction', 'volDeVie', 'soinsRecus'] },
  { titre: 'Aventure', stats: ['endurance', 'vitesse', 'chance'] },
];
const BRUTE: StatKey[] = ['puissance', 'vie', 'armure', 'endurance'];
export const valeur = (k: StatKey, v: number) => (BRUTE.includes(k) ? FR.format(Math.round(v)) : `${n1(v)} %`);
/** Ce que fait la statistique, avec les chiffres du héros. */
export function explique(k: StatKey, s: Stats, st: PlayerState): string {
  switch (k) {
    case 'puissance': return `Multiplie tous vos dégâts et tous vos soins. Un coup à 100 % de la puissance inflige ${FR.format(Math.round(s.puissance))} points avant critique et armure.`;
    case 'vie': return 'Vos points de vie au maximum. Un coup normal d’un monstre de votre niveau en retire environ 8 %.';
    case 'armure': return `Réduit de ${n1(armorReduction(s.armure, st.level) * 100)} % les dégâts d’un ennemi de niveau ${st.level}. Plafond : 60 %.`;
    case 'critique': return `Chance qu’un coup ou un soin soit critique : il est alors augmenté de ${n1(s.degatsCrit)} %.`;
    case 'degatsCrit': return `Ce qu’un critique ajoute. Avec votre chance de critique, cela fait ${n1((s.critique * s.degatsCrit) / 100)} % de dégâts en plus en moyenne.`;
    case 'hate': return 'Accélère attaques, incantations et recharges. Plafond : 120 %.';
    case 'rupture': return 'Remplit plus vite la jauge de Rupture des élites et des boss. Pleine, elle les laisse étourdis et vulnérables.';
    case 'reduction': return 'Retire cette part de tous les dégâts subis, après l’armure. Plafond : 75 %.';
    case 'volDeVie': return 'Rend cette part des dégâts infligés sous forme de vie.';
    case 'soinsRecus': return 'Augmente tous les soins que vous recevez, potions comprises.';
    case 'endurance': return `Se dépense en roulades (25) et en sprint, revient de 28 par seconde. Vous tenez ${Math.floor(s.endurance / 25)} roulades d’affilée.`;
    case 'vitesse': return `Vous courez à ${n1(7 * (1 + s.vitesse / 100))} m/s. Vaut aussi pour le galop.`;
    case 'chance': return 'Augmente la part d’objets rares, épiques, légendaires et de reliques dans le butin.';
  }
}
/** D'où vient la valeur : niveau, équipement, puis talents, ensembles et effets en cours. */
export function sources(k: StatKey, s: Stats, st: PlayerState): [string, number][] {
  const c = CLASSES[st.cls], g = gearStats(st)[k] ?? 0, mul = k === 'vie' ? c.hpMul : k === 'armure' ? c.armorMul : 1;
  const base = k === 'puissance' ? basePower(st.level) : k === 'vie' ? heroHp(st.level) * 0.6 * mul : ZERO[k], reste = s[k] - base - g * mul;
  const l: [string, number][] = [[k === 'puissance' || k === 'vie' ? `Niveau ${st.level}` : 'De base', base], ['Équipement', g * mul], ['Talents, ensembles et effets', reste]];
  return l.filter(([, v]) => Math.abs(v) >= (BRUTE.includes(k) ? 0.5 : 0.05));
}

// ───────────── Talents : mêmes règles que le noyau (sim.cmd « talent »)
export function points(st: PlayerState, c: ClassDef): { branches: [number, number, number]; libres: number } {
  const b: [number, number, number] = [0, 0, 0]; for (const t of c.talents) b[t.branch] += st.talents[t.id] ?? 0;
  return { branches: b, libres: Math.max(0, st.level - 1 - b[0] - b[1] - b[2]) };
}
export interface EtatTalent { rang: number; etat: 'verrouille' | 'ouvert' | 'entame' | 'plein'; ok: boolean; conditions: { texte: string; ok: boolean }[] }
export function etatTalent(st: PlayerState, c: ClassDef, t: TalentDef): EtatTalent {
  const p = points(st, c), rang = st.talents[t.id] ?? 0, q = t.requires ? c.talents.find((x) => x.id === t.requires) : undefined, conditions: EtatTalent['conditions'] = [];
  if (t.need) conditions.push({ texte: `${t.need} points dans ${c.branches[t.branch]}`, ok: p.branches[t.branch] >= t.need });
  if (q) conditions.push({ texte: `« ${q.name} » au rang ${q.maxRank}`, ok: (st.talents[q.id] ?? 0) >= q.maxRank });
  const ouvert = conditions.every((x) => x.ok), etat = rang >= t.maxRank ? 'plein' : rang ? 'entame' : ouvert ? 'ouvert' : 'verrouille';
  return { rang, etat, ok: ouvert && rang < t.maxRank && p.libres > 0, conditions };
}
/** Description d'un talent découpée autour de {v}, pour faire ressortir la valeur. */
export const morceaux = (t: TalentDef, rang: number): { texte: string; v?: boolean }[] =>
  t.desc.replace(/^Clé de voûte\. /, '').split('{v}').flatMap((x, i) => (i ? [{ texte: n1((t.v ?? 1) * Math.max(1, rang)), v: true }, { texte: x }] : [{ texte: x }])).filter((x) => x.texte);

// ───────────── Sorts
const effets = (a: Action): Effect[] => (a.t === 'elan' ? a.hit ?? [] : a.t === 'zone' ? [...a.effects, ...(a.allies ?? [])] : 'effects' in a ? a.effects ?? [] : []);
/** Texte du sort : pourcentages réels (talents compris) et montant pour la puissance donnée, entre parenthèses. */
export function texteChiffre(def: AbilityDef, puissance: number): { texte: string; v?: boolean }[] {
  const coefs = def.actions.flatMap(effets).filter((e) => e.t === 'degats' || e.t === 'soin').map((e) => (e as { coef: number }).coef), out: { texte: string; v?: boolean }[] = [];
  for (const m of def.desc.split(/(\{\d\} %)/)) { const i = /^\{(\d)\} %$/.exec(m); if (i) { const c = coefs[+i[1]] ?? 0; out.push({ texte: `${n1(c * 100)} % (${FR.format(Math.round(c * puissance))})`, v: true }); } else if (m) out.push({ texte: m.replace(/\{(\d)\}/g, (_, d) => n1((coefs[+d] ?? 0) * 100)) }); }
  return out;
}
export const CIBLE: Record<AbilityDef['target'], string> = { aucune: 'Autour de vous', ennemi: 'Ennemi ciblé', visee: 'Zone visée', direction: 'Devant vous' };
/** Coût, recharge, incantation, portée : ce qui s'applique, en clair. */
export function fiche(def: AbilityDef, c: ClassDef): [string, string][] {
  const l: [string, string][] = [];
  if (def.cost) l.push(['Coût', `${def.cost} ${c.res.name}`]);
  if (def.cost2 && c.res2) l.push([def.cost ? 'Et' : 'Coût', `${def.cost2} ${c.res2.name}`]);
  if (def.gain) l.push(['Rend', `${n1(def.gain)} ${c.res.name}`]);
  if (def.gain2 && c.res2) l.push(['Donne', `${n1(def.gain2)} ${c.res2.name}`]);
  l.push(['Recharge', def.cd ? `${n1(def.cd)} s${(def.charges ?? 1) > 1 ? ` (${def.charges} charges)` : ''}` : 'aucune']);
  l.push(['Incantation', def.channel ? `canalisé, ${n1(def.channel.dur)} s` : def.cast ? `${n1(def.cast)} s` : 'instantané']);
  if (def.range > 0) l.push(['Portée', `${n1(def.range)} m`]);
  l.push(['Cible', CIBLE[def.target]]);
  return l;
}

// ───────────── Donjons
export const bossDe = (id: DungeonId): BossDef | undefined => Object.values(BOSSES).find((b) => b.instance === id);
export const RARETES_BOSS: Rarity[] = ['inhabituel', 'rare', 'epique', 'legendaire', 'relique'];
export interface ButinBoss { raretes: { r: Rarity; pct: number }[]; objets: { nom: string; slot: Slot; pct: number; saveur: string; tint: [string, string] }[]; pouvoirs: { p: PowerDef; pct: number }[] }
/** Chance (%) d'obtenir AU MOINS un objet de chaque rareté, puis les objets propres au boss. Mêmes tables que src/sim/loot.ts et src/sim/boss/index.ts. */
export function butinBoss(b: BossDef, st: PlayerState, o: { chance?: number; heroique?: boolean; premiere?: boolean } = {}): ButinBoss {
  const tirages = [...LOOT.boss, ...(o.premiere ? LOOT.premiere : [])].map((r) => {
    const w = odds(r, o.chance, st.pity.legendaire); if (o.heroique) { const k = (w.rare * HEROIC_UPGRADE) / 100; w.rare -= k; w.epique += k; }
    return { ...w, k: r.chance / 100 };
  });
  const auMoins = (f: (t: (typeof tirages)[number]) => number) => (1 - tirages.reduce((q, t) => q * (1 - (t.k * f(t)) / 100), 1)) * 100;
  const usables = (r: Rarity) => Object.values(POWERS).filter((p) => p.rarity === r && canUsePower(st.cls, p));
  const eus = new Set([...st.bag, ...Object.values(st.equip)].map((i) => i?.power)), poids = (p: PowerDef) => (p.source === b.id ? 6 : 1) * (eus.has(p.id) ? 0.33 : 1);
  const pouvoirs = (['legendaire', 'relique'] as const).flatMap((r) => { const l = usables(r), somme = l.reduce((s, p) => s + poids(p), 0); return l.filter((p) => p.source === b.id).map((p) => ({ p, pct: auMoins((t) => (t[r] * poids(p)) / somme) })); });
  return {
    raretes: RARETES_BOSS.map((r) => ({ r, pct: auMoins((t) => t[r]) })).filter((x) => x.pct > 0.05),
    objets: b.butin.filter((x) => x.slot !== 'gauche' || CLASS_GEAR[st.cls].offhands.length).map((x) => ({ nom: x.name, slot: x.slot, pct: x.chance * (o.heroique ? 1.6 : 1) * 100, saveur: x.flavor, tint: x.tint })), pouvoirs,
  };
}
/** Pour un pourcentage lisible : 0,8 % ; 12 % ; > 99 % jamais arrondi à 100. */
export const pourcent = (p: number) => (p >= 99.5 && p < 100 ? '99 %' : p < 10 ? `${n1(p)} %` : `${Math.round(p)} %`);
export const niveauInstance = (niveau: number, heroique: boolean, faille: boolean) => (heroique || faille ? MAX_LEVEL : niveau);
export function difficulte(hero: number, lieu: number): { texte: string; ton: 'facile' | 'juste' | 'dur' | 'mortel' } {
  const d = lieu - hero;
  return d <= -3 ? { texte: 'Sans danger', ton: 'facile' } : d <= 1 ? { texte: 'À votre portée', ton: 'juste' } : d <= 3 ? { texte: 'Difficile', ton: 'dur' } : d <= 5 ? { texte: 'Pour joueur averti', ton: 'dur' } : { texte: 'Presque suicidaire', ton: 'mortel' };
}
