"""Cut donor sculpts into reusable body parts.  python cut_parts.py [donor ...]

A part is a closed piece of skin with its own bones, groom, coat regions and (for heads) shape axes. Cuts are made where one body
region takes over from the next, with a generous overlap, and closed with a smooth cap, so a part can be joined to any other body.
Nothing here knows an animal's name beyond the file it came from; the forge picks parts by what they can do.
"""
import sys, os, json, struct
import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import connected_components
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); WORK = ROOT + "/assets-src/work/"; OUT = ROOT + "/assets-src/glb/parts/"
sys.path[:0] = [HERE, HERE + "/families"]
from surface import *
from glb import GLB

LIMB = {"fore": ("humerus", "radius", "metacarpus", "forepaw"), "hind": ("femur", "tibia", "metatarsus", "hindpaw")}
TAIL = ("tail1", "tail2", "tail3", "tail4"); HEAD = ("head", "ear.L", "ear.R", "neck2"); HEAD_AXES = ("muzzle_length", "muzzle_width", "cheek_width", "ear_length", "ear_width")


def loops(tri):
    """Ordered boundary loops of a triangle set."""
    d = {}; has = {(a, b) for t in tri for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
    for a, b in has:
        if (b, a) not in has: d.setdefault(b, []).append(a)          # reversed, so new faces wind the right way
    out = []
    while d:
        s = next(iter(d)); loop = [s]; c = d[s].pop()
        if not d[s]: del d[s]
        while c != s:
            loop.append(c)
            if c not in d: break
            n = d[c].pop()
            if not d[c]: del d[c]
            c = n
        out.append(loop)
    return out


def closed(v, tri, attrs, bulge=1.0):
    """Fill every hole with concentric rings and let them settle into a smooth continuation of the skin around them."""
    n0 = len(v); keep = [v]; faces = [tri]; near = [np.arange(n0)]; n = n0
    for lp in loops(tri):
        if len(lp) < 3: continue
        ring = np.array(lp); c = v[ring].mean(0); size = np.linalg.norm(v[ring] - c, axis=1).mean(); step_ = np.linalg.norm(v[ring] - np.roll(v[ring], 1, 0), axis=1).mean(); k = int(np.clip(size / max(step_, 1e-6), 1, 14)); prev = ring
        for j in range(1, k + 1):
            t = j / (k + 1); pts = v[ring] * (1 - t) + c * t; idx = np.arange(n, n + len(ring)); keep.append(pts); near.append(ring); n += len(ring)
            a, b = prev, np.roll(prev, -1); A, B = idx, np.roll(idx, -1); faces += [np.stack([a, b, B], 1), np.stack([a, B, A], 1)]; prev = idx
        keep.append(c[None]); near.append(ring[:1]); faces.append(np.stack([prev, np.roll(prev, -1), np.full(len(prev), n)], 1)); n += 1
    v2 = np.vstack(keep); f2 = np.vstack(faces); src = np.concatenate(near)
    if n > n0:
        e = edges(f2); a = adjacency(n, e); L = sp.identity(n) - sp.diags(1 / np.maximum(np.asarray(a.sum(1)).ravel(), 1)) @ a; free = np.zeros(n, bool); free[n0:] = True
        rim = np.unique(np.concatenate([np.array(l) for l in loops(tri)])); soft = np.zeros(n); soft[rim] = 1; soft = np.asarray((a @ soft) > 0) | (soft > 0); free |= soft        # the ragged cut edge may move too
        B = (L.T @ L).tocsr(); fi = np.where(free)[0]; fx = np.where(~free)[0]; rhs = -B[fi][:, fx] @ v2[fx]; M = (B[fi][:, fi] + sp.identity(len(fi)) * 1e-9).tocsc()
        v2[fi] = np.stack([spsolve(M, rhs[:, i]) for i in range(3)], 1)
    return v2, f2, {k: x[src] for k, x in attrs.items()}, n0


def piece(v, tri, mask, attrs):
    t = tri[mask[tri].all(1)]
    if not len(t): raise SystemExit("empty part")
    g = adjacency(len(v), edges(t)); _, lab = connected_components(g); used = np.zeros(len(v), bool); used[t.ravel()] = True; size = np.bincount(lab, used); main = size.argmax()
    good = used & ((lab == main) | (attrs["claw"] > 0)); t = t[good[t].all(1)]; ids = np.unique(t); new = np.full(len(v), -1); new[ids] = np.arange(len(ids))
    return ids, new[t]


def carry(tri, d, n):
    """A movement goes on over the corners that were added to close holes: each moves as its neighbours do."""
    k = len(d); d = np.vstack([d, np.zeros((n - k, 3))]); rows = [np.where((tri >= k).any(1))[0]]; t = tri[rows[0]]; a = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); a = np.vstack([a, a[:, ::-1]]); a = a[a[:, 0] >= k]; many = np.maximum(np.bincount(a[:, 0], minlength=n), 1)[:, None]
    for _ in range(300 if n > k else 0): m = np.stack([np.bincount(a[:, 0], d[a[:, 1], c], n) for c in range(3)], 1) / many; d[k:] = m[k:]
    return d


def write(name, v, tri, at, bones, extra, deltas=None):
    nrm = normals(v, tri); g = GLB(); s8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    d = tangent(at["dir"], nrm); W = at["W"][:, [b["i"] for b in bones]]; order = np.argsort(-W, 1)[:, :4]
    if order.shape[1] < 4: order = np.pad(order, ((0, 0), (0, 4 - order.shape[1])))
    w = np.take_along_axis(W, order, 1) if W.shape[1] >= 4 else np.pad(np.take_along_axis(W, order[:, :W.shape[1]], 1), ((0, 0), (0, 4 - W.shape[1]))); w = w / np.maximum(w.sum(1, keepdims=True), 1e-6); w[w.sum(1) < .5, 0] = 1
    q = np.round(w * 255); q[:, 0] += 255 - q.sum(1); R = at["R"]
    a = {"POSITION": g.add(v.astype(np.float32), 34962, bounds=True), "NORMAL": g.add(s8(nrm), 34962, True), "JOINTS_0": g.add(order.astype(np.uint8), 34962), "WEIGHTS_0": g.add(q.astype(np.uint8), 34962, True),
         "_DIR": g.add(np.hstack([s8(d), s8(at["claw"])[:, None]]), 34962, True), "_AO": g.add(np.stack([at["ao"], at["cap"]], 1).astype(np.float32), 34962)}
    for k in range(6): a[f"_R{k}"] = g.add(u8(R[:, k * 4:k * 4 + 4]), 34962, True)
    if "uv" in at: a["_UV"] = g.add(np.clip(np.round(at["uv"] * 65535), 0, 65535).astype(np.uint16), 34962, True)          # where this corner lies in the sculptor's own picture (tools/assets/sheet.py)
    axes = [k for k in (deltas or {}) if np.abs(deltas[k]).max() > 1e-5]; targets = [{"POSITION": g.add(deltas[k].astype(np.float32), 34962, bounds=True)} for k in axes]
    ix = g.add(tri.astype(np.uint16 if len(v) < 65536 else np.uint32).ravel(), 34963); fl = lambda x: np.round(np.asarray(x, float), 5).tolist(); at_ = {b["i"]: k for k, b in enumerate(bones)}
    meta = dict(part=name, axes=axes, bones=[dict(name=b["name"], parent=at_.get(b["parent"], -1), head=fl(b["head"]), tail=fl(b["tail"])) for b in bones], **extra)
    os.makedirs(OUT, exist_ok=True); g.write(f"{OUT}{name}.glb", dict(scene=0, scenes=[{"nodes": [0]}], nodes=[{"mesh": 0, "name": name}], meshes=[{"name": name, "primitives": [{"attributes": a, "indices": ix, **({"targets": targets} if targets else {})}], "extras": meta}]))
    ed = {}
    for t in tri:
        for x, y in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ed[(min(x, y), max(x, y))] = ed.get((min(x, y), max(x, y)), 0) + 1
    print(f"{name:18s} verts {len(v):6d}  open edges {sum(c != 2 for c in ed.values()):4d}  bones {len(bones)}  box {np.ptp(v, 0).round(2)}")


def read_glb(path):
    """Shape axes and settings of an already built donor."""
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); raw = b[28 + n:]; m = j["meshes"][0]; x = m["extras"]; out = {}
    for k, t in zip(x["axes"], m["primitives"][0]["targets"]):
        a = j["accessors"][t["POSITION"]]; o = j["bufferViews"][a["bufferView"]]["byteOffset"]; out[k] = np.frombuffer(raw, np.float32, a["count"] * 3, o).reshape(-1, 3).astype(float)
    return out, x


def cut(donor):
    z = np.load(WORK + donor + "_family.npz"); v, tri = z["v"].astype(float), z["tri"]; B = json.loads(str(z["bones"])); names = [b["name"] for b in B]; ix = {k: i for i, k in enumerate(names)}
    for i, b in enumerate(B): b["i"] = i; b["parent"] = ix.get(b["parent"], -1) if isinstance(b["parent"], str) else -1
    W = np.zeros((len(v), len(B))); np.put_along_axis(W, z["j"], z["w"], 1); donor_deltas, extras = read_glb(f"{ROOT}/assets-src/glb/{donor}.glb")
    at = dict(W=W, dir=z["dir"].astype(float), claw=(z["claw"] > .5).astype(float), ao=z["ao"].astype(float), R=np.hstack([z["regions"], np.zeros((len(v), 24 - z["regions"].shape[1]))]))
    sum_ = lambda ks: sum(W[:, ix[k]] for k in ks); H = float(v[:, 2].max()); height = extras.get("height", H)
    limbw = {(k, s): sum_([b + s for b in bs]) for k, bs in LIMB.items() for s in (".L", ".R")}; tailw = sum_(TAIL); headw = sum_(("head", "ear.L", "ear.R")); neck2 = W[:, ix["neck2"]]
    def make(name, mask, use, extra, deltas=None):
        ids, t = piece(v, tri, mask, at); a = {k: x[ids] for k, x in at.items()}; a["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], t, a); aa["cap"][n0:] = 1; aa["claw"][n0:] = 0
        dd = None
        if deltas: dd = {k: np.vstack([x[ids], np.zeros((len(vv) - len(ids), 3))]) for k, x in deltas.items()}
        write(name, vv, ff, aa, [B[ix[k]] for k in use], dict(donor=donor, height=height, **extra), dd)
    trunk = (sum(limbw.values()) < .5) & (tailw < .5) & (headw < .45)
    make(f"trunk_{donor}", trunk, ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"], dict(kind="trunk", sockets=dict(fore=B[ix["humerus.L"]]["head"], hind=B[ix["femur.L"]]["head"], tail=B[ix["tail1"]]["head"], head=B[ix["head"]]["head"])))
    for k, bs in LIMB.items(): make(f"{k}_{donor}", (limbw[(k, ".L")] > .32) & (v[:, 0] > 0), [b + ".L" for b in bs], dict(kind="limb", root=k))
    make(f"tail_{donor}", tailw > .40, list(TAIL), dict(kind="tail"))
    # The same trunk without its neck, for bodies where something else rises from the chest.
    make(f"barrel_{donor}", trunk & (W[:, ix["neck1"]] + neck2 < .5), ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"], dict(kind="trunk", sockets=dict(fore=B[ix["humerus.L"]]["head"], hind=B[ix["femur.L"]]["head"], tail=B[ix["tail1"]]["head"], head=B[ix["neck1"]]["head"])))
    d = donor_deltas
    make(f"head_{donor}", headw + neck2 * .9 > .30, ["neck2", "head", "ear.L", "ear.R"], dict(kind="head", eye=[float(x) for x in z["eye"]], rim=[[float(x) for x in r] for r in np.atleast_2d(z["rim"])], **{k: extras[k] for k in ("eyeRadius", "gaze", "squint", "horn") if k in extras}), {k: d[k] for k in HEAD_AXES if k in d})


if __name__ == "__main__":
    for q in sys.argv[1:] or ["canine", "feline", "ungulate", "equine", "bear"]: cut(q)
