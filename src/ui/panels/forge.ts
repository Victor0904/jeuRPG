// La forge : l'objet sur l'enclume, trois coups de marteau, puis la révélation. L'amélioration réussit toujours ; le suspense est dans le geste.
import { CONSUMABLES } from '../../data/consumables';
import { SLOTS } from '../../data/items';
import { itemStats, UPGRADE_MAX, upgradeCost } from '../../sim/inventory';
import type { Item, StatKey } from '../../sim/types';
import { icon, itemKey } from '../icons';
import { bouton, bulleObjet, cacheBulle, h, infobulle, nombre, NOM_STAT, or, typeObjet, type Case } from '../widgets';
import { caseObjet, cible, glissable, metCase, nomObjet, type Ctx, type Ouverture, type Vue } from './commun';
import { creeSac } from './sac';

const COUPS = [0.32, 0.86, 1.5], FIN = 1.72;
interface Etincelle { x: number; y: number; vx: number; vy: number; t: number; vie: number; r: number }

export function forge(ctx: Ctx, _o: Ouverture): Vue {
  const { sim } = ctx, st = () => sim.state, tous = () => [...SLOTS.map((s) => st().equip[s]), ...st().bag].filter((x): x is Item => !!x);
  let choix = st().equip.arme?.uid ?? tous()[0]?.uid ?? '', frappe = -1, coup = 0, chaleur = 0, avant: Partial<Record<StatKey, number>> | null = null;
  const objet = () => tous().find((x) => x.uid === choix) ?? null;

  // ── pièces portées
  const portes = SLOTS.map((s) => { const c = caseObjet(null, { vide: s }); c.addEventListener('click', () => { const x = st().equip[s]; if (x) pose(x); }); infobulle(c, () => { const x = st().equip[s]; return x ? bulleObjet(x, st(), { porte: true }) : null; }); glissable(c, () => { const x = st().equip[s]; return x ? { genre: 'porte', id: x.uid, icone: itemKey(x) } : null; }); return { s, c }; });
  // ── enclume
  const image = h('div.piece'), titre = h('div.piece-nom'), crans = h('div.crans', null, ...Array.from({ length: UPGRADE_MAX }, (_, i) => h('i', null, String(i + 1)))), table = h('div.avant-apres'), cout = h('div.cout'), feu = h('canvas.etincelles');
  const enclume = h('div.enclume', null, h('div.foyer'), image, feu), bFrappe = bouton('Frapper', frapper, { genre: 'cire', icone: 'pnj/forge' }), mot = h('p.forge-mot');
  const g = feu.getContext('2d')!, vives: Etincelle[] = []; let allume = false;
  function gerbe(n: number, force: number) { const L = feu.width, H = feu.height; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.7, v = (0.5 + Math.random()) * force * H; vives.push({ x: L / 2 + (Math.random() - 0.5) * L * 0.12, y: H * 0.56, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, vie: 0.35 + Math.random() * 0.75, r: (0.6 + Math.random()) * H * 0.0042 }); } }

  function pose(x: Item) { if (frappe >= 0) return; cacheBulle(); choix = x.uid; avant = null; mot.textContent = ''; ctx.son('pose'); maj(); }
  function frapper() {
    const x = objet(); if (!x || frappe >= 0) return; const c = upgradeCost(x);
    if (!c) return ctx.message('Cet objet est déjà à +10.', 'refus');
    if (st().gold < c.gold) return ctx.message('Pas assez d’or.', 'refus');
    if ((st().consumables.eclat_ambre ?? 0) < c.shards) return ctx.message(`Il faut ${c.shards} éclat${c.shards > 1 ? 's' : ''} d’ambre.`, 'refus');
    frappe = 0; coup = 0; avant = null; mot.textContent = ''; enclume.classList.remove('reussi'); enclume.classList.add('chauffe'); bFrappe.setAttribute('aria-disabled', 'true');
  }
  function revele() {
    const x = objet()!, a = itemStats(x); frappe = -1; enclume.classList.remove('chauffe'); bFrappe.removeAttribute('aria-disabled');
    if (!ctx.ordre({ t: 'ameliorer', uid: x.uid }, 'forge_reussie')) return;
    avant = a; const y = objet()!; void enclume.offsetWidth; enclume.classList.add('reussi'); gerbe(140, 1.5);
    mot.textContent = y.upgrade === UPGRADE_MAX ? 'Chef-d’œuvre. Il n’y a plus rien à y ajouter.' : y.upgrade === 8 ? 'Le métal garde la lumière : il luit désormais en jeu.' : `+${y.upgrade}. Le métal a dit oui.`; maj();
  }
  function maj() {
    for (const { s, c } of portes) { metCase(c as Case, st().equip[s] ?? null, { vide: s }); c.classList.toggle('choisi', !!st().equip[s] && st().equip[s]!.uid === choix); c.tabIndex = st().equip[s] ? 0 : -1; }
    const x = objet(); sac.maj();
    if (!x) { image.replaceChildren(); titre.replaceChildren(h('p', null, 'Posez un objet sur l’enclume.')); table.replaceChildren(); cout.replaceChildren(); return; }
    const c = upgradeCost(x), a = itemStats(x), b = c ? itemStats({ ...x, upgrade: x.upgrade + 1 }) : a;
    image.replaceChildren(icon(itemKey(x))); image.dataset.r = x.rarity; titre.replaceChildren(nomObjet(x), h('p.doux', null, `${typeObjet(x)} · niveau ${x.ilvl}`));
    [...crans.children].forEach((e, i) => { e.className = i < x.upgrade ? 'fait' : i === x.upgrade ? 'suite' : ''; if (i === 7 || i === 9) e.classList.add('lueur'); });
    table.replaceChildren(...(['puissance', 'vie', 'armure'] as StatKey[]).filter((k) => a[k]).flatMap((k) => { const d = Math.round((b[k]! - a[k]!) * 10) / 10, gagne = avant ? Math.round((a[k]! - (avant[k] ?? 0)) * 10) / 10 : 0; return [icon('stat/' + k), h('span', null, NOM_STAT[k]), h('b', { className: gagne ? 'neuf' : '' }, nombre(a[k]!)), h('span.vers', null, c ? '→' : ''), h('b.plus', null, c ? nombre(b[k]!) : ''), h('i.plus', null, c && d ? `+${nombre(d)}` : '')]; }));
    const ecl = st().consumables.eclat_ambre ?? 0;
    cout.replaceChildren(...(c ? [h('span', { className: st().gold < c.gold ? 'manque' : '' }, or(c.gold)), c.shards ? h('span.eclats', { className: 'eclats' + (ecl < c.shards ? ' manque' : '') }, String(c.shards), icon(CONSUMABLES.eclat_ambre.icon), h('span.doux', null, `sur ${ecl}`)) : null].filter((e): e is HTMLElement => !!e) : [h('span.doux', null, 'Niveau maximal')]));
    bFrappe.style.visibility = c ? '' : 'hidden';
  }
  const sac = creeSac(ctx, { premier: { texte: 'Sur l’enclume', icone: 'pnj/forge', fait: pose, non: (x) => (x.upgrade >= UPGRADE_MAX ? 'Déjà à +10.' : undefined) }, rebut: false, vide: 'Double-clic ou clic droit : l’objet passe sur l’enclume.' });
  cible(enclume, { prend: (p) => p.genre !== 'sort', pose: (p) => { const x = tous().find((i) => i.uid === p.id); if (x) pose(x); } });
  const el = h('div.forge', null, h('section.portes', null, h('h3', null, 'Porté'), h('div.portes-grille', null, ...portes.map((p) => p.c)), h('p.doux', null, '+4 % de puissance, de vie et d’armure par niveau. À +8, l’objet se met à luire ; à +10, il flamboie.')),
    h('section.atelier', null, titre, enclume, crans, mot, table, h('div.forge-pied', null, cout, bFrappe)), sac.el);
  maj();

  return {
    el, premier: bFrappe, maj, boutons: { action3: (e) => sac.verrou(e) },
    image(dt) {
      if (frappe >= 0) {
        frappe += dt; chaleur = Math.min(1, frappe / FIN);
        while (coup < 3 && frappe >= COUPS[coup]) { ctx.son('marteau'); gerbe(34 + coup * 34, 0.75 + coup * 0.3); enclume.animate([{ transform: `translateY(${0.35 + coup * 0.2}rem) scale(${1 - 0.015 * (coup + 1)})` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.3,1)' }); coup++; }
        if (frappe >= FIN) revele();
      } else chaleur *= Math.exp(-dt * 2.2);
      enclume.style.setProperty('--chaleur', chaleur.toFixed(3));
      const k = Math.min(2, devicePixelRatio), L = Math.round(feu.clientWidth * k), H = Math.round(feu.clientHeight * k); if (!vives.length && !allume) return;
      if (feu.width !== L || feu.height !== H) { feu.width = L; feu.height = H; } else g.clearRect(0, 0, L, H);
      allume = vives.length > 0;
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (let i = vives.length - 1; i >= 0; i--) { const e = vives[i]; e.t += dt; if (e.t > e.vie) { vives[i] = vives[vives.length - 1]; vives.pop(); continue; } e.vy += H * 2.6 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.y > H * 0.97 && e.vy > 0) { e.vy *= -0.35; e.vx *= 0.6; } const u = 1 - e.t / e.vie; g.strokeStyle = `rgba(255,${Math.round(110 + 130 * u)},${Math.round(30 + 130 * u * u)},${u})`; g.lineWidth = e.r * (0.5 + u); g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - e.vx * 0.022, e.y - e.vy * 0.022); g.stroke(); }
    },
    aide: [['valider', 'Choisir ou frapper'], ['retour', 'Partir']],
  };
}
