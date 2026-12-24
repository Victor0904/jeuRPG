// Contrôle du jeu compilé, en une minute : le lance comme un joueur, laisse le robot jouer, change trois fois de lieu.
// Échoue (code 1) à la moindre erreur ou alerte de la console, ressource absente, panne d'un système ou image de plus de 50 ms.
//   npm run build && node tools/controle.mjs            sert dist/
//   --dist dossier   --seuil 50 (ms)   --secondes 9 (jeu dans chaque lieu)   --w 1920 --h 1080
//   --minutes 10     endurance : reste ensuite en jeu, change de lieu chaque minute et relève la mémoire (échoue si elle grossit sans cesse)
import { navigateur, servir } from './servir.mjs';

const o = { dist: 'dist', seuil: 50, secondes: 9, minutes: 0, w: 1920, h: 1080 };
for (let i = 2; i < process.argv.length; i += 2) o[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const LIEUX = [['crypte', "__jeu.donjon('crypte')"], ['Ambrelune', "__jeu.teleporter('ambrelune')"], ['Hautebrise', "__jeu.teleporter('hautebrise')"], ['Cuivre-Creux', "__jeu.donjon('cuivre_creux')"], ['Givrefer', "__jeu.teleporter('givrefer')"], ['Valdoré', "__jeu.teleporter('valdore')"]];
const serveur = await servir(o.dist), nav = await navigateur(false), fautes = new Map(), T0 = Date.now(); let ou = 'ouverture';
const faute = (s) => { const k = `${ou} : ${s}`; fautes.set(k, (fautes.get(k) ?? 0) + 1); };
try {
  const page = await nav.newPage({ viewport: { width: +o.w, height: +o.h } }), cdp = await page.context().newCDPSession(page);
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/X3595|GPU stall due to ReadPixels/.test(m.text())) faute(`[${m.type()}] ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => faute(`[exception] ${e.stack?.slice(0, 400) ?? e}`));
  page.on('requestfailed', (r) => faute(`[réseau] ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) faute(`[absent] ${r.url()} ${r.status()}`); });
  await page.goto(`http://localhost:${serveur.port}/`); await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }); console.log(`écran titre en ${Date.now() - T0} ms`);
  // relève chaque image du jeu ; les écrans de chargement ne comptent pas, ni l'image qui les suit, ni les calculs de chemin du robot
  await page.evaluate(() => {
    const R = (window.__images = []); let avant = 0, tient = 0;
    const f = (t) => { const J = window.__jeu.jeu; if (J.etat === 'jeu') { if (++tient > 2) R.push(t - avant - (J.mesures.derniers.get('robot') ?? 0)); } else tient = 0; avant = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  const joue = async (nom, js, s) => {
    ou = nom; const t = Date.now(); await page.evaluate(js); const charge = Date.now() - t;
    await page.evaluate(() => { window.__images.length = 0; __jeu.jeu.mesures.oublie(); __jeu.invincible(true); __jeu.robot(true); }); await page.waitForTimeout(s * 1000);
    const { l, p, e } = await page.evaluate(() => ({ l: [...window.__images].sort((a, b) => a - b), p: __jeu.perf(), e: __jeu.etat() })), q = (x) => l[Math.min(l.length - 1, Math.floor(l.length * x))] ?? 0, longues = l.filter((x) => x > +o.seuil);
    console.log(`${nom.padEnd(15)} prêt en ${String(charge).padStart(5)} ms | ${String(Math.round((1000 * l.length) / l.reduce((a, b) => a + b, 0) || 0)).padStart(3)} i/s, médiane ${q(0.5).toFixed(1)}, p99 ${q(0.99).toFixed(1)}, pire ${q(1).toFixed(0)} ms | calcul ${p.cpu} ms, ${p.rendu.appels} appels, ${(p.rendu.triangles / 1e6).toFixed(2)} M triangles | ${e.robot?.dit}`);
    if (!l.length) faute('aucune image dessinée'); if (longues.length) faute(`${longues.length} image(s) de plus de ${o.seuil} ms (${longues.map(Math.round).join(', ')}) ; calcul le plus long ${p.cpuPire} ms : ${p.coupable || "rien de notable"}`);
    for (const [k, n] of Object.entries(e.pannes)) faute(`« ${k} » en panne, ${n} fois`);
  };
  const memoire = async () => {
    await cdp.send('HeapProfiler.collectGarbage'); const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    return { tas: Math.round(usedSize / 1e6), ...(await page.evaluate(() => { const { memory: m, programs: p } = __jeu.jeu.stage.ctx.renderer.info; return { geometries: m.geometries, textures: m.textures, programmes: p.length, acteurs: __jeu.jeu.sim.actors.size, dom: document.getElementsByTagName('*').length }; })) };
  };
  await page.keyboard.press('Enter'); await page.waitForTimeout(2500);
  await joue('Clairmoulin', "__jeu.nouvelle('guerrier', { niveau: 8, graine: 1, heure: 10, meteo: 'clair' })", +o.secondes);
  for (const [nom, js] of LIEUX.slice(0, 3)) await joue(nom, js, +o.secondes);
  if (+o.minutes) {
    await cdp.send('Runtime.enable'); const M = [], fin = Date.now() + o.minutes * 60000;
    for (let i = 0; Date.now() < fin; i++) { await joue(...LIEUX[i % LIEUX.length], 40); M.push(await memoire()); console.log('   mémoire', JSON.stringify(M.at(-1))); }
    // deux passages au même endroit se comparent : le second ne doit pas peser nettement plus
    const n = LIEUX.length, a = M.slice(n, 2 * n), b = M.slice(-n); ou = 'endurance';
    if (M.length >= 2 * n + 1) for (const k of ['tas', 'geometries', 'textures', 'programmes', 'dom']) { const s = (l) => l.reduce((x, y) => x + y[k], 0) / l.length; console.log(`${k} : ${s(a).toFixed(0)} puis ${s(b).toFixed(0)}`); if (s(b) > s(a) * 1.25 + 5) faute(`fuite probable de ${k} : ${s(a).toFixed(0)} puis ${s(b).toFixed(0)}`); }
  }
} catch (e) { faute(String(e.stack ?? e).slice(0, 600)); } finally { await nav.close(); serveur.ferme(); }
console.log(`${Math.round((Date.now() - T0) / 1000)} s`); if (fautes.size) console.log('ÉCHEC'); else console.log('TOUT EST BON'); for (const [s, n] of fautes) console.log(n > 1 ? ` (×${n})` : ' ', s);
process.exit(fautes.size ? 1 : 0);
