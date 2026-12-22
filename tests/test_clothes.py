"""People wear something, words about clothes change only the clothes, and an imagined creature has one colour nobody forgets."""
import json
from copy import deepcopy
from pathlib import Path

import pytest

from backend.clothes import figure
from backend.constraints import extract_constraints
from backend.edits import apply_answers, edit_questions
from backend.phenotype import COLORS, build, linear
from backend.revise import revise
from backend.schema import GENES
from backend.scopes import extract_properties

MERMAID = json.loads((Path(__file__).parent / "fixtures" / "parts" / "mermaid.json").read_text())
HISTORY = MERMAID.get("decisions") or MERMAID.get("history")
CALM = {k: {"choice": "nothing", "probabilities": {"nothing": 1.0}} for k in edit_questions() if k != "how_much"}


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
        got = apply_answers(MERMAID["genome"], {**CALM, "do_coat": {"choice": "remove", "probabilities": {"remove": 1.0}}}, history=HISTORY, instruction=words); assert got["note"] == "People keep their clothes on here." and not got["changes"]
    bare = build({**MERMAID["genome"], "edits": [{"do": "coat", "on": False}]}, HISTORY); assert bare["second"]["coat"]["belly"][:3] == bare["clothes"]["color"]


def test_jev_picks_the_colour_nobody_forgets():
    base = {"concept_type": "invented", "sources": [], "cover": None, "surface": "fur", "leg_count": "four"}; row = lambda g, v: {"gene": g, "value": v, "origin": "inferred", "probabilities": {v: .9}}
    plain = build(base, [row("surface", "fur")]); marked = build({**base, "accent": "cobalt", "marking": "stripes"}, [row("surface", "fur"), row("accent", "cobalt"), row("marking", "stripes")]); lit = build({**base, "accent": "ember", "marking": "light"}, [row("surface", "fur"), row("accent", "ember"), row("marking", "light")])
    assert marked["pattern"] == "stripes" and marked["ink"] == [round(x, 5) for x in linear(COLORS["cobalt"])] and marked["eye"]["iris"] != plain["eye"]["iris"] and marked["plan"] == plain["plan"]
    assert lit["looks"]["back"]["material"] == "energy" and any(r["gene"] == "marking" for r in lit["why"]["back"])


@pytest.mark.parametrize("words, made, sentence", [("gold teeth", {"make_head": "gold"}, "Its mouth stays closed"), ("give it a crown", {}, "things to wear or carry")])
def test_what_cannot_be_shown_yet_is_said_and_nothing_else_changes(words, made, sentence):
    got = apply_answers(MERMAID["genome"], {**CALM, **{k: {"choice": v, "probabilities": {v: 1.0}} for k, v in made.items() if k in edit_questions()}}, history=HISTORY, instruction=words); assert sentence in got["note"] and not got["changes"]


def test_an_animal_that_only_stands_like_a_person_wears_its_own_coat():
    """`beast` marks a body that has a person's stance and nothing else of one."""
    from backend.clothes import dressed
    from backend.firstwords import orders
    from backend.revise import DO
    beast = lambda part="bust_human": {"plan": {"trunk": {"part": part, "beast": True}, "limbs": []}}; person = {"plan": {"trunk": {"part": "bust_human"}, "limbs": []}}
    assert dressed(person, False, False) and not dressed(beast(), False, False) and dressed(beast(), True, False)
    assert dressed(beast(), False, True) and dressed(beast("bust_woman"), False, False), "a person's skin and a woman's figure stay covered"
    ph = beast(); DO["dress"](ph, {"do": "dress"}); assert ph["clothes"]
    assert {"do": "dress"} in orders("a moon spirit wearing a long robe") and {"do": "dress"} not in orders("a wolf") and {"do": "dress"} not in orders("a ghost without clothes")


def test_clothes_for_an_animal_end_in_a_sentence():
    from backend.asked import missing_things
    wolf = json.loads((Path(__file__).parent / "fixtures" / "edits" / "wolf.json").read_text()); ph = build(wolf["genome"], wolf["decisions"]); assert any("clothes only fit" in x for x in missing_things("a wolf in a red jacket", ph))
    got = apply_answers(wolf["genome"], CALM, history=wolf["decisions"], instruction="give it a red jacket"); assert "clothes only fit" in got["note"]


def test_a_centaur_in_a_red_shirt_wears_it():
    """'Put clothes on it' names no part of the body; the first sentence may still say it about a body that is dressed already."""
    ph = build({**MERMAID["genome"], "said": [{"do": "dress"}, {"do": "paint", "part": "clothes", "value": "crimson"}]}, HISTORY)
    hue = [round(x, 5) for x in linear(COLORS["crimson"])]; assert [round(x, 5) for x in ph["clothes"]["color"]] == hue
