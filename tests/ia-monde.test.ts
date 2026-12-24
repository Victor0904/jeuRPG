// Le vrai monde et les vraies instances : aucun monstre inconnu, des routes vivantes, personne dans l'eau ni dans un village.
import { describe, expect, it } from 'vitest';
import { CHAMPIONS, MONSTERS } from '../src/data/monsters';
import { Sim } from '../src/sim/index';
import { actifs, MAX_ACTIFS } from '../src/sim/spawner';
import { joueur } from '../src/labs/ia-monde';
import { buildDungeon, DUNGEON_IDS } from '../src/world/dungeons/index';
import { loadWorld } from '../src/world/world';
import type { Intent } from '../src/sim/types';

const rien = (): Intent => ({ mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() });
describe('données livrées par les autres modules', () => {
  it('les instances ne citent que des monstres connus', () => { for (const id of DUNGEON_IDS) for (const s of buildDungeon(id).spawns) expect(MONSTERS[s.monster], `${id} : ${s.monster}`).toBeTruthy(); }, 60000);
  it('le monde aussi, et chaque zone a son champion', async () => {
    const w = await loadWorld(); for (const s of w.spawns) for (const m of s.monsters) expect(MONSTERS[m], `${s.id} : ${m}`).toBeTruthy();
    for (const z of Object.keys(CHAMPIONS)) expect(w.pois.some((p) => p.kind === 'champion' && p.zone === z), z).toBe(true);
  }, 30000);
  it('on croise du monde en suivant les routes', async () => {
    const w = await loadWorld(), villes = w.pois.filter((p) => p.kind === 'village' || p.kind === 'capitale'), longues = w.roads.filter((r) => r.pts.length > 230).slice(0, 5); let vide = 0, n = 0, max = 0; expect(longues.length).toBe(5);
    for (const { pts } of longues) {
      const st = joueur(15); st.pos = { x: pts[0][0], y: 0, z: pts[0][1] }; const sim = new Sim({ world: w, state: st, seed: 2 }); sim.player.stats.vie = sim.player.maxHp = sim.player.hp = 1e9;
      for (let i = 0; i < pts.length; i += 6) {
        const [x, z] = pts[i]; sim.teleport(sim.player, { x, y: w.heightAt(x, z), z }); for (let j = 0; j < 90; j++) { sim.step(1 / 60, rien()); sim.events.length = 0; }
        const L = [...sim.actors.values()].filter((a) => a.kind === 'monstre' && a.faction === 'ennemi' && !a.dead); max = Math.max(max, actifs(sim)); n++; if (!L.some((a) => Math.hypot(a.pos.x - x, a.pos.z - z) < 60)) vide++;
        for (const a of L) { if (sim.time - a.spawnedAt > 0.3) continue; expect(w.waterAt(a.pos.x, a.pos.z), a.defId).toBeLessThan(a.pos.y + 0.7); expect(villes.every((v) => Math.hypot(v.x - a.pos.x, v.z - a.pos.z) > v.r), a.defId).toBe(true); }
      }
    }
    console.log(`routes : ${((vide / n) * 100).toFixed(0)} % des arrêts sans monstre à 60 m, ${max} actifs au plus`); expect(vide / n).toBeLessThan(0.5); expect(max).toBeLessThanOrEqual(MAX_ACTIFS);
  }, 60000);
});
