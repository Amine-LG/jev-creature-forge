"""People wear something, words about clothes change only the clothes, and an imagined creature has one colour nobody forgets."""
import json
from copy import deepcopy
from pathlib import Path

import pytest

from backend.clothes import figure
from backend.constraints import extract_constraints
from backend.edits import apply_answers
from backend.phenotype import COLORS, build, linear
from backend.revise import revise
from backend.schema import GENES
from backend.scopes import extract_properties

MERMAID = json.loads((Path(__file__).parent / "fixtures" / "parts" / "mermaid.json").read_text())
HISTORY = MERMAID.get("decisions") or MERMAID.get("history")


@pytest.mark.parametrize("words, who", [("an old woman", "woman"), ("a man with the legs of a goat", "human"), ("half woman, half fish", "woman"), ("a fisherman", "human"), ("a queen of bees", "woman"), ("a human crossed with a cat", None), ("the lighthouse keeper", None)])
def test_the_words_decide_between_a_man_and_a_woman(words, who): assert figure(words) == who


def test_a_red_shirt_is_not_red_skin():
    locks = extract_constraints("a centaur in a red shirt", extract_properties("a centaur in a red shirt")); assert "primary_color" not in locks and locks["clothing_color"]["value"] == "crimson"
    assert extract_constraints("a red horse", extract_properties("a red horse"))["primary_color"]["value"] == "crimson"


def test_a_person_is_dressed_and_the_clothes_take_another_colour():
    ph = build(MERMAID["genome"], HISTORY); skin = ph["second"]["coat"]; assert ph["clothes"] and all(skin[r][3] == 0 and skin[r][:3] == ph["clothes"]["color"] for r in ("flank", "saddle", "belly"))
    red = build({**MERMAID["genome"], "edits": [{"do": "paint", "part": "clothes", "value": "crimson"}]}, HISTORY); hue = [round(x, 5) for x in linear(COLORS["crimson"])]
    assert red["second"]["coat"]["belly"][:3] == hue and red["coat"] == ph["coat"] and red["second"]["coat"]["cheek"] == skin["cheek"] and red["plan"] == ph["plan"]


def test_clothes_stay_on():
    for words in ("take off her clothes", "make her naked"):
        got = apply_answers(MERMAID["genome"], {"wears": {"probabilities": {"nothing": 1.0}}}, history=HISTORY, instruction=words); assert got["note"].startswith("People keep their clothes on here.") and not got["changes"]
    bare = build({**MERMAID["genome"], "edits": [{"do": "coat", "on": False}]}, HISTORY); assert bare["second"]["coat"]["belly"][:3] == bare["clothes"]["color"]


def test_jev_picks_the_colour_nobody_forgets():
    base = {"concept_type": "invented", "sources": [], "cover": None, "surface": "fur", "leg_count": "four"}; row = lambda g, v: {"gene": g, "value": v, "origin": "inferred", "probabilities": {v: .9}}
    plain = build(base, [row("surface", "fur")]); marked = build({**base, "accent": "cobalt", "marking": "stripes"}, [row("surface", "fur"), row("accent", "cobalt"), row("marking", "stripes")]); lit = build({**base, "accent": "ember", "marking": "light"}, [row("surface", "fur"), row("accent", "ember"), row("marking", "light")])
    assert marked["pattern"] == "stripes" and marked["ink"] == [round(x, 5) for x in linear(COLORS["cobalt"])] and marked["eye"]["iris"] != plain["eye"]["iris"] and marked["plan"] == plain["plan"]
    assert lit["looks"]["back"]["material"] == "energy" and any(r["gene"] == "marking" for r in lit["why"]["back"])


def test_what_comes_closest_is_built_and_named():
    for thing, part, sentence in (("tusks", "tusks", "its mouth stays closed"), ("crown", "horns", "cannot be worn here yet")):
        got = apply_answers(MERMAID["genome"], {"thing": {"probabilities": {thing: 1.0}}}, history=HISTORY); assert sentence in got["note"] and got["phenotype"]["parts"][part] and {c["part"] for c in got["changes"]} == {part}


def test_an_animal_that_only_stands_like_a_person_wears_its_own_coat():
    """`beast` marks a body that has a person's stance and nothing else of one."""
    from backend.clothes import dressed
    from backend.revise import DO
    beast = lambda part="bust_human": {"plan": {"trunk": {"part": part, "beast": True}, "limbs": []}}; person = {"plan": {"trunk": {"part": "bust_human"}, "limbs": []}}
    assert dressed(person, False, False) and not dressed(beast(), False, False) and dressed(beast(), True, False)
    assert dressed(beast(), False, True) and dressed(beast("bust_woman"), False, False), "a person's skin and a woman's figure stay covered"
    ph = beast(); DO["dress"](ph, {"do": "dress"}); assert ph["clothes"]


def test_a_centaur_in_a_red_shirt_wears_it():
    """'Put clothes on it' names no part of the body; the first sentence may still say it about a body that is dressed already."""
    ph = build({**MERMAID["genome"], "said": [{"do": "dress"}, {"do": "paint", "part": "clothes", "value": "crimson"}]}, HISTORY)
    hue = [round(x, 5) for x in linear(COLORS["crimson"])]; assert [round(x, 5) for x in ph["clothes"]["color"]] == hue


def test_an_animal_wears_a_plain_shirt_and_can_take_it_off():
    wolf = json.loads((Path(__file__).parent / "fixtures" / "edits" / "wolf.json").read_text()); one = lambda g, **said: apply_answers(g, {k: {"probabilities": {v: 1.0}} for k, v in said.items()}, history=wolf["decisions"])
    got = one(wolf["genome"], wears="clothes", wears_colour="crimson"); coat = got["phenotype"]["coat"]; assert got["phenotype"]["clothes"] and "plain shirt" in got["note"] and coat["belly"][:3] == [round(x, 5) for x in linear(COLORS["crimson"])] and coat["belly"][3] == 0 and coat["tail"] == build(wolf["genome"], wolf["decisions"])["coat"]["tail"]
    off = one(got["genome"], wears="nothing"); assert off["changes"] and not off["phenotype"].get("clothes") and off["phenotype"]["coat"] == build(wolf["genome"], wolf["decisions"])["coat"]
