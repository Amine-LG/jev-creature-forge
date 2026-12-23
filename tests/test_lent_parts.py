"""A neck that is borrowed is as long as its animal carries it. Other borrowed parts: test_forge_flow.py."""
import pytest


@pytest.mark.parametrize("who, change", [("giraffe", "longer"), ("horse", "longer"), ("brown_bear", "shorter")])
def test_a_borrowed_neck_is_as_long_as_its_animal_carries_it(who, change):
    from backend.phenotype import build
    base = {"concept_type": "ordinary", "sources": ["grey_wolf"], "species_like": "grey_wolf", "head_like": "grey_wolf", "coat_like": "grey_wolf", "limb_like": "grey_wolf"}
    before, after = build(base)["plan"]["trunk"]["neck"], build({**base, "edits": [{"do": "neck", "from": who}]})["plan"]["trunk"]["neck"]
    assert after["length"] > before["length"] * 1.3 if change == "longer" else after["length"] < before["length"] * .9 and after["girth"] > before["girth"] * 1.2
