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
np.savez_compressed(a[2], w=W)
