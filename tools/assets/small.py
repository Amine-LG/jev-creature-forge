"""Small mammals that stand low: trunk, legs and tail cut from calm, straight sculptures. Each source faces its own way; the joints are read off by eye as (height, forward) in its own units.
python tools/assets/small.py NAME MODEL.glb OUT_DIR"""
from beast import *
from standing import cut, prepared, refined
KINDS = dict(
    # "House Mouse" by Jean-Christophe Sekinger, CC BY 4.0: a high round rump, thin legs almost hidden under it, long hind feet, a bare tail as long as the body.
    mouse=dict(skin="Object_4", way=lambda v: np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1), H=.62, tall=1.26, J=dict(pelvis=(.85, -.62), spine1=(.92, -.40), spine2=(.92, 0), spine3=(.88, .30), neck1=(.90, .55), neck2=(.97, .72), head=(1.02, .88), nose=(1.08, 1.5), scapula=(.95, .45), tail1=(.30, -1.05), tail2=(.23, -1.5), tail3=(.45, -2.05), tail4=(.63, -2.5), end=(.31, -3.14),
        hip=(.60, -.60), knee=(.36, -.36), hock=(.14, -.58), ball=(.06, -.30), toe=(.03, -.03), shoulder=(.62, .50), elbow=(.36, .36), wrist=(.16, .60), palm=(.06, .72), finger=(.03, .93)),
        thick=dict(femur=.135, tibia=.075, metatarsus=.045, hindpaw=.05, humerus=.105, radius=.06, metacarpus=.045, forepaw=.05, belly=.17)),
)


def body(kind, path):
    K = KINDS[kind]; P, _, _ = pieces(path); q = P[K["skin"]]; v, t, _ = welded(K["way"](q["v"]), q["tri"], 5); ids, t = islands(v, t)[0]; v = v[ids]; t = t[:, ::-1] if np.einsum("ij,ij->i", v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() < 0 else t; v[:, 0] -= (v[:, 0].max() + v[:, 0].min()) / 2
    low = np.quantile(v[:, 1], .0005); k = K["H"] / (K["tall"] - low); return (v - [0, low, 0]) * k, t, {n: ((y - low) * k, z * k) for n, (y, z) in K["J"].items()}, K


if __name__ == "__main__":
    name, path = sys.argv[1:3]; cut_parts.OUT = sys.argv[3].rstrip("/") + "/"; v, t, J, K = body(name, path); cut(name, prepared(v, t, J, K["thick"], K["H"]), K["H"], name, seam=.08)
