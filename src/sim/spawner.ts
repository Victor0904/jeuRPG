// Peuplement : bandes du monde ouvert autour du joueur, champions errants, meutes de donjon, rangs et noms. 40 monstres actifs au plus.
import { AFFIXES } from '../data/affixes';
import { CHAMPIONS, MONSTERS, PAR_DONJON, PAR_ZONE } from '../data/monsters';
import { registry, type SimApi } from './api';
import { RANKS } from './curves';
import type { Actor, Rank, Vec3 } from './types';
import { evenements } from './ai/evenements';
import { scenes } from './ai/scenes';
import { enCombat, memoire, scene } from './ai/memoire';

export const MAX_ACTIFS = 40;
interface Membre { def: string; dx: number; dz: number; yaw?: number; level: number; rank: Rank | null; affixes: string[]; name?: string; id: number; mortA: number }
interface Bande { id: number; x: number; z: number; membres: Membre[]; active: boolean; delai: number; videA: number; laisse: number; pack: number; route: Vec3[] | null; annonce: boolean; champion: boolean }
interface Etat { monde: Bande[] | null; bandes: Bande[]; parId: Map<number, Bande>; tic: number }
const etats = new WeakMap<SimApi, Etat>();
const etat = (sim: SimApi) => { let e = etats.get(sim); if (!e) etats.set(sim, (e = { monde: null, bandes: [], parId: new Map(), tic: 0 })); return e; };

// ───────────── Rangs, affixes, noms
/** Tire un rang. Chaque tirage sans rare ni Ultra augmente un peu leur chance (protection contre la malchance). bonus : instances difficiles. */
export function tirerRang(sim: SimApi, bonus = 1): Rank {
  const p = sim.state.pity, L = sim.state.level, x = sim.rand();
  if (L < 2) return 'normal';                                                                              // les tout premiers combats restent simples
  const u = L < 4 ? 0 : RANKS.ultra.chance * bonus * (1 + p.ultra * 0.006), r = u + RANKS.rare.chance * bonus * (1 + p.rare * 0.02);
  if (x < u) { p.ultra = 0; return 'ultra'; }
  p.ultra++;
  if (x < r) { p.rare = 0; return 'rare'; }
  p.rare++;
  return x < r + RANKS.elite.chance * bonus ? 'elite' : 'normal';
}
export function tirerAffixes(sim: SimApi, defId: string, rank: Rank, seul: boolean): string[] {
  const ai = MONSTERS[defId]?.ai, choix = Object.values(AFFIXES).filter((a) => !(a.groupe && seul) && !a.sauf?.includes(ai)), r: string[] = [];
  while (r.length < RANKS[rank].affixes && choix.length) r.push(choix.splice(Math.floor(sim.rand() * choix.length), 1)[0].id);
  return r;
}
const EPITHETES = ['Fléau des Marches', 'Mille-Morts', 'Fin-de-Route', 'Cauchemar des Veilleurs', 'Mange-Légendes', 'Dernière-Lanterne', 'Terreur des Six Provinces'];
export function nommer(sim: SimApi, defId: string, rank: Rank): string | undefined {
  if (rank !== 'rare' && rank !== 'ultra') return undefined;
  const d = MONSTERS[defId], n = d?.rareNames?.length ? sim.pick(d.rareNames) : d?.name ?? defId;
  return rank === 'ultra' ? `${n}, ${sim.pick(EPITHETES)}` : n;
}
const ROSE = ['au nord', 'au nord-est', 'à l\'est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l\'ouest', 'au nord-ouest'];
/** « 80 m au nord-est » vu du joueur (z vers le sud). */
export const direction = (sim: SimApi, x: number, z: number) => {
  const dx = x - sim.player.pos.x, dz = z - sim.player.pos.z;
  return `${Math.max(10, Math.round(Math.hypot(dx, dz) / 10) * 10)} m ${ROSE[Math.round((Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]}`;
};

// ───────────── Placement
/** Cherche un sol sec, plat et libre près de (x, z) ; null si l'endroit ne convient pas. */
export function placeLibre(sim: SimApi, x: number, z: number, r: number, rayon = 0.6): Vec3 | null {
  const s = sim.space;
  for (let i = 0; i < 9; i++) {
    const a = sim.rand() * 6.283, d = i ? r * Math.sqrt(sim.rand()) : 0, p = { x: x + Math.sin(a) * d, y: 0, z: z + Math.cos(a) * d };
    p.y = s.heightAt(p.x, p.z);
    if (s.waterAt(p.x, p.z) > p.y + 0.5 || Math.abs(s.heightAt(p.x + 1.5, p.z) - p.y) > 1.6 || Math.abs(s.heightAt(p.x, p.z + 1.5) - p.y) > 1.6) continue;
    s.collide(p, rayon, 1.8);
    p.y = s.heightAt(p.x, p.z);
    return p;
  }
  return null;
}
const connu = (sim: SimApi, id: string, secours: string[] | undefined) => (MONSTERS[id] ? id : secours?.length ? sim.pick(secours) : 'loup');
const bande = (E: Etat, S: { bandes: number }, o: Partial<Bande> & { x: number; z: number }): Bande => {
  const b: Bande = { id: ++S.bandes, membres: [], active: false, delai: 180, videA: 0, laisse: 45, pack: -1, route: null, annonce: false, champion: false, ...o };
  E.parId.set(b.id, b);
  return b;
};
const membre = (def: string, dx: number, dz: number, level: number, o: Partial<Membre> = {}): Membre => ({ def, dx, dz, level, rank: null, affixes: [], id: 0, mortA: 0, ...o });

export const SURS = new Set(['village', 'capitale', 'donjon', 'autel', 'faille', 'champion']), MAILLE = 90;
/** Découpe chaque aire en bandes d'une même famille, avec parfois un tireur ou un soigneur à l'arrière. */
function semerMonde(sim: SimApi, E: Etat): Bande[] {
  const W = sim.world, S = scene(sim), L: Bande[] = [];
  for (const A of W.spawns) {
    const poses: Vec3[] = [], choix = A.monsters.map((m) => connu(sim, m, PAR_ZONE[A.zone]));
    if (!choix.length) continue;
    const devant = choix.filter((m) => !MONSTERS[m].tp.distance), derriere = choix.filter((m) => MONSTERS[m].tp.distance);
    for (let reste = A.count; reste > 0;) {
      const def = sim.pick(devant.length ? devant : choix), [min, max] = MONSTERS[def].tp.groupe ?? [1, 3];
      const n = Math.min(reste, Math.round(sim.range(min, max)));
      let p: Vec3 | null = null;
      for (let i = 0; i < 8 && !p; i++) { const q = placeLibre(sim, A.x, A.z, A.r); if (q && !poses.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 16)) p = q; }
      p ??= placeLibre(sim, A.x, A.z, A.r) ?? { x: A.x, y: 0, z: A.z };
      poses.push(p);
      const b = bande(E, S, { x: p.x, z: p.z, delai: Math.max(30, A.respawn), laisse: Math.max(42, A.r * 0.8) });
      for (let i = 0; i < n; i++) {
        const y = (i / n) * 6.283 + sim.rand(), d = i ? 2 + sim.rand() * 3 : 0, appui = i === n - 1 && n > 1 && derriere.length && sim.chance(0.55);
        b.membres.push(membre(appui ? sim.pick(derriere) : def, Math.sin(y) * d, Math.cos(y) * d, Math.round(sim.range(A.level[0], A.level[1]))));
      }
      L.push(b); reste -= n;
    }
  }
  // Rôdeurs : entre les aires, de petites bandes en maraude pour que la route ne soit jamais déserte
  const surs = W.pois.filter((p) => SURS.has(p.kind)), D = W.size / 2 - 60;
  for (let gz = -D; W.spawns.length && gz < D; gz += MAILLE) for (let gx = -D; gx < D; gx += MAILLE) {
    if (!sim.chance(0.62)) continue;
    const x = gx + sim.rand() * MAILLE, z = gz + sim.rand() * MAILLE;
    let A = W.spawns[0], dm = Infinity;
    for (const o of W.spawns) { const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < dm) { dm = d; A = o; } }
    if (dm < 25 || dm > 420 || W.roadAt(x, z) > 0.1 || surs.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 40)) continue;
    const p = placeLibre(sim, x, z, 8), choix = A.monsters.filter((m) => MONSTERS[m] && !MONSTERS[m].tp.dormeur);
    if (!p || !choix.length) continue;
    const def = sim.pick(choix), [min, max] = MONSTERS[def].tp.groupe ?? [1, 2], n = Math.max(1, Math.round(sim.range(min, max) * 0.7)), route: Vec3[] = [];
    if (sim.chance(0.6)) for (let i = 0; i < 4; i++) { const q = placeLibre(sim, p.x + Math.sin(i * 1.57) * 20, p.z + Math.cos(i * 1.57) * 20, 5); if (q && W.roadAt(q.x, q.z) < 0.1) route.push(q); }
    const b = bande(E, S, { x: p.x, z: p.z, delai: 420, laisse: 45, route: route.length > 2 ? route : null });
    for (let i = 0; i < n; i++) b.membres.push(membre(def, (i % 2 ? 1.6 : -1.6) * Math.ceil(i / 2), -1.5 * i, Math.round(sim.range(A.level[0], A.level[1]))));
    L.push(b);
  }
  // Abords des routes : là où aucune bande n'est en vue, une ou deux bêtes à l'écart du chemin
  for (const { pts } of W.roads) for (let i = 0; i < pts.length; i += 6) {
    const [x, z] = pts[i], j = Math.min(i + 1, pts.length - 1), k = Math.max(0, j - 1), cap = Math.atan2(pts[j][0] - pts[k][0], pts[j][1] - pts[k][1]) + (sim.chance(0.5) ? 1.57 : -1.57), d = sim.range(24, 40);
    if (L.some((b) => Math.hypot(b.x - x, b.z - z) < 78)) continue;
    const p = placeLibre(sim, x + Math.sin(cap) * d, z + Math.cos(cap) * d, 6);
    if (!p || W.roadAt(p.x, p.z) > 0.1 || surs.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 40)) continue;
    const A = W.spawns.reduce((m, o) => (Math.hypot(o.x - x, o.z - z) - o.r < Math.hypot(m.x - x, m.z - z) - m.r ? o : m), W.spawns[0]), choix = A?.monsters.filter((m) => MONSTERS[m] && !MONSTERS[m].tp.dormeur) ?? [];
    if (!choix.length) continue;
    const def = sim.pick(choix), n = Math.min(2, Math.round(sim.range(1, MONSTERS[def].tp.groupe?.[1] ?? 2)));
    L.push(bande(E, S, { x: p.x, z: p.z, delai: 420, membres: Array.from({ length: n }, (_, i) => membre(def, i * 1.8, -i, Math.round(sim.range(A.level[0], A.level[1])))) }));
  }
  for (const p of W.pois) if (p.kind === 'champion' && CHAMPIONS[p.zone]) {
    const c = CHAMPIONS[p.zone], R = Math.min(60, Math.max(22, p.r)), route: Vec3[] = [];
    for (let i = 0; i < 7; i++) { const y = (i / 7) * 6.283, q = placeLibre(sim, p.x + Math.sin(y) * R, p.z + Math.cos(y) * R, 6, 1); if (q) route.push(q); }
    L.push(bande(E, S, { x: p.x, z: p.z, delai: 600, laisse: 60, champion: true, route: route.length > 2 ? route : null, membres: [membre(c.def, 0, 0, p.level ?? 5, { rank: 'rare', affixes: c.affixes, name: c.name })] }));
  }
  return L;
}

function semerDonjon(sim: SimApi, E: Etat): Bande[] {
  const D = sim.dungeon!, S = scene(sim), packs = new Map<number, Bande>(), bonus = (sim.heroic ? 1.6 : 1) + Math.min(1, (sim.tier ?? 0) * 0.05);
  for (const s of D.spawns) {
    let b = packs.get(s.pack);
    if (!b) packs.set(s.pack, (b = bande(E, S, { x: s.x, z: s.z, delai: Infinity, laisse: 55, pack: s.pack })));
    // un seul rang spécial tiré par meute, en plus de ceux que le plan impose
    const rank = s.rank ?? (b.membres.some((m) => m.rank && m.rank !== 'normal') ? 'normal' : tirerRang(sim, bonus));
    b.membres.push(membre(connu(sim, s.monster, PAR_DONJON[D.id]), s.x - b.x, s.z - b.z, D.level, { yaw: s.yaw, rank }));
  }
  return [...packs.values()];
}

// ───────────── Activation
export const actifs = (sim: SimApi) => { let n = 0; for (const a of sim.actors.values()) if (a.kind === 'monstre' && a.faction === 'ennemi' && !a.dead) n++; return n; };
const enGarde = (sim: SimApi, b: Bande) => b.membres.every((m) => { const a = m.id ? sim.actors.get(m.id) : undefined; return !a || !enCombat(a); });

function reveiller(sim: SimApi, b: Bande) {
  b.active = true; b.videA = 0;
  const seul = b.membres.length === 1;
  b.membres.forEach((q, i) => {
    if (q.mortA) { if (sim.time - q.mortA < b.delai) return; q.mortA = 0; if (!b.champion) q.rank = null; b.annonce = false; }
    if (!q.rank) q.rank = tirerRang(sim);
    if (q.rank !== 'normal' && !q.affixes.length) { q.affixes = tirerAffixes(sim, q.def, q.rank, seul); q.name = nommer(sim, q.def, q.rank); }
    if (q.rank === 'normal') { q.affixes = []; q.name = undefined; }
    const x = b.x + q.dx, z = b.z + q.dz, p = sim.dungeon ? { x, y: sim.space.heightAt(x, z), z } : placeLibre(sim, x, z, 3, MONSTERS[q.def].radius) ?? { x: b.x, y: sim.space.heightAt(b.x, b.z), z: b.z };
    q.id = naitre(sim, q.def, p, { level: q.level, rank: q.rank, affixes: q.affixes, name: q.name, yaw: q.yaw ?? sim.rand() * 6.283, bande: b.id, laisse: b.laisse, meneur: i === 0 && !seul, route: b.route }).id;
  });
}
/** Crée un monstre et règle sa mémoire. Utilisé aussi par les événements. */
export function naitre(sim: SimApi, def: string, pos: Vec3, o: { level: number; rank?: Rank; affixes?: string[]; name?: string; yaw?: number; bande?: number; laisse?: number; meneur?: boolean; route?: Vec3[] | null; faction?: Actor['faction'] }): Actor {
  const a = sim.spawn(def, pos, { level: Math.max(1, o.level), rank: o.rank ?? 'normal', affixes: o.affixes, name: o.name, yaw: o.yaw, faction: o.faction }), m = memoire(sim, a);
  m.bande = o.bande ?? 0; m.laisse = o.laisse ?? 45; m.meneur = !!o.meneur; m.route = o.route ?? null;
  return a;
}
function endormir(sim: SimApi, b: Bande) {
  b.active = false;
  for (const q of b.membres) if (q.id) { const a = sim.actors.get(q.id); if (a && !a.dead) sim.remove(q.id); q.id = 0; }
}

function peupler(sim: SimApi, E: Etat) {
  const p = sim.player.pos, now = sim.time, ici = sim.dungeon ? 45 : 115, loin = sim.dungeon ? 85 : 155;
  // en vol de croisière, le sol reste vide : on n'y verrait rien et on irait trop vite
  const vol = !sim.dungeon && p.y - sim.space.heightAt(p.x, p.z) > 60;
  let choix: Bande | null = null, dc = ici, large: Bande | null = null, dl = 0;
  for (const b of E.bandes) {
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (b.active) {
      if ((d > loin || d > dl) && enGarde(sim, b)) { if (d > loin) { endormir(sim, b); continue; } if (d > dl) { dl = d; large = b; } }
      if (!b.annonce && d < 130) annoncer(sim, b);
    } else if (!vol && d < dc && (!b.videA || (now - b.videA > b.delai && d > 38))) { choix = b; dc = d; }
  }
  if (!choix) return;
  const n = choix.membres.length;
  if (actifs(sim) + n > MAX_ACTIFS) {
    if (!large || dl < dc + 15) return;
    endormir(sim, large);
    if (actifs(sim) + n > MAX_ACTIFS) return;
  }
  reveiller(sim, choix);
}

/** Ultra : annoncé de loin. Rare et champion : quand on l'aperçoit. */
function annoncer(sim: SimApi, b: Bande) {
  for (const q of b.membres) {
    const a = q.id ? sim.actors.get(q.id) : undefined;
    if (!a || a.dead || (a.rank !== 'ultra' && a.rank !== 'rare')) continue;
    const d = Math.hypot(a.pos.x - sim.player.pos.x, a.pos.z - sim.player.pos.z);
    if (d > (a.rank === 'ultra' ? 120 : b.champion ? 90 : 55)) return;
    b.annonce = true;
    const ou = direction(sim, a.pos.x, a.pos.z);
    if (a.rank === 'ultra') sim.emit({ t: 'annonce', text: `Un Ultra rôde : ${a.name}, ${ou}.`, tone: 'legende' });
    else sim.emit({ t: 'annonce', text: b.champion ? `Champion errant : ${a.name}, ${ou}.` : `Monstre rare : ${a.name}, ${ou}.`, tone: 'info' });
    return;
  }
}

function ouvrir(sim: SimApi, quoi: 'pack' | 'boss', pack?: number) {
  const D = sim.dungeon;
  if (!D?.openDoor) return;
  for (const d of D.doors) if (d.opensOn === quoi && (quoi === 'boss' || d.pack === pack) && !D.openDoors?.has(d.id)) { D.openDoor(d.id); sim.emit({ t: 'porte', id: d.id, open: true }); }
}

registry.systems.push({
  name: 'apparitions',
  enter(sim, lieu) {
    const E = etat(sim);
    E.tic = 0; evenements.enter(sim);
    if (lieu === 'monde') {
      E.monde ??= semerMonde(sim, E);
      E.bandes = E.monde;
      for (const b of E.bandes) { b.active = false; for (const q of b.membres) q.id = 0; }
      scenes.enter(sim);
      return;
    }
    for (const [k, b] of E.parId) if (b.pack >= 0) E.parId.delete(k);
    E.bandes = semerDonjon(sim, E);
    ouvrir(sim, 'pack', undefined);                                                                        // une salle sans meute ne retient personne
    const D = sim.dungeon!, id = registry.data.monsters[D.boss.id] ? D.boss.id : D.boss.id.replace(/^boss_/, '');
    D.boss.id = id;                                                                                        // le noyau compare cet identifiant à celui du mort
    if (registry.data.monsters[id]) sim.spawn(id, { x: D.boss.x, y: sim.space.heightAt(D.boss.x, D.boss.z), z: D.boss.z }, { level: D.level, rank: 'boss', yaw: D.boss.yaw });
  },
  step(sim) {
    const E = etat(sim);
    if (sim.time >= E.tic) { E.tic = sim.time + 0.25; peupler(sim, E); }
    if (!sim.dungeon) { evenements.step(sim); scenes.step(sim); }
  },
  onEvent(sim, e) {
    if (e.t !== 'mort') return;
    const a = sim.actors.get(e.id);
    if (!a) return;
    if (a.kind === 'boss' && a.defId === sim.dungeon?.boss.id) ouvrir(sim, 'boss');
    const b = etat(sim).parId.get(a.ai.m?.bande ?? 0), q = b?.membres.find((m) => m.id === a.id);
    if (!b || !q) return;
    q.id = 0; q.mortA = sim.time;
    if (b.membres.every((m) => m.mortA)) { b.active = false; b.videA = sim.time; if (b.pack >= 0) ouvrir(sim, 'pack', b.pack); }
  },
});
