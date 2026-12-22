"""Antlers cut from the CC BY deer sculpt -> one side, base at the origin, in metres (scene axes: Y up, Z forward)."""
import sys, os, numpy as np, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE]
from surface import triangles, edges, adjacency, normals
from glb import GLB
z = np.load(ROOT + "/assets-src/work/antlers_raw.npz"); v, tri = z["v"], triangles(z["f"]); keep = v[tri][:, :, 0].min(1) > 0; tri = tri[keep]; used = np.unique(tri); ix = np.full(len(v), -1); ix[used] = np.arange(len(used)); v, tri = v[used], ix[tri]
# one Loop-like refinement keeps the tines round
def refine(v, t):
    e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); m = len(v) + inv.reshape(3, -1)
    n0 = normals(v, t); mid = (v[u[:, 0]] + v[u[:, 1]]) / 2; d = v[u[:, 1]] - v[u[:, 0]]; mid += ((n0[u[:, 0]] * d).sum(1) - (n0[u[:, 1]] * d).sum(1))[:, None] * -(n0[u[:, 0]] + n0[u[:, 1]]) / 16 * -1 * -1
    return np.vstack([v, mid]), np.vstack([np.stack([t[:, 0], m[0], m[2]], 1), np.stack([t[:, 1], m[1], m[0]], 1), np.stack([t[:, 2], m[2], m[1]], 1), np.stack([m[0], m[1], m[2]], 1)])
v, tri = refine(v, tri); low = v[:, 2] < v[:, 2].min() + .02; base = v[low].mean(0); base[2] = v[:, 2].min(); v = (v - base) * 1.20 / .885
p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); n = normals(p, tri); g = GLB(); a = {"POSITION": g.add(p.astype(np.float32), 34962, bounds=True), "NORMAL": g.add(n.astype(np.float32), 34962)}
g.write(ROOT + "/static/assets3d/parts/antler.glb", dict(scene=0, scenes=[{"nodes": [0]}], nodes=[{"mesh": 0}], meshes=[{"primitives": [{"attributes": a, "indices": g.add(tri.astype(np.uint16).ravel(), 34963)}]}])); print(len(p), p.min(0).round(2), p.max(0).round(2))
