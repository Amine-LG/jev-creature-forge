"""People wear something, words about clothes change only the clothes, and an imagined creature has one colour nobody forgets."""
import json
from copy import deepcopy
from pathlib import Path

import pytest

from backend.edits import apply_answers
from backend.phenotype import COLORS, build, linear
from backend.revise import revise
from backend.schema import GENES

MERMAID = json.loads((Path(__file__).parent / "fixtures" / "parts" / "mermaid.json").read_text())
HISTORY = MERMAID.get("decisions") or MERMAID.get("history")


def test_a_person_is_dressed_and_the_clothes_take_another_colour():
    ph = build(MERMAID["genome"], HISTORY); assert ph["clothes"]["kind"] == "tee"
    red = build({**MERMAID["genome"], "edits": [{"do": "paint", "part": "clothes", "value": "crimson"}]}, HISTORY); hue = [round(x, 5) for x in linear(COLORS["crimson"])]
    assert red["clothes"]["color"] == hue and red["coat"] == ph["coat"] and red["second"]["coat"] == ph["second"]["coat"] and red["plan"] == ph["plan"], "cloth is a layer: the skin below is untouched"


def test_clothes_stay_on():
    for words in ("take off her clothes", "make her naked"):
        got = apply_answers(MERMAID["genome"], {"wears": {"probabilities": {"nothing": 1.0}}}, history=HISTORY, instruction=words); assert got["note"].startswith("People keep their clothes on here.") and not got["changes"]
    bare = build({**MERMAID["genome"], "edits": [{"do": "coat", "on": False}]}, HISTORY); assert bare["clothes"], "clothes are not the coat: taking the coat off leaves them"


def test_jev_picks_the_colour_nobody_forgets():
    base = {"concept_type": "invented", "sources": [], "cover": None, "surface": "fur", "leg_count": "four"}; row = lambda g, v: {"gene": g, "value": v, "origin": "inferred", "probabilities": {v: .9}}
    plain = build(base, [row("surface", "fur")]); marked = build({**base, "accent": "cobalt", "marking": "stripes"}, [row("surface", "fur"), row("accent", "cobalt"), row("marking", "stripes")]); lit = build({**base, "accent": "ember", "marking": "light"}, [row("surface", "fur"), row("accent", "ember"), row("marking", "light")])
    assert marked["pattern"] == "stripes" and marked["ink"] == [round(x, 5) for x in linear(COLORS["cobalt"])] and marked["eye"]["iris"] != plain["eye"]["iris"] and marked["plan"] == plain["plan"]
    assert lit["looks"]["back"]["material"] == "energy" and any(r["gene"] == "marking" for r in lit["why"]["back"])


def test_what_comes_closest_is_built_and_named():
    for thing, part, sentence in (("tusks", "tusks", "its mouth stays closed"),):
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


def test_an_animal_wears_clothes_and_can_take_them_off():
    wolf = json.loads((Path(__file__).parent / "fixtures" / "edits" / "wolf.json").read_text()); one = lambda g, **said: apply_answers(g, {k: {"probabilities": {v: 1.0}} for k, v in said.items()}, history=wolf["decisions"])
    got = one(wolf["genome"], wears="clothes", wears_colour="crimson"); plain = build(wolf["genome"], wolf["decisions"])["coat"]; assert got["phenotype"]["clothes"]["color"] == [round(x, 5) for x in linear(COLORS["crimson"])] and "goes round its trunk" in got["note"] and got["phenotype"]["coat"] == plain
    off = one(got["genome"], wears="nothing"); assert off["changes"] and not off["phenotype"].get("clothes") and off["phenotype"]["coat"] == build(wolf["genome"], wolf["decisions"])["coat"]


def test_the_words_name_the_clothes_and_what_they_are_made_of():
    one = lambda g, **said: apply_answers(g, {k: {"probabilities": {v: 1.0}} for k, v in said.items()}, history=HISTORY)
    got = one(MERMAID["genome"], wears="clothes", wears_kind="long_coat", wears_stuff="leather"); worn = got["phenotype"]["clothes"]
    assert (worn["kind"], worn["material"]) == ("long_coat", "leather") and worn["asked"], got["note"]
    again = one(got["genome"], wears="clothes", wears_stuff="silk")["phenotype"]["clothes"]; assert (again["kind"], again["material"]) == ("long_coat", "silk"), "another stuff keeps the outfit"
    other = one(got["genome"], wears="clothes", wears_kind="robe")["phenotype"]["clothes"]; assert (other["kind"], other["material"]) == ("robe", "cloth"), "another outfit comes in its own stuff"


def test_an_edit_takes_off_only_what_is_in_the_way():
    on = lambda *ids: [w["id"] for w in build({**MERMAID["genome"], "edits": [{"do": "don", "value": i} for i in ids]}, HISTORY)["worn"]]
    assert on("top_hat", "round_glasses", "medal") == ["top_hat", "round_glasses", "medal"], "a third thing takes nothing off"
    assert on("top_hat", "round_glasses", "medal", "crown") == ["round_glasses", "medal", "crown"], "only the same place is replaced"
    assert on("top_hat", "round_glasses", "moustache", "medal") == ["top_hat", "round_glasses", "moustache", "medal"]
    assert len(on("top_hat", "round_glasses", "moustache", "medal", "walking_stick")) == 4, "never more than four"


def test_a_thing_in_the_colour_of_the_coat_takes_another_shade():
    from backend.clothes import stand_out
    cap = {"id": "flat_cap", "at": "head", "colour": "gray", "color": [.2, .17, .12]}
    ph = {"worn": [cap], "coat": {"forehead": [.22, .17, .11]}, "why": {}}
    stand_out(ph, set())
    assert sum(ph["worn"][0]["color"]) < sum(cap["color"]) * .5 or sum(ph["worn"][0]["color"]) > sum(cap["color"]) * 2
    assert ph["why"]["head"][0]["kind"] == "code" and ph["worn"][0]["colour"] == "gray"
    named = {"worn": [cap], "coat": ph["coat"], "why": {}}; stand_out(named, {"flat_cap"})
    far = {"worn": [cap], "coat": {"forehead": [.8, .8, .8]}, "why": {}}; stand_out(far, set())
    assert named["worn"] == far["worn"] == [cap], "a colour somebody named, or one that shows already, stays"



def test_a_shade_differs_from_everything_behind_it_and_a_named_colour_stays():
    from backend.clothes import NEAR, apart, distinct
    grey, throat, belly = [.05, .05, .05], [.08, .08, .08], [.46, .07, .02]
    shade, way = distinct(grey, [throat, belly]); assert way and min(apart(shade, throat), apart(shade, belly)) >= NEAR
    assert distinct([.4, .01, .02], [[.01, .01, .01]]) == ([.4, .01, .02], None), "red on black is seen by its hue"
    base = {**MERMAID["genome"], "edits": [{"do": "paint", "part": "coat", "value": "gray"}, {"do": "don", "value": "scarf", "color": "gray"}]}
    from backend.phenotype import COLORS, linear
    assert build(base, HISTORY)["worn"][0]["color"] == [round(x, 5) for x in linear(COLORS["gray"])]


def test_words_about_the_head_move_the_smallest_size_it_may_have():
    least = lambda *edits: build({**MERMAID["genome"], "edits": list(edits)}, HISTORY)["plan"]["face"]["least"]
    plain = least(); small, large = ({"do": "scale", "part": "head", "by": k} for k in (.5, 1.4))
    assert least(small) < plain * .6 and least(large) > plain * 1.3
    assert least({"do": "don", "value": "round_glasses"}) > plain, "what is worn on a face needs a face to be seen on"
    assert least({**small, "who": "jev", "id": "size"}) == plain, "a size that code worked out is no word about the head"


def test_black_on_black_stays_dark_and_gets_a_lighter_hem():
    from backend.clothes import apart, seen, stand_out
    black, skin = [.007, .006, .005], [.011, .011, .010]; ph = {"why": {}, "coat": {r: skin for r in ("flank", "leg_upper", "throat")}, "clothes": {"kind": "long_coat", "color": black}, "worn": []}
    stand_out(ph, set()); got = ph["clothes"]; assert seen(got["color"])[0] < .36 and apart(got["hem"], skin) > .30 and "hem" in ph["why"]["body"][0]["text"]
    named = {"why": {}, "coat": ph["coat"], "clothes": {"kind": "long_coat", "color": black}}; stand_out(named, {"clothes"}); assert named["clothes"]["color"] == black and "hem" not in named["clothes"]
