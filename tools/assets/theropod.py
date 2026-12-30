"""A real theropod: Joel Anderson's sculpted Tyrannosaurus (CC BY 4.0), straightened, made symmetric, its mouth closed, cut into parts.
python tools/assets/theropod.py MODEL.glb OUT_DIR      (then: node tools/assets/lite.mjs head_theropod trunk_theropod ...)
Skin, claws, teeth and eyes are separate pieces in the sculpture and go through the same bending, so everything stays where the artist put it."""
import sys, os, re
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cut_parts
from cut_parts import *
from raw import pieces, picture
from PIL import Image
import io
from unbend import straighten
from half import clip, mirrored
N24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def welded(v, tri):
    _, first, inv = np.unique(np.round(v, 6), axis=0, return_index=True, return_inverse=True); t = inv.ravel()[tri]; return v[first], t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])], first


def islands(v, tri):
    """The separate teeth or claws in one piece, each as its points."""
    _, lab = connected_components(adjacency(len(v), edges(tri))); return [v[lab == k] for k in range(lab.max() + 1) if (lab == k).sum() > 12]


def horn(p, root, rings, sides, fat=1.0):
    """The same tooth or claw with few corners: rings along its own bent middle line, closer together towards the point. root: a point it grows from."""
    c = p.mean(0); axis = np.linalg.svd(p - c, full_matrices=False)[2][0]; t = (p - c) @ axis; wide = lambda m: np.linalg.norm(np.ptp(p[m], 0)); a, b = t < np.quantile(t, .2), t > np.quantile(t, .8)
    if wide(a) < wide(b): axis, t = -axis, -t
    L = np.ptp(t); q = t.min() + L * np.sin(np.linspace(0, .5, rings) * np.pi) * .97; u = np.cross(axis, [0, 0, 1] if abs(axis[2]) < .8 else [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(axis, u); mid, R = [], []
    for k in range(rings):
        s = p[np.argsort(np.abs(t - q[k]))[:max(8, len(p) // 14)]]; o = (s.max(0) + s.min(0)) / 2; mid.append(o + axis * ((q[k] - (o - c) @ axis))); R.append((np.ptp((s - o) @ u) / 2, np.ptp((s - o) @ w) / 2))
    R = np.array(R); top = R[:max(2, rings // 3)].max(0); s_ = (q - t.min()) / L; R = np.minimum(R, top * np.sqrt(np.clip(1.02 - s_ ** 1.7, .001, 1))[:, None]); pts, f = [], []
    for k in range(rings):
        for j in range(sides): g = j / sides * 2 * np.pi; pts.append(mid[k] + (u * np.cos(g) * R[k, 0] + w * np.sin(g) * R[k, 1]) * fat)
    pts += [p[np.argmax(t)], np.mean(pts[:sides], 0)]; n = rings * sides
    for k in range(rings - 1):
        for j in range(sides): x, y = k * sides + j, k * sides + (j + 1) % sides; f += [[x, y, y + sides], [x, y + sides, x + sides]]
    for j in range(sides): e = (rings - 1) * sides; f += [[e + j, e + (j + 1) % sides, n], [(j + 1) % sides, j, n + 1]]
    P, F = np.array(pts), np.array(f); vol = np.einsum("ij,ij->i", P[F[:, 0]] - c, np.cross(P[F[:, 1]] - c, P[F[:, 2]] - c)).sum(); return P, F if vol > 0 else F[:, ::-1], np.r_[np.repeat(s_, sides), 1, 0]


def sheltered(v, n, radii=((.012, .3), (.03, .35), (.07, .3))):
    """How open each place is: skin that rises around it takes light away."""
    T = cKDTree(v); ao = np.ones(len(v))
    for r, w in radii:
        d, i = T.query(v, k=24, distance_upper_bound=r); ok = i < len(v); i = np.where(ok, i, 0); up = np.einsum("ijk,ik->ij", v[i] - v[:, None], n) / r; ao -= w * np.clip((np.where(ok, np.maximum(up, 0), 0)).sum(1) / np.maximum(ok.sum(1), 1) * 3.2, 0, 1)
    return ao.clip(.2, 1)


def paint(path):
    P, j, raw = pieces(path); m = next(i for i, q in enumerate(j["materials"]) if q.get("name") == "TrexColor_Brown2"); return Image.open(io.BytesIO(picture(j, raw, m, "baseColorTexture"))).convert("RGB")


short = lambda k: re.sub(r"_(TrexColor|TeethClaws|EyeColor|EyeBlack|EyeClear).*", "", k)


def unfold(v, tri, link, where, steps=70):
    """Folds so deep that the skin doubles over itself would leave slits in the body: there it relaxes into a shallow crease."""
    much = diffuse(ss(.80, .50, sheltered(v, normals(v, tri))) * where, link, 6)[:, None].clip(0, 1); d = np.maximum(np.asarray(link.sum(1)).ravel(), 1)[:, None]
    for _ in range(steps): v = v + .7 * np.minimum(much * 1.6, 1) * ((link @ v) / d - v)
    return v


def facing(v, n, reach=.075):
    """Skin that looks at other skin a little way off: the inside of a mouth or a nostril."""
    T = cKDTree(v); hit = np.zeros(len(v))
    for d in np.arange(.010, reach, .004): e, j = T.query(v + n * d); hit = np.maximum(hit, (e < .0045) & ((n[j] * n).sum(1) < -.35))
    return hit


def load(path):
    P, _, _ = pieces(path); own = {k: p for k, p in P.items() if short(k) in {"TrexSkin2", "bottomTeeth2", "topTeeth2", "L_foot_DewClaw3", "R_foot_DewClaw3", "L_foot_claw10", "L_foot_claw11", "L_foot_claw12", "R_foot_claw10", "R_foot_claw11", "R_foot_claw12", "L_handClaw6", "L_handClaw7", "R_handClaw8", "R_handClaw9", "L_Eye2", "R_Eye2", "L_outerClear2", "R_outerClear2"}}
    names = sorted(own, key=lambda k: not k.startswith("TrexSkin")); V, T, tag, n = [], [], [], 0
    for i, k in enumerate(names): v, t, first = welded(own[k]["v"], own[k]["tri"]); V.append(v); uv = own[k]["uv"][first] if not i else uv; T.append(t + n); tag.append(np.full(len(v), i)); n += len(v)
    v, tag = np.vstack(V), np.concatenate(tag); skin = v[tag == 0]; tip, nose = skin[np.argmin(skin[:, 2])], skin[np.argmax(skin[:, 2])]; out, _, _ = straighten(v, tip[[0, 2]], nose[[0, 2]], guide=tag == 0); out[:, 1] -= out[tag == 0, 1].min(); at = np.cumsum([0] + [len(x) for x in V]); return uv, {short(names[i]): (out[at[i]:at[i + 1]], T[i] - at[i]) for i in range(len(names))}


# Joints, read off the straightened sculpture: x to its left, y up, z forward; 1.5 long, .44 high.
J = dict(pelvis=(0, .350, .845), spine1=(0, .350, .930), spine2=(0, .345, 1.005), spine3=(0, .335, 1.075), neck1=(0, .322, 1.165), neck2=(0, .318, 1.250), head=(0, .312, 1.330), nose=(0, .335, 1.492),
         femur=(.062, .322, .858), tibia=(.074, .188, .828), metatarsus=(.066, .140, .700), hindpaw=(.068, .040, .712), toes=(.070, .014, .775), humerus=(.082, .288, 1.105), radius=(.096, .252, 1.128), metacarpus=(.120, .222, 1.172), forepaw=(.133, .208, 1.196), fingers=(.148, .192, 1.222),
         tail1=(0, .345, .775), tail2=(0, .345, .600), tail3=(0, .325, .420), tail4=(0, .290, .230), end=(0, .252, 0))
SEG = dict(pelvis=("pelvis", "spine1", .10), spine1=("spine1", "spine2", .10), spine2=("spine2", "spine3", .10), chest=("spine3", "neck1", .095), neck1=("neck1", "neck2", .075), neck2=("neck2", "head", .070), head=("head", "nose", .085), tail1=("tail1", "tail2", .070), tail2=("tail2", "tail3", .055), tail3=("tail3", "tail4", .045), tail4=("tail4", "end", .04))
LEG = dict(femur=("femur", "tibia"), tibia=("tibia", "metatarsus"), metatarsus=("metatarsus", "hindpaw"), hindpaw=("hindpaw", "toes")); ARM = dict(humerus=("humerus", "radius"), radius=("radius", "metacarpus"), metacarpus=("metacarpus", "forepaw"), forepaw=("forepaw", "fingers"))
HINGE, SHUT = np.array([.283, 1.338]), np.radians(26)


def jaw(v):
    """How much each corner belongs to the lower jaw, tongue included."""
    y, z = v[:, 1] - HINGE[0], v[:, 2] - HINGE[1]; th = np.degrees(np.arctan2(y, np.maximum(z, 1e-4))); return ss(-7, -15, th) * ss(-.030, .045, z + .25 * np.maximum(-y, 0)) * (np.abs(v[:, 0]) < .09)


def shut(v, w):
    y, z = v[:, 1] - HINGE[0], v[:, 2] - HINGE[1]; a = SHUT * w; return np.stack([v[:, 0], HINGE[0] + y * np.cos(a) + z * np.sin(a), HINGE[1] + z * np.cos(a) - y * np.sin(a)], 1)


# The leg of the sculpture is caught pushing off, far behind the hip. Standing: thigh forward, shin back, the long foot bone nearly upright (up, forward).
# The small arms are carried, not hung: elbow back, forearm level, claws ready.
STAND = dict(femur=(-.835, .55), tibia=(-.785, -.62), metatarsus=(-.96, .28), humerus=(-.93, -.36), radius=(-.22, .975), metacarpus=(-.30, .95), forepaw=(-.74, .67))


def stand(v, W, ix, B):
    """Turns the bones of legs and arms in the side plane, the skin follows its weights, the toes stay flat. Returns the skin and moves the joints."""
    turns = {}
    for D in (LEG, ARM):
        at = np.array(J[D[next(iter(D))][0]], float)
        for k in D:
            h, t = np.array(J[D[k][0]], float), np.array(J[D[k][1]], float); d = t - h; a = 0.0
            if k in STAND: a = np.arctan2(*STAND[k][::-1]) - np.arctan2(d[2], d[1])
            c, s = np.cos(a), np.sin(a); turns[k] = (h, at.copy(), c, s); at = at + [d[0], d[1] * c - d[2] * s, d[2] * c + d[1] * s]
    out = v.copy() * 0; rest = np.ones(len(v))
    for k, (h, to, c, s) in turns.items():
        w = W[:, ix[k + ".L"]] + W[:, ix[k + ".R"]]; q = v[:, 1:] - h[1:]; p = np.stack([v[:, 0], to[1] + q[:, 0] * c - q[:, 1] * s, to[2] + q[:, 1] * c + q[:, 0] * s], 1); out += w[:, None] * p; rest -= w
    for k, (h, to, c, s) in turns.items():
        for tag, side in ((".L", 1), (".R", -1)):
            b = B[ix[k + tag]]; d = np.array(b["tail"], float) - b["head"]; b["head"] = (h[0] * side, *to[1:]); b["tail"] = (h[0] * side + d[0], to[1] + d[1] * c - d[2] * s, to[2] + d[2] * c + d[1] * s)
    return out + rest[:, None] * v


def build(path):
    uv, P = load(path); v, tri = P["TrexSkin2"]; first = v; v, tri = clip(v, tri, .0012); v, tri = mirrored(v, tri); v, tri, _ = welded(v, tri); uv = uv[cKDTree(first).query(np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2]], 1))[1]]; link = adjacency(len(v), edges(tri)); w = jaw(v); corner = min(q[:, 2].min() for q in (P["topTeeth2"][0], P["bottomTeeth2"][0])); soft = ss(corner + .012, corner - .012, v[:, 2])[:, None][:, 0]; w = diffuse(w, link, 3) * (1 - soft) + diffuse(w, link, 60) * soft; w = diffuse(w, link, 4); v = shut(v, w); keep = np.maximum(ss(1.27, 1.33, v[:, 2]), ss(.12, .08, v[:, 1])); v = smooth(v, link, (1 - keep) * .9, 14); v = unfold(v, tri, link, (1 - keep) * ss(1.0, 1.05, v[:, 2]) * ss(.33, .30, v[:, 1])); n = len(v); a = adjacency(n, edges(tri)); nrm = normals(v, tri); x = np.abs(v[:, 0]); y, z = v[:, 1], v[:, 2]; side = np.stack([x, y, z], 1)
    names = list(SEG)[:6]; B = [dict(name=k, parent=p, head=J[SEG[k][0]], tail=J[SEG[k][1]]) for k, p in zip(names, [-1] + names)] + [dict(name=f"scapula.{s}", parent="chest", head=(q * .040, .345, 1.085), tail=(q * J["humerus"][0], *J["humerus"][1:])) for s, q in (("L", 1), ("R", -1))]
    B += [dict(name="head", parent="neck2", head=J["head"], tail=J["nose"])] + [dict(name=f"ear.{s}", parent="head", head=(q * .045, .340, 1.345), tail=(q * .055, .350, 1.330)) for s, q in (("L", 1), ("R", -1))] + [dict(name=f"tail{i}", parent="pelvis" if i == 1 else f"tail{i - 1}", head=J[f"tail{i}"], tail=J[f"tail{i + 1}"] if i < 4 else J["end"]) for i in range(1, 5)]
    for D, top in ((LEG, "pelvis"), (ARM, "scapula")):
        for s, q in (("L", 1), ("R", -1)):
            last = top + (f".{s}" if top == "scapula" else "")
            for k, (h, t) in D.items(): B.append(dict(name=f"{k}.{s}", parent=last, head=(J[h][0] * q, *J[h][1:]), tail=(J[t][0] * q, *J[t][1:]))); last = f"{k}.{s}"
    ix = {b["name"]: i for i, b in enumerate(B)}
    for i, b in enumerate(B): b["i"] = i; b["parent"] = ix.get(b["parent"], -1)
    # Along the body each corner follows the bone beside it; limbs take over where they leave the flank.
    axis = [("tail4", 0, .230), ("tail3", .230, .420), ("tail2", .420, .600), ("tail1", .600, .790), ("pelvis", .790, .930), ("spine1", .930, 1.005), ("spine2", 1.005, 1.075), ("chest", 1.075, 1.165), ("neck1", 1.165, 1.250), ("neck2", 1.250, 1.325), ("head", 1.325, 9)]; W = np.zeros((n, len(B))); along = z + .35 * (y - .33) * ss(1.24, 1.32, z)
    for k, lo, hi in axis: r = .035; W[:, ix[k]] = ss(lo - r, lo + r, along) * (1 - ss(hi - r, hi + r, along)) if lo else 1 - ss(hi - r, hi + r, along)
    W /= W.sum(1, keepdims=True); leg = np.zeros(n); d1, t1 = segment_distance(side, J["femur"], J["tibia"]); low = ss(.255, .175, y) * (z < 1.0) * (z > .6); thigh = ss(.115, .080, d1) * ss(.026, .052, x) * ss(.395, .345, y); leg = np.maximum(low, thigh) * (z < .97); leg = diffuse(leg, a, 10)
    da = np.min([segment_distance(side, J[p], J[q])[0] / r for p, q, r in (("humerus", "radius", .030), ("radius", "metacarpus", .030), ("metacarpus", "forepaw", .034), ("forepaw", "fingers", .040))], 0); arm = ss(1.25, .85, da) * ss(.078, .092, x) * (z > 1.05) * (y < .315); arm = diffuse(arm, a, 3)
    def chain(D, m, soft):
        ds = np.stack([segment_distance(side, J[h], J[t])[0] for h, t in D.values()], 1); w = np.exp(-(ds - ds.min(1, keepdims=True)) / soft); w /= w.sum(1, keepdims=True); return diffuse(w, a, 5) * m[:, None]
    WL, WA = chain(LEG, leg, .010), chain(ARM, arm, .004); W *= (1 - np.clip(leg + arm, 0, 1))[:, None]
    for D, w_ in ((LEG, WL), (ARM, WA)):
        for i, k in enumerate(D):
            for s, m in (("L", v[:, 0] >= 0), ("R", v[:, 0] < 0)): W[m, ix[f"{k}.{s}"]] = w_[m, i]
    sc = .35 * ss(.05, .09, x) * np.exp(-((z - 1.09) / .045) ** 2) * ss(.24, .29, y) * (1 - arm); W *= (1 - sc)[:, None]; W[:, ix["scapula.L"]] += sc * (v[:, 0] >= 0); W[:, ix["scapula.R"]] += sc * (v[:, 0] < 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    # Colours belong to regions.
    eyes = P["L_Eye2"][0]; e2 = P["R_Eye2"][0] * [-1, 1, 1]; eyes = eyes if abs(eyes[:, 0].mean()) > abs(e2[:, 0].mean()) else e2; eyes = eyes * [np.sign(eyes[:, 0].mean()), 1, 1]; eye = (eyes.max(0) + eyes.min(0)) / 2; er = float(np.ptp(eyes, 0).mean() / 2); hd = W[:, ix["head"]]; ed = np.linalg.norm(side - eye, axis=1); legs, arms, tail = leg, arm, W[:, [ix[f"tail{i}"] for i in range(1, 5)]].sum(1); r = {}; ny = nrm[:, 1]
    inside = (w > .3) * 0 + 0; mouth = HINGE[0] + .010 + .10 * np.maximum(z - 1.40, 0)
    r["lid"] = hd * (1 - ss(er * 1.15, er * 1.7, ed)); rest = hd - r["lid"]; r["eyering"] = rest * (1 - ss(er * 1.8, er * 2.8, ed)); rest = rest - r["eyering"]; r["browspot"] = rest * (1 - ss(.016, .030, np.linalg.norm((side - [eye[0], eye[1] + .020, eye[2]]) * [1, 1.6, .7], axis=1))); rest = rest - r["browspot"]; r["chin"] = rest * ss(.3, .7, w); rest = rest - r["chin"]; r["nose"] = rest * (1 - ss(.006, .012, np.linalg.norm(side - [.012, .338, 1.476], axis=1))); rest = rest - r["nose"]
    sn = ss(1.385, 1.420, z); up = ss(.45, .8, ny); r["bridge"] = rest * sn * up; r["muzzle"] = rest * sn * (1 - up); r["forehead"] = rest * (1 - sn) * ss(.325, .345, y); r["cheek"] = rest * (1 - sn) * (1 - ss(.325, .345, y))
    lw = WL / np.maximum(leg[:, None], 1e-6); r["leg_upper"] = legs * lw[:, 0]; r["leg_lower"] = legs * (lw[:, 1] + lw[:, 2]); foot = legs * lw[:, 3]; r["pad"] = foot * ss(-.5, -.8, ny) * (y < .02); r["paw"] = foot - r["pad"]; aw = WA / np.maximum(arm[:, None], 1e-6); r["leg_upper"] = r["leg_upper"] + arms * aw[:, 0]; r["leg_lower"] += arms * aw[:, 1]; r["paw"] += arms * (aw[:, 2] + aw[:, 3])
    body = (1 - hd - np.clip(legs + arms, 0, 1)).clip(0); r["tail_tip"] = body * W[:, ix["tail4"]]; r["tail"] = body * (tail - W[:, ix["tail4"]]).clip(0); body = (body - r["tail"] - r["tail_tip"]).clip(0); nk = W[:, [ix["neck1"], ix["neck2"]]].sum(1); dn = ss(-.25, -.75, ny); up = ss(.35, .8, ny); r["throat"] = body * nk * dn; r["nape"] = body * nk * up; r["ruff"] = body * nk * (1 - dn - up).clip(0); b_ = body * (1 - nk); r["belly"] = b_ * dn; r["saddle"] = b_ * up; r["flank"] = b_ * (1 - dn - up).clip(0)
    R = np.stack([np.clip(r.get(k, np.zeros(n)), 0, 1) for k in N24], 1); R = diffuse(R, a, 1); R /= np.maximum(R.sum(1, keepdims=True), 1e-6); way = np.tile([0, -.15, -1.], (n, 1)); way = way * (1 - legs - arms).clip(0)[:, None] + np.array([0, -1., -.1]) * (legs + arms)[:, None]; at = dict(W=W, dir=way, claw=np.zeros(n), ao=sheltered(v, nrm), R=R, uv=uv, jaw=w)
    # The painted picture tells where the wet lining of the mouth is.
    im = np.asarray(paint(path), float); px = im[(uv[:, 1] * im.shape[0]).astype(int).clip(0, im.shape[0] - 1), (uv[:, 0] * im.shape[1]).astype(int).clip(0, im.shape[1] - 1)]; pink = np.maximum(ss(1.18, 1.34, px[:, 0] / np.maximum(px[:, 1], 1)), facing(v, nrm) * (z > 1.365) * (ed > er * 3.2)); pink = diffuse(pink * (hd > .5), a, 3); at["claw"] = -.3 * ss(.35, .65, pink)
    # Teeth and claws: the artist's own, with fewer corners, planted in the same places on both sides.
    extra = []; one = lambda k: islands(*P[k]); half_ = lambda q: [i for i in q if i[:, 0].mean() > .0012]
    for k, low in (("topTeeth2", 0), ("bottomTeeth2", 1)):
        for i in half_(one(k)): p, f, up_ = horn(i, None, 6, 6, 1.0); p = shut(p, np.full(len(p), float(low))); extra.append((p, f, "head", "lip", -1 - low * 1e-6, .35 + .6 * ss(0, .45, up_)))
    # The planted foot is the left one after mirroring; whichever claws lie on the kept side belong to it.
    for k in P:
        if "law" not in k: continue
        for i in one(k):
            if i[:, 0].mean() > 0: hand = "hand" in k; p, f, up_ = horn(i, None, 7, 8, 1.0); extra.append((p, f, "forepaw.L" if hand else "metatarsus.L" if "Dew" in k else "hindpaw.L", "paw", 1, .5 + .5 * ss(0, .3, up_)))
    V, T, A = [v], [tri], [at]; total = n
    for p, f, bone_, region, kind, shade in extra:
        for s in (1, -1):
            q = p * [s, 1, 1]; m = len(q); V.append(q); T.append((f if s > 0 else f[:, ::-1]) + total); total += m; wt = np.zeros((m, len(B))); wt[:, ix[bone_ if s > 0 else bone_.replace(".L", ".R")]] = 1; rg = np.zeros((m, 24)); rg[:, N24.index(region)] = 1; A.append(dict(W=wt, dir=np.tile([0, 0, 1.], (m, 1)), claw=np.full(m, float(round(kind))), jaw=np.full(m, float(kind < -1)), ao=shade, R=rg, uv=np.zeros((m, 2))))
    v, tri = np.vstack(V), np.vstack(T); at = {k: np.concatenate([q[k] for q in A]) for k in at}; v = stand(v, at["W"], ix, B); down = v[:, 1].min(); v[:, 1] -= down; eye = eye - [0, down, 0]
    for b in B: b["head"], b["tail"] = (b["head"][0], b["head"][1] - down, b["head"][2]), (b["tail"][0], b["tail"][1] - down, b["tail"][2])
    at["down"] = down; return v, tri, at, B, ix, eye, er


def parts(path):
    v, tri, at, B, ix, eye, er = build(path); turn = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1) if isinstance(p, np.ndarray) else [float(p[0]), -float(p[2]), float(p[1])]; v = turn(v); at["dir"] = turn(at["dir"])
    for b in B: b["head"], b["tail"] = turn(b["head"]), turn(b["tail"])
    W, H = at["W"], float(v[:, 2].max()); tot = lambda ks: sum(W[:, ix[k]] for k in ks); lims = {(k, s): tot([b + s for b in bs]) for k, bs in LIMB.items() for s in (".L", ".R")}; tail, head, neck2 = tot(TAIL), W[:, ix["head"]], W[:, ix["neck2"]]; loose = np.abs(at["claw"]) > .5
    from beast import mimic, swing
    y_ = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); pin = (HINGE[0] - at["down"], HINGE[1]); jaw_ = at.pop("jaw"); e_ = turn(list(eye)); del at["down"]
    moves = {k: turn(d) for k, d in {"jaw": swing(y_, jaw_, pin, np.radians(33)) - y_, **mimic(y_, np.maximum(jaw_, np.abs(at["claw"]) > .6), (.050, pin[0] - .012, 1.375), (.030, pin[0] + .008, 1.455), (0, pin[0] + .050, 1.476), .045)}.items()}
    def make(name, mask, use, extra, deltas=None):
        ids = np.where(mask)[0]; t = tri[mask[tri].all(1)]; used = np.zeros(len(v), bool); used[t.ravel()] = True; _, lab = connected_components(adjacency(len(v), edges(t))); main = np.bincount(lab, used).argmax(); good = used & ((lab == main) | loose); t = t[good[t].all(1)]; ids = np.unique(t); new = np.full(len(v), -1); new[ids] = np.arange(len(ids)); a = {k: x[ids] for k, x in at.items()}; a["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], new[t], a); more = {k: cut_parts.carry(ff, d[ids], len(vv)) for k, d in (deltas or {}).items()}; aa["cap"][n0:] = 1; aa["claw"][n0:] = 0; write(name, vv, ff, aa, [B[ix[k]] for k in use], dict(donor="theropod", sheet="theropod", height=H, **extra), more or None)
    trunk = (sum(lims.values()) < .78) & (tail < .72) & (head < .45); spine = ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"]
    print("height", H, "eye", eye, "radius", er); make("trunk_theropod", trunk, spine, dict(kind="trunk", sockets=dict(fore=B[ix["humerus.L"]]["head"], hind=B[ix["femur.L"]]["head"], tail=B[ix["tail1"]]["head"], head=B[ix["head"]]["head"])))
    for k, bs in LIMB.items(): make(f"{k}_theropod", (lims[(k, ".L")] > .32) & (v[:, 0] > 0), [b + ".L" for b in bs], dict(kind="limb", root=k))
    make("tail_theropod", tail > .34, list(TAIL), dict(kind="tail")); make("head_theropod", head + neck2 * .9 > .30, ["neck2", "head", "ear.L", "ear.R"], dict(kind="head", eye=turn(list(eye)), eyeRadius=er, gaze=turn((.80, .06, .58)), squint=0.0, horn=turn((.030, eye[1] + .030, 1.372))), moves)


if __name__ == "__main__":
    cut_parts.OUT = sys.argv[2].rstrip("/") + "/"; parts(sys.argv[1])
