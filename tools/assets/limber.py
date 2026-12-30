"""Bringing a scanned animal into the pose it rests in, and opening a mouth that was scanned shut. Used by the scripts of single animals (frog.py)."""
from beast import *
unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)


def frame(d, up): d = unit(d); s = unit(np.cross(up, d)); return np.stack([s, np.cross(d, s), d], 1)


def least(d, to):
    """The smallest turn that brings one direction onto another."""
    a, b = unit(d), unit(to); w = np.cross(a, b); c = a @ b; K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def fold(v, W, B, ix, J, limbs, tilt, pivot):
    """Turns the limbs of both sides bone by bone, in space; the skin follows its weights. limbs: [(bones, {bone: new direction, or (new direction, old up, new up)}, hangs on the body?)]. tilt: how far the body itself is raised in front, about pivot (y, z)."""
    c, s = np.cos(tilt), np.sin(tilt); R0 = np.array([[1, 0, 0], [0, c, s], [0, -s, c]]); p0 = np.array([0, *pivot]); body = lambda p: (np.asarray(p, float) - p0) @ R0.T + p0; q = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; out, rest = np.zeros_like(v), np.ones(len(v)); new = {}
    for D, turns in limbs:
        at = body(J[next(iter(D.values()))[0]])
        for k, (a, b) in D.items():
            h, t = np.array(J[a], float), np.array(J[b], float); g = turns.get(k); R = R0 if g is None else frame(g[0], g[2]) @ frame(t - h, g[1]).T if isinstance(g[0], (tuple, list, np.ndarray)) else least(t - h, g); w = W[:, ix[k + ".L"]] + W[:, ix[k + ".R"]]; out += w[:, None] * ((q - h) @ R.T + at); rest -= w; end = at + R @ (t - h); new[k] = (at, end); at = end
    m = q + 0.; out += rest[:, None] * body(m); out[:, 0] = out[:, 0].clip(0) * np.where(v[:, 0] < 0, -1, 1)
    for b in B:
        n = b["name"]; k = n[:-2]
        if k in new: g = 1 if n.endswith(".L") else -1; b["head"], b["tail"] = (tuple(x * [g, 1, 1]) for x in new[k])
        else: b["head"], b["tail"] = tuple(body(b["head"])), tuple(body(b["tail"]))
    return out, body, R0


def sack(v, up, low, inner, narrow=.42, gap=.05, rows=6):
    """What lies behind parted lips: a roof and a floor that run back from the two edges and meet at depth `inner` (z). Gives corners, triangles, and for each corner how much it follows the jaw and how dark it is."""
    m, k, V, T, jaw, shade, roof, floor = len(up), len(v), [], [], [], [], [up], [low]; wide = np.abs(v[up][:, 0]).max()
    for i in range(1, rows + 1):
        f = i / rows; p = (v[up] + v[low]) / 2; deep = np.stack([p[:, 0] * (1 - narrow * f), p[:, 1], p[:, 2] + (inner - p[:, 2]) * (1 - (1 - f) ** 1.4)], 1); high = gap * np.sin(np.pi * min(f, .86)) * (1 - (p[:, 0] / (wide * 1.05)) ** 2).clip(.1); last = i == rows
        for part, sign in ((roof, 1), (floor, -1)):
            if last and sign < 0: part.append(roof[-1]); continue
            V.append(deep + np.stack([0 * high, sign * high * (not last), 0 * high], 1)); part.append(np.arange(k, k + m)); k += m; jaw.append(np.full(m, .45 if last else float(sign < 0))); shade.append(np.full(m, .6 - .35 * f))
    for part, way in ((roof, 1), (floor, -1)):
        for r0, r1 in zip(part[:-1], part[1:]): q = np.concatenate([np.stack([r0[:-1], r0[1:], r1[1:]], 1), np.stack([r0[:-1], r1[1:], r1[:-1]], 1)]); q = q[(q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2])]; T.append(q[:, ::-1] if way > 0 else q)
    for e, way in ((0, 1), (-1, -1)): q = np.array([w for r0, r1, f0, f1 in zip(roof[:-1], roof[1:], floor[:-1], floor[1:]) for w in ((r0[e], f1[e], r1[e]), (r0[e], f0[e], f1[e])) if len(set(w)) == 3]); T.append(q if way > 0 else q[:, ::-1])
    return np.vstack(V), np.vstack(T), np.concatenate(jaw), np.concatenate(shade)
