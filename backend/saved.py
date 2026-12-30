"""Answers Jev gave before, one request at a time: the rounds are deterministic, so the same sentence asks the same
requests again and costs nothing.

A row holds numbers only. Its key is an HMAC of the model, the state and the questions (so another question library is
another key), and option and question names, which can quote the visitor, are put back from the request that asks.
This file is a convenience and never a risk: whatever is wrong with it means "nothing saved", never an error.

The ready example sentences are made once on the server itself, into the same file, because library/ cannot be written
there and the key needs the server's own secret:  python -m backend.saved prepare [--yes]
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import re
import sqlite3
import sys
import time
from contextlib import closing

from . import config, hosted

MOST = hosted.number("FORGE_SAVED_MOST", 200_000)        # rows; the longest unused go first
FRESH = 3600                                             # a row read again within this many seconds is not written to
WAIT = .5                                                # seconds for a locked file: the visitor matters more than the saving
log = logging.getLogger("creature")


def path(): return config.DATA / "saved.sqlite3"


def tidy(sentence: str) -> str:
    """The sentence as the hosted site should hand it to Jev: the names offered for a creature are drawn from its very
    letters (card.py), so spaces and a last full stop must be settled before the first round, not only in the key."""
    return " ".join(sentence.split()).rstrip(". ") or sentence.strip()


def _secret() -> bytes:
    return hosted.COOKIE_SECRET.encode() if len(hosted.COOKIE_SECRET) >= 32 else b""


def _plain(value):
    """"The same sentence": case, repeated spaces and a full stop at the end do not count. Order does: the answers are kept by place."""
    if isinstance(value, str): return " ".join(value.split()).casefold().rstrip(". ")
    if isinstance(value, dict): return [[_plain(k), _plain(v)] for k, v in value.items()]
    if isinstance(value, (list, tuple)): return [_plain(v) for v in value]
    return value


def _sign(label: bytes, data: bytes) -> bytes:
    return hmac.new(_secret(), b"creature-forge saved " + label + b"\0" + data, hashlib.sha256).digest()


def _key(state: dict, questions: dict, model: str) -> bytes:
    return _sign(b"key", json.dumps([model, _plain(state), _plain(questions)], ensure_ascii=False, separators=(",", ":")).encode("utf-8", "surrogatepass"))


def _open() -> sqlite3.Connection:
    path().parent.mkdir(parents=True, exist_ok=True); db = sqlite3.connect(path(), timeout=WAIT)
    try:
        db.execute("PRAGMA journal_mode=WAL"); db.execute("PRAGMA synchronous=NORMAL")
        db.execute("CREATE TABLE IF NOT EXISTS saved(key BLOB PRIMARY KEY, value TEXT, mac BLOB, used REAL)")
        db.execute("CREATE INDEX IF NOT EXISTS oldest ON saved(used)")
    except BaseException:
        db.close(); raise
    return db


# --- numbers instead of names ---------------------------------------------------------------------------------------

def _number(x):
    if type(x) not in (int, float): raise ValueError
    return x


def _labels(question: dict) -> list[str]:
    criteria = question["criteria"]
    return list(criteria) if question["type"] == "choice" else [str(i) for i in range(len(criteria))]


def _pack(question: dict, answer: dict) -> list:
    """[has "type", value, confidence or null, [[place of the option, its chance]]]; a choice's value is the place of the option."""
    kind = question["type"]; typed = int("type" in answer)
    if kind == "noul": return [typed, _number(answer["noul"])]
    places = {label: i for i, label in enumerate(_labels(question))}
    value = places[answer["choice"]] if kind == "choice" else _number(answer["score"])
    sure = _number(answer["confidence"]) if "confidence" in answer else None
    legend = int("legend" in answer)
    return [typed, value, sure, [[places[k], _number(p)] for k, p in answer["probabilities"].items()], legend]


def _unpack(question: dict, row: list) -> dict:
    kind = question["type"]; typed = {"type": kind} if row[0] else {}
    if kind == "noul":
        _, value = row; return {**typed, "noul": _number(value)}
    _, value, sure, chances, legend = row; labels = _labels(question)
    def label(i):
        if type(i) is not int or not 0 <= i < len(labels): raise ValueError
        return labels[i]
    out = {**typed, **({"choice": label(value)} if kind == "choice" else {"score": _number(value)})}
    if sure is not None: out["confidence"] = _number(sure)
    if legend: out["legend"] = {str(i): text for i, text in enumerate(question["criteria"])}
    out["probabilities"] = {label(i): _number(p) for i, p in chances}
    if len(out["probabilities"]) != len(chances): raise ValueError
    return out


# --- get and put ----------------------------------------------------------------------------------------------------

def get(state: dict, questions: dict, model: str) -> dict | None:
    """The provider's answer to this request as it came the first time, or None."""
    try:
        if not _secret() or not MOST or not path().exists(): return None
        key = _key(state, questions, model)
        with closing(_open()) as db:
            found = db.execute("SELECT value, mac, used FROM saved WHERE key=?", (key,)).fetchone()
            if not found: return None
            value, mac, used = found
            if not hmac.compare_digest(_sign(b"value", key + value.encode()), mac): return None
            rows, usage = json.loads(value)
            if len(rows) != len(questions) or len(usage) != 3: return None
            answers = {name: _unpack(q, row) for (name, q), row in zip(questions.items(), rows)}
            told = {k: _number(v) for k, v in zip(("input_tokens", "output_tokens", "cost"), usage) if v is not None}
            if time.time() - used > FRESH:
                try:
                    with db: db.execute("UPDATE saved SET used=? WHERE key=?", (time.time(), key))
                except sqlite3.Error: pass                 # the answer is good even when its date cannot be written
        return {"model": model, "answers": answers, "usage": told}
    except Exception as error:                              # by kind only: a message could quote the request
        log.warning("saved answers not read: %s", type(error).__name__); return None


def put(state: dict, questions: dict, model: str, response: dict) -> None:
    """Keeps a good answer. Anything unexpected in it, and it is not kept: what comes back must be what came."""
    try:
        if not _secret() or not MOST: return
        answers, usage = response["answers"], response.get("usage") or {}
        if response.get("model") != model or set(answers) != set(questions) or set(response) - {"model", "answers", "usage"}: return
        rows = [_pack(q, answers[name]) for name, q in questions.items()]
        told = [None if usage.get(k) is None else _number(usage[k]) for k in ("input_tokens", "output_tokens", "cost")]
        if any(_unpack(q, row) != answers[name] for (name, q), row in zip(questions.items(), rows)): return
        key = _key(state, questions, model); value = json.dumps([rows, told], separators=(",", ":"), allow_nan=False)
        with closing(_open()) as db, db:
            db.execute("INSERT OR REPLACE INTO saved VALUES(?,?,?,?)", (key, value, _sign(b"value", key + value.encode()), time.time()))
            db.execute("DELETE FROM saved WHERE key IN (SELECT key FROM saved ORDER BY used LIMIT max(0, (SELECT count(*) FROM saved) - ?))", (MOST,))
    except Exception as error:
        log.warning("saved answers not written: %s", type(error).__name__)


# --- the example sentences ------------------------------------------------------------------------------------------

def known(prompt: str) -> bool:
    """Whether every round of a new creature from this sentence is saved: then it needs no Jev call."""
    from . import questions as Q
    judged = Q.begin(tidy(prompt))
    for level in range(1, len(Q.ROUNDS) + 1):
        state, asked = Q.ask(level, judged); judged = Q.settle(level, judged)
        if not asked: continue
        found = get(state, Q.wire(asked), config.MODEL)
        if not found: return False
        judged = Q.add(judged, asked, found["answers"])
    return True


def examples() -> list[str]:
    """The sentences the page offers as ideas, read from the page's own list. "Surprise me" has a list of its own there, which is not made ahead."""
    source = (config.ROOT / "static/ui/words.js").read_text("utf-8"); out = []
    for name in ("IDEAS", "MIXTURES"):
        block = re.search(rf"export const {name} = \[(.*?)\];", source, re.S).group(1)
        out += re.findall(r"'((?:[^'\\]|\\.)*)'", block)
    return [text.replace("\\'", "'") for text in out]


def prepare(yes: bool = False, say=print) -> int:
    """Makes every example once, through the code a visitor's creature goes through, so the money ledger counts each call."""
    import asyncio

    from contextlib import closing

    from . import forge, money, visitors
    from .runtime_settings import get_api_key

    if not hosted.ON or not _secret():
        say("Only for the hosted site: FORGE_HOSTED=1 and FORGE_COOKIE_SECRET (32 characters or more) are needed."); return 1
    new = [text for text in examples() if not known(text)]
    worst = len(new) * 10 * money.MOST / money.NANO          # ten tries a creature (the engine's limit), each at the highest price
    with closing(money.ledger()) as db: day_usd = money.effective(db)[0]
    say(f"{len(examples())} example sentences, {len(new)} not saved yet. They can cost at most ${worst:.2f}, within the day's {money.dollars(day_usd)}; usually far less.")
    if not new: return 0
    if not yes:
        say("Nothing was asked. Add --yes to make them."); return 0
    if not get_api_key():
        say("No Jev key is set."); return 1

    async def make(text, purse):
        visitors.use(get_api_key(), True, purse); run_id = None
        try:
            async for event in forge.generate(tidy(text)): run_id = event.get("run_id") or run_id
        finally:
            visitors.forget(run_id)

    for number, text in enumerate(new, 1):
        try:                                                  # a visitor of its own each: the limit for one person is not for this, the money limits are
            asyncio.run(make(text, money.Purse(f"prepare-{number}", f"prepare-{number}", owner=True)))
        except Exception as error:
            say(f"Stopped at {number} of {len(new)}: {type(error).__name__}: {error}"); return 1
        if not known(text):                                   # never pay for more when nothing is being kept
            say(f"Stopped at {number} of {len(new)}: its answers were not saved."); return 1
        say(f"{number} of {len(new)}: {text}")
    return 0


if __name__ == "__main__":
    words = sys.argv[1:]
    if words[:1] != ["prepare"] or set(words[1:]) - {"--yes"}: raise SystemExit("usage: python -m backend.saved prepare [--yes]")
    raise SystemExit(prepare("--yes" in words))
