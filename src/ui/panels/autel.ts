// Autels de voyage : la carte peinte des Marches et les autels reconnus.
import type { ZoneId } from '../../sim/types';
import type { Poi } from '../../world/types';
import { WORLD_SIZE } from '../../world/types';
import { icon } from '../icons';
import { h, infobulle, nombre } from '../widgets';
import { bulle, confirme, type Ctx, type Ouverture, type Vue } from './commun';

export const ZONES: Record<ZoneId, { nom: string; niveaux: string }> = {
  hautebrise: { nom: 'Hautebrise', niveaux: 'Capitale' }, valdore: { nom: 'Valdoré', niveaux: 'Niveaux 1 à 5' }, ambrelune: { nom: 'Bois d’Ambrelune', niveaux: 'Niveaux 5 à 10' }, fangebrume: { nom: 'Marais de Fangebrume', niveaux: 'Niveaux 10 à 15' },
  cendrecarlate: { nom: 'Dunes de Cendrécarlate', niveaux: 'Niveaux 15 à 20' }, givrefer: { nom: 'Cimes de Givrefer', niveaux: 'Niveaux 20 à 25' }, obsidienne: { nom: 'Désolation d’Obsidienne', niveaux: 'Niveaux 25 à 30' },
};
const part = (v: number) => `${((v / WORLD_SIZE + 0.5) * 100).toFixed(2)}%`;

export function autel(ctx: Ctx, o: Ouverture): Vue {
  const { sim } = ctx, p = sim.player.pos, liste = sim.world.pois.filter((q) => q.kind === 'autel'), connu = (q: Poi) => sim.state.waypoints.includes(q.id), ici = (q: Poi) => q.id === o.id;
  const loin = (q: Poi) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d < 950 ? `${nombre(Math.round(d / 10) * 10)} m` : `${nombre(Math.round(d / 100) / 10)} km`; };
  function part_(q: Poi) {
    if (ici(q)) return ctx.message('Vous y êtes déjà.', 'refus'); if (!connu(q)) return ctx.message('Trouvez d’abord cet autel et touchez-le.', 'refus');
    confirme(`Voyager vers ${q.name} ?`, [h('p', null, `${ZONES[q.zone].nom}, à ${loin(q)}. La pierre vous y dépose aussitôt.`)], 'Partir', () => { if (ctx.ordre({ t: 'voyager', poi: q.id }, 'voyage')) ctx.ferme(); });
  }
  const paires = liste.map((q, i) => {
    const m = h('button.repere', { type: 'button', tabIndex: -1, style: `left:${part(q.x)};top:${part(q.z)}`, 'aria-label': q.name, onclick: () => part_(q) }, icon(connu(q) ? 'zone/' + q.zone : 'ui/interrogation'));
    const b = h('button.ligne-autel', { type: 'button', onclick: () => part_(q) }, h('span.vignette-zone', null, icon('zone/' + q.zone)), h('span', null, h('b', null, connu(q) ? q.name : 'Autel inconnu'), h('span.doux', null, `${ZONES[q.zone].nom} · ${ZONES[q.zone].niveaux}`)), h('span.loin', null, ici(q) ? 'Vous êtes ici' : connu(q) ? loin(q) : 'À découvrir'));
    for (const x of [m, b]) { x.classList.toggle('inconnu', !connu(q)); x.classList.toggle('ici', ici(q)); for (const [ev, on] of [['mouseenter', true], ['focus', true], ['mouseleave', false], ['blur', false]] as const) x.addEventListener(ev, () => { m.classList.toggle('vise', on); b.classList.toggle('vise', on); }); }
    infobulle(m, () => bulle(connu(q) ? q.name : 'Autel inconnu', h('p.doux', null, `${ZONES[q.zone].nom} · ${ZONES[q.zone].niveaux}`), h('p.bulle-bloc', null, ici(q) ? 'Vous êtes ici.' : connu(q) ? `À ${loin(q)}. Choisissez-le pour partir.` : 'Une autre lanterne brûle quelque part par là.')));
    return { q, m, b, i };
  });
  const moi = h('span.moi', { style: `left:${part(p.x)};top:${part(p.z)};transform:translate(-50%,-50%) rotate(${(Math.PI - sim.player.yaw).toFixed(3)}rad)` }, icon('ui/joueur'));
  const el = h('div.autels', null, h('section.carte-voyage', null, h('div.carte-peinte', { style: 'background-image:url(assets/monde/carte.webp)' }, ...paires.map((x) => x.m), moi)),
    h('section.liste-autels', null, h('p', null, 'Sept autels, sept lanternes. Touchez-en un et il se souviendra de vous.'), ...paires.map((x) => x.b), h('p.doux', null, `${liste.filter(connu).length} reconnus sur ${liste.length}`)));
  return { el, premier: (paires.find((x) => connu(x.q) && !ici(x.q)) ?? paires[0])?.b, maj() {}, aide: [['valider', 'Voyager'], ['retour', 'Rester ici']] };
}
