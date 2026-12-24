// Lecture d'une manette par l'API Gamepad : disposition standard ou DualSense brute, zones mortes, gâchettes, vibrations.

/** boutons dans l'ordre de la disposition « standard » du W3C ; 17 = pavé tactile (Chrome) */
export const BOUTONS = ['croix', 'rond', 'carre', 'triangle', 'l1', 'r1', 'l2', 'r2', 'partage', 'options', 'l3', 'r3', 'haut', 'bas', 'gauche', 'droite', 'ps', 'pave'] as const;
export type Bouton = (typeof BOUTONS)[number];
export type Brute = Pick<Gamepad, 'id' | 'index' | 'mapping' | 'connected'> & { readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[]; readonly axes: readonly number[]; readonly vibrationActuator?: unknown };

/** Rapport brut des manettes Sony quand le navigateur ne le traduit pas (Firefox) : rang du bouton pour chaque bouton standard. */
const SONY: readonly number[] = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1, -1, -1, -1, 12, 13];
/** gâchettes : enfoncée au-dessus du premier seuil, relâchée sous le second (jamais de double appui en tremblant) */
const ENFONCE = 0.32, RELACHE = 0.18;
/** course minimale de L2 pour servir de modificateur : tirer L2 et R2 ensemble donne bien l'ultime, même si L2 arrive un peu après */
export const MODIFIE = 0.1;

/** Zone morte radiale, plein régime à 94 % de la course, puis courbe : fin au centre, franc au bord. Écrit dans o. */
export function stick(x: number, y: number, mort: number, courbe: number, o: { x: number; y: number }) {
  const m = Math.hypot(x, y);
  if (!(m > mort)) { o.x = o.y = 0; return o; }
  const g = Math.min(1, (m - mort) / (0.94 - mort)) ** courbe / m;
  o.x = x * g; o.y = y * g;
  return o;
}

export class Manette {
  /** course de 0 à 1 de chaque bouton (ordre de BOUTONS), et enfoncé ou non */
  valeur = new Float32Array(BOUTONS.length); bas = new Uint8Array(BOUTONS.length);
  /** sticks après zone morte ; y vers le bas, comme l'API */
  g = { x: 0, y: 0 }; d = { x: 0, y: 0 };

  /** Lit l'état courant et signale chaque changement. */
  lit(p: Brute, mort: number, change: (b: Bouton, bas: boolean) => void) {
    const sony = p.mapping !== 'standard' && /054c|dualsense|dualshock|wireless controller/i.test(p.id), B = p.buttons, A = p.axes, n = B.length;
    // croix directionnelle brute : axe 9 en huit crans (Chrome), sinon quatre boutons ajoutés à la fin (Firefox)
    const cran = sony && A.length > 9 ? (A[9] ? Math.round((A[9] + 1) * 3.5) : 8) : -1;   // 0 tout rond = pas encore bougé
    for (let i = 0; i < BOUTONS.length; i++) {
      let v = 0;
      if (sony && i >= 12 && i < 16) v = cran >= 0 ? +(cran < 8 && [cran === 7 || cran <= 1, cran >= 3 && cran <= 5, cran >= 5 && cran <= 7, cran >= 1 && cran <= 3][i - 12]) : +!!(n > 17 && B[n - 4 + i - 12]?.pressed);
      else { const b = B[sony ? SONY[i] : i]; if (b) v = i === 6 || i === 7 ? b.value : Math.max(b.value, +b.pressed); }   // gâchettes : la course seule, avec nos seuils
      this.valeur[i] = v;
      const e = +(v > (this.bas[i] ? RELACHE : ENFONCE));
      if (e !== this.bas[i]) { this.bas[i] = e; change(BOUTONS[i], !!e); }
    }
    stick(A[0] ?? 0, A[1] ?? 0, mort, 1.15, this.g);
    // un axe qui domine largement efface l'autre : un tour d'horizon ne fait pas dériver la hauteur
    let x = A[2] ?? 0, y = A[sony ? 5 : 3] ?? 0; const ax = Math.abs(x), ay = Math.abs(y);
    if (ay < ax * 0.16) y = 0; else if (ax < ay * 0.16) x = 0;
    stick(x, y, mort, 1.9, this.d);
  }
  course(b: Bouton) { return this.valeur[BOUTONS.indexOf(b)]; }
  /** tout relâcher (débranchement) */
  vide(change: (b: Bouton, bas: boolean) => void) { this.valeur.fill(0); this.g.x = this.g.y = this.d.x = this.d.y = 0; for (let i = 0; i < BOUTONS.length; i++) if (this.bas[i]) { this.bas[i] = 0; change(BOUTONS[i], false); } }
}

type Moteur = { playEffect(type: 'dual-rumble', o: { duration: number; startDelay?: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown>; reset?(): Promise<unknown> };
/** Vibrations : une secousse faible n'interrompt jamais une forte. */
export class Vibreur {
  private force = 0; private fin = 0;
  joue(p: Brute | null, k: number, fort: number, faible: number, ms: number, t: number) {
    const m = p?.vibrationActuator as Moteur | undefined, f = Math.max(fort, faible * 0.6) * k;
    if (!m?.playEffect || f < 0.02 || (t < this.fin && f < this.force * (this.fin - t > 0.05 ? 1 : 0.5))) return;
    this.force = f; this.fin = t + ms / 1000;
    m.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, fort * k), weakMagnitude: Math.min(1, faible * k) }).catch(() => {});   // onglet caché ou manette partie
  }
  arrete(p: Brute | null) { this.fin = 0; void (p?.vibrationActuator as Moteur | undefined)?.reset?.().catch(() => {}); }
}
