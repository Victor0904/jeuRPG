// Finition des monstres humanoïdes : WebP + Meshopt, textures de teinte, puis mise à jour de catalogue.humanoides.json.
// node tools/blender/monstres/humanoides.mjs [modèle…]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// ── clips d'ual.glb selon la façon de se battre
const commun = {
  repos: 'Idle_Loop', marche: 'Walk_Loop', course: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', saut: 'Jump_Start', chute: 'Jump_Loop', nage: 'Swim_Fwd_Loop',
  incante: 'Incante_Boucle', lance_sort: 'Incante_Lance', canalise: 'Canalise_Boucle', invoque: 'Invoque', cri: 'Cri', rugit: 'Cri', souffle: 'Cri', jette: 'OverhandThrow', arc_tire: 'Arc_Rapide', arc_bande: 'Arc_Bande',
  bloque: 'Idle_Shield_Loop', pare: 'Bouclier_Coup', roulade: 'Roulade_Rapide', dash: 'Dash', touche: 'Hit_Chest', etourdi: 'Etourdi_Boucle', mort: 'Death01', interagit: 'Interact', boit: 'Boire', apparait: 'LayToIdle',
  saut_attaque: 'DeuxMains_Saut', frappe_sol: 'DeuxMains_C', balayage: 'DeuxMains_Tournoiement', morsure: 'Zombie_Scratch', queue: 'DeuxMains_A',
};
const S = {
  arme: { ...commun, attaque1: 'Sword_Regular_A', attaque2: 'Sword_Regular_B', attaque3: 'Sword_Regular_C', attaque4: 'Sword_Attack', lourde: 'Sword_Attack', charge: 'Sword_Dash', art: 'Sword_Dash', lance_sort: 'Incante_Une' },
  deux: { ...commun, attaque1: 'DeuxMains_A', attaque2: 'DeuxMains_B', attaque3: 'DeuxMains_C', attaque4: 'DeuxMains_C', lourde: 'DeuxMains_C', charge: 'DeuxMains_Saut', art: 'DeuxMains_Saut' },
  baton: { ...commun, attaque1: 'Incante_Une', attaque2: 'Lance_B', attaque3: 'Lance_C', attaque4: 'Lance_Charge', lourde: 'Lance_C', charge: 'Lance_Charge', art: 'Invoque' },
  griffes: { ...commun, attaque1: 'Zombie_Scratch', attaque2: 'Melee_Hook', attaque3: 'Punch_Cross', attaque4: 'Punch_Jab', lourde: 'DeuxMains_C', charge: 'DeuxMains_Saut', art: 'Melee_Hook' },
};
S.lance = { ...S.baton, attaque1: 'Lance_A', art: 'DeuxMains_Tournoiement' };
S.mort = { ...S.griffes, repos: 'Zombie_Idle_Loop', marche: 'Zombie_Walk_Fwd_Loop' };
const STYLE = { imp: 'arme', puglin: 'arme', squelette: 'arme', squelette_guerrier: 'arme', squelette_mage: 'baton', zombie: 'mort', orc_guerrier: 'arme', orc_chaman: 'baton', bandit: 'arme', cultiste: 'arme', momie: 'mort', golem: 'griffes', lycan: 'griffes', chevalier_demon: 'deux', naga: 'lance', givre_geant: 'deux' };
const attach = { main_d: 'hand_r', main_g: 'hand_l', tete: 'Head', bouche: 'Head', torse: 'spine_03', dos: 'spine_03', sol: 'root', arme_bout: 'hand_r' };

const CACHE = process.env.HUMANOIDES_CACHE ?? path.join(os.tmpdir(), 'jeurpg-humanoides'), OUT = 'public/assets/monstres/', CAT = OUT + 'catalogue.humanoides.json';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const cat = fs.existsSync(CAT) ? JSON.parse(fs.readFileSync(CAT, 'utf8')) : {};
for (const nom of process.argv.slice(2)) {
  const f = JSON.parse(fs.readFileSync(path.join(CACHE, nom + '.json'), 'utf8')), doc = await io.read(path.join(CACHE, nom + '.glb'));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, effort: 5 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(OUT + nom + '.glb', doc);
  for (const x of fs.readdirSync(OUT)) if (x.startsWith(nom + '.') && x.endsWith('.webp') || (x.startsWith(nom + '_') && x.endsWith('.webp') && !STYLE[x.replace(/_[a-z]+(_emi)?\.webp$/, '')])) fs.rmSync(OUT + x);
  const tex = {}, emissif = {}; let ko = fs.statSync(OUT + nom + '.glb').size;
  for (const t of f.teintes) {
    tex[t] = `${nom}_${t}.webp`; await sharp(path.join(CACHE, `${nom}.${t}.png`)).webp({ quality: 88, effort: 5 }).toFile(OUT + tex[t]); ko += fs.statSync(OUT + tex[t]).size;
    if (f.emissif) { emissif[t] = `${nom}_${t}_emi.webp`; await sharp(path.join(CACHE, `${nom}.${t}.lueur.png`)).webp({ quality: 85, effort: 5 }).toFile(OUT + emissif[t]); ko += fs.statSync(OUT + emissif[t]).size; }
  }
  cat[nom] = { file: nom + '.glb', rig: 'ual', tex, ...(f.emissif ? { emissif } : {}), clips: S[STYLE[nom]], height: f.hauteur, attach, allures: { marche: STYLE[nom] === 'mort' ? 0.62 : 0.98, course: 5.36 } };
  console.log(nom, (ko / 1024).toFixed(0), 'Ko,', f.triangles, 'triangles');
}
fs.writeFileSync(CAT, JSON.stringify(cat, null, 1) + '\n');
