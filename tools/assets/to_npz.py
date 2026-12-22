"""Convert a downloaded model to welded numpy arrays facing -Y, Z up, feet at 0, height 1.

blender -b -P tools/assets/to_npz.py -- IN.glb OUT.npz [turn_degrees] [--quads]
"""
import bpy, sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from meshio import save_npz
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
objs = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name != "Icosphere"]
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.convert(target="MESH")
if len(objs) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
size = max(o.dimensions)
bpy.ops.mesh.remove_doubles(threshold=size * 1e-6)
if "--quads" in a: bpy.ops.mesh.tris_convert_to_quads(face_threshold=math.radians(60), shape_threshold=math.radians(60))
bpy.ops.object.mode_set(mode="OBJECT")
me = o.data
v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
t = math.radians(float(a[2]) if len(a) > 2 and not a[2].startswith("--") else 0)
v = v @ np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]]).T
v[:, 2] -= v[:, 2].min(); v /= v[:, 2].max()
v[:, 0] -= (v[:, 0].min() + v[:, 0].max()) / 2; v[:, 1] -= (v[:, 1].min() + v[:, 1].max()) / 2
f = [tuple(p.vertices) for p in me.polygons]
from collections import Counter
print("RESULT verts", len(v), "faces", Counter(len(q) for q in f), "bounds", v.min(0).round(3), v.max(0).round(3))
save_npz(a[1], v, f)
