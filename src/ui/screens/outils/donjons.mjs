// Illustrations des donjons : la salle du boss de chacun. Images brutes dans BRUT, peintes ensuite par peinture.mjs.
//   BRUT=<dossier> node tools/shot.mjs "/lab.html?m=donjon&id=crypte&q=ultra" --w 1920 --h 1080 --timeout 90 --steps src/ui/screens/outils/donjons.mjs
const BRUT = process.env.BRUT, SEULS = process.env.SEULS?.split(',');
/** salle, angle, recul, hauteur */
const VUES = { cuivre_creux: ['fonderie', 0, 13, 4.6], crypte: ['mausolee', 0, 13, 4.4], ambre_noir: ['nid', 0, 13, 4.4], racines: ['coeur', 0, 14, 4.2], galeries: ['barrage', 0, 13, 4.6], temple: ['sanctuaire', 0, 14, 4.8], sang_soleil: ['soleil', 0, 14, 4.8], tombeau: ['trone_or', 0, 14, 4.6], givrefer_mine: ['lac', 0, 14, 4.8], loup_blanc: ['grande_salle', 0, 14, 4.4], forge: ['enclume', 0, 14, 4.8], trone: ['cratere', 0, 15, 5.2], faille: ['boss', 0, 13, 4.6] };
export default async (page) => {
  for (const [id, [salle, a, r, h]] of Object.entries(VUES)) {
    if (SEULS && !SEULS.includes(id)) continue;
    await page.goto(`http://localhost:5190/lab.html?m=donjon&id=${id}&q=ultra&graine=7`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    await page.evaluate((o) => { __stage.ctx.scene.traverse((m) => { if (m.geometry?.type === 'CapsuleGeometry') m.visible = false; }); __vue(o); }, { salle, a, r, h });
    await page.waitForTimeout(700); await page.screenshot({ path: `${BRUT}/${id}.png` }); console.log(id);
  }
};
