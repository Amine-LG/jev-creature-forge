from backend.families import BIOLOGY, FAMILIES, FORBIDDEN, SOCKETS, anatomy_contract
from backend.schema import GENES


def test_every_family_has_complete_written_anatomy_contract():
    assert set(FAMILIES) == set(BIOLOGY) == set(SOCKETS) == set(FORBIDDEN)
    for family_id, family in FAMILIES.items():
        contract = anatomy_contract(family_id)
        assert contract["required_parts"]
        assert contract["sockets"]
        assert contract["stance"]
        assert contract["head_profile"]
        assert contract["forbidden"]
        for name, bounds in contract["ranges"].items():
            assert len(bounds) == 2 and bounds[0] <= bounds[1], (family_id, name)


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
