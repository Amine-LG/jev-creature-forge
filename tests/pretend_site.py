"""The hosted site as a real server with a pretend Jev, for the proof that spending cannot pass its limit. No network, no key.

The pretend Jev writes every bill to a file of its own BEFORE it answers, as the real one would: also for answers that never
arrive. Its behaviour comes from the environment: PRETEND_BILLS (the file), PRETEND_SLOW (seconds), PRETEND_BAD (share of failures),
PRETEND_LETTERS (a bill by the length of the question, so many letters for a token; without it any bill up to the highest).
While a file named like the bills with ".refused" behind it is there, the key is refused, with TypeSafe's own kind of error."""
import asyncio
import json
import os
import random

import httpx2
import uvicorn
from typesafe_sdk import TypeSafeAuthenticationError

from jev_lab import core

QUIET = ("unsaid", "none", "none_of_these", "nobody", "flesh", "nothing")
BILLS, SLOW, BAD, LETTERS = os.environ["PRETEND_BILLS"], float(os.environ.get("PRETEND_SLOW", ".05")), float(os.environ.get("PRETEND_BAD", "0")), float(os.environ.get("PRETEND_LETTERS", "0"))


def length(payload, questions) -> int:
    """Tokens for this question: plain words by the letter, every other sign as two."""
    said = json.dumps([payload, {k: q.model_dump() for k, q in questions.items()}], ensure_ascii=False); plain = sum(c < "\x7f" for c in said)
    return min(64000, round(plain / LETTERS) + 2 * (len(said) - plain))


def bill(tokens: int) -> None:
    file = os.open(BILLS, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    try: os.write(file, f"{tokens}\n".encode())
    finally: os.close(file)


class Reply:
    def __init__(self, body): self.raw_http_response, self.body = self, body
    def json(self): return self.body
    def model_dump(self, mode="json"): return {}


class PretendJev:
    def __init__(self, **kwargs): assert kwargs["api_key"] == "the-site's-pretend-key"
    async def system_one(self, payload, questions, model, **extra):
        if os.path.exists(f"{BILLS}.refused"): raise TypeSafeAuthenticationError(401, None, httpx2.Headers())
        tokens = length(payload, questions) if LETTERS else random.randint(1000, 64000); bill(tokens); await asyncio.sleep(random.uniform(.2, 1) * SLOW)
        if random.random() < BAD: raise type("Lost", (Exception,), {"status": random.choice([500, 503, 429, None]), "headers": {"retry-after": "0"}})("the answer never arrived")
        answers = {}
        for key, q in questions.items():
            q = q.model_dump()
            if q["type"] == "noul": answers[key] = {"noul": .9 if key.endswith(("_same", "_fits")) else .05}
            elif q["type"] == "score": answers[key] = {"score": 2.0, "probabilities": {"2": 1.0}}
            else: best = next((k for k in QUIET if k in q["criteria"]), next(iter(q["criteria"]))); answers[key] = {"choice": best, "probabilities": {best: 1.0}}
        return Reply({"model": model, "answers": answers, "usage": {"input_tokens": tokens, "output_tokens": 10}})
    async def aclose(self): pass


if __name__ == "__main__":
    core.AsyncTypeSafeClient = PretendJev
    from backend import app, door, line
    if os.environ.get("PRETEND_DAMAGED"): app.build = lambda *_: {}["a part nobody knows"]       # every creature that is sent for a change cannot be drawn
    line.ready = lambda: None                                                      # no line is opened to the real one either
    async def siteverify(data): return {"success": data["response"].startswith("person"), "hostname": "forge.test", "action": "make"}
    if not os.environ.get("PRETEND_REAL_CHECK"): door.siteverify = siteverify
    uvicorn.run(app.app, host="127.0.0.1", port=int(os.environ["FORGE_PORT"]), access_log=False)
