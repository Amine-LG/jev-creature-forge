import json
from pathlib import Path
from backend.schema import GENES

FAMILIES = json.loads((Path(__file__).parents[1] / "static/anatomy-contract.json").read_text())["families"]


def test_natural_counts_and_parts_are_typed_and_coherent():
    for family_id, family in FAMILIES.items():
        natural = family["natural"]
        for field in ("leg_count", "arm_count"):
            if field in natural:
                assert natural[field] in GENES[field].options, (family_id, field)
        if natural.get("has_wings") is False:
            assert natural.get("wing_count", "none") == "none"
        if family_id in {"fish", "cetacean", "serpent"}:
            assert natural["leg_count"] == "none"
        if family_id == "insect":
            assert natural["leg_count"] == "six"
        if family_id == "arachnid":
            assert natural["leg_count"] == "eight"
        if family_id == "crustacean":
            assert natural["leg_count"] == "eight" and natural["arm_count"] == "two"
