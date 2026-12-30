"""Straighten a sculpture that was posed with a bent back: python unbend.py RAW.npz OUT.npz
Every corner belongs to a place along the body's centre line (from the tip of the tail to the snout). The line is laid straight, the corners go with it, and
the line is corrected until the left side lies where the right side would be in a mirror. Limbs go along with the place they grow from."""
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator


def straighten(v, start, end, rounds=40, guide=None):
    """start, end: rough ends of the body in the ground plane. guide: the corners that say where the middle is (the skin). Returns the straight body, x to the side, z along it."""
    guide = np.ones(len(v), bool) if guide is None else guide; line = np.array([start, end], float); knots = np.linspace(0, 1, 9); pts = line[0] + (line[1] - line[0]) * knots[:, None]
    every, v = v, v[guide][::3]          # the line is found with a third of the skin, then everything is laid along it
    for r in range(rounds):
        if r == rounds - 1: v = every
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); X = PchipInterpolator(s, pts, axis=0, extrapolate=True); fine = np.linspace(0, s[-1], 500); c = X(fine); d = np.gradient(c, fine, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        # nearest place on the line, softly, so limbs far from it do not jump between two places
        g = ((v[:, None, [0, 2]] - c[None]) ** 2).sum(2); near = g.min(1, keepdims=True); w = np.exp(-(g - near) / (.0009 + .10 * near)); w /= w.sum(1, keepdims=True); at = w @ fine; k = np.clip(at / s[-1] * 499, 0, 499); i = np.clip(k.astype(int), 0, 498); f = (k - i)[:, None]; cc = c[i] * (1 - f) + c[i + 1] * f; dd = d[i] * (1 - f) + d[i + 1] * f; dd /= np.linalg.norm(dd, axis=1, keepdims=True); o = v[:, [0, 2]] - cc
        side = o[:, 0] * dd[:, 1] - o[:, 1] * dd[:, 0]; more = o[:, 0] * dd[:, 0] + o[:, 1] * dd[:, 1]; out = np.stack([side, v[:, 1], at + more], 1)
        if r == rounds - 1: return out, pts, s
        # the middle of the back at each knot says how far the line is off
        new = pts.copy()
        for n, q in enumerate(s):
            m = np.abs(at - q) < s[-1] / 26; p = out[m]
            if len(p) < 8: continue
            top = p[:, 1].max(); h = p[p[:, 1] > top - .035]; off = (h[:, 0].min() + h[:, 0].max()) / 2; nrm = np.array([np.interp(q, fine, d[:, 1]), -np.interp(q, fine, d[:, 0])]); new[n] = pts[n] + nrm * off * .6
        new[1:-1] = new[1:-1] * .8 + .1 * (new[:-2] + new[2:]); pts = new
    return out, pts, s


if __name__ == "__main__":
    z = np.load(sys.argv[1]); v = z["v"]; tip, nose = v[np.argmin(v[:, 2])], v[np.argmax(v[:, 2])]; out, pts, s = straighten(v, tip[[0, 2]], nose[[0, 2]])
    from scipy.spatial import cKDTree
    T = cKDTree(out); d, _ = T.query(out * [-1, 1, 1]); q = out[:, 2] / s[-1]
    for a in np.arange(0, 1, .1): m = (q >= a) & (q < a + .1); print(f"{a:.1f}  corners {m.sum():6d}  half width {np.abs(out[m, 0]).max():.3f}  height {out[m, 1].min():.3f} to {out[m, 1].max():.3f}  left against right: {np.median(d[m]) * 1000:.1f} thousandths")
    print("length", s[-1].round(3)); np.savez(sys.argv[2], v=out, tri=z["tri"], length=s[-1])
