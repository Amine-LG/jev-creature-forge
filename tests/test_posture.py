"""A body faces one way: whatever is exchanged on it, the trunk of a person never tips over, and a big mouth puts nothing on top of a jaw."""
import copy

import pytest

from backend import library
from backend.compile import facts
from backend.phenotype import build
from backend.revise import revise


def body(**genes): return build(genes, [])


PERSON = {"concept_type": "invented", "sources": [], "body_scheme": "upright_two_legs", "leg_count": "two"}


@pytest.mark.parametrize("lender", ["golden_eagle", "horse", "common_frog", "praying_mantis", "african_elephant", "tyrannosaurus", "domestic_goat"])
def test_other_legs_leave_a_person_standing_straight(lender):
    ph = revise(copy.deepcopy(body(**PERSON)), [{"do": "legs", "from": lender}], []); T = ph["plan"]["trunk"]
    assert T["part"] not in {"trunk_human", "trunk_woman"} or T.get("pitch", 0) <= .2


@pytest.mark.parametrize("animal", ["nile_crocodile", "great_white_shark", "african_elephant"])
def test_a_big_mouth_puts_nothing_on_top_of_a_jaw(animal):
    before = build(facts(animal), []); after = revise(copy.deepcopy(before), [{"do": "scale", "part": "muzzle", "by": 1.45}], [])
    assert set(after["parts"]) == set(before["parts"]) and after["plan"]["heads"][0].get("size", 1) > before["plan"]["heads"][0].get("size", 1)
