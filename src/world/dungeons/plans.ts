// Les douze instances, écrites à la main : enchaînement des salles, dénivelés, groupes, pièges et mise en scène.
// Repère local d'une salle : u vers l'avant (sens d'arrivée), v vers la droite. cap 0 = +z, 90 = +x.
import type { DungeonId } from '../../sim/types';
import type { Chantier, Plan, PlanSalle, Salle } from './generer';

type Reste = Omit<PlanSalle, 'nom' | 'kind' | 'forme' | 'hx' | 'hz'>;
const S = (nom: string, kind: PlanSalle['kind'], forme: PlanSalle['forme'], hx: number, hz: number, o: Reste = {}): PlanSalle => ({ nom, kind, forme, hx, hz, ...o });
type Deco = (c: Chantier, s: Salle) => void;
const D = Math.PI / 180;

/** objets adossés au mur d'une salle, à intervalle régulier */
const adosse = (c: Chantier, s: Salle, asset: string, pas: number, recul: number, o: { s?: number; axe?: number; decal?: number; tint?: string } = {}) =>
  c.murs((p) => p === s.id, pas, (x, z, yaw) => { const r = recul * (o.s ?? 1), px = x + Math.sin(yaw) * r, pz = z + Math.cos(yaw) * r; if (c.libre(px, pz, r * 0.8, o.axe ?? 2)) c.pose(asset, px, pz, { yaw, s: o.s, tint: o.tint }); }, 2.5, o.decal);
const suspend = (c: Chantier, s: Salle, asset: string, u: number, v: number, haut: number, o: { s?: number; tint?: string } = {}) => { const [x, z] = c.loc(s, u, v); c.props.push({ asset, x, y: s.y + haut, z, yaw: c.capYaw(s), s: o.s ?? 1, tint: o.tint }); };
const etais = (c: Chantier, larg = 1) => c.liens.forEach((l) => { if (l.secret) return; for (let i = 1; i < l.pts.length; i++) { const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], L = Math.hypot(bx - ax, bz - az); if (i % 3 !== 2) continue; const x = (ax + bx) / 2, z = (az + bz) / 2, k = (l.larg + 1.4) / 5; c.props.push({ asset: 'etai', x, y: c.e.hauteur(x, z) - 0.1, z, yaw: Math.atan2(bx - ax, bz - az), s: k * larg }); void L; } });
const rails = (c: Chantier) => c.liens.forEach((l) => {
  if (l.secret) return; const P = [[c.salles[l.de].x, c.salles[l.de].z], ...l.pts, [c.salles[l.a].x, c.salles[l.a].z]]; let reste = 0;
  for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, L = Math.hypot(dx, dz); let t = reste; for (; t < L; t += 1.95) { const x = ax + (dx * t) / L, z = az + (dz * t) / L; if (c.e.bil(c.e.c.T, x, z) < -0.6) c.props.push({ asset: 'rail', x, y: c.e.hauteur(x, z), z, yaw: Math.atan2(dx, dz), s: 1 }); } reste = t - L; }
});
/** décor hors d'atteinte : dans le bassin qui ceinture l'arène, ou accroché haut sur ses murs */
const bassin = (c: Chantier, s: Salle, asset: string, n: number, rayon: number, o: { s?: number; dy?: number; dec?: number; axe?: number; yaw?: number } = {}) =>
  c.anneau(s, n, rayon, (x, z, yaw) => { if (c.axe(x, z) > (o.axe ?? 6)) c.props.push({ asset, x, y: s.y + (o.dy ?? -1), z, yaw: yaw + (o.yaw ?? 0), s: o.s ?? 1 }); }, o.dec);
const bouches = (c: Chantier, s: Salle, asset: string, pas: number, dy: number, sc: number, lave?: string, un = 1) =>
  c.murs((p) => p === s.id, pas, (x, z, yaw, i) => { if (i % un) return; c.props.push({ asset, x, y: s.y + dy, z, yaw, s: sc }); if (lave) c.lum('coulee', x + Math.sin(yaw) * 1.8, s.y + 2.6, z + Math.cos(yaw) * 1.8, lave, 12); }, 4);
/** grande sphère armillaire des salles aux astres */
const armillaire = (c: Chantier, s: Salle) => { for (const [u, v] of [[0, 0], [2.5, 2.5], [2.5, -2.5], [-2.5, 2.5], [3.5, 0], [0, 4]]) { const [x, z] = c.loc(s, u, v); if (c.libre(x, z, 1.2, 1.2)) { c.pose('sphere_armillaire', x, z, { s: 1.35 }); return; } } };
const premier = (s: Salle) => s.id === 0;

// ───────────── 1. Mine de Cuivre-Creux : terre ocre, veines de vert-de-gris, étais et rails
const decoCuivre: Deco = (c, s) => {
  if (premier(s)) { etais(c); rails(c); }
  c.seme(s, 'stalagmite_a', s.kind === 'boss' ? 6 : 3, { min: 0.5, max: 1.1 });
  c.seme(s, 'cristal_a', s.kind === 'tresor' ? 5 : 2, { tint: '#4fae8c', min: 0.6, max: 1.2 });
  if (s.kind === 'combat' || s.kind === 'enigme') { c.seme(s, 'wagonnet_plein', 1); c.seme(s, 'tas_minerai', 2); c.seme(s, 'rocher_a', 2); adosse(c, s, 'echafaudage', 17, 1.3); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, -1, 3.4)); c.seme(s, 'props/Workbench', 1); c.seme(s, 'props/Barrel_Holder', 1); }
  if (s.kind === 'boss') {
    const [x, z] = c.loc(s, s.hx * 0.82, 0); c.pose('haut_fourneau', x, z, { yaw: c.capYaw(s) + Math.PI, s: 1.5 }); c.lum('forge', x - Math.sin(c.capYaw(s)) * 3.6, s.y + 2.2, z - Math.cos(c.capYaw(s)) * 3.6, '#ff7a2b', 18);
    c.pose('grue', ...c.loc(s, s.hx * 0.45, s.hx * 0.74), { yaw: c.capYaw(s) - 2.2 }); c.pose('grue', ...c.loc(s, -s.hx * 0.2, -s.hx * 0.84), { yaw: c.capYaw(s) + 1.2 });
    c.anneau(s, 6, s.hx * 0.86, (x, z, y) => { if (c.libre(x, z, 0.6)) c.feu('brasero', x, z, c.plan.feu, 1.3); void y; }, 0.25);
    adosse(c, s, 'echafaudage', 14, 1.3); c.seme(s, 'cristal_b', 5, { tint: '#4fae8c', axe: 13 }); c.seme(s, 'wagonnet_plein', 2, { axe: 12 }); c.seme(s, 'tas_minerai', 3, { axe: 12 });
  }
};
const cuivre_creux: Plan = {
  id: 'cuivre_creux', name: 'Mine de Cuivre-Creux', theme: 'mine_cuivre', level: 3, boss: 'boss_grolk', roche: true, fixtures: 'lanterne', feu: '#ffb35c',
  bordure: ['props/Barrel', 'props/Crate_Wooden', 'props/Bucket_Wooden_1', 'planches', 'rocher_a', 'eboulis'], casse: ['props/Barrel', 'props/Crate_Wooden'], deco: decoCuivre,
  salles: [
    S('porche', 'entree', 'grotte', 8, 8, { cap: 0, haut: 7 }),
    S('etais', 'combat', 'grotte', 11, 10, { cap: 12, long: 12, dy: -2, courbe: 2, haut: 7.5, groupes: ['puglin*4', 'chauve_souris*4'] }),
    S('filon', 'tresor', 'grotte', 5, 5, { de: 'etais', cap: -80, long: 9, larg: 2.8, secret: true, courbe: 2, coffres: [{ u: 2, v: 0 }] }),
    S('eboulis', 'piege', 'grotte', 7, 11, { de: 'etais', cap: 30, long: 9, dy: -1.5, pieges: [{ kind: 'rochers', u: -5, v: 0, hu: 2, hv: 3, periode: 4 }, { kind: 'rochers', u: 0, v: 1.5, hu: 2, hv: 3, periode: 4, phase: 1.4 }, { kind: 'rochers', u: 5, v: -1, hu: 2, hv: 3, periode: 4, phase: 2.7 }] }),
    S('pont', 'combat', 'grotte', 14, 13, { cap: 82, long: 11, dy: -2, courbe: -2, haut: 11, trous: [{ u: 0, v: -7, hu: 5, hv: 5.5 }, { u: 0, v: 7, hu: 5, hv: 5.5 }], groupes: ['puglin*4', 'imp*3 puglin!'] }),
    S('baraque', 'repos', 'grotte', 7, 7, { cap: 150, long: 10, porte: 'pack', autel: { u: 2.5, v: -2.5 }, coffres: [{ u: 0, v: -4.6 }] }),
    S('triage', 'enigme', 'grotte', 10, 9, { cap: 186, long: 10, dy: -1.5, leviers: 3, haut: 8, groupes: ['chauve_souris*4'] }),
    S('front', 'combat', 'grotte', 12, 11, { cap: 215, long: 11, dy: -1.5, porte: 'levier', courbe: 1.5, haut: 8, groupes: ['puglin*4 imp*2', 'golem! puglin*2'] }),
    S('fonderie', 'boss', 'grotte', 21, 20, { cap: 175, long: 13, dy: -3, larg: 6, porte: 'pack', haut: 17 }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 120, long: 8, porte: 'boss', coffres: [{ u: 0, v: 2.8, big: true }] }),
  ],
  raccourcis: [{ de: 'front', a: 'porche', porte: 'pack', coude: 'droit', larg: 3.2 }],
};

// ───────────── 2. Crypte de Valdoré : nef gothique, gisants, cierges et lueur spectrale
const decoCrypte: Deco = (c, s) => {
  const [hu, hv] = c.dims(s);
  if (s.kind === 'combat') { c.piliers(s, 'pilier_gothique', 3, 2, { ku: 0.62, kv: 0.52 }); for (const v of [-1, 1]) for (const u of [-0.32, 0.32]) { const [x, z] = c.loc(s, u * hu, v * hv * 0.74); if (c.libre(x, z, 1.2)) c.pose(c.r() < 0.35 ? 'sarcophage_ouvert' : 'sarcophage', x, z, { yaw: c.capYaw(s) + (v * Math.PI) / 2 }); } c.seme(s, 'cranes', 2); c.seme(s, 'bougies', 2, { axe: 2.6 }); }
  if (s.kind === 'entree' || s.kind === 'repos') { adosse(c, s, 'statue_chevalier', 6.5, 1.3, { s: 0.75 }); if (s.kind === 'repos') for (const v of [-1, 1]) c.feu('bougies', ...c.loc(s, hu * 0.7, v * 2.4)); }
  if (s.kind === 'enigme') { c.piliers(s, 'pilier_gothique', 2, 2, { ku: 0.45, kv: 0.45 }); adosse(c, s, 'props/Bookcase_2', 3.4, 0.45); c.seme(s, 'props/Table_Large', 2, { min: 1.1, max: 1.2 }); c.seme(s, 'bougies', 2); }
  if (s.kind === 'tresor') { c.seme(s, 'cranes', 4); c.feu('bougies', ...c.loc(s, -1, 2)); }
  if (s.kind === 'boss') {
    c.anneau(s, 8, s.hx * 0.86, (x, z, y) => { if (c.libre(x, z, 1.3)) c.pose('statue_chevalier', x, z, { yaw: y, s: 1.7 }); });
    c.anneau(s, 8, s.hx * 0.72, (x, z) => { if (c.libre(x, z, 0.7)) c.pilier(s, 'pilier_gothique', x, z, 1.25, 1.6, 15); }, 0);
    c.anneau(s, 8, s.hx * 0.62, (x, z) => { if (c.libre(x, z, 0.5)) c.feu('vasque', x, z, '#9fd0d8'); }, 0.5);
    const [x, z] = c.loc(s, s.hx * 0.6, 0); c.pose('sarcophage_ouvert', x, z, { yaw: c.capYaw(s) + Math.PI, s: 1.9 }); suspend(c, s, 'props/Chandelier', 0, 0, 9, { s: 4 }); c.lum('lustre', s.x, s.y + 6.5, s.z, c.plan.feu, 20);
  }
  if (s.kind === 'combat' || s.kind === 'repos') { suspend(c, s, 'props/Chandelier', 0, 0, s.haut - 1.2, { s: 2.2 }); c.lum('lustre', s.x, s.y + s.haut - 3, s.z, c.plan.feu, 11); }
};
const crypte: Plan = {
  id: 'crypte', name: 'Crypte de Valdoré', theme: 'crypte', level: 5, boss: 'boss_ossevain', roche: false, fixtures: 'torche', feu: '#ffb861',
  bordure: ['props/Vase_2', 'urne', 'cranes', 'props/Vase_Rubble_Medium', 'props/CandleStick_Stand', 'props/Crate_Wooden'], casse: ['props/Vase_2', 'urne', 'props/Crate_Wooden'], deco: decoCrypte,
  salles: [
    S('parvis', 'entree', 'rect', 6.5, 8.5, { cap: 0, haut: 7 }),
    S('narthex', 'combat', 'rect', 9.5, 11.5, { cap: 0, long: 11, dy: -3, haut: 9, groupes: ['squelette*4', 'squelette*3 squelette_mage'] }),
    S('lames', 'piege', 'rect', 11.5, 4.5, { cap: 90, long: 8, haut: 6, pieges: [-7, -2.5, 2, 6.5].map((u, i) => ({ kind: 'lames' as const, u, v: 0, hu: 0.5, hv: 4, periode: 2.6, phase: i * 0.65 })) }),
    S('nef', 'combat', 'rect', 16.5, 10.5, { cap: 90, long: 8, dy: -1, haut: 11, groupes: ['squelette_guerrier*3', 'squelette*4 squelette_mage', 'zombie*4'] }),
    S('ossuaire', 'tresor', 'rect', 4.5, 4.5, { de: 'narthex', cap: 0, long: 8, larg: 3, secret: true, coffres: [{ u: 2, v: 0 }], groupes: ['zombie*2'] }),
    S('chapelle', 'repos', 'octo', 7.5, 7.5, { de: 'nef', cap: 0, long: 9, porte: 'pack', haut: 9, autel: { u: 3.5, v: 0 } }),
    S('scriptorium', 'enigme', 'rect', 9.5, 8.5, { cap: 90, long: 8, leviers: 3, haut: 7.5, groupes: ['squelette_mage*2 squelette*2'] }),
    S('reliquaire', 'tresor', 'rect', 5.5, 4.5, { de: 'scriptorium', cap: 0, long: 7, porte: 'levier', coffres: [{ u: 1.5, v: 0, big: true }] }),
    S('basse', 'combat', 'rect', 12.5, 10.5, { de: 'scriptorium', cap: 90, long: 12, dy: -3.5, haut: 9, groupes: ['squelette_guerrier*3 squelette_mage', 'squelette_guerrier! zombie*3'] }),
    S('mausolee', 'boss', 'rond', 21, 21, { cap: 180, long: 12, dy: -2, larg: 7, porte: 'pack', haut: 16, hautLien: 7 }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 90, long: 8, porte: 'boss', coffres: [{ u: 0, v: -3, big: true }] }),
  ],
};

// ───────────── 3. Mine d'Ambre-Noir : roche presque noire, ambre incandescent, soieries d'araignée
const decoAmbre: Deco = (c, s) => {
  if (premier(s)) etais(c);
  c.seme(s, 'cristal_a', s.kind === 'boss' ? 6 : 4, { tint: '#ff9a2e', min: 0.6, max: 1.3 }); c.seme(s, 'stalagmite_a', 3, { min: 0.6 });
  if (s.kind !== 'entree') { c.seme(s, 'cocon', s.kind === 'tresor' ? 3 : 2, { casse: true }); adosse(c, s, 'toile', 8, 0.2, { s: 1.2, decal: 0.8 }); }
  if (s.kind === 'combat') { c.seme(s, 'cristal_b', 2, { tint: '#ff9a2e' }); c.seme(s, 'oeufs', 2, { casse: true }); c.seme(s, 'stalagmite_b', 2); c.lum('cristal', ...c.loc(s, 0, 0).flatMap((q, i) => (i ? [s.y + 3.5, q] : [q])) as [number, number, number], '#ff9a3a', 12, false); }
  if (s.kind === 'repos') c.feu('brasero', ...c.loc(s, -1, 3));
  if (s.kind === 'boss') {
    c.anneau(s, 7, s.hx * 0.8, (x, z, y, i) => { if (!c.libre(x, z, 1.9)) return; c.pose('cristal_geant', x, z, { tint: '#ff9327', s: 1 + (i % 3) * 0.18 }); c.lum('cristal', x + Math.sin(y) * 2.2, s.y + 3, z + Math.cos(y) * 2.2, '#ff9327', 14, false); });
    c.anneau(s, 9, s.hx * 0.6, (x, z) => { if (c.libre(x, z, 1)) c.pose('oeufs', x, z, { s: 1.4, casse: true }); }, 0.1); c.seme(s, 'cocon', 8, { axe: 8, casse: true });
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = s.hx * (0.3 + (i % 3) * 0.2); suspend(c, s, 'cocon_pendu', Math.sin(a) * r, Math.cos(a) * r, 9 + (i % 4), { s: 1.3 }); }
    suspend(c, s, 'grande_toile', s.hx * 0.72, 0, 7.5, { s: 1.5 }); adosse(c, s, 'toile', 7, 0.3, { s: 2.2 });
  }
};
const ambre_noir: Plan = {
  id: 'ambre_noir', name: "Mine d'Ambre-Noir", theme: 'mine_ambre', level: 7, boss: 'boss_tissombre', roche: true, fixtures: 'lanterne', feu: '#ffa447', portion: 1.5,
  bordure: ['eboulis', 'rocher_a', 'props/Crate_Wooden', 'props/Barrel', 'planches', 'cranes'], casse: ['props/Crate_Wooden', 'props/Barrel'], deco: decoAmbre,
  salles: [
    S('seuil', 'entree', 'grotte', 8, 7, { cap: 90, haut: 7 }),
    S('descente', 'combat', 'grotte', 10, 11, { cap: 90, long: 13, dy: -3.5, courbe: 2.5, haut: 8, groupes: ['araignee*4', 'puglin*3'] }),
    S('puits', 'combat', 'grotte', 14, 14, { cap: 130, long: 11, dy: -2, haut: 13, trous: [{ u: 0, v: 0, hu: 6.5, hv: 6.5, rond: true }], groupes: ['araignee*4', 'zombie*4', 'araignee*2 araignee!'] }),
    S('niche', 'tresor', 'grotte', 5, 5, { de: 'puits', cap: 40, long: 9, larg: 2.8, secret: true, coffres: [{ u: 2, v: 0 }] }),
    S('garde', 'repos', 'grotte', 7, 7, { de: 'puits', cap: 200, long: 10, porte: 'pack', autel: { u: 3, v: 0 } }),
    S('soies', 'piege', 'grotte', 12, 7, { cap: 260, long: 9, dy: -1, pieges: [{ kind: 'poison', u: -6, v: 1.5, hu: 2.4, hv: 2.4, periode: 5 }, { kind: 'poison', u: 0, v: -1.5, hu: 2.6, hv: 2.6, periode: 5, phase: 1.7 }, { kind: 'poison', u: 6, v: 1, hu: 2.4, hv: 2.4, periode: 5, phase: 3.4 }], coffres: [{ u: 0, v: 5.2 }] }),
    S('couveuse', 'combat', 'grotte', 12, 11, { cap: 235, long: 10, dy: -2, haut: 8, groupes: ['araignee*6', 'zombie*2 araignee!'] }),
    S('metier', 'enigme', 'grotte', 9, 9, { cap: 170, long: 10, leviers: 3, haut: 8, groupes: ['chauve_souris*4'] }),
    S('nid', 'boss', 'grotte', 22, 21, { cap: 105, long: 14, dy: -3, larg: 6, porte: 'levier', haut: 18 }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 105, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
  raccourcis: [{ de: 'couveuse', a: 'seuil', porte: 'pack', coude: 'droit', larg: 3.2 }],
};

// ───────────── 4. Sanctuaire des Racines : arches vivantes, mousse, puits de lumière verte et or
const decoRacines: Deco = (c, s) => {
  if (premier(s)) c.liens.forEach((l) => { if (!l.secret) l.pts.forEach(([x, z], i) => { if (i % 4 === 2 && i + 1 < l.pts.length) c.props.push({ asset: 'arche_racine', x, y: c.e.hauteur(x, z) - 0.2, z, yaw: Math.atan2(l.pts[i + 1][0] - x, l.pts[i + 1][1] - z), s: (l.larg + 1.2) / 5 }); }); });
  c.seme(s, 'champignon_a', 5, { min: 0.6, max: 1.3 }); c.seme(s, 'racine_sol', 4, { r: 0.6 }); c.seme(s, 'fougere', 9, { r: 0.2, axe: 1.2 }); adosse(c, s, 'racine_mur', 5.5, 0.4, { s: 1.1 });
  if (s.kind === 'combat' || s.kind === 'enigme') { c.seme(s, 'champignon_b', 2, { min: 0.8 }); c.anneau(s, 4, Math.min(s.hx, s.hz) * 0.66, (x, z) => { c.pilier(s, 'pilier_racine', x, z, 0.9); }); c.seme(s, 'souche', 1); }
  if (s.kind === 'repos') { c.feu('lanterne_sol', ...c.loc(s, 1, 3)); c.feu('lanterne_sol', ...c.loc(s, 1, -3)); }
  if (s.kind === 'boss') {
    c.pose('coeur_arbre', ...c.loc(s, s.hx * 0.86, 0), { yaw: c.capYaw(s) + Math.PI, s: 1.15 }); c.lum('seve', ...(([x, z]) => [x, s.y + 4, z] as [number, number, number])(c.loc(s, s.hx * 0.6, 0)), '#ffd06a', 20, false);
    c.anneau(s, 9, s.hx * 0.84, (x, z) => { if (c.libre(x, z, 1.4)) c.pilier(s, 'pilier_racine', x, z, 1.6, 1.6, 15); }, 0.25);
    c.anneau(s, 10, s.hx * 0.72, (x, z, y, i) => { if (c.libre(x, z, 0.9)) { c.pose('champignon_b', x, z, { s: 0.9 + (i % 3) * 0.25 }); if (i % 2) c.lum('spore', x, s.y + 2.6, z, '#9fce62', 9, false); } }, 0.6);
  }
};
const racines: Plan = {
  id: 'racines', name: 'Sanctuaire des Racines', theme: 'racines', level: 10, boss: 'boss_sylvain', roche: true, fixtures: 'lampe_seve', feu: '#ffd06a', portion: 1.2,
  bordure: ['rocher_a', 'champignon_a', 'souche', 'fougere', 'fougere', 'urne'], casse: ['urne', 'champignon_a'], deco: decoRacines,
  salles: [
    S('clairiere', 'entree', 'grotte', 9, 9, { cap: 0, haut: 8, ouvert: true }),
    S('voute', 'combat', 'grotte', 11, 10, { cap: -20, long: 11, dy: 1.5, courbe: -2.5, haut: 9, groupes: ['loup*4', 'guepe*4'] }),
    S('etang', 'combat', 'grotte', 13, 13, { cap: -65, long: 11, dy: -1, haut: 11, estrades: [{ u: 0, v: 5.5, hu: 5, hv: 5, rond: true, h: -0.7, pente: 2.2, eau: -0.22 }, { u: 2, v: -6, hu: 4, hv: 4, rond: true, h: -0.6, pente: 2, eau: -0.2 }], groupes: ['treant! loup*2', 'guepe*5'] }),
    S('terrier', 'tresor', 'grotte', 5, 5, { de: 'etang', cap: 10, long: 9, larg: 2.8, secret: true, coffres: [{ u: 2, v: 0 }] }),
    S('epines', 'piege', 'grotte', 12, 7, { de: 'etang', cap: -100, long: 9, dy: 2, pieges: [{ kind: 'pics', u: -6, v: 0, hu: 1.6, hv: 5, periode: 3 }, { kind: 'pics', u: 0, v: 0, hu: 1.6, hv: 5, periode: 3, phase: 1 }, { kind: 'pics', u: 6, v: 0, hu: 1.6, hv: 5, periode: 3, phase: 2 }] }),
    S('source', 'repos', 'grotte', 7.5, 7.5, { cap: -150, long: 9, dy: 1, haut: 8, ouvert: true, autel: { u: 2.8, v: 0 }, coffres: [{ u: -1, v: 5 }] }),
    S('runes', 'enigme', 'grotte', 10, 9, { cap: 175, long: 9, leviers: 4, haut: 8.5, groupes: ['araignee*4'] }),
    S('meute', 'combat', 'grotte', 12, 12, { cap: 130, long: 10, dy: 1.5, porte: 'levier', haut: 9, groupes: ['loup*4 lycan!', 'treant*2 guepe*3', 'loup*3'] }),
    S('coeur', 'boss', 'grotte', 23, 22, { cap: 170, long: 14, dy: 2, larg: 6.5, porte: 'pack', haut: 17, ouvert: true }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 100, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
  raccourcis: [{ de: 'meute', a: 'clairiere', porte: 'pack', coude: 'droit', larg: 3.4 }],
};

// ───────────── 5. Galeries Noyées : briques vertes, canaux, tuyaux qui crachent
const CANAL = (hu: number, hv = 2.6, v = 0) => ({ u: 0, v, hu, hv, h: -0.85, pente: 1.9, eau: -0.3 });
const decoGaleries: Deco = (c, s) => {
  adosse(c, s, 'tuyau', s.kind === 'boss' ? 9 : 8, 0.35, { s: s.kind === 'boss' ? 1.6 : 1, axe: 1.2 });
  if (s.kind === 'combat' || s.kind === 'enigme') { c.piliers(s, 'pilier_brique', 3, 2, { kv: 0.55 }); c.seme(s, 'champignon_a', 4, { tint: '#8fd0b0' }); c.seme(s, 'props/Cage_Small', 1); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.5)); c.seme(s, 'props/Barrel_Holder', 1); }
  if (s.kind === 'boss') {
    c.anneau(s, 12, s.hx * 0.74, (x, z) => { if (c.libre(x, z, 0.9)) c.pilier(s, 'pilier_brique', x, z, 1.3, 1.6, 14); }, 0.5);
    c.anneau(s, 6, s.hx * 0.88, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('vasque', x, z, '#a9c45a', 1.1); }, 0.5); c.seme(s, 'champignon_b', 5, { axe: 10, tint: '#8fd0b0' });
  }
};
const galeries: Plan = {
  id: 'galeries', name: 'Galeries Noyées', theme: 'galeries', level: 12, boss: 'boss_goulbrak', roche: false, fixtures: 'lanterne', feu: '#e8c46a',
  bordure: ['props/Barrel', 'props/Crate_Wooden', 'props/Bucket_Metal', 'champignon_a', 'cranes', 'eboulis'], casse: ['props/Barrel', 'props/Crate_Wooden'], deco: decoGaleries,
  salles: [
    S('ecluse', 'entree', 'rect', 7.5, 6.5, { cap: 90, haut: 7 }),
    S('collecteur', 'combat', 'rect', 13.5, 9.5, { cap: 90, long: 10, dy: -2.5, haut: 9, estrades: [CANAL(12)], groupes: ['slime*4', 'salamandre*3'] }),
    S('siphon', 'combat', 'octo', 11.5, 11.5, { cap: 0, long: 10, dy: -1.5, haut: 9, estrades: [{ u: 0, v: 0, hu: 9, hv: 9, rond: true, h: -0.8, pente: 2.4, eau: -0.3 }], groupes: ['naga*3', 'slime*4'] }),
    S('cache', 'tresor', 'rect', 4.5, 4.5, { de: 'siphon', cap: 90, long: 8, larg: 3, secret: true, coffres: [{ u: 1.5, v: 0 }], groupes: ['mimic'] }),
    S('vannes', 'enigme', 'rect', 9.5, 9.5, { de: 'siphon', cap: 0, long: 9, leviers: 3, haut: 8, groupes: ['zombie*4'] }),
    S('gaz', 'piege', 'rect', 11.5, 4.5, { cap: -90, long: 9, porte: 'levier', haut: 6, pieges: [-7, -2.3, 2.3, 7].map((u, i) => ({ kind: 'poison' as const, u, v: i % 2 ? 1.4 : -1.4, hu: 1.9, hv: 2.7, periode: 4.4, phase: i * 1.1 })) }),
    S('relais', 'repos', 'rect', 6.5, 6.5, { cap: -90, long: 7, autel: { u: 3.4, v: 0 }, coffres: [{ u: 0, v: -4.8 }] }),
    S('barrage', 'combat', 'rect', 10.5, 14.5, { cap: 180, long: 9, dy: -1.5, haut: 10, estrades: [CANAL(13, 2.8, 5), CANAL(13, 2.8, -5)], groupes: ['naga*3 slime*2', 'salamandre*4', 'naga! zombie*3'] }),
    S('citerne', 'boss', 'rond', 22, 22, { cap: -90, long: 13, dy: -2.5, larg: 7, porte: 'pack', haut: 15, hautLien: 7, estrades: [{ u: 0, v: 0, hu: 19, hv: 19, rond: true, h: -0.7, pente: 3, eau: -0.42 }] }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 0, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
  raccourcis: [{ de: 'barrage', a: 'ecluse', porte: 'pack', coude: 'z' }],
};

// ───────────── 6. Temple Englouti : marbre pâle, mosaïques, miroirs d'eau et coraux
const decoTemple: Deco = (c, s) => {
  const [hu] = c.dims(s);
  if (s.kind === 'combat' || s.kind === 'enigme') { c.piliers(s, 'pilier_marbre', s.kind === 'combat' ? 4 : 2, 2, { ku: 0.72, kv: 0.66 }); c.seme(s, 'corail_a', 3, { tint: '#d9765a' }); c.seme(s, 'corail_b', 2, { tint: '#d9a35a' }); if (s.kind === 'enigme') armillaire(c, s); else c.seme(s, 'pilier_brise', 1); }
  if (s.kind === 'entree') for (const v of [-1, 1]) c.pose('statue_pretresse', ...c.loc(s, hu * 0.55, v * 4.6), { yaw: c.capYaw(s) + Math.PI, s: 0.85 });
  if (s.kind === 'repos') { for (const v of [-1, 1]) c.feu('vasque', ...c.loc(s, 2, v * 3.6), '#8fd8c4'); c.seme(s, 'coquille', 2); }
  if (s.kind === 'tresor') { c.seme(s, 'corail_a', 2, { tint: '#d9765a' }); c.seme(s, 'coquille', 1); }
  if (s.kind === 'boss') {
    const [x, z] = c.loc(s, s.hx * 0.83, 0); c.props.push({ asset: 'statue_pretresse', x, y: s.y - 1, z, yaw: c.capYaw(s) + Math.PI, s: 2.6 }); c.lum('sacre', ...(([a, b]) => [a, s.y + 7, b] as [number, number, number])(c.loc(s, s.hx * 0.55, 0)), '#bfeadb', 22, false);
    bassin(c, s, 'pilier_marbre', 14, s.hx * 0.86, { s: 1.4 }); bouches(c, s, 'coquille', 7.5, 5.2, 1.5);
    c.anneau(s, 6, s.hx * 0.66, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('vasque', x, z, '#8fd8c4', 1.2); }, 0.5); c.seme(s, 'corail_b', 6, { axe: 11, tint: '#d9765a' });
  }
};
const temple: Plan = {
  id: 'temple', name: 'Temple Englouti', theme: 'temple', level: 15, boss: 'boss_nymvara', roche: false, liquide: 'eau', fixtures: 'applique', feu: '#ffd79a',
  bordure: ['props/Vase_2', 'urne', 'corail_a', 'coquille', 'props/Vase_Rubble_Medium'], casse: ['props/Vase_2', 'urne'], deco: decoTemple,
  salles: [
    S('propylees', 'entree', 'rect', 8.5, 8.5, { cap: 180, haut: 9 }),
    S('miroir', 'combat', 'rect', 10.5, 14.5, { cap: 180, long: 10, dy: 2, haut: 10, trous: [{ u: 0, v: 6, hu: 10, hv: 2 }, { u: 0, v: -6, hu: 10, hv: 2 }], groupes: ['naga*4', 'cultiste*3 naga'] }),
    S('marees', 'piege', 'rect', 12.5, 5.5, { cap: 90, long: 8, haut: 7, pieges: [-8, -3, 2, 7].map((u, i) => ({ kind: 'pics' as const, u, v: 0, hu: 1.3, hv: 5, periode: 3.2, phase: i * 0.8 })) }),
    S('jardin', 'combat', 'octo', 13.5, 13.5, { cap: 90, long: 9, dy: -1.5, haut: 12, ouvert: true, trous: [{ u: 0, v: 0, hu: 8, hv: 8, rond: true, interieur: 3.4 }], groupes: ['elementaire*3', 'naga*4', 'slime*4'] }),
    S('conque', 'tresor', 'rond', 5, 5, { de: 'jardin', cap: 180, long: 9, larg: 3, secret: true, coffres: [{ u: 1.8, v: 0 }] }),
    S('ablutions', 'repos', 'octo', 7.5, 7.5, { de: 'jardin', cap: 90, long: 9, porte: 'pack', haut: 9, autel: { u: 3.6, v: 0 } }),
    S('astres', 'enigme', 'rect', 9.5, 9.5, { cap: 0, long: 9, leviers: 4, haut: 9, groupes: ['cultiste*4'] }),
    S('offrandes', 'tresor', 'rect', 5.5, 4.5, { de: 'astres', cap: 90, long: 7, porte: 'levier', coffres: [{ u: 1, v: 0, big: true }] }),
    S('colonnade', 'combat', 'rect', 11.5, 14.5, { de: 'astres', cap: 0, long: 11, dy: 2.5, haut: 11, groupes: ['naga*3 elementaire', 'cultiste*4', 'elementaire! naga*2'] }),
    S('sanctuaire', 'boss', 'rond', 23, 23, { cap: -90, long: 13, dy: 1.5, larg: 7, porte: 'pack', haut: 17, hautLien: 8, trous: [{ u: 0, v: 0, hu: 27, hv: 27, rond: true, interieur: 18 }] }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 0, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
};

// ───────────── 7. Carrière de Sang-Soleil : grès rouge en gradins, ciel ouvert, disque solaire
const decoCarriere: Deco = (c, s) => {
  c.seme(s, 'rocher_a', 2); c.seme(s, 'bloc_taille', 3, { min: 0.8 }); c.seme(s, 'cristal_a', 2, { tint: '#d8412c' });
  if (s.kind === 'combat' || s.kind === 'enigme') { adosse(c, s, 'blocs_tas', 10, 1.5); adosse(c, s, 'echafaudage', 15, 1.3, { decal: 0.9 }); c.seme(s, 'rocher_b', 2); c.seme(s, 'wagonnet', 1); c.seme(s, 'cristal_b', 1, { tint: '#d8412c' }); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.4)); c.seme(s, 'props/Bench', 1); }
  if (s.kind === 'boss') {
    c.anneau(s, 6, s.hx * 0.82, (x, z, y) => { if (c.libre(x, z, 1.2)) c.pose('obelisque', x, z, { yaw: y, s: 1.35 }); });
    c.anneau(s, 6, s.hx * 0.7, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('vasque', x, z, '#ff8a3a', 1.2); }, 0);
    c.pose('statue_golem', ...c.loc(s, s.hx * 0.9, 0), { yaw: c.capYaw(s) + Math.PI, s: 1.9 }); c.pose('grue', ...c.loc(s, 2, s.hx * 0.86), { yaw: c.capYaw(s) - 1.9 }); adosse(c, s, 'blocs_tas', 13, 1.6, { s: 1.2 }); c.seme(s, 'cristal_b', 4, { axe: 12, tint: '#d8412c', max: 1.6 });
  }
};
const sang_soleil: Plan = {
  id: 'sang_soleil', name: 'Carrière de Sang-Soleil', theme: 'carriere', level: 17, boss: 'boss_kharzul', roche: true, fixtures: 'torche', feu: '#ffa552', portion: 1.7,
  bordure: ['bloc_taille', 'eboulis', 'props/Barrel', 'props/Crate_Wooden', 'planches', 'rocher_a'], casse: ['props/Barrel', 'props/Crate_Wooden'], deco: decoCarriere,
  salles: [
    S('rampe', 'entree', 'grotte', 9, 9, { cap: 270, haut: 8, ouvert: true }),
    S('terrasse', 'combat', 'grotte', 12, 11, { cap: 265, long: 12, dy: -3, larg: 6, haut: 8, ouvert: true, groupes: ['bandit*4', 'scorpion*3'] }),
    S('gorge', 'piege', 'grotte', 12, 7, { cap: 285, long: 9, dy: -2, ouvert: true, haut: 9, pieges: [{ kind: 'rochers', u: -6, v: 0, hu: 2.2, hv: 4, periode: 3.6 }, { kind: 'rochers', u: -1, v: 1, hu: 2.2, hv: 4, periode: 3.6, phase: 1.2 }, { kind: 'rochers', u: 5, v: -1, hu: 2.2, hv: 4, periode: 3.6, phase: 2.4 }] }),
    S('fosse', 'combat', 'grotte', 15, 14, { cap: 225, long: 11, dy: -2.5, haut: 10, ouvert: true, estrades: [{ u: 5, v: 7, hu: 5, hv: 5, rond: true, h: 1.6, pente: 3.4 }, { u: -5, v: -7, hu: 4.5, hv: 4.5, rond: true, h: 1.3, pente: 3 }], groupes: ['scarabee*5', 'golem! bandit*2', 'ver*3'] }),
    S('veine', 'tresor', 'grotte', 5, 5, { de: 'fosse', cap: 310, long: 9, larg: 2.8, secret: true, coffres: [{ u: 2, v: 0 }] }),
    S('ombre', 'repos', 'grotte', 7, 7, { de: 'fosse', cap: 180, long: 10, porte: 'pack', autel: { u: 3, v: 0 }, coffres: [{ u: -1, v: 4.6 }] }),
    S('cadran', 'enigme', 'grotte', 10, 10, { cap: 135, long: 10, leviers: 3, haut: 9, ouvert: true, groupes: ['scorpion*3'] }),
    S('taille', 'combat', 'grotte', 13, 12, { cap: 90, long: 11, dy: -2, porte: 'levier', haut: 9, ouvert: true, groupes: ['golem*2', 'bandit*4 scorpion!', 'scarabee*5'] }),
    S('soleil', 'boss', 'grotte', 24, 23, { cap: 95, long: 14, dy: -3, larg: 7, porte: 'pack', haut: 15, ouvert: true }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 90, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
  raccourcis: [{ de: 'taille', a: 'terrasse', porte: 'pack', coude: 'droit', larg: 3.4 }],
};

// ───────────── 8. Tombeau du Roi-Scarabée : grès doré, hiéroglyphes, or et faïence bleue
const decoTombeau: Deco = (c, s) => {
  const [hu, hv] = c.dims(s);
  if (s.kind === 'combat') { c.piliers(s, 'pilier_lotus', 4, 2, { ku: 0.7, kv: 0.5 }); adosse(c, s, 'sarcophage', 8, 1.0, { tint: '#d8a94a' }); c.seme(s, 'canope', 3, { casse: true }); }
  if (s.kind === 'entree') for (const v of [-1, 1]) c.pose('statue_pharaon', ...c.loc(s, hu * 0.5, v * (hv - 2.2)), { yaw: c.capYaw(s) + Math.PI, s: 0.75 });
  if (s.kind === 'enigme') { c.piliers(s, 'obelisque', 2, 2, { ku: 0.4, kv: 0.45, s: 0.7 }); adosse(c, s, 'scarabee', 6, 1.2); armillaire(c, s); }
  if (s.kind === 'repos') { for (const v of [-1, 1]) c.feu('vasque', ...c.loc(s, 1, v * 3.4)); c.seme(s, 'canope', 3, { casse: true }); }
  if (s.kind === 'tresor') { c.seme(s, 'tas_or', 4, { axe: 1.2 }); c.seme(s, 'scarabee', 1); }
  if (s.kind === 'boss') {
    for (const v of [-1, 1]) c.pose('statue_pharaon', ...c.loc(s, hu * 0.8, v * hv * 0.42), { yaw: c.capYaw(s) + Math.PI, s: 2 });
    const [x, z] = c.loc(s, hu * 0.86, 0); c.pose('sarcophage_ouvert', x, z, { yaw: c.capYaw(s) + Math.PI, s: 1.8, tint: '#d8a94a' });
    for (const v of [-0.78, 0.78]) for (const u of [-0.72, -0.36, 0, 0.36]) c.pilier(s, 'pilier_lotus', ...c.loc(s, u * hu, v * hv), 1.45, 1.6, 15);
    for (const v of [-0.6, 0.6]) for (const u of [-0.54, 0, 0.5]) { const [a, b] = c.loc(s, u * hu, v * hv); if (c.libre(a, b, 0.7)) c.feu('vasque', a, b, c.plan.feu, 1.3); }
    c.seme(s, 'tas_or', 9, { axe: 12, max: 1.7 }); c.seme(s, 'scarabee', 3, { axe: 12, max: 1.5 });
  }
};
const tombeau: Plan = {
  id: 'tombeau', name: 'Tombeau du Roi-Scarabée', theme: 'tombeau', level: 20, boss: 'boss_amenkhar', roche: false, fixtures: 'torche', feu: '#ffbe5e',
  bordure: ['canope', 'props/Vase_2', 'urne', 'props/Vase_Rubble_Medium', 'props/Vase_4'], casse: ['canope', 'props/Vase_2', 'urne', 'props/Vase_4'], deco: decoTombeau,
  salles: [
    S('pylone', 'entree', 'rect', 8.5, 8.5, { cap: 0, haut: 9 }),
    S('descente', 'piege', 'rect', 4.5, 13.5, { cap: 0, long: 8, dy: -3, haut: 6.5, pieges: [{ kind: 'pics', u: -8, v: 0, hu: 1.4, hv: 4, periode: 3 }, { kind: 'feu', u: -3, v: 0, hu: 1, hv: 4.2, periode: 3.6, phase: 1 }, { kind: 'pics', u: 2, v: 0, hu: 1.4, hv: 4, periode: 3, phase: 1.5 }, { kind: 'feu', u: 8, v: 0, hu: 1, hv: 4.2, periode: 3.6, phase: 2.6 }] }),
    S('hypostyle', 'combat', 'rect', 15.5, 10.5, { cap: 0, long: 8, dy: -1.5, haut: 11, groupes: ['momie*4', 'scarabee*5', 'cultiste*3 momie'] }),
    S('butin', 'tresor', 'rect', 4.5, 4.5, { de: 'hypostyle', cap: -90, long: 8, larg: 3, secret: true, coffres: [{ u: 1.5, v: 0 }], groupes: ['mimic'] }),
    S('barque', 'combat', 'rect', 9.5, 13.5, { de: 'hypostyle', cap: 90, long: 11, dy: -2, haut: 9, trous: [{ u: 0, v: 7.6, hu: 4.5, hv: 3 }, { u: 0, v: -7.6, hu: 4.5, hv: 3 }], groupes: ['squelette_guerrier*4', 'momie*3 momie!'] }),
    S('ibis', 'repos', 'octo', 7.5, 7.5, { cap: 90, long: 9, porte: 'pack', haut: 8, autel: { u: 3.6, v: 0 } }),
    S('constellations', 'enigme', 'rect', 9.5, 9.5, { cap: 180, long: 9, leviers: 4, haut: 8.5, groupes: ['cultiste*2 scorpion*2'] }),
    S('offrandes', 'tresor', 'rect', 4.5, 5.5, { de: 'constellations', cap: 90, long: 7, porte: 'levier', coffres: [{ u: 1.5, v: 0, big: true }] }),
    S('procession', 'combat', 'rect', 10.5, 14.5, { de: 'constellations', cap: 180, long: 12, dy: -3, haut: 10, groupes: ['momie*4 cultiste', 'scarabee*5', 'golem! momie*2'] }),
    S('trone_or', 'boss', 'rect', 21.5, 23.5, { cap: 180, long: 13, dy: -2, larg: 7, porte: 'pack', haut: 17, hautLien: 8, estrades: [{ u: 20, v: 0, hu: 5, hv: 14, h: 1.1, pente: 2.6 }] }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 90, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
};

// ───────────── 9. Mine de Givrefer : glace bleue, givre sur les étais, lac gelé
const decoGlace: Deco = (c, s) => {
  if (premier(s)) { etais(c); rails(c); }
  c.seme(s, 'stalagmite_a', 3, { tint: '#a9cfe2' }); c.seme(s, 'cristal_a', 3, { tint: '#8fd0ea' }); c.seme(s, 'bloc_glace', s.kind === 'boss' ? 4 : 1, { axe: s.kind === 'boss' ? 12 : 2.2 });
  if (s.kind === 'combat' || s.kind === 'enigme') { c.anneau(s, 3, Math.min(s.hx, s.hz) * 0.62, (x, z) => { c.pilier(s, 'pilier_glace', x, z, 0.9 + c.r() * 0.3); }); c.seme(s, 'wagonnet_plein', 1); c.seme(s, 'cristal_b', 2, { tint: '#8fd0ea' }); c.seme(s, 'stalagmite_b', 2, { tint: '#a9cfe2' }); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.2), '#ffa552', 1.2); c.seme(s, 'props/Bench', 1); }
  if (s.kind === 'boss') {
    c.anneau(s, 9, s.hx * 0.84, (x, z, y, i) => { if (!c.libre(x, z, 1.7)) return; if (i % 3 === 1) { c.pose('cristal_geant', x, z, { tint: '#8fd0ea', s: 1.25 }); c.lum('cristal', x + Math.sin(y) * 2.5, s.y + 3.5, z + Math.cos(y) * 2.5, '#9fd8f0', 15, false); } else c.pilier(s, 'pilier_glace', x, z, 1.8, 1.6, 15); });
    c.anneau(s, 5, s.hx * 0.7, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('brasero', x, z, '#ffa552', 1.4); }, 0.2); c.pose('statue_golem', ...c.loc(s, s.hx * 0.88, 0), { yaw: c.capYaw(s) + Math.PI, s: 1.6, tint: '#a9cfe2' });
  }
};
const givrefer_mine: Plan = {
  id: 'givrefer_mine', name: 'Mine de Givrefer', theme: 'mine_glace', level: 22, boss: 'boss_ymirok', roche: true, fixtures: 'lanterne', feu: '#ffb566', portion: 1.4,
  bordure: ['bloc_glace', 'props/Crate_Wooden', 'props/Barrel', 'eboulis', 'planches', 'props/Bucket_Metal'], casse: ['props/Crate_Wooden', 'props/Barrel'], deco: decoGlace,
  salles: [
    S('seuil', 'entree', 'grotte', 8, 8, { cap: 180, haut: 7.5 }),
    S('galerie', 'combat', 'grotte', 11, 11, { cap: 165, long: 12, dy: -3, courbe: 2, haut: 8, groupes: ['loup*4', 'puglin*4'] }),
    S('crevasse', 'combat', 'grotte', 15, 13, { cap: 215, long: 11, dy: -2, haut: 12, trous: [{ u: 0, v: 0, hu: 4.5, hv: 14 }], groupes: ['elementaire*3', 'orc_guerrier*3', 'golem!'] }),
    S('poche', 'tresor', 'grotte', 5, 5, { de: 'crevasse', cap: 130, long: 9, larg: 2.8, secret: true, coffres: [{ u: 2, v: 0 }] }),
    S('souffles', 'piege', 'grotte', 12, 7, { de: 'crevasse', cap: 265, long: 10, dy: -1.5, pieges: [{ kind: 'gel', u: -6, v: 0, hu: 2, hv: 4, periode: 4 }, { kind: 'gel', u: 0, v: 0, hu: 2, hv: 4, periode: 4, phase: 1.3 }, { kind: 'gel', u: 6, v: 0, hu: 2, hv: 4, periode: 4, phase: 2.6 }], coffres: [{ u: 1, v: 5.2 }] }),
    S('campement', 'repos', 'grotte', 7.5, 7, { cap: 330, long: 9, autel: { u: 3, v: 0 } }),
    S('treuils', 'enigme', 'grotte', 10, 9, { cap: 0, long: 10, dy: -1, leviers: 3, haut: 8, groupes: ['elementaire*3'] }),
    S('geode', 'combat', 'grotte', 13, 12, { cap: 330, long: 11, dy: -2, porte: 'levier', haut: 10, groupes: ['givre_geant! loup*3', 'orc_chaman orc_guerrier*3', 'loup*4'] }),
    S('lac', 'boss', 'grotte', 24, 22, { cap: 290, long: 14, dy: -3, larg: 6.5, porte: 'pack', haut: 19 }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 220, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
  raccourcis: [{ de: 'geode', a: 'seuil', porte: 'pack', coude: 'droit', larg: 3.4 }],
};

// ───────────── 10. Citadelle du Loup Blanc : pierre sombre, bannières, neige par les toits crevés
const decoCitadelle: Deco = (c, s) => {
  const [hu, hv] = c.dims(s);
  if (s.kind !== 'piege') c.murs((p) => p === s.id, 6.5, (x, z, yaw) => { c.props.push({ asset: 'banniere', x: x + Math.sin(yaw) * 0.2, y: s.y + Math.min(s.haut - 0.8, 7.5), z: z + Math.cos(yaw) * 0.2, yaw, s: s.kind === 'boss' ? 1.7 : 1.1, tint: '#8c2a22' }); }, 2.6, 0.97);
  if (s.kind === 'entree') for (const v of [-1, 1]) c.pose('statue_loup', ...c.loc(s, hu * 0.45, v * (hv - 2)), { yaw: c.capYaw(s) + Math.PI, s: 1.3 });
  if (s.kind === 'combat') { c.piliers(s, 'pilier_gothique', 3, 2, { ku: 0.66, kv: 0.56 }); c.seme(s, 'props/WeaponStand', 1); c.seme(s, 'props/Table_Large', 1); c.seme(s, 'props/Dummy', 1); const [x, z] = c.loc(s, 0, hv - 0.8); if (c.libre(x, z, 1)) { c.pose('cheminee', x, z, { yaw: c.capYaw(s) + 90 * D }); const [a, b] = c.loc(s, 0, hv - 1.6); c.lum('foyer', a, s.y + 0.6, b, '#ff9a45', 11); } }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.4)); c.feu('brasero', ...c.loc(s, 0, -3.4)); }
  if (s.kind === 'enigme') { adosse(c, s, 'props/Bookcase_2', 4.5, 0.45); c.piliers(s, 'pilier_gothique', 2, 2, { ku: 0.4, kv: 0.45 }); }
  if (s.kind === 'boss') {
    c.pose('trone', ...c.loc(s, hu * 0.88, 0), { yaw: c.capYaw(s) + Math.PI, s: 1.5 }); for (const v of [-1, 1]) c.pose('statue_loup', ...c.loc(s, hu * 0.8, v * 6.5), { yaw: c.capYaw(s) + Math.PI, s: 2.4 });
    for (const v of [-0.74, 0.74]) for (const u of [-0.7, -0.35, 0, 0.35]) c.pilier(s, 'pilier_gothique', ...c.loc(s, u * hu, v * hv), 1.5, 1.6, 17);
    for (const v of [-0.55, 0.55]) for (const u of [-0.52, 0.1, 0.55]) { const [a, b] = c.loc(s, u * hu, v * hv); if (c.libre(a, b, 0.7)) c.feu('brasero', a, b, c.plan.feu, 1.6); }
  }
};
const loup_blanc: Plan = {
  id: 'loup_blanc', name: 'Citadelle du Loup Blanc', theme: 'citadelle', level: 25, boss: 'boss_fenrath', roche: false, fixtures: 'torche', feu: '#ffa94f',
  bordure: ['props/Barrel', 'props/Crate_Wooden', 'props/WeaponStand', 'props/Bench', 'props/Crate_Metal'], casse: ['props/Barrel', 'props/Crate_Wooden'], deco: decoCitadelle,
  salles: [
    S('barbacane', 'entree', 'rect', 8.5, 9.5, { cap: 0, haut: 9, ouvert: true }),
    S('cour', 'combat', 'rect', 14.5, 13.5, { cap: 0, long: 9, dy: 2, haut: 10, ouvert: true, groupes: ['orc_guerrier*4', 'loup*4', 'orc_chaman bandit*2'] }),
    S('chenil', 'tresor', 'rect', 5.5, 4.5, { de: 'cour', cap: -90, long: 8, larg: 3, secret: true, coffres: [{ u: 1.5, v: 0 }], groupes: ['loup*2'] }),
    S('salle_armes', 'combat', 'rect', 13.5, 9.5, { de: 'cour', cap: 90, long: 9, haut: 9, groupes: ['orc_guerrier*3 orc_chaman', 'lycan*3'] }),
    S('fosse', 'piege', 'rect', 10.5, 10.5, { cap: 90, long: 9, haut: 8, trous: [{ u: 0, v: 6.4, hu: 7.5, hv: 3 }, { u: 0, v: -6.4, hu: 7.5, hv: 3 }], pieges: [-5, 0, 5].map((u, i) => ({ kind: 'lames' as const, u, v: 0, hu: 0.5, hv: 2.8, periode: 2.4, phase: i * 0.8 })) }),
    S('oratoire', 'repos', 'octo', 7.5, 7.5, { cap: 0, long: 10, dy: 3, haut: 9, autel: { u: 3.6, v: 0 }, coffres: [{ u: 0, v: 5 }] }),
    S('bibliotheque', 'enigme', 'rect', 10.5, 9.5, { cap: 0, long: 9, leviers: 3, haut: 9, groupes: ['cultiste*2 bandit*3'] }),
    S('galerie', 'combat', 'rect', 15.5, 9.5, { cap: -90, long: 11, dy: 2, porte: 'levier', haut: 11, groupes: ['lycan*2 loup*3', 'chevalier_demon!', 'orc_guerrier*4'] }),
    S('grande_salle', 'boss', 'rect', 24.5, 20.5, { cap: -90, long: 13, dy: 1.5, larg: 7, porte: 'pack', haut: 18, hautLien: 8, ouvert: true, estrades: [{ u: 23, v: 0, hu: 6, hv: 12, h: 1.2, pente: 2.8 }] }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 0, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
};

// ───────────── 11. Forge d'Obsidienne : fer noir, rigoles de lave, engrenages et creusets
const decoForge: Deco = (c, s) => {
  if (s.kind === 'combat' || s.kind === 'enigme') { c.piliers(s, 'pilier_forge', 3, 2, { ku: 0.7, kv: 0.68 }); c.seme(s, 'props/Anvil_Log', 2); c.seme(s, 'creuset', 1); c.seme(s, 'soufflet', 1); adosse(c, s, 'engrenage', 9, 0.45, { s: 1.2 }); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.6)); c.seme(s, 'props/Anvil_Log', 1); }
  if (s.kind === 'boss') {
    bassin(c, s, 'pilier_forge', 12, s.hx * 0.86, { s: 1.5 }); bassin(c, s, 'engrenage', 12, s.hx * 0.99, { s: 2.6, dy: 1, dec: 0 }); bouches(c, s, 'tuyau', 11, 2.6, 1.5, '#ff7a2b');
    { const [x, z] = c.loc(s, s.hx * 0.9, 0); c.props.push({ asset: 'haut_fourneau', x, y: s.y - 1.2, z, yaw: c.capYaw(s) + Math.PI, s: 1.7 }); } c.lum('forge', ...(([a, b]) => [a, s.y + 3, b] as [number, number, number])(c.loc(s, s.hx * 0.74, 0)), '#ff6a22', 20);
    for (const v of [-1, 1]) { suspend(c, s, 'creuset_suspendu', s.hx * 0.35, v * s.hx * 0.79, 7.5, { s: 1.8 }); c.lum('coulee', ...(([a, b]) => [a, s.y + 3.5, b] as [number, number, number])(c.loc(s, s.hx * 0.35, v * s.hx * 0.79)), '#ff7a2b', 14); }
    c.anneau(s, 6, s.hx * 0.62, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('brasero', x, z, c.plan.feu, 1.4); }, 0);
  }
};
const forge: Plan = {
  id: 'forge', name: "Forge d'Obsidienne", theme: 'forge', level: 27, boss: 'boss_vulkhar', roche: false, liquide: 'lave', fixtures: 'torche', feu: '#ff9440',
  bordure: ['props/Crate_Metal', 'props/Barrel', 'props/Bucket_Metal', 'props/WeaponStand', 'props/Anvil_Log', 'tas_minerai'], casse: ['props/Barrel'], deco: decoForge,
  salles: [
    S('herse', 'entree', 'rect', 8.5, 7.5, { cap: 270, haut: 8 }),
    S('coulees', 'combat', 'rect', 14.5, 11.5, { cap: 270, long: 10, dy: -2.5, haut: 10, trous: [{ u: 0, v: 7, hu: 11, hv: 1.6 }, { u: 0, v: -7, hu: 11, hv: 1.6 }], groupes: ['imp*4', 'chevalier_demon*3'] }),
    S('jets', 'piege', 'rect', 5.5, 13.5, { cap: 180, long: 9, haut: 7, pieges: [-9, -4.5, 0, 4.5, 9].map((u, i) => ({ kind: 'feu' as const, u, v: i % 2 ? 1.6 : -1.6, hu: 0.9, hv: 3.4, periode: 3.4, phase: i * 0.7 })) }),
    S('fonderie', 'combat', 'octo', 14.5, 14.5, { cap: 180, long: 9, dy: -2, haut: 12, trous: [{ u: 0, v: 0, hu: 8.5, hv: 8.5, rond: true, interieur: 4 }], groupes: ['salamandre*4', 'imp*3 chevalier_demon', 'elementaire*3'] }),
    S('coffrefort', 'tresor', 'rect', 4.5, 4.5, { de: 'fonderie', cap: 270, long: 8, larg: 3, secret: true, coffres: [{ u: 1.5, v: 0 }], groupes: ['mimic'] }),
    S('trempe', 'repos', 'octo', 7.5, 7.5, { de: 'fonderie', cap: 90, long: 9, porte: 'pack', haut: 8, autel: { u: 3.6, v: 0 } }),
    S('rouages', 'enigme', 'rect', 9.5, 9.5, { cap: 90, long: 9, leviers: 4, haut: 9, groupes: ['imp*4'] }),
    S('lingots', 'tresor', 'rect', 5.5, 4.5, { de: 'rouages', cap: 180, long: 7, porte: 'levier', coffres: [{ u: 1, v: 0, big: true }] }),
    S('armurerie', 'combat', 'rect', 13.5, 11.5, { de: 'rouages', cap: 90, long: 12, dy: -3, haut: 10, groupes: ['chevalier_demon*3 imp*2', 'golem! salamandre*2', 'imp*4'] }),
    S('enclume', 'boss', 'octo', 23.5, 23.5, { cap: 0, long: 13, dy: -2, larg: 7, porte: 'pack', haut: 18, hautLien: 8, trous: [{ u: 0, v: 0, hu: 27, hv: 27, rond: true, interieur: 18 }] }),
    S('sortie', 'tresor', 'rect', 5.5, 5.5, { cap: 90, long: 8, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
};

// ───────────── 12. Trône de Braise : obsidienne tranchante, lac de lave, ossements de dragon
const decoTrone: Deco = (c, s) => {
  c.seme(s, 'pieu_obsidienne', 3, { min: 0.6 }); c.seme(s, 'cristal_a', 2, { tint: '#ff5a22' }); c.seme(s, 'cranes', 2);
  if (s.kind === 'entree') for (const v of [-1, 1]) c.pose('statue_dragon', ...c.loc(s, 3, v * 5), { yaw: c.capYaw(s) + Math.PI, s: 1.1 });
  if (s.kind === 'combat' || s.kind === 'enigme') { c.anneau(s, 5, Math.min(s.hx, s.hz) * 0.7, (x, z) => { c.pilier(s, 'pilier_basalte', x, z, 0.9 + c.r() * 0.4); }); c.seme(s, 'cote_dragon', 2, { min: 0.6, max: 0.8 }); c.seme(s, 'rocher_b', 1); }
  if (s.kind === 'repos') { c.feu('brasero', ...c.loc(s, 0, 3.4)); c.feu('brasero', ...c.loc(s, 0, -3.4)); }
  if (s.kind === 'boss') {
    for (let i = 0; i < 5; i++) for (const v of [-1, 1]) { const [x, z] = c.loc(s, (i - 1.6) * 5.4, v * (s.hx * 0.68 - Math.abs(i - 2) * 0.9)); if (c.libre(x, z, 0.5)) c.pose('cote_dragon', x, z, { yaw: c.capYaw(s) + (v > 0 ? 90 : -90) * D, s: 1.8 - Math.abs(i - 2) * 0.15 }); }
    bouches(c, s, 'crane_dragon', 13, 6.5, 0.8, '#ff6a22'); bassin(c, s, 'pieu_obsidienne', 14, s.hx * 0.93, { s: 2.2, dy: -1.2 });
    c.pose('crane_dragon', ...c.loc(s, s.hx * 0.66, 0), { yaw: c.capYaw(s) + Math.PI, s: 2.1 }); c.lum('forge', ...(([a, b]) => [a, s.y + 4, b] as [number, number, number])(c.loc(s, s.hx * 0.45, 0)), '#ff6a22', 18);
    c.anneau(s, 8, s.hx * 0.72, (x, z) => { if (c.libre(x, z, 0.6)) c.feu('brasero', x, z, c.plan.feu, 1.5); }, 0.5); c.seme(s, 'pieu_obsidienne', 8, { axe: 12, max: 1.8 });
  }
};
const trone: Plan = {
  id: 'trone', name: 'Trône de Braise', theme: 'trone', level: 30, boss: 'boss_ignaroth', roche: true, liquide: 'lave', fixtures: 'torche', feu: '#ff8438', portion: 1.5,
  bordure: ['eboulis', 'pieu_obsidienne', 'rocher_a', 'cranes', 'urne'], casse: ['urne'], deco: decoTrone,
  salles: [
    S('gueule', 'entree', 'grotte', 9, 9, { cap: 0, haut: 9 }),
    S('scories', 'combat', 'grotte', 12, 12, { cap: 20, long: 12, dy: 2, courbe: -2, haut: 10, groupes: ['imp*5', 'salamandre*3'] }),
    S('fleuve', 'combat', 'grotte', 16, 14, { cap: 65, long: 11, dy: 1.5, haut: 13, trous: [{ u: 0, v: 0, hu: 4.5, hv: 16 }], groupes: ['chevalier_demon*3', 'elementaire*3', 'imp*3 cultiste*2'] }),
    S('oeuf', 'tresor', 'grotte', 5, 5, { de: 'fleuve', cap: -20, long: 9, larg: 2.8, secret: true, coffres: [{ u: 2, v: 0 }] }),
    S('geysers', 'piege', 'grotte', 7, 13, { de: 'fleuve', cap: 110, long: 10, dy: -1.5, pieges: [{ kind: 'lave', u: -7, v: 1, hu: 2, hv: 2.6, periode: 3.8 }, { kind: 'lave', u: -2, v: -1.4, hu: 2, hv: 2.6, periode: 3.8, phase: 1 }, { kind: 'lave', u: 3, v: 1.4, hu: 2, hv: 2.6, periode: 3.8, phase: 2 }, { kind: 'lave', u: 8, v: -1, hu: 2, hv: 2.6, periode: 3.8, phase: 3 }] }),
    S('cendrier', 'repos', 'grotte', 7.5, 7.5, { cap: 165, long: 9, autel: { u: 3, v: 0 }, coffres: [{ u: -1, v: 5 }] }),
    S('sceaux', 'enigme', 'grotte', 10, 10, { cap: 200, long: 10, leviers: 4, haut: 9, groupes: ['cultiste*4'] }),
    S('garde', 'combat', 'grotte', 14, 12, { cap: 150, long: 11, dy: 2, porte: 'levier', haut: 11, groupes: ['chevalier_demon! imp*3', 'salamandre*4', 'elementaire*3 cultiste'] }),
    S('cratere', 'boss', 'grotte', 26, 25, { cap: 100, long: 15, dy: 3, larg: 7, porte: 'pack', haut: 18, ouvert: true, trous: [{ u: 0, v: 0, hu: 29, hv: 29, rond: true, interieur: 21.5 }] }),
    S('sortie', 'tresor', 'grotte', 5.5, 5.5, { cap: 30, long: 9, porte: 'boss', coffres: [{ u: 0, v: 3, big: true }] }),
  ],
};

export const PLANS: Record<Exclude<DungeonId, 'faille'>, Plan> = { cuivre_creux, crypte, ambre_noir, racines, galeries, temple, sang_soleil, tombeau, givrefer_mine, loup_blanc, forge, trone };
