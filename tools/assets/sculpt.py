"""Heads sculpted by code: a smooth distance field on a grid, meshed as surface nets, written as a part. No scan, no licence.
python sculpt.py dinosaur|owl OUT_DIR [WORK_DIR]      (compress afterwards: npx gltf-transform meshopt IN OUT --level high)"""
import sys
import numpy as np
import cut_parts
from cut_parts import *
N24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]
sm = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)      # smooth union
cutout = lambda a, b, k: -sm(-a, b, k)                                                        # a without b
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


class Field:
    """x to the side (mirrored), f forward, z up, on a grid of step h."""
    def __init__(s, lo, hi, h): s.lo, s.h = np.array(lo, float), h; ax = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]; s.x, s.f, s.z = np.meshgrid(*ax, indexing="ij"); s.ax = np.abs(s.x); s.d = np.full(s.x.shape, 9.0)
    def ball(s, c, r): r = np.broadcast_to(np.asarray(r, float), 3); q = np.sqrt(((s.ax - c[0]) / r[0]) ** 2 + ((s.f - c[1]) / r[1]) ** 2 + ((s.z - c[2]) / r[2]) ** 2); g = np.sqrt(((s.ax - c[0]) / r[0] ** 2) ** 2 + ((s.f - c[1]) / r[1] ** 2) ** 2 + ((s.z - c[2]) / r[2] ** 2) ** 2); return q * (q - 1) / np.maximum(g, 1e-6)
    def rod(s, a, b, ra, rb, squash=1.0):
        a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((s.ax - a[0]) * d[0] + (s.f - a[1]) * d[1] + (s.z - a[2]) * d[2]) / (d @ d), 0, 1)
        return np.sqrt(((s.ax - a[0] - d[0] * t) * squash) ** 2 + (s.f - a[1] - d[1] * t) ** 2 + (s.z - a[2] - d[2] * t) ** 2) - (ra + (rb - ra) * t)
    def ring(s, c, n, R, r): n = np.array(n, float) / np.linalg.norm(n); p = np.stack([s.ax - c[0], s.f - c[1], s.z - c[2]], -1); a = p @ n; return np.hypot(np.sqrt(np.maximum((p ** 2).sum(-1) - a * a, 0)) - R, a) - r
    def loft(s, rows, n=2.6):
        """rows of (f, top, bottom, half width): rounded boxes swept forward"""
        R = np.array(rows, float); from scipy.interpolate import PchipInterpolator as P; f = np.clip(s.f, R[0, 0], R[-1, 0]); t, b, w = (P(R[:, 0], R[:, k])(f) for k in (1, 2, 3)); hh = np.maximum((t - b) / 2, 1e-3); w = np.maximum(w, 1e-3); q = ((s.ax / w) ** n + np.abs((s.z - (t + b) / 2) / hh) ** n) ** (1 / n); g = np.sqrt(sum(k ** 2 for k in np.gradient(q, s.h))); d = (q - 1) / np.maximum(g, 1 / np.maximum(w, hh)); out = np.maximum(R[0, 0] - s.f, s.f - R[-1, 0]); return np.where(out > 0, np.sqrt(np.maximum(d, 0) ** 2 + out ** 2), d)
    def read(s, F, p):
        from scipy.ndimage import map_coordinates; return map_coordinates(F, ((p - s.lo) / s.h).T, order=1, mode="nearest")
    def mesh(s, F):
        """Surface nets: one vertex per crossed cell, quads across crossed edges, then pulled onto the surface."""
        inside = F < 0; n = F.shape; c = np.zeros(tuple(k - 1 for k in n)); P = np.zeros(c.shape + (3,)); I = np.stack(np.meshgrid(*[np.arange(k - 1) for k in n], indexing="ij"), -1).astype(float)
        cs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda A, o: A[tuple(slice(o[d], n[d] - 1 + o[d]) for d in range(3))]
        for a in cs:
            for d in range(3):
                if a[d]: continue
                b = list(a); b[d] = 1; A, B = at(F, a), at(F, b); hit = (A < 0) != (B < 0); t = np.where(hit, A / np.where(hit, A - B, 1), 0); e = np.array(a, float) + np.eye(3)[d] * t[..., None]; P += np.where(hit[..., None], e, 0); c += hit
        on = c > 0; ids = np.full(c.shape, -1); ids[on] = np.arange(on.sum()); v = (I[on] + P[on] / c[on][:, None]) * s.h + s.lo; tris = []
        for d in range(3):
            u, w = (d + 1) % 3, (d + 2) % 3; sl = [slice(1, -1)] * 3; sl[d] = slice(0, -1); hi = list(sl); hi[d] = slice(1, None); A, B = inside[tuple(sl)], inside[tuple(hi)]; q = np.argwhere(A != B); o = q + np.array([0 if k == d else 1 for k in range(3)]); fl = A[tuple(q.T)]
            def cell(du, dw): r = o.copy(); r[:, u] -= du; r[:, w] -= dw; return ids[tuple(r.T)]
            a, b, e, g = cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0); quad = np.stack([a, b, e, g], 1); quad[~fl] = quad[~fl][:, ::-1]; tris += [quad[:, [0, 1, 2]], quad[:, [0, 2, 3]]]
        tri = np.vstack(tris); G = np.gradient(F, s.h)
        for _ in range(3): g = np.stack([s.read(k, v) for k in G], 1); L = np.maximum((g ** 2).sum(1), .2); v = v - np.clip(s.read(F, v) / L, -s.h * .4, s.h * .4)[:, None] * g
        return v, tri


def unpinch(v, tri):
    """Where two sheets of skin touch along an edge, give each sheet its own vertices."""
    v, tri = v.copy(), tri.copy(); e = np.sort(np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True)
    for p in np.unique(u[c > 2]):
        fs = np.where((tri == p).any(1))[0]; share = {}; par = {i: i for i in fs}
        def root(i):
            while par[i] != i: i = par[i]
            return i
        for i in fs:
            for q in tri[i]: share.setdefault(q, []).append(i)
        for q, k in share.items():
            if q != p and len(k) == 2: par[root(k[0])] = root(k[1])
        fans = {}
        for i in fs: fans.setdefault(root(i), []).append(i)
        for g in list(fans.values())[1:]: tri[g] = np.where(tri[g] == p, len(v), tri[g]); v = np.vstack([v, v[p:p + 1]])
    return v, tri


def cone(root, tip, r, back, sides=6, rings=4):
    """A closed, slightly curved tooth, sunk into the jaw at its root."""
    root, tip = np.array(root, float), np.array(tip, float); d = tip - root; L = np.linalg.norm(d); d /= L; a = np.cross(d, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); pts, f = [], []
    for k in range(rings):
        t = k / rings; c = root + d * L * t + np.array(back) * t * t; w = r * (1 - t ** 1.5)
        for j in range(sides): q = j / sides * 2 * np.pi; pts.append(c + (a * np.cos(q) + b * 1.35 * np.sin(q)) * w)
    pts += [tip + np.array(back), root]; n = rings * sides
    for k in range(rings - 1):
        for j in range(sides): p, q = k * sides + j, k * sides + (j + 1) % sides; f += [[p, q, q + sides], [p, q + sides, p + sides]]
    for j in range(sides): e = (rings - 1) * sides; f += [[e + j, e + (j + 1) % sides, n], [(j + 1) % sides, j, n + 1]]
    pts, f = np.array(pts), np.array(f); vol = np.einsum("ij,ij->i", pts[f[:, 0]], np.cross(pts[f[:, 1]], pts[f[:, 2]])).sum(); return pts, f if vol > 0 else f[:, ::-1]


def dinosaur(h=.0048):
    S = Field((-.135, .225, .56), (.135, .83, .95), h); n0, n1 = np.array([0, .295, .735]), np.array([0, .425, .800]); eye, er, gaze = np.array([.0455, .590, .8600]), .0170, np.array([.80, .58, .06]); gaze /= np.linalg.norm(gaze)
    upper = [(.33, .800, .745, .020), (.40, .862, .752, .046), (.445, .886, .757, .064), (.49, .900, .758, .074), (.55, .901, .757, .071), (.60, .884, .752, .058), (.66, .862, .750, .048), (.72, .846, .744, .043), (.765, .832, .738, .038), (.788, .815, .742, .028), (.80, .792, .754, .012)]
    lower = [(.455, .775, .712, .040), (.50, .764, .692, .062), (.56, .752, .688, .058), (.62, .742, .692, .049), (.70, .731, .691, .041), (.75, .724, .688, .035), (.775, .721, .692, .025), (.786, .714, .702, .010)]
    d = S.loft(upper, 2.7); d = sm(d, S.ball([.036, .487, .795], [.040, .060, .062]), .03); d = sm(d, S.rod([.052, .50, .795], [.046, .63, .778], .014, .009), .016)
    d = cutout(d, S.ball([.060, .668, .812], [.017, .034, .021]), .014); d = cutout(d, S.ball([.088, .515, .858], [.018, .030, .022]), .016)      # the hollow before the eye, the temple
    jaw = S.loft(lower, 2.5); d = np.minimum(sm(d, jaw, .0025), S.loft([(f, z + .004, z - .022, max(.002, w - .013)) for f, z, w in [(.47, .765, .055), (.56, .756, .058), (.62, .750, .050), (.70, .743, .042), (.755, .737, .035), (.775, .735, .022)]], 2.4)); mouth = d.copy()
    d = sm(d, S.rod([.046, .515, .882], [.0545, .586, .884], .012, .0135), .022); d = sm(d, S.rod([.0545, .586, .884], [.040, .655, .860], .0135, .008), .020)                # brow, overhanging the eye
    for i in range(7): q = i / 6; d = sm(d, S.ball([.026 - .008 * q, .640 + .118 * q, .866 - .031 * q], .0095 - .002 * q), .008)                                       # low knobs along the snout
    neck = sm(S.rod(n0 - (n1 - n0) * .6, n1, .072, .072, 1.08), S.rod(n0 + (n1 - n0) * .55, n1 + [0, .02, .004], .086, .080, 1.06), .02)            # wider above the join, so the skin of the trunk ends inside it
    neck = sm(neck, S.rod([0, .30, .705], [0, .475, .745], .056, .044), .05); d = sm(d, neck, .060)
    for i in range(5): q = i / 4; d = sm(d, S.ball([0, .275 + .125 * q, .817 + .062 * q], [.010, .015, .012]), .012)
    d = sm(d, S.ring(eye + gaze * er * .30, gaze, er * 1.08, .0052), .007); d = cutout(d, S.rod(eye, eye + gaze * er * 3, er * .86, er * 1.05), .003); d = np.maximum(d, er * .975 - np.sqrt((S.ax - eye[0]) ** 2 + (S.f - eye[1]) ** 2 + (S.z - eye[2]) ** 2))
    nos = [.0265, .770, .806]; d = sm(d, S.ball([.022, .768, .808], [.012, .018, .013]), .010); d = cutout(d, S.ball(nos, [.0075, .0105, .0065]), .004)
    a = (n1 - n0) / np.linalg.norm(n1 - n0); plane = (n0[1] - S.f) * a[1] + (n0[2] - S.z) * a[2] - .012; d = -sm(-d, -plane, .010); from scipy.ndimage import gaussian_filter; d = gaussian_filter(d, .55)
    v, tri = unpinch(*S.mesh(d)); _, lab = connected_components(adjacency(len(v), edges(tri))); big = np.bincount(lab).argmax(); keep = lab == big; new = np.cumsum(keep) - 1; tri = new[tri[keep[tri].all(1)]]; v = v[keep]; n = len(v)
    nr = np.stack([S.read(k, v) for k in np.gradient(d, S.h)], 1); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); ao = np.ones(n)
    for r, w in ((.008, .30), (.018, .30), (.036, .25), (.065, .2)): ao -= w * np.clip(1 - S.read(d, v + nr * r) / r, 0, 1)
    x, f, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; g = lambda c, r, soft=.5: 1 - ss(1 - soft, 1 + soft, np.sqrt(((x - c[0]) / r[0]) ** 2 + ((f - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2))
    t = ((v - n0) @ a) / np.linalg.norm(n1 - n0); W = np.zeros((n, 4)); W[:, 1] = ss(.50, 1.05, t); W[:, 0] = 1 - W[:, 1]; hd = ss(.80, 1.20, t); line = np.interp(f, [.47, .56, .62, .70, .755, .80], [.768, .754, .747, .7375, .731, .728]); snout = ss(.585, .655, f); low = 1 - ss(-.004, .004, z - line); ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); r = {}
    r["lid"] = hd * (1 - ss(er * 1.10, er * 1.50, ed)); r["browspot"] = hd * g([.055, .588, .892], [.022, .062, .016]) * (1 - r["lid"]); r["eyering"] = hd * (1 - ss(er * 1.6, er * 2.4, ed)) * (1 - r["lid"] - r["browspot"]).clip(0); r["nose"] = g(nos, [.013, .017, .012]); free = (1 - r["lid"] - r["browspot"] - r["eyering"] - r["nose"]).clip(0) * hd
    r["lip"] = free * ss(.50, .54, f) * (1 - ss(.0055, .0105, np.abs(z - line))); free = free - r["lip"]; r["chin"] = free * low; free = free * (1 - low); top = ss(.72, .92, nr[:, 2]); r["bridge"] = free * snout * top; r["muzzle"] = free * snout * (1 - top); r["cheek"] = free * (1 - snout) * (1 - ss(.850, .875, z)); r["forehead"] = free * (1 - snout) * ss(.850, .875, z)
    rest = 1 - hd; up = nr @ np.array([0, -a[2], a[1]]); r["nape"] = rest * ss(.35, .75, up); r["throat"] = rest * ss(.35, .75, -up); r["ruff"] = (rest - r["nape"] - r["throat"]).clip(0); R = np.stack([r.get(k, np.zeros(n)) for k in N24], 1); R /= np.maximum(R.sum(1, keepdims=True), 1e-6)
    cap = (np.abs((v - n0) @ a + .012) < h * .55).astype(float); claw = np.zeros(n); V, T, at = [v], [tri], [dict(W=W, ao=ao.clip(.12, 1), R=R, cap=cap, claw=claw)]; total = n
    def width(rows, f_, z_, p): Q = np.array(rows); t_, b_, w_ = (np.interp(f_, Q[:, 0], Q[:, k]) for k in (1, 2, 3)); return w_ * max(0, 1 - abs((z_ - (t_ + b_) / 2) / ((t_ - b_) / 2)) ** p) ** (1 / p)
    teeth = []                                                                                           # upper row hangs over the lower lip, lower row stands between
    for i in range(12): f_ = .585 + .0165 * i; zb = np.interp(f_, [q[0] for q in upper], [q[2] for q in upper]) + .007; L = .017 + .013 * np.sin(np.pi * min(1, i / 9)) ** 1.0 + (.003 if i % 2 else 0); w = width(upper, f_, zb + .002, 2.7); teeth.append(([w * .93, f_, zb], [w * .93 + .003, f_ + .001, zb - L], .0058 + .05 * (L - .017), [0, -.005, 0]))
    teeth.append(([.0085, .7935, .754], [.0085, .7955, .732], .0052, [0, -.004, 0]))
    for i in range(9): f_ = .612 + .0165 * i; zb = np.interp(f_, [q[0] for q in lower], [q[1] for q in lower]) - .007; w = width(lower, f_, zb - .002, 2.5); L = .013 + .006 * np.sin(np.pi * i / 8); teeth.append(([w * .90, f_, zb], [w * .90 + .001, f_, zb + L + .003], .0046, [0, -.003, 0]))
    for root, tip, r_, back in teeth:
        for s in (1, -1):
            p, q = cone(np.array(root) * [s, 1, 1], np.array(tip) * [s, 1, 1], r_, back); k = len(p); V.append(p); T.append(q + total); total += k; l = np.zeros((k, 24)); l[:, N24.index("lip")] = 1; at.append(dict(W=np.tile([0, 1., 0, 0], (k, 1)), ao=np.full(k, .95), R=l, cap=np.zeros(k), claw=np.full(k, -1.)))
    v, tri = np.vstack(V), np.vstack(T); A = {k: np.concatenate([q[k] for q in at]) for k in at[0]}; v = v * [1, -1, 1]; tri = tri[:, ::-1]; A["dir"] = np.tile([0, 1., -.12], (len(v), 1)) + np.stack([np.sign(v[:, 0]) * .15, 0 * v[:, 0], 0 * v[:, 0]], 1)
    out = lambda p: [float(p[0]), -float(p[1]), float(p[2])]; B = [dict(i=0, name="neck2", parent=-1, head=out(n0), tail=out(n1)), dict(i=1, name="head", parent=0, head=out(n1), tail=[0, -.800, .770])] + [dict(i=2 + k, name=q, parent=1, head=[.050 * s, -.475, .860], tail=[.075 * s, -.455, .890]) for k, (q, s) in enumerate((("ear.L", 1), ("ear.R", -1)))]
    write("head_dinosaur", v, tri, A, B, dict(kind="head", donor="dinosaur", height=.75, eye=out(eye), eyeRadius=er, gaze=out(gaze), squint=.0, horn=[.034, -.525, .900]))


def owl(h=.0025):
    """The barn owl scan with a new face: wide flat disc with a soft rim, big eyes that look ahead, a small beak half buried between them."""
    import cut_scans; from scipy.spatial import cKDTree; got = {}; keep_, cut_scans.write = cut_scans.write, lambda name, *a: got.update({name: a}); cut_scans.owl(); cut_scans.write = keep_
    v0, t0, A0, B, extra = got["head_owl"]; v0 = v0 * [1, -1, 1]; t0 = t0[:, ::-1]; n_ = normals(v0, t0); lo, hi = v0.min(0) - .012, v0.max(0) + .012; lo[0], hi[0] = -.10, .10; hi[1] += .02; S = Field(lo, hi, h); P = np.stack([S.x, S.f, S.z], -1).reshape(-1, 3)
    dist, near = cKDTree(v0).query(P, k=6); near = np.asarray(near); side = np.einsum("ijk,ijk->ij", P[:, None] - v0[near], n_[near]); w = 1 / (dist + 1e-4) ** 2; sd = (side * w).sum(1) / w.sum(1); base = np.where(dist[:, 0] > 3 * h, np.sign(sd) * dist[:, 0], sd).reshape(S.d.shape)
    from scipy.ndimage import gaussian_filter; calm = gaussian_filter(base, 2.6); face = ss(.010, .040, S.f) * ss(.135, .150, S.z); base = base * (1 - face) + calm * face
    f0, R, er = .066, .0385, .0168; up = .0115; c = np.array([.0285, f0, .1880 + up]); gaze = np.array([.15, .985, .03]); gaze /= np.linalg.norm(gaze); eye = c + gaze * -.0060; q = np.stack([S.ax - c[0], S.f - c[1], S.z - c[2]], -1); a = q @ gaze; rho = np.sqrt(np.maximum((q ** 2).sum(-1) - a * a, 0)); ang = np.arctan2(q[..., 2], q[..., 0])
    dish = lambda r: -.0065 * (1 - np.minimum(r / R, 1.2) ** 2) + .0028 * np.exp(-((r - R * .97) / .0042) ** 2) + .00045 * np.sin(ang * 26) * ss(er * 1.2, er * 1.7, r); surf = dish(rho)
    skull = sm(base, S.ball([0, .012, .196], [.068, .054, .060]), .012); brow = a - (.0005 - .55 * np.maximum(rho - R * .97, 0) + .2 * (1 - ss(.176 + up, .196 + up, S.z))); skull = -sm(-skull, -brow, .016); skull = cutout(skull, np.maximum(surf - .0015 - a, rho - R * 1.05), .004); plate = -sm(-sm(a - surf, a - surf, 1e-4), R - rho, .005); plate = np.maximum(plate, -.034 - a); d = sm(skull, plate, .010)
    d = sm(d, S.rod([0, f0 - .010, .236], [0, f0 - .002, .186 + up], .0085, .0055), .010); d = sm(d, S.rod([.004, f0 + .001, .199 + up], [.050, f0 - .006, .2185 + up], .0052, .0036), .008)                                              # ridge and brows
    d = sm(d, S.ring(eye + gaze * er * .36, gaze, er * 1.0, .0036), .005); d = cutout(d, S.rod(eye, eye + gaze * er * 4, er * .84, er * 1.0), .002); d = np.maximum(d, er * .975 - np.sqrt((S.ax - eye[0]) ** 2 + (S.f - eye[1]) ** 2 + (S.z - eye[2]) ** 2))
    line = [([0, f0 - .003, .1845], .0078), ([0, f0 + .0045, .1755], .0072), ([0, f0 + .0085, .1665], .0056), ([0, f0 + .0080, .1590], .0032), ([0, f0 + .0062, .1550], .0014)]; beak = np.full(S.d.shape, 9.0); line = [([q[0], q[1], q[2] + up], w) for q, w in line]
    for (p, r0), (q_, r1) in zip(line, line[1:]): beak = sm(beak, S.rod(p, q_, r0, r1, 1.18), .003)
    d = sm(d, beak, .0022); d = gaussian_filter(d, .5); v, tri = unpinch(*S.mesh(d)); _, lab = connected_components(adjacency(len(v), edges(tri))); keep = lab == np.bincount(lab).argmax(); new = np.cumsum(keep) - 1; tri = new[tri[keep[tri].all(1)]]; v = v[keep]; n = len(v)
    nr = np.stack([S.read(k, v) for k in np.gradient(d, S.h)], 1); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); ao = np.ones(n)
    for r, w in ((.004, .30), (.009, .30), (.018, .25)): ao -= w * np.clip(1 - S.read(d, v + nr * r) / r, 0, 1)
    _, near = cKDTree(v0).query(v, k=4); A = {k: x[near].mean(1) for k, x in A0.items() if k in ("W", "R", "dir")}; A["cap"] = (A0["cap"][near].mean(1) > .5).astype(float); x, f, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; q = np.stack([x, f, z], 1) - c; al = q @ gaze; rh = np.sqrt(np.maximum((q ** 2).sum(1) - al * al, 0)); ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); bk = S.read(beak, v) < .0012; bk &= (f > f0 - .001) & (z < .182 + up)
    on = (1 - ss(R * .97, R * 1.10, rh)) * ss(-.014, -.008, al) * ss(f0 - .030, f0 - .018, f); rim = on * ss(R * .82, R * .92, rh) * (1 - g01(x, .010)); lid = on * (1 - ss(er * 1.03, er * 1.16, ed)); inner = (on - rim - lid).clip(0); mid = inner * (1 - ss(.008, .017, x)); down = (inner - mid) * (1 - ss(.158 + up, .170 + up, z)); r = dict(eyering=rim, lid=lid, muzzle=mid * (1 - ss(.190 + up, .200 + up, z)), bridge=mid * ss(.190 + up, .200 + up, z), chin=down, cheek=inner - mid - down)
    R_ = A["R"] * (1 - on)[:, None]; bald = [N24.index(k) for k in ("nose", "lid", "bridge", "eyering", "muzzle", "chin")]; R_[:, N24.index("ruff")] += R_[:, bald].sum(1); R_[:, bald] = 0
    for k, w in r.items(): R_[:, N24.index(k)] += w
    R_[bk] = 0; R_[bk, N24.index("nose")] = 1; A["R"] = R_ / np.maximum(R_.sum(1, keepdims=True), 1e-6); A["claw"] = bk.astype(float); A["ao"] = ao.clip(.15, 1); A["W"][:, :9] *= 1 - on[:, None]; A["W"][:, 8] += on; A["W"] /= np.maximum(A["W"].sum(1, keepdims=True), 1e-9); out = np.stack([np.sign(v[:, 0]) * q[:, 0], -q[:, 1], q[:, 2]], 1); out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9); A["dir"] = A["dir"] * (1 - on)[:, None] + out * on[:, None]
    flip = lambda p: [float(p[0]), -float(p[1]), float(p[2])]; extra = {k: x for k, x in extra.items() if k != "sealed"}; extra.update(eye=flip(eye), eyeRadius=er, gaze=flip(gaze), squint=0.0); write("head_owl", v * [1, -1, 1], tri[:, ::-1], A, B, extra)


def g01(x, r): return 1 - ss(.4 * r, r, x)


if __name__ == "__main__":
    cut_parts.OUT = sys.argv[2].rstrip("/") + "/"; cut_parts.WORK = (sys.argv[3].rstrip('/') + '/') if len(sys.argv) > 3 else cut_parts.WORK; dict(dinosaur=dinosaur, owl=owl)[sys.argv[1]]()
