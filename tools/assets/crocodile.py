"""A crocodile: "High Poly Crocodile" by theredcow (CC BY 4.0). Its mouth is closed, its head levelled, then it is cut into parts; every scale of the sculpture that the thinner skin cannot hold goes into a picture of its own.
python tools/assets/crocodile.py MODEL.glb OUT_DIR [DETAIL_DIR]"""
import time
from beast import *
from half import clip, mirrored
from theropod import horn
from scale_sheet import Sheet
H, UP = .90, .4826          # H: what counts as its height, so that a long low animal is not drawn huge
SPINE = dict(pelvis=(-.05, -.26), spine1=(-.04, 0), spine2=(-.03, .20), spine3=(-.03, .38), neck1=(-.04, .56), neck2=(-.03, .70), head=(-.01, .82), nose=(.02, 1.49), scapula=(.06, .47), tail1=(-.07, -.44), tail2=(-.15, -.76), tail3=(-.21, -1.09), tail4=(-.235, -1.43), end=(-.255, -1.75))
LEGS = dict(hip=(.200, -.10, -.22), knee=(.300, -.235, -.095), hock=(.245, -.405, -.245), ball=(.255, -.448, -.12), toe=(.272, -.465, -.035), shoulder=(.190, -.07, .47), elbow=(.300, -.265, .40), wrist=(.275, -.405, .49), palm=(.262, -.450, .55), finger=(.27, -.465, .62))
THICK = dict(femur=.125, tibia=.095, metatarsus=.080, hindpaw=.085, humerus=.100, radius=.085, metacarpus=.075, forepaw=.080, belly=.115)
HINGE, SHUT, GAPE = np.array([-.045, .845]), np.radians(17.5), np.radians(27); NOD, NAPE = np.radians(-13.5), np.array([-.02, .72])


def turned(v, a, o):
    """Turned up (+) or down (-) in the side plane round (y, z) = o, each corner by its own angle."""
    y, z = v[:, 1] - o[0], v[:, 2] - o[1]; return np.stack([v[:, 0], o[0] + y * np.cos(a) + z * np.sin(a), o[1] + z * np.cos(a) - y * np.sin(a)], 1)


def lower(v):
    """What belongs to the lower jaw: everything under a line through its joint; the skin of the cheek stretches between."""
    y, z = v[:, 1] - HINGE[0], v[:, 2] - HINGE[1]; th = np.degrees(np.arctan2(y, np.maximum(z, 1e-4))); web = ss(.20, .13, z); return ss(9 + 7 * web, 7 - 9 * web, th) * ss(-.10, .07, z + .15 * y)


def calm(v, w): v = turned(v, SHUT * w, HINGE); return turned(v, NOD * ss(NAPE[1] - .10, NAPE[1] + .16, v[:, 2]), NAPE) + [0, UP, 0]


def load(path):
    P, _, _ = pieces(path); v, t, _ = gather(P, ".", 5); v = v * [-1, 1, -1]; isl = islands(v, t); skin, t0 = isl[0]; bits = [(v[i], f) for i, f in isl[1:] if v[i][:, 0].mean() > 0]; eye = max((b for b, _ in bits), key=len); bits = [b for b, _ in bits if len(b) < 900]
    v = v[skin]; a = adjacency(len(v), edges(t0)); w = diffuse(lower(v), a, 12); return v, t0, a, w, eye, bits


def mouth(v, n):
    """Skin that looks at other skin close by: the inside of the mouth. Measured while it is still open."""
    at = np.where(v[:, 2] > .90)[0]; v, n, out = v[at], n[at], np.zeros(len(v)); T = cKDTree(v); hit = np.zeros(len(v))
    for d in np.arange(.02, .20, .012): e, j = T.query(v + n * d, distance_upper_bound=.010, workers=1); ok = e < .010; hit[ok] = np.maximum(hit[ok], (n[j[ok]] * n[ok]).sum(1) < -.35)
    out[at] = hit; return out


def tell(what, t0=[time.time()]): print(f"{time.time() - t0[0]:6.1f} s {what}", flush=True)


def main(path, out, detail):
    cut_parts.OUT = out.rstrip("/") + "/"; hv, ht, ha, hw, eye, bits = load(path); tell(f'read {len(hv)}'); hn = normals(hv, ht); inner = diffuse(mouth(hv, hn), ha, 10); inner = ss(.35, .65, inner)
    tell('mouth'); seen = calm(hv, hw); soft = smooth(seen, ha, np.full(len(seen), .9), 60); sn = normals(seen, ht); relief = ((seen - soft) * sn).sum(1); sheet = Sheet(1024); tell('relief')
    # thinner, but with more corners kept in the face
    face = ss(.75, .95, hv[:, 2]); _, t, ids = thin(hv * (1 + .7 * face)[:, None], ht, 86000); v, w, inner_, n0 = seen[ids], hw[ids], inner[ids], len(ids)
    keep = np.arange(n0); side = v[:, 0]; q, t2 = clip(v, t, .0016); new = len(q) - n0; T = cKDTree(v); src = np.r_[keep, T.query(q[n0:])[1]] if new else keep; used = np.unique(t2); q2, t2 = mirrored(q, t2); src = src[used]; src = np.r_[src, src[q[used][:, 0] > 0]]; v, t, w, inner_ = q2, t2, w[src], inner_[src]
    tell('thin'); a = adjacency(len(v), edges(t)); nrm = normals(v, t); J = {k: (p[0] + UP, p[1]) for k, p in SPINE.items()} | {k: (p[0], p[1] + UP, p[2]) for k, p in LEGS.items()}
    fix = lambda p, low=0.: calm(np.array([[p[0] if len(p) == 3 else 0, *p[-2:]]], float), np.array([low]))[0]; J["head"], J["nose"] = [tuple(fix(SPINE[k])[1:]) for k in ("head", "nose")]
    B, ix = skeleton(J); W, hip, shoulder = weights(v, t, J, B, ix, .72, THICK); R = body_regions(v, nrm, W, ix, hip, shoulder); hd = W[:, ix["head"]]
    e = calm(eye, np.zeros(len(eye))); eye = (e.min(0) + e.max(0)) / 2; er = float(np.ptp(e, 0).mean() / 2); s = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; x, y, z = s.T; ed = np.linalg.norm(s - eye, axis=1) / er; hinge = fix((*HINGE,))[1:]; tip = np.array([0, y[z > z.max() - .05].mean(), z.max()])
    r, left = {}, np.ones(len(v)); front = ss(hinge[1] - .10, hinge[1] + .06, z); up = ss(.35, .75, nrm[:, 1])
    def give(k, m): nonlocal left; g = left * m; r[k] = r.get(k, 0) + g; left = left - g
    give("lip", inner_); give("lid", ss(1.42, 1.15, ed)); give("eyering", ss(2.2, 1.6, ed)); give("chin", ss(.35, .65, w) * front); give("nose", near(s, (.030, tip[1] + .06, tip[2] - .075), (.034, .03, .04), .8)); snout = ss(eye[2] + .03, eye[2] + .12, z); give("bridge", snout * up); give("muzzle", snout); give("forehead", up); give("cheek", 1.); F = stack(r, len(v)); much = ss(.25, .7, hd)[:, None]; R = R * (1 - much) + F * much
    # the skin under neck and jaw is pale as the belly, and the change follows the animal's side, not the lie of single scales
    R = diffuse(R, a, 1); R /= R.sum(1, keepdims=True); legs = np.clip(hip[0] + shoulder[0], 0, 1)[:, None]; way = np.tile([0, -.1, -1.], (len(v), 1)) * (1 - legs) + np.array([0, -1., -.1]) * legs; at = dict(W=W, dir=way, claw=-.3 * inner_, ao=sheltered(v, nrm, .72) * (1 - .35 * inner_), R=R, jaw=w)
    V, T_, A, n = [v], [t], [at], len(v)
    for p in bits:
        tooth = p[:, 2].min() > .8; low = tooth and p[:, 1].mean() < HINGE[0] + np.tan(np.radians(8)) * (p[:, 2].mean() - HINGE[1]); p, f, k = horn(p, None, 6 if tooth else 7, 6 if tooth else 7); p = calm(p, np.full(len(p), float(low))); bone = "head" if tooth else "hindpaw" if p[:, 2].mean() < .2 else "forepaw"
        for g in (1, -1):
            m = len(p); wt = np.zeros((m, len(B))); wt[:, ix[bone + ("" if tooth else ".L" if g > 0 else ".R")]] = 1; rg = np.zeros((m, 24)); rg[:, N24.index("lip" if tooth else "paw")] = 1; V.append(p * [g, 1, 1]); T_.append((f if g > 0 else f[:, ::-1]) + n); n += m; A.append(dict(W=wt, dir=np.tile([0, 0, 1.], (m, 1)), claw=np.full(m, -1. if tooth else 1.), ao=.45 + .55 * ss(0, .4, k), R=rg, jaw=np.full(m, float(low))))
    v, t = np.vstack(V), np.vstack(T_); at = {k: np.concatenate([q[k] for q in A]) for k in at}; jaw = at.pop("jaw"); W = at["W"]; tot = lambda ks: sum(W[:, ix[k]] for k in ks); limb = lambda D, s: tot([b + s for b in D]); lims = sum(limb(D, g) for D in (HIND, FORE) for g in (".L", ".R")); tail, neck2, loose = tot(TAIL), W[:, ix["neck2"]], np.abs(at["claw"]) > .6
    tell('regions')
    # Where each part finds its relief: four strips of one picture, unrolled from the back to the belly; left and right share it.
    mid = lambda z: np.interp(z, [-1.75, -1.1, -.5, 0, .5, .8, 1.2, 1.5], [-.255, -.21, -.10, -.09, -.07, -.05, -.02, .0]) + UP; roll = lambda p: np.arctan2(np.abs(p[:, 0]), p[:, 1] - mid(p[:, 2])) / np.pi; body = lambda z0, z1: lambda p: np.stack([(p[:, 2] - z0) / (z1 - z0), roll(p)], 1)
    def leg(names):
        P = np.array([J[k] for k in names], float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        def f(p):
            p = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; ds = [segment_distance(p, P[i], P[i + 1]) for i in range(len(P) - 1)]; k = np.argmin([d for d, _ in ds], 0); tt = np.array([q for _, q in ds])[k, np.arange(len(p))].clip(0, 1); c = P[k] + (P[k + 1] - P[k]) * tt[:, None]; o = p - c; return np.stack([(L[k] + tt * (L[k + 1] - L[k])) / L[-1] * .9 + .05, (np.arctan2(o[:, 2], o[:, 0]) / (2 * np.pi)) + .5], 1)
        return f
    zones = dict(tail=((0, 0, 1, .22), body(-1.80, -.30)), trunk=((0, .22, 1, .27), body(-.62, .98)), head=((0, .49, 1, .27), body(.62, 1.50)), fore=((0, .76, .5, .24), leg(("shoulder", "elbow", "wrist", "palm", "finger"))), hind=((.5, .76, .5, .24), leg(("hip", "knee", "hock", "ball", "toe"))))
    hz = seen[:, 2]; hx = np.abs(seen[:, 0]); legd = {k: np.min([segment_distance(np.abs(seen) * [1, 0, 0] + seen * [0, 1, 1], J[p], J[q])[0] for p, q in D.values()], 0) for k, D in (("hind", HIND), ("fore", FORE))}; near_leg = {k: d < .14 for k, d in legd.items()}; out_leg = near_leg["hind"] & (hx > .13) | near_leg["fore"] & (hx > .13)
    for k, (box, f) in zones.items(): m = (near_leg[k] & (hx > .10)) if k in legd else (inner < .3) & (~out_leg if k == "trunk" else True); sheet.lay(box, f(seen[m]), relief[m], (sn[m] * 0)[:, 0])
    tell("sheet")
    if detail: sheet.save(detail, "crocodile")
    def picked(k): box, f = zones[k]; return sheet.at(box, f(v), (at["claw"] < -.12) | loose)
    about = dict(donor="crocodile", height=H, sheet="crocodile"); b = lambda k: B[ix[k]]; cut = lambda name, mask, use, more, d=None: save(name, v, t, {**at, "uv": picked(name.split("_")[0])}, mask, [b(k) for k in use], {**more, **about}, d)
    cut("trunk_crocodile", (lims < .60) & (tail < .5) & (W[:, ix["head"]] < .45), ("pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R"), dict(kind="trunk", sockets=dict(fore=J["shoulder"], hind=J["hip"], tail=(0, *J["tail1"]), head=(0, *J["head"]))))
    for k, D in (("hind", HIND), ("fore", FORE)): cut(f"{k}_crocodile", (limb(D, ".L") > .25) & (v[:, 0] > 0), [q + ".L" for q in D], dict(kind="limb", root=k))
    cut("tail_crocodile", tail > .40, TAIL, dict(kind="tail"))
    f = ss(eye[2] + .05, eye[2] + .20, v[:, 2])[:, None]; o = 0 * v[:, 0]; moves = dict(muzzle_length=f * np.stack([o, o, (v[:, 2] - eye[2] - .05).clip(0)], 1), muzzle_width=f * np.stack([v[:, 0], o, o], 1), jaw=swing(v, jaw, hinge, GAPE) - v, **mimic(v, np.maximum(jaw, np.abs(at["claw"]) > .6), (.17, hinge[0] + .02, hinge[1] + .05), (.075, tip[1] - .01, tip[2] - .16), (0, tip[1] + .07, tip[2] - .05), .07))
    ears = [dict(name="ear" + g, parent=ix["head"], head=(q * .10, eye[1], eye[2] - .12), tail=(q * .12, eye[1] + .02, eye[2] - .16)) for g, q in ((".L", 1), (".R", -1))]
    for g in ears: g["i"] = len(B); B.append(g)
    at["W"] = np.hstack([W, np.zeros((len(v), 2))]); save("head_croc", v, t, {**at, "uv": picked("head")}, W[:, ix["head"]] + neck2 * .9 > .30, [B[ix["neck2"]], B[ix["head"]], *ears], dict(kind="head", eye=tuple(eye), eyeRadius=er, gaze=(.80, .28, .53), squint=0.0, horn=(.05, float(y[np.abs(z - eye[2] + .1) < .02].max()), eye[2] - .1), **about), moves)
    print("eye", eye.round(3), er)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "")
