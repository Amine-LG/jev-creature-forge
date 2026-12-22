"""Adult human raw material from the MakeHuman CC0 base mesh, cut into the same kind of parts as the animal donors.

python build_human.py        (reads assets-src/makehuman, writes assets-src/glb/parts)
The face is the average of three adult targets, so it is nobody. The body is smoothed where a coat or skin will cover it.
"""
import json, os
import numpy as np
from cut_parts import *
SRC = ROOT + "/assets-src/makehuman/"
JOIN = dict(pelvis=("root", "pelvis", "spine05"), spine1=("spine04",), spine2=("spine03",), chest=("spine02", "spine01", "breast"), neck1=("neck01",), neck2=("neck02", "neck03"), scapula=("clavicle", "shoulder01"),
            humerus=("upperarm",), radius=("lowerarm",), metacarpus=("wrist", "metacarpal"), forepaw=("finger",), femur=("upperleg",), tibia=("lowerleg",), metatarsus=("foot",), hindpaw=("toe",))


def subdivide(v, f, extra):
    """One Catmull-Clark step on quads; extra per-vertex arrays are averaged the same way, without rounding."""
    n = len(v); fc = v[f].mean(1); e = np.sort(np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1); face = np.repeat(np.arange(len(f)), 4)
    cnt = np.bincount(inv, minlength=len(u)); s = np.zeros((len(u), 3)); np.add.at(s, inv, fc[face]); mid = v[u].mean(1); ep = np.where((cnt == 2)[:, None], (v[u].sum(1) + s) / 4, mid)
    val = np.bincount(f.ravel(), minlength=n); F = np.zeros((n, 3)); np.add.at(F, f.ravel(), np.repeat(fc, 4, 0)); F /= np.maximum(val, 1)[:, None]; E = np.zeros((n, 3)); np.add.at(E, u[:, 0], mid); np.add.at(E, u[:, 1], mid); ne = np.bincount(u.ravel(), minlength=n); E /= np.maximum(ne, 1)[:, None]
    vp = (F + 2 * E + (np.maximum(val, 3)[:, None] - 3) * v) / np.maximum(val, 3)[:, None]; edge = np.zeros(n, bool); edge[u[cnt == 1].ravel()] = True; vp[edge] = v[edge]
    q = n + inv.reshape(-1, 4); c = n + len(u) + np.arange(len(f)); quads = np.concatenate([np.stack([f[:, k], q[:, k], c, q[:, k - 1]], 1) for k in range(4)])
    return np.vstack([vp, ep, fc]), quads, [np.vstack([x, x[u].mean(1), x[f].mean(1)]) for x in extra]


def load(sex):
    V, F, g, J = [], [], None, {}
    for l in open(SRC + "base.obj"):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("g "): g = l.split()[1]
        elif l.startswith("f "):
            ids = [int(x.split("/")[0]) - 1 for x in l.split()[1:]]
            if g == "body": F.append(ids)
            elif g.startswith("joint-") or g == "helper-l-eye": J.setdefault(g, set()).update(ids)
    V = np.array(V); target = lambda n: np.loadtxt(SRC + f"targets/{n}.target", comments="#"); races = ("african", "asian", "caucasian")
    def add(n, k):
        t = target(n); V[t[:, 0].astype(int)] += t[:, 1:4] * k
    for r in races: add(f"{r}-{sex}-young", .7 / 3); add(f"{r}-{sex}-old", .3 / 3)
    add(f"universal-{sex}-young-maxmuscle-averageweight", .65)
    V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); return V, np.array(F), {k: V[sorted(i)] for k, i in J.items()}


def build(sex, tag):
    V, F, J = load(sex); H = V[:13380, 2].max() - V[:13380, 2].min(); z0 = V[:13380, 2].min(); fit = lambda p: (p - [0, 0, z0]) / H; at = lambda n: fit(J["joint-" + n].mean(0))
    v = fit(V[:13380]); W0 = json.load(open(SRC + "weights.mhw"))["weights"]; names = ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"] + [b + s for s in (".L", ".R") for b in LIMB["fore"] + LIMB["hind"]] + ["head", "ear.L", "ear.R"]; ix = {n: i for i, n in enumerate(names)}
    W = np.zeros((13380, len(names))); face = {k: np.zeros(13380) for k in ("lid", "lip")}
    for bone, rows in W0.items():
        stem, side = (bone.split(".") + [""])[:2]; to = next((k for k, pre in JOIN.items() if any(stem.startswith(q) for q in pre)), "head"); key = to if to in ix else to + "." + side
        for i, w in rows:
            if i < 13380:
                W[i, ix[key]] += w
                if stem.startswith("orbicularis"): face["lid"][i] += w
                if stem.startswith("oris"): face["lip"][i] += w
    e_ = J["helper-l-eye"]; eye = fit(e_.mean(0)); er = float(np.linalg.norm((e_ - e_.mean(0)) / H, axis=1).max())
    v, F, (W, lid, lip) = subdivide(v, F, [W, face["lid"][:, None], face["lip"][:, None]]); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); lid, lip = lid[:, 0], lip[:, 0]
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); n = len(v); a = adjacency(n, edges(tri)); hd, nk = at("head"), at("neck"); mouth = at("mouth")
    ear = (W[:, ix["head"]] > .5) & (np.abs(v[:, 0]) > np.abs(eye[0]) * 2.12) & (np.abs(v[:, 2] - eye[2] + .010) < .026) & (v[:, 1] > eye[1] + .035) & (v[:, 1] < eye[1] + .085); ear = diffuse(ear.astype(float), a, 3)
    for s, k in ((1, "ear.L"), (-1, "ear.R")): m = ear * (v[:, 0] * s > 0) * W[:, ix["head"]]; W[:, ix[k]] = m; W[:, ix["head"]] -= m
    top, tip = np.array([0, hd[1] - .01, 1.]), np.array([0, eye[1] - .035, eye[2] - .03]); p = {k: at(k) for k in ("pelvis", "spine-4", "spine-3", "spine-2", "spine-1", "l-clavicle", "l-shoulder", "l-elbow", "l-hand", "l-hand-3", "l-finger-3-1", "l-finger-3-4", "l-upper-leg", "l-knee", "l-ankle", "l-foot-1", "l-toe-2-1", "l-toe-2-4", "head", "neck")}
    print({k: q.round(3).tolist() for k, q in p.items()}, "eye", eye.round(3), er)
    zs = sorted([p["spine-4"], p["spine-3"], p["spine-2"], p["spine-1"]], key=lambda q: q[2]); line = [p["pelvis"], zs[0], zs[1], zs[2], p["neck"], (p["neck"] + p["head"]) / 2, p["head"]]
    L = lambda *k: [p[q] for q in k]; arm = L("l-shoulder", "l-elbow", "l-hand", "l-finger-3-1", "l-finger-3-4"); leg = L("l-upper-leg", "l-knee", "l-ankle", "l-toe-2-1", "l-toe-2-4"); flip = np.array([-1, 1, 1]); B = []
    def bone(name, parent, h, t): B.append(dict(i=ix[name], name=name, parent=ix.get(parent, -1), head=list(map(float, h)), tail=list(map(float, t))))
    for i, k in enumerate(names[:6]): bone(k, names[i - 1] if i else None, line[i], line[i + 1])
    for s, f in ((".L", 1), (".R", flip)): bone("scapula" + s, "chest", p["l-clavicle"] * f, p["l-shoulder"] * f)
    for s, f in ((".L", 1), (".R", flip)):
        for i, k in enumerate(LIMB["fore"]): bone(k + s, LIMB["fore"][i - 1] + s if i else "scapula" + s, arm[i] * f, arm[i + 1] * f)
        for i, k in enumerate(LIMB["hind"]): bone(k + s, LIMB["hind"][i - 1] + s if i else "pelvis", leg[i] * f, leg[i + 1] * f)
    bone("head", "neck2", p["head"], tip)
    for s, f in ((".L", 1), (".R", flip)): c = np.array([eye[0] * 2.3, eye[1] + .055, eye[2] - .012]); bone("ear" + s, "head", c * f, (c + [.006, .012, .028]) * f)
    # Covered or plain: no intimate detail survives, on any build.
    soft = np.clip(ball(v, [0, p["pelvis"][1] - .03, p["l-upper-leg"][2] - .035], [.075, .13, .075], .8, False) + ball(v, [.055, -.10, zs[2][2] + .015], [.062, .10, .062], .7), 0, 1); v = smooth(v, a, soft, 60, .5, -.30); nrm = normals(v, tri)
    # Coat regions, in the order every donor uses.
    x, y, z = v[:, 0], v[:, 1], v[:, 2]; ax = np.abs(x); R = np.zeros((n, 24)); head = W[:, [ix["head"], ix["ear.L"], ix["ear.R"]]].sum(1); names24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]; r = {k: np.zeros(n) for k in names24}
    ed = np.linalg.norm((np.stack([ax, y, z], 1) - eye) / [1, 1, .8], axis=1); front = step(-y, -(eye[1] + .035), .03); r["ear_in"] = ear * step(nrm[:, 1], -.15, .3) * 0 + ear * .5; r["ear_out"] = ear * .5
    r["lid"] = head * (1 - step(ed, er * 1.22, er * .35)) * front; r["eyering"] = head * (1 - step(ed, er * 1.75, er * .7)) * front; noseq = np.array([0, y[(ax < .004) & (z > .9)].min(), 0]); r["nose"] = head * 0
    lm = np.linalg.norm((v - [0, mouth[1] - .012, mouth[2]]) / [.0195, .03, .0075], axis=1); r["lip"] = head * (1 - step(lm, 1, .35)) * front; r["chin"] = head * step(-z, -(mouth[2] - .018), .015) * front * .8; r["muzzle"] = head * ball(v, [0, eye[1] - .02, mouth[2] + .01], [.03, .05, .025], .8, False) * .7; r["bridge"] = head * ball(v, [0, eye[1] - .03, eye[2] - .012], [.012, .04, .026], .6, False)
    hair = head * np.clip(step(z - .55 * (y - eye[1]) * -1, eye[2] + .043, .012) + step(y - .35 * (z - eye[2]), eye[1] + .062, .02) * step(z, mouth[2] - .012, .03), 0, 1); r["nape"] = hair * (1 - ear) ; r["forehead"] = head * step(z, eye[2] + .018, .01) * (1 - hair) * front; r["cheek"] = head * .35
    lw = lambda ks: sum(W[:, ix[k + s]] for k in ks for s in (".L", ".R")); low = lw(("radius", "tibia")); up = lw(("humerus", "femur")); hands = lw(("metacarpus", "forepaw", "metatarsus", "hindpaw")); tr = W[:, :8].sum(1); neck = W[:, [4, 5]].sum(1); r["paw"] = hands; r["leg_lower"] = low; r["leg_upper"] = up; r["throat"] = neck * step(-nrm[:, 1], .1, .8); r["nape"] = np.maximum(r["nape"], neck * step(nrm[:, 1], .5, .5) * .6); back = step(nrm[:, 1], .1, .9); r["saddle"] = tr * (1 - neck) * back; r["belly"] = tr * (1 - neck) * (1 - back); r["flank"] = tr * (1 - neck) * .25
    for k in ("lid", "lip"):
        for q in names24:
            if q != k: r[q] = r[q] * (1 - r[k])
    R = np.stack([r[k] for k in names24], 1); R /= np.maximum(R.sum(1, keepdims=True), 1); g = geodesic(v, edges(tri), np.argmin(np.linalg.norm(v - [0, eye[1] - .03, eye[2] + .05], axis=1))); d = gradient(v, tri, diffuse(g, a, 6)); limbs = np.clip(low + up + hands, 0, 1)[:, None]; d = tangent(d * (1 - limbs * 0) + np.array([0, 0, -.5]), nrm)
    A = dict(W=W, dir=d, claw=np.zeros(n), ao=np.ones(n), R=R)
    # Wrists, ankles and the back of the neck keep their sculpted surface; cuts sit in plain muscle.
    sum_ = lambda ks: sum(W[:, ix[k]] for k in ks); fore, hind = [{s: sum_([b + s for b in LIMB[k]]) for s in (".L", ".R")} for k in ("fore", "hind")]; headw = sum_(("head", "ear.L", "ear.R")); neck2 = W[:, ix["neck2"]]; by = {b["i"]: b for b in B}
    def make(name, mask, use, extra):
        ids, t = piece(v, tri, mask, A); q = {k: s_[ids] for k, s_ in A.items()}; q["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], t, q); aa["cap"][n0:] = 1; write(name, vv, ff, aa, [by[ix[k]] for k in use], dict(donor=tag, height=1.0, **extra))
    trunk = (fore[".L"] + fore[".R"] < .55) & (hind[".L"] + hind[".R"] < .5) & (headw < .45)
    make(f"trunk_{tag}", trunk, names[:8], dict(kind="trunk", upright=True, sockets=dict(fore=by[ix["humerus.L"]]["head"], hind=by[ix["femur.L"]]["head"], tail=(p["pelvis"] + [0, .05, 0]).tolist(), head=p["head"].tolist())))
    make(f"fore_{tag}", (fore[".L"] > .25) & (x > 0), [b + ".L" for b in LIMB["fore"]], dict(kind="limb", root="fore")); make(f"hind_{tag}", (hind[".L"] > .32) & (x > 0), [b + ".L" for b in LIMB["hind"]], dict(kind="limb", root="hind"))
    make(f"head_{tag}", headw + neck2 * .9 > .30, ["neck2", "head", "ear.L", "ear.R"], dict(kind="head", eye=eye.tolist(), eyeRadius=er * .96, gaze=[.10, -.99, 0.], squint=.0, horn=[.045, eye[1] + .02, eye[2] + .065]))
    # Chest, shoulders and arms in one piece: a shoulder is never assembled when its owner has both sides of it.
    make(f"bust_{tag}", (hind[".L"] + hind[".R"] < .5) & (headw < .45), names[:8] + [b + q for q in (".L", ".R") for b in LIMB["fore"]], dict(kind="trunk", upright=True, armed=True, sockets=dict(fore=by[ix["humerus.L"]]["head"], hind=by[ix["femur.L"]]["head"], tail=(p["pelvis"] + [0, .05, 0]).tolist(), head=p["head"].tolist())))
    np.savez(WORK + tag + "_look.npz", v=v, tri=tri, R=R)


if __name__ == "__main__":
    build("male", "human"); build("female", "woman")
