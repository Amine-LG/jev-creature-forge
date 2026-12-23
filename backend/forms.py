"""Faces of their own (library/forms.json): a sculpted head pushed into another shape, for the animals that no kit head looks
like and for faces nobody has seen. The builder does the shaping (static/forge3d/assembly/forms.js); this says which one."""
from __future__ import annotations

from copy import deepcopy

from . import library


def forms() -> dict[str, dict]:
    return library.load()["forms"]


def of_animal(name: str | None) -> str | None:
    return next((k for k, e in forms().items() if name in e["animals"]), None)


def wear(plan: dict, key: str) -> None:
    """The head of this plan takes this face. Its owner and everything that is not the head itself stay."""
    row = deepcopy(forms()[key]); head = plan["heads"][0]
    head.update(part=row["head"], size=round(row["size"], 3), axes=row["axes"], ears=row["ears"], form={"name": key, "shape": row["shape"]})
    head.pop("beak", None)
    plan["eyes"] = {**(plan.get("eyes") or {}), "count": 2, **row["eyes"]}
    trunk = plan.get("rise") or plan["trunk"]
    if row.get("low") and not trunk["part"].endswith(("_human", "_woman")): trunk["neck"] = {**trunk.get("neck", {}), "lean": row["low"]}      # on a body on all fours
