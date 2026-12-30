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
HALF = .5                            # what grows all over a body needs more than this
LEAD = .15                           # so far ahead of the present shape another one must be at the second look

RULES = {
    "tap": "What you tapped counts, whatever was judged before.",
    "words": "What you wrote about a part counts more than what would suit it.",
    "only": "Only one answer was possible, so nobody was asked.",
    "known": "An animal gives the part people know it by.",
    "other_animal": "The animal it is built from does not have this colour, so the colour you named is put on.",
    "still_animal": "The words name an animal, so it stays that animal, whatever its role is.",
    "meant": "The words name no animal, so it is an invented being or an idea.",
    "made_of": "The words name an animal, so it stays that animal, whatever it is made of.",
    "one_part": "Every animal of a mixture keeps at least one part, so this one gives what people know it by.",
    "no_legs": "A creature without legs cannot rest on a body that is made to walk, so its body comes from the animal that never had legs. Only when Jev was not sure whose body it is.",
    "halves": "One half stands on top of the other, so the whole upper half comes from one animal.",
    "one_each": "Two animals cannot both be known by the same part.",
    "attach": "This part needs something this body does not have.",
    "count": "The body can only carry so many.",
    "size": "A part can only grow or shrink so far before it stops working.",
    "smaller_part": "One colour was meant for one place: the smaller part takes it, not everything around it.",
    "over_half": "What grows all over a body needs more than half of the judgment, so its body stays clean.",
    "covered": "What covers it was much surer than its colour, so the covering is what you see.",
    "seen_first": "Its smaller part was named more surely, so the whole around it stays as it is.",
    "with_body": "What nobody spoke of comes with the body.",
    "same_part": "Two words for one part: it is changed once.",
    "rest_of": "The words take single parts from another animal. Everything else stays with the first.",
    "with_legs": "Feet grow with their legs, so whoever gives the legs gives the feet.",
    "goes_along": "It goes together with the part it sits on.",
    "once": "At a second look another shape suited better. Only one part changes, and only once.",
    "design": "Three complete designs were compared: how well each fits, how surprising it is, and whether a part goes against the rest. This belongs to the one that came first.",
    "clash": "This part went against the rest, so it was chosen once more.",
    "decent": "People here are grown up and stay dressed.",
    "with_owner": "What is borrowed comes with its own skin.",
    "there": "It is like that already.",
}


def policy(answer: dict[str, float], n: int | None = None, quiet: tuple = QUIET) -> dict:
    """{"winner", "second", "state"}. `answer` holds the options with their probabilities; n is how many options were asked, when some were left out;
    quiet are the options that stand for "nothing of the kind"."""
    rows = sorted(answer.items(), key=lambda kv: (-kv[1], kv[0])); n = max(n or 0, len(rows)); silent = next((k for k in quiet if k in answer), None)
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
