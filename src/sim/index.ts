// Point d'entrée de la simulation : remplit les tables de données, puis charge les modules qui s'enregistrent.
// L'ordre compte : c'est celui des systèmes à chaque pas (apparitions, météo, butin, quêtes, boutique, progression).
import { AFFIXES } from '../data/affixes';
import { CLASSES } from '../data/classes';
import { CONSUMABLES } from '../data/consumables';
import { MONSTERS } from '../data/monsters';
import { STATUSES } from '../data/statuses';
import { WEAPONS } from '../data/weapons';
import { buildDungeon } from '../world/dungeons';
import { registry } from './api';
import { MAX_LEVEL } from './curves';
import './ai/index';
import './boss/index';
import './specials';
import './spawner';
import './weather';
import './inventory';
import './loot';
import './quests';
import './shop';
import './progress';

const d = registry.data;
d.classes = CLASSES; d.weapons = WEAPONS; d.statuses = STATUSES; d.affixes = AFFIXES; d.consumables = CONSUMABLES;
Object.assign(d.monsters, MONSTERS);                                     // les boss s'y ajoutent eux-mêmes (boss/index.ts)
d.dungeon = (id, o) => {
  const r = buildDungeon(id, { seed: o.seed || undefined, tier: o.tier });
  if (o.heroic) r.level = MAX_LEVEL;                                     // en héroïque, chaque instance se joue au niveau maximum
  return r;
};

export { Sim } from './sim';
export { registry } from './api';
export type { Aim, SimApi } from './api';
