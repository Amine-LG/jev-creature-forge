"""Finish a base: blender -b -P refine.py -- lion|deer|horse PARTS.npz BASE.npz WITHERS_M BUDGET [jaw degrees]"""
import bpy, sys, os, math, bmesh
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from meshio import *
kind, src, out, height, budget, *rest = sys.argv[sys.argv.index("--") + 1:]; height, budget = float(height), int(budget)
z = np.load(src); v, f, lab, claw = z["v"].copy(), z["f"], z["lab"], z["claw"].copy()
faces = [tuple(int(i) for i in q if i >= 0) for q in f]; keep = lab == 0
if kind == "lion":
    a = math.radians(float(rest[0]) if rest else 24); p = z["pivot"].copy(); w = z["jaw"][:, None]
    q = v - p; r = np.stack([q[:, 0], q[:, 1] * math.cos(a) - q[:, 2] * math.sin(a), q[:, 1] * math.sin(a) + q[:, 2] * math.cos(a)], 1); v = v + w * (r - q)
    foot = v[:, 2] < v[:, 2].min() + .12 * np.ptp(v[:, 2]); claw = ((lab > 0) & foot).astype(int); keep |= claw > 0
v[:, 2] -= v[keep][:, 2].min()


def pick(mask, name=None):
    ix = np.full(len(v), -1); ix[mask] = np.arange(mask.sum()); g = [tuple(ix[i] for i in q) for q in faces if all(mask[i] for i in q)]
    return v[mask], g, claw[mask]


if kind == "deer":
    top = 1.072                                        # just above the pedicles
    horn = v[:, 2] > top; hv, hg, _ = pick(horn & (np.abs(v[:, 0]) > .012)); save_npz(os.path.dirname(out) + "/antlers_raw.npz", hv, hg); print("ANTLERS", len(hv), hv.min(0).round(3), hv.max(0).round(3)); keep &= ~horn
vv, g, cl = pick(keep); o = to_object("m", vv, g); at = o.data.attributes.new("claw", "INT", "POINT"); at.data.foreach_set("value", cl.astype(np.int32))
bm = bmesh.new(); bm.from_mesh(o.data); hole = [e for e in bm.edges if e.is_boundary]
if kind == "deer": bmesh.ops.holes_fill(bm, edges=hole, sides=60); bmesh.ops.triangulate(bm, faces=[p for p in bm.faces if len(p.verts) > 4])
bm.to_mesh(o.data); bpy.context.view_layer.objects.active = o
if len(o.data.vertices) < budget: m = o.modifiers.new("s", "SUBSURF"); m.levels = 1; bpy.ops.object.modifier_apply(modifier="s")
me = o.data; co = np.array([p.co for p in me.vertices]); H = np.ptp(co[:, 2]); ymin = co[:, 1].min()
grp = o.vertex_groups.new(name="thin"); cv = np.zeros(len(co), np.int32); me.attributes["claw"].data.foreach_get("value", cv)
head = np.clip((co[:, 1] - ymin) / (.42 * H) - .35, .25, .62); foot = np.where(cv > 0, 1.6 if kind == "lion" else 1, 1)
for i in range(len(co)): grp.add([i], float(min(1, head[i] * foot[i])), "REPLACE")
if len(co) > budget: m = o.modifiers.new("d", "DECIMATE"); m.ratio = budget / len(co); m.vertex_group = "thin"; m.use_symmetry = True; m.symmetry_axis = "X"; bpy.ops.object.modifier_apply(modifier="d")
me = o.data; co = np.array([p.co for p in me.vertices]); cl = np.zeros(len(co), np.int32); me.attributes["claw"].data.foreach_get("value", cl)
s = height / float(np.interp(0, [0], [H])) if False else 1.0
save_npz(out, co, [tuple(p.vertices) for p in me.polygons], claw=cl); print("RESULT", len(co), len(me.polygons), co.min(0).round(3), co.max(0).round(3), "claw", cl.sum())
