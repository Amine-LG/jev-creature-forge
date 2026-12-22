"""Turn museum scans into clean closed raw meshes for cutting.   blender -b -P tools/assets/prep_scans.py -- owl|arm

owl: the barn owl leaves its perch, is turned to face forward, and its better half is mirrored.   arm: one sculpted octopus arm, laid along +Z.
"""
import bpy, bmesh, sys, os, math, glob
import numpy as np
from mathutils import Matrix, Vector
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); what = sys.argv[sys.argv.index("--") + 1]; FILE = dict(owl="0e65de", arm="3227dd")[what]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f"{ROOT}/assets-src/{FILE}*/model.glb")[0])
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active; me = o.data; me.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()


def mod(kind, **k):
    m = o.modifiers.new("m", kind)
    for a, b in k.items(): setattr(m, a, b)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)


def cut(point, normal, fill=True):
    bm = bmesh.new(); bm.from_mesh(o.data); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=point, plane_no=normal, clear_outer=True); bm.to_mesh(o.data); bm.free()


def colour():
    """Paint of the original at every vertex, before remeshing."""
    im = bpy.data.images; out = np.zeros((len(me.vertices), 3)); n = np.zeros(len(me.vertices)); uv = me.uv_layers.active.data; px = {}
    for p in me.polygons:
        m = me.materials[p.material_index]; t = next((x.image for x in m.node_tree.nodes if x.type == "TEX_IMAGE" and any(l.to_socket.name == "Base Color" for q in x.outputs for l in q.links)), None) if m else None
        if t is None: continue
        if t.name not in px: a = np.zeros(t.size[0] * t.size[1] * t.channels, np.float32); t.pixels.foreach_get(a); px[t.name] = a.reshape(t.size[1], t.size[0], t.channels)
        a = px[t.name]; h, w = a.shape[:2]
        for l in p.loop_indices: u = uv[l].uv; v = me.loops[l].vertex_index; out[v] += a[int(u[1] * h) % h, int(u[0] * w) % w, :3]; n[v] += 1
    return out / np.maximum(n, 1)[:, None]


if what == "owl":
    t = math.radians(52); me.transform(Matrix.Rotation(-t, 4, "Z")); v = np.array([q.co for q in me.vertices]); skull = (v[:, 2] > .47) & (v[:, 2] < .55); mid = (v[skull][:, 0].min() + v[skull][:, 0].max()) / 2; print("middle", mid)
    me.transform(Matrix.Translation((-mid, 0, 0)))
    # The bird was mounted looking aside: turn the head back over the body before mirroring.
    v = np.array([q.co for q in me.vertices]); near = (v[:, 2] > .425) & (v[:, 2] < .455) & (np.abs(v[:, 0]) < .045); tip = v[near][v[near][:, 1].argmin()]; axis = (v[(v[:, 2] > .47) & (v[:, 2] < .53)][:, 1].min() + v[(v[:, 2] > .47) & (v[:, 2] < .53)][:, 1].max()) / 2; turn = math.atan2(-tip[0], axis - tip[1]); u = np.clip((v[:, 2] - .385) / .05, 0, 1); a = turn * u * u * (3 - 2 * u); print("beak", tip, "head axis y", axis, "turn", math.degrees(turn)); y = v[:, 1] - axis; me.vertices.foreach_set("co", np.stack([v[:, 0] * np.cos(a) - y * np.sin(a), v[:, 0] * np.sin(a) + y * np.cos(a) + axis, v[:, 2]], 1).ravel())
    cut((0, 0, .322), (0, 0, -1)); bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); seen = {}; k = 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for s in bm.verts:
        if s in seen: continue
        stack = [s]; seen[s] = k
        while stack:
            for e in stack.pop().link_edges:
                for q in e.verts:
                    if q not in seen: seen[q] = k; stack.append(q)
        k += 1
    size = np.bincount(list(seen.values())); big = size.argmax(); bmesh.ops.delete(bm, geom=[q for q, c in seen.items() if c != big], context="VERTS"); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.to_mesh(me); bm.free()
    mod("REMESH", mode="VOXEL", voxel_size=.0016); cut((0, 0, 0), (1, 0, 0)); mod("MIRROR", use_axis=(True, False, False), merge_threshold=.0004); mod("REMESH", mode="VOXEL", voxel_size=.0016); mod("SMOOTH", factor=.5, iterations=2); mod("DECIMATE", ratio=.30)
    col = None
else:
    mod("WELD", merge_threshold=1e-5); col0 = colour(); src = np.array([q.co for q in me.vertices]); mod("DECIMATE", ratio=14000 / len(me.polygons)); from mathutils.kdtree import KDTree; kd = KDTree(len(src)); [kd.insert(c, i) for i, c in enumerate(src)]; kd.balance(); col = np.array([np.mean([col0[i] for _, i, _ in kd.find_n(q.co, 5)], 0) for q in me.vertices])
me = o.data; me.calc_loop_triangles(); v = np.array([q.co for q in me.vertices]); tri = np.array([t.vertices for t in me.loop_triangles]); print(what, v.shape, tri.shape, v.min(0), v.max(0)); os.makedirs(f"{ROOT}/assets-src/work", exist_ok=True); np.savez(f"{ROOT}/assets-src/work/{what}_scan.npz", v=v, tri=tri, colour=col if col is not None else np.zeros((len(v), 3)))
