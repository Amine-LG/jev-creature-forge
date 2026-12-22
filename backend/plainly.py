"""The last word on every sentence about a creature: everyday names, numbers as words, and no terms from the workshop."""
from __future__ import annotations

import re
from functools import lru_cache

from .species import library

NUMBERS = {"1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten", "11": "eleven", "12": "twelve"}
SWAPS = (
    (r"^One eye, each with its own lids$", "One eye, with its own lids"), (r"^(\d+)(?= (?:eyes|tails|jointed|free|flexible|arms|thin|legs)\b)", lambda m: NUMBERS.get(m[1], m[1]).capitalize()),
    (r"^Main colour (\w+)$", lambda m: f"Mostly {shade(m[1])}"), (r"^Covered in chitin$", "A hard glossy shell"), (r"^Medium legs", "Ordinary legs"),
    (r"one skin grows into the other in tongues and patches", "one skin runs into the other in patches"), (r"^Coloured to disappear in (.+) surroundings$", lambda m: f"Coloured to disappear in the {m[1]}"),
    (r"^Touch leads: ", "It feels its way: "), (r"^Hearing leads: ", "It listens first: "), (r"^Night sight leads: enlarged eyes", "It sees at night: very large eyes"), (r"^Total darkness and another leading sense: the eyes have closed over with skin", "It lives in total darkness, so skin has grown over its eyes"),
    (r"^Meant to comfort: larger rounder head, shorter face$", "It is meant to comfort: a bigger, rounder head and a shorter face"), (r"^Meant to frighten: ", "It is meant to frighten: "), (r"^(\w+) eyes: the colour nobody forgets$", r"\1 eyes nobody forgets"),
    (r"\bgray\b", "grey"), (r"\bGray\b", "Grey"),
)


def shade(colour: str) -> str:
    from .revise import NAMES
    return {"ember": "orange", "gray": "grey"}.get(colour, NAMES.get(colour, colour.replace("_", " ")))


@lru_cache(maxsize=1)
def full_names() -> tuple[re.Pattern, dict]:
    from .revise import called
    short = {v["name"].lower(): called(k) for k, v in library().items() if called(k) != v["name"].lower()}
    return re.compile(r"\b(" + "|".join(sorted(map(re.escape, short), key=len, reverse=True)) + r")\b", re.I), short


@lru_cache(maxsize=4096)
def plain(text: str) -> str:
    """One sentence, as a person would say it."""
    names, short = full_names(); text = names.sub(lambda m: short[m[1].lower()], text)
    for form, new in SWAPS: text = re.sub(form, new, text)
    text = re.sub(r"\blegs of (?!a\b|an\b|the\b)", "legs of a ", text)
    return re.sub(r"\b([Aa]) (?=[aeio]|u(?!ni))", r"\1n ", text)


def spoken_plainly(ph: dict) -> dict:
    for rows in ph.get("why", {}).values():
        for r in rows: r["text"] = plain(r["text"])
    return ph
