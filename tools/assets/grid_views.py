"""Orthographic clay views with a coordinate grid, for placing joints and landmarks by eye.

blender -b -P tools/assets/grid_views.py -- MODEL.(glb|blend|npz) OUT.png [x0 x1 y0 y1 z0 z1]
Axes: the animal faces -Y, Z is up, X is its left. Units are normalised so body height = 1.
"""
import bpy, sys, os, math, json
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
path, out = args[0], args[1]
box = [float(a) for a in args[2:8]] if len(args) >= 8 else None
sys.path.insert(0, os.path.dirname(__file__))
from meshio import load_any, to_object

bpy.ops.wm.read_factory_settings(use_empty=True)
v, f = load_any(path)
print("BOUNDS", v.min(0).round(3), v.max(0).round(3), "verts", len(v))
obj = to_object("m", v, f)
s = bpy.context.scene
lo = np.array(box[0::2]) if box else v.min(0) - .02
hi = np.array(box[1::2]) if box else v.max(0) + .02
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (.7, .74, .8, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
for rot, e in (((50, 0, 60), 2.4), ((40, 0, -130), 1.0)):
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "SUN")); l.data.energy = e; l.data.angle = .05
    l.rotation_euler = [math.radians(r) for r in rot]; s.collection.objects.link(l)
s.render.engine = "CYCLES"; s.cycles.samples = 16; s.cycles.use_denoising = False; s.cycles.max_bounces = 2
s.render.threads_mode = "FIXED"; s.render.threads = 3; s.view_settings.view_transform = "Standard"
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); cam.data.type = "ORTHO"; cam.data.clip_end = 100; s.collection.objects.link(cam); s.camera = cam
c = (lo + hi) / 2
meta = {}
# name: (view direction from camera, horizontal axis, sign, vertical axis)
for name, d, h, sign, u in (("side", (-1, 0, 0), 1, -1, 2), ("front", (0, 1, 0), 0, 1, 2), ("top", (0, 0, -1), 1, -1, 0)):
    W, H = hi[h] - lo[h], hi[u] - lo[u]
    px = 900 / max(W, H)
    s.render.resolution_x, s.render.resolution_y = max(64, int(W * px)), max(64, int(H * px))
    cam.data.ortho_scale = max(W, H)
    dv = Vector(d); cam.location = Vector(c) - dv * 20
    if name == "side": cam.location = Vector((20, c[1], c[2])); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2); 
    elif name == "front": cam.location = Vector((c[0], -20, c[2])); cam.rotation_euler = (math.pi / 2, 0, 0)
    else: cam.location = Vector((c[0], c[1], 20)); cam.rotation_euler = (0, 0, math.pi / 2)
    s.render.filepath = f"{out}.{name}.png"; bpy.ops.render.render(write_still=True)
    # +X camera looking at -X: image right is +Y. Top view rotated the same way: image up is -X.
    hx = [lo[1], hi[1]] if name in ("side", "top") else [lo[0], hi[0]]
    vy = [lo[2], hi[2]] if name in ("side", "front") else [hi[0], lo[0]]
    meta[name] = dict(h=[float(a) for a in hx], v=[float(a) for a in vy])
json.dump(meta, open(out + ".json", "w"))
