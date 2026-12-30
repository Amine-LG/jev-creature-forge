"""Tools for cutting any sculpted animal into parts: take its pieces, weld, thin, make it symmetric, find landmarks. Used by the scripts of each animal."""
import sys, os, re, subprocess, tempfile
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface import *
from raw import pieces
HERE = os.path.dirname(os.path.abspath(__file__))
N24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
near = lambda v, p, r, soft=.5: 1 - ss(1 - soft / 2, 1 + soft / 2, np.linalg.norm((v - np.asarray(p, float)) / np.asarray(r, float), axis=1))


def welded(v, tri, digits=6):
    """One corner where the file has several in the same place. Also returns which old corner each new one was."""
    _, first, inv = np.unique(np.round(v, digits), axis=0, return_index=True, return_inverse=True); t = inv.ravel()[tri]; return v[first], t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])], first


def gather(P, want, digits=6):
    """All pieces whose name matches, as one welded mesh, with the place of each corner in the picture."""
    V, T, U, n = [], [], [], 0
    for k, p in P.items():
        if re.search(want, k): V.append(p["v"]); T.append(p["tri"] + n); U.append(p["uv"] if p["uv"] is not None else np.zeros((len(p["v"]), 2))); n += len(p["v"])
    v, t, first = welded(np.vstack(V), np.vstack(T), digits); return v, t, np.vstack(U)[first]


def islands(v, tri, most=None):
    """Every loose piece as (corner numbers, triangles), the largest first. most: stop after so many (a carved coat can have thousands)."""
    _, lab = connected_components(adjacency(len(v), edges(tri))); size = np.bincount(lab); out = []
    for k in np.argsort(-size)[:most]: ids = np.where(lab == k)[0]; new = np.full(len(v), -1); new[ids] = np.arange(len(ids)); out.append((ids, new[tri[lab[tri[:, 0]] == k]]))
    return out


def thin(v, tri, goal):
    """The same shape with about `goal` triangles; keeps a share of the old corners, so everything known about them stays true."""
    with tempfile.TemporaryDirectory() as d:
        with open(d + "/in", "wb") as f: f.write(np.array([len(v), len(tri)], np.uint32).tobytes() + v.astype(np.float32).tobytes() + tri.astype(np.uint32).tobytes())
        r = subprocess.run(["node", HERE + "/thin.mjs", d + "/in", d + "/out", str(goal)], capture_output=True, text=True, timeout=90, cwd=HERE); print("thin", (r.stdout or r.stderr).strip()[-200:]); t = np.fromfile(d + "/out", np.uint32).reshape(-1, 3).astype(np.int64)
    ids = np.unique(t); new = np.full(len(v), -1); new[ids] = np.arange(len(ids)); return v[ids], new[t], ids


# --- a body on four legs, symmetric, x to its left, y up, z forward --------------------------------------------------------
from cut_parts import LIMB, TAIL, closed, write          # noqa: E402  the part writer of the other animals
import cut_parts                                          # noqa: E402
HIND = dict(femur=("hip", "knee"), tibia=("knee", "hock"), metatarsus=("hock", "ball"), hindpaw=("ball", "toe")); FORE = dict(humerus=("shoulder", "elbow"), radius=("elbow", "wrist"), metacarpus=("wrist", "palm"), forepaw=("palm", "finger"))


def across(v, J, names, r):
    """Fills in the sideways place of each joint: the middle of the limb there."""
    for k in names:
        if len(J[k]) == 3: continue
        y, z = J[k]; d = np.hypot(v[:, 1] - y, v[:, 2] - z); m = (d < r) & (v[:, 0] > r * .2)
        if not m.any(): print("no skin beside", k, J[k], "nearest", v[np.argmin(d)].round(3)); m = d < d.min() + r
        J[k] = (float((v[m, 0].min() + v[m, 0].max()) / 2), y, z)
    return J


def skeleton(J, legs=True):
    mid = lambda k: (0, *J[k]) if len(J[k]) == 2 else J[k]; B = []
    for k, a, b, p in (("pelvis", "pelvis", "spine1", None), ("spine1", "spine1", "spine2", "pelvis"), ("spine2", "spine2", "spine3", "spine1"), ("chest", "spine3", "neck1", "spine2"), ("neck1", "neck1", "neck2", "chest"), ("neck2", "neck2", "head", "neck1"), ("head", "head", "nose", "neck2")): B.append(dict(name=k, parent=p, head=mid(a), tail=mid(b)))
    for s, q in ((".L", 1), (".R", -1)): sh = J["shoulder"]; B.append(dict(name="scapula" + s, parent="chest", head=(q * sh[0] * .55, *J["scapula"]), tail=(q * sh[0], *sh[1:])))
    for i in range(1, 5): B.append(dict(name=f"tail{i}", parent="pelvis" if i == 1 else f"tail{i - 1}", head=mid(f"tail{i}"), tail=mid(f"tail{i + 1}" if i < 4 else "end")))
    for D, top in ((HIND, "pelvis"), (FORE, "scapula")):
        for s, q in ((".L", 1), (".R", -1)):
            last = top + (s if top == "scapula" else "")
            for k, (h, t) in D.items(): B.append(dict(name=k + s, parent=last, head=(J[h][0] * q, *J[h][1:]), tail=(J[t][0] * q, *J[t][1:]))); last = k + s
    ix = {b["name"]: i for i, b in enumerate(B)}
    for i, b in enumerate(B): b["i"] = i; b["parent"] = ix.get(b["parent"], -1)
    return B, ix


def weights(v, tri, J, B, ix, size, limbs):
    """How much each corner follows each bone. size: height of the animal. limbs: {bone: how thick the limb is there, as a radius}; belly: below it everything near a leg is leg. arms: the front limbs are arms, which reach nothing down there."""
    a = adjacency(len(v), edges(tri)); side = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; line = np.array([(0, *J[k][-2:]) for k in ("tail4", "tail3", "tail2", "tail1", "pelvis", "spine1", "spine2", "spine3", "neck1", "neck2", "head", "nose")], float); names = ["tail4", "tail3", "tail2", "tail1", "pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "head"]; pts = np.vstack([(0, *J["end"][-2:]), line]); names = ["tail4"] + names; W = np.zeros((len(v), len(B)))
    ds = np.stack([segment_distance(side * [0, 1, 1], pts[i], pts[i + 1])[0] for i in range(len(pts) - 1)], 1); soft = .035 * size; w = np.exp(-(ds - ds.min(1, keepdims=True)) / soft * 1.6); w[ds > ds.min(1, keepdims=True) + 4 * soft] = 0
    for i, k in enumerate(names): W[:, ix[k]] += w[:, i]
    W /= W.sum(1, keepdims=True); W = diffuse(W, a, 6); out = {}
    for D, root in ((HIND, "hip"), (FORE, "shoulder")):
        m = np.zeros(len(v))
        for k, (h, t) in D.items(): d, _ = segment_distance(side, J[h], J[t]); m = np.maximum(m, ss(1.15, .85, d / limbs[k]))
        x = np.abs(v[:, 0]); m *= ss(.012 * size, .05 * size, x); low = ss(limbs["belly"], limbs["belly"] - .10 * size, v[:, 1]); low = low * (root != "shoulder" or not limbs.get("arms")); z0 = [J[p][2] for p in D and {q for ht in D.values() for q in ht}]; m = np.maximum(m, low * (v[:, 2] > min(z0) - .12 * size) * (v[:, 2] < max(z0) + .12 * size)); m = diffuse(m, a, 8)
        ds = np.stack([segment_distance(side, J[h], J[t])[0] for h, t in D.values()], 1); q = np.exp(-(ds - ds.min(1, keepdims=True)) / (.022 * size)); q = diffuse(q / q.sum(1, keepdims=True), a, 4); out[root] = (m, q)
    both = np.clip(out["hip"][0] + out["shoulder"][0], 0, 1); W *= (1 - both)[:, None]
    for D, root in ((HIND, "hip"), (FORE, "shoulder")):
        m, q = out[root]
        for i, k in enumerate(D):
            for s, on in ((".L", v[:, 0] >= 0), (".R", v[:, 0] < 0)): W[on, ix[k + s]] += (m * q[:, i])[on]
    sc = .45 * near(side, (J["shoulder"][0], (J["shoulder"][1] + J["scapula"][0]) / 2, (J["shoulder"][2] + J["scapula"][1]) / 2), (.16 * size, .22 * size, .16 * size), 1.) * (1 - both); W *= (1 - sc)[:, None]
    for s, on in ((".L", v[:, 0] >= 0), (".R", v[:, 0] < 0)): W[on, ix["scapula" + s]] += sc[on]
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9), out["hip"], out["shoulder"]


def stand(v, W, ix, B, J, D, pose):
    """Turns the bones of a pair of legs in the side plane: pose = {bone: (up, forward)}. The skin follows its weights, the foot stays flat."""
    turns = {}; at = np.array(J[next(iter(D.values()))[0]], float)
    for k, (a, b) in D.items():
        h, t = np.array(J[a], float), np.array(J[b], float); d = t - h; g = np.arctan2(*pose[k][::-1]) - np.arctan2(d[2], d[1]) if k in pose else 0.0; c, s = np.cos(g), np.sin(g); turns[k] = (h, at.copy(), c, s); at = at + [d[0], d[1] * c - d[2] * s, d[2] * c + d[1] * s]
    out, rest = np.zeros_like(v), np.ones(len(v))
    for k, (h, to, c, s) in turns.items():
        w = W[:, ix[k + ".L"]] + W[:, ix[k + ".R"]]; q = v[:, 1:] - h[1:]; out += w[:, None] * np.stack([v[:, 0], to[1] + q[:, 0] * c - q[:, 1] * s, to[2] + q[:, 1] * c + q[:, 0] * s], 1); rest -= w
        for tag, e in ((".L", 1), (".R", -1)):
            b = B[ix[k + tag]]; d = np.array(J[D[k][1]], float) - h; b["head"] = (h[0] * e, *to[1:]); b["tail"] = (h[0] * e + d[0] * e, to[1] + d[1] * c - d[2] * s, to[2] + d[2] * c + d[1] * s)
    return out + rest[:, None] * v


def body_regions(v, nrm, W, ix, hip, shoulder):
    # What is mostly leg is leg: a half-way corner would grow the long pale hair of the belly behind the knee.
    r = {}; ny = nrm[:, 1]; hip, shoulder = [(ss(.05, .55, m), q) for m, q in (hip, shoulder)]; legs = np.clip(hip[0] + shoulder[0], 0, 1)
    for m, q in (hip, shoulder): f = m * q[:, 3]; pad = f * ss(-.55, -.85, ny); r["leg_upper"] = r.get("leg_upper", 0) + m * q[:, 0]; r["leg_lower"] = r.get("leg_lower", 0) + m * (q[:, 1] + q[:, 2]); r["pad"] = r.get("pad", 0) + pad; r["paw"] = r.get("paw", 0) + f - pad
    head = W[:, ix["head"]]; body = (1 - head - legs).clip(0); tail = W[:, [ix[f"tail{i}"] for i in range(1, 4)]].sum(1); r["tail_tip"] = body * W[:, ix["tail4"]]; r["tail"] = body * tail; body = (body - r["tail"] - r["tail_tip"]).clip(0); nk = W[:, [ix["neck1"], ix["neck2"]]].sum(1); dn, up = ss(-.25, -.75, ny), ss(.35, .8, ny)
    r["throat"] = body * nk * dn; r["nape"] = body * nk * up + head * up; r["ruff"] = body * nk * (1 - dn - up).clip(0) + head * (1 - up); b = body * (1 - nk); r["belly"] = b * dn; r["saddle"] = b * up; r["flank"] = b * (1 - dn - up).clip(0); return stack(r, len(v))


def stack(r, n):
    R = np.stack([np.clip(np.broadcast_to(r.get(k, 0.0), (n,)), 0, 1) for k in N24], 1).astype(float); return R / np.maximum(R.sum(1, keepdims=True), 1e-6)


def sheltered(v, n, size):
    """How open each place is: skin that rises around it takes light away."""
    T = cKDTree(v); ao = np.ones(len(v))
    for r, w in ((.025 * size, .3), (.065 * size, .35), (.15 * size, .3)): d, i = T.query(v, k=24, distance_upper_bound=r); ok = i < len(v); i = np.where(ok, i, 0); up = np.einsum("ijk,ik->ij", v[i] - v[:, None], n) / r; ao -= w * np.clip((np.where(ok, np.maximum(up, 0), 0)).sum(1) / np.maximum(ok.sum(1), 1) * 3.2, 0, 1)
    return ao.clip(.2, 1)


turn = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1) if isinstance(p, np.ndarray) else [float(p[0]), -float(p[2]), float(p[1])]          # the axes of part files: Z up, facing -Y


def save(name, v, tri, at, mask, bones, extra, deltas=None):
    """Writes the corners in `mask` as one closed part. Loose teeth and claws stay with it. All in y up; turned here."""
    ids = np.where(mask)[0]; t = tri[mask[tri].all(1)]; used = np.zeros(len(v), bool); used[t.ravel()] = True; _, lab = connected_components(adjacency(len(v), edges(t))); loose = np.abs(at["claw"]) > .2; main = np.bincount(lab, used & ~loose).argmax(); good = used & ((lab == main) | loose); t = t[good[t].all(1)]; ids = np.unique(t); new = np.full(len(v), -1); new[ids] = np.arange(len(ids)); a = {k: x[ids] for k, x in at.items()}; a["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], new[t], a); aa["cap"][n0:] = 1; aa["claw"][n0:] = 0; aa["dir"] = turn(aa["dir"])
    bones = [{**b, "head": turn(b["head"]), "tail": turn(b["tail"])} for b in bones]; extra = {k: {q: turn(list(p)) for q, p in x.items()} if k == "sockets" else turn(list(x)) if k in {"eye", "gaze", "horn"} else x for k, x in extra.items()}; more = {k: turn(cut_parts.carry(ff, d[ids], len(vv))) for k, d in (deltas or {}).items()}; write(name, turn(vv), ff, aa, bones, extra, more or None)


# --- faces that move -----------------------------------------------------------------------------------------------------------
def swing(v, w, hinge, angle):
    """The lower jaw turns down round its joint (y, z)."""
    y, z = v[:, 1] - hinge[0], v[:, 2] - hinge[1]; a = -angle * w; return np.stack([v[:, 0], hinge[0] + y * np.cos(a) + z * np.sin(a), hinge[1] + z * np.cos(a) - y * np.sin(a)], 1)


def mimic(v, w, corner, lip, nose, r):
    """What lips do: the corners go up and back (smile) or down (sulk); the upper lip is drawn up beside the nose and bares the teeth (snarl). `w` says what belongs to the lower jaw."""
    s, e = np.abs(v) * [1, 0, 0] + v * [0, 1, 1], np.sign(v[:, 0]); bell = lambda c, k: np.exp(-(((s - np.asarray(c, float)) / (np.asarray(k, float) * r)) ** 2).sum(1)); o = np.stack
    g, u = bell(corner, (.9, .8, 1.1)), bell(lip, (.75, .8, 1.1)) * (1 - w) * ss(nose[1] + .5 * r, nose[1] - .5 * r, s[:, 1]); up = bell(np.add(lip, (0, .9 * r, -.3 * r)), (.6, .7, 1.)) * (1 - w)
    return dict(smile=(g * r)[:, None] * o([.14 * e, .46 + 0 * e, -.34 + 0 * e], 1), sulk=(g * r)[:, None] * o([.06 * e, -.44 + 0 * e, -.06 + 0 * e], 1), snarl=(u * r)[:, None] * o([.10 * e, .62 + 0 * e, .05 + 0 * e], 1) + (up * r)[:, None] * o([.16 * e, .10 + 0 * e, .12 + 0 * e], 1))


def lipline(v, t, line, nose, chin):
    """Cuts a closed mouth open along `line`, the crease of the lips from one corner to the other; `nose` and `chin` are a place above and one below. Gives the corners, the triangles, and the two edges: above and below."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra
    line = np.asarray(line, float); d = np.min([segment_distance(v, line[i], line[i + 1])[0] for i in range(len(line) - 1)], 0); e = edges(t); e = e[(d[e] < .15).all(1)]; cost = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1) * (.004 + (d[e[:, 0]] + d[e[:, 1]]) / 2); G = csr_matrix((np.r_[cost, cost], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(v),) * 2)
    a, b = [int(np.argmin(np.linalg.norm(v - p, axis=1))) for p in (line[0], line[-1])]; _, back = dijkstra(G, indices=a, return_predecessors=True); way = [b]
    while way[-1] != a: way.append(int(back[way[-1]]))
    way = np.array(way[::-1]); v = v.copy(); p = v[way]
    for _ in range(4): p[1:-1] = p[1:-1] * .5 + (p[:-2] + p[2:]) * .25
    v[way] = p; inner = way[1:-1]; on = np.zeros(len(v), bool); on[inner] = True; near_ = np.where(on[t].any(1))[0]; cutting = {frozenset(q) for q in zip(way[:-1].tolist(), way[1:].tolist())}; mine = set(inner.tolist()); by = {}; A, B = [], []
    for k in near_:
        for i in range(3):
            key = frozenset((int(t[k][i]), int(t[k][(i + 1) % 3])))
            if key in cutting or not key & mine: continue
            if key in by: A.append(by[key]); B.append(k)
            by[key] = k
    _, lab = connected_components(csr_matrix((np.ones(len(A)), (A, B)), shape=(len(t),) * 2), directed=False); rim = np.zeros(len(v), bool); rim[way] = True; e = edges(t); e = e[~rim[e].any(1)]; far = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1); G = csr_matrix((np.r_[far, far], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(v),) * 2)
    seed = [int(np.argmin(np.linalg.norm(v - np.asarray(p, float), axis=1) + 9 * rim)) for p in (nose, chin)]; du, dl = dijkstra(G, indices=seed); below = np.where(rim, 0., np.sign(np.where(np.isfinite(du), du, 99) - np.where(np.isfinite(dl), dl, 99)))          # which of the two is nearer over the skin
    t = t.copy(); copy = np.arange(len(v)); copy[inner] = len(v) + np.arange(len(inner))
    for c in np.unique(lab[near_]):
        m = near_[lab[near_] == c]
        if below[t[m]].sum() > 0: t[m] = copy[t[m]]
    return np.vstack([v, v[inner]]), t, way, copy[way]
