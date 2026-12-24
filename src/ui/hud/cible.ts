// En haut : cadre de la cible (verrouillée ou visée) et grande barre de boss avec phases, Rupture et incantation.
import { AFFIXES } from '../../data/affixes';
import { BOSSES } from '../../data/bosses';
import { registry, type SimApi } from '../../sim/api';
import { amenkhar } from '../../sim/boss/amenkhar';
import { fenrath } from '../../sim/boss/fenrath';
import { goulbrak } from '../../sim/boss/goulbrak';
import { grolk } from '../../sim/boss/grolk';
import { ignaroth } from '../../sim/boss/ignaroth';
import { kharzul } from '../../sim/boss/kharzul';
import { nymvara } from '../../sim/boss/nymvara';
import { ossevain } from '../../sim/boss/ossevain';
import { sylvain } from '../../sim/boss/sylvain';
import { tissombre } from '../../sim/boss/tissombre';
import { vulkhar } from '../../sim/boss/vulkhar';
import { ymirok } from '../../sim/boss/ymirok';
import type { Actor, SimEvent } from '../../sim/types';
import { icon, setIcon } from '../icons';
import { barre, h, nombre } from '../widgets';
import { joue, rangeeStatuts } from './console';

const FICHES = { grolk, ossevain, tissombre, sylvain, goulbrak, nymvara, kharzul, amenkhar, ymirok, fenrath, vulkhar, ignaroth } as Record<string, { phases: { at: number }[] }>;
/** parts de vie où commencent les phases 2, 3… */
export const seuils = (id: string) => FICHES[id]?.phases.slice(1).map((p) => p.at) ?? [];
const RANG = { normal: '', elite: 'Élite', rare: 'Rare', ultra: 'Ultra', boss: 'Boss' };

function cadre(boss: boolean) {
  const vie = barre(boss ? '#9c2119' : '#a8322a', { classe: boss ? 'hud-boss-vie' : 'hud-cible-vie', encoches: !boss }), rup = barre('#d98a2b', { fine: true, trace: false, classe: 'hud-rupture' }), inc = barre('#8fa0ab', { trace: false, encoches: false, classe: 'hud-inc' });
  const nom = h('h2'), sous = h('p'), niveau = h('b'), rang = h('span.icone'), incNom = h('span'), appel = h('em', null, 'Interrompez !'), incante = h('div.hud-incante', null, incNom, appel, inc.el), etat = h('span.hud-rompu', null, 'Garde brisée : frappez !'), affixes = h('div.hud-affixes'), marques = h('div.hud-phases');
  const st = rangeeStatuts(boss ? 10 : 8, (s) => s.def.id !== 'rompu');
  const el = h(boss ? 'div.hud-boss' : 'div.hud-cible', null, h('div.hud-c-tete', null, !boss && h('div.hud-c-rang', null, rang, niveau), h('div.hud-c-noms', null, nom, sous), affixes), vie.el, boss && marques, rup.el, etat, incante, st.el);
  let id = 0, sort = '', rompu = false, tic = 1, montre = false, passees = -1, valeur = -1, texte = '', points: number[] = [];
  rup.el.append(icon('ui/rupture'));
  return { el,
    met(a: Actor | null, sim: SimApi, dt: number, titre?: string) {
      const oui = !!a; if (oui !== montre) { montre = oui; el.classList.toggle('vu', oui); if (!oui) id = 0; }
      if (!a) return;
      if (a.id !== id) {
        id = a.id; tic = 1; passees = valeur = -1; vie.met(0); el.dataset.rang = a.faction === 'heros' ? 'allie' : a.rank;
        nom.textContent = a.name; sous.textContent = titre ?? ([RANG[a.rank], ...(a.affixes.length ? a.affixes.map((x) => AFFIXES[x]?.name ?? x) : [registry.data.monsters[a.defId]?.name])].filter((x) => x && x !== a.name).join(' · ')); niveau.textContent = String(a.level); rang.hidden = a.rank === 'normal'; if (!rang.hidden) setIcon(rang, 'rang/' + a.rank);   // un simple loup n'a droit qu'à un écu
        const e = a.level - sim.state.level; niveau.dataset.ecart = e > 3 ? 'fort' : e > 0 ? 'dur' : e < -4 ? 'facile' : '';
        affixes.replaceChildren(...a.affixes.map((x) => icon('affixe/' + x)));
        points = boss ? seuils(a.defId) : []; marques.replaceChildren(...points.map((p) => h('i', { style: `left:${p * 100}%` })));
        rup.el.hidden = !a.maxRupture;
      }
      const part = a.hp / a.maxHp, n = points.filter((p) => part <= p).length;
      if (n !== passees) { passees = n; [...marques.children].forEach((m, i) => m.classList.toggle('passee', i < n)); }
      const v = boss ? Math.ceil(part * 100) : Math.ceil(a.hp);
      if (v !== valeur) { valeur = v; texte = boss ? `${v} %` : `${nombre(v)} / ${nombre(Math.round(a.maxHp))}`; }
      vie.met(part, texte, a.shield / a.maxHp);
      const r = a.rompuUntil > sim.time; if (r !== rompu) { rompu = r; el.classList.toggle('rompu', r); rup.couleur(r ? '#ffd46b' : '#d98a2b'); }
      if (a.maxRupture) rup.met(r ? (a.rompuUntil - sim.time) / 6 : a.rupture / a.maxRupture);
      const c = a.cast, s = c?.ability.id ?? '';
      if (s !== sort) { sort = s; incante.classList.toggle('vu', !!c); if (c) { incNom.textContent = c.ability.name; const k = !!c.ability.tags?.includes('interruptible'); incante.classList.toggle('coupe', k); inc.couleur(k ? '#e0b040' : '#8fa0ab'); } }
      if (c) { const q = (sim.time - c.start) / (c.end - c.start); inc.met(c.channel ? 1 - q : q); }
      if ((tic += dt) > 0.15) { tic = 0; st.met(a, sim.time); }
    } };
}

export function creeCible() {
  const boss = cadre(true), cible = cadre(false), el = h('div.hud-haut', null, boss.el, cible.el);
  let bossId = 0, garde = 0, vue = 0, reste = 0;
  return { el, boss: () => bossId,
    evenement(e: SimEvent, sim: SimApi) {
      if (e.t === 'boss_debut') bossId = e.id;
      else if (e.t === 'boss_fin' && e.id === bossId) garde = 1.6;
      else if (e.t === 'phase' && e.id === bossId) joue(boss.el, 'niveau');
      else if (e.t === 'rompu') { if (e.id === bossId) joue(boss.el, 'choc'); else if (e.id === vue) joue(cible.el, 'choc'); }
      else if (e.t === 'espace') bossId = 0;
      else if (e.t === 'disparait' && e.id === bossId && !sim.actors.has(e.id)) bossId = 0;
    },
    image(sim: SimApi, dt: number) {
      const b = bossId ? sim.actors.get(bossId) : undefined;
      if (garde > 0 && (garde -= dt) <= 0) bossId = 0;
      boss.met(b && !(b.dead && garde <= 0) ? b : null, sim, dt, b ? BOSSES[b.defId]?.titre : undefined);
      // la cible visée automatiquement reste affichée une seconde après coup, pour ne pas clignoter
      const id = sim.lockId || sim.softTargetId, a = sim.actors.get(id);
      if (a && !a.dead && a.kind !== 'boss' && (sim.lockId || a.combatUntil > sim.time || a.rank !== 'normal' || a.hp < a.maxHp)) { vue = id; reste = 1; } else if ((reste -= dt) <= 0) vue = 0;
      const v = sim.actors.get(vue); cible.met(v ?? null, sim, dt);
      el.classList.toggle('duo', !!b);
    } };
}
