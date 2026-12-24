"""Self-contained official-SDK boundary, persistent budget and lossless receipts."""
from __future__ import annotations

import asyncio
from contextlib import closing
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import json
import hashlib
import logging
import sqlite3
import time
from pathlib import Path

from typesafe_sdk import AsyncTypeSafeClient, Choice, Image, Noul, Score, RetryPolicy

PHASE_CAP = 20000
LONGEST = 160_000                                                # letters of one question with all its options. The longest honest ones have half of that; Jev refuses about twice as many


def utc_now():
    return datetime.now(timezone.utc).isoformat()


class BudgetExceeded(RuntimeError):
    pass


class JevRequestError(RuntimeError):
    """Authored public error; never includes provider bodies or credentials."""
    def __init__(self, row):
        status = row.get("http_status")
        self.code = "provider"
        if status in {401, 403}:
            self.code = "authentication"
            message = "TypeSafe rejected the API key. Open API settings to replace it, or restart with a valid TYPESAFE_API_KEY."
        elif status == 402:
            message = "TypeSafe reports insufficient credit. Check your TypeSafe account."
        elif status == 429:
            message = "TypeSafe is rate limiting requests. Wait briefly and try again."
        elif row.get("error_type") in {"ConnectError", "ConnectionError", "TimeoutException", "ReadTimeout", "ConnectTimeout", "TypeSafeAPIConnectionError", "TypeSafeAPITimeoutError"}:
            message = "Could not reach TypeSafe. Check your internet connection and try again."
        else:
            message = "Jev could not complete this request. Try again; details are in the local run receipts."
        super().__init__(message)


class BudgetLedger:
    def __init__(self, path, *, pass_id=None, pass_cap=None):
        self.path = Path(path)
        self.pass_id, self.pass_cap = pass_id, pass_cap
        if (pass_id is None) != (pass_cap is None):
            raise ValueError("pass_id and pass_cap must be supplied together")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, run_id TEXT NOT NULL, timestamp TEXT NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS imports(source TEXT PRIMARY KEY, count INTEGER NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS budget_scopes(id TEXT PRIMARY KEY, start_attempt INTEGER NOT NULL, soft_cap INTEGER NOT NULL)")
            # Upgrade the bundled compatibility wrapper's table exactly once.
            exists = db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='reservations'").fetchone()
            if exists and not db.execute("SELECT 1 FROM imports WHERE source='local-reservations'").fetchone():
                rows = db.execute("SELECT run_id,created_at FROM reservations").fetchall()
                db.executemany("INSERT INTO attempts(run_id,timestamp) VALUES(?,?)", rows)
                db.execute("INSERT INTO imports VALUES('local-reservations',?)", (len(rows),))
            if self.pass_id:
                total = db.execute("SELECT count(*) FROM attempts").fetchone()[0]
                db.execute("INSERT OR IGNORE INTO budget_scopes VALUES(?,?,?)",
                           (self.pass_id, total, self.pass_cap))
                stored = db.execute("SELECT soft_cap FROM budget_scopes WHERE id=?", (self.pass_id,)).fetchone()[0]
                if stored != self.pass_cap:
                    raise ValueError("Configured pass cap differs from the persistent ledger")

    def reserve(self, run_id, cap):
        with closing(sqlite3.connect(self.path, timeout=15)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            total = db.execute("SELECT count(*) FROM attempts").fetchone()[0]
            run = db.execute("SELECT count(*) FROM attempts WHERE run_id=?", (run_id,)).fetchone()[0]
            if self.pass_id:
                start, pass_cap = db.execute(
                    "SELECT start_attempt,soft_cap FROM budget_scopes WHERE id=?", (self.pass_id,)
                ).fetchone()
                if total - start >= pass_cap:
                    raise BudgetExceeded("Fresh-pass soft cap reached; user approval is required before more Jev calls")
            if total >= PHASE_CAP or run >= cap:
                raise BudgetExceeded("Persistent cumulative or per-run attempt cap reached")
            db.execute("INSERT INTO attempts(run_id,timestamp) VALUES(?,?)", (run_id, utc_now()))

    def counts(self, run_id=None):
        with closing(sqlite3.connect(self.path)) as db:
            total = db.execute("SELECT count(*) FROM attempts").fetchone()[0]
            result = {"phase_reserved": total,
                      "run_reserved": db.execute("SELECT count(*) FROM attempts WHERE run_id=?", (run_id,)).fetchone()[0],
                      "phase_cap": PHASE_CAP}
            if self.pass_id:
                start, cap = db.execute(
                    "SELECT start_attempt,soft_cap FROM budget_scopes WHERE id=?", (self.pass_id,)
                ).fetchone()
                result.update(pass_id=self.pass_id, pass_start=start,
                              pass_reserved=total-start, pass_cap=cap)
            return result

    def import_history(self, source):
        source = Path(source).resolve()
        if source == self.path.resolve():
            raise ValueError("Source is the current ledger")
        with closing(sqlite3.connect(source.as_uri()+"?mode=ro", uri=True)) as old:
            tables = {r[0] for r in old.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "attempts" in tables:
                rows = old.execute("SELECT run_id,timestamp FROM attempts ORDER BY id").fetchall()
            elif "reservations" in tables:
                rows = old.execute("SELECT run_id,created_at FROM reservations ORDER BY id").fetchall()
            else:
                raise ValueError("Unrecognized ledger schema")
        # Tuple identity prevents copying the same history twice through renamed files.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            existing = set(db.execute("SELECT run_id,timestamp FROM attempts"))
            new = [r for r in rows if r not in existing]
            db.executemany("INSERT INTO attempts(run_id,timestamp) VALUES(?,?)", new)
            db.execute("INSERT OR REPLACE INTO imports VALUES(?,?)", (str(source), len(new)))
        return len(new)


def redact(value, secret):
    if isinstance(value, str):
        return value.replace(secret, "[REDACTED]") if secret else value
    if isinstance(value, dict):
        return {redact(str(k), secret): redact(v, secret) for k, v in value.items()}
    if isinstance(value, list):
        return [redact(v, secret) for v in value]
    return value


def retry_delay(headers):
    try:
        if headers.get("retry-after-ms"):
            return max(0, float(headers["retry-after-ms"])/1000)
        value = headers.get("retry-after", "1")
        try:
            return max(0, float(value))
        except ValueError:
            return max(0, (parsedate_to_datetime(value)-datetime.now(timezone.utc)).total_seconds())
    except (TypeError, ValueError, OverflowError):
        return 1.0


class SemanticEngine:
    def __init__(self, *, ledger, run_id, cap, output, api_key, concurrency=1, line=None):
        self.ledger, self.run_id, self.cap = ledger, run_id, cap
        self.output, self.secret = Path(output), api_key
        self.output.mkdir(parents=True, exist_ok=True)
        self.lock = asyncio.Semaphore(concurrency)
        self.late = set()                                        # calls whose visitor left before the answer: they still get their price
        self.last_dispatch = 0.0
        logging.getLogger("typesafe_sdk").disabled = True
        self.line = line                                         # an open connection that others use too; it is not closed here
        self.client = AsyncTypeSafeClient(api_key=api_key, base_url="https://api.typesafe.ai",
            retry=RetryPolicy(max_retries=0), timeout=25, http_client=line)

    async def evaluate(self, spec, model):
        classes = {"choice": Choice, "noul": Noul, "score": Score}
        questions = {key: classes[q["type"]](**q) for key, q in spec["questions"].items()}
        if not questions:
            raise ValueError("Empty question batch")
        # Images travel as SDK assets; receipts record only their name, size and hash.
        images = spec.get("images") or {}
        payload = {**spec["state"], **{key: Image(data) for key, data in images.items()}}
        extra = {"extra_headers": {"TypeSafe-Danger-Zone-Images": "true"}} if images else {}
        described = {**spec["state"], **{key: {"image_bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()} for key, data in images.items()}}
        row = {"spec_id": spec["id"], "group": spec["group"], "state": described,
               "questions": spec["questions"], "requested_model": model, "provider_route": "typesafe-direct",
               "cache_hit": False, "timestamp": utc_now()}
        # A creature that somebody wrote by hand can hold a book, or half a letter that cannot be sent at all: said here, before anything is reserved for it.
        if len(json.dumps([described, spec["questions"]], ensure_ascii=False).encode()) > LONGEST: raise ValueError("Longer than anything Jev is asked")
        # A ledger that counts money can also bring answers it was given before, and wants to know each price.
        recall, settle = getattr(self.ledger, "recall", None), getattr(self.ledger, "settle", None)
        if recall and not images and (kept := recall(spec["state"], spec["questions"], model)):
            return {**row, "status": "ok", "response": kept, "cache_hit": True, "attempt": 0, "latency_ms": 0}
        for attempt in range(2):
            async with self.lock:
                await asyncio.sleep(max(0, .125-(time.perf_counter()-self.last_dispatch)))
                ticket = self.ledger.reserve(self.run_id, self.cap)
                self.last_dispatch = start = time.perf_counter()
                try:
                    call = self.client.system_one(payload, questions, model=model, **extra)
                    response = await (self.to_the_end(call, ticket) if settle else call)
                    raw = response.raw_http_response.json()
                    if settle: settle(ticket, (raw.get("usage") or {}).get("input_tokens"))
                    row.update(status="ok", response=raw, sdk_response=response.model_dump(mode="json"))
                    if raw.get("model") != model or set(raw.get("answers", {})) != set(questions):
                        raise ValueError("Returned model/question set does not match the request")
                except Exception as error:
                    status = getattr(error, "status", None)
                    row.update(status="error", error_type=type(error).__name__, http_status=status,
                               error=str(error), error_body=getattr(error, "body", None))
                    if settle: self.ledger.failed(ticket, status)
                    delay = retry_delay(getattr(error, "headers", {}) or {})
                    retry = attempt == 0 and status in {408,429,500,502,503,504} and delay <= 30
                else:
                    retry = False
                row.update(attempt=attempt+1, latency_ms=(time.perf_counter()-start)*1000)
                with (self.output / "results.jsonl").open("a", encoding="utf-8") as stream:
                    stream.write(json.dumps(redact(row, self.secret), ensure_ascii=False, allow_nan=False)+"\n")
                if not retry:
                    if recall and row["status"] == "ok" and not images: self.ledger.remember(spec["state"], spec["questions"], model, row["response"])
                    return row
            await asyncio.sleep(delay)
            for key in ("error_type", "http_status", "error", "error_body"):
                row.pop(key, None)

    async def to_the_end(self, call, ticket):
        """Jev is paid for a question once it is sent, so its price is waited for, also when nobody waits for the answer."""
        call = asyncio.ensure_future(call)
        try: return await asyncio.shield(call)
        except asyncio.CancelledError:
            async def price():
                try: self.ledger.settle(ticket, ((await call).raw_http_response.json().get("usage") or {}).get("input_tokens"))
                except Exception as error: self.ledger.failed(ticket, getattr(error, "status", None))     # no price: the highest one stays written down
            self.late.add(asyncio.ensure_future(price())); raise

    async def close(self):
        if self.late: await asyncio.wait(self.late, timeout=26)
        if self.line is None: await self.client.aclose()
