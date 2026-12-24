// Atelier : lab.html?m=nom charge src/labs/nom.ts et appelle sa fonction par défaut.
// La fonction met window.__ready à true quand la scène est prête à être capturée.
const labs = import.meta.glob<{ default: (root: HTMLElement, params: URLSearchParams) => void | Promise<void> }>('./labs/*.ts');
const p = new URLSearchParams(location.search);
const f = labs[`./labs/${p.get('m')}.ts`];
if (!f) document.body.textContent = 'Ateliers : ' + Object.keys(labs).join(', ');
else await (await f()).default(document.getElementById('app')!, p);
