"""Who pays for a request to Jev, and what is kept of it.

On your own computer there is one person and one key (runtime_settings.py). On a public site (FORGE_PUBLIC=1) every visitor
brings their own key. It arrives with each request, lives in that request only, and is never stored, logged or shared.
Without a key the ready-made creatures work, and everything that asks Jev says that it needs one.

A shared key is prepared and switched off. FORGE_SHARED_PER_DAY=30 lets visitors without a key use the key of the server for
that many creatures and edits a day in all, FORGE_SHARED_PER_VISITOR (5) for each of them.

The hosted site (FORGE_HOSTED=1, hosted.py) takes no key from anybody: the site pays, and money.py keeps the limits.
"""
from __future__ import annotations

import hashlib
import os
import secrets
import shutil
import sqlite3
from contextlib import closing
from contextvars import ContextVar
from datetime import datetime, timezone
from pathlib import Path

from jev_lab.core import BudgetExceeded, BudgetLedger

from . import config, hosted
from .runtime_settings import get_api_key as own_key, normalize_api_key

number = lambda name, default: max(0, int(os.environ.get(name) or default))
PUBLIC = os.environ.get("FORGE_PUBLIC") == "1" or hosted.ON
HOSTS = [h.strip() for h in os.environ.get("FORGE_HOSTS", "").split(",") if h.strip()]
PER_DAY, PER_VISITOR = number("FORGE_SHARED_PER_DAY", 0), number("FORGE_SHARED_PER_VISITOR", 5)
BEHIND_PROXY = os.environ.get("FORGE_BEHIND_PROXY") == "1"      # only then is X-Forwarded-For believed
AT_ONCE = number("FORGE_AT_ONCE", 12)                           # creatures being made at the same moment, for all visitors
NEEDS_KEY = "Making creatures needs a Jev key: the TypeSafe API key you can add in Settings. The ready-made creatures work without one."
USED_UP = "The shared key has made all its creatures for today. Add your own key in Settings, or come back tomorrow."

_key: ContextVar[str | None] = ContextVar("visitor_key", default=None)       # of this request only
_shared: ContextVar[bool] = ContextVar("visitor_shared", default=False)
_purse: ContextVar[object] = ContextVar("visitor_purse", default=None)      # on the hosted site: what this visitor may spend
_salt = secrets.token_bytes(16)                                 # new at every start, so a stored visitor can never be traced back


def get_api_key() -> str:
    """The key for the request that is being answered. On a public site never the key of somebody else."""
    return own_key() if not PUBLIC else _key.get() or ""


def paid_for() -> bool:
    """Whether the hosted site has a key of its own yet."""
    try: return bool(own_key())
    except ValueError: return False                              # something that cannot be a key was given


def visitor(request) -> str:
    """One visitor for the daily limit: a hash that means nothing outside this process."""
    ahead = request.headers.get("x-forwarded-for", "").split(",")[-1].strip() if BEHIND_PROXY else ""
    return hashlib.sha256(_salt + (ahead or (request.client.host if request.client else "")).encode()).hexdigest()[:16]


class Day:
    """How often the shared key was used today: in all, and by each visitor."""
    def __init__(self, path: Path): self.path = path

    def open(self):
        self.path.parent.mkdir(parents=True, exist_ok=True); db = sqlite3.connect(self.path, timeout=15)
        db.execute("CREATE TABLE IF NOT EXISTS shared(day TEXT, visitor TEXT, used INTEGER, PRIMARY KEY(day, visitor))"); return db

    def left(self, who: str) -> int:
        day = datetime.now(timezone.utc).date().isoformat()
        with closing(self.open()) as db, db:
            total = db.execute("SELECT coalesce(sum(used), 0) FROM shared WHERE day=?", (day,)).fetchone()[0]
            mine = db.execute("SELECT coalesce(sum(used), 0) FROM shared WHERE day=? AND visitor=?", (day, who)).fetchone()[0]
        return max(0, min(PER_DAY - total, PER_VISITOR - mine))

    def take(self, who: str) -> bool:
        day = datetime.now(timezone.utc).date().isoformat()
        with closing(self.open()) as db, db:
            db.execute("BEGIN IMMEDIATE"); db.execute("DELETE FROM shared WHERE day<>?", (day,))
            total = db.execute("SELECT coalesce(sum(used), 0) FROM shared").fetchone()[0]
            mine = db.execute("SELECT coalesce(sum(used), 0) FROM shared WHERE visitor=?", (who,)).fetchone()[0]
            if total >= PER_DAY or mine >= PER_VISITOR: return False
            db.execute("INSERT INTO shared VALUES(?,?,1) ON CONFLICT(day, visitor) DO UPDATE SET used=used+1", (day, who)); return True


def day() -> Day: return Day(config.DATA / "shared.sqlite3")


def pays(request) -> tuple[str, bool]:
    """The key for this request and whether it is the shared one. Raises ValueError with a sentence for the visitor."""
    if hosted.ON:                                                # whatever key a visitor sends is not even read
        if key := own_key(): return key, True
        raise ValueError(hosted.says("jev_down"))
    if not PUBLIC:
        if key := own_key(): return key, False
        raise ValueError(NEEDS_KEY)
    if key := normalize_api_key(request.headers.get("x-jev-key", "")[:4096]): return key, False
    if not PER_DAY or not own_key(): raise ValueError(NEEDS_KEY)
    if not day().take(visitor(request)): raise ValueError(USED_UP)
    return own_key(), True


def use(key: str, shared: bool, purse: object = None) -> None:
    """Called inside the task that answers one request. Tasks started from there see the same key, no other task does."""
    _key.set(key); _shared.set(shared); _purse.set(purse)


class OwnLedger:
    """Visitors pay their own calls: only the limit of one creature counts, and nothing is written down."""
    def __init__(self): self.runs: dict[str, int] = {}
    def reserve(self, run_id: str, cap: int) -> None:
        if self.runs.get(run_id, 0) >= cap: raise BudgetExceeded("Per-run attempt cap reached")
        self.runs[run_id] = self.runs.get(run_id, 0) + 1
    def counts(self, run_id: str | None = None) -> dict: return {"run_reserved": self.runs.get(run_id, 0)}


def ledger():
    if hosted.ON:
        if purse := _purse.get(): return purse
        raise BudgetExceeded("On the hosted site nothing reaches Jev without the money ledger")
    return OwnLedger() if PUBLIC and not _shared.get() else BudgetLedger(config.LEDGER, pass_id=config.PASS_ID, pass_cap=config.PASS_SOFT_CAP)


def folder(run_id: str) -> Path:
    """Where one run writes. On a public site this is a short-lived place. What the hosted site keeps, and for how long, stands in runs.py."""
    return (config.DATA / "passing" if PUBLIC else config.ARTIFACTS) / run_id


def forget(run_id: str | None) -> None:
    if PUBLIC and run_id and run_id.replace("-", "").replace("_", "").isalnum(): shutil.rmtree(config.DATA / "passing" / run_id, ignore_errors=True)


def sweep() -> None:
    """At the start of a public site: what a server that was killed in the middle of a creature could not delete itself."""
    if PUBLIC: shutil.rmtree(config.DATA / "passing", ignore_errors=True)


def status(request) -> dict:
    return {"public": True, "shared_left": day().left(visitor(request)) if PER_DAY and own_key() else 0}
