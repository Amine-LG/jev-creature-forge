"""One measure of certainty for every question, and no change by code without a name."""
import json

from backend.rules import RULES, acts, note_flat, policy


def test_three_states():
    assert policy({"a": .8, "b": .1, "c": .1}) == {"winner": "a", "second": "b", "state": "clear"}
    assert policy({"a": .45, "b": .40, "c": .15})["state"] == "close"
    assert policy({"a": .36, "b": .33, "c": .31})["state"] == "flat"
    assert policy({"a": .30, "b": .05}, n=30)["state"] == "clear" and policy({"a": .12, "b": .11}, n=30)["state"] == "flat"      # one of thirty is another matter than one of three
    assert policy({"yes": .52, "no": .48})["state"] == "close" and policy({"yes": 1.0, "no": 0.0})["second"] is None
    assert policy({})["winner"] is None and policy({"b": .5, "a": .5})["winner"] == policy({"a": .5, "b": .5})["winner"]            # the order of the options decides nothing


def test_a_rule_is_never_silent(tmp_path):
    row = acts({"id": "colour_body", "source": "jev"}, "smaller_part", "white", None)
    assert row["source"] == "code" and row["rule"]["says"] == RULES["smaller_part"] and row["rule"]["was"] == "white"
    rows = [{"id": "x", "ask": "?", "options": [], "state": "flat"}, {"id": "y", "ask": "?", "options": [], "state": "clear"}]
    assert note_flat(tmp_path, rows) == 1 and note_flat(tmp_path, rows) == 1 and [json.loads(l)["id"] for l in (tmp_path / "flat.jsonl").open()] == ["x", "x"]
