"""The fixed rules. Everything here has a provable answer or protects somebody; nothing here knows what words, animals or parts mean.

  1. How sure is an answer?   policy(): the same measure for every question of the app
  2. What code may still change after Jev has answered. Every rule has a name and one sentence, and acts() writes it into the tree.
"""
from __future__ import annotations

import json
from pathlib import Path

QUIET = ("unsaid", "none")           # "the words do not say": one option against all the others together
NEAR = .6                            # the second option is close when it has at least this share of the first
FLAT = .15                           # with three or more options: the winner stands less than this above pure chance

RULES = {
    "tap": "What you tapped counts, whatever was judged before.",
    "words": "What you wrote about a part counts more than what would suit it.",
    "only": "Only one answer was possible, so nobody was asked.",
    "known": "An animal gives the part people know it by.",
    "one_each": "Two animals cannot both be known by the same part.",
    "attach": "This part needs something this body does not have.",
    "count": "The body can only carry so many.",
    "size": "A part can only grow or shrink so far before it stops working.",
    "smaller_part": "One colour was meant for one place: the smaller part takes it, not everything around it.",
    "with_body": "What nobody spoke of comes with the body.",
    "same_part": "Two words for one part: it is changed once.",
    "goes_along": "It goes together with the part it sits on.",
    "once": "The part that suited least is exchanged, and only once.",
    "decent": "People here are grown up and stay dressed.",
    "with_owner": "What is borrowed comes with its own skin.",
    "there": "It is like that already.",
}


def policy(answer: dict[str, float], n: int | None = None) -> dict:
    """{"winner", "second", "state"}. `answer` holds the options with their probabilities; n is how many options were asked, when some were left out."""
    rows = sorted(answer.items(), key=lambda kv: (-kv[1], kv[0])); n = max(n or 0, len(rows)); silent = next((k for k in QUIET if k in answer), None)
    if silent and answer[silent] < .5 and rows[0][0] == silent and len(rows) > 1: rows = [rows[1], rows[0], *rows[2:]]              # most of the judgment says that something was said: then the likeliest of that counts
    if not rows: return {"winner": None, "second": None, "state": "flat"}
    (first, p), (second, q) = rows[0], rows[1] if len(rows) > 1 else (None, 0.0); chance = 1 / n
    state = "flat" if n > 2 and p < chance + FLAT * (1 - chance) else "close" if second is not None and q >= NEAR * p else "clear"
    return {"winner": first, "second": second if q >= .02 else None, "state": state}


def acts(row: dict, rule: str, was, became) -> dict:
    """A fixed rule changed what became of an answer: the row says which one, and what it was before."""
    row["source"] = "tap" if rule == "tap" else "code"; row["rule"] = {"name": rule, "says": RULES[rule], "was": was, "became": became}; return row


def note_flat(folder: Path, rows: list[dict]) -> int:
    """Questions in which no option stood out: badly put, or without weight here. The file is the list of what to rewrite or delete."""
    flat = [{"id": r["id"], "ask": r["ask"], "options": r["options"]} for r in rows if r.get("state") == "flat"]
    if flat:
        with (folder / "flat.jsonl").open("a", encoding="utf-8") as f: f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in flat)
    return len(flat)
