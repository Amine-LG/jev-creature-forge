"""Make a straightened sculpture symmetric: python half.py IN.npz OUT.npz left|right      keeps one side, closes it exactly on the middle and mirrors it."""
import sys
import numpy as np


def clip(v, tri, eps):
    """The part of a closed mesh with x >= 0; corners nearer than eps to the middle are laid on it."""
    v = v.copy(); v[np.abs(v[:, 0]) < eps, 0] = 0; s = np.sign(v[:, 0]).astype(int); out = tri[(s[tri] >= 0).all(1) & (s[tri] > 0).any(1)].tolist(); cut = tri[(s[tri] > 0).any(1) & (s[tri] < 0).any(1)]; new, made, n = [], {}, len(v)
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in made: t = v[k[0], 0] / (v[k[0], 0] - v[k[1], 0]); p = v[k[0]] + t * (v[k[1]] - v[k[0]]); p[0] = 0; made[k] = n + len(new); new.append(p)
        return made[k]
    for t in cut:
        poly = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if s[a] >= 0: poly.append(a)
            if s[a] * s[b] < 0: poly.append(mid(a, b))
        out += [[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]
    return np.vstack([v, new]) if new else v, np.array(out)


def mirrored(v, tri):
    used = np.unique(tri); ix = np.full(len(v), -1); ix[used] = np.arange(len(used)); v, tri = v[used], ix[tri]; side = v[:, 0] > 0; other = np.arange(len(v)); other[side] = len(v) + np.arange(side.sum()); V = np.vstack([v, v[side] * [-1, 1, 1]]); return V, np.vstack([tri, other[tri][:, ::-1]])


if __name__ == "__main__":
    z = np.load(sys.argv[1]); v, t = z["v"].copy(), z["tri"]
    if sys.argv[3] == "right": v[:, 0] *= -1; t = t[:, ::-1]
    v, t = clip(v, t, .0012); v, t = mirrored(v, t); v[:, 1] -= v[:, 1].min(); np.savez(sys.argv[2], v=v, tri=t)
    from collections import Counter; c = Counter(map(tuple, np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1).tolist())); print("corners", len(v), "open edges", sum(q == 1 for q in c.values()), "size", np.ptp(v, 0).round(3))
