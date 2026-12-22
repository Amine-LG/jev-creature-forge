"""Wolf surface -> skeleton, weights, coat regions, groom. Writes work/canine_family.npz"""
import sys, os, json, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); WORK = ROOT + "/assets-src/work/"
sys.path[:0] = [HERE, HERE + "/families"]
import canine
from surface import *
P, M, J = canine.P, canine.M, canine.JOINTS

z = np.load(WORK + "canine_base.npz"); base, f, claw = z["v"], z["f"], z["claw"]
canine.use_mesh(base, f); pairs = canine.wolf_pairs(base); v = pairs.solve(1e-4)(base)
rim_dst = pairs.solve(1e-4)(canine.RIM)
tri = triangles(f); e = edges(tri); n = len(v); a = adjacency(n, e)

# --- skeleton -------------------------------------------------------------
bones = []
def bone(name, parent, head, tail, side=0):
    for s, tag in ((1, ".L"), (-1, ".R")) if side else ((1, ""),):
        fix = lambda p: [float(p[0] * s), float(p[1]), float(p[2])]
        par = parent + tag if side and parent in SIDED else parent
        bones.append(dict(name=name + tag, parent=par, head=fix(head), tail=fix(tail)))
SIDED = {"scapula", "humerus", "radius", "metacarpus", "forepaw", "femur", "tibia", "metatarsus", "hindpaw", "ear"}
bone("pelvis", None, J["pelvis"], J["spine1"]); bone("spine1", "pelvis", J["spine1"], J["spine2"]); bone("spine2", "spine1", J["spine2"], J["spine3"]); bone("chest", "spine2", J["spine3"], J["chest"])
bone("neck1", "chest", J["chest"], J["neck1"] * .4 + J["neck2"] * .6); bone("neck2", "neck1", J["neck1"] * .4 + J["neck2"] * .6, J["head"]); bone("head", "neck2", J["head"], J["nose"])
bone("ear", "head", J["ear"], J["ear_tip"], 1)
for i in range(1, 5): bone(f"tail{i}", "pelvis" if i == 1 else f"tail{i-1}", J[f"tail{i}"], J[f"tail{i+1}"])
bone("scapula", "chest", J["scapula"], J["shoulder"], 1); bone("humerus", "scapula", J["shoulder"], J["elbow"], 1); bone("radius", "humerus", J["elbow"], J["carpus"], 1); bone("metacarpus", "radius", J["carpus"], J["fetlock"], 1); bone("forepaw", "metacarpus", J["fetlock"], J["toe"], 1)
bone("femur", "pelvis", J["hip"], J["stifle"], 1); bone("tibia", "femur", J["stifle"], J["hock"], 1); bone("metatarsus", "tibia", J["hock"], J["metatarsus"], 1); bone("hindpaw", "metatarsus", J["metatarsus"], J["hindtoe"], 1)
names = [b["name"] for b in bones]; idx = {k: i for i, k in enumerate(names)}

# --- remove registration creases on the trunk; keep face, ears and feet ---
head_d, _ = segment_distance(v, J["head"] + [0, -.02, 0], J["nose"])
trunk = step(v[:, 2], .27, .10) * step(head_d, .085, .05) * (1 - step(v[:, 2], .86, .04))
v = smooth(v, a, np.clip(trunk, 0, 1), 60)
v = smooth(v, a, ball(v, P(1160, 150, 0), (.055, .075, .075), .5), 60)      # occiput fold
# Wolf toes sit close together: draw them in towards each paw's own axis.
for front, pj in ((True, J["fetlock"]), (False, J["metatarsus"])):
    for s_ in (1, -1):
        m = ((v[:, 1] < 0) == front) & (v[:, 0] * s_ > 0); k = (1 - step(v[:, 2], .055, .05)) * m
        cx = np.median(v[m & (v[:, 2] < .03), 0]); v[:, 0] += (cx - v[:, 0]) * .24 * k
v = smooth(v, a, ball(v, P(1255, 135, 0), (.075, .075, .045), .5), 40)      # skull roof
v = smooth(v, a, ball(v, P(1318, 290, .045), (.045, .062, .040), .6), 50, .5, -.40)    # under the eye
ear_mask = step(v[:, 2], .885, .02); v = smooth(v, a, ear_mask * .7, 8)
# Seat the globe: lids rest on the eyeball, socket walls stay behind it.
R_EYE = canine.EXTRAS["eyeRadius"]; out = canine.GAZE / np.linalg.norm(canine.GAZE); cen = P(1317, 213, .0362)
eyec = cen - out * R_EYE * .52
tc = base[tri].mean(1) * 1.0; tc[:, 0] = np.abs(tc[:, 0]); tn = np.cross(base[tri[:, 1]] - base[tri[:, 0]], base[tri[:, 2]] - base[tri[:, 0]]); tn[:, 0] *= np.sign(base[tri].mean(1)[:, 0])
skin = np.zeros(n, bool); near_ = np.linalg.norm(tc - canine.EYE[0], axis=1) < canine.EYE[1] * 1.6; skin[tri[~(near_ & (np.einsum("ij,ij->i", tn, tc - canine.EYE[0]) < 0))].ravel()] = True
sg = np.where(v[:, 0] < 0, -1, 1); mir = np.stack([sg, np.ones(n), np.ones(n)], 1); q = v * mir - eyec
def seat(q, soft=1.0):                            # slide along the gaze axis only, so the opening keeps its almond shape
    dep = q @ out; lat = np.linalg.norm(q - dep[:, None] * out, axis=1); r = R_EYE * 1.05
    want = np.sqrt(np.maximum(r * r - lat * lat, 0)); want = np.where(lat < r * .93, want, np.interp(lat, [r * .93, r * 1.5], [r * np.sqrt(1 - .93 ** 2), -r * .5]))
    return q + (np.maximum(want - dep, 0) * soft)[:, None] * out
front = skin & (np.linalg.norm(q, axis=1) < R_EYE * 2.2) & (q @ out > -R_EYE * .5); q[front] = seat(q[front]); v = (q + eyec) * mir
rim_dst = eyec + seat(rim_dst - eyec)
q = v * mir - eyec; dq = np.linalg.norm(q, axis=1); lidm = (1 - step(dq, R_EYE * 1.75, R_EYE * .7)) * skin       # even out the lid margin, then reseat
v = smooth(v, a, lidm * .8, 6); q = v * mir - eyec; q[front] = seat(q[front]); v = (q + eyec) * mir
under = ball(v, P(1322, 292, .045), (.045, .060, .036), .6) * step(np.linalg.norm(v * mir - eyec, axis=1), R_EYE * 1.9, R_EYE * .8)
v = smooth(v, a, under, 45, .5, -.30)
from scipy.sparse.csgraph import connected_components
lab = connected_components(a)[1]
for c in np.unique(lab[claw > 0]):               # claws: shorter and half buried in fur
    i = np.where(lab == c)[0]; d_, j_ = cKDTree(v[claw == 0]).query(v[i]); root = v[i][np.argsort(d_)[:20]].mean(0); v[i] = root + (v[i] - root) * .62
v[:, 0] = np.where(np.abs(v[:, 0]) < 1e-5, 0, v[:, 0]); v[:, 2] -= v[:, 2].min()
nrm = normals(v, tri)

np.savez_compressed(WORK + "canine_mesh.npz", v=v, f=f); json.dump(dict(bones=bones), open(WORK + "canine_skel.json", "w"))
subprocess.run([ROOT + "/.tools/blender/blender", "-b", "-noaudio", "-P", HERE + "/autoweights.py", "--", WORK + "canine_mesh.npz", WORK + "canine_skel.json", WORK + "canine_w.npz"], check=True, stdout=open(WORK + "aw.log", "w"), stderr=subprocess.STDOUT)
zz = np.load(WORK + "canine_w.npz"); W = zz["w"]; ao = zz["ao"]
# The heat solver can miss folds: fill from the nearest solved skin; claws follow their toe rigidly.
ok = (W.sum(1) > .2) & (claw == 0); near = cKDTree(v[ok]).query(v[~ok])[1]; W[~ok] = W[ok][near]
left = v[:, 0] > .004; right = v[:, 0] < -.004
for i, k in enumerate(names):                     # no cross-talk between left and right limbs
    if k.endswith(".L"): W[right, i] = 0
    if k.endswith(".R"): W[left, i] = 0
W = diffuse(W, a, 3); W[claw > 0] = 0
for i in np.where(claw > 0)[0]:
    W[i, idx[("forepaw" if v[i, 1] < 0 else "hindpaw") + (".L" if v[i, 0] > 0 else ".R")]] = 1
W /= W.sum(1, keepdims=True); order = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, order, 1); w4 /= w4.sum(1, keepdims=True)

# --- groom: hair runs away from the nose along the skin -------------------
nose = np.argmin(np.linalg.norm(v - P(1447, 318), axis=1)); geo = geodesic(v, e, [nose])
g = gradient(v, tri, diffuse(geo, a, 6)); down = np.array([0, 0, -1.0])
flank = step(v[:, 2], .30, .1) * step(head_d, .09, .06) * np.clip(1 - np.abs(nrm[:, 2]), 0, 1)
d = tangent(g + down * (.55 * flank)[:, None], nrm); d = tangent(diffuse(d, a, 10), nrm); soft_ = (1 - step(head_d, .10, .04))[:, None]; d = tangent(d * (1 - soft_) + soft_ * diffuse(d, a, 40), nrm)
B = lambda *k: sum(W[:, idx[q]] for q in k)
LR = lambda *k: B(*[q + s for q in k for s in (".L", ".R")])

# --- regions (each 0..1, resolved to weights that sum to 1) ---------------
R = {}
ear = np.clip(LR("ear") * 1.6 - .2, 0, 1) * step(v[:, 2], .855, .03)
axis = canine.P(1232, 25, .062) - canine.P(1222, 150, .046); fwd = np.array([.55, -.83, 0])
xs = v * [1, 1, 1]; nf = nrm.copy(); nf[:, 0] *= np.sign(v[:, 0] + 1e-9)
R["ear_in"] = ear * step(nf @ (fwd / np.linalg.norm(fwd)), .15, .3); R["ear_out"] = ear * (1 - step(nf @ (fwd / np.linalg.norm(fwd)), .15, .3))
nosepad = ball(v, P(1440, 312, .0), (.024, .021, .0165), .22)
ax = np.abs(v[:, 0]); px = 600 - v[:, 1] / M; py = 1165 - v[:, 2] / M
R["nose"] = nosepad
de = np.min(np.linalg.norm(np.stack([ax, v[:, 1], v[:, 2]], 1)[:, None] - rim_dst[None], axis=2), 1)
R["lid"] = 1 - step(de, .0032, .003)
socket = np.linalg.norm(np.stack([ax, v[:, 1], v[:, 2]], 1) - eyec, axis=1)
# lip line from mouth corner to the front of the lower lip
lip = np.min([segment_distance(np.stack([ax, v[:, 1], v[:, 2]], 1), P(*p, w1), P(*q, w2))[0] for p, w1, q, w2 in (((1303, 322), .042, (1340, 336), .037), ((1340, 336), .037, (1385, 350), .032), ((1385, 350), .032, (1425, 345), .018), ((1425, 345), .018, (1434, 341), .0))], 0)
R["lip"] = (1 - step(lip, .0040, .0045)) * (1 - nosepad)
hd = 1 - step(px, 1175 + 78 * step(py, 235, 80), 60)                      # 0 on the head, 1 behind it
headm = (1 - hd) * (1 - ear)
R["bridge"] = headm * step(px, 1345, 40) * (1 - step(py, 288 + (px - 1400) * .35, 22)) 
R["muzzle"] = headm * step(px, 1325, 95) * step(py, 288 + (px - 1400) * .35, 22)
R["chin"] = headm * step(py, 338, 14) * step(px, 1290, 40)
R["browspot"] = ball(v, P(1326, 192, .034), (.013, .016, .0085), .8) * .9
R["cheek"] = headm * (1 - step(px, 1325, 95)) * step(py, 236, 34) * (1 - step(py, 330, 20)) 
R["eyering"] = (1 - step(np.linalg.norm((np.stack([ax, v[:, 1], v[:, 2]], 1) - eyec) / [.028, .032, .018], axis=1), 1, .7)) * headm
R["forehead"] = headm * (1 - step(px, 1345, 40)) * (1 - step(py, 236, 34))
body = hd * (1 - ear)
tail = np.clip(B("tail1", "tail2", "tail3", "tail4") * 1.2 - .1, 0, 1); tt = np.clip((py - 420) / 430, 0, 1)
R["tail"] = body * tail * (1 - step(tt, .80, .25)); R["tail_tip"] = body * tail * step(tt, .80, .25)
R["tail_top"] = np.zeros(n)
paw = 1 - step(v[:, 2], .060, .03)
pad = ((nrm[:, 2] < -.55) & (v[:, 2] < .017)).astype(float); pad = diffuse(pad, a, 1)
low = 1 - step(v[:, 2], .33, .10); mid = (1 - step(v[:, 2], .47, .10)) * step(LR("humerus", "radius", "femur", "tibia"), .35, .5)
R["pad"] = body * np.clip(pad * 1.3, 0, 1); R["paw"] = body * paw * (1 - tail)
R["leg_lower"] = body * low * (1 - paw) * (1 - tail); R["leg_upper"] = body * mid * (1 - low) * (1 - tail)
torso = body * (1 - np.clip(low + mid, 0, 1)) * (1 - tail)
neckm = 1 - step(v[:, 1], P(960, 0)[1], .16)
back = step(py, 0, 1) * (1 - step(py - np.interp(px, [150, 200, 300, 400, 880, 950, 1000, 1050, 1150], [398, 352, 322, 309, 302, 276, 241, 200, 125]), 105, 120))
belly = step(-nrm[:, 2], .25, .6) 
throat = step(px, 1040, 60) * step(-nrm[:, 1] * .7 - nrm[:, 2] * .7, .35, .5)
R["throat"] = torso * throat; R["ruff"] = torso * neckm * (1 - throat) * (1 - back * .55); R["nape"] = torso * neckm * (1 - throat) * back * .55
R["belly"] = torso * (1 - neckm) * belly * (1 - throat); R["saddle"] = torso * (1 - neckm) * back * (1 - belly); R["flank"] = torso * (1 - neckm) * (1 - back) * (1 - belly)
del R["tail_top"]
keys = list(R); RM = np.stack([np.clip(R[k], 0, 1) for k in keys], 1)
hard = [keys.index(k) for k in ("nose", "lid", "lip", "pad")]; rest = [i for i in range(len(keys)) if i not in hard]
RM[:, hard] = np.clip(RM[:, hard], 0, 1); spare = 1 - np.clip(RM[:, hard].max(1), 0, 1)
RM[:, rest] = diffuse(RM[:, rest], a, 5); spot = keys.index("browspot"); ring = keys.index("eyering")
for k in (spot, ring):
    o = [i for i in rest if i not in (spot, ring)]; RM[:, o] *= (1 - np.clip(RM[:, k], 0, 1))[:, None]
gap = np.clip(1 - RM[:, rest].sum(1), 0, 1); low_ = step(py, 236, 20)
for k_, m_ in (("cheek", (1 - hd) * low_), ("forehead", (1 - hd) * (1 - low_)), ("flank", hd)): RM[:, keys.index(k_)] += gap * m_
RM[:, rest] *= (spare / np.maximum(RM[:, rest].sum(1), 1e-6))[:, None]
RM /= np.maximum(RM.sum(1, keepdims=True), 1e-6)
around = np.arctan2(v[:, 0], v[:, 2] - np.interp(-v[:, 1], [-.4, 0, .3, .5, .75], [.55, .58, .58, .70, .78]))
np.savez_compressed(WORK + "canine_family.npz", v=v, f=f, tri=tri, n=nrm, dir=d, geo=geo, around=around, w=w4, j=order, regions=RM, region_names=np.array(keys), claw=claw, ao=diffuse(ao, a, 3),
                    rim=rim_dst, eye=np.array(eyec), bones=json.dumps(bones))
print("verts", n, "tris", len(tri), "bones", len(bones), "regions", dict(zip(keys, RM.sum(0).round(0))))
if "--eye" in sys.argv:
    q = v - eyec; m = (np.linalg.norm(q, axis=1) < .02) & (v[:, 0] > 0); up_ = np.cross(out, np.cross([0, 0, 1], out)); up_ /= np.linalg.norm(up_); sd_ = np.cross(up_, out)
    print("eyec", (eyec * 1000).round(1), "out", out.round(2))
    for i in np.where(m)[0][np.argsort((q[m] @ up_))]:
        print(f"up {q[i]@up_*1000:6.1f} side {q[i]@sd_*1000:6.1f} depth {q[i]@out*1000:6.1f} r {np.linalg.norm(q[i])*1000:5.1f} skin {int(skin[i])}")
