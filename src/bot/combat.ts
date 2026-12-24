// Le robot au combat : ne connaît que ce qu'un joueur voit (télégraphes, tirs, barres de sort) et répond avec un temps de réaction et des oublis
// qui dépendent de son habileté (0 = débutant, 0,6 = joueur moyen, 1 = expert).
import { registry } from '../sim/api';
import type { Sim } from '../sim/sim';
import type { Act } from '../sim/stats';
import type { AbilityDef, ActionSlot, Intent, Shape, SimEvent, TelegraphKind, Vec3 } from '../sim/types';
import type { Pt } from './chemins';

const TAU = Math.PI * 2, PAS_T = 0.1, HORIZON = 13;
const ecart = (a: number, b: number) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
function dedans(s: Shape, o: Vec3, yaw: number, x: number, z: number, m: number): boolean {
  const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
  if (s.k === 'cercle') return d < s.r + m;
  if (s.k === 'anneau') return d > s.r - m && d < s.r2 + m;
  const av = dx * Math.sin(yaw) + dz * Math.cos(yaw), la = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  if (s.k === 'ligne') return av > -m && av < s.len + m && la < s.w / 2 + m;
  return d < s.r + m && (d < 0.8 || Math.abs(ecart(Math.atan2(dx, dz), yaw)) < (s.angle * Math.PI) / 360 + m / Math.max(d, 1));
}

interface Danger { zid: number; shape: Shape; pos: Vec3; yaw: number; tire: number; fin: number; kind: TelegraphKind; vu: number; suit: number; oublie: boolean }
interface Tir { pos: Vec3; vel: Vec3; r: number; at: number; vu: number }
interface Rayon { de: Vec3; yaw: number; len: number; at: number; vfx: string }

const effets = (d: AbilityDef): string[] => d.actions.flatMap((a) => ('effects' in a && a.effects ? a.effects.map((e) => e.t) : a.t === 'elan' && a.hit ? a.hit.map((e) => e.t) : []));
interface Usage { frappe: boolean; soigne: boolean; coupe: boolean; bouge: boolean; /** ne vaut que par la maladie qu'il pose : inutile tant qu'elle court */ maladie: string; appelle: boolean; /** nappe posée au sol : gâchée sur un seul petit monstre */ nappe: boolean }
const usages = new Map<string, Usage>();
export function usage(d: AbilityDef): Usage {
  let u = usages.get(d.id);
  if (!u) {
    const e = effets(d), l = d.actions.flatMap((a) => ('effects' in a && a.effects) || []), direct = l.reduce((n, x) => n + (x.t === 'degats' ? x.coef : 0), 0), mal = l.find((x) => x.t === 'statut' && !x.self && registry.data.statuses[x.id]?.dot);
    usages.set(d.id, (u = { nappe: d.actions.some((a) => a.t === 'zone' && a.at === 'visee' && !!a.tick), maladie: direct < 0.6 && !d.cd && mal?.t === 'statut' ? mal.id : '', appelle: d.actions.some((a) => (a.t === 'special' && a.id === 'familier') || (a.t === 'invoque' && a.dur > 60)), frappe: e.includes('degats') || e.includes('execute') || d.actions.some((a) => a.t === 'special' || a.t === 'invoque'), soigne: e.includes('soin') && !e.includes('degats'), coupe: e.includes('interrompt'), bouge: d.actions.some((a) => a.t === 'elan' || a.t === 'teleporte') }));
  }
  return u;
}

export class Combat {
  cible: Act | null = null;
  /** secondes avant le prochain coup qui toucherait le héros s'il restait sur place */
  urgence = Infinity;
  /** ennemis hors d'atteinte, laissés de côté jusqu'à l'heure donnée */
  readonly ignore = new Map<number, number>();
  private dangers = new Map<number, Danger>(); private tirs = new Map<number, Tir>(); private rayons: Rayon[] = [];
  private dir: [number, number] = [0, 0]; private perce: [number, number] | null = null; private pense = 0;
  /** où la cible se tenait au début du combat */
  private ancre = { x: 0, z: 0, arena: 24 };
  private lourdA = 0; private lien = false; private poste = false; private voyage = 0; private verrouA = 0; private essais = 0; private coupeA = 0; private incanteur = 0;
  readonly reaction: number; readonly oubli: number;

  constructor(private sim: Sim, habilete: number, private alea: () => number) { this.reaction = 0.65 - 0.45 * habilete; this.oubli = Math.max(0.03, 0.45 * (1 - habilete)); }

  vide() { this.dangers.clear(); this.tirs.clear(); this.rayons.length = 0; this.cible = null; this.urgence = Infinity; this.poste = false; }

  evenement(e: SimEvent) {
    const s = this.sim, moi = s.player.id, delai = () => this.reaction * (0.8 + 0.4 * this.alea());
    switch (e.t) {
      case 'telegraphe':
        if (e.src !== moi && s.actors.get(e.src)?.faction !== 'heros') this.dangers.set(e.zid, { zid: e.zid, shape: e.shape, pos: e.pos, yaw: e.yaw, tire: s.time + e.delay, fin: s.time + e.delay, kind: e.kind, vu: s.time + delai(), suit: e.follow ?? 0, oublie: e.kind !== 'refuge' && this.alea() < this.oubli });
        break;
      case 'zone': {
        const z = this.dangers.get(e.zid);
        if (z) z.fin = s.time + e.dur;
        else if (s.actors.get(e.src)?.faction === 'ennemi') this.dangers.set(e.zid, { zid: e.zid, shape: e.shape, pos: e.pos, yaw: e.yaw, tire: s.time, fin: s.time + e.dur, kind: 'esquive', vu: s.time + delai(), suit: e.follow ?? 0, oublie: false });
        break;
      }
      case 'zone_fin': this.dangers.delete(e.zid); break;
      case 'projectile': if (s.actors.get(e.src)?.faction === 'ennemi' && this.alea() > this.oubli) this.tirs.set(e.pid, { pos: { ...e.pos }, vel: e.vel, r: e.radius, at: s.time, vu: s.time + delai() * 0.7 }); break;
      case 'projectile_fin': this.tirs.delete(e.pid); break;
      case 'eclair':
        if (e.vfx === 'rayon' || e.vfx === 'lame_forge') { const dx = e.to.x - e.from.x, dz = e.to.z - e.from.z; this.rayons.push({ de: e.from, yaw: Math.atan2(dx, dz), len: Math.hypot(dx, dz), at: s.time, vfx: e.vfx }); }
        else if (e.vfx === 'fil' || e.vfx === 'chaine') this.lien = true;
        break;
      case 'incante': if (s.actors.get(e.id)?.faction === 'ennemi' && e.dur > 0.8) { this.incanteur = e.id; this.coupeA = s.time + this.reaction + 0.15; } break;
      case 'incante_fin': if (e.id === this.incanteur) this.incanteur = 0; break;
    }
  }

  /** Ennemis qui comptent autour du héros. */
  ennemis(r: number): Act[] {
    const s = this.sim, p = s.player.pos, o: Act[] = [];
    for (const a of s.actors.values()) if (a.faction === 'ennemi' && !a.dead && !a.gone && !a.stealth && !a.invul && a.defId !== 'grolk_baril' && Math.abs(a.pos.x - p.x) < r && Math.abs(a.pos.z - p.z) < r) o.push(a);
    return o;
  }
  /** Choisit la cible : on finit ce qui est entamé, les soigneurs et les renforts passent avant, puis le plus proche ; un tireur regarde moins la distance. */
  vise(r: number, voulu?: (a: Act) => boolean): Act | null {
    const s = this.sim, p = s.player; let best: Act | null = null, bn = Infinity;
    const l = this.ennemis(r), tireur = (s.slot('leger')?.def.range ?? 3) > 8, boss = l.find((a) => a.kind === 'boss'), station = boss ? [...this.dangers.values()].find((z) => z.kind === 'allie') : undefined;
    for (const a of l) {
      if ((this.ignore.get(a.id) ?? 0) > s.time) continue;
      const engage = a.combatUntil > s.time, d = s.dist(p, a);
      if ((!engage || (d > 28 && a.kind !== 'boss')) && !voulu?.(a)) continue;
      let n = d * (tireur && d < 20 ? 0.4 : 1) + (engage ? 0 : 6) - (a === this.cible ? 6 : 0) + (a.hp / a.maxHp) * 5 + (a.def?.inerte && a.kind !== 'boss' ? 6 : 0) + (s.sees(p, a) ? 0 : 8);
      if (a.def?.ai === 'soigneur' && d < (tireur ? 24 : 14)) n -= 7;
      if (boss) n = a === boss ? (boss.rompuUntil > s.time ? -20 : 16) : station && a.defId === 'amenkhar_sarcophage' ? dist(a.pos, station.pos) - 10 : n;
      if (n < bn) { bn = n; best = a; }
    }
    if (best && best !== this.cible) { this.essais = 0; this.ancre = { x: best.pos.x, z: best.pos.z, arena: 24 }; }
    return (this.cible = best);
  }

  /** Meilleure direction parmi 17 (dont rester), jugée sur 1,3 s : zones annoncées, tirs, rayons, murs, eau, distance voulue. */
  private choisit(but: Pt | null, approche: Act | null, ideal: number): [number, number] {
    const s = this.sim, p = s.player, now = s.time, sp = s.space, q: Vec3 = { x: 0, y: p.pos.y, z: 0 };
    const vues = [...this.dangers.values()].filter((z) => z.vu < now && !z.oublie), refuges = vues.filter((z) => z.kind === 'refuge'), tirs = [...this.tirs.values()].filter((t) => t.vu < now);
    const derniers = this.rayons.filter((f) => f.at > now - 0.13), omega = derniers.map((f) => { const av = this.rayons.find((g) => g.at < f.at - 0.15 && g.at > f.at - 0.35 && g.vfx === f.vfx && Math.abs(ecart(f.yaw, g.yaw)) < 0.5); return av ? ecart(f.yaw, av.yaw) / (f.at - av.at) : 0; });
    const danger = (z: Danger, x: number, y: number) => { const o = z.suit ? s.actors.get(z.suit)?.pos ?? z.pos : z.pos; return dedans(z.shape, o, z.yaw, x, y, 0.45) && !refuges.some((r) => Math.abs(r.tire - z.tire) < 0.4 && dedans(r.shape, r.pos, r.yaw, x, y, -0.5)); };
    const v = (p.busyUntil > now ? 4.2 : 7) * p.speedMul, pousse = this.ennemis(9).filter((a) => a !== approche);
    const arene = approche?.kind === 'boss' ? s.dungeon?.boss : approche ? this.ancre : undefined;
    let mieux: [number, number] = [0, 0], note = Infinity; this.urgence = Infinity; this.perce = null;
    for (let i = -1; i < 16; i++) {
      const sx = i < 0 ? 0 : Math.sin((i * TAU) / 16), sz = i < 0 ? 0 : Math.cos((i * TAU) / 16); let c = i < 0 ? 0 : 0.05, fx = p.pos.x, fz = p.pos.z, fait = 0, loin = Infinity;
      const arret = but ? Math.max(0, (but.x - fx) * sx + (but.z - fz) * sz) : Infinity;
      for (let n = 1; n <= HORIZON; n++) {
        const t = n * PAS_T, l = Math.min(v * PAS_T, arret - fait); fait += l;
        if (l > 0 && i >= 0) { const y0 = sp.heightAt(fx, fz); q.x = fx + sx * l; q.z = fz + sz * l; sp.collide(q, 0.4, 1.8); if (Math.abs(sp.heightAt(q.x, q.z) - y0) > 1 || sp.waterAt(q.x, q.z) - sp.heightAt(q.x, q.z) > 1.2) c += 0.5; else { fx = q.x; fz = q.z; } }
        for (const z of vues) {
          if (z.kind === 'refuge' || z.kind === 'allie' || z.suit === p.id) continue;
          const reste = z.tire - now;
          if (z.tire <= now ? z.fin > now + t : Math.abs(reste - t) <= PAS_T / 2 + 1e-3) { if (danger(z, fx, fz)) { c += z.kind === 'parade' ? 2 : z.fin > z.tire + 0.5 ? 5 : 10; if (i < 0) this.urgence = Math.min(this.urgence, Math.max(0, reste)); } }
          else if (n === HORIZON && reste > t && danger(z, fx, fz)) c += 1.5;
        }
        for (const o of tirs) { const e = now + t - o.at; if (Math.hypot(o.pos.x + o.vel.x * e - fx, o.pos.z + o.vel.z * e - fz) < o.r + 0.75) { c += 7 - 2.5 * t; if (i < 0) this.urgence = Math.min(this.urgence, t); } }
        derniers.forEach((f, k) => {
          const y = f.yaw + omega[k] * (t + now - f.at), dx = fx - f.de.x, dz = fz - f.de.z, av = dx * Math.sin(y) + dz * Math.cos(y);
          if (av <= 0 || av >= f.len || Math.abs(dx * Math.cos(y) - dz * Math.sin(y)) > 1.55) return;
          c += 6 - 2 * t; if (i < 0 && t < this.urgence) { this.urgence = t; const a = Math.atan2(dx, dz), sens = omega[k] > 0 ? -1 : 1; this.perce = [Math.cos(a) * sens, -Math.sin(a) * sens]; }
        });
        loin = Math.min(loin, but ? Math.hypot(fx - but.x, fz - but.z) * 0.9 : approche ? Math.abs(Math.hypot(fx - approche.pos.x, fz - approche.pos.z) - approche.radius - p.radius - ideal) * 0.22 : 0);
      }
      // un tireur garde aussi ses distances avec les autres
      if (ideal > 5) for (const a of pousse) { const d = Math.hypot(fx - a.pos.x, fz - a.pos.z) - a.radius; if (d < 5) c += (5 - d) * 0.12; }
      if (arene) c += Math.max(0, Math.hypot(fx - arene.x, fz - arene.z) - arene.arena + 1.5) * 2;                          // trop loin de son territoire, un ennemi rentre chez lui et se soigne
      c += loin;
      if (c < note) { note = c; mieux = [sx, sz]; }
    }
    return mieux;
  }

  private rang: ActionSlot[] = []; private cle = '';
  /** l'ultime, puis les sorts à longue recharge, et pour finir celui qu'on répète */
  private ordre() {
    const s = this.sim, cle = s.state.bar.join() + s.state.level;
    if (cle !== this.cle) { this.cle = cle; const cd = (k: ActionSlot) => s.slot(k)?.def.cd ?? 0; this.rang = (['s1', 's2', 's3', 's4', 'art'] as ActionSlot[]).sort((a, b) => cd(b) - cd(a)); this.rang.unshift('ult'); }
    return this.rang;
  }
  /** Remplit l'intention pour ce pas. route : prochain point du chemin quand la cible n'est pas en vue. */
  agit(it: Intent, route: Pt | null) {
    const s = this.sim, p = s.player, now = s.time, c = this.cible!, loin = s.dist(p, c), presse = (k: ActionSlot) => it.pressed.add(k);
    const portee = s.slot('leger')?.def.range ?? 3, tireur = portee > 8, boss = c.kind === 'boss';
    it.aimYaw = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z); it.aimPitch = -0.12;
    // verrouille la cible voulue ; si le jeu en accroche obstinément une autre, on s'en contente
    if (s.lockId !== c.id && now > this.verrouA && loin < 32 && this.essais < 6) { this.verrouA = now + 0.1; this.essais++; presse('verrou'); }
    for (const [k, o] of this.tirs) if (now - o.at > 6) this.tirs.delete(k);
    for (const [k, z] of this.dangers) if (z.fin < now - 1 && z.tire < now - 1) this.dangers.delete(k);
    while (this.rayons[0] && this.rayons[0].at < now - 0.5) this.rayons.shift();
    const vues = [...this.dangers.values()].filter((z) => z.vu < now);

    if (--this.pense <= 0) {
      this.pense = 3;
      const pres = (k: TelegraphKind) => vues.filter((z) => z.kind === k && z.shape.k === 'cercle').sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0];
      const trou = vues.find((z) => z.kind === 'refuge' && z.shape.k !== 'cercle'); let refuge: Pt | undefined = pres('refuge')?.pos;
      if (trou) { const d = Math.max(5, trou.shape.k === 'ligne' ? (p.pos.x - trou.pos.x) * Math.sin(trou.yaw) + (p.pos.z - trou.pos.z) * Math.cos(trou.yaw) : Math.min(12, dist(trou.pos, p.pos))); refuge = { x: trou.pos.x + Math.sin(trou.yaw) * d, z: trou.pos.z + Math.cos(trou.yaw) * d }; }
      const fuite = this.lien && boss ? { x: p.pos.x + (p.pos.x - c.pos.x) * 9, z: p.pos.z + (p.pos.z - c.pos.z) * 9 } : undefined;
      // un cercle allié se rejoint, sauf les braseros d'Ymirok tant que le froid ne mord pas
      const allie = c.defId === 'ymirok' && (p.statuses.find((x) => x.def.id === 'grand_froid')?.stacks ?? 0) < 4 ? undefined : pres('allie')?.pos;
      const but = refuge ?? fuite ?? allie; this.lien = false;
      this.poste = !!but; this.voyage = but ? dist(but, p.pos) : 0;
      this.dir = this.choisit(but ?? route, c, tireur && !route ? Math.min(10, portee * 0.6) : Math.max(0.6, portee * 0.45));
    }
    [it.mx, it.mz] = this.dir; const u = this.urgence;
    it.sprint = (this.voyage > 9 || (!this.poste && loin > 14)) && p.stamina > 50;

    // défense : parade au dernier moment sur un coup de laiton, roulade juste avant l'impact
    const occupe = !!p.cast || p.busyUntil > now, esquive = () => presse(p.stamina >= 25 ? 'roulade' : 'dash');
    const imminent = vues.filter((z) => !z.oublie && z.tire > now && z.tire - now < 0.6 && (z.kind === 'esquive' || z.kind === 'parade') && !z.suit && dedans(z.shape, z.pos, z.yaw, p.pos.x, p.pos.z, 0.3) && !vues.some((r) => r.kind === 'refuge' && Math.abs(r.tire - z.tire) < 0.4)).sort((a, b) => a.tire - b.tire)[0];
    if (imminent) { const d = imminent.tire - now; if (imminent.kind === 'parade') { if (d < 0.11) { if (occupe) esquive(); else presse('leger'); } return; } if (d < 0.13) { esquive(); return; } }
    else if (u < 0.16) { if (this.perce) [it.mx, it.mz] = this.perce; esquive(); return; }

    const foule = this.ennemis(7).length, dur = c.rank !== 'normal';
    if (p.hp < p.maxHp * (boss ? 0.5 : 0.42) && s.state.consumables.potion_vie && (p.cds.get('potion_vie')?.ready ?? 0) <= now) presse('potion');
    if (occupe || u < 0.45) return;
    // interrompre une incantation : sort prévu pour ça, sinon un coup lourd
    const incante = this.incanteur ? s.actors.get(this.incanteur) : undefined;
    if (incante?.cast && now > this.coupeA && incante === c) {
      const k = (['s1', 's2', 's3', 's4', 'art'] as const).find((x) => { const o = s.slot(x); return o?.usable && usage(o.def).coupe && loin <= o.def.range; });
      if (k) { presse(k); return; }
      if (boss) { if (loin < (s.slot('lourd')?.def.range ?? 3) + 0.4) presse('lourd'); else { it.mx = Math.sin(it.aimYaw); it.mz = Math.cos(it.aimYaw); it.sprint = true; } return; }
    }
    if (this.voyage > 1.6 || !s.sees(p, c)) return;
    if (c.statuses.some((x) => x.def.id === 'boss_garde') && loin <= (s.slot('lourd')?.def.range ?? 3) + 0.5) { presse('lourd'); return; }
    for (const k of this.ordre()) {
      const o = s.slot(k); if (!o?.usable || (o.def.cast ?? 0) > u - 0.3) continue;
      const g = usage(o.def); if (g.maladie && c.statuses.some((x) => x.def.id === g.maladie && x.until > now + 1.5)) continue;
      if (o.def.cost2 === 1 && !g.appelle && p.res2 < p.maxRes2 * 0.8) continue;                                                              // on dépense les points en une fois
      if (g.appelle && [...s.actors.values()].some((a) => a.kind === 'familier' && a.ownerId === p.id && !a.dead)) continue;
      const touche = loin <= Math.max(o.def.range, 3);
      if (g.coupe && boss) continue;                                      // gardé pour l'incantation
      if (g.soigne ? p.hp > p.maxHp * 0.65 : !g.frappe ? !(loin < 9 && (dur || foule > 1 || p.hp < p.maxHp * 0.7)) : !touche) continue;
      if (g.bouge && (this.poste || (tireur && loin > 6 && g.frappe))) continue;
      if (g.nappe && !dur && this.ennemis(20).filter((a) => dist(a.pos, c.pos) < 5).length < 2) continue;
      if (k === 'ult' && !dur && foule < 3) continue;
      presse(k); return;
    }
    if (loin <= portee + (this.poste ? -0.3 : 0.6)) { if (c.maxRupture > 0 && c.rompuUntil < now && now - this.lourdA > 6 && u > 1.1) { this.lourdA = now; presse('lourd'); } else presse('leger'); }
  }
}
