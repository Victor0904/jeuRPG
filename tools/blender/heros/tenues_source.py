# Tenues Peasant et Ranger de Quaternius (CC0) passées au format du jeu : allégées, zones neutres à teinter, une planche 1024.
import glob
from formes import *
from raster import lin, srgb

def couleurs(jeu):
    """zones de couleur de chaque planche source → (masque teinte 1, masque teinte 2), en teinte-saturation-valeur"""
    return {'Ranger': (lambda h, s, v: doux(.17, .20, h) * doux(.50, .46, h) * doux(.18, .30, s), lambda h, s, v: doux(.14, .11, h) * doux(.28, .40, s)), 'Peasant': (lambda h, s, v: doux(.16, .20, h * 0 + .3) * doux(.52, .40, s) * doux(.36, .48, v) * doux(.05, .08, h) * doux(.22, .18, h), lambda h, s, v: doux(.14, .11, h) * doux(.42, .52, s))}[jeu]

def source(nom, jeu, teintes, pieces, miroir=()):
    d = TMP + '/armures'; os.makedirs(d, exist_ok=True); tx = lambda n: lit_image(f'{TENUES}T_{jeu}_{n}.png', 1024)[..., :3]; c, n, o = tx('BaseColor'), tx('Normal'), tx('ORM'); mx, mn = c.max(-1), c.min(-1); s = (mx - mn) / np.maximum(mx, 1e-3); e = np.maximum(mx - mn, 1e-4); r, g, b = c[..., 0], c[..., 1], c[..., 2]; h = np.where(mx == r, (g - b) / e % 6, np.where(mx == g, (b - r) / e + 2, (r - g) / e + 4)) / 6
    f1, f2 = couleurs(jeu); met = o[..., 2]; nm = (1 - doux(.3, .6, met)) * (mx > .06); m1 = f1(h, s, mx) * nm; m2 = f2(h, s, mx) * nm * (1 - m1); l = lin(c); lum = l @ np.array([.3, .55, .15], np.float32); L = lum.copy()
    for m in (m1, m2):
        k = m > .5
        if k.any(): med = np.median(lum[k]); L = np.where(k, np.clip(lum / med, .12, 2.4) ** 1.1 / 1.6, L); print(f'  {nom} : zone {k.mean():.2f}, clarté médiane {med:.3f}')
    k = np.maximum(m1 > .5, m2 > .5)[..., None]; C = np.where(k, L[..., None] * .85 + .15 * l / np.maximum(lum, 1e-3)[..., None] * L[..., None], l * 1.15) * (.22 + .78 * o[..., :1] ** 1.5) * 1.05
    ecrit_png(f'{d}/{nom}.couleur.png', srgb(np.clip(C, 0, 1))); ecrit_png(f'{d}/{nom}.relief.png', np.stack([n[..., 0], n[..., 1], np.clip(o[..., 1], .15, 1)], -1)); ecrit_png(f'{d}/{nom}.matiere.png', np.stack([met, .5 + .5 * m1 - .5 * m2, 0 * met], -1))
    fiches = {}
    for x, S in (('f', 'Female'), ('m', 'Male')):
        vide()
        for slot, (label, tier, hides, src) in pieces.items():
            V, N, U, W, F, n0 = [], [], [], [], [], 0
            for q in src:
                sens = q[-1] if q[-1] in '<>' else ''; ms, arm = importe(next(f for f in glob.glob(TENUES + f'{S}_{jeu}_*.gltf') if f.lower().replace('pauldrons', 'pauldron').endswith('_' + q.rstrip('<>').lower() + '.gltf')))
                pg, co = (np.array(arm.matrix_world @ arm.data.bones[b].head_local)[0] for b in ('hand_l', 'lowerarm_l'))
                for o_ in ms:
                    o_.shape_key_clear()
                    n_ = len(o_.data.polygons); cible = {'Boots': 2400, 'Bracer': 1500, 'Feet': 1500, 'Arms': 2000}.get(q.split('_')[-1].rstrip('<>'), 2600) * 1.2
                    if n_ > cible: m = o_.modifiers.new('d', 'DECIMATE'); m.ratio = cible / n_; bpy.context.view_layer.objects.active = o_; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
                    me = o_.data; me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T); T = T.reshape(-1, 3); iv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', iv); P = pos(o_)[iv][:, [0, 2, 1]] * [1, 1, -1]; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); nn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3) @ np.array(o_.matrix_world.to_3x3()).T; nn = nn[:, [0, 2, 1]] * [1, 1, -1]; w = np.pad(poids(o_, OS), ((0, 0), (0, NO - len(OS))))[iv]; ax = np.abs(P[T][:, :, 0]).max(1)
                    if sens: T = T[ax < pg - .03] if sens == '<' and jeu == 'Ranger' else T[ax < co + .06] if sens == '<' else T[(ax >= co + .06) & (ax < pg + .02)]
                    if not len(T): continue
                    u = np.unique(T); r_ = np.full(len(iv), -1); r_[u] = np.arange(len(u)); w = w[u]; w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
                    for m in (1, -1) if slot in miroir else (1,): V.append(P[u] * [m, 1, 1]); N.append(nn[u] * [m, 1, 1]); U.append(np.stack([uv[u, 0], 1 - uv[u, 1]], -1)); W.append(w if m > 0 else w[:, MIR]); F.append((r_[T] if m > 0 else r_[T][:, ::-1]) + n0); n0 += len(u)
                for o_ in list(bpy.data.objects): bpy.data.objects.remove(o_)
            V, N, U, W, F = map(np.concatenate, (V, N, U, W, F)); ecrit_glb(f'{d}/{nom}_{slot}_{x}.glb', slot, V, N, U, W, F); print(f'    {nom}_{slot}_{x} {len(F)} triangles')
            k = dict(serre=SERRE) if slot == 'tete' else {}
            fiches[f'{nom}_{slot}'] = dict(slot=slot, armor=nom.split('_')[0], tier=tier, label=label, hides=hides, **k, files={y: f'equipement/armures/{nom}_{slot}_{y}.glb' for y in 'fm'}, tintable=True, planche=f'equipement/armures/{nom}', teintes=teintes)
    ecrit_fiches(nom, fiches)
