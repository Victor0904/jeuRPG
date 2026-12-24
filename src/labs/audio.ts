// Atelier du son : /lab.html?m=audio
//   Au centre, chaque son, chaque ambiance et chaque musique du catalogue, avec sa forme d'onde et ses mesures ; un clic l'écoute.
//   À gauche, la table de mixage et l'acoustique. À droite, le vrai monde : choisir un lieu, une heure, un temps, un combat, et écouter ce que le jeu en fait.
//   window.__scene(nom, secondes) rend une scène du jeu hors temps réel et renvoie le mixage (tools/shot.mjs --steps) : c'est l'oreille des contrôles automatiques.
import '../ui/theme.css';
import { creeSon } from '../audio/index';
import { LIEUX, type Bus, type FicheSon, type Lieu, type Volumes } from '../audio/moteur';
import type { ViewCtx } from '../view/types';
import { imposer, type Temps } from '../sim/weather';
import type { Drop, DungeonId, Intent, Item, Rarity, SimEvent } from '../sim/types';
import { banc } from './hud-sim';
import { equiper, Robot } from './ia-robot';

const FAMILLES: [string, RegExp][] = [
  ['Pas et corps', /^(pas|saut_fin|armure)_|^(nage|chute_dure|saut)$/], ['Armes', /^(coup|touche|mat)_|^(tourbillon|arc_|fleche_|critique|impact_sol|sang$)/], ['Gestes', /^(roulade|dash|parade|esquive|blocage|bouclier|rupture|garde_|peu_de_vie|statut_|tele_)/],
  ['Écoles', /^(tir|impact|incante)_|^foudre_|^tonnerre/], ['Effets', /^vfx_/], ['Monstres', /^m_|^voix_|^pas_geant/], ['Boss', /^boss_.*_(cri|attaque|mort)$/], ['Montures', /^(cheval|sabot|selle|siffle|aile|dragon)/], ['Lointains', /^loin_/],
  ['Butin et exploits', /^(butin|ramasse|or$|or_|niveau|sort_|decouverte|zone_|quete|haut_fait|boss_|mort_|reapparait|elite|rare_|ultra_|annonce)/], ['Interface', /^ui_/], ['Donjon', /./],
];
const TEINTE: Record<Bus, string> = { effets: '#c9963f', interface: '#8fd0ea', voix: '#e8705a', ambiance: '#8cc152', musique: '#c78be2' };
const RIEN = (): Intent => ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() });
const STYLE = `
.at { position: fixed; inset: 0; display: grid; grid-template: auto 1fr / 19rem 1fr 21rem; gap: 1rem; padding: 1.1rem 1.25rem; background: radial-gradient(110% 80% at 50% 0, #33271c, #17110c 70%); }
.at header { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 1.5rem; } .at header h1 { font-size: 1.9rem; color: var(--laiton-vif); } .at header p { color: var(--texte-doux); flex: 1; }
.at aside, .at main { min-height: 0; background: rgb(12 9 6 / .55); border: 1px solid rgb(201 150 63 / .28); border-radius: .35rem; padding: 1rem; display: flex; flex-direction: column; gap: .8rem; }
.at aside { overflow: auto; scrollbar-width: thin; scrollbar-color: #8d6a30 #15100c; } .at h2 { font-size: 1.15rem; color: var(--laiton-vif); border-bottom: 1px solid rgb(201 150 63 / .3); padding-bottom: .3rem; }
.at label { display: grid; grid-template-columns: 5.6rem 1fr 2.6rem; align-items: center; gap: .5rem; } .at input[type=range] { width: 100%; accent-color: var(--laiton); } .at label b { font-weight: 500; text-align: right; color: var(--texte-doux); }
.at .bs { display: flex; flex-wrap: wrap; gap: .4rem; } .ui.at button.b { padding: .3rem .65rem; border: 1px solid rgb(201 150 63 / .35); border-radius: .25rem; background: rgb(58 46 34 / .6); } .ui.at button.b:hover { background: rgb(107 74 47 / .8); } .ui.at button.b[aria-pressed=true] { background: var(--laiton); color: #1b1510; border-color: var(--laiton-vif); }
.at .cherche { display: flex; gap: .8rem; align-items: center; } .at input[type=search] { font: inherit; flex: 0 0 15rem; padding: .4rem .7rem; color: var(--texte); background: #100c08; border: 1px solid rgb(201 150 63 / .4); border-radius: .25rem; }
.at .grille { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; scrollbar-color: #8d6a30 #15100c; display: grid; grid-template-columns: repeat(auto-fill, minmax(12.2rem, 1fr)); gap: .5rem; align-content: start; }
.ui.at button.s { display: grid; grid-template: auto 2.3rem auto / 1fr auto; gap: .1rem .4rem; text-align: left; padding: .45rem .6rem; background: rgb(38 30 22 / .85); border-left: .2rem solid var(--t); border-radius: .2rem; contain: content; } .ui.at button.s:hover { background: rgb(80 58 38 / .9); } .ui.at button.s.joue { background: rgb(120 84 40 / .95); }
.at .s strong { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .at .s canvas { grid-column: 1 / -1; width: 100%; height: 2.3rem; } .at .s small, .at .s i { font-size: 1rem; font-style: normal; color: var(--texte-doux); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at .etat { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: .15rem .8rem; } .at .etat dt { color: var(--texte-doux); } .at .etat dd { margin: 0; text-align: right; } .at canvas.vu { width: 100%; height: 7rem; background: #0d0a07; border-radius: .2rem; }
.at .legende { margin-top: -.5rem; color: var(--texte-doux); }
.at .lit { display: grid; grid-template-columns: 8rem 1fr; align-items: center; gap: .5rem; } .at .lit span { height: .45rem; background: var(--bien); border-radius: .2rem; }`;

export default async function (root: HTMLElement, p: URLSearchParams) {
  const son = creeSon(), m = son.moteur; m.muetHorsJeu = false; const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = '', x = '') => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; };
  root.append(el('style', '', STYLE)); const at = el('div', 'ui at'); root.append(at); const tete = el('header'), g = el('aside'), c = el('main'), d = el('aside'); at.append(tete, g, c, d); tete.append(el('h1', '', 'Atelier du son')); const info = el('p'); tete.append(info);

  // ── le vrai monde, un héros, un robot
  const cam = { matrixWorld: { elements: [1, 0, 0] }, position: { x: 0, y: 0, z: 0 } }; void son.init?.({ camera: cam } as unknown as ViewCtx);
  let robot: Robot | null = null, vif = false; const b = await banc('guerrier', 12, (e) => son.onEvent!(e, b.sim)), { sim } = b, J = sim.player;
  const pas = (dt: number) => { sim.step(dt, robot ? robot.intention() : RIEN()); for (const e of sim.events) { robot?.voir(e); son.onEvent!(e, sim); if (e.t === 'espace') son.enter!(e.space, sim.dungeon ?? sim.world, sim); } sim.events.length = 0; cam.position.x = J.pos.x; cam.position.y = J.pos.y + 3; cam.position.z = J.pos.z + 6; son.update!(dt, sim, 1); };
  const va = (x: number, z: number) => { if (sim.dungeon) sim.enter('monde'); sim.teleport(J, { x, y: sim.space.heightAt(x, z), z }); J.vel.x = J.vel.y = J.vel.z = 0; };
  Object.assign(sim.state.mounts, { cheval: 'essai', dragon: 'essai' });
  const heure = (h: number) => { sim.state.time = h * 60; sim.hour = h; };
  const poi = (id: string) => { const q = sim.world.pois.find((x) => x.id === id || x.kind === id)!; va(q.x + 4, q.z + 4); };
  const milieu = (z: string) => { const q = sim.world.pois.filter((x) => sim.world.zoneAt(x.x, x.z) === z && x.kind !== 'village' && x.kind !== 'capitale')[0]; va(q.x + 25, q.z + 25); };
  const loot = (rarity: Rarity): Drop => ({ id: 0, pos: { ...J.pos }, item: b.objet(rarity, 'arme') as Item } as unknown as Drop), E = (e: SimEvent) => son.onEvent!(e, sim);
  const bat = (ids: string[], o: { rank?: 'elite' | 'ultra' } = {}) => { robot = new Robot(sim, 0.8); equiper(sim, 6); ids.forEach((id, i) => b.monstre(id, 9, (i - 1) * 3, i ? {} : o)); };
  const donjon = (id: DungeonId) => { sim.enter(id); }, boss = (id: DungeonId) => { donjon(id); const B = sim.dungeon!.boss; sim.teleport(J, { x: B.x, y: sim.space.heightAt(B.x, B.z), z: B.z - 6 }); robot = new Robot(sim, 0.9); equiper(sim, 30); };
  const SCENES: Record<string, () => void> = {
    'Plaine de jour': () => { milieu('valdore'); heure(11); }, 'Forêt de nuit': () => { milieu('ambrelune'); heure(23); }, 'Hautebrise': () => { milieu('hautebrise'); heure(10); }, 'Marais': () => { milieu('fangebrume'); heure(17); }, 'Désert': () => { milieu('cendrecarlate'); heure(13); }, 'Neiges': () => { milieu('givrefer'); heure(12); }, 'Volcan': () => { milieu('obsidienne'); heure(15); }, 'Village': () => { poi('village'); heure(11); }, 'Capitale': () => { poi('capitale'); heure(12); },
    'Vol à dos de dragon': () => { milieu('valdore'); heure(10); sim.cmd({ t: 'monture', mount: 'dragon' }); robot = { voir() {}, intention: () => ({ ...RIEN(), mz: 1, sprint: true, up: sim.time % 9 < 5 }) } as unknown as Robot; },
    'Galop': () => { milieu('valdore'); heure(10); sim.cmd({ t: 'monture', mount: 'cheval' }); robot = { voir() {}, intention: () => ({ ...RIEN(), mz: 1, sprint: true }) } as unknown as Robot; }, 'Marche': () => { milieu('givrefer'); heure(12); robot = { voir() {}, intention: () => ({ ...RIEN(), mz: 1 }) } as unknown as Robot; },
    'Combat': () => { milieu('valdore'); bat(['loup', 'puglin', 'bandit']); }, 'Élite': () => { milieu('ambrelune'); bat(['loup', 'loup'], { rank: 'ultra' }); }, 'Crypte': () => donjon('crypte'), 'Forge': () => donjon('forge'), 'Boss : Grolk': () => boss('cuivre_creux'), 'Boss : Ignaroth': () => boss('trone'),
    'Légendaire': () => E({ t: 'butin', drop: loot('legendaire') }), 'Relique': () => E({ t: 'butin', drop: loot('relique') }), 'Niveau': () => E({ t: 'niveau', level: 13 } as SimEvent), 'Parade': () => E({ t: 'parade', id: J.id, from: J.id } as SimEvent), 'Esquive parfaite': () => E({ t: 'esquive_parfaite', id: J.id } as SimEvent), 'Rupture': () => E({ t: 'rompu', id: b.monstre('loup', 4, 0).id } as SimEvent), 'Titre': () => son.titre(),
  };
  const presse = (h: HTMLElement, x: HTMLElement | null) => h.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', String(x === y))), nb = (v: number) => v.toFixed(1).replace('-', '−').replace('.', ',');
  const scene = (nom: string) => { robot = null; J.dead = false; SCENES[nom](); };

  // ── à gauche : mixage
  g.append(el('h2', '', 'Mixage')); const vol = { ...m.volumes };
  for (const [k, t] of [['general', 'Général'], ['musique', 'Musique'], ['effets', 'Effets'], ['ambiance', 'Ambiance'], ['voix', 'Voix'], ['interface', 'Interface']] as [keyof Volumes, string][]) { const l = el('label', '', t), i = el('input'), v = el('b', '', Math.round(vol[k] * 100) + ' %'); i.type = 'range'; i.max = '100'; i.value = String(vol[k] * 100); i.oninput = () => { vol[k] = +i.value / 100; v.textContent = i.value + ' %'; m.regleVolumes(vol); }; l.append(i, v); g.append(l); }
  const vu = el('canvas', 'vu'); vu.width = 560; vu.height = 220; g.append(vu, el('p', 'legende', 'Spectre, et crête de sortie à droite'), el('h2', '', 'Acoustique')); const bl = el('div', 'bs'); g.append(bl); let force: Lieu | null = null;
  for (const l of Object.keys(LIEUX) as Lieu[]) { const x = el('button', 'b', { foret: 'forêt', neant: 'néant' }[l as string] ?? l); x.onclick = () => { force = force === l ? null : l; presse(bl, force ? x : null); if (force) m.place(force); }; bl.append(x); }
  const st = el('dl', 'etat'); g.append(el('h2', '', 'Moteur'), st);

  // ── à droite : situations
  d.append(el('h2', '', 'Dans le jeu')); const bs = el('div', 'bs'); d.append(bs); for (const n of Object.keys(SCENES)) { const x = el('button', 'b', n); x.onclick = () => { m.demarre(); vif = true; scene(n); presse(bs, x); }; bs.append(x); }
  const hl = el('label', '', 'Heure'), hi = el('input'), hv = el('b'); hi.type = 'range'; hi.max = '24'; hi.step = '0.5'; hi.oninput = () => { heure(+hi.value); }; hl.append(hi, hv); d.append(hl);
  const bm = el('div', 'bs'); d.append(bm); for (const k of ['clair', 'pluie', 'orage', 'brume', 'blizzard', 'sable', 'cendres', 'aurore'] as Temps[]) { const x = el('button', 'b', k); x.onclick = () => { imposer(sim, k, 1, 9999); presse(bm, x); }; bm.append(x); }
  const lits = el('div'); lits.style.cssText = 'display:grid;gap:.3rem'; const ici = el('dl', 'etat'); d.append(el('h2', '', 'Ce qui joue'), ici, lits);

  // ── au centre : le catalogue
  m.demarre(); await new Promise<void>((ok) => m.quandPret(ok)); const cat = m.cat!, bancs = new Map<string, AudioBuffer>(); await Promise.all([...new Set(Object.values(cat.sons).map((s) => s.b))].map(async (x) => bancs.set(x, (await m.banque(x))!)));
  const barre = el('div', 'cherche'), q = el('input'), fam = el('div', 'bs'), gr = el('div', 'grille'); q.type = 'search'; q.placeholder = 'Chercher un son'; barre.append(q, fam); c.append(barre, gr); let famille = p.get('famille') ?? 'Pas et corps', tenu: ReturnType<typeof m.tient> = null, piste: AudioBufferSourceNode | null = null, encours: HTMLElement | null = null;
  const familleDe = (n: string) => FAMILLES.find(([, r]) => r.test(n))![0], noms = [...FAMILLES.map((f) => f[0]), 'Ambiances', 'Musiques'];
  const stop = () => { m.arrete(tenu); tenu = null; piste?.stop(); piste = null; encours?.classList.remove('joue'); encours = null; };
  const onde = (cv: HTMLCanvasElement, B: AudioBuffer, a: number, dur: number, t: string) => { const W = (cv.width = 360), H = (cv.height = 72), k = cv.getContext('2d')!, x = B.getChannelData(0), i0 = Math.floor(a * B.sampleRate), n = Math.floor(dur * B.sampleRate); k.fillStyle = t; for (let i = 0; i < W; i += 3) { let h = 0; const e = i0 + Math.floor(((i + 3) / W) * n); for (let j = i0 + Math.floor((i / W) * n), s = Math.max(1, (e - j) >> 7); j < e; j += s) h = Math.max(h, Math.abs(x[j] ?? 0)); k.fillRect(i, H / 2 - h * H * 0.48, 2, Math.max(1, h * H * 0.96)); } };
  const carte = (nom: string, t: string, a: string, z: string, dessine: (cv: HTMLCanvasElement) => void, joue: (e: HTMLElement) => void) => { const e = el('button', 's'); e.style.setProperty('--t', t); e.title = nom; const cv = el('canvas'); e.append(el('strong', '', nom), el('i'), cv, el('small', '', a), el('small', '', z)); e.onclick = () => joue(e); gr.append(e); dessine(cv); };
  const bouclee = (e: HTMLElement, chemin: string, f: { d?: number; f?: number }, bus: Bus) => { const meme = encours === e; stop(); if (meme) return; encours = e; e.classList.add('joue'); void m.tampon(chemin).then((B) => { if (!B || encours !== e) return; piste = m.ctx!.createBufferSource(); piste.buffer = B; if (f.f) { piste.loop = true; piste.loopStart = f.d!; piste.loopEnd = f.f; } piste.connect(m.entrees[bus]); piste.start(0, f.d ?? 0); }); };
  const joueSon = (nom: string, f: FicheSon, e: HTMLElement) => { if (f.tourne) { const meme = encours === e; stop(); if (!meme) { tenu = m.tient(nom); encours = e; e.classList.add('joue'); } } else { m.joue(nom); e.classList.add('joue'); setTimeout(() => e.classList.remove('joue'), 200); } };
  const montre = () => {
    gr.replaceChildren(); stop(); fam.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(!q.value && x.textContent === famille))); const v = q.value.trim().toLowerCase(), ok = (n: string, f: string) => (v ? n.includes(v) : f === famille);
    for (const [n, f] of Object.entries(cat.sons)) if (ok(n, familleDe(n))) carte(n, TEINTE[f.bus], `${f.v.length > 1 ? f.v.length + ' × ' : ''}${f.v[0][1].toFixed(2).replace('.', ',')} s`, `${nb(f.vol).replace(',0', '')} dB`, (cv) => onde(cv, bancs.get(f.b)!, ...f.v[0], TEINTE[f.bus]), (e) => joueSon(n, f, e));
    for (const [n, f] of Object.entries(cat.boucles)) if (ok(n, 'Ambiances')) carte(n, TEINTE.ambiance, `boucle ${(f.f - f.d).toFixed(0)} s`, `${nb(f.vol).replace(',0', '')} dB`, (cv) => void m.tampon(`boucles/${n}.ogg`, 8000).then((B) => B && onde(cv, B, f.d, f.f - f.d, TEINTE.ambiance)), (e) => bouclee(e, `boucles/${n}.ogg`, f, 'ambiance'));
    for (const [n, f] of Object.entries(cat.musiques)) if (ok(n, 'Musiques')) carte(n, TEINTE.musique, f.titre, `${Math.floor(f.dur / 60)}:${String(Math.round(f.dur % 60)).padStart(2, '0')}`, (cv) => void m.tampon(`musique/${n}.ogg`, 8000).then((B) => B && onde(cv, B, 0, B.duration, TEINTE.musique)), (e) => bouclee(e, `musique/${n}.ogg`, f, 'musique'));
  };
  for (const n of noms) { const x = el('button', 'b', n); x.onclick = () => { famille = n; q.value = ''; montre(); }; fam.append(x); } q.oninput = montre; montre();
  info.textContent = `${Object.keys(cat.sons).length} sons, ${Object.values(cat.sons).reduce((a, s) => a + s.v.length, 0)} variantes, ${Object.keys(cat.boucles).length} ambiances, ${Object.keys(cat.musiques).length} musiques`;

  // ── boucle : mesures et partie en direct
  const k = vu.getContext('2d')!, F = new Float32Array(1024), T = new Float32Array(2048); let avant = performance.now(), tic = 0, crete = -90; const ligne = (h: HTMLElement, L: [string, string][]) => h.replaceChildren(...L.flatMap(([a, z]) => [el('dt', '', a), el('dd', '', z)]));
  const tour = (t: number) => {
    requestAnimationFrame(tour); const dt = Math.min(0.05, (t - avant) / 1000); avant = t; if (vif) { pas(dt); if (force) m.place(force); }
    m.analyse.getFloatFrequencyData(F); m.analyse.getFloatTimeDomainData(T); let h = 0; for (const x of T) h = Math.max(h, Math.abs(x)); crete = Math.max(crete - dt * 20, 20 * Math.log10(h + 1e-9)); k.clearRect(0, 0, 560, 220); k.fillStyle = '#c9963f'; for (let i = 0; i < 70; i++) { const y = Math.max(0, (F[Math.floor(2 * 1.09 ** i)] + 100) / 80); k.fillRect(i * 7.2, 220 - y * 210, 5, y * 210); } k.fillStyle = crete > -1 ? '#e8705a' : '#8cc152'; const y = Math.max(0, (crete + 60) / 60) * 210; k.fillRect(520, 220 - y, 28, y);
    if ((tic -= dt) > 0) return; tic = 0.25; const s = m.stats; ligne(st, [['Voix actives', `${m.actives()} / 40`], ['Joués', String(s.joues)], ['Refusés, voix volées', `${s.refuses}, ${s.voles}`], ['Noms inconnus', [...s.absents].join(', ') || 'aucun'], ['Crête', crete < -80 ? 'silence' : nb(crete) + ' dB']]);
    hv.textContent = sim.hour.toFixed(1).replace('.', ',') + ' h'; if (document.activeElement !== hi) hi.value = String(sim.hour); ligne(ici, [['Musique', son.musique.boucle?.nom ?? son.musique.piece?.nom ?? 'silence'], ['Tambours', Math.round(son.musique.intensite * 100) + ' %'], ['Temps', sim.weather.kind]]); lits.replaceChildren(...Object.entries(son.ambiance.etat()).filter((x) => x[1] > 0.01).map(([n, v]) => { const e = el('div', 'lit', n), z = el('span'); z.style.width = v * 100 + '%'; e.append(z); return e; }));
  };
  requestAnimationFrame(tour);

  // ── rendu hors temps réel : la simulation avance pendant que le mixage se calcule
  Object.assign(window, { __son: son, __lab: { scene, sim, joueTout: () => { let n = 0; for (const x of Object.keys(cat.sons)) if (m.joue(x)) n++; return n; } }, __scene: async (nom: string, dur: number, h?: number, meteo?: Temps) => {
    const sr = 48000, off = new OfflineAudioContext(2, dur * sr, sr), n = Math.floor(dur * 60), traces: string[] = []; vif = false; stop(); m.ctx = off as unknown as AudioContext; (m as unknown as { voix: unknown[] }).voix.length = 0; m.monte(off, off.destination); scene(nom); if (h !== undefined) heure(h); if (meteo) imposer(sim, meteo, 1, 9999); son.enter!(sim.dungeon ? sim.dungeon.id : 'monde', sim.dungeon ?? sim.world, sim); let der = '';
    const attend = () => new Promise((ok) => setTimeout(ok, 0));
    for (let i = 1; i < n; i++) void off.suspend(i / 60).then(async () => { pas(1 / 60); const x = `${son.musique.boucle?.nom ?? son.musique.piece?.nom ?? '-'}`; if (x !== der) traces.push(`${(i / 60).toFixed(1)} s ${(der = x)}`); if (i < 3) await new Promise((ok) => setTimeout(ok, 6000)); else if (i % 30 === 0) await attend(); void off.resume(); });
    const B = await off.startRendering(), o = new Int16Array(B.length * 2); for (let j = 0; j < 2; j++) { const x = B.getChannelData(j); for (let i = 0; i < x.length; i++) o[i * 2 + j] = Math.max(-1, Math.min(1, x[i])) * 32767; } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return { sr, pcm: btoa(s), traces, lits: son.ambiance.etat(), stats: { ...m.stats, absents: [...m.stats.absents] } };
  } });
  if (p.get('scene')) { vif = true; scene(p.get('scene')!); }
  (window as unknown as { __ready: boolean }).__ready = true;
}
