"""Prepare accepted sculpts: blender -b -P prep_quads.py -- lion|deer|horse MODEL.glb OUT.npz [vertex budget]

Output: z-up, facing -Y, feet at 0, shoulder height still arbitrary; `claw` marks horn parts (claws, hooves).
"""
import bpy, sys, os, bmesh, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from meshio import save_npz, to_object
kind, src, out = sys.argv[sys.argv.index("--") + 1:][:3]; budget = int((sys.argv[sys.argv.index("--") + 1:] + ["26000"])[3])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
V, F, part, jaw, n = [], [], [], [], 0; pivot = None
for o in list(bpy.context.scene.objects):
    if o.type == "ARMATURE" and kind == "lion":
        b = next(b for b in o.data.bones if b.name.startswith("Maxilar") and "end" not in b.name); pivot = np.array(b.head_local)
for o in list(bpy.context.scene.objects):
    if o.type != "MESH" or o.name.startswith("Icosphere"): continue
    mat = (o.data.materials[0].name if o.data.materials else "").lower()
    if any(k in mat for k in ("logo", "cornea", "iris", "glass", "teeth", "gums")): continue
    me = o.data; c = np.array([p.co for p in me.vertices]); m = np.array(o.matrix_world) if kind != "lion" else np.eye(4)
    if kind == "lion":
        ji = [g.index for g in o.vertex_groups if g.name.startswith("Maxilar")]; w = np.zeros(len(c))
        for p in me.vertices:
            for g in p.groups:
                if g.group in ji: w[p.index] += g.weight
        jaw.append(w)
    V.append(c @ m[:3, :3].T + m[:3, 3]); F += [tuple(i + n for i in p.vertices) for p in me.polygons]; part += [int("hoov" in mat)] * len(c); n += len(c)
v = np.vstack(V); part = np.array(part)
print("RAW", v.min(0).round(2), v.max(0).round(2), "pivot", pivot)
if kind == "lion":
    w = np.concatenate(jaw); ax = np.argsort(np.ptp(v, axis=0)); print("AXES", ax)
    np.savez(out + ".raw.npz", v=v, jaw=w, pivot=pivot)
o = to_object("m", v, F); a = o.data.attributes.new("claw", "INT", "POINT"); a.data.foreach_set("value", part.astype(np.int32))
if kind == "lion": a = o.data.attributes.new("jaw", "FLOAT", "POINT"); a.data.foreach_set("value", w.astype(np.float32))
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=float(np.ptp(v, axis=0).max()) * 2e-5)
seen, comps = set(), []
for s in bm.verts:
    if s in seen: continue
    st, c = [s], []; seen.add(s)
    while st:
        q = st.pop(); c.append(q)
        for e in q.link_edges:
            r = e.other_vert(q)
            if r not in seen: seen.add(r); st.append(r)
    comps.append(c)
comps.sort(key=len, reverse=True)
for c in comps[:24]:
    p = np.array([q.co for q in c]); print("PART", len(c), p.min(0).round(2), p.max(0).round(2))
bm.to_mesh(o.data); me = o.data
vv = np.array([p.co for p in me.vertices]); cl = np.zeros(len(vv), np.int32); me.attributes["claw"].data.foreach_get("value", cl); extra = {}
lab = np.zeros(len(vv), np.int32); bm.verts.index_update()
for i, c in enumerate(comps):
    for q in c: lab[q.index] = i
if kind == "lion": j = np.zeros(len(vv), np.float32); me.attributes["jaw"].data.foreach_get("value", j); extra["jaw"] = j; extra["pivot"] = pivot
save_npz(out, vv, [tuple(p.vertices) for p in me.polygons], claw=cl, lab=lab, **extra); print("RESULT", len(vv), len(me.polygons))
