"""The part panel is asked for often on a public page: a repeated question must cost next to nothing, and remembering must change nothing."""
import json
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from backend import choices as C, revise as R

SAVED = json.loads((Path(__file__).resolve().parents[1] / "tests/fixtures/older/ready/captain-marble.json").read_text())
GENOME, HISTORY = SAVED["genome"], SAVED["decisions"]


@pytest.fixture(autouse=True)
def forgotten(monkeypatch):
    monkeypatch.setattr(C, "_answers", OrderedDict()); monkeypatch.setattr(C, "_held", 0)


def ask(part): return C.choices(part, GENOME, HISTORY)


def fresh(part): return json.dumps(C.everything(part, GENOME, HISTORY))


def test_a_repeated_question_builds_nothing(monkeypatch):
    first = json.dumps(ask("tail")); calls = []
    monkeypatch.setattr(C, "build", lambda *a, **k: calls.append("build")); monkeypatch.setattr(R, "revise", lambda *a, **k: calls.append("revise"))
    assert json.dumps(ask("tail")) == first and not calls


def test_another_creature_gets_its_own_answer():
    ask("tail")
    edited = {**GENOME, "edits": [{"do": "count", "part": "tail", "n": 3, "who": "you"}]}
    assert C.choices("tail", edited, HISTORY)["reset"] == [0] and len(C._answers) == 2


def test_no_caller_can_change_what_is_remembered():
    want = fresh("eyes")
    for _ in range(2):                                     # the answer that was made, then the one that was remembered
        got = ask("eyes"); got["parts"][0]["there"] = "spoiled"; got["shapes"].clear(); got["mark"].clear()
    assert json.dumps(ask("eyes")) == want


def test_it_stays_under_its_size(monkeypatch):
    size = lambda: sum(len(k) + len(v) for k, v in C._answers.items())
    ask("tail"); monkeypatch.setattr(C, "CACHE_BYTES", size() * 2)
    for part in ("eyes", "coat", "legs", "head", "ears"):
        ask(part); assert size() == C._held <= C.CACHE_BYTES
    monkeypatch.setattr(C, "CACHE_BYTES", 10); ask("wings")
    assert C._held == size() and json.dumps(ask("wings")) == fresh("wings")


def test_threads_at_once_are_right():
    parts = ["tail", "eyes", "tail", "coat", "eyes", "tail"]; want = {p: fresh(p) for p in set(parts)}
    with ThreadPoolExecutor(2) as pool: got = list(pool.map(lambda p: json.dumps(ask(p)), parts * 2))
    assert got == [want[p] for p in parts * 2] and C._held == sum(len(k) + len(v) for k, v in C._answers.items())
