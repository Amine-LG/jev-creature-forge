"""Resolve one owner for every exclusive anatomical slot before rendering."""
from __future__ import annotations

from .families import FAMILIES

EXCLUSIVE_SLOTS = {
    "head": "head_family",
    "face": "head_family",
    "muzzle": "head_family",
    "nose": "head_family",
    "mouth": "head_family",
    "ears": "head_family",
    "eyes": "head_family",
    "neck": "body_family",
    "torso": "body_family",
    "limbs": "limb_family",
    "tail": "appendage_family",
    "wings": "appendage_family",
    "horns": "appendage_family",
}


def _scoped_source(genome: dict, target: str) -> str | None:
    for fact in reversed(genome.get("scoped_properties") or []):
        if (fact.get("status") == "supported" and fact.get("target") == target and
                fact.get("property") == "source_family" and fact.get("side") is None and
                fact.get("axis") is None and fact.get("index") is None):
            return fact.get("value")
    return None


def resolve_anatomy(genome: dict) -> dict:
    """Resolve ownership once; renderer grammars may not add competing owners.

    A local source override describes only that slot's morphology. It does not
    replace the structural owner of neighboring slots.
    """
    base = genome.get("anatomy_family", "generalized")
    slots = {}
    for slot, field in EXCLUSIVE_SLOTS.items():
        owner = genome.get(field) or base
        target = {"ears":"ear", "eyes":"eye", "wings":"wing", "horns":"horn", "torso":"body", "limbs":"leg"}.get(slot, slot)
        slots[slot] = {"owner": owner, "source_field": field, "exclusive": True}
        local = _scoped_source(genome, target)
        if local:
            slots[slot]["source_override"] = local
    slots["tail"]["active"] = bool(genome.get("has_tail"))
    slots["wings"]["active"] = bool(genome.get("has_wings"))
    slots["horns"]["active"] = bool(genome.get("has_horns"))
    slots["ears"]["active"] = bool(genome.get("has_ears"))
    slots["eyes"]["active"] = bool(genome.get("has_visible_eyes"))
    return {"version": 1, "slots": slots}


def validate_anatomy(genome: dict, resolved: dict | None = None) -> list[str]:
    resolved = resolved or resolve_anatomy(genome)
    problems = []
    slots = resolved.get("slots", {})
    for name, field in EXCLUSIVE_SLOTS.items():
        entry = slots.get(name)
        if not isinstance(entry, dict) or set(entry) < {"owner", "source_field", "exclusive"}:
            problems.append(f"Exclusive anatomy slot '{name}' is unresolved")
            continue
        if entry["owner"] not in FAMILIES:
            problems.append(f"Exclusive anatomy slot '{name}' has unknown owner '{entry['owner']}'")
        if entry["source_field"] != field or entry["exclusive"] is not True:
            problems.append(f"Exclusive anatomy slot '{name}' has an invalid ownership contract")
    if genome.get("has_visible_eyes") is False and genome.get("eye_count") not in {None, "none"}:
        problems.append("Eye count is active while visible eyes are absent")
    return problems
