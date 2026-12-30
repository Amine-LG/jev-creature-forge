"""Dogs: each breed's body and head cut from its own calm sculpture. Everything below is read off the sculpture by eye, in units of a tenth of its height: joints as (height, forward), places on the face as (side, height, forward).
python tools/assets/dogs.py NAME MODEL.glb OUT_DIR"""
from beast import *
from standing import cut, prepared, refined
from half import clip, mirrored
H = .75          # height at the shoulders in all parts
N24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]
DOGS = dict(
    # "Terrier" by InaweofGod, CC BY 4.0: a strong light dog with folded ears. Its loose hairs, teeth and eyeballs are left out.
    terrier=dict(skin=["Object_13", "Object_8", "Object_9", "Object_10", "Object_11", "Object_12", "Object_14", "Object_17", "Object_6"], tall=7.4, plain=(-3.3, -2.1, 4.2, .6, .75),
        J=dict(pelvis=(6.6, -3.6), spine1=(6.5, -2.4), spine2=(6.3, -.8), spine3=(6.3, 1.0), neck1=(6.7, 2.5), neck2=(7.6, 3.4), head=(8.6, 4.1), nose=(8.3, 6.8), scapula=(6.8, 1.7), tail1=(6.8, -4.6), tail2=(6.8, -5.7), tail3=(6.85, -6.8), tail4=(6.85, -7.9), end=(6.85, -9.0),
               hip=(6.0, -4.0), knee=(4.0, -3.6), hock=(2.2, -5.4), ball=(.55, -5.2), toe=(.15, -4.6), shoulder=(5.2, 3.0), elbow=(3.9, 2.0), wrist=(1.3, 2.0), palm=(.5, 2.4), finger=(.15, 3.1)),
        thick=dict(femur=1.0, tibia=.55, metatarsus=.35, hindpaw=.42, humerus=.85, radius=.5, metacarpus=.38, forepaw=.45, belly=1.7),
        tube=.45, eye=(.72, 8.88, 5.36), r=.24, nose=(0, 8.37, 6.75), nr=.36, mouth=((.72, 7.38, 5.2), (.55, 7.42, 6.0), (0, 7.62, 6.6)), ear=((1.0, 9.85, 3.9), (1.7, 9.0, 4.75)), flap=(8.95, 1.28, .35, 3.45, 4.95), drop=True),
    # "Dachshund" by tacosniper, CC BY 4.0: long and low, a long nose, ears that hang to the jaw.
    dachshund=dict(skin=None, tall=6.1, middle=-.065,
        J=dict(pelvis=(4.9, -5.6), spine1=(4.9, -4.0), spine2=(4.8, -1.8), spine3=(4.8, .6), neck1=(5.3, 2.5), neck2=(6.5, 3.6), head=(8.3, 4.4), nose=(7.9, 7.9), scapula=(5.6, 1.9), tail1=(4.9, -6.5), tail2=(4.2, -7.1), tail3=(3.4, -7.4), tail4=(2.8, -7.6), end=(2.2, -7.8),
               hip=(4.3, -5.3), knee=(2.7, -4.8), hock=(1.6, -6.6), ball=(.5, -5.9), toe=(.15, -5.3), shoulder=(4.3, 3.4), elbow=(2.7, 1.9), wrist=(1.0, 1.9), palm=(.35, 2.4), finger=(.15, 3.1)),
        thick=dict(femur=.95, tibia=.5, metatarsus=.35, hindpaw=.4, humerus=.95, radius=.5, metacarpus=.42, forepaw=.5, belly=1.9),
        tube=.60, eye=(.79, 8.95, 5.72), r=.27, nose=(0, 7.88, 7.85), nr=.40, mouth=((.75, 7.48, 6.0), (.5, 7.42, 7.0), (0, 7.42, 7.6)), ear=((1.2, 9.25, 4.2), (1.95, 6.65, 4.1)), flap=(6.5, 1.52, .15, 2.6, 4.62), drop=True),
    # "Bulldog Puppy" by FainoDS, CC BY 4.0: a broad flat face in folds, a thick neck, short strong legs set wide.
    bulldog=dict(skin=["Object_3", "Object_4"], tall=8.2,
        J=dict(pelvis=(7.0, -4.0), spine1=(7.0, -2.8), spine2=(6.8, -1.2), spine3=(6.9, .6), neck1=(7.2, 1.9), neck2=(7.5, 2.7), head=(7.9, 3.5), nose=(7.4, 6.7), scapula=(7.2, 1.2), tail1=(7.6, -5.2), tail2=(7.9, -5.8), tail3=(8.4, -6.3), tail4=(8.9, -6.5), end=(9.4, -6.6),
               hip=(6.0, -4.2), knee=(3.8, -3.9), hock=(2.4, -5.1), ball=(.6, -4.4), toe=(.25, -3.3), shoulder=(5.4, 2.0), elbow=(3.8, 1.5), wrist=(1.4, 1.8), palm=(.6, 2.2), finger=(.25, 3.0)),
        thick=dict(femur=1.4, tibia=.95, metatarsus=.7, hindpaw=.8, humerus=1.2, radius=.85, metacarpus=.75, forepaw=.8, belly=2.0),
        tube=.85, eye=(1.15, 8.03, 5.42), r=.30, nose=(0, 7.45, 6.72), nr=.42, mouth=((1.4, 5.95, 5.4), (.9, 6.1, 6.4), (0, 6.55, 6.7)), ear=((1.6, 9.6, 3.7), (2.45, 8.1, 4.0)), flap=(8.0, 1.95, .28, 2.5, 4.7), drop=True),
    # "Animated Dog, Shiba Inu" by quander, CC BY 4.0: a deep furry chest, small upright ears, a brush of a tail. Its lashes and whiskers are left out.
    spitz=dict(skin=None, tall=8.0,
        J=dict(pelvis=(6.6, -1.4), spine1=(6.6, -.4), spine2=(6.4, 1.0), spine3=(6.5, 2.4), neck1=(7.0, 3.6), neck2=(7.8, 4.3), head=(8.5, 4.9), nose=(8.0, 7.2), scapula=(7.0, 3.0), tail1=(6.7, -2.7), tail2=(6.6, -3.6), tail3=(6.5, -4.5), tail4=(6.3, -5.4), end=(6.2, -6.3),
               hip=(5.8, -2.0), knee=(3.8, -1.3), hock=(2.1, -3.5), ball=(.5, -3.3), toe=(.2, -2.6), shoulder=(5.2, 3.9), elbow=(3.9, 2.7), wrist=(1.2, 2.8), palm=(.5, 3.1), finger=(.2, 3.9)),
        thick=dict(femur=1.1, tibia=.6, metatarsus=.38, hindpaw=.42, humerus=1.0, radius=.5, metacarpus=.4, forepaw=.45, belly=1.8),
        tube=1.05, eye=(.68, 8.46, 6.26), r=.23, nose=(0, 7.85, 7.35), nr=.34, mouth=((.75, 7.45, 6.4), (.5, 7.32, 6.9), (0, 7.38, 7.1)), ear=((1.35, 9.2, 4.9), (1.72, 9.95, 5.25)), flap=(8.55, 1.62, .48, 4.15, 5.6), drop=False),
)

# The same terrier with the soft ears of a retriever: longer, turned down to lie along the cheek.
DOGS["retriever"] = {**DOGS["terrier"], "ears": ((1.40, 8.05, 4.85), 1.15)}
# The same dog clipped like a poodle: a finer muzzle and balls of wool: (where, how large, how much of a ball it is, and only above which height).
DOGS["poodle"] = {**DOGS["retriever"], "balls": [((0, 9.0, 4.0), 2.0, 1.0, 9.35), ((1.55, 8.3, 4.6), .95, .9), ((0, 6.0, 2.6), 2.35, .75), ((1.3, 1.9, -5.2), 1.15, .95), ((1.3, 1.7, 2.15), 1.1, .95), ((0, 6.85, -8.6), 1.15, 1.0)]}

# "Rosalita" by eric3dee, CC BY 4.0: only a head: a round skull, a tiny muzzle, enormous ears. It sits on the terrier's neck: (where the skull rests, how large).
DOGS["chihuahua"] = dict(skin=None, J=dict(neck2=(2.6, -.75), head=(5.0, -.45), nose=(4.65, 3.1)), rest=("terrier", .46), low=1.7, eye=(1.18, 5.18, 1.92), r=.50, nose=(0, 4.62, 3.1), nr=.52, mouth=((1.15, 3.95, 2.0), (.6, 3.85, 2.6), (0, 3.9, 2.85)), ear=((2.1, 6.6, -.8), (3.1, 9.95, -.55)), flap=(5.3, 2.42, .42, -2.1, .25), drop=False)


def load(name, path, D):
    """One closed skin in tenths of its height, feet on the ground, facing forward."""
    if "field" in D:          # sculpted by code: shaped.py
        v, t = D["field"](); v = v.astype(float); v, t, _ = welded(v, t, 4); I = islands(v, t, 4); print(name, "loose pieces", [len(i[0]) for i in I]); ids, t = I[0]; v = v[ids]; t = t[:, ::-1] if np.einsum("ij,ij->i", v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() < 0 else t
        if len(t) > D.get("thin", 50000): v, t, _ = thin(v, t, D.get("thin", 50000))
        return v, t
    P, _, _ = pieces(path); V, T, n = [], [], 0
    for k in D["skin"] or P: V.append(P[k]["v"][:, :3]); T.append(P[k]["tri"] + n); n += len(V[-1])
    v = np.vstack(V).astype(float); v = np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1) if D.get("faces") == "x" else v; low = np.quantile(v[:, 1], .0005); v = (v - [0, low, 0]) * 10 / (v[:, 1].max() - low); v[:, 0] -= D.get("middle", 0); v[:, 2] -= D.get("ahead", 0)
    if "plain" in D: z0, z1, y, deep, wide = D["plain"]; m = ss(z0, z0 + .2, v[:, 2]) * ss(z1, z1 - .2, v[:, 2]) * ss(wide, wide - .2, np.abs(v[:, 0])) * (v[:, 1] < y) * (v[:, 1] > y - deep); v[:, 1] += (y - v[:, 1]) * .92 * m          # a plain belly
    v, t, _ = welded(v, np.vstack(T), 3); I = islands(v, t, 8); print(name, "loose pieces", [len(i[0]) for i in I]); ids, t = I[0]; v = v[ids]
    t = t[:, ::-1] if np.einsum("ij,ij->i", v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() < 0 else t
    if len(v) > 30000 and ("rest" in D or "thin" in D): v, t, _ = thin(v, t, D.get("thin", 40000)); v = smooth(v, adjacency(len(v), edges(t)), D.get("calm", 0))
    if "turn" in D: angle, z0, a, b, y = D["turn"]; c = np.radians(angle); line = z0 + (v[:, [0, 2]] - [0, z0]) @ [-np.sin(c), np.cos(c)]; c = c * ss(a, b, np.where(v[:, 1] < y, a, (v[:, 2] + line) / 2)); v = np.stack([v[:, 0] * np.cos(c) + (v[:, 2] - z0) * np.sin(c), v[:, 1], z0 - v[:, 0] * np.sin(c) + (v[:, 2] - z0) * np.cos(c)], 1)          # a head that looks aside is turned to the front
    if "turn" in D: v, t = clip(v, t, .012); v, t = mirrored(v, t)
    if "plumb" in D: y0, y1, z0, now, want = D["plumb"]; v[:, 2] += (np.interp(v[:, 1], *want) - np.interp(v[:, 1], *now)) * ss(y1, y0, v[:, 1]) * (np.abs(v[:, 2] - np.interp(v[:, 1], *now)) < 1.2) * (v[:, 2] > z0)          # a front leg carved like a hind one stands straight again
    for z, w, lift in D.get("humps", ()): v[:, 1] += lift * np.exp(-((v[:, 2] - z) / w) ** 2) * ss(7.2, 8.5, v[:, 1]) * (v[:, 2] < 2.5)
    if "shut" in D: y, z, a, front, line = D["shut"]; a = np.radians(a); m = ss(z, z + .25, v[:, 2]) * (v[:, 1] < np.interp(v[:, 2], *line)) * (v[:, 2] > z) * (v[:, 1] > front); dy, dz = v[:, 1] - y, v[:, 2] - z; v[:, 1] += (dy * np.cos(a) + dz * np.sin(a) - dy) * m; v[:, 2] += (dz * np.cos(a) - dy * np.sin(a) - dz) * m          # an open mouth is closed
    while len(v) < 9000: v, t = refined(v, t)
    return v, t


def to_line(p, line):
    """How far each place is from a line through the given places."""
    d = np.full(len(p), 9.)
    for a, b in zip(line, line[1:]): a, b = np.array(a, float), np.array(b, float); u = ((p - a) @ (b - a) / ((b - a) ** 2).sum()).clip(0, 1); d = np.minimum(d, np.linalg.norm(p - a - u[:, None] * (b - a), axis=1))
    return d


def turned_ears(v, t, D):
    """Ears laid to another place: (where the tip goes, how broad)."""
    (tip, broad), (e0, e1) = D["ears"], (np.array(q, float) for q in D["ear"]); tip = np.array(tip, float); y0, x0, slope, z0, z1 = D["flap"]; side = np.where(v[:, 0] < 0, -1., 1.)[:, None] * [1, 0, 0] + [0, 1, 1]; s = v * side; w = .1; m = ss(y0 - w, y0 + w, s[:, 1]) * ss(-w, w, s[:, 0] - (x0 - (s[:, 1] - y0) * slope)) * ss(z0 - w, z0 + w, s[:, 2]) * ss(z1 + w, z1 - w, s[:, 2]); m = diffuse(m, adjacency(len(v), edges(t)), 3)[:, None]
    a, b = e1 - e0, tip - e0; la, lb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / la, b / lb; fwd = np.array([0, 0, 1.]); f0, f1 = fwd - a * (a @ fwd), fwd - b * (b @ fwd); f0, f1 = f0 / np.linalg.norm(f0), f1 / np.linalg.norm(f1); q = s - e0; new = e0 + np.outer(q @ a * lb / la, b) + np.outer(q @ f0 * broad, f1) + np.outer(q @ np.cross(a, f0), np.cross(b, f1)); return (s * (1 - m) + new * m) * side, {**D, "ear": (D["ear"][0], tuple(tip)), "flap": None, "ear_of": m[:, 0]}


def clipped(v, t, balls):
    """Wool left standing in round balls, as a poodle is clipped: every ball lifts the skin near its middle out to one round surface."""
    side = np.where(v[:, 0] < 0, -1., 1.)[:, None] * [1, 0, 0] + [0, 1, 1]; s = v * side
    for at, size, much, *above in balls:
        d = s - np.array(at); far = np.linalg.norm(d, axis=1); on = far < size; out = np.array(at) + d / np.maximum(far, 1e-6)[:, None] * (size * (1 - .06 * (1 - far / size)))[:, None]; s = np.where(on[:, None], s + (out - s) * (much * ss(1.0, .86, far / size) * (ss(above[0] - .3, above[0], s[:, 1]) if above else 1))[:, None], s)
        if at[0] == 0: s[:, 0] = np.where(on & (np.abs(v[:, 0]) < 1e-4), 0, s[:, 0])
    a = adjacency(len(v), edges(t)); n = np.maximum(np.asarray(a.sum(1)), 1); near_ = np.zeros(len(v))
    for at, size, *_ in balls: near_ = np.maximum(near_, ss(1.5, 1.0, np.linalg.norm(v * side - np.array(at), axis=1) / size))
    s = s * side
    for _ in range(10): s = s + (.5 * near_)[:, None] * ((a @ s) / n - s)
    return s


def head(name, v, t, W, ix, k, D, base=(0, 0, 0)):
    """The head with its own neck. v: in the units of the table, `base` becomes the ground under it; W: which bone each corner follows; k: to metres."""
    n = len(v); a = adjacency(n, edges(t)); s = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; x, y, z = s.T; nrm = normals(v, t); side = np.where(v[:, 0] < 0, -1., 1.); eye, nose = np.array(D["eye"]), np.array(D["nose"]); e0, e1 = (np.array(q, float) for q in D["ear"]); r_, nr = D["r"], D["nr"]
    y0, x0, slope, z0, z1 = D["flap"] or (0, D.get("skull", 1.3), 0, 0, 0); w = .12
    if "cone" in D: axis = (e1 - e0) / np.linalg.norm(e1 - e0); on = (s - e0) @ axis; D = {**D, "ear_of": diffuse(ss(-.1, .15, on) * ss(D["cone"] * 1.1, D["cone"], np.linalg.norm(s - e0 - on[:, None] * axis, axis=1)), a, 2)}          # an ear laid back lies too near the shoulders for a box
    ear = D["ear_of"] if D.get("ear_of") is not None else diffuse(ss(y0 - w, y0 + w, y) * ss(-w, w, x - (x0 - (y - y0) * slope)) * ss(z0 - w, z0 + w, z) * ss(z1 + w, z1 - w, z), a, 2); r, left = {}, 1 - ear
    def give(q, m): nonlocal left; g = left * m; r[q] = r.get(q, 0) + g; left = left - g
    inward = nrm * np.stack([side, 0 * x + 1, 0 * x + 1], 1) @ np.array(D.get("open") or ([-.9, -.35, .1] if D["drop"] else [-.2, .1, 1.])); inner = ss(0, .4, inward); r["ear_in"], r["ear_out"] = ear * inner, ear * (1 - inner)
    e = np.linalg.norm(s - eye, axis=1) / r_; long = nose[2] - eye[2]; face = ss(eye[2] + .05 * long, eye[2] + .45 * long, z); mouth = to_line(s, D["mouth"]); chin = np.interp(z, [m[2] for m in D["mouth"]], [m[1] for m in D["mouth"]])
    give("nose", ss(1.12, .92, np.linalg.norm((s - nose) / [1, .85, 1], axis=1) / nr)); give("lip", ss(.13, .06, mouth) * ss(.6, .3, nrm[:, 1])); give("lid", ss(1.30, 1.12, e)); give("eyering", ss(.24, .15, to_line(s, D["mask"])) if "mask" in D else 0 * x); give("eyering", ss(2.3, 1.5, e)); give("browspot", np.exp(-(((s - eye - [-.05, 2.3 * r_, .2 * r_]) / (np.array([1.3, .9, 1.4]) * r_)) ** 2).sum(1)) * .8)
    give("chin", ss(.02, -.12, y - chin) * ss(D["mouth"][0][2] - .3, D["mouth"][0][2] + .2, z)); give("bridge", ss(.62, .30, x) * ss(.15, .55, nrm[:, 1]) * ss(eye[2], eye[2] + .3, z)); give("muzzle", face); give("forehead", ss(eye[1] - .1, eye[1] + .5, y) * ss(e0[2] - .9, e0[2] - .3, z))
    nk = W[:, [ix[q] for q in ix if q not in ("head",)]].sum(1); give("throat", nk * ss(.0, -.5, nrm[:, 1])); give("nape", nk * ss(.25, .6, nrm[:, 1])); give("ruff", nk); give("throat", ss(eye[1] - 5 * r_, eye[1] - 6.5 * r_, y) * ss(-.2, -.6, nrm[:, 1])); give("cheek", 1.); R = stack(r, n); R = diffuse(R, a, 1); R /= R.sum(1, keepdims=True)
    skull, neck2, tip = (np.array([0, *D["J"][q]], float) for q in ("head", "neck2", "nose")); way = v - (nose - [0, 0, .5]); way /= np.linalg.norm(way, axis=1, keepdims=True); way[:, 1] -= .35 * ss(eye[2], skull[2], z); up = (e1 - e0) / np.linalg.norm(e1 - e0); ups = np.stack([up[0] * side, 0 * x + up[1], 0 * x + up[2]], 1); way = way * (1 - ear)[:, None] + ups * ear[:, None]
    if "fringe" in D: a_, b_, c_ = D["fringe"]; m = (ss(a_ - .3, a_ + .1, y) * ss(b_, b_ + .4, z) * ss(c_ + .3, c_, x) * (1 - ear))[:, None]; way = way * (1 - m) + np.array([0, -.75, .65]) * m          # the hair of the brow falls down over the face
    B = [dict(name="neck2", parent=-1, head=neck2, tail=skull), dict(name="head", parent=0, head=skull, tail=tip), dict(name="ear.L", parent=1, head=e0, tail=e1), dict(name="ear.R", parent=1, head=e0 * [-1, 1, 1], tail=e1 * [-1, 1, 1])]; B = [{**b, "i": i, "head": tuple((b["head"] - base) * k), "tail": tuple((b["tail"] - base) * k)} for i, b in enumerate(B)]
    nk = np.clip(nk, 0, 1); lip = ss(.11, .05, mouth); at = dict(W=np.stack([nk, (1 - nk) * (1 - ear), (1 - nk) * ear * (v[:, 0] >= 0), (1 - nk) * ear * (v[:, 0] < 0)], 1), dir=way, claw=np.zeros(n), ao=sheltered(v, nrm, 5.) * (1 - .55 * lip), R=R); o = 0 * x; f = ss(eye[2] - .2, eye[2] + .5 * long, z)[:, None]; b0 = np.stack([e0[0] * side, o + e0[1], o + e0[2]], 1)
    deltas = dict(muzzle_length=f * np.stack([o, o, (z - eye[2]).clip(0)], 1), muzzle_width=f * np.stack([v[:, 0], o, o], 1), cheek_width=(ss(.45 * x0, .8 * x0, x) * ss(eye[1] + .3, eye[1] - .3, y) * ss(eye[2] + .3, eye[2] - .3, z) * (1 - ear) * (1 - nk))[:, None] * np.stack([v[:, 0] * .5, o, o], 1), ear_length=((v - b0) * ups).sum(1).clip(0)[:, None] * ups * ear[:, None], ear_width=(ear * ss(0, .5, np.linalg.norm(s - e0, axis=1)))[:, None] * np.stack([o, o, z - e0[2]], 1))
    keep = W[:, ix["head"]] + .9 * W[:, ix["neck2"]] > .30; gaze = np.array([.62, .06, .78]); save("head_" + name, (v - base) * k, t, at, keep, B, dict(kind="head", donor=D.get("donor", "dog"), height=H, eye=tuple((eye - base) * k), eyeRadius=r_ * k, gaze=tuple(gaze / np.linalg.norm(gaze)), squint=.05, horn=tuple((np.array(D.get("horn") or [.45, D["J"]["head"][0] + 1.0, e0[2]]) - base) * k)), {q: d * k for q, d in deltas.items()})


def smooth(v, a, times):
    """The skin without its carved hairs: they would fight with the fur that grows on it."""
    n = np.maximum(np.asarray(a.sum(1)), 1)
    for _ in range(times): v = v + .5 * ((a @ v) / n - v); v = v - .52 * ((a @ v) / n - v)
    return v


def larger(D, k):
    """The same table for a sculpture whose head is small: the face is worked at the size the numbers in head() were made for."""
    big = lambda q: tuple(big(x) if isinstance(x, tuple) else x * k for x in q) if isinstance(q, tuple) else q * k
    return {**D, **{q: big(D[q]) for q in ("eye", "r", "nose", "nr", "mouth", "ear", "cone", "skull") if q in D}, "J": {q: big(x) for q, x in D["J"].items()}}


def make(name, path, D):
    v, t = load(name, path, D)
    if "rest" in D:
        on, size = D["rest"]; k = H / DOGS[on]["tall"]; seat = np.array([0, *DOGS[on]["J"]["head"]]) * k; k *= size; y = v[:, 1] + .35 * (v[:, 2] < 0) * -v[:, 2]; low = ss(4.0, 2.6, y); W = np.stack([low * (y > D["low"]), 1 - low], 1); return head(name, v, t, W, dict(neck2=0, head=1), k, D, np.array([0, *D["J"]["head"]]) - seat / k)
    k = H / D["tall"]; J = {q: tuple(np.array(p) * k) for q, p in D["J"].items()}
    made = prepared(v * k, t, J, {q: r * k for q, r in D["thick"].items()}, H); W, ix = made[2]["W"], made[4]; own = [ix[q] for q in TAIL]; far = ss(D["tube"], D["tube"] * 1.35, to_line(v, [(0, *D["J"][q]) for q in ("tail1", "tail2", "tail3", "tail4", "end")]))          # the rump round the root of a tail belongs to the hips
    W[:, ix["pelvis"]] += W[:, own].sum(1) * far; W[:, own] *= (1 - far)[:, None]
    if "ears" in D: v, D = turned_ears(v, t, D)
    if "balls" in D: v = clipped(v, t, D["balls"]); made = (np.vstack([v * k, made[0][len(v):]]), *made[1:])
    if "ears" not in D or "balls" in D: cut(name, made, H, D.get("donor", "dog"), tail=D.get("tail", True))
    if not D.get("face", True): return
    z = D.get("zoom", 1); head(name, v * z, t, W, ix, k / z, larger(D, z) if z != 1 else D)


if __name__ == "__main__": cut_parts.OUT = sys.argv[3].rstrip("/") + "/"; make(sys.argv[1], sys.argv[2], DOGS[sys.argv[1]])
