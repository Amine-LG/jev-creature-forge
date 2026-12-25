"""The runs of the hosted site, kept for some days so that an odd creature or a failure can be looked into: what was typed, what
came out, Jev's answers, the time, the price and any error. Off unless FORGE_KEEP_DAYS is set, and the page says so whenever it is on
(static/ui/hosted.js). No name, no internet address and no cookie: only a scrambled number that tells which runs belong to one browser.

A record never costs a visitor the creature: whatever goes wrong here is written to the log, without words, and that is all.

    python -m backend.runs list [AFTER]     one line of JSON for each run, the oldest first, those after number AFTER
    python -m backend.runs show NUMBER      everything about one run
    python -m backend.runs forget NUMBER    deletes one run now
"""
from __future__ import annotations

import asyncio
import json
import sqlite3
import sys
import zlib
from contextlib import closing
from datetime import datetime, timedelta, timezone

from . import about, config, door, hosted, quiet

DAYS = hosted.KEEP_DAYS
MOST = hosted.number("FORGE_KEEP_MB", 300) * 1_000_000   # bytes for all runs together, on the disk that the money ledger needs too; the oldest go first
BIGGEST = 1_000_000                                      # packed bytes of one run; a bigger one is kept without its answers
EVERY = 3600                                             # seconds between two looks for runs that are too old
SHORT = ("id", "at", "who", "change", "words", "about", "part", "result", "code", "detail", "name", "ms", "calls", "usd", "version")
now = lambda: datetime.now(timezone.utc)
stamp = lambda when: when.strftime("%Y-%m-%dT%H:%M:%SZ")
clean = lambda text: None if text is None else str(text).encode("utf-8", "replace").decode()      # half a sign cannot be stored


def path(): return config.DATA / "runs.sqlite3"


def _open(make: bool = True) -> sqlite3.Connection:
    if not make and not path().exists(): raise SystemExit("No runs are kept here yet.")
    db = sqlite3.connect(path(), timeout=2)
    try:
        db.execute("PRAGMA secure_delete=ON")            # what is deleted is overwritten too
        db.execute("""CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, who TEXT, change INTEGER, words TEXT, about TEXT, part TEXT,
                      result TEXT, code TEXT, detail TEXT, name TEXT, ms INTEGER, calls INTEGER, usd REAL, version TEXT, whole BLOB)""")
    except BaseException: db.close(); raise
    return db


def _old(db: sqlite3.Connection) -> None:
    db.execute("DELETE FROM runs WHERE at < ?", (stamp(now() - timedelta(days=DAYS)),))
    db.execute("DELETE FROM runs WHERE id <= (SELECT max(id) FROM (SELECT id, sum(coalesce(length(whole), 0) + 4000) OVER (ORDER BY id DESC) AS size FROM runs) WHERE size > ?)", (MOST,))


def sweep() -> None:
    """Deletes what is too old. With FORGE_KEEP_DAYS back at 0 nothing may stay at all."""
    if not hosted.ON or not path().exists(): return
    try:
        with closing(_open()) as db, db: _old(db) if DAYS else db.execute("DELETE FROM runs")
    except (sqlite3.Error, OSError) as error: quiet.log.error("Old runs could not be deleted: %s", quiet.places(error))


async def sweeping() -> None:
    while True: await asyncio.to_thread(sweep); await asyncio.sleep(EVERY)


class Run:
    """One run while it goes on. `note` sees every event, `end` writes it down."""
    def __init__(self, visitor: str, words: str, about: str | None = None, part: str | None = None):
        self.began, self.visitor, self.words, self.about, self.part = now(), visitor, words, about, part
        self.result, self.code, self.detail, self.done, self.rounds = "stopped", None, None, {}, []

    def note(self, event: dict) -> None:
        if event["type"] == "done": self.result, self.done = "done", {k: v for k, v in event.items() if k != "budget_after"}
        elif event["type"] == "decisions": self.rounds.append({k: v for k, v in event.items() if k != "type"})

    def failed(self, code: str, error: BaseException | None = None, refused: bool = False) -> None:
        self.result, self.code, self.detail = "refused" if refused else "failed", code, quiet.places(error) if error else None

    async def turned_away(self, code: str, error: BaseException | None = None) -> None:
        """It never began: the site was full, or the creature that was sent cannot be opened."""
        self.failed(code, error); await asyncio.to_thread(self.end, 0, 0.0)

    def end(self, calls: int, usd: float) -> None:
        try:
            whole = {"done": self.done} if self.done else {"rounds": self.rounds}
            packed = zlib.compress(json.dumps(whole).encode()); name = ((self.done.get("genome") or {}).get("card") or {}).get("name") or (self.done.get("phenotype") or {}).get("name")
            row = (stamp(self.began), door.scrambled("runs", self.visitor)[:12], self.about is not None, clean(self.words), clean(self.about), self.part, self.result, self.code, self.detail, clean(name),
                   round((now() - self.began).total_seconds() * 1000), calls, usd, about.VERSION, packed if len(packed) <= BIGGEST else None)
            with closing(_open()) as db, db:
                db.execute("INSERT INTO runs(at, who, change, words, about, part, result, code, detail, name, ms, calls, usd, version, whole) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", row); _old(db)
        except Exception as error: quiet.log.error("A run could not be written down: %s", quiet.places(error))


def rows(after: int = 0) -> list[dict]:
    with closing(_open(False)) as db: return [dict(zip(SHORT, r)) for r in db.execute(f"SELECT {', '.join(SHORT)} FROM runs WHERE id > ? AND at >= ? ORDER BY id", (after, stamp(now() - timedelta(days=DAYS))))]


def show(number: int) -> dict:
    with closing(_open(False)) as db: row = db.execute(f"SELECT {', '.join(SHORT)}, whole FROM runs WHERE id=?", (number,)).fetchone()
    if not row: raise SystemExit(f"There is no run {number}.")
    return {**dict(zip(SHORT, row)), **(json.loads(zlib.decompress(row[-1])) if row[-1] else {})}


if __name__ == "__main__":
    what, more = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("", [])
    if len(more) > 1 or not all(m.isdecimal() for m in more) or what not in {"list", "show", "forget"} or what != "list" and not more: raise SystemExit("python -m backend.runs list [AFTER] | show NUMBER | forget NUMBER")
    if what == "list": [print(json.dumps(r, ensure_ascii=False)) for r in rows(int(more[0]) if more else 0)]
    elif what == "show": print(json.dumps(show(int(more[0])), ensure_ascii=False))
    else:
        with closing(_open(False)) as db, db: gone = db.execute("DELETE FROM runs WHERE id=?", (int(more[0]),)).rowcount
        print("Deleted." if gone else "There is no such run.")
