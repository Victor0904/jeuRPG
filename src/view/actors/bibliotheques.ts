// Clips communs (anims/ual.glb) et bibliothèques par squelette.
import type * as THREE from 'three';
import type { Assets } from '../types';
import { Bibliotheque, Rig } from './rig';
import type { GardeRobe } from './garderobe';

export interface Fonds { source: Rig; clips: Map<string, THREE.AnimationClip> }
export async function chargeFonds(a: Assets): Promise<Fonds> { const g = await a.glb('anims/ual.glb'); return { source: Rig.deScene(g.scene), clips: new Map(g.animations.map((c) => [c.name, c])) }; }
export const biblisHeros = (f: Fonds, g: GardeRobe) => new Map<string, Bibliotheque>((['f', 'm'] as const).map((s) => [s, new Bibliotheque(g.rigs.get(s)!, f.clips, f.source)]));
