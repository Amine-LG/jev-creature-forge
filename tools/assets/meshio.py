"""Small shared helpers: read a mesh as numpy arrays in one convention, write it back."""
import bpy, json, os
import numpy as np


def load_any(path):
    if path.endswith(".npz"):
        z = np.load(path, allow_pickle=True)
        return z["v"].astype(float), [tuple(int(i) for i in q if i >= 0) for q in z["f"]]
    raise ValueError("convert to .npz first: " + path)


def save_npz(path, v, f, **extra):
    width = max(len(q) for q in f)
    arr = np.full((len(f), width), -1, np.int32)
    for i, q in enumerate(f):
        arr[i, :len(q)] = q
    np.savez_compressed(path, v=np.asarray(v, np.float64), f=arr, **extra)


def to_object(name, v, f, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in np.asarray(v)], [], f)
    me.update()
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o
