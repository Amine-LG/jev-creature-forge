"""The runs that a hosted site keeps: everything that is needed to look into one, for so many days, and nothing about who it was."""
import json
import re
import sqlite3
import time
from contextlib import closing

import httpx

from tests.test_hosted import Person, site  # noqa: F401


def runs(s) -> list[dict]:
    time.sleep(.3); return [json.loads(line) for line in s.owner("backend.runs", "list").splitlines()]


def test_what_is_kept_of_a_run(site):  # noqa: F811
    s = site(FORGE_KEEP_DAYS=30); a, b = Person(s, "203.0.113.5"), Person(s, "203.0.113.5"); assert a.info()["keep_days"] == 30
    a.check(); b.check(); made = a.make("a wolf 😀 with a teapot"); assert made["type"] == "done"
    edit = json.loads(a.post("/api/edit", prompt="a wolf", instruction="make it blue", genome=made["genome"], history=[]).text.strip().split("\n")[-1]); b.make("an owl")
    first, second, third = runs(s); assert edit["type"] == "done"
    assert (first["words"], first["result"], first["change"], first["code"]) == ("a wolf 😀 with a teapot", "done", 0, None) and first["calls"] >= 2 and first["usd"] > 0 and first["ms"] > 0 and first["name"]
    assert (second["words"], second["about"], second["change"]) == ("make it blue", "a wolf", 1) and first["who"] == second["who"] != third["who"]
    whole = json.loads(s.owner("backend.runs", "show", str(first["id"]))); assert whole["done"]["genome"] == made["genome"] and whole["done"]["raw"] and whole["done"]["phenotype"]
    file = (s.folder / "runs.sqlite3").read_bytes(); cookie = a.http.cookies["forge_visitor"].split(".")[0]
    assert b"203.0.113" not in file and cookie.encode() not in file and cookie not in json.dumps(whole) and "wolf" not in s.said.read_text()
    assert s.owner("backend.runs", "forget", str(first["id"])).strip() == "Deleted." and b"teapot" not in (s.folder / "runs.sqlite3").read_bytes() and len(runs(s)) == 2
    with closing(sqlite3.connect(s.folder / "runs.sqlite3")) as db, db: db.execute("UPDATE runs SET at='2020-01-01T00:00:00Z' WHERE id=?", (second["id"],))
    s.kill(); s.up(); time.sleep(.7)                             # nobody came by: the site itself deletes what is too old
    with closing(sqlite3.connect(s.folder / "runs.sqlite3")) as db: assert [r[0] for r in db.execute("SELECT id FROM runs")] == [third["id"]]
    s.kill(); s.env["FORGE_KEEP_DAYS"] = "0"; s.up(); time.sleep(.7)      # switched off: nothing stays
    with closing(sqlite3.connect(s.folder / "runs.sqlite3")) as db: assert not db.execute("SELECT id FROM runs").fetchall()


def test_nothing_is_kept_unless_it_is_switched_on(site):  # noqa: F811
    s = site(); a = Person(s, "203.0.113.5"); a.check(); assert a.make("a wolf")["type"] == "done" and a.info()["keep_days"] == 0; time.sleep(.3)
    assert not (s.folder / "runs.sqlite3").exists() and b"a wolf" not in b"".join(f.read_bytes() for f in s.folder.rglob("*") if f.is_file())


def test_a_run_that_fails_or_is_left_says_why(site):  # noqa: F811
    s = site(FORGE_KEEP_DAYS=30, PRETEND_BAD="1"); a = Person(s, "203.0.113.5"); a.check(); assert a.make("a wolf")["code"] == "jev_down"
    kept, = runs(s); assert (kept["result"], kept["words"]) == ("failed", "a wolf") and kept["code"].startswith("jev_") and "JevRequestError at" in kept["detail"]
    s.kill(); s.env |= {"PRETEND_BAD": "0", "PRETEND_SLOW": "1"}; s.up(); a = Person(s, "203.0.113.5"); a.check()
    with a.http.stream("POST", "/api/generate", json={"prompt": "a heron"}) as reply: next(reply.iter_lines())
    time.sleep(1.5); assert [(r["words"], r["result"]) for r in runs(s)][1:] == [("a heron", "stopped")]


def test_a_record_that_cannot_be_written_costs_nobody_the_creature(site):  # noqa: F811
    s = site(FORGE_KEEP_DAYS=30); (s.folder / "runs.sqlite3").write_bytes(b"this is no database, " * 200); a = Person(s, "203.0.113.5"); a.check()
    assert a.make("a wolf")["type"] == "done" and a.make("an owl")["type"] == "done"; time.sleep(.3); said = s.said.read_text()
    assert "A run could not be written down" in said and not re.search("wolf|owl", said)


def test_a_run_that_never_began_is_there_too_and_the_file_stays_small(site):  # noqa: F811
    s = site(FORGE_KEEP_DAYS=30, FORGE_KEEP_MB=1, FORGE_AT_ONCE=1, PRETEND_SLOW="1", PRETEND_DAMAGED="1"); a, b = Person(s, "203.0.113.5"), Person(s, "203.0.113.9"); a.check(); b.check()
    with a.http.stream("POST", "/api/generate", json={"prompt": "a heron"}) as reply: next(reply.iter_lines()); assert b.make("an owl")["status"] == 503
    bad = b.post("/api/edit", prompt="an owl", instruction="make it blue", genome={"leg_count": "two"}, history=[]); time.sleep(1.2); kept = {r["words"]: (r["result"], r["code"]) for r in runs(s)}
    assert kept["an owl"] == ("failed", "site_full") and bad.status_code == 422 and kept["make it blue"] == ("failed", "damaged")
    with closing(sqlite3.connect(s.folder / "runs.sqlite3")) as db, db: db.executemany("INSERT INTO runs(at, words, whole) VALUES('2099-01-01T00:00:00Z', ?, zeroblob(700000))", [("older",), ("newer",)])
    s.kill(); s.up(); time.sleep(.7); assert [r["words"] for r in runs(s)] == ["newer"]
