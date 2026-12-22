"""Perspective clay renders of a .npz mesh: blender -b -P clay.py -- IN.npz OUT.png [head]"""
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from meshio import *
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
v, f = load_any(a[0]); o = to_object("m", v, f); s = bpy.context.scene
m = bpy.data.materials.new("c"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.42, .38, .35, 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .55; o.data.materials.append(m)
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.65, .72, .8, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .35
for r, e in (((48, 0, 50), 3.2), ((60, 0, -140), 1.2)):
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "SUN")); l.data.energy = e; l.data.angle = .1; l.rotation_euler = [math.radians(q) for q in r]; s.collection.objects.link(l)
s.render.engine = "CYCLES"; s.cycles.samples = 24; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.render.threads_mode = "FIXED"; s.render.threads = 3; s.view_settings.view_transform = "Standard"
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam
H = v[:, 2].max()
if len(a) > 2 and a[2] == "head":
    p = v[(v[:, 2] > H * .62)]; ylo = p[:, 1].min(); T = Vector((0, ylo + .13 * H, H * .83)); dist, lens = 2.2 * H, 135; views = [(90, 5), (45, 8), (5, 3), (150, 25)]
else:
    T = Vector((0, float(v[:, 1].min() + v[:, 1].max()) / 2, H * .48)); dist, lens = 4.2 * H, 85; views = [(90, 3), (35, 8), (0, 4), (145, 15)]
s.render.resolution_x, s.render.resolution_y = 640, 560
for i, (az, el) in enumerate(views):
    az, el = math.radians(az), math.radians(el); d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam.location = T + d * dist; cam.data.lens = lens; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); s.render.filepath = f"{a[1]}.{i}.png"; bpy.ops.render.render(write_still=True)
