// Les 40 pouvoirs légendaires et reliques (objet unique + effet), et le code des bonus d'ensemble à 4 pièces.
// Chaque effet est un passif de registry.passives, appelé par le noyau sur chaque événement tant que l'objet est porté (gearEffects).
import { registry, type Aim, type SimApi } from '../sim/api';
import type { AbilityDef, Action, Actor, Effect, School, SimEvent, Slot, StatusDef, TalentEffect } from '../sim/types';
import { ab, attire, cercle, cone, coup, deg, passif, proj, recharge, repousse, soin, st, zone } from './classes/outils';
import type { Kind } from './items';
import { STATUSES } from './statuses';
import { WEAPONS } from './weapons';

type Ev<T extends SimEvent['t']> = Extract<SimEvent, { t: T }>;
type Passive = (sim: SimApi, a: Actor, e: SimEvent, value: number) => void;
export interface PowerDef {
  id: string; name: string; desc: string; flavor: string; slot: Slot; kind: Kind; rarity: 'legendaire' | 'relique';
  trait: number;                                       // index dans TRAITS : statistiques secondaires dominantes
  tint: [string, string]; glow: string;
  source?: string;                                     // boss dont c'est un butin de choix (docs/CONCEPTION.md)
  effects: TalentEffect[];
}

// ───────────── Statuts propres aux pouvoirs
const buff = (id: string, name: string, dur: number, desc: string, o: Partial<StatusDef> = {}): StatusDef => ({ id, name, desc, dur, kind: 'buff', icon: 'statut/elan_parfait', ...o });
for (const s of [
  buff('pw_reflet', 'Reflet en retard', 3, 'Vos coups sont rejoués par votre reflet.', { icon: 'statut/hate', school: 'temps' }),
  buff('pw_enracine', 'Racines profondes', 4, 'Dégâts +18 %, dégâts subis −12 % tant que vous ne bougez pas.', { icon: 'statut/regeneration', school: 'nature', mods: [{ stat: 'degats', add: 18 }], taken: -12 }),
  buff('pw_noms', 'Noms rendus', 45, 'Dégâts +1 % par nom.', { icon: 'statut/malediction', school: 'arcane', maxStacks: 30, mods: [{ stat: 'degats', add: 1 }] }),
  buff('pw_elan', 'Longue route', 1.4, 'Dégâts +2 % par cumul. S’arrêter dissipe l’effet.', { icon: 'statut/foulee', maxStacks: 10, mods: [{ stat: 'degats', add: 2 }] }),
  buff('pw_bete', 'Bête acculée', 12, 'Hâte +4 % et dégâts +2 % par cumul.', { icon: 'statut/enrage', school: 'sang', maxStacks: 8, mods: [{ stat: 'hate', add: 4 }, { stat: 'degats', add: 2 }] }),
  buff('pw_lune_acier', 'Lune d’acier', 6, 'Votre prochaine attaque d’arme inflige 40 % de dégâts en plus.', {}),
  buff('pw_lune_esprit', 'Lune d’esprit', 6, 'Votre prochain sort inflige 40 % de dégâts en plus.', { school: 'arcane' }),
  buff('pw_sceau', 'Veille attentive', 8, 'Dégâts +5 % par capacité différente utilisée.', { school: 'sacre', maxStacks: 6, mods: [{ stat: 'degats', add: 5 }] }),
  buff('pw_carillon', 'Carillon', 8, 'Dégâts et hâte +20 %.', { mods: [{ stat: 'degats', add: 20 }, { stat: 'hate', add: 20 }] }),
  buff('pw_souffle', 'Souffle retenu', 30, 'À 3 cumuls, votre prochain coup lourd crache le feu.', { icon: 'statut/brulure', school: 'feu', maxStacks: 3 }),
  buff('pw_or', 'Fièvre de l’or', 8, 'Hâte +5 % et dégâts +3 % par cumul.', { maxStacks: 5, mods: [{ stat: 'hate', add: 5 }, { stat: 'degats', add: 3 }] }),
  buff('pw_fournaise', 'Fournaise', 2, 'Dégâts +22 %, vol de vie +6 %.', { icon: 'statut/enrage', school: 'feu', mods: [{ stat: 'degats', add: 22 }, { stat: 'volDeVie', add: 6 }] }),
  buff('pw_tremblement', 'Cadence de la mine', 8, 'Hâte +15 %.', { icon: 'statut/hate', mods: [{ stat: 'hate', add: 15 }] }),
  buff('pw_crepuscule', 'Entre chien et loup', 2, 'Votre prochaine touche inflige 120 % de puissance en plus.', { icon: 'statut/furtif', school: 'ombre' }),
  { ...buff('pw_fil', 'Fil de soie noire', 8, 'À 5 fils, la toile se referme.', { icon: 'statut/poison', school: 'nature', maxStacks: 5 }), kind: 'debuff' as const },
]) STATUSES[s.id] = s;

// ───────────── Outils
/** Capacité fictive : signe tout ce que font les pouvoirs, pour qu'ils ne se déclenchent jamais entre eux. */
export const PW: AbilityDef = ab('pw', 'Pouvoir d’objet', '', 'art', 0, 40, [], { target: 'aucune' });
const WEAPON_KIND = new Map<string, 'leger' | 'lourd' | 'art'>();
const FINALS = new Set<string>();
for (const w of Object.values(WEAPONS)) {
  for (const l of w.light) WEAPON_KIND.set(l.id, 'leger');
  FINALS.add(w.light[w.light.length - 1].id);
  WEAPON_KIND.set(w.heavy.id, 'lourd').set(w.heavyCharged.id, 'lourd').set(w.art.id, 'art');
}
const kindOf = (id?: string): 'leger' | 'lourd' | 'art' | 'sort' | null => (!id || id === PW.id || STATUSES[id] ? null : WEAPON_KIND.get(id) ?? 'sort');
/** Touche directe du joueur sur un ennemi (ni dégâts sur la durée, ni pouvoir) ; dst est la cible. */
function hit(sim: SimApi, a: Actor, e: SimEvent): { e: Ev<'degats'>; dst: Actor; kind: 'leger' | 'lourd' | 'art' | 'sort' } | null {
  if (e.t !== 'degats' || e.src !== a.id || e.dst === a.id || e.amount <= 0) return null;
  const kind = kindOf(e.ability), dst = sim.actors.get(e.dst);
  return kind && dst ? { e, dst, kind } : null;
}
const cast = (a: Actor, e: SimEvent) => (e.t === 'lance' && e.id === a.id ? kindOf(e.ability) : null);
const hurt = (a: Actor, e: SimEvent): e is Ev<'degats'> => e.t === 'degats' && e.dst === a.id && e.amount > 0 && !a.dead;
const killed = (sim: SimApi, a: Actor, e: SimEvent): Actor | null => {
  if (e.t !== 'mort' || e.id === a.id) return null;
  const v = sim.actors.get(e.id);
  return v && v.faction === 'ennemi' && (e.killer === a.id || sim.actors.get(e.killer)?.ownerId === a.id) ? v : null;
};
const dodge = (a: Actor, e: SimEvent) => (e.t === 'roulade' || e.t === 'dash') && e.id === a.id;
const mem = (a: Actor): Record<string, any> => (a.ai.pw ??= {});
/** Vrai au plus une fois toutes les s secondes. */
const ready = (sim: SimApi, a: Actor, id: string, s: number) => { const m = mem(a); if (sim.time < (m[id] ?? -1)) return false; m[id] = sim.time + s; return true; };
/** Compte jusqu'à n, puis renvoie vrai et repart de zéro. */
const every = (a: Actor, id: string, n: number) => { const m = mem(a); m[id] = (m[id] ?? 0) + 1; if (m[id] < n) return false; m[id] = 0; return true; };
const run = (sim: SimApi, a: Actor, actions: Action[], aim: Aim = { yaw: a.yaw }) => sim.runActions(a, PW, actions, aim);
const at = (a: Actor, t: Actor): Aim => ({ yaw: Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z), point: { ...t.pos }, targetId: t.id });
const strike = (sim: SimApi, a: Actor, dst: Actor, effects: Effect[]) => { if (!dst.dead) sim.apply(a, dst, effects, { ability: PW, parryable: false, dodgeable: false }); };
/** Dégâts supplémentaires proportionnels à un coup déjà porté : le montant est déjà passé par l'armure et les bonus, il s'ajoute tel quel. */
function extra(sim: SimApi, a: Actor, dst: Actor, amount: number, school: School) {
  if (dst.dead) return;
  const n = Math.max(1, Math.round(amount)), absorbed = Math.min(dst.shield, n);
  dst.shield -= absorbed; dst.hp -= n - absorbed;
  sim.emit({ t: 'degats', src: a.id, dst: dst.id, amount: n, crit: false, school, pos: { ...dst.pos, y: dst.pos.y + dst.height * 0.7 }, ability: PW.id, ...(absorbed ? { absorbed } : {}) });
  if (dst.hp <= 0) sim.kill(dst, a);
}
const nova = (r: number, coef: number, school: School, vfx: string, ...more: Effect[]) => coup(cercle(r), 0, [deg(coef, school), ...more], vfx);
const hasten = (sim: SimApi, a: Actor, s: number, only?: string) => sim.apply(a, a, (only ? [only] : [...a.cds.keys()]).map((id) => recharge(id, s)), { ability: PW });
const setStacks = (sim: SimApi, a: Actor, id: string, n: number) => {
  if ((sim.status(a, id)?.stacks ?? 0) !== n) sim.removeStatus(a, id);
  if (n > 0) sim.addStatus(a, a, id, { stacks: n });
};
const enemies = (sim: SimApi, a: Actor, r: number) => sim.near(a.pos, r, 'ennemi').filter((x) => !x.dead);

// ───────────── Les 40 objets : [définition, effet]
type Row = [Omit<PowerDef, 'effects'>, Passive];
const L = 'legendaire' as const, R = 'relique' as const;
const rows: Row[] = [
  // Armes
  [{ id: 'aubepine', name: 'Aubépine, lame de la première veille', slot: 'arme', kind: { weapon: 'epee' }, rarity: L, trait: 1, tint: ['#d9d4c4', '#c9963f'], glow: '#ffd97a',
    desc: 'Terminer un combo léger projette une lame de lumière qui traverse tout sur 14 m : 130 % de puissance.', flavor: 'Les haies d’aubépine tenaient les morts à l’écart. Elle aussi.' },
    (sim, a, e) => { if (e.t === 'lance' && e.id === a.id && FINALS.has(e.ability)) run(sim, a, [proj(26, 1, 14, [deg(1.3, 'sacre')], { pierce: 99, delay: 0.24, vfx: 'lame_vent' })], { yaw: e.yaw }); }],
  [{ id: 'serment_brise', name: 'Dernier Serment d’Ossevain', slot: 'arme', kind: { weapon: 'epee2m' }, rarity: L, trait: 4, tint: ['#8a8578', '#d9b45a'], glow: '#ffd97a', source: 'ossevain',
    desc: 'Chaque coup lourd est répété une demi-seconde plus tard par un chevalier spectral : 150 % de puissance dans un large arc.', flavor: '« Je garderai la porte. » Il n’a pas dit jusqu’à quand.' },
    (sim, a, e) => { if (cast(a, e) === 'lourd' && ready(sim, a, 'serment_brise', 0.5)) { const yaw = (e as Ev<'lance'>).yaw; sim.after(0.5, () => { if (!a.dead) run(sim, a, [coup(cone(4.2, 150), 0, [deg(1.5, 'sacre', 8)], 'taille_large')], { yaw }); }); } }],
  [{ id: 'fendeuse', name: 'Fendeuse de Grolk', slot: 'arme', kind: { weapon: 'hache2m' }, rarity: L, trait: 6, tint: ['#6f5a44', '#c97a3a'], glow: '#e0662a', source: 'grolk',
    desc: 'Tuer un ennemi vous emporte dans un tour de hache : 160 % de puissance à 4 m à la ronde, et votre art d’arme revient 3 s plus tôt.', flavor: 'Grolk ne l’affûtait jamais. Il disait que ça lui enlevait son caractère.' },
    (sim, a, e) => { if (killed(sim, a, e) && ready(sim, a, 'fendeuse', 0.4)) { run(sim, a, [nova(4, 1.6, 'physique', 'tourbillon')]); hasten(sim, a, 3, WEAPONS.hache2m.art.id); } }],
  [{ id: 'glas', name: 'Glas de Cuivre-Creux', slot: 'arme', kind: { weapon: 'marteau2m' }, rarity: L, trait: 9, tint: ['#7a5030', '#5fa08a'], glow: '#c9963f', source: 'grolk',
    desc: 'Vos coups lourds font sonner le marteau : trois ondes s’éloignent de vous, 70 % de puissance chacune, et entament la Rupture.', flavor: 'C’était la cloche de fin de poste. Personne n’est remonté depuis.' },
    (sim, a, e) => { if (cast(a, e) === 'lourd' && ready(sim, a, 'glas', 0.8)) run(sim, a, [0, 1, 2].map((i) => zone('soi', { k: 'anneau', r: i * 2.5, r2: i * 2.5 + 3 }, [deg(0.7, 'foudre', 6)], { delay: 0.15 + i * 0.2, vfx: 'onde', telegraph: 'allie' }))); }],
  [{ id: 'priere', name: 'Prière inachevée', slot: 'arme', kind: { weapon: 'masse' }, rarity: L, trait: 10, tint: ['#d8cba8', '#c9963f'], glow: '#ffd97a', source: 'nymvara',
    desc: 'Vos coups lourds vous soignent de 45 % de puissance. Chaque soin que vous prodiguez foudroie l’ennemi le plus proche : 90 % de puissance. Recharge 1,2 s.', flavor: 'Il manque le dernier mot. Chacun met le sien.' },
    (sim, a, e) => {
      const h = hit(sim, a, e);
      if (h?.kind === 'lourd' && ready(sim, a, 'priere_soin', 0.5)) sim.apply(a, a, [soin(0.45)], { ability: PW });
      if (e.t === 'soin' && e.src === a.id && e.amount > 0 && enemies(sim, a, 14).length && ready(sim, a, 'priere', 1.2)) {
        const t = enemies(sim, a, 14).sort((x, y) => sim.dist(a, x) - sim.dist(a, y))[0];
        sim.emit({ t: 'eclair', from: { ...a.pos, y: a.pos.y + 1.4 }, to: { ...t.pos, y: t.pos.y + t.height / 2 }, school: 'sacre' }); strike(sim, a, t, [deg(0.9, 'sacre')]);
      }
    }],
  [{ id: 'soif', name: 'Soif de Tissombre', slot: 'arme', kind: { weapon: 'dague' }, rarity: L, trait: 0, tint: ['#2c2a30', '#8cc152'], glow: '#8cc152', source: 'tissombre',
    desc: 'Vos critiques posent un fil de soie noire. Au cinquième, la toile se referme : 380 % de puissance et 2 Poisons à 3 m à la ronde.', flavor: 'Elle tissait depuis si longtemps qu’elle avait oublié ce qu’elle attendait.' },
    (sim, a, e) => {
      const h = hit(sim, a, e); if (!h || !h.e.crit || h.dst.dead) return;
      if ((sim.status(h.dst, 'pw_fil')?.stacks ?? 0) < 4) return sim.addStatus(a, h.dst, 'pw_fil');
      sim.removeStatus(h.dst, 'pw_fil'); run(sim, a, [zone('visee', cercle(3), [deg(3.8, 'nature'), st('poison', { stacks: 2 })], { vfx: 'eclat' })], at(a, h.dst));
    }],
  [{ id: 'aiguille', name: 'Aiguille des Heures', slot: 'arme', kind: { weapon: 'lance' }, rarity: L, trait: 3, tint: ['#c8b27a', '#5cc4a8'], glow: '#5cc4a8',
    desc: 'Pendant 3 s après un dash ou une roulade, votre reflet rejoue vos touches un instant plus tard pour 45 % de leurs dégâts.', flavor: 'Elle avance d’une seconde quand on ne la regarde pas.' },
    (sim, a, e) => {
      if (dodge(a, e)) return sim.addStatus(a, a, 'pw_reflet');
      const h = hit(sim, a, e); if (h && sim.status(a, 'pw_reflet')) sim.after(0.6, () => extra(sim, a, h.dst, h.e.amount * 0.45, 'temps'));
    }],
  [{ id: 'racine', name: 'Bourdon de Vieux-Sylvain', slot: 'arme', kind: { weapon: 'baton' }, rarity: L, trait: 7, tint: ['#5a4028', '#8cc152'], glow: '#8cc152', source: 'sylvain',
    desc: 'Lancer une attaque sans avoir bougé depuis 1 s vous enracine : dégâts +18 % et dégâts subis −12 %, jusqu’à votre prochain pas.', flavor: 'Plantez-le, il reprend. Essayez de l’arracher, pour voir.' },
    (sim, a, e) => {
      const m = mem(a);
      if (Math.hypot(a.vel.x, a.vel.z) > 0.6 || dodge(a, e)) { m.racine = sim.time; if (sim.status(a, 'pw_enracine')) sim.removeStatus(a, 'pw_enracine'); }
      else if (cast(a, e) && sim.time - (m.racine ?? -9) > 1) sim.addStatus(a, a, 'pw_enracine');
    }],
  [{ id: 'meche', name: 'Mèche de l’Allumeur', slot: 'arme', kind: { weapon: 'baguette' }, rarity: L, trait: 1, tint: ['#6b4a2f', '#e88a35'], glow: '#ff7a2b',
    desc: 'Chaque troisième sort libère trois flammèches qui trouvent seules leur cible : 75 % de puissance chacune.', flavor: 'Il en faut bien une pour allumer les autres.' },
    (sim, a, e) => { if (cast(a, e) === 'sort' && every(a, 'meche', 3)) run(sim, a, [proj(16, 0.4, 28, [deg(0.75, 'feu')], { count: 3, spread: 90, homing: 9, vfx: 'luciole' })]); }],
  [{ id: 'comete', name: 'Crin-de-Comète', slot: 'arme', kind: { weapon: 'arc' }, rarity: L, trait: 0, tint: ['#3b4a63', '#e6c65a'], glow: '#bfe0ff',
    desc: 'Chaque cinquième touche marque sa cible : une étoile y tombe peu après, 210 % de puissance à 3 m à la ronde.', flavor: 'La corde est un cheveu d’étoile filante. Elle revient toujours au point de départ.' },
    (sim, a, e) => { const h = hit(sim, a, e); if (h && every(a, 'comete', 5)) run(sim, a, [zone('visee', cercle(3), [deg(2.1, 'arcane', 6)], { delay: 0.45, vfx: 'meteore', telegraph: 'allie' })], at(a, h.dst)); }],
  // Mains gauches
  [{ id: 'porte', name: 'Porte de Hautebrise', slot: 'gauche', kind: { offhand: 'bouclier' }, rarity: L, trait: 5, tint: ['#5b4a34', '#c9963f'], glow: '#ffd97a',
    desc: 'Une parade réussie renvoie le choc : 260 % de puissance dans un cône de 9 m, forte Rupture, et vous êtes Fortifié 3 s.', flavor: 'La ville a gardé les gonds.' },
    (sim, a, e) => { if (e.t === 'parade' && e.id === a.id) { run(sim, a, [coup(cone(9, 100), 0, [deg(2.6, 'physique', 25)], 'onde')]); sim.addStatus(a, a, 'fortifie', { dur: 3 }); } }],
  [{ id: 'voleuse', name: 'Main gauche du Voleur d’heures', slot: 'gauche', kind: { offhand: 'dague' }, rarity: L, trait: 12, tint: ['#3a2b30', '#5cc4a8'], glow: '#5cc4a8',
    desc: 'Chaque roulade et chaque dash tranchent ce qu’ils frôlent : 140 % de puissance et 1 Saignement à 3 m à la ronde.', flavor: 'Il volait une minute à chacun. Il a vécu trois cents ans.' },
    (sim, a, e) => { if (dodge(a, e)) sim.after(0.22, () => { if (!a.dead) run(sim, a, [nova(3, 1.4, 'temps', 'tourbillon', st('saignement'))]); }); }],
  [{ id: 'oeil', name: 'Œil de Nymvara', slot: 'gauche', kind: { offhand: 'orbe' }, rarity: L, trait: 10, tint: ['#2f5d66', '#cfe0c8'], glow: '#8fd0ea', source: 'nymvara',
    desc: 'Toutes les 10 s, l’œil s’ouvre : le prochain coup reçu vous est rendu en vie et gèle l’air autour de vous, 160 % de puissance et 3 Transis.', flavor: 'Il pleure quand la marée monte.' },
    (sim, a, e) => { if (hurt(a, e) && ready(sim, a, 'oeil', 10)) { a.hp = Math.min(a.maxHp, a.hp + e.amount); run(sim, a, [nova(5, 1.6, 'givre', 'onde', st('transi', { stacks: 3 }))]); } }],
  [{ id: 'noms', name: 'Livre des noms perdus', slot: 'gauche', kind: { offhand: 'livre' }, rarity: R, trait: 11, tint: ['#4a2f22', '#e6c65a'], glow: '#e6c65a', source: 'amenkhar',
    desc: 'Chaque ennemi vaincu y inscrit son nom : dégâts +1 % pendant 45 s, jusqu’à 30 noms. Chaque nouveau nom prolonge les autres.', flavor: 'La première page est blanche. Quelqu’un l’a lue, pourtant.' },
    (sim, a, e) => { if (killed(sim, a, e)) sim.addStatus(a, a, 'pw_noms'); }],
  // Armures
  [{ id: 'couronne', name: 'Couronne d’Amenkhar', slot: 'tete', kind: {}, rarity: R, trait: 11, tint: ['#c99a3f', '#2f6f78'], glow: '#e6c65a', source: 'amenkhar',
    desc: 'Un ennemi que vous tuez se relève pour vous servir pendant 12 s. Recharge 15 s. Les boss refusent.', flavor: 'Il comptait ses sujets chaque soir. Le compte était toujours bon.' },
    (sim, a, e) => { const v = killed(sim, a, e); if (v && v.rank !== 'boss' && v.kind === 'monstre' && ready(sim, a, 'couronne', 15)) { sim.spawn(v.defId, { ...v.pos }, { level: a.level, yaw: a.yaw, ownerId: a.id, faction: 'heros', dur: 12, name: `${v.name} relevé` }); } }],
  [{ id: 'sansnom', name: 'Visière du Chevalier sans nom', slot: 'tete', kind: {}, rarity: L, trait: 7, tint: ['#6f7478', '#d9b45a'], glow: '#e8dcc0', source: 'vulkhar',
    desc: 'Tomber sous 25 % de vie fige l’instant : le temps ralentit, aucun coup ne porte pendant 1,5 s et vous courez plus vite. Recharge 60 s.', flavor: 'À l’intérieur, quelqu’un a gravé : « demander à Perrin ».' },
    (sim, a, e) => { if (hurt(a, e) && a.hp < a.maxHp * 0.25 && ready(sim, a, 'sansnom', 60)) { sim.slowmo(1.2, 0.35); sim.addStatus(a, a, 'invulnerable', { dur: 1.5 }); sim.addStatus(a, a, 'foulee', { dur: 5 }); } }],
  [{ id: 'ymirok', name: 'Épaules d’Ymirok', slot: 'epaules', kind: {}, rarity: L, trait: 4, tint: ['#8ea6b8', '#dfe8ee'], glow: '#8fd0ea', source: 'ymirok',
    desc: 'Vos critiques appliquent Transi. Frapper une cible ralentie ou immobilisée brise la glace : 120 % de puissance à 3 m à la ronde. Recharge 0,9 s.', flavor: 'Un géant portait une montagne dessus. Il la posait pour dormir.' },
    (sim, a, e) => {
      const h = hit(sim, a, e); if (!h) return;
      if (h.dst.statuses.some((s) => s.def.slow || s.def.stun || s.def.root) && ready(sim, a, 'ymirok', 0.9)) run(sim, a, [zone('visee', cercle(3), [deg(1.2, 'givre')], { vfx: 'eclat' })], at(a, h.dst));
      if (h.e.crit && !h.dst.dead) sim.addStatus(a, h.dst, 'transi');
    }],
  [{ id: 'coeur', name: 'Cœur d’Ignaroth', slot: 'torse', kind: {}, rarity: R, trait: 8, tint: ['#2a1a1a', '#ff7a2b'], glow: '#ff7a2b', source: 'ignaroth',
    desc: 'En combat, vous brûlez : 40 % de puissance par seconde à 5 m autour de vous. Les ennemis qui vous frappent prennent feu.', flavor: 'Il bat encore. Lentement. Une fois par heure.' },
    (sim, a, e) => {
      if (hurt(a, e)) { const s = sim.actors.get(e.src); if (s && s.faction === 'ennemi' && ready(sim, a, 'coeur_feu', 0.5)) strike(sim, a, s, [st('brulure')]); }
      if ((hurt(a, e) || hit(sim, a, e)) && ready(sim, a, 'coeur', 5)) run(sim, a, [zone('soi', cercle(5), [deg(0.2, 'feu')], { dur: 5, tick: 0.5, follow: true, vfx: 'brasier' })]);
    }],
  [{ id: 'vase', name: 'Panse du Colosse de vase', slot: 'torse', kind: {}, rarity: L, trait: 8, tint: ['#4a5a3c', '#8f9a6a'], glow: '#8cc152', source: 'goulbrak',
    desc: 'La vase amortit : 45 % de chaque coup reçu vous est rendu aussitôt, puis s’écoule en 4 s. Elle ne peut pas vous achever.', flavor: 'Elle sent fort. C’est le prix, et il est honnête.' },
    (sim, a, e) => {
      if (!hurt(a, e)) return;
      const back = Math.min(a.maxHp - a.hp, e.amount * 0.45); a.hp += back;
      for (let i = 1; i <= 8; i++) sim.after(i * 0.5, () => { if (!a.dead) a.hp = Math.max(1, a.hp - back / 8); });
    }],
  [{ id: 'contrebande', name: 'Gants du Contrebandier d’heures', slot: 'mains', kind: {}, rarity: L, trait: 1, tint: ['#5a3f2a', '#5cc4a8'], glow: '#5cc4a8',
    desc: 'Vos critiques avancent tous vos temps de recharge de 0,5 s. Recharge 0,4 s.', flavor: 'Doublure cousue de secondes, marchandise non déclarée.' },
    (sim, a, e) => { if (hit(sim, a, e)?.e.crit && ready(sim, a, 'contrebande', 0.4)) hasten(sim, a, 0.5); }],
  [{ id: 'poigne', name: 'Poigne de Kharzul', slot: 'mains', kind: {}, rarity: L, trait: 9, tint: ['#b5713a', '#ffd97a'], glow: '#ffd97a', source: 'kharzul',
    desc: 'Vos coups lourds aspirent les ennemis dans un rayon de 8 m et leur appliquent Brûlure.', flavor: 'Le soleil attire tout. Il suffit d’être patient.' },
    (sim, a, e) => { if (cast(a, e) === 'lourd' && ready(sim, a, 'poigne', 0.8)) run(sim, a, [coup(cercle(8), 0, [attire(9), st('brulure')], 'aspire')]); }],
  [{ id: 'pelerin', name: 'Jambières du Pèlerin', slot: 'jambes', kind: {}, rarity: L, trait: 12, tint: ['#7a6248', '#c9963f'], glow: '#c9963f',
    desc: 'Chaque pas compte : dégâts +2 % par foulée, jusqu’à +20 %. S’arrêter plus d’une seconde dissipe l’élan.', flavor: 'Usées aux genoux, jamais aux talons.' },
    (sim, a, e) => { if (e.t === 'pas' && e.id === a.id) sim.addStatus(a, a, 'pw_elan'); }],
  [{ id: 'marche', name: 'Bottes de la Dernière Marche', slot: 'pieds', kind: {}, rarity: L, trait: 2, tint: ['#33292a', '#e0662a'], glow: '#ff7a2b', source: 'vulkhar',
    desc: 'Vos roulades et vos dashs laissent le sol en feu pendant 4 s : 70 % de puissance par seconde.', flavor: 'Quarante éclaireurs sont partis. On les a suivis à la trace.' },
    (sim, a, e) => { if (dodge(a, e)) run(sim, a, [zone('soi', cercle(2.6), [deg(0.35, 'feu')], { dur: 4, tick: 0.5, vfx: 'flammes' })]); }],
  [{ id: 'orage', name: 'Semelles de l’Orage', slot: 'pieds', kind: {}, rarity: L, trait: 3, tint: ['#40566a', '#bfe0ff'], glow: '#bfe0ff',
    desc: 'Retomber d’un saut frappe le sol de la foudre : 170 % de puissance à 4 m à la ronde et 1 Électrisé. Recharge 2 s.', flavor: 'Ne pas porter sur un toit.' },
    (sim, a, e) => { if (e.t === 'atterrit' && e.id === a.id && enemies(sim, a, 6).length && ready(sim, a, 'orage', 2)) run(sim, a, [nova(4, 1.7, 'foudre', 'foudre', st('electrise'))]); }],
  [{ id: 'bourreau', name: 'Boucle du Bourreau', slot: 'ceinture', kind: {}, rarity: L, trait: 4, tint: ['#2c2422', '#a5281f'], glow: '#c22e2e',
    desc: 'Vos touches achèvent tout ennemi normal sous 18 % de vie, tout élite, rare ou ultra sous 8 %.', flavor: 'Un cran par sentence. Il a fallu rallonger le cuir.' },
    (sim, a, e) => { const h = hit(sim, a, e); if (h && !h.dst.dead && h.dst.rank !== 'boss' && h.dst.hp < h.dst.maxHp * (h.dst.rank === 'normal' ? 0.18 : 0.08)) sim.kill(h.dst, a); }],
  [{ id: 'fenrath', name: 'Entraves de Fenrath', slot: 'poignets', kind: {}, rarity: L, trait: 6, tint: ['#5f6a72', '#c22e2e'], glow: '#c22e2e', source: 'fenrath',
    desc: 'Plus vous êtes blessé, plus vous frappez vite : par tranche de 10 % de vie manquante, hâte +4 % et dégâts +2 %.', flavor: 'Il les a mises lui-même, un soir de pleine lune, et il a jeté la clé.' },
    (sim, a, e) => { if ((e.t === 'degats' && (e.dst === a.id || e.src === a.id)) || (e.t === 'soin' && e.dst === a.id)) setStacks(sim, a, 'pw_bete', Math.min(8, Math.floor((1 - a.hp / a.maxHp) * 10))); }],
  [{ id: 'nuit', name: 'Cape de la Nuit d’avant', slot: 'cape', kind: {}, rarity: L, trait: 0, tint: ['#241f2e', '#7a4fa0'], glow: '#7a4fa0',
    desc: 'Une esquive parfaite laisse votre ombre sur place : elle éclate peu après, 320 % de puissance à 4,5 m, et vous êtes Furtif 1,5 s.', flavor: 'Portée une seule fois, par quelqu’un qui n’est jamais arrivé au matin.' },
    (sim, a, e) => { if (e.t === 'esquive_parfaite' && e.id === a.id) { run(sim, a, [zone('soi', cercle(4.5), [deg(3.2, 'ombre', 10)], { delay: 0.7, vfx: 'ombre', telegraph: 'allie' })]); sim.addStatus(a, a, 'furtif', { dur: 1.5 }); } }],
  [{ id: 'safira', name: 'Ailes de Safira', slot: 'cape', kind: {}, rarity: L, trait: 12, tint: ['#a8542c', '#f0dca4'], glow: '#bfe0ff',
    desc: 'Le dash soulève une bourrasque : 90 % de puissance dans un cône de 8 m, ennemis repoussés et ralentis. Tuer un ennemi rend 2,5 s de recharge au dash.', flavor: 'Coupée dans la voile d’une selle. On sent encore l’altitude.' },
    (sim, a, e) => { if (e.t === 'dash' && e.id === a.id) run(sim, a, [coup(cone(8, 90), 0.1, [deg(0.9, 'nature'), repousse(8), st('ralenti')], 'souffle')]); if (killed(sim, a, e)) hasten(sim, a, 2.5, 'dash'); }],
  // Cous
  [{ id: 'larme', name: 'Larme d’Ignaroth', slot: 'cou', kind: {}, rarity: R, trait: 7, tint: ['#2a2224', '#e0502a'], glow: '#ff7a2b', source: 'ignaroth',
    desc: 'Sous 20 % de vie, la larme se brise : vous récupérez 45 % de votre vie et un anneau de feu inflige 300 % de puissance. Recharge 120 s.', flavor: 'Un dragon ne pleure qu’une fois. Personne n’a su pourquoi.' },
    (sim, a, e) => { if (hurt(a, e) && a.hp < a.maxHp * 0.2 && ready(sim, a, 'larme', 120)) { sim.apply(a, a, [soin(0, 45)], { ability: PW }); run(sim, a, [nova(7, 3, 'feu', 'onde', repousse(6))]); } }],
  [{ id: 'mercenaire', name: 'Torque du Mercenaire', slot: 'cou', kind: {}, rarity: L, trait: 11, tint: ['#c9963f', '#6b4a2f'], glow: '#e6c65a',
    desc: 'Frapper coûte cher : chaque critique dépense un peu d’or et inflige 50 % de dégâts en plus. Bourse vide, promesse vide.', flavor: '« Payé d’avance, mort d’avance. » Proverbe de la compagnie grise.' },
    (sim, a, e) => {
      const h = hit(sim, a, e), cost = Math.ceil(0.35 * 1.11 ** (a.level - 1));
      if (h?.e.crit && sim.state.gold >= cost) { sim.state.gold -= cost; extra(sim, a, h.dst, h.e.amount * 0.5, 'physique'); }
    }],
  [{ id: 'lunes', name: 'Pendentif des deux lunes', slot: 'cou', kind: {}, rarity: L, trait: 3, tint: ['#8fa0b0', '#a45bc4'], glow: '#c98be0',
    desc: 'Lancer un sort renforce de 40 % votre prochaine attaque d’arme ; frapper à l’arme renforce de 40 % votre prochain sort.', flavor: 'L’une éclaire la route, l’autre le voleur.' },
    (sim, a, e) => {
      const h = hit(sim, a, e); if (!h) return;
      const spell = h.kind === 'sort', use = spell ? 'pw_lune_esprit' : 'pw_lune_acier';
      if (sim.status(a, use)) { sim.removeStatus(a, use); extra(sim, a, h.dst, h.e.amount * 0.4, spell ? 'arcane' : h.e.school); }
      sim.addStatus(a, a, spell ? 'pw_lune_acier' : 'pw_lune_esprit');
    }],
  // Anneaux
  [{ id: 'duelliste', name: 'Anneau du Duelliste', slot: 'anneau1', kind: {}, rarity: L, trait: 0, tint: ['#c9963f', '#a5281f'], glow: '#e8dcc0',
    desc: 'Face à un seul ennemi à moins de 14 m, vos touches infligent 22 % de dégâts en plus.', flavor: 'Le second a toujours tort d’arriver.' },
    (sim, a, e) => { const h = hit(sim, a, e); if (h && enemies(sim, a, 14).length === 1) extra(sim, a, h.dst, h.e.amount * 0.22, h.e.school); }],
  [{ id: 'foule', name: 'Bague de la Foule', slot: 'anneau1', kind: {}, rarity: L, trait: 8, tint: ['#a8542c', '#e6c06a'], glow: '#ff7a2b', source: 'kharzul',
    desc: 'Vos touches infligent 6 % de dégâts en plus par ennemi à moins de 8 m au-delà du premier, jusqu’à 36 %.', flavor: 'Plus on est de fous, moins ils sont nombreux à la fin.' },
    (sim, a, e) => { const h = hit(sim, a, e), n = h ? Math.min(6, enemies(sim, a, 8).length - 1) : 0; if (h && n > 0) extra(sim, a, h.dst, h.e.amount * 0.06 * n, h.e.school); }],
  [{ id: 'eclair', name: 'Chevalière de l’Éclair lent', slot: 'anneau1', kind: {}, rarity: L, trait: 1, tint: ['#6f8798', '#bfe0ff'], glow: '#bfe0ff',
    desc: 'Chaque sixième touche libère un éclair qui saute sur quatre ennemis : 85 % de puissance, un peu moins à chaque saut.', flavor: 'Le tonnerre est arrivé la semaine suivante.' },
    (sim, a, e) => { const h = hit(sim, a, e); if (h && every(a, 'eclair', 6)) run(sim, a, [{ t: 'chaine', jumps: 4, range: 9, falloff: 0.85, effects: [deg(0.85, 'foudre')], vfx: 'foudre' }], at(a, h.dst)); }],
  [{ id: 'parieur', name: 'Bague du Parieur', slot: 'anneau1', kind: {}, rarity: L, trait: 11, tint: ['#c9963f', '#5fae3f'], glow: '#5fae3f',
    desc: 'Chaque touche est un pari : 20 % de chance d’infliger 120 % de dégâts en plus, 6 % de chance de perdre 3 % de votre vie.', flavor: 'Le propriétaire précédent l’a perdue au jeu. Celui d’avant aussi.' },
    (sim, a, e) => {
      const h = hit(sim, a, e); if (!h) return;
      const r = sim.rand(); if (r < 0.2) extra(sim, a, h.dst, h.e.amount * 1.2, h.e.school); else if (r > 0.94) a.hp = Math.max(1, a.hp - a.maxHp * 0.03);
    }],
  [{ id: 'veilleur', name: 'Sceau du septième Veilleur', slot: 'anneau1', kind: {}, rarity: R, trait: 2, tint: ['#d9c49a', '#c9963f'], glow: '#ffd97a',
    desc: 'Dégâts +5 % par capacité différente utilisée dans les 8 dernières secondes, jusqu’à +30 %.', flavor: 'Six noms autour du chaton. Au centre, une place vide.' },
    (sim, a, e) => {
      if (!cast(a, e)) return;
      const last: Record<string, number> = (mem(a).veilleur ??= {}); last[(e as Ev<'lance'>).ability] = sim.time;
      for (const k in last) if (sim.time - last[k] > 8) delete last[k];
      setStacks(sim, a, 'pw_sceau', Math.min(6, Object.keys(last).length));
    }],
  // Bijoux
  [{ id: 'sablier', name: 'Sablier fêlé', slot: 'bijou', kind: {}, rarity: R, trait: 2, tint: ['#c8b27a', '#5cc4a8'], glow: '#5cc4a8', source: 'amenkhar',
    desc: 'Lancer votre ultime termine aussitôt la recharge de toutes vos autres capacités.', flavor: 'Le sable s’échappe par la fente. On n’a jamais retrouvé où il va.' },
    (sim, a, e) => {
      if (e.t !== 'lance' || e.id !== a.id) return;
      const ult = sim.slot('ult')?.def.id;
      if (e.ability === ult && ready(sim, a, 'sablier', 15)) for (const id of [...a.cds.keys()]) if (id !== ult) hasten(sim, a, 999, id);
    }],
  [{ id: 'reine', name: 'Cœur de la Reine tisseuse', slot: 'bijou', kind: {}, rarity: L, trait: 6, tint: ['#2c2a30', '#8cc152'], glow: '#8cc152', source: 'tissombre',
    desc: 'Les ennemis que vous tuez éclatent : 180 % de puissance et 2 Poisons à 4 m à la ronde. Les morts en chaîne sont permises.', flavor: 'Il contient encore une centaine d’œufs. Vides, a juré le vendeur.' },
    (sim, a, e) => { const v = killed(sim, a, e); if (v) run(sim, a, [zone('visee', cercle(4), [deg(1.8, 'nature'), st('poison', { stacks: 2 })], { delay: 0.12, vfx: 'eclat' })], at(a, v)); }],
  [{ id: 'cloche', name: 'Cloche de Grelot', slot: 'bijou', kind: {}, rarity: L, trait: 5, tint: ['#c9963f', '#5f6b3c'], glow: '#e6c65a',
    desc: 'Rompre la garde d’un ennemi fait tinter la cloche : dégâts et hâte +20 % pendant 8 s, dash rechargé et endurance pleine.', flavor: 'Grelot l’a donnée. Grelot ne donne jamais rien.' },
    (sim, a, e) => { if (e.t === 'rompu' && e.id !== a.id && sim.actors.get(e.id)?.faction === 'ennemi') { sim.addStatus(a, a, 'pw_carillon'); hasten(sim, a, 99, 'dash'); a.stamina = a.stats.endurance; } }],
  [{ id: 'ecaille', name: 'Écaille du Dragon noir', slot: 'bijou', kind: {}, rarity: R, trait: 4, tint: ['#1f1a1e', '#e0502a'], glow: '#ff7a2b', source: 'ignaroth',
    desc: 'Chaque esquive parfaite ou parade retient un souffle. Au troisième, votre prochain coup lourd crache le feu : 750 % de puissance dans un cône de 12 m.', flavor: 'Tiède d’un côté, brûlante de l’autre. On finit par savoir lequel mettre contre soi.' },
    (sim, a, e) => {
      if ((e.t === 'esquive_parfaite' || e.t === 'parade') && e.id === a.id) sim.addStatus(a, a, 'pw_souffle');
      if (cast(a, e) === 'lourd' && (sim.status(a, 'pw_souffle')?.stacks ?? 0) >= 3) { sim.removeStatus(a, 'pw_souffle'); run(sim, a, [coup(cone(12, 60), 0.2, [deg(7.5, 'feu', 30), st('brulure', { stacks: 3 })], 'souffle')], { yaw: (e as Ev<'lance'>).yaw }); }
    }],
];
export const POWERS: Record<string, PowerDef> = {};
for (const [d, fn] of rows) { POWERS[d.id] = { ...d, effects: [passif(`pw_${d.id}`)] }; registry.passives[`pw_${d.id}`] = fn; }

// ───────────── Bonus d'ensemble à 4 pièces (définis dans SETS, src/data/items.ts)
Object.assign(registry.passives, {
  ens_cendrier: (sim, a, e) => {
    if (cast(a, e) !== 'sort' || !every(a, 'cendrier', 6)) return;
    const t = enemies(sim, a, 28).sort((x, y) => (y.id === sim.softTargetId ? 1 : 0) - (x.id === sim.softTargetId ? 1 : 0) || sim.dist(a, x) - sim.dist(a, y))[0];
    if (t) run(sim, a, [zone('visee', cercle(4), [deg(2.6, 'feu', 8), st('brulure')], { delay: 0.5, vfx: 'meteore', telegraph: 'allie' })], at(a, t));
  },
  ens_noyes: (sim, a, e) => {
    if (!hurt(a, e)) return;
    const m = mem(a), l: [number, number][] = (m.noyes ??= []);
    l.push([sim.time, e.amount]); while (l.length && sim.time - l[0][0] > 4) l.shift();
    if (l.reduce((s, x) => s + x[1], 0) > a.maxHp * 0.25 && ready(sim, a, 'noyes_cd', 20)) { l.length = 0; run(sim, a, [{ t: 'soi', effects: [{ t: 'bouclier', coef: 3.5, dur: 8 }], vfx: 'bouclier' }, coup(cercle(6), 0, [repousse(10), st('ralenti')], 'onde')]); }
  },
  ens_lune: (sim, a, e) => { if (e.t === 'esquive_parfaite' && e.id === a.id) { run(sim, a, [nova(6, 3.2, 'arcane', 'onde')]); hasten(sim, a, 2); } },
  ens_crepuscule: (sim, a, e) => {
    if (e.t === 'roulade' && e.id === a.id) return sim.addStatus(a, a, 'pw_crepuscule');
    const h = hit(sim, a, e); if (h && sim.status(a, 'pw_crepuscule')) { sim.removeStatus(a, 'pw_crepuscule'); strike(sim, a, h.dst, [deg(1.2, 'ombre', 5)]); a.stamina = Math.min(a.stats.endurance, a.stamina + 15); }
  },
  ens_scarabee: (sim, a, e) => { if (killed(sim, a, e)) sim.addStatus(a, a, 'pw_or'); },
  ens_loup: (sim, a, e) => { const h = hit(sim, a, e); if (h && h.dst.hp < h.dst.maxHp * 0.35) { extra(sim, a, h.dst, h.e.amount * 0.25, h.e.school); if (ready(sim, a, 'loup', 0.5)) sim.apply(a, a, [soin(0.12)], { ability: PW }); } },
  ens_meute: (sim, a, e) => { const h = hit(sim, a, e); if (h?.e.crit && ready(sim, a, 'meute', 0.8)) run(sim, a, [proj(24, 0.5, 26, [deg(0.9, 'nature')], { homing: 8, vfx: 'croc' })], at(a, h.dst)); },
  ens_enclume: (sim, a, e) => { if (cast(a, e) === 'lourd' && every(a, 'enclume', 3)) run(sim, a, [coup(cercle(5), 0.35, [deg(3, 'feu', 25)], 'fracas')]); },
  ens_marees: (sim, a, e) => {
    if (e.t === 'dash' && e.id === a.id) sim.after(0.18, () => { if (!a.dead) run(sim, a, [coup({ k: 'ligne', len: 9, w: 4 }, 0, [deg(1.6, 'givre'), st('transi')], 'vague')]); });
    if (e.t === 'degats' && e.src === a.id && e.ability === PW.id && e.school === 'givre') a.stamina = Math.min(a.stats.endurance, a.stamina + 8);
  },
  ens_contremaitre: (sim, a, e) => { if (e.t === 'rompu' && e.id !== a.id && sim.actors.get(e.id)?.faction === 'ennemi') { run(sim, a, [nova(7, 3.5, 'physique', 'fracas')]); sim.addStatus(a, a, 'pw_tremblement'); } },
  ens_serment: (sim, a, e) => { if (e.t === 'parade' && e.id === a.id) run(sim, a, [{ t: 'soi', effects: [{ t: 'bouclier', coef: 2, dur: 8 }], vfx: 'bouclier' }, coup(cone(8, 110), 0, [deg(1.8, 'sacre', 10)], 'onde')]); },
  ens_braisesombre: (sim, a, e) => { if ((e.t === 'degats' && (e.dst === a.id || e.src === a.id)) && a.hp < a.maxHp * 0.5 && !a.dead) sim.addStatus(a, a, 'pw_fournaise'); },
} satisfies Record<string, Passive>);
