// Options : image, caméra, clavier, manette, son, interface, confort. Chaque réglage agit tout de suite et s'explique dans la marge.
import { Entrees } from '../../input/index';
import { CASES, CURSEURS, NOMS, type Appareil, type Commande, type Profil } from '../../input/reglages';
import { keyGlyph, padGlyph } from '../icons';
import { confirme, son } from '../panels/commun';
import { commandes, h, onglets, ouvreCouche } from '../widgets';
import { apresOnglet, fenetre, fondImage, type Ecran } from './commun';
import { BORNES, ORIGINE, regle, reglages, surReglages, type Reglages } from './reglages';

type Page = 'image' | 'camera' | 'clavier' | 'manette' | 'son' | 'interface' | 'confort';
type Nombres = { [K in keyof Reglages]: Reglages[K] extends number ? K : never }[keyof Reglages];
type Oui = { [K in keyof Reglages]: Reglages[K] extends boolean ? K : never }[keyof Reglages];
const pour100 = (v: number) => `${Math.round(v * 100)} %`, dec = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const GROUPES: [string, Commande[]][] = [['Se déplacer', ['avant', 'arriere', 'gauche', 'droite', 'sprint', 'saut', 'descendre', 'monture']], ['Se battre', ['leger', 'lourd', 'art', 'roulade', 'dash', 's1', 's2', 's3', 's4', 'ult', 'potion', 'verrou', 'cibleG', 'cibleD']], ['Le reste', ['interagir', 'epaule', 'personnage', 'talents', 'grimoire', 'quetes', 'carte', 'codex']]];

/** paysage de la marge quand le réglage n'a pas d'aperçu à lui */
const FONDS: Record<Page, string> = { image: 'valdore', camera: 'givrefer', clavier: 'hautebrise', manette: 'cendrecarlate', son: 'aube', interface: 'fangebrume', confort: 'obsidienne' };

export function creeOptions(racine: HTMLElement, profil: Profil, o: { /** absent (écran titre) : les options écoutent seules le clavier et la manette */ entrees?: Entrees | null; fermee?: () => void } = {}): Ecran {
  const liste = h('div.op-liste.defile'), marge = h('aside.op-marge'), corps = h('div.op', null, liste, marge); let page: Page = 'image', minuterie = 0;
  const seules = o.entrees ? null : new Entrees(profil), debranche = seules?.branche(corps), entrees = o.entrees ?? seules!; if (seules) seules.contexte = 'menu';

  // ───────────── Rangées
  type Apercu = () => Node;
  function explique(nom: string, aide: string, apercu?: Apercu) { if (marge.dataset.n === nom) return; marge.dataset.n = nom; marge.replaceChildren(h('h3', null, nom), h('p', null, aide), (apercu ?? vignette(FONDS[page]))()); }
  function rangee(nom: string, aide: string, ctrl: HTMLElement, apercu?: Apercu) { const el = h('div.op-rang', null, h('span.op-nom', null, nom), ctrl), f = () => explique(nom, aide, apercu); el.addEventListener('pointerenter', f); el.addEventListener('focusin', f); return el; }
  function curseur(nom: string, aide: string, v: { min: number; max: number; pas: number }, lit: () => number, met: (n: number) => void, dit: (n: number) => string, apercu?: Apercu) {
    const val = h('b.op-val', null, dit(lit())), i = h('input', { type: 'range', min: String(v.min), max: String(v.max), step: String(v.pas), 'aria-label': nom }) as HTMLInputElement; i.value = String(lit()); i.setAttribute('aria-valuetext', dit(lit()));
    const peint = () => i.style.setProperty('--part', `${((+i.value - v.min) / (v.max - v.min)) * 100}%`); peint(); i.addEventListener('input', () => { met(+i.value); val.textContent = dit(+i.value); i.setAttribute('aria-valuetext', dit(+i.value)); peint(); }); return rangee(nom, aide, h('div.op-curseur', null, i, val), apercu);
  }
  function choix<T extends string>(nom: string, aide: string, l: [T, string][], lit: () => T, met: (v: T) => void, apercu?: Apercu) {
    const b = l.map(([id, t]) => h('button.op-choix', { type: 'button', role: 'radio', 'aria-checked': String(id === lit()), onclick: () => { met(id); b.forEach((x, i) => x.setAttribute('aria-checked', String(l[i][0] === id))); } }, t)); return rangee(nom, aide, h('div.op-segments', { role: 'radiogroup', 'aria-label': nom }, ...b), apercu);
  }
  function coche(nom: string, aide: string, lit: () => boolean, met: (v: boolean) => void, apercu?: Apercu) { const i = h('input', { type: 'checkbox', 'aria-label': nom }) as HTMLInputElement; i.checked = lit(); const t = h('b.op-val', null, lit() ? 'Oui' : 'Non'); i.addEventListener('change', () => { met(i.checked); t.textContent = i.checked ? 'Oui' : 'Non'; son('clic'); }); return rangee(nom, aide, h('label.op-coche', null, i, t), apercu); }
  const N = (k: Nombres, nom: string, aide: string, apercu?: Apercu) => { const [min, max, pas] = BORNES[k] ?? [0, 1, 0.05]; return curseur(nom, aide, { min, max, pas }, () => reglages[k], (v) => { if (k !== 'echelle') return regle({ [k]: v }); clearTimeout(minuterie); minuterie = window.setTimeout(() => regle({ echelle: v }), 350); }, pour100, apercu); };
  const O = (k: Oui, nom: string, aide: string, apercu?: Apercu) => coche(nom, aide, () => reglages[k], (v) => regle({ [k]: v }), apercu);
  const C = (k: keyof typeof CURSEURS, aide: string, dit: (n: number) => string = dec) => curseur(CURSEURS[k].nom.replace(/ \(.*/, ''), aide, CURSEURS[k], () => profil.reglages[k], (v) => { profil.reglages[k] = v; profil.sauve(); }, dit);
  const K = (k: keyof typeof CASES, aide: string) => coche(CASES[k].nom, aide, () => profil.reglages[k], (v) => { profil.reglages[k] = v; profil.sauve(); });
  const titre = (t: string) => h('h4', null, t);

  // ───────────── Aperçus dans la marge
  const vignette = (cle: string): Apercu => () => h('div.op-vignette', { style: fondImage(cle) });
  const lumiere: Apercu = () => { const d = h('div.op-vignette', { style: fondImage('crypte') }), fin = surReglages((r) => { if (!d.isConnected && d.dataset.vu) return fin?.(); d.dataset.vu = '1'; d.style.filter = `brightness(${r.luminosite})`; }); return d; };
  const teintes: Apercu = () => h('div.op-teintes', null, h('div.op-vignette', { style: fondImage('ambrelune') + ';filter:url(#filtre-daltonisme)' }), ...([['esquive', 'Esquivez'], ['parade', 'Parez'], ['refuge', 'Abritez-vous'], ['allie', 'Restez dedans']] as const).map(([k, t]) => h('span', null, h('i', { 'data-t': k }), t)), ...([['inhabituel', 'Inhabituel'], ['rare', 'Rare'], ['epique', 'Épique'], ['legendaire', 'Légendaire']] as const).map(([k, t]) => h('span', null, h('i', { 'data-q': k }), t)));
  const parole: Apercu = () => { const p = h('p', null, h('b', null, 'Sire Ossevain '), 'Qui marche sur mes morts ?'), d = h('div.op-parole', null, p), fin = surReglages((r) => { if (!d.isConnected && d.dataset.vu) return fin?.(); d.dataset.vu = '1'; p.style.fontSize = `${1.375 * r.tailleSousTitres}rem`; p.style.opacity = r.sousTitres ? '1' : '.3'; }); return d; };
  const coups: Apercu = () => h('div.op-coups', null, h('i', null, '128'), h('i.crit', null, '342'), h('i.soin', null, '+86'));

  // ───────────── Touches
  const glyphes = (a: Appareil, accord: string[]) => accord.map((c) => (a === 'manette' ? padGlyph(c) : keyGlyph(c, commandes.lettre(c))));
  function touches(a: Appareil) {
    return GROUPES.flatMap(([t, l]) => [titre(t), ...l.filter((c) => a === 'clavier' || !['avant', 'arriere', 'gauche', 'droite', 'talents', 'grimoire', 'quetes', 'codex'].includes(c)).map((c) => {
      const b = h('button.op-touche', { type: 'button', 'data-cmd-id': c, 'aria-label': `${NOMS[c]} : changer la touche`, onclick: () => void change(a, c) }), dessine = () => b.replaceChildren(...(profil[a][c].length ? profil[a][c].flatMap((x, i) => [i ? h('small', null, 'ou') : '', h('span.glyphes', null, ...glyphes(a, x))]) : [h('em', null, 'Aucune')])); dessine();
      return rangee(NOMS[c]!, a === 'clavier' ? 'Validez, puis appuyez sur la nouvelle touche ou le nouveau bouton de souris. Si elle servait ailleurs, les deux commandes échangent leurs touches.' : 'Validez, puis appuyez sur le nouveau bouton. En gardant L2 enfoncé, vous créez une combinaison.', b);
    })]);
  }
  async function change(a: Appareil, c: Commande) {
    if (entrees.enEcoute) return;
    const voile = h('div.op-ecoute', { tabIndex: 0, role: 'alertdialog', 'aria-label': `Nouvelle touche pour ${NOMS[c]}` }, h('div', null, h('p', null, a === 'clavier' ? 'Appuyez sur la touche voulue' : 'Appuyez sur le bouton voulu'), h('h3', null, NOMS[c]!), h('p.doux', null, a === 'clavier' ? 'Échap pour garder l’ancienne' : 'Options pour garder l’ancien, L2 maintenu pour une combinaison'))); ecran.el.append(voile);
    const rend = ouvreCouche(voile, { premier: voile }), tenus = () => Array.from(navigator.getGamepads?.() ?? []).some((g) => g?.buttons.some((b) => b.pressed));
    do await new Promise((ok) => setTimeout(ok, 30)); while (tenus());                                       // le bouton qui vient de valider ne doit pas être pris pour la réponse
    const accord = await entrees.ecoute(a); await new Promise((ok) => setTimeout(ok, 140)); rend(); voile.remove();
    if (accord) { const gene = profil.affecte(a, c, accord), reste = gene && profil[a][gene].length; son('pose'); affiche(); message(gene ? (reste ? `« ${NOMS[gene]} » prend l’ancienne touche` : `« ${NOMS[gene]} » n’a plus de touche`) : 'C’est noté', !!gene && !reste); } else son('refus');
    const b = liste.querySelector<HTMLElement>(`[data-cmd-id="${c}"]`); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' });
  }
  const mot = h('p.f-message', { role: 'status' }); let eff = 0; const message = (t: string, mal = false) => { mot.textContent = t; mot.className = 'f-message visible ' + (mal ? 'refus' : 'succes'); clearTimeout(eff); eff = window.setTimeout(() => mot.classList.remove('visible'), 3200); };

  // ───────────── Pages
  const MIENS: Partial<Record<Page, (keyof Reglages)[]>> = { image: ['qualite', 'dynamique', 'resolution', 'luminosite'], son: ['volGeneral', 'volMusique', 'volEffets', 'volAmbiance', 'volVoix', 'volInterface', 'muetHorsJeu'], interface: ['echelle', 'chiffres', 'reticule', 'boussole', 'miniCarte', 'suivi', 'barresMonstres', 'tutoriel', 'sousTitres', 'tailleSousTitres'], confort: ['daltonisme', 'forceDaltonisme'] };
  const SIENS: Partial<Record<Page, string[]>> = { camera: ['champ', 'distance', 'epaule', 'recentrage'], clavier: ['souris', 'inverseSouris'], manette: ['manette', 'vertical', 'inverseManette', 'zoneMorte', 'assistance', 'vibrations'], confort: ['mouvement'] };
  const PAGES: Record<Page, () => HTMLElement[]> = {
    image: () => [
      choix('Qualité', 'Automatique mesure votre carte graphique et choisit pour tenir 60 images par seconde. Plus haut : ombres plus fines, herbe plus dense, plus loin.', [['auto', 'Automatique'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute'], ['ultra', 'Ultra']], () => reglages.qualite, (v) => regle({ qualite: v })),
      coche('Résolution dynamique', 'La finesse de l’image baisse un instant quand le combat s’anime, pour que le mouvement reste fluide.', () => reglages.dynamique, (v) => { regle({ dynamique: v }); fixe.classList.toggle('eteint', v); }), fixe,
      N('luminosite', 'Luminosité', 'Réglez jusqu’à distinguer la grille du fond sans que les bougies deviennent blanches.', lumiere),
      coche('Plein écran', 'Échap ouvre alors le menu au lieu de quitter le plein écran (Chrome et Edge).', () => !!document.fullscreenElement, (v) => void entrees.pleinEcran(v).catch(() => message('Le navigateur a refusé le plein écran', true)))],
    camera: () => [
      C('champ', 'Plus large : vous voyez venir les ennemis de côté, qui paraissent plus petits. Au-dessus de 65, les bords s’étirent.', (v) => `${v}°`), C('distance', 'La molette la change aussi en jeu.', (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 1 })} m`),
      choix('Épaule', 'De quel côté du héros se place la caméra. La touche Changer d’épaule fait la bascule en jeu.', [['1', 'Droite'], ['-1', 'Gauche']], () => String(profil.reglages.epaule) as '1' | '-1', (v) => { profil.reglages.epaule = +v as 1 | -1; profil.sauve(); }), K('recentrage', 'Quand vous courez sans toucher à la vue, elle revient doucement derrière vous.')],
    clavier: () => [titre('Souris'), C('souris', 'Plus haut : la vue tourne plus vite pour le même geste.'), K('inverseSouris', 'Pousser la souris vers l’avant fait regarder en bas.'), ...touches('clavier')],
    manette: () => [titre('Sticks et vibrations'), C('manette', 'Vitesse de la vue quand le stick droit est à fond.'), C('vertical', 'Vitesse vers le haut et le bas par rapport aux côtés. Vaut aussi pour la souris.'), K('inverseManette', 'Pousser le stick vers l’avant fait regarder en bas.'), C('zoneMorte', 'Part du stick ignorée autour du centre. Montez-la si la vue dérive toute seule.', pour100), C('assistance', 'Freine la vue quand elle passe sur un ennemi. Zéro : aucune aide.', pour100), C('vibrations', 'Force des moteurs. Zéro : aucune vibration.', pour100), ...touches('manette')],
    son: () => [N('volGeneral', 'Volume général', 'Tout le son du jeu.'), N('volMusique', 'Musique', 'Les thèmes des contrées et des combats.'), N('volEffets', 'Combat', 'Les coups, les sorts, les monstres.'), N('volAmbiance', 'Ambiance', 'Le vent, la pluie, les oiseaux, les tavernes.'), N('volVoix', 'Voix', 'Les cris des boss et des héros.'), N('volInterface', 'Interface', 'Les pages, les boutons, le marteau.'), O('muetHorsJeu', 'Couper le son hors de la fenêtre', 'Le jeu se tait quand vous passez à une autre fenêtre.')],
    interface: () => [N('echelle', 'Taille de l’interface', 'Textes, barres et fenêtres grandissent ensemble.'), O('chiffres', 'Chiffres de combat', 'Les dégâts et les soins s’affichent au-dessus des combattants.', coups), choix('Barres de vie des monstres', 'En combat : seulement ceux qui se battent ou sont blessés.', [['toutes', 'Toutes'], ['combat', 'En combat'], ['aucune', 'Aucune']], () => reglages.barresMonstres, (v) => regle({ barresMonstres: v })), O('reticule', 'Réticule', 'Le point de visée au centre de l’écran.'), O('boussole', 'Boussole', 'Le ruban du haut : points cardinaux, quêtes, autels.'), O('miniCarte', 'Mini-carte', 'Le cadran en haut à droite.'), O('suivi', 'Suivi de quête', 'Les objectifs de la quête suivie, sous la mini-carte.'), O('tutoriel', 'Conseils', 'De courts rappels de commandes, la première fois qu’ils servent.'), O('sousTitres', 'Sous-titres', 'Les paroles des boss et du narrateur, en bas de l’écran.', parole), N('tailleSousTitres', 'Taille des sous-titres', 'S’ajoute à la taille de l’interface.', parole)],
    confort: () => [
      choix('Couleurs adaptées', 'Décale les teintes que votre œil confond. Protanopie et deutéranopie : rouge et vert. Tritanopie : bleu et jaune.', [['aucun', 'Aucune'], ['protan', 'Protanopie'], ['deutan', 'Deutéranopie'], ['tritan', 'Tritanopie']], () => reglages.daltonisme, (v) => { regle({ daltonisme: v }); force.classList.toggle('eteint', v === 'aucun'); }, teintes), force,
      C('mouvement', 'Secousses, zooms d’impact et inclinaison en vol. Zéro : la caméra reste stable, contre le mal des transports.', pour100)],
  };
  let fixe: HTMLElement, force: HTMLElement;
  function affiche() {
    fixe = N('resolution', 'Finesse de l’image', 'Quand la résolution dynamique est coupée. En dessous de 70 %, les contours deviennent flous.'); fixe.classList.toggle('eteint', reglages.dynamique);
    force = N('forceDaltonisme', 'Force de la correction', 'Baissez-la si les couleurs vous paraissent criardes.', teintes); force.classList.toggle('eteint', reglages.daltonisme === 'aucun');
    const y = corps.dataset.page === page ? liste.scrollTop : 0; corps.dataset.page = page; delete marge.dataset.n; const l = PAGES[page](); liste.replaceChildren(...l); liste.scrollTop = y; l.find((x) => x.classList.contains('op-rang'))?.dispatchEvent(new Event('pointerenter')); return liste.querySelector<HTMLElement>('input, button');
  }
  const origine = () => confirme('Remettre cette page à neuf ?', [h('p', null, page === 'clavier' || page === 'manette' ? 'Les réglages et toutes les touches de cette page reprennent leur valeur d’origine.' : 'Les réglages de cette page reprennent leur valeur d’origine.')], 'Rétablir', () => {
    regle(Object.fromEntries((MIENS[page] ?? []).map((k) => [k, ORIGINE[k]]))); const D: Record<string, unknown> = { ...Object.fromEntries([...Object.entries(CURSEURS), ...Object.entries(CASES)].map(([k, f]) => [k, f.def])), epaule: 1 }; for (const k of SIENS[page] ?? []) (profil.reglages as Record<string, unknown>)[k] = D[k]; profil.sauve();
    if (page === 'clavier' || page === 'manette') profil.touchesOrigine(page); affiche()?.focus({ preventScroll: true }); message('Page remise à neuf');
  });
  const tabs = onglets([{ id: 'image', texte: 'Image' }, { id: 'camera', texte: 'Caméra' }, { id: 'clavier', texte: 'Clavier' }, { id: 'manette', texte: 'Manette' }, { id: 'son', texte: 'Son' }, { id: 'interface', texte: 'Interface' }, { id: 'confort', texte: 'Confort' }], (id) => { page = id as Page; son('onglet'); const c = affiche(); apresOnglet(() => c); }, page), premier = affiche();
  const ecran: Ecran = fenetre(racine, { titre: 'Options', tete: tabs, corps: h('div.f-corps', null, corps), premier, retour: () => { if (!entrees.enEcoute) ecran.ferme(); }, aide: [['valider', 'Changer'], ['ongletG', ''], ['ongletD', 'Pages'], ['action3', 'Rétablir la page'], ['retour', 'Fermer']], boutons: { action3: origine }, fin: () => { debranche?.(); o.fermee?.(); } });
  ecran.el.classList.add('options'); ecran.el.querySelector('.f-pied')!.append(mot); return ecran;
}
