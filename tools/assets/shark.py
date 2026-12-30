"""A great white shark: "Cretoxyrhina - The Ginsu Shark" by Julian Johnson-Mortimer (CC BY 4.0), a fossil relative with the same build. Its jaws are brought nearer together; fins and tail stay as sculpted and get bones of their own.
python tools/assets/shark.py MODEL.glb OUT_DIR      the picture of its skin: python tools/assets/sheet.py MODEL.glb body1 shark"""
from beast import *
from half import clip, mirrored
import io
from raw import picture
from PIL import Image
K, HOME = .0262, np.array([0, 10.0, 7.5])          # 61 units long in the file; HOME: where head and body meet
SPINE = [("pelvis", (10.0, -24.)), ("spine1", (9.9, -16.5)), ("spine2", (10.0, -10.)), ("chest", (10.0, -4.)), ("neck1", (10.0, 1.5)), ("neck2", (10.0, 4.6)), ("head", (10.0, 7.5)), ("nose", (9.9, 19.6))]
TAILS = [(10.35, -27.5), (10.4, -30.0), (10.4, -32.4), (10.4, -34.6), (10.6, -41.2)]
FINS = {"fin#0": ((4.5, 6.9, -1.2), (13.8, 1.8, -3.6)), "fin#1": ((1.7, 5.9, -17.6), (2.7, 4.3, -20.0))}
HINGE, SHUT, GAPE = np.array([7.9, 9.4]), np.radians(15), np.radians(25)


def settle(a, fixed, value, n=500):
    w = np.where(fixed, value, .5); d = np.maximum(np.asarray(a.sum(1)).ravel(), 1)
    for _ in range(n): w = np.where(fixed, value, (a @ w) / d)
    return w


def load(path, goal=76000):
    P, j, raw = pieces(path); v, t, uv = gather(P, "^body", 5); im = np.asarray(Image.open(io.BytesIO(picture(j, raw, 1, "baseColorTexture"))).convert("RGB"), float) / 255; h, w, _ = im.shape; c = im[(uv[:, 1] % 1 * (h - 1)).astype(int), (uv[:, 0] % 1 * (w - 1)).astype(int)]
    fine = 1 + .9 * ss(8, 12, v[:, 2]) * ss(12.5, 11, v[:, 1]); _, t, ids = thin(v * fine[:, None], t, goal); v, uv, c = v[ids], uv[ids], c[ids]          # more corners for the mouth
    q, t2 = clip(v, t, .03); T = cKDTree(v); src = np.r_[np.arange(len(v)), T.query(q[len(v):])[1]].astype(int); used = np.unique(t2); src = src[used]; right = q[used][:, 0] > 0; v, t = mirrored(q, t2); src = np.r_[src, src[right]]; e = [p["v"] for k, p in P.items() if k.startswith("eye")]; e = np.vstack(e); e = e[e[:, 0] > 0]; return v, t, uv[src], c[src], e


def main(path, out):
    cut_parts.OUT = out.rstrip("/") + "/"; v, t, uv, c, e = load(path); n = len(v); a = adjacency(n, edges(t)); x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; red = c[:, 0] - (c[:, 1] + c[:, 2]) / 2; light = c.mean(1); eye = (e.min(0) + e.max(0)) / 2; er = float(max(np.ptp(e[:, 1]), np.ptp(e[:, 2])) / 2); print("eye", eye, np.ptp(e, 0))
    # what is lower jaw: the skin below the corner of the mouth, seen from there
    th = np.degrees(np.arctan2(y - HINGE[0], (z - HINGE[1]).clip(1e-3))); front = z > HINGE[1] + .6; jaw = settle(a, (front & (th < -24)) | (front & (th > -7)) | (z < 6.2), np.where(front & (th < -24), 1., 0.)); jaw = ss(.10, .90, jaw)
    pink = diffuse(ss(.07, .16, red) * (z > 8.5), a, 1); pink = np.where((z > 8.2) & (z < 17.5) & (y < 9.2), pink, 0); nrm0 = normals(v, t); bone = (light > .62) & (red < .16) & (diffuse(pink, a, 5) > .30) & (z > 10) & (np.abs(th + 15) < 14); inside = ss(.3, .6, pink) * ~bone; print("lining", (inside > .5).sum(), "teeth", bone.sum())
    v = swing(v, jaw, HINGE, -SHUT); nrm = normals(v, t); names = [k for k, _ in SPINE[:-1]]; pts = [p for _, p in SPINE]
    B = [dict(name=k, parent=i - 1, head=(0, *pts[i]), tail=(0, *pts[i + 1])) for i, k in enumerate(names)]; B += [dict(name=f"tail{i + 1}", parent=0 if not i else len(B) + i - 1, head=(0, *TAILS[i]), tail=(0, *TAILS[i + 1])) for i in range(4)]
    B += [dict(name="scapula" + s, parent=3, head=(g * 2., 9., -1.), tail=(g * 4.5, 7., -1.)) for s, g in ((".L", 1), (".R", -1))]; B += [dict(name=k + s, parent=3 if k == "fin#0" else 0, head=tuple(np.array(p) * [g, 1, 1]), tail=tuple(np.array(q) * [g, 1, 1])) for k, (p, q) in FINS.items() for s, g in ((".L", 1), (".R", -1))]; ix = {b["name"]: i for i, b in enumerate(B)}
    for i, b in enumerate(B): b["i"] = i
    # along the body every corner follows the two bones it lies between
    W = np.zeros((n, len(B))); order = ["tail4", "tail3", "tail2", "tail1", "pelvis", *names[1:]]; at = np.array([B[ix[k]]["head"][2] for k in order]); left = np.ones(n)
    for k, z0, w in list(zip(order, at, np.r_[np.full(4, .9), np.full(7, 1.8)]))[:0:-1]: on = ss(z0 - w, z0 + w, z); W[:, ix[k]] = left * on; left = left * (1 - on)
    W[:, ix["tail4"]] = left; s = np.stack([x, y, z], 1); fin = np.zeros(n)
    for k, (p, q) in FINS.items():
        p, q = np.array(p), np.array(q); ax = (q - p) / np.linalg.norm(q - p); go = (s - p) @ ax; m = ss(.2, 3.2, go) * near(s, (p + q) / 2, (99, 99, 6), .5) * (y < 7.6) if k == "fin#0" else ss(-.1, 1.0, go) * (np.abs(z - p[2]) < 4) * (y < 5.7) * (x > .5); m = diffuse(m, a, 3); fin = np.maximum(fin, m); W *= (1 - m)[:, None]; W[:, ix[k + ".L"]] += m * (v[:, 0] >= 0); W[:, ix[k + ".R"]] += m * (v[:, 0] < 0)
    W /= W.sum(1, keepdims=True); dark = diffuse(ss(.42, .24, light), a, 1) * (1 - inside); ed = np.linalg.norm(s - eye, axis=1) / er; r, rest = {}, np.ones(n); head, tail = ss(5.5, 8.5, z), ss(-26, -29, z); up = ss(.2, .75, nrm[:, 1])
    def give(k, m): nonlocal rest; g = rest * m; r[k] = r.get(k, 0) + g; rest = rest - g
    give("lip", inside); give("lid", ss(1.7, 1.25, ed)); pale = 1 - dark; give("chin", head * pale * jaw); give("throat", pale * ss(-3, 1, z)); give("belly", pale); give("nose", ss(18.2, 19.0, z)); give("bridge", head * up * ss(13.5, 15, z)); give("muzzle", head * ss(13.5, 15, z)); give("forehead", head * up); give("cheek", head); give("tail_tip", ss(-34, -36, z)); give("tail", tail); give("saddle", up); give("flank", 1.); R = stack(r, n)
    way = np.tile([0, 0, -1.], (n, 1)); claw = np.where(bone, -1., -.3 * inside); ao = sheltered(v, nrm, 13.) * (1 - .4 * inside); jaw_w = jaw; A = dict(W=W, dir=way, claw=claw, ao=ao, R=R, uv=uv); w0 = v * K; hx = K * np.asarray(HOME)
    B = [{**b, "head": tuple(np.array(b["head"]) * K), "tail": tuple(np.array(b["tail"]) * K)} for b in B]; b = lambda k: B[ix[k]]; about = dict(donor="shark", height=.75, sheet="shark"); tails = sum(W[:, ix[f"tail{i}"]] for i in range(1, 5)); hd = W[:, ix["head"]]
    save("trunk_white", w0, t, A, (tails < .55) & (hd < .55), [b(k) for k in (*names[:-1], "scapula.L", "scapula.R", "fin#0.L", "fin#0.R", "fin#1.L", "fin#1.R")], dict(kind="trunk", sockets=dict(fore=tuple(np.array([4.6, 7.0, -1.]) * K), hind=tuple(np.array([2.6, 7.4, -17.]) * K), tail=(0, TAILS[0][0] * K, TAILS[0][1] * K), head=(0, *hx[1:])), **about))
    save("tail_white", w0, t, A, tails > .30, [b(f"tail{i}") for i in range(1, 5)], dict(kind="tail", **about))
    ears = [dict(name="ear" + g, parent=ix["head"], i=len(B) + i, head=(q * 2.6 * K, 11. * K, 11.5 * K), tail=(q * 3. * K, 11.6 * K, 11. * K)) for i, (g, q) in enumerate(((".L", 1), (".R", -1)))]; A["W"] = np.hstack([W, np.zeros((n, 2))]); f = ss(13, 16, z)[:, None]; o = 0 * x; hard = np.abs(claw) > .6
    moves = dict(muzzle_length=f * np.stack([o, o, (z - 13).clip(0)], 1), muzzle_width=f * np.stack([v[:, 0], o, o], 1), jaw=swing(v, jaw, HINGE, GAPE) - v, **mimic(v, np.maximum(jaw, hard), (3.0, 7.9, 10.2), (1.4, 7.6, 15.0), (0, 9.2, 17.5), 1.6)); moves = {k: d * K for k, d in moves.items()}
    save("head_white", w0, t, A, W[:, ix["head"]] + W[:, ix["neck2"]] * .9 > .30, [b("neck2"), b("head"), *ears], dict(kind="head", eye=tuple(eye * K), eyeRadius=er * K * 1.05, gaze=(.93, .10, .35), squint=0.0, horn=tuple(np.array([1.2, 12.3, 11.]) * K), **about), moves)
    if len(sys.argv) > 3: np.savez(sys.argv[3], v=v, tri=t, c=np.where((claw < -.6)[:, None], [1, 1, .2], np.where((claw < -.1)[:, None], [.9, .2, .3], np.stack([jaw, dark, fin], 1))), n=nrm)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
