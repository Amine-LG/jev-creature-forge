"""The species library: what real animals look like, and blending between them.

Jev decides which animals a creature resembles; this module only looks facts up
and turns stored probabilities into weights. No call is ever made here.
"""
from __future__ import annotations

from functools import lru_cache
import json

from .config import ROOT

# Library families that share one construction plan in the genome's vocabulary.
PLAN = {"equine": "ungulate", "bovine": "ungulate", "ratite": "avian", "penguin": "avian", "proboscidean": "ungulate",
        "hyena": "canine", "small_mammal": "generalized", "marsupial": "generalized", "amphibian": "generalized"}
NONE = "none_of_these"


@lru_cache(maxsize=1)
def library() -> dict[str, dict]:
    return json.loads((ROOT / "backend" / "species.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=64)
def having(field: str) -> dict[str, str]:
    """The animals whose row names this feature, and its kind: having("nose") -> {animal: "trunk", ...}. What an animal has stands in its data, never in code."""
    return {k: s["axes"][field] for k, s in library().items() if s["axes"].get(field)}


def plan_of(species_id: str) -> str:
    family = library()[species_id]["family"]
    return PLAN.get(family, family)


def options(plan: str | None = None) -> dict[str, str]:
    """Choice criteria: the animals of one body plan, or all of them when the plan is open."""
    chosen = {k: f"{s['name']} ({s['latin']})" for k, s in library().items() if plan is None or plan_of(k) == plan}
    if len(chosen) < 2:
        chosen = {k: f"{s['name']} ({s['latin']})" for k, s in library().items()}
    return {**chosen, NONE: "None of these animals is a meaningful likeness"}


def blend_weights(probabilities: dict[str, float], *, floor: float = .08, keep: int = 4) -> dict[str, float]:
    """Stored probabilities become blend weights between animals of the winner's body plan.

    Weak tails are dropped so that "wolf" stays a wolf instead of an average canine.
    """
    known = {k: float(p) for k, p in probabilities.items() if k in library() and p > 0}
    if not known:
        return {}
    ranked = sorted(known.items(), key=lambda item: -item[1])
    top, top_p = ranked[0]
    # Only the renderer family of the winner may be blended: a horse and a deer have different skeletons.
    family = library()[top]["family"]
    near = [(k, p) for k, p in ranked if library()[k]["family"] == family and p >= max(floor, top_p * .15)][:keep]
    total = sum(p for _, p in near) or 1
    return {k: p / total for k, p in near}


def mix(weights: dict[str, float], read, default: float = 1.0) -> float:
    return sum(w * float(read(library()[k]) if read(library()[k]) is not None else default) for k, w in weights.items()) if weights else default
