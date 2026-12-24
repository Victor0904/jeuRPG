// DÉCOR du monde ouvert : végétation, rochers, villages, herbe, petite vie. À lancer après le terrain (il en partage les textures de relief).
//   const terrain = creerTerrain(), decor = creerDecor(terrain) ; init dans cet ordre ; update puis stage.render.
import type * as THREE from 'three';
import type { ViewCtx, ViewSystem } from '../types';
import { champ, SANS_REFLET } from '../terrain';
import { creerRelief, type Relief } from '../terrain/relief';
import { bibliotheque } from './bibliotheque';
import { Herbe } from './herbe';
import { oeil } from './matieres';
import { debutRendu, inconnues, Nature } from './nature';
import { Vie } from './vie';
import { Villages } from './villages';

export interface Decor extends ViewSystem { nature: Nature; villages: Villages; herbe: Herbe; vie: Vie; /** 0..1 : part du monde déjà semée */ avancement(): number }

export function creerDecor(terrain?: { relief: Relief }): Decor {
  let ctx: ViewCtx, dehors = false; const groupes = () => [d.nature.groupe, d.villages.groupe, d.herbe.groupe, d.vie.groupe];
  const d: Decor = {
    name: 'decor', nature: null!, villages: null!, herbe: null!, vie: null!,
    avancement: () => 1 - d.nature.enAttente / Math.max(1, d.nature.total),
    async init(c) {
      ctx = c; const [lib, relief] = await Promise.all([bibliotheque(c), terrain?.relief ?? creerRelief(c.renderer, c.world)]);
      d.nature = new Nature(c, lib, c.world); d.villages = new Villages(c, lib, d.nature, c.world); d.herbe = new Herbe(c, relief, d.villages.dalles); d.vie = new Vie(c, lib, d.nature, d.villages);
      for (const g of groupes()) { g.matrixAutoUpdate = false; g.visible = false; c.scene.add(g); } c.camera.layers.enable(SANS_REFLET);
      const avant = c.scene.onBeforeRender;
      c.scene.onBeforeRender = function (r, s, cam, ...reste) {
        debutRendu(); (avant as any).call(this, r, s, cam, ...reste); if (!dehors || cam !== (c.camera as THREE.Camera)) return;
        const e = cam.matrixWorld.elements, plans = champ(cam); oeil.set(e[12], e[13], e[14]); d.nature.choisir(c.camera, plans); d.herbe.choisir(c.camera, plans);
      };
    },
    async enter(lieu, _data, sim) {
      dehors = lieu === 'monde'; for (const g of groupes()) g.visible = dehors; if (!dehors) return d.vie.quitter();
      const { x, y, z } = sim.player.pos; if (!d.nature.total) d.nature.demarrer(x, z);
      // l'écran de chargement couvre les alentours immédiats, le reste se sème en jouant
      for (let i = 0; i < 90 && (d.nature.manque(x, z, 420) || d.villages.maj(x, y, z, 25) > 0); i++) { d.nature.avancer(25, x, z); await new Promise((ok) => setTimeout(ok)); }
      for (const s of sim.state?.opened ?? []) d.villages.ouvrir(s, true);
      if (inconnues.size) console.warn('décor : modèles absents du catalogue', [...inconnues]);
    },
    update(dt, sim) {
      if (!dehors) return; const p = ctx.camera.position, v = ctx.shared.uWind.value.z;
      const reste = d.villages.maj(p.x, p.y, p.z, 1); d.nature.avancer(reste ? 0.3 : 1.2, p.x, p.z);      // au plus 1,5 ms de construction par image
      d.villages.animer(dt, v, p.x, p.z); d.vie.maj(dt, sim);
    },
    onEvent(e) { if (e.t === 'coffre') d.villages.ouvrir(e.id); },
    setQuality(q) { d.nature.regler(q); d.villages.regler(q); d.herbe.regler(q); d.vie.regler(q); },
  };
  return d;
}
