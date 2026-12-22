"""Shared last step: axes + GLB for a family.  python export_family.py canine"""
import sys, os, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); WORK = ROOT + "/assets-src/work/"
sys.path[:0] = [HERE, HERE + "/families"]
from axes import AXES, all_deltas, joint_deltas
from glb import GLB


def export(name, landmarks, extras):
    z = np.load(WORK + name + "_family.npz"); v, tri, nrm = z["v"], z["tri"], z["n"]; bones = json.loads(str(z["bones"])); names = [b["name"] for b in bones]
    W = np.zeros((len(v), len(bones))); np.put_along_axis(W, z["j"], z["w"], 1)
    J, G = landmarks["J"], landmarks["G"]
    d, groups = all_deltas(v, W, names, J, G); heads = np.array([b["head"] for b in bones]); tails = np.array([b["tail"] for b in bones])
    jd = joint_deltas(heads, names, groups, J, G); td = joint_deltas(tails, names, groups, J, G)
    g = GLB(); f32 = np.float32
    s8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    w = np.round(z["w"] * 255); w[:, 0] += 255 - w.sum(1)
    att = {"POSITION": g.add(v.astype(f32), 34962, bounds=True), "NORMAL": g.add(s8(nrm), 34962, True), "JOINTS_0": g.add(z["j"].astype(np.uint8), 34962), "WEIGHTS_0": g.add(w.astype(np.uint8), 34962, True),
           "_DIR": g.add(np.hstack([s8(z["dir"]), z["claw"][:, None].astype(np.int8) * 127]), 34962, True),
           "_GEO": g.add(np.stack([z["geo"], z["around"], z["ao"]], 1).astype(f32), 34962)}
    R = z["regions"]; rn = [str(k) for k in z["region_names"]]; assert len(rn) <= 24, rn
    R = np.hstack([R, np.zeros((len(R), 24 - R.shape[1]))])
    for k in range(6): att[f"_R{k}"] = g.add(u8(R[:, k * 4:k * 4 + 4]), 34962, True)
    used = [a for a in AXES if np.abs(d[a]).max() > 1e-6]
    targets = [{"POSITION": g.add(d[a].astype(f32), 34962, bounds=True)} for a in used]
    ix = g.add(tri.astype(np.uint16 if len(v) < 65536 else np.uint32).ravel(), 34963)
    fl = lambda a: np.round(np.asarray(a), 5).tolist()
    meta = dict(family=name, regions=rn, axes=used, bones=[dict(name=b["name"], parent=names.index(b["parent"]) if b["parent"] else -1, head=fl(b["head"]), tail=fl(b["tail"])) for b in bones],
                jointDeltas={a: fl(jd[a]) for a in used}, tailDeltas={a: fl(td[a]) for a in used}, eyeRim=fl(z["rim"]), eye=fl(z["eye"]), **extras)
    os.makedirs(ROOT + "/assets-src/glb", exist_ok=True); path = f"{ROOT}/assets-src/glb/{name}.glb"
    g.write(path, dict(scene=0, scenes=[{"nodes": [0]}], nodes=[{"mesh": 0, "name": name}], meshes=[{"name": name, "primitives": [{"attributes": att, "indices": ix, "targets": targets}], "extras": meta}]))
    print(path, os.path.getsize(path) // 1024, "KB", "axes", used, {a: round(float(np.abs(d[a]).max()), 3) for a in used})


if __name__ == "__main__":
    fam = sys.argv[1]; mod = __import__(fam); export(fam, mod.landmarks(), mod.EXTRAS)
