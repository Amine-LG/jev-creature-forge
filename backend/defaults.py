"""A creature from any answers, without a call, and the default answers of the proof runs (tests/proof).

A default is "the words do not say it", "none" or "nothing" where a question has such an option, and else its first option.
These answers never look at the words. What code can do with the words alone is words_only.py.
"""
from __future__ import annotations

from . import questions as Q
from .compile import compile
from .forge import card_of
from .phenotype import build

NEUTRAL = (Q.UNSAID, Q.NONE, Q.NOTHING)                            # the neutral option where a question has one
REFUSED = {("kind", Q.NOTHING)}                         # a default never says that this is no creature


def options(key: str, row: dict) -> list[str]: return [o for o in row["options"] if (key, o) not in REFUSED]


def neutral(key: str, row: dict) -> dict:
    """The first neutral option of the question, or else its first option."""
    all_ = options(key, row); return {next((o for o in NEUTRAL if o in all_), all_[0]): 1.0}


def judged(description: str, reply=neutral) -> dict:
    """All rounds of one creature, answered by `reply(key, question)`."""
    j = Q.begin(description)
    for level in Q.ROUNDS:
        _, asked = Q.ask(level, j); j = Q.settle(level, j)
        if asked: j = {**j, "answers": {**j["answers"], **{k: reply(k, row) for k, row in asked.items()}}, "asked": {**j["asked"], **{k: Q.bare(row) for k, row in asked.items()}}}
    return j


def creature(j: dict) -> dict:
    """{"genome", "decisions", "rows", "notes", "phenotype"} from saved answers."""
    made = compile(j); made["genome"]["card"] = card_of(j); return {**made, "phenotype": build(made["genome"], made["decisions"])}

