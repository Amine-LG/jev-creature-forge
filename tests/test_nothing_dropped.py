"""A crown of small spikes is called what it is, and a number of horns that cannot be met is said. No Jev call."""
import json
from pathlib import Path

import pytest

from backend.asked import MOST, number_notes
from backend.phenotype import build
from backend.revise import DO, Cannot

WOLF = json.loads((Path(__file__).parent / "fixtures" / "edits" / "wolf.json").read_text(encoding="utf-8"))


def test_a_comb_of_spikes_is_not_called_two_horns():
    crown = {**WOLF["genome"], "edits": [{"do": "horns", "on": True, "kind": "crown"}]}; ph = build(crown, WOLF["decisions"]); assert ph["parts"]["horns"]["kind"] == "crown" and not any("horns" in r["text"].lower() and "crown" not in r["text"].lower() for r in ph["why"]["horns"])
    two = build({**crown, "edits": [*crown["edits"], {"do": "count", "part": "horns", "n": 2}]}, WOLF["decisions"]); assert two["parts"]["horns"]["kind"] == "curved"


@pytest.mark.parametrize("count", (2, 3, 4, 7))
@pytest.mark.parametrize("kind", ("crown", "curved"))
def test_the_sentence_about_horns_says_what_is_there(count, kind):
    ph = build({**WOLF["genome"], "edits": [{"do": "horns", "on": True, "kind": kind if count != 2 else "curved"}]}, WOLF["decisions"]); note = " ".join(number_notes({"horns": count}, ph))
    if count == 2: assert not note and ph["parts"]["horns"]["kind"] != "crown"; return
    assert ("crown of small spikes" in note) == (ph["parts"]["horns"]["kind"] == "crown") and note
    assert not any(f"has {n}" in note for n in ("three", "four", "five", "six", "seven")) and MOST["horns"] == 2


def test_more_horns_asked_of_a_crown_leave_the_crown_and_say_so():
    ph = build({**WOLF["genome"], "edits": [{"do": "horns", "on": True, "kind": "crown"}]}, WOLF["decisions"])
    with pytest.raises(Cannot, match="Three horns do not fit here, so it keeps its crown of small spikes"): DO["count"](ph, {"do": "count", "part": "horns", "n": 3})
