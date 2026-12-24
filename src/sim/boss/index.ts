// Branche les 12 boss, leurs objets d'arène et leurs statuts sur le noyau. À importer une fois (src/sim/index.ts).
import { BOSSES, OBJETS_BOSS, STATUTS_BOSS } from '../../data/bosses';
import { CLASS_GEAR } from '../../data/items';
import { registry, type SimApi } from '../api';
import { dropAt, makeItem } from '../loot';
import type { Actor } from '../types';
import { Combat, enCours, type Fiche } from './combat';
import { modifieFaille } from './faille';
import { defiHeroique, etendard } from './heroique';
import { amenkhar } from './amenkhar';
import { fenrath } from './fenrath';
import { goulbrak } from './goulbrak';
import { grolk } from './grolk';
import { ignaroth } from './ignaroth';
import { kharzul } from './kharzul';
import { nymvara } from './nymvara';
import { ossevain } from './ossevain';
import { sylvain } from './sylvain';
import { tissombre } from './tissombre';
import { vulkhar } from './vulkhar';
import { ymirok } from './ymirok';

const fiches: Record<string, Fiche> = { grolk, ossevain, tissombre, sylvain, goulbrak, nymvara, kharzul, amenkhar, ymirok, fenrath, vulkhar, ignaroth };
Object.assign(registry.data.monsters, BOSSES, OBJETS_BOSS);
Object.assign(registry.statuses, STATUTS_BOSS);

/** Butin propre : des objets épiques nommés, en plus du butin ordinaire de boss (src/sim/loot.ts). */
function tresors(sim: SimApi, a: Actor) {
  const rand = sim.rand.bind(sim), cls = sim.state.cls;
  BOSSES[a.defId].butin.forEach((b, i) => {
    if (!sim.chance(b.chance * (sim.heroic ? 1.6 : 1)) || (b.slot === 'gauche' && !CLASS_GEAR[cls].offhands.length)) return;
    const { set: _, ...it } = makeItem(rand, { cls, ilvl: a.level + (sim.heroic ? 3 : 1), rarity: 'epique', slot: b.slot, owned: sim.state });
    dropAt(sim, a.pos, { item: { ...it, base: `boss:${a.defId}:${i}`, name: b.name, flavor: b.flavor, look: { ...it.look, tint: b.tint } } }, 2.4);
  });
}

const actif = new WeakMap<object, Combat>();                          // clé : l'acteur
for (const [id, f] of Object.entries(fiches)) registry.bosses[id] = {
  init(sim, a) { const c = new Combat(sim, a, f); c.surEngage = () => { modifieFaille(c); defiHeroique(c); }; c.surPhase = () => etendard(c); actif.set(a, c); },
  update(sim, a, dt) { if (!actif.has(a)) this.init(sim, a); actif.get(a)!.pas(dt); },
  end(sim, a, win) { actif.get(a)?.termine(win); if (win) tresors(sim, a); },
};
registry.systems.push({ name: 'boss', onEvent(sim, e) { enCours.get(sim)?.evenement(e); }, enter(sim) { enCours.delete(sim); } });
