// Bas de l'écran : médaillon, vie, ressource, crans de ressource secondaire, endurance, expérience, statuts, incantation et barre d'actions.
import { registry, type SimApi } from '../../sim/api';
import { xpToNext } from '../../sim/curves';
import type { Actor, ActionSlot, SimEvent, StatusInst } from '../../sim/types';
import { setIcon } from '../icons';
import { barre, h, nombre, touche } from '../widgets';
import { chiffres, compose, ecran, ecrit, mele, TITRES, toile } from './calque';

/** Animations courtes, transform et opacity seulement. */
const JEUX: Record<string, [Keyframe[], number]> = {
  joue: [[{ transform: 'scale(.88)' }, { transform: 'scale(1.07)', offset: 0.55 }, { transform: 'none' }], 200],
  pret: [[{ opacity: 0.95, transform: 'scale(.86)' }, { opacity: 0, transform: 'scale(1.22)' }], 460],
  non: [[{ transform: 'none' }, { transform: 'translateX(-.2rem)' }, { transform: 'translateX(.2rem)' }, { transform: 'translateX(-.1rem)' }, { transform: 'none' }], 220],
  refus: [[{ opacity: 0, transform: 'translateY(.4rem)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'translateY(-.3rem)' }], 1400],
  choc: [[{ transform: 'none' }, { transform: 'translate(-.25rem,.12rem)' }, { transform: 'translate(.2rem,-.1rem)' }, { transform: 'none' }], 200],
  niveau: [[{ transform: 'none' }, { transform: 'scale(1.045) translateY(-.35rem)', offset: 0.3 }, { transform: 'none' }], 620],
};
export const joue = (e: Element, k: keyof typeof JEUX) => e.animate(JEUX[k][0], { duration: JEUX[k][1], easing: 'ease-out' });

type Rang = 'gauche' | 'droite';
const CASES: { s: ActionSlot; cote: Rang; petit?: boolean }[] = [
  { s: 'potion', cote: 'gauche', petit: true }, { s: 'art', cote: 'gauche' }, { s: 's1', cote: 'gauche' }, { s: 's2', cote: 'gauche' },
  { s: 's3', cote: 'droite' }, { s: 's4', cote: 'droite' }, { s: 'ult', cote: 'droite' }, { s: 'dash', cote: 'droite', petit: true },
];
interface CaseSort { s: ActionSlot; el: HTMLElement; icone: HTMLElement; crans: HTMLElement; niv: HTMLElement; manque: string; pied: HTMLElement; id: string; etat: string; charges: number; reste: number; pretEl: HTMLElement; x: number; y: number; t: number; pret: number }

/** Rangée de statuts recyclés, partagée par la console et le cadre de cible. */
export function rangeeStatuts(n: number, garde: (s: StatusInst) => boolean) {
  const el = h('div.hud-statuts'), l = Array.from({ length: n }, () => {
    const i = h('span.icone'), voile = h('i.hud-statut-voile'), pile = h('b'), temps = h('small'), e = h('div.hud-statut', null, h('div', null, i, voile), pile, temps); e.hidden = true; el.append(e);
    return { e, i, voile, pile, temps, id: '', n: 0, t: '', vu: false };
  });
  return { el,
    /** quelques fois par seconde */
    met(a: Actor | null, now: number) {
      let k = 0;
      if (a) for (const s of a.statuses) {
        if (k >= n || s.def.hidden || s.until <= now || !garde(s)) continue;
        const c = l[k++], reste = s.until - now, t = reste > 3000 ? '' : reste >= 60 ? Math.ceil(reste / 60) + ' m' : String(Math.ceil(reste));
        if (!c.vu) { c.vu = true; c.e.hidden = false; }
        if (c.id !== s.def.id) { c.id = s.def.id; setIcon(c.i, s.def.icon, s.def.school); c.e.dataset.k = s.def.kind; }
        if (c.n !== s.stacks) { c.n = s.stacks; c.pile.textContent = s.stacks > 1 ? String(s.stacks) : ''; }
        if (c.t !== t) { c.t = t; c.temps.textContent = t; }
        c.voile.style.transform = `scaleY(${reste > 3000 ? 0 : Math.min(1, 1 - reste / Math.max(0.1, s.until - s.start)).toFixed(3)})`;
      }
      for (; k < n; k++) if (l[k].vu) { l[k].vu = false; l[k].e.hidden = true; l[k].id = ''; }
    } };
}

export function creeConsole() {
  const vie = barre('#a5281f', { classe: 'hud-vie' }), res = barre('#3f7fc4', { classe: 'hud-res' }), end = barre('#9aa848', { fine: true, trace: false, classe: 'hud-end' }), xp = barre('#e6d6a6', { fine: true, trace: false, encoches: false, classe: 'hud-xp' });
  const crans = h('div.hud-crans'), biens = rangeeStatuts(9, (s) => s.def.kind === 'buff'), maux = rangeeStatuts(9, (s) => s.def.kind === 'debuff');
  const image = h('span.icone.hud-visage'), toileVisage = h('canvas.hud-visage'), niveau = h('b'), gain = h('span.hud-gain'), refus = h('div.hud-refus');
  toileVisage.hidden = true;
  const incNom = h('span'), inc = barre('#d9b15a', { trace: false, encoches: false, classe: 'hud-inc' }), incante = h('div.hud-incante', null, incNom, inc.el);
  const voile = toile('hud-recharges', 41, 4.4);
  const cases: CaseSort[] = CASES.map(({ s, petit }) => {
    const icone = h('span.icone'), cr = h('span.hud-charges'), niv = h('span.hud-niv', null, h('small'), h('b')), pretEl = h('i.hud-pret'), pied = h('span.hud-pied', null, touche(s)), el = h('div.case.hud-case', { 'data-s': s, 'data-r': s === 'ult' ? 'laiton' : '' }, icone, cr, niv, pretEl, pied);
    if (petit) el.classList.add('petite'); if (s === 'ult') el.classList.add('ultime');
    return { s, el, icone, niv, crans: cr, pied, id: '', etat: '', manque: '', charges: -1, reste: 0, pretEl, x: 0, y: 0, t: 0, pret: 0 };
  });
  const groupe = (r: Rang) => h('div.hud-cases', null, ...cases.filter((_, i) => CASES[i].cote === r).map((c) => c.el));
  const el = h('div.hud-console', null, incante, refus,
    h('div.hud-aile.gauche', null, biens.el, vie.el, end.el, groupe('gauche')),
    h('div.hud-aile.droite', null, maux.el, res.el, crans, groupe('droite')),
    voile.c, h('div.hud-medaillon', null, h('div.hud-fond'), image, toileVisage, h('i.hud-anneau'), h('div.hud-niveau', null, niveau)), h('div.hud-xprang', null, xp.el, gain));

  let cls = '', niv = 0, nres2 = -1, val2 = -1, tic = 0, xpv = -1, gainN = 0, gainT = 0, pv0 = -1, pm0 = -1, r0 = -1, texteVie = '', texteRes = '', bas = false, incId = '';
  const redessine: CaseSort[] = [];

  const grands = () => chiffres('recharge', { taille: 1.5, couleur: '#fff6e2', police: TITRES, graisse: 760, e: 0.2 }), petits = () => chiffres('recharge-p', { taille: 1.25, couleur: '#ffe2a0', police: TITRES, graisse: 760, e: 0.2 });
  function place() {                                                       // positions des cases, lues une fois par changement de taille
    voile.taille(); grands(); petits();
    const r = voile.c.getBoundingClientRect();
    for (const c of cases) { const b = c.el.getBoundingClientRect(); c.x = (b.left + b.width / 2 - r.left) * ecran.dpr; c.y = (b.top + b.height / 2 - r.top) * ecran.dpr; c.t = b.width * ecran.dpr; }
  }
  /** niveaux des sorts à venir qui n'ont pas encore de case, du plus proche au plus lointain */
  const aVenir = (sim: SimApi) => { const st = sim.state; return registry.data.classes[st.cls].abilities.filter((a) => a.level > st.level && !st.bar.includes(a.id)).map((a) => a.level).sort((a, b) => a - b); };
  function sorts(sim: SimApi) {
    let libres: number[] | null = null;
    for (const c of cases) {
      let id: string, ico: string, ecole, manque = '', etat = '', reste = 0, charges = -1, part = 0, max = 1;
      if (c.s === 'potion') {
        const d = registry.data.consumables.potion_vie, n = sim.state.consumables.potion_vie ?? 0, pret = sim.player.cds.get('potion_vie')?.ready ?? 0;
        id = 'potion'; ico = d?.icon ?? 'item/potion_vie'; reste = Math.max(0, pret - sim.time); part = d?.cd ? reste / d.cd : 0; charges = n; etat = n ? '' : 'vide';
      } else {
        const o = sim.slot(c.s);
        if (!o) { id = 'vide'; ico = 'vide/sort'; etat = 'vide'; if (c.id !== 'vide' || !tic) libres ??= aVenir(sim); manque = libres ? String(libres.shift() ?? 'Libre') : c.manque; }
        else {
          id = o.def.id; ico = o.def.icon; ecole = o.def.school; max = o.def.charges ?? 1; charges = max > 1 ? o.charges : -1;
          if (o.def.level > sim.state.level && /^Niveau/.test(o.why ?? '')) { etat = 'verrou'; manque = String(o.def.level); }
          else if (o.cdLeft > 0) { reste = o.cdLeft; part = o.cd ? reste / o.cd : 0; }
          else if (max > 1 && o.charges < max) { reste = -1; part = o.cd ? Math.max(0, o.ready - sim.time) / o.cd : 0; }
          if (!etat && o.why && o.charges > 0) etat = 'manque';
        }
      }
      if (c.id !== id) { c.id = id; setIcon(c.icone, ico, ecole); }
      if (c.etat !== etat) { c.etat = etat; c.el.dataset.e = etat; }
      if (c.manque !== manque) { c.manque = manque; const n = /\d/.test(manque); c.niv.children[0].textContent = n ? 'Niv.' : manque; c.niv.children[1].textContent = n ? manque : ''; }
      if (c.charges !== charges) { c.charges = charges; if (c.s === 'potion') c.crans.textContent = String(charges); else { c.crans.replaceChildren(...(charges < 0 ? [] : Array.from({ length: max }, (_, i) => h(i < charges ? 'i.plein' : 'i')))); } }
      if (c.reste > 0 && reste <= 0 && !etat) joue(c.pretEl, 'pret');
      c.reste = reste; c.pret = part;
      if (part > 0) redessine.push(c);
    }
  }
  const g = voile.g; let sale = false;
  function recharges() {                                                   // quartiers sombres et secondes, dessinés d'un coup
    if (sale) g.clearRect(0, 0, voile.c.width, voile.c.height);
    sale = redessine.length > 0;
    if (!sale) return;
    const p = grands(), q = petits();
    for (const c of redessine) {
      const t = c.t * 0.405, a = -Math.PI / 2 + (1 - c.pret) * Math.PI * 2;
      g.save(); g.beginPath(); g.rect(c.x - t, c.y - t, t * 2, t * 2); g.clip();
      g.fillStyle = c.reste > 0 ? 'rgba(8,8,10,.74)' : 'rgba(8,8,10,.42)'; g.beginPath(); g.moveTo(c.x, c.y); g.arc(c.x, c.y, t * 1.5, a, -Math.PI / 2 + Math.PI * 2); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(240,206,130,.85)'; g.lineWidth = Math.max(1, ecran.u * 0.09); g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(a) * t * 1.5, c.y + Math.sin(a) * t * 1.5); g.stroke();
      g.restore();
      if (c.reste > 0) { compose(c.reste < 10 ? Math.ceil(c.reste) : Math.round(c.reste)); ecrit(g, c.reste < 3 ? q : p, c.x, c.y); }
    }
    redessine.length = 0;
  }

  return { el, place,
    /** image du héros à la place de l'emblème de classe : canvas, image ou bitmap carré */
    portrait(src: CanvasImageSource | null) { toileVisage.hidden = !src; image.hidden = !!src; if (src) { toileVisage.width = toileVisage.height = 192; toileVisage.getContext('2d')!.drawImage(src, 0, 0, 192, 192); } },
    evenement(e: SimEvent, sim: SimApi) {
      const me = sim.player.id;
      if ((e.t === 'lance' || e.t === 'incante') && e.id === me) { for (const c of cases) if (c.id === e.ability) joue(c.el, 'joue'); }
      else if (e.t === 'dash' && e.id === me) joue(cases[7].el, 'joue');
      else if (e.t === 'refus') { refus.textContent = e.why; joue(refus, 'refus'); for (const c of cases) if (c.etat === 'manque') joue(c.el, 'non'); }
      else if (e.t === 'xp') { gainN = gainT > 0 ? gainN + e.amount : e.amount; gainT = 2.2; gain.textContent = `+${nombre(gainN)} exp.`; gain.classList.add('vu'); }
      else if (e.t === 'niveau') joue(el, 'niveau');
      else if (e.t === 'degats' && e.dst === me && e.amount > sim.player.maxHp * 0.08) joue(vie.el, 'choc');
    },
    image(sim: SimApi, dt: number) {
      const p = sim.player, st = sim.state;
      if (cls !== st.cls) { cls = st.cls; r0 = -1; const c = registry.data.classes[cls]; res.couleur(c.res.color); el.style.setProperty('--res2', c.res2?.color ?? '#c9963f'); el.style.setProperty('--res2v', mele(c.res2?.color ?? '#c9963f', '#ffffff', 0.5)); setIcon(image, 'classe/' + cls); }
      if (niv !== st.level) { niv = st.level; niveau.textContent = String(niv); }
      const pv = Math.ceil(p.hp), pm = Math.round(p.maxHp), r = Math.floor(p.res);
      if (pv !== pv0 || pm !== pm0) { pv0 = pv; pm0 = pm; texteVie = `${nombre(pv)} / ${nombre(pm)}`; }
      if (r !== r0) { r0 = r; texteRes = `${registry.data.classes[st.cls].res.name} ${r}`; }
      vie.met(p.hp / p.maxHp, texteVie, p.shield / p.maxHp); res.met(p.maxRes ? p.res / p.maxRes : 0, texteRes);
      end.met(p.stamina / p.stats.endurance);
      if (nres2 !== p.maxRes2) { nres2 = p.maxRes2; val2 = -1; crans.replaceChildren(...Array.from({ length: nres2 }, () => h('i'))); crans.classList.toggle('vide', !nres2); }
      const v2 = Math.floor(p.res2); if (v2 !== val2) { for (let i = 0; i < crans.children.length; i++) crans.children[i].classList.toggle('plein', i < v2); crans.classList.toggle('comble', v2 > 0 && v2 >= nres2); val2 = v2; }
      const x = st.level >= 30 ? 1 : st.xp / xpToNext(st.level); if (x !== xpv) { xpv = x; xp.met(x); }
      const b = p.hp < p.maxHp * 0.3 && !p.dead; if (b !== bas) { bas = b; el.classList.toggle('bas', b); }
      if (gainT > 0 && (gainT -= dt) <= 0) gain.classList.remove('vu');
      const c = p.cast, id = c?.ability.id ?? '';
      if (id !== incId) { incId = id; incante.classList.toggle('vu', !!c); if (c) incNom.textContent = c.ability.name; }
      if (c) { const q = (sim.time - c.start) / (c.end - c.start); inc.met(c.channel ? 1 - q : q); }
      sorts(sim); recharges();
      if ((tic += dt) > 0.12) { tic = 0; biens.met(p, sim.time); maux.met(p, sim.time); }
    } };
}
