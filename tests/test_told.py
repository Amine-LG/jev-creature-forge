"""What the page says about Jev: names, ratings, manner, decisions in plain words and the runner-up of each."""
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import card, told
from backend.app import app
from backend.forge import missing
from backend.phenotype import build
from backend.revise import PARTS, SETTINGS, there
from backend.schema import GENES

SAVED = sorted((Path(__file__).parent / "fixtures" / "parts").glob("*.json"))
creature = lambda path: json.loads(path.read_text())
history = lambda c: c.get("decisions") or c.get("history")
client = TestClient(app, headers={"X-Creature-Forge": "1"})


def test_nine_names_and_always_the_same_nine():
    for words in ("a grey wolf", "the thing that eats lost socks", "a frost dragon made of glass", "Monday morning"):
        got = card.names(words); assert len(got) == len(set(got)) == 9 and got == card.names(words) and card.valid({"name": got[0], "names": got[:3]})
    assert card.names("a snow fox") != card.names("a fire fox")


def test_a_card_from_outside_is_checked():
    assert card.valid({"ratings": {"danger": [80, .7]}, "name": "Mossy the Third", "names": ["Bogpuff"]})
    for bad in ({"ratings": {"danger": [101, .7]}}, {"ratings": {"hp": [1, .1]}}, {"name": "<b>x</b>"}, {"name": ""}, {"ratings": {"danger": [True, .5]}}, {"extra": 1}, []): assert not card.valid(bad)


def test_every_answer_a_sentence_can_be_about_is_one_jev_can_give():
    for gene, says in told.SAYS.items():
        options = set(GENES[gene].options or range(5)); assert set(says) <= options, gene
        if gene in told.ORDER: assert all(text and len(text) < 60 for text, _ in says.values()), gene


def test_only_real_answers_are_told_and_dull_ones_are_not():
    row = lambda gene, value, p, origin="inferred": {"gene": gene, "value": value, "probabilities": p, "origin": origin}
    rows = [row("temperament", "timid", {"timid": .9, "fierce": .1}), row("growth", "none", {"none": 1.0}), row("home", "cave", {}, "derived"), row("menace", 3.4, {"3": .6, "4": .4}), row("role", "guardian", {"guardian": .3, "chaser": .3})]
    told_before = set(); got = told.landed(rows, told_before)
    assert [e["text"] for e in got] == ["It is shy", "Others run from it"] and [e["sure"] for e in got] == [.9, .6] and told.landed(rows, told_before) == []


@pytest.mark.parametrize("path", SAVED, ids=lambda p: p.stem)
def test_every_part_has_a_reason_and_every_runner_up_can_be_chosen(path):
    c = creature(path); reply = client.post("/api/phenotype", json={"genome": c["genome"], "history": history(c)}); assert reply.status_code == 200
    ph, rows = reply.json()["phenotype"], reply.json()["explain"]
    assert {p for p in PARTS if there(ph, p)} <= {r["part"] for r in rows}
    assert ph["habitat"] in SETTINGS and all(0 <= ph["manner"][k] <= 1 for k in ("energy", "pride", "nerves", "weight", "grace", "menace", "play")) and ph["manner"]["words"]
    for r in rows: assert r["from"] in {"jev", "words", "code"} and r["text"] and (r["from"] == "jev" or r["runner"] is None)
    for r in [r for r in rows if r["runner"]][:4]:
        other = client.post("/api/switch", json={"genome": c["genome"], "history": history(c), "gene": r["gene"], "value": r["runner"]["value"]}); assert other.status_code == 200, other.text
        got = other.json(); assert {k: v for k, v in got["phenotype"].items() if k != "why"} != {k: v for k, v in ph.items() if k != "why"}
        back = next((x for x in got["explain"] if x["gene"] == r["gene"] and x["runner"]), None)
        if back: assert client.post("/api/switch", json={"genome": got["genome"], "history": got["decisions"], "gene": r["gene"], "value": back["runner"]["value"]}).status_code == 200


def test_a_switch_keeps_the_edits():
    c = creature(SAVED[0]); genome = {**c["genome"], "edits": [{"do": "paint", "part": "body", "value": "cobalt"}]}; ph = client.post("/api/phenotype", json={"genome": genome, "history": history(c)}).json()
    row = next((r for r in ph["explain"] if r["runner"]), None)
    if row is None: pytest.skip("Jev was certain of everything here")
    got = client.post("/api/switch", json={"genome": genome, "history": history(c), "gene": row["gene"], "value": row["runner"]["value"]}).json(); assert got["genome"]["edits"] == genome["edits"]


@pytest.mark.parametrize("place", SETTINGS)
def test_a_place_from_the_menu_is_an_edit(place):
    c = creature(SAVED[0]); got = client.post("/api/phenotype", json={"genome": c["genome"], "history": history(c), "habitat": place}).json()
    assert got["phenotype"]["habitat"] == place and build(got["genome"], history(c))["habitat"] == place
    assert client.post("/api/phenotype", json={"genome": c["genome"], "history": history(c), "habitat": "moon"}).status_code == 422


def test_a_name_nobody_measured_is_said():
    wolf = {"id": "grey_wolf", "word": "wolf", "accepted": True}
    assert "toaster" in missing("a wolf crossed with a toaster", [wolf]) and missing("a wolf crossed with a fox", [wolf, {"id": "red_fox", "word": "fox", "accepted": True}]) is None
