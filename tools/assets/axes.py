"""Proportion axes: how a quadruped's surface and joints move when one measurement changes.

Each axis is evaluated at +25 % and stored as a delta per +100 %, so the runtime can
add any mix linearly. Joints move with the skin, which keeps bending correct.
"""
import numpy as np
from surface import step

AXES = ["leg_length", "leg_thickness", "torso_length", "chest_depth", "bulk", "neck_length", "neck_thickness", "head_size",
        "muzzle_length", "muzzle_width", "cheek_width", "ear_length", "ear_width", "tail_length", "tail_thickness", "paw_size"]


def stretch(x, lo, hi, s, soft):
    """Monotone map with slope s between lo and hi and slope 1 outside."""
    g = np.linspace(min(x.min(), lo) - soft, max(x.max(), hi) + soft, 2000)
    k = 1 + (s - 1) * step(g, lo, soft) * (1 - step(g, hi, soft))
    y = np.r_[0, np.cumsum((k[1:] + k[:-1]) / 2 * np.diff(g))]; y += g[0]
    return np.interp(x, g, y)


def deform(axis, s, p, w, J, G):
    """p points, w[name] summed weights per point, J joints, G family landmarks. s = scale factor."""
    q = p.copy(); grow = s - 1
    legs = np.clip(w["leg"], 0, 1)
    if axis == "leg_length":
        q[:, 2] = stretch(p[:, 2], G["paw_top"], G["elbow_z"], s, G["elbow_z"] * .22)
    elif axis == "torso_length":
        q[:, 1] = stretch(p[:, 1], J["scapula"][1] + .02, J["hip"][1] - .02, s, .12 * G["h"])
    elif axis in ("chest_depth", "bulk", "neck_thickness", "leg_thickness", "tail_thickness"):
        names = {"chest_depth": "torso", "bulk": "torso", "neck_thickness": "neck", "leg_thickness": "leg", "tail_thickness": "tail"}
        m = w[names[axis]]
        if axis == "bulk": m = np.clip(w["torso"] + w["neck"] * .5 + w["upper"] * .8, 0, 1)
        c = G["centre"](p, names[axis])
        o = p - c
        if axis == "chest_depth": o = o * [0, 0, 1] * (o[:, 2:] < 0)
        elif axis == "bulk": o = o * [1, 0, .75]
        q = p + o * grow * m[:, None]
        if axis == "leg_thickness": q[:, 2] = p[:, 2]
    elif axis == "neck_length":
        a, b = J["neck1"], J["head"]; d = b - a; L = np.linalg.norm(d); t = ((p - a) @ d) / L ** 2
        t = np.where(w["head"] > .5, np.maximum(t, 1), t)
        q = p + d * grow * (step(t, .5, 1.0) * np.clip(w["neck"] + w["head"], 0, 1))[:, None]
    elif axis == "head_size":
        q = p + (p - J["head"]) * grow * w["head"][:, None]
    elif axis == "muzzle_length":
        a, b = G["stop"], J["nose"]; d = b - a; d = d * [0, 1, 1]; L = np.linalg.norm(d); t = ((p - a) @ d) / L ** 2
        q = p + d * grow * (np.clip(t, 0, 1.15) * w["head"] * (1 - w["ear"]))[:, None]
    elif axis in ("muzzle_width", "cheek_width"):
        a, b = G["stop"], J["nose"]; d = (b - a) * [0, 1, 1]; t = ((p - a) @ d) / (d @ d)
        m = step(t, .1, .5) if axis == "muzzle_width" else (1 - step(t, .0, .7))
        q[:, 0] = p[:, 0] * (1 + grow * m * w["head"] * (1 - w["ear"]))
    elif axis in ("ear_length", "ear_width"):
        for side in (1, -1):
            a = J["ear"] * [side, 1, 1]; d = (J["ear_tip"] - J["ear"]) * [side, 1, 1]; d = d / np.linalg.norm(d)
            m = (w["ear"] * (p[:, 0] * side > 0))[:, None]; o = p - a; along = np.maximum((o @ d), -.01)[:, None] * d
            q += (along if axis == "ear_length" else (o - along)) * grow * m
    elif axis == "tail_length":
        ch = G["tail"]; seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ch, axis=0), axis=1))]
        dist = np.stack([np.linalg.norm(p - (ch[i] + ch[i + 1]) / 2, axis=1) for i in range(len(ch) - 1)], 1); i = dist.argmin(1)
        d = ch[i + 1] - ch[i]; t = np.clip(((p - ch[i]) * d).sum(1) / (d * d).sum(1), 0, 1.1)
        run = np.stack([np.interp(seg[i] + t * (seg[i + 1] - seg[i]), seg, ch[:, k]) for k in range(3)], 1)
        q = p + (run - ch[0]) * grow * w["tail"][:, None]
    elif axis == "paw_size":
        for a in (J["fetlock"], J["metatarsus"]):
            for side in (1, -1):
                c = a * [side, 1, 0]; m = np.exp(-((p[:, 1] - c[1] + .05) / .14) ** 2) * (p[:, 0] * side > 0) * (1 - step(p[:, 2], G["paw_top"] * 1.6, G["paw_top"]))
                q += (p - c) * grow * m[:, None] * w["leg"][:, None]
    return q


def all_deltas(v, W, names, J, G, s=1.25):
    """Per-vertex and per-joint deltas for each axis. Joints use the weights of their own bone."""
    idx = {k: i for i, k in enumerate(names)}
    groups = {
        "torso": ("pelvis", "spine1", "spine2", "chest", "scapula.L", "scapula.R"), "neck": ("neck1", "neck2"), "head": ("head", "ear.L", "ear.R"), "ear": ("ear.L", "ear.R"),
        "tail": tuple(k for k in names if k.startswith("tail")), "upper": tuple(k for k in names if k.split(".")[0] in ("humerus", "femur")),
        "leg": tuple(k for k in names if k.split(".")[0] in ("humerus", "radius", "metacarpus", "forepaw", "femur", "tibia", "metatarsus", "hindpaw"))}
    vw = {g: W[:, [idx[k] for k in ks if k in idx]].sum(1) for g, ks in groups.items()}
    return {a: (deform(a, s, v, vw, J, G) - v) / (s - 1) for a in AXES}, groups


def joint_deltas(heads, names, groups, J, G, s=1.25):
    jw = {g: np.array([1.0 if k in ks else 0.0 for k in names]) for g, ks in groups.items()}
    return {a: (deform(a, s, heads, jw, J, G) - heads) / (s - 1) for a in AXES}
