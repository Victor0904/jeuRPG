// Création du personnage en deux temps : la voie (classe), puis l'apparence et le nom. Le héros est en 3D et en direct ; à défaut, l'emblème de sa classe.
import { CLASSES, texteSort } from '../../data/classes';
import { newState, type Creation } from '../../sim/progress';
import type { AbilityDef, AnimTag, ClassId, RaceId, Sex, Slot } from '../../sim/types';
import { lookJoueur, CHEVEUX, NB_BARBES, NB_COIFFURES, PEAUX, YEUX, type HeroLook } from '../../view/actors/garderobe';
import { icon } from '../icons';
import { son } from '../panels/commun';
import { fiche } from '../panels/logique';
import { aide, bouton, commandes, h, infobulle, onglets, ouvreCouche, panneau } from '../widgets';
import { emblemeClasse, IMAGES, ouvreEcran, sonorise, type Ecran } from './commun';
import type { VitrineHeros } from './heros3d';
import { DEPART, DIFFICULTE, nomAuHasard, nomClasse, PRESENTATION, RACES, refusNom } from './textes';

const PIECES: Slot[] = ['tete', 'epaules', 'torse', 'poignets', 'mains', 'ceinture', 'jambes', 'pieds'];
/** le geste qui présente chaque classe */
const GESTE: Record<ClassId, [AnimTag, number]> = { guerrier: ['cri', 1.5], voleur: ['attaque2', 0.7], magicien: ['lance_sort', 0.9], demoniste: ['invoque', 1.4], pretre: ['invoque', 1.5], sylvarque: ['arc_tire', 0.9], forgerune: ['frappe_sol', 1.2], chronolame: ['attaque3', 0.8] };
const COIFFURES = ['Crâne nu', 'Longs et libres', 'Deux chignons', 'Courts et rejetés', 'Ras', 'Crinière', 'Tirés en arrière', 'Couettes hautes', 'Houppe'].slice(0, NB_COIFFURES + 1), BARBES = ['Rasé de près', 'Barbe courte', 'Barbe pleine'].slice(0, NB_BARBES + 1);
const hasard = (n: number) => Math.floor(Math.random() * n);

export interface OptionsCreation { fait(c: Creation): void; retour(): void; /** repli forcé, sans 3D */ sans3d?: boolean }
export function creeCreation(racine: HTMLElement, o: OptionsCreation): Ecran {
  const c = structuredClone(DEPART);
  let maitre = false, etape: 'voie' | 'apparence' = 'voie', v: VitrineHeros | null = null, mort = false, tour = 0;
  const fondA = h('div.fond'), fondB = h('div.fond'), scene = h('div.creation-scene'), corps = h('div.creation-corps'), pied = h('div.creation-pied');
  const etapes = onglets([{ id: 'voie', texte: '1. La voie' }, { id: 'apparence', texte: '2. L’apparence' }], (id) => va(id as typeof etape));
  const el = sonorise(h('div.ui.ecran.creation', null, fondA, fondB, h('div.creation-ombre'), scene, h('header', null, h('h1', null, 'Nouveau personnage'), etapes), corps, pied));

  // ───────────── Héros
  function look(): HeroLook {
    const l = lookJoueur(newState({ ...c, name: 'x' }, 5));
    if (maitre) { const m = PRESENTATION[c.cls].maitre; l.pieces = {}; for (const s of PIECES) l.pieces[s] = { model: `${m.tissu}_${s}`, tint: m.teinte }; if (m.cape) l.pieces.cape = { model: m.cape, tint: m.teinte }; l.pieces.arme = { model: m.arme }; if (m.gauche) l.pieces.gauche = { model: m.gauche }; }
    if (etape === 'apparence') { delete l.pieces.tete; if (maitre) delete l.pieces.epaules; }
    return l;
  }
  const habille = async (geste = false) => { const n = ++tour; if (!v) return; await v.montre(look()); if (geste && n === tour) v.joue(...GESTE[c.cls]); };
  /** sans 3D, l'emblème de la classe ; en attendant le héros, seulement la lumière où il va paraître */
  const repli = () => { scene.dataset.repli = '1'; scene.replaceChildren(h('div.creation-repli', { style: `--classe:${CLASSES[c.cls].color}` }, icon('classe/' + c.cls))); };
  if (o.sans3d) repli(); else { scene.append(h('div.creation-attente')); void import('./heros3d').then((m) => m.prendVitrine()).then(async (x) => { if (mort) return x.dispose(); v = x; cadre(); await habille(); scene.append(x.el); scene.firstElementChild!.classList.add('sort'); if (etape === 'voie') v.joue(...GESTE[c.cls]); }).catch((e) => { console.warn('aperçu 3D indisponible', e); repli(); }); }
  const cadre = (visage = false) => { v?.place(etape === 'voie' ? 0.46 : 0.5); v?.zoome(visage ? 1 : 0); v?.degaine(etape === 'voie'); };
  function decor() { const k = PRESENTATION[c.cls].decor; if (fondA.dataset.k === k) return; fondB.style.backgroundImage = fondA.style.backgroundImage; fondB.style.transition = 'none'; fondB.style.opacity = '1'; void fondB.offsetWidth; fondB.style.transition = ''; fondB.style.opacity = '0'; fondA.dataset.k = k; fondA.style.backgroundImage = `url("${IMAGES[k]}")`; }

  // ───────────── Étape 1 : la voie
  const sort = (a: AbilityDef) => {
    const b = h('button.case.case-sort', { type: 'button', 'data-r': a === CLASSES[c.cls].ult ? 'legendaire' : 'laiton', 'aria-label': a.name }, icon(a.icon, a.school)), def = CLASSES[c.cls];
    infobulle(b, () => h('div.bulle-carte.f-bulle', { 'data-ecole': a.school }, h('div.bulle-tete', null, h('span.case.case-sort', { 'data-r': 'laiton' }, icon(a.icon, a.school)), h('div', null, h('h3', null, a.name), h('p', null, a === def.ult ? `Ultime · niveau ${a.level}` : `Niveau ${a.level}`))),
      h('dl.fiche', null, ...fiche(a, def).flatMap(([k, x]) => [h('dt', null, k), h('dd', null, x)])), h('p.bulle-bloc', null, texteSort(a))));
    b.addEventListener('click', () => v?.joue(a.anim, Math.max(0.7, (a.cast ?? 0) + a.lock)));
    return b;
  };
  function details(): HTMLElement {
    const k = CLASSES[c.cls], p = PRESENTATION[c.cls], pastilles = (n: number, sur: number) => h('span.pastilles', { role: 'img', 'aria-label': `${n} sur ${sur}` }, ...Array.from({ length: sur }, (_, i) => h('i', { className: i < n ? 'plein' : '' })));
    return panneau({ matiere: 'parchemin', classe: 'voie-details' }, h('h2', null, nomClasse(c.cls, c.sex, k.name)), h('p.voie-pitch', null, k.pitch), h('p.voie-lore', null, p.lore),
      h('div.voie-faits', null, h('span', null, 'Portée'), h('b', null, p.portee), h('span', null, 'Prise en main'), h('b', null, DIFFICULTE[p.difficulte], pastilles(p.difficulte, 3)), ...Object.entries(p.notes).flatMap(([n, x]) => [h('span', null, n), pastilles(x, 5)])),
      h('div.voie-res', null, h('i.goutte', { style: `--c:${k.res.color}` }), h('p', null, h('b', null, k.res.name), ` : ${p.ressource}`), k.res2 && h('i.goutte', { style: `--c:${k.res2.color}` }), k.res2 && h('p', null, h('b', null, k.res2.name), ` : ${p.ressource2}`)),
      h('h3', null, 'Façon de jouer'), h('ul.voie-jeu', null, ...p.jeu.map((x) => h('li', null, x))),
      h('h3', null, 'Capacités'), h('div.voie-sorts', null, ...[...k.abilities, k.ult].map(sort)));
  }
  function voie() {
    const cote = h('div.voie-cote', null, details());
    const choisit = (id: ClassId) => { if (id === c.cls) return; c.cls = id; for (const x of liste.children) x.setAttribute('aria-checked', String((x as HTMLElement).dataset.id === id)); cote.replaceChildren(details()); decor(); if (scene.dataset.repli) repli(); void habille(true); pousse(); };
    const liste = h('div.voie-liste', { role: 'radiogroup', 'aria-label': 'Classe' }, ...Object.values(CLASSES).map((k) => h('button.voie-choix', { type: 'button', role: 'radio', 'data-id': k.id, 'aria-checked': String(k.id === c.cls), style: `--classe:${k.color}`, onclick: () => choisit(k.id), onfocus: () => { if (commandes.appareil === 'manette' || document.documentElement.matches(':has(:focus-visible)')) choisit(k.id); } }, emblemeClasse(k.id), h('span', null, h('b', null, nomClasse(k.id, c.sex, k.name)), h('small', null, PRESENTATION[k.id].role)))));
    corps.replaceChildren(liste, cote);
    return liste.querySelector<HTMLElement>('[aria-checked=true]');
  }

  // ───────────── Étape 2 : l'apparence
  const segment = <T extends string>(titre: string, l: [T, string, string?][], lu: () => T, met: (x: T) => void) => { const g = h('div.segment', { role: 'radiogroup', 'aria-label': titre }, ...l.map(([id, texte, ic]) => h('button', { type: 'button', role: 'radio', 'data-id': id, 'aria-checked': String(id === lu()), onclick: () => { met(id); for (const x of g.children) x.setAttribute('aria-checked', String((x as HTMLElement).dataset.id === id)); } }, ic && icon(ic), texte))); return g; };
  const nuancier = (titre: string, l: string[], lu: () => string, met: (x: string, i: number) => void, visage = true) => { const g = h('div.nuancier', { role: 'radiogroup', 'aria-label': titre }, ...l.map((x, i) => h('button', { type: 'button', role: 'radio', style: `--c:${x}`, 'aria-label': `${titre} ${i + 1}`, 'aria-checked': String(x === lu()), onclick: (e: Event) => { met(x, i); for (const q of g.children) q.setAttribute('aria-checked', String(q === e.currentTarget)); cadre(visage); void habille(); } }))); return g; };
  function defileur(titre: string, noms: string[], lu: () => number, met: (n: number) => void) {
    const n = h('b'), dit = () => { n.textContent = noms[lu()]; }, va_ = (p: number) => { met((lu() + p + noms.length) % noms.length); dit(); cadre(true); void habille(); }; dit();
    return h('div.defileur', { role: 'group', 'aria-label': titre }, h('button', { type: 'button', 'aria-label': 'Précédent', onclick: () => va_(-1) }, icon('ui/precedent')), n, h('button', { type: 'button', 'aria-label': 'Suivant', onclick: () => va_(1) }, icon('ui/suivant')));
  }
  const champ = h('input.champ.nom-champ', { type: 'text', maxLength: 16, spellcheck: false, autocomplete: 'off', placeholder: 'Son nom', 'aria-label': 'Nom du personnage' }), raison = h('p.nom-raison', { role: 'status' });
  let monNom = false;
  champ.addEventListener('input', () => { monNom = true; c.name = champ.value; raison.textContent = champ.value ? refusNom(champ.value) ?? '' : ''; });
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') termine(); });
  champ.addEventListener('click', () => { if (commandes.appareil === 'manette') clavierManette(champ); });
  const nomme = (n: string) => { champ.value = c.name = n; raison.textContent = ''; };
  function apparence() {
    const L = c.look, ligne = (t: string, x: HTMLElement) => h('div.app-ligne', null, h('span', null, t), x), race = RACES[c.race];
    if (!champ.value) nomme(nomAuHasard(c.race, c.sex));
    const gauche = panneau({ matiere: 'cuir', fin: true, classe: 'app-panneau' },
      ligne('Peuple', segment<RaceId>('Peuple', (['humain', 'elfe', 'orque'] as const).map((r) => [r, RACES[r].nom[c.sex], 'race/' + r]), () => c.race, (r) => { c.race = r; neuf(); })),
      ligne('Sexe', segment<Sex>('Sexe', [['f', 'Femme'], ['m', 'Homme']], () => c.sex, (s) => { c.sex = s; if (s === 'f') L.beard = 0; neuf(); })),
      ligne('Peau', nuancier('Teint', PEAUX[c.race], () => PEAUX[c.race][L.skin], (_, i) => { L.skin = i; }, false)),
      ligne('Yeux', nuancier('Yeux', YEUX, () => L.eyes, (x) => { L.eyes = x; })),
      ligne('Coiffure', defileur('Coiffure', COIFFURES, () => L.hair, (n) => { L.hair = n; })),
      ligne('Cheveux', nuancier('Cheveux', CHEVEUX, () => L.hairColor, (x) => { L.hairColor = x; })),
      c.sex === 'm' && ligne('Barbe', defileur('Barbe', BARBES, () => L.beard ?? 0, (n) => { L.beard = n; })),
      h('div.app-hasard', null, bouton('Au hasard', melange, { icone: 'ui/aleatoire', cmd: 'action3' })));
    const droite = panneau({ matiere: 'parchemin', classe: 'app-nom' }, h('h3', null, 'Comment l’appelle-t-on ?'), h('div.nom-ligne', null, champ, h('button.puce', { type: 'button', 'aria-label': 'Un autre nom', onclick: () => { monNom = false; nomme(nomAuHasard(c.race, c.sex, champ.value)); } }, icon('ui/aleatoire'))), raison,
      h('p.app-resume', null, `${nomClasse(c.cls, c.sex, CLASSES[c.cls].name)} · ${race.nom[c.sex]}`), h('p', null, race.lore), h('p.app-note', null, 'Le peuple et le visage ne changent que l’allure et le regard des gens. Jamais les chiffres.'));
    corps.replaceChildren(gauche, h('div.voie-cote', null, droite));
    return gauche.querySelector<HTMLElement>('[aria-checked=true]');
  }
  /** peuple ou sexe changé : la palette de peau, les accords et le nom proposé suivent, le focus reste où il était */
  function neuf() { const id = (document.activeElement as HTMLElement | null)?.dataset.id; if (!monNom) nomme(nomAuHasard(c.race, c.sex)); apparence(); corps.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus({ preventScroll: true }); cadre(); void habille(); }
  function melange() { const L = c.look; L.skin = hasard(PEAUX[c.race].length); L.hair = 1 + hasard(NB_COIFFURES); L.hairColor = CHEVEUX[hasard(CHEVEUX.length)]; L.eyes = YEUX[hasard(YEUX.length)]; L.beard = c.sex === 'm' ? hasard(NB_BARBES + 1) : 0; son('tri'); const la = document.activeElement?.closest('.app-hasard'); apparence(); if (la) corps.querySelector<HTMLElement>('.app-hasard button')?.focus(); void habille(); }

  // ───────────── Pied, étapes, fin
  function pousse() {
    const tenue = bouton(maitre ? 'Tenue de départ' : 'Tenue de maître', () => { maitre = !maitre; pousse(); pied.querySelector<HTMLElement>('.tenue')?.focus({ preventScroll: true }); void habille(); if (maitre && etape === 'voie') v?.joue(...GESTE[c.cls]); }, { icone: 'ui/transmo', cmd: 'action2' }); tenue.classList.add('tenue');
    pied.replaceChildren(bouton(etape === 'voie' ? 'Menu principal' : 'Changer de voie', recule, { genre: 'pierre', cmd: 'retour' }), aide(...(etape === 'voie' ? ([['valider', 'Choisir']] as [never, string][]) : [])), h('span.creation-tourne', null, 'Tournez le héros à la souris ou au stick droit'), tenue,
      etape === 'voie' ? bouton('Choisir l’apparence', () => etapes.choisit('apparence'), { genre: 'cire' }) : bouton('Entrer dans les Marches', termine, { genre: 'cire' }));
  }
  const recule = () => { if (etape === 'apparence') etapes.choisit('voie'); else { ferme(); o.retour(); } };
  function va(e: typeof etape) { etape = e; el.dataset.etape = e; const p = e === 'voie' ? voie() : apparence(); pousse(); cadre(); void habille(); p?.focus({ preventScroll: true }); }
  function termine() { const non = refusNom(champ.value); if (non) { raison.textContent = non; son('refus'); champ.focus(); return; } c.name = champ.value.trim(); if (c.sex === 'f') c.look.beard = 0; v?.joue('joie', 1.2); son('entree'); ferme(); o.fait(structuredClone(c)); }
  const ferme = () => { mort = true; ecran.ferme(); setTimeout(() => v?.dispose(), 300); };
  decor(); etape = 'voie'; el.dataset.etape = 'voie'; const premier = voie(); pousse();
  const ecran = ouvreEcran(racine, el, { retour: recule, premier, boutons: { action2: () => pied.querySelector<HTMLElement>('.tenue')?.click(), action3: () => { if (etape === 'apparence') melange(); } } });
  return { el, ferme };
}

/** Clavier à l'écran pour la manette : croix écrit, carré efface, options ou « Fini » valide. */
export function clavierManette(champ: HTMLInputElement) {
  let maj = !champ.value; const ecrit = h('p.cm-texte');
  const pose = (x: string) => { champ.value = x.slice(0, champ.maxLength > 0 ? champ.maxLength : 99); champ.dispatchEvent(new Event('input')); maj = !champ.value || / $|-$/.test(champ.value); dessine(); };
  const dessine = () => { ecrit.textContent = champ.value || ' '; for (const b of grille.querySelectorAll<HTMLElement>('[data-l]')) b.textContent = maj ? b.dataset.l!.toUpperCase() : b.dataset.l!; };
  const grille = h('div.cm-grille', null, ...'abcdefghijklmnopqrstuvwxyzéèêëàâîïôûüç-’'.split('').map((l) => h('button', { type: 'button', 'data-l': l, onclick: () => pose(champ.value + (maj ? l.toUpperCase() : l)) }, l)));
  const efface = () => pose(champ.value.slice(0, -1)), fin = () => { rend(); voile.remove(); };
  const voile = h('div.ui.f-voile', null, panneau({ titre: 'Son nom', fin: true, classe: 'cm-panneau', pied: [bouton('Majuscule', () => { maj = !maj; dessine(); }, { genre: 'pierre' }), bouton('Espace', () => pose(champ.value + ' '), { genre: 'pierre' }), bouton('Effacer', efface, { genre: 'pierre', cmd: 'action2' }), bouton('Fini', fin, { genre: 'cire', cmd: 'retour' })] }, ecrit, grille));
  document.body.append(voile); dessine(); const rend = ouvreCouche(voile, { retour: fin, boutons: { action2: efface } });
}
