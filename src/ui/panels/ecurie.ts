// L'écurie : chevaux et dragons, ceux qu'on a, ceux qui restent à gagner, et celui qu'on selle.
import { BOSSES } from '../../data/bosses';
import { icon } from '../icons';
import { bouton, h, or } from '../widgets';
import { confirme, puce, type Ctx, type Ouverture, type Vue } from './commun';
import { manqueMonture, MONTURES, type Monture } from './ordres';

export function ecurie(ctx: Ctx, _o: Ouverture): Vue {
  const { sim } = ctx, st = () => sim.state, a = (m: Monture) => st().mounts.looks.includes(m.id), selle = (m: Monture) => st().mounts[m.genre] === m.id;
  let choix = MONTURES.find((m) => selle(m) && m.genre === (st().stats.monture === 1 ? 'cheval' : 'dragon')) ?? MONTURES.find(selle) ?? MONTURES[0], vue = '';
  const cartes = new Map<string, HTMLButtonElement>(), fiche = h('div.monture-fiche'), scene = h('div.cadre-heros.large');
  const carte = (m: Monture) => { const b = h('button.monture', { type: 'button', onclick: () => { choisit(m); ctx.son('clic'); }, ondblclick: agit }, h('span.pastille', { 'data-m': m.id }), h('span.monture-nom', null, h('b', null, m.nom), h('span'))); b.addEventListener('focus', () => choisit(m)); cartes.set(m.id, b); return b; };
  function choisit(m: Monture) { if (choix === m) return; choix = m; maj(); }
  function agit() {
    const m = choix; if (selle(m)) return ctx.message('Déjà sellée.', 'refus');
    if (a(m)) { if (ctx.ordre({ t: 'monture_look', mount: m.genre, look: m.id }, 'monture')) ctx.message(`${m.nom} vous attend.`, 'succes'); return; }
    const non = manqueMonture(st(), m); if (non) return ctx.message(non, 'refus');
    const prend = () => { if (ctx.ordre({ t: 'monture_prend', look: m.id }, 'monture')) ctx.message(`${m.nom} rejoint votre écurie.`, 'succes'); };
    if (m.prix) confirme('Acheter cette monture ?', [h('p', null, h('b', null, m.nom), ' contre ', or(m.prix), '.')], 'Acheter', prend); else prend();
  }
  async function montre() {
    if (vue === choix.id) return; vue = choix.id; const m = choix, t = ctx.theatre; scene.dataset.m = m.id; scene.classList.toggle('ombre', !a(m)); scene.classList.add('attend');
    const vu = t ? await t.montreBete(m.id, undefined, 2.5) : false; if (choix !== m) return;
    scene.classList.remove('attend'); scene.replaceChildren(vu ? t!.canvas : h('div.repli', null, h('span.pastille.grande', { 'data-m': m.id }), icon('ui/' + (m.genre === 'cheval' ? 'cheval' : 'dragon'))));
  }
  function maj() {
    for (const m of MONTURES) { const b = cartes.get(m.id)!; b.classList.toggle('choisi', m === choix); b.classList.toggle('manque', !a(m)); b.classList.toggle('sellee', selle(m)); b.querySelector('.monture-nom > span')!.textContent = selle(m) ? 'Sellée' : a(m) ? 'À l’écurie' : m.quete ? 'Quête' : m.prix ? 'À vendre' : 'Boss héroïque'; }
    const m = choix, non = a(m) ? null : manqueMonture(st(), m), boss = m.boss && BOSSES[m.boss];
    fiche.replaceChildren(h('div', null, h('h3', null, m.nom), h('p.doux', null, m.desc), h('p.monture-allure', null, m.genre === 'cheval' ? 'Trot 12 m/s, galop 16 m/s. Saute les haies et tient les virages.' : 'Vol 42 m/s, piqué jusqu’à 65 m/s. Remonter coûte de la vitesse.'),
      !a(m) && h('p', { className: non ? 'moins' : 'plus' }, boss ? `${boss.name}, ${boss.titre.replace(/^./, (x) => x.toLowerCase())}, vaincu en mode héroïque.` : non ?? `À vous pour ${m.prix} or.`)),
      bouton(a(m) ? (selle(m) ? 'Sellée' : 'Seller') : m.prix ? h('span', null, 'Acheter ', or(m.prix)) : 'Réclamer', agit, { genre: 'cire', non: selle(m) ? 'C’est déjà votre monture.' : a(m) ? undefined : non ?? undefined }));
    void montre();
  }
  const groupe = (g: 'cheval' | 'dragon', titre: string) => [h('h3', null, icon('ui/' + g), titre), h('div.montures', null, ...MONTURES.filter((m) => m.genre === g).map(carte))];
  const t = ctx.theatre, el = h('div.ecurie', null, h('section.monture-scene', null, scene, t && h('div.puces.vue-heros', null, puce('ui/precedent', 'Tourner à gauche', () => t.tourne(-0.8)), puce('ui/suivant', 'Tourner à droite', () => t.tourne(0.8))), fiche), h('section.monture-liste', null, ...groupe('cheval', 'Chevaux'), ...groupe('dragon', 'Dragons')));
  maj();
  return { el, premier: cartes.get(choix.id), maj, boutons: { action2: agit }, image: (dt) => ctx.theatre?.image(dt), aide: [['valider', 'Regarder'], ['action2', 'Seller, acheter'], ['retour', 'Partir']] };
}
