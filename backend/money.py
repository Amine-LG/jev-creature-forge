"""The money of the hosted site: no question reaches Jev unless its highest possible price still fits the limits.

One rule: what is settled plus what is reserved never passes the limit. Before each single attempt the highest price a
request can have is written to disk; only then is Jev asked. The answer brings the real price, which takes its place, once.
Whatever ends without a price (a crash, a timeout, a visitor who leaves) stays written down at the highest price.

If the ledger is missing, damaged or cannot be written, nothing is asked. A new one is made only by hand, because a lost
ledger that made itself again would hand out the whole budget a second time:

    python -m backend.money start          once, for a new site; only invited people may create there until "public"
    python -m backend.money show           who may create, what is spent and left
    python -m backend.money off | on       Jev off or on, at once, without a restart
    python -m backend.money private        only people with a new invite link may create; the old link stops working
    python -m backend.money public         everybody may create
    python -m backend.money limits [D T]   the dollars a day and in all: shown, or set lower than the server's settings
    python -m backend.money check          one smallest question to Jev, to see that the key works
    python -m backend.money fresh          a new budget from zero, with Jev off; a copy of the old ledger stays beside it

Amounts are whole billionths of a dollar, so nothing is lost to rounding. One server, or several processes on one machine that
share the file: each reservation is one exclusive transaction. Not for a network disk."""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import sys
import tempfile
import time
from contextlib import closing
from datetime import datetime, timedelta, timezone

from jev_lab.core import BudgetExceeded, SemanticEngine

from . import door, hosted, price, quiet, visitors
from .config import MODEL
from .runtime_settings import get_api_key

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
        db.execute("BEGIN IMMEDIATE"); db.execute("DELETE FROM calls"); db.execute("DELETE FROM asks"); db.execute("DELETE FROM facts WHERE name='made'"); db.execute("UPDATE facts SET value=datetime('now') WHERE name='started'"); db.execute("COMMIT")


def spent(db: sqlite3.Connection, day: str | None = None) -> int:
    where, what = ("WHERE day=?", (day,)) if day else ("", ())
    return db.execute(f"SELECT coalesce(sum(coalesce(settled, reserved)), 0) FROM calls {where}", what).fetchone()[0]


def asked(db: sqlite3.Connection, day: str, column: str, who: str) -> int:
    return db.execute(f"SELECT count(*) FROM asks WHERE day=? AND {column}=? AND excused=0", (day, who)).fetchone()[0]


def spent_by(db: sqlite3.Connection, day: str, address: str) -> int:
    """What one connection has cost today: the real prices, and the highest one for each call that has no answer yet."""
    return db.execute("SELECT coalesce(sum(coalesce(calls.settled, calls.reserved)), 0) FROM calls JOIN asks ON asks.run=calls.run WHERE calls.day=? AND asks.address=?", (day, address)).fetchone()[0]


def cost_of(run: str | None) -> tuple[int, float]:
    """The calls of one run and what they cost, in dollars."""
    try:
        with closing(ledger()) as db: calls, paid = db.execute("SELECT count(*), coalesce(sum(coalesce(settled, reserved)), 0) FROM calls WHERE run=?", (run,)).fetchone(); return calls, paid / NANO
    except (sqlite3.Error, OSError): return 0, 0.0


def fact(db: sqlite3.Connection, name: str) -> str | None:
    row = db.execute("SELECT value FROM facts WHERE name=?", (name,)).fetchone()
    return row[0] if row else None


def made(db: sqlite3.Connection) -> dict:
    """Finished creatures and finished changes, [creatures, changes]: today, in all, and since which day they are counted."""
    day = now().date().isoformat(); none = {"since": day, "day": day, "today": [0, 0], "all": [0, 0]}
    try: old = json.loads(fact(db, "made") or "null"); old = {"since": str(old["since"]), "day": str(old["day"]), "today": [int(n) for n in old["today"]][:2], "all": [int(n) for n in old["all"]][:2]}
    except (KeyError, TypeError, ValueError): return none
    return old if old["day"] == day else {**old, "day": day, "today": [0, 0]}


def keep(db: sqlite3.Connection, **facts: str | None) -> None:
    """Writes facts down, all of them or none. None takes one away."""
    db.execute("BEGIN IMMEDIATE")
    for name, value in facts.items():
        if value is None: db.execute("DELETE FROM facts WHERE name=?", (name,))
        else: db.execute("INSERT OR REPLACE INTO facts VALUES(?,?)", (name, value))
    db.execute("COMMIT")


def effective(db: sqlite3.Connection) -> list[float]:
    """The dollars a day and in all. The server's settings are the ceilings; what the ledger says can only lower them."""
    out = []
    for name, ceiling in (("day_usd", hosted.DAY_USD), ("total_usd", hosted.TOTAL_USD)):
        try: kept = float(ceiling if (said := fact(db, name)) is None else said)
        except ValueError: kept = 0.0
        out.append(min(ceiling, kept) if kept >= 0 else 0.0)        # anything that is no amount counts as nothing
    return out


def not_invited(db: sqlite3.Connection, visitor: str, invites: tuple) -> bool:
    """Private unless the ledger says public. Then only who holds the proof of the link that works now."""
    if fact(db, "mode") == "public": return False
    stored = fact(db, "invite")
    return not (stored and door.holds(visitor, invites, stored))


def is_off(db: sqlite3.Connection) -> bool: return fact(db, "off") != "0"


def no_money(db: sqlite3.Connection, day: str, calls: int) -> str | None:
    day_usd, total_usd = effective(db)
    if spent(db) + calls * MOST > nano(total_usd): return "total_budget"
    if spent(db, day) + calls * MOST > nano(day_usd): return "day_budget"


def closed(db: sqlite3.Connection, day: str, visitor: str, address: str, invites: tuple = (), owner: bool = False) -> str | None:
    """Why this visitor cannot begin a creature now, or None. The site first: a visitor's own limit matters only while the site can ask."""
    if not owner and not_invited(db, visitor, invites): return "opens_soon"
    if is_off(db): return "jev_off"
    if clock() < trouble["until"]: return "jev_down"
    if why := no_money(db, day, ROOM): return why
    if owner: return None
    if asked(db, day, "visitor", visitor) >= hosted.PER_VISITOR: return "visitor_limit"
    if asked(db, day, "address", address) >= hosted.PER_ADDRESS or spent_by(db, day, address) + ROOM * MOST > nano(hosted.ADDRESS_USD): return "address_limit"


class Purse:
    """What one visitor may spend. Takes the place of the ledger in jev_lab/core.py, which calls reserve() before each attempt.
    invites: what the visitor's cookies say about an invitation. owner: the owner's own work, not held back by the mode or by the limits for one visitor."""
    excused = 0                                                  # whether what it asks is left out of the visitor counts
    refused = False                                              # Jev was there and would not read what this visitor sent

    def __init__(self, visitor: str, address: str, invites: tuple = (), owner: bool = False): self.visitor, self.address, self.invites, self.owner = visitor, address, invites, owner

    def why_not(self, db: sqlite3.Connection, day: str, began: object) -> str | None:
        """A creature that has begun has the counts of the visitor behind it, the invitation and the money not."""
        if not began: return closed(db, day, self.visitor, self.address, self.invites, self.owner)
        if not self.owner and not_invited(db, self.visitor, self.invites): return "opens_soon"
        if not self.owner and spent_by(db, day, self.address) + MOST > nano(hosted.ADDRESS_USD): return "address_limit"
        return "jev_off" if is_off(db) else no_money(db, day, 1)

    def reserve(self, run: str, cap: int) -> int:
        """Writes the highest price down and gives the number of this attempt. Any doubt is a no."""
        try:
            with closing(ledger()) as db:
                db.execute("BEGIN IMMEDIATE")
                try:
                    day = now().date().isoformat(); began = db.execute("SELECT 1 FROM asks WHERE run=?", (run,)).fetchone()
                    if db.execute("SELECT count(*) FROM calls WHERE run=?", (run,)).fetchone()[0] >= cap: raise BudgetExceeded("Per-run attempt cap reached")
                    why = self.why_not(db, day, began)
                    if why: raise Refused(why)
                    if not began:
                        db.execute("DELETE FROM asks WHERE day < ?", ((now() - timedelta(days=2)).date().isoformat(),))
                        db.execute("INSERT INTO asks(run, day, visitor, address, excused) VALUES(?,?,?,?,?)", (run, day, self.visitor, self.address, self.excused))
                    ticket = db.execute("INSERT INTO calls(run, day, rate, reserved) VALUES(?,?,?,?)", (run, day, rate(), MOST)).lastrowid
                    db.execute("COMMIT"); return ticket
                except BaseException:
                    if db.in_transaction: db.execute("ROLLBACK")
                    raise
        except (sqlite3.Error, OSError) as error:
            quiet.log.error("The money ledger cannot be used, so Jev is not asked: %s", quiet.places(error)); raise Refused("jev_down") from None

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

    def failed(self, ticket: int, status: object = None) -> None:
        """An attempt without an answer. It stays paid at the highest price; several in a row, and Jev is left alone for a while.
        A key that TypeSafe refuses switches Jev off for everybody until the owner says "on". A question that it refuses says something
        about that question only: nobody else is stopped, and who sent it is not excused."""
        if status in {400, 413, 422}: self.refused = True; return
        trouble["failures"] += 1
        if trouble["failures"] >= PAUSE_AFTER: trouble.update(failures=PAUSE_AFTER - 1, until=clock() + PAUSE)      # after the pause one more is enough for the next: each costs the highest price
        if status not in {401, 403}: return
        try:
            with closing(ledger()) as db: keep(db, off="1", off_why="key")
            quiet.log.error("TypeSafe refused the key. Jev is switched off.")
        except (sqlite3.Error, OSError) as error: quiet.log.error("The key was refused, and Jev could not be switched off: %s", quiet.places(error))

    def excuse(self, run: str) -> None:
        """A creature that Jev never answered does not count for the visitor. The money stays written down."""
        if self.refused: return
        try:
            with closing(ledger()) as db: db.execute("UPDATE asks SET excused=1 WHERE run=? AND NOT EXISTS(SELECT 1 FROM calls WHERE run=? AND settled IS NOT NULL)", (run, run))
        except (sqlite3.Error, OSError): pass

    def finished(self, change: bool) -> None:
        """One more creature or change is done, for the owner's statistics: two numbers for today and two in all, nothing about who. They stand among the facts, which every version can read."""
        try:
            with closing(ledger()) as db:
                db.execute("BEGIN IMMEDIATE"); all_ = made(db); all_["today"][change] += 1; all_["all"][change] += 1
                db.execute("INSERT OR REPLACE INTO facts VALUES('made', ?)", (json.dumps(all_),)); db.execute("COMMIT")
        except (sqlite3.Error, OSError): pass                       # a number for the owner never costs a visitor the creature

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
                day = now().date().isoformat(); why = closed(db, day, self.visitor, self.address, self.invites, self.owner)
                left = min(hosted.PER_VISITOR - asked(db, day, "visitor", self.visitor), hosted.PER_ADDRESS - asked(db, day, "address", self.address))
        except (sqlite3.Error, OSError): why, left = "jev_down", 0
        return {"left": 0 if why == "address_limit" else max(0, left), "per_day": hosted.PER_VISITOR, "why": why, "back_at": midnight() if why in hosted.REFILLS else None}


def gate(visitor: str, invites: tuple) -> str | None:
    """Asked before anything is spent, counted or checked for a visitor: a code of hosted.SAYS, or None."""
    try:
        with closing(ledger()) as db: return "opens_soon" if not_invited(db, visitor, invites) else None
    except (sqlite3.Error, OSError) as error:
        quiet.log.error("The money ledger cannot be used, so Jev is not asked: %s", quiet.places(error)); return "jev_down"


hashed = lambda secret: hashlib.sha256(secret.encode("utf-8", "replace")).hexdigest()


def invitation(secret: str) -> str | None:
    """What is kept of the invite link that works now, if this is its secret."""
    with closing(ledger()) as db: stored = fact(db, "invite")
    return stored if stored and hmac.compare_digest(hashed(secret), stored) else None


def private(keep_link: bool = False) -> str:
    """Only invited people from now on. The link is printed here, once, and only its hash is kept."""
    if not visitors.HOSTS: raise SystemExit("FORGE_HOSTS is not set, so there is no address for the link. Nothing was changed.")
    with closing(ledger()) as db:
        if keep_link and fact(db, "mode") != "public" and fact(db, "invite"): return "The invite link stays as it is."
        secret = secrets.token_urlsafe(24); keep(db, mode="private", invite=hashed(secret))
    return f"Invite link (shown once): https://{visitors.HOSTS[0]}/#invite={secret}"


def public() -> None:
    with closing(ledger()) as db: keep(db, mode="public", invite=None)


def dollars(amount: float) -> str: return f"${amount:.2f}" if round(amount, 2) == amount else f"${amount:.6f}".rstrip("0")


def limits(*wanted: str) -> str:
    """Shows the two limits, or lowers them (and raises them again, never above the server's settings)."""
    with closing(ledger()) as db:
        if wanted:
            if len(wanted) != 2 or not all(re.fullmatch(r"[0-9]{1,6}(\.[0-9]{1,6})?", w) for w in wanted):
                raise SystemExit("Give two plain numbers of dollars, for a day and in all, such as: limits 0.50 3.90. Nothing was changed.")
            for value, ceiling, what in zip(wanted, (hosted.DAY_USD, hosted.TOTAL_USD), ("a day", "in all")):
                if float(value) > ceiling: raise SystemExit(f"${value} {what} is more than the server allows ({dollars(ceiling)}). Nothing was changed.")
            keep(db, day_usd=wanted[0], total_usd=wanted[1])
        day_usd, total_usd = effective(db)
    return f"A day: {dollars(day_usd)} (the server allows at most {dollars(hosted.DAY_USD)}).\nIn all: {dollars(total_usd)} (the server allows at most {dollars(hosted.TOTAL_USD)})."


def switch(on: bool) -> None:
    with closing(ledger()) as db: keep(db, **({"off": "0", "off_why": None} if on else {"off": "1"}))


def show() -> str:
    with closing(ledger()) as db:
        day = now().date().isoformat(); usd = lambda n: f"${n / NANO:.4f}"
        calls, waiting = db.execute("SELECT count(*), sum(settled IS NULL) FROM calls").fetchone(); begun, people, lines = db.execute("SELECT count(*), count(DISTINCT visitor), count(DISTINCT address) FROM asks WHERE day=? AND excused=0", (day,)).fetchone()
        state = "on" if not is_off(db) else "OFF (TypeSafe refused the key)" if fact(db, "off_why") == "key" else "OFF"
        day_usd, total_usd = effective(db); count = made(db); many = lambda n: f"{n[0]} new creature{'s' * (n[0] != 1)} and {n[1]} change{'s' * (n[1] != 1)}"
        money_line = lambda used, limit: f"{usd(used)} of {dollars(limit)}, {usd(max(0, nano(limit) - used))} left."
        return "\n".join([f"Creating: {state}",
                          f"Who may create: {'everybody' if fact(db, 'mode') == 'public' else 'only people with the invite link'}",
                          f"Key: {'there' if visitors.paid_for() else 'none'}",
                          f"Today ({day}, UTC): {money_line(spent(db, day), day_usd)}",
                          f"In all: {money_line(spent(db), total_usd)}",
                          f"Finished today: {many(count['today'])}. In all since {count['since']}: {many(count['all'])}.",
                          f"Begun today: {begun} by {people} visitors on {lines} internet connections. Calls to Jev in all: {calls}, {waiting or 0} without an answer, counted at the highest price ({usd(MOST)} each)."])


# --- the one call that shows whether the key works ----------------------------------------------------------------------

QUESTION = {"id": "key-check", "group": "key-check", "state": {"word": "yes"}, "questions": {"yes": {"type": "noul", "instructions": "Is the word yes?"}}}


class KeyCheck(Purse):
    """For the owner's test call: only the money holds it back, so that it works before Jev is switched on. It is never
    answered from what was saved, and it counts for no visitor."""
    excused = 1
    def why_not(self, db: sqlite3.Connection, day: str, began: object) -> str | None: return no_money(db, day, 1)
    def recall(self, state: dict, questions: dict, model: str) -> None: return None
    def remember(self, state: dict, questions: dict, model: str, response: dict) -> None: pass


async def ask_once(run: str, key: str, folder: str) -> dict:
    engine = SemanticEngine(ledger=KeyCheck("owner", "owner", owner=True), run_id=run, cap=2, output=folder, api_key=key)          # 2: one retry, as for every question
    try: return await engine.evaluate(QUESTION, MODEL)
    finally: await engine.close()


def check() -> tuple[int, str]:
    """0: the key works. 2: TypeSafe refused it. 3: nothing is known. Never a word of the key or of the error."""
    if not visitors.paid_for(): return 3, "There is no key, so nothing was asked. Creating stays off."
    run = f"key-check-{secrets.token_hex(8)}"
    try:
        with tempfile.TemporaryDirectory(prefix="key-check-", dir=hosted.MONEY.parent) as folder: row = asyncio.run(ask_once(run, get_api_key(), folder))      # its receipt goes with the folder
    except Refused as no:
        if no.code in {"day_budget", "total_budget"}: return 3, "The budget is used up, so nothing was asked."
        row = {}
    except Exception: row = {}
    if row.get("http_status") in {401, 403}: return 2, "TypeSafe refused the key. Creating stays off."
    if row.get("status") != "ok": return 3, "Jev could not be reached."
    with closing(ledger()) as db: keep(db, off_why=None)          # an earlier key that was refused no longer says anything
    return 0, "The key works."


if __name__ == "__main__":
    what, more = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ("", [])
    try:
        if what == "limits": print(limits(*more))
        elif what == "private" and more in ([], ["--keep"]): print(private(bool(more)))
        elif what == "check" and not more:
            code, said = check(); print(said); raise SystemExit(code)
        elif what in {"start", "show", "on", "off", "fresh", "public"} and not more:
            if what == "start": start()
            elif what == "fresh": fresh()
            elif what == "public": public()
            elif what != "show": switch(what == "on")
            print(show())
        else: raise SystemExit("python -m backend.money start | show | off | on | private | public | limits [DAY TOTAL] | check | fresh")
    except (sqlite3.Error, OSError) as error: raise SystemExit(f"The ledger cannot be used ({type(error).__name__}). Jev is not asked while this is so.") from None
