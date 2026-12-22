"""A detail of the first sentence is on the creature, or one plain sentence says that it is not. No Jev call."""
import json
from pathlib import Path

import pytest

from backend.asked import MOST, missing_things, number_notes, number_orders
from backend.firstwords import first as orders
from backend.phenotype import COLORS, build, linear
from backend.revise import DO, Cannot, there, valid

WOLF = json.loads((Path(__file__).parent / "fixtures" / "edits" / "wolf.json").read_text(encoding="utf-8"))


def forged(words: str) -> tuple[dict, str]:
    said = number_orders(words) + orders(words); assert valid(said), said
    ph = build({**WOLF["genome"], "said": said}, WOLF["decisions"]); return ph, " ".join(missing_things(words, ph))


@pytest.mark.parametrize("words,kind,shade", (("a wolf with violet spots", "spots", "violet"), ("a wolf with bright teal tiger stripes", "stripes", "teal"), ("a wolf with pink freckles", "spots", "pink"), ("a wolf with stripes that are orange", "stripes", "orange"), ("a wolf with yellow rings", "stripes", "yellow")))
def test_a_marking_has_the_colour_the_words_give_it(words, kind, shade):
    ph, note = forged(words); assert ph["pattern"] == kind and ph["ink"] == [round(x * .95, 5) for x in linear(COLORS[shade])] and not note


@pytest.mark.parametrize("words,cover", (("a wolf cast in bronze", "metal"), ("a wolf whose body is slate", "stone"), ("a wolf carved out of old driftwood", "bark"), ("a wolf hammered from pewter", "metal"), ("a wolf turned to stone by the moon", "stone")))
def test_a_material_is_understood_in_other_words(words, cover): ph, note = forged(words); assert ph["cover"] == cover and not note


@pytest.mark.parametrize("words,part", (("a wolf with a yellow belly", "belly"), ("a wolf with purple feet", "feet"), ("a wolf with a beak", "beak"), ("a wolf with no tail and a beak", "beak"), ("a wolf with silver ears", "ears")))
def test_a_part_that_can_be_done_is_done(words, part): ph, note = forged(words); assert there(ph, part) and not note


@pytest.mark.parametrize("words,named", (("a wolf whose tail has a white tip", "white tip"), ("a blue-tipped wolf", "blue tips"), ("a wolf with a red collar", "collar"), ("a wolf with a black and white tail", "black and white tail"), ("a wolf covered in buttons", "buttons"), ("a wolf that has a bell and a compass", "the bell or the compass"), ("a wolf dragging a chain", "chain"), ("a wolf wrapped in ribbons", "ribbons"), ("a wolf made of soap", "soap"), ("a wolf with mossy wings", "wings"), ("a wolf hewn from slate with glass horns", "horns")))
def test_what_did_not_arrive_is_named(words, named): _, note = forged(words); assert named in note and note.endswith(".") and len(note) < 160


@pytest.mark.parametrize("words", ("a wolf", "a wolf covered in thick white fur", "a statue of a wolf", "a wolf without wings", "a wolf with the patience of a stone", "a wolf with glowing eyes and long claws", "a wolf from a land with golden sand", "a wolf that has never seen the sea"))
def test_nothing_is_said_where_nothing_is_missing(words): assert not forged(words)[1]


def test_a_comb_of_spikes_is_not_called_two_horns():
    crown = {**WOLF["genome"], "edits": [{"do": "horns", "on": True, "kind": "crown"}]}; ph = build(crown, WOLF["decisions"]); assert ph["parts"]["horns"]["kind"] == "crown" and not any("horns" in r["text"].lower() and "crown" not in r["text"].lower() for r in ph["why"]["horns"])
    two = build({**crown, "edits": [*crown["edits"], {"do": "count", "part": "horns", "n": 2}]}, WOLF["decisions"]); assert two["parts"]["horns"]["kind"] == "curved"


@pytest.mark.parametrize("count", ("two", "three", "four", "seven"))
@pytest.mark.parametrize("kind", ("crown", "curved"))
def test_the_sentence_about_horns_says_what_is_there(count, kind):
    words = f"a wolf with {count} horns"; ph = build({**WOLF["genome"], "said": number_orders(words), "edits": [{"do": "horns", "on": True, "kind": kind}] if count != "two" and kind == "crown" else []}, WOLF["decisions"]); note = " ".join(number_notes(words, ph))
    if count == "two": assert not note and ph["parts"]["horns"]["kind"] != "crown"; return
    assert ("crown of small spikes" in note) == (ph["parts"]["horns"]["kind"] == "crown") and note
    assert not any(f"has {n}" in note for n in ("three", "four", "five", "six", "seven")) and MOST["horns"] == 2


def test_more_horns_asked_of_a_crown_leave_the_crown_and_say_so():
    ph = build({**WOLF["genome"], "edits": [{"do": "horns", "on": True, "kind": "crown"}]}, WOLF["decisions"])
    with pytest.raises(Cannot, match="Three horns do not fit here, so it keeps its crown of small spikes"): DO["count"](ph, {"do": "count", "part": "horns", "n": 3})
