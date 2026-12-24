// Squelette : le module « noyau » remplace ce fichier par la vraie implémentation. La signature publique est SimApi.
import type { SimApi } from './api';
import type { PlayerState } from './types';
import type { WorldData } from '../world/types';
export interface Sim extends SimApi {}
export class Sim {
  constructor(_o: { world: WorldData; state: PlayerState; seed?: number }) { throw new Error('noyau pas encore écrit'); }
}
