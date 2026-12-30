"""The great cats and the lynx: one real sculpture, "Free strong lioness - 4k" by Pedro B. Goulart (CC BY 4.0), laid over the measured outline of each animal.
Nothing is stretched as a whole. Marks sit all over her skin (back, belly, flanks, and four sides of each leg at twelve heights; on the head on every bone that shows).
Each cat says where its own marks lie, and the skin between them bends as evenly as it can (warp.py).
python tools/assets/cats.py MODEL.glb OUT_DIR [cat ...] [--bodies | --heads]      then lite.mjs and pack.mjs"""
import json
from beast import *
from warp import Warp
import scipy.sparse as sp
WORK = os.path.dirname(os.path.dirname(HERE)) + "/assets-src/work/"; H = 1.1
near_line = lambda z, rows: np.interp(z, [r[0] for r in rows], [r[1] for r in rows])
LEG = ("humerus", "radius", "metacarpus", "forepaw", "femur", "tibia", "metatarsus", "hindpaw")

# Where each body differs from hers. Heights and places in metres on an animal of 1.1 m; hips lie at z -.6, shoulders at .3.
# long: the trunk between hips and shoulders; top, low: how much the line of the back and of the belly moves; wide: across; fore, hind: length of the legs;
# thick: of the legs, from paw to elbow; paw: size of the paws; stand: how far apart the legs stand; neck: length and girth; tail: (length, [thickness from root to tip])
BODIES = {
    "lion": dict(long=1.02), "lioness": dict(long=1.02, wide=[(-.6, .97), (0, .94), (.3, .92), (.8, .84)], neck=(1.0, .88)),
    "tiger": dict(long=1.13, top=[(-.7, -.02), (-.4, .0), (-.1, -.02), (.2, .0), (.4, .01), (.6, -.02), (.8, -.05)], low=[(-.6, -.05), (-.4, -.085), (-.2, -.075), (0, -.055), (.3, -.05), (.5, -.05), (.7, -.02)], wide=[(-.6, 1.05), (-.3, 1.16), (0, 1.08), (.3, 1.06), (.6, 1.10), (.8, 1.05)], fore=.95, hind=.96, thick=[(0, 1.10), (.2, 1.16), (.4, 1.12), (.6, 1.04)], paw=1.10, stand=1.05, neck=(.92, 1.04), tail=(1.0, [1.25, 1.35, 1.45, 1.5])),
    "leopard": dict(long=1.17, top=[(-.7, -.02), (-.4, .01), (-.1, .0), (.2, .0), (.4, .0), (.6, -.03), (.8, -.06)], low=[(-.6, -.01), (-.4, -.015), (-.1, -.01), (.3, -.02), (.5, -.01), (.7, .01)], wide=[(-.6, .94), (-.3, .98), (0, .92), (.3, .94), (.6, .98), (.8, .96)], fore=.93, hind=.95, thick=[(0, 1.02), (.2, 1.06), (.4, 1.02), (.6, .98)], paw=1.06, stand=.95, neck=(.96, .97), tail=(1.22, [1.2, 1.35, 1.5, 1.6])),
    "jaguar": dict(long=1.08, top=[(-.7, -.02), (-.4, .02), (-.1, .01), (.2, .0), (.4, .02), (.6, -.01), (.8, -.04)], low=[(-.6, -.04), (-.4, -.06), (-.1, -.07), (.2, -.07), (.5, -.06), (.7, -.03)], wide=[(-.6, 1.12), (-.3, 1.20), (0, 1.14), (.3, 1.16), (.6, 1.22), (.8, 1.14)], fore=.82, hind=.85, thick=[(0, 1.18), (.2, 1.28), (.4, 1.24), (.6, 1.12)], paw=1.18, stand=1.08, neck=(.86, 1.10), tail=(.80, [1.35, 1.45, 1.5, 1.5])),
    "cheetah": dict(long=1.04, top=[(-.7, -.05), (-.55, .0), (-.4, .02), (-.1, -.02), (.2, .005), (.4, .03), (.6, .0), (.8, -.03)], low=[(-.6, .05), (-.4, .15), (-.2, .115), (0, .05), (.2, .01), (.4, .0), (.55, .03), (.7, .07)], wide=[(-.6, .70), (-.3, .66), (0, .74), (.3, .74), (.6, .74), (.8, .74)], fore=1.17, hind=1.16, thick=[(0, .80), (.2, .68), (.4, .68), (.6, .76)], paw=.86, stand=.76, neck=(1.0, .80), tail=(1.10, [1.05, 1.15, 1.25, 1.5])),
    "puma": dict(long=1.09, top=[(-.7, .0), (-.4, .02), (-.1, .0), (.2, -.01), (.4, .0), (.6, -.03), (.8, -.05)], low=[(-.6, .02), (-.4, .03), (-.1, .02), (.3, .0), (.5, .01), (.7, .04)], wide=[(-.6, .94), (-.3, .88), (0, .84), (.3, .86), (.6, .84), (.8, .84)], fore=1.0, hind=1.07, thick=[(0, 1.02), (.2, .92), (.4, .90), (.6, .92)], paw=1.05, stand=.9, neck=(1.0, .86), tail=(1.18, [1.3, 1.5, 1.6, 1.7])),
    "lynx": dict(long=.93, top=[(-.7, .0), (-.4, .015), (-.1, .0), (.2, -.01), (.4, -.01), (.6, .0), (.8, -.02)], low=[(-.6, .0), (-.4, .015), (-.1, .0), (.3, -.02), (.5, -.03), (.7, .0)], wide=[(-.6, .98), (-.3, 1.0), (0, .94), (.3, .92), (.6, 1.0), (.8, 1.0)], fore=1.10, hind=1.20, thick=[(0, 1.18), (.2, 1.10), (.4, .98), (.6, .94)], paw=1.32, stand=.92, neck=(.86, 1.0), tail=(.36, [1.7, 2.1, 2.3, 2.2])),
    "serval": dict(long=.92, top=[(-.7, -.03), (-.4, .0), (-.1, -.02), (.2, -.01), (.4, .0), (.6, .02), (.8, .04)], low=[(-.6, .07), (-.4, .12), (-.2, .10), (0, .06), (.3, .03), (.5, .04), (.7, .09)], wide=[(-.6, .66), (-.3, .66), (0, .68), (.3, .68), (.6, .66), (.8, .68)], fore=1.34, hind=1.36, thick=[(0, .76), (.2, .60), (.4, .60), (.6, .70)], paw=.84, stand=.74, neck=(1.12, .74), tail=(.62, [1.2, 1.4, 1.5, 1.6])),
}


def family():
    """Her whole body as it was prepared for the first cats: skin, bones, weights, the lie of the hair, regions, claws. Here y is up and z forward."""
    z = np.load(WORK + "feline_family.npz", allow_pickle=True); up = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1); B = json.loads(str(z["bones"])); v = up(z["v"].astype(float)); W = np.zeros((len(v), len(B))); np.put_along_axis(W, z["j"], z["w"], 1); ix = {b["name"]: i for i, b in enumerate(B)}
    for i, b in enumerate(B): b.update(i=i, parent=ix.get(b["parent"], -1), head=up(np.array(b["head"], float)), tail=up(np.array(b["tail"], float)))
    return v, z["tri"], dict(W=W, dir=up(z["dir"].astype(float)), claw=(z["claw"] > .5).astype(float), ao=z["ao"].astype(float), R=z["regions"].astype(float)), B, ix


def marks(v, limb, tail, c):
    """Pairs of places: on her skin, and on the skin of this cat."""
    long, fore, hind, stand = (c.get(k, 1.) for k in ("long", "fore", "hind", "stand")); top, low, wide = c.get("top", [(0, 0)]), c.get("low", [(0, 0)]), c.get("wide", [(0, 1)]); nl, ng = c.get("neck", (1., 1.)); thick, paw = c.get("thick", [(0, 1)]), c.get("paw", 1.); S, D = [], []
    step_ = c.get("step", .085); zm = lambda z: np.where(z < .30, .30 + (z - .30) * np.where(z > -.6, long, 1.) + np.where(z < -.6, -.9 * (long - 1), 0), np.where(z > .45, .45 + (z - .45) * nl, z)); lift = lambda z: ss(-.45, .15, z) * .6 * (fore - 1) + (1 - ss(-.45, .15, z)) * .6 * (hind - 1)
    def add(p, q): S.append(p); D.append(q); (S.append(np.array(p) * [-1, 1, 1]), D.append(np.array(q) * [-1, 1, 1])) if abs(p[0]) > 1e-4 else None
    for s in (-.70, -.62, -.54, -.44, -.34, -.24, -.14, -.04, .06, .16, .26, .36, .46, .54, .62, .70, .78):
        m = (np.abs(v[:, 2] - s) < .022) & (tail < .5); mid = v[m & (np.abs(v[:, 0]) < .022)]; q = v[m & (limb < .45) & (v[:, 0] > 0)]; q = q[(q[:, 1] < mid[:, 1].max() + .01)] if len(mid) else q
        if not len(mid) or not len(q): continue
        t, l = mid[:, 1].max(), mid[:, 1].min(); g = ng if s > .5 else 1 + (ng - 1) * ss(.3, .5, s); up, dn, z1 = near_line(s, top) - .03 * ss(.12, .36, s) - .03 * ss(.4, .8, s), near_line(s, low), float(zm(np.array(s))); T, L = t + up + lift(s), l + dn + lift(s); mid_ = (T + L) / 2; T, L = mid_ + (T - mid_) * g, mid_ + (L - mid_) * g
        for a in (0, 38, 72, 105, 140, 180):
            u = np.array([np.sin(np.radians(a)), np.cos(np.radians(a))]); w = q[:, 0].max(); k = q[np.argmax(q[:, 0] / w * u[0] + (q[:, 1] - (t + l) / 2) / ((t - l) / 2) * u[1])] if 0 < a < 180 else np.array([0, t if a == 0 else l, s]); add(k, [k[0] * near_line(s, wide) * g, L + (k[1] - l) / (t - l) * (T - L), z1 + (k[2] - s)])
    for (z0, z1, k, home) in ((-1.2, -.35, hind, -.6), (.05, .6, fore, .33)):
        shift = float(zm(np.array(home))) - home
        for y in (.0, .03, .06, .09, .13, .18, .24, .30, .36, .43, .50, .57):
            m = (np.abs(v[:, 1] - y) < .012) & (v[:, 0] > .01) & (v[:, 2] > z0) & (v[:, 2] < z1) & (limb > .6) & (tail < .3); p = v[m]
            if len(p) < 8: continue
            lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; foot = 1 - ss(.07, .13, y); f = foot * paw + (1 - foot) * near_line(y, thick); body = ss(.46, .60, y); fx = f * (1 - body) + body * near_line(home, wide); y1 = y * k if y > .1 else y * (foot * paw ** .7 + (1 - foot) * k); y1 = min(y1, y * max(k, paw ** .7)); xc = .5 * (stand + near_line(home, wide)) * body + stand * (1 - body)
            under = step_ * (home < 0) * ss(.62, .30, y)          # she stands stretched; the hind feet come forward, under the hips
            back = p[np.argmin(p[:, 2])]; anchor = mid[2] if foot < .5 else back[2] + .3 * (mid[2] - back[2])
            for r in (p[np.argmax(p[:, 2])], back, p[np.argmax(p[:, 0])], p[np.argmin(p[:, 0])]): add(r, [mid[0] * xc + (r[0] - mid[0]) * fx, y1, anchor + shift + under + (r[2] - anchor) * f])
    return np.array(S), np.array(D)


def body(name, look=False):
    c = BODIES[name]; v, t, at, B, ix = family(); a = adjacency(len(v), edges(t)); sum_ = lambda *ks: sum(at["W"][:, ix[k]] for k in ks); limb = sum_(*[k + s for k in LEG for s in (".L", ".R")]); tail = sum_(*TAIL); loose = at["claw"] > 0
    # A coat hides the hollow and the fold between ribs and thigh.
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; v0 = v; fold = near(np.abs(v) * [1, 0, 0] + v * [0, 1, 1], (.13, .72, -.36), (.16, .17, .20), 1.) * (1 - loose); ribs = near(np.abs(v) * [1, 0, 0] + v * [0, 1, 1], (.15, .82, -.12), (.2, .26, .24), 1.) * (1 - loose); d = np.maximum(np.asarray(a.sum(1)).ravel(), 1)[:, None]
    for _ in range(60): v = v + .8 * np.maximum(fold, .35 * ribs)[:, None] * ((a @ v) / d - v)
    v = v + (.022 * fold + .006 * ribs)[:, None] * normals(v0, t); v[np.abs(v0[:, 0]) < 1e-5, 0] = 0
    if c:
        S, D = marks(v, limb, tail, c); w = Warp(S, D, .02, .05); k = tail > .5; v1 = w(v); joints = w(np.array([p for b in B for p in (b["head"], b["tail"])])); long, girth = c.get("tail", (1., [1.] * 4)); root0, root1 = B[ix["tail1"]]["head"], joints[2 * ix["tail1"]]; line0 = np.array([B[ix[q]]["head"] for q in TAIL] + [B[ix["tail4"]]["tail"]])
        # The tail goes along with its root and has a length and thickness of its own.
        seg = np.stack([segment_distance(v, line0[i], line0[i + 1])[0] for i in range(4)], 1); i = seg.argmin(1); f = np.array([segment_distance(v, line0[j], line0[j + 1])[1] for j in range(4)])[i, np.arange(len(v))]; f = np.where((i == 3), ((v - line0[3]) * (line0[4] - line0[3])).sum(1) / ((line0[4] - line0[3]) ** 2).sum(), f); u = diffuse(i + f, a, 4); base = np.stack([np.interp(u, np.arange(5), line0[:, q]) for q in range(3)], 1); over = np.maximum(u - 4, 0)[:, None] * (line0[4] - line0[3]); base = base + over; new = root1 + (base - root0) * long; g = np.interp(u, [0, 1, 2, 3, 4], [1.0, *girth])[:, None]; tv = new + (v - base) * g; mix_ = ss(.25, .9, u)[:, None] * (tail > .02)[:, None]; mix_ = np.where(tail[:, None] > .5, np.maximum(mix_, ss(.0, .6, u)[:, None]), mix_ * ss(.02, .5, tail)[:, None]); v1 = v1 * (1 - mix_) + tv * mix_
        for j, b in enumerate(B): b["head"], b["tail"] = joints[2 * j], joints[2 * j + 1]
        for j in range(4): b = B[ix[TAIL[j]]]; b["head"], b["tail"] = root1 + (line0[j] - root0) * long, root1 + (line0[j + 1] - root0) * long
        v = v1
    drop = np.quantile(v[:, 1], .0005); v[:, 1] -= drop; high = v[(np.abs(v[:, 2] - .3) < .03) & (np.abs(v[:, 0]) < .03), 1].max(); k = 1.18 / high; v = v * k          # the shoulders of all cats stand equally high here; the app gives each its size
    for b in B: b["head"], b["tail"] = (b["head"] - [0, drop, 0]) * k, (b["tail"] - [0, drop, 0]) * k
    if look: return v, t, at, B, ix, (drop, k)
    # Cats walk with their claws drawn in: only the points show. A cheetah cannot hide his.
    ids_, lab = connected_components(sp.csr_matrix((np.ones(3 * len(t)), (t.ravel(), t[:, [1, 2, 0]].ravel())), shape=(len(v), len(v)))); show = .62 if name == "cheetah" else .42
    for q in np.unique(lab[at["claw"] > .5]): m = lab == q; p = v[m]; root = p[p[:, 2] < np.quantile(p[:, 2], .25)].mean(0); v[m] = root + (p - root) * show
    nrm = normals(v, t); front = ss(.30, .42, v[:, 2]) * ss(.1, .5, nrm[:, 2]) * ss(.17, .11, np.abs(v[:, 0])) * ss(.62, .70, v[:, 1]) * ss(1.02, .94, v[:, 1]); front = diffuse(front, a, 4)[:, None]; g = np.zeros(24); g[N24.index("throat")] = 1; at["R"] = at["R"] * (1 - front) + g * front          # the front of the chest goes with the throat
    at = {**at, "ao": diffuse(sheltered(v, nrm, H), a, 2)}
    return v, t, at, B, ix


# --- the heads ------------------------------------------------------------------------------------------------------------
# Marks on the sculpture's head, in its own centimetres: nose tip z 115, back of the skull z 88.
POINTS = dict(nose=(0, 95.6, 114.6), tip=(0, 98.2, 112.4), bridge=(0, 100.6, 108.9), nostril=(2.6, 96.2, 113.6), ridge=(3.4, 99.6, 107.5), root=(2.8, 103.2, 103.5), stop=(0, 104.3, 104.3), brow=(0, 110.1, 99.7), crown=(0, 112.9, 94.2), back=(0, 114.7, 87), browside=(5.5, 107.2, 99.5), temple=(9, 104.5, 93.5), cheek=(12, 99.4, 92), under=(8.6, 99.0, 99.5), pad=(4.8, 93.5, 108.5), side=(5.0, 97.5, 105.0), corner=(5.6, 90.5, 101), lips=(0, 91.0, 112), chin=(0, 85.6, 108.3), flew=(4.6, 89.2, 107), flewback=(5.8, 88.9, 103), jaw=(0, 87.1, 102.7), throat=(0, 87.4, 96.6), angle=(7.5, 90.0, 97), jowl=(10.5, 93.0, 91), earroot=(5.8, 112.0, 90), earside=(11.5, 106.0, 86.5))
EYE_AT, R_EYE = np.array([5.756, 102.3, 101.22]), 2.017; EAR0, EAR1 = np.array([9.2, 107.0, 86.5]), np.array([12.8, 116.8, 90.0]); TO_BODY, ORIGIN = .01122454, np.array([0, .00126, -.2146])
# size: of the whole head next to hers; eye: size of the eyes; ear: (length, width, how pointed, how upright); tuft: a brush of hair at the tip of the ear, next to its length; open: how much further the upper lid is raised; the rest: how far each mark moves, in centimetres.
HEADS = {
    "lion": dict(size=1.22, eye=.94, ear=(.52, .70, 0, .1), sunk=1.6),          # his longer face comes from lion.py
    "lioness": dict(size=1.02, eye=1.12, ear=(.78, .86, 0, 0), chin=(0, -.4, .2)),
    "tiger": dict(size=1.10, eye=1.18, ear=(.74, .84, .0, -.1), nostril=(.3, .6, -2.2), ridge=(.5, 1.2, -1.0), root=(.4, .9, -.2), nose=(0, .6, -2.2), tip=(0, .9, -1.6), bridge=(0, 1.3, -.9), stop=(0, 1.1, -.2), brow=(0, .5, .6), crown=(0, .4, 0), browside=(.5, .3, .3), temple=(1.0, .2, 0), cheek=(2.0, -.4, .8), under=(.7, 0, .4), pad=(.8, .3, -1.4), side=(.6, .5, -1.0), lips=(0, .5, -1.6), corner=(.7, 0, -.4), chin=(0, .0, -1.2), jaw=(0, -.7, -.5), throat=(0, -2.0, 0), angle=(1.6, -1.4, .4), jowl=(2.4, -1.4, .6), flew=(0.8, .8, -1.4), flewback=(0.8, .6, -1.0)),
    "leopard": dict(size=.92, eye=1.28, ear=(.72, .84, .05, 0), nostril=(-.1, .3, -3.0), ridge=(-.3, .8, -1.6), root=(-.1, .6, -.6), nose=(0, .3, -3.0), tip=(0, .7, -2.4), bridge=(0, .8, -1.5), stop=(0, .7, -.5), brow=(0, .0, .4), crown=(0, -.5, 0), cheek=(.3, .0, .4), pad=(.1, .4, -2.0), side=(-.1, .5, -1.4), lips=(0, 1.4, -2.6), corner=(0, .9, -1.2), chin=(0, 1.5, -2.4), jaw=(0, 1.0, -1.2), throat=(0, -.4, 0), angle=(.4, -.3, 0), jowl=(.3, -.3, 0), flew=(0, 1.6, -2.4), flewback=(0, 1.4, -1.8)),
    "jaguar": dict(size=1.12, eye=1.05, ear=(.64, .78, 0, -.1), nostril=(.3, .5, -3.2), ridge=(.4, .9, -1.8), root=(.3, .6, -.6), nose=(0, .5, -3.2), tip=(0, .8, -2.6), bridge=(0, .9, -1.6), stop=(0, .7, -.5), brow=(0, .2, .4), crown=(0, .2, 0), temple=(1.0, 0, 0), cheek=(2.4, -.6, .4), under=(1.0, 0, .2), pad=(1.2, .1, -2.1), side=(.9, .4, -1.5), lips=(0, .9, -2.7), corner=(1.3, -.2, -.8), chin=(0, -.5, -1.6), jaw=(0, -.9, -.6), throat=(0, -1.8, 0), angle=(2.4, -1.6, 0), jowl=(2.8, -1.5, 0), flew=(1.2, 1.0, -2.3), flewback=(1.2, .8, -1.7)),
    "cheetah": dict(size=.76, eye=1.50, ear=(0.7, .92, 0, -0.1), nostril=(-.3, 1.7, -5.9), ridge=(-.7, 1.9, -3.8), root=(-.3, 1.5, -1.4), nose=(0, 1.7, -6.0), tip=(0, 2.4, -5.2), bridge=(0, 2.0, -3.6), stop=(0, 1.6, -1.2), brow=(0, 1.0, 1.0), crown=(0, .0, .4), back=(0, -1.0, 0), browside=(-.2, .9, .8), temple=(.0, .6, .6), cheek=(-.6, .2, 1.0), under=(-.6, .6, -.6), pad=(-0.8, 2.4, -5.0), side=(-1.0, 1.6, -3.4), lips=(0, 3.4, -5.8), corner=(-0.6, 2.6, -3.2), chin=(0, 3.8, -5.2), jaw=(0, 2.4, -3.2), throat=(0, 1.4, -0.8), angle=(-.8, .4, 0), jowl=(-1.0, .4, 0), flew=(-0.8, 3.6, -5.2), flewback=(-0.6, 3.0, -4.0), earside=(-0.6, -1.2, .4), earroot=(0.4, -1.0, .4)),
    "puma": dict(size=.80, eye=1.36, ear=(.88, .88, .25, .1), nostril=(-.2, .8, -4.7), ridge=(-.5, 1.3, -2.8), root=(-.2, .9, -1.0), nose=(0, .8, -4.8), tip=(0, 1.3, -4.0), bridge=(0, 1.4, -2.6), stop=(0, 1.0, -.8), brow=(0, .6, .6), crown=(0, -.2, 0), back=(0, -.6, 0), cheek=(-.2, 0, .6), under=(-.2, .3, -.4), pad=(0, 1.6, -3.8), side=(-.3, 1.0, -2.6), lips=(0, 2.4, -4.6), corner=(-0.2, 1.8, -2.4), chin=(0, 2.6, -4.2), jaw=(0, 1.6, -2.4), throat=(0, .2, -.4), angle=(0, 0, 0), jowl=(-.2, 0, 0), flew=(0, 2.6, -4.2), flewback=(0, 2.2, -3.2)),
    "lynx": dict(size=.86, eye=1.55, ear=(1.02, .92, .70, .45), tuft=.55, nostril=(-.5, 1.3, -6.1), ridge=(-.8, 1.6, -4.0), root=(-.4, 1.1, -1.5), nose=(0, 1.3, -6.2), tip=(0, 1.9, -5.4), bridge=(0, 1.7, -3.9), stop=(0, 1.2, -1.3), brow=(0, .8, .9), crown=(0, .2, .3), browside=(.2, .6, .6), cheek=(.6, 0, 1.2), under=(-.1, .5, -.6), pad=(-0.8, 2.2, -5.2), side=(-1.0, 1.4, -3.6), lips=(0, 3.0, -6.0), corner=(-0.5, 2.4, -3.4), chin=(0, 3.2, -5.6), jaw=(0, 1.8, -3.4), throat=(0, -.4, -.6), angle=(.3, -.4, 0), jowl=(.8, -.8, .4), flew=(-0.8, 3.4, -5.4), flewback=(-0.6, 2.8, -4.2)),
    "cat": dict(size=1.19, eye=1.70, open=.36, ear=(1.02, 1.08, .50, .40), nostril=(-1.2, 1.5, -7.6), ridge=(-1.6, 1.7, -5.2), root=(-.8, 1.4, -1.7), nose=(0, 1.4, -8.0), tip=(0, 2.0, -7.3), bridge=(0, 2.0, -5.2), stop=(0, 1.6, -1.3), brow=(0, 1.0, 1.4), crown=(0, .3, .7), browside=(.1, .8, 1.0), temple=(.6, .4, .6), cheek=(1.1, .3, 2.0), under=(.2, .7, .4), pad=(-1.1, 2.2, -5.5), side=(-1.2, 1.9, -3.9), flew=(-1.2, 3.8, -5.7), flewback=(-.9, 3.0, -4.1), lips=(0, 3.0, -6.8), corner=(-.8, 2.6, -3.4), chin=(0, 3.8, -5.7), jaw=(0, 2.4, -3.3), throat=(0, 1.2, -.6), angle=(.5, .8, .2), jowl=(1.0, .2, .6)),
    # A Persian has hardly any muzzle: the nose lies between the eyes, which are large, round and far apart; a domed brow, full cheeks, small round ears set low.
    "persian": dict(size=1.24, eye=1.72, open=.50, ear=(.72, 1.0, .20, .30), nostril=(-1.0, 3.2, -9.4), ridge=(-1.0, 2.0, -6.0), root=(-.1, 1.3, -2.4), nose=(0, 3.2, -9.9), tip=(0, 3.2, -9.0), bridge=(0, 2.0, -6.2), stop=(0, 1.4, -1.8), brow=(0, 1.4, 1.4), crown=(0, 1.2, 1.8), browside=(.6, 1.0, .6), temple=(2.0, .4, .8), cheek=(2.8, .2, 3.0), under=(1.2, .7, .6), pad=(-.4, 3.0, -6.4), side=(-.2, 2.2, -3.8), flew=(-.4, 4.4, -6.4), flewback=(0, 3.4, -4.2), lips=(0, 4.2, -8.0), corner=(-.1, 3.2, -3.2), chin=(0, 4.6, -6.6), jaw=(0, 3.0, -3.4), throat=(0, 1.0, -.4), angle=(1.8, .8, 1.0), jowl=(2.6, .2, 1.8)),
    "serval": dict(size=.68, eye=1.62, ear=(1.72, 1.30, .35, .75), nostril=(-.7, 1.1, -4.9), ridge=(-1.1, 1.5, -3.2), root=(-.6, 1.1, -1.2), nose=(0, 1.1, -5.0), tip=(0, 1.7, -4.2), bridge=(0, 1.6, -3.0), stop=(0, 1.2, -1.0), brow=(0, .8, .8), crown=(0, .2, .2), browside=(-.4, .6, .6), temple=(-.7, 0, 0), cheek=(-1.8, .2, .8), under=(-1.0, .5, -.4), pad=(-1.2, 2.0, -4.2), side=(-1.4, 1.3, -2.9), lips=(0, 2.8, -4.8), corner=(-1.0, 2.4, -2.8), chin=(0, 3.0, -4.6), jaw=(0, 1.9, -2.8), throat=(0, .6, -.4), angle=(-1.4, .6, 0), jowl=(-2.0, .6, 0), flew=(-1.2, 3.2, -4.4), flewback=(-1.1, 2.7, -3.4)),
}


def face_of(name, skin):
    """How a place on her head moves to become this cat's. skin: her skin, on which the marks are laid."""
    c = HEADS[name]; T = cKDTree(skin); S, D = [], []
    def add(p, q): S.append(p); D.append(q); (S.append(p * [-1, 1, 1]), D.append(q * [-1, 1, 1])) if abs(p[0]) > .3 else None
    for k, p in POINTS.items():
        s = skin[T.query(np.array(p, float))[1]].copy(); s[0] *= abs(p[0]) > .3; add(s, s + np.array(c.get(k, (0, 0, 0)), float))
    for p in ((0, 84.5, 88), (13.5, 96, 80), (9, 109, 79), (0, 114.4, 79), (0, 80, 78), (12, 88, 78)): s = skin[T.query(np.array(p, float))[1]].copy(); s[0] *= abs(p[0]) > .3; add(s, s)
    w = Warp(np.array(S), np.array(D), .3, 2.6); long, wide, sharp, up = c.get("ear", (1, 1, 0, 0)); tuft = c.get("tuft", 0); axis = (EAR1 - EAR0) / np.linalg.norm(EAR1 - EAR0); tall = np.linalg.norm(EAR1 - EAR0); e0 = w((EYE_AT * 1.)[None])[0]
    def move(p):
        side = np.where(p[:, :1] < 0, -1., 1.); m = np.concatenate([side, 0 * side + 1, 0 * side + 1], 1); s = p * m; q = w(p) * m
        r = np.linalg.norm(s - EYE_AT, axis=1) / R_EYE
        if c.get("open"): d = s - EYE_AT; f = c["open"] * ss(-.25, .45, d[:, 1] / R_EYE) * ss(1.9, 1.2, r); s = s.copy(); s[:, 1:] = EYE_AT[1:] + np.stack([d[:, 1] * np.cos(f) + d[:, 2] * np.sin(f), d[:, 2] * np.cos(f) - d[:, 1] * np.sin(f)], 1)
        big = 1 + (c.get("eye", 1) - 1) * (np.exp(-(r / 2.3) ** 2) * ss(.2, 3.6, s[:, 0]))[:, None]; stiff = ss(2.6, 1.3, r)[:, None]; q = q * (1 - stiff) + (e0 + (s - EYE_AT)) * stiff; q = e0 + (q - e0) * big          # an eyeball stays a ball
        off = q - e0; near = np.linalg.norm(off, axis=1); ball = R_EYE * c.get("eye", 1) * 1.07; q = np.where(((r > 1.2) & (near < ball) & (near > .01))[:, None], e0 + off * (ball / np.maximum(near, .01))[:, None], q)          # and no skin beside it lies inside it
        ear = ss(8.8, 11.0, s[:, 0] + (s[:, 1] - 108) * .9) * ss(76, 79, s[:, 2]) * ss(97.5, 94.5, s[:, 2]); base = w(EAR0[None])[0] - c.get("sunk", 0) * axis; d = s - EAR0; h = d @ axis; flat = d - h[:, None] * axis; narrow = wide * (1 - sharp * .80 * ss(.15, 1.05, h / tall) ** 1.3) * (1 - .75 * ss(.80, .97, h / tall) * (tuft > 0)); h = h + tuft * tall * ss(.84, 1.04, h / tall); turned = axis + np.array([-.55, .35, 0]) * up; turned = turned / np.linalg.norm(turned); new = base + (np.where(h > 0, h * long, h))[:, None] * turned + flat * np.where(h > 0, narrow, 1.)[:, None]; k = (ear * ss(-1.5, 1.5, h))[:, None]
        return (q * (1 - k) + new * k) * m
    return move


def mould(name, skin, seat=None):
    """From her head to this cat's, sitting on this cat's own neck. seat: for a body of another make, where the skull sits, and how thick the neck is there next to hers."""
    from lion import male, SKULL, NECK
    if seat:
        at, thin_, _ = seat; size = HEADS[name]["size"] * TO_BODY; face = face_of(name, skin); ax = (SKULL - NECK) / np.linalg.norm(SKULL - NECK)
        def place(p): p = np.atleast_2d(np.asarray(p, float)); q = p - SKULL; l = q @ ax; m = ss(-9.5, 2.5, l)[:, None]; neck = l[:, None] * ax + (q - l[:, None] * ax) * thin_; return at + (neck * (1 - m) + (face(p) - SKULL) * m) * size
        return place, size
    c = BODIES[name]; v, t, at, B, ix = family(); limb, tail = (sum(at["W"][:, ix[q]] for q in ks) for ks in ([k + s for k in LEG for s in (".L", ".R")], TAIL)); w = Warp(*marks(v, limb, tail, c), .02, .05); drop, k = body(name, True)[-1]; onto = lambda p: (w(p * TO_BODY + ORIGIN) - [0, drop, 0]) * k; size = HEADS[name].get("size", 1.) * TO_BODY; seat = onto(SKULL[None])[0]; face = face_of(name, skin); ax = (SKULL - NECK) / np.linalg.norm(SKULL - NECK)
    def place(p): p = np.atleast_2d(np.asarray(p, float)); m = ss(-9.5, 2.5, (p - SKULL) @ ax)[:, None]; return onto(p) * (1 - m) + (seat + ((male(face(p)) if name == "lion" else face(p)) - SKULL) * size) * m
    return place, size


def write_head(name, path, seat=None):
    import lion; built = lion.build(path, 1.5 if name == "lion" else .75); place, size = mould(name, built[0], seat); lion.write(name, built, place, size, HEADS[name].get("tuft", 0) > 0, seat[2] if seat else H)


def write_body(name):
    v, t, at, B, ix = body(name); W = at["W"]; sum_ = lambda ks: sum(W[:, ix[k]] for k in ks); lims = sum_([b + s for b in LEG for s in (".L", ".R")]); tail, head = sum_(TAIL), sum_(("head", "ear.L", "ear.R")); about = dict(donor="feline", height=H); b = lambda k: B[ix[k]]; h = lambda k: tuple(b(k)["head"])
    save("trunk_" + name, v, t, at, (lims < .78) & (tail < .72) & (head < .45), [b(k) for k in ("pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R")], dict(kind="trunk", sockets=dict(fore=h("humerus.L"), hind=h("femur.L"), tail=h("tail1"), head=h("head")), **about))
    for k, D in LIMB.items(): save(f"{k}_{name}", v, t, at, (sum_([q + ".L" for q in D]) > .32) & (v[:, 0] > 0), [b(q + ".L") for q in D], dict(kind="limb", root=k, **about))
    save("tail_" + name, v, t, at, tail > .34, [b(k) for k in TAIL], dict(kind="tail", **about))


if __name__ == "__main__":
    cut_parts.OUT = sys.argv[2].rstrip("/") + "/"
    for n in [k for k in sys.argv[3:] if k in BODIES] or BODIES:
        if "--heads" not in sys.argv: write_body(n)
        if "--bodies" not in sys.argv: write_head(n, sys.argv[1])
