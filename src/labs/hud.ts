// Atelier du HUD : /lab.html?m=hud&scene=combat (voir SCENES). &live=1 : le temps avance ; sinon scène figée à l'instant choisi. &cls=, &pad=1, &fond=.
import { PerspectiveCamera } from 'three';
import { QUESTS } from '../data/quests';
import { creeHud, type Hud } from '../ui/hud/index';
import { loadIcons } from '../ui/icons';
import { aide, barre, bouton, bulleObjet, emplacement, h, infobulle, onglets, or, ouvreCouche, panneau, utilise } from '../ui/widgets';
import type { ClassId, SimEvent } from '../sim/types';
import type { ViewCtx } from '../view/types';
import { banc, type Banc } from './hud-sim';
import { equiper, Robot } from './ia-robot';

interface Scene { fond: string; cls?: ClassId; niveau?: number; lieu?: { x: number; z: number; yaw: number }; cam?: { d: number; h: number; pitch: number }; joue(b: Banc, hud: Hud): void; /** appelée à chaque image avec le temps écoulé */ tic?(b: Banc, t: number, dt: number): void; duree?: number }
const VILLAGE = { x: -1655.8, z: 1560, yaw: -0.07 };
const suivre = (b: Banc, id: string, n: number[], state: 'active' | 'prete' = 'active') => { b.sim.state.quests[id] = { state, counts: n }; b.sim.state.tracked = id; };
let robot: Robot | null = null;
const incante = (b: Banc, a: { cast: unknown; defId: string }, name: string, part: number, dur: number, coupe: boolean) => { a.cast = { ability: { id: 'inc', name, tags: coupe ? ['interruptible'] : [], school: 'ombre' }, start: b.sim.time - part * dur, end: b.sim.time + (1 - part) * dur, channel: false, nextTick: 0, targetId: 0, aim: { x: 0, y: 0, z: 0 } }; };
const recharge = (b: Banc, id: string, reste: number, charges = 0) => { b.sim.player.cds.set(id, { ready: b.sim.time + reste, charges }); };

const SCENES: Record<string, Scene> = {
  exploration: { fond: '/captures/rendu/ambrelune-jour.png', cls: 'sylvarque', niveau: 7, lieu: { x: 180, z: 1830, yaw: 2.6 }, joue(b) {
    const s = b.sim, st = s.state; st.xp = 900; s.hour = 10.4; st.discovered.push(...s.world.pois.filter((p) => p.zone === 'ambrelune').slice(0, 6).map((p) => p.id));
    const q = Object.values(QUESTS).find((x) => x.chapter === 2 && x.objectives.length > 1)!; suivre(b, q.id, q.objectives.map(() => 0));
    s.player.stamina = 62; recharge(b, 'dash', 2.4, 1); b.envoie({ t: 'zone_entre', zone: 'ambrelune' });
  }, duree: 1.4 },
  village: { fond: '/captures/rendu/ambrelune-soir.png', cls: 'guerrier', niveau: 3, lieu: { x: -1650, z: 1602, yaw: 0.35 }, joue(b) {
    const s = b.sim; s.hour = 19.6; suivre(b, 'p1_feu', [6], 'prete');
    for (const [i, n] of s.world.settlements.flatMap((x) => x.npcs).filter((n) => ['odeline', 'bastien'].includes(n.id)).entries()) { const a = s.spawn('loup', b.devant(7 + i * 3, -2.4 + i * 5), {}); a.kind = 'pnj'; a.defId = n.id; a.name = n.name; a.faction = 'neutre'; a.height = 1.8; a.ai.npc = n; a.pos.y = a.prev.y = s.player.pos.y; }
    s.interaction = () => ({ kind: 'pnj', id: 'odeline', label: 'Parler à Odeline Courtepaille' });
    b.envoie({ t: 'ramasse', drop: { id: 1, pos: s.player.pos, at: 0, consumable: { id: 'potion_vie', n: 2 } } }); b.envoie({ t: 'or', amount: 34 });
  }, duree: 1 },
  combat: { fond: '/captures/rendu/cendrecarlate-jour.png', cls: 'voleur', niveau: 17, lieu: { x: 1900, z: -430, yaw: 1.2 }, joue(b, hud) {
    const s = b.sim, p = s.player; hud.reglages.barresMonstres = 'combat'; p.hp = p.maxHp * 0.71; p.res = 64; p.res2 = 4; p.stamina = 40; s.hour = 14; s.state.xp = 9000;
    const e = b.monstre('bandit_sables', 9, 0.4, { rank: 'rare', affixes: ['ardent', 'vengeur', 'bastion'], level: 19, name: 'Hassim Fend-Dune' }); e.hp = e.maxHp * 0.58; e.maxRupture = 100; e.rupture = 71; s.lockId = e.id; b.statut(e, 'poison', 5, 4); b.statut(e, 'saignement', 3, 2); b.statut(e, 'armure_fendue', 7);
    const l = [b.monstre('scorpion', 7, -4.6), b.monstre('scorpion', 11, 5), b.monstre('bandit_sables', 14, -6.5), b.monstre('scarabee', 16, 3.4), b.monstre('bandit_sables', 13, 9, { rank: 'elite', affixes: ['bastion'] })]; l.forEach((a, i) => { a.hp = a.maxHp * [0.32, 0.8, 0.95, 0.5, 0.88][i]; }); b.statut(l[0], 'brulure', 3, 3); incante(b, l[2], 'Lame de sable', 0.55, 2, true);
    b.statut(p, 'hate', 5); b.statut(p, 'foulee', 2); b.statut(p, 'saignement', 4, 2);
    const bar = s.state.bar; recharge(b, bar[1], 3.2); recharge(b, bar[2], 11.4); recharge(b, 'potion_vie', 9); 
    const q = Object.values(QUESTS).find((x) => x.zone === 'cendrecarlate' && x.objectives.some((o) => o.k === 'tuer'))!; suivre(b, q.id, q.objectives.map(() => 3));
    b.envoie({ t: 'telegraphe', zid: 5, src: l[1].id, shape: { k: 'cercle', r: 4 }, pos: b.devant(-3, 1), yaw: 0, delay: 1.6, kind: 'esquive', school: 'physique' });
    l[4].pos.x = l[4].prev.x = b.devant(-2, 8).x; l[4].pos.z = l[4].prev.z = b.devant(-2, 8).z; b.envoie({ t: 'telegraphe', zid: 6, src: l[4].id, shape: { k: 'cone', r: 9, angle: 70 }, pos: l[4].pos, yaw: p.yaw + Math.PI / 2, delay: 1.5, kind: 'parade', school: 'physique' });
  }, tic(b, t) {
    const s = b.sim, l = [...s.actors.values()].filter((a) => a.kind === 'monstre'), n = Math.floor(t * 60);
    if (n === 10) b.coup(l[0], 1840, { crit: true }); if (n === 26) { b.coup(l[1], 412); b.coup(l[1], 388); } if (n === 30) b.coup(l[4], 236, { school: 'feu' }); if (n === 34) b.coup(l[3], 655, { school: 'givre' }); if (n === 38) { b.coup(l[0], 521); b.coup(l[2], 178, { school: 'nature' }); }
    if (n === 20) b.envoie({ t: 'degats', src: l[1].id, dst: s.player.id, amount: 214, crit: false, school: 'physique', pos: s.player.pos }); if (n === 40) b.envoie({ t: 'soin', src: s.player.id, dst: s.player.id, amount: 96, crit: false }); if (n === 15) b.envoie({ t: 'evite', dst: s.player.id, how: 'roulade', perfect: true, pos: s.player.pos });
  }, duree: 0.82 },
  boss: { fond: '/captures/rendu/donjon-crypte.png', cls: 'demoniste', niveau: 5, joue(b) {
    const s = b.sim; s.enter('crypte'); s.events.length = 0; const d = s.dungeon!, p = s.player; b.envoie({ t: 'espace', space: 'crypte' });
    p.pos.x = p.prev.x = d.boss.x; p.pos.z = p.prev.z = d.boss.z + 9; p.pos.y = p.prev.y = s.space.heightAt(p.pos.x, p.pos.z); p.yaw = p.prevYaw = Math.PI;
    for (const a of [...s.actors.values()]) if (a.defId === d.boss.id || a.defId === 'ossevain') s.remove(a.id);
    const a = b.monstre('ossevain', 8, 0, { rank: 'boss', level: 5 }); a.kind = 'boss'; a.hp = a.maxHp * 0.52; a.maxRupture = 100; a.rupture = 83; s.lockId = a.id; b.statut(a, 'malediction', 6); b.statut(a, 'brulure', 3, 2);
    b.envoie({ t: 'boss_debut', id: a.id, name: a.name, title: '' }); b.envoie({ t: 'phase', id: a.id, phase: 2 }); incante(b, a, 'Levée des morts', 0.42, 2.8, true); const q = b.monstre('squelette', 6, -5, { level: 5 }); q.hp *= 0.6;
    p.hp = p.maxHp * 0.24; p.shield = p.maxHp * 0.12; p.res = 38; p.res2 = 3; incante(b, p, 'Trait d’ombre', 0.6, 1.6, false); b.statut(p, 'affaibli', 5);
    b.envoie({ t: 'annonce', text: '« J’ai juré de garder cette crypte. La mort n’a pas délié mon serment. »', tone: 'danger' });
  }, duree: 3.4 },
  rompu: { fond: '/captures/rendu/donjon-trone.png', cls: 'chronolame', niveau: 28, joue(b) { SCENES.boss.joue(b, null as never); const a = [...b.sim.actors.values()].find((x) => x.kind === 'boss')!; a.cast = null; a.rompuUntil = b.sim.time + 5; b.sim.player.hp = b.sim.player.maxHp; b.sim.player.cast = null; b.envoie({ t: 'rompu', id: a.id }); }, tic(b, t) { const a = [...b.sim.actors.values()].find((x) => x.kind === 'boss')!; if (Math.floor(t * 60) === 20) b.coup(a, 18452, { crit: true, school: 'temps' }); if (Math.floor(t * 60) === 33) b.coup(a, 4210, { school: 'foudre' }); }, duree: 0.9 },
  dialogue: { fond: '/captures/rendu/ambrelune-soir.png', cls: 'guerrier', niveau: 1, lieu: { x: -1649, z: 1609, yaw: 0.35 }, joue(b, hud) { hud.parle(b.sim, 'odeline'); }, duree: 0.5 },
  offre: { fond: '/captures/rendu/ambrelune-soir.png', cls: 'guerrier', niveau: 1, lieu: { x: -1649, z: 1609, yaw: 0.35 }, joue(b, hud) { hud.parle(b.sim, 'odeline'); hud.el.querySelector<HTMLElement>('.hud-d-ligne')!.click(); }, duree: 0.5 },
  niveau: { fond: '/captures/rendu/givrefer-aurore.png', cls: 'magicien', niveau: 22, lieu: { x: -1600, z: -1400, yaw: 2 }, joue(b) { const s = b.sim; s.hour = 23; s.weather.kind = 'aurore'; s.player.res = 70; b.envoie({ t: 'xp', amount: 4210 }); b.envoie({ t: 'niveau', level: 22 }); b.envoie({ t: 'sort_debloque', ability: s.cls.abilities.at(-1)!.id }); b.envoie({ t: 'quete', id: 'x', state: 'progres', text: 'Loups de givre abattus : 7/8' }); b.envoie({ t: 'annonce', text: 'Un Ultra rôde : Bolvar Mange-Tempête, au nord du Col Blanc.', tone: 'danger' }); s.player.hp = s.player.maxHp; }, duree: 1.4 },
  butin: { fond: '/captures/rendu/fangebrume-jour.png', cls: 'pretre', niveau: 14, lieu: { x: 1900, z: 1450, yaw: 0.4 }, joue(b) {
    const s = b.sim, l = [['commun', 'mains'], ['inhabituel', 'pieds'], ['rare', 'torse'], ['epique', 'arme'], ['legendaire', 'bijou'], ['rare', 'anneau1']] as const; s.weather.kind = 'brume';
    l.forEach(([r, slot], i) => { const it = b.objet(r, slot), pos = b.devant(5 + (i % 3) * 1.3, (i - 2.5) * 1.2); pos.y = s.player.pos.y; s.drops.push({ id: 50 + i, pos, item: it, at: 0 }); if (i > 0) b.envoie({ t: 'ramasse', drop: { id: i, pos, item: it, at: 0 } }); });
    const it = s.drops[4].item!; s.interaction = () => ({ kind: 'butin', id: '54', label: it.name });
  }, duree: 1 },
  recap: { fond: '/captures/rendu/donjon-crypte.png', cls: 'guerrier', niveau: 4, joue(b, hud) {
    const s = b.sim; b.envoie = (e) => hud.onEvent!(e, s); s.enter('crypte'); s.events.length = 0; b.envoie({ t: 'espace', space: 'crypte' }); const a = b.monstre('ossevain', 8, 0, { rank: 'boss', level: 5 }), me = s.player.id; s.time += 640; b.envoie({ t: 'boss_debut', id: a.id, name: a.name, title: '' }); s.time += 161;
    for (let i = 0; i < 40; i++) b.envoie({ t: 'degats', src: me, dst: a.id, amount: 140 + i * 9, crit: false, school: 'physique', pos: a.pos, ability: s.state.bar[i % 4] }); for (let i = 0; i < 6; i++) { b.envoie({ t: 'parade', id: me, from: a.id }); b.envoie({ t: 'mort', id: 999, killer: me, pos: a.pos }); } b.envoie({ t: 'esquive_parfaite', id: me }); b.envoie({ t: 'rompu', id: a.id }); b.envoie({ t: 'rompu', id: a.id });
    for (const [r, k] of [['epique', 'cape'], ['rare', 'arme'], ['inhabituel', 'mains'], ['rare', 'tete'], ['commun', 'pieds']] as const) b.envoie({ t: 'ramasse', drop: { id: 1, pos: a.pos, at: 0, item: b.objet(r, k) } }); b.envoie({ t: 'or', amount: 212 }); b.envoie({ t: 'xp', amount: 1840 }); s.player.combatUntil = 0; b.envoie({ t: 'boss_fin', id: a.id, win: true, first: true, underlevel: 1 });
  }, duree: 7 },
  mort: { fond: '/captures/rendu/cendrecarlate-soir.png', cls: 'forgerune', niveau: 18, joue(b) { const s = b.sim, a = b.monstre('ossevain', 5, 1, { rank: 'boss', level: 20 }); b.envoie({ t: 'degats', src: a.id, dst: s.player.id, amount: 3420, crit: false, school: 'ombre', pos: s.player.pos, ability: 'ossevain_levee' }); s.player.hp = 0; s.player.dead = true; b.envoie({ t: 'joueur_mort' }); }, duree: 3 },
  // vrais combats : la simulation avance pour de bon, un robot joue
  reel: { fond: '/captures/rendu/ambrelune-jour.png', cls: 'guerrier', niveau: 8, lieu: { x: 60, z: 1500, yaw: 0 }, joue(b) { equiper(b.sim, 1.6); robot = new Robot(b.sim); for (const [i, m] of ['loup_ombre', 'loup_ombre', 'cultiste', 'treant', 'pousse_mousse'].entries()) b.sim.spawn(m, b.devant(10, (i - 2) * 3), { level: 8, rank: i === 3 ? 'elite' : 'normal', affixes: i === 3 ? ['ardent'] : [] }); }, duree: 9 },
  reelboss: { fond: '/captures/rendu/donjon-crypte.png', cls: 'guerrier', niveau: 5, joue(b) { equiper(b.sim, 1.6); const s = b.sim; s.enter('crypte'); const d = s.dungeon!; s.teleport(s.player, { x: d.boss.x, y: s.space.heightAt(d.boss.x, d.boss.z + 12), z: d.boss.z + 12 }); robot = new Robot(s); }, duree: 14 },
  vol: { fond: '/captures/rendu/givrefer-jour.png', cls: 'magicien', niveau: 24, lieu: { x: -300, z: 200, yaw: 1 }, joue(b) { b.sim.player.loco = 'dragon_vol'; b.sim.state.discovered.push(...b.sim.world.pois.map((p) => p.id)); }, duree: 4 },
};

function vitrine(root: HTMLElement, b: Banc) {
  const st = b.sim.state, l = (['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'] as const).map((r, i) => { const x = b.objet(r, (['pieds', 'mains', 'cape', 'torse', 'arme', 'cou'] as const)[i]); x.upgrade = i; return x; });
  const cases = l.map((x, i) => { const c = emplacement(x, { n: i === 1 ? 3 : 1, fleche: i % 2 ? 'mieux' : null }); infobulle(c, () => bulleObjet(x, st)); return c; }), B = barre('#a5281f'), R = barre('#3f7fc4', { fine: true });
  B.met(0.62, '1 240 / 2 000', 0.2); R.met(0.4);
  const p1 = panneau({ titre: 'Personnage', icone: 'ui/personnage', ferme() {}, pied: [aide(['valider', 'Équiper'], ['action3', 'Jeter'], ['retour', 'Fermer']), bouton('Trier', () => {}, { genre: 'pierre', icone: 'ui/trier' }), bouton('Équiper', () => {}, { cmd: 'valider' })] },
    onglets([{ id: 'a', texte: 'Équipement', icone: 'ui/sac' }, { id: 'b', texte: 'Statistiques', icone: 'ui/stats' }, { id: 'c', texte: 'Apparence' }], () => {}), h('div', { style: 'display:flex;gap:.4rem;margin:1rem 0;flex-wrap:wrap' }, ...cases, emplacement(null, { vide: 'tete' }), emplacement(null, { vide: 'arme' }), emplacement(null)),
    B.el, h('div', { style: 'height:.6rem' }), R.el, h('p', { style: 'margin:1rem 0' }, 'Le texte courant fait 17 px. ', h('span', { style: 'color:var(--texte-doux)' }, 'Le texte secondaire reste lisible : 0123456789.'), ' ', or(12400)), h('div', { style: 'display:flex;gap:1rem;align-items:center' }, h('input', { type: 'range' }), h('input', { type: 'checkbox', checked: true }), h('select.champ', null, h('option', null, 'Qualité haute')), h('input.champ', { value: 'Maëlle', style: 'width:9rem' })));
  const p2 = panneau({ titre: 'La première lanterne', matiere: 'parchemin', pied: [bouton('Refuser', () => {}, { genre: 'pierre' }), bouton('Accepter', () => {}, { genre: 'cire' })] }, h('p', null, 'Tu tombes bien, et tu as l’air solide. La lanterne des Moissons s’est éteinte il y a trois nuits, et depuis les bêtes descendent jusqu’aux étables.'), h('div.filet'), h('p', { style: 'color:var(--texte-doux)' }, 'Récompenses : 240 d’expérience, 60 pièces d’or.'));
  const p3 = panneau({ titre: 'Forge', matiere: 'ardoise', fin: true, icone: 'pnj/forge' }, h('p', null, 'Petit cadre d’ardoise.'), bouton('Améliorer', () => {}, { non: 'Pas assez d’or' }));
  root.append(h('div.ui', { style: 'position:fixed;inset:0;display:grid;grid-template-columns:44rem 32rem;gap:2rem;align-content:center;justify-content:center;align-items:start' }, p1, h('div', { style: 'display:grid;gap:1.5rem' }, p2, p3)));
  ouvreCouche(p1, { premier: cases[4] });
}

export default async function (root: HTMLElement, q: URLSearchParams) {
  const nom = q.get('scene') ?? 'combat', live = q.has('live'), S = SCENES[nom], fond = q.get('fond') ?? S?.fond ?? '/captures/rendu/ambrelune-soir.png';
  root.append(h('img', { src: fond, style: 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover' }));
  if (q.has('pad')) utilise('manette');
  if (nom === 'widgets') { await loadIcons(); vitrine(root, await banc('guerrier', 12, () => {})); await document.fonts.ready; (window as never as { __ready: boolean }).__ready = true; return; }
  const cam = new PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 4000), file: SimEvent[] = [];
  const hud = creeHud(root), b = await banc((q.get('cls') as ClassId) ?? S.cls ?? 'guerrier', +(q.get('niveau') ?? S.niveau ?? 10), (e) => file.push(e), S.lieu ?? VILLAGE), sim = b.sim;
  if (q.has('echelle')) hud.reglages.echelle = +q.get('echelle')!;
  await hud.init!({ camera: cam, world: sim.world } as ViewCtx);
  await hud.enter!('monde', sim.world, sim); S.joue(b, hud); if (sim.dungeon) await hud.enter!(sim.dungeon.id, sim.dungeon, sim);
  const pose = () => { const p = sim.player, y = p.yaw, d = 5.2; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.position.set(p.pos.x - Math.sin(y) * d, p.pos.y + 2.9, p.pos.z - Math.cos(y) * d); cam.lookAt(p.pos.x + Math.sin(y) * 4, p.pos.y + 1.25, p.pos.z + Math.cos(y) * 4); };
  let t = 0; const cout: number[] = [];
  const image = (dt: number) => { if (robot && dt) { sim.step(dt, robot.intention()); for (const e of sim.events.splice(0)) { robot.voir(e); file.push(e); } } else sim.time += dt; t += dt; S.tic?.(b, t, dt); pose(); const a = performance.now(); for (const e of file.splice(0)) hud.onEvent!(e, sim); hud.update!(dt, sim, 1); cout.push(performance.now() - a); };
  for (let i = 0; i < (S.duree ?? 1) * 60; i++) { image(1 / 60); if (i % 12 === 0) await new Promise((r) => setTimeout(r, 25)); }
  let gele = false; const boucle = () => { if (live) { if (!robot) sim.player.yaw += 0.004; image(1 / 60); if (S.tic && t > 1.4) t = 0; } else if (!gele) image(0); requestAnimationFrame(boucle); }; boucle();
  Object.assign(window, { hud, sim, __cout: cout, __gele: () => { gele = true; } });
  await new Promise((r) => setTimeout(r, 900)); (window as never as { __ready: boolean }).__ready = true;
}
