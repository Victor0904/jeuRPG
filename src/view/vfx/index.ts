// Effets visuels : traduit les événements de la simulation en effets. Ne modifie jamais la simulation.
//   createVfx({ profondeur, corps }) → ViewSystem. profondeur : stage.meteo.profondeur (particules douces) ; corps : id → Body (mains, armes, silhouettes).
import * as THREE from 'three';
import { registry } from '../../sim/api';
import type { Sim } from '../../sim/sim';
import type { Actor, MonsterDef, School, SimEvent, Vec3 } from '../../sim/types';
import type { Body, ViewCtx, ViewSystem } from '../types';
import { ANNEAU, ECOLES, FLASH, G, LUEUR, M, TONS } from './ecoles';
import { Incantation, Projectile, Tenu, butin, etend, ficheStatut, habille } from './durables';
import { F, R, S, TAU, hasard, type Element, type Grain, type Ruban } from './moteur';
import { colonne, croissant, defaut, eclat, foudre, joue, onde, sceau, type Auteur } from './recettes';
import { Effets, cadre, rayonDe, type Prof } from './scene';
import type { Terrain } from './relief';
import grainsUrl from './grains.webp?url';
import sceauxUrl from './sceaux.webp?url';
import bruitsUrl from './bruits.webp?url';

export interface OptionsVfx { profondeur?: Prof; corps?: (id: number) => Body | undefined }
/** école du dash et des images rémanentes de chaque classe */
const ECOLE_CLASSE: Record<string, School> = { guerrier: 'physique', voleur: 'ombre', magicien: 'arcane', demoniste: 'ombre', pretre: 'sacre', sylvarque: 'nature', forgerune: 'feu', chronolame: 'temps' };
/** matière projetée quand on frappe une famille de monstres */
type Mat = 'chair' | 'os' | 'bois' | 'pierre' | 'vase' | 'glace' | 'esprit' | 'braise';
const MATIERE: Partial<Record<string, Mat>> = { mort_vivant: 'os', sylve: 'bois', golem: 'pierre', gelee: 'vase', esprit: 'esprit', elementaire: 'pierre', araignee: 'vase', insecte: 'vase', demon: 'braise', convoi: 'bois' };
const vaseuse = (a: number, b: number): Grain => ({ ...ECOLES.sang.eclat, a, b });
const CHOC: Record<Mat, [Grain, number][]> = {
  chair: [[ECOLES.sang.eclat, 6], [ECOLES.sang.corps, 1]], os: [[G.os, 6], [G.pas, 3]], bois: [[G.copeau, 6], [G.pas, 2]], pierre: [[G.pierre, 7], [G.pas, 4]], vase: [[vaseuse(TONS.nature.c, TONS.nature.s), 8]],
  glace: [[ECOLES.givre.eclat, 7]], esprit: [[ECOLES.arcane.trace, 3], [ECOLES.ombre.trace, 5]], braise: [[ECOLES.feu.eclat, 6], [ECOLES.sang.eclat, 3]],
};
/** ce qui tombe pendant l'annonce et touche terre à la fin : pièce, taille (part du rayon), lueur */
const CHUTES: Record<string, ['roche' | 'cristal' | 'enclume', number, number]> = { meteore: ['roche', 0.42, 2.2], soleil: ['roche', 0.42, 2.6], etoile: ['cristal', 0.45, 1.8], eclat_etoile: ['cristal', 0.45, 1.8], rocher: ['roche', 0.52, 0], glace: ['cristal', 0.55, 0.5], enclume: ['enclume', 0.42, 0.2], caisse: ['roche', 0.4, 0] };
interface Zone { annonce: Element | null; nappe: Tenu | null; suit: number; tourne: boolean; refuge: boolean; sol: Tenu | null }
interface Rayon { r: Ruban[]; fin: number; e: School; long: number; cible: Vec3 | null; acc: number }
interface Sillage { id: number; fin: number; prochain: number; e: School; r: Ruban[]; fant: number }
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), LOIN = 85, PRES = 48;

export function createVfx(o: OptionsVfx = {}): ViewSystem & { x: Effets | null } {
  let x: Effets, ctx: ViewCtx, sim: Sim, alpha = 1, lent = 0, echelle = 1, veille = 0, impacts = 0, lampes = 0; const sys: ViewSystem & { x: Effets | null } = { name: 'vfx', x: null };
  const zones = new Map<number, Zone>(), projs = new Map<number, Projectile>(), statuts = new Map<number, Map<string, Tenu>>(), incants = new Map<number, Incantation>(), butins = new Map<number, Tenu>(), rayons = new Map<number, Rayon>(), invoques = new Map<number, { x: number; y: number; z: number; h: number; e: School }>(), sillages: Sillage[] = [], dots = new Map<number, number>();
  const pos = { x: 0, y: 0, z: 0 }, P = (a: Actor) => { pos.x = a.prev.x + (a.pos.x - a.prev.x) * alpha; pos.y = a.prev.y + (a.pos.y - a.prev.y) * alpha; pos.z = a.prev.z + (a.pos.z - a.prev.z) * alpha; return pos; };
  const loin = (p: { x: number; z: number }, d = LOIN) => { const c = ctx.camera.position; return (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > d * d; }, act = (id: number) => sim.actors.get(id);
  const main = (a: Actor, out: THREE.Vector3) => { const b = o.corps?.(a.id); if (b) return b.point('main_d', out); const q = P(a), s = Math.sin(a.yaw), c = Math.cos(a.yaw), r = a.radius + 0.25; return out.set(q.x + s * r - c * 0.28, q.y + a.height * 0.62, q.z + c * r + s * 0.28); };
  const AUT: Auteur = { h: 1.8, tag: '', main: new THREE.Vector3(), bouche: new THREE.Vector3(), boss: false };
  const auteur = (a: Actor | undefined, p: Vec3): Auteur => { if (!a) { AUT.h = 1.8; AUT.tag = ''; AUT.boss = false; AUT.main.set(p.x, p.y + 1.2, p.z); AUT.bouche.copy(AUT.main); return AUT; } AUT.h = Math.min(4.5, a.height); AUT.tag = a.anim.tag; AUT.boss = a.kind === 'boss'; main(a, AUT.main); const b = o.corps?.(a.id); if (b) b.point('bouche', AUT.bouche); else AUT.bouche.set(a.pos.x + Math.sin(a.yaw) * a.radius, a.pos.y + a.height * 0.72, a.pos.z + Math.cos(a.yaw) * a.radius); return AUT; };
  const cale = (t: Tenu, a: Actor) => { const q = P(a); t.x = q.x; t.y = q.y; t.z = q.z; t.yaw = a.yaw; t.vx = a.vel.x; t.vy = a.vel.y; t.vz = a.vel.z; };
  const defStatut = (id: string) => registry.data.statuses[id] ?? registry.statuses[id], ecoleDe = (a: Actor | undefined): School => (a && (ECOLE_CLASSE[a.defId] ?? (registry.data.monsters[a.defId] as MonsterDef | undefined)?.abilities[0]?.school)) || 'physique';
  const anneauPris = (n: number, p: Vec3, h: number, a: number, b: number, k: number) => x.forme({ st: F.halo, x: p.x, y: p.y + h, z: p.z, r0: k * 0.84, r1: k, s0: 0.3, s1: 1, vie: 0.35 + n * 0.1, a, b, lum: 2, sortie: 0.25 });

  // ───────────── Mouvement
  const sol = (a: Actor): 'eau' | 'neige' | 'terre' => { const s = sim.space, w = s.waterAt(a.pos.x, a.pos.z); return w > a.pos.y - 0.05 && w > s.heightAt(a.pos.x, a.pos.z) ? 'eau' : ctx.shared.uSnow.value > 0.35 || (s.id === 'monde' && sim.world.zoneAt(a.pos.x, a.pos.z) === 'givrefer') ? 'neige' : 'terre'; };
  const poussiere = (a: Actor, n: number, k: number, R0 = 0.25) => { const m = sol(a), p = a.pos, y = m === 'eau' ? Math.max(p.y, sim.space.waterAt(p.x, p.z)) : p.y; x.jet(m === 'eau' ? G.gerbe : m === 'neige' ? G.neige : G.pas, n, p.x, y + 0.08, p.z, R0, k); if (m === 'eau') { x.jet(G.eau, n * 2, p.x, y + 0.05, p.z, R0, k * 0.8); x.sol({ c: S.onde, x: p.x, y, z: p.z, r: 0.5 + k * 0.6, vie: 0.6, a: TONS.givre.c, b: TONS.givre.v, lum: 0.9, al: 0.5, add: 0.4 }); } };
  const fantome = (a: Actor, e: School, vie = 0.34, force = 1.5) => { const b = o.corps?.(a.id), t = TONS[e]; if (b) x.fantomes.prend(b.root, e === 'physique' ? M.os : t.c, e === 'physique' ? M.laitonS : t.v, vie, e === 'ombre' ? 0.9 : force); };
  /** traînée d'un corps lancé : images rémanentes et rubans, pendant `dur` secondes */
  const file = (a: Actor, e: School, dur: number, fant = 3) => {
    const t = TONS[e], ph = e === 'physique', r = [0.3, 0.55, 0.8].map((h, i) => { const q = x.rubans.prend(e === 'ombre' ? R.encre : e === 'feu' ? R.flamme : R.trainee, 0.02, [0.12, 0.3, 0.16][i], ph ? M.os : t.c, ph ? M.osS : e === 'ombre' ? t.n : t.v, ph ? 1 : 1.5, e === 'ombre' ? 0.15 : 0.7, dur + 0.3, ph ? 0.4 : 0.75); q.long = 0.26; q.sortie = 0.25; q.tremble = 0; q.ax = h; return q; });
    sillages.push({ id: a.id, fin: x.T.value + dur, prochain: 0, e, r, fant });
  };
  const bouffee = (p: Vec3, h: number, e: School, k = 1) => { x.jet(ECOLES[e].corps, 9 * k, p.x, p.y + h * 0.4, p.z, 0.35, k); x.jet(ECOLES[e].brume, 5 * k, p.x, p.y + h * 0.5, p.z, 0.35, k * 0.9); x.jet(ECOLES[e].eclat, 8 * k, p.x, p.y + h * 0.5, p.z, 0.3, k * 0.9); };

  // ───────────── Touches
  function touche(e: Extract<SimEvent, { t: 'degats' }>) {
    const d = act(e.dst), s = act(e.src), p = e.pos; if (loin(p, 60)) return; const E = ECOLES[e.school];
    if (e.ability && defStatut(e.ability)) { const t = dots.get(e.dst) ?? -1; if (x.T.value - t < 0.25) return; dots.set(e.dst, x.T.value); x.jet(E.trace, 3, p.x, p.y, p.z, 0.2, 0.9); return; }
    x.charge = Math.min(1, x.charge + 0.045); if (++impacts > 10) return;
    const dx = p.x - (s?.pos.x ?? p.x), dz = p.z - (s?.pos.z ?? p.z), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, r = (d?.radius ?? 0.4) * 0.75, X = p.x - ux * r, Z = p.z - uz * r, y = p.y, gros = Math.min(1.9, 0.75 + (d?.height ?? 1.8) * 0.12), fort = (e.heavy ? 1.3 : 1) * (e.crit ? 1.3 : 1), k = gros * fort, calme = 1 - 0.55 * x.charge;
    if (e.blocked) { x.jet(ECOLES.physique.eclat, 9, X, y, Z, 0.05, k * 0.9, -ux, 0.4, -uz); x.jet(FLASH.physique, 1, X, y, Z, 0, k * 0.6); return; }
    if (e.absorbed && d) x.forme({ st: F.dome, x: d.pos.x, y: d.pos.y + d.height * 0.5, z: d.pos.z, r0: d.radius + 0.6, r1: d.height * 0.66, h0: 0, s0: 0.95, s1: 1.06, vie: 0.22, a: TONS.sacre.c, b: TONS.sacre.v, lum: 1.8 });
    x.jet(FLASH[e.school], 1, X, y, Z, 0, k * (e.crit ? 1.05 : 0.58)); if (e.crit || e.heavy) { x.jet(G.rayons, 1, X, y, Z, 0, k * 0.8); x.jet(ANNEAU[e.school], 1, X, y, Z, 0, k * 0.55); if (lampes < 2) { lampes++; x.lumiere(e.school, X, y, Z, 0.7, 6, 0.2); } }
    const m: Mat = d?.kind === 'joueur' || d?.kind === 'pnj' ? 'chair' : MATIERE[(d as { def?: MonsterDef } | undefined)?.def?.family ?? ''] ?? 'chair'; for (const [g, n] of CHOC[m]) { x.vx = ux * 2.2; x.vz = uz * 2.2; x.jet(g, n * fort * calme, X, y, Z, 0.08, gros * 0.95); }
    if (e.school === 'physique') { x.vx = ux * 1.5; x.vz = uz * 1.5; x.jet(E.eclat, 5 * fort * calme, X, y, Z, 0.05, k * 0.8); } else { x.jet(E.eclat, 7 * fort * calme, X, y, Z, 0.1, k * 0.9); x.jet(E.corps, 2 * fort * calme, X, y, Z, 0.15, k * 0.7); if (e.crit) x.jet(E.motif, 3, X, y, Z, 0.2, k * 0.8); }
  }
  function meurt(id: number, p: Vec3) {
    const a = act(id); if (loin(p, 60)) return; const h = a?.height ?? 1.8, r = a?.radius ?? 0.4, boss = a?.kind === 'boss', k = Math.min(3, 0.6 + h * 0.3), fam = (a as { def?: MonsterDef } | undefined)?.def?.family ?? '', m = MATIERE[fam] ?? 'chair', y = p.y + h * 0.4;
    for (const [g, n] of CHOC[m]) x.jet(g, n * 2, p.x, y, p.z, r, k); x.jet(G.poussiere, 5, p.x, p.y + 0.15, p.z, r * 1.4, k * 0.8);
    if (m === 'pierre') x.debris('roche', 9, p.x, y, p.z, r, [0.12 * k, 0.34 * k], 4, M.pierre); else if (m === 'esprit' || fam === 'demon') { x.jet(ECOLES.ombre.corps, 10, p.x, y, p.z, r, k); x.jet(ECOLES.ombre.motif, 2, p.x, y + 0.4, p.z, r * 0.5, k); } else if (m === 'vase') x.sol({ c: S.tache, x: p.x, y: p.y, z: p.z, r: r * 3, vie: 5, a: TONS.nature.v, b: TONS.nature.s, lum: 0.9, add: 0, yaw: hasard(0, TAU), entree: 0.15, sortie: 1.5 }); else if (m === 'chair') x.sol({ c: S.tache, x: p.x, y: p.y, z: p.z, r: r * 2.6, vie: 5, a: TONS.sang.s, b: TONS.sang.n, lum: 0.8, add: 0, al: 0.85, yaw: hasard(0, TAU), entree: 0.4, sortie: 1.5 });
    // l'âme quitte le corps
    x.etale = 0.5; x.jet({ ...ECOLES.sacre.trace, c: 0, n: 1, a: M.blanc, b: M.laitonC, vie: [0.8, 1.6], h: [0.8, 2.2], s: [0.04, 0.1] }, 8 * k, p.x, y, p.z, r, 1);
    if (boss) { const e = ecoleDe(a); for (let i = 0; i < 3; i++) { x.retard = i * 0.25; eclat(x, p.x, y, p.z, e, k * 1.4); } onde(x, p.x, p.y, p.z, 12, e, 0.9, 1.2); colonne(x, p.x, p.y, p.z, r * 1.4, 14, e, 1.8); x.etale = 1.2; x.jet(ECOLES[e].motif, 40, p.x, y, p.z, r * 2, 2); x.lumiere(e, p.x, y + 1, p.z, 2, 26, 1.8); ctx.shake(0.7, 0.9); }
  }

  // ───────────── Capacités
  function capacite(e: Extract<SimEvent, { t: 'capacite' }>) {
    const a = act(e.id), t = e.action, p = e.pos; if (!a || loin(p)) return;
    if (t.t === 'coup') {
      if (e.vfx === 'rayon' || e.vfx === 'lame_forge') { tenirRayon(a, e.school, rayonDe(t.shape), null, a.cast?.channel ? 0.42 : 0.32); if (!a.cast?.channel) joue(x, e.vfx, cadre(t.shape, p.x, p.y, p.z, e.yaw, e.school, e.id), auteur(a, p), true); return; }
      return joue(x, e.vfx, cadre(t.shape, p.x, p.y, p.z, e.yaw, e.school, e.id), auteur(a, p), true);
    }
    if (t.t === 'elan') { const ec: School = e.vfx === 'pas_temps' ? 'temps' : e.vfx === 'ruee' || !e.vfx ? ecoleDe(a) : e.school; file(a, a.kind === 'joueur' ? ec : e.school, Math.min(1, t.dist / t.speed), 4); poussiere(a, 8, 1.2, 0.4); if (e.vfx === 'ruee' || e.vfx === 'estoc') { x.jet(ANNEAU.physique, 1, p.x, p.y + 1, p.z, 0, 1); onde(x, p.x, p.y, p.z, 1.8, 'physique', 0.3, 0.7); } if (e.vfx === 'pas_temps') sceau(x, p.x, p.y, p.z, 1.6, 'temps', 0.9, { spin: 4 }); return; }
    if (t.t === 'teleporte') { const ec: School = e.vfx === 'fumee' || e.vfx === 'suie' ? 'ombre' : e.vfx === 'feu' ? 'feu' : e.vfx === 'sable' ? 'physique' : e.school; for (const q of [p, a.pos]) { if (e.vfx === 'suie' || e.vfx === 'fumee') x.jet(G.suie, 12, q.x, q.y + 0.9, q.z, 0.4, 0.9); if (e.vfx === 'sable') x.jet(G.sable, 12, q.x, q.y + 0.8, q.z, 0.4, 1); bouffee(q, a.height, ec, 1); if (e.vfx === 'ether') sceau(x, q.x, q.y, q.z, 1.7, 'arcane', 0.7, { spin: 3, entree: 0.08 }); } eclat(x, a.pos.x, a.pos.y + 1, a.pos.z, ec, 0.9); fantome(a, ec, 0.45); lien(p, a.pos, a.height, ec); return; }
    if (t.t === 'soi' || t.t === 'special') return soi(a, e.vfx, e.school, t.t === 'special' ? t.id : '', p);
  }
  /** ruban qui relie le départ et l'arrivée d'un saut instantané */
  function lien(p: Vec3, q: Vec3, h: number, e: School) { const t = TONS[e], r = x.rubans.prend(e === 'ombre' ? R.encre : R.trainee, 0.05, 0.42, t.c, e === 'ombre' ? t.n : t.v, e === 'ombre' ? 1 : 1.7, e === 'ombre' ? 0.15 : 0.85, 0.34, 0.85); r.tend(p.x, p.y + h * 0.5, p.z, q.x, q.y + h * 0.5, q.z, 14, 0.1); r.sortie = 0.3; }
  /** gestes tournés vers soi : posture, bouclier, soin, pouvoir de classe */
  function soi(a: Actor, vfx: string | undefined, e: School, id: string, dep: Vec3) {
    const p = a.pos, h = a.height, E = ECOLES[e], t = E.t; if (!vfx) return; const phys = e === 'physique', A = phys ? M.laitonC : t.c, B = phys ? M.laiton : t.v;
    switch (vfx) {
      case 'bouclier': x.forme({ st: F.dome, x: p.x, y: p.y + h * 0.5, z: p.z, r0: a.radius + 0.9, r1: h * 0.8, h0: 0, s0: 1.6, s1: 0.9, vie: 0.4, a: A, b: B, lum: 2 }); onde(x, p.x, p.y, p.z, 1.8, e, 0.4, 0.8); x.jet(phys ? ECOLES.physique.eclat : E.eclat, 12, p.x, p.y + h * 0.5, p.z, 0.6, 0.8); return;
      case 'soin': return soigne(a, e === 'physique' ? 'sang' : e, 1.4);
      case 'suie': bouffee(p, h, 'ombre', 0.9); x.jet(G.suie, 9, p.x, p.y + 0.8, p.z, 0.4, 0.8); return;
      case 'image': fantome(a, 'temps', 0.9, 1.8); anneauPris(1, p, h * 0.5, t.c, t.v, 1.4); x.jet(ECOLES.temps.motif, 6, p.x, p.y + 1, p.z, 0.4, 1); return;
      case 'cri': joue(x, 'cri', cadre({ k: 'cercle', r: 4 }, p.x, p.y, p.z, a.yaw, e, a.id), auteur(a, p), false); return;
      case 'sang': x.jet(ECOLES.sang.eclat, 16, p.x, p.y + h * 0.6, p.z, 0.2, 1); x.jet(ECOLES.sang.motif, 14, p.x, p.y + 0.6, p.z, 0.5, 1); x.sol({ c: S.ombre, x: p.x, y: p.y, z: p.z, r: 1.6, vie: 1.1, a: TONS.sang.c, b: TONS.sang.v, lum: 1.4, add: 0.6, spin: -1 }); return;
      case 'pas_temps': { fantome(a, 'temps', 0.5); lien(dep, p, h, 'temps'); for (const q of [dep, p]) { sceau(x, q.x, q.y, q.z, 1.7, 'temps', 1, { spin: -4 }); x.jet(ECOLES.temps.eclat, 12, q.x, q.y + 1, q.z, 0.4, 0.9); x.jet(ECOLES.temps.motif, 4, q.x, q.y + 1, q.z, 0.4, 1); } eclat(x, p.x, p.y + 1, p.z, 'temps', 1); return; }
      case 'portail': case 'invocation': joue(x, 'invocation', cadre({ k: 'cercle', r: 2 }, p.x + Math.sin(a.yaw + 0.9) * 1.8, p.y, p.z + Math.cos(a.yaw + 0.9) * 1.8, a.yaw, vfx === 'portail' ? 'feu' : e, a.id), auteur(a, p), false); return;
      case 'dague': case 'taille_large': if (id === 'mille') { x.sol({ c: S.voile, x: p.x, y: p.y, z: p.z, r: 9.5, vie: 2.5, a: TONS.ombre.s, b: TONS.ombre.n, lum: 0.6, al: 0.75, add: 0, entree: 0.25, sortie: 0.5 }); onde(x, p.x, p.y, p.z, 9, 'ombre', 0.6); mille.id = a.id; mille.fin = x.T.value + 2.5; return; } joue(x, vfx, cadre({ k: 'cone', r: 2.9, angle: vfx === 'dague' ? 80 : 120 }, p.x, p.y, p.z, a.yaw, 'physique', a.id), auteur(a, p), true); return;
      case 'colonne': case 'minuit': case 'stase': case 'stase_fin': return;                                             // la zone qui suit porte l'effet
      default: x.sol({ c: E.sceau, x: p.x, y: p.y, z: p.z, r: 1.9, vie: 1, a: A, b: B, lum: 1.35, add: phys ? 0.8 : Math.min(0.85, E.add + 0.1), spin: 1.6, entree: 0.15, sortie: 0.5 }); anneauPris(1, p, h * 0.5, A, B, 1.3); x.etale = 0.2; x.jet(phys ? G.brillant : E.motif, 9, p.x, p.y + h * 0.4, p.z, 0.6, 1); x.jet(LUEUR[e], 1, p.x, p.y + h * 0.5, p.z, 0, 2);
    }
  }
  const mille = { id: 0, fin: 0 };
  function soigne(a: Actor, e: School, k: number, pilier = true) { const p = a.pos, h = a.height, s = e === 'sacre'; x.etale = 0.35; x.dh = h * 0.6; x.jet(e === 'sang' ? ECOLES.sang.motif : s ? G.soinOr : G.soin, 9 * k, p.x, p.y + h * 0.35, p.z, a.radius + 0.3, 1); if (!pilier) return; x.forme({ st: F.colonne, x: p.x, y: p.y - 0.1, z: p.z, r0: a.radius + 0.35, r1: a.radius + 0.25, h1: h * 1.5, vie: 0.6 * k, a: TONS[e].c, b: TONS[e].v, lum: 1.4, al: 0.7, add: 0.95, sortie: 0.4 }); x.sol({ c: S.voile, x: p.x, y: p.y, z: p.z, r: a.radius + 1, vie: 0.7 * k, a: TONS[e].c, b: TONS[e].v, lum: 0.9, add: 0.9, entree: 0.1, sortie: 0.5 }); }
  function tenirRayon(a: Actor, e: School, long: number, cible: Vec3 | null, dur: number) {
    let r = rayons.get(a.id); const t = TONS[e], enc = e === 'ombre' || e === 'sang'; if (!r) { r = { r: [x.rubans.prend(enc ? R.encre : R.rayon, 0.34, 0.3, t.c, enc ? t.n : t.v, enc ? 1.3 : 2.2, enc ? 0.2 : 0.9, dur), x.rubans.prend(R.rayon, 0.1, 0.09, enc ? t.c : M.blanc, enc ? t.v : t.c, enc ? 1.6 : 2.8, enc ? 0.6 : 1, dur)], fin: 0, e, long, cible: null, acc: 0 }; for (const q of r.r) q.sortie = 0.14; rayons.set(a.id, r); }
    r.fin = x.T.value + dur; r.long = long; r.cible = cible; for (const q of r.r) q.fin = r.fin;
  }
  function eclairDe(e: Extract<SimEvent, { t: 'eclair' }>) {
    const { from: p, to: q } = e, t = TONS[e.school]; if (loin(p) && loin(q)) return; const v = e.vfx ?? '';
    if (v === 'chaine' || v === 'harpon') { const r = x.rubans.prend(R.chaine, 0.13, 0.13, M.pierre, M.suie, 1, 0, 0.27); r.tend(p.x, p.y, p.z, q.x, q.y, q.z, 14, -0.3); return; }
    if (v === 'fil' || v === 'seve' || v === 'racine' || v === 'racines') { const r = x.rubans.prend(v === 'fil' ? R.trainee : R.liane, 0.09, 0.09, v === 'fil' ? M.blanc : t.c, v === 'fil' ? M.os : t.s, 1.2, v === 'fil' ? 0.4 : 0.3, 0.27); r.tend(p.x, p.y, p.z, q.x, q.y, q.z, 14, -0.25); if (v === 'seve') x.jet(ECOLES.nature.trace, 4, q.x, q.y, q.z, 0.4, 1); return; }
    if (v === 'rayon' || v === 'lame_forge' || v === 'rayon_dore') { for (const [l, lum] of [[0.5, 2], [0.16, 3.4]]) { const r = x.rubans.prend(R.rayon, l, l, t.c, t.v, lum, 0.92, 0.29); r.tend(p.x, p.y, p.z, q.x, q.y, q.z, 14); r.sortie = 0.12; } x.jet(ECOLES[e.school].eclat, 6, q.x, q.y, q.z, 0.3, 1); return; }
    const f = e.school === 'nature' || e.school === 'physique' ? 'foudre' : e.school; x.eclair(p.x, p.y, p.z, q.x, q.y, q.z, f, 0.15, 0.32, 0.7); x.eclair(p.x, p.y, p.z, q.x, q.y, q.z, f, 0.06, 0.24, 1.1, 0.7); x.jet(FLASH[f], 1, q.x, q.y, q.z, 0, 1.1); x.jet(ECOLES[f].eclat, 8, q.x, q.y, q.z, 0.1, 0.8); if (lampes++ < 2) x.lumiere(f, q.x, q.y, q.z, 0.9, 8, 0.22);
  }

  // ───────────── Annonces et zones
  function annonce(e: Extract<SimEvent, { t: 'telegraphe' }>) {
    if (loin(e.pos, LOIN + rayonDe(e.shape)) || (e.kind === 'allie' && e.delay < 0.6)) return; const s = act(e.follow ?? 0), y = x.y(e.pos.x, e.pos.z, e.pos.y), an = x.annonces.annonce(e.shape, { x: e.pos.x, y, z: e.pos.z }, e.yaw, e.delay, e.kind), z: Zone = { annonce: an, nappe: null, suit: e.follow ?? 0, tourne: e.shape.k === 'cone' || e.shape.k === 'ligne', refuge: e.kind === 'refuge', sol: null }; zones.set(e.zid, z);
    if (s) { z.sol = new Tenu({}, cadre(e.shape, e.pos.x, y, e.pos.z, e.yaw, e.school)); an.suit(z.sol, z.tourne); }
    const vfx = sim.zones.find((q) => q.id === e.zid)?.vfx ?? '', c = CHUTES[vfx];
    // station à occuper (bassin, puits, rai de lune) : sa matière est là tant qu'elle attend
    if (e.kind === 'allie' && e.delay >= 3) z.nappe = etend(x, vfx, cadre(e.shape, e.pos.x, y, e.pos.z, e.yaw, e.school), e.delay);
    if (!c || e.shape.k !== 'cercle') return;
    // l'objet annoncé tombe pour de vrai : il touche le sol quand le bord se ferme
    const d = Math.min(e.delay, 0.95), r = e.shape.r, T = TONS[e.school], h = 19, chaud = e.school === 'feu', p = x.solides.chute(c[0], e.pos.x, y, e.pos.z, c[0] === 'enclume' ? 1.5 : r * c[1], h, d, 0.02, c[0] === 'enclume' ? 0xffffff : chaud ? M.suie : c[0] === 'cristal' ? T.v : M.pierre, T.v, c[2], c[2] > 1 ? 7 : 0.6); p.t0 += e.delay - d; p.fin += e.delay - d; p.wx = c[0] === 'roche' ? 5 : 0; p.reflet = c[0] === 'roche' ? 0 : 1;
    if (c[0] === 'enclume') p.q.identity(); if (c[2] > 1) { chutes.push({ p, r: r * 0.5, e: e.school, ruban: null }); }
  }
  const chutes: { p: { x: number; y: number; z: number; t0: number; fin: number }; r: number; e: School; ruban: Ruban | null }[] = [];
  function zone(e: Extract<SimEvent, { t: 'zone' }>) {
    const avant = zones.get(e.zid); if (loin(e.pos, LOIN + rayonDe(e.shape))) { zones.delete(e.zid); return; } const y = x.y(e.pos.x, e.pos.z, e.pos.y), c = cadre(e.shape, e.pos.x, y, e.pos.z, e.yaw, e.school, e.src), src = act(e.src); if (avant) { avant.annonce?.suit(null); avant.annonce = null; avant.nappe?.finit(x, 0.5); avant.nappe = null; }
    if (avant?.refuge) { x.forme({ st: F.dome, x: c.x, y, z: c.z, r0: c.r, r1: c.r, h0: 0, s0: 0.9, s1: 1.05, vie: 0.6, a: TONS.givre.c, b: TONS.givre.v, lum: 1.8 }); x.jet(ECOLES.givre.eclat, 14, c.x, y + 0.6, c.z, c.r, 0.9); return; }
    if (e.vfx === 'siphon') { const t = proche(e.pos); if (src) tenirRayon(src, e.school, 0, t ? { x: t.pos.x, y: t.pos.y + t.height * 0.55, z: t.pos.z } : { x: e.pos.x, y: y + 1, z: e.pos.z }, 0.5); return; }
    x.charge = Math.min(1, x.charge + 0.05); if (e.vfx || src?.kind !== 'joueur') joue(x, e.vfx, c, auteur(src, e.pos), false); else defaut(x, c, 0.35);
    if (e.dur > 0) { const z: Zone = avant ?? { annonce: null, nappe: null, suit: e.follow ?? 0, tourne: false, refuge: false, sol: null }; z.suit = e.follow ?? 0; z.nappe = etend(x, e.vfx, c, e.dur); zones.set(e.zid, z); }
  }
  const proche = (p: Vec3) => { let m: Actor | undefined, d = 4; sim.actors.forEach((a) => { const q = (a.pos.x - p.x) ** 2 + (a.pos.z - p.z) ** 2; if (q < d && !a.dead) { d = q; m = a; } }); return m; };

  // ───────────── Statuts et butin : par événement, puis revus trois fois par seconde (corps qui approchent, sauvegarde chargée)
  function statut(id: number, nom: string, on: boolean) {
    let m = statuts.get(id); const t = m?.get(nom); if (!on) { if (t) { t.finit(x); m!.delete(nom); if (!m!.size) statuts.delete(id); } return; } if (t) return;
    const a = act(id), d = defStatut(nom), f = ficheStatut(d?.vfx, d?.school); if (!a || !f || a.dead || loin(a.pos, PRES)) return; if (m && m.size >= 5) return; const n = habille(x, f, d.school ?? ecoleDe(a), a, o.corps?.(id)?.root ?? null); if (!m) statuts.set(id, (m = new Map())); m.set(nom, n);
  }
  function revue() {
    statuts.forEach((m, id) => { const a = act(id); m.forEach((_t, nom) => { if (!a || a.dead || loin(a.pos, PRES + 6) || !a.statuses.some((s) => s.def.id === nom)) statut(id, nom, false); }); });
    sim.actors.forEach((a) => { if (!a.dead && a.statuses.length && !loin(a.pos, PRES)) for (const s of a.statuses) if (s.def.vfx) statut(a.id, s.def.id, true); const i = invoques.get(a.id); if (i) { i.x = a.pos.x; i.y = a.pos.y; i.z = a.pos.z; } });
    butins.forEach((t, id) => { if (loin(t, 70) || !sim.drops.some((d) => d.id === id)) { t.finit(x); butins.delete(id); } }); for (const d of sim.drops) if (!butins.has(d.id) && !loin(d.pos, 62) && butins.size < 26) butins.set(d.id, butin(x, d.pos, d.quest ? 'legendaire' : d.item?.rarity ?? (d.gold ? null : 'commun')));
  }
  /** pièces ou lueurs qui filent vers le joueur */
  const aspire = (p: Vec3, g: Grain, n: number) => { const q = sim.player.pos, dx = q.x - p.x, dy = q.y + 1.1 - p.y, dz = q.z - p.z; for (let i = 0; i < n; i++) { const d = hasard(0.28, 0.5); x.retard = i * 0.025; x.vx = dx / d; x.vy = dy / d; x.vz = dz / d; x.jet({ ...g, vie: [d, d], v: [0, 0.3], h: [0, 0], g: 0 }, 1, p.x, p.y + 0.4, p.z, 0.25, 1); } };

  sys.init = async (c) => {
    ctx = c; const t = (u: string, repeat = false) => c.assets.texture(new URL(u, location.href).href, { srgb: false, repeat }), [grains, sceaux, bruits] = await Promise.all([t(grainsUrl), t(sceauxUrl), t(bruitsUrl, true)]); grains.anisotropy = 1; sceaux.anisotropy = 4; sys.x = x = new Effets(c, { grains, sceaux, bruits }, o.profondeur);
  };
  const oublie = () => { const eteint = (t: Tenu) => { t.lampe?.remove(); }; zones.forEach((z) => { if (z.nappe) eteint(z.nappe); }); projs.forEach((p) => eteint(p.t)); statuts.forEach((m) => m.forEach(eteint)); butins.forEach(eteint); incants.forEach((i) => i.eteint()); for (const m of [zones, projs, statuts, incants, butins, rayons, invoques, dots]) m.clear(); sillages.length = chutes.length = 0; mille.fin = 0; };
  sys.enter = (_s, _d, s) => { sim = s; oublie(); x.lieu(s.space as Terrain); x.relief.maj(s.player.pos.x, s.player.pos.z); };
  sys.setQuality = (q) => x?.qualite(q.particles);
  sys.onEvent = (e, s) => {
    if (!x) return; sim = s;
    switch (e.t) {
      case 'espace': oublie(); x.lieu(s.space as Terrain); break;
      case 'capacite': capacite(e); break; case 'degats': touche(e); break; case 'telegraphe': annonce(e); break; case 'zone': zone(e); break; case 'eclair': eclairDe(e); break; case 'statut': statut(e.id, e.status, e.on); break;
      case 'zone_fin': { const z = zones.get(e.zid); if (!z) break; if (z.annonce) { z.annonce.suit(null); if (z.annonce.d[6] > x.T.value) z.annonce.finit(x.T.value + 0.14); } z.nappe?.finit(x, 0.6); zones.delete(e.zid); break; }
      case 'projectile': if (!loin(e.pos)) { let n = 0; projs.forEach((p) => { if (p.t.lampe) n++; }); projs.set(e.pid, new Projectile(x, e.vfx, e.school, e.pos, e.vel, e.radius, n < 5)); x.jet(FLASH[projs.get(e.pid)!.e], 1, e.pos.x, e.pos.y, e.pos.z, 0, 0.45); } break;
      case 'projectile_fin': { const p = projs.get(e.pid); if (p) { p.t.x = e.pos.x; p.t.y = e.pos.y; p.t.z = e.pos.z; p.finit(x, e.hit); projs.delete(e.pid); } break; }
      case 'incante': { const a = act(e.id); if (!a || loin(a.pos, 60)) break; incants.get(e.id)?.finit(x, false); incants.set(e.id, new Incantation(x, a.cast?.ability.school ?? ecoleDe(a), e.dur, a)); main(a, incants.get(e.id)!.main); break; }
      case 'incante_fin': incants.get(e.id)?.finit(x, e.ok); incants.delete(e.id); rayons.delete(e.id); break;
      case 'soin': { const a = act(e.dst); if (a && !loin(a.pos, 60) && e.amount > a.maxHp * 0.025 && (dots.get(-e.dst) ?? -1) < x.T.value - 0.4) { dots.set(-e.dst, x.T.value); const ec = ecoleDe(act(e.src)); soigne(a, ec === 'sacre' ? 'sacre' : 'nature', e.crit ? 1.2 : 0.8, ec === 'sacre' || ec === 'nature'); } break; }
      case 'evite': { const a = act(e.dst); if (a && e.how === 'immunise' && !loin(a.pos, 60)) x.forme({ st: F.dome, x: a.pos.x, y: a.pos.y + a.height * 0.5, z: a.pos.z, r0: a.radius + 0.6, r1: a.height * 0.66, h0: 0, s0: 0.95, s1: 1.08, vie: 0.22, a: M.blanc, b: M.laitonC, lum: 1.6 }); break; }
      case 'esquive_parfaite': { const a = act(e.id); if (!a) break; const p = a.pos, h = a.height * 0.5; fantome(a, 'temps', 0.7, 2.2); anneauPris(1, p, h, TONS.temps.c, TONS.temps.v, 2.2); anneauPris(2, p, h, M.blanc, TONS.temps.c, 1.4); onde(x, p.x, p.y, p.z, 3, 'temps', 0.5, 0.8); x.jet(ECOLES.temps.eclat, 18, p.x, p.y + h, p.z, 0.4, 1); x.jet(LUEUR.temps, 1, p.x, p.y + h, p.z, 0, 2.6); break; }
      case 'parade': { const a = act(e.id), b = act(e.from); if (!a) break; const q = b?.pos ?? { x: a.pos.x + Math.sin(a.yaw), y: a.pos.y, z: a.pos.z + Math.cos(a.yaw) }, d = Math.hypot(q.x - a.pos.x, q.z - a.pos.z) || 1, ux = (q.x - a.pos.x) / d, uz = (q.z - a.pos.z) / d, X = a.pos.x + ux * (a.radius + 0.45), Z = a.pos.z + uz * (a.radius + 0.45), y = a.pos.y + a.height * 0.65;
        x.jet(FLASH.physique, 1, X, y, Z, 0, 1.9); x.jet(G.rayons, 1, X, y, Z, 0, 1.7); x.jet(ANNEAU.sacre, 1, X, y, Z, 0, 1.1); x.jet(ECOLES.physique.eclat, 34, X, y, Z, 0.05, 1.5, ux * 0.4, 0.5, uz * 0.4); x.jet(G.brillant, 5, X, y, Z, 0.4, 1.4); x.forme({ st: F.halo, x: X, y, z: Z, yaw: Math.atan2(ux, uz), pitch: Math.PI / 2, r0: 1, r1: 1.16, s0: 0.2, s1: 1, vie: 0.3, a: M.blanc, b: M.laitonC, lum: 2.4, p: 16, sortie: 0.2 }); onde(x, a.pos.x, a.pos.y, a.pos.z, 2.6, 'sacre', 0.35, 0.7); x.lumiere('sacre', X, y, Z, 1.2, 9, 0.25); break; }
      case 'rompu': { const a = act(e.id); if (!a || loin(a.pos)) break; const p = a.pos, h = a.height, k = Math.min(3, 0.7 + h * 0.3), y = p.y + h * 0.55; x.forme({ st: F.bouclier, x: p.x, y, z: p.z, r0: a.radius + 0.7, r1: h * 0.72, h0: 0, vie: 0.12, a: M.blanc, b: M.laitonC, lum: 2.4, p: 1, sortie: 0.06 }); x.retard = 0.05; x.jet(G.verre, 40, p.x, y, p.z, a.radius + 0.4, k * 1.1); x.jet(FLASH.physique, 1, p.x, y, p.z, 0, k * 2); x.jet(G.rayons, 1, p.x, y, p.z, 0, k * 1.8); x.jet(ANNEAU.sacre, 1, p.x, y, p.z, 0, k * 1.5); onde(x, p.x, p.y, p.z, 2.5 + a.radius * 2, 'sacre', 0.5); x.lumiere('sacre', p.x, y, p.z, 1.4, 12, 0.35); break; }
      case 'mort': meurt(e.id, e.pos); statuts.get(e.id)?.forEach((_t, n) => statut(e.id, n, false)); incants.get(e.id)?.finit(x, false); incants.delete(e.id); rayons.delete(e.id); break;
      case 'invocation': { const a = act(e.id); if (!a || loin(a.pos, 60)) break; const ec = ecoleDe(a); invoques.set(a.id, { x: a.pos.x, y: a.pos.y, z: a.pos.z, h: a.height, e: ec }); joue(x, 'invocation', cadre({ k: 'cercle', r: a.radius + 1 }, a.pos.x, a.pos.y, a.pos.z, a.yaw, ec, a.id), auteur(a, a.pos), false); break; }
      case 'disparait': { const i = invoques.get(e.id); if (i) { if (!loin(i, 60)) bouffee(i, i.h, i.e, 1); invoques.delete(e.id); } statuts.get(e.id)?.forEach((_t, n) => statut(e.id, n, false)); break; }
      case 'roulade': { const a = act(e.id); if (!a) break; poussiere(a, 14, 1.7, 0.4); sillages.push({ id: a.id, fin: x.T.value + 0.4, prochain: 0, e: 'physique', r: [], fant: 0 }); break; }
      case 'dash': { const a = act(e.id); if (!a) break; const ec = ecoleDe(a); file(a, ec, 0.26); poussiere(a, 6, 1.2, 0.3); x.jet(ANNEAU[ec], 1, a.pos.x, a.pos.y + a.height * 0.5, a.pos.z, 0, 0.7); if (ec !== 'physique') x.jet(ECOLES[ec].eclat, 8, a.pos.x, a.pos.y + 0.8, a.pos.z, 0.3, 0.8); break; }
      case 'saut': { const a = act(e.id); if (a && !loin(a.pos, 50)) poussiere(a, 5, 0.9 + a.radius * 0.5); break; }
      case 'atterrit': { const a = act(e.id); if (!a || loin(a.pos, 50)) break; const f = Math.min(2.2, 0.5 + e.force * 0.07); poussiere(a, 5 + f * 6, 0.8 + f * 0.5, 0.3 + f * 0.2); if (e.force > 9) onde(x, a.pos.x, a.pos.y, a.pos.z, 1 + f, 'physique', 0.35, 0.7); break; }
      case 'pas': { const a = act(e.id); if (!a || loin(a.pos, 26)) break; const m = sol(a), v = Math.hypot(a.vel.x, a.vel.z); if (m !== 'terre' || v > 6.5 || a.radius > 0.8) poussiere(a, m === 'terre' ? 1.5 : 2, 0.6 + a.radius * 0.7, 0.12); break; }
      case 'niveau': { const p = s.player.pos; sceau(x, p.x, p.y, p.z, 3, 'sacre', 2.4, { entree: 0.5 }); colonne(x, p.x, p.y, p.z, 1.15, 11, 'sacre', 2.1, { lum: 1.4, al: 0.6 }); colonne(x, p.x, p.y, p.z, 0.4, 13, 'sacre', 1.3, { lum: 1.9, al: 0.6 }); onde(x, p.x, p.y, p.z, 7, 'sacre', 0.8); for (let i = 0; i < 4; i++) x.forme({ st: F.halo, x: p.x, y: p.y + 0.2 + i * 0.75, z: p.z, r0: 1.25 - i * 0.12, r1: 1.4 - i * 0.12, s0: 0.3, s1: 1, spin: i % 2 ? -2 : 2, vie: 1.1, retard: i * 0.14, a: TONS.sacre.c, b: TONS.sacre.v, lum: 2, p: 18, sortie: 0.5 }); x.etale = 1; x.jet(ECOLES.sacre.motif, 26, p.x, p.y + 0.8, p.z, 1, 1.3); x.etale = 1.1; x.jet(G.soinOr, 40, p.x, p.y + 0.3, p.z, 1.6, 1.3); eclat(x, p.x, p.y + 1, p.z, 'sacre', 2.6); x.lumiere('sacre', p.x, p.y + 2, p.z, 1.8, 16, 2); break; }
      case 'or': { const p = e.pos ?? s.player.pos; if (e.amount > 0) { x.jet(G.piece, Math.min(12, 3 + e.amount * 0.08), p.x, p.y + 0.3, p.z, 0.2, 1); if (e.pos) aspire(e.pos, G.brillant, 4); } break; }
      case 'butin': { const d = e.drop; if (!loin(d.pos, 62) && !butins.has(d.id)) butins.set(d.id, butin(x, d.pos, d.quest ? 'legendaire' : d.item?.rarity ?? (d.gold ? null : 'commun'))); break; }
      case 'ramasse': { const d = e.drop, t = butins.get(d.id); if (t) { t.finit(x, 0.2); butins.delete(d.id); } x.jet(FLASH.sacre, 1, d.pos.x, d.pos.y + 0.5, d.pos.z, 0, 0.6); aspire(d.pos, G.brillant, 7); break; }
      case 'coffre': { const p = e.pos; colonne(x, p.x, p.y, p.z, 0.7, 4, 'sacre', 1.2); x.etale = 0.5; x.jet(G.piece, 16, p.x, p.y + 0.6, p.z, 0.3, 1.2); x.etale = 0.6; x.jet(G.soinOr, 18, p.x, p.y + 0.5, p.z, 0.5, 1.2); eclat(x, p.x, p.y + 0.8, p.z, 'sacre', 1.4); x.lumiere('sacre', p.x, p.y + 1, p.z, 1, 9, 1); break; }
      case 'casse': { const p = e.pos, bois = /caisse|tonneau|baril|table|chaise|bois|coffre|crate|barrel|chair|cart/i.test(e.asset); x.jet(bois ? G.copeau : G.pierre, 16, p.x, p.y + 0.5, p.z, 0.35, 1.1); x.jet(G.poussiere, 7, p.x, p.y + 0.4, p.z, 0.4, 1); if (!bois) x.debris('roche', 5, p.x, p.y + 0.3, p.z, 0.3, [0.08, 0.2], 3, M.pierre); break; }
      case 'foudre': if (!loin(e.pos)) { foudre(x, e.pos.x, x.y(e.pos.x, e.pos.z, e.pos.y), e.pos.z, 1.4); x.jet(G.pierre, 9, e.pos.x, e.pos.y + 0.2, e.pos.z, 0.3, 1.1); } break;
      case 'phase': { const a = act(e.id); if (!a) break; const ec = ecoleDe(a), p = a.pos; for (let i = 0; i < 3; i++) x.forme({ st: F.dome, x: p.x, y: p.y + a.height * 0.4, z: p.z, r0: 9, r1: 6, h0: 0, s0: 0.1, s1: 1, vie: 0.7, retard: i * 0.16, a: TONS[ec].c, b: TONS[ec].v, lum: 1.6 }); onde(x, p.x, p.y, p.z, 11, ec, 0.8, 1.2); x.etale = 0.4; x.jet(ECOLES[ec].corps, 26, p.x, p.y + a.height * 0.5, p.z, a.radius * 1.4, 1.8); x.etale = 0.6; x.jet(ECOLES[ec].motif, 24, p.x, p.y + a.height * 0.5, p.z, a.radius * 1.6, 1.8); eclat(x, p.x, p.y + a.height * 0.5, p.z, ec, 3); x.lumiere(ec, p.x, p.y + a.height, p.z, 1.6, 20, 0.9); ctx.shake(0.5, 0.6); break; }
      case 'reapparait': { const p = s.player.pos; sceau(x, p.x, p.y, p.z, 2, 'sacre', 1.6); colonne(x, p.x, p.y, p.z, 0.8, 8, 'sacre', 1.4); x.etale = 0.6; x.jet(ECOLES.sacre.motif, 14, p.x, p.y + 1, p.z, 0.7, 1); break; }
      case 'monture': { const a = act(e.id); if (a) { const d = e.mount === 'dragon'; poussiere(a, d ? 22 : 12, d ? 2.2 : 1.4, d ? 1.6 : 0.8); if (e.mount) { sceau(x, a.pos.x, a.pos.y, a.pos.z, d ? 3.4 : 2, d ? 'feu' : 'nature', 0.9); eclat(x, a.pos.x, a.pos.y + 1, a.pos.z, d ? 'feu' : 'nature', d ? 2.2 : 1.4); } } break; }
      case 'ralenti': lent = e.dur; echelle = e.scale; break;
    }
  };

  // ───────────── Chaque image. Les fonctions des forEach sont créées une fois : aucune allocation.
  let dt = 0;
  const majZone = (z: Zone) => { const a = z.suit ? act(z.suit) : undefined; if (z.sol && a) cale(z.sol, a); if (z.nappe) { if (a) { const q = P(a); z.nappe.x = q.x; z.nappe.y = q.y; z.nappe.z = q.z; if (z.tourne) z.nappe.yaw = a.yaw; } z.nappe.tick(x, dt); } };
  const majStatut = (t: Tenu) => { t.tick(x, dt); }, majCorps = (m: Map<string, Tenu>, id: number) => { const a = act(id); if (a) { corpsVu = a; m.forEach(caleStatut); } m.forEach(majStatut); }, caleStatut = (t: Tenu) => { cale(t, corpsVu); }; let corpsVu: Actor;
  const majIncant = (i: Incantation, id: number) => { const a = act(id); if (!a) { i.finit(x, false); incants.delete(id); return; } main(a, i.main); const q = P(a); i.maj(x, dt, q.x, q.y, q.z); }, majButin = (t: Tenu) => t.tick(x, dt);
  const majRayon = (r: Rayon, id: number) => {
    const a = act(id); if (!a || r.fin <= x.T.value) { rayons.delete(id); return; } main(a, v1); if (r.cible) v2.set(r.cible.x, r.cible.y, r.cible.z); else v2.set(v1.x + Math.sin(a.yaw) * r.long, Math.max(v1.y - 0.1, x.relief.y(v1.x + Math.sin(a.yaw) * r.long, v1.z + Math.cos(a.yaw) * r.long) + 0.3), v1.z + Math.cos(a.yaw) * r.long);
    for (const q of r.r) q.tend(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 14, r.cible ? 0.35 : 0); r.acc += dt * 34 * x.lum.part; const E = ECOLES[r.e], d = v1.distanceTo(v2);
    for (; r.acc >= 1; r.acc--) { if (r.cible) { const w = hasard(0.25, 0.45); x.vx = (v1.x - v2.x) / w; x.vy = (v1.y - v2.y) / w; x.vz = (v1.z - v2.z) / w; x.jet(E.trace, 1, v2.x, v2.y, v2.z, 0.25, 1.3); } else { const k = Math.random(); x.jet(Math.random() < 0.35 ? E.motif : E.trace, 1, v1.x + (v2.x - v1.x) * k, v1.y + (v2.y - v1.y) * k, v1.z + (v2.z - v1.z) * k, 0.18, 1); } if (Math.random() < 0.18) x.jet(LUEUR[r.e], 1, v1.x, v1.y, v1.z, 0, 0.8 + d * 0.004); if (Math.random() < 0.2) x.jet(FLASH[r.e], 1, v2.x, v2.y, v2.z, 0, 0.8); }
  };
  sys.update = (reel, s, al) => {
    if (!x) return; sim = s; alpha = al; impacts = lampes = 0; dt = s.paused ? 0 : Math.min(0.1, reel); if (lent > 0 && dt) { lent -= dt; dt *= echelle; } const p = s.player.pos; x.relief.maj(p.x, p.z); if ((veille -= dt) <= 0) { veille = 0.33; revue(); }
    zones.forEach(majZone); statuts.forEach(majCorps); incants.forEach(majIncant); rayons.forEach(majRayon); butins.forEach(majButin); const recul = (1 - al) / 60;
    for (const q of s.projs) { const v = projs.get(q.id); if (v && !q.gone) v.maj(x, dt, q.pos.x - q.vel.x * recul, q.pos.y - q.vel.y * recul, q.pos.z - q.vel.z * recul, q.vel.x, q.vel.y, q.vel.z); }
    const T = x.T.value;
    for (let i = 0; i < sillages.length; i++) {
      const f = sillages[i], a = act(f.id); if (!a || f.fin <= T) { sillages[i--] = sillages[sillages.length - 1]; sillages.length--; continue; } const q = P(a), h = a.height; for (const r of f.r) r.ajoute(q.x, q.y + h * r.ax, q.z, T, r.long);
      if (T >= f.prochain) { f.prochain = T + (f.r.length ? 0.075 : 0.06); if (f.fant-- > 0) fantome(a, f.e); poussiere(a, f.r.length ? 1.5 : 2.5, 0.9, 0.2); if (f.r.length && f.e !== 'physique') x.jet(ECOLES[f.e].trace, 6, q.x, q.y + h * 0.5, q.z, 0.35, 1.1); }
    }
    for (let i = 0; i < chutes.length; i++) { const c = chutes[i], q = c.p; if (q.fin <= T) { if (c.ruban) { c.ruban.fin = T + 0.4; c.ruban.sortie = 0.4; } chutes[i--] = chutes[chutes.length - 1]; chutes.length--; continue; } if (T < q.t0) continue; const E = ECOLES[c.e]; if (!c.ruban) { c.ruban = x.rubans.prend(c.e === 'feu' ? R.flamme : R.trainee, 0.1, c.r * 1.05, E.t.c, E.t.v, 1.9, 0.5, 3); c.ruban.long = 0.5; x.lumiere(c.e, q.x, q.y - 6, q.z, 1.2, 18, 0.9); } c.ruban.ajoute(q.x, q.y, q.z, T, c.ruban.long); x.jet(E.trace, dt * 80, q.x, q.y, q.z, c.r * 0.6, 1.4 + c.r * 0.5); if (c.e === 'feu') x.jet(E.brume, dt * 20, q.x, q.y + 0.5, q.z, c.r * 0.5, 1 + c.r * 0.4); }
    if (T < mille.fin) { const a = act(mille.id); if (a) { const d = Math.hypot(a.pos.x - dernier.x, a.pos.z - dernier.z); if (d > 0.8 && d < 20) { lien(dernier, a.pos, a.height, 'ombre'); fantome(a, 'ombre', 0.6); const c = cadre({ k: 'cone', r: 2.8, angle: 150 }, a.pos.x, a.pos.y, a.pos.z, a.yaw, 'physique', a.id); croissant(x, c, { roll: hasard(-1.2, 1.2), sens: Math.random() < 0.5 ? 1 : -1, ep: 0.36, vie: 0.24 }); croissant(x, { ...c, e: 'ombre', E: ECOLES.ombre }, { roll: hasard(-1.2, 1.2), ep: 0.5, vie: 0.3, r: 3.3 }); } dernier.x = a.pos.x; dernier.y = a.pos.y; dernier.z = a.pos.z; } } else { dernier.x = p.x; dernier.y = p.y; dernier.z = p.z; }
    x.maj(dt);
  };
  const dernier = { x: 0, y: 0, z: 0 };
  return sys;
}
