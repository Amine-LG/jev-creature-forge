"""Bone-heat skin weights: blender -b -P autoweights.py -- mesh.npz skeleton.json out.npz"""
import bpy, sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from meshio import *
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
v, f = load_any(a[0]); sk = json.load(open(a[1])); S = 10.0     # heat solver behaves better on larger meshes
o = to_object("m", v * S, f)
# Weld a watertight proxy for the solver; copy results back by index.
arm = bpy.data.armatures.new("a"); ao = bpy.data.objects.new("a", arm); bpy.context.scene.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode="EDIT")
for b in sk["bones"]:
    e = arm.edit_bones.new(b["name"]); e.head = [c * S for c in b["head"]]; e.tail = [c * S for c in b["tail"]]; e.use_deform = b.get("deform", True)
for b in sk["bones"]:
    if b["parent"]: arm.edit_bones[b["name"]].parent = arm.edit_bones[b["parent"]]
bpy.ops.object.mode_set(mode="OBJECT")
o.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
names = [b["name"] for b in sk["bones"]]; W = np.zeros((len(v), len(names)))
gi = {g.index: names.index(g.name) for g in o.vertex_groups if g.name in names}
for p in o.data.vertices:
    for g in p.groups:
        if g.group in gi: W[p.index, gi[g.group]] = g.weight
print("RESULT unweighted", int((W.sum(1) < 1e-4).sum()), "of", len(v))

# Ambient occlusion from the fur surface outward (ground handled at runtime).
from mathutils.bvhtree import BVHTree
from mathutils import Vector
bvh = BVHTree.FromPolygons([tuple(p) for p in v], [tuple(int(i) for i in q if i >= 0) for q in f])
nr = np.zeros((len(v), 3)); o.data.vertices.foreach_get("normal", nr.ravel()) if False else None
nr = np.array([p.normal for p in o.data.vertices]); k = np.arange(40); y = 1 - (k + .5) / 40 * 2; r = np.sqrt(1 - y * y); t = k * 2.399963
dirs = np.stack([np.cos(t) * r, np.sin(t) * r, y], 1); size = np.ptp(v[:, 2]); ao = np.zeros(len(v))
for i in range(len(v)):
    c = dirs @ nr[i]; org = Vector(v[i] + nr[i] * size * .010); tot = hit = 0
    for j in np.where(c > .08)[0]:
        tot += c[j]; h = bvh.ray_cast(org, Vector(dirs[j]), size * .55)
        if h[0] is not None: hit += c[j] * (1 - h[3] / (size * .55)) ** .5
    ao[i] = 1 - hit / max(tot, 1e-6)
print("RESULT ao", ao.min(), ao.mean())
np.savez_compressed(a[2], w=W, ao=ao)
