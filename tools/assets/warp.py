"""Landmark registration: bend one detailed animal mesh onto measured anatomy.

A biharmonic RBF (phi(r) = r) plus an affine term interpolates every landmark
pair and is the smoothest such map, so skin between landmarks stays continuous.
Pure numpy/scipy. Axes: the animal faces -Y, Z is up, +X is its left.
"""
import numpy as np
from scipy.linalg import lu_factor, lu_solve
from scipy.spatial.distance import cdist


class Warp:
    def __init__(self, src, dst, smooth=0.0, soft=0.0):          # soft: how far from a landmark the bend is rounded off; without it each landmark leaves a small point in the skin
        src, dst = np.asarray(src, float), np.asarray(dst, float)
        # Near-duplicate landmarks make the system singular: keep the first.
        keep = []
        for i, p in enumerate(src):
            if not keep or np.min(np.linalg.norm(src[keep] - p, axis=1)) > 1e-3:
                keep.append(i)
        self.src, dst = src[keep], dst[keep]
        n = len(self.src)
        self.soft = soft; k = self.far(self.src) - smooth * np.eye(n)
        p = np.hstack([np.ones((n, 1)), self.src])
        a = np.block([[k, p], [p.T, np.zeros((4, 4))]])
        self.w = lu_solve(lu_factor(a), np.vstack([dst, np.zeros((4, 3))]))

    def far(self, q): return np.sqrt(cdist(q, self.src) ** 2 + self.soft ** 2) if self.soft else cdist(q, self.src)

    def __call__(self, v):
        out = np.empty_like(v)
        for i in range(0, len(v), 4096):
            q = v[i:i + 4096]
            out[i:i + 4096] = self.far(q) @ self.w[:-4] + np.hstack([np.ones((len(q), 1)), q]) @ self.w[-4:]
        return out


class Pairs:
    """Landmark pairs. Off-midline landmarks are mirrored, so results stay symmetric."""

    def __init__(self):
        self.src, self.dst, self.tag = [], [], []

    def add(self, tag, src, dst):
        for s, d in zip(np.atleast_2d(src), np.atleast_2d(dst)):
            self.src.append(s); self.dst.append(d); self.tag.append(tag)
            if abs(s[0]) > 1e-6:
                m = np.array([-1, 1, 1])
                self.src.append(s * m); self.dst.append(d * m); self.tag.append(tag)

    def solve(self, smooth=0.0):
        return Warp(np.array(self.src), np.array(self.dst), smooth)


def frame(origin, up, side):
    """Orthonormal frame (rows: side, normal, up) for affine part-to-part mapping."""
    u = np.asarray(up, float); u /= np.linalg.norm(u)
    s = np.asarray(side, float); s = s - u * (s @ u); s /= np.linalg.norm(s)
    return np.asarray(origin, float), np.stack([s, np.cross(u, s), u])


def part_map(points, src_frame, dst_frame, scale):
    o, f = src_frame; p, g = dst_frame
    return p + ((points - o) @ f.T * np.asarray(scale)) @ g


def curve_map(points, s, centre_src, curve, radius_scale):
    """Lay a straight part (tail) along a target polyline. s in 0..1 along the part."""
    curve = np.asarray(curve, float)
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve, axis=0), axis=1))]
    t = np.clip(s, 0, 1) * seg[-1]
    c = np.stack([np.interp(t, seg, curve[:, k]) for k in range(3)], 1)
    e = seg[-1] * .04
    d = np.stack([np.interp(np.clip(t + e, 0, seg[-1]), seg, curve[:, k]) - np.interp(np.clip(t - e, 0, seg[-1]), seg, curve[:, k]) for k in range(3)], 1)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.tile([1., 0, 0], (len(points), 1))
    up = np.cross(side, d)          # tail runs +Y at rest: side x forward = up
    off = points - centre_src
    r = np.asarray(radius_scale)[:, None] if np.ndim(radius_scale) else radius_scale
    return c + side * off[:, :1] * r + up * off[:, 2:] * r
