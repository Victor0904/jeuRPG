// Point d'entrée : ouvre l'écran titre et installe window.__jeu, l'API d'essai qui pose le jeu dans n'importe quelle situation.
//   await __jeu.nouvelle('magicien', { niveau: 12, zone: 'ambrelune' });  __jeu.robot(true);  __jeu.etat();  __jeu.perf()
//   /?essai=guerrier&niveau=10&zone=hautebrise&robot=1  saute le titre et lance directement une partie d'essai (jamais enregistrée)
import './ui/theme.css';
import { BOSSES } from './data/bosses';
import { apprend, regleBarre, sEquipe } from './bot/gestion';
import type { OptionsRobot } from './bot/robot';
import { Jeu } from './game';
import { addConsumable } from './sim/inventory';
import { makeItem } from './sim/loot';
import { newState } from './sim/progress';
import { loadSlot, type SaveSlot } from './sim/save';
import { imposer, type Temps } from './sim/weather';
import type { ClassId, DungeonId, PlayerState, RaceId, Rarity, Sex, Slot } from './sim/types';
import { loadWorld } from './world/world';

const $ = (id: string) => document.getElementById(id)!, jeu = new Jeu($('scene'), $('interface'), $('voile'), $('panne'));
const W = window as unknown as Record<string, unknown>;

export interface OptionsEssai { niveau?: number; /** identifiant de contrée, de lieu, d'habitant, ou point */ zone?: string | { x: number; z: number }; race?: RaceId; sexe?: Sex; rarete?: Rarity; graine?: number; heure?: number; meteo?: Temps; /** emplacement 1 à 3 : partie enregistrée */ place?: SaveSlot }
const SLOTS: Slot[] = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds', 'cape', 'cou', 'anneau1', 'anneau2', 'arme', 'gauche'];
const sim = () => { if (!jeu.sim) throw new Error('Aucune partie en cours : appeler __jeu.nouvelle() d’abord.'); return jeu.sim; };

/** Point du monde désigné par un nom : lieu, habitant, donjon ou contrée (son village, sinon son premier lieu). */
async function ou(nom: string | { x: number; z: number }) {
  if (typeof nom !== 'string') return nom;
  const w = await loadWorld(), P = w.pois, bourg = (id: string) => { const q = P.find((x) => (x.kind === 'village' || x.kind === 'capitale') && (x.id === id || w.zoneAt(x.x, x.z) === id)); return q && w.settlements.flatMap((s) => s.npcs).filter((n) => Math.hypot(n.x - q.x, n.z - q.z) < q.r).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; };
  const h = w.settlements.flatMap((s) => s.npcs).find((n) => n.id === nom) ?? bourg(nom);                // au milieu d'une place, il y a une fontaine : on arrive devant l'habitant le plus proche
  const devant = h && [2.6, 3.6, 4.6].map((d) => ({ x: h.x + Math.sin(h.yaw) * d, z: h.z + Math.cos(h.yaw) * d })), p = devant ? devant.find((q) => !w.collidersNear(q.x, q.z, 1).length) ?? devant[0] /* un marchand est derrière son étal */ : P.find((q) => q.id === nom || q.dungeon === nom) ?? P.find((q) => w.zoneAt(q.x, q.z) === nom);
  if (!p) throw new Error(`Lieu inconnu : ${nom}. Lieux : ${P.map((q) => q.id).join(', ')}`);
  return p;
}
function equipe(st: PlayerState, rarity: Rarity) {
  for (const slot of SLOTS) try { const it = makeItem(Math.random, { cls: st.cls, ilvl: st.level, rarity, slot, owned: st }); it.reqLevel = Math.min(it.reqLevel, st.level); st.equip[slot] = it; } catch { /* emplacement sans objet pour cette classe */ }
}

export const api = {
  jeu,
  /** Nouvelle partie d'essai, prête à jouer quand la promesse se résout. */
  async nouvelle(cls: ClassId = 'guerrier', o: OptionsEssai = {}) {
    const st = newState({ name: 'Essai', cls, race: o.race ?? 'humain', sex: o.sexe ?? 'f', look: { skin: 1, hair: 1, hairColor: '#7a3b1f', eyes: '#4f7a5a' } }, o.graine ?? 1);
    st.level = Math.max(1, Math.min(30, o.niveau ?? 1)); if (st.level > 1) { equipe(st, o.rarete ?? 'rare'); addConsumable(st, 'potion_vie', 10); st.gold = st.level * 150; }
    if (st.level >= 4) st.mounts.cheval = 'cheval_bai'; if (st.level >= 16) st.mounts.dragon = 'dragon_bronze';
    if (o.zone) Object.assign(st.pos, await ou(o.zone)); if (o.heure !== undefined) st.time = o.heure * 60;
    await jeu.lance(st, o.place ?? null); apprend(sim(), 0); regleBarre(sim()); sim().player.hp = sim().player.maxHp;
    if (o.meteo) imposer(sim(), o.meteo, 1, 1e6);
    return api.etat();
  },
  async continuer(place: SaveSlot = 1) { const l = loadSlot(place); if (!l.ok) throw new Error(l.why); await jeu.lance(l.state, place); return api.etat(); },
  async teleporter(but: string | { x: number; z: number }) { const s = sim(); if (s.dungeon) { s.player.combatUntil = 0; s.cmd({ t: 'sortir' }); await jeu.saute(); } const p = await ou(but); await jeu.pose({ x: p.x, y: 0, z: p.z }); return api.etat(); },
  niveau(n: number) { const s = sim(); s.state.level = s.player.level = Math.max(1, Math.min(30, n)); s.state.xp = 0; s.recompute(s.player); s.player.hp = s.player.maxHp; apprend(s, 0); regleBarre(s); return s.state.level; },
  /** 'or', un consommable (« potion_vie »), 'cheval_blanc', 'dragon_vert', ou un emplacement d'équipement avec sa rareté */
  donner(quoi: string, n = 1, rarete: Rarity = 'epique') {
    const s = sim(), st = s.state;
    if (quoi === 'or') st.gold += n; else if (quoi.startsWith('cheval')) st.mounts.cheval = quoi === 'cheval' ? 'cheval_bai' : quoi; else if (quoi.startsWith('dragon')) st.mounts.dragon = quoi === 'dragon' ? 'dragon_bronze' : quoi;
    else if (SLOTS.includes(quoi as Slot)) st.bag.push(makeItem(Math.random, { cls: st.cls, ilvl: st.level, rarity: rarete, slot: quoi as Slot, owned: st })); else return addConsumable(st, quoi, n);
  },
  /** un jeu complet de cette rareté, ou les meilleurs objets du sac sans argument */
  equiper(rarete?: Rarity) { const s = sim(); if (rarete) equipe(s.state, rarete); else sEquipe(s); s.recompute(s.player); s.player.hp = s.player.maxHp; },
  heure(h: number) { const s = sim(); s.state.time = Math.floor(s.state.time / 1440) * 1440 + h * 60; },
  meteo(k: Temps, force = 1) { imposer(sim(), k, force, 1e6); },
  async donjon(id: DungeonId, o: { heroique?: boolean; palier?: number } = {}) { const s = sim(); s.enter(id, { heroic: o.heroique, tier: o.palier }); await jeu.saute(); return api.etat(); },
  /** entre dans l'instance du boss et se place au bord de son arène */
  async boss(id: string, o: { heroique?: boolean } = {}) {
    const b = BOSSES[id]; if (!b) throw new Error(`Boss inconnu : ${id}. Boss : ${Object.keys(BOSSES).join(', ')}`);
    await api.donjon(b.instance as DungeonId, o); const s = sim(), D = s.dungeon!, c = s.groundAt(D.boss.x, D.boss.z), r = Math.min(D.boss.arena - 2, 16); let best = c, bd = Infinity;
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, p = s.groundAt(D.boss.x + Math.sin(a) * r, D.boss.z + Math.cos(a) * r), d = Math.hypot(p.x - D.entry.x, p.z - D.entry.z); if (d < bd && Math.abs(p.y - c.y) < 1.5 && s.space.sight({ ...p, y: p.y + 1.5 }, { ...c, y: c.y + 1.5 })) { bd = d; best = p; } }
    s.teleport(s.player, best); s.player.yaw = s.player.prevYaw = Math.atan2(c.x - best.x, c.z - best.z); jeu.camera?.derriere(s); return api.etat();
  },
  invincible(on = true) { jeu.invincibles(on); },
  robot(on: boolean | OptionsRobot = true) { jeu.mene(on === true ? {} : on || null); },
  vitesse(k: number) { jeu.vitesse = Math.max(0.1, Math.min(20, k)); },
  etat() {
    const s = jeu.sim, p = s?.player, st = s?.state; if (!s || !p || !st) return { ecran: jeu.etat };
    return {
      ecran: jeu.etat, classe: st.cls, niveau: st.level, xp: st.xp, or: Math.round(st.gold), pv: Math.round(p.hp), pvMax: Math.round(p.maxHp), mort: p.dead, x: +p.pos.x.toFixed(1), y: +p.pos.y.toFixed(1), z: +p.pos.z.toFixed(1), lieu: s.dungeon?.id ?? s.world.zoneAt(p.pos.x, p.pos.z), monture: s.ctl.mount,
      heure: +s.hour.toFixed(2), meteo: s.weather.kind, combat: p.combatUntil > s.time, acteurs: s.actors.size, temps: Math.round(st.playtime), quetes: Object.entries(st.quests).filter(([, q]) => q.state !== 'rendue').map(([id, q]) => `${id}:${q.state}`), rendues: Object.values(st.quests).filter((q) => q.state === 'rendue').length,
      systemes: jeu.systemes.map((x) => x.name), pannes: jeu.pannes(), robot: jeu.robot && { dit: jeu.robot.dit, morts: jeu.robot.bilan.morts.length, blocages: jeu.robot.bilan.blocages },
    };
  },
  perf() { const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; return { ...jeu.mesures.bilan(), rendu: jeu.stage?.stats(), memoireMo: m && Math.round(m.usedJSHeapSize / 1e6) }; },
};
W.__jeu = api; W.__renderInfo = () => api.perf();

const q = new URLSearchParams(location.search), essai = q.get('essai');
if (essai) {
  const zone = q.get('zone') ?? undefined, n = (k: string) => (q.has(k) ? +q.get(k)! : undefined);
  await api.nouvelle(essai as ClassId, { niveau: n('niveau'), zone, heure: n('heure'), meteo: (q.get('meteo') as Temps) ?? undefined, race: (q.get('race') as RaceId) ?? undefined, place: (n('place') as SaveSlot) ?? undefined, sexe: (q.get('sexe') as Sex) ?? undefined });
  if (q.has('donjon')) await api.donjon(q.get('donjon') as DungeonId); if (q.has('boss')) await api.boss(q.get('boss')!); if (q.has('robot')) api.robot(true);
} else if (Number(sessionStorage.getItem('ambrelune.reprise'))) {                             // la carte graphique avait lâché : retour direct dans la partie
  const place = Number(sessionStorage.getItem('ambrelune.reprise')) as SaveSlot; sessionStorage.removeItem('ambrelune.reprise'); await api.continuer(place).catch(() => jeu.titre());
} else { const direct = sessionStorage.getItem('ambrelune.titre') === '1'; sessionStorage.removeItem('ambrelune.titre'); await jeu.titre(direct); }
W.__ready = true;
