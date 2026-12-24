// Atelier des écrans : /lab.html?m=ecrans&e=titre|creation|chargement|carte|donjon|quetes|codex|menu|options|tuto|soustitres|fin
//   &cls=  classe · &niv=  niveau · &part=0..1  avancée de l'histoire et de l'exploration · &demo=1  remplit les trois emplacements de sauvegarde (écrase ceux de ce navigateur)
import { CLASSES } from '../data/classes';
import { MAIN_CHAIN, QUESTS } from '../data/quests';
import { newState } from '../sim/progress';
import { saveSlot, type SaveSlot } from '../sim/save';
import type { ClassId, PlayerState, RaceId, Sex } from '../sim/types';
import { loadIcons } from '../ui/icons';
import { h } from '../ui/widgets';

export function etat(name: string, cls: ClassId, race: RaceId, sex: Sex, level: number, chapitre: number, heures: number): PlayerState {
  const s = newState({ name, cls, race, sex, look: { skin: 2, hair: 3, hairColor: '#7a3b1f', eyes: '#4f7a5a' } }, 7); s.level = level; s.playtime = heures * 3600; s.gold = 640 * level;
  for (const id of MAIN_CHAIN) if (QUESTS[id].chapter! < chapitre) s.quests[id] = { state: 'rendue', counts: [] };
  return s;
}
export default async function (root: HTMLElement, p: URLSearchParams) {
  await loadIcons(); await document.fonts.ready; root.style.cssText = 'position:fixed;inset:0;margin:0;background:#241a12';
  const e = p.get('e') ?? 'titre', journal = h('pre', { style: 'position:fixed;right:8px;top:8px;z-index:9999;color:#fff;margin:0;font:12px monospace;opacity:.0' }), dit = (...x: unknown[]) => { journal.textContent += x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ') + '\n'; };
  document.body.append(journal); void CLASSES;
  if (e === 'titre') {
    if (p.has('demo')) [etat('Maëlis', 'guerrier', 'humain', 'f', 12, 3, 5.4), etat('Ysendre', 'sylvarque', 'elfe', 'f', 27, 6, 21.7)].forEach((s, i) => saveSlot((i + 1) as SaveSlot, s));
    const { creeTitre } = await import('../ui/screens/titre');
    creeTitre(root, { version: 'Version 1.0', joue: (n, s) => dit('joue', n, s.name), cree: (n) => dit('cree', n), options: () => dit('options'), direct: p.has('direct') });
  }
  if (e === 'creation') { const { creeCreation } = await import('../ui/screens/creation'); creeCreation(root, { fait: (c) => dit('fait', c), retour: () => dit('retour'), sans3d: p.has('sans3d') }); }
  if (e === 'chargement') { const { creeChargement } = await import('../ui/screens/chargement'), c = creeChargement(root), v = +(p.get('part') ?? 0.62); c.debut({ lieu: (p.get('lieu') ?? 'crypte') as 'crypte', heroique: p.has('heroique'), palier: +(p.get('palier') ?? 0) || undefined }); c.progres(v); Object.assign(window, { chargement: c }); }
  if (['carte', 'donjon', 'quetes', 'codex', 'menu', 'options', 'tuto', 'soustitres', 'fin'].includes(e)) {
    const { jeu } = await import('./ecrans_jeu'); await jeu(root, p, e, dit);
  }
  (window as unknown as { __ready: boolean }).__ready = true;
}
