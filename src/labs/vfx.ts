// Atelier des effets : /lab.html?m=vfx&…
//   planche=<nom>              une vignette par effet et par instant (voir PLANCHES), pour juger une école d'un coup d'œil
//   cls=magicien&s=mag_astre   un effet rejoué en boucle ; s = capacité, coup d'arme (epee_1), événement (niveau, rompu…) ou `nappe:cle`, `eclat:cle`, `projet:cle`, `statut:id`
//   s=melee&n=15               combat dense, pour la mesure (--fps 4)
//   sol=herbe|neige|lave|pierre   h=10 heure   d=6 distance   az=205 el=24 angles de la caméra   q=ultra qualité   mesure=1 détail GPU
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { registry } from '../sim/api';
import { Sim } from '../sim/index';
import type { Act } from '../sim/stats';
import { imposer } from '../sim/weather';
import type { AbilityDef, ClassId, Intent, Rank, Rarity, School, Shape, SimEvent, TelegraphKind } from '../sim/types';
import type { Body, QualityLevel } from '../view/types';
import { createStage } from '../view/stage';
import { biblisHeros, chargeFonds } from '../view/actors/bibliotheques';
import { GardeRobe } from '../view/actors/garderobe';
import { HeroBody } from '../view/actors/hero';
import { createVfx } from '../view/vfx';
import { joueur, mondePlat } from './ia-monde';
import { look } from './heros_vues';

const TENUE: Record<ClassId, [string, string, string?]> = { guerrier: ['plaques_a', 'epee_3', 'bouclier_2'], voleur: ['cuir_b', 'dague_3', 'dague_3'], magicien: ['tissu_a', 'baton_3'], demoniste: ['tissu_b', 'baguette_3', 'livre_1'], pretre: ['tissu_c', 'baton_2'], sylvarque: ['mailles_a', 'arc_3'], forgerune: ['mailles_b', 'marteau2m_3'], chronolame: ['cuir_c', 'epee_leg'] };
const bosse = (x: number, z: number) => 0.32 * Math.sin(x * 0.42) * Math.cos(z * 0.36) + 0.12 * Math.sin(x * 1.1 + z * 0.8);
const cercle = (r: number): Shape => ({ k: 'cercle', r }), NEUTRE: Intent = { mx: 0, mz: 0, aimYaw: 0, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
const E = (s: string) => s.split(' ');
/** [effet, instants (s), classe?, distance de caméra?] */
type Case = [string, number[], ClassId?, number?];
const PLANCHES: Record<string, Case[]> = {
  annonces: [['annonce:esquive:cercle', [0.9]], ['annonce:esquive:cone', [0.9]], ['annonce:esquive:ligne', [0.9]], ['annonce:esquive:anneau', [0.9]], ['annonce:parade:cone', [0.9]], ['annonce:parade:cercle', [0.9]], ['annonce:allie:cercle', [0.9]], ['cataclysme', [1.4], undefined, 13], ['annonce:esquive:cercle', [1.53]]],
  physique: E('epee_1 epee_2 epee_3 epee_4 epee_lourde').map((s) => [s, [0.3], 'guerrier', 5] as Case).concat([['masse_3', [0.42], 'guerrier', 5], ['gue_balafre', [0.3], 'guerrier', 6], ['gue_ronde', [0.36], 'guerrier', 7], ['gue_belier', [0.2], 'guerrier', 7], ['gue_ost', [0.25], 'guerrier', 7], ['gue_muraille', [0.4], 'guerrier', 5], ['gue_brise', [0.42], 'guerrier', 6]]),
  guerrier_ult: [['gue_maree', [0.42, 0.6, 1.4], 'guerrier', 8], ['marteau2m_art', [0.62, 0.9], 'guerrier', 9], ['epee_art', [0.45], 'guerrier', 7]],
  feu: [['mag_brandon', [0.55, 1], 'magicien'], ['mag_tisons', [1.4, 2.4], 'magicien', 9], ['mag_astre', [1.1, 1.38, 1.6, 3], 'magicien', 13], ['nappe:lave', [1.5]], ['for_souffle', [0.5], 'forgerune', 7], ['for_rune', [1.05], 'forgerune', 7], ['statut:brulure', [0.8], undefined, 4]],
  givre: [['mag_echarde', [0.3], 'magicien', 6], ['mag_couronne', [0.3, 0.5, 0.9], 'magicien', 9], ['nappe:givre', [1.2]], ['nappe:blizzard', [1.2], undefined, 9], ['statut:gel', [0.6], undefined, 4], ['eclat:fissure_glace:ligne', [0.35, 0.7], undefined, 9], ['eclat:souffle_givre:cone', [0.2], undefined, 9], ['mag_manteau', [0.4], 'magicien', 5]],
  arcane: [['baton_1', [0.3], 'magicien'], ['mag_saut', [0.36, 0.55], 'magicien'], ['mag_puits', [1.4, 2.4], 'magicien', 7], ['mag_rayon', [0.7, 1.3], 'magicien', 9], ['mag_resonance', [0.35], 'magicien', 5], ['baton_art', [0.55, 0.75], 'magicien', 9], ['baguette_art', [0.6], 'demoniste'], ['projet:orbe:arcane', [0.4]]],
  ombre: [['dem_trait', [0.6, 1.0], 'demoniste'], ['dem_lepre', [0.35], 'demoniste'], ['dem_masque', [0.4], 'demoniste', 8], ['dem_contagion', [0.35], 'demoniste', 9], ['dem_cercle', [1.5], 'demoniste', 9], ['dem_soif', [0.8], 'demoniste'], ['dem_porte', [0.95, 1.4, 2.2], 'demoniste', 11], ['statut:malediction', [0.8], undefined, 4], ['eclat:suie', [0.4], undefined, 8]],
  sacre: [['pre_semonce', [0.85], 'pretre'], ['pre_onction', [0.5], 'pretre', 5], ['pre_verdict', [0.45, 0.7], 'pretre', 8], ['pre_dalle', [1.5], 'pretre', 9], ['pre_voeu', [0.4], 'pretre', 5], ['pre_hampe', [0.32], 'pretre', 9], ['pre_cloitre', [0.4], 'pretre'], ['pre_zenith', [0.5, 0.8, 1.8], 'pretre', 11], ['pre_miroir', [0.6], 'pretre', 5]],
  nature: [['syl_racine', [1.15], 'sylvarque'], ['syl_ronces', [0.5, 1.4], 'sylvarque', 7], ['syl_loup', [0.35], 'sylvarque'], ['syl_meute', [0.45], 'sylvarque'], ['syl_chasse', [0.9, 2.2], 'sylvarque', 10], ['vol_fiole', [0.35, 1.8], 'voleur'], ['syl_volee', [0.35], 'sylvarque'], ['eclat:racines', [0.35]], ['nappe:spores', [1.4]], ['statut:poison', [0.8], undefined, 4], ['statut:enracinement', [0.8], undefined, 4]],
  sang: [['dem_dime', [0.3], 'demoniste', 5], ['eclat:sang::sang', [0.2]], ['projet:sang:sang', [0.4]], ['statut:saignement', [0.8], undefined, 4], ['statut:maree_rouge', [0.8], undefined, 4], ['statut:enrage', [0.8], undefined, 4]],
  stations: [['station:rayon_lune:givre', [1.2], undefined, 11], ['station:autel_solaire:sacre', [1.2], undefined, 11], ['station:bassin:givre', [1.2], undefined, 9], ['station:puits_ombre:ombre', [1.2], undefined, 9], ['station::sacre', [1.2], undefined, 9], ['station:puits_ombre:ombre', [2.6], undefined, 9]],
  foudre: [['eclat:foudre::foudre', [0.08, 0.2], undefined, 8], ['chaine', [0.08], undefined, 9], ['projet:foudre:foudre', [0.4]], ['statut:electrise', [0.8], undefined, 4], ['foudre', [0.1], undefined, 10], ['eclat:nuage::foudre', [0.1], undefined, 8]],
  temps: [['chr_entaille', [0.24, 1.42], 'chronolame', 5], ['chr_pas', [0.15], 'chronolame'], ['chr_sablier', [1.4], 'chronolame', 9], ['chr_stase', [0.6, 2.58], 'chronolame'], ['chr_aiguille', [0.44], 'chronolame', 9], ['chr_image', [0.3], 'chronolame', 5], ['chr_minuit', [0.6, 1.8, 2.5], 'chronolame', 15], ['chr_rappel', [0.15], 'chronolame']],
  forge: [['for_frappe', [0.36], 'forgerune', 6], ['for_trempe', [0.4], 'forgerune', 8], ['for_enclume', [0.5, 0.68, 1], 'forgerune', 8], ['for_lingot', [0.3, 1.6], 'forgerune'], ['for_ancrage', [1.4], 'forgerune', 9], ['for_coeur', [0.5, 0.75, 1.6], 'forgerune', 9], ['for_fonte', [0.4], 'forgerune', 5]],
  voleur: [['dague_1', [0.16], 'voleur', 5], ['dague_4', [0.26], 'voleur', 5], ['vol_ronde', [0.28], 'voleur', 6], ['vol_pas', [0.12], 'voleur'], ['vol_rideau', [0.35], 'voleur', 7], ['vol_contrat', [0.5], 'voleur'], ['dague_art', [0.3], 'voleur'], ['vol_mille', [0.5, 1.2, 2], 'voleur', 9]],
  gestes: [['roulade', [0.2], undefined, 5], ['dash', [0.12, 0.24], 'voleur', 7], ['dash', [0.2], 'magicien', 7], ['atterrit', [0.18], undefined, 5], ['esquive_parfaite', [0.18], undefined, 5], ['parade', [0.08, 0.2], undefined, 5], ['rompu', [0.12, 0.35], undefined, 6], ['mort:squelette', [0.2], undefined, 5], ['mort:loup', [0.3], undefined, 5], ['niveau', [0.4, 1], undefined, 9]],
  butin: [['butin', [1.5], undefined, 10], ['coffre', [0.5], undefined, 6], ['or', [0.3], undefined, 5], ['ramasse', [0.25], undefined, 5], ['incante:mag_brandon', [0.6], 'magicien', 5], ['incante:dem_trait', [0.6], 'demoniste', 5], ['incante:pre_semonce', [0.5], 'pretre', 5], ['invocation', [0.35], undefined, 7], ['phase', [0.4], undefined, 13]],
  statuts: E('etourdi rompu fige peur silence transi bouclier regeneration').map((s) => ['statut:' + s, [0.9], undefined, 4] as Case).concat(E('coeur_volcan surchauffe zenith citadelle m_garde m_meneur m_epines m_toile').map((s) => ['statut:' + s, [0.9], undefined, 4.5] as Case)),
  boss: [['eclat:onde_feu:anneau:feu', [0.3], undefined, 15], ['eclat:geyser::nature', [0.3], undefined, 9], ['eclat:maree::givre', [0.35], undefined, 12], ['eclat:racines', [0.4], undefined, 8], ['nappe:cage:ombre:anneau', [1], undefined, 11], ['projet:soleil:feu', [0.5], undefined, 9], ['projet:tourbillon:givre', [0.5], undefined, 9], ['projet:boule_neige:givre', [0.5], undefined, 9], ['eclat:glas::ombre', [0.45], undefined, 16], ['eclat:lame_forge:ligne:feu', [0.15], undefined, 10], ['eclat:fissure_lave:ligne:feu', [0.5], undefined, 10], ['eclat:marteau_vol:ligne', [0.35], undefined, 10]],
};

export default async function (root: HTMLElement, p: URLSearchParams) {
  const n = (k: string, d: number) => +(p.get(k) ?? d), planche = p.get('planche'), SOL = p.get('sol') ?? 'herbe', zone = SOL === 'neige' ? 'givrefer' : SOL === 'lave' ? 'obsidienne' : 'valdore', cases = planche ? PLANCHES[planche] : null, tuiles = cases?.flatMap(([s, T, c, d]) => T.map((t) => ({ s, t, c, d }))) ?? [];
  const col = n('col', tuiles.length > 12 ? 4 : 3), W = planche ? Math.floor(innerWidth / col) : innerWidth, H = planche ? Math.round(W * 0.68) : innerHeight; root.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px`;
  const world = { ...mondePlat({ zone }), heightAt: bosse }, stage = await createStage({ root, world, niveau: (p.get('q') ?? 'ultra') as QualityLevel }), { ctx } = stage; stage.chrono.detail = p.has('mesure'); stage.resolution.fixe = 1; stage.setLevel(ctx.quality.level);
  // sol peint sommaire
  const g = new THREE.PlaneGeometry(160, 160, 320, 320).rotateX(-Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, bosse(q.getX(i), q.getZ(i))); g.computeVertexNormals();
  const T = { herbe: ['#5b7434', '#748040'], neige: ['#dfe6ec', '#b9c8d6'], lave: ['#241f1d', '#3a2c26'], pierre: ['#6d675c', '#57524a'] }[SOL]!, ms = new THREE.MeshStandardMaterial({ roughness: 0.95 }), ua = { value: new THREE.Color(T[0]) }, ub = { value: new THREE.Color(T[1]) };
  ms.onBeforeCompile = (s) => { s.uniforms.uA = ua; s.uniforms.uB = ub; s.vertexShader = 'varying vec3 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform vec3 uA, uB; float hh(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}').replace('#include <map_fragment>', `float t_ = nn(vM.xz * .5) * .5 + nn(vM.xz * 2.3) * .3 + nn(vM.xz * 9.) * .2; diffuseColor.rgb = mix(uA, uB, smoothstep(.3, .7, t_)) * (.85 + .3 * nn(vM.xz * 24.));${SOL === 'lave' ? ' float l_ = smoothstep(.06, .0, abs(nn(vM.xz * .8 + 7.) - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .22, .03) * 3., l_);' : ''}`); };
  ctx.prepare(ms); const terre = new THREE.Mesh(g, ms); terre.receiveShadow = true; ctx.scene.add(terre);

  // corps : le héros du jeu, et des monstres figés dans leur pose de repos
  const corps = new Map<number, Body>(), fonds = await chargeFonds(ctx.assets), garde = new GardeRobe(ctx); await garde.init(fonds.source); const bibs = biblisHeros(fonds, garde), heros = new Map<ClassId, HeroBody>();
  const herosDe = async (c: ClassId) => { let b = heros.get(c); if (!b) { const [t, a, ga] = TENUE[c]; b = await HeroBody.create(ctx, garde, bibs, look('humain', c === 'magicien' || c === 'sylvarque' || c === 'chronolame' ? 'f' : 'm', t, { arme: a, gauche: ga })); b.root.visible = false; heros.set(c, b); } return b; };
  const MODELES: Record<string, string> = { loup: 'loup', squelette: 'squelette', bandit: 'bandit', golem_pierre: 'golem' }, modeles = new Map<string, THREE.Object3D>(); await Promise.all(Object.entries(MODELES).map(async ([k, f]) => { const s = (await ctx.assets.glb(`monstres/${f}.glb`)).scene; s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const t = m.material as THREE.MeshStandardMaterial; if (!t.userData.pret) { t.userData.pret = true; t.roughness = 0.8; t.metalness = 0; ctx.prepare(t); } } }); modeles.set(k, s); }));
  const monstre = (a: Act): Body => { const src = modeles.get(a.defId) ?? modeles.get('bandit')!, o = clone(src), b = new THREE.Box3().setFromObject(o), k = a.height / Math.max(0.1, b.max.y - b.min.y), r = new THREE.Group(); o.scale.multiplyScalar(k); r.add(o); ctx.scene.add(r); return { root: r, point: (nom, out) => out.set(r.position.x, r.position.y + a.height * (nom === 'sol' ? 0 : nom === 'bouche' || nom === 'tete' ? 0.8 : 0.6), r.position.z), update() {}, flash() {}, dispose() {} }; };

  let sim!: Sim, cls: ClassId = 'guerrier'; const vfx = createVfx({ profondeur: stage.meteo.profondeur, corps: (id) => corps.get(id) }); await vfx.init!(ctx);
  const monte = async (c: ClassId, cibles: [string, number, number][]) => {
    cls = c; for (const [id, b] of corps) if (id !== sim.player.id) ctx.scene.remove(b.root); corps.clear(); heros.forEach((b) => { b.root.visible = false; }); const h = await herosDe(c); h.root.visible = true; h.degaine = true; ctx.scene.add(h.root);
    sim = new Sim({ world, state: joueur(30, c), seed: 5 }); sim.state.time = n('h', 10) * 60; sim.hour = n('h', 10); imposer(sim, 'clair', 1, 1e6); for (const [id, x, z] of cibles) { const a = sim.spawn(id, { x, y: bosse(x, z), z }, { level: 30, yaw: Math.PI }) as Act; a.base.vie *= 40; a.hp = a.maxHp *= 40; a.def = a.def && { ...a.def, ai: 'aucune' as never }; }
    corps.set(sim.player.id, h); sim.player.pos.y = bosse(0, 0); await vfx.enter!('monde', world, sim); await stage.enter?.('monde', world, sim); sim.events.length = 0;
  };
  const ev = (e: SimEvent) => sim.events.push(e), RIEN: Case = ['', []];
  const lance = (s: string) => {
    const a = sim.player as Act, t = [...sim.actors.values()].find((x) => x.kind === 'monstre') as Act | undefined, [k, b, c, d] = s.split(':'), cible = t?.pos ?? { x: 0, y: 0, z: 5 }, aim = { yaw: 0, targetId: t?.id, point: { ...cible } }, forme = (f?: string): Shape => (f === 'anneau' ? { k: 'anneau', r: 4, r2: 7 } : f === 'cone' ? { k: 'cone', r: 7, angle: 70 } : f === 'ligne' ? { k: 'ligne', len: 10, w: 2.4 } : cercle(3.2));
    a.res = a.maxRes; a.res2 = a.maxRes2; a.combatUntil = 1e9; const sol = { x: 0, y: 0, z: 4 }, src = t ?? a; void RIEN;
    const armes = Object.values(registry.data.weapons).flatMap((w) => [...w.light, w.heavy, w.heavyCharged, w.art]), ab: AbilityDef | undefined = armes.find((x) => x.id === s) ?? registry.data.classes[cls].abilities.concat(registry.data.classes[cls].ult).find((x) => x.id === s);
    if (ab) { a.cds.clear(); a.cast = null; a.busyUntil = 0; const r = sim.use(a, ab, aim); if (!r.ok) { sim.playAnim(a, ab.anim, ab.lock); sim.runActions(a, ab, ab.actions, aim); } return; }
    const ec = (d ?? (registry.data.statuses[b]?.school || undefined)) as School;
    switch (k) {
      case 'annonce': sim.telegraph(src, { shape: c === 'cone' ? { k: 'cone', r: 6, angle: 80 } : c === 'ligne' ? { k: 'ligne', len: 9, w: 2.4 } : c === 'anneau' ? { k: 'anneau', r: 2.6, r2: 5.2 } : cercle(3), pos: c === 'cercle' || c === 'anneau' ? sol : { x: 0, y: 0, z: 0.5 }, yaw: 0, delay: 1.5, kind: b as TelegraphKind, school: 'physique', vfx: 'impact_roche' }); break;
      case 'cataclysme': sim.telegraph(src, { shape: cercle(14), pos: { x: 0, y: 0, z: 5 }, delay: 2.4, kind: 'esquive', school: 'feu', vfx: 'onde_feu' }); for (const x of [-5, 5]) sim.telegraph(src, { shape: cercle(2.4), pos: { x, y: 0, z: 6 }, delay: 2.4, kind: 'refuge', school: 'feu' }); break;
      case 'eclat': sim.telegraph(src, { shape: forme(c), pos: c === 'cone' ? { ...src.pos } : c === 'ligne' ? { x: 0, y: 0, z: 0 } : sol, yaw: c === 'cone' ? 2.4 : 0, delay: 0, kind: 'esquive', school: ec ?? ECOLE_DE(b), vfx: b }); break;
      case 'nappe': sim.telegraph(src, { shape: forme(d), pos: sol, yaw: 0, delay: 0, dur: 8, tick: 1, kind: 'allie', school: (c || ECOLE_DE(b)) as School, vfx: b }); break;
      case 'station': sim.telegraph(src, { shape: cercle(2.8), pos: sol, delay: 9, kind: 'allie', school: c as School, vfx: b || undefined }); break;
      case 'projet': sim.shoot(src, { pos: { x: -4, y: 1.3, z: 4 }, yaw: Math.PI / 2, speed: b === 'soleil' || b === 'tourbillon' ? 5 : 14, radius: b === 'soleil' || b === 'boule_neige' ? 1.9 : b === 'tourbillon' ? 1.5 : 0.5, range: 60, effects: [], school: c as School, vfx: b }); break;
      case 'statut': { const x = registry.data.statuses[b] ?? registry.statuses[b]; if (!x) { console.warn('statut inconnu', b); break; } sim.addStatus(a, x.kind === 'debuff' && t ? t : a, b, { dur: 60, stacks: x.maxStacks }); break; }
      case 'incante': { a.cds.clear(); sim.use(a, sim.resolve(a, b), aim); break; }
      case 'roulade': case 'dash': a.vel.z = 9; sim.step(1 / 60, { ...NEUTRE, mz: 1, pressed: new Set([k]) }); break;
      case 'atterrit': ev({ t: 'atterrit', id: a.id, force: 16 }); break; case 'esquive_parfaite': ev({ t: 'esquive_parfaite', id: a.id }); break; case 'parade': ev({ t: 'parade', id: a.id, from: t!.id }); break; case 'rompu': sim.addStatus(a, t!, 'rompu'); ev({ t: 'rompu', id: t!.id }); break; case 'niveau': ev({ t: 'niveau', level: 12 }); break;
      case 'mort': { const m = [...sim.actors.values()].find((x) => x.defId === b) ?? t!; const r = corps.get(m.id)?.root; if (r) r.rotation.x = -1.5; ev({ t: 'mort', id: m.id, killer: a.id, pos: { ...m.pos } }); break; }
      case 'butin': (['commun', 'inhabituel', 'rare', 'epique', 'legendaire', 'relique'] as Rarity[]).forEach((r, i) => sim.drops.push({ id: 900 + i, pos: { x: 5 - i * 2, y: 0, z: 4 + Math.abs(i - 2.5) * 0.5 }, item: { rarity: r } as never, at: 0 })); break;
      case 'coffre': ev({ t: 'coffre', id: 'x', pos: sol }); break; case 'or': ev({ t: 'or', amount: 60, pos: { x: 0, y: 0, z: 2.5 } }); break; case 'ramasse': ev({ t: 'ramasse', drop: { id: 3, pos: { x: 0, y: 0, z: 2.5 }, at: 0 } }); break; case 'invocation': ev({ t: 'invocation', id: t!.id }); break; case 'phase': ev({ t: 'phase', id: t!.id, phase: 2 }); break; case 'foudre': ev({ t: 'foudre', pos: sol }); break;
      case 'chaine': { let x = 0, z = 1; for (const [u, v] of [[-2.6, 5], [2.4, 7.5], [-1, 10]]) { ev({ t: 'eclair', from: { x, y: 1.3, z }, to: { x: u, y: 1.2, z: v }, school: 'foudre', vfx: 'foudre' }); x = u; z = v; } break; }
      default: console.warn('effet inconnu', s);
    }
  };
  const ECOLE_DE = (k: string): School => (/feu|lave|braise|meteore|soleil|brasier|cratere|forge/.test(k) ? 'feu' : /giv|glace|bliz|maree|eau/.test(k) ? 'givre' : /omb|cage|suie|glas/.test(k) ? 'ombre' : /ronce|racine|spore|poison|flaque|toile/.test(k) ? 'nature' : /temps|sablier/.test(k) ? 'temps' : 'physique');
  const pas = (dt: number, al = 1, intent = NEUTRE) => {
    if (dt) sim.step(dt, intent); for (const e of sim.events) { vfx.onEvent!(e, sim); stage.onEvent?.(e, sim); } sim.events.length = 0;
    sim.actors.forEach((a) => { let b = corps.get(a.id); if (!b && a.kind !== 'joueur') corps.set(a.id, (b = monstre(a as Act))); if (!b) return; if (a.gone) return; b.root.position.set(a.prev.x + (a.pos.x - a.prev.x) * al, a.prev.y + (a.pos.y - a.prev.y) * al, a.prev.z + (a.pos.z - a.prev.z) * al); b.root.rotation.y = a.yaw; b.update(dt || 1 / 60, a, sim.time, al); }); for (const [id, b] of corps) if (!sim.actors.has(id)) { ctx.scene.remove(b.root); corps.delete(id); }
  };
  const cam = (d: number, az = n('az', 218), el = n('el', 24)) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, cz = Math.min(3, d * 0.34); ctx.camera.position.set(Math.sin(a) * Math.cos(e) * d, 1 + Math.sin(e) * d, cz + Math.cos(a) * Math.cos(e) * d); ctx.camera.lookAt(0, 0.9, cz); };
  (window as any).__renderInfo = () => ({ ...stage.stats(), vfx: vfx.x!.groupe.children.reduce((k, o) => k + (o.visible ? (o as THREE.Mesh).isMesh ? 1 : o.children.filter((c) => c.visible).length : 0), 0), formes: vfx.x!.formes.vivants.length, sols: vfx.x!.sols.vivants.length, rubans: vfx.x!.rubans.vivants.length, solides: vfx.x!.solides.vivants.length });
  Object.assign(window, { __stage: stage, __vfx: vfx, __sim: () => sim });

  if (tuiles.length) {
    const cv = document.createElement('canvas'), g2 = cv.getContext('2d')!; cv.width = W * col; cv.height = H * Math.ceil(tuiles.length / col); cv.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; document.body.append(cv); document.body.style.background = '#111';
    let tour = 0; for (const [i, v] of tuiles.entries()) {
      const loup = v.s.startsWith('mort:loup'), mort = v.s.startsWith('mort'), pres = /^(epee|masse|dague|gue|for_frappe|for_trempe|vol_|chr_|parade)/.test(v.s) && !/art|fiole|contrat|minuit|sablier|aiguille|stase/.test(v.s);
      await monte(v.c ?? 'guerrier', v.s === 'butin' || v.s === 'niveau' ? [] : mort ? [[loup ? 'loup' : 'squelette', 0, 2.6]] : v.s.startsWith('annonce') || v.s === 'cataclysme' ? [['bandit', 0, 4]] : [['bandit', 0, pres ? 2.4 : 5.2], ['bandit', 2.2, pres ? 3.4 : 6.4], ['loup', -2.4, pres ? 3 : 6]]);
      cam(v.d ?? 7); if (!tour++) { pas(1 / 60); await stage.precompile(); } stage.teleported(); for (let k = 0; k < 6; k++) { pas(1 / 60); stage.update?.(1 / 60, sim, 1); vfx.update!(1 / 60, sim, 1); stage.render(k > 3 ? 1 / 60 : 0.5); } lance(v.s);
      for (let k = 0, m = Math.round(v.t * 60); k < m; k++) { pas(1 / 60); stage.update?.(1 / 60, sim, 1); vfx.update!(1 / 60, sim, 1); stage.render(1 / 60); }
      g2.drawImage(ctx.renderer.domElement, (i % col) * W, Math.floor(i / col) * H, W, H); g2.fillStyle = '#1b1510aa'; g2.fillRect((i % col) * W, Math.floor(i / col) * H, 210, 24); g2.fillStyle = '#ece0c4'; g2.font = '13px sans-serif'; g2.fillText(`${v.s}  ${v.t} s`, (i % col) * W + 8, Math.floor(i / col) * H + 17); await new Promise((r) => setTimeout(r));
    }
    (window as any).__ready = true; return;
  }
  const s = p.get('s') ?? 'epee_1', dense = s === 'melee', nb = n('n', 15); await monte((p.get('cls') ?? 'guerrier') as ClassId, dense ? Array.from({ length: nb }, (_, i) => [E('bandit loup squelette')[i % 3], Math.sin(i * 2.4) * (2.2 + (i % 5) * 1.3), 3 + Math.cos(i * 2.4) * (2.2 + (i % 5) * 1.3)] as [string, number, number]) : [['bandit', 0, 5], ['bandit', 2.4, 6], ['loup', -2.2, 6]]);
  cam(n('d', dense ? 10 : 7)); pas(1 / 60); lance(dense ? 'epee_1' : s); pas(1 / 60); vfx.update!(1 / 60, sim, 1); await stage.precompile(); stage.teleported();
  const SORTS: [ClassId, string][] = [['magicien', 'mag_tisons'], ['demoniste', 'dem_contagion'], ['sylvarque', 'syl_ronces'], ['pretre', 'pre_dalle'], ['guerrier', 'gue_ronde'], ['magicien', 'mag_couronne'], ['chronolame', 'chr_sablier'], ['forgerune', 'for_rune']];
  let avant = performance.now(), acc = 0, prochain = 0, tour = 0; const cadence = n('cad', dense ? 0.45 : 2.6), statiques = E('brulure poison transi saignement electrise'); (window as any).__joue = lance;
  if (dense) { let i = 0; for (const a of sim.actors.values()) if (a.kind === 'monstre') { sim.addStatus(sim.player, a, statiques[i++ % 5], { dur: 600 }); if (i % 5 === 0) (a as Act).rank = 'elite' as Rank; } sim.addStatus(sim.player, sim.player, 'maree_rouge', { dur: 600 }); }
  const boucle = (t: number) => {
    requestAnimationFrame(boucle); const dt = Math.min(0.1, (t - avant) / 1000); avant = t; acc += dt; while (acc >= 1 / 60) { acc -= 1 / 60; pas(1 / 60); }
    if (sim.time > prochain) { prochain = sim.time + cadence; if (dense) { const [c, id] = SORTS[tour++ % SORTS.length], ab = registry.data.classes[c].abilities.find((x) => x.id === id)!, L = [...sim.actors.values()].filter((a) => a.kind === 'monstre'), m = L[tour % L.length]; sim.runActions(sim.player, ab, ab.actions, { yaw: Math.atan2(m.pos.x, m.pos.z), targetId: m.id, point: { ...m.pos } }); for (let k = 0; k < 3; k++) { const o = L[(tour * 3 + k) % L.length]; sim.telegraph(o, { shape: k ? { k: 'cone', r: 3, angle: 90 } : cercle(2.6), pos: o.pos, yaw: Math.atan2(-o.pos.x, -o.pos.z), delay: 1, kind: k === 1 ? 'parade' : 'esquive', school: k ? 'physique' : 'feu', vfx: k ? 'griffe' : 'explosion' }); ev({ t: 'degats', src: sim.player.id, dst: L[(tour + k) % L.length].id, amount: 100, crit: k === 0, school: k ? 'physique' : 'feu', pos: { ...L[(tour + k) % L.length].pos, y: 1.2 } }); } } else lance(s); }
    const t0 = performance.now(); pas(0, acc * 60); stage.update?.(dt, sim, acc * 60); const t1 = performance.now(); vfx.update!(dt, sim, acc * 60); (window as any).__cpu = ((window as any).__cpu ?? 0.2) * 0.97 + (performance.now() - t1) * 0.03; void t0; stage.render(dt);
  };
  requestAnimationFrame(boucle); (window as any).__ready = true;
}
