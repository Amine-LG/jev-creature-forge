"""The part panel's choices: everything offered can really be done, in the order Jev found likely, and no model is asked."""
import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import choices as C, library as L, revise as R
from backend.app import app
from backend.phenotype import COLORS, build

GALLERY = Path(__file__).parents[1] / "tests/fixtures/older/ready"
def saved(name): d = json.loads((GALLERY / f"{name}.json").read_text()); return d["genome"], d["decisions"]
def given(name, part): g, d = saved(name); return g, d, C.choices(part, g, d)
def bare(ph): return {k: v for k, v in ph.items() if k != "why"}


@pytest.mark.parametrize("name,part", [(["redpanda", "owlpus", "spiderwoman"][i % 3], p) for i, p in enumerate(R.PARTS)] + [("spiderwoman", "head"), ("owlpus", "legs"), ("redpanda", "wings")])
def test_every_choice_is_an_order_that_works(name, part):
    genome, history, out = given(name, part); born = build(genome, history)
    rows = [r for k in ("colours", "materials", "coverings") for r in out[k]] + [r for r in out["shapes"] if "like" not in r][:8] + [f for f in (out["count"] or {"fits": []})["fits"]] + [s for z in out["sizes"] for s in z["steps"] if s["order"]] + ([{"orders": out["remove"]}] if out["remove"] else [])
    for r in rows:
        orders = r.get("orders") or [r.get("order") or {"do": part, "from": r["id"], **out["mark"]}]; report = []; assert R.valid(orders), orders
        R.revise(born, orders, report); assert all(x["done"] or C.already(x) for x in report) or out["count"] and r.get("n") == out["count"]["now"], (part, orders, report)


def test_jevs_likely_answers_come_first_with_its_own_numbers():
    genome, history, out = given("owlpus", "head"); first = out["shapes"][:2]; asked = next(d for d in history if d.get("gene") == "owner_head")["probabilities"]
    assert [r["id"] for r in first] == ["great_horned_owl", "common_octopus"] and all(r["sure"] == round(asked[r["id"]], 2) for r in first)
    assert not any(r.get("sure") for r in out["shapes"][2:]); assert [r["id"] for r in given("owlpus", "legs")[2]["shapes"][:2]] == ["common_octopus", "great_horned_owl"]


def test_a_word_that_only_sounds_like_a_material_is_none():
    _, _, out = given("mossbear", "body"); assert not any(m.get("sure", 0) > .5 for m in out["materials"])      # "skin 95 %" answered where a mark is, not what it is made of


def test_all_animals_colours_and_materials_are_offered():
    _, _, out = given("redpanda", "tail"); assert {c["id"] for c in out["colours"]} == {*COLORS, "darker", "lighter"} and {m["id"] for m in out["materials"]} == set(R.MATERIALS)
    _, _, out = given("redpanda", "head"); assert {s["id"] for s in out["shapes"] if "looks" not in s} == set(C.everybody()) and set(L.load()["heads"]) == {s["id"] for s in out["shapes"] if "looks" in s} and all(s.get("like") is None or s["like"] in {t["id"] for t in out["shapes"]} for s in out["shapes"])


def test_only_animals_that_have_the_part_lend_it():
    _, _, out = given("redpanda", "wings"); names = {s["id"] for s in out["shapes"]}; assert {"great_horned_owl", "large_flying_fox", "monarch_butterfly"} <= names and not names & {"lion", "red_panda", "human"}



def test_a_size_counts_from_birth_and_stands_where_it_was_put():
    genome, history, out = given("redpanda", "tail"); [size] = out["sizes"]; long = next(s for s in size["steps"] if s["by"] == 1.7)
    again = C.choices("tail", {**genome, "edits": [long["order"]]}, history); [s] = again["sizes"]; assert s["steps"][s["now"]]["by"] == 1.7 and [x["by"] for x in s["steps"]] == [x["by"] for x in size["steps"]] and again["reset"] == [0]


def test_reset_names_only_this_parts_orders():
    genome, history = saved("redpanda"); edits = [{"do": "tail", "from": "lion"}, {"do": "paint", "part": "wings", "value": "gold"}, {"do": "paint", "part": "tail", "value": "emerald"}, {"do": "count", "part": "legs", "n": 6}]
    assert C.choices("tail", {**genome, "edits": edits}, history)["reset"] == [0, 2]; assert C.choices("legs", {**genome, "edits": edits}, history)["reset"] == [3]


def test_the_route_answers_and_refuses_unknown_parts():
    genome, history = saved("redpanda"); page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"})
    assert page.post("/api/choices", json={"part": "tail", "genome": genome, "history": history}).json()["there"] is True
    assert page.post("/api/choices", json={"part": "soul", "genome": genome, "history": history}).status_code == 422


def test_a_choice_is_told_as_the_visitors_own():
    genome, history, out = given("redpanda", "tail"); order = next(s for s in out["shapes"] if s["id"] == "lion"); assert out["mark"] == {"who": "you"}; page = TestClient(app, base_url="http://127.0.0.1", headers={"x-creature-forge": "1"})
    told = page.post("/api/phenotype", json={"genome": {**genome, "edits": [{"do": "tail", "from": order["id"], **out["mark"]}]}, "history": history}).json()
    assert told["genome"]["edits"][0]["who"] == "you" and any(r["from"] == "words" and r["part"] == "tail" and "lion" in r["text"] for r in told["explain"])      # the page writes "You" for it


def test_a_new_entry_of_the_library_is_offered_without_new_code():
    """Only data is added: the panel shows it with its own words, and what Jev thought of it comes first."""
    genome, history = saved("redpanda"); lib = copy.deepcopy(L.load()); lib["tails"]["a_test_tail"] = {"id": "a_test_tail", "looks": "A tail nobody has seen before", "good_for": ["be tested"], "suggests": ["tests"], "attaches": ["any"], "build": [{"do": "tail", "from": "lion"}, {"do": "paint", "part": "tail", "value": "gold"}]}
    row = next(s for s in C.choices("tail", genome, history, lib=lib)["shapes"] if s["id"] == "a_test_tail"); assert row["looks"] == "A tail nobody has seen before" and len(row["orders"]) == 2 and R.valid(row["orders"]) and "sure" not in row
    asked = {**genome, "judged": {"answers": {"shape_tail": {"probabilities": {"a_test_tail": .61, "fluke": .2, "own": .19}}}}}; top = C.shapes("tail", asked, history, build(genome, history), lib)[:2]
    assert [(s["id"], s["sure"]) for s in top] == [("a_test_tail", .61), ("fluke", .2)]
    assert "a_test_tail" not in {s["id"] for s in C.choices("head", genome, history, lib=lib)["shapes"]}
