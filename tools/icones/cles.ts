// Toutes les clés d'icônes que le jeu peut demander, lues dans les données et le code. npx tsx tools/icones/cles.ts > fichier.json
// Les familles sans données sont des Record complets : si un type gagne une valeur, tsc réclame son icône ici.
import fs from 'node:fs';
import path from 'node:path';
import { CLASSES } from '../../src/data/classes/index.ts';
import { WEAPONS } from '../../src/data/weapons.ts';
import { STATUSES } from '../../src/data/statuses.ts';
import { ARMORS, ARMOR_SLOTS, modelOf, OFFHAND_LABEL, RARITIES, SLOTS, WEAPON_LABEL, type Kind } from '../../src/data/items.ts';
import { POWERS } from '../../src/data/powers.ts';
import { AFFIXES } from '../../src/data/affixes.ts';
import { QUESTS } from '../../src/data/quests.ts';
import '../../src/sim/index.ts';
import { registry, type SimApi } from '../../src/sim/api.ts';
import type { OffhandType, RaceId, Rank, School, StatKey, WeaponType, ZoneId } from '../../src/sim/types.ts';
import type { Npc, PoiKind } from '../../src/world/types.ts';

export interface Cle { cle: string; nom: string; desc: string; ecole: string }
const out = new Map<string, Cle>();
const put = (cle: string, nom: string, desc = '', ecole = '') => { if (!out.has(cle)) out.set(cle, { cle, nom, desc, ecole }); };

for (const c of Object.values(CLASSES)) {
  for (const a of [...c.abilities, c.ult]) put(a.icon, a.name, a.desc, a.school);
  for (const t of c.talents) put(t.icon, t.name, t.desc);
  put('classe/' + c.id, c.name);
}
for (const w of Object.values(WEAPONS)) for (const a of [...w.light, w.heavy, w.heavyCharged, w.art]) put(a.icon, a.name, a.desc, a.school);
for (const m of Object.values(registry.data.monsters)) for (const a of m.abilities) put(a.icon, a.name, a.desc, a.school);
for (const s of [...Object.values(STATUSES), ...Object.values(registry.statuses)]) put(s.icon, s.name, s.desc, s.school);
for (const c of Object.values(registry.data.consumables)) put(c.icon, c.name, c.desc);
for (const a of Object.values(AFFIXES)) put('affixe/' + a.id, a.name, a.desc);
for (const q of Object.values(QUESTS)) for (const o of q.objectives as { icon?: string; item?: string }[]) if (o.icon) put(o.icon, o.item ?? o.icon);

// tous les modèles d'objets que modelOf peut rendre, plus les légendaires d'arme et les bijoux uniques
const genres: Kind[] = [...(Object.keys(WEAPON_LABEL) as WeaponType[]).map((weapon) => ({ weapon })), ...(Object.keys(OFFHAND_LABEL) as OffhandType[]).map((offhand) => ({ offhand }))];
for (let ilvl = 1; ilvl <= 40; ilvl++) for (const r of RARITIES) {
  for (const k of genres) { const m = modelOf(k.weapon ? 'arme' : 'gauche', ilvl, r, k); put('item/' + m.model, m.name); }
  for (const armor of ARMORS) for (const s of ARMOR_SLOTS) { const m = modelOf(s, ilvl, r, { armor }); put('item/' + m.model, m.name); }
  for (const s of ['cou', 'cape', 'anneau1', 'bijou'] as const) { const m = modelOf(s, ilvl, r, {}); put('item/' + m.model, m.name); }
}
for (const p of Object.values(POWERS)) {
  if (p.kind.weapon) put(`item/${p.kind.weapon}_leg`, p.name);
  else if (/^(cou|anneau|bijou)/.test(p.slot)) put('item/pw_' + p.id, p.name);
}

// familles de l'interface
const famille = (f: string, r: Record<string, 1>) => { for (const k in r) put(f + '/' + k, k); };
famille('ecole', { physique: 1, feu: 1, givre: 1, arcane: 1, ombre: 1, sacre: 1, nature: 1, sang: 1, foudre: 1, temps: 1 } satisfies Record<School, 1>);
famille('stat', { puissance: 1, vie: 1, armure: 1, critique: 1, degatsCrit: 1, hate: 1, vitesse: 1, volDeVie: 1, reduction: 1, soinsRecus: 1, endurance: 1, rupture: 1, chance: 1, degats: 1 } satisfies Record<StatKey | 'degats', 1>);
famille('vide', Object.fromEntries([...SLOTS, 'potion', 'sort'].map((s) => [s, 1])));
famille('meteo', { clair: 1, nuages: 1, pluie: 1, orage: 1, brume: 1, neige: 1, blizzard: 1, sable: 1, cendres: 1, aurore: 1, nuit: 1 } satisfies Record<SimApi['weather']['kind'] | 'nuit', 1>);
famille('poi', { village: 1, capitale: 1, donjon: 1, mine: 1, autel: 1, camp: 1, ruines: 1, tour: 1, champion: 1, panorama: 1, coffre: 1, faille: 1 } satisfies Record<PoiKind, 1>);
famille('pnj', { quete: 1, marchand: 1, forge: 1, transmo: 1, ecurie: 1, garde: 1, habitant: 1, failles: 1 } satisfies Record<Npc['role'], 1>);
famille('rang', { normal: 1, elite: 1, rare: 1, ultra: 1, boss: 1 } satisfies Record<Rank, 1>);
famille('race', { humain: 1, elfe: 1, orque: 1 } satisfies Record<RaceId, 1>);
famille('zone', { valdore: 1, ambrelune: 1, fangebrume: 1, cendrecarlate: 1, givrefer: 1, obsidienne: 1, hautebrise: 1 } satisfies Record<ZoneId, 1>);
famille('ui', { roulade: 1, dash: 1, saut: 1, monture: 1 });                 // pseudo-capacités de src/sim/player.ts, clé composée
famille('manette', Object.fromEntries('croix rond carre triangle l1 r1 l2 r2 l3 r3 haut bas gauche droite dpad stick_g stick_d pave options'.split(' ').map((b) => [b, 1])));
famille('touche', Object.fromEntries('souris souris_g souris_m souris_d souris_4 souris_5 espace maj tab entree fleche_h fleche_b fleche_g fleche_d'.split(' ').map((b) => [b, 1])));

// clés écrites en toutes lettres dans le code de l'interface, d'où qu'elles viennent
const src = path.resolve(import.meta.dirname, '../../src');
for (const f of fs.readdirSync(src, { recursive: true, encoding: 'utf8' })) if (/\.ts$/.test(f) && !/icons\.ts$|^labs/.test(f))
  for (const [, cle] of fs.readFileSync(path.join(src, f), 'utf8').matchAll(/['"`]((?:item|sort|talent|statut|ui|ecole|classe|stat|vide|meteo|affixe|poi|pnj|rang|race|zone|manette|touche)\/[a-z0-9_]+)['"`]/gi)) put(cle, cle.split('/')[1]);

export const CLES = [...out.values()];
if (process.argv[1]?.endsWith('cles.ts')) console.log(JSON.stringify(CLES, null, 1));
