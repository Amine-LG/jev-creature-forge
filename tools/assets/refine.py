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


if kind == "bear":
    v = (v - np.array([0, -.025, 0])) / 11.75; vlist, flist, clist = [v[keep]], None, None
    # The sculpt has no claws: grow five per paw, each a tapered curve as real claws are.
    ix = np.full(len(v), -1); ix[keep] = np.arange(keep.sum()); faces = [tuple(ix[i] for i in q) for q in faces if all(keep[i] for i in q)]; v = v[keep]; claw = np.zeros(len(v), int); body = v.copy()
    for cx, wide, y0, front in ((.243, .112, -.17, True), (.312, .100, .38, False)):
        for k in range(5):
            x = cx + (k / 4 - .5) * wide; near = body[(np.abs(body[:, 0] - x) < .012) & (np.abs(body[:, 2] - .040) < .012) & ((body[:, 1] < y0) if front else (np.abs(body[:, 1] - .30) < .09))]
            if not len(near): continue
            root = np.array([x, near[:, 1].min() + .012, .044]); L = .062 if front else .040; R = .0088 if front else .0075
            for side in (1, -1):
                n0, rings = len(v), 9; pts = []
                for j in range(rings):
                    t = j / (rings - 1); a = -.15 + 1.05 * t; c = root + np.array([(k / 4 - .5) * .012 * t, -L * t, .010 * np.sin(np.pi * min(1, t * 1.1)) - .030 * t * t]); r = R * (1 - t) ** .75 + .0006
                    for q in range(8): w = q / 8 * 2 * np.pi; p = c + np.array([np.cos(w) * r * .62, 0, np.sin(w) * r]); pts.append([p[0] * side, p[1], p[2]])
                v = np.vstack([v, pts]); claw = np.concatenate([claw, np.ones(len(pts), int)])
                for j in range(rings - 1):
                    for q in range(8):
                        a_, b_, c_, d_ = (n0 + j * 8 + q, n0 + j * 8 + (q + 1) % 8, n0 + (j + 1) * 8 + (q + 1) % 8, n0 + (j + 1) * 8 + q); faces.append((a_, b_, c_, d_) if side < 0 else (d_, c_, b_, a_))
    keep = np.ones(len(v), bool)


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
head = np.clip((co[:, 1] - ymin) / (.42 * H) - .35, .25, .62); foot = np.where(cv > 0, 1.6 if kind in ("lion", "bear") else 1, 1)
for i in range(len(co)): grp.add([i], float(min(1, head[i] * foot[i])), "REPLACE")
if len(co) > budget: m = o.modifiers.new("d", "DECIMATE"); m.ratio = budget / len(co); m.vertex_group = "thin"; m.use_symmetry = True; m.symmetry_axis = "X"; bpy.ops.object.modifier_apply(modifier="d")
me = o.data; co = np.array([p.co for p in me.vertices]); cl = np.zeros(len(co), np.int32); me.attributes["claw"].data.foreach_get("value", cl)
s = height / float(np.interp(0, [0], [H])) if False else 1.0
save_npz(out, co, [tuple(p.vertices) for p in me.polygons], claw=cl); print("RESULT", len(co), len(me.polygons), co.min(0).round(3), co.max(0).round(3), "claw", cl.sum())
