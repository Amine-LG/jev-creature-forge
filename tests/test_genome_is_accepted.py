"""Whatever the server hands out it must take back: an edit always sends the whole genome."""
import pytest

from backend.planning import planned_default
from backend.schema import GENES


@pytest.mark.parametrize("contact", [*GENES["contact"].options, None])
@pytest.mark.parametrize("key", ["feet", "hands"])
def test_the_ends_of_limbs_are_real_choices(contact, key):
    value = planned_default(key, {"contact": contact, "body_scheme": "stacked", "leg_count": "4"})
    assert value is None or value in GENES[key].options


def test_an_animal_with_a_part_keeps_its_own_body():
    from backend.crosses import mentions
    for words in ("a bear with antlers", "a wolf with wings", "a lion with horns", "a horse and wings", "an old bear without tail"):
        assert [(m["owns"], m["given"]) for m in mentions(words)] == [([], None)], words
    for words in ("a creature with bear legs", "a creature with a wolf's head", "a creature with eagle feathered wings"): assert mentions(words)[0]["owns"], words


def test_a_colour_inside_an_animals_name_is_not_a_paint_order():
    from backend.constraints import extract_constraints
    for words in ("a red deer", "a Red Panda with wings", "a red fox", "a brown bear", "a brown rat"): assert "primary_color" not in extract_constraints(words), words
    for words in ("a red wolfhound", "a red lion", "a red bear"): assert extract_constraints(words)["primary_color"]["value"] == "crimson", words
    assert extract_constraints("a white wolf")["primary_color"]["value"] == "white" and extract_constraints("a black bear")["primary_color"]["value"] == "black"
