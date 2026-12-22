"""What the first sentence says about one part, and about how many heads and tails there are."""
import json
from copy import deepcopy
from pathlib import Path

import pytest

from backend.constraints import extract_constraints
from backend.firstwords import orders
from backend.phenotype import build
from backend.revise import revise, valid

GRIFFIN = json.loads((Path(__file__).parent / "fixtures" / "parts" / "griffin.json").read_text())
HISTORY = GRIFFIN.get("decisions") or GRIFFIN.get("history")


@pytest.mark.parametrize("words, expected", [
    ("a bear with a gold head", {("cover", "head", "gold")}), ("a deer whose antlers are burning", {("cover", "horns", "energy"), ("paint", "horns", "ember")}), ("a goat with golden horns and a mossy back", {("over", "back", "moss"), ("cover", "horns", "gold")}),
    ("a fox with a glass tail and stone paws", {("cover", "tail", "glass"), ("cover", "feet", "stone")}), ("a lion with flowers in its mane", {("over", "mane", "flowers")}), ("a griffin with a black beak", {("paint", "beak", "black")}), ("a penguin with crystals growing out of its head", {("over", "head", "crystals")}),
    ("an owl with a golden eagle head", set()), ("a cat with golden fur", set()), ("a dragon guarding gold", set()), ("a wolf in armour", set()), ("a horse made of polished metal", set()), ("a stone lion", set())])
def test_a_material_goes_to_the_part_it_is_said_of(words, expected):
    got = orders(words); assert {(o["do"], o["part"], o["value"]) for o in got} == expected and valid(got)


def test_the_first_sentence_and_an_edit_draw_the_same_part():
    said = orders("a griffin with a glass tail and a black beak"); first = build({**GRIFFIN["genome"], "said": said}, HISTORY); later = build({**GRIFFIN["genome"], "edits": said}, HISTORY)
    for k in ("looks", "coat", "parts", "plan"): assert first.get(k) == later.get(k), k
    assert first["looks"]["tail"]["material"] == "glass" and "tail" not in (build(GRIFFIN["genome"], HISTORY).get("looks") or {})


@pytest.mark.parametrize("words, heads, tails", [("a two-headed wolf", "two", None), ("a dog with three heads and three tails", "three", "three"), ("a nine-tailed fox", None, "nine"), ("a hydra with seven heads", "three", None), ("a cat with no tail", None, None)])
def test_heads_and_tails_are_counted(words, heads, tails):
    locks = extract_constraints(words); assert locks.get("head_count", {}).get("value") == heads and locks.get("tail_count", {}).get("value") == tails


def test_every_head_and_tail_is_the_same_as_the_first():
    base = build(GRIFFIN["genome"], HISTORY); many = build({**GRIFFIN["genome"], "head_count": "three", "tail_count": "five"}, HISTORY); plan = many["plan"]
    bare = lambda h: {k: v for k, v in h.items() if k not in {"neck", "yaw"}}
    assert len(plan["heads"]) == 3 and all(bare(h) == bare(base["plan"]["heads"][0]) for h in plan["heads"]) and len({h["neck"]["yaw"] for h in plan["heads"]}) == 3
    assert len(plan["tails"]) == 4 and len({t["yaw"] for t in [plan["tail"], *plan["tails"]]}) == 5
    wolf = revise(deepcopy(many), [{"do": "head", "from": "grey_wolf"}]); assert {h["part"] for h in wolf["plan"]["heads"]} == {"head_canine"} and len({h["neck"]["yaw"] for h in wolf["plan"]["heads"]}) == 3
    one = revise(deepcopy(many), [{"do": "count", "part": "head", "n": 1}, {"do": "count", "part": "tail", "n": 1}]); assert one["plan"]["heads"] == base["plan"]["heads"] and one["plan"]["tail"] == base["plan"]["tail"] and "tails" not in one["plan"]
    gone = revise(deepcopy(many), [{"do": "tail", "on": False}]); assert "tail" not in gone["plan"] and "tails" not in gone["plan"]
