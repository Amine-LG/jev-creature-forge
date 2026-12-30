"""Cuts any animal that stands calm and straight on four legs into trunk, fore leg, hind leg and tail. The joints are read off the sculpture by eye, as (height, forward) in its own units; the rest is measured.
Used by cat.py and by the small mammals (small.py)."""
from beast import *


def refined(v, t):
    """Every triangle becomes four, and the skin between the old corners is rounded (one step of Loop subdivision)."""
    e = np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv, many = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); n, m = len(v), len(t); opp = np.concatenate([t[:, 2], t[:, 0], t[:, 1]]); far = np.zeros((len(u), 3)); np.add.at(far, inv, v[opp]); mid = (v[u[:, 0]] + v[u[:, 1]]) / 2; inner = many == 2; mid[inner] = .375 * (v[u[inner, 0]] + v[u[inner, 1]]) + .125 * far[inner]
    a = adjacency(n, e); k = np.maximum(np.asarray(a.sum(1)).ravel(), 1); b = np.where(k > 3, 3 / (8 * k), 3 / 16.); edge = np.zeros(n, bool); edge[u[~inner].ravel()] = True; w = np.where(edge[:, None], v, v * (1 - k * b)[:, None] + b[:, None] * (a @ v)); p, q, r = (inv[i * m:(i + 1) * m] + n for i in range(3)); return np.vstack([w, mid]), np.vstack([np.stack([t[:, 0], p, r], 1), np.stack([t[:, 1], q, p], 1), np.stack([t[:, 2], r, q], 1), np.stack([p, q, r], 1)])


def prepared(v, t, J, thick, H, way=(0, -.22, -1.), claws=(), passes=0):
    """Skin, triangles, everything known at each corner, bones. claws: loose pieces of horn, in the same units."""
    J = across(v, {k: tuple(p) for k, p in J.items()}, [k for k in ("hip", "knee", "hock", "ball", "toe", "shoulder", "elbow", "wrist", "palm", "finger")], .06 * H); a = adjacency(len(v), edges(t)); B, ix = skeleton(J); W, hip, shoulder = weights(v, t, J, B, ix, H, thick); legs = np.clip(hip[0] + shoulder[0], 0, 1)
    own = [ix[k] for k in TAIL]; off = legs; W[:, ix["pelvis"]] += W[:, own].sum(1) * off; W[:, own] *= (1 - off)[:, None]
    nrm = normals(v, t); fore = ss(.1, .75, nrm[:, 2])[:, None] * (W[:, ix["head"]] < .5)[:, None]; d = (np.array(way, float) * (1 - fore) + np.array([0, -1., -.05]) * fore) * (1 - legs[:, None]) + np.array([0, -1., -.15]) * legs[:, None]
    for i in range(1, 5): b = B[ix[f"tail{i}"]]; w = W[:, ix[f"tail{i}"]][:, None]; l = np.subtract(b["tail"], b["head"]); d = d * (1 - w) + w * l / max(np.linalg.norm(l), 1e-9)
    R = diffuse(body_regions(v, nrm, W, ix, hip, shoulder), a, 1); at = dict(W=W, dir=d, claw=np.zeros(len(v)), ao=diffuse(sheltered(v, nrm, H), a, 1), R=R / R.sum(1, keepdims=True)); V, T, A, n = [v], [t], [at], len(v); feet = {k: np.array(J[q]) for k, q in (("hindpaw", "toe"), ("forepaw", "finger"))}
    for p, f in claws:
        c = p.mean(0); s = 1 if c[0] > 0 else -1; k = min(feet, key=lambda q: np.linalg.norm(c * [s, 1, 1] - feet[q])); w = np.zeros((len(p), len(B))); w[:, ix[k + (".L" if s > 0 else ".R")]] = 1; g = np.zeros((len(p), 24)); g[:, N24.index("paw")] = 1; V.append(p); T.append(f + n); n += len(p); A.append(dict(W=w, dir=np.tile([0, 0, 1.], (len(p), 1)), claw=np.ones(len(p)), ao=np.full(len(p), .9), R=g))
    return np.vstack(V), np.vstack(T), {k: np.concatenate([q[k] for q in A]) for k in at}, B, ix, J


def cut(name, made, H, donor, tail=True, **more):
    # Trunk, legs and tail share a broad band of skin: cut edge to edge they would leave a gash where they are joined.
    v, t, at, B, ix, J = made; W = at["W"]; sum_ = lambda ks: sum(W[:, ix[k]] for k in ks); legs = sum_([b + s for D in (HIND, FORE) for b in D for s in (".L", ".R")]); tails, head = sum_(TAIL), W[:, ix["head"]]; about = dict(donor=donor, height=H, **more); b = lambda k: B[ix[k]]; mid = lambda k: (0, *J[k][-2:])
    save("trunk_" + name, v, t, at, (legs < .78) & (tails < .72) & (head < .45), [b(k) for k in ("pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R")], dict(kind="trunk", sockets=dict(fore=J["shoulder"], hind=J["hip"], tail=mid("tail1"), head=mid("head")), **about))
    for k, D in (("hind", HIND), ("fore", FORE)): save(f"{k}_{name}", v, t, at, (sum_([q + ".L" for q in D]) > .32) & (v[:, 0] > 0), [b(q + ".L") for q in D], dict(kind="limb", root=k, **about))
    if tail: save("tail_" + name, v, t, at, tails > .34, [b(k) for k in TAIL], dict(kind="tail", **about))
