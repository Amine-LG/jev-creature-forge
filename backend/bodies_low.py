"""Snakes that differ: a cobra stands up and spreads its hood, a python lies along the ground, a rattlesnake holds back over its coil. Read by bodyplan.py after the other books.

Each row of library/measures/snakes.json is one snake. head, body: the sculpted parts (static/forge3d/assembly/serpent.js); pitch, arch, neck: how it rises from its coil; long, wide: the part before the coil; skin: colours region by region; rattle: how many rings of horn at the end of the tail."""
from __future__ import annotations

from .bodies_land import owners
from .species import measures

SNAKES = measures("snakes"); FEATURES, NEAR = {}, {}
HEAD_SIZE = {f"head_{row['head']}": row["lent_head"] for row in SNAKES.values()}


def head(a, animal: str | None, natural: bool) -> str | None:
    return None          # put on in shape(), where it is known whether the creature is old enough to keep its former one


def shape(plan: dict, a, state: dict) -> None:
    if not a["sculpted"] or plan.get("ring") or plan.get("rise") or not plan["heads"]: return
    who = owners(a); body, face = SNAKES.get(who["torso"]), SNAKES.get(who["head"]); up = lambda t: t[0].upper() + t[1:]; h, T = plan["heads"][0], plan["trunk"]
    if face and h["part"] == "head_serpent":
        h.update(part=f"head_{face['head']}", axes={}); state["skin"] = face["skin"]; a.why["head"] = []; a.because("head", up(face["words"][0]), "species_like" if who["head"] == a["species_like"] else "owner_head")
    if body and T["part"] == "trunk_serpent":
        T.update(part=body["body"], pitch=body["pitch"], arch=body["arch"], length=round(T["length"] * body["long"], 3)); T["neck"]["pitch"] = body["neck"]
        for k in ("width", "depth"): T[k] = round(T[k] * body.get("wide", 1.0), 3)
        state["worn"] = body.get("marks")
        if body.get("rattle") and (a["owner_tail"] or who["torso"]) == who["torso"] and (plan.get("tail") or {}).get("coil"): plan["tail"]["rattle"] = body["rattle"]
        plan["stand"] = round(plan["stand"] * body.get("wide", 1.0), 3); a.why["body"] = []; a.because("body", up(body["words"][1]), "species_like" if who["torso"] == a["species_like"] else "owner_torso")
