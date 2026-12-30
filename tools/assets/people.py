"""One body for everybody: the MakeHuman CC0 base mesh with its CC0 shape targets, cut into parts that can still change shape.

python tools/assets/people.py        (reads assets-src/makehuman, writes assets-src/glb/parts/*_folk_human.glb; then lite.mjs and pack.mjs)
The resting figure is the mean of six young adults, so it is nobody. Everything that makes somebody of it is a shape axis: a movement of every
corner, of the joints and of the eyes, stored once and mixed on the page by weights (backend/people.py says which). A face, a neck, an arm and
a leg are cut from the same mesh with the same axes, so they always meet, and clothes are cut from the finished skin, so they always fit.
Source and licence: https://github.com/makehumancommunity/makehuman, LICENSE.md, section C: "The base mesh and proxies, Targets and modifiers
... have been released under CC0 1.0 Universal". Of the program itself (AGPL) nothing is used.
"""
import json, os, sys
import numpy as np
from build_human import JOIN, SRC, subdivide
from cut_parts import *
from scipy.sparse.linalg import splu
ALL, BODY, RACES, SEXES = SRC + "all/", 13380, ("african", "asian", "caucasian"), ("male", "female"); SAVED = {}


def target(name):
    """One shape target: how far every corner of the base mesh moves."""
    if name not in SAVED:
        rows = [l.split() for l in open(f"{ALL}{name}.target") if l[:1] not in "#\n "]; d = np.zeros((19158, 3))
        if rows: a = np.array(rows, float); d[a[:, 0].astype(int)] = a[:, 1:4]
        SAVED[name] = d
    return SAVED[name]


def one(*names, k=1.0):
    """Targets together, on both sides of the body where the name has a star."""
    return k * sum(target(n.replace("*", s)) for n in names for s in (("l", "r") if "*" in n else ("",)))


def way(*names, k=1.0, up="incr", down="decr"):
    """Two opposite targets as one axis with a sign."""
    return (one(*[n + up for n in names]) - one(*[n + down for n in names])) * k / 2


def figure(sex, age, muscle="average", weight="average"): return target(f"macrodetails/universal-{sex}-{age}-{muscle}muscle-{weight}weight")
def plain(sex, age): return sum(target(f"macrodetails/{r}-{sex}-{age}") for r in RACES) / 3 + figure(sex, age)
def mean(f): return (f("male") + f("female")) / 2
def half(f): return (f("female") - f("male")) / 2          # what the sexes differ in: weigh it with -1 to 1


def body_axes():
    """Shapes of the whole body, face and hands included. The first number behind each is what 1 means: clearly that, not a caricature."""
    young = mean(lambda s: plain(s, "young")); A = {}
    A["sex"] = half(lambda s: plain(s, "young")); A["old"] = mean(lambda s: plain(s, "old") - plain(s, "young")); A["old_sex"] = half(lambda s: plain(s, "old") - plain(s, "young"))
    A["child"] = mean(lambda s: plain(s, "child")) - young; A["baby"] = mean(lambda s: plain(s, "baby")) - young
    heavy = lambda s: figure(s, "young", "min", "max") - figure(s, "young", "min"); limbs = ("upperarm", "lowerarm", "upperleg", "lowerleg")
    A["fat"] = 1.4 * mean(heavy) + one(*[f"armslegs/*-{q}-fat-incr" for q in limbs], k=.6) + one("neck/neck-double-incr", k=.45) + one("head/head-fat-incr", k=.7) + one("cheek/*-cheek-volume-incr", k=.5) + one("stomach/stomach-pregnant-incr", k=.35) \
        + way("measure/measure-waist-circ-", "measure/measure-hips-circ-", k=.35) + way("armslegs/*-hand-fingers-diameter-", k=.8) + way("neck/neck-scale-horiz-", "neck/neck-scale-depth-", k=.4) + way("measure/measure-thigh-circ-", "measure/measure-upperarm-circ-", k=.3)
    A["fat_sex"] = 1.4 * half(heavy)
    A["thin"] = 1.1 * mean(lambda s: figure(s, "young", "average", "min")) + one(*[f"armslegs/*-{q}-fat-decr" for q in limbs], k=.4) + one("head/head-fat-decr", k=.6) + one("cheek/*-cheek-volume-decr", k=.6) + one("stomach/stomach-tone-incr", k=.3)
    strong = lambda s: figure(s, "young", "max", "max") - figure(s, "young", "average", "max")
    A["muscle"] = mean(strong) + way("armslegs/*-hand-scale-", k=.3) + one("chin/chin-bones-incr", k=.4) + way("measure/measure-neck-circ-", k=.3); A["muscle_sex"] = half(strong)
    A["belly"] = one("stomach/stomach-pregnant-incr", k=.8) + one("stomach/stomach-tone-decr", k=.6) + way("measure/measure-waist-circ-", k=.4)
    A["shoulders"] = way("measure/measure-shoulder-dist-", "torso/torso-scale-horiz-", k=.8) + one("torso/torso-vshape-incr", k=.3)
    A["hips"] = way("hip/hip-scale-horiz-", "measure/measure-hips-circ-", k=.8); A["deep"] = way("torso/torso-scale-depth-", "hip/hip-scale-depth-")
    A["throat"] = way("measure/measure-neck-circ-", "neck/neck-scale-horiz-", "neck/neck-scale-depth-", k=.6); A["fingers"] = way("armslegs/*-hand-fingers-diameter-"); A["reach"] = way("armslegs/*-hand-fingers-length-")
    return young, A


def face_axes():
    """Shapes of the face alone. Each has a sign: a long nose is the other way round a short one."""
    A = {f"face_{k}": mean(lambda s: target(f"macrodetails/{r}-{s}-young") - sum(target(f"macrodetails/{q}-{s}-young") for q in RACES) / 3) for k, r in zip("abc", RACES)}          # three faces around the mean one: any mixture of them is a face
    A |= {"skull_long": way("head/head-scale-vert-"), "skull_wide": way("head/head-scale-horiz-"), "skull_deep": way("head/head-back-scale-depth-"), "round": one("head/head-round"), "square": one("head/head-square"), "oval": one("head/head-oval"), "wedge": one("head/head-invertedtriangular"), "pear": one("head/head-triangular"), "gem": one("head/head-diamond")}
    A |= {"brow_high": way("forehead/forehead-scale-vert-"), "brow_out": way("forehead/forehead-trans-", up="forward", down="backward"), "brow_round": way("forehead/forehead-nubian-"), "temples": way("forehead/forehead-temple-"), "ridge": way("eyebrows/eyebrows-trans-", up="forward", down="backward"), "ridge_low": way("eyebrows/eyebrows-trans-", up="down", down="up"), "ridge_tilt": way("eyebrows/eyebrows-angle-", up="up", down="down")}
    A |= {"nose_long": way("nose/nose-scale-vert-"), "nose_wide": way("nose/nose-scale-horiz-"), "nose_out": way("nose/nose-scale-depth-"), "nose_big": way("nose/nose-volume-"), "nose_hump": way("nose/nose-hump-"), "nose_curve": way("nose/nose-curve-", up="convex", down="concave"), "nose_tip": way("nose/nose-point-", up="up", down="down"), "nose_bulb": way("nose/nose-point-width-"), "nose_wings": way("nose/nose-flaring-", "nose/nose-nostrils-width-"), "nose_bridge": way("nose/nose-width1-", "nose/nose-width2-"), "nose_drop": way("nose/nose-septumangle-")}
    A |= {"mouth_wide": way("mouth/mouth-scale-horiz-"), "lip_up": way("mouth/mouth-upperlip-volume-", "mouth/mouth-upperlip-height-"), "lip_low": way("mouth/mouth-lowerlip-volume-", "mouth/mouth-lowerlip-height-"), "mouth_out": way("mouth/mouth-trans-", up="forward", down="backward"), "mouth_low": way("mouth/mouth-trans-", up="down", down="up"), "corners": way("mouth/mouth-angles-", up="up", down="down"), "laugh_lines": way("mouth/mouth-laugh-lines-", up="in", down="out")}
    A |= {"eye_big": way("eyes/*-eye-scale-"), "eye_open": way("eyes/*-eye-height1-", "eyes/*-eye-height2-", "eyes/*-eye-height3-"), "eye_tilt": way("eyes/*-eye-corner2-", up="up", down="down"), "eye_apart": way("eyes/*-eye-trans-", up="out", down="in"), "eye_fold": way("eyes/*-eye-epicanthus-", up="in", down="out"), "eye_lid": way("eyes/*-eye-eyefold-", up="down", down="up"), "eye_bag": way("eyes/*-eye-bag-"), "eye_deep": way("eyes/*-eye-push1-", "eyes/*-eye-push2-", up="in", down="out")}
    A |= {"cheek_bones": way("cheek/*-cheek-bones-"), "cheek_full": way("cheek/*-cheek-volume-"), "cheek_in": way("cheek/*-cheek-inner-"), "chin_wide": way("chin/chin-width-"), "chin_long": way("chin/chin-height-"), "chin_out": way("chin/chin-prominent-"), "chin_split": way("chin/chin-cleft-"), "jaw_out": way("chin/chin-prognathism-"), "jaw_wide": way("chin/chin-bones-"), "jaw_low": way("chin/chin-jaw-drop-"), "double_chin": way("neck/neck-double-")}
    move = lambda *names, k=1.0: k * sum(target(f"expression/units/caucasian/{n.replace('*', side)}") for n in names for side in (("left", "right") if "*" in n else ("",)))
    A |= {"act_smile": move("mouth-corner-puller"), "act_sulk": move("mouth-depression"), "act_open": move("mouth-open"), "act_snarl": move("nose-*-elevation", "mouth-elevation", k=.8), "act_brows_up": move("eyebrows-*-up"), "act_brows_in": move("eyebrows-*-inner-up"), "act_brows_down": move("eyebrows-*-down")}          # what a face does with a feeling
    A |= {"ear_big": way("ears/*-ear-scale-"), "ear_tall": way("ears/*-ear-scale-vert-"), "ear_out": way("ears/*-ear-wing-"), "ear_lobe": way("ears/*-ear-lobe-"), "ear_point": one("ears/*-ear-shape-pointed")}
    return A


def follow(tri, d, n):
    """A movement goes on over the corners that were added to close holes, exactly: the movement of a baby is so large that a hole which lags behind stands out of its body as a spike."""
    k = len(d)
    if n == k: return d
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); A = sp.csr_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)); A.data[:] = 1; L = (sp.diags(np.asarray(A.sum(1)).ravel()) - A).tocsr()
    return np.vstack([d, splu((L[k:, k:] + sp.identity(n - k) * 1e-9).tocsc()).solve(-L[k:, :k] @ d)])


def long_ears(V):
    """The long pointed ear of tales, which no target has: the upper half of each ear is drawn up, back and out, and narrows to a tip. 1 is as long again as the ear.
    The ear is what moves when the whole ear is shifted; the skull round it moves far less and stays."""
    d = np.zeros_like(V)
    for side, k in (("l", 1), ("r", -1)):
        mine = np.linalg.norm(target(f"ears/{side}-ear-trans-up"), axis=1); w = np.clip((mine / mine.max() - .55) / .35, 0, 1); side_ = np.abs(V[:, 0]); lo, hi = np.percentile(side_[w > .95], [12, 45]); w = w * np.clip((side_ - lo) / (hi - lo), 0, 1); i = np.where(w > 0)[0]; p = V[i]; core = p[w[i] > .95]; low, top = np.percentile(core[:, 1], [45, 100]); size = np.ptp(core[:, 1]); t = np.clip((p[:, 1] - low) / (top - low), 0, 1); tip = core[core[:, 1] > low + .7 * (top - low)].mean(0)
        d[i] = ((t ** 1.6 * size)[:, None] * [.30 * k, .80, -.45] + np.stack([tip[0] - p[:, 0], 0 * t, tip[2] - p[:, 2]], 1) * (t ** 1.5 * .6)[:, None]) * w[i][:, None]
    return d


def load():
    V, F, g, J = [], [], None, {}
    for l in open(SRC + "base.obj"):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "): g = l.split()[1]
        elif l.startswith("f "):
            ids = [int(x.split("/")[0]) - 1 for x in l.split()[1:]]
            if g == "body": F.append(ids)
            elif g.startswith("joint-") or g == "helper-l-eye": J.setdefault(g, set()).update(ids)
    return np.array(V), np.array(F), {k: sorted(i) for k, i in J.items()}


def build():
    V, F, J = load(); young, A = body_axes(); faces = {**face_axes(), "ear_long": long_ears(V + young)}; turned = lambda d: np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1); V = turned(V + young); H, z0 = np.ptp(V[:BODY, 2]), V[:BODY, 2].min(); fit = lambda p: (p - [0, 0, z0]) / H
    flat = adjacency(BODY, edges(np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]))); W0 = json.load(open(SRC + "weights.mhw"))["weights"]; names = ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"] + [b + s for s in (".L", ".R") for b in LIMB["fore"] + LIMB["hind"]] + ["head", "ear.L", "ear.R"]; ix = {n: i for i, n in enumerate(names)}
    W = np.zeros((BODY, len(names))); lid, lip = np.zeros(BODY), np.zeros(BODY)
    for bone, rows in W0.items():
        stem, side = (bone.split(".") + [""])[:2]; to = next((k for k, pre in JOIN.items() if any(stem.startswith(q) for q in pre)), "head"); key = to if to in ix else to + "." + side
        for i, w in rows:
            if i < BODY:
                W[i, ix[key]] += w
                if stem.startswith("orbicularis"): lid[i] += w
                if stem.startswith("oris"): lip[i] += w
    at0 = lambda n: V[J["joint-" + n]].mean(0); headed = W[:, [ix["head"]]].sum(1)
    # Fat lies soft: what the targets fold where two of them meet is evened out, but not on the face and the hands.
    plain_ = np.clip(1 - headed - W[:, [i for n, i in ix.items() if n[:4] in {"meta", "fore", "hind"}]].sum(1) * 1.5, 0, 1)[:, None]
    for k, n in (("fat", 14), ("fat_sex", 14), ("belly", 8), ("shoulders", 10), ("hips", 12), ("muscle", 1), ("thin", 3)): d = A[k][:BODY]; A[k][:BODY] = d + plain_ * (diffuse(d, flat, n) - d)
    D = {k: turned(d) / H for k, d in {**A, **faces}.items()}
    # Three more that no target has: a larger head, hands or feet, grown from the joint they hang on. Whole numbers of the mesh are enough: 1 is twice as large.
    def grown(near, pivot): return {"skin": near[:, None] * (V[:BODY] - pivot) / H, "pivot": fit(pivot)}
    joint = {"head": at0("head"), "hand": at0("l-hand"), "foot": at0("l-ankle") * [1, 1, 0] + [0, 0, z0]}; both = np.array([-1, 1, 1]); right = V[:BODY, 0] < 0
    lw = lambda ks, s: sum(W[:, ix[k + s]] for k in ks); hands = {s: diffuse(lw(("metacarpus", "forepaw"), s), flat, 2) for s in (".L", ".R")}; feet = {s: diffuse(lw(("metatarsus", "hindpaw"), s), flat, 3) for s in (".L", ".R")}; crown = diffuse(headed + .35 * W[:, ix["neck2"]], flat, 4)
    own = {"head_size": grown(crown, joint["head"]), "hands": {"skin": sum(grown(hands[s], joint["hand"] * f)["skin"] for s, f in ((".L", 1), (".R", both)))}, "feet": {"skin": sum(grown(feet[s], joint["foot"] * f)["skin"] for s, f in ((".L", 1), (".R", both)))}}
    skins = {**{k: d[:BODY] for k, d in D.items()}, **{k: o["skin"] for k, o in own.items()}}; v = fit(V[:BODY]); keys = list(skins); eye_ = J["helper-l-eye"]
    eye = fit(V[eye_].mean(0)); radius_ = lambda p: float(np.linalg.norm(p - p.mean(0), axis=1).max()); er = radius_(V[eye_] / H); seen = {k: (D[k][eye_].mean(0), radius_(V[eye_] / H + D[k][eye_]) - er) if k in D else ((eye - own["head_size"]["pivot"]), er) if k == "head_size" else (np.zeros(3), 0.) for k in keys}
    was = v; v, F2, (W, lid, lip) = subdivide(v, F, [W, lid[:, None], lip[:, None]]); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); lid, lip = lid[:, 0], lip[:, 0]; skins = {k: subdivide(d, F, [])[0] for k, d in skins.items()}; F = F2          # a movement is subdivided like the skin it moves
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); n = len(v); a = adjacency(n, edges(tri)); at = lambda s: fit(at0(s)); hd, mouth = at("head"), at("mouth")
    ear = (W[:, ix["head"]] > .5) & (np.abs(v[:, 0]) > np.abs(eye[0]) * 2.12) & (np.abs(v[:, 2] - eye[2] + .010) < .026) & (v[:, 1] > eye[1] + .035) & (v[:, 1] < eye[1] + .085); ear = diffuse(ear.astype(float), a, 3)
    for s, k in ((1, "ear.L"), (-1, "ear.R")): m = ear * (v[:, 0] * s > 0) * W[:, ix["head"]]; W[:, ix[k]] = m; W[:, ix["head"]] -= m
    # The skeleton, as a function of where the joints are: called once for the resting figure and once for every axis.
    spots = ("pelvis", "spine-4", "spine-3", "spine-2", "spine-1", "l-clavicle", "l-shoulder", "l-elbow", "l-hand", "l-finger-3-1", "l-finger-3-4", "l-upper-leg", "l-knee", "l-ankle", "l-toe-2-1", "l-toe-2-4", "head", "neck"); rest = {k: at(k) for k in spots}; order = sorted(("spine-4", "spine-3", "spine-2", "spine-1"), key=lambda k: rest[k][2])[:3]
    def skeleton(p, eye):
        line = [p["pelvis"], *[p[k] for k in order], p["neck"], (p["neck"] + p["head"]) / 2, p["head"]]; arm = [p[k] for k in ("l-shoulder", "l-elbow", "l-hand", "l-finger-3-1", "l-finger-3-4")]; leg = [p[k] for k in ("l-upper-leg", "l-knee", "l-ankle", "l-toe-2-1", "l-toe-2-4")]; B = []
        def bone(name, parent, h, t): B.append(dict(i=ix[name], name=name, parent=ix.get(parent, -1), head=list(map(float, h)), tail=list(map(float, t))))
        for i, k in enumerate(names[:6]): bone(k, names[i - 1] if i else None, line[i], line[i + 1])
        for s, f in ((".L", 1), (".R", both)): bone("scapula" + s, "chest", p["l-clavicle"] * f, p["l-shoulder"] * f)
        for s, f in ((".L", 1), (".R", both)):
            for i, k in enumerate(LIMB["fore"]): bone(k + s, LIMB["fore"][i - 1] + s if i else "scapula" + s, arm[i] * f, arm[i + 1] * f)
            for i, k in enumerate(LIMB["hind"]): bone(k + s, LIMB["hind"][i - 1] + s if i else "pelvis", leg[i] * f, leg[i + 1] * f)
        bone("head", "neck2", p["head"], [0, eye[1] - .035, eye[2] - .03])
        for s, f in ((".L", 1), (".R", both)): c = np.array([eye[0] * 2.3, eye[1] + .055, eye[2] - .012]); bone("ear" + s, "head", c * f, (c + [.006, .012, .028]) * f)
        return {b["i"]: b for b in B}, dict(fore=arm[0], hind=leg[0], tail=p["pelvis"] + [0, .05, 0], head=p["head"], eye=eye, horn=np.array([.045, eye[1] + .02, eye[2] + .065]))
    def moved(k):
        p = {q: rest[q] + D[k][J["joint-" + q]].mean(0) for q in spots} if k in D else dict(rest)
        if k == "hands": p.update({q: rest[q] + (rest[q] - rest["l-hand"]) for q in ("l-finger-3-1", "l-finger-3-4")})
        if k == "feet": o = fit(joint["foot"]); p.update({q: rest[q] + (rest[q] - o) for q in ("l-toe-2-1", "l-toe-2-4", "l-ankle")})
        return skeleton(p, eye + seen[k][0])
    by, spot = skeleton(rest, eye); shifted = {k: moved(k) for k in keys}
    # Covered or plain: no intimate detail survives, on any build. The same smoothing for every axis keeps that true for every mixture.
    hips, chest = rest["pelvis"], rest[order[2]]; soft = np.clip(ball(v, [0, hips[1] - .03, rest["l-upper-leg"][2] - .035], [.075, .13, .075], .8, False) + ball(v, [.055, -.10, chest[2] + .015], [.062, .10, .062], .7), 0, 1); v = smooth(v, a, soft, 60, .5, -.30); skins = {k: smooth(d, a, soft, 60, .5, -.30) for k, d in skins.items()}; nrm = normals(v, tri)
    x, y, z = v[:, 0], v[:, 1], v[:, 2]; ax = np.abs(x); head = W[:, [ix["head"], ix["ear.L"], ix["ear.R"]]].sum(1); names24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]; r = {k: np.zeros(n) for k in names24}
    ed = np.linalg.norm((np.stack([ax, y, z], 1) - eye) / [1, 1, .8], axis=1); front = step(-y, -(eye[1] + .035), .03); r["ear_in"] = ear * .5; r["ear_out"] = ear * .5; r["lid"] = head * (1 - step(ed, er * 1.22, er * .35)) * front; r["eyering"] = head * (1 - step(ed, er * 1.75, er * .7)) * front
    lm = np.linalg.norm((v - [0, mouth[1] - .012, mouth[2]]) / [.0195, .03, .0075], axis=1); r["lip"] = head * (1 - step(lm, 1, .35)) * front; r["chin"] = head * step(-z, -(mouth[2] - .018), .015) * front * .8; r["muzzle"] = head * ball(v, [0, eye[1] - .02, mouth[2] + .01], [.03, .05, .025], .8, False) * .7; r["bridge"] = head * ball(v, [0, eye[1] - .03, eye[2] - .012], [.012, .04, .026], .6, False)
    hair = head * np.clip(step(z - .55 * (y - eye[1]) * -1, eye[2] + .043, .012) + step(y - .35 * (z - eye[2]), eye[1] + .062, .02) * step(z, mouth[2] - .012, .03), 0, 1); r["nape"] = hair * (1 - ear); r["forehead"] = head * step(z, eye[2] + .018, .01) * (1 - hair) * front; r["cheek"] = head * .35
    lw = lambda ks: sum(W[:, ix[k + s]] for k in ks for s in (".L", ".R")); low, up, ends, tr, neck = lw(("radius", "tibia")), lw(("humerus", "femur")), lw(("metacarpus", "forepaw", "metatarsus", "hindpaw")), W[:, :8].sum(1), W[:, [4, 5]].sum(1); back = step(nrm[:, 1], .1, .9)
    r.update(paw=ends, leg_lower=low, leg_upper=up, throat=neck * step(-nrm[:, 1], .1, .8), nape=np.maximum(r["nape"], neck * step(nrm[:, 1], .5, .5) * .6), saddle=tr * (1 - neck) * back, belly=tr * (1 - neck) * (1 - back), flank=tr * (1 - neck) * .25)
    for k in ("lid", "lip"):
        for q in names24:
            if q != k: r[q] = r[q] * (1 - r[k])
    R = np.stack([r[k] for k in names24], 1); R /= np.maximum(R.sum(1, keepdims=True), 1); far = geodesic(v, edges(tri), np.argmin(np.linalg.norm(v - [0, eye[1] - .03, eye[2] + .05], axis=1))); d = tangent(gradient(v, tri, diffuse(far, a, 6)) + np.array([0, 0, -.5]), nrm); at_ = dict(W=W, dir=d, claw=np.zeros(n), ao=np.ones(n), R=R)
    sum_ = lambda ks: sum(W[:, ix[k]] for k in ks); fore, hind = [{s: sum_([b + s for b in LIMB[k]]) for s in (".L", ".R")} for k in ("fore", "hind")]; headw = sum_(("head", "ear.L", "ear.R")); neck2 = W[:, ix["neck2"]]
    tall = {k: float(np.ptp((was + (D[k][:BODY] if k in D else own[k]["skin"]))[:, 2]) - 1) for k in keys}; fl = lambda q: np.round(np.asarray(q, float), 5).tolist()
    def make(name, mask, use, extra, axes, sockets=()):
        """One part with the axes that move it. moves: what each axis does to the joints and sockets, tall: to the height of the whole figure (1 at rest)."""
        ids, t = piece(v, tri, mask, at_); q = {k: s_[ids] for k, s_ in at_.items()}; q["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], t, q); aa["cap"][n0:] = 1; deltas = {k: follow(ff, skins[k][ids], len(vv)) for k in axes if np.abs(skins[k][ids]).max() > 4e-5}; bones = [by[ix[k]] for k in use]; moves = {}
        for k in deltas:
            B, S = shifted[k]; m = {"bones": fl([[*(np.array(B[b["i"]]["head"]) - b["head"]), *(np.array(B[b["i"]]["tail"]) - b["tail"])] for b in bones])}
            for s in sockets: m[s] = fl(S[s] - spot[s])
            if "eye" in sockets: m["eyeRadius"] = round(seen[k][1] * .96, 6)
            moves[k] = m
        write(name, vv, ff, aa, bones, dict(donor="folk", height=1.0, folk=True, moves=moves, tall={k: round(x, 5) for k, x in tall.items() if abs(x) > 1e-4}, **extra), deltas)
    whole, faced = [*A, "hands", "feet"], [*A, *faces, "head_size"]; sockets = {k: fl(spot[k]) for k in ("fore", "hind", "tail", "head")}; trunk = lambda **o: dict(kind="trunk", upright=True, sockets=sockets, **o)
    make("trunk_folk_human", (fore[".L"] + fore[".R"] < .55) & (hind[".L"] + hind[".R"] < .5) & (headw < .45), names[:8], trunk(), whole, tuple(sockets))
    make("bust_folk_human", (hind[".L"] + hind[".R"] < .5) & (headw < .45), names[:8] + [b + q for q in (".L", ".R") for b in LIMB["fore"]], trunk(armed=True), whole, tuple(sockets))
    make("fore_folk_human", (fore[".L"] > .25) & (x > 0), [b + ".L" for b in LIMB["fore"]], dict(kind="limb", root="fore"), whole); make("hind_folk_human", (hind[".L"] > .32) & (x > 0), [b + ".L" for b in LIMB["hind"]], dict(kind="limb", root="hind"), whole)
    make("head_folk_human", headw + neck2 * .9 > .30, ["neck2", "head", "ear.L", "ear.R"], dict(kind="head", eye=eye.tolist(), eyeRadius=er * .96, gaze=[.10, -.99, 0.], squint=.0, horn=fl(spot["horn"])), faced, ("eye", "horn"))
    print("axes", len(whole), "of the body,", len(faces) + 1, "of the face")


if __name__ == "__main__": build()
