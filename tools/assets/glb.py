"""Minimal GLB writer for family meshes with custom per-vertex channels."""
import json, struct
import numpy as np
T = {np.dtype("float32"): 5126, np.dtype("uint16"): 5123, np.dtype("uint32"): 5125, np.dtype("uint8"): 5121, np.dtype("int8"): 5120, np.dtype("int16"): 5122}
K = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4"}


class GLB:
    def __init__(self): self.bin = b""; self.views = []; self.acc = []

    def add(self, a, target=None, normalized=False, bounds=False):
        a = np.ascontiguousarray(a); width = a.shape[1] if a.ndim > 1 else 1; stride = a.itemsize * (a.shape[1] if a.ndim > 1 else 1)
        if target == 34962 and stride % 4:       # vertex data must be 4-byte aligned
            pad = 4 - stride % 4; a = np.hstack([a.reshape(len(a), -1), np.zeros((len(a), pad // a.itemsize), a.dtype)])
        self.bin += b"\0" * (-len(self.bin) % 4); off = len(self.bin); self.bin += a.tobytes()
        self.views.append({"buffer": 0, "byteOffset": off, "byteLength": a.nbytes, **({"target": target} if target else {}), **({"byteStride": a.nbytes // len(a)} if a.nbytes // len(a) != stride else {})})
        x = {"bufferView": len(self.views) - 1, "componentType": T[a.dtype], "count": len(a), "type": K[width]}
        if normalized: x["normalized"] = True
        if bounds: x["min"] = a.min(0).tolist(); x["max"] = a.max(0).tolist()
        self.acc.append(x); return len(self.acc) - 1

    def write(self, path, doc):
        self.bin += b"\0" * (-len(self.bin) % 4)
        doc = {"asset": {"version": "2.0", "generator": "creature-forge tools/assets"}, **doc, "buffers": [{"byteLength": len(self.bin)}], "bufferViews": self.views, "accessors": self.acc}
        j = json.dumps(doc, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
        open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(self.bin)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(self.bin), 0x004E4942) + self.bin)
