// Atelier des icônes : toutes les clés de l'atlas à leur taille de jeu (54 px), rangées par famille.
// lab.html?m=icones[&f=sort,talent][&t=54][&noms=1]   |   &f=objets : teintes et bijoux uniques, &f=touches : boutons dans une phrase, &f=logo
import { hasIcon, icon, itemKey, keyGlyph, loadIcons, padGlyph } from '../ui/icons';
import { isArmorSlot, makeLook, modelOf, SET_SLOTS, setPiece, SETS } from '../data/items';
import { POWERS } from '../data/powers';
import type { School } from '../sim/types';

export default async (root: HTMLElement, q: URLSearchParams) => {
  await loadIcons();
  document.body.style.cssText = 'margin:0;background:#262a2e;overflow:auto;height:auto';
  root.style.cssText = 'position:static;padding:12px;color:#ece0c4;font:15px "Alegreya Sans",sans-serif';
  const t = +(q.get('t') ?? 54), noms = q.has('noms'), f = q.get('f') ?? 'sort';
  const bloc = (titre: string) => {
    const h = document.createElement('div'), g = document.createElement('div');
    h.textContent = titre; h.style.margin = '6px 0 4px'; g.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px'; root.append(h, g); return g;
  };
  const pose = (g: HTMLElement, cle: string, nom = cle, ecole?: School) => {
    const b = document.createElement('div'), i = icon(cle, ecole); b.title = nom; b.append(i);
    if (/^(manette|touche)/.test(cle)) i.style.height = t * 0.8 + 'px'; else i.style.width = i.style.height = t + 'px';
    if (noms) { b.style.cssText = `width:${t + 14}px;font-size:10px;text-align:center;overflow:hidden`; b.append(document.createElement('br'), nom.split('/').pop()!); }
    g.append(b);
  };
  if (f === 'logo') root.innerHTML = '<div style="background:linear-gradient(#0d1420,#3a2a1c 70%,#1b1510);padding:40px;text-align:center"><img src="assets/icones/logo.webp" width="900"></div>';
  else if (f === 'touches') {
    for (const [taille, fond] of [[15, '#262a2e'], [18, '#1b1510'], [28, '#5d6b4a']] as const) {
      const p = document.createElement('p'); p.style.cssText = `font-size:${taille}px;background:${fond};padding:10px;margin:0 0 8px;line-height:2.4`; root.append(p);
      const mots: (string | HTMLElement)[] = ['Roulade ', padGlyph('rond'), ' ou ', keyGlyph('Space'), '. Coup léger ', padGlyph('r1'), ' ou ', keyGlyph('Mouse0'), ', lourd ', padGlyph('r2'), ' ou ', keyGlyph('Mouse2'), '. Parler ', padGlyph('croix'), ' ou ', keyGlyph('KeyE'), '. Sorts ', keyGlyph('Digit1'), keyGlyph('Digit2'), keyGlyph('F10'), keyGlyph('ControlLeft', 'Ctrl'),
        ' Carte ', padGlyph('pave'), ' ', padGlyph('options'), ' ', keyGlyph('KeyM'), ' Viser ', padGlyph('stick_d'), padGlyph('r3'), ' ', padGlyph('haut'), padGlyph('carre'), padGlyph('triangle'), padGlyph('l1'), padGlyph('l2'), keyGlyph('ShiftLeft'), keyGlyph('Tab'), keyGlyph('Enter'), keyGlyph('ArrowUp')];
      p.append(...mots);
    }
  } else if (f === 'objets') {
    for (const s of SETS) { const g = bloc(s.name); for (const sl of SET_SLOTS) pose(g, itemKey({ look: makeLook(setPiece(s, sl, s.from).model, s.tint) })); }
    const g = bloc('Uniques'); for (const p of Object.values(POWERS)) if (!p.kind.weapon && !p.kind.armor) pose(g, itemKey({ look: makeLook(modelOf(p.slot, 25, 'legendaire', isArmorSlot(p.slot) ? { armor: 'plaques' } : p.kind).model, p.tint), power: p.id }), p.name);
    const h = bloc('Repli d’école'); for (const e of ['feu', 'givre', 'sang'] as School[]) pose(h, 'sort/inconnu', 'inconnu', e);
    const teints = [...root.querySelectorAll<HTMLElement>('[data-icone*="|"]')];
    if (hasIcon('sort/inconnu') || !teints.length || teints.some((e) => !e.style.backgroundImage.includes('blob:'))) throw new Error('teinte non appliquée ou clé inconnue acceptée');
  } else {
    const cles = Object.keys(await (await fetch('assets/icones/atlas.json')).json());
    for (const fam of f.split(',')) { const g = bloc(fam); for (const c of cles) if (c.startsWith(fam + '/')) pose(g, c); }
  }
  const plats = [...root.querySelectorAll<HTMLElement>('.icone')].filter((e) => e.getBoundingClientRect().width < 8).map((e) => e.dataset.icone);
  if (plats.length) throw new Error('icônes sans largeur : ' + plats);
  (window as unknown as { __ready: boolean }).__ready = true;
};
