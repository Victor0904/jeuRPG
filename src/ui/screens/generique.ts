// Générique : le contenu de CREDITS.md, plus les auteurs d'icônes demandés par la licence CC BY. Montré depuis le titre, les options et la fin.
import md from '../../../CREDITS.md?raw';
import { h } from '../widgets';
import { litCredits } from './credits';

const lien = (t: string) => { const m = /^(.*?)\s*\((https?:[^)]+)\)(.*)$/.exec(t); return m ? h('span', null, h('a', { href: m[2], target: '_blank', rel: 'noreferrer', tabIndex: -1 }, m[1]), m[3]) : t; };
export function vueGenerique(): HTMLElement {
  const el = h('div.generique'), T = [h('h2', null, 'Les Marches d’Ambrelune'), h('p.g-role', null, 'Un jeu original'), h('i.filet')];
  el.append(...T, ...litCredits(md).slice(1).filter((b) => !(b.k === 'texte' && /s[’']ajoute ici avec sa licence/.test(b.texte))).map((b) =>
    b.k === 'titre' ? h('h3', null, b.texte) : b.k === 'texte' ? h('p', null, lien(b.texte))
      : h('div.g-table', null, ...b.lignes.map((l) => h('div.g-ligne', null, h('p.g-role', null, (l[1] ?? '').replace(/^./, (c) => c.toUpperCase())), h('p.g-nom', null, lien(l[0])), h('p.g-licence', null, l.slice(2).join(' · ')))))));
  void fetch('assets/icones/credits.json').then((r) => r.json()).then((j: { source: string; licence: string; auteurs: Record<string, string[]> }) => {
    const nom = (a: string) => a.replace(/(^|-)([a-z])/g, (_, s: string, c: string) => (s ? ' ' : '') + c.toUpperCase());
    el.append(h('div.g-ligne', null, h('p.g-role', null, 'Symboles d’interface, redessinés et peints pour le jeu'), h('p.g-nom', null, h('a', { href: j.source, target: '_blank', rel: 'noreferrer', tabIndex: -1 }, 'game-icons.net'), ` : ${Object.keys(j.auteurs).map(nom).join(', ')}`), h('p.g-licence', null, j.licence)), h('p.g-merci', null, 'Merci d’avoir retenu leurs noms.'));
  }, () => {});
  // titres de musique un par un : la licence CC BY demande de citer chaque œuvre, son auteur et les modifications
  void fetch('assets/audio/credits.json').then((r) => r.json()).then((j: { musiques: Record<string, { titre: string; auteur: string; source: string }> }) => {
    const vus = new Map(Object.values(j.musiques).map((m) => [m.titre, m]));
    el.append(h('h3', null, 'Musiques'), h('p', null, h('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.fr', target: '_blank', rel: 'noreferrer', tabIndex: -1 }, 'CC BY 4.0'), '. Extraits, fondus, boucles et niveaux modifiés pour le jeu.'), h('div.g-table', null, ...[...vus.values()].map((m) => h('div.g-ligne', null, h('p.g-role', null, m.auteur), h('p.g-nom', null, h('a', { href: m.source, target: '_blank', rel: 'noreferrer', tabIndex: -1 }, m.titre))))));
  }, () => {});
  return el;
}
