"""A frog: a scan of a living Japanese marsh frog (by ffish.asia and floraZia.com, CC0). One half is mirrored, the hind legs are folded under it as a frog sits, the mouth is cut open along its own lips.
python tools/assets/frog.py MODEL.glb OUT_DIR      the picture of its skin: python tools/assets/sheet.py MODEL.glb Q11275-1all frog"""
from limber import *
from half import clip, mirrored
import io
from raw import picture
from PIL import Image
H = 1.6          # how tall the whole animal counts: a crouching frog fills less of the unit than a standing beast
SPINE = dict(pelvis=(.14, -.40), spine1=(.18, -.12), spine2=(.20, .20), spine3=(.20, .50), neck1=(.20, .76), neck2=(.22, .88), head=(.23, 1.0), nose=(.17, 1.64), scapula=(.38, .76), tail1=(.14, -.46), tail2=(.12, -.52), tail3=(.11, -.57), tail4=(.10, -.61), end=(.10, -.65))
LEGS = dict(hip=(.15, .05, -.48), knee=(.76, -.05, -.58), hock=(.23, -.17, -1.25), ball=(.78, -.50, -1.33), toe=(1.30, -.83, -1.00), shoulder=(.30, .05, .78), elbow=(.56, -.17, .66), wrist=(.49, -.48, .78), palm=(.45, -.55, .92), finger=(.42, -.60, 1.14))
THICK = dict(femur=.25, tibia=.20, metatarsus=.17, hindpaw=.40, humerus=.14, radius=.13, metacarpus=.15, forepaw=.27, belly=-9.)
LIPS = np.array([(0, .100, 1.60), (.10, .098, 1.55), (.20, .135, 1.42), (.262, .170, 1.30), (.305, .205, 1.20), (.333, .226, 1.10)]); LIPS = np.vstack([LIPS[:0:-1] * [-1, 1, 1], LIPS])
EYE, R_EYE, LOOK, HINGE, GAPE = np.array([.160, .385, 1.305]), .098, unit((.86, .12, .42)), np.array([.215, 1.03]), np.radians(26)


def load(path, goal=80000):
    P, j, raw = pieces(path); v, t, uv = gather(P, "^Object_(6|7|8|9|10)$", 5); v = np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1); ids, t = islands(v, t)[0]; v, uv = v[ids], uv[ids]; m = next(i for i, q in enumerate(j["materials"]) if q.get("name", "").startswith("Q11275")); im = np.asarray(Image.open(io.BytesIO(picture(j, raw, m, "baseColorTexture"))).convert("RGB"), float) / 255; h, w, _ = im.shape; c = im[(uv[:, 1] % 1 * (h - 1)).astype(int), (uv[:, 0] % 1 * (w - 1)).astype(int)]
    v[:, 0] -= np.interp(v[:, 2], [-.3, -.1, .3, .5, .7, .9, 1.6], [0, .02, .02, .008, -.013, -.026, -.020]) * ss(.45, .2, np.abs(v[:, 0])); big = 1 + .8 * ss(.95, 1.15, v[:, 2]); _, t, ids = thin(v * big[:, None], t, goal); v, uv, c = v[ids], uv[ids], c[ids]
    q, t2 = clip(v, t, .004); src = np.r_[np.arange(len(v)), cKDTree(v).query(q[len(v):])[1]].astype(int); used = np.unique(t2); right = q[used][:, 0] > 0; src = src[used]; v, t = mirrored(q, t2); src = np.r_[src, src[right]]; ids, t = islands(v, t)[0]; return v[ids], t, uv[src[ids]], c[src[ids]]


def flat(v, w, sure):
    """The upper side of a hand or foot: the direction in which it is thinnest."""
    p = v[w > sure]; p = p - p.mean(0); d = np.linalg.eigh(p.T @ p)[1][:, 0]; return d * np.sign(d[1] or 1)


def main(path, out):
    cut_parts.OUT = out.rstrip("/") + "/"; v, t, uv, c = load(path); T = cKDTree(v); line = v[T.query(LIPS)[1]]; line[:, 0] = (line[:, 0] - line[::-1, 0]) / 2; line[:, 1:] = (line[:, 1:] + line[::-1, 1:]) / 2; v0 = len(v); v, t, up, low = lipline(v, t, line, (0, .30, 1.56), (0, .05, 1.45)); extra = low[1:-1]; back_ = np.r_[np.arange(v0), up[1:-1]]; uv, c = uv[back_], c[back_]
    n = len(v); a = adjacency(n, edges(t)); x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; lip = np.interp(x, LIPS[5:, 0], LIPS[5:, 1]); under = np.zeros(n, bool); under[extra] = True; over = np.zeros(n, bool); over[up[1:-1]] = True
    one = under | (y < lip - .035) & (z > 1.14) & (y < .2); none = over | (y > lip + .03) | (z < 1.0); jaw = np.where(one, 1., .5); d = np.maximum(np.asarray(a.sum(1)).ravel(), 1)
    for _ in range(500): jaw = np.where(one, 1., np.where(none, 0., (a @ jaw) / d))
    # the scanned eye makes room for a real one
    s = np.stack([x, y, z], 1); e = s - EYE; far = np.linalg.norm(e, axis=1); see = (e @ LOOK) / np.maximum(far, 1e-6); hole = ss(.52, .66, see) * ss(1.45, 1.2, far / R_EYE); s = s * (1 - hole[:, None]) + hole[:, None] * (EYE + e / far[:, None] * R_EYE * .80); v = s * np.stack([np.where(v[:, 0] < 0, -1, 1), np.ones(n), np.ones(n)], 1)
    J = dict(SPINE) | LEGS; B, ix = skeleton(J); W, hip, shoulder = weights(v, t, J, B, ix, .8, THICK); nrm = normals(v, t); keepR = body_regions(v, nrm, W, ix, hip, shoulder)
    foot, hand = [flat(np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2]], 1), (W[:, ix[k + ".L"]] + W[:, ix[k + ".R"]]), .7) for k in ("hindpaw", "forepaw")]; print("foot up", foot.round(2), "hand up", hand.round(2)); sky = (0, 1, 0)
    k = len(v); add, ft, fj, fs = sack(v, up, low, 1.12, gap=.03); v = np.vstack([v, add]); t = np.vstack([t, ft]); jaw = np.r_[jaw, fj]; m = len(add); W = np.vstack([W, np.zeros((m, len(B)))]); W[k:, ix["head"]] = 1; uv = np.vstack([uv, np.zeros((m, 2))]); c = np.vstack([c, np.tile([.5, .3, .3], (m, 1))]); inner = np.r_[np.zeros(k), np.ones(m)]
    v, body, R0 = fold(v, W, B, ix, J, [(HIND, dict(femur=(.62, .12, .78), tibia=(-.12, -.43, -.89), metatarsus=((.38, -.10, .92), foot, (.05, 1, .1)), hindpaw=((.42, -.045, .90), foot, (0, 1, .05)))), (FORE, dict(humerus=(.62, -.72, -.28), radius=(-.22, -.95, .22), metacarpus=((-.2, -.25, .95), hand, sky), forepaw=((-.15, -.08, .98), hand, sky)))], .245, SPINE["pelvis"])
    a = adjacency(len(v), edges(t)); legs = sum(W[:, ix[q + g]] for D in (HIND, FORE) for q in D for g in (".L", ".R")); bend = 4 * legs * (1 - legs); v = smooth(v, a, .8 * np.r_[bend[:k], np.zeros(m)], 12); low_ = np.percentile(v[:, 1], .15); v[:, 1] -= low_; put = lambda p: tuple(body(p) - [0, low_, 0])
    for b in B: b["head"], b["tail"] = tuple(np.array(b["head"]) - [0, low_, 0]), tuple(np.array(b["tail"]) - [0, low_, 0])
    v[:, 1] = np.where(v[:, 1] < 0, v[:, 1] * .2, v[:, 1]); nrm = normals(v, t); J2 = {q: None for q in ()}; hd = W[:, ix["head"]]; ed = np.r_[far / R_EYE, np.full(m, 9.)]; sx = np.r_[s, add]; X, Y, Z = np.abs(sx[:, 0]), sx[:, 1], sx[:, 2]; ny = np.r_[normals(np.vstack([s * np.stack([np.sign(v[:k, 0]) + (v[:k, 0] == 0), np.ones(k), np.ones(k)], 1), add]), t)[:, 1]]
    pale = ss(.40, .55, c.mean(1)) * ss(.30, .12, (c.max(1) - c.min(1)) / np.maximum(c.max(1), .05)) * ss(.4, -.1, ny); r, rest = {}, np.ones(len(v))
    def give(q, g): nonlocal rest; w = rest * g; r[q] = r.get(q, 0) + w; rest = rest - w
    give("lip", inner); give("lid", ss(1.5, 1.15, ed) * (ny < 9)); give("chin", np.maximum(jaw > .5, 0) * ss(.5, 0, ny)); give("throat", pale * ss(1.0, .9, Z) + ss(-.2, -.6, ny) * ss(.25, .1, Y)); give("nose", near(sx, (.075, .265, 1.56), (.03, .03, .04), .8)); give("eyering", ss(1.9, 1.5, ed)); give("bridge", ss(.16, .10, X) * ss(1.3, 1.4, Z)); give("muzzle", ss(1.35, 1.45, Z)); give("forehead", ss(.3, .7, ny)); give("cheek", 1.); F = stack(r, len(v)); R = np.vstack([keepR, F[k:]]); g = ss(.25, .7, hd)[:, None]; R = R * (1 - g) + F * g; R = diffuse(R, a, 1); R /= R.sum(1, keepdims=True)
    A = dict(W=W, dir=np.tile([0, -.1, -1.], (len(v), 1)), claw=-.3 * inner, ao=np.r_[sheltered(v, nrm, .8)[:k], fs], R=R, uv=uv); about = dict(donor="marshfrog", height=H, sheet="frog"); b = lambda q: B[ix[q]]; limb = lambda D, g: sum(W[:, ix[q + g]] for q in D); lims = sum(limb(D, g) for D in (HIND, FORE) for g in (".L", ".R")); root = lambda q: b(q)["head"]; tail = root("tail1")
    save("trunk_marshfrog", v, t, A, (lims < .62) & (hd < .5), [b(q) for q in ("pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R")], dict(kind="trunk", sockets=dict(fore=root("humerus.L"), hind=root("femur.L"), tail=tail, head=root("head")), **about))
    for q, D in (("hind", HIND), ("fore", FORE)): save(f"{q}_marshfrog", v, t, A, (limb(D, ".L") > .22) & (v[:, 0] > 0), [b(w + ".L") for w in D], dict(kind="limb", root=q, **about))
    ears = [dict(name="ear" + g, parent=ix["head"], i=len(B) + i, head=put((q * .30, .40, 1.10)), tail=put((q * .33, .41, 1.06))) for i, (g, q) in enumerate(((".L", 1), (".R", -1)))]; A["W"] = np.hstack([W, np.zeros((len(v), 2))]); o = 0 * X; f = ss(1.34, 1.46, Z)[:, None]; turn_ = lambda q: q @ R0.T
    raw = np.stack([sx[:, 0] * np.r_[np.where(v[:k, 0] < 0, -1, 1), np.ones(m)], Y, Z], 1); moves = dict(muzzle_length=f * np.stack([o, o, (Z - 1.34).clip(0)], 1), muzzle_width=f * np.stack([raw[:, 0], o, o], 1), jaw=swing(raw, jaw, HINGE, GAPE) - raw, **mimic(raw, jaw, (.33, .22, 1.12), (.12, .11, 1.55), (0, .25, 1.6), .13)); moves = {q: turn_(w) for q, w in moves.items()}
    save("head_marshfrog", v, t, A, W[:, ix["head"]] + W[:, ix["neck2"]] * .9 > .30, [b("neck2"), b("head"), *ears], dict(kind="head", eye=put(EYE), eyeRadius=R_EYE, gaze=tuple(turn_(LOOK)), squint=0.0, horn=put((.10, .50, 1.15)), **about), moves)
    if len(sys.argv) > 3: np.savez(sys.argv[3], v=v, tri=t, c=c, jaw=jaw, lims=lims, w0=v + moves["jaw"])


if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
