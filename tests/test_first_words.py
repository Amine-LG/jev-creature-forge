"""What the first sentence says about one part, and about how many heads and tails there are."""
import json
from copy import deepcopy
from pathlib import Path

import pytest

from backend.constraints import extract_constraints
from backend.phenotype import build
from backend.revise import revise, valid

GRIFFIN = json.loads((Path(__file__).parent / "fixtures" / "parts" / "griffin.json").read_text())
HISTORY = GRIFFIN.get("decisions") or GRIFFIN.get("history")


def test_the_first_sentence_and_an_edit_draw_the_same_part():
    said = [{"do": "cover", "part": "tail", "value": "glass"}, {"do": "paint", "part": "beak", "value": "black"}]; first = build({**GRIFFIN["genome"], "said": said}, HISTORY); later = build({**GRIFFIN["genome"], "edits": said}, HISTORY)
    for k in ("looks", "coat", "parts", "plan"): assert first.get(k) == later.get(k), k
    assert first["looks"]["tail"]["material"] == "glass" and "tail" not in (build(GRIFFIN["genome"], HISTORY).get("looks") or {})


def test_every_head_and_tail_is_the_same_as_the_first():
    base = build(GRIFFIN["genome"], HISTORY); many = build({**GRIFFIN["genome"], "head_count": "three", "tail_count": "five"}, HISTORY); plan = many["plan"]
    bare = lambda h: {k: v for k, v in h.items() if k not in {"neck", "yaw"}}
    assert len(plan["heads"]) == 3 and all(bare(h) == bare(base["plan"]["heads"][0]) for h in plan["heads"]) and len({h["neck"]["yaw"] for h in plan["heads"]}) == 3
    assert len(plan["tails"]) == 4 and len({t["yaw"] for t in [plan["tail"], *plan["tails"]]}) == 5
    wolf = revise(deepcopy(many), [{"do": "head", "from": "grey_wolf"}]); assert {h["part"] for h in wolf["plan"]["heads"]} == {"head_canine"} and len({h["neck"]["yaw"] for h in wolf["plan"]["heads"]}) == 3
    one = revise(deepcopy(many), [{"do": "count", "part": "head", "n": 1}, {"do": "count", "part": "tail", "n": 1}]); assert one["plan"]["heads"] == base["plan"]["heads"] and one["plan"]["tail"] == base["plan"]["tail"] and "tails" not in one["plan"]
    gone = revise(deepcopy(many), [{"do": "tail", "on": False}]); assert "tail" not in gone["plan"] and "tails" not in gone["plan"]
