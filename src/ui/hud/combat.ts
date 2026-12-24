// Couche de combat, un seul canvas plein écran : chiffres, barres au-dessus des monstres, PNJ, objets au sol, verrou, réticule, dangers hors champ.
// Réserves fixes, images préparées : aucune allocation ni mise en page pendant l'affichage.
import { registry, type SimApi } from '../../sim/api';
import { npcMark } from '../../sim/quests';
import type { Actor, Rank, Rarity, School, Shape, SimEvent, TelegraphKind } from '../../sim/types';
import { ECOLE, RARETE, TELEGRAPHE } from '../../view/palette';
import { chiffres, colle, compose, ecran, ecrit, image, largeur, mele, memo, projette, proj, texte, toile, TITRES, visible, type Ctx, type Style } from './calque';
import type { Reglages } from './index';
import { cap, ecart } from './reperes';

const { min, max, PI } = Math;
const borne = (x: number, a = 0, b = 1) => min(b, max(a, x));
const sort2 = (t: number) => 1 - (1 - t) * (1 - t);
/** teinte d'école assez claire pour être lue sur n'importe quel décor */
const LISIBLE = Object.fromEntries((Object.keys(ECOLE) as School[]).map((s) => [s, mele(ECOLE[s], '#fff4dc', s === 'ombre' || s === 'sang' ? 0.42 : 0.22)])) as Record<School, string>;
const RANG: Record<Rank, string> = { normal: '#e6d6b8', elite: '#d5dde0', rare: '#f0c65c', ultra: '#ff7a5e', boss: '#ffcf6a' };
export const TEXTE_RARETE = Object.fromEntries((Object.keys(RARETE) as Rarity[]).map((r) => [r, mele(RARETE[r], '#ffffff', 0.3)])) as Record<Rarity, string>;

const S_NOM = (couleur: string, taille = 1): Style => ({ taille, couleur, graisse: 700 });
type Genre = 'coup' | 'crit' | 'subi' | 'soin' | 'mot';
interface Num { on: boolean; genre: Genre; cible: number; ecole: School; val: number; mot: ImageBitmap | null; x: number; y: number; z: number; dx: number; dy: number; age: number; ne: number; vie: number; k: number }
interface Danger { on: boolean; zid: number; src: number; x: number; y: number; z: number; shape: Shape; yaw: number; kind: TelegraphKind; t0: number; delay: number; follow: number }
interface Plaque { trace: number; a: number; vue: boolean; quand: number; marque: string | null }

export function creeCombat(reg: Reglages) {
  const { c, g, taille } = toile('hud-combat');
  const nums: Num[] = Array.from({ length: 56 }, () => ({ on: false, genre: 'coup', cible: 0, ecole: 'physique', val: 0, mot: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, age: 0, ne: 0, vie: 1, k: 1 }));
  const dangers: Danger[] = Array.from({ length: 24 }, () => ({ on: false, zid: 0, src: 0, x: 0, y: 0, z: 0, shape: { k: 'cercle', r: 1 }, yaw: 0, kind: 'esquive', t0: 0, delay: 1, follow: 0 }));
  const plaques = new Map<number, Plaque>();
  let horloge = 0, tour = 0, portee = 42, impact = 0, impactCrit = false, viseur = 0, garde: { x: number; y: number }[] = Array.from({ length: 12 }, () => ({ x: 0, y: 0 })), posees = 0, purge = 0;

  // ───────────── Chiffres
  const style = (n: { genre: Genre; ecole: School }) => n.genre === 'subi' ? chiffres('subi', { taille: 1.7, couleur: '#ff9d86', bas: '#e0382a', police: TITRES, graisse: 760, contour: '#2a0504' })
    : n.genre === 'soin' ? chiffres('soin', { taille: 1.35, couleur: '#d8f5a6', bas: '#7dbb42', police: TITRES, graisse: 720, contour: '#0f1c06' })
    : n.genre === 'crit' ? chiffres('crit-' + n.ecole, { taille: 2.9, couleur: '#fff6d8', bas: n.ecole === 'physique' ? '#ffb02e' : ECOLE[n.ecole], police: TITRES, graisse: 860, contour: '#1c0d04', e: 0.15 })
    : chiffres('coup-' + n.ecole, { taille: 1.6, couleur: '#fffaf0', bas: LISIBLE[n.ecole], police: TITRES, graisse: 720 });
  let cote = 1;
  function libre(): Num { let v = nums[0]; for (const n of nums) { if (!n.on) return n; if (n.age / n.vie > v.age / v.vie) v = n; } return v; }
  function lance(genre: Genre, a: Actor | undefined, p: { x: number; y: number; z: number }, val: number, ecole: School, mot: ImageBitmap | null = null) {
    const id = a?.id ?? 0;
    if (!mot) for (const n of nums) if (n.on && !n.mot && n.cible === id && n.ecole === ecole && n.genre === genre && n.age < 0.26 && n.ne < 0.9) { n.val += val; n.age = min(n.age, 0.05); return; }   // rafales et zones : un seul total
    const n = libre(); cote = -cote;
    n.on = true; n.genre = genre; n.cible = id; n.ecole = ecole; n.val = val; n.mot = mot; n.x = p.x; n.y = p.y; n.z = p.z; n.age = 0; n.ne = 0;
    n.dx = mot ? 0 : cote * (1.5 + (horloge * 7.3 % 1) * 1.2); n.dy = genre === 'subi' ? -0.9 : 1; n.vie = mot ? 1.25 : genre === 'crit' ? 1.15 : 0.9; n.k = 1;
  }
  const mot = (t: string, couleur: string, bas: string, taille = 1.5) => texte(t, { taille, couleur, bas, police: TITRES, graisse: 780 });

  function evenement(e: SimEvent, sim: SimApi) {
    const me = sim.player.id;
    if (e.t === 'degats') {
      const a = sim.actors.get(e.dst), src = sim.actors.get(e.src), tete = a ? { x: a.pos.x, y: a.pos.y + a.height * (e.dst === me ? 0.95 : 0.62), z: a.pos.z } : e.pos;
      if (e.dst === me) { if (!reg.chiffres) return; if (e.amount >= 1) lance('subi', a, tete, e.amount, 'physique'); else if (e.blocked || e.absorbed) lance('mot', a, tete, 0, 'physique', mot(e.blocked ? 'Bloqué' : 'Absorbé', '#eef2f4', '#a9b8c2', 1.2)); }
      else if (e.src === me || src?.ownerId === me) {
        if (e.src === me && (e.ability || e.heavy)) { impact = 0.16; impactCrit = e.crit; }
        if (reg.chiffres && e.amount >= 1) lance(e.crit ? 'crit' : 'coup', a, tete, e.amount, e.school);
      }
    } else if (e.t === 'soin') { const a = sim.actors.get(e.dst); if (reg.chiffres && a && (e.dst === me || e.src === me) && e.amount >= 1) lance('soin', a, { x: a.pos.x, y: a.pos.y + a.height, z: a.pos.z }, e.amount, 'nature'); }
    else if (e.t === 'evite') {
      const a = sim.actors.get(e.dst); if (!a) return;
      const p = { x: a.pos.x, y: a.pos.y + a.height + 0.3, z: a.pos.z };
      if (e.how === 'immunise') lance('mot', a, p, 0, 'physique', mot('Insensible', '#dfe6ea', '#93a3ad', 1.2));
      else if (e.dst === me) lance('mot', a, p, 0, 'physique', e.how === 'parade' ? mot('Paré !', '#fff1c4', '#e0a53a', 1.7) : e.perfect ? mot('Esquive parfaite !', '#fff6da', '#8fd0ea', 1.6) : mot('Esquivé', '#ece0c4', '#bfb196', 1.15));
    } else if (e.t === 'rompu') { const a = sim.actors.get(e.id); if (a && e.id !== me) lance('mot', a, { x: a.pos.x, y: a.pos.y + a.height * 0.75, z: a.pos.z }, 0, 'physique', mot('Rupture !', '#fff0bf', '#ff9a2e', 2.2)); }
    else if (e.t === 'telegraphe') {
      if (e.kind === 'allie' || !sim.actors.has(e.src) || !sim.hostile(sim.player, sim.actors.get(e.src)!)) return;
      const d = dangers.find((x) => !x.on) ?? dangers[0];
      d.on = true; d.zid = e.zid; d.src = e.src; d.x = e.pos.x; d.y = e.pos.y; d.z = e.pos.z; d.shape = e.shape; d.yaw = e.yaw; d.kind = e.kind; d.t0 = sim.time; d.delay = max(0.1, e.delay); d.follow = e.follow ?? 0;
    } else if (e.t === 'zone_fin') { for (const d of dangers) if (d.zid === e.zid) d.on = false; }
    else if (e.t === 'espace') { for (const n of nums) n.on = false; for (const d of dangers) d.on = false; plaques.clear(); }
  }

  function dessineNums(dt: number) {
    for (const n of nums) {
      if (!n.on) continue;
      n.age += dt; n.ne += dt;
      if (n.age >= n.vie) { n.on = false; continue; }
      if (!projette(n.x, n.y, n.z) || !visible(80)) continue;
      const u = ecran.u, t = n.age / n.vie, entree = borne(n.age / 0.13), rebond = n.genre === 'crit' ? 1 + 0.75 * (1 - sort2(entree)) + 0.12 * Math.sin(entree * PI) : n.genre === 'mot' ? 0.6 + 0.4 * sort2(entree) + 0.14 * Math.sin(entree * PI) : 1 + 0.35 * (1 - entree);
      const loin = borne(12 / proj.d, 0.8, 1), k = rebond * loin * (t > 0.7 ? 1 - (t - 0.7) * 0.5 : 1), x = proj.x + n.dx * u * 2.1 * sort2(min(1, t * 1.6)), y = proj.y - n.dy * u * (n.genre === 'mot' ? 3 : 1.5) * sort2(t) - (n.genre === 'mot' ? u * 0.6 : 0);   // monte peu : la plaque et ses statuts restent lisibles
      g.globalAlpha = t < 0.68 ? 1 : borne((1 - t) / 0.32);
      if (n.mot) { colle(g, n.mot, x, y, k); continue; }
      const p = style(n); compose(n.val, n.genre === 'soin' ? 1 : n.genre === 'subi' ? -1 : 0);
      if (n.genre === 'crit') colle(g, eclat(), x, y, k * (0.9 + largeur(p) / (u * 9)));
      ecrit(g, p, x, y, k);
    }
    g.globalAlpha = 1;
  }
  /** éclaboussure d'encre derrière un coup critique */
  const eclat = () => memo('eclat', 7, 4.4, (q, l, h) => { q.translate(l / 2, h / 2); q.fillStyle = 'rgba(26,12,4,.5)'; q.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * PI * 2, r = i % 2 ? 0.6 + 0.12 * Math.sin(i * 5) : 0.86 + 0.13 * Math.sin(i * 3.7); q.lineTo(Math.cos(a) * r * l * 0.49, Math.sin(a) * r * h * 0.47); } q.fill(); });

  // ───────────── Barres au-dessus des têtes
  const cadreBarre = (rang: Rank, L: number) => memo(`plaque-${rang}-${L}`, L + 0.5, 1.05, (q, l, h) => {
    const u = ecran.u, e = max(1, u * 0.085), b = u * 0.25, k = RANG[rang], y0 = b, y1 = h - b, pointe = rang === 'normal' ? 0 : b * 0.9;
    const forme = (m: number) => { q.beginPath(); q.moveTo(b - m, y0 - m); q.lineTo(l - b + m, y0 - m); q.lineTo(l - b + m + pointe * 0.9, h / 2); q.lineTo(l - b + m, y1 + m); q.lineTo(b - m, y1 + m); q.lineTo(b - m - pointe * 0.9, h / 2); q.closePath(); };
    forme(e * 1.6); q.fillStyle = 'rgba(10,7,5,.85)'; q.fill();
    if (rang !== 'normal') { forme(e * 0.9); const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, mele(k, '#ffffff', 0.35)); d.addColorStop(0.5, k); d.addColorStop(1, mele(k, '#1b1006', 0.55)); q.fillStyle = d; q.fill(); }
    q.fillStyle = '#121416'; q.fillRect(b, y0, l - b * 2, y1 - y0);
  });
  const peinture = (cle: string, k: string, L: number, H = 0.55) => memo(`fond-${cle}-${L}`, L, H, (q, l, h) => { const d = q.createLinearGradient(0, 0, 0, h); d.addColorStop(0, mele(k, '#ffe9c0', 0.38)); d.addColorStop(0.3, k); d.addColorStop(1, mele(k, '#140805', 0.5)); q.fillStyle = d; q.fillRect(0, 0, l, h); });
  const jauge = (im: ImageBitmap, x: number, y: number, k: number, part: number) => { const w = Math.round(im.width * borne(part)); if (w > 0) g.drawImage(im, 0, 0, w, im.height, x, y, w * k, im.height * k); };

  const niv = (i: number) => chiffres('niv' + i, { taille: 1, couleur: ['#a9a294', '#f2e8d0', '#ffcf7a', '#ff8a70'][i], police: TITRES, graisse: 700 });
  function plaque(a: Actor, sim: SimApi, dt: number, alpha: number, p: Plaque) {
    const x = a.prev.x + (a.pos.x - a.prev.x) * alpha, y = a.prev.y + (a.pos.y - a.prev.y) * alpha, z = a.prev.z + (a.pos.z - a.prev.z) * alpha;
    const u = ecran.u, cible = a.id === sim.lockId || a.id === sim.softTargetId, allie = a.faction === 'heros', combat = a.combatUntil > sim.time || a.hp < a.maxHp, noble = a.rank !== 'normal';
    if (!projette(x, y + a.height + 0.32, z)) { p.a = 0; return; }
    const d = proj.d, montre = visible(40) && d < portee && p.vue && (cible || (reg.barresMonstres !== 'aucune' && (combat || noble && d < 26 || (reg.barresMonstres === 'toutes' && d < 18))));
    p.a = borne(p.a + (montre ? dt * 6 : -dt * 5)); p.trace = max(a.hp / a.maxHp, p.trace - dt * 0.55);
    if (p.a <= 0) return;
    const k = borne(13 / d, 0.68, 1) * (cible ? 1.08 : 1), L = a.rank === 'normal' ? 5 : a.rank === 'elite' ? 6 : 7, X = Math.round(proj.x), Y = Math.round(proj.y), w = L * u * k, hh = 0.55 * u * k;
    g.globalAlpha = p.a * (cible ? 1 : 0.9);
    const cadre = cadreBarre(a.rank, L); colle(g, cadre, X, Y, k);
    const x0 = X - w / 2, y0 = Y - hh / 2;
    jauge(peinture('trace', '#f2dfb2', L), x0, y0, k, p.trace);
    jauge(allie ? peinture('allie', '#6fa83c', L) : cible ? peinture('cible', '#d8402c', L) : peinture('ennemi', '#a8322a', L), x0, y0, k, a.hp / a.maxHp);
    if (a.shield > 0) jauge(peinture('garde', '#c9d6de', L, 0.2), x0, y0, k, a.shield / a.maxHp);
    if (a.maxRupture > 0 && (a.rupture > 0 || a.rompuUntil > sim.time)) { const r = a.rompuUntil > sim.time; g.fillStyle = 'rgba(10,7,5,.85)'; g.fillRect(x0 - u * 0.06, y0 + hh + u * 0.1 * k, w + u * 0.12, 0.3 * u * k); jauge(peinture(r ? 'rompu' : 'rupture', r ? '#ffd46b' : '#e08a2a', L, 0.18), x0, y0 + hh + u * 0.16 * k, k, r ? (a.rompuUntil - sim.time) / 6 : a.rupture / a.maxRupture); }
    let haut = Y - hh / 2 - u * 0.78 * k;
    if (cible || noble || (allie && d < 20)) { const n = texte(a.name, S_NOM(allie ? '#cfe6ac' : RANG[a.rank], noble ? 1.12 : 1)); colle(g, n, X, haut, k); haut -= n.height * k * 0.72; }
    if (noble && d < 30) { const t = 1.5, n = a.affixes.length; for (let i = 0; i < n; i++) colle(g, image('affixe/' + a.affixes[i], t), X + (i - (n - 1) / 2) * t * u * 1.12 * k, haut - u * 0.28 * k, k); }
    if (cible || noble) { const lv = a.level - sim.state.level, s = niv(lv > 3 ? 3 : lv > 0 ? 2 : lv < -4 ? 0 : 1); compose(a.level); ecrit(g, s, x0 - u * 1.25 * k, Y, k); }
    let bas = Y + hh / 2 + (a.maxRupture > 0 && a.rupture > 0 ? 0.55 : 0.2) * u * k;
    if (a.cast) {
      const q = borne((sim.time - a.cast.start) / (a.cast.end - a.cast.start)), coupe = a.cast.ability.tags?.includes('interruptible');
      g.fillStyle = 'rgba(10,7,5,.85)'; g.fillRect(x0 - u * 0.08, bas, w + u * 0.16, u * 0.42 * k);
      jauge(peinture(coupe ? 'coupe' : 'sort', coupe ? '#e0b040' : '#8fa0ab', L, 0.28), x0, bas + u * 0.07 * k, k, a.cast.channel ? 1 - q : q);
      bas += u * 0.95 * k; if (cible || noble) colle(g, texte(a.cast.ability.name, S_NOM(coupe ? '#ffdc8a' : '#dfe6ea', 1)), X, bas, k * 0.95);
    } else if (d < 22 && a.statuses.length) {                                // maux posés par le héros : les quatre plus récents
      let n = 0; for (let i = a.statuses.length - 1; i >= 0 && n < 4; i--) { const s = a.statuses[i]; if (s.def.hidden || s.def.kind !== 'debuff' || s.def.id === 'rompu') continue; const t = 1.25, im = image(s.def.icon, t); if (!im) continue; const xi = x0 + (n + 0.5) * t * u * 1.1 * k, yi = bas + t * u * 0.55 * k; colle(g, im, xi, yi, k); if (s.stacks > 1) { compose(s.stacks); ecrit(g, chiffres('pile', { taille: 1, couleur: '#fff6e2', police: TITRES, graisse: 760 }), xi + u * 0.42 * k, yi + u * 0.32 * k, k * 0.86); } n++; }
    }
  }
  function pnj(a: Actor, p: Plaque) {
    if (!projette(a.pos.x, a.pos.y + a.height + 0.35, a.pos.z) || proj.d > 48 || !visible(60)) return;
    const u = ecran.u, d = proj.d, npc = a.ai.npc as { title?: string } | undefined, k = borne(9 / d, 0.62, 1), proche = borne((13 - d) / 3); let y = proj.y;
    if (proche > 0) { g.globalAlpha = proche; if (npc?.title) { colle(g, texte(npc.title, S_NOM('#cbbb98', 1)), proj.x, y, k * 0.95); y -= u * 1.12 * k; } colle(g, texte(a.name, { ...S_NOM('#f3dca4', 1.18), police: TITRES, graisse: 640 }), proj.x, y, k); y -= u * 0.7 * k; }
    if (p.marque) { g.globalAlpha = borne((48 - d) / 8); colle(g, image(p.marque, 2.4), proj.x, y - u * 1.2 * k - Math.sin(horloge * 2.4) * u * 0.14, k); }
  }
  const MARQUES = { principale: 'ui/exclamation', offre: 'ui/exclamation', rendre: 'ui/interrogation', parler: 'ui/interrogation', attente: 'ui/quete_active' } as const;
  const METIERS: Record<string, string> = { marchand: 'pnj/marchand', forge: 'pnj/forge', transmo: 'pnj/transmo', ecurie: 'pnj/ecurie', failles: 'pnj/failles' };

  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  function acteurs(sim: SimApi, dt: number, alpha: number) {
    let vues = 0, i = 0; tour++;
    const me = sim.player.pos;
    for (const a of sim.actors.values()) {
      i++;
      if (a.kind === 'joueur' || a.kind === 'echo' || a.dead || a.hp <= 0) continue;
      const dx = a.pos.x - me.x, dz = a.pos.z - me.z, d2 = dx * dx + dz * dz;
      if (d2 > 3000) continue;
      let p = plaques.get(a.id); if (!p) plaques.set(a.id, (p = { trace: a.hp / a.maxHp, a: 0, vue: false, quand: 0, marque: null }));
      if ((tour + i) % 16 === 0 || !p.quand) {
        p.quand = 1; A.x = me.x; A.y = me.y + 1.6; A.z = me.z; B.x = a.pos.x; B.y = a.pos.y + a.height * 0.85; B.z = a.pos.z; p.vue = d2 < 36 || sim.space.sight(A, B);
        if (a.kind === 'pnj' && (tour + i) % 64 < 16) { const m = npcMark(sim, a.defId); p.marque = m ? MARQUES[m] : METIERS[a.ai.npc?.role] ?? null; }
      }
      if (a.kind === 'pnj') { pnj(a, p); continue; }
      if (a.kind === 'boss' || registry.data.monsters[a.defId]?.inerte) continue;    // le boss a sa grande barre
      plaque(a, sim, dt, alpha, p); if (p.a > 0) vues++;
    }
    portee = vues > 18 ? max(16, portee - 1) : min(42, portee + 0.2);
    if (++purge > 600) { purge = 0; for (const id of plaques.keys()) if (!sim.actors.has(id)) plaques.delete(id); }
    g.globalAlpha = 1;
  }

  /** noms des objets au sol, décalés vers le haut quand ils se chevauchent */
  function butin(sim: SimApi) {
    const l = sim.drops; if (!l?.length) return;
    posees = 0;
    for (const d of l) {
      if (posees >= garde.length || !(d.item || d.quest)) continue;
      if (!projette(d.pos.x, d.pos.y + 0.75, d.pos.z) || proj.d > 16 || !visible(0)) continue;
      const r = d.item?.rarity ?? 'relique', n = texte(d.item?.name ?? d.quest!.name, S_NOM(TEXTE_RARETE[r], 1.02)), x = proj.x; let y = proj.y;
      for (let k = 0; k < posees; k++) if (Math.abs(garde[k].x - x) < n.width * 0.8 && Math.abs(garde[k].y - y) < ecran.u * 1.3) { y = garde[k].y - ecran.u * 1.35; k = -1; }
      garde[posees].x = x; garde[posees++].y = y;
      g.globalAlpha = borne((16 - proj.d) / 3) * 0.95;
      const im = etiquette(); g.drawImage(im, x - n.width * 0.56, y - ecran.u * 0.72, n.width * 1.12, ecran.u * 1.4); colle(g, n, x, y);
    }
    g.globalAlpha = 1;
  }
  const etiquette = () => memo('etiquette', 8, 1.4, (q, l, h) => { const d = q.createLinearGradient(0, 0, l, 0); d.addColorStop(0, 'rgba(17,12,8,0)'); d.addColorStop(0.16, 'rgba(17,12,8,.72)'); d.addColorStop(0.84, 'rgba(17,12,8,.72)'); d.addColorStop(1, 'rgba(17,12,8,0)'); q.fillStyle = d; q.fillRect(0, 0, l, h); });

  // ───────────── Verrou et réticule
  const griffes = () => memo('griffes', 7, 7, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u, r = l * 0.42; for (let i = 0; i < 3; i++) { q.rotate((PI * 2) / 3); for (const [w, k] of [[0.34, '#120b06'], [0.17, '#edc877']] as const) { q.strokeStyle = q.fillStyle = k; q.lineWidth = u * w; q.lineCap = 'butt'; q.beginPath(); q.arc(0, 0, r, -0.42, 0.42); q.stroke(); q.beginPath(); const e = w === 0.34 ? u * 0.09 : 0; q.moveTo(r - u * 0.75 - e * 1.6, 0); q.lineTo(r + u * 0.05, -u * 0.28 - e); q.lineTo(r + u * 0.05, u * 0.28 + e); q.fill(); } } });
  const reticule = (vif: boolean) => memo(vif ? 'ret1' : 'ret0', 2.6, 2.6, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u; for (const [w, k] of [[0.26, 'rgba(12,8,5,.75)'], [0.12, vif ? '#ffb27a' : '#f4e9cf']] as const) { q.strokeStyle = q.fillStyle = k; q.lineWidth = u * w; for (let i = 0; i < 4; i++) { q.rotate(PI / 2); q.beginPath(); q.moveTo(u * 0.55 - (w - 0.12) * u * 0.4, 0); q.lineTo(u * 0.95 + (w - 0.12) * u * 0.4, 0); q.stroke(); } q.save(); q.rotate(PI / 4); const t = u * (w === 0.26 ? 0.24 : 0.14); q.fillRect(-t / 2, -t / 2, t, t); q.restore(); } });
  const touche = (crit: boolean) => memo(crit ? 'imp1' : 'imp0', 3.6, 3.6, (q, l) => { q.translate(l / 2, l / 2); const u = ecran.u, a = crit ? 0.62 : 0.72, b = crit ? 1.5 : 1.2; q.rotate(PI / 4); for (const [w, k] of [[0.3, 'rgba(12,8,5,.8)'], [0.15, crit ? '#ffc23e' : '#fff6e2']] as const) { q.strokeStyle = k; q.lineWidth = u * w; for (let i = 0; i < 4; i++) { q.rotate(PI / 2); q.beginPath(); q.moveTo(u * a, 0); q.lineTo(u * b, 0); q.stroke(); } } });
  function mire(sim: SimApi, dt: number, alpha: number) {
    const p = sim.player, cx = (ecran.L * ecran.dpr) / 2, cy = (ecran.H * ecran.dpr) / 2, u = ecran.u, v = sim.lockId ? sim.actors.get(sim.lockId) : undefined;
    impact = max(0, impact - dt);
    let X = cx, Y = cy;
    if (v && !v.dead) {
      const y = v.prev.y + (v.pos.y - v.prev.y) * alpha + v.height * 0.55;
      if (projette(v.prev.x + (v.pos.x - v.prev.x) * alpha, y, v.prev.z + (v.pos.z - v.prev.z) * alpha)) { viseur += dt * 0.7; const k = borne((proj.echelle * max(v.radius * 2.2, v.height * 0.62)) / (u * 6), 0.42, 1.5); X = proj.x; Y = proj.y; g.globalAlpha = 0.92; g.setTransform(Math.cos(viseur) * k, Math.sin(viseur) * k, -Math.sin(viseur) * k, Math.cos(viseur) * k, X, Y); colle(g, griffes(), 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); }
    } else if (reg.reticule && p.loco !== 'cheval' && p.loco !== 'dragon_vol' && !p.dead) { g.globalAlpha = sim.softTargetId ? 0.95 : 0.6; colle(g, reticule(!!sim.softTargetId), cx, cy, sim.softTargetId ? 0.92 : 1); }
    if (impact > 0) { g.globalAlpha = borne(impact / 0.08); colle(g, touche(impactCrit), X, Y, 1.25 - impact * 2); }
    if (p.anim.tag === 'charge' && sim.time - p.anim.at < p.anim.dur + 1.5 && p.busyUntil >= sim.time - 0.1 && p.anim.dur > 0) {   // coup lourd qui se charge
      const q = borne((sim.time - p.anim.at) / p.anim.dur); g.globalAlpha = 0.95; g.lineCap = 'butt';
      for (const [w, k] of [[0.42, 'rgba(12,8,5,.7)'], [0.2, q >= 1 ? '#fff0bf' : '#e0a53a']] as const) { g.strokeStyle = k; g.lineWidth = u * w; g.beginPath(); g.arc(cx, cy, u * 1.9, -PI / 2, -PI / 2 + (w === 0.42 ? 1 : q) * PI * 2); g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  // ───────────── Dangers hors champ : un croissant sur le bord, dont la forme dit la réponse attendue
  const GLYPHE: Record<string, (q: Ctx, u: number) => void> = {
    esquive: (q, u) => { q.beginPath(); q.moveTo(0, -u * 0.72); q.lineTo(u * 0.78, u * 0.6); q.lineTo(-u * 0.78, u * 0.6); q.closePath(); },
    parade: (q, u) => { q.beginPath(); q.moveTo(0, -u * 0.82); q.lineTo(u * 0.66, 0); q.lineTo(0, u * 0.82); q.lineTo(-u * 0.66, 0); q.closePath(); },
    refuge: (q, u) => { q.beginPath(); q.arc(0, 0, u * 0.66, 0, 7); q.closePath(); },
  };
  const alarme = (kind: TelegraphKind) => memo('alarme-' + kind, 3.4, 3.4, (q, l) => {
    const u = ecran.u * 1.3, k = TELEGRAPHE[kind]; q.translate(l / 2, l / 2); q.lineJoin = 'round';
    GLYPHE[kind](q, u); q.strokeStyle = 'rgba(12,7,4,.9)'; q.lineWidth = u * 0.34; q.stroke(); q.strokeStyle = mele(k, '#ffffff', 0.35); q.lineWidth = u * 0.14; q.stroke();
    const d = q.createLinearGradient(0, -u, 0, u); d.addColorStop(0, mele(k, '#ffffff', 0.25)); d.addColorStop(1, mele(k, '#1b0f06', 0.35)); q.fillStyle = d; q.fill();
    q.fillStyle = '#1b0f06';
    if (kind === 'esquive') { q.fillRect(-u * 0.09, -u * 0.26, u * 0.18, u * 0.46); q.fillRect(-u * 0.09, u * 0.3, u * 0.18, u * 0.16); } else if (kind === 'parade') { q.fillRect(-u * 0.06, -u * 0.42, u * 0.12, u * 0.8); q.fillRect(-u * 0.26, u * 0.1, u * 0.52, u * 0.12); } else { q.lineWidth = u * 0.13; q.strokeStyle = '#13262e'; q.beginPath(); q.arc(0, 0, u * 0.3, 0, 7); q.stroke(); }
  });
  function perils(sim: SimApi, regard: number) {
    const p = sim.player.pos, u = ecran.u, L = ecran.L * ecran.dpr, H = ecran.H * ecran.dpr;
    for (const d of dangers) {
      if (!d.on) continue;
      const q = (sim.time - d.t0) / d.delay; if (q >= 1.05 || q < 0) { d.on = false; continue; }
      const s = sim.actors.get(d.src);
      if (d.follow) { const f = sim.actors.get(d.follow); if (f) { d.x = f.pos.x; d.z = f.pos.z; } }
      if (bord(d.shape, p.x - d.x, p.z - d.z, d.yaw) > 4.5) continue;                       // ne menace pas le héros
      const large = d.shape.k === 'cercle' && Math.hypot(d.x - p.x, d.z - p.z) < 2, sx = large || d.shape.k === 'cone' || d.shape.k === 'ligne' ? s?.pos.x ?? d.x : d.x, sz = large || d.shape.k === 'cone' || d.shape.k === 'ligne' ? s?.pos.z ?? d.z : d.z;
      if (projette(sx, d.y + 1, sz) && visible(-u * 2)) continue;                            // déjà à l'écran
      const a = ecart(cap(sx - p.x, sz - p.z) - regard), rx = min(L * 0.32, H * 0.54), ry = min(H * 0.29, H / 2 - u * 14.5), x = L / 2 + Math.sin(a) * rx, y = H / 2 - Math.cos(a) * ry, urgent = q > 0.55 ? 0.82 + 0.18 * Math.sin(horloge * 26) : 1;
      const k = TELEGRAPHE[d.kind]; g.globalAlpha = borne(q * 8) * urgent;
      const dir = Math.atan2(Math.cos(a) * -ry, Math.sin(a) * rx);
      g.lineCap = 'butt';
      for (const [w, c2, t] of [[0.78, 'rgba(12,7,4,.78)', 1], [0.44, k, max(0.02, q)]] as const) { g.strokeStyle = c2; g.lineWidth = u * w; g.beginPath(); g.arc(x - Math.cos(dir) * u * 5.6, y - Math.sin(dir) * u * 5.6, u * 7.8, dir - 0.42 * t, dir + 0.42 * t); g.stroke(); }
      colle(g, alarme(d.kind), x, y, 0.92 + 0.2 * q);
    }
    g.globalAlpha = 1;
  }

  /** prépare les planches de chiffres pendant les temps morts, pour que le premier coup critique ne coûte rien */
  function prechauffe() {
    const l = [() => style({ genre: 'subi', ecole: 'physique' }), () => style({ genre: 'soin', ecole: 'nature' }), ...[0, 1, 2, 3].map((i) => () => niv(i)), ...(Object.keys(ECOLE) as School[]).flatMap((ecole) => (['coup', 'crit'] as const).map((genre) => () => style({ genre, ecole })))];
    const suite = () => { l.shift()?.(); if (l.length) (window.requestIdleCallback ?? setTimeout)(suite); }; suite();
  }
  return { c, taille, evenement, prechauffe,
    image(sim: SimApi, dt: number, alpha: number, regard: number, silence: boolean) {
      horloge += dt;
      g.clearRect(0, 0, c.width, c.height);
      if (silence) return;
      acteurs(sim, dt, alpha); butin(sim); mire(sim, dt, alpha); perils(sim, regard); dessineNums(dt);
    } };
}

/** distance du point (relatif au centre) au bord de la forme ; négative à l'intérieur */
export function bord(s: Shape, dx: number, dz: number, yaw: number): number {
  const d = Math.hypot(dx, dz), f = dx * Math.sin(yaw) + dz * Math.cos(yaw), l = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  if (s.k === 'cercle') return d - s.r;
  if (s.k === 'anneau') return max(s.r - d, d - s.r2);
  if (s.k === 'ligne') return max(-f, f - s.len, l - s.w / 2);
  const ecart = Math.abs(Math.atan2(l, f)) - (s.angle * PI) / 360;
  return max(d - s.r, ecart > 0 ? Math.sin(min(ecart, PI / 2)) * d : -1);
}
