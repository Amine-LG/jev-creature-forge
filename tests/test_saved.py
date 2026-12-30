import copy
import sqlite3
import threading
from types import SimpleNamespace

import pytest

from backend import config, forge, hosted, money, saved, visitors
from jev_lab import core
from tests.jev_stub import Jev

SECRET = "s" * 40
STATE = {"description": "A Zyzzyva who sings."}
QUESTIONS = {
    "kind_zyzzyva": {"type": "choice", "instructions": "What is `description`?", "criteria": {"zyzzyva": "A Zyzzyva who sings.", "other": "Else"}},
    "meant": {"type": "noul", "instructions": "Is it?", "criteria": {"true": "Yes", "false": "No"}},
    "big": {"type": "score", "instructions": "How big?", "criteria": ["Small zyzzyva", "Middle", "Huge"]},
}
RESPONSE = {"model": "m", "answers": {
    "kind_zyzzyva": {"type": "choice", "choice": "zyzzyva", "confidence": 0.1 + 0.2, "probabilities": {"zyzzyva": 1 / 3, "other": 2 / 3}},
    "meant": {"type": "noul", "noul": 0.07},
    "big": {"type": "score", "score": 1.83, "confidence": 0.76, "legend": {"0": "Small zyzzyva", "1": "Middle", "2": "Huge"}, "probabilities": {"1": 0.16, "2": 0.84}}}, "usage": {"input_tokens": 1234, "output_tokens": 7}}


@pytest.fixture(autouse=True)
def place(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "DATA", tmp_path); monkeypatch.setattr(hosted, "COOKIE_SECRET", SECRET)


def test_round_trip_is_exact_and_holds_no_words():
    assert saved.get(STATE, QUESTIONS, "m") is None
    saved.put(STATE, QUESTIONS, "m", RESPONSE)
    got = saved.get(STATE, QUESTIONS, "m")
    assert got == RESPONSE and repr(got) == repr(RESPONSE)
    with sqlite3.connect(saved.path()) as db: db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    for file in config.DATA.glob("saved.sqlite3*"): assert b"zyzzyva" not in file.read_bytes().lower()


def test_the_same_sentence_and_nothing_else():
    saved.put(STATE, QUESTIONS, "m", RESPONSE)
    other = copy.deepcopy(QUESTIONS); other["kind_zyzzyva"]["criteria"] = {"zyzzyva": "a  zyzzyva who SINGS", "other": "Else"}
    assert saved.get({"description": "  a zyzzyva   who sings "}, other, "m") == RESPONSE
    assert saved.get({"description": "A Zyzzyva who dances."}, QUESTIONS, "m") is None
    assert saved.get(STATE, QUESTIONS, "other-model") is None
    changed = copy.deepcopy(QUESTIONS); changed["meant"]["instructions"] = "Is it really?"
    assert saved.get(STATE, changed, "m") is None


def test_tidy():
    assert saved.tidy("  A  wolf. ") == "A wolf" and saved.tidy("...") == "..."


def test_no_secret_saves_nothing(monkeypatch):
    monkeypatch.setattr(hosted, "COOKIE_SECRET", "short")
    saved.put(STATE, QUESTIONS, "m", RESPONSE)
    assert saved.get(STATE, QUESTIONS, "m") is None and not saved.path().exists()


def test_an_answer_that_cannot_come_back_is_not_kept():
    for change in ({"model": "n"}, {"extra": 1}):
        saved.put(STATE, QUESTIONS, "m", {**RESPONSE, **change})
    odd = copy.deepcopy(RESPONSE); odd["answers"]["meant"]["why"] = "zyzzyva"
    saved.put(STATE, QUESTIONS, "m", odd)
    assert saved.get(STATE, QUESTIONS, "m") is None


@pytest.mark.parametrize("value", ["not json", "[[],[null,null,null]]", "[[[1,9,null,[],0],[1,0.5],[1,1,null,[],0]],[1,1,null]]"])
def test_a_damaged_row_is_ignored(value):
    saved.put(STATE, QUESTIONS, "m", RESPONSE)
    with sqlite3.connect(saved.path()) as db: db.execute("UPDATE saved SET value=?", (value,))
    assert saved.get(STATE, QUESTIONS, "m") is None


def test_a_damaged_or_locked_file_means_nothing_saved(monkeypatch):
    saved.path().write_bytes(b"not a database" * 100)
    saved.put(STATE, QUESTIONS, "m", RESPONSE)
    assert saved.get(STATE, QUESTIONS, "m") is None
    saved.path().unlink(); saved.put(STATE, QUESTIONS, "m", RESPONSE); monkeypatch.setattr(saved, "WAIT", .01)
    held = sqlite3.connect(saved.path()); held.execute("BEGIN IMMEDIATE")
    try:
        saved.put({"description": "another"}, QUESTIONS, "m", RESPONSE)
        assert saved.get(STATE, QUESTIONS, "m") == RESPONSE                    # reading goes on beside a writer
    finally:
        held.close()
    assert saved.get({"description": "another"}, QUESTIONS, "m") is None


def test_the_longest_unused_go_first(monkeypatch):
    monkeypatch.setattr(saved, "MOST", 3); monkeypatch.setattr(saved, "FRESH", 0)
    clock = iter(range(1, 1000)); monkeypatch.setattr(saved.time, "time", lambda: next(clock))
    for text in "abc": saved.put({"description": text}, QUESTIONS, "m", RESPONSE)
    assert saved.get({"description": "a"}, QUESTIONS, "m")
    saved.put({"description": "d"}, QUESTIONS, "m", RESPONSE)
    assert [bool(saved.get({"description": t}, QUESTIONS, "m")) for t in "abcd"] == [True, False, True, True]


def test_many_at_once():
    wrong = []
    def work(n):
        state = {"description": f"creature {n % 5}"}
        for _ in range(10):
            saved.put(state, QUESTIONS, "m", RESPONSE)
            got = saved.get(state, QUESTIONS, "m")
            if got not in (None, RESPONSE): wrong.append(got)
    threads = [threading.Thread(target=work, args=(n,)) for n in range(12)]
    for t in threads: t.start()
    for t in threads: t.join()
    assert not wrong and saved.get({"description": "creature 1"}, QUESTIONS, "m") == RESPONSE


class Client:
    """In place of TypeSafe's client, under the real engine: the stub's answers."""
    asked = 0

    def __init__(self, **kwargs): pass

    async def system_one(self, payload, questions, model, **kwargs):
        Client.asked += 1
        spec = {"id": "x", "state": payload, "questions": {k: q.model_dump(mode="json", exclude_none=True) for k, q in questions.items()}}
        raw = (await Jev().evaluate(spec, model))["response"]
        answer = SimpleNamespace(json=lambda: raw)
        return SimpleNamespace(raw_http_response=answer, model_dump=lambda mode: raw)

    async def aclose(self): pass


@pytest.fixture
def site(monkeypatch, tmp_path):
    monkeypatch.setattr(hosted, "ON", True); monkeypatch.setattr(visitors, "PUBLIC", True); monkeypatch.setattr(hosted, "MONEY", tmp_path / "money.sqlite3")
    monkeypatch.setattr(core, "AsyncTypeSafeClient", Client); monkeypatch.setattr(forge, "folder", lambda run: tmp_path / run)
    monkeypatch.setattr("backend.runtime_settings.get_api_key", lambda: "test-only")
    money.start(); Jev.says = {}; Client.asked = 0


def test_the_examples_are_made_once(site, monkeypatch):
    many = ["Monday morning", "A horse with antlers.", *(f"creature number {n}" for n in range(16))]     # more than one visitor's day
    monkeypatch.setattr(saved, "examples", lambda: many)
    told = []
    assert saved.prepare(say=told.append) == 0 and Client.asked == 0 and "18 not saved" in told[0]
    assert saved.prepare(yes=True, say=told.append) == 0 and Client.asked > 0, told
    assert saved.known("monday  morning.") and saved.known("A horse with antlers")
    before = Client.asked
    assert saved.prepare(yes=True, say=told.append) == 0 and Client.asked == before and "0 not saved" in told[-1]


def test_preparing_stops_when_nothing_is_kept(site, monkeypatch):
    monkeypatch.setattr(saved, "put", lambda *a: None)
    told = []
    assert saved.prepare(yes=True, say=told.append) == 1 and "Stopped at 1" in told[-1] and "not saved" in told[-1]


def test_the_examples_are_read_from_the_page():
    assert len(saved.examples()) == 36 and saved.examples()[0] == "a parking ticket that feels a little guilty" and "half zebra, half lobster" in saved.examples()
