"""Sculpted quadruped -> skeleton, weights, coat regions, groom, GLB.  python build_quad.py feline|ungulate|equine"""
import sys, os, json, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); WORK = ROOT + "/assets-src/work/"
sys.path[:0] = [HERE, HERE + "/families"]
from surface import *
from quads import ALL
from export_family import export
name = sys.argv[1]; C = ALL[name]; S = C["scale"]
T = lambda p: np.array(p, float) * S
J = {k: T(p) for k, p in C["J"].items()}
z = np.load(WORK + C["base"] + ".npz"); v, f, claw = z["v"].copy(), z["f"], z["claw"].copy(); v[:, 1] -= C["y0"]; v *= S; v[:, 2] -= v[:, 2].min()
tri = triangles(f); e = edges(tri); n = len(v); a = adjacency(n, e); H = C["height"]
if C.get("relax"):                                     # calm wavy flanks: volume-preserving smoothing of the trunk only
    lo, hi = T((0, 0, C["relax"][1]))[2], 9; y0, y1 = [q * S for q in C["relax"][0]]
    m0 = np.clip((v[:, 2] - lo) / (.08 * H), 0, 1) * np.clip((v[:, 1] - y0) / (.12 * H), 0, 1) * np.clip((y1 - v[:, 1]) / (.10 * H), 0, 1); base = v.copy()
    for _ in range(90): v = v + .55 * (diffuse(v, a, 1) - v); v = v - .565 * (diffuse(v, a, 1) - v)
    v = base + (v - base) * m0[:, None]
if name == "equine": claw[:] = 0                       # hooves are painted from height, evenly on all feet

# Skeleton: the same names as every quadruped, so gaits and proportion axes are shared.
bones = []; SIDED = {"scapula", "humerus", "radius", "metacarpus", "forepaw", "femur", "tibia", "metatarsus", "hindpaw", "ear"}
def bone(k, parent, head, tail, side=0):
    for s, tag in ((1, ".L"), (-1, ".R")) if side else ((1, ""),):
        fix = lambda p: [float(p[0] * s), float(p[1]), float(p[2])]
        bones.append(dict(name=k + tag, parent=parent + tag if side and parent in SIDED else parent, head=fix(head), tail=fix(tail)))
nk = J["neck1"] * .45 + J["head"] * .55; J["neck2"] = J["head"]
bone("pelvis", None, J["pelvis"], J["spine1"]); bone("spine1", "pelvis", J["spine1"], J["spine2"]); bone("spine2", "spine1", J["spine2"], J["spine3"]); bone("chest", "spine2", J["spine3"], J["chest"])
bone("neck1", "chest", J["chest"] * .35 + J["neck1"] * .65, nk); bone("neck2", "neck1", nk, J["head"]); bone("head", "neck2", J["head"], J["nose"]); bone("ear", "head", J["ear"], J["ear_tip"], 1)
for i in range(1, 5): bone(f"tail{i}", "pelvis" if i == 1 else f"tail{i-1}", J[f"tail{i}"], J[f"tail{i+1}"])
for k, p, h, t in (("scapula", "chest", "scapula", "shoulder"), ("humerus", "scapula", "shoulder", "elbow"), ("radius", "humerus", "elbow", "carpus"), ("metacarpus", "radius", "carpus", "fetlock"), ("forepaw", "metacarpus", "fetlock", "toe"),
                   ("femur", "pelvis", "hip", "stifle"), ("tibia", "femur", "stifle", "hock"), ("metatarsus", "tibia", "hock", "metatarsus"), ("hindpaw", "metatarsus", "metatarsus", "hindtoe")): bone(k, p, J[h], J[t], 1)
names = [b["name"] for b in bones]; idx = {k: i for i, k in enumerate(names)}

# Eyes: seat the globe inside the sculpted lids and lay the lid margin on it.
eye = T(C["eye"]); out = np.array(C["gaze"], float); out /= np.linalg.norm(out); RE = C["eye_radius"]; sg = np.where(v[:, 0] < 0, -1, 1); mir = np.stack([sg, np.ones(n), np.ones(n)], 1)
q = v * mir - eye; near = np.linalg.norm(q - (q @ out)[:, None] * out, axis=1) < RE * .8; surf = np.max((q @ out)[near & (np.abs(q @ out) < RE * 2)], initial=0.0)
if surf != 0: eye = eye + out * np.clip(np.percentile((q @ out)[near & (np.abs(q @ out) < RE * 1.6)], 85), -RE, RE)
eyec = (T(C['seat']) if 'seat' in C else eye) - out * RE * C.get('eye_in', .80)
if 'seat' in C: eye = T(C['seat'])
if 'globe' in C: eyec = T(C['globe']); eye = eyec + out * RE

n0 = normals(v, tri); np.savez_compressed(WORK + name + "_mesh.npz", v=v, f=f); json.dump(dict(bones=bones), open(WORK + name + "_skel.json", "w"))
subprocess.run([ROOT + "/.tools/blender/blender", "-b", "-noaudio", "-P", HERE + "/autoweights.py", "--", WORK + name + "_mesh.npz", WORK + name + "_skel.json", WORK + name + "_w.npz"], check=True, stdout=open(WORK + "aw.log", "w"), stderr=subprocess.STDOUT)
zz = np.load(WORK + name + "_w.npz"); W, ao = zz["w"], zz["ao"]; ok = (W.sum(1) > .2) & (claw == 0)
if ok.mean() < .5:                                     # heat failed: distance to bones, limited to nearby skin
    D = np.stack([segment_distance(v, b["head"], b["tail"])[0] for b in bones], 1); W = np.exp(-(D / (D.min(1, keepdims=True) + .012 * H)) ** 2 * 2.2); print("distance weights used")
else: W[~ok] = W[ok][cKDTree(v[ok]).query(v[~ok])[1]]
for i, k in enumerate(names):
    if k.endswith(".L"): W[v[:, 0] < -.004, i] = 0
    if k.endswith(".R"): W[v[:, 0] > .004, i] = 0
W = diffuse(W, a, 4)
for i in np.where(claw > 0)[0]: W[i] = 0; W[i, idx[("forepaw" if v[i, 1] < J["hip"][1] * .5 else "hindpaw") + (".L" if v[i, 0] > 0 else ".R")]] = 1
W /= W.sum(1, keepdims=True); order = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, order, 1); w4 /= w4.sum(1, keepdims=True); nrm = normals(v, tri)
B = lambda *k: sum(W[:, idx[t]] for t in k); LR = lambda *k: B(*[t + s for t in k for s in (".L", ".R")])

# Groom: away from the nose, falling on the flanks.
nose = np.argmin(np.linalg.norm(v - J["nose"], axis=1)); geo = geodesic(v, e, [nose]); g = gradient(v, tri, diffuse(geo, a, 8))
headm = np.clip(B("head") + LR("ear"), 0, 1); neckw = np.clip(B("neck1", "neck2"), 0, 1); tailw = np.clip(B("tail1", "tail2", "tail3", "tail4") * 1.2 - .1, 0, 1)
flank = step(v[:, 2], J["elbow"][2] * .8, .15 * H) * (1 - headm) * np.clip(1 - np.abs(nrm[:, 2]), 0, 1); d = tangent(g + np.array([0, 0, -1.0]) * (.5 * flank)[:, None], nrm); d = tangent(diffuse(d, a, 14), nrm)

ax = np.abs(v[:, 0]); m = v * mir; nf = nrm * mir; R = {}; px = lambda *p: np.array(p)
ear = np.clip(LR("ear") * 1.6 - .2, 0, 1) * step(v[:, 2], C["ear_floor"] * S, .012 * H); ef = np.array(C["ear_facing"], float); ef /= np.linalg.norm(ef)
R["ear_in"] = ear * step(nf @ ef, .15, .3); R["ear_out"] = ear - R["ear_in"]
pc, pr = C["nosepad"]; pr = np.array(pr) * S; R["nose"] = ball(v, T(pc), np.maximum(pr, 1e-6), .25) if pr[0] > 0 else np.zeros(n)
de = np.linalg.norm(m - eyec, axis=1); R["lid"] = (1 - step(de, RE * C.get('lid_rim', 1.16), RE * .22)) * (claw == 0)
lp = [T(p) for p in C["lip"]]; lip = np.min([segment_distance(m, p, q_)[0] for p, q_ in zip(lp, lp[1:])], 0); R["lip"] = (1 - step(lip, .0045 * H, .004 * H)) * (1 - R["nose"]) * (.0 if name == "equine" else 1)
R["pad"] = (1 - step(v[:, 2], C["hoof_z"] * S, .006 * H)) if not C["pads"] else np.clip(diffuse(((nrm[:, 2] < -.55) & (v[:, 2] < .016 * H)).astype(float), a, 1) * 1.3, 0, 1)
skull = np.clip(headm, 0, 1) * (1 - ear); st, no = T(C["stop"]), J["nose"]; t = (st[1] - v[:, 1]) / (st[1] - no[1]); front = step(t, C["muzzle_front"], .45)
mid_z = np.interp(t, [0, 1], [C["brow_z"] * S, no[2]]); upper = step(v[:, 2], mid_z, .035 * H); below = 1 - step(v[:, 2], C["mouth_z"] * S - .012 * H, .02 * H)
R["bridge"] = skull * front * upper * (1 - below); R["muzzle"] = skull * front * (1 - upper) * (1 - below); R["chin"] = skull * below * step(t, .05, .4)
R["browspot"] = ball(m, eye + np.array([-.004, -.002, .026]) * H, np.array([.014, .018, .009]) * H, .8, mirror=False) * .85 * skull; R["eyering"] = (1 - step(np.linalg.norm((m - eyec) / (np.array([2.1, 2.3, 1.55]) * RE), axis=1), 1, .6)) * skull
R["cheek"] = skull * (1 - front) * (1 - upper) * (1 - below); R["forehead"] = skull * (1 - front) * upper
body = (1 - headm); tt = np.clip((J["tail1"][2] - v[:, 2]) / (J["tail1"][2] - J["tail5"][2]), 0, 1); R["tail"] = body * tailw * (1 - step(tt, .86, .12)); R["tail_tip"] = body * tailw * step(tt, .86, .12)
paw = 1 - step(v[:, 2], C["paw_top"] * S * .85, .03 * H); limb = np.clip(LR("humerus", "radius", "metacarpus", "forepaw", "femur", "tibia", "metatarsus", "hindpaw") * 1.2 - .1, 0, 1)
low = (1 - step(v[:, 2], J["carpus"][2] * 1.45, .12 * H)) * limb; mid = (1 - step(v[:, 2], J["elbow"][2] * 1.02, .14 * H)) * limb; rest_ = body * (1 - tailw)
R["paw"] = rest_ * paw; R["leg_lower"] = rest_ * low * (1 - paw); R["leg_upper"] = rest_ * mid * (1 - low)
torso = rest_ * (1 - np.clip(low + mid, 0, 1)); yb = np.linspace(v[:, 1].min(), v[:, 1].max(), 90); top = np.array([v[(np.abs(v[:, 1] - y) < .03 * H) & (ax < .05 * H) & (ear < .1), 2].max(initial=0) for y in yb]); drop = np.interp(v[:, 1], yb, top) - v[:, 2]
neck = 1 - step(v[:, 1], J["scapula"][1] - .02 * H, .12 * H); back = 1 - step(drop, .13 * H, .15 * H); under = step(-nrm[:, 2], .3, .6); thr = neck * step(-nrm[:, 1] * .7 - nrm[:, 2] * .7, .35, .5)
if C["mane"]:                                           # a crest of long hair that falls to one side
    crest = (1 - step(ax, C["mane"] * H, .010 * H)) * (1 - step(drop, .05 * H, .03 * H)) * step(-v[:, 1], -J["chest"][1] * 1.0 - .03 * H, .05 * H) * step(v[:, 1], J["ear"][1] - .04 * H, .03 * H) * (1 - ear)
    for k in R: R[k] = R[k] * (1 - crest)
    torso = torso * (1 - crest); nape = crest; side = np.array([.80, .05, -.55]); d = tangent(d * (1 - crest)[:, None] + side * crest[:, None], nrm)
    d = np.where((tailw > .5)[:, None], tangent(np.array([0, .25, -1.0]) * np.ones((n, 1)), nrm), d)
else: nape = torso * neck * (1 - thr) * back * .8
R["throat"] = torso * thr; R["ruff"] = torso * neck * (1 - thr) * (1 - (0 if C["mane"] else back * .8)); R["nape"] = nape
R["belly"] = torso * (1 - neck) * under; R["saddle"] = torso * (1 - neck) * back * (1 - under); R["flank"] = torso * (1 - neck) * (1 - back) * (1 - under)
for k in ("belly", "flank", "saddle", "throat", "ruff"): R[k] = diffuse(R[k], a, 10)
keys = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]
RM = np.stack([np.clip(R[k], 0, 1) for k in keys], 1); hard = [keys.index(k) for k in ("nose", "lid", "lip", "pad")]; rest = [i for i in range(24) if i not in hard]; spare = 1 - RM[:, hard].max(1)
RM[:, rest] = diffuse(RM[:, rest], a, 2 if C["mane"] else 6); spots = [keys.index("browspot"), keys.index("eyering")]
for k in spots: RM[:, [i for i in rest if i not in spots]] *= (1 - np.clip(RM[:, k], 0, 1))[:, None]
gap = np.clip(1 - RM[:, rest].sum(1), 0, 1); RM[:, keys.index("cheek")] += gap * skull; RM[:, keys.index("flank")] += gap * (1 - skull)
RM[:, rest] *= (spare / np.maximum(RM[:, rest].sum(1), 1e-6))[:, None]; RM /= np.maximum(RM.sum(1, keepdims=True), 1e-6)
np.savez_compressed(WORK + name + "_family.npz", v=v, f=f, tri=tri, n=nrm, dir=d, geo=geo, around=np.arctan2(v[:, 0], v[:, 2] - .6 * H), w=w4, j=order, regions=RM, region_names=np.array(keys), claw=claw, ao=diffuse(ao, a, 3), rim=np.array([eye]), eye=eyec, bones=json.dumps(bones))

spine = np.array([J[k] for k in ("nose", "head", "neck1", "chest", "spine3", "spine2", "spine1", "pelvis", "tail1")]); tails = np.array([J[f"tail{i}"] for i in range(1, 6)])
def centre(p, part):
    c = p.copy(); c[:, 0] = 0
    if part in ("torso", "neck"): c[:, 2] = np.interp(p[:, 1], spine[:, 1], spine[:, 2]) - (.10 * H if part == "torso" else 0); return c
    if part == "tail": c[:, 1] = np.interp(-p[:, 2], -tails[:, 2], tails[:, 1]); return c
    s = np.sign(p[:, 0])
    for mk, ch in ((p[:, 1] < J["spine2"][1], ("shoulder", "elbow", "carpus", "fetlock")), (p[:, 1] >= J["spine2"][1], ("hip", "stifle", "hock", "metatarsus"))):
        ch = np.array([J[k] for k in ch])
        for k in (0, 1): c[mk, k] = np.interp(-p[mk, 2], -ch[:, 2], ch[:, k])
    c[:, 0] *= s; return c
export(name, dict(J=J, G=dict(h=H, paw_top=C["paw_top"] * S, elbow_z=J["elbow"][2] * .95, stop=st, centre=centre, tail=tails)), dict(height=H, eyeRadius=RE, gaze=[float(x) for x in out], stance=C["stance"], squint=C.get('squint', .05), horn=[float(x) for x in T(C.get('horn', (.03, C['J']['ear'][1] - .05, C['J']['ear'][2])))], relax=None, socket=dict(neck=["neck1", "neck2"], tail="tail1")))
print("verts", n, "eye", eyec.round(3), {k: int(x) for k, x in zip(keys, RM.sum(0))})
