// Lecture de CREDITS.md : titres, paragraphes, listes et tableaux, sans dépendance.
export type Bloc = { k: 'titre'; n: number; texte: string } | { k: 'texte'; texte: string } | { k: 'tableau'; tete: string[]; lignes: string[][] };
const net = (s: string) => s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').replace(/\*\*([^*]+)\*\*|`([^`]+)`/g, '$1$2').trim();
const cellules = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => net(c.replace(/\\\|/g, '|')));
export function litCredits(md: string): Bloc[] {
  const out: Bloc[] = [], L = md.split(/\r?\n/);
  for (let i = 0; i < L.length; i++) {
    const l = L[i], t = /^(#+)\s+(.*)/.exec(l);
    if (t) out.push({ k: 'titre', n: t[1].length, texte: net(t[2]) });
    else if (/^\s*\|/.test(l)) {
      const tab: string[][] = []; for (; i < L.length && /^\s*\|/.test(L[i]); i++) if (!/^[\s|:-]+$/.test(L[i])) tab.push(cellules(L[i]));
      i--; out.push({ k: 'tableau', tete: tab[0] ?? [], lignes: tab.slice(1) });
    } else if (l.trim()) out.push({ k: 'texte', texte: net(l.replace(/^\s*[-*]\s+/, '')) });
  }
  return out;
}
