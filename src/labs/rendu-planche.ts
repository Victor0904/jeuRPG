// Planche de captures du rendu : node tools/shot.mjs "/lab.html?m=rendu&ech=1" --steps src/labs/rendu-planche.ts [--timeout 120]
// Filtre facultatif par variable d'environnement : PLANCHE=pluie,orage
type Reglage = { h?: number; meteo?: string; k?: number; zone?: string; d?: string | null; cam?: string };
const BASE: Reglage = { h: 10, meteo: 'clair', k: 1, zone: 'valdore', d: null, cam: 'heros' };
export const PLANCHE: Record<string, Reglage & { attente?: number; avant?: string }> = {
  'valdore-aube': { h: 6.7 }, 'valdore-jour': { h: 11 }, 'valdore-soir': { h: 19.1, cam: 'contre' }, 'valdore-nuit': { h: 23.5 }, 'nuit-ciel': { h: 0.5, cam: 'ciel' }, 'rayons-soir': { h: 18.6, cam: 'soleil' }, 'rayons-aube': { zone: 'ambrelune', h: 17.4, cam: 'soleil' }, 'valdore-large': { h: 9, cam: 'large' },
  'ambrelune-soir': { zone: 'ambrelune', h: 18, cam: 'contre' }, 'ambrelune-jour': { zone: 'ambrelune', h: 10 }, 'fangebrume-jour': { zone: 'fangebrume', h: 9 }, 'fangebrume-nuit': { zone: 'fangebrume', h: 22.5 }, 'cendrecarlate-jour': { zone: 'cendrecarlate', h: 13 }, 'cendrecarlate-soir': { zone: 'cendrecarlate', h: 19 },
  'givrefer-jour': { zone: 'givrefer', h: 10.5 }, 'givrefer-aurore': { zone: 'givrefer', h: 0, meteo: 'aurore', cam: 'ciel' }, 'obsidienne-jour': { zone: 'obsidienne', h: 14 }, 'obsidienne-cendres': { zone: 'obsidienne', h: 18, meteo: 'cendres' },
  nuages: { meteo: 'nuages', h: 15 }, pluie: { meteo: 'pluie', h: 14 }, 'pluie-sol': { meteo: 'pluie', h: 14, cam: 'sol' }, orage: { meteo: 'orage', h: 17 }, 
  brume: { meteo: 'brume', h: 8, zone: 'fangebrume' }, neige: { meteo: 'neige', zone: 'givrefer', h: 11 }, blizzard: { meteo: 'blizzard', zone: 'givrefer', h: 13 }, sable: { meteo: 'sable', zone: 'cendrecarlate', h: 15 },
  metal: { cam: 'metal', h: 9.5 }, 'donjon-crypte': { d: 'crypte' }, 'donjon-trone': { d: 'trone' }, 'donjon-glace': { d: 'mine_glace' },
  // en dernier : l'éclair est figé pour la photo
  'orage-eclair': { meteo: 'orage', h: 21.5, attente: 60, avant: '__stage.onEvent({ t: "foudre", pos: { x: -4, y: 2, z: -60 } }, __sim); __stage.meteo.eclair.vie = 0.4; __stage.meteo.eclair.maj = () => {}; __stage.meteo.eclair.u.uK.value = 1; __stage.ciel.eclair = 1' },
};
export default async function (page: any, shot: (f: string) => Promise<void>) {
  const filtre = (process.env.PLANCHE ?? '').split(',').filter(Boolean);
  for (const [nom, { attente = 900, avant, ...r }] of Object.entries(PLANCHE)) {
    if (filtre.length && !filtre.some((f) => nom.includes(f))) continue;
    await page.evaluate((o: Reglage) => (window as any).__regle(o), { ...BASE, ...r }); await page.waitForTimeout(avant ? 900 : attente);
    if (avant) { await page.evaluate(avant); await page.waitForTimeout(attente); }
    await shot(`captures/rendu/${nom}.png`);
  }
}
