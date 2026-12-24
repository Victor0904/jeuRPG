// Planche de contrôle des bâtiments rendue par Blender : un exemplaire de chaque type sur sol plat. npx tsx tools/monde/planche.ts [sortie.png]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { construire, VILLAGES } from '../../src/world/settlements';
import type { Placement } from '../../src/world/types';

const cat = JSON.parse(fs.readFileSync('public/assets/decor/catalogue.json', 'utf8')), vus = new Map<string, { style: string; b: (typeof VILLAGES)[number]['bats'][number] }>(), props: Placement[] = [];
for (const v of VILLAGES) for (const b of v.bats) { const k = [b.t, b.t === 'maison' || b.t === 'boutique' ? [b.w, b.d, b.n, !!b.aile, !!b.pierre].join() : ''].join(); if (!vus.has(k)) vus.set(k, { style: v.poi, b }); }
const tous = [...VILLAGES], cols = 7;
[...vus.values()].forEach(({ style, b }, i) => {
  VILLAGES.splice(0, VILLAGES.length, { poi: style, x: 0, z: 0, rues: [], entrees: [], bats: [{ ...b, x: 0, z: 0, yaw: 0 }] });
  for (const p of construire(() => 0, cat, [], [], []).settlements[0].props) if (Math.hypot(p.x, p.z) < 11 && !/fontaine|puits|feu_camp|perso\/lampadaire|Bench/.test(p.asset)) props.push({ ...p, x: p.x + (i % cols - (cols - 1) / 2) * 19, z: p.z + (Math.floor(i / cols) - 2) * 21 });
});
VILLAGES.splice(0, VILLAGES.length, ...tous);
const json = path.resolve('captures/monde/planche.json'); fs.writeFileSync(json, JSON.stringify(props.map((p) => ({ ...p, f: path.resolve('public/assets/decor', cat[p.asset].file) }))));
console.log(vus.size, 'bâtiments,', props.length, 'pièces');
const py = `
import bpy, json, math
from mathutils import Matrix, Vector
S = bpy.context.scene; bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
P = json.load(open(r'${json}', encoding='utf-8')); par = {}
for p in P: par.setdefault(p['f'], []).append(p)
C = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def lin(h): return [(int(h[i:i+2],16)/255)**2.2 for i in (1,3,5)]
for f, l in par.items():
    av = set(bpy.data.objects)
    try: bpy.ops.import_scene.gltf(filepath=f)
    except Exception as e: print('IMPORT', f, str(e)[:120]); continue
    nv = [o for o in bpy.data.objects if o not in av]; M = [(o, o.matrix_world.copy()) for o in nv if o.type == 'MESH']
    for p in l:
        T = Matrix.Translation(C @ Vector((p['x'], p['y'], p['z']))) @ Matrix.Rotation(p['yaw'], 4, 'Z') @ Matrix.Scale(p['s'], 4)
        for o, w in M:
            n = bpy.data.objects.new('p', o.data); n.matrix_world = T @ w; S.collection.objects.link(n)
    for o in nv: bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_plane_add(size=600); m = bpy.data.materials.new('sol'); m.use_nodes = True
b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (0.13, 0.17, 0.06, 1); b.inputs['Roughness'].default_value = 1; bpy.context.object.data.materials.append(m)
s = bpy.data.lights.new('s', 'SUN'); s.energy = 4; s.angle = 0.02; s.color = (1, .87, .7); o = bpy.data.objects.new('s', s); o.rotation_euler = (math.radians(48), 0, math.radians(-38)); S.collection.objects.link(o)
W = bpy.data.worlds.new('w'); W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.45, .6, .8, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .7; S.world = W
c = bpy.data.cameras.new('c'); c.lens = 46; k = bpy.data.objects.new('c', c); k.location = (0, -150, 92); k.rotation_euler = (Vector((0, -4, 0)) - k.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(k); S.camera = k
for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try: S.render.engine = e; break
    except TypeError: pass
S.render.resolution_x = 2200; S.render.resolution_y = 1240; S.render.filepath = r'${path.resolve(process.argv[2] ?? 'captures/monde/planche.png')}'; S.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True)
`;
const script = path.resolve('captures/monde/planche.py'); fs.writeFileSync(script, py);
const base = path.join(process.env.LOCALAPPDATA ?? '', 'Programs/Blender'), exe = process.env.BLENDER ?? path.join(base, fs.readdirSync(base).filter((d) => d.startsWith('blender-')).sort().at(-1)!, 'blender.exe');
console.log(execFileSync(exe, ['-b', '--factory-startup', '--python', script], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((l) => /IMPORT|Error|Saved/.test(l)).slice(0, 12).join('\n'));
