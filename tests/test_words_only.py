"""The left creature of "Why Jev?": what code alone finds in the words. It is for the comparison only; no creature is made from it."""
import ast
import subprocess
import sys
from pathlib import Path

import pytest

from backend.words_only import SEEN, Reading, alike, creature, judged, versus
from jev_stub import Jev, forged, jev  # noqa: F401  (fixture)

ROOT = Path(__file__).resolve().parents[1]
body = lambda ph: {k: ph.get(k) for k in SEEN}


def alone(text: str) -> dict: return creature(judged(text, Reading(text).reply))


@pytest.mark.parametrize("text, animals, parts, owner", [
    ("a red wolf", ["grey_wolf"], {"coat"}, {}),
    ("an owl with six legs", ["great_horned_owl"], {"legs"}, {}),
    ("a man with the head of a goat", ["human", "domestic_goat"], {"head"}, {"head": "domestic_goat"}),
    ("a goat-headed man", ["domestic_goat", "human"], {"head"}, {"head": "domestic_goat"}),
    ("a wolf crossed with an owl", ["grey_wolf", "great_horned_owl"], set(), {}),
    ("a polar bear without ears", ["polar_bear"], {"ears"}, {}),
    ("a wolf that flies", ["grey_wolf"], set(), {}),
    ("Monday morning, but it has legs", [], {"legs"}, {}),
    ("a big red dragon with bat wings", ["dragon", "large_flying_fox"], {"wings", "coat"}, {"wings": "large_flying_fox"}),
    ("the last bouncer at the end of the universe", ["human"], set(), {}),
    ("a toad with the wings of a duck", ["common_toad", "mallard"], {"wings"}, {"wings": "mallard"}),
])
def test_what_code_alone_reads(text, animals, parts, owner):
    r = Reading(text); assert (r.animals, set(r.parts), r.owner) == (animals, parts, owner)


def test_colours_materials_sizes_and_numbers_stand_with_what_they_were_said_of():
    r = Reading("a small glass horse with three blue eyes and no tail"); assert r.whole["skin"] == ["glass"] and r.whole["size"] == ["small"]
    assert r.parts["eyes"] == {"said": "yes", "colour": "cobalt"} and r.parts["tail"]["said"] == "no" and r.numbers == {1: "eyes"}


def test_the_words_it_reads_show_in_the_creature():
    wolf = alone("a red wolf"); assert wolf["genome"]["sources"] == ["grey_wolf"] and body(wolf["phenotype"]) != body(alone("a wolf")["phenotype"])
    goat = alone("a man with the head of a goat")["phenotype"]["plan"]; assert [h["part"] for h in goat["heads"]] != [h["part"] for h in alone("a man")["phenotype"]["plan"]["heads"]]
    assert len(alone("an owl with six legs")["phenotype"]["plan"]["limbs"]) > len(alone("an owl")["phenotype"]["plan"]["limbs"])


def test_without_a_word_it_knows_the_body_is_one_plain_one():
    one, two = alone("the smell of rain on a hot street"), alone("something people fear")
    assert not Reading("something people fear").found and body(one["phenotype"]) == body(two["phenotype"])
    plan = one["phenotype"]["plan"]; assert not (one["phenotype"].get("parts") or {}).get("horns") and not (one["phenotype"].get("parts") or {}).get("wings") and plan["heads"]


@pytest.mark.parametrize("text, worn", [("the smell of rain on a hot street", []), ("a toad king with a crystal crown", ["crown"]), ("a librarian who hates noise", []), ("an owl with a top hat and glasses", ["top_hat", "round_glasses"])])
def test_it_wears_what_the_words_name_and_nothing_else(text, worn):
    ph = creature(judged(text, Reading(text).reply))["phenotype"]
    assert [w["id"] for w in ph.get("worn") or []] == worn
    assert not creature(judged(text))["phenotype"].get("worn")          # nor do the default answers of the proof put on a hat


def test_a_stone_with_a_name_is_a_material_and_a_colour():
    jade = Reading("a praying mantis carved from jade"); assert (jade.whole["skin"], jade.whole["colour"]) == (["stone"], ["emerald"])


def test_no_call_is_made_and_a_choice_by_hand_is_taken_back(jev):
    wolf = forged("a grey wolf", kind="animal", group_1="dogs", animal_1="grey_wolf"); calls = len(Jev.calls); got = versus(wolf["genome"]["judged"])
    assert len(Jev.calls) == calls and got["prompt"] == "a grey wolf" and got["found"] and body(got["with"]) == body(wolf["phenotype"])
    assert body(versus({**wolf["genome"]["judged"], "instead": {"animal_1": "red_fox"}})["with"]) == body(wolf["phenotype"])


def test_alike_is_said_only_when_the_two_look_the_same(jev):
    same = versus(forged("a grey wolf", kind="animal", group_1="dogs", animal_1="grey_wolf", habitat="forest", age="grown")["genome"]["judged"])
    other = versus(forged("a grey wolf", kind="animal", group_1="bears", animal_1="polar_bear")["genome"]["judged"])
    assert same["alike"] and not other["alike"]
    assert alike({"a": [1.0, "x"]}, {"a": [1.02, "x"]}) and not alike({"a": [1.0]}, {"a": [1.4]}) and not alike({"a": 1}, {"b": 1}) and not alike([1], [1, 1])


def test_it_is_only_shown_from_saved_answers(jev):
    from fastapi.testclient import TestClient
    from backend.app import app
    made = forged("a small grey thing", kind="unknown"); page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"}); calls = len(Jev.calls)
    got = page.post("/api/versus", json={"genome": made["genome"]}); assert got.status_code == 200 and got.json()["with"]["plan"] and got.json()["alone"]["plan"] and len(Jev.calls) == calls
    assert page.post("/api/versus", json={"genome": {k: v for k, v in made["genome"].items() if k != "judged"}}).status_code == 409


def test_no_creature_is_made_from_it():
    for name in ("forge", "edits", "compile", "questions", "phenotype", "revise"):
        for node in ast.walk(ast.parse((ROOT / "backend" / f"{name}.py").read_text("utf-8"))):
            if isinstance(node, (ast.Import, ast.ImportFrom)): assert "words_only" not in f"{getattr(node, 'module', '')} {[a.name for a in node.names]}", name
    code = "import sys, backend.forge, backend.edits; assert 'backend.words_only' not in sys.modules"
    subprocess.run([sys.executable, "-c", code], cwd=ROOT, check=True, timeout=60)


def test_code_alone_puts_on_only_what_the_words_name():
    """A question about hats that no word answers is answered with nothing, not with the first hat on the list."""
    from backend.defaults import creature, judged
    from backend.words_only import Reading
    worn = lambda text: [w["id"] for w in creature(judged(text, Reading(text).reply))["phenotype"].get("worn") or []]
    assert worn("an opera singer who lives in a drain") == [] and worn("a red wolf") == []
    assert worn("a wizard with a top hat") == ["top_hat"]
    assert sorted(worn("a bear with a bow tie and glasses")) == ["bow_tie", "round_glasses"]


def test_code_alone_adds_no_prop_nobody_named():
    """The left creature of "Why Jev?" wears nothing its words do not name, whatever is asked about it."""
    for text in ("something people fear", "the moon, late for work again", "a wolf who wants to be taken seriously"): assert not alone(text)["phenotype"].get("worn"), text
