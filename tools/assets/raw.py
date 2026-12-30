"""Read any .glb as plain arrays: {name: dict(v, tri, uv, material)}, in the file's own axes (Y up), node transforms applied. Data only, nothing in the file is run.
python -I raw.py MODEL.glb      lists its pieces"""
import json, struct, sys
import numpy as np
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDTH = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)


def pieces(path):
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); raw = b[28 + n:]; out = {}
    def take(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; T = TYPES[a["componentType"]]; w = WIDTH[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); size = np.dtype(T).itemsize * w; step = v.get("byteStride") or size
        q = np.lib.stride_tricks.as_strided(np.frombuffer(raw, np.uint8, offset=o, count=step * (a["count"] - 1) + size), (a["count"], size), (step, 1)); return np.ascontiguousarray(q).view(T).reshape(a["count"], w)
    def local(o):
        if "matrix" in o: return np.array(o["matrix"], float).reshape(4, 4).T
        M = np.eye(4); x, y, z, w = o.get("rotation", (0, 0, 0, 1)); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(o.get("scale", (1, 1, 1))); M[:3, 3] = o.get("translation", (0, 0, 0)); return M
    def walk(i, M):
        o = j["nodes"][i]; M = M @ local(o)
        if "mesh" in o:
            for k, p in enumerate(j["meshes"][o["mesh"]]["primitives"]):
                if p.get("mode", 4) != 4: continue          # lines and points are no skin
                v = take(p["attributes"]["POSITION"]).astype(float); A = np.eye(4) if "skin" in o else M; v = v @ A[:3, :3].T + A[:3, 3]; t = take(p["indices"]).reshape(-1, 3).astype(int) if "indices" in p else np.arange(len(v)).reshape(-1, 3)
                name = o.get("name") or j["meshes"][o["mesh"]].get("name") or f"mesh{o['mesh']}"; key = name if name not in out else f"{name}+{k}+{len(out)}"; m = j["materials"][p["material"]] if "material" in p else {}
                out[key] = dict(v=v, tri=t, uv=take(p["attributes"]["TEXCOORD_0"]).astype(float) if "TEXCOORD_0" in p["attributes"] else None, material=m.get("name", ""), index=p.get("material"))
        for c in o.get("children", ()): walk(c, M)
    for r in j["scenes"][j.get("scene", 0)]["nodes"]: walk(r, np.eye(4))
    return out, j, raw


def picture(j, raw, material, kind):
    """The bytes of a texture: kind is baseColorTexture or normalTexture."""
    m = j["materials"][material]; t = m.get(kind) or m.get("pbrMetallicRoughness", {}).get(kind) or m.get("extensions", {}).get("KHR_materials_pbrSpecularGlossiness", {}).get("diffuseTexture" if kind == "baseColorTexture" else kind)
    if not t: return None
    v = j["bufferViews"][j["images"][j["textures"][t["index"]]["source"]]["bufferView"]]; return raw[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]


if __name__ == "__main__":
    P, j, raw = pieces(sys.argv[1])
    for k, p in P.items(): print(f"{k[:46]:46s} {len(p['v']):7d} {p['material'][:18]:18s} from {p['v'].min(0).round(2)} to {p['v'].max(0).round(2)}", "colour" if p["index"] is not None and picture(j, raw, p["index"], "baseColorTexture") else "", "relief" if p["index"] is not None and picture(j, raw, p["index"], "normalTexture") else "")
