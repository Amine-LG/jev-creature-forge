"""Prepare the canine base sculpt: drop eyeballs, even out density, keep symmetric.

blender -b -P tools/assets/base_canine.py -- work/fennec.npz work/canine_base.npz
"""
import bpy, bmesh, sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from meshio import *
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
v, f = load_any(a[0]); o = to_object("b", v, f)
bm = bmesh.new(); bm.from_mesh(o.data)
claw = bm.verts.layers.int.new("claw"); bm.verts.ensure_lookup_table()
seen, parts = set(), []
for s in bm.verts:
    if s.index in seen: continue
    stack, part = [s], []
    seen.add(s.index)
    while stack:
        q = stack.pop(); part.append(q)
        for e in q.link_edges:
            n = e.other_vert(q)
            if n.index not in seen: seen.add(n.index); stack.append(n)
    parts.append(part)
parts.sort(key=len, reverse=True)
for p in parts:
    c = np.array([q.co for q in p]); print("PART", len(p), c.min(0).round(3), c.max(0).round(3))
drop = []
for p in parts[1:]:
    if len(p) > 500: drop += p                 # eyeballs: replaced by optical eyes at runtime
    else:
        for q in p: q[claw] = 1
bmesh.ops.delete(bm, geom=drop, context="VERTS")
b = [e for e in bm.edges if e.is_boundary]; print("BOUNDARY edges after removing parts", len(b))
# Even out density: smooth-subdivide long edges, twice, away from the fine features.
for limit in (.05, .028, .0165):
    long = [e for e in bm.edges if e.calc_length() > limit]
    bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True, smooth=.55, smooth_falloff="LINEAR")
# The face carries fine markings, so it gets about 5 mm spacing on a real wolf.
for limit in (.0125, .0075):
    long = [e for e in bm.edges if e.calc_length() > limit and all(q.co.y < -.61 and .45 < q.co.z < .74 and abs(q.co.x) < .17 for q in e.verts)]
    bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True, smooth=.5, smooth_falloff="LINEAR")
bmesh.ops.triangulate(bm, faces=[p for p in bm.faces if len(p.verts) > 4])
bm.to_mesh(o.data)
# Thin the over-dense paws, nostrils and ear folds; the face and lids keep their detail.
me = o.data
co = np.array([p.co for p in me.vertices]); near = np.zeros(len(co)); cnt = np.zeros(len(co))
for d in me.edges:
    i, j = d.vertices; L = np.linalg.norm(co[i] - co[j]); near[[i, j]] += L; cnt[[i, j]] += 1
near /= np.maximum(cnt, 1)
eye = np.linalg.norm(np.abs(co) * [1, 0, 0] + co * [0, 1, 1] - [.085, -.735, .588], axis=1) < .06
g = o.vertex_groups.new(name="thin")
for i in np.where((near < .0075) & ~eye)[0]: g.add([int(i)], float(np.clip(1.25 - near[i] / .0075, .15, 1)), "REPLACE")
face = (co[:, 1] < -.62) & (co[:, 2] > .45) & (co[:, 2] < .73) & (np.abs(co[:, 0]) < .165)
g.remove([int(i) for i in np.where(face)[0]])
m = o.modifiers.new("d", "DECIMATE"); m.ratio = .66; m.vertex_group = "thin"; m.use_symmetry = True; m.symmetry_axis = "X"
bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d")
me = o.data; v = np.array([p.co for p in me.vertices]); f = [tuple(p.vertices) for p in me.polygons]
e = np.array([[me.vertices[i].co - me.vertices[j].co for i, j in [tuple(d.vertices)]][0].length for d in me.edges])
print("RESULT", len(v), len(f), "edge percentiles", np.percentile(e, [1, 25, 50, 75, 99]).round(4))
cl = np.zeros(len(v), np.int32); me.attributes["claw"].data.foreach_get("value", cl); print("CLAW", cl.sum())
save_npz(a[1], v, f, claw=cl)
