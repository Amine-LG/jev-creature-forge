"""Owl body and octopus arm, from the closed scans made by prep_scans.py, written as parts with bones, groom and coat regions."""
import numpy as np
from cut_parts import *
N24 = ["ear_in", "ear_out", "nose", "lid", "lip", "bridge", "muzzle", "chin", "browspot", "cheek", "eyering", "forehead", "tail", "tail_tip", "pad", "paw", "leg_lower", "leg_upper", "throat", "ruff", "nape", "belly", "saddle", "flank"]


def pack(r, n): R = np.stack([r.get(k, np.zeros(n)) for k in N24], 1); return R / np.maximum(R.sum(1, keepdims=True), 1)


def owl():
    z_ = np.load(WORK + "owl_scan.npz"); v, tri = z_["v"].astype(float), z_["tri"]; v[:, 2] -= .30; n = len(v); a = adjacency(n, edges(tri)); nrm = normals(v, tri); x, y, z = v.T; ax = np.abs(x)
    names = ["pelvis", "spine1", "spine2", "chest", "neck1", "neck2", "scapula.L", "scapula.R", "head", "ear.L", "ear.R"]; line = np.array([[0, .115, .035], [0, .092, .056], [0, .066, .080], [0, .040, .104], [0, .020, .128], [0, .008, .146], [0, 0, .164]]); nose = np.array([0, -.088, .150]); W = np.zeros((n, 11))
    # Position along the spine decides the bone; neighbours hand over smoothly.
    seg = [segment_distance(v, line[i], line[i + 1])[0] for i in range(6)]; ax_ = np.array(line[6]) - line[0]; t = (v - line[0]) @ ax_ / (ax_ @ ax_); stops = (line - line[0]) @ ax_ / (ax_ @ ax_)
    for i in range(6): W[:, i] = step(t, stops[i], .16 if i else 9) * (1 - step(t, stops[i + 1], .16)) if i else 1 - step(t, stops[1], .16)
    W[:, 8] = step(t, stops[6] + .02, .16); face = step(-y, .045, .03) * step(z, .118, .02); W[:, :8] *= (1 - face)[:, None]; W[:, 8] = np.maximum(W[:, 8], face); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); W = diffuse(W, a, 6)
    eye = np.array([.0262, -.069, .189]); er = .0105; ed = np.linalg.norm(np.stack([ax, y, z], 1) - eye, axis=1); head = W[:, 8]; r = {}
    disc = head * step(-y, .043, .02) * (1 - step(np.hypot(ax / 1.05, z - .178), .050, .012)); r["lid"] = head * (1 - step(ed, er * 1.25, er * .5)); r["nose"] = head * ball(v, [0, -.084, .150], [.0085, .02, .015], .5, False); r["bridge"] = disc * (1 - step(ax, .010, .010)) * (1 - r["nose"]); r["eyering"] = np.clip(disc - r["lid"] - r["bridge"] - r["nose"], 0, 1); r["ruff"] = head * np.clip(step(-y, .030, .03) - disc, 0, 1); r["forehead"] = head * step(z, .215, .03); r["nape"] = head * step(y, -.02, .04) * (1 - r["forehead"]); body = 1 - head; back = step(y - (.05 - (z - .10) * .9), -.004, .05); r["belly"] = body * (1 - back); wing = body * back; r["saddle"] = wing * step(z, .075, .05); r["flank"] = wing * (1 - step(z, .075, .05))
    d = tangent(np.array([0, .75, -1.]) * np.ones((n, 1)) * body[:, None] + head[:, None] * (np.array([0, .8, -.35]) + disc[:, None] * 2.2 * unit_(np.stack([x - np.sign(x) * eye[0], 0 * y, z - eye[2]], 1))), nrm); A = dict(W=W, dir=d, claw=np.zeros(n), ao=np.ones(n), R=pack(r, n)); B = [dict(i=i, name=k, parent=i - 1, head=list(line[i]), tail=list(line[i + 1])) for i, k in enumerate(names[:6])]
    for i, s in ((6, 1), (7, -1)): B.append(dict(i=i, name=names[i], parent=3, head=[.020 * s, .03, .115], tail=[.062 * s, .035, .105]))
    B.append(dict(i=8, name="head", parent=5, head=list(line[6]), tail=nose.tolist()))
    for i, s in ((9, 1), (10, -1)): B.append(dict(i=i, name=names[i], parent=8, head=[.05 * s, -.01, .215], tail=[.055 * s, -.005, .245]))
    def make(name, mask, use, extra):
        ids, t = piece(v, tri, mask, A); q = {k: s_[ids] for k, s_ in A.items()}; q["cap"] = np.zeros(len(ids)); vv, ff, aa, n0 = closed(v[ids], t, q); aa["cap"][n0:] = 1; write(name, vv, ff, aa, [B[k] for k in use], dict(donor="owl", height=.34, **extra))
    make("trunk_owl", head < .6, range(8), dict(kind="trunk", upright=True, sockets=dict(fore=[.062, .035, .105], hind=[.045, .05, .025], tail=[0, .13, .03], head=line[6].tolist()))); make("head_owl", W[:, [5, 8]].sum(1) > .35, [5, 8, 9, 10], dict(kind="head", beaked=True, sealed=True, eye=eye.tolist(), eyeRadius=er, gaze=[.30, -.95, .02], horn=[.030, -.01, .255]))


def unit_(q): return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)


def arm():
    z_ = np.load(WORK + "arm_scan.npz"); v, tri, c = z_["v"].astype(float), z_["tri"], z_["colour"]; v = v / 2; v[:, 2] += .5; ids, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3); v, c = v[ids], c[ids]; n = len(v); a = adjacency(n, edges(tri)); lum = c @ [.3, .59, .11]; lum = (lum - np.percentile(lum, 4)) / np.ptp(np.percentile(lum, [4, 96])); under = np.clip(step(-v[:, 1], .012, .03), 0, 1); pale = np.clip(diffuse(lum, a, 1), 0, 1) * under
    nrm = normals(v, tri); s = np.clip(v[:, 2], 0, 1); r = dict(belly=pale, pad=under * (1 - pale), leg_upper=(1 - under) * (1 - step(s, .35, .4)), leg_lower=(1 - under) * step(s, .35, .4) * (1 - step(s, .8, .3)), tail_tip=(1 - under) * step(s, .8, .3))
    A = dict(W=np.ones((n, 1)), dir=np.tile([0, 0, 1.], (n, 1)), claw=np.zeros(n), ao=np.clip(1 - .75 * under * (1 - pale), .25, 1), R=pack(r, n), cap=np.zeros(n))
    # The arm may be sewn on only where its cross-section is one clean ring, between two rows of suckers.
    def rings(q): side = v[tri][:, :, 2] > q; t = side.sum(1); e = np.array([[f[k], f[(k + 1) % 3]] for f in tri[(t > 0) & (t < 3)] for k in range(3) if (v[f[k], 2] > q) != (v[f[(k + 1) % 3], 2] > q)]); u, i = np.unique(np.sort(e, 1), axis=0, return_inverse=True); i = i.reshape(-1, 2); return connected_components(sp.csr_matrix((np.ones(len(i)), (i[:, 0], i[:, 1])), (len(u), len(u))))[0], len(u)
    ok = [(rings(q), q) for q in np.arange(.10, .70, .005)]; good = [(r[1], q) for r, q in ok if r[0] == 1]; print("one ring at", [round(float(q), 3) for _, q in good]); cut = min((abs(q - .46), q) for _, q in good)[1]; base = v[np.abs(v[:, 2] - .16) < .03]; wide = float(np.ptp(base[base[:, 1] > 0][:, 0]) / 2)
    write("arm_octopus", v, tri, A, [dict(i=0, name="arm", parent=-1, head=[0, 0, 0], tail=[0, 0, 1])], dict(kind="arm", donor="octopus", height=1.0, cut=float(cut), cuts=[round(float(q), 3) for _, q in good], wide=wide))


if __name__ == "__main__":
    for q in sys.argv[1:] or ["owl", "arm"]: dict(owl=owl, arm=arm)[q]()
