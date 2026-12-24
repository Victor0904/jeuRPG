// Affixes des élites, rares et Ultras. Aucun n'est un simple bonus : chacun change la façon d'aborder le combat.
// Ce que le contrat sait dire (statut, effets de touche, action à la mort, action régulière) est écrit ici ;
// ce qui demande du code (téléportation, double, garde orientée…) est dans src/sim/ai/affixes.ts, sous le même identifiant.
import type { AffixDef, StatusDef } from '../sim/types';

const s = (id: string, name: string, kind: StatusDef['kind'], dur: number, desc: string, o: Partial<StatusDef> = {}): StatusDef => ({ id, name, desc, icon: `statut/${id}`, kind, dur, ...o });
/** Statuts propres aux monstres, enregistrés par src/sim/ai/index.ts. */
export const STATUTS_MONSTRES: StatusDef[] = [
  s('m_toile', 'Pris dans la toile', 'debuff', 3, 'Ralenti de 70 %. Une roulade déchire les fils.', { school: 'nature', slow: 70, vfx: 'toile' }),
  s('m_festin', 'Festin de sang', 'buff', 8, 'Chaque morsure rend de la vie et accélère la bête.', { school: 'sang', maxStacks: 3, hot: { coef: 0.25, every: 1 }, mods: [{ stat: 'vitesse', add: 6 }] }),
  s('m_ferveur', 'Ferveur', 'buff', 10, 'Dégâts +25 % et vitesse +15 % tant que dure le chant.', { school: 'sang', mods: [{ stat: 'degats', add: 25 }, { stat: 'vitesse', add: 15 }], vfx: 'enrage' }),
  s('m_rage', 'Voit rouge', 'buff', 600, 'Frappe plus vite et plus fort, mais subit 15 % de dégâts en plus.', { school: 'sang', mods: [{ stat: 'degats', add: 20 }, { stat: 'hate', add: 25 }, { stat: 'vitesse', add: 12 }], taken: 15, vfx: 'enrage' }),
  s('m_garde', 'Garde levée', 'buff', 600, 'Les coups de face perdent la moitié de leur force. Contournez-le, ou brisez sa garde d\'un coup lourd.', { taken: -50, vfx: 'garde' }),
  s('m_enfoui', 'Sous terre', 'buff', 6, 'Hors d\'atteinte sous le sol.', { invulnerable: true, stealth: true, unstoppable: true, hidden: true }),
  s('m_bastion', 'Rempart', 'buff', 600, 'De face, les dégâts subis baissent de 80 %. Son dos est nu.', { taken: -80, vfx: 'garde' }),
  s('m_meneur', 'Sous les ordres', 'buff', 1.5, 'Tant que le meneur est proche et debout, subit 45 % de dégâts en moins.', { taken: -45, vfx: 'meneur' }),
  s('m_vengeur', 'Vengeance', 'buff', 600, 'Un allié est tombé : dégâts +12 % et vitesse +6 % par cumul.', { maxStacks: 6, mods: [{ stat: 'degats', add: 12 }, { stat: 'vitesse', add: 6 }], vfx: 'enrage' }),
  s('m_epines', 'Hérissé', 'buff', 3, 'Renvoie une part des coups au corps à corps. Attendez que les épines retombent.', { school: 'nature', vfx: 'epines' }),
  s('m_chair', 'Chair vive', 'buff', 2, 'Ses plaies se referment. Un coup lourd ou une parade l\'arrête 6 s.', { school: 'nature', vfx: 'soin' }),
  s('m_transi', 'Morsure du givre', 'debuff', 5, 'Ralenti de 12 % par cumul. Au troisième, gelé sur place.', { school: 'givre', maxStacks: 3, slow: 12, vfx: 'givre' }),
];

/** groupe : n'a de sens qu'accompagné ; sauf : genres d'IA exclus ; couleur : aura et cadre. */
export interface Affixe extends AffixDef { groupe?: boolean; sauf?: string[]; couleur: string }
const liste: Affixe[] = [
  { id: 'ardent', name: 'Ardent', couleur: '#ff7a2b', desc: 'Laisse des braises dans ses pas et éclate une seconde et demie après sa mort. Ne restez pas sur son cadavre.',
    every: { s: 1.4, actions: [{ t: 'zone', at: 'soi', shape: { k: 'cercle', r: 1.5 }, dur: 4, tick: 0.7, effects: [{ t: 'degats', coef: 0.35, school: 'feu', noCrit: true }], vfx: 'braises' }] },
    onDeath: [{ t: 'zone', at: 'soi', shape: { k: 'cercle', r: 4.5 }, delay: 1.5, telegraph: 'esquive', effects: [{ t: 'degats', coef: 2.2, school: 'feu' }, { t: 'statut', id: 'brulure' }], vfx: 'explosion' }] },
  { id: 'givrant', name: 'Givrant', couleur: '#8fd0ea', desc: 'Trois touches et vous gelez. Sa nova éclate en couronne : le seul abri est contre lui.',
    onHit: [{ t: 'statut', id: 'm_transi' }],
    every: { s: 9, actions: [{ t: 'zone', at: 'soi', shape: { k: 'anneau', r: 3, r2: 8 }, delay: 1.3, telegraph: 'esquive', effects: [{ t: 'degats', coef: 1.5, school: 'givre' }, { t: 'statut', id: 'm_transi', stacks: 2 }], vfx: 'givre' }] } },
  { id: 'arcanique', name: 'Arcanique', couleur: '#c98be0', desc: 'Quatre rais tournent autour de lui comme les bras d\'une horloge. Tournez dans le même sens.' },
  { id: 'meneur', name: 'Meneur', couleur: '#c9963f', groupe: true, desc: 'Protège tous les siens à dix mètres. Éloignez-les de lui, ou faites-le tomber d\'abord.' },
  { id: 'reflet', name: 'Dédoublé', couleur: '#b9c4c9', desc: 'À mi-vie, un double en jaillit, aussi dangereux mais fragile. Le vrai garde son ombre.' },
  { id: 'volatil', name: 'Volatil', couleur: '#e6b04a', desc: 'Mort, il libère cinq orbes lentes qui vous cherchent. Gardez une roulade pour après la victoire.',
    onDeath: [{ t: 'projectile', speed: 5.5, radius: 0.55, range: 26, count: 5, spread: 288, homing: 1.6, explode: { k: 'cercle', r: 2 }, effects: [{ t: 'degats', coef: 1.4, school: 'arcane' }], vfx: 'orbe' }] },
  { id: 'bastion', name: 'Rempart', couleur: '#7d7466', sauf: ['volant', 'nuee', 'mage', 'distance', 'soigneur'], desc: 'Presque invulnérable de face, et lent à se retourner. Passez derrière.' },
  { id: 'ombrepas', name: 'Ombre-pas', couleur: '#7a4fa0', desc: 'S\'efface et resurgit dans votre dos, lame levée. Le cercle au sol vous dit quand rouler.' },
  { id: 'foudroyant', name: 'Foudroyant', couleur: '#bfe0ff', desc: 'Un orage vous suit, puis se fige et frappe tout ce qui se trouve dessous. Ses alliés aussi : amenez-la-leur.' },
  { id: 'vengeur', name: 'Vengeur', couleur: '#c22e2e', groupe: true, desc: 'Chaque allié tombé le rend plus fort et le soigne. Laissez-le pour la fin si vous l\'osez, ou commencez par lui.' },
  { id: 'regenerant', name: 'Régénérant', couleur: '#8cc152', desc: 'Guérit sans cesse. Un coup lourd ou une parade suspend sa guérison six secondes.' },
  { id: 'epineux', name: 'Épineux', couleur: '#9aa65a', desc: 'Se hérisse trois secondes sur neuf et renvoie alors un quart des coups portés de près.' },
  { id: 'vortex', name: 'Abyssal', couleur: '#4f8fa6', desc: 'Vous attire à ses pieds, puis l\'abîme se referme. Un dash dans la seconde suffit.',
    every: { s: 11, actions: [{ t: 'zone', at: 'soi', shape: { k: 'cercle', r: 12 }, delay: 0.7, telegraph: 'esquive', effects: [{ t: 'attire', force: 16 }], vfx: 'vortex' },
      { t: 'zone', at: 'soi', shape: { k: 'cercle', r: 4 }, delay: 1.9, telegraph: 'esquive', effects: [{ t: 'degats', coef: 2, school: 'ombre' }], vfx: 'vortex' }] } },
  { id: 'geolier', name: 'Geôlier', couleur: '#8a8f94', desc: 'Referme une cage autour de vous : le centre est sûr, les barreaux entravent. Attendez qu\'ils tombent.' },
];
export const AFFIXES: Record<string, Affixe> = Object.fromEntries(liste.map((a) => [a.id, a]));
