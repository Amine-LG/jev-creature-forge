"""The money of the hosted site: no question reaches Jev unless its highest possible price still fits the limits.

One rule: what is settled plus what is reserved never passes the limit. Before each single attempt the highest price a
request can have is written to disk; only then is Jev asked. The answer brings the real price, which takes its place, once.
Whatever ends without a price (a crash, a timeout, a visitor who leaves) stays written down at the highest price.

If the ledger is missing, damaged or cannot be written, nothing is asked. A new one is made only by hand, because a lost
ledger that made itself again would hand out the whole budget a second time:

    python -m backend.money start         once, for a new site
    python -m backend.money show          what is spent and left
    python -m backend.money off | on      Jev off or on, at once, without a restart
    python -m backend.money fresh         a new budget from zero, with Jev off; a copy of the old ledger stays beside it

Amounts are whole billionths of a dollar, so nothing is lost to rounding. One server, or several processes on one machine that
share the file: each reservation is one exclusive transaction. Not for a network disk."""
from __future__ import annotations

import sqlite3
import sys
import time
from contextlib import closing
from datetime import datetime, timedelta, timezone

from jev_lab.core import BudgetExceeded

from . import hosted, price, quiet
from .config import MODEL

NANO = 1_000_000_000
MOST_TOKENS = 64_000                                             # TypeSafe refuses a longer request
ROOM = 6                                                         # a creature begins only when this many calls still fit: nobody loses one half way
PAUSE_AFTER, PAUSE = 4, 60                                       # so many failures in a row, and Jev is left alone for so many seconds
nano = lambda usd: int(round(usd * NANO))
rate = lambda when=None: nano(price.per_million(MODEL, when) / 1_000_000)     # for one token
MOST = MOST_TOKENS * max(nano(p / 1_000_000) for p in price.PRICES[MODEL].values())     # at the highest price that is known, also before its date
now = lambda: datetime.now(timezone.utc)
clock = time.monotonic
trouble = {"failures": 0, "until": 0.0}                          # of this process only


class Refused(BudgetExceeded):
    """No question to Jev, and why: a code of hosted.SAYS."""
    def __init__(self, code: str): self.code = code; super().__init__(hosted.says(code))
    def told(self) -> dict: return {"code": self.code, "back_at": midnight() if self.code in hosted.REFILLS else None}


def midnight() -> str: return (now() + timedelta(days=1)).strftime("%Y-%m-%dT00:00:00Z")


def ledger() -> sqlite3.Connection:
    """The ledger that is there. Never makes one."""
    db = sqlite3.connect(hosted.MONEY.resolve().as_uri() + "?mode=rw", uri=True, timeout=5, isolation_level=None)
    try:
        db.execute("PRAGMA synchronous=EXTRA")                   # on the disk before the call, also when the power goes
        if not db.execute("SELECT value FROM facts WHERE name='started'").fetchone(): raise sqlite3.DatabaseError("not a ledger")
        return db
    except BaseException: db.close(); raise


def start() -> None:
    if hosted.MONEY.exists(): raise SystemExit("There is a ledger already. It stays.")
    hosted.MONEY.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(hosted.MONEY)) as db, db:
        db.executescript("""BEGIN;
            CREATE TABLE facts(name TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE asks(run TEXT PRIMARY KEY, day TEXT NOT NULL, visitor TEXT NOT NULL, address TEXT NOT NULL, excused INTEGER NOT NULL DEFAULT 0);
            CREATE TABLE calls(id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL, day TEXT NOT NULL, rate INTEGER NOT NULL, reserved INTEGER NOT NULL CHECK(reserved > 0), settled INTEGER CHECK(settled >= 0));
            CREATE INDEX calls_day ON calls(day); CREATE INDEX calls_run ON calls(run); CREATE INDEX asks_day ON asks(day);
            INSERT INTO facts VALUES('off', '0'); INSERT INTO facts VALUES('started', datetime('now')); COMMIT;""")


def fresh() -> None:
    """The counts of money and visitors begin again, and Jev stays off until "on". What was there is copied beside it first. The file stays the same one,
    because the server may have it open, and the numbers of the calls go on, so a price that comes late finds nothing instead of a new call."""
    switch(False); aside = hosted.MONEY.with_name(f"money-until-{now():%Y%m%d-%H%M%S-%f}.sqlite3")
    with closing(ledger()) as db:
        db.execute("VACUUM INTO ?", (str(aside),))
        db.execute("BEGIN IMMEDIATE"); db.execute("DELETE FROM calls"); db.execute("DELETE FROM asks"); db.execute("UPDATE facts SET value=datetime('now') WHERE name='started'"); db.execute("COMMIT")


def spent(db: sqlite3.Connection, day: str | None = None) -> int:
    where, what = ("WHERE day=?", (day,)) if day else ("", ())
    return db.execute(f"SELECT coalesce(sum(coalesce(settled, reserved)), 0) FROM calls {where}", what).fetchone()[0]


def asked(db: sqlite3.Connection, day: str, column: str, who: str) -> int:
    return db.execute(f"SELECT count(*) FROM asks WHERE day=? AND {column}=? AND excused=0", (day, who)).fetchone()[0]


def closed(db: sqlite3.Connection, day: str, visitor: str, address: str, calls: int = ROOM) -> str | None:
    """Why this visitor cannot begin a creature now, or None. The site first: a visitor's own limit matters only while the site can ask."""
    if db.execute("SELECT value FROM facts WHERE name='off'").fetchone() != ("0",): return "jev_off"
    if clock() < trouble["until"]: return "jev_down"
    if spent(db) + calls * MOST > nano(hosted.TOTAL_USD): return "total_budget"
    if spent(db, day) + calls * MOST > nano(hosted.DAY_USD): return "day_budget"
    if asked(db, day, "visitor", visitor) >= hosted.PER_VISITOR: return "visitor_limit"
    if asked(db, day, "address", address) >= hosted.PER_ADDRESS: return "address_limit"


class Purse:
    """What one visitor may spend. Takes the place of the ledger in jev_lab/core.py, which calls reserve() before each attempt."""
    def __init__(self, visitor: str, address: str): self.visitor, self.address = visitor, address

    def reserve(self, run: str, cap: int) -> int:
        """Writes the highest price down and gives the number of this attempt. Any doubt is a no."""
        try:
            with closing(ledger()) as db:
                db.execute("BEGIN IMMEDIATE")
                try:
                    day = now().date().isoformat(); began = db.execute("SELECT 1 FROM asks WHERE run=?", (run,)).fetchone()
                    if db.execute("SELECT count(*) FROM calls WHERE run=?", (run,)).fetchone()[0] >= cap: raise BudgetExceeded("Per-run attempt cap reached")
                    why = closed(db, day, self.visitor, self.address) if not began else self.half_way(db, day)
                    if why: raise Refused(why)
                    if not began:
                        db.execute("DELETE FROM asks WHERE day < ?", ((now() - timedelta(days=2)).date().isoformat(),))
                        db.execute("INSERT INTO asks(run, day, visitor, address) VALUES(?,?,?,?)", (run, day, self.visitor, self.address))
                    ticket = db.execute("INSERT INTO calls(run, day, rate, reserved) VALUES(?,?,?,?)", (run, day, rate(), MOST)).lastrowid
                    db.execute("COMMIT"); return ticket
                except BaseException:
                    if db.in_transaction: db.execute("ROLLBACK")
                    raise
        except (sqlite3.Error, OSError) as error:
            quiet.log.error("The money ledger cannot be used, so Jev is not asked: %s", quiet.places(error)); raise Refused("jev_down") from None

    @staticmethod
    def half_way(db: sqlite3.Connection, day: str) -> str | None:
        """A creature that has begun: the visitor's own limits are behind it, the money is not."""
        if db.execute("SELECT value FROM facts WHERE name='off'").fetchone() != ("0",): return "jev_off"
        if spent(db) + MOST > nano(hosted.TOTAL_USD): return "total_budget"
        if spent(db, day) + MOST > nano(hosted.DAY_USD): return "day_budget"

    def settle(self, ticket: int, tokens: object) -> None:
        """The real price instead of the highest, once. Without a believable number the highest stays."""
        trouble.update(failures=0, until=0.0)
        if isinstance(tokens, bool) or not isinstance(tokens, int) or tokens <= 0: return
        try:
            with closing(ledger()) as db:
                db.execute("BEGIN IMMEDIATE"); row = db.execute("SELECT rate, reserved FROM calls WHERE id=? AND settled IS NULL", (ticket,)).fetchone()
                if row:
                    paid = tokens * max(row[0], rate()); db.execute("UPDATE calls SET settled=? WHERE id=?", (paid, ticket))
                    if paid > row[1]: db.execute("UPDATE facts SET value='1' WHERE name='off'"); quiet.log.error("A call cost more than the highest price that was known. Jev is switched off.")
                db.execute("COMMIT")
        except (sqlite3.Error, OSError) as error: quiet.log.error("A price could not be written down, so the highest one stays: %s", quiet.places(error))

    def failed(self, ticket: int) -> None:
        """An attempt without an answer. It stays paid at the highest price; several in a row, and Jev is left alone for a while."""
        trouble["failures"] += 1
        if trouble["failures"] >= PAUSE_AFTER: trouble.update(failures=0, until=clock() + PAUSE)

    def excuse(self, run: str) -> None:
        """A creature that Jev never answered does not count for the visitor. The money stays written down."""
        try:
            with closing(ledger()) as db: db.execute("UPDATE asks SET excused=1 WHERE run=? AND NOT EXISTS(SELECT 1 FROM calls WHERE run=? AND settled IS NOT NULL)", (run, run))
        except (sqlite3.Error, OSError): pass

    def recall(self, state: dict, questions: dict, model: str) -> dict | None:
        """The same question was answered before: no call, no money."""
        from .saved import get
        return get(state, questions, model)

    def remember(self, state: dict, questions: dict, model: str, response: dict) -> None:
        from .saved import put
        put(state, questions, model, response)

    def counts(self, run: str | None = None) -> dict:
        """What the visitor's page may know: the attempts of this creature, nothing about the site's money."""
        try:
            with closing(ledger()) as db: return {"run_reserved": db.execute("SELECT count(*) FROM calls WHERE run=?", (run,)).fetchone()[0]}
        except (sqlite3.Error, OSError): return {"run_reserved": 0}

    def left(self) -> dict:
        """How many creatures and changes this visitor has left today, and why none can be made."""
        try:
            with closing(ledger()) as db:
                day = now().date().isoformat(); why = closed(db, day, self.visitor, self.address)
                left = min(hosted.PER_VISITOR - asked(db, day, "visitor", self.visitor), hosted.PER_ADDRESS - asked(db, day, "address", self.address))
        except (sqlite3.Error, OSError): why, left = "jev_down", 0
        return {"left": max(0, left), "per_day": hosted.PER_VISITOR, "why": why, "back_at": midnight() if why in hosted.REFILLS else None}


def switch(on: bool) -> None:
    with closing(ledger()) as db: db.execute("UPDATE facts SET value=? WHERE name='off'", ("0" if on else "1",))


def show() -> str:
    with closing(ledger()) as db:
        day = now().date().isoformat(); usd = lambda n: f"${n / NANO:.4f}"
        calls, waiting = db.execute("SELECT count(*), sum(settled IS NULL) FROM calls").fetchone(); made, people = db.execute("SELECT count(*), count(DISTINCT visitor) FROM asks WHERE day=? AND excused=0", (day,)).fetchone()
        off = db.execute("SELECT value FROM facts WHERE name='off'").fetchone() != ("0",)
        return "\n".join([f"Jev is {'OFF' if off else 'on'}.", f"Today ({day}, UTC): {usd(spent(db, day))} of ${hosted.DAY_USD:.2f}, {made} creations and changes by {people} visitors.",
                          f"In all: {usd(spent(db))} of ${hosted.TOTAL_USD:.2f}, {calls} calls, {waiting or 0} of them without a price and counted at the highest ({usd(MOST)})."])


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) == 2 else ""
    try:
        if what == "start": start()
        elif what == "fresh": fresh()
        elif what in {"on", "off"}: switch(what == "on")
        elif what != "show": raise SystemExit("python -m backend.money start | show | off | on | fresh")
        print(show())
    except (sqlite3.Error, OSError) as error: raise SystemExit(f"The ledger cannot be used ({type(error).__name__}). Jev is not asked while this is so.") from None
