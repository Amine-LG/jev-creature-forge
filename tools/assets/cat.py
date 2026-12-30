"""The house cat: body, legs, paws and tail from "Cat named Maggie" by ChamberSu; the head has the bones, lids, lips and teeth of the great cats (cats.py, from "Free strong lioness - 4k" by Pedro B. Goulart) in the shape of a house cat. Both CC BY 4.0.
python tools/assets/cat.py LIONESS.glb MAGGIE.glb OUT_DIR [--head | --body]"""
from beast import *
from standing import cut, prepared, refined
H = .95          # height at the shoulders; the face is brought to the same scale
JOINTS = dict(pelvis=(23.2, -13.5), spine1=(23.3, -8), spine2=(23, -1), spine3=(22.8, 6), neck1=(22.5, 13), neck2=(23, 17.5), head=(24, 21.5), nose=(24, 28.5), scapula=(24, 10.5), tail1=(22.4, -19.5), tail2=(22.6, -28.5), tail3=(23.1, -38), tail4=(23.5, -47), end=(23.6, -56),
              hip=(20.5, -12.5), knee=(12.6, -11.6), hock=(6.8, -17.2), ball=(1.2, -16), toe=(.2, -13), shoulder=(17.8, 12.6), elbow=(13.2, 9.9), wrist=(4.2, 11.9), palm=(1.0, 13.3), finger=(.2, 16.7))
THICK = dict(femur=.19, tibia=.12, metatarsus=.085, hindpaw=.10, humerus=.135, radius=.095, metacarpus=.08, forepaw=.10, belly=.52)


def body(path):
    """She stands straight and calm, both sides alike, in centimetres. All that is needed is a finer skin."""
    P, _, _ = pieces(path); q = P["Object_825"]; v, t, _ = welded(q["v"], q["tri"], 4); ids, t = islands(v, t)[0]; v = v[ids]; t = t[:, ::-1] if np.einsum("ij,ij->i", v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() < 0 else t; v, t = refined(v, t); low = np.quantile(v[:, 1], .0005); k = H / (26.0 - low)
    # Her tail is stretched straight out for the sculptor. A calm cat lets it hang, and its tip turns up.
    line = np.array([JOINTS[q] for q in ("tail1", "tail2", "tail3", "tail4", "end")], float); s = np.linspace(0, 1.12, 90); turn_ = np.interp(s, [0, .10, .35, .62, .85, 1.0, 1.12], [0, -38, -62, -40, 10, 48, 60]); step = 36.5 * (s[1] - s[0]); way = np.radians(turn_); y = line[0, 0] + np.r_[0, np.cumsum(np.sin(way[:-1]) * step)]; z = line[0, 1] - np.r_[0, np.cumsum(np.cos(way[:-1]) * step)]
    def hang(yz): u = ((line[0, 1] - yz[:, 1]) / 36.5).clip(0); off = yz[:, 0] - np.interp(u, np.linspace(0, 1, 5), line[:, 0]); w = np.radians(np.interp(u, s, turn_)); new = np.stack([np.interp(u, s, y) + off * np.cos(w), np.interp(u, s, z) + off * np.sin(w)], 1); m = ss(0, .10, u)[:, None]; return yz * (1 - m) + new * m
    v = np.c_[v[:, 0], hang(v[:, 1:])]; J = {n: tuple(hang(np.array([p], float))[0]) if n in ("tail2", "tail3", "tail4", "end") else p for n, p in JOINTS.items()}
    return (v - [0, low, 0]) * k, t, {n: ((y_ - low) * k, z_ * k) for n, (y_, z_) in J.items()}


if __name__ == "__main__":
    cut_parts.OUT = sys.argv[3].rstrip("/") + "/"; v, t, J = body(sys.argv[2])
    if "--head" not in sys.argv: cut("cat", prepared(v, t, J, THICK, H), H, "cat", seam=.08)
    if "--body" not in sys.argv:
        import cats
        for name in ("cat", "persian"): cats.write_head(name, sys.argv[1], (np.array([0, *J["head"]]), .72, H))
