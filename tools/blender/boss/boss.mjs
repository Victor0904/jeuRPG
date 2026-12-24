// Finition des boss : WebP, Meshopt, puis mise à jour de catalogue.boss.json (relu juste avant l'écriture : le module dragon y écrit aussi).
//   node tools/blender/boss/boss.mjs grolk ossevain …
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// clips d'anims/ual.glb communs à tous les humanoïdes ; chaque boss remplace les siens (table CLIPS de boss_<nom>.py)
const UAL = {
  repos: 'Idle_Loop', marche: 'Walk_Loop', course: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', saut: 'Jump_Start', chute: 'Jump_Loop', nage: 'Swim_Fwd_Loop',
  attaque1: 'Sword_Regular_A', attaque2: 'Sword_Regular_B', attaque3: 'Sword_Regular_C', attaque4: 'Sword_Attack', lourde: 'DeuxMains_C', charge: 'Shield_Dash', art: 'Sword_Dash',
  incante: 'Incante_Boucle', lance_sort: 'Incante_Lance', canalise: 'Canalise_Boucle', invoque: 'Invoque', cri: 'Cri', rugit: 'Cri', souffle: 'Cri', jette: 'OverhandThrow',
  bloque: 'Idle_Shield_Loop', pare: 'Bouclier_Coup', roulade: 'Roulade_Rapide', dash: 'Dash', touche: 'Hit_Chest', etourdi: 'Etourdi_Boucle', mort: 'Death01', apparait: 'Invoque',
  saut_attaque: 'DeuxMains_Saut', frappe_sol: 'DeuxMains_C', balayage: 'DeuxMains_Tournoiement', morsure: 'Zombie_Scratch', queue: 'DeuxMains_A',
};
const attach = { main_d: 'hand_r', main_g: 'hand_l', tete: 'Head', bouche: 'Head', torse: 'spine_03', dos: 'spine_03', sol: 'root', arme_bout: 'middle_01_r' };
const CACHE = path.join(os.tmpdir(), 'jeurpg-boss'), OUT = 'public/assets/monstres/boss/', CAT = OUT + 'catalogue.boss.json'; fs.mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const nom of process.argv.slice(2)) {
  const id = 'boss_' + nom, f = JSON.parse(fs.readFileSync(path.join(CACHE, id + '.json'), 'utf8')), doc = await io.read(path.join(CACHE, id + '.glb'));
  await doc.transform(resample({ tolerance: 2e-4 }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 86, effort: 5 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(OUT + id + '.glb', doc);
  const cat = fs.existsSync(CAT) ? JSON.parse(fs.readFileSync(CAT, 'utf8')) : {}, propre = f.rig !== 'ual';
  // une étiquette vaut soit un clip commun, soit [clip du GLB, clip commun de secours]
  const clips = Object.fromEntries(Object.entries({ ...(propre ? {} : UAL), ...f.clips }).map(([k, c]) => [k, Array.isArray(c) ? c[1] : c])), maison = Object.fromEntries(Object.entries(f.clips).filter(([, c]) => Array.isArray(c)).map(([k, c]) => [k, c[0]]));
  for (const c of [...Object.values(maison), 'Entree']) if (!f.maison.includes(c)) throw new Error(`${id} : clip ${c} absent du GLB`);
  cat[id] = { file: `boss/${id}.glb`, rig: f.rig, clips, height: f.hauteur, attach: { ...(f.rig === 'ual' ? attach : {}), ...f.attaches }, allures: f.foulee ?? { marche: +(0.98 * f.jambe).toFixed(2), course: +(5.36 * f.jambe).toFixed(2) }, ...(propre ? {} : { maison }), entree: 'Entree' };
  fs.writeFileSync(CAT, JSON.stringify(Object.fromEntries(Object.entries(cat).sort()), null, 1) + '\n');
  console.log(id, (fs.statSync(OUT + id + '.glb').size / 1048576).toFixed(2), 'Mo,', f.triangles, 'triangles,', f.maison.length, 'clips propres');
}
