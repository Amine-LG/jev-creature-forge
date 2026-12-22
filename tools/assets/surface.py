"""Mesh maths shared by every family: smoothing, geodesics, groom directions, AO, skin tools."""
import numpy as np
import scipy.sparse as sp
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree


def triangles(f):
    return np.array([(q[0], q[k], q[k + 1]) for q in ([int(i) for i in r if i >= 0] for r in f) for k in range(1, len(q) - 1)], np.int64)


def edges(tri):
    e = np.sort(np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
    return np.unique(e, axis=0)


def adjacency(n, e, weights=None):
    w = np.ones(len(e)) if weights is None else weights
    return sp.csr_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n))


def normals(v, tri):
    n = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    out = np.zeros_like(v)
    for k in range(3): np.add.at(out, tri[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def smooth(v, a, amount, steps=20, lam=.5, mu=-.52):
    """Taubin smoothing: removes creases without shrinking the body. amount in 0..1 per vertex."""
    d = np.maximum(np.asarray(a.sum(1)).ravel(), 1); m = sp.diags(1 / d) @ a; w = np.asarray(amount)[:, None]
    for _ in range(steps):
        v = v + lam * w * (m @ v - v); v = v + mu * w * (m @ v - v)
    return v


def diffuse(x, a, steps, keep=0.0):
    d = np.maximum(np.asarray(a.sum(1)).ravel(), 1); m = sp.diags(1 / d) @ a; x0 = x
    for _ in range(steps): x = (1 - keep) * (.5 * x + .5 * (m @ x)) + keep * x0
    return x


def geodesic(v, e, sources, bridge=.02):
    """Edge-graph geodesic distance. Loose parts (claws) are bridged to the nearest skin."""
    n = len(v); w = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1); g = adjacency(n, e, np.maximum(w, 1e-6))
    k, lab = connected_components(g)
    if k > 1:
        main = np.bincount(lab).argmax(); mi = np.where(lab == main)[0]; tree = cKDTree(v[mi]); extra = []
        for c in range(k):
            if c == main: continue
            ci = np.where(lab == c)[0]; d, j = tree.query(v[ci]); i = d.argmin(); extra.append((ci[i], mi[j[i]], max(d[i], 1e-6)))
        x = np.array(extra); g = g + adjacency(n, x[:, :2].astype(int), x[:, 2])
    return dijkstra(g, indices=np.atleast_1d(sources), min_only=True)


def gradient(v, tri, x):
    """Per-vertex surface gradient of a scalar."""
    p0, p1, p2 = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    n = np.cross(p1 - p0, p2 - p0); a2 = np.maximum((n * n).sum(1, keepdims=True), 1e-18)
    g = (x[tri[:, 0], None] * np.cross(n, p2 - p1) + x[tri[:, 1], None] * np.cross(n, p0 - p2) + x[tri[:, 2], None] * np.cross(n, p1 - p0)) / a2
    area = np.sqrt(a2) / 2; out = np.zeros_like(v)
    for k in range(3): np.add.at(out, tri[:, k], g * area)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def tangent(d, n):
    d = d - n * (d * n).sum(1, keepdims=True)
    return d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)


def bump(x, lo, hi, soft):
    """Smooth 0..1 window, 1 between lo and hi with soft edges."""
    s = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    return s((x - lo) / soft + .5) * s((hi - x) / soft + .5)


def step(x, edge, soft):
    t = np.clip((x - edge) / soft + .5, 0, 1); return t * t * (3 - 2 * t)


def ball(v, p, r, soft=.5, mirror=True):
    q = v.copy(); p = np.asarray(p, float)
    if mirror: q[:, 0] = np.abs(q[:, 0]); p = p * [np.sign(p[0]) or 1, 1, 1]
    d = np.linalg.norm((q - p) / np.asarray(r), axis=1); return 1 - step(d, 1, soft)


def segment_distance(v, a, b):
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(v - a - t[:, None] * (b - a), axis=1), t
