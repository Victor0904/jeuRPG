// Chargement : l'illustration du lieu, sept lanternes qui s'allument avec la vraie progression, une astuce qui parle du lieu.
//   const c = creeChargement(racine); c.debut({ lieu: 'crypte' }); c.suit(() => assets.progress()); await stage…; await c.fin();
import type { DungeonId, ZoneId } from '../../sim/types';
import { PLANS } from '../../world/dungeons/plans';
import { ZONES } from '../panels/autel';
import { barre, h, utilise } from '../widgets';
import { fondImage, IMAGES } from './commun';
import { ASTUCES, LIEUX } from './textes';
import { phrase } from './tutoriel';

export interface Chargement {
  el: HTMLElement;
  /** montre l'écran ; palier et heroique précisent l'instance */ debut(o: { lieu: ZoneId | DungeonId; heroique?: boolean; palier?: number }): void;
  /** part de 0 à 1 ; ne redescend jamais */ progres(part: number, etape?: string): void;
  /** lit la progression à chaque image : le total peut grandir pendant le chargement. dePart et aPart : portion de la barre que couvre cette étape */
  suit(lit: () => { loaded: number; total: number }, dePart?: number, aPart?: number): void;
  /** complète la barre, laisse le temps de lire, puis s'efface */ fin(): Promise<void>;
  readonly ouvert: boolean;
}
export const nomLieu = (l: ZoneId | DungeonId) => (l in ZONES ? ZONES[l as ZoneId].nom : l === 'faille' ? 'Faille astrale' : PLANS[l as Exclude<DungeonId, 'faille'>].name.replace(/'/g, '’'));
const attend = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export function creeChargement(racine: HTMLElement): Chargement {
  const image = h('div.fond'), sur = h('p.ch-sur'), nom = h('h1'), sous = h('p.ch-sous'), astuce = h('p.ch-astuce'), etape = h('span.ch-etape'), pour = h('span.ch-pour'), b = barre('#e0a032', { trace: false, encoches: false, classe: 'ch-barre' });
  const feux = Array.from({ length: 7 }, () => h('i')), el = h('div.ui.ecran.chargement', { hidden: true, 'aria-busy': 'true' }, image, h('div.ch-ombre'), h('div.ch-lieu', null, sur, nom, sous), h('div.ch-bas', null, astuce, h('div.ch-feux', null, ...feux), b.el, h('div.ch-pied', null, etape, pour)));
  racine.append(el);
  let ouvert = false, but = 0, part = 0, avant = 0, t0 = 0, tour = 0, lu: (() => void) | null = null, ici: ZoneId | DungeonId = 'hautebrise', dernier = -1;
  const parle = () => { const l = ASTUCES.map((a, i) => ({ a, i })).filter((x) => x.i !== dernier && (x.a.lieu === ici || (!x.a.lieu && dernier >= 0) || (!ASTUCES.some((q) => q.lieu === ici) && !x.a.lieu))), x = l[Math.floor(Math.random() * l.length)]; dernier = x.i; astuce.replaceChildren(...phrase(x.a.texte)); astuce.style.animation = 'none'; void astuce.offsetWidth; astuce.style.animation = ''; };
  const image_ = (ms: number) => {
    if (!ouvert) return; requestAnimationFrame(image_); const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms; lu?.();
    part += Math.max(0, but - part) * (1 - Math.exp(-dt * 7)); if (but >= 1 && part > 0.985) part = 1;
    b.met(part); pour.textContent = `${Math.floor(part * 100)} %`; feux.forEach((f, i) => f.classList.toggle('allume', part >= (i + 0.98) / 7)); if (ms - tour > 9000) { tour = ms; parle(); }
  };
  const touche = (e: Event) => { if (!ouvert) return; if (e.type === 'keydown') utilise('clavier'); if ((e as KeyboardEvent).repeat) return; tour = performance.now(); parle(); };
  el.addEventListener('pointerdown', touche);
  return { el, get ouvert() { return ouvert; },
    debut({ lieu, heroique, palier }) {
      ici = lieu; but = part = 0; lu = null; dernier = -1; const zone = lieu in ZONES;
      image.setAttribute('style', fondImage(IMAGES[lieu] ? lieu : 'hautebrise')); image.classList.remove('avance'); void image.offsetWidth; image.classList.add('avance');
      nom.textContent = lieu === 'faille' && palier ? `Faille, palier ${palier}` : nomLieu(lieu); sous.textContent = LIEUX[lieu] ?? ''; sur.textContent = zone ? ZONES[lieu as ZoneId].niveaux : lieu === 'faille' ? 'Niveau 30' : heroique ? 'Héroïque · niveau 30' : `Instance · niveau ${PLANS[lieu as Exclude<DungeonId, 'faille'>].level}`; etape.textContent = 'On rassemble le paysage';
      parle(); avant = t0 = tour = performance.now(); el.hidden = false; el.classList.remove('sort'); b.met(0); for (const f of feux) f.classList.remove('allume');
      if (!ouvert) { ouvert = true; addEventListener('keydown', touche); requestAnimationFrame(image_); }
    },
    progres(p, e) { but = Math.max(but, Math.min(1, p)); if (e) etape.textContent = e; },
    suit(lit, de = 0, a = 1) { lu = () => { const { loaded, total } = lit(); if (total > 0) but = Math.max(but, Math.min(0.99, de + (a - de) * (loaded / total))); }; },
    async fin() {
      if (!ouvert) return; lu = null; but = 1; etape.textContent = 'Les Marches vous attendent';
      while (part < 1) await attend(16); await attend(Math.max(120, 900 - (performance.now() - t0)));
      ouvert = false; removeEventListener('keydown', touche); el.classList.add('sort'); await attend(260); el.hidden = true;
    } };
}
