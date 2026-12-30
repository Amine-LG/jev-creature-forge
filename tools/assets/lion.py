"""The head of a lion and of every great cat, from "Free strong lioness - 4k" by Pedro B. Goulart (CC BY 4.0): her skull, teeth and tongue, the mouth closed, a male's face longer and broader. The mane is hair and grows in the app. The shape of each cat is in cats.py, which calls this.
python tools/assets/cats.py MODEL.glb OUT_DIR lion --heads"""
from beast import *
HINGE = (97., 86.); SHUT = .235; NECK, SKULL, NOSE = np.array([0, 96.4, 69.6]), np.array([0, 102.7, 84.3]), np.array([0, 95.5, 115.0]); ROAR = .66; EAR0, EAR1 = np.array([9.2, 107.0, 86.5]), np.array([12.8, 116.8, 90.0])


def shut(v, w): y, z = v[:, 1] - HINGE[0], v[:, 2] - HINGE[1]; a = SHUT * w; return np.stack([v[:, 0], HINGE[0] + y * np.cos(a) + z * np.sin(a), HINGE[1] + z * np.cos(a) - y * np.sin(a)], 1)


def settle(a, fixed, value, n=900):
    """A value held at some corners spreads evenly over the skin between them."""
    w = np.where(fixed, value, .5); d = np.maximum(np.asarray(a.sum(1)).ravel(), 1)
    for _ in range(n): w = np.where(fixed, value, (a @ w) / d)
    return w


def load(path, hang=1.5):
    P, _, _ = pieces(path); p = P["Object_7"]; v, t, first = welded(p["v"], p["tri"], 3); uv = p["uv"][first]; ids, t = islands(v, t)[0]; v, uv = v[ids], uv[ids]; near_ = v[:, 2] > 60; keep = near_[t].all(1) & (v[t][:, :, 1].min(1) > 60); t = t[keep]; ids = np.unique(t); new = np.full(len(v), -1); new[ids] = np.arange(len(ids)); v, uv, t = v[ids], uv[ids], new[t]
    a = adjacency(len(v), edges(t)); y, z = v[:, 1], v[:, 2]; low = (y < 84.5) & (z > 97) | (z > 100) & (y < 87) & (np.abs(v[:, 0]) < 3); high = (y > 93.2) & (z > 95) | (z < 85) | (y > 97); w = ss(.12, .88, settle(a, low | high, np.where(low, 1., 0.))); bits = []; T = cKDTree(v)
    q = P["Object_12"]; c, tc, _ = welded(q["v"], q["tri"], 3)
    for ids, tt in islands(c, tc):
        b = c[ids]
        if b[:, 2].max() < 86 or len(ids) < 100: continue
        tongue = len(ids) > 1500; b, tt, _ = thin(b, tt, 700 if tongue else 150 if len(ids) > 500 else 70); down = tongue or b[:, 1].mean() < 89.0; bits.append((shut(b, np.full(len(b), float(down))), tt, tongue))
    v = shut(v, w); y, z = v[:, 1], v[:, 2]; x = np.abs(v[:, 0]); lips = diffuse(ss(95.0, 90.8, y) * ss(98, 102, z) * (1 - w) * ss(.2, .02, w), a, 3); v = v + lips[:, None] * np.stack([.55 * np.sign(v[:, 0]) * ss(1, 4, x), -1.3 - hang * ss(1., 4.5, x), .35 * ss(108, 110, z)], 1)          # calm: the upper lip hangs over the teeth, more at the sides of a lion's
    import io; from PIL import Image; from raw import picture; P2, j, raw = pieces(path); m = next(i for i, q in enumerate(j["materials"]) if q.get("name") == "Leao"); im = np.asarray(Image.open(io.BytesIO(picture(j, raw, m, "baseColorTexture"))).convert("RGB"), float) / 255; H, W = im.shape[:2]; dye = im[(uv[:, 1] * H).astype(int).clip(0, H - 1), (uv[:, 0] * W).astype(int).clip(0, W - 1)]
    return v, t, uv, w, bits, P["Object_9"]["v"], dye


def build(path, hang=1.5):
    v, t, uv, jaw, bits, eyes, dye = load(path, hang); a = adjacency(len(v), edges(t)); d = np.maximum(np.asarray(a.sum(1)).ravel(), 1)[:, None]; brow = (ss(4.2, 1.5, np.abs(v[:, 0])) * ss(101, 104, v[:, 1]) * ss(90, 94, v[:, 2]) * ss(108, 105, v[:, 2]))[:, None]
    for _ in range(60): v = v + .7 * brow * ((a @ v) / d - v)          # fur fills the furrow between her brows
    if hang < 1: bits = [(b if tongue else b - np.array([0, 1.9, 0]) * ss(87.6, 91.0, b[:, 1])[:, None] if b[:, 1].mean() < 89.8 else b + np.array([0, 1.7, 0]) * ss(94., 90.0, b[:, 1])[:, None], f, tongue) for b, f, tongue in bits]          # behind shorter lips the fangs are shorter too
    e = eyes[eyes[:, 0] > 0]; eye = (e.min(0) + e.max(0)) / 2; eye[2] = e[:, 2].min();          # her eye is half a ball: its middle lies at the back
    return v, t, uv, jaw, bits, eye, np.ptp(e, 0), dye


def male(p):
    """A male's face is longer and broader in front of the eyes, with a deep chin."""
    q = p.copy(); x, y, z = p.T; f, c = ss(101, 110, z), ss(90.5, 86, y) * ss(99, 104, z); q[:, 0] = x * (1 + .13 * f + .06 * ss(92, 100, z)); q[:, 2] = z + .085 * (z - 101).clip(0); q[:, 1] = y - .9 * c + .25 * f; return q


def write(name, built, place, k, tufted=False, height=1.1):
    """place: from her head to the head of this cat, on its own neck; k: its size in metres per centimetre."""
    v, t, uv, jaw, bits, eye, size, dye = built; mane = name == "lion"; n = len(v); a = adjacency(n, edges(t)); r_, g_, b_ = dye.T; red = diffuse(ss(.10, .24, r_ - (g_ + b_) / 2 - .25 * (g_ - b_).clip(0)) * ss(.55, .42, g_), a, 1); dark = ss(.30, .16, dye.mean(1)); s = np.abs(v) * [1, 0, 0] + v * [0, 1, 1]; x, y, z = s.T; nrm = normals(v, t); R_EYE = size[0] / 2
    e = np.linalg.norm(s - eye, axis=1) / R_EYE; ear = diffuse(ss(9.4, 11.2, x + (y - 108) * .9) * ss(76, 79, z) * ss(97, 94.5, z), a, 3); r, left = {}, 1 - ear; wet = red * ss(92, 95, z) * ss(97.5, 96, y) * (1 - (z > 111.2) * (y > 92.6) * 1.)

    def give(k, m): nonlocal left; g = left * m; r[k] = r.get(k, 0) + g; left = left - g
    front = ss(-.1, .35, nrm @ np.array([0, .1, 1.])); top = ss(.78, .90, ((s - EAR0) @ (EAR1 - EAR0)) / ((EAR1 - EAR0) ** 2).sum()) * tufted; front = front * (1 - top); r["ear_in"], r["ear_out"] = ear * front, ear * (1 - front)
    give("nose", red * ss(110.6, 111.4, z) * ss(99, 97.5, y) * ss(92.4, 93.0, y)); near_lip = diffuse(wet, a, 3); give("lip", np.maximum(wet, ss(.05, .30, near_lip) * dark)); give("lid", ss(1.25, 1.12, e)); give("eyering", ss(2.1, 1.45, e)); mane and (give("nape", ss(98.5, 94.5, z + .25 * (112 - y).clip(0)) * ss(105, 109, y)), give("ruff", ss(97.0, 92.5, z) * ss(106, 101, y)), give("throat", ss(103, 98.5, z) * ss(90.5, 88.5, y))); give("browspot", near(s, (5.2, 106.0, 101.5), (2.6, 1.3, 3.), .8)); give("chin", ss(89.2, 88.0, y) * ss(99, 102, z)); give("bridge", ss(3.6, 2.4, x) * ss(102.5, 105, z) * ss(95.4, 96.6, y)); give("muzzle", ss(103, 107, z) * ss(98.6, 96.4, y)); give("forehead", ss(103, 106, y) * ss(82, 86, z)); give("throat", ss(90, 87, y) * ss(101, 97, z) * ss(-.1, -.5, nrm[:, 1])); give("nape", ss(88, 83, z) * ss(.2, .6, nrm[:, 1])); give("ruff", ss(92, 85, z)); give("cheek", 1.)
    R = stack(r, n); R = diffuse(R, a, 1); R /= R.sum(1, keepdims=True)
    base, tip = EAR0, EAR1; way = v - np.array([0, 97.0, 108.0]); way /= np.linalg.norm(way, axis=1, keepdims=True); way[:, 1] -= .30 * ss(100, 90, z) + .8 * wet; back = (ss(101, 94, z) * mane)[:, None]; way = way * (1 - back) + np.stack([.30 * np.sign(v[:, 0]) * ss(0, 6, x), -.25 - .55 * ss(108, 98, y), -.95 + 0 * x], 1) * back; up = tip - base; ups = np.stack([up[0] * np.sign(v[:, 0]), np.full(n, up[1]), np.full(n, up[2])], 1) / np.linalg.norm(up); way = way * (1 - ear)[:, None] + ups * ear[:, None]
    B = [dict(name="neck2", parent=-1, head=NECK, tail=SKULL), dict(name="head", parent=0, head=SKULL, tail=NOSE), dict(name="ear.L", parent=1, head=base, tail=tip), dict(name="ear.R", parent=1, head=base * [-1, 1, 1], tail=tip * [-1, 1, 1])]; axis = (SKULL - NECK) / np.linalg.norm(SKULL - NECK); nk = ss(1.5, -5, (v - SKULL) @ axis); W = np.stack([nk, (1 - nk) * (1 - ear), (1 - nk) * ear * (v[:, 0] >= 0), (1 - nk) * ear * (v[:, 0] < 0)], 1)
    claw = np.where(wet > .45, -.3, 0.); ao = sheltered(v, nrm, 42.) * (1 - .45 * wet); V, T, A, k = [v], [t], [dict(W=W, dir=way, claw=claw, ao=ao, R=R, uv=uv, jaw=jaw)], n
    for p, f, tongue in bits:
        m = len(p); w = np.zeros((m, 4)); w[:, 1] = 1; g = np.zeros((m, 24)); g[:, N24.index("lip" if tongue else "chin")] = 1; h = np.abs(p[:, 1] - 89.8); V.append(p); T.append(f + k); k += m; A.append(dict(W=w, dir=np.tile([0, 0, 1.], (m, 1)), claw=np.full(m, -.3 if tongue else -1.), jaw=np.full(m, float(tongue or p[:, 1].mean() < 89.8)), ao=np.full(m, .62) if tongue else .45 + .5 * ss(3.5, .5, h), R=g, uv=np.tile([-1., -1.], (m, 1))))
    v, t = np.vstack(V), np.vstack(T); at = {q: np.concatenate([d[q] for d in A]) for q in A[0]}
    one = lambda p: tuple(place(p)[0]); w0 = place(v); B = [{**b, "i": i, "head": one(b["head"]), "tail": one(b["tail"])} for i, b in enumerate(B)]; x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; ear = at["W"][:, 2] + at["W"][:, 3]; side = np.sign(v[:, 0]); o = 0 * x; ups = np.stack([up[0] * side, o + up[1], o + up[2]], 1) / np.linalg.norm(up); b0 = np.stack([base[0] * side, o + base[1], o + base[2]], 1); f = ss(101, 109, z)[:, None]
    deltas = dict(muzzle_length=f * np.stack([o, o, (z - 101).clip(0)], 1), muzzle_width=f * np.stack([v[:, 0], o, o], 1), cheek_width=(ss(5, 9, x) * ss(104, 99, y) * ss(84, 90, z) * (1 - ear))[:, None] * np.stack([v[:, 0] * .5, o, o], 1), ear_length=((v - b0) * ups).sum(1).clip(0)[:, None] * ups * ear[:, None], ear_width=np.stack([(x - base[0]) * side, o, o], 1) * ear[:, None])
    moved = lambda d: place(v + d) - w0; deltas = {q: moved(d) for q, d in deltas.items()}; w = at.pop("jaw"); deltas["jaw"] = place(swing(v, w, HINGE, ROAR)) - w0; deltas |= {q: moved(d) for q, d in mimic(v, np.maximum(w, np.arange(len(v)) >= n), (7.0, 91.0, 99.), (3.2, 91.0, 108.), (0, 96.5, 113.), 8.).items()}
    save("head_" + name, w0, t, at, np.ones(len(v), bool), B, dict(kind="head", donor="feline" if height > 1 else "cat", height=height, **({"sheet": "lion"} if height > 1 else {"seam": .08}), eye=one(eye), eyeRadius=float(np.linalg.norm(place(eye + [0, R_EYE, 0]) - place(eye))), gaze=(.36, .10, .93), squint=.1, horn=one((4.6, 111.5, 92.))), deltas)


if __name__ == "__main__" and sys.argv[2] == "look":
    v, t, uv, jaw, bits, eye, size, dye = build(sys.argv[1]); print("eye", eye, size); V, T, C, n = [v], [t], [dye], len(v)
    for b, f, g in bits: V.append(b); T.append(f + n); C.append(np.tile([.8, .3, .3] if g else [.9, .87, .75], (len(b), 1))); n += len(b)
    c = np.vstack(C); v, t = np.vstack(V), np.vstack(T); keep = (v[:, 2] > 88)[t].all(1); ids = np.unique(t[keep]); np.savez(sys.argv[3], v=v[ids], tri=np.searchsorted(ids, t[keep]), c=c[ids])
