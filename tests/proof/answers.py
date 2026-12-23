"""A creature from any answers, without a call: Jev's own, Jev's with one exchanged, always the neutral option, or dice.

The questions are those of backend/questions.py, round by round, and the creature comes from compile() and build(), exactly as in the app.
Only who answers is different. So every option that code takes away beforehand is taken away here too.
"""
from __future__ import annotations

import copy
import hashlib
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; sys.path[:0] = [str(ROOT)]
from backend import questions as Q  # noqa: E402
from backend.compile import compile  # noqa: E402
from backend.errors import InvalidOperation  # noqa: E402
from backend.phenotype import build  # noqa: E402

NEUTRAL = (Q.UNSAID, Q.NONE)                            # "the words do not say it", "none": the neutral option where a question has one
REFUSED = {("kind", Q.NOTHING)}                         # neither dice nor defaults say that this is no creature


def options(key: str, row: dict) -> list[str]: return [o for o in row["options"] if (key, o) not in REFUSED]


def neutral(key: str, row: dict) -> dict:
    """The first neutral option of the question, or else its first option."""
    all_ = options(key, row); return {next((o for o in NEUTRAL if o in all_), all_[0]): 1.0}


def dice(seed: str):
    """Any option, each as likely as the next. The same seed throws the same dice."""
    return lambda key, row: {random.Random(f"{seed}/{key}").choice(options(key, row)): 1.0}


def weighed(seed: str):
    """Made up, but shaped as Jev answers: a winner, a second and a rest, sometimes close."""
    def reply(key, row):
        r = random.Random(f"{seed}/{key}"); all_ = options(key, row); r.shuffle(all_); quiet = next((o for o in NEUTRAL if o in all_), None)
        if quiet and key.split("_")[0] in {"speaks", "colour", "made", "size", "count", "whose", "kind", "group"} and row["level"] <= 2 and r.random() < (.5 if key == "group_1" else .85): all_.remove(quiet); all_.insert(0, quiet)        # words speak of few parts
        first = r.uniform(.45, .9); second = (1 - first) * r.uniform(.5, .95) if len(all_) > 2 else 1 - first; rest = 1 - first - second
        return {o: round(p, 4) for o, p in zip(all_, (first, second, *(rest / max(1, len(all_) - 2),) * (len(all_) - 2)))}
    return reply


def judged(description: str, reply) -> dict:
    """All rounds of one creature, answered by `reply(key, question)`."""
    j = Q.begin(description)
    for level in Q.ROUNDS:
        _, asked = Q.ask(level, j); j = Q.settle(level, j)
        if asked: j = {**j, "answers": {**j["answers"], **{k: reply(k, row) for k, row in asked.items()}}, "asked": {**j["asked"], **asked}}
    return j


def creature(j: dict) -> dict:
    """{"genome", "decisions", "rows", "notes", "phenotype"} from saved answers."""
    made = compile(j); return {**made, "phenotype": build(made["genome"], made["decisions"])}


def swapped(j: dict, key: str, option: str) -> dict:
    """If Jev had answered otherwise: the winner and this option change places, with their probabilities."""
    odds = dict(j["answers"][key]); won = Q.policy(odds, len(j["asked"][key]["options"]))["winner"]; odds[option], odds[won] = odds[won], odds.get(option, 0.0)
    return {**j, "answers": {**j["answers"], key: odds}}


def leaning(j: dict, key: str, option: str) -> dict:
    """The answers up to this question's round, with this one swapped: what the later rounds would have seen."""
    level = j["asked"][key]["level"]; keep = {k for k, row in j["asked"].items() if row["level"] <= level}; new = swapped(j, key, option)
    return {**new, "answers": {k: v for k, v in new["answers"].items() if k in keep}, "asked": {k: v for k, v in j["asked"].items() if k in keep}}


def steers(j: dict, key: str, option: str) -> bool:
    """Whether the very next round that is asked would be another one: other questions, other options or another state."""
    level = j["asked"][key]["level"]; was, now = leaning(j, key, Q.policy(j["answers"][key], len(j["asked"][key]["options"]))["winner"]), leaning(j, key, option)
    return any(text(Q.ask(n, was)) != text(Q.ask(n, now)) for n in Q.ROUNDS if n == level + 1)


async def again(new: dict | None, j: dict, key: str, option: str, level: int, ask) -> tuple[dict, int]:
    """One round after an exchanged answer, asked again as "What if?" does it: (the answers so far, how many questions). `ask(level, state, questions)` gives the answers."""
    new = new or Q.back_to(j, key, option)[0]; state, asked = Q.ask(level, new); new = Q.settle(level, new)
    return ({**new, "answers": {**new["answers"], **await ask(level, state, asked)}, "asked": {**new["asked"], **asked}}, len(asked)) if asked else (new, 0)


def exchanges(j: dict, seed: str = "0") -> list[tuple[str, str, str, str]]:
    """(question, how, winner, instead): every answer for its runner-up, and for one of the others by dice."""
    out = []
    for key, row in j["asked"].items():
        odds = j["answers"].get(key)
        if not odds or row.get("only"): continue
        won = Q.policy(odds, len(row["options"]))["winner"]; rest = sorted((o for o in options(key, row) if o != won), key=lambda o: (-odds.get(o, 0), o))
        if rest: out.append((key, "second", won, rest[0]))
        if rest[1:]: out.append((key, "dice", won, random.Random(f"{seed}/{key}").choice(rest[1:])))
    return out


def text(value) -> str: return json.dumps(value, sort_keys=True, ensure_ascii=False)


def mark(value) -> str: return hashlib.sha256(text(value).encode()).hexdigest()[:16]


WORDS = {"label", "why", "explain", "name", "ratings", "fallback", "approx", "note", "words", "dance_from", "dance_sure", "dance_odds", "version", "missed"}       # what is read and not seen
ACTS = {"movement", "manner", "expression", "voice", "dance", "habitat", "scene", "height_m"}                                                                      # what moves, sounds or stands around it


def apart(ph: dict) -> tuple[dict, dict, dict]:
    """The body that is drawn, how it behaves and where it stands, and the words about it."""
    acts = {k: ({x: y for x, y in v.items() if x not in WORDS} if isinstance(v, dict) else v) for k, v in ph.items() if k in ACTS}
    return {k: v for k, v in ph.items() if k not in WORDS | ACTS}, acts, {k: v for k, v in ph.items() if k in WORDS}


def flat(value, at: str = "") -> dict:
    if isinstance(value, dict): return {k: v for x, y in value.items() for k, v in flat(y, f"{at}.{x}" if at else str(x)).items()}
    return {at: value}


def differs(a, b, deep: int = 2) -> list[str]:
    """The names of the entries that are not the same in both."""
    x, y = flat(a), flat(b); return list(dict.fromkeys(".".join(k.split(".")[:deep]) for k in {**x, **y} if x.get(k) != y.get(k)))


def saved(path: Path) -> dict | None:
    """The saved answers in a file of tools/test/forge.py, or a bare one."""
    d = json.loads(path.read_text("utf-8")); return copy.deepcopy((d.get("genome") or {}).get("judged") or (d if "answers" in d and "asked" in d else None))
