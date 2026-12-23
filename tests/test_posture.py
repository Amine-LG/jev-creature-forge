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


@pytest.mark.parametrize("ape", ["mandrill", "chimpanzee", "ring_tailed_lemur", "red_kangaroo"])
def test_an_animal_with_hands_never_gets_six_limbs(ape):
    from backend.revise import WHOSE
    ph = build(facts(ape, "reindeer", {**dict.fromkeys(WHOSE, ape), "hind_limbs": "reindeer"}), []); limbs = [l for l in ph["plan"]["limbs"]]
    assert sum(l["role"] == "leg" for l in limbs) == 1 and sum(l["role"] == "arm" for l in limbs) + ("arms" in ph["plan"]["trunk"]) == 1


def test_the_bell_of_a_jellyfish_stays_under_another_head():
    jelly = build(facts("moon_jellyfish"), []); wolf = revise(copy.deepcopy(jelly), [{"do": "head", "from": "grey_wolf"}], [])["plan"]
    assert wolf["heads"][0]["part"] == "head_canine" and wolf["bell"]["part"] == "head_jelly" and wolf["bell"]["feelers"]
    assert "bell" not in revise(copy.deepcopy(jelly), [], [])["plan"] and build(facts("moon_jellyfish", "indian_peafowl", {**dict.fromkeys(("torso", "hind_limbs", "skin", "tail", "extras", "front_limbs"), "moon_jellyfish"), "head": "indian_peafowl"}), [])["plan"]["bell"]


@pytest.mark.parametrize("body,shape", [("half_beast", "rise"), ("light_bird", "wings")])
def test_the_library_builds_what_it_says(body, shape):
    first = library.load()["bodies"][body]["build"][0]; ph = build(facts(first["from"], first.get("with"), first.get("owners")), []); assert ph["plan"].get(shape) or ph["parts"].get(shape)
